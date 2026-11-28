// Audit animation clips: do they return to rest, and which nodes do they drive?
//   node .tools/clip-audit.mjs [file]   (default: models/wall-e-rigged.glb)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGLB } from './glb-inspect.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(HERE, '..', 'models', 'wall-e-rigged.glb');

const { json, bin } = parseGLB(file);
const COMP = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function readAccessor(index) {
  const acc = json.accessors[index];
  const bv = json.bufferViews[acc.bufferView];
  const n = NUM[acc.type];
  const size = COMP[acc.componentType];
  const stride = bv.byteStride || n * size;
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = [];
  for (let i = 0; i < acc.count; i++) {
    const row = [];
    for (let c = 0; c < n; c++) {
      const at = base + i * stride + c * size;
      row.push(acc.componentType === 5126 ? bin.readFloatLE(at) : bin.readUInt16LE(at) / 65535);
    }
    out.push(row);
  }
  return out;
}

const nodeName = (i) => json.nodes?.[i]?.name ?? '#' + i;
const ONE_SHOT = new Set(['Wave', 'PickUp', 'PutDown', 'EveWave']);
let problems = 0;

console.log('\nCLIP AUDIT — ' + path.basename(file) + '\n');
for (const anim of json.animations || []) {
  const oneShot = ONE_SHOT.has(anim.name);
  console.log('clip ' + (anim.name || '(unnamed)') + (oneShot ? '  [one-shot]' : '  [loop — drift is informational]'));
  for (const ch of anim.channels) {
    if (ch.target?.path !== 'rotation') continue;
    const smp = anim.samplers[ch.sampler];
    const times = readAccessor(smp.input).map((r) => r[0]);
    const quats = readAccessor(smp.output);
    const first = quats[0];
    const last = quats[quats.length - 1];
    const dot = Math.abs(first.reduce((s, v, i) => s + v * last[i], 0));
    const restOk = 1 - dot < 1e-4;
    const drift = (1 - dot).toExponential(1);
    if (!restOk && oneShot) problems++;
    console.log('  ' + nodeName(ch.target.node).padEnd(16) +
      ' keys ' + String(quats.length).padStart(3) +
      ' t[' + times[0].toFixed(2) + '..' + times[times.length - 1].toFixed(2) + ']s' +
      (restOk ? '  rest-ok' : (oneShot ? '  ✗ ends away from start (drift ' + drift + ')' : '  loop drift ' + drift)));
  }
  console.log('');
}
console.log(problems ? problems + ' one-shot channel(s) do not return to rest' : 'all one-shot rotation channels return to their start pose');
process.exitCode = problems ? 1 : 0;
