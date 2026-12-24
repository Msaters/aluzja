import { DurableObject } from 'cloudflare:workers';
import {
  type Action,
  canChat,
  createState,
  devicesOf,
  type ErrorCode,
  reduce,
  type State,
  TEAMS,
  type Team,
  tidy,
  viewFor,
} from '@przeciek/engine';
import {
  CHAT_HISTORY,
  type ChatMessage,
  CLOSE,
  type ClientMessage,
  PING,
  PONG,
  type ServerError,
  type ServerMessage,
} from '@przeciek/protocol';
import { parseClientMessage } from '@przeciek/protocol/schema';
import type { Env } from './env';
import { MessageLimit } from './message-limit';
import { random } from './random';
import { words } from './words';

/** Zmień nazwę, gdy zmieni się kształt zapisu: pokoje sprzed zmiany przestaną wtedy istnieć. */
export const KEY = 'pokoj-2';
const CHAT_KEY = 'czat-1';
/** Pokój znika po dobie bez żadnego ruchu. */
export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
/** Po takiej nieobecności informatora zastępuje następna osoba, bo czekają na niego wszyscy. */
export const INFORMER_ABSENCE_MS = 30_000;
/** Gospodarz ma więcej czasu, bo często wychodzi na chwilę wysłać zaproszenie. */
export const HOST_ABSENCE_MS = 120_000;
/** Osiem osób, każda z zapasem na drugą kartę i niedomknięte stare połączenie. */
export const MAX_CONNECTIONS = 24;

type Chat = Readonly<Record<Team, readonly ChatMessage[]>>;
const NO_CHAT: Chat = { morning: [], evening: [] };

interface Saved {
  readonly state: State;
  /** Tajny token gracza i jego jawny identyfikator. */
  readonly tokens: ReadonlyMap<string, string>;
  readonly touchedAt: number;
  /** Od kiedy gracz jest bez połączenia. */
  readonly absentSince: ReadonlyMap<string, number>;
}

/**
 * Jeden obiekt na jeden pokój. Zasady zna silnik, a pokój zajmuje się połączeniami,
 * zapisem i zegarem. Między ruchami obiekt może zostać uśpiony, więc wszystko, co ważne,
 * leży w zapisie albo jest przypięte do połączenia.
 */
