import { describe, expect, it } from 'vitest';
import { type Action, type State, type Team, viewFor } from '../src';
import { context, errorOf, lobby, play } from './helpers';

const ctx = context(5);
/** Po jednym telefonie na redakcję: a to Poranna, b to Wieczorna. */
const start = (): State =>
  play(
    lobby(ctx, ['a', 'b']),
    ctx,
    { type: 'setMode', id: 'a', mode: 'live' },
    { type: 'start', id: 'a' },
  );
const claim: Action[] = [
  { type: 'claimInformer', id: 'a' },
  { type: 'claimInformer', id: 'b' },
];
const reveal: Action[] = [
  { type: 'reveal', id: 'a' },
  { type: 'reveal', id: 'b' },
];
const next: Action = { type: 'next', id: 'b' };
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
    expect(s).toMatchObject({ phase: 'live', round: 1, deadline: null, timerSec: null });
    expect(viewFor(s, 'a')?.ownTopics).toHaveLength(4);
  });

  it('układ widać dopiero po zgłoszeniu się jako informator', () => {
    const s = start();
    expect(viewFor(s, 'a')?.turns?.morning.code).toBeNull();
    const claimed = play(s, ctx, ...claim);
    expect(viewFor(claimed, 'a')?.turns?.morning.code).toEqual(s.turns?.morning.code);
    expect(viewFor(claimed, 'a')?.turns?.evening.code).toBeNull();
  });

  it('przejęcie roli informatora losuje nowy układ i odbiera poprzedni', () => {
    const ids = play(
      lobby(ctx),
      ctx,
      { type: 'setMode', id: 'a', mode: 'live' },
      { type: 'start', id: 'a' },
      { type: 'claimInformer', id: 'a' },
      { type: 'claimInformer', id: 'c' },
    );
    expect(viewFor(ids, 'a')?.turns?.morning.code).toBeNull();
    expect(viewFor(ids, 'c')?.turns?.morning.code).not.toBeNull();
  });

  it('bez zaznaczeń nikt nie dostaje punktów, a wynik dopisuje się ręcznie i cofa', () => {
    let s = play(start(), ctx, ...claim);
    expect(errorOf(s, ctx, next)).toBe('not_revealed');
    s = play(s, ctx, ...reveal);
    expect(viewFor(s, 'a')?.score.morning).toEqual({ leaks: 0, slips: 0 });
    const mark: Action = { type: 'mark', id: 'b', target: 'morning', field: 'own', value: 'miss' };
    s = play(s, ctx, mark);
    expect(viewFor(s, 'a')?.score.morning.slips).toBe(1);
    s = play(s, ctx, { ...mark, value: null });
    expect(viewFor(s, 'a')?.score.morning.slips).toBe(0);
    expect(errorOf(s, ctx, { ...mark, field: 'rival', value: 'hit' })).toBe('not_allowed');
  });

  it('zaznaczone typy liczą się same, także na telefonie informatora', () => {
    let s = play(start(), ctx, ...claim);
    s = play(s, ctx, ...pick(s, 'a', 'morning'), ...reveal, next);
    expect(s.results.map((r) => r.own)).toEqual(['hit', null]);
    s = play(s, ctx, ...claim);
    s = play(s, ctx, ...pick(s, 'a', 'evening'), ...reveal);
    expect(viewFor(s, 'b')?.score.morning.leaks).toBe(1);
  });

  it('dwa dopisane przecieki kończą partię', () => {
    let s = play(start(), ctx, ...claim, ...reveal, next);
    const leak: Action = { type: 'mark', id: 'a', target: 'evening', field: 'rival', value: 'hit' };
    s = play(s, ctx, ...claim, ...reveal, leak, next);
    s = play(s, ctx, ...claim, ...reveal, leak, next);
    expect(s).toMatchObject({ phase: 'finished', winner: 'morning', round: 3 });
  });

  it('czat i pisanie tropów są wyłączone', () => {
    const s = play(start(), ctx, ...claim);
    expect(viewFor(s, 'a')?.canChat).toBe(false);
    expect(errorOf(s, ctx, { type: 'submitClues', id: 'a', clues: ['x', 'y', 'z'] })).toBe(
      'wrong_phase',
    );
  });
});
