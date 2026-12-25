import { describe, expect, it } from 'vitest';
import { keepOrder } from './steady';

const rows = (keys: string) => [...keys].map((k) => ({ k }));
const kept = (order: string, all: string, list: string) => keepOrder([...order], rows(all), rows(list), (x) => x.k).map((x) => x.k).join('');

describe('keepOrder', () => {
  it('leaves rows where they are, adds new ones at the end and drops those that are gone', () => {
    expect(kept('abc', 'cab', 'cab')).toBe('abc');
    expect(kept('abc', 'dcab', 'dcab')).toBe('abcd');
    expect(kept('abc', 'ca', 'ca')).toBe('ac');
  });
  it('keeps a row that no longer passes the filter', () => {
    expect(kept('abc', 'abc', 'ac')).toBe('abc');
  });
});
