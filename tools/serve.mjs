#!/usr/bin/env node
// Dev server with no dependencies (team PL): serves the sources as ES modules.
// node tools/serve.mjs [port]  →  http://localhost:5173/  · sandbox: /sandbox.html?game=digits&lv=5
// Before each request rebuilds src/content/strings.js if content/*.json changed.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, buildContent } from './build.mjs';

const port = +process.argv[2] || 5173;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

http.createServer((req, res) => {
  try { buildContent(); } catch (e) { console.error('content:', e.message); }
  const url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Зерде dev: http://localhost:${port}/  ·  песочница: http://localhost:${port}/sandbox.html`));
