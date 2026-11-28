const fs = require('node:fs');
const path = require('node:path');

const OUT = path.join(__dirname, '..', 'models');
fs.mkdirSync(OUT, { recursive: true });

const JOBS = [
  { repo: 'benangeloh/wall-e-threejs', src: 'models/wall-e.glb', out: 'wall-e-a.glb' },
  { repo: 'benangeloh/wall-e-threejs', src: 'models/wall_e_keys.glb', out: 'wall-e-keys.glb' },
  { repo: 'SeonBoadita/WALL-E-3D-Model', src: 'model/wall-e.glb', out: 'wall-e-b.glb' },
];

async function download(repo, src, out) {
  for (const branch of ['main', 'master']) {
    const url = `https://raw.githubusercontent.com/${repo}/${branch}/${src}`;
    const r = await fetch(url, { headers: { 'user-agent': 'dsh-jarvis' } });
    if (!r.ok) continue;
    const buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(path.join(OUT, out), buf);
    console.log('OK', out, (buf.length / 1048576).toFixed(1) + ' MB', 'from', url);
    return true;
  }
  console.log('FAIL', out);
  return false;
}

(async () => {
  for (const j of JOBS) await download(j.repo, j.src, j.out);
})();
