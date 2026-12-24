import { describe, expect, it } from 'vitest';
import {
  checkClues,
  countTopicHits,
  drawCode,
  drawTopics,
  type Outcome,
  type Result,
  scoreOf,
  type Team,
  verdict,
} from '../src';
import { seeded, words } from './helpers';

const result = (round: number, team: Team, own: Outcome, rival: Outcome): Result => ({
  round,
  team,
  code: [1, 2, 3],
  clues: null,
  ownGuess: [],
  rivalGuess: [],
  own,
  rival,
});

describe('losowanie', () => {
  it('lista ma 288 różnych haseł w 12 równych kategoriach', () => {
    expect(new Set(words.map((w) => w.word)).size).toBe(288);
    const count = (c: string) => words.filter((w) => w.category === c).length;
    const categories = [...new Set(words.map((w) => w.category))];
    expect(categories.map(count)).toEqual(Array(12).fill(24));
  });

  it('układ to trzy różne cyfry od 1 do 4, a każdy z 24 układów się trafia', () => {
    const random = seeded(7);
    const codes = Array.from({ length: 5000 }, () => drawCode(random));
    for (const c of codes) {
      expect(new Set(c).size).toBe(3);
      expect(c.every((d) => d >= 1 && d <= 4)).toBe(true);
    }
    expect(new Set(codes.map(String)).size).toBe(24);
  });

  it('redakcje dostają różne tematy, a w redakcji kategorie się nie powtarzają', () => {
    const categoryOf = new Map(words.map((w) => [w.word, w.category]));
    for (let seed = 0; seed < 300; seed++) {
      const topics = drawTopics(words, [], seeded(seed));
      if (!topics) throw new Error('brak tematów');
      expect(new Set([...topics.morning, ...topics.evening]).size).toBe(8);
      for (const team of [topics.morning, topics.evening])
        expect(new Set(team.map((t) => categoryOf.get(t))).size).toBe(4);
    }
  });

  it('pomija użyte hasła, a gdy ich zabraknie, wraca do całej listy', () => {
    const used = words.slice(0, 200).map((w) => w.word);
    const topics = drawTopics(words, used, seeded(3));
    expect(
      [...(topics?.morning ?? []), ...(topics?.evening ?? [])].some((t) => used.includes(t)),
    ).toBe(false);
    expect(
      drawTopics(
        words,
        words.map((w) => w.word),
        seeded(3),
      ),
    ).not.toBeNull();
    expect(drawTopics(words.slice(0, 5), [], seeded(3))).toBeNull();
  });
});

describe('tropy', () => {
  const topics = ['pociąg', 'pierogi', 'smok', 'latarnia'];
  it.each([
    [['peron', 'farsz', 'morze'], null],
    [['peron', 'farsz'], 'clue_missing'],
    [['peron', '  ', 'morze'], 'clue_missing'],
    [['peron', ' Smok ', 'morze'], 'clue_is_topic'],
    [['peron', 'peron', 'morze'], 'clue_repeated'],
    [['peron', 'BILET', 'morze'], 'clue_repeated'],
    [['peron', '4', 'morze'], 'clue_is_number'],
    [['peron', 'x'.repeat(41), 'morze'], 'clue_too_long'],
  ])('%j → %s', (clues, error) => {
    expect(checkClues(clues, topics, ['bilet'])).toBe(error);
  });
});

describe('koniec gry', () => {
  const ended = (results: readonly Result[], round: number) =>
    verdict({ morning: scoreOf(results, 'morning'), evening: scoreOf(results, 'evening') }, round);
  const M = 'morning';
  const E = 'evening';
  it('dwa przecieki wygrywają, a dwie wpadki przegrywają', () => {
    expect(ended([result(2, E, 'hit', 'hit'), result(3, E, 'hit', 'hit')], 3)).toBe(M);
    expect(ended([result(1, M, 'miss', null), result(2, M, 'miss', 'miss')], 2)).toBe(E);
  });

  it('jeden przeciek i jedna wpadka nie kończą gry', () => {
    expect(ended([result(2, E, 'hit', 'hit'), result(2, M, 'miss', 'miss')], 2)).toBe('continue');
  });

  it('gdy obie redakcje kończą naraz, decydują punkty', () => {
    const both = [
      result(2, E, 'hit', 'hit'),
      result(3, E, 'hit', 'hit'),
      result(2, M, 'hit', 'hit'),
      result(3, M, 'hit', 'hit'),
    ];
    expect(ended(both, 3)).toBe('tiebreak');
    expect(ended([...both, result(1, E, 'miss', null)], 3)).toBe(M);
  });

  it('dwa przecieki i dwie wpadki jednej redakcji też rozstrzygają punkty', () => {
    const mixed = [
      result(2, E, 'hit', 'hit'),
      result(3, E, 'hit', 'hit'),
      result(1, M, 'miss', null),
      result(3, M, 'miss', 'miss'),
    ];
    expect(ended(mixed, 3)).toBe('tiebreak');
    expect(ended([...mixed, result(1, E, 'miss', null)], 3)).toBe(M);
  });

  it('po 8 rundach decydują punkty albo dogrywka', () => {
    expect(ended([], 7)).toBe('continue');
    expect(ended([], 8)).toBe('tiebreak');
    expect(ended([result(4, E, 'hit', 'hit')], 8)).toBe(M);
  });

  it('w dogrywce nie liczy się kolejność ani brak polskich znaków', () => {
    const topics = ['pociąg', 'łopata', 'smok', 'żółw'];
    expect(countTopicHits(['Lopata', 'pociag', 'zolw', 'król'], topics)).toBe(3);
    expect(countTopicHits(['smok', 'smok', 'smok', 'smok'], topics)).toBe(1);
  });
});
