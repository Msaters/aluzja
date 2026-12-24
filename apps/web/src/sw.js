/* global __VERSION__, __FILES__, __ENTRY__ */
// Dzięki temu plikowi gra uruchamia się bez internetu. Partia na jednym urządzeniu działa
// wtedy w całości, a pokoje i tak potrzebują serwera.
// Trzy wartości wpisuje przy budowaniu `offline.ts`.
const CACHE = `przeciek-${__VERSION__}`;
const FILES = __FILES__;
const PAGE = '/';
const PAGE_WAIT_MS = 4000;

/**
 * Tuż po wgraniu nowej wersji serwer potrafi przez chwilę oddać starą stronę albo stronę
 * zamiast pliku gry. Taki zestaw nie zadziałałby bez internetu, więc go nie zapisujemy.
 */
async function save(cache, path) {
  const response = await fetch(path, { cache: 'no-cache' });
  const isPage = response.headers.get('content-type')?.startsWith('text/html') ?? false;
  const matches =
    path === PAGE ? (await response.clone().text()).includes(__ENTRY__) : response.ok && !isPage;
  if (!matches) throw new Error(`Serwer nie ma jeszcze ${path}`);
  await cache.put(path, response);
}

async function install() {
  const cache = await caches.open(CACHE);
  await Promise.all([PAGE, ...FILES].map((path) => save(cache, path)));
  await self.skipWaiting();
}

async function activate() {
  const old = (await caches.keys()).filter((n) => n.startsWith('przeciek-') && n !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
}

const saved = (path) => caches.match(path, { cacheName: CACHE });

/** Z internetem zawsze najnowsza strona, a bez niego ostatnia zapisana. */
async function page(request) {
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(PAGE_WAIT_MS) });
    if (response.status < 500) return response;
  } catch {}
  return (await saved(PAGE)) ?? Response.error();
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) return;
  if (pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (FILES.includes(pathname))
    event.respondWith(saved(pathname).then((file) => file ?? fetch(request)));
});
