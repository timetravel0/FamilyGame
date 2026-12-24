// Dati dei livelli: unisce config.json (regole, stelle, nemici), terrain.json (terreno)
// ed eventuali modifiche salvate dall'editor. Funzioni pure, usate anche dai test.

// Tre misure, sempre le stesse in ogni area:
//   disegno  pixel degli originali in art/ (1536 di larghezza); terreno e buche sono scritti così
//   mondo    disegno x WORLD_SCALE; ci vivono fisica, stelle e nemici
//   schermo  disegno x VIEW_SCALE; i fondali nuovi hanno esattamente un pixel per pixel di canvas
export const SOURCE_WIDTH = 1536;
export const WORLD_SCALE = 1050 / 341;
export const VIEW_SCALE = 1.75;
export const BAND_Y = 180;         // y del mondo dove comincia la riga del disegno originale
export const SCENE_HEIGHT = 592;   // altezza inquadrata, in pixel del disegno
export const GROUND_MARGIN = 62;   // quanto suolo si vede sotto i piedi all'ingresso dell'area

const num = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const sectionScale = () => WORLD_SCALE;
export const sectionWidth = () => Math.round(SOURCE_WIDTH * WORLD_SCALE);

// La scena dipinta è più alta della riga originale: sopra continua il cielo, sotto il suolo.
// `ground` è la y del suolo all'ingresso: così il suolo sta alla stessa altezza in tutte le aree.
export const sceneBottom = (segment) => segment.ground + GROUND_MARGIN;
export const sceneTop = (segment) => sceneBottom(segment) - SCENE_HEIGHT;
export const isScene = (image) => Math.abs(image.width / image.height - SOURCE_WIDTH / SCENE_HEIGHT) < 0.05;

// Stelle e nemici salvati quando ogni area aveva la sua scala (fino alla versione 3)
function rescaleEntities(items, segments) {
  return items.map((item) => {
    const ratio = WORLD_SCALE * (segments[num(item.section)]?.sh || 341) / 1050;
    const out = { ...item, x: Math.round(num(item.x) * ratio) };
    if (item.y !== undefined) out.y = Math.round(BAND_Y + (num(item.y) - BAND_Y) * ratio);
    return out;
  });
}

function normalizeProfile(points, height) {
  const out = (Array.isArray(points) ? points : [])
    .map((p) => ({ x: clamp(num(p.x), 0, SOURCE_WIDTH), y: clamp(num(p.y, height), 0, height) }))
    .sort((a, b) => a.x - b.x);
  if (!out.length) return null;
  if (out[0].x > 0) out.unshift({ x: 0, y: out[0].y });
  if (out[out.length - 1].x < SOURCE_WIDTH) out.push({ x: SOURCE_WIDTH, y: out[out.length - 1].y });
  return out;
}

function normalizeSpans(spans) {
  if (!Array.isArray(spans)) return null;
  const out = [];
  const sorted = spans
    .map((s) => ({ from: clamp(num(s.from), 0, SOURCE_WIDTH), to: clamp(num(s.to), 0, SOURCE_WIDTH) }))
    .filter((s) => s.to > s.from)
    .sort((a, b) => a.from - b.from);
  for (const span of sorted) {
    const last = out[out.length - 1];
    if (last && span.from <= last.to) last.to = Math.max(last.to, span.to);
    else out.push(span);
  }
  return out;
}

// Salvataggi dell'editor precedenti alla versione 3: il livello 2 era disegnato su strisce
// tagliate male (e il gioco lo ignorava), le liste vuote erano un difetto di salvataggio,
// la buca del livello 1 era più larga del vuoto dipinto.
export function migrateTerrain(data, defaults) {
  const old = migrateToV3(data, defaults);
  if (!old || old.version >= 4) return old;
  return {
    version: 4,
    levels: old.levels.map((level, i) => {
      const out = { ...level };
      for (const key of ['collectibles', 'enemies']) if (out[key]) out[key] = rescaleEntities(out[key], defaults?.levels?.[i]?.segments || []);
      return out;
    })
  };
}

function migrateToV3(data, defaults) {
  if (!data || typeof data !== 'object') return null;
  const levels = Array.isArray(data.levels) ? data.levels : [data];
  if (num(data.version) >= 3) return { version: num(data.version), levels };
  return {
    version: 3,
    levels: levels.map((level, i) => {
      if (i > 0 || !level) return pickEntities(level);
      const spans = level.solidSpans?.map((section, s) => (
        JSON.stringify(section) === '[{"from":0,"to":560},{"from":1120,"to":1536}]' ? defaults?.levels?.[0]?.solidSpans?.[s] || section : section));
      return { terrainProfiles: level.terrainProfiles, solidSpans: spans, ...pickEntities(level) };
    })
  };
}

function pickEntities(level) {
  const out = {};
  for (const key of ['collectibles', 'enemies']) if (level?.[key]?.length) out[key] = level[key];
  return out;
}

export function buildLevels(config, defaults, saved) {
  const edits = migrateTerrain(saved, defaults);
  return config.levels.map((entry, index) => {
    const base = defaults?.levels?.[index] || {};
    const edit = edits?.levels?.[index] || {};
    const segments = entry.segments.map((s) => ({ sy: num(s.sy), sh: Math.max(1, num(s.sh, 341)), ground: num(s.ground, num(s.sh, 341) - 45) }));
    const perSection = (key, normalize, fallback) => segments.map((segment, i) => (
      normalize(edit[key]?.[i], segment.sh) || normalize(base[key]?.[i], segment.sh) || fallback(segment)));
    return {
      id: entry.id || `level-${index + 1}`,
      title: entry.title || `Livello ${index + 1}`,
      subtitle: entry.subtitle || '',
      startMessage: entry.startMessage || '',
      stripPaths: entry.stripPaths,
      farPaths: entry.farPaths || [],
      segments,
      enemyPace: num(entry.enemyPace, 1),
      enemyWindup: num(entry.enemyWindup, 1),
      terrainProfiles: perSection('terrainProfiles', normalizeProfile, (s) => [{ x: 0, y: s.sh - 40 }, { x: SOURCE_WIDTH, y: s.sh - 40 }]),
      solidSpans: perSection('solidSpans', normalizeSpans, () => [{ from: 0, to: SOURCE_WIDTH }]),
      collectibles: (edit.collectibles || entry.collectibles || []).map((c) => ({ section: num(c.section), x: num(c.x), y: num(c.y) })),
      enemies: (edit.enemies || entry.enemies || []).map((e) => ({ section: num(e.section), x: num(e.x), type: String(e.type || 'banditi') }))
    };
  });
}
