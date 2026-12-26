// Effetti: i conti del lettore (tempo, perno, specchio), i fogli, e ogni evento del gioco col suo effetto.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { boxOf, createFx, frameAt, lengthOf } from '../project/fx.js';
import { open, page, root, sleep } from './lib.mjs';

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'ERRORE'} ${name}${detail ? ` (${detail})` : ''}`); };
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

// Tempo
const f = (duration, more = {}) => ({ x: 0, y: 0, w: 20, h: 10, ox: 30, oy: 40, duration, ...more });
const [a, b, c] = [f(100), f(50), f(100)];
const one = { loop: false, cell: 100, pivot: { x: 50, y: 50 }, frames: [a, b, c] };
check('durata di un giro', lengthOf(one) === 0.25);
check('prima di cominciare non si vede', frameAt(one, -0.01) === null);
check('ogni fotogramma per la sua durata', frameAt(one, 0) === a && frameAt(one, 0.099) === a && frameAt(one, 0.101) === b && frameAt(one, 0.151) === c);
check('finito, sparisce', frameAt(one, 0.251) === null);
check('a ciclo riparte', frameAt(one, 0.26, true) === a && frameAt(one, 0.37, true) === b);

// Perno, misura, specchio
const box = boxOf(one, a, 500, 300, 200);
check('perno e scala', box.x === 460 && box.y === 280 && box.w === 40 && box.h === 20, JSON.stringify(box));
const back = boxOf(one, a, 500, 300, 200, true);
check('specchiato gira attorno al perno', back.x === 500 && back.x - 500 === 500 - (box.x + box.w) && back.y === box.y);

// Partenza, attesa, fine, arresto
const fx = createFx();
fx.use({ effects: { one }, image: null });
fx.play('one', { size: 1, delay: 0.1 });
const kept = fx.play('one', { size: 1, loop: true });
fx.update(0.2);
check('attesa rispettata', fx.live.length === 2 && Math.abs(fx.live[0].time - 0.1) < 1e-9);
fx.update(0.3);
check('chi finisce esce, chi è a ciclo resta', fx.live.length === 1 && fx.live[0] === kept);
fx.stop(kept);
check('si ferma a comando', fx.live.length === 0);
check('un nome sbagliato non rompe la partita', fx.play('boh', { size: 1 }) === null);

// Fogli e provenienza
const { effects } = JSON.parse(read('project/assets/fx/fx.json'));
const recipes = JSON.parse(read('tools/fx/recipes.json'));
const sheet = await sharp(path.join(root, 'project/assets/fx/fx.webp')).metadata();
check('ogni effetto ha la sua ricetta', Object.keys(effects).join() === Object.keys(recipes).join(), `${Object.keys(effects).length} effetti`);
check('ritagli dentro il foglio', Object.values(effects).every((e) => e.frames.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= sheet.width && r.y + r.h <= sheet.height)), `${sheet.width}x${sheet.height}`);
const references = read('docs/references.md');
check('provenienza scritta per ognuno', Object.entries(recipes).every(([name, r]) => references.split('\n').some((row) => row.startsWith(`| \`${name}\` | ${r.preset} |`))));
check('ogni foglio in art/fx viene dalla sua ricetta', fs.readdirSync(path.join(root, 'art/fx')).filter((d) => recipes[d]).length === fs.readdirSync(path.join(root, 'art/fx'), { withFileTypes: true }).filter((d) => d.isDirectory()).length
  && Object.entries(recipes).every(([name, r]) => { const { settings } = JSON.parse(read(`art/fx/${name}/atlas.json`)); return Object.entries(r.settings).every(([k, v]) => JSON.stringify(settings[k]) === JSON.stringify(v)); }));
