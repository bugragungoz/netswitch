/** The window as its title bar shows it. */
import { signal } from '@preact/signals';
import { api } from '../api';
import type { WindowState } from '../api/types';

export const windowState = signal<WindowState>({ maximized: false, fullscreen: false, focused: true });

export async function watchWindow(): Promise<void> {
  await api.onWindowState((s) => (windowState.value = s));
  windowState.value = await api.windowState();
}
