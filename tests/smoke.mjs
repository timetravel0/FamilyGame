// Avvia il sito pubblicabile (dist/), arriva a giocare e fallisce al primo errore in console.
//   npm test
import fs from 'node:fs';
import path from 'node:path';
import { open, page, root, sleep } from './lib.mjs';

const { site, browser, close } = await open('dist');
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'ERRORE'} ${name}${detail ? ` (${detail})` : ''}`); };
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;

// Telefono, col tocco, sul codice non modificato
const phone = await page(browser);
let bytes = 0;
phone.on('requestfinished', async (r) => { const s = await r.sizes().catch(() => null); bytes += s ? s.responseBodySize : 0; });
await phone.goto(site.url);
const screen = (p) => p.evaluate(() => document.body.dataset.screen);
const pixels = (p) => p.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1440 }).getContext('2d', { willReadFrequently: true }); c.drawImage(document.getElementById('game'), 0, 0); const d = c.getImageData(0, 200, 1080, 900).data; const s = new Set(); for (let i = 0; i < d.length; i += 4004) s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return s.size; });
const tap = async (x, y) => { const box = await phone.locator('#game').boundingBox(); const h = await phone.evaluate(() => document.getElementById('game').height); await phone.touchscreen.tap(box.x + box.width * x / 1080, box.y + box.height * y / h); await sleep(250); };
await phone.waitForSelector('#loading', { state: 'detached', timeout: 15000 });
const before = bytes;
check('il titolo si apre', await screen(phone) === 'titleScreen');
check('il titolo è dipinto', await pixels(phone) > 40, `${await pixels(phone)} colori`);
await sleep(1500);
check('tutto il gioco sotto i 3,5 MB', bytes < 3.5e6, `${(bytes / 1e6).toFixed(2)} MB`);
check('si parte con le immagini già caricate', bytes === before, `${bytes - before} byte dopo il titolo`);
await tap(540, 1280);
check('si sceglie il personaggio', await screen(phone) === 'characterSelect');
await tap(540, 1255);
check('si gioca', await screen(phone) === 'playing');
await sleep(800);
check('il livello è dipinto', await pixels(phone) > 40, `${await pixels(phone)} colori`);
await phone.locator('#pause-btn').tap();
await sleep(400);
check('la pausa funziona', await screen(phone) === 'paused');
check('nessun errore (gioco, tocco)', !phone.problems.length, phone.problems.join(' | '));

// Rete che cade durante il caricamento: si spiega, si riprova, e ciò che c'era già non si riscarica
const lost = await page(browser);
let broken = true;
const asked = [];
await lost.route('**/assets/levels/*', (route) => { asked.push(route.request().url()); return broken && /sky-2-3/.test(route.request().url()) ? route.abort() : route.continue(); });
await lost.goto(site.url);
await lost.waitForSelector('#load-again:visible', { timeout: 15000 });
check('se manca un\'immagine non si parte', await lost.locator('#loading').isVisible());
broken = false;
asked.length = 0;
await lost.locator('#load-again').tap();
await lost.waitForSelector('#loading', { state: 'detached', timeout: 15000 });
check('Riprova riprende da dove era', asked.length === 1, `${asked.length} file richiesti`);
await lost.context().close();

// Computer, con la tastiera: livello 1 fino al 2, versione nel badge
const desk = await page(browser, { width: 1280, height: 800, touch: false, expose: true });
await desk.goto(site.url);
await desk.waitForFunction(() => window.__fg?.game.family.length);
await desk.evaluate(() => { __fg.ui.audit = []; });
await sleep(200);
const badge = await desk.evaluate(() => __fg.ui.audit.map((t) => t.text).find((t) => /^v\d/.test(t)));
check('badge uguale a package.json', badge === `v${version}`, badge);
await desk.keyboard.press('Enter');
await sleep(150);
await desk.keyboard.press('Enter');
await desk.keyboard.down('ArrowRight');
await sleep(1500);
check('le frecce muovono', await desk.evaluate(() => __fg.game.family[0].x) > 600);
await desk.evaluate(() => __fg.place(1e6, __fg.areas - 1));
await sleep(2500);
check('si entra nel livello 2', await desk.evaluate(() => __fg.game.currentLevelIndex) === 1);
check('il livello 2 è dipinto', await pixels(desk) > 40);
await desk.keyboard.up('ArrowRight');
check('nessun errore (gioco, tastiera)', !desk.problems.length, desk.problems.join(' | '));

const editor = await page(browser);
await editor.goto(`${site.url}terrain-editor`);
await editor.waitForSelector('#sections canvas', { timeout: 10000 });
await sleep(500);
check('l\'editor dichiara dove salva', (await editor.locator('#mode-badge').textContent()) === 'Solo questo dispositivo');
check('nessun errore (editor)', !editor.problems.length, editor.problems.join(' | '));

await close();
console.log(failed ? `\n${failed} controlli falliti` : `\nTutto a posto: v${version}`);
process.exit(failed ? 1 : 0);
