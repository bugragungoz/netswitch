/** Settings: a window over the program, sections on the left, no Save. Every change applies at once. */
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { api } from '../api';
import type { Settings } from '../api/types';
import { LANGUAGES, locale, t } from '../i18n';
import { attempt } from '../lib/attempt';
import { manualUrl, REPO_URL, SIZES } from '../lib/commands';
import { themeById, themeName } from '../lib/themes';
import { saveSettings, settings, theme } from '../state/settings';
import { SECTIONS, settingsSection, type Section } from '../state/ui';
import { Button } from './Button';
import { KeyTable } from './CommandSearch';
import { useModal } from './Dialog';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { Switch } from './Switch';
import { ThemePicker } from './ThemePicker';
import { UpdatePanel } from './UpdatePanel';

const save = (patch: Partial<Settings>) => void attempt(() => saveSettings(patch));

function Segmented<T extends string | number>({ label, value, options, onChange, hidden, children }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; hidden?: boolean; children?: ComponentChildren }) {
  return (
    <div class="setting">
      {hidden ? null : <span class="setting-name">{label}</span>}
      <div class="tabs" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" class="tab" aria-checked={o.value === value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="setting-group">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Appearance({ s }: { s: Settings }) {
  return (
    <>
      <Group title={t('settings.theme')}>
        <ThemePicker value={s.theme} onChange={(id) => save({ theme: id })} />
      </Group>
      <Group title={t('settings.size')}>
        <Segmented hidden label={t('settings.size')} value={s.interfaceSize} onChange={(interfaceSize) => save({ interfaceSize })} options={SIZES.map((v) => ({ value: v, label: `${v} %` }))}>
          <span class="note">{t('settings.sizeHint')}</span>
        </Segmented>
      </Group>
      <Group title={t('settings.window')}>
        <Switch checked={s.ownTitleBar} onChange={(ownTitleBar) => save({ ownTitleBar })} label={t('settings.ownTitleBar')} hint={t('settings.ownTitleBarHint')} />
        <Switch checked={s.fillScreen} onChange={(fillScreen) => save({ fillScreen })} label={t('settings.fillScreen')} hint={t('settings.fillScreenHint')} />
      </Group>
      <Group title={t('settings.languageUnits')}>
        <Segmented
          label={t('settings.language')}
          value={s.language}
          onChange={(language) => save({ language })}
          options={[{ value: 'system' as const, label: t('settings.languageSystem') }, ...LANGUAGES.map((l) => ({ value: l.code as Settings['language'], label: l.nativeName }))]}
        />
        <Segmented
          label={t('settings.units')}
          value={s.rateUnit}
          onChange={(rateUnit) => save({ rateUnit })}
          options={[
            { value: 'bytes', label: t('settings.unitBytes') },
            { value: 'bits', label: t('settings.unitBits') },
          ]}
        />
      </Group>
    </>
  );
}

function Network({ s }: { s: Settings }) {
  return (
    <>
      <Group title={t('settings.notifications')}>
        <Switch checked={s.notifyNewApps} onChange={(notifyNewApps) => save({ notifyNewApps })} label={t('settings.notifyNewApps')} hint={t('settings.notifyNewAppsHint')} />
      </Group>
      <Group title={t('settings.firewall')}>
        <Switch checked={s.dailyBackup} onChange={(dailyBackup) => save({ dailyBackup })} label={t('settings.dailyBackup')} hint={t('settings.dailyBackupHint')} />
      </Group>
    </>
  );
}

function About({ s }: { s: Settings }) {
  const link = (url: string, label: string) => <Button onClick={() => void attempt(() => api.openUrl(url))}>{label}</Button>;
  const current = themeById(theme.value);
  return (
    <>
      <div class="about-id">
        <span class="logo-tile">
          <Icon name="mark" size={36} />
        </span>
        <div>
          <p class="about-name">
            netSwitch <span class="muted">{t('about.full')}</span>
          </p>
          <p class="about-version mono muted">{t('about.version', { version: __APP_VERSION__ })}</p>
        </div>
      </div>
      <UpdatePanel />
      <Switch checked={s.checkUpdates} onChange={(checkUpdates) => save({ checkUpdates })} label={t('update.atStart')} hint={t('update.atStartHint')} />
      <p class="about-what">{t('about.what')}</p>
      <p>
        <span class="muted">{t('about.madeBy')}</span> <strong>bugra</strong>
      </p>
      <div class="row">
        {link('https://github.com/bugragungoz', 'github.com/bugragungoz')}
        {link(REPO_URL, t('about.project'))}
        {link(manualUrl(locale.value), t('commands.manual'))}
      </div>
      <Group title={t('about.keys')}>
        <KeyTable />
      </Group>
      <p class="note about-foot">
        {t('about.foot')} {current && (current.from === 'hazır' || (current.source && !current.source.startsWith('Özgün'))) ? t('about.themeCredit', { name: themeName(current) }) : null}{' '}
        <button type="button" class="text-link" onClick={() => void attempt(() => api.openUrl(`${REPO_URL}/blob/master/docs/THEMES.md`))}>
          {t('about.themeSources')}
        </button>
      </p>
    </>
  );
}

const BODY = { appearance: Appearance, network: Network, about: About } satisfies Record<Section, unknown>;

export function SettingsWindow({ section }: { section: Section }) {
  const s = settings.value;
  const close = () => (settingsSection.value = null);
  const box = useModal(close, '[aria-current=page]');
  const scroller = useRef<HTMLDivElement>(null);
  // Each section opens at its top.
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [section]);
  if (!s) return null;
  const Body = BODY[section];

  return (
    <div class="bg-scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={box} class="settings-window" role="dialog" aria-modal="true" aria-label={t('settings.title')}>
        <nav class="settings-nav" aria-label={t('settings.title')}>
          <h2>{t('settings.title')}</h2>
          {SECTIONS.map((x) => (
            <button key={x.id} type="button" aria-current={x.id === section ? 'page' : undefined} aria-label={t(`settings.${x.id}`)} title={t(`settings.${x.id}`)} onClick={() => (settingsSection.value = x.id)}>
              <Icon name={x.icon} size={17} />
              <span>{t(`settings.${x.id}`)}</span>
            </button>
          ))}
          <small class="mono">netSwitch {__APP_VERSION__}</small>
        </nav>
        <div class="settings-main">
          <header>
            <div>
              <h2>{t(`settings.${section}`)}</h2>
              <p class="note">{t(`settings.${section}Hint`)}</p>
            </div>
            <IconButton label={t('settings.closeHint')} icon="close" size="sm" onClick={close} />
          </header>
          <div ref={scroller} class="settings-scroll">
            <Body s={s} />
          </div>
          <footer>
            <span class="note">{t('settings.saved')}</span>
            <Button variant="primary" onClick={close}>
              {t('common.done')}
            </Button>
          </footer>
        </div>
      </div>
    </div>
  );
}
