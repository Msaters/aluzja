import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import type { State } from '@przeciek/engine';
import { PING, PONG, parseRoomCode } from '@przeciek/protocol';
import { expect, it } from 'vitest';
import { BURST } from '../src/message-limit';
import { KEY, MAX_CONNECTIONS } from '../src/room';
import {
  all,
  Client,
  createRoom,
  lobby,
  newAddress,
  request,
  roomOf,
  storedState,
  until,
} from './client';

it('zakłada pokój z poprawnym kodem', async () => {
  const code = await createRoom();
  expect(parseRoomCode(code)).toBe(code);
  expect(await createRoom()).not.toBe(code);
  expect(await roomOf(code).create()).toBe(false);
});

it('odrzuca żądania, które nie pasują do API', async () => {
  const code = await createRoom();
  expect((await request('/api/health')).status).toBe(200);
  expect((await request('/api/rooms')).status).toBe(405);
  expect((await request('/api/cos-innego')).status).toBe(404);
  expect((await request('/api/rooms/OOO000/connect')).status).toBe(404);
  expect((await request(`/api/rooms/${code}/connect`)).status).toBe(426);
});

it('ogranicza zakładanie pokoi z jednego adresu', async () => {
  const address = newAddress();
  const statuses: number[] = [];
  // Limit liczy się od zera z każdą minutą zegarową, a ta może się zacząć w trakcie testu.
  while (statuses.at(-1) !== 429 && statuses.length < 61)
    statuses.push((await request('/api/rooms', { method: 'POST' }, address)).status);
  expect(statuses.slice(0, 30).every((s) => s === 201)).toBe(true);
  expect(statuses.at(-1)).toBe(429);
});

it('nieistniejący pokój zamyka połączenie z podaniem powodu i nic nie zapisuje', async () => {
  const client = await Client.open('CDF347');
  await until(() => client.closed === 4004);
  expect(await storedState('CDF347')).toBeUndefined();
});

it('kod wpisany małymi literami prowadzi do tego samego pokoju', async () => {
  const code = await createRoom();
  const first = await Client.join(code, 'Ola');
  // Nowy pokój od razu jest pokojem do gry na żywo z ręcznym liczeniem.
  expect(first.v).toMatchObject({ mode: 'live', timerSec: null, rules: { scoring: 'marks' } });
  const second = await Client.join(code.toLowerCase(), 'Jan');
  expect(second.v.players.map((p) => p.name)).toEqual(['Ola', 'Jan']);
});

it('wszyscy widzą skład, a token dostaje tylko jego właściciel', async () => {
  const { clients } = await lobby();
  for (const client of clients) {
    expect(client.v.players.map((p) => [p.name, p.team, p.connected])).toEqual([
      ['Ola', 'morning', true],
      ['Jan', 'evening', true],
      ['Ewa', 'morning', true],
      ['Piotr', 'evening', true],
    ]);
    expect(client.token).not.toBe('');
    for (const other of clients)
      if (other !== client) expect(client.raw.join()).not.toContain(other.token);
  }
});

it('odpowiada błędem na niedozwolone i niepoprawne komunikaty', async () => {
  const { code, clients } = await lobby();
  const [host, guest] = clients as [Client, Client];
  expect(await guest.refused({ type: 'start' })).toBe('not_allowed');
  expect(await host.refused({ type: 'join', name: 'Drugi raz' })).toBe('not_allowed');
  expect(await host.refused({ type: 'next' })).toBe('wrong_phase');
  expect(await host.refused('nie-json')).toBe('bad_message');
  expect(await host.refused('{"type":"timeout"}')).toBe('bad_message');

  const stranger = await Client.open(code);
  expect(await stranger.refused({ type: 'start' })).toBe('not_joined');
  expect(await stranger.refused({ type: 'join', name: ' ola ' })).toBe('name_taken');
  expect(await stranger.refused({ type: 'join', name: '   ' })).toBe('name_invalid');
  expect(stranger.view).toBeNull();
});

it('nie pozwala działać w imieniu innego gracza', async () => {
  const { clients } = await lobby();
  const [host, guest] = clients as [Client, Client];
  const forged = JSON.stringify({ type: 'start', id: host.v.you });
  expect(await guest.refused(forged)).toBe('not_allowed');
  expect(host.v.phase).toBe('lobby');
});

