import { audio } from './audio.js';
import { SHEETS, assetUrl, drawFrame, loadFrames, loadImage, loadStrip, migrateOverrides, preload } from './assets.js';
import { createControls } from './controls.js';
import { FX_SHEET, createFx, loadFx } from './fx.js';
import { createUi } from './ui.js';
import { load } from './storage.js';
import { checkUpdate, install, inviteSeen, offerInstall, pwa, startOffline, updateNow } from './pwa.js';
import { VERSION } from './version.js';
import { BAND_Y, GROUND_MARGIN, SCENE_HEIGHT, SOURCE_WIDTH, VIEW_SCALE, WORLD_SCALE, buildLevels, isScene, sceneBottom, sceneTop, sectionScale, sectionWidth } from './level-data.js';

// Misure del canvas: le decide layout() secondo lo schermo.
//   verticale    1080 di larghezza; barra in alto, mondo sotto, comandi fuori dal disegno
//   orizzontale  900 di altezza, larghezza quanto serve; mondo a tutto schermo, il resto ci galleggia sopra
let WIDTH = 1080;
let HEIGHT = 1440;
let wide = false;
let safe = { left: 0, right: 0, top: 0 };   // tacca e pausa, in pixel di canvas
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const ui = createUi(ctx);

const TALL_HUD = 188;
const TALL_PLAY = 1222;    // altezza del canvas in partita, in verticale
const WIDE_HEIGHT = 900;
const WIDE_EARTH = 36;     // terra scura in più sotto la scena: ci si appoggiano i pollici
let HUD_TOP = TALL_HUD;    // dove comincia il mondo
let GROUND_Y = 0;          // dove cade il suolo d'ingresso sul canvas
// Il mondo resta nelle sue unità (fisica, salti, nemici); l'inquadratura decide quanto se ne vede.
const ZOOM = VIEW_SCALE / WORLD_SCALE;
let VIEW_WIDTH = WIDTH / ZOOM;
const PARALLAX = 0.25;   // il cielo scorre a un quarto del fondale
const view = { x: 0, y: 0 };
const toScreenX = (x) => x * ZOOM - view.x;
const toScreenY = (y) => y * ZOOM - view.y;

// Effetti (fx.js): solo disegno, mai regole. `size` è la larghezza della cella in unità del mondo:
// 450 vale un pixel del foglio per pixel di canvas, la stessa grana dei personaggi.
const fx = createFx();
const hudFx = createFx();        // sopra la barra e i menu, in pixel di canvas: non si ferma con la partita
const spots = { star: { x: 0, y: 0 }, hearts: [], pop: 0 };   // dove la barra ha disegnato stella e cuori
const quiet = window.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };
const FX_VIEW = { x: toScreenX, y: toScreenY, k: ZOOM };
const PUSH_RADIUS = 380;         // Papà: fin dove arriva la spinta
const LAND_SPEED = 1100;         // più piano di così è un gradino, non un atterraggio
const SPRINT_SPEED = 1300;       // da qui la corsa lascia la scia, una volta per scatto
let sprinting = false;
let wings = null;

const palette = {
  hudLine: '#f39b19',
  gold1: '#ffec56',
  gold2: '#ff8e00',
  heart: '#ef4874',
  energy: '#56de61'
};

const GAME_SCREENS = {
  TITLE_SCREEN:     'titleScreen',
  CHARACTER_SELECT: 'characterSelect',
  PLAYING:          'playing',
  PAUSED:           'paused',
  GAMEOVER:         'gameover',
  WIN:              'win'
};

const stars = Array.from({ length: 34 }, (_, i) => ({
  x: 90 + ((i * 137) % 900),
  y: 390 + ((i * 89) % 520),
  s: (i % 3) + 1
}));

const LEVEL_BAND_Y = BAND_Y;
const LEVEL_EDGE_SOLID_GRACE = 220;
const FOLLOW_GAP = 112;  // distanza tra i membri della famiglia in fila
const LEDGE_GRAB = 130;  // salto arrivato un po' corto: ci si aggrappa comunque
const RUN_UP = 420;      // spazio per la rincorsa davanti a un punto di ripartenza
let LEVEL_SEGMENTS = [];
let LEVEL_SECTION_WIDTH = 0;
let START_LIVES = 5;
let INVULNERABLE_SECONDS = 2;
let terrainDefaults = null;
let terrainEdits = null;
let spriteEdits = null;

const DEFAULT_CONFIG = {
  game: {
    title: 'Family Game',
    subtitle: 'Una storia di famiglia',
    timerSeconds: 238,
    startMessage: 'Corri a destra e prendi le stelle',
    startLives: 5,
    invulnerableSeconds: 2,
    comboWindow: 2.5,
    winBonusMultiplier: 10,
    scoreMultiplier: 150,
    pickupOffsetMultiplier: 70,
    pickupRadiusMultiplier: 75
  },
  physics: {
    player: {
      walkAccel: 1500,
      runAccel: 2100,
      walkMaxSpeed: 950,
      runMaxSpeed: 1450,
      drag: 0.86,
      airAccel: 1500,
      airMaxSpeed: 1450,
      airDrag: 0.985,
      gravity: 4200,
      jumpVelocity: 2200,
      jumpForwardBoost: 220,
      coyoteTime: 0.08,
      jumpBufferTime: 0.12,
      fallResetYOffset: 260
    },
    follower: {
      drag: 0.82
    }
  },
  display: {
    width: 1080,
    height: 1440,
    sectionStartX: 220,
    sectionEndXOffset: 180,
    overlayFadeSpeed: 4,
    overlayMaxAlpha: 0.78
  },
  characters: [
    { id: 'dad', name: 'Papà', scale: 1.58, bob: 2.8, isPlayer: true },
    { id: 'mom', name: 'Mamma', scale: 1.52, bob: 2.2, isPlayer: false },
    { id: 'kid', name: 'Bimbo', scale: 1.40, bob: 2.6, isPlayer: false },
    { id: 'teen', name: 'Teen', scale: 1.54, bob: 2.3, isPlayer: false }
  ],
  formation: [
    { dx: 0, dy: 0 },
    { dx: 156, dy: 4 },
    { dx: 128, dy: 22 },
    { dx: 172, dy: 6 }
  ]
};

let config = structuredClone(DEFAULT_CONFIG);
let levelDefinitions = [];
const FAMILY = ['dad', 'mom', 'kid', 'teen'];
const ENEMIES = ['banditi', 'uomini_in_giacca', 'ragazzini_bulli'];
const sprites = {};
const enemySprites = {};

const ENEMY_TYPES = [
  {
    key: 'banditi',
    label: 'Banditi',
    sprite: 'banditi',
    scale: 1.68, renderScale: 6.1,
    bob: 2.0,
    speed: 330,
    aggroRange: 900,
    hitRadius: 90,
    attackWindup: 0.22,
    attackDuration: 0.42,
    attackCooldown: 0.55,
    attackImpactAt: 0.17,
    attackKnockback: 620
  },
  {
    key: 'uomini_in_giacca',
    label: 'Uomini in Giacca',
    sprite: 'uomini_in_giacca',
    scale: 1.81, renderScale: 6.2,
    bob: 1.8,
    speed: 280,
    aggroRange: 840,
    hitRadius: 98,
    attackWindup: 0.42,
    attackDuration: 0.66,
    attackCooldown: 0.95,
    attackImpactAt: 0.34,
    attackKnockback: 840
  },
  {
    key: 'ragazzini_bulli',
    label: 'Ragazzini Bulli',
    sprite: 'ragazzini_bulli',
    scale: 1.6, renderScale: 4.9,
    bob: 2.2,
    speed: 360,
    aggroRange: 780,
    hitRadius: 84,
    attackWindup: 0.16,
    attackDuration: 0.34,
    attackCooldown: 0.42,
    attackImpactAt: 0.11,
    attackKnockback: 560
  }
];

const levelBackgrounds = new Map();
const levelSkies = new Map();
let logoImage = null;

let lastTime = 0;

const controls = {
  left: false,
  right: false,
  run: false,
  jump: false,
  up: false,
  down: false,
  ability: false
};

// Abilità uniche per personaggio. cooldown 0 = abilità contestuale (legata al salto/caduta)
const ABILITIES = {
  dad:  { name: 'SPINTA',  cooldown: 3.5, color: '#32b4ea', hint: 'stordisce i nemici vicini' },
  mom:  { name: 'DOPPIO SALTO', cooldown: 0, color: '#ff6f91', hint: 'salta di nuovo mentre sei in aria' },
  kid:  { name: 'PLANATA', cooldown: 0, color: '#56de61', hint: 'tieni premuto il salto e plani' },
  teen: { name: 'SCATTO',  cooldown: 1.6, color: '#ffbf38', hint: 'uno sprint velocissimo in avanti' }
};
const GLIDE_MAX_FALL = 360;     // velocità di caduta massima durante la planata del Bimbo
const DASH_SPEED_MULT = 1.7;    // moltiplicatore velocità durante lo scatto del Teen
const DASH_DURATION = 0.18;
const FALL_GRAVITY_MULT = 1.55; // gravità extra durante la caduta (asimmetrica)
const JUMP_CUT_EXTRA   = 1.8;   // gravità extra quando si rilascia il salto prima del picco
const FAST_FALL_EXTRA  = 2.2;   // gravità extra premendo giù in aria

const game = {
  screen: GAME_SCREENS.TITLE_SCREEN,
  inputMode: window.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keys',
  prevScreen:      null,
  winBonus:        0,
  gemsCollected:   0,
  gameOverReason:  '',
  overlayAlpha:    0,
  overlayTimer:    0,
  selectedOptionIndex: 0,
  selectedCharacter: 'dad',
  score: 0,
  combo: 0,
  comboTimer: 0,
  comboWindow: 2.5,
  comboPulse: 0,
  completed: false,
  lives: 5,
  timer: 238,
  walkPhase: 0,
  cameraX: 0,
  currentLevelIndex: 0,
  currentSection: 0,
  checkpointX: 220,
  jumpLock: false,
  jumpBuffer: 0,
  message: '',
  messageTimer: 0,
  lastCheckpointSoundX: 220,
  family: [],
  collectibles: [],
  particles: [],
  enemies: [],
  enemyHitCooldown: 0,
  abilityCooldown: 0,
  doubleJumpUsed: false,
  dashTimer: 0,
  transition: null,
};

// Physics constants (computed from config in applyConfig)
let PLAYER_WALK_ACCEL = 1200;
let PLAYER_RUN_ACCEL = 1900;
let PLAYER_WALK_MAX_SPEED = 880;
let PLAYER_RUN_MAX_SPEED = 1480;
let PLAYER_DRAG = 0.86;
let AIR_ACCEL = 1500;
let AIR_MAX_SPEED = 2000;
let AIR_DRAG = 0.985;
let FOLLOWER_DRAG = 0.82;
let GRAVITY = 4200;
let JUMP_VELOCITY = 2200;
let JUMP_FORWARD_BOOST = 220;
let COYOTE_TIME = 0.08;
let JUMP_BUFFER_TIME = 0.12;
let FALL_RESET_Y_OFFSET = 260;
let FALL_RESET_Y = 1700; // dipende dall'area, vedi applySectionLayout
let SECTION_START_X = 220;
let SECTION_END_X_OFFSET = 180;
let SECTION_END_X = 0; // dipende dall'area
let OVERLAY_FADE_SPEED = 4;

let formation = [];

let characterOptions = [];

function mergeConfig(loadedConfig) {
  if (!loadedConfig) {
    return structuredClone(DEFAULT_CONFIG);
  }
  return {
    game: { ...DEFAULT_CONFIG.game, ...(loadedConfig.game || {}) },
    physics: {
      player: { ...DEFAULT_CONFIG.physics.player, ...(loadedConfig.physics?.player || {}) },
      follower: { ...DEFAULT_CONFIG.physics.follower, ...(loadedConfig.physics?.follower || {}) }
    },
    display: { ...DEFAULT_CONFIG.display, ...(loadedConfig.display || {}) },
    characters: Array.isArray(loadedConfig.characters) && loadedConfig.characters.length
      ? loadedConfig.characters
      : DEFAULT_CONFIG.characters,
    formation: Array.isArray(loadedConfig.formation) && loadedConfig.formation.length
      ? loadedConfig.formation
      : DEFAULT_CONFIG.formation,
    levels: Array.isArray(loadedConfig.levels) && loadedConfig.levels.length
      ? loadedConfig.levels
      : []
  };
}

