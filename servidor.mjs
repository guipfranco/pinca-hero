import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.dirname(fileURLToPath(import.meta.url));
const porta = Number(process.env.PORT || 5178);
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    const arq = path.normalize(path.join(raiz, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname)));
    if (!arq.startsWith(raiz + path.sep)) { res.writeHead(403).end(); return; }
    const dados = await readFile(arq);
    res.writeHead(200, { 'content-type': tipos[path.extname(arq)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(dados);
  } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500).end(); }
}).listen(porta, '127.0.0.1', () => console.log('http://localhost:' + porta));
