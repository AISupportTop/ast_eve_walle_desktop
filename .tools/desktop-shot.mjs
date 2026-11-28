// Screenshot the app window of an already-running viewer (Chrome/Edge --app + CDP).
// Used to prove the desktop launcher really paints WALL·E / EVE, without grabbing the whole screen.
//   node .tools/desktop-shot.mjs [--port 9335] [--out worker/out/desktop-app.png] [--reload]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, dflt) => {
  const i = process.argv.indexOf('--' + name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
};
const PORT = Number(arg('port', 9335));
const OUT = path.resolve(ROOT, arg('out', 'worker/out/desktop-app.png'));
const RELOAD = process.argv.includes('--reload');
const CHAR = arg('char', '');
const CONSOLE = process.argv.includes('--console');
const SIZE = arg('size', '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const target = list.find((t) => t.type === 'page' && /viewer\.html/.test(t.url))
  || list.find((t) => t.type === 'page');
if (!target) { console.error('no page target on 127.0.0.1:' + PORT); process.exit(2); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
let seq = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.method === 'Runtime.consoleAPICalled' && CONSOLE) {
    const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
    console.log('  [console.' + msg.params.type + '] ' + text);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown' && CONSOLE) {
    console.log('  [exception] ' + (msg.params.exceptionDetails?.exception?.description ||
      msg.params.exceptionDetails?.text));
    return;
  }
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
};
const send = (method, params = {}) => {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
};

await send('Page.enable');
await send('Runtime.enable');
if (RELOAD) {
  // cache-busted navigate so a rebuilt GLB is picked up
  const want = CHAR || (target.url.includes('char=eve') ? 'eve' : 'walle');
  const url = `${new URL(target.url).origin}/viewer.html?char=${want}&t=${Date.now()}`;
  await send('Page.navigate', { url });
  for (let i = 0; i < 200; i++) {
    const r = await send('Runtime.evaluate', {
      expression: `document.getElementById('mName')?.textContent || ''`, returnByValue: true,
    });
    if (r.result?.value && r.result.value !== '—') break;
    await sleep(250);
  }
}
if (SIZE) {
  const [w, h] = SIZE.split('x').map(Number);
  const { windowId } = await send('Browser.getWindowForTarget', { targetId: target.id });
  await send('Browser.setWindowBounds', { windowId, bounds: { width: w, height: h, windowState: 'normal' } });
  await sleep(800);
}

if (CHAR) {
  const btn = CHAR === 'eve' ? 'ch1' : 'ch0';
  await send('Runtime.evaluate', { expression: `document.getElementById('${btn}').click()` });
  const want = CHAR === 'eve' ? 'eve.glb' : 'rigged';
  for (let i = 0; i < 200; i++) {
    const r = await send('Runtime.evaluate', {
      expression: `document.getElementById('mName')?.textContent || ''`, returnByValue: true,
    });
    if (r.result?.value && r.result.value.includes(want)) break;
    await sleep(250);
  }
}
await sleep(1500);         // let a couple of frames paint
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
const hud = await send('Runtime.evaluate', {
  expression: `(document.getElementById('mChar')?.textContent || '?') + ' | ' +
    (document.getElementById('mName')?.textContent || '?') + ' | ' +
    (document.getElementById('mPlaying')?.textContent || '?') + ' | ' +
    [...document.querySelectorAll('#bakedBar button')].map((b) => b.id + (b.classList.contains('on') ? '*' : '')).join(',')`,
  returnByValue: true,
});
console.log('TITLE ' + target.title);
console.log('HUD   ' + (hud.result && hud.result.value));
console.log('SHOT  ' + OUT + ' (' + fs.statSync(OUT).size + ' bytes)');
ws.close();
