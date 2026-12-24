import { DurableObject } from 'cloudflare:workers';
import {
  type Action,
  createState,
  type ErrorCode,
  parseWords,
  reduce,
  type State,
  viewFor,
} from '@przeciek/engine';
import {
  CLOSE,
  type ClientMessage,
  PING,
  PONG,
  type ServerError,
  type ServerMessage,
} from '@przeciek/protocol';
import { parseClientMessage } from '@przeciek/protocol/schema';
import csv from '../../../data/hasla.csv?raw';
import type { Env } from './env';
import { MessageLimit } from './message-limit';
import { random } from './random';

/** Zmień nazwę, gdy zmieni się kształt zapisu: pokoje sprzed zmiany przestaną wtedy istnieć. */
export const KEY = 'pokoj-1';
/** Pokój znika po dobie bez żadnego ruchu. */
export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
/** Osiem osób, każda z zapasem na drugą kartę i niedomknięte stare połączenie. */
export const MAX_CONNECTIONS = 24;

const words = parseWords(csv);

interface Saved {
  readonly state: State;
  /** Tajny token gracza i jego jawny identyfikator. */
  readonly tokens: ReadonlyMap<string, string>;
  readonly touchedAt: number;
}

/**
 * Jeden obiekt na jeden pokój. Zasady zna silnik, a pokój zajmuje się połączeniami,
 * zapisem i zegarem. Między ruchami obiekt może zostać uśpiony, więc wszystko, co ważne,
 * leży w zapisie albo jest przypięte do połączenia.
 */
