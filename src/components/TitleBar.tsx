/**
 * The title bar is the toolbar: identity, pages, state, settings, window buttons, in that order.
 * Its empty part moves the window (Tauri's drag region, which also maximizes on a double click).
 * With Windows' own bar switched on, the same row stays below it without the window buttons.
 */
import { useSignal } from '@preact/signals';
import { api } from '../api';
import type { WindowAction } from '../api/types';
import { formatNumber, locale, t } from '../i18n';
import { attempt } from '../lib/attempt';
import { commands } from '../lib/commands';
import { blocked, monitor, onlineApps, openConnections, readError, snapshot } from '../state/monitor';
import { settings } from '../state/settings';
import { overlay, page, PAGES, settingsSection, type Page } from '../state/ui';
import { windowState } from '../state/window';
import { Icon } from './Icon';
import { Menu } from './Menu';

const COUNT: Partial<Record<Page, () => number>> = {
  apps: () => onlineApps.value.length,
  connections: () => openConnections.value.length,
  blocked: () => blocked.value.length,
};

function State() {
  const state = monitor.value;
  const snap = snapshot.value;
  const [tone, word] =
    readError.value || (state && !state.supported) ? ['off', t('window.stopped')] : snap && !snap.perApp ? ['caution', t('window.totals')] : ['ok', t('window.live')];
  return (
    <span class="titlebar-state" title={word}>
      <span class={`dot dot-${tone}`} />
      <span class="titlebar-word">{word}</span>
    </span>
  );
}

function WindowButton({ action, label, icon }: { action: WindowAction; label: string; icon: string }) {
  return (
    <button type="button" class={`winbtn winbtn-${action}`} aria-label={label} title={label} onClick={() => void attempt(() => api.windowAction(action))}>
      <Icon name={icon} size={17} />
    </button>
  );
}

export function TitleBar() {
  const menu = useSignal<{ x: number; y: number } | null>(null);
  const { maximized, fullscreen, focused } = windowState.value;
  const own = settings.value?.ownTitleBar ?? true;
  const filled = maximized || fullscreen;

  const byId = (id: string) => {
    const c = commands(locale.value).find((x) => x.id === id)!;
    return { label: c.label, key: c.key, run: c.run };
  };

  return (
    <header class={`titlebar ${focused ? '' : 'is-blurred'}`} data-tauri-drag-region={own && !fullscreen ? 'deep' : 'false'}>
      <button
        type="button"
        class="identity"
        aria-haspopup="menu"
        aria-expanded={menu.value !== null}
        aria-label={t('window.menu')}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          menu.value = { x: r.left, y: r.bottom + 6 };
        }}
      >
        <Icon name="mark" size={20} class="identity-mark" />
        <span>netSwitch</span>
        <Icon name="chevronDown" size={14} class="identity-chevron" />
      </button>
      <span class="titlebar-sep" />
      <nav class="views" aria-label={t('nav.label')}>
        {PAGES.map((p) => {
          const count = COUNT[p.page]?.();
          const name = t(`nav.${p.page}`);
          return (
            <button key={p.page} type="button" class="nav-item" aria-label={count ? `${name} ${formatNumber(count)}` : name} title={name} aria-current={page.value === p.page ? 'page' : undefined} onClick={() => (page.value = p.page)}>
              <Icon name={p.icon} size={17} />
              <span class="nav-label">{name}</span>
              {count === undefined ? null : <span class="nav-count num">{formatNumber(count)}</span>}
            </button>
          );
        })}
      </nav>
      <span class="titlebar-space" />
      <State />
      <span class="titlebar-sep" />
      <button type="button" class="bg-iconbtn bg-iconbtn-sm" aria-label={t('settings.open', { key: 'Ctrl+,' })} title={t('settings.open', { key: 'Ctrl+,' })} onClick={() => (settingsSection.value = 'appearance')}>
        <Icon name="settings" size={17} />
      </button>
      {own ? (
        <div class="winbtns">
          <WindowButton action="minimize" label={t('window.minimize')} icon="minimize" />
          <WindowButton action="maximize" label={t(filled ? 'window.restore' : 'window.maximize')} icon={filled ? 'restore' : 'maximize'} />
          <WindowButton action="close" label={t('window.close')} icon="close" />
        </div>
      ) : (
        <span class="titlebar-end" />
      )}
      {menu.value ? (
        <Menu
          label={t('window.menu')}
          x={menu.value.x}
          y={menu.value.y}
          onClose={() => (menu.value = null)}
          items={[{ label: t('commands.title'), key: 'Ctrl+K', run: () => (overlay.value = 'commands') }, byId('fullscreen'), null, byId('keys'), null, byId('quit')]}
        />
      ) : null}
    </header>
  );
}
