// Spegnimento d'emergenza: la build pubblica questo al posto di sw.js quando OFFLINE è false in version.js.
// Ogni telefono butta la copia e il service worker, e torna a un sito normale. I salvataggi non si toccano.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const mine = (await caches.keys()).filter((key) => key.startsWith('famiglia-'));
    await Promise.all(mine.map((key) => caches.delete(key)));
    await self.registration.unregister();
  })());
});
