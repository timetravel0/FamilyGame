// Aggiornamenti: mai durante una partita, mai a danno dei salvataggi, mai a metà.   npm run test:all
import fs from 'node:fs';
import path from 'node:path';
import { page, publish, root, sleep } from './lib.mjs';
import { playUntil, press, screenOf } from './player.mjs';
import { asked, badge, browser, copies, finish, installed, load, must, offline, online, ready, real, step, texts, url, version } from './site.mjs';

const now = publish();
const p = await page(browser, { offline: true });
const NOTICE = 'Nuova versione pronta';

// Come quando l'app torna davanti: è il gioco a chiedere se c'è una versione nuova
const comeBack = (q) => q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const waiting = (q) => q.waitForFunction(() => __fg.pwa.newer, null, { timeout: 15000 });
const mark = (q) => q.evaluate(() => { window.sameVisit = true; });
const same = (q) => q.evaluate(() => window.sameVisit === true);
const saved = (q) => q.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
const reloaded = async (q) => { await q.waitForFunction(() => !window.sameVisit && window.__fg?.game.family.length, null, { timeout: 15000 }); await ready(q); };
const names = async (q) => Object.keys(await copies(q)).map((key) => key.replace(/^famiglia-|-\w+$/g, '')).join();
// Il service worker in carica è quello di questa versione, non uno ancora in arrivo
const inCharge = async (q, wanted) => {
  for (let i = 0; i < 60; i++) {
    const build = await q.evaluate(async () => {
      const worker = (await navigator.serviceWorker.getRegistration())?.active;
      return worker?.state === 'activated' && new Promise((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = (event) => done(event.data); setTimeout(done, 1000); worker.postMessage('build', [port2]); });
    });
    if (build && build.startsWith(`${wanted}-`)) return;
    await sleep(250);
  }
  throw new Error(`${wanted} non è entrata in carica`);
};
let before = '';
let total = 0;   // quanti file ha una copia completa

await step('salvataggi di prova: comandi, terreno e un disegno dell\'editor', async () => {
  await online(now);
  await load(p);
  await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    c.getContext('2d').fillRect(8, 8, 48, 48);
    localStorage.setItem('familygame-sprites', JSON.stringify({ 'dad/idle_right': c.toDataURL() }));
    localStorage.setItem('familygame-terrain', JSON.stringify({ version: 4, levels: [{ enemies: [{ section: 0, x: 2600, type: 'banditi' }] }, {}] }));
    localStorage.setItem('familygame-comandi', JSON.stringify({ lefty: true, large: true }));
  });
  await p.reload();
  await ready(p);
  await installed(p);
  before = await saved(p);
  total = Object.values(await copies(p))[0].length;
  must(await badge(p) === `v${version} modificata`, await badge(p));
});

await step('versione nuova durante una partita: nessun avviso, nessuna interruzione, livello finito', async () => {
  await press(p, 'TOCCA');
  await press(p, 'GIOCA');
  await mark(p);
  asked.length = 0;
  await online(publish({ version: '9.9.1' }));
  await comeBack(p);
  await waiting(p);
  must(!(await texts(p)).includes(NOTICE), 'avviso in partita');
  const run = await playUntil(p, 1);
  must(await same(p) && run.screen === 'playing', 'partita interrotta');
  return `${run.seconds} s, ${run.stars} stelle`;
});
await step('se cambia solo il codice le immagini non si riscaricano', async () => {
  must(asked.some((file) => file.startsWith('/main.js')), 'non ha scaricato il codice nuovo');
  must(!asked.some((file) => file.includes('.webp')), asked.filter((file) => file.includes('.webp')).join());
});
await step('nemmeno in pausa; tornati al menu l\'avviso c\'è', async () => {
  await p.locator('#pause-btn').tap();
  await sleep(300);
  must(!(await texts(p)).includes(NOTICE), 'avviso in pausa');
  await press(p, 'TORNA AL MENU');
  must((await texts(p)).includes(NOTICE), 'manca l\'avviso');
  must(await same(p), 'ricaricato da solo');
});
await step('AGGIORNA: versione nuova, salvataggi intatti, copia vecchia via', async () => {
  await press(p, 'AGGIORNA');
  await reloaded(p);
  must(await badge(p) === 'v9.9.1 modificata', await badge(p));
  must(await saved(p) === before, 'salvataggi cambiati');
  must(await p.evaluate(() => __fg.touch.prefs.lefty && __fg.touch.prefs.large), 'preferenze perse');
  must(await names(p) === '9.9.1', await names(p));
});

await step('tocca AGGIORNA e comincia subito a giocare: la partita resta', async () => {
  await online(publish({ version: '9.9.2' }));
  await comeBack(p);
  await waiting(p);
  await mark(p);
  await press(p, 'TOCCA');
  await p.evaluate(() => { __fg.updateNow(); __fg.confirmCharacterSelection(); });
  await sleep(3800);
  must(await same(p) && await screenOf(p) === 'playing', 'partita interrotta');
  await p.evaluate(() => __fg.setGameScreen('characterSelect'));
  must((await texts(p)).includes(NOTICE), 'l\'avviso non è tornato');
  await press(p, 'AGGIORNA');
  await reloaded(p);
  must(await badge(p) === 'v9.9.2 modificata', await badge(p));
});

