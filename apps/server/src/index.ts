import { type CreatedRoom, drawRoomCode, parseRoomCode } from '@przeciek/protocol';
import type { Env } from './env';
import { random } from './random';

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

    const code = parseRoomCode(CONNECT.exec(pathname)?.[1] ?? '');
    if (!code) return error(404, 'not_found');
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
      return error(426, 'websocket_expected');
    // Limit utrudnia odgadywanie cudzych kodów.
    const { success } = await env.CONNECT_LIMIT.limit({ key: address });
    return success ? env.ROOMS.getByName(code).fetch(request) : error(429, 'too_many_requests');
  },
} satisfies ExportedHandler<Env>;
