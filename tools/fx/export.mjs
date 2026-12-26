// Genera gli effetti con l'editor OpenFX vero: apre una copia locale, imposta ogni ricetta dai comandi
// dell'ispettore, preme «Export FX» e tiene foglio e JSON così come escono, in art/fx/<nome>/.
//   node tools/fx/export.mjs <cartella di OpenFX> [nome...]
// OpenFX: https://github.com/selimagirel/OpenFX (MIT). Provenienza di ogni effetto: docs/references.md.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { launchOptions, root } from '../../tests/lib.mjs';
import { serve } from '../serve.mjs';

const [folder, ...only] = process.argv.slice(2);
if (!folder) { console.error('Serve la cartella di OpenFX'); process.exit(1); }
const recipes = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'recipes.json'), 'utf8'));

// Lo ZIP di OpenFX non è compresso: basta leggere le intestazioni dei file.
function unzip(data) {
  const files = {};
  for (let at = 0; data.readUInt32LE(at) === 0x04034b50;) {
    if (data.readUInt16LE(at + 8) !== 0) throw new Error('ZIP compresso: non previsto');
    const size = data.readUInt32LE(at + 18);
    const name = data.readUInt16LE(at + 26);
    const from = at + 30 + name + data.readUInt16LE(at + 28);
    files[data.toString('utf8', at + 30, at + 30 + name)] = data.subarray(from, from + size);
    at = from + size;
  }
  return files;
}

const site = await serve(folder, 0, { live: true });
const browser = await chromium.launch(launchOptions());
const page = await browser.newPage({ acceptDownloads: true });
await page.route('**/*', (route) => (route.request().url().startsWith(site.url) ? route.continue() : route.abort()));
await page.goto(site.url);
await page.waitForSelector('#cards button', { state: 'attached' });

for (const [name, recipe] of Object.entries(recipes)) {
  if (only.length && !only.includes(name)) continue;
  await page.evaluate(({ preset, settings }) => {
    const $ = (id) => document.getElementById(id);
    [...document.querySelectorAll('#cards button')].find((card) => card.textContent === preset).click();
    $('reset').click();
    const set = (element, value, event) => { element.value = value; element.dispatchEvent(new Event(event)); };
    set($('res'), settings.res, 'change');
    set($('fps'), settings.fps, 'change');
    for (const key of ['count', 'glow', 'density', 'scale', 'timing']) {
      if (settings[key] !== undefined) set($(key), key === 'count' ? settings[key] : Math.round(settings[key] * 100), 'input');
    }
    settings.colors.forEach((color, i) => set($('colors').children[i], color, 'input'));
    for (let i = 1; i < (settings.seed || 1); i++) $('shuffle').click();
    $('format').selectedIndex = 0;
  }, recipe);
  await page.waitForTimeout(400);
  const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('save').click())]);
  const files = unzip(fs.readFileSync(await download.path()));
  const atlas = JSON.parse(files['atlas.json']);
  // Ciò che è uscito deve essere ciò che si è chiesto: la ricetta è la prova di provenienza
  for (const [key, value] of Object.entries(recipe.settings)) {
    if (JSON.stringify(atlas.settings[key]) !== JSON.stringify(value)) throw new Error(`${name}: ${key} è ${JSON.stringify(atlas.settings[key])}, non ${JSON.stringify(value)}`);
  }
  const out = path.join(root, 'art/fx', name);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'sheet.png'), files['sheet.png']);
  fs.writeFileSync(path.join(out, 'atlas.json'), files['atlas.json']);
  console.log(`${name}: ${recipe.preset}, ${atlas.frames.length} fotogrammi, ${(files['sheet.png'].length / 1024).toFixed(0)} KB`);
}
await browser.close();
await site.close();
