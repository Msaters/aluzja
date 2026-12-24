import { DEFAULT_RULES, NO_TEAM_NAMES } from '@przeciek/engine';
import { expect, it } from 'vitest';
import { teamNamesOf, words } from '../src/wording';

/** Wszystkie zdania o grze. Funkcje dostają przykładowe dane z partii. */
function sentences(): string[] {
  const t = teamNamesOf(NO_TEAM_NAMES).morning;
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
    words.gameRules('online', DEFAULT_RULES, 90),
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

/** Słowa z dawnego motywu. Gra mówi „drużyna”, „podpowiadający” i „skojarzenie”. */
const OLD_WORDS = /redakcj|informator|przeciek|wpad(k|ek)|przechwy|\btrop|motyw/i;

it('każde zdanie jest gotowe i mówi zwykłymi słowami', () => {
  for (const sentence of sentences()) {
    expect(sentence.trim()).not.toBe('');
    expect(sentence).not.toMatch(/undefined|\[object|—/);
    expect(sentence).not.toMatch(OLD_WORDS);
  }
  const stories = (['hit', 'miss'] as const).flatMap((own) => [
    words.story(own, 'hit'),
    words.story(own, 'miss'),
  ]);
  expect(new Set([...stories, words.wonStory]).size).toBe(5);
  // Opis mieści się w dwóch wierszach wąskiego telefonu.
  for (const story of stories) expect(story.length).toBeLessThanOrEqual(72);
});

it('nie ocenia rywali, którzy nie typowali', () => {
  expect(words.story('hit', null)).toBe('Swoi odgadli układ, a rywale nie typowali.');
  expect(words.story('miss', null)).not.toMatch(/rywal|nikt/i);
});

it('własna nazwa drużyny zastępuje domyślną', () => {
  const names = teamNamesOf({ morning: 'Żbiki', evening: null });
  expect(names.morning.of).toBe('drużyny Żbiki');
  expect(names.evening).toEqual({
    name: 'Drużyna B',
    of: 'drużyny B',
    full: 'drużyna B',
    subject: 'Drużyna B',
  });
});
