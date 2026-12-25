// The window of the real app under a real mouse and keyboard: what a title bar drawn by the page has
// to get right on Windows. It moves the pointer, so keep your hands off while it runs.
//
//   npm run test:window   (after npm run build:test; needs an administrator terminal on Windows)
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { EXE, forgetSettings, launch, ROOT, SHOTS, sleep, step, until } from './app.mjs';

const desk = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'tests', 'app', 'desktop.ps1')], { stdio: ['pipe', 'pipe', 'inherit'] });
const lines = readline.createInterface({ input: desk.stdout })[Symbol.asyncIterator]();
await lines.next();
async function tell(...words) {
  desk.stdin.write(`${words.join(' ')}\n`);
  return JSON.parse((await lines.next()).value);
}
const VK = { win: 0x5b, left: 0x25, f11: 0x7a };
async function press(...keys) {
  for (const k of keys) await tell('keydown', VK[k]);
  await sleep(60);
  for (const k of keys.reverse()) await tell('keyup', VK[k]);
}
async function click(x, y, times = 1) {
  await tell('move', x, y);
  await sleep(150);
  for (let i = 0; i < times; i++) {
    await tell('down');
    await tell('up');
    await sleep(60);
  }
}
async function drag(from, to) {
  await tell('move', ...from);
  await sleep(200);
  await tell('down');
  await sleep(250);
  for (let i = 1; i <= 10; i++) {
    await tell('move', ...[0, 1].map((k) => Math.round(from[k] + ((to[k] - from[k]) * i) / 10)));
    await sleep(30);
  }
  await sleep(150);
  await tell('up');
}

let s;
const info = () => tell('info', s.app.pid);
/** Waits until the window is as described; the message carries what it was. */
async function becomes(what, check) {
  let last;
  try {
    return await until(what, async () => {
      last = await info();
      return check(last) && last;
    }, 8000);
  } catch (e) {
    throw new Error(`${e.message}: ${JSON.stringify(last)}`);
  }
}
const near = (a, b, by = 2) => a.every((v, i) => Math.abs(v - b[i]) <= by);
const width = (r) => r[2] - r[0];
const height = (r) => r[3] - r[1];
/** An empty spot of the title bar, in screen pixels. */
async function grip() {
  const { client } = await info();
  const spot = await s.page.evaluate(() => {
    const r = document.querySelector('.titlebar-space').getBoundingClientRect();
    return [((r.left + r.right) / 2) * devicePixelRatio, ((r.top + r.bottom) / 2) * devicePixelRatio];
  });
  return [Math.round(client[0] + spot[0]), Math.round(client[1] + spot[1])];
}

try {
  forgetSettings();
  s = await launch();

  await step('the first start fills the screen and leaves the taskbar free', async () => {
    const w = await becomes('a maximized window', (i) => i.maximized);
    assert.ok(near(w.client, w.work, 1), JSON.stringify(w));
    await s.page.getByRole('button', { name: 'Restore' }).waitFor();
    await tell('shot', path.join(SHOTS, 'window-maximized.png'));
  });

  await step('F11 covers the whole screen and goes back', async () => {
    await press('f11');
    const w = await becomes('full screen', (i) => near(i.client, i.screen, 0));
    await sleep(500);
    await tell('shot', path.join(SHOTS, 'window-fullscreen.png'));
    await press('f11');
    await becomes('the maximized window again', (i) => i.maximized && near(i.client, w.work, 1));
  });

  let normal;
  await step('a double click on the title bar restores it to a sensible size', async () => {
    await click(...(await grip()), 2);
    normal = await becomes('a normal window', (i) => !i.maximized && near([width(i.client)], [Math.min(1440, Math.max(960, width(i.work) * 0.85))], 3));
    assert.ok(normal.client[0] >= normal.work[0] && normal.client[3] <= normal.work[3], JSON.stringify(normal));
  });

  await step('the title bar moves it', async () => {
    const from = await grip();
    await drag(from, [from[0] - 20, from[1] + 30]);
    const w = await becomes('the window to move', (i) => near([i.client[0], i.client[1]], [normal.client[0] - 20, normal.client[1] + 30], 6));
    assert.ok(near([width(w.client), height(w.client)], [width(normal.client), height(normal.client)]), 'it keeps its size');
    normal = w;
  });

  await step('its right edge resizes it', async () => {
    const y = Math.round((normal.client[1] + normal.client[3]) / 2);
    // Windows keeps the edge to grab just outside what is painted.
    await drag([normal.client[2] + 3, y], [normal.client[2] + 33, y]);
    normal = await becomes('a wider window', (i) => near([width(i.client)], [width(normal.client) + 30], 8));
  });

  await step('Windows snaps it to half the screen', async () => {
    await press('win', 'left');
    // The smallest width of the window may be more than half of a small screen.
    await becomes('the left half', (i) => i.client[0] <= 1 && near([i.client[1], i.client[3]], [i.work[1], i.work[3]], 8) && !i.maximized);
    await sleep(500);
    await tell('shot', path.join(SHOTS, 'window-snapped.png'));
  });

  await step('a second start brings back the minimized window', async () => {
    await s.page.getByRole('button', { name: 'Minimize' }).click();
    await becomes('a minimized window', (i) => i.minimized);
    const second = spawn(EXE, [], { stdio: 'ignore' });
    const code = await new Promise((done) => second.on('exit', done));
    assert.equal(code, 0);
    await becomes('the first window in front', (i) => !i.minimized && i.front);
  });

  await step('the title bar of Windows comes and goes with the setting', async () => {
    const own = await info();
    const settings = await s.invoke('get_settings');
    await s.invoke('set_settings', { settings: { ...settings, ownTitleBar: false } });
    await becomes('a frame', (i) => i.client[1] - i.window[1] > 20);
    await s.invoke('set_settings', { settings: { ...settings, ownTitleBar: true } });
    await becomes('no frame', (i) => i.client[1] - i.window[1] === own.client[1] - own.window[1]);
  });

  await step('it opens again after it was killed', async () => {
    await s.browser.close().catch(() => {});
    spawnSync('taskkill', ['/PID', String(s.app.pid), '/T', '/F']);
    await until('the end', s.ended);
    await sleep(1000);
    s = await launch();
    const state = await until('a reading', async () => {
      const now = await s.state();
      return now.snapshot.at > 0 && now;
    });
    assert.deepEqual([state.traceError, state.snapshot.perApp], [null, true]);
  });

  await step('the pointer thrown into the top right corner closes it', async () => {
    const w = await becomes('a maximized window', (i) => i.maximized);
    await sleep(500);
    await click(w.screen[2] + 5000, -5000);
    await until('the app to end', s.ended, 10_000);
  });
  s = null;
} catch (e) {
  console.error('FAIL |', e);
  await tell('shot', path.join(SHOTS, 'window-failure.png')).catch(() => {});
  process.exitCode = 1;
} finally {
  if (s) spawnSync('taskkill', ['/PID', String(s.app.pid), '/T', '/F']);
  desk.stdin.end();
}
process.exit(process.exitCode ?? 0);
