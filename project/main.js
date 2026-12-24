import { audio } from './audio.js';
import { createUi } from './ui.js';
import { VERSION } from './version.js';

const WIDTH = 1080;
const HEIGHT = 1440;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const ui = createUi(ctx);

// Il mondo si vede tra le due barre dell'interfaccia
const HUD_TOP = 188;
const HUD_BOTTOM = 1222;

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

const LEVEL_IMAGE_PATH = './level.png';
const DEFAULT_LEVEL_SEGMENTS = [
  { sy: 0, sh: 341 },
  { sy: 341, sh: 341 },
  { sy: 682, sh: 342 }
];
let LEVEL_SEGMENTS = DEFAULT_LEVEL_SEGMENTS.map((segment) => ({ ...segment }));
const LEVEL_SOURCE_SECTION_WIDTH = 1536;
let LEVEL_SOURCE_SECTION_HEIGHT = 341;
const LEVEL_GROUND_SOURCE_Y = 287;
const LEVEL_BAND_Y = 180;
const DEFAULT_LEVEL_BAND_HEIGHT = 1050;
let LEVEL_BAND_HEIGHT = DEFAULT_LEVEL_BAND_HEIGHT;
let LEVEL_SCALE = LEVEL_BAND_HEIGHT / LEVEL_SOURCE_SECTION_HEIGHT;
let LEVEL_SECTION_WIDTH = Math.round(LEVEL_SOURCE_SECTION_WIDTH * LEVEL_SCALE);
let WORLD_WIDTH = LEVEL_SECTION_WIDTH * LEVEL_SEGMENTS.length;
const SEGMENT_WIDTH = LEVEL_SECTION_WIDTH;
let GROUND_Y = LEVEL_BAND_Y + Math.round(LEVEL_GROUND_SOURCE_Y * LEVEL_SCALE) + 50;
const LEVEL_EDGE_SOLID_GRACE = 220;
const DEFAULT_TERRAIN_PROFILES = [
  [
    { x: 0, y: 298 },
    { x: 180, y: 298 },
    { x: 360, y: 299 },
    { x: 560, y: 299 },
    { x: 720, y: 304 },
    { x: 860, y: 309 },
    { x: 1040, y: 311 },
    { x: 1240, y: 304 },
    { x: 1400, y: 298 },
    { x: 1536, y: 297 }
  ],
  [
    { x: 0, y: 299 },
    { x: 180, y: 299 },
    { x: 360, y: 300 },
    { x: 540, y: 304 },
    { x: 700, y: 311 },
    { x: 860, y: 314 },
    { x: 1020, y: 312 },
    { x: 1180, y: 305 },
    { x: 1340, y: 298 },
    { x: 1536, y: 295 }
  ],
  [
    { x: 0, y: 297 },
    { x: 220, y: 297 },
    { x: 420, y: 297 },
    { x: 640, y: 299 },
    { x: 840, y: 301 },
    { x: 1020, y: 300 },
    { x: 1220, y: 298 },
    { x: 1380, y: 297 },
    { x: 1536, y: 296 }
  ]
];
const DEFAULT_TERRAIN_SOLID_SPANS = [
  [
    { from: 0, to: 1536 }
  ],
  [
    { from: 0, to: 560 },
    { from: 1120, to: 1536 }
  ],
  [
    { from: 0, to: 1536 }
  ]
];
const TERRAIN_STORAGE_KEY = 'familygame-terrain';

let TERRAIN_PROFILES = DEFAULT_TERRAIN_PROFILES.map((section) => section.map((point) => ({ ...point })));
let TERRAIN_SOLID_SPANS = DEFAULT_TERRAIN_SOLID_SPANS.map((section) => section.map((span) => ({ ...span })));

