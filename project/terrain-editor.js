import { drawFrame, assetUrl, loadAtlas, loadImage, loadStrip, migrateOverrides } from './assets.js';
import { BAND_Y, isScene, migrateTerrain, SCENE_HEIGHT, sceneTop, SOURCE_WIDTH as SOURCE_SECTION_WIDTH, sectionWidth, WORLD_SCALE } from './level-data.js';
import { clear, FILE_FORMAT, load, save, storageMode } from './storage.js';
import { VERSION } from './version.js';

// Livelli, terreno, stelle e nemici di partenza: gli stessi file che legge il gioco.
let LEVEL_CONFIGS = [];
let DEFAULT_LEVEL_DATA = [];
let terrainDefaults = null;
let bgImages = [];
let skyImages = [];

const canvases = [];
const ctxs = [];
const elements = {
  sections: document.getElementById('sections'),
  status: document.getElementById('status'),
  terrain: document.getElementById('mode-terrain'),
  gap: document.getElementById('mode-gap'),
  erase: document.getElementById('mode-erase'),
  saveLocal: document.getElementById('save-local'),
  download: document.getElementById('download'),
  copy: document.getElementById('copy'),
  reset: document.getElementById('reset'),
  import: document.getElementById('import'),
  levelButtons: [0, 1].map((index) => document.getElementById(`level-${index}`))
};

const state = {
  mode: 'terrain',
  activeLevelIndex: 0,
  levels: [],
  drag: null,
  dirty: false
};

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

async function loadBackgroundImages(levelIndex) {
  // Le stesse immagini del gioco, disegni personalizzati compresi
  const { id, stripPaths, farPaths } = LEVEL_CONFIGS[levelIndex];
  skyImages[levelIndex] = await Promise.all(farPaths.map((path) => loadImage(path).catch(() => null)));
  bgImages[levelIndex] = await Promise.all(stripPaths.map((path, i) => loadStrip(id, i, path, spriteState.overrides).catch(() => null)));
}

async function loadJson(path) {
  const response = await fetch(assetUrl(path));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

async function loadLevelFiles() {
  const [config, terrain] = await Promise.all([loadJson('./assets/config.json'), loadJson('./assets/terrain.json')]);
  terrainDefaults = terrain;
  LEVEL_CONFIGS = config.levels.map(({ id, title, subtitle, stripPaths, farPaths = [], segments }) => ({ id, title, subtitle, stripPaths, farPaths, segments }));
  DEFAULT_LEVEL_DATA = config.levels.map((level, i) => ({
    terrainProfiles: terrain.levels[i].terrainProfiles,
    solidSpans: terrain.levels[i].solidSpans,
    collectibles: level.collectibles || [],
    enemies: level.enemies || []
  }));
  bgImages = LEVEL_CONFIGS.map(() => []);
}

function levelHeight(levelIndex, sectionIndex) {
  return LEVEL_CONFIGS[levelIndex].segments[sectionIndex].sh;
}

function normalizePoints(points, maxY) {
  const cleaned = (Array.isArray(points) ? points : [])
    .map((point) => ({
      x: clamp(Number(point.x) || 0, 0, SOURCE_SECTION_WIDTH),
      y: clamp(Number(point.y) || 0, 0, maxY)
    }))
    .sort((a, b) => a.x - b.x);

  if (!cleaned.length) {
    return [];
  }
  if (cleaned[0].x !== 0) {
    cleaned.unshift({ x: 0, y: cleaned[0].y });
  }
  if (cleaned[cleaned.length - 1].x !== SOURCE_SECTION_WIDTH) {
    cleaned.push({ x: SOURCE_SECTION_WIDTH, y: cleaned[cleaned.length - 1].y });
  }
  return cleaned;
}

function normalizeSpans(spans) {
  const merged = (Array.isArray(spans) ? spans : [])
    .map((span) => ({
      from: clamp(Number(span.from) || 0, 0, SOURCE_SECTION_WIDTH),
      to: clamp(Number(span.to) || 0, 0, SOURCE_SECTION_WIDTH)
    }))
    .filter((span) => span.to > span.from)
    .sort((a, b) => a.from - b.from);

  const output = [];
  for (const span of merged) {
    const last = output[output.length - 1];
    if (last && span.from <= last.to) {
      last.to = Math.max(last.to, span.to);
    } else {
      output.push({ ...span });
    }
  }
  return output;
}

function invertSpans(spans) {
  const output = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.from > cursor) {
      output.push({ from: cursor, to: span.from });
    }
    cursor = Math.max(cursor, span.to);
  }
  if (cursor < SOURCE_SECTION_WIDTH) {
    output.push({ from: cursor, to: SOURCE_SECTION_WIDTH });
  }
  return output;
}

function pointsToSamples(points, maxY, step = 8) {
  const count = Math.floor(SOURCE_SECTION_WIDTH / step) + 1;
  const samples = new Array(count).fill(maxY * 0.84);
  const sorted = normalizePoints(points, maxY);
  if (!sorted.length) {
    return samples;
  }
  for (let i = 0; i < count; i++) {
    const x = i * step;
    let left = sorted[0];
    let right = sorted[sorted.length - 1];
    for (let j = 1; j < sorted.length; j++) {
      if (x <= sorted[j].x) {
        left = sorted[j - 1];
        right = sorted[j];
        break;
      }
    }
    const span = Math.max(1, right.x - left.x);
    const t = clamp((x - left.x) / span, 0, 1);
    samples[i] = lerp(left.y, right.y, t);
  }
  return samples;
}

function samplesToPoints(samples, maxY, step = 8) {
  const points = samples.map((sample, index) => ({
    x: index * step,
    y: Math.round(clamp(sample, 0, maxY))
  }));
  points[points.length - 1].x = SOURCE_SECTION_WIDTH;
  return points;
}

function normalizeLevelData(input, levelIndex) {
  const fallback = DEFAULT_LEVEL_DATA[levelIndex];
  const config = LEVEL_CONFIGS[levelIndex];
  return {
    ...deepClone(config),
    terrainProfiles: config.segments.map((segment, i) => normalizePoints(input?.terrainProfiles?.[i] || fallback.terrainProfiles[i], segment.sh)),
    solidSpans: config.segments.map((_, i) => normalizeSpans(input?.solidSpans?.[i] || fallback.solidSpans[i])),
    collectibles: deepClone(input?.collectibles || fallback.collectibles),
    enemies: deepClone(input?.enemies || fallback.enemies)
  };
}

function normalizeTerrainData(data) {
  return { levels: LEVEL_CONFIGS.map((_, index) => normalizeLevelData(data?.levels?.[index], index)) };
}

function setStatus(text, tone = '') {
  elements.status.textContent = text;
  elements.status.dataset.tone = tone;
}

function setMode(mode) {
  state.mode = mode;
  elements.terrain.classList.toggle('active', mode === 'terrain');
  elements.gap.classList.toggle('active', mode === 'gap');
  elements.erase.classList.toggle('active', mode === 'erase');
}

function setActiveLevel(levelIndex) {
  state.activeLevelIndex = levelIndex;
  elements.levelButtons.forEach((button, index) => button.classList.toggle('active', index === levelIndex));
  syncLevelView();
}

