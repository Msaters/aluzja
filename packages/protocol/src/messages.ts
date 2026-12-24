import type { Action, ErrorCode, View } from '@przeciek/engine';

/** Te akcje wykonuje sam serwer albo mają własny komunikat. */
type ServerAction =
  'join' | 'setConnected' | 'replaceInformer' | 'replaceHost' | 'timeout' | 'active';
type WithoutId<T> = T extends { id: string } ? Omit<T, 'id'> : never;

/** Ruch w grze. Kto go wykonuje, serwer wie z połączenia, więc klient nie podaje `id`. */
export type GameMessage = WithoutId<Exclude<Action, { type: ServerAction }>>;

export type ClientMessage =
  | { type: 'join'; name: string }
  /** Powrót na swoje miejsce z tokenem otrzymanym przy dołączaniu. */
  | { type: 'resume'; token: string }
  /** Wiadomość do własnej redakcji. */
  | { type: 'chat'; text: string }
  | GameMessage;

export type ServerError =
  | ErrorCode
  | 'bad_message'
  /** Najpierw trzeba dołączyć albo wrócić z tokenem. */
  | 'not_joined'
  | 'unknown_token';

export const MAX_CHAT_LENGTH = 200;
/** Tyle ostatnich wiadomości pamięta pokój. */
export const CHAT_HISTORY = 50;

export interface ChatMessage {
  /** Rośnie o jeden w obrębie partii. */
  readonly id: number;
  readonly playerId: string;
  readonly text: string;
}

export type ServerMessage =
  /** Token zostaje w przeglądarce gracza i nie trafia do nikogo innego. */
  | { type: 'joined'; token: string }
  /** `now` to zegar serwera, z którego klient liczy czas do `view.deadline`. */
  | { type: 'view'; view: View; now: number }
  /** Cała rozmowa redakcji gracza. Przychodzi po dołączeniu i po każdej wiadomości. */
  | { type: 'chat'; chat: readonly ChatMessage[] }
  | { type: 'error'; error: ServerError; about: ClientMessage['type'] | null };

/** Odpowiedź na `POST /api/rooms`. */
export interface CreatedRoom {
  readonly code: string;
}

/** Oceny haseł od jednej osoby, wysyłane po partii na `POST /api/ratings`. */
export interface Ratings {
  readonly votes: readonly { readonly word: string; readonly good: boolean }[];
}

/** Powody zamknięcia połączenia, po których klient nie powinien łączyć się ponownie. */
export const CLOSE = {
  left: 4000,
  roomNotFound: 4004,
  roomExpired: 4010,
  tooManyConnections: 4013,
  tooFast: 4029,
} as const;

/** Klient wysyła `PING`, a serwer odpowiada `PONG` bez wybudzania pokoju. */
export const PING = 'ping';
export const PONG = 'pong';