const DEFAULT_CONFIG = {
  game: {
    title: 'Family Game',
    subtitle: 'Una storia di famiglia',
    totalGems: 10,
    timerSeconds: 238,
    startMessage: 'Corri a destra e prendi le stelle',
    startLives: 3,
    comboWindow: 2.5,
    energyDepletionRate: 0.03,
    energyRecoveryPerGem: 1,
    energyLossOnFall: 1,
    winBonusMultiplier: 10,
    scoreMultiplier: 150,
    pickupOffsetMultiplier: 70,
    pickupRadiusMultiplier: 75,
    floatingTextOffsetMultiplier: 150
  },
  physics: {
    player: {
      walkAccel: 1200,
      runAccel: 1900,
      walkMaxSpeed: 880,
      runMaxSpeed: 1480,
      drag: 0.86,
      airAccel: 1500,
      airMaxSpeed: 2000,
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
  ],
  enemies: {
    perSection: [2, 1, 2]
  },
  collectibles: [
    { section: 0, x: 220, y: 954 },
    { section: 0, x: 520, y: 928 },
    { section: 0, x: 840, y: 982 },
    { section: 0, x: 1260, y: 950 },
    { section: 1, x: 164, y: 936 },
    { section: 1, x: 604, y: 990 },
    { section: 1, x: 1084, y: 958 },
    { section: 2, x: 28, y: 984 },
    { section: 2, x: 628, y: 944 },
    { section: 2, x: 1288, y: 970 }
  ]
};

const characterMeta = {
  dad: { speed: 1480 },
  mom: { speed: 1460 },
  kid: { speed: 1450 },
  teen: { speed: 1455 }
};

let config = structuredClone(DEFAULT_CONFIG);
let levelDefinitions = [];
let loadedTerrainData = null;

function cloneCollectibles(items, flipX = false) {
  return items.map((item) => ({
    section: Number(item.section) || 0,
    x: flipX ? LEVEL_SOURCE_SECTION_WIDTH - (Number(item.x) || 0) : Number(item.x) || 0,
    y: Number(item.y) || 0,
    taken: false
  }));
}

function normalizeLevelSegments(segments, fallbackSegments) {
  const source = Array.isArray(segments) && segments.length ? segments : fallbackSegments;
  return source.map((segment) => ({
    sy: Math.max(0, Math.floor(Number(segment.sy) || 0)),
    sh: Math.max(1, Math.floor(Number(segment.sh) || 1))
  }));
}

function padLevelSections(sections, count, fallbackSectionFactory) {
  const output = Array.isArray(sections) ? sections.map((section) => section) : [];
  while (output.length < count) {
    const seed = output[output.length - 1] || fallbackSectionFactory(output.length);
    output.push(Array.isArray(seed) ? seed.map((point) => ({ ...point })) : seed);
  }
  return output.slice(0, count);
}

function normalizeLevelEntry(entry, fallback, index) {
  const sourceCollectibles = Array.isArray(entry?.collectibles) && entry.collectibles.length
    ? entry.collectibles
    : fallback.collectibles;
  const segments = normalizeLevelSegments(entry?.segments, fallback.segments);
  const stripPaths = Array.isArray(entry?.stripPaths) && entry.stripPaths.length
    ? entry.stripPaths
    : fallback.stripPaths;
  const terrainProfiles = padLevelSections(
    Array.isArray(entry?.terrainProfiles) && entry.terrainProfiles.length
      ? entry.terrainProfiles
      : fallback.terrainProfiles,
    segments.length,
    (sectionIndex) => fallback.terrainProfiles[Math.min(sectionIndex, fallback.terrainProfiles.length - 1)]
  );
  const solidSpans = padLevelSections(
    Array.isArray(entry?.solidSpans) && entry.solidSpans.length
      ? entry.solidSpans
      : fallback.solidSpans,
    segments.length,
    (sectionIndex) => fallback.solidSpans[Math.min(sectionIndex, fallback.solidSpans.length - 1)]
  );
  return {
    id: entry?.id || `level-${index + 1}`,
    title: entry?.title || `Livello ${index + 1}`,
    subtitle: entry?.subtitle || (index === 0 ? 'Prima serie di schermate' : 'Nuova serie di schermate'),
    stripPaths,
    backgroundPath: stripPaths[0] || entry?.backgroundPath || fallback.backgroundPath || LEVEL_IMAGE_PATH,
    bandHeight: Number(entry?.bandHeight) || fallback.bandHeight || DEFAULT_LEVEL_BAND_HEIGHT,
    segments,
    terrainProfiles: cloneTerrainProfiles(terrainProfiles),
    solidSpans: cloneTerrainSpans(solidSpans),
    collectibles: cloneCollectibles(sourceCollectibles, Boolean(entry?.mirrorCollectibles)),
    enemyCounts: Array.isArray(entry?.enemyCounts) && entry.enemyCounts.length
      ? entry.enemyCounts.map((value) => Math.max(0, Math.floor(Number(value) || 0)))
      : (fallback.enemyCounts || []).slice(),
    enemies: Array.isArray(entry?.enemies) && entry.enemies.length
      ? entry.enemies.map(e => ({ section: Number(e.section) || 0, x: Number(e.x) || 0, type: String(e.type || 'banditi') }))
      : undefined,
    startMessage: entry?.startMessage || (index === 0 ? DEFAULT_CONFIG.game.startMessage : 'Livello 2: adesso si fa sul serio!'),
  };
}

function buildLevelDefinitions(loadedConfig) {
  const defaultSegments = DEFAULT_LEVEL_SEGMENTS.map((segment) => ({ ...segment }));
  const terrainLevels = Array.isArray(loadedTerrainData?.levels) && loadedTerrainData.levels.length
    ? loadedTerrainData.levels
    : null;
  const terrainFallbackForIndex = (index) => {
    if (terrainLevels?.[index]) {
      return terrainLevels[index];
    }
    const first = terrainLevels?.[0];
    return first || {
      terrainProfiles: cloneTerrainProfiles(TERRAIN_PROFILES),
      solidSpans: cloneTerrainSpans(TERRAIN_SOLID_SPANS),
      sourceSectionHeight: LEVEL_SOURCE_SECTION_HEIGHT
    };
  };
  const fallbackLevel = {
    backgroundPath: LEVEL_IMAGE_PATH,
    stripPaths: [
      './level_strip_0.png',
      './level_strip_1.png',
      './level_strip_2.png'
    ],
    bandHeight: DEFAULT_LEVEL_BAND_HEIGHT,
    segments: defaultSegments,
    terrainProfiles: terrainFallbackForIndex(0).terrainProfiles,
    solidSpans: terrainFallbackForIndex(0).solidSpans,
    collectibles: Array.isArray(loadedConfig?.collectibles) && loadedConfig.collectibles.length
      ? loadedConfig.collectibles
      : DEFAULT_CONFIG.collectibles,
    enemyCounts: Array.isArray(loadedConfig?.enemies?.perSection) && loadedConfig.enemies.perSection.length
      ? loadedConfig.enemies.perSection
      : DEFAULT_CONFIG.enemies.perSection
  };

  const explicitLevels = Array.isArray(loadedConfig?.levels) && loadedConfig.levels.length
    ? loadedConfig.levels
    : null;

  if (explicitLevels) {
    return explicitLevels.map((entry, index) => normalizeLevelEntry(entry, fallbackLevel, index));
  }

  return [
    normalizeLevelEntry({
      id: 'level-1',
      title: 'Livello 1',
      subtitle: 'Prima serie di schermate',
      backgroundPath: LEVEL_IMAGE_PATH,
      stripPaths: [
        './level_strip_0.png',
        './level_strip_1.png',
        './level_strip_2.png'
      ],
      bandHeight: DEFAULT_LEVEL_BAND_HEIGHT,
      segments: defaultSegments,
      terrainProfiles: terrainFallbackForIndex(0).terrainProfiles,
      solidSpans: terrainFallbackForIndex(0).solidSpans,
      collectibles: terrainFallbackForIndex(0).collectibles || fallbackLevel.collectibles,
      enemyCounts: fallbackLevel.enemyCounts,
      enemies: terrainFallbackForIndex(0).enemies,
      startMessage: DEFAULT_CONFIG.game.startMessage
    }, fallbackLevel, 0),
    normalizeLevelEntry({
      id: 'level-2',
      title: 'Livello 2',
      subtitle: 'Seconda serie di schermate',
      backgroundPath: './level2_strip_0.png',
      stripPaths: [
        './level2_strip_0.png',
        './level2_strip_1.png',
        './level2_strip_2.png',
        './level2_strip_3.png'
      ],
      bandHeight: Math.round(DEFAULT_LEVEL_BAND_HEIGHT * 256 / 341),
      segments: [
        { sy: 0, sh: 256 },
        { sy: 256, sh: 256 },
        { sy: 512, sh: 256 },
        { sy: 768, sh: 256 }
      ],
      terrainProfiles: terrainFallbackForIndex(1).terrainProfiles,
      solidSpans: terrainFallbackForIndex(1).solidSpans,
      collectibles: terrainFallbackForIndex(1).collectibles || fallbackLevel.collectibles,
      enemyCounts: fallbackLevel.enemyCounts,
      enemies: terrainFallbackForIndex(1).enemies,
      mirrorCollectibles: true,
      startMessage: 'Livello 2: adesso si fa sul serio!'
    }, fallbackLevel, 1)
  ];
}

function spritePaths(name) {
  return {
    right: {
      idle: `./assets/character-sprites/${name}/idle_right.png`,
      // Walk animation: 5 frames for smooth movement
      walk: Array.from({ length: 5 }, (_, index) => `./assets/character-sprites/${name}/walk_right_${index + 1}.png`),
      jump: Array.from({ length: 3 }, (_, index) => `./assets/character-sprites/${name}/jump_right_${index + 1}.png`)
    },
    left: {
      idle: `./assets/character-sprites/${name}/idle_left.png`,
      // Walk animation: 5 frames (same as right for consistency)
      walk: Array.from({ length: 5 }, (_, index) => `./assets/character-sprites/${name}/walk_left_${index + 1}.png`),
      jump: Array.from({ length: 3 }, (_, index) => `./assets/character-sprites/${name}/jump_left_${index + 1}.png`)
    }
  };
}

function enemySpritePaths(name) {
  return {
    right: {
      idle: `./assets/character-sprites/${name}/idle_right.png`,
      walk: Array.from({ length: 3 }, (_, index) => `./assets/character-sprites/${name}/walk_right_${index + 1}.png`),
      jump: Array.from({ length: 3 }, (_, index) => `./assets/character-sprites/${name}/jump_right_${index + 1}.png`)
    },
    left: {
      idle: `./assets/character-sprites/${name}/idle_left.png`,
      walk: Array.from({ length: 3 }, (_, index) => `./assets/character-sprites/${name}/walk_left_${index + 1}.png`),
      jump: Array.from({ length: 3 }, (_, index) => `./assets/character-sprites/${name}/jump_left_${index + 1}.png`)
    }
  };
}

const SPRITE_PATHS = {
  dad: spritePaths('dad'),
  mom: spritePaths('mom'),
  kid: spritePaths('kid'),
  teen: spritePaths('teen')
};

const ENEMY_SPRITE_PATHS = {
  banditi: enemySpritePaths('banditi'),
  uomini_in_giacca: enemySpritePaths('uomini_in_giacca'),
  ragazzini_bulli: enemySpritePaths('ragazzini_bulli')
};

const sprites = Object.fromEntries(
  Object.keys(SPRITE_PATHS).map((name) => [
    name,
    {
      right: { idle: null, walk: [], jump: [] },
      left: { idle: null, walk: [], jump: [] },
      ready: false
    }
  ])
);

const enemySprites = Object.fromEntries(
  Object.keys(ENEMY_SPRITE_PATHS).map((name) => [
    name,
    {
      right: { idle: null, walk: [], jump: [] },
      left: { idle: null, walk: [], jump: [] },
      ready: false
    }
  ])
);

const ENEMY_TYPES = [
  {
    key: 'banditi',
    label: 'Banditi',
    sprite: 'banditi',
    scale: 1.34,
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
    scale: 1.45,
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
    scale: 1.28,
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
  mom:  { name: 'DOPPIO SALTO', cooldown: 0, color: '#ff6f91', hint: 'premi Abilità mentre sei in aria' },
  kid:  { name: 'PLANATA', cooldown: 0, color: '#56de61', hint: 'tieni premuto Abilità per planare' },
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
  totalGems: 10,
  completed: false,
  lives: 3,
  energy: 10,
  timer: 238,
  walkPhase: 0,
  worldWidth: LEVEL_SECTION_WIDTH,
  cameraX: 0,
  currentLevelIndex: 0,
  currentSection: 0,
  checkpointSection: 0,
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
  shockwave: null,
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
let FALL_RESET_Y = HEIGHT + 260; // Default, updated in applyConfig
let SECTION_START_X = 220;
let SECTION_END_X_OFFSET = 180;
let SECTION_END_X = LEVEL_SECTION_WIDTH - 180; // Default, updated in applyConfig
let SECTION_END_VISUAL_X = LEVEL_SECTION_WIDTH - 180;
let OVERLAY_FADE_SPEED = 4;
let OVERLAY_MAX_ALPHA = 0.78;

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
    enemies: {
      perSection: Array.isArray(loadedConfig.enemies?.perSection) && loadedConfig.enemies.perSection.length
        ? loadedConfig.enemies.perSection
        : DEFAULT_CONFIG.enemies.perSection
    },
    levels: Array.isArray(loadedConfig.levels) && loadedConfig.levels.length
      ? loadedConfig.levels
      : null,
    collectibles: Array.isArray(loadedConfig.collectibles) && loadedConfig.collectibles.length
      ? loadedConfig.collectibles
      : DEFAULT_CONFIG.collectibles
  };
}

async function loadConfig() {
  try {
    const res = await fetch('./assets/config.json', { cache: 'no-store' });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Keep local defaults when the config cannot be fetched.
  }
  return null;
}

function applyConfig(loadedConfig) {
  config = mergeConfig(loadedConfig);
  game.totalGems = levelDefinitions.reduce((total, level) => total + (level.collectibles?.length || 0), 0) || Number(config.game.totalGems) || DEFAULT_CONFIG.game.totalGems;
  game.lives = Number(config.game.startLives) || DEFAULT_CONFIG.game.startLives;
  game.timer = Number(config.game.timerSeconds) || DEFAULT_CONFIG.game.timerSeconds;
  game.comboWindow = Number(config.game.comboWindow) || DEFAULT_CONFIG.game.comboWindow;
  game.energyDepletionRate = Number(config.game.energyDepletionRate) || DEFAULT_CONFIG.game.energyDepletionRate;
  game.energyRecoveryPerGem = Number(config.game.energyRecoveryPerGem) || DEFAULT_CONFIG.game.energyRecoveryPerGem;
  game.energyLossOnFall = Number(config.game.energyLossOnFall) || DEFAULT_CONFIG.game.energyLossOnFall;
  game.winBonusMultiplier = Number(config.game.winBonusMultiplier) || DEFAULT_CONFIG.game.winBonusMultiplier;
  game.scoreMultiplier = Number(config.game.scoreMultiplier) || DEFAULT_CONFIG.game.scoreMultiplier;
  game.pickupOffsetMultiplier = Number(config.game.pickupOffsetMultiplier) || DEFAULT_CONFIG.game.pickupOffsetMultiplier;
  game.pickupRadiusMultiplier = Number(config.game.pickupRadiusMultiplier) || DEFAULT_CONFIG.game.pickupRadiusMultiplier;
  game.floatingTextOffsetMultiplier = Number(config.game.floatingTextOffsetMultiplier) || DEFAULT_CONFIG.game.floatingTextOffsetMultiplier;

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
  FALL_RESET_Y = HEIGHT + FALL_RESET_Y_OFFSET;

  // Applica fisica follower
  FOLLOWER_DRAG = Number(config.physics.follower.drag) || DEFAULT_CONFIG.physics.follower.drag;

  // Applica display
  SECTION_START_X = Number(config.display.sectionStartX) || DEFAULT_CONFIG.display.sectionStartX;
  SECTION_END_X_OFFSET = Number(config.display.sectionEndXOffset) || DEFAULT_CONFIG.display.sectionEndXOffset;
  SECTION_END_X = LEVEL_SECTION_WIDTH - SECTION_END_X_OFFSET;
  SECTION_END_VISUAL_X = SECTION_END_X;
  OVERLAY_FADE_SPEED = Number(config.display.overlayFadeSpeed) || DEFAULT_CONFIG.display.overlayFadeSpeed;
  OVERLAY_MAX_ALPHA = Number(config.display.overlayMaxAlpha) || DEFAULT_CONFIG.display.overlayMaxAlpha;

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

  levelDefinitions = buildLevelDefinitions(config);
  game.levelCount = levelDefinitions.length;
  game.totalGems = levelDefinitions.reduce((total, level) => total + (level.collectibles?.length || 0), 0) || Number(config.game.totalGems) || DEFAULT_CONFIG.game.totalGems;
  game.currentLevelIndex = clamp(game.currentLevelIndex || 0, 0, Math.max(0, levelDefinitions.length - 1));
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
  const cy = clamp(y, HUD_TOP + 10, HUD_BOTTOM - size - 10);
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

function cloneTerrainProfiles(profiles) {
  return profiles.map((section) => section.map((point) => ({ x: point.x, y: point.y })));
}

function cloneTerrainSpans(spans) {
  return spans.map((section) => section.map((span) => ({ from: span.from, to: span.to })));
}

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function setControlState(name, pressed) {
  if (!(name in controls)) {
    return;
  }
  if (game.screen === GAME_SCREENS.CHARACTER_SELECT) {
    // Nella scelta dell'eroe gli stessi pulsanti cambiano carta e confermano
    if (pressed && (name === 'left' || name === 'right')) moveCharacterSelection(name === 'left' ? -1 : 1);
    if (pressed && name === 'jump') confirmCharacterSelection();
    controls[name] = false;
    return;
  }
  controls[name] = pressed && game.screen === GAME_SCREENS.PLAYING;
  if (name === 'jump' && pressed) {
    game.jumpBuffer = JUMP_BUFFER_TIME;
  }
  if (name === 'ability' && pressed) {
    triggerAbility();
  }
  const button = document.querySelector(`[data-control="${name}"]`);
  if (button) {
    button.classList.toggle('active', pressed);
  }
}

function bindTouchControls() {
  const buttons = document.querySelectorAll('[data-control]');
  for (const button of buttons) {
    const name = button.getAttribute('data-control');
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (audio.init) audio.init(); // Initialize audio on first touch
      button.setPointerCapture(event.pointerId);
      setControlState(name, true);
    });
    const release = () => setControlState(name, false);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }
}

