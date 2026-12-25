// Server statico minimo, senza dipendenze: node tools/serve.mjs [cartella] [porta]
// Risolve gli indirizzi puliti (/terrain-editor) come farà Cloudflare. Per dist/ applica anche `_headers`,
// con ETag e 304: così le prove di cache e senza rete vedono le stesse regole del sito vero.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

// `_headers`: un percorso per riga, sotto le sue intestazioni rientrate. `*` vale qualsiasi cosa.
function readRules(file) {
  const rules = [];
  if (!fs.existsSync(file)) return rules;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (/^\s/.test(line)) rules.at(-1).headers.push(line.trim().split(/:\s*(.*)/).slice(0, 2));
    else rules.push({ test: new RegExp(`^${line.trim().split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`), headers: [] });
  }
  return rules;
}

export function serve(folder, port = 0, { live = false, slow = null, seen = null } = {}) {
  const base = path.resolve(folder);
  const rules = live ? readRules(path.join(base, '_headers')) : [];
  // `slow: { latency, bytes }`: una linea sola, con attesa in ms e byte al secondo, divisa tra tutte le richieste
  let free = 0;
  const pour = async (res, body) => {
    for (let at = 0; at < body.length; at += 16384) {
      const part = body.subarray(at, at + 16384);
      free = Math.max(free, Date.now()) + part.length / slow.bytes * 1000;
      await new Promise((r) => setTimeout(r, free - Date.now()));
      res.write(part);
    }
    res.end();
  };
  const server = http.createServer(async (req, res) => {
    seen?.(req.url);
    if (slow) await new Promise((r) => setTimeout(r, slow.latency));
    let file = path.join(base, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(base)) { res.writeHead(403).end(); return; }
    if (file.endsWith(path.sep) || file === base) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) file += '.html';
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('Non trovato'); return; }
    const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' };
    if (!live) { res.writeHead(200, headers); fs.createReadStream(file).pipe(res); return; }
    const body = fs.readFileSync(file);
    const where = new URL(req.url, 'http://localhost').pathname;
    Object.assign(headers, { 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: `"${crypto.createHash('sha256').update(body).digest('hex').slice(0, 16)}"`, 'Content-Length': body.length });
    for (const rule of rules) if (rule.test.test(where)) for (const [name, value] of rule.headers) headers[name] = value;
    if (req.headers['if-none-match'] === headers.ETag) { delete headers['Content-Length']; res.writeHead(304, headers).end(); return; }
    res.writeHead(200, headers);
    if (slow) await pour(res, body); else res.end(body);
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ url: `http://localhost:${server.address().port}/`, close: () => { const done = new Promise((r) => server.close(r)); server.closeAllConnections(); return done; } })));
}

if (process.argv[1] === import.meta.filename) {
  const { url } = await serve(process.argv[2] || 'project', Number(process.argv[3] || 3000));
  console.log(`Gioco: ${url}   Editor: ${url}terrain-editor`);
}
