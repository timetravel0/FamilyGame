// Partita vera col tocco, dal titolo alla vittoria, nei due versi e con ogni eroe: quali effetti si sono visti?
//   node tests/played.mjs [cartella]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { launchOptions, page, root, sleep } from './lib.mjs';
import { playUntil } from './player.mjs';
import { serve } from '../tools/serve.mjs';

const site = await serve(path.resolve(root, process.argv[2] || 'dist'), 0, { live: true });
const browser = await chromium.launch(launchOptions());
const all = new Set();
let failed = 0;
for (const [way, width, height] of [['verticale', 390, 844], ['orizzontale', 844, 390]]) {
  // I cinque eroi prudenti, poi chi finisce contro i nemici, chi ci salta in testa e chi corre
  for (const [hero, style] of [[0], [1], [2], [3], [4], [0, { near: 0 }], [0, { near: 750 }], [0, { run: true, near: 1000 }]]) {
    const p = await page(browser, { width, height, expose: true });
    await p.goto(site.url);
    await p.waitForFunction(() => window.__fg?.game.family.length);
    await p.evaluate((i) => {
      __fg.setGameScreen('characterSelect'); __fg.game.selectedOptionIndex = i; __fg.confirmCharacterSelection();
      window.__seen = {};
      const look = () => { for (const one of [...__fg.fx.live, ...__fg.hudFx.live]) if (one.time > 0) __seen[one.name] = 1; requestAnimationFrame(look); };
      look();
      // Ogni tanto preme l'abilità, come farebbe un bambino
      setInterval(() => { __fg.setControlState('ability', true); setTimeout(() => __fg.setControlState('ability', false), 350); }, 1700);
    }, hero);
    try {
      const end = await playUntil(p, 9, 150, style);
      await sleep(1500);
      const seen = Object.keys(await p.evaluate(() => __seen));
      seen.forEach((name) => all.add(name));
      console.log(`${end.screen === 'win' && !p.problems.length ? 'ok  ' : 'ERRORE'} ${way}, eroe ${hero + 1}${style ? ` ${JSON.stringify(style)}` : ''}: ${end.screen} in ${end.seconds} s, ${end.stars} stelle, ${end.retries} riprove; visti: ${seen.join(' ')} ${p.problems.join(' | ')}`);
      if (end.screen !== 'win' || p.problems.length) failed++;
    } catch (error) { failed++; console.log(`ERRORE ${way}, eroe ${hero + 1}: ${error.message}`); }
    await p.context().close();
  }
}
await browser.close();
await site.close();
const missing = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'project/assets/fx/fx.json'), 'utf8')).effects).filter((name) => !all.has(name));
console.log(`Effetti visti in partita: ${[...all].sort().join(' ')} (${all.size}); mai visti: ${missing.join(' ') || 'nessuno'}`);
if (missing.length) failed++;
process.exit(failed ? 1 : 0);
