// Nessun testo sovrapposto, tagliato o coperto: 9 formati per 11 schermate.
import { open, page, sleep } from './lib.mjs';

const { site, browser, close } = await open('dist');
const SIZES = [[360, 640, true], [390, 844, true], [390, 664, true], [430, 932, true], [844, 390, true], [667, 331, true], [820, 1180, true], [1280, 800, false], [1366, 600, false]];
const STATES = {
  titolo: () => {},
  ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`scelta ${i + 1}`, new Function(`if (__fg.game.screen !== 'characterSelect') __fg.setGameScreen('characterSelect'); __fg.game.selectedOptionIndex = ${i};`)])),
  gioco: () => __fg.confirmCharacterSelection(),
  'gioco, barra piena': () => { Object.assign(__fg.game, { enemies: [], combo: 10, comboTimer: 2.5, comboPulse: 0.22, score: 1234, messageTimer: 3, message: 'Riprova con un salto', abilityCooldown: 2 }); },
  pausa: () => __fg.setGameScreen('paused'),
  'game over': () => { __fg.game.gameOverReason = 'timer'; __fg.setGameScreen('gameover'); },
  vittoria: () => __fg.setGameScreen('win')
};

function inspect() {
  const problems = [];
  const texts = __fg.ui.audit.slice();
  const overlap = (a, b) => a.x + 2 < b.x + b.w && b.x + 2 < a.x + a.w && a.y + 4 < b.y + b.h && b.y + 4 < a.y + a.h;
  for (const t of texts) {
    if (!t.fits) problems.push(`non ci sta: ${t.text}`);
    if (t.x < 0 || t.y < 0 || t.x + t.w > 1080 || t.y + t.h > 1440) problems.push(`fuori: ${t.text}`);
  }
  // Pausa, game over e vittoria stanno apposta sopra la barra oscurata: si confrontano tra loro
  const start = texts.findIndex((t) => ['PAUSA', 'CI SEI QUASI!', 'MISSIONE'].includes(t.text));
  const front = texts.slice(Math.max(0, start));
  front.forEach((a, i) => front.slice(i + 1).forEach((b) => { if (overlap(a, b)) problems.push(`sovrapposti: ${a.text} / ${b.text}`); }));
  const stage = document.getElementById('game').getBoundingClientRect();
  const items = [...document.querySelectorAll('.bar-btn, .tc-btn, #tc-lr, #keys, h1')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible');
  for (const e of items) {
    const r = e.getBoundingClientRect();
    const name = e.id || e.className;
    if (r.left < stage.right - 1 && r.right > stage.left + 1 && r.top < stage.bottom - 1 && r.bottom > stage.top + 1) problems.push(`copre il gioco: ${name}`);
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) problems.push(`fuori schermo: ${name}`);
    if (e.scrollWidth > e.clientWidth + 1) problems.push(`tagliato: ${name}`);
  }
  if (stage.top < 0 || stage.left < 0 || stage.right > innerWidth + 1 || stage.bottom > innerHeight + 1) problems.push('il gioco esce dallo schermo');
  return { problems, min: Math.min(...texts.map((t) => t.px)) * stage.width / 1080 };
}

let failed = 0;
for (const [width, height, touch] of SIZES) {
  const p = await page(browser, { width, height, touch, expose: true });
  await p.goto(site.url);
  await p.waitForFunction(() => window.__fg?.game.family.length);
  await p.evaluate(() => { __fg.ui.audit = []; });
  await sleep(200);
  let min = 99;
  for (const [name, enter] of Object.entries(STATES)) {
    await p.evaluate(enter);
    await sleep(350);
    const result = await p.evaluate(inspect);
    min = Math.min(min, result.min);
    failed += result.problems.length;
    if (result.problems.length) console.log(`ERRORE ${width}x${height} ${name}:`, result.problems);
  }
  console.log(`${width}x${height}: testo minimo ${min.toFixed(1)} px`);
  await p.context().close();
}
await close();
console.log(`${SIZES.length * Object.keys(STATES).length} combinazioni, ${failed} problemi`);
process.exit(failed ? 1 : 0);
