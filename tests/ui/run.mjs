// The built interface in Chromium against the simulated backend (src/api/mock.ts): pages, title bar,
// the switch and its undo, filters, settings, the course of an update, keys, and that nothing spills
// over at 1280 x 720, at the smallest size and at 150 %, in every theme.
//   npm run test:ui   (builds first; CHROMIUM_PATH picks a browser when Playwright finds none)
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch } from './browser.mjs';
import { serve } from './server.mjs';

let server;
let browser;

before(async () => {
  server = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

/** A fresh page in its own context (so settings saved in one test do not leak into the next). */
async function open({ width = 1280, height = 800, locale = 'en-US', colorScheme = 'dark', query = '' } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, locale, colorScheme });
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(`${server.url}?quiet${query}`);
  await page.getByRole('heading', { name: 'Overview' }).or(page.getByRole('heading', { name: 'Genel bakış' })).waitFor();
  return { page, context, problems };
}

const nav = (page, name) => page.getByRole('navigation').getByRole('button', { name: new RegExp(`^${name}`) }).click();

test('every page opens without an error', async () => {
  const { page, context, problems } = await open();
  await assert.doesNotReject(page.getByText('Demo data').waitFor());
  for (const [name, heading] of [
    ['Apps', 'Apps'],
    ['Connections', 'Connections'],
    ['Blocked', 'Blocked apps'],
    ['Overview', 'Overview'],
  ]) {
    await nav(page, name);
    await page.getByRole('heading', { name: heading, exact: true }).waitFor();
  }
  assert.deepEqual(problems, []);
  await context.close();
});

