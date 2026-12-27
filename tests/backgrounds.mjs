// Controlla le scene pubblicate e il caricamento di modifiche v4 nell'editor.
// Eseguire dopo la build con node tests/backgrounds.mjs dist
import assert from 'node:assert/strict';
import path from 'node:path';
import sharp from 'sharp';
import { open, page } from './lib.mjs';

// Geometria di riferimento delle scene v1.16, indipendente dalla build sotto test.
const VIEW_SCALE = 1.75, SCENE_HEIGHT = 592, GROUND_MARGIN = 62;

const folder = process.argv[2] || 'dist';
// Centri dei vecchi bonus nelle righe originali e quota di ingresso.
const rows = [
  ['1-2', 284, 210, [845, 881, 918, 955]],
  ['1-2', 284, 156, [1122]],
  ['1-3', 293, 184, [977, 1013, 1054, 1096, 1132]],
  ['2-2', 213, 110, [575, 620, 664, 709]],
  ['2-3', 213, 87, [920, 961, 1001, 1040, 1079, 1119]]
];
for (const [area, ground, y, centers] of rows) {
  const file = path.join(folder, 'assets', 'levels', `level-${area}.webp`);
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [2688, 1036]);
  for (const x of centers) {
    const cx = Math.round(x * VIEW_SCALE);
    const cy = Math.round((SCENE_HEIGHT - GROUND_MARGIN - ground + y) * VIEW_SCALE);
    // Solo la fila sulla montagna deve essere opaca. Altrove i centri aprono sul cielo.
    const opaque = area === '1-2' && y === 210;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const pos = ((cy + j) * info.width + cx + i) * 4;
      const [r, g, b, a] = data.subarray(pos, pos + 4);
      assert.equal(a, opaque ? 255 : 0, `${area} alpha a ${x},${y}`);
      assert.ok(!(opaque && r > 200 && g > 130 && b < 90), `${area} oro a ${x},${y}`);
    }
  }
}
console.log('ok   20 centri dei falsi raccolti');

const { site, browser, close } = await open(folder);
try {
  const p = await page(browser);
  await p.route('**/terrain-editor.js*', async route => {
    const response = await route.fetch();
    const body = await response.text() + '\nwindow.inspectEditor = () => ({levels:buildData().levels, images:bgImages.flat().map(im=>im?.naturalWidth)});';
    await route.fulfill({ response, body, headers: { ...response.headers(), 'content-length': String(Buffer.byteLength(body)) } });
  });
  await p.goto(site.url + 'terrain-editor');
  await p.waitForSelector('#sections canvas');
  const initial = await p.evaluate(() => inspectEditor());
  assert.deepEqual(initial.images, Array(7).fill(2688));
  assert.deepEqual(initial.levels.map(l => l.collectibles.length), [10, 10]);
  const saved = await p.evaluate(() => {
    const { levels } = inspectEditor();
    levels[0].enemies = [{ section: 0, x: 2600, type: 'banditi' }];
    const c = document.createElement('canvas');
    c.width = 1536;
    c.height = 341;
    localStorage.setItem('familygame-terrain', JSON.stringify({ version: 4, sourceSectionWidth: 1536, levels }));
    localStorage.setItem('familygame-sprites', JSON.stringify({ 'level-1/1': c.toDataURL() }));
    return localStorage.getItem('familygame-terrain');
  });
  await p.reload();
  await p.waitForSelector('#sections canvas');
  const restored = await p.evaluate(() => inspectEditor());
  assert.deepEqual(restored.images, [1536, ...Array(6).fill(2688)]);
  assert.deepEqual(restored.levels[0].enemies, JSON.parse(saved).levels[0].enemies);
  assert.equal(await p.evaluate(() => localStorage.getItem('familygame-terrain')), saved);
  assert.deepEqual(p.problems, []);
  console.log('ok   editor, sette scene, stelle e salvataggio v4 con fondale personalizzato');
} finally {
  await close();
}
