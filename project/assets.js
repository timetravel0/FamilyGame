// Caricamento delle immagini: il gioco le vuole tutte prima di cominciare (`preload`).
// Usato sia dal gioco sia dall'editor.
import { ASSET_SIZES, ASSET_TAG } from './version.js';

export const SHEETS = ['family', 'enemies'].map((sheet) => `./assets/sprites/${sheet}.webp`);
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

const STALL = 15000; // tanto silenzio dalla rete vale come un errore: si riprova

// Scarica contando i byte: la barra di caricamento mostra quelli veri.
async function download(path, onBytes) {
  const abort = new AbortController();
  let timer = 0;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => abort.abort(), STALL); };
  alive();
  try {
    const response = await fetch(assetUrl(path), { signal: abort.signal });
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    if (!response.body?.getReader) return await response.blob();
    const size = Number(response.headers.get('content-length')) || 0;
    const reader = response.body.getReader();
    const parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new Blob(parts, { type: response.headers.get('content-type') || '' });
      alive();
      parts.push(value);
      got += value.length;
      onBytes?.(got, size);
    }
  } finally {
    clearTimeout(timer);
  }
}

// Una rete ballerina non deve lasciare il gioco senza sfondo: due nuovi tentativi, poi errore.
// L'immagine esce già decodificata, così la prima volta che si disegna non fa scattare il gioco.
export function loadImage(path, onBytes) {
  if (!images.has(path)) {
    const attempt = async (left) => {
      try {
        const url = URL.createObjectURL(await download(path, onBytes));
        const image = await fetchImage(url).finally(() => URL.revokeObjectURL(url));
        await image.decode?.().catch(() => {});
        return image;
      } catch (error) {
        if (!left) { images.delete(path); throw error; }
        await new Promise((r) => setTimeout(r, 800));
        return attempt(left - 1);
      }
    };
    images.set(path, attempt(2));
  }
  return images.get(path);
}

// Carica tutto prima di cominciare. `onProgress` riceve un numero da 0 a 1 che non torna mai indietro.
// Se qualcosa manca si può richiamare: ciò che è già arrivato non si scarica di nuovo.
export async function preload(paths, onProgress) {
  const weight = (path) => ASSET_SIZES[path] || 100000;
  const total = paths.reduce((sum, path) => sum + weight(path), 0);
  const part = new Map(paths.map((path) => [path, 0]));
  let shown = 0;
  const report = () => {
    const now = paths.reduce((sum, path) => sum + weight(path) * part.get(path), 0) / total;
    shown = Math.max(shown, now);
    onProgress(shown);
  };
  const queue = [...paths];
  const worker = async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      const current = path;
      await loadImage(current, (got, size) => { part.set(current, Math.min(0.98, got / (size || weight(current)))); report(); });
      part.set(current, 1);
      report();
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}

let atlasPromise = null;
export function loadAtlas() {
  atlasPromise ||= fetch(assetUrl('./assets/sprites/atlas.json')).then((r) => {
    if (!r.ok) throw new Error('Atlante degli sprite non caricato');
    return r.json();
  }).catch((error) => { atlasPromise = null; throw error; });
  return atlasPromise;
}

// Fotogramma = ritaglio di un foglio; `flip` se nel foglio c'è solo l'immagine speculare.
export async function loadFrames(names, overrides = {}) {
  const atlas = await loadAtlas();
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

export async function loadStrip(levelId, index, path, overrides = {}) {
  const custom = overrides[`${levelId}/${index + 1}`];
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
