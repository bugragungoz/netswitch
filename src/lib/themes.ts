/** The themes of the Temalar collection: src/styles/themes.css colours the page, this lists them. */
import list from '../styles/themes.json';
import { hasMessage, t } from '../i18n';

export interface Theme {
  id: string;
  name: string;
  /** 'kendi': bugra's own; 'tasarım': with its own corners and type; 'hazır': known editor themes. */
  from: string;
  dark: boolean;
  source?: string;
  colors: Record<string, string>;
}

export const THEMES = list as Theme[];
export const themeById = (id: string): Theme | undefined => THEMES.find((x) => x.id === id);

/** A theme keeps its name; the few descriptive ones are translated. */
export function themeName(theme: Theme): string {
  const key = `themes.${theme.id}`;
  return hasMessage(key) ? t(key) : theme.name;
}
