import type { Result, TurnView, View } from '@przeciek/engine';
import { describe, expect, it } from 'vitest';
import { entriesOf } from '../src/room/entries';

const result = (over: Partial<Result>): Result => ({
  round: 1,
  team: 'morning',
  code: [4, 2, 1],
  clues: ['budzik', null, 'śnieg'],
  ownGuess: [4, 1, 2],
  rivalGuess: [null, null, null],
  own: 'miss',
  rival: null,
  ...over,
});
const turn = (over: Partial<TurnView>): TurnView => ({
  informerId: 'a',
  code: null,
  clues: null,
  cluesReady: false,
  draft: [null, null, null],
  ownConfirmed: false,
  rivalConfirmed: false,
  marks: { own: null, rival: null },
  revealed: false,
  ...over,
});
const view = (over: Partial<View>) =>
  ({ team: 'morning', round: 2, results: [], turns: null, ...over }) as View;

describe('dziennik', () => {
  it('przy każdym tropie zapisuje typ czytającej redakcji i prawdziwy układ', () => {
    const results = [
      result({}),
      result({ team: 'evening', rivalGuess: [4, 2, 1], own: 'hit', rival: 'hit' }),
    ];
    expect(entriesOf(view({ results }), 'morning')).toEqual([
      {
        round: 1,
        clues: ['budzik', null, 'śnieg'],
        picked: [4, 1, 2],
        real: [4, 2, 1],
        leak: false,
        slip: true,
      },
    ]);
    expect(entriesOf(view({ results }), 'evening')).toMatchObject([
      { picked: [4, 2, 1], leak: true, slip: false },
    ]);
    // Ta sama runda w dzienniku Wieczornej pokazuje jej własny typ.
    expect(entriesOf(view({ results, team: 'evening' }), 'evening')).toMatchObject([
      { picked: [4, 1, 2] },
    ]);
  });

  it('dopisuje trwającą rundę dopiero, gdy widać jej tropy', () => {
    const hidden = view({
      results: [result({})],
      turns: { morning: turn({}), evening: turn({}) },
    });
    expect(entriesOf(hidden, 'morning')).toHaveLength(1);

    const clues = ['zegarek', 'tablica', 'plaża'];
    const shown = view({
      results: [result({})],
      turns: { morning: turn({ clues, draft: [4, null, null] }), evening: turn({}) },
    });
    expect(entriesOf(shown, 'morning').at(-1)).toMatchObject({
      round: 2,
      clues,
      picked: [4, null, null],
      real: null,
    });
    expect(entriesOf(shown, 'evening')).toEqual([]);
  });

  it('po odsłonięciu nie powtarza tej samej rundy', () => {
    const revealed = view({
      round: 1,
      results: [result({})],
      turns: { morning: turn({ clues: ['a', 'b', 'c'], revealed: true }), evening: turn({}) },
    });
    expect(entriesOf(revealed, 'morning')).toHaveLength(1);
  });
});
