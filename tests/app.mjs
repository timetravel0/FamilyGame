// Manifest, icone e invito per i genitori.   npm run test:all
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { open, page, root, sleep } from './lib.mjs';
import { press, screenOf, tapGame } from './player.mjs';

const { site, browser, close } = await open('dist');
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'ERRORE'} ${name}${detail !== '' ? ` (${detail})` : ''}`); };

const response = await fetch(`${site.url}manifest.webmanifest`);
const manifest = await response.json();
check('il manifest ha nome, lingua e schermo intero', manifest.name === 'Famiglia in Avventura' && manifest.lang === 'it' && manifest.display === 'standalone');
for (const icon of manifest.icons) {
  const file = path.join(root, 'dist', new URL(icon.src, 'http://x/').pathname);
  const { width, height } = await sharp(fs.readFileSync(file)).metadata();
  check(`icona ${icon.sizes}${icon.purpose ? ` ${icon.purpose}` : ''}`, icon.sizes === `${width}x${height}`);
}

const visit = async (context, before) => {
  const p = await page(browser, { expose: true, context });
  if (before) await p.addInitScript(before);
  await p.goto(site.url);
  await p.waitForFunction(() => window.__fg?.game.family.length);
  await sleep(300);
  return p;
};
const invite = (p) => p.evaluate(() => __fg.pwa.invite);
const iphone = () => Object.defineProperty(navigator, 'standalone', { value: false });

let p = await visit(null);
check('nessun invito dove non serve', await invite(p) === null);
await p.context().close();

p = await visit(null, iphone);
check('su iPhone l\'invito spiega cosa toccare', await invite(p) === 'ios');
await press(p, 'Ho capito');
check('Ho capito lo chiude e resta nel titolo', await invite(p) === null && await screenOf(p) === 'titleScreen');
let again = await visit(p.context(), iphone);
check('non torna più', await invite(again) === null);
await p.context().close();

p = await visit(null, iphone);
await tapGame(p, 540, 900);
check('chi lo ignora gioca lo stesso, con un tocco solo', await screenOf(p) === 'characterSelect');
again = await visit(p.context(), iphone);
check('e non lo rivede', await invite(again) === null);
await p.context().close();

p = await visit(null, () => Object.defineProperty(navigator, 'standalone', { value: true }));
check('dentro l\'app installata non c\'è', await invite(p) === null);
await p.context().close();

p = await visit(null);
await p.evaluate(() => { window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => { window.asked = true; } })); });
check('dove il browser sa farlo c\'è il pulsante', await invite(p) === 'button');
await press(p, 'Aggiungi');
check('e il pulsante lo chiede al browser', await p.evaluate(() => window.asked === true));
check('nessun errore', !p.problems.length, p.problems.join(' | '));

await close();
process.exit(failed ? 1 : 0);
