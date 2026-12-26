// Effetti animati: un solo lettore per tutti i fogli di OpenFX (assets/fx/, da `npm run fx`).
// Sono solo disegno: non toccano fisica, punti o nemici, e non usano Math.random.
import { assetUrl, loadImage } from './assets.js';

export const FX_SHEET = './assets/fx/fx.webp';
const FX_DATA = './assets/fx/fx.json';

// Durata di un giro, in secondi.
export const lengthOf = (effect) => effect.frames.reduce((sum, frame) => sum + frame.duration, 0) / 1000;

// Il fotogramma da mostrare dopo `time` secondi; null se non è cominciato o è finito.
export function frameAt(effect, time, loop = effect.loop) {
  if (time < 0) return null;
  let left = time * 1000;
  if (loop) left %= lengthOf(effect) * 1000;
  for (const frame of effect.frames) {
    if (left < frame.duration) return frame;
    left -= frame.duration;
  }
  return null;
}

// Dove cade il ritaglio: il perno sta in (x, y), la cella intera è larga `size`. Specchiato, gira attorno al perno.
export function boxOf(effect, frame, x, y, size, flip = false) {
  const k = size / effect.cell;
  const left = (frame.ox - effect.pivot.x) * k;
  const w = frame.w * k;
  return { x: x + (flip ? -left - w : left), y: y + (frame.oy - effect.pivot.y) * k, w, h: frame.h * k };
}

// Foglio e dati, una volta sola: ogni lettore usa gli stessi.
export async function loadFx() {
  const [data, image] = await Promise.all([
    fetch(assetUrl(FX_DATA)).then((r) => { if (!r.ok) throw new Error(`${FX_DATA}: ${r.status}`); return r.json(); }),
    loadImage(FX_SHEET)
  ]);
  return { effects: data.effects, image };
}

export function createFx() {
  let { effects, image } = { effects: {}, image: null };
  let live = [];

  return {
    get live() { return live; },
    use(library) { ({ effects, image } = library); },
    // `size`: larghezza della cella nelle unità di chi disegna. `follow`: qualcosa con x e y da seguire.
    // `layer`: chi disegna decide quando. Con `loop` va avanti finché non si chiama `stop`.
    play(name, { x = 0, y = 0, size, layer = 'front', flip = false, delay = 0, speed = 1, alpha = 1, loop, follow = null }) {
      const effect = effects[name];
      if (!effect) return null;
      const one = { name, effect, x, y, size, layer, flip, speed, alpha, follow, loop: loop ?? effect.loop, time: -delay };
      live.push(one);
      return one;
    },
    stop(one) { live = live.filter((other) => other !== one); },
    clear(layer) { live = layer ? live.filter((one) => one.layer !== layer) : []; },
    update(dt) {
      for (const one of live) one.time += dt * (one.time < 0 ? 1 : one.speed);
      live = live.filter((one) => one.time < 0 || frameAt(one.effect, one.time, one.loop));
    },
    // `view` porta dalle unità di chi disegna al canvas: { x(x), y(y), k }.
    draw(ctx, layer, view = { x: (v) => v, y: (v) => v, k: 1 }) {
      if (!live.some((one) => one.layer === layer)) return;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      for (const one of live) {
        const frame = one.layer === layer && frameAt(one.effect, one.time, one.loop);
        if (!frame || !frame.w) continue;
        const at = one.follow || { x: 0, y: 0 };
        const box = boxOf(one.effect, frame, view.x(at.x + one.x), view.y(at.y + one.y), one.size * view.k, one.flip);
        if (box.x > ctx.canvas.width || box.x + box.w < 0) continue;
        ctx.globalAlpha = one.alpha;
        if (one.flip) {
          ctx.save();
          ctx.translate(box.x + box.w, box.y);
          ctx.scale(-1, 1);
          ctx.drawImage(image, frame.x, frame.y, frame.w, frame.h, 0, 0, box.w, box.h);
          ctx.restore();
        } else ctx.drawImage(image, frame.x, frame.y, frame.w, frame.h, box.x, box.y, box.w, box.h);
      }
      ctx.restore();
    }
  };
}
