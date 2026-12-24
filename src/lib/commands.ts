/** Every command that has a key or shows up in the command search, in one list. */
import { api } from '../api';
import type { InterfaceSize } from '../api/types';
import { t } from '../i18n';
import { saveSettings, settings } from '../state/settings';
import { runLastAction, toasts } from '../state/toasts';
import { overlay, page, PAGES, SECTIONS, settingsSection } from '../state/ui';
import { attempt } from './attempt';
import { errorMessage } from './errors';
import { toast } from '../state/toasts';

export const REPO_URL = 'https://github.com/bugragungoz/netswitch';
export const manualUrl = (locale: string) => `${REPO_URL}/blob/master/docs/${locale === 'tr' ? 'MANUAL.tr.md' : 'MANUAL.md'}`;

export const SIZES: InterfaceSize[] = [90, 100, 110, 125, 150];

export interface Command {
  id: string;
  label: string;
  icon: string;
  key?: string;
  run: () => void;
}

export function setSize(step: 1 | -1 | 0): void {
  const now = settings.value?.interfaceSize ?? 100;
  const next = step === 0 ? 100 : SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(now) + step))]!;
  if (next !== now) void attempt(() => saveSettings({ interfaceSize: next }));
}

export function askForUpdate(): void {
  settingsSection.value = 'about';
  void attempt(() => api.updateAsk(false));
}

export function backUpFirewall(): Promise<void> {
  return api.backupFirewall().then(
    (path) => void toast(t('blocked.backupDone', { path }), { tone: 'ok' }),
    (e) => void toast(errorMessage(e), { tone: 'warn' }),
  );
}

export function commands(locale: string): Command[] {
  const list: Command[] = PAGES.map((p, i) => ({ id: p.page, label: t(`nav.${p.page}`), icon: p.icon, key: `Ctrl+${i + 1}`, run: () => (page.value = p.page) }));
  for (const s of SECTIONS) {
    list.push({ id: `settings-${s.id}`, label: t('commands.settingsOf', { section: t(`settings.${s.id}`) }), icon: s.icon, ...(s.id === 'appearance' ? { key: 'Ctrl+,' } : {}), run: () => (settingsSection.value = s.id) });
  }
  // Settings that people look for by name lead to their section.
  for (const [key, section] of [
    ['settings.theme', 'appearance'],
    ['settings.size', 'appearance'],
    ['settings.language', 'appearance'],
    ['settings.units', 'appearance'],
    ['settings.ownTitleBar', 'appearance'],
    ['settings.fillScreen', 'appearance'],
    ['settings.notifyNewApps', 'network'],
    ['settings.dailyBackup', 'network'],
    ['update.atStart', 'about'],
  ] as const) {
    list.push({ id: key, label: t(key), icon: 'settings', run: () => (settingsSection.value = section) });
  }
  if (toasts.value.some((x) => x.onAction)) list.push({ id: 'undo', label: t('commands.undo'), icon: 'undo', key: 'Ctrl+Z', run: () => void runLastAction() });
  list.push(
    { id: 'backup', label: t('blocked.backup'), icon: 'backup', run: () => void backUpFirewall() },
    { id: 'firewall', label: t('blocked.openFirewall'), icon: 'external', run: () => void attempt(() => api.openFirewallConsole()) },
    { id: 'update', label: t('update.ask'), icon: 'refresh', run: askForUpdate },
    { id: 'fullscreen', label: t('commands.fullscreen'), icon: 'maximize', key: 'F11', run: () => void attempt(() => api.windowAction('fullscreen')) },
    { id: 'manual', label: t('commands.manual'), icon: 'external', run: () => void attempt(() => api.openUrl(manualUrl(locale))) },
    { id: 'keys', label: t('commands.keys'), icon: 'info', key: 'F1', run: () => (overlay.value = 'keys') },
    { id: 'quit', label: t('commands.quit'), icon: 'close', key: 'Alt+F4', run: () => void attempt(() => api.windowAction('close')) },
  );
  return list;
}

/** The nine keys the About section and F1 list. */
export const keyList = (): [string, string][] => [
  ['Ctrl+K', t('commands.title')],
  ['Ctrl+1 - 4', t('commands.pages')],
  ['Ctrl+F', t('commands.search')],
  ['Ctrl+Z', t('commands.undo')],
  ['Ctrl+,', t('settings.title')],
  ['Ctrl + - 0', t('commands.size')],
  ['F11', t('commands.fullscreen')],
  ['F1', t('commands.keys')],
  ['Esc', t('commands.closeTop')],
];

/** The program's keys. Escape belongs to whatever is open. */
export function onKeyDown(e: KeyboardEvent): void {
  const run = (work: () => void) => {
    e.preventDefault();
    work();
  };
  if (e.key === 'F11') return run(() => void attempt(() => api.windowAction('fullscreen')));
  if (e.key === 'F1') return run(() => (overlay.value = 'keys'));
  // Reloading is a browser's key; it would only drop the state of the page.
  if (e.key === 'F5' && !api.simulated) return e.preventDefault();
  if (!e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === '+' || e.key === '=') return run(() => setSize(1));
  if (e.key === '-') return run(() => setSize(-1));
  if (e.key === '0') return run(() => setSize(0));
  if (e.key === ',') return run(() => (settingsSection.value = settingsSection.value ?? 'appearance'));
  const key = e.key.toLowerCase();
  if (key === 'k') return run(() => (overlay.value = 'commands'));
  if (document.querySelector('.bg-scrim')) return;
  const target = PAGES[Number(e.key) - 1];
  if (target) return run(() => (page.value = target.page));
  if (key === 'f') return run(() => document.querySelector<HTMLInputElement>('main input[type=search]')?.focus());
  const typing = e.target instanceof HTMLInputElement;
  if (key === 'z' && !typing) return run(() => void runLastAction());
}
