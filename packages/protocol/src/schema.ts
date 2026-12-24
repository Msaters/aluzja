import { z } from 'zod';
import { type ClientMessage, MAX_CHAT_LENGTH } from './messages';

/** Najdłuższy uczciwy komunikat, czyli cztery tematy z dogrywki, ma dużo poniżej 1 KB. */
export const MAX_MESSAGE_LENGTH = 2_000;

const team = z.enum(['morning', 'evening']);
const outcome = z.enum(['hit', 'miss']).nullable();
/** Dokładne reguły sprawdza silnik i to on zwraca czytelny błąd. Tu odpadają tylko śmieci. */
const text = z.string().max(MAX_CHAT_LENGTH);
const just = <T extends string>(type: T) => z.object({ type: z.literal(type) });

const clientMessage: z.ZodType<ClientMessage> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('join'), name: text }),
  z.object({ type: z.literal('resume'), token: text }),
  z.object({ type: z.literal('chat'), text }),
  just('leave'),
  z.object({ type: z.literal('remove'), playerId: text }),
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
]);

/** Zwraca `null`, gdy to nie jest poprawny komunikat. Nieznane pola znikają. */
export function parseClientMessage(data: string): ClientMessage | null {
  if (data.length > MAX_MESSAGE_LENGTH) return null;
  try {
    return clientMessage.safeParse(JSON.parse(data)).data ?? null;
  } catch {
    return null;
  }
}