function buildLevelCanvas(levelIndex, sectionIndex) {
  const level = state.levels[levelIndex];
  const section = level.segments[sectionIndex];
  const wrapper = document.createElement('div');
  wrapper.className = 'section';

  const head = document.createElement('div');
  head.className = 'section-head';
  const title = document.createElement('h2');
  title.textContent = `${level.title} - Area ${sectionIndex + 1}`;
  const subtitle = document.createElement('small');
  subtitle.textContent = `${level.subtitle} | ${section.sh}px`;
  head.appendChild(title);
  head.appendChild(subtitle);

  const canvas = document.createElement('canvas');
  canvas.width = SOURCE_SECTION_WIDTH;
  canvas.height = SCENE_HEIGHT;
  canvas.dataset.level = String(levelIndex);
  canvas.dataset.section = String(sectionIndex);

  wrapper.appendChild(head);
  wrapper.appendChild(canvas);
  return { wrapper, canvas };
}

function rebuildCanvases() {
  elements.sections.innerHTML = '';
  canvases.length = 0;
  ctxs.length = 0;

  const levelIndex = state.activeLevelIndex;
  const level = state.levels[levelIndex];
  for (let i = 0; i < level.segments.length; i++) {
    const { wrapper, canvas } = buildLevelCanvas(levelIndex, i);
    elements.sections.appendChild(wrapper);
    canvases.push(canvas);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctxs.push(ctx);
    installCanvasEvents(canvas);
  }
}

function drawActiveLevel() {
  const levelIndex = state.activeLevelIndex;
  const level = state.levels[levelIndex];
  for (let i = 0; i < level.segments.length; i++) {
    drawSection(levelIndex, i);
  }
}

function paintTerrain(levelIndex, sectionIndex, x, y, lastX = null, lastY = null) {
  const level = state.levels[levelIndex];
  const maxY = levelHeight(levelIndex, sectionIndex);
  const samples = level.terrainSamples[sectionIndex];
  const idx = clamp(Math.round(x / 8), 0, samples.length - 1);
  if (lastX === null || lastY === null) {
    samples[idx] = clamp(y, 0, maxY);
    return;
  }
  const lastIdx = clamp(Math.round(lastX / 8), 0, samples.length - 1);
  const steps = Math.max(1, Math.abs(idx - lastIdx));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sampleIndex = Math.round(lerp(lastIdx, idx, t));
    const sampleY = lerp(lastY, y, t);
    samples[sampleIndex] = clamp(sampleY, 0, maxY);
  }
}

function addGap(levelIndex, sectionIndex, fromX, toX) {
  const spans = state.levels[levelIndex].solidSpans[sectionIndex];
  const gap = {
    from: clamp(Math.min(fromX, toX), 0, SOURCE_SECTION_WIDTH),
    to: clamp(Math.max(fromX, toX), 0, SOURCE_SECTION_WIDTH)
  };
  if (gap.to - gap.from < 12) {
    gap.to = Math.min(SOURCE_SECTION_WIDTH, gap.from + 32);
  }

  const next = [];
  for (const span of spans) {
    if (gap.to <= span.from || gap.from >= span.to) {
      next.push(span);
      continue;
    }
    if (gap.from > span.from) {
      next.push({ from: span.from, to: gap.from });
    }
    if (gap.to < span.to) {
      next.push({ from: gap.to, to: span.to });
    }
  }
  state.levels[levelIndex].solidSpans[sectionIndex] = normalizeSpans(next);
}

function addSolidRange(levelIndex, sectionIndex, fromX, toX) {
  const spans = state.levels[levelIndex].solidSpans[sectionIndex];
  const solid = {
    from: clamp(Math.min(fromX, toX), 0, SOURCE_SECTION_WIDTH),
    to: clamp(Math.max(fromX, toX), 0, SOURCE_SECTION_WIDTH)
  };
  if (solid.to - solid.from < 12) {
    solid.to = Math.min(SOURCE_SECTION_WIDTH, solid.from + 32);
  }

  const next = [];
  let inserted = false;
  for (const span of spans) {
    if (solid.to < span.from - 1) {
      if (!inserted) {
        next.push({ ...solid });
        inserted = true;
      }
      next.push(span);
      continue;
    }
    if (solid.from > span.to + 1) {
      next.push(span);
      continue;
    }
    solid.from = Math.min(solid.from, span.from);
    solid.to = Math.max(solid.to, span.to);
  }
  if (!inserted) {
    next.push({ ...solid });
  }
  state.levels[levelIndex].solidSpans[sectionIndex] = normalizeSpans(next);
}

function drawBackground(ctx, levelIndex, sectionIndex) {
  // Stessa composizione del gioco: cielo, poi scena. La riga 0 è quella del disegno originale.
  const image = bgImages[levelIndex]?.[sectionIndex];
  const sky = skyImages[levelIndex]?.[sectionIndex];
  const segment = LEVEL_CONFIGS[levelIndex].segments[sectionIndex];
  const top = sceneTop(segment);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = '#4b2a5e';
  ctx.fillRect(0, top, SOURCE_SECTION_WIDTH, SCENE_HEIGHT);
  if (sky) ctx.drawImage(sky, 0, top, SOURCE_SECTION_WIDTH, sky.height * SOURCE_SECTION_WIDTH / sky.width);
  if (image && isScene(image)) ctx.drawImage(image, 0, top, SOURCE_SECTION_WIDTH, SCENE_HEIGHT);
  else if (image) ctx.drawImage(image, 0, 0, SOURCE_SECTION_WIDTH, segment.sh);
  ctx.restore();
}

