import { t } from '../i18n';
import { THEMES, themeById, themeName, type Theme } from '../lib/themes';

/** A window in the theme's colours: ground, chart, panel, one filled button, two curves. */
function Picture({ theme, clip }: { theme: Theme; clip?: string }) {
  const c = theme.colors;
  return (
    <g clip-path={clip}>
      <rect width="120" height="58" fill={c['bg']} />
      <rect x="5" y="12" width="74" height="40" rx="3" fill={c['code-bg']} />
      <rect x="84" y="12" width="31" height="40" rx="3" fill={c['surface']} />
      <rect x="5" y="4" width="16" height="5" rx="2.5" fill={c['accent']} />
      <path d="M9 40V22h16v18h16V22h16v18h16" fill="none" stroke={c['series-1']} stroke-width="1.5" />
      <path d="M9 34c8-12 16 12 24 0s16 12 24 0 12 6 16 0" fill="none" stroke={c['series-4']} stroke-width="1.5" />
    </g>
  );
}

function Tile({ id, name, value, onChange }: { id: string; name: string; value: string; onChange: (id: string) => void }) {
  const theme = themeById(id);
  return (
    <button type="button" role="radio" class="theme-tile" aria-checked={value === id} onClick={() => onChange(id)}>
      <svg viewBox="0 0 120 58" aria-hidden="true">
        {theme ? (
          <Picture theme={theme} />
        ) : (
          <>
            <clipPath id="theme-half">
              <path d="M0 0h72L48 58H0z" />
            </clipPath>
            <Picture theme={themeById('bugra-light')!} />
            <Picture theme={themeById('bugra')!} clip="url(#theme-half)" />
          </>
        )}
      </svg>
      <span class="truncate">{name}</span>
    </button>
  );
}

/** bugra's own seven first; the rest of the collection opens below them. */
export function ThemePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const own = THEMES.filter((x) => x.from === 'kendi');
  const more = THEMES.filter((x) => x.from !== 'kendi');
  const tile = (x: Theme) => <Tile key={x.id} id={x.id} name={themeName(x)} value={value} onChange={onChange} />;
  return (
    <div role="radiogroup" aria-label={t('settings.theme')}>
      <div class="theme-grid">
        <Tile id="system" name={t('themes.system')} value={value} onChange={onChange} />
        {own.map(tile)}
      </div>
      <details class="theme-more" open={more.some((x) => x.id === value)}>
        <summary>{t('settings.moreThemes', { count: more.length })}</summary>
        <div class="theme-grid">{more.map(tile)}</div>
      </details>
    </div>
  );
}
