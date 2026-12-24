import { runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import type { State, Team, View } from '@przeciek/engine';
import {
  type ChatMessage,
  type ClientMessage,
  type CreatedRoom,
  PONG,
  type ServerError,
  type ServerMessage,
} from '@przeciek/protocol';
import { expect } from 'vitest';
import { KEY } from '../src/room';

let addresses = 0;
/** Każdy test udaje inny adres, żeby limity z jednego nie przeszkadzały drugiemu. */
export const newAddress = (): string => `test-${++addresses}`;

export const request = (path: string, init: RequestInit = {}, address = newAddress()) =>
  exports.default.fetch(`https://przeciek.test${path}`, {
    ...init,
    headers: { 'cf-connecting-ip': address, ...init.headers },
  });

export async function createRoom(): Promise<string> {
  const response = await request('/api/rooms', { method: 'POST' });
  expect(response.status).toBe(201);
  return (await response.json<CreatedRoom>()).code;
}

export const roomOf = (code: string) => env.ROOMS.getByName(code);

/** Podgląd zapisu na serwerze. Gracz nigdy go nie dostaje. */
export const storedState = (code: string): Promise<State | undefined> =>
  runInDurableObject(roomOf(code), (_, ctx) => ctx.storage.kv.get<{ state: State }>(KEY)?.state);

/** Gracz po drugiej stronie prawdziwego WebSocketu. */
export class Client {
  readonly raw: string[] = [];
  readonly errors: ServerError[] = [];
  view: View | null = null;
  chat: readonly ChatMessage[] = [];
  now = 0;
  token = '';
  closed: number | null = null;

  private constructor(readonly ws: WebSocket) {
    ws.accept();
    ws.addEventListener('message', ({ data }) => {
      this.raw.push(String(data));
      if (data === PONG) return;
      const message: ServerMessage = JSON.parse(String(data));
      if (message.type === 'joined') this.token = message.token;
      if (message.type === 'chat') this.chat = message.chat;
      if (message.type === 'error') this.errors.push(message.error);
      if (message.type === 'view') {
        this.view = message.view;
        this.now = message.now;
      }
    });
    ws.addEventListener('close', ({ code }) => {
      this.closed = code;
    });
  }

  static async open(code: string): Promise<Client> {
    const headers = { upgrade: 'websocket' };
    const { status, webSocket } = await request(`/api/rooms/${code}/connect`, { headers });
    expect(status).toBe(101);
    if (!webSocket) throw new Error('brak połączenia');
    return new Client(webSocket);
  }

  static async join(code: string, name: string): Promise<Client> {
    const client = await Client.open(code);
    client.send({ type: 'join', name });
    await until(() => client.view !== null);
    return client;
  }

  static async resume(code: string, token: string): Promise<Client> {
    const client = await Client.open(code);
    client.send({ type: 'resume', token });
    await until(() => client.view !== null);
    return client;
  }

  send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message));
  }

  /** Wysyła niedozwolony komunikat i zwraca odpowiedź serwera. */
  async refused(message: ClientMessage | string): Promise<ServerError> {
    const before = this.errors.length;
    this.ws.send(typeof message === 'string' ? message : JSON.stringify(message));
    await until(() => this.errors.length > before);
    return this.errors[before] as ServerError;
  }

  /** Bieżący widok. Test ma sens dopiero po dołączeniu. */
  get v(): View {
    if (!this.view) throw new Error('brak widoku');
    return this.view;
  }
}

/** Własna pętla zamiast `vi.waitFor`, które przy udawanym zegarze samo przesuwa czas. */
export async function until(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 500; i++) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 4));
  }
  throw new Error(`nie doczekano: ${condition}`);
}

export const all = (clients: readonly Client[], condition: (view: View) => boolean) =>
  until(() => clients.every((c) => c.view !== null && condition(c.view)));

/** Osoby redakcji i jej informator, widziane z ich własnych połączeń. */
export const teamOf = (clients: readonly Client[], team: Team) =>
  clients.filter((c) => c.v.team === team);
export const informerOf = (clients: readonly Client[], team: Team) =>
  clients.find((c) => c.v.turns?.[team].informerId === c.v.you) as Client;

/** Lobby gry przez internet. Poranna: 1. i 3. osoba, Wieczorna: 2. i 4. Gospodarzem jest pierwsza. */
export async function lobby(names = ['Ola', 'Jan', 'Ewa', 'Piotr']) {
  const code = await createRoom();
  const clients: Client[] = [];
  for (const name of names) clients.push(await Client.join(code, name));
  clients[0]?.send({ type: 'setMode', mode: 'online' });
  await all(clients, (v) => v.players.length === names.length && v.mode === 'online');
  return { code, clients };
}
