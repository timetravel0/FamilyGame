// Quanto si aspetta davanti alla barra: prima visita e ritorno, a 10 Mbit/s e 40 ms, mediana di 5.
//   node tests/load.mjs [cartella] [altra cartella...]
import { chromium } from 'playwright-core';
import path from 'node:path';
import { launchOptions, root, sleep } from './lib.mjs';
import { serve } from '../tools/serve.mjs';

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
for (const folder of process.argv.slice(2).length ? process.argv.slice(2) : ['dist']) {
  const site = await serve(path.resolve(root, folder), 0, { live: true, slow: { latency: 40, bytes: 1.25e6 } });
  const runs = { paint: [], cold: [], warm: [] };
  for (let i = 0; i < 5; i++) {
    const browser = await chromium.launch(launchOptions());
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const open = async () => { const t = Date.now(); await page.goto(site.url); await page.waitForSelector('#loading', { state: 'detached', timeout: 60000 }); return Date.now() - t; };
    runs.cold.push(await open());
    runs.paint.push(await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0));
    // Il ritorno: la copia per giocare senza rete ha finito di arrivare
    await page.evaluate(async () => { if (navigator.serviceWorker && document.querySelector('link[rel=manifest]')) await navigator.serviceWorker.ready; });
    await sleep(500);
    runs.warm.push(await open());
    await browser.close();
  }
  await site.close();
  console.log(`${folder}: prima immagine ${Math.round(median(runs.paint))} ms, si gioca a freddo in ${median(runs.cold)} ms (${runs.cold.join(' ')}), al ritorno in ${median(runs.warm)} ms (${runs.warm.join(' ')})`);
}
