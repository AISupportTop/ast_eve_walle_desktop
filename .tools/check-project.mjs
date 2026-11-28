// Project verifier (brain-side gate). No dependencies.
//   node .tools/check-project.mjs            # full check, incl. HTTP smoke test
//   node .tools/check-project.mjs --no-http  # static checks only
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { summarize } from './glb-inspect.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const NO_HTTP = process.argv.includes('--no-http');
const results = [];

function check(name, fn) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail: detail == null ? '' : String(detail) });
  } catch (e) {
    results.push({ name, ok: false, detail: e.message });
  }
}
async function checkAsync(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail: detail == null ? '' : String(detail) });
  } catch (e) {
    results.push({ name, ok: false, detail: e.message });
  }
}
function need(cond, msg) { if (!cond) throw new Error(msg); }
const p = (...rel) => path.join(ROOT, ...rel);
const readJSON = (...rel) => JSON.parse(fs.readFileSync(p(...rel), 'utf8'));

/* ---------------------------------------------------------------- files */
const REQUIRED = [
  'server.js', 'viewer.html', 'skins.json', 'expressions.json', 'ANIMATION-SPEC.md',
  'vendor/three.module.js', 'vendor/addons/loaders/GLTFLoader.js',
  'vendor/addons/controls/OrbitControls.js', 'vendor/addons/environments/RoomEnvironment.js',
  'models/wall-e-a.glb', 'models/wall-e-keys.glb', 'models/eve.glb', 'models/README.md',
  '.tools/glb-inspect.mjs', '.tools/rig-anim.py', '.tools/eve-build.py',
  '.tools/desktop.ps1', '.tools/install-shortcut.ps1', '.tools/desktop-shot.mjs',
  // handoff bundle: a new brain must be able to resume from docs/ alone
  'docs/HANDOFF.md', 'docs/SURVEY.md', 'docs/PLAN.md', 'docs/WORKLOG.md',
];
check('required files present', () => {
  const missing = REQUIRED.filter((f) => !fs.existsSync(p(f)));
  need(!missing.length, 'missing: ' + missing.join(', '));
  return REQUIRED.length + ' files';
});

/* --------------------------------------------------------------- models */
const MODEL_FILES = fs.readdirSync(p('models')).filter((f) => f.toLowerCase().endsWith('.glb')).sort();
const models = new Map();
check('models parse as GLB', () => {
  need(MODEL_FILES.length > 0, 'no .glb in models/');
  const bad = [];
  for (const f of MODEL_FILES) {
    try {
      const s = summarize(p('models', f));
      need(s.version === 2, 'glTF v' + s.version);
      need(s.declared === s.bytes, 'GLB header length mismatch');
      models.set(f, s);
    } catch (e) { bad.push(f + ': ' + e.message); }
  }
  need(!bad.length, bad.join('; '));
  return [...models.values()].map((m) => m.file + ' ' + m.tris.toLocaleString('en-US') + ' tris').join(', ');
});

const DEFAULT_MODEL = models.has('wall-e-rigged.glb') ? 'wall-e-rigged.glb' : 'wall-e-keys.glb';
const CORE_ANCHORS = ['body_low', 'eyes_low', 'neck_low', 'back_low', 'base_low'];
// The rigged export rebases each arm mesh onto its shoulder and unparents it, so the arm nodes
// are the meshes themselves; plain exports keep the hand_low.00x empties. Accept any pair.
const ARM_ANCHOR_SETS = [
  ['hand_low.001', 'hand_low.002'],
  ['hand_low.001_wall_e_0', 'hand_low.002_wall_e_0'],
  ['pivot_L', 'pivot_R'],
];

