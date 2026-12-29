// 星核工厂 —— 浏览器客户端入口：网络、输入、界面、检视面板与渲染循环
import {
  TILE, WORLD_W as W, WORLD_H as H, DIRS, ITEMS, RECIPES, BUILDINGS, TECHS, START_RECIPES, MAP_PRESETS, TASKS,
  opposite, rightOf, FLUID_COLORS, BUILD_TABS as DATA_BUILD_TABS, PLACE_ITEMS, MODULES
} from '../shared/data.js';
import { P2PTransport, readLocalSaveForShare, importSharedSaveData } from './p2p.js';
import { sanitizeShareCode, isValidShareCode, uploadShareCode, downloadShareCode, describeShareError, validateSharePayload } from './share.js';
import { EQUIPMENT, ARMOR_GRID, VEHICLE_GRID, equipGridCells, equipmentStats } from '../shared/equipment.js';
import { drawItemIcon, itemIconHTML, hydrateIcons } from './icons.js';
import { Renderer } from './render.js';
import { initMapEditor, openMapEditor, closeMapEditor } from './map-editor.js';
import { startMenuScene, stopMenuScene } from './menu-scene.js';
import { decodeMapPack } from './map-pack.js';
import { unpackLightState, isAutoFurnaceDef, furnaceRecipeForItem, flipDirection, flipBeltTurn, flipSplitterMask, fuelValue, fuelSlotStackLimit, fuelRoom, furnaceInputLimit, footprintOf, blueprintSize, FLUID_WAGON_CAP } from '../shared/world.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ITEM_TO_BUILDING = {};
for (const [type, def] of Object.entries(BUILDINGS)) if (def.item) ITEM_TO_BUILDING[def.item] = type;
const chestSlotsUsed = inv => Object.entries(inv || {}).reduce((s, [k, n]) => s + (n > 0 ? Math.ceil(n / Math.max(1, ITEMS[k]?.stack || 1)) : 0), 0);
const TECH_FOR_RECIPE = {};
for (const [tid, tech] of Object.entries(TECHS)) for (const rid of tech.unlock) TECH_FOR_RECIPE[rid] = tech.name;

// ── 可自定义键位 ──────────────────────────────────────────────
const KEYBIND_STORAGE = 'sf_keybinds';
const KEY_ACTIONS = [
  { id: 'moveUp', label: '向上移动', group: '移动与战斗', def: 'KeyW' },
  { id: 'moveDown', label: '向下移动', group: '移动与战斗', def: 'KeyS' },
  { id: 'moveLeft', label: '向左移动', group: '移动与战斗', def: 'KeyA' },
  { id: 'moveRight', label: '向右移动', group: '移动与战斗', def: 'KeyD' },
  { id: 'shoot', label: '开火', group: '移动与战斗', def: 'Space' },
  { id: 'pickup', label: '按住拾取物品', group: '移动与战斗', def: 'KeyF' },
  { id: 'rotate', label: '顺时针旋转', group: '建造操作', def: 'KeyR' },
  { id: 'flipH', label: '水平翻转', group: '建造操作', def: 'KeyH' },
  { id: 'flipV', label: '垂直翻转', group: '建造操作', def: 'KeyV' },
  { id: 'beltTurn', label: '切换传送带弯道', group: '建造操作', def: 'KeyC' },
  { id: 'pick', label: '拾取建筑', group: '建造操作', def: 'KeyQ' },
  { id: 'placeOne', label: '放下 1 个物品', group: '建造操作', def: 'KeyZ' },
  { id: 'inventory', label: '打开背包 / 手搓', group: '界面', def: 'KeyE' },
  { id: 'tasks', label: '打开任务面板', group: '界面', def: 'KeyJ' },
  { id: 'tech', label: '打开科技树', group: '界面', def: 'KeyT' },
  { id: 'blueprints', label: '打开蓝图库', group: '界面', def: 'KeyB' },
  { id: 'map', label: '打开 / 关闭大地图', group: '界面', def: 'KeyM' },
  { id: 'chat', label: '打开聊天', group: '界面', def: 'Enter' },
  { id: 'vehicle', label: '进入 / 离开载具', group: '其他', def: 'Tab' },
  { id: 'wireGreen', label: '绿线接线模式', group: '其他', alt: true, def: 'KeyG' },
  { id: 'wireRed', label: '红线接线模式', group: '其他', alt: true, def: 'KeyR' }
];
const KEY_DEFAULT_BINDS = Object.freeze(Object.fromEntries(KEY_ACTIONS.map(a => [a.id, a.def])));
const IGNORED_KEY_CODES = new Set(['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'Escape', 'OSLeft', 'OSRight']);
const KEY_NAMES = {
  Space: '空格', Enter: 'Enter', Tab: 'Tab', Backspace: '退格', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End',
  PageUp: 'PgUp', PageDown: 'PgDn', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  CapsLock: '大写锁定', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', NumpadAdd: '小键盘+', NumpadSubtract: '小键盘-',
  NumpadMultiply: '小键盘*', NumpadDivide: '小键盘/', NumpadDecimal: '小键盘.', NumpadEnter: '小键盘Enter'
};
function keyName(code) {
  if (!code) return '未绑定';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return '小键盘' + code.slice(6);
  return code;
}
function keyActionLabel(actionId) {
  const a = KEY_ACTIONS.find(x => x.id === actionId);
  if (!a) return keyName(actionId);
  return (a.alt ? 'Alt+' : '') + keyName(G.keybinds[actionId]);
}
function loadKeybinds() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEYBIND_STORAGE) || 'null'); } catch (_) { raw = null; }
  const result = {}, usedPlain = new Set(), usedAlt = new Set();
  for (const a of KEY_ACTIONS) {
    let code = raw && typeof raw === 'object' && typeof raw[a.id] === 'string' ? raw[a.id] : '';
    if (!code || IGNORED_KEY_CODES.has(code) || !/^[A-Za-z0-9]+$/.test(code)) code = a.def;
    const used = a.alt ? usedAlt : usedPlain;
    if (used.has(code)) code = a.def;
    if (used.has(code)) code = '';
    result[a.id] = code; used.add(code);
  }
  return result;
}
function saveKeybinds() { try { localStorage.setItem(KEYBIND_STORAGE, JSON.stringify(G.keybinds)); } catch (_) { /* ignore */ } }
function actionForEvent(e) {
  const alt = !!e.altKey;
  return KEY_ACTIONS.find(a => !!a.alt === alt && G.keybinds[a.id] === e.code) || null;
}
function plainActionForCode(code) { return KEY_ACTIONS.find(a => !a.alt && G.keybinds[a.id] === code) || null; }

const BUILD_TABS = DATA_BUILD_TABS.map(t => ({
  id: t.id, name: t.id,
  items: PLACE_ITEMS.filter(p => p.tab === t.id && p.item).map(p => p.item).filter((v, i, a) => a.indexOf(v) === i)
})).filter(t => t.items.length);
const TAB_ITEM_SET = new Set(BUILD_TABS.flatMap(t => t.items));
const SIGNAL_ITEMS = Object.values(ITEMS).filter(i => i.cat !== 'building' && (i.stack > 0 || i.fluid));
const FUEL_ITEMS = Object.values(ITEMS).filter(i => i.fuel > 0);

const G = {
  ws: null, transport: null, p2p: false, connected: false, joined: false, code: null, host: false, playerId: null,
  roomName: '', saveId: null,
  playerName: readStoredPlayerName() || ('工程师' + (1000 + Math.floor(Math.random() * 9000))),
  state: null, tileMap: new Map(), renderer: null,
  camera: { x: W / 2 + 0.5, y: H / 2 + 0.5 }, zoom: 1.05, cameraLocked: false,
  localPos: { x: W / 2 + 0.5, y: H / 2 + 0.5 }, lastMoveSend: 0, localFace: null, moveSeq: 0, _wasMoving: false,
  keys: new Set(), mouse: { sx: 0, sy: 0, wx: W / 2 + 0.5, wy: H / 2 + 0.5 }, hover: null, hoverEntityId: null, pointerOverUi: false,
  selected: null, buildDir: 0, buildTurn: 0, buildSplitterOutputs: 5, bpFlipH: false, bpFlipV: false,
  buildTab: (BUILD_TABS.find(t => t.items.includes('stone-furnace')) || BUILD_TABS[0]).id,
  mode: 'normal', wireFrom: null, wireColor: 'red',
  inspectorId: null, modal: null, invFilter: 'all', invTab: 'backpack', invTransferTarget: null, craftSearch: '', craftCat: 'logistics', techSelected: null, techSearch: '', techFilter: 'all', techZoom: 0.85, invSearch: '',
  buildCapture: false, captureStart: null, preEdit: false,
  effects: [], chatLog: [], minimapOn: true, bigMapOpen: false, bigMap: { zoom: 1, cx: W / 2, cy: H / 2 }, lastBigMap: 0,
  fps: 60, frames: 0, fpsAcc: 0, lastFrame: 0, lastMinimap: 0, lastHud: 0, lastInspector: 0,
  mouseDown: false, harvestTimer: 0, shooting: false, fireTimer: 0, pickupHeld: false, pickupTimer: 0, quickDrag: null,
  touchMode: false, touch: { moveX: 0, moveY: 0, shooting: false, aim: null, stickId: null },
  touchPlacePreview: null,
  soundOn: localStorage.getItem('sf_sound') !== 'off', soundVolume: Number(localStorage.getItem('sf_vol') || 0.35),
  audio: null, pendingDeleteSave: null, pendingMsgs: [], roomReqAt: 0, lastSnapshotTime: 0, toastTimes: {}, _trackerSig: '', trackerHidden: false,
  trackerExpanded: false, hudTier: 'standard', renderQuality: localStorage.getItem('sf_quality') || 'high',
  reconnectTries: 0, _lastTrackerLayout: 0, _lastAutoSave: 0, _lastNetPing: 0, _lastDepleteWarn: 0, _warnedOre: {},
  blueprintView: 'all', recentBlueprints: [], lastImportPreview: null,
  blueprintInstant: false, updateBlocked: false, _updateWatchersInstalled: false, _lastUpdateCheckAt: 0,
  bpTab: 'mine', bpFilter: 'all', _bpCatalog: null, _bpCatalogLoading: false,
  keybinds: loadKeybinds(), keyCapture: null,
  hintDefault: ''
};

// ── 小工具 ──────────────────────────────────────────────────
function localPlayer() { return G.state?.players?.[G.playerId] || null; }
function invCount(item) { const p = localPlayer(); if (G.state?.creative) return 9999; return p?.inv?.[item] || 0; }
function isCreative() { return !!G.state?.creative; }
function toast(text, kind = '') {
  const now = Date.now();
  if (G.toastTimes[text] && now - G.toastTimes[text] < 800) return;
  G.toastTimes[text] = now;
  const box = $('toasts');
  // 同一位置只保留最新一条：新提示到来时立即移除上一条，再在原位显示新提示
  clearTimeout(G.toastFadeTimer);
  clearTimeout(G.toastTimer);
  box.replaceChildren();
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = text;
  box.appendChild(el);
  G.toastFadeTimer = setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(-6px)'; el.style.transition = 'all .3s'; }, 2600);
  G.toastTimer = setTimeout(() => el.remove(), 3000);
}
function wsSend(obj) {
  if (G.ws && G.ws.readyState === 1) { try { G.ws.send(JSON.stringify(obj)); } catch (e) { /* ignore */ } return true; }
  // 连接尚未建立时先排队，握手成功后自动补发，避免玩家点按钮没反应
  if (G.ws && G.ws.readyState === 0) { G.pendingMsgs.push(obj); return true; }
  return false;
}
// 开房/加入请求做短时间防抖，避免双击或连点一次创建多个存档与残留房间
function sendRoomRequest(obj) {
  const now = Date.now();
  if (now - G.roomReqAt < 1500) { toast('操作太快，请稍候再试一次', 'warn'); return false; }
  G.roomReqAt = now;
  if (!wsSend(obj)) { G.roomReqAt = 0; toast('正在连接服务器，请稍候再试', 'warn'); return false; }
  return true;
}
function setJoinStatus(text, bad = false) {
  const st = $('joinStatus'); if (!st) return;
  st.textContent = text || '';
  st.classList.toggle('hidden', !text);
  st.classList.toggle('bad', !!bad);
}
function setJoinBusy(busy, text = '') {
  G.joinBusy = !!busy;
  const btn = $('btnJoin'), inp = $('joinCode');
  if (btn) { btn.disabled = !!busy; btn.textContent = busy ? '连接中…' : '进入房间'; }
  if (inp) inp.disabled = !!busy;
  if (busy) setJoinStatus(text || '正在连接房间…');
  else setJoinStatus('');
}
function action(a) { wsSend({ t: 'action', action: a }); }
function fmtTime(sec) {
  const d = Math.floor(sec / 420) + 1, h = Math.floor((sec % 420) / 17.5), m = Math.floor((sec % 17.5) * 60 / 17.5);
  return `第 ${d} 天 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
const FLUID_WAGON_RATE_TEXT = '1200 流体/秒';
function fmtNum(n) { n = Number(n) || 0; if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'; if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k'; return String(Math.round(n)); }
function dayText(dayTime) {
  const f = Math.max(0, Math.min(1, 0.2 + 0.8 * Math.sin(dayTime * Math.PI * 2)));
  return f > 0.78 ? '白天' : f > 0.48 ? '晨昏' : '夜晚';
}
function truncate(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

// ── 音频：纯 WebAudio 合成，无外部音频文件 ───────────────────
function ensureAudio() {
  if (!G.soundOn) return null;
  try {
    if (!G.audio) G.audio = new (window.AudioContext || window.webkitAudioContext)();
    if (G.audio.state === 'suspended') G.audio.resume();
    return G.audio;
  } catch (e) { return null; }
}
function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  const ac = ensureAudio(); if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * G.soundVolume), t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(ac.destination); osc.start(t0); osc.stop(t0 + dur + 0.03);
}
function noise(dur, gain = 0.08, when = 0, highpass = 800) {
  const ac = ensureAudio(); if (!ac) return;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate); const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = highpass;
  const g = ac.createGain(); g.gain.value = gain * G.soundVolume;
  src.connect(f); f.connect(g); g.connect(ac.destination); src.start(ac.currentTime + when);
}
const SOUND_THROTTLE = { insert: 70, click: 45, shoot: 40, laser: 45, flame: 55, splat: 45, spit: 45, explosion: 50 };
function playSound(name) {
  if (!G.soundOn) return;
  const lim = SOUND_THROTTLE[name] || 0;
  if (lim) {
    const now = performance.now();
    G._sfxAt = G._sfxAt || {};
    if (now - (G._sfxAt[name] || -1e9) < lim) return;
    G._sfxAt[name] = now;
  }
  switch (name) {
    case 'place': tone(260, 0.07, 'triangle', 0.1, 0, 170); noise(0.05, 0.04, 0.01, 1200); break;
    case 'remove': tone(190, 0.09, 'sawtooth', 0.07, 0, 90); noise(0.06, 0.04, 0, 500); break;
    case 'insert': tone(520, 0.035, 'sine', 0.035); break;
    case 'shoot': noise(0.09, 0.12, 0, 500); tone(160, 0.08, 'square', 0.08, 0, 60); break;
    case 'laser': tone(1100, 0.1, 'sawtooth', 0.05, 0, 380); break;
    case 'kill': tone(140, 0.18, 'sawtooth', 0.08, 0, 55); noise(0.14, 0.06, 0, 300); break;
    case 'hurt': tone(120, 0.2, 'sawtooth', 0.1, 0, 60); noise(0.12, 0.08, 0, 260); break;
    case 'alert': tone(440, 0.18, 'square', 0.06); tone(330, 0.24, 'square', 0.06, 0.2); break;
    case 'research': tone(660, 0.09, 'sine', 0.035); tone(880, 0.09, 'sine', 0.03, 0.09); break;
    case 'tech': tone(523, 0.12, 'triangle', 0.08); tone(659, 0.12, 'triangle', 0.08, 0.11); tone(784, 0.2, 'triangle', 0.09, 0.22); break;
    case 'victory': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, i * 0.16)); break;
    case 'fuel': tone(300, 0.09, 'triangle', 0.06, 0, 420); break;
    case 'click': tone(620, 0.035, 'sine', 0.04); break;
    case 'wire': tone(760, 0.06, 'square', 0.035, 0, 980); break;
    case 'empty': tone(180, 0.06, 'square', 0.035); break;
    case 'chat': tone(720, 0.05, 'sine', 0.03); break;
    case 'beep': tone(880, 0.12, 'square', 0.05); tone(880, 0.12, 'square', 0.05, 0.18); break;
    case 'respawn': tone(392, 0.15, 'sine', 0.06); tone(523, 0.2, 'sine', 0.06, 0.14); break;
    case 'spit': tone(560, 0.12, 'sawtooth', 0.055, 0, 190); noise(0.08, 0.035, 0, 1400); break;
    case 'splat': noise(0.2, 0.075, 0, 220); tone(190, 0.2, 'sine', 0.07, 0, 75); break;
  }
}

// ── 网络连接 ────────────────────────────────────────────────
function attachSocket(sock) {
  G.ws = sock;
  sock.onopen = () => {
    G.connected = true;
    sock.send(JSON.stringify({ t: 'list-saves' }));
    const queued = G.pendingMsgs.splice(0);
    for (const m of queued) { try { sock.send(JSON.stringify(m)); } catch (e) { /* ignore */ } }
  };
  sock.onclose = () => {
    G.connected = false;
    G.pendingMsgs.length = 0;
    if (G.joined) showFatal('与房间的连接已断开。请确认本地服务仍在运行，然后刷新页面重新加入。');
    else if (!G.p2p) setTimeout(connectWS, 1800);
  };
  sock.onerror = () => {};
  sock.onmessage = ev => {
    let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; }
    handleMessage(msg);
  };
}
function connectWS() {
  if (!connectWS._pageHideBound) {
    connectWS._pageHideBound = true;
    window.addEventListener('pagehide', ev => {
      if (ev && ev.persisted) return;
      if (G.p2p || !G.joined || G.host) return;
      try { if (G.ws && G.ws.readyState === 1) G.ws.send(JSON.stringify({ t: 'leave-room' })); } catch (e) { /* ignore */ }
    });
  }
  if (G.p2p) {
    // 静态网站 / P2P 模式：房主浏览器运行模拟核心，玩家用 PeerJS(WebRTC) 直连房主
    // 本机事件直通 handleMessage，避免本地 20Hz 快照走 JSON.stringify/JSON.parse
    const t = new P2PTransport(msg => handleMessage(msg));
    G.transport = t;
    attachSocket(t);
    t.start();
    return;
  }
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  attachSocket(new WebSocket(`${proto}://${location.host}/ws`));
}
function handleMessage(msg) {
  switch (msg.t) {
    case 'saves': renderSaveList(msg.saves || []); break;
    case 'joined': setJoinBusy(false); setJoinStatus(''); onJoined(msg); break;
    case 'join-progress': {
      setJoinBusy(true, msg.text || '正在连接房间…');
      if (/自动重连|连接中断/.test(msg.text || '')) { G.reconnectTries++; G._reconnecting = true; }
      if (msg.toast && msg.text) toast(msg.text, 'warn');
      break;
    }
    case 'state': {
      if (msg.delta) { applySnapshotDelta(msg); break; }
      if (msg.localHost) { applyLocalHostState(msg); break; }
      if (msg.seq != null && Number.isFinite(Number(msg.seq))) {
        if (G._stateSeq != null && Number(msg.seq) <= G._stateSeq) break;
        G._stateSeq = Number(msg.seq);
      }
      onSnapshot(msg.state);
      break;
    }
    case 'map-chunk': applyMapChunk(msg); break;
    case 'move-remote': {
      const p = G.state?.players?.[msg.id];
      if (p && msg.id !== G.playerId) {
        p.x = msg.x; p.y = msg.y; p.dir = msg.dir; p.face = msg.face; p.moveSeq = msg.seq;
      }
      break;
    }
    case 'events': for (const e of msg.events || []) handleEvent(e); break;
    case 'room-closed': setJoinBusy(false); onRoomClosed(msg.reason || '房间已关闭'); break;
    case 'left': setJoinBusy(false); returnToLobby(); break;
    case 'toast': toast(msg.text || ''); break;
    case 'error': {
      G.roomReqAt = 0;
      const joinFailed = !!G.joinBusy;
      setJoinBusy(false);
      if (joinFailed && !G.joined) setJoinStatus(msg.message || '加入房间失败，请检查房间号后重试', true);
      toast(msg.message || '发生错误', 'bad');
      break;
    }
    case 'pong': break;
  }
}
function finishMapSync() {
  if (!G.state) return;
  G.mapSyncProgress = 1;
  rebuildTileMap();
  if (G.renderer) { G.renderer._miniSeed = null; G.renderer.buildMap(); G.renderer.buildFog(); }
  const lp = localPlayer();
  if (lp && !G.localPos) { G.localPos = { x: lp.x, y: lp.y }; G.camera.x = lp.x; G.camera.y = lp.y; }
  updateHud(true);
  toast('地图加载完成', 'good');
}
async function applyMapChunk(c) {
  if (!c) return;
  if (!G.state) {
    // 极端情况下地图分片早于 joined 到达，先缓存，等世界状态就绪后按到达顺序补应用
    if (!Array.isArray(G._pendingMapChunks)) G._pendingMapChunks = [];
    G._pendingMapChunks.push(c);
    return;
  }
  if (c.compact) {
    if (c.index === 0 || !Array.isArray(G._mapPackParts)) { G._mapPackParts = []; G._mapPackGz = !!c.gz; }
    G._mapPackParts[c.index] = c.data || '';
    G.mapSyncProgress = c.total ? (c.index + 1) / c.total : 0;
    if (!c.done) return;
    const parts = G._mapPackParts; G._mapPackParts = null;
    try {
      const res = await decodeMapPack(parts.join(''), G._mapPackGz, W, H);
      if (!G.state) return;
      G.state.map = {
        terrain: Array.from(res.terrain),
        ore: Array.from(res.ore),
        oreAmt: Array.from(res.oreAmt)
      };
      G.state.fog = Array.from(res.fog);
      finishMapSync();
    } catch (e) {
      console.error('[地图] 整包解压失败', e);
      G.mapSyncProgress = 0;
      toast('地图解压失败，请重新加入房间', 'bad');
    }
    return;
  }
  if (!G.state.map) G.state.map = { terrain: new Array(W * H).fill(0), ore: new Array(W * H).fill(0), oreAmt: new Array(W * H).fill(0) };
  if (!Array.isArray(G.state.fog) || G.state.fog.length !== W * H) G.state.fog = new Array(W * H).fill(1);
  const m = G.state.map, cw = c.w, ch = c.h;
  for (let ry = 0; ry < ch; ry++) {
    const dst = (c.y + ry) * W + c.x, src = ry * cw;
    for (let rx = 0; rx < cw; rx++) {
      const di = dst + rx, si = src + rx;
      if (di < 0 || di >= W * H) continue;
      if (c.terrain) m.terrain[di] = c.terrain[si];
      if (c.ore) m.ore[di] = c.ore[si];
      if (c.oreAmt) m.oreAmt[di] = c.oreAmt[si];
      if (c.fog) G.state.fog[di] = c.fog[si];
    }
  }
  if (c.done) finishMapSync();
  else G.mapSyncProgress = c.total ? (c.index + 1) / c.total : 0;
}
function onJoined(msg) {
  const reconnecting = !!G._reconnecting || G.reconnectTries > 0;
  G._reconnecting = false;
  const prevMap = G.state?.map, prevFog = G.state?.fog;
  if (msg && msg.state && !msg.state.map) {
    if (msg.resume && prevMap && prevMap.terrain?.length === W * H && prevMap.ore?.length === W * H && prevMap.oreAmt?.length === W * H) {
      // 中断重连时客户端已有完整地图，直接沿用，房主不再重发整张 640×640 地图
      msg.state.map = prevMap;
      if (Array.isArray(prevFog) && prevFog.length === W * H) msg.state.fog = prevFog;
      if (!Array.isArray(msg.state.fog) || msg.state.fog.length !== W * H) msg.state.fog = new Array(W * H).fill(1);
      G.mapSyncProgress = 1;
    } else {
      msg.state.map = { terrain: new Array(W * H).fill(0), ore: new Array(W * H).fill(0), oreAmt: new Array(W * H).fill(0) };
      if (!Array.isArray(msg.state.fog) || msg.state.fog.length !== W * H) msg.state.fog = new Array(W * H).fill(1);
      G.mapSyncProgress = 0;
    }
  } else G.mapSyncProgress = 1;
  G.joined = true; G.roomReqAt = 0; G.trackerHidden = false; G._trackerSig = ''; G.code = msg.code; G.playerId = msg.playerId; G.host = !!msg.host;
  G.moveSeq = 0; G._wasMoving = false; G.lastMoveSend = 0;
  G.roomName = msg.roomName || '存档'; G.saveId = msg.saveId;
  // 直连房间的 joined 包会带上房主差量链当前序号：joined 状态直接对齐到该序号，
  // 后续差量快照可以无缝叠加，不必刚进房间就再额外请求一份全量 key 快照
  G._stateSeq = (msg.stateSeq != null && Number.isFinite(Number(msg.stateSeq))) ? Number(msg.stateSeq) : null;
  G._hostEntityRev = msg.host ? (Number(msg.entityRev) || 0) : null;
  G._lastResyncReq = 0;
  if (G._stateSyncTimer) { clearTimeout(G._stateSyncTimer); G._stateSyncTimer = null; }
  G._entitiesVersion = (G._entitiesVersion || 0) + 1;
  G.state = msg.state;
  rebuildTileMap();
  {
    const pending = G._pendingMapChunks;
    G._pendingMapChunks = null;
    if (Array.isArray(pending) && pending.length) {
      (async () => { for (const c of pending) { await applyMapChunk(c); } })();
    }
  }
  const p = localPlayer();
  if (p) { G.localPos = { x: p.x, y: p.y }; G.localFace = Number.isFinite(p.face) ? p.face : null; G.camera.x = p.x; G.camera.y = p.y; G._lastVehicleId = p.vehicleId || null; }
  G.selected = null; G.mode = 'normal'; G.wireFrom = null; G.inspectorId = null; G.modal = null; G.pointerOverUi = false; G.quickDrag = null;
  G.blueprintInstant = false; G.buildCapture = false; G.captureStart = null; G.preEdit = false; G.cameraLocked = false; G.zoom = 1.05;
  G.chatLog = (G.state.chat || []).slice(-8).map(c => ({ ...c }));
  G.effects = [];
  $('lobby').classList.add('hidden'); stopMenuScene();
  $('hud').classList.remove('hidden'); $('modal').classList.add('hidden'); closeBigMap(); $('bigMapOverlay')?.classList.add('hidden');
  $('deathOverlay').classList.add('hidden'); $('victoryOverlay').classList.add('hidden');
  if (!G.renderer) { G.renderer = new Renderer($('game'), G); } else { G.renderer.mapBuilt = false; }
  G.renderer._miniSeed = null;
  G.renderer.buildMap();
  G.renderer.buildFog();
  if (!Array.isArray(G.state.fog) || G.state.fog.length !== W * H) G.state.fog = new Array(W * H).fill(1);
  G._trackerSig = '';
  // 桌面宽屏默认展开任务抽屉；手机（宽度 < 900px 或粗指针触屏）默认折叠为摘要
  const coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  G.trackerExpanded = !G.mobileUi || ((window.innerWidth || 0) >= 900 && !coarsePointer);
  $('questTracker')?.classList.add('hidden');
  syncQuestTrackerDrawer();
  renderBuildTabs(); renderBuildItems(); updateHint(); renderChatLog(); updateHud(true); renderQuestTracker();
  toast(`房间 ${G.code} 已开启${msg.isNew ? '（新存档）' : ''}`, 'good');
  if (msg.notice) setTimeout(() => toast(msg.notice, 'warn'), 260);
  if (!G.host) toast(`已加入房间 ${G.code}，和房主一起建设同一座工厂`, 'good');
  if (reconnecting) {
    G.reconnectTries = 0;
    toast('已自动重连，背包与位置已恢复', 'good');
  }
  const viaRelay = G.p2p && !G.host && !!G.transport?.relayMode;
  G.netMode = G.p2p ? (G.host ? 'host' : (viaRelay ? 'relay' : 'webrtc')) : 'server';
  if (viaRelay && !G._relayHintShown) {
    G._relayHintShown = true;
    toast('WebRTC 穿透失败，已切换备用中继线路（延迟可能略高）', 'warn');
  }
  if (G.state?.creative) toast('创造模式：无限物品、免费建造、全部科技已解锁、角色无敌', 'good');
  playSound('click');
  // 加入包已带完整世界状态；先等房主的下一次常规全量/差量快照对齐序号，只有超时仍未收到才请求重同步，
  // 避免刚进房间就额外再要一份完整快照、在存档很大时把房主上行和客户端主线程一起压垮
  if (!G.host && G.p2p) ensureStateSyncSoon();
}
function requestStateResync() {
  if (G.host || !G.joined || !G.p2p) return;
  const now = performance.now();
  if (G._lastResyncReq && now - G._lastResyncReq < 600) return;
  G._lastResyncReq = now;
  wsSend({ t: 'state-resync' });
}
function ensureStateSyncSoon() {
  if (G._stateSyncTimer || G.host || !G.p2p) return;
  G._stateSyncTimer = setTimeout(() => {
    G._stateSyncTimer = null;
    if (G.joined && !G.host && G.p2p && G._stateSeq == null) requestStateResync();
  }, 500);
}
function applySnapshotDelta(msg) {
  if (!G.state) return;
  const seq = Number(msg.seq);
  if (!Number.isFinite(seq)) return;
  if (G._stateSeq == null) { ensureStateSyncSoon(); return; }
  if (seq <= G._stateSeq) return; // 乱序/重复旧快照
  if (msg.base !== G._stateSeq) { G._stateSeq = null; ensureStateSyncSoon(); return; }
  const ents = G.state.entities || (G.state.entities = {});
  let tileDirty = false, entityDirty = false, unpacked = false;
  const set = msg.set || {};
  for (const id in set) {
    if (!unpacked) { unpacked = true; unpackLightState({ entities: set }); }
    const old = ents[id], ne = set[id];
    if (!old || old.type !== ne.type || old.x !== ne.x || old.y !== ne.y || (old.dir || 0) !== (ne.dir || 0) || !!old.ghost !== !!ne.ghost) tileDirty = true;
    ents[id] = ne;
    entityDirty = true;
  }
  for (const id of msg.del || []) {
    if (Object.prototype.hasOwnProperty.call(ents, id)) { delete ents[id]; tileDirty = true; entityDirty = true; }
  }
  G._stateSeq = seq;
  applySnapshotPatch(msg.fields || {}, tileDirty, entityDirty);
}
function onSnapshot(s) {
  if (!G.state || !s) return;
  unpackLightState(s);
  applySnapshotPatch(s, true, true);
}
// 房主本机快照：G.state 与房间状态共享 entities/players 等可变对象，只需要同步顶层字段；
// 只有实体版本变化（新增/拆除/旋转/迁移）时才重建占格索引，避免每 45ms 全量重建
function applyLocalHostState(msg) {
  if (!G.state || !msg.state) return;
  const rev = Number(msg.entityRev) || 0;
  const structural = rev !== G._hostEntityRev;
  if (structural) G._hostEntityRev = rev;
  // 结构变化（新增/拆除/旋转/翻转）必须同时递增实体版本，渲染器才会重建实体列表、静态分块与电线缓存
  applySnapshotPatch(msg.state, structural, structural);
}
function applySnapshotPatch(patch, tileDirty = false, entityDirty = tileDirty) {
  const map = G.state.map;
  const fog = G.state.fog;
  G.state = Object.assign({}, G.state, patch);
  G.state.map = map;
  if (fog) G.state.fog = fog; // 迷雾只在 joined 时全量下发，之后靠 fog 增量事件更新
  else if (Array.isArray(patch.fog)) G.state.fog = patch.fog;
  // 实体列表每份快照都会替换为新对象，必须递增版本让渲染器刷新引用；
  // 但占格索引只有新增/删除建筑、类型/位置/朝向/幽灵状态变化时才需要重建，避免每个快照 O(N) 重建整张图块表
  if (entityDirty) G._entitiesVersion = (G._entitiesVersion || 0) + 1;
  if (tileDirty) rebuildTileMap();
  const p = localPlayer();
  if (p) {
    const vehicleNow = p.vehicleId || null;
    if (vehicleNow !== G._lastVehicleId) {
      G._lastVehicleId = vehicleNow;
      if (vehicleNow) {
        const veh = G.state.entities?.[vehicleNow];
        if (veh) {
          G.localPos = { x: veh.x + 0.5, y: veh.y + 0.5 };
          G.camera.x = G.localPos.x; G.camera.y = G.localPos.y; G.cameraLocked = false;
        }
      } else {
        G.localPos = { x: p.x, y: p.y };
        G.camera.x = p.x; G.camera.y = p.y;
      }
      updateHint();
      updateHud(true);
    }
    if (p.dead) { /* 死亡时服务端位置为准 */ }
    else {
      const d = Math.hypot(p.x - G.localPos.x, p.y - G.localPos.y);
      const movingNow = G.keys.size > 0 || Math.hypot(G.touch.moveX || 0, G.touch.moveY || 0) > 0.18;
      const ackSeq = Number.isFinite(Number(p.moveSeq)) ? Number(p.moveSeq) : null;
      const staleAck = movingNow && ackSeq != null && (G.moveSeq - ackSeq) > 4;
      // 房主快照落后（网络抖动/切后台卡顿）时不把本地预测位置硬拉回去，否则会反复瞬移；
      // 房主会按最大步长追赶，等确认追上后若仍有异常偏差再校正。
      if (d > 3.2 && !staleAck) G.localPos = { x: p.x, y: p.y };
    }
  }
  G.lastSnapshotTime = performance.now();
  if (G.modal === 'inventory' && G.invTransferTarget && !modalTransferEntity()) {
    G.invTransferTarget = null;
    renderModal('inventory');
    const mb = $('modalBody'); if (mb) hydrateIcons(mb);
  }
  liveUpdateTasksUI();
  liveUpdateCraftUI();
}
// 手搓配方四大分类：与原版一致的物流、生产、零件、武器
const CRAFT_CATS = [
  { id: 'logistics', name: '物流' },
  { id: 'production', name: '生产' },
  { id: 'parts', name: '零件' },
  { id: 'combat', name: '武器' }
];
const CRAFT_COMBAT_IDS = new Set([
  'grenade', 'cluster-grenade', 'cliff-explosives', 'poison-capsule', 'slowdown-capsule',
  'defender-capsule', 'distractor-capsule', 'destroyer-capsule'
]);
const CRAFT_PRODUCTION_IDS = new Set(['pumpjack', 'oil-refinery', 'chemical-plant']);
const CRAFT_LOGISTICS_IDS = new Set(['barrel', 'landfill', 'hazard-concrete', 'refined-hazard-concrete', 'car', 'tank', 'spidertron']);
function craftCategoryOf(r) {
  const itemId = r?.results?.[0]?.item || r?.id || '';
  const it = ITEMS[itemId] || {};
  const b = BUILDINGS[itemId] || {};
  const tab = b.tab || '';
  // 武器：弹匣/炮弹、枪械与喷火器、护甲、个人装备、炮塔与防御工事、手雷与胶囊
  if (['ammo', 'tool', 'equipment'].includes(it.cat) || /-equipment$/.test(itemId) || /^(light|heavy|modular|power)-armor(-mk2)?$/.test(itemId)) return 'combat';
  if (tab === '炮塔与防御' || CRAFT_COMBAT_IDS.has(itemId)) return 'combat';
  // 物流：传送带、机械臂、箱子、管道、电力、铁路、机器人、电路控制、载具与地形
  if (b.belt || b.underground || b.splitter || itemId === 'transport-belt' || itemId === 'underground-belt') return 'logistics';
  if (['传送带', '机械臂与物流', '流体', '电力', '铁路', '物流', '电路', '特殊'].includes(tab)) {
    return CRAFT_PRODUCTION_IDS.has(itemId) ? 'production' : 'logistics';
  }
  if (CRAFT_LOGISTICS_IDS.has(itemId)) return 'logistics';
  // 生产：采矿/熔炼/组装/研究/火箭等生产建筑与模块
  if (tab === '生产' || it.cat === 'module' || CRAFT_PRODUCTION_IDS.has(itemId)) return 'production';
  // 零件：中间材料、电路板、各类科技包、燃料棒、火箭部件等
  if (it.cat === 'material' || it.cat === 'science') return 'parts';
  return 'parts';
}
function craftCatTabsHTML() {
  return `<div class="modal-tabs inv-filter-tabs craft-cat-tabs">${CRAFT_CATS.map(c => `<button class="modal-tab ${G.craftCat === c.id ? 'active' : ''}" data-craft-cat="${c.id}">${escapeHTML(c.name)}</button>`).join('')}</div>`;
}
// 手搓配方列表模型：按所选大类与材料是否足够划分可制造/不可制造，并记录新变为可制造的配方顺序
function craftListModel(p) {
  const creative = isCreative();
  const cs = (G.craftSearch || '').trim().toLowerCase();
  const cat = CRAFT_CATS.some(c => c.id === G.craftCat) ? G.craftCat : 'logistics';
  const handRecipes = Object.values(RECIPES).filter(r => (r.machineCats || [r.cat]).includes('hand') && isRecipeUnlocked(r.id));
  const catOrder = new Map(CRAFT_CATS.map((c, i) => [c.id, i]));
  const catOf = r => craftCategoryOf(r);
  const filtered = handRecipes.filter(r => {
    if (catOf(r) !== cat) return false;
    if (!cs) return true;
    const hay = `${r.name || ''} ${r.id || ''} ${r.cat || ''} ${catOf(r)} ${r.results.map(g => `${g.item} ${ITEMS[g.item]?.name || ''}`).join(' ')} ${r.ingredients.map(g => `${g.item} ${ITEMS[g.item]?.name || ''}`).join(' ')}`.toLowerCase();
    return hay.includes(cs);
  });
  const canCraft = r => creative || r.ingredients.every(g => ingredientCountOf(p, g.item) >= g.count);
  const defaultSorted = [...handRecipes].sort((a, b) => (catOrder.get(catOf(a)) ?? 9) - (catOrder.get(catOf(b)) ?? 9) || a.name.localeCompare(b.name));
  const craftableMap = {};
  for (const r of defaultSorted) craftableMap[r.id] = canCraft(r);
  const prevMap = G._craftPrevCraftable;
  let craftOrder = Array.isArray(G._craftOrder) ? G._craftOrder.filter(id => craftableMap[id] && handRecipes.some(r => r.id === id)) : [];
  if (prevMap) {
    // 只有「由不可制造变为可制造」的配方追加到可制造区最末尾，其余配方保持原有顺序
    for (const r of defaultSorted) {
      if (craftableMap[r.id] && prevMap[r.id] === false && !craftOrder.includes(r.id)) craftOrder.push(r.id);
    }
  } else {
    craftOrder = defaultSorted.filter(r => craftableMap[r.id]).map(r => r.id);
  }
  for (const r of defaultSorted) if (craftableMap[r.id] && !craftOrder.includes(r.id)) craftOrder.push(r.id);
  G._craftPrevCraftable = craftableMap;
  G._craftOrder = craftOrder;
  const orderIndex = new Map(craftOrder.map((id, i) => [id, i]));
  filtered.sort((a, b) => {
    const ca = craftableMap[a.id] ? 0 : 1, cb = craftableMap[b.id] ? 0 : 1;
    if (ca !== cb) return ca - cb;
    if (ca === 0) return (orderIndex.get(a.id) ?? 1e9) - (orderIndex.get(b.id) ?? 1e9);
    return (catOrder.get(catOf(a)) ?? 9) - (catOrder.get(catOf(b)) ?? 9) || a.name.localeCompare(b.name);
  });
  return { filtered, canCraft, category: cat };
}
function craftIngredientsHTML(r, p) {
  const creative = isCreative();
  return r.ingredients.map(g => { const have = ingredientCountOf(p, g.item); const lack = !creative && have < g.count ? ' lack' : ''; return `<span class="${lack}">${escapeHTML(ITEMS[g.item]?.name || g.item)} ${creative ? '∞' : have}/${g.count}</span>`; }).join(' · ');
}
function craftRowHTML(r, p, ok) {
  return `<div class="craft-row" data-recipe="${r.id}">${itemIconHTML(r.results[0].item, 32)}<div class="craft-info"><strong>${escapeHTML(r.name)} <span class="muted small">×${r.results[0].count} · ${r.time}秒</span></strong><div class="craft-ing">${craftIngredientsHTML(r, p)}</div></div><div class="craft-btns"><button class="btn sm ${ok ? 'primary' : ''}" data-craft="${r.id}" data-count="1" ${ok ? '' : 'disabled'}>制造</button><button class="btn sm" data-craft="${r.id}" data-count="5" ${ok ? '' : 'disabled'}>×5</button></div></div>`;
}
function queueBoxHTML(queue) {
  if (!queue.length) return '';
  return `<div class="queue-box"><div class="insp-section-title">手搓队列</div>${queue.map((j, qi) => { const r = RECIPES[j.recipe]; const pct = clamp(j.progress / r.time * 100, 0, 100); return `<div class="queue-row" data-q-index="${qi}" data-q-recipe="${j.recipe}">${itemIconHTML(r.results[0].item, 24)}<span class="q-label">${escapeHTML(r.name)} ×${j.count}</span><div class="q-bar"><div style="width:${pct.toFixed(1)}%"></div></div><span class="q-pct">${Math.floor(pct)}%</span></div>`; }).join('')}</div>`;
}
function applyCraftRowLive(row, r, p, ok) {
  const ing = row.querySelector('.craft-ing');
  if (ing) ing.innerHTML = craftIngredientsHTML(r, p);
  const b1 = row.querySelector('button[data-craft][data-count="1"]');
  if (b1) { b1.disabled = !ok; b1.classList.toggle('primary', ok); }
  const b5 = row.querySelector('button[data-craft][data-count="5"]');
  if (b5) b5.disabled = !ok;
}
// 手搓列表原地刷新：材料/队列变化时只更新节点内容与顺序，不重建滚动容器，避免下滑时被弹回顶部
function softUpdateCraftUI(p, q) {
  const body = $('modalBody'); if (!body) return;
  const list = body.querySelector('.craft-list'); if (!list) return;
  const st = list.scrollTop, sl = list.scrollLeft;
  const model = craftListModel(p);
  if (model.filtered.length) {
    const existing = new Map();
    for (const el of list.querySelectorAll('.craft-row[data-recipe]')) existing.set(el.dataset.recipe, el);
    const ordered = [];
    for (const r of model.filtered) {
      const ok = model.canCraft(r);
      let row = existing.get(r.id);
      if (row) { existing.delete(r.id); applyCraftRowLive(row, r, p, ok); }
      else {
        const tpl = document.createElement('template');
        tpl.innerHTML = craftRowHTML(r, p, ok).trim();
        row = tpl.content.firstElementChild;
      }
      ordered.push(row);
    }
    for (const row of existing.values()) row.remove();
    for (const el of list.querySelectorAll('.empty-note')) el.remove();
    let cursor = list.firstElementChild;
    for (const row of ordered) {
      if (row === cursor) { cursor = cursor.nextElementSibling; continue; }
      list.insertBefore(row, cursor);
    }
    hydrateIcons(list);
  } else if (!list.querySelector('.empty-note')) {
    list.innerHTML = `<div class="empty-note">没有匹配「${escapeHTML(G.craftSearch.trim())}」的手搓配方</div>`;
  }
  const panel = list.parentElement;
  if (panel) {
    const oldBox = panel.querySelector('.queue-box');
    const qHtml = queueBoxHTML(q).trim();
    if (!qHtml) { if (oldBox) oldBox.remove(); }
    else {
      const tpl = document.createElement('template'); tpl.innerHTML = qHtml;
      const newBox = tpl.content.firstElementChild;
      if (oldBox) oldBox.replaceWith(newBox); else panel.appendChild(newBox);
      hydrateIcons(newBox);
    }
  }
  list.scrollTop = st; list.scrollLeft = sl;
  // 等布局稳定后再确认一次，确保队列出现/消失引起高度变化时仍停留在用户正在看的位置
  requestAnimationFrame(() => { if (list.isConnected) { list.scrollTop = st; list.scrollLeft = sl; } });
}
// 手搓队列实时刷新：进度条随快照更新；某件完成（数量变化）时原地软更新列表并保留滚动与搜索焦点
function liveUpdateCraftUI() {
  if (G.modal !== 'inventory' || G.invTab !== 'craft') return;
  if (G._searchComposing) return;
  const body = $('modalBody'); if (!body) return;
  const p = localPlayer();
  const q = p?.craftQueue || [];
  const box = body.querySelector('.queue-box');
  const sig = q.map(j => j.recipe + ':' + j.count).join('|');
  const invSig = craftMaterialSig(p);
  const queueRows = box ? box.querySelectorAll('.queue-row').length : 0;
  if ((q.length && !box) || sig !== G._craftQueueSig || invSig !== G._craftInvSig || queueRows !== q.length) {
    G._craftQueueSig = sig;
    G._craftInvSig = invSig;
    softUpdateCraftUI(p, q);
  }
  if (!q.length) return;
  const box2 = body.querySelector('.queue-box'); if (!box2) return;
  const rows = box2.querySelectorAll('.queue-row');
  if (rows.length !== q.length) return;
  for (let i = 0; i < q.length; i++) {
    const j = q[i], r = RECIPES[j.recipe]; if (!r) continue;
    const row = rows[i]; if (!row) continue;
    const pct = clamp(j.progress / r.time * 100, 0, 100);
    const bar = row.querySelector('.q-bar > div'); if (bar) bar.style.width = pct.toFixed(1) + '%';
    const pctEl = row.querySelector('.q-pct'); if (pctEl) pctEl.textContent = Math.floor(pct) + '%';
    const lab = row.querySelector('.q-label'); if (lab) { const t = `${r.name} ×${j.count}`; if (lab.textContent !== t) lab.textContent = t; }
  }
}
function onRoomClosed(reason) {
  toast(reason || '房间已关闭', 'warn');
  returnToLobby();
}
function returnToLobby() {
  setJoinBusy(false); setJoinStatus('');
  G.renderer?.resetSmoothing?.();
  G.joined = false; G.state = null; G.tileMap = new Map(); G.playerId = null; G.code = null; G.host = false;
  G._craftPrevCraftable = null; G._craftOrder = null; G._craftInvSig = ''; G.craftCat = 'logistics';
  G._stateSeq = null; G._lastResyncReq = 0; G._hostEntityRev = null; G._entitiesVersion = (G._entitiesVersion || 0) + 1;
  if (G._stateSyncTimer) { clearTimeout(G._stateSyncTimer); G._stateSyncTimer = null; }
  G.selected = null; G.mode = 'normal'; G.inspectorId = null; G.modal = null; G.buildCapture = false; G.captureStart = null; G.preEdit = false; G.quickDrag = null;
  $('hud').classList.add('hidden'); $('lobby').classList.remove('hidden'); $('modal').classList.add('hidden'); closeBigMap(); $('bigMapOverlay')?.classList.add('hidden');
  $('deathOverlay').classList.add('hidden'); $('victoryOverlay').classList.add('hidden'); $('inspector').classList.add('hidden'); $('inspector').classList.remove('storage-ui');
  document.body.classList.remove('storage-panel-open', 'transfer-dragging'); $('rightDock')?.classList.remove('storage-wide');
  $('questTracker')?.classList.add('hidden'); G._trackerSig = '';
  $('chatInputRow').classList.add('hidden');
  rememberPlayerName(G.playerName, { normalizeInput: true });
  wsSend({ t: 'list-saves' });
  loadSaves();
  showMainMenu();
}
function showFatal(text) { const f = $('fatal'); f.textContent = text; f.classList.remove('hidden'); }

// ── 图块索引 ────────────────────────────────────────────────
function rebuildTileMap() {
  const m = new Map();
  if (G.state) for (const id in G.state.entities) {
    const e = G.state.entities[id];
    if (!e || e.type === 'train') continue;
    const f = footprintOf(e);
    for (let dy = 0; dy < f.h; dy++) for (let dx = 0; dx < f.w; dx++) {
      const tx = e.x + dx, ty = e.y + dy;
      if (tx >= 0 && ty >= 0 && tx < W && ty < H) m.set(ty * W + tx, e.id);
    }
  }
  G.tileMap = m;
}
function entityAtTile(x, y) {
  if (!G.state || x < 0 || y < 0 || x >= W || y >= H) return null;
  const id = G.tileMap.get(y * W + x);
  return id ? (G.state.entities[id] || null) : null;
}
function terrainAtTile(x, y) { if (x < 0 || y < 0 || x >= W || y >= H) return 1; return G.state.map.terrain[y * W + x]; }
function walkableTile(x, y) { const t = terrainAtTile(x, y); return t !== 1 && t !== 4; }
function oreAtTile(x, y) { if (x < 0 || y < 0 || x >= W || y >= H) return { ore: 0, amt: 0 }; const i = y * W + x; return { ore: G.state.map.ore[i], amt: G.state.map.oreAmt[i] }; }
function trainCarAt(wx, wy) {
  if (!G.state) return null;
  for (const id in G.state.entities) {
    const e = G.state.entities[id];
    if (e.type !== 'train' || !e.carPos) continue;
    for (let ci = 0; ci < e.carPos.length; ci++) {
      const cp = e.carPos[ci];
      if (cp && Math.hypot(cp.x - wx, cp.y - wy) <= 0.62) return { train: e, car: e.cars[ci], index: ci, x: cp.x, y: cp.y };
    }
  }
  return null;
}

// ── 事件处理 ────────────────────────────────────────────────
function addEffect(ef, ttl = 0.25) { G.effects.push({ ...ef, ttl, maxTtl: ttl }); if (G.effects.length > 120) G.effects.shift(); }
function handleEvent(ev) {
  switch (ev.type) {
    case 'sfx': playSound(ev.name); break;
    case 'toast': if (!ev.to || ev.to === G.playerId) toast(ev.text, 'warn'); break;
    case 'toast-all': toast(ev.text, 'warn'); break;
    case 'shot': addEffect(ev, 0.16); break;
    case 'explosion': addEffect(ev, ev.ttl || 0.42); break;
    case 'bite': addEffect(ev, 0.18); break;
    case 'spit': addEffect(ev, 0.18); break;
    case 'acid-splash': addEffect(ev, 0.48); break;
    case 'acid-hit': addEffect(ev, 0.3); break;
    case 'harvest': addEffect({ type: 'harvest', x: ev.x, y: ev.y, item: ev.item }, 0.42); break;
    case 'ore': {
      if (!G.state?.map) break;
      G.state.map.ore[ev.i] = ev.ore; G.state.map.oreAmt[ev.i] = ev.amt;
      const x = ev.i % W, y = Math.floor(ev.i / W);
      if (G.renderer) { G.renderer.updateMapTile(x, y); G.renderer._miniSeed = null; }
      break;
    }
    case 'research':
      toast(`研究完成：${ev.name}`, 'good');
      if (G.joined) { renderBuildTabs(); renderBuildItems(); }
      if (G.modal === 'tech') { renderModal('tech'); hydrateIcons($('modalBody')); }
      break;
    case 'blueprint-saved': toast('蓝图已保存到蓝图库', 'good'); if (G.modal === 'blueprints') renderModal('blueprints'); break;
    case 'blueprint-imported': {
      // 事件先于快照到达：等状态里出现新蓝图后再刷新蓝图库界面，避免列表停留在导入前
      const waitAndRefresh = (left) => {
        const importedName = G.state?.blueprints?.[ev.id]?.name;
        if (importedName) {
          if (G.modal === 'blueprints') { renderModal('blueprints'); hydrateIcons($('modalBody')); }
          return;
        }
        if (left > 0) setTimeout(() => waitAndRefresh(left - 1), 60);
        else if (G.modal === 'blueprints') { renderModal('blueprints'); hydrateIcons($('modalBody')); }
      };
      toast(`已导入蓝图${G.state?.blueprints?.[ev.id]?.name ? `「${G.state.blueprints[ev.id].name}」` : ''}到蓝图库`, 'good');
      waitAndRefresh(20);
      break;
    }
    case 'task-ready': toast(`任务目标达成：「${ev.name}」，可以在任务面板或右侧悬浮窗领取奖励`, 'good'); liveUpdateTasksUI(); break;
    case 'task-claimed': toast(ev.text || `任务「${ev.name}」奖励已领取`, 'good'); liveUpdateTasksUI(); break;
    case 'fog': {
      if (G.state) {
        if (!Array.isArray(G.state.fog) || G.state.fog.length !== W * H) G.state.fog = new Array(W * H).fill(1);
        if (G.renderer) G.renderer.revealFogTiles(ev.tiles || []);
        else for (const i of ev.tiles || []) if (i >= 0 && i < W * H) G.state.fog[i] = 1;
      }
      break;
    }
    case 'chat': {
      G.chatLog.push({ name: ev.name, color: ev.color, text: ev.text });
      if (G.chatLog.length > 12) G.chatLog.shift();
      renderChatLog(); playSound('chat'); break;
    }
    case 'victory': {
      const st = G.state?.stats || {};
      $('victoryStats').textContent = `你的工厂成功发射了第 ${(G.state?.rocketsLaunched || 1)} 枚火箭！\n建筑 ${st.buildingsBuilt || 0} 座 · 生产物品 ${fmtNum(st.itemsProduced || 0)} 个 · 完成科技 ${st.researchDone || 0} 项 · 击杀虫族 ${st.enemiesKilled || 0} 只`;
      $('victoryOverlay').classList.remove('hidden'); playSound('victory'); break;
    }
    case 'player-dead': if (ev.id === G.playerId) { G._localDeadActive = true; clearDeathPersistentUI(); $('deathOverlay').classList.remove('hidden'); } toast(`${ev.name} 被虫族击倒了`, 'bad'); break;
    case 'respawn': if (ev.id === G.playerId) { G._localDeadActive = false; clearDeathPersistentUI(); $('deathOverlay').classList.add('hidden'); G.localPos = { x: G.state.spawn.x, y: G.state.spawn.y }; G.cameraLocked = false; playSound('respawn'); toast('已在出生点重生', 'good'); } break;
  }
}
// 死亡/重生时统一收起所有会跨状态残留的界面，避免多次死亡后弹窗、墓碑面板或选择工具常驻
function clearDeathPersistentUI() {
  if (G.modal) closeModal();
  closeInspector();
  if (G.bigMapOpen) closeBigMap();
  closeChatInput();
  cancelTransferDrag(false);
  G.keys.clear(); G.shooting = false; G.pickupHeld = false; G.mouseDown = false; G.touch.shooting = false;
  if (G.selected || G.mode !== 'normal' || G.buildCapture || G.wireFrom) clearSelection();
  updateHint();
}

// ── 大厅 ────────────────────────────────────────────────────
async function loadSaves() {
  if (G.p2p) { wsSend({ t: 'list-saves' }); return; }
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch('api/saves', { signal: ctrl.signal }); const j = await r.json();
    renderSaveList(j.saves || []);
  } catch (e) { $('saveList').innerHTML = '<div class="empty-note">读取存档失败，请确认本地服务正在运行，然后刷新页面</div>'; }
  finally { clearTimeout(timer); }
}
function renderSaveList(saves) {
  if (!G.state && saves) G._saves = saves;
  const list = $('saveList'); if (!list) return;
  const multi = $('lobbyPanel')?.dataset.mode !== 'single';
  if (!saves.length) { list.innerHTML = `<div class="empty-note">还没有存档。在下方输入名字${multi ? '新建并开房' : '开始单人游戏'}</div>`; return; }
  list.innerHTML = saves.map(s => {
    const date = s.updatedAt ? new Date(s.updatedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    const day = Math.floor((s.time || 0) / 420) + 1;
    const migratable = s.w === 192 && s.h === 192;
    const legacy = !migratable && (s.w !== W || s.h !== H);
    const presetName = MAP_PRESETS[s.preset]?.name || '标准';
    return `<div class="save-item">
      <div class="save-icon">${s.victory ? '★' : '◆'}</div>
      <div class="save-info">
        <strong>${escapeHTML(s.name)}${s.creative ? ' · 创造' : ''}${s.noEnemies ? ' · 无怪' : ''}${s.victory ? ' · 已通关' : ''}${legacy ? ' · 旧版地图' : ''}${migratable ? ' · 旧版地图（打开后自动扩展）' : ''}</strong>
        <div class="save-meta">${migratable ? '旧版 192×192 存档，打开时自动扩展并保留基地 · ' : legacy ? '旧版地图存档，无法读取 · ' : ''}${s.w || '?'}×${s.h || '?'} · ${presetName} · 第 ${day} 天 · 建筑 ${s.buildings} 座 · 科技 ${s.researches} 项 ${s.players?.length ? '· 角色：' + s.players.map(escapeHTML).join('、') : ''} · ${date}</div>
      </div>
      <div class="save-actions">
        <button class="btn sm primary" data-open-save="${s.id}" ${legacy ? 'disabled title="旧版地图存档无法读取"' : ''}>${multi ? '开房' : '继续游戏'}</button>
        ${multi ? `<button class="btn sm" data-share-save="${s.id}" ${legacy ? 'disabled title="旧版地图存档无法读取"' : ''}>存档码</button>` : ''}
        <button class="btn sm" data-rename-save="${s.id}" data-save-name="${escapeHTML(s.name)}">重命名</button>
        <button class="btn sm" data-dup-save="${s.id}">复制</button>
        <button class="btn sm danger-ghost" data-delete-save="${s.id}">${G.pendingDeleteSave === s.id ? '确认删除' : '删除'}</button>
      </div>
    </div>`;
  }).join('');
  syncContinueButton();
}
async function loadServerInfo() {
  if (G.p2p) {
    $('lanList').innerHTML = '<span>P2P 直连模式</span><span>输入 4 位房间号即可加入</span>';
    const lanTitle = document.querySelector('.lan-title'); if (lanTitle) lanTitle.textContent = 'P2P 联机';
    const lanTip = document.querySelector('.lan-box .small'); if (lanTip) lanTip.textContent = '支持跨网络加入；双方网络限制严格时会自动尝试公共 TURN 中继。';
    document.querySelectorAll('.online-badge').forEach(badge => { badge.innerHTML = '<span class="dot live"></span> P2P 联机已就绪'; });
    const tip = document.querySelector('.lobby-tip');
    if (tip) tip.textContent = $('lobbyPanel')?.dataset.mode === 'single'
      ? '无需创建房间，直接在本机开始。进度自动保存在本机，下次可从主菜单“继续”进入。'
      : '开房后把 4 位房间号告诉朋友；朋友不用在同一局域网，输入房间号即可通过 WebRTC 直连或中继加入。房主离开时自动把存档保存到本机浏览器并关闭房间。';
    return;
  }
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch('api/info', { signal: ctrl.signal }); const j = await r.json();
    const list = j.lan && j.lan.length ? j.lan : [];
    $('lanList').innerHTML = `<span>http://localhost:${j.port}</span>` + list.map(ip => `<span>http://${ip}:${j.port}</span>`).join('');
  } catch (e) { $('lanList').textContent = '无法读取局域网地址'; }
  finally { clearTimeout(timer); }
}
function normalizePlayerName(raw, fallback) {
  const v = String(raw ?? '').trim().replace(/\s+/g, ' ').slice(0, 16);
  return v || fallback;
}
function readStoredPlayerName() {
  let local = '', native = '';
  try { local = localStorage.getItem('sf_name') || ''; } catch (e) { /* ignore */ }
  try { native = window.sfNative?.getPlayerName?.() || ''; } catch (e) { /* ignore */ }
  const lv = normalizePlayerName(local, '');
  const nv = normalizePlayerName(native, '');
  return lv || nv;
}
function rememberPlayerName(raw, opts = {}) {
  const v = normalizePlayerName(raw, G.playerName || '工程师');
  G.playerName = v;
  try { localStorage.setItem('sf_name', v); } catch (e) { /* ignore */ }
  try { window.sfNative?.setPlayerName?.(v); } catch (e) { /* ignore */ }
  const input = $('lobbyName');
  if (opts.normalizeInput && input && input.value !== v) input.value = v;
  return v;
}
function commitPlayerNameFromInput() {
  const input = $('lobbyName');
  const raw = input && input.value.trim() ? input.value : G.playerName;
  return rememberPlayerName(raw, { normalizeInput: true });
}
// ── Factorio 风格主菜单 ─────────────────────────────────────
function usableSaves() {
  return (G._saves || []).filter(s => s && (s.w === W || s.w === 192)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}
function syncContinueButton() {
  const btn = $('menuContinue'); if (!btn) return;
  const ok = usableSaves().length > 0;
  btn.disabled = !ok;
  btn.title = ok ? '打开最近保存的存档' : '还没有存档';
}
function showMainMenu() {
  $('mainMenu')?.classList.remove('hidden');
  $('lobbyPanel')?.classList.add('hidden');
  $('mapEditor')?.classList.add('hidden');
  $('exitOverlay')?.classList.add('hidden');
  closeMapEditor();
  syncContinueButton();
  startMenuScene();
}
function showLobbyPanel(mode) {
  const multi = mode === 'multi';
  $('mainMenu')?.classList.add('hidden');
  $('mapEditor')?.classList.add('hidden');
  closeMapEditor();
  const p = $('lobbyPanel'); if (!p) return;
  p.classList.remove('hidden'); p.dataset.mode = multi ? 'multi' : 'single';
  const title = $('lobbyPanelTitle'); if (title) title.textContent = multi ? '多人游戏' : '单人游戏';
  const btnNew = $('btnNewSave'); if (btnNew) btnNew.textContent = multi ? '新建并开房' : '开始单人游戏';
  const tip = $('lobbyModeTip');
  if (tip) tip.textContent = multi
    ? '开房后把 4 位房间号告诉朋友；朋友不用在同一局域网，输入房间号即可通过 WebRTC 直连或中继加入。房主离开时自动把存档保存到本机浏览器并关闭房间。'
    : '无需创建房间，直接在本机开始。进度自动保存在本机，下次可从主菜单“继续”进入。';
  loadServerInfo(); loadSaves();
}
function showMapEditor() {
  $('mainMenu')?.classList.add('hidden');
  $('lobbyPanel')?.classList.add('hidden');
  $('exitOverlay')?.classList.add('hidden');
  $('mapEditor')?.classList.remove('hidden');
  openMapEditor();
}
function initMainMenu() {
  if (G._mainMenuInit) return; G._mainMenuInit = true;
  initMapEditor({
    onStart: opts => {
      ensureAudio();
      const ok = sendRoomRequest({ t: 'create-room', newSaveName: opts.saveName, seed: opts.seed, preset: opts.preset, gen: opts.gen, noEnemies: opts.noEnemies, creative: opts.creative, name: currentName() });
      if (ok) $('mapEditor')?.classList.add('hidden');
    },
    onBack: () => showMainMenu(),
    toast: (text, kind) => toast(text, kind),
    onInteract: () => ensureAudio()
  });
  $('menuContinue')?.addEventListener('click', () => {
    ensureAudio();
    const list = usableSaves(); if (!list.length) { showLobbyPanel('single'); toast('还没有存档，先新建一个世界吧', 'warn'); return; }
    hostOpenSave(list[0].id);
  });
  $('menuSingle')?.addEventListener('click', () => { ensureAudio(); showLobbyPanel('single'); });
  $('menuMulti')?.addEventListener('click', () => { ensureAudio(); showLobbyPanel('multi'); });
  $('menuEditor')?.addEventListener('click', () => { ensureAudio(); showMapEditor(); });
  $('menuSettings')?.addEventListener('click', () => { ensureAudio(); if (!G.modal) openModal('settings'); });
  $('menuExit')?.addEventListener('click', () => {
    ensureAudio();
    $('exitText').textContent = '确定要退出《星核工厂》吗？';
    $('exitOverlay')?.classList.remove('hidden');
  });
  $('exitCancel')?.addEventListener('click', () => $('exitOverlay')?.classList.add('hidden'));
  $('exitConfirm')?.addEventListener('click', () => {
    const native = window.sfNative;
    if (native && typeof native.exitApp === 'function') { try { native.exitApp(); return; } catch (e) { /* fallthrough */ } }
    try { window.close(); } catch (e) { /* ignore */ }
    setTimeout(() => { if (!document.hidden) $('exitText').textContent = '浏览器不允许脚本直接关闭页面，请手动关闭当前标签页或应用。'; }, 180);
  });
  $('lobbyBack')?.addEventListener('click', () => { closeMapEditor(); showMainMenu(); });
  const ver = document.querySelector('meta[name="app-version"]')?.content;
  if (ver && $('mmVersion')) $('mmVersion').textContent = '版本 ' + ver;
  syncContinueButton();
  startMenuScene();
}
function initLobby() {
  rememberPlayerName(G.playerName, { normalizeInput: true });
  loadServerInfo(); loadSaves();
  initMainMenu();
  $('lobbyName').addEventListener('input', e => {
    const v = normalizePlayerName(e.target.value, '');
    if (v) rememberPlayerName(v);
  });
  $('lobbyName').addEventListener('change', e => {
    const v = normalizePlayerName(e.target.value, '');
    if (!v) e.target.value = '工程师' + Math.floor(1000 + Math.random() * 9000);
    rememberPlayerName(e.target.value, { normalizeInput: true });
  });
  $('lobbyName').addEventListener('blur', e => {
    if (e.target.value.trim()) rememberPlayerName(e.target.value, { normalizeInput: true });
  });
  // 退出页面/切到后台/关闭 APK 前都把当前玩家名字写入本地，下次打开自动恢复
  const saveNameOnExit = () => commitPlayerNameFromInput();
  window.addEventListener('pagehide', saveNameOnExit);
  window.addEventListener('beforeunload', saveNameOnExit);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNameOnExit(); });
  window.addEventListener('blur', () => { const input = $('lobbyName'); if (input && input.value.trim()) rememberPlayerName(input.value); });
  $('saveList').addEventListener('click', async e => {
    const open = e.target.closest('[data-open-save]'), del = e.target.closest('[data-delete-save]'), share = e.target.closest('[data-share-save]');
    const rename = e.target.closest('[data-rename-save]'), dup = e.target.closest('[data-dup-save]');
    if (open) { ensureAudio(); hostOpenSave(open.dataset.openSave); }
    else if (share) { ensureAudio(); shareSaveCode(share.dataset.shareSave, share); }
    else if (dup) { wsSend({ t: 'duplicate-save', id: dup.dataset.dupSave }); toast('正在复制存档…'); setTimeout(loadSaves, 300); }
    else if (rename) {
      const id = rename.dataset.renameSave, current = rename.dataset.saveName || '';
      showSharePreview({
        title: '重命名存档', confirmText: '保存名称',
        bodyHTML: `<label class="muted small" for="saveRenameInput">存档名称（最多 28 字）</label><input id="saveRenameInput" class="sm-input save-rename-input" maxlength="28" value="${escapeHTML(current)}" autocomplete="off">`,
        onConfirm: async () => {
          const name = ($('saveRenameInput')?.value || '').trim().slice(0, 28);
          if (!name) { toast('存档名称不能为空', 'warn'); return false; }
          wsSend({ t: 'rename-save', id, name });
          toast('已重命名存档');
          setTimeout(loadSaves, 250);
        }
      });
      setTimeout(() => { try { $('saveRenameInput')?.focus(); $('saveRenameInput')?.select(); } catch (e) { /* ignore */ } }, 30);
    }
    if (del) {
      const id = del.dataset.deleteSave;
      if (G.pendingDeleteSave === id) { G.pendingDeleteSave = null; wsSend({ t: 'delete-save', id }); setTimeout(loadSaves, 250); }
      else { G.pendingDeleteSave = id; renderSaveList(G._saves || []); setTimeout(() => { if (G.pendingDeleteSave === id) { G.pendingDeleteSave = null; renderSaveList(G._saves || []); } }, 3500); }
    }
  });
  $('btnNewSave').addEventListener('click', () => {
    ensureAudio();
    const name = $('newSaveName').value.trim() || '新的星核';
    const seedVal = $('newSaveSeed').value.trim();
    const preset = $('newSavePreset')?.value || 'standard';
    const noEnemies = !!$('newSaveNoEnemies')?.checked;
    const creative = !!$('newSaveCreative')?.checked;
    sendRoomRequest({ t: 'create-room', newSaveName: name, seed: seedVal ? Number(seedVal) : undefined, preset, noEnemies, creative, name: currentName() });
  });
  const presetSelect = $('newSavePreset'), presetDesc = $('presetDesc');
  const syncPresetDesc = () => {
    const p = MAP_PRESETS[presetSelect?.value] || MAP_PRESETS.standard;
    if (presetDesc) presetDesc.textContent = p.desc;
  };
  if (presetSelect) { presetSelect.addEventListener('change', syncPresetDesc); syncPresetDesc(); }
  $('btnJoin').addEventListener('click', () => {
    ensureAudio();
    if (G.joinBusy) return;
    const code = $('joinCode').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) { toast('请输入 4 位房间号', 'warn'); setJoinStatus('请输入 4 位房间号', true); return; }
    G.roomReqAt = 0;
    setJoinBusy(true, `正在连接房间 ${code}…`);
    if (!sendRoomRequest({ t: 'join-room', code, name: currentName() })) { setJoinBusy(false); setJoinStatus('加入请求没有发出，请检查网络后重试', true); }
  });
  $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnJoin').click(); });
  // 编辑房间号时不要每次 input 都重写输入框（会导致手机输入法光标跳到最后、前面的字母被改写）；
  // 显示层用 CSS 转大写，真正提交/离开输入框时再统一清洗为 A-Z0-9 四位。
  $('joinCode').addEventListener('blur', e => {
    const el = e.target;
    el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  });
  $('newSaveName').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnNewSave').click(); });
  initShareUi();
}
// ── 存档码 / 蓝图码 ─────────────────────────────────────────
const SHARE_LOCKS = new Set();
function initShareUi() {
  if (G._shareUiInit) return;
  G._shareUiInit = true;
  const shareInput = $('saveCodeInput');
  if (shareInput) {
    shareInput.addEventListener('blur', () => { shareInput.value = sanitizeShareCode(shareInput.value); });
    shareInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); importSaveCodeFromInput(); } });
  }
  $('btnImportSaveCode')?.addEventListener('click', importSaveCodeFromInput);
  $('shareClose')?.addEventListener('click', closeShareDialog);
  document.querySelector('[data-close-share]')?.addEventListener('click', closeShareDialog);
  $('shareCopyBtn')?.addEventListener('click', copyShareCode);
  $('shareCodeResult')?.addEventListener('focus', e => e.target.select());
  $('sharePreviewClose')?.addEventListener('click', closeSharePreview);
  $('sharePreviewCancel')?.addEventListener('click', closeSharePreview);
  document.querySelector('[data-preview-cancel]')?.addEventListener('click', closeSharePreview);
  $('sharePreviewConfirm')?.addEventListener('click', confirmSharePreviewImport);
}
let _pendingShareImport = null;
function closeSharePreview() {
  $('sharePreviewDialog')?.classList.add('hidden');
  _pendingShareImport = null;
}
function showSharePreview({ title, bodyHTML, confirmText, onConfirm }) {
  _pendingShareImport = onConfirm || null;
  $('sharePreviewTitle').textContent = title || '导入预览';
  $('sharePreviewBody').innerHTML = bodyHTML || '';
  $('sharePreviewConfirm').textContent = confirmText || '确认导入';
  $('sharePreviewConfirm').disabled = !onConfirm;
  $('sharePreviewDialog')?.classList.remove('hidden');
}
async function confirmSharePreviewImport() {
  const fn = _pendingShareImport;
  if (!fn) return;
  $('sharePreviewConfirm').disabled = true;
  let keepOpen = false;
  try { keepOpen = (await fn()) === false; }
  finally {
    $('sharePreviewConfirm').disabled = false;
    if (!keepOpen) closeSharePreview();
  }
}
function closeShareDialog() { $('shareDialog')?.classList.add('hidden'); }
function showShareDialog(title, code, desc) {
  $('shareTitle').textContent = title;
  $('shareDesc').textContent = desc || '';
  $('shareCodeResult').value = code;
  $('shareDialog').classList.remove('hidden');
  setTimeout(() => { try { $('shareCodeResult').focus(); $('shareCodeResult').select(); } catch (e) { /* ignore */ } }, 30);
}
function copyShareCode() {
  const input = $('shareCodeResult');
  const code = input?.value || '';
  if (!code) return;
  const fallback = () => {
    try { input.focus(); input.select(); document.execCommand('copy'); toast('已复制分享码', 'good'); }
    catch (e) { toast('复制失败，请长按选中分享码手动复制', 'warn'); }
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(code).then(() => toast('已复制分享码', 'good')).catch(fallback);
  } else fallback();
}
function setShareButtonBusy(btn, busy, busyText, normalText) {
  if (!btn) return;
  btn.disabled = !!busy;
  btn.textContent = busy ? busyText : normalText;
}
async function shareSaveCode(saveId, btn) {
  if (!saveId || SHARE_LOCKS.has('save-' + saveId)) return;
  const normalText = btn?.textContent || '存档码';
  SHARE_LOCKS.add('save-' + saveId);
  setShareButtonBusy(btn, true, '生成中…', normalText);
  try {
    toast('正在读取存档并生成存档码…');
    const data = await readLocalSaveForShare(saveId);
    const result = await uploadShareCode('save', data, { name: data.name || '星核工厂存档' });
    const buildings = Object.keys(data.entities || {}).length;
    showShareDialog('存档码', result.code, `《${data.name || '未命名存档'}》 · ${data.w}×${data.h} · 建筑 ${buildings} 座 · 含科技、背包、任务等完整进度`);
  } catch (err) {
    console.warn('share save failed', err);
    toast(err?.message || '生成存档码失败，请稍后重试', 'bad');
  } finally {
    SHARE_LOCKS.delete('save-' + saveId);
    setShareButtonBusy(btn, false, '', normalText);
  }
}
async function importSaveCodeFromInput() {
  const input = $('saveCodeInput');
  const btn = $('btnImportSaveCode');
  if (!input || !btn || SHARE_LOCKS.has('import-save')) return;
  input.value = sanitizeShareCode(input.value);
  if (!isValidShareCode(input.value)) {
    toast('格式错误：请输入 16 位存档码，格式如 abcd-efgh-ijkl-mnop', 'warn');
    input.focus();
    return;
  }
  const code = input.value;
  SHARE_LOCKS.add('import-save');
  setShareButtonBusy(btn, true, '读取中…', '导入存档');
  try {
    toast('正在读取并校验存档码…');
    const res = await downloadShareCode(code, 'save');
    validateSharePayload('save', res.data);
    const p = res.preview;
    const compat = res.legacy ? '<div class="share-compat warn">旧版分享码（v1）：将按当前版本兼容迁移，地图或字段可能自动补齐。</div>'
      : (res.compatibility === 'version-note' ? `<div class="share-compat">由版本 ${escapeHTML(res.meta.appVersion || '?')} 生成，当前版本可兼容导入。</div>` : '<div class="share-compat ok">版本与校验均通过</div>');
    const html = `${compat}
      <div class="share-preview-name">《${escapeHTML(p.name)}》</div>
      <div class="share-preview-grid">
        <span>地图</span><b>${p.w || '?'}×${p.h || '?'} · ${escapeHTML(MAP_PRESETS[p.preset]?.name || p.preset || '标准')}</b>
        <span>地图种子</span><b>${escapeHTML(String(p.seed ?? '?'))}</b>
        <span>游戏时长</span><b>${Math.floor((p.playSeconds || 0) / 60)} 分钟</b>
        <span>玩家数</span><b>${p.players} 人${p.playerNames?.length ? '（' + escapeHTML(p.playerNames.join('、')) + '）' : ''}</b>
        <span>建筑数</span><b>${p.buildings} 座</b>
        <span>模式</span><b>${p.creative ? '创造' : '生存'}</b>
      </div>`;
    showSharePreview({
      title: '存档导入预览', bodyHTML: html, confirmText: '确认导入存档',
      onConfirm: async () => {
        try {
          const info = await importSharedSaveData(res.data);
          input.value = '';
          toast(`已导入存档《${info.name}》，可在存档列表里打开`, 'good');
          loadSaves();
        } catch (err) { toast(err?.message || '导入存档失败', 'bad'); }
      }
    });
  } catch (err) {
    console.warn('import save code failed', err);
    toast(describeShareError(err), 'bad');
  } finally {
    SHARE_LOCKS.delete('import-save');
    setShareButtonBusy(btn, false, '', '导入存档');
  }
}
async function shareBlueprintCode(bpId, btn) {
  const bp = G.state?.blueprints?.[bpId];
  if (!bp || SHARE_LOCKS.has('bp-' + bpId)) return;
  const normalText = btn?.textContent || '分享码';
  SHARE_LOCKS.add('bp-' + bpId);
  setShareButtonBusy(btn, true, '生成中…', normalText);
  try {
    toast('正在生成蓝图码…');
    const bsz = blueprintSize(bp);
    const payload = { name: bp.name, w: bsz.w, h: bsz.h, entities: bp.entities };
    const result = await uploadShareCode('blueprint', payload, { name: bp.name });
    showShareDialog('蓝图码', result.code, `《${bp.name}》 · ${bsz.w}×${bsz.h} · ${bp.entities?.length || 0} 个建筑`);
  } catch (err) {
    console.warn('share blueprint failed', err);
    toast(err?.message || '生成蓝图码失败，请稍后重试', 'bad');
  } finally {
    SHARE_LOCKS.delete('bp-' + bpId);
    setShareButtonBusy(btn, false, '', normalText);
  }
}
async function importBlueprintCodeFromInput() {
  const input = $('bpCodeInput');
  const btn = document.querySelector('[data-bp-import]');
  if (!input || SHARE_LOCKS.has('import-bp')) return;
  input.value = sanitizeShareCode(input.value);
  if (!isValidShareCode(input.value)) {
    toast('格式错误：请输入 16 位蓝图码，格式如 abcd-efgh-ijkl-mnop', 'warn');
    input.focus();
    return;
  }
  const code = input.value;
  SHARE_LOCKS.add('import-bp');
  setShareButtonBusy(btn, true, '读取中…', '导入蓝图码');
  try {
    toast('正在读取并校验蓝图码…');
    const res = await downloadShareCode(code, 'blueprint');
    const bp = res.data;
    validateSharePayload('blueprint', bp);
    const p = res.preview;
    const compat = res.legacy ? '<div class="share-compat warn">旧版蓝图码（v1）：已通过兼容校验。</div>'
      : (res.compatibility === 'version-note' ? `<div class="share-compat">由版本 ${escapeHTML(res.meta.appVersion || '?')} 生成。</div>` : '<div class="share-compat ok">版本与校验均通过</div>');
    const html = `${compat}
      <div class="share-preview-name">《${escapeHTML(p.name)}》</div>
      <div class="share-preview-grid">
        <span>尺寸</span><b>${p.w}×${p.h} 格</b>
        <span>建筑数</span><b>${p.entities} 个</b>
        <span>建筑种类</span><b>${p.buildingTypes} 种</b>
      </div>
      <div class="muted small" style="margin-top:8px">导入后可立即在蓝图库中放置，或选择“自动施工”交给蓝图机器人。</div>`;
    showSharePreview({
      title: '蓝图导入预览', bodyHTML: html, confirmText: '确认导入蓝图',
      onConfirm: async () => {
        action({ type: 'import-blueprint', blueprint: { name: bp.name, w: bp.w, h: bp.h, entities: bp.entities } });
        input.value = '';
        toast(`蓝图《${bp.name || '未命名'}》已导入`, 'good');
        setTimeout(() => { if (G.modal === 'blueprints') { renderModal('blueprints'); hydrateIcons($('modalBody')); } }, 250);
      }
    });
  } catch (err) {
    console.warn('import blueprint code failed', err);
    toast(describeShareError(err), 'bad');
  } finally {
    SHARE_LOCKS.delete('import-bp');
    const stillBtn = document.querySelector('[data-bp-import]');
    setShareButtonBusy(stillBtn, false, '', '导入蓝图码');
  }
}
function currentName() {
  const input = $('lobbyName');
  const v = normalizePlayerName(input?.value, '') || G.playerName;
  return rememberPlayerName(v);
}
function hostOpenSave(saveId) { sendRoomRequest({ t: 'create-room', saveId, name: currentName() }); }
function escapeHTML(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ── 建造栏 ──────────────────────────────────────────────────
function isRecipeUnlocked(rid) { return G.state?.unlockedRecipes?.includes(rid) || START_RECIPES.includes(rid); }
function renderBuildTabs() {
  $('buildTabs').innerHTML = BUILD_TABS.map(t => `<button class="tab-btn ${G.buildTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.name}</button>`).join('');
}
function renderBuildItems() {
  const tab = BUILD_TABS.find(t => t.id === G.buildTab) || BUILD_TABS[0];
  const order = [...tab.items].sort((a, b) => (isRecipeUnlocked(b) ? 1 : 0) - (isRecipeUnlocked(a) ? 1 : 0));
  $('buildItems').innerHTML = order.map(itemId => {
    const unlocked = isRecipeUnlocked(itemId);
    const item = ITEMS[itemId]; const count = invCount(itemId);
    const sel = G.selected?.kind === 'item' && G.selected.item === itemId;
    const lockedTech = TECH_FOR_RECIPE[itemId];
    const title = unlocked ? `${item?.name}：${item?.desc || ''}\n左键选择，R 旋转，右键取消` : `尚未解锁：需要研究「${lockedTech || '相关科技'}」`;
    return `<button class="build-item ${sel ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-build-item="${itemId}" title="${escapeHTML(title)}">
      ${itemIconHTML(itemId, 34)}
      <span class="bi-name">${unlocked ? escapeHTML(item?.name || itemId) : '🔒 未解锁'}</span>
      <span class="bi-count ${count <= 0 ? 'zero' : ''}">${unlocked ? (isCreative() ? '∞' : count) : ''}</span>
    </button>`;
  }).join('');
  hydrateIcons($('buildItems'));
  updateHint();
}
function selectBuildItem(itemId) {
  const unlocked = isRecipeUnlocked(itemId);
  if (!unlocked) { toast(`尚未解锁：需要研究「${TECH_FOR_RECIPE[itemId] || '相关科技'}」`, 'warn'); return; }
  if (G.selected?.kind === 'item' && G.selected.item === itemId) { clearSelection(); return; }
  G.mode = 'normal'; G.wireFrom = null; G.buildCapture = false; G.blueprintInstant = false;
  G.touchPlacePreview = null;
  G.selected = { kind: 'item', item: itemId, building: ITEM_TO_BUILDING[itemId] };
  if (BUILDINGS[G.selected.building]?.belt) G.buildTurn = 0;
  G.buildSplitterOutputs = 5;
  renderBuildItems(); updateHint(); playSound('click');
}
function clearSelection() {
  G.selected = null; G.mode = 'normal'; G.wireFrom = null; G.buildCapture = false; G.captureStart = null;
  G.bpFlipH = false; G.bpFlipV = false;
  G.touchPlacePreview = null;
  $('toolWireRed').classList.remove('active'); $('toolWireGreen').classList.remove('active');
  renderBuildItems(); updateHint();
}
function beltTurnLabel(turn) { return turn === 1 ? '左拐' : turn === 2 ? '右拐' : '直行'; }
function isHoldingBelt() { return G.selected?.kind === 'item' && !!BUILDINGS[G.selected.building]?.belt; }
// 传送带形状只在放置前由玩家手动切换：直行 → 左拐 → 右拐；放下后不可更改
function cycleBuildBeltTurn() {
  if (!isHoldingBelt()) return false;
  G.buildTurn = (G.buildTurn + 1) % 3;
  playSound('click'); updateHint(); return true;
}
function moveKeySummary() {
  const k = G.keybinds;
  if (k.moveUp === 'KeyW' && k.moveLeft === 'KeyA' && k.moveDown === 'KeyS' && k.moveRight === 'KeyD') return 'WASD';
  return [k.moveUp, k.moveLeft, k.moveDown, k.moveRight].map(keyName).join('/');
}
function updateHint() {
  let text = G.touchMode ? '左下摇杆移动 · 点场景交互/建造 · 右下按钮拆除、旋转、交互、取消'
    : `${moveKeySummary()} 移动 · 左键放置/采集 · 右键拆除 · ${keyActionLabel('rotate')} 旋转 · Shift+${keyActionLabel('rotate')} 逆时针 · ${keyActionLabel('flipH')}/${keyActionLabel('flipV')} 翻转 · ${keyActionLabel('pickup')} 拾取 · ${keyActionLabel('placeOne')} 放 1 个 · ${keyActionLabel('beltTurn')} 弯道 · ${keyActionLabel('shoot')}射击 · ${keyActionLabel('vehicle')} 载具 · ${keyActionLabel('map')} 地图 · ${keyActionLabel('inventory')} 背包 · ${keyActionLabel('tech')} 科技 · ${keyActionLabel('blueprints')} 蓝图 · ${keyActionLabel('chat')} 聊天`;
  const hintP = localPlayer();
  const hintVeh = hintP?.vehicleId ? G.state?.entities?.[hintP.vehicleId] : null;
  const hintVdef = hintVeh ? BUILDINGS[hintVeh.type] : null;
  if (hintVdef?.vehicle && G.mode !== 'wire' && !G.selected && !G.buildCapture) {
    const vname = hintVdef.name || '载具';
    text = G.touchMode
      ? `驾驶「${vname}」 · 左下摇杆移动 · 右下开火按钮射击 · 点击载具打开面板可下车`
      : `驾驶「${vname}」 · ${moveKeySummary()}/方向键移动 · ${keyActionLabel('shoot')} 开火 · ${keyActionLabel('vehicle')} 离开载具 · 点击载具打开面板选择「离开载具」`;
  } else if (G.buildCapture) text = '蓝图框选：按住左键拖出一个矩形，松开后保存为共享蓝图 · 右键或 Esc 取消';
  else if (G.mode === 'wire') text = `电路接线（${G.wireColor === 'red' ? '红线' : '绿线'}）：依次点击两个建筑连接或断开 · 右键或 Esc 取消`;
  else if (G.selected?.kind === 'item') {
    const def = BUILDINGS[G.selected.building];
    const isBelt = !!def?.belt;
    const turnText = isBelt ? ` · ${G.touchMode ? '“弯道”' : keyActionLabel('beltTurn')} 切换形状（当前 ${beltTurnLabel(G.buildTurn)}）` : '';
    if (G.touchMode) {
      text = G.touchPlacePreview
        ? `预放置「${ITEMS[G.selected.item]?.name}」 · 再次点击同一格放置 · 右下“旋转”可调整方向（当前 ${DIRS[G.buildDir].name}）${turnText} · “取消”按钮取消`
        : `放置「${ITEMS[G.selected.item]?.name}」 · 先点击场景预览位置，再点同一格放置 · 右下“旋转”按钮（当前 ${DIRS[G.buildDir].name}）${turnText} · “取消”按钮取消`;
    } else {
      const rot = keyActionLabel('rotate');
      text = `放置「${ITEMS[G.selected.item]?.name}」 · 左键放置 · ${rot} 顺时针 / Shift+${rot} 逆时针（当前 ${DIRS[G.buildDir].name}）· ${keyActionLabel('flipH')}/${keyActionLabel('flipV')} 翻转${turnText} · ${keyActionLabel('placeOne')} 放 1 个 · 右键或 Esc 取消`;
    }
    if (def?.train) text += ' · 只能放在铁轨上';
    else if (def?.miner) text += ' · 只能放在矿脉上';
    else if (def?.pumpjack) text += ' · 只能放在油田上';
    if (G.preEdit) text += ' · 预编辑模式不消耗材料，生成待建蓝图';
  } else if (G.selected?.kind === 'use') {
    const it = ITEMS[G.selected.item];
    const dropHint = G.touchMode ? '' : ` · ${keyActionLabel('placeOne')} 放 1 个到地面/容器`;
    text = G.selected.item === 'repair-pack' ? `修复包：左键点击受损建筑修复 50 点耐久${dropHint} · 右键或 Esc 取消` : `使用「${it?.name || G.selected.item}」：左键点击目标位置${dropHint} · 右键或 Esc 取消`;
  } else if (G.selected?.kind === 'blueprint') {
    const bp = G.state.blueprints[G.selected.id];
    const flipHint = G.touchMode ? '' : ` · ${keyActionLabel('flipH')} 水平翻转（${G.bpFlipH ? '开' : '关'}） / ${keyActionLabel('flipV')} 垂直翻转（${G.bpFlipV ? '开' : '关'}）`;
    text = `放置蓝图「${bp?.name || ''}」 · 左键生成蓝图幽灵（先建机器人指令中心） · 按住 Shift 左键直接消耗材料建造${flipHint} · 右键或 Esc 取消`;
  } else if (G.hover) {
    const he = entityAtTile(G.hover.x, G.hover.y);
    if (he && !he.ghost && BUILDINGS[he.type] && !BUILDINGS[he.type].ruin && !BUILDINGS[he.type].tombstone) {
      const rot = keyActionLabel('rotate');
      const def = BUILDINGS[he.type];
      const quickParts = [];
      if (quickWithdrawSupported(he)) quickParts.push('Ctrl+左键 取 1 个');
      if (def.burner || def.inserter?.fuel) quickParts.push('Ctrl+右键 加 1 个燃料');
      text = `${G.touchMode ? '右下“旋转”按钮' : `按 ${rot} 顺时针 / Shift+${rot} 逆时针旋转`}已放置的「${def.name || '建筑'}」${G.touchMode ? '' : ` · ${keyActionLabel('flipH')}/${keyActionLabel('flipV')} 水平/垂直翻转`} · 点“交互”打开界面${G.touchMode || !quickParts.length ? '' : ` · ${quickParts.join(' · ')}`}`;
    }
  }
  $('hintText').textContent = text;
  const holdingBelt = isHoldingBelt();
  for (const id of ['toolBeltCurve', 'btnTouchCurve']) {
    const b = $(id); if (!b) continue;
    b.disabled = !holdingBelt;
    b.classList.toggle('active', holdingBelt && G.buildTurn !== 0);
    const label = beltTurnLabel(G.buildTurn);
    b.textContent = id === 'toolBeltCurve' ? (holdingBelt ? `弯道·${label}` : '弯道') : (holdingBelt ? label : '弯道');
    b.title = holdingBelt ? `切换传送带形状：直行/左拐/右拐（当前 ${label}）` : '先选择传送带';
  }
}
// 旋转：正在放置物品时旋转待放方向；空手对着已放置的建筑按 R / Shift+R / 点“旋转”则旋转该建筑
function rotateSelectedOrEntity(reverse = false) {
  const step = reverse ? 3 : 1;
  if (G.selected?.kind === 'item') {
    G.buildDir = (G.buildDir + step) % 4; playSound('click'); updateHint(); return true;
  }
  if (!G.selected && G.mode === 'normal' && G.hover) {
    const e = entityAtTile(G.hover.x, G.hover.y), def = e && BUILDINGS[e.type];
    if (e && def && !e.ghost && !def.ruin && !def.tombstone && !def.train && !def.trainCar) {
      action({ type: 'rotate-entity', x: G.hover.x, y: G.hover.y, reverse: !!reverse });
      playSound('click'); return true;
    }
  }
  G.buildDir = (G.buildDir + step) % 4; playSound('click'); updateHint(); return true;
}
// H/V 水平/垂直翻转：手持建筑改待放朝向，手持蓝图翻转整张蓝图，空手对准已放置建筑则翻转实体
function flipSelectedOrEntity(axis) {
  if (G.selected?.kind === 'item') {
    G.buildDir = flipDirection(G.buildDir, axis);
    if (isHoldingBelt()) G.buildTurn = flipBeltTurn(G.buildTurn, axis);
    if (BUILDINGS[G.selected.building]?.splitter) G.buildSplitterOutputs = flipSplitterMask(G.buildSplitterOutputs, axis);
    playSound('click'); updateHint(); return true;
  }
  if (G.selected?.kind === 'blueprint') {
    if (axis === 'h') G.bpFlipH = !G.bpFlipH; else G.bpFlipV = !G.bpFlipV;
    toast(`蓝图${axis === 'h' ? '水平' : '垂直'}翻转：${(axis === 'h' ? G.bpFlipH : G.bpFlipV) ? '开' : '关'}`, '');
    playSound('click'); updateHint(); return true;
  }
  if (!G.selected && G.mode === 'normal' && G.hover) {
    const e = entityAtTile(G.hover.x, G.hover.y), def = e && BUILDINGS[e.type];
    if (e && def && !e.ghost && !def.ruin && !def.tombstone && !def.train && !def.trainCar) {
      action({ type: 'flip-entity', x: G.hover.x, y: G.hover.y, axis });
      playSound('click'); return true;
    }
  }
  return false;
}
function sendPickupHover() {
  if (!G.joined || G.modal || isTyping()) return;
  const a = { type: 'pickup-item' };
  if (G.hover) { a.x = G.hover.x; a.y = G.hover.y; }
  action(a);
}
function dropOneHeldItem() {
  if (G.selected?.kind !== 'item' && G.selected?.kind !== 'use') { toast('先选择要放下的物品', 'warn'); return false; }
  const a = { type: 'drop-one', item: G.selected.item };
  if (G.hover) { a.x = G.hover.x; a.y = G.hover.y; }
  action(a); return true;
}
function toggleVehicleByKey() {
  const p = localPlayer();
  if (!p || p.dead) return false;
  if (p.vehicleId) { action({ type: 'exit-vehicle' }); return true; }
  const hoverEnt = G.hover ? entityAtTile(G.hover.x, G.hover.y) : null;
  let best = null, bestD = 2.61;
  const consider = (e) => {
    if (!e || e.ghost || e.driverId || !BUILDINGS[e.type]?.vehicle) return;
    const d = Math.hypot(p.x - (e.x + 0.5), p.y - (e.y + 0.5));
    if (d <= bestD) { best = e; bestD = d; }
  };
  consider(hoverEnt);
  if (!best) for (const e of Object.values(G.state.entities || {})) consider(e);
  if (best) { action({ type: 'enter-vehicle', id: best.id }); return true; }
  toast('附近没有可进入的载具', 'warn'); return false;
}

// ── 玩家 HUD、聊天 ──────────────────────────────────────────
function renderChatLog() {
  const el = $('chatLog'); if (!el) return;
  const lines = G.chatLog.slice(-6);
  el.innerHTML = lines.map(c => `<div class="chat-line"><b style="color:${escapeHTML(c.color || '#ffd98c')}">${escapeHTML(c.name)}：</b>${escapeHTML(c.text)}</div>`).join('');
}
function updateHud(force = false) {
  if (!G.state || !G.joined) return;
  const st = G.state, p = localPlayer();
  const roomShort = `房间 ${G.code || '----'} · ${st.name}`;
  $('roomInfo').textContent = document.body.classList.contains('mobile-ui') ? roomShort : `${roomShort} · ${G.host ? '你是房主' : '已加入'}`;
  // 研究
  const techId = st.research?.current;
  if (techId && TECHS[techId]) {
    const tech = TECHS[techId];
    $('researchName').textContent = tech.name;
    $('researchBar').style.width = clamp((st.research.progress || 0) / tech.time * 100, 0, 100) + '%';
  } else {
    $('researchName').textContent = '未选择（按 T）'; $('researchBar').style.width = '0%';
  }
  $('pollutionVal').textContent = Math.round(st.pollution || 0);
  $('dayVal').textContent = dayText(st.dayTime || 0);
  let siloParts = 0; for (const id in st.entities) if (st.entities[id]?.type === 'rocket-silo') siloParts = Math.max(siloParts, st.entities[id].parts || 0);
  $('rocketVal').textContent = st.victory ? `已发射 ×${st.rocketsLaunched || 1}` : `${siloParts} / 100`;
  if (!p) return;
  $('playerCoord').textContent = `X ${G.localPos.x.toFixed(1)} Y ${G.localPos.y.toFixed(1)}`;
  const hpPct = clamp(p.hp / p.maxHp * 100, 0, 100);
  const fill = $('hpFill'); fill.style.width = hpPct + '%'; fill.classList.toggle('low', hpPct < 35);
  $('hpText').textContent = Math.ceil(p.hp);
  const mags = Array.isArray(p.magazines) ? p.magazines.filter(m => m.ammo > 0) : [];
  const activeMag = mags.find(m => m.id === p.activeMagId) || mags[0] || null;
  const hasPistol = (p.inv?.pistol || 0) > 0;
  const reloadLeft = Math.max(0, Number(p.reloadLeft) || 0);
  const reloading = reloadLeft > 0;
  const driveVeh = p.vehicleId ? st.entities?.[p.vehicleId] : null;
  const driveVdef = driveVeh ? BUILDINGS[driveVeh.type] : null;
  if (driveVdef?.vehicle) {
    const vk = driveVdef.vehicle.kind;
    const vname = { car: '汽车', tank: '坦克', spidertron: '蜘蛛机甲' }[vk] || driveVdef.name || '载具';
    const roundsOf = cat => Object.entries(driveVeh.inv || {}).reduce((sum, [itemId, n]) => {
      const ad = ITEMS[itemId];
      if (!ad || !(ad.mag > 0) || (ad.ammoCat || 'bullet') !== cat) return sum;
      return sum + Math.max(0, (Number(n) || 0) * ad.mag - (driveVeh.ammoUsed?.[itemId] || 0));
    }, 0);
    const parts = [];
    if (vk === 'car') {
      const n = roundsOf('bullet');
      if (n > 0) parts.push(`机枪 ${n} 发`);
    } else if (vk === 'tank') {
      const cannon = roundsOf('cannon-shell'), bullet = roundsOf('bullet'), flame = roundsOf('flamethrower');
      if (cannon > 0) parts.push(`炮弹 ${cannon} 发`);
      if (bullet > 0) parts.push(`机枪 ${bullet} 发`);
      if (flame > 0) parts.push(`喷火 ${flame}`);
    } else {
      const n = roundsOf('rocket');
      if (n > 0) parts.push(`火箭弹 ${n} 发`);
    }
    $('ammoLabel').textContent = vname;
    $('ammoText').textContent = parts.length ? parts.join(' · ') : '未装填弹药';
  } else {
    $('ammoLabel').textContent = '弹药';
    $('ammoText').textContent = !hasPistol ? '未携带手枪'
      : reloading ? `换弹中 ${reloadLeft.toFixed(1)} 秒 · 共 ${mags.length} 个弹匣`
      : activeMag ? `${activeMag.ammo}/${ITEMS[activeMag.type]?.mag || 0} 发 · 共 ${mags.length} 个弹匣` : '无弹匣';
  }
  $('btnSave').style.display = G.host ? '' : 'none';
  liveUpdateTasksUI();
  if (p.dead) { $('deathOverlay').classList.remove('hidden'); $('respawnText').textContent = `${Math.ceil(Math.max(0, p.respawn || 0))} 秒后在出生点重生`; }
  else if (!$('deathOverlay').classList.contains('hidden')) $('deathOverlay').classList.add('hidden');
  if (G.modal === null) { /* 建造栏数量在快照时低频更新 */ }
}
let buildRefreshTimer = 0;

// ── 工具提示 ────────────────────────────────────────────────
function describeEntity(e) {
  if (!e) return '';
  const def = BUILDINGS[e.type]; if (!def) return '';
  const parts = [];
  if (e.ghost) return '蓝图幽灵：等待建筑机器人建造，或按住 Shift 左键直接建造';
  if (def.ruin) {
    const items = Object.entries(e.inv || {}).filter(([, v]) => v > 0);
    return `可右键拆除 · 内含 ${items.length ? items.map(([k, v]) => `${ITEMS[k]?.name || k}×${v}`).join('、') : '空'}`;
  }
  if (def.machine && e.recipe) { const r = RECIPES[e.recipe]; parts.push(`${r.name} ${Math.floor((e.progress || 0) / r.time * 100)}%`); }
  if (def.inserter) parts.push(e.working ? '正在搬运' : '待机');
  if (def.belt || def.underground || def.splitter) parts.push(e.items?.length ? `${e.items.length} 件物品` : '空');
  if (def.chest) parts.push(`${chestSlotsUsed(e.inv)} / ${def.chest.slots ?? 48} 栏`);
  if (def.fluid) { const fs = Object.entries(e.fluids || {}).filter(([, v]) => v > 0.5).map(([k, v]) => `${ITEMS[k]?.name || k} ${Math.round(v)}`); if (fs.length) parts.push(fs.join('，')); }
  if (e.fuelMax) parts.push(e.fuel > 0 ? `燃料 ${Math.round(e.fuel / e.fuelMax * 100)}%` : '缺燃料');
  if (def.electric && def.id !== 'brass' && (e.sat ?? 1) <= 0.02) parts.push('未通电');
  if (def.railStop) parts.push(e.stationName);
  if (e.type === 'train') parts.push(e.state === 'moving' ? (e.blocked === 'fuel' ? '缺燃料' : e.blocked === 'signal' ? '等待信号' : e.blocked === 'train' ? '前方有列车' : e.blocked === 'norail' ? '铁轨中断' : '行驶中') : e.state === 'loading' ? '装卸中' : (e.blocked === 'fuel' ? '缺燃料' : e.blocked === 'noroute' ? '无可达车站' : '等待发车'));
  if (e.type === 'rocket-silo') parts.push(`火箭部件 ${e.parts || 0}/100`);
  return parts.join(' · ');
}
function isTileExplored(x, y) {
  // 黑雾机制已取消，全图始终可见
  return true;
}
function updateTooltip() {
  const tip = $('tooltip');
  const hide = () => { if (!tip.classList.contains('hidden')) tip.classList.add('hidden'); };
  if (!G.joined || G.modal || !G.state || G.pointerOverUi) { hide(); return; }
  if (G.hover && !G.selected && !isTileExplored(G.hover.x, G.hover.y)) { hide(); return; }
  let html = '';
  if (G.hover && G.selected?.kind === 'item') {
    const chk = G.renderer.clientCanPlace(G.state, G.selected.building, G.hover.x, G.hover.y, G.tileMap, G.buildDir);
    const item = ITEMS[G.selected.item];
    html = `<b>${escapeHTML(item?.name)}</b>${chk.ok ? '' : ` · <span style="color:#ff9a8c">${escapeHTML(chk.why)}</span>`}<div class="tt-sub">${escapeHTML(item?.desc || '')}</div>`;
  } else if (G.hoverEntityId && G.state.entities[G.hoverEntityId]) {
    const e = G.state.entities[G.hoverEntityId];
    const def = BUILDINGS[e.type];
    const desc = describeEntity(e);
    html = `<b>${escapeHTML(e.ghost ? '蓝图：' + (ITEMS[def.item]?.name || def.name) : (def.name || '建筑'))}</b>${desc ? `<div class="tt-sub">${escapeHTML(desc)}</div>` : ''}`;
  } else if (G.hover && terrainAtTile(G.hover.x, G.hover.y) === 4) {
    html = `<b>悬崖</b><div class="tt-sub">无法通行，也无法在悬崖上建造</div>`;
  } else if (G.hover && G.state.map.ore[G.hover.y * W + G.hover.x] > 0) {
    const ore = G.state.map.ore[G.hover.y * W + G.hover.x], amt = G.state.map.oreAmt[G.hover.y * W + G.hover.x];
    const names = { 1: '铁矿脉', 2: '铜矿脉', 3: '煤田', 4: '石矿', 5: '铀矿', 6: '原油油田', 7: '树木', 8: '鱼群' };
    html = `<b>${names[ore]}</b><div class="tt-sub">${ore === 7 ? '左键砍伐获得木材' : ore === 8 ? '水中的鱼群 · 左键捕捞获得 5 条生鱼（可用于制作蜘蛛机甲）' : ore === 6 ? '在油田上建造抽油机' : `储量约 ${amt} · 左键手动采集或放置采矿机`}</div>`;
  } else { hide(); return; }
  // 悬停期间内容不变时不重写 innerHTML，避免每帧重建 DOM 导致掉帧
  if (G._tipHtml !== html) { G._tipHtml = html; tip.innerHTML = html; }
  if (tip.classList.contains('hidden')) tip.classList.remove('hidden');
  const x = Math.min(G.mouse.sx + 18, window.innerWidth - 290), y = Math.min(G.mouse.sy + 20, window.innerHeight - 90);
  if (G._tipX !== x || G._tipY !== y) { G._tipX = x; G._tipY = y; tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
}

// ── 输入事件 ────────────────────────────────────────────────
function isTyping() {
  const ae = document.activeElement; if (!ae) return false;
  if (ae.isContentEditable) return true;
  if (ae.tagName === 'TEXTAREA') return true;
  if (ae.tagName === 'INPUT') {
    const t = (ae.type || 'text').toLowerCase();
    // 复选框、滑块、单选等不是文字输入，不应阻止 WASD 移动
    return !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file'].includes(t);
  }
  // 下拉框选择完成后也不应卡住移动；方向键在 keydown 里会先把焦点移开
  return false;
}
function inModal() { return G.modal !== null; }
function updateMouseFromEvent(e) {
  G.mouse.sx = e.clientX; G.mouse.sy = e.clientY;
  if (G.renderer && G.state) {
    const w = G.renderer.screenToWorld(e.clientX, e.clientY); G.mouse.wx = w.x; G.mouse.wy = w.y;
    const tx = Math.floor(w.x), ty = Math.floor(w.y);
    if (tx >= 0 && ty >= 0 && tx < W && ty < H) G.hover = { x: tx, y: ty }; else G.hover = null;
    const explored = G.hover ? isTileExplored(tx, ty) : false;
    const ent = explored ? entityAtTile(tx, ty) : null;
    const car = explored ? trainCarAt(w.x, w.y) : null;
    const nextHoverId = car ? car.train.id : (ent?.id || null);
    if (nextHoverId !== G.hoverEntityId) {
      G.hoverEntityId = nextHoverId;
      if (G.joined && !G.modal && G.mode === 'normal' && !G.selected && !G.buildCapture) updateHint();
    }
    if (car) G._hoverCar = { trainId: car.train.id, carIndex: car.index };
  }
}
function enableTouchMode() {
  if (G.touchMode) return;
  G.touchMode = true;
  document.body.classList.add('touch-mode');
  updateHint();
}
function touchShootPoint() {
  const p = G.localPos, st = G.state;
  let best = null, bd = 13;
  for (const en of st?.enemies || []) {
    const d = Math.hypot(en.x - p.x, en.y - p.y);
    if (d < bd) { bd = d; best = en; }
  }
  if (best) return { x: best.x, y: best.y };
  if (G.touch.aim) return G.touch.aim;
  const d = DIRS[localPlayer()?.dir || 0] || DIRS[0];
  return { x: p.x + d.dx * 5, y: p.y + d.dy * 5 };
}
function resetTouchStick() {
  G.touch.moveX = 0; G.touch.moveY = 0; G.touch.stickId = null;
  const knob = $('touchKnob'); if (knob) knob.style.transform = 'translate(-50%, -50%)';
}
function initTouchControls() {
  const stick = $('touchStick'), knob = $('touchKnob');
  const moveStick = e => {
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const max = r.width * 0.36, len = Math.hypot(dx, dy);
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    G.touch.moveX = dx / max; G.touch.moveY = dy / max;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };
  stick.addEventListener('pointerdown', e => {
    if (!G.joined) return;
    e.preventDefault(); enableTouchMode(); ensureAudio();
    G.touch.stickId = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    moveStick(e);
  });
  stick.addEventListener('pointermove', e => {
    if (G.touch.stickId !== e.pointerId) return;
    e.preventDefault(); moveStick(e);
  });
  const endStick = e => { if (G.touch.stickId === null || (e && e.pointerId !== undefined && e.pointerId !== G.touch.stickId)) return; resetTouchStick(); };
  stick.addEventListener('pointerup', endStick);
  stick.addEventListener('pointercancel', endStick);
  stick.addEventListener('lostpointercapture', endStick);

  const shootBtn = $('btnTouchShoot');
  const stopShoot = () => { G.touch.shooting = false; if (shootBtn) shootBtn.classList.remove('active'); };
  if (shootBtn) {
    shootBtn.addEventListener('pointerdown', e => {
      if (!G.joined) return;
      e.preventDefault(); enableTouchMode(); ensureAudio();
      G.touch.shooting = true; shootBtn.classList.add('active');
      try { shootBtn.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) shootBtn.addEventListener(ev, stopShoot);
  }
  $('btnTouchRemove').addEventListener('pointerdown', e => {
    if (!G.joined) return; e.preventDefault(); enableTouchMode(); ensureAudio();
    if (!G.hover) { toast('先在场景里点一下要拆除的建筑或遗址', 'warn'); return; }
    updateMouseFromEventFromHover();
    onRightDown({ shiftKey: false });
  });
  $('btnTouchRotate').addEventListener('pointerdown', e => {
    if (!G.joined) return; e.preventDefault(); enableTouchMode(); ensureAudio();
    rotateSelectedOrEntity();
  });
  $('btnTouchCurve')?.addEventListener('pointerdown', e => {
    if (!G.joined) return; e.preventDefault(); enableTouchMode(); ensureAudio();
    cycleBuildBeltTurn();
  });
  $('btnTouchUse').addEventListener('pointerdown', e => {
    if (!G.joined) return; e.preventDefault(); enableTouchMode(); ensureAudio();
    if (!G.hover) { toast('先在场景里点一下目标格', 'warn'); return; }
    updateMouseFromEventFromHover();
    onLeftDown({ shiftKey: false, touch: true });
  });
  $('btnTouchCancel').addEventListener('pointerdown', e => {
    e.preventDefault(); enableTouchMode();
    if (G.modal) closeModal();
    else if (G.inspectorId) closeInspector();
    else { clearSelection(); G.mouseDown = false; G.touch.shooting = false; stopShoot(); }
  });
  window.addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch') return;
    G.mouseDown = false; stopShoot();
    if (G.buildCapture && G.captureStart) finishBlueprintCapture();
  });
  window.addEventListener('pointercancel', e => { if (e.pointerType === 'touch') { resetTouchStick(); G.mouseDown = false; stopShoot(); } });
}
function updateMouseFromEventFromHover() {
  if (!G.hover) return;
  G.mouse.wx = G.hover.x + 0.5; G.mouse.wy = G.hover.y + 0.5;
}
function assignKeybinding(actionId, code) {
  const action = KEY_ACTIONS.find(a => a.id === actionId);
  if (!action || IGNORED_KEY_CODES.has(code) || !/^[A-Za-z0-9]+$/.test(code)) return false;
  if (action.alt && code === 'KeyC') { toast('Alt+C 是铜线自动连接提示的保留键，请换一个键', 'warn'); return false; }
  const prev = G.keybinds[actionId] || '';
  const dup = KEY_ACTIONS.find(a => a.id !== actionId && !!a.alt === !!action.alt && G.keybinds[a.id] === code);
  G.keybinds[actionId] = code;
  if (dup) G.keybinds[dup.id] = prev;
  G.keyCapture = null;
  saveKeybinds();
  updateHint();
  if (G.modal === 'settings') renderModal('settings');
  toast(dup ? `键位已互换：${action.label} ↔ ${dup.label}` : `键位已更新：${action.label} → ${action.alt ? 'Alt+' : ''}${keyName(code)}`, 'good');
  return true;
}
function resetAllKeybinds() {
  G.keybinds = { ...KEY_DEFAULT_BINDS };
  G.keyCapture = null;
  saveKeybinds();
  updateHint();
  if (G.modal === 'settings') renderModal('settings');
  toast('键位已恢复默认', 'good');
}
function initInput() {
  window.addEventListener('keydown', e => {
    if (G.keyCapture && G.modal === 'settings') {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (e.code === 'Escape') { G.keyCapture = null; renderModal('settings'); return; }
      if (IGNORED_KEY_CODES.has(e.code)) return;
      assignKeybinding(G.keyCapture, e.code);
      return;
    }
    if (!G.joined) {
      if (G.modal && e.code === 'Escape') { closeModal(); e.preventDefault(); }
      return;
    }
    if (e.target?.id === 'chatInput') return;
    const act = actionForEvent(e);
    if (act?.id === 'map' && !isTyping()) {
      if (G.bigMapOpen) closeBigMap(); else openBigMap();
      e.preventDefault(); return;
    }
    if (G.bigMapOpen) {
      if (e.code === 'Escape') { closeBigMap(); e.preventDefault(); }
      return;
    }
    if (e.code === 'Escape') {
      if (G.modal) { closeModal(); e.preventDefault(); return; }
      if (G.inspectorId) { closeInspector(); e.preventDefault(); return; }
      if (G.selected || G.mode !== 'normal' || G.buildCapture) { clearSelection(); e.preventDefault(); return; }
      return;
    }
    if (G.modal) return;
    if (isTyping()) return;
    // 浏览器快捷键（Ctrl/Cmd 组合）不拦截，避免 Ctrl+R 刷新等被旋转逻辑吃掉
    if (e.ctrlKey || e.metaKey) return;
    // 下拉框/复选框保留了焦点时，直接开始移动并释放焦点
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'SELECT' || ae.tagName === 'BUTTON' || (ae.tagName === 'INPUT' && ['checkbox', 'radio', 'range'].includes((ae.type || '').toLowerCase())))) {
      try { ae.blur(); } catch (_) { /* ignore */ }
    }
    const k = e.code;
    // Alt+C：铜线无需手动连接提示；Alt+G / Alt+R（可改键）进入绿线 / 红线模式
    if (e.altKey) {
      if (k === 'KeyC') { e.preventDefault(); toast(`本作电力线自动连接，无需手动拉铜线；电路线请用 ${keyActionLabel('wireGreen')} 绿线 / ${keyActionLabel('wireRed')} 红线`, 'warn'); return; }
      if (act?.id === 'wireGreen') { e.preventDefault(); startWire('green'); return; }
      if (act?.id === 'wireRed') { e.preventDefault(); startWire('red'); return; }
      return;
    }
    if (act) {
      switch (act.id) {
        case 'moveUp': case 'moveDown': case 'moveLeft': case 'moveRight':
          G.keys.add(k); G.cameraLocked = false; e.preventDefault(); return;
        case 'shoot': G.shooting = true; e.preventDefault(); return;
        case 'pickup': G.pickupHeld = true; G.pickupTimer = 0; sendPickupHover(); e.preventDefault(); return;
        case 'vehicle': e.preventDefault(); toggleVehicleByKey(); return;
        case 'rotate': rotateSelectedOrEntity(e.shiftKey); e.preventDefault(); return;
        case 'flipH': if (flipSelectedOrEntity('h')) e.preventDefault(); return;
        case 'flipV': if (flipSelectedOrEntity('v')) e.preventDefault(); return;
        case 'beltTurn': if (cycleBuildBeltTurn()) e.preventDefault(); return;
        case 'pick': pickAtHover(); return;
        case 'placeOne': dropOneHeldItem(); e.preventDefault(); return;
        case 'inventory': toggleModal('inventory'); e.preventDefault(); return;
        case 'tasks': toggleModal('tasks'); e.preventDefault(); return;
        case 'tech': toggleModal('tech'); e.preventDefault(); return;
        case 'blueprints': toggleModal('blueprints'); e.preventDefault(); return;
        case 'chat': openChatInput(); e.preventDefault(); return;
      }
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) {
      G.keys.add(k); G.cameraLocked = false; e.preventDefault(); return;
    }
  });
  window.addEventListener('keyup', e => {
    G.keys.delete(e.code);
    const act = plainActionForCode(e.code);
    if (act?.id === 'shoot') G.shooting = false;
    if (act?.id === 'pickup') G.pickupHeld = false;
  });
  window.addEventListener('blur', () => { G.keys.clear(); G.shooting = false; G.pickupHeld = false; G.mouseDown = false; G.quickDrag = null; G.touch.shooting = false; resetTouchStick(); });

  const canvas = $('game');
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // HUD/按钮上的触摸或鼠标事件不能改写场景悬停格，避免按下按钮时误操作按钮下面的建筑
  document.addEventListener('pointerdown', e => {
    const t = e.target;
    if (t === canvas) { G.pointerOverUi = false; return; }
    if (t?.closest && t.closest('#hud')) G.pointerOverUi = true;
  }, true);
  // 触屏：单指点击/拖动瞄准与交互，双指捏合缩放地图；不依赖鼠标悬停
  const canvasTouches = new Map();
  let canvasPinch = null;
  let canvasTap = null;
  const canvasTouchPair = () => {
    const pts = [...canvasTouches.values()];
    if (pts.length < 2) return null;
    return { a: pts[0], b: pts[1] };
  };
  const startCanvasPinch = () => {
    const pair = canvasTouchPair(); if (!pair || !G.renderer) return;
    const dist = Math.max(1, Math.hypot(pair.b.x - pair.a.x, pair.b.y - pair.a.y));
    const midX = (pair.a.x + pair.b.x) / 2, midY = (pair.a.y + pair.b.y) / 2;
    canvasPinch = { startZoom: G.zoom, startDist: dist, anchor: G.renderer.screenToWorld(midX, midY) };
    canvasTap = null;
    G.mouseDown = false;
  };
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    if (!G.joined || inModal()) return;
    e.preventDefault(); enableTouchMode(); ensureAudio();
    G.pointerOverUi = false;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    canvasTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (canvasTouches.size === 1) {
      canvasPinch = null;
      canvasTap = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false };
      updateMouseFromEvent(e);
      G.touch.aim = { x: G.mouse.wx, y: G.mouse.wy };
      return;
    }
    if (canvasTouches.size >= 2) startCanvasPinch();
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch' || !G.joined) return;
    if (!canvasTouches.has(e.pointerId)) return;
    canvasTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    G.pointerOverUi = false;
    if (canvasPinch && canvasTouches.size >= 2) {
      e.preventDefault();
      const pair = canvasTouchPair(); if (!pair) return;
      const dist = Math.max(1, Math.hypot(pair.b.x - pair.a.x, pair.b.y - pair.a.y));
      const midX = (pair.a.x + pair.b.x) / 2, midY = (pair.a.y + pair.b.y) / 2;
      G.zoom = clamp(canvasPinch.startZoom * (dist / canvasPinch.startDist), 0.5, 2.2);
      if (!G.cameraLocked) {
        const after = G.renderer.screenToWorld(midX, midY);
        G.camera.x += canvasPinch.anchor.x - after.x;
        G.camera.y += canvasPinch.anchor.y - after.y;
      }
      const worldMid = G.renderer.screenToWorld(midX, midY);
      G.mouse.sx = midX; G.mouse.sy = midY; G.mouse.wx = worldMid.x; G.mouse.wy = worldMid.y;
      G.touch.aim = { x: worldMid.x, y: worldMid.y };
      return;
    }
    if (canvasTap && canvasTap.id === e.pointerId && Math.hypot(e.clientX - canvasTap.sx, e.clientY - canvasTap.sy) > 12) canvasTap.moved = true;
    updateMouseFromEvent(e);
    G.touch.aim = { x: G.mouse.wx, y: G.mouse.wy };
  });
  const finishCanvasTouch = (e, cancelled) => {
    if (e.pointerType !== 'touch') return;
    if (!canvasTouches.has(e.pointerId)) return;
    const tap = canvasTap && canvasTap.id === e.pointerId ? canvasTap : null;
    canvasTouches.delete(e.pointerId);
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (canvasPinch || canvasTouches.size > 0) {
      if (canvasTouches.size < 2) { canvasPinch = null; canvasTap = null; }
      return;
    }
    canvasPinch = null; canvasTap = null;
    if (cancelled || !tap || tap.moved || !G.joined || inModal()) return;
    updateMouseFromEvent(e);
    G.touch.aim = { x: G.mouse.wx, y: G.mouse.wy };
    onLeftDown({ shiftKey: false, touch: true });
  };
  canvas.addEventListener('pointerup', e => finishCanvasTouch(e, false));
  canvas.addEventListener('pointercancel', e => finishCanvasTouch(e, true));
  const finishCanvasTouchOnWindow = e => {
    if (e.pointerType === 'touch' && canvasTouches.has(e.pointerId)) finishCanvasTouch(e, e.type === 'pointercancel');
  };
  window.addEventListener('pointerup', finishCanvasTouchOnWindow);
  window.addEventListener('pointercancel', finishCanvasTouchOnWindow);
  canvas.addEventListener('lostpointercapture', e => {
    if (e.pointerType !== 'touch' || !canvasTouches.has(e.pointerId)) return;
    canvasTouches.delete(e.pointerId);
    if (canvasTouches.size < 2) { canvasPinch = null; canvasTap = null; }
  });
  window.addEventListener('blur', () => { canvasTouches.clear(); canvasPinch = null; canvasTap = null; });
  canvas.addEventListener('mousedown', e => {
    if (!G.joined || inModal()) return;
    ensureAudio();
    G.pointerOverUi = false;
    updateMouseFromEvent(e);
    if (e.button === 0) onLeftDown(e);
    else if (e.button === 2) onRightDown(e);
    else if (e.button === 1) { e.preventDefault(); pickAtHover(); }
  });
  window.addEventListener('mousemove', e => {
    if (!G.joined) return;
    if (e.target !== canvas) { G.pointerOverUi = true; return; }
    G.pointerOverUi = false;
    updateMouseFromEvent(e);
    if (G.quickDrag) {
      const mask = G.quickDrag.mode === 'fuel' ? 2 : 1;
      if (e.buttons && !(e.buttons & mask)) { G.quickDrag = null; return; }
      continueQuickTransferDrag();
    }
  });
  window.addEventListener('mouseup', e => {
    if (!G.joined) return;
    if (G.quickDrag && ((G.quickDrag.mode === 'fuel' && e.button === 2) || (G.quickDrag.mode === 'withdraw' && e.button === 0))) G.quickDrag = null;
    if (e.button === 0) {
      if (G.buildCapture && G.captureStart) finishBlueprintCapture();
      G.mouseDown = false;
    }
  });
  canvas.addEventListener('wheel', e => {
    if (!G.joined || inModal()) return;
    e.preventDefault();
    const before = G.renderer.screenToWorld(e.clientX, e.clientY);
    G.zoom = clamp(G.zoom * (e.deltaY > 0 ? 0.9 : 1.1), 0.5, 2.2);
    const after = G.renderer.screenToWorld(e.clientX, e.clientY);
    if (!G.cameraLocked) { G.camera.x += before.x - after.x; G.camera.y += before.y - after.y; }
    G.mouse.wx = before.x; G.mouse.wy = before.y;
  }, { passive: false });

  // 建造栏事件
  $('buildTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; G.buildTab = b.dataset.tab; renderBuildTabs(); renderBuildItems(); });
  $('buildItems').addEventListener('click', e => { const b = e.target.closest('[data-build-item]'); if (!b) return; selectBuildItem(b.dataset.buildItem); });
  $('toolWireRed').addEventListener('click', () => startWire('red'));
  $('toolWireGreen').addEventListener('click', () => startWire('green'));
  $('toolBeltCurve')?.addEventListener('click', () => cycleBuildBeltTurn());
  $('toolCancel').addEventListener('click', clearSelection);

  // 顶栏事件
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => toggleModal(b.dataset.open)));
  $('researchPill').addEventListener('click', () => toggleModal('tech'));
  $('btnSave').addEventListener('click', () => { wsSend({ t: 'save-now' }); playSound('click'); });
  let leaveArmedAt = 0;
  const requestLeave = () => {
    const now = Date.now();
    if (now - leaveArmedAt < 3500) {
      leaveArmedAt = 0;
      commitPlayerNameFromInput();
      wsSend({ t: 'leave-room' });
      return;
    }
    commitPlayerNameFromInput();
    leaveArmedAt = now;
    toast(G.host ? '房主离开会保存存档并关闭房间，其他人会被请出。3 秒内再点一次“离开”确认。' : '3 秒内再点一次“离开”确认。', 'warn');
  };
  $('btnLeave')?.addEventListener('click', requestLeave);
  $('inspectorClose').addEventListener('click', closeInspector);
  $('questOpenPanel').addEventListener('click', () => openModal('tasks'));
  $('questTrackerToggle')?.addEventListener('click', () => {
    G.trackerExpanded = !G.trackerExpanded;
    syncQuestTrackerDrawer();
    layoutQuestTracker(true);
    playSound('click');
  });
  $('questTrackerClose')?.addEventListener('click', e => {
    e.stopPropagation();
    G.trackerHidden = true; G._trackerSig = '';
    $('questTracker').classList.add('hidden');
  });
  $('questTracker').addEventListener('click', e => {
    const b = e.target.closest('[data-task-act]'); if (!b) return;
    handleTaskAction(b.dataset.taskAct, b.dataset.taskId);
  });
  $('modalClose').addEventListener('click', closeModal);
  document.querySelector('[data-close-modal]').addEventListener('click', closeModal);
  $('invSideTabs')?.addEventListener('click', e => {
    const b = e.target.closest('[data-inv-tab]'); if (!b) return;
    const next = b.dataset.invTab === 'craft' ? 'craft' : 'backpack';
    if (G.invTab !== next) {
      cancelTransferDrag(false);
      G.invTab = next;
      renderModal('inventory'); hydrateIcons($('modalBody'));
      $('modalBody').scrollTop = 0;
    }
  });
  $('victoryContinue').addEventListener('click', () => $('victoryOverlay').classList.add('hidden'));

  // 小地图：点击打开放大的星球地图（不再把镜头移到点击位置）
  $('minimap').addEventListener('click', e => {
    e.stopPropagation();
    if (!G.state) return;
    openBigMap();
  });

  // 放大的星球地图（M 键或小地图标题按钮打开）
  $('minimapExpand')?.addEventListener('click', e => { e.stopPropagation(); openBigMap(); });
  $('bigMapClose').addEventListener('click', closeBigMap);
  $('bigMapZoomIn').addEventListener('click', () => setBigMapZoom(G.bigMap.zoom * 1.25));
  $('bigMapZoomOut').addEventListener('click', () => setBigMapZoom(G.bigMap.zoom / 1.25));
  $('bigMapCenter').addEventListener('click', () => {
    const p = G.localPos || localPlayer(); if (!p) return;
    G.bigMap.zoom = Math.max(2, G.bigMap.zoom); G.bigMap.cx = p.x; G.bigMap.cy = p.y;
    clampBigMapCenter(); drawBigMapNow(); playSound('click');
  });
  let bigMapDrag = null;
  let bigMapPinch = null;
  const bigMapTouches = new Map();
  const bigMapCanvas = $('bigMapCanvas');
  const bigMapPos = (e) => {
    const r = bigMapCanvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * bigMapCanvas.width / r.width, y: (e.clientY - r.top) * bigMapCanvas.height / r.height };
  };
  const bigMapPair = () => {
    const pts = [...bigMapTouches.values()];
    if (pts.length < 2) return null;
    return { a: pts[0], b: pts[1] };
  };
  const startBigMapPinch = () => {
    const pair = bigMapPair(); if (!pair) return;
    const c1 = bigMapPos(pair.a), c2 = bigMapPos(pair.b);
    const mid = { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 };
    const geom = bigMapGeom(bigMapCanvas);
    bigMapPinch = {
      startZoom: G.bigMap.zoom,
      startDist: Math.max(1, Math.hypot(c2.x - c1.x, c2.y - c1.y)),
      anchor: { x: (mid.x - geom.ox) / geom.scale, y: (mid.y - geom.oy) / geom.scale }
    };
    bigMapDrag = null;
    bigMapCanvas.style.cursor = 'grabbing';
  };
  bigMapCanvas.addEventListener('wheel', e => {
    if (!G.bigMapOpen) return;
    e.preventDefault();
    setBigMapZoom(G.bigMap.zoom * (e.deltaY < 0 ? 1.25 : 0.8), bigMapPos(e));
  }, { passive: false });
  bigMapCanvas.addEventListener('pointerdown', e => {
    if (!G.bigMapOpen) return;
    e.preventDefault();
    try { bigMapCanvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (e.pointerType === 'touch') {
      bigMapTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (bigMapTouches.size >= 2) { startBigMapPinch(); return; }
      bigMapPinch = null;
    }
    bigMapDrag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, cx: G.bigMap.cx, cy: G.bigMap.cy, moved: false };
    bigMapCanvas.style.cursor = 'grabbing';
  });
  bigMapCanvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && bigMapTouches.has(e.pointerId)) {
      bigMapTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (bigMapPinch && bigMapTouches.size >= 2) {
        e.preventDefault();
        const pair = bigMapPair(); if (!pair) return;
        const c1 = bigMapPos(pair.a), c2 = bigMapPos(pair.b);
        const mid = { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 };
        const dist = Math.max(1, Math.hypot(c2.x - c1.x, c2.y - c1.y));
        const nz = clamp(bigMapPinch.startZoom * (dist / bigMapPinch.startDist), 1, 6);
        const ns = Math.min(bigMapCanvas.width, bigMapCanvas.height) / W * nz;
        G.bigMap.zoom = nz;
        G.bigMap.cx = bigMapPinch.anchor.x - (mid.x - bigMapCanvas.width / 2) / ns;
        G.bigMap.cy = bigMapPinch.anchor.y - (mid.y - bigMapCanvas.height / 2) / ns;
        clampBigMapCenter(); drawBigMapNow();
        return;
      }
    }
    if (!bigMapDrag || bigMapDrag.id !== e.pointerId) return;
    const dx = e.clientX - bigMapDrag.sx, dy = e.clientY - bigMapDrag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) bigMapDrag.moved = true;
    if (!bigMapDrag.moved) return;
    const geom = bigMapGeom(bigMapCanvas), r = bigMapCanvas.getBoundingClientRect();
    G.bigMap.cx = bigMapDrag.cx - dx * (bigMapCanvas.width / r.width) / geom.scale;
    G.bigMap.cy = bigMapDrag.cy - dy * (bigMapCanvas.height / r.height) / geom.scale;
    clampBigMapCenter(); drawBigMapNow();
  });
  const finishBigMapPointer = (e) => {
    if (e.pointerType === 'touch' && bigMapTouches.has(e.pointerId)) {
      bigMapTouches.delete(e.pointerId);
      if (bigMapTouches.size < 2) {
        bigMapPinch = null;
        if (bigMapTouches.size === 0) bigMapCanvas.style.cursor = 'grab';
      }
      if (bigMapPinch || bigMapTouches.size > 0) return;
    }
    if (!bigMapDrag || bigMapDrag.id !== e.pointerId) return;
    const drag = bigMapDrag; bigMapDrag = null;
    bigMapCanvas.style.cursor = 'grab';
    try { bigMapCanvas.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (e.type === 'pointerup' && !drag.moved) {
      // 点击大地图仅保留拖动/缩放交互，已删除“点击地图把镜头移过去”
      const r = bigMapCanvas.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) playSound('click');
    }
  };
  bigMapCanvas.addEventListener('pointerup', finishBigMapPointer);
  bigMapCanvas.addEventListener('pointercancel', finishBigMapPointer);
  // 聊天
  $('chatInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const text = e.target.value.trim(); if (text) action({ type: 'chat', text });
      e.target.value = ''; closeChatInput(); e.preventDefault();
    } else if (e.key === 'Escape') { e.target.value = ''; closeChatInput(); e.preventDefault(); }
    e.stopPropagation();
  });
}
// ── 放大的星球地图（M 键） ──────────────────────────────────
function resizeBigMap() {
  const c = $('bigMapCanvas'); if (!c) return false;
  const size = Math.max(200, Math.floor(Math.min(880, window.innerWidth - 64, window.innerHeight - 84)));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = Math.round(size * dpr);
  let changed = false;
  if (c._cssSize !== size) { c.style.width = size + 'px'; c.style.height = size + 'px'; c._cssSize = size; changed = true; }
  if (c.width !== px || c.height !== px) { c.width = px; c.height = px; changed = true; }
  return changed;
}
function bigMapGeom(canvas) {
  const zoom = clamp(G.bigMap.zoom, 1, 6);
  const scale = Math.min(canvas.width, canvas.height) / W * zoom;
  return {
    zoom, scale,
    ox: canvas.width / 2 - G.bigMap.cx * scale,
    oy: canvas.height / 2 - G.bigMap.cy * scale
  };
}
function clampBigMapCenter() {
  const c = $('bigMapCanvas'); if (!c) return;
  const geom = bigMapGeom(c);
  const halfX = (c.width / 2) / geom.scale, halfY = (c.height / 2) / geom.scale;
  G.bigMap.cx = halfX >= W / 2 ? W / 2 : clamp(G.bigMap.cx, halfX, W - halfX);
  G.bigMap.cy = halfY >= H / 2 ? H / 2 : clamp(G.bigMap.cy, halfY, H - halfY);
  G.bigMap.zoom = geom.zoom;
}
function drawBigMapNow() {
  if (!G.bigMapOpen || !G.renderer || !G.state) return;
  resizeBigMap();
  clampBigMapCenter();
  G.renderer.drawBigMap($('bigMapCanvas'), G.bigMap);
  const zt = $('bigMapZoomText'); if (zt) zt.textContent = G.bigMap.zoom.toFixed(1) + '×';
}
function openBigMap() {
  if (!G.joined || !G.state) return;
  if (G.modal) closeModal();
  G.bigMapOpen = true; G.bigMap = { zoom: 1, cx: W / 2, cy: H / 2 }; G.lastBigMap = 0;
  G.keys.clear(); G.shooting = false; G.pickupHeld = false; G.mouseDown = false; G.touch.shooting = false; resetTouchStick();
  $('bigMapOverlay').classList.remove('hidden');
  resizeBigMap(); clampBigMapCenter(); drawBigMapNow(); playSound('click');
}
function closeBigMap() {
  if (!G.bigMapOpen) return;
  G.bigMapOpen = false;
  $('bigMapOverlay').classList.add('hidden');
  const ae = document.activeElement;
  if (ae && $('bigMapOverlay').contains(ae) && typeof ae.blur === 'function') ae.blur();
}
function setBigMapZoom(newZoom, anchor) {
  const c = $('bigMapCanvas'); if (!c) return;
  const nz = clamp(newZoom, 1, 6);
  if (Math.abs(nz - G.bigMap.zoom) < 0.001) return;
  if (anchor) {
    const geom = bigMapGeom(c);
    const wx = (anchor.x - geom.ox) / geom.scale, wy = (anchor.y - geom.oy) / geom.scale;
    const ns = Math.min(c.width, c.height) / W * nz;
    G.bigMap.cx = wx - (anchor.x - c.width / 2) / ns;
    G.bigMap.cy = wy - (anchor.y - c.height / 2) / ns;
  }
  G.bigMap.zoom = nz;
  clampBigMapCenter(); drawBigMapNow();
}
function startWire(color) {
  if (G.mode === 'wire' && G.wireColor === color) { clearWire(); return; }
  G.selected = null; G.buildCapture = false; G.mode = 'wire'; G.wireColor = color; G.wireFrom = null;
  G.touchPlacePreview = null;
  $('toolWireRed').classList.toggle('active', color === 'red'); $('toolWireGreen').classList.toggle('active', color === 'green');
  renderBuildItems(); updateHint(); playSound('click');
}
function clearWire() { G.mode = 'normal'; G.wireFrom = null; $('toolWireRed').classList.remove('active'); $('toolWireGreen').classList.remove('active'); updateHint(); }
function setPreEdit(on) {
  G.preEdit = !!on;
  G.touchPlacePreview = null;
  renderBuildItems(); updateHint();
  toast(G.preEdit ? '已进入预编辑模式：放置建筑不消耗材料，只生成待建蓝图' : '已退出预编辑模式', G.preEdit ? 'good' : '');
}
function pickAtHover() {
  if (!G.joined || !G.hover) return;
  const e = entityAtTile(G.hover.x, G.hover.y); if (!e) return;
  const item = BUILDINGS[e.type]?.item; if (!item) return;
  if (!isRecipeUnlocked(item)) { toast('这个建筑尚未解锁', 'warn'); return; }
  G.buildTab = BUILD_TABS.find(t => t.items.includes(item))?.id || G.buildTab;
  renderBuildTabs(); selectBuildItem(item); toast(`已选择：${ITEMS[item]?.name}`, '');
}
const QUICK_FUEL_ORDER = ['coal', 'wood', 'solid-fuel', 'rocket-fuel', 'nuclear-fuel'];
function quickWithdrawSupported(e) {
  const def = BUILDINGS[e?.type];
  if (!def || e.ghost || def.ruin || def.tombstone) return false;
  return !!(def.machine || def.reactor || def.chest || def.vehicle || e.type === 'lab' || def.turret || def.rocketSilo);
}
function quickWithdrawEntries(e) {
  if (!quickWithdrawSupported(e)) return [];
  const def = BUILDINGS[e.type] || {};
  let src = null;
  if (def.machine || def.reactor) src = e.out;
  else if (def.chest || def.vehicle || e.type === 'lab' || def.turret || def.rocketSilo) src = e.inv;
  return invEntriesOf(src || {}).filter(([, v]) => v > 0);
}
function quickWithdrawFromEntity(ent, silent = false) {
  const def = BUILDINGS[ent.type] || {};
  if (entityInteractDistance(ent) > UI_CLOSE_RANGE) {
    if (!silent) toast('距离太远，无法快速取出', 'bad');
    return false;
  }
  const entries = quickWithdrawEntries(ent);
  if (!entries.length) {
    if (!silent) toast(`「${def.name || '建筑'}」里没有可拿取的成品或物品`, 'warn');
    return false;
  }
  // 每次只拿 1 个：多个产物/物品时取第一项，不整组抽取
  const [item] = entries[0];
  action({ type: 'withdraw', id: ent.id, item, count: 1 });
  return true;
}
function quickRefuelEntity(ent, silent = false) {
  const def = BUILDINGS[ent.type] || {};
  if (!def.burner && !def.inserter?.fuel) {
    if (!silent) toast(`「${def.name || '该建筑'}」不需要燃料`, 'warn');
    return false;
  }
  if (entityInteractDistance(ent) > UI_CLOSE_RANGE) {
    if (!silent) toast('距离太远，无法快速补充燃料', 'bad');
    return false;
  }
  const p = localPlayer();
  const inv = p?.inv || {};
  const roomOf = item => fuelRoom(ent, item);
  let item = null, reason = 'no-fuel';
  const current = (ent.fuel || 0) > 0 ? (ent.fuelItem || null) : null;
  if (current) {
    if (roomOf(current) <= 0) reason = 'full';
    else if ((inv[current] || 0) > 0) item = current;
    else reason = 'no-matching';
  } else {
    const seen = new Set();
    const candidates = QUICK_FUEL_ORDER.concat(Object.keys(inv).sort());
    for (const k of candidates) {
      if (seen.has(k)) continue;
      seen.add(k);
      if ((inv[k] || 0) <= 0 || fuelValue(k) <= 0) continue;
      if (roomOf(k) > 0) { item = k; break; }
    }
    if (item) reason = '';
  }
  if (!item) {
    if (!silent) {
      if (reason === 'full') toast(`「${def.name || '建筑'}」燃料槽已经满了`, 'warn');
      else if (reason === 'no-matching') toast(`燃料槽里已有${ITEMS[current]?.name || current}，等它烧完才能加其他燃料`, 'warn');
      else toast('背包里没有可燃燃料（煤炭、木材、固体燃料、火箭燃料）', 'warn');
    }
    return false;
  }
  // 每次只放 1 个燃料，不一次补满整个燃料槽
  if ((inv[item] || 0) < 1 || roomOf(item) <= 0) {
    if (!silent) toast(`「${def.name || '建筑'}」燃料槽已经满了`, 'warn');
    return false;
  }
  action({ type: 'refuel', x: ent.x, y: ent.y, item, count: 1 });
  return true;
}
function runQuickTransfer(ent, silent = false) {
  if (!G.quickDrag || !ent || ent.ghost || G.quickDrag.visited.has(ent.id)) return false;
  G.quickDrag.visited.add(ent.id);
  return G.quickDrag.mode === 'fuel' ? quickRefuelEntity(ent, silent) : quickWithdrawFromEntity(ent, silent);
}
function beginQuickTransfer(mode, ent) {
  if (!G.joined || !G.state || !ent || ent.ghost) return;
  const p = localPlayer();
  if (!p || p.dead) return;
  G.quickDrag = { mode, visited: new Set() };
  runQuickTransfer(ent, false);
}
function continueQuickTransferDrag() {
  if (!G.quickDrag || !G.hover) return;
  const ent = entityAtTile(G.hover.x, G.hover.y);
  if (ent && !ent.ghost) runQuickTransfer(ent, true);
}
function onLeftDown(e) {
  if (!G.hover) return;
  const { x, y } = G.hover;
  if (G.buildCapture) { G.captureStart = { x, y }; return; }
  if (e && !e.touch && (e.ctrlKey || e.metaKey) && !G.selected && G.mode === 'normal') {
    const ent = entityAtTile(x, y);
    if (ent && !ent.ghost) beginQuickTransfer('withdraw', ent);
    return;
  }
  if (G.mode === 'wire') {
    const ent = entityAtTile(x, y);
    if (!ent) { toast('请点击一个建筑来接线', 'warn'); return; }
    if (!G.wireFrom) { G.wireFrom = ent.id; toast(`已选中「${BUILDINGS[ent.type]?.name}」，再点第二个建筑`, ''); playSound('click'); }
    else if (G.wireFrom === ent.id) { G.wireFrom = null; toast('已取消第一个接线点', ''); }
    else { action({ type: 'wire', a: G.wireFrom, b: ent.id, color: G.wireColor }); G.wireFrom = null; }
    return;
  }
  if (G.selected?.kind === 'item') {
    const itemId = G.selected.item;
    const count = invCount(itemId);
    const pre = !!G.preEdit;
    const ghostHere = entityAtTile(x, y);
    if (ghostHere?.ghost && !pre) { if (count <= 0) { toast(`背包里没有「${ITEMS[itemId]?.name}」`, 'warn'); return; } action({ type: 'build-ghost', x, y }); return; }
    if (e?.touch) {
      const preview = G.touchPlacePreview;
      const sameTile = !!(preview && preview.item === itemId && preview.x === x && preview.y === y);
      if (!sameTile) {
        if (!pre && count <= 0) { G.touchPlacePreview = null; toast(`背包里没有「${ITEMS[itemId]?.name}」，先去背包手搓或让组装机生产`, 'warn'); updateHint(); return; }
        G.touchPlacePreview = { item: itemId, x, y };
        const previewChk = G.renderer.clientCanPlace(G.state, G.selected.building, x, y, G.tileMap, G.buildDir);
        if (!pre && !previewChk.ok) toast(previewChk.why, 'warn');
        updateHint();
        return;
      }
      G.touchPlacePreview = null;
      updateHint();
    }
    if (!pre) {
      if (count <= 0) { toast(`背包里没有「${ITEMS[itemId]?.name}」，先去背包手搓或让组装机生产`, 'warn'); return; }
      const chk = G.renderer.clientCanPlace(G.state, G.selected.building, x, y, G.tileMap, G.buildDir);
      if (!chk.ok) { toast(chk.why, 'warn'); return; }
    } else {
      const existing = entityAtTile(x, y);
      if (existing && !existing.ghost) { toast('这里已有建筑，预编辑不能覆盖', 'warn'); return; }
    }
    action({ type: 'place', building: G.selected.building, x, y, dir: G.buildDir, beltTurn: G.buildTurn, splitterOutputs: G.buildSplitterOutputs, ghost: pre });
    return;
  }
  if (G.selected?.kind === 'use') {
    if (invCount(G.selected.item) <= 0) { toast(`背包里没有「${ITEMS[G.selected.item]?.name || G.selected.item}」`, 'warn'); clearSelection(); return; }
    action({ type: 'use-item', item: G.selected.item, tx: G.mouse.wx, ty: G.mouse.wy, x, y });
    return;
  }
  if (G.selected?.kind === 'blueprint') {
    action({ type: 'place-blueprint', id: G.selected.id, x, y, instant: e.shiftKey || G.blueprintInstant, flipH: G.bpFlipH, flipV: G.bpFlipV });
    return;
  }
  // 无选择：点建筑查看；点资源采集；点空地朝鼠标方向开火
  const ent = entityAtTile(x, y);
  const car = trainCarAt(G.mouse.wx, G.mouse.wy);
  if (car) { selectInspector(car.train.id); return; }
  if (ent) { selectInspector(ent.id); return; }
  const ore = oreAtTile(x, y);
  if (ore.ore > 0 && ore.amt > 0) {
    G.mouseDown = true; G.harvestTimer = 0;
    action({ type: 'harvest', x, y });
  } else {
    action({ type: 'shoot', tx: G.mouse.wx, ty: G.mouse.wy });
  }
}
function onRightDown(e) {
  if (!G.hover) return;
  if (G.touchPlacePreview) { G.touchPlacePreview = null; updateHint(); }
  if (G.buildCapture || G.mode === 'wire') { clearSelection(); return; }
  if (e && !e.touch && (e.ctrlKey || e.metaKey) && !G.selected && G.mode === 'normal') {
    const quickEnt = entityAtTile(G.hover.x, G.hover.y);
    if (quickEnt && !quickEnt.ghost) beginQuickTransfer('fuel', quickEnt);
    return;
  }
  const ent = entityAtTile(G.hover.x, G.hover.y);
  const car = trainCarAt(G.mouse.wx, G.mouse.wy);
  if (car && !ent) { action({ type: 'remove-id', id: car.train.id }); return; }
  if (ent) { action({ type: 'remove', x: ent.x, y: ent.y }); if (G.inspectorId === ent.id) closeInspector(); return; }
  if (G.selected) clearSelection();
}
function openChatInput() { const row = $('chatInputRow'); row.classList.remove('hidden'); $('chatInput').focus(); }
function closeChatInput() { $('chatInputRow').classList.add('hidden'); $('chatInput').blur(); }
function finishBlueprintCapture() {
  const a = G.captureStart, b = G.hover || a;
  if (!a || !b) { G.buildCapture = false; G.captureStart = null; return; }
  action({ type: 'save-blueprint', x1: a.x, y1: a.y, x2: b.x, y2: b.y, name: `蓝图 ${Object.keys(G.state.blueprints || {}).length + 1}` });
  G.buildCapture = false; G.captureStart = null; updateHint();
}

// ── 主循环 ──────────────────────────────────────────────────
// 载具车载武器射速与服务端 shootVehicle 的冷却保持一致，避免客户端固定 0.22 秒把机枪射速压低
function vehicleFireInterval(veh) {
  const kind = BUILDINGS[veh.type]?.vehicle?.kind;
  const hasCat = cat => Object.entries(veh.inv || {}).some(([itemId, n]) => {
    const ad = ITEMS[itemId];
    if (!ad || !(ad.mag > 0) || (ad.ammoCat || 'bullet') !== cat) return false;
    return (Number(n) || 0) * ad.mag - (veh.ammoUsed?.[itemId] || 0) > 0;
  });
  if (kind === 'car') return 4 / 60;
  if (kind === 'tank') {
    if (hasCat('cannon-shell')) return 90 / 60;
    if (hasCat('bullet')) return 4 / 60;
    if (hasCat('flamethrower')) return 0.12;
    return 0.22;
  }
  if (kind === 'spidertron') return 1.0;
  return 0.22;
}
function update(dt, now, rawDt) {
  if (!G.joined || !G.state) return;
  const p = localPlayer();
  const typing = isTyping();
  if (p && !p.dead && !G.modal && !typing) {
    // 八方向移动：同时按下相邻两个方向键（例如 W+A 或 ↑+←）会沿对角线移动，斜向速度同样归一化
    const k = G.keys;
    const kd = id => k.has(G.keybinds[id]);
    let vx = (kd('moveRight') || k.has('ArrowRight') ? 1 : 0) - (kd('moveLeft') || k.has('ArrowLeft') ? 1 : 0) + (G.touch.moveX || 0);
    let vy = (kd('moveDown') || k.has('ArrowDown') ? 1 : 0) - (kd('moveUp') || k.has('ArrowUp') ? 1 : 0) + (G.touch.moveY || 0);
    let mag = Math.hypot(vx, vy);
    if (mag > 0.18) {
      if (mag > 1) { vx /= mag; vy /= mag; mag = 1; }
      const veh = p.vehicleId ? G.state.entities?.[p.vehicleId] : null;
      const vdef = veh ? BUILDINGS[veh.type]?.vehicle : null;
      const slow = p.slowUntil && G.state.time < p.slowUntil ? (p.slowFactor || 0.6) : 1;
      const speed = (vdef ? Math.min(5.6, vdef.speed * 2.7) : 5.6) * mag * (p.speedBonus || 1) * slow;
      const canStep = (cx, cy) => vdef?.kind === 'spidertron' ? (cx >= 0 && cy >= 0 && cx < W && cy < H) : walkableTile(cx, cy);
      // 移动按真实经过时间积分（帧率低时不再因为 dt 被截断而慢于 5.6 格/秒），并拆成 <=25ms 的子步避免穿墙
      const moveDt = Math.min(0.25, Math.max(dt, Number.isFinite(rawDt) ? rawDt : dt));
      const subCount = Math.max(1, Math.ceil(moveDt / 0.025));
      const subDt = moveDt / subCount;
      for (let si = 0; si < subCount; si++) {
        const nx = G.localPos.x + vx * speed * subDt, ny = G.localPos.y + vy * speed * subDt;
        const tx = Math.floor(nx), ty = Math.floor(ny);
        // 先横向、再纵向分别判定，斜向撞墙时可沿墙滑动，不会整个卡死
        if (canStep(tx, Math.floor(G.localPos.y))) G.localPos.x = clamp(nx, 0.3, W - 0.3);
        if (canStep(Math.floor(G.localPos.x), ty)) G.localPos.y = clamp(ny, 0.3, H - 0.3);
      }
      // 人物朝向：斜着走时面罩与枪口也指向斜方向，不再只朝上下左右
      const moveAngle = Math.atan2(vy, vx);
      G.localFace = moveAngle;
      p.face = moveAngle;
      if (Math.abs(vx) > Math.abs(vy)) p.dir = vx > 0 ? 0 : 2; else p.dir = vy > 0 ? 1 : 3;
      const moveGap = G.transport?.relayMode ? 0.095 : 0.045;
      if (now - G.lastMoveSend > moveGap) {
        G.moveSeq++;
        wsSend({ t: 'move', x: +G.localPos.x.toFixed(3), y: +G.localPos.y.toFixed(3), dir: p.dir, face: +moveAngle.toFixed(4), seq: G.moveSeq });
        G.lastMoveSend = now;
      }
      G._wasMoving = true;
      G.cameraLocked = false;
    } else if (G._wasMoving) {
      // 松开方向键/摇杆时补发最后一帧位置，避免房主停在旧位置
      G._wasMoving = false;
      if (!p.dead) {
        G.moveSeq++;
        wsSend({ t: 'move', x: +G.localPos.x.toFixed(3), y: +G.localPos.y.toFixed(3), dir: p.dir, face: +(Number.isFinite(G.localFace) ? G.localFace : (p.face ?? 0)).toFixed(4), seq: G.moveSeq });
        G.lastMoveSend = now;
      }
    }
  }
  if (!G.cameraLocked) {
    const touchMoving = Math.hypot(G.touch.moveX || 0, G.touch.moveY || 0) > 0.18;
    const lead = p && p.dir !== undefined && (G.keys.size > 0 || touchMoving) ? { x: G.localPos.x, y: G.localPos.y } : G.localPos;
    const f = 1 - Math.exp(-9 * dt);
    G.camera.x += (lead.x - G.camera.x) * f;
    G.camera.y += (lead.y - G.camera.y) * f;
  }
  // 长按采集
  if (G.mouseDown && !G.selected && G.mode === 'normal' && G.hover && !G.modal) {
    G.harvestTimer -= dt;
    const ore = oreAtTile(G.hover.x, G.hover.y);
    if (G.harvestTimer <= 0 && ore.ore > 0 && ore.amt > 0) {
      G.harvestTimer = 0.18;
      action({ type: 'harvest', x: G.hover.x, y: G.hover.y });
    }
  }
  // 按住 F 连续拾取地面/传送带物品
  if (G.pickupHeld && !G.modal && !typing && p && !p.dead) {
    G.pickupTimer -= dt;
    if (G.pickupTimer <= 0) { G.pickupTimer = 0.085; sendPickupHover(); }
  }
  // 连续射击
  if ((G.shooting || G.touch.shooting) && !G.modal && !typing && p && !p.dead) {
    G.fireTimer -= dt;
    if (G.fireTimer <= 0) {
      const fireVeh = p.vehicleId ? G.state.entities?.[p.vehicleId] : null;
      G.fireTimer = fireVeh && BUILDINGS[fireVeh.type]?.vehicle ? vehicleFireInterval(fireVeh) : 0.22;
      const aim = G.touch.shooting ? touchShootPoint() : { x: G.mouse.wx, y: G.mouse.wy };
      action({ type: 'shoot', tx: aim.x, ty: aim.y });
    }
  }
  // 特效计时
  for (let i = G.effects.length - 1; i >= 0; i--) { G.effects[i].ttl -= dt; if (G.effects[i].ttl <= 0) G.effects.splice(i, 1); }
  // 死亡倒计时每帧刷新，保证界面只显示整数秒且立刻反映当前秒数
  const localDead = !!(p && p.dead);
  if (localDead) {
    if (!G._localDeadActive) {
      G._localDeadActive = true;
      clearDeathPersistentUI();
      $('deathOverlay').classList.remove('hidden');
    }
    $('respawnText').textContent = `${Math.ceil(Math.max(0, p.respawn || 0))} 秒后在出生点重生`;
  } else {
    if (G._localDeadActive) {
      G._localDeadActive = false;
      clearDeathPersistentUI();
    }
    if (!$('deathOverlay').classList.contains('hidden')) $('deathOverlay').classList.add('hidden');
  }
  // 每 0.25 秒刷新建造栏数量与 HUD
  buildRefreshTimer -= dt;
  if (buildRefreshTimer <= 0) { buildRefreshTimer = 0.35; updateHud(); if (G.modal === null) refreshBuildCounts(); }
  // 检视面板：目标被移除或离目标过远时自动关闭
  if (G.inspectorId) {
    const ent = G.state.entities[G.inspectorId];
    if (!ent) closeInspector();
    else if (entityInteractDistance(ent) > UI_CLOSE_RANGE) { closeInspector(); toast('离目标太远，界面已自动关闭'); }
  }
  // 检视面板低频刷新（不在输入时）
  if (G.inspectorId && !G._draggingTransfer && now - G.lastInspector > 0.55) {
    G.lastInspector = now;
    if (!G.state.entities[G.inspectorId]) closeInspector();
    else if (!inspectorHasFocus()) renderInspector();
  }
  // 背包—建筑存取弹窗实时刷新：燃料条、配方原料/成品、箱子与机器人数量随时间变化
  if (G.modal === 'inventory' && G.invTab !== 'craft' && !G._draggingTransfer && now - (G.lastTransferLive || 0) > 0.35) {
    G.lastTransferLive = now;
    liveUpdateTransferUI();
  }
  // 小地图 4Hz
  if (G.minimapOn && now - G.lastMinimap > 0.25 && G.renderer) { G.lastMinimap = now; G.renderer.drawMinimap($('minimap')); }
  // 放大的星球地图 5Hz 刷新
  if (G.bigMapOpen && now - G.lastBigMap > 0.2) { G.lastBigMap = now; drawBigMapNow(); }
  updateTooltip();
  // FPS（用真实帧间隔统计，不受物理 dt 截断影响）
  const fpsDt = Number.isFinite(rawDt) ? rawDt : dt;
  G.frames++;
  G.fpsAcc += fpsDt;
  if (G.fpsAcc >= 0.6) { G.fps = Math.round(G.frames / G.fpsAcc); G.frames = 0; G.fpsAcc = 0; $('fpsText').textContent = `${G.fps} FPS · 房间 ${G.code || ''} · ${G.connected ? '已连接' : '重连中'}`; }
}
function frame(nowMs) {
  const now = nowMs / 1000;
  const rawDt = Math.max(0.001, now - (G.lastFrame || now));
  const dt = Math.min(0.05, rawDt);
  G.lastFrame = now;
  try {
    if (!G.updateBlocked && G.joined && G.state) {
      update(dt, now, rawDt);
      if (G.mobileUi) layoutQuestTracker();
      if (G.renderer) { G.renderer.draw(now, dt); G.renderer.adaptResolution(rawDt); }
    }
  } catch (err) {
    console.error(err);
    if (!G._errShown) { G._errShown = true; toast('客户端渲染出错：' + err.message, 'bad'); }
  }
  requestAnimationFrame(frame);
}

// ── 检视面板 ────────────────────────────────────────────────
const UI_CLOSE_RANGE = 8;
function closeInspector() {
  cancelTransferDrag(false);
  const ae = document.activeElement;
  if (ae && $('inspector').contains(ae) && typeof ae.blur === 'function') ae.blur();
  G.inspectorId = null; $('inspector').classList.add('hidden');
  $('inspector').classList.remove('storage-ui');
  $('rightDock')?.classList.remove('storage-wide', 'has-inspector');
  document.body.classList.remove('storage-panel-open', 'transfer-dragging');
}
function entityInteractDistance(e) {
  const lp = G.localPos || localPlayer();
  if (!lp || !e) return 0;
  return Math.hypot(lp.x - (e.x + 0.5), lp.y - (e.y + 0.5));
}
function selectInspector(id) {
  const lp0 = localPlayer();
  if (!lp0 || lp0.dead) return;
  const e = G.state?.entities?.[id];
  if (!e) return;
  if (entityInteractDistance(e) > UI_CLOSE_RANGE) {
    toast('距离太远，无法打开界面', 'bad');
    return;
  }
  G.inspectorId = id; $('inspector').classList.remove('hidden'); $('rightDock')?.classList.add('has-inspector'); G.lastInspector = 0; renderInspector(); playSound('click');
  if (e.type === 'tombstone') {
    action({ type: 'visit-tombstone', id: e.id });
    if (Array.isArray(G.state.deathMarkers)) G.state.deathMarkers = G.state.deathMarkers.filter(m => m.tombstoneId !== e.id && m.id !== e.id);
    if (G.renderer && G.minimapOn) G.renderer.drawMinimap($('minimap'));
  }
}
function inspectorHasFocus() {
  const ae = document.activeElement;
  return ae && $('inspector').contains(ae) && ['INPUT', 'SELECT', 'TEXTAREA'].includes(ae.tagName);
}
function invChips(inv, emptyText = '空') {
  const entries = Object.entries(inv || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return `<span class="muted small">${emptyText}</span>`;
  return `<div class="inv-chips">${entries.slice(0, 24).map(([k, v]) => `<span class="inv-chip" title="${escapeHTML(ITEMS[k]?.name || k)}">${itemIconHTML(k, 22)}<span>${escapeHTML(ITEMS[k]?.name || k)}</span><b>×${v}</b></span>`).join('')}</div>`;
}
function fuelStatusInfo(e) {
  const item = e?.fuelItem || 'coal';
  const fv = fuelValue(item) || 4000000;
  const max = fuelSlotStackLimit(e, item);
  const energy = Math.max(0, e?.fuel || 0);
  const pct = clamp(Math.round(energy / Math.max(1, max * fv) * 100), 0, 100);
  const count = energy > 0 ? Math.max(1, Math.ceil(energy / fv - 1e-9)) : 0;
  return { item, max, pct, count, text: `${count} / ${max} 个 · ${pct}%` };
}
function fuelRowHTML(e, label = '燃料') {
  const f = fuelStatusInfo(e);
  return `<div class="insp-row"><span>${label}</span><b>${f.text}</b></div>${progressHTML(f.pct)}`;
}
function fuelButtonsHTML(e, byId = false) {
  const p = localPlayer(); if (!p) return '';
  const fuels = Object.entries(p.inv).filter(([k, v]) => v > 0 && ITEMS[k]?.fuel > 0);
  if (!fuels.length) return `<div class="muted small">背包里没有可燃燃料（煤炭、木材、固体燃料、火箭燃料）。</div>`;
  return `<div class="insp-btns fuel-btns">${fuels.map(([k, v]) => `<button class="btn sm" data-act="${byId ? 'refuel-id' : 'refuel'}" data-item="${k}">加${escapeHTML(ITEMS[k].name)} (${v})</button>`).join('')}</div>`;
}
function fluidHTML(e) {
  if (!BUILDINGS[e.type]?.fluid) return '';
  const fs = Object.entries(e.fluids || {}).filter(([, v]) => v > 0.05);
  if (!fs.length) return `<span class="muted small">无流体</span>`;
  return fs.map(([k, v]) => {
    const col = FLUID_COLORS[k] || '#6aa7d8';
    return `<div class="insp-row"><span><span class="dot" style="background:${col};margin-right:5px"></span>${escapeHTML(ITEMS[k]?.name || k)}</span><b>${v >= 100 ? fmtNum(v) : v.toFixed(1)}</b></div>`;
  }).join('');
}
function progressHTML(val, color = '') {
  return `<div class="progress-line ${color}"><div style="width:${clamp(val, 0, 100)}%"></div></div>`;
}
function signalSelect(field, value, emptyLabel = null) {
  const opts = [];
  if (emptyLabel !== null) opts.push(`<option value="" ${!value ? 'selected' : ''}>${emptyLabel}</option>`);
  for (const it of SIGNAL_ITEMS) opts.push(`<option value="${it.id}" ${value === it.id ? 'selected' : ''}>${escapeHTML(it.name)}</option>`);
  return `<select data-field="${field}">${opts.join('')}</select>`;
}
function opSelect(field, value, list) {
  return `<select data-field="${field}">${list.map(([v, n]) => `<option value="${v}" ${value === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
}
function recipeSelectHTML(e, def) {
  const cats = def.machine.cats;
  const list = Object.values(RECIPES).filter(r => (r.machineCats || [r.cat]).some(c => cats.includes(c) && c !== 'hand') && isRecipeUnlocked(r.id));
  const cur = e.recipe || '';
  return `<div class="insp-field"><span>生产配方</span><select data-field="recipe"><option value="">— 不生产 —</option>${list.map(r => `<option value="${r.id}" ${cur === r.id ? 'selected' : ''}>${escapeHTML(r.name)}（${r.time}秒）</option>`).join('')}</select></div>`;
}
function invEntriesOf(inv) {
  return Object.entries(inv || {}).filter(([, v]) => v > 0)
    .sort((a, b) => (ITEMS[a[0]]?.name || a[0]).localeCompare(ITEMS[b[0]]?.name || b[0], 'zh'));
}
function transferBackpackEntries() {
  const p = localPlayer();
  const counts = {};
  for (const [k, v] of Object.entries(p?.inv || {})) if (v > 0) counts[k] = (counts[k] || 0) + v;
  for (const m of (p?.magazines || [])) if (m.ammo > 0) counts[m.type] = (counts[m.type] || 0) + 1;
  return Object.entries(counts).sort((a, b) => (ITEMS[a[0]]?.name || '').localeCompare(ITEMS[b[0]]?.name || '', 'zh'));
}
function buildingHasStoragePanel(e) {
  const def = BUILDINGS[e?.type];
  if (!def || e.ghost || def.ruin) return false;
  return !!(def.chest || def.vehicle || def.machine || def.lab || def.reactor || def.rocketSilo
    || def.roboport || def.burner || def.inserter?.fuel || def.tombstone || e.type === 'train'
    || (def.turret && !def.turret.laser && !def.turret.flame)
    || def.belt || def.underground || def.splitter);
}
function buildingCanAcceptTransfer(e, item) {
  const def = BUILDINGS[e.type];
  if (!def || e.ghost) return { ok: false, msg: '这个建筑不能存放物品' };
  if (def.tombstone) return { ok: false, msg: '墓碑不能存入物品，只能取出里面的装备' };
  if (def.roboport) {
    return (item === 'logistic-robot' || item === 'construction-robot')
      ? { ok: true, kind: 'robot' }
      : { ok: false, msg: '机器人指令中心只接收物流机器人和建设机器人' };
  }
  if ((ITEMS[item]?.fuel || 0) > 0 && (def.burner || def.inserter?.fuel || e.type === 'train')) {
    if (fuelRoom(e, item) <= 0) {
      const cur = e.fuelItem && e.fuelItem !== item ? `这一格已有${ITEMS[e.fuelItem]?.name || e.fuelItem}` : '1 格已装满';
      return { ok: false, msg: `燃料槽只能放 1 格${ITEMS[item]?.name || item}（最多 ${fuelSlotStackLimit(e, item)} 个），${cur}` };
    }
    return { ok: true, kind: 'fuel' };
  }
  if (def.belt || def.underground || def.splitter) {
    if (def.underground && e.role !== 'entry') return { ok: false, msg: '地下传送带出口不能放物品，请把物品放到入口' };
    return { ok: true, kind: 'item' };
  }
  if (def.chest || def.vehicle) return { ok: true, kind: 'item' };
  if (def.turret) {
    const allowed = [def.turret.ammo, def.turret.ammo2, def.turret.ammo3].filter(Boolean);
    return allowed.includes(item)
      ? { ok: true, kind: 'item' }
      : { ok: false, msg: `${def.name}只接收适配弹药：${allowed.map(k => ITEMS[k]?.name || k).join('、')}` };
  }
  if (e.type === 'lab') {
    return ITEMS[item]?.cat === 'science'
      ? { ok: true, kind: 'item' }
      : { ok: false, msg: '研究中心只接收科技包' };
  }
  if (def.reactor) {
    return item === 'uranium-fuel-cell'
      ? { ok: true, kind: 'item' }
      : { ok: false, msg: '核反应堆只接收铀燃料棒' };
  }
  if (def.rocketSilo && item === 'satellite') return { ok: true, kind: 'item' };
  if (def.machine) {
    if (isAutoFurnaceDef(def)) {
      const r = furnaceRecipeForItem(G.state, def, item);
      if (!r) return { ok: false, msg: '炉子会自动熔炼已解锁的对应原料，不接收这种物品' };
      const ing = r.ingredients.find(g => g.item === item && !ITEMS[g.item]?.fluid);
      if (!ing) return { ok: false, msg: '该物品不是可熔炼原料' };
      const cap = furnaceInputLimit(item);
      if ((e.inv?.[item] || 0) >= cap) return { ok: false, msg: `原料槽已满（1 格最多 ${cap} 个${ITEMS[item]?.name || item}）` };
      return { ok: true, kind: 'item' };
    }
    if (!e.recipe) return { ok: false, msg: '请先在检视面板选择生产配方，再存入原料' };
    const r = RECIPES[e.recipe];
    const ing = r?.ingredients?.find(g => g.item === item && !ITEMS[g.item]?.fluid);
    if (!ing) return { ok: false, msg: '该物品不是当前配方的原料' };
    if ((e.inv?.[item] || 0) >= ing.count * 10) return { ok: false, msg: '这种原料已经存满（上限为本次配方需求的 10 倍）' };
    return { ok: true, kind: 'item' };
  }
  if (e.type === 'train') return { ok: false, msg: '列车只能拖入燃料' };
  return { ok: false, msg: '这个建筑不能存放物品' };
}
// 当前建筑本次最多还能接收多少个该物品：用于判断是否只有一个可放位置，只有一个时不弹数量框
function buildingTransferRemaining(ent, item) {
  const info = buildingCanAcceptTransfer(ent, item);
  if (!info.ok) return { ok: false, msg: info.msg, limit: 0 };
  const p = localPlayer();
  const have = transferBackpackEntries().find(([k]) => k === item)?.[1] || invEntriesOf(p?.inv || {}).find(([k]) => k === item)?.[1] || 0;
  if (have <= 0) return { ok: true, limit: 0 };
  const def = BUILDINGS[ent.type] || {};
  let limit = have;
  if (info.kind === 'fuel') {
    limit = Math.min(have, fuelRoom(ent, item));
  } else if (info.kind === 'robot') {
    const kind = item === 'logistic-robot' ? 'logistic' : 'construction';
    limit = Math.min(have, Math.max(0, 50 - (ent.robotCounts?.[kind] || 0)));
  } else if (def.turret) {
    limit = Math.min(have, Math.max(0, 200 - (ent.inv?.[item] || 0)));
  } else if (ent.type === 'lab') {
    limit = Math.min(have, Math.max(0, 50 - (ent.inv?.[item] || 0)));
  } else if (def.reactor) {
    limit = Math.min(have, Math.max(0, 10 - (ent.inv?.[item] || 0)));
  } else if (def.rocketSilo && item === 'satellite') {
    limit = Math.min(have, Math.max(0, 1 - (ent.inv?.[item] || 0)));
  } else if (def.machine) {
    const r = isAutoFurnaceDef(def) ? furnaceRecipeForItem(G.state, def, item) : (ent.recipe ? RECIPES[ent.recipe] : null);
    const ing = r?.ingredients?.find(g => g.item === item && !ITEMS[g.item]?.fluid);
    if (ing) {
      const cap = isAutoFurnaceDef(def) ? furnaceInputLimit(item) : ing.count * 10;
      limit = Math.min(have, Math.max(0, cap - (ent.inv?.[item] || 0)));
    }
  }
  return { ok: true, limit };
}
function buildingStoragePaneHTML(e, { dropZone = false, dragFrom = '' } = {}) {
  const def = BUILDINGS[e.type] || {};
  const dragAttr = dragFrom ? ` data-drag-from="${dragFrom}"` : '';
  const dragTip = dragFrom ? (dragFrom === 'ent' ? ' · 拖回右侧背包取出' : ' · 拖到左侧建筑存入') : '';
  const zoneAttr = dropZone ? ' data-drop-zone="building"' : '';
  const chipsOut = entries => entries.length
    ? `<div class="transfer-grid">${entries.map(([k, v]) => `<div class="transfer-item"${dragAttr} data-item="${escapeHTML(k)}" title="${escapeHTML(ITEMS[k]?.name || k)} ×${v}${dragTip}">${itemIconHTML(k, 24)}<span class="ti-name">${escapeHTML(ITEMS[k]?.name || k)}</span><b class="ti-count">×${v}</b><button class="btn xs" data-act="withdraw-item" data-item="${escapeHTML(k)}" title="选择取出数量">取出</button></div>`).join('')}</div>`
    : '';
  const chipsPlain = entries => entries.length
    ? `<div class="inv-chips">${entries.map(([k, v]) => `<span class="inv-chip">${itemIconHTML(k, 22)}<span>${escapeHTML(ITEMS[k]?.name || k)}</span><b>×${v}</b></span>`).join('')}</div>`
    : '';
  let slotHTML = '';
  if (def.roboport) {
    const rc = e.robotCounts || { logistic: 0, construction: 0 };
    slotHTML = `<div class="storage-slot-title">已装入机器人</div><div class="inv-chips"><span class="inv-chip">${itemIconHTML('logistic-robot', 22)}<span>物流机器人</span><b>×${rc.logistic || 0}</b></span><span class="inv-chip">${itemIconHTML('construction-robot', 22)}<span>建设机器人</span><b>×${rc.construction || 0}</b></span></div><div class="muted small">在右下背包里把物流机器人或建设机器人存入这里即可装入。</div>`;
  } else if (def.machine && !def.rocketSilo) {
    const inE = invEntriesOf(e.inv), outE = invEntriesOf(e.out);
    if (inE.length) slotHTML += `<div class="storage-slot-title">输入原料（${isAutoFurnaceDef(def) ? '1 格原料槽，自动熔炼' : '随配方消耗'}）</div>${chipsPlain(inE)}`;
    if (outE.length) slotHTML += `<div class="storage-slot-title">输出成品（${isAutoFurnaceDef(def) ? '1 格产物槽，' : ''}可取出）</div>${chipsOut(outE)}`;
    if (!inE.length && !outE.length) slotHTML += '<div class="muted small">暂无物品</div>';
    if (def.burner) {
      const fs = fuelStatusInfo(e);
      slotHTML += `<div class="insp-row"><span>燃料槽</span><b data-fuel-pct>${fs.text}</b></div><div class="progress-line"><div data-fuel-bar style="width:${fs.pct}%"></div></div>`;
    }
  } else if (def.reactor) {
    const inE = invEntriesOf(e.inv), outE = invEntriesOf(e.out);
    if (inE.length) slotHTML += `<div class="storage-slot-title">燃料槽（可取出）</div>${chipsOut(inE)}`;
    if (outE.length) slotHTML += `<div class="storage-slot-title">乏燃料（可取出）</div>${chipsOut(outE)}`;
    if (!inE.length && !outE.length) slotHTML += '<div class="muted small">在右下背包里把铀燃料棒存入这里。</div>';
  } else if (def.tombstone) {
    const invE = invEntriesOf(e.inv);
    slotHTML = invE.length ? chipsOut(invE) : '<div class="muted small">墓碑已经空了。</div>';
  } else if (def.belt || def.underground || def.splitter) {
    const grouped = {};
    for (const it of (e.items || [])) grouped[it.it] = (grouped[it.it] || 0) + (it.n || 1);
    const invE = invEntriesOf(grouped);
    slotHTML = invE.length
      ? `<div class="storage-slot-title">传送带上的物品（可取出）</div>${chipsOut(invE)}`
      : `<div class="muted small">${def.underground && e.role !== 'entry' ? '地下传送带出口不能放物品，请打开入口放置。' : '传送带上没有物品，在右下背包里把物品存入即可放上传送带。'}</div>`;
  } else if (def.chest || def.vehicle || e.type === 'lab' || def.turret || def.rocketSilo) {
    const invE = invEntriesOf(e.inv);
    const emptyText = def.chest ? '暂无物品'
      : def.vehicle ? '载具物品栏是空的，在右下背包里把弹匣、弹药、燃料或设备存入这里。'
      : e.type === 'lab' ? '研究中心里还没有科技包，在右下背包里把科技包存入这里。'
      : def.turret ? '没有备用弹匣，在右下背包里把适配弹药存入这里。'
      : '发射井里还没有卫星，在右下背包里把卫星存入这里。';
    slotHTML = invE.length ? `<div class="storage-slot-title">内部物品（可取出）</div>${chipsOut(invE)}` : `<div class="muted small">${emptyText}</div>`;
  } else if (def.burner || def.inserter?.fuel || e.type === 'train') {
    const fs = fuelStatusInfo(e);
    slotHTML = `<div class="insp-row"><span>燃料槽</span><b data-fuel-pct>${fs.text}</b></div><div class="progress-line"><div data-fuel-bar style="width:${fs.pct}%"></div></div>${def.boiler ? '<div class="muted small">暂无物品</div>' : '<div class="muted small">在右下背包里把煤炭、木材等可燃物存入这里（1 格，煤炭最多 50 个）。</div>'}`;
  } else {
    slotHTML = '<div class="muted small">这个建筑没有可存取的物品。</div>';
  }
  return `<div class="storage-pane building-pane"${zoneAttr}>
    <div class="storage-pane-title">${def.tombstone ? '物品' : '存储'}</div>
    ${slotHTML}
  </div>`;
}
function modalTransferEntity() {
  if (G.modal !== 'inventory' || !G.invTransferTarget) return null;
  const ent = G.state?.entities?.[G.invTransferTarget];
  return ent && !ent.ghost && buildingHasStoragePanel(ent) ? ent : null;
}
function activeTransferEntity() {
  const m = modalTransferEntity();
  if (m) return m;
  const ent = G.inspectorId ? G.state?.entities?.[G.inspectorId] : null;
  return ent && !ent.ghost && buildingHasStoragePanel(ent) ? ent : null;
}
function storageTransferHTML(e, hint = '') {
  return `<div class="insp-section storage-transfer">
    <div class="storage-transfer-grid inv-transfer-grid">
      ${buildingStoragePaneHTML(e, { dropZone: true, dragFrom: 'ent' })}
      ${transferBackpackPaneHTML(e, 'inspectorInvSearchInput')}
    </div>
    ${hint ? `<div class="muted small">${hint}</div>` : ''}
  </div>`;
}
function transferBackpackPaneHTML(e, inputId = 'invSearchInput') {
  const def = BUILDINGS[e.type] || {};
  const f = invFilterValue();
  const search = (G.invSearch || '').trim().toLowerCase();
  const allEntries = transferBackpackEntries();
  const entries = allEntries.filter(([k]) => {
    const it = ITEMS[k] || {};
    if (f !== 'all' && it.cat !== f) return false;
    if (search && !(it.name || k).toLowerCase().includes(search) && !k.toLowerCase().includes(search)) return false;
    return true;
  });
  const canDeposit = !def.tombstone;
  const grid = entries.length
    ? `<div class="transfer-grid">${entries.map(([k, v]) => `<div class="transfer-item" data-drag-from="inv" data-item="${escapeHTML(k)}" title="${escapeHTML(ITEMS[k]?.name || k)} ×${v}${canDeposit ? ' · 点击「存入」选择数量，或拖到左侧建筑一次存入整组' : ''}">${itemIconHTML(k, 24)}<span class="ti-name">${escapeHTML(ITEMS[k]?.name || k)}</span><b class="ti-count">×${v}</b>${canDeposit ? `<button class="btn xs accent" data-transfer-deposit="${escapeHTML(k)}" title="选择存入数量">存入</button>` : ''}</div>`).join('')}</div>`
    : `<div class="empty-note">${allEntries.length ? `没有匹配${search ? `「${escapeHTML(G.invSearch.trim())}」` : '当前分类'}的物品` : '背包是空的。'}</div>`;
  return `<div class="storage-pane backpack-pane" data-drop-zone="backpack">
    <div class="storage-pane-title">背包${def.tombstone ? '' : ' <span>搜索后点击「存入」或拖到左侧</span>'}</div>
    <div class="inv-toolbar">
      <input id="${inputId}" class="field-input sm-input" type="search" placeholder="搜索背包物品：名称或 ID…" value="${escapeHTML(G.invSearch || '')}">
      ${G.invSearch ? '<button class="btn sm inv-clear-btn" data-inv-clear-search>清空</button>' : ''}
          </div>
    <div class="modal-tabs inv-filter-tabs">${INV_FILTERS.map(([k, n]) => `<button class="modal-tab ${f === k ? 'active' : ''}" data-inv-filter="${k}">${n}</button>`).join('')}</div>
    ${grid}
  </div>`;
}
function equipmentGridHTML(holder, cat, holderId = '') {
  const p = localPlayer();
  const dims = holderId ? (VEHICLE_GRID[cat] || null) : (ARMOR_GRID[p?.armor] || null);
  const grid = holder?.equipGrid;
  const st = equipmentStats(grid, 1);
  const head = `<div class="insp-section-title">装备网格 ${dims ? `${dims.w}×${dims.h}` : ''}</div>`;
  let board = '';
  if (!dims) {
    board = holderId ? '<div class="muted small">这辆载具没有装备网格。</div>' : '<div class="muted small">当前护甲没有装备网格。穿戴模块化护甲（5×5）、动力装甲（7×7）或动力装甲 MK2（10×10）后可在网格中安装装备。</div>';
  } else {
    const W36 = dims.w * 34, H36 = dims.h * 34;
    const items = (grid?.items || []).map(it => {
      const ed = EQUIPMENT[it.item] || {};
      const px = it.x / dims.w * 100, py = it.y / dims.h * 100, pw = it.w / dims.w * 100, ph = it.h / dims.h * 100;
      return `<button class="equip-slot" data-unequip-equipment="${it.uid}" data-equip-holder="${holderId}" title="${escapeHTML(ITEMS[it.item]?.name || it.item)} · 点击卸下" style="position:absolute;left:${px}%;top:${py}%;width:${pw}%;height:${ph}%;padding:1px;overflow:hidden;border:1px solid rgba(120,200,255,.55);border-radius:4px;background:rgba(34,60,86,.9);color:#dff1ff;font-size:9px;display:flex;flex-direction:column;align-items:center;justify-content:center">${itemIconHTML(it.item, 18)}<span style="max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHTML(ITEMS[it.item]?.name || it.item)}</span></button>`;
    }).join('');
    board = `<div style="position:relative;width:${W36}px;height:${H36}px;max-width:100%;background-color:#101b28;background-image:linear-gradient(rgba(120,170,220,.22) 1px,transparent 1px),linear-gradient(90deg,rgba(120,170,220,.22) 1px,transparent 1px);background-size:${34}px ${34}px;border:1px solid rgba(120,170,220,.35);border-radius:5px;margin:4px 0">${items}</div>
      <div class="muted small" style="margin-bottom:4px">发电 ${Math.round(st.power / 1000)} kW · 储电 ${(grid?.energy / 1e6 || 0).toFixed(2)} / ${(st.capacity / 1e6).toFixed(2)} MJ · 护盾 ${Math.round(grid?.shield || 0)} / ${st.maxShield}${st.movementBonus ? ` · 移速 +${Math.round(st.movementBonus * 100)}%` : ''}${st.robotLimit ? ` · 个人机器人 ${st.robotLimit} 台 / 半径 ${st.robotRadius}` : ''}${st.nightVision ? ' · 夜视已安装' : ''}${st.beltImmunity ? ' · 防传送带' : ''}${st.lasers.length ? ` · 个人激光 ×${st.lasers.length}` : ''}${st.discharges.length ? ' · 放电防御已安装' : ''}</div>`;
    const inv = p?.inv || {};
    const installable = Object.entries(EQUIPMENT).filter(([id, d]) => d.cats.includes(cat) && (inv[id] || 0) > 0);
    if (installable.length) {
      board += `<div class="cond-row" style="grid-template-columns:1fr auto"><select id="equipInstallSelect">${installable.map(([id, d]) => `<option value="${id}">${escapeHTML(ITEMS[id]?.name || id)}（${d.w}×${d.h}，背包 ${inv[id]}）</option>`).join('')}</select><button class="btn sm accent" data-install-equipment="${holderId}" data-equip-cat="${cat}">安装装备</button></div>`;
    } else {
      board += '<div class="muted small">背包里没有可安装到这种网格的装备。</div>';
    }
  }
  return `${head}${board}`;
}

function modulesHTML(e, def) {
  if (!def.moduleSlots) return '';
  const mods = Array.isArray(e.modules) ? e.modules : [];
  const p = localPlayer();
  const options = Object.entries(MODULES).filter(([id]) => (p?.inv?.[id] || 0) > 0 && !(def.beacon && MODULES[id].productivity > 0)).map(([id, m]) => `<option value="${id}">${escapeHTML(m.name)}（${escapeHTML(m.label)}）×${p.inv[id]}</option>`).join('');
  const listed = mods.map((mid, i) => { const m = MODULES[mid]; return `<div class="inv-chip">${itemIconHTML(mid, 20)}<span title="${escapeHTML(m?.label || '')}">${escapeHTML(m?.name || mid)}</span><button class="icon-btn" style="width:20px;height:20px;font-size:12px" data-act="remove-module" data-index="${i}" title="拆下模块">×</button></div>`; }).join('');
  return `<div class="insp-section"><div class="insp-section-title">模块插槽 ${mods.length} / ${def.moduleSlots}</div>
    <div class="inv-chips">${listed || '<span class="muted small">没有安装模块。速度/产能/节能模块会影响生产速度、产出与耗电。</span>'}</div>
    ${options ? `<div class="cond-row" style="grid-template-columns:1fr auto"><select id="moduleSelect">${options}</select><button class="btn sm accent" data-act="install-module">安装模块</button></div>` : '<div class="muted small">背包里没有可安装的模块。</div>'}</div>`;
}
function buildingOverviewStatus(e, def, st) {
  if (!def || def.tombstone) return '';
  const dot = cls => `<span class="status-dot ${cls}"></span>`;
  // 储物类建筑没有“待机/运行”概念，只显示类型标签
  if (def.chest) {
    const roles = {
      'storage-chest': '物流储存箱', 'provider-chest': '被动供货箱', 'active-provider-chest': '主动供货箱',
      'buffer-chest': '物流缓冲箱', 'requester-chest': '物流需求箱', 'cargo-landing-pad': '货运着陆平台',
      'warehouse': '大型仓库',
    };
    return `<span class="insp-role-tag">${escapeHTML(roles[e.type] || '储物箱')}</span>`;
  }
  // 传送带没有启停状态
  if (def.belt || def.underground || def.splitter) return '';
  if (def.vehicle) {
    const inThis = G.playerId && st.players?.[G.playerId]?.vehicleId === e.id;
    return inThis ? `${dot('on')}驾驶中` : `${dot('')}已停放`;
  }
  if (def.lab) return e.working ? `${dot('on')}研究中` : `${dot('')}待机`;
  if (def.roboport) {
    if (e.working) return `${dot('on')}网络运行中`;
    if (def.electric && (e.sat ?? 1) <= 0.05) return `${dot('warn')}未通电`;
    return `${dot('')}待机`;
  }
  if (def.turret) {
    const t = def.turret;
    if (t.laser) return (e.sat ?? 0) > 0.05 ? `${dot('on')}警戒中` : `${dot('warn')}未通电`;
    if (t.flame) {
      const hasFluid = Object.values(e.fluids || {}).some(v => (v || 0) > 0.05);
      return hasFluid ? `${dot('on')}警戒中` : `${dot('warn')}缺少燃料`;
    }
    const reserve = (e.inv?.['firearm-magazine'] || 0) + (e.inv?.['piercing-rounds-magazine'] || 0)
      + (e.inv?.['uranium-rounds-magazine'] || 0) + (e.inv?.['artillery-shell'] || 0);
    return (e.loadedMag && e.loadedMag.ammo > 0) || reserve > 0 ? `${dot('on')}警戒中` : `${dot('warn')}缺少弹药`;
  }
  if (def.machine) {
    if (e.working) return `${dot('on')}运行中`;
    if (isAutoFurnaceDef(def)) {
      if (def.burner && (e.fuel || 0) <= 0.01) return `${dot('warn')}缺少燃料`;
      if (def.electric && (e.sat ?? 1) <= 0.05) return `${dot('warn')}未通电`;
      if (!e.recipe) return '等待原料';
      return `${dot('')}待机`;
    }
    if (!e.recipe) return '未选择配方';
    if (def.burner && (e.fuel || 0) <= 0.01) return `${dot('warn')}缺少燃料`;
    if (def.electric && (e.sat ?? 1) <= 0.05) return `${dot('warn')}未通电`;
    return `${dot('')}待机`;
  }
  if (def.boiler) {
    if (e.working) return `${dot('on')}加热中`;
    if ((e.fuel || 0) <= 0.01) return `${dot('warn')}缺少燃料`;
    return `${dot('')}待机`;
  }
  if (def.miner) {
    if (e.working) return `${dot('on')}采集中`;
    if (def.burner && (e.fuel || 0) <= 0.01) return `${dot('warn')}缺少燃料`;
    if (def.electric && (e.sat ?? 1) <= 0.05) return `${dot('warn')}未通电`;
    return `${dot('')}待机`;
  }
  if (def.pumpjack) {
    if (e.working) return `${dot('on')}${e.type === 'offshore-pump' ? '抽水中' : '抽取中'}`;
    if (def.electric && (e.sat ?? 1) <= 0.05) return `${dot('warn')}未通电`;
    return `${dot('')}待机`;
  }
  if (def.inserter) {
    if (e.working) return `${dot('on')}搬运中`;
    if (def.inserter.fuel && (e.fuel || 0) <= 0.01) return `${dot('warn')}缺少燃料`;
    return `${dot('')}待机`;
  }
  if (def.reactor) {
    const fuel = e.inv?.['uranium-fuel-cell'] || 0;
    return (e.burnLeft || 0) > 0 ? `${dot('on')}燃烧中` : (fuel > 0 ? `${dot('')}待点火` : `${dot('warn')}缺少铀燃料棒`);
  }
  if (def.heatExchanger) return e.working ? `${dot('on')}正在换热` : `${dot('')}待机`;
  if (def.steamEngine) return (e.produced || 0) > 0 ? `${dot('on')}发电中` : `${dot('')}当前无出力`;
  if (def.solar) return (e.produced || 0) > 0 ? `${dot('on')}发电中` : `${dot('')}当前无出力`;
  if (def.accumulator) return e.charge > 1 ? `${dot('on')}充电中` : (e.charge < -1 ? `${dot('on')}放电中` : `${dot('')}待机`);
  if (def.repairStation) return (e.packLeft || 0) > 0 ? `${dot('on')}维修强化中` : `${dot('')}待命`;
  if (e.type === 'radar') return (e.sat ?? 0) > 0.05 ? `${dot('on')}勘探扫描中` : `${dot('warn')}未通电`;
  if (def.powerSwitch) return e.enabled !== false ? `${dot('on')}闭合（通电）` : `${dot('warn')}断开（断电）`;
  if (def.gate) return e.open ? `${dot('on')}已打开` : (e.enabled !== false ? `${dot('')}关闭` : `${dot('warn')}已锁定关闭`);
  if (def.lamp) return e.lit ? `${dot('on')}点亮` : `${dot('')}熄灭`;
  if (def.railSignal) {
    const red = e.railSignalState === 'red' || !e.working;
    return red ? `${dot('warn')}红灯（前方有列车）` : `${dot('on')}绿灯（区间空闲）`;
  }
  return '';
}
function renderInspector() {
  const st = G.state, e = st?.entities?.[G.inspectorId];
  if (!e) { closeInspector(); return; }
  const def = BUILDINGS[e.type]; if (!def) { closeInspector(); return; }
  const p = localPlayer();
  const isGhost = !!e.ghost;
  const storagePanel = buildingHasStoragePanel(e);
  $('inspector').classList.toggle('storage-ui', storagePanel);
  $('inspector').classList.toggle('storage-furnace', ['stone-furnace', 'steel-furnace', 'electric-furnace'].includes(e.type));
  $('inspector').classList.toggle('storage-boiler', !!def.boiler);
  $('inspector').classList.toggle('storage-tombstone', !!def.tombstone);
  $('inspector').classList.toggle('storage-vehicle', !!def.vehicle);
  $('rightDock')?.classList.toggle('storage-wide', storagePanel);
  document.body.classList.toggle('storage-panel-open', storagePanel);
  $('inspectorTitle').textContent = isGhost ? `蓝图：${ITEMS[def.item]?.name || def.name}` : def.name;
  let html = '';
  // 顶部概览
  const icon = def.tombstone
    ? '<div style="width:44px;height:44px;border-radius:9px;background:#1a2633;display:grid;place-items:center;border:1px solid rgba(190,205,220,.28)"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#b9c6d3" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20V9a6 6 0 0 1 12 0v11z"/><path d="M12 8v7M9 11h6"/><path d="M4 20h16"/></svg></div>'
    : def.item ? itemIconHTML(def.item, 44) : '<div style="width:44px;height:44px;border-radius:9px;background:linear-gradient(145deg,#625d50,#2e2a24);display:grid;place-items:center;font-size:22px;border:1px solid rgba(160,145,110,.35)">⌂</div>';
  if (def.tombstone) {
    const hasTombItems = Object.values(e.inv || {}).some(v => v > 0);
    html += `<div class="insp-overview tomb-overview" style="display:flex;gap:10px;align-items:center">${icon}<div style="font-size:12px;color:var(--muted)">坐标 (${e.x}, ${e.y})</div><div class="insp-btns tomb-actions" style="margin:0 0 0 auto">${hasTombItems ? '<button class="btn sm primary" data-act="withdraw-all">一键全部取出</button>' : ''}<button class="btn sm danger-ghost" data-act="remove-here" title="销毁剩余物品">拆除墓碑</button></div></div>`;
  } else {
    const stateLine = isGhost ? '等待建设机器人' : buildingOverviewStatus(e, def, st);
    const powerLine = def.electric && !isGhost ? `${(e.sat ?? 1) > 0.05 ? '<span class="status-dot on"></span>' : '<span class="status-dot warn"></span>'}电力 ${Math.round((e.sat ?? 0) * 100)}%` : '';
    const metaLine = `${powerLine}${powerLine ? ' · ' : ''}坐标 (${e.x}, ${e.y}) · 耐久 ${Math.ceil(e.hp)}/${e.maxHp}`;
    if (stateLine) {
      html += `<div class="insp-overview" style="display:flex;gap:10px;align-items:center">${icon}<div style="flex:1;min-width:0"><div style="font-size:12.5px;color:#dce9f4">${stateLine}</div><div style="font-size:11.5px;color:var(--muted);margin-top:3px">${metaLine}</div></div></div>`;
    } else {
      html += `<div class="insp-overview insp-overview-simple" style="display:flex;gap:10px;align-items:center">${icon}<div style="flex:1;min-width:0"><div style="font-size:11.5px;color:var(--muted)">${metaLine}</div></div></div>`;
    }
  }
    if (isGhost) {
    html += `<div class="insp-section"><div class="muted small">这一格是蓝图幽灵。附近有通电的机器人指令中心，且物流供货箱/储存箱里有「${escapeHTML(ITEMS[def.item]?.name || def.name)}」时，建设机器人会自动飞来建造。</div><div class="insp-btns"><button class="btn sm primary" data-act="build-ghost">直接建造（消耗背包 1 个）</button><button class="btn sm danger-ghost" data-act="remove-here">移除蓝图</button></div></div>`;
    $('inspectorBody').innerHTML = html; hydrateIcons($('inspectorBody')); return;
  }
  // 墓碑：展示死亡掉落装备，可拖回背包或手动拆除销毁
  if (def.tombstone) {
    html += storageTransferHTML(e);
    $('inspectorBody').innerHTML = html; hydrateIcons($('inspectorBody')); return;
  }
  // 遗址：展示里面存放的物资，可拆除回收
  if (def.ruin) {
    const entries = Object.entries(e.inv || {}).filter(([, v]) => v > 0);
    html += `<div class="insp-section"><div class="insp-row"><span>类型</span><b>可拆除遗址</b></div><div class="muted small">${escapeHTML(def.ruin.desc)}</div>`;
    html += `<div class="insp-section-title">遗址内残存物资</div>${entries.length ? `<div class="inv-chips">${entries.map(([k, v]) => `<span class="inv-chip">${itemIconHTML(k, 22)}<span>${escapeHTML(ITEMS[k]?.name || k)}</span><b>×${v}</b></span>`).join('')}</div>` : '<span class="muted small">里面已经空了。</span>'}</div>`;
    html += `<div class="insp-btns"><button class="btn sm primary" data-act="remove-here">拆除并回收全部物资</button></div>`;
    $('inspectorBody').innerHTML = html; hydrateIcons($('inspectorBody')); return;
  }
  // 机器类
  if (def.machine) {
    const autoFurnace = isAutoFurnaceDef(def);
    html += `<div class="insp-section insp-machine">${autoFurnace ? '' : recipeSelectHTML(e, def)}`;
    if (e.recipe && (!autoFurnace || (e.progress || 0) > 0)) {
      const r = RECIPES[e.recipe];
      const pct = Math.min(100, (e.progress || 0) / r.time * 100);
      html += `<div class="insp-row"><span>进度</span><b>${pct.toFixed(0)}% · 速度 ×${(def.machine.speed * (def.electric ? (e.sat ?? 1) : 1)).toFixed(2)}</b></div>${progressHTML(pct, def.electric ? 'blue' : '')}`;
    } else if (autoFurnace) html += `<div class="muted small">自动熔炼：直接送入原料，炉子会按投入自动产出对应成品，混放不同原料也能分别处理。原料槽与产物槽各 1 格，按物品堆叠上限封顶（如铁矿石 50、铁板 100），燃料槽 1 格最多 50 个煤炭。</div>`;
    else html += `<div class="muted small">选择一个配方后，机械臂才能往机器里送入对应原料。</div>`;
    if (def.burner) html += fuelRowHTML(e) + fuelButtonsHTML(e);
    if (def.fluid) html += fluidHTML(e);
    if (e.rocketSilo) html += `<div class="insp-row"><span>火箭部件</span><b>${e.parts || 0} / 100</b></div>${progressHTML((e.parts || 0) / 100 * 100)}<div class="insp-row"><span>发射井内卫星</span><b>${(e.inv?.satellite || 0) > 0 ? '已装入（发射后送 1000 个太空科技包）' : '未装入'}</b></div><div class="muted small">制造满 100 个火箭部件后自动发射，完成通关；发射前把卫星放进发射井（可从下方存入或让机械臂送入）。</div>`;
    html += `</div>${storageTransferHTML(e)}${modulesHTML(e, def)}${circuitPresetHTML(e, def)}`;
  }
  // 机械臂
  else if (def.inserter) {
    const ins = def.inserter;
    html += `<div class="insp-section"><div class="insp-row"><span>搬运周期</span><b>${ins.cycle} 秒 · 每趟 ${ins.stack} 个</b></div><div class="insp-row"><span>抓取距离</span><b>身后 ${ins.reach} 格 → 身前 ${ins.reach} 格</b></div><div class="insp-row"><span>手上物品</span><b>${e.held ? `${escapeHTML(ITEMS[e.held.it]?.name || e.held.it)} ×${e.held.n}` : '空'}</b></div>`;
    if (ins.fuel) html += fuelRowHTML(e) + fuelButtonsHTML(e);
    html += `</div>`;
    if (ins.fuel) html += storageTransferHTML(e, '在右下背包里搜索煤炭、木材等燃料并存入燃烧机械臂即可补充燃料。');
    html += `<div class="insp-section"><div class="insp-section-title">电路条件（接入红/绿线后生效）</div>
      <div class="cond-row">${signalSelect('condSignal', e.condSignal || '', '无条件')}${opSelect('condOp', e.condOp || '>', [['>', '>'], ['<', '<'], ['==', '='], ['>=', '≥']])}<input type="number" data-field="condValue" value="${e.condValue ?? 0}" style="width:58px"></div>
      <div class="muted small">例如：信号「铁板」> 10 时才允许搬运。接入任意颜色的信号线后有效。</div>
      ${stateSignalsHTML(e)}</div>${circuitPresetHTML(e, def)}`;
  }
  // 箱子和物流需求
  else if (def.chest) {
    const used = chestSlotsUsed(e.inv), slots = def.chest.slots ?? 48;
    html += `<div class="insp-section"><div class="insp-row"><span>容量</span><b>${used} / ${slots} 栏</b></div>${progressHTML(used / slots * 100, 'blue')}</div>`;
    if (['requester', 'buffer'].includes(def.logistic)) {
      const reqs = Object.entries(e.requests || {}).filter(([, v]) => v > 0);
      html += `<div class="insp-section"><div class="insp-section-title">机器人送货需求</div>${reqs.length ? reqs.map(([k, v]) => `<div class="inv-chip">${itemIconHTML(k, 22)}<span>${escapeHTML(ITEMS[k]?.name || k)}</span><b>×${v}</b><button class="icon-btn" style="width:20px;height:20px;font-size:12px" data-act="del-request" data-item="${k}">×</button></div>`).join('') : '<span class="muted small">还没有设置需求物品。</span>'}
        <div class="cond-row" style="grid-template-columns:1fr 64px auto"><select id="reqItemSelect">${Object.values(ITEMS).filter(i => i.stack > 0).map(i => `<option value="${i.id}">${escapeHTML(i.name)}</option>`).join('')}</select><input id="reqCountInput" type="number" min="1" max="500" value="50"><button class="btn sm accent" data-act="add-request">设置</button></div>
        <div class="muted small">同物流网络（20 格内通电机器人指令中心）的供货箱/储存箱有货时，物流机器人会送来。</div></div>`;
    }
    html += storageTransferHTML(e);
  }
  // 传送带/地下带/分流器
  else if (def.belt || def.underground || def.splitter) {
    const laneUp = (e.items || []).filter(it => it.l !== 1).length;
    const laneDown = (e.items || []).length - laneUp;
    let splitterHTML = "";
    if (def.splitter) {
      const mask = (Number.isInteger(e.splitterOutputs) && e.splitterOutputs >= 1 && e.splitterOutputs <= 7) ? e.splitterOutputs : 5;
      const relNames = ['前方', '左侧', '右侧'];
      const enRels = [0, 1, 2].filter(i => mask & (1 << i));
      const filter = e.splitterFilter && ITEMS[e.splitterFilter] && !ITEMS[e.splitterFilter].fluid ? e.splitterFilter : '';
      const filterOut = enRels.includes(Number(e.splitterFilterOut)) ? Number(e.splitterFilterOut) : enRels[0];
      const priority = enRels.includes(Number(e.splitterPriority)) ? Number(e.splitterPriority) : -1;
      const filterOpts = Object.values(ITEMS).filter(i => !i.fluid && i.stack > 0 && i.cat !== 'building')
        .sort((a, b) => a.name.localeCompare(b.name, 'zh')).map(i => `<option value="${escapeHTML(i.id)}" ${filter === i.id ? 'selected' : ''}>${escapeHTML(i.name)}</option>`).join('');
      splitterHTML = `<div class="insp-section"><div class="insp-section-title">分流设置</div>
        <div class="muted small">输出方向（相对分流器朝向，可多选，至少保留一个）</div>
        <div class="insp-btn-row">${relNames.map((n, i) => `<button class="btn sm ${(mask & (1 << i)) ? 'primary' : ''}" data-act="splitter-output" data-out="${i}">${n}</button>`).join('')}</div>
        <div class="cond-row" style="grid-template-columns:96px 1fr"><span class="muted small">优先出口</span><select data-field="splitterPriority"><option value="-1" ${priority === -1 ? 'selected' : ''}>无优先（轮流分配）</option>${relNames.map((n, i) => `<option value="${i}" ${priority === i ? 'selected' : ''} ${(mask & (1 << i)) ? '' : 'disabled'}>${n}</option>`).join('')}</select></div>
        <div class="cond-row" style="grid-template-columns:96px 1fr"><span class="muted small">过滤物品</span><select data-field="splitterFilter"><option value="" ${filter ? '' : 'selected'}>不过滤（全部物品）</option>${filterOpts}</select></div>
        <div class="cond-row" style="grid-template-columns:96px 1fr"><span class="muted small">过滤物品去向</span><select data-field="splitterFilterOut" ${filter ? '' : 'disabled'}>${enRels.map(i => `<option value="${i}" ${filterOut === i ? 'selected' : ''}>${relNames[i]}</option>`).join('')}</select></div>
        <div class="muted small">设置过滤后，被选中的物品只从「过滤物品去向」输出，其他物品从其余出口轮流分配；优先出口会先尝试，满了再尝试其他出口。</div>
      </div>`;
    } else {
      splitterHTML = `<div class="muted small">上下两条独立轨道，每轨每格最多 4 件。</div>`;
    }
    html += `<div class="insp-section"><div class="insp-row"><span>速度</span><b>1.875 格/秒</b></div><div class="insp-row"><span>物品</span><b>${e.items?.length || 0} 件</b></div><div class="insp-row"><span>轨道</span><b>上轨 ${laneUp} 件 · 下轨 ${laneDown} 件</b></div>${def.underground ? `<div class="insp-row"><span>地下连接</span><b>${e.pairId ? (e.role === 'entry' ? '入口 → 已配对出口' : '出口 ← 已配对入口') : '尚未配对（同方向再放一个，距离 1–4 格）'}</b></div>` : ''}${splitterHTML}<div class="inv-chips">${(e.items || []).map(it => `<span class="inv-chip">${itemIconHTML(it.it, 22)}<b>×${it.n}</b></span>`).join('') || '<span class="muted small">传送带上没有物品</span>'}</div></div>`;
    html += storageTransferHTML(e, '在右下背包里搜索物品并存入即可放上传送带；传送带上的物品可点「取出」或拖回背包。');
  }
  // 采矿机与抽油机
  else if (def.miner) {
    const ore = oreAtTile(e.x, e.y);
    const names = { 1: '铁矿', 2: '铜矿', 3: '煤炭', 4: '石料', 5: '铀矿' };
    html += `<div class="insp-section"><div class="insp-row"><span>下方矿藏</span><b>${names[ore.ore] || '无'} · 剩余 ${ore.amt}</b></div><div class="insp-row"><span>采矿速度</span><b>${def.miner.speed} 个/秒</b></div>${progressHTML((e.progress || 0) * 100)}`;
    if (def.burner) html += fuelRowHTML(e) + fuelButtonsHTML(e);
    html += `<div class="muted small">采矿机会把挖到的矿物直接输出到黄箭头朝向的整条正面外沿：2×2 建筑（热能采矿机）正面上下 2 格都有效，3×3 建筑（电动采矿机）正面 3 格都有效，不要求必须对准其中某一格。外沿任意一格放传送带、箱子、炉子等能接收矿物的容器，矿石就会优先送进去；前方没有容器时才会掉在地面（每格最多叠 1 组，如铁矿石 50 个）。悬停、选中或放置预览时黄色虚框会标出整条可接料外沿。外沿有容器但都装满/不匹配，或地面堆叠全满时采矿机停工。采矿机没有内部矿物缓冲，不能用机械臂或手从采矿机里取矿。</div></div>`;
    if (def.burner) html += storageTransferHTML(e, '在右下背包里搜索煤炭、木材等燃料并存入采矿机即可补充燃料。');
    html += circuitPresetHTML(e, def);
  } else if (def.pumpjack) {
    const ore = oreAtTile(e.x, e.y);
    html += `<div class="insp-section"><div class="insp-row"><span>${e.type === 'offshore-pump' ? '湖水' : '油田'}</span><b>${e.type === 'offshore-pump' ? '紧邻湖水' : (ore.ore === 6 ? '原油油田' : '不在油田上')}</b></div>${def.electric ? `<div class="insp-row"><span>电力</span><b>${Math.round((e.sat ?? 0) * 100)}%</b></div>` : ''}<div class="insp-row"><span>产速</span><b>${e.type === 'offshore-pump' ? '1200 水/秒' : '1 原油/秒'}</b></div><div class="insp-section-title">管线存储</div>${fluidHTML(e)}<div class="muted small">把管道接到相邻的抽水机/抽油机、锅炉、炼油厂或化工厂，组成连通的流体网络。</div></div>`;
  }
  // 核反应堆与换热器
  else if (def.reactor) {
    const inv = localPlayer()?.inv || {};
    const fuel = e.inv?.['uranium-fuel-cell'] || 0;
    const spent = e.out?.['depleted-uranium-fuel-cell'] || 0;
    const burnPct = clamp((e.burnLeft || 0) / (def.reactor.fuelBurn || 200) * 100, 0, 100);
    const remainText = e.burnLeft > 0 ? `燃烧中 · 余 ${Math.ceil(e.burnLeft)} 秒` : (fuel > 0 ? '待点火' : '缺少铀燃料棒');
    html += `<div class="insp-section"><div class="insp-row"><span>燃料进度</span><b>${remainText}</b></div>${progressHTML(burnPct, 'blue')}<div class="insp-row"><span>输出热功率</span><b>${e.working ? `${e.powerMW || 40} 兆瓦（相邻运行反应堆 ${e.neighborCount || 0} 座）` : '0 兆瓦'}</b></div><div class="insp-row"><span>燃料槽</span><b>铀燃料棒 ×${fuel} · 乏燃料 ×${spent}</b></div><div class="muted small">单座反应堆 40 兆瓦，每个相邻的运行反应堆额外提供 +100% 热功率（最多可同时给 4 台换热器供热，邻接加成按每 10 兆瓦增加 1 台配额）。一根铀燃料棒在无邻接加成时燃烧 ${def.reactor.fuelBurn || 200} 秒，加成越高消耗越快。热管连接换热器，换热器消耗水产生蒸汽，再用管道连到蒸汽涡轮发电（单台 5.82 兆瓦，耗 60 蒸汽/秒）。</div>`;
    html += storageTransferHTML(e, '把铀燃料棒存入反应堆即可自动燃烧；乏燃料可取出。');
  } else if (def.heatExchanger) {
    html += `<div class="insp-section"><div class="insp-row"><span>效率</span><b>10 兆瓦 · 103.09 水/秒 → 103.09 蒸汽/秒（500°C）</b></div><div class="insp-row"><span>当前状态</span><b>${e.working ? '<span class="status-dot on"></span>正在换热' : '待机（需要相邻/热管连通的热反应堆并供给水）'}</b></div>${fluidHTML(e)}<div class="muted small">每台换热器消耗 10 兆瓦热功率；单座反应堆供 4 台，相邻反应堆每座再增加 4 台配额。换热器产生的蒸汽必须用管道送往蒸汽涡轮。</div></div>`;
  } else if (def.vehicle) {
    const inThis = G.playerId && st.players?.[G.playerId]?.vehicleId === e.id;
    const vkind = def.vehicle.kind;
    const profText = vkind === 'car' ? '车载机枪：子弹弹匣，间隔 0.067 秒，射程 20 格'
      : vkind === 'tank' ? '武器：加农炮（炮弹，1.5 秒/射程 30）→ 机枪（子弹，0.067 秒/射程 20）→ 喷火器（火焰燃料，射程 9/最小 3）；物品栏 80 格'
      : '四联火箭发射器：每次发射最多 4 枚火箭，间隔 1 秒，射程 36 格；可跨水面与悬崖；物品栏 80 格';
    html += `<div class="insp-section"><div class="insp-row"><span>速度 / 耐久</span><b>${def.vehicle.speed} 格/秒 · ${Math.ceil(e.hp)} / ${e.maxHp}</b></div><div class="muted small">${def.vehicle.kind === 'spidertron' ? '蜘蛛机甲可跨越水面与悬崖，使用车载火箭武器。' : '进入载具后可用 WASD/方向键驾驶，移动时人物随车移动；炮塔会优先攻击虫族。'}${document.body.classList.contains('mobile-ui') ? '可从底部「拆除」按钮回收。' : '右键可拆除并回收。'}<br>${profText}</div><div class="insp-btns">${inThis ? '<button class="btn sm accent" data-act="exit-vehicle">离开载具</button>' : '<button class="btn sm primary" data-act="enter-vehicle">进入载具</button>'}</div></div>`;
    html += storageTransferHTML(e, '在右下背包里搜索弹匣、炮弹、火箭弹、燃料与设备并存入载具；驾驶时武器会自动取用。');
    if (vkind !== 'car') html += `<div class="insp-section">${equipmentGridHTML(e, vkind, e.id)}</div>`;
  }
  // 流体与发电
  else if (def.boiler) {
    html += `<div class="insp-section insp-boiler"><div class="insp-row"><span>效率</span><b>水 60/秒 → 蒸汽 60/秒 · 1.8 兆瓦</b></div>${fluidHTML(e)}${fuelRowHTML(e)}${fuelButtonsHTML(e)}</div>${storageTransferHTML(e)}${circuitPresetHTML(e, def)}`;
  } else if (def.steamEngine) {
    const se = def.steamEngine || { power: 900000, steam: 30 };
    html += `<div class="insp-section"><div class="insp-row"><span>额定功率</span><b>${(se.power / 1e6).toFixed(2)} 兆瓦（耗蒸汽 ${se.steam}/秒）</b></div><div class="insp-row"><span>当前发电</span><b>${Math.round((e.produced || 0) / 1000)} 千瓦</b></div>${fluidHTML(e)}<div class="muted small">消耗蒸汽发电，必须通过电线杆并入电网。蒸汽来自锅炉（燃煤）或核反应堆经换热器产生的蒸汽。</div></div>`;
  } else if (def.solar) {
    html += `<div class="insp-section"><div class="insp-row"><span>额定功率</span><b>60 千瓦（白天）</b></div><div class="insp-row"><span>当前发电</span><b>${Math.round((e.produced || 0) / 1000)} 千瓦</b></div><div class="muted small">夜晚出力降低；配合蓄电池组可以储存白天多余的电。</div></div>`;
  } else if (def.accumulator) {
    const pct = clamp((e.energy || 0) / (e.energyMax || 5e6) * 100, 0, 100);
    html += `<div class="insp-section"><div class="insp-row"><span>储电</span><b>${(e.energy / 1e6).toFixed(2)} / 5.00 兆焦</b></div>${progressHTML(pct, 'blue')}<div class="insp-row"><span>状态</span><b>${e.charge > 1 ? '充电 +' + Math.round(e.charge / 1000) + ' kW' : e.charge < -1 ? '放电 ' + Math.round(e.charge / 1000) + ' kW' : '待机'}</b></div></div>`;
  } else if (def.fluid && !def.turret) {
    html += `<div class="insp-section">${fluidHTML(e)}<div class="muted small">相邻的流体设备自动连通。管道容量 200，储液罐容量 25000。</div></div>`;
  }
  // 研究中心
  else if (def.lab) {
    const techId = st.research.current; const tech = techId ? TECHS[techId] : null;
    html += `<div class="insp-section"><div class="insp-row"><span>当前研究</span><b>${tech ? escapeHTML(tech.name) : '未选择（按 T）'}</b></div>`;
    if (tech && tech.trigger) {
      html += `<div class="muted small">这是触发式科技：不占用研究中心，满足条件后自动解锁。</div>`;
    } else if (tech) {
      const cyc = tech.cycleTime || 5;
      const need = Object.entries(tech.unitCost || tech.cost || {}).map(([k, v]) => `${escapeHTML(ITEMS[k]?.name || k)} ×${v}`).join('、');
      html += `<div class="insp-row"><span>实验室进度</span><b>${Math.min(cyc, e.progress || 0).toFixed(1)} / ${cyc} 秒</b></div>${progressHTML((e.progress || 0) / cyc * 100, 'blue')}<div class="insp-row"><span>每轮需要</span><b>${need}</b></div>`;
    }
    html += `</div>${storageTransferHTML(e, '在右下背包里搜索科技包并存入研究中心；每轮消耗一次科技包，为当前研究增加对应周期时间。实验室需要通电并在电线杆覆盖范围内。')}`;
  }
  // 机器人指令中心
  else if (def.roboport) {
    const pots = (st.bots || []).filter(b => b.homeId === e.id);
    const bots = pots.length;
    const rc = e.robotCounts || { logistic: 0, construction: 0 };
    const inv = localPlayer()?.inv || {};
    html += `<div class="insp-section"><div class="insp-row"><span>覆盖范围</span><b>物流 25 格 · 建设 55 格 · 耗电 50 千瓦</b></div><div class="insp-row"><span>飞行机器人</span><b>${bots} 台（物流 ${pots.filter(b => b.kind === 'logistic').length} / ${rc.logistic} · 建设 ${pots.filter(b => b.kind === 'construction').length} / ${rc.construction}）</b></div>
      <div class="inv-row" style="gap:6px;flex-wrap:wrap"><span class="inv-chip">${itemIconHTML('logistic-robot', 20)}<span>物流机器人</span><b>×${rc.logistic}</b>${(inv['logistic-robot'] || 0) > 0 ? `<button class="btn xs" data-act="load-robot" data-item="logistic-robot">装入 1 台（背包 ${inv['logistic-robot']}）</button>` : ''}</span><span class="inv-chip">${itemIconHTML('construction-robot', 20)}<span>建设机器人</span><b>×${rc.construction}</b>${(inv['construction-robot'] || 0) > 0 ? `<button class="btn xs" data-act="load-robot" data-item="construction-robot">装入 1 台</button>` : ''}</span></div>
      <div class="muted small">装入更多物流/建设机器人可提高同时飞行数量上限；官方 2.0 的机器人指令中心出厂不自带机器人，需要把机器人装入。建设：把蓝图放置为幽灵后，机器人会从物流供货箱/储存箱取材料并自动建造。<br>物流：在「物流需求箱」设置需求，机器人会从供货箱/储存箱送货。<br>指令中心必须通电，机器人数量、速度与载货量受对应科技加成。</div></div>`;
    html += storageTransferHTML(e, '在右下背包里搜索物流机器人或建设机器人并存入机器人指令中心即可装入。');
  }
  // 维修站
  else if (def.repairStation) {
    const rs = def.repairStation;
    const packLeft = e.packLeft || 0;
    html += `<div class="insp-section"><div class="insp-row"><span>修复范围 / 速度</span><b>${rs.radius ?? 9} 格 · 基础 ${rs.hpPerSec ?? 20} 生命/秒</b></div><div class="insp-row"><span>当前修复倍率</span><b>${packLeft > 0 ? '×1.5（维修包生效中，剩余 ' + Math.ceil(packLeft) + ' 秒）' : '×1.0（无维修包）'}</b></div><div class="insp-row"><span>累计修复</span><b>${Math.round(e.healedTotal || 0)} 生命 · 已消耗维修包 ${e.packsUsed || 0} 个</b></div><div class="insp-btn-row"><span class="muted small">目标优先级：① 城墙 / 大门 → ② 炮塔 → ③ 其他建筑；同类按血量百分比从低到高。每刻最多同时修复 3 个建筑。</span></div><div class="muted small">把「维修包」放进维修站 7 格内的箱子 / 供货箱 / 储存箱，维修站会自动取用，每包持续 25 秒并让修复速度提升 50%。</div></div>`;
  }
  // 炮塔
  else if (def.turret) {
    const t = def.turret;
    const loaded = e.loadedMag && e.loadedMag.ammo > 0 ? `${escapeHTML(ITEMS[e.loadedMag.type]?.name || e.loadedMag.type)} ${e.loadedMag.ammo}/${ITEMS[e.loadedMag.type]?.mag || 0} 发` : '未装填';
    const dmgText = t.laser ? `${t.damage} 激光伤害/发，每发耗电 ${Math.round((t.energyPerShot ?? 800000) / 1000)} 千焦` : (t.flame ? `${t.damage} 火焰伤害/跳（2.5 格范围，轻油 ×1.1 / 重油 ×1.05 / 原油 ×1）` : `${t.damage}${e.type === 'gun-turret' ? '（按弹匣每发伤害）' : ''}`);
    let body = `<div class="insp-row"><span>射程${t.minRange ? ' / 最小射程' : ''}</span><b>${t.range}${t.minRange ? ' / ' + t.minRange : ''} 格</b></div><div class="insp-row"><span>伤害 / 开火间隔</span><b>${dmgText} · ${t.cooldown.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} 秒</b></div>`;
    if (t.laser) body += `<div class="insp-row"><span>电力</span><b>${Math.round((e.sat ?? 0) * 100)}%（待机 ${Math.round((t.idlePower ?? 24000) / 1000)} 千瓦，开火平均 ${((t.peakPower ?? 1200000) / 1e6).toFixed(2).replace(/\.?0+$/, '')} 兆瓦）</b></div>`;
    else if (t.flame) body += `${fluidHTML(e)}<div class="muted small">需用管道向炮塔供应轻油、重油或原油，每次射击消耗 0.2 流体（约 1 流体/秒）。</div>`;
    else body += `<div class="insp-row"><span>当前弹匣</span><b>${loaded}</b></div>${(e.autoResupply !== false) ? `<div class="insp-row"><span>弹药自动补给</span><b><span class="status-dot on"></span>已开启（${(e.inv?.['firearm-magazine'] || 0) + (e.inv?.['piercing-rounds-magazine'] || 0) + (e.inv?.['uranium-rounds-magazine'] || 0) + (e.inv?.['artillery-shell'] || 0)} 发备用）</b></div>` : '<div class="insp-row"><span>弹药自动补给</span><b><span class="status-dot warn"></span>已关闭</b></div>'}<div class="muted small">物流机器人会从 25 格内供电指令中心覆盖的供货箱/储存箱自动补弹（目标 ${e.type === 'artillery-turret' ? 6 : 20} 组）。自动补给由物流机器人执行，需要指令中心装入物流机器人。</div><div class="insp-btns"><button class="btn sm ${(e.autoResupply !== false) ? 'danger-ghost' : 'primary'}" data-act="toggle-auto-resupply">${(e.autoResupply !== false) ? '关闭自动补给' : '开启自动补给'}</button></div><div class="inv-section-title">备用弹匣</div>${invChips(e.inv, '没有备用弹匣，可用机械臂送入，或在下方直接存入。')}<div class="muted small">自动攻击射程内最近的虫族；每发消耗当前弹匣 1 发子弹，打空后自动装填备用弹匣。火炮炮塔可远程轰击虫巢。右键可拆除回收。</div>`;
    html += `<div class="insp-section">${body}</div>${t.laser || t.flame ? '' : storageTransferHTML(e, '可存入适配的弹匣（普通、穿甲、铀弹匣或火炮弹药）。')}${circuitPresetHTML(e, def)}`;
  }
  // 电路组合器
  else if (def.circuitOut) {
    html += `<div class="insp-section"><div class="insp-section-title">输出设置</div>`;
    if (e.type === 'constant-combinator') {
      html += `<div class="insp-field"><span>信号</span>${signalSelect('signal', e.signal)}</div><div class="insp-field"><span>数值</span><input type="number" data-field="value" value="${e.value ?? 1}"></div>`;
    } else if (e.type === 'selector-combinator') {
      const mode = e.mode || 'first';
      html += `<div class="insp-field"><span>选择方式</span>${opSelect('mode', mode, [['first', '复制信号网络里第一个正数信号'], ['count', '统计正数信号种类数量']])}</div><div class="insp-field"><span>输出信号（留空沿用输入）</span>${signalSelect('outSignal', e.outSignal || '')}</div>`;
    } else if (e.type === 'arithmetic-combinator') {
      html += `<div class="insp-field"><span>输入 A</span>${signalSelect('aSignal', e.aSignal)}</div><div class="insp-field"><span>运算</span>${opSelect('op', e.op, [['+', 'A + B'], ['-', 'A - B'], ['*', 'A × B'], ['/', 'A ÷ B（取整）']])}</div><div class="insp-field"><span>常数 B</span><input type="number" data-field="bConst" value="${e.bConst ?? 1}"></div><div class="insp-field"><span>输出信号</span>${signalSelect('outSignal', e.outSignal)}</div>`;
    } else {
      html += `<div class="insp-field"><span>输入 A</span>${signalSelect('aSignal', e.aSignal)}</div><div class="insp-field"><span>比较</span>${opSelect('cmp', e.cmp, [['>', 'A > B'], ['<', 'A < B'], ['>=', 'A ≥ B'], ['<=', 'A ≤ B'], ['==', 'A = B']])}</div><div class="insp-field"><span>常数 B</span><input type="number" data-field="bConst" value="${e.bConst ?? 1}"></div><div class="insp-field"><span>输出信号</span>${signalSelect('outSignal', e.outSignal)}</div><div class="insp-field"><span>输出值</span><input type="number" data-field="outValue" value="${e.outValue ?? 1}"></div>`;
    }
    const out = e.lastOut || {}; const outEntries = Object.entries(out).filter(([, v]) => v);
    html += `<div class="insp-section-title">本帧输出</div>${outEntries.length ? `<div class="inv-chips">${outEntries.map(([k, v]) => `<span class="inv-chip">${itemIconHTML(k, 22)}<span>${escapeHTML(ITEMS[k]?.name || k)}</span><b>${v}</b></span>`).join('')}</div>` : '<span class="muted small">没有输出。用工具栏的「红线」「绿线」连接建筑。</span>'}
      <div class="muted small">组合器会先把自己所在信号网络里其他组合器上一帧的输出相加，再计算并输出新信号。</div></div>`;
    html += stateSignalsHTML(e);
  }
  else if (def.lamp) {
    html += `<div class="insp-section"><div class="insp-row"><span>状态</span><b>${e.lit ? '<span class="status-dot on"></span>点亮' : '<span class="status-dot"></span>熄灭'}</b></div>${e.circuitPreset === 'indicator' ? `<div class="insp-row"><span>库存指示</span><b>${escapeHTML(ITEMS[e.presetItem]?.name || e.presetItem)} ${e.stockCount ?? 0} ${e.presetMode === 'above' ? '≥' : '<'} ${e.presetValue ?? 10} → ${e.lit ? '点亮' : '熄灭'}</b></div>` : ''}<div class="insp-field"><span>备注文字</span><input data-field="label" value="${escapeHTML(e.label || '')}" placeholder="只显示在检视面板"></div>${stateSignalsHTML(e)}<div class="muted small">接入有正数信号的电路网络时自动发光，夜晚提供照明。</div></div>${circuitPresetHTML(e, def)}`;
  }
  else if (def.railStop) {
    const fm = e.fluidMode || 'off';
    html += `<div class="insp-section"><div class="insp-field"><span>车站名</span><input data-field="stationName" value="${escapeHTML(e.stationName || '')}" maxlength="20"></div><div class="insp-field"><span>液体装卸</span><div class="insp-btn-row"><button class="btn xs ${fm === 'off' ? 'accent' : ''}" data-act="station-fluid" data-mode="off">关闭</button><button class="btn xs ${fm === 'load' ? 'accent' : ''}" data-act="station-fluid" data-mode="load">装液</button><button class="btn xs ${fm === 'unload' ? 'accent' : ''}" data-act="station-fluid" data-mode="unload">卸液</button></div></div><div class="muted small">列车会在所有火车站之间按时刻表循环停靠；到达后停靠 6 秒，让机械臂装卸货厢。车站需要紧邻铁轨。每个车站的车厢固定停在朝向循环顺序上一站的一侧（两个车站时即朝另一站的一侧），把装卸机械臂和箱子放在该侧即可稳定装卸。<br>液罐车厢直连装卸：选择「装液」或「卸液」后，停稳的液罐车厢会直接与上下左右紧邻的管道、储液罐、泵等流体设备交换流体（${FLUID_WAGON_RATE_TEXT}），一次只能装一种流体，容量 ${FLUID_WAGON_CAP}。</div></div>`;
  }
  else if (e.type === 'train') {
    const stateName = e.state === 'moving'
      ? (e.blocked === 'fuel' ? '缺少燃料，已停车' : e.blocked === 'signal' ? '等待信号灯' : e.blocked === 'train' ? '前方有列车，等待中' : e.blocked === 'norail' ? '前方铁轨中断，已停车' : '行驶中')
      : e.state === 'loading' ? (e.dispatchMode === 'hold' ? '站内等待（手动发车）' : '正在车站装卸（等待装货阈值/6 秒）')
      : e.blocked === 'fuel' || (e.fuel || 0) <= 0 ? '缺少燃料，已停车' : e.blocked === 'noroute' ? '没有可到达的车站' : e.blocked === 'nostation' ? (Array.isArray(e.schedule) && e.schedule.length === 0 ? '时刻表为空，等待添加车站' : '等待设置火车站') : '等待发车';
    const allStations = Object.values(st.entities).filter(x => !x.ghost && BUILDINGS[x.type]?.railStop).sort((a, b) => a.id - b.id);
    const autoSched = !Array.isArray(e.schedule);
    const schedIds = autoSched ? allStations.map(s => s.id) : e.schedule.filter(id => allStations.some(s => s.id === id));
    const schedStations = schedIds.map(id => allStations.find(s => s.id === id)).filter(Boolean);
    const unlistedStations = allStations.filter(s => !schedIds.includes(s.id));
    const curSt = e.stationId && st.entities[e.stationId] ? st.entities[e.stationId].stationName : '—';
    const cargoNow = e.cars ? e.cars.reduce((s, car) => s + Object.values(car.inv || {}).reduce((a, v) => a + (v || 0), 0), 0) : 0;
    const stats = e.cargoStats || { trips: 0, loaded: 0, unloaded: 0 };
    const mode = e.dispatchMode || 'auto';
    html += `<div class="insp-section"><div class="insp-row"><span>状态</span><b>${stateName}</b></div><div class="insp-row"><span>当前/上一站</span><b>${escapeHTML(curSt)}</b></div><div class="insp-row"><span>调度模式</span><b>${mode === 'hold' ? '站内等待（不自动发车）' : '自动调度'}</b></div><div class="insp-row"><span>货厢当前载货</span><b>${cargoNow} 件 · 发车阈值 ≥ ${e.minLoad || 0}</b></div><div class="insp-row"><span>货运统计</span><b>${stats.trips} 趟 · 装货 ${stats.loaded} / 卸货 ${stats.unloaded} 件</b></div><div class="insp-row"><span>燃料</span><b>${Math.round((e.fuel || 0) / (e.fuelMax || 1) * 100)}%</b></div>${progressHTML((e.fuel || 0) / (e.fuelMax || 1) * 100)}${fuelButtonsHTML(e, true)}
      <div class="insp-btn-row"><button class="btn sm" data-act="train-mode" data-mode="auto">自动调度</button><button class="btn sm" data-act="train-mode" data-mode="hold">站内等待</button><button class="btn sm accent" data-act="train-depart">立即发车</button></div>
      <div class="cond-row"><span class="muted small">满载阈值</span><input id="trainMinLoadInput" type="number" min="0" max="5000" value="${e.minLoad || 0}" style="width:82px"><button class="btn sm" data-act="train-minload">设置阈值</button></div>
      <div class="muted small">列车消耗燃料行驶，速度 3 格/秒。默认停站 6 秒后自动发车；设置满载阈值后，装货站货量不足阈值时会继续等待装货，卸货站（到站后货量减少）停靠结束即自动发车；切换“站内等待”可让列车一直停靠，适合精确装卸。把货运/液罐/火炮车厢放在列车尾部正后方的空铁轨上会自动挂接到列尾。机械臂只在列车停稳时装卸：对准车头会直接往燃料槽加煤（只能加可燃燃料），对准货运/火炮车厢可装入或取出固体物品，对准液罐车厢只处理流体物品或由车站「装液/卸液」直连管道与储液罐。</div></div>`;
    let schedHtml = `<div class="insp-section"><div class="insp-section-title">列车时刻表<span class="muted small" style="font-weight:400;margin-left:6px">${autoSched ? '自动（全部车站按建造顺序）' : '自定义顺序'}</span></div>`;
    if (schedStations.length) {
      schedHtml += schedStations.map((s, idx) => `<div class="insp-row"><span><b>${idx + 1}.</b> ${escapeHTML(s.stationName || ('车站 ' + s.id))}${s.fluidMode && s.fluidMode !== 'off' ? ` <span class="muted small">（${s.fluidMode === 'load' ? '装液' : '卸液'}）</span>` : ''}${s.id === e.stationId ? ' <span class="muted small">当前停靠</span>' : ''}</span><span class="insp-btn-row"><button class="btn xs" data-act="train-schedule" data-op="move" data-station="${s.id}" data-delta="-1" ${idx === 0 ? 'disabled' : ''}>↑</button><button class="btn xs" data-act="train-schedule" data-op="move" data-station="${s.id}" data-delta="1" ${idx === schedStations.length - 1 ? 'disabled' : ''}>↓</button><button class="btn xs danger-ghost" data-act="train-schedule" data-op="remove" data-station="${s.id}">×</button></span></div>`).join('');
    } else schedHtml += `<div class="muted small">时刻表为空：列车不会发车。请在下方添加车站，或恢复自动顺序。</div>`;
    if (unlistedStations.length) {
      schedHtml += `<div class="cond-row"><select id="trainScheduleAddSelect">${unlistedStations.map(s => `<option value="${s.id}">${escapeHTML(s.stationName || ('车站 ' + s.id))}</option>`).join('')}</select><button class="btn sm" data-act="train-schedule" data-op="add">添加车站</button></div>`;
    }
    if (!autoSched) schedHtml += `<div class="insp-btn-row"><button class="btn xs" data-act="train-schedule" data-op="reset">恢复自动顺序</button></div>`;
    schedHtml += `<div class="muted small">列车按此顺序循环前往下一站；删除列表中的车站可跳过不停。拆除的车站会自动从时刻表忽略。</div></div>`;
    html += schedHtml;
    e.cars.forEach((car, i) => {
      const carLabel = car.km === 'loco' ? '车头' : car.km === 'fluid' ? `液罐车厢 ${i}` : car.km === 'artillery' ? `火炮车厢 ${i}` : `货运车厢 ${i}`;
      let body = '';
      if (car.km === 'loco') body += `<div class="insp-row"><span>燃料槽</span><b>${Math.round((e.fuel || 0) / (e.fuelMax || 1) * 100)}%（${e.fuelItem ? escapeHTML(ITEMS[e.fuelItem]?.name || e.fuelItem) : '无'}）</b></div>`;
      if (car.km === 'fluid') {
        const fs = Object.entries(car.fluids || {}).filter(([, v]) => v > 0.05);
        const total = fs.reduce((sum, [, v]) => sum + v, 0);
        if (fs.length) {
          body += fs.map(([k, v]) => `<div class="insp-row"><span><span class="dot" style="background:${FLUID_COLORS[k] || '#6aa7d8'};margin-right:5px"></span>${escapeHTML(ITEMS[k]?.name || k)}</span><b>${fmtNum(v)} / ${FLUID_WAGON_CAP}</b></div>`).join('');
          body += progressHTML(total / FLUID_WAGON_CAP * 100);
        } else body += `<div class="muted small">空罐（容量 ${FLUID_WAGON_CAP}；车站设为装液/卸液后与紧邻管道或储液罐自动装卸）</div>`;
      }
      if (car.km === 'fluid') {
        if (Object.keys(car.inv || {}).some(k => (car.inv[k] || 0) > 0)) body += invChips(car.inv, '');
      } else if (car.km !== 'loco') {
        body += invChips(car.inv, '空');
      }
      html += `<div class="insp-section"><div class="insp-section-title">${carLabel}</div>${body}</div>`;
    });
    html += storageTransferHTML(e, '在右下背包里搜索煤炭、木材等可燃物并存入即可给列车补充燃料。');
    html += `<div class="insp-btns"><button class="btn sm danger-ghost" data-act="remove-train">拆除列车并回收</button></div>`;
  }
  else if (e.type === 'rail') {
    html += `<div class="insp-section"><div class="muted small">铁轨：只与上下左右四向相邻的铁轨自动连接，不会对角穿轨；弯道由相邻铁轨自动组成。列车只能在铁轨上行驶，火车站和铁路信号灯必须紧邻铁轨。</div></div>`;
  }
  else if (def.pole) {
    html += `<div class="insp-section"><div class="insp-row"><span>供电范围</span><b>${def.pole.wire} 格</b></div><div class="muted small">范围内所有用电建筑自动接入这台电线杆所在的电网；相邻电线杆之间距离不超过两者较小供电范围时自动连线。</div></div>`;
  }
  else if (e.type === 'radar') {
    const oreNames = { 1: '铁矿', 2: '铜矿', 3: '煤炭', 4: '石料', 5: '铀矿', 6: '原油', 7: '树木', 8: '鱼群' };
    const r = 96, totals = {};
    if (st.map?.ore && st.map?.oreAmt) {
      const x0 = Math.max(0, e.x - r), x1 = Math.min(W - 1, e.x + r), y0 = Math.max(0, e.y - r), y1 = Math.min(H - 1, e.y + r);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * W + x, o = st.map.ore[i];
        if (o >= 1 && o <= 5 && st.map.oreAmt[i] > 0) totals[o] = (totals[o] || 0) + st.map.oreAmt[i];
      }
    }
    const oreHtml = Object.entries(totals).map(([o, amt]) => `<span class="inv-chip"><span>${oreNames[o] || '矿'}</span><b>${Math.round(amt).toLocaleString()}</b></span>`).join('');
    html += `<div class="insp-section"><div class="insp-row"><span>状态</span><b>${(e.sat ?? 0) > 0.05 ? '<span class="status-dot on"></span>运行中' : '<span class="status-dot warn"></span>未通电'}</b></div><div class="insp-row"><span>扫描范围</span><b>以雷达为中心 193 × 193 格</b></div><div class="insp-section-title">扫描范围内矿区储量</div><div class="inv-chips">${oreHtml || '<span class="muted small">范围内没有探测到常规矿脉</span>'}</div><div class="muted small">雷达持续旋转警戒，耗电 300 千瓦；更新扫描范围内的矿产储量统计。地图现已全部可见，不再需要揭开迷雾。</div></div>`;
  }
  else if (def.powerSwitch) {
    const on = e.enabled !== false;
    html += `<div class="insp-section"><div class="insp-row"><span>开关状态</span><b>${on ? '<span class="status-dot on"></span>闭合（通电）' : '<span class="status-dot warn"></span>断开（断电）'}</b></div><div class="insp-btns"><button class="btn sm ${on ? 'danger-ghost' : 'primary'}" data-act="toggle-enable">${on ? '断开开关' : '闭合开关'}</button></div><div class="muted small">断开后，靠近这台电源开关 1.5 格内的用电设备会停止供电；重新闭合即可恢复。</div></div>${circuitPresetHTML(e, def)}`;
  }
  else if (def.gate) {
    const on = e.enabled !== false;
    html += `<div class="insp-section"><div class="insp-row"><span>大门状态</span><b>${e.open ? '<span class="status-dot on"></span>已打开（有人靠近）' : (on ? '关闭' : '已锁定关闭')}</b></div><div class="insp-btns"><button class="btn sm ${on ? 'danger-ghost' : 'primary'}" data-act="toggle-enable">${on ? '锁定关闭' : '解除锁定'}</button></div><div class="muted small">大门会在玩家靠近 2.4 格时自动打开，离开后关闭；锁定后保持关闭。</div></div>${circuitPresetHTML(e, def)}`;
  }
  else if (def.speaker) {
    const sig = st.signals?.[e.id] || {};
    const sum = Object.values(sig).reduce((s, v) => s + Math.max(0, v), 0);
    html += `<div class="insp-section"><div class="insp-row"><span>信号强度</span><b>${sum > 0 ? sum : '无正数信号'}</b></div><div class="muted small">用红线或绿线把可编程扬声器接入组合器网络。网络里出现正数信号时，每 2 秒响一次提示音。</div>${stateSignalsHTML(e)}</div>`;
  }
  else if (def.display) {
    const opts = SIGNAL_ITEMS.map(i => `<option value="${i.id}" ${e.displayItem === i.id ? 'selected' : ''}>${escapeHTML(i.name)}</option>`).join('');
    html += `<div class="insp-section"><div class="insp-field"><span>显示物品</span><select data-field="displayItem"><option value="">— 不显示图案 —</option>${opts}</select></div><div class="insp-field"><span>备注</span><input data-field="note" value="${escapeHTML(e.note || '')}" maxlength="24" placeholder="显示在检视面板"></div><div class="muted small">显示屏会在建筑上显示所选物品的图案，适合做产线标识。</div></div>`;
  }
  else if (def.railSignal) {
    const red = e.railSignalState === 'red' || !e.working;
    html += `<div class="insp-section"><div class="insp-row"><span>信号状态</span><b>${red ? '红灯（前方区间有列车）' : '绿灯（区间空闲）'}</b></div><div class="muted small">信号灯把前方铁轨划为闭塞区间：区间内有列车时红灯，后续列车会在信号灯前停车等待，区间清空后自动恢复绿灯通行。</div></div>`;
  }
  else {
    html += `<div class="insp-section"><div class="muted small">耐久 ${Math.ceil(e.hp)} / ${e.maxHp} · 右键点击可拆除并回收。</div></div>`;
  }
  const ib = $('inspectorBody');
  const keepScroll = captureScrollState(ib);
  ib.innerHTML = html;
  hydrateIcons(ib);
  restoreScrollState(ib, keepScroll);
}
function circuitPresetHTML(e, def) {
  const p = e.circuitPreset || 'none';
  const canIndicator = !!def.lamp;
  const curItem = e.presetItem || 'iron-plate';
  const curMode = e.presetMode || 'below';
  const curValue = e.presetValue ?? (p === 'indicator' ? 10 : 50);
  const itemOpts = SIGNAL_ITEMS.filter(i => i.stack > 0).map(i => `<option value="${i.id}" ${curItem === i.id ? 'selected' : ''}>${escapeHTML(i.name)}</option>`).join('');
  let body = '';
  if (p === 'auto-switch') {
    const period = Math.max(0.5, Number(e.presetPeriod) || 2);
    const on = (Math.floor((G.state?.time || 0) / period) % 2) === 0;
    body = `<div class="cond-row"><span class="muted small">周期</span><input type="number" data-field="presetPeriod" min="0.5" max="60" step="0.5" value="${period}" style="width:68px"><span class="muted small">秒（当前 ${on ? '<b style="color:#7ee08a">开启</b>' : '<b style="color:#ff9a6a">关闭</b>'}）</span></div>`;
  } else if (p === 'stock' || p === 'indicator') {
    body = `<div class="cond-row" style="grid-template-columns:1fr 1fr"><select id="presetItemSelect">${itemOpts}</select><select id="presetModeSelect"><option value="below" ${curMode === 'below' ? 'selected' : ''}>低于阈值时${p === 'indicator' ? '点亮' : '开启'}</option><option value="above" ${curMode === 'above' ? 'selected' : ''}>高于阈值时${p === 'indicator' ? '点亮' : '开启'}</option></select></div>
      <div class="cond-row" style="grid-template-columns:1fr auto"><input id="presetValueInput" type="number" min="0" step="1" value="${curValue}" placeholder="阈值"><button class="btn sm accent" data-act="circuit-preset-apply" data-preset="${p}">应用阈值</button></div>
      <div class="muted small">附近 4 格箱子/机器内当前库存：<b>${e.stockCount ?? 0}</b> 个 ${escapeHTML(ITEMS[curItem]?.name || curItem)}</div>`;
  }
  return `<div class="insp-section circuit-preset-box"><div class="insp-section-title">快捷电路模块（免接线）</div>
    <div class="insp-btns wrap">
      <button class="btn sm ${p === 'auto-switch' ? 'primary' : ''}" data-act="circuit-preset" data-preset="auto-switch">自动开关</button>
      <button class="btn sm ${p === 'stock' ? 'primary' : ''}" data-act="circuit-preset" data-preset="stock">库存阈值控制</button>
      ${canIndicator ? `<button class="btn sm ${p === 'indicator' ? 'primary' : ''}" data-act="circuit-preset" data-preset="indicator">灯光指示</button>` : ''}
      ${p !== 'none' ? '<button class="btn sm danger-ghost" data-act="circuit-preset" data-preset="none">关闭模块</button>' : ''}
    </div>
    <div class="muted small">当前：${p === 'auto-switch' ? '自动开关（周期启停）' : p === 'stock' ? '库存阈值控制' : p === 'indicator' ? '灯光指示' : '未启用'}</div>
    ${body}
    <div class="muted small">快捷模块无需红/绿线即可独立运行；需要把库存数量接入组合器网络时仍可使用红/绿线。</div>
  </div>`;
}
function stateSignalsHTML(e) {
  const sig = G.state?.signals?.[e.id];
  if (!sig || !Object.keys(sig).length) return '<div class="muted small">当前没有收到电路信号。</div>';
  const items = Object.entries(sig).filter(([, v]) => v);
  if (!items.length) return '<div class="muted small">当前没有收到正数信号。</div>';
  return `<div class="insp-section-title">当前网络信号</div><div class="inv-chips">${items.map(([k, v]) => `<span class="inv-chip">${itemIconHTML(k, 22)}<span>${escapeHTML(ITEMS[k]?.name || k)}</span><b>${v}</b></span>`).join('')}</div>`;
}

// 检视面板事件（事件委托）
function initInspectorEvents() {
  const body = $('inspectorBody');
  body.addEventListener('change', e => {
    const el = e.target.closest('[data-field]'); if (!el) return;
    const ent = G.state?.entities?.[G.inspectorId]; if (!ent) return;
    const field = el.dataset.field;
    if (field === 'recipe') { action({ type: 'set-recipe', x: ent.x, y: ent.y, recipe: el.value || null }); }
    else { action({ type: 'patch', x: ent.x, y: ent.y, field, value: el.value }); }
    if (typeof el.blur === 'function') el.blur();
    G.lastInspector = 0;
    setTimeout(() => { if (G.inspectorId) renderInspector(); }, 180);
  });
  body.addEventListener('click', e => {
    const invCtl = e.target.closest('[data-inv-filter],[data-transfer-deposit],[data-inv-clear-search]');
    if (invCtl) {
      const ent = activeTransferEntity(); if (!ent) return;
      if (invCtl.dataset.invFilter) { G.invFilter = invCtl.dataset.invFilter; renderInspector(); return; }
      if (invCtl.dataset.invClearSearch !== undefined) { G.invSearch = ''; renderInspector(); return; }
      if (invCtl.dataset.transferDeposit) {
        const item = invCtl.dataset.transferDeposit;
        const room = buildingTransferRemaining(ent, item);
        if (!room.ok) { toast(room.msg || '不能存入这个建筑', 'warn'); return; }
        if (room.limit <= 0) { toast(ent.type === 'stone-furnace' || ent.type === 'steel-furnace' ? '炉子燃料已经满了，每台炉子一次只能放 1 份燃料' : '这里已经放不下了', 'warn'); return; }
        if (room.limit === 1) { attemptStorageTransfer('inv', 'building', item, 1); return; }
        openQuantityDialog({ title: '存入数量', item, max: room.limit, confirmLabel: '存入' }).then(count => {
          if (!count) return;
          attemptStorageTransfer('inv', 'building', item, count);
        });
        return;
      }
    }
    const eqBtn = e.target.closest('[data-unequip-equipment],[data-install-equipment]');
    if (eqBtn) {
      const ent = G.state?.entities?.[G.inspectorId];
      if (eqBtn.dataset.unequipEquipment !== undefined) action({ type: 'unequip-equipment', uid: Number(eqBtn.dataset.unequipEquipment), id: eqBtn.dataset.equipHolder ? Number(eqBtn.dataset.equipHolder) : undefined });
      else if (eqBtn.dataset.installEquipment) {
        const item = $('equipInstallSelect')?.value;
        const holderId = Number(eqBtn.dataset.installEquipment);
        if (item) action({ type: 'equip-equipment', item, id: holderId || undefined });
      }
      playSound('click'); G.lastInspector = 0; setTimeout(renderInspector, 160);
      return;
    }
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const ent = G.state?.entities?.[G.inspectorId]; if (!ent) return;
    const act = btn.dataset.act;
    if (act === 'refuel') { action({ type: 'refuel', x: ent.x, y: ent.y, item: btn.dataset.item, all: true }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'refuel-id') { action({ type: 'refuel-id', id: ent.id, item: btn.dataset.item }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'build-ghost') { action({ type: 'build-ghost', x: ent.x, y: ent.y }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'remove-here') { action({ type: 'remove', x: ent.x, y: ent.y }); closeInspector(); }
    else if (act === 'toggle-enable') { action({ type: 'patch', x: ent.x, y: ent.y, field: 'enabled', value: !(ent.enabled !== false) }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'circuit-preset') {
      const preset = btn.dataset.preset;
      if (preset === 'auto-switch' || preset === 'none') action({ type: 'apply-circuit-preset', x: ent.x, y: ent.y, preset });
      else {
        const item = $('presetItemSelect')?.value;
        const mode = $('presetModeSelect')?.value;
        const value = Number($('presetValueInput')?.value);
        action({ type: 'apply-circuit-preset', x: ent.x, y: ent.y, preset, item, mode, value });
      }
      G.lastInspector = 0; setTimeout(renderInspector, 180);
    }
    else if (act === 'circuit-preset-apply') {
      const preset = btn.dataset.preset;
      const item = $('presetItemSelect')?.value;
      const mode = $('presetModeSelect')?.value;
      const value = Number($('presetValueInput')?.value);
      action({ type: 'apply-circuit-preset', x: ent.x, y: ent.y, preset, item, mode, value });
      G.lastInspector = 0; setTimeout(renderInspector, 180);
    }
    else if (act === 'splitter-output') {
      const cur = (Number.isInteger(ent.splitterOutputs) && ent.splitterOutputs >= 1 && ent.splitterOutputs <= 7) ? ent.splitterOutputs : 5;
      const bit = 1 << (Number(btn.dataset.out) || 0);
      const next = cur ^ bit;
      if (next < 1 || next > 7) { toast('分流器至少保留一个输出方向', 'warn'); return; }
      action({ type: 'patch', x: ent.x, y: ent.y, field: 'splitterOutputs', value: next });
      G.lastInspector = 0; setTimeout(renderInspector, 180);
    }
    else if (act === 'toggle-auto-resupply') { action({ type: 'patch', x: ent.x, y: ent.y, field: 'autoResupply', value: !(ent.autoResupply !== false) }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'station-fluid') { action({ type: 'station-fluid', id: ent.id, mode: btn.dataset.mode }); G.lastInspector = 0; setTimeout(renderInspector, 180); }
    else if (act === 'train-mode') { action({ type: 'train-dispatch', id: ent.id, mode: btn.dataset.mode }); G.lastInspector = 0; setTimeout(renderInspector, 180); }
    else if (act === 'train-depart') { action({ type: 'train-dispatch', id: ent.id, depart: true }); G.lastInspector = 0; setTimeout(renderInspector, 180); }
    else if (act === 'train-minload') { action({ type: 'train-dispatch', id: ent.id, minLoad: Number($('trainMinLoadInput')?.value) || 0 }); G.lastInspector = 0; setTimeout(renderInspector, 180); }
    else if (act === 'train-schedule') {
      const op = btn.dataset.op;
      const stationId = op === 'add' ? Number($('trainScheduleAddSelect')?.value) : Number(btn.dataset.station);
      action({ type: 'train-schedule', id: ent.id, op, stationId, delta: Number(btn.dataset.delta) || 0 });
      G.lastInspector = 0; setTimeout(renderInspector, 180);
    }
    else if (act === 'remove-train') { action({ type: 'remove-id', id: ent.id }); closeInspector(); }
    else if (act === 'add-request') {
      const item = $('reqItemSelect')?.value, count = Number($('reqCountInput')?.value) || 0;
      if (item && count > 0) { action({ type: 'set-request', x: ent.x, y: ent.y, item, count }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    }
    else if (act === 'open-backpack') { openBackpackForEntity(ent.id); }
    else if (act === 'del-request') { action({ type: 'set-request', x: ent.x, y: ent.y, item: btn.dataset.item, count: 0 }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'install-module') {
      const mid = $('moduleSelect')?.value; if (mid) { action({ type: 'install-module', x: ent.x, y: ent.y, item: mid, module: mid }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    }
    else if (act === 'remove-module') { action({ type: 'remove-module', x: ent.x, y: ent.y, index: Number(btn.dataset.index) || 0 }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'deposit-item') {
      const item = $('depositItemSelect')?.value, count = Number($('depositCountInput')?.value) || 0;
      if (item && count > 0) { action({ type: 'deposit', id: ent.id, item, count }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    }
    else if (act === 'withdraw-item') {
      const item = btn.dataset.item;
      const max = parseDisplayedCount(btn.closest('.transfer-item'));
      if (max > 1) {
        openQuantityDialog({ title: '取出数量', item, max, confirmLabel: '取出' }).then(count => {
          if (!count) return;
          action({ type: 'withdraw', id: ent.id, item, count });
          playSound('click'); G.lastInspector = 0; setTimeout(renderInspector, 160);
        });
      } else {
        action({ type: 'withdraw', id: ent.id, item, count: Number(btn.dataset.count) || 9999 });
        G.lastInspector = 0; setTimeout(renderInspector, 160);
      }
    }
    else if (act === 'withdraw-all') { action({ type: 'withdraw-all', id: ent.id }); closeInspector(); }
    else if (act === 'load-robot') { action({ type: 'load-robot', id: ent.id, item: btn.dataset.item }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'enter-vehicle') { action({ type: 'enter-vehicle', id: ent.id }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
    else if (act === 'exit-vehicle') { action({ type: 'exit-vehicle' }); G.lastInspector = 0; setTimeout(renderInspector, 160); }
  });
  // 内嵌在检视面板里的背包搜索（支持中文输入法组合）
  body.addEventListener('compositionstart', e => {
    if (e.target?.id !== 'inspectorInvSearchInput') return;
    G._searchComposing = 'inspectorInvSearchInput';
    clearTimeout(G._invSearchTimer);
  });
  body.addEventListener('compositionend', e => {
    if (e.target?.id !== 'inspectorInvSearchInput') return;
    if (G._searchComposing === 'inspectorInvSearchInput') G._searchComposing = '';
    e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });
  body.addEventListener('input', e => {
    if (e.target.id !== 'inspectorInvSearchInput') return;
    G.invSearch = e.target.value;
    if (G._searchComposing === e.target.id || e.isComposing) return;
    const selStart = e.target.selectionStart, selEnd = e.target.selectionEnd;
    clearTimeout(G._invSearchTimer);
    G._invSearchTimer = setTimeout(() => {
      if (G._searchComposing === e.target.id || !G.inspectorId) return;
      renderInspector();
      const inp = $('inspectorBody')?.querySelector('#inspectorInvSearchInput'); if (inp) {
        inp.focus();
        const s = Number.isFinite(selStart) ? selStart : inp.value.length;
        const t = Number.isFinite(selEnd) ? selEnd : s;
        try { inp.setSelectionRange(s, t); } catch (_) { /* ignore */ }
      }
    }, 220);
  });
}
// ── 背包与建筑存储之间的拖拽存取（鼠标与触屏通用）────────────
let transferDrag = null;
function storagePaneLiveSig(e) {
  return JSON.stringify([
    invEntriesOf(e.inv), invEntriesOf(e.out), e.robotCounts || null,
    Array.isArray(e.items) ? e.items.map(it => [it.it, it.n || 1]) : null,
    e.fuel || 0, e.fuelMax || 0, e.fuelItem || null,
    e.fluids || null, e.role || null
  ]);
}
// 只局部更新左侧建筑存储栏：右侧背包的搜索框、输入焦点与滚动位置保持不变
function liveUpdateTransferUI() {
  if (G.modal !== 'inventory' || G.invTab === 'craft') return;
  const ent = modalTransferEntity(); if (!ent) return;
  const pane = document.querySelector('#modalBody .building-pane'); if (!pane) return;
  const fs = fuelStatusInfo(ent);
  pane.querySelectorAll('[data-fuel-pct]').forEach(el => { if (el.textContent !== fs.text) el.textContent = fs.text; });
  pane.querySelectorAll('[data-fuel-bar]').forEach(el => { const w = fs.pct + '%'; if (el.style.width !== w) el.style.width = w; });
  const sig = storagePaneLiveSig(ent);
  if (pane.dataset.liveSig === sig) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = buildingStoragePaneHTML(ent, { dropZone: true, dragFrom: 'ent' });
  const next = tmp.firstElementChild;
  if (!next) return;
  next.dataset.liveSig = sig;
  pane.replaceWith(next);
  hydrateIcons(next);
}
function refreshTransferViews() {
  G.lastInspector = 0;
  G.lastTransferLive = 0;
  if (G.modal === 'inventory') {
    renderModal('inventory');
    const mb = $('modalBody'); if (mb) hydrateIcons(mb);
  }
  if (G.inspectorId) renderInspector();
}
function cancelTransferDrag(scheduleRender = true) {
  if (!transferDrag) return;
  const d = transferDrag; transferDrag = null;
  window.removeEventListener('pointermove', d.onMove);
  window.removeEventListener('pointerup', d.onUp);
  window.removeEventListener('pointercancel', d.onCancel);
  try { d.ghost?.remove(); } catch (e) { /* ignore */ }
  document.body.classList.remove('transfer-dragging');
  document.querySelectorAll('.transfer-drop-active,.transfer-drop-invalid,.transfer-dragging-src').forEach(el => {
    el.classList.remove('transfer-drop-active', 'transfer-drop-invalid', 'transfer-dragging-src');
  });
  G._draggingTransfer = false;
  if (d.moved && scheduleRender) setTimeout(() => { refreshTransferViews(); }, 0);
}
function attemptStorageTransfer(from, to, item, count) {
  if (!G.joined) return;
  const ent = modalTransferEntity() || activeTransferEntity(); if (!ent) return;
  if (from === to) return;
  if (from === 'inv' && to === 'building') {
    const info = buildingCanAcceptTransfer(ent, item);
    if (!info.ok) { toast(info.msg || '不能存入这个建筑', 'warn'); return; }
    const have = transferBackpackEntries().find(([k]) => k === item)?.[1] || 0;
    if (have <= 0) return;
    const want = count == null ? have : clamp(Math.round(Number(count) || 1), 1, have);
    if (info.kind === 'robot') action({ type: 'load-robot', id: ent.id, item, count: want });
    else if (info.kind === 'fuel') {
      if (ent.type === 'train') action({ type: 'refuel-id', id: ent.id, item, count: want });
      else action({ type: 'refuel', x: ent.x, y: ent.y, item, count: want });
    } else action({ type: 'deposit', id: ent.id, item, count: want });
    playSound('click');
  } else if (from === 'ent' && to === 'backpack') {
    action({ type: 'withdraw', id: ent.id, item, count: count == null ? 9999 : clamp(Math.round(Number(count) || 1), 1, 9999) });
    playSound('click');
  }
  G.lastInspector = 0;
  setTimeout(() => { refreshTransferViews(); }, 150);
}
function initTransferDrag() {
  const bindTransferDrag = body => {
    if (!body || body.dataset.transferDragInit) return;
    body.dataset.transferDragInit = '1';
    body.addEventListener('pointerdown', ev => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      const src = ev.target.closest?.('.transfer-item[data-drag-from]');
      if (!src || ev.target.closest('button,select,input,a')) return;
      const ent = modalTransferEntity() || activeTransferEntity(); if (!ent) return;
    if (transferDrag) cancelTransferDrag(false);
    const d = {
      src, from: src.dataset.dragFrom, item: src.dataset.item, ent,
      startX: ev.clientX, startY: ev.clientY, pointerId: ev.pointerId,
      moved: false, ghost: null, zone: null,
    };
    d.onMove = ev2 => {
      if (!transferDrag || ev2.pointerId !== d.pointerId) return;
      if (!d.moved) {
        if (Math.hypot(ev2.clientX - d.startX, ev2.clientY - d.startY) < 7) return;
        d.moved = true;
        G._draggingTransfer = true;
        document.body.classList.add('transfer-dragging');
        src.classList.add('transfer-dragging-src');
        d.ghost = document.createElement('div');
        d.ghost.className = 'transfer-drag-ghost';
        d.ghost.innerHTML = `${itemIconHTML(d.item, 22)}<span>${escapeHTML(ITEMS[d.item]?.name || d.item)}</span>`;
        document.body.appendChild(d.ghost);
        hydrateIcons(d.ghost);
      }
      ev2.preventDefault();
      d.ghost.style.transform = `translate(${ev2.clientX + 12}px, ${ev2.clientY + 12}px)`;
      const el = document.elementFromPoint(ev2.clientX, ev2.clientY);
      const zone = el?.closest?.('[data-drop-zone]') || null;
      const valid = !!zone && zone.dataset.dropZone !== d.from
        && (zone.dataset.dropZone !== 'building' || buildingCanAcceptTransfer(ent, d.item).ok);
      if (d.zone !== zone) {
        document.querySelectorAll('.transfer-drop-active,.transfer-drop-invalid').forEach(x => x.classList.remove('transfer-drop-active', 'transfer-drop-invalid'));
        if (zone) zone.classList.add(valid ? 'transfer-drop-active' : 'transfer-drop-invalid');
        d.zone = zone;
      }
    };
    d.onUp = ev2 => {
      if (!transferDrag || ev2.pointerId !== d.pointerId) return;
      const moved = d.moved, zone = d.zone, from = d.from, item = d.item;
      cancelTransferDrag(false);
      if (moved && zone) {
        ev2.preventDefault();
        attemptStorageTransfer(from, zone.dataset.dropZone, item);
      }
    };
    d.onCancel = ev2 => { if (transferDrag && ev2.pointerId === d.pointerId) cancelTransferDrag(false); };
    transferDrag = d;
    window.addEventListener('pointermove', d.onMove, { passive: false });
    window.addEventListener('pointerup', d.onUp);
    window.addEventListener('pointercancel', d.onCancel);
    });
  };
  bindTransferDrag($('modalBody'));
  bindTransferDrag($('inspectorBody'));
}

// ── 任务面板与右侧任务悬浮窗 ────────────────────────────────
const TASK_STATUS_LABEL = { locked: '未解锁', available: '可接取', active: '进行中', claimable: '可领取', completed: '已完成' };
function taskTarget(task) {
  const g = task.goal;
  if (g.type === 'building-list') return g.requirements.reduce((s, r) => s + r.count, 0);
  if (g.type === 'research-started' || g.type === 'research-completed') return 1;
  return g.count || 1;
}
function taskPrereqInfo(task, entries) {
  const prereq = task.prereq || [];
  const unmet = prereq.filter(id => entries?.[id]?.status !== 'completed');
  return { prereq, unmet, locked: unmet.length > 0 };
}
function taskDisplayStatus(task, entry, entries) {
  if (entry?.status) return entry.status;
  return taskPrereqInfo(task, entries).locked ? 'locked' : 'available';
}
function taskBadgeHTML(status) {
  return `<span class="quest-badge ${status}">${TASK_STATUS_LABEL[status] || status}</span>`;
}
function taskRewardHTML(reward) {
  return Object.entries(reward || {}).map(([k, n]) => {
    const name = ITEMS[k]?.name || k;
    return `<span class="inv-chip" title="${escapeHTML(name)}">${itemIconHTML(k, 20)}<span>${escapeHTML(name)}</span><b>×${n}</b></span>`;
  }).join('');
}
function taskPartsHTML(task, entry) {
  if (entry?.parts?.length) {
    return entry.parts.map(p => `<span class="quest-part ${p.have >= p.need ? 'done' : ''}">${escapeHTML(p.label)} ${p.have}/${p.need}</span>`).join('');
  }
  const g = task.goal;
  if (g.type === 'manual-harvest') return `<span class="quest-part">${escapeHTML(ITEMS[g.item]?.name || g.item)} 0/${g.count}</span>`;
  if (g.type === 'building-count') return `<span class="quest-part">${escapeHTML(BUILDINGS[g.building]?.name || g.building)} 0/${g.count}</span>`;
  if (g.type === 'building-list') return g.requirements.map(r => `<span class="quest-part">${escapeHTML(BUILDINGS[r.building]?.name || r.building)} 0/${r.count}</span>`).join('');
  if (g.type === 'research-started') return `<span class="quest-part">研究「${escapeHTML(TECHS[g.tech]?.name || g.tech)}」 0/1</span>`;
  if (g.type === 'research-completed') return `<span class="quest-part">完成研究「${escapeHTML(TECHS[g.tech]?.name || g.tech)}」 0/1</span>`;
  return '';
}
function taskModalCardHTML(task, entry, trackedId, entries) {
  const status = taskDisplayStatus(task, entry, entries);
  const pre = taskPrereqInfo(task, entries);
  const progress = entry?.progress ?? 0;
  const target = entry?.target ?? taskTarget(task);
  const pct = target > 0 ? clamp(progress / target * 100, 0, 100) : 0;
  const prereqRow = pre.prereq.length
    ? `<div class="task-prereq ${pre.locked ? 'locked' : 'done'}"><b>前置任务：</b>${pre.prereq.map(id => `<span class="${entries?.[id]?.status === 'completed' ? 'ok' : 'need'}">${escapeHTML(TASKS[id]?.name || id)}${entries?.[id]?.status === 'completed' ? ' ✓' : '（未完成）'}</span>`).join('、')}</div>`
    : '';
  const bodyProgress = status === 'locked'
    ? `<div class="task-goal-text">${escapeHTML(task.goalText)}</div>`
    : `<div class="task-goal-text">${escapeHTML(task.goalText)}</div>
    <div class="quest-parts task-parts">${taskPartsHTML(task, entry)}</div>`;
  let actions = '';
  if (status === 'locked') {
    actions = `<button class="btn sm" disabled>尚未解锁</button>`;
  } else if (status === 'available') {
    actions = `<button class="btn sm primary" data-task-act="accept" data-task-id="${task.id}">接取任务</button>`;
  } else if (status === 'active' || status === 'claimable') {
    if (status === 'claimable') actions += `<button class="btn sm primary" data-task-act="claim" data-task-id="${task.id}">领取奖励</button>`;
    actions += `<button class="btn sm ${trackedId === task.id ? '' : 'primary'}" data-task-act="track" data-task-id="${task.id}" ${trackedId === task.id ? 'disabled' : ''}>${trackedId === task.id ? '已追踪' : '追踪'}</button>`;
    actions += `<button class="btn sm danger-ghost" data-task-act="abandon" data-task-id="${task.id}">放弃任务</button>`;
  } else {
    actions = `<span class="task-done-note">奖励已领取${entry?.claimedBy ? '：' + escapeHTML(entry.claimedBy) : ''}</span>`;
  }
  return `<div class="task-card ${status}${status !== 'completed' && trackedId === task.id ? ' tracked' : ''}" data-task-card="${task.id}" data-task-status="${status}">
    <div class="task-card-head"><h4>${task.order}. ${escapeHTML(task.name)}</h4>${taskBadgeHTML(status)}</div>
    ${prereqRow}
    ${bodyProgress}
    <div class="task-reward"><span class="task-reward-label">任务奖励：</span>${taskRewardHTML(task.reward)}</div>
    <div class="task-btn-row">${actions}</div>
  </div>`;
}
function renderTasksModal(body) {
  const tk = G.state?.tasks || { entries: {}, tracked: null };
  const entries = tk.entries || {};
  const ordered = Object.values(TASKS).sort((a, b) => a.order - b.order);
  body.innerHTML = `<div class="task-list">${ordered.map(t => taskModalCardHTML(t, entries[t.id], tk.tracked, entries)).join('')}</div>`;
}
function trackerCardHTML(task, entry, trackedId) {
  const status = entry.status;
  const progress = entry.progress ?? 0, target = entry.target ?? taskTarget(task);
  // 悬浮窗只保留最必要的信息：任务名、状态/进度数值和各部件进度；目标说明、奖励和操作按钮都在完整任务面板中
  const isTracked = trackedId === task.id;
  const trackRow = isTracked
    ? `<div class="tracker-track-row"><button class="tracker-track-btn" data-task-act="untrack" data-task-id="${task.id}">取消追踪</button></div>`
    : '';
  return `<div class="quest-card ${status}${isTracked ? ' tracked' : ''}" data-task-card="${task.id}" data-task-status="${status}">
    <div class="quest-card-head"><strong>${escapeHTML(task.name)}</strong><span class="quest-head-meta">${taskBadgeHTML(status)}<span class="task-prog-num">${progress} / ${target}</span></span></div>
    <div class="quest-parts task-parts">${taskPartsHTML(task, entry)}</div>
    ${trackRow}
  </div>`;
}
function syncQuestTrackerDrawer() {
  const el = $('questTracker'), btn = $('questTrackerToggle');
  if (!el) return;
  const expanded = !!G.trackerExpanded;
  el.classList.toggle('collapsed', !expanded);
  if (btn) {
    btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    btn.title = expanded ? '收起任务列表' : '展开完整任务列表';
  }
  const chev = el.querySelector('.tracker-chev');
  if (chev) chev.textContent = expanded ? '⌃' : '⌄';
}
function updateTrackerSummary(ordered, entries, tracked) {
  const sum = $('questTrackerSummary');
  if (!sum) return;
  const active = ordered.filter(t => entries[t.id]?.status === 'active' || entries[t.id]?.status === 'claimable');
  const ready = active.filter(t => entries[t.id]?.status === 'claimable').length;
  const focus = active.find(t => t.id === tracked) || active[0];
  if (!focus) { sum.textContent = '暂无进行中的任务'; return; }
  const entry = entries[focus.id] || {}, p = entry.progress ?? 0, target = entry.target ?? taskTarget(focus);
  sum.textContent = `${ready ? `可领取 · ` : ''}${focus.name} ${p}/${target}`;
  sum.title = sum.textContent;
}
function layoutQuestTracker(force = false) {
  if (!G.mobileUi || !G.joined) return;
  const now = performance.now();
  if (!force && now - G._lastTrackerLayout < 300) return;
  G._lastTrackerLayout = now;
  const dock = $('rightDock'), bottomArea = $('bottomArea'), tracker = $('questTracker');
  if (!dock || !bottomArea || !tracker) return;
  const vh = window.innerHeight || document.documentElement.clientHeight || 390;
  const br = bottomArea.getBoundingClientRect();
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:-9999px;bottom:0;height:env(safe-area-inset-bottom,0px);pointer-events:none;visibility:hidden';
  document.body.appendChild(probe);
  const safeBottom = Math.max(0, probe.getBoundingClientRect().height || 0);
  probe.remove();
  const dockBottom = Math.max(6 + safeBottom, Math.ceil(vh - br.top + 8));
  const top = Math.max(36, Math.ceil(dock.getBoundingClientRect().top));
  const maxH = Math.max(112, vh - dockBottom - top);
  dock.style.bottom = `${dockBottom}px`;
  dock.style.setProperty('--tracker-dock-bottom', `${dockBottom}px`);
  dock.style.setProperty('--tracker-avail-h', `${maxH}px`);
  tracker.style.setProperty('--tracker-avail-h', `${maxH}px`);
  document.documentElement.style.setProperty('--safe-bottom', `${safeBottom}px`);
}
function renderQuestTracker() {
  const el = $('questTracker'), bodyEl = $('questTrackerBody');
  if (!el || !bodyEl) return;
  if (!G.joined || !G.state || G.trackerHidden) { el.classList.add('hidden'); G._trackerSig = ''; return; }
  const tk = G.state.tasks || { entries: {}, tracked: null };
  const entries = tk.entries || {};
  const list = Object.values(TASKS).filter(t => entries[t.id] && (entries[t.id].status === 'active' || entries[t.id].status === 'claimable'));
  if (!list.length) { el.classList.add('hidden'); G._trackerSig = ''; return; }
  el.classList.remove('hidden');
  const tracked = tk.tracked;
  // 悬浮窗同一时间只显示一个任务：优先当前追踪，其次可领取/进行中
  const focus = list.find(t => t.id === tracked) || list.find(t => entries[t.id].status === 'claimable') || list[0];
  const ordered = [focus];
  updateTrackerSummary(ordered, entries, tracked);
  syncQuestTrackerDrawer();
  const sig = JSON.stringify([tracked, ordered.map(t => [t.id, entries[t.id].status])]);
  if (sig !== G._trackerSig) {
    G._trackerSig = sig;
    bodyEl.innerHTML = ordered.map(t => trackerCardHTML(t, entries[t.id], tracked)).join('');
    hydrateIcons(bodyEl);
    layoutQuestTracker(true);
    return;
  }
  refreshTaskProgressDom(bodyEl, false);
  layoutQuestTracker();
}
function refreshTaskProgressDom(root, allowRebuild) {
  if (!root || !G.state) return;
  let needRebuild = false;
  root.querySelectorAll('[data-task-card]').forEach(card => {
    const id = card.dataset.taskCard, task = TASKS[id]; if (!task) return;
    const entry = G.state.tasks?.entries?.[id];
    const entries = G.state.tasks?.entries || {};
    const status = taskDisplayStatus(task, entry, entries);
    if (card.dataset.taskStatus !== status) { needRebuild = true; return; }
    if (status === 'locked' || status === 'available') return;
    const progress = entry?.progress ?? 0, target = entry?.target ?? taskTarget(task);
    const pct = target > 0 ? clamp(progress / target * 100, 0, 100) : 0;
    card.querySelectorAll('.task-prog-num').forEach(el => { const t = `${progress} / ${target}`; if (el.textContent !== t) el.textContent = t; });
    card.querySelectorAll('.task-prog-pct').forEach(el => { const t = `${Math.round(pct)}%`; if (el.textContent !== t) el.textContent = t; });
    card.querySelectorAll('.task-prog-fill').forEach(el => { const w = `${pct}%`; if (el.style.width !== w) el.style.width = w; });
    const parts = card.querySelector('.task-parts');
    if (parts) { const h = taskPartsHTML(task, entry); if (parts.dataset.html !== h) { parts.innerHTML = h; parts.dataset.html = h; } }
  });
  if (needRebuild && allowRebuild) {
    if (root.id === 'modalBody' && G.modal === 'tasks') { renderModal('tasks'); hydrateIcons($('modalBody')); }
  }
}
function liveUpdateTasksUI() {
  if (!G.joined || !G.state) return;
  renderQuestTracker();
  if (G.modal === 'tasks') refreshTaskProgressDom($('modalBody'), true);
}
function handleTaskAction(act, id) {
  if (!TASKS[id] || !G.joined) return;
  const type = { accept: 'accept-task', abandon: 'abandon-task', track: 'track-task', untrack: 'untrack-task', claim: 'claim-task' }[act];
  if (!type) return;
  if (act === 'accept' || act === 'track') { G.trackerHidden = false; G._trackerSig = ''; }
  action({ type, taskId: id });
  setTimeout(() => {
    if (!G.joined) return;
    liveUpdateTasksUI();
    if (G.modal === 'tasks') { renderModal('tasks'); hydrateIcons($('modalBody')); }
  }, 200);
}

// ── 模态框 ──────────────────────────────────────────────────
function toggleModal(type) { if (G.modal === type) closeModal(); else openModal(type); }
function openModal(type, opts = {}) {
  if (!G.joined && type !== 'settings') return;
  if (G.bigMapOpen) closeBigMap();
  if (type === 'inventory') {
    if (!opts.keepTransfer) G.invTransferTarget = null;
    if (opts.tab) G.invTab = opts.tab;
    else if (!opts.keepTransfer) G.invTab = 'backpack';
  }
  G.modal = type; G.keys.clear(); G.shooting = false; G.pickupHeld = false; G.mouseDown = false; G.touch.shooting = false; resetTouchStick();
  G._searchComposing = ''; G.keyCapture = null;
  $('modalBody').scrollTop = 0; $('modalBody').scrollLeft = 0;
  if (type === 'tech') { G._techScroll = null; G._techCenterTo = G.techSelected || G.state?.research?.current || null; }
  document.body.classList.add('modal-open');
  $('modal').classList.remove('hidden');
  renderModal(type); playSound('click');
}
function openBackpackForEntity(id) {
  const ent = G.state?.entities?.[id];
  if (!ent || ent.ghost || !buildingHasStoragePanel(ent)) return;
  G.invTransferTarget = id; G.invTab = 'backpack';
  openModal('inventory', { keepTransfer: true, tab: 'backpack' });
}
function closeModal() {
  const ae = document.activeElement;
  if (ae && $('modal').contains(ae) && typeof ae.blur === 'function') ae.blur();
  if (G._techPanCleanup) { G._techPanCleanup(); G._techPanCleanup = null; }
  cancelTransferDrag(false);
  G.modal = null; G.invTransferTarget = null; G.keyCapture = null; document.body.classList.remove('modal-open'); $('modal').classList.add('hidden');
  document.querySelector('#modal .modal-card')?.classList.remove('tech-modal-wide');
  if ($('qtyDialog') && !$('qtyDialog').classList.contains('hidden')) closeQuantityDialog(null);
  if (G.joined) { G.lastInspector = 0; }
}
// ── 数量选择弹窗（存入 / 取出 / 丢出物品）──────────────────────
let quantityDialogResolve = null;
function quantityDialogMax() {
  const input = $('qtyInput');
  const max = Math.floor(Number(input?.max));
  return Number.isFinite(max) && max > 0 ? max : 1;
}
function quantityDialogValue() {
  const input = $('qtyInput'); if (!input) return 1;
  const raw = Math.floor(Number(input.value));
  return clamp(Number.isFinite(raw) ? raw : 1, 1, quantityDialogMax());
}
function updateQuantityDialogPreview() {
  const btn = $('qtyConfirm'); if (!btn) return;
  const base = btn.dataset.baseLabel || '确定';
  btn.textContent = `${base} ${quantityDialogValue()} 个`;
}
function closeQuantityDialog(result) {
  const dlg = $('qtyDialog'); if (dlg) dlg.classList.add('hidden');
  const resolve = quantityDialogResolve; quantityDialogResolve = null;
  if (resolve) resolve(result);
}
function openQuantityDialog({ title = '选择数量', item = '', max = 1, confirmLabel = '确定' } = {}) {
  return new Promise(resolve => {
    const dlg = $('qtyDialog'), input = $('qtyInput'), btn = $('qtyConfirm');
    if (!dlg || !input || !btn) { resolve(1); return; }
    const n = Math.max(0, Math.floor(Number(max) || 0));
    if (n <= 0) { resolve(0); return; }
    if (quantityDialogResolve) { const old = quantityDialogResolve; quantityDialogResolve = null; old(null); }
    $('qtyTitle').textContent = title;
    $('qtyItemName').textContent = ITEMS[item]?.name || item;
    $('qtyHaveText').textContent = `可用 ${n} 个`;
    $('qtyIcon').innerHTML = itemIconHTML(item, 30);
    hydrateIcons($('qtyIcon'));
    input.min = '1'; input.max = String(n); input.value = String(Math.min(n, 1));
    btn.dataset.baseLabel = confirmLabel;
    dlg.classList.remove('hidden');
    quantityDialogResolve = resolve;
    // 默认选中全部数量，想全部丢出/存入可直接确认，想改数量直接输入或点快捷按钮
    input.value = String(n);
    updateQuantityDialogPreview();
    // 触屏设备不自动聚焦输入框：一打开就弹软键盘会把弹窗顶走，数字只从快捷按钮改
    const touchInput = (navigator.maxTouchPoints || 0) > 0 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    if (!touchInput) setTimeout(() => { try { input.focus(); input.select(); } catch (e) { /* ignore */ } }, 30);
  });
}
function initQuantityDialog() {
  const dlg = $('qtyDialog'), input = $('qtyInput'); if (!dlg || !input || dlg._qtyBound) return;
  dlg._qtyBound = true;
  dlg.addEventListener('click', e => {
    if (e.target.closest('[data-qty-cancel]') || e.target.id === 'qtyClose' || e.target.id === 'qtyCancel') { e.preventDefault(); closeQuantityDialog(null); return; }
    if (e.target.id === 'qtyConfirm') { e.preventDefault(); closeQuantityDialog(quantityDialogValue()); return; }
    const stepBtn = e.target.closest('[data-qty-delta]');
    if (stepBtn) {
      const delta = Number(stepBtn.dataset.qtyDelta) || 0;
      input.value = String(clamp(quantityDialogValue() + delta, 1, quantityDialogMax()));
      updateQuantityDialogPreview();
      return;
    }
    const setBtn = e.target.closest('[data-qty-set]');
    if (setBtn) {
      input.value = String(setBtn.dataset.qtySet === 'max' ? quantityDialogMax() : 1);
      updateQuantityDialogPreview();
    }
      });
  input.addEventListener('input', () => {
    const digits = String(input.value || '').replace(/[^\d]/g, '');
    if (digits !== input.value) input.value = digits;
    updateQuantityDialogPreview();
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); closeQuantityDialog(quantityDialogValue()); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeQuantityDialog(null); }
  });
  input.addEventListener('blur', () => {
    if (dlg.classList.contains('hidden')) return;
    input.value = String(quantityDialogValue());
    updateQuantityDialogPreview();
  });
}
function parseDisplayedCount(root) {
  if (!root) return 0;
  const el = root.querySelector('.ti-count, .ic-num');
  if (!el) return 0;
  const m = String(el.textContent || '').match(/\d+/);
  return m ? Math.max(0, parseInt(m[0], 10)) : 0;
}
function modalScrollKey(el, root, counts) {
  const zone = el === root ? 'root' : (el.closest('[data-drop-zone]')?.dataset.dropZone || '');
  let cls = 'root';
  if (el !== root) cls = el.id ? '#' + el.id : [...el.classList].sort().join('.') || el.tagName;
  const base = zone + '|' + cls;
  const n = (counts.get(base) || 0) + 1; counts.set(base, n);
  return base + '|' + n;
}
// 记录容器及其内部所有可滚动区域的位置，DOM 重绘后原样恢复，避免背包/仓库/手搓列表一刷新就弹回顶部
function captureScrollState(root) {
  if (!root) return [];
  const nodes = [root, ...root.querySelectorAll('*')];
  const counts = new Map(); const saved = [];
  for (const el of nodes) {
    if (!(el instanceof HTMLElement)) continue;
    const cs = getComputedStyle(el);
    const scrollable = el === root || /(auto|scroll)/.test(cs.overflowY) || /(auto|scroll)/.test(cs.overflowX);
    if (!scrollable) continue;
    const key = modalScrollKey(el, root, counts);
    if (el.scrollTop > 0 || el.scrollLeft > 0) saved.push({ key, top: el.scrollTop, left: el.scrollLeft });
  }
  return saved;
}
function restoreScrollState(root, saved) {
  if (!root || !saved || !saved.length) return;
  const nodes = [root, ...root.querySelectorAll('*')];
  const counts = new Map(); const map = new Map(saved.map(s => [s.key, s]));
  for (const el of nodes) {
    if (!(el instanceof HTMLElement)) continue;
    const cs = getComputedStyle(el);
    const scrollable = el === root || /(auto|scroll)/.test(cs.overflowY) || /(auto|scroll)/.test(cs.overflowX);
    if (!scrollable) continue;
    const key = modalScrollKey(el, root, counts);
    const pos = map.get(key);
    if (pos) { el.scrollTop = pos.top; el.scrollLeft = pos.left; }
  }
}
function renderModal(type) {
  const titles = { inventory: G.invTab === 'craft' ? '手搓制作' : '背包', tasks: '任务面板', tech: '科技树', blueprints: '蓝图库', help: '操作说明与系统介绍', settings: '设置' };
  $('modalTitle').textContent = titles[type] || '面板';
  $('modal')?.classList.toggle('inv-modal', type === 'inventory');
  const modalCard = document.querySelector('#modal .modal-card');
  modalCard?.classList.toggle('tech-modal-wide', type === 'tech');
  modalCard?.classList.toggle('inv-modal-compact', type === 'inventory');
  modalCard?.classList.toggle('task-modal', type === 'tasks');
  modalCard?.classList.toggle('help-modal', type === 'help');
  modalCard?.classList.toggle('settings-modal', type === 'settings');
  if (type !== 'inventory') { const st = $('invSideTabs'); if (st) st.innerHTML = ''; }
  const body = $('modalBody');
  const keepScroll = type === 'tech' ? null : captureScrollState(body);
  if (type === 'inventory') renderInventoryModal(body);
  else if (type === 'tasks') renderTasksModal(body);
  else if (type === 'tech') renderTechModal(body);
  else if (type === 'blueprints') renderBlueprintsModal(body);
  else if (type === 'help') renderHelpModal(body);
  else if (type === 'settings') renderSettingsModal(body);
  hydrateIcons(body);
  if (keepScroll) restoreScrollState(body, keepScroll);
  if (type === 'blueprints') drawAllBlueprintPreviews();
}
function invFilterValue() { const v = G.invFilter || 'all'; return INV_FILTERS.some(([k]) => k === v) ? v : 'all'; }
const INV_FILTERS = [['all', '全部'], ['raw', '原料'], ['material', '材料'], ['building', '建筑'], ['science', '科技包'], ['module', '模块'], ['tool', '枪械'], ['equipment', '护甲']];
function ingredientCountOf(p, item) {
  if (isCreative()) return 9999;
  if ((ITEMS[item]?.mag || 0) > 0) return (p?.magazines || []).filter(m => m.type === item && m.ammo > 0).length;
  return p?.inv?.[item] || 0;
}
function backpackViewHTML(p) {
  const f = invFilterValue();
  const invSearch = (G.invSearch || '').trim().toLowerCase();
  const creative = isCreative();
  const allInvEntries = creative
    ? Object.entries(ITEMS).filter(([, it]) => !it?.fluid).map(([k]) => [k, p.inv?.[k] || 9999])
    : Object.entries(p.inv || {});
  const matchesSearch = k => !invSearch || (ITEMS[k]?.name || k).toLowerCase().includes(invSearch) || k.toLowerCase().includes(invSearch);
  const invList = allInvEntries.filter(([k, v]) => v > 0 && (f === 'all' || ITEMS[k]?.cat === f) && matchesSearch(k)).sort((a, b) => (ITEMS[a[0]]?.cat || '').localeCompare(ITEMS[b[0]]?.cat || '') || (ITEMS[a[0]]?.name || '').localeCompare(ITEMS[b[0]]?.name || ''));
  return `<div class="inv-panel inv-single">
    <div class="inv-toolbar">
      <input id="invSearchInput" class="field-input sm-input" type="search" placeholder="搜索背包物品：名称或 ID…" value="${escapeHTML(G.invSearch || '')}">
      ${G.invSearch ? '<button class="btn sm inv-clear-btn" data-inv-clear-search>清空</button>' : ''}
    </div>
    <div class="modal-tabs inv-filter-tabs">${INV_FILTERS.map(([k, n]) => `<button class="modal-tab ${f === k ? 'active' : ''}" data-inv-filter="${k}">${n}</button>`).join('')}</div>
    <div class="inv-subhead"><span>物品</span></div><div class="inv-grid">${invList.length ? invList.map(([k, v]) => {
      const it = ITEMS[k]; let btn = '';
      if (it?.gun) btn = p.equippedWeapon === k ? '' : `<button class="btn xs" data-equip-weapon="${k}">装备</button>`;
      else if (it?.armor) btn = `<button class="btn xs ${p.armor === k ? 'primary' : ''}" data-equip-armor="${p.armor === k ? '' : k}">${p.armor === k ? '卸下' : '穿戴'}</button>`;
      else if (it?.usable) btn = (k === 'raw-fish' || k === 'repair-pack') ? `<button class="btn xs" data-use-item="${k}">使用</button>` : `<button class="btn xs" data-select-use="${k}">投掷/使用</button>`;
      else if (EQUIPMENT[k]) btn = `<button class="btn xs" data-equip-equipment="${k}">安装</button>`;
      return `<div class="inv-cell" title="${escapeHTML(it?.desc || '')}">${itemIconHTML(k, 30)}<div style="min-width:0;flex:1"><div class="ic-name">${escapeHTML(it?.name || k)}</div><div class="ic-num">×${creative ? '∞' : v}</div></div><div class="inv-actions">${btn}<button class="btn xs danger-ghost inv-drop-btn" data-drop-item="${escapeHTML(k)}" title="选择数量丢到地上（靠近会自动拾取）">丢</button></div></div>`;
    }).join('') : `<div class="empty-note">${invSearch ? `没有找到匹配「${escapeHTML(G.invSearch.trim())}」的物品` : '这个分类下没有物品'}</div>`}</div>
  </div>`;
}
function craftMaterialSig(p) {
  const inv = Object.keys(p?.inv || {}).sort().map(k => `${k}:${p.inv[k] || 0}`).join(',');
  const mags = (p?.magazines || []).reduce((acc, m) => { if (m.ammo > 0) acc[m.type] = (acc[m.type] || 0) + 1; return acc; }, {});
  const magSig = Object.keys(mags).sort().map(k => `${k}:${mags[k]}`).join(',');
  return `${inv}|${magSig}`;
}
function craftPanelHTML(p, queue) {
  const model = craftListModel(p);
  const listHTML = model.filtered.length
    ? model.filtered.map(r => craftRowHTML(r, p, model.canCraft(r))).join('')
    : `<div class="empty-note">没有匹配「${escapeHTML(G.craftSearch.trim())}」的手搓配方</div>`;
  return `<div class="inv-panel inv-single">
    <div class="inv-toolbar">
      <input id="craftSearchInput" class="field-input sm-input" type="search" placeholder="搜索手搓配方：名称、产物或原料…" value="${escapeHTML(G.craftSearch || '')}">
      ${G.craftSearch ? '<button class="btn sm inv-clear-btn" data-craft-clear-search>清空</button>' : ''}
    </div>
    ${craftCatTabsHTML()}
    <div class="craft-list">${listHTML}</div>
    ${queueBoxHTML(queue)}
  </div>`;
}
function transferViewHTML(ent) {
  const def = BUILDINGS[ent.type] || {};
  const isTomb = !!def.tombstone;
  const name = escapeHTML(def.name || '建筑');
  return `<div class="inv-transfer-context">
      <div><strong>${isTomb ? '墓碑存取' : '建筑存取'} · ${name}</strong> <span class="muted small">${isTomb ? '在独立背包界面搜索后点击「取出」或拖回右侧背包；墓碑不能存入物品' : '在独立背包界面搜索物品，点击「存入」或拖到左侧建筑；左侧物品点「取出」或拖回右侧背包'}</span></div>
      <button class="btn sm" data-inv-end-transfer>只查看背包</button>
    </div>
    <div class="storage-transfer-grid inv-transfer-grid">
      ${buildingStoragePaneHTML(ent, { dropZone: true, dragFrom: 'ent' })}
      ${transferBackpackPaneHTML(ent)}
    </div>`;
}
function renderInventoryModal(body) {
  const p = localPlayer(); if (!p) return;
  if (G.invTransferTarget && !modalTransferEntity()) G.invTransferTarget = null;
  const tab = G.invTab === 'craft' ? 'craft' : 'backpack';
  const transferEnt = modalTransferEntity();
  const queue = p.craftQueue || [];
  G._craftQueueSig = queue.map(j => j.recipe + ':' + j.count).join('|');
  const tabsHTML = `<div class="modal-tabs inv-main-tabs">
    <button class="modal-tab ${tab === 'backpack' ? 'active' : ''}" data-inv-tab="backpack">背包${transferEnt ? ` · 与「${escapeHTML(BUILDINGS[transferEnt.type]?.name || '建筑')}」存取` : ''}</button>
    <button class="modal-tab ${tab === 'craft' ? 'active' : ''}" data-inv-tab="craft">手搓制作${queue.length ? `（队列 ${queue.length}）` : ''}</button>
  </div>`;
  const side = $('invSideTabs'); if (side) side.innerHTML = tabsHTML;
  if (tab === 'craft') {
    G._craftInvSig = craftMaterialSig(p);
    body.innerHTML = `<div class="inv-content">${craftPanelHTML(p, queue)}</div>`;
    return;
  }
  body.innerHTML = `<div class="inv-content">${transferEnt ? transferViewHTML(transferEnt) : backpackViewHTML(p)}</div>`;
  if (transferEnt) {
    const pane = body.querySelector('.building-pane');
    if (pane) pane.dataset.liveSig = storagePaneLiveSig(transferEnt);
  }
}
const TECH_NODE_W = 172, TECH_NODE_H = 58, TECH_COL_GAP = 54, TECH_ROW_GAP = 10, TECH_PAD = 26;
let _techLayout = null;
function getTechLayout() {
  if (_techLayout) return _techLayout;
  const ids = Object.keys(TECHS).filter(id => TECHS[id]);
  const depth = new Map();
  const visiting = new Set();
  const calcDepth = (id) => {
    if (depth.has(id)) return depth.get(id);
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let d = 0;
    for (const q of TECHS[id]?.prereq || []) if (TECHS[q]) d = Math.max(d, calcDepth(q) + 1);
    visiting.delete(id);
    depth.set(id, d);
    return d;
  };
  for (const id of ids) calcDepth(id);
  const maxDepth = Math.max(0, ...ids.map(id => depth.get(id) || 0));
  const cols = Array.from({ length: maxDepth + 1 }, () => []);
  for (const id of ids) cols[depth.get(id) || 0].push(id);
  const rowY = new Map();
  for (let d = 0; d <= maxDepth; d++) {
    const col = cols[d];
    const meanParentY = (id) => {
      const ps = (TECHS[id].prereq || []).filter(q => rowY.has(q));
      return ps.length ? ps.reduce((s, q) => s + rowY.get(q), 0) / ps.length : 0;
    };
    col.sort((a, b) => (meanParentY(a) - meanParentY(b)) || String(TECHS[a].name).localeCompare(String(TECHS[b].name), 'zh'));
    col.forEach((id, i) => rowY.set(id, TECH_PAD + i * (TECH_NODE_H + TECH_ROW_GAP)));
  }
  const maxRows = Math.max(1, ...cols.map(c => c.length));
  const width = TECH_PAD * 2 + (maxDepth + 1) * TECH_NODE_W + maxDepth * TECH_COL_GAP;
  const height = TECH_PAD * 2 + maxRows * TECH_NODE_H + (maxRows - 1) * TECH_ROW_GAP;
  const nodes = new Map();
  for (let d = 0; d <= maxDepth; d++) for (const id of cols[d]) {
    nodes.set(id, { id, depth: d, x: TECH_PAD + d * (TECH_NODE_W + TECH_COL_GAP), y: rowY.get(id) });
  }
  _techLayout = { nodes, width, height, maxDepth };
  return _techLayout;
}
function techWirePath(a, b) {
  const x1 = a.x + TECH_NODE_W, y1 = a.y + TECH_NODE_H / 2;
  const x2 = b.x, y2 = b.y + TECH_NODE_H / 2;
  const curve = Math.max(26, (x2 - x1) * 0.55);
  return `M ${x1} ${y1} C ${x1 + curve} ${y1}, ${x2 - curve} ${y2}, ${x2} ${y2}`;
}
function renderTechModal(body) {
  if (G._techPanCleanup) { G._techPanCleanup(); G._techPanCleanup = null; }
  const st = G.state, completed = st.research.completed || [], current = st.research.current, queue = st.research.queue || [];
  const curTech = current ? TECHS[current] : null;
  const p = localPlayer();
  const oldWrap = body.querySelector('#techTreeWrap');
  const savedScroll = G._techScroll || (oldWrap ? { left: oldWrap.scrollLeft, top: oldWrap.scrollTop } : null);
  let top = `<div class="tech-top"><div><div class="muted small">当前研究</div><div class="t-name">${curTech ? escapeHTML(curTech.name) : (st.creative ? '创造模式 · 全部科技已解锁' : '未选择科技')}</div></div>`;
  if (curTech) top += `<div class="t-bar"><div style="width:${clamp(st.research.progress / curTech.time * 100, 0, 100)}%"></div></div><div>${(st.research.progress || 0).toFixed(1)} / ${curTech.time} 秒</div><span class="tech-top-actions"><button class="btn sm danger-ghost" data-cancel-current>取消当前研究</button>${queue.length ? `<button class="btn sm danger-ghost" data-cancel-queue>取消最后一项排队</button><button class="btn sm danger-ghost" data-clear-research>清空队列</button>` : ''}</span>`;
  else if (queue.length) top += `<span class="tech-top-actions"><button class="btn sm danger-ghost" data-clear-research>清空队列</button></span>`;
  top += `</div>`;
  if (queue.length) top += `<div class="muted small" style="margin:-6px 0 12px">排队中：${queue.map(q => escapeHTML(TECHS[q]?.name || q)).join(' → ')}</div>`;
  const search = (G.techSearch || '').trim().toLowerCase();
  const filter = G.techFilter || 'all';
  const totalTechs = Object.keys(TECHS).length;
  const allRows = Object.values(TECHS).map(t => {
    const done = completed.includes(t.id), isCur = current === t.id, isQueued = queue.includes(t.id);
    const prereqOk = (t.prereq || []).every(q => completed.includes(q));
    const stateKey = done ? 'done' : isCur ? 'current' : isQueued ? 'queued' : t.trigger ? 'trigger' : prereqOk ? 'available' : 'locked';
    return { t, done, isCur, isQueued, prereqOk, stateKey };
  });
  const rowMap = new Map(allRows.map(r => [r.t.id, r]));
  const rows = allRows.filter(r => {
    if (filter === 'available' && !(r.stateKey === 'available' || r.stateKey === 'current' || r.stateKey === 'queued')) return false;
    if (filter === 'done' && !r.done) return false;
    if (filter === 'trigger' && !r.t.trigger) return false;
    if (filter === 'researchable' && (r.done || r.t.trigger || !r.prereqOk)) return false;
    if (search) {
      const hay = `${r.t.name} ${r.t.id} ${r.t.desc || ''} ${(r.t.unlock || []).map(x => RECIPES[x]?.name || x).join(' ')}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  }).sort((a, b) => {
    const rank = { current: 0, queued: 1, available: 2, trigger: 3, done: 4, locked: 5 };
    return (rank[a.stateKey] - rank[b.stateKey]) || a.t.name.localeCompare(b.t.name, 'zh');
  });
  const matchIds = new Set(rows.map(r => r.t.id));
  const filterActive = filter !== 'all' || !!search;
  const doneCount = completed.length;
  const zoom = clamp(Number(G.techZoom) || 0.85, 0.55, 1.4);
  const toolbar = `<div class="tech-toolbar"><input id="techSearchInput" class="field-input sm-input" type="search" placeholder="搜索科技名称、解锁物品…" value="${escapeHTML(G.techSearch || '')}">
    <div class="modal-tabs">${[['all', '全部'], ['available', '进行中/可研究'], ['trigger', '触发自动解锁'], ['done', '已完成']].map(([k, n]) => `<button class="modal-tab ${filter === k ? 'active' : ''}" data-tech-filter="${k}">${n}</button>`).join('')}</div>
    <span class="muted small">已完成 ${doneCount}/${totalTechs} · 显示 ${rows.length} 项</span>
    <span class="tech-zoom-row"><button class="btn xs" data-tech-zoom="-0.1" title="缩小科技树">－</button><span class="muted small">${Math.round(zoom * 100)}%</span><button class="btn xs" data-tech-zoom="0.1" title="放大科技树">＋</button><button class="btn xs" data-tech-center title="把当前研究或选中的科技移到画面中央">定位当前</button></span></div>`;
  const startId = TECHS['electronics'] ? 'electronics' : (Object.keys(TECHS).find(id => !(TECHS[id].prereq || []).length) || Object.keys(TECHS)[0]);
  let selId = G.techSelected && TECHS[G.techSelected] ? G.techSelected : (current && TECHS[current] ? current : startId);
  const layout = getTechLayout();
  const wireHtml = [];
  for (const id of Object.keys(TECHS)) {
    const t = TECHS[id]; const cn = layout.nodes.get(id); if (!cn) continue;
    for (const q of t.prereq || []) {
      const pn = layout.nodes.get(q); if (!pn) continue;
      const child = rowMap.get(id), parent = rowMap.get(q);
      const cls = ['tech-wire'];
      if (filterActive && !(matchIds.has(id) && matchIds.has(q))) cls.push('tech-dim');
      if (selId === id || selId === q) cls.push('hot');
      if (parent?.done) cls.push('done'); else if (child?.done) cls.push('done'); else if (child?.isCur) cls.push('current'); else if (child?.stateKey === 'available' || child?.stateKey === 'queued') cls.push('available');
      wireHtml.push(`<path class="${cls.join(' ')}" data-from="${q}" data-to="${id}" d="${techWirePath(pn, cn)}"/>`);
    }
  }
  const nodeHtml = [];
  for (const [id, n] of layout.nodes) {
    const t = TECHS[id]; const r = rowMap.get(id); if (!r) continue;
    const { done, isCur, isQueued, prereqOk } = r;
    const cls = done ? 'done' : isCur ? 'current' : isQueued ? 'queued' : t.trigger ? 'triggered' : prereqOk ? '' : 'locked';
    const badge = done ? '<span class="tech-badge done">已完成</span>' : isCur ? '<span class="tech-badge current">研究中</span>' : isQueued ? '<span class="tech-badge queued">排队中</span>' : t.trigger ? `<span class="tech-badge trigger">${triggerMetClient(t) ? '条件已满足' : '条件解锁'}</span>` : prereqOk ? '<span class="tech-badge">可研究</span>' : '<span class="tech-badge">未解锁</span>';
    const prereqNames = (t.prereq || []).map(q => TECHS[q]?.name || q);
    const prereqLine = prereqNames.length ? `前置：${prereqNames.join('、')}` : '起始科技';
    const dim = filterActive && !matchIds.has(id) ? ' tech-dim' : '';
    const selected = id === selId ? ' selected' : '';
    const quickBtn = !done && !isCur && !isQueued && !t.trigger ? `<button class="tech-quick-btn" data-research="${t.id}" ${prereqOk ? '' : 'disabled'} tabindex="-1" aria-hidden="true">${current ? '加入研究队列' : '开始研究'}</button>` : '';
    nodeHtml.push(`<div class="tech-card tech-node ${cls}${selected}${dim}" data-tech="${id}" style="left:${n.x}px;top:${n.y}px" title="${escapeHTML(t.name)}：${escapeHTML(t.desc || '')}">
      <div class="tech-node-head"><span class="tech-node-name">${escapeHTML(t.name)}</span>${badge}</div>
      <div class="tech-node-prereq">${escapeHTML(prereqLine)}</div>${quickBtn}</div>`);
  }
  const selT = TECHS[selId], selRow = rowMap.get(selId) || { t: selT, done: false, isCur: false, isQueued: false, prereqOk: false };
  const selDue = (selT.prereq || []).every(q => completed.includes(q));
  const selBadge = selRow.done ? '<span class="tech-badge done">已完成</span>' : selRow.isCur ? '<span class="tech-badge current">研究中</span>' : selRow.isQueued ? '<span class="tech-badge queued">排队中</span>' : selT.trigger ? `<span class="tech-badge trigger">${triggerMetClient(selT) ? '条件已满足' : '条件达标自动解锁'}</span>` : selDue ? '<span class="tech-badge">可研究</span>' : '<span class="tech-badge">未解锁</span>';
  const selCost = Object.entries(selT.unitCost || selT.cost || {}).map(([k, v]) => { const have = p?.inv?.[k] || 0; const total = selT.cost?.[k] ?? v; return `<span class="tech-cost-item" title="每周期消耗 ${v} 个，共需 ${total} 个；背包里有 ${have} 个">${itemIconHTML(k, 20)}<span>${escapeHTML(ITEMS[k]?.name || k)} ×${total}</span></span>`; }).join('');
  const selUnlocks = (selT.unlock || []).map(r => RECIPES[r]?.name || r).join('、');
  const selDescRaw = selT.desc || '';
  const selDesc = selUnlocks && selDescRaw === `完成研究后解锁：${selUnlocks}。` ? '' : selDescRaw;
  let selBtn = '';
  if (!selRow.done && !selRow.isCur && !selRow.isQueued) {
    if (selT.trigger) selBtn = `<span class="muted small">满足条件后自动完成，不占用研究中心。</span>`;
    else selBtn = `<button class="btn sm ${selDue ? 'primary' : ''}" data-research="${selT.id}" ${selDue ? '' : 'disabled'}>${current ? '加入研究队列' : '开始研究'}</button>`;
  } else if (selRow.isCur) selBtn = `<span class="muted small">正在研究中；把所需科技包用机械臂送入研究中心。</span><button class="btn sm danger-ghost" data-cancel-current>取消当前研究</button>`;
  else if (selRow.isQueued) selBtn = `<span class="muted small">已加入队列，等待前面的研究完成。</span><button class="btn sm danger-ghost" data-cancel-tech="${selT.id}">取消排队</button>`;
  else if (selRow.done) selBtn = `<span class="muted small">已解锁：${escapeHTML(selUnlocks || '功能升级/触发项')}</span>`;
  const selPrereq = (selT.prereq || []).length ? `<div class="tech-detail-block"><div class="tech-detail-label">前置科技</div><div class="tech-prereq-tags">${selT.prereq.map(q => `<span class="tech-prereq-tag ${completed.includes(q) ? 'done' : ''}">${escapeHTML(TECHS[q]?.name || q)}</span>`).join('')}</div></div>` : '<div class="tech-detail-block"><div class="tech-detail-label">前置科技</div><div class="muted small">无，起始科技</div></div>';
  const detailHtml = `<aside class="tech-detail" id="techDetail">
    <div class="tech-detail-head"><h3>${escapeHTML(selT.name)}</h3>${selBadge}</div>
    ${selDesc ? `<div class="tech-desc">${escapeHTML(selDesc)}</div>` : ''}
    ${selPrereq}
    ${selCost ? `<div class="tech-detail-block"><div class="tech-detail-label">研究成本</div><div class="tech-cost">${selCost}</div></div>` : ''}
    ${selUnlocks ? `<div class="tech-detail-block"><div class="tech-detail-label">解锁内容</div><div class="tech-unlocks">${escapeHTML(selUnlocks)}</div></div>` : ''}
    <div class="tech-btn-row">${selBtn}</div>
  </aside>`;
  body.innerHTML = `${top}${toolbar}<div class="tech-layout">
    <div class="tech-tree-wrap" id="techTreeWrap">
      <div class="tech-tree-stage" style="width:${Math.round(layout.width * zoom)}px;height:${Math.round(layout.height * zoom)}px">
        <div class="tech-tree-canvas" style="width:${layout.width}px;height:${layout.height}px;transform:scale(${zoom})">
          <svg class="tech-wires" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" aria-hidden="true">${wireHtml.join('')}</svg>
          ${nodeHtml.join('')}
        </div>
      </div>
    </div>
    ${detailHtml}
  </div>`;
  const wrap = $('techTreeWrap');
  if (!wrap) return;
  const jumpTarget = G._techJump ? (rows[0]?.t.id || null) : null;
  const centerTarget = G._techCenterTo || jumpTarget || null;
  G._techCenterTo = null; G._techJump = false;
  if (savedScroll) { wrap.scrollLeft = savedScroll.left; wrap.scrollTop = savedScroll.top; }
  const centerOn = (id) => {
    const el = wrap.querySelector(`.tech-node[data-tech="${id}"]`); if (!el) return;
    wrap.scrollLeft = Math.max(0, el.offsetLeft * zoom - wrap.clientWidth / 2 + TECH_NODE_W * zoom / 2);
    wrap.scrollTop = Math.max(0, el.offsetTop * zoom - wrap.clientHeight / 2 + TECH_NODE_H * zoom / 2);
  };
  if (centerTarget) requestAnimationFrame(() => { if (wrap.isConnected) centerOn(centerTarget); });
  wrap.addEventListener('scroll', () => { G._techScroll = { left: wrap.scrollLeft, top: wrap.scrollTop }; }, { passive: true });
  let drag = null;
  const onDown = (e) => { if (e.button !== 0 || e.target.closest('.tech-node')) return; drag = { x: e.clientX, y: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop, moved: false }; wrap.classList.add('dragging'); };
  const onMove = (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; wrap.scrollLeft = drag.sl - dx; wrap.scrollTop = drag.st - dy; };
  const onUp = () => { if (drag && drag.moved) G._techSuppressClick = Date.now(); drag = null; wrap.classList.remove('dragging'); };
  wrap.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  G._techPanCleanup = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  // 科技弹窗主体不滚动（滚动由树区/详情区各自承担），防止浏览器自动滚动把顶部“当前研究”裁掉
  body.scrollTop = 0; body.scrollLeft = 0;
  requestAnimationFrame(() => { if (body.isConnected && G.modal === 'tech') { body.scrollTop = 0; body.scrollLeft = 0; } });
}
function triggerMetClient(t) {
  const st = G.state; const tr = t?.trigger; if (!tr) return false;
  if (tr.type === 'craft-item') return (st.craftCounts?.[tr.item] || 0) >= (tr.count || 1);
  if (tr.type === 'mine-entity') return ((st.minedEntities?.[tr.entity] || st.minedEntities?.[tr.item]) || 0) >= (tr.count || 1);
  if (tr.type === 'send-item-to-orbit') return (st.minedEntities?.['orbit:' + tr.item] || 0) >= (tr.count || 1);
  return false;
}
function bpFavSet() {
  try { return new Set(JSON.parse(localStorage.getItem('sf_bp_favs') || '[]')); } catch (e) { return new Set(); }
}
function bpToggleFav(key) {
  const set = bpFavSet();
  if (set.has(key)) set.delete(key); else set.add(key);
  try { localStorage.setItem('sf_bp_favs', JSON.stringify([...set])); } catch (e) { /* ignore */ }
}
function bpRecentList() {
  try { const a = JSON.parse(localStorage.getItem('sf_bp_recent') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function bpTouchRecent(key) {
  const list = bpRecentList().filter(k => k !== key);
  list.unshift(key);
  try { localStorage.setItem('sf_bp_recent', JSON.stringify(list.slice(0, 24))); } catch (e) { /* ignore */ }
}
function bpCatalogRecords() { return G._bpCatalog?.records || []; }
async function ensureBpCatalog() {
  if (G._bpCatalog || G._bpCatalogLoading) return;
  G._bpCatalogLoading = true;
  try {
    const r = await fetch('data/blueprint-library.json', { cache: 'no-cache' });
    if (r.ok) G._bpCatalog = await r.json();
  } catch (e) { console.warn('load blueprint library failed', e); }
  finally {
    G._bpCatalogLoading = false;
    if (G.modal === 'blueprints' && G.bpTab === 'library') { renderBlueprintsModal($('modalBody')); hydrateIcons($('modalBody')); }
  }
}
function renderBlueprintsModal(body) {
  const st = G.state, bps = Object.values(st.blueprints || {});
  const favs = bpFavSet(), recents = bpRecentList();
  const tab = G.bpTab || 'mine';
  const filter = G.bpFilter || 'all';
  const tabsHTML = `<div class="modal-tabs bp-tabs">
    <button class="modal-tab ${tab === 'mine' ? 'active' : ''}" data-bp-tab="mine">我的蓝图 (${bps.length})</button>
    <button class="modal-tab ${tab === 'library' ? 'active' : ''}" data-bp-tab="library">官方蓝图库 (${bpCatalogRecords().length || '48'})</button>
    <span class="bp-tab-spacer"></span>
    <button class="modal-tab ${filter === 'all' ? 'active' : ''}" data-bp-filter="all">全部</button>
    <button class="modal-tab ${filter === 'fav' ? 'active' : ''}" data-bp-filter="fav">★ 收藏</button>
    <button class="modal-tab ${filter === 'recent' ? 'active' : ''}" data-bp-filter="recent">最近使用</button>
  </div>`;
  let list = '';
  if (tab === 'mine') {
    let items = bps.map(bp => {
      const key = 'own:' + bp.name, fav = favs.has(key), recent = recents.includes(key);
      return `<div class="bp-card ${fav ? 'fav' : ''}">
        <canvas class="bp-preview" data-bp-preview="${bp.id}" width="440" height="192"></canvas>
        <div class="bp-name">${fav ? '★ ' : ''}${escapeHTML(bp.name)}${recent ? ' <span class="bp-recent-tag">最近</span>' : ''}</div>
        <div class="bp-meta">${bp.w} × ${bp.h} 格 · ${bp.entities.length} 个建筑</div>
        <div class="bp-actions">
          <button class="btn sm primary" data-bp-place="${bp.id}">放置蓝图</button>
          <button class="btn sm" data-bp-instant="${bp.id}">直接建造</button>
          <button class="btn sm" data-bp-auto="${bp.id}">自动施工</button>
          <button class="btn sm" data-bp-fav="${escapeHTML(key)}" data-bp-fav-kind="own">${fav ? '★ 已收藏' : '☆ 收藏'}</button>
          <button class="btn sm" data-bp-share="${bp.id}">分享码</button>
          <button class="btn sm danger-ghost" data-bp-delete="${bp.id}">删除</button>
        </div>
      </div>`;
    });
    if (filter === 'fav') items = items.filter(s => s.includes('bp-card fav'));
    if (filter === 'recent') items = items.filter(s => s.includes('bp-recent-tag'));
    list = items.length ? `<div class="bp-list">${items.join('')}</div>` : `<div class="empty-note">${filter === 'all' ? '还没有蓝图。' : '这个筛选条件下还没有蓝图。'}</div>`;
  } else {
    ensureBpCatalog();
    let records = bpCatalogRecords();
    if (!G._bpCatalog) {
      list = '<div class="empty-note">正在加载官方蓝图库…</div>';
    } else {
      if (filter === 'fav') records = records.filter(r => favs.has('cat:' + r.id));
      else if (filter === 'recent') records = records.filter(r => recents.includes('cat:' + r.id)).sort((a, b) => recents.indexOf('cat:' + a.id) - recents.indexOf('cat:' + b.id));
      else if (filter !== 'all' && ['前期', '中期', '后期'].includes(filter)) records = records.filter(r => r.stage === filter);
      list = records.length ? `<div class="bp-list">${records.map(r => {
        const key = 'cat:' + r.id, fav = favs.has(key), recent = recents.includes(key);
        return `<div class="bp-card ${fav ? 'fav' : ''}">
          <canvas class="bp-preview" data-bp-catalog="${escapeHTML(r.id)}" width="440" height="192"></canvas>
          <div class="bp-name">${fav ? '★ ' : ''}${escapeHTML(r.name)}${recent ? ' <span class="bp-recent-tag">最近</span>' : ''}</div>
          <div class="bp-meta">${escapeHTML(r.stage || '')} · ${r.w} × ${r.h} 格 · ${r.bp?.entities?.length || 0} 个建筑</div>
          <div class="bp-meta bp-summary">${escapeHTML(r.summary || '')}</div>
          <div class="bp-actions">
            <button class="btn sm primary" data-bp-import-current="${escapeHTML(r.id)}">一键导入当前存档</button>
            <button class="btn sm" data-bp-fav="${escapeHTML(key)}" data-bp-fav-kind="cat">${fav ? '★ 已收藏' : '☆ 收藏'}</button>
          </div>
        </div>`;
      }).join('')}</div>` : '<div class="empty-note">这个筛选条件下没有官方蓝图。</div>';
    }
  }
  const stageRow = tab === 'library' ? `<div class="bp-stage-row">${['all', '前期', '中期', '后期'].map(s => `<button class="btn sm ${filter === s ? 'primary' : ''}" data-bp-filter="${s}">${s === 'all' ? '全部阶段' : s}</button>`).join('')}</div>` : '';
  body.innerHTML = `<div class="bp-share-row"><input id="bpCodeInput" maxlength="19" placeholder="输入别人的蓝图码，如 abcd-efgh-ijkl-mnop" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button class="btn accent" data-bp-import>导入蓝图码</button></div>
    ${tabsHTML}${stageRow}
    <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap"><button class="btn primary" data-bp-capture>框选保存蓝图</button></div>${list}`;
  const bpCodeInput = $('bpCodeInput');
  if (bpCodeInput) {
    bpCodeInput.addEventListener('blur', () => { bpCodeInput.value = sanitizeShareCode(bpCodeInput.value); });
    bpCodeInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); importBlueprintCodeFromInput(); } });
  }
  drawAllBlueprintPreviews();
}
const _bpIconCanvasCache = new Map();
function bpItemIconCanvas(itemId) {
  let c = _bpIconCanvasCache.get(itemId);
  if (!c) {
    c = document.createElement('canvas');
    drawItemIcon(c, itemId, 48);
    _bpIconCanvasCache.set(itemId, c);
  }
  return c;
}
function drawBlueprintPreview(canvas, bp) {
  const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#0a121a'; ctx.fillRect(0, 0, w, h);
  // 每个格子限制在合适大小，格子里画建筑原本的物品图标（不再是纯色方块）
  const pad = 8, maxCell = 60;
  const bsz = blueprintSize(bp), bw = bsz.w, bh = bsz.h;
  const scale = Math.min(maxCell, (w - pad * 2) / bw, (h - pad * 2) / bh);
  const gridW = bw * scale, gridH = bh * scale;
  const ox = Math.round((w - gridW) / 2), oy = Math.round((h - gridH) / 2);
  ctx.fillStyle = 'rgba(20,34,46,.55)'; ctx.fillRect(ox, oy, gridW, gridH);
  ctx.strokeStyle = 'rgba(130,180,220,.18)'; ctx.lineWidth = 1;
  for (let x = 0; x <= bw; x++) { ctx.beginPath(); ctx.moveTo(ox + x * scale, oy); ctx.lineTo(ox + x * scale, oy + gridH); ctx.stroke(); }
  for (let y = 0; y <= bh; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * scale); ctx.lineTo(ox + gridW, oy + y * scale); ctx.stroke(); }
  ctx.imageSmoothingEnabled = true;
  for (const be of bp.entities) {
    const def = BUILDINGS[be.type]; if (!def) continue;
    const f = footprintOf(be);
    const cx = ox + (be.dx + f.w / 2) * scale, cy = oy + (be.dy + f.h / 2) * scale;
    const s = Math.max(4, Math.min(scale * Math.min(f.w, f.h) - 2, 54));
    const icon = bpItemIconCanvas(def.item);
    if (icon) ctx.drawImage(icon, cx - s / 2, cy - s / 2, s, s);
    else {
      ctx.fillStyle = ITEMS[def.item]?.color || '#7fb6df';
      ctx.fillRect(ox + be.dx * scale + 1, oy + be.dy * scale + 1, Math.max(2, f.w * scale - 2), Math.max(2, f.h * scale - 2));
    }
  }
}
function startBlueprintAuto(id) {
  const bp = G.state?.blueprints?.[id];
  if (!bp) { toast('蓝图不存在', 'warn'); return; }
  bpTouchRecent('own:' + bp.name);
  action({ type: 'auto-build-blueprint', id: bp.id });
  playSound('click');
  closeModal();
  clearSelection();
}
function drawAllBlueprintPreviews() {
  document.querySelectorAll('canvas[data-bp-preview]').forEach(c => { const bp = G.state.blueprints?.[c.dataset.bpPreview]; if (bp) drawBlueprintPreview(c, bp); });
  document.querySelectorAll('canvas[data-bp-catalog]').forEach(c => {
    const rec = bpCatalogRecords().find(r => r.id === c.dataset.bpCatalog);
    if (rec) drawBlueprintPreview(c, rec.bp);
  });
}
function collectDiagnosticsText() {
  const ver = document.querySelector('meta[name="app-version"]')?.content || '未知版本';
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
  const st = G.state;
  const mem = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(1)} MB / ${(performance.memory.jsHeapSizeLimit / 1048576).toFixed(0)} MB` : '未知';
  const lines = [
    '【星核工厂 问题反馈】',
    `版本：${ver}`,
    `时间：${new Date().toLocaleString()}`,
    `设备：${navigator.platform || '未知'} · ${navigator.userAgent}`,
    `屏幕：${window.screen?.width || 0}×${window.screen?.height || 0} @${window.devicePixelRatio || 1}x · 窗口 ${window.innerWidth}×${window.innerHeight} · 方向 ${Math.abs(window.orientation || 0) === 90 ? '横屏' : '竖屏'}`,
    `系统语言：${navigator.language || '未知'} · 在线：${navigator.onLine ? '是' : '否'}`,
    `网络：${conn.effectiveType || '未知'} · 下行 ${conn.downlink ?? '未知'} Mbps · RTT ${conn.rtt ?? '未知'} ms · 联机模式 ${G.netMode || (G.p2p ? 'P2P' : '本地/服务器')}`,
    `性能：FPS ${Math.round(G.fps || 0)} · 画质 ${localStorage.getItem('sf_quality') || 'high'} · HUD ${G.hudTier || 'standard'} · 内存 ${mem}`,
    `存档：${st ? `建筑 ${Object.keys(st.entities || {}).length} · 机器人 ${(st.bots || []).length} · 敌人 ${(st.enemies || []).length} · 玩家 ${Object.keys(st.players || {}).length}` : '未进入游戏'}`,
    '问题描述：（请在这里补充你遇到的问题、操作步骤和期望结果）'
  ];
  return lines.join('\n');
}
function copyTextFallback(text, okMsg) {
  const done = () => toast(okMsg || '已复制', 'good');
  const fallback = () => {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      if (ok) done(); else toast('复制失败，请长按文本框手动复制', 'warn');
    } catch (e) { toast('复制失败，请长按文本框手动复制', 'warn'); }
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
  else fallback();
}
function renderSettingsModal(body) {
  const q = G.quality || localStorage.getItem('sf_quality') || 'high';
  const volPct = Math.round(clamp(Number(G.soundVolume) || 0, 0, 1) * 100);
  const groups = [...new Set(KEY_ACTIONS.map(a => a.group))];
  const captureAction = G.keyCapture ? KEY_ACTIONS.find(a => a.id === G.keyCapture) : null;
  const keyRows = groups.map(group => `
    <div class="keybind-group">
      <div class="keybind-group-title">${group}</div>
      ${KEY_ACTIONS.filter(a => a.group === group).map(a => {
        const capturing = G.keyCapture === a.id;
        return `<div class="keybind-row${capturing ? ' capturing' : ''}">
          <span class="keybind-name">${a.label}</span>
          <button type="button" class="keybind-key${capturing ? ' capturing' : ''}" data-key-rebind="${a.id}">${capturing ? '按下新键…' : (a.alt ? 'Alt+' : '') + keyName(G.keybinds[a.id])}</button>
        </div>`;
      }).join('')}
    </div>`).join('');
  body.innerHTML = `<div class="settings-layout">
    <div class="settings-side">
      <section class="settings-card">
        <div class="settings-card-head"><h4>声音</h4><span class="settings-card-note">实时合成音效</span></div>
        <div class="settings-row">
          <div><div class="settings-row-title">开启音效</div><div class="settings-row-sub">关闭后所有按钮、建造与战斗音效静音</div></div>
          <label class="settings-switch"><input type="checkbox" id="soundToggle" ${G.soundOn ? 'checked' : ''}><span class="settings-switch-track"><i></i></span></label>
        </div>
        <div class="settings-row settings-row-range">
          <div class="settings-row-line"><span class="settings-row-title">音量</span><span class="settings-range-value" id="soundVolText">${volPct}%</span></div>
          <input type="range" id="soundRange" min="0" max="1" step="0.05" value="${G.soundVolume}" aria-label="音效音量">
        </div>
      </section>
      <section class="settings-card">
        <div class="settings-card-head"><h4>画质</h4></div>
        <div class="settings-row settings-row-quality">
          <select id="qualitySelect" class="settings-select" aria-label="画质档位">
            <option value="high" ${q !== 'low' ? 'selected' : ''}>高画质</option>
            <option value="low" ${q === 'low' ? 'selected' : ''}>低画质</option>
          </select>
          <div class="settings-row-sub" id="qualityDesc">${q === 'low' ? '关闭烟雾、传送带箭头与机器动画，降低地形缓存和显存占用。' : '保留完整动画、烟雾与高分辨率地形，画面更细腻。'}</div>
        </div>
      </section>
    </div>
    <section class="settings-card settings-keys-card">
      <div class="settings-card-head">
        <div><h4>键位</h4><span class="settings-capture-hint">${captureAction ? `正在设置「${captureAction.label}」：请按下新按键，Esc 取消` : '点击按键后按下新键；与已有键位冲突时会自动互换'}</span></div>
        <button type="button" class="btn sm" data-key-reset-all>恢复默认</button>
      </div>
      <div class="keybind-groups">${keyRows}</div>
    </section>
  </div>`;
}
function renderHelpModal(body) {
  body.innerHTML = `<div class="help-grid">
    <div class="help-card"><h4>基本操作</h4><ul>
      <li><b>操作：</b>以下为默认键位，点击顶栏「设置」可自定义全部键位。</li>
      <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 或方向键移动，镜头自动跟随角色。</li>
      <li><kbd>R</kbd> 顺时针旋转、<kbd>Shift</kbd>+<kbd>R</kbd> 逆时针旋转待放置建筑或鼠标下的已放置建筑；<kbd>H</kbd>/<kbd>V</kbd> 水平/垂直翻转待放置建筑、鼠标下的已放置建筑，或翻转手持蓝图的整张布局。手持蓝图时 <kbd>H</kbd>/<kbd>V</kbd> 也会分别开关水平/垂直翻转。</li>
      <li><kbd>Q</kbd> 拾取鼠标下的建筑类型；<kbd>F</kbd> 拾取鼠标下的地面物品或传送带上的物品，按住可连续拾取（地面整组拾取、传送带每次 1 个）；<kbd>Z</kbd> 把当前手持的 1 个物品放进鼠标下的传送带/机器/箱子，或放到空地。</li>
      <li><kbd>Tab</kbd> 进入附近载具 / 离开当前载具。</li>
      <li><b>传送带弯道：</b>手持传送带时按 <kbd>C</kbd> 或点击建造栏“弯道”按钮，在直行 → 左拐 → 右拐之间切换；传送带不会随相邻线路自动拐弯，必须玩家先选好形状再放置，放下后形状不可更改（旋转只改朝向）。</li>
      <li><b>原版侧向并入：</b>直行传送带保持直行不变，左右两侧垂直方向的来料可以直接并入靠来料一侧的轨道（两条侧轨可同时并入、互不争轨）；迎面撞入、弯道侧面、分流器侧面和地下入口侧面不接收并入，仍按各自入口方向交接。</li>
      <li>左键：放置建筑 / 选择建筑打开右侧面板 / 对矿脉长按手动采集 / 对空地开火。</li>
      <li>右键：拆除鼠标下的建筑并回收；没有建筑时取消当前选择。</li>
      <li><b>快速转移：</b>鼠标指向建筑、不打开面板时，<kbd>Ctrl</kbd>+左键从建筑里取出 <b>1 个</b>成品或内部物品（炉子/机器成品、箱子/载具/研究中心/炮塔内物品），按住拖动可连续扫过一排建筑、每台各取 1 个；<kbd>Ctrl</kbd>+右键从背包自动选燃料（煤炭优先），每次只给炉子、锅炉、热能采矿机、热能机械臂放 <b>1 个</b>燃料，按住拖动可连续给一排建筑各放 1 个。</li>
      <li><kbd>空格</kbd>：携带手枪时朝鼠标方向连续射击；每发消耗当前弹匣 1 发子弹，弹匣打空后自动换下一个弹匣。</li>
      <li>滚轮缩放；<kbd>M</kbd> 打开放大的星球地图（再次按 M 或 Esc 关闭）；大地图支持滚轮/按钮缩放、双指捏合缩放、拖动平移；点击右下角小地图或“放大地图”按钮可直接打开放大地图。</li>
      <li><kbd>E</kbd> 打开独立背包界面（「背包」与「手搓制作」两个页签，均支持搜索），<kbd>J</kbd> 任务面板，<kbd>T</kbd> 科技树，<kbd>B</kbd> 蓝图库，<kbd>Enter</kbd> 聊天，<kbd>Esc</kbd> 关闭/取消；操作说明请点击顶栏「说明」按钮打开。</li>
      <li><b>电路接线：</b><kbd>Alt</kbd>+<kbd>G</kbd> 进入绿线模式，<kbd>Alt</kbd>+<kbd>R</kbd> 进入红线模式（也可点工具栏按钮）；本作电力线自动成网，<kbd>Alt</kbd>+<kbd>C</kbd> 铜线无需手动连接。</li>
      <li><b>丢物品：</b>背包里每件物品和每个弹匣右侧都有“丢”按钮，点击后会把整组物品或该弹匣丢到角色面前的地上；走近物品会自动拾取，弹匣会保留剩余子弹数。</li>
      <li><b>触屏：</b>左下角虚拟摇杆移动；点击或拖动场景瞄准、交互、采集与放置；右下按钮组提供“交互、拆除、旋转、取消、开火”与“弯道”（手持传送带时切换直行/左拐/右拐）。开火按钮会自动瞄准附近最近的虫族，没有目标时朝最后点击方向射击。</li>
    </ul></div>
    <div class="help-card"><h4>自动化核心流程</h4><ul>
      <li><b>采矿：</b>热能/电动采矿机放在矿脉上，黄箭头朝向的整条正面外沿都能接料：2×2 热能采矿机正面上下 2 格都有效，3×3 电动采矿机正面 3 格都有效，任意一格放传送带/箱子/炉子即可，矿石会优先送入能接收的容器（也可掉在地面）；悬停、选中或放置预览时会用黄色虚框标出整条可接料外沿。外沿容器都装满/不匹配或地面矿堆全满时停工。采矿机没有内部矿物槽，不能用机械臂或手从里面取矿。</li>
      <li><b>传送带：</b>每条传送带分为上、下两条独立轨道，每轨每格最多 4 件、整格最多 8 件；采矿机和玩家手动投料会自动交替投放到两轨，机械臂固定投放到远离自身的一侧轨道（同向/反向时落在传送带右侧轨道），转弯时内外轨自动对应，地下带进出口保持原轨道。点击分流器可设置输出方向（前方/左侧/右侧，可多选）、优先出口、过滤物品及过滤物品去向。</li>
      <li><b>熔炼：</b>所有炉子（石炉、钢炉、电炉）无需也不能手动选择配方，会按投入的原料自动熔炼对应产物：铁矿石→铁板、铜矿石→铜板、石料×2→石砖、铁板×5→钢板（需解锁炼钢）；混放不同原料也会分别处理。把矿石送进炉子，炉子会先消耗原料，再按速度炼出成品。</li>
      <li><b>机械臂：</b>从身后 1 格（长臂 2 格）抓取，放到身前 1 格（长臂 2 格）；会抓取目标机器配方需要的原料，也会给缺燃料的机器加燃料。向传送带投料时固定落在远离机械臂的一侧轨道；机械臂与传送带同向或反向时，落在传送带自身视角的右侧轨道。</li>
      <li><b>电力：</b>抽水机（紧邻湖水）→ 管道 → 锅炉（烧燃料）→ 管道 → 蒸汽机 → 电线杆覆盖用电建筑。太阳能板白天发电，蓄电池组储电。</li>
      <li><b>研究：</b>研究中心需要通电，机械臂把当前科技需要的科技包送进去。每 5 秒推进 5 秒进度。</li>
    </ul></div>
    <div class="help-card"><h4>高级系统</h4><ul>
      <li><b>石油化工：</b>抽油机放在油田上，管道连到炼油厂；化工厂需要同时接入对应流体与原料。重油/轻油可裂化，石油气做塑料和硫磺。</li>
      <li><b>铁路：</b>铺四向连续铁轨 → 铁轨旁放火车站 → 用“机车”点到铁轨上，再把货运/液罐/火炮车厢放到列车尾部正后方的空铁轨上自动挂接。每个车站的车厢固定停在朝向循环顺序上一站的一侧（两站时即靠另一站一侧）。列车加燃料后在时刻表车站间循环，停站 6 秒；列车检视面板可自定义时刻表顺序（上移/下移/移除/添加车站/恢复自动）。车站检视面板可设「装液/卸液」：液罐车厢停稳后直接与上下左右紧邻的管道、储液罐或泵交换流体（1200 流体/秒，容量 25000，一次只装一种流体）。机械臂只在列车停稳时工作：对准车头直接往燃料槽加可燃燃料，对准货运车厢装卸固体物品，对准液罐车厢装卸流体物品。信号灯必须紧邻铁轨，把前方铁轨划为闭塞区间，区间有车时亮红灯，后续列车在信号灯前停车等待。蓝图可框选保存铁轨、火车站、信号灯及其设置，并支持放置与机器人自动施工。</li>
      <li><b>机器人：</b>机器人指令中心通电后覆盖 20 格。供货箱/储存箱提供材料，需求箱接收物资；蓝图幽灵由建设机器人自动建造。</li>
      <li><b>电路：</b>工具栏“红线/绿线”依次点两个建筑接线。常量信号器输出固定信号，算术/判断运算器处理网络信号，信号灯在正信号时发亮，机械臂可按条件启停。</li>
      <li><b>战斗：</b>手枪必须携带弹匣才能射击。普通弹匣容量 10 发、每发 5 物理伤害；穿甲弹匣容量 10 发、每发 8 物理伤害；铀弹匣每发 24。霰弹容量 10 发，每次发射 12 颗弹丸（穿甲霰弹 16 颗），每颗 8 伤害。加农炮、火箭、原子弹、火炮弹药容量均为 1。每个弹匣的剩余子弹独立显示，按 <kbd>E</kbd> 打开背包可点击切换当前弹匣。机枪炮塔射程 18 格、每秒 10 发并逐发消耗弹匣；激光炮塔射程 24 格、单发 20 伤害；喷火炮塔射程 30 格、使用管道供油；火炮炮塔射程 224 格。污染按原版 32×32 区块形成污染云，会向相邻区块扩散并被地表、树木与虫巢吸收；虫巢吸收污染后按兵种污染成本把虫子编入进攻队，每 1～10 分钟随机发动一次进攻，污染区内的虫子也会主动寻找污染源。石墙可以阻挡虫子，虫潮会混编红褐色近战虫（咬咬虫）、黄绿色喷吐虫和破土而出的沙虫。怪物按原版分为小型（前期）、中型（中期）、大型（后期）、巨型（终局）四级：随着时间、污染产量和摧毁虫巢提高进化度，高级虫族血量、伤害、攻击速度和体型都会提升，孵化冷却从 6 秒缩短到 2.5 秒；喷吐虫和沙虫的酸液会在地面留下持续伤害并减速的酸液滩。</li>
      <li><b>通关：</b>科技树一路研究到“火箭发射井”，在发射井里生产 100 个火箭部件即可发射火箭。</li>
    </ul></div>
    <div class="help-card"><h4>地形、敌人与遗址</h4><ul>
      <li><b>山崖与湖面：</b>暖灰褐色山崖和湖水都无法通行，也不能在悬崖上建造；小地图中悬崖为灰褐色。</li>
      <li><b>近战虫（咬咬虫）：</b>红褐色虫族，靠近玩家或建筑后会啃咬；受击会呼叫附近同类，打虫巢会惊动周围守卫。分为小型、中型、大型、巨型四级，颜色和体型随等级变化（小型棕褐、中型红褐、大型蓝灰、巨型墨绿），小地图为橙色方块。</li>
      <li><b>喷吐虫：</b>背着黄绿色酸液囊，血量较低、移动较慢，会在 13～16 格距离喷出酸液弹，命中后留下持续伤害并减速的酸液滩；玩家贴近时它会后退。酸液弹飞行时地面会出现与爆炸范围一致的黄绿色虚线落点预警圈，离开圈内即可躲开；小地图为黄绿色方块。</li>
      <li><b>沙虫：</b>固定栖在虫巢 3.5～9 格附近的破土巨虫，不会移动，射程 25～48 格，会朝玩家或建筑吐出酸液弹并留下大范围酸液滩。等级越高体型越大、射程越远、酸液伤害越高；小地图为土黄色圆点。</li>
      <li><b>酸液滩：</b>喷吐虫和沙虫命中后地面留下的黄绿色酸液区域，持续约 32 秒，站在里面会持续掉血并降低移动速度，等级越高的怪物留下的酸液滩越致命。</li>
      <li><b>遗址：</b>地图中分布 10 处废弃营地、废弃工坊与废弃实验室，里面存有物资。左键点击遗址可查看内部物资；右键或点检视面板“拆除并回收全部物资”按钮即可拆除，物资会全部进入拆除者的背包。小地图中遗址为土黄色方块。</li>
    </ul></div>
    <div class="help-card"><h4>任务面板</h4><ul>
      <li>点击顶栏“任务”或按 <kbd>J</kbd> 打开任务面板，每张任务卡都写明具体目标与具体奖励。</li>
      <li>任务分为“可接取、进行中、可领取、已完成”四种状态，按钮会随状态变化，不会混淆。</li>
      <li>接取任务后右侧出现任务悬浮窗，显示任务名、目标进度、奖励以及“追踪 / 放弃任务”按钮；目标达成后会出现“领取奖励”。</li>
      <li>任务进度由房主的服务端统一计算并写入存档，联机成员共享进度；奖励只发给点击领取的玩家背包。</li>
    </ul></div>
    <div class="help-card"><h4>房间与声音</h4><ul>
      <li><b>房间与声音：</b>房主开房后，朋友在同一局域网打开页面并输入 4 位房间号加入，所有人共享世界、建筑、研究和存档。</li>
      <li><b>创造模式：</b>新建存档时勾选“创造模式”，背包物品无限、放置建筑和直接建造蓝图不耗材料、手搓立即完成、全部科技直接解锁、角色不会受伤；可在已有创造存档里继续正常联机和保存。</li>
      <li>房主点顶栏“保存”或每 8 秒自动保存；房主离开/关闭网页时也会自动保存并关闭房间。</li>
      <li><b>存档码与蓝图码：</b>大厅存档卡片点“存档码”会生成 16 位小写英文数字码（格式 xxxx-xxxx-xxxx-xxxx）；朋友在大厅输入存档码即可把完整存档导入到自己本机。蓝图库每张蓝图卡片点“分享码”可生成蓝图码，别人在蓝图库输入即可导入单个蓝图。分享码保存在公共免费 JSON 存储，分享者离线时也能读取。</li>
      <li><b>同名角色：</b>同名角色再次进入会接管上次的背包与位置。</li>
    </ul>
    <div class="help-card"><h4>画质与性能 / 问题反馈</h4><ul>
      <li><b>画质与音效：</b>点击顶栏“设置”可调整画质、音效开关与音量，也可以修改全部操作键位；低画质会关闭烟雾、传送带滚动箭头与机器旋转/火焰闪烁动画，大地图只绘制视口内的实体，适合长时间游玩或低配手机；高画质保留完整动画。</li>
      <li><b>自动保存：</b>房间每 8 秒自动保存；超过 24KB 的存档自动 gzip 压缩落盘，读取时自动识别，无需手动迁移。</li>
      <li><b>问题反馈：</b>复制下方诊断信息并附上问题描述发给开发者即可定位问题（不含账号密码）。</li>
    </ul>
    <div class="cond-row" style="grid-template-columns:1fr auto"><span class="settings-help-link">画质、声音与键位已移至顶栏「设置」</span><button class="btn sm" id="copyDiagBtn">一键复制设备/版本/网络信息</button></div>
    <textarea id="feedbackText" class="sm-input" rows="4" readonly placeholder="点击“生成反馈信息”后会在这里显示诊断文本"></textarea>
    <div class="insp-btns"><button class="btn sm accent" id="fillFeedbackBtn">生成反馈信息</button></div></div>
  </div>`;
}
function initModalEvents() {
  initQuantityDialog();
  const body = $('modalBody');
  body.addEventListener('click', e => {
    const techNode = e.target.closest('.tech-node[data-tech]');
    if (techNode) {
      if (Date.now() - (G._techSuppressClick || 0) < 120) return;
      const id = techNode.dataset.tech;
      if (TECHS[id]) {
        G.techSelected = id;
        if (G.modal === 'tech') { renderModal('tech'); hydrateIcons(body); }
      }
      return;
    }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.keyRebind) {
      ensureAudio(); playSound('click');
      G.keyCapture = b.dataset.keyRebind;
      renderModal('settings');
      return;
    }
    if (b.dataset.keyResetAll !== undefined) {
      ensureAudio(); resetAllKeybinds();
      return;
    }
    if (b.id === 'copyDiagBtn' || b.id === 'fillFeedbackBtn') {
      const text = collectDiagnosticsText();
      const ta = $('feedbackText');
      if (ta) { ta.value = text; ta.focus(); ta.select(); }
      if (b.id === 'copyDiagBtn') copyTextFallback(text, '诊断信息已复制，可直接粘贴发给开发者');
      else toast('已生成反馈信息，可复制后发送给开发者', 'good');
      return;
    }
    if (b.dataset.invTab) {
      const next = b.dataset.invTab === 'craft' ? 'craft' : 'backpack';
      if (G.invTab !== next) {
        cancelTransferDrag(false);
        G.invTab = next;
        renderModal('inventory'); hydrateIcons(body);
        body.scrollTop = 0;
      }
      return;
    }
    if (b.dataset.invClearSearch !== undefined) {
      G.invSearch = ''; renderModal('inventory'); hydrateIcons(body);
      const inp = $('invSearchInput'); if (inp) inp.focus();
      return;
    }
    if (b.dataset.craftClearSearch !== undefined) {
      G.craftSearch = ''; renderModal('inventory'); hydrateIcons(body);
      const inp = $('craftSearchInput'); if (inp) inp.focus();
      return;
    }
    if (b.dataset.invEndTransfer !== undefined) {
      cancelTransferDrag(false);
      G.invTransferTarget = null;
      renderModal('inventory'); hydrateIcons(body);
      return;
    }
    if (b.dataset.transferDeposit) {
      const item = b.dataset.transferDeposit;
      const ent = modalTransferEntity(); if (!ent) return;
      const room = buildingTransferRemaining(ent, item);
      if (!room.ok) { toast(room.msg || '不能存入这个建筑', 'warn'); return; }
      if (room.limit <= 0) { toast(ent.type === 'stone-furnace' || ent.type === 'steel-furnace' ? '炉子燃料已经满了，每台炉子一次只能放 1 份燃料' : '这里已经放不下了', 'warn'); return; }
      // 只能放 1 个的位置（炉子/燃烧设备燃料、发射井卫星等）直接放入，不再弹数量框
      if (room.limit === 1) { attemptStorageTransfer('inv', 'building', item, 1); return; }
      openQuantityDialog({ title: '存入数量', item, max: room.limit, confirmLabel: '存入' }).then(count => {
        if (!count) return;
        attemptStorageTransfer('inv', 'building', item, count);
      });
      return;
    }
    if (b.dataset.act === 'withdraw-item' && G.modal === 'inventory') {
      const ent = modalTransferEntity(); if (!ent) return;
      const item = b.dataset.item;
      const max = parseDisplayedCount(b.closest('.transfer-item'));
      if (max > 1) {
        openQuantityDialog({ title: '取出数量', item, max, confirmLabel: '取出' }).then(count => {
          if (!count) return;
          action({ type: 'withdraw', id: ent.id, item, count });
          playSound('click'); G.lastInspector = 0;
          setTimeout(() => { refreshTransferViews(); }, 160);
        });
      } else {
        action({ type: 'withdraw', id: ent.id, item, count: Number(b.dataset.count) || 9999 });
        playSound('click'); G.lastInspector = 0;
        setTimeout(() => { refreshTransferViews(); }, 160);
      }
      return;
    }
    if (b.dataset.taskAct) { handleTaskAction(b.dataset.taskAct, b.dataset.taskId); return; }
    if (b.dataset.invFilter) { G.invFilter = b.dataset.invFilter; renderModal('inventory'); hydrateIcons(body); return; }
    if (b.dataset.craftCat) {
      if (G.craftCat !== b.dataset.craftCat) {
        G.craftCat = b.dataset.craftCat;
        renderModal('inventory'); hydrateIcons(body);
      }
      return;
    }
    if (b.dataset.techFilter) { G.techFilter = b.dataset.techFilter; G._techJump = true; renderModal('tech'); hydrateIcons(body); return; }
    if (b.dataset.techZoom) { G.techZoom = clamp((Number(G.techZoom) || 0.85) + Number(b.dataset.techZoom), 0.55, 1.4); if (G.modal === 'tech') { renderModal('tech'); hydrateIcons(body); } return; }
    if (b.dataset.techCenter !== undefined) { G._techCenterTo = G.techSelected || G.state?.research?.current || 'automation'; if (G.modal === 'tech') { renderModal('tech'); hydrateIcons(body); } return; }
    if (b.dataset.equipWeapon) { action({ type: 'equip-weapon', item: b.dataset.equipWeapon }); playSound('click'); setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 110); return; }
    if (b.dataset.equipArmor !== undefined) { action({ type: 'equip-armor', item: b.dataset.equipArmor || null }); playSound('click'); setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 110); return; }
    if (b.dataset.equipEquipment !== undefined) { action({ type: 'equip-equipment', item: b.dataset.equipEquipment }); playSound('click'); setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 110); return; }
    if (b.dataset.unequipEquipment !== undefined) { action({ type: 'unequip-equipment', uid: Number(b.dataset.unequipEquipment) }); playSound('click'); setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 110); return; }
    if (b.dataset.useItem) { action({ type: 'use-item', item: b.dataset.useItem }); playSound('click'); setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 110); return; }
    if (b.dataset.selectUse) {
      const item = b.dataset.selectUse; closeModal(); clearSelection();
      G.selected = { kind: 'use', item }; updateHint(); playSound('click');
      toast(`已选择「${ITEMS[item]?.name || item}」：在场景中点击目标位置使用`, 'good'); return;
    }
    if (b.dataset.dropItem) {
      const item = b.dataset.dropItem;
      const max = parseDisplayedCount(b.closest('.inv-cell')) || (localPlayer()?.inv?.[item] || 0);
      if (max > 1) {
        openQuantityDialog({ title: '丢出数量', item, max, confirmLabel: '丢出' }).then(count => {
          if (!count) return;
          action({ type: 'drop-item', item, count });
          playSound('click');
          // 丢出由房主/服务端结算，渲染两次：一次本机即时反馈，一次覆盖网络延迟后的权威库存
          setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 130);
          setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 420);
        });
      } else {
        action({ type: 'drop-item', item }); playSound('click');
        setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 130);
      }
      return;
    }
    if (b.dataset.dropMag) { action({ type: 'drop-item', magId: b.dataset.dropMag }); playSound('click'); setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 130); return; }
    if (b.dataset.selectMag) {
      action({ type: 'select-magazine', id: b.dataset.selectMag });
      playSound('click');
      setTimeout(() => { if (G.modal === 'inventory') { renderModal('inventory'); hydrateIcons(body); } }, 90);
      return;
    }
    if (b.dataset.craft) {
      const rid = b.dataset.craft, count = Number(b.dataset.count) || 1;
      action({ type: 'craft', recipe: rid, count });
      playSound('click'); return;
    }
    if (b.dataset.research) { action({ type: 'research', tech: b.dataset.research }); playSound('click'); setTimeout(() => { if (G.modal === 'tech') { renderModal('tech'); hydrateIcons(body); } }, 170); return; }
    if (b.dataset.cancelQueue !== undefined) { action({ type: 'cancel-research', scope: 'queue' }); playSound('click'); setTimeout(() => { if (G.modal === 'tech') { renderModal('tech'); hydrateIcons(body); } }, 150); return; }
    if (b.dataset.cancelCurrent !== undefined) { action({ type: 'cancel-research', scope: 'current' }); playSound('click'); setTimeout(() => { if (G.modal === 'tech') { renderModal('tech'); hydrateIcons(body); } }, 150); return; }
    if (b.dataset.clearResearch !== undefined) { action({ type: 'cancel-research', scope: 'all' }); playSound('click'); setTimeout(() => { if (G.modal === 'tech') { renderModal('tech'); hydrateIcons(body); } }, 150); return; }
    if (b.dataset.cancelTech) { action({ type: 'cancel-research', scope: 'tech', tech: b.dataset.cancelTech }); playSound('click'); setTimeout(() => { if (G.modal === 'tech') { renderModal('tech'); hydrateIcons(body); } }, 150); return; }
    if (b.dataset.bpCapture !== undefined) {
      closeModal(); clearSelection(); G.buildCapture = true; G.captureStart = null;
      renderBuildItems(); updateHint(); toast('按住左键在场景中拖出矩形，松手保存蓝图', 'good'); return;
    }
    if (b.dataset.bpTab) { G.bpTab = b.dataset.bpTab; G.bpFilter = 'all'; renderModal('blueprints'); hydrateIcons(body); return; }
    if (b.dataset.bpFilter) { G.bpFilter = b.dataset.bpFilter; renderModal('blueprints'); hydrateIcons(body); return; }
    if (b.dataset.bpFav) { bpToggleFav(b.dataset.bpFav); renderModal('blueprints'); hydrateIcons(body); return; }
    if (b.dataset.bpImportCurrent) {
      const rec = bpCatalogRecords().find(r => r.id === b.dataset.bpImportCurrent);
      if (rec?.bp) {
        action({ type: 'import-blueprint', blueprint: { name: rec.name, ...blueprintSize(rec.bp), entities: rec.bp.entities } });
        bpTouchRecent('cat:' + rec.id);
        toast(`《${rec.name}》已一键导入当前存档，可在“我的蓝图”中放置`, 'good');
        setTimeout(() => { if (G.modal === 'blueprints') { renderModal('blueprints'); hydrateIcons(body); } }, 220);
      }
      return;
    }
    if (b.dataset.bpAuto) {
      const bp = G.state.blueprints[b.dataset.bpAuto];
      if (bp) { startBlueprintAuto(bp.id); }
      return;
    }
    if (b.dataset.bpPlace) { const bp = G.state.blueprints[b.dataset.bpPlace]; if (bp) { bpTouchRecent('own:' + bp.name); closeModal(); clearSelection(); G.selected = { kind: 'blueprint', id: bp.id }; G.bpFlipH = false; G.bpFlipV = false; G.mode = 'normal'; renderBuildItems(); updateHint(); } return; }
    if (b.dataset.bpInstant) { const bp = G.state.blueprints[b.dataset.bpInstant]; if (bp) { bpTouchRecent('own:' + bp.name); closeModal(); clearSelection(); G.selected = { kind: 'blueprint', id: bp.id }; G.bpFlipH = false; G.bpFlipV = false; G.blueprintInstant = true; G.mode = 'normal'; renderBuildItems(); updateHint(); toast(isCreative() ? '直接建造模式：左键放置会立刻生成（创造模式不消耗材料）' : '直接建造模式：左键放置会立刻消耗背包材料', ''); } return; }
    if (b.dataset.bpDelete) { action({ type: 'delete-blueprint', id: b.dataset.bpDelete }); setTimeout(() => { if (G.modal === 'blueprints') { renderModal('blueprints'); hydrateIcons(body); } }, 160); return; }
    if (b.dataset.bpShare) { ensureAudio(); shareBlueprintCode(b.dataset.bpShare, b); return; }
    if (b.dataset.bpImport !== undefined) { ensureAudio(); importBlueprintCodeFromInput(); return; }
  });
  // 中文输入法拼写期间（例如拼音候选阶段）不要重绘列表：重绘会替换输入框，导致候选中断、输入框失焦
  const SEARCH_IDS = ['invSearchInput', 'craftSearchInput', 'techSearchInput'];
  body.addEventListener('compositionstart', e => {
    if (!SEARCH_IDS.includes(e.target?.id)) return;
    G._searchComposing = e.target.id;
    clearTimeout(G._invSearchTimer); clearTimeout(G._craftSearchTimer); clearTimeout(G._techSearchTimer);
  });
  body.addEventListener('compositionend', e => {
    if (!SEARCH_IDS.includes(e.target?.id)) return;
    if (G._searchComposing === e.target.id) G._searchComposing = '';
    e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });
  body.addEventListener('input', e => {
    if (e.target.id === 'soundRange') {
      G.soundVolume = Number(e.target.value); localStorage.setItem('sf_vol', G.soundVolume);
      const volText = $('soundVolText'); if (volText) volText.textContent = Math.round(G.soundVolume * 100) + '%';
    }
    if (e.target.id === 'invSearchInput') {
      G.invSearch = e.target.value;
      if (G._searchComposing === e.target.id || e.isComposing) return;
      const selStart = e.target.selectionStart, selEnd = e.target.selectionEnd;
      clearTimeout(G._invSearchTimer);
      G._invSearchTimer = setTimeout(() => {
        if (G._searchComposing === e.target.id || G.modal !== 'inventory' || G.invTab === 'craft') return;
        renderModal('inventory'); hydrateIcons(body);
        const inp = $('invSearchInput'); if (inp) {
          inp.focus();
          const s = Number.isFinite(selStart) ? selStart : inp.value.length;
          const t = Number.isFinite(selEnd) ? selEnd : s;
          try { inp.setSelectionRange(s, t); } catch (_) { /* ignore */ }
        }
      }, 220);
    }
    if (e.target.id === 'craftSearchInput') {
      G.craftSearch = e.target.value;
      if (G._searchComposing === e.target.id || e.isComposing) return;
      const selStart = e.target.selectionStart, selEnd = e.target.selectionEnd;
      clearTimeout(G._craftSearchTimer);
      G._craftSearchTimer = setTimeout(() => {
        if (G._searchComposing === e.target.id || G.modal !== 'inventory' || G.invTab !== 'craft') return;
        renderModal('inventory'); hydrateIcons(body);
        const inp = $('craftSearchInput'); if (inp) {
          inp.focus();
          const s = Number.isFinite(selStart) ? selStart : inp.value.length;
          const t = Number.isFinite(selEnd) ? selEnd : s;
          try { inp.setSelectionRange(s, t); } catch (_) { /* ignore */ }
        }
      }, 220);
    }
    if (e.target.id === 'techSearchInput') {
      G.techSearch = e.target.value;
      if (G._searchComposing === e.target.id || e.isComposing) return;
      const selStart = e.target.selectionStart, selEnd = e.target.selectionEnd;
      clearTimeout(G._techSearchTimer);
      G._techSearchTimer = setTimeout(() => {
        if (G._searchComposing === e.target.id || G.modal !== 'tech') return;
        G._techJump = true;
        renderModal('tech'); hydrateIcons(body);
        const inp = $('techSearchInput'); if (inp) {
          inp.focus();
          const s = Number.isFinite(selStart) ? selStart : inp.value.length;
          const t = Number.isFinite(selEnd) ? selEnd : s;
          try { inp.setSelectionRange(s, t); } catch (_) { /* ignore */ }
        }
      }, 200);
    }
  });
  body.addEventListener('change', e => {
    if (e.target.id === 'soundToggle') { G.soundOn = e.target.checked; localStorage.setItem('sf_sound', G.soundOn ? 'on' : 'off'); if (G.soundOn) playSound('click'); }
    if (e.target.id === 'qualitySelect') {
      const q = e.target.value === 'low' ? 'low' : 'high';
      localStorage.setItem('sf_quality', q);
      G.quality = q;
      if (G.renderer) {
        G.renderer.lowQuality = q === 'low';
        // 切到低画质后清空旧清晰度地形缓存，按新比例重建并释放显存
        G.renderer.buildMap();
      }
      const qd = $('qualityDesc');
      if (qd) qd.textContent = q === 'low' ? '关闭烟雾、传送带箭头与机器动画，降低地形缓存和显存占用。' : '保留完整动画、烟雾与高分辨率地形，画面更细腻。';
      toast(q === 'low' ? '已切换到低画质：关闭烟雾与动画' : '已切换到高画质：完整动画', 'good');
    }
      if (e.target.matches && e.target.matches('select, input[type=checkbox], input[type=radio], input[type=range]')) {
        try { e.target.blur(); } catch (_) { /* ignore */ }
      }
  });
}

// 建造栏数量局部刷新（避免整栏 DOM 频繁重绘影响点击）
function refreshBuildCounts() {
  if (!G.state) return;
  const p = localPlayer(); if (!p) return;
  document.querySelectorAll('#buildItems .build-item').forEach(el => {
    const itemId = el.dataset.buildItem;
    const cEl = el.querySelector('.bi-count'); if (!cEl) return;
    const cnt = p.inv?.[itemId] || 0;
    const txt = isCreative() ? '∞' : String(cnt);
    if (cEl.textContent !== txt) cEl.textContent = txt;
    cEl.classList.toggle('zero', !isCreative() && cnt <= 0);
    el.classList.toggle('selected', G.selected?.kind === 'item' && G.selected.item === itemId);
  });
}

async function detectP2PMode() {
  const forced = new URLSearchParams(location.search).get('mode');
  if (forced === 'p2p') return true;
  if (forced === 'server') return false;
  if (location.protocol === 'file:') return true;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2200);
  try {
    const r = await fetch('api/info', { cache: 'no-store', signal: ctrl.signal });
    const ct = r.headers.get('content-type') || '';
    if (r.ok && ct.includes('application/json')) {
      const j = await r.json();
      if (j && typeof j.port === 'number') return false;
    }
  } catch (e) { /* 静态托管没有 api/info，或移动网络请求超时，走 P2P */ }
  finally { clearTimeout(timer); }
  return true;
}

// ── 移动端独立界面：横屏判定、旋转提示与全屏横屏锁定 ─────────
function initMobileUI() {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const ua = navigator.userAgent || '';
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua);
  const smallTouch = (navigator.maxTouchPoints || 0) > 1 && Math.min(screen.width || 9999, screen.height || 9999) <= 900;
  if (!(coarse || mobileUA || smallTouch)) return;
  G.mobileUi = true;
  document.body.classList.add('mobile-ui');
  const update = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const portrait = h > w;
    document.body.classList.toggle('portrait', portrait);
    document.body.classList.toggle('landscape', !portrait);
    const tier = w < 700 ? 'minimal' : (w < 900 ? 'compact' : 'standard');
    G.hudTier = tier;
    document.body.classList.remove('hud-standard', 'hud-compact', 'hud-minimal');
    document.body.classList.add('hud-' + tier);
    document.body.dataset.hudTier = tier;
    layoutQuestTracker(true);
  };
  update();
  window.addEventListener('resize', () => { update(); if (G.bigMapOpen) drawBigMapNow(); });
  window.addEventListener('orientationchange', () => setTimeout(update, 160));
  window.visualViewport?.addEventListener('resize', update);
  document.addEventListener('fullscreenchange', update);
  const lockLandscape = async (fromButton) => {
    let lockTried = false;
    try {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!document.fullscreenElement && req) await req.call(el);
    } catch (e) { /* 浏览器可能拒绝全屏，仍保留下方手动横屏提示 */ }
    try {
      if (screen.orientation?.lock) { lockTried = true; await screen.orientation.lock('landscape'); }
    } catch (e) { lockTried = true; }
    update();
    if (fromButton && document.body.classList.contains('portrait')) {
      const hint = $('rotateHint');
      if (hint) hint.textContent = lockTried
        ? '当前浏览器没有允许自动锁定横屏，请把手机横过来并开启系统“自动旋转”。'
        : '请把手机横过来并开启系统“自动旋转”，横屏后即可进入游戏。';
    }
  };
  G.lockLandscape = lockLandscape;
  $('rotateBtn')?.addEventListener('click', () => lockLandscape(true));
  // 玩家在大厅点开房/加入房间时，顺带请求全屏横屏（必须在用户手势内触发）
  document.addEventListener('click', e => {
    if (!G.mobileUi || !e.target?.closest || e.target.closest('#rotateBtn')) return;
    if (e.target.closest('#btnNewSave, #btnJoin, [data-open-save], #victoryContinue')) lockLandscape(false);
  }, true);
}
// ── 打开页面时检测版本：有新版本必须更新后才能继续玩 ───────────
function hardReloadForUpdate(latestVersion) {
  try {
    const u = new URL(location.href);
    u.searchParams.set('v', latestVersion);
    u.searchParams.set('_u', Date.now().toString(36));
    location.replace(u.toString());
  } catch (e) { location.reload(); }
}
function showForceUpdateOverlay(currentVersion, latestVersion, note) {
  if (G.updateBlocked) return;
  G.updateBlocked = true;
  G.keys.clear();
  G.mouseDown = false;
  G.shooting = false;
  G.pickupHeld = false;
  try { G.transport?.close?.(); } catch (e) { /* 忽略断开异常 */ }
  document.body.classList.add('force-update-blocked');
  let ov = document.getElementById('forceUpdateOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'forceUpdateOverlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(5,10,18,.94);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);touch-action:none;';
    const card = document.createElement('div');
    card.style.cssText = 'width:min(420px,92vw);padding:22px 20px;border-radius:16px;background:#101b2b;border:1px solid rgba(96,165,250,.45);box-shadow:0 18px 50px rgba(0,0,0,.55);color:#e5eefb;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;text-align:center;';
    card.innerHTML = '<div style="font-size:20px;font-weight:700;margin-bottom:8px;">发现新版本</div>'
      + '<div id="forceUpdateMsg" style="font-size:14px;line-height:1.65;color:#b8c7dc;margin-bottom:16px;"></div>'
      + '<button id="forceUpdateBtn" type="button" style="width:100%;padding:13px 16px;border:0;border-radius:10px;background:#3b82f6;color:#fff;font-size:16px;font-weight:700;cursor:pointer;">立即更新</button>'
      + '<div id="forceUpdateStatus" style="margin-top:10px;font-size:12px;color:#7f92aa;">更新完成前无法进入游戏</div>';
    ov.appendChild(card);
    document.body.appendChild(ov);
  }
  const msg = document.getElementById('forceUpdateMsg');
  if (msg) msg.textContent = `当前版本 ${currentVersion} 已过时，最新版本为 ${latestVersion}。${note ? '更新内容：' + note + '。' : ''}请点击下方按钮更新后再开始游戏。`;
  const btn = document.getElementById('forceUpdateBtn');
  const statusEl = document.getElementById('forceUpdateStatus');
  window.__sfOnUpdateStatus = (stage, text) => {
    const b = document.getElementById('forceUpdateBtn');
    const s = document.getElementById('forceUpdateStatus');
    if (s && text) s.textContent = text;
    if (!b) return;
    if (stage === 'error') { b.disabled = false; b.textContent = '重新下载更新'; }
    else if (stage === 'downloading') { b.disabled = true; b.textContent = '正在下载更新…'; }
    else if (stage === 'permission') { b.disabled = true; b.textContent = '等待安装权限…'; }
    else if (stage === 'installing') { b.disabled = true; b.textContent = '等待安装…'; }
  };
  if (btn) btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.textContent = '正在更新…';
    const nativeBridge = window.sfNative;
    if (nativeBridge && typeof nativeBridge.startApkUpdate === 'function') {
      try {
        nativeBridge.startApkUpdate(latestVersion);
        return;
      } catch (e) {
        if (statusEl) statusEl.textContent = '调起安装器失败，正在尝试重新加载…';
        btn.disabled = false;
        btn.textContent = '重新下载更新';
        return;
      }
    }
    try { if (window.caches) { const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); } } catch (e) { /* 清理缓存失败不影响刷新 */ }
    hardReloadForUpdate(latestVersion);
  });
}
async function enforceLatestVersion(force = false) {
  if (G.updateBlocked) return false;
  if (!/^https?:$/i.test(location.protocol)) return true;
  const now = Date.now();
  if (!force && now - G._lastUpdateCheckAt < 15000) return true;
  G._lastUpdateCheckAt = now;
  const current = document.querySelector('meta[name="app-version"]')?.content || '';
  if (!current) return true;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(`version.json?ts=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) return true;
    const info = await res.json();
    const latest = String(info?.version || '').trim();
    if (!latest || latest === current) return true;
    showForceUpdateOverlay(current, latest, info?.note || '');
    return false;
  } catch (e) {
    // 网络异常时不阻塞本地/离线游玩；下次回到前台会重新检查
    return true;
  } finally { clearTimeout(timer); }
}
function installUpdateWatchers() {
  if (G._updateWatchersInstalled) return;
  G._updateWatchersInstalled = true;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) enforceLatestVersion(true);
  });
  window.addEventListener('pageshow', e => { if (e.persisted) enforceLatestVersion(true); });
  window.addEventListener('focus', () => { if (!G.updateBlocked) enforceLatestVersion(); });
  setInterval(() => { if (!document.hidden) enforceLatestVersion(); }, 60000);
}

// 替换 update() 里重建 DOM 的刷新方式（局部更新数量）
async function initMain() {
  installUpdateWatchers();
  const versionPromise = enforceLatestVersion(true);
  const p2pMode = await detectP2PMode();
  const versionOk = await versionPromise;
  if (!versionOk) return;
  G.p2p = p2pMode;
  // 必须先建立连接，再初始化大厅：否则 P2P 模式下 list-saves 会因 G.ws 为空被丢弃，界面卡在“正在读取存档…”
  connectWS();
  initLobby();
  initInput();
  initTouchControls();
  if (G.mobileUi || window.matchMedia?.('(pointer: coarse)').matches) enableTouchMode();
  initInspectorEvents();
  initTransferDrag();
  initModalEvents();
  G.ready = true;
  requestAnimationFrame(frame);
}
// 供 Android 壳在 onTrimMemory / 低内存时调用，主动释放离屏缓存
window.__sfTrimMemory = function () { try { if (G.renderer && G.renderer.trimMemory) G.renderer.trimMemory(); } catch (e) { /* ignore */ } };
if (new URLSearchParams(location.search).has('test')) {
  window.__sfTest = {
    get state() { return G.state; }, get localPos() { return G.localPos; }, get localFace() { return G.localFace; },
    get code() { return G.code; }, get playerId() { return G.playerId; }, get ready() { return !!G.ready; },
    get p2p() { return G.p2p; }, get host() { return G.host; }, get stateSeq() { return G._stateSeq; }, get role() { return G.transport?.role || ''; },
    get mapProgress() { return G.mapSyncProgress; }, get renderer() { return G.renderer; },
    get transport() { return G.transport; }, get modal() { return G.modal; }, get selected() { return G.selected; }, get hover() { return G.hover; }, get touchMode() { return G.touchMode; }, get touchPlacePreview() { return G.touchPlacePreview; }, get pointerOverUi() { return G.pointerOverUi; }, get joined() { return G.joined; }, get zoom() { return G.zoom; }, get bigMap() { return { zoom: G.bigMap.zoom, cx: G.bigMap.cx, cy: G.bigMap.cy, open: G.bigMapOpen }; }, get playerName() { return G.playerName; }, get keybinds() { return { ...G.keybinds }; }, get keyCapture() { return G.keyCapture; }, get keys() { return [...G.keys]; }, get inputState() { return { buildDir: G.buildDir, buildTurn: G.buildTurn, buildSplitterOutputs: G.buildSplitterOutputs, bpFlipH: G.bpFlipH, bpFlipV: G.bpFlipV, pickupHeld: G.pickupHeld, shooting: G.shooting, modal: G.modal, mode: G.mode, wireColor: G.wireColor }; }, act: a => action(a), inspect: id => selectInspector(id),
    debugVehicle() {
      const p = localPlayer(); const vid = p?.vehicleId || null;
      const veh = vid ? G.state?.entities?.[vid] : null;
      return { localPos: G.localPos, vehicleId: vid, lastVehicleId: G._lastVehicleId ?? null, vehType: veh?.type || null, vehInv: veh?.inv || null, ammoLabel: $('ammoLabel')?.textContent, ammoText: $('ammoText')?.textContent, hint: $('hintText')?.textContent };
    }
  };
}
initMobileUI();
initMain().catch(err => { console.error(err); const f = $('fatal'); if (f) { f.textContent = '启动失败：' + err.message; f.classList.remove('hidden'); } });
