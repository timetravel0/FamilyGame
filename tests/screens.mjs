// Fotografa le 7 aree negli stessi punti del disegno, per confrontare due versioni a occhio.
//   node tests/screens.mjs [cartella del sito] [cartella di uscita] [telefono|computer] [punti|tutto|bordi]
// "punti": due inquadrature per area. "tutto": una ogni 128 pixel del disegno, per controllare i piedi.
// "bordi": gradini, ponte, cambi di quota e orli della buca.
import fs from 'node:fs';
import path from 'node:path';
import { open, page, sleep } from './lib.mjs';

const [folder = 'dist', out = 'screens', device = 'telefono', mode = 'punti'] = process.argv.slice(2);
export const POINTS = [[[250, 900], [430, 1180], [300, 1250]], [[300, 1000], [330, 1150], [330, 1050], [300, 1100]]];
const EDGES = [[[815, 895, 1090, 1258], [586, 1008, 1126, 1268, 1357], [615]], [[1064, 1337], [910, 1053], [455, 912, 970], [1190]]];

const { site, browser, close } = await open(folder);
const phone = device === 'telefono';
const p = await page(browser, { width: phone ? 390 : 1280, height: phone ? 844 : 800, touch: phone, expose: true });
await p.goto(site.url);
await p.waitForFunction(() => window.__fg?.game.family.length);
await p.evaluate(() => { __fg.setGameScreen('characterSelect'); __fg.confirmCharacterSelection(); });
fs.mkdirSync(out, { recursive: true });
for (const [level, areas] of POINTS.entries()) {
  await p.evaluate((l) => __fg.loadLevel(l), level);
  await p.waitForFunction(() => __fg.ready(), null, { timeout: 20000 });
  for (const [area, points] of areas.entries()) {
    const list = mode === 'tutto' ? Array.from({ length: 12 }, (_, i) => 64 + i * 128) : mode === 'bordi' ? EDGES[level][area] : points;
    for (const [i, sx] of list.entries()) {
      await p.evaluate(([a, x]) => {
        const g = __fg.game;
        __fg.place(x * __fg.scaleOf(a), a);
        Object.assign(g, { transition: null, messageTimer: 0, enemyHitCooldown: 0, particles: [], timer: 200, lives: 5 });
        g.enemies.forEach((e) => { if (Math.abs(e.x - g.family[0].x) < 500) e.defeated = true; });
      }, [area, sx]);
      await sleep(150);
      const file = path.join(out, `${level + 1}-${area + 1}-${mode !== 'punti' ? String(sx).padStart(4, '0') : i + 1}.png`);
      await (mode !== 'punti' ? p.locator('#game') : p).screenshot({ path: file });
    }
  }
}
await close();
if (p.problems.length) { console.error(p.problems.join('\n')); process.exit(1); }
console.log(`Immagini in ${out}`);
