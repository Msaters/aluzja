import { readFileSync } from 'node:fs';
import { type Code, parseWords, rivalOf, type Team, viewFor } from '@przeciek/engine';
import { expect, it } from 'vitest';
import { advance, browserContext, type Event, newSession, type Session } from '../src/game/session';
import { loadSession, saveSession } from '../src/game/storage';

const words = parseWords(readFileSync(new URL('../../../data/hasla.csv', import.meta.url), 'utf8'));
const ctx = browserContext(words);
const go = (s: Session, ...events: Event[]): Session =>
  events.reduce((acc, e) => advance(acc, e, ctx), s);
const pass: Event = { type: 'handOver' };
const toTable = (s: Session): Session => {
  let next = s;
  while (next.step.kind !== 'table') next = go(next, pass);
  return next;
};
/** Rozgrywa turę do końca i przechodzi dalej. */
const turn = (s: Session, ...marks: Event[]): Session =>
  go(toTable(s), { type: 'reveal' }, ...marks, { type: 'next' });
const codeOf = (s: Session, team: Team) => s.state.turns?.[team].code as Code;
const guess = (by: Team, target: Team, code: readonly number[]): Event[] =>
  code.map((value, slot) => ({ type: 'select', by, target, slot, value }));
const leak = (to: Team): Event => ({ type: 'mark', target: rivalOf(to), field: 'rival', on: true });

it('najpierw tematy obu redakcji, a potem cała tura Porannej i cała tura Wieczornej', () => {
  let s = newSession(ctx);
  const seen: string[] = [];
  const note = () => seen.push(`${s.step.kind} ${'team' in s.step ? s.step.team : s.state.active}`);
  while (s.state.round === 1) {
    note();
    s = go(
      s,
      s.step.kind === 'table'
        ? { type: 'reveal' }
        : s.step.kind === 'result'
          ? { type: 'next' }
          : pass,
    );
  }
  note();
  expect(seen).toEqual([
    'topics morning',
    'topics evening',
    'code morning',
    'table morning',
    'result morning',
    'code evening',
    'table evening',
    'result evening',
    'code morning',
  ]);
});

it('układu Wieczornej nie da się zobaczyć przed końcem tury Porannej', () => {
  const s = toTable(newSession(ctx));
  expect(viewFor(s.state, 'evening')?.turns?.evening.code).toBeNull();
  expect(viewFor(turn(s).state, 'evening')?.turns?.evening.code).not.toBeNull();
});

it('typy obu redakcji dają wpadkę i przeciek w tej samej turze', () => {
  let s = toTable(turn(turn(newSession(ctx))));
  const [a, b, c] = codeOf(s, 'morning');
  s = go(s, ...guess('morning', 'morning', [b, a, c]), ...guess('evening', 'morning', [a, b, c]));
  s = go(s, { type: 'reveal' });
  const score = viewFor(s.state, 'morning')?.score;
  expect(score?.morning).toEqual({ leaks: 0, slips: 1 });
  expect(score?.evening).toEqual({ leaks: 1, slips: 0 });
});

it('liczba wpadek i przecieków z ustawień kończy partię i zostaje na rewanż', () => {
  const slip: Event = { type: 'mark', target: 'morning', field: 'own', on: true };
  const rules = { leaks: 4, slips: 3, rivalsFrom: 1, numbersOnly: false } as const;
  let s = newSession(ctx, { rules });
  for (let i = 0; i < 2; i++) s = turn(turn(s, slip));
  expect(s.step.kind).toBe('code');
  s = turn(turn(s, slip));
  expect(s.step.kind).toBe('finished');
  expect(s.state.winner).toBe('evening');
  expect(go(s, { type: 'rematch' }).state.rules).toEqual(rules);
});

it('podejrzenie tematów wraca do stołu i niczego nie losuje', () => {
  const table = toTable(newSession(ctx));
  const back = go(table, { type: 'peek', what: 'topics', team: 'evening' }, pass);
  expect(back).toEqual(table);
});

it('na wspólnym urządzeniu informator widzi domyślnie same numery', () => {
  expect(newSession(ctx).state.rules.numbersOnly).toBe(true);
});

it('widok jednej redakcji nie zawiera sekretów drugiej', () => {
  const { state } = toTable(newSession(ctx));
  const morning = viewFor(state, 'morning');
  expect(morning?.rivalTopics).toBeNull();
  expect(morning?.turns?.evening.code).toBeNull();
  expect(morning?.turns?.morning.code).toEqual(state.turns?.morning.code);
});

it('zaznaczone typy liczą się same, a znacznik można odwrócić', () => {
  let s = toTable(newSession(ctx));
  const [a, b, c] = codeOf(s, 'morning');
  s = go(s, ...guess('morning', 'morning', [b, a, c]), { type: 'reveal' });
  expect(viewFor(s.state, 'morning')?.score.morning.slips).toBe(1);
  s = go(s, { type: 'mark', target: 'morning', field: 'own', on: false });
  expect(viewFor(s.state, 'morning')?.score.morning.slips).toBe(0);
});

it('dwa przecieki kończą partię, a rewanż losuje nowe tematy', () => {
  let s = turn(turn(newSession(ctx)));
  for (let i = 0; i < 2; i++) s = turn(turn(s, leak('evening')));
  expect(s.step.kind).toBe('finished');
  expect(s.state.winner).toBe('evening');
  const before = s.state.topics?.morning ?? [];
  const again = go(s, { type: 'rematch' });
  expect(again.step).toEqual({ kind: 'topics', team: 'morning', peek: false });
  expect(again.state.topics?.morning.some((t) => before.includes(t))).toBe(false);
});

it('osiem rund bez punktów prowadzi do dogrywki', () => {
  let s = newSession(ctx);
  for (let i = 0; i < 16; i++) s = turn(s);
  expect(s.step).toEqual({ kind: 'tiebreak', team: 'morning' });
  s = go(s, { type: 'guessTopics', team: 'morning', topics: ['', '', '', ''] });
  expect(s.step).toEqual({ kind: 'tiebreak', team: 'evening' });
  s = go(s, { type: 'guessTopics', team: 'evening', topics: s.state.topics?.morning ?? [] });
  expect(s.state.winner).toBe('evening');
});

it('partia przetrwa zapis, a uszkodzony lub zablokowany zapis nie psuje gry', () => {
  const data = new Map<string, string>();
  const store = () => ({
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
  expect(loadSession(store)).toBeNull();
  const s = toTable(newSession(ctx));
  saveSession(s, store);
  expect(loadSession(store)).toEqual(s);
  for (const key of data.keys()) data.set(key, '{"version":3,"session":{}}');
  expect(loadSession(store)).toBeNull();
  for (const key of data.keys()) data.set(key, 'nie-json');
  expect(loadSession(store)).toBeNull();
  const blocked = () => {
    throw new Error('zablokowane');
  };
  expect(loadSession(blocked)).toBeNull();
  expect(() => saveSession(s, blocked)).not.toThrow();
});
