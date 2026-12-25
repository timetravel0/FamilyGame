// Nessun testo sovrapposto, tagliato o coperto: 13 formati per 13 schermate.
import { open, page, sleep } from './lib.mjs';

const { site, browser, close } = await open('dist');
const SIZES = [[568, 320, true], [740, 360, true], [932, 430, true], [1180, 820, true], [360, 640, true], [390, 844, true], [390, 664, true], [430, 932, true], [844, 390, true], [667, 331, true], [820, 1180, true], [1280, 800, false], [1366, 600, false]];
const STATES = {
  titolo: () => {},
  'invito a parole': () => { __fg.pwa.invite = 'ios'; },
  'invito col pulsante': () => { __fg.pwa.invite = 'button'; },
  'versione nuova, titolo': () => { __fg.pwa.newer = true; },
  'versione nuova, scelta': () => { __fg.setGameScreen('characterSelect'); },
  'versione nuova, partita': () => { __fg.confirmCharacterSelection(); },
  'niente avviso': () => { __fg.pwa.newer = false; __fg.setGameScreen('characterSelect'); },
  ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`scelta ${i + 1}`, new Function(`if (__fg.game.screen !== 'characterSelect') __fg.setGameScreen('characterSelect'); __fg.game.selectedOptionIndex = ${i};`)])),
  gioco: () => { __fg.game.selectedOptionIndex = 4; __fg.confirmCharacterSelection(); },
  'comandi grandi': () => { __fg.touch.toggle('large'); },
  'per mancini': () => { __fg.touch.toggle('lefty'); },
  'gioco, barra piena': () => { Object.assign(__fg.game, { enemies: [], combo: 10, comboTimer: 2.5, comboPulse: 0.22, score: 1234, messageTimer: 3, message: 'Riprova con un salto', abilityCooldown: 2 }); },
  pausa: () => { __fg.touch.toggle('large'); __fg.touch.toggle('lefty'); __fg.setGameScreen('paused'); },
  'game over': () => { __fg.game.gameOverReason = 'timer'; __fg.setGameScreen('gameover'); },
  vittoria: () => __fg.setGameScreen('win')
};

function inspect() {
  const problems = [];
  const texts = __fg.ui.audit.slice();
  const overlap = (a, b) => a.x + 2 < b.x + b.w && b.x + 2 < a.x + a.w && a.y + 4 < b.y + b.h && b.y + 4 < a.y + a.h;
  for (const t of texts) {
    if (!t.fits) problems.push(`non ci sta: ${t.text}`);
    if (t.x < 0 || t.y < 0 || t.x + t.w > document.getElementById('game').width || t.y + t.h > document.getElementById('game').height) problems.push(`fuori: ${t.text}`);
  }
  // Pausa, game over e vittoria stanno apposta sopra la barra oscurata: si confrontano tra loro
  const start = texts.findIndex((t) => ['PAUSA', 'CI SEI QUASI!', 'MISSIONE'].includes(t.text));
  const front = texts.slice(Math.max(0, start));
  front.forEach((a, i) => front.slice(i + 1).forEach((b) => { if (overlap(a, b)) problems.push(`sovrapposti: ${a.text} / ${b.text}`); }));
  const canvas = document.getElementById('game');
  const stage = canvas.getBoundingClientRect();
  const k = stage.width / canvas.width;
  const wide = document.body.classList.contains('wide');
  const visible = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity > 0;
  const items = [...document.querySelectorAll('.bar-btn, #bar h1, #stick, .round')].filter(visible).map((e) => ({ name: e.id || e.tagName, e, r: e.getBoundingClientRect() }));
  const hit = (a, b, slack = 1) => a.left + slack < b.right && b.left + slack < a.right && a.top + slack < b.bottom && b.top + slack < a.bottom;
  const words = front.map((t) => ({ name: t.text, r: { left: stage.left + t.x * k, right: stage.left + (t.x + t.w) * k, top: stage.top + t.y * k, bottom: stage.top + (t.y + t.h) * k } }));
  items.forEach(({ name, e, r }, i) => {
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) problems.push(`fuori schermo: ${name}`);
    if (e.scrollWidth > e.clientWidth + 1) problems.push(`tagliato: ${name}`);
    if (e.matches('.round, #pause-btn') && Math.min(r.width, r.height) < 44) problems.push(`troppo piccolo: ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
    // In verticale niente copre il gioco; a tutto schermo i comandi ci stanno sopra, ma mai su una scritta
    if (!wide && hit(r, stage)) problems.push(`copre il gioco: ${name}`);
    words.filter((w) => hit(r, w.r, 3)).forEach((w) => problems.push(`${name} copre ${w.name}`));
    items.slice(i + 1).filter((o) => hit(r, o.r)).forEach((o) => problems.push(`si toccano: ${name} e ${o.name}`));
  });
  if (stage.top < 0 || stage.left < 0 || stage.right > innerWidth + 1 || stage.bottom > innerHeight + 1) problems.push('il gioco esce dallo schermo');
  return { problems, min: Math.min(...texts.map((t) => t.px)) * k };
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