function applyConfig(loadedConfig) {
  config = mergeConfig(loadedConfig);
  START_LIVES = Number(config.game.startLives) || DEFAULT_CONFIG.game.startLives;
  INVULNERABLE_SECONDS = Number(config.game.invulnerableSeconds) || DEFAULT_CONFIG.game.invulnerableSeconds;
  game.lives = START_LIVES;
  game.timer = Number(config.game.timerSeconds) || DEFAULT_CONFIG.game.timerSeconds;
  game.comboWindow = Number(config.game.comboWindow) || DEFAULT_CONFIG.game.comboWindow;
  game.winBonusMultiplier = Number(config.game.winBonusMultiplier) || DEFAULT_CONFIG.game.winBonusMultiplier;
  game.scoreMultiplier = Number(config.game.scoreMultiplier) || DEFAULT_CONFIG.game.scoreMultiplier;
  game.pickupOffsetMultiplier = Number(config.game.pickupOffsetMultiplier) || DEFAULT_CONFIG.game.pickupOffsetMultiplier;
  game.pickupRadiusMultiplier = Number(config.game.pickupRadiusMultiplier) || DEFAULT_CONFIG.game.pickupRadiusMultiplier;

  // Applica fisica player
  PLAYER_WALK_ACCEL = Number(config.physics.player.walkAccel) || DEFAULT_CONFIG.physics.player.walkAccel;
  PLAYER_RUN_ACCEL = Number(config.physics.player.runAccel) || DEFAULT_CONFIG.physics.player.runAccel;
  PLAYER_WALK_MAX_SPEED = Number(config.physics.player.walkMaxSpeed) || DEFAULT_CONFIG.physics.player.walkMaxSpeed;
  PLAYER_RUN_MAX_SPEED = Number(config.physics.player.runMaxSpeed) || DEFAULT_CONFIG.physics.player.runMaxSpeed;
  PLAYER_DRAG = Number(config.physics.player.drag) || DEFAULT_CONFIG.physics.player.drag;
  AIR_ACCEL = Number(config.physics.player.airAccel) || DEFAULT_CONFIG.physics.player.airAccel;
  AIR_MAX_SPEED = Number(config.physics.player.airMaxSpeed) || DEFAULT_CONFIG.physics.player.airMaxSpeed;
  AIR_DRAG = Number(config.physics.player.airDrag) || DEFAULT_CONFIG.physics.player.airDrag;
  GRAVITY = Number(config.physics.player.gravity) || DEFAULT_CONFIG.physics.player.gravity;
  JUMP_VELOCITY = Number(config.physics.player.jumpVelocity) || DEFAULT_CONFIG.physics.player.jumpVelocity;
  JUMP_FORWARD_BOOST = Number(config.physics.player.jumpForwardBoost) || DEFAULT_CONFIG.physics.player.jumpForwardBoost;
  COYOTE_TIME = Number(config.physics.player.coyoteTime) || DEFAULT_CONFIG.physics.player.coyoteTime;
  JUMP_BUFFER_TIME = Number(config.physics.player.jumpBufferTime) || DEFAULT_CONFIG.physics.player.jumpBufferTime;
  FALL_RESET_Y_OFFSET = Number(config.physics.player.fallResetYOffset) || DEFAULT_CONFIG.physics.player.fallResetYOffset;

  // Applica fisica follower
  FOLLOWER_DRAG = Number(config.physics.follower.drag) || DEFAULT_CONFIG.physics.follower.drag;

  // Applica display
  SECTION_START_X = Number(config.display.sectionStartX) || DEFAULT_CONFIG.display.sectionStartX;
  SECTION_END_X_OFFSET = Number(config.display.sectionEndXOffset) || DEFAULT_CONFIG.display.sectionEndXOffset;
  OVERLAY_FADE_SPEED = Number(config.display.overlayFadeSpeed) || DEFAULT_CONFIG.display.overlayFadeSpeed;

  formation = config.characters.map((character, index) => {
    const defaultFormation = DEFAULT_CONFIG.formation[index] || DEFAULT_CONFIG.formation[0];
    const placement = config.formation[index] || defaultFormation;
    return {
      key: character.id,
      dx: Number(placement.dx) || 0,
      dy: Number(placement.dy) || 0,
      sprite: character.id,
      scale: Number(character.scale) || 1.5,
      speed: Number(character.speed) || 1450,
      bob: Number(character.bob) || 2.5
    };
  });

  characterOptions = config.characters.map((character) => ({
    key: character.id,
    label: character.label || String(character.name || character.id).toUpperCase(),
    color: character.color || '#ffffff',
    description: character.description || '',
    stats: character.stats || [5, 5, 5, 5]
  }));
  characterOptions.push({
    key: 'family',
    label: 'FAMIGLIA',
    color: '#fff4ca',
    description: 'Tutti insieme, nessuno resta indietro',
    stats: [6, 6, 5, 6]
  });

  levelDefinitions = buildLevels(config, terrainDefaults, terrainEdits);
  game.levelCount = levelDefinitions.length;
  game.totalGems = levelDefinitions.reduce((total, level) => total + level.collectibles.length, 0);
}