function drawSolidTerrain(ctx, samples, spans, sectionHeight) {
  ctx.save();
  ctx.fillStyle = 'rgba(44, 204, 104, 0.18)';
  ctx.strokeStyle = 'rgba(68, 211, 106, 0.9)';
  ctx.lineWidth = 4;

  for (const span of spans) {
    const start = clamp(Math.floor(span.from / 8), 0, samples.length - 1);
    const end = clamp(Math.ceil(span.to / 8), start + 1, samples.length - 1);
    ctx.beginPath();
    ctx.moveTo(start * 8, sectionHeight);
    for (let i = start; i <= end; i++) {
      ctx.lineTo(i * 8, samples[i]);
    }
    ctx.lineTo(end * 8, sectionHeight);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawGapRegions(ctx, spans, sectionHeight) {
  for (const span of spans) {
    const x = Math.round(span.from);
    const width = Math.max(1, Math.round(span.to - span.from));
    ctx.fillStyle = 'rgba(255, 93, 115, 0.28)';
    ctx.fillRect(x, 0, width, sectionHeight);
    ctx.fillStyle = 'rgba(255, 93, 115, 0.75)';
    ctx.fillRect(x, sectionHeight - 14, width, 14);
  }
}

function drawTerrainLine(ctx, samples) {
  ctx.save();
  ctx.strokeStyle = '#44d36a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < samples.length; i++) {
    const x = i * 8;
    const y = samples[i];
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();

  for (let i = 0; i < samples.length; i += 4) {
    const x = i * 8;
    const y = samples[i];
    ctx.fillStyle = i % 8 === 0 ? '#ffb528' : '#f4f6ff';
    ctx.fillRect(Math.round(x - 2), Math.round(y - 2), 4, 4);
  }
  ctx.restore();
}

function drawSection(levelIndex, sectionIndex) {
  const ctx = ctxs[sectionIndex];
  const level = state.levels[levelIndex];
  const section = level.segments[sectionIndex];
  const samples = level.terrainSamples[sectionIndex];
  const spans = level.solidSpans[sectionIndex];
  const gaps = invertSpans(spans);

  const top = sceneTop(section);
  ctx.setTransform(1, 0, 0, 1, 0, -top);
  drawBackground(ctx, levelIndex, sectionIndex);
  drawSolidTerrain(ctx, samples, spans, section.sh);
  drawGapRegions(ctx, gaps, section.sh);
  drawTerrainLine(ctx, samples);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(12, 12, 320, 42);
  ctx.fillStyle = '#f4f6ff';
  ctx.font = '18px monospace';
  ctx.fillText(
    `${level.title} | area ${sectionIndex + 1}/${level.segments.length} | solidi ${spans.length} | buchi ${gaps.length}`,
    24,
    35
  );
  ctx.font = '16px monospace';
  ctx.fillStyle = '#9dd3ff';
  const hint =
    state.mode === 'terrain'
      ? 'Disegna il terreno'
      : state.mode === 'gap'
        ? 'Trascina per aprire un buco'
        : 'Trascina per chiudere un buco';
  ctx.fillText(hint, 24, 58);
  ctx.restore();
}

function syncLevelView() {
  rebuildCanvases();
  drawActiveLevel();
}

function buildData() {
  return {
    version: 4,
    sourceSectionWidth: SOURCE_SECTION_WIDTH,
    levels: state.levels.map((level, levelIndex) => ({
      id: level.id,
      title: level.title,
      subtitle: level.subtitle,
      segments: deepClone(level.segments),
      terrainProfiles: level.terrainSamples.map((samples, sectionIndex) =>
        samplesToPoints(samples, levelHeight(levelIndex, sectionIndex))
      ),
      solidSpans: deepClone(level.solidSpans),
      collectibles: deepClone(level.collectibles || []),
      enemies: deepClone(level.enemies || [])
    }))
  };
}

function markDirty() {
  state.dirty = true;
  setStatus('Modifiche non salvate', 'warn');
}

// Un solo messaggio per tutti i salvataggi, e dice la verità su dove sono finiti.
function reportSave(result) {
  const done = result.server || result.device;
  if (result.server) setStatus('Salvato sul server di sviluppo', 'good');
  else if (result.device && storageMode === 'server') setStatus('Server non raggiungibile: salvato solo su questo dispositivo', 'warn');
  else if (result.device) setStatus('Salvato su questo dispositivo', 'good');
  else if (result.full) setStatus('Non salvato: lo spazio del browser è pieno. Esporta le modifiche in un file', 'bad');
  else setStatus('Non salvato: il browser non lo permette (navigazione privata?). Esporta le modifiche in un file', 'bad');
  return done;
}

async function saveTerrain() {
  if (reportSave(await save('terrain', buildData()))) state.dirty = false;
}

function showStorageMode() {
  const badge = document.getElementById('mode-badge');
  const note = document.getElementById('mode-note');
  const server = storageMode === 'server';
  badge.textContent = server ? 'Server di sviluppo' : 'Solo questo dispositivo';
  note.textContent = server
    ? 'Le modifiche si salvano nel database del server locale, con una copia in questo browser.'
    : 'Le modifiche restano in questo browser e cambiano il gioco solo qui. Se cancelli i dati del sito si perdono: esportale in un file per conservarle o portarle altrove.';
}

// Un file solo con tutto: terreno, stelle, nemici e disegni.
function exportFile() {
  const content = { format: FILE_FORMAT, game: VERSION, terrain: buildData(), sprites: spriteState.overrides };
  const url = URL.createObjectURL(new Blob([JSON.stringify(content)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'famiglia-in-avventura-modifiche.json';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  setStatus('File esportato', 'good');
}

async function importFile(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    setStatus('Questo file non è leggibile: serve quello creato con Esporta', 'bad');
    return;
  }
  const whole = data?.format === FILE_FORMAT;
  const terrain = whole ? data.terrain : data; // vanno bene anche i vecchi file del solo terreno
  if (!Array.isArray(terrain?.levels) && !Array.isArray(terrain?.terrainProfiles)) {
    setStatus('Questo file non contiene livelli del gioco', 'bad');
    return;
  }
  if (!confirm('Il file sostituisce le modifiche presenti qui. Continuo?')) return;
  loadTerrainFromSource(migrateTerrain(terrain, terrainDefaults));
  const results = [await save('terrain', buildData())];
  if (whole) {
    spriteState.overrides = migrateOverrides(data.sprites);
    results.push(await save('sprites', spriteState.overrides));
  }
  buildSpriteGrid();
  buildEntList();
  renderEntCanvas();
  const failed = results.find((r) => !r.device && !r.server);
  if (reportSave(failed || results[0])) setStatus('File importato e salvato', 'good');
}

async function copyJson() {
  const json = JSON.stringify(buildData(), null, 2);
  await navigator.clipboard.writeText(json);
  setStatus('JSON copiato');
}

function loadTerrainFromSource(data) {
  state.levels = normalizeTerrainData(data).levels.map((level, index) => ({
    ...level,
    terrainSamples: level.terrainProfiles.map((points, sectionIndex) => pointsToSamples(points, levelHeight(index, sectionIndex)))
  }));
  state.dirty = false;
  syncLevelView();
}

async function loadInitialTerrain() {
  const saved = migrateTerrain(await load('terrain'), terrainDefaults);
  loadTerrainFromSource(saved);
  setStatus(saved ? 'Caricate le tue modifiche' : 'Livelli originali');
}

function pointerToSectionAction(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clamp(((event.clientX - rect.left) / rect.width) * canvas.width, 0, canvas.width),
    y: ((event.clientY - rect.top) / rect.height) * canvas.height + sceneTop(LEVEL_CONFIGS[canvas.dataset.level].segments[canvas.dataset.section])
  };
}

function installCanvasEvents(canvas) {
  const levelIndex = Number(canvas.dataset.level || 0);
  const sectionIndex = Number(canvas.dataset.section || 0);

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    const { x, y } = pointerToSectionAction(event, canvas);
    state.drag = {
      levelIndex,
      sectionIndex,
      pointerId: event.pointerId,
      mode: state.mode,
      startX: x,
      lastX: x,
      lastY: y
    };
    if (state.mode === 'terrain') {
      paintTerrain(levelIndex, sectionIndex, x, y);
      markDirty();
      drawActiveLevel();
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.drag || state.drag.pointerId !== event.pointerId) {
      return;
    }
    event.preventDefault();
    const { x, y } = pointerToSectionAction(event, canvas);
    if (state.drag.mode === 'terrain') {
      paintTerrain(levelIndex, sectionIndex, x, y, state.drag.lastX, state.drag.lastY);
      state.drag.lastX = x;
      state.drag.lastY = y;
      markDirty();
      drawActiveLevel();
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!state.drag || state.drag.pointerId !== event.pointerId) {
      return;
    }
    event.preventDefault();
    const { x } = pointerToSectionAction(event, canvas);
    if (state.drag.mode === 'gap') {
      addGap(levelIndex, sectionIndex, state.drag.startX, x);
      markDirty();
      drawActiveLevel();
    } else if (state.drag.mode === 'erase') {
      addSolidRange(levelIndex, sectionIndex, state.drag.startX, x);
      markDirty();
      drawActiveLevel();
    }
    state.drag = null;
  });

  canvas.addEventListener('pointercancel', () => {
    state.drag = null;
  });
}

async function resetAll() {
  await clear('terrain');
  loadTerrainFromSource(null);
  setStatus('Tornato ai livelli originali', 'good');
}

elements.terrain.addEventListener('click', () => setMode('terrain'));
elements.gap.addEventListener('click', () => setMode('gap'));
elements.erase.addEventListener('click', () => setMode('erase'));
elements.saveLocal.addEventListener('click', () => {
  saveTerrain();
});
elements.download.addEventListener('click', exportFile);
document.getElementById('import-btn').addEventListener('click', () => elements.import.click());
elements.copy.addEventListener('click', () => {
  copyJson().catch(() => setStatus('Copia non disponibile'));
});
elements.reset.addEventListener('click', () => {
  if (confirm('Riportare terreno, stelle e nemici di tutti i livelli a come erano all\'inizio?')) resetAll();
});
elements.import.addEventListener('change', async () => {
  const file = elements.import.files?.[0];
  elements.import.value = '';
  if (file) await importFile(file);
});

elements.levelButtons.forEach((button, index) => {
  button.addEventListener('click', () => setActiveLevel(index));
});

// ═══════════════════════════════════════════════════════
//  SPRITE & BACKGROUNDS EDITOR
// ═══════════════════════════════════════════════════════


const GAME_PALETTE = [
  '#03192f','#f39b19','#00233d','#954a8f','#f2b35f','#d86d71','#2b3d19','#49622f',
  '#7f9737','#ffec56','#ff8e00','#f4f6ff','#1f8ce0','#0c4e91','#001e3a','#8da5be',
  '#ef4874','#56de61','#9f8462','#7c4d2a','#6a4f65','#af7558','#3f2942','#6e4528',
  '#8f5f34','#d98b59','#e6ab86','#1f4f98','#e8e7e1','#ffd888','#1f6eb8','#eef7ff',
  '#000000','#ffffff','#ff0000','#00ff00','#0000ff','#ffff00','#ff00ff','#00ffff'
];

function castFrames(name, enemy = false) {
  const walkCount = enemy ? 4 : 5;
  const steps = Array.from({ length: walkCount }, (_, i) => `walk_${i + 1}`);
  const states = enemy
    ? ['idle', 'breath', ...steps, 'charge', 'impact', 'stun']
    : ['idle', ...steps, 'jump_1', 'jump_2', 'jump_3'];
  const names = { idle: 'fermo', walk: 'passo', jump: 'salto', breath: 'respiro', charge: 'carica', impact: 'impatto', stun: 'stordito' };
  return ['right', 'left'].flatMap((dir) => states.map((state) => {
    const [kind, n = ''] = state.split('_');
    return { key: `${name}/${kind}_${dir}${n && `_${n}`}`, label: `${names[kind]} ${n} ${dir === 'right' ? '→' : '←'}` };
  }));
}

const SPRITE_CATALOG = {
  characters: [
    { id: 'dad', label: 'Papà', frames: castFrames('dad') },
    { id: 'mom', label: 'Mamma', frames: castFrames('mom') },
    { id: 'kid', label: 'Lollo', frames: castFrames('kid') },
    { id: 'teen', label: 'Tiffy', frames: castFrames('teen') }
  ],
  enemies: [
    { id: 'banditi', label: 'Banditi', frames: castFrames('banditi', true) },
    { id: 'uomini_in_giacca', label: 'In Giacca', frames: castFrames('uomini_in_giacca', true) },
    { id: 'ragazzini_bulli', label: 'Ragazzini', frames: castFrames('ragazzini_bulli', true) }
  ]
};

// Immagine originale di una chiave: ritaglio dal foglio sprite, oppure striscia di sfondo.
const originals = new Map();
async function originalSource(key) {
  const strip = key.match(/^level-(\d)\/(\d)$/);
  if (strip) return assetUrl(LEVEL_CONFIGS[strip[1] - 1].stripPaths[strip[2] - 1]);
  if (!originals.has(key)) {
    const atlas = await loadAtlas();
    const sheet = atlas.family[key] ? 'family' : 'enemies';
    const [sx, sy, width, height, flip] = atlas[sheet][key];
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    drawFrame(canvas.getContext('2d'), { image: await loadImage(`./assets/sprites/${sheet}.webp`), sx, sy, width, height, flip }, 0, 0, width, height);
    originals.set(key, canvas.toDataURL('image/png'));
  }
  return originals.get(key);
}

const spriteState = {
  overrides: {},          // { 'dad/idle_right': 'data:image/png;base64,...' }
  activeCategory: 'characters',
  activeEntityId: 'dad',
  editingKey: null,
  editingLabel: null
};

// ── Override persistence ──────────────────────────────

async function loadOverridesFromStorage() {
  spriteState.overrides = migrateOverrides(await load('sprites'));
}

async function saveOverrides() {
  reportSave(await save('sprites', spriteState.overrides));
}

// ── PixelEditor class ─────────────────────────────────

class PixelEditor {
  constructor(displayCanvas) {
    this.display = displayCanvas;
    this.source = null;   // canvas holding actual pixel data
    this.zoom = 8;
    this.tool = 'pencil';
    this.color = '#ffffff';
    this.gridOn = true;
    this.undoStack = [];
    this.redoStack = [];
    this.drawing = false;
    this.lastPx = null;
    this.lastPy = null;

    this.display.addEventListener('pointerdown', this._onDown.bind(this));
    this.display.addEventListener('pointermove', this._onMove.bind(this));
    this.display.addEventListener('pointerup',   this._onUp.bind(this));
    this.display.addEventListener('pointercancel', this._onUp.bind(this));
  }

  // `maxWidth`: i fondali si ridisegnano alla larghezza originale, altrimenti non entrerebbero nel browser
  async loadFromURL(src, maxWidth = Infinity) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.source = document.createElement('canvas');
        const shrink = Math.min(1, maxWidth / img.naturalWidth);
        this.source.width  = Math.round(img.naturalWidth * shrink);
        this.source.height = Math.round(img.naturalHeight * shrink);
        const ctx = this.source.getContext('2d', { willReadFrequently: true });
        ctx.clearRect(0, 0, this.source.width, this.source.height);
        ctx.drawImage(img, 0, 0, this.source.width, this.source.height);
        this._recalcZoom();
        this.render();
        resolve();
      };
      img.onerror = () => resolve();
      img.src = src;
    });
  }

  _recalcZoom() {
    const wrap = this.display.parentElement;
    const maxW = (wrap ? wrap.clientWidth  : 600) - 4;
    const maxH = 520;
    const z = Math.min(
      Math.floor(maxW / this.source.width),
      Math.floor(maxH / this.source.height),
      16
    );
    this.zoom = Math.max(1, z);
    this.display.width  = this.source.width  * this.zoom;
    this.display.height = this.source.height * this.zoom;
  }

  render() {
    if (!this.source) return;
    const ctx = this.display.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    // Transparent checkerboard
    const cz = Math.max(1, Math.round(this.zoom / 2));
    for (let y = 0; y < this.source.height; y++) {
      for (let x = 0; x < this.source.width; x++) {
        ctx.fillStyle = ((x + y) % 2 === 0) ? '#2a2040' : '#1a1430';
        ctx.fillRect(x * this.zoom, y * this.zoom, this.zoom, this.zoom);
      }
    }

    ctx.drawImage(this.source, 0, 0, this.display.width, this.display.height);

    if (this.gridOn && this.zoom >= 4) {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 0.5;
      for (let x = 0; x <= this.source.width; x++) {
        ctx.beginPath(); ctx.moveTo(x*this.zoom, 0); ctx.lineTo(x*this.zoom, this.display.height); ctx.stroke();
      }
      for (let y = 0; y <= this.source.height; y++) {
        ctx.beginPath(); ctx.moveTo(0, y*this.zoom); ctx.lineTo(this.display.width, y*this.zoom); ctx.stroke();
      }
    }
  }

  _pixelAt(e) {
    const rect = this.display.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (this.display.width  / rect.width);
    const cy = (e.clientY - rect.top)  * (this.display.height / rect.height);
    return {
      x: Math.floor(cx / this.zoom),
      y: Math.floor(cy / this.zoom)
    };
  }

  _pushUndo() {
    const ctx = this.source.getContext('2d', { willReadFrequently: true });
    this.undoStack.push(ctx.getImageData(0, 0, this.source.width, this.source.height));
    if (this.undoStack.length > (this.source.width > 1000 ? 12 : 50)) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (!this.undoStack.length) return;
    const ctx = this.source.getContext('2d', { willReadFrequently: true });
    this.redoStack.push(ctx.getImageData(0, 0, this.source.width, this.source.height));
    ctx.putImageData(this.undoStack.pop(), 0, 0);
    this.render();
  }

  redo() {
    if (!this.redoStack.length) return;
    const ctx = this.source.getContext('2d', { willReadFrequently: true });
    this.undoStack.push(ctx.getImageData(0, 0, this.source.width, this.source.height));
    ctx.putImageData(this.redoStack.pop(), 0, 0);
    this.render();
  }

  _setPixel(x, y) {
    const w = this.source.width, h = this.source.height;
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const ctx = this.source.getContext('2d', { willReadFrequently: true });
    if (this.tool === 'eraser') {
      ctx.clearRect(x, y, 1, 1);
    } else {
      ctx.fillStyle = this.color;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  _drawLine(x0, y0, x1, y1) {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (let i = 0; i < 2000; i++) {
      this._setPixel(x0, y0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 <  dx) { err += dx; y0 += sy; }
    }
  }

  _floodFill(sx, sy) {
    const w = this.source.width, h = this.source.height;
    const ctx = this.source.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;
    const ti = (sx + sy * w) * 4;
    const [tr, tg, tb, ta] = [px[ti], px[ti+1], px[ti+2], px[ti+3]];

    const tmp = document.createElement('canvas');
    tmp.width = tmp.height = 1;
    const tc = tmp.getContext('2d');
    tc.fillStyle = this.color;
    tc.fillRect(0, 0, 1, 1);
    const fd = tc.getImageData(0, 0, 1, 1).data;
    const [fr, fg, fb, fa] = [fd[0], fd[1], fd[2], fd[3]];

    if (tr===fr && tg===fg && tb===fb && ta===fa) return;

    const queue = [sx + sy * w];
    const visited = new Uint8Array(w * h);
    while (queue.length) {
      const pos = queue.pop();
      if (visited[pos]) continue;
      const xi = pos % w, yi = Math.floor(pos / w);
      const i = pos * 4;
      if (px[i]!==tr || px[i+1]!==tg || px[i+2]!==tb || px[i+3]!==ta) continue;
      visited[pos] = 1;
      px[i]=fr; px[i+1]=fg; px[i+2]=fb; px[i+3]=fa;
      if (xi > 0)   queue.push(pos - 1);
      if (xi < w-1) queue.push(pos + 1);
      if (yi > 0)   queue.push(pos - w);
      if (yi < h-1) queue.push(pos + w);
    }
    ctx.putImageData(data, 0, 0);
  }

  _eyedrop(x, y) {
    const ctx = this.source.getContext('2d', { willReadFrequently: true });
    const d = ctx.getImageData(x, y, 1, 1).data;
    if (d[3] === 0) return;
    const hex = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
    this.setColor(hex);
  }

  setColor(hex) {
    this.color = hex;
    document.querySelectorAll('.pe-swatch').forEach(s => s.classList.toggle('selected', s.dataset.color === hex));
    const ci = document.getElementById('pe-color-input');
    const cc = document.getElementById('pe-cur-color');
    if (ci) ci.value = hex;
    if (cc) cc.style.background = hex;
  }

  setTool(t) {
    this.tool = t;
    document.querySelectorAll('.pe-tool').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
  }

  _onDown(e) {
    e.preventDefault();
    this.display.setPointerCapture(e.pointerId);
    if (!this.source) return;
    const { x, y } = this._pixelAt(e);
    if (this.tool === 'eyedropper') { this._eyedrop(x, y); return; }
    if (this.tool === 'fill') { this._pushUndo(); this._floodFill(x, y); this.render(); return; }
    this._pushUndo();
    this.drawing = true;
    this.lastPx = x; this.lastPy = y;
    this._setPixel(x, y);
    this.render();
  }

  _onMove(e) {
    if (!this.drawing) return;
    const { x, y } = this._pixelAt(e);
    if (x === this.lastPx && y === this.lastPy) return;
    this._drawLine(this.lastPx, this.lastPy, x, y);
    this.lastPx = x; this.lastPy = y;
    this.render();
  }

  _onUp() {
    this.drawing = false;
    this.lastPx = this.lastPy = null;
  }

  toDataURL() {
    return this.source ? this.source.toDataURL('image/png') : null;
  }

  get imageSize() {
    return this.source ? `${this.source.width}×${this.source.height} px` : '';
  }
}

// ── Gallery rendering ─────────────────────────────────

let pixelEditor = null;

function getCurrentFrames() {
  const cat = spriteState.activeCategory;
  if (cat === 'backgrounds') return null;
  const list = SPRITE_CATALOG[cat];
  return list.find(e => e.id === spriteState.activeEntityId)?.frames ?? null;
}

function getBackgroundItems() {
  return LEVEL_CONFIGS.flatMap((level, i) => level.stripPaths.map((_, k) => ({ key: `${level.id}/${k + 1}`, label: `Livello ${i + 1}, area ${k + 1}` })));
}

function buildEntityTabs() {
  const tabs = document.getElementById('sp-entity-tabs');
  if (!tabs) return;
  const cat = spriteState.activeCategory;
  if (cat === 'backgrounds') { tabs.innerHTML = ''; return; }
  const list = SPRITE_CATALOG[cat];
  tabs.innerHTML = list.map(e =>
    `<button class="sp-entity-tab${e.id === spriteState.activeEntityId ? ' active' : ''}" data-entity="${e.id}" style="border-color:${e.id === spriteState.activeEntityId ? 'var(--accent)' : '#51407f'}">${e.label}</button>`
  ).join('');
  tabs.querySelectorAll('.sp-entity-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      spriteState.activeEntityId = btn.dataset.entity;
      buildEntityTabs();
      buildSpriteGrid();
    });
  });
}

