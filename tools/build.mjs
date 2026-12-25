// Prepara dist/: esattamente ciò che va online, niente di più.
//   npm run build
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const from = path.join(root, 'project');
const dist = path.join(root, 'dist');
// Il server di sviluppo (server.js, package.json) resta fuori.
const SHIP = ['index.html', 'terrain-editor.html', '404.html', '_headers', 'main.js', 'ui.js', 'controls.js', 'assets.js', 'level-data.js',
  'storage.js', 'runtime.js', 'version.js', 'audio.js', 'pwa.js', 'manifest.webmanifest', 'terrain-editor.js', 'fonts', 'assets'];
const MAX_FILE = 500 * 1024;
const MAX_TOTAL = 5 * 1024 * 1024;

const fail = (message) => { console.error(`Build fermata: ${message}`); process.exit(1); };
const list = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).sort();

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
for (const item of SHIP) fs.cpSync(path.join(from, item), path.join(dist, item), { recursive: true });

// Una sola versione ovunque
const source = fs.readFileSync(path.join(dist, 'version.js'), 'utf8');
const version = source.match(/VERSION = '([^']+)'/)[1];
for (const file of ['package.json', 'project/package.json']) {
  const other = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')).version;
  if (other !== version) fail(`version.js dice ${version}, ${file} dice ${other}`);
}

// Impronta degli asset: cambia solo se cambiano, così il browser li tiene per sempre
const hash = crypto.createHash('sha256');
for (const file of list(path.join(dist, 'assets'))) hash.update(path.relative(dist, file)).update(fs.readFileSync(file));
const tag = hash.digest('hex').slice(0, 10);
if (!source.includes("ASSET_TAG = ''")) fail('version.js non ha ASSET_TAG da compilare');
const sizes = Object.fromEntries(list(path.join(dist, 'assets')).filter((f) => f.endsWith('.webp')).map((f) => [`./${path.relative(dist, f).split(path.sep).join('/')}`, fs.statSync(f).size]));
if (!source.includes('ASSET_SIZES = {}')) fail('version.js non ha ASSET_SIZES da compilare');
fs.writeFileSync(path.join(dist, 'version.js'), source.replace("ASSET_TAG = ''", `ASSET_TAG = '${tag}'`).replace('ASSET_SIZES = {}', `ASSET_SIZES = ${JSON.stringify(sizes)}`));

// Ogni modulo importato deve esserci davvero, e nessuna pagina deve chiamare altri siti
for (const file of list(dist).filter((f) => /\.(js|html|css)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8');
  for (const [, ref] of text.matchAll(/(?:from |src=|href=|url\()["'](\.\/[^"'?#]+)["']/g)) {
    if (!fs.existsSync(path.join(path.dirname(file), ref))) fail(`${path.relative(dist, file)} cita ${ref}, che non c'è`);
  }
  if (/(?:src|href)="https?:|url\(["']?https?:/.test(text)) fail(`${path.relative(dist, file)} carica risorse da un altro sito`);
}

// Le icone del manifest ci sono davvero
for (const { src } of JSON.parse(fs.readFileSync(path.join(dist, 'manifest.webmanifest'), 'utf8')).icons) {
  if (!fs.existsSync(path.join(dist, src))) fail(`il manifest cita ${src}, che non c'è`);
}

let total = 0;
for (const file of list(dist)) {
  const { size } = fs.statSync(file);
  total += size;
  if (size > MAX_FILE) fail(`${path.relative(dist, file)} pesa ${(size / 1024).toFixed(0)} KB, il limite è 500`);
}
if (total > MAX_TOTAL) fail(`il sito pesa ${(total / 1e6).toFixed(1)} MB, il limite è 5`);
console.log(`dist/ pronta: v${version}, asset ${tag}, ${list(dist).length} file, ${(total / 1e6).toFixed(2)} MB`);
