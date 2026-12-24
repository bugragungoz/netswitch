/** Runs something a click started and shows its error, for actions with nothing else to report. */
import { toast } from '../state/toasts';
import { errorMessage } from './errors';

export async function attempt(work: () => Promise<unknown>): Promise<void> {
  try {
    await work();
  } catch (e) {
    toast(errorMessage(e), { tone: 'warn' });
  }
}
