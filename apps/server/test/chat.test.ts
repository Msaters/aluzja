import { evictDurableObject } from 'cloudflare:test';
import { CHAT_HISTORY } from '@przeciek/protocol';
import { expect, it } from 'vitest';
import { all, Client, informerOf, lobby, roomOf, teamOf, until } from './client';

const texts = (client: Client) => client.chat.map((m) => m.text);

async function started() {
  const game = await lobby();
  game.clients[0]?.send({ type: 'start' });
  await all(game.clients, (v) => v.phase === 'clues');
  const team = teamOf(game.clients, 'morning');
  const informer = informerOf(game.clients, 'morning');
  const talker = team.find((c) => c !== informer) as Client;
  return { ...game, informer, talker, rivals: teamOf(game.clients, 'evening') };
}

it('wiadomość widzi tylko własna redakcja', async () => {
  const { informer, talker, rivals } = await started();
  talker.send({ type: 'chat', text: '  To  chyba 4-2-1 ' });
  await until(() => texts(informer).length === 1 && texts(talker).length === 1);
  expect(informer.chat).toEqual([{ id: 1, playerId: talker.v.you, text: 'To chyba 4-2-1' }]);
  // Kolejna odpowiedź serwera dowodzi, że rywale dostali już wszystko, co mieli dostać.
  for (const rival of rivals) {
    await rival.refused({ type: 'rematch' });
    expect(rival.raw.join()).not.toContain('4-2-1');
  }
});

it('informator czyta, ale nie pisze, dopóki jego układ jest tajny', async () => {
  const { informer, talker } = await started();
  expect(await informer.refused({ type: 'chat', text: '4-2-1' })).toBe('not_allowed');
  talker.send({ type: 'chat', text: 'Gotowe?' });
  await until(() => texts(informer).includes('Gotowe?'));
  expect(texts(talker)).toEqual(['Gotowe?']);
});

it('odrzuca puste i zbyt długie wiadomości oraz czat poza partią', async () => {
  const { clients } = await lobby();
  expect(await clients[0]?.refused({ type: 'chat', text: 'Hej' })).toBe('wrong_phase');
  const { talker } = await started();
  expect(await talker.refused({ type: 'chat', text: '   ' })).toBe('bad_message');
  expect(await talker.refused({ type: 'chat', text: 'x'.repeat(201) })).toBe('bad_message');
  expect(talker.chat).toEqual([]);
});

it('rozmowa przetrwa powrót i restart serwera, ale nie nową partię', async () => {
  const { code, clients, talker } = await started();
  talker.send({ type: 'chat', text: 'Zapiszcie' });
  await until(() => texts(talker).length === 1);
  await evictDurableObject(roomOf(code), { webSockets: 'close' });
  const back = await Client.resume(code, talker.token);
  await until(() => texts(back).includes('Zapiszcie'));

  // W trybie na żywo rozmawia się na głos, a nowa partia zaczyna się od pustego czatu.
  const { clients: live } = await lobby(['Ala', 'Ula']);
  live[0]?.send({ type: 'setMode', mode: 'live' });
  live[0]?.send({ type: 'start' });
  await all(live, (v) => v.phase === 'live');
  expect(await live[0]?.refused({ type: 'chat', text: 'Hej' })).toBe('not_allowed');
  expect(clients).toHaveLength(4);
});

it('pamięta tylko ostatnie wiadomości', async () => {
  const { talker } = await started();
  for (let i = 1; i <= CHAT_HISTORY + 3; i++) {
    talker.send({ type: 'chat', text: `nr ${i}` });
    await until(() => texts(talker).at(-1) === `nr ${i}`);
    // Jedna przerwa odnawia zapas z limitu częstotliwości.
    if (i === 30) await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  expect(talker.chat).toHaveLength(CHAT_HISTORY);
  expect(talker.chat[0]).toMatchObject({ id: 4, text: 'nr 4' });
  // Sama przerwa to 2 sekundy, a serwer GitHuba bywa kilka razy wolniejszy.
}, 15_000);
