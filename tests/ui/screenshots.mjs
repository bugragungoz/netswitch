// The README screenshots, from the simulated backend (made-up apps and documentation addresses).
//   npm run shots   ->  docs/screenshot-*.png and docs/demo-switch.gif (the GIF needs ffmpeg)
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { serve } from './server.mjs';

const OUT = fileURLToPath(new URL('../../docs/', import.meta.url));
const server = await serve();
const browser = await launch();

async function shoot(name, { colorScheme = 'dark', locale = 'en-US', steps = async () => {} } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 2, colorScheme, locale });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(`${server.url}?quiet`);
  await page.getByRole('heading', { name: locale === 'tr-TR' ? 'Genel bakış' : 'Overview' }).waitFor();
  await page.getByRole('button', { name: locale === 'tr-TR' ? 'Anladım' : 'Got it' }).click();
  // Let the charts fill with a few seconds of history.
  await page.waitForTimeout(2500);
  await steps(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}screenshot-${name}.png` });
  await context.close();
  console.log(`docs/screenshot-${name}.png`);
}

const nav = (page, name) => page.getByRole('navigation').getByRole('button', { name: new RegExp(`^${name}`) }).click();

await shoot('overview');
await shoot('overview-tr', { locale: 'tr-TR' });
await shoot('connections', { colorScheme: 'light', steps: (page) => nav(page, 'Connections') });
await shoot('settings', { steps: (page) => page.keyboard.press('Control+,') });

/** Blocking an app, taking it back, and the Blocked page: about 13 seconds at 10 pictures a second. */
async function demo() {
  const context = await browser.newContext({ viewport: { width: 1000, height: 625 }, colorScheme: 'dark', locale: 'en-US' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(`${server.url}?quiet`);
  await page.getByRole('button', { name: 'Got it' }).click();
  await nav(page, 'Apps');
  // A pointer, because screenshots have none.
  await page.evaluate(() => {
    const svg = '<svg width="20" height="28" viewBox="0 0 20 28"><path d="M2 2v20l5-5 3.500 8 3.500-1.500-3.500-8h7z" fill="var(--ink)" stroke="var(--bg)" stroke-width="1.500"/></svg>';
    const el = Object.assign(document.createElement('div'), { innerHTML: svg });
    el.style.cssText = 'position:fixed;left:500px;top:420px;z-index:999;pointer-events:none;transition:left .4s ease,top .4s ease';
    document.body.append(el);
    addEventListener('mousemove', (e) => Object.assign(el.style, { left: `${e.clientX}px`, top: `${e.clientY}px` }));
  });
  const dir = mkdtempSync(path.join(tmpdir(), 'netswitch-demo-'));
  const frames = [];
  let recording = true;
  const recorder = (async () => {
    while (recording) {
      const at = Date.now();
      const file = path.join(dir, `${String(frames.length).padStart(4, '0')}.png`);
      await page.screenshot({ path: file });
      frames.push([file, at]);
      await new Promise((r) => setTimeout(r, Math.max(0, 100 - (Date.now() - at))));
    }
    frames.push([frames.at(-1)[0], Date.now()]);
  })();
  const click = async (target) => {
    const r = await target.boundingBox();
    await page.mouse.move(r.x + Math.min(r.width / 2, 24), r.y + r.height / 2);
    await page.waitForTimeout(550);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(1300);
  };
  await page.waitForTimeout(800);
  await click(page.getByRole('row', { name: /Google Chrome/ }).getByRole('switch'));
  await click(page.getByRole('button', { name: 'Undo' }));
  await click(page.getByRole('row', { name: /Discord/ }).getByRole('switch'));
  await click(page.getByRole('navigation').getByRole('button', { name: /^Blocked/ }));
  await click(page.getByRole('button', { name: 'Unblock Discord' }));
  await page.waitForTimeout(1000);
  recording = false;
  await recorder;
  await context.close();

  const list = path.join(dir, 'list.txt');
  writeFileSync(list, frames.slice(0, -1).map(([f, at], i) => `file '${f}'\nduration ${(frames[i + 1][1] - at) / 1000}`).join('\n'));
  const filter = 'fps=10,scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';
  const { status, stderr } = spawnSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', filter, `${OUT}demo-switch.gif`], { encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  if (status !== 0) throw new Error(stderr);
  console.log('docs/demo-switch.gif');
}
await demo();

await browser.close();
server.close();
