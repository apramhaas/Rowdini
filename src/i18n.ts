import { EN } from './en';

export type Language = 'de' | 'en';

let current: Language = 'de';
export const language = (): Language => current;
export const setLanguage = (next: Language) => {
  current = next;
};

/** Translates a German source text. `{name}` is replaced by the value of that name. */
export function tr(source: string, values?: Record<string, string | number>): string {
  const text = current === 'de' ? source : (EN[source] ?? source);
  return values ? text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole)) : text;
}

export const formatNumber = (n: number) => n.toLocaleString(current);
