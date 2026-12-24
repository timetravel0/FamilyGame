// Server statico minimo, senza dipendenze: node tools/serve.mjs [cartella] [porta]
// Risolve gli indirizzi puliti (/terrain-editor) come farà Cloudflare.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

export function serve(folder, port = 0) {
  const base = path.resolve(folder);
  const server = http.createServer((req, res) => {
    let file = path.join(base, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(base)) { res.writeHead(403).end(); return; }
    if (file.endsWith(path.sep) || file === base) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) file += '.html';
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('Non trovato'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ url: `http://localhost:${server.address().port}/`, close: () => server.close() })));
}

if (process.argv[1] === import.meta.filename) {
  const { url } = await serve(process.argv[2] || 'project', Number(process.argv[3] || 3000));
  console.log(`Gioco: ${url}   Editor: ${url}terrain-editor`);
}
