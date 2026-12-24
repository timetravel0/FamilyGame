// Dati dei livelli: unisce config.json (regole, stelle, nemici), terrain.json (terreno)
// ed eventuali modifiche salvate dall'editor. Funzioni pure, usate anche dai test.

export const SOURCE_WIDTH = 1536;
export const BAND_HEIGHT = 1050;

const num = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Ogni area ha la sua altezza nel disegno, quindi la sua scala e la sua larghezza nel mondo.
export function sectionScale(level, section) {
  const sh = level.segments[clamp(section, 0, level.segments.length - 1)].sh;
  return (level.bandHeight || BAND_HEIGHT) / sh;
}

export function sectionWidth(level, section) {
  return Math.round(SOURCE_WIDTH * sectionScale(level, section));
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
  if (!data || typeof data !== 'object') return null;
  const levels = Array.isArray(data.levels) ? data.levels : [data];
  if (num(data.version) >= 3) return { version: 3, levels };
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
    const segments = entry.segments.map((s) => ({ sy: num(s.sy), sh: Math.max(1, num(s.sh, 341)) }));
    const perSection = (key, normalize, fallback) => segments.map((segment, i) => (
      normalize(edit[key]?.[i], segment.sh) || normalize(base[key]?.[i], segment.sh) || fallback(segment)));
    return {
      id: entry.id || `level-${index + 1}`,
      title: entry.title || `Livello ${index + 1}`,
      subtitle: entry.subtitle || '',
      startMessage: entry.startMessage || '',
      stripPaths: entry.stripPaths,
      bandHeight: num(entry.bandHeight, BAND_HEIGHT),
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
