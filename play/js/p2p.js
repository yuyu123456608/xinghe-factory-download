// 星核工厂 —— 浏览器 P2P 联机传输层
// 房主浏览器运行共享模拟核心，客户端通过 PeerJS(WebRTC DataChannel) 直连房主；
// 对上层 main.js 暴露与 WebSocket 相同的 send / onmessage 接口。
import {
  createGame, addPlayer, applyAction, tickGame,
  exportFullState, exportLightState, rebuildTileMap, inMap, terrainAt, dist, isBlockedTerrain,
  ensurePlayerMagazines, movePlayerOrVehicle, migrateLegacySave
} from '../shared/world.js';
import { MAP_PRESETS, WORLD_W, WORLD_H } from '../shared/data.js';

const PEER_PREFIX = 'xhfactory-p2p-v1-';
const CLIENT_PREFIX = 'xhfactory-client-v1-';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DB_NAME = 'xhfactory-p2p-saves';
const STORE = 'saves';

const ICE_SERVERS = [
  { urls: ['stun:stun.cloudflare.com:3478',
           'stun:stun.l.google.com:19302',
           'stun:stun1.l.google.com:19302',
           'stun:stun2.l.google.com:19302'] },
  { urls: ['turn:openrelay.metered.ca:80',
           'turn:openrelay.metered.ca:443',
           'turn:openrelay.metered.ca:443?transport=tcp'],
    username: 'openrelayproject', credential: 'openrelayproject' }
];

function peerOptions() {
  return { debug: 0, config: {
    iceServers: ICE_SERVERS,
    iceCandidatePoolSize: 6,
    sdpSemantics: 'unified-plan'
  } };
}
function peerCtor() {
  return window.Peer || (window.peerjs && window.peerjs.Peer) || null;
}
function randToken(n = 6) {
  let s = '';
  for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 36).toString(36);
  return s;
}
function genCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  return s;
}
function saveIdNew() { return 'save-' + Date.now().toString(36) + '-' + randToken(4); }
function safeId(id) { return /^[a-zA-Z0-9_-]{3,64}$/.test(String(id || '')); }
function parseRaw(raw) {
  if (raw && typeof raw === 'object' && !(raw instanceof Uint8Array) && !(raw instanceof ArrayBuffer)) return raw;
  let text = raw;
  if (raw instanceof Uint8Array) text = new TextDecoder().decode(raw);
  else if (raw instanceof ArrayBuffer) text = new TextDecoder().decode(new Uint8Array(raw));
  if (typeof text !== 'string') return null;
  try { return JSON.parse(text); } catch (e) { return null; }
}
function connSend(conn, obj) {
  if (!conn) return;
  const raw = JSON.stringify(obj);
  try {
    if (conn.open === false && typeof conn.once === 'function') {
      conn.once('open', () => { try { conn.send(raw); } catch (e) { /* ignore */ } });
    } else {
      conn.send(raw);
    }
  } catch (e) { /* ignore */ }
}

// ── 本机浏览器存档（IndexedDB，失败时退回内存）──────────────
let dbPromise = null;
const memSaves = new Map();
function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB 不可用')); return; }
    let settled = false;
    const finish = (ok, val) => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      ok ? resolve(val) : reject(val);
    };
    // 部分手机 WebView / 隐私模式下 indexedDB.open 可能一直不回调；超时后走内存存档兜底，避免大厅卡在“正在读取存档…”
    const timer = setTimeout(() => finish(false, new Error('IndexedDB 打开超时')), 2500);
    let req;
    try { req = indexedDB.open(DB_NAME, 1); } catch (e) { finish(false, e); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => finish(true, req.result);
    req.onerror = () => finish(false, req.error || new Error('IndexedDB 打开失败'));
    req.onblocked = () => finish(false, new Error('IndexedDB 被其他页面占用'));
  }).catch(err => { dbPromise = null; throw err; });
  return dbPromise;
}
async function idbPut(id, text) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(text, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('写入失败'));
      tx.onabort = () => reject(tx.error || new Error('写入被中止'));
    });
  } catch (e) {
    memSaves.set(id, text);
  }
}
async function idbDelete(id) {
  memSaves.delete(id);
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('删除失败'));
    });
  } catch (e) { /* 内存里已经删除 */ }
}
async function idbEntries() {
  const map = new Map(memSaves);
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) { map.set(String(cur.key), cur.value); cur.continue(); }
        else resolve();
      };
      req.onerror = () => reject(req.error || new Error('读取失败'));
    });
  } catch (e) { /* 用内存数据兜底 */ }
  return [...map.entries()].map(([id, text]) => ({ id, text }));
}
async function idbGet(id) {
  for (const e of await idbEntries()) if (e.id === id) return e.text;
  return null;
}

