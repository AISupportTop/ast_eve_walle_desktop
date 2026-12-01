import electron from 'electron';
const { app, BrowserWindow, globalShortcut, ipcMain, Menu, nativeImage, screen, session, shell, Tray } = electron;
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createViewerServer } from '../server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..');
const STT_SCRIPT = app.isPackaged
  ? path.join(process.resourcesPath, 'stt.py')
  : path.join(ROOT, '.tools', 'stt.py');

let server = null;
let serverUrl = '';
let win = null;
let tray = null;
let alwaysOnTop = true;
let roamingOn = false;
let soundOn = true;
let healthMonitorOn = true;
let spanAllDisplays = true;
let keepVisibleTimer = null;
let healthTimer = null;
const alertCooldowns = new Map();
let highCpuStreak = 0;

const STARTUP_LNK = path.join(
  process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
  'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup',
  'WALL-E & EVE Desktop Pet.lnk'
);

const DEFAULT_CONFIG = {
  aiMode: 'auto', // 'auto' (LM Studio -> Gemini) | 'lmstudio' | 'gemini'
  lmStudioUrl: 'http://127.0.0.1:1234',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash-lite',
};
let userConfig = { ...DEFAULT_CONFIG };
const chatHistory = [];

function getConfigPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

function loadUserConfig() {
  const cfgPath = getConfigPath();
  try {
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      userConfig = { ...DEFAULT_CONFIG, ...parsed };
      return;
    }
  } catch { /* fallback to defaults */ }
  userConfig = { ...DEFAULT_CONFIG };
}

function saveUserConfig() {
  const cfgPath = getConfigPath();
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  fs.writeFileSync(cfgPath, JSON.stringify(userConfig, null, 2) + os.EOL, 'utf8');
}

function isAutoStartEnabled() {
  if (app.isPackaged) {
    return Boolean(app.getLoginItemSettings().openAtLogin);
  }
  return fs.existsSync(STARTUP_LNK);
}

function setAutoStart(enable) {
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: Boolean(enable) });
    return Promise.resolve(isAutoStartEnabled());
  }
  return new Promise((resolve) => {
    const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, '.tools', 'install-pet-startup.ps1')];
    if (!enable) args.push('-RemoveStartup');
    execFile('powershell.exe', args, { timeout: 8000 }, () => resolve(isAutoStartEnabled()));
  });
}

function getOverlayBounds() {
  if (!spanAllDisplays) {
    const wa = screen.getPrimaryDisplay().workArea;
    // Shrink by 1px so Windows 10 DWM never treats the transparent overlay as fullscreen exclusive.
    return { x: wa.x, y: wa.y, width: wa.width, height: Math.max(100, wa.height - 1) };
  }
  const displays = screen.getAllDisplays();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const d of displays) {
    minX = Math.min(minX, d.workArea.x);
    minY = Math.min(minY, d.workArea.y);
    maxX = Math.max(maxX, d.workArea.x + d.workArea.width);
    maxY = Math.max(maxY, d.workArea.y + d.workArea.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: Math.max(100, maxY - minY - 1) };
}

function sendLayoutMetrics() {
  if (!win || win.isDestroyed()) return;
  const overlay = getOverlayBounds();
  const primary = screen.getPrimaryDisplay().workArea;
  const primaryCenterFrac = (primary.x + primary.width * 0.5 - overlay.x) / Math.max(1, overlay.width);
  const primaryRightFrac = (primary.x + primary.width - overlay.x) / Math.max(1, overlay.width);
  win.webContents.send('pet:command', { type: 'layout', primaryCenterFrac, primaryRightFrac });
}

function ensureOverlayVisible() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.showInactive();
  if (alwaysOnTop) {
    win.setAlwaysOnTop(true, 'screen-saver');
    win.moveTop();
  }
}

function createTrayIcon() {
  const pngPath = path.join(ROOT, 'assets', 'icon.png');
  if (fs.existsSync(pngPath)) {
    const img = nativeImage.createFromPath(pngPath);
    if (!img.isEmpty()) return img.resize({ width: 20, height: 20 });
  }
  // Fallback 16x16 native bitmap (BGRA on Windows)
  const w = 16;
  const h = 16;
  const buf = Buffer.alloc(w * h * 4);
  const isWin = process.platform === 'win32';
  const setPx = (x, y, r, g, b, a = 255) => {
    const i = (y * w + x) * 4;
    if (isWin) {
      buf[i] = b; buf[i + 1] = g; buf[i + 2] = r; buf[i + 3] = a;
    } else {
      buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a;
    }
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dxC = x - 7.5, dyC = y - 7.5;
      if (dxC * dxC + dyC * dyC <= 58) setPx(x, y, 12, 22, 36, 255);
      // WALL·E amber dot (left)
      const dxW = x - 5, dyW = y - 9;
      if (dxW * dxW + dyW * dyW <= 11) setPx(x, y, 245, 166, 35, 255);
      // EVE white/cyan oval (right)
      const dxE = (x - 11) / 3.2, dyE = (y - 7.5) / 4.2;
      if (dxE * dxE + dyE * dyE <= 1) setPx(x, y, 232, 249, 255, 255);
      // EVE cyan eyes
      if (y === 7 && (x === 10 || x === 12)) setPx(x, y, 71, 230, 255, 255);
    }
  }
  return nativeImage.createFromBitmap(buf, { width: w, height: h });
}

function sendCommand(cmd) {
  if (win && !win.isDestroyed()) {
    win.webContents.send('pet:command', cmd);
  }
}

function rebuildTrayMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: 'WALL·E & EVE — Desktop Pet', enabled: false },
    { type: 'separator' },
    { label: '🎤 Ra lệnh bằng giọng nói (Ctrl+Shift+Space)', click: () => { ensureOverlayVisible(); win?.focus(); sendCommand('start-voice'); } },
    { label: '💬 Trò chuyện với WALL·E & EVE', click: () => { ensureOverlayVisible(); win?.focus(); sendCommand('open-chat'); } },
    { label: '🧠 Mở Phòng họp thảo luận EVE & WALL·E', click: () => { ensureOverlayVisible(); win?.focus(); sendCommand('open-council'); } },
    {
      label: roamingOn ? '🏠 Gọi pet về góc nghỉ' : '🚶 Cho pet đi chơi vòng vòng',
      click: () => {
        roamingOn = !roamingOn;
        sendCommand(roamingOn ? 'start-roam' : 'go-home');
        rebuildTrayMenu();
      },
    },
    { label: '🤝 Gọi 2 pet nói chuyện với nhau', click: () => sendCommand('gather') },
    { label: '👋 Vẫy tay cả hai', click: () => sendCommand('wave-all') },
    {
      label: soundOn ? '🔊 Giọng nói: Bật' : '🔇 Giọng nói: Tắt',
      click: () => {
        soundOn = !soundOn;
        sendCommand('toggle-sound');
        rebuildTrayMenu();
      },
    },
    {
      label: '🛡️ WALL·E giám sát & cảnh báo máy',
      type: 'checkbox',
      checked: healthMonitorOn,
      click: () => {
        healthMonitorOn = !healthMonitorOn;
        rebuildTrayMenu();
      },
    },
    {
      label: '🩺 WALL·E kiểm tra máy ngay',
      click: () => sendCommand('check-health'),
    },
    {
      label: '🤖 Chế độ AI trò chuyện',
      submenu: [
        {
          label: 'Tự động (Ưu tiên Gemini → LM Studio)',
          type: 'radio',
          checked: userConfig.aiMode === 'auto',
          click: () => { userConfig.aiMode = 'auto'; saveUserConfig(); rebuildTrayMenu(); },
        },
        {
          label: 'Chỉ LM Studio (Offline, model nhẹ 1.5B–3B)',
          type: 'radio',
          checked: userConfig.aiMode === 'lmstudio',
          click: () => { userConfig.aiMode = 'lmstudio'; saveUserConfig(); rebuildTrayMenu(); },
        },
        {
          label: 'Chỉ Gemini API (0 MB RAM)',
          type: 'radio',
          checked: userConfig.aiMode === 'gemini',
          click: () => { userConfig.aiMode = 'gemini'; saveUserConfig(); rebuildTrayMenu(); },
        },
        { type: 'separator' },
        {
          label: '🔌 Kiểm tra kết nối AI ngay',
          click: () => sendCommand('check-ai'),
        },
        {
          label: '🔑 Mở file cấu hình AI / Gemini Key (config.json)',
          click: () => {
            if (!fs.existsSync(getConfigPath())) saveUserConfig();
            shell.openPath(getConfigPath());
          },
        },
      ],
    },
    { type: 'separator' },
    { label: '🔍 Phóng to nhân vật', click: () => sendCommand('scale-up') },
    { label: '🔎 Thu nhỏ nhân vật', click: () => sendCommand('scale-down') },
    {
      label: '🖥️ Đi trên tất cả màn hình',
      type: 'checkbox',
      checked: spanAllDisplays,
      click: () => {
        spanAllDisplays = !spanAllDisplays;
        if (win && !win.isDestroyed()) {
          win.setBounds(getOverlayBounds());
          ensureOverlayVisible();
          sendLayoutMetrics();
        }
        rebuildTrayMenu();
      },
    },
    {
      label: '📌 Luôn nổi trên cùng',
      type: 'checkbox',
      checked: alwaysOnTop,
      click: () => {
        alwaysOnTop = !alwaysOnTop;
        if (win && !win.isDestroyed()) {
          win.setAlwaysOnTop(alwaysOnTop, alwaysOnTop ? 'screen-saver' : 'normal');
        }
        rebuildTrayMenu();
      },
    },
    {
      label: '🚀 Tự khởi động cùng Windows',
      type: 'checkbox',
      checked: isAutoStartEnabled(),
      click: async () => {
        await setAutoStart(!isAutoStartEnabled());
        rebuildTrayMenu();
      },
    },
    { type: 'separator' },
    {
      label: '🌐 Mở trình xem 3D đầy đủ (viewer.html)',
      click: () => shell.openExternal(`${serverUrl}/viewer.html`),
    },
    { label: '✖ Thoát', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

async function startEmbeddedServer() {
  server = createViewerServer(ROOT);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  serverUrl = `http://127.0.0.1:${port}`;
  console.log(`WALL·E & EVE Desktop Pet server: ${serverUrl}/pet.html`);
}

function createOverlayWindow() {
  const { x, y, width, height } = getOverlayBounds();

  win = new BrowserWindow({
    x,
    y,
    width,
    height,
    icon: path.join(ROOT, 'assets', 'icon.ico'),
    show: true,
    transparent: true,
    frame: false,
    hasShadow: false,
    thickFrame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setOpacity(1);

  win.once('ready-to-show', () => {
    ensureOverlayVisible();
  });

  win.webContents.once('did-finish-load', () => {
    ensureOverlayVisible();
    sendLayoutMetrics();
    // Enable click-through only after the first frame is painted (avoids Windows 10 alpha=0 layered bug).
    setTimeout(() => {
      if (win && !win.isDestroyed()) {
        win.setIgnoreMouseEvents(true, { forward: true });
      }
    }, 600);
  });

  win.on('minimize', () => {
    setTimeout(ensureOverlayVisible, 120);
  });

  win.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error(`[pet did-fail-load] ${code} ${desc} ${url}`);
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    console.error('[pet render-process-gone]', details);
  });

  win.loadURL(`${serverUrl}/pet.html`);

  const syncBounds = () => {
    if (!win || win.isDestroyed()) return;
    win.setBounds(getOverlayBounds());
    ensureOverlayVisible();
  };
  screen.on('display-metrics-changed', syncBounds);
  screen.on('display-added', syncBounds);
  screen.on('display-removed', syncBounds);

  // Keep pets visible on desktop even after Windows Show Desktop (Win+D).
  keepVisibleTimer = setInterval(() => {
    if (alwaysOnTop) ensureOverlayVisible();
  }, 1500);

  win.on('closed', () => {
    if (keepVisibleTimer) clearInterval(keepVisibleTimer);
    keepVisibleTimer = null;
    win = null;
  });
}

ipcMain.on('pet:ignore-mouse', (_event, ignore) => {
  if (win && !win.isDestroyed()) {
    win.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
  }
});

// --- Natural Vietnamese TTS (Google TTS MP3 with retry + fallback client + LRU cache) ---
const ttsCache = new Map();

function sanitizeSpeechText(text) {
  return String(text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\bwww\.\S+/gi, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`~#>|[\]]+/g, ' ')
    .replace(/^\s*[-•▪▫‣◦–—]+\s*/gm, '')
    .replace(/^\s*\d+[.)]\s*/gm, '')
    .replace(/[•▪▫‣◦·]/g, ' ')
    .replace(/\s*[\r\n]+\s*/g, '. ')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDisplayText(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,!?;:]|$)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchVietnameseTTS(text) {
  const clean = sanitizeSpeechText(text);
  if (!clean) return null;
  const clipped = clean.slice(0, 180);
  if (ttsCache.has(clipped)) return ttsCache.get(clipped);

  const endpoints = [
    'https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=' + encodeURIComponent(clipped),
    'https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi&client=gtx&q=' + encodeURIComponent(clipped),
  ];

  let lastErr = null;
  for (let i = 0; i < endpoints.length; i++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(endpoints[i], {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      });
      clearTimeout(timer);
      if (!resp.ok) {
        lastErr = new Error('TTS HTTP ' + resp.status);
        await new Promise((r) => setTimeout(r, 220));
        continue;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 256) {
        lastErr = new Error('TTS empty payload');
        continue;
      }
      const dataUrl = 'data:audio/mpeg;base64,' + buf.toString('base64');
      if (ttsCache.size > 80) ttsCache.delete(ttsCache.keys().next().value);
      ttsCache.set(clipped, dataUrl);
      return dataUrl;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 220));
    }
  }
  throw lastErr || new Error('TTS failed');
}

ipcMain.handle('pet:tts', async (_event, { text }) => {
  try {
    return await fetchVietnameseTTS(text);
  } catch {
    return null;
  }
});

ipcMain.handle('pet:ai-status', async () => {
  loadUserConfig();
  const baseUrl = (userConfig.lmStudioUrl || 'http://127.0.0.1:1234').replace(/\/+$/, '');
  let lmModel = null;
  try {
    const mc = new AbortController();
    const mt = setTimeout(() => mc.abort(), 1400);
    const mr = await fetch(`${baseUrl}/v1/models`, { signal: mc.signal });
    clearTimeout(mt);
    if (mr.ok) {
      const mj = await mr.json();
      lmModel = mj?.data?.[0]?.id || 'LM Studio';
    }
  } catch { /* LM Studio server not running */ }
  const hasGemini = Boolean((userConfig.geminiApiKey || process.env.GEMINI_API_KEY || '').trim());
  return {
    mode: userConfig.aiMode || 'auto',
    lmStudio: Boolean(lmModel),
    lmModel,
    gemini: hasGemini,
    geminiModel: userConfig.geminiModel || 'gemini-2.5-flash-lite',
  };
});

// --- Vietnamese Speech-to-Text (Gemini Multimodal Audio if key set -> Python SpeechRecognition) ---
async function transcribeWithGemini(wavBuffer) {
  loadUserConfig();
  const apiKey = (userConfig.geminiApiKey || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || userConfig.aiMode === 'lmstudio') return null;
  const model = (userConfig.geminiModel || 'gemini-2.5-flash-lite').trim();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const r = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: 'Hãy chép chính xác lời nói tiếng Việt trong đoạn âm thanh này thành 1 dòng văn bản duy nhất, không giải thích, không thêm dấu ngoặc kép.' },
            { inline_data: { mime_type: 'audio/wav', data: wavBuffer.toString('base64') } },
          ],
        }],
        generationConfig: { temperature: 0, maxOutputTokens: 80 },
      }),
    });
    clearTimeout(timer);
    if (!r.ok) return null;
    const j = await r.json();
    const text = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
    return text ? { ok: true, text, engine: 'gemini' } : null;
  } catch {
    return null;
  }
}

ipcMain.handle('pet:stt', async (_event, wavArrayBuffer) => {
  const wavBuffer = Buffer.from(wavArrayBuffer);
  const geminiRes = await transcribeWithGemini(wavBuffer);
  if (geminiRes?.ok) return geminiRes;

  return new Promise((resolve) => {
    const child = spawn('python', [STT_SCRIPT], {
      cwd: ROOT,
      windowsHide: true,
    });
    const out = [];
    const err = [];
    child.stdout.on('data', (c) => out.push(c));
    child.stderr.on('data', (c) => err.push(c));
    child.on('error', (e) => resolve({ ok: false, error: e.message }));
    child.on('close', () => {
      try {
        const parsed = JSON.parse(Buffer.concat(out).toString('utf8').trim());
        resolve(parsed);
      } catch {
        resolve({ ok: false, error: Buffer.concat(err).toString('utf8').trim() || 'STT failed' });
      }
    });
    child.stdin.end(wavBuffer);
  });
});

// --- EVE (Internet/Entertainment) & WALL·E (Local PC) Action Runner ---
const LOCAL_APPS = {
  notepad: { cmd: 'notepad.exe', args: [] },
  calc: { cmd: 'calc.exe', args: [] },
  paint: { cmd: 'mspaint.exe', args: [] },
  explorer: { cmd: 'explorer.exe', args: [] },
  powershell: { cmd: 'powershell.exe', args: ['-NoExit'] },
  taskmgr: { cmd: 'taskmgr.exe', args: [] },
  snipping: { cmd: 'SnippingTool.exe', args: [] },
  blender: { cmd: 'C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe', args: [] },
  settings: { uri: 'ms-settings:' },
};

function runPowerShell(script, timeout = 4500) {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { timeout, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) return resolve('');
        resolve(stdout.trim());
      }
    );
  });
}

async function getLaptopHealth() {
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  const totalGB = +(totalBytes / 1073741824).toFixed(1);
  const freeGB = +(freeBytes / 1073741824).toFixed(1);
  const ramPct = Math.round(((totalBytes - freeBytes) / totalBytes) * 100);
  const cpus = os.cpus().length;
  const uptimeHrs = +(os.uptime() / 3600).toFixed(1);

  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$topMem = Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 3 | ForEach-Object { @{ name = $_.ProcessName; mb = [math]::Round($_.WorkingSet64 / 1MB) } }
$cpuLoad = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
$bat = Get-CimInstance Win32_Battery | Select-Object -First 1
$disks = Get-PSDrive C,D | ForEach-Object { @{ name = $_.Name; freeGB = [math]::Round($_.Free / 1GB, 1); totalGB = [math]::Round(($_.Used + $_.Free) / 1GB, 1) } }
[PSCustomObject]@{
  cpuPct = if ($null -ne $cpuLoad) { [int][math]::Round($cpuLoad) } else { -1 }
  topMem = @($topMem)
  battery = if ($bat) { @{ pct = [int]$bat.EstimatedChargeRemaining; status = [int]$bat.BatteryStatus } } else { $null }
  disks = @($disks)
} | ConvertTo-Json -Compress -Depth 4
`;
  let extra = { cpuPct: -1, topMem: [], battery: null, disks: [] };
  const raw = await runPowerShell(psScript, 6000);
  if (raw) {
    try { extra = JSON.parse(raw); } catch { /* ignore */ }
  }

  const disksArr = Array.isArray(extra.disks) ? extra.disks : (extra.disks ? [extra.disks] : []);
  const topMemArr = Array.isArray(extra.topMem) ? extra.topMem : (extra.topMem ? [extra.topMem] : []);
  const bat = extra.battery;
  // Win32_Battery.BatteryStatus: 1 = discharging (on battery), 2 = AC/charging
  const onBattery = bat ? bat.status === 1 : false;

  const warnings = [];
  if (ramPct >= 85) {
    const topStr = topMemArr.slice(0, 2).map((p) => `${p.name} (${p.mb} MB)`).join(', ');
    warnings.push({
      key: 'ram',
      text: `Cảnh báo Sếp! RAM đang cao ${ramPct}%${topStr ? `, nặng nhất là ${topStr}` : ''}. Sếp nên đóng bớt tab hoặc mở Task Manager ạ!`,
    });
  }
  if (extra.cpuPct >= 85) {
    highCpuStreak++;
    if (highCpuStreak >= 2) {
      warnings.push({
        key: 'cpu',
        text: `Cảnh báo Sếp! CPU đang chạy căng ${extra.cpuPct}% liên tục. Sếp kiểm tra xem có ứng dụng nào đang treo không nhé!`,
      });
    }
  } else {
    highCpuStreak = 0;
  }
  if (bat && onBattery && bat.pct <= 20) {
    warnings.push({
      key: 'bat-low',
      text: `Sếp ơi, pin laptop chỉ còn ${bat.pct}% và chưa cắm sạc! Sếp cắm sạc kẻo sập nguồn nhé!`,
    });
  } else if (bat && !onBattery && bat.pct >= 100) {
    warnings.push({
      key: 'bat-full',
      text: 'Sếp ơi, pin laptop đã đầy 100% rồi, rảnh Sếp rút sạc cho bền pin nhé!',
    });
  }
  for (const d of disksArr) {
    if (d.freeGB < 15) {
      warnings.push({
        key: `disk-${d.name}`,
        text: `Cảnh báo Sếp! Ổ đĩa ${d.name} chỉ còn trống ${d.freeGB} GB. Sếp nên dọn bớt thư mục Downloads hoặc Thùng rác nhé!`,
      });
    }
  }
  if (uptimeHrs >= 36) {
    warnings.push({
      key: 'uptime',
      text: `Máy đã chạy liên tục ${uptimeHrs} giờ rồi Sếp ạ. Khi nào xong việc Sếp khởi động lại nhẹ cho máy mượt nhé!`,
    });
  }

  const diskText = disksArr.map((d) => `ổ ${d.name} trống ${d.freeGB} GB`).join(', ');
  const top1 = topMemArr[0] ? `, ngốn RAM nhất là ${topMemArr[0].name} (${topMemArr[0].mb} MB)` : '';
  const batText = bat ? `, pin ${bat.pct}%${onBattery ? ' (đang dùng pin)' : ' (đang cắm sạc)'}` : '';
  const cpuText = extra.cpuPct >= 0 ? `, CPU ${extra.cpuPct}%` : '';
  const advice = warnings.length
    ? warnings[0].text
    : 'Máy đang hoạt động rất khỏe và mát, Sếp cứ yên tâm làm việc nhé!';

  return {
    ok: true,
    ramPct,
    cpuPct: extra.cpuPct,
    battery: bat,
    disks: disksArr,
    uptimeHrs,
    warnings,
    summary: `RAM ${ramPct}% (trống ${freeGB}/${totalGB} GB)${cpuText}${batText}${diskText ? ', ' + diskText : ''}${top1}. ${advice}`,
  };
}

function sendMediaKey(vkHex, repeat = 1) {
  const script = `
Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);' -Name KeyUtil -Namespace Win32
for ($i = 0; $i -lt ${repeat}; $i++) {
  [Win32.KeyUtil]::keybd_event(${vkHex}, 0, 0, [UIntPtr]::Zero)
  [Win32.KeyUtil]::keybd_event(${vkHex}, 0, 2, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 35
}
`;
  return runPowerShell(script, 3000);
}

async function fetchWeatherSummary(place = '') {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const url = `https://wttr.in/${encodeURIComponent(place)}?format=j1&lang=vi`;
    const r = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'curl/8.0' } });
    clearTimeout(timer);
    if (!r.ok) return null;
    const j = await r.json();
    const cur = j?.current_condition?.[0];
    const area = j?.nearest_area?.[0]?.areaName?.[0]?.value || place || 'khu vực của Sếp';
    if (!cur) return null;
    const temp = cur.temp_C;
    const desc = cur.lang_vi?.[0]?.value || cur.weatherDesc?.[0]?.value || '';
    const hum = cur.humidity;
    return { ok: true, area, temp, desc, hum, text: `Ngoài trời ở ${area} hiện khoảng ${temp} độ${desc ? ', ' + desc.toLowerCase() : ''}${hum ? ', độ ẩm ' + hum + '%' : ''}.` };
  } catch {
    return null;
  }
}