check('nessun caso negli effetti', !/Math\.random\(/.test(read('project/fx.js')));

// Nel gioco vero, col tempo fermo: ogni evento accende il suo effetto
const { site, browser, close } = await open('dist');
async function events(calm) {
  const p = await page(browser, { expose: true });
  if (calm) await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(site.url);
  await p.waitForFunction(() => window.__fg?.game.family.length);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await sleep(100);
  const seen = await p.evaluate(() => {
    const { game: g, fx, hudFx, updateGame, setControlState: key } = __fg;
    const step = (n = 1) => { for (let i = 0; i < n; i++) updateGame(1 / 60); };
    const start = (hero) => { __fg.setGameScreen('characterSelect'); g.selectedOptionIndex = hero; __fg.confirmCharacterSelection(); __fg.place(1500, 0); g.enemies.forEach((e) => { e.defeated = true; }); step(); };
    const on = (list) => [...new Set(list.live.map((o) => o.name))].join(' ');
    const out = {};
    start(0); key('jump', true); step(2); out.salto = on(fx);
    step(8); key('jump', false); for (let i = 0; i < 200 && !g.family[0].grounded; i++) { fx.clear(); step(); } out.atterra = on(fx);
    start(0); Object.assign(g.collectibles[0], { section: 0, x: g.family[0].x, y: g.family[0].y - 130 }); step(); out.stella = `${on(fx)} + ${on(hudFx)}`;
    start(0); __fg.controls.right = __fg.controls.run = true; for (let i = 0; i < 90 && !fx.live.length; i++) step(); out.corsa = on(fx); __fg.controls.right = __fg.controls.run = false;
    start(0); let h = g.family[0]; let e = g.enemies.find((o) => o.section === 0); Object.assign(e, { defeated: false, x: h.x, y: h.y, stunTimer: 3 }); h.y -= 330; h.vy = 300; h.grounded = false; for (let i = 0; i < 40 && !e.defeated; i++) step(); out.ko = on(fx);
    start(0); h = g.family[0]; e = g.enemies.find((o) => o.section === 0); Object.assign(e, { defeated: false, x: h.x + 40, y: h.y, attackTimer: 0.05, damageDealt: false }); step(4); out.colpito = `${on(fx)} + ${on(hudFx)}`;
    start(0); let gap = 300; while (__fg.surf(gap, 1) !== null) gap += 20; __fg.place(gap + 60, 1); h = g.family[0]; Object.assign(h, { y: 1e5, airX: h.x, grounded: false }); step(); out.caduta = `${on(fx)} + ${on(hudFx)}`;
    start(0); key('ability', true); out.papa = on(fx);
    start(1); key('jump', true); step(12); fx.clear(); key('jump', false); key('jump', true); out.mamma = on(fx);
    start(2); key('jump', true); for (let i = 0; i < 90 && !(g.family[0].vy > 100); i++) step(); fx.update(1); step(); out.bimbo = on(fx); key('jump', false); step(2); out.bimboFine = on(fx);
    start(3); key('ability', true); out.teen = on(fx);
    start(0); __fg.place(1e6, 0); step(); out.area = on(fx);
    start(0); __fg.place(1e6, 2); step(); out.livello = `${on(fx)} + ${hudFx.live.filter((o) => o.name === 'festa').length}`;
    start(0); __fg.loadLevel(1); __fg.place(1e6, 3); step(); out.vittoria = hudFx.live.filter((o) => o.name === 'festa').length;
    return out;
  });
  check(`nessun errore${calm ? ' (movimento ridotto)' : ''}`, !p.problems.length, p.problems.join(' | '));
  await p.context().close();
  return seen;
}
const full = { salto: 'atterra', atterra: 'atterra', stella: 'stella + stella', corsa: 'scia', ko: 'nuvola', colpito: 'colpito + cuore', caduta: 'lanterna + cuore', papa: 'papa', mamma: 'mamma', bimbo: 'bimbo', bimboFine: '', teen: 'teen', area: 'lanterna', livello: 'lanterna + 6', vittoria: 12 };
const got = await events(false);
for (const [name, want] of Object.entries(full)) check(`evento ${name}`, got[name] === want, `${got[name]}`);
const less = await events(true);
check('movimento ridotto: niente scia, una sola festa', !less.corsa.includes('scia') && less.livello === 'lanterna + 1' && less.vittoria === 1 && less.stella === 'stella + stella', JSON.stringify([less.corsa, less.livello, less.vittoria, less.stella]));
await close();
console.log(failed ? `\n${failed} controlli falliti` : '\nEffetti a posto');
process.exit(failed ? 1 : 0);