// Testi volanti nel mondo (+1, COMBO, KO!): restano sempre dentro lo schermo.
function floatText(text, x, y, color, scale = 1) {
  const size = Math.round(30 * scale) + 8;
  ctx.save();
  ctx.font = `400 ${size}px "Press Start 2P", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  const half = ctx.measureText(text).width / 2 + 14;
  const cx = clamp(x, half, WIDTH - half);
  const cy = clamp(y, HUD_TOP + 10, HEIGHT - size - 10);
  ctx.lineWidth = Math.max(6, size * 0.26);
  ctx.strokeStyle = '#020816';
  ctx.strokeText(text, cx, cy);
  ctx.fillStyle = color;
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

function pixelRect(x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function approach(value, target, delta) {
  if (value < target) {
    return Math.min(value + delta, target);
  }
  return Math.max(value - delta, target);
}

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function setControlState(name, pressed) {
  if (!(name in controls)) return;
  controls[name] = pressed && game.screen === GAME_SCREENS.PLAYING;
  if (!controls[name]) return;
  if (name === 'jump') {
    // In aria lo stesso pulsante fa il secondo salto della Mamma
    const hero = game.family[0];
    if (getActiveKey() === 'mom' && !hero.grounded && !(hero.coyoteTimer > 0) && !game.doubleJumpUsed) triggerAbility();
    else game.jumpBuffer = JUMP_BUFFER_TIME;
  }
  if (name === 'ability') triggerAbility();
}

const touch = createControls({
  onControl: setControlState,
  onSwitch: () => cycleActiveCharacter(1),
  onResize: () => layout(),
  onTouch: () => { audio.init?.(); setInputMode('touch'); }
});

function bindPauseButton() {
  document.getElementById('pause-btn')?.addEventListener('click', () => {
    if (audio.init) audio.init();
    if (game.screen === GAME_SCREENS.PLAYING) setGameScreen(GAME_SCREENS.PAUSED);
  });
}

const MENUS = new Set([GAME_SCREENS.TITLE_SCREEN, GAME_SCREENS.CHARACTER_SELECT]);

// L'HTML attorno al canvas segue la schermata e il tipo di input.
function syncShell() {
  document.body.dataset.screen = game.screen;
  document.body.dataset.input = game.inputMode;
  document.getElementById('btn-switch').hidden = game.selectedCharacter !== 'family';
  layout();
}

// Margini di sicurezza (tacca, barra Home) in pixel CSS
function insets() {
  const style = getComputedStyle(document.documentElement);
  const read = (name) => parseFloat(style.getPropertyValue(name)) || 0;
  return { top: read('--st'), right: read('--sr'), bottom: read('--sb'), left: read('--sl') };
}

// Un posto solo decide misure e posizioni: canvas, barra e comandi. Vale per ogni schermo e ogni verso.
function layout() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const inset = insets();
  const frame = document.getElementById('frame');
  const bar = document.getElementById('bar');
  const panel = document.getElementById('touch');
  const place = (element, box) => { for (const [key, value] of Object.entries(box)) element.style[key] = value === null ? '' : `${Math.round(value)}px`; };
  const menu = MENUS.has(game.screen);
  wide = vw > vh * 1.08;
  document.body.classList.toggle('wide', wide);
  document.body.classList.toggle('tall', !wide);

  let width;
  let height;
  let w = vw;
  let h = vh;
  if (wide) {
    const aspect = clamp(vw / vh, 1.3, 2.4);
    w = Math.min(vw, vh * aspect);
    h = Math.min(vh, vw / aspect);
    height = WIDE_HEIGHT;
    width = Math.round(height * aspect);
    const left = (vw - w) / 2;
    const px = height / h;
    place(frame, { left, top: (vh - h) / 2, width: w, height: h });
    place(bar, { left: Math.max(left, inset.left) + 10, right: Math.max(left, inset.right) + 10, top: Math.max(8, inset.top), width: null });
    place(panel, { top: 0, height: vh });
    fitTouch(panel, vw, vh * 0.72, inset, touch.prefs.large ? 1.22 : 1);
    // In iPhone la tacca può stare da una parte o dall'altra: si lascia lo stesso spazio a entrambe
    const side = Math.max(0, Math.max(inset.left, inset.right) - left);
    safe = { left: side * px + 24, right: side * px + 24, top: Math.max(0, inset.top) * px, button: 68 * px };
  } else {
    const head = 48;
    const top = inset.top + 6 + head;
    const reserve = game.inputMode === 'touch' && !menu ? 176 + inset.bottom : 14 + inset.bottom;
    width = 1080;
    height = menu ? 1440 : TALL_PLAY;
    w = Math.min(vw - 16, (vh - top - reserve) * width / height);
    h = w * height / width;
    // Senza comandi sotto, il gioco sta al centro
    const spare = Math.max(0, vh - top - reserve - h);
    const y = top + (game.inputMode === 'touch' && !menu ? Math.min(spare * 0.12, 24) : spare * 0.4);
    place(frame, { left: (vw - w) / 2, top: y, width: w, height: h });
    place(bar, { left: (vw - w) / 2, top: y - head, width: w, right: null });
    const room = vh - (y + h) - 10;
    place(panel, { top: y + h + 10, height: room });
    fitTouch(panel, vw, room, inset, touch.prefs.large ? 1.35 : 1.12);
    safe = { left: 28, right: 28, top: 0, button: 0 };
  }
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    ctx.imageSmoothingEnabled = false;
  }
  WIDTH = width;
  HEIGHT = height;
  HUD_TOP = wide ? 0 : TALL_HUD;
  GROUND_Y = HEIGHT - (GROUND_MARGIN + (wide ? WIDE_EARTH : 0)) * VIEW_SCALE;
  VIEW_WIDTH = WIDTH / ZOOM;
  if (game.family.length) { applySectionLayout(game.currentSection); updateCamera(); }
}

// Grandezza dei comandi: quella chiesta, se ci sta. Una fila è larga 292 pixel, con Cambia sopra è alta 182.
function fitTouch(panel, width, height, inset, want) {
  const sides = 2 * (Math.max(inset.left, inset.right, 6) + 14);
  const room = height - Math.max(inset.bottom, 6);
  // Su un tablet le dita sono le stesse ma lo schermo è più lontano; su un telefono piccolo serve posto
  const screen = clamp(Math.min(window.innerWidth, window.innerHeight) / 390, 0.85, 1.5);
  const k = Math.min(want * screen, (width - sides) / 292, room / 182);
  panel.style.setProperty('--k', k.toFixed(3));
  panel.style.setProperty('--lift', `${wide ? 0 : Math.round(clamp((room - 182 * k) * 0.45, 0, 70))}px`);
}

// Safari dice le misure nuove un attimo dopo aver girato il telefono: si guarda anche più tardi.
let turnTimer = 0;
function onTurn() {
  const before = wide;
  layout();
  if (before !== wide) {
    touch.release();
    game.transition = null;
    // Girare il telefono toglie le dita dai comandi: la partita aspetta
    if (game.inputMode === 'touch') pauseIfPlaying();
  }
  clearTimeout(turnTimer);
  turnTimer = setTimeout(layout, 300);
}
window.addEventListener('resize', onTurn);
window.addEventListener('orientationchange', onTurn);

// Su Android la barra del browser mangia metà dello schermo in orizzontale. iPhone non lo permette: pazienza.
function askFullscreen() {
  if (!wide || game.inputMode !== 'touch' || document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {});
}

function setInputMode(mode) {
  if (game.inputMode === mode) return;
  game.inputMode = mode;
  syncShell();
}

function releaseControls() {
  touch.release();
  for (const name of Object.keys(controls)) controls[name] = false;
}

function showMessage(text, seconds = 2) {
  game.message = text;
  game.messageTimer = seconds;
}

function getLevelStars() {
  return { taken: game.collectibles.filter((item) => item.taken).length, total: game.collectibles.length };
}

// Raccoglie i fotogrammi di un personaggio per direzione e stato
async function loadCast(names, target) {
  const frames = await loadFrames(names, migrateOverrides(spriteEdits));
  for (const name of names) {
    const direction = (dir) => {
      const list = (state) => [1, 2, 3, 4, 5].map((i) => frames[`${name}/${state}_${dir}_${i}`]).filter(Boolean);
      const frame = key => frames[`${name}/${key}_${dir}`];
      return { idle: frame("idle"), breath: frame("breath"), charge: frame("charge"), impact: frame("impact"), stun: frame("stun"), walk: list('walk'), jump: list('jump') };
    };
    target[name] = { right: direction('right'), left: direction('left'), ready: true };
  }
}

async function loadLevelStrip(levelIndex, section) {
  const level = levelDefinitions[levelIndex];
  if (!level?.stripPaths[section]) return;
  const strips = levelBackgrounds.get(level.id) || [];
  levelBackgrounds.set(level.id, strips);
  const skies = levelSkies.get(level.id) || [];
  levelSkies.set(level.id, skies);
  // Prima il cielo: quando c'è la scena l'area è completa
  if (level.farPaths[section]) skies[section] ||= await loadImage(level.farPaths[section]);
  strips[section] ||= await loadStrip(level.id, section, level.stripPaths[section], migrateOverrides(spriteEdits));
}

async function loadJson(path) {
  const response = await fetch(assetUrl(path));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

async function loadEdits() {
  terrainDefaults = await loadJson('./assets/terrain.json');
  // Le modifiche fatte con l'editor hanno la precedenza
  [terrainEdits, spriteEdits] = await Promise.all([load('terrain'), load('sprites')]);
  game.edited = Boolean(terrainEdits || Object.keys(migrateOverrides(spriteEdits)).length);
}

function getSpriteFrame(sprite, member) {
  if (!sprite?.ready) {
    return null;
  }
  const direction = member.facing < 0 ? 'left' : 'right';
  const fallbackDirection = direction === 'left' ? 'right' : 'left';
  const states = sprite[direction]?.idle ? sprite[direction] : sprite[fallbackDirection];
  if (!states) {
    return null;
  }

  if (states.charge) {
    if (member.stunTimer > 0) return states.stun;
    if (member.action === 'attack') return member.attackTimer <= member.attackImpactAt ? states.impact : states.charge;
    // Nove pixel di appoggio per posa, indipendentemente dalla velocità.
    if (Math.abs(member.vx) > 30) return states.walk[Math.floor((member.stride || 0) / 9) % states.walk.length];
    return Math.floor((lastTime || 0) / 480) % 2 ? states.breath : states.idle;
  }
  if (!member.grounded) {
    const jumpFrames = states.jump.length ? states.jump : [states.idle];
    if (jumpFrames.length === 1) {
      return jumpFrames[0];
    }
    return member.vy < 0 ? jumpFrames[0] : jumpFrames[1] || jumpFrames[0];
  }

  if (Math.abs(member.vx) > 30 && states.walk.length) {
    const phase = game.walkPhase + member.bobPhase;
    // Use walk.length dynamically so animation works with any number of frames
    const frameIndex = Math.floor(phase * 8) % states.walk.length;
    return states.walk[frameIndex] || states.idle;
  }

  return states.idle;
}

function sampleTerrainSourceY(profile, sourceX) {
  const clampedX = clamp(sourceX, profile[0].x, profile[profile.length - 1].x);
  for (let i = 1; i < profile.length; i++) {
    const prev = profile[i - 1];
    const next = profile[i];
    if (clampedX <= next.x) {
      const span = next.x - prev.x || 1;
      const ratio = (clampedX - prev.x) / span;
      return prev.y + (next.y - prev.y) * ratio;
    }
  }
  return profile[profile.length - 1].y;
}

function getTerrainSurfaceAt(localX, section = game.currentSection) {
  const level = getCurrentLevelDefinition();
  const scale = sectionScale(level, section);
  const sourceX = localX / scale;
  // Oltre i bordi vale l'ultimo punto: ai lati di un'area non si cade mai
  const probe = clamp(sourceX, 0, SOURCE_WIDTH);
  const nearEnd = sourceX >= SOURCE_WIDTH - LEVEL_EDGE_SOLID_GRACE;
  if (!nearEnd && !level.solidSpans[section].some((span) => probe >= span.from && probe <= span.to)) {
    return null;
  }
  return LEVEL_BAND_Y + Math.round(sampleTerrainSourceY(level.terrainProfiles[section], probe) * scale);
}

function getTerrainYAt(localX, section = game.currentSection) {
  const level = getCurrentLevelDefinition();
  return getTerrainSurfaceAt(localX, section)
    ?? LEVEL_BAND_Y + Math.round(sampleTerrainSourceY(level.terrainProfiles[section], localX / sectionScale(level, section)) * sectionScale(level, section));
}

function getCurrentLevelDefinition(levelIndex = game.currentLevelIndex) {
  return levelDefinitions[clamp(levelIndex, 0, Math.max(0, levelDefinitions.length - 1))] || null;
}

// Larghezza dell'area e bordo destro dipendono dall'area in cui ci si trova.
function applySectionLayout(section) {
  const level = getCurrentLevelDefinition();
  LEVEL_SECTION_WIDTH = sectionWidth(level, section);
  SECTION_END_X = LEVEL_SECTION_WIDTH - SECTION_END_X_OFFSET;
  const segment = level.segments[section];
  const bottom = LEVEL_BAND_Y + sceneBottom(segment) * WORLD_SCALE;
  FALL_RESET_Y = bottom + 195 + FALL_RESET_Y_OFFSET;
  view.y = (LEVEL_BAND_Y + segment.ground * WORLD_SCALE) * ZOOM - GROUND_Y;
}

function seedEnemies() {
  const level = getCurrentLevelDefinition();
  game.enemies = level.enemies.filter((def) => def.section < level.segments.length).map((def) => {
    const type = ENEMY_TYPES.find((entry) => entry.key === def.type) || ENEMY_TYPES[0];
    const end = sectionWidth(level, def.section) - SECTION_END_X_OFFSET;
    const x = clamp(def.x, SECTION_START_X, end);
    const dir = Math.random() < 0.5 ? -1 : 1;
    return {
      section: def.section, x, y: getTerrainYAt(x, def.section),
      vx: 0, dir, facing: dir,
      speed: (type.speed + def.section * 18) * level.enemyPace,
      sprite: type.sprite, scale: type.scale, renderScale: type.renderScale,
      bobPhase: Math.random() * 6,
      grounded: true,
      type: type.key,
      attackDuration: type.attackImpactAt + (type.attackDuration - type.attackImpactAt) * level.enemyWindup,
      attackCooldownMax: type.attackCooldown * level.enemyWindup,
      attackImpactAt: type.attackImpactAt,
      attackKnockback: type.attackKnockback,
      aggroRange: type.aggroRange,
      patrolMin: Math.max(SECTION_START_X + 400, x - 800),
      patrolMax: Math.min(end, x + 800),
      minX: 140,
      maxX: end + 40,
      hitRadius: type.hitRadius,
      attackRange: type.hitRadius + 54,
      attackCooldown: 0, attackTimer: 0,
      damageDealt: false, action: 'idle', defeated: false, stunTimer: 0
    };
  });
}

function updateCamera() {
  game.cameraX = clamp(game.family[0].x - VIEW_WIDTH * 0.34, 0, Math.max(0, LEVEL_SECTION_WIDTH - VIEW_WIDTH));
  view.x = Math.round(game.cameraX * ZOOM);
}

function getActiveFormation() {
  if (game.selectedCharacter === 'family') {
    return formation;
  }
  const selected = formation.find((member) => member.key === game.selectedCharacter) || formation[0];
  return [{ ...selected, dx: 0, dy: 0 }];
}

// Personaggio attualmente controllato (sempre in testa al gruppo)
function getActiveKey() {
  return game.family[0]?.sprite || game.selectedCharacter;
}

// Cicla quale membro della famiglia è controllato (solo in modalità "famiglia")
function cycleActiveCharacter(direction = 1) {
  if (game.screen !== GAME_SCREENS.PLAYING || game.family.length <= 1) {
    return;
  }
  if (direction >= 0) {
    game.family.push(game.family.shift());   // il prossimo passa in testa
  } else {
    game.family.unshift(game.family.pop());
  }
  game.doubleJumpUsed = false;
  game.jumpLock = false;
  game.dashTimer = 0;
  const leader = game.family[0];
  const opt = characterOptions.find((o) => o.key === leader.sprite);
  spawnText(leader.x, leader.y - 340, (opt?.label || leader.sprite).toUpperCase(), opt?.color || '#fff4d6', 0.95);
  if (audio.checkpoint) audio.checkpoint();
}

// Due sbuffi bassi ai lati dei piedi: grandi atterrando, piccoli partendo.
function puffs(x, y, k) {
  for (const side of [-1, 1]) fx.play('atterra', { x: x + side * 62 * k, y: y - 14 * k, size: 150 * k, flip: side < 0, alpha: 0.85 });
}

// Planata del Bimbo: le ali restano finché plana.
function setWings(on, player) {
  if (on && !fx.live.includes(wings)) wings = fx.play('bimbo', { follow: player, y: -118, size: 470, layer: 'back' });
  if (!on && wings) { fx.stop(wings); wings = null; }
}

// La lanterna si accende dove si riparte: inizio di un'area, o ultimo punto sicuro dopo una caduta.
function lightLantern() {
  const x = game.family[0].x + 175;
  fx.play('lanterna', { x, y: getTerrainYAt(x), size: 330, layer: 'back' });
}

// Coriandoli ai lati, dietro ai pannelli: mai a tutto schermo, uno per volta.
function celebrate(bursts) {
  for (let i = 0; i < (quiet.matches ? 1 : bursts); i++) {
    // In verticale il riepilogo prende quasi tutta la larghezza: si resta sui bordi
    const side = game.screen === GAME_SCREENS.WIN && !wide ? 0.05 : 0.1 + (i % 3) * 0.09;
    const y = HUD_TOP + 150 + ((i * 197) % 5) * (HEIGHT - HUD_TOP) * 0.1;
    hudFx.play('festa', { x: WIDTH * (i % 2 ? 1 - side : side), y, size: 620, layer: 'festa', delay: 0.15 + i * 0.28 });
  }
}

function doShockwave(player) {
  const radius = PUSH_RADIUS;
  // Nel foglio l'anello arriva a 54 su 128: così si apre fin dove la spinta arriva davvero
  fx.play('papa', { x: player.x, y: player.y, size: radius * 128 / 54 });
  spawnText(player.x, player.y - 340, 'SPINTA!', ABILITIES.dad.color, 0.95);
  for (const enemy of game.enemies) {
    if (enemy.defeated || enemy.section !== game.currentSection) {
      continue;
    }
    if (Math.abs(enemy.x - player.x) < radius) {
      enemy.stunTimer = 2.2;
      enemy.attackTimer = 0;
      enemy.attackCooldown = 0;
      enemy.damageDealt = false;
      const kdir = Math.sign(enemy.x - player.x) || 1;
      enemy.vx = kdir * 1000;
      spawnText(enemy.x, enemy.y - 300, 'STUN', '#bfe7ff', 0.7);
    }
  }
  if (audio.fall) audio.fall();
}

// Attiva l'abilità del personaggio controllato (chiamata sul fronte di pressione)
function triggerAbility() {
  if (game.screen !== GAME_SCREENS.PLAYING) {
    return;
  }
  const player = game.family[0];
  if (!player) {
    return;
  }
  const key = getActiveKey();

  if (key === 'dad') {
    if (game.abilityCooldown > 0) return;
    doShockwave(player);
    game.abilityCooldown = ABILITIES.dad.cooldown;
  } else if (key === 'teen') {
    if (game.abilityCooldown > 0) return;
    const dir = player.facing || 1;
    player.vx = dir * PLAYER_RUN_MAX_SPEED * DASH_SPEED_MULT;
    game.dashTimer = DASH_DURATION;
    fx.play('teen', { x: player.x, y: player.y, size: 690, flip: dir < 0, speed: 1.4 });
    sprinting = true;
    game.abilityCooldown = ABILITIES.teen.cooldown;
    spawnText(player.x, player.y - 340, 'SCATTO!', ABILITIES.teen.color, 0.9);
    if (audio.jump) audio.jump();
  } else if (key === 'mom') {
    // Doppio salto: solo a mezz aria e non ancora usato
    if (!player.grounded && !game.doubleJumpUsed) {
      player.vy = -JUMP_VELOCITY * 0.92;
      game.doubleJumpUsed = true;
      fx.play('mamma', { x: player.x, y: player.y + 30, size: 360, layer: 'back' });
      for (const m of game.family) {
        if (m !== player && !m.grounded) m.vy = -JUMP_VELOCITY * 0.85;
      }
      spawnText(player.x, player.y - 340, 'DOPPIO SALTO!', ABILITIES.mom.color, 0.85);
      if (audio.jump) audio.jump();
    }
  }
  // 'kid' (PLANATA) è gestita nel loop di gravità finché controls.ability è premuto
}

function createFamilyMember(def, x, sectionIndex, index) {
  return {
    x,
    y: getTerrainYAt(x, sectionIndex),
    vx: 0,
    vy: 0,
    airX: x,
    grounded: true,
    coyoteTimer: 0,
    facing: 1,
    sprite: def.sprite,
    scale: def.scale,
    bobPhase: index * 1.3,
    groundOffset: 0
  };
}

// Si rinasce sull'ultimo punto sicuro: a terra, con spazio per la rincorsa e un attimo di tregua.
function placeFamilyAt(x, section) {
  game.currentSection = section;
  applySectionLayout(section);
  const activeFormation = getActiveFormation();
  const order = game.family.map((member) => member.sprite);
  game.family = activeFormation.map((def, index) => createFamilyMember(def, clamp(x - index * FOLLOW_GAP, 140, SECTION_END_X), section, index));
  // chi era in testa resta in testa
  if (order.length === game.family.length) game.family.sort((a, b) => order.indexOf(a.sprite) - order.indexOf(b.sprite));
  game.family.forEach((member, i) => { member.x = clamp(x - i * FOLLOW_GAP, 140, SECTION_END_X); member.y = getTerrainYAt(member.x, section); });
  game.jumpLock = false;
  game.jumpBuffer = 0;
  game.dashTimer = 0;
  updateCamera();
}

function respawnFamilyAtCheckpoint() {
  placeFamilyAt(game.checkpointX, game.currentSection);
  game.enemyHitCooldown = INVULNERABLE_SECONDS;
  game.lastCheckpointSoundX = game.checkpointX;
  showMessage('Riprova con un salto');
  lightLantern();
}

// Un punto è sicuro se davanti c'è terreno per la rincorsa e dietro non c'è il vuoto.
function isSafeCheckpoint(x) {
  for (let d = -120; d <= RUN_UP; d += 40) {
    if (getTerrainSurfaceAt(x + d) === null) return false;
  }
  return true;
}

// Dopo il game over si riparte dall'inizio dell'area raggiunta, con le stelle già prese.
function retryFromArea() {
  game.lives = START_LIVES;
  game.timer = Math.max(game.timer, Number(config.game.timerSeconds) / 2);
  game.combo = 0;
  game.comboTimer = 0;
  game.particles = [];
  fx.clear();
  game.abilityCooldown = 0;
  game.gameOverReason = '';
  placeFamilyAtSectionStart(game.currentSection);
  seedEnemies();
  game.enemyHitCooldown = INVULNERABLE_SECONDS;
  setGameScreen(GAME_SCREENS.PLAYING);
  showMessage(`Riparti dall'area ${game.currentSection + 1}`);
  lightLantern();
}

