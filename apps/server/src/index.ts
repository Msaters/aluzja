import { DurableObject } from 'cloudflare:workers';

interface Env {
  ROOMS: DurableObjectNamespace<Room>;
}

/** Jeden obiekt na jeden pokój. Logika pokoju powstaje w etapie 2. */
export class Room extends DurableObject<Env> {}

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/health') return Response.json({ ok: true });
    return Response.json({ error: 'not_found' }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
