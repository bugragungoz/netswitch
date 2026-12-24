import { api } from '../api';
import { t } from '../i18n';
import { attempt } from '../lib/attempt';
import { REPO_URL } from '../lib/commands';
import { formatRate } from '../lib/format';
import { monitor, readError, snapshot } from '../state/monitor';
import { rateUnit } from '../state/settings';
import { settingsSection } from '../state/ui';
import { update } from '../state/update';
import { Icon } from './Icon';

/** What is going on (left), the speeds (middle), the version and the project (right). */
export function StatusBar() {
  const state = monitor.value;
  const snap = snapshot.value;
  const unit = rateUnit.value;
  const problems = state?.errors ?? [];
  let what: { text: string; title?: string; tone?: string };
  if (readError.value) what = { text: t('status.noConnection', { detail: readError.value }), tone: 'tone-warn' };
  else if (state && !state.supported) what = { text: t('status.notWindows') };
  else if (snap && !snap.perApp) what = { text: t('status.totalsOnly'), title: t('status.totalsOnlyHint', { reason: state?.traceError ?? '' }), tone: 'tone-warn' };
  else if (api.simulated) what = { text: t('status.demo'), title: t('status.demoHint') };
  else what = { text: t('status.perApp') };
  const u = update.value;

  return (
    <footer class="statusbar">
      <span class={`status-item ${what.tone ?? ''}`} title={what.title}>
        {what.tone ? <Icon name="alert" size={14} /> : null}
        {what.text}
      </span>
      {problems.length ? (
        <span class="status-item tone-warn" title={problems.join('\n')}>
          <Icon name="alert" size={14} />
          {t('status.problems', { count: problems.length })}
        </span>
      ) : null}
      {snap ? (
        <span class="status-item status-rates num">
          <Icon name="arrowDown" size={14} />
          <span class="status-rate">{formatRate(snap.rate.in, unit)}</span>
          <Icon name="arrowUp" size={14} />
          <span class="status-rate">{formatRate(snap.rate.out, unit)}</span>
        </span>
      ) : null}
      <span class="status-item mono status-end">v{__APP_VERSION__}</span>
      {u.state === 'available' || u.state === 'ready' ? (
        <button type="button" class="status-item mono status-new" onClick={() => (settingsSection.value = 'about')}>
          {t('update.status', { version: u.version })}
        </button>
      ) : null}
      <button type="button" class="status-item" onClick={() => void attempt(() => api.openUrl(REPO_URL))} aria-label={t('status.github')} title={t('status.github')}>
        <Icon name="github" size={14} />
      </button>
    </footer>
  );
}
