import type { ClientMessage, ServerMessage } from '@przeciek/protocol';
import { CLOSE, PING, PONG } from '@przeciek/protocol';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ANSWER_MS, type Listener, RoomConnection } from '../src/room/connection';

/** Udawane gniazdo: test decyduje, co i kiedy odpowie serwer. */
class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  static get last(): FakeSocket {
    return FakeSocket.all.at(-1) as FakeSocket;
  }
  readyState = 0;
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(data === PING ? PING : JSON.parse(data));
  }
  close() {
    this.readyState = 3;
  }
  opens() {
    this.readyState = 1;
    this.onopen?.();
  }
  says(message: ServerMessage | typeof PONG) {
    this.onmessage?.({ data: message === PONG ? PONG : JSON.stringify(message) });
  }
  drops(code = 1006) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
let events: string[] = [];
const listener: Listener = {
  onStatus: (status) => events.push(status),
  onToken: (token) => events.push(`token ${token}`),
  onView: () => events.push('widok'),
  onEnd: (reason) => events.push(`koniec ${reason}`),
};
const join: ClientMessage = { type: 'join', name: 'Ola' };
const resume: ClientMessage = { type: 'resume', token: 't1' };
const start = (setup?: ClientMessage[]) =>
  new RoomConnection('ws://gra/pokoj', { type: 'join', name: 'Ola' }, listener, setup);
const joined: ServerMessage = { type: 'joined', token: 't1' };

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', page);
  page.visibilityState = 'visible';
  FakeSocket.all = [];
  events = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('po zerwaniu wraca z tokenem i nie powtarza ustawień pokoju', () => {
  const connection = start([{ type: 'setMode', mode: 'live' }]);
  FakeSocket.last.opens();
  FakeSocket.last.says(joined);
  expect(FakeSocket.last.sent).toEqual([join, { type: 'setMode', mode: 'live' }]);
  FakeSocket.last.drops();
  expect(events).toEqual(['connecting', 'token t1', 'open', 'lost']);
  vi.advanceTimersByTime(500);
  expect(FakeSocket.all).toHaveLength(2);
  FakeSocket.last.opens();
  expect(FakeSocket.last.sent).toEqual([resume]);
  FakeSocket.last.says(joined);
  expect(events.at(-1)).toBe('open');
  expect(FakeSocket.last.sent).toEqual([resume]);
  connection.close();
});

it('kolejne próby są coraz rzadsze, ale nie rzadsze niż co 8 sekund', () => {
  const connection = start();
  const waits = [500, 1000, 2000, 4000, 8000, 8000];
  for (const [i, wait] of waits.entries()) {
    FakeSocket.last.drops();
    vi.advanceTimersByTime(wait - 1);
    expect(FakeSocket.all).toHaveLength(i + 1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(i + 2);
  }
  connection.close();
});

it.each([
  [CLOSE.roomNotFound, 'roomNotFound'],
  [CLOSE.roomExpired, 'roomExpired'],
  [CLOSE.left, 'left'],
])('zamknięcie z kodem %i kończy próby', (code, reason) => {
  start();
  FakeSocket.last.drops(code);
  vi.advanceTimersByTime(60_000);
  expect(events).toEqual(['connecting', `koniec ${reason}`]);
  expect(FakeSocket.all).toHaveLength(1);
});

it('odmowa dołączenia kończy próby, a błąd ruchu w grze nie', () => {
  const connection = start();
  FakeSocket.last.opens();
  FakeSocket.last.says(joined);
  FakeSocket.last.says({ type: 'error', error: 'not_allowed', about: 'next' });
  expect(events.at(-1)).toBe('open');
  connection.close();
  start();
  FakeSocket.last.opens();
  FakeSocket.last.says({ type: 'error', error: 'name_taken', about: 'join' });
  expect(events.at(-1)).toBe('koniec name_taken');
});

it('wykrywa martwe połączenie po powrocie do gry i nie czeka na jego zamknięcie', () => {
  const connection = start();
  FakeSocket.last.opens();
  FakeSocket.last.says(joined);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(FakeSocket.last.sent.at(-1)).toBe(PING);
  FakeSocket.last.says(PONG);
  vi.advanceTimersByTime(ANSWER_MS);
  expect(events.at(-1)).toBe('open');

  document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(ANSWER_MS);
  expect(events.at(-1)).toBe('lost');
  vi.advanceTimersByTime(500);
  expect(FakeSocket.all).toHaveLength(2);
  connection.close();
});

it('w tle nie wysyła sygnałów, a powrót internetu łączy od razu', () => {
  const connection = start();
  FakeSocket.last.opens();
  FakeSocket.last.says(joined);
  const before = FakeSocket.last.sent.length;
  page.visibilityState = 'hidden';
  vi.advanceTimersByTime(60_000);
  expect(FakeSocket.last.sent).toHaveLength(before);
  page.visibilityState = 'visible';
  for (let i = 0; i < 3; i++) FakeSocket.last.drops();
  window.dispatchEvent(new Event('online'));
  expect(FakeSocket.all).toHaveLength(2);
  connection.close();
});

it('po zamknięciu nic już się nie dzieje', () => {
  const connection = start();
  FakeSocket.last.opens();
  connection.close();
  const count = events.length;
  FakeSocket.last.says(joined);
  FakeSocket.last.drops();
  window.dispatchEvent(new Event('online'));
  vi.advanceTimersByTime(60_000);
  expect(events).toHaveLength(count);
  expect(FakeSocket.all).toHaveLength(1);
  expect(vi.getTimerCount()).toBe(0);
});
