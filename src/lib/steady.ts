/**
 * Lists that sort themselves every second must not move a row away from under the pointer: a click
 * meant for one app would switch off another. While the pointer is over such a list its rows stay
 * where they are, new ones go to the end, and the numbers go on changing.
 */
import { useComputed, useSignal, type ReadonlySignal } from '@preact/signals';
import { useRef } from 'preact/hooks';

/** The rows of `order` in that order, as long as they exist at all, then the new ones of `list`. */
export function keepOrder<T>(order: string[], all: T[], list: T[], keyOf: (row: T) => string): T[] {
  const rows = new Map(all.map((x) => [keyOf(x), x]));
  const held = new Set(order);
  return [...order.flatMap((k) => rows.get(k) ?? []), ...list.filter((x) => !held.has(keyOf(x)))];
}

interface Source<T> {
  /** Every row there is, shown or not. */
  all: () => T[];
  /** The rows to show, in their order now. */
  list: () => T[];
  keyOf: (row: T) => string;
  /** What the person chose (filter, search, order): when it changes, the list follows at once. */
  rule?: () => string;
  limit?: number;
}

export function useSteady<T>({ all, list, keyOf, rule, limit }: Source<T>): { rows: ReadonlySignal<T[]>; hold: { onMouseMove: () => void; onMouseLeave: () => void } } {
  const over = useSignal(false);
  const last = useRef({ order: [] as string[], rule: '' });
  const rows = useComputed(() => {
    const now = rule?.() ?? '';
    const fresh = list();
    const result = (over.value && now === last.current.rule ? keepOrder(last.current.order, all(), fresh, keyOf) : fresh).slice(0, limit);
    last.current = { order: result.map(keyOf), rule: now };
    return result;
  });
  return { rows, hold: { onMouseMove: () => (over.value = true), onMouseLeave: () => (over.value = false) } };
}
