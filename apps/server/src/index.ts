import { type CreatedRoom, drawRoomCode, parseRoomCode } from '@przeciek/protocol';
import { parseRatings } from '@przeciek/protocol/schema';
import type { Env } from './env';
import { random } from './random';
import { words } from './words';

export { Ratings } from './ratings';
export { Room } from './room';

/** Skrót commita, z którego zbudowano serwer. Wpisuje go Vite. */
declare const __COMMIT__: string;

const CONNECT = /^\/api\/rooms\/([^/]+)\/connect$/;
const error = (status: number, code: string): Response =>
  Response.json({ error: code }, { status });

/** Kod jest prawie zawsze wolny. Kilka prób wystarcza z ogromnym zapasem. */
async function createRoom(env: Env): Promise<Response> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = drawRoomCode(random);
    if (await env.ROOMS.getByName(code).create())
      return Response.json({ code } satisfies CreatedRoom, { status: 201 });
  }
  return error(503, 'no_free_code');
}

const packOf = new Map(words.map((w) => [w.word, w.pack]));

async function rate(request: Request, env: Env): Promise<Response> {
  const ratings = parseRatings(await request.text());
  // Tylko hasła z listy, więc nikt nie dopisze do wyników własnego tekstu.
  if (!ratings?.votes.every(({ word }) => packOf.has(word))) return error(400, 'bad_ratings');
  if (new Set(ratings.votes.map((v) => v.word)).size < ratings.votes.length)
    return error(400, 'bad_ratings');
  await env.RATINGS.getByName('wszystkie').add(ratings.votes);
  return new Response(null, { status: 204 });
}

/** Wyniki do przeczytania w przeglądarce albo wklejenia do arkusza. */
async function showRatings(env: Env): Promise<Response> {
  const rows = await env.RATINGS.getByName('wszystkie').list();
  const lines = rows.map(({ word, good, bad }) => [word, packOf.get(word) ?? '', good, bad]);
  const csv = [['temat', 'paczka', 'fajne', 'słabe'], ...lines].map((r) => r.join(',')).join('\n');
  return new Response(csv, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const address = request.headers.get('cf-connecting-ip') ?? 'lokalnie';

    if (pathname === '/api/health') return Response.json({ ok: true, version: __COMMIT__ });

    if (pathname === '/api/rooms') {
      if (request.method !== 'POST') return error(405, 'method_not_allowed');
      const { success } = await env.CREATE_LIMIT.limit({ key: address });
      return success ? createRoom(env) : error(429, 'too_many_requests');
    }

    if (pathname === '/api/ratings') {
      if (request.method !== 'POST' && request.method !== 'GET')
        return error(405, 'method_not_allowed');
      const { success } = await env.RATINGS_LIMIT.limit({ key: address });
      if (!success) return error(429, 'too_many_requests');
      return request.method === 'POST' ? rate(request, env) : showRatings(env);
    }

    const code = parseRoomCode(CONNECT.exec(pathname)?.[1] ?? '');
    if (!code) return error(404, 'not_found');
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
      return error(426, 'websocket_expected');
    // Limit utrudnia odgadywanie cudzych kodów.
    const { success } = await env.CONNECT_LIMIT.limit({ key: address });
    return success ? env.ROOMS.getByName(code).fetch(request) : error(429, 'too_many_requests');
  },
} satisfies ExportedHandler<Env>;
