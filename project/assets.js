// Caricamento delle immagini, a tappe: prima ciò che serve al titolo, poi il resto.
// Usato sia dal gioco sia dall'editor.
import { ASSET_TAG } from './version.js';

export const SPRITE_OVERRIDES_KEY = 'familygame-sprites';
const SHEET_OF = { dad: 'family', mom: 'family', kid: 'family', teen: 'family', banditi: 'enemies', uomini_in_giacca: 'enemies', ragazzini_bulli: 'enemies' };

// In produzione l'etichetta cambia a ogni versione degli asset: il browser può tenerli per sempre.
export const assetUrl = (path) => (ASSET_TAG ? `${path}?v=${ASSET_TAG}` : path);

const images = new Map();

function fetchImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Immagine non caricata: ${src.slice(0, 80)}`));
    image.src = src;
  });
}

// Una rete ballerina non deve lasciare il gioco senza sfondo: due nuovi tentativi, poi errore.
export function loadImage(path) {
  if (!images.has(path)) {
    const attempt = (left) => fetchImage(assetUrl(path)).catch((error) => {
      if (!left) { images.delete(path); throw error; }
      return new Promise((r) => setTimeout(r, 800)).then(() => attempt(left - 1));
    });
    images.set(path, attempt(2));
  }
  return images.get(path);
}

let atlasPromise = null;
export function loadAtlas() {
  atlasPromise ||= fetch(assetUrl('./assets/sprites/atlas.json')).then((r) => {
    if (!r.ok) throw new Error('Atlante degli sprite non caricato');
    return r.json();
  });
  return atlasPromise;
}

// Fotogramma = ritaglio di un foglio; `flip` se nel foglio c'è solo l'immagine speculare.
export async function loadFrames(names) {
  const [atlas, overrides] = [await loadAtlas(), readOverrides()];
  const out = {};
  await Promise.all(names.map(async (name) => {
    const sheet = SHEET_OF[name];
    const image = await loadImage(`./assets/sprites/${sheet}.webp`);
    for (const [key, [sx, sy, width, height, flip]] of Object.entries(atlas[sheet])) {
      if (!key.startsWith(`${name}/`)) continue;
      out[key] = { image, sx, sy, width, height, flip };
      if (overrides[key]) {
        const custom = await fetchImage(overrides[key]).catch(() => null);
        if (custom) out[key] = { image: custom, sx: 0, sy: 0, width: custom.width, height: custom.height, flip: 0 };
      }
    }
  }));
  return out;
}

export async function loadStrip(levelId, index, path) {
  const custom = readOverrides()[`${levelId}/${index + 1}`];
  return (custom && await fetchImage(custom).catch(() => null)) || loadImage(path);
}

export function drawFrame(ctx, frame, x, y, w, h) {
  if (!frame.flip) {
    ctx.drawImage(frame.image, frame.sx, frame.sy, frame.width, frame.height, x, y, w, h);
    return;
  }
  ctx.save();
  ctx.translate(x + w, y);
  ctx.scale(-1, 1);
  ctx.drawImage(frame.image, frame.sx, frame.sy, frame.width, frame.height, 0, 0, w, h);
  ctx.restore();
}

// Disegni salvati con le versioni precedenti: i percorsi dei PNG diventano le chiavi di oggi.
// Le vecchie strisce del livello 2 non si recuperano: erano tagliate in punti diversi.
export function migrateOverrides(data) {
  const out = {};
  for (const [key, value] of Object.entries(data && typeof data === 'object' ? data : {})) {
    if (typeof value !== 'string' || !value.startsWith('data:image/')) continue;
    const sprite = key.match(/character-sprites\/(\w+\/\w+)\.png$/);
    const strip = key.match(/level_strip_(\d)\.png$/);
    if (sprite) out[sprite[1]] = value;
    else if (strip) out[`level-1/${Number(strip[1]) + 1}`] = value;
    else if (/^[\w-]+\/\w+$/.test(key)) out[key] = value;
  }
  return out;
}

export function readOverrides() {
  try {
    return migrateOverrides(JSON.parse(window.localStorage.getItem(SPRITE_OVERRIDES_KEY)));
  } catch {
    return {};
  }
}
