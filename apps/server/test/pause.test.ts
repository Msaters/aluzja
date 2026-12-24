import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import type { State } from '@przeciek/engine';
import { expect, it } from 'vitest';
import { KEY } from '../src/room';
import { all, Client, informerOf, lobby, roomOf, teamOf, until } from './client';

const texts = (c: Client) => c.chat.map((m) => m.text);

async function started() {
  const room = await lobby();
  const [host] = room.clients as [Client];
  host.send({ type: 'setTimer', seconds: null });
  host.send({ type: 'start' });
  await all(room.clients, (v) => v.phase === 'clues');
  return { ...room, host };
}

it('przerwana partia przetrwa restart, a zastępca dostaje rozmowę drużyny dopiero po powrocie', async () => {
  const { code, clients, host } = await started();
  const informer = informerOf(clients, 'evening');
  const partner = teamOf(clients, 'evening').find((c) => c !== informer) as Client;
  partner.send({ type: 'chat', text: 'Tajne ustalenia' });
  await until(() => texts(informer).length === 1);
  partner.ws.close();
  await until(() => host.v.players.some((p) => !p.connected));
  host.send({ type: 'pauseGame' });
  await until(() => host.v.paused !== null);

  await evictDurableObject(roomOf(code), { webSockets: 'close' });
  await until(() => clients.every((c) => c.closed !== null));
  const back = await Promise.all(
    clients.filter((c) => c !== partner).map((c) => Client.resume(code, c.token)),
  );
  const nowa = await Client.join(code, 'Nowa');
  expect(nowa.v).toMatchObject({ team: 'evening', paused: { round: 1, locked: false } });
  expect(nowa.raw.join()).not.toContain('Tajne ustalenia');

  const again = [...back, nowa];
  again.find((c) => c.v.hostId === c.v.you)?.send({ type: 'continueGame' });
  await all(again, (v) => v.phase === 'clues' && v.ownTopics?.length === 4);
  await until(() => texts(nowa).includes('Tajne ustalenia'));
  expect(back[0]?.v.turns?.evening.informerId).toBe(informer.v.you);
});

it('partia zapisana przed tą zmianą toczy się dalej i daje się przerwać', async () => {
  const { code, clients, host } = await started();
  const topics = host.v.ownTopics;
  await runInDurableObject(roomOf(code), (_, ctx) => {
    const saved = ctx.storage.kv.get<{ state: State }>(KEY);
    if (!saved) throw new Error('Brak zapisu pokoju');
    const { paused, movedAt, ...older } = saved.state;
    expect(paused).toBeNull();
    expect(movedAt).not.toBeNull();
    ctx.storage.kv.put(KEY, { ...saved, state: older });
  });
  await evictDurableObject(roomOf(code), { webSockets: 'close' });
  await until(() => clients.every((c) => c.closed !== null));
  const back = await Promise.all(clients.map((c) => Client.resume(code, c.token)));
  const [first] = back as [Client];
  await until(() => first.v.players.every((p) => p.connected));
  expect(first.v).toMatchObject({ phase: 'clues', ownTopics: topics, paused: null });
  back.find((c) => c.v.hostId === c.v.you)?.send({ type: 'pauseGame' });
  await all(back, (v) => v.paused !== null);
  back.find((c) => c.v.hostId === c.v.you)?.send({ type: 'continueGame' });
  await all(back, (v) => v.phase === 'clues');
  expect(first.v.ownTopics).toEqual(topics);
});