function serializeSave(state) {
  const out = { ...state, updatedAt: Date.now() };
  delete out._tileMap;
  delete out.bots;
  delete out.effects;
  delete out.signals;
  return out;
}
async function writeLocalSave(state) {
  const id = state.saveId;
  if (!id || !safeId(id)) return;
  const copy = serializeSave(state);
  state.updatedAt = copy.updatedAt;
  await idbPut(id, JSON.stringify(copy));
}
async function loadLocalSave(id) {
  const text = await idbGet(id);
  if (!text) return null;
  let data = JSON.parse(text);
  const n = WORLD_W * WORLD_H;
  if (data.w !== WORLD_W || data.h !== WORLD_H || !data.map ||
      data.map.terrain?.length !== n || data.map.ore?.length !== n || data.map.oreAmt?.length !== n) {
    const migrated = migrateLegacySave(data);
    if (!migrated) return null;
    data = migrated;
    data.saveId = id;
    await writeLocalSave(data);
  }
  data.preset = MAP_PRESETS[data.preset] ? data.preset : 'standard';
  data._tileMap = new Map();
  data.bots = []; data.effects = []; data.signals = {};
  data.players = data.players || {};
  for (const pid in data.players) { data.players[pid].online = false; ensurePlayerMagazines(data.players[pid]); }
  data.saveId = id;
  rebuildTileMap(data);
  return data;
}
async function listLocalSaves() {
  const out = [];
  for (const { id, text } of await idbEntries()) {
    try {
      const data = typeof text === 'string' ? JSON.parse(text) : text;
      out.push({
        id, name: data.name || '未命名存档', seed: data.seed,
        preset: MAP_PRESETS[data.preset] ? data.preset : 'standard',
        w: data.w, h: data.h,
        time: data.time || 0, updatedAt: data.updatedAt || data.createdAt || 0,
        createdAt: data.createdAt || 0, buildings: Object.keys(data.entities || {}).length,
        researches: data.research?.completed?.length || 0,
        victory: !!data.victory,
        players: Object.values(data.players || {}).map(p => p.name).slice(0, 8)
      });
    } catch (e) { /* 跳过损坏存档 */ }
  }
  out.sort((a, b) => b.updatedAt - a.updatedAt);
  return out;
}

function claimPlayer(room, clientId, name) {
  const state = room.state;
  state.players = state.players || {};
  const base = String(name || '工程师').trim().slice(0, 16) || '工程师';
  let p = Object.values(state.players).find(pl => pl.name === base && !pl.online);
  if (p) {
    delete state.players[p.id];
    p.id = clientId; p.online = true; p.dead = false; p.hp = p.maxHp; p.respawn = 0;
    ensurePlayerMagazines(p);
    state.players[clientId] = p;
    return p;
  }
  let finalName = base, k = 2;
  while (Object.values(state.players).some(pl => pl.name === finalName)) finalName = (base + k++).slice(0, 16);
  p = addPlayer(state, clientId, finalName, Object.keys(state.players).length);
  p.online = true;
  return p;
}

export class P2PTransport {
  constructor() {
    this.readyState = 0;
    this.onopen = null; this.onmessage = null; this.onclose = null; this.onerror = null;
    this.role = 'lobby';       // lobby | creating | host | connecting | client
    this.peer = null;
    this.conn = null;
    this.room = null;
    this.localId = null;
    this.localCode = null;
    this.connectTimer = null;
    this._lastJoinMsg = null;
    this._joinToken = 0;
  }

  start() {
    this.readyState = 1;
    setTimeout(() => { if (this.onopen) this.onopen({}); }, 0);
  }

  _emit(msg) {
    if (this.onmessage) this.onmessage({ data: JSON.stringify(msg) });
  }
  _error(message) { this._emit({ t: 'error', message }); }