function loseLife(player) {
  game.lives -= 1;
  spawnText(player.x, player.y - 320, 'OOPS!', palette.heart);
  if (player.y <= FALL_RESET_Y) fx.play('colpito', { x: player.x, y: player.y - 150, size: 620 });
  hudFx.play('cuore', { follow: heartSpot(game.lives), size: 269 });
  audio.fall();
  if (game.lives > 0) return false;
  game.gameOverReason = 'lives';
  setGameScreen(GAME_SCREENS.GAMEOVER);
  return true;
}

function placeFamilyAtSectionStart(sectionIndex) {
  game.checkpointX = SECTION_START_X;
  placeFamilyAt(SECTION_START_X, sectionIndex);
}

function loadLevelState(levelIndex) {
  game.currentLevelIndex = clamp(levelIndex, 0, levelDefinitions.length - 1);
  const level = getCurrentLevelDefinition();
  LEVEL_SEGMENTS = level.segments;
  placeFamilyAtSectionStart(0);
  game.collectibles = level.collectibles.map((item) => ({ ...item, taken: false }));
  seedEnemies();
  showMessage(level.startMessage, 3);
}

// Passaggio d'area: l'ultima inquadratura sfuma nella nuova. Il suolo resta alla stessa altezza
// e le barre non si muovono, quindi cambia solo il paesaggio.
const lastView = document.createElement('canvas');
function dissolveFromHere() {
  drawWorld(performance.now());   // senza barre né messaggi, che restano fermi
  lastView.width = WIDTH;
  lastView.height = HEIGHT - HUD_TOP;
  lastView.getContext('2d').drawImage(canvas, 0, -HUD_TOP);
  fx.clear();
  game.transition = { progress: 0, duration: 0.5 };
}

function advanceToNextLevel() {
  if (game.currentLevelIndex + 1 >= levelDefinitions.length) {
    game.completed = true;
    setGameScreen(GAME_SCREENS.WIN);
    return;
  }
  dissolveFromHere();
  loadLevelState(game.currentLevelIndex + 1);
  for (let i = game.lives; i < START_LIVES; i++) hudFx.play('stella', { follow: heartSpot(i), size: 200, delay: 0.5 + i * 0.12 });
  game.lives = Math.max(game.lives, START_LIVES); // livello nuovo, cuori pieni
  lightLantern();
  celebrate(6);
  spawnText(game.cameraX + VIEW_WIDTH / 2, 720, 'NUOVO LIVELLO!', palette.energy, 1.1);
}

function setGameScreen(newScreen) {
  game.prevScreen = game.screen;
  game.screen = newScreen;
  game.overlayAlpha = 0;
  game.overlayTimer = 0;
  if (game.prevScreen === GAME_SCREENS.TITLE_SCREEN) inviteSeen();

  switch (newScreen) {
    case GAME_SCREENS.TITLE_SCREEN:
      game.overlayAlpha = 0;
      break;
    case GAME_SCREENS.WIN:
      game.winBonus = Math.round(game.timer) * game.winBonusMultiplier;
      audio.win();
      celebrate(12);
      break;
    case GAME_SCREENS.CHARACTER_SELECT:
      game.score = 0;
      game.gemsCollected = 0;
      game.lives = START_LIVES;
      game.completed = false;
      game.overlayAlpha = 0;
      checkUpdate();
      break;
    case GAME_SCREENS.PLAYING:
      if (game.prevScreen === GAME_SCREENS.CHARACTER_SELECT) {
        resetGame();
        lastTime = 0;
      }
      break;
  }

  if (newScreen !== GAME_SCREENS.PLAYING) releaseControls();
  syncShell();
}

function resetGame() {
  game.score = 0;
  game.gemsCollected = 0;
  game.winBonus = 0;
  game.gameOverReason = '';
  game.combo = 0;
  game.comboTimer = 0;
  game.comboPulse = 0;
  game.particles = [];
  game.enemies = [];
  game.enemyHitCooldown = 0;
  game.abilityCooldown = 0;
  game.doubleJumpUsed = false;
  game.dashTimer = 0;
  fx.clear();
  hudFx.clear();
  sprinting = false;
  controls.ability = false;
  game.completed = false;
  game.lives = START_LIVES;
  game.timer = Number(config.game.timerSeconds) || DEFAULT_CONFIG.game.timerSeconds;
  game.messageTimer = 0;
  game.lastCheckpointSoundX = SECTION_START_X;
  game.family = [];
  game.transition = null;
  loadLevelState(0);
  game.jumpLock = false;
  game.jumpBuffer = 0;
}

function confirmCharacterSelection() {
  if (audio.init) audio.init(); // Initialize audio on first interaction
  const selected = characterOptions[game.selectedOptionIndex] || characterOptions[0];
  game.selectedCharacter = selected.key;
  askFullscreen();
  setGameScreen(GAME_SCREENS.PLAYING);
}

function moveCharacterSelection(direction) {
  const count = characterOptions.length;
  game.selectedOptionIndex = (game.selectedOptionIndex + direction + count) % count;
}

// Dipinge un'area: cielo lontano, poi la scena. Le uniche immagini disegnate con lo smoothing.
//   camera  pixel del disegno a sinistra dell'inquadratura
//   k       pixel di canvas per pixel del disegno
//   groundY dove cade sullo schermo il suolo d'ingresso dell'area
function paintArea(level, section, camera, k, groundY) {
  const segment = level.segments[section];
  const scene = levelBackgrounds.get(level.id)?.[section];
  const far = levelSkies.get(level.id)?.[section];
  const y0 = groundY - segment.ground * k;            // riga 0 del disegno originale
  const top = y0 + sceneTop(segment) * k;
  const x = Math.round(-camera * k);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const sky = ctx.createLinearGradient(0, top, 0, y0 + segment.ground * k);
  [[0, '#4b2a5e'], [0.45, '#8f3f70'], [0.8, '#e8743f'], [1, '#1d1218']].forEach(([at, color]) => sky.addColorStop(at, color));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (far) {
    // Largo abbastanza per tutta la corsa, sempre appoggiato all'orizzonte
    const travel = Math.max(0, SOURCE_WIDTH * k - WIDTH) * PARALLAX;
    const zoom = Math.max(k / VIEW_SCALE, (WIDTH + travel) / far.width);
    ctx.drawImage(far, Math.round(x * PARALLAX), top + far.height * (k / VIEW_SCALE - zoom), far.width * zoom, far.height * zoom);
  }
  if (scene && isScene(scene)) ctx.drawImage(scene, x, top, SOURCE_WIDTH * k, SCENE_HEIGHT * k);
  else if (scene) ctx.drawImage(scene, x, y0, SOURCE_WIDTH * k, segment.sh * k); // riga ridisegnata con l'editor
  const end = top + SCENE_HEIGHT * k;
  if (end < HEIGHT) {
    const earth = ctx.createLinearGradient(0, end - 40, 0, end);
    earth.addColorStop(0, 'rgba(10, 5, 8, 0)');
    earth.addColorStop(1, '#0a0508');
    ctx.fillStyle = earth;
    ctx.fillRect(0, end - 40, WIDTH, HEIGHT - end + 40);
  }
  ctx.restore();
}

function drawSpriteMember(member, spriteAtlas = sprites) {
  const sprite = spriteAtlas[member.sprite];
  const frameImage = getSpriteFrame(sprite, member);
  if (!frameImage) {
    return;
  }
  const sourceWidth = frameImage.width;
  const sourceHeight = frameImage.height;
  // I vecchi disegni personalizzati hanno tele più alte di 56 px.
  const scale = (member.renderScale ? member.renderScale * 56 / sourceHeight : member.scale) * ZOOM;
  const w = Math.round(sourceWidth * scale);
  const h = Math.round(sourceHeight * scale);
  drawFrame(ctx, frameImage, Math.round(toScreenX(member.x) - w / 2), Math.round(toScreenY(member.y)) - h, w, h);
}