it('dziewiąta osoba się nie zmieści, a w trakcie partii nikt nowy nie dołączy', async () => {
  const { code, clients } = await lobby(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  const late = await Client.open(code);
  expect(await late.refused({ type: 'join', name: 'I' })).toBe('room_full');
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues');
  expect(await late.refused({ type: 'join', name: 'I' })).toBe('wrong_phase');
});

it('wraca na swoje miejsce z tokenem', async () => {
  const { code, clients } = await lobby();
  const [host, guest] = clients as [Client, Client];
  const { you, team } = guest.v;
  guest.ws.close();
  await until(() => host.v.players[1]?.connected === false);

  const back = await Client.resume(code, guest.token);
  expect(back.v).toMatchObject({ you, team });
  await until(() => host.v.players[1]?.connected === true);
  expect(host.v.players).toHaveLength(4);
});

it('nie wpuszcza z cudzym identyfikatorem zamiast tokenu', async () => {
  const { code, clients } = await lobby();
  const stranger = await Client.open(code);
  for (const token of [clients[0]?.v.you ?? '', '', 'constructor', '__proto__'])
    expect(await stranger.refused({ type: 'resume', token })).toBe('unknown_token');
});

it('zamknięcie jednej z dwóch kart nie rozłącza gracza', async () => {
  const { code, clients } = await lobby();
  const [host, guest] = clients as [Client, Client];
  const secondTab = await Client.resume(code, guest.token);
  guest.ws.close();
  // Kolejny ruch dowodzi, że serwer obsłużył już zamknięcie.
  await until(() => guest.closed !== null);
  secondTab.send({ type: 'switchTeam', team: 'morning' });
  await until(() => host.v.players[1]?.team === 'morning');
  expect(host.v.players[1]?.connected).toBe(true);
});

it('wyjście z lobby zwalnia miejsce i unieważnia token', async () => {
  const { code, clients } = await lobby();
  const [host, guest] = clients as [Client, Client];
  host.send({ type: 'leave' });
  await until(() => host.closed === 4000);
  await until(() => guest.v.players.length === 3);
  expect(guest.v.hostId).toBe(guest.v.you);
  const back = await Client.open(code);
  expect(await back.refused({ type: 'resume', token: host.token })).toBe('unknown_token');
  back.send({ type: 'join', name: 'Ola' });
  await until(() => back.view !== null);
});

it('wyjście w trakcie partii zostawia miejsce, na które można wrócić', async () => {
  const { code, clients } = await lobby();
  const [host, guest] = clients as [Client, Client];
  host.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues');
  const topics = guest.v.ownTopics;
  guest.send({ type: 'leave' });
  await until(() => host.v.players[1]?.connected === false);
  expect((await Client.resume(code, guest.token)).v.ownTopics).toEqual(topics);
});

it('uśpienie pokoju nie zrywa połączeń ani nie gubi stanu', async () => {
  const { code, clients } = await lobby();
  await evictDurableObject(roomOf(code));
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues' && v.players.every((p) => p.connected));
});

it('po restarcie serwera wraca się z tokenem, a nieobecni są oznaczeni', async () => {
  const { code, clients } = await lobby();
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues');
  const topics = clients[1]?.v.ownTopics;
  await evictDurableObject(roomOf(code), { webSockets: 'close' });
  await until(() => clients.every((c) => c.closed !== null));

  const back = await Client.resume(code, clients[1]?.token ?? '');
  expect(back.v).toMatchObject({ phase: 'clues', round: 1, ownTopics: topics });
  expect(back.v.players.map((p) => p.connected)).toEqual([false, true, false, false]);
});

it('pokój założony przed wprowadzeniem nazw drużyn i paczek haseł działa dalej', async () => {
  const { code, clients } = await lobby();
  await runInDurableObject(roomOf(code), (_, ctx) => {
    const saved = ctx.storage.kv.get<{ state: State }>(KEY);
    if (!saved) throw new Error('Brak zapisu pokoju');
    const { teamNames, rules, ...older } = saved.state;
    const { packs, ...olderRules } = rules;
    expect(teamNames).toBeDefined();
    expect(packs).toBeDefined();
    ctx.storage.kv.put(KEY, {
      ...saved,
      state: { ...older, rules: { ...olderRules, theme: 'cynk' } },
    });
  });
  await evictDurableObject(roomOf(code), { webSockets: 'close' });
  await until(() => clients.every((c) => c.closed !== null));
  const back = await Client.resume(code, clients[0]?.token ?? '');
  expect(back.v.teamNames).toEqual({ morning: null, evening: null });
  back.send({ type: 'setTeamName', name: 'Nocne Marki' });
  await until(() => back.v.teamNames.morning === 'Nocne Marki');
  // Pole `theme` jest tylko dla stron otwartych przed usunięciem motywów.
  expect(back.v.rules).toMatchObject({ packs: ['klasyczna'], theme: 'zwykly' });
  back.send({ type: 'setRules', rules: { ...back.v.rules, leaks: 3 } });
  await until(() => back.v.rules.leaks === 3);
});

it('zamyka połączenie, które zalewa serwer komunikatami', async () => {
  const { clients } = await lobby();
  const [host, guest] = clients as [Client, Client];
  for (let i = 0; i < BURST + 20; i++) guest.ws.send('śmieć');
  await until(() => guest.closed === 4029);
  await until(() => host.v.players[1]?.connected === false);
});

it('ogranicza liczbę połączeń z jednym pokojem', async () => {
  const code = await createRoom();
  for (let i = 0; i < MAX_CONNECTIONS; i++) await Client.open(code);
  const extra = await Client.open(code);
  await until(() => extra.closed === 4013);
});

it('odpowiada na sprawdzenie połączenia', async () => {
  const client = await Client.open(await createRoom());
  client.ws.send(PING);
  await until(() => client.raw.at(-1) === PONG);
});
