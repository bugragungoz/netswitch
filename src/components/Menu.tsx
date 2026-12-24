import { useLayoutEffect, useRef } from 'preact/hooks';

export interface MenuItem {
  label: string;
  key?: string | undefined;
  /** Why it cannot be used now: the item is dimmed and says so in its tooltip. */
  disabled?: string | undefined;
  run: () => void;
}

/** A menu at a point of the window: arrow keys move, Escape and a click elsewhere close it. */
export function Menu({ label, items, x, y, onClose }: { label: string; items: (MenuItem | null)[]; x: number; y: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const box = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    // Stay inside the window.
    box.style.left = `${Math.max(4, Math.min(x, window.innerWidth - box.offsetWidth - 4))}px`;
    box.style.top = `${Math.max(4, Math.min(y, window.innerHeight - box.offsetHeight - 4))}px`;
    const buttons = [...box.querySelectorAll<HTMLButtonElement>('button')];
    buttons[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[e.key];
      if (to !== undefined) buttons[(to + buttons.length) % buttons.length]?.focus();
      else if (e.key === 'Escape' || e.key === 'Tab') close.current();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const onDown = (e: Event) => {
      if (!box.contains(e.target as Node)) close.current();
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onDown, true);
    window.addEventListener('blur', onDown);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('mousedown', onDown, true);
      window.removeEventListener('blur', onDown);
      if (box.contains(document.activeElement) || document.activeElement === document.body) opener?.focus?.();
    };
  }, [x, y]);

  return (
    <div ref={ref} class="menu" role="menu" aria-label={label}>
      {items.map((item, i) =>
        item ? (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            aria-disabled={item.disabled ? true : undefined}
            title={item.disabled}
            onClick={() => {
              if (item.disabled) return;
              onClose();
              item.run();
            }}
          >
            <span>{item.label}</span>
            {item.key ? <kbd>{item.key}</kbd> : null}
          </button>
        ) : (
          <hr key={i} />
        ),
      )}
    </div>
  );
}
