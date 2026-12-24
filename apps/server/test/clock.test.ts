import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ROOM_TTL_MS } from '../src/room';
import { all, Client, lobby, roomOf, storedState, until } from './client';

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
