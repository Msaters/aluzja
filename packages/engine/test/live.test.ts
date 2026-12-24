import { describe, expect, it } from 'vitest';
import {
  type Action,
  DEFAULT_RULES,
  type Rules,
  type Scoring,
  type State,
  type Team,
  viewFor,
} from '../src';
import { context, errorOf, lobby, play, words } from './helpers';

const ctx = context(5);
/** Po jednym telefonie na redakcję: a to Poranna, b to Wieczorna. Punkty z typów. */
const start = (...setup: Action[]): State =>
  play(
    lobby(ctx, ['a', 'b']),
    ctx,
    { type: 'setMode', id: 'a', mode: 'live' },
    { type: 'setRules', id: 'a', rules: DEFAULT_RULES },
    ...setup,
    { type: 'start', id: 'a' },
  );
const phone: Record<Team, string> = { morning: 'a', evening: 'b' };
const next: Action = { type: 'next', id: 'b' };
const claim = (team: Team): Action => ({ type: 'claimInformer', id: phone[team] });
const reveal = (team: Team): Action => ({ type: 'reveal', id: phone[team] });
const slip = (team: Team): Action => ({
  type: 'mark',
  id: 'a',
  target: team,
  field: 'own',
  value: 'miss',
});
const leakFrom = (team: Team): Action => ({
  type: 'mark',
  id: 'a',
  target: team,
  field: 'rival',
  value: 'hit',
});
const turn = (team: Team, ...marks: Action[]): Action[] => [
  claim(team),
  reveal(team),
  ...marks,
  next,
];
const pick = (s: State, id: string, target: Team): Action[] =>
  (s.turns?.[target].code ?? []).map((value, slot) => ({
    type: 'select',
    id,
    target,
    slot,
    value,
  }));

