import { DEFAULT_RULES, NO_TEAM_NAMES, TEAMS, THEMES } from '@przeciek/engine';
import { describe, expect, it } from 'vitest';
import { teamNamesOf, type Wording, wordingOf } from '../src/themes';

/** Wszystkie napisy motywu. Funkcje dostają przykładowe dane z partii. */
function sentences(words: Wording, theme: (typeof THEMES)[number]): string[] {
  const t = teamNamesOf(NO_TEAM_NAMES, theme).morning;
  const collect = (value: unknown): string[] => {
    if (typeof value === 'string') return [value];
    if (value && typeof value === 'object') return Object.values(value).flatMap(collect);
    return [];
  };
  return [
    ...collect(words),
    words.scoreLine(t.name, '1 z 2', '0 z 2'),
    words.codeTitle(t),
    words.tableAlone(t),
    words.tableBoth(t),
    words.slip(t),
    words.leak(t),
    words.intercept(t),
    words.onlyRead(2),
    words.notReady(1),
    words.notReady(2),
    words.gameRules('online', { ...DEFAULT_RULES, theme }, 90),
    ...[true, false].flatMap((hit) => [
      words.ownOutcome(t, hit, '1-2-3'),
      words.rivalOutcome(t, hit, null),
    ]),
    ...(['hit', 'miss'] as const).flatMap((own) => [
      words.story(own, 'hit'),
      words.story(own, 'miss'),
      words.story(own, null),
    ]),
  ];
}

/** Słowa prasowe mogą padać tylko w motywie Przeciek. */
const PRESS_WORDS = /redakcj|informator|przeciek|wpad(k|ek)|przechwy/i;
/** Gra mówi „skojarzenie”, a nie „trop”. „Wytropić” to osobne słowo z motywu. */
const OLD_CLUE = /\btrop/i;

describe('motywy', () => {
  it('nazwy motywów, drużyn i punktów się nie powtarzają', () => {
    const all = THEMES.flatMap((theme) => {
      const words = wordingOf(theme);
      const teams = teamNamesOf(NO_TEAM_NAMES, theme);
      return [...TEAMS.map((team) => teams[team].name), words.leaks, words.slips];
    });
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(THEMES.map((theme) => wordingOf(theme).name)).size).toBe(THEMES.length);
  });

  it.each(THEMES)('%s ma własne słowa we wszystkich zdaniach', (theme) => {
    const words = wordingOf(theme);
    const said = sentences(words, theme);
    for (const sentence of said) {
      expect(sentence.trim()).not.toBe('');
      expect(sentence).not.toMatch(/undefined|\[object|—/);
      expect(sentence).not.toMatch(OLD_CLUE);
      if (theme !== 'przeciek') expect(sentence).not.toMatch(PRESS_WORDS);
    }
    expect(words.crests.morning).not.toBe(words.crests.evening);
    const stories = (['hit', 'miss'] as const).flatMap((own) => [
      words.story(own, 'hit'),
      words.story(own, 'miss'),
    ]);
    expect(new Set([...stories, words.wonStory]).size).toBe(5);
    // Opis mieści się w dwóch wierszach wąskiego telefonu.
    for (const story of stories) expect(story.length).toBeLessThanOrEqual(72);
  });

  it.each(THEMES)('%s nie ocenia rywali, którzy nie typowali', (theme) => {
    const { story } = wordingOf(theme);
    expect(story('hit', null)).toBe('Swoi odgadli układ, a rywale nie typowali.');
    expect(story('miss', null)).not.toMatch(/rywal|nikt/i);
  });

  it('własna nazwa drużyny jest ważniejsza niż nazwa z motywu', () => {
    const names = teamNamesOf({ morning: 'Żbiki', evening: null }, 'zmowa');
    expect(names.morning.of).toBe('drużyny Żbiki');
    expect(names.evening).toEqual({
      name: 'Kruki',
      of: 'Kruków',
      full: 'szajka Kruki',
      subject: 'Szajka Kruki',
    });
  });
});
