// Senza rete vuol dire col server spento davvero: si ricarica, si gioca, si finisce.   npm run test:all
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { serve } from '../tools/serve.mjs';
import { launchOptions, page, publish, root, sleep } from './lib.mjs';
import { playUntil, press, screenOf, tapGame } from './player.mjs';

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'ERRORE'} ${name}${detail !== '' ? ` (${detail})` : ''}`); };
const step = async (name, run) => { try { const detail = await run(); check(name, true, detail ?? ''); } catch (error) { check(name, false, error.message.split('\n')[0]); } };
const must = (ok, why) => { if (!ok) throw new Error(why); };

const PORT = 3192;
const url = `http://localhost:${PORT}/`;
let site = null;
let asked = [];
const online = async (folder) => { await site?.close(); site = await serve(folder, PORT, { live: true, seen: (what) => asked.push(what) }); };
const offline = async () => { await site?.close(); site = null; };

const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const now = publish();      // il gioco di oggi, con in più la finestra per le prove
const browser = await chromium.launch(launchOptions());
const ready = (p) => p.waitForSelector('#loading', { state: 'detached', timeout: 30000 });
const load = async (p) => { await p.goto(url); await ready(p); };
const caches = (p) => p.evaluate(async () => { const out = {}; for (const key of await window.caches.keys()) out[key] = (await (await window.caches.open(key)).keys()).map((r) => r.url.replace(location.origin, '')); return out; });
const installed = (p) => p.evaluate(async () => { await navigator.serviceWorker.ready; });
const badge = (p) => p.evaluate(async () => { __fg.ui.audit = []; await new Promise((r) => setTimeout(r, 150)); const t = __fg.ui.audit.map((one) => one.text).find((one) => /^v\d/.test(one)); __fg.ui.audit = null; return t; });
// Senza rete il browser scrive da sé che il controllo di aggiornamento non è riuscito: non è un errore del gioco
const real = (p) => p.problems.filter((one) => !/sw\.js/.test(one));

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
  asked = [];
  await online(now);
  await load(p);
  await installed(p);
  const kept = await caches(p);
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
  const kept = Object.values(await caches(p)).flat();
  must(kept.length === files.length && !kept.some((file) => /editor/.test(file)), kept.length);
});
await step('rete che non risponde: dopo quattro secondi si gioca con la copia', async () => {
  await offline();
  const mute = net.createServer(() => {});
  await new Promise((r) => mute.listen(PORT, r));
  const started = Date.now();
  await p.goto(url);
  await ready(p);
  const waited = Date.now() - started;
  await p.goto('about:blank');
  await new Promise((r) => { mute.close(r); setTimeout(r, 500); });
  must(waited > 3500 && waited < 9000, `${waited} ms`);
  return `${(waited / 1000).toFixed(1)} s`;
});

await browser.close();
await offline();
process.exit(failed ? 1 : 0);
