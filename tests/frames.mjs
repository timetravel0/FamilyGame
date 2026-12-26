// Quanto costa un fotogramma: stesse scene, stessi comandi, una o più cartelle a confronto.
//   node tests/frames.mjs dist [altra cartella...]
// "lavoro" è il tempo del gioco più il disegno vero (si legge un pixel per obbligare il browser a finire).
// Vale solo come confronto fra due versioni sullo stesso computer: un iPhone è un'altra cosa.
import path from 'node:path';
import { chromium } from 'playwright-core';
import { launchOptions, page, root, sleep } from './lib.mjs';
import { serve } from '../tools/serve.mjs';

const at = (list, k) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * k))];
const SCENES = {
  'corsa con salti e stelle': async (p) => {
    await p.evaluate(() => { __fg.controls.right = __fg.controls.run = true; });
    for (let i = 0; i < 9; i++) { await p.evaluate(() => __fg.setControlState('jump', true)); await sleep(250); await p.evaluate(() => __fg.setControlState('jump', false)); await sleep(350); }
  },
  'tutto insieme': async (p) => {
    for (let i = 0; i < 8; i++) {
      await p.evaluate(() => {
        const { game: g } = __fg;
        const h = g.family[0];
        g.abilityCooldown = 0;
        g.collectibles.filter((c) => c.section === g.currentSection).slice(0, 2).forEach((c) => Object.assign(c, { taken: false, x: h.x, y: h.y - 130 }));
        const e = g.enemies.find((one) => one.section === g.currentSection);
        if (e) { Object.assign(e, { defeated: false, x: h.x, y: h.y, stunTimer: 3 }); h.y -= 330; h.vy = 300; h.grounded = false; }
        __fg.setControlState('ability', true);
      });
      await sleep(500);
    }
  }
};

for (const folder of process.argv.slice(2).length ? process.argv.slice(2) : ['dist']) {
  const site = await serve(path.resolve(root, folder), 0, { live: true });
  const browser = await chromium.launch(launchOptions());
  for (const [width, height] of [[390, 844], [844, 390]]) {
    for (const [name, play] of Object.entries(SCENES)) {
      const p = await page(browser, { width, height, expose: true });
      await p.addInitScript(() => {
        const real = window.requestAnimationFrame.bind(window);
        window.__work = []; window.__gap = [];
        let before = 0;
        window.requestAnimationFrame = (step) => real((t) => {
          const start = performance.now();
          step(t);
          document.getElementById('game').getContext('2d').getImageData(0, 0, 1, 1);
          window.__work.push(performance.now() - start);
          if (before) window.__gap.push(t - before);
          before = t;
        });
      });
      await p.goto(site.url);
      await p.waitForFunction(() => window.__fg?.game.family.length);
      await p.evaluate(() => { __fg.setGameScreen('characterSelect'); __fg.confirmCharacterSelection(); });
      await sleep(600);
      await p.evaluate(() => { window.__work.length = 0; window.__gap.length = 0; });
      await play(p);
      const { work, gap } = await p.evaluate(() => ({ work: window.__work, gap: window.__gap }));
      console.log(`${folder} ${width}x${height}, ${name}: lavoro mediano ${at(work, 0.5).toFixed(1)} ms, 95% ${at(work, 0.95).toFixed(1)}; intervallo mediano ${at(gap, 0.5).toFixed(1)}, 95% ${at(gap, 0.95).toFixed(1)} ms (${work.length} fotogrammi)`);
      if (p.problems.length) console.log(p.problems);
      await p.context().close();
    }
  }
  await browser.close();
  await site.close();
}
