// Prepara dist/: esattamente ciò che va online, niente di più.
//   npm run build
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const from = path.join(root, 'project');
const dist = path.join(root, 'dist');
// Il server di sviluppo (server.js, package.json) resta fuori.
const SHIP = ['index.html', 'terrain-editor.html', '404.html', '_headers', 'main.js', 'ui.js', 'controls.js', 'fx.js', 'assets.js', 'level-data.js',
  'storage.js', 'runtime.js', 'version.js', 'audio.js', 'pwa.js', 'sw.js', 'manifest.webmanifest', 'terrain-editor.js', 'fonts', 'assets'];
// Ciò che non serve a giocare: niente copia sul telefono, e se cambia non c'è un aggiornamento da annunciare.
const NOT_GAME = /^(terrain-editor\.\w+|404\.html|_headers|sw\.js|.*\.txt)$/;
const MAX_FILE = 500 * 1024;
const MAX_TOTAL = 5 * 1024 * 1024;

const fail = (message) => { console.error(`Build fermata: ${message}`); process.exit(1); };
const list = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).sort();

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
const name = (file) => path.relative(dist, file).split(path.sep).join('/');
const read = (file) => fs.readFileSync(path.join(dist, file), 'utf8');
const write = (file, text) => fs.writeFileSync(path.join(dist, file), text);
const digest = (data) => crypto.createHash('sha256').update(data).digest('hex').slice(0, 10);
const fill = (file, blank, value) => {
  const text = read(file);
  if (!text.includes(blank)) fail(`${file} non ha «${blank}» da compilare`);
  write(file, text.replace(blank, () => value));
};
for (const item of SHIP) fs.cpSync(path.join(from, item), path.join(dist, item), { recursive: true });

// Freno d'emergenza: un service worker che si toglie da solo al posto di quello vero
const off = /OFFLINE = false/.test(read('version.js'));
if (off) fs.copyFileSync(path.join(from, 'sw-off.js'), path.join(dist, 'sw.js'));
else if (!/OFFLINE = true/.test(read('version.js'))) fail('OFFLINE in version.js può essere solo true o false');

// Una sola versione ovunque
const version = read('version.js').match(/VERSION = '([^']+)'/)[1];
for (const file of ['package.json', 'project/package.json']) {
  const other = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')).version;
  if (other !== version) fail(`version.js dice ${version}, ${file} dice ${other}`);
}

// Impronta degli asset: cambia solo se cambiano, così il browser li tiene per sempre
const hash = crypto.createHash('sha256');
for (const file of list(path.join(dist, 'assets'))) hash.update(path.relative(dist, file)).update(fs.readFileSync(file));
const tag = hash.digest('hex').slice(0, 10);
const sizes = Object.fromEntries(list(path.join(dist, 'assets')).filter((f) => f.endsWith('.webp')).map((f) => [`./${name(f)}`, fs.statSync(f).size]));
fill('version.js', "ASSET_TAG = ''", `ASSET_TAG = '${tag}'`);
fill('version.js', 'ASSET_SIZES = {}', `ASSET_SIZES = ${JSON.stringify(sizes)}`);

// Ogni modulo importato deve esserci davvero, e nessuna pagina deve chiamare altri siti
for (const file of list(dist).filter((f) => /\.(js|html|css)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8');
  for (const [, ref] of text.matchAll(/(?:from |src=|href=|url\()["'](\.\/[^"'?#]+)["']/g)) {
    if (!fs.existsSync(path.join(path.dirname(file), ref))) fail(`${path.relative(dist, file)} cita ${ref}, che non c'è`);
  }
  // Eccezione unica: il link di ritorno allo store nella splash canonica HiddenBytes
  // (navigazione su tocco, nessuna risorsa caricata). Tutto il resto resta vietato.
  const checked = text.replaceAll('href="https://worlds.hiddenbytes.dev/"', '');
  if (/(?:src|href)="https?:|url\(["']?https?:/.test(checked)) fail(`${path.relative(dist, file)} carica risorse da un altro sito`);
}

// Le icone del manifest ci sono davvero
for (const { src } of JSON.parse(fs.readFileSync(path.join(dist, 'manifest.webmanifest'), 'utf8')).icons) {
  if (!fs.existsSync(path.join(dist, src))) fail(`il manifest cita ${src}, che non c'è`);
}

// Un'impronta sola per tutto il gioco, scritta nell'indirizzo di ogni file di codice: pagina, codice e copia
// senza rete sono della stessa versione o non stanno insieme, anche se ci si dimentica di alzare il numero.
const game = list(dist).map(name).filter((file) => !NOT_GAME.test(file));
const build = `${version}-${digest([...game, 'sw.js'].map((file) => file + digest(fs.readFileSync(path.join(dist, file)))).join())}`;
fill('version.js', "BUILD = ''", `BUILD = '${build}'`);
write('fonts/fonts.css', read('fonts/fonts.css').replace(/url\("\.\/([^"]+)"\)/g, (_, font) => `url("./${font}?v=${digest(fs.readFileSync(path.join(dist, 'fonts', font)))}")`));
write('manifest.webmanifest', read('manifest.webmanifest').replace(/"(\.\/assets\/[^"]+)"/g, `"$1?v=${tag}"`));
const CODE = /\.(js|css|html)$/;
for (const file of list(dist).map(name).filter((one) => CODE.test(one) && !['sw.js', '404.html'].includes(one))) {
  const text = read(file)
    .replace(/((?:from |src=|href=)["']\.\/[\w/-]+\.(?:js|css))(["'])/g, `$1?v=${build}$2`)
    .replace(/((?:src|href)="\.\/assets\/[^"?]+)"/g, `$1?v=${tag}"`);
  write(file, file.endsWith('.html') ? text.replace('<head>', `<head>\n    <meta name="build" content="${build}" />`) : `${text}\n/* build ${build} */\n`);
}

// Ciò che resta sul telefono per giocare senza rete: tutto il gioco che c'è in dist/, con l'indirizzo che chiede davvero
const address = (file) => {
  if (file === 'index.html') return './';
  if (file.startsWith('assets/')) return `./${file}?v=${tag}`;
  if (file.endsWith('.woff2')) return `./${file}?v=${digest(fs.readFileSync(path.join(dist, file)))}`;
  return CODE.test(file) ? `./${file}?v=${build}` : `./${file}`;
};
const offline = game.map((file) => [address(file), CODE.test(file) ? 0 : fs.statSync(path.join(dist, file)).size]);
const weight = game.reduce((sum, file) => sum + fs.statSync(path.join(dist, file)).size, 0);
if (!off) {
  fill('sw.js', "BUILD = ''", `BUILD = '${build}'`);
  fill('sw.js', 'FILES = []', `FILES = ${JSON.stringify(offline)}`);
}

let total = 0;
for (const file of list(dist)) {
  const { size } = fs.statSync(file);
  total += size;
  if (size > MAX_FILE) fail(`${path.relative(dist, file)} pesa ${(size / 1024).toFixed(0)} KB, il limite è 500`);
}
if (total > MAX_TOTAL) fail(`il sito pesa ${(total / 1e6).toFixed(1)} MB, il limite è 5`);
console.log(`dist/ pronta: ${build}, asset ${tag}, ${list(dist).length} file, ${(total / 1e6).toFixed(2)} MB; ${off ? 'COPIA SENZA RETE SPENTA' : `senza rete ${offline.length} file, ${(weight / 1e6).toFixed(2)} MB`}`);
