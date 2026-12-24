import { expect, it } from 'vitest';
import { AWAY_MS, IDLE_MS, type State, stallOf, type Team, viewFor } from '../src';
import { context, errorOf, lobby, play } from './helpers';

const ctx = context(3, 1_000);
const NOBODY = new Map<string, number>();
const started = (timer: number | null = null, ids?: string[]) =>
  play(
    lobby(ctx, ids),
    ctx,
    { type: 'setTimer', id: 'a', seconds: timer },
    { type: 'start', id: 'a' },
  );
const informer = (s: State, team: Team) => s.turns?.[team].informerId ?? '';
const clues = (s: State, team: Team, word: string) =>
  play(s, ctx, {
    type: 'submitClues',
    id: informer(s, team),
    clues: [`${word} raz`, `${word} dwa`, `${word} trzy`],
  });
const guessing = (s = started()) => clues(clues(s, 'morning', 'świt'), 'evening', 'noc');
const drop = (s: State, id: string) => play(s, ctx, { type: 'setConnected', id, connected: false });
const partner = (s: State) =>
  s.players.find((p) => p.team === 'morning' && p.id !== informer(s, 'morning'))?.id ?? '';
const pause = (s: State) => play(s, ctx, { type: 'pauseGame', id: s.hostId });

it('gospodarz dowiaduje się o jedynej zgadującej osobie, która zniknęła', () => {
  const s = guessing();
  const gone = partner(s);
  const stalled = drop(s, gone);
  const stall = { at: 5_000 + AWAY_MS, away: true, names: [`Gracz ${gone}`] };
  expect(stallOf(stalled, new Map([[gone, 5_000]]))).toEqual(stall);
  // Widzi to tylko gospodarz.
  expect(viewFor(stalled, 'a', new Map([[gone, 5_000]]))?.stall).toEqual(stall);
  expect(viewFor(stalled, 'b', new Map([[gone, 5_000]]))?.stall).toBeNull();
});

it('nie woła, gdy ktoś inny z drużyny może zgadywać', () => {
  const s = guessing(started(90, ['a', 'b', 'c', 'd', 'e', 'f']));
  expect(stallOf(drop(s, partner(s)), new Map([[partner(s), 5_000]]))).toBeNull();
});

it('długie myślenie liczy się tylko bez zegara, a ruch i czat zaczynają odliczanie od nowa', () => {
  expect(stallOf(guessing(started(90)), NOBODY)).toBeNull();
  const s = guessing();
  expect(stallOf(s, NOBODY)).toMatchObject({ at: 1_000 + IDLE_MS, away: false });
  const later = context(1, 60_000);
  const talked = play(s, later, { type: 'active', id: partner(s) });
  expect(stallOf(talked, NOBODY)?.at).toBe(60_000 + IDLE_MS);
  // Rozmowa kogoś, na kogo nikt nie czeka, niczego nie zmienia.
  const other = play(s, later, { type: 'active', id: informer(s, 'morning') });
  expect(other).toBe(s);
});

it('przerwana partia wraca w tym samym miejscu, a pokój nie zdradza haseł', () => {
  const s = guessing();
  const paused = pause(s);
  expect(paused).toMatchObject({ phase: 'lobby', topics: null, turns: null, deadline: null });
  for (const { id } of s.players) {
    const view = JSON.stringify(viewFor(paused, id));
    for (const topic of [...(s.topics?.morning ?? []), ...(s.topics?.evening ?? [])])
      expect(view).not.toContain(`"${topic}"`);
  }
  const back = play(paused, ctx, { type: 'continueGame', id: 'a' });
  expect(back).toEqual(s);
});

it('po powrocie zegar liczy pełny czas od nowa', () => {
  const s = pause(guessing(started(90)));
  const back = play(s, context(1, 500_000), { type: 'continueGame', id: 'a' });
  expect(back.deadline).toBe(590_000);
});