function buildSpriteGrid() {
  const grid = document.getElementById('sp-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const cat = spriteState.activeCategory;
  let items;
  if (cat === 'backgrounds') {
    items = getBackgroundItems();
  } else {
    items = getCurrentFrames() || [];
  }

  for (const item of items) {
    const card = document.createElement('div');
    card.className = 'sp-card' +
      (item.key === spriteState.editingKey ? ' selected' : '') +
      (spriteState.overrides[item.key] ? ' overridden' : '');

    const img = document.createElement('img');
    img.className = 'sp-card-img';
    if (spriteState.overrides[item.key]) img.src = spriteState.overrides[item.key];
    else originalSource(item.key).then((src) => { img.src = src; });
    img.alt = item.label;
    img.onerror = () => { img.style.opacity = '0.3'; };

    const lbl = document.createElement('div');
    lbl.className = 'sp-card-label';
    lbl.textContent = item.label;

    card.appendChild(img);
    card.appendChild(lbl);
    card.addEventListener('click', () => openSpriteEditor(item));
    grid.appendChild(card);
  }
}

function buildPalette() {
  const pal = document.getElementById('pe-palette');
  if (!pal) return;
  pal.innerHTML = GAME_PALETTE.map(c =>
    `<div class="pe-swatch${c === (pixelEditor?.color || '#ffffff') ? ' selected' : ''}" data-color="${c}" style="background:${c}" title="${c}"></div>`
  ).join('');
  pal.querySelectorAll('.pe-swatch').forEach(s => {
    s.addEventListener('click', () => pixelEditor?.setColor(s.dataset.color));
  });
}

async function openSpriteEditor(item) {
  spriteState.editingKey   = item.key;
  spriteState.editingLabel = item.label;
  buildSpriteGrid(); // rerender to show selection

  const empty  = document.getElementById('sp-editor-empty');
  const active = document.getElementById('sp-editor-active');
  if (empty)  empty.style.display  = 'none';
  if (active) active.style.display = 'flex';

  const nameEl = document.getElementById('pe-name');
  if (nameEl) nameEl.textContent = item.label;

  const infoEl = document.getElementById('pe-info');

  const canvas = document.getElementById('pe-canvas');
  if (!canvas) return;
  if (!pixelEditor) {
    pixelEditor = new PixelEditor(canvas);
    buildPalette();
  }
  pixelEditor.undoStack = [];
  pixelEditor.redoStack = [];

  const src = spriteState.overrides[item.key] || await originalSource(item.key);
  await pixelEditor.loadFromURL(src, SOURCE_SECTION_WIDTH);

  if (infoEl) infoEl.textContent = pixelEditor.imageSize;
}

// ── Sprite save & upload ──────────────────────────────

async function saveSpriteOverride(path, dataURL) {
  spriteState.overrides[path] = dataURL;
  await saveOverrides();
  buildSpriteGrid();
  await refreshBackgrounds(path);
}

async function removeSpriteOverride(path) {
  delete spriteState.overrides[path];
  await saveOverrides();
  buildSpriteGrid();
  await refreshBackgrounds(path);
}

// Un fondale ridisegnato si vede subito anche nelle altre schede
async function refreshBackgrounds(key) {
  const strip = key.match(/^level-(\d)\/\d$/);
  if (!strip) return;
  await loadBackgroundImages(strip[1] - 1);
  drawActiveLevel();
  renderEntCanvas();
}

// ═══════════════════════════════════════════════════════
//  ENTITY EDITOR  (Gemme & Nemici)
// ═══════════════════════════════════════════════════════

const ENT_CANVAS_W   = 800;
const ENT_CANVAS_H   = 308;
// Dalla y del mondo a quella del riquadro, e ritorno: il riquadro mostra l'intera scena in proporzione
const entZoom = () => ENT_CANVAS_W / entSectionWidth();
const entTop = () => BAND_Y + sceneTop(LEVEL_CONFIGS[ent.levelIndex].segments[ent.sectionIndex]) * WORLD_SCALE;
const entToCanvasY = (y) => (y - entTop()) * entZoom();
const entToWorldY = (y) => y / entZoom() + entTop();

const ENT_ENEMY_TYPES = [
  { key: 'banditi',           label: 'Banditi',  color: '#5aa7f0' },
  { key: 'uomini_in_giacca',  label: 'Giacca',   color: '#a07af0' },
  { key: 'ragazzini_bulli',   label: 'Bulli',    color: '#f09a50' }
];

const ent = {
  levelIndex:   0,
  sectionIndex: 0,
  subTab:       'collectibles', // 'collectibles' | 'enemies'
  enemyType:    'banditi'
};

const entSectionWidth = () => sectionWidth();
const entScale = () => WORLD_SCALE;

// Returns the mutable entity array for subTab
function entGetAll(levelIndex, subTab) {
  const level = state.levels[levelIndex];
  if (!level) return [];
  if (subTab === 'collectibles') { level.collectibles ||= []; return level.collectibles; }
  level.enemies ||= []; return level.enemies;
}

// Items for the currently-selected section
function entGetSection(levelIndex, sectionIndex, subTab) {
  return entGetAll(levelIndex, subTab).filter(e => Number(e.section) === sectionIndex);
}

// Game-Y of the terrain ground at a given world X (approximated from samples)
function entGroundY(worldX, levelIndex, sectionIndex) {
  const scale = entScale(levelIndex, sectionIndex);
  const srcX  = worldX / scale;
  const idx   = Math.round(clamp(srcX, 0, SOURCE_SECTION_WIDTH - 1) / 8);
  const samps = state.levels[levelIndex]?.terrainSamples?.[sectionIndex] || [];
  const srcY  = samps[clamp(idx, 0, samps.length - 1)] ?? 0;
  return BAND_Y + Math.round(srcY * scale);
}

// Draw the entity canvas
function renderEntCanvas() {
  const canvas = document.getElementById('ent-canvas');
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext('2d');
  const cw = ENT_CANVAS_W;
  const ch = ENT_CANVAS_H;
  ctx.clearRect(0, 0, cw, ch);

  const lv       = ent.levelIndex;
  const sec      = ent.sectionIndex;
  const secW     = entSectionWidth(lv);
  const scale    = entScale(lv, sec);

  // Background strip
  // Lo sfondo è quello del gioco: stelle e nemici stanno dove li vedi
  const k = cw / SOURCE_SECTION_WIDTH;
  ctx.setTransform(k, 0, 0, k, 0, -sceneTop(LEVEL_CONFIGS[lv].segments[sec]) * k);
  drawBackground(ctx, lv, sec);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(0, 0, cw, ch);

  // Terrain line
  const samps = state.levels[lv]?.terrainSamples?.[sec] || [];
  if (samps.length > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(103,217,107,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < samps.length; i++) {
      const worldX  = i * 8 * scale;
      const cx      = worldX / secW * cw;
      const cy      = entToCanvasY(BAND_Y + samps[i] * scale);
      i === 0 ? ctx.moveTo(cx, cy) : ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Entities for current section
  const items = entGetSection(lv, sec, ent.subTab);
  for (const item of items) {
    const cx = item.x / secW * cw;
    const cy = ent.subTab === 'collectibles'
      ? entToCanvasY(Number(item.y) || 0)
      : entToCanvasY(entGroundY(item.x, lv, sec));

    if (ent.subTab === 'collectibles') {
      ctx.save();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#ffb028';
      ctx.shadowBlur  = 8;
      ctx.fillStyle   = '#ffd23f';
      ctx.fillText('★', cx, cy);
      ctx.restore();
    } else {
      const tInfo = ENT_ENEMY_TYPES.find(t => t.key === item.type) || ENT_ENEMY_TYPES[0];
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fillStyle = tInfo.color + 'bb';
      ctx.fill();
      ctx.strokeStyle = tInfo.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tInfo.label[0].toUpperCase(), cx, cy);
      ctx.restore();
    }
  }

  // Section info overlay
  ctx.save();
  ctx.font = '9px "Press Start 2P", monospace';
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.textAlign = 'left';
  ctx.fillText(`SEZ ${sec + 1}   W:${secW}   ${items.length} elementi`, 8, 14);
  ctx.restore();
}

// Rebuild the list of all entities for the current level+subTab
function buildEntList() {
  const list    = document.getElementById('ent-list');
  const countEl = document.getElementById('ent-count');
  if (!list) return;

  const allItems = entGetAll(ent.levelIndex, ent.subTab);
  if (countEl) countEl.textContent = `${allItems.length} tot.`;

  list.innerHTML = '';
  if (allItems.length === 0) {
    list.innerHTML = '<div style="padding:12px 14px;color:#555;font-size:13px">Nessun elemento</div>';
    return;
  }

  const sorted = allItems
    .map((item, i) => ({ item, i }))
    .sort((a, b) => (a.item.section - b.item.section) || (a.item.x - b.item.x));

  for (const { item } of sorted) {
    const row    = document.createElement('div');
    row.className = 'ent-item';

    const badge  = document.createElement('span');
    badge.className = 'ent-sec-badge';
    badge.textContent = `S${Number(item.section) + 1}`;

    const coords = document.createElement('span');
    coords.className = 'ent-coords';
    if (ent.subTab === 'collectibles') {
      coords.textContent = `x:${Math.round(item.x)}  y:${Math.round(item.y || 0)}`;
    } else {
      const tInfo = ENT_ENEMY_TYPES.find(t => t.key === item.type) || ENT_ENEMY_TYPES[0];
      coords.innerHTML  = `<span style="color:${tInfo.color}">${tInfo.label}</span>  x:${Math.round(item.x)}`;
    }

    const rmBtn  = document.createElement('button');
    rmBtn.className = 'ent-remove';
    rmBtn.textContent = '×';
    rmBtn.title = 'Rimuovi';
    rmBtn.addEventListener('click', () => {
      const idx = allItems.indexOf(item);
      if (idx >= 0) { allItems.splice(idx, 1); markDirty(); }
      buildEntList();
      renderEntCanvas();
    });

    row.appendChild(badge);
    row.appendChild(coords);
    row.appendChild(rmBtn);
    list.appendChild(row);
  }
}

// Build level selector tabs
function buildEntLevelTabs() {
  const el = document.getElementById('ent-level-tabs');
  if (!el) return;
  el.innerHTML = '';
  LEVEL_CONFIGS.forEach((cfg, i) => {
    const btn = document.createElement('button');
    btn.className = 'ent-mini-tab' + (i === ent.levelIndex ? ' active' : '');
    btn.textContent = cfg.title;
    btn.addEventListener('click', () => {
      ent.levelIndex   = i;
      ent.sectionIndex = 0;
      buildEntLevelTabs();
      buildEntSectionTabs();
      buildEntList();
      renderEntCanvas();
    });
    el.appendChild(btn);
  });
}

// Build section selector tabs
function buildEntSectionTabs() {
  const el = document.getElementById('ent-section-tabs');
  if (!el) return;
  el.innerHTML = '';
  const count = state.levels[ent.levelIndex]?.segments?.length
    || LEVEL_CONFIGS[ent.levelIndex]?.segments?.length || 3;
  for (let i = 0; i < count; i++) {
    const btn = document.createElement('button');
    btn.className = 'ent-mini-tab' + (i === ent.sectionIndex ? ' active' : '');
    btn.textContent = String(i + 1);
    btn.addEventListener('click', () => {
      ent.sectionIndex = i;
      buildEntSectionTabs();
      renderEntCanvas();
    });
    el.appendChild(btn);
  }
}

// Build enemy-type selector tabs
function buildEntTypeTabs() {
  const el = document.getElementById('ent-type-tabs');
  if (!el) return;
  el.innerHTML = '';
  ENT_ENEMY_TYPES.forEach(type => {
    const btn = document.createElement('button');
    btn.className = 'ent-mini-tab' + (type.key === ent.enemyType ? ' active' : '');
    btn.textContent = type.label;
    btn.style.borderColor = type.color;
    btn.addEventListener('click', () => {
      ent.enemyType = type.key;
      buildEntTypeTabs();
    });
    el.appendChild(btn);
  });
}

// Switch gemme / nemici sub-tab
function switchEntSubTab(subTab) {
  ent.subTab = subTab;
  document.querySelectorAll('.ent-subtab').forEach(b =>
    b.classList.toggle('active', b.dataset.entSub === subTab)
  );
  const tg = document.getElementById('ent-type-group');
  if (tg) tg.style.display = subTab === 'enemies' ? 'flex' : 'none';
  buildEntList();
  renderEntCanvas();
}

// Initialise the entity editor
function initEntityEditor() {
  // Sub-tabs
  document.querySelectorAll('.ent-subtab').forEach(btn =>
    btn.addEventListener('click', () => switchEntSubTab(btn.dataset.entSub))
  );

  // Main tab button
  document.getElementById('tab-entities')?.addEventListener('click', () => switchMainTab('entities'));

  // Save
  document.getElementById('ent-save-btn')?.addEventListener('click', async () => {
    await saveTerrain();
  });

  // Clear section
  document.getElementById('ent-clear-btn')?.addEventListener('click', () => {
    const arr = entGetAll(ent.levelIndex, ent.subTab);
    const before = arr.length;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (Number(arr[i].section) === ent.sectionIndex) arr.splice(i, 1);
    }
    if (arr.length < before) markDirty();
    buildEntList();
    renderEntCanvas();
  });

  // Reset to defaults
  document.getElementById('ent-reset-btn')?.addEventListener('click', () => {
    if (!confirm('Riportare stelle e nemici di questo livello a come erano all\'inizio?')) return;
    const level = state.levels[ent.levelIndex];
    if (!level) return;
    level.collectibles = deepClone(DEFAULT_LEVEL_DATA[ent.levelIndex].collectibles);
    level.enemies = deepClone(DEFAULT_LEVEL_DATA[ent.levelIndex].enemies);
    markDirty();
    buildEntList();
    renderEntCanvas();
    const el = document.getElementById('ent-status');
    if (el) { el.textContent = 'Ripristinato: premi Salva per confermare'; setTimeout(() => { el.textContent = ''; }, 2000); }
  });

  // Canvas click: add or remove entity
  const canvas = document.getElementById('ent-canvas');
  canvas?.addEventListener('click', (e) => {
    const rect  = canvas.getBoundingClientRect();
    const px    = (e.clientX - rect.left)  * (ENT_CANVAS_W / rect.width);
    const py    = (e.clientY - rect.top)   * (ENT_CANVAS_H / rect.height);
    const secW  = entSectionWidth(ent.levelIndex);
    const worldX = px / ENT_CANVAS_W * secW;
    const gameY  = entToWorldY(py);

    const allItems = entGetAll(ent.levelIndex, ent.subTab);
    const secItems = entGetSection(ent.levelIndex, ent.sectionIndex, ent.subTab);

    // Check if clicking near an existing item (16px canvas-pixel radius)
    let hit = null;
    for (const item of secItems) {
      const icx = item.x / secW * ENT_CANVAS_W;
      const icy = ent.subTab === 'collectibles'
        ? entToCanvasY(Number(item.y) || 0)
        : entToCanvasY(entGroundY(item.x, ent.levelIndex, ent.sectionIndex));
      if (Math.hypot(px - icx, py - icy) < 16) { hit = item; break; }
    }

    if (hit) {
      const idx = allItems.indexOf(hit);
      if (idx >= 0) allItems.splice(idx, 1);
    } else {
      if (ent.subTab === 'collectibles') {
        allItems.push({ section: ent.sectionIndex, x: Math.round(worldX), y: Math.round(gameY) });
      } else {
        allItems.push({ section: ent.sectionIndex, x: Math.round(worldX), type: ent.enemyType });
      }
    }
    markDirty();
    buildEntList();
    renderEntCanvas();
  });

  // Build initial UI
  buildEntLevelTabs();
  buildEntSectionTabs();
  buildEntTypeTabs();
  buildEntList();
}

// ── Tab switching ─────────────────────────────────────

function switchMainTab(tab) {
  const panelTerrain  = document.getElementById('panel-terrain');
  const panelSprites  = document.getElementById('panel-sprites');
  const panelEntities = document.getElementById('panel-entities');
  const terrainCtrl   = document.getElementById('terrain-controls');
  const topbarDesc    = document.getElementById('topbar-desc');
  const tabTerrain    = document.getElementById('tab-terrain');
  const tabSprites    = document.getElementById('tab-sprites');
  const tabEntities   = document.getElementById('tab-entities');

  panelTerrain?.classList.add('panel-hidden');
  panelSprites?.classList.add('panel-hidden');
  panelEntities?.classList.add('panel-hidden');
  terrainCtrl?.classList.add('panel-hidden');
  tabTerrain?.classList.remove('active');
  tabSprites?.classList.remove('active');
  tabEntities?.classList.remove('active');

  if (tab === 'terrain') {
    panelTerrain?.classList.remove('panel-hidden');
    terrainCtrl?.classList.remove('panel-hidden');
    tabTerrain?.classList.add('active');
    if (topbarDesc) topbarDesc.textContent = 'Terreno: disegna la linea verde. Vuoto: trascina per aprire un buco. Ripara buco: trascina sopra il vuoto per richiuderlo. Poi premi Salva nel gioco.';
  } else if (tab === 'entities') {
    panelEntities?.classList.remove('panel-hidden');
    tabEntities?.classList.add('active');
    if (topbarDesc) topbarDesc.textContent = 'Tocca lo sfondo per aggiungere una stella o un nemico, tocca un elemento per toglierlo. Poi premi Salva.';
    buildEntLevelTabs();
    buildEntSectionTabs();
    buildEntTypeTabs();
    buildEntList();
    renderEntCanvas();
  } else {
    panelSprites?.classList.remove('panel-hidden');
    tabSprites?.classList.add('active');
    if (topbarDesc) topbarDesc.textContent = 'Visualizza, sostituisci e modifica pixel per pixel ogni sprite del gioco. Il gioco usa subito i disegni salvati.';
    buildEntityTabs();
    buildSpriteGrid();
  }
}

function initSpriteEditor() {
  // Category tabs
  document.querySelectorAll('.sp-cat-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      spriteState.activeCategory = btn.dataset.cat;
      spriteState.activeEntityId = SPRITE_CATALOG[btn.dataset.cat]?.[0]?.id || '';
      document.querySelectorAll('.sp-cat-tab').forEach(b => b.classList.toggle('active', b === btn));
      buildEntityTabs();
      buildSpriteGrid();
    });
  });

  // Main tabs
  document.getElementById('tab-terrain')?.addEventListener('click', () => switchMainTab('terrain'));
  document.getElementById('tab-sprites')?.addEventListener('click', () => switchMainTab('sprites'));
  document.getElementById('tab-entities')?.addEventListener('click', () => switchMainTab('entities'));

  // Pixel editor tools
  document.querySelectorAll('.pe-tool').forEach(btn => {
    btn.addEventListener('click', () => pixelEditor?.setTool(btn.dataset.tool));
  });

  // Color input
  document.getElementById('pe-color-input')?.addEventListener('input', (e) => {
    pixelEditor?.setColor(e.target.value);
    const cc = document.getElementById('pe-cur-color');
    if (cc) cc.style.background = e.target.value;
  });
  document.getElementById('pe-cur-color')?.addEventListener('click', () => {
    document.getElementById('pe-color-input')?.click();
  });

  // Undo / redo
  document.getElementById('pe-undo')?.addEventListener('click', () => pixelEditor?.undo());
  document.getElementById('pe-redo')?.addEventListener('click', () => pixelEditor?.redo());

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (!document.getElementById('panel-sprites')?.classList.contains('panel-hidden')) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); pixelEditor?.undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) { e.preventDefault(); pixelEditor?.redo(); }
    }
  });

  // Reset to original
  document.getElementById('pe-reset')?.addEventListener('click', async () => {
    if (!spriteState.editingKey) return;
    if (!confirm('Ripristinare lo sprite originale? Le modifiche salvate verranno cancellate.')) return;
    await removeSpriteOverride(spriteState.editingKey);
    await pixelEditor?.loadFromURL(await originalSource(spriteState.editingKey));
    const infoEl = document.getElementById('pe-info');
    if (infoEl) infoEl.textContent = pixelEditor?.imageSize || '';
  });

  // Save current edit
  document.getElementById('pe-save')?.addEventListener('click', async () => {
    if (!pixelEditor || !spriteState.editingKey) return;
    const dataURL = pixelEditor.toDataURL();
    if (!dataURL) return;
    await saveSpriteOverride(spriteState.editingKey, dataURL);
  });

  // Upload PNG replacement
  document.getElementById('pe-upload-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataURL = ev.target.result;
      if (!pixelEditor || !spriteState.editingKey) return;
      await pixelEditor.loadFromURL(dataURL, SOURCE_SECTION_WIDTH);
      const infoEl = document.getElementById('pe-info');
      if (infoEl) infoEl.textContent = pixelEditor.imageSize;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  // Download current sprite
  document.getElementById('pe-download')?.addEventListener('click', () => {
    if (!pixelEditor) return;
    const dataURL = pixelEditor.toDataURL();
    if (!dataURL) return;
    const a = document.createElement('a');
    a.href = dataURL;
    a.download = (spriteState.editingLabel || 'sprite').replace(/[^a-z0-9_]/gi, '_') + '.png';
    a.click();
  });
}

// ═══════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════

async function init() {
  showStorageMode();
  await loadLevelFiles();
  await loadOverridesFromStorage();
  for (let i = 0; i < LEVEL_CONFIGS.length; i++) {
    await loadBackgroundImages(i);
  }

  await loadInitialTerrain();
  setMode('terrain');
  setActiveLevel(0);

  initSpriteEditor();
  initEntityEditor();
}

init().catch((error) => {
  console.error(error);
  setStatus('Non riesco a caricare l\'editor: controlla la connessione e ricarica la pagina');
});

window.addEventListener('beforeunload', (event) => { if (state.dirty) event.preventDefault(); });
