/** The in-app update as the Rust side reports it. */
import { signal } from '@preact/signals';
import { api } from '../api';
import type { UpdateStatus } from '../api/types';

export const update = signal<UpdateStatus>({ state: 'notAsked' });

export async function watchUpdate(): Promise<void> {
  await api.onUpdateStatus((s) => (update.value = s));
  update.value = await api.updateStatus();
}
