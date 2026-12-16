// Preview server for Echo Gallery: `node serve.ts [--port 8123]`.
//
// The game is static files under game/, so this is the smallest honest
// static server: Node standard library only, bound to localhost, paths
// confined to game/, no-store so a refresh always shows the latest paint.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const portArg = process.argv.indexOf('--port');
const asked = portArg >= 0 ? Number(process.argv[portArg + 1]) : NaN;
const port = Number.isInteger(asked) && asked > 0 && asked < 65536 ? asked : 8123;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end('bad request');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const target = resolve(join(root, '.' + pathname));
  if (target !== root && !target.startsWith(root + sep)) {
    res.writeHead(403).end('outside the gallery');
    return;
  }
  try {
    const body = await readFile(target);
    res.writeHead(200, {
      'content-type': TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end('no such painting');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Echo Gallery preview at http://localhost:${port}/ (serving game/)`);
});
