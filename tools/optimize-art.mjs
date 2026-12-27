// Genera da art/ (originali, mai modificati) gli asset leggeri in project/assets/.
//   npm run art
// Fondali: WebP dalle scene in art/scenes/. Sprite: quasi senza perdita. Logo: senza perdita.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const art = (p) => path.join(root, 'art', p);
const out = (p) => path.join(root, 'project/assets', p);
for (const dir of ['levels', 'sprites', 'ui']) fs.mkdirSync(out(dir), { recursive: true });

// Fondali: derivati ad alta risoluzione in art/scenes/ (come nascono: tools/scenes/README.md).
// Hanno già un pixel per pixel di canvas, quindi qui si comprimono soltanto.
for (const [level, areas] of [[1, 3], [2, 4]]) {
  for (let area = 1; area <= areas; area++) {
    await sharp(art(`scenes/scene-${level}-${area}.webp`))
      .webp({ quality: 88, alphaQuality: 90, smartSubsample: true, effort: 6 }).toFile(out(`levels/level-${level}-${area}.webp`));
    await sharp(art(`scenes/sky-${level}-${area}.webp`))
      .webp({ quality: 88, smartSubsample: true, effort: 6 }).toFile(out(`levels/sky-${level}-${area}.webp`));
  }
}

await sharp(art('screen.png')).extract({ left: 264, top: 14, width: 428, height: 178 })
  .webp({ lossless: true, effort: 6 }).toFile(out('ui/logo.webp'));

function mirror(data, w, h) {
  const flipped = Buffer.alloc(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.copy(flipped, (y * w + x) * 4, (y * w + w - 1 - x) * 4, (y * w + w - x) * 4);
  return flipped;
}

// Rimuove la scritta sulla felpa prima di creare il foglio. I passi sinistri
// 4 e 5 degli originali sono lo specchio dei passi destri 1 e 2.
function plainShirt(data, width, state, dir) {
  const patches = {
    idle: [19, 61, 50, 83],
    jump: [[26, 58, 51, 77], [30, 56, 55, 73], [27, 59, 53, 79]],
    walk: [[23, 61, 50, 82], [25, 58, 56, 81], [25, 59, 53, 81], [28, 59, 56, 81], [24, 58, 54, 80]]
  };
  const [kind, , n] = state.split('_');
  const index = dir === 'left' && kind === 'walk' && n > 3 ? n - 4 : n - 1;
  const [x0, y0, x1, y1] = n ? patches[kind][index] : patches.idle;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const pos = 4 * (y * width + (dir === 'left' ? width - 1 - x : x));
    // Conserva pelle, contorno, ombre scure e canale alpha.
    if (data[pos] > data[pos + 2] + 55 || data[pos + 2] < 25) continue;
    const shade = Math.round(8 * (x - x0) / (x1 - x0));
    data.set([18 + shade, 33 + shade, 65 + shade], pos);
  }
}

// Un foglio per la famiglia (serve al titolo) e uno per i nemici (serve in partita)
const SHEETS = {
  family: { names: ['dad', 'mom', 'kid', 'teen'], walk: 5 },
  enemies: { names: ['banditi', 'uomini_in_giacca', 'ragazzini_bulli'], walk: 4 }
};
const SPRITE_WEBP = { nearLossless: true, quality: 60, effort: 6 }; // 46,5 dB, trasparenza esatta
const atlas = {};
for (const [sheet, { names, walk }] of Object.entries(SHEETS)) {
  const frames = {};
  const unique = new Map();
  for (const name of names) {
    for (const dir of ['right', 'left']) {
      const states = sheet === 'enemies'
        ? ['idle', 'breath', 'charge', 'impact', 'stun'].map(k => `${k}_${dir}`).concat(Array.from({ length: walk }, (_, i) => `walk_${dir}_${i + 1}`))
        : [`idle_${dir}`, ...Array.from({ length: walk }, (_, i) => `walk_${dir}_${i + 1}`), ...[1, 2, 3].map((i) => `jump_${dir}_${i}`)];
      for (const state of states) {
        const { data, info } = await sharp(art(`character-sprites/${name}/${state}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        if (name === 'kid') plainShirt(data, info.width, state, dir);
        const id = (buffer) => `${info.width}x${info.height}:${buffer.toString('base64')}`;
        // Se esiste già l'immagine speculare identica, si salva una volta sola e si riflette
        const mirrored = id(mirror(data, info.width, info.height));
        const flip = !unique.has(id(data)) && unique.has(mirrored) ? 1 : 0;
        const key = flip ? mirrored : id(data);
        if (!unique.has(key)) unique.set(key, { data, w: info.width, h: info.height, keys: [] });
        unique.get(key).keys.push([`${name}/${state}`, flip]);
      }
    }
  }
  const items = [...unique.values()].sort((a, b) => b.h - a.h);
  const width = 1024;
  let x = 0, y = 0, rowH = 0;
  for (const item of items) {
    if (x + item.w > width) { x = 0; y += rowH + 2; rowH = 0; }
    Object.assign(item, { x, y });
    x += item.w + 2;
    rowH = Math.max(rowH, item.h);
    for (const [key, flip] of item.keys) frames[key] = [item.x, item.y, item.w, item.h, flip];
  }
  await sharp({ create: { width, height: y + rowH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(items.map((i) => ({ input: i.data, raw: { width: i.w, height: i.h, channels: 4 }, left: i.x, top: i.y })))
    .webp(SPRITE_WEBP).toFile(out(`sprites/${sheet}.webp`));
  atlas[sheet] = frames;
}
fs.writeFileSync(out('sprites/atlas.json'), JSON.stringify(atlas));

// Icone: Bimbo davanti al paese, solo pixel già dipinti. Ci si ferma sopra la scritta della maglia (riga 60).
// `maskable` è per Android, che ritaglia i bordi: Bimbo è più piccolo e sta nel cerchio centrale.
const sky = await sharp(art('level.png')).extract({ left: 480, top: 90, width: 150, height: 150 }).toBuffer();
const kid = await sharp(art('character-sprites/kid/idle_right.png')).extract({ left: 0, top: 0, width: 64, height: 60 }).toBuffer();
for (const [name, size, width] of [['icon-180', 180, 180], ['icon-192', 192, 192], ['icon-512', 512, 512], ['icon-maskable-512', 512, 384]]) {
  const height = Math.round(width * 60 / 64);
  await sharp(await sharp(sky).resize(size, size, { kernel: 'nearest' }).toBuffer())
    .composite([{ input: await sharp(kid).resize(width, height, { kernel: 'nearest', fit: 'fill' }).toBuffer(), left: (size - width) / 2, top: size - height }])
    .png({ palette: true }).toFile(out(`ui/${name}.png`));
}

let total = 0;
for (const dir of ['levels', 'sprites', 'ui']) for (const f of fs.readdirSync(out(dir))) {
  const { size } = fs.statSync(out(`${dir}/${f}`));
  total += size;
  console.log(`${(size / 1024).toFixed(0).padStart(5)} KB  ${dir}/${f}`);
}
console.log(`${(total / 1024).toFixed(0).padStart(5)} KB  totale`);