// --- Real Web Search (RAG: DuckDuckGo HTML + Vietnamese Wikipedia, zero API key) ---
function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function unwrapDdgUrl(rawHref) {
  let href = String(rawHref || '').replace(/&amp;/g, '&').trim();
  if (!href) return '';
  if (href.startsWith('//')) href = 'https:' + href;
  try {
    const u = new URL(href);
    const uddg = u.searchParams.get('uddg');
    if (uddg && /^https?:\/\//i.test(uddg)) return uddg;
    if (/^https?:\/\//i.test(href) && !/duckduckgo\.com/i.test(u.hostname)) return href;
  } catch { /* ignore */ }
  return '';
}

async function searchDuckDuckGo(query) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query);
    const r = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
      },
    });
    clearTimeout(timer);
    if (!r.ok) return [];
    const html = await r.text();
    const items = [];
    const linkRe = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    const snipRe = /class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi;
    const links = [];
    let m;
    while ((m = linkRe.exec(html)) && links.length < 4) {
      links.push({ url: unwrapDdgUrl(m[1]), title: stripHtml(m[2]) });
    }
    let idx = 0;
    while ((m = snipRe.exec(html)) && items.length < 4) {
      const snippet = stripHtml(m[1]);
      const info = links[idx] || { url: '', title: '' };
      if (snippet || info.title) {
        items.push({ title: info.title || 'Nguồn web', snippet, url: info.url });
      }
      idx++;
    }
    return items;
  } catch {
    return [];
  }
}