it('przerywa, wznawia i resetuje tylko gospodarz', () => {
  const s = guessing();
  expect(errorOf(s, ctx, { type: 'pauseGame', id: 'b' })).toBe('not_allowed');
  const paused = pause(s);
  expect(errorOf(paused, ctx, { type: 'continueGame', id: 'b' })).toBe('not_allowed');
  expect(errorOf(paused, ctx, { type: 'resetGame', id: 'b' })).toBe('not_allowed');
  expect(errorOf(paused, ctx, { type: 'start', id: 'a' })).toBe('wrong_phase');
  expect(errorOf(paused, ctx, { type: 'setMode', id: 'a', mode: 'live' })).toBe('wrong_phase');
  expect(errorOf(lobby(ctx), ctx, { type: 'pauseGame', id: 'a' })).toBe('wrong_phase');
  expect(errorOf(lobby(ctx), ctx, { type: 'resetGame', id: 'a' })).toBe('wrong_phase');
});

it('nowa osoba zastępuje brakującą i może wybrać drużynę, a gracze już nie', () => {
  const s = guessing();
  const gone = partner(s);
  const paused = pause(drop(s, gone));
  expect(errorOf(paused, ctx, { type: 'continueGame', id: 'a' })).toBe('teams_not_ready');
  expect(errorOf(paused, ctx, { type: 'switchTeam', id: 'b', team: 'morning' })).toBe(
    'not_allowed',
  );
  const joined = play(paused, ctx, { type: 'join', id: 'n', name: 'Nowa' });
  expect(joined.players.at(-1)?.team).toBe('morning');
  expect(viewFor(joined, 'n')?.paused).toEqual({ round: 1, locked: false });
  play(
    joined,
    ctx,
    { type: 'switchTeam', id: 'n', team: 'evening' },
    { type: 'switchTeam', id: 'n', team: 'morning' },
  );
  const back = play(joined, ctx, { type: 'continueGame', id: 'a' });
  const guess = { type: 'select', id: 'n', target: 'morning', slot: 0, value: 1 } as const;
  expect(errorOf(back, ctx, guess)).toBeNull();
});

it('zwolnione miejsce nie pozwala wrócić do drugiej drużyny pod tym samym imieniem', () => {
  const s = drop(guessing(), 'b');
  const removed = play(pause(s), ctx, { type: 'remove', id: 'a', playerId: 'b' });
  const back = play(removed, ctx, { type: 'join', id: 'x', name: 'gracz B' });
  expect(back.players.at(-1)?.team).toBe('evening');
  expect(errorOf(back, ctx, { type: 'switchTeam', id: 'x', team: 'morning' })).toBe('not_allowed');
});

it('nieobecnego podpowiadającego zastępuje ktoś z drużyny z nowym układem', () => {
  const s = started();
  const gone = informer(s, 'evening');
  const paused = pause(drop(s, gone));
  const joined = play(paused, ctx, { type: 'join', id: 'n', name: 'Nowa' });
  const back = play(joined, ctx, { type: 'continueGame', id: joined.hostId });
  expect(informer(back, 'evening')).not.toBe(gone);
  expect(back.players.find((p) => p.id === informer(back, 'evening'))?.connected).toBe(true);
  expect(back.turns?.morning).toEqual(s.turns?.morning);
});

it('wyjście z pokoju zostawia miejsce w przerwanej partii', () => {
  const left = play(pause(guessing()), ctx, { type: 'leave', id: 'b' });
  expect(left.players.find((p) => p.id === 'b')).toMatchObject({ connected: false });
});

it('po resecie pokój jest zwykły, a nowa partia ma nowe hasła', () => {
  const s = guessing();
  const reset = play(pause(s), ctx, { type: 'resetGame', id: 'a' });
  const again = play(
    reset,
    ctx,
    { type: 'switchTeam', id: 'b', team: 'morning' },
    { type: 'switchTeam', id: 'b', team: 'evening' },
    { type: 'start', id: 'a' },
  );
  expect(again).toMatchObject({ round: 1, results: [], paused: null });
  expect(again.topics?.morning.some((t) => s.usedWords.includes(t))).toBe(false);
});
