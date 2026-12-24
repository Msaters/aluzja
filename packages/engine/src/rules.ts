import type { Code, Draft, ErrorCode, Outcomes, Rules, Score, Team, Winner, Word } from './types';

export const TEAMS: readonly Team[] = ['morning', 'evening'];
export const MAX_ROUNDS = 8;
export const DEFAULT_RULES: Rules = {
  scoring: 'guesses',
  leaks: 2,
  slips: 2,
  rivalsFrom: 2,
  numbersOnly: false,
};
export const MIN_LIMIT = 1;
export const MAX_LIMIT = 5;
export const TOPICS_PER_TEAM = 4;
export const CLUES_PER_CODE = 3;
export const MAX_CLUE_LENGTH = 40;

export const rivalOf = (team: Team): Team => (team === 'morning' ? 'evening' : 'morning');

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

export function drawCode(random: () => number): Code {
  const [a, b, c] = shuffle([1, 2, 3, 4], random) as [number, number, number, number];
  return [a, b, c];
}

/** Losuje po 4 hasła na redakcję, w każdej z czterech różnych kategorii. */
export function drawTopics(
  words: readonly Word[],
  used: readonly string[],
  random: () => number,
): Record<Team, string[]> | null {
  const usedSet = new Set(used);
  const fresh = pickTopics(
    words.filter((w) => !usedSet.has(w.word)),
    random,
  );
  return fresh ?? pickTopics(words, random);
}

function pickTopics(words: readonly Word[], random: () => number): Record<Team, string[]> | null {
  const pool = shuffle(words, random);
  const taken = new Set<string>();
  const pick = (): string[] => {
    const categories = new Set<string>();
    const out: string[] = [];
    for (const { word, category } of pool) {
      if (out.length === TOPICS_PER_TEAM) break;
      if (taken.has(word) || categories.has(category)) continue;
      taken.add(word);
      categories.add(category);
      out.push(word);
    }
    return out;
  };
  const morning = pick();
  const evening = pick();
  if (morning.length < TOPICS_PER_TEAM || evening.length < TOPICS_PER_TEAM) return null;
  return { morning, evening };
}

export const tidy = (text: string): string => text.normalize('NFC').trim().replace(/\s+/g, ' ');

export const normalize = (text: string): string => tidy(text).toLocaleLowerCase('pl');

/** Przy zgadywaniu tematów brak polskich znaków nie jest błędem. */
export const fold = (text: string): string =>
  normalize(text).replaceAll('ł', 'l').normalize('NFD').replace(/\p{M}/gu, '');

export function checkClues(
  clues: readonly string[],
  ownTopics: readonly string[],
  earlierClues: readonly string[],
): ErrorCode | null {
  if (clues.length !== CLUES_PER_CODE) return 'clue_missing';
  const topics = new Set(ownTopics.map(normalize));
  const seen = new Set(earlierClues.map(normalize));
  for (const raw of clues) {
    const clue = normalize(raw);
    if (clue === '') return 'clue_missing';
    if (clue.length > MAX_CLUE_LENGTH) return 'clue_too_long';
    if (/^\d+$/.test(clue)) return 'clue_is_number';
    if (topics.has(clue)) return 'clue_is_topic';
    if (seen.has(clue)) return 'clue_repeated';
    seen.add(clue);
  }
  return null;
}

export const isComplete = (draft: Draft): boolean =>
  draft.length === CLUES_PER_CODE &&
  draft.every((d) => d !== null) &&
  new Set(draft).size === CLUES_PER_CODE;

export const matches = (draft: Draft, code: Code): boolean => code.every((d, i) => d === draft[i]);

/** Wynik zawsze liczymy z historii, więc poprawka wpisu od razu poprawia punkty. */
export function scoreOf(
  results: readonly (Outcomes & { readonly team: Team })[],
  team: Team,
): Score {
  let leaks = 0;
  let slips = 0;
  for (const r of results) {
    if (r.team === team && r.own === 'miss') slips++;
    if (r.team !== team && r.rival === 'hit') leaks++;
  }
  return { leaks, slips };
}

export type Scores = Readonly<Record<Team, Score>>;
export type Verdict = 'continue' | 'tiebreak' | Winner;

/** Sprawdzane dopiero po rozliczeniu obu redakcji w rundzie. */
export function verdict(
  { morning: m, evening: e }: Scores,
  round: number,
  rules: Rules = DEFAULT_RULES,
): Verdict {
  // Bez punktów nie wiadomo, kto wygrywa, więc partię kończą sami gracze.
  if (rules.scoring === 'none') return 'continue';
  const morningWins = m.leaks >= rules.leaks || e.slips >= rules.slips;
  const eveningWins = e.leaks >= rules.leaks || m.slips >= rules.slips;
  if (morningWins !== eveningWins) return morningWins ? 'morning' : 'evening';
  if (!morningWins && round < MAX_ROUNDS) return 'continue';
  const diff = m.leaks - m.slips - (e.leaks - e.slips);
  if (diff === 0) return 'tiebreak';
  return diff > 0 ? 'morning' : 'evening';
}

export const areRulesValid = ({ scoring, leaks, slips, rivalsFrom, numbersOnly }: Rules): boolean =>
  ['guesses', 'marks', 'none'].includes(scoring) &&
  [leaks, slips].every((n) => Number.isInteger(n) && n >= MIN_LIMIT && n <= MAX_LIMIT) &&
  (rivalsFrom === 1 || rivalsFrom === 2) &&
  typeof numbersOnly === 'boolean';

/** Czy w tej rundzie układ odgadują też rywale. */
export const rivalsGuess = ({ round, rules }: { round: number; rules: Rules }): boolean =>
  round >= rules.rivalsFrom;

/** Ile tematów trafiono; kolejność nie ma znaczenia, powtórzenia liczą się raz. */
export function countTopicHits(guesses: readonly string[], topics: readonly string[]): number {
  const guessed = new Set(guesses.map(fold));
  return topics.filter((t) => guessed.has(fold(t))).length;
}
