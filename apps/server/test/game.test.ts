import { evictDurableObject } from 'cloudflare:test';
import { DEFAULT_RULES, type Team } from '@przeciek/engine';
import { expect, it } from 'vitest';
import { all, Client, lobby, roomOf, storedState, until } from './client';

const teamOf = (clients: Client[], team: Team) => clients.filter((c) => c.v.team === team);
const informerOf = (clients: Client[], team: Team) =>
  clients.find((c) => c.v.turns?.[team].informerId === c.v.you) as Client;

/** Zaznacza trzy cyfry i czeka, aż zobaczy je cała redakcja. */
async function pick(clients: Client[], by: Client, target: Team, code: readonly number[]) {
  for (const [slot, value] of code.entries()) by.send({ type: 'select', target, slot, value });
  await all(teamOf(clients, by.v.team), (v) => String(v.turns?.[target].draft) === String(code));
}

/** Runda online: własna redakcja zawsze trafia, a rywale tylko wtedy, gdy przechwytują. */
async function playRound(clients: Client[], interceptedBy: Team | null) {
  const round = clients[0]?.v.round as number;
  for (const team of ['morning', 'evening'] as const) {
    const clues = [1, 2, 3].map((n) => `trop ${team} ${round} ${n}`);
    informerOf(clients, team).send({ type: 'submitClues', clues });
  }
  for (const target of ['morning', 'evening'] as const) {
    await all(clients, (v) => v.phase === 'guess' && v.active === target);
    const informer = informerOf(clients, target);
    const code = informer.v.turns?.[target].code as readonly number[];
    const own = teamOf(clients, target).find((c) => c !== informer) as Client;
    await pick(clients, own, target, code);
    own.send({ type: 'confirm', target });
    if (round > 1) {
      const rival = clients.find((c) => c.v.team !== target) as Client;
      const hit = rival.v.team === interceptedBy;
      await pick(clients, rival, target, hit ? code : [...code].reverse());
      rival.send({ type: 'confirm', target });
    }
    await all(clients, (v) => v.phase === 'reveal' && v.active === target);
    clients[0]?.send({ type: 'next' });
  }
  await all(clients, (v) => v.phase !== 'reveal');
}

it('cała partia online z zerwanym połączeniem, uśpieniem i restartem serwera', async () => {
  const { code, clients } = await lobby();
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues' && v.round === 1);
  await playRound(clients, null);
  await all(clients, (v) => v.round === 2 && v.phase === 'clues');

  // Jan traci zasięg i wraca przed końcem rundy.
  clients[1]?.ws.close();
  await until(() => clients[0]?.v.players[1]?.connected === false);
  clients[1] = await Client.resume(code, clients[1]?.token ?? '');
  await evictDurableObject(roomOf(code));
  await playRound(clients, 'evening');
  await all(clients, (v) => v.score.evening.leaks === 1 && v.phase === 'clues');

  // Restart zrywa wszystkie połączenia naraz.
  await evictDurableObject(roomOf(code), { webSockets: 'close' });
  const before = [...clients];
  for (const [i, c] of before.entries()) clients[i] = await Client.resume(code, c.token);
  await all(clients, (v) => v.players.every((p) => p.connected) && v.round === 3);
  await playRound(clients, 'evening');
  await all(clients, (v) => v.phase === 'finished' && v.winner === 'evening');

  // Do końca partii nikt nie dostał tematów rywali, nawet w surowych danych.
  const topics = (await storedState(code))?.topics;
  for (const client of [...before, ...clients]) {
    const secret = client.raw.filter((m) => !m.includes('"phase":"finished"')).join();
    const { team } = client.v;
    for (const topic of topics?.[team] ?? []) expect(secret).toContain(`"${topic}"`);
    for (const topic of topics?.[team === 'morning' ? 'evening' : 'morning'] ?? [])
      expect(secret).not.toContain(`"${topic}"`);
  }

  clients[0]?.send({ type: 'rematch' });
  await all(clients, (v) => v.phase === 'clues' && v.round === 1 && v.score.evening.leaks === 0);
});

it('układ widzi tylko informator, dopóki nie zostanie odsłonięty', async () => {
  const { clients } = await lobby();
  clients[0]?.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'clues');
  for (const team of ['morning', 'evening'] as const)
    for (const client of clients)
      expect(client.v.turns?.[team].code === null).toBe(client !== informerOf(clients, team));
});

it('cała partia na żywo na dwóch telefonach z własnymi zasadami', async () => {
  const { clients } = await lobby(['Poranna', 'Wieczorna']);
  const [morning, evening] = clients as [Client, Client];
  const rules = { ...DEFAULT_RULES, leaks: 1, rivalsFrom: 1 } as const;
  expect(await morning.refused({ type: 'start' })).toBe('teams_not_ready');
  morning.send({ type: 'setMode', mode: 'live' });
  morning.send({ type: 'setRules', rules });
  morning.send({ type: 'start' });
  await all(clients, (v) => v.phase === 'live' && v.rules.leaks === 1);

  expect(await evening.refused({ type: 'claimInformer' })).toBe('not_allowed');
  morning.send({ type: 'claimInformer' });
  await until(() => Boolean(morning.v.turns?.morning.code));
  expect(evening.v.turns?.morning.code).toBeNull();
  morning.send({ type: 'reveal' });
  await all(clients, (v) => v.turns?.morning.revealed === true);
  morning.send({ type: 'mark', target: 'morning', field: 'own', value: 'hit' });
  evening.send({ type: 'next' });
  await all(clients, (v) => v.active === 'evening');

  evening.send({ type: 'claimInformer' });
  await until(() => Boolean(evening.v.turns?.evening.code));
  await pick(clients, morning, 'evening', evening.v.turns?.evening.code ?? []);
  expect(evening.v.turns?.evening.draft).toEqual([null, null, null]);
  evening.send({ type: 'reveal' });
  await all(clients, (v) => v.score.morning.leaks === 1);
  evening.send({ type: 'next' });
  await all(clients, (v) => v.phase === 'finished' && v.winner === 'morning');
});
