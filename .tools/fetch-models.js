import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'models');
const DRY_RUN = process.argv.includes('--dry-run');

const JOBS = [
  { repo: 'benangeloh/wall-e-threejs', src: 'models/wall-e.glb', out: 'wall-e-a.glb' },
  { repo: 'benangeloh/wall-e-threejs', src: 'models/wall_e_keys.glb', out: 'wall-e-keys.glb' },
  { repo: 'SeonBoadita/WALL-E-3D-Model', src: 'model/wall-e.glb', out: 'wall-e-b.glb' },
];

async function download(repo, src, out) {
  for (const branch of ['main', 'master']) {
    const url = `https://raw.githubusercontent.com/${repo}/${branch}/${src}`;
    if (DRY_RUN) { console.log('PLAN', out, url); continue; }
    const r = await fetch(url, { headers: { 'user-agent': 'dsh-jarvis' } });
    if (!r.ok) continue;
    const buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(path.join(OUT, out), buf);
    console.log('OK', out, (buf.length / 1048576).toFixed(1) + ' MB', 'from', url);
    return true;
  }
  if (!DRY_RUN) console.log('FAIL', out);
  return DRY_RUN;
}

if (!DRY_RUN) fs.mkdirSync(OUT, { recursive: true });
for (const j of JOBS) {
  if (!await download(j.repo, j.src, j.out)) process.exitCode = 1;
}
