import { useEffect } from 'preact/hooks';
import { api } from './api';
import { t } from './i18n';
import { attempt } from './lib/attempt';
import { onKeyDown } from './lib/commands';
import { startPolling } from './state/monitor';
import { loadSettings, settings } from './state/settings';
import { toast } from './state/toasts';
import { overlay, page, settingsSection } from './state/ui';
import { update, watchUpdate } from './state/update';
import { watchWindow } from './state/window';
import { CommandSearch, KeysDialog } from './components/CommandSearch';
import { ConfirmHost } from './components/ConfirmHost';
import { SettingsWindow } from './components/SettingsWindow';
import { Snackbars } from './components/Snackbars';
import { StatusBar } from './components/StatusBar';
import { TitleBar } from './components/TitleBar';
import { Apps } from './pages/Apps';
import { Blocked } from './pages/Blocked';
import { Connections } from './pages/Connections';
import { Overview } from './pages/Overview';

async function start() {
  await Promise.all([loadSettings(), watchWindow(), watchUpdate()]);
  const u = update.value;
  if (u.state === 'failed') toast(t(`update.failed.${u.code}`, { detail: u.detail, version: __APP_VERSION__ }), { tone: 'warn' });
  else if (settings.value?.checkUpdates) await api.updateAsk(true);
}

/** Text can still be copied from a field's own menu; elsewhere a browser's menu has no place. */
function onContextMenu(e: Event) {
  if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
}

export function App() {
  useEffect(() => {
    void attempt(start);
    startPolling();
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('contextmenu', onContextMenu);
    let off: (() => void) | null = null;
    void api
      .onAppsOnline((list) => {
        for (const a of list) {
          toast(t('notify.title', { name: a.name }), { tone: 'info' });
          if (settings.value?.notifyNewApps) void api.notify(t('notify.title', { name: a.name }), t('notify.body'));
        }
      })
      .then((unsubscribe) => (off = unsubscribe));
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('contextmenu', onContextMenu);
      off?.();
    };
  }, []);

  const current = page.value;
  const section = settingsSection.value;
  return (
    <div class="app">
      <TitleBar />
      <main id="main" class="main" tabIndex={-1}>
        {current === 'overview' ? <Overview /> : null}
        {current === 'apps' ? <Apps /> : null}
        {current === 'connections' ? <Connections /> : null}
        {current === 'blocked' ? <Blocked /> : null}
      </main>
      <StatusBar />
      <Snackbars />
      {section ? <SettingsWindow section={section} /> : null}
      {overlay.value === 'keys' ? <KeysDialog /> : null}
      {overlay.value === 'commands' ? <CommandSearch /> : null}
      <ConfirmHost />
    </div>
  );
}