async function searchWikipediaVi(query) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = 'https://vi.wikipedia.org/w/api.php?action=query&list=search&format=json&utf8=1&srlimit=2&srsearch=' + encodeURIComponent(query);
    const r = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!r.ok) return [];
    const j = await r.json();
    const list = j?.query?.search || [];
    return list.map((item) => ({
      title: `Wikipedia: ${item.title}`,
      snippet: stripHtml(item.snippet),
      url: `https://vi.wikipedia.org/wiki/${encodeURIComponent(String(item.title || '').replace(/\s+/g, '_'))}`,
    }));
  } catch {
    return [];
  }
}

async function liveWebSearchRich(query) {
  const [ddg, wiki] = await Promise.all([searchDuckDuckGo(query), searchWikipediaVi(query)]);
  const merged = [...ddg.slice(0, 3), ...wiki.slice(0, 2)].filter((x) => x && (x.snippet || x.title));
  const seen = new Set();
  const dedup = [];
  for (const item of merged) {
    const key = item.url || item.title;
    if (seen.has(key)) continue;
    seen.add(key);
    dedup.push(item);
    if (dedup.length >= 4) break;
  }
  return dedup;
}

async function liveWebSearch(query) {
  const rich = await liveWebSearchRich(query);
  return rich.map((x) => `${x.title}: ${x.snippet}`);
}

function shouldAutoWebSearch(text) {
  const q = String(text || '').toLowerCase();
  if (/(mở\s+youtube|nghe\s+nhạc|mở\s+facebook|mở\s+notepad|mở\s+blender|kiểm\s+tra\s+máy|ghi\s+chú|hẹn\s+\d|đi\s+chơi|về\s+chỗ|tăng\s+âm|giảm\s+âm|qua\s+bài|tạm\s+dừng)/.test(q)) {
    return false;
  }
  return /(tìm\s+hiểu|tra\s+cứu|tìm\s+thông\s+tin|tìm\s+giúp|search|là\s+gì|là\s+ai|ở\s+đâu|bao\s+nhiêu|giá\s+|tin\s+tức|mới\s+nhất|hiện\s+nay|cách\s+làm|hướng\s+dẫn|so\s+sánh|tại\s+sao|vì\s+sao|khi\s+nào|thế\s+nào|giải\s+thích|review|đánh\s+giá)/.test(q);
}

function buildAgentSystemPrompt(extraContext = '') {
  const nowStr = new Date().toLocaleString('vi-VN');
  const lines = [
    `Thời gian hiện tại: ${nowStr}.`,
    'Bạn là bộ não điều khiển 2 trợ lý robot thông minh trên desktop của Sếp:',
    '- "eve": thông minh, lanh lợi; phụ trách giải trí, internet, tra cứu thông tin, kiến thức, tư vấn, tâm sự.',
    '- "walle": tận tâm, thực tế; phụ trách máy tính local (RAM/CPU/pin/ổ đĩa, mở app/thư mục, ghi chú, hẹn giờ).',
    'QUY TẮC TRẢ LỜI BẮT BUỘC:',
    '1. Suy luận trực tiếp, thông minh, đi thẳng vào câu trả lời hữu ích (2-3 câu ngắn gọn, rõ ràng, tự nhiên).',
    '2. TUYỆT ĐỐI KHÔNG lặp lại hay diễn giải lại câu hỏi của Sếp; không mở đầu kiểu máy móc ("Dạ Sếp hỏi về...", "Tôi hiểu Sếp muốn...").',
    '3. Nếu có [Dữ liệu tìm kiếm web] bên dưới, hãy tổng hợp thông tin chính xác từ đó để trả lời, KHÔNG bịa số liệu.',
    '4. Luôn trả về đúng 1 JSON duy nhất (không markdown):',
    '{"who":"eve"|"walle","reply":"câu trả lời tiếng Việt thông minh, tự nhiên, gọi người dùng là Sếp","action":null|{...}}',
    'Action chỉ dùng khi Sếp thực sự cần thao tác trên máy/trình duyệt (hỏi đáp kiến thức thì để action:null):',
    '- {"type":"play-youtube","query":"tên bài hát hoặc thể loại nhạc"} (tự phát ngay video YouTube đầu tiên khi Sếp muốn nghe nhạc/xem video)',
    '- {"type":"open-url","url":"https://..."} (chỉ khi Sếp muốn MỞ một trang web cụ thể)',
    '- {"type":"media-key","key":"play-pause"|"next"|"prev"|"vol-up"|"vol-down"|"mute"}',
    '- {"type":"weather","place":"tên thành phố hoặc rỗng"}',
    '- {"type":"sys-info"} (khi Sếp hỏi máy chậm, RAM, CPU, pin, ổ đĩa)',
    '- {"type":"open-folder","target":"desktop"|"downloads"|"documents"|"pictures"|"project"|"c"|"d"}',
    '- {"type":"open-app","app":"notepad"|"calc"|"paint"|"explorer"|"powershell"|"taskmgr"|"snipping"|"settings"|"blender"}',
    '- {"type":"save-note","text":"nội dung"} | {"type":"read-notes"} | {"type":"open-notes"}',
    '- {"type":"timer","minutes":25,"label":"nội dung nhắc"}',
    '- {"type":"roam"} | {"type":"home"}',
  ];
  if (extraContext) {
    lines.push('', '[Dữ liệu tìm kiếm web mới nhất]', extraContext);
  }
  return lines.join('\n');
}

function stripLeakedJson(text) {
  return cleanDisplayText(
    String(text || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/\{[^{}]*"type"\s*:\s*"[^"]+"[^{}]*\}/g, ' ')
      .replace(/\{[\s\S]*?\}/g, ' ')
      .replace(/^\s*"?reply"?\s*:\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function parseAgentResponse(rawText, fallbackWho = 'eve') {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) return null;

  // Case 1: Full wrapper JSON {"who":"...","reply":"...","action":...}
  const fullMatch = cleaned.match(/\{[\s\S]*"reply"\s*:[\s\S]*\}/);
  if (fullMatch) {
    try {
      const obj = JSON.parse(fullMatch[0]);
      if (obj && typeof obj.reply === 'string' && obj.reply.trim()) {
        const who = obj.who === 'walle' ? 'walle' : 'eve';
        const action = obj.action && typeof obj.action === 'object' && obj.action.type ? obj.action : null;
        const cleanReply = stripLeakedJson(obj.reply);
        if (cleanReply) return { who, reply: cleanReply, action };
      }
    } catch { /* fall through */ }
  }

  // Case 2: Small 3B model wrote plain text + embedded {"type":"..."} at the end
  let extractedAction = null;
  const actMatch = cleaned.match(/\{[^{}]*"type"\s*:\s*"[^"]+"[^{}]*\}/);
  if (actMatch) {
    try {
      const parsedAct = JSON.parse(actMatch[0]);
      if (parsedAct && typeof parsedAct.type === 'string') extractedAction = parsedAct;
    } catch { /* ignore malformed partial JSON */ }
  }

  const plain = stripLeakedJson(cleaned);
  if (!plain && !extractedAction) return null;
  return {
    who: fallbackWho,
    reply: (plain || 'Dạ Sếp, để em làm ngay ạ!').slice(0, 360),
    action: extractedAction,
  };
}

async function askLocalLMStudio(userText, extraContext = '') {
  const baseUrl = (userConfig.lmStudioUrl || 'http://127.0.0.1:1234').replace(/\/+$/, '');
  try {
    let modelId = undefined;
    try {
      const mc = new AbortController();
      const mt = setTimeout(() => mc.abort(), 1400);
      const mr = await fetch(`${baseUrl}/v1/models`, { signal: mc.signal });
      clearTimeout(mt);
      if (mr.ok) {
        const mj = await mr.json();
        modelId = mj?.data?.[0]?.id;
      }
    } catch { return null; }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const messages = [
      { role: 'system', content: buildAgentSystemPrompt(extraContext) },
      ...chatHistory.slice(-10),
      { role: 'user', content: userText },
    ];
    const body = {
      messages,
      temperature: 0.55,
      top_p: 0.9,
      repeat_penalty: 1.15,
      max_tokens: 320,
    };
    if (modelId) body.model = modelId;

    const r = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    clearTimeout(timer);
    if (!r.ok) return null;
    const j = await r.json();
    return j?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

async function askGeminiAPI(userText, extraContext = '') {
  loadUserConfig();
  const apiKey = (userConfig.geminiApiKey || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  const model = (userConfig.geminiModel || 'gemini-2.5-flash-lite').trim();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    const contents = [
      ...chatHistory.slice(-10).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text: userText }] },
    ];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const r = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: buildAgentSystemPrompt(extraContext) }] },
        contents,
        generationConfig: {
          temperature: 0.55,
          maxOutputTokens: 320,
          responseMimeType: 'application/json',
        },
      }),
    });
    clearTimeout(timer);
    if (!r.ok) return null;
    const j = await r.json();
    return j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim() || null;
  } catch {
    return null;
  }
}

