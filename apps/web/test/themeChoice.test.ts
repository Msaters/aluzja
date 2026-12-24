import { expect, it } from 'vitest';
import { loadTheme } from '../src/ui/themeChoice';

const saved = (value: string | null) => () => ({ getItem: () => value, setItem: () => {} });

it('bez wyboru i po nieznanym zapisie gra mówi zwykłymi słowami', () => {
  for (const value of [null, '', 'neon']) expect(loadTheme(saved(value))).toBe('zwykly');
  expect(
    loadTheme(() => {
      throw new Error('SecurityError');
    }),
  ).toBe('zwykly');
});

it('pamięta wybrany motyw', () => {
  expect(loadTheme(saved('cynk'))).toBe('cynk');
});