describe('tryb na żywo', () => {
  it('rusza z jednym telefonem na redakcję i bez zegara', () => {
    const s = start();
    expect(s).toMatchObject({ phase: 'live', round: 1, active: 'morning', deadline: null });
    expect(viewFor(s, 'a')?.ownTopics).toHaveLength(4);
  });

  it('Wieczorna zaczyna dopiero po rozliczeniu układu Porannej', () => {
    let s = start();
    expect(errorOf(s, ctx, claim('evening'))).toBe('not_allowed');
    s = play(s, ctx, claim('morning'));
    expect(errorOf(s, ctx, next)).toBe('not_revealed');
    s = play(s, ctx, reveal('morning'), next);
    expect(s).toMatchObject({ phase: 'live', round: 1, active: 'evening' });
    expect(errorOf(s, ctx, { type: 'select', id: 'a', target: 'morning', slot: 0, value: 1 })).toBe(
      'wrong_phase',
    );
    expect(play(s, ctx, ...turn('evening'))).toMatchObject({ round: 2, active: 'morning' });
  });

  it('układ widać dopiero po zgłoszeniu się jako informator', () => {
    const s = start();
    expect(viewFor(s, 'a')?.turns?.morning.code).toBeNull();
    const claimed = play(s, ctx, claim('morning'));
    expect(viewFor(claimed, 'a')?.turns?.morning.code).toEqual(s.turns?.morning.code);
    expect(viewFor(claimed, 'b')?.turns?.morning.code).toBeNull();
  });

  it('przejęcie roli informatora losuje nowy układ i odbiera poprzedni', () => {
    const s = play(
      lobby(ctx),
      ctx,
      { type: 'setMode', id: 'a', mode: 'live' },
      { type: 'start', id: 'a' },
      { type: 'claimInformer', id: 'a' },
      { type: 'claimInformer', id: 'c' },
    );
    expect(viewFor(s, 'a')?.turns?.morning.code).toBeNull();
    expect(viewFor(s, 'c')?.turns?.morning.code).not.toBeNull();
  });

  it('bez zaznaczeń nikt nie dostaje punktów, a wynik dopisuje się ręcznie i cofa', () => {
    let s = play(start(), ctx, claim('morning'), reveal('morning'));
    expect(viewFor(s, 'a')?.score.morning).toEqual({ leaks: 0, slips: 0 });
    s = play(s, ctx, slip('morning'));
    expect(viewFor(s, 'a')?.score.morning.slips).toBe(1);
    s = play(s, ctx, { type: 'mark', id: 'b', target: 'morning', field: 'own', value: null });
    expect(viewFor(s, 'a')?.score.morning.slips).toBe(0);
    expect(errorOf(s, ctx, leakFrom('morning'))).toBe('not_allowed');
  });

  it('zaznaczone typy obu redakcji liczą się same', () => {
    let s = play(start(), ctx, ...turn('morning'), ...turn('evening'), claim('morning'));
    s = play(s, ctx, ...pick(s, 'a', 'morning'), ...pick(s, 'b', 'morning'), reveal('morning'));
    expect(s.results.at(-1)).toMatchObject({ own: 'hit', rival: 'hit' });
    expect(viewFor(s, 'b')?.score.evening.leaks).toBe(1);
  });

  it('punkt daje tylko typ zgodny z układem na każdym miejscu', () => {
    const digits = [1, 2, 3, 4];
    const codes = digits.flatMap((a) =>
      digits.flatMap((b) => digits.map((c) => [a, b, c] as const)),
    );
    const possible = codes.filter((code) => new Set(code).size === 3);
    expect(possible).toHaveLength(24);
    const rules = { ...DEFAULT_RULES, rivalsFrom: 1 } as const;
    const s = play(start({ type: 'setRules', id: 'a', rules }), ctx, claim('morning'));
    const turns = s.turns as NonNullable<State['turns']>;
    for (const code of possible)
      for (const guess of possible) {
        const drafts = { ownDraft: guess, rivalDraft: guess };
        const typed = { ...s, turns: { ...turns, morning: { ...turns.morning, code, ...drafts } } };
        const outcome = String(guess) === String(code) ? 'hit' : 'miss';
        expect(play(typed, ctx, reveal('morning')).results.at(-1)).toMatchObject({
          code,
          own: outcome,
          rival: outcome,
        });
      }
  });

  it('dwa przecieki kończą partię dopiero po turze drugiej redakcji', () => {
    let s = play(start(), ctx, ...turn('morning'), ...turn('evening'));
    s = play(s, ctx, ...turn('morning', leakFrom('morning')), ...turn('evening'));
    s = play(s, ctx, ...turn('morning', leakFrom('morning')));
    expect(s).toMatchObject({ phase: 'live', active: 'evening', round: 3 });
    expect(play(s, ctx, ...turn('evening'))).toMatchObject({
      phase: 'finished',
      winner: 'evening',
    });
  });

  it('w ustawieniach można pozwolić rywalom zgadywać już w pierwszej rundzie', () => {
    const rules = { ...DEFAULT_RULES, rivalsFrom: 1 } as const;
    let s = play(start({ type: 'setRules', id: 'a', rules }), ctx, claim('morning'));
    s = play(s, ctx, ...pick(s, 'b', 'morning'), reveal('morning'));
    expect(s.results.at(-1)).toMatchObject({ round: 1, rival: 'hit' });
    expect(viewFor(s, 'b')?.score.evening.leaks).toBe(1);
    s = play(s, ctx, { ...leakFrom('morning'), value: null } as Action);
    expect(viewFor(s, 'b')?.score.evening.leaks).toBe(0);
  });

  it('domyślnie rywale nie typują w pierwszej rundzie', () => {
    const s = play(start(), ctx, claim('morning'));
    const guess: Action = { type: 'select', id: 'b', target: 'morning', slot: 0, value: 1 };
    expect(errorOf(s, ctx, guess)).toBe('not_allowed');
  });

  it('liczbę wpadek i przecieków ustawia się przed grą', () => {
    const limits = (leaks: number, slips: number, id = 'a'): Action => ({
      type: 'setRules',
      id,
      rules: { ...DEFAULT_RULES, leaks, slips },
    });
    let s = play(start(limits(3, 1)), ctx, ...turn('morning', slip('morning')), ...turn('evening'));
    expect(s).toMatchObject({ phase: 'finished', winner: 'evening', round: 1 });
    s = play(start(limits(1, 3)), ctx, ...turn('morning', slip('morning')), ...turn('evening'));
    expect(s.round).toBe(2);
    s = play(s, ctx, ...turn('morning'), ...turn('evening', leakFrom('evening')));
    expect(s).toMatchObject({
      phase: 'finished',
      winner: 'morning',
      rules: { leaks: 1, slips: 3 },
    });
    const l = lobby(ctx);
    expect(errorOf(l, ctx, limits(0, 2))).toBe('rules_invalid');
    expect(errorOf(l, ctx, limits(2, 6))).toBe('rules_invalid');
    expect(errorOf(l, ctx, limits(3, 3, 'b'))).toBe('not_allowed');
  });

  it('zatwierdzonego typu nie da się zmienić, a układ odsłaniają dopiero ludzie', () => {
    let s = play(start(), ctx, claim('morning'));
    const confirm: Action = { type: 'confirm', id: 'a', target: 'morning' };
    expect(errorOf(s, ctx, confirm)).toBe('selection_incomplete');
    s = play(s, ctx, ...pick(s, 'a', 'morning'), confirm);
    expect(s.turns?.morning).toMatchObject({ ownConfirmed: true, revealed: false });
    expect(errorOf(s, ctx, pick(s, 'a', 'morning')[0] as Action)).toBe('not_allowed');
  });

  it('przy ręcznym liczeniu nie ma typów, a bez punktów także zaznaczania', () => {
    const scored = (scoring: Scoring): State =>
      start({ type: 'setRules', id: 'a', rules: { ...DEFAULT_RULES, scoring } });
    const guess: Action = { type: 'select', id: 'a', target: 'morning', slot: 0, value: 1 };
    let s = play(scored('marks'), ctx, claim('morning'));
    expect(errorOf(s, ctx, guess)).toBe('not_allowed');
    expect(errorOf(s, ctx, { type: 'finish', id: 'a' })).toBe('not_allowed');

    s = play(scored('none'), ctx, claim('morning'));
    expect(errorOf(s, ctx, guess)).toBe('not_allowed');
    expect(errorOf(s, ctx, slip('morning'))).toBe('not_allowed');
    for (let i = 0; i < 10; i++) s = play(s, ctx, next, claim('evening'), next, claim('morning'));
    expect(s.round).toBe(11);
    s = play(s, ctx, { type: 'finish', id: 'b' });
    expect(s).toMatchObject({ phase: 'finished', winner: null });
    expect(viewFor(s, 'a')?.rivalTopics).toHaveLength(4);
  });

  it('przy ręcznym liczeniu nie ma odsłaniania, a zaznaczone punkty widać od razu', () => {
    const rules = { ...DEFAULT_RULES, scoring: 'marks', rivalsFrom: 1 } as const;
    let s = start({ type: 'setRules', id: 'a', rules });
    // Bez informatora nie ma jeszcze czego kończyć ani zaznaczać.
    expect(errorOf(s, ctx, next)).toBe('not_revealed');
    expect(errorOf(s, ctx, slip('morning'))).toBe('not_revealed');
    s = play(s, ctx, claim('morning'));
    expect(errorOf(s, ctx, reveal('morning'))).toBe('not_allowed');
    s = play(s, ctx, slip('morning'), leakFrom('morning'));
    expect(viewFor(s, 'b')).toMatchObject({
      score: { morning: { slips: 1 }, evening: { leaks: 1 } },
      turns: { morning: { code: null, marks: { own: 'miss', rival: 'hit' } } },
      results: [],
    });
    s = play(s, ctx, { ...leakFrom('morning'), value: 'miss' } as Action, next);
    expect(s).toMatchObject({ active: 'evening', results: [{ own: 'miss', rival: 'miss' }] });
    expect(viewFor(s, 'b')?.score).toEqual({
      morning: { leaks: 0, slips: 1 },
      evening: { leaks: 0, slips: 0 },
    });
    s = play(s, ctx, claim('evening'), next, claim('morning'), slip('morning'), next);
    s = play(s, ctx, claim('evening'));
    expect(play(s, ctx, next)).toMatchObject({ phase: 'finished', winner: 'evening', round: 2 });
  });

  it('zmiana trybu ustawia jego domyślne liczenie i zegar, a resztę zasad zostawia', () => {
    const setRules: Action = { type: 'setRules', id: 'a', rules: { ...DEFAULT_RULES, leaks: 3 } };
    const live = play(lobby(ctx), ctx, setRules, { type: 'setMode', id: 'a', mode: 'live' });
    expect(live).toMatchObject({ timerSec: null, rules: { scoring: 'marks', leaks: 3 } });
    const online = play(live, ctx, { type: 'setMode', id: 'a', mode: 'online' });
    expect(online).toMatchObject({ timerSec: 90, rules: { scoring: 'guesses', leaks: 3 } });
  });

  it('gospodarz wybiera motyw, a nieznany nie przechodzi', () => {
    const change = (theme: string, id = 'a'): Action => ({
      type: 'setRules',
      id,
      rules: { ...DEFAULT_RULES, theme: theme as Rules['theme'] },
    });
    expect(play(lobby(ctx), ctx, change('cynk')).rules.theme).toBe('cynk');
    expect(errorOf(lobby(ctx), ctx, change('nieznany'))).toBe('rules_invalid');
    expect(errorOf(lobby(ctx), ctx, change('cynk', 'b'))).toBe('not_allowed');
  });

  it('tematy pochodzą tylko z wybranych paczek, a zużyta paczka nie kasuje pamięci o innych', () => {
    const change = (packs: readonly string[]): Action => ({
      type: 'setRules',
      id: 'a',
      rules: { ...DEFAULT_RULES, packs: packs as Rules['packs'] },
    });
    for (const wrong of [[], ['nieznana'], ['polska', 'polska']])
      expect(errorOf(lobby(ctx), ctx, change(wrong))).toBe('rules_invalid');

    const packOf = new Map(words.map((w) => [w.word, w.pack]));
    const game = (from: State, packs: readonly string[], ...then: Action[]): State => {
      const s = play(from, ctx, change(packs), { type: 'start', id: 'a' }, ...then);
      const drawn = [...(s.topics?.morning ?? []), ...(s.topics?.evening ?? [])];
      expect(drawn.every((t) => packs.includes(packOf.get(t) ?? ''))).toBe(true);
      return { ...s, phase: 'lobby' };
    };
    let s = game(lobby(ctx), ['klasyczna']);
    const classic = s.usedWords;
    for (let i = 0; i < 12; i++) s = game(s, ['polska']);
    expect(s.usedWords).toEqual(expect.arrayContaining([...classic]));
    expect(s.usedWords.length).toBeLessThanOrEqual(8 + 48);
    expect(new Set(s.usedWords).size).toBe(s.usedWords.length);
    game(s, ['polska', 'trudne']);
  });

  it('tryb online zawsze liczy z typów', () => {
    const rules = { ...DEFAULT_RULES, scoring: 'marks' } as const;
    const setRules: Action = { type: 'setRules', id: 'a', rules };
    expect(errorOf(lobby(ctx), ctx, setRules)).toBe('rules_invalid');
    const s = play(lobby(ctx), ctx, { type: 'setMode', id: 'a', mode: 'live' }, setRules);
    expect(play(s, ctx, { type: 'setMode', id: 'a', mode: 'online' }).rules.scoring).toBe(
      'guesses',
    );
  });

  it('zasady można zmienić w trakcie partii bez utraty punktów', () => {
    const change = (rules: Partial<Rules>, id = 'a'): Action => ({
      type: 'setRules',
      id,
      rules: { ...DEFAULT_RULES, ...rules },
    });
    let s = play(start(), ctx, ...turn('morning', slip('morning')), claim('evening'));
    s = play(s, ctx, ...pick(s, 'b', 'evening'));
    expect(errorOf(s, ctx, change({ slips: 1 }, 'b'))).toBe('not_allowed');
    s = play(s, ctx, change({ slips: 1, scoring: 'marks' }));
    expect(viewFor(s, 'a')?.score.morning.slips).toBe(1);
    s = play(s, ctx, next);
    expect(s).toMatchObject({ phase: 'finished', winner: 'evening' });
    // Typ wpisany przed zmianą na ręczne liczenie już się nie liczy.
    expect(s.results.at(-1)).toMatchObject({ team: 'evening', own: null });
  });

  it('czat i pisanie tropów są wyłączone', () => {
    const s = play(start(), ctx, claim('morning'));
    expect(viewFor(s, 'a')?.canChat).toBe(false);
    expect(errorOf(s, ctx, { type: 'submitClues', id: 'a', clues: ['x', 'y', 'z'] })).toBe(
      'wrong_phase',
    );
  });
});
