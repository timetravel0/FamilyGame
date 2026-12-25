// Senza rete vuol dire col server spento davvero: si ricarica, si gioca, si finisce.   npm run test:all
import net from 'node:net';
import path from 'node:path';
import { page, publish, root, sleep } from './lib.mjs';
import { playUntil, press, screenOf, tapGame } from './player.mjs';
import { asked, badge, browser, copies, finish, installed, load, must, offline, online, port, ready, real, step, url, version } from './site.mjs';

const now = publish();      // il gioco di oggi, con in più la finestra per le prove

// Il sito identico a quello che va online, senza finestre di prova
await step('dist/ così com\'è: aperto con la rete, si riapre e si gioca senza', async () => {
  await online(path.join(root, 'dist'));
  const p = await page(browser, { offline: true });
  await load(p);
  await installed(p);
  await offline();
  await p.reload();
  await ready(p);
  await sleep(300);
  await tapGame(p, 540, 1280);
  await tapGame(p, 540, 1255);
  must(await screenOf(p) === 'playing', await screenOf(p));
  await sleep(1500);
  must(!real(p).length, real(p).join(' | '));
  await p.context().close();
});

const p = await page(browser, { offline: true });
let files = [];
await step('la copia ha tutto il gioco e niente dell\'editor', async () => {
  asked.length = 0;
  await online(now);
  await load(p);
  await installed(p);
  const kept = await copies(p);
  const names = Object.keys(kept);
  must(names.length === 1 && names[0].startsWith(`famiglia-${version}-`), names.join());
  files = kept[names[0]];
  must(!files.some((file) => /editor|404|sw\.js/.test(file)), 'c\'è l\'editor');
  return `${names[0]}, ${files.length} file`;
});
await step('la copia comincia solo a gioco caricato, e le immagini non si scaricano due volte', async () => {
  const last = asked.findLastIndex((file) => file.includes('/levels/') || file.includes('/sprites/'));
  must(asked.indexOf('/sw.js') > last, 'il service worker è partito durante il caricamento');
  const twice = asked.filter((file, i) => file.includes('.webp') && asked.indexOf(file) !== i);
  must(!twice.length, twice.join());
});
await step('livello 1 giocato col tocco dall\'inizio alla fine, server spento', async () => {
  await offline();
  await p.reload();
  await ready(p);
  must(await badge(p) === `v${version}`, await badge(p));
  await press(p, 'TOCCA');
  await press(p, 'GIOCA');
  const run = await playUntil(p, 1);
  return `${run.seconds} s, ${run.stars} stelle, ${run.retries} ripartenze`;
});
await step('e il livello 2 fino alla vittoria', async () => {
  const run = await playUntil(p, 2, 200);
  must(run.screen === 'win', run.screen);
  must(!real(p).length, real(p).join(' | '));
  return `${run.seconds} s, ${run.stars} stelle in tutto`;
});
await step('senza rete l\'editor riporta al gioco, non a una pagina d\'errore', async () => {
  await p.goto(`${url}terrain-editor.html`);
  await ready(p);
  must(new URL(p.url()).pathname === '/', p.url());
});
await step('con la rete l\'editor si apre e non lascia copie', async () => {
  await online(now);
  await p.goto(`${url}terrain-editor`);
  await p.waitForSelector('#sections canvas', { timeout: 10000 });
  const kept = Object.values(await copies(p)).flat();
  must(kept.length === files.length && !kept.some((file) => /editor/.test(file)), kept.length);
});
await step('rete che non risponde: dopo quattro secondi si gioca con la copia', async () => {
  await offline();
  const mute = net.createServer(() => {});
  await new Promise((r) => mute.listen(port, r));
  const started = Date.now();
  await p.goto(url);
  await ready(p);
  const waited = Date.now() - started;
  await p.goto('about:blank');
  await new Promise((r) => { mute.close(r); setTimeout(r, 500); });
  must(waited > 3500 && waited < 9000, `${waited} ms`);
  return `${(waited / 1000).toFixed(1)} s`;
});

await finish();
