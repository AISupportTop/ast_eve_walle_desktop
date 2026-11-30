// End-to-end check for viewer.html: boots server.js, drives headless Chrome over CDP,
// waits until the HUD reports a loaded model, then screenshots.
//   node .tools/e2e-viewer.mjs [--timeout 60000] [--headful]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createViewerServer } from '../server.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'worker', 'out');
let PORT, CDP;
const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
];
const timeoutArg = process.argv.indexOf('--timeout');
// 16 MB GLB + SwiftShader needs 30-70 s on this machine; 60 s used to fail intermittently.
const TIMEOUT = timeoutArg > -1 ? Number(process.argv[timeoutArg + 1]) : 120000;
if (!Number.isFinite(TIMEOUT) || TIMEOUT <= 0) throw new Error('--timeout must be a positive number');
const HEADFUL = process.argv.includes('--headful');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!chromePath) { console.error('no Chrome/Edge found'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });

const profileParent = path.resolve(process.env.TEMP || '.');
const profile = fs.mkdtempSync(path.join(profileParent, 'jarvis-e2e-'));
const server = createViewerServer();
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});
PORT = server.address().port;
const chrome = spawn(chromePath, [
  ...(HEADFUL ? [] : ['--headless=new']),
  '--no-first-run', '--no-default-browser-check',
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-gpu-sandbox',
  '--remote-debugging-port=0',
  '--user-data-dir=' + profile,
  '--window-size=1280,900',
  'about:blank',
], { stdio: 'ignore', windowsHide: !HEADFUL });

let ws = null;
const pending = new Map();
let seq = 0;
const pausedRequests = [];
const exceptions = [];
let launchError = null;
chrome.on('error', (error) => { launchError = error; });
function send(method, params = {}, sessionId) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(method + ' timed out'));
    }, TIMEOUT);
    pending.set(id, { resolve, reject, timer });
    try { ws.send(JSON.stringify({ id, method, params, sessionId })); }
    catch (error) { clearTimeout(timer); pending.delete(id); reject(error); }
  });
}
async function cleanup(code) {
  for (const { timer } of pending.values()) clearTimeout(timer);
  pending.clear();
  try { ws?.close(); } catch { }
  try { chrome.kill(); } catch { }
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await sleep(300);
  if (path.dirname(profile) === profileParent && path.basename(profile).startsWith('jarvis-e2e-')) {
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch { }
  }
  process.exit(code);
}

