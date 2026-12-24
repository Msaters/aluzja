import { expect, it } from 'vitest';
import { loadLook } from '../src/ui/look';

const saved = (value: string | null) => () => ({ getItem: () => value, setItem: () => {} });
const DEFAULT = { style: 'skupienie', mode: 'system', chat: 'full' };

it('bez wyboru gra jest w stylu Skupienie, a kolory bierze z systemu', () => {
  expect(loadLook(saved(null))).toEqual(DEFAULT);
});

it('pamięta wybrany styl, kolory i wielkość czatu', () => {
  expect(loadLook(saved('{"style":"stol","mode":"dark","chat":"small"}'))).toEqual({
    style: 'stol',
    mode: 'dark',
    chat: 'small',
  });
});

it('nieznany albo uszkodzony zapis zastępuje wyglądem domyślnym', () => {
  for (const value of ['{', 'null', '7', '{"style":"neon","mode":1,"chat":"x"}'])
    expect(loadLook(saved(value))).toEqual(DEFAULT);
  expect(loadLook(saved('{"style":"stol","mode":"neon"}'))).toEqual({ ...DEFAULT, style: 'stol' });
});

it('działa, gdy przeglądarka blokuje zapis', () => {
  const blocked = () => {
    throw new Error('SecurityError');
  };
  expect(loadLook(blocked)).toEqual(DEFAULT);
});
