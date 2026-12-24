import { type Pack, parseWords } from '@przeciek/engine';
import csv from '../../../../data/hasla.csv?raw';

export const words = parseWords(csv);

export const countWords = (packs: readonly Pack[]): number =>
  words.filter((w) => packs.includes(w.pack)).length;
