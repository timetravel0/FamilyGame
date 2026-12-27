// Partite via touch dall'avvio. L'osservatore registra gli incontri senza spostare nessuno.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { open, page, sleep } from './lib.mjs';
import { playUntil, press } from './player.mjs';

const out = process.argv[2] || 'screens';
fs.mkdirSync(out, { recursive: true });
const { site, browser, close } = await open('dist');
try {
  for (const [way, width, height] of [['verticale', 390, 844], ['orizzontale', 844, 390]]) {
    const p = await page(browser, { width, height, expose: true });
    const photo = name => p.screenshot({ path: `${out}/${way}-${name}.png` });
    await p.goto(site.url);
    await p.waitForFunction(() => window.__fg?.game.family.length);
    await p.waitForSelector('#loading', { state: 'detached' });
    await p.evaluate(() => { __fg.ui.audit = []; });
    await sleep(350);
    const badge = await p.evaluate(() => __fg.ui.audit.find(t => /^v\d/.test(t.text))?.text);
    assert.equal(badge, 'v' + JSON.parse(fs.readFileSync('package.json')).version);
    await photo('titolo');
    await press(p, 'TOCCA');
    await photo('schede');
    await press(p, 'GIOCA');
    await p.evaluate(() => {
      const { game, setControlState } = __fg;
      const seen = window.encounters = {};
      let pushed = false;
      function look() {
        for (const e of game.enemies) {
          if (e.section !== game.currentSection || Math.abs(e.x - game.family[0].x) > 700) continue;
          const states = seen[e.type] ||= {};
          const phase = e.defeated ? 'stomp' : e.stunTimer > 0 ? 'stordito'
            : e.action === 'attack' ? (e.attackTimer > e.attackImpactAt ? 'carica' : 'impatto')
            : Math.abs(e.vx) > 30 ? 'passo' : 'fermo';
          states[phase] = true;
          if (!pushed && game.currentLevelIndex === 1 && phase === 'carica') {
            pushed = true;
            setControlState('ability', true);
            setTimeout(() => setControlState('ability', false), 100);
          }
        }
        requestAnimationFrame(look);
      }
      look();
    });
    const result = await playUntil(p, 9, 180, { near: 0 });
    await sleep(800);
    await photo('vittoria');
    const seen = await p.evaluate(() => encounters);
    console.log(way, badge, JSON.stringify(result), JSON.stringify(seen), p.problems);
    assert.equal(result.screen, 'win');
    assert.equal(Object.keys(seen).length, 3);
    assert.deepEqual(p.problems, []);
    await p.context().close();
  }
} finally {
  await close();
}
