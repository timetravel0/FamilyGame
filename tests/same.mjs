// Due versioni giocano allo stesso modo? Stessi comandi e stesso caso, tutti gli eroi, abilità comprese:
// a ogni passo posizione, velocità, vite, stelle, punti, tempo e nemici devono essere identici.
//   node tests/same.mjs <cartella> <altra cartella>
import path from 'node:path';
import { chromium } from 'playwright-core';
import { launchOptions, page, root, sleep } from './lib.mjs';
import { serve } from '../tools/serve.mjs';

const browser = await chromium.launch(launchOptions());
const results = [];
for (const folder of process.argv.slice(2, 4)) {
  const site = await serve(path.resolve(root, folder), 0, { live: true });
  const p = await page(browser, { expose: true });
  await p.goto(site.url);
  await p.waitForFunction(() => window.__fg?.game.family.length);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await sleep(100);
  results.push(await p.evaluate(() => {
    const F = window.__fg;
    const g = F.game;
    const out = [];
    for (let hero = 0; hero < 5; hero++) for (let seed = 1; seed <= 12; seed++) {
      let s = seed * 7919 + hero * 104729;
      const random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
      Math.random = random;
      F.setGameScreen('characterSelect');
      g.selectedOptionIndex = hero;
      F.confirmCharacterSelection();
      if (seed % 2 === 0) F.loadLevel(1);
      let hash = 7;
      let steps = 0;
      let dice = seed * 31 + hero;
      const roll = () => { dice = (dice * 48271) % 2147483647; return dice / 2147483647; };
      const mix = (v) => { hash = (Math.imul(hash, 31) + Math.round(v * 1000)) | 0; };
      let retries = 0;
      while (steps < 60 * 90 && g.screen !== 'win' && retries < 6) {
        if (g.screen === 'gameover') { F.retry(); retries++; }
        F.controls.right = roll() < 0.93; F.controls.left = !F.controls.right && roll() < 0.5; F.controls.run = seed % 3 === 0;
        if (roll() < 0.05) F.setControlState('jump', !F.controls.jump);
        if (roll() < 0.03) F.setControlState('ability', !F.controls.ability);
        F.updateGame(1 / 60);
        steps++;
        const h = g.family[0];
        [h.x, h.y, h.vx, h.vy, g.lives, g.gemsCollected, g.score, g.timer, g.currentLevelIndex, g.currentSection, g.abilityCooldown].forEach(mix);
        g.enemies.forEach((e) => { mix(e.x); mix(e.defeated ? 1 : 0); mix(e.stunTimer); });
      }
      out.push(`${hero}/${seed}: ${steps} passi, livello ${g.currentLevelIndex + 1}, ${g.screen}, ${g.gemsCollected} stelle, ${g.score} punti, ${hash}`);
    }
    return out;
  }));
  if (p.problems.length) console.log(p.problems);
  await p.context().close();
  await site.close();
}
await browser.close();
const [a, b] = results;
const different = a.filter((row, i) => row !== b[i]);
const total = a.reduce((sum, row) => sum + Number(row.split(' ')[1]), 0);
different.slice(0, 5).forEach((row) => console.log(`ERRORE ${row}\n   poi: ${b[a.indexOf(row)]}`));
console.log(`${a.length} partite, ${total} passi, ${a.filter((r) => r.includes('win')).length} vittorie: ${different.length ? `${different.length} diverse` : 'identiche passo per passo'}`);
process.exit(different.length ? 1 : 0);