export class Room extends DurableObject<Env> {
  private saved: Saved | null;
  private chat: Chat;
  /** Ustawiony alarm. Po uśpieniu nieznany, więc najwyżej ustawimy go drugi raz. */
  private alarmAt = Number.POSITIVE_INFINITY;
  private readonly limits = new WeakMap<WebSocket, MessageLimit>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    const saved = ctx.storage.kv.get<Saved>(KEY);
    // Pokoje założone przed zmianą gry dostają domyślne wartości nowych pól.
    this.saved = saved ? { ...saved, state: withDefaults(saved.state) } : null;
    this.chat = ctx.storage.kv.get<Chat>(CHAT_KEY) ?? NO_CHAT;
    this.fixConnections();
  }

  /** Zakłada pokój. Zwraca `false`, gdy kod jest już zajęty. */
  create(): boolean {
    if (this.saved) return false;
    this.save({
      state: createState('live'),
      tokens: new Map(),
      touchedAt: Date.now(),
      absentSince: new Map(),
    });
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
    this.alarmAt = Number.POSITIVE_INFINITY;
    const now = Date.now();
    if (!this.saved || now >= this.saved.touchedAt + ROOM_TTL_MS) return this.expire();
    this.replaceAbsent();
    // Alarm może przyjść drugi raz albo po ruchu, który przesunął termin.
    const { deadline } = this.saved.state;
    if (deadline !== null && now >= deadline) this.act({ type: 'timeout' });
    this.scheduleAlarm();
  }

  private handle(ws: WebSocket, message: ClientMessage): ServerError | null {
    if (!this.saved) return 'not_joined';
    const playerId = playerOf(ws);
    if (message.type === 'join') return playerId ? 'not_allowed' : this.join(ws, message.name);
    if (message.type === 'resume') return playerId ? 'not_allowed' : this.resume(ws, message.token);
    if (!playerId) return 'not_joined';
    if (message.type === 'chat') return this.say(playerId, message.text);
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
    // Jeśli wcześniej nie miał kto przejąć roli nieobecnego, to teraz już jest.
    this.replaceAbsent();
    const team = this.teamOf(playerId);
    // W pokoju nowa osoba może jeszcze zmienić drużynę, więc rozmowa mogłaby zdradzić hasła.
    if (team && !this.saved?.state.paused) send(ws, { type: 'chat', chat: this.chat[team] });
  }

  /** Czat widzi tylko własna redakcja, a o tym, kto może pisać, decyduje silnik. */
  private say(playerId: string, rawText: string): ServerError | null {
    const state = this.saved?.state;
    const team = this.teamOf(playerId);
    if (!state || !team || state.phase === 'lobby') return 'wrong_phase';
    if (!canChat(state, playerId)) return 'not_allowed';
    const text = tidy(rawText);
    if (!text) return 'bad_message';
    const id = (this.chat[team].at(-1)?.id ?? 0) + 1;
    const messages = [...this.chat[team], { id, playerId, text }].slice(-CHAT_HISTORY);
    this.saveChat({ ...this.chat, [team]: messages });
    // Kto się naradza, ten gra, nawet jeśli jeszcze nic nie wybrał.
    this.act({ type: 'active', id: playerId });
    return null;
  }

  private saveChat(chat: Chat): void {
    this.chat = chat;
    this.ctx.storage.kv.put(CHAT_KEY, chat);
    for (const ws of this.ctx.getWebSockets()) {
      const team = this.teamOf(playerOf(ws));
      if (team) send(ws, { type: 'chat', chat: chat[team] });
    }
  }

  private teamOf(playerId: string | null): Team | undefined {
    return this.saved?.state.players.find((p) => p.id === playerId)?.team;
  }

  /** Oddaje role tych, którzy zniknęli na dłużej. Odmowa silnika znaczy, że nie ma komu. */
  private replaceAbsent(): void {
    if (!this.saved) return;
    const { state, absentSince } = this.saved;
    const now = Date.now();
    const gone = (id: string, limit: number) =>
      now >= (absentSince.get(id) ?? Number.POSITIVE_INFINITY) + limit;
    if (gone(state.hostId, HOST_ABSENCE_MS)) this.act({ type: 'replaceHost' });
    for (const team of TEAMS)
      if (gone(state.turns?.[team].informerId ?? '', INFORMER_ABSENCE_MS))
        this.act({ type: 'replaceInformer', team });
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
    const before = this.saved.state;
    if (result.state === before) return null;
    this.save({ ...this.saved, state: result.state, touchedAt: now });
    // Nowe tematy to nowa partia, więc stara rozmowa już do niej nie pasuje.
    const after = result.state;
    if (topicsOf(after) !== topicsOf(before)) this.saveChat(NO_CHAT);
    // Kto dołączył do odłożonej partii, dostaje rozmowę drużyny dopiero teraz.
    else if (before.paused && after.topics) this.saveChat(this.chat);
    return null;
  }

  private save(changed: Saved): void {
    const absent = devicesOf(changed.state.players).filter((p) => !p.connected);
    const now = Date.now();
    const absentSince = new Map(absent.map((p) => [p.id, changed.absentSince.get(p.id) ?? now]));
    this.saved = { ...changed, absentSince };
    this.ctx.storage.kv.put(KEY, this.saved);
    this.scheduleAlarm();
  }

  /** Późniejszy termin nie wymaga zmiany: wcześniejszy alarm sam przesunie się dalej. */
  private scheduleAlarm(): void {
    if (!this.saved) return;
    const at = nextAlarm(this.saved);
    if (at >= this.alarmAt) return;
    this.alarmAt = at;
    this.ctx.storage.setAlarm(at);
  }

  private broadcast(): void {
    if (!this.saved) return;
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const id = playerOf(ws);
      const view = id && viewFor(this.saved.state, id, this.saved.absentSince);
      if (!view) continue;
      // Strona otwarta przed usunięciem motywów bez tego pola przestałaby się rysować.
      const rules = { ...view.rules, theme: 'zwykly' };
      send(ws, { type: 'view', view: { ...view, rules }, now });
    }
  }

  private connectionsOf(playerId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => isOpen(ws) && playerOf(ws) === playerId);
  }

  private closeAll(playerId: string, code: number): void {
    for (const ws of this.connectionsOf(playerId)) ws.close(code);
  }

  /** Po restarcie serwera zapis może twierdzić, że ktoś jest połączony, choć już go nie ma. */
  private fixConnections(): void {
    if (!this.saved) return;
    const { state } = this.saved;
    const players = state.players.map((p) => ({
      ...p,
      connected: this.connectionsOf(p.id).length > 0,
    }));
    if (players.some((p, i) => p.connected !== state.players[i]?.connected))
      this.save({ ...this.saved, state: { ...state, players } });
  }

  private async expire(): Promise<void> {
    this.saved = null;
    this.chat = NO_CHAT;
    for (const ws of this.ctx.getWebSockets()) ws.close(CLOSE.roomExpired);
    await this.ctx.storage.deleteAll();
  }
}

/** Najbliższa chwila, w której pokój ma coś do zrobienia bez udziału graczy. */
function nextAlarm({ state, touchedAt, absentSince }: Saved): number {
  const now = Date.now();
  const absences = [...absentSince.values()].flatMap((since) => [
    since + INFORMER_ABSENCE_MS,
    since + HOST_ABSENCE_MS,
  ]);
  return Math.min(
    touchedAt + ROOM_TTL_MS,
    state.deadline ?? Number.POSITIVE_INFINITY,
    ...absences.filter((at) => at > now),
  );
}
function withDefaults(state: State): State {
  const fresh = createState();
  return { ...fresh, ...state, rules: { ...fresh.rules, ...state.rules } };
}

/** Hasła partii, także tej odłożonej. */
const topicsOf = (state: State) => state.topics ?? state.paused?.topics ?? null;

const playerOf = (ws: WebSocket): string | null => ws.deserializeAttachment();
const isOpen = (ws: WebSocket): boolean => ws.readyState === WebSocket.OPEN;

function send(ws: WebSocket, message: ServerMessage): void {
  if (isOpen(ws)) ws.send(JSON.stringify(message));
}
