// The real app on Windows: its own window (WebView2), its own trace and the real Windows Firewall.
// A copy of curl plays the app that gets blocked. This is what the other tests cannot prove: that a
// switch in the window really cuts a program off, and that switching it on gives the internet back.
//
//   npm run test:app   (builds a test version first; needs an administrator terminal on Windows)
//
// The test build has its own identifier, so its settings and WebView2 profile are its own. It ends
// with "Unblock all" only in CI: on a PC that would also lift blocks that are not the test's.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { launch, sessionRuns, SHOTS, sleep, step, until } from './app.mjs';

const PROBES = path.join(process.env.ProgramData ?? 'C:\\ProgramData', 'netswitch-probe');
// Two versions of one app: the same file and name in two folders.
const OLD = path.join(PROBES, 'app-1.0.1', 'probe.exe');
const NEW = path.join(PROBES, 'app-1.0.2', 'probe.exe');
const DOWNLOAD = 'https://nodejs.org/dist/v22.11.0/node-v22.11.0-x64.msi';
const DOWNLOAD_HOST = 'nodejs.org';

for (const probe of [OLD, NEW]) {
  fs.mkdirSync(path.dirname(probe), { recursive: true });
  fs.copyFileSync(path.join(process.env.SystemRoot, 'System32', 'curl.exe'), probe);
}

const running = new Set();

/** Downloads slowly, so the app sees a program that stays online for a while. */
function download(probe) {
  const child = spawn(probe, ['-s', '-o', 'NUL', '--limit-rate', '200k', '--max-time', '60', DOWNLOAD]);
  running.add(child);
  child.on('exit', () => running.delete(child));
  return child;
}
/** Whether the program reaches the internet right now. */
const reaches = (probe) => spawnSync(probe, ['-s', '-o', 'NUL', '-I', '--max-time', '8', `https://${DOWNLOAD_HOST}/`]).status === 0;

const nav = (page, index) => page.locator('.nav-item').nth(index).click();
const rowOf = (page, probe) => page.locator('.apps-table .tr').filter({ has: page.locator(`.app-path[title="${probe.replaceAll('\\', '\\\\')}"]`) });
const isOn = async (page, probe) => (await rowOf(page, probe).getByRole('switch').getAttribute('aria-checked')) === 'true';

async function switchOff(page, probe) {
  await rowOf(page, probe).getByRole('switch').click();
  await until('the switch to turn off', async () => !(await isOn(page, probe)));
}

let s;
try {
  s = await launch();
  const { page } = s;

  await step('the app measures per app as administrator, with nothing failing', async () => {
    const state = await until('the first reading', async () => {
      const now = await s.state();
      return now.snapshot.at > 0 && now;
    });
    assert.deepEqual([state.supported, state.admin, state.traceError, state.errors], [true, true, null, []]);
    assert.equal(state.snapshot.perApp, true);
    assert.equal(sessionRuns(), true, 'the trace session runs');
  });

  await step('a download shows up under its app, with the host name', async () => {
    assert.equal(reaches(OLD), true, 'the runner is online');
    download(OLD);
    const found = await until('traffic of the download', async () => {
      const { snapshot } = await s.state();
      const app = snapshot.apps.find((a) => a.path?.toLowerCase() === OLD.toLowerCase());
      const connection = app && snapshot.connections.find((c) => c.app === app.key && c.host === DOWNLOAD_HOST);
      return app && app.rate.in > 20_000 && connection && { app, connection, rate: snapshot.rate };
    });
    assert.equal(found.connection.remotePort, 443);
    assert.ok(found.rate.in > 0, 'the total of the PC counts it too');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(SHOTS, 'overview.png') });
    await nav(page, 2);
    await page.locator('.conn-table').getByText(DOWNLOAD_HOST).first().waitFor();
    await page.screenshot({ path: path.join(SHOTS, 'connections.png') });
  });

  await step('switching it off cuts it off', async () => {
    await nav(page, 1);
    await switchOff(page, OLD);
    assert.equal(reaches(OLD), false, 'the blocked program is offline');
    assert.equal(reaches(NEW), true, 'the other version is not');
  });

  await step('a new version of a blocked app can be switched off too', async () => {
    download(NEW);
    await rowOf(page, NEW).waitFor({ timeout: 20_000 });
    assert.equal(await isOn(page, NEW), true);
    await switchOff(page, NEW);
    assert.equal(reaches(NEW), false);
    await page.screenshot({ path: path.join(SHOTS, 'apps.png') });
  });

  await step('switching one on gives only that one its internet back', async () => {
    await rowOf(page, OLD).getByRole('switch').click();
    await until('the switch to turn on', () => isOn(page, OLD));
    assert.equal(reaches(OLD), true);
    assert.equal(reaches(NEW), false);
  });

  await step('the firewall was backed up before the first change', async () => {
    const documents = spawnSync('powershell', ['-NoProfile', '-Command', "[Environment]::GetFolderPath('MyDocuments')"], { encoding: 'utf8' }).stdout.trim();
    const backups = fs.readdirSync(path.join(documents, 'netSwitch', 'Backups')).filter((f) => f.endsWith('.wfw'));
    assert.ok(backups.length >= 1);
  });

  if (process.env.CI) {
    await step('the Blocked page unblocks everything', async () => {
      await nav(page, 3);
      await page.locator('.blocked-row').first().waitFor();
      await page.screenshot({ path: path.join(SHOTS, 'blocked.png') });
      await page.locator('main .bg-btn-danger').click();
      await page.locator('[data-confirm]').click();
      await page.locator('.blocked-row').first().waitFor({ state: 'detached' });
      assert.equal(reaches(NEW), true);
    });
  }

  await step('settings survive a restart, and closing ends the trace session', async () => {
    const settings = await page.evaluate(() => window.__TAURI_INTERNALS__.invoke('get_settings'));
    await page.evaluate((next) => window.__TAURI_INTERNALS__.invoke('set_settings', { settings: next }), { ...settings, language: 'tr', theme: 'bugra-light' });
    assert.deepEqual(s.problems, []);
    await s.close();
    assert.equal(sessionRuns(), false, 'no trace session is left behind');
    s = await launch();
    await s.page.getByRole('heading', { name: 'Genel bakış' }).waitFor();
    assert.equal(await s.page.evaluate(() => document.documentElement.dataset.theme), 'bugra-light');
    await s.close();
  });
  s = null;
} catch (e) {
  await s?.page.screenshot({ path: path.join(SHOTS, 'failure.png') }).catch(() => {});
  console.log('state:', JSON.stringify(await s?.state().catch(() => null), null, 1)?.slice(0, 6000));
  console.error('FAIL |', e);
  process.exitCode = 1;
} finally {
  for (const child of running) child.kill();
  if (s) spawnSync('taskkill', ['/PID', String(s.app.pid), '/T', '/F']);
  // Whatever happened, the test's own rules go.
  for (const probe of [OLD, NEW]) spawnSync('netsh', ['advfirewall', 'firewall', 'delete', 'rule', 'name=all', `program=${probe}`]);
  await sleep(500);
  fs.rmSync(PROBES, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}
process.exit(process.exitCode ?? 0);
