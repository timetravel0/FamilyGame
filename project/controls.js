// Comandi touch: uno stick che nasce sotto il pollice e pochi pulsanti tondi.
//
//   metà dello stick   il pollice si appoggia dove vuole; poco = cammina, fino all'anello = corre,
//                      giù = scende più in fretta. Se il dito va oltre, lo stick lo segue:
//                      per girarsi basta tornare indietro di poco.
//   metà del salto     tutta la zona salta, non solo il pulsante: non serve guardare le dita.
//   Abilità e Cambia   pulsanti a parte, sopra la zona del salto.
//
// Ogni dito è seguito col suo pointerId: correre, saltare e usare l'abilità insieme funziona sempre.
const RADIUS = 52;        // raggio dello stick, in pixel CSS
const DEAD = 0.2;         // sotto questa frazione del raggio non succede nulla
const RUN_ON = 0.92;      // da qui si corre
const RUN_OFF = 0.7;      // si smette solo tornando qui: niente tremolio sul bordo
const FOLLOW = 1.15;      // oltre, lo stick segue il dito
const DOWN = 0.6;
const PREFS = 'familygame-comandi';

export const ABILITY_ICONS = {
  dad: '<path d="M3 9v6h4l6 4V5L7 9zM16 8.500a5 5 0 0 1 0 7M18.500 6a8.500 8.500 0 0 1 0 12"/>',
  mom: '<path d="M6 12l6-6 6 6M6 19l6-6 6 6"/>',
  kid: '<path d="M3 11a9 7 0 0 1 18 0zM3 11l9 9 9-9M12 11v9"/>',
  teen: '<path d="M13 2L5 13h6l-1 9 8-12h-6z"/>'
};

function loadPrefs() {
  try { return { lefty: false, large: false, ...JSON.parse(window.localStorage.getItem(PREFS)) }; } catch { return { lefty: false, large: false }; }
}

export function createControls({ onControl, onSwitch, onTouch, onResize }) {
  const $ = (id) => document.getElementById(id);
  const root = $('touch');
  const base = $('stick');
  const knob = $('stick-knob');
  const prefs = loadPrefs();
  const held = {};
  let stick = null;             // { id, x, y } centro attuale dello stick
  const jumps = new Set();      // dita che stanno saltando
  const abilities = new Set();

  const set = (name, on) => {
    if (Boolean(held[name]) === on) return;
    held[name] = on;
    onControl(name, on);
  };

  const radius = () => base.offsetWidth / 2 || RADIUS;

  function drawStick(dx = 0, dy = 0) {
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    base.classList.toggle('on', Boolean(stick));
    base.classList.toggle('run', Boolean(held.run));
    root.classList.toggle('moved', root.classList.contains('moved') || Boolean(held.left || held.right));
  }

  function placeBase() {
    if (!stick) { base.style.left = base.style.top = base.style.right = base.style.bottom = ''; return; }
    const box = root.getBoundingClientRect();
    base.style.right = base.style.bottom = 'auto';
    base.style.left = `${stick.x - box.left - radius()}px`;
    base.style.top = `${stick.y - box.top - radius()}px`;
  }

  function steer(event) {
    const r = radius();
    let dx = event.clientX - stick.x;
    let dy = event.clientY - stick.y;
    const far = Math.hypot(dx, dy);
    if (far > r * FOLLOW) {
      const k = 1 - (r * FOLLOW) / far;
      stick.x += dx * k;
      stick.y += dy * k;
      dx -= dx * k;
      dy -= dy * k;
      placeBase();
    }
    const side = Math.abs(dx) / r;
    set('left', dx < 0 && side > DEAD);
    set('right', dx > 0 && side > DEAD);
    set('run', side > (held.run ? RUN_OFF : RUN_ON));
    set('down', dy / r > DOWN && dy > Math.abs(dx));
    const shown = Math.min(1, r / (Math.hypot(dx, dy) || 1));
    drawStick(dx * shown, dy * shown);
  }

  function dropStick() {
    stick = null;
    for (const name of ['left', 'right', 'run', 'down']) set(name, false);
    placeBase();
    drawStick();
  }

  // Un'area che segue le sue dita. `down` e `up` ricevono l'evento.
  function track(element, down, move, up) {
    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      onTouch(event);
      try { element.setPointerCapture(event.pointerId); } catch { /* evento simulato */ }
      down(event);
    });
    if (move) element.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) element.addEventListener(type, up);
    element.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  track($('zone-move'), (event) => {
    if (stick) return;
    const box = $('zone-move').getBoundingClientRect();
    const r = radius() * 0.8;
    // Vicino al bordo dello schermo il centro resta un po' dentro, così c'è posto per tutti e due i versi
    stick = {
      id: event.pointerId,
      x: Math.max(box.left + r, Math.min(box.right - r, event.clientX)),
      y: Math.max(box.top + r, Math.min(box.bottom - r, event.clientY))
    };
    placeBase();
    steer(event);
  }, (event) => { if (event.pointerId === stick?.id) steer(event); }, (event) => { if (event.pointerId === stick?.id) dropStick(); });

  const hold = (element, fingers, name, button) => {
    const sync = () => { button.classList.toggle('active', fingers.size > 0); set(name, fingers.size > 0); };
    track(element, (event) => {
      // Un secondo dito che batte mentre il primo è ancora giù è un nuovo salto
      if (fingers.size) set(name, false);
      fingers.add(event.pointerId);
      sync();
      root.classList.add(`did-${name}`);
    }, null, (event) => { if (fingers.delete(event.pointerId)) sync(); });
  };
  hold($('zone-act'), jumps, 'jump', $('btn-jump'));
  hold($('btn-jump'), jumps, 'jump', $('btn-jump'));
  hold($('btn-ability'), abilities, 'ability', $('btn-ability'));
  track($('btn-switch'), () => onSwitch(), null, () => {});

  // Safari: niente zoom, lente o scorrimento mentre si gioca
  for (const type of ['touchstart', 'touchmove']) root.addEventListener(type, (event) => { if (event.cancelable) event.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (event) => event.preventDefault());

  function applyPrefs() {
    root.dir = prefs.lefty ? 'rtl' : 'ltr';   // lo specchio lo fanno le proprietà logiche del CSS
  }
  applyPrefs();

  let shown = '';
  return {
    prefs,
    toggle(name) {
      prefs[name] = !prefs[name];
      try { window.localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* vale fino alla chiusura */ }
      applyPrefs();
      onResize();
    },
    // Lascia andare tutto: pausa, telefono girato, app in secondo piano
    release() {
      jumps.clear();
      abilities.clear();
      dropStick();
      for (const name of Object.keys(held)) set(name, false);
      root.querySelectorAll('.active').forEach((element) => element.classList.remove('active'));
    },
    // `ready` da 0 a 1: l'anello attorno al pulsante si riempie mentre l'abilità si ricarica
    setAbility(key, name, color, ready) {
      const step = Math.round(ready * 24) / 24;
      const state = `${key}|${step}`;
      if (state === shown) return;
      const button = $('btn-ability');
      if (!shown.startsWith(`${key}|`)) {
        $('ability-icon').innerHTML = ABILITY_ICONS[key] || '';
        $('ability-name').textContent = name;
        button.setAttribute('aria-label', name);
        button.style.setProperty('--hero', color);
      }
      button.style.setProperty('--ready', `${step * 360}deg`);
      button.classList.toggle('waiting', step < 1);
      shown = state;
    }
  };
}
