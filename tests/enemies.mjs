// Verifica nel renderer il cambio posa alla soglia del colpo e lo stomp nella fisica originale.
import { open, page } from './lib.mjs';
const { site, browser, close } = await open('dist');
try {
  const p = await page(browser);
  await p.route('**/main.js*', async route => {
    const response = await route.fetch();
    const body = await response.text() + `
      window.checkEnemies = () => {
        setGameScreen('characterSelect');
        confirmCharacterSelection();
        const hero = game.family[0];
        for (const e of game.enemies) {
          const check = (ok, what) => { if (!ok) throw Error(e.type + ': ' + what); };
          const sprite = enemySprites[e.sprite];
          for (const facing of [-1, 1]) {
            e.facing = facing;
            const poses = sprite[facing < 0 ? 'left' : 'right'];
            const expect = frame => check(frame && getSpriteFrame(sprite, e) === frame, 'posa');
            e.action = 'attack';
            e.attackTimer = e.attackImpactAt + 0.001;
            expect(poses.charge);
            e.attackTimer = e.attackImpactAt;
            expect(poses.impact);
            e.stunTimer = 1;
            expect(poses.stun);
            e.stunTimer = 0;
            e.action = 'idle';
            e.vx = 100;
            for (let i = 0; i < 4; i++) {
              e.stride = i * 9;
              expect(poses.walk[i]);
            }
          }
          game.currentSection = e.section;
          const top = e.y - Math.max(118, e.scale * 132) * 0.78;
          Object.assign(hero, { x: e.x, y: top + 1, prevY: top - 2, vy: 80 });
          const before = game.score;
          updateEnemies(1 / 60, hero);
          check(e.defeated && hero.vy < 0 && game.score === before + 2, 'stomp');
        }
        return game.enemies.map(e => e.type);
      };`;
    await route.fulfill({ response, body, headers: { ...response.headers(), 'content-length': String(Buffer.byteLength(body)) } });
  });
  await p.goto(site.url);
  await p.waitForSelector('#loading', { state: 'detached' });
  const types = await p.evaluate(() => checkEnemies());
  if (new Set(types).size !== 3 || p.problems.length) throw Error(JSON.stringify([types, p.problems]));
  console.log('ok   carica, impatto, stordimento, quattro passi e stomp', types);
} finally {
  await close();
}
