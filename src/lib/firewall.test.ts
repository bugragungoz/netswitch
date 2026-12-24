import { describe, expect, it } from 'vitest';
import { canRestore } from './firewall';

const app = (over: object) => ({ name: 'A', programs: ['C:\\A\\a.exe'], rules: 2, complete: true, ...over });

describe('canRestore', () => {
  it('is false for rules that blocking again would not bring back', () => {
    expect(canRestore(app({}))).toBe(true);
    expect(canRestore(app({ complete: false }))).toBe(false);
    expect(canRestore(app({ programs: ['C:\\A\\a.exe', 'c:\\WINDOWS\\system32\\x.exe'] }))).toBe(false);
  });
});
