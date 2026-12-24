import { DEFAULT_RULES, PACKS, THEMES, TOPICS_PER_TEAM } from '@przeciek/engine';
import { z } from 'zod';
import { type ClientMessage, MAX_CHAT_LENGTH, type Ratings } from './messages';

/** Najdłuższy uczciwy komunikat, czyli cztery tematy z dogrywki, ma dużo poniżej 1 KB. */
export const MAX_MESSAGE_LENGTH = 2_000;

const team = z.enum(['morning', 'evening']);
const outcome = z.enum(['hit', 'miss']).nullable();
/** Dokładne reguły sprawdza silnik i to on zwraca czytelny błąd. Tu odpadają tylko śmieci. */
const text = z.string().max(MAX_CHAT_LENGTH);
const just = <T extends string>(type: T) => z.object({ type: z.literal(type) });

/** Oceny haseł po partii: `POST /api/ratings`. */
const ratings: z.ZodType<Ratings> = z.object({
  votes: z
    .array(z.object({ word: text, good: z.boolean() }))
    .min(1)
    .max(2 * TOPICS_PER_TEAM),
});

const clientMessage: z.ZodType<ClientMessage> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('join'), name: text }),
  z.object({ type: z.literal('resume'), token: text }),
  z.object({ type: z.literal('chat'), text }),
  just('leave'),
  z.object({ type: z.literal('remove'), playerId: text }),
  z.object({ type: z.literal('addGuest'), team, name: text }),
  z.object({ type: z.literal('switchTeam'), team }),
  z.object({ type: z.literal('setTeamName'), name: text }),
  z.object({ type: z.literal('setMode'), mode: z.enum(['online', 'live']) }),
  z.object({ type: z.literal('setTimer'), seconds: z.number().nullable() }),
  z.object({
    type: z.literal('setRules'),
    rules: z.object({
      scoring: z.enum(['guesses', 'marks', 'none']),
      leaks: z.number(),
      slips: z.number(),
      rivalsFrom: z.union([z.literal(1), z.literal(2)]),
      numbersOnly: z.boolean(),
      // Strona otwarta przed wprowadzeniem paczek i motywów jeszcze ich nie wysyła.
      packs: z
        .array(z.enum(PACKS))
        .max(PACKS.length)
        .default([...DEFAULT_RULES.packs]),
      theme: z.enum(THEMES).default(DEFAULT_RULES.theme),
    }),
  }),
  just('start'),
  z.object({ type: z.literal('submitClues'), clues: z.array(text).max(3) }),
  just('claimInformer'),
  z.object({
    type: z.literal('select'),
    target: team,
    slot: z.number(),
    value: z.number().nullable(),
  }),
  z.object({ type: z.literal('confirm'), target: team }),
  just('reveal'),
  z.object({
    type: z.literal('mark'),
    target: team,
    field: z.enum(['own', 'rival']),
    value: outcome,
  }),
  just('next'),
  just('finish'),
  z.object({ type: z.literal('guessTopics'), topics: z.array(text).max(4) }),
  just('rematch'),
  just('toLobby'),
  just('pauseGame'),
  just('continueGame'),
  just('resetGame'),
]);

/** Zwraca `null`, gdy to nie jest poprawny komunikat. Nieznane pola znikają. */
function parse<T>(schema: z.ZodType<T>, data: string): T | null {
  if (data.length > MAX_MESSAGE_LENGTH) return null;
  try {
    return schema.safeParse(JSON.parse(data)).data ?? null;
  } catch {
    return null;
  }
}

export const parseClientMessage = (data: string) => parse(clientMessage, data);
export const parseRatings = (data: string) => parse(ratings, data);
