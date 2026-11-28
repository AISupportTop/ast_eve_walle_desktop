// GLB survey / verifier — no dependencies.
// Usage: node .tools/glb-inspect.mjs [file ...]   (default: every *.glb in models/)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODEL_DIR = path.join(HERE, '..', 'models');

export function parseGLB(file) {
  const buf = fs.readFileSync(file);
  if (buf.length < 20) throw new Error('file too small (' + buf.length + ' bytes)');
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB (bad magic)');
  const version = buf.readUInt32LE(4);
  const total = buf.readUInt32LE(8);
  let off = 12, json = null, binLen = 0, bin = null;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32LE(off);
    const type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8').trim());
    if (type === 0x004e4942) { binLen = len; bin = data; }
    off += 8 + len + ((4 - (len % 4)) % 4);
  }
  if (!json) throw new Error('no JSON chunk');
  return { version, total, json, binLen, bin };
}

function clipDuration(json, anim) {
  let max = 0;
  for (const s of anim.samplers || []) {
    const acc = json.accessors?.[s.input];
    if (acc?.max?.length) max = Math.max(max, acc.max[0]);
  }
  return max;
}

function animTargets(json, anim) {
  const names = new Set();
  for (const ch of anim.channels || []) {
    const n = json.nodes?.[ch.target?.node]?.name;
    if (n) names.add(n);
  }
  return [...names];
}

export function summarize(file) {
  const { version, total, json, binLen } = parseGLB(file);
  const nodes = json.nodes || [];
  const meshes = json.meshes || [];
  const anims = json.animations || [];
  const tris = meshes.reduce((n, m) => n + (m.primitives || []).reduce((k, p) => {
    const acc = json.accessors?.[p.indices];
    if (acc) return k + acc.count / 3;
    const pos = json.accessors?.[p.attributes?.POSITION];
    return k + (pos ? pos.count / 3 : 0);
  }, 0), 0);
  return {
    file: path.basename(file),
    bytes: fs.statSync(file).size,
    version,
    declared: total,
    binBytes: binLen,
    generator: json.asset?.generator || '?',
    nodes: nodes.length,
    meshes: meshes.length,
    tris: Math.round(tris),
    materials: (json.materials || []).length,
    textures: (json.textures || []).length,
    images: (json.images || []).length,
    skins: (json.skins || []).length,
    extensions: json.extensionsUsed || [],
    animations: anims.map((a) => ({
      name: a.name || '(unnamed)',
      channels: (a.channels || []).length,
      duration: +clipDuration(json, a).toFixed(3),
      targets: animTargets(json, a),
    })),
    nodeNames: nodes.map((n) => n.name).filter(Boolean),
    rootNodes: (json.scenes?.[0]?.nodes || []).map((i) => nodes[i]?.name || '#' + i),
  };
}

function main() {
  const files = process.argv.slice(2).length
    ? process.argv.slice(2).map((f) => path.resolve(f))
    : fs.readdirSync(MODEL_DIR).filter((f) => f.toLowerCase().endsWith('.glb')).sort().map((f) => path.join(MODEL_DIR, f));

  let bad = 0;
  for (const f of files) {
  try {
    const s = summarize(f);
    const kb = (s.bytes / 1024).toFixed(0);
    console.log('\n=== ' + s.file + '  (' + kb + ' KB)');
    console.log('glTF v' + s.version + ' · generator: ' + s.generator);
    console.log('nodes ' + s.nodes + ' | meshes ' + s.meshes + ' | tris ' + s.tris.toLocaleString('en-US') +
      ' | mats ' + s.materials + ' | textures ' + s.textures + ' | images ' + s.images + ' | skins ' + s.skins);
    console.log('extensions: ' + (s.extensions.join(', ') || '(none)'));
    console.log('roots: ' + (s.rootNodes.join(' | ') || '(none)'));
    if (!s.animations.length) console.log('animations: (none)');
    for (const a of s.animations) {
      console.log('anim: ' + a.name + ' | ' + a.channels + ' channels | ' + a.duration + 's | targets: ' +
        (a.targets.slice(0, 8).join(', ') + (a.targets.length > 8 ? ', …(' + a.targets.length + ')' : '')));
    }
    console.log('node names (' + s.nodeNames.length + '):');
    console.log('  ' + s.nodeNames.slice(0, 60).join(' | ') + (s.nodeNames.length > 60 ? ' | …' : ''));
  } catch (e) {
    bad++;
    console.log('\n=== ' + path.basename(f) + '  ✗ ' + e.message);
  }
}

  if (bad) {
    console.log('\n' + bad + ' file(s) failed to parse.');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
