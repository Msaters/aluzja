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
  for (let i = 0; i < 32; i++)
    statuses.push((await rate([{ word: 'zegar', good: true }], address)).status);
  expect(statuses.at(0)).toBe(204);
  expect(statuses.at(-1)).toBe(429);
});