await step('un\'altra scheda aggiorna: chi sta giocando continua', async () => {
  await p.evaluate(() => { __fg.setGameScreen('characterSelect'); __fg.confirmCharacterSelection(); });
  await mark(p);
  const other = await page(browser, { context: p.context() });
  await load(other);
  await online(publish({ version: '9.9.3' }));
  await comeBack(other);
  await waiting(other);
  await mark(other);
  await press(other, 'AGGIORNA');
  await reloaded(other);
  await sleep(500);
  must(await same(p), 'ricaricata l\'altra scheda');
  await other.close();
  await p.evaluate(() => __fg.setGameScreen('characterSelect'));
  must((await texts(p)).includes(NOTICE), 'manca l\'avviso nella prima scheda');
});

await step('chi ignora l\'avviso: chiude, riapre, ed è aggiornato anche senza rete', async () => {
  await load(p);
  await online(publish({ version: '9.9.4' }));
  await comeBack(p);
  await waiting(p);
  const context = p.context();
  await p.goto('about:blank');
  await sleep(500);
  await offline();
  const q = await page(browser, { context });
  await load(q);
  must(await badge(q) === 'v9.9.4 modificata', await badge(q));
  must(await saved(q) === before, 'salvataggi cambiati');
  await q.close();
});

await step('con la rete la prima apertura è già quella di oggi, anche se il numero di versione non è cambiato', async () => {
  await online(publish({ version: '9.9.4', edit: (change) => change('project/main.js', (text) => `${text}\nwindow.fix = true;\n`) }));
  await load(p);
  must(await p.evaluate(() => window.fix === true), 'codice vecchio');
  await sleep(1500);
  must(!await p.evaluate(() => __fg.pwa.newer), 'avviso inutile: la pagina è già nuova');
  await offline();
  await p.reload();
  await ready(p);
  must(await p.evaluate(() => window.fix === true), 'la copia è rimasta indietro');
});

await step('pubblicazione a metà: niente si tiene, e la copia buona resta', async () => {
  const half = publish({ version: '9.9.5' });
  fs.copyFileSync(path.join(now, 'main.js'), path.join(half, 'main.js'));
  await online(half);
  await comeBack(p);
  await sleep(2500);
  const kept = await copies(p);
  must(Object.keys(kept).length === 1 && await names(p) === '9.9.4', await names(p));
  must(!await p.evaluate(() => __fg.pwa.newer), 'avviso per una versione rotta');
  await offline();
  await p.reload();
  await ready(p);
  must(await badge(p) === 'v9.9.4 modificata', await badge(p));
});
await step('immagine troncata: niente si tiene', async () => {
  const torn = publish({ version: '9.9.6', edit: (change) => change('project/assets/config.json', (text) => `${text} `) });
  fs.truncateSync(path.join(torn, 'assets/levels/level-1-1.webp'), 1000);
  await online(torn);
  await comeBack(p);
  await sleep(2500);
  must(await names(p) === '9.9.4', await names(p));
});

await step('copia cancellata dal telefono: con la rete si gioca e i salvataggi ci sono', async () => {
  await online(now);
  await p.evaluate(async () => { for (const key of await caches.keys()) await caches.delete(key); });
  await load(p);
  must(await saved(p) === before, 'salvataggi cambiati');
});
await step('e la copia si rifà da sola', async () => {
  const whole = () => p.waitForFunction(async ([v, n]) => { const keys = await caches.keys(); return keys.length === 1 && keys[0].includes(v) && (await (await caches.open(keys[0])).keys()).length === n; }, [version, total], { timeout: 15000 });
  await inCharge(p, version);
  await p.evaluate(async () => { for (const key of await caches.keys()) await caches.delete(key); });
  await p.reload();
  await ready(p);
  await whole();
  await offline();
  await p.reload();
  await ready(p);
  await online(now);
});

await step('spegnimento: durante una partita non si nota, poi non resta niente e i salvataggi sì', async () => {
  await p.evaluate(() => { __fg.setGameScreen('characterSelect'); __fg.confirmCharacterSelection(); });
  await mark(p);
  const off = publish({ version: '9.9.7', edit: (change) => change('project/version.js', (text) => text.replace('OFFLINE = true', 'OFFLINE = false')) });
  await online(off);
  await comeBack(p);
  await p.waitForFunction(async () => !(await caches.keys()).length && !(await navigator.serviceWorker.getRegistrations()).length, null, { timeout: 15000 });
  await sleep(500);
  must(await same(p) && await screenOf(p) === 'playing', 'partita interrotta');
  await load(p);
  must(await badge(p) === 'v9.9.7 modificata', await badge(p));
  await load(p);   // la prima apertura può essere ancora agganciata al worker spento, che non fa più niente
  must(!await p.evaluate(() => navigator.serviceWorker.controller), 'c\'è ancora un service worker');
  must(await saved(p) === before, 'salvataggi cambiati');
});
await step('e si può riaccendere', async () => {
  await online(publish({ version: '9.9.8' }));
  await load(p);
  await installed(p);
  await offline();
  await p.reload();
  await ready(p);
  must(await badge(p) === 'v9.9.8 modificata', await badge(p));
});

await step('service worker e manifest sempre freschi, immagini tenute per un anno', async () => {
  await online(path.join(root, 'dist'));
  const rule = async (file) => (await fetch(url + file)).headers.get('cache-control');
  for (const file of ['sw.js', 'manifest.webmanifest']) must(/no-cache/.test(await rule(file)), `${file}: ${await rule(file)}`);
  for (const file of ['assets/ui/logo.webp', 'fonts/baloo-2.woff2']) must(/immutable/.test(await rule(file)), `${file}: ${await rule(file)}`);
});
await step('nessun errore', async () => { must(!real(p).length, real(p).join(' | ')); });
await finish();