function bindDpad() {
  const zone = document.getElementById('tc-lr');
  if (!zone) return;
  const active = new Map(); // pointerId → 'left' | 'right'
  const held = {};

  function getSide(e) {
    const rect = zone.getBoundingClientRect();
    return e.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
  }

  function syncDpad() {
    const sides = new Set(active.values());
    for (const side of ['left', 'right']) {
      if (sides.has(side) !== Boolean(held[side])) setControlState(side, sides.has(side));
      held[side] = sides.has(side);
    }
    document.querySelector('.tc-left-arrow')?.classList.toggle('active',  sides.has('left'));
    document.querySelector('.tc-right-arrow')?.classList.toggle('active', sides.has('right'));
  }

  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (audio.init) audio.init();
    zone.setPointerCapture(e.pointerId);
    active.set(e.pointerId, getSide(e));
    syncDpad();
  });

  zone.addEventListener('pointermove', (e) => {
    if (!active.has(e.pointerId)) return;
    const side = getSide(e);
    if (active.get(e.pointerId) !== side) {
      active.set(e.pointerId, side);
      syncDpad();
    }
  });

  function release(e) { active.delete(e.pointerId); syncDpad(); }
  zone.addEventListener('pointerup',          release);
  zone.addEventListener('pointercancel',       release);
  zone.addEventListener('lostpointercapture',  release);
  zone.addEventListener('contextmenu', (e) => e.preventDefault());
}

function bindPauseButton() {
  document.getElementById('pause-btn')?.addEventListener('click', () => {
    if (audio.init) audio.init();
    if (game.screen === GAME_SCREENS.PLAYING) setGameScreen(GAME_SCREENS.PAUSED);
  });
}

function bindSwitchButton() {
  const btn = document.getElementById('switch-btn');
  if (!btn) return;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (audio.init) audio.init();
    btn.setPointerCapture(e.pointerId);
    cycleActiveCharacter(1);
  });
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

// L'HTML attorno al canvas segue la schermata e il tipo di input.
function syncShell() {
  document.body.dataset.screen = game.screen;
  document.body.dataset.input = game.inputMode;
  const switchBtn = document.getElementById('switch-btn');
  if (switchBtn) switchBtn.style.display = game.selectedCharacter === 'family' ? '' : 'none';
  const label = document.getElementById('jump-label');
  if (label) label.textContent = game.screen === GAME_SCREENS.CHARACTER_SELECT ? 'GIOCA' : 'SALTA';
}

function setInputMode(mode) {
  if (game.inputMode === mode) return;
  game.inputMode = mode;
  syncShell();
}

function releaseControls() {
  for (const name of Object.keys(controls)) setControlState(name, false);
}

function showMessage(text, seconds = 2) {
  game.message = text;
  game.messageTimer = seconds;
}

function getLevelStars() {
  return { taken: game.collectibles.filter((item) => item.taken).length, total: game.collectibles.length };
}

const SPRITE_OVERRIDES_KEY = 'familygame-sprites';

function getSpriteOverride(path) {
  try {
    const raw = window.localStorage.getItem(SPRITE_OVERRIDES_KEY);
    if (!raw) return null;
    return JSON.parse(raw)[path] ?? null;
  } catch { return null; }
}

function loadImage(path) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = getSpriteOverride(path) || path;
  });
}

async function loadSpriteState(config) {
  const [idle, walk, jump] = await Promise.all([
    loadImage(config.idle),
    Promise.all(config.walk.map((path) => loadImage(path))),
    Promise.all(config.jump.map((path) => loadImage(path)))
  ]);

  return {
    idle,
    walk: walk.filter(Boolean),
    jump: jump.filter(Boolean)
  };
}

async function loadSprites() {
  const entries = Object.entries(SPRITE_PATHS);
  await Promise.all(entries.map(async ([name, config]) => {
    const [right, left] = await Promise.all([
      loadSpriteState(config.right),
      loadSpriteState(config.left)
    ]);
    sprites[name].right = right;
    sprites[name].left = left;
    sprites[name].ready = Boolean(right.idle || left.idle);
  }));
}

async function loadEnemySprites() {
  const entries = Object.entries(ENEMY_SPRITE_PATHS);
  await Promise.all(entries.map(async ([name, config]) => {
    const [right, left] = await Promise.all([
      loadSpriteState(config.right),
      loadSpriteState(config.left)
    ]);
    enemySprites[name].right = right;
    enemySprites[name].left = left;
    enemySprites[name].ready = Boolean(right.idle || left.idle);
  }));
}

async function loadLevelBackgrounds() {
  levelBackgrounds.clear();
  await Promise.all(levelDefinitions.map(async (level) => {
    const stripImages = await Promise.all((level.stripPaths || []).map((path) => loadImage(path)));
    const ready = stripImages.some((image) => Boolean(image?.naturalWidth));
    levelBackgrounds.set(level.id, {
      stripImages,
      ready
    });
  }));
}

