import { expect, it } from 'vitest';
import { newAddress, request } from './client';

const rate = (votes: unknown, address?: string) =>
  request('/api/ratings', { method: 'POST', body: JSON.stringify({ votes }) }, address);
const show = async () => (await request('/api/ratings')).text();

it('sumuje oceny i pokazuje najsłabsze hasła na początku', async () => {
  const zegar = { word: 'zegar', good: true };
  const ocet = { word: 'ocet', good: false };
  expect((await rate([zegar, ocet])).status).toBe(204);
  expect((await rate([ocet])).status).toBe(204);
  expect((await rate([{ word: 'paragon grozy', good: true }])).status).toBe(204);
  expect(await show()).toBe(
    [
      'temat,paczka,fajne,słabe',
      'ocet,klasyczna,0,2',
      'paragon grozy,polska,1,0',
      'zegar,klasyczna,1,0',
    ].join('\n'),
  );
});

it('odrzuca słowa spoza listy, powtórki i śmieci, niczego nie zapisując', async () => {
  const before = await show();
  const zegar = { word: 'zegar', good: true };
  for (const votes of [[], [zegar, zegar], [zegar, { word: 'reklama', good: true }], 'zegar'])
    expect((await rate(votes)).status).toBe(400);
  expect((await request('/api/ratings', { method: 'POST', body: 'nie-json' })).status).toBe(400);
  expect((await request('/api/ratings', { method: 'DELETE' })).status).toBe(405);
  expect(await show()).toBe(before);
});

it('ogranicza liczbę ocen z jednego adresu', async () => {
  const address = newAddress();
  const statuses: number[] = [];
  // Limit to 30 na minutę zegarową. Gdy w trakcie testu zacznie się nowa minuta, liczy się od zera,
  // więc odmowa przychodzi najpóźniej przy 61. próbie.
  while (statuses.at(-1) !== 429 && statuses.length < 61)
    statuses.push((await rate([{ word: 'zegar', good: true }], address)).status);
  expect(statuses.slice(0, 30)).toEqual(Array(30).fill(204));
  expect(statuses.at(-1)).toBe(429);
});