function drawParty(t) {
  // Lampeggia finché non può essere colpito di nuovo
  const blink = game.enemyHitCooldown > 0 && Math.floor(t / 90) % 2 === 0;
  ctx.globalAlpha = blink ? 0.35 : 1;
  // Chi guida si disegna per ultimo, davanti a tutti
  for (let i = game.family.length - 1; i >= 0; i--) {
    drawSpriteMember(game.family[i]);
  }
  ctx.globalAlpha = 1;
  // Indicatore sul personaggio controllato (solo in modalità famiglia)
  if (game.family.length > 1) {
    const leader = game.family[0];
    const opt = characterOptions.find((o) => o.key === leader.sprite);
    const color = opt?.color || '#ffd23f';
    const bob = Math.sin(t * 0.006) * 6;
    const x = toScreenX(leader.x);
    const y = toScreenY(leader.y - leader.scale * 150) - 30 + bob;
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = '#020816';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x + 18, y);
    ctx.lineTo(x, y + 22);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

function drawCollectible(item, t) {
  if (item.taken) {
    return;
  }
  const bob = Math.sin(t * 0.004 + item.x * 0.01) * 6;
  ui.icon('star', Math.round(toScreenX(item.x) - 23), Math.round(toScreenY(item.y) + bob - 23), 45);
}

function drawBar(x, y, w, h, ratio, fill, empty = '#14344d') {
  pixelRect(x, y, w, h, '#06162c');
  pixelRect(x + 4, y + 4, w - 8, h - 8, empty);
  pixelRect(x + 4, y + 4, Math.max(0, Math.round((w - 8) * clamp(ratio, 0, 1))), h - 8, fill);
}

function formatTimer(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
}

const progressRatio = () => clamp((game.family[0].x - SECTION_START_X) / Math.max(1, SECTION_END_X - SECTION_START_X), 0, 1);

function drawHUD() {
  let y;
  if (wide) y = drawWideHud();
  else y = drawTallHud();

  // Sotto la barra: prima il messaggio, poi la combo. Mai nello stesso posto.
  const cx = WIDTH / 2;
  if (game.messageTimer > 0 && game.screen === GAME_SCREENS.PLAYING) {
    ui.rect(cx - 350, y, 700, 82, 'rgba(2, 8, 22, .86)');
    ui.rect(cx - 350, y + 74, 700, 8, palette.hudLine);
    ui.text(game.message.toUpperCase(), { x: cx - 334, y: y + 2, w: 668, h: 70 }, { size: 44, color: '#fff7b8', align: 'center' });
    y += 94;
  }
  if (game.combo >= 2 && game.screen === GAME_SCREENS.PLAYING) {
    ui.text(`COMBO x${game.combo}`, { x: cx - 350, y, w: 700, h: 80 }, { size: 36 + game.comboPulse * 70, color: palette.gold1, align: 'center', font: 'pixel' });
  }
  if (game.inputMode === 'keys' && game.screen === GAME_SCREENS.PLAYING) drawKeysHelp();
}

function drawTallHud() {
  pixelRect(0, 0, WIDTH, HUD_TOP, '#020816');
  // La riga sotto la barra è anche la strada fatta nell'area
  drawBar(0, HUD_TOP - 18, WIDTH, 18, progressRatio(), '#ffbf38', '#3f3142');

  ui.text(`LIVELLO ${game.currentLevelIndex + 1}`, { x: 28, y: 14, w: 300, h: 74 }, { size: 56, color: '#bfe7ff' });
  ui.text(`AREA ${game.currentSection + 1} DI ${LEVEL_SEGMENTS.length}`, { x: 28, y: 96, w: 300, h: 56 }, { size: 42, color: '#fff7b8' });

  const stars = getLevelStars();
  const all = stars.taken >= stars.total;
  drawStarCount(356, 24);
  ui.text(`${stars.taken}/${stars.total}`, { x: 424, y: 14, w: 176, h: 74 }, { size: 58, color: '#ffe66d' });
  ui.text(all ? 'TUTTE!' : 'STELLE', { x: 350, y: 96, w: 230, h: 56 }, { size: 42, color: all ? '#8dff8f' : '#ffffff' });

  const hurry = game.timer < 30;
  ui.text(formatTimer(game.timer), { x: 612, y: 14, w: 160, h: 74 }, { size: 58, color: hurry ? '#ff7979' : '#ffffff', align: 'center' });
  ui.text('TEMPO', { x: 612, y: 96, w: 160, h: 56 }, { size: 42, color: hurry ? '#ff7979' : '#bfe7ff', align: 'center' });

  drawHearts(796, 34, 260);
  ui.text('VITE', { x: 790, y: 96, w: 260, h: 56 }, { size: 42, color: '#ff9db1' });
  return HUD_TOP + 16;
}

// A tutto schermo: due targhette agli angoli e il tempo al centro, il cielo resta libero
function drawWideHud() {
  const top = 16 + safe.top;
  const plate = (x, w) => ui.rect(x, top, w, 92, 'rgba(2, 8, 22, .62)');
  const left = safe.left;
  plate(left, 500);
  ui.text(`LIVELLO ${game.currentLevelIndex + 1}`, { x: left + 14, y: top + 2, w: 230, h: 46 }, { size: 40, color: '#bfe7ff' });
  ui.text(`AREA ${game.currentSection + 1} DI ${LEVEL_SEGMENTS.length}`, { x: left + 14, y: top + 42, w: 230, h: 40 }, { size: 34, color: '#fff7b8' });
  const stars = getLevelStars();
  drawStarCount(left + 262, top + 18);
  ui.text(`${stars.taken}/${stars.total}`, { x: left + 330, y: top + 8, w: 160, h: 74 }, { size: 56, color: stars.taken >= stars.total ? '#8dff8f' : '#ffe66d' });
  drawBar(left, top + 84, 500, 14, progressRatio(), '#ffbf38', '#3f3142');

  const heartsW = 250;
  const right = WIDTH - safe.right - safe.button - heartsW;
  plate(right - 12, heartsW + 12);
  drawHearts(right, top + 28, heartsW - 8);

  const cx = (left + 500 + right - 12) / 2;
  const hurry = game.timer < 30;
  plate(cx - 76, 152);
  ui.text(formatTimer(game.timer), { x: cx - 72, y: top + 8, w: 144, h: 74 }, { size: 56, color: hurry ? '#ff7979' : '#ffffff', align: 'center' });
  return top + 112;
}

const heartSpot = (i) => (spots.hearts[i] ||= { x: 0, y: 0 });

// La stella della barra: un piccolo balzo quando se ne prende una
function drawStarCount(x, y) {
  const size = 54 + (quiet.matches ? 0 : Math.ceil(spots.pop * 4) * 9);
  Object.assign(spots.star, { x: x + 27, y: y + 27 });
  ui.icon('star', x + 27 - size / 2, y + 27 - size / 2, size);
}

function drawHearts(x, y, w) {
  const total = Math.max(game.lives, START_LIVES);
  const slot = Math.min(56, w / total);
  for (let i = 0; i < total; i++) Object.assign(heartSpot(i), { x: x + i * slot + 21, y: y + 18 });
  for (let i = 0; i < total; i++) ui.icon('heart', x + i * slot, y, slot * 0.72, i < game.lives ? undefined : '#33283f');
}

// Con la tastiera non ci sono pulsanti sullo schermo: in basso i tasti e lo stato dell'abilità
function drawKeysHelp() {
  const ab = ABILITIES[getActiveKey()];
  const ready = !ab.cooldown || game.abilityCooldown <= 0;
  const y = HEIGHT - 62;
  const right = WIDTH - safe.right;
  ui.text(`F  ${ab.name}`, { x: right - 330, y, w: 330, h: 50 }, { size: 36, color: ready ? ab.color : '#7d8ba0', align: 'right' });
  if (!ready) drawBar(right - 330, y - 14, 330, 14, 1 - game.abilityCooldown / ab.cooldown, ab.color);
  const family = game.family.length > 1 ? '   Q E cambia' : '';
  ui.text(`← → muovi   Spazio salta   Maiusc corri${family}   Esc pausa`, { x: safe.left, y, w: WIDTH - safe.left - safe.right - 360, h: 50 }, { size: 34, color: '#cfc4f0' });
}

function syncAbilityButton() {
  const key = getActiveKey();
  const ab = ABILITIES[key];
  if (ab) touch.setAbility(key, ab.name, ab.color, ab.cooldown ? 1 - clamp(game.abilityCooldown / ab.cooldown, 0, 1) : 1);
}

// Disegna il personaggio più grande possibile dentro il riquadro, coi piedi sul fondo.
function drawSelectionSprite(spriteKey, box, maxScale = 2.4) {
  const frame = sprites[spriteKey]?.right?.idle;
  if (!frame) {
    return;
  }
  const w = frame.width || 1;
  const h = frame.height || 1;
  const scale = Math.min(maxScale, box.w / w, box.h / h);
  drawFrame(ctx, frame, box.x + (box.w - w * scale) / 2, box.y + box.h - h * scale, w * scale, h * scale);
}

function drawStatRows(option, x, y) {
  ['heart', 'sword', 'shield', 'boot'].forEach((icon, row) => {
    ui.icon(icon, x, y + row * 40, 28);
    for (let i = 0; i < 6; i++) {
      pixelRect(x + 44 + i * 20, y + 3 + row * 40, 15, 22, i < option.stats[row] ? '#56de61' : '#1c2937');
    }
  });
}

function drawCharacterCard(option, index, x, y, w, h) {
  const figure = h - 280;                 // spazio per il personaggio
  const stats = x + (w - 172) / 2;
  const selected = index === game.selectedOptionIndex;
  const edge = selected ? 10 : 5;
  pixelRect(x - edge, y - edge, w + edge * 2, h + edge * 2, selected ? '#ffe66d' : option.color);
  pixelRect(x, y, w, h, '#020816');
  pixelRect(x + 6, y + 6, w - 12, h - 12, selected ? '#1b3054' : '#07152a');
  ui.text(option.label, { x: x + 8, y: y + 10, w: w - 16, h: 60 }, { size: 42, color: option.color, align: 'center' });

  if (option.key === 'family') {
    // Quattro figure in due file, tutte dentro la carta
    const cw = (w - 28) / 2;
    const ch = figure / 2 + 6;
    [['mom', 0, 0], ['teen', 1, 0], ['dad', 0, 1], ['kid', 1, 1]].forEach(([key, col, row]) => {
      drawSelectionSprite(key, { x: x + 14 + col * cw, y: y + 82 + row * (figure - ch), w: cw, h: ch });
    });
  } else {
    drawSelectionSprite(option.key, { x: x + 12, y: y + 82, w: w - 24, h: figure }, 1.62);
  }

  pixelRect(x + 10, y + h - 186, w - 20, 172, 'rgba(0, 8, 18, 0.72)');
  drawStatRows(option, stats, y + h - 174);
  ui.buttons.push({ x, y, w, h, action: () => { game.selectedOptionIndex = index; } });
}

const TITLE_CAST = ['dad', 'mom', 'kid', 'teen'];

function drawTitleScreen(t) {
  const byTouch = game.inputMode === 'touch';
  const ground = wide ? 716 : 1112;
  const invited = pwa.newer || (pwa.invite && byTouch);
  const size = wide ? (invited ? 1.5 : 2) : 2.5;   // in orizzontale l'avviso sta sopra le teste, non davanti
  const step = wide ? Math.min(300, WIDTH * 0.2) : 230;
  paintArea(levelDefinitions[0], 0, wide ? 300 : 410, wide ? 2 : 2.3, ground);

  // La famiglia sul selciato: ogni tanto qualcuno salta di gioia
  const beat = Math.floor(t / 1500) % TITLE_CAST.length;
  const phase = (t % 1500) / 1500;
  TITLE_CAST.forEach((key, i) => {
    const jumping = i === beat && phase < 0.45;
    const states = sprites[key]?.right;
    const frame = jumping ? states?.jump[1] || states?.idle : states?.idle;
    if (!frame) return;
    const x = WIDTH / 2 + (i - 1.5) * step;
    const lift = jumping ? Math.sin((phase / 0.45) * Math.PI) * (wide ? 60 : 110) : 0;
    const w = frame.width * size;
    const h = frame.height * size;
    ctx.fillStyle = 'rgba(8, 4, 20, 0.35)';
    ctx.fillRect(x - 80 + lift * 0.2, ground - 8, 160 - lift * 0.4, 14);
    drawFrame(ctx, frame, Math.round(x - w / 2), Math.round(ground - h - lift), w, h);
  });

  // Logo originale, sul suo cartello, prolungato fino ai bordi
  const scale = wide ? 1.75 : 2.3;
  const w = 428 * scale;
  const h = 178 * scale;
  const top = wide ? 22 : 44;
  const side = Math.ceil((WIDTH - w) / 2) + 1;
  ctx.drawImage(logoImage, 0, 0, 1, 178, 0, top, side, h);
  ctx.drawImage(logoImage, 427, 0, 1, 178, WIDTH - side, top, side, h);
  ctx.drawImage(logoImage, (WIDTH - w) / 2, top, w, h);

  if (pwa.newer) drawUpdate({ x: WIDTH / 2 - 430, y: wide ? 344 : 486, w: 860, h: wide ? 104 : 148 });
  else if (invited) drawInvite();

  const foot = wide ? 744 : 1186;
  pixelRect(0, foot, WIDTH, HEIGHT - foot, '#020816');
  pixelRect(0, foot, WIDTH, 10, palette.hudLine);
  const glow = Math.sin(t * 0.004) > 0 ? '#1fae43' : '#168f35';
  const play = () => setGameScreen(GAME_SCREENS.CHARACTER_SELECT);
  const label = byTouch ? 'TOCCA PER GIOCARE' : 'PREMI INVIO PER GIOCARE';
  const hint = byTouch ? 'Trascina per correre, tocca dall\'altra parte per saltare' : 'Frecce per correre, Spazio per saltare';
  const version = game.edited ? `v${VERSION} modificata` : `v${VERSION}`;
  if (wide) {
    const bw = 560;
    const free = (WIDTH - bw) / 2 - safe.left - 24;
    ui.button(label, { x: (WIDTH - bw) / 2, y: 768, w: bw, h: 112 }, play, { size: 60, fill: glow });
    ui.text(hint, { x: safe.left, y: 768, w: free, h: 112 }, { size: 40, color: '#cfe6ff', lines: 3 });
    ui.text(version, { x: WIDTH - safe.right - free, y: 790, w: free, h: 62 }, { size: 38, color: '#cfc4f0', align: 'right' });
  } else {
    ui.button(label, { x: 110, y: 1218, w: 860, h: 122 }, play, { size: 68, fill: glow });
    ui.text(hint, { x: 28, y: 1356, w: game.edited ? 640 : 830, h: 62 }, { size: 42, color: '#cfe6ff' });
    ui.text(version, { x: game.edited ? 690 : 870, y: 1356, w: game.edited ? 362 : 182, h: 62 }, { size: 40, color: '#cfc4f0', align: 'right' });
  }
}

// Per i grandi, una volta sola. Non ferma nessuno: toccando altrove si gioca.
function drawInvite() {
  const button = pwa.invite === 'button';
  const text = button ? 'Per i grandi: metti il gioco sulla schermata Home' : 'Per i grandi: tocca Condividi, poi «Aggiungi alla schermata Home»';
  const w = wide ? Math.min(1240, WIDTH - safe.left - safe.right) : 1000;
  const x = (WIDTH - w) / 2;
  const y = wide ? 344 : 486;
  const h = wide ? 104 : 148;
  ui.panel(x, y, w, h, palette.hudLine);
  ui.text(text, { x: x + 24, y: y + 12, w: w - 314, h: h - 24 }, { size: 40, color: '#cfe6ff', lines: wide ? 2 : 3 });
  ui.button(button ? 'Aggiungi' : 'Ho capito', { x: x + w - 274, y: y + (h - 80) / 2, w: 250, h: 80 }, button ? install : inviteSeen, { size: 42, fill: '#3a2c63', edge: '#51407f' });
}

// Solo nel titolo e nella scelta dell'eroe: durante una partita non si vede e non succede niente.
function drawUpdate(box) {
  ui.panel(box.x, box.y, box.w, box.h, palette.energy);
  ui.text('Nuova versione pronta', { x: box.x + 24, y: box.y + 8, w: box.w - 334, h: box.h - 16 }, { size: 52, color: '#ffe66d' });
  ui.button('AGGIORNA', { x: box.x + box.w - 294, y: box.y + (box.h - 80) / 2, w: 270, h: 80 }, updateNow, { size: 46 });
}

function drawCharacterSelection() {
  const ground = wide ? 760 : 1180;
  paintArea(levelDefinitions[0], 0, 20, wide ? 2 : 2.3, ground);
  pixelRect(0, 0, WIDTH, HEIGHT, 'rgba(1, 6, 16, 0.42)');
  const cx = WIDTH / 2;
  // Le stesse parti, impilate: in orizzontale più basse e più larghe
  const at = wide
    ? { title: 14, titleH: 88, cards: 122, cardH: 472, gap: 24, info: 628, infoH: 124, foot: 772, footH: 112 }
    : { title: 70, titleH: 150, cards: 280, cardH: 560, gap: 20, info: 888, infoH: 260, foot: 1190, footH: 130 };
  if (!wide) pixelRect(0, 1240, WIDTH, HEIGHT - 1240, '#020816');

  if (pwa.newer) drawUpdate({ x: cx - 430, y: at.title, w: 860, h: at.titleH });
  else {
    ui.panel(cx - 430, at.title, 860, at.titleH, palette.hudLine);
    ui.text('SCEGLI IL TUO PERSONAGGIO', { x: cx - 406, y: at.title + 8, w: 812, h: at.titleH - 16 }, { size: 60, color: '#ffe66d', align: 'center' });
  }

  const count = characterOptions.length;
  const room = Math.min(1400, WIDTH - safe.left - safe.right);
  const cardW = wide ? Math.min(232, Math.floor((room - at.gap * (count - 1)) / count)) : 188;
  const startX = Math.round((WIDTH - (cardW * count + at.gap * (count - 1))) / 2);
  characterOptions.forEach((option, i) => drawCharacterCard(option, i, startX + i * (cardW + at.gap), at.cards, cardW, at.cardH));

  // Targhetta, statistiche e carta evidenziata leggono tutte lo stesso indice
  const selected = characterOptions[game.selectedOptionIndex];
  const ability = ABILITIES[selected.key];
  const color = selected.color;
  const pointerX = startX + game.selectedOptionIndex * (cardW + at.gap) + cardW / 2;
  for (let i = 0; i < 5; i++) pixelRect(pointerX - 6 - i * 6, at.info - 30 + i * 6, 12 + i * 12, 6, color);
  const about = ability ? `${ability.name}: ${ability.hint}` : 'Cambia eroe quando vuoi: ognuno ha la sua abilità';
  if (wide) {
    const w = Math.min(1240, room);
    const x = cx - w / 2;
    ui.panel(x, at.info, w, at.infoH, color);
    ui.text(selected.label, { x: x + 24, y: at.info + 14, w: 240, h: at.infoH - 28 }, { size: 56, color, align: 'center' });
    ui.text(selected.description, { x: x + 284, y: at.info + 12, w: w - 304, h: 50 }, { size: 38 });
    ui.text(about, { x: x + 284, y: at.info + 62, w: w - 304, h: 50 }, { size: 38, color: '#ffe66d' });
  } else {
    ui.panel(60, at.info, 960, at.infoH, color);
    ui.text(selected.label, { x: 90, y: 902, w: 900, h: 68 }, { size: 60, color, align: 'center' });
    ui.text(selected.description, { x: 90, y: 970, w: 900, h: 60 }, { size: 44, align: 'center' });
    ui.text(about, { x: 90, y: 1030, w: 900, h: 104 }, { size: 44, color: '#ffe66d', align: 'center', lines: 2 });
  }

  ui.button('GIOCA', { x: cx - 210, y: at.foot, w: 420, h: at.footH }, confirmCharacterSelection, { size: 68 });
  arrowButton('left', cx - 410, at.foot, at.footH, () => moveCharacterSelection(-1));
  arrowButton('right', cx + 270, at.foot, at.footH, () => moveCharacterSelection(1));
  if (game.inputMode === 'keys' && !wide) {
    ui.text('← → per cambiare, Invio per giocare', { x: 60, y: 1344, w: 960, h: 64 }, { size: 44, color: '#cfe6ff', align: 'center' });
  }
}

function arrowButton(icon, x, y, h, action) {
  const box = { x, y, w: 140, h };
  pixelRect(box.x, box.y, box.w, box.h, '#51407f');
  pixelRect(box.x + 8, box.y + 8, box.w - 16, box.h - 22, '#2f234d');
  ui.icon(icon, box.x + 42, box.y + (h - 70) / 2, 56);
  ui.buttons.push({ ...box, action });
}

function drawSparkles(t) {
  for (const s of stars) {
    const blink = Math.floor((t + s.x * 9) / 400) % 2;
    if (!blink) {
      continue;
    }
    pixelRect(s.x * WIDTH / 1080, HUD_TOP + 30 + (s.y - 390) * 0.6, s.s, s.s, '#ffe78c');
  }
}

function drawCollectibleLayer(t) {
  for (const item of game.collectibles) {
    if (item.section !== game.currentSection) {
      continue;
    }
    drawCollectible(item, t);
  }
}

function spawnText(x, y, text, color = palette.gold1, scale = 0.7) {
  game.particles.push({ x, y, text, color, vy: -180, life: 1.2, maxLife: 1.2, scale });
}

function spawnDeathParticles(x, y) {
  fx.play('nuvola', { x, y: y - 110, size: 400 });
  const colors = ['#ffe66d', '#ff5b78', '#ffffff', '#67d96b', '#bfe7ff', '#ffb43d'];
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 220 + Math.random() * 420;
    const life = 0.45 + Math.random() * 0.35;
    game.particles.push({
      type: 'pixel',
      x, y: y - 80,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 280,
      size: 9 + Math.random() * 10,
      color: colors[Math.floor(Math.random() * colors.length)],
      life, maxLife: life,
    });
  }
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.x += (p.vx || 0) * dt;
    p.y += p.vy * dt;
    if (p.type === 'pixel') p.vy += 1800 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function drawParticles() {
  ctx.save();
  for (const p of game.particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    if (p.type === 'pixel') {
      ctx.fillStyle = p.color;
      const s = Math.round(p.size * (0.4 + alpha * 0.6));
      ctx.fillRect(Math.round(toScreenX(p.x) - s / 2), Math.round(toScreenY(p.y) - s / 2), s, s);
    } else {
      floatText(p.text, toScreenX(p.x), toScreenY(p.y), p.color, p.scale);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawEnemy(enemy) {
  if (enemy.defeated || enemy.section !== game.currentSection) {
    return;
  }
  drawSpriteMember(enemy, enemySprites);
}

function drawEnemies() {
  for (const enemy of game.enemies) {
    if (enemy.defeated) {
      continue;
    }
    drawEnemy(enemy);
    if (enemy.stunTimer > 0 && enemy.section === game.currentSection) {
      const t = performance.now();
      const cx = toScreenX(enemy.x);
      const cy = toScreenY(enemy.y - enemy.renderScale * 56) - 12;
      for (let i = 0; i < 3; i++) {
        const a = t * 0.006 + (i * Math.PI * 2) / 3;
        ui.icon('star', cx + Math.cos(a) * 30 - 9, cy + Math.sin(a) * 10 - 9, 18, '#bfe7ff');
      }
    }
  }
}

function updateEnemies(dt, player) {
  game.enemyHitCooldown = Math.max(0, game.enemyHitCooldown - dt);

  for (const enemy of game.enemies) {
    if (enemy.defeated || enemy.section !== game.currentSection) {
      continue;
    }

    const dx = player.x - enemy.x;
    const playerClose = Math.abs(dx) < enemy.aggroRange;
    const desiredDir = Math.sign(dx || enemy.dir || 1);
    const surfaceY = getTerrainSurfaceAt(enemy.x, enemy.section);
    const enemyHeight = Math.max(118, (enemy.scale || 1) * 132);
    const enemyTop = enemy.y - enemyHeight;
    const stompY = enemyTop + enemyHeight * 0.22;
    const horizontalOverlap = Math.abs(dx) < Math.max(52, (enemy.scale || 1) * 58);

    if (horizontalOverlap && player.vy >= 0) {
      const playerWasAbove = (player.prevY ?? player.y) <= stompY;
      const playerIsLandingOnTop = player.y >= stompY - 24 && player.y <= stompY + 30;
      if (playerWasAbove && playerIsLandingOnTop) {
        enemy.defeated = true;
        player.vy = -JUMP_VELOCITY * 0.55;
        player.grounded = false;
        game.score += 2;
        spawnText(enemy.x, enemy.y - 320, 'KO!', palette.gold1, 0.9);
        spawnDeathParticles(enemy.x, enemy.y);
        audio.collectStar();
        continue;
      }
    }

    // Nemico stordito dall'onda d'urto del Papà: passivo, scivola e non attacca
    if (enemy.stunTimer > 0) {
      enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
      enemy.action = 'idle';
      enemy.x = clamp(enemy.x + enemy.vx * dt, enemy.minX, enemy.maxX);
      enemy.vx *= Math.pow(0.86, dt * 60);
      const stunSurfaceY = getTerrainSurfaceAt(enemy.x, enemy.section);
      if (stunSurfaceY !== null) {
        enemy.y = stunSurfaceY;
        enemy.grounded = true;
      }
      continue;
    }

    const tryStompOrDamage = () => {
      const hitRadius = enemy.attackRange || enemy.hitRadius;
      const canHit = game.enemyHitCooldown <= 0 && dist2(enemy, player) < hitRadius ** 2;
      if (!canHit) {
        return false;
      }

      const playerWasAbove = (player.prevY ?? player.y) <= enemy.y - 26;
      const playerIsLandingOnTop = player.y <= enemy.y + 30;
      const stomped = player.vy >= 0 && playerWasAbove && playerIsLandingOnTop;
      if (stomped) {
        enemy.defeated = true;
        player.vy = -JUMP_VELOCITY * 0.55;
        player.grounded = false;
        game.score += 2;
        spawnText(enemy.x, enemy.y - 320, 'KO!', palette.gold1, 0.9);
        spawnDeathParticles(enemy.x, enemy.y);
        audio.collectStar();
        return true;
      }

      enemy.damageDealt = true;
      game.enemyHitCooldown = INVULNERABLE_SECONDS;
      player.vx += (enemy.facing || enemy.dir || 1) * enemy.attackKnockback;
      player.vy = -720;
      player.grounded = false;
      loseLife(player);
      return true;
    };

    if (enemy.attackTimer > 0) {
      enemy.attackTimer = Math.max(0, enemy.attackTimer - dt);
      enemy.vx = 0;
      enemy.action = 'attack';
      enemy.facing = desiredDir;

      if (!enemy.damageDealt && enemy.attackTimer <= enemy.attackImpactAt) {
        if (tryStompOrDamage()) {
          if (enemy.defeated) {
            continue;
          }
          if (game.screen !== GAME_SCREENS.PLAYING) {
            return;
          }
        }
      }

      if (enemy.attackTimer <= 0) {
        enemy.attackCooldown = enemy.attackCooldownMax;
        enemy.damageDealt = false;
        enemy.action = 'idle';
      }
      continue;
    }

    if (enemy.attackCooldown > 0) {
      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.vx = 0;
      enemy.action = 'idle';
      enemy.facing = desiredDir;
      if (surfaceY !== null) {
        enemy.y = surfaceY;
        enemy.grounded = true;
      }
      continue;
    }

    const lookAheadX = enemy.x + enemy.dir * 70;
    const hasGroundAhead = getTerrainSurfaceAt(lookAheadX, enemy.section) !== null;

    if (!hasGroundAhead) {
      enemy.dir *= -1;
    } else if (playerClose) {
      enemy.dir = desiredDir;
    } else if (enemy.x <= enemy.patrolMin) {
      enemy.dir = 1;
    } else if (enemy.x >= enemy.patrolMax) {
      enemy.dir = -1;
    }
    enemy.facing = enemy.dir;

    const targetSpeed = enemy.dir * enemy.speed * (playerClose ? 1.18 : 0.72);
    const previousX = enemy.x;
    enemy.vx += (targetSpeed - enemy.vx) * Math.min(1, dt * 6);
    enemy.x = clamp(enemy.x + enemy.vx * dt, enemy.minX, enemy.maxX);

    const nextSurfaceY = getTerrainSurfaceAt(enemy.x, enemy.section);
    if (nextSurfaceY !== null) {
      enemy.stride = (enemy.stride || 0) + Math.abs(enemy.x - previousX) / enemy.renderScale;
      enemy.y = nextSurfaceY;
      enemy.grounded = true;
    } else {
      enemy.x -= enemy.vx * dt;
      enemy.vx = 0;
      enemy.dir *= -1;
      enemy.facing = enemy.dir;
      enemy.grounded = false;
    }

    // Chi è appena stato colpito ha il tempo di allontanarsi
    if (playerClose && game.enemyHitCooldown <= 0 && dist2(enemy, player) < (enemy.attackRange || enemy.hitRadius) ** 2) {
      enemy.attackTimer = enemy.attackDuration;
      enemy.damageDealt = false;
      enemy.vx = 0;
      enemy.action = 'attack';
      enemy.facing = desiredDir;
      player.vx *= 0.35;
    }
  }
}

function drawWorld(t) {
  paintArea(getCurrentLevelDefinition(), game.currentSection, view.x / VIEW_SCALE, VIEW_SCALE, GROUND_Y);

  drawCollectibleLayer(t);
  fx.draw(ctx, 'back', FX_VIEW);
  drawParty(t);
  drawEnemies();
  fx.draw(ctx, 'front', FX_VIEW);
  drawParticles();
}

function updateGame(dt) {
  if (game.transition) {
    game.transition.progress += dt / game.transition.duration;
    if (game.transition.progress >= 1) game.transition = null;
    updateParticles(dt);
    fx.update(dt);
    return;
  }

  // Aggiorna overlayAlpha per stati con overlay
  if (game.screen !== GAME_SCREENS.PLAYING &&
      game.screen !== GAME_SCREENS.CHARACTER_SELECT) {
    game.overlayTimer += dt;
    game.overlayAlpha = Math.min(1, game.overlayTimer * OVERLAY_FADE_SPEED);
  }
  // Freeze fisica per stati non-PLAYING
  if (game.screen !== GAME_SCREENS.PLAYING) {
    return;
  }
  if (game.completed) {
    return;
  }

  game.timer = Math.max(0, game.timer - dt);
  game.abilityCooldown = Math.max(0, game.abilityCooldown - dt);
  game.messageTimer = Math.max(0, game.messageTimer - dt);
  if (game.dashTimer > 0) game.dashTimer = Math.max(0, game.dashTimer - dt);
  if (game.comboTimer > 0) {
    game.comboTimer = Math.max(0, game.comboTimer - dt);
  } else {
    game.combo = 0;
  }
  game.comboPulse = Math.max(0, game.comboPulse - dt);
  updateParticles(dt);
  fx.update(dt);

  if (game.timer <= 0 && !game.completed) {
    game.gameOverReason = 'timer';
    setGameScreen(GAME_SCREENS.GAMEOVER);
    return;
  }

  const player = game.family[0];
  player.prevY = player.y;
  const inputX = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
  const jumpRequested = controls.jump || controls.up;
  const groundedBeforeMove = player.grounded;
  const groundAccel = controls.run ? PLAYER_RUN_ACCEL : PLAYER_WALK_ACCEL;
  const groundMaxSpeed = controls.run ? PLAYER_RUN_MAX_SPEED : PLAYER_WALK_MAX_SPEED;
  const accel = groundedBeforeMove ? groundAccel : AIR_ACCEL;
  // In aria si va veloci quanto a terra: saltare non è più un acceleratore nascosto
  const maxSpeed = Math.min(groundMaxSpeed, AIR_MAX_SPEED);
  const drag = Math.pow(groundedBeforeMove ? PLAYER_DRAG : AIR_DRAG, dt * 60);

  if (!jumpRequested) {
    game.jumpLock = false;
  }
  game.jumpBuffer = Math.max(0, game.jumpBuffer - dt);
  player.coyoteTimer = Math.max(0, (player.coyoteTimer || 0) - dt);

  const targetSpeed = inputX * maxSpeed;
  if (inputX !== 0) {
    player.vx = approach(player.vx, targetSpeed, accel * dt);
  } else {
    player.vx *= drag;
  }
  player.vx = clamp(player.vx, -maxSpeed, maxSpeed);

  // Scatto del Teen: mantiene una velocità oltre il limite normale per la durata dello scatto
  if (game.dashTimer > 0) {
    player.vx = (player.facing || 1) * PLAYER_RUN_MAX_SPEED * DASH_SPEED_MULT;
  }

  player.x += player.vx * dt;
  player.x = clamp(player.x, 140, LEVEL_SECTION_WIDTH - 140);
  if (Math.abs(player.vx) > 5) {
    player.facing = player.vx < 0 ? -1 : 1;
  }
  game.walkPhase += dt * (Math.abs(player.vx) / 120 + 0.2);

  updateCamera();

  const speed = Math.abs(player.vx);
  if (!sprinting && speed > SPRINT_SPEED && player.grounded) {
    sprinting = true;
    if (!quiet.matches) fx.play('scia', { x: player.x, y: player.y, size: 620, flip: player.vx < 0, alpha: 0.8 });
  } else if (sprinting && speed < SPRINT_SPEED * 0.7) sprinting = false;

  const playerSurfaceY = getTerrainSurfaceAt(player.x, game.currentSection);
  if (groundedBeforeMove && playerSurfaceY === null && player.vy >= 0) {
    player.coyoteTimer = COYOTE_TIME;
  }

  if (game.jumpBuffer > 0 && (player.grounded || player.coyoteTimer > 0) && !game.jumpLock) {
    for (const member of game.family) {
      if (member.grounded || member === player) {
        member.vy = -JUMP_VELOCITY;
        member.grounded = false;
        member.coyoteTimer = 0;
        member.vx += inputX * JUMP_FORWARD_BOOST;
      }
    }
    puffs(player.x, player.y, 0.62);
    game.jumpLock = true;
    game.jumpBuffer = 0;
    audio.jump();
  }

  const activeFormation = getActiveFormation();
  for (let i = 1; i < game.family.length; i++) {
    const leader = game.family[i - 1];
    const member = game.family[i];
    // In fila dietro chi guida: prima camminavano davanti e finivano nel vuoto per primi
    const speed = activeFormation[i].speed;
    const dx = leader.x - leader.facing * FOLLOW_GAP - member.x;
    member.vx += clamp(dx * 4, -speed, speed) * dt * 14;
    member.vx = clamp(member.vx, -speed, speed);
    member.vx *= Math.pow(FOLLOWER_DRAG, dt * 60);
    member.x += member.vx * dt;
    member.x = clamp(member.x, 140, LEVEL_SECTION_WIDTH - 140);
    member.facing = leader.facing;
  }

  // Vale anche in salto: prima chi saltava sul bordo usciva dallo schermo e restava bloccato
  if (player.x >= SECTION_END_X) {
    if (game.currentSection < LEVEL_SEGMENTS.length - 1) {
      dissolveFromHere();
      placeFamilyAtSectionStart(game.currentSection + 1);
      const last = game.currentSection === LEVEL_SEGMENTS.length - 1;
      showMessage(last ? 'Ultima area: arriva in fondo' : `Area ${game.currentSection + 1} di ${LEVEL_SEGMENTS.length}`);
      spawnText(game.cameraX + VIEW_WIDTH / 2, 720, 'AVANTI!', palette.energy, 1.2);
      lightLantern();
      return;
    }
    advanceToNextLevel();
    return;
  }

  // Planata del Bimbo: tieni premuto abilità mentre cadi per limitare la velocità di discesa
  const jumpHeld = controls.jump || controls.up;
  const gliding = getActiveKey() === 'kid' && (controls.ability || jumpHeld) && !player.grounded && player.vy > 0;
  setWings(gliding, player);

  const effectiveGravity = (member) => {
    let g = GRAVITY;
    if (member.vy > 0) g *= FALL_GRAVITY_MULT;                              // caduta asimmetrica
    if (member === player) {
      if (!jumpHeld && member.vy < 0) g += GRAVITY * JUMP_CUT_EXTRA;        // taglia il salto
      if (controls.down && !gliding && !member.grounded && member.vy >= -200) {
        g += GRAVITY * FAST_FALL_EXTRA;                                      // fast-fall
      }
    }
    return g;
  };

  let needsRespawn = false;
  for (const member of game.family) {
    let surfaceY = getTerrainSurfaceAt(member.x, game.currentSection);
    if (surfaceY !== null && !member.grounded && member.y > surfaceY + LEDGE_GRAB) {
      // Caduto nel vuoto oltre l'appiglio: la parete ferma, non riporta su
      member.x = member.airX;
      member.vx = 0;
      surfaceY = getTerrainSurfaceAt(member.x, game.currentSection);
    }
    member.airX = member.x;
    if (surfaceY !== null) {
      member.vy += effectiveGravity(member) * dt;
      if (gliding && member === player && member.vy > GLIDE_MAX_FALL) {
        member.vy = GLIDE_MAX_FALL;
      }
      member.y += member.vy * dt;
      if (member.y >= surfaceY + (member.groundOffset || 0)) {
        if (member === player && !member.grounded && member.vy > LAND_SPEED) puffs(member.x, surfaceY, 1);
        member.y = surfaceY + (member.groundOffset || 0);
        member.vy = 0;
        member.grounded = true;
        member.coyoteTimer = 0;
        if (member === player) {
          game.doubleJumpUsed = false;
        }
      } else {
        member.grounded = false;
      }
      if (member === player && surfaceY !== null && member.grounded) {
        if (isSafeCheckpoint(member.x)) game.checkpointX = member.x;
        if (Math.abs(member.x - game.lastCheckpointSoundX) > 360) {
          game.lastCheckpointSoundX = member.x;
          audio.checkpoint();
        }
      }
    } else {
      member.grounded = false;
      member.vy += effectiveGravity(member) * dt;
      if (gliding && member === player && member.vy > GLIDE_MAX_FALL) {
        member.vy = GLIDE_MAX_FALL;
      }
      member.y += member.vy * dt;
    }
    if (member.y > FALL_RESET_Y) {
      if (member === player) {
        needsRespawn = true;
      } else if (player.grounded) {
        // Chi segue e cade torna in fila: la caduta costa una vita solo a chi guida
        member.x = player.x;
        member.airX = player.x;
        member.y = player.y;
        member.vx = 0;
        member.vy = 0;
      }
    }
  }

  updateEnemies(dt, player);
  if (game.screen !== GAME_SCREENS.PLAYING) {
    return;
  }

  if (needsRespawn) {
    if (loseLife(player)) return;
    respawnFamilyAtCheckpoint();
    return;
  }

  for (const item of game.collectibles) {
    if (item.taken || item.section !== game.currentSection) {
      continue;
    }
    const pickupOffset = player.scale * game.pickupOffsetMultiplier;
    const pickupRadius = player.scale * game.pickupRadiusMultiplier;
    const playerPickup = { x: player.x, y: player.y - pickupOffset };
    if (dist2(item, playerPickup) < pickupRadius ** 2) {
      item.taken = true;
      fx.play('stella', { x: item.x, y: item.y, size: 450 });
      hudFx.play('stella', { follow: spots.star, size: 230 });
      spots.pop = 0.25;
      game.gemsCollected += 1;          // ← conta stelle fisiche
      game.comboTimer = game.comboWindow;
      game.combo += 1;
      game.comboPulse = 0.22;
      const multiplier = Math.min(game.combo, 5);
      game.score += multiplier;         // ← punteggio con bonus combo
      spawnText(player.x, player.y - 330, `+${multiplier}`, palette.gold1);
      if (game.combo >= 2) {
        spawnText(player.x, player.y - 430, `COMBO x${game.combo}!`, palette.gold2);
      }
      audio.collectStar();
      const stars = getLevelStars();
      if (stars.taken === stars.total) {
        showMessage('Tutte le stelle del livello!', 3);
        audio.win();
      }
    }
  }

}

function drawOverlay(alpha, color = '#000000') {
  ctx.save();
  ctx.globalAlpha = alpha * 0.78;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.globalAlpha = 1;
  ctx.restore();
}

// I tre pannelli sono scritti su un foglio di 1080 pixel e poi messi al centro dello schermo che c'è.
function sheet(height, draw) {
  const scale = Math.min(1, (HEIGHT - 24) / height);
  ui.within({ x: (WIDTH - 1080 * scale) / 2, y: (HEIGHT - height * scale) / 2, s: scale }, draw);
}

function drawPauseOverlay() {
  drawOverlay(game.overlayAlpha, '#000818');
  const stars = getLevelStars();
  const keys = game.inputMode === 'keys';
  const quiet = { fill: '#3a2c63', edge: '#51407f', size: 46 };
  sheet(880, () => {
    ui.panel(150, 0, 780, 424, palette.hudLine);
    ui.text('PAUSA', { x: 180, y: 16, w: 720, h: 90 }, { size: 56, color: '#bfe7ff', align: 'center', font: 'pixel' });
    resultRow('Stelle', `${stars.taken} / ${stars.total}`, 108, '#ffd23f');
    resultRow('Tempo', formatTimer(game.timer), 182, '#ffffff');
    resultRow('Punti', String(game.score * game.scoreMultiplier), 256, '#ffe66d');
    resultRow('Vite', String(Math.max(0, game.lives)), 330, '#ff9db1');
    ui.button(keys ? 'RIPRENDI (Esc)' : 'RIPRENDI', { x: 150, y: 448, w: 780, h: 130 }, () => { askFullscreen(); setGameScreen(GAME_SCREENS.PLAYING); }, { size: 60 });
    if (keys) {
      ui.text('← → muovi    Spazio salta    Maiusc corri    F abilità', { x: 150, y: 604, w: 780, h: 60 }, { size: 40, color: '#cfe6ff', align: 'center' });
    } else {
      // Due scelte, subito valide: da che parte sta il salto e quanto sono grandi i comandi
      ui.button(touch.prefs.lefty ? 'Salto a sinistra' : 'Salto a destra', { x: 150, y: 602, w: 380, h: 120 }, () => touch.toggle('lefty'), quiet);
      ui.button(touch.prefs.large ? 'Comandi grandi' : 'Comandi normali', { x: 550, y: 602, w: 380, h: 120 }, () => touch.toggle('large'), quiet);
    }
    ui.button(keys ? 'TORNA AL MENU (R)' : 'TORNA AL MENU', { x: 150, y: 750, w: 780, h: 120 }, () => setGameScreen(GAME_SCREENS.CHARACTER_SELECT), quiet);
  });
}

function resultRow(label, value, y, color) {
  ui.text(label, { x: 200, y, w: 380, h: 72 }, { size: 52, color: '#bfe7ff' });
  ui.text(value, { x: 590, y, w: 290, h: 72 }, { size: 58, color, align: 'right' });
}

function drawGameOverOverlay() {
  drawOverlay(game.overlayAlpha, '#12001a');
  const keys = game.inputMode === 'keys';
  sheet(810, () => {
    ui.panel(110, 0, 860, 480, palette.heart);
    ui.text('CI SEI QUASI!', { x: 140, y: 26, w: 800, h: 110 }, { size: 56, color: '#ff8fa8', align: 'center', font: 'pixel' });
    ui.text(game.gameOverReason === 'timer' ? 'Il tempo è scaduto' : 'Hai finito le vite', { x: 140, y: 140, w: 800, h: 80 }, { size: 52, align: 'center' });
    resultRow('Stelle', `${game.gemsCollected} / ${game.totalGems}`, 250, '#ffd23f');
    resultRow('Punti', String(game.score * game.scoreMultiplier), 346, '#ffe66d');
    ui.button(`RIPROVA DALL'AREA ${game.currentSection + 1}${keys ? ' (Invio)' : ''}`, { x: 110, y: 530, w: 860, h: 140 }, retryFromArea, { size: 60 });
    ui.button(`TORNA AL MENU${keys ? ' (R)' : ''}`, { x: 150, y: 700, w: 780, h: 110 }, () => setGameScreen(GAME_SCREENS.CHARACTER_SELECT), { fill: '#3a2c63', edge: '#51407f', size: 48 });
  });
}

function drawWinOverlay() {
  drawOverlay(game.overlayAlpha, '#001208');
  hudFx.draw(ctx, 'festa');
  sheet(950, () => {
    ui.panel(110, 0, 860, 780, palette.energy);
    ui.text('MISSIONE', { x: 140, y: 26, w: 800, h: 90 }, { size: 60, color: palette.gold1, align: 'center', font: 'pixel' });
    ui.text('COMPLETATA!', { x: 140, y: 116, w: 800, h: 90 }, { size: 56, color: palette.energy, align: 'center', font: 'pixel' });
    const rating = game.gemsCollected >= game.totalGems ? 3 : game.gemsCollected >= Math.ceil(game.totalGems * 0.7) ? 2 : 1;
    for (let i = 0; i < 3; i++) {
      ui.icon('star', 330 + i * 150, 226, 108, i < rating ? undefined : '#334455');
    }
    const points = game.score * game.scoreMultiplier;
    resultRow('Stelle', `${game.gemsCollected} / ${game.totalGems}`, 370, '#ffd23f');
    resultRow('Punti', String(points), 458, '#ffe66d');
    resultRow('Bonus tempo', `+${game.winBonus}`, 546, '#8dff8f');
    ui.rect(200, 638, 680, 6, '#334455');
    resultRow('Totale', String(points + game.winBonus), 660, palette.gold2);
    ui.button(game.inputMode === 'keys' ? 'GIOCA ANCORA (Invio)' : 'GIOCA ANCORA', { x: 150, y: 820, w: 780, h: 130 }, () => setGameScreen(GAME_SCREENS.CHARACTER_SELECT), { size: 60 });
  });
}

function renderScene(t) {
  ui.beginFrame();
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.imageSmoothingEnabled = false;

  switch (game.screen) {
    case GAME_SCREENS.TITLE_SCREEN:
      drawTitleScreen(t);
      break;

    case GAME_SCREENS.CHARACTER_SELECT:
      drawCharacterSelection();
      break;

    case GAME_SCREENS.PLAYING:
      drawWorld(t);
      if (game.transition) {
        const p = game.transition.progress;
        ctx.globalAlpha = 1 - p * p * (3 - 2 * p);
        ctx.drawImage(lastView, 0, HUD_TOP);
        ctx.globalAlpha = 1;
      }
      hudFx.draw(ctx, 'festa');
      drawSparkles(t);
      drawHUD();
      break;

    case GAME_SCREENS.PAUSED:
      drawWorld(t);
      drawSparkles(t);
      drawHUD();
      drawPauseOverlay();
      break;

    case GAME_SCREENS.GAMEOVER:
      drawWorld(t);
      drawHUD();
      drawGameOverOverlay();
      break;

    case GAME_SCREENS.WIN:
      drawWorld(t);
      drawHUD();
      drawWinOverlay();
      break;
  }
  hudFx.draw(ctx, 'front');
}

function render(t) {
  const dt = lastTime ? Math.min(0.033, (t - lastTime) / 1000) : 0;
  lastTime = t;
  updateGame(dt);
  hudFx.update(dt);
  spots.pop = Math.max(0, spots.pop - dt);
  if (game.screen === GAME_SCREENS.PLAYING) syncAbilityButton();
  renderScene(t);
  requestAnimationFrame(render);
}

const KEY_CONTROLS = {
  arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
  arrowup: 'jump', w: 'jump', ' ': 'jump', arrowdown: 'down', s: 'down',
  shift: 'run', f: 'ability', k: 'ability'
};

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (audio.init) audio.init(); // l'audio parte solo dopo un gesto
  setInputMode('keys');
  const key = e.key.toLowerCase();
  const confirm = key === 'enter' || key === ' ';

  switch (game.screen) {
    case GAME_SCREENS.TITLE_SCREEN:
      if (key === 'tab' || key === 'shift' || e.repeat) return;
      e.preventDefault();
      setGameScreen(GAME_SCREENS.CHARACTER_SELECT);
      return;
    case GAME_SCREENS.CHARACTER_SELECT:
      if (KEY_CONTROLS[key] === 'left' || KEY_CONTROLS[key] === 'right') {
        e.preventDefault();
        moveCharacterSelection(KEY_CONTROLS[key] === 'left' ? -1 : 1);
      } else if (confirm && !e.repeat) {
        e.preventDefault();
        confirmCharacterSelection();
      }
      return;
    case GAME_SCREENS.PAUSED:
      if (e.repeat) return;
      if (key === 'escape' || key === 'p' || confirm) {
        e.preventDefault();
        setGameScreen(GAME_SCREENS.PLAYING);
      } else if (key === 'r') {
        setGameScreen(GAME_SCREENS.CHARACTER_SELECT);
      }
      return;
    case GAME_SCREENS.GAMEOVER:
    case GAME_SCREENS.WIN:
      // Mezzo secondo di respiro: chi sta martellando il salto non salta il riepilogo
      if (e.repeat || game.overlayTimer < 0.6) return;
      if (confirm || key === 'r') {
        e.preventDefault();
        ui.buttons[key === 'r' ? ui.buttons.length - 1 : 0]?.action();
      }
      return;
  }

  if (key === 'escape' || key === 'p') {
    e.preventDefault();
    if (!e.repeat) setGameScreen(GAME_SCREENS.PAUSED);
  } else if (key === 'e' || key === 'tab' || key === 'q') {
    e.preventDefault();
    if (!e.repeat) cycleActiveCharacter(key === 'q' ? -1 : 1);
  } else if (KEY_CONTROLS[key]) {
    e.preventDefault();
    if (!e.repeat) setControlState(KEY_CONTROLS[key], true);
  }
});

window.addEventListener('keyup', (e) => {
  const control = KEY_CONTROLS[e.key.toLowerCase()];
  if (control) setControlState(control, false);
});

window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') setInputMode('touch');
}, { capture: true });

