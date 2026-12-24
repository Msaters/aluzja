import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HOST_ABSENCE_MS, INFORMER_ABSENCE_MS, ROOM_TTL_MS } from '../src/room';
import { all, Client, informerOf, lobby, roomOf, storedState, teamOf, until } from './client';

const HOUR = 60 * 60 * 1000;
const start = Date.now();
// Prawdziwe opóźnienia zostają, przestawiamy tylko zegar.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: start });
});
afterEach(() => {
  vi.useRealTimers();
});

const alarmAt = (code: string) =>
  runInDurableObject(roomOf(code), (_, ctx) => ctx.storage.getAlarm());

it('po upływie czasu gra idzie dalej bez brakujących tropów i typów', async () => {
  const { code, clients } = await lobby();
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues');
  const deadline = clients[0]?.v.deadline;
  expect(deadline).toBe(start + 90_000);
  expect(await alarmAt(code)).toBe(deadline);

  vi.setSystemTime(start + 90_000);
  expect(await runDurableObjectAlarm(roomOf(code))).toBe(true);
  await all(clients, (v) => v.phase === 'guess' && v.active === 'morning');
  expect(clients[1]?.v.turns?.morning.clues).toEqual([null, null, null]);

  vi.setSystemTime(start + 180_000);
  await runDurableObjectAlarm(roomOf(code));
  await all(clients, (v) => v.phase === 'reveal' && v.score.morning.slips === 1);
  expect(await alarmAt(code)).toBe(clients[0]?.v.deadline);
});

it('alarm przed terminem niczego nie zmienia i ustawia się ponownie', async () => {
  const { code, clients } = await lobby();
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues');
  vi.setSystemTime(start + 60_000);
  await runDurableObjectAlarm(roomOf(code));
  expect((await storedState(code))?.phase).toBe('clues');
  expect(await alarmAt(code)).toBe(start + 90_000);
});

it('klient dostaje zegar serwera, więc może policzyć czas mimo złej godziny w telefonie', async () => {
  const { clients } = await lobby();
  expect(clients[0]?.now).toBe(start);
});

/** Zrywa połączenie i czeka, aż zobaczą to pozostali. */
async function vanish(clients: readonly Client[], gone: Client) {
  gone.ws.close();
  const rest = clients.filter((c) => c !== gone);
  await all(rest, (v) => v.players.find((p) => p.id === gone.v.you)?.connected === false);
  return rest;
}

it('informatora nieobecnego ponad 30 sekund zastępuje następna osoba z nowym czasem', async () => {
  const { code, clients } = await lobby();
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues');
  const informer = informerOf(clients, 'evening');
  const partner = teamOf(clients, 'evening').find((c) => c !== informer) as Client;
  const rest = await vanish(clients, informer);
  expect(await alarmAt(code)).toBe(start + INFORMER_ABSENCE_MS);

  vi.setSystemTime(start + INFORMER_ABSENCE_MS - 1);
  await runDurableObjectAlarm(roomOf(code));
  expect((await storedState(code))?.turns?.evening.informerId).toBe(informer.v.you);

  vi.setSystemTime(start + INFORMER_ABSENCE_MS);
  await runDurableObjectAlarm(roomOf(code));
  await all(rest, (v) => v.turns?.evening.informerId === partner.v.you);
  expect(partner.v.turns?.evening.code).not.toBeNull();
  expect(partner.v.deadline).toBe(start + INFORMER_ABSENCE_MS + 90_000);

  // Po powrocie nie widzi nowego układu.
  const back = await Client.resume(code, informer.token);
  expect(back.v.turns?.evening.code).toBeNull();
});

it('gdy zniknie cała redakcja, układ przejmuje pierwsza osoba, która wróci', async () => {
  const { code, clients } = await lobby();
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues');
  const informer = informerOf(clients, 'evening');
  const partner = teamOf(clients, 'evening').find((c) => c !== informer) as Client;
  await vanish(await vanish(clients, informer), partner);
  vi.setSystemTime(start + INFORMER_ABSENCE_MS);
  await runDurableObjectAlarm(roomOf(code));
  expect((await storedState(code))?.turns?.evening.informerId).toBe(informer.v.you);
  const back = await Client.resume(code, partner.token);
  await until(() => back.v.turns?.evening.informerId === partner.v.you);
});

it('rolę gospodarza przejmuje ktoś obecny, ale dopiero po dwóch minutach', async () => {
  const { code, clients } = await lobby();
  const host = clients[0] as Client;
  const rest = await vanish(clients, host);
  vi.setSystemTime(start + INFORMER_ABSENCE_MS);
  await runDurableObjectAlarm(roomOf(code));
  expect((await storedState(code))?.hostId).toBe(host.v.you);
  expect(await alarmAt(code)).toBe(start + HOST_ABSENCE_MS);

  vi.setSystemTime(start + HOST_ABSENCE_MS);
  await runDurableObjectAlarm(roomOf(code));
  await all(rest, (v) => v.hostId === rest[0]?.v.you);
  // Nowy gospodarz może zwolnić miejsce nieobecnego, ale nie kogoś, kto jest.
  expect(await rest[0]?.refused({ type: 'remove', playerId: rest[1]?.v.you ?? '' })).toBe(
    'not_allowed',
  );
  rest[0]?.send({ type: 'remove', playerId: host.v.you });
  await all(rest, (v) => v.players.length === 3);
  const late = await Client.open(code);
  expect(await late.refused({ type: 'resume', token: host.token })).toBe('unknown_token');
});

it('pokój znika po dobie bez ruchu', async () => {
  const { code, clients } = await lobby();
  expect(await alarmAt(code)).toBe(start + ROOM_TTL_MS);

  // Ruch po 23 godzinach przedłuża życie pokoju.
  vi.setSystemTime(start + 23 * HOUR);
  clients[0]?.send({ type: 'setMode', mode: 'live' });
  await all(clients, (v) => v.mode === 'live');
  vi.setSystemTime(start + ROOM_TTL_MS);
  await runDurableObjectAlarm(roomOf(code));
  expect(await storedState(code)).toBeDefined();
  expect(await alarmAt(code)).toBe(start + 23 * HOUR + ROOM_TTL_MS);

  vi.setSystemTime(start + 23 * HOUR + ROOM_TTL_MS);
  await runDurableObjectAlarm(roomOf(code));
  await until(() => clients.every((c) => c.closed === 4010));
  expect(await storedState(code)).toBeUndefined();
  expect(await alarmAt(code)).toBeNull();
  const late = await Client.open(code);
  await until(() => late.closed === 4004);
});