export class Room extends DurableObject<Env> {
  private saved: Saved | null;
  private readonly limits = new WeakMap<WebSocket, MessageLimit>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    this.saved = ctx.storage.kv.get<Saved>(KEY) ?? null;
    if (this.saved) this.saved = this.withRealConnections(this.saved);
  }

  /** Zakłada pokój. Zwraca `false`, gdy kod jest już zajęty. */
  create(): boolean {
    if (this.saved) return false;
    this.save({ state: createState(), tokens: new Map(), touchedAt: Date.now() });
    return true;
  }

  override fetch(): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    const refusal = !this.saved
      ? CLOSE.roomNotFound
      : this.ctx.getWebSockets().length >= MAX_CONNECTIONS
        ? CLOSE.tooManyConnections
        : null;
    // Przeglądarka nie widzi kodu HTTP nieudanego połączenia, więc powód podajemy przy zamknięciu.
    if (refusal) {
      server.accept();
      server.close(refusal);
    } else {
      this.ctx.acceptWebSocket(server);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): void {
    const limit = this.limits.get(ws) ?? new MessageLimit(Date.now());
    this.limits.set(ws, limit);
    if (!limit.take(Date.now())) {
      ws.close(CLOSE.tooFast);
      return;
    }

    const message = typeof data === 'string' ? parseClientMessage(data) : null;
    const error = message ? this.handle(ws, message) : 'bad_message';
    if (error) send(ws, { type: 'error', error, about: message?.type ?? null });
  }

  override webSocketClose(ws: WebSocket): void {
    // Bez odpowiedzi druga strona czekałaby na domknięcie połączenia.
    ws.close();
    this.disconnected(ws);
  }

  override webSocketError(ws: WebSocket): void {
    this.disconnected(ws);
  }

  override async alarm(): Promise<void> {
    if (!this.saved) return;
    const { state, touchedAt } = this.saved;
    const now = Date.now();
    if (now >= touchedAt + ROOM_TTL_MS) return this.expire();
    // Alarm może przyjść drugi raz albo po ruchu, który przesunął termin.
    if (state.deadline !== null && now >= state.deadline) this.act({ type: 'timeout' });
    await this.ctx.storage.setAlarm(nextAlarm(this.saved));
  }

  private handle(ws: WebSocket, message: ClientMessage): ServerError | null {
    if (!this.saved) return 'not_joined';
    const playerId = playerOf(ws);
    if (message.type === 'join') return playerId ? 'not_allowed' : this.join(ws, message.name);
    if (message.type === 'resume') return playerId ? 'not_allowed' : this.resume(ws, message.token);
    if (!playerId) return 'not_joined';
    const error = this.act({ ...message, id: playerId });
    if (!error && message.type === 'leave') this.closeAll(playerId, CLOSE.left);
    return error;
  }

  private join(ws: WebSocket, name: string): ServerError | null {
    const id = crypto.randomUUID();
    const error = this.apply({ type: 'join', id, name });
    if (error || !this.saved) return error;
    const token = crypto.randomUUID();
    this.save({ ...this.saved, tokens: new Map(this.saved.tokens).set(token, id) });
    this.welcome(ws, id, token);
    return null;
  }

  private resume(ws: WebSocket, token: string): ServerError | null {
    const id = this.saved?.tokens.get(token);
    if (!id) return 'unknown_token';
    const error = this.apply({ type: 'setConnected', id, connected: true });
    // Kto wyszedł z lobby, zwolnił miejsce i musi dołączyć na nowo.
    if (error) return 'unknown_token';
    this.welcome(ws, id, token);
    return null;
  }

  private welcome(ws: WebSocket, playerId: string, token: string): void {
    ws.serializeAttachment(playerId);
    send(ws, { type: 'joined', token });
    this.broadcast();
  }

  private disconnected(ws: WebSocket): void {
    const id = playerOf(ws);
    if (!id || this.connectionsOf(id).some((other) => other !== ws)) return;
    this.act({ type: 'setConnected', id, connected: false });
  }

  /** Wykonuje ruch i rozsyła nowe widoki. */
  private act(action: Action): ErrorCode | null {
    const error = this.apply(action);
    if (!error) this.broadcast();
    return error;
  }

  private apply(action: Action): ErrorCode | null {
    if (!this.saved) return 'wrong_phase';
    const now = Date.now();
    const result = reduce(this.saved.state, action, { now, random, words });
    if (!result.ok) return result.error;
    if (result.state !== this.saved.state)
      this.save({ ...this.saved, state: result.state, touchedAt: now });
    return null;
  }

  private save(next: Saved): void {
    const newDeadline = next.state.deadline !== (this.saved?.state.deadline ?? null);
    // Bez terminu alarm już czeka na wygaśnięcie pokoju i sam przesunie się dalej.
    if (!this.saved || newDeadline) this.ctx.storage.setAlarm(nextAlarm(next));
    this.ctx.storage.kv.put(KEY, next);
    this.saved = next;
  }

  private broadcast(): void {
    if (!this.saved) return;
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const id = playerOf(ws);
      const view = id && viewFor(this.saved.state, id);
      if (view) send(ws, { type: 'view', view, now });
    }
  }

  private connectionsOf(playerId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => isOpen(ws) && playerOf(ws) === playerId);
  }

  private closeAll(playerId: string, code: number): void {
    for (const ws of this.connectionsOf(playerId)) ws.close(code);
  }

  /** Po restarcie serwera zapis może twierdzić, że ktoś jest połączony, choć już go nie ma. */
  private withRealConnections(saved: Saved): Saved {
    const players = saved.state.players.map((p) => ({
      ...p,
      connected: this.connectionsOf(p.id).length > 0,
    }));
    return { ...saved, state: { ...saved.state, players } };
  }

  private async expire(): Promise<void> {
    this.saved = null;
    for (const ws of this.ctx.getWebSockets()) ws.close(CLOSE.roomExpired);
    await this.ctx.storage.deleteAll();
  }
}

const nextAlarm = ({ state, touchedAt }: Saved): number =>
  state.deadline ?? touchedAt + ROOM_TTL_MS;
const playerOf = (ws: WebSocket): string | null => ws.deserializeAttachment();
const isOpen = (ws: WebSocket): boolean => ws.readyState === WebSocket.OPEN;

function send(ws: WebSocket, message: ServerMessage): void {
  if (isOpen(ws)) ws.send(JSON.stringify(message));
}
