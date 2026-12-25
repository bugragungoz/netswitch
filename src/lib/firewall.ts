/**
 * Blocking and unblocking. Both happen at once and offer Undo; a question comes only before what
 * netSwitch cannot bring back exactly.
 */
import { api } from '../api';
import type { BlockedApp } from '../api/types';
import { t } from '../i18n';
import { refresh } from '../state/monitor';
import { toast, toasts } from '../state/toasts';
import { errorMessage } from './errors';

async function change(work: () => Promise<unknown>): Promise<boolean> {
  // Undo takes back the last change; an older offer would now do something else.
  toasts.value = toasts.value.filter((x) => !x.onAction);
  try {
    await work();
    return true;
  } catch (e) {
    toast(errorMessage(e), { tone: 'warn' });
    return false;
  } finally {
    await refresh();
  }
}

/** Cuts one program off, or gives its internet back. */
export async function setBlocked(path: string, name: string, blocked: boolean): Promise<void> {
  if (!(await change(() => api.setAppBlocked(path, name, blocked)))) return;
  toast(blocked ? t('apps.blocked', { name }) : t('apps.unblocked', { name }), {
    tone: 'ok',
    actionLabel: t('common.undo'),
    onAction: async () => void (await change(() => api.setAppBlocked(path, name, !blocked))),
  });
}

/** Whether blocking its programs again would restore what unblocking takes away. */
export function canRestore(app: BlockedApp): boolean {
  return app.complete && !app.programs.some((p) => /^[a-z]:\\windows\\/i.test(p));
}

export async function unblock(app: BlockedApp): Promise<void> {
  if (!(await change(() => api.unblockApplication(app.name)))) return;
  const undo = async () => {
    await change(async () => {
      for (const program of app.programs) await api.setAppBlocked(program, app.name, true);
    });
  };
  toast(t('blocked.appUnblocked', { name: app.name }), { tone: 'ok', ...(canRestore(app) ? { actionLabel: t('common.undo'), onAction: undo } : {}) });
}
