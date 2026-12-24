// I comandi touch con dita vere (più d'una insieme), in verticale e in orizzontale.   npm run test:all
import { open, page, sleep } from './lib.mjs';

const { site, browser, close } = await open('dist');
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'ERRORE'} ${name}${detail !== '' ? ` (${detail})` : ''}`); };

for (const [where, width, height] of [['verticale', 390, 844], ['orizzontale', 844, 390]]) {
  const p = await page(browser, { width, height, expose: true });
  await p.goto(site.url);
  await p.waitForFunction(() => window.__fg?.game.family.length);
  const cdp = await p.context().newCDPSession(p);
  const fingers = new Map();
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const down = async (id, x, y) => { fingers.set(id, { id, x, y }); await send('touchStart', [...fingers.values()]); };
  const move = async (id, x, y) => { fingers.set(id, { id, x, y }); await send('touchMove', [...fingers.values()]); };
  const up = async (id) => { const point = fingers.get(id); fingers.delete(id); await send('touchEnd', fingers.size ? [point] : []); };
  const allUp = async () => { fingers.clear(); await send('touchEnd', []); };
  const at = async (selector) => { const b = await p.locator(selector).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; };
  const state = () => p.evaluate(() => ({ ...__fg.controls, x: __fg.game.family[0].x, vx: __fg.game.family[0].vx, vy: __fg.game.family[0].vy, ground: __fg.game.family[0].grounded, screen: __fg.game.screen }));
  const play = (hero) => p.evaluate((i) => { __fg.setGameScreen('characterSelect'); __fg.game.selectedOptionIndex = i; __fg.confirmCharacterSelection(); __fg.game.enemies = []; }, hero);

  await p.touchscreen.tap(width / 2, height / 2);
  await play(0);
  await sleep(200);
  const stick = await at('#stick');
  const jump = await at('#btn-jump');
  await down(1, stick.x, stick.y);
  await move(1, stick.x + stick.r * 0.5, stick.y);
  await sleep(700);
  let s = await state();
  check(`${where}: poco = cammina`, s.right && !s.run && s.vx > 500 && s.vx <= 951, Math.round(s.vx));
  await move(1, stick.x + stick.r * 1.05, stick.y);
  await sleep(500);
  s = await state();
  check(`${where}: fino all'anello = corre`, s.right && s.run && s.vx > 1100, Math.round(s.vx));
  await down(2, jump.x, jump.y);
  await sleep(90);
  s = await state();
  check(`${where}: salta mentre corre`, s.right && s.run && s.jump && !s.ground && s.vy < 0);
  await up(2);
  await sleep(60);
  s = await state();
  check(`${where}: lasciato il salto si corre ancora`, s.right && !s.jump, `destra ${s.right}, salto ${s.jump}`);
  await sleep(700);
  // Molto oltre lo stick, poi indietro di poco: ci si gira subito
  const far = where === 'verticale' ? 100 : 160;
  await move(1, stick.x + far, stick.y);
  await move(1, stick.x + far - stick.r * 1.8, stick.y);
  s = await state();
  check(`${where}: girarsi è immediato`, s.left && !s.right);
  await allUp();
  s = await state();
  check(`${where}: dita alzate, comandi fermi`, !s.left && !s.right && !s.run && !s.jump);
  await sleep(300);

  // Si salta anche lontano dal pulsante e ci si muove anche lontano dallo stick
  const zone = await p.locator('#zone-act').boundingBox();
  await down(3, zone.x + zone.width * 0.5, zone.y + 14);
  s = await state();
  check(`${where}: tutta la metà salta`, s.jump);
  await allUp();
  await sleep(900);
  const free = await p.locator('#zone-move').boundingBox();
  await down(4, free.x + free.width * 0.7, free.y + 40);
  await move(4, free.x + free.width * 0.7 - 30, free.y + 40);
  s = await state();
  check(`${where}: lo stick nasce sotto il dito`, s.left);
  await allUp();

  // Un dito perso dal sistema non resta premuto
  await down(5, stick.x + 30, stick.y);
  await send('touchCancel', []);
  fingers.clear();
  s = await state();
  check(`${where}: gesto interrotto dal telefono`, !s.right);

  await play(1);
  await sleep(200);
  await down(1, jump.x, jump.y); await sleep(200); await allUp(); await sleep(120);
  await down(1, jump.x, jump.y); await sleep(40);
  check(`${where}: Mamma, secondo salto con lo stesso pulsante`, await p.evaluate(() => __fg.game.doubleJumpUsed));
  await allUp();
  await play(2);
  await sleep(200);
  await down(1, jump.x, jump.y); await sleep(1000);
  s = await state();
  check(`${where}: Lollo plana tenendo il salto`, !s.ground && s.vy > 0 && s.vy <= 360, Math.round(s.vy));
  await allUp();

  await play(4);
  await sleep(200);
  const before = await p.evaluate(() => __fg.game.family[0].sprite);
  const change = await at('#btn-switch');
  await down(1, change.x, change.y); await allUp();
  s = await state();
  check(`${where}: Cambia cambia, senza saltare`, before !== await p.evaluate(() => __fg.game.family[0].sprite) && !s.jump);

  await p.evaluate(() => __fg.touch.toggle('lefty'));
  const mirrored = await at('#btn-jump');
  check(`${where}: per mancini il salto passa a sinistra`, mirrored.x < width / 2);
  await down(1, mirrored.x, mirrored.y);
  s = await state();
  check(`${where}: e funziona`, s.jump);
  await allUp();
  await p.evaluate(() => __fg.touch.toggle('lefty'));

  await down(1, stick.x + stick.r, stick.y);
  await p.setViewportSize({ width: height, height: width });
  await sleep(500);
  s = await state();
  check(`${where}: girato il telefono, pausa e comandi fermi`, s.screen === 'paused' && !s.right);
  fingers.clear();
  check(`${where}: nessun errore`, !p.problems.length, p.problems.join(' | '));
  await p.context().close();
}
await close();
process.exit(failed ? 1 : 0);
