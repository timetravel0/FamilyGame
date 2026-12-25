// Attrezzi delle prove senza rete e di aggiornamento: un sito che si spegne, si riaccende e cambia versione.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { serve } from '../tools/serve.mjs';
import { launchOptions, root } from './lib.mjs';

const PORT = 3192;
export const url = `http://localhost:${PORT}/`;
export const port = PORT;
export const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
export const browser = await chromium.launch(launchOptions());

let failed = 0;
const say = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'ERRORE'} ${name}${detail !== '' ? ` (${detail})` : ''}`); };
export const step = async (name, run) => { try { say(name, true, await run() ?? ''); } catch (error) { say(name, false, error.message.split('\n')[0]); } };
export const must = (ok, why) => { if (!ok) throw new Error(why); };

let site = null;
export const asked = [];   // tutto ciò che il server si è visto chiedere
export const offline = async () => { await site?.close(); site = null; };
export const online = async (folder) => { await offline(); site = await serve(folder, PORT, { live: true, seen: (what) => asked.push(what) }); };
export const finish = async () => { await browser.close(); await offline(); process.exit(failed ? 1 : 0); };

export const ready = (p) => p.waitForSelector('#loading', { state: 'detached', timeout: 30000 });
export const load = async (p) => { await p.goto(url); await ready(p); };
export const copies = (p) => p.evaluate(async () => { const out = {}; for (const key of await caches.keys()) out[key] = (await (await caches.open(key)).keys()).map((r) => r.url.replace(location.origin, '')); return out; });
export const installed = (p) => p.evaluate(async () => { await navigator.serviceWorker.ready; });
export const texts = (p) => p.evaluate(async () => { __fg.ui.audit = []; await new Promise((r) => setTimeout(r, 200)); const out = __fg.ui.audit.map((one) => one.text); __fg.ui.audit = null; return out; });
export const badge = async (p) => (await texts(p)).find((one) => /^v\d/.test(one));
// Senza rete il browser scrive da sé che il controllo di aggiornamento non è riuscito: non è un errore del gioco
export const real = (p) => p.problems.filter((one) => !/sw\.js/.test(one));
