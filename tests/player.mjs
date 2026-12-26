// Un giocatore col pollice: tocchi veri (stick e salto) sul gioco vero, a velocità normale.
// Legge lo stato da window.__fg, quindi serve una pagina o un sito con la finestra di prova (vedi lib.mjs).
import { sleep } from './lib.mjs';

export async function tapGame(page, x, y) {
  const box = await page.locator('#game').boundingBox();
  const size = await page.evaluate(() => { const c = document.getElementById('game'); return { w: c.width, h: c.height }; });
  await page.touchscreen.tap(box.x + box.width * x / size.w, box.y + box.height * y / size.h);
  await sleep(250);
}

// Preme il pulsante del canvas che contiene il testo, dove si trova davvero.
export async function press(page, label) {
  const spot = await page.evaluate(async (wanted) => {
    __fg.ui.audit = [];
    await new Promise((r) => setTimeout(r, 200));
    const t = __fg.ui.audit.find((one) => one.text.startsWith(wanted));
    __fg.ui.audit = null;
    return t && { x: t.x + t.w / 2, y: t.y + t.h / 2 };
  }, label);
  if (!spot) throw new Error(`pulsante non trovato: ${label}`);
  await tapGame(page, spot.x, spot.y);
}

export const screenOf = (page) => page.evaluate(() => document.body.dataset.screen);

// Dal gioco appena cominciato fino al livello `until` (o alla vittoria). Se finisce le vite riprova, come un bambino.
// `run`: corre invece di camminare. `near`: da che distanza salta i nemici; da vicino ci finisce contro, o in testa.
export async function playUntil(page, until, seconds = 120, { run = false, near = 420 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const middle = async (selector) => { const b = await page.locator(selector).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; };
  const started = Date.now();
  let walk = null;
  let jump = null;
  let held = 0;
  let retries = 0;
  const stop = async () => { await send('touchEnd', []); walk = null; held = 0; };
  for (;;) {
    const s = await page.evaluate((near) => {
      const { game, surf } = __fg;
      const hero = game.family[0];
      let danger = game.enemies.some((e) => !e.defeated && e.section === game.currentSection && e.x > hero.x && e.x - hero.x < near);
      for (let d = 20; d < 280; d += 20) if (surf(hero.x + d, game.currentSection) === null) danger = true;
      return { danger, ground: hero.grounded, level: game.currentLevelIndex, screen: game.screen, stars: game.gemsCollected, lives: game.lives, section: game.currentSection };
    }, near);
    const time = (Date.now() - started) / 1000;
    if (s.level >= until || s.screen === 'win') { await stop(); return { ...s, retries, seconds: +time.toFixed(1) }; }
    if (time > seconds) { await stop(); throw new Error(`fermo dopo ${seconds} s: ${JSON.stringify(s)}`); }
    if (s.screen === 'gameover') { await stop(); await sleep(800); await press(page, 'RIPROVA'); retries++; continue; }
    if (s.screen !== 'playing') throw new Error(`partita interrotta: ${s.screen}`);
    if (!walk) {
      const stick = await middle('#stick');
      jump = await middle('#btn-jump');
      walk = { id: 1, x: stick.x, y: stick.y };
      await send('touchStart', [walk]);
      walk.x += stick.r * (run ? 1.1 : 0.6);
      await send('touchMove', [walk]);
    }
    if (!held && s.danger && s.ground) { held = Date.now(); await send('touchStart', [walk, { id: 2, x: jump.x, y: jump.y }]); }
    if (held && Date.now() - held > 260) { held = 0; await send('touchEnd', [{ id: 2, x: jump.x, y: jump.y }]); } // si alza solo questo dito
    await sleep(15);
  }
}
