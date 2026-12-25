import { describe, expect, it } from 'vitest';
import { AppError } from '../api/invoke';
import { setLanguage } from '../i18n';
import { toasts } from '../state/toasts';
import { attempt } from './attempt';

describe('attempt', () => {
  it('shows the error of a failed action and nothing for a good one', async () => {
    setLanguage('en');
    await attempt(() => Promise.resolve());
    expect(toasts.value).toEqual([]);
    await attempt(() => Promise.reject(new AppError('not_found', 'C:\\gone.exe')));
    expect(toasts.value.map((t) => [t.tone, t.message])).toEqual([['warn', 'Error: C:\\gone.exe was not found.']]);
  });
});
