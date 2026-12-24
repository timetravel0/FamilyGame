// Difficoltà misurata: giocatori ingenui sul codice vero, 60 passi al secondo, 100 partite l'uno.
// Nessuno usa l'abilità né torna indietro.   npm run test:all
import { open, page, sleep } from './lib.mjs';

const { site, browser, close } = await open('dist');
const p = await page(browser, { expose: true });
await p.goto(site.url);
await p.waitForFunction(() => window.__fg?.game.family.length);
await sleep(1500);
await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
await sleep(100);

function simulate({ bot, level, games }) {
  const F = window.__fg;
  const g = F.game;
  const step = 1 / 60;
  const runs = [];
  for (let seed = 1; seed <= games; seed++) {
    let s = seed * 7919 + 13;
    const random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
    Math.random = random;
    F.setGameScreen('characterSelect');
    g.selectedOptionIndex = 0;
    F.confirmCharacterSelection();
    if (level) { F.place(1e6, F.areas - 1); F.updateGame(step); }
    let t = 0, hold = 0, wait = 0, plan = -1, seen = false, skip = false;
    const press = (seconds) => { if (!F.controls.jump) { F.setControlState('jump', true); hold = seconds; } };
    while (t < 240 && g.screen === 'playing' && g.currentLevelIndex === level) {
      t += step;
      const hero = g.family[0];
      F.controls.right = true;
      F.controls.run = bot === 'corre';
      if (hold > 0 && (hold -= step) <= 0) F.setControlState('jump', false);
      if (bot === 'cieco') {
        if ((wait -= step) <= 0) { press(0.1 + random() * 0.25); wait = 0.5 + random() * 0.7; }
      } else if (bot !== 'mai salto') {
        // Vede il pericolo da vicino e reagisce in ritardo; il distratto ne ignora uno su tre
        const slow = bot === 'distratto';
        let danger = g.enemies.some((e) => !e.defeated && e.section === g.currentSection && e.x > hero.x && e.x - hero.x < Math.max(260, hero.vx * 0.45));
        for (let d = 20; d < Math.max(120, hero.vx * 0.28); d += 20) if (F.surf(hero.x + d, g.currentSection) === null) danger = true;
        const star = g.collectibles.some((c) => !c.taken && c.section === g.currentSection && c.y < (F.surf(c.x, c.section) ?? 1098) - 228 && c.x > hero.x && c.x - hero.x < hero.vx * 0.42);
        if (!danger && star && hero.grounded && plan < 0 && random() < 0.2) press(0.2 + random() * 0.15);
        if (danger && !seen) { seen = true; skip = slow && random() < 0.35; }
        if (!danger) seen = false;
        if (danger && !skip && plan < 0 && hero.grounded) plan = (slow ? 0.12 : 0.05) + random() * (slow ? 0.4 : 0.3);
        if (plan >= 0 && (plan -= step) < 0) { press(0.12 + random() * 0.25); plan = -1; }
        if (random() < step * 0.25) press(0.15);
      }
      F.updateGame(step);
    }
    runs.push({ done: g.currentLevelIndex > level || g.screen === 'win', t, stars: g.gemsCollected, lives: g.lives });
  }
  const mean = (key) => runs.reduce((a, r) => a + r[key], 0) / games;
  return { finisce: Math.round(100 * runs.filter((r) => r.done).length / games), secondi: +mean('t').toFixed(1), stelle: +mean('stars').toFixed(1) };
}

// Soglie: il bambino ce la fa, chi non salta no, e nessuno prende tutto per caso
const EXPECT = { bambino: [90, 100], distratto: [70, 100], cieco: [90, 100], corre: [90, 100], 'mai salto': [0, 0] };
let failed = 0;
for (const [bot, [min, max]] of Object.entries(EXPECT)) {
  const r = await p.evaluate(simulate, { bot, level: 0, games: 100 });
  const ok = r.finisce >= min && r.finisce <= max && r.stelle < 9;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'ERRORE'} livello 1, ${bot}: finisce ${r.finisce}% in ${r.secondi} s, ${r.stelle} stelle su 10 (atteso ${min}-${max}%)`);
}
await close();
process.exit(failed ? 1 : 0);