  send(rawString) {
    let msg;
    try { msg = JSON.parse(rawString); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;
    switch (msg.t) {
      case 'list-saves': this._emitListSaves(); return;
      case 'delete-save': this._deleteLocalSave(msg.id); return;
      case 'create-room': this._hostCreate(msg); return;
      case 'join-room': this._clientJoin(msg); return;
      case 'action':
        if (this.role === 'host') this._hostApplyAction(this.localId, msg.action);
        else if (this.role === 'client') connSend(this.conn, { t: 'action', action: msg.action });
        return;
      case 'move':
        if (this.role === 'host') this._hostMove(this.localId, msg.x, msg.y, msg.dir, msg.face);
        else if (this.role === 'client') connSend(this.conn, { t: 'move', x: msg.x, y: msg.y, dir: msg.dir, face: msg.face });
        return;
      case 'save-now':
        if (this.role === 'host') this._hostSaveNow(this.localId);
        else if (this.role === 'client') connSend(this.conn, { t: 'save-now' });
        return;
      case 'leave-room':
        if (this.role === 'host') this._closeRoom('房主已关闭房间', true);
        else if (this.role === 'client') this._leaveClient();
        return;
      case 'ping': this._emit({ t: 'pong' }); return;
      default: return;
    }
  }

  async _emitListSaves() {
    try { this._emit({ t: 'saves', saves: await listLocalSaves() }); }
    catch (e) { this._error('读取本机存档失败'); }
  }
  async _deleteLocalSave(id) {
    if (!safeId(id)) { this._error('存档编号无效'); return; }
    if (this.room && this.room.saveId === id) {
      this._error('这个存档正在房间里使用，请先让房主离开那个房间再删除');
      return;
    }
    try {
      await idbDelete(id);
      this._emit({ t: 'saves', saves: await listLocalSaves() });
    } catch (e) { this._error('删除存档失败'); }
  }

  // ── 房主：创建房间 ───────────────────────────────────────
  async _hostCreate(msg) {
    if (this.role !== 'lobby') { this._error('当前还在房间或正在连接中，请先离开再开房'); return; }
    this.role = 'creating';
    try {
      let state, saveId, isNew = false;
      if (msg.newSaveName || !msg.saveId) {
        const saveName = String(msg.newSaveName || '新的星核').slice(0, 28);
        const seed = Number(msg.seed) || Math.floor(Math.random() * 1e9);
        const preset = MAP_PRESETS[msg.preset] ? msg.preset : 'standard';
        state = createGame(seed, saveName, preset);
        state.saveId = saveIdNew();
        saveId = state.saveId; isNew = true;
        await writeLocalSave(state);
      } else {
        if (!safeId(msg.saveId)) { this.role = 'lobby'; this._error('存档编号无效'); return; }
        state = await loadLocalSave(msg.saveId);
        if (!state) { this.role = 'lobby'; this._error('找不到这个存档'); return; }
        saveId = msg.saveId;
      }
      const localId = 'host-' + randToken(6);
      const room = {
        code: genCode(), saveId, state, clients: new Map(), localId,
        pendingEvents: [], tickCount: 0, dirty: true, lastSave: Date.now(),
        timer: null, closed: false, isNew
      };
      claimPlayer(room, localId, msg.name || '房主');
      this.room = room;
      this.localId = localId;
      await this._openHostPeer(room, 0);
    } catch (e) {
      if (this.role === 'creating') this.role = 'lobby';
      if (this.room) { this._closeRoom('创建房间失败', false); }
      this._error(e && e.message ? e.message : '创建房间失败');
    }
  }

  _openHostPeer(room, retry) {
    return new Promise(resolve => {
      const PeerCtor = peerCtor();
      if (!PeerCtor) { this.role = 'lobby'; this.room = null; this._error('PeerJS 库加载失败，无法进行 P2P 联机'); resolve(); return; }
      if (this.peer) { try { this.peer.destroy(); } catch (e) { /* ignore */ } this.peer = null; }
      let peer;
      try { peer = new PeerCtor(PEER_PREFIX + room.code.toLowerCase(), peerOptions()); }
      catch (e) { this.role = 'lobby'; this.room = null; this._error('Peer 初始化失败：' + e.message); resolve(); return; }
      this.peer = peer;
      let opened = false, settled = false;
      const finish = () => { if (!settled) { settled = true; resolve(); } };

      peer.on('open', () => {
        if (this.room !== room) { try { peer.destroy(); } catch (e) { /* ignore */ } finish(); return; }
        opened = true;
        this.role = 'host';
        this.localCode = room.code;
        this._emit({
          t: 'joined', code: room.code, playerId: room.localId, host: true,
          roomName: room.state.name, state: exportFullState(room.state),
          saveId: room.saveId, isNew: room.isNew
        });
        this._startLoop(room);
        finish();
      });
      peer.on('connection', conn => this._acceptHostConn(room, conn));
      peer.on('disconnected', () => {
        if (this.peer === peer && this.room === room) {
          setTimeout(() => {
            if (this.peer === peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) { /* ignore */ } }
          }, 900);
        }
      });
      peer.on('error', err => {
        if (this.room !== room) { finish(); return; }
        const type = err && err.type;
        if (!opened && type === 'unavailable-id' && retry < 5) {
          try { peer.destroy(); } catch (e) { /* ignore */ }
          if (this.peer === peer) this.peer = null;
          room.code = genCode();
          this._openHostPeer(room, retry + 1).then(finish);
          return;
        }
        if (!opened) {
          try { peer.destroy(); } catch (e) { /* ignore */ }
          if (this.peer === peer) this.peer = null;
          this.room = null; this.localId = null; this.localCode = null; this.role = 'lobby';
          this._error(type === 'browser-incompatible'
            ? '当前浏览器不支持 WebRTC 联机'
            : `信令连接失败（${type || 'network'}），请检查网络后重试`);
          finish();
          return;
        }
        if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
          setTimeout(() => {
            if (this.peer === peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) { /* ignore */ } }
          }, 1500);
        }
      });
      setTimeout(() => {
        if (!opened && this.room === room && this.peer === peer) {
          try { peer.destroy(); } catch (e) { /* ignore */ }
          this.peer = null; this.room = null; this.localId = null; this.localCode = null; this.role = 'lobby';
          this._error('信令服务器连接超时，请检查网络后重试');
          finish();
        }
      }, 15000);
    });
  }

  _acceptHostConn(room, conn) {
    conn.on('data', raw => this._onHostConnData(room, conn, raw));
    conn.on('close', () => this._dropRemote(room, conn, false));
    conn.on('error', () => this._dropRemote(room, conn, false));
  }
  _onHostConnData(room, conn, raw) {
    if (this.room !== room || room.closed) return;
    const msg = parseRaw(raw);
    if (!msg || typeof msg !== 'object') return;
    let client = conn._sfClient;
    if (!client) {
      if (msg.t !== 'join-room') return;
      const code = String(msg.code || '').trim().toUpperCase();
      if (code !== room.code) {
        connSend(conn, { t: 'error', message: '房间号不存在或房主已关闭房间', code: 'NO_ROOM' });
        setTimeout(() => { try { conn.close(); } catch (e) { /* ignore */ } }, 200);
        return;
      }
      const id = 'u-' + Date.now().toString(36) + '-' + randToken(4);
      const name = String(msg.name || '玩家').trim().slice(0, 16) || '玩家';
      const p = claimPlayer(room, id, name);
      client = { id, name, conn };
      conn._sfClient = client;
      room.clients.set(id, client);
      room.dirty = true;
      connSend(conn, {
        t: 'joined', code: room.code, playerId: id, host: false,
        roomName: room.state.name, state: exportFullState(room.state), saveId: room.saveId
      });
      room.pendingEvents.push({ type: 'toast-all', text: `${p.name} 进入了世界` });
      return;
    }
    switch (msg.t) {
      case 'action': this._hostApplyAction(client.id, msg.action); break;
      case 'move': this._hostMove(client.id, msg.x, msg.y, msg.dir, msg.face); break;
      case 'save-now':
        writeLocalSave(room.state).then(() => {
          connSend(conn, { t: 'toast', text: '存档已保存到房主浏览器' });
        }).catch(() => connSend(conn, { t: 'toast', text: '存档保存失败' }));
        break;
      case 'leave-room': this._dropRemote(room, conn, true); break;
      case 'ping': connSend(conn, { t: 'pong' }); break;
      default: break;
    }
  }
  _dropRemote(room, conn, byebye) {
    const client = conn._sfClient;
    conn._sfClient = null;
    if (client && room.clients.get(client.id) === client) {
      room.clients.delete(client.id);
      const p = room.state.players[client.id];
      if (p) p.online = false;
      room.dirty = true;
      if (byebye) room.pendingEvents.push({ type: 'toast-all', text: `${client.name} 离开了世界` });
      this._saveRoomAsync(room);
    }
    try { conn.close(); } catch (e) { /* ignore */ }
  }

  _hostApplyAction(pid, action) {
    const room = this.room;
    if (!room || room.closed || !action) return;
    const events = [];
    try { applyAction(room.state, pid, action, events); }
    catch (e) { console.error('[P2P] 处理操作失败', e); return; }
    room.dirty = true;
    for (const ev of events) room.pendingEvents.push(ev);
  }
  _hostMove(pid, x, y, dir, face) {
    const room = this.room;
    if (!room || room.closed) return;
    const p = room.state.players[pid];
    if (!p || p.dead) return;
    if (movePlayerOrVehicle(room.state, pid, x, y, dir, face)) room.dirty = true;
  }
  _hostSaveNow(pid) {
    const room = this.room;
    if (!room) return;
    writeLocalSave(room.state).then(() => {
      this._emit({ t: 'toast', text: '存档已保存到本机浏览器' });
    }).catch(() => this._emit({ t: 'toast', text: '存档保存失败' }));
  }
  _saveRoomAsync(room) {
    if (!room || !room.state) return;
    room.lastSave = Date.now();
    room.dirty = false;
    writeLocalSave(room.state).catch(e => console.warn('[P2P] 自动保存失败', e));
  }

  _broadcastRemote(room, msg) {
    const raw = JSON.stringify(msg);
    for (const c of room.clients.values()) {
      try { c.conn.send(raw); } catch (e) { /* ignore */ }
    }
  }
  _startLoop(room) {
    clearInterval(room.timer);
    room.timer = setInterval(() => this._tickRoom(room), 50);
  }
  _tickRoom(room) {
    if (room.closed || this.room !== room) return;
    const events = [];
    try { tickGame(room.state, 0.05, events); }
    catch (e) { console.error('[P2P] 模拟出错', e); }
    room.tickCount++;
    for (const ev of room.pendingEvents) events.push(ev);
    room.pendingEvents.length = 0;
    if (events.length) {
      const m = { t: 'events', events };
      this._emit(m); this._broadcastRemote(room, m);
    }
    // P2P 用约 6.7Hz 快照，降低数据通道与房主浏览器压力
    if (room.tickCount % 3 === 0) {
      const m = { t: 'state', state: exportLightState(room.state) };
      this._emit(m); this._broadcastRemote(room, m);
    }
    if (room.dirty && Date.now() - room.lastSave > 8000) this._saveRoomAsync(room);
  }
  _closeRoom(reason, notifyLocal) {
    const room = this.room;
    if (!room || room.closed) {
      if (notifyLocal) this._emit({ t: 'room-closed', reason });
      return;
    }
    room.closed = true;
    clearInterval(room.timer);
    room.timer = null;
    writeLocalSave(room.state).catch(e => console.warn('[P2P] 关闭时保存失败', e));
    for (const c of room.clients.values()) {
      try { c.conn.send(JSON.stringify({ t: 'room-closed', reason })); } catch (e) { /* ignore */ }
      try { c.conn.close(); } catch (e) { /* ignore */ }
    }
    room.clients.clear();
    if (this.peer) {
      const p = this.peer; this.peer = null;
      try { p.destroy(); } catch (e) { /* ignore */ }
    }
    this.room = null; this.localId = null; this.localCode = null; this.role = 'lobby';
    if (notifyLocal) this._emit({ t: 'room-closed', reason });
  }

  // ── 客户端：加入房间 ─────────────────────────────────────
  _clientJoin(msg) {
    if (this.role === 'host' || this.role === 'client' || this.role === 'connecting' || this.role === 'creating') {
      this._error('当前已经在房间或正在连接中'); return;
    }
    const code = String(msg.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) { this._error('请输入 4 位房间号'); return; }
    const PeerCtor = peerCtor();
    if (!PeerCtor) { this._error('PeerJS 库加载失败，无法进行 P2P 联机'); return; }
    this.role = 'connecting';
    this._lastJoinMsg = { code, name: msg.name || '玩家' };
    this._emit({ t: 'join-progress', text: `正在连接房间 ${code}…` });
    this._startClientAttempt(code, msg.name || '玩家', 0);
  }
  _startClientAttempt(code, name, attempt) {
    const PeerCtor = peerCtor();
    const token = ++this._joinToken;
    // 清理上一轮未完成的 Peer
    if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
    try { if (this.conn) this.conn.close(); } catch (e) { /* ignore */ }
    this.conn = null;
    const oldPeer = this.peer; this.peer = null;
    try { if (oldPeer && !oldPeer.destroyed) oldPeer.destroy(); } catch (e) { /* ignore */ }
    let peer;
    try { peer = new PeerCtor(CLIENT_PREFIX + randToken(10), peerOptions()); }
    catch (e) { this.role = 'lobby'; this._error('Peer 初始化失败：' + e.message); return; }
    this.peer = peer;
    let connected = false, finished = false;
    const active = () => token === this._joinToken && this.peer === peer;
    const cleanup = () => {
      if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
      try { if (this.conn) this.conn.close(); } catch (e) { /* ignore */ }
      if (this.conn && this.conn._sfPeer === peer) this.conn = null;
      if (this.peer === peer) this.conn = null;
      try { if (!peer.destroyed) peer.destroy(); } catch (e) { /* ignore */ }
      if (this.peer === peer) this.peer = null;
    };
    const fail = (message, allowRetry = true) => {
      if (finished || token !== this._joinToken) return;
      finished = true;
      const wasPeer = this.peer === peer;
      cleanup();
      if (allowRetry && attempt < 1) {
        this.role = 'connecting';
        this._emit({ t: 'join-progress', text: '首次连接超时，正在自动重试连接…', toast: true });
        setTimeout(() => {
          if (token !== this._joinToken || this.role !== 'connecting') return;
          this._startClientAttempt(code, name, attempt + 1);
        }, 700);
        return;
      }
      if (token !== this._joinToken) return;
      this.role = 'lobby'; this.localId = null; this.localCode = null;
      this._emit({ t: 'error', message });
    };
    const lost = reason => {
      if (finished || token !== this._joinToken) return;
      finished = true;
      cleanup();
      this.role = 'lobby'; this.localId = null; this.localCode = null;
      this._emit({ t: 'room-closed', reason });
    };
    this.connectTimer = setTimeout(() => {
      if (!connected && active()) {
        fail(attempt < 1
          ? '首次连接超时，正在重试…'
          : '连接超时：房号错误、房主不在线或信令服务器不可用', true);
      }
    }, attempt < 1 ? 8000 : 10000);

    peer.on('open', () => {
      if (!active()) return;
      let conn;
      try { conn = peer.connect(PEER_PREFIX + code.toLowerCase(), { reliable: true }); }
      catch (e) { fail('连接房主失败：' + e.message); return; }
      conn._sfPeer = peer;
      this.conn = conn;
      conn.on('open', () => {
        if (!active()) return;
        connSend(conn, { t: 'join-room', code, name });
      });
      conn.on('data', raw => {
        if (!active()) return;
        const m = parseRaw(raw);
        if (!m || typeof m !== 'object') return;
        if (!connected) {
          if (m.t === 'joined') {
            connected = true;
            if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
            this.role = 'client'; this.localId = m.playerId; this.localCode = code;
            this._emit(m);
          } else if (m.t === 'error') {
            // 房号不存在或房间已关闭，直接提示，不自动重试
            fail(m.message || '加入房间失败', false);
          }
          return;
        }
        if (m.t === 'room-closed') { lost(m.reason || '房主已关闭房间'); return; }
        this._emit(m);
      });
      conn.on('close', () => {
        if (!active()) return;
        if (connected) lost('与房主的连接已断开，请重新加入房间');
        else fail('连接房主失败，请检查房号或房主网络');
      });
      conn.on('error', () => {
        if (!connected && active()) fail('连接房主失败，请稍后重试');
      });
    });
    peer.on('error', err => {
      if (!active()) return;
      const type = err && err.type;
      if (!connected) {
        if (type === 'peer-unavailable') fail('房间号不存在或房主不在线', false);
        else if (type === 'browser-incompatible') fail('当前浏览器不支持 WebRTC 联机', false);
        else fail(`连接失败（${type || (err && err.message) || '信令错误'}）`);
      }
    });
  }
  _leaveClient() {
    this._joinToken++;
    const peer = this.peer;
    const conn = this.conn;
    try { if (conn) conn.send(JSON.stringify({ t: 'leave-room' })); } catch (e) { /* ignore */ }
    this.peer = null; this.conn = null;
    this.role = 'lobby'; this.localId = null; this.localCode = null;
    if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
    try { if (conn) conn.close(); } catch (e) { /* ignore */ }
    try { if (peer && !peer.destroyed) peer.destroy(); } catch (e) { /* ignore */ }
    this._emit({ t: 'left' });
  }
}