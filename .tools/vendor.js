import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', 'vendor');
const TAG = 'r170';

const FILES = [
  ['build/three.module.js', 'three.module.js'],
  ['examples/jsm/loaders/GLTFLoader.js', 'addons/loaders/GLTFLoader.js'],
  ['examples/jsm/utils/BufferGeometryUtils.js', 'addons/utils/BufferGeometryUtils.js'],
  ['examples/jsm/controls/OrbitControls.js', 'addons/controls/OrbitControls.js'],
  ['examples/jsm/environments/RoomEnvironment.js', 'addons/environments/RoomEnvironment.js'],
];

const HOSTS = [
  (p) => `https://raw.githubusercontent.com/mrdoob/three.js/${TAG}/${p}`,
  (p) => `https://unpkg.com/three@0.170.0/${p}`,
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function grab(p) {
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const host of HOSTS) {
      try {
        const r = await fetch(host(p), { headers: { 'user-agent': 'dsh-jarvis' } });
        if (r.ok) return await r.text();
      } catch { /* try next */ }
    }
    await sleep(600);
  }
  return null;
}

for (const [src, dest] of FILES) {
  const text = await grab(src);
  if (!text) { console.log('FAIL', src); continue; }
  const out = path.join(ROOT, dest);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  console.log('OK', dest, Math.round(text.length / 1024) + 'KB');
}
