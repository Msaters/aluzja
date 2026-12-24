import { readFileSync } from 'node:fs';
import { type Action, type Context, createState, reduce, type State, type Word } from '../src';

/** Przewidywalna losowość, żeby każdą partię dało się powtórzyć. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const words: Word[] = readFileSync(
  new URL('../../../data/hasla.csv', import.meta.url),
  'utf8',
)
  .replace(/^\uFEFF/, '')
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [word = '', category = ''] = line.split(',');
    return { word, category };
  });

export const context = (seed = 1, now = 0): Context => ({ now, random: seeded(seed), words });

/** Wykonuje akcje po kolei i przerywa test, gdy silnik którąś odrzuci. */
export function play(state: State, ctx: Context, ...actions: Action[]): State {
  return actions.reduce((s, action) => {
    const r = reduce(s, action, ctx);
    if (!r.ok) throw new Error(`${action.type}: ${r.error}`);
    return r.state;
  }, state);
}

export function errorOf(state: State, ctx: Context, action: Action): string | null {
  const r = reduce(state, action, ctx);
  return r.ok ? null : r.error;
}

/** Poranna: a, c. Wieczorna: b, d. Gospodarzem jest a. */
export const lobby = (ctx: Context, ids = ['a', 'b', 'c', 'd']): State =>
  play(createState(), ctx, ...ids.map((id): Action => ({ type: 'join', id, name: `Gracz ${id}` })));