async function askDualAI(who, userText) {
  loadUserConfig();
  const mode = userConfig.aiMode || 'auto';

  // Automatic Live Web Search (RAG) when user asks for facts, news, how-to, prices, comparisons...
  let extraContext = '';
  let usedSearch = false;
  if (shouldAutoWebSearch(userText)) {
    const hits = await liveWebSearch(userText);
    if (hits.length) {
      extraContext = hits.map((h, i) => `${i + 1}. ${h}`).join('\n');
      usedSearch = true;
    }
  }

  let raw = null;
  let provider = '';

  if (mode === 'lmstudio') {
    raw = await askLocalLMStudio(userText, extraContext);
    provider = 'lmstudio';
  } else if (mode === 'gemini') {
    raw = await askGeminiAPI(userText, extraContext);
    provider = 'gemini';
  } else {
    // Auto: prefer Gemini API when key is configured (0 MB RAM, stronger reasoning), fallback to LM Studio
    raw = await askGeminiAPI(userText, extraContext);
    provider = 'gemini';
    if (!raw) {
      raw = await askLocalLMStudio(userText, extraContext);
      provider = 'lmstudio';
    }
  }

  const parsed = parseAgentResponse(raw, who);
  if (parsed) {
    chatHistory.push({ role: 'user', content: userText });
    chatHistory.push({ role: 'assistant', content: parsed.reply });
    if (chatHistory.length > 12) chatHistory.splice(0, chatHistory.length - 12);
    return { ok: true, ...parsed, provider, usedSearch };
  }
  return { ok: false };
}

// --- Dual-Brain Council Engine (EVE Strategist vs WALL·E Pragmatist -> Synthesis) ---
async function callTextLLM(systemPrompt, userPrompt, maxTokens = 280) {
  loadUserConfig();
  const mode = userConfig.aiMode || 'auto';

  const tryGemini = async () => {
    const apiKey = (userConfig.geminiApiKey || process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) return null;
    const model = (userConfig.geminiModel || 'gemini-2.5-flash-lite').trim();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const r = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.65, maxOutputTokens: maxTokens },
        }),
      });
      clearTimeout(timer);
      if (!r.ok) return null;
      const j = await r.json();
      const txt = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      return txt ? { text: txt, provider: `Gemini (${model})` } : null;
    } catch {
      return null;
    }
  };

  const tryLM = async () => {
    const baseUrl = (userConfig.lmStudioUrl || 'http://127.0.0.1:1234').replace(/\/+$/, '');
    try {
      let modelId;
      const mc = new AbortController();
      const mt = setTimeout(() => mc.abort(), 1400);
      const mr = await fetch(`${baseUrl}/v1/models`, { signal: mc.signal });
      clearTimeout(mt);
      if (!mr.ok) return null;
      const mj = await mr.json();
      modelId = mj?.data?.[0]?.id;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 22000);
      const body = {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.6,
        repeat_penalty: 1.15,
        max_tokens: maxTokens,
      };
      if (modelId) body.model = modelId;
      const r = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      clearTimeout(timer);
      if (!r.ok) return null;
      const j = await r.json();
      const txt = j?.choices?.[0]?.message?.content?.trim();
      return txt ? { text: txt, provider: `LM Studio (${modelId || 'local'})` } : null;
    } catch {
      return null;
    }
  };

  if (mode === 'lmstudio') return tryLM();
  if (mode === 'gemini') return tryGemini();
  return (await tryGemini()) || (await tryLM());
}

function sendDiscussStep(payload) {
  if (win && !win.isDestroyed()) {
    win.webContents.send('pet:discuss-step', payload);
  }
}

ipcMain.handle('pet:open-config', async () => {
  if (!fs.existsSync(getConfigPath())) saveUserConfig();
  await shell.openPath(getConfigPath());
  return { ok: true, path: getConfigPath() };
});

function getHistoryPath() {
  return path.join(app.getPath('userData'), 'council-history.json');
}

function loadCouncilHistory() {
  try {
    const p = getHistoryPath();
    if (!fs.existsSync(p)) return { lastSessionNo: 0, items: [] };
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (Array.isArray(raw)) {
      return { lastSessionNo: raw.length, items: raw };
    }
    const items = Array.isArray(raw?.items) ? raw.items : [];
    const lastSessionNo = Number(raw?.lastSessionNo) || items.reduce((m, x) => Math.max(m, Number(x?.sessionNo) || 0), 0);
    return { lastSessionNo, items };
  } catch {
    return { lastSessionNo: 0, items: [] };
  }
}

function saveCouncilHistory(data) {
  try {
    const p = getHistoryPath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8');
  } catch { /* ignore */ }
}

function appendCouncilHistory(entry) {
  const store = loadCouncilHistory();
  const nextNo = store.lastSessionNo + 1;
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dateLabel = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  const timeLabel = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const item = {
    id: `${Date.now()}-${nextNo}`,
    sessionNo: nextNo,
    dateKey,
    dateLabel,
    timeLabel,
    ...entry,
  };
  store.lastSessionNo = nextNo;
  store.items.unshift(item);
  if (store.items.length > 200) store.items.length = 200;
  saveCouncilHistory(store);
  return item;
}

ipcMain.handle('pet:list-history', async () => {
  const store = loadCouncilHistory();
  return { ok: true, total: store.items.length, lastSessionNo: store.lastSessionNo, items: store.items };
});

ipcMain.handle('pet:delete-history', async (_event, { id, clearAll } = {}) => {
  const store = loadCouncilHistory();
  if (clearAll) {
    store.items = [];
  } else if (id) {
    store.items = store.items.filter((x) => x.id !== id);
  }
  saveCouncilHistory(store);
  return { ok: true, total: store.items.length, items: store.items };
});

