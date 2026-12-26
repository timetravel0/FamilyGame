// Dai fogli di OpenFX in art/fx/ al foglio unico del gioco: tiene i fotogrammi scelti dalla ricetta,
// toglie il vuoto attorno e comprime. Il JSON resta quello di OpenFX (riquadri, perno, durate, loop)
// più `ox, oy`: dove sta il ritaglio dentro la cella originale.
//   npm run fx
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '../..');
const recipes = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'recipes.json'), 'utf8'));
const out = path.join(root, 'project/assets/fx');
const FAINT = 10;     // sotto questa opacità un pixel non si vede: non conta nel ritaglio
const WIDTH = 1024;

const effects = {};
const cuts = [];
for (const [name, { frames: [from, to], step = 1, anchor, crop, pingpong, colours = 16 }] of Object.entries(recipes)) {
  const atlas = JSON.parse(fs.readFileSync(path.join(root, 'art/fx', name, 'atlas.json'), 'utf8'));
  // Pochi colori, come nella pixel art: pesa un quinto e i bordi restano quelli
  const few = await sharp(path.join(root, 'art/fx', name, 'sheet.png')).png({ palette: true, colours, dither: 0 }).toBuffer();
  const { data, info } = await sharp(few).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const list = [];
  for (let i = from; i <= to; i += step) {
    const f = atlas.frames[i];
    let [left, top, right, bottom] = [f.w, f.h, -1, -1];
    const [cx, cy, cw, ch] = crop || [0, 0, f.w, f.h];
    for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) {
      if (data[((f.y + y) * info.width + f.x + x) * 4 + 3] <= FAINT) continue;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    const frame = { x: 0, y: 0, w: Math.max(0, right - left + 1), h: Math.max(0, bottom - top + 1), ox: right < 0 ? 0 : left, oy: bottom < 0 ? 0 : top, duration: +(f.duration * step).toFixed(2) };
    list.push(frame);
    if (frame.w) {
      const pixels = Buffer.alloc(frame.w * frame.h * 4);
      for (let y = 0; y < frame.h; y++) data.copy(pixels, y * frame.w * 4, ((f.y + top + y) * info.width + f.x + left) * 4, ((f.y + top + y) * info.width + f.x + right + 1) * 4);
      cuts.push({ frame, pixels });
    }
  }
  if (pingpong) list.push(...list.slice(1, -1).reverse());   // stessi riquadri: avanti e indietro
  const [px, py] = anchor || [atlas.pivot.x, atlas.pivot.y];
  effects[name] = { loop: atlas.loop || Boolean(pingpong), cell: atlas.frames[0].w, pivot: { x: px, y: py }, frames: list };
}

// A scaffali, dal più alto al più basso; due pixel di vuoto perché lo smoothing non peschi dal vicino
let x = 0, y = 0, row = 0;
for (const { frame } of [...cuts].sort((a, b) => b.frame.h - a.frame.h)) {
  if (x + frame.w > WIDTH) { x = 0; y += row + 2; row = 0; }
  Object.assign(frame, { x, y });
  x += frame.w + 2;
  row = Math.max(row, frame.h);
}
fs.mkdirSync(out, { recursive: true });
const { size } = await sharp({ create: { width: WIDTH, height: y + row, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(cuts.map(({ frame, pixels }) => ({ input: pixels, raw: { width: frame.w, height: frame.h, channels: 4 }, left: frame.x, top: frame.y })))
  .webp({ lossless: true, effort: 6 }).toFile(path.join(out, 'fx.webp'));
const json = JSON.stringify({ image: 'fx.webp', effects });
fs.writeFileSync(path.join(out, 'fx.json'), json);
console.log(`fx.webp ${WIDTH}x${y + row}, ${(size / 1024).toFixed(0)} KB, fx.json ${(json.length / 1024).toFixed(1)} KB, ${cuts.length} fotogrammi`);
