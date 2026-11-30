import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8765);
const PUBLIC_FILES = new Set(['viewer.html', 'pet.html', 'skins.json', 'expressions.json']);
const PUBLIC_DIRS = new Set(['models', 'vendor', 'video']);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
};

export function createViewerServer(root = ROOT) {
  root = path.resolve(root);
  return http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end('method not allowed');
    }
    let rel;
    try { rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/\\/g, '/'); }
    catch { res.writeHead(400); return res.end('bad url'); }
    if (!rel.startsWith('/') || rel.includes('\0')) { res.writeHead(400); return res.end('bad url'); }
    if (rel === '/') rel = '/viewer.html';

    const file = path.resolve(root, '.' + rel);
    const relative = path.relative(root, file);
    const parts = relative.split(path.sep);
    if (path.isAbsolute(relative) || parts.some((part) => part.startsWith('.')) ||
        !(PUBLIC_FILES.has(relative) || (PUBLIC_DIRS.has(parts[0]) && MIME[path.extname(file).toLowerCase()]))) {
      res.writeHead(403); return res.end('forbidden');
    }

    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
      const mime = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': st.size,
        'Cache-Control': 'no-cache',
      });
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(file);
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createViewerServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log('JARVIS 3D viewer: http://127.0.0.1:' + server.address().port + '/viewer.html');
  });
}
