import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, expect, it } from 'vitest';

const source = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://gra.test';
const page = (script: string) =>
  new Response(`<script src="/${script}"></script>`, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
const script = () => new Response('gra', { headers: { 'content-type': 'text/javascript' } });

/** Pamięć przeglądarki wspólna dla kolejnych wersji pliku. */
let stores: Map<string, Map<string, Response>>;
/** Odpowiedzi serwera. Brak wpisu oznacza brak internetu. */
let server: Record<string, () => Response>;

beforeEach(() => {
  stores = new Map();
  server = {};
});

/** Uruchamia `sw.js` tak, jak przeglądarka: zbiera nasłuchy i czeka na `waitUntil`. */
function worker(version: string) {
  const listeners: Record<string, (event: object) => void> = {};
  const caches = {
    open: async (name: string) => {
      const files = stores.get(name) ?? new Map<string, Response>();
      stores.set(name, files);
      return { put: async (path: string, r: Response) => void files.set(path, r) };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (path: string, { cacheName }: { cacheName: string }) =>
      stores.get(cacheName)?.get(path)?.clone(),
  };
  const self = {
    location: { origin: ORIGIN },
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
    addEventListener: (type: string, listener: (event: object) => void) => {
      listeners[type] = listener;
    },
  };
  const fetch = async (request: string | { url: string }) => {
    const path = typeof request === 'string' ? request : new URL(request.url).pathname;
    const answer = server[path];
    if (!answer) throw new TypeError('brak internetu');
    return answer();
  };
  runInNewContext(source, {
    self,
    caches,
    fetch,
    URL,
    Response,
    AbortSignal,
    __VERSION__: version,
    __FILES__: [`/${version}.js`],
    __ENTRY__: `${version}.js`,
  });
  const run = async (type: string) => {
    let done: Promise<unknown> | undefined;
    listeners[type]?.({ waitUntil: (p: Promise<unknown>) => (done = p) });
    await done;
  };
  const get = async (path: string, mode = 'cors', method = 'GET') => {
    let answer: Promise<Response> | undefined;
    listeners.fetch?.({
      request: { url: new URL(path, ORIGIN).href, method, mode },
      respondWith: (r: Promise<Response>) => (answer = r),
    });
    return answer && (await answer).text();
  };
  return { install: () => run('install'), activate: () => run('activate'), get };
}

it('po zapisaniu gra otwiera się bez internetu', async () => {
  server = { '/': () => page('v1.js'), '/v1.js': script };
  const v1 = worker('v1');
  await v1.install();
  server = {};
  expect(await v1.get('/', 'navigate')).toContain('v1.js');
  expect(await v1.get('/v1.js')).toBe('gra');
});

it('z internetem zawsze pokazuje najnowszą stronę, a przy awarii serwera zapisaną', async () => {
  server = { '/': () => page('v1.js'), '/v1.js': script };
  const v1 = worker('v1');
  await v1.install();
  server['/'] = () => page('v2.js');
  expect(await v1.get('/', 'navigate')).toContain('v2.js');
  server['/'] = () => new Response('awaria', { status: 503 });
  expect(await v1.get('/', 'navigate')).toContain('v1.js');
});

it('nie zapisuje niepełnej wersji, gdy serwer oddaje stronę zamiast pliku', async () => {
  server = { '/': () => page('v2.js'), '/v2.js': () => page('v1.js') };
  await expect(worker('v2').install()).rejects.toThrow('/v2.js');
  server = { '/': () => page('v1.js'), '/v2.js': script };
  await expect(worker('v2').install()).rejects.toThrow('nie ma jeszcze /');
});

it('nowa wersja usuwa starą, ale nie cudze dane', async () => {
  server = { '/': () => page('v1.js'), '/v1.js': script };
  await worker('v1').install();
  stores.set('cos-innego', new Map());
  server = { '/': () => page('v2.js'), '/v2.js': script };
  const v2 = worker('v2');
  await v2.install();
  await v2.activate();
  expect([...stores.keys()].sort()).toEqual(['cos-innego', 'przeciek-v2']);
});

it('nie wtrąca się do pokoi, zapisów i obcych adresów', async () => {
  server = { '/api/health': script, '/v1.js': script };
  const v1 = worker('v1');
  expect(await v1.get('/api/health')).toBeUndefined();
  expect(await v1.get('/', 'navigate', 'POST')).toBeUndefined();
  expect(await v1.get('https://inny.test/v1.js')).toBeUndefined();
  expect(await v1.get('/nieznany.js')).toBeUndefined();
});