ipcMain.handle('pet:discuss', async (_event, { topic, mode = 'socratic' }) => {
  const cleanTopic = String(topic || '').trim();
  if (!cleanTopic) return { ok: false, error: 'Chưa có chủ đề thảo luận.' };
  const discussMode = mode === 'fast' ? 'fast' : 'socratic';
  const nowStr = new Date().toLocaleString('vi-VN');

  sendDiscussStep({ stage: 'searching', topic: cleanTopic, mode: discussMode, message: '🌐 EVE đang tra cứu nhanh nguồn web xác thực…' });
  const richHits = await liveWebSearchRich(cleanTopic);
  const sources = richHits.filter((h) => h.url).map((h) => ({ title: h.title, url: h.url }));
  const webCtx = richHits.length
    ? `\n\n[Dữ liệu web xác thực mới nhất]\n${richHits.map((h, i) => `${i + 1}. ${h.title}: ${h.snippet}${h.url ? ` (${h.url})` : ''}`).join('\n')}`
    : '';

  if (discussMode === 'socratic') {
    // --- NATURAL BACK-AND-FORTH SOCRATIC DIALOGUE (1 question -> immediate 1 answer) ---
    const turns = [];

    // Turn 1: EVE opens with a concise thesis (1-2 sentences)
    sendDiscussStep({ stage: 'thinking', who: 'eve', message: '🤍 EVE đang mở lời nêu quan điểm…' });
    const t1Sys = [
      `Thời gian: ${nowStr}.`,
      'Bạn là EVE — trợ lý AI sắc sảo, sáng tạo, đang trò chuyện trực tiếp cùng WALL-E trước mặt Sếp.',
      'Nhiệm vụ (Lượt 1): mở đầu cuộc trao đổi thật tự nhiên, nêu quan điểm chính và 1 giả định cốt lõi về chủ đề Sếp giao.',
      'QUY TẮC BẮT BUỘC:',
      '- CHỈ viết 1 đến 2 câu ngắn gọn, tự nhiên như văn nói (tối đa ~45 từ), thêm 1-2 emoji sinh động.',
      '- TUYỆT ĐỐI KHÔNG gạch đầu dòng, KHÔNG dùng ký hiệu Markdown (**, *, #, `, __).',
      '- KHÔNG lặp lại câu hỏi; bám sát [Dữ liệu web] nếu có.',
    ].join('\n');
    const t1Res = await callTextLLM(t1Sys, `Chủ đề Sếp giao: ${cleanTopic}${webCtx}`, 130);
    if (!t1Res) {
      sendDiscussStep({ stage: 'error', message: 'Chưa kết nối được AI! Sếp hãy nhập Gemini API Key trong config.json hoặc bật LM Studio Server.' });
      return { ok: false, error: 'no-ai' };
    }
    const t1 = cleanDisplayText(t1Res.text);
    const turn1 = { who: 'eve', label: richHits.length ? '🤍 EVE · Mở đầu (🌐 Web)' : '🤍 EVE · Mở đầu', text: t1 };
    turns.push(turn1);
    sendDiscussStep({ stage: 'turn', mode: 'socratic', ...turn1, provider: t1Res.provider, usedSearch: richHits.length > 0 });

    // Turn 2: WALL·E asks 1 sharp Socratic question
    sendDiscussStep({ stage: 'thinking', who: 'walle', message: '💛 WALL·E đang đặt câu hỏi phản biện…' });
    const t2Sys = [
      `Thời gian: ${nowStr}.`,
      'Bạn là WALL-E — trợ lý AI thực tế, thẳng thắn, đang đối thoại trực tiếp với EVE theo phương pháp Socratic.',
      'Nhiệm vụ (Lượt 2): phản hồi ngắn gọn rồi đặt ĐÚNG 1 câu hỏi phản biện Socratic sắc bén nhất vào giả định hoặc rủi ro trong lời EVE vừa nói.',
      'QUY TẮC BẮT BUỘC:',
      '- CHỈ hỏi ĐÚNG 1 câu hỏi duy nhất (tổng 1-2 câu ngắn, tối đa ~40 từ), xưng hô tự nhiên với EVE (vd: "EVE ơi, nhưng...").',
      '- Thêm 1 emoji phù hợp (❓ hoặc 🔧). TUYỆT ĐỐI KHÔNG gạch đầu dòng, KHÔNG dùng Markdown (**, *, #, `).',
    ].join('\n');
    const t2Res = await callTextLLM(t2Sys, `Chủ đề: ${cleanTopic}\nEVE vừa nói: "${t1}"${webCtx}\n\nHãy đặt đúng 1 câu hỏi phản biện Socratic thật tự nhiên.`, 120);
    const t2 = cleanDisplayText(t2Res?.text || 'EVE ơi, ý đó nghe hay nhưng nếu áp dụng thực tế mà dữ liệu đầu vào thiếu chính xác thì Sếp xử lý rủi ro sao đây? ❓');
    const turn2 = { who: 'walle', label: '💛 WALL·E · Hỏi phản biện #1', text: t2 };
    turns.push(turn2);
    sendDiscussStep({ stage: 'turn', mode: 'socratic', ...turn2, provider: t2Res?.provider || t1Res.provider });

    // Turn 3: EVE answers immediately
    sendDiscussStep({ stage: 'thinking', who: 'eve', message: '🤍 EVE đang trả lời WALL·E…' });
    const t3Sys = [
      `Thời gian: ${nowStr}.`,
      'Bạn là EVE — đang trả lời liền câu hỏi phản biện của WALL-E trong cuộc đối thoại trực tiếp.',
      'Nhiệm vụ (Lượt 3): trả lời thẳng vào câu hỏi của WALL-E, thừa nhận điểm hợp lý và nêu cách khắc phục cụ thể.',
      'QUY TẮC BẮT BUỘC:',
      '- CHỈ viết 1 đến 2 câu ngắn gọn, tự nhiên như đang đáp lời WALL-E (tối đa ~45 từ), thêm 1 emoji (💡 hoặc 🔍).',
      '- TUYỆT ĐỐI KHÔNG gạch đầu dòng, KHÔNG dùng Markdown (**, *, #, `).',
    ].join('\n');
    const t3Res = await callTextLLM(t3Sys, `Chủ đề: ${cleanTopic}\nEVE: "${t1}"\nWALL-E hỏi: "${t2}"${webCtx}\n\nEVE trả lời liền câu hỏi này của WALL-E.`, 130);
    const t3 = cleanDisplayText(t3Res?.text || 'WALL-E hỏi trúng chỗ rồi đó! Mình nên kiểm chứng bằng nguồn tin cậy và chạy thử quy mô nhỏ trước khi quyết định lớn 💡');
    const turn3 = { who: 'eve', style: 'eve-reply', label: '🤍 EVE · Đáp lời #1', text: t3 };
    turns.push(turn3);
    sendDiscussStep({ stage: 'turn', mode: 'socratic', ...turn3, provider: t3Res?.provider || t1Res.provider });

    // Turn 4: WALL·E asks 1 deeper follow-up question
    sendDiscussStep({ stage: 'thinking', who: 'walle', message: '💛 WALL·E đang hỏi đào sâu thêm…' });
    const t4Sys = [
      `Thời gian: ${nowStr}.`,
      'Bạn là WALL-E — tiếp nối câu trả lời vừa rồi của EVE để hỏi đào sâu hơn một tầng (chi phí, thời gian, con người hoặc tính bền vững).',
      'Nhiệm vụ (Lượt 4): đặt ĐÚNG 1 câu hỏi Socratic thứ hai sắc bén hơn, bám sát câu trả lời vừa rồi của EVE.',
      'QUY TẮC BẮT BUỘC:',
      '- CHỈ hỏi ĐÚNG 1 câu hỏi (1-2 câu ngắn, tối đa ~40 từ), giọng đối thoại tự nhiên với EVE, thêm 1 emoji (❓ hoặc ⚠️).',
      '- TUYỆT ĐỐI KHÔNG gạch đầu dòng, KHÔNG dùng Markdown (**, *, #, `). KHÔNG lặp lại câu hỏi trước.',
    ].join('\n');
    const t4Res = await callTextLLM(t4Sys, `Chủ đề: ${cleanTopic}\nEVE: "${t1}"\nWALL-E: "${t2}"\nEVE đáp: "${t3}"\n\nWALL-E đặt tiếp 1 câu hỏi đào sâu về thực thi/chi phí/bền vững.`, 120);
    const t4 = cleanDisplayText(t4Res?.text || 'Cũng hợp lý, nhưng nếu triển khai lâu dài thì Sếp cần tiêu chí gì để biết phương án này thực sự hiệu quả chứ không tốn công vô ích? ⚠️');
    const turn4 = { who: 'walle', label: '💛 WALL·E · Đào sâu #2', text: t4 };
    turns.push(turn4);
    sendDiscussStep({ stage: 'turn', mode: 'socratic', ...turn4, provider: t4Res?.provider || t1Res.provider });

    // Turn 5: EVE answers & refines final stance
    sendDiscussStep({ stage: 'thinking', who: 'eve', message: '🤍 EVE đang tinh chỉnh giải pháp…' });
    const t5Sys = [
      `Thời gian: ${nowStr}.`,
      'Bạn là EVE — đáp lại câu hỏi đào sâu của WALL-E và chốt lại góc nhìn tinh chỉnh sắc bén, thực tế nhất cho Sếp.',
      'QUY TẮC BẮT BUỘC:',
      '- CHỈ viết 1 đến 2 câu ngắn gọn, tự nhiên (tối đa ~45 từ), thêm 1 emoji (🛡️ hoặc ✅).',
      '- TUYỆT ĐỐI KHÔNG gạch đầu dòng, KHÔNG dùng Markdown (**, *, #, `).',
    ].join('\n');
    const t5Res = await callTextLLM(t5Sys, `Chủ đề: ${cleanTopic}\nWALL-E hỏi sâu: "${t4}"\n(Ngữ cảnh trước: EVE="${t3}")${webCtx}\n\nEVE trả lời liền và tinh chỉnh giải pháp cho Sếp.`, 130);
    const t5 = cleanDisplayText(t5Res?.text || 'Chuẩn luôn WALL-E, vậy Sếp chỉ cần đặt mục tiêu đo lường rõ ràng trong 1-2 tuần đầu, đạt ngưỡng thì mở rộng còn chưa đạt thì chỉnh ngay 🛡️');
    const turn5 = { who: 'eve', style: 'eve-reply', label: '🤍 EVE · Tinh chỉnh #2', text: t5 };
    turns.push(turn5);
    sendDiscussStep({ stage: 'turn', mode: 'socratic', ...turn5, provider: t5Res?.provider || t1Res.provider });

    // Final Synthesis: Socratic Truth + 3 Verification/Action Steps
    sendDiscussStep({ stage: 'thinking', who: 'both', message: '✅ EVE & WALL·E đang chốt kết luận & 3 bước làm ngay…' });
    const synthSys = [
      'Bạn đúc kết kết luận sau cuộc đối thoại Socratic tự nhiên giữa EVE và WALL-E để báo cáo Sếp.',
      'QUY TẮC ĐỊNH DẠNG BẮT BUỘC:',
      '- TUYỆT ĐỐI KHÔNG dùng ký hiệu Markdown (**, *, #, `, __).',
      '- Ngắn gọn, sắc bén, đúng cấu trúc sau:',
      '🎯 Chốt lại: (1 câu ngắn gọn chốt phương án tối ưu)',
      '📌 3 bước làm ngay:',
      '1. ...',
      '2. ...',
      '3. ...',
    ].join('\n');
    const transcript = turns.map((x) => `${x.who.toUpperCase()}: ${x.text}`).join('\n');
    const synthRes = await callTextLLM(synthSys, `Chủ đề: ${cleanTopic}\n${transcript}`, 220);
    const summaryText = cleanDisplayText(
      synthRes?.text || '🎯 Chốt lại: Thử nghiệm nhỏ có tiêu chí đo lường rõ ràng để kiểm chứng giả định trước khi mở rộng.'
    );
    sendDiscussStep({ stage: 'summary', mode: 'socratic', text: summaryText, sources, provider: synthRes?.provider || t1Res.provider });

    const savedItem = appendCouncilHistory({
      topic: cleanTopic,
      mode: 'socratic',
      timestamp: nowStr,
      provider: t1Res.provider,
      usedSearch: richHits.length > 0,
      turns,
      eve: t1,
      walle: t2,
      eveReply: t3,
      summary: summaryText,
      sources,
    });

    const result = { ok: true, ...savedItem };
    sendDiscussStep({ stage: 'done', result });
    return result;
  }

  // --- FAST MODE (2 rounds + synthesis) ---
  // Round 1: EVE (Strategist, Creative, Opportunity & Vision)
  sendDiscussStep({ stage: 'thinking', who: 'eve', message: '🤍 EVE đang phân tích chiến lược & ý tưởng…' });
  const eveSys = [
    `Thời gian: ${nowStr}.`,
    'Bạn là EVE — trợ lý AI sắc sảo, sáng tạo, tư duy chiến lược.',
    'Nhiệm vụ: mở đầu cuộc thảo luận với WALL-E về chủ đề Sếp giao bằng góc nhìn cơ hội, xu hướng hoặc giải pháp đột phá.',
    'QUY TẮC ĐỊNH DẠNG BẮT BUỘC:',
    '- Ngắn gọn, đủ ý: chỉ viết đúng 2 đến 3 gạch đầu dòng ngắn (mỗi ý 1 câu, bắt đầu bằng "• ").',
    '- Dùng vài emoji tự nhiên cho sinh động (vd: 💡, 🚀, ✨).',
    '- TUYỆT ĐỐI KHÔNG dùng ký hiệu Markdown như **, *, #, `, __.',
    '- KHÔNG lặp lại câu hỏi; gọi người dùng là Sếp. Nếu có số liệu/thông tin từ [Dữ liệu web], bám sát và không bịa link.',
  ].join('\n');
  const eveRes = await callTextLLM(eveSys, `Chủ đề Sếp giao: ${cleanTopic}${webCtx}`, 220);
  if (!eveRes) {
    sendDiscussStep({ stage: 'error', message: 'Chưa kết nối được AI! Sếp hãy nhập Gemini API Key trong config.json hoặc bật LM Studio Server.' });
    return { ok: false, error: 'no-ai' };
  }
  const eveText = cleanDisplayText(eveRes.text);
  sendDiscussStep({ stage: 'eve', mode: 'fast', text: eveText, provider: eveRes.provider, usedSearch: richHits.length > 0 });

  // Round 2: WALL·E (Pragmatist, Engineer, Risks, Cost & Feasibility)
  sendDiscussStep({ stage: 'thinking', who: 'walle', message: '💛 WALL·E đang phản biện thực tế & soi rủi ro…' });
  const walleSys = [
    `Thời gian: ${nowStr}.`,
    'Bạn là WALL-E — trợ lý AI điềm đạm, thực tế, tỉ mỉ, thiên về kỹ thuật, chi phí và tính khả thi.',
    'Nhiệm vụ: đọc ý kiến của EVE và phản biện có xây dựng — chỉ ra rủi ro, chi phí/thời gian hoặc cách làm thực tế hơn.',
    'QUY TẮC ĐỊNH DẠNG BẮT BUỘC:',
    '- Ngắn gọn, đủ ý: chỉ viết đúng 2 đến 3 gạch đầu dòng ngắn (mỗi ý 1 câu, bắt đầu bằng "• ").',
    '- Dùng vài emoji tự nhiên cho sinh động (vd: 🔧, ⚠️, 💰).',
    '- TUYỆT ĐỐI KHÔNG dùng ký hiệu Markdown như **, *, #, `, __.',
    '- Đối thoại trực tiếp với EVE và Sếp, KHÔNG lặp lại ý EVE.',
  ].join('\n');
  const wallePrompt = `Chủ đề Sếp giao: ${cleanTopic}\n\nÝ kiến của EVE:\n${eveText}${webCtx}\n\nHãy phản biện thực tế ngắn gọn bằng 2-3 gạch đầu dòng.`;
  const walleRes = await callTextLLM(walleSys, wallePrompt, 220);
  const walleText = cleanDisplayText(
    walleRes?.text || '• 🔧 Ý tưởng của EVE hay, nhưng Sếp nên thử nghiệm quy mô nhỏ trước để kiểm soát chi phí và rủi ro nhé!'
  );
  sendDiscussStep({ stage: 'walle', mode: 'fast', text: walleText, provider: walleRes?.provider || eveRes.provider });

  // Round 3: Joint Conclusion & 3 Actionable Next Steps
  sendDiscussStep({ stage: 'thinking', who: 'both', message: '✅ EVE & WALL·E đang chốt kết luận ngắn gọn…' });
  const synthSys = [
    'Bạn tổng hợp kết luận chung sau cuộc thảo luận giữa EVE (chiến lược) và WALL-E (thực tế) để báo cáo Sếp.',
    'QUY TẮC ĐỊNH DẠNG BẮT BUỘC:',
    '- TUYỆT ĐỐI KHÔNG dùng ký hiệu Markdown (**, *, #, `, __).',
    '- Dùng emoji sinh động, ngắn gọn, đi thẳng vào hành động, đúng cấu trúc sau:',
    '🎯 Kết luận: (1 câu chốt ngắn gọn, súc tích)',
    '📌 3 bước làm ngay:',
    '1. ...',
    '2. ...',
    '3. ...',
  ].join('\n');
  const synthPrompt = `Chủ đề: ${cleanTopic}\nEVE:\n${eveText}\nWALL-E:\n${walleText}`;
  const synthRes = await callTextLLM(synthSys, synthPrompt, 240);
  const summaryText = cleanDisplayText(
    synthRes?.text || '🎯 Kết luận: Kết hợp hướng đi của EVE với bước thử nghiệm an toàn của WALL·E.'
  );
  sendDiscussStep({ stage: 'summary', mode: 'fast', text: summaryText, sources, provider: synthRes?.provider || eveRes.provider });

  const savedItem = appendCouncilHistory({
    topic: cleanTopic,
    mode: 'fast',
    timestamp: nowStr,
    provider: eveRes.provider,
    usedSearch: richHits.length > 0,
    eve: eveText,
    walle: walleText,
    summary: summaryText,
    sources,
  });

  const result = { ok: true, ...savedItem };
  sendDiscussStep({ stage: 'done', result });
  return result;
});

