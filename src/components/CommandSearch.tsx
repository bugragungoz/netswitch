import { useComputed, useSignal } from '@preact/signals';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { locale, t } from '../i18n';
import { commands, keyList } from '../lib/commands';
import { overlay } from '../state/ui';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

/** Lower case without accents, so "guvenlik" finds "Güvenlik". */
const plain = (s: string) => s.toLocaleLowerCase(locale.value).normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');

/** Ctrl+K: every command, page and setting by name. */
export function CommandSearch() {
  const query = useSignal('');
  const at = useSignal(0);
  const list = useRef<HTMLUListElement>(null);
  const found = useComputed(() => {
    const words = plain(query.value).split(/\s+/).filter(Boolean);
    return commands(locale.value).filter((c) => words.every((w) => plain(c.label).includes(w)));
  });
  const close = () => (overlay.value = null);
  const run = (i: number) => {
    const c = found.value[i];
    if (!c) return;
    close();
    c.run();
  };
  useLayoutEffect(() => {
    list.current?.children[at.value]?.scrollIntoView({ block: 'nearest' });
  }, [at.value]);

  return (
    <div class="bg-scrim is-top" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        class="command-search"
        role="dialog"
        aria-modal="true"
        aria-label={t('commands.title')}
        onKeyDown={(e) => {
          const n = found.value.length;
          if (e.key === 'ArrowDown') at.value = n ? (at.value + 1) % n : 0;
          else if (e.key === 'ArrowUp') at.value = n ? (at.value + n - 1) % n : 0;
          else if (e.key === 'Enter') run(at.value);
          else if (e.key === 'Escape') close();
          else if (e.key !== 'Tab') return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <label class="command-field">
          <Icon name="search" size={17} />
          <input
            ref={(el) => el?.focus()}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-list"
            aria-activedescendant={found.value[at.value] ? `command-${at.value}` : undefined}
            aria-label={t('commands.title')}
            placeholder={t('commands.placeholder')}
            value={query.value}
            onInput={(e) => {
              query.value = e.currentTarget.value;
              at.value = 0;
            }}
          />
        </label>
        <ul id="command-list" ref={list} class="command-list" role="listbox" aria-label={t('commands.title')}>
          {found.value.map((c, i) => (
            <li key={c.id} id={`command-${i}`} role="option" aria-selected={i === at.value} onMouseMove={() => (at.value = i)} onClick={() => run(i)}>
              <Icon name={c.icon} size={17} />
              <span>{c.label}</span>
              {c.key ? <kbd>{c.key}</kbd> : null}
            </li>
          ))}
        </ul>
        {found.value.length === 0 ? <p class="command-none muted">{t('commands.none', { query: query.value.trim() })}</p> : null}
      </div>
    </div>
  );
}

export function KeyTable() {
  return (
    <dl class="key-table">
      {keyList().map(([key, what]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{what}</dd>
        </div>
      ))}
    </dl>
  );
}

/** F1 */
export function KeysDialog() {
  return (
    <Dialog title={t('commands.keys')} onClose={() => (overlay.value = null)}>
      <KeyTable />
    </Dialog>
  );
}
