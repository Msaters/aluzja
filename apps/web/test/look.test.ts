import { expect, it } from 'vitest';
import { loadLook } from '../src/ui/look';

const saved = (value: string | null) => () => ({ getItem: () => value, setItem: () => {} });
const DEFAULT = { style: 'skupienie', mode: 'system' };

it('bez wyboru gra jest w stylu Skupienie, a kolory bierze z systemu', () => {
  expect(loadLook(saved(null))).toEqual(DEFAULT);
});

it('pamięta wybrany styl i kolory', () => {
  expect(loadLook(saved('{"style":"stol","mode":"dark"}'))).toEqual({
    style: 'stol',
    mode: 'dark',
  });
});

it('nieznany albo uszkodzony zapis zastępuje wyglądem domyślnym', () => {
  for (const value of ['{', 'null', '7', '{"style":"neon","mode":1}'])
    expect(loadLook(saved(value))).toEqual(DEFAULT);
  expect(loadLook(saved('{"style":"stol","mode":"neon"}'))).toEqual({ ...DEFAULT, style: 'stol' });
});

it('działa, gdy przeglądarka blokuje zapis', () => {
  const blocked = () => {
    throw new Error('SecurityError');
  };
  expect(loadLook(blocked)).toEqual(DEFAULT);
});