check('viewer anchors exist in ' + DEFAULT_MODEL, () => {
  const m = models.get(DEFAULT_MODEL);
  need(m, DEFAULT_MODEL + ' not loaded');
  const have = new Set(m.nodeNames);
  const missing = CORE_ANCHORS.filter((a) => !have.has(a));
  const armOk = ARM_ANCHOR_SETS.some((set) => set.every((a) => have.has(a)));
  if (!armOk) missing.push('hand_low.001+hand_low.002 (or pivot_L+pivot_R)');
  need(!missing.length, 'missing anchors: ' + missing.join(', '));
  return CORE_ANCHORS.length + ' core anchors + arm pair';
});

check('rigged model has arm clips', () => {
  const m = models.get('wall-e-rigged.glb');
  if (!m) throw new Error('models/wall-e-rigged.glb missing (W01)');
  const names = m.animations.map((a) => a.name);
  const want = ['Wave', 'PickUp', 'PutDown'];
  const missing = want.filter((n) => !names.includes(n));
  need(!missing.length, 'missing clips: ' + missing.join(', ') + ' (have: ' + names.join(', ') + ')');
  for (const n of want) {
    const clip = m.animations.find((a) => a.name === n);
    need(clip.channels >= 2, n + ' has ' + clip.channels + ' channels, expected >= 2');
    const armed = clip.targets.filter((t) => /^pivot_[LR]$|^hand_low\.00[12]_wall_e_0$|^hand_low\.00[12]$/.test(t));
    need(armed.length >= 2, n + ' targets ' + clip.targets.join(',') + ' (expected both arms)');
    need(clip.duration > 0.5, n + ' duration ' + clip.duration + 's');
  }
  return names.join(', ');
});


check('eve model rig + clips', () => {
  const m = models.get('eve.glb');
  if (!m) throw new Error('models/eve.glb missing — rebuild it with .tools/eve-build.py');
  const nodes = new Set(m.nodeNames);
  const wantNodes = ['eve_root', 'eve_body', 'eve_arm_l', 'eve_arm_r', 'eve_elbow_l', 'eve_elbow_r',
    'eve_eye_l', 'eve_eye_r', 'eve_visor', 'eve_thruster'];
  const missing = wantNodes.filter((n) => !nodes.has(n));
  need(!missing.length, 'missing nodes: ' + missing.join(', '));
  const names = m.animations.map((a) => a.name);
  const wantClips = ['EveHover', 'EveWave', 'EveLook', 'EveBlink'];
  const missingClips = wantClips.filter((n) => !names.includes(n));
  need(!missingClips.length, 'missing clips: ' + missingClips.join(', ') + ' (have: ' + names.join(', ') + ')');
  // Blender's keyframe_insert silently creates "<object>Action" clips — catch those stray exports.
  const stray = names.filter((n) => !wantClips.includes(n));
  need(!stray.length, 'stray clips: ' + stray.join(', ') + ' (author them in .tools/eve-build.py)');
  const hover = m.animations.find((a) => a.name === 'EveHover');
  need(hover.duration > 2.5 && hover.duration < 6, 'EveHover duration ' + hover.duration + 's');
  const wave = m.animations.find((a) => a.name === 'EveWave');
  need(wave.channels >= 4 && wave.targets.includes('eve_arm_l'), 'EveWave must drive the arm');
  return wantNodes.length + ' nodes + ' + wantClips.length + ' clips, ' + m.tris.toLocaleString('en-US') + ' tris';
});

check('viewer switches characters', () => {
  const html = fs.readFileSync(p('viewer.html'), 'utf8');
  for (const t of ["id=\"ch0\"", "id=\"ch1\"", '/models/eve.glb', '/models/wall-e-rigged.glb',
    'EveHover', 'EveWave', 'char=eve']) {
    need(html.includes(t), 'viewer.html is missing ' + t);
  }
  return 'WALL·E + EVE switch wiring present';
});


