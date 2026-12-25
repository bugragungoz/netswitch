/** Where the window is: the page, what lies on top of it, the open app, and the page filters. */
import { signal } from '@preact/signals';

export type Page = 'overview' | 'apps' | 'connections' | 'blocked';
export const PAGES: { page: Page; icon: string }[] = [
  { page: 'overview', icon: 'activity' },
  { page: 'apps', icon: 'apps' },
  { page: 'connections', icon: 'link' },
  { page: 'blocked', icon: 'shieldOff' },
];

export type Section = 'appearance' | 'network' | 'about';
export const SECTIONS: { id: Section; icon: string }[] = [
  { id: 'appearance', icon: 'contrast' },
  { id: 'network', icon: 'shield' },
  { id: 'about', icon: 'mark' },
];

export const page = signal<Page>('overview');
/** The open section of the settings, or null while they are closed. */
export const settingsSection = signal<Section | null>(null);
export const overlay = signal<'commands' | 'keys' | null>(null);
export const selectedApp = signal<string | null>(null);

export const appSearch = signal('');
export const appFilter = signal<'online' | 'all' | 'blocked'>('all');

export const connectionSearch = signal('');
export const showTcp = signal(true);
export const showUdp = signal(true);
export const hideLocal = signal(false);

/** Opens an app's details on the Apps page. */
export function openApp(key: string): void {
  selectedApp.value = key;
  page.value = 'apps';
}

/** Shows the connections of one app. */
export function showConnectionsOf(appName: string): void {
  connectionSearch.value = appName;
  page.value = 'connections';
}
