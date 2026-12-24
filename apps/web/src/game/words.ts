import { parseWords } from '@przeciek/engine';
import csv from '../../../../data/hasla.csv?raw';

export const words = parseWords(csv);
