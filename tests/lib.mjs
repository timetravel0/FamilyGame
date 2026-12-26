import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { serve } from '../tools/serve.mjs';

export const root = path.resolve(import.meta.dirname, '..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Usa il Chrome già installato; CHROME_PATH per indicarne un altro.
export function launchOptions() {
  const known = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
  const options = { args: ['--mute-audio', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])] };
  return known ? { ...options, executablePath: known } : { ...options, channel: 'chrome' };
}

export async function open(folder = 'dist') {
  const site = await serve(path.resolve(root, folder), 0, { live: true });
  const browser = await chromium.launch(launchOptions())
    .catch((error) => { site.close(); console.error('Serve Google Chrome installato (o CHROME_PATH).\n', error.message); process.exit(1); });
  return { site, browser, close: async () => { await browser.close(); site.close(); } };
}

// Solo nel test: in coda a main.js, una finestra sullo stato interno. I file del gioco non cambiano.
export const WINDOW = ';window.__fg = { game, fx: typeof fx === "undefined" ? null : fx, hudFx: typeof hudFx === "undefined" ? null : hudFx, pwa, updateNow, controls, ui, touch, setControlState, setGameScreen, updateGame, confirmCharacterSelection, retry: retryFromArea, surf: getTerrainSurfaceAt, place: placeFamilyAt, loadLevel: loadLevelState, ready: () => true, scaleOf: (s) => sectionScale(getCurrentLevelDefinition(), s), get areas() { return LEVEL_SEGMENTS.length; } };';

export async function page(browser, { width = 390, height = 844, touch = true, expose = false, context = null, offline = false } = {}) {
  // Con il service worker attivo Playwright non può modificare le risposte: lo si accende solo dove è lui la prova
  context ||= await browser.newContext({ serviceWorkers: offline ? 'allow' : 'block', viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const p = await context.newPage();
  p.problems = [];
  p.on('console', (m) => { if (!/blocked by Playwright|willReadFrequently/.test(m.text()) && ['error', 'warning'].includes(m.type())) p.problems.push(`console ${m.type()}: ${m.text()} ${m.location().url || ''}`); });
  p.on('pageerror', (e) => p.problems.push(`errore: ${e.message}`));
  p.on('requestfailed', (r) => { if (!r.failure()?.errorText.includes('ABORTED')) p.problems.push(`richiesta fallita: ${r.url()}`); });
  p.on('response', (r) => { if (r.status() >= 400) p.problems.push(`${r.status()}: ${r.url()}`); });
  if (expose) {
    await p.route('**/main.js*', async (route) => {
      const response = await route.fetch();
      const body = `${await response.text()}\n${WINDOW}`;
      await route.fulfill({ response, body, headers: { ...response.headers(), 'content-length': String(Buffer.byteLength(body)) } });
    });
  }
  return p;
}

// Una pubblicazione vera di un'altra versione: copia il progetto, cambia ciò che serve e lancia la build di sempre.
export function publish({ version, edit = () => {} } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'familygame-'));
  for (const item of ['project', 'tools', 'package.json']) fs.cpSync(path.join(root, item), path.join(home, item), { recursive: true });
  const change = (file, turn) => fs.writeFileSync(path.join(home, file), turn(fs.readFileSync(path.join(home, file), 'utf8')));
  if (version) {
    change('project/version.js', (text) => text.replace(/VERSION = '[^']+'/, `VERSION = '${version}'`));
    for (const file of ['package.json', 'project/package.json']) change(file, (text) => text.replace(/"version": "[^"]+"/, `"version": "${version}"`));
  }
  change('project/main.js', (text) => `${text}\n${WINDOW}\n`);
  edit(change);
  execFileSync(process.execPath, [path.join(home, 'tools/build.mjs')], { stdio: 'pipe' });
  return path.join(home, 'dist');
}