function normalizeTerrainSectionData(data, fallbackProfiles, fallbackSpans, sourceHeight = LEVEL_SOURCE_SECTION_HEIGHT) {
  const sections = Array.isArray(data?.terrainProfiles)
    ? data.terrainProfiles
    : Array.isArray(data?.profiles)
      ? data.profiles
      : [];
  const spans = Array.isArray(data?.solidSpans) ? data.solidSpans : Array.isArray(data?.gaps) ? data.gaps : [];

  const normalizedProfiles = Array.from({ length: LEVEL_SEGMENTS.length }, (_, index) => {
    const section = Array.isArray(sections[index]) ? sections[index] : [];
    const points = section.map((point) => ({
      x: clamp(Number(point.x) || 0, 0, LEVEL_SOURCE_SECTION_WIDTH),
      y: clamp(Number(point.y) || sourceHeight, 0, sourceHeight)
    }));
    if (!points.length) {
      return cloneTerrainProfiles([fallbackProfiles[index] || fallbackProfiles[0]])[0];
    }
    points.sort((a, b) => a.x - b.x);
    if (points[0].x !== 0) {
      points.unshift({ x: 0, y: points[0].y });
    }
    if (points[points.length - 1].x !== LEVEL_SOURCE_SECTION_WIDTH) {
      points.push({ x: LEVEL_SOURCE_SECTION_WIDTH, y: points[points.length - 1].y });
    }
    return points;
  });

  const normalizedSpans = Array.from({ length: LEVEL_SEGMENTS.length }, (_, index) => {
    const section = Array.isArray(spans[index]) ? spans[index] : [];
    const merged = section
      .map((span) => ({
        from: clamp(Number(span.from) || 0, 0, LEVEL_SOURCE_SECTION_WIDTH),
        to: clamp(Number(span.to) || 0, 0, LEVEL_SOURCE_SECTION_WIDTH)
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
  });

  return {
    terrainProfiles: normalizedProfiles,
    solidSpans: normalizedSpans
  };
}

function normalizeTerrainData(data) {
  if (Array.isArray(data?.levels) && data.levels.length) {
    return {
      levels: data.levels.map((level, index) => {
        const sourceHeight = Number(level?.sourceSectionHeight) || Number(level?.segments?.[0]?.sh) || LEVEL_SOURCE_SECTION_HEIGHT;
        const fallbackProfiles = cloneTerrainProfiles(DEFAULT_TERRAIN_PROFILES);
        const fallbackSpans = cloneTerrainSpans(DEFAULT_TERRAIN_SOLID_SPANS);
        const normalized = normalizeTerrainSectionData(level, fallbackProfiles, fallbackSpans, sourceHeight);
        return {
          id: level?.id || `level-${index + 1}`,
          backgroundPath: level?.backgroundPath || null,
          sourceSectionHeight: sourceHeight,
          terrainProfiles: normalized.terrainProfiles,
          solidSpans: normalized.solidSpans,
          collectibles: Array.isArray(level?.collectibles) ? level.collectibles.map(c => ({ ...c })) : undefined,
          enemies: Array.isArray(level?.enemies) ? level.enemies.map(e => ({ ...e })) : undefined
        };
      })
    };
  }

  const fallbackProfiles = cloneTerrainProfiles(DEFAULT_TERRAIN_PROFILES);
  const fallbackSpans = cloneTerrainSpans(DEFAULT_TERRAIN_SOLID_SPANS);
  const normalized = normalizeTerrainSectionData(data, fallbackProfiles, fallbackSpans, LEVEL_SOURCE_SECTION_HEIGHT);
  return {
    terrainProfiles: normalized.terrainProfiles,
    solidSpans: normalized.solidSpans
  };
}

function applyTerrainData(data) {
  const normalized = normalizeTerrainData(data);
  loadedTerrainData = normalized;
  if (Array.isArray(normalized.levels) && normalized.levels.length) {
    TERRAIN_PROFILES = cloneTerrainProfiles(normalized.levels[0].terrainProfiles);
    TERRAIN_SOLID_SPANS = cloneTerrainSpans(normalized.levels[0].solidSpans);
    return;
  }
  TERRAIN_PROFILES = cloneTerrainProfiles(normalized.terrainProfiles);
  TERRAIN_SOLID_SPANS = cloneTerrainSpans(normalized.solidSpans);
}

async function loadTerrainData() {
  // Priority 1: Try loading from SQLite via API
  try {
    const response = await fetch('/api/terrain', { cache: 'no-store' });
    if (response.ok) {
      const terrainData = await response.json();
      if (terrainData) {
        applyTerrainData(terrainData);
        console.log('Terrain loaded from SQLite');
        return;
      }
    }
  } catch (error) {
    // SQLite API not available, fall through to localStorage
    console.log('SQLite not available, falling back to localStorage');
  }

  // Priority 2: Try loading from localStorage
  const fromStorage = window.localStorage.getItem(TERRAIN_STORAGE_KEY);
  if (fromStorage) {
    try {
      applyTerrainData(JSON.parse(fromStorage));
      console.log('Terrain loaded from localStorage');
      return;
    } catch {
      // Ignore malformed local edits.
    }
  }

  // Priority 3: Fallback to terrain.json asset file
  try {
    const response = await fetch('./assets/terrain.json', { cache: 'no-store' });
    if (response.ok) {
      applyTerrainData(await response.json());
      console.log('Terrain loaded from assets/terrain.json');
      return;
    }
  } catch {
    // Ignore fetch errors and keep defaults.
  }

  console.log('Using default terrain');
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

  if (!member.grounded) {
    const jumpFrames = states.jump.length ? states.jump : [states.idle];
    if (jumpFrames.length === 1) {
      return jumpFrames[0];
    }
    return member.vy < 0 ? jumpFrames[0] : jumpFrames[1] || jumpFrames[0];
  }

  if (member.action === 'attack') {
    return states.jump[0] || states.walk[0] || states.idle;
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
  if (!profile.length) {
    return LEVEL_GROUND_SOURCE_Y;
  }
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

function getTerrainSurfaceAt(localX, sectionIndex = game.currentSection) {
  const clampedSection = clamp(sectionIndex, 0, TERRAIN_PROFILES.length - 1);
  const sourceX = localX / LEVEL_SCALE;
  const solidSpan = TERRAIN_SOLID_SPANS[clampedSection] || [];
  const supported = solidSpan.some((span) => sourceX >= span.from && sourceX <= span.to);
  if (!supported) {
    if (sourceX >= LEVEL_SOURCE_SECTION_WIDTH - LEVEL_EDGE_SOLID_GRACE) {
      const sourceY = sampleTerrainSourceY(TERRAIN_PROFILES[clampedSection], LEVEL_SOURCE_SECTION_WIDTH - 1);
      return LEVEL_BAND_Y + Math.round(sourceY * LEVEL_SCALE);
    }
    return null;
  }
  const sourceY = sampleTerrainSourceY(TERRAIN_PROFILES[clampedSection], sourceX);
  return LEVEL_BAND_Y + Math.round(sourceY * LEVEL_SCALE);
}

function getTerrainYAt(localX, sectionIndex = game.currentSection) {
  const surfaceY = getTerrainSurfaceAt(localX, sectionIndex);
  return surfaceY ?? (LEVEL_BAND_Y + Math.round(LEVEL_GROUND_SOURCE_Y * LEVEL_SCALE) + 50);
}

function getCurrentLevelDefinition(levelIndex = game.currentLevelIndex) {
  return levelDefinitions[clamp(levelIndex, 0, Math.max(0, levelDefinitions.length - 1))] || null;
}

function applyLevelLayout(level) {
  if (!level) {
    return;
  }
  LEVEL_BAND_HEIGHT = Number(level.bandHeight) || DEFAULT_LEVEL_BAND_HEIGHT;
  LEVEL_SEGMENTS = normalizeLevelSegments(level.segments, DEFAULT_LEVEL_SEGMENTS);
  LEVEL_SOURCE_SECTION_HEIGHT = LEVEL_SEGMENTS[0]?.sh || 341;
  LEVEL_SCALE = LEVEL_BAND_HEIGHT / LEVEL_SOURCE_SECTION_HEIGHT;
  LEVEL_SECTION_WIDTH = Math.round(LEVEL_SOURCE_SECTION_WIDTH * LEVEL_SCALE);
  WORLD_WIDTH = LEVEL_SECTION_WIDTH * LEVEL_SEGMENTS.length;
  GROUND_Y = LEVEL_BAND_Y + Math.round(LEVEL_GROUND_SOURCE_Y * LEVEL_SCALE) + 50;
  SECTION_END_X = LEVEL_SECTION_WIDTH - SECTION_END_X_OFFSET;
  SECTION_END_VISUAL_X = SECTION_END_X;
  game.worldWidth = WORLD_WIDTH;
}

function applyLevelTerrain(level) {
  if (!level) {
    return;
  }
  TERRAIN_PROFILES = cloneTerrainProfiles(level.terrainProfiles || DEFAULT_TERRAIN_PROFILES);
  TERRAIN_SOLID_SPANS = cloneTerrainSpans(level.solidSpans || DEFAULT_TERRAIN_SOLID_SPANS);
}

function seedCollectibles() {
  const level = getCurrentLevelDefinition();
  game.collectibles = (level?.collectibles || config.collectibles).map((item) => ({
    section: Number(item.section) || 0,
    x: Number(item.x) || 0,
    y: Number(item.y) || 0,
    taken: false
  }));
}

function randomRange(min, max) {
  return min + Math.random() * Math.max(0, max - min);
}

function findEnemySpawnX(sectionIndex, minDistanceFromStart = 900) {
  const safeMinX = Math.max(minDistanceFromStart, 0);
  const safeMaxX = Math.max(safeMinX, SECTION_END_X - 60);
  for (let attempt = 0; attempt < 80; attempt++) {
    const candidateX = randomRange(safeMinX, safeMaxX);
    if (getTerrainSurfaceAt(candidateX, sectionIndex) !== null) {
      return candidateX;
    }
  }

  for (let x = safeMinX; x <= safeMaxX; x += 8) {
    if (getTerrainSurfaceAt(x, sectionIndex) !== null) {
      return x;
    }
  }

  return safeMaxX;
}

function seedEnemies() {
  const level = getCurrentLevelDefinition();

  // Se il livello ha un posizionamento esplicito dei nemici, usalo
  const explicitEnemies = Array.isArray(level?.enemies) && level.enemies.length ? level.enemies : null;
  if (explicitEnemies) {
    game.enemies = explicitEnemies.map((def) => {
      const type = ENEMY_TYPES.find(t => t.key === def.type) || ENEMY_TYPES[0];
      const section = Number(def.section) || 0;
      const x = Math.max(0, Number(def.x) || 0);
      const dir = Math.random() < 0.5 ? -1 : 1;
      return {
        section, x, y: getTerrainYAt(x, section),
        vx: 0, dir, facing: dir,
        speed: type.speed + section * 18,
        sprite: type.sprite, scale: type.scale,
        bobPhase: Math.random() * 6,
        grounded: true,
        type: type.key, typeLabel: type.label,
        attackWindup: type.attackWindup,
        attackDuration: type.attackDuration,
        attackCooldownMax: type.attackCooldown,
        attackImpactAt: type.attackImpactAt,
        attackKnockback: type.attackKnockback,
        aggroRange: type.aggroRange,
        patrolMin: Math.max(SECTION_START_X, x - 800),
        patrolMax: Math.min(SECTION_END_X, x + 800),
        hitRadius: type.hitRadius,
        attackRange: type.hitRadius + 54,
        attackCooldown: 0, attackTimer: 0, attackLock: false,
        damageDealt: false, action: 'idle', defeated: false, stunTimer: 0
      };
    });
    return;
  }

  const enemyCounts = level?.enemyCounts || config.enemies?.perSection || DEFAULT_CONFIG.enemies.perSection;
  const perSection = Array.from({ length: LEVEL_SEGMENTS.length }, (_, index) => {
    const value = enemyCounts?.[index];
    const fallback = DEFAULT_CONFIG.enemies.perSection[index] ?? 0;
    return Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : fallback;
  });

  const enemies = [];
  for (let section = 0; section < perSection.length; section++) {
    for (let i = 0; i < perSection[section]; i++) {
      const type = ENEMY_TYPES[Math.floor(Math.random() * ENEMY_TYPES.length)];
      const x = findEnemySpawnX(section, 900);
      const dir = Math.random() < 0.5 ? -1 : 1;
      const speedBase = type.speed + section * 18 + i * 10;
      enemies.push({
        section,
        x,
        y: getTerrainYAt(x, section),
        vx: 0,
        dir,
        facing: dir,
        speed: speedBase,
        sprite: type.sprite,
        scale: type.scale,
        bobPhase: Math.random() * 6,
        grounded: true,
        type: type.key,
        typeLabel: type.label,
        attackWindup: type.attackWindup,
        attackDuration: type.attackDuration,
        attackCooldownMax: type.attackCooldown,
        attackImpactAt: type.attackImpactAt,
        attackKnockback: type.attackKnockback,
        aggroRange: type.aggroRange,
        patrolMin: Math.max(900, x - 320),
        patrolMax: Math.min(SECTION_END_X, x + 320),
        hitRadius: type.hitRadius,
        attackRange: type.hitRadius + 54,
        attackCooldown: 0,
        attackTimer: 0,
        attackLock: false,
        damageDealt: false,
        action: 'idle',
        defeated: false,
        stunTimer: 0
      });
    }
  }

  game.enemies = enemies;
}

function updateCamera() {
  game.cameraX = clamp(game.family[0].x - WIDTH * 0.34, 0, Math.max(0, LEVEL_SECTION_WIDTH - WIDTH));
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
  spawnText(leader.x, leader.y - 150, (opt?.label || leader.sprite).toUpperCase(), opt?.color || '#fff4d6', 0.95);
  if (audio.checkpoint) audio.checkpoint();
}

function doShockwave(player) {
  const radius = 380;
  game.shockwave = { x: player.x, y: player.y - 70, age: 0, maxAge: 0.45, radius, color: ABILITIES.dad.color };
  spawnText(player.x, player.y - 150, 'SPINTA!', ABILITIES.dad.color, 0.95);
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
      spawnText(enemy.x, enemy.y - 90, 'STUN', '#bfe7ff', 0.7);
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
    game.abilityCooldown = ABILITIES.teen.cooldown;
    spawnText(player.x, player.y - 150, 'SCATTO!', ABILITIES.teen.color, 0.9);
    if (audio.jump) audio.jump();
  } else if (key === 'mom') {
    // Doppio salto: solo a mezz aria e non ancora usato
    if (!player.grounded && !game.doubleJumpUsed) {
      player.vy = -JUMP_VELOCITY * 0.92;
      game.doubleJumpUsed = true;
      for (const m of game.family) {
        if (m !== player && !m.grounded) m.vy = -JUMP_VELOCITY * 0.85;
      }
      spawnText(player.x, player.y - 130, 'DOPPIO SALTO!', ABILITIES.mom.color, 0.85);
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
    grounded: true,
    coyoteTimer: 0,
    facing: 1,
    sprite: def.sprite,
    scale: def.scale,
    bobPhase: index * 1.3,
    groundOffset: 0
  };
}

function respawnFamilyAtCheckpoint() {
  game.currentSection = game.checkpointSection;
  const checkpointX = game.checkpointX;
  game.family[0].x = checkpointX;
  game.family[0].y = getTerrainYAt(checkpointX, game.currentSection);
  game.family[0].vx = 0;
  game.family[0].vy = 0;
  game.family[0].grounded = true;
  game.family[0].coyoteTimer = 0;
  game.family[0].facing = 1;

  for (let i = 1; i < game.family.length; i++) {
    const member = game.family[i];
    const def = getActiveFormation()[i];
    member.x = checkpointX + def.dx;
    const surface = getTerrainSurfaceAt(member.x, game.currentSection);
    if (surface === null) {
      member.x = checkpointX;
    }
    member.y = getTerrainYAt(member.x, game.currentSection) + (member.groundOffset || 0);
    member.vx = 0;
    member.vy = 0;
    member.grounded = true;
    member.coyoteTimer = 0;
    member.facing = 1;
  }

  updateCamera();
  game.jumpLock = false;
  game.jumpBuffer = 0;
  game.lastCheckpointSoundX = checkpointX;
  showMessage('Riprova con un salto');
}

function placeFamilyAtSectionStart(sectionIndex) {
  const activeFormation = getActiveFormation();
  game.currentSection = sectionIndex;
  game.checkpointSection = sectionIndex;
  game.checkpointX = SECTION_START_X;
  game.family = activeFormation.map((def, index) => createFamilyMember(def, SECTION_START_X + def.dx, sectionIndex, index));
  updateCamera();
}

function loadLevelState(levelIndex, sectionIndex = 0) {
  const level = getCurrentLevelDefinition(levelIndex);
  if (!level) {
    return;
  }
  game.currentLevelIndex = clamp(levelIndex, 0, Math.max(0, levelDefinitions.length - 1));
  applyLevelLayout(level);
  applyLevelTerrain(level);
  game.currentSection = sectionIndex;
  game.checkpointSection = sectionIndex;
  game.checkpointX = SECTION_START_X;
  game.levelTitle = level.title;
  game.levelSubtitle = level.subtitle;
  showMessage(level.startMessage || config.game.startMessage || DEFAULT_CONFIG.game.startMessage, 3);
  game.levelBackgroundPath = level.backgroundPath || LEVEL_IMAGE_PATH;
  placeFamilyAtSectionStart(sectionIndex);
  seedCollectibles();
  seedEnemies();
}

function advanceToNextLevel() {
  const nextLevelIndex = game.currentLevelIndex + 1;
  if (nextLevelIndex >= levelDefinitions.length) {
    game.completed = true;
    setGameScreen(GAME_SCREENS.WIN);
    return false;
  }

  loadLevelState(nextLevelIndex, 0);
  spawnText(game.cameraX + WIDTH / 2, HEIGHT / 2, 'NUOVO LIVELLO!', palette.energy, 1.1);
  return true;
}

function setGameScreen(newScreen) {
  game.prevScreen = game.screen;
  game.screen = newScreen;
  game.overlayAlpha = 0;
  game.overlayTimer = 0;

  switch (newScreen) {
    case GAME_SCREENS.TITLE_SCREEN:
      game.overlayAlpha = 0;
      break;
    case GAME_SCREENS.WIN:
      game.winBonus = Math.round(game.timer) * game.winBonusMultiplier;
      audio.win();
      break;
    case GAME_SCREENS.CHARACTER_SELECT:
      game.score = 0;
      game.gemsCollected = 0;
      game.lives = Number(config.game.startLives) || DEFAULT_CONFIG.game.startLives;
      game.completed = false;
      game.overlayAlpha = 0;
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
  game.shockwave = null;
  controls.ability = false;
  game.totalGems = Number(config.game.totalGems) || DEFAULT_CONFIG.game.totalGems;
  game.completed = false;
  game.lives = Number(config.game.startLives) || DEFAULT_CONFIG.game.startLives;
  game.energy = 10;
  game.timer = Number(config.game.timerSeconds) || DEFAULT_CONFIG.game.timerSeconds;
  game.messageTimer = 0;
  game.lastCheckpointSoundX = SECTION_START_X;
  game.currentLevelIndex = 0;
  loadLevelState(0, 0);
  game.jumpLock = false;
  game.jumpBuffer = 0;
}

function confirmCharacterSelection() {
  if (audio.init) audio.init(); // Initialize audio on first interaction
  const selected = characterOptions[game.selectedOptionIndex] || characterOptions[0];
  game.selectedCharacter = selected.key;
  setGameScreen(GAME_SCREENS.PLAYING);
}

function moveCharacterSelection(direction) {
  const count = characterOptions.length;
  game.selectedOptionIndex = (game.selectedOptionIndex + direction + count) % count;
}

// Fondale dipinto del livello 1, usato anche da titolo e selezione: un solo linguaggio visivo.
function drawPaintedBackdrop(sourceX, scale, y = 0) {
  const image = levelBackgrounds.get(levelDefinitions[0]?.id)?.stripImages?.[0];
  ctx.fillStyle = '#5a2d58';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (!image?.naturalWidth) {
    return;
  }
  // Salta i 2 pixel di cornice in alto e in basso della striscia
  const sh = image.naturalHeight - 4;
  ctx.drawImage(image, sourceX, 2, WIDTH / scale, sh, 0, y, WIDTH, sh * scale);
}

function drawSpriteMember(member, t, cameraX = 0, spriteAtlas = sprites) {
  const sprite = spriteAtlas[member.sprite];
  const scale = member.scale;
  const frameImage = getSpriteFrame(sprite, member);
  if (!frameImage) {
    return;
  }
  const sourceWidth = frameImage.width || frameImage.naturalWidth || 1;
  const sourceHeight = frameImage.height || frameImage.naturalHeight || 1;
  const drawX = Math.round(member.x - cameraX - sourceWidth * scale * 0.5);
  const drawY = Math.round(member.y - sourceHeight * scale);

  ctx.save();
  ctx.drawImage(frameImage, drawX, drawY, sourceWidth * scale, sourceHeight * scale);
  ctx.restore();
}

function drawParty(t, cameraX = 0) {
  for (const member of game.family) {
    drawSpriteMember(member, t, cameraX);
  }
  // Indicatore sul personaggio controllato (solo in modalità famiglia)
  if (game.family.length > 1) {
    const leader = game.family[0];
    const opt = characterOptions.find((o) => o.key === leader.sprite);
    const color = opt?.color || '#ffd23f';
    const bob = Math.sin(t * 0.006) * 6;
    const x = leader.x - cameraX;
    const y = leader.y - leader.scale * 150 - 36 + bob;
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

function drawShockwave(cameraX = 0) {
  const sw = game.shockwave;
  if (!sw) {
    return;
  }
  const progress = sw.age / sw.maxAge;
  const r = sw.radius * progress;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - progress);
  ctx.strokeStyle = sw.color;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(sw.x - cameraX, sw.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = Math.max(0, 0.8 - progress);
  ctx.beginPath();
  ctx.arc(sw.x - cameraX, sw.y, r * 0.7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCollectible(item, t, cameraX = 0) {
  if (item.taken) {
    return;
  }
  const pulse = Math.sin(t * 0.008 + item.x * 0.01) * 1.6;
  const x = item.x - cameraX;
  const y = item.y + pulse;
  pixelRect(x - 3, y - 11, 6, 22, '#ffef85');
  pixelRect(x - 11, y - 3, 22, 6, '#ffef85');
  pixelRect(x - 7, y - 7, 14, 14, '#ffb528');
  pixelRect(x - 2, y - 2, 4, 4, '#fff7cb');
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

function drawHUD() {
  pixelRect(0, 0, WIDTH, HUD_TOP, '#020816');
  pixelRect(0, HUD_TOP - 10, WIDTH, 10, palette.hudLine);

  ui.text(`LIVELLO ${game.currentLevelIndex + 1}`, { x: 28, y: 18, w: 300, h: 74 }, { size: 56, color: '#bfe7ff' });
  ui.text(`AREA ${game.currentSection + 1} DI ${LEVEL_SEGMENTS.length}`, { x: 28, y: 100, w: 300, h: 56 }, { size: 42, color: '#fff7b8' });

  const stars = getLevelStars();
  ui.icon('star', 356, 28, 54);
  ui.text(`${stars.taken}/${stars.total}`, { x: 424, y: 18, w: 176, h: 74 }, { size: 58, color: '#ffe66d' });
  ui.text(stars.taken >= stars.total ? 'TUTTE!' : 'STELLE', { x: 350, y: 100, w: 230, h: 56 }, { size: 42, color: stars.taken >= stars.total ? '#8dff8f' : '#ffffff' });

  const hurry = game.timer < 30;
  ui.text(formatTimer(game.timer), { x: 612, y: 18, w: 160, h: 74 }, { size: 58, color: hurry ? '#ff7979' : '#ffffff', align: 'center' });
  ui.text('TEMPO', { x: 612, y: 100, w: 160, h: 56 }, { size: 42, color: hurry ? '#ff7979' : '#bfe7ff', align: 'center' });

  const maxLives = Math.max(game.lives, Number(config.game.startLives) || 3);
  const slot = Math.min(56, 260 / maxLives);
  for (let i = 0; i < maxLives; i++) {
    ui.icon('heart', 796 + i * slot, 38, slot * 0.72, i < game.lives ? undefined : '#33283f');
  }
  ui.text('VITE', { x: 790, y: 100, w: 260, h: 56 }, { size: 42, color: '#ff9db1' });

  // Sotto la barra: prima il messaggio, poi la combo. Mai nello stesso posto.
  let y = HUD_TOP + 16;
  if (game.messageTimer > 0 && game.screen === GAME_SCREENS.PLAYING) {
    ui.rect(190, y, 700, 82, '#020816');
    ui.rect(190, y + 74, 700, 8, palette.hudLine);
    ui.text(game.message.toUpperCase(), { x: 206, y: y + 2, w: 668, h: 70 }, { size: 44, color: '#fff7b8', align: 'center' });
    y += 94;
  }
  if (game.combo >= 2 && game.screen === GAME_SCREENS.PLAYING) {
    ui.text(`COMBO x${game.combo}`, { x: 190, y, w: 700, h: 80 }, { size: 36 + game.comboPulse * 70, color: palette.gold1, align: 'center', font: 'pixel' });
  }
}

function drawAbilityIndicator() {
  const ab = ABILITIES[getActiveKey()];
  if (!ab) {
    return;
  }
  const ready = !ab.cooldown || game.abilityCooldown <= 0;
  ui.icon('star', 500, 1364, 46, ready ? ab.color : '#5a6b80');
  ui.text(ab.name, { x: 566, y: 1354, w: 270, h: 66 }, { size: 42, color: ready ? ab.color : '#9fb6cf' });
  if (ready) {
    ui.text('PRONTA', { x: 846, y: 1354, w: 206, h: 66 }, { size: 42, color: '#8dff8f', align: 'right' });
  } else {
    drawBar(850, 1372, 202, 32, 1 - game.abilityCooldown / ab.cooldown, '#3a78c0');
  }
}

function drawBottomPanels() {
  const player = game.family[0];
  const ratio = clamp((player.x - SECTION_START_X) / Math.max(1, SECTION_END_VISUAL_X - SECTION_START_X), 0, 1);
  const lastSection = game.currentSection >= LEVEL_SEGMENTS.length - 1;
  const lastLevel = game.currentLevelIndex >= levelDefinitions.length - 1;
  const goal = !lastSection ? 'CORRI FINO AL BORDO DESTRO' : lastLevel ? 'RAGGIUNGI IL TRAGUARDO' : 'ANCORA UN PO\': FINISCI IL LIVELLO';

  pixelRect(0, HUD_BOTTOM, WIDTH, HEIGHT - HUD_BOTTOM, '#020816');
  pixelRect(0, HUD_BOTTOM, WIDTH, 10, palette.hudLine);
  ui.text(goal, { x: 28, y: 1242, w: 1024, h: 62 }, { size: 46, color: '#fff7b8' });
  drawBar(28, 1310, 1024, 34, ratio, '#ffbf38', '#3f3142');
  ui.text(`PUNTI ${game.score * game.scoreMultiplier}`, { x: 28, y: 1354, w: 440, h: 66 }, { size: 46, color: '#ffe66d' });
  drawAbilityIndicator();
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
  ctx.drawImage(frame, box.x + (box.w - w * scale) / 2, box.y + box.h - h * scale, w * scale, h * scale);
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
  const selected = index === game.selectedOptionIndex;
  const edge = selected ? 10 : 5;
  pixelRect(x - edge, y - edge, w + edge * 2, h + edge * 2, selected ? '#ffe66d' : option.color);
  pixelRect(x, y, w, h, '#020816');
  pixelRect(x + 6, y + 6, w - 12, h - 12, selected ? '#1b3054' : '#07152a');
  ui.text(option.label, { x: x + 8, y: y + 10, w: w - 16, h: 60 }, { size: 42, color: option.color, align: 'center' });

  if (option.key === 'family') {
    // Quattro figure in due file, tutte dentro la carta
    drawSelectionSprite('mom', { x: x + 14, y: y + 82, w: 80, h: 142 });
    drawSelectionSprite('teen', { x: x + 94, y: y + 82, w: 80, h: 142 });
    drawSelectionSprite('dad', { x: x + 14, y: y + 206, w: 80, h: 156 });
    drawSelectionSprite('kid', { x: x + 94, y: y + 246, w: 80, h: 116 });
  } else {
    drawSelectionSprite(option.key, { x: x + 12, y: y + 82, w: w - 24, h: 280 }, 1.62);
  }

  pixelRect(x + 10, y + 374, w - 20, 172, 'rgba(0, 8, 18, 0.72)');
  drawStatRows(option, x + 14, y + 386);
  ui.buttons.push({ x, y, w, h, action: () => { game.selectedOptionIndex = index; } });
}

const TITLE_CAST = [
  { key: 'dad', x: 190 },
  { key: 'mom', x: 430 },
  { key: 'kid', x: 650 },
  { key: 'teen', x: 880 }
];

function drawTitleScreen(t) {
  const touch = game.inputMode === 'touch';
  drawPaintedBackdrop(472, 3.7);

  // La famiglia sul selciato: ogni tanto qualcuno salta di gioia
  const ground = 1112;
  const beat = Math.floor(t / 1500) % TITLE_CAST.length;
  const phase = (t % 1500) / 1500;
  TITLE_CAST.forEach((member, i) => {
    const jumping = i === beat && phase < 0.45;
    const states = sprites[member.key]?.right;
    const frame = jumping ? states?.jump[1] || states?.idle : states?.idle;
    if (!frame) return;
    const lift = jumping ? Math.sin((phase / 0.45) * Math.PI) * 110 : 0;
    const w = frame.width * 2.5;
    const h = frame.height * 2.5;
    ctx.fillStyle = 'rgba(8, 4, 20, 0.35)';
    ctx.fillRect(member.x - 80 + lift * 0.2, ground - 8, 160 - lift * 0.4, 14);
    ctx.drawImage(frame, Math.round(member.x - w / 2), Math.round(ground - h - lift), w, h);
  });

  // Logo originale, sul suo cartello, prolungato fino ai bordi
  const scale = 2.3;
  const w = 428 * scale;
  const h = 178 * scale;
  const top = 44;
  if (logoImage) {
    const side = Math.ceil((WIDTH - w) / 2) + 1;
    ctx.drawImage(logoImage, 0, 0, 1, 178, 0, top, side, h);
    ctx.drawImage(logoImage, 427, 0, 1, 178, WIDTH - side, top, side, h);
    ctx.drawImage(logoImage, (WIDTH - w) / 2, top, w, h);
  } else {
    ui.text('Famiglia in Avventura!', { x: 40, y: top, w: 1000, h }, { size: 110, color: palette.gold1, align: 'center', lines: 2 });
  }

  pixelRect(0, 1186, WIDTH, HEIGHT - 1186, '#020816');
  pixelRect(0, 1186, WIDTH, 10, palette.hudLine);
  const glow = Math.sin(t * 0.004) > 0 ? '#1fae43' : '#168f35';
  ui.button(touch ? 'TOCCA PER GIOCARE' : 'PREMI INVIO PER GIOCARE', { x: 110, y: 1218, w: 860, h: 122 }, () => setGameScreen(GAME_SCREENS.CHARACTER_SELECT), { size: 68, fill: glow });
  ui.text(touch ? 'Le frecce per correre, SALTA per saltare' : 'Frecce per correre, Spazio per saltare', { x: 28, y: 1356, w: 830, h: 62 }, { size: 42, color: '#cfe6ff' });
  ui.text(`v${VERSION}`, { x: 870, y: 1356, w: 182, h: 62 }, { size: 40, color: '#cfc4f0', align: 'right' });
}

function drawCharacterSelection() {
  drawPaintedBackdrop(40, 3.7);
  pixelRect(0, 1240, WIDTH, HEIGHT - 1240, '#020816');
  pixelRect(0, 0, WIDTH, HEIGHT, 'rgba(1, 6, 16, 0.3)');

  ui.panel(110, 70, 860, 150, palette.hudLine);
  ui.text('SCEGLI IL TUO PERSONAGGIO', { x: 134, y: 92, w: 812, h: 104 }, { size: 60, color: '#ffe66d', align: 'center' });

  const cardW = 188;
  const cardH = 560;
  const gap = 20;
  const startX = Math.round((WIDTH - (cardW * characterOptions.length + gap * (characterOptions.length - 1))) / 2);
  characterOptions.forEach((option, i) => drawCharacterCard(option, i, startX + i * (cardW + gap), 280, cardW, cardH));

  // Targhetta, statistiche e carta evidenziata leggono tutte lo stesso indice
  const selected = characterOptions[game.selectedOptionIndex];
  const ability = ABILITIES[selected.key];
  const color = selected.color;
  const pointerX = startX + game.selectedOptionIndex * (cardW + gap) + cardW / 2;
  for (let i = 0; i < 5; i++) pixelRect(pointerX - 6 - i * 6, 858 + i * 6, 12 + i * 12, 6, color);
  ui.panel(60, 888, 960, 260, color);
  ui.text(selected.label, { x: 90, y: 902, w: 900, h: 68 }, { size: 60, color, align: 'center' });
  ui.text(selected.description, { x: 90, y: 970, w: 900, h: 60 }, { size: 44, align: 'center' });
  ui.text(ability ? `${ability.name}: ${ability.hint}` : 'Cambia eroe quando vuoi: ognuno ha la sua abilità',
    { x: 90, y: 1030, w: 900, h: 104 }, { size: 44, color: '#ffe66d', align: 'center', lines: 2 });

  ui.button('GIOCA', { x: 330, y: 1190, w: 420, h: 130 }, confirmCharacterSelection, { size: 68 });
  arrowButton('left', 130, () => moveCharacterSelection(-1));
  arrowButton('right', 810, () => moveCharacterSelection(1));
  if (game.inputMode === 'keys') {
    ui.text('← → per cambiare, Invio per giocare', { x: 60, y: 1344, w: 960, h: 64 }, { size: 44, color: '#cfe6ff', align: 'center' });
  }
}

function arrowButton(icon, x, action) {
  const box = { x, y: 1190, w: 140, h: 130 };
  pixelRect(box.x, box.y, box.w, box.h, '#51407f');
  pixelRect(box.x + 8, box.y + 8, box.w - 16, box.h - 22, '#2f234d');
  ui.icon(icon, box.x + 42, box.y + 30, 56);
  ui.buttons.push({ ...box, action });
}

function drawSparkles(t) {
  for (const s of stars) {
    const blink = Math.floor((t + s.x * 9) / 400) % 2;
    if (!blink) {
      continue;
    }
    pixelRect(s.x, s.y, s.s, s.s, '#ffe78c');
  }
}

function drawCollectibleSparkle(item, t, cameraX = 0) {
  const blink = Math.floor((t + item.x * 5) / 260) % 2 === 0;
  if (!blink || item.taken || item.section !== game.currentSection) {
    return;
  }
  pixelRect(item.x - cameraX - 12, item.y - 22, 6, 6, '#fff0a8');
}

function drawCollectibleLayer(t, cameraX = 0) {
  for (const item of game.collectibles) {
    if (item.section !== game.currentSection) {
      continue;
    }
    drawCollectibleSparkle(item, t, cameraX);
    drawCollectible(item, t, cameraX);
  }
}

function spawnText(x, y, text, color = palette.gold1, scale = 0.7) {
  game.particles.push({ x, y, text, color, vy: -180, life: 1.2, maxLife: 1.2, scale });
}

function spawnDeathParticles(x, y) {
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

function drawParticles(cameraX = 0) {
  ctx.save();
  for (const p of game.particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    if (p.type === 'pixel') {
      ctx.fillStyle = p.color;
      const s = Math.round(p.size * (0.4 + alpha * 0.6));
      ctx.fillRect(Math.round(p.x - cameraX - s / 2), Math.round(p.y - s / 2), s, s);
    } else {
      floatText(p.text, p.x - cameraX, p.y, p.color, p.scale);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawEnemy(enemy, cameraX = 0) {
  if (enemy.defeated || enemy.section !== game.currentSection) {
    return;
  }
  drawSpriteMember(enemy, 0, cameraX, enemySprites);
}

function drawEnemies(cameraX = 0) {
  for (const enemy of game.enemies) {
    if (enemy.defeated) {
      continue;
    }
    drawEnemy(enemy, cameraX);
    if (enemy.stunTimer > 0) {
      const t = performance.now();
      const cx = enemy.x - cameraX;
      const cy = enemy.y - Math.max(118, (enemy.scale || 1) * 132) - 18;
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
        spawnText(enemy.x, enemy.y - 100, 'KO!', palette.gold1, 0.9);
        spawnDeathParticles(enemy.x, enemy.y);
        audio.collectStar();
        continue;
      }
    }

    // Nemico stordito dall'onda d'urto del Papà: passivo, scivola e non attacca
    if (enemy.stunTimer > 0) {
      enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
      enemy.action = 'idle';
      enemy.x = clamp(enemy.x + enemy.vx * dt, 140, game.worldWidth - 140);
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
        spawnText(enemy.x, enemy.y - 100, 'KO!', palette.gold1, 0.9);
        spawnDeathParticles(enemy.x, enemy.y);
        audio.collectStar();
        return true;
      }

      enemy.damageDealt = true;
      game.enemyHitCooldown = 1.0;
      game.lives -= 1;
      player.vx += (enemy.facing || enemy.dir || 1) * (enemy.attackKnockback || 650);
      player.vy = -720;
      player.grounded = false;
      spawnText(player.x, player.y - 100, 'OOPS!', palette.heart);
      audio.fall();
      if (game.lives <= 0) {
        game.gameOverReason = 'lives';
        setGameScreen(GAME_SCREENS.GAMEOVER);
        return true;
      }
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
    enemy.vx += (targetSpeed - enemy.vx) * Math.min(1, dt * 6);
    enemy.x = clamp(enemy.x + enemy.vx * dt, 140, game.worldWidth - 140);

    const nextSurfaceY = getTerrainSurfaceAt(enemy.x, enemy.section);
    if (nextSurfaceY !== null) {
      enemy.y = nextSurfaceY;
      enemy.grounded = true;
    } else {
      enemy.x -= enemy.vx * dt;
      enemy.vx = 0;
      enemy.dir *= -1;
      enemy.facing = enemy.dir;
      enemy.grounded = false;
    }

    if (playerClose && dist2(enemy, player) < (enemy.attackRange || enemy.hitRadius) ** 2) {
      enemy.attackTimer = enemy.attackDuration;
      enemy.damageDealt = false;
      enemy.vx = 0;
      enemy.action = 'attack';
      enemy.facing = desiredDir;
      player.vx *= 0.35;
    }
  }
}

function drawWorld(cameraX, t) {
  const level = getCurrentLevelDefinition();
  const levelAsset = level ? levelBackgrounds.get(level.id) : null;
  if (levelAsset?.ready) {
    const section = LEVEL_SEGMENTS[game.currentSection];
    const stripImage = levelAsset.stripImages?.[game.currentSection];
    if (stripImage?.naturalWidth) {
      ctx.drawImage(
        stripImage,
        -cameraX,
        LEVEL_BAND_Y,
        LEVEL_SECTION_WIDTH,
        Math.round(section.sh * LEVEL_SCALE)
      );
    }
  } else {
    drawPaintedBackdrop(0, LEVEL_SCALE, LEVEL_BAND_Y);
  }

  drawCollectibleLayer(t, cameraX);
  drawParty(t, cameraX);
  drawEnemies(cameraX);
  drawShockwave(cameraX);
  drawParticles(cameraX);
}

function updateGame(dt) {
  if (game.transition) {
    game.transition.progress += dt / game.transition.duration;
    if (game.transition.progress >= 1) game.transition = null;
    updateParticles(dt);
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
  if (game.shockwave) {
    game.shockwave.age += dt;
    if (game.shockwave.age >= game.shockwave.maxAge) game.shockwave = null;
  }
  if (game.comboTimer > 0) {
    game.comboTimer = Math.max(0, game.comboTimer - dt);
  } else {
    game.combo = 0;
  }
  game.comboPulse = Math.max(0, game.comboPulse - dt);
  updateParticles(dt);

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
  const maxSpeed = groundedBeforeMove ? groundMaxSpeed : AIR_MAX_SPEED;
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
  player.x = clamp(player.x, 140, game.worldWidth - 140);
  if (Math.abs(player.vx) > 5) {
    player.facing = player.vx < 0 ? -1 : 1;
  }
  game.walkPhase += dt * (Math.abs(player.vx) / 120 + 0.2);

  updateCamera();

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
    game.jumpLock = true;
    game.jumpBuffer = 0;
    audio.jump();
  }

  const activeFormation = getActiveFormation();
  for (let i = 1; i < game.family.length; i++) {
    const leader = game.family[i - 1];
    const member = game.family[i];
    const def = activeFormation[i];
    const targetX = leader.x + def.dx;
    const dx = targetX - member.x;
    member.vx += clamp(dx, -def.speed, def.speed) * dt * 6;
    member.vx = clamp(member.vx, -def.speed, def.speed);
    member.vx *= Math.pow(FOLLOWER_DRAG, dt * 60);
    member.x += member.vx * dt;
    member.x = clamp(member.x, 140, game.worldWidth - 140);
    member.facing = leader.facing;
  }

  if (player.grounded && player.x >= SECTION_END_VISUAL_X) {
    if (game.currentSection < LEVEL_SEGMENTS.length - 1) {
      const offscreen = document.createElement('canvas');
      offscreen.width = WIDTH;
      offscreen.height = HEIGHT;
      offscreen.getContext('2d').drawImage(canvas, 0, 0);
      placeFamilyAtSectionStart(game.currentSection + 1);
      showMessage(`Area ${game.currentSection + 1} di ${LEVEL_SEGMENTS.length}`);
      game.transition = { progress: 0, duration: 0.55, offscreen };
      spawnText(game.cameraX + WIDTH / 2, HEIGHT / 2, 'AVANTI!', palette.energy, 1.2);
      return;
    }
    if (advanceToNextLevel()) {
      return;
    }
    game.completed = true;
    setGameScreen(GAME_SCREENS.WIN);
    return;
  }

  // Planata del Bimbo: tieni premuto abilità mentre cadi per limitare la velocità di discesa
  const gliding = getActiveKey() === 'kid' && controls.ability && !player.grounded && player.vy > 0;
  const jumpHeld = controls.jump || controls.up;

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
    const surfaceY = getTerrainSurfaceAt(member.x, game.currentSection);
    if (surfaceY !== null) {
      member.vy += effectiveGravity(member) * dt;
      if (gliding && member === player && member.vy > GLIDE_MAX_FALL) {
        member.vy = GLIDE_MAX_FALL;
      }
      member.y += member.vy * dt;
      if (member.y >= surfaceY + (member.groundOffset || 0)) {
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
        game.checkpointSection = game.currentSection;
        game.checkpointX = member.x;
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
      needsRespawn = true;
    }
  }

  updateEnemies(dt, player);
  if (game.screen !== GAME_SCREENS.PLAYING) {
    return;
  }

  if (needsRespawn) {
    game.lives -= 1;
    spawnText(player.x, player.y - 100, 'OOPS!', palette.heart);
    audio.fall();
    if (game.lives <= 0) {
      game.gameOverReason = 'lives';
      setGameScreen(GAME_SCREENS.GAMEOVER);
      return;
    }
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
      game.gemsCollected += 1;          // ← conta stelle fisiche
      game.comboTimer = game.comboWindow;
      game.combo += 1;
      game.comboPulse = 0.22;
      const multiplier = Math.min(game.combo, 5);
      game.score += multiplier;         // ← punteggio con bonus combo
      spawnText(player.x, player.y - 120, `+${multiplier}`, palette.gold1);
      if (game.combo >= 2) {
        spawnText(player.x, player.y - 200, `COMBO x${game.combo}!`, palette.gold2);
      }
      game.energy = Math.min(10, game.energy + game.energyRecoveryPerGem); // Legacy, no longer used
      audio.collectStar();
      if (game.gemsCollected >= game.totalGems) {   // ← condizione su stelle fisiche
        game.completed = true;
        setGameScreen(GAME_SCREENS.WIN);
        return;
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

function drawPauseOverlay() {
  drawOverlay(game.overlayAlpha, '#000818');
  const stars = getLevelStars();
  ui.panel(150, 330, 780, 520, palette.hudLine);
  ui.text('PAUSA', { x: 180, y: 354, w: 720, h: 110 }, { size: 60, color: '#bfe7ff', align: 'center', font: 'pixel' });
  resultRow('Stelle', `${stars.taken} / ${stars.total}`, 480, '#ffd23f');
  resultRow('Tempo', formatTimer(game.timer), 566, '#ffffff');
  resultRow('Punti', String(game.score * game.scoreMultiplier), 652, '#ffe66d');
  resultRow('Vite', String(Math.max(0, game.lives)), 738, '#ff9db1');
  ui.button(game.inputMode === 'keys' ? 'RIPRENDI (Esc)' : 'RIPRENDI', { x: 150, y: 890, w: 780, h: 130 }, () => setGameScreen(GAME_SCREENS.PLAYING), { size: 60 });
  ui.button(game.inputMode === 'keys' ? 'TORNA AL MENU (R)' : 'TORNA AL MENU', { x: 150, y: 1046, w: 780, h: 110 }, () => setGameScreen(GAME_SCREENS.CHARACTER_SELECT), { fill: '#3a2c63', edge: '#51407f', size: 48 });
}

function resultRow(label, value, y, color) {
  ui.text(label, { x: 200, y, w: 380, h: 76 }, { size: 52, color: '#bfe7ff' });
  ui.text(value, { x: 590, y, w: 290, h: 76 }, { size: 60, color, align: 'right' });
}

function drawGameOverOverlay() {
  drawOverlay(game.overlayAlpha, '#12001a');
  const reason = game.gameOverReason === 'timer' ? 'Il tempo è scaduto' : 'Hai finito le vite';
  ui.panel(110, 330, 860, 480, palette.heart);
  ui.text('CI SEI QUASI!', { x: 140, y: 356, w: 800, h: 110 }, { size: 56, color: '#ff8fa8', align: 'center', font: 'pixel' });
  ui.text(reason, { x: 140, y: 470, w: 800, h: 80 }, { size: 52, align: 'center' });
  resultRow('Stelle', `${game.gemsCollected} / ${game.totalGems}`, 580, '#ffd23f');
  resultRow('Punti', String(game.score * game.scoreMultiplier), 676, '#ffe66d');
  ui.button(game.inputMode === 'keys' ? 'RIPROVA (Invio)' : 'RIPROVA', { x: 150, y: 860, w: 780, h: 140 }, () => setGameScreen(GAME_SCREENS.CHARACTER_SELECT), { size: 64 });
}

function drawWinOverlay() {
  drawOverlay(game.overlayAlpha, '#001208');
  ui.panel(110, 230, 860, 780, palette.energy);
  ui.text('MISSIONE', { x: 140, y: 256, w: 800, h: 90 }, { size: 60, color: palette.gold1, align: 'center', font: 'pixel' });
  ui.text('COMPLETATA!', { x: 140, y: 346, w: 800, h: 90 }, { size: 56, color: palette.energy, align: 'center', font: 'pixel' });
  const rating = game.gemsCollected >= game.totalGems ? 3 : game.gemsCollected >= Math.ceil(game.totalGems * 0.7) ? 2 : 1;
  for (let i = 0; i < 3; i++) {
    ui.icon('star', 330 + i * 150, 456, 108, i < rating ? undefined : '#334455');
  }
  const points = game.score * game.scoreMultiplier;
  resultRow('Stelle', `${game.gemsCollected} / ${game.totalGems}`, 600, '#ffd23f');
  resultRow('Punti', String(points), 688, '#ffe66d');
  resultRow('Bonus tempo', `+${game.winBonus}`, 776, '#8dff8f');
  pixelRect(200, 868, 680, 6, '#334455');
  resultRow('Totale', String(points + game.winBonus), 890, palette.gold2);
  ui.button(game.inputMode === 'keys' ? 'GIOCA ANCORA (Invio)' : 'GIOCA ANCORA', { x: 150, y: 1050, w: 780, h: 130 }, () => setGameScreen(GAME_SCREENS.CHARACTER_SELECT), { size: 60 });
}

function renderScene(t) {
  ui.beginFrame();
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.imageSmoothingEnabled = false;

  if (game.transition) {
    const p = Math.min(1, game.transition.progress);
    const eased = 1 - (1 - p) * (1 - p);
    const offset = Math.round(WIDTH * eased);
    ctx.save();
    ctx.translate(WIDTH - offset, 0);
    drawWorld(game.cameraX, t);
    drawSparkles(t);
    drawBottomPanels();
    drawHUD();
    ctx.restore();
    ctx.save();
    ctx.translate(-offset, 0);
    ctx.drawImage(game.transition.offscreen, 0, 0);
    ctx.restore();
    return;
  }

  switch (game.screen) {
    case GAME_SCREENS.TITLE_SCREEN:
      drawTitleScreen(t);
      break;

    case GAME_SCREENS.CHARACTER_SELECT:
      drawCharacterSelection();
      break;

    case GAME_SCREENS.PLAYING:
      drawWorld(game.cameraX, t);
        drawSparkles(t);
      drawBottomPanels();
      drawHUD();
      break;

    case GAME_SCREENS.PAUSED:
      drawWorld(game.cameraX, t);
        drawSparkles(t);
      drawBottomPanels();
      drawHUD();
      drawPauseOverlay();
      break;

    case GAME_SCREENS.GAMEOVER:
      drawWorld(game.cameraX, t);
      drawBottomPanels();
      drawHUD();
      drawGameOverOverlay();
      break;

    case GAME_SCREENS.WIN:
      drawWorld(game.cameraX, t);
      drawBottomPanels();
      drawHUD();
      drawWinOverlay();
      break;
  }
}

function render(t) {
  const dt = lastTime ? Math.min(0.033, (t - lastTime) / 1000) : 0;
  lastTime = t;
  updateGame(dt);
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
        ui.buttons[0]?.action();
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

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  if (audio.init) audio.init();
  canvasTouch = { id: event.pointerId, x: event.clientX, screen: game.screen };
});

// Un solo percorso per tutte le schermate: scorri per cambiare eroe, tocca per premere
canvas.addEventListener('pointerup', (event) => {
  const touch = canvasTouch;
  canvasTouch = null;
  if (!touch || touch.id !== event.pointerId || touch.screen !== game.screen) return;

  if (game.screen === GAME_SCREENS.TITLE_SCREEN) {
    setGameScreen(GAME_SCREENS.CHARACTER_SELECT);
    return;
  }
  const dx = event.clientX - touch.x;
  if (game.screen === GAME_SCREENS.CHARACTER_SELECT && Math.abs(dx) > 40) {
    moveCharacterSelection(dx < 0 ? 1 : -1);
    return;
  }
  const rect = canvas.getBoundingClientRect();
  ui.hit((event.clientX - rect.left) * (WIDTH / rect.width), (event.clientY - rect.top) * (HEIGHT / rect.height))?.action();
});

function loadFonts() {
  const wanted = ['800 40px "Baloo 2"', '400 40px "Press Start 2P"'].map((font) => document.fonts.load(font, 'Àè'));
  return Promise.race([Promise.all(wanted), new Promise((resolve) => setTimeout(resolve, 3000))]).catch(() => null);
}

Promise.all([loadConfig(), loadSprites(), loadEnemySprites(), loadTerrainData(), loadFonts()]).then(async ([loadedConfig]) => {
  applyConfig(loadedConfig);
  logoImage = await loadImage('./assets/ui/logo.webp');
  await loadLevelBackgrounds();
  bindTouchControls();
  bindDpad();
  bindPauseButton();
  bindSwitchButton();
  resetGame();
  syncShell();
  requestAnimationFrame(render);
});
