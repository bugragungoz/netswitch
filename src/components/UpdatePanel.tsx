import { api } from '../api';
import { locale, t } from '../i18n';
import { attempt } from '../lib/attempt';
import { REPO_URL } from '../lib/commands';
import { formatBytes } from '../lib/format';
import { update } from '../state/update';
import { Button } from './Button';

const FAILED = new Set(['offline', 'refused', 'noFile', 'corrupt', 'notWritable', 'install']);
const open = (path: string) => void attempt(() => api.openUrl(`${REPO_URL}/${path}`));

/** The update, in exactly one state at a time. */
export function UpdatePanel() {
  const u = update.value;
  const ask = () => void attempt(() => api.updateAsk(false));
  const itsPage = (version: string) => (
    <Button icon="external" onClick={() => open(`releases/tag/v${version}`)}>
      {t('update.page')}
    </Button>
  );

  if (u.state === 'available') {
    return (
      <div class="update-card">
        <p>{t('update.available', { version: u.version, date: u.date })}</p>
        {u.news.length ? (
          <div class="update-news" tabIndex={0}>
            {u.news.map((n) => (
              <div key={n.title}>
                {n.title ? <strong>{n.title}</strong> : null}
                <ul>
                  {n.items.map((item) => (
                    <li key={item}>{item.replace(/`/g, '')}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
        <div class="row">
          <Button variant="primary" icon="refresh" onClick={() => void attempt(() => api.updateDownload())}>
            {t('update.download')}
          </Button>
          {itsPage(u.version)}
        </div>
      </div>
    );
  }
  if (u.state === 'downloading') {
    const percent = Math.min(100, Math.round((u.got / u.size) * 100));
    return (
      <div class="update-card">
        <p class="num">{t('update.downloading', { version: u.version, got: formatBytes(u.got), size: formatBytes(u.size) })}</p>
        <div class="progress" role="progressbar" aria-label={t('update.progress')} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${percent}%` }} />
        </div>
        <div class="row">
          <Button onClick={() => void attempt(() => api.updateCancel())}>{t('common.cancel')}</Button>
        </div>
      </div>
    );
  }
  if (u.state === 'ready') {
    return (
      <div class="update-card">
        <p>{t('update.ready', { version: u.version })}</p>
        <p class="note">{t(u.installed ? 'update.readyInstalled' : 'update.readyPortable')}</p>
        <div class="row">
          <Button variant="primary" icon="refresh" onClick={() => void attempt(() => api.updateInstall())}>
            {t('update.install')}
          </Button>
          {itsPage(u.version)}
        </div>
      </div>
    );
  }
  if (u.state === 'failed') {
    return (
      <div class="update-card">
        <p class="tone-warn" role="alert">
          {t(`update.failed.${FAILED.has(u.code) ? u.code : 'internal'}`, { detail: u.detail, version: __APP_VERSION__ })}
        </p>
        <div class="row">
          <Button icon="refresh" onClick={ask}>
            {t('update.again')}
          </Button>
          <Button icon="external" onClick={() => open('releases')}>
            {t('update.all')}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div class="row">
      <Button icon="refresh" onClick={ask} disabled={u.state === 'asking'}>
        {t('update.ask')}
      </Button>
      <span class="note" role="status">
        {u.state === 'asking' ? t('update.asking') : null}
        {u.state === 'newest' ? t('update.newest', { time: new Date(u.askedAt).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' }) }) : null}
      </span>
    </div>
  );
}
