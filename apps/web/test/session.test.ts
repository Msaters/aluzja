import { readFileSync } from 'node:fs';
import {
  type Code,
  parseWords,
  type Rules,
  rivalOf,
  type Scoring,
  type Team,
  viewFor,
} from '@przeciek/engine';
import { expect, it } from 'vitest';
import {
  advance,
  browserContext,
  type Event,
  newSession,
  nextGuesser,
  type Session,
  SHARED_DEVICE_RULES,
} from '../src/game/session';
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
const turn = (s: Session, ...marks: Event[]): Session => {
  const reveal: Event[] = s.state.rules.scoring === 'guesses' ? [{ type: 'reveal' }] : [];
  return go(toTable(s), ...reveal, ...marks, { type: 'next' });
};
const codeOf = (s: Session, team: Team) => s.state.turns?.[team].code as Code;
/** Jedna redakcja bierze urządzenie, wpisuje typ i go zatwierdza. */
const guess = (code: readonly number[]): Event[] => [
  { type: 'startGuess' },
  ...code.map((value, slot): Event => ({ type: 'select', slot, value })),
  { type: 'confirmGuess' },
];
const withScoring = (scoring: Scoring, rules: Partial<Rules> = {}): Session =>
  newSession(ctx, { rules: { ...SHARED_DEVICE_RULES, scoring, ...rules } });
const leak = (to: Team): Event => ({
  type: 'mark',
  target: rivalOf(to),
  field: 'rival',
  value: 'hit',
});

it('najpierw tematy obu redakcji, a potem cała tura Porannej i cała tura Wieczornej', () => {
  let s = newSession(ctx);
  const seen: string[] = [];
  const note = () => seen.push(`${s.step.kind} ${'team' in s.step ? s.step.team : s.state.active}`);
  while (s.state.round === 1) {
    note();
    s = go(s, s.step.kind === 'table' ? { type: 'next' } : pass);
  }
  note();
  expect(seen).toEqual([
    'topics morning',
    'topics evening',
    'code morning',
    'table morning',
    'code evening',
    'table evening',
    'code morning',
  ]);
});

it('układu Wieczornej nie da się zobaczyć przed końcem tury Porannej', () => {
  const s = toTable(newSession(ctx));
  expect(viewFor(s.state, 'evening')?.turns?.evening.code).toBeNull();
  expect(viewFor(turn(s).state, 'evening')?.turns?.evening.code).not.toBeNull();
});

it('typy wpisuje jedna redakcja naraz, najpierw rywale, a potem liczą się same', () => {
  let s = toTable(turn(turn(withScoring('guesses'))));
  const [a, b, c] = codeOf(s, 'morning');
  s = go(s, { type: 'openGuesses' });
  expect(s.step).toEqual({ kind: 'guess', team: 'evening', ready: false });
  s = go(s, ...guess([a, b, c]));
  expect(s.step).toEqual({ kind: 'guess', team: 'morning', ready: false });
  // Poranna nie widzi typu rywali, a zatwierdzonego typu nikt już nie zmieni.
  expect(JSON.stringify(viewFor(s.state, 'morning')?.turns?.morning.draft)).toBe(
    '[null,null,null]',
  );
  expect(s.state.turns?.morning.rivalConfirmed).toBe(true);
  s = go(s, ...guess([b, a, c]));
  expect(s.step.kind).toBe('table');
  expect(nextGuesser(s.state)).toBeNull();
  s = go(s, { type: 'reveal' });
  const score = viewFor(s.state, 'morning')?.score;
  expect(score?.morning).toEqual({ leaks: 0, slips: 1 });
  expect(score?.evening).toEqual({ leaks: 1, slips: 0 });
  // Pomyłkę we wpisywaniu można poprawić.
  s = go(s, { type: 'mark', target: 'morning', field: 'own', value: 'hit' });
  expect(viewFor(s.state, 'morning')?.score.morning.slips).toBe(0);
});

it('przerwane typowanie wraca do tej redakcji, która jeszcze nie zatwierdziła', () => {
  let s = go(toTable(withScoring('guesses', { rivalsFrom: 1 })), { type: 'openGuesses' });
  s = go(s, ...guess([1, 2, 3]), { type: 'toTable' }, { type: 'openGuesses' });
  expect(s.step).toEqual({ kind: 'guess', team: 'morning', ready: false });
});

