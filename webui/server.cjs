// ============================================================================
// InfaHub-AHK Backend v4.2.0 (Public Open-Source Edition) (Zero-Dependency Node.js Server)
// Port: 127.0.0.1:47891 (localhost only)
// ============================================================================
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const net = require('net');
const dgram = require('dgram');
const os = require('os');
const crypto = require('crypto');
const { execFile, execFileSync, execSync, spawn } = require('child_process');

const VERSION = '4.2.0';
const PORT = 47891;
const HOST = '127.0.0.1';

const WEBUI_DIR = __dirname;
const SUITE_DIR = path.resolve(__dirname, '..');
const CONFIG_DIR = path.join(SUITE_DIR, 'config');
const PROD_JSON = path.join(CONFIG_DIR, 'productivity.json');
const MEDIA_JSON = path.join(CONFIG_DIR, 'media.json');
const FOCUS_JSON = path.join(CONFIG_DIR, 'focus.json');
const SERVICES_JSON = path.join(CONFIG_DIR, 'services.json');
const BACKUP_JSON = path.join(CONFIG_DIR, 'backup.json');
const PC_HEALTH_JSON = path.join(CONFIG_DIR, 'pc_health.json');
const DEFAULT_BACKUP_DIR = path.join(SUITE_DIR, 'backups');
const OLD_PROD_INI = path.join(CONFIG_DIR, 'Productivity.ini');
const OLD_MEDIA_INI = path.join(CONFIG_DIR, 'MediaPlaylists.ini');
const SETTINGS_JSON = path.join(CONFIG_DIR, 'settings.json');
const SOUNDS_DIR = path.join(CONFIG_DIR, 'sounds');
const UPDATER_JSON = path.join(CONFIG_DIR, 'updater.json');
const UPDATE_MANIFEST_JSON = path.join(CONFIG_DIR, '.update_manifest.json');
const GITHUB_REPO = 'Infamousmick/InfaHub-AHK';
const AUTHOR_META = {
  nickname: 'infamousmick',
  github: 'https://github.com/Infamousmick/',
  telegram: 'https://t.me/InfaScript',
  telegramName: 'InfaChannel',
  inspiredBy: 'https://github.com/EpicKeyboardGuy/AHKV2-The-One-GUI-to-rule-them-all',
  license: 'MIT'
};

function autoDetectObsidianVault() {
  const base = path.join(os.homedir(), 'Documents', 'Obsidian');
  if (!fs.existsSync(base)) return { vault: '', root: '' };
  try {
    const dirs = fs.readdirSync(base, { withFileTypes: true }).filter(d => d.isDirectory());
    for (const d of dirs) {
      const full = path.join(base, d.name);
      if (fs.existsSync(path.join(full, '.obsidian'))) return { vault: d.name, root: full };
    }
  } catch {}
  return { vault: '', root: '' };
}

const SOUND_EVENT_KEYS = ['start_focus', 'pause', 'focus_complete', 'break_complete', 'skip', 'backup', 'update'];
const SOUND_PRESET_KEYS = new Set(['default', 'bell', 'digital', 'zen', 'retro', 'custom']);
const ALLOWED_AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a']);
const AUDIO_MIME_MAP = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };

function defaultNotificationsSettings() {
  return {
    enabled: true,
    focusComplete: true,
    breakComplete: true,
    backup: true,
    updates: true,
    ahkToasts: true,
    anchorX: 'right',
    anchorY: 'bottom',
    marginX: 24,
    marginY: 24,
    hubAnchorX: 'right',
    hubAnchorY: 'bottom',
    hubMarginX: 18,
    hubMarginY: 18,
    toastDurationSec: 3,
    notifyDurationSec: 8
  };
}

function defaultSoundsSettings() {
  const events = {};
  for (const k of SOUND_EVENT_KEYS) {
    events[k] = { enabled: true, preset: 'default', customFile: '' };
  }
  return {
    enabled: true,
    volume: 0.7,
    events
  };
}

function mergeNotifAndSoundSettings(baseObj, patchObj) {
  const defN = defaultNotificationsSettings();
  const defS = defaultSoundsSettings();
  const srcN = (patchObj && patchObj.notifications && typeof patchObj.notifications === 'object') ? patchObj.notifications : {};
  const notifications = {
    enabled: srcN.enabled !== undefined ? Boolean(srcN.enabled) : defN.enabled,
    focusComplete: srcN.focusComplete !== undefined ? Boolean(srcN.focusComplete) : defN.focusComplete,
    breakComplete: srcN.breakComplete !== undefined ? Boolean(srcN.breakComplete) : defN.breakComplete,
    backup: srcN.backup !== undefined ? Boolean(srcN.backup) : defN.backup,
    updates: srcN.updates !== undefined ? Boolean(srcN.updates) : defN.updates,
    ahkToasts: srcN.ahkToasts !== undefined ? Boolean(srcN.ahkToasts) : defN.ahkToasts,
    anchorX: ['left', 'center', 'right'].includes(srcN.anchorX) ? srcN.anchorX : defN.anchorX,
    anchorY: ['top', 'bottom'].includes(srcN.anchorY) ? srcN.anchorY : defN.anchorY,
    marginX: Number.isFinite(Number(srcN.marginX)) ? Math.max(0, Math.min(400, Math.round(Number(srcN.marginX)))) : defN.marginX,
    marginY: Number.isFinite(Number(srcN.marginY)) ? Math.max(0, Math.min(500, Math.round(Number(srcN.marginY)))) : defN.marginY,
    hubAnchorX: ['left', 'center', 'right'].includes(srcN.hubAnchorX) ? srcN.hubAnchorX : defN.hubAnchorX,
    hubAnchorY: ['top', 'bottom'].includes(srcN.hubAnchorY) ? srcN.hubAnchorY : defN.hubAnchorY,
    hubMarginX: Number.isFinite(Number(srcN.hubMarginX)) ? Math.max(0, Math.min(400, Math.round(Number(srcN.hubMarginX)))) : defN.hubMarginX,
    hubMarginY: Number.isFinite(Number(srcN.hubMarginY)) ? Math.max(0, Math.min(500, Math.round(Number(srcN.hubMarginY)))) : defN.hubMarginY,
    toastDurationSec: Number.isFinite(Number(srcN.toastDurationSec)) ? Math.max(1, Math.min(15, Math.round(Number(srcN.toastDurationSec) * 2) / 2)) : defN.toastDurationSec,
    notifyDurationSec: Number.isFinite(Number(srcN.notifyDurationSec)) ? Math.max(3, Math.min(30, Math.round(Number(srcN.notifyDurationSec)))) : defN.notifyDurationSec
  };

  const srcS = (patchObj && patchObj.sounds && typeof patchObj.sounds === 'object') ? patchObj.sounds : {};
  const srcEv = (srcS.events && typeof srcS.events === 'object') ? srcS.events : {};
  const events = {};
  for (const k of SOUND_EVENT_KEYS) {
    const rawEv = (srcEv[k] && typeof srcEv[k] === 'object') ? srcEv[k] : {};
    const preset = SOUND_PRESET_KEYS.has(rawEv.preset) ? rawEv.preset : 'default';
    const customFile = sanitizeAudioFilename(rawEv.customFile || '');
    events[k] = {
      enabled: rawEv.enabled !== undefined ? Boolean(rawEv.enabled) : true,
      preset: (preset === 'custom' && !customFile) ? 'default' : preset,
      customFile
    };
  }
  const sounds = {
    enabled: srcS.enabled !== undefined ? Boolean(srcS.enabled) : defS.enabled,
    volume: typeof srcS.volume === 'number' ? Math.max(0.05, Math.min(2.0, srcS.volume)) : defS.volume,
    events
  };
  return Object.assign({}, baseObj, patchObj || {}, { notifications, sounds });
}

function sanitizeAudioFilename(name) {
  const base = path.basename(String(name || '').trim()).replace(/[^A-Za-z0-9._ -]/g, '_').trim();
  if (!base) return '';
  const ext = path.extname(base).toLowerCase();
  return ALLOWED_AUDIO_EXTS.has(ext) ? base : '';
}

function listCustomSounds() {
  if (!fs.existsSync(SOUNDS_DIR)) return [];
  try {
    return fs.readdirSync(SOUNDS_DIR)
      .filter(f => ALLOWED_AUDIO_EXTS.has(path.extname(f).toLowerCase()))
      .map(f => {
        const st = fs.statSync(path.join(SOUNDS_DIR, f));
        return { filename: f, sizeBytes: st.size, mtime: st.mtime.toISOString() };
      })
      .sort((a, b) => a.filename.localeCompare(b.filename));
  } catch { return []; }
}

function defaultAppSettings() {
  const det = autoDetectObsidianVault();
  return {
    language: 'auto',
    theme: 'dark',
    obsidianVault: det.vault,
    obsidianRoot: det.root,
    obsidianInboxSub: '00 - Inbox',
    obsidianJournalSub: path.join('05 - Journal', 'Day Notes'),
    showMediaServerCard: true,
    mediaServerName: 'Jellyfin',
    notifications: defaultNotificationsSettings(),
    sounds: defaultSoundsSettings()
  };
}

function loadAppSettings() {
  const def = defaultAppSettings();
  if (fs.existsSync(SETTINGS_JSON)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_JSON, 'utf8'));
      return mergeNotifAndSoundSettings(def, parsed);
    } catch {}
  }
  return def;
}

function saveAppSettings(cfg) {
  const existing = loadAppSettings();
  const merged = mergeNotifAndSoundSettings(existing, cfg || {});
  fs.writeFileSync(SETTINGS_JSON, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

function isNotificationAllowed(category = 'general') {
  const n = loadAppSettings().notifications || defaultNotificationsSettings();
  if (!n.enabled) return false;
  const c = String(category || 'general').toLowerCase();
  if (c === 'focuscomplete' || c === 'focus_complete') return n.focusComplete !== false;
  if (c === 'breakcomplete' || c === 'break_complete') return n.breakComplete !== false;
  if (c === 'backup') return n.backup !== false;
  if (c === 'updates' || c === 'update') return n.updates !== false;
  if (c === 'ahktoasts' || c === 'toast') return n.ahkToasts !== false;
  return true;
}

function getSoundEventConfig(eventKey) {
  const s = loadAppSettings().sounds || defaultSoundsSettings();
  const aliasMap = { resume: 'start_focus', break_start: 'skip', save: 'skip', reset: 'skip' };
  const key = SOUND_EVENT_KEYS.includes(eventKey) ? eventKey : (aliasMap[eventKey] || 'skip');
  const ev = (s.events && s.events[key]) ? s.events[key] : { enabled: true, preset: 'default', customFile: '' };
  return {
    masterEnabled: s.enabled !== false,
    volume: typeof s.volume === 'number' ? Math.max(0.05, Math.min(2.0, s.volume)) : 0.7,
    enabled: (s.enabled !== false) && (ev.enabled !== false),
    preset: ev.preset || 'default',
    customFile: ev.customFile || ''
  };
}

function resolveObsidianTarget(root, subOrAbs, fallbackSub) {
  const raw = String(subOrAbs || fallbackSub || '').trim();
  if (!raw) return root || '';
  if (path.isAbsolute(raw)) return raw;
  return root ? path.join(root, raw) : raw;
}

function getObsidianPaths() {
  const s = loadAppSettings();
  const root = String(s.obsidianRoot || '').trim();
  const inbox = resolveObsidianTarget(root, s.obsidianInboxSub, '00 - Inbox');
  const journal = resolveObsidianTarget(root, s.obsidianJournalSub, path.join('05 - Journal', 'Day Notes'));
  return { vault: s.obsidianVault || '', root, inbox, journal, inboxDir: inbox, journalDir: journal };
}

function checkCmdExists(cmd) {
  try { execSync(`where ${cmd}`, { stdio: 'ignore', windowsHide: true, timeout: 1500 }); return true; } catch { return false; }
}

function getSystemDependenciesStatus() {
  const obs = getObsidianPaths();
  return {
    ok: true,
    nodeVersion: process.version,
    adb: checkCmdExists('adb'),
    scrcpy: checkCmdExists('scrcpy'),
    rclone: checkCmdExists('rclone'),
    code: checkCmdExists('code'),
    wt: checkCmdExists('wt'),
    tailscale: fs.existsSync('C:\\Program Files\\Tailscale\\tailscale.exe') || checkCmdExists('tailscale'),
    personalAhk: fs.existsSync(path.join(SUITE_DIR, 'private', 'Personal.ahk')),
    obsidianConfigured: Boolean(obs.root && fs.existsSync(obs.root)),
    obsidianRoot: obs.root
  };
}

if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true });

// --- Reliable Event Bus (SSE + Pending Queue) ---
const sseClients = new Set();
let eventSeq = 0;
let lastEvent = null;
const ahkRuntimeState = { running: true, suspended: false, lastSeenAt: Date.now() };

function broadcastAhkStatus() {
  const running = ahkRuntimeState.running && (Date.now() - ahkRuntimeState.lastSeenAt) < 14000;
  const payload = { type: 'ahk_status', running, suspended: Boolean(ahkRuntimeState.suspended) };
  const chunk = `data: ${JSON.stringify(payload)}\n\n`;
  for (const cli of sseClients) {
    try { cli.write(chunk); } catch { sseClients.delete(cli); }
  }
}

function dispatchHubEvent(payload) {
  eventSeq++;
  const evt = { ...payload, seq: eventSeq, ts: Date.now() };
  lastEvent = evt;
  const data = `data: ${JSON.stringify(evt)}\n\n`;
  for (const res of sseClients) {
    try { res.write(data); } catch { sseClients.delete(res); }
  }
  return evt;
}

function srvIsIt() {
  try {
    const lang = String(loadAppSettings().language || 'auto').toLowerCase();
    if (lang === 'it') return true;
    if (lang === 'en') return false;
    return String(Intl.DateTimeFormat().resolvedOptions().locale || '').toLowerCase().startsWith('it');
  } catch { return false; }
}
function srvL(it, en) { return srvIsIt() ? it : en; }

function ensureDir(dirPath) {
  if (dirPath && !fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}

function uid() { return crypto.randomBytes(6).toString('hex'); }

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addRecurrenceDate(isoDate, recurrence) {
  const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? new Date(`${isoDate}T12:00:00`) : new Date();
  if (recurrence === 'daily') base.setDate(base.getDate() + 1);
  else if (recurrence === 'weekly') base.setDate(base.getDate() + 7);
  else if (recurrence === 'monthly') base.setMonth(base.getMonth() + 1);
  else return '';
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
}

function fetchUrlText(urlStr, headers = {}, timeoutMs = 4500) {
  return new Promise((resolve) => {
    let u;
    try { u = new URL(urlStr); } catch { return resolve({ ok: false, status: 0, text: '' }); }
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(u, {
      method: 'GET',
      headers: Object.assign({ 'User-Agent': 'AHK-Command-Hub/3.2', 'Accept': 'application/json' }, headers),
      timeout: timeoutMs
    }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; if (body.length > 2e6) req.destroy(); });
      res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, text: body }));
    });
    req.on('timeout', () => { try { req.destroy(); } catch {} resolve({ ok: false, status: 0, text: '' }); });
    req.on('error', () => resolve({ ok: false, status: 0, text: '' }));
    req.end();
  });
}

function parseSimpleIni(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const raw = fs.readFileSync(filePath);
  const text = (raw.length >= 2 && raw[0] === 0xff && raw[1] === 0xfe) ? raw.toString('utf16le') : raw.toString('utf8');
  const out = {};
  let sec = '';
  for (const lineRaw of text.split(/\r?\n/)) {
    const line = lineRaw.trim();
    if (!line || line.startsWith(';') || line.startsWith('#')) continue;
    const m = line.match(/^\[(.+)\]$/);
    if (m) { sec = m[1].trim(); out[sec] = out[sec] || {}; continue; }
    const eq = line.indexOf('=');
    if (eq > 0 && sec) out[sec][line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return out;
}

// ============================================================================
// PRODUCTIVITY STORAGE
// ============================================================================
function defaultProdData() {
  return {
    lists: [
      { id: 'dev', name: 'Dev & Progetti', icon: '💻', color: '#7c8cff' },
      { id: 'studio', name: 'Studio', icon: '📚', color: '#c084fc' },
      { id: 'personale', name: 'Personale', icon: '🏠', color: '#34d399' },
      { id: 'generale', name: 'Generale', icon: '⚡', color: '#fbbf24' }
    ],
    tasks: [],
    watchlist: []
  };
}

function loadProdData() {
  if (fs.existsSync(PROD_JSON)) {
    try {
      const data = JSON.parse(fs.readFileSync(PROD_JSON, 'utf8'));
      if (!Array.isArray(data.lists) || data.lists.length === 0) data.lists = defaultProdData().lists;
      if (!Array.isArray(data.tasks)) data.tasks = [];
      if (!Array.isArray(data.watchlist)) data.watchlist = [];
      return data;
    } catch {}
  }
  const data = defaultProdData();
  if (fs.existsSync(OLD_PROD_INI)) {
    try {
      const ini = parseSimpleIni(OLD_PROD_INI);
      const listNameToId = new Map(data.lists.map(l => [l.name.toLowerCase(), l.id]));
      const priMap = { Alta: 'high', Media: 'medium', Bassa: 'low' };
      const tCount = parseInt((ini.Meta && ini.Meta.TodoCount) || '0', 10);
      for (let i = 1; i <= tCount; i++) {
        const s = ini[`Todo_${i}`];
        if (!s || !s.Text) continue;
        const listId = listNameToId.get((s.List || 'Generale').toLowerCase()) || 'generale';
        data.tasks.push({
          id: uid(), listId, title: s.Text, notes: '', status: s.Done === '1' ? 'done' : 'todo',
          priority: priMap[s.Priority] || 'medium', dueDate: '', recurrence: 'none',
          tags: s.Tag ? [s.Tag] : [], url: '', subtasks: [], order: i,
          createdAt: s.Added || todayISO(), completedAt: s.Done === '1' ? todayISO() : null
        });
      }
      const wCount = parseInt((ini.Meta && ini.Meta.WatchCount) || '0', 10);
      for (let i = 1; i <= wCount; i++) {
        const s = ini[`Watch_${i}`];
        if (!s || !s.Title) continue;
        data.watchlist.push({
          id: uid(), title: s.Title, url: s.Url || '', category: s.Category || 'Studio',
          priority: priMap[s.Priority] || 'medium', dueDate: '', notes: '',
          done: s.Done === '1', createdAt: s.Added || todayISO()
        });
      }
    } catch {}
  }
  saveProdData(data);
  return data;
}

function saveProdData(data) { fs.writeFileSync(PROD_JSON, JSON.stringify(data, null, 2), 'utf8'); }

// ============================================================================
// FOCUS TIMER & TRACKER ENGINE v3.7 (Authoritative Wall-Clock + Auto-Break + SSE)
// ============================================================================
function nowHHMMServer() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function defaultFocusData() {
  return {
    dailyGoalMin: 120,
    shortBreakMin: 5,
    longBreakMin: 15,
    cyclesBeforeLongBreak: 4,
    autoStartBreak: true,
    autoStartNextFocus: false,
    soundEnabled: true,
    soundVolume: 0.7,
    cycleCount: 0,
    cycleDate: todayISO(),
    activeTimer: null,
    sessions: []
  };
}

function loadFocusData() {
  const def = defaultFocusData();
  if (fs.existsSync(FOCUS_JSON)) {
    try {
      const raw = JSON.parse(fs.readFileSync(FOCUS_JSON, 'utf8'));
      return {
        dailyGoalMin: Math.max(15, Math.min(720, Number(raw.dailyGoalMin) || def.dailyGoalMin)),
        shortBreakMin: Math.max(1, Math.min(60, Number(raw.shortBreakMin) || def.shortBreakMin)),
        longBreakMin: Math.max(1, Math.min(90, Number(raw.longBreakMin) || def.longBreakMin)),
        cyclesBeforeLongBreak: Math.max(2, Math.min(10, Number(raw.cyclesBeforeLongBreak) || def.cyclesBeforeLongBreak)),
        autoStartBreak: raw.autoStartBreak !== undefined ? Boolean(raw.autoStartBreak) : def.autoStartBreak,
        autoStartNextFocus: raw.autoStartNextFocus !== undefined ? Boolean(raw.autoStartNextFocus) : def.autoStartNextFocus,
        soundEnabled: raw.soundEnabled !== undefined ? Boolean(raw.soundEnabled) : def.soundEnabled,
        soundVolume: typeof raw.soundVolume === 'number' ? Math.max(0.05, Math.min(2.0, raw.soundVolume)) : def.soundVolume,
        cycleCount: (() => {
          const td = todayISO();
          const sessArr = Array.isArray(raw.sessions) ? raw.sessions : [];
          if (raw.cycleDate === td) return Math.max(0, Number(raw.cycleCount) || 0);
          return sessArr.filter(s => s.date === td && s.phase !== 'break' && s.status === 'completed').length;
        })(),
        cycleDate: todayISO(),
        activeTimer: raw.activeTimer && typeof raw.activeTimer === 'object' ? raw.activeTimer : null,
        sessions: Array.isArray(raw.sessions) ? raw.sessions : []
      };
    } catch {}
  }
  fs.writeFileSync(FOCUS_JSON, JSON.stringify(def, null, 2), 'utf8');
  return def;
}

function saveFocusData(data) {
  fs.writeFileSync(FOCUS_JSON, JSON.stringify(data, null, 2), 'utf8');
}

function getPresetToneSequence(kind, preset) {
  if (preset === 'bell') {
    return [
      { f: 880.00, t: 0.00, d: 0.50, w: 'sine', g: 0.75 },
      { f: 1760.00, t: 0.00, d: 0.30, w: 'triangle', g: 0.28 },
      { f: 1318.51, t: 0.14, d: 0.58, w: 'sine', g: 0.70 }
    ];
  }
  if (preset === 'digital') {
    return [
      { f: 1046.50, t: 0.00, d: 0.11, w: 'triangle', g: 0.72 },
      { f: 1567.98, t: 0.09, d: 0.20, w: 'sine', g: 0.78 }
    ];
  }
  if (preset === 'zen') {
    return [
      { f: 293.66, t: 0.00, d: 0.85, w: 'sine', g: 0.78 },
      { f: 440.00, t: 0.03, d: 0.75, w: 'sine', g: 0.44 },
      { f: 587.33, t: 0.08, d: 0.65, w: 'triangle', g: 0.26 }
    ];
  }
  if (preset === 'retro') {
    return [
      { f: 523.25, t: 0.00, d: 0.08, w: 'square', g: 0.42 },
      { f: 659.25, t: 0.08, d: 0.08, w: 'square', g: 0.42 },
      { f: 783.99, t: 0.16, d: 0.08, w: 'square', g: 0.42 },
      { f: 1046.50, t: 0.24, d: 0.22, w: 'square', g: 0.48 }
    ];
  }
  switch (kind) {
    case 'start_focus':
      return [
        { f: 523.25, t: 0.00, d: 0.22, w: 'triangle', g: 0.68 },
        { f: 783.99, t: 0.11, d: 0.34, w: 'sine', g: 0.74 }
      ];
    case 'pause':
      return [
        { f: 659.25, t: 0.00, d: 0.16, w: 'sine', g: 0.62 },
        { f: 523.25, t: 0.10, d: 0.26, w: 'sine', g: 0.58 }
      ];
    case 'focus_complete':
      return [
        { f: 523.25, t: 0.00, d: 0.28, w: 'triangle', g: 0.72 },
        { f: 659.25, t: 0.12, d: 0.30, w: 'triangle', g: 0.72 },
        { f: 783.99, t: 0.24, d: 0.34, w: 'sine', g: 0.76 },
        { f: 1046.50, t: 0.36, d: 0.60, w: 'sine', g: 0.80 },
        { f: 392.00, t: 0.64, d: 0.58, w: 'sine', g: 0.44 },
        { f: 493.88, t: 0.72, d: 0.58, w: 'sine', g: 0.44 }
      ];
    case 'break_complete':
      return [
        { f: 880.00, t: 0.00, d: 0.20, w: 'triangle', g: 0.72 },
        { f: 1174.66, t: 0.14, d: 0.24, w: 'sine', g: 0.74 },
        { f: 880.00, t: 0.32, d: 0.20, w: 'triangle', g: 0.68 },
        { f: 1318.51, t: 0.46, d: 0.48, w: 'sine', g: 0.78 }
      ];
    case 'update':
      return [
        { f: 659.25, t: 0.00, d: 0.16, w: 'triangle', g: 0.68 },
        { f: 987.77, t: 0.10, d: 0.22, w: 'sine', g: 0.72 },
        { f: 1318.51, t: 0.22, d: 0.34, w: 'sine', g: 0.76 }
      ];
    case 'backup':
    case 'save':
      return [
        { f: 783.99, t: 0.00, d: 0.16, w: 'sine', g: 0.70 },
        { f: 1046.50, t: 0.10, d: 0.34, w: 'sine', g: 0.78 }
      ];
    default:
      return [
        { f: 587.33, t: 0.00, d: 0.11, w: 'triangle', g: 0.62 },
        { f: 987.77, t: 0.08, d: 0.18, w: 'sine', g: 0.66 }
      ];
  }
}

function buildPresetWavBuffer(kind, preset, volume = 0.7) {
  const sampleRate = 44100;
  const tones = getPresetToneSequence(kind, preset);
  const totalDur = Math.max(0.25, ...tones.map(x => x.t + x.d)) + 0.04;
  const numSamples = Math.ceil(totalDur * sampleRate);
  const mix = new Float32Array(numSamples);
  const volScale = Math.max(0.05, Math.min(2.0, Number(volume) || 0.7));

  for (const tn of tones) {
    const startIdx = Math.floor(tn.t * sampleRate);
    const len = Math.floor(tn.d * sampleRate);
    const attack = Math.max(1, Math.floor(0.015 * sampleRate));
    for (let i = 0; i < len && (startIdx + i) < numSamples; i++) {
      const env = i < attack ? (i / attack) : Math.pow(Math.max(0.0001, 1 - (i - attack) / Math.max(1, len - attack)), 1.65);
      const phase = (2 * Math.PI * tn.f * i) / sampleRate;
      let val = 0;
      if (tn.w === 'square') val = Math.sin(phase) >= 0 ? 1 : -1;
      else if (tn.w === 'triangle') val = (2 / Math.PI) * Math.asin(Math.sin(phase));
      else val = Math.sin(phase);
      mix[startIdx + i] += val * tn.g * env * volScale;
    }
  }

  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  // Soft-limiting mastering curve so 100%-200% boost is loud, rich, and clean without harsh clipping
  const norm = Math.tanh(1.45);
  for (let i = 0; i < numSamples; i++) {
    const shaped = Math.tanh(mix[i] * 1.45) / norm;
    const clamped = Math.max(-0.98, Math.min(0.98, shaped));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return buf;
}

function playFallbackSystemBeep(kind, forcePlay = false, overrideCfg = null) {
  const baseCfg = getSoundEventConfig(kind);
  const cfg = overrideCfg ? Object.assign({}, baseCfg, overrideCfg) : baseCfg;
  if (!forcePlay && !cfg.enabled) return;

  // 1. Custom uploaded audio file in config/sounds/
  if (cfg.preset === 'custom' && cfg.customFile) {
    const audioPath = path.join(SOUNDS_DIR, sanitizeAudioFilename(cfg.customFile));
    if (audioPath && fs.existsSync(audioPath)) {
      const safePath = audioPath.replace(/'/g, "''");
      const ext = path.extname(audioPath).toLowerCase();
      const wpfVol = Math.max(0.05, Math.min(1.0, Number(cfg.volume) || 0.7)).toFixed(2);
      const ps = ext === '.wav' && (Number(cfg.volume) || 0.7) >= 0.95
        ? `(New-Object System.Media.SoundPlayer '${safePath}').PlaySync()`
        : `Add-Type -AssemblyName presentationCore; $p = New-Object System.Windows.Media.MediaPlayer; $p.Volume = ${wpfVol}; $p.Open([Uri]'${safePath}'); $sw = [Diagnostics.Stopwatch]::StartNew(); while (-not $p.NaturalDuration.HasTimeSpan -and $sw.ElapsedMilliseconds -lt 1500) { Start-Sleep -Milliseconds 35 }; $p.Play(); $dur = if ($p.NaturalDuration.HasTimeSpan) { [Math]::Min(6000, [int]$p.NaturalDuration.TimeSpan.TotalMilliseconds + 180) } else { 3200 }; Start-Sleep -Milliseconds $dur; $p.Close()`;
      try {
        const c = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true });
        c.unref();
        return;
      } catch {}
    }
  }

  // 2. Built-in presets -> synthesize crisp, loud 44.1kHz PCM WAV and play via System.Media.SoundPlayer!
  try {
    const volTag = Math.round((Number(cfg.volume) || 0.7) * 100);
    const wavName = `infahub_snd_${String(kind).replace(/[^a-z0-9_]/gi, '')}_${String(cfg.preset || 'default')}_${volTag}.wav`;
    const wavPath = path.join(os.tmpdir(), wavName);
    if (!fs.existsSync(wavPath)) {
      fs.writeFileSync(wavPath, buildPresetWavBuffer(kind, cfg.preset || 'default', cfg.volume));
    }
    const safeWav = wavPath.replace(/'/g, "''");
    const c = spawn('powershell.exe', ['-NoProfile', '-Command', `(New-Object System.Media.SoundPlayer '${safeWav}').PlaySync()`], { detached: true, stdio: 'ignore', windowsHide: true });
    c.unref();
  } catch {}
}

function computeActiveElapsedSec(t, nowMs = Date.now()) {
  if (!t) return 0;
  const base = Math.max(0, Number(t.accumulatedSec) || 0);
  if (t.running && t.segmentStartedAt) {
    return base + Math.max(0, Math.floor((nowMs - t.segmentStartedAt) / 1000));
  }
  return base;
}

function buildFocusPayload(data) {
  return { ...data, serverNow: Date.now() };
}

function broadcastFocusEvent(sound, toastMsg, data) {
  const payload = { type: 'focus_update', sound: sound || '', toast: toastMsg || '', data: buildFocusPayload(data) };
  if (sseClients.size > 0) {
    const chunk = `data: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try { res.write(chunk); } catch { sseClients.delete(res); }
    }
  } else if (sound === 'focus_complete' || sound === 'break_complete') {
    playFallbackSystemBeep(sound);
    const cat = sound === 'focus_complete' ? 'focusComplete' : 'breakComplete';
    if (isNotificationAllowed(cat)) {
      const nTitle = sound === 'focus_complete'
        ? srvL('🎉 Focus completato!', '🎉 Focus completed!')
        : srvL('🔔 Riposo terminato!', '🔔 Break finished!');
      sendAhkBridgeCommand({ action: 'notify', title: nTitle, body: toastMsg || '', app: 'focus', category: cat });
    }
  }
}

function logFocusSessionRecord(data, timerObj, durSec, statusLabel = 'completed') {
  const cleanDur = Math.max(10, Math.round(Number(durSec) || 0));
  const sess = {
    id: uid(),
    date: todayISO(),
    startTime: timerObj.startedAtHHMM || nowHHMMServer(),
    endTime: nowHHMMServer(),
    durationSec: cleanDur,
    mode: timerObj.engine === 'stopwatch' ? srvL('Cronometro', 'Stopwatch') : (timerObj.modeName || 'Pomodoro'),
    phase: timerObj.phase || 'focus',
    status: statusLabel,
    category: timerObj.category || 'Dev',
    taskId: timerObj.taskId || '',
    taskTitle: timerObj.taskTitle || '',
    note: timerObj.note || ''
  };
  data.sessions.unshift(sess);
  return sess;
}

function startBreakAfterFocus(data, prevTimer, autoRun) {
  const cyclesGoal = Math.max(2, Number(data.cyclesBeforeLongBreak) || 4);
  const isLongBreak = data.cycleCount > 0 && (data.cycleCount % cyclesGoal === 0);
  const breakMin = isLongBreak ? (data.longBreakMin || 15) : (data.shortBreakMin || 5);
  const breakSec = breakMin * 60;
  const nowMs = Date.now();

  data.activeTimer = {
    engine: 'countdown',
    phase: 'break',
    modeName: isLongBreak ? srvL(`Pausa Lunga (${breakMin}m)`, `Long Break (${breakMin}m)`) : srvL(`Pausa Breve (${breakMin}m)`, `Short Break (${breakMin}m)`),
    focusPresetSec: prevTimer.focusPresetSec || prevTimer.targetSec || 1500,
    focusPresetName: prevTimer.focusPresetName || prevTimer.modeName || 'Pomodoro',
    targetSec: breakSec,
    running: Boolean(autoRun),
    accumulatedSec: 0,
    segmentStartedAt: autoRun ? nowMs : 0,
    startedAtHHMM: autoRun ? nowHHMMServer() : '',
    category: prevTimer.category || 'Dev',
    taskId: prevTimer.taskId || '',
    taskTitle: prevTimer.taskTitle || '',
    note: prevTimer.note || ''
  };
  return { isLongBreak, breakMin };
}

function evaluateFocusTimer(data) {
  const t = data.activeTimer;
  if (!t || !t.running || t.engine !== 'countdown') return { changed: false };

  const nowMs = Date.now();
  const elapsed = computeActiveElapsedSec(t, nowMs);
  if (elapsed < (t.targetSec || 60)) return { changed: false };

  if (t.phase === 'focus') {
    // 1. Registra subito la sessione Focus completata!
    const sess = logFocusSessionRecord(data, t, t.targetSec, 'completed');
    data.cycleDate = todayISO();
    data.cycleCount = (data.cycleCount || 0) + 1;
    try { if (loadAppSettings().obsidianFocusAutoExport) exportFocusToObsidian(); } catch {}

    // 2. Avvia automaticamente il timer di riposo (Pausa Breve o Pausa Lunga ogni 4 cicli)
    const { isLongBreak, breakMin } = startBreakAfterFocus(data, t, data.autoStartBreak);
    saveFocusData(data);

    const focusMin = Math.max(1, Math.round(sess.durationSec / 60));
    const breakLbl = isLongBreak ? srvL(`Pausa Lunga (${breakMin}m)`, `Long Break (${breakMin}m)`) : srvL(`Riposo (${breakMin}m)`, `Break (${breakMin}m)`);
    const toastMsg = srvL(`🎉 Focus completato (+${focusMin}m salvati)! ${data.autoStartBreak ? `Avviato ${breakLbl}` : `Pronto per ${breakLbl}`}`, `🎉 Focus completed (+${focusMin}m saved)! ${data.autoStartBreak ? `Started ${breakLbl}` : `Ready for ${breakLbl}`}`);
    return { changed: true, sound: 'focus_complete', toast: toastMsg, session: sess };
  }

  // Fine fase di riposo -> torna pronto per il prossimo Focus
  const nextFocusSec = t.focusPresetSec || 1500;
  const nextFocusName = t.focusPresetName || 'Pomodoro';
  const autoNext = Boolean(data.autoStartNextFocus);
  data.activeTimer = {
    engine: 'countdown',
    phase: 'focus',
    modeName: nextFocusName,
    focusPresetSec: nextFocusSec,
    focusPresetName: nextFocusName,
    targetSec: nextFocusSec,
    running: autoNext,
    accumulatedSec: 0,
    segmentStartedAt: autoNext ? nowMs : 0,
    startedAtHHMM: autoNext ? nowHHMMServer() : '',
    category: t.category || 'Dev',
    taskId: t.taskId || '',
    taskTitle: t.taskTitle || '',
    note: ''
  };
  saveFocusData(data);
  const toastMsg = autoNext
    ? srvL(`🔔 Riposo terminato! Nuovo ${nextFocusName} avviato`, `🔔 Break ended! Next ${nextFocusName} started`)
    : srvL(`🔔 Riposo terminato! Pronto per il prossimo ${nextFocusName}`, `🔔 Break ended! Ready for next ${nextFocusName}`);
  return { changed: true, sound: 'break_complete', toast: toastMsg };
}

// Watchdog leggero 1s lato server: esegue lavoro SOLO se un timer Focus/Riposo è in esecuzione!
let focusMemState = loadFocusData();
function getFocusState() {
  const td = todayISO();
  if (focusMemState.cycleDate !== td) {
    focusMemState.cycleDate = td;
    focusMemState.cycleCount = (focusMemState.sessions || []).filter(s => s.date === td && s.phase !== 'break' && s.status === 'completed').length;
    saveFocusData(focusMemState);
  }
  const res = evaluateFocusTimer(focusMemState);
  if (res.changed) {
    broadcastFocusEvent(res.sound, res.toast, focusMemState);
  }
  return focusMemState;
}

setInterval(() => {
  if (!focusMemState.activeTimer || !focusMemState.activeTimer.running) return;
  const res = evaluateFocusTimer(focusMemState);
  if (res.changed) {
    broadcastFocusEvent(res.sound, res.toast, focusMemState);
  }
}, 1000);

function exportFocusToObsidian(mode = '') {
  const focus = getFocusState();
  const appCfg = loadAppSettings();
  const _obs = getObsidianPaths();
  if (!_obs.root) return { ok: false, error: srvL('Vault Obsidian non configurato (controlla Produttività → Obsidian)', 'Obsidian vault not configured (check Productivity → Obsidian)') };

  const targetMode = mode || appCfg.obsidianFocusTarget || 'journal';
  const fmt = appCfg.obsidianFocusFormat || 'bullet';
  const heading = (appCfg.obsidianFocusHeading || '## ⏱️ Focus Log').trim();
  const incNotes = appCfg.obsidianFocusIncludeNotes !== false;
  const today = todayISO();
  const todaySessions = focus.sessions.filter(s => s.date === today);

  function formatRows(list, includeDate) {
    if (list.length === 0) return `- No focus sessions logged yet.\n`;
    if (fmt === 'table') {
      let tbl = includeDate
        ? `| Date | Time | Duration | Category | Details |\n|---|---|---|---|---|\n`
        : `| Time | Duration | Category | Details |\n|---|---|---|---|\n`;
      for (const s of list) {
        const mins = Math.max(1, Math.round((s.durationSec || 0) / 60));
        const det = incNotes ? [s.taskTitle, s.note].filter(Boolean).join(' — ').replace(/\|/g, '/') : '';
        tbl += includeDate
          ? `| ${s.date} | ${s.startTime || ''}–${s.endTime || ''} | ${mins}m | ${s.category || 'Focus'} | ${det} |\n`
          : `| ${s.startTime || ''}–${s.endTime || ''} | ${mins}m | ${s.category || 'Focus'} | ${det} |\n`;
      }
      return tbl;
    }
    const prefix = fmt === 'checklist' ? '- [x] ' : '- ';
    return list.map(s => {
      const mins = Math.max(1, Math.round((s.durationSec || 0) / 60));
      const det = incNotes ? `${s.taskTitle ? ` — **${s.taskTitle}**` : ''}${s.note ? ` *(${s.note})*` : ''}` : '';
      return includeDate
        ? `${prefix}**${s.date}** (${s.startTime || ''}–${s.endTime || ''}) • **${mins}m** \`${s.category || 'Focus'}\`${det}\n`
        : `${prefix}⏱️ **[${s.startTime || ''}–${s.endTime || ''}]** ${mins}m [${s.category || 'Focus'}]${det}\n`;
    }).join('');
  }

  if (targetMode === 'journal') {
    if (!fs.existsSync(_obs.journal)) fs.mkdirSync(_obs.journal, { recursive: true });
    const jFile = path.join(_obs.journal, `${today}.md`);
    if (!fs.existsSync(jFile)) fs.writeFileSync(jFile, `# ${today}\n\n`, 'utf8');
    const totalMin = Math.round(todaySessions.reduce((a, s) => a + (s.durationSec || 0), 0) / 60);
    const block = `\n${heading} (${today} — ${totalMin} min)\n` + formatRows(todaySessions, false);
    fs.appendFileSync(jFile, block, 'utf8');
    return { ok: true, file: jFile };
  }

  const customName = (appCfg.obsidianFocusFile || 'Focus_Tracker_Log.md').trim();
  const outFile = targetMode === 'dedicated'
    ? (path.isAbsolute(customName) ? customName : path.join(_obs.root, customName))
    : path.join(_obs.inbox, path.basename(customName));
  ensureDir(path.dirname(outFile));
  const totalMinAll = Math.round(focus.sessions.reduce((a, s) => a + (s.durationSec || 0), 0) / 60);
  const md = `${heading}\n_Updated ${new Date().toLocaleString()} — Total: ${totalMinAll} min (${focus.sessions.length} sessions)_\n\n`
    + formatRows(focus.sessions.slice(0, 120), true);
  fs.writeFileSync(outFile, md, 'utf8');
  return { ok: true, file: outFile };
}

// ============================================================================
// MEDIA & JELLYFIN DUAL-ADDRESS STORAGE
// ============================================================================
function defaultStreamingPlatforms() {
  return [
    { id: 'plat_spotify',     name: 'Spotify',       kind: 'audio', url: 'https://open.spotify.com/',    icon: '🟢', mode: 'app',        enabled: true,  builtin: true },
    { id: 'plat_ytmusic',     name: 'YouTube Music', kind: 'audio', url: 'https://music.youtube.com/',   icon: '🎵', mode: 'app-window', enabled: true,  builtin: true },
    { id: 'plat_applemusic',  name: 'Apple Music',   kind: 'audio', url: 'https://music.apple.com/',     icon: '🍎', mode: 'app-window', enabled: false, builtin: true },
    { id: 'plat_soundcloud',  name: 'SoundCloud',    kind: 'audio', url: 'https://soundcloud.com/',      icon: '☁️', mode: 'browser',    enabled: false, builtin: true },
    { id: 'plat_deezer',      name: 'Deezer',        kind: 'audio', url: 'https://www.deezer.com/',      icon: '🎶', mode: 'browser',    enabled: false, builtin: true },
    { id: 'plat_youtube',     name: 'YouTube',       kind: 'video', url: 'https://www.youtube.com/',     icon: '▶️', mode: 'browser',    enabled: true,  builtin: true },
    { id: 'plat_twitch',      name: 'Twitch',        kind: 'video', url: 'https://www.twitch.tv/',       icon: '🟣', mode: 'browser',    enabled: true,  builtin: true },
    { id: 'plat_netflix',     name: 'Netflix',       kind: 'video', url: 'https://www.netflix.com/',     icon: '🎬', mode: 'app-window', enabled: true,  builtin: true },
    { id: 'plat_prime',       name: 'Prime Video',   kind: 'video', url: 'https://www.primevideo.com/',  icon: '📺', mode: 'app-window', enabled: true,  builtin: true },
    { id: 'plat_disney',      name: 'Disney+',       kind: 'video', url: 'https://www.disneyplus.com/',  icon: '✨', mode: 'app-window', enabled: false, builtin: true },
    { id: 'plat_crunchyroll', name: 'Crunchyroll',   kind: 'video', url: 'https://www.crunchyroll.com/', icon: '🧡', mode: 'browser',    enabled: false, builtin: true },
    { id: 'plat_plex',        name: 'Plex Web',      kind: 'video', url: 'https://app.plex.tv/',         icon: '🟧', mode: 'app-window', enabled: false, builtin: true },
    { id: 'plat_feishin',     name: 'Feishin',       kind: 'audio', url: '',                             desktopPath: '', icon: '🎧', mode: 'desktop-app', enabled: false, builtin: true }
  ];
}

function defaultMediaData() {
  return {
    jellyfin: {
      serverName: 'Jellyfin',
      lanUrl: '',
      tailscaleUrl: '',
      apiKey: '',
      musicLibraryUrl: '',
      playlistsLibraryUrl: '',
      mode: 'auto',
      openMode: 'app-window',
      desktopAppName: '',
      desktopAppPath: ''
    },
    streamingPlatforms: defaultStreamingPlatforms(),
    playlists: [
      { id: uid(), platform: 'Spotify', mediaType: 'audio', name: 'Coding Focus (Example)', category: 'Coding', mode: 'app', url: 'https://open.spotify.com/', icon: '🎧', favorite: true, plays: 0, notes: 'Replace with your own Spotify, YouTube, or Jellyfin playlist URL' }
    ]
  };
}

function loadMediaData() {
  if (fs.existsSync(MEDIA_JSON)) {
    try {
      const data = JSON.parse(fs.readFileSync(MEDIA_JSON, 'utf8'));
      const def = defaultMediaData();
      data.jellyfin = Object.assign(def.jellyfin, data.jellyfin || {});
      if (!Array.isArray(data.playlists)) data.playlists = [];
      if (!Array.isArray(data.streamingPlatforms) || data.streamingPlatforms.length === 0) {
        data.streamingPlatforms = defaultStreamingPlatforms();
      } else {
        const existingIds = new Set(data.streamingPlatforms.map(p => p.id));
        for (const bp of defaultStreamingPlatforms()) {
          if (!existingIds.has(bp.id)) data.streamingPlatforms.push(bp);
        }
      }
      return data;
    } catch {}
  }
  const data = defaultMediaData();
  saveMediaData(data);
  return data;
}

function saveMediaData(data) { fs.writeFileSync(MEDIA_JSON, JSON.stringify(data, null, 2), 'utf8'); }

function checkTcpReachable(urlStr, timeoutMs = 450) {
  return new Promise((resolve) => {
    if (!urlStr || !/^https?:\/\//i.test(urlStr.trim())) return resolve({ online: false, ms: null });
    let u;
    try { u = new URL(urlStr.trim()); } catch { return resolve({ online: false, ms: null }); }
    const port = u.port ? parseInt(u.port, 10) : (u.protocol === 'https:' ? 443 : 80);
    const start = Date.now();
    const sock = new net.Socket();
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      try { sock.destroy(); } catch {}
      resolve({ online: ok, ms: ok ? (Date.now() - start) : null });
    };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
    try { sock.connect(port, u.hostname); } catch { finish(false); }
  });
}

async function getJellyfinStatus(jf) {
  const [lanRes, tsRes] = await Promise.all([checkTcpReachable(jf.lanUrl, 400), checkTcpReachable(jf.tailscaleUrl, 650)]);
  let activeMode = 'offline';
  let activeUrl = '';
  if (jf.mode === 'lan') { activeMode = lanRes.online ? 'lan' : 'lan_forced'; activeUrl = jf.lanUrl; }
  else if (jf.mode === 'tailscale') { activeMode = tsRes.online ? 'tailscale' : 'tailscale_forced'; activeUrl = jf.tailscaleUrl; }
  else if (lanRes.online) { activeMode = 'lan'; activeUrl = jf.lanUrl; }
  else if (tsRes.online) { activeMode = 'tailscale'; activeUrl = jf.tailscaleUrl; }
  else { activeMode = 'offline'; activeUrl = jf.lanUrl || jf.tailscaleUrl || ''; }

  return {
    lanUrl: jf.lanUrl, tailscaleUrl: jf.tailscaleUrl, hasApiKey: Boolean(jf.apiKey && jf.apiKey.trim()),
    musicLibraryUrl: jf.musicLibraryUrl || '', playlistsLibraryUrl: jf.playlistsLibraryUrl || '',
    mode: jf.mode, openMode: jf.openMode || 'app-window',
    lanOnline: lanRes.online, lanMs: lanRes.ms, tailscaleOnline: tsRes.online, tailscaleMs: tsRes.ms,
    activeMode, activeUrl: activeUrl.replace(/\/+$/, '')
  };
}

function normalizeJellyfinStoredUrl(rawUrl) {
  const u = (rawUrl || '').trim();
  if (!u) return '/web/index.html';
  if (u.startsWith('/')) return u;
  try { const p = new URL(u); return `${p.pathname || '/web/index.html'}${p.search || ''}${p.hash || ''}`; } catch { return u; }
}

function rewriteJellyfinUrl(rawUrl, activeBaseUrl) {
  const base = (activeBaseUrl || '').trim().replace(/\/+$/, '');
  const u = (rawUrl || '').trim();
  if (!base) return u;
  if (!u || u === '/') return `${base}/web/index.html`;
  if (u.startsWith('/')) return `${base}${u}`;
  try { const p = new URL(u); return `${base}${p.pathname || '/web/index.html'}${p.search || ''}${p.hash || ''}`; } catch { return `${base}/${u.replace(/^\/+/, '')}`; }
}

function extractTopParentId(libUrl) { const m = String(libUrl || '').match(/topParentId=([A-Za-z0-9]+)/i); return m ? m[1] : ''; }
function extractJellyfinItemId(rawUrl) { const m = String(rawUrl || '').match(/[?&]id=([A-Za-z0-9]+)/i); return m ? m[1] : ''; }

function jfHeaders(apiKey) {
  return {
    'X-Emby-Token': apiKey,
    'Authorization': `MediaBrowser Client="AHK-Command-Hub", Device="Windows", DeviceId="ahk-hub-pc", Version="3.2", Token="${apiKey}"`
  };
}

async function resolvePlaylistMeta(rawUrl, fallbackTitle = '') {
  const u = (rawUrl || '').trim();
  let platform = 'Altro', mode = 'browser', icon = '🎵', name = (fallbackTitle || '').trim(), storedUrl = u;

  if (/spotify\.com|spotify:/i.test(u)) {
    platform = 'Spotify'; mode = 'app'; icon = '🎧';
    name = name.replace(/\s*[-–|]\s*(playlist by .*|Spotify.*|Web Player.*)$/i, '').trim();
    if (!name && /^https?:\/\//i.test(u)) {
      const r = await fetchUrlText(`https://open.spotify.com/oembed?url=${encodeURIComponent(u)}`);
      if (r.ok) { try { const j = JSON.parse(r.text); if (j.title) name = String(j.title).trim(); } catch {} }
    }
  } else if (/youtube\.com|youtu\.be|music\.youtube\.com/i.test(u)) {
    platform = 'YouTube'; mode = 'app-window'; icon = '📺';
    name = name.replace(/^\(\d+\)\s*/, '').replace(/\s*[-–]\s*(YouTube Music|YouTube)$/i, '').trim();
    if (!name && /^https?:\/\//i.test(u)) {
      const r = await fetchUrlText(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u)}`);
      if (r.ok) { try { const j = JSON.parse(r.text); if (j.title) name = String(j.title).trim(); } catch {} }
    }
  } else if (/:8096|jellyfin|\/web\/#\/(details|music|playlists)/i.test(u) || u.startsWith('/web/')) {
    platform = 'Jellyfin'; mode = 'app-window'; icon = '🎬';
    storedUrl = normalizeJellyfinStoredUrl(u);
    name = name.replace(/\s*[-–|]\s*(Jellyfin|Plex|Emby)$/i, '').trim();
    if (/^(Jellyfin|Plex|Emby)$/i.test(name)) name = '';
    const itemId = extractJellyfinItemId(storedUrl);
    if (itemId) {
      const data = loadMediaData();
      const apiKey = (data.jellyfin.apiKey || '').trim();
      if (apiKey) {
        const jfStatus = await getJellyfinStatus(data.jellyfin);
        if (jfStatus.activeUrl) {
          const hdrs = jfHeaders(apiKey);
          const usersRes = await fetchUrlText(`${jfStatus.activeUrl}/Users`, hdrs, 3000);
          let userId = '';
          if (usersRes.ok) { try { const users = JSON.parse(usersRes.text); if (Array.isArray(users) && users[0]?.Id) userId = users[0].Id; } catch {} }
          const itemUrl = userId ? `${jfStatus.activeUrl}/Users/${userId}/Items/${itemId}` : `${jfStatus.activeUrl}/Items?Ids=${itemId}`;
          const itRes = await fetchUrlText(itemUrl, hdrs, 3000);
          if (itRes.ok) { try { const j = JSON.parse(itRes.text); const obj = j.Name ? j : (Array.isArray(j.Items) ? j.Items[0] : null); if (obj?.Name) name = String(obj.Name).trim(); } catch {} }
        }
      }

    }

  }   else if (/twitch\.tv/i.test(u)) { platform = 'Twitch'; mode = 'browser'; icon = '🟣'; }
  else if (/netflix\.com/i.test(u)) { platform = 'Netflix'; mode = 'app-window'; icon = '🎬'; }
  else if (/primevideo\.com/i.test(u)) { platform = 'Prime Video'; mode = 'app-window'; icon = '📺'; }
  else if (/disneyplus\.com/i.test(u)) { platform = 'Disney+'; mode = 'app-window'; icon = '✨'; }
  else if (/crunchyroll\.com/i.test(u)) { platform = 'Crunchyroll'; mode = 'browser'; icon = '🧡'; }
  else if (/music\.apple\.com/i.test(u)) { platform = 'Apple Music'; mode = 'app-window'; icon = '🍎'; }
  else if (/soundcloud\.com/i.test(u)) { platform = 'SoundCloud'; mode = 'browser'; icon = '☁️'; }
  else if (/deezer\.com/i.test(u)) { platform = 'Deezer'; mode = 'browser'; icon = '🎶'; }
  else if (/plex\.tv|:32400/i.test(u)) { platform = 'Plex'; mode = 'app-window'; icon = '🟧'; }
  if (/music\.youtube\.com/i.test(u)) { platform = 'YouTube Music'; icon = '🎵'; }
  const mediaType = ['YouTube', 'Twitch', 'Netflix', 'Prime Video', 'Disney+', 'Crunchyroll', 'Plex'].includes(platform) ? 'video' : 'audio';
  return { ok: true, platform, mediaType, mode, icon, name, url: storedUrl };
}

async function syncJellyfinPlaylists() {
  const data = loadMediaData();
  const apiKey = (data.jellyfin.apiKey || '').trim();
  if (!apiKey) return { ok: false, error: srvL('Inserisci prima la tua API Key Jellyfin in ⚙️ Config.', 'Enter your Jellyfin API Key in ⚙️ Config first.') };
  const jfStatus = await getJellyfinStatus(data.jellyfin);
  if (!jfStatus.activeUrl || jfStatus.activeMode === 'offline') return { ok: false, error: srvL('Server Jellyfin non raggiungibile né su LAN né su VPN.', 'Jellyfin server unreachable on both LAN and VPN.') };

  const hdrs = jfHeaders(apiKey);
  const base = jfStatus.activeUrl;
  const [sysRes, usersRes] = await Promise.all([fetchUrlText(`${base}/System/Info`, hdrs, 4000), fetchUrlText(`${base}/Users`, hdrs, 4500)]);

  let serverId = '';
  if (sysRes.ok) { try { serverId = JSON.parse(sysRes.text).Id || ''; } catch {} }
  if (!usersRes.ok) return { ok: false, error: srvL(`Autenticazione Jellyfin fallita (HTTP ${usersRes.status}). Verifica la API Key.`, `Jellyfin authentication failed (HTTP ${usersRes.status}). Check your API Key.`) };

  let users = [];
  try { users = JSON.parse(usersRes.text); } catch {}
  if (!Array.isArray(users) || users.length === 0) return { ok: false, error: srvL('Nessun utente trovato sul server Jellyfin.', 'No users found on Jellyfin server.') };

  const playlistsParentId = extractTopParentId(data.jellyfin.playlistsLibraryUrl);
  const foundMap = new Map();

  for (const u of users) {
    if (!u || !u.Id) continue;
    const queries = [
      `${base}/Users/${u.Id}/Items?IncludeItemTypes=Playlist&Recursive=true&Fields=Overview,ChildCount`,
      `${base}/Items?userId=${u.Id}&IncludeItemTypes=Playlist&Recursive=true&Fields=Overview,ChildCount`
    ];
    if (playlistsParentId) queries.unshift(`${base}/Users/${u.Id}/Items?ParentId=${playlistsParentId}&Recursive=true&Fields=Overview,ChildCount`);

    for (const qUrl of queries) {
      const r = await fetchUrlText(qUrl, hdrs, 5000);
      if (!r.ok) continue;
      try {
        const j = JSON.parse(r.text);
        for (const it of (Array.isArray(j.Items) ? j.Items : [])) {
          if (!it || !it.Id || !it.Name) continue;
          if (it.Type && it.Type !== 'Playlist') continue;
          if (!foundMap.has(it.Id)) foundMap.set(it.Id, it);
        }
      } catch {}
    }
  }

  const remoteItems = Array.from(foundMap.values());
  if (remoteItems.length === 0) return { ok: false, error: srvL(`Connesso a Jellyfin (${users.length} utenti), ma 0 playlist trovate.`, `Connected to Jellyfin (${users.length} users), but 0 playlists found.`) };

  let added = 0, updated = 0;
  for (const it of remoteItems) {
    const relUrl = serverId ? `/web/#/details?id=${it.Id}&serverId=${serverId}` : `/web/#/details?id=${it.Id}`;
    const countNote = typeof it.ChildCount === 'number' && it.ChildCount > 0 ? `${it.ChildCount} tracce` : '';
    const autoNote = [countNote, it.Overview ? String(it.Overview).slice(0, 90) : ''].filter(Boolean).join(' • ') || 'Playlist Jellyfin';

    const existing = data.playlists.find(p => p.platform === 'Jellyfin' && p.url.toLowerCase().includes(it.Id.toLowerCase()));
    if (existing) {
      existing.name = it.Name; existing.url = relUrl;
      if (!existing.notes || existing.notes.includes('tracce') || existing.notes.includes('Jellyfin')) existing.notes = autoNote;
      updated++;
    } else {
      data.playlists.push({ id: uid(), platform: 'Jellyfin', name: it.Name, category: 'Music', mode: 'app-window', url: relUrl, icon: '🎵', favorite: false, plays: 0, notes: autoNote });
      added++;
    }
  }
  saveMediaData(data);
  return { ok: true, added, updated, totalRemote: remoteItems.length, playlists: data.playlists };
}

function findChromiumExe() {
  for (const p of [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ]) { if (fs.existsSync(p)) return p; }
  return '';
}

function spotifyUrlToUri(urlStr) {
  if (/^spotify:/i.test(urlStr)) return urlStr;
  const m = urlStr.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|track|artist|show|episode)\/([A-Za-z0-9]+)/i);
  return m ? `spotify:${m[1].toLowerCase()}:${m[2]}` : '';
}

function openExternalTarget(target, mode = 'browser', extraFlags = []) {
  if (!target) return false;
  if (mode === 'app-window') {
    const chrome = findChromiumExe();
    if (chrome) { const c = spawn(chrome, [...extraFlags, `--app=${target}`], { detached: true, stdio: 'ignore' }); c.unref(); return true; }
  }
  const c = spawn('cmd.exe', ['/c', 'start', '', target], { detached: true, stdio: 'ignore', windowsHide: true });
  c.unref();
  return true;
}



const PS_SMART_OPEN = path.join(CONFIG_DIR, 'smart_open.ps1');
const mediaLastLaunched = new Map(); // platformKey -> { url, title }

function ensureSmartOpenScript() {
  const script = `param(
  [string]$Mode="browser",
  [string]$Platform="",
  [string]$TargetUrl="",
  [string]$Hint="",
  [string]$PrevHint=""
)
$ErrorActionPreference="SilentlyContinue"
Add-Type -AssemblyName UIAutomationClient | Out-Null
Add-Type -AssemblyName UIAutomationTypes | Out-Null
Add-Type -AssemblyName System.Windows.Forms | Out-Null

$w32 = @"
using System;
using System.Runtime.InteropServices;
public static class InfaSmartOpenW32 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT lpPoint);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);
  public static void ClickAt(int x, int y) {
    POINT prev;
    bool hadPrev = GetCursorPos(out prev);
    SetCursorPos(x, y);
    System.Threading.Thread.Sleep(30);
    mouse_event(0x0002, 0, 0, 0, UIntPtr.Zero);
    System.Threading.Thread.Sleep(30);
    mouse_event(0x0004, 0, 0, 0, UIntPtr.Zero);
    System.Threading.Thread.Sleep(35);
    if (hadPrev) SetCursorPos(prev.X, prev.Y);
  }
}
"@
Add-Type -TypeDefinition $w32 -Language CSharp | Out-Null
try { [InfaSmartOpenW32]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null } catch { try { [InfaSmartOpenW32]::SetProcessDPIAware() | Out-Null } catch {} }

function Norm-Url([string]$u) {
  $s = ([string]$u).Trim().ToLowerInvariant()
  $s = $s -replace '^https?://', ''
  $s = $s -replace '^www\.', ''
  $s = $s -replace 'open\.spotify\.com/intl-[a-z-]+/', 'open.spotify.com/'
  $s = $s -replace '[?&]si=[^&]+', ''
  $s = $s -replace '/+$', ''
  return $s
}

function Match-PlatformTitle([string]$title, [string]$plat, [string]$hint, [string]$prevHint) {
  if ([string]::IsNullOrWhiteSpace($title)) { return $false }
  if ($title -imatch 'InfaHub-AHK|AHK Command Hub') { return $false }
  if ($plat -eq 'YouTube Music') { return ($title -imatch 'YouTube Music') }
  if ($plat -eq 'YouTube') { return (($title -imatch 'YouTube') -and ($title -inotmatch 'YouTube Music')) }
  if ($plat -eq 'Spotify') { return ($title -imatch 'Spotify') }
  if ($plat -eq 'Jellyfin') {
    if ($title -imatch 'Jellyfin|Plex|Emby|Feishin') { return $true }
    if ($hint -ne '' -and $title.IndexOf($hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { return $true }
    if ($prevHint -ne '' -and $title.IndexOf($prevHint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { return $true }
    return $false
  }
  if ($plat -ne '' -and $title.IndexOf($plat, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { return $true }
  if ($hint -ne '' -and $title.IndexOf($hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { return $true }
  if ($prevHint -ne '' -and $title.IndexOf($prevHint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { return $true }
  return $false
}

function Focus-Hwnd([IntPtr]$h) {
  if ($h -ne [IntPtr]::Zero) {
    [InfaSmartOpenW32]::ShowWindowAsync($h, 9) | Out-Null
    [InfaSmartOpenW32]::SetForegroundWindow($h) | Out-Null
  }
}

$root = [System.Windows.Automation.AutomationElement]::RootElement
$wins = $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)

if ($Mode -eq 'app-window') {
  $matchedHwnd = [IntPtr]::Zero
  $matchedTitle = ''
  foreach ($w in $wins) {
    try {
      $proc = (Get-Process -Id $w.Current.ProcessId -ErrorAction SilentlyContinue).ProcessName
      if ($proc -inotmatch '^(chrome|msedge|brave|vivaldi|opera)$') { continue }
      $t = [string]$w.Current.Name
      if ($t -imatch ' - (Google Chrome|Microsoft.? Edge|Brave|Vivaldi|Opera)$') { continue }
      if (Match-PlatformTitle $t $Platform $Hint $PrevHint) {
        $matchedHwnd = [IntPtr]$w.Current.NativeWindowHandle
        $matchedTitle = $t
        break
      }
    } catch {}
  }
  if ($matchedHwnd -ne [IntPtr]::Zero) {
    $sameHint = ($Hint -ne '' -and $matchedTitle.IndexOf($Hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)
    $samePrev = ($Hint -ne '' -and $PrevHint -ne '' -and $Hint.Equals($PrevHint, [System.StringComparison]::OrdinalIgnoreCase))
    if ($sameHint -or $samePrev) {
      Focus-Hwnd $matchedHwnd
      Write-Output 'REUSED_SAME'
      exit 0
    }
    # Close old single-purpose --app window cleanly so only 1 window exists for this platform
    [InfaSmartOpenW32]::PostMessage($matchedHwnd, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
    Start-Sleep -Milliseconds 180
    Write-Output 'REPLACED_APP'
    exit 0
  }
  Write-Output 'NOT_FOUND'
  exit 0
}

# Normal browser mode: find existing tab for this platform across open browser windows and reuse it!
$tabCond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::TabItem)
$editCond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)

foreach ($w in $wins) {
  try {
    $proc = (Get-Process -Id $w.Current.ProcessId -ErrorAction SilentlyContinue).ProcessName
    if ($proc -inotmatch '^(chrome|msedge|brave|firefox|vivaldi|opera)$') { continue }
    $wt = [string]$w.Current.Name
    if ($wt -imatch 'InfaHub-AHK|AHK Command Hub') { continue }
    # Skip --app windows (no tab strip)
    if ($proc -inotmatch 'firefox' -and $wt -inotmatch ' - (Google Chrome|Microsoft.? Edge|Brave|Vivaldi|Opera)$') { continue }

    $tabs = $w.FindAll([System.Windows.Automation.TreeScope]::Descendants, $tabCond)
    $hitTab = $null
    foreach ($tb in $tabs) {
      $tn = [string]$tb.Current.Name
      if (Match-PlatformTitle $tn $Platform $Hint $PrevHint) {
        $hitTab = $tb
        if ($Hint -ne '' -and $tn.IndexOf($Hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { break }
      }
    }
    if ($null -ne $hitTab) {
      $h = [IntPtr]$w.Current.NativeWindowHandle
      Focus-Hwnd $h
      Start-Sleep -Milliseconds 120

      $selected = $false
      try {
        $sp = $null
        if ($hitTab.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$sp)) {
          $sp.Select()
          $selected = $true
        }
      } catch {}
      if (-not $selected) {
        try {
          $r = $hitTab.Current.BoundingRectangle
          if ($null -ne $r -and -not [double]::IsInfinity($r.Left) -and $r.Width -gt 2) {
            [InfaSmartOpenW32]::ClickAt([int][Math]::Round($r.Left + $r.Width / 2.0), [int][Math]::Round($r.Top + $r.Height / 2.0))
            $selected = $true
          }
        } catch {}
      }
      Start-Sleep -Milliseconds 140

      # Check current address bar URL to avoid unnecessary reload if already on this exact URL
      $addrBar = $null
      $curUrl = ''
      try {
        $edits = $w.FindAll([System.Windows.Automation.TreeScope]::Descendants, $editCond)
        foreach ($ed in $edits) {
          $en = [string]$ed.Current.Name
          if ($en -imatch 'Address|Indirizzo|barra degli indirizzi|Search or enter|Cerca o inserisci') {
            $addrBar = $ed
            $vp = $null
            if ($ed.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$vp)) {
              $curUrl = [string]$vp.Current.Value
            }
            break
          }
        }
      } catch {}

      $normCur = Norm-Url $curUrl
      $normTgt = Norm-Url $TargetUrl
      if ($normCur -ne '' -and $normTgt -ne '' -and $normCur -eq $normTgt) {
        Write-Output 'REUSED_SAME'
        exit 0
      }

      # Navigate THIS SAME tab to the new URL cleanly!
      $navDone = $false
      if ($null -ne $addrBar) {
        try {
          $vp = $null
          if ($addrBar.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$vp) -and -not $vp.Current.IsReadOnly) {
            $addrBar.SetFocus()
            Start-Sleep -Milliseconds 50
            $vp.SetValue($TargetUrl)
            Start-Sleep -Milliseconds 60
            [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
            $navDone = $true
          }
        } catch {}
      }
      if (-not $navDone) {
        $savedClip = $null
        try { if ([System.Windows.Forms.Clipboard]::ContainsText()) { $savedClip = [System.Windows.Forms.Clipboard]::GetText() } } catch {}
        try { [System.Windows.Forms.Clipboard]::SetText($TargetUrl) } catch {}
        [System.Windows.Forms.SendKeys]::SendWait('^l')
        Start-Sleep -Milliseconds 100
        [System.Windows.Forms.SendKeys]::SendWait('^v')
        Start-Sleep -Milliseconds 80
        [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
        Start-Sleep -Milliseconds 140
        if ($null -ne $savedClip) { try { [System.Windows.Forms.Clipboard]::SetText($savedClip) } catch {} }
      }
      Write-Output 'REUSED_NAVIGATED'
      exit 0
    }
  } catch {}
}
Write-Output 'NOT_FOUND'
exit 0`;
  fs.writeFileSync(PS_SMART_OPEN, script, 'utf8');
  return PS_SMART_OPEN;
}

function openOrReuseMediaUrl(target, mode = 'browser', platform = '', hint = '', extraFlags = []) {
  return new Promise((resolve) => {
    const platKey = String(platform || '').trim();
    if (!platKey || !/^https?:\/\//i.test(String(target || '').trim())) {
      openExternalTarget(target, mode, extraFlags);
      return resolve({ status: 'OPENED_NEW' });
    }
    const prev = mediaLastLaunched.get(platKey) || {};
    const prevHint = prev.title || '';
    const sameTrackedUrl = prev.url && prev.url === target;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', ensureSmartOpenScript(),
       '-Mode', mode === 'app-window' ? 'app-window' : 'browser',
       '-Platform', platKey,
       '-TargetUrl', target,
       '-Hint', String(hint || '').slice(0, 60),
       '-PrevHint', sameTrackedUrl ? String(hint || prevHint).slice(0, 60) : String(prevHint).slice(0, 60)],
      { timeout: 5500, windowsHide: true },
      (err, stdout) => {
        const res = String(stdout || '').trim().split(/\r?\n/).pop() || 'NOT_FOUND';
        mediaLastLaunched.set(platKey, { url: target, title: hint || platKey });
        if (res === 'REUSED_SAME' || res === 'REUSED_NAVIGATED') {
          return resolve({ status: res });
        }
        openExternalTarget(target, mode, extraFlags);
        return resolve({ status: res === 'REPLACED_APP' ? 'REPLACED_APP' : 'OPENED_NEW' });
      }
    );
  });
}

const KNOWN_DESKTOP_MEDIA_APPS = [
  { id: 'feishin',  name: 'Feishin',     icon: '🎧', kind: 'audio', candidates: [
    () => path.join(process.env.LOCALAPPDATA || '', 'Programs', 'feishin', 'Feishin.exe'),
    () => path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Feishin', 'Feishin.exe'),
    () => path.join(process.env.LOCALAPPDATA || '', 'Feishin', 'Feishin.exe'),
    () => path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Feishin', 'Feishin.exe')
  ]},
  { id: 'spotify',  name: 'Spotify',     icon: '🟢', kind: 'audio', candidates: [
    () => path.join(process.env.APPDATA || '', 'Spotify', 'Spotify.exe'),
    () => path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WindowsApps', 'Spotify.exe')
  ]},
  { id: 'plexamp',  name: 'Plexamp',     icon: '🟧', kind: 'audio', candidates: [
    () => path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Plexamp', 'Plexamp.exe'),
    () => path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Plexamp', 'Plexamp.exe')
  ]},
  { id: 'vlc',      name: 'VLC',         icon: '🟠', kind: 'video', candidates: [
    () => path.join(process.env.ProgramFiles || 'C:\\Program Files', 'VideoLAN', 'VLC', 'vlc.exe'),
    () => path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'VideoLAN', 'VLC', 'vlc.exe')
  ]},
  { id: 'musicbee', name: 'MusicBee',    icon: '🐝', kind: 'audio', candidates: [
    () => path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'MusicBee', 'MusicBee.exe'),
    () => path.join(process.env.ProgramFiles || 'C:\\Program Files', 'MusicBee', 'MusicBee.exe')
  ]},
  { id: 'foobar',   name: 'foobar2000',  icon: '👽', kind: 'audio', candidates: [
    () => path.join(process.env.ProgramFiles || 'C:\\Program Files', 'foobar2000', 'foobar2000.exe'),
    () => path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'foobar2000', 'foobar2000.exe')
  ]},
  { id: 'cider',    name: 'Cider',       icon: '🍎', kind: 'audio', candidates: [
    () => path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Cider', 'Cider.exe')
  ]},
  { id: 'aimp',     name: 'AIMP',        icon: '🎵', kind: 'audio', candidates: [
    () => path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'AIMP', 'AIMP.exe'),
    () => path.join(process.env.ProgramFiles || 'C:\\Program Files', 'AIMP', 'AIMP.exe')
  ]},
  { id: 'tidal',    name: 'TIDAL',       icon: '🌊', kind: 'audio', candidates: [
    () => path.join(process.env.LOCALAPPDATA || '', 'TIDAL', 'TIDAL.exe')
  ]}
];

function detectInstalledMediaApps() {
  const found = [];
  for (const app of KNOWN_DESKTOP_MEDIA_APPS) {
    let exePath = '';
    for (const fn of app.candidates) {
      try {
        const p = fn();
        if (p && fs.existsSync(p)) { exePath = p; break; }
      } catch {}
    }
    if (exePath) {
      found.push({ id: app.id, name: app.name, icon: app.icon, kind: app.kind, path: exePath });
    }
  }
  return found;
}

function findKnownDesktopAppExe(appName) {
  const low = String(appName || '').trim().toLowerCase();
  if (!low) return '';
  for (const app of KNOWN_DESKTOP_MEDIA_APPS) {
    if (app.id === low || app.name.toLowerCase() === low || low.includes(app.id)) {
      for (const fn of app.candidates) {
        try { const p = fn(); if (p && fs.existsSync(p)) return p; } catch {}
      }
    }
  }
  return '';
}

function focusWindowByProcName(procName) {
  const safe = String(procName || '').replace(/[^A-Za-z0-9._ -]/g, '').trim();
  if (!safe) return;
  const ps = `$p = Get-Process -Name '${safe}' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1; if ($p) { Add-Type -Name W32F -Namespace U -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);'; [U.W32F]::ShowWindowAsync($p.MainWindowHandle, 9) | Out-Null; [U.W32F]::SetForegroundWindow($p.MainWindowHandle) | Out-Null }`;
  try {
    const c = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true });
    c.unref();
  } catch {}
}

function launchDesktopApp(targetPath, fallbackUrl = '', appName = '') {
  let tgt = String(targetPath || '').trim().replace(/^"(.*)"$/, '$1');
  if (!tgt && appName) tgt = findKnownDesktopAppExe(appName);

  if (tgt) {
    // Protocol URI (e.g. spotify:, plexamp:, feishin:)
    if (/^[a-z][a-z0-9+.-]*:/i.test(tgt) && !path.isAbsolute(tgt)) {
      openExternalTarget(tgt, 'browser');
      return { ok: true, launched: tgt, procName: String(appName || '').trim() };
    }
    if (fs.existsSync(tgt)) {
      const ext = path.extname(tgt).toLowerCase();
      const procBase = path.basename(tgt, ext);
      if (ext === '.exe') {
        try {
          const isElectronLike = /^(feishin|cider|plexamp|tidal|spotify)$/i.test(procBase);
          const launchArgs = isElectronLike ? ['--force-renderer-accessibility'] : [];
          const c = spawn(tgt, launchArgs, { cwd: path.dirname(tgt), detached: true, stdio: 'ignore' });
          c.unref();
          setTimeout(() => focusWindowByProcName(procBase), 450);
          return { ok: true, launched: tgt, procName: procBase };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      }
      openExternalTarget(tgt, 'browser');
      return { ok: true, launched: tgt, procName: procBase };
    }
  }

  if (fallbackUrl && /^https?:\/\//i.test(fallbackUrl.trim())) {
    openExternalTarget(fallbackUrl.trim(), 'app-window');
    return { ok: true, launched: fallbackUrl.trim(), usedFallback: true };
  }
  return { ok: false, error: srvL('App desktop non trovata: imposta il percorso .exe in 🎛️ Piattaforme o ⚙️ Config.', 'Desktop app not found: set its .exe path in 🎛️ Platforms or ⚙️ Config.') };
}

function browseWindowsExeDialog() {
  return new Promise((resolve) => {
    const ps = `Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.OpenFileDialog; $d.Filter = 'Applications (*.exe;*.lnk)|*.exe;*.lnk|All Files (*.*)|*.*'; $d.Title = 'Select Desktop Media App (.exe)'; $d.InitialDirectory = $env:LOCALAPPDATA; if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }`;
    execFile('powershell.exe', ['-NoProfile', '-STA', '-Command', ps], { timeout: 60000, windowsHide: true }, (err, stdout) => {
      const p = String(stdout || '').trim().split(/\r?\n/)[0] || '';
      resolve({ ok: true, path: p });
    });
  });
}

function launchSpotifyDesktop() {
  const spExe = path.join(process.env.APPDATA || '', 'Spotify', 'Spotify.exe');
  if (fs.existsSync(spExe)) { const c = spawn(spExe, [], { detached: true, stdio: 'ignore' }); c.unref(); return true; }
  return openExternalTarget('spotify:', 'browser');
}

const PS_AUTO_PLAY = path.join(CONFIG_DIR, 'auto_play.ps1');
function ensureAutoPlayScript() {
  const script = `param([string]$Platform="SpotifyWeb",[string]$Action="play",[string]$Hint="",[string]$NavState="new")
$ErrorActionPreference="SilentlyContinue"
Add-Type -AssemblyName UIAutomationClient | Out-Null
Add-Type -AssemblyName UIAutomationTypes | Out-Null
$w32Code = @"
using System;
using System.Runtime.InteropServices;
public static class InfaAutoPlayWin32 {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT lpPoint);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);
  public static void ClickAt(int x, int y) {
    POINT prev;
    bool hadPrev = GetCursorPos(out prev);
    SetCursorPos(x, y);
    System.Threading.Thread.Sleep(40);
    mouse_event(0x0002, 0, 0, 0, UIntPtr.Zero);
    System.Threading.Thread.Sleep(40);
    mouse_event(0x0004, 0, 0, 0, UIntPtr.Zero);
    System.Threading.Thread.Sleep(45);
    if (hadPrev) SetCursorPos(prev.X, prev.Y);
  }
}
"@
Add-Type -TypeDefinition $w32Code -Language CSharp | Out-Null
try { [InfaAutoPlayWin32]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null } catch { try { [InfaAutoPlayWin32]::SetProcessDPIAware() | Out-Null } catch {} }

function Focus-UiaWindow($win) {
  try {
    $h = [IntPtr]$win.Current.NativeWindowHandle
    if ($h -ne [IntPtr]::Zero) {
      [InfaAutoPlayWin32]::ShowWindowAsync($h, 9) | Out-Null
      [InfaAutoPlayWin32]::SetForegroundWindow($h) | Out-Null
    }
  } catch {}
}

function Get-ElLabel($el) {
  $n = ""
  $h = ""
  try { $n = [string]$el.Current.Name } catch {}
  try { $h = [string]$el.Current.HelpText } catch {}
  $n = $n.Trim(); $h = $h.Trim()
  if ($n -ne "" -and $h -ne "" -and -not $n.Equals($h, [System.StringComparison]::OrdinalIgnoreCase)) { return "$n $h" }
  if ($n -ne "") { return $n }
  return $h
}

function Get-ValidRect($el) {
  try {
    $r = $el.Current.BoundingRectangle
    if ($null -ne $r -and -not [double]::IsInfinity($r.Left) -and -not [double]::IsNaN($r.Left) -and $r.Width -gt 2 -and $r.Height -gt 2) {
      return $r
    }
  } catch {}
  return $null
}

function Click-UiaElem($el, $win, [bool]$preferMouse = $true) {
  if ($null -eq $el) { return $false }
  try {
    if ($el.Current.IsOffscreen) {
      $sp = $null
      if ($el.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern, [ref]$sp)) {
        $sp.ScrollIntoView()
        Start-Sleep -Milliseconds 160
      }
    }
  } catch {}

  if (-not $preferMouse) {
    try {
      $pat = $null
      if ($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pat)) {
        $pat.Invoke()
        return $true
      }
    } catch {}
  }

  $r = Get-ValidRect $el
  if ($null -eq $r) {
    $cur = $el
    $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
    for ($up = 0; $up -lt 3 -and $null -ne $cur -and $null -eq $r; $up++) {
      try { $cur = $walker.GetParent($cur); $r = Get-ValidRect $cur } catch { break }
    }
  }
  if ($null -ne $r) {
    Focus-UiaWindow $win
    Start-Sleep -Milliseconds 90
    $cx = [int][Math]::Round($r.Left + ($r.Width / 2.0))
    $cy = [int][Math]::Round($r.Top + ($r.Height / 2.0))
    [InfaAutoPlayWin32]::ClickAt($cx, $cy)
    return $true
  }
  try {
    $pat = $null
    if ($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pat)) { $pat.Invoke(); return $true }
    if ($el.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$pat)) { $pat.Toggle(); return $true }
  } catch {}
  return $false
}

function Get-SpotifyShuffleState($el) {
  $lbl = Get-ElLabel $el
  if ($lbl -imatch "Smart Shuffle") {
    if ($lbl -imatch "^(Disable|Disattiva|Turn off|Spegni)") { return "smart" }
    # "Enable Smart Shuffle" on Spotify means NORMAL Shuffle is ALREADY ON!
    if ($lbl -imatch "^(Enable|Attiva|Turn on|Accendi)") { return "on" }
  }
  if ($lbl -imatch "^(Disable|Disattiva|Turn off|Spegni)\b") { return "on" }
  if ($lbl -imatch "^(Enable|Attiva|Turn on|Accendi)\b") { return "off" }
  try {
    $pat = $null
    if ($el.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$pat)) {
      if ($pat.Current.ToggleState -eq [System.Windows.Automation.ToggleState]::On) { return "on" }
      return "off"
    }
  } catch {}
  return "off"
}

function Get-ToggleIsOn($el) {
  $st = Get-SpotifyShuffleState $el
  return ($st -eq "on" -or $st -eq "smart")
}

function Find-TargetWindow([string]$plat, [string]$hint) {
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $fallback = $null
  foreach ($w in $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)) {
    try {
      $proc = (Get-Process -Id $w.Current.ProcessId -ErrorAction SilentlyContinue).ProcessName
      $name = [string]$w.Current.Name
      if ([string]::IsNullOrWhiteSpace($name) -or ($name -imatch "InfaHub-AHK|AHK Command Hub")) { continue }
      $hasHint = ($hint -ne "" -and $name.IndexOf($hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)

      if ($plat -eq "SpotifyApp" -and $proc -ieq "Spotify") { return $w }
      if ($plat -eq "Spotify" -and $proc -ieq "Spotify") { return $w }
      if ($plat.StartsWith("Desktop:")) {
        $wantP = $plat.Substring(8)
        if ($proc -ieq $wantP) { return $w }
        if ($name.IndexOf($wantP, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { $fallback = $w }
      }
      if ($proc -imatch "^(chrome|msedge|brave|firefox|opera|vivaldi)$") {
        if ($plat -eq "SpotifyWeb" -or $plat -eq "Spotify") {
          if ($name -imatch "Spotify") {
            if ($hasHint) { return $w }
            $fallback = $w
          }
        } elseif ($plat -eq "Jellyfin") {
          if ($hasHint) { return $w }
          if ($name -imatch "Jellyfin|Plex|Emby|Feishin") { $fallback = $w }
        } elseif ($plat -eq "YouTube Music") {
          if ($name -imatch "YouTube Music") { return $w }
        } elseif ($plat -eq "YouTube") {
          if ($hasHint -and ($name -imatch "YouTube")) { return $w }
          if (($name -imatch "YouTube") -and ($name -inotmatch "YouTube Music")) { $fallback = $w }
        } elseif ($hasHint -or ($name.IndexOf($plat, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)) {
          $fallback = $w
        }
      }
    } catch {}
  }
  return $fallback
}

function Is-ShuffleLabel([string]$lbl) {
  if ([string]::IsNullOrWhiteSpace($lbl)) { return $false }
  if ($lbl -imatch "next|previous|precedente|successiv|queue|coda|connect|radio|smart mix") { return $false }
  return ($lbl -imatch "(^|\b)(shuffle|casuale|mescola|riproduzione casuale|ordine casuale|play shuffled|riproduci casualmente|riproduci in ordine casuale|random)(\b|$)")
}

function Is-PlayLabel([string]$lbl) {
  if ([string]::IsNullOrWhiteSpace($lbl)) { return $false }
  if ($lbl -imatch "shuffle|casuale|mescola|next|previous|precedente|successiv|queue|coda|connect|miniplayer|add to|aggiungi a|create playlist|crea playlist|after|dopo") { return $false }
  return ($lbl -imatch "^(Play|Play all|Play now|Riproduci|Riproduci tutto|Riproduci ora)(\s|$)")
}

function Is-PauseLabel([string]$lbl) {
  if ([string]::IsNullOrWhiteSpace($lbl)) { return $false }
  if ($lbl -imatch "next|previous|precedente|successiv|queue|coda|connect") { return $false }
  return ($lbl -imatch "^(Pause|Pausa|Metti in pausa)(\s|$)")
}

function Find-SpotifyActionBar($win, $actCond, [string]$hint) {
  $wr = Get-ValidRect $win
  $barTopY  = if ($null -ne $wr) { $wr.Bottom - 115 } else { 99999 }
  $minMainY = if ($null -ne $wr) { $wr.Top + 72 } else { 0 }
  $minMainX = if ($null -ne $wr) { $wr.Left + [Math]::Min(290.0, $wr.Width * 0.22) } else { 0 }

  $playCands = @()
  $shufCands = @()
  $barShuffle = $null

  $els = $win.FindAll([System.Windows.Automation.TreeScope]::Descendants, $actCond)
  foreach ($b in $els) {
    try { if ($b.Current.IsOffscreen) { continue } } catch {}
    $lbl = Get-ElLabel $b
    if ([string]::IsNullOrWhiteSpace($lbl)) { continue }
    $r = Get-ValidRect $b
    if ($null -eq $r) { continue }
    $cx = $r.Left + ($r.Width / 2.0)
    $cy = $r.Top + ($r.Height / 2.0)

    if ($cy -ge $barTopY) {
      if ((Is-ShuffleLabel $lbl) -and $null -eq $barShuffle) { $barShuffle = $b }
      continue
    }
    if ($cy -le $minMainY -or $cx -le $minMainX) { continue }

    if (Is-PlayLabel $lbl) {
      $score = ($r.Width * $r.Height)
      if ($r.Width -ge 42 -and $r.Height -ge 42) { $score += 100000 }
      if ($hint -ne "" -and $lbl.IndexOf($hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { $score += 50000 }
      if ($lbl -imatch "^(Play|Riproduci)$") { $score += 15000 }
      $playCands += [pscustomobject]@{ El=$b; Rect=$r; Cy=$cy; Cx=$cx; Score=$score; IsPause=$false; Lbl=$lbl }
    } elseif (Is-PauseLabel $lbl) {
      if ($r.Width -ge 40 -and $r.Height -ge 40) {
        $score = ($r.Width * $r.Height) + 90000
        if ($hint -ne "" -and $lbl.IndexOf($hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { $score += 50000 }
        $playCands += [pscustomobject]@{ El=$b; Rect=$r; Cy=$cy; Cx=$cx; Score=$score; IsPause=$true; Lbl=$lbl }
      }
    } elseif (Is-ShuffleLabel $lbl) {
      $shufCands += [pscustomobject]@{ El=$b; Rect=$r; Cy=$cy; Cx=$cx; Lbl=$lbl }
    }
  }

  $bestPlay = $null
  if ($playCands.Count -gt 0) {
    $bestPlay = ($playCands | Sort-Object -Property Score -Descending | Select-Object -First 1)
  }
  $bestShuf = $null
  if ($null -ne $bestPlay -and $shufCands.Count -gt 0) {
    # Prefer the Shuffle button on the exact same action-bar row right next to the Big Green Play button!
    $sameRow = @($shufCands | Where-Object { [Math]::Abs($_.Cy - $bestPlay.Cy) -le 55 })
    if ($sameRow.Count -gt 0) {
      $bestShuf = ($sameRow | Sort-Object -Property { [Math]::Abs($_.Cx - $bestPlay.Cx) } | Select-Object -First 1).El
    } else {
      $bestShuf = $shufCands[0].El
    }
  } elseif ($shufCands.Count -gt 0) {
    $bestShuf = $shufCands[0].El
  }
  if ($null -eq $bestShuf) { $bestShuf = $barShuffle }

  return @{ PlayObj=$bestPlay; ShuffleEl=$bestShuf }
}

function Find-ActionButtons($win, $actCond) {
  $wr = Get-ValidRect $win
  $headerMaxY = if ($null -ne $wr) { $wr.Bottom - 125 } else { 99999 }
  $headerMinY = if ($null -ne $wr) { $wr.Top + 26 } else { -99999 }
  $hdrPlay = $null; $hdrShuffle = $null; $barPlay = $null; $barShuffle = $null
  $els = $win.FindAll([System.Windows.Automation.TreeScope]::Descendants, $actCond)
  foreach ($b in $els) {
    $lbl = Get-ElLabel $b
    if ([string]::IsNullOrWhiteSpace($lbl)) { continue }
    $r = Get-ValidRect $b
    $cy = if ($null -ne $r) { $r.Top + ($r.Height / 2.0) } else { 0 }
    $inHeader = ($null -eq $r) -or ($cy -gt $headerMinY -and $cy -lt $headerMaxY)

    if (Is-ShuffleLabel $lbl) {
      if ($inHeader) {
        if ($null -eq $hdrShuffle) { $hdrShuffle = $b }
        elseif ($Hint -ne "" -and $lbl.IndexOf($Hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { $hdrShuffle = $b }
      } elseif ($null -eq $barShuffle) {
        $barShuffle = $b
      }
    }
    if (Is-PlayLabel $lbl) {
      if ($inHeader) {
        if ($null -eq $hdrPlay) { $hdrPlay = $b }
        elseif ($Hint -ne "" -and $lbl.IndexOf($Hint, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { $hdrPlay = $b }
      } elseif ($null -eq $barPlay) {
        $barPlay = $b
      }
    }
  }
  return @{ HeaderPlay=$hdrPlay; HeaderShuffle=$hdrShuffle; BarPlay=$barPlay; BarShuffle=$barShuffle }
}

function Find-PlaylistItemInWindow($win, [string]$targetName) {
  if ([string]::IsNullOrWhiteSpace($targetName)) { return $null }
  $wr = Get-ValidRect $win
  $maxY = if ($null -ne $wr) { $wr.Bottom - 115 } else { 99999 }
  $minY = if ($null -ne $wr) { $wr.Top + 30 } else { -99999 }
  $tLow = $targetName.Trim().ToLowerInvariant()
  $exact = $null; $starts = $null; $contains = $null
  $all = $win.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
  foreach ($el in $all) {
    $en = ""
    try { $en = ([string]$el.Current.Name).Trim() } catch {}
    if ([string]::IsNullOrWhiteSpace($en)) { continue }
    $r = Get-ValidRect $el
    if ($null -eq $r) { continue }
    $cy = $r.Top + ($r.Height / 2.0)
    if ($cy -le $minY -or $cy -ge $maxY) { continue }
    if ($r.Width -gt 650 -or $r.Height -gt 120) { continue }
    $enLow = $en.ToLowerInvariant()
    if ($enLow -eq $tLow) {
      $exact = $el
      if ($el.Current.ControlType -eq [System.Windows.Automation.ControlType]::Hyperlink -or $el.Current.ControlType -eq [System.Windows.Automation.ControlType]::Button -or $el.Current.ControlType -eq [System.Windows.Automation.ControlType]::ListItem) {
        return $el
      }
    } elseif ($null -eq $starts -and $enLow.StartsWith($tLow)) {
      $starts = $el
    } elseif ($null -eq $contains -and $tLow.Length -ge 3 -and $enLow.Contains($tLow)) {
      $contains = $el
    }
  }
  if ($null -ne $exact) { return $exact }
  if ($null -ne $starts) { return $starts }
  return $contains
}

$wantShuffle = ($Action -eq "shuffle")
$btnCond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$lnkCond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Hyperlink)
$actCond = New-Object System.Windows.Automation.OrCondition($btnCond, $lnkCond)

$initWait = if ($NavState -eq "same") { 450 } elseif ($Platform.StartsWith("Desktop:")) { 950 } elseif ($Platform -imatch "^Spotify") { 1800 } else { 1900 }
Start-Sleep -Milliseconds $initWait

$navigatedToPlaylists = $false
$openedPlaylist = $false

for ($attempt = 0; $attempt -lt 14; $attempt++) {
  $win = Find-TargetWindow $Platform $Hint
  if ($null -ne $win) {
    Focus-UiaWindow $win

    if ($Platform -eq "SpotifyApp" -or $Platform -eq "SpotifyWeb" -or $Platform -eq "Spotify") {
      $sp = Find-SpotifyActionBar $win $actCond $Hint
      if ($null -ne $sp.PlayObj) {
        # Step 1: Ensure Shuffle state matches user request (supports Spotify 3-state Off / Shuffle / Smart Shuffle!)
        if ($null -ne $sp.ShuffleEl) {
          $shState = Get-SpotifyShuffleState $sp.ShuffleEl
          if ($wantShuffle) {
            if ($shState -eq "off") {
              Click-UiaElem $sp.ShuffleEl $win $true | Out-Null
              Start-Sleep -Milliseconds 340
            }
          } else {
            if ($shState -eq "smart") {
              Click-UiaElem $sp.ShuffleEl $win $true | Out-Null
              Start-Sleep -Milliseconds 300
            } elseif ($shState -eq "on") {
              Click-UiaElem $sp.ShuffleEl $win $true | Out-Null
              Start-Sleep -Milliseconds 300
              # If clicking once entered Smart Shuffle (3-state cycle), click once more to reach Off
              $sp2 = Find-SpotifyActionBar $win $actCond $Hint
              if ($null -ne $sp2.ShuffleEl -and (Get-SpotifyShuffleState $sp2.ShuffleEl) -eq "smart") {
                Click-UiaElem $sp2.ShuffleEl $win $true | Out-Null
                Start-Sleep -Milliseconds 260
              }
            }
          }
        }
        # Step 2: Click the big green Play button to actually start playback!
        if (-not $sp.PlayObj.IsPause) {
          if (Click-UiaElem $sp.PlayObj.El $win $true) { exit 0 }
        } else {
          # Already playing this exact playlist!
          exit 0
        }
      }
    } elseif ($Platform.StartsWith("Desktop:")) {
      if (-not $openedPlaylist -and $Hint -ne "") {
        $plEl = Find-PlaylistItemInWindow $win $Hint
        if ($null -ne $plEl) {
          if (Click-UiaElem $plEl $win $true) {
            $openedPlaylist = $true
            if ($Action -eq "open") { exit 0 }
            Start-Sleep -Milliseconds 850
          }
        } elseif (-not $navigatedToPlaylists) {
          $navEl = Find-PlaylistItemInWindow $win "Playlists"
          if ($null -eq $navEl) { $navEl = Find-PlaylistItemInWindow $win "Playlist" }
          if ($null -ne $navEl) {
            Click-UiaElem $navEl $win $true | Out-Null
            $navigatedToPlaylists = $true
            Start-Sleep -Milliseconds 750
            continue
          }
        }
      }
      if ($openedPlaylist -or $Hint -eq "") {
        $res = Find-ActionButtons $win $actCond
        if ($wantShuffle) {
          if ($null -ne $res.HeaderShuffle) {
            if (Click-UiaElem $res.HeaderShuffle $win $true) { exit 0 }
          } elseif ($null -ne $res.HeaderPlay -and $attempt -ge 4) {
            if ($null -ne $res.BarShuffle -and -not (Get-ToggleIsOn $res.BarShuffle)) {
              Click-UiaElem $res.BarShuffle $win $true | Out-Null
              Start-Sleep -Milliseconds 240
            }
            if (Click-UiaElem $res.HeaderPlay $win $true) { exit 0 }
          }
        } else {
          if ($null -ne $res.HeaderPlay) {
            if (Click-UiaElem $res.HeaderPlay $win $true) { exit 0 }
          }
        }
      }
    } else {
      # Jellyfin Web, YouTube, YouTube Music, Plex Web, Apple Music, SoundCloud, etc.
      $res = Find-ActionButtons $win $actCond
      if ($wantShuffle) {
        if ($null -ne $res.HeaderShuffle) {
          if (Click-UiaElem $res.HeaderShuffle $win $true) { exit 0 }
        } elseif ($null -ne $res.HeaderPlay -and $null -ne $res.BarShuffle -and $attempt -ge 5) {
          if (-not (Get-ToggleIsOn $res.BarShuffle)) {
            Click-UiaElem $res.BarShuffle $win $true | Out-Null
            Start-Sleep -Milliseconds 240
          }
          if (Click-UiaElem $res.HeaderPlay $win $true) { exit 0 }
        }
      } else {
        if ($null -ne $res.HeaderPlay) {
          if (Click-UiaElem $res.HeaderPlay $win $true) { exit 0 }
        }
      }
    }
  }
  Start-Sleep -Milliseconds 650
}
exit 0`;
  fs.writeFileSync(PS_AUTO_PLAY, script, 'utf8');
  return PS_AUTO_PLAY;
}

function triggerAutoPlayBackground(platform, action, hint = '', navState = 'new') {
  if (action !== 'play' && action !== 'shuffle' && !(action === 'open' && String(platform).startsWith('Desktop:'))) return;
  const c = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ensureAutoPlayScript(), '-Platform', platform, '-Action', action, '-Hint', String(hint || '').slice(0, 60), '-NavState', navState], { detached: true, stdio: 'ignore', windowsHide: true });
  c.unref();
}

const PS_MEDIA_BRIDGE = path.join(CONFIG_DIR, 'media_bridge.ps1');
function ensureMediaBridgeScript() {
  if (ensureMediaBridgeScript._written) return PS_MEDIA_BRIDGE;
  const content = `param([string]$Action="state",[int]$Value=0)
$ErrorActionPreference="SilentlyContinue"
$audioCode = @"
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr pNotify); int UnregisterControlChangeNotify(IntPtr pNotify);
    int GetChannelCount(out int pnChannelCount); int SetMasterVolumeLevel(float fLevelDB, Guid pguidEventContext);
    int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext); int GetMasterVolumeLevel(out float pfLevelDB);
    int GetMasterVolumeLevelScalar(out float pfLevel); int SetChannelVolumeLevel(uint nChannel, float fLevelDB, Guid pguidEventContext);
    int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, Guid pguidEventContext); int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
    int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel); int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
    int GetMute(out bool pbMute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject { }
public static class CoreAudioHelper {
    private static IAudioEndpointVolume GetVol() {
        var e = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject()); IMMDevice d; e.GetDefaultAudioEndpoint(0, 1, out d);
        Guid iid = typeof(IAudioEndpointVolume).GUID; object o; d.Activate(ref iid, 23, IntPtr.Zero, out o); return (IAudioEndpointVolume)o;
    }
    public static int GetVolume() { float v; GetVol().GetMasterVolumeLevelScalar(out v); return (int)Math.Round(v * 100.0f); }
    public static void SetVolume(int pct) { if (pct < 0) pct = 0; if (pct > 100) pct = 100; var vol = GetVol(); if (pct > 0) vol.SetMute(false, Guid.Empty); vol.SetMasterVolumeLevelScalar(pct / 100.0f, Guid.Empty); }
    public static bool GetMute() { bool m; GetVol().GetMute(out m); return m; }
    public static bool ToggleMute() { var vol = GetVol(); bool m; vol.GetMute(out m); vol.SetMute(!m, Guid.Empty); return !m; }
}
"@
Add-Type -TypeDefinition $audioCode -Language CSharp | Out-Null
if ($Action -eq "vol_set") { [CoreAudioHelper]::SetVolume($Value); Write-Output (@{ok=$true;volume=[CoreAudioHelper]::GetVolume();muted=[CoreAudioHelper]::GetMute()} | ConvertTo-Json -Compress); exit 0 }
if ($Action -eq "vol_mute") { $m=[CoreAudioHelper]::ToggleMute(); Write-Output (@{ok=$true;volume=[CoreAudioHelper]::GetVolume();muted=$m} | ConvertTo-Json -Compress); exit 0 }
Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
Function Await($WinRtTask, $ResultType) { if ($null -eq $WinRtTask) { return $null }; $t=$asTaskGeneric.MakeGenericMethod($ResultType).Invoke($null,@($WinRtTask)); $t.Wait(2200)|Out-Null; return $t.Result }
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$session = $null
if ($null -ne $mgr) {
  foreach ($s in $mgr.GetSessions()) { try { if ($s.GetPlaybackInfo().PlaybackStatus.ToString() -eq 'Playing') { $session = $s; break } } catch {} }
  if ($null -eq $session) { $session = $mgr.GetCurrentSession() }
}
if ($Action -ne "state" -and $null -ne $session) {
  switch ($Action) {
    "play_pause" { Await ($session.TryTogglePlayPauseAsync()) ([bool]) | Out-Null }
    "next"       { Await ($session.TrySkipNextAsync()) ([bool]) | Out-Null }
    "prev"       { Await ($session.TrySkipPreviousAsync()) ([bool]) | Out-Null }
    "stop"       { Await ($session.TryStopAsync()) ([bool]) | Out-Null }
    "seek" {
      $tl = $session.GetTimelineProperties(); $pb = $session.GetPlaybackInfo(); $posTicks = $tl.Position.Ticks
      if ($pb.PlaybackStatus.ToString() -eq 'Playing' -and $tl.LastUpdatedTime.Year -gt 2000) { $el = ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).Ticks; if ($el -gt 0 -and $el -lt 360000000000) { $posTicks += $el } }
      $newTicks = $posTicks + ([int64]$Value * 10000000)
      if ($newTicks -lt $tl.StartTime.Ticks) { $newTicks = $tl.StartTime.Ticks }
      if ($tl.EndTime.Ticks -gt 0 -and $newTicks -gt $tl.EndTime.Ticks) { $newTicks = $tl.EndTime.Ticks }
      Await ($session.TryChangePlaybackPositionAsync([int64]$newTicks)) ([bool]) | Out-Null
    }
  }
  Start-Sleep -Milliseconds 90
}
$out = [ordered]@{ ok=$true; volume=[CoreAudioHelper]::GetVolume(); muted=[CoreAudioHelper]::GetMute(); hasSession=($null -ne $session); title=""; artist=""; app=""; status="Stopped"; positionSec=0; durationSec=0 }
if ($null -ne $session) {
  try {
    $props = Await ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    if ($null -ne $props) { $out.title=[string]$props.Title; $out.artist=[string]$props.Artist }
    $out.app = [string]$session.SourceAppUserModelId
    $pb = $session.GetPlaybackInfo(); $out.status = [string]$pb.PlaybackStatus
    $tl = $session.GetTimelineProperties(); $posTicks = $tl.Position.Ticks
    if ($out.status -eq 'Playing' -and $tl.LastUpdatedTime.Year -gt 2000) { $el = ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).Ticks; if ($el -gt 0 -and $el -lt 360000000000) { $posTicks += $el } }
    $out.positionSec = [int][Math]::Max(0, [Math]::Floor($posTicks / 10000000))
    $out.durationSec = [int][Math]::Max(0, [Math]::Floor($tl.EndTime.Ticks / 10000000))
  } catch {}
}
Write-Output ($out | ConvertTo-Json -Compress)`;
  fs.writeFileSync(PS_MEDIA_BRIDGE, content, 'utf8');
  ensureMediaBridgeScript._written = true;
  return PS_MEDIA_BRIDGE;
}

function runMediaBridge(action, value = 0) {
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ensureMediaBridgeScript(), '-Action', String(action), '-Value', String(value)], { timeout: 6000, windowsHide: true }, (err, stdout) => {
      if (err || !stdout) return resolve({ ok: false, volume: 50, muted: false, hasSession: false });
      try { const lines = stdout.trim().split(/\r?\n/); resolve(JSON.parse(lines[lines.length - 1])); } catch { resolve({ ok: false, volume: 50, muted: false, hasSession: false }); }
    });
  });
}

function runTailscaleToggle() {
  return new Promise((resolve) => {
    const tsDir = 'C:\\Program Files\\Tailscale';
    const tsCli = fs.existsSync(path.join(tsDir, 'tailscale.exe')) ? path.join(tsDir, 'tailscale.exe') : 'tailscale';
    const tsGui = path.join(tsDir, 'tailscale-ipn.exe');
    execFile(tsCli, ['status'], { timeout: 3000, windowsHide: true }, (err, stdout) => {
      const isUp = !err && stdout && !stdout.includes('Tailscale is stopped');
      if (isUp) {
        execFile(tsCli, ['down'], { timeout: 5000, windowsHide: true }, () => {
          execFile('taskkill', ['/F', '/IM', 'tailscale-ipn.exe'], { windowsHide: true }, () => resolve({ ok: true, connected: false }));
        });
      } else {
        if (fs.existsSync(tsGui)) { const c = spawn(tsGui, [], { detached: true, stdio: 'ignore' }); c.unref(); }
        setTimeout(() => execFile(tsCli, ['up'], { timeout: 6000, windowsHide: true }, (upErr) => resolve({ ok: !upErr, connected: !upErr })), 700);
      }
    });
  });
}


function obsidianQuickCapture(text, tags = '') {
  const paths = getObsidianPaths();
  if (!paths.root) return { ok: false, error: srvL('Percorso Vault Obsidian non configurato. Impostalo in Produttività → Obsidian.', 'Obsidian Vault path not configured. Set it in Productivity → Obsidian.') };
  try {
    ensureDir(paths.inboxDir);
    const inboxFile = path.join(paths.inboxDir, 'Inbox.md');
    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const tagStr = tags ? ' ' + tags.split(/[,\s]+/).filter(Boolean).map(t => t.startsWith('#') ? t : '#' + t).join(' ') : '';
    fs.appendFileSync(inboxFile, `- [${ts}] ${String(text || '').trim()}${tagStr}\n`, 'utf8');
    return { ok: true, file: inboxFile };
  } catch (e) { return { ok: false, error: e.message }; }
}

function obsidianDailyLog(entry, category = 'Work/Study') {
  const paths = getObsidianPaths();
  if (!paths.root) return { ok: false, error: srvL('Percorso Vault Obsidian non configurato.', 'Obsidian Vault path not configured.') };
  try {
    ensureDir(paths.journalDir);
    const today = todayISO();
    const noteFile = path.join(paths.journalDir, `${today}.md`);
    if (!fs.existsSync(noteFile)) fs.writeFileSync(noteFile, `# ${today}\n\n## 📝 Daily Log\n`, 'utf8');
    const hhmm = new Date().toTimeString().slice(0, 5);
    fs.appendFileSync(noteFile, `- **${hhmm}** [${category}] ${String(entry || '').trim()}\n`, 'utf8');
    return { ok: true, file: noteFile };
  } catch (e) { return { ok: false, error: e.message }; }
}

function obsidianCreateStudyNote(topic, body = '', openInObsidian = true) {
  const paths = getObsidianPaths();
  const appCfg = loadAppSettings();
  if (!paths.root) return { ok: false, error: srvL('Percorso Vault Obsidian non configurato.', 'Obsidian Vault path not configured.') };
  try {
    const rawStudy = (appCfg.obsidianStudySub || '02 - Study').trim();
    const studyDir = path.isAbsolute(rawStudy) ? rawStudy : path.join(paths.root, rawStudy);
    ensureDir(studyDir);
    const safeTitle = String(topic || 'Study Note').replace(/[\\/:*?"<>|]/g, '-').trim();
    const filePath = path.join(studyDir, `${safeTitle}.md`);
    if (!fs.existsSync(filePath)) {
      const md = `---\ndate: ${todayISO()}\ntags: [study]\n---\n\n# ${safeTitle}\n\n## 🎯 Key Concepts\n${body ? body + '\n' : '- \n'}\n## 💡 Examples & Code\n\n## 🔗 References\n`;
      fs.writeFileSync(filePath, md, 'utf8');
    }
    if (openInObsidian && appCfg.obsidianVault) {
      openExternalTarget(`obsidian://open?vault=${encodeURIComponent(appCfg.obsidianVault)}&file=${encodeURIComponent(safeTitle)}`, 'browser');
    }
    return { ok: true, file: filePath };
  } catch (e) { return { ok: false, error: e.message }; }
}

function obsidianGetSnippets() {
  const paths = getObsidianPaths();
  const appCfg = loadAppSettings();
  const rawSnip = (appCfg.obsidianSnippetsFile || 'Snippets.md').trim();
  if (!paths.root && !path.isAbsolute(rawSnip)) return { ok: true, configured: false, snippets: [] };

  const candidates = path.isAbsolute(rawSnip)
    ? [rawSnip]
    : [
        path.join(paths.root, rawSnip),
        path.join(paths.root, '03 - Risorse', 'Snippets', path.basename(rawSnip)),
        path.join(paths.inbox, path.basename(rawSnip))
      ];
  const found = candidates.find(p => p && fs.existsSync(p));
  if (!found) return { ok: true, configured: true, file: candidates[0], snippets: [] };

  const raw = fs.readFileSync(found, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/);
  const snippets = [];
  let inBlock = false;
  let curTitle = '';
  let curLang = '';
  let codeLines = [];

  for (const line of lines) {
    const hMatch = !inBlock && line.match(/^#{2,4}\s+(.+)$/);
    if (hMatch) {
      curTitle = hMatch[1].trim();
      continue;
    }
    const fenceMatch = line.match(/^\s*```([^\r\n]*)$/);
    if (fenceMatch) {
      if (!inBlock) {
        inBlock = true;
        curLang = (fenceMatch[1] || '').trim();
        codeLines = [];
      } else {
        inBlock = false;
        if (curTitle) {
          snippets.push({ title: curTitle, lang: curLang, code: codeLines.join('\n').trimEnd() });
          curTitle = '';
        }
      }
      continue;
    }
    if (inBlock) codeLines.push(line);
  }
  return { ok: true, configured: true, file: found, snippets };
}

function exportObsidian(kind, listId) {
  const _obs = getObsidianPaths(); if (!_obs.root) return { ok: false, error: srvL('Vault Obsidian non configurato (controlla Impostazioni)', 'Obsidian vault not configured (check Settings)') };

  if (!fs.existsSync(_obs.inbox)) fs.mkdirSync(_obs.inbox, { recursive: true });
  const data = loadProdData();
  const stamp = new Date().toLocaleString('it-IT');
  if (kind === 'watchlist') {
    const outFile = path.join(_obs.inbox, 'Watchlist_Studio_Ricerche.md');
    let md = `# 📺 Watchlist Video & Ricerche\n_Esportato il ${stamp}_\n\n`;
    for (const w of data.watchlist) {
      md += `- [${w.done ? 'x' : ' '}] **[${w.category}]** ${/^https?:\/\//i.test(w.url) ? `[${w.title}](${w.url})` : w.title}${w.dueDate ? ` 📅 ${w.dueDate}` : ''}\n`;
    }
    fs.writeFileSync(outFile, md, 'utf8');
    return { ok: true, file: outFile };
  }
  const listObj = data.lists.find(l => l.id === listId);
  const label = listObj ? listObj.name : 'Tutti_i_Task';
  const outFile = path.join(_obs.inbox, `Tasks_${label.replace(/[\\/:*?"<>|]/g, '_')}.md`);
  const tasks = listObj ? data.tasks.filter(t => t.listId === listObj.id) : data.tasks;
  let md = `# ✅ Checklist: ${label}\n_Esportato il ${stamp}_\n\n`;
  for (const t of tasks) {
    md += `- [${t.status === 'done' ? 'x' : ' '}] ${t.title}${t.dueDate ? ` 📅 ${t.dueDate}` : ''}\n`;
    for (const st of (t.subtasks || [])) md += `  - [${st.done ? 'x' : ' '}] ${st.text}\n`;
  }
  fs.writeFileSync(outFile, md, 'utf8');
  return { ok: true, file: outFile };
}

// ============================================================================
// DEV PORTS MONITOR + SAFE KILLER (Never kills this Hub server PID!)
// ============================================================================
const DEV_PORT_SET = new Set([3000, 3001, 3002, 4000, 4173, 4200, 5000, 5001, 5173, 5174, 5500, 8000, 8080, 8081, 8096, 8888, 27017, 5432, 6379]);
const DEV_PROC_SET = new Set(['node.exe', 'python.exe', 'python3.exe', 'java.exe', 'javaw.exe', 'mongod.exe', 'vite.exe', 'deno.exe', 'bun.exe', 'postgres.exe', 'redis-server.exe']);

function getListeningPorts() {
  return new Promise((resolve) => {
    execFile('netstat.exe', ['-ano', '-p', 'tcp'], { timeout: 4000, windowsHide: true }, (err, netOut) => {
      if (err || !netOut) return resolve([]);
      execFile('tasklist.exe', ['/FO', 'CSV', '/NH'], { timeout: 4000, windowsHide: true }, (tErr, taskOut) => {
        const pidToName = new Map();
        if (!tErr && taskOut) {
          for (const line of taskOut.split(/\r?\n/)) {
            const m = line.match(/^"([^"]+)","(\d+)"/);
            if (m) pidToName.set(parseInt(m[2], 10), m[1]);
          }
        }
        const seen = new Set();
        const rows = [];
        for (const line of netOut.split(/\r?\n/)) {
          if (!line.includes('LISTENING')) continue;
          const m = line.match(/^\s*TCP\s+(\S+):(\d+)\s+\S+\s+LISTENING\s+(\d+)/i);
          if (!m) continue;
          const address = m[1];
          const port = parseInt(m[2], 10);
          const pid = parseInt(m[3], 10);
          const key = `${port}_${pid}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const proc = pidToName.get(pid) || '(sistema)';
          const isSelf = (pid === process.pid && port === PORT);
          const isDev = !isSelf && (DEV_PORT_SET.has(port) || DEV_PROC_SET.has(proc.toLowerCase()));
          rows.push({ port, pid, process: proc, address, isDev, isSelf });
        }
        rows.sort((a, b) => (a.isDev !== b.isDev ? (a.isDev ? -1 : 1) : (a.port - b.port)));
        resolve(rows);
      });
    });
  });
}

function killPidSafe(pid) {
  return new Promise((resolve) => {
    const p = parseInt(pid, 10);
    if (!p || p <= 4) return resolve({ ok: false, error: srvL('PID non valido', 'Invalid PID') });
    if (p === process.pid) return resolve({ ok: false, error: srvL('Non puoi terminare il server di InfaHub-AHK stesso!', 'Cannot terminate the InfaHub-AHK server itself!') });
    execFile('taskkill.exe', ['/F', '/PID', String(p)], { timeout: 4000, windowsHide: true }, (err, stdout, stderr) => {
      if (err) return resolve({ ok: false, error: (stderr || stdout || err.message || 'Errore taskkill').trim() });
      resolve({ ok: true, pid: p });
    });
  });
}

function killOtherNodeProcesses() {
  return new Promise((resolve) => {
    execFile('tasklist.exe', ['/FI', 'IMAGENAME eq node.exe', '/FO', 'CSV', '/NH'], { timeout: 4000, windowsHide: true }, (err, out) => {
      if (err || !out) return resolve({ ok: true, killed: 0 });
      const pids = [];
      for (const line of out.split(/\r?\n/)) {
        const m = line.match(/^"node\.exe","(\d+)"/i);
        if (m) {
          const p = parseInt(m[1], 10);
          if (p !== process.pid) pids.push(p);
        }
      }
      if (pids.length === 0) return resolve({ ok: true, killed: 0 });
      const args = ['/F'];
      for (const p of pids) { args.push('/PID', String(p)); }
      execFile('taskkill.exe', args, { timeout: 4000, windowsHide: true }, () => {
        resolve({ ok: true, killed: pids.length });
      });
    });
  });
}

// ============================================================================
// MULTI-DEVICE & SERVICES MONITOR ENGINE (config/services.json v2 + auto-migration)
// ============================================================================
const SERVICE_TEMPLATES = [
  { id: 'tpl_immich',     name: 'Immich',              port: 2283,  path: '',       category: 'Photos',    icon: '🖼️', openMode: 'browser' },
  { id: 'tpl_jellyfin',   name: 'Jellyfin',            port: 8096,  path: '',       category: 'Media',     icon: '🎬', openMode: 'app-window' },
  { id: 'tpl_plex',       name: 'Plex',                port: 32400, path: '/web',   category: 'Media',     icon: '🟧', openMode: 'app-window' },
  { id: 'tpl_emby',       name: 'Emby',                port: 8096,  path: '',       category: 'Media',     icon: '🟢', openMode: 'app-window' },
  { id: 'tpl_syncthing',  name: 'Syncthing',           port: 8384,  path: '',       category: 'Sync',      icon: '🔄', openMode: 'browser' },
  { id: 'tpl_codeserver', name: 'code-server',         port: 8080,  path: '',       category: 'IDE',       icon: '💻', openMode: 'app-window' },
  { id: 'tpl_adguard',    name: 'AdGuard Home',        port: 3000,  path: '',       category: 'DNS',       icon: '🛡️', openMode: 'browser' },
  { id: 'tpl_pihole',     name: 'Pi-hole',             port: 80,    path: '/admin', category: 'DNS',       icon: '🕳️', openMode: 'browser' },
  { id: 'tpl_hass',       name: 'Home Assistant',      port: 8123,  path: '',       category: 'SmartHome', icon: '🏠', openMode: 'app-window' },
  { id: 'tpl_portainer',  name: 'Portainer',           port: 9000,  path: '',       category: 'Docker',    icon: '🐳', openMode: 'browser' },
  { id: 'tpl_filebrowser',name: 'FileBrowser',         port: 8080,  path: '',       category: 'Files',     icon: '📁', openMode: 'browser' },
  { id: 'tpl_nextcloud',  name: 'Nextcloud',           port: 8080,  path: '',       category: 'Cloud',     icon: '☁️', openMode: 'browser' },
  { id: 'tpl_vault',      name: 'Vaultwarden',         port: 80,    path: '',       category: 'Security',  icon: '🔐', openMode: 'browser' },
  { id: 'tpl_npm',        name: 'Nginx Proxy Manager', port: 81,    path: '',       category: 'Network',   icon: '🔀', openMode: 'browser' },
  { id: 'tpl_grafana',    name: 'Grafana',             port: 3000,  path: '',       category: 'Metrics',   icon: '📊', openMode: 'browser' },
  { id: 'tpl_kuma',       name: 'Uptime Kuma',         port: 3001,  path: '',       category: 'Monitor',   icon: '💓', openMode: 'browser' },
  { id: 'tpl_openwrt',    name: 'OpenWrt LuCI',        port: 80,    path: '',       category: 'Router',    icon: '📡', openMode: 'browser' },
  { id: 'tpl_proxmox',    name: 'Proxmox VE',          port: 8006,  path: '',       category: 'Hypervisor',icon: '🧱', openMode: 'browser', proto: 'https' },
  { id: 'tpl_cockpit',    name: 'Cockpit Linux',       port: 9090,  path: '',       category: 'Admin',     icon: '🎛️', openMode: 'browser', proto: 'https' },
  { id: 'tpl_vite',       name: 'Vite Dev Server',     port: 5173,  path: '',       category: 'Local Dev', icon: '⚡', openMode: 'browser' },
  { id: 'tpl_api',        name: 'Backend API (3000)',  port: 3000,  path: '',       category: 'Local Dev', icon: '🔌', openMode: 'browser' }
];

function defaultServicesData() {
  return {
    schemaVersion: 2,
    devices: [],
    sortOther: 'manual',
    services: [
      { id: uid(), deviceId: '', group: 'other', name: 'Vite Dev Server',    port: 5173, url: 'http://localhost:5173', fallbackUrl: '', category: 'Local Dev', icon: '⚡', openMode: 'browser', order: 1 },
      { id: uid(), deviceId: '', group: 'other', name: 'Backend API (3000)', port: 3000, url: 'http://localhost:3000', fallbackUrl: '', category: 'Local Dev', icon: '🔌', openMode: 'browser', order: 2 }
    ]
  };
}

function extractPortFromUrl(u) {
  try {
    const parsed = new URL(String(u || '').trim());
    if (parsed.port) return parseInt(parsed.port, 10);
    return parsed.protocol === 'https:' ? 443 : 80;
  } catch { return 0; }
}

function loadServicesData() {
  if (fs.existsSync(SERVICES_JSON)) {
    try {
      const d = JSON.parse(fs.readFileSync(SERVICES_JSON, 'utf8'));
      if (Array.isArray(d.devices)) {
        return {
          schemaVersion: 2,
          devices: d.devices.map((dev, idx) => ({
            id: dev.id || uid(),
            name: dev.name || 'Device',
            subtitle: dev.subtitle || '',
            type: ['android', 'linux', 'windows', 'router', 'custom'].includes(dev.type) ? dev.type : 'custom',
            icon: dev.icon || 'server-rack',
            customImage: dev.customImage || '',
            lanIp: dev.lanIp || '',
            vpnIp: dev.vpnIp || dev.tailscaleIp || '',
            adbPort: Number(dev.adbPort) || 5555,
            sshHost: dev.sshHost || '',
            sshUser: dev.sshUser || '',
            sshPort: Number(dev.sshPort) || 22,
            macAddress: dev.macAddress || '',
            webUrl: dev.webUrl || '',
            routeMode: ['auto', 'lan', 'vpn', 'tailscale'].includes(dev.routeMode) ? (dev.routeMode === 'tailscale' ? 'vpn' : dev.routeMode) : 'auto',
            sortMode: ['manual', 'online', 'name', 'latency'].includes(dev.sortMode) ? dev.sortMode : 'manual',
            order: typeof dev.order === 'number' ? dev.order : (idx + 1)
          })),
          sortOther: ['manual', 'online', 'name', 'latency'].includes(d.sortOther) ? d.sortOther : 'manual',
          services: Array.isArray(d.services) ? d.services.map((s, idx) => ({
            ...s,
            deviceId: s.deviceId || '',
            group: s.deviceId ? 'device' : 'other',
            port: s.port || extractPortFromUrl(s.url) || 0,
            order: typeof s.order === 'number' ? s.order : (idx + 1)
          })) : []
        };
      }

      // Automatic seamless migration from legacy v3.x (s10 object -> devices[0])
      const migratedDevices = [];
      let migratedDevId = '';
      if (d.s10 && (d.s10.lanIp || d.s10.tailscaleIp || d.s10.name)) {
        migratedDevId = 'dev_migrated_1';
        migratedDevices.push({
          id: migratedDevId,
          name: d.s10.name || 'Android Server',
          subtitle: d.s10.subtitle || '',
          type: 'android',
          icon: 'phone-pill',
          customImage: '',
          lanIp: d.s10.lanIp || '',
          vpnIp: d.s10.tailscaleIp || '',
          adbPort: Number(d.s10.adbPort) || 5555,
          sshHost: '',
          sshUser: '',
          sshPort: 22,
          macAddress: '',
          webUrl: '',
          routeMode: d.s10.routeMode === 'tailscale' ? 'vpn' : (d.s10.routeMode || 'auto'),
          sortMode: d.sortS10 || 'manual',
          order: 1
        });
      }

      const rawSvcs = Array.isArray(d.services) ? d.services : [];
      const migratedServices = rawSvcs.map((s, idx) => {
        const isLegacyDev = (s.group === 's10') && migratedDevId;
        return {
          id: s.id || uid(),
          deviceId: isLegacyDev ? migratedDevId : '',
          group: isLegacyDev ? 'device' : 'other',
          name: s.name || 'Service',
          port: s.port || extractPortFromUrl(s.url) || 0,
          url: s.url || '',
          fallbackUrl: s.fallbackUrl || '',
          category: s.category || 'Server',
          icon: s.icon || '🌐',
          openMode: s.openMode || 'browser',
          order: typeof s.order === 'number' ? s.order : (idx + 1)
        };
      });

      const out = {
        schemaVersion: 2,
        devices: migratedDevices,
        sortOther: ['manual', 'online', 'name', 'latency'].includes(d.sortOther) ? d.sortOther : 'manual',
        services: migratedServices
      };
      saveServicesData(out);
      return out;
    } catch {}
  }
  const d = defaultServicesData();
  saveServicesData(d);
  return d;
}

function saveServicesData(data) {
  fs.writeFileSync(SERVICES_JSON, JSON.stringify(data, null, 2), 'utf8');
}

function pingHostIcmp(ip, timeoutMs = 450) {
  return new Promise((resolve) => {
    const cleanIp = String(ip || '').trim();
    if (!cleanIp) return resolve({ online: false, ms: null });
    const t0 = Date.now();
    execFile('ping.exe', ['-n', '1', '-w', String(timeoutMs), cleanIp], { timeout: timeoutMs + 700, windowsHide: true }, (err, stdout) => {
      const ok = !err && /TTL=/i.test(String(stdout || ''));
      const m = String(stdout || '').match(/(?:time|durata)[=<]\s*(\d+)\s*ms/i);
      const ms = ok ? (m ? parseInt(m[1], 10) : Math.max(1, Date.now() - t0)) : null;
      resolve({ online: ok, ms });
    });
  });
}

async function probeDeviceHost(ip, candidatePorts) {
  if (!ip) return { online: false, ms: null };
  const ports = [...new Set((candidatePorts || []).filter(p => p > 0 && p < 65536))].slice(0, 5);
  const probes = [pingHostIcmp(ip, 420), ...ports.map(p => checkTcpReachable(`http://${ip}:${p}`, 380))];
  const results = await Promise.all(probes);
  const onlineHits = results.filter(r => r && r.online);
  if (onlineHits.length === 0) return { online: false, ms: null };
  const bestMs = onlineHits.reduce((m, r) => (typeof r.ms === 'number' && r.ms < m ? r.ms : m), 9999);
  return { online: true, ms: bestMs === 9999 ? 1 : bestMs };
}

function sendWakeOnLan(macAddress) {
  return new Promise((resolve) => {
    const clean = String(macAddress || '').replace(/[^0-9a-fA-F]/g, '');
    if (clean.length !== 12) return resolve({ ok: false, error: 'Invalid MAC address (e.g. AA:BB:CC:DD:EE:FF)' });
    const macBuf = Buffer.from(clean, 'hex');
    const packet = Buffer.alloc(6 + 16 * 6, 0xff);
    for (let i = 0; i < 16; i++) macBuf.copy(packet, 6 + i * 6);
    const sock = dgram.createSocket('udp4');
    sock.bind(() => {
      try {
        sock.setBroadcast(true);
        sock.send(packet, 0, packet.length, 9, '255.255.255.255', (err) => {
          try { sock.close(); } catch {}
          if (err) return resolve({ ok: false, error: err.message });
          resolve({ ok: true, message: `Wake-on-LAN Magic Packet sent to ${macAddress}` });
        });
      } catch (e) {
        try { sock.close(); } catch {}
        resolve({ ok: false, error: e.message });
      }
    });
  });
}

async function getServicesSnapshot() {
  const data = loadServicesData();
  const deviceMap = new Map();

  const devicesWithStatus = await Promise.all(data.devices.map(async (dev) => {
    const devSvcs = data.services.filter(s => s.deviceId === dev.id);
    const basePorts = dev.type === 'android' ? [dev.adbPort || 5555] : (dev.type === 'windows' ? [3389, dev.sshPort || 22] : [dev.sshPort || 22, 80, 443]);
    const ports = [...basePorts, ...devSvcs.map(s => s.port || extractPortFromUrl(s.url))];
    const [lanProbe, vpnProbe] = await Promise.all([
      probeDeviceHost(dev.lanIp, ports),
      probeDeviceHost(dev.vpnIp, ports)
    ]);

    let activeRoute = 'offline';
    let activeIp = dev.lanIp || dev.vpnIp || '';
    if (dev.routeMode === 'lan') {
      activeRoute = lanProbe.online ? 'lan' : 'offline';
      activeIp = dev.lanIp || dev.vpnIp || '';
    } else if (dev.routeMode === 'vpn') {
      activeRoute = vpnProbe.online ? 'vpn' : 'offline';
      activeIp = dev.vpnIp || dev.lanIp || '';
    } else {
      if (lanProbe.online) { activeRoute = 'lan'; activeIp = dev.lanIp; }
      else if (vpnProbe.online) { activeRoute = 'vpn'; activeIp = dev.vpnIp; }
    }

    const enriched = {
      ...dev,
      status: { lanOnline: lanProbe.online, lanMs: lanProbe.ms, vpnOnline: vpnProbe.online, vpnMs: vpnProbe.ms, activeRoute, activeIp }
    };
    deviceMap.set(dev.id, enriched);
    return enriched;
  }));

  const checkedServices = await Promise.all(data.services.map(async (s) => {
    let primaryUrl = s.url;
    let secondaryUrl = s.fallbackUrl || '';
    let primaryRoute = 'lan';
    let secondaryRoute = 'vpn';

    if (s.deviceId && deviceMap.has(s.deviceId)) {
      const dev = deviceMap.get(s.deviceId);
      const rm = dev.routeMode || 'auto';
      if (rm === 'vpn' && s.fallbackUrl) {
        primaryUrl = s.fallbackUrl; secondaryUrl = ''; primaryRoute = 'vpn';
      } else if (rm === 'lan') {
        primaryUrl = s.url; secondaryUrl = ''; primaryRoute = 'lan';
      } else if (dev.status.activeRoute === 'vpn' && !dev.status.lanOnline && s.fallbackUrl) {
        primaryUrl = s.fallbackUrl; secondaryUrl = s.url; primaryRoute = 'vpn'; secondaryRoute = 'lan';
      }
    }

    const r1 = await checkTcpReachable(primaryUrl, 380);
    if (r1.online) return { ...s, online: true, ms: r1.ms, activeUrl: primaryUrl, route: primaryRoute };
    if (secondaryUrl) {
      const r2 = await checkTcpReachable(secondaryUrl, 520);
      if (r2.online) return { ...s, online: true, ms: r2.ms, activeUrl: secondaryUrl, route: secondaryRoute };
    }
    return { ...s, online: false, ms: null, activeUrl: primaryUrl, route: 'offline' };
  }));

  return {
    ok: true,
    devices: devicesWithStatus.sort((a, b) => (a.order || 0) - (b.order || 0)),
    sortOther: data.sortOther,
    services: checkedServices,
    templates: SERVICE_TEMPLATES
  };
}

function adbConnectTarget(target) {
  return new Promise((resolve) => {
    if (!target) return resolve({ ok: false, output: '' });
    execFile('adb', ['connect', target], { timeout: 3500, windowsHide: true }, (err, stdout) => {
      const out = String(stdout || '');
      resolve({ ok: !err && /connected to|already connected/i.test(out), target, output: out.trim() });
    });
  });
}

async function resolveAndroidAdbTarget(dev) {
  const port = dev.adbPort || 5555;
  const lanT = dev.lanIp ? `${dev.lanIp}:${port}` : '';
  const vpnT = dev.vpnIp ? `${dev.vpnIp}:${port}` : '';
  if (dev.routeMode === 'lan') return adbConnectTarget(lanT);
  if (dev.routeMode === 'vpn') return adbConnectTarget(vpnT);
  const rLan = await adbConnectTarget(lanT);
  if (rLan.ok) return rLan;
  return adbConnectTarget(vpnT);
}

function buildSshDest(dev) {
  if (dev.sshHost && dev.sshHost.trim()) return { dest: dev.sshHost.trim(), useAlias: true };
  const ip = (dev.routeMode === 'vpn' && dev.vpnIp) ? dev.vpnIp : (dev.lanIp || dev.vpnIp || '');
  if (!ip) return { dest: '', useAlias: false };
  const userPfx = dev.sshUser && dev.sshUser.trim() ? `${dev.sshUser.trim()}@` : '';
  return { dest: `${userPfx}${ip}`, useAlias: false, port: Number(dev.sshPort) || 22 };
}

function buildSshArgs(dev, remoteCmd = '') {
  const info = buildSshDest(dev);
  if (!info.dest) return null;
  const args = [];
  if (!info.useAlias && info.port && info.port !== 22) args.push('-p', String(info.port));
  args.push(info.dest);
  if (remoteCmd) args.push(remoteCmd);
  return args;
}

function launchTerminalCommand(cmdArgs) {
  try {
    const c = spawn('wt.exe', cmdArgs, { detached: true, stdio: 'ignore' });
    c.unref();
    return true;
  } catch {
    try {
      const c2 = spawn('cmd.exe', ['/c', 'start', '', ...cmdArgs], { detached: true, stdio: 'ignore' });
      c2.unref();
      return true;
    } catch { return false; }
  }
}

async function runDeviceAction(deviceId, action) {
  const data = loadServicesData();
  const dev = data.devices.find(d => d.id === deviceId);
  if (!dev) return { ok: false, error: 'Device not found' };

  if (action === 'wol') return sendWakeOnLan(dev.macAddress);
  if (action === 'web_ui') {
    const targetUrl = dev.webUrl || (dev.lanIp ? `http://${dev.lanIp}` : (dev.vpnIp ? `http://${dev.vpnIp}` : ''));
    if (!targetUrl) return { ok: false, error: 'No Web UI URL or IP configured' };
    openExternalTarget(targetUrl, 'browser');
    return { ok: true, message: `Opening ${targetUrl}` };
  }
  if (action === 'ping_term') {
    const ip = (dev.routeMode === 'vpn' && dev.vpnIp) ? dev.vpnIp : (dev.lanIp || dev.vpnIp);
    if (!ip) return { ok: false, error: 'No IP configured' };
    launchTerminalCommand(['ping', '-t', ip]);
    return { ok: true, message: `Continuous ping started to ${ip}` };
  }
  if (action === 'rdp') {
    const ip = (dev.routeMode === 'vpn' && dev.vpnIp) ? dev.vpnIp : (dev.lanIp || dev.vpnIp);
    if (!ip) return { ok: false, error: 'No IP configured for RDP' };
    try {
      const c = spawn('mstsc.exe', [`/v:${ip}`], { detached: true, stdio: 'ignore' });
      c.unref();
      return { ok: true, message: `RDP started to ${ip}` };
    } catch { return { ok: false, error: 'Could not launch mstsc.exe' }; }
  }

  if (dev.type === 'android') {
    if (action === 'ssh') {
      const sArgs = buildSshArgs(dev);
      if (!sArgs) return { ok: false, error: 'Configure SSH Host or IP first' };
      launchTerminalCommand(['ssh', ...sArgs]);
      return { ok: true, message: `SSH opened to ${dev.name}` };
    }
    const conn = await resolveAndroidAdbTarget(dev);
    if (!conn.ok) return { ok: false, error: `${dev.name} unreachable via ADB (${dev.lanIp || '-'} / ${dev.vpnIp || '-'}:${dev.adbPort || 5555}).` };
    const target = conn.target;
    if (action === 'connect') return { ok: true, message: `Connected to ${dev.name} (${target})` };
    if (action === 'scrcpy' || action === 'scrcpy_off') {
      const args = [`--serial=${target}`, `--window-title=${dev.name} (${target})`, '-b', '6M', '--max-fps', '60'];
      if (action === 'scrcpy_off') args.push('--turn-screen-off', '--always-on-top', '--stay-awake');
      try {
        const c = spawn('scrcpy.exe', args, { detached: true, stdio: 'ignore', windowsHide: true });
        c.unref();
        return { ok: true, message: `scrcpy launched on ${dev.name}` };
      } catch { return { ok: false, error: 'scrcpy.exe not found in PATH.' }; }
    }
    if (action === 'shell') {
      launchTerminalCommand(['adb', '-s', target, 'shell']);
      return { ok: true, message: `ADB Shell opened on ${dev.name}` };
    }
    const powerMap = {
      reboot: ['reboot'],
      shutdown: ['shell', 'reboot', '-p'],
      recovery: ['reboot', 'recovery'],
      download: ['reboot', 'download'],
      bootloader: ['reboot', 'bootloader']
    };
    if (powerMap[action]) {
      return new Promise((resolve) => {
        execFile('adb', ['-s', target, ...powerMap[action]], { timeout: 6000, windowsHide: true }, (err, stdout, stderr) => {
          if (err) return resolve({ ok: false, error: (stderr || stdout || err.message || 'ADB Error').trim() });
          resolve({ ok: true, message: `Sent '${action}' to ${dev.name} (${target})` });
        });
      });
    }
  }

  if (action === 'ssh') {
    const sArgs = buildSshArgs(dev);
    if (!sArgs) return { ok: false, error: 'Configure SSH Host or IP first' };
    launchTerminalCommand(['ssh', ...sArgs]);
    return { ok: true, message: `SSH opened to ${dev.name}` };
  }
  if (action === 'docker_ps') {
    const sArgs = buildSshArgs(dev, "docker ps --format 'table {{.Names}}\\t{{.Status}}\\t{{.Ports}}'");
    if (!sArgs) return { ok: false, error: 'Configure SSH Host or IP first' };
    launchTerminalCommand(['pwsh', '-NoExit', '-Command', `ssh ${sArgs.map(a => `"${a}"`).join(' ')}`]);
    return { ok: true, message: `Docker PS opened for ${dev.name}` };
  }
  if (action === 'sys_stats') {
    const sArgs = buildSshArgs(dev, 'echo "=== UPTIME ===" && uptime && echo "=== RAM ===" && free -h && echo "=== DISK ===" && df -h /');
    if (!sArgs) return { ok: false, error: 'Configure SSH Host or IP first' };
    launchTerminalCommand(['pwsh', '-NoExit', '-Command', `ssh ${sArgs.map(a => `"${a}"`).join(' ')}`]);
    return { ok: true, message: `System stats opened for ${dev.name}` };
  }
  if (action === 'reboot' || action === 'shutdown') {
    let remoteCmd = '';
    if (dev.type === 'windows') remoteCmd = action === 'reboot' ? 'shutdown /r /t 0' : 'shutdown /s /t 0';
    else if (dev.type === 'router') remoteCmd = action === 'reboot' ? 'reboot' : 'poweroff';
    else remoteCmd = action === 'reboot' ? 'sudo reboot || reboot' : 'sudo poweroff || poweroff';
    const sArgs = buildSshArgs(dev, remoteCmd);
    if (!sArgs) return { ok: false, error: 'Configure SSH Host or IP for power commands' };
    launchTerminalCommand(['ssh', '-t', ...sArgs]);
    return { ok: true, message: `SSH terminal launched for '${action}' on ${dev.name}` };
  }

  return { ok: false, error: 'Unsupported action for this device type' };
}

// ============================================================================
// BACKUP AUTOMATICO & 1-CLICK + GOOGLE DRIVE RCLONE SYNC
// ============================================================================
function defaultBackupConfig() {
  return {
    enabled: true,
    intervalHours: 24,
    keepCount: 10,
    destDir: DEFAULT_BACKUP_DIR,
    includePrivate: true,
    filePrefix: 'InfaHub-AHK_backup',
    includeVersion: true,
    dateFormat: 'YYYY-MM-DD_HH-mm-ss',
    gdriveEnabled: false,
    gdriveRemote: '',
    lastBackupAt: '',
    lastBackupFile: '',
    lastDriveSyncAt: ''
  };
}

function checkRcloneSetup() {
  try {
    const ver = execFileSync('rclone', ['version'], { encoding: 'utf8', timeout: 3000, windowsHide: true });
    const firstLine = ver.split(/\r?\n/)[0] || 'rclone';
    const remOut = execFileSync('rclone', ['listremotes'], { encoding: 'utf8', timeout: 3000, windowsHide: true });
    const remotes = remOut.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    return { ok: true, installed: true, version: firstLine.trim(), remotes };
  } catch {
    return { ok: true, installed: false, version: '', remotes: [] };
  }
}

function testRcloneRemote(remoteSpec) {
  const clean = String(remoteSpec || '').trim();
  if (!clean) return { ok: false, error: 'Enter a remote path first (e.g. gdrive:Backup/InfaHub-AHK)' };
  try {
    const baseRemote = clean.includes(':') ? clean.split(':')[0] + ':' : clean;
    execFileSync('rclone', ['about', baseRemote], { encoding: 'utf8', timeout: 8000, windowsHide: true });
    return { ok: true, message: `Remote "${baseRemote}" connected and ready!` };
  } catch (err) {
    try {
      execFileSync('rclone', ['lsd', clean], { encoding: 'utf8', timeout: 8000, windowsHide: true });
      return { ok: true, message: `Path "${clean}" reachable!` };
    } catch (err2) {
      return { ok: false, error: (err2.stderr || err.stderr || err.message || 'Remote unreachable').toString().trim().slice(0, 220) };
    }
  }
}

function loadBackupConfig() {
  if (fs.existsSync(BACKUP_JSON)) {
    try {
      return Object.assign(defaultBackupConfig(), JSON.parse(fs.readFileSync(BACKUP_JSON, 'utf8')));
    } catch {}
  }
  const cfg = defaultBackupConfig();
  fs.writeFileSync(BACKUP_JSON, JSON.stringify(cfg, null, 2), 'utf8');
  return cfg;
}

function saveBackupConfig(cfg) {
  fs.writeFileSync(BACKUP_JSON, JSON.stringify(cfg, null, 2), 'utf8');
}

function listLocalBackupFiles(destDir) {
  if (!destDir || !fs.existsSync(destDir)) return [];
  try {
    return fs.readdirSync(destDir)
      .filter(f => /^[A-Za-z0-9._ -]+\.zip$/i.test(f))
      .map(f => {
        const st = fs.statSync(path.join(destDir, f));
        return { filename: f, sizeBytes: st.size, mtime: st.mtime.toISOString(), inLocal: true, inDrive: false };
      })
      .sort((a, b) => b.mtime.localeCompare(a.mtime));
  } catch { return []; }
}

function listDriveBackupFiles(remoteDir) {
  return new Promise((resolve) => {
    const rem = (remoteDir || '').trim();
    if (!rem) return resolve({ ok: false, files: [] });
    execFile('rclone', ['lsjson', rem, '--include', '*.zip'], { timeout: 8000, windowsHide: true }, (err, stdout) => {
      if (err || !stdout) return resolve({ ok: false, files: [] });
      try {
        const arr = JSON.parse(stdout);
        const files = (Array.isArray(arr) ? arr : [])
          .filter(it => !it.IsDir && /^[A-Za-z0-9._ -]+\.zip$/i.test(it.Name || ''))
          .map(it => ({
            filename: it.Name,
            sizeBytes: Number(it.Size) || 0,
            mtime: it.ModTime || new Date().toISOString(),
            inLocal: false,
            inDrive: true
          }));
        resolve({ ok: true, files });
      } catch {
        resolve({ ok: false, files: [] });
      }
    });
  });
}

async function listMergedBackups(cfg) {
  const localFiles = listLocalBackupFiles(cfg.destDir);
  let driveFiles = [];
  let driveReachable = false;
  if (cfg.gdriveEnabled && cfg.gdriveRemote) {
    const dRes = await listDriveBackupFiles(cfg.gdriveRemote);
    driveReachable = dRes.ok;
    driveFiles = dRes.files;
  }

  const byName = new Map();
  for (const lf of localFiles) {
    byName.set(lf.filename, { ...lf });
  }
  for (const df of driveFiles) {
    if (byName.has(df.filename)) {
      const ex = byName.get(df.filename);
      ex.inDrive = true;
      if (!ex.sizeBytes) ex.sizeBytes = df.sizeBytes;
    } else {
      byName.set(df.filename, { ...df });
    }
  }

  const merged = Array.from(byName.values()).sort((a, b) => b.mtime.localeCompare(a.mtime));
  return { merged, driveReachable };
}

function syncBackupsToDrive(cfg) {
  return new Promise((resolve) => {
    if (!cfg.gdriveEnabled || !cfg.gdriveRemote) {
      return resolve({ ok: false, skipped: true, error: '' });
    }
    const destDir = (cfg.destDir || DEFAULT_BACKUP_DIR).trim();
    const remoteDir = cfg.gdriveRemote.trim();
    if (!fs.existsSync(destDir)) {
      return resolve({ ok: false, skipped: false, error: srvL('Cartella locale non trovata', 'Local folder not found') });
    }
    execFile(
      'rclone',
      ['sync', destDir, remoteDir, '--include', '*.zip'],
      { timeout: 25000, windowsHide: true },
      (err, stdout, stderr) => {
        if (err) {
          const msg = (stderr || stdout || err.message || 'Errore rclone sync').trim().split(/\r?\n/)[0];
          return resolve({ ok: false, skipped: false, error: msg });
        }
        cfg.lastDriveSyncAt = new Date().toISOString();
        saveBackupConfig(cfg);
        resolve({ ok: true, skipped: false, error: '' });
      }
    );
  });
}

function downloadBackupFromDrive(cfg, filename) {
  return new Promise((resolve) => {
    const destDir = (cfg.destDir || DEFAULT_BACKUP_DIR).trim();
    const remoteDir = (cfg.gdriveRemote || '').trim().replace(/\/+$/, '');
    if (!remoteDir) return resolve({ ok: false, error: srvL('Remote Cloud non configurato', 'Cloud remote not configured') });
    if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
    const src = `${remoteDir}/${filename}`;
    const dst = path.join(destDir, filename);
    execFile('rclone', ['copyto', src, dst], { timeout: 25000, windowsHide: true }, (err, stdout, stderr) => {
      if (err || !fs.existsSync(dst)) {
        return resolve({ ok: false, error: (stderr || stdout || 'Download da Drive fallito').trim() });
      }
      resolve({ ok: true });
    });
  });
}


function resolveDriveFolderWebUrl(cfg) {
  return new Promise((resolve) => {
    const remoteRaw = (cfg.gdriveRemote || 'gdrive:Backup/InfaHub-AHK').trim().replace(/\/+$/, '');
    const colonIdx = remoteRaw.indexOf(':');
    if (colonIdx <= 0) return resolve('https://drive.google.com/drive/my-drive');
    const remotePrefix = remoteRaw.slice(0, colonIdx + 1);
    const subPath = remoteRaw.slice(colonIdx + 1).replace(/^\/+/, '');
    if (!subPath) return resolve('https://drive.google.com/drive/my-drive');

    // Crea la cartella se non esiste ancora, poi ricava l'ID esatto su Google Drive
    execFile('rclone', ['mkdir', remoteRaw], { timeout: 8000, windowsHide: true }, () => {
      execFile('rclone', ['lsjson', '--stat', remoteRaw], { timeout: 8000, windowsHide: true }, (err, stdout) => {
        if (!err && stdout) {
          try {
            const obj = JSON.parse(stdout);
            if (obj && obj.ID) return resolve(`https://drive.google.com/drive/folders/${obj.ID}`);
          } catch {}
        }
        // Fallback: cerca la cartella nel livello padre
        const parts = subPath.split('/').filter(Boolean);
        const targetName = parts.pop();
        const parentRemote = remotePrefix + parts.join('/');
        execFile('rclone', ['lsjson', '--dirs-only', parentRemote], { timeout: 8000, windowsHide: true }, (pErr, pOut) => {
          if (!pErr && pOut) {
            try {
              const arr = JSON.parse(pOut);
              const found = (Array.isArray(arr) ? arr : []).find(d => (d.Name || '').toLowerCase() === targetName.toLowerCase());
              if (found && found.ID) return resolve(`https://drive.google.com/drive/folders/${found.ID}`);
            } catch {}
          }
          resolve('https://drive.google.com/drive/my-drive');
        });
      });
    });
  });
}

function deleteBackupFromDrive(cfg, filename) {
  return new Promise((resolve) => {
    const remoteDir = (cfg.gdriveRemote || '').trim().replace(/\/+$/, '');
    if (!cfg.gdriveEnabled || !remoteDir) return resolve({ ok: true });
    execFile('rclone', ['deletefile', `${remoteDir}/${filename}`], { timeout: 10000, windowsHide: true }, () => {
      resolve({ ok: true });
    });
  });
}

function copySuiteFiltered(srcDir, dstDir, skipAbsPaths, includePrivate) {
  if (!fs.existsSync(dstDir)) fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    const low = entry.name.toLowerCase();

    if (skipAbsPaths.has(path.resolve(srcPath).toLowerCase())) continue;
    if (entry.isDirectory()) {
      if (low === 'backups' || low === 'webui-profile' || low === '.git' || low === 'node_modules') continue;
      if (!includePrivate && low === 'private') continue;
      copySuiteFiltered(srcPath, dstPath, skipAbsPaths, includePrivate);
    } else {
      if (low.endsWith('.ps1') && srcDir.toLowerCase().endsWith('\\config')) continue;
      try { fs.copyFileSync(srcPath, dstPath); } catch {}
    }
  }
}

function runBackupNow(reason = 'manual', source = 'webui') {
  return new Promise((resolve) => {
    const cfg = loadBackupConfig();
    const destDir = (cfg.destDir || DEFAULT_BACKUP_DIR).trim();
    try { if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true }); } catch (e) {
      return resolve({ ok: false, error: srvL(`Cartella backup non accessibile: ${e.message}`, `Backup folder not accessible: ${e.message}`) });
    }

    const now = new Date();
    const Y = now.getFullYear(), Mo = String(now.getMonth()+1).padStart(2,'0'), D = String(now.getDate()).padStart(2,'0'), H = String(now.getHours()).padStart(2,'0'), Mi = String(now.getMinutes()).padStart(2,'0'), S = String(now.getSeconds()).padStart(2,'0');
    const df = cfg.dateFormat || 'YYYY-MM-DD_HH-mm-ss';
    const fmtStamp = df === 'YYYY-MM-DD' ? `${Y}-${Mo}-${D}`
      : (df === 'DD-MM-YYYY_HH-mm' ? `${D}-${Mo}-${Y}_${H}-${Mi}`
      : (df === 'YYYYMMDD_HHmmss' ? `${Y}${Mo}${D}_${H}${Mi}${S}`
      : `${Y}-${Mo}-${D}_${H}-${Mi}-${S}`));
    const safePrefix = String(cfg.filePrefix || 'InfaHub-AHK_backup').replace(/[\\/:*?"<>|]/g, '').trim() || 'InfaHub-AHK_backup';
    const verPart = cfg.includeVersion ? `_v${VERSION}` : '';
    const filename = `${safePrefix}${verPart}_${fmtStamp}.zip`;
    const zipPath = path.join(destDir, filename);

    const stageDir = path.join(os.tmpdir(), `ahk_bkp_${Date.now()}`);
    const stageSuite = path.join(stageDir, 'InfaHub-AHK');
    const skipAbs = new Set([path.resolve(destDir).toLowerCase()]);

    try {
      copySuiteFiltered(SUITE_DIR, stageSuite, skipAbs, Boolean(cfg.includePrivate));
    } catch (e) {
      try { fs.rmSync(stageDir, { recursive: true, force: true }); } catch {}
      return resolve({ ok: false, error: srvL(`Errore preparazione backup: ${e.message}`, `Backup preparation error: ${e.message}`) });
    }

    const psCmd = `Compress-Archive -Path '${stageSuite.replace(/'/g, "''")}' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`;
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd], { timeout: 30000, windowsHide: true }, async (err) => {
      try { fs.rmSync(stageDir, { recursive: true, force: true }); } catch {}
      if (err || !fs.existsSync(zipPath)) {
        return resolve({ ok: false, error: srvL('Errore durante la creazione dello ZIP di backup.', 'Error creating backup ZIP archive.') });
      }

      const keep = Math.max(1, Number(cfg.keepCount) || 10);
      const allLocal = listLocalBackupFiles(destDir);
      if (allLocal.length > keep) {
        for (const old of allLocal.slice(keep)) {
          try { fs.unlinkSync(path.join(destDir, old.filename)); } catch {}
        }
      }

      cfg.lastBackupAt = new Date().toISOString();
      cfg.lastBackupFile = filename;
      saveBackupConfig(cfg);

      const syncRes = await syncBackupsToDrive(cfg);
      const { merged, driveReachable } = await listMergedBackups(cfg);
      if (sseClients.size > 0) {
        const sc = `data: ${JSON.stringify({ type: 'play_sound', sound: 'backup' })}\n\n`;
        for (const cli of sseClients) { try { cli.write(sc); } catch { sseClients.delete(cli); } }
      } else {
        playFallbackSystemBeep('backup');
      }
      if ((reason === 'auto' || (sseClients.size === 0 && source !== 'ahk')) && isNotificationAllowed('backup')) {
        const bTitle = syncRes.ok
          ? srvL('💾☁️ Backup + Cloud Sync', '💾☁️ Backup + Cloud Sync')
          : srvL('💾 Backup Completato', '💾 Backup Complete');
        const bBody = syncRes.ok
          ? srvL(`Backup creato e sincronizzato su Cloud:\n${filename}`, `Backup created & synced to Cloud:\n${filename}`)
          : srvL(`Archivio locale creato:\n${filename}`, `Local archive created:\n${filename}`);
        sendAhkBridgeCommand({ action: 'notify', title: bTitle, body: bBody, app: 'settings', category: 'backup' });
      }
      resolve({
        ok: true,
        created: true,
        reason,
        filename,
        zipPath,
        driveSynced: syncRes.ok,
        driveError: syncRes.error || '',
        driveReachable,
        config: cfg,
        backups: merged
      });
    });
  });
}

async function checkAndRunAutoBackup() {
  const cfg = loadBackupConfig();
  if (!cfg.enabled) return { ok: true, created: false, reason: 'disabled' };
  const intervalMs = Math.max(1, Number(cfg.intervalHours) || 24) * 3600 * 1000;
  const lastMs = cfg.lastBackupAt ? Date.parse(cfg.lastBackupAt) : 0;
  if (!lastMs || (Date.now() - lastMs) >= intervalMs) {
    return runBackupNow('auto');
  }
  return { ok: true, created: false, reason: 'not_due' };
}

setInterval(() => { checkAndRunAutoBackup().catch(() => {}); }, 3600 * 1000);

// ============================================================================
// GITHUB RELEASE CHECKER & SAFE AUTO-UPDATER
// ============================================================================
const PROTECTED_TOP_DIRS = new Set(['config', 'private', 'backups', '.git', '.github', 'docs', 'node_modules']);

function loadUpdaterState() {
  const def = { lastCheckedAt: '', lastNotifiedVersion: '', cachedRelease: null };
  if (fs.existsSync(UPDATER_JSON)) {
    try { return Object.assign(def, JSON.parse(fs.readFileSync(UPDATER_JSON, 'utf8'))); } catch {}
  }
  return def;
}

function saveUpdaterState(st) {
  try { fs.writeFileSync(UPDATER_JSON, JSON.stringify(st, null, 2), 'utf8'); } catch {}
}

function normalizeSemverParts(v) {
  const clean = String(v || '').trim().replace(/^v/i, '').split('-')[0];
  const parts = clean.split('.').map(x => parseInt(x, 10) || 0);
  while (parts.length < 3) parts.push(0);
  return parts.slice(0, 3);
}

function compareSemver(remoteVer, localVer) {
  const r = normalizeSemverParts(remoteVer);
  const l = normalizeSemverParts(localVer);
  for (let i = 0; i < 3; i++) {
    if (r[i] > l[i]) return 1;
    if (r[i] < l[i]) return -1;
  }
  return 0;
}

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function collectSuiteTrackableFiles(baseDir) {
  const out = {};
  function walk(curDir, relPrefix) {
    if (!fs.existsSync(curDir)) return;
    for (const ent of fs.readdirSync(curDir, { withFileTypes: true })) {
      const low = ent.name.toLowerCase();
      if (!relPrefix && PROTECTED_TOP_DIRS.has(low)) continue;
      if (low.endsWith('.zip') || low.endsWith('.bak') || low.endsWith('.log')) continue;
      const full = path.join(curDir, ent.name);
      const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        walk(full, rel);
      } else if (ent.isFile()) {
        try { out[rel] = sha256File(full); } catch {}
      }
    }
  }
  walk(baseDir, '');
  return out;
}

function ensureBaselineManifest() {
  if (fs.existsSync(UPDATE_MANIFEST_JSON)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(UPDATE_MANIFEST_JSON, 'utf8'));
      if (parsed && parsed.files && typeof parsed.files === 'object') return parsed;
    } catch {}
  }
  const manifest = { version: VERSION, createdAt: new Date().toISOString(), files: collectSuiteTrackableFiles(SUITE_DIR) };
  try { fs.writeFileSync(UPDATE_MANIFEST_JSON, JSON.stringify(manifest, null, 2), 'utf8'); } catch {}
  return manifest;
}

function inspectSuiteModifications() {
  const isGitRepo = fs.existsSync(path.join(SUITE_DIR, '.git'));
  const manifest = ensureBaselineManifest();
  const baseFiles = manifest.files || {};
  const currentFiles = collectSuiteTrackableFiles(SUITE_DIR);
  const modifiedFiles = [];

  for (const [rel, curHash] of Object.entries(currentFiles)) {
    if (baseFiles[rel] && baseFiles[rel] !== curHash) {
      modifiedFiles.push(rel);
    }
  }
  modifiedFiles.sort((a, b) => a.localeCompare(b));
  return {
    isGitRepo,
    manifestVersion: manifest.version || VERSION,
    modifiedFiles,
    protectedDirs: ['config/', 'private/', 'backups/']
  };
}

function fetchGithubJson(urlStr) {
  return fetchUrlText(urlStr, {
    'User-Agent': `InfaHub-AHK/${VERSION}`,
    'Accept': 'application/vnd.github+json'
  }, 6500);
}

async function checkGithubRelease(force = false) {
  const st = loadUpdaterState();
  const lastMs = st.lastCheckedAt ? Date.parse(st.lastCheckedAt) : 0;
  if (!force && st.cachedRelease && lastMs && (Date.now() - lastMs) < 15 * 60 * 1000) {
    const rel = st.cachedRelease;
    const updAvail = compareSemver(rel.latestVersion, VERSION) > 0;
    return {
      ok: true,
      cached: true,
      currentVersion: VERSION,
      latestVersion: rel.latestVersion,
      tagName: rel.tagName,
      releaseName: rel.releaseName,
      publishedAt: rel.publishedAt,
      htmlUrl: rel.htmlUrl,
      downloadUrl: rel.downloadUrl,
      assetName: rel.assetName,
      notes: rel.notes,
      updateAvailable: updAvail,
      lastCheckedAt: st.lastCheckedAt,
      safety: inspectSuiteModifications()
    };
  }

  const res = await fetchGithubJson(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`);
  if (!res.ok || !res.text) {
    return {
      ok: false,
      currentVersion: VERSION,
      error: srvL('Impossibile contattare GitHub Releases (controlla la connessione Internet).', 'Unable to reach GitHub Releases (check your Internet connection).'),
      safety: inspectSuiteModifications()
    };
  }

  let data;
  try { data = JSON.parse(res.text); } catch {
    return { ok: false, currentVersion: VERSION, error: 'Invalid GitHub API response', safety: inspectSuiteModifications() };
  }

  const tagName = String(data.tag_name || '').trim();
  const latestVersion = tagName.replace(/^v/i, '') || VERSION;
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const zipAsset = assets.find(a => /\.zip$/i.test(String(a.name || '')) && /infahub/i.test(String(a.name || '')))
    || assets.find(a => /\.zip$/i.test(String(a.name || '')));
  const downloadUrl = zipAsset ? String(zipAsset.browser_download_url || '') : String(data.zipball_url || '');
  const assetName = zipAsset ? String(zipAsset.name || '') : `${tagName || 'release'}.zip`;

  const releaseInfo = {
    latestVersion,
    tagName: tagName || `v${latestVersion}`,
    releaseName: String(data.name || tagName || `v${latestVersion}`),
    publishedAt: String(data.published_at || ''),
    htmlUrl: String(data.html_url || `https://github.com/${GITHUB_REPO}/releases`),
    downloadUrl,
    assetName,
    notes: String(data.body || '').slice(0, 4000)
  };

  const updateAvailable = compareSemver(latestVersion, VERSION) > 0;
  st.lastCheckedAt = new Date().toISOString();
  st.cachedRelease = releaseInfo;

  // Notify user once per new release version
  if (updateAvailable && st.lastNotifiedVersion !== latestVersion) {
    st.lastNotifiedVersion = latestVersion;
    if (sseClients.size > 0) {
      const sc = `data: ${JSON.stringify({ type: 'play_sound', sound: 'update' })}\n\n`;
      for (const cli of sseClients) { try { cli.write(sc); } catch { sseClients.delete(cli); } }
    } else {
      playFallbackSystemBeep('update');
    }
    if (isNotificationAllowed('updates')) {
      sendAhkBridgeCommand({
        action: 'notify',
        title: srvL(`🚀 Aggiornamento disponibile: v${latestVersion}`, `🚀 Update available: v${latestVersion}`),
        body: srvL(`Versione installata: v${VERSION} → Nuova: v${latestVersion}. Clicca per aggiornare in sicurezza.`, `Installed: v${VERSION} → New: v${latestVersion}. Click to update safely.`),
        app: 'settings',
        category: 'updates'
      });
    }
  }
  saveUpdaterState(st);

  return {
    ok: true,
    cached: false,
    currentVersion: VERSION,
    ...releaseInfo,
    updateAvailable,
    lastCheckedAt: st.lastCheckedAt,
    safety: inspectSuiteModifications()
  };
}

function downloadFileWithRedirects(urlStr, destPath, maxRedirects = 6) {
  return new Promise((resolve) => {
    if (maxRedirects <= 0) return resolve({ ok: false, error: 'Too many redirects' });
    let u;
    try { u = new URL(urlStr); } catch { return resolve({ ok: false, error: 'Invalid download URL' }); }
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.get(u, {
      headers: { 'User-Agent': `InfaHub-AHK/${VERSION}`, 'Accept': 'application/octet-stream,*/*' },
      timeout: 30000
    }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, u).toString();
        return resolve(downloadFileWithRedirects(nextUrl, destPath, maxRedirects - 1));
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        return resolve({ ok: false, error: `HTTP ${res.statusCode}` });
      }
      const ws = fs.createWriteStream(destPath);
      res.pipe(ws);
      ws.on('finish', () => { ws.close(() => resolve({ ok: true })); });
      ws.on('error', (err) => { try { fs.unlinkSync(destPath); } catch {} resolve({ ok: false, error: err.message }); });
    });
    req.on('timeout', () => { try { req.destroy(); } catch {} resolve({ ok: false, error: 'Download timeout' }); });
    req.on('error', (err) => resolve({ ok: false, error: err.message }));
  });
}

function findExtractedSuiteRoot(extractDir) {
  if (fs.existsSync(path.join(extractDir, 'Main.ahk'))) return extractDir;
  for (const ent of fs.readdirSync(extractDir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      const sub = path.join(extractDir, ent.name);
      if (fs.existsSync(path.join(sub, 'Main.ahk'))) return sub;
    }
  }
  return '';
}

function mergeCustomIncludesIntoMain(currentMainPath, stagedMainPath) {
  if (!fs.existsSync(currentMainPath) || !fs.existsSync(stagedMainPath)) return;
  try {
    const curLines = fs.readFileSync(currentMainPath, 'utf8').split(/\r?\n/);
    const stagedRaw = fs.readFileSync(stagedMainPath, 'utf8');
    const stagedLow = stagedRaw.toLowerCase();
    const customIncludes = [];

    for (const line of curLines) {
      const m = line.match(/^\s*#Include(?:\s+\*i)?\s+"([^"]+)"/i);
      if (!m) continue;
      const incTarget = m[1].replace(/\//g, '\\').trim();
      if (!incTarget) continue;
      if (!stagedLow.includes(incTarget.toLowerCase())) {
        customIncludes.push(line.trim());
      }
    }

    if (customIncludes.length > 0) {
      const banner = '; --- User Custom Modules (Preserved by Updater) ---';
      const addition = `\r\n${banner}\r\n${customIncludes.join('\r\n')}\r\n`;
      fs.appendFileSync(stagedMainPath, addition, 'utf8');
    }
  } catch {}
}

async function downloadAndApplyGithubUpdate({ mode = 'safe', createBackup = true } = {}) {
  const rel = await checkGithubRelease(true);
  if (!rel.ok) return { ok: false, error: rel.error || srvL('Controllo release fallito.', 'Release check failed.') };
  if (!rel.downloadUrl) return { ok: false, error: srvL('Nessun pacchetto .zip trovato nella release.', 'No .zip package found in release.') };

  // 1. Optional pre-update full backup (strongly recommended & ON by default)
  let backupFilename = '';
  if (createBackup) {
    const bkp = await runBackupNow('pre-update', 'updater');
    if (!bkp || !bkp.ok) {
      return { ok: false, error: srvL('Backup pre-aggiornamento fallito: aggiornamento annullato per sicurezza.', 'Pre-update backup failed: update aborted for safety.') };
    }
    backupFilename = bkp.filename || '';
  }

  // 2. Download ZIP to TEMP
  const stamp = Date.now();
  const tmpZip = path.join(os.tmpdir(), `InfaHub-AHK-upd-${stamp}.zip`);
  const tmpExtract = path.join(os.tmpdir(), `InfaHub-AHK-stage-${stamp}`);

  const dl = await downloadFileWithRedirects(rel.downloadUrl, tmpZip);
  if (!dl.ok || !fs.existsSync(tmpZip)) {
    return { ok: false, error: srvL(`Download fallito: ${dl.error || 'errore rete'}`, `Download failed: ${dl.error || 'network error'}`) };
  }

  // 3. Extract ZIP & validate suite root
  ensureDir(tmpExtract);
  try {
    const psExpand = `Expand-Archive -LiteralPath '${tmpZip.replace(/'/g, "''")}' -DestinationPath '${tmpExtract.replace(/'/g, "''")}' -Force`;
    execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psExpand], { timeout: 30000, windowsHide: true });
  } catch (err) {
    try { fs.rmSync(tmpZip, { force: true }); fs.rmSync(tmpExtract, { recursive: true, force: true }); } catch {}
    return { ok: false, error: srvL('Archivio ZIP corrotto o impossibile da estrarre.', 'Corrupted ZIP archive or extraction failed.') };
  }

  const stagedRoot = findExtractedSuiteRoot(tmpExtract);
  if (!stagedRoot) {
    try { fs.rmSync(tmpZip, { force: true }); fs.rmSync(tmpExtract, { recursive: true, force: true }); } catch {}
    return { ok: false, error: srvL('Struttura InfaHub-AHK non valida nello ZIP scaricato.', 'Invalid InfaHub-AHK structure inside downloaded ZIP.') };
  }

  // 4. Smart-merge user's custom #Include lines into staged Main.ahk
  mergeCustomIncludesIntoMain(path.join(SUITE_DIR, 'Main.ahk'), path.join(stagedRoot, 'Main.ahk'));

  // 5. Build skip list for safe mode (preserves user-modified modules) + update manifest
  const safety = inspectSuiteModifications();
  const skipRelList = (mode === 'safe') ? safety.modifiedFiles : [];

  const oldManifest = ensureBaselineManifest();
  const newManifestFiles = collectSuiteTrackableFiles(stagedRoot);
  for (const skippedRel of skipRelList) {
    if (oldManifest.files && oldManifest.files[skippedRel]) {
      newManifestFiles[skippedRel] = oldManifest.files[skippedRel];
    }
  }
  try {
    fs.writeFileSync(UPDATE_MANIFEST_JSON, JSON.stringify({
      version: rel.latestVersion,
      updatedAt: new Date().toISOString(),
      files: newManifestFiles
    }, null, 2), 'utf8');
  } catch {}

  // 6. Write detached PowerShell applier that stops AHK+Node, copies files safely, and relaunches Main.ahk
  const applierPs1 = path.join(CONFIG_DIR, 'apply_update.ps1');
  const skipArrayPs = skipRelList.length
    ? `@(${skipRelList.map(s => `'${s.replace(/\\/g, '/').toLowerCase().replace(/'/g, "''")}'`).join(',')})`
    : '@()';

  const psScript = `$ErrorActionPreference = 'SilentlyContinue'
Start-Sleep -Milliseconds 1300

$suiteDir   = '${SUITE_DIR.replace(/'/g, "''")}'
$stagedRoot = '${stagedRoot.replace(/'/g, "''")}'
$tmpExtract = '${tmpExtract.replace(/'/g, "''")}'
$tmpZip     = '${tmpZip.replace(/'/g, "''")}'
$skipFiles  = ${skipArrayPs}
$protectedTop = @('config', 'private', 'backups', '.git', '.github', 'docs', 'node_modules')

# Stop running Node backend & AutoHotkey instance of InfaHub-AHK
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -like '*server.cjs*' } | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force
}
Get-CimInstance Win32_Process | Where-Object { $_.Name -like 'AutoHotkey*' -and $_.CommandLine -like '*Main.ahk*' } | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force
}
Start-Sleep -Milliseconds 700

# Copy updated suite files while protecting config/, private/, backups/, and skipped modified modules
Get-ChildItem -LiteralPath $stagedRoot -Recurse -File | ForEach-Object {
  $rel = $_.FullName.Substring($stagedRoot.Length).TrimStart('\\', '/')
  $relNorm = $rel.Replace('\\', '/')
  $topSeg = ($relNorm.Split('/')[0]).ToLower()
  if ($protectedTop -contains $topSeg) { return }
  if ($skipFiles -contains $relNorm.ToLower()) { return }

  $destFile = Join-Path $suiteDir $rel
  $destDir  = Split-Path -Parent $destFile
  if (-not (Test-Path -LiteralPath $destDir)) {
    New-Item -ItemType Directory -Path $destDir -Force | Out-Null
  }
  Copy-Item -LiteralPath $_.FullName -Destination $destFile -Force
}

# Cleanup temporary download & staging folder
Remove-Item -LiteralPath $tmpExtract -Recurse -Force
Remove-Item -LiteralPath $tmpZip -Force

# Relaunch InfaHub-AHK
$mainAhk = Join-Path $suiteDir 'Main.ahk'
if (Test-Path -LiteralPath $mainAhk) {
  Start-Process -FilePath $mainAhk -WorkingDirectory $suiteDir
}
`;
  fs.writeFileSync(applierPs1, psScript, 'utf8');

  const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', applierPs1], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });
  child.unref();

  return {
    ok: true,
    restarting: true,
    latestVersion: rel.latestVersion,
    backupFilename,
    skippedCount: skipRelList.length
  };
}

// Background check on startup (14s delay) + every 12 hours
setTimeout(() => { checkGithubRelease(false).catch(() => {}); }, 14000);
setInterval(() => { checkGithubRelease(false).catch(() => {}); }, 12 * 3600 * 1000);


// ============================================================================
// SHELL & SSH MANAGER (PowerShell $PROFILE + ~/.ssh/config)
// ============================================================================
const SSH_CONFIG_PATH = path.join(os.homedir(), '.ssh', 'config');
let psProfilePathsCache = null;

function queryPsProfilePath(exeName) {
  return new Promise((resolve) => {
    execFile(exeName, ['-NoProfile', '-Command', 'Write-Output $PROFILE'], { timeout: 3500, windowsHide: true }, (err, stdout) => {
      if (err || !stdout) return resolve('');
      const p = stdout.trim().split(/\r?\n/)[0].trim();
      resolve(p || '');
    });
  });
}

async function detectPowerShellProfiles() {
  if (psProfilePathsCache) return psProfilePathsCache;
  const [pwshPath, winpsPath] = await Promise.all([
    queryPsProfilePath('pwsh.exe'),
    queryPsProfilePath('powershell.exe')
  ]);
  const fallbackPwsh = path.join(os.homedir(), 'Documents', 'PowerShell', 'Microsoft.PowerShell_profile.ps1');
  const fallbackWinps = path.join(os.homedir(), 'Documents', 'WindowsPowerShell', 'Microsoft.PowerShell_profile.ps1');

  const editions = [];
  if (pwshPath) editions.push({ id: 'pwsh', label: 'PowerShell 7 (pwsh)', exe: 'pwsh.exe', path: pwshPath, installed: true });
  else if (fs.existsSync(fallbackPwsh)) editions.push({ id: 'pwsh', label: 'PowerShell 7 (pwsh)', exe: 'pwsh.exe', path: fallbackPwsh, installed: false });

  if (winpsPath) editions.push({ id: 'winps', label: 'Windows PowerShell 5.1', exe: 'powershell.exe', path: winpsPath, installed: true });
  else editions.push({ id: 'winps', label: 'Windows PowerShell 5.1', exe: 'powershell.exe', path: fallbackWinps, installed: false });

  // Scegli default: pwsh se presente ed esiste (o se winps non esiste), altrimenti il primo che esiste
  let defaultEdition = editions[0]?.id || 'winps';
  const existing = editions.find(e => fs.existsSync(e.path));
  if (existing) defaultEdition = existing.id;

  psProfilePathsCache = { editions, defaultEdition };
  return psProfilePathsCache;
}

function parsePowerShellProfile(rawText) {
  const text = String(rawText || '');
  const len = text.length;
  const functions = [];
  const sectionsSet = new Set();
  let currentSection = 'Generale';

  // Trova righe con sezioni e funzioni rispettando stringhe, commenti e graffe annidate
  let i = 0;
  let lineNum = 1;
  while (i < len) {
    // Salta spazi iniziali su riga
    const lineStart = i;
    while (i < len && (text[i] === ' ' || text[i] === '\t')) i++;

    // Controlla commento sezione: ## Nome Sezione
    if (text[i] === '#') {
      const nl = text.indexOf('\n', i);
      const lineEnd = nl === -1 ? len : nl;
      const commentLine = text.slice(i, lineEnd).replace(/\r$/, '').trim();
      const secMatch = commentLine.match(/^#{2,}\s*(.+?)\s*#*$/);
      if (secMatch && secMatch[1] && !/^[=\-_]+$/.test(secMatch[1])) {
        currentSection = secMatch[1].trim();
        sectionsSet.add(currentSection);
      }
      i = nl === -1 ? len : nl + 1;
      lineNum++;
      continue;
    }

    // Controlla dichiarazione: function Nome-Funzione { ... }
    const rest = text.slice(i);
    const fnMatch = rest.match(/^function\s+([A-Za-z0-9_.\-]+)\s*(?:\([^)]*\))?\s*\{/i);
    if (fnMatch) {
      const fnName = fnMatch[1];
      const fnStart = lineStart;
      const fnLine = lineNum;
      const openBraceIdx = i + fnMatch[0].length - 1;

      // Scansiona fino alla graffa di chiusura corrispondente
      let depth = 1;
      let j = openBraceIdx + 1;
      let inSingle = false, inDouble = false, inLineComment = false;
      while (j < len && depth > 0) {
        const ch = text[j];
        const prev = j > 0 ? text[j - 1] : '';
        if (inLineComment) {
          if (ch === '\n') { inLineComment = false; lineNum++; }
          j++; continue;
        }
        if (inSingle) {
          if (ch === "'" && text[j + 1] === "'") { j += 2; continue; }
          if (ch === "'") inSingle = false;
          if (ch === '\n') lineNum++;
          j++; continue;
        }
        if (inDouble) {
          if (ch === '`' && j + 1 < len) { j += 2; continue; }
          if (ch === '"') inDouble = false;
          if (ch === '\n') lineNum++;
          j++; continue;
        }
        if (ch === '#') { inLineComment = true; j++; continue; }
        if (ch === "'") { inSingle = true; j++; continue; }
        if (ch === '"') { inDouble = true; j++; continue; }
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        if (ch === '\n') lineNum++;
        j++;
      }

      const fnEnd = j;
      const fullBlock = text.slice(fnStart, fnEnd).replace(/\r\n/g, '\n');
      const innerRaw = text.slice(openBraceIdx + 1, Math.max(openBraceIdx + 1, fnEnd - 1)).replace(/\r\n/g, '\n');

      // Estrai param(...) se presente
      const paramMatch = innerRaw.match(/param\s*\(([\s\S]*?)\)/i);
      const paramsRaw = paramMatch ? paramMatch[1].replace(/\s+/g, ' ').trim() : '';

      sectionsSet.add(currentSection);
      functions.push({
        name: fnName,
        section: currentSection,
        params: paramsRaw,
        hasParams: Boolean(paramsRaw),
        body: innerRaw.trim(),
        fullBlock: fullBlock.trim(),
        startIndex: fnStart,
        endIndex: fnEnd,
        lineNumber: fnLine
      });

      // Avanza a fine riga
      const nlAfter = text.indexOf('\n', fnEnd);
      if (nlAfter === -1) { i = len; } else { i = nlAfter + 1; lineNum++; }
      continue;
    }

    // Riga normale -> avanza alla prossima
    const nl = text.indexOf('\n', i);
    if (nl === -1) break;
    i = nl + 1;
    lineNum++;
  }

  const hasDoubleIex = /\|\s*Invoke-Expression\s*\|\s*Invoke-Expression/i.test(text);
  return {
    functions,
    sections: Array.from(sectionsSet),
    hasDoubleIex
  };
}

function writeFileWithBackup(filePath, content) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(filePath)) {
    try { fs.copyFileSync(filePath, `${filePath}.bak`); } catch {}
  }
  fs.writeFileSync(filePath, content, 'utf8');
}

function formatPsFunctionBlock(name, body) {
  const cleanName = String(name || '').trim();
  const cleanBody = String(body || '').replace(/\r\n/g, '\n').trim();
  if (!cleanBody.includes('\n') && cleanBody.length <= 120) {
    return `function ${cleanName} { ${cleanBody} }`;
  }
  const indented = cleanBody.split('\n').map(l => (l.trim() ? `    ${l.replace(/^\s{0,4}/, '')}` : '')).join('\n');
  return `function ${cleanName} {\n${indented}\n}`;
}

function upsertPsFunction(rawText, { originalName, name, section, body }) {
  const norm = String(rawText || '').replace(/\r\n/g, '\n');
  const parsed = parsePowerShellProfile(norm);
  const block = formatPsFunctionBlock(name, body);
  const targetName = (originalName || name || '').trim().toLowerCase();
  const existing = parsed.functions.find(f => f.name.toLowerCase() === targetName);

  if (existing) {
    return (norm.slice(0, existing.startIndex) + block + norm.slice(existing.endIndex)).replace(/\n/g, '\r\n');
  }

  // Nuova funzione: inseriscila sotto la sezione scelta (o creala in fondo)
  const secTitle = String(section || '').trim();
  if (secTitle && secTitle !== 'Generale') {
    const secRe = new RegExp(`(^|\\n)(#{2,}\\s*${secTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*#*\\s*\\n)`, 'i');
    const m = norm.match(secRe);
    if (m) {
      // Trova dove finisce la sezione (prima del prossimo ## o fine file)
      const secStart = m.index + m[0].length;
      const nextSecIdx = norm.slice(secStart).search(/\n#{2,}\s+\S/);
      const insertPos = nextSecIdx === -1 ? norm.length : (secStart + nextSecIdx);
      const before = norm.slice(0, insertPos).replace(/\s+$/, '');
      const after = norm.slice(insertPos).replace(/^\n+/, '');
      const combined = after ? `${before}\n\n${block}\n\n${after}` : `${before}\n\n${block}\n`;
      return combined.replace(/\n/g, '\r\n');
    }
    const base = norm.replace(/\s+$/, '');
    return `${base}${base ? '\n\n' : ''}## ${secTitle}\n${block}\n`.replace(/\n/g, '\r\n');
  }

  const base = norm.replace(/\s+$/, '');
  return `${base}${base ? '\n\n' : ''}${block}\n`.replace(/\n/g, '\r\n');
}

function deletePsFunction(rawText, fnName) {
  const norm = String(rawText || '').replace(/\r\n/g, '\n');
  const parsed = parsePowerShellProfile(norm);
  const target = parsed.functions.find(f => f.name.toLowerCase() === String(fnName || '').trim().toLowerCase());
  if (!target) return norm.replace(/\n/g, '\r\n');
  const before = norm.slice(0, target.startIndex).replace(/\n+$/, '\n');
  const after = norm.slice(target.endIndex).replace(/^\n+/, '\n');
  return (before + after).replace(/\n{3,}/g, '\n\n').trimEnd().concat('\n').replace(/\n/g, '\r\n');
}

// --- SSH Config Parser & Serializer (~/.ssh/config) ---
function parseSshConfig(rawText) {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  const hosts = [];
  let cur = null;
  const flush = () => { if (cur) { hosts.push(cur); cur = null; } };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const m = trimmed.match(/^([A-Za-z][A-Za-z0-9]*)\s+(.+)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'host') {
      flush();
      cur = { host: val, hostName: '', port: '22', user: '', identityFile: '', proxyJump: '', extraLines: [] };
      continue;
    }
    if (!cur) continue;
    if (key === 'hostname') cur.hostName = val;
    else if (key === 'port') cur.port = val;
    else if (key === 'user') cur.user = val;
    else if (key === 'identityfile') cur.identityFile = val;
    else if (key === 'proxyjump') cur.proxyJump = val;
    else cur.extraLines.push(`${m[1]} ${val}`);
  }
  flush();
  return hosts;
}

function serializeSshConfig(hosts) {
  const blocks = hosts.map(h => {
    const out = [`Host ${h.host}`];
    if (h.hostName) out.push(`    HostName ${h.hostName}`);
    if (h.port && String(h.port).trim() && String(h.port).trim() !== '22') out.push(`    Port ${String(h.port).trim()}`);
    if (h.user) out.push(`    User ${h.user}`);
    if (h.identityFile) out.push(`    IdentityFile ${h.identityFile}`);
    if (h.proxyJump) out.push(`    ProxyJump ${h.proxyJump}`);
    for (const ex of (h.extraLines || [])) {
      const clean = String(ex || '').trim();
      if (clean) out.push(`    ${clean}`);
    }
    return out.join('\n');
  });
  return blocks.join('\n\n') + (blocks.length ? '\n' : '');
}

const RECOMMENDED_PS_PRESETS = [
  {
    id: 'reload-profile', name: 'reload-profile', section: 'Shell', badge: 'Shell',
    desc: 'Ricarica subito il tuo $PROFILE nella sessione PowerShell corrente senza chiuderla.',
    descEn: 'Instantly reloads your $PROFILE in the current PowerShell session without restarting.',
    body: '. $PROFILE; Write-Host "✅ PowerShell profile reloaded!" -ForegroundColor Green'
  },
  {
    id: 'kill-port', name: 'kill-port', section: 'Dev', badge: 'Dev',
    desc: 'Termina al volo il processo che occupa una porta locale (es. kill-port 5173).',
    descEn: 'Instantly kills the process occupying a local TCP port (e.g. kill-port 5173).',
    body: `param([Parameter(Mandatory)][int]$Port)
$conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $conns) { Write-Host "No process listening on port $Port" -ForegroundColor Yellow; return }
$conns.OwningProcess | Sort-Object -Unique | ForEach-Object {
    $p = Get-Process -Id $_ -ErrorAction SilentlyContinue
    Stop-Process -Id $_ -Force
    Write-Host "💀 Stopped $($p.ProcessName) (PID $_) on port $Port" -ForegroundColor Green
}`
  },
  {
    id: 'dev-ports', name: 'dev-ports', section: 'Dev', badge: 'Dev',
    desc: 'Elenca in tabella tutte le porte dev locali attive (3000, 5173, 8000, 8080, ecc.).',
    descEn: 'Lists all active local dev ports in a clean table (3000, 5173, 8000, 8080, etc.).',
    body: `Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 3000,3001,4000,4173,5000,5173,5174,5500,8000,8080,8081,27017 } |
  Select-Object LocalPort, OwningProcess, @{N='Process';E={(Get-Process -Id $_.OwningProcess -EA SilentlyContinue).ProcessName}} |
  Sort-Object LocalPort -Unique | Format-Table -AutoSize`
  },
  {
    id: 'gpush', name: 'gpush', section: 'Git', badge: 'Git',
    desc: 'Esegue git add -A + commit + push in un solo comando (es. gpush "feat: update").',
    descEn: 'Runs git add -A + commit + push in a single command (e.g. gpush "feat: update").',
    body: `param([Parameter(Mandatory)][string]$Message)
git add -A
git commit -m "$Message"
git push`
  },
  {
    id: 'gclean', name: 'gclean', section: 'Git', badge: 'Git',
    desc: 'Pulisce i branch locali già mergiati in main/master e fa git fetch --prune.',
    descEn: 'Cleans up local branches already merged into main/master and runs git fetch --prune.',
    body: `git fetch --prune
git branch --merged | Where-Object { $_ -notmatch '^\\*|main|master|develop' } | ForEach-Object { git branch -d $_.Trim() }`
  },
  {
    id: 'myip', name: 'myip', section: 'Network', badge: 'Network',
    desc: 'Mostra IP locale (LAN), IP VPN/Tailscale e IP pubblico del PC.',
    descEn: 'Displays your local LAN IP, VPN/Tailscale IP, and public IP address.',
    body: `$lan = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -match 'Wi-Fi|Ethernet' -and $_.IPAddress -notlike '169.*' } | Select-Object -First 1).IPAddress
$vpn = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -match 'Tailscale|WireGuard' } | Select-Object -First 1).IPAddress
$pub = try { (Invoke-RestMethod -Uri "https://api.ipify.org" -TimeoutSec 3) } catch { "N/A" }
Write-Host "🏠 LAN: $lan  |  🌐 VPN: $vpn  |  🌍 Public: $pub" -ForegroundColor Cyan`
  },
  {
    id: 'flush-dns', name: 'flush-dns', section: 'Network', badge: 'Network',
    desc: 'Svuota la cache DNS di Windows e mostra i server DNS attivi su Wi-Fi/Ethernet.',
    descEn: 'Flushes the Windows DNS cache and lists active DNS servers on Wi-Fi/Ethernet.',
    body: `Clear-DnsClientCache
Write-Host "🧹 DNS cache cleared!" -ForegroundColor Green
Get-DnsClientServerAddress -AddressFamily IPv4 | Where-Object { $_.ServerAddresses } | Format-Table InterfaceAlias, ServerAddresses -AutoSize`
  },
  {
    id: 'server-ping', name: 'server-ping', section: 'Servers', badge: 'Server',
    desc: 'Controlla da terminale più porte TCP su qualsiasi IP/host (es. server-ping 192.168.1.100 22,80,8096).',
    descEn: 'Checks multiple TCP ports on any IP/host from terminal (e.g. server-ping 192.168.1.100 22,80,8096).',
    body: `param([Parameter(Mandatory)][string]$TargetHost, [int[]]$Ports = @(22, 80, 443, 8080, 8096))
Write-Host "📡 Checking $TargetHost..." -ForegroundColor Cyan
foreach ($p in $Ports) {
    $c = New-Object System.Net.Sockets.TcpClient
    $ok = $c.BeginConnect($TargetHost, $p, $null, $null).AsyncWaitHandle.WaitOne(450, $false) -and $c.Connected
    $c.Close()
    Write-Host ("  :{0,-5} {1}" -f $p, $(if ($ok) { "🟢 ONLINE" } else { "🔴 OFF" }))
}`
  },
  {
    id: 'docker-remote', name: 'docker-remote', section: 'Servers', badge: 'Docker',
    desc: 'Esegue comandi Docker su un host SSH (es. docker-remote my-server ps).',
    descEn: 'Runs Docker commands on a remote SSH host (e.g. docker-remote my-server ps).',
    body: `param([Parameter(Mandatory)][string]$HostAlias, [Parameter(ValueFromRemainingArguments=$true)][string[]]$Args)
$cmd = if ($Args) { "docker " + ($Args -join " ") } else { "docker ps --format 'table {{.Names}}\\t{{.Status}}\\t{{.Ports}}'" }
ssh $HostAlias $cmd`
  },
  {
    id: 'scp-send', name: 'scp-send', section: 'Servers', badge: 'SSH',
    desc: 'Carica rapidamente un file su qualsiasi host SSH (es. scp-send my-server .\\file.zip).',
    descEn: 'Quickly uploads a local file to any SSH host (e.g. scp-send my-server .\\file.zip).',
    body: `param([Parameter(Mandatory)][string]$HostAlias, [Parameter(Mandatory)][string]$File, [string]$Dest = "~/uploads/")
ssh $HostAlias "mkdir -p $Dest"
scp "$File" "$($HostAlias):$Dest"`
  },
  {
    id: 'ssh-copy-key', name: 'ssh-copy-key', section: 'Servers', badge: 'SSH',
    desc: 'Copia la tua chiave pubblica ~/.ssh/id_ed25519.pub su un server Linux (ssh-copy-id per Windows).',
    descEn: 'Copies your ~/.ssh/id_ed25519.pub public key to a Linux server (ssh-copy-id for Windows).',
    body: `param([Parameter(Mandatory)][string]$Target, [int]$Port = 22)
$pub = "$HOME\\.ssh\\id_ed25519.pub"
if (-not (Test-Path $pub)) { Write-Host "Generate a key first: ssh-keygen -t ed25519" -ForegroundColor Yellow; return }
Get-Content $pub | ssh -p $Port $Target "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"`
  },
  {
    id: 'mkcd', name: 'mkcd', section: 'Shell', badge: 'Shell',
    desc: 'Crea una directory e ci entra immediatamente (es. mkcd nuovo-progetto).',
    descEn: 'Creates a directory and immediately cd into it (e.g. mkcd new-project).',
    body: `param([Parameter(Mandatory)][string]$Path)
New-Item -ItemType Directory -Path $Path -Force | Out-Null
Set-Location $Path`
  },
  {
    id: 'touch', name: 'touch', section: 'Shell', badge: 'Shell',
    desc: 'Crea un file vuoto o aggiorna la data di modifica come su Linux (es. touch .env).',
    descEn: 'Creates an empty file or updates its timestamp like Linux touch (e.g. touch .env).',
    body: `param([Parameter(Mandatory)][string]$File)
if (Test-Path $File) { (Get-Item $File).LastWriteTime = Get-Date } else { New-Item -ItemType File -Path $File | Out-Null }`
  },
  {
    id: 'extract', name: 'extract', section: 'Utilities', badge: 'Utils',
    desc: 'Estrae rapidamente archivi .zip in una sottocartella pulita (es. extract archivio.zip).',
    descEn: 'Quickly extracts a .zip archive into a clean subfolder (e.g. extract archive.zip).',
    body: `param([Parameter(Mandatory)][string]$Archive)
$dest = [System.IO.Path]::GetFileNameWithoutExtension($Archive)
Expand-Archive -Path $Archive -DestinationPath $dest -Force
Write-Host "📦 Extracted to .\\$dest" -ForegroundColor Green`
  },
  {
    id: 'http-serve', name: 'http-serve', section: 'Dev', badge: 'Dev',
    desc: 'Avvia un server HTTP statico istantaneo nella cartella corrente (Python o npx serve).',
    descEn: 'Starts an instant static HTTP server in the current folder (Python or npx serve).',
    body: `param([int]$Port = 8080)
if (Get-Command python -EA SilentlyContinue) { python -m http.server $Port }
elseif (Get-Command npx -EA SilentlyContinue) { npx --yes serve -l $Port }
else { Write-Host "Install Python or Node.js to use http-serve" -ForegroundColor Yellow }`
  },
  {
    id: 'sysinfo', name: 'sysinfo', section: 'Utilities', badge: 'System',
    desc: 'Mostra un riepilogo rapido di OS, Uptime, RAM libera e spazio disco C:.',
    descEn: 'Prints a quick summary of OS, Uptime, free RAM, and C: drive space.',
    body: `$os = Get-CimInstance Win32_OperatingSystem
$up = (Get-Date) - $os.LastBootUpTime
$disk = Get-PSDrive C
Write-Host ("💻 {0} | ⏱️ Uptime: {1}d {2}h | 🧠 Free RAM: {3:N1} GB | 💾 C: Free: {4:N1} GB" -f $os.Caption, $up.Days, $up.Hours, ($os.FreePhysicalMemory/1MB), ($disk.Free/1GB)) -ForegroundColor Cyan`
  }
];

// ============================================================================
// PC & BATTERY HEALTH ENGINE (powercfg /batteryreport, /sleepstudy, Calibrazione & Telemetry)
// ============================================================================
const USER_DESKTOP_DIR = path.join(os.homedir(), 'Desktop');
const PC_REPORT_PATHS = {
  battery: path.join(USER_DESKTOP_DIR, 'battery-report.html'),
  sleepstudy: path.join(USER_DESKTOP_DIR, 'sleepstudy-report.html'),
  energy: path.join(USER_DESKTOP_DIR, 'energy-report.html')
};

function defaultPcHealthConfig() {
  return {
    lastCalibrationAt: '',
    calibrationIntervalDays: 90,
    calibrationHistory: [],
    lastBatteryReportAt: '',
    lastSleepStudyAt: '',
    lastEnergyReportAt: ''
  };
}

function loadPcHealthConfig() {
  const def = defaultPcHealthConfig();
  if (fs.existsSync(PC_HEALTH_JSON)) {
    try {
      const raw = JSON.parse(fs.readFileSync(PC_HEALTH_JSON, 'utf8'));
      return {
        lastCalibrationAt: String(raw.lastCalibrationAt || ''),
        calibrationIntervalDays: Math.max(14, Math.min(365, Number(raw.calibrationIntervalDays) || 90)),
        calibrationHistory: Array.isArray(raw.calibrationHistory) ? raw.calibrationHistory : [],
        lastBatteryReportAt: String(raw.lastBatteryReportAt || ''),
        lastSleepStudyAt: String(raw.lastSleepStudyAt || ''),
        lastEnergyReportAt: String(raw.lastEnergyReportAt || '')
      };
    } catch {}
  }
  fs.writeFileSync(PC_HEALTH_JSON, JSON.stringify(def, null, 2), 'utf8');
  return def;
}

function savePcHealthConfig(cfg) {
  fs.writeFileSync(PC_HEALTH_JSON, JSON.stringify(cfg, null, 2), 'utf8');
}

function runPsEncoded(scriptText, timeoutMs = 9000) {
  return new Promise((resolve) => {
    const b64 = Buffer.from(scriptText, 'utf16le').toString('base64');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64],
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 2 * 1024 * 1024 },
      (err, stdout, stderr) => {
        resolve({ ok: !err, stdout: String(stdout || '').trim(), stderr: String(stderr || '').trim() });
      }
    );
  });
}

let batteryXmlCache = { at: 0, data: null };

function parseBatteryReportXml(xmlText) {
  const xml = String(xmlText || '');
  const tagVal = (block, tag) => {
    const m = block.match(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'i'));
    return m ? m[1].trim() : '';
  };

  let batteryBlock = '';
  const batMatch = xml.match(/<Battery\b[^>]*>[\s\S]*?<\/Battery>/i);
  if (batMatch) batteryBlock = batMatch[0];

  const designCapacityMwh = parseInt(tagVal(batteryBlock, 'DesignCapacity'), 10) || 0;
  const fullChargeCapacityMwh = parseInt(tagVal(batteryBlock, 'FullChargeCapacity'), 10) || 0;
  const cycleCount = parseInt(tagVal(batteryBlock, 'CycleCount'), 10) || 0;
  const chemistry = tagVal(batteryBlock, 'Chemistry') || '';
  const manufacturer = tagVal(batteryBlock, 'Manufacturer') || '';
  const batteryName = tagVal(batteryBlock, 'Id') || tagVal(batteryBlock, 'Name') || '';

  const healthPct = (designCapacityMwh > 0 && fullChargeCapacityMwh > 0)
    ? Math.min(100, Math.round((fullChargeCapacityMwh / designCapacityMwh) * 1000) / 10)
    : null;
  const wearPct = healthPct !== null ? Math.max(0, Math.round((100 - healthPct) * 10) / 10) : null;

  // Estrai storico capacità dal report XML (ultimi 12 punti significativi)
  const history = [];
  const histRegex = /<HistoryEntry\b([^>]*)\/?>(?:[\s\S]*?<\/HistoryEntry>)?/gi;
  let hm;
  while ((hm = histRegex.exec(xml)) !== null) {
    const attrs = hm[1] || '';
    const block = hm[0] || '';
    const dateAttr = (attrs.match(/StartDate="([^"]+)"/i) || [])[1] || tagVal(block, 'StartDate') || '';
    const fccAttr = parseInt((attrs.match(/FullChargeCapacity="(\d+)"/i) || [])[1] || tagVal(block, 'FullChargeCapacity'), 10) || 0;
    const desAttr = parseInt((attrs.match(/DesignCapacity="(\d+)"/i) || [])[1] || tagVal(block, 'DesignCapacity'), 10) || designCapacityMwh;
    if (dateAttr && fccAttr > 0 && desAttr > 0) {
      const cleanDate = dateAttr.slice(0, 10);
      const pct = Math.min(100, Math.round((fccAttr / desAttr) * 1000) / 10);
      history.push({ date: cleanDate, fullChargeMwh: fccAttr, designMwh: desAttr, healthPct: pct });
    }
  }

  // Deduplica per data e prendi ultimi 10 punti
  const byDate = new Map();
  for (const pt of history) byDate.set(pt.date, pt);
  const recentHistory = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-10);

  return {
    hasXmlData: Boolean(designCapacityMwh || fullChargeCapacityMwh),
    batteryName,
    manufacturer,
    chemistry,
    designCapacityMwh,
    fullChargeCapacityMwh,
    healthPct,
    wearPct,
    cycleCount,
    capacityHistory: recentHistory
  };
}

function getBatteryXmlMetrics(force = false) {
  const now = Date.now();
  if (!force && batteryXmlCache.data && (now - batteryXmlCache.at) < 10 * 60 * 1000) {
    return Promise.resolve(batteryXmlCache.data);
  }
  return new Promise((resolve) => {
    const tmpXml = path.join(os.tmpdir(), `ahk_bat_${Date.now()}.xml`);
    execFile('powercfg.exe', ['/batteryreport', '/xml', '/output', tmpXml], { timeout: 9000, windowsHide: true }, (err) => {
      if (err || !fs.existsSync(tmpXml)) {
        return resolve(batteryXmlCache.data || { hasXmlData: false, designCapacityMwh: 0, fullChargeCapacityMwh: 0, healthPct: null, wearPct: null, cycleCount: 0, capacityHistory: [] });
      }
      try {
        const xmlText = fs.readFileSync(tmpXml, 'utf8');
        try { fs.unlinkSync(tmpXml); } catch {}
        const parsed = parseBatteryReportXml(xmlText);
        batteryXmlCache = { at: Date.now(), data: parsed };
        resolve(parsed);
      } catch {
        try { fs.unlinkSync(tmpXml); } catch {}
        resolve({ hasXmlData: false, designCapacityMwh: 0, fullChargeCapacityMwh: 0, healthPct: null, wearPct: null, cycleCount: 0, capacityHistory: [] });
      }
    });
  });
}

async function getLivePcTelemetry() {
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$bat = Get-CimInstance Win32_Battery | Select-Object -First 1
$wmiBat = $null
try { $wmiBat = Get-CimInstance -Namespace root\\wmi -ClassName BatteryStatus | Select-Object -First 1 } catch {}
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$os  = Get-CimInstance Win32_OperatingSystem | Select-Object -First 1
$disks = @(Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
  $tot = [math]::Round($_.Size / 1GB, 1)
  $free = [math]::Round($_.FreeSpace / 1GB, 1)
  $used = [math]::Round(($_.Size - $_.FreeSpace) / 1GB, 1)
  $pct = if ($_.Size -gt 0) { [math]::Round((($_.Size - $_.FreeSpace) / $_.Size) * 100, 1) } else { 0 }
  [pscustomobject]@{ letter=$_.DeviceID; label=[string]$_.VolumeName; totalGb=$tot; freeGb=$free; usedGb=$used; pct=$pct }
})

$lanIp = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -match 'Wi-Fi|Ethernet' -and $_.IPAddress -notlike '169.*' -and $_.IPAddress -ne '127.0.0.1' } | Select-Object -First 1).IPAddress
$tsIp  = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -match 'Tailscale' } | Select-Object -First 1).IPAddress
$wifiName = ''
$wifiSig = ''
$wlanOut = (netsh wlan show interfaces 2>$null) -join "\`n"
if ($wlanOut -match '(?m)^\\s*SSID\\s*:\\s*(.+)$') { $wifiName = $matches[1].Trim() }
if ($wlanOut -match '(?m)^\\s*(?:Signal|Segnale)\\s*:\\s*(\\d+%)') { $wifiSig = $matches[1].Trim() }

$plans = @()
$pwrOut = powercfg /list 2>$null
foreach ($line in $pwrOut) {
  if ($line -match '([0-9a-fA-F-]{36})\\s+\\(([^)]+)\\)(\\s*\\*)?') {
    $plans += [pscustomobject]@{ guid=$matches[1]; name=$matches[2].Trim(); active=[bool]($matches[3] -and $matches[3].Contains('*')) }
  }
}

$bootIso = if ($os.LastBootUpTime) { $os.LastBootUpTime.ToString('o') } else { '' }
$upSec = if ($os.LastBootUpTime) { [int][math]::Max(0, ((Get-Date) - $os.LastBootUpTime).TotalSeconds) } else { 0 }
$ramTotGb = if ($os.TotalVisibleMemorySize) { [math]::Round($os.TotalVisibleMemorySize / 1MB, 1) } else { 0 }
$ramFreeGb = if ($os.FreePhysicalMemory) { [math]::Round($os.FreePhysicalMemory / 1MB, 1) } else { 0 }
$ramUsedGb = [math]::Round([math]::Max(0, $ramTotGb - $ramFreeGb), 1)
$ramPct = if ($ramTotGb -gt 0) { [math]::Round(($ramUsedGb / $ramTotGb) * 100, 1) } else { 0 }

$out = [pscustomobject]@{
  hostname = $env:COMPUTERNAME
  osCaption = [string]$os.Caption
  lastBootIso = $bootIso
  uptimeSec = $upSec
  cpuName = ([string]$cpu.Name).Trim()
  cpuCores = [int]$cpu.NumberOfCores
  cpuThreads = [int]$cpu.NumberOfLogicalProcessors
  cpuLoadPct = if ($null -ne $cpu.LoadPercentage) { [int]$cpu.LoadPercentage } else { 0 }
  ramTotalGb = $ramTotGb
  ramUsedGb = $ramUsedGb
  ramFreeGb = $ramFreeGb
  ramPct = $ramPct
  disks = $disks
  network = [pscustomobject]@{ lanIp=[string]$lanIp; tailscaleIp=[string]$tsIp; wifiName=$wifiName; wifiSignal=$wifiSig }
  powerPlans = $plans
  battery = if ($bat) {
    [pscustomobject]@{
      present = $true
      percent = [int]$bat.EstimatedChargeRemaining
      batteryStatus = [int]$bat.BatteryStatus
      estimatedRunMin = if ($bat.EstimatedRunTime -and $bat.EstimatedRunTime -lt 60000) { [int]$bat.EstimatedRunTime } else { 0 }
      designVoltageMv = [int]$bat.DesignVoltage
      powerOnline = if ($wmiBat) { [bool]$wmiBat.PowerOnline } else { $bat.BatteryStatus -in @(2,6,7,8,9) }
      charging = if ($wmiBat) { [bool]$wmiBat.Charging } else { $bat.BatteryStatus -in @(6,7,8,9) }
      discharging = if ($wmiBat) { [bool]$wmiBat.Discharging } else { $bat.BatteryStatus -eq 1 }
      voltageMv = if ($wmiBat -and $wmiBat.Voltage) { [int]$wmiBat.Voltage } else { [int]$bat.DesignVoltage }
      chargeRateMw = if ($wmiBat -and $wmiBat.ChargeRate -gt 0) { [int]$wmiBat.ChargeRate } else { 0 }
      dischargeRateMw = if ($wmiBat -and $wmiBat.DischargeRate -gt 0) { [int]$wmiBat.DischargeRate } else { 0 }
    }
  } else {
    [pscustomobject]@{ present = $false }
  }
}
$out | ConvertTo-Json -Depth 5 -Compress
`;
  const res = await runPsEncoded(psScript, 9000);
  if (res.ok && res.stdout) {
    try {
      const parsed = JSON.parse(res.stdout);
      // ConvertTo-Json può restituire un singolo oggetto anziché array per disks/powerPlans se ce n'è solo 1
      if (parsed.disks && !Array.isArray(parsed.disks)) parsed.disks = [parsed.disks];
      if (parsed.powerPlans && !Array.isArray(parsed.powerPlans)) parsed.powerPlans = [parsed.powerPlans];
      return parsed;
    } catch {}
  }
  // Fallback minimo basato su modulo os di Node
  const totGb = Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10;
  const freeGb = Math.round((os.freemem() / (1024 ** 3)) * 10) / 10;
  const usedGb = Math.round(Math.max(0, totGb - freeGb) * 10) / 10;
  return {
    hostname: os.hostname(),
    osCaption: `Windows (${os.release()})`,
    lastBootIso: new Date(Date.now() - os.uptime() * 1000).toISOString(),
    uptimeSec: Math.floor(os.uptime()),
    cpuName: (os.cpus()[0] && os.cpus()[0].model) || 'CPU',
    cpuCores: os.cpus().length,
    cpuThreads: os.cpus().length,
    cpuLoadPct: 0,
    ramTotalGb: totGb,
    ramUsedGb: usedGb,
    ramFreeGb: freeGb,
    ramPct: totGb > 0 ? Math.round((usedGb / totGb) * 1000) / 10 : 0,
    disks: [],
    network: { lanIp: '', tailscaleIp: '', wifiName: '', wifiSignal: '' },
    powerPlans: [],
    battery: { present: false }
  };
}

function getDesktopReportsStatus(cfg) {
  const infoFor = (key, savedIso) => {
    const fp = PC_REPORT_PATHS[key];
    let exists = false, mtime = savedIso || '', sizeBytes = 0;
    try {
      if (fs.existsSync(fp)) {
        const st = fs.statSync(fp);
        exists = true;
        mtime = st.mtime.toISOString();
        sizeBytes = st.size;
      }
    } catch {}
    return { path: fp, exists, mtime, sizeBytes };
  };
  return {
    battery: infoFor('battery', cfg.lastBatteryReportAt),
    sleepstudy: infoFor('sleepstudy', cfg.lastSleepStudyAt),
    energy: infoFor('energy', cfg.lastEnergyReportAt)
  };
}

function computeCalibrationStatus(cfg) {
  const interval = Math.max(14, Number(cfg.calibrationIntervalDays) || 90);
  let daysSince = null;
  let due = false;
  if (cfg.lastCalibrationAt) {
    const ms = Date.parse(`${cfg.lastCalibrationAt.slice(0, 10)}T00:00:00`);
    if (!Number.isNaN(ms)) {
      daysSince = Math.max(0, Math.floor((Date.now() - ms) / (24 * 3600 * 1000)));
      due = daysSince >= interval;
    }
  }
  return {
    lastCalibrationAt: cfg.lastCalibrationAt || '',
    calibrationIntervalDays: interval,
    daysSince,
    due,
    history: cfg.calibrationHistory || []
  };
}

async function getPcHealthSnapshot(forceXml = false) {
  const cfg = loadPcHealthConfig();
  const [telemetry, xmlBat] = await Promise.all([
    getLivePcTelemetry(),
    getBatteryXmlMetrics(forceXml)
  ]);

  const b = telemetry.battery || { present: false };
  let statusText = srvL('Senza batteria / Desktop', 'No battery / Desktop');
  let statusKind = 'neutral';
  if (b.present) {
    if (b.charging) {
      statusText = b.chargeRateMw > 0 ? srvL(`⚡ In carica (+${(b.chargeRateMw / 1000).toFixed(1)} W)`, `⚡ Charging (+${(b.chargeRateMw / 1000).toFixed(1)} W)`) : srvL('⚡ In carica', '⚡ Charging');
      statusKind = 'charging';
    } else if (b.powerOnline) {
      statusText = (b.percent >= 78 && b.percent <= 85)
        ? srvL('🛡️ Collegato (Protezione ~80%)', '🛡️ Plugged in (~80% Protection)')
        : (b.percent >= 99 ? srvL('✅ Carica completa (AC)', '✅ Fully charged (AC)') : srvL('🔌 Collegato (Non in carica)', '🔌 Plugged in (Not charging)'));
      statusKind = 'ac';
    } else {
      statusText = b.dischargeRateMw > 0 ? srvL(`🔋 A batteria (-${(b.dischargeRateMw / 1000).toFixed(1)} W)`, `🔋 On battery (-${(b.dischargeRateMw / 1000).toFixed(1)} W)`) : srvL('🔋 A batteria', '🔋 On battery');
      statusKind = b.percent <= 20 ? 'low' : 'battery';
    }
  }

  return {
    ok: true,
    battery: {
      ...b,
      statusText,
      statusKind,
      hasXmlData: Boolean(xmlBat.hasXmlData),
      batteryName: xmlBat.batteryName || '',
      manufacturer: xmlBat.manufacturer || '',
      chemistry: xmlBat.chemistry || '',
      designCapacityMwh: xmlBat.designCapacityMwh || 0,
      fullChargeCapacityMwh: xmlBat.fullChargeCapacityMwh || 0,
      healthPct: xmlBat.healthPct,
      wearPct: xmlBat.wearPct,
      cycleCount: xmlBat.cycleCount || 0,
      capacityHistory: xmlBat.capacityHistory || []
    },
    system: {
      hostname: telemetry.hostname,
      osCaption: telemetry.osCaption,
      lastBootIso: telemetry.lastBootIso,
      uptimeSec: telemetry.uptimeSec,
      fastStartupWarn: (telemetry.uptimeSec || 0) >= (5 * 86400),
      cpuName: telemetry.cpuName,
      cpuCores: telemetry.cpuCores,
      cpuThreads: telemetry.cpuThreads,
      cpuLoadPct: telemetry.cpuLoadPct,
      ramTotalGb: telemetry.ramTotalGb,
      ramUsedGb: telemetry.ramUsedGb,
      ramFreeGb: telemetry.ramFreeGb,
      ramPct: telemetry.ramPct,
      disks: telemetry.disks || [],
      network: telemetry.network || {},
      powerPlans: telemetry.powerPlans || []
    },
    reports: getDesktopReportsStatus(cfg),
    calibration: computeCalibrationStatus(cfg)
  };
}

function generatePcReport(type, openAfter = true) {
  return new Promise(async (resolve) => {
    if (!['battery', 'sleepstudy', 'energy'].includes(type)) {
      return resolve({ ok: false, error: srvL('Tipo report non valido', 'Invalid report type') });
    }
    const outFile = PC_REPORT_PATHS[type];
    try { if (!fs.existsSync(USER_DESKTOP_DIR)) fs.mkdirSync(USER_DESKTOP_DIR, { recursive: true }); } catch {}

    const prevMtime = fs.existsSync(outFile) ? fs.statSync(outFile).mtimeMs : 0;

    if (type === 'battery') {
      execFile('powercfg.exe', ['/batteryreport', '/output', outFile], { timeout: 15000, windowsHide: true }, async (err, stdout, stderr) => {
        if (err || !fs.existsSync(outFile)) {
          return resolve({ ok: false, error: (stderr || stdout || 'Errore powercfg /batteryreport').trim() });
        }
        const cfg = loadPcHealthConfig();
        cfg.lastBatteryReportAt = new Date().toISOString();
        savePcHealthConfig(cfg);
        batteryXmlCache.at = 0; // forza refresh metriche XML
        if (openAfter) openExternalTarget(outFile, 'browser');
        const snap = await getPcHealthSnapshot(true);
        resolve({ ok: true, path: outFile, snapshot: snap });
      });
      return;
    }

    // sleepstudy e energy richiedono privilegi Amministratore su Windows -> prova prima diretto, poi UAC RunAs
    const argsArr = type === 'sleepstudy'
      ? ['/sleepstudy', '/output', outFile]
      : ['/energy', '/output', outFile];

    execFile('powercfg.exe', argsArr, { timeout: type === 'energy' ? 90000 : 25000, windowsHide: true }, async (directErr) => {
      let generated = !directErr && fs.existsSync(outFile) && fs.statSync(outFile).mtimeMs > prevMtime;

      if (!generated) {
        // Lancia con elevazione UAC (Start-Process -Verb RunAs -Wait)
        const psArgs = argsArr.map(a => `'${a.replace(/'/g, "''")}'`).join(',');
        const psElevated = `Start-Process -FilePath 'powercfg.exe' -ArgumentList @(${psArgs}) -Verb RunAs -Wait -WindowStyle Hidden`;
        await runPsEncoded(psElevated, type === 'energy' ? 105000 : 25000);
        generated = fs.existsSync(outFile) && fs.statSync(outFile).mtimeMs >= prevMtime;
      }

      if (!generated) {
        return resolve({ ok: false, error: srvL('Report annullato o permessi Amministratore non concessi (UAC).', 'Report cancelled or Administrator privileges denied (UAC).') });
      }
      const cfg = loadPcHealthConfig();
      if (type === 'sleepstudy') cfg.lastSleepStudyAt = new Date().toISOString();
      else cfg.lastEnergyReportAt = new Date().toISOString();
      savePcHealthConfig(cfg);

      if (openAfter) openExternalTarget(outFile, 'browser');
      const snap = await getPcHealthSnapshot(false);
      resolve({ ok: true, path: outFile, snapshot: snap });
    });
  });
}

async function getTopProcesses(sortBy = 'mem', limit = 45) {
  const sortExpr = sortBy === 'cpu'
    ? 'Sort-Object CPU -Descending'
    : (sortBy === 'name' ? 'Sort-Object ProcessName' : 'Sort-Object WorkingSet64 -Descending');
  const psScript = `
$list = Get-Process | Where-Object { $_.Id -gt 4 } | ${sortExpr} | Select-Object -First ${Math.max(10, Math.min(100, Number(limit) || 45))} | ForEach-Object {
  [PSCustomObject]@{
    pid = $_.Id
    name = $_.ProcessName
    memMb = [math]::Round($_.WorkingSet64 / 1MB, 1)
    cpuSec = if ($null -ne $_.CPU) { [math]::Round($_.CPU, 1) } else { 0 }
    title = [string]$_.MainWindowTitle
  }
}
$list | ConvertTo-Json -Compress
`;
  const r = await runPsEncoded(psScript, 7000);
  if (!r.ok || !r.stdout) return { ok: false, processes: [], error: r.stderr || 'Process query failed' };
  try {
    const parsed = JSON.parse(r.stdout);
    const arr = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
    const protectedNames = new Set(['system', 'idle', 'smss', 'csrss', 'wininit', 'services', 'lsass', 'winlogon', 'dwm']);
    return {
      ok: true,
      selfPid: process.pid,
      processes: arr.map(p => ({
        pid: Number(p.pid) || 0,
        name: String(p.name || ''),
        memMb: Number(p.memMb) || 0,
        cpuSec: Number(p.cpuSec) || 0,
        title: String(p.title || '').trim(),
        protected: (Number(p.pid) === process.pid) || protectedNames.has(String(p.name || '').toLowerCase())
      }))
    };
  } catch (e) {
    return { ok: false, processes: [], error: e.message };
  }
}

function killPcProcess(pid) {
  const n = Number(pid);
  if (!n || n <= 4 || n === process.pid) return { ok: false, error: 'Protected or invalid PID' };
  try {
    execFileSync('taskkill.exe', ['/PID', String(n), '/F'], { windowsHide: true, timeout: 4000 });
    return { ok: true, pid: n };
  } catch (err) {
    return { ok: false, error: (err.stderr || err.message || 'Could not terminate process').toString().trim() };
  }
}

async function cleanTempFilesSafe() {
  const psScript = `
$targets = @($env:TEMP)
$freed = 0L
$count = 0
foreach ($dir in $targets) {
  if (-not (Test-Path $dir)) { continue }
  Get-ChildItem -LiteralPath $dir -Force -ErrorAction SilentlyContinue | ForEach-Object {
    try {
      $sz = if ($_.PSIsContainer) {
        (Get-ChildItem -LiteralPath $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
      } else { $_.Length }
      Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction Stop
      if ($sz) { $freed += [int64]$sz }
      $count++
    } catch {}
  }
}
[PSCustomObject]@{ deleted = $count; freedMb = [math]::Round($freed / 1MB, 1) } | ConvertTo-Json -Compress
`;
  const r = await runPsEncoded(psScript, 15000);
  if (r.ok && r.stdout) {
    try {
      const j = JSON.parse(r.stdout);
      return { ok: true, deleted: j.deleted || 0, freedMb: j.freedMb || 0, message: srvL(`🧹 Temp pulita: ${j.deleted || 0} elementi rimossi (~${j.freedMb || 0} MB liberati)`, `🧹 Temp cleaned: ${j.deleted || 0} items removed (~${j.freedMb || 0} MB freed)`) };
    } catch {}
  }
  return { ok: true, deleted: 0, freedMb: 0, message: srvL('🧹 Pulizia Temp completata', '🧹 Temp cleanup completed') };
}

async function runPcQuickTool(tool) {
  if (tool === 'wake_diag') {
    const psScript = `
$w1 = (powercfg /lastwake 2>&1) -join "\`n"
$w2 = (powercfg /waketimers 2>&1) -join "\`n"
$w3 = (powercfg /devicequery wake_armed 2>&1) -join "\`n"
"=== LAST WAKE (powercfg /lastwake) ===\`n$w1\`n\`n=== ACTIVE WAKE TIMERS (powercfg /waketimers) ===\`n$w2\`n\`n=== WAKE-ARMED DEVICES ===\`n$w3"
`;
    const r = await runPsEncoded(psScript, 6000);
    return { ok: true, title: '🔍 Wake & Standby Diagnostics', output: r.stdout || 'No output.' };
  }
  if (tool === 'flushdns') {
    const r = await runPsEncoded('ipconfig /flushdns', 5000);
    return { ok: true, message: srvL('🧹 Cache DNS svuotata!', '🧹 DNS Cache flushed!'), output: r.stdout };
  }
  if (tool === 'clean_temp') {
    return cleanTempFilesSafe();
  }
  if (tool === 'empty_recycle') {
    await runPsEncoded('Clear-RecycleBin -Force -ErrorAction SilentlyContinue', 8000);
    return { ok: true, message: srvL('🗑️ Cestino svuotato!', '🗑️ Recycle Bin emptied!') };
  }
  if (tool === 'run_sfc_dism') {
    const psCmd = `Start-Process wt -Verb RunAs -ArgumentList 'cmd','/k','echo === DISM CheckHealth === && DISM /Online /Cleanup-Image /CheckHealth && echo. && echo === SFC System File Checker === && sfc /scannow'`;
    await runPsEncoded(psCmd, 5000);
    return { ok: true, message: srvL('🛠️ DISM + SFC avviato in terminale amministratore (accetta UAC)', '🛠️ DISM + SFC launched in elevated terminal (accept UAC)') };
  }

  const externalMap = {
    open_battery_settings: 'ms-settings:powersleep',
    open_startup: 'ms-settings:startupapps',
    open_storage: 'ms-settings:storagesense'
  };
  if (externalMap[tool]) {
    const c = spawn('cmd.exe', ['/c', 'start', '', externalMap[tool]], { detached: true, stdio: 'ignore', windowsHide: true });
    c.unref();
    return { ok: true, message: srvL('⚙️ Impostazioni Windows aperte!', '⚙️ Windows Settings opened!') };
  }

  const exeMap = {
    open_taskmgr:  { cmd: 'taskmgr.exe',  args: [], msg: '📈 Task Manager opened' },
    open_resmon:   { cmd: 'resmon.exe',   args: [], msg: '📊 Resource Monitor opened' },
    open_cleanmgr: { cmd: 'cleanmgr.exe', args: [], msg: '🧼 Disk Cleanup (cleanmgr) opened' },
    open_defrag:   { cmd: 'dfrgui.exe',   args: [], msg: '⚡ Optimize Drives (dfrgui) opened' },
    open_diskmgmt: { cmd: 'mmc.exe',      args: ['diskmgmt.msc'], msg: '💽 Disk Management & Partitions opened' },
    open_desktop:  { cmd: 'explorer.exe', args: [USER_DESKTOP_DIR], msg: '📂 Desktop opened' }
  };
  if (exeMap[tool]) {
    const item = exeMap[tool];
    const c = spawn(item.cmd, item.args, { detached: true, stdio: 'ignore' });
    c.unref();
    return { ok: true, message: item.msg };
  }
  return { ok: false, error: 'Unknown tool' };
}


// ============================================================================
// ONEGUI WEB ENGINE (Scanner .ahk, Conflitti, Rebind, Edit Desc, AHK Bridge)
// ============================================================================
const ONEGUI_CONFIG_INI = path.join(CONFIG_DIR, 'Config.ini');
const ONEGUI_STATS_INI  = path.join(CONFIG_DIR, 'HotkeyStats.ini');
const AHK_CMD_FILE      = path.join(CONFIG_DIR, '.ahk_cmd.json');
const ONEGUI_EXCLUSIONS = new Set(['TillaGoto.ahk', 'Toolbar.ahk', 'WindowSpy.ahk', 'Launcher.ahk']);
const pendingAhkCaptures = new Map();

function sendAhkBridgeCommand(payloadObj) {
  const id = payloadObj.id || uid();
  const data = { ...payloadObj, id, ts: Date.now() };
  try {
    fs.writeFileSync(AHK_CMD_FILE, JSON.stringify(data), 'utf8');
    return { ok: true, id };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function readTextAutoEncoding(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) {
    return { text: buf.slice(2).toString('utf16le'), encoding: 'utf16le' };
  }
  if (buf.length >= 2 && buf[0] === 0xFE && buf[1] === 0xFF) {
    const swapped = Buffer.alloc(buf.length - 2);
    for (let i = 2; i + 1 < buf.length; i += 2) {
      swapped[i - 2] = buf[i + 1];
      swapped[i - 1] = buf[i];
    }
    return { text: swapped.toString('utf16le'), encoding: 'utf16le' };
  }
  let zeroEven = 0, zeroOdd = 0;
  const sample = Math.min(buf.length, 64);
  for (let i = 0; i < sample; i++) {
    if (buf[i] === 0) { if (i % 2 === 1) zeroOdd++; else zeroEven++; }
  }
  if (sample >= 8 && zeroOdd > sample / 4 && zeroEven === 0) {
    return { text: buf.toString('utf16le'), encoding: 'utf16le' };
  }
  return { text: buf.toString('utf8').replace(/^\uFEFF/, ''), encoding: 'utf8' };
}

function readSimpleIni(filePath) {
  const sections = {};
  if (!fs.existsSync(filePath)) return sections;
  let cur = '';
  const { text: raw } = readTextAutoEncoding(filePath);
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith(';')) continue;
    const sec = t.match(/^\[([^\]]+)\]$/);
    if (sec) {
      cur = sec[1].trim();
      if (!sections[cur]) sections[cur] = {};
      continue;
    }
    const eq = line.indexOf('=');
    if (eq > 0 && cur) {
      const k = line.slice(0, eq).trim();
      const v = line.slice(eq + 1).trim();
      sections[cur][k] = v;
    }
  }
  return sections;
}

function writeIniSectionUpdates(filePath, sectionUpdates) {
  let wasUtf16 = false;
  if (fs.existsSync(filePath)) {
    try { wasUtf16 = readTextAutoEncoding(filePath).encoding === 'utf16le'; } catch {}
  }
  const existing = readSimpleIni(filePath);
  for (const [secName, kv] of Object.entries(sectionUpdates)) {
    if (!existing[secName]) existing[secName] = {};
    for (const [k, v] of Object.entries(kv)) {
      if (v === null || v === undefined) delete existing[secName][k];
      else existing[secName][k] = String(v);
    }
  }
  const chunks = [];
  for (const [secName, kv] of Object.entries(existing)) {
    chunks.push(`[${secName}]`);
    for (const [k, v] of Object.entries(kv)) chunks.push(`${k}=${v}`);
    chunks.push('');
  }
  const outText = chunks.join('\r\n');
  if (wasUtf16) {
    const bom = Buffer.from([0xFF, 0xFE]);
    fs.writeFileSync(filePath, Buffer.concat([bom, Buffer.from(outText, 'utf16le')]));
  } else {
    fs.writeFileSync(filePath, outText, 'utf8');
  }
}

function oneGuiFormatContext(expr) {
  const e = String(expr || '').trim();
  if (!e) return 'Global';
  if (e.includes('Code.exe')) return 'VS Code';
  if (e.includes('CabinetWClass') && e.includes('#32770')) return 'Explorer/Dialog';
  if (e.includes('CabinetWClass')) return 'Explorer';
  if (e.includes('chrome.exe') && /obs/i.test(e)) return 'Chrome (OBS)';
  if (e.includes('chrome.exe')) return 'Chrome';
  if (e.includes('Obsidian.exe')) return 'Obsidian';
  if (e.includes('MouseIsOverTaskbar')) return 'Taskbar';
  if (e.includes('!ProcessExist') && /obs/i.test(e)) return 'No OBS';
  return e.length > 20 ? `${e.slice(0, 18)}..` : e;
}

const ONEGUI_KEY_ALIASES = {
  esc: 'escape', del: 'delete', ins: 'insert', return: 'enter', bs: 'backspace',
  wheelup: 'scrollup', wheeldown: 'scrolldown', mbutton: 'mclick', lbutton: 'lclick',
  rbutton: 'rclick', numpadadd: 'numpad+', numpadsub: 'numpad-', numpaddiv: 'numpad/',
  numpadmult: 'numpad*', numpaddot: 'numpad.', spazio: 'space'
};

function oneGuiNormKey(k) {
  const s = String(k || '').trim().toLowerCase();
  return ONEGUI_KEY_ALIASES[s] || s;
}

function oneGuiCanonicalizeRaw(hkRaw) {
  const raw = String(hkRaw || '').trim();
  if (raw.startsWith('hs:')) return 'hs:' + raw.slice(3).trim().toLowerCase();
  if (raw.includes('&')) {
    const parts = raw.split('&');
    return `${oneGuiNormKey(parts[0])}&${oneGuiNormKey(parts[1] || '')}`;
  }
  let hasCtrl = false, hasAlt = false, hasShift = false, hasWin = false;
  let i = 0;
  while (i < raw.length - 1) {
    const ch = raw[i];
    if (ch === '^') hasCtrl = true;
    else if (ch === '!') hasAlt = true;
    else if (ch === '+') hasShift = true;
    else if (ch === '#') hasWin = true;
    else if ('<>*~$ '.includes(ch)) { /* skip prefix */ }
    else break;
    i++;
  }
  const keyNorm = oneGuiNormKey(raw.slice(i));
  return `${hasCtrl ? 'ctrl+' : ''}${hasAlt ? 'alt+' : ''}${hasShift ? 'shift+' : ''}${hasWin ? 'win+' : ''}${keyNorm}`;
}

function oneGuiFormatDisplay(hkRaw) {
  const raw = String(hkRaw || '').trim();
  if (raw.startsWith('hs:')) return `[HS] ${raw.slice(3)}`;
  let s = raw;
  let prefix = '';
  if (s.includes('~')) { prefix += '(~) '; s = s.replace(/~/g, ''); }
  if (s.includes('*')) { prefix += '* '; s = s.replace(/\*/g, ''); }
  s = s.replace(/\$/g, '');
  if (s.includes('&')) {
    const [a, b] = s.split('&').map(x => x.trim());
    return `${prefix}${a} & ${b}`;
  }
  const mods = [];
  let i = 0;
  while (i < s.length - 1) {
    const ch = s[i];
    const nxt = s[i + 1];
    if ((ch === '<' || ch === '>') && '^!+#'.includes(nxt)) {
      const side = ch === '<' ? 'L-' : 'R-';
      if (nxt === '^') mods.push(`${side}Ctrl`);
      else if (nxt === '!') mods.push(`${side}Alt`);
      else if (nxt === '+') mods.push(`${side}Shift`);
      else if (nxt === '#') mods.push(`${side}Win`);
      i += 2; continue;
    }
    if (ch === '^') mods.push('Ctrl');
    else if (ch === '!') mods.push('Alt');
    else if (ch === '+') mods.push('Shift');
    else if (ch === '#') mods.push('Win');
    else break;
    i++;
  }
  let keyPart = s.slice(i).trim();
  const prettyKeys = {
    wheelup: 'ScrollUp', wheeldown: 'ScrollDown', mbutton: 'MClick', lbutton: 'LClick',
    rbutton: 'RClick', esc: 'Esc', escape: 'Esc', space: 'Space', enter: 'Enter',
    backspace: 'Backspace', left: 'Left', right: 'Right', up: 'Up', down: 'Down',
    numpadadd: 'Numpad+', numpadsub: 'Numpad-', numpaddiv: 'Numpad/', numpadmult: 'Numpad*', numpaddot: 'Numpad.'
  };
  const lowK = keyPart.toLowerCase();
  if (prettyKeys[lowK]) keyPart = prettyKeys[lowK];
  else if (keyPart.length === 1) keyPart = keyPart.toUpperCase();
  return prefix + (mods.length ? `${mods.join('+')}+` : '') + keyPart;
}

function oneGuiHumanToAhkRaw(str) {
  const s = String(str || '').trim();
  if (!s) return '';
  if (/^[\^!#<>~*$]/.test(s) && !s.includes('+')) return s;
  const revKeyMap = {
    scrollup: 'WheelUp', scrolldown: 'WheelDown', mclick: 'MButton', lclick: 'LButton', rclick: 'RButton',
    esc: 'Esc', escape: 'Esc', space: 'Space', spazio: 'Space', enter: 'Enter', backspace: 'BackSpace',
    left: 'Left', right: 'Right', up: 'Up', down: 'Down',
    'numpad+': 'NumpadAdd', 'numpad-': 'NumpadSub', 'numpad/': 'NumpadDiv', 'numpad*': 'NumpadMult', 'numpad.': 'NumpadDot'
  };
  let mods = '';
  let keyPart = '';
  for (const part of s.split('+')) {
    const rawTok = part.trim();
    const tok = rawTok.toLowerCase();
    if (!tok) continue;
    if (tok === 'ctrl' || tok === 'control') mods += '^';
    else if (tok === 'alt') mods += '!';
    else if (tok === 'shift') mods += '+';
    else if (tok === 'win' || tok === 'lwin' || tok === 'rwin') mods += '#';
    else keyPart = revKeyMap[tok] || (tok.length === 1 ? tok : rawTok);
  }
  return keyPart ? (mods + keyPart) : '';
}

function oneGuiExtractComment(line, searchFromIdx = 0) {
  const tail = line.slice(searchFromIdx);
  const m = tail.match(/\s+;(.*)$/);
  return m ? m[1].trim() : '';
}

function oneGuiExtractHotstringBody(line, afterIdx) {
  let tail = line.slice(afterIdx);
  tail = tail.replace(/\s+;.*$/, '').trim();
  return tail.length > 75 ? `${tail.slice(0, 72)}...` : tail;
}

const ONEGUI_IGNORED_DIRS = new Set(['.git', 'config', 'webui', 'docs', 'node_modules', 'assets']);

function oneGuiGetSuiteScriptPaths() {
  const paths = [];
  const mainFile = path.join(SUITE_DIR, 'Main.ahk');
  if (fs.existsSync(mainFile)) paths.push(mainFile);
  const dirsToScan = ['core', 'modules', 'private'];
  try {
    for (const ent of fs.readdirSync(SUITE_DIR, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const low = ent.name.toLowerCase();
      if (ONEGUI_IGNORED_DIRS.has(low) || dirsToScan.includes(low)) continue;
      dirsToScan.push(ent.name);
    }
  } catch {}
  for (const sub of dirsToScan) {
    const dir = path.join(SUITE_DIR, sub);
    if (!fs.existsSync(dir)) continue;
    try {
      const files = fs.readdirSync(dir)
        .filter(f => f.toLowerCase().endsWith('.ahk') && !f.toLowerCase().endsWith('.example.ahk') && !ONEGUI_EXCLUSIONS.has(f))
        .sort((a, b) => a.localeCompare(b));
      for (const f of files) paths.push(path.join(dir, f));
    } catch {}
  }
  return paths;
}

function oneGuiGetFolderInfo(fullPath) {
  const dir = path.dirname(fullPath);
  const rel = path.relative(SUITE_DIR, dir).replace(/\\/g, '/');
  if (!rel || rel === '.') return { key: '0_root', label: 'Root', fullDir: dir };
  const labelMap = { core: 'Core', modules: 'Modules', private: 'Private' };
  const ordMap = { core: '1_', modules: '2_', private: '3_' };
  const low = rel.toLowerCase();
  return {
    key: (ordMap[low] || '4_') + low,
    label: labelMap[low] || rel,
    fullDir: dir
  };
}

function oneGuiParseScriptFile(filePath, moduleName, folderLabel, statsMap) {
  let currentGroup = 'General';
  let currentContext = 'Global';
  const list = [];
  let raw = '';
  try { raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''); } catch { return list; }
  const lines = raw.split(/\r?\n/);

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNum = idx + 1;
    const line = lines[idx];
    const trimmed = line.trim();
    if (!trimmed) continue;

    const disMatch = line.match(/^(\s*);;;[ \t]*(.+)$/);
    let isEnabled = true;
    let parseLine = line;
    if (disMatch) {
      const cand = disMatch[2];
      if (cand.includes('::') && !cand.includes(';;;')) {
        isEnabled = false;
        parseLine = disMatch[1] + cand;
      } else {
        continue;
      }
    } else {
      if (trimmed.startsWith(';')) {
        const gm = trimmed.match(/^;\s*GROUP:\s*(.+)$/i);
        if (gm) currentGroup = gm[1].trim();
        continue;
      }
      if (/^#HotIf\s*$/i.test(trimmed)) {
        currentContext = 'Global';
        continue;
      }
      const hotIfM = trimmed.match(/^#HotIf\s+(.+)$/i);
      if (hotIfM) {
        currentContext = oneGuiFormatContext(hotIfM[1].replace(/\s+;.*$/, '').trim());
        continue;
      }
      if (line.includes(';;;')) continue;
    }

    let hkRaw = '', hkTrigger = '', isHS = false, info = '', hsBody = '';
    const hsm = parseLine.match(/^\s*:([*?!0-9a-zA-Z]*):([^:]+)::/);
    if (hsm) {
      isHS = true;
      hkTrigger = hsm[2];
      hkRaw = 'hs:' + hkTrigger;
      const afterIdx = hsm[0].length;
      info = oneGuiExtractComment(parseLine, afterIdx);
      hsBody = oneGuiExtractHotstringBody(parseLine, afterIdx);
      if (!info) info = hsBody ? `Expands → ${hsBody}` : 'Auto hotstring';
    } else {
      const hkm = parseLine.match(/^\s*([^;\s"':()=\[\]{},.]+?(?:\s*&\s*[^;\s"':()=\[\]{},.]+)?)::/);
      if (hkm) {
        hkRaw = hkm[1].trim();
        hkTrigger = hkRaw;
        info = oneGuiExtractComment(parseLine, hkm[0].length);
      }
    }

    if (hkRaw) {
      const hkCanonTmp = oneGuiCanonicalizeRaw(hkRaw);
      const uses = parseInt(statsMap[hkRaw] || statsMap[hkRaw.toLowerCase()] || statsMap['__c:' + hkCanonTmp] || '0', 10) || 0;
      list.push({
        id: `${moduleName}:${lineNum}`,
        hk_raw: hkRaw,
        hk_trigger: hkTrigger,
        hk_canonical: oneGuiCanonicalizeRaw(hkRaw),
        hk_display: oneGuiFormatDisplay(hkRaw),
        hs_body: hsBody,
        isHotstring: isHS,
        enabled: isEnabled,
        dupStatus: '',
        info: info || '(No description)',
        rawInfo: info,
        lineNum,
        group: currentGroup,
        context: currentContext,
        moduleName,
        folderLabel,
        filePath,
        uses
      });
    }
  }
  return list;
}

function getOneGuiSnapshot() {
  const statsIni = readSimpleIni(ONEGUI_STATS_INI);
  const rawStatsSec = statsIni.Stats || statsIni.stats || {};
  const statsMap = {};
  for (const [k, v] of Object.entries(rawStatsSec)) {
    const n = parseInt(v, 10) || 0;
    if (!n) continue;
    statsMap[k] = Math.max(statsMap[k] || 0, n);
    statsMap[k.toLowerCase()] = Math.max(statsMap[k.toLowerCase()] || 0, n);
    const ck = oneGuiCanonicalizeRaw(k);
    if (ck) statsMap['__c:' + ck] = Math.max(statsMap['__c:' + ck] || 0, n);
  }
  const cfgIni = readSimpleIni(ONEGUI_CONFIG_INI);
  const ogSec = cfgIni.OneGui || {};
  const collapsedSec = cfgIni.CollapsedGroups || {};

  const collapsed = {};
  for (const [k, v] of Object.entries(collapsedSec)) {
    if (v === '1') collapsed[k] = true;
  }

  const prefs = {
    treeSort: Math.max(1, Math.min(6, parseInt(ogSec.TreeSort || '1', 10) || 1)),
    cmdSort: Math.max(1, Math.min(8, parseInt(ogSec.CmdSort || '1', 10) || 1)),
    cmdSortDesc: ogSec.CmdSortDesc === '1',
    groupView: ogSec.GroupView !== '0'
  };

  const scriptPaths = oneGuiGetSuiteScriptPaths();
  const entries = [];
  const foldersMap = new Map();
  let totalScripts = 0;
  let totalAllUses = 0;

  for (const fullPath of scriptPaths) {
    const fileName = path.basename(fullPath);
    const moduleName = path.basename(fullPath, '.ahk');
    const fInfo = oneGuiGetFolderInfo(fullPath);
    const parsed = oneGuiParseScriptFile(fullPath, moduleName, fInfo.label, statsMap);
    if (parsed.length === 0 && (fInfo.label === 'Core' || fInfo.label === 'Root')) continue;

    totalScripts++;
    let mtime = 0;
    try { mtime = fs.statSync(fullPath).mtimeMs; } catch {}
    const fileUses = parsed.reduce((acc, e) => acc + e.uses, 0);
    totalAllUses += fileUses;

    if (!foldersMap.has(fInfo.key)) {
      foldersMap.set(fInfo.key, {
        key: fInfo.key,
        label: fInfo.label,
        fullDir: fInfo.fullDir,
        scripts: [],
        entryCount: 0,
        totalUses: 0,
        latestMod: 0
      });
    }
    const fObj = foldersMap.get(fInfo.key);
    fObj.scripts.push({
      key: `file_${fInfo.label.toLowerCase()}_${moduleName}`,
      name: moduleName,
      fileName,
      fullPath,
      folderLabel: fInfo.label,
      entryCount: parsed.length,
      totalUses: fileUses,
      mtime
    });
    fObj.entryCount += parsed.length;
    fObj.totalUses += fileUses;
    if (mtime > fObj.latestMod) fObj.latestMod = mtime;

    for (const e of parsed) entries.push(e);
  }

  // Analisi conflitti solo tra comandi ATTIVI (quelli disabilitati non generano falsi conflitti)
  const byCanonCtx = new Map();
  const byCanon = new Map();
  let disabledCount = 0;
  for (const e of entries) {
    if (e.enabled === false) { disabledCount++; continue; }
    const ck = `${e.hk_canonical}|${e.context}`;
    if (!byCanonCtx.has(ck)) byCanonCtx.set(ck, []);
    byCanonCtx.get(ck).push(e);

    if (!byCanon.has(e.hk_canonical)) byCanon.set(e.hk_canonical, []);
    byCanon.get(e.hk_canonical).push(e);
  }

  let conflictsCount = 0;
  let overlapsCount = 0;
  for (const e of entries) {
    if (e.enabled === false) { e.dupStatus = ''; continue; }
    const ck = `${e.hk_canonical}|${e.context}`;
    if ((byCanonCtx.get(ck) || []).length > 1) {
      e.dupStatus = 'conflict';
      conflictsCount++;
    } else if ((byCanon.get(e.hk_canonical) || []).length > 1) {
      e.dupStatus = 'overlap';
      overlapsCount++;
    } else {
      e.dupStatus = '';
    }
  }

  return {
    ok: true,
    entries,
    folders: Array.from(foldersMap.values()),
    conflictsCount,
    overlapsCount,
    disabledCount,
    totalScripts,
    totalAllUses,
    prefs,
    collapsed
  };
}

function isInsideSuiteDir(targetPath) {
  try {
    const resTarget = path.resolve(String(targetPath || ''));
    const resSuite = path.resolve(SUITE_DIR);
    return resTarget.toLowerCase().startsWith(resSuite.toLowerCase()) && resTarget.toLowerCase().endsWith('.ahk');
  } catch { return false; }
}

function oneGuiEditDescription(filePath, lineNum, newDesc) {
  if (!isInsideSuiteDir(filePath) || !fs.existsSync(filePath)) return { ok: false, error: srvL('File .ahk non valido', 'Invalid .ahk file') };
  const { text: raw } = readTextAutoEncoding(filePath);
  const lines = raw.split(/\r?\n/);
  const idx = Number(lineNum) - 1;
  if (idx < 0 || idx >= lines.length) return { ok: false, error: srvL('Numero riga non valido', 'Invalid line number') };

  const oldLine = lines[idx];
  let searchStart = oldLine.indexOf('::') + 2;
  const hsm = oldLine.match(/^\s*:[^:]*:[^:]+::/);
  if (hsm) searchStart = hsm[0].length;
  if (searchStart < 2) return { ok: false, error: srvL('Riga hotkey non riconosciuta', 'Unrecognized hotkey line') };

  const tail = oldLine.slice(searchStart);
  const cm = tail.match(/\s+;.*$/);
  const cleanDesc = String(newDesc || '').replace(/[\r\n]+/g, ' ').trim();
  if (cm) {
    const prefix = oldLine.slice(0, searchStart + cm.index).trimEnd();
    lines[idx] = cleanDesc ? `${prefix} ; ${cleanDesc}` : prefix;
  } else {
    lines[idx] = cleanDesc ? `${oldLine.trimEnd()} ; ${cleanDesc}` : oldLine.trimEnd();
  }

  fs.writeFileSync(filePath, lines.join('\r\n'), 'utf8');
  sendAhkBridgeCommand({ action: 'refresh_mtime', filePath });
  return { ok: true, snapshot: getOneGuiSnapshot() };
}

function oneGuiRebindLine(filePath, lineNum, newCombo, isHotstring) {
  if (!isInsideSuiteDir(filePath) || !fs.existsSync(filePath)) return { ok: false, error: srvL('File .ahk non valido', 'Invalid .ahk file') };
  const val = String(newCombo || '').trim();
  if (!val) return { ok: false, error: srvL('Scorciatoia vuota', 'Empty shortcut') };

  const { text: raw } = readTextAutoEncoding(filePath);
  const lines = raw.split(/\r?\n/);
  const idx = Number(lineNum) - 1;
  if (idx < 0 || idx >= lines.length) return { ok: false, error: srvL('Numero riga non valido', 'Invalid line number') };
  const oldLine = lines[idx];

  if (isHotstring) {
    if (val.includes(':')) return { ok: false, error: "Il trigger di una hotstring non può contenere ':'" };
    const m = oldLine.match(/^(\s*:[*?!0-9a-zA-Z]*:)([^:]+)(::.*)$/);
    if (!m) return { ok: false, error: srvL('Riga hotstring non riconosciuta', 'Unrecognized hotstring line') };
    lines[idx] = `${m[1]}${val}${m[3]}`;
  } else {
    const newRaw = oneGuiHumanToAhkRaw(val);
    if (!newRaw) return { ok: false, error: srvL(`Combinazione non riconosciuta: ${val}`, `Unrecognized key combo: ${val}`) };
    const m = oldLine.match(/^(\s*)([^;\s"':()=\[\]{},.]+?(?:\s*&\s*[^;\s"':()=\[\]{},.]+)?)(::.*)$/);
    if (!m) return { ok: false, error: srvL('Riga hotkey non riconosciuta', 'Unrecognized hotkey line') };
    lines[idx] = `${m[1]}${newRaw}${m[3]}`;
  }

  fs.writeFileSync(filePath, lines.join('\r\n'), 'utf8');
  sendAhkBridgeCommand({ action: 'refresh_mtime', filePath });
  return { ok: true, snapshot: getOneGuiSnapshot() };
}

function oneGuiToggleLine(filePath, lineNum, wantEnabled) {
  if (!isInsideSuiteDir(filePath) || !fs.existsSync(filePath)) return { ok: false, error: srvL('File .ahk non valido', 'Invalid .ahk file') };
  const { text: raw } = readTextAutoEncoding(filePath);
  const lines = raw.split(/\r?\n/);
  const idx = Number(lineNum) - 1;
  if (idx < 0 || idx >= lines.length) return { ok: false, error: srvL('Numero riga non valido', 'Invalid line number') };

  const cur = lines[idx];
  const disMatch = cur.match(/^(\s*);;;[ \t]*(.*)$/);
  const rawBody = disMatch ? disMatch[2] : cur;
  if (!rawBody.includes('::')) return { ok: false, error: srvL('Riga hotkey non valida', 'Invalid hotkey line') };

  if (wantEnabled) {
    lines[idx] = disMatch ? (disMatch[1] + disMatch[2]) : cur;
  } else if (!disMatch) {
    lines[idx] = `;;; ${cur}`;
  }

  fs.writeFileSync(filePath, lines.join('\r\n'), 'utf8');
  sendAhkBridgeCommand({ action: 'refresh_mtime', filePath });
  return { ok: true, enabled: Boolean(wantEnabled), snapshot: getOneGuiSnapshot() };
}

function oneGuiDisableLine(filePath, lineNum) {
  return oneGuiToggleLine(filePath, lineNum, false);
}


function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 8e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${HOST}:${PORT}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  try {
    if (method === 'GET' && pathname === '/api/ping') return sendJson(res, 200, { ok: true, version: VERSION, pid: process.pid, seq: eventSeq });
    if (method === 'POST' && pathname === '/api/shutdown') { sendJson(res, 200, { ok: true }); setTimeout(() => process.exit(0), 100); return; }

    if (method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });
      res.write(`data: ${JSON.stringify({ type: 'connected', seq: eventSeq })}\n\n`);
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }
    if (method === 'GET' && pathname === '/api/pending-event') {
      const since = parseInt(parsedUrl.searchParams.get('since') || '0', 10);
      if (lastEvent && lastEvent.seq > since && (Date.now() - lastEvent.ts) < 12000) return sendJson(res, 200, { ok: true, event: lastEvent });
      return sendJson(res, 200, { ok: true, event: null, seq: eventSeq });
    }
    if (method === 'POST' && pathname === '/api/event') {
      const evt = dispatchHubEvent(await readJsonBody(req));
      return sendJson(res, 200, { ok: true, seq: evt.seq });
    }
    if (method === 'POST' && pathname === '/api/hub/notify') {
      const b = await readJsonBody(req);
      const category = String(b.category || 'general');
      const force = Boolean(b.force);
      if (!force && !isNotificationAllowed(category)) {
        return sendJson(res, 200, { ok: true, suppressed: true });
      }
      const r = sendAhkBridgeCommand({
        action: 'notify',
        title: String(b.title || 'InfaHub-AHK'),
        body: String(b.body || ''),
        app: String(b.app || 'focus'),
        category,
        force
      });
      return sendJson(res, 200, r);
    }
    if (method === 'POST' && pathname === '/api/hub/test-toast') {
      const b = await readJsonBody(req);
      const r = sendAhkBridgeCommand({
        action: 'toast',
        message: String(b.message || srvL('⚡ Esempio di Toast InfaHub-AHK!', '⚡ Sample InfaHub-AHK Toast!')),
        force: true
      });
      return sendJson(res, 200, r);
    }
    if (method === 'POST' && pathname === '/api/sounds/play') {
      const b = await readJsonBody(req);
      playFallbackSystemBeep(String(b.kind || 'update'), Boolean(b.force), b.overrideCfg || null);
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'GET' && pathname === '/api/hub/ahk-status') {
      const running = ahkRuntimeState.running && (Date.now() - ahkRuntimeState.lastSeenAt) < 14000;
      return sendJson(res, 200, { ok: true, running, suspended: running ? Boolean(ahkRuntimeState.suspended) : false });
    }
    if (method === 'POST' && pathname === '/api/hub/ahk-status') {
      const b = await readJsonBody(req);
      const prevRun = ahkRuntimeState.running;
      const prevSusp = ahkRuntimeState.suspended;
      ahkRuntimeState.running = b.running !== false;
      ahkRuntimeState.suspended = Boolean(b.suspended);
      ahkRuntimeState.lastSeenAt = ahkRuntimeState.running ? Date.now() : 0;
      if (prevRun !== ahkRuntimeState.running || prevSusp !== ahkRuntimeState.suspended) {
        broadcastAhkStatus();
      }
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'POST' && pathname === '/api/hub/suspend') {
      const b = await readJsonBody(req);
      const running = ahkRuntimeState.running && (Date.now() - ahkRuntimeState.lastSeenAt) < 14000;
      if (!running) {
        return sendJson(res, 200, { ok: false, offline: true, error: srvL('InfaHub-AHK non è in esecuzione.', 'InfaHub-AHK is not running.') });
      }
      const mode = String(b.mode || 'toggle');
      const cmd = mode === 'toggle'
        ? { action: 'toggle_suspend' }
        : { action: 'set_suspend', suspended: mode === 'on' };
      const r = sendAhkBridgeCommand(cmd);
      return sendJson(res, 200, { ...r, pending: true });
    }
    if (method === 'POST' && pathname === '/api/hub/start-ahk') {
      const mainAhk = path.join(SUITE_DIR, 'Main.ahk');
      if (!fs.existsSync(mainAhk)) return sendJson(res, 404, { ok: false, error: 'Main.ahk not found' });
      try {
        const c = spawn('cmd.exe', ['/c', 'start', '', mainAhk], { cwd: SUITE_DIR, detached: true, stdio: 'ignore', windowsHide: true });
        c.unref();
        return sendJson(res, 200, { ok: true });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: err.message });
      }
    }
    if (method === 'POST' && pathname === '/api/hub/focus-window') {
      const b = await readJsonBody(req);
      const r = sendAhkBridgeCommand({
        action: 'focus_hub',
        app: String(b.app || 'focus')
      });
      return sendJson(res, 200, r);
    }

    if (method === 'GET' && pathname === '/api/productivity') return sendJson(res, 200, loadProdData());
    if (method === 'POST' && pathname === '/api/lists') {
      const b = await readJsonBody(req), data = loadProdData();
      const item = { id: uid(), name: String(b.name || 'Nuova Lista').trim(), icon: String(b.icon || '📋').trim(), color: String(b.color || '#7c8cff') };
      data.lists.push(item); saveProdData(data); return sendJson(res, 200, { ok: true, list: item, data });
    }
    if (method === 'PUT' && pathname.startsWith('/api/lists/')) {
      const id = pathname.slice('/api/lists/'.length), b = await readJsonBody(req), data = loadProdData();
      const target = data.lists.find(l => l.id === id); if (!target) return sendJson(res, 404, { ok: false });
      if (b.name !== undefined) target.name = String(b.name).trim() || target.name;
      if (b.icon !== undefined) target.icon = String(b.icon).trim() || target.icon;
      if (b.color !== undefined) target.color = String(b.color);
      saveProdData(data); return sendJson(res, 200, { ok: true, list: target, data });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/lists/')) {
      const id = pathname.slice('/api/lists/'.length), data = loadProdData();
      if (data.lists.length <= 1) return sendJson(res, 400, { ok: false, error: srvL('Serve almeno una lista', 'At least one list is required') });
      data.lists = data.lists.filter(l => l.id !== id); data.tasks = data.tasks.filter(t => t.listId !== id);
      saveProdData(data); return sendJson(res, 200, { ok: true, data });
    }
    if (method === 'POST' && pathname === '/api/tasks') {
      const b = await readJsonBody(req), data = loadProdData();
      const defaultList = data.lists[0] ? data.lists[0].id : 'generale';
      const task = {
        id: uid(), listId: b.listId && data.lists.some(l => l.id === b.listId) ? b.listId : defaultList,
        title: String(b.title || '').trim(), notes: String(b.notes || ''),
        status: ['todo', 'doing', 'done'].includes(b.status) ? b.status : 'todo',
        priority: ['high', 'medium', 'low'].includes(b.priority) ? b.priority : 'medium',
        dueDate: String(b.dueDate || ''), recurrence: ['none', 'daily', 'weekly', 'monthly'].includes(b.recurrence) ? b.recurrence : 'none',
        tags: Array.isArray(b.tags) ? b.tags.filter(Boolean) : [], url: String(b.url || '').trim(),
        subtasks: Array.isArray(b.subtasks) ? b.subtasks : [], order: Date.now(), createdAt: todayISO(), completedAt: null
      };
      if (!task.title) return sendJson(res, 400, { ok: false, error: srvL('Titolo richiesto', 'Title is required') });
      data.tasks.unshift(task); saveProdData(data); return sendJson(res, 200, { ok: true, task, data });
    }
    if (method === 'PUT' && pathname.startsWith('/api/tasks/')) {
      const id = pathname.slice('/api/tasks/'.length), b = await readJsonBody(req), data = loadProdData();
      const task = data.tasks.find(t => t.id === id); if (!task) return sendJson(res, 404, { ok: false });
      const wasDone = task.status === 'done';
      for (const k of ['listId', 'title', 'notes', 'status', 'priority', 'dueDate', 'recurrence', 'tags', 'url', 'subtasks', 'order']) if (b[k] !== undefined) task[k] = b[k];
      const isNowDone = task.status === 'done';
      task.completedAt = isNowDone ? (task.completedAt || todayISO()) : null;
      let spawned = null;
      if (!wasDone && isNowDone && task.recurrence && task.recurrence !== 'none') {
        spawned = { ...JSON.parse(JSON.stringify(task)), id: uid(), status: 'todo', dueDate: addRecurrenceDate(task.dueDate || todayISO(), task.recurrence), subtasks: (task.subtasks || []).map(st => ({ id: uid(), text: st.text, done: false })), createdAt: todayISO(), completedAt: null, order: Date.now() };
        data.tasks.unshift(spawned);
      }
      saveProdData(data); return sendJson(res, 200, { ok: true, task, spawned, data });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/tasks/')) {
      const id = pathname.slice('/api/tasks/'.length), data = loadProdData();
      data.tasks = data.tasks.filter(t => t.id !== id); saveProdData(data); return sendJson(res, 200, { ok: true, data });
    }
    if (method === 'POST' && pathname === '/api/tasks/clean-done') {
      const b = await readJsonBody(req), data = loadProdData(), before = data.tasks.length;
      data.tasks = data.tasks.filter(t => !(t.status === 'done' && (!b.listId || t.listId === b.listId)));
      saveProdData(data); return sendJson(res, 200, { ok: true, removed: before - data.tasks.length, data });
    }
    if (method === 'POST' && pathname === '/api/watchlist') {
      const b = await readJsonBody(req), data = loadProdData();
      const item = { id: uid(), title: String(b.title || '').trim(), url: String(b.url || '').trim(), category: String(b.category || 'Studio'), priority: ['high', 'medium', 'low'].includes(b.priority) ? b.priority : 'medium', dueDate: String(b.dueDate || ''), notes: String(b.notes || ''), done: Boolean(b.done), createdAt: todayISO() };
      if (!item.title) return sendJson(res, 400, { ok: false, error: srvL('Titolo richiesto', 'Title is required') });
      data.watchlist.unshift(item); saveProdData(data); return sendJson(res, 200, { ok: true, item, data });
    }
    if (method === 'PUT' && pathname.startsWith('/api/watchlist/')) {
      const id = pathname.slice('/api/watchlist/'.length), b = await readJsonBody(req), data = loadProdData();
      const item = data.watchlist.find(w => w.id === id); if (!item) return sendJson(res, 404, { ok: false });
      for (const k of ['title', 'url', 'category', 'priority', 'dueDate', 'notes', 'done']) if (b[k] !== undefined) item[k] = b[k];
      saveProdData(data); return sendJson(res, 200, { ok: true, item, data });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/watchlist/')) {
      const id = pathname.slice('/api/watchlist/'.length), data = loadProdData();
      data.watchlist = data.watchlist.filter(w => w.id !== id); saveProdData(data); return sendJson(res, 200, { ok: true, data });
    }
    if (method === 'POST' && pathname === '/api/watchlist/clean-done') {
      const data = loadProdData(), before = data.watchlist.length;
      data.watchlist = data.watchlist.filter(w => !w.done); saveProdData(data); return sendJson(res, 200, { ok: true, removed: before - data.watchlist.length, data });
    }

    if (method === 'GET' && pathname === '/api/focus') {
      return sendJson(res, 200, buildFocusPayload(getFocusState()));
    }
    if (method === 'POST' && pathname === '/api/focus/timer/start') {
      const b = await readJsonBody(req);
      const data = getFocusState();
      const nowMs = Date.now();
      const t = data.activeTimer;
      const isResume = Boolean(t && !t.running && t.accumulatedSec > 0 && (!b.forceNew));

      if (isResume) {
        t.running = true;
        t.segmentStartedAt = nowMs;
        if (b.category !== undefined) t.category = String(b.category);
        if (b.taskId !== undefined) t.taskId = String(b.taskId);
        if (b.taskTitle !== undefined) t.taskTitle = String(b.taskTitle);
        if (b.note !== undefined) t.note = String(b.note);
        saveFocusData(data);
        return sendJson(res, 200, { ok: true, resumed: true, sound: 'resume', data: buildFocusPayload(data) });
      }

      const engine = b.engine === 'stopwatch' ? 'stopwatch' : 'countdown';
      const phase = b.phase === 'break' ? 'break' : 'focus';
      const targetSec = Math.max(10, Number(b.targetSec) || (t && t.targetSec) || 1500);
      const modeName = String(b.modeName || (t && t.modeName) || (phase === 'break' ? srvL('Riposo', 'Break') : 'Pomodoro'));
      const focusPresetSec = phase === 'focus' ? targetSec : (Number(b.focusPresetSec) || (t && t.focusPresetSec) || 1500);
      const focusPresetName = phase === 'focus' ? modeName : (String(b.focusPresetName || (t && t.focusPresetName) || 'Pomodoro'));

      data.activeTimer = {
        engine,
        phase,
        modeName,
        focusPresetSec,
        focusPresetName,
        targetSec,
        running: true,
        accumulatedSec: 0,
        segmentStartedAt: nowMs,
        startedAtHHMM: nowHHMMServer(),
        category: String(b.category || (t && t.category) || 'Dev'),
        taskId: String(b.taskId ?? (t ? t.taskId : '')),
        taskTitle: String(b.taskTitle ?? (t ? t.taskTitle : '')),
        note: String(b.note ?? (t ? t.note : ''))
      };
      saveFocusData(data);
      return sendJson(res, 200, { ok: true, resumed: false, sound: phase === 'break' ? 'break_start' : 'start_focus', data: buildFocusPayload(data) });
    }
    if (method === 'POST' && pathname === '/api/focus/timer/pause') {
      const data = getFocusState();
      if (data.activeTimer && data.activeTimer.running) {
        data.activeTimer.accumulatedSec = computeActiveElapsedSec(data.activeTimer);
        data.activeTimer.running = false;
        data.activeTimer.segmentStartedAt = 0;
        saveFocusData(data);
      }
      return sendJson(res, 200, { ok: true, sound: 'pause', data: buildFocusPayload(data) });
    }
    if (method === 'POST' && pathname === '/api/focus/timer/select') {
      const b = await readJsonBody(req);
      const data = getFocusState();
      const engine = b.engine === 'stopwatch' ? 'stopwatch' : 'countdown';
      const phase = b.phase === 'break' ? 'break' : 'focus';
      const targetSec = Math.max(10, Number(b.targetSec) || 1500);
      const modeName = String(b.modeName || 'Pomodoro');
      const prev = data.activeTimer;
      data.activeTimer = {
        engine,
        phase,
        modeName,
        focusPresetSec: phase === 'focus' ? targetSec : ((prev && prev.focusPresetSec) || 1500),
        focusPresetName: phase === 'focus' ? modeName : ((prev && prev.focusPresetName) || 'Pomodoro'),
        targetSec,
        running: false,
        accumulatedSec: 0,
        segmentStartedAt: 0,
        startedAtHHMM: '',
        category: String(b.category || (prev && prev.category) || 'Dev'),
        taskId: String(b.taskId ?? (prev ? prev.taskId : '')),
        taskTitle: String(b.taskTitle ?? (prev ? prev.taskTitle : '')),
        note: String(b.note ?? (prev ? prev.note : ''))
      };
      saveFocusData(data);
      return sendJson(res, 200, { ok: true, data: buildFocusPayload(data) });
    }
    if (method === 'POST' && pathname === '/api/focus/timer/skip') {
      const b = await readJsonBody(req);
      const data = getFocusState();
      const t = data.activeTimer;
      if (!t) return sendJson(res, 200, { ok: true, sound: 'skip', data: buildFocusPayload(data) });

      if (t.phase === 'break') {
        // Salta il riposo e prepara subito il prossimo Focus!
        const nextFocusSec = t.focusPresetSec || 1500;
        const nextFocusName = t.focusPresetName || 'Pomodoro';
        data.activeTimer = {
          engine: 'countdown',
          phase: 'focus',
          modeName: nextFocusName,
          focusPresetSec: nextFocusSec,
          focusPresetName: nextFocusName,
          targetSec: nextFocusSec,
          running: false,
          accumulatedSec: 0,
          segmentStartedAt: 0,
          startedAtHHMM: '',
          category: t.category || 'Dev',
          taskId: t.taskId || '',
          taskTitle: t.taskTitle || '',
          note: ''
        };
        saveFocusData(data);
        return sendJson(res, 200, { ok: true, skipped: 'break', sound: 'skip', toast: srvL('⏭️ Riposo saltato! Pronto per un nuovo Focus', '⏭️ Break skipped! Ready for next Focus'), data: buildFocusPayload(data) });
      }

      // Skip dalla fase Focus -> opzionalmente salva se >= 10s, poi passa al riposo!
      const elapsed = computeActiveElapsedSec(t);
      let loggedSess = null;
      if (b.savePartial && elapsed >= 10) {
        if (b.category !== undefined) t.category = String(b.category);
        if (b.taskId !== undefined) t.taskId = String(b.taskId);
        if (b.taskTitle !== undefined) t.taskTitle = String(b.taskTitle);
        if (b.note !== undefined) t.note = String(b.note);
        loggedSess = logFocusSessionRecord(data, t, elapsed, 'partial');
        data.cycleDate = todayISO();
      data.cycleCount = (data.cycleCount || 0) + 1;
      }
      const { breakMin } = startBreakAfterFocus(data, t, data.autoStartBreak);
      saveFocusData(data);
      const msg = loggedSess
        ? srvL(`⏭️ Salvati ${Math.max(1, Math.round(elapsed / 60))}m e avviato riposo (${breakMin}m)`, `⏭️ Saved ${Math.max(1, Math.round(elapsed / 60))}m & started break (${breakMin}m)`)
        : srvL(`⏭️ Passato al riposo (${breakMin}m)`, `⏭️ Switched to break (${breakMin}m)`);
      return sendJson(res, 200, { ok: true, skipped: 'focus', savedSession: loggedSess, sound: 'skip', toast: msg, data: buildFocusPayload(data) });
    }
    if (method === 'POST' && pathname === '/api/focus/timer/finish') {
      const b = await readJsonBody(req);
      const data = getFocusState();
      const t = data.activeTimer;
      if (!t) return sendJson(res, 200, { ok: false, error: srvL('Nessun timer attivo', 'No active timer'), data: buildFocusPayload(data) });

      const elapsed = computeActiveElapsedSec(t);
      if (t.phase === 'break') {
        // Chiude la pausa senza loggarla come focus
        const nextFocusSec = t.focusPresetSec || 1500;
        const nextFocusName = t.focusPresetName || 'Pomodoro';
        data.activeTimer = { ...t, phase: 'focus', modeName: nextFocusName, targetSec: nextFocusSec, running: false, accumulatedSec: 0, segmentStartedAt: 0, startedAtHHMM: '' };
        saveFocusData(data);
        return sendJson(res, 200, { ok: true, saved: false, sound: 'skip', toast: srvL('☕ Riposo concluso', '☕ Break finished'), data: buildFocusPayload(data) });
      }

      if (elapsed < 10) {
        return sendJson(res, 200, { ok: false, tooShort: true, error: srvL('Sessione troppo breve (< 10s), non salvata', 'Session too short (< 10s), not saved'), data: buildFocusPayload(data) });
      }
      if (b.category !== undefined) t.category = String(b.category);
      if (b.taskId !== undefined) t.taskId = String(b.taskId);
      if (b.taskTitle !== undefined) t.taskTitle = String(b.taskTitle);
      if (b.note !== undefined) t.note = String(b.note);
      const sess = logFocusSessionRecord(data, t, elapsed, 'saved');
      data.cycleDate = todayISO();
      data.cycleCount = (data.cycleCount || 0) + 1;

      if (t.engine === 'countdown' && b.startBreak) {
        startBreakAfterFocus(data, t, data.autoStartBreak);
      } else {
        data.activeTimer = {
          ...t,
          running: false,
          accumulatedSec: 0,
          segmentStartedAt: 0,
          startedAtHHMM: '',
          note: ''
        };
      }
      saveFocusData(data);
      const mins = Math.max(1, Math.round(elapsed / 60));
      return sendJson(res, 200, { ok: true, saved: true, session: sess, sound: 'save', toast: srvL(`✅ Sessione salvata nel log (${mins}m)!`, `✅ Session saved to log (${mins}m)!`), data: buildFocusPayload(data) });
    }
    if (method === 'POST' && pathname === '/api/focus/timer/reset') {
      const data = getFocusState();
      if (data.activeTimer) {
        data.activeTimer.running = false;
        data.activeTimer.accumulatedSec = 0;
        data.activeTimer.segmentStartedAt = 0;
        data.activeTimer.startedAtHHMM = '';
        saveFocusData(data);
      }
      return sendJson(res, 200, { ok: true, sound: 'reset', data: buildFocusPayload(data) });
    }
    if (method === 'POST' && pathname === '/api/focus/sessions') {
      const b = await readJsonBody(req), data = getFocusState();
      const sess = { id: uid(), date: String(b.date || todayISO()), startTime: String(b.startTime || ''), endTime: String(b.endTime || ''), durationSec: Math.max(1, Number(b.durationSec) || 60), mode: String(b.mode || 'Pomodoro'), phase: 'focus', status: 'manual', category: String(b.category || 'Dev'), taskId: String(b.taskId || ''), taskTitle: String(b.taskTitle || ''), note: String(b.note || '') };
      data.sessions.unshift(sess); saveFocusData(data); return sendJson(res, 200, { ok: true, session: sess, data: buildFocusPayload(data) });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/focus/sessions/')) {
      const id = pathname.slice('/api/focus/sessions/'.length), data = getFocusState();
      data.sessions = data.sessions.filter(s => s.id !== id); saveFocusData(data); return sendJson(res, 200, { ok: true, data: buildFocusPayload(data) });
    }
    if (method === 'PUT' && pathname === '/api/focus/settings') {
      const b = await readJsonBody(req), data = getFocusState();
      if (b.dailyGoalMin !== undefined) data.dailyGoalMin = Math.max(15, Math.min(720, Number(b.dailyGoalMin) || 120));
      if (b.shortBreakMin !== undefined) data.shortBreakMin = Math.max(1, Math.min(60, Number(b.shortBreakMin) || 5));
      if (b.longBreakMin !== undefined) data.longBreakMin = Math.max(1, Math.min(90, Number(b.longBreakMin) || 15));
      if (b.cyclesBeforeLongBreak !== undefined) data.cyclesBeforeLongBreak = Math.max(2, Math.min(10, Number(b.cyclesBeforeLongBreak) || 4));
      if (b.autoStartBreak !== undefined) data.autoStartBreak = Boolean(b.autoStartBreak);
      if (b.autoStartNextFocus !== undefined) data.autoStartNextFocus = Boolean(b.autoStartNextFocus);
      if (b.soundEnabled !== undefined) data.soundEnabled = Boolean(b.soundEnabled);
      if (b.soundVolume !== undefined) data.soundVolume = Math.max(0.05, Math.min(2.0, Number(b.soundVolume) || 0.7));
      if (b.resetCycles) data.cycleCount = 0;
      saveFocusData(data);
      if (b.soundEnabled !== undefined || b.soundVolume !== undefined) {
        const appS = loadAppSettings();
        if (b.soundEnabled !== undefined) appS.sounds.enabled = data.soundEnabled;
        if (b.soundVolume !== undefined) appS.sounds.volume = data.soundVolume;
        saveAppSettings(appS);
      }
      return sendJson(res, 200, { ok: true, data: buildFocusPayload(data) });
    }
    if (method === 'POST' && pathname === '/api/focus/export-obsidian') return sendJson(res, 200, exportFocusToObsidian((await readJsonBody(req)).mode || 'inbox'));
    if (method === 'POST' && pathname === '/api/obsidian/capture') { const b = await readJsonBody(req); return sendJson(res, 200, obsidianQuickCapture(b.text, b.tags)); }
    if (method === 'POST' && pathname === '/api/obsidian/daily-log') { const b = await readJsonBody(req); return sendJson(res, 200, obsidianDailyLog(b.entry, b.category)); }
    if (method === 'POST' && pathname === '/api/obsidian/study-note') { const b = await readJsonBody(req); return sendJson(res, 200, obsidianCreateStudyNote(b.topic, b.body, b.open !== false)); }
    if (method === 'GET' && pathname === '/api/obsidian/snippets') { return sendJson(res, 200, obsidianGetSnippets()); }
    if (method === 'POST' && pathname === '/api/export/obsidian') { const b = await readJsonBody(req); return sendJson(res, 200, exportObsidian(b.kind || 'tasks', b.listId || '')); }

    if (method === 'GET' && pathname === '/api/media') {
      const data = loadMediaData(), jfStatus = await getJellyfinStatus(data.jellyfin);
      return sendJson(res, 200, { jellyfin: { ...data.jellyfin, apiKey: data.jellyfin.apiKey ? '••••••••' : '' }, streamingPlatforms: data.streamingPlatforms, playlists: data.playlists, jellyfinStatus: jfStatus });
    }
    if (method === 'GET' && pathname === '/api/media/detect-apps') {
      return sendJson(res, 200, { ok: true, apps: detectInstalledMediaApps() });
    }
    if (method === 'POST' && pathname === '/api/media/browse-exe') {
      return sendJson(res, 200, await browseWindowsExeDialog());
    }
    if (method === 'POST' && pathname === '/api/media/launch-app') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, launchDesktopApp(b.desktopPath || b.path || '', b.fallbackUrl || '', b.name || ''));
    }
    if (method === 'GET' && pathname === '/api/jellyfin/status') return sendJson(res, 200, await getJellyfinStatus(loadMediaData().jellyfin));
    if (method === 'PUT' && pathname === '/api/jellyfin/config') {
      const b = await readJsonBody(req), data = loadMediaData();
      if (b.serverName !== undefined) data.jellyfin.serverName = String(b.serverName).trim() || 'Jellyfin';
      if (b.desktopAppName !== undefined) data.jellyfin.desktopAppName = String(b.desktopAppName).trim();
      if (b.desktopAppPath !== undefined) data.jellyfin.desktopAppPath = String(b.desktopAppPath).trim().replace(/^"(.*)"$/, '$1');
      if (b.lanUrl !== undefined) data.jellyfin.lanUrl = String(b.lanUrl).trim().replace(/\/+$/, '');
      if (b.tailscaleUrl !== undefined) data.jellyfin.tailscaleUrl = String(b.tailscaleUrl).trim().replace(/\/+$/, '');
      if (b.apiKey !== undefined && b.apiKey !== '••••••••') data.jellyfin.apiKey = String(b.apiKey).trim();
      if (b.musicLibraryUrl !== undefined) data.jellyfin.musicLibraryUrl = normalizeJellyfinStoredUrl(b.musicLibraryUrl);
      if (b.playlistsLibraryUrl !== undefined) data.jellyfin.playlistsLibraryUrl = normalizeJellyfinStoredUrl(b.playlistsLibraryUrl);
      if (['auto', 'lan', 'tailscale'].includes(b.mode)) data.jellyfin.mode = b.mode;
      if (['app-window', 'browser', 'desktop-app'].includes(b.openMode)) data.jellyfin.openMode = b.openMode;
      saveMediaData(data);
      const jfStatus = await getJellyfinStatus(data.jellyfin);
      return sendJson(res, 200, { ok: true, jellyfin: { ...data.jellyfin, apiKey: data.jellyfin.apiKey ? '••••••••' : '' }, jellyfinStatus: jfStatus });
    }
    if (method === 'POST' && pathname === '/api/jellyfin/open') {
      const b = await readJsonBody(req), data = loadMediaData(), jfStatus = await getJellyfinStatus(data.jellyfin);
      const wantDesk = (b.openMode || data.jellyfin.openMode) === 'desktop-app' && !b.forceWeb;
      if (wantDesk && (data.jellyfin.desktopAppPath || data.jellyfin.desktopAppName)) {
        const dl = launchDesktopApp(data.jellyfin.desktopAppPath || '', jfStatus.activeUrl || '', data.jellyfin.desktopAppName || data.jellyfin.serverName || 'Feishin');
        return sendJson(res, dl.ok ? 200 : 400, { ...dl, activeMode: 'desktop-app' });
      }
      let relPath = b.path || '/web/index.html';
      if (b.target === 'music') relPath = data.jellyfin.musicLibraryUrl || '/web/index.html';
      else if (b.target === 'playlists') relPath = data.jellyfin.playlistsLibraryUrl || '/web/index.html';
      const finalUrl = rewriteJellyfinUrl(relPath, jfStatus.activeUrl);
      if (!finalUrl) return sendJson(res, 400, { ok: false, error: srvL('Configura prima un indirizzo Media Server', 'Configure a Media Server URL first') });
      await openOrReuseMediaUrl(finalUrl, b.openMode || (data.jellyfin.openMode === 'desktop-app' ? 'app-window' : data.jellyfin.openMode) || 'app-window', 'Jellyfin', data.jellyfin.serverName || 'Jellyfin', ['--force-renderer-accessibility']);
      return sendJson(res, 200, { ok: true, url: finalUrl, activeMode: jfStatus.activeMode });
    }
    if (method === 'POST' && pathname === '/api/jellyfin/sync-playlists') { const out = await syncJellyfinPlaylists(); return sendJson(res, out.ok ? 200 : 400, out); }
    if (method === 'POST' && pathname === '/api/spotify/open') { launchSpotifyDesktop(); return sendJson(res, 200, { ok: true }); }
    if (method === 'POST' && pathname === '/api/tailscale/toggle') return sendJson(res, 200, await runTailscaleToggle());
    if (method === 'POST' && pathname === '/api/playlists/resolve-meta') { const b = await readJsonBody(req); return sendJson(res, 200, await resolvePlaylistMeta(b.url || '', b.title || '')); }

    if (method === 'POST' && pathname === '/api/playlists') {
      const b = await readJsonBody(req), data = loadMediaData(), plat = String(b.platform || 'Spotify');
      let urlVal = String(b.url || '').trim();
      if (plat === 'Jellyfin') urlVal = normalizeJellyfinStoredUrl(urlVal);
      const item = { id: uid(), platform: plat, name: String(b.name || '').trim(), category: String(b.category || 'Coding').trim() || 'Generale', mode: String(b.mode || 'app').toLowerCase(), url: urlVal, icon: String(b.icon || '🎵').trim() || '🎵', favorite: Boolean(b.favorite), plays: 0, notes: String(b.notes || '') };
      if (!item.name || !item.url) return sendJson(res, 400, { ok: false, error: srvL('Nome e URL richiesti', 'Name and URL are required') });
      data.playlists.push(item); saveMediaData(data); return sendJson(res, 200, { ok: true, item, playlists: data.playlists });
    }
    if (method === 'PUT' && pathname.startsWith('/api/playlists/')) {
      const id = pathname.slice('/api/playlists/'.length), b = await readJsonBody(req), data = loadMediaData();
      const item = data.playlists.find(p => p.id === id); if (!item) return sendJson(res, 404, { ok: false });
      for (const k of ['platform', 'name', 'category', 'mode', 'url', 'icon', 'favorite', 'notes']) if (b[k] !== undefined) item[k] = b[k];
      if (item.platform === 'Jellyfin') item.url = normalizeJellyfinStoredUrl(item.url);
      saveMediaData(data); return sendJson(res, 200, { ok: true, item, playlists: data.playlists });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/playlists/')) {
      const id = pathname.slice('/api/playlists/'.length), data = loadMediaData();
      data.playlists = data.playlists.filter(p => p.id !== id); saveMediaData(data); return sendJson(res, 200, { ok: true, playlists: data.playlists });
    }
    if (method === 'POST' && pathname === '/api/playlists/launch') {
      const b = await readJsonBody(req), action = ['open', 'play', 'shuffle'].includes(b.action) ? b.action : 'open', data = loadMediaData();
      const item = data.playlists.find(p => p.id === b.id); if (!item) return sendJson(res, 404, { ok: false });
      item.plays = (item.plays || 0) + 1; saveMediaData(data);
      let target = item.url, launchMode = item.mode || 'browser', note = '', autoPlat = item.platform;
      const extraFlags = (action !== 'open') ? ['--force-renderer-accessibility'] : [];

      if (item.platform === 'Jellyfin' || item.platform === 'Feishin') {
        const jfCfg = data.jellyfin || {};
        const useDesktopClient = !b.forceWeb && (item.platform === 'Feishin' || item.mode === 'desktop-app' || (jfCfg.openMode === 'desktop-app' && item.mode !== 'browser'));
        if (useDesktopClient && (jfCfg.desktopAppPath || jfCfg.desktopAppName)) {
          const jfStatus = await getJellyfinStatus(jfCfg);
          const fallbackWeb = rewriteJellyfinUrl(item.url, jfStatus.activeUrl);
          const appLabel = jfCfg.desktopAppName || (jfCfg.desktopAppPath ? path.basename(jfCfg.desktopAppPath, path.extname(jfCfg.desktopAppPath)) : (jfCfg.serverName || 'Feishin'));
          const dl = launchDesktopApp(jfCfg.desktopAppPath || '', fallbackWeb, appLabel);
          if (dl.ok && !dl.usedFallback) {
            triggerAutoPlayBackground(`Desktop:${dl.procName || appLabel}`, action, item.name, 'new');
            return sendJson(res, 200, { ok: true, launched: dl.launched, action, note: appLabel, desktopApp: appLabel, playlists: data.playlists });
          }
        }
        const jfStatus = await getJellyfinStatus(jfCfg);
        target = rewriteJellyfinUrl(item.url, jfStatus.activeUrl);
        launchMode = item.mode === 'browser' ? 'browser' : (jfCfg.openMode === 'browser' ? 'browser' : 'app-window');
        note = jfStatus.activeMode.includes('lan') ? 'LAN' : (jfStatus.activeMode.includes('tailscale') ? 'Tailscale' : 'Default');
        autoPlat = 'Jellyfin';
      } else if (item.platform === 'Spotify') {
        const hasSpotifyExe = Boolean(findKnownDesktopAppExe('spotify'));
        const uri = spotifyUrlToUri(item.url);
        if (item.mode === 'app' && hasSpotifyExe) {
          target = uri || 'spotify:';
          launchMode = 'uri';
          note = 'Spotify App';
          autoPlat = 'SpotifyApp';
        } else {
          // Spotify Web (browser tab or app-window): reuse existing tab/window cleanly!
          launchMode = item.mode === 'app-window' ? 'app-window' : 'browser';
          note = 'Spotify Web';
          autoPlat = 'SpotifyWeb';
        }
      }

      let navState = 'new';
      if (launchMode === 'uri') {
        openExternalTarget(target, 'browser', extraFlags);
      } else {
        const openRes = await openOrReuseMediaUrl(target, launchMode, item.platform, item.name, extraFlags);
        if (openRes && openRes.status === 'REUSED_SAME') navState = 'same';
      }
      if (action === 'play' || action === 'shuffle') triggerAutoPlayBackground(autoPlat, action, item.name, navState);
      return sendJson(res, 200, { ok: true, launched: target, action, note, playlists: data.playlists });
    }

    if (method === 'POST' && pathname === '/api/open') { const b = await readJsonBody(req); if (!b.url) return sendJson(res, 400, { ok: false }); if (b.reusePlatform) { await openOrReuseMediaUrl(String(b.url), b.mode || 'browser', String(b.reusePlatform), String(b.hint || '')); } else { openExternalTarget(String(b.url), b.mode || 'browser'); } return sendJson(res, 200, { ok: true }); }
    if (method === 'GET' && pathname === '/api/media/state') return sendJson(res, 200, await runMediaBridge('state', 0));
    if (method === 'POST' && pathname === '/api/media/action') { const b = await readJsonBody(req); return sendJson(res, 200, await runMediaBridge(b.action || 'state', Number(b.value || 0))); }

    // --- DEV PORTS & SERVER MONITOR API ---
    if (method === 'GET' && pathname === '/api/dev/ports') {
      return sendJson(res, 200, { ok: true, selfPid: process.pid, selfPort: PORT, ports: await getListeningPorts() });
    }
    if (method === 'POST' && pathname === '/api/dev/kill-pid') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, await killPidSafe(b.pid));
    }
    if (method === 'POST' && pathname === '/api/dev/kill-node') {
      return sendJson(res, 200, await killOtherNodeProcesses());
    }
    // --- APP SETTINGS, LANGUAGE, AUTHOR & DEPENDENCIES (v4.0) ---
    if (method === 'GET' && pathname === '/api/settings') {
      return sendJson(res, 200, { ok: true, settings: loadAppSettings(), author: AUTHOR_META, version: VERSION });
    }
    if (method === 'PUT' && pathname === '/api/settings') {
      const b = await readJsonBody(req);
      const saved = saveAppSettings(b);
      if (saved.sounds) {
        focusMemState.soundEnabled = saved.sounds.enabled !== false;
        focusMemState.soundVolume = saved.sounds.volume;
        saveFocusData(focusMemState);
      }
      sendAhkBridgeCommand({ action: 'reload_settings' });
      return sendJson(res, 200, { ok: true, settings: saved });
    }
    if (method === 'GET' && pathname === '/api/sounds/list') {
      return sendJson(res, 200, { ok: true, files: listCustomSounds() });
    }
    if (method === 'POST' && pathname === '/api/sounds/upload') {
      const b = await readJsonBody(req);
      const safeName = sanitizeAudioFilename(b.filename || '');
      if (!safeName) return sendJson(res, 400, { ok: false, error: srvL('Formato non supportato (usa .mp3, .wav, .ogg o .m4a)', 'Unsupported format (use .mp3, .wav, .ogg, or .m4a)') });
      const rawB64 = String(b.dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
      if (!rawB64) return sendJson(res, 400, { ok: false, error: srvL('File audio vuoto', 'Empty audio file') });
      const buf = Buffer.from(rawB64, 'base64');
      if (buf.length > 5 * 1024 * 1024) return sendJson(res, 400, { ok: false, error: srvL('File troppo grande (max 5 MB)', 'File too large (max 5 MB)') });
      ensureDir(SOUNDS_DIR);
      fs.writeFileSync(path.join(SOUNDS_DIR, safeName), buf);
      return sendJson(res, 200, { ok: true, filename: safeName, files: listCustomSounds() });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/sounds/')) {
      const rawFn = decodeURIComponent(pathname.slice('/api/sounds/'.length));
      const safeName = sanitizeAudioFilename(rawFn);
      if (!safeName) return sendJson(res, 400, { ok: false, error: srvL('Nome file non valido', 'Invalid filename') });
      const fp = path.join(SOUNDS_DIR, safeName);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
      // Reset any sound events that referenced this deleted file
      const s = loadAppSettings();
      let changed = false;
      for (const k of SOUND_EVENT_KEYS) {
        if (s.sounds.events[k] && s.sounds.events[k].customFile === safeName) {
          s.sounds.events[k].customFile = '';
          if (s.sounds.events[k].preset === 'custom') s.sounds.events[k].preset = 'default';
          changed = true;
        }
      }
      if (changed) saveAppSettings(s);
      return sendJson(res, 200, { ok: true, files: listCustomSounds(), settings: s });
    }
    if (method === 'GET' && pathname.startsWith('/api/sounds/file/')) {
      const rawFn = decodeURIComponent(pathname.slice('/api/sounds/file/'.length));
      const safeName = sanitizeAudioFilename(rawFn);
      const fp = safeName ? path.join(SOUNDS_DIR, safeName) : '';
      if (!fp || !fs.existsSync(fp)) return sendJson(res, 404, { ok: false, error: 'Sound file not found' });
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, { 'Content-Type': AUDIO_MIME_MAP[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(fp).pipe(res);
      return;
    }
    if (method === 'POST' && pathname === '/api/settings/detect-obsidian') {
      const det = autoDetectObsidianVault();
      return sendJson(res, 200, { ok: true, ...det });
    }
    if (method === 'GET' && pathname === '/api/system/deps') {
      return sendJson(res, 200, getSystemDependenciesStatus());
    }

    // --- STREAMING PLATFORMS CRUD (AUDIO & VIDEO) ---
    if (method === 'POST' && pathname === '/api/media/platforms') {
      const b = await readJsonBody(req);
      const d = loadMediaData();
      d.streamingPlatforms.push({
        id: uid(),
        name: String(b.name || 'Platform').trim(),
        kind: b.kind === 'video' ? 'video' : 'audio',
        url: String(b.url || '').trim(),
        desktopPath: String(b.desktopPath || '').trim().replace(/^"(.*)"$/, '$1'),
        icon: String(b.icon || '🎵').trim() || '🎵',
        mode: ['app', 'desktop-app', 'app-window', 'browser'].includes(b.mode) ? b.mode : 'browser',
        enabled: b.enabled !== false,
        builtin: false
      });
      saveMediaData(d);
      return sendJson(res, 200, { ok: true, streamingPlatforms: d.streamingPlatforms });
    }
    if (method === 'PUT' && pathname.startsWith('/api/media/platforms/')) {
      const id = decodeURIComponent(pathname.slice('/api/media/platforms/'.length));
      const b = await readJsonBody(req);
      const d = loadMediaData();
      const item = d.streamingPlatforms.find(x => x.id === id);
      if (!item) return sendJson(res, 404, { ok: false, error: 'Platform not found' });
      if (b.name !== undefined) item.name = String(b.name).trim() || item.name;
      if (b.kind !== undefined) item.kind = b.kind === 'video' ? 'video' : 'audio';
      if (b.url !== undefined) item.url = String(b.url).trim();
      if (b.desktopPath !== undefined) item.desktopPath = String(b.desktopPath).trim().replace(/^"(.*)"$/, '$1');
      if (b.icon !== undefined) item.icon = String(b.icon).trim() || item.icon;
      if (b.mode !== undefined && ['app', 'desktop-app', 'app-window', 'browser'].includes(b.mode)) item.mode = b.mode;
      if (b.enabled !== undefined) item.enabled = Boolean(b.enabled);
      saveMediaData(d);
      return sendJson(res, 200, { ok: true, streamingPlatforms: d.streamingPlatforms });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/media/platforms/')) {
      const id = decodeURIComponent(pathname.slice('/api/media/platforms/'.length));
      const d = loadMediaData();
      d.streamingPlatforms = d.streamingPlatforms.filter(x => x.id !== id);
      saveMediaData(d);
      return sendJson(res, 200, { ok: true, streamingPlatforms: d.streamingPlatforms });
    }

    // --- MULTI-DEVICE & SERVICES MONITOR API (v4.0) ---
    if (method === 'GET' && (pathname === '/api/dev/services' || pathname === '/api/dev/devices')) {
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'POST' && pathname === '/api/dev/devices') {
      const b = await readJsonBody(req);
      const data = loadServicesData();
      const maxOrd = data.devices.reduce((m, x) => Math.max(m, x.order || 0), 0);
      const newDev = {
        id: uid(),
        name: String(b.name || 'New Device').trim(),
        subtitle: String(b.subtitle || '').trim(),
        type: ['android', 'linux', 'windows', 'router', 'custom'].includes(b.type) ? b.type : 'linux',
        icon: String(b.icon || 'server-rack').trim(),
        customImage: String(b.customImage || '').trim(),
        lanIp: String(b.lanIp || '').trim(),
        vpnIp: String(b.vpnIp || '').trim(),
        adbPort: Number(b.adbPort) || 5555,
        sshHost: String(b.sshHost || '').trim(),
        sshUser: String(b.sshUser || '').trim(),
        sshPort: Number(b.sshPort) || 22,
        macAddress: String(b.macAddress || '').trim(),
        webUrl: String(b.webUrl || '').trim(),
        routeMode: ['auto', 'lan', 'vpn'].includes(b.routeMode) ? b.routeMode : 'auto',
        sortMode: 'manual',
        order: maxOrd + 1
      };
      data.devices.push(newDev);
      if (Array.isArray(b.templateIds) && b.templateIds.length > 0) {
        let ord = 0;
        for (const tid of b.templateIds) {
          const tpl = SERVICE_TEMPLATES.find(t => t.id === tid);
          if (!tpl) continue;
          ord++;
          const proto = tpl.proto || 'http';
          const suffix = tpl.path || '';
          const lanU = newDev.lanIp ? `${proto}://${newDev.lanIp}:${tpl.port}${suffix}` : '';
          const vpnU = newDev.vpnIp ? `${proto}://${newDev.vpnIp}:${tpl.port}${suffix}` : '';
          data.services.push({
            id: uid(),
            deviceId: newDev.id,
            group: 'device',
            name: tpl.name,
            port: tpl.port,
            url: lanU || vpnU || `${proto}://localhost:${tpl.port}${suffix}`,
            fallbackUrl: (lanU && vpnU) ? vpnU : '',
            category: tpl.category,
            icon: tpl.icon,
            openMode: tpl.openMode || 'browser',
            order: ord
          });
        }
      }
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'PUT' && pathname === '/api/dev/devices/reorder') {
      const b = await readJsonBody(req);
      const data = loadServicesData();
      const ids = Array.isArray(b.ids) ? b.ids : [];
      ids.forEach((id, i) => {
        const d = data.devices.find(x => x.id === id);
        if (d) d.order = i + 1;
      });
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'POST' && /^\/api\/dev\/devices\/[^/]+\/action$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[4]);
      const b = await readJsonBody(req);
      return sendJson(res, 200, await runDeviceAction(id, String(b.action || '')));
    }
    if (method === 'PUT' && pathname.startsWith('/api/dev/devices/')) {
      const id = decodeURIComponent(pathname.slice('/api/dev/devices/'.length));
      const b = await readJsonBody(req);
      const data = loadServicesData();
      const dev = data.devices.find(d => d.id === id);
      if (!dev) return sendJson(res, 404, { ok: false, error: 'Device not found' });
      const oldLan = dev.lanIp;
      const oldVpn = dev.vpnIp;
      for (const k of ['name', 'subtitle', 'type', 'icon', 'customImage', 'lanIp', 'vpnIp', 'sshHost', 'sshUser', 'macAddress', 'webUrl', 'routeMode', 'sortMode']) {
        if (b[k] !== undefined) dev[k] = String(b[k]).trim();
      }
      if (b.adbPort !== undefined) dev.adbPort = Number(b.adbPort) || 5555;
      if (b.sshPort !== undefined) dev.sshPort = Number(b.sshPort) || 22;
      if ((oldLan && dev.lanIp && oldLan !== dev.lanIp) || (oldVpn && dev.vpnIp && oldVpn !== dev.vpnIp)) {
        for (const s of data.services) {
          if (s.deviceId !== dev.id) continue;
          if (oldLan && dev.lanIp && s.url) s.url = s.url.split(oldLan).join(dev.lanIp);
          if (oldVpn && dev.vpnIp && s.fallbackUrl) s.fallbackUrl = s.fallbackUrl.split(oldVpn).join(dev.vpnIp);
        }
      }
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'DELETE' && pathname.startsWith('/api/dev/devices/')) {
      const id = decodeURIComponent(pathname.slice('/api/dev/devices/'.length));
      const data = loadServicesData();
      data.devices = data.devices.filter(d => d.id !== id);
      data.services = data.services.filter(s => s.deviceId !== id);
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'PUT' && pathname === '/api/dev/other/sort') {
      const b = await readJsonBody(req);
      const data = loadServicesData();
      if (['manual', 'online', 'name', 'latency'].includes(b.sortOther)) data.sortOther = b.sortOther;
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'PUT' && pathname === '/api/dev/services/reorder') {
      const b = await readJsonBody(req);
      const data = loadServicesData();
      const targetDevId = String(b.deviceId || '');
      const ids = Array.isArray(b.ids) ? b.ids : [];
      ids.forEach((id, i) => {
        const item = data.services.find(s => s.id === id && (s.deviceId || '') === targetDevId);
        if (item) item.order = i + 1;
      });
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'POST' && pathname === '/api/dev/services') {
      const b = await readJsonBody(req);
      const data = loadServicesData();
      const deviceId = String(b.deviceId || '');
      const dev = deviceId ? data.devices.find(d => d.id === deviceId) : null;
      const port = Number(b.port) || extractPortFromUrl(b.url);
      let url = String(b.url || '').trim();
      let fallbackUrl = String(b.fallbackUrl || '').trim();
      if (dev && port > 0) {
        if (!url && dev.lanIp) url = `http://${dev.lanIp}:${port}`;
        if (!fallbackUrl && dev.vpnIp) fallbackUrl = `http://${dev.vpnIp}:${port}`;
      }
      const maxOrd = data.services.filter(s => (s.deviceId || '') === deviceId).reduce((m, s) => Math.max(m, s.order || 0), 0);
      data.services.push({
        id: uid(),
        deviceId,
        group: deviceId ? 'device' : 'other',
        name: String(b.name || 'Service').trim(),
        port: port || 0,
        url,
        fallbackUrl,
        category: String(b.category || (dev ? dev.name : 'Local Dev')).trim(),
        icon: String(b.icon || '🌐').trim() || '🌐',
        openMode: b.openMode === 'app-window' ? 'app-window' : 'browser',
        order: maxOrd + 1
      });
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'PUT' && pathname.startsWith('/api/dev/services/')) {
      const id = decodeURIComponent(pathname.slice('/api/dev/services/'.length));
      const b = await readJsonBody(req);
      const data = loadServicesData();
      const s = data.services.find(x => x.id === id);
      if (!s) return sendJson(res, 404, { ok: false });
      for (const k of ['name', 'url', 'fallbackUrl', 'category', 'icon', 'openMode']) {
        if (b[k] !== undefined) s[k] = String(b[k]).trim();
      }
      if (b.deviceId !== undefined) {
        s.deviceId = String(b.deviceId || '');
        s.group = s.deviceId ? 'device' : 'other';
      }
      s.port = Number(b.port) || extractPortFromUrl(s.url) || 0;
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }
    if (method === 'DELETE' && pathname.startsWith('/api/dev/services/')) {
      const id = decodeURIComponent(pathname.slice('/api/dev/services/'.length));
      const data = loadServicesData();
      data.services = data.services.filter(x => x.id !== id);
      saveServicesData(data);
      return sendJson(res, 200, await getServicesSnapshot());
    }

    // --- GITHUB RELEASE CHECKER & AUTO-UPDATER API ---
    if (method === 'GET' && pathname === '/api/updater/status') {
      return sendJson(res, 200, await checkGithubRelease(false));
    }
    if (method === 'POST' && pathname === '/api/updater/check') {
      return sendJson(res, 200, await checkGithubRelease(true));
    }
    if (method === 'POST' && pathname === '/api/updater/apply') {
      const b = await readJsonBody(req);
      const mode = b.mode === 'full' ? 'full' : 'safe';
      const createBackup = b.createBackup !== false;
      return sendJson(res, 200, await downloadAndApplyGithubUpdate({ mode, createBackup }));
    }

    // --- RCLONE SETUP & DIAGNOSTICS ---
    if (method === 'GET' && pathname === '/api/backup/rclone-check') {
      return sendJson(res, 200, checkRcloneSetup());
    }
    if (method === 'POST' && pathname === '/api/backup/rclone-config') {
      launchTerminalCommand(['rclone', 'config']);
      return sendJson(res, 200, { ok: true, message: 'rclone config terminal started!' });
    }
    if (method === 'POST' && pathname === '/api/backup/test-remote') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, testRcloneRemote(b.remote));
    }

    if (method === 'GET' && pathname === '/api/backup/status') {
      const cfg = loadBackupConfig();
      const { merged, driveReachable } = await listMergedBackups(cfg);
      return sendJson(res, 200, { ok: true, version: VERSION, config: cfg, backups: merged, driveReachable });
    }
    if (method === 'PUT' && pathname === '/api/backup/config') {
      const b = await readJsonBody(req), cfg = loadBackupConfig();
      if (b.enabled !== undefined) cfg.enabled = Boolean(b.enabled);
      if (b.intervalHours !== undefined) cfg.intervalHours = Math.max(1, Math.min(720, Number(b.intervalHours) || 24));
      if (b.keepCount !== undefined) cfg.keepCount = Math.max(1, Math.min(100, Number(b.keepCount) || 10));
      if (b.destDir !== undefined && String(b.destDir).trim()) cfg.destDir = String(b.destDir).trim();
      if (b.includePrivate !== undefined) cfg.includePrivate = Boolean(b.includePrivate);
      if (b.gdriveEnabled !== undefined) cfg.gdriveEnabled = Boolean(b.gdriveEnabled);
      if (b.gdriveRemote !== undefined) cfg.gdriveRemote = String(b.gdriveRemote).trim();
      if (b.filePrefix !== undefined) cfg.filePrefix = String(b.filePrefix).replace(/[\\/:*?"<>|]/g, '').trim() || 'InfaHub-AHK_backup';
      if (b.includeVersion !== undefined) cfg.includeVersion = Boolean(b.includeVersion);
      if (b.dateFormat !== undefined && ['YYYY-MM-DD_HH-mm-ss', 'YYYY-MM-DD', 'DD-MM-YYYY_HH-mm', 'YYYYMMDD_HHmmss'].includes(b.dateFormat)) cfg.dateFormat = b.dateFormat;
      saveBackupConfig(cfg);
      const { merged, driveReachable } = await listMergedBackups(cfg);
      return sendJson(res, 200, { ok: true, config: cfg, backups: merged, driveReachable });
    }
    if (method === 'POST' && pathname === '/api/backup/run') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, await runBackupNow('manual', String(b.source || 'webui')));
    }
    if (method === 'POST' && pathname === '/api/backup/check-auto') {
      return sendJson(res, 200, await checkAndRunAutoBackup());
    }
    if (method === 'POST' && pathname === '/api/backup/sync-drive') {
      const cfg = loadBackupConfig();
      const syncRes = await syncBackupsToDrive(cfg);
      const { merged, driveReachable } = await listMergedBackups(cfg);
      return sendJson(res, 200, { ok: syncRes.ok, error: syncRes.error, config: cfg, backups: merged, driveReachable });
    }
    if (method === 'POST' && pathname === '/api/backup/download') {
      const b = await readJsonBody(req);
      const fn = String(b.filename || '');
      if (!/^[A-Za-z0-9._ -]+\.zip$/i.test(fn) || fn.includes('..')) return sendJson(res, 400, { ok: false, error: srvL('Nome file non valido', 'Invalid filename') });
      const cfg = loadBackupConfig();
      const dl = await downloadBackupFromDrive(cfg, fn);
      const { merged, driveReachable } = await listMergedBackups(cfg);
      return sendJson(res, 200, { ok: dl.ok, error: dl.error || '', config: cfg, backups: merged, driveReachable });
    }
    if (method === 'POST' && pathname === '/api/backup/open-drive') {
      const cfg = loadBackupConfig();
      const webUrl = await resolveDriveFolderWebUrl(cfg);
      openExternalTarget(webUrl, 'browser');
      return sendJson(res, 200, { ok: true, url: webUrl });
    }
    if (method === 'POST' && pathname === '/api/backup/open-folder') {
      const cfg = loadBackupConfig();
      const d = (cfg.destDir || DEFAULT_BACKUP_DIR).trim();
      if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
      const c = spawn('explorer.exe', [d], { detached: true, stdio: 'ignore' });
      c.unref();
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/backup/')) {
      const fn = decodeURIComponent(pathname.slice('/api/backup/'.length));
      if (!/^[A-Za-z0-9._ -]+\.zip$/i.test(fn) || fn.includes('..')) return sendJson(res, 400, { ok: false, error: srvL('Nome file non valido', 'Invalid filename') });
      const scope = parsedUrl.searchParams.get('scope') || 'both';
      const cfg = loadBackupConfig();
      if (scope === 'both' || scope === 'local') {
        const target = path.join(cfg.destDir || DEFAULT_BACKUP_DIR, fn);
        if (fs.existsSync(target)) fs.unlinkSync(target);
      }
      if (scope === 'both' || scope === 'drive') {
        await deleteBackupFromDrive(cfg, fn);
      }
      const { merged, driveReachable } = await listMergedBackups(cfg);
      return sendJson(res, 200, { ok: true, backups: merged, driveReachable });
    }

    // --- SHELL ($PROFILE) & SSH (~/.ssh/config) MANAGER API ---
    if (method === 'GET' && pathname === '/api/shell/profile') {
      const info = await detectPowerShellProfiles();
      const reqEd = parsedUrl.searchParams.get('edition') || info.defaultEdition;
      const chosen = info.editions.find(e => e.id === reqEd) || info.editions[0];
      const exists = Boolean(chosen && fs.existsSync(chosen.path));
      const raw = exists ? fs.readFileSync(chosen.path, 'utf8') : '';
      const parsed = parsePowerShellProfile(raw);
      return sendJson(res, 200, {
        ok: true,
        edition: chosen.id,
        exe: chosen.exe,
        path: chosen.path,
        exists,
        editions: info.editions,
        raw,
        functions: parsed.functions,
        sections: parsed.sections,
        hasDoubleIex: parsed.hasDoubleIex,
        presets: RECOMMENDED_PS_PRESETS
      });
    }
    if (method === 'PUT' && pathname === '/api/shell/profile/raw') {
      const b = await readJsonBody(req);
      const info = await detectPowerShellProfiles();
      const chosen = info.editions.find(e => e.id === b.edition) || info.editions[0];
      writeFileWithBackup(chosen.path, String(b.raw ?? ''));
      const raw = fs.readFileSync(chosen.path, 'utf8');
      const parsed = parsePowerShellProfile(raw);
      return sendJson(res, 200, { ok: true, edition: chosen.id, path: chosen.path, exists: true, raw, functions: parsed.functions, sections: parsed.sections, hasDoubleIex: parsed.hasDoubleIex });
    }
    if (method === 'POST' && pathname === '/api/shell/profile/function') {
      const b = await readJsonBody(req);
      const info = await detectPowerShellProfiles();
      const chosen = info.editions.find(e => e.id === b.edition) || info.editions[0];
      const fnName = String(b.name || '').trim();
      const fnBody = String(b.body || '').trim();
      if (!fnName || !/^[A-Za-z0-9_.\-]+$/.test(fnName)) return sendJson(res, 400, { ok: false, error: srvL('Nome funzione non valido (usa solo lettere, numeri, - o _)', 'Invalid function name (use only letters, numbers, - or _)') });
      if (!fnBody) return sendJson(res, 400, { ok: false, error: srvL('Il corpo dello script è obbligatorio', 'Function body is required') });
      const curRaw = fs.existsSync(chosen.path) ? fs.readFileSync(chosen.path, 'utf8') : '';
      const updated = upsertPsFunction(curRaw, { originalName: b.originalName || '', name: fnName, section: b.section || 'Generale', body: fnBody });
      writeFileWithBackup(chosen.path, updated);
      const parsed = parsePowerShellProfile(updated);
      return sendJson(res, 200, { ok: true, edition: chosen.id, path: chosen.path, exists: true, raw: updated, functions: parsed.functions, sections: parsed.sections, hasDoubleIex: parsed.hasDoubleIex });
    }
    if (method === 'DELETE' && pathname === '/api/shell/profile/function') {
      const b = await readJsonBody(req);
      const info = await detectPowerShellProfiles();
      const chosen = info.editions.find(e => e.id === b.edition) || info.editions[0];
      if (!fs.existsSync(chosen.path)) return sendJson(res, 404, { ok: false, error: srvL('File profilo non trovato', 'Profile file not found') });
      const curRaw = fs.readFileSync(chosen.path, 'utf8');
      const updated = deletePsFunction(curRaw, b.name);
      writeFileWithBackup(chosen.path, updated);
      const parsed = parsePowerShellProfile(updated);
      return sendJson(res, 200, { ok: true, edition: chosen.id, path: chosen.path, exists: true, raw: updated, functions: parsed.functions, sections: parsed.sections, hasDoubleIex: parsed.hasDoubleIex });
    }
    if (method === 'POST' && pathname === '/api/shell/profile/fix-iex') {
      const b = await readJsonBody(req);
      const info = await detectPowerShellProfiles();
      const chosen = info.editions.find(e => e.id === b.edition) || info.editions[0];
      if (!fs.existsSync(chosen.path)) return sendJson(res, 404, { ok: false });
      const curRaw = fs.readFileSync(chosen.path, 'utf8');
      const updated = curRaw.replace(/\|\s*Invoke-Expression\s*\|\s*Invoke-Expression/gi, '| Invoke-Expression');
      writeFileWithBackup(chosen.path, updated);
      const parsed = parsePowerShellProfile(updated);
      return sendJson(res, 200, { ok: true, raw: updated, functions: parsed.functions, sections: parsed.sections, hasDoubleIex: parsed.hasDoubleIex });
    }
    if (method === 'POST' && pathname === '/api/shell/profile/run') {
      const b = await readJsonBody(req);
      const info = await detectPowerShellProfiles();
      const chosen = info.editions.find(e => e.id === b.edition) || info.editions[0];
      const cmdStr = String(b.command || '').trim();
      if (!cmdStr) return sendJson(res, 400, { ok: false, error: srvL('Comando vuoto', 'Empty command') });
      const psExe = chosen ? chosen.exe : 'pwsh.exe';
      try {
        const c = spawn('wt.exe', [psExe, '-NoExit', '-Command', cmdStr], { detached: true, stdio: 'ignore' });
        c.unref();
        return sendJson(res, 200, { ok: true });
      } catch {
        const c = spawn(psExe, ['-NoExit', '-Command', cmdStr], { detached: true, stdio: 'ignore' });
        c.unref();
        return sendJson(res, 200, { ok: true });
      }
    }
    if (method === 'POST' && pathname === '/api/shell/open-file') {
      const b = await readJsonBody(req);
      let targetPath = '';
      if (b.target === 'ssh') {
        targetPath = SSH_CONFIG_PATH;
      } else {
        const info = await detectPowerShellProfiles();
        const chosen = info.editions.find(e => e.id === b.edition) || info.editions[0];
        targetPath = chosen ? chosen.path : '';
      }
      if (!targetPath) return sendJson(res, 400, { ok: false, error: srvL('Percorso non trovato', 'Path not found') });
      if (!fs.existsSync(targetPath)) writeFileWithBackup(targetPath, '');
      const editor = b.editor === 'code' ? 'code' : 'notepad.exe';
      const c = spawn('cmd.exe', ['/c', 'start', '', editor, targetPath], { detached: true, stdio: 'ignore', windowsHide: true });
      c.unref();
      return sendJson(res, 200, { ok: true, path: targetPath });
    }

    if (method === 'GET' && pathname === '/api/shell/ssh') {
      const exists = fs.existsSync(SSH_CONFIG_PATH);
      const raw = exists ? fs.readFileSync(SSH_CONFIG_PATH, 'utf8') : '';
      const hosts = parseSshConfig(raw);
      return sendJson(res, 200, { ok: true, path: SSH_CONFIG_PATH, exists, raw, hosts });
    }
    if (method === 'PUT' && pathname === '/api/shell/ssh/raw') {
      const b = await readJsonBody(req);
      writeFileWithBackup(SSH_CONFIG_PATH, String(b.raw ?? ''));
      const raw = fs.readFileSync(SSH_CONFIG_PATH, 'utf8');
      return sendJson(res, 200, { ok: true, path: SSH_CONFIG_PATH, exists: true, raw, hosts: parseSshConfig(raw) });
    }
    if (method === 'POST' && pathname === '/api/shell/ssh/host') {
      const b = await readJsonBody(req);
      const alias = String(b.host || '').trim();
      const hostName = String(b.hostName || '').trim();
      if (!alias || !hostName) return sendJson(res, 400, { ok: false, error: srvL('Alias Host e HostName/IP richiesti', 'Host Alias and HostName/IP are required') });
      const curRaw = fs.existsSync(SSH_CONFIG_PATH) ? fs.readFileSync(SSH_CONFIG_PATH, 'utf8') : '';
      const hosts = parseSshConfig(curRaw);
      const orig = String(b.originalHost || alias).trim().toLowerCase();
      const item = {
        host: alias,
        hostName,
        port: String(b.port || '22').trim() || '22',
        user: String(b.user || '').trim(),
        identityFile: String(b.identityFile || '').trim(),
        proxyJump: String(b.proxyJump || '').trim(),
        extraLines: Array.isArray(b.extraLines) ? b.extraLines : String(b.extraText || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)
      };
      const idx = hosts.findIndex(h => h.host.toLowerCase() === orig);
      if (idx >= 0) hosts[idx] = item;
      else hosts.push(item);
      const updated = serializeSshConfig(hosts).replace(/\n/g, '\r\n');
      writeFileWithBackup(SSH_CONFIG_PATH, updated);
      return sendJson(res, 200, { ok: true, path: SSH_CONFIG_PATH, exists: true, raw: updated, hosts });
    }
    if (method === 'DELETE' && pathname === '/api/shell/ssh/host') {
      const b = await readJsonBody(req);
      const target = String(b.host || '').trim().toLowerCase();
      const curRaw = fs.existsSync(SSH_CONFIG_PATH) ? fs.readFileSync(SSH_CONFIG_PATH, 'utf8') : '';
      const hosts = parseSshConfig(curRaw).filter(h => h.host.toLowerCase() !== target);
      const updated = serializeSshConfig(hosts).replace(/\n/g, '\r\n');
      writeFileWithBackup(SSH_CONFIG_PATH, updated);
      return sendJson(res, 200, { ok: true, path: SSH_CONFIG_PATH, exists: true, raw: updated, hosts });
    }
    if (method === 'POST' && pathname === '/api/shell/ssh/connect') {
      const b = await readJsonBody(req);
      const alias = String(b.host || '').trim();
      if (!alias) return sendJson(res, 400, { ok: false, error: 'Host richiesto' });
      const tool = b.mode === 'sftp' ? 'sftp' : 'ssh';
      const c = spawn('wt.exe', [tool, alias], { detached: true, stdio: 'ignore' });
      c.unref();
      return sendJson(res, 200, { ok: true });
    }

    // --- PC & BATTERY HEALTH API ---
    if (method === 'GET' && pathname === '/api/pc/status') {
      const force = parsedUrl.searchParams.get('force') === '1';
      return sendJson(res, 200, await getPcHealthSnapshot(force));
    }
    if (method === 'POST' && pathname === '/api/pc/report') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, await generatePcReport(String(b.type || 'battery'), b.openAfter !== false));
    }
    if (method === 'POST' && pathname === '/api/pc/report/open') {
      const b = await readJsonBody(req);
      const t = String(b.type || 'battery');
      const fp = PC_REPORT_PATHS[t];
      if (!fp || !fs.existsSync(fp)) return sendJson(res, 404, { ok: false, error: srvL('Report non ancora presente sul Desktop. Generane uno prima!', 'Report not found on Desktop yet. Generate one first!') });
      openExternalTarget(fp, 'browser');
      return sendJson(res, 200, { ok: true, path: fp });
    }
    if (method === 'POST' && pathname === '/api/pc/calibration/log') {
      const b = await readJsonBody(req);
      const cfg = loadPcHealthConfig();
      const dateStr = String(b.date || todayISO()).slice(0, 10);
      const xmlBat = await getBatteryXmlMetrics(false);
      const entry = {
        id: uid(),
        date: dateStr,
        healthPct: xmlBat.healthPct,
        fullChargeMwh: xmlBat.fullChargeCapacityMwh || 0,
        designMwh: xmlBat.designCapacityMwh || 0,
        cycleCount: xmlBat.cycleCount || 0,
        note: String(b.note || '').trim()
      };
      cfg.calibrationHistory.unshift(entry);
      cfg.calibrationHistory.sort((a, b2) => (b2.date || '').localeCompare(a.date || ''));
      cfg.lastCalibrationAt = cfg.calibrationHistory[0]?.date || dateStr;
      savePcHealthConfig(cfg);
      return sendJson(res, 200, { ok: true, entry, calibration: computeCalibrationStatus(cfg) });
    }
    if (method === 'DELETE' && pathname.startsWith('/api/pc/calibration/')) {
      const id = pathname.slice('/api/pc/calibration/'.length);
      const cfg = loadPcHealthConfig();
      cfg.calibrationHistory = cfg.calibrationHistory.filter(x => x.id !== id);
      cfg.lastCalibrationAt = cfg.calibrationHistory[0]?.date || '';
      savePcHealthConfig(cfg);
      return sendJson(res, 200, { ok: true, calibration: computeCalibrationStatus(cfg) });
    }
    if (method === 'PUT' && pathname === '/api/pc/calibration/settings') {
      const b = await readJsonBody(req);
      const cfg = loadPcHealthConfig();
      if (b.calibrationIntervalDays !== undefined) cfg.calibrationIntervalDays = Math.max(14, Math.min(365, Number(b.calibrationIntervalDays) || 90));
      if (b.lastCalibrationAt !== undefined) cfg.lastCalibrationAt = String(b.lastCalibrationAt || '').slice(0, 10);
      savePcHealthConfig(cfg);
      return sendJson(res, 200, { ok: true, calibration: computeCalibrationStatus(cfg) });
    }
    if (method === 'POST' && pathname === '/api/pc/powerplan') {
      const b = await readJsonBody(req);
      const guid = String(b.guid || '').trim();
      if (!/^[0-9a-fA-F-]{36}$/.test(guid)) return sendJson(res, 400, { ok: false, error: srvL('GUID piano energetico non valido', 'Invalid power plan GUID') });
      return new Promise((resolve) => {
        execFile('powercfg.exe', ['/setactive', guid], { timeout: 5000, windowsHide: true }, async (err) => {
          if (err) return resolve(sendJson(res, 200, { ok: false, error: srvL('Impossibile cambiare piano energetico', 'Could not switch power plan') }));
          const snap = await getPcHealthSnapshot(false);
          resolve(sendJson(res, 200, { ok: true, snapshot: snap }));
        });
      });
    }
    if (method === 'GET' && pathname === '/api/pc/processes') {
      const sortBy = parsedUrl.searchParams.get('sort') || 'mem';
      return sendJson(res, 200, await getTopProcesses(sortBy, 45));
    }
    if (method === 'POST' && pathname === '/api/pc/processes/kill') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, killPcProcess(b.pid));
    }
        if (method === 'POST' && pathname === '/api/pc/tool') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, await runPcQuickTool(String(b.tool || '')));
    }

    // --- ONEGUI WEB EDITION API ---
    if (method === 'GET' && pathname === '/api/onegui/data') {
      return sendJson(res, 200, getOneGuiSnapshot());
    }
    if (method === 'POST' && pathname === '/api/onegui/launch') {
      const b = await readJsonBody(req);
      const r = sendAhkBridgeCommand({
        action: 'launch',
        hk_raw: String(b.hk_raw || ''),
        hk_display: String(b.hk_display || ''),
        context: String(b.context || 'Global')
      });
      return sendJson(res, 200, r);
    }
    if (method === 'POST' && pathname === '/api/onegui/capture') {
      const b = await readJsonBody(req);
      const reqId = uid();
      const sent = sendAhkBridgeCommand({
        id: reqId,
        action: 'capture',
        prompt: String(b.prompt || '⌨️ Premi la combinazione di tasti (o rotellina)\nPremi Esc per annullare')
      });
      if (!sent.ok) return sendJson(res, 500, sent);
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          pendingAhkCaptures.delete(reqId);
          resolve(sendJson(res, 200, { ok: true, captured: '', timeout: true }));
        }, 7800);
        pendingAhkCaptures.set(reqId, (captured) => {
          clearTimeout(timer);
          pendingAhkCaptures.delete(reqId);
          resolve(sendJson(res, 200, { ok: true, captured: String(captured || '') }));
        });
      });
    }
    if (method === 'POST' && pathname === '/api/onegui/capture-result') {
      const b = await readJsonBody(req);
      const fn = pendingAhkCaptures.get(String(b.id || ''));
      if (fn) fn(String(b.captured || ''));
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'POST' && pathname === '/api/onegui/reload') {
      return sendJson(res, 200, sendAhkBridgeCommand({ action: 'reload' }));
    }
    if (method === 'POST' && pathname === '/api/onegui/create-script') {
      const b = await readJsonBody(req);
      const rawFolder = String(b.folder || 'modules').replace(/[\\/:*?"<>|]/g, '').trim();
      const rawName = String(b.fileName || '').replace(/[\\/:*?"<>|]/g, '').trim();
      const groupName = String(b.groupName || '').trim();
      if (!rawFolder) return sendJson(res, 400, { ok: false, error: 'Folder name is required' });
      const lowFolder = rawFolder.toLowerCase();
      if (lowFolder === 'core' || ONEGUI_IGNORED_DIRS.has(lowFolder)) {
        return sendJson(res, 400, { ok: false, error: `Folder "${rawFolder}" is reserved and cannot be modified.` });
      }
      if (!rawName) return sendJson(res, 400, { ok: false, error: 'File name is required' });
      const fileName = rawName.toLowerCase().endsWith('.ahk') ? rawName : `${rawName}.ahk`;
      const targetDir = path.join(SUITE_DIR, rawFolder);
      ensureDir(targetDir);
      const destFile = path.join(targetDir, fileName);
      if (fs.existsSync(destFile)) {
        return sendJson(res, 409, { ok: false, error: `File "${fileName}" already exists in ${rawFolder}/` });
      }
      const grp = groupName || path.basename(fileName, '.ahk');
      const starter = [
        '; ==============================================================================',
        `; ${path.basename(fileName, '.ahk').toUpperCase()} — Custom InfaHub-AHK Module`,
        '; ==============================================================================',
        '',
        `; GROUP: ${grp}`,
        `; Example hotkey (uncomment to activate):`,
        `; ^!1::Toast("Hello from ${fileName}!") ; Sample custom shortcut`,
        ''
      ].join('\r\n');
      fs.writeFileSync(destFile, starter, 'utf8');

      const autoInclude = b.autoInclude !== false;
      if (autoInclude) {
        const mainFile = path.join(SUITE_DIR, 'Main.ahk');
        const relInc = `${rawFolder}\\${fileName}`;
        const incLine = lowFolder === 'private' ? `#Include *i "${relInc}"` : `#Include "${relInc}"`;
        if (fs.existsSync(mainFile)) {
          const mRaw = fs.readFileSync(mainFile, 'utf8');
          if (!mRaw.toLowerCase().includes(relInc.toLowerCase())) {
            fs.appendFileSync(mainFile, `\r\n${incLine}\r\n`, 'utf8');
          }
        }
      }
      if (b.openInCode) {
        try { spawn('code', ['-g', `${destFile}:6`], { shell: true, detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch {}
      }
      if (autoInclude && b.reloadAfter !== false) {
        sendAhkBridgeCommand({ action: 'reload_suite' });
      }
      return sendJson(res, 200, { ok: true, filePath: destFile, relPath: `${rawFolder}\\${fileName}`, snapshot: getOneGuiSnapshot() });
    }
    if (method === 'POST' && pathname === '/api/onegui/import-ahk') {
      sendAhkBridgeCommand({ action: 'import_ahk' });
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'POST' && pathname === '/api/onegui/shutdown-all') {
      sendAhkBridgeCommand({ action: 'shutdown_all' });
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'POST' && pathname === '/api/onegui/open-classic') {
      return sendJson(res, 200, sendAhkBridgeCommand({ action: 'open_classic' }));
    }
    if (method === 'POST' && pathname === '/api/onegui/open-vscode') {
      const b = await readJsonBody(req);
      const fp = String(b.filePath || '');
      const ln = Number(b.lineNum) || 0;
      if (!fp || !fs.existsSync(fp)) return sendJson(res, 404, { ok: false, error: 'File non trovato' });
      const targetArg = ln > 0 ? `${fp}:${ln}` : fp;
      const c = spawn('cmd.exe', ['/c', 'code', '-g', targetArg], { detached: true, stdio: 'ignore', windowsHide: true });
      c.unref();
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'PUT' && pathname === '/api/onegui/edit-desc') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, oneGuiEditDescription(b.filePath, b.lineNum, b.newDesc));
    }
    if (method === 'PUT' && pathname === '/api/onegui/rebind') {
      const b = await readJsonBody(req);
      return sendJson(res, 200, oneGuiRebindLine(b.filePath, b.lineNum, b.newCombo, Boolean(b.isHotstring)));
    }
    if (method === 'POST' && pathname === '/api/onegui/toggle') {
      const b = await readJsonBody(req);
      const r = oneGuiToggleLine(b.filePath, b.lineNum, Boolean(b.enabled));
      if (r.ok && b.reloadAfter) sendAhkBridgeCommand({ action: 'reload' });
      return sendJson(res, 200, r);
    }
    if (method === 'POST' && pathname === '/api/onegui/disable') {
      const b = await readJsonBody(req);
      const r = oneGuiDisableLine(b.filePath, b.lineNum);
      if (r.ok && b.reloadAfter) sendAhkBridgeCommand({ action: 'reload' });
      return sendJson(res, 200, r);
    }
    if (method === 'PUT' && pathname === '/api/onegui/prefs') {
      const b = await readJsonBody(req);
      const updates = {};
      if (b.prefs) {
        updates.OneGui = {};
        if (b.prefs.treeSort !== undefined) updates.OneGui.TreeSort = String(b.prefs.treeSort);
        if (b.prefs.cmdSort !== undefined) updates.OneGui.CmdSort = String(b.prefs.cmdSort);
        if (b.prefs.cmdSortDesc !== undefined) updates.OneGui.CmdSortDesc = b.prefs.cmdSortDesc ? '1' : '0';
        if (b.prefs.groupView !== undefined) updates.OneGui.GroupView = b.prefs.groupView ? '1' : '0';
      }
      if (b.toggleCollapsedKey !== undefined) {
        updates.CollapsedGroups = { [String(b.toggleCollapsedKey)]: b.isCollapsed ? '1' : '0' };
      }
      writeIniSectionUpdates(ONEGUI_CONFIG_INI, updates);
      return sendJson(res, 200, { ok: true });
    }

    let relFile = pathname === '/' ? 'hub.html' : pathname.replace(/^\/+/, '');
    relFile = path.normalize(relFile).replace(/^(\.\.[/\\])+/, '');
    const fullFile = path.join(WEBUI_DIR, relFile);
    if (fullFile.startsWith(WEBUI_DIR) && fs.existsSync(fullFile) && fs.statSync(fullFile).isFile()) {
      const ext = path.extname(fullFile).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(fullFile).pipe(res);
      return;
    }
    sendJson(res, 404, { ok: false, error: 'Not Found' });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: String(err && err.message || err) });
  }
});

server.listen(PORT, HOST, () => console.log(`InfaHub-AHK Server v${VERSION} listening on http://${HOST}:${PORT}`));
