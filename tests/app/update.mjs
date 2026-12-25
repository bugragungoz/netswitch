// The update of the real app on Windows. A server on this computer plays GitHub (debug builds take its
// address from NETSWITCH_TEST_RELEASES); the program downloads, checks and replaces itself for real.
//
//   npm run test:update                       the portable copy, after npm run build:test
//   node tests/app/update.mjs --installed <old.msi> <new.msi>   CI only: installs and removes netSwitch
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { connect, EXE, forgetSettings, launch, portIsFree, ROOT, SHOTS, sleep, step, until } from './app.mjs';

const NEWS = '# Changelog\n\n## [9.9.9] - 2027-01-10\n\n### Added\n\n- A line for the test.\n';
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

/** Plays GitHub. What it offers can change between two questions. */
const offer = { version: '9.9.9', name: '', data: Buffer.alloc(0), digest: null, slow: false };
const server = http.createServer((req, res) => {
  const base = `http://127.0.0.1:${server.address().port}/`;
  if (req.url === '/latest') {
    res.end(
      JSON.stringify({
        tag_name: `v${offer.version}`,
        published_at: '2027-01-10T09:00:00Z',
        assets: [{ name: offer.name, size: offer.data.length, digest: `sha256:${offer.digest ?? sha256(offer.data)}`, browser_download_url: `${base}v${offer.version}/${offer.name}` }],
      }),
    );
  } else if (req.url.endsWith('/CHANGELOG.md')) res.end(NEWS);
  else if (req.url === `/v${offer.version}/${offer.name}`) {
    res.setHeader('content-length', offer.data.length);
    if (offer.slow) res.write(offer.data.subarray(0, 100_000));
    else res.end(offer.data);
  } else {
    res.statusCode = 404;
    res.end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const env = { NETSWITCH_TEST_RELEASES: `http://127.0.0.1:${server.address().port}/` };

async function openAbout(page) {
  await page.keyboard.press('Control+,');
  await page.locator('.settings-nav button').nth(2).click();
}
const download = (page) => page.getByRole('button', { name: 'Download the update' }).click();
const pidsOf = (exe) =>
  spawnSync('powershell', ['-NoProfile', '-Command', `(Get-Process netswitch*,netSwitch* -ErrorAction SilentlyContinue | Where-Object Path -eq '${exe}').Id`], { encoding: 'utf8' })
    .stdout.split(/\s+/)
    .filter(Boolean);

let s;
async function portable() {
  const dir = path.join(ROOT, 'test-results', 'portable');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const old = path.join(dir, `netSwitch-${version}.exe`);
  const next = path.join(dir, 'netSwitch-9.9.9.exe');
  fs.copyFileSync(EXE, old);
  // The same program with bytes after its end: it runs, and it is a different file.
  offer.name = 'netSwitch-9.9.9.exe';
  offer.data = Buffer.concat([fs.readFileSync(EXE), Buffer.from('the next version')]);

  await step('without a connection the start is quiet and the button says so', async () => {
    s = await launch({ exe: old, env: { NETSWITCH_TEST_RELEASES: 'http://127.0.0.1:9/' } });
    await sleep(3000);
    assert.equal(await s.page.locator('.bg-snackbar').count(), 0);
    await openAbout(s.page);
    await s.page.getByRole('button', { name: 'Look for a new version' }).click();
    await s.page.getByText(/github.com cannot be reached/).waitFor();
    await s.close();
  });

  await step('the start finds the new version and says what is new', async () => {
    s = await launch({ exe: old, env });
    await s.page.getByRole('button', { name: '9.9.9 is available' }).click();
    await s.page.getByText('A line for the test.').waitFor();
    await s.page.screenshot({ path: path.join(SHOTS, 'update.png') });
  });

  await step('a download can be cancelled', async () => {
    offer.slow = true;
    await download(s.page);
    await s.page.getByRole('progressbar').waitFor();
    await s.page.getByRole('button', { name: 'Cancel' }).click();
    await s.page.getByRole('button', { name: 'Download the update' }).waitFor();
    offer.slow = false;
  });

  await step('a damaged file is refused', async () => {
    const good = offer.data;
    offer.data = Buffer.from(good);
    offer.data[1000] ^= 1;
    await download(s.page);
    await s.page.getByText(/file is damaged and was deleted/).waitFor();
    offer.data = good;
    await s.page.getByRole('button', { name: 'Try again' }).click();
  });

  await step('the update replaces the running copy and starts it', async () => {
    await download(s.page);
    await s.page.getByRole('button', { name: 'Close and update' }).click();
    await until('the old copy to end', s.ended);
    s = { ...(await connect()), app: { pid: Number((await until('the new copy', () => pidsOf(next)))[0]) } };
    assert.equal(sha256(fs.readFileSync(next)), sha256(offer.data));
    assert.ok(fs.existsSync(old), 'the old one stays beside it');
    await until('a reading', async () => (await s.invoke('get_state')).snapshot.perApp);
    await s.browser.close();
    spawnSync('taskkill', ['/PID', String(s.app.pid)]);
    await until('the end', () => pidsOf(next).length === 0);
    s = null;
  });
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

async function installed(oldMsi, newMsi) {
  const msi = (...args) => assert.equal(spawnSync('msiexec', [...args, '/qn', '/norestart']).status, 0, `msiexec ${args.join(' ')}`);
  const exe = path.join(process.env.ProgramFiles, 'netSwitch', 'netswitch.exe');
  const listed = () =>
    spawnSync('powershell', ['-NoProfile', '-Command', "(Get-ItemProperty 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' | Where-Object DisplayName -eq 'netSwitch').DisplayVersion"], { encoding: 'utf8' }).stdout.trim();
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  msi('/i', path.resolve(oldMsi));
  assert.equal(listed(), '0.0.1');
  offer.version = version;
  offer.name = `netSwitch-${version}-x64.msi`;

  const update = async () => {
    await s.page.getByRole('button', { name: `${version} is available` }).click();
    await download(s.page);
    await s.page.getByRole('button', { name: 'Close and update' }).click();
    await until('the old copy to end', s.ended);
  };

  await step('an installer that Windows refuses leaves the old version running', async () => {
    offer.data = Buffer.from('not an installer');
    s = await launch({ exe, env });
    await update();
    await portIsFree();
    s = { ...(await connect()), app: { pid: Number(pidsOf(exe)[0]) } };
    await s.page.getByText(/the update was not installed/).first().waitFor();
    assert.equal(listed(), '0.0.1');
    await s.browser.close();
    spawnSync('taskkill', ['/PID', String(s.app.pid)]);
    await until('the end', () => pidsOf(exe).length === 0);
  });

  await step('the update installs the new version and starts it', async () => {
    offer.data = fs.readFileSync(newMsi);
    s = await launch({ exe, env });
    await update();
    await until('the new version', () => listed() === version && pidsOf(exe).length > 0, 120_000);
    s = null;
    await sleep(5000);
    const [pid] = pidsOf(exe);
    assert.ok(pid, 'it stays open');
    spawnSync('taskkill', ['/PID', pid]);
    await until('the end', () => pidsOf(exe).length === 0);
    msi('/x', path.resolve(newMsi));
    assert.equal(fs.existsSync(exe), false);
  });
}

try {
  forgetSettings();
  const [mode, ...files] = process.argv.slice(2);
  if (mode === '--installed') await installed(...files);
  else await portable();
} catch (e) {
  await s?.page?.screenshot({ path: path.join(SHOTS, 'update-failure.png') }).catch(() => {});
  console.error('FAIL |', e);
  if (s?.app?.pid) spawnSync('taskkill', ['/PID', String(s.app.pid), '/T', '/F']);
  process.exitCode = 1;
}
process.exit(process.exitCode ?? 0);