it('przy ręcznym liczeniu nikt nie wpisuje typów, a wynik tylko się zaznacza', () => {
  let s = toTable(newSession(ctx));
  expect(s.state.rules.scoring).toBe('marks');
  expect(go(s, { type: 'openGuesses' }).step.kind).toBe('table');
  expect(() => go(s, { type: 'reveal' })).toThrow();
  s = go(s, { type: 'mark', target: 'morning', field: 'own', value: 'miss' });
  expect(s.step.kind).toBe('table');
  expect(viewFor(s.state, 'morning')?.score.morning.slips).toBe(1);
});

it('ustawienia można zmienić w trakcie partii i wrócić do tej samej tury', () => {
  const before = toTable(turn(newSession(ctx)));
  const open = go(before, { type: 'openSettings' });
  expect(go(open, { type: 'toTable' })).toEqual(before);
  const rules = { ...before.state.rules, scoring: 'guesses' } as const;
  const teamNames = { morning: 'Nocne Marki', evening: null };
  const after = go(open, { type: 'setRules', rules, teamNames });
  expect(after.step.kind).toBe('table');
  expect(after.state).toEqual({ ...before.state, rules, teamNames });
  expect(nextGuesser(after.state)).toBe('evening');
});

it('bez punktów gra toczy się, dopóki gracze sami jej nie zakończą', () => {
  let s = withScoring('none');
  for (let i = 0; i < 20; i++) s = turn(s);
  expect(s.state).toMatchObject({ phase: 'live', round: 11 });
  s = go(toTable(s), { type: 'finish' });
  expect(s.step.kind).toBe('finished');
  expect(s.state.winner).toBeNull();
  expect(viewFor(s.state, 'morning')?.rivalTopics).toEqual(s.state.topics?.evening);
  expect(go(s, { type: 'rematch' }).state.round).toBe(1);
});

it('liczba wpadek i przecieków z ustawień kończy partię i zostaje na rewanż', () => {
  const slip: Event = { type: 'mark', target: 'morning', field: 'own', value: 'miss' };
  const rules = { ...SHARED_DEVICE_RULES, leaks: 4, slips: 3, rivalsFrom: 1 } as const;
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
  // Partia zapisana przed wprowadzeniem nazw drużyn, paczek haseł i motywów gra dalej z domyślnymi.
  const { teamNames, rules, ...older } = s.state;
  const { packs, theme, ...olderRules } = rules;
  saveSession({ ...s, state: { ...older, rules: olderRules } as typeof s.state }, store);
  expect(loadSession(store)?.state).toMatchObject({ teamNames, rules: { ...rules, packs, theme } });
  // Typ wpisywany w chwili odświeżenia wraca zasłonięty.
  const typing = go(
    toTable(withScoring('guesses')),
    { type: 'openGuesses' },
    { type: 'startGuess' },
  );
  saveSession(typing, store);
  expect(loadSession(store)?.step).toEqual({ kind: 'guess', team: 'morning', ready: false });
  for (const key of data.keys()) data.set(key, '{"version":5,"session":{}}');
  expect(loadSession(store)).toBeNull();
  for (const key of data.keys()) data.set(key, 'nie-json');
  expect(loadSession(store)).toBeNull();
  const blocked = () => {
    throw new Error('zablokowane');
  };
  expect(loadSession(blocked)).toBeNull();
  expect(() => saveSession(s, blocked)).not.toThrow();
});

it('partia z poczekalni zna imiona i pilnuje czasu od początku każdej tury', () => {
  const at = (now: number) => ({ ...ctx, now });
  const names = { morning: ['Ola', 'Ewa'], evening: ['Jan'] };
  let s = newSession(at(0), { timerSec: 60, names });
  expect(s.state.players.map((p) => `${p.team} ${p.name}`)).toEqual([
    'morning Ola',
    'evening Jan',
    'morning Ewa',
  ]);
  s = advance(advance(s, pass, at(20_000)), pass, at(50_000));
  expect(s.step.kind).toBe('code');
  expect(s.state.deadline).toBe(110_000);
});
