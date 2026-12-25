import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { themeById, themeName, THEMES } from './themes';

const css = readFileSync('src/styles/themes.css', 'utf8');

describe('themes', () => {
  it('are the same in the list and the style sheet, with the same colour names', () => {
    const blocks = new Map([...css.matchAll(/\[data-theme="([^"]+)"\] \{([^}]*)\}/g)].map((m) => [m[1]!, m[2]!]));
    expect([...blocks.keys()]).toEqual(THEMES.map((t) => t.id));
    const names = Object.keys(themeById('bugra')!.colors);
    for (const theme of THEMES) {
      expect(Object.keys(theme.colors)).toEqual(names);
      for (const [name, value] of Object.entries(theme.colors)) expect(blocks.get(theme.id)).toContain(`--${name}: ${value};`);
    }
  });

  it('keep their names; only the descriptive ones are translated', () => {
    setLanguage('en');
    expect(themeName(themeById('bugra-light')!)).toBe('Bugra light');
    expect(themeName(themeById('nord')!)).toBe('Nord');
    expect(THEMES.filter((t) => [...themeName(t)].some((c) => c > '~')).map((t) => t.id)).toEqual(['rose-pine', 'rose-pine-dawn']);
    setLanguage('tr');
    expect(themeName(themeById('bugra-light')!)).toBe('Bugra açık');
  });
});