/* ---------------------------------------------------------------- skins */
check('skins.json schema + anchors', () => {
  const data = readJSON('skins.json');
  const skins = Object.entries(data.skins || {});
  need(skins.length >= 4, 'only ' + skins.length + ' skins');
  const nodes = new Set(models.get(DEFAULT_MODEL)?.nodeNames || []);
  for (const [id, s] of skins) {
    need(typeof s.label === 'string' && s.label, id + ': label');
    const pal = s.palette || {};
    for (const k of ['body', 'dark']) need(/^#[0-9a-f]{6}$/i.test(pal[k] || ''), id + ': palette.' + k);
    for (const k of ['metalness', 'roughness', 'plain', 'grime']) need(pal[k] !== undefined, id + ': palette.' + k);
    need(Array.isArray(s.props), id + ': props');
    for (const [i, prop] of s.props.entries()) {
      need(nodes.has(prop.anchor), id + '.props[' + i + ']: unknown anchor ' + prop.anchor);
      need(Array.isArray(prop.matrix) && prop.matrix.length === 16, id + '.props[' + i + ']: matrix must be 16 numbers');
      need(Array.isArray(prop.size) && prop.size.length === 3, id + '.props[' + i + ']: size must be 3 numbers');
      need(/^#[0-9a-f]{6}$/i.test(prop.color || ''), id + '.props[' + i + ']: color');
    }
  }
  return skins.length + ' skins, ' + skins.reduce((n, [, s]) => n + s.props.length, 0) + ' props';
});

/* ---------------------------------------------------------- expressions */
check('expressions.json schema + anchors', () => {
  const data = readJSON('expressions.json');
  const eye = data.eye || {};
  need(Array.isArray(eye.centers) && eye.centers.length === 2, 'eye.centers must have 2 entries');
  for (const c of eye.centers) need(Array.isArray(c) && c.length === 2 && c.every(Number.isFinite), 'eye center malformed');
  for (const k of ['z', 'r']) need(Number.isFinite(eye[k]), 'eye.' + k);
  const nodes = new Set(models.get(DEFAULT_MODEL)?.nodeNames || []);
  const exps = Object.entries(data.expressions || {});
  need(exps.length >= 4, 'only ' + exps.length + ' expressions');
  for (const [id, ex] of exps) {
    need(typeof ex.label === 'string' && ex.label, id + ': label');
    need(Number.isFinite(ex.lid) && ex.lid >= 0 && ex.lid <= 1, id + ': lid out of range');
    need(Array.isArray(ex.props) && ex.props.length > 0, id + ': props');
    for (const [i, prop] of ex.props.entries()) {
      need(nodes.has(prop.anchor), id + '.props[' + i + ']: unknown anchor ' + prop.anchor);
      need(['disc', 'box', 'lid'].includes(prop.type), id + '.props[' + i + ']: type ' + prop.type);
      need(Array.isArray(prop.matrix) && prop.matrix.length === 16, id + '.props[' + i + ']: matrix must be 16 numbers');
      need(Array.isArray(prop.size), id + '.props[' + i + ']: size');
    }
  }
  return exps.length + ' expressions, ' + exps.reduce((n, [, e]) => n + e.props.length, 0) + ' props';
});

/* --------------------------------------------------------------- viewer */
check('viewer.html wiring', () => {
  const html = fs.readFileSync(p('viewer.html'), 'utf8');
  const map = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  need(map, 'missing importmap');
  const imports = JSON.parse(map[1]).imports || {};
  need(imports.three === '/vendor/three.module.js', 'importmap three -> ' + imports.three);
  need(imports['three/addons/'] === '/vendor/addons/', 'importmap addons -> ' + imports['three/addons/']);
  for (const f of ['/vendor/three.module.js', '/vendor/addons/loaders/GLTFLoader.js',
    '/vendor/addons/controls/OrbitControls.js', '/vendor/addons/environments/RoomEnvironment.js']) {
    need(fs.existsSync(p(f)), 'import target missing: ' + f);
  }
  for (const m of html.matchAll(/loadModel\('(\/models\/[^']+)'/g)) {
    need(fs.existsSync(p(m[1])), 'loadModel target missing: ' + m[1]);
  }
  for (const m of html.matchAll(/fetch\('(\/[^']+)'\)/g)) {
    need(fs.existsSync(p(m[1])), 'fetch target missing: ' + m[1]);
  }
  need(!/wall-e-sketchfab/.test(html), 'viewer references the removed LFS stub');
  return 'importmap + asset URLs resolve';
});

check('viewer inline module parses', () => {
  const html = fs.readFileSync(p('viewer.html'), 'utf8');
  const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  need(m, 'no <script type="module"> found');
  const tmp = p('.tools', '.tmp-viewer-module.mjs');
  fs.writeFileSync(tmp, m[1]);
  try {
    const r = spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8' });
    need(r.status === 0, (r.stderr || 'node --check failed').trim());
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  return m[1].split('\n').length + ' lines of ESM';
});

check('server.js syntax', () => {
  const r = spawnSync(process.execPath, ['--check', 'server.js'], { cwd: ROOT, encoding: 'utf8' });
  need(r.status === 0, (r.stderr || 'node --check failed').trim());
  return 'node --check passed';
});

/* ----------------------------------------------------------------- http */
async function httpSmoke() {
  const port = 8791;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: 'ignore',
  });
  try {
    const base = 'http://127.0.0.1:' + port;
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try { const r = await fetch(base + '/skins.json'); up = r.ok; } catch { /* not up yet */ }
      if (!up) await new Promise((r) => setTimeout(r, 150));
    }
    need(up, 'server did not answer on 127.0.0.1:' + port);

    const viewer = await fetch(base + '/viewer.html');
    need(viewer.ok, 'viewer.html -> ' + viewer.status);
    const ctype = viewer.headers.get('content-type') || '';
    need(/text\/html/.test(ctype), 'viewer.html content-type ' + ctype);
    const html = await viewer.text();
    need(html.includes('importmap'), 'served viewer.html has no importmap');

    const skins = await (await fetch(base + '/skins.json')).json();
    need(Object.keys(skins.skins || {}).length > 0, 'skins.json payload empty');
    const expr = await (await fetch(base + '/expressions.json')).json();
    need(Object.keys(expr.expressions || {}).length > 0, 'expressions.json payload empty');

    const three = await fetch(base + '/vendor/three.module.js');
    need(three.ok, 'three.module.js -> ' + three.status);
    const threeBytes = (await three.arrayBuffer()).byteLength;
    need(threeBytes > 500000, 'three.module.js only ' + threeBytes + ' bytes');

    const model = await fetch(base + '/models/' + DEFAULT_MODEL);
    need(model.ok, DEFAULT_MODEL + ' -> ' + model.status);
    const reader = model.body.getReader();
    const { value } = await reader.read();
    await reader.cancel();
    need(value && Buffer.from(value.subarray(0, 4)).toString('latin1') === 'glTF', 'model magic wrong');

    const eve = await fetch(base + '/models/eve.glb');
    need(eve.ok, 'eve.glb -> ' + eve.status);
    const eveBuf = Buffer.from(await eve.arrayBuffer());
    need(eveBuf.subarray(0, 4).toString('latin1') === 'glTF', 'eve.glb magic wrong');
    need(eveBuf.length > 100000, 'eve.glb only ' + eveBuf.length + ' bytes');
    return 'port ' + port + ' serves viewer / skins / expressions / three / ' + DEFAULT_MODEL + ' / eve.glb';
  } finally {
    child.kill();
  }
}

/* ---------------------------------------------------------------- report */
if (!NO_HTTP) await checkAsync('http smoke test', httpSmoke);

const width = Math.max(...results.map((r) => r.name.length));
let failed = 0;
console.log('\nPROJECT CHECK — ' + ROOT + '\n');
for (const r of results) {
  if (!r.ok) failed++;
  console.log((r.ok ? '[PASS] ' : '[FAIL] ') + r.name.padEnd(width) + '  ' + r.detail);
}
console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed' +
  (failed ? ' — ' + failed + ' FAILED' : ''));
process.exitCode = failed ? 1 : 0;