// Telefonata, notifica, cambio app: la partita si ferma e nessun tasto resta premuto
function pauseIfPlaying() {
  releaseControls();
  if (game.screen === GAME_SCREENS.PLAYING) setGameScreen(GAME_SCREENS.PAUSED);
}
window.addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseIfPlaying(); });

let canvasTouch = null;
for (const end of ['pointerup', 'pointercancel']) window.addEventListener(end, () => { ui.pressed = null; });

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  if (audio.init) audio.init();
  canvasTouch = { id: event.pointerId, x: event.clientX, screen: game.screen };
  const rect = canvas.getBoundingClientRect();
  ui.pressed = { x: (event.clientX - rect.left) * (WIDTH / rect.width), y: (event.clientY - rect.top) * (HEIGHT / rect.height) };
});

// Un solo percorso per tutte le schermate: scorri per cambiare eroe, tocca per premere
canvas.addEventListener('pointerup', (event) => {
  const start = canvasTouch;
  canvasTouch = null;
  if (!start || start.id !== event.pointerId || start.screen !== game.screen) return;

  const dx = event.clientX - start.x;
  if (game.screen === GAME_SCREENS.CHARACTER_SELECT && Math.abs(dx) > 40) {
    moveCharacterSelection(dx < 0 ? 1 : -1);
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const button = ui.hit((event.clientX - rect.left) * (WIDTH / rect.width), (event.clientY - rect.top) * (HEIGHT / rect.height));
  if (button) {
    button.action();
    // Il pulsante risponde sotto il dito, anche se la schermata è già un'altra
    const now = canvas.getBoundingClientRect();
    hudFx.play('stella', { x: (event.clientX - now.left) * (WIDTH / now.width), y: (event.clientY - now.top) * (HEIGHT / now.height), size: 300 });
  }
  else if (game.screen === GAME_SCREENS.TITLE_SCREEN) setGameScreen(GAME_SCREENS.CHARACTER_SELECT);   // nel titolo si tocca ovunque
});

function loadFonts() {
  const wanted = ['800 40px "Baloo 2"', '400 40px "Press Start 2P"'].map((font) => document.fonts.load(font, 'Àè'));
  return Promise.race([Promise.all(wanted), new Promise((resolve) => setTimeout(resolve, 3000))]).catch(() => null);
}

const LOGO = './assets/ui/logo.webp';
let configData = null;

// Si comincia solo quando c'è tutto: nessuna attesa e nessuno scatto durante la partita.
async function start() {
  const bar = document.getElementById('load-bar');
  const say = document.getElementById('load-text');
  const again = document.getElementById('load-again');
  const show = (k, text) => { bar.style.width = `${Math.round(k * 100)}%`; say.textContent = text; };
  again.hidden = true;
  try {
    show(0, 'Arriva la famiglia');
    if (!configData) {
      await loadEdits();
      configData = await loadJson('./assets/config.json');
    }
    const fonts = loadFonts();
    applyConfig(configData);
    const custom = migrateOverrides(spriteEdits);
    const paths = [LOGO, FX_SHEET, ...SHEETS, ...levelDefinitions.flatMap((level) => [
      ...level.farPaths, ...level.stripPaths.filter((_, i) => !custom[`${level.id}/${i + 1}`])])];
    await preload(paths, (k) => show(k * 0.97, `Carico il gioco: ${Math.round(k * 100)}%`));
    show(0.98, 'Quasi pronti');
    [logoImage] = await Promise.all([
      loadImage(LOGO), loadCast(FAMILY, sprites), loadCast(ENEMIES, enemySprites), fonts, loadFx().then((library) => { fx.use(library); hudFx.use(library); }),
      ...levelDefinitions.flatMap((level, index) => level.stripPaths.map((_, section) => loadLevelStrip(index, section)))
    ]);
  } catch (error) {
    console.warn(error);
    say.textContent = 'Non riesco a caricare il gioco. Controlla la connessione.';
    again.hidden = false;
    return;
  }
  begin();
}

function begin() {
  bindPauseButton();
  resetGame();
  syncShell();
  document.getElementById('loading').remove();
  requestAnimationFrame(render);
  offerInstall();
  startOffline(() => MENUS.has(game.screen));
}

document.getElementById('load-again').addEventListener('click', start);
start();