ipcMain.handle('pet:save-meeting', async (_event, meeting) => {
  if (!meeting || !meeting.topic) return { ok: false, message: 'Chưa có nội dung cuộc họp để lưu.' };
  const dir = path.join(app.getPath('desktop'), 'WALL-E-Meetings');
  fs.mkdirSync(dir, { recursive: true });
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
  const slug = String(meeting.topic)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36) || 'thao-luan';
  const filePath = path.join(dir, `${stamp}_${slug}.md`);
  const sourceLines = Array.isArray(meeting.sources) && meeting.sources.length
    ? ['', '## 🔗 Nguồn tham khảo', ...meeting.sources.map((s) => `- [${s.title || s.url}](${s.url})`)]
    : [];
  const isSocratic = meeting.mode === 'socratic';
  const bodyLines = Array.isArray(meeting.turns) && meeting.turns.length
    ? meeting.turns.flatMap((t) => ['', `## ${t.label || (t.who === 'walle' ? '💛 WALL·E' : '🤍 EVE')}`, t.text || ''])
    : [
        '',
        isSocratic ? '## 🤍 EVE — Luận điểm & Giả định (Vòng 1)' : '## 🤍 EVE — Chiến lược & Sáng tạo',
        meeting.eve || '',
        '',
        isSocratic ? '## 💛 WALL·E — Câu hỏi truy vấn Socratic (Vòng 2)' : '## 💛 WALL·E — Thực tế & Phản biện',
        meeting.walle || '',
        ...(meeting.eveReply ? ['', '## 🔍 EVE — Trả lời phản biện & Tinh chỉnh (Vòng 3)', meeting.eveReply] : []),
      ];
  const md = [
    `# Biên bản thảo luận${meeting.sessionNo ? ` #${meeting.sessionNo}` : ''}: ${meeting.topic}`,
    '',
    `- Phương pháp: ${isSocratic ? '🏛️ Đối thoại phản biện Socratic' : '⚡ Thảo luận nhanh'}`,
    `- Thời gian: ${meeting.timestamp || d.toLocaleString('vi-VN')}`,
    `- AI Engine: ${meeting.provider || 'Dual AI'}${meeting.usedSearch ? ' (+ Web Search RAG)' : ''}`,
    ...bodyLines,
    '',
    '## ✅ Kết luận & Hành động đề xuất',
    meeting.summary || '',
    ...sourceLines,
    '',
  ].join(os.EOL);
  fs.writeFileSync(filePath, md, 'utf8');
  return { ok: true, path: filePath };
});