test('the switch blocks at once, Undo and the Blocked page give the internet back', async () => {
  const { page, context, problems } = await open();
  await nav(page, 'Apps');
  const chrome = page.getByRole('switch', { name: 'Internet access for Google Chrome' });
  const is = (on) => page.waitForFunction((v) => document.querySelector('[aria-label="Internet access for Google Chrome"]')?.getAttribute('aria-checked') === v, String(on));
  await is(true);
  await chrome.click();
  await page.getByText('Google Chrome is blocked.').waitFor();
  await is(false);
  await page.getByRole('button', { name: 'Undo' }).click();
  await is(true);

  await chrome.click();
  await is(false);
  await page.keyboard.press('Control+z');
  await is(true);

  await chrome.click();
  await is(false);
  await nav(page, 'Blocked');
  const unblock = page.getByRole('button', { name: 'Unblock Google Chrome' });
  await unblock.click();
  await page.getByText('Google Chrome has its internet back.').waitFor();
  await unblock.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Undo' }).last().click();
  await unblock.waitFor();

  // What cannot be brought back exactly asks first.
  await page.getByRole('button', { name: 'Unblock all' }).click();
  const dialog = page.getByRole('dialog', { name: 'Unblock all apps?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await dialog.waitFor({ state: 'detached' });
  await unblock.waitFor();
  assert.deepEqual(problems, []);
  await context.close();
});

test('rows stay under the pointer while the numbers change', async () => {
  const { page, context } = await open();
  await nav(page, 'Apps');
  const order = () => page.locator('.apps-table .app-name').allInnerTexts();
  const speeds = () => page.locator('.apps-table .tr .td.is-end').allInnerTexts();
  await page.getByRole('row', { name: /Discord/ }).hover();
  const rows = await order();
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(500);
    assert.deepEqual((await order()).slice(0, rows.length), rows);
    seen.add(JSON.stringify(await speeds()));
  }
  assert.ok(seen.size > 3, 'the numbers go on');
  await context.close();
});

test('a right click on an app offers its commands and closes with Escape', async () => {
  const { page, context } = await open();
  await nav(page, 'Apps');
  await page.getByRole('row', { name: /Steam/ }).click({ button: 'right' });
  const menu = page.getByRole('menu', { name: 'Commands for Steam' });
  assert.deepEqual(await menu.getByRole('menuitem').allInnerTexts(), ['Block', 'Show connections', 'Show in Explorer', 'Copy path']);
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  await page.getByRole('row', { name: /Host Process for Windows/ }).click({ button: 'right' });
  assert.equal(await page.getByRole('menuitem', { name: 'Block' }).getAttribute('aria-disabled'), 'true');
  await context.close();
});

test('a part of Windows cannot be switched off', async () => {
  const { page, context } = await open();
  await nav(page, 'Apps');
  const host = page.getByRole('switch', { name: 'Internet access for Host Process for Windows Services' });
  assert.equal(await host.isDisabled(), true);
  await context.close();
});

test('the app panel opens from a row and lists who the app talks to', async () => {
  const { page, context } = await open();
  await nav(page, 'Apps');
  await page.getByRole('searchbox').fill('steam');
  assert.equal(await page.getByRole('row').count(), 2); // the header and Steam
  await page.getByRole('row', { name: /Steam/ }).click();
  const panel = page.getByRole('complementary', { name: 'Steam' });
  await panel.waitFor();
  await panel.getByText('cache1-fra1.steamcontent.com').waitFor();
  await panel.getByRole('button', { name: 'Show connections' }).click();
  await page.getByRole('heading', { name: 'Connections', exact: true }).waitFor();
  assert.equal(await page.getByRole('searchbox').inputValue(), 'Steam');
  await context.close();
});

test('connection filters hide UDP and the local network', async () => {
  const { page, context } = await open();
  await nav(page, 'Connections');
  const table = page.getByRole('table', { name: 'Connections' });
  await table.waitFor();
  const cells = () => table.getByRole('cell').allInnerTexts();
  assert.ok((await cells()).some((c) => c.startsWith('UDP')));
  assert.ok((await cells()).includes('Local network') || (await table.getByText('Local network').count()) > 0);

  await page.getByRole('button', { name: 'UDP' }).click();
  await page.getByRole('switch', { name: 'Hide local network' }).click();
  await page.waitForTimeout(200);
  assert.ok(!(await cells()).some((c) => c.startsWith('UDP')));
  assert.equal(await table.getByText('Local network').count(), 0);
  await context.close();
});

const openSettings = (page) => page.keyboard.press('Control+,');
const themeOf = (page) => page.evaluate(() => document.documentElement.dataset.theme);

test('settings: three ways in, three ways out, applied at once and kept', async () => {
  const { page, context, problems } = await open();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await page.getByRole('button', { name: 'Settings (Ctrl+,)' }).click();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await dialog.waitFor({ state: 'detached' });
  await openSettings(page);
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await openSettings(page);
  await dialog.waitFor();
  await page.mouse.click(5, 400);
  await dialog.waitFor({ state: 'detached' });

  await openSettings(page);
  const size = await dialog.boundingBox();
  await dialog.getByRole('radio', { name: 'Paper' }).click();
  assert.equal(await themeOf(page), 'paper');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.titlebar')).backgroundColor), 'rgb(244, 245, 247)');
  await dialog.getByText('More themes (26)').click();
  await dialog.getByRole('radio', { name: 'Blueprint' }).click();
  assert.equal(await themeOf(page), 'ozalit');
  await dialog.getByRole('radio', { name: 'Bits (Mbit/s)' }).click();
  // A section opens at its top, and the window keeps its size.
  await dialog.getByRole('button', { name: 'About' }).click();
  assert.equal(await page.evaluate(() => document.querySelector('.settings-scroll').scrollTop), 0);
  assert.deepEqual(await dialog.boundingBox(), size);
  for (const text of ['Made by bugra', 'github.com/bugragungoz', 'User manual', 'Look for a new version at the start']) await dialog.getByText(text, { exact: true }).first().waitFor();
  assert.equal(await dialog.locator('.key-table dt').count(), 9);
  await dialog.getByRole('button', { name: 'Appearance' }).click();
  assert.equal(await page.evaluate(() => document.querySelector('.settings-scroll').scrollTop), 0);
  await dialog.getByRole('radio', { name: 'Türkçe' }).click();
  await page.getByRole('dialog', { name: 'Ayarlar' }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'tr');

  await page.reload();
  await page.getByRole('heading', { name: 'Genel bakış' }).waitFor();
  assert.equal(await themeOf(page), 'ozalit');
  assert.match(await page.locator('.stats').innerText(), /bit\/s/);
  assert.deepEqual(problems, []);
  await context.close();
});

test('"Same as Windows" follows the system', async () => {
  const { page, context } = await open({ colorScheme: 'light' });
  assert.equal(await themeOf(page), 'bugra-light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'bugra');
  await context.close();
});

test('the title bar: window buttons, full screen, and the bar of Windows instead', async () => {
  const { page, context } = await open();
  await page.getByRole('button', { name: 'Restore' }).click();
  await page.getByRole('button', { name: 'Maximize' }).waitFor();
  await page.keyboard.press('F11');
  await page.getByRole('button', { name: 'Restore' }).click();
  await page.getByRole('button', { name: 'Maximize' }).waitFor();
  const close = await page.getByRole('button', { name: 'Close' }).boundingBox();
  assert.deepEqual([close.x + close.width, close.y, close.width, close.height], [1280, 0, 42, 46]);
  assert.equal(await page.locator('.titlebar').getAttribute('data-tauri-drag-region'), 'deep');

  await page.getByRole('button', { name: 'netSwitch menu' }).click();
  await page.getByRole('menuitem', { name: /All keys/ }).click();
  await page.getByRole('dialog', { name: 'All keys' }).waitFor();
  await page.keyboard.press('Escape');

  await openSettings(page);
  await page.getByRole('switch', { name: 'Its own title bar' }).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.winbtn').count(), 0);
  await page.getByRole('button', { name: 'Settings (Ctrl+,)' }).waitFor();
  await context.close();
});

test('the command search finds pages, settings and the update', async () => {
  const { page, context } = await open();
  const run = async (query) => {
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').fill(query);
    await page.keyboard.press('Enter');
  };
  await run('conn');
  await page.getByRole('heading', { name: 'Connections', exact: true }).waitFor();
  await run('theme');
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('radio', { name: 'Paper' }).waitFor();
  await page.keyboard.press('Escape');
  await run('new version');
  await page.getByText(/This is the newest version \(asked at/).waitFor();
  await context.close();
});

test('an update: seen in the status bar, read, cancelled, downloaded', async () => {
  const { page, context, problems } = await open({ query: '&update=new' });
  await page.getByRole('button', { name: '9.9.9 is available' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.getByText('netSwitch 9.9.9 is available, from 2027-01-10').waitFor();
  await dialog.getByText('An example of a line that says what is new.').waitFor();
  await dialog.getByRole('button', { name: 'Download the update' }).click();
  await dialog.getByRole('progressbar').waitFor();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await dialog.getByRole('button', { name: 'Download the update' }).click();
  await dialog.getByText('netSwitch 9.9.9 is downloaded and checked').waitFor();
  await dialog.getByRole('button', { name: 'Close and update' }).waitFor();
  assert.deepEqual(problems, []);
  await context.close();
});

test('an update that fails: silent at the start, said on a click', async () => {
  let { page, context } = await open({ query: '&update=offline' });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.bg-snackbar').count(), 0);
  await openSettings(page);
  await page.getByRole('button', { name: 'About' }).click();
  await page.getByRole('button', { name: 'Look for a new version' }).click();
  await page.getByText(/github.com cannot be reached/).waitFor();
  await page.getByRole('button', { name: 'Try again' }).waitFor();
  await context.close();

  ({ page, context } = await open({ query: '&update=corrupt' }));
  await page.getByRole('button', { name: '9.9.9 is available' }).click();
  await page.getByRole('button', { name: 'Download the update' }).click();
  await page.getByText(/file is damaged and was deleted/).waitFor();
  await context.close();
});

test('the first tips go for good', async () => {
  const { page, context } = await open();
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.getByText('Three things to know').waitFor({ state: 'detached' });
  await page.reload();
  await page.locator('.stats').waitFor();
  await page.waitForTimeout(200);
  assert.equal(await page.getByText('Three things to know').count(), 0);
  await context.close();
});

test('the chart answers the keyboard', async () => {
  const { page, context } = await open();
  const plot = page.getByRole('img', { name: /Download and upload speed/ });
  await plot.focus();
  await page.keyboard.press('ArrowLeft');
  const tip = plot.getByRole('status');
  await tip.waitFor();
  assert.match(await tip.innerText(), /1 s ago/);
  await page.keyboard.press('Escape');
  await tip.waitFor({ state: 'detached' });
  await context.close();
});

/** What sticks out of the window or lies over its neighbour in the bars. */
const spills = (page) =>
  page.evaluate(() => {
    const out = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth || root.scrollHeight > root.clientHeight) out.push('the page scrolls');
    for (const bar of document.querySelectorAll('.titlebar, .views, .statusbar, .settings-main > header, .settings-main > footer')) {
      const boxes = [...bar.children].map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => r.width);
      boxes.forEach(([el, r], i) => {
        const next = boxes[i + 1]?.[1];
        if (r.right > innerWidth + 0.5 || (next && r.right > next.left + 0.5)) out.push(`${bar.className}: ${el.className}`);
      });
    }
    const scroll = document.querySelector('.settings-scroll');
    if (scroll && scroll.scrollWidth > scroll.clientWidth) out.push('the settings scroll sideways');
    return out;
  });

// 1280 x 720, the smallest window, and both at 150 %, where the page has two thirds of the pixels.
for (const [width, height] of [[1280, 720], [960, 600], [853, 480], [640, 400]]) {
  test(`nothing spills over at ${width} x ${height}, on every page and in the settings`, async () => {
    for (const locale of ['tr-TR', 'en-US']) {
      const { page, context, problems } = await open({ width, height, locale, query: '&update=new' });
      const names = locale === 'tr-TR' ? ['Genel bakış', 'Uygulamalar', 'Bağlantılar', 'Engellenenler'] : ['Overview', 'Apps', 'Connections', 'Blocked'];
      for (const name of names) {
        await nav(page, name);
        await page.waitForTimeout(100);
        assert.deepEqual(await spills(page), [], `${name}, ${locale}`);
      }
      await openSettings(page);
      for (let i = 0; i < 3; i++) {
        await page.locator('.settings-nav button').nth(i).click();
        assert.deepEqual(await spills(page), [], `settings ${i}, ${locale}`);
      }
      for (const cls of ['.identity', '.winbtn-close', '.titlebar .bg-iconbtn']) assert.ok(await page.locator(cls).isVisible(), cls);
      assert.deepEqual(problems, []);
      await context.close();
    }
  });
}

test('text can be read in every theme', async () => {
  const { page, context } = await open();
  await page.addScriptTag({ content: `window.contrast = ${contrast}` });
  const ids = await page.evaluate(() => [...document.styleSheets].flatMap((s) => [...s.cssRules]).map((r) => r.selectorText?.match(/^\[data-theme="(.+)"\]$/)?.[1]).filter(Boolean));
  assert.equal(new Set(ids).size, 33);
  const low = await page.evaluate((all) => all.flatMap((id) => {
    document.documentElement.dataset.theme = id;
    const pairs = [['ink', 'bg', 4.5], ['ink', 'selected', 4.5], ['muted', 'bg', 4.5], ['muted', 'surface', 4.5], ['on-accent', 'accent', 4.5], ['accent-ink', 'bg', 4.5], ['warn', 'bg', 4.5], ['code-muted', 'code-bg', 4.5], ['border-control', 'bg', 3], ['series-1', 'code-bg', 3], ['series-4', 'code-bg', 3]];
    return pairs.map(([a, b, min]) => [id, a, b, window.contrast(a, b), min]).filter(([, , , got, min]) => got < min - 0.05).map((x) => x.join(' '));
  }), [...new Set(ids)]);
  assert.deepEqual(low, []);
  await context.close();
});

/** WCAG contrast of two theme colours, run in the page. */
function contrast(a, b) {
  const lum = (name) => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
}
