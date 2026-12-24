/**
 * The backend: the Rust commands inside the app, or a simulation with made-up data when the page
 * runs in a plain browser (`npm run dev:web`, the UI tests and the screenshots).
 */
import type { AppOnline, MonitorState, Settings, UpdateStatus, WindowAction, WindowState } from './types';
import { call } from './invoke';
import { mockApi } from './mock';

export interface Api {
  readonly simulated: boolean;
  getState(): Promise<MonitorState>;
  getSettings(): Promise<Settings>;
  setSettings(settings: Settings): Promise<Settings>;
  setAppBlocked(path: string, name: string, blocked: boolean): Promise<void>;
  unblockApplication(name: string): Promise<number>;
  unblockAll(): Promise<number>;
  backupFirewall(): Promise<string>;
  revealProgram(path: string): Promise<void>;
  openFirewallConsole(): Promise<void>;
  openUrl(url: string): Promise<void>;
  /** Calls back with apps that reach the internet for the first time; returns an unsubscribe. */
  onAppsOnline(callback: (apps: AppOnline[]) => void): Promise<() => void>;
  notify(title: string, body: string): Promise<void>;
  windowState(): Promise<WindowState>;
  onWindowState(callback: (state: WindowState) => void): Promise<() => void>;
  windowAction(action: WindowAction): Promise<void>;
  updateStatus(): Promise<UpdateStatus>;
  onUpdateStatus(callback: (status: UpdateStatus) => void): Promise<() => void>;
  /** Asks github.com for the latest version; silent ones do not report a failure. */
  updateAsk(silent: boolean): Promise<void>;
  updateDownload(): Promise<void>;
  updateCancel(): Promise<void>;
  /** Closes netSwitch and starts the new version. */
  updateInstall(): Promise<void>;
}

async function on<T>(event: string, callback: (payload: T) => void): Promise<() => void> {
  const { listen } = await import('@tauri-apps/api/event');
  return listen<T>(event, (e) => callback(e.payload));
}

const tauriApi: Api = {
  simulated: false,
  getState: () => call('get_state'),
  getSettings: () => call('get_settings'),
  setSettings: (settings) => call('set_settings', { settings }),
  setAppBlocked: (path, name, blocked) => call('set_app_blocked', { path, name, blocked }),
  unblockApplication: (name) => call('unblock_application', { name }),
  unblockAll: () => call('unblock_all'),
  backupFirewall: () => call('backup_firewall'),
  revealProgram: (path) => call('reveal_program', { path }),
  openFirewallConsole: () => call('open_firewall_console'),
  async openUrl(url) {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(url);
  },
  onAppsOnline: (callback) => on('apps-online', callback),
  windowState: () => call('window_state'),
  onWindowState: (callback) => on('window-state', callback),
  windowAction: (action) => call('window_action', { action }),
  updateStatus: () => call('update_status'),
  onUpdateStatus: (callback) => on('update-status', callback),
  updateAsk: (silent) => call('update_ask', { silent }),
  updateDownload: () => call('update_download'),
  updateCancel: () => call('update_cancel'),
  updateInstall: () => call('update_install'),
  async notify(title, body) {
    const n = await import('@tauri-apps/plugin-notification');
    let granted = await n.isPermissionGranted();
    if (!granted) granted = (await n.requestPermission()) === 'granted';
    if (granted) n.sendNotification({ title, body });
  },
};

export const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const api: Api = inTauri ? tauriApi : mockApi;