function startHealthWatchdog() {
  if (healthTimer) clearInterval(healthTimer);
  healthTimer = setInterval(async () => {
    if (!healthMonitorOn || !win || win.isDestroyed()) return;
    try {
      const h = await getLaptopHealth();
      const now = Date.now();
      for (const w of h.warnings) {
        const last = alertCooldowns.get(w.key) || 0;
        if (now - last > 15 * 60 * 1000) {
          alertCooldowns.set(w.key, now);
          sendCommand({ type: 'health-alert', key: w.key, text: w.text });
          break; // one alert per cycle so WALL·E speaks clearly
        }
      }
    } catch { /* ignore */ }
  }, 90 * 1000);
}

ipcMain.handle('pet:action', async (_event, action) => {
  if (!action || typeof action !== 'object') return { ok: false, message: 'Lệnh không hợp lệ.' };

  // EVE: Internet & Entertainment
  if (action.type === 'open-url') {
    const raw = String(action.url || '');
    if (!/^https?:\/\//i.test(raw)) return { ok: false, message: 'URL không hợp lệ.' };
    await shell.openExternal(raw);
    return { ok: true };
  }

  // EVE: Auto-play the top matching YouTube video immediately (not just the search list!)
  if (action.type === 'play-youtube') {
    const q = String(action.query || 'nhạc chill thư giãn').trim();
    const searchUrl = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
    let targetUrl = searchUrl;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const r = await fetch(searchUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
        },
      });
      clearTimeout(timer);
      if (r.ok) {
        const html = await r.text();
        const m = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
        if (m && m[1]) {
          targetUrl = `https://www.youtube.com/watch?v=${m[1]}`;
        }
      }
    } catch { /* fallback to searchUrl */ }
    await shell.openExternal(targetUrl);
    return { ok: true, url: targetUrl, autoPlayed: targetUrl.includes('/watch?v=') };
  }

  // WALL·E: Local folders
  if (action.type === 'open-folder') {
    const home = os.homedir();
    const map = {
      desktop: app.getPath('desktop'),
      downloads: app.getPath('downloads'),
      documents: app.getPath('documents'),
      pictures: app.getPath('pictures'),
      project: ROOT,
      c: 'C:\\',
      d: 'D:\\',
    };
    const target = map[action.target];
    if (!target) return { ok: false, message: 'Không tìm thấy thư mục.' };
    const err = await shell.openPath(target);
    return { ok: !err, message: err || target };
  }

  // WALL·E: Local apps
  if (action.type === 'open-app') {
    const spec = LOCAL_APPS[action.app];
    if (!spec) return { ok: false, message: 'Chưa hỗ trợ ứng dụng này.' };
    if (spec.uri) {
      await shell.openExternal(spec.uri);
      return { ok: true };
    }
    const child = spawn(spec.cmd, spec.args, { detached: true, stdio: 'ignore', windowsHide: false });
    child.unref();
    return { ok: true };
  }

  // WALL·E: Local PC system info & health advice
  if (action.type === 'sys-info') {
    return getLaptopHealth();
  }

  // WALL·E: Save quick local note to Desktop\WALL-E-Notes.txt
  if (action.type === 'save-note') {
    const note = String(action.text || '').trim();
    if (!note) return { ok: false, message: 'Ghi chú trống.' };
    const notePath = path.join(app.getPath('desktop'), 'WALL-E-Notes.txt');
    const stamp = new Date().toLocaleString('vi-VN');
    fs.appendFileSync(notePath, `[${stamp}] ${note}${os.EOL}`, 'utf8');
    return { ok: true, path: notePath };
  }

  // WALL·E: Read or open local notes
  if (action.type === 'read-notes') {
    const notePath = path.join(app.getPath('desktop'), 'WALL-E-Notes.txt');
    if (!fs.existsSync(notePath)) return { ok: false, message: 'Chưa có ghi chú nào trên Desktop ạ.' };
    const lines = fs.readFileSync(notePath, 'utf8').trim().split(/\r?\n/).filter(Boolean);
    const recent = lines.slice(-3).map((l) => l.replace(/^\[[^\]]+\]\s*/, ''));
    return { ok: true, count: lines.length, recent };
  }
  if (action.type === 'open-notes') {
    const notePath = path.join(app.getPath('desktop'), 'WALL-E-Notes.txt');
    if (!fs.existsSync(notePath)) fs.writeFileSync(notePath, '', 'utf8');
    await shell.openPath(notePath);
    return { ok: true };
  }

  // EVE: System Media & Volume keys
  if (action.type === 'media-key') {
    const map = {
      'play-pause': ['0xB3', 1],
      next: ['0xB0', 1],
      prev: ['0xB1', 1],
      'vol-up': ['0xAF', 5],
      'vol-down': ['0xAE', 5],
      mute: ['0xAD', 1],
    };
    const spec = map[action.key];
    if (!spec) return { ok: false };
    await sendMediaKey(spec[0], spec[1]);
    return { ok: true };
  }

  // EVE: Real-time weather
  if (action.type === 'weather') {
    const w = await fetchWeatherSummary(action.place || '');
    return w || { ok: false };
  }

  // Dual AI chat: LM Studio local (lightweight 1.5B-3B) <-> Gemini API (0 MB RAM)
  if (action.type === 'llm-chat') {
    return askDualAI(action.who || 'eve', String(action.text || ''));
  }

  return { ok: false, message: 'Hành động chưa hỗ trợ.' };
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.whenReady().then(async () => {
    loadUserConfig();
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(permission === 'media' || permission === 'audioCapture');
    });

    await startEmbeddedServer();
    createOverlayWindow();

    globalShortcut.register('CommandOrControl+Shift+Space', () => {
      ensureOverlayVisible();
      win?.focus();
      sendCommand('start-voice');
    });

    tray = new Tray(createTrayIcon());
    tray.setToolTip('WALL·E & EVE Desktop Pet (Ctrl+Shift+Space để ra lệnh giọng nói)');
    tray.on('click', () => sendCommand('wave-all'));
    rebuildTrayMenu();
    startHealthWatchdog();
  });

  app.on('will-quit', () => {
    if (healthTimer) clearInterval(healthTimer);
    globalShortcut.unregisterAll();
  });

  app.on('before-quit', () => {
    if (server) {
      server.closeAllConnections?.();
      server.close();
      server = null;
    }
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}