let exitCode = 1;
try {
/* wait for the server and the CDP endpoint */
let base = '', target = null;
for (let i = 0; i < 80 && !target; i++) {
  if (launchError) throw launchError;
  try {
    CDP = Number(fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
    const v = await (await fetch(`http://127.0.0.1:${CDP}/json/version`, { signal: AbortSignal.timeout(2000) })).json();
    if (v.webSocketDebuggerUrl) {
      const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`, { signal: AbortSignal.timeout(2000) })).json();
      target = list.find((t) => t.type === 'page');
    }
  } catch { /* not up yet */ }
  if (!target) await sleep(250);
}
if (!target) throw new Error('CDP did not come up');

ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  const timer = setTimeout(() => rej(new Error('WebSocket connection timed out')), Math.min(TIMEOUT, 10000));
  ws.onopen = () => { clearTimeout(timer); res(); };
  ws.onerror = () => { clearTimeout(timer); rej(new Error('ws error')); };
});
ws.onclose = () => {
  for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(new Error('CDP connection closed')); }
  pending.clear();
};
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.method === 'Fetch.requestPaused') pausedRequests.push(msg.params);
  if (msg.method === 'Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails.text);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject, timer } = pending.get(msg.id);
    clearTimeout(timer);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
};

function need(condition, message) { if (!condition) throw new Error(message); }
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true });
  need(!result.exceptionDetails, result.exceptionDetails?.exception?.description || result.exceptionDetails?.text);
  return result.result.value;
}
async function waitFor(expression, message, timeout = TIMEOUT) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(expression)) return;
    await sleep(150);
  }
  throw new Error(message);
}
async function checkClipButtons(clips) {
  const results = [];
  for (const [id, expected] of clips) {
    const actual = await evaluate(`(() => {
      const button = document.getElementById('${id}');
      if (button.disabled) throw new Error('${id} is disabled');
      button.click();
      return { clip: window.__jarvis.baked, selected: button.classList.contains('on') };
    })()`);
    need(actual.clip === expected && actual.selected, `${id}: expected ${expected}, got ${JSON.stringify(actual)}`);
    results.push({ id, expected, actual: actual.clip });
  }
  return results;
}

await send('Page.enable');
await send('Runtime.enable');
base = `http://127.0.0.1:${PORT}/viewer.html`;
await send('Page.navigate', { url: base });
console.log('E2E: loading WALL·E');

const probe = `JSON.stringify({
  name: document.getElementById('mName')?.textContent,
  char: document.getElementById('mChar')?.textContent,
  tris: document.getElementById('mTris')?.textContent,
  clips: document.getElementById('mClip')?.textContent,
  playing: document.getElementById('mPlaying')?.textContent,
  loading: document.getElementById('loading')?.className,
  err: document.getElementById('err')?.textContent,
  bar: document.getElementById('bakedBar')?.style.display,
  btns: document.querySelectorAll('#bakedBar button').length,
  labels: [...document.querySelectorAll('#bakedBar button')].map((b) => b.textContent)
})`;

let hud = null;
const started = Date.now();
while (Date.now() - started < TIMEOUT) {
  const r = await send('Runtime.evaluate', { expression: probe, returnByValue: true });
  try { hud = JSON.parse(r.result.value); } catch { hud = null; }
  if (hud && hud.name && hud.name !== '—' && hud.loading?.includes('hide')) break;
  if (hud && hud.err) break;
  await sleep(400);
}

console.log('E2E: WALL·E loaded; capturing default pose');
const shot = await send('Page.captureScreenshot', { format: 'png' });
const shotPath = path.join(OUT, 'runtime-viewer.png');
fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));

const report = { ...hud, screenshot: shotPath, seconds: ((Date.now() - started) / 1000).toFixed(1) };
need(hud && /rigged/.test(hud.name || '') && !hud.err, 'WALL·E did not load: ' + JSON.stringify(hud));
report.buttons = await checkClipButtons([['k1', 'Wave'], ['k2', 'PickUp'], ['k3', 'PutDown'], ['k0', 'Scene.002']]);
console.log('E2E: WALL·E clip buttons passed');
await evaluate(`document.getElementById('bAnim').click(); document.getElementById('c1').click()`);
need(await evaluate(`!document.getElementById('bAnim').classList.contains('on') && !window.__jarvis.baked`),
  'Manual procedural choice must stop autoplay');
await evaluate(`document.getElementById('k0').click()`);

const posExpr = `JSON.stringify(['hand_low.001_wall_e_0','hand_low.002_wall_e_0','body_low','base_low']
  .map((n) => [n, (window.__jarvis && window.__jarvis.nodeWorld(n)) || null]))`;
try {
  const r = await send('Runtime.evaluate', { expression: posExpr, returnByValue: true });
  report.armNodes = JSON.parse(r.result.value);
} catch { }

// optional per-clip screenshots: click each baked-clip button and capture the pose
if (process.argv.includes('--debug')) {
  const exprs = {
    buttons: `JSON.stringify([...document.querySelectorAll('#bakedBar button')].map((b) => [b.id, b.disabled, b.className]))`,
    names: `JSON.stringify(window.__jarvis.root.children.map((c) => c.name))`,
    actions: `JSON.stringify(Object.keys(window.__jarvis.actions || {}))`,
    click: `(function(){try{document.getElementById('k1').click();return 'clicked'}catch(e){return 'ERR '+e.message}})()`,
    afterClick: `window.__jarvis.baked + ' | ' + document.getElementById('mPlaying').textContent`,
    err: `document.getElementById('err').textContent`,
  };
  for (const [k, v] of Object.entries(exprs)) {
    const r = await send('Runtime.evaluate', { expression: v, returnByValue: true });
    console.log('  ' + k.padEnd(11) + '=> ' + JSON.stringify(r.result && r.result.value) +
      (r.exceptionDetails ? '  EXC ' + r.exceptionDetails.text : ''));
    if (k === 'click') await sleep(400);
  }
}

if (process.argv.includes('--shots')) {
  const shots = [];
  const frames = { k1: ['wave', 1.0], k2: ['pickup', 1.6], k3: ['putdown', 1.4] };
  for (const [id, [label, at]] of Object.entries(frames)) {
    await send('Runtime.evaluate', {
      expression: `(() => { const j = window.__jarvis; j.playBaked('${label === 'wave' ? 'Wave' : label === 'pickup' ? 'PickUp' : 'PutDown'}');
        const a = j.actions['${label === 'wave' ? 'Wave' : label === 'pickup' ? 'PickUp' : 'PutDown'}'];
        a.paused = true; a.time = ${at}; j.mixer.update(0); return j.baked; })()`,
    });
    await sleep(500);
    const s = await send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(OUT, 'runtime-' + label + '.png');
    fs.writeFileSync(p, Buffer.from(s.data, 'base64'));
    const cur = await send('Runtime.evaluate', { expression: `window.__jarvis.baked`, returnByValue: true });
    shots.push({ clip: label, at, file: p, playing: cur.result.value });
  }
  report.shots = shots;
}

// optional screen-space probe: dump every mesh's projected bbox centre to find stray geometry
if (process.argv.includes('--probe')) {
  const r = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ w: innerWidth, h: innerHeight, meshes: window.__jarvis.probe() })`,
    returnByValue: true,
  });
  const data = JSON.parse(r.result.value);
  const file = path.join(OUT, 'probe-nodes.json');
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  const bodyY = (data.meshes.find((m) => m.name.startsWith('body_low')) || {}).world?.[1] ?? 0;
  const stray = data.meshes.filter((m) => m.world[1] > bodyY + 0.9 || m.sy < data.h * 0.28);
  console.log('\nPROBE  viewport ' + data.w + 'x' + data.h + '  body y=' + bodyY);
  for (const m of stray.slice(0, 12)) {
    console.log('  ' + m.name.slice(0, 28).padEnd(29) + 'px ' + String(m.sx).padStart(4) + ',' +
      String(m.sy).padStart(4) + '  world ' + m.world.join(',').padEnd(20) + ' size ' + m.size.join(','));
  }
  console.log('  ' + stray.length + ' candidates → ' + file);
  report.stray = stray.length;
}

// optional visual audit: apply a skin and an expression, screenshot + probe each state
if (process.argv.includes('--audit')) {
  const states = [
    ['skin-worker', `document.getElementById('s1').click()`],
    ['skin-leader', `document.getElementById('s4').click()`],
    ['expr-default', `document.getElementById('e0').click()`],
    ['expr-happy', `document.getElementById('e1').click()`],
    ['expr-sad', `document.getElementById('e2').click()`],
  ];
  report.audit = [];
  for (const [label, js] of states) {
    const r = await send('Runtime.evaluate',
      { expression: `(() => { ${js}; return document.getElementById('mSkin').textContent + ' | ' +
        document.getElementById('mExpr')?.textContent; })()`, returnByValue: true });
    await sleep(700);
    const s = await send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(OUT, 'audit-' + label + '.png');
    fs.writeFileSync(p, Buffer.from(s.data, 'base64'));
    const pr = await send('Runtime.evaluate',
      { expression: `JSON.stringify(window.__jarvis.probe().filter((m) => m.sy < innerHeight * 0.45))`,
        returnByValue: true });
    let top = [];
    try { top = JSON.parse(pr.result.value).slice(0, 6); } catch { }
    console.log('\nAUDIT ' + label + '  ' + JSON.stringify(r.result.value));
    for (const m of top) {
      console.log('  ' + m.name.slice(0, 24).padEnd(25) + 'px ' + String(m.sx).padStart(4) + ',' +
        String(m.sy).padStart(4) + ' world ' + m.world.join(',') + ' size ' + m.size.join(','));
    }
    report.audit.push({ label, file: p, top });
  }
}

// character switch: EVE must load from the same page and expose its baked clips
console.log('E2E: loading EVE');
await send('Runtime.evaluate', { expression: `document.getElementById('ch1').click()` });
let eveHud = null;
const eveStarted = Date.now();
while (Date.now() - eveStarted < TIMEOUT) {
  const r = await send('Runtime.evaluate', { expression: probe, returnByValue: true });
  try { eveHud = JSON.parse(r.result.value); } catch { eveHud = null; }
  if (eveHud && /eve/i.test(eveHud.name || '') && eveHud.loading?.includes('hide')) break;
  if (eveHud && eveHud.err) break;
  await sleep(300);
}
await sleep(700);
const eveShot = await send('Page.captureScreenshot', { format: 'png' });
const evePath = path.join(OUT, 'runtime-eve.png');
fs.writeFileSync(evePath, Buffer.from(eveShot.data, 'base64'));
report.eve = { ...eveHud, screenshot: evePath, seconds: ((Date.now() - eveStarted) / 1000).toFixed(1) };
need(eveHud && /eve/i.test(eveHud.name || '') && !eveHud.err, 'EVE did not load: ' + JSON.stringify(eveHud));
report.eve.buttons = await checkClipButtons([
  ['k1', 'EveWave'], ['k2', 'EveLook'], ['k3', 'EveBlink'], ['k0', 'EveHover'],
]);
console.log('E2E: EVE clip buttons passed; checking autoplay');
await evaluate(`document.getElementById('k3').click()`);
await waitFor(`window.__jarvis.baked === 'EveHover'`, 'EveBlink did not return to hover', 15000);
await evaluate(`document.getElementById('bAnim').click()`);
const autoStarted = Date.now();
const autoClips = new Set();
while (Date.now() - autoStarted < 11500) {
  const state = await evaluate(`({ clip: window.__jarvis.baked, on: document.getElementById('bAnim').classList.contains('on') })`);
  need(state.on, 'EVE autoplay stopped during a transition');
  autoClips.add(state.clip);
  await sleep(150);
}
for (const clip of ['EveWave', 'EveLook', 'EveBlink']) need(autoClips.has(clip), 'Autoplay never reached ' + clip);
await evaluate(`document.getElementById('k0').click()`);
need(await evaluate(`window.__jarvis.baked === 'EveHover' && !document.getElementById('bAnim').classList.contains('on')`),
  'Manual EVE clip choice must stop autoplay');
report.eve.autoplay = { clips: [...autoClips], manualStop: true };
console.log('E2E: EVE autoplay passed');

if (eveHud && !eveHud.err) {
  const poses = [['EveWave', 0.9, 'runtime-eve-wave.png'], ['EveLook', 1.3, 'runtime-eve-look.png']];
  report.eve.shots = [];
  for (const [clip, at, file] of poses) {
    await send('Runtime.evaluate', {
      expression: `(() => { const j = window.__jarvis; j.playBaked('${clip}');
        const a = j.actions['${clip}']; if (a) { a.paused = true; a.time = ${at}; j.mixer.update(0); }
        return j.baked; })()`,
    });
    await sleep(500);
    const s = await send('Page.captureScreenshot', { format: 'png' });
    const f = path.join(OUT, file);
    fs.writeFileSync(f, Buffer.from(s.data, 'base64'));
    report.eve.shots.push({ clip, at, file: f });
  }
}

if (process.argv.includes('--race')) {
  console.log('E2E: checking stale model loads');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*models/wall-e-rigged.glb', requestStage: 'Request' }] });
  await evaluate(`document.getElementById('ch0').click()`);
  const raceStarted = Date.now();
  while (!pausedRequests.length && Date.now() - raceStarted < 10000) await sleep(100);
  need(pausedRequests.length === 1, 'Expected one held WALL·E request');
  await evaluate(`document.getElementById('ch1').click()`);
  await waitFor(`window.__jarvis.root && document.getElementById('mName').textContent === 'eve.glb'`, 'New EVE selection did not finish');
  await send('Fetch.fulfillRequest', {
    requestId: pausedRequests.shift().requestId, responseCode: 200,
    responseHeaders: [{ name: 'Content-Type', value: 'model/gltf-binary' }],
    body: fs.readFileSync(path.join(ROOT, 'models/wall-e-rigged.glb')).toString('base64'),
  });
  await waitFor(`window.__jarvis.pendingModelLoads === 0`, 'Stale model load did not settle');
  const state = await evaluate(`({ char: window.__jarvis.char, name: document.getElementById('mName').textContent,
    models: window.__jarvis.modelCount, error: document.getElementById('err').textContent })`);
  need(state.char === 'eve' && state.name === 'eve.glb' && state.models === 1 && !state.error,
    'Stale load replaced the latest selection: ' + JSON.stringify(state));
  // A late failure must not start WALL·E fallback or show an error over EVE.
  await evaluate(`document.getElementById('ch0').click()`);
  const errorStarted = Date.now();
  while (!pausedRequests.length && Date.now() - errorStarted < 10000) await sleep(100);
  need(pausedRequests.length === 1, 'Expected a held request for stale-error check');
  await evaluate(`document.getElementById('ch1').click()`);
  await waitFor(`window.__jarvis.root && document.getElementById('mName').textContent === 'eve.glb'`, 'EVE reload failed');
  await send('Fetch.failRequest', { requestId: pausedRequests.shift().requestId, errorReason: 'Failed' });
  await waitFor(`window.__jarvis.pendingModelLoads === 0`, 'Stale failed load did not settle');
  need(await evaluate(`window.__jarvis.char === 'eve' && window.__jarvis.modelCount === 1 && !document.getElementById('err').textContent`),
    'Stale error changed the selected character');
  await send('Fetch.disable');
  report.race = { staleSuccessIgnored: true, staleErrorIgnored: true };
  console.log('E2E: stale model success and error ignored');
}

need(!exceptions.length, 'Browser exceptions: ' + exceptions.join(', '));
report.exceptions = exceptions;

fs.writeFileSync(path.join(OUT, 'runtime-result.json'), JSON.stringify(report, null, 2));

console.log('\nVIEWER E2E\n');
for (const [k, v] of Object.entries(report)) console.log('  ' + k.padEnd(11) + ': ' + v);

const ok = hud && /rigged/.test(hud.name || '') && /Wave/.test(hud.clips || '') && !hud.err &&
  eveHud && /eve/i.test(eveHud.name || '') && /EveHover/.test(eveHud.clips || '') && !eveHud.err;
console.log('\n' + (ok ? 'E2E PASS' : 'E2E FAIL'));
exitCode = ok ? 0 : 1;
} catch (error) {
  console.error('\nE2E FAIL:', error.stack || error);
} finally {
  await cleanup(exitCode);
}
