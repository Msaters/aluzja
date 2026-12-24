import type { Pack, Word } from './types';

/**
 * Czyta listę haseł w formacie `temat,kategoria,paczka,wieloznaczne,bliźniaki` z nagłówkiem
 * w pierwszym wierszu. Bliźniaki to oznaczenia rozdzielone spacją.
 */
export function parseWords(csv: string): Word[] {
  return csv
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
      const [word = '', category = '', pack = '', ambiguous = '', twins = ''] = line.split(',');
      return {
        word,
        category,
        pack: pack as Pack,
        ambiguous: ambiguous === 'tak',
        twins: twins.split(' ').filter(Boolean),
      };
    });
}
