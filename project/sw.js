// Il gioco senza rete. La regola che conta: con la rete si gioca sempre la versione che è online adesso;
// la copia tenuta qui serve solo quando la rete non risponde.
// BUILD e FILES li scrive la build leggendo dist/ (tools/build.mjs): mai a mano.
const BUILD = '';
const FILES = [];         // [indirizzo, byte]; 0 byte = pagina o codice, che deve dichiarare BUILD
const PREFIX = 'famiglia-';
const CACHE = PREFIX + BUILD;
const PATIENCE = 4000;    // una rete più lenta di così vale come nessuna rete

// O si tiene tutto, della stessa versione, o niente: si riproverà alla prossima visita.
self.addEventListener('install', (event) => { event.waitUntil(keep()); });

async function keep() {
  const files = await Promise.all(FILES.map(async ([url, size]) => [url, await (size ? takeAsset(url, size) : takeCode(url))]));
  try {
    const cache = await caches.open(CACHE);
    await Promise.all(files.map(([url, response]) => cache.put(url, response)));
  } catch (error) {
    await caches.delete(CACHE);   // spazio finito a metà
    throw error;
  }
}

// Il telefono può liberare spazio per conto suo: se la copia manca o è incompleta si rifà.
async function repair() {
  const found = (await caches.has(CACHE)) ? (await (await caches.open(CACHE)).keys()).length : 0;
  if (found < FILES.length) await keep().catch(() => {});   // rete assente o versione già superata: la prossima volta
}

const fresh = (url) => fetch(url, { cache: 'reload' });

// Mentre una pubblicazione si diffonde, il server può dare il codice di ieri all'indirizzo di oggi.
async function takeCode(url) {
  const response = await fresh(url);
  if (!response.ok || response.redirected || !(await response.clone().text()).includes(BUILD)) throw new Error(`versioni mescolate: ${url}`);
  return response;
}

// Immagini, caratteri e dati: se l'indirizzo porta l'impronta ciò che c'è già sul telefono va bene, e non si riscarica.
async function takeAsset(url, size) {
  const sources = url.includes('?v=') ? [() => caches.match(url), () => fetch(url), () => fresh(url)] : [() => fresh(url)];
  for (const source of sources) {
    const response = await source();
    if (response?.ok && (await response.clone().blob()).size === size) return response;
  }
  throw new Error(`file incompleto: ${url}`);
}

// Una versione nuova aspetta qui finché la pagina, dal menu, non dice «attiva» o il gioco non viene chiuso.
self.addEventListener('message', (event) => {
  if (event.data === 'build') event.ports[0]?.postMessage(BUILD);
  if (event.data === 'attiva') self.skipWaiting();
  if (event.data === 'controlla') event.waitUntil(repair());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
    await Promise.all(old.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') event.respondWith(/\/terrain-editor(\.html)?$/.test(url.pathname) ? editor(request) : page(request));
  else if (url.searchParams.has('v')) event.respondWith(versioned(request));
});

const kept = (request) => caches.match(request, { cacheName: CACHE, ignoreVary: true });

async function page(request) {
  const live = fetch(request, { cache: 'no-cache' }).then((response) => {
    if (response.status >= 500) throw new Error(String(response.status));
    return response;
  });
  const late = new Promise((_, reject) => { setTimeout(() => reject(new Error('rete lenta')), PATIENCE); });
  try {
    return await Promise.race([live, late]);
  } catch {
    return (await kept('./')) || live;
  }
}

// L'indirizzo cambia quando cambia il file: una copia tenuta non è mai vecchia.
async function versioned(request) {
  return (await caches.match(request, { ignoreVary: true })) || fetch(request);
}

// L'editor è uno strumento di Daniele e non si tiene. Dall'icona, senza rete, si torna al gioco invece che a una pagina d'errore.
async function editor(request) {
  try { return await fetch(request); } catch { return Response.redirect('./'); }
}
