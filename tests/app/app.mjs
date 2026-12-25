// What the tests of the real app share: starting the test build and talking to its window.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

if (process.platform !== 'win32') {
  console.log('This test needs Windows; skipped.');
  process.exit(0);
}

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const EXE = path.join(ROOT, 'target', 'debug', 'netswitch.exe');
export const SHOTS = path.join(ROOT, 'test-results', 'app');
const PORT = 9333; // as in tauri.test.conf.json
fs.mkdirSync(SHOTS, { recursive: true });

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const sessionRuns = () => spawnSync('logman', ['query', 'netSwitch traffic', '-ets']).status === 0;

export async function until(what, check, ms = 20_000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    last = await check();
    if (last) return last;
    await sleep(250);
  }
  throw new Error(`${what}: not within ${ms / 1000} s`);
}

export async function step(name, work) {
  const from = Date.now();
  await work();
  console.log(`ok   | ${name} | ${Date.now() - from} ms`);
}

const portAnswers = () => fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.ok, () => false);
export const portIsFree = () => until('the old window to end', async () => !(await portAnswers()), 60_000);

/** Forgets the test build's settings and window place, so a test begins with a first start. */
export function forgetSettings() {
  fs.rmSync(path.join(process.env.APPDATA, 'com.croxz.netswitch.test'), { recursive: true, force: true });
}

/** Connects to the window of the running test build. */
export async function connect(ended = () => false) {
  await until('the DevTools port', async () => {
    assert.equal(ended(), false, 'the app ended before its window opened');
    return portAnswers();
  }, 60_000);
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
  const page = await until('the window', () => browser.contexts().flatMap((c) => c.pages()).find((p) => !p.url().startsWith('devtools')));
  page.setDefaultTimeout(20_000);
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  await page.locator('.app').waitFor();
  return { browser, page, problems, invoke: (command, args) => page.evaluate(([c, a]) => window.__TAURI_INTERNALS__.invoke(c, a), [command, args]) };
}

/** Starts the app and connects to its window. */
export async function launch({ exe = EXE, env = {} } = {}) {
  const app = spawn(exe, [], { stdio: 'inherit', env: { ...process.env, ...env } });
  let exited = false;
  app.on('exit', () => (exited = true));
  const c = await connect(() => exited);
  return {
    ...c,
    app,
    ended: () => exited,
    state: () => c.invoke('get_state'),
    /** Closes the window as a person does, and waits for the process to end. */
    async close() {
      await c.browser.close().catch(() => {});
      spawnSync('taskkill', ['/PID', String(app.pid)]);
      await until('the app to end', () => exited, 15_000);
    },
  };
}
