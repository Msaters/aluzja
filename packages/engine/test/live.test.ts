import { describe, expect, it } from 'vitest';
import { type Action, DEFAULT_RULES, type State, type Team, viewFor } from '../src';
import { context, errorOf, lobby, play } from './helpers';

const ctx = context(5);
/** Po jednym telefonie na redakcję: a to Poranna, b to Wieczorna. */
const start = (...setup: Action[]): State =>
  play(lobby(ctx, ['a', 'b']), ctx, { type: 'setMode', id: 'a', mode: 'live' }, ...setup, {
    type: 'start',
    id: 'a',
  });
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
    expect(errorOf(start(), ctx, limits(3, 3))).toBe('wrong_phase');
  });

  it('czat i pisanie tropów są wyłączone', () => {
    const s = play(start(), ctx, claim('morning'));
    expect(viewFor(s, 'a')?.canChat).toBe(false);
    expect(errorOf(s, ctx, { type: 'submitClues', id: 'a', clues: ['x', 'y', 'z'] })).toBe(
      'wrong_phase',
    );
  });
});
