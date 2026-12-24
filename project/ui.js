// Interfaccia disegnata sul canvas.
// Regola unica: nessun testo si disegna senza dichiarare lo spazio che ha a disposizione.
// Se non ci sta, si rimpicciolisce; `audit` registra i riquadri e i test verificano
// che non si sovrappongano e non escano dallo schermo.

const FONTS = {
  ui: (size) => `800 ${size}px "Baloo 2", system-ui, sans-serif`,
  pixel: (size) => `400 ${size}px "Press Start 2P", monospace`
};
const MIN_SIZE = { ui: 32, pixel: 22 };

const ICONS = {
  heart: { color: '#ef4874', rows: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'] },
  star: { color: '#ffd23f', rows: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.###.###.', '.#.....#.'] },
  sword: { color: '#dfe8f5', rows: ['......##', '.....###', '....###.', '#..###..', '.####...', '..##....', '.#.##...', '#...#...'] },
  shield: { color: '#8fb7e8', rows: ['#######', '#######', '#######', '#######', '.#####.', '..###..', '...#...'] },
  boot: { color: '#d08a4e', rows: ['.###...', '.###...', '.###...', '.####..', '.######', '.######', '.#.....'] },
  right: { color: '#ffd23f', rows: ['#...', '##..', '###.', '####', '###.', '##..', '#...'] },
  left: { color: '#ffd23f', rows: ['...#', '..##', '.###', '####', '.###', '..##', '...#'] }
};

export function createUi(ctx) {
  const ui = { audit: null, buttons: [] };

  ui.beginFrame = () => { ui.buttons = []; if (ui.audit) ui.audit.length = 0; };

  // Disegna `text` dentro il riquadro {x, y, w, h}, centrato in verticale.
  ui.text = (text, box, { size = 44, color = '#f4f6ff', align = 'left', font = 'ui', stroke = '#020816', lines = 1, log = true } = {}) => {
    const min = MIN_SIZE[font];
    const value = String(text);
    let rows = [value];
    let px = size;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    const pad = (s) => Math.max(4, s * 0.16);
    const widest = () => Math.max(...rows.map((row) => ctx.measureText(row).width)) + pad(px);
    const lineH = () => px * (font === 'ui' ? 1.08 : 1.35);
    for (; ; px -= 2) {
      ctx.font = FONTS[font](px);
      rows = lines > 1 ? wrap(value, box.w - pad(px)) : [value];
      if ((widest() <= box.w && rows.length <= lines && rows.length * lineH() <= box.h + 2) || px <= min) break;
    }
    const w = widest();
    const total = rows.length * lineH();
    const x = align === 'center' ? box.x + box.w / 2 : align === 'right' ? box.x + box.w - pad(px) / 2 : box.x + pad(px) / 2;
    const top = box.y + (box.h - total) / 2;
    ctx.textAlign = align;
    ctx.lineWidth = pad(px);
    ctx.strokeStyle = stroke;
    ctx.fillStyle = color;
    rows.forEach((row, i) => {
      const y = top + lineH() * i + lineH() / 2 + px * (font === 'ui' ? 0.32 : 0.5);
      ctx.strokeText(row, x, y);
      ctx.fillText(row, x, y);
    });
    ctx.restore();
    if (ui.audit && log) {
      const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w + pad(px) / 2 : box.x;
      ui.audit.push({ text: value, x: left, y: top, w, h: total, px, font, fits: w <= box.w + 1 && total <= box.h + 3 && rows.length <= lines });
    }
    return w;
  };

  function wrap(value, width) {
    const rows = [];
    let row = '';
    for (const word of value.split(' ')) {
      const next = row ? `${row} ${word}` : word;
      if (row && ctx.measureText(next).width > width) { rows.push(row); row = word; } else row = next;
    }
    rows.push(row);
    return rows;
  }

  ui.rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  // Icona a pixel alta circa `h`, con bordo scuro. Niente glifi: su iPhone diventerebbero emoji.
  ui.icon = (name, x, y, h, color) => {
    const icon = ICONS[name];
    const u = Math.max(1, Math.round(h / icon.rows.length));
    const each = (fn) => icon.rows.forEach((row, r) => [...row].forEach((c, k) => { if (c === '#') fn(x + k * u, y + r * u); }));
    const b = Math.max(2, Math.round(u * 0.6));
    each((px, py) => ui.rect(px - b, py - b, u + b * 2, u + b * 2, '#020816'));
    each((px, py) => ui.rect(px, py, u, u, color || icon.color));
    return icon.rows[0].length * u;
  };

  ui.panel = (x, y, w, h, accent) => {
    ui.rect(x, y, w, h, '#020816');
    ui.rect(x + 8, y + 8, w - 16, h - 16, '#07152a');
    ui.rect(x, y, w, 8, accent);
    ui.rect(x, y + h - 8, w, 8, accent);
  };

  ui.button = (label, box, action, { fill = '#168f35', edge = '#0b531f', size = 46, color = '#ffffff' } = {}) => {
    ui.rect(box.x, box.y, box.w, box.h, edge);
    ui.rect(box.x + 8, box.y + 8, box.w - 16, box.h - 22, fill);
    ui.text(label, { x: box.x + 20, y: box.y + 6, w: box.w - 40, h: box.h - 18 }, { size, color, align: 'center' });
    ui.buttons.push({ ...box, action });
  };

  // Tolleranza generosa: le dita dei bambini non sono un mouse.
  ui.hit = (x, y, slack = 14) => ui.buttons.find((b) => x >= b.x - slack && x <= b.x + b.w + slack && y >= b.y - slack && y <= b.y + b.h + slack);

  return ui;
}
