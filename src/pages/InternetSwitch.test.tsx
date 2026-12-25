import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppStat } from '../api/types';
import { setLanguage } from '../i18n';
import { runLastAction, toasts } from '../state/toasts';
import { InternetSwitch } from './InternetSwitch';

const setAppBlocked = vi.fn(async () => {});
vi.mock('../api', () => ({ api: { setAppBlocked: (...args: unknown[]) => setAppBlocked(...(args as [])) } }));
vi.mock('../state/monitor', () => ({ refresh: async () => {} }));

function app(over: Partial<AppStat> = {}): AppStat {
  return {
    key: 'c:\\apps\\demo.exe',
    name: 'Demo',
    path: 'C:\\Apps\\demo.exe',
    pids: [10],
    rate: { in: 0, out: 0 },
    total: { in: 0, out: 0 },
    history: [],
    connections: 0,
    listening: 0,
    hosts: 0,
    firstSeen: 0,
    lastActive: null,
    blocked: false,
    protected: false,
    ...over,
  };
}

beforeEach(() => {
  setLanguage('en');
  setAppBlocked.mockClear();
  toasts.value = [];
});

describe('InternetSwitch', () => {
  it('blocks at once and offers to undo it', async () => {
    render(<InternetSwitch app={app()} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Internet access for Demo' }));
    await waitFor(() => expect(setAppBlocked).toHaveBeenCalledWith('C:\\Apps\\demo.exe', 'Demo', true));
    await waitFor(() => expect(toasts.value).toHaveLength(1));
    expect(toasts.value[0]).toMatchObject({ message: 'Demo is blocked.', actionLabel: 'Undo' });
    await runLastAction();
    expect(setAppBlocked).toHaveBeenLastCalledWith('C:\\Apps\\demo.exe', 'Demo', false);
    expect(toasts.value).toHaveLength(0);
  });

  it('offers no undo for a block that failed', async () => {
    setAppBlocked.mockRejectedValueOnce({ code: 'firewall_failed', detail: 'x' });
    render(<InternetSwitch app={app()} />);
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(toasts.value).toHaveLength(1));
    expect(toasts.value[0]!.tone).toBe('warn');
    expect(toasts.value[0]!.onAction).toBeUndefined();
  });

  it('gives the internet back', async () => {
    render(<InternetSwitch app={app({ blocked: true })} />);
    const sw = screen.getByRole('switch');
    expect(sw.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(sw);
    await waitFor(() => expect(setAppBlocked).toHaveBeenCalledWith('C:\\Apps\\demo.exe', 'Demo', false));
  });

  it('cannot switch off a part of Windows or a process without a program', () => {
    render(<InternetSwitch app={app({ name: 'Host', protected: true })} />);
    render(<InternetSwitch app={app({ name: 'System', path: null })} />);
    const [windows, system] = screen.getAllByRole('switch') as HTMLButtonElement[];
    expect(windows!.disabled).toBe(true);
    expect(windows!.textContent).toBe('Part of Windows');
    expect(system!.disabled).toBe(true);
    expect(system!.textContent).toBe('No program');
  });
});
