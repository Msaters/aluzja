import type { Word } from './types';

/** Czyta listę haseł w formacie `temat,kategoria` z nagłówkiem w pierwszym wierszu. */
export function parseWords(csv: string): Word[] {
  return csv
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
      const [word = '', category = ''] = line.split(',');
      return { word, category };
    });
}
