// 星核工厂 —— 浏览器 P2P 联机传输层
// 房主浏览器运行共享模拟核心，客户端通过 PeerJS(WebRTC DataChannel) 直连房主；
// 对上层 main.js 暴露与 WebSocket 相同的 send / onmessage 接口。
import {
  createGame, addPlayer, applyAction, tickGame,
  exportFullState, exportLightState, packLightState, createLightSnapshotDiffer, rebuildTileMap, inMap, terrainAt, dist, isBlockedTerrain,
  encodeSnapshotBinary, decodeSnapshotBinary, isSnapshotBinary,
  ensurePlayerMagazines, movePlayerOrVehicle, migrateLegacySave, migrateFootprintLayout, formatFootprintMigrationNotice, refreshCreativeState
} from '../shared/world.js';
import { MAP_PRESETS, WORLD_W, WORLD_H } from '../shared/data.js';
import { writeFuelBackup, readFuelBackup, applyFuelBackup, clearFuelBackupIfCovered } from './save-recovery.js';
import { encodeMapPack, slicePack } from './map-pack.js';

const PEER_PREFIX = 'xhfactory-p2p-v1-';
const CLIENT_PREFIX = 'xhfactory-client-v1-';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DB_NAME = 'xhfactory-p2p-saves';
const STORE = 'saves';

const ICE_SERVERS = [
  { urls: ['stun:stun.cloudflare.com:3478',
           'stun:stun.l.google.com:19302',
           'stun:stun1.l.google.com:19302',
           'stun:stun2.l.google.com:19302',
           'stun:stun.relay.metered.ca:80'] },
  { urls: ['turn:openrelay.metered.ca:80',
           'turn:openrelay.metered.ca:80?transport=tcp',
           'turn:openrelay.metered.ca:443',
           'turn:openrelay.metered.ca:443?transport=tcp',
           'turns:openrelay.metered.ca:443?transport=tcp'],
    username: 'openrelayproject', credential: 'openrelayproject' }
];

// 公共 MQTT WebSocket 中继：当 WebRTC 打洞失败（手机流量 / 对称 NAT / 免费 TURN 不可用）时，
// 仍然可以靠公共 Broker 转发房间消息，不再卡在“连接超时”。
const MQTT_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker-cn.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
];
function relayTopic(code) { return 'xhfactory-relay-v1/' + String(code || '').toLowerCase(); }
const MQTT_ENC = new TextEncoder();
const MQTT_DEC = new TextDecoder();
function mqttUtf8(s) {
  const b = MQTT_ENC.encode(String(s));
  const out = new Uint8Array(2 + b.length); out[0] = b.length >> 8; out[1] = b.length & 255; out.set(b, 2);
  return out;
}
function mqttRemLen(n) {
  const a = [];
  do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; a.push(d); } while (n > 0);
  return a;
}
function mqttPacket(first, parts) {
  let total = 0; for (const p of parts) total += p.length;
  const rl = mqttRemLen(total), out = new Uint8Array(1 + rl.length + total);
  out[0] = first; out.set(rl, 1);
  let o = 1 + rl.length;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function b64FromBytes(bytes) {
  let s = ''; const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(s);
}
function bytesFromB64(b64) {
  const bin = atob(b64); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function gzipTextToB64(text) {
  if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') return null;
  const buf = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  return b64FromBytes(new Uint8Array(buf));
}
async function gunzipB64ToText(b64) {
  const buf = await new Response(new Blob([bytesFromB64(b64)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new TextDecoder().decode(buf);
}

class MqttBridge {
  constructor(url, topic, onMessage = null, onState = null, will = null) {
    this.url = url; this.topic = topic; this.onMessage = onMessage; this.onState = onState;
    this.will = will;
    this.ws = null; this.buf = new Uint8Array(0); this.alive = false; this.closed = false;
    this.pingTimer = null; this.clientId = 'sf-' + Math.random().toString(36).slice(2, 10);
  }
  connect(timeout = 6500) {
    return new Promise((resolve, reject) => {
      let settled = false, subSent = false;
      const done = (err) => {
        if (settled) return; settled = true;
        clearTimeout(timer);
        if (err) { reject(err); } else { this.alive = true; this._startPing(); resolve(this); }
      };
      const fail = (err) => {
        if (this.closed) { done(new Error('closed')); return; }
        try { if (this.ws && this.ws.readyState <= 1) this.ws.close(); } catch (e) { /* ignore */ }
        done(err || new Error('MQTT 连接失败'));
      };
      const timer = setTimeout(() => fail(new Error('MQTT 连接超时')), timeout);
      let ws;
      try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { done(e); return; }
      this.ws = ws; ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        if (this.closed) { try { ws.close(); } catch (e) { /* ignore */ } return; }
        // 客户端桥接带 MQTT 遗嘱：浏览器异常关闭/断网时由 Broker 自动广播离开消息
        const flags = this.will ? 0x06 : 0x02;
        const body = [mqttUtf8('MQTT'), new Uint8Array([4, flags, 0, 45]), mqttUtf8(this.clientId)];
        if (this.will) body.push(mqttUtf8(this.will.topic), mqttUtf8(String(this.will.message || '')));
        try { ws.send(mqttPacket(0x10, body)); } catch (e) { fail(e); }
      };
      ws.onmessage = ev => {
        const data = ev.data;
        if (data instanceof ArrayBuffer) this._append(new Uint8Array(data));
        else if (ArrayBuffer.isView(data)) this._append(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
        else if (data && typeof data.arrayBuffer === 'function') data.arrayBuffer().then(ab => this._append(new Uint8Array(ab))).catch(() => {});
      };
      ws.onerror = () => { if (!settled) fail(new Error('MQTT 网络错误')); };
      ws.onclose = () => {
        clearInterval(this.pingTimer);
        const was = this.alive; this.alive = false;
        if (!settled) fail(new Error('MQTT 连接关闭'));
        else if (was && !this.closed && this.onState) this.onState(false);
      };
      const markConnected = () => {
        if (settled || subSent) return;
        subSent = true;
        const pid = new Uint8Array([0, 1]);
        try { ws.send(mqttPacket(0x82, [pid, mqttUtf8(this.topic), new Uint8Array([0])])); } catch (e) { fail(e); }
      };
      const onSubAck = () => done(null);
      this._connectHooks = { onConnAck: markConnected, onSubAck, fail };
    });
  }
  _startPing() {
    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === 1) { try { this.ws.send(new Uint8Array([0xC0, 0])); } catch (e) { /* ignore */ } }
    }, 20000);
  }
  _append(bytes) {
    const nb = new Uint8Array(this.buf.length + bytes.length);
    nb.set(this.buf); nb.set(bytes, this.buf.length); this.buf = nb;
    this._drain();
  }
  _drain() {
    while (this.buf.length >= 2) {
      let mult = 1, n = 0, i = 1, byte = 0, complete = false;
      for (; i < this.buf.length && i <= 4; i++) {
        byte = this.buf[i]; n += (byte & 127) * mult;
        if (!(byte & 128)) { complete = true; i++; break; }
        mult *= 128;
      }
      if (!complete) return;
      const total = i + n;
      if (this.buf.length < total) return;
      const header = this.buf[0];
      const pkt = this.buf.slice(i, total);
      this.buf = this.buf.slice(total);
      this._handle(header, pkt);
    }
  }
  _handle(header, pkt) {
    const type = header >> 4;
    const hooks = this._connectHooks || {};
    if (type === 2) { // CONNACK
      const rc = pkt[1];
      if (rc === 0) { if (hooks.onConnAck) hooks.onConnAck(); }
      else if (hooks.fail) hooks.fail(new Error('MQTT 拒绝连接 ' + rc));
      return;
    }
    if (type === 9) { if (hooks.onSubAck) hooks.onSubAck(); return; }
    if (type === 3) { // PUBLISH
      const qos = (header >> 1) & 3;
      const tl = (pkt[0] << 8) | pkt[1];
      let off = 2 + tl;
      if (qos > 0) off += 2;
      const topic = MQTT_DEC.decode(pkt.slice(2, 2 + tl));
      const payload = MQTT_DEC.decode(pkt.slice(off));
      if (topic === this.topic && this.onMessage) {
        try { this.onMessage(payload); } catch (e) { /* ignore */ }
      }
    }
  }
  publish(text) {
    if (!this.ws || this.ws.readyState !== 1 || !this.alive) return false;
    try {
      this.ws.send(mqttPacket(0x30, [mqttUtf8(this.topic), MQTT_ENC.encode(String(text))]));
      return true;
    } catch (e) { return false; }
  }
  close() {
    this.closed = true; const wasAlive = this.alive; this.alive = false; clearInterval(this.pingTimer);
    const ws = this.ws; this.ws = null;
    // 发送 MQTT DISCONNECT 正常下线，否则 Broker 会把“关闭竞速中的备用桥”误当成异常断线并广播遗嘱 leave-room
    try { if (ws && wasAlive && ws.readyState === 1) ws.send(new Uint8Array([0xE0, 0x00])); } catch (e) { /* ignore */ }
    try { if (ws) ws.close(); } catch (e) { /* ignore */ }
  }
}

function peerOptions() {
  return { debug: 0, config: {
    iceServers: ICE_SERVERS,
    iceCandidatePoolSize: 2,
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
function getClientKey() {
  try {
    let k = sessionStorage.getItem('sf_client_key');
    if (!k) { k = 'ck-' + randToken(12); sessionStorage.setItem('sf_client_key', k); }
    return k;
  } catch (e) { return 'ck-' + randToken(12); }
}
function parseRaw(raw) {
  if (raw && typeof raw === 'object' && !(raw instanceof Uint8Array) && !(raw instanceof ArrayBuffer) && !ArrayBuffer.isView(raw)) return raw;
  // 状态快照二进制帧：以 SFB1 魔数开头，直接解码为与 JSON 等价的对象
  if (isSnapshotBinary(raw)) {
    try { return decodeSnapshotBinary(raw); } catch (e) { return null; }
  }
  let text = raw;
  if (raw instanceof Uint8Array) text = new TextDecoder().decode(raw);
  else if (raw instanceof ArrayBuffer) text = new TextDecoder().decode(new Uint8Array(raw));
  else if (ArrayBuffer.isView(raw)) text = new TextDecoder().decode(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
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
let saveChain = Promise.resolve();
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
const LOCAL_GZ_PREFIX = '__SFGZ__:';
async function decodeLocalSaveText(text) {
  if (typeof text === 'string' && text.startsWith(LOCAL_GZ_PREFIX)) {
    try { return await gunzipB64ToText(text.slice(LOCAL_GZ_PREFIX.length)); } catch (e) { return text; }
  }
  return text;
}
const pendingLocalSaves = new Map(); // 同一存档合并排队中的写入：只保留最新快照，避免连续操作时大量存档文本堆积占内存
function writeLocalSave(state) {
  const id = state.saveId;
  if (!id || !safeId(id)) return Promise.resolve();
  const copy = serializeSave(state);
  state.updatedAt = copy.updatedAt;
  const text = JSON.stringify(copy);
  let job = pendingLocalSaves.get(id);
  if (job) {
    // 已有等待执行的写入：直接用最新快照覆盖，之前和这次的调用方都等最新这次落盘
    job.text = text; job.updatedAt = copy.updatedAt;
    return new Promise((res, rej) => { job.waiters.push({ res, rej }); });
  }
  job = { id, text, updatedAt: copy.updatedAt, waiters: [] };
  pendingLocalSaves.set(id, job);
  const task = new Promise((res, rej) => { job.waiters.push({ res, rej }); });
  // 串行写队列：退出房间/快速重开时，读取存档一定会等到最近一次写入完成，避免读到空旧存档
  const run = async () => {
    const cur = pendingLocalSaves.get(id);
    if (!cur) return;
    pendingLocalSaves.delete(id);
    try {
      let payload = cur.text;
      // 存档自动压缩：大于 24KB 的本地存档用 gzip 压缩后写入 IndexedDB，读取时自动解压
      if (cur.text.length > 24576) {
        try { const gz = await gzipTextToB64(cur.text); if (gz) payload = LOCAL_GZ_PREFIX + gz; } catch (e) { /* 保持明文 */ }
      }
      await idbPut(id, payload);
      clearFuelBackupIfCovered(null, id, cur.updatedAt);
      for (const w of cur.waiters) w.res();
    } catch (e) {
      for (const w of cur.waiters) w.rej(e);
      throw e;
    }
  };
  saveChain = saveChain.then(run).catch(() => {});
  return task;
}
async function loadLocalSave(id) {
  await saveChain.catch(() => {});
  const rawText = await idbGet(id);
  if (!rawText) return null;
  let data = JSON.parse(await decodeLocalSaveText(rawText));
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
  // 上一次退出/关闭时若 IndexedDB 异步写入被系统中断，用同步写入的燃料与背包备份补回最新进度
  const recovered = applyFuelBackup(data, readFuelBackup(null, id));
  rebuildTileMap(data);
  const migRes = migrateFootprintLayout(data);
  if (migRes.changed) {
    const notice = formatFootprintMigrationNotice(migRes);
    if (notice) data._loadNotice = notice;
    rebuildTileMap(data);
    await writeLocalSave(data).catch(() => {});
  }
  if (data.creative) refreshCreativeState(data);
  if (recovered) await writeLocalSave(data).catch(() => {});
  return data;
}
export async function readLocalSaveForShare(id) {
  if (!safeId(id)) throw new Error('存档编号无效');
  await saveChain.catch(() => {});
  const data = await loadLocalSave(id);
  if (!data) throw new Error('找不到这个存档');
  return serializeSave(data);
}

export async function importSharedSaveData(raw) {
  if (!raw || typeof raw !== 'object' || !raw.map) throw new Error('存档数据无效');
  let data = raw;
  const n = WORLD_W * WORLD_H;
  if (data.w !== WORLD_W || data.h !== WORLD_H ||
      !Array.isArray(data.map.terrain) || data.map.terrain.length !== n ||
      !Array.isArray(data.map.ore) || data.map.ore.length !== n ||
      !Array.isArray(data.map.oreAmt) || data.map.oreAmt.length !== n) {
    const migrated = migrateLegacySave(data);
    if (!migrated) throw new Error('存档码内容与当前游戏版本不兼容');
    data = migrated;
  }
  data.saveId = saveIdNew();
  data.updatedAt = Date.now();
  data.name = String(data.name || '共享存档').slice(0, 28);
  data.preset = MAP_PRESETS[data.preset] ? data.preset : 'standard';
  data.creative = !!data.creative;
  delete data._tileMap;
  data.bots = []; data.effects = []; data.signals = {};
  data.players = data.players && typeof data.players === 'object' ? data.players : {};
  for (const pid of Object.keys(data.players)) {
    const p = data.players[pid];
    if (!p || typeof p !== 'object') { delete data.players[pid]; continue; }
    p.online = false;
    delete p.clientKey;
    ensurePlayerMagazines(p);
  }
  rebuildTileMap(data);
  if (migrateFootprintLayout(data).changed) rebuildTileMap(data);
  if (data.creative) refreshCreativeState(data);
  await writeLocalSave(data);
  return { id: data.saveId, name: data.name };
}

export async function renameLocalSave(id, name) {
  if (!safeId(id)) throw new Error('存档编号无效');
  const clean = String(name || '').trim().slice(0, 28);
  if (!clean) throw new Error('存档名称不能为空');
  await saveChain.catch(() => {});
  const text = await idbGet(id);
  if (!text) throw new Error('找不到这个存档');
  const data = JSON.parse(await decodeLocalSaveText(text));
  data.name = clean;
  data.updatedAt = Date.now();
  await idbPut(id, JSON.stringify(data));
  return { id, name: clean };
}
export async function duplicateLocalSave(id) {
  if (!safeId(id)) throw new Error('存档编号无效');
  await saveChain.catch(() => {});
  const text = await idbGet(id);
  if (!text) throw new Error('找不到这个存档');
  const data = JSON.parse(await decodeLocalSaveText(text));
  const nid = saveIdNew();
  data.saveId = nid;
  data.name = (String(data.name || '未命名存档').slice(0, 24) + ' 副本');
  data.updatedAt = Date.now();
  await idbPut(nid, JSON.stringify(data));
  return { id: nid, name: data.name };
}
export async function listLocalSaves() {
  await saveChain.catch(() => {});
  const out = [];
  for (const { id, text } of await idbEntries()) {
    try {
      const data = typeof text === 'string' ? JSON.parse(await decodeLocalSaveText(text)) : text;
      out.push({
        id, name: data.name || '未命名存档', seed: data.seed,
        preset: MAP_PRESETS[data.preset] ? data.preset : 'standard', noEnemies: !!data.noEnemies, creative: !!data.creative,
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

function hasDuplicateAttempt(room, attemptKey, exceptId) {
  if (!attemptKey) return false;
  // 同一轮加入请求在多个中继桥/重试中可能重复到达；只拦截来自其他通道（不同 id）的重复请求，同一通道重发要允许补发 joined
  const seen = room.seenAttempts && room.seenAttempts.get(attemptKey);
  if (seen && seen.cid !== exceptId) return true;
  for (const [cid, cl] of room.clients.entries()) {
    if (cid !== exceptId && cl && cl.attemptKey === attemptKey) return true;
  }
  return false;
}
function markAttemptAccepted(room, attemptKey, cid) {
  if (!attemptKey) return;
  if (!room.seenAttempts) room.seenAttempts = new Map();
  room.seenAttempts.set(attemptKey, { cid: cid || '', at: Date.now() });
  if (room.seenAttempts.size > 240) {
    const now = Date.now();
    for (const [k, v] of room.seenAttempts) {
      if (room.seenAttempts.size <= 160) break;
      if (now - (v && v.at || 0) > 30000) room.seenAttempts.delete(k);
    }
  }
}
function claimPlayer(room, clientId, name, clientKey = '', resume = false) {
  const state = room.state;
  state.players = state.players || {};
  const base = String(name || '工程师').trim().slice(0, 16) || '工程师';
  const key = String(clientKey || '').trim().slice(0, 64);
  // 优先按浏览器标签页身份找回角色，其次按未在线的同名角色接管
  // 注意：如果同一个 clientKey 还有活跃连接（例如复制标签页/同一设备双开），不能抢占并踢掉旧角色，
  // 否则两个窗口会轮流操控同一个角色，表现为联机不稳定和瞬移；此时应创建独立的新角色。
  // 但同一条连接的中断重连（resume）应接管回自己原来的角色，避免身份变成“名字2”。
  const keyMatch = key ? Object.values(state.players).find(pl => pl.clientKey === key) : null;
  const keyOwnerActive = !!(keyMatch && keyMatch.id !== clientId && room.clients?.has(keyMatch.id));
  let p = keyMatch && (!keyOwnerActive || resume) ? keyMatch : null;
  if (!p) {
    const offlineSameName = Object.values(state.players).find(pl => pl.name === base && !pl.online);
    if (offlineSameName && !keyOwnerActive) p = offlineSameName;
  }
  if (!p) {
    // 手机闪退/杀进程后立刻重开：旧连接还没来得及断开，但心跳已经停了，
    // 复用同名旧角色并踢掉失联连接，避免世界里留下不会动的旧人物和新人物并存。
    // 阈值与房主心跳一致（30 秒），避免把正在加载大地图/卡顿中的正常队友误判成失联并踢掉。
    const staleSameName = Object.values(state.players).find(pl => {
      if (!pl || pl.name !== base || !pl.online) return false;
      const cl = room.clients?.get(pl.id);
      if (!cl && room.clients?.has(pl.id)) return true;
      if (cl) return Date.now() - (cl.lastSeen || 0) > 30000;
      return false;
    });
    if (staleSameName) p = staleSameName;
  }
  if (p) {
    const oldId = p.id;
    delete state.players[oldId];
    if (oldId !== clientId) {
      // 同一角色被新连接接管时，断开/忽略旧连接，避免两个客户端同时操控同一个角色
      const stale = room.clients?.get(oldId);
      if (stale) {
        room.clients.delete(oldId);
        if (!stale.relay && stale.conn) {
          try { connSend(stale.conn, { t: 'room-closed', reason: '角色已在新的连接中重新进入' }); } catch (e) { /* ignore */ }
          try { stale.conn.close(); } catch (e) { /* ignore */ }
        }
      }
    }
    p.id = clientId; p.online = true; p.dead = false; p.hp = p.maxHp; p.respawn = 0;
    if (key) p.clientKey = key;
    ensurePlayerMagazines(p);
    state.players[clientId] = p;
    return p;
  }
  let finalName = base, k = 2;
  while (Object.values(state.players).some(pl => pl.name === finalName)) finalName = (base + k++).slice(0, 16);
  p = addPlayer(state, clientId, finalName, Object.keys(state.players).length);
  p.online = true;
  if (key) p.clientKey = key;
  return p;
}

export class P2PTransport {
  constructor(localHandler = null) {
    this.readyState = 0;
    // 本机事件直通：房主/客户端的本地消息直接传对象给主界面，避免每 45ms 把整份状态 JSON 序列化后又解析回来
    this._localHandler = typeof localHandler === 'function' ? localHandler : null;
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
    // MQTT 中继兜底状态
    this.relayMode = false;
    this._relayCid = null;
    this._relayBridge = null;
    this._relayTopic = null;
    this._relayToken = 0;
    this._peerDone = false; this._relayDone = false;
    this._peerFailMsg = ''; this._relayFailMsg = '';
    this._presenceTimer = null;
    this.rtt = 0;
    this._reconnectInfo = null;
    this._reconnectTimer = null;
    this.clientKey = getClientKey();
    this._mapReady = false;
  }

  start() {
    this.readyState = 1;
    setTimeout(() => { if (this.onopen) this.onopen({}); }, 0);
    if (typeof window !== 'undefined') {
      const onHide = ev => { if (ev && ev.persisted) return; this.leaveOnPageHide(); };
      window.addEventListener('pagehide', onHide);
      window.addEventListener('beforeunload', onHide);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'hidden') return;
        if (this.role === 'host' && this.room) {
          this._noteFuelBackup(this.room, true);
          writeLocalSave(this.room.state).catch(() => {});
        }
      });
    }
  }
  _noteFuelBackup(room, force = false) {
    if (!room || !room.state) return;
    const now = Date.now();
    if (!force && now - (room.lastFuelBackupAt || 0) < 2500) return;
    room.lastFuelBackupAt = now;
    // 备份写入 localStorage 是同步操作，降低频率并去掉无用的二次 JSON 序列化，减少手机端卡顿与内存分配
    writeFuelBackup(null, room.state, now);
  }
  leaveOnPageHide() {
    try {
      if (this.role === 'host' && this.room) {
        this._noteFuelBackup(this.room, true);
        writeLocalSave(this.room.state);
        return;
      }
      if (this.role !== 'client') return;
      if (this.relayMode && this._relayBridge) {
        this._relayBridge.publish(JSON.stringify({ from: this._relayCid, payload: { t: 'leave-room' } }));
      } else if (this.conn) {
        this.conn.send(JSON.stringify({ t: 'leave-room' }));
      }
    } catch (e) { /* ignore */ }
  }
  _startClientPresence() {
    this._stopClientPresence();
    let tick = 0;
    const beat = () => {
      if (this.role !== 'client') return;
      tick++;
      if (tick % 2 === 1) this._clientSendToHost({ t: 'ping', ts: Date.now() });
      this._clientSendToHost({ t: 'presence', rtt: Math.round(this.rtt || 0) });
    };
    beat();
    this._presenceTimer = setInterval(beat, 1600);
  }
  _stopClientPresence() {
    if (this._presenceTimer) { clearInterval(this._presenceTimer); this._presenceTimer = null; }
  }

  _emit(msg) {
    if (this._localHandler) { this._localHandler(msg); return; }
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
      case 'rename-save': this._renameLocalSave(msg.id, msg.name); return;
      case 'duplicate-save': this._duplicateLocalSave(msg.id); return;
      case 'create-room': this._hostCreate(msg); return;
      case 'join-room': this._clientJoin(msg); return;
      case 'action':
        if (this.role === 'host') this._hostApplyAction(this.localId, msg.action);
        else if (this.role === 'client') this._clientSendToHost({ t: 'action', action: msg.action });
        return;
      case 'move':
        if (this.role === 'host') this._hostMove(this.localId, msg.x, msg.y, msg.dir, msg.face, msg.seq);
        else if (this.role === 'client') this._clientSendToHost({ t: 'move', x: msg.x, y: msg.y, dir: msg.dir, face: msg.face, seq: msg.seq });
        return;
      case 'save-now':
        if (this.role === 'host') this._hostSaveNow(this.localId);
        else if (this.role === 'client') this._clientSendToHost({ t: 'save-now' });
        return;
      case 'state-resync':
        if (this.role === 'client') this._clientSendToHost({ t: 'state-resync' });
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
  async _renameLocalSave(id, name) {
    if (this.room && this.room.saveId === id) { this._error('这个存档正在房间里使用，请先让房主离开房间再重命名'); return; }
    try {
      await renameLocalSave(id, name);
      this._emit({ t: 'saves', saves: await listLocalSaves() });
    } catch (e) { this._error(e?.message || '重命名存档失败'); }
  }
  async _duplicateLocalSave(id) {
    try {
      await duplicateLocalSave(id);
      this._emit({ t: 'saves', saves: await listLocalSaves() });
    } catch (e) { this._error(e?.message || '复制存档失败'); }
  }

  // ── 房主：创建房间 ───────────────────────────────────────
  async _hostCreate(msg) {
    if (this.role !== 'lobby') { this._error('当前还在房间或正在连接中，请先离开再开房'); return; }
    this.role = 'creating';
    try {
      let state, saveId, isNew = false, loadNotice = '';
      if (msg.newSaveName || !msg.saveId) {
        const saveName = String(msg.newSaveName || '新的星核').slice(0, 28);
        const seed = Number(msg.seed) || Math.floor(Math.random() * 1e9);
        const preset = MAP_PRESETS[msg.preset] ? msg.preset : 'standard';
        state = createGame(seed, saveName, preset, { noEnemies: !!msg.noEnemies, creative: !!msg.creative, gen: msg.gen });
        state.saveId = saveIdNew();
        saveId = state.saveId; isNew = true;
        await writeLocalSave(state);
      } else {
        if (!safeId(msg.saveId)) { this.role = 'lobby'; this._error('存档编号无效'); return; }
        state = await loadLocalSave(msg.saveId);
        if (!state) { this.role = 'lobby'; this._error('找不到这个存档'); return; }
        loadNotice = state._loadNotice || ''; delete state._loadNotice;
        saveId = msg.saveId;
      }
      const localId = 'host-' + randToken(6);
      const room = {
        code: genCode(), saveId, state, clients: new Map(), localId,
        pendingEvents: [], tickCount: 0, dirty: true, lastSave: Date.now(),
        lastTickAt: Date.now(), lastSnapshotAt: Date.now(),
        directChain: { differ: createLightSnapshotDiffer(), seq: 0, lastBytes: 0 },
        relayChain: { differ: createLightSnapshotDiffer(), seq: 0, lastBytes: 0 },
        timer: null, closed: false, isNew, relayBridges: [], relayTopic: relayTopic(''),
      };
      room.relayTopic = relayTopic(room.code);
      const p = claimPlayer(room, localId, msg.name || '房主', 'host-' + saveId);
      this.room = room;
      this.localId = localId;
      // 立刻进入房间，不再被 PeerJS 信令卡住；WebRTC 与 MQTT 中继在后台同时就绪
      this.role = 'host';
      this.localCode = room.code;
      this._emit({
        t: 'joined', code: room.code, playerId: room.localId, host: true,
        roomName: room.state.name, state: exportFullState(room.state),
        entityRev: Number(room.state._entityRev) || 0,
        saveId: room.saveId, isNew: room.isNew, notice: loadNotice
      });
      this._startLoop(room);
      this._startHostRelay(room);
      this._startHostPeer(room);
    } catch (e) {
      if (this.role === 'creating') this.role = 'lobby';
      if (this.room) { this._closeRoom('创建房间失败', false); }
      this._error(e && e.message ? e.message : '创建房间失败');
    }
  }

  // 房主侧非阻塞启动 PeerJS：即使信令服务器不可用，房间也能通过 MQTT 中继正常联机
  _startHostPeer(room) {
    const PeerCtor = peerCtor();
    if (!PeerCtor) return;
    let tries = 0;
    const open = () => {
      if (room.closed || this.room !== room) return;
      if (this.peer) { try { this.peer.destroy(); } catch (e) { /* ignore */ } this.peer = null; }
      let peer;
      try { peer = new PeerCtor(PEER_PREFIX + room.code.toLowerCase(), peerOptions()); }
      catch (e) { return; }
      this.peer = peer;
      let opened = false;
      peer.on('open', () => { opened = true; if (room.closed || this.room !== room) { try { peer.destroy(); } catch (e) { /* ignore */ } return; } });
      peer.on('connection', conn => { if (this.room === room && !room.closed) this._acceptHostConn(room, conn); });
      peer.on('disconnected', () => {
        if (this.peer === peer && this.room === room && !room.closed) setTimeout(() => { if (this.peer === peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) { /* ignore */ } } }, 900);
      });
      peer.on('error', err => {
        if (room.closed || this.room !== room) return;
        const type = err && err.type;
        if (type === 'unavailable-id' || type === 'invalid-id' || type === 'browser-incompatible') {
          try { peer.destroy(); } catch (e) { /* ignore */ }
          if (this.peer === peer) this.peer = null;
          return;
        }
        if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
          if (this.peer === peer) { try { peer.destroy(); } catch (e) { /* ignore */ } this.peer = null; }
          if (tries++ < 8) setTimeout(open, 1800);
        }
      });
      setTimeout(() => {
        if (room.closed || this.room !== room || this.peer !== peer || opened) return;
        try { peer.destroy(); } catch (e) { /* ignore */ }
        this.peer = null;
        if (tries++ < 6) setTimeout(open, 1200);
      }, 9000);
    };
    open();
  }

  // 房主侧 MQTT 中继：同时连接多个公共 Broker，任意一个可用即可转发
  _startHostRelay(room) {
    for (const url of MQTT_URLS) {
      const connectOne = () => {
        if (room.closed || this.room !== room) return;
        let gone = false;
        const b = new MqttBridge(url, room.relayTopic, text => this._onRelayHostMessage(room, text), alive => {
          if (alive || gone) return; gone = true;
          const i = room.relayBridges.indexOf(b); if (i >= 0) room.relayBridges.splice(i, 1);
          setTimeout(connectOne, 3000);
        });
        b.connect().then(() => {
          if (room.closed || this.room !== room) { b.close(); return; }
          room.relayBridges.push(b);
        }).catch(() => { setTimeout(connectOne, 2500); });
      };
      connectOne();
    }
  }

  _relayHostSendRaw(room, env) {
    if (!room || room.closed || !room.relayBridges || !room.relayBridges.length) return false;
    const text = JSON.stringify(env);
    let sent = false;
    for (const b of room.relayBridges.slice()) { try { if (b.publish(text)) sent = true; } catch (e) { /* ignore */ } }
    return sent;
  }
  async _relayHostSendPayload(room, to, payload) {
    if (!room || room.closed) return;
    // 地图整包分片已做过 gzip+base64，再包一层只会额外耗费压缩时间；直接裸发并保持分片顺序
    if (payload && payload.t === 'map-chunk' && payload.compact) {
      this._relayHostSendRaw(room, { from: 'host', to, payload });
      return;
    }
    let gz = null;
    try { gz = await gzipTextToB64(JSON.stringify(payload)); } catch (e) { gz = null; }
    if (gz) this._relayHostSendRaw(room, { from: 'host', to, gz });
    else this._relayHostSendRaw(room, { from: 'host', to, payload });
  }
  async _sendRelayJoined(room, client, resume) {
    if (!room || room.closed || !room.clients.has(client.id)) return;
    client.joinedSentAt = Date.now();
    client.ready = false;
    try {
      await this._relayHostSendPayload(room, client.id, {
        t: 'joined', code: room.code, playerId: client.id, host: false, resume: !!resume,
        roomName: room.state.name, state: this._joinStatePayload(room.state), saveId: room.saveId
      });
    } catch (e) { return; }
    if (room.closed || !room.clients.has(client.id)) return;
    // 加入包发送完成前不向该客户端广播快照，避免公共中继在握手阶段被快照流量挤丢 joined
    client.ready = true;
    if (!resume) return this._sendMapChunks(room, client, payload => this._relayHostSendPayload(room, client.id, payload), 35);
  }
  _onRelayHostMessage(room, text) {
    if (this.room !== room || room.closed) return;
    let env; try { env = JSON.parse(text); } catch (e) { return; }
    if (!env || typeof env !== 'object' || !env.from || env.from === 'host') return;
    const cid = String(env.from), msg = env.payload;
    if (!msg || typeof msg !== 'object') return;
    let client = room.clients.get(cid);
    if (!client) {
      if (msg.t !== 'join-room') return;
      if (String(msg.code || '').trim().toUpperCase() !== room.code) return;
      const name = String(msg.name || '玩家').trim().slice(0, 16) || '玩家';
      const attemptKey = String(msg.attemptKey || '').slice(0, 140);
      const resume = !!msg.resume;
      if (hasDuplicateAttempt(room, attemptKey, cid)) return; // 同一轮 WebRTC/中继竞速的另一条通道，忽略即可
      const p = claimPlayer(room, cid, name, msg.clientKey, resume);
      markAttemptAccepted(room, attemptKey, cid);
      client = { id: cid, name, conn: null, relay: true, ready: false, lastSeen: Date.now(), rtt: 180, snapAt: Date.now(), attemptKey, joinedAck: false, joinedResendAt: 0, mapResume: resume };
      room.clients.set(cid, client);
      room.dirty = true;
      this._sendRelayJoined(room, client, resume);
      room.pendingEvents.push({ type: 'toast-all', text: `${p.name} 进入了世界` });
      return;
    }
    if (!client.relay) return;
    client.lastSeen = Date.now();
    if (msg.t !== 'join-room') {
      client.joinedAck = true;
      switch (msg.t) {
        case 'action': this._hostApplyAction(client.id, msg.action); break;
        case 'move': this._hostMove(client.id, msg.x, msg.y, msg.dir, msg.face, msg.seq); break;
        case 'presence': client.rtt = Math.max(0, Math.min(5000, Number(msg.rtt) || 0)); break;
        case 'state-resync':
          if (!client.resyncAt || Date.now() - client.resyncAt > 300) { client.resyncAt = Date.now(); client.snapAt = 0; }
          break;
        case 'save-now':
          writeLocalSave(room.state).then(() => {
            this._relayHostSendPayload(room, client.id, { t: 'toast', text: '存档已保存到房主浏览器' });
          }).catch(() => this._relayHostSendPayload(room, client.id, { t: 'toast', text: '存档保存失败' }));
          break;
        case 'leave-room': this._dropRelayClient(room, client.id, true); break;
        case 'ping': this._relayHostSendPayload(room, client.id, { t: 'pong', ts: msg.ts }); break;
        default: break;
      }
      return;
    }
    // 同一通道重复 join-room：通常是上次 joined 在公共 MQTT 上丢包，客户端没收到回执；未收到客户端任何后续消息前按节流补发加入包
    if (!client.joinedAck && Date.now() - (client.joinedSentAt || 0) > 2500) {
      client.joinedResendAt = Date.now();
      this._sendRelayJoined(room, client, !!msg.resume);
    }
  }
  _dropRelayClient(room, cid, byebye) {
    const client = room.clients.get(cid);
    if (!client || !client.relay) return;
    room.clients.delete(cid);
    const p = room.state.players[cid];
    if (p) p.online = false;
    room.dirty = true;
    room.pendingEvents.push({ type: 'toast-all', text: `${client.name} 离开了世界` });
    this._saveRoomAsync(room);
  }

  _joinStatePayload(state) {
    const s = exportFullState(state);
    // 地图与迷雾拆成 48×48 分块随后下发，先把玩家、实体和 HUD 尽快交给客户端
    delete s.map; delete s.fog;
    return s;
  }
  async _sendMapChunks(room, client, sendFn, delayMs = 12) {
    if (!room || room.closed || !client) return;
    const gen = (client.mapGen || 0) + 1;
    client.mapGen = gen;
    const st = room.state, w = st.w, h = st.h;
    const fog = Array.isArray(st.fog) && st.fog.length === w * h ? st.fog : new Array(w * h).fill(0);
    // 整张 640×640 地图打包压缩成少量 base64 分片发送，避免 196 个 JSON 分块排队几秒到几十秒
    let packed;
    try { packed = await encodeMapPack(st.map, fog, w, h); }
    catch (e) { console.warn('[P2P] 地图打包失败，回退逐块发送', e); return this._sendMapChunksLegacy(room, client, sendFn, delayMs); }
    const parts = slicePack(packed.b64);
    const gap = Math.max(0, Math.min(8, Number(delayMs) || 0));
    for (let i = 0; i < parts.length; i++) {
      if (room.closed || this.room !== room || client.mapGen !== gen || !room.clients.has(client.id)) return;
      await sendFn({
        t: 'map-chunk', compact: true, gz: packed.gz, data: parts[i],
        index: i, total: parts.length, done: i === parts.length - 1
      });
      if (gap > 0 && i < parts.length - 1) await new Promise(r => setTimeout(r, gap));
    }
  }
  async _sendMapChunksLegacy(room, client, sendFn, delayMs = 12) {
    if (!room || room.closed || !client) return;
    const gen = client.mapGen;
    const st = room.state, w = st.w, h = st.h, C = 64;
    const terrain = st.map.terrain, ore = st.map.ore, oreAmt = st.map.oreAmt, fog = st.fog || new Array(w * h).fill(0);
    const chunks = [];
    for (let y0 = 0; y0 < h; y0 += C) for (let x0 = 0; x0 < w; x0 += C) {
      const cw = Math.min(C, w - x0), ch = Math.min(C, h - y0);
      const t = [], o = [], a = [], f = [];
      for (let y = y0; y < y0 + ch; y++) {
        const off = y * w + x0;
        for (let i = 0; i < cw; i++) { t.push(terrain[off + i]); o.push(ore[off + i]); a.push(oreAmt[off + i]); f.push(fog ? fog[off + i] : 0); }
      }
      chunks.push({ x: x0, y: y0, w: cw, h: ch, terrain: t, ore: o, oreAmt: a, fog: f });
    }
    for (let i = 0; i < chunks.length; i++) {
      if (room.closed || this.room !== room || client.mapGen !== gen || !room.clients.has(client.id)) return;
      await sendFn({ t: 'map-chunk', ...chunks[i], index: i, total: chunks.length, done: i === chunks.length - 1 });
      if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
    }
  }
  async _sendJoinedConn(conn, payload) {
    try {
      const gz = await gzipTextToB64(JSON.stringify(payload));
      connSend(conn, { t: 'joined-gz', gz });
    } catch (e) {
      connSend(conn, payload);
    }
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
      const attemptKey = String(msg.attemptKey || '').slice(0, 140);
      const resume = !!msg.resume;
      // 同一轮加入同时经中继与直连到达时，保留已经受理的那条通道并把重复连接关掉。
      // 不能因为直连后到就删掉已受理、正在发送 joined/地图的中继客户端：大型存档发送耗时较长，
      // 客户端此时已切到中继模式，删掉后会出现房主侧无客户端、客户端却以为已加入的“静默掉线”。
      if (hasDuplicateAttempt(room, attemptKey, id)) { try { conn.close(); } catch (e) { /* ignore */ } return; }
      const p = claimPlayer(room, id, name, msg.clientKey, resume);
      markAttemptAccepted(room, attemptKey, id);
      const joinedChainSeq = room.directChain ? room.directChain.seq : 0;
      client = { id, name, conn, lastSeen: Date.now(), rtt: 60, snapAt: Date.now(), attemptKey, joinedSent: false, syncedSeq: joinedChainSeq };
      conn._sfClient = client;
      room.clients.set(id, client);
      room.dirty = true;
      // 全量状态 3MB+，WebRTC 直传会卡好几秒；先 gzip 压缩再发，地图按分块随后增量补发
      // joined 里带上当前差量链序号：客户端把 joined 状态对齐到该序号后，下一份差量可直接叠加，
      // 不用在刚进房间时再额外生成/发送一次全量 key 快照（大存档下这是一次很重的重复峰值）
      const joinedPayload = {
        t: 'joined', code: room.code, playerId: id, host: false, resume, stateSeq: joinedChainSeq,
        roomName: room.state.name, state: this._joinStatePayload(room.state), saveId: room.saveId
      };
      this._sendJoinedConn(conn, joinedPayload).then(() => {
        client.joinedSent = true;
        client.syncedSeq = joinedChainSeq;
        client.snapAt = Date.now();
        if (!resume) return this._sendMapChunks(room, client, payload => { connSend(conn, payload); return Promise.resolve(); }, 10);
      }).catch(() => { client.joinedSent = true; });
      room.pendingEvents.push({ type: 'toast-all', text: `${p.name} 进入了世界` });
      return;
    }
    client.lastSeen = Date.now();
    switch (msg.t) {
      case 'action': this._hostApplyAction(client.id, msg.action); break;
      case 'move': this._hostMove(client.id, msg.x, msg.y, msg.dir, msg.face, msg.seq); break;
      case 'presence': client.rtt = Math.max(0, Math.min(5000, Number(msg.rtt) || 0)); break;
      case 'state-resync':
        if (!client.resyncAt || Date.now() - client.resyncAt > 300) { client.resyncAt = Date.now(); client.forceKey = true; }
        break;
      case 'save-now':
        writeLocalSave(room.state).then(() => {
          connSend(conn, { t: 'toast', text: '存档已保存到房主浏览器' });
        }).catch(() => connSend(conn, { t: 'toast', text: '存档保存失败' }));
        break;
      case 'leave-room': this._dropRemote(room, conn, true); break;
      case 'ping': connSend(conn, { t: 'pong', ts: msg.ts }); break;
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
      room.pendingEvents.push({ type: 'toast-all', text: `${client.name} 离开了世界` });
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
    this._noteFuelBackup(room, true);
    if (action.type !== 'shoot' && action.type !== 'chat') room.fastSaveAt = Date.now() + 280;
    for (const ev of events) room.pendingEvents.push(ev);
  }
  _hostMove(pid, x, y, dir, face, seq) {
    const room = this.room;
    if (!room || room.closed) return;
    const p = room.state.players[pid];
    if (!p || p.dead) return;
    if (movePlayerOrVehicle(room.state, pid, x, y, dir, face, seq)) {
      room.dirty = true;
      this._broadcastMove(room, pid, p);
    }
  }
  _broadcastMove(room, pid, p) {
    if (!room || room.closed || !p) return;
    const msg = { t: 'move-remote', id: pid, x: p.x, y: p.y, dir: p.dir, face: p.face, seq: p.moveSeq };
    let raw = null, hasRelay = false;
    for (const c of room.clients.values()) {
      if (c.relay) { hasRelay = true; continue; }
      try { raw = raw || JSON.stringify(msg); c.conn.send(raw); } catch (e) { /* ignore */ }
    }
    const now = Date.now();
    if (hasRelay && now - (room.lastMoveRelayAt || 0) >= 70) {
      room.lastMoveRelayAt = now;
      this._relayHostSendRaw(room, { from: 'host', payload: msg });
    }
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
    let hasRelay = false;
    for (const c of room.clients.values()) {
      if (c.relay) { hasRelay = true; continue; }
      try { c.conn.send(raw); } catch (e) { /* ignore */ }
    }
    if (hasRelay) this._relayHostSendRaw(room, { from: 'host', payload: msg });
  }
  _startLoop(room) {
    clearInterval(room.timer);
    room.timer = setInterval(() => this._tickRoom(room), 50);
  }
  _tickRoom(room) {
    if (room.closed || this.room !== room) return;
    // 用真实经过时间推进模拟与快照，避免设备卡顿/标签页切后台时固定 0.05 秒步长导致游戏时间变慢、快照稀疏
    const now = Date.now();
    const tickStart = performance.now();
    const gapMs = now - (room.lastTickAt || now);
    const dt = Math.max(0.01, Math.min(0.25, gapMs / 1000));
    room.lastTickAt = now;
    const events = [];
    try { tickGame(room.state, dt, events); }
    catch (e) { console.error('[P2P] 模拟出错', e); }
    room.tickCount++;
    // 心跳兜底：客户端浏览器异常关闭且连接层未及时通知时，超时后自动移出房间
    // 手机端加载大型存档/地图时主线程可能卡住十几秒，阈值放宽到 45 秒；
    // 另外如果房主自己的主线程刚发生长卡顿（上一轮 tick/快照超过 500ms 或本轮间隔异常），
    // 这时积压的客户端心跳消息可能还没来得及被事件循环处理，跳过本轮踢人检查，避免把正常加载的加入方误踢
    const hostLagged = (room._lastTickDur || 0) > 500 || gapMs > 1200;
    if (room.tickCount % 40 === 0 && !hostLagged) {
      const now = Date.now();
      for (const c of [...room.clients.values()]) {
        if (now - (c.lastSeen || now) <= 45000) continue;
        if (c.relay) this._dropRelayClient(room, c.id, true);
        else if (c.conn) this._dropRemote(room, c.conn, true);
      }
    }
    for (const ev of room.pendingEvents) events.push(ev);
    room.pendingEvents.length = 0;
    if (events.length) {
      // 机械臂每次夹取/放入都会产生 insert 音效事件；大型工厂每 tick 可能有几百条，
      // 客户端音效本身已限频，这里合并成每 tick 最多一条，避免同步事件和网络广播被无意义撑爆
      const outEvents = [];
      let insertKept = false;
      for (const ev of events) {
        if (ev && ev.type === 'sfx' && ev.name === 'insert') {
          if (insertKept) continue;
          insertKept = true;
        }
        outEvents.push(ev);
      }
      const m = { t: 'events', events: outEvents };
      this._emit(m); this._broadcastRemote(room, m);
    }
    // 本机 20Hz 快照（只供本机渲染，不做网络序列化）：房主端走轻量本机应用路径，避免每 45ms 重建图块索引和整表解析
    if (now - (room.lastLocalSnapAt || 0) >= 45) {
      room.lastLocalSnapAt = now;
      this._emit({ t: 'state', localHost: true, entityRev: Number(room.state._entityRev) || 0, state: exportLightState(room.state) });
    }
    // 直连（WebRTC 可靠有序通道）用差量快照；中继（公共 MQTT 尽力而为、可能丢包）继续用无状态全量快照，丢包也不会失步
    const now2 = Date.now();
    const clients = [...room.clients.values()];
    if (clients.length) {
      const directClients = clients.filter(c => !c.relay && c.conn);
      const relayClients = clients.filter(c => c.relay);
      this._sendSnapshotGroup(room, now2, room.directChain, directClients);
      this._sendRelaySnapshots(room, now2, relayClients);
    }
    this._noteFuelBackup(room);
    if (room.dirty && room.fastSaveAt && Date.now() >= room.fastSaveAt) {
      room.fastSaveAt = 0;
      this._saveRoomAsync(room);
    } else if (room.dirty && Date.now() - room.lastSave > 8000) this._saveRoomAsync(room);
    room._lastTickDur = Math.max(0, performance.now() - tickStart);
  }
  _snapInterval(c, chain) {
    const weak = (c.rtt || 0) > 350;
    const base = c.relay ? (weak ? 320 : 160) : (weak ? 140 : 45);
    // 按上一份差量大小自适应限速：大型工厂的差量仍然较大时降低频率，防止上行带宽和客户端解析被压满
    const targetBps = c.relay ? 55000 : 160000;
    const size = Number(chain?.lastBytes) || 0;
    // 房主生成本份快照（差量 + 二进制编码）实测耗时越长，下一份间隔拉得越开；
    // 大存档在低端手机上单份可能要几十毫秒，按 6 倍耗时限频可把快照占用控制在主线程 1/6 左右，避免卡到心跳超时
    const cost = Math.max(0, Number(chain?.lastCost) || 0);
    const costInterval = cost > 0 ? Math.ceil(cost * (c.relay ? 8 : 6)) : 0;
    const maxInterval = c.relay ? 1500 : 500;
    return Math.max(base, Math.min(maxInterval, Math.max(Math.ceil(size * 1000 / targetBps), costInterval)));
  }
  // 直连差量快照：只发给 WebRTC 客户端。通道可靠有序，丢包由下层重传；拥塞跳过后客户端序号落后会自动补发全量 key
  _sendSnapshotGroup(room, now2, chain, clients) {
    if (!chain || !clients.length) return;
    // 有客户端还在发 joined 全量包时先不推进差量链：如果让其他客户端先收到新差量，刚加入者对齐的旧序号就失效了，
    // 会再次触发一次全量 key 快照；暂停一小会等 joined 发完，之后新客户端可以直接从 joined 序号无缝叠加差量
    if (clients.some(c => c.joinedSent === false)) return;
    const prevSeq = chain.seq;
    const targets = [];
    let anyNeedKey = false;
    for (const c of clients) {
      const buffered = c.conn?.dataChannel?.bufferedAmount || 0;
      if (buffered > 256 * 1024) continue;
      const needKey = !!c.forceKey || c.syncedSeq !== prevSeq;
      if (needKey) anyNeedKey = true;
      targets.push({ c, needKey });
    }
    if (!targets.length) return;
    const due = targets.some(({ c }) => now2 - (c.snapAt || 0) >= this._snapInterval(c, chain));
    if (!due && !anyNeedKey) return;
    const snapT0 = performance.now();
    let snap;
    try { snap = chain.differ.next(room.state, { includeFull: anyNeedKey }); }
    catch (e) { console.warn('[P2P] 差量快照生成失败', e); return; }
    chain.seq = snap.seq;
    // 直连快照二进制编码：字符串表复用字段名/物品 ID，数值用变长整数，WebRTC 支持二进制帧直接发送，减少序列化体积与解析耗时
    let deltaBin = null, fullBin = null, needDelta = false;
    const getDeltaBin = () => (deltaBin == null ? (deltaBin = encodeSnapshotBinary(snap.delta)) : deltaBin);
    const sendBinary = (conn, bin, fallbackObj) => {
      try { conn.send(bin.buffer); return bin.byteLength; }
      catch (e) {
        const txt = JSON.stringify(fallbackObj);
        conn.send(txt);
        return txt.length;
      }
    };
    let sentDeltaBytes = 0;
    for (const { c, needKey } of targets) {
      if (needKey) {
        if (!snap.full) continue;
        try {
          fullBin = fullBin || encodeSnapshotBinary(snap.full);
          sendBinary(c.conn, fullBin, snap.full);
          c.forceKey = false; c.syncedSeq = snap.seq; c.snapAt = now2;
        } catch (e) { /* 下次会继续补发 key */ }
      } else {
        needDelta = true;
        try {
          const bin = getDeltaBin();
          sendBinary(c.conn, bin, snap.delta);
          sentDeltaBytes = bin.byteLength;
          c.syncedSeq = snap.seq; c.snapAt = now2;
        } catch (e) { /* ignore */ }
      }
    }
    chain.lastBytes = needDelta ? (sentDeltaBytes || getDeltaBin().byteLength) : (chain.lastBytes || 0);
    chain.lastCost = Math.max(0, performance.now() - snapT0);
  }
  // 中继快照：全量打包后无状态广播。公共 MQTT 可能丢包/乱序，客户端按 seq 丢弃旧包即可，缺一帧不会导致后续全部失步
  _sendRelaySnapshots(room, now2, clients) {
    if (!clients.length) return;
    const chain = room.relayChain;
    const dueClients = clients.filter(c => c.ready && now2 - (c.snapAt || 0) >= this._snapInterval(c, chain));
    if (!dueClients.length) return;
    if (room._relayGzBusy) return;
    const snapT0 = performance.now();
    let msg;
    try {
      msg = { t: 'state', seq: ++chain.seq, state: packLightState(room.state) };
    } catch (e) { console.warn('[P2P] 中继快照生成失败', e); return; }
    const raw = JSON.stringify(msg);
    chain.lastBytes = raw.length;
    chain.lastCost = Math.max(0, performance.now() - snapT0);
    for (const c of dueClients) c.snapAt = now2;
    if (raw.length <= 48 * 1024) {
      this._relayHostSendRaw(room, { from: 'host', payload: msg });
      return;
    }
    // 大型存档压缩后广播，避免公共中继带宽被整包快照打满；压缩期间跳过新快照即可（下一份仍是独立全量）
    room._relayGzBusy = true;
    gzipTextToB64(raw).then(gz => {
      room._relayGzBusy = false;
      if (room.closed) return;
      if (gz) this._relayHostSendRaw(room, { from: 'host', gz });
      else this._relayHostSendRaw(room, { from: 'host', payload: msg });
    }).catch(() => {
      room._relayGzBusy = false;
      try { this._relayHostSendRaw(room, { from: 'host', payload: msg }); } catch (e) { /* ignore */ }
    });
  }
  _closeRoom(reason, notifyLocal) {
    const room = this.room;
    if (!room || room.closed) {
      if (notifyLocal) this._emit({ t: 'room-closed', reason });
      return;
    }
    const relays = (room.relayBridges || []).slice();
    // 关房通知在公共 MQTT 上也可能丢包：先发一次，再补发两次后关闭桥接，确保客户端能回到大厅
    const closeMsg = { from: 'host', payload: { t: 'room-closed', reason } };
    this._relayHostSendRaw(room, closeMsg);
    room.closed = true;
    clearInterval(room.timer);
    room.timer = null;
    this._noteFuelBackup(room, true);
    writeLocalSave(room.state).catch(e => console.warn('[P2P] 关闭时保存失败', e));
    for (const c of room.clients.values()) {
      if (c.relay) continue;
      try { c.conn.send(JSON.stringify({ t: 'room-closed', reason })); } catch (e) { /* ignore */ }
      try { c.conn.close(); } catch (e) { /* ignore */ }
    }
    for (const b of relays) {
      const envText = JSON.stringify(closeMsg);
      setTimeout(() => { try { b.publish(envText); } catch (e) { /* ignore */ } }, 90);
      setTimeout(() => { try { b.publish(envText); } catch (e) { /* ignore */ } }, 180);
      setTimeout(() => { try { b.close(); } catch (e) { /* ignore */ } }, 320);
    }
    room.relayBridges = [];
    room.clients.clear();
    this._stopClientPresence();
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
    this._reconnectInfo = null;
    if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
    this.role = 'connecting';
    this._mapReady = false;
    this._lastJoinMsg = { code, name: msg.name || '玩家', clientKey: msg.clientKey || this.clientKey };
    this._peerDone = false; this._relayDone = false;
    this._peerFailMsg = ''; this._relayFailMsg = '';
    this._joinNonce = 'j' + Date.now().toString(36) + randToken(4);
    this._emit({ t: 'join-progress', text: `正在连接房间 ${code}…` });
    // WebRTC 直连与 MQTT 中继同时进行，哪条先连上就用哪条；两条通道带同一个 attemptKey，房主据此去重
    this._startClientAttempt(code, msg.name || '玩家', 0, this._lastJoinMsg.clientKey);
    this._startRelayJoin(code, msg.name || '玩家', this._lastJoinMsg.clientKey);
  }
  _beginReconnect(reason) {
    if (!this._lastJoinMsg || this.role !== 'client') {
      this.role = 'lobby'; this.localId = null; this.localCode = null;
      this._emit({ t: 'room-closed', reason: reason || '与房主的连接已断开' });
      return;
    }
    if (this._reconnectInfo) return;
    this._reconnectInfo = { ...this._lastJoinMsg, reason: reason || '与房主的连接已断开', attempt: 0 };
    this._stopClientPresence();
    this._cancelPeerJoin();
    this._cancelRelayJoin();
    this._resetRelayClient();
    this.conn = null; this.peer = null; this.relayMode = false;
    this._emit({ t: 'join-progress', text: '连接中断，正在自动重连…', toast: true });
    this._reconnectStep();
  }
  _reconnectStep() {
    const info = this._reconnectInfo;
    if (!info) return;
    info.attempt++;
    if (info.attempt > 3) { this._reconnectFail(); return; }
    this.role = 'connecting'; this._peerDone = false; this._relayDone = false;
    this._peerFailMsg = ''; this._relayFailMsg = '';
    this._emit({ t: 'join-progress', text: `正在自动重连（${info.attempt}/3）…`, toast: info.attempt === 1 });
    clearTimeout(this._reconnectTimer);
    this._reconnectTimer = setTimeout(() => {
      if (this._reconnectInfo !== info || this.role !== 'connecting') return;
      this._joinNonce = 'r' + Date.now().toString(36) + randToken(4);
      const resume = !!this._mapReady;
      this._startClientAttempt(info.code, info.name, 0, info.clientKey, resume);
      this._startRelayJoin(info.code, info.name, info.clientKey, resume);
    }, info.attempt === 1 ? 260 : 900);
  }
  _reconnectFail() {
    const info = this._reconnectInfo;
    this._reconnectInfo = null;
    clearTimeout(this._reconnectTimer); this._reconnectTimer = null;
    this._stopClientPresence();
    this._cancelPeerJoin(); this._cancelRelayJoin(); this._resetRelayClient();
    this.role = 'lobby'; this.localId = null; this.localCode = null;
    this._emit({ t: 'room-closed', reason: `自动重连失败：${info?.reason || '连接已断开'}。房主可能已掉线，请重新加入房间。` });
  }
  _clientSendToHost(msg) {
    if (this.relayMode && this._relayBridge) {
      let sent = false;
      try { sent = this._relayBridge.publish(JSON.stringify({ from: this._relayCid, payload: msg })); } catch (e) { sent = false; }
      if (sent) return;
    }
    connSend(this.conn, msg);
  }
  _onPeerJoinFail(message) {
    if (this.role !== 'connecting') return;
    this._peerDone = true; this._peerFailMsg = message || '';
    this._cancelPeerJoin();
    // WebRTC 已确定不可用时立即释放中继加入请求，不必等完优先直连的宽限期
    try { this._relayAttempt?.release?.(); } catch (e) { /* ignore */ }
    if (!this._relayDone && !this._reconnectInfo) this._emit({ t: 'join-progress', text: 'WebRTC 直连失败，正在尝试备用中继线路…', toast: true });
    this._maybeJoinFail();
  }
  _onRelayJoinFail(message) {
    if (this.role !== 'connecting') return;
    this._relayDone = true; this._relayFailMsg = message || '';
    this._cancelRelayJoin();
    this._maybeJoinFail();
  }
  _maybeJoinFail() {
    if (this.role !== 'connecting' || !this._peerDone || !this._relayDone) return;
    if (this._reconnectInfo) { this._reconnectStep(); return; }
    const msg = this._peerFailMsg && /不存在|不在线|不支持/.test(this._peerFailMsg)
      ? this._peerFailMsg
      : (this._relayFailMsg || this._peerFailMsg || '连接超时：房号错误、房主不在线或网络不可用');
    this.role = 'lobby'; this.localId = null; this.localCode = null;
    this._emit({ t: 'error', message: msg });
  }
  _cancelPeerJoin() {
    this._joinToken++;
    if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
    const conn = this.conn, peer = this.peer; this.conn = null; this.peer = null;
    try { if (conn) conn.close(); } catch (e) { /* ignore */ }
    try { if (peer && !peer.destroyed) peer.destroy(); } catch (e) { /* ignore */ }
  }
  _cancelRelayJoin() {
    this._relayToken++;
    const a = this._relayAttempt; this._relayAttempt = null;
    if (!a) return;
    a.closed = true;
    clearTimeout(a.timer); clearTimeout(a.graceTimer); clearInterval(a.helloIv);
    for (const b of a.bridges) { try { b.close(); } catch (e) { /* ignore */ } }
  }
  _resetRelayClient(delayCloseMs = 0) {
    this._relayToken++;
    this._stopClientPresence();
    const b = this._relayBridge; this._relayBridge = null;
    this.relayMode = false; this._relayCid = null; this._relayTopic = null;
    if (b) {
      b.onMessage = null; b.onState = null;
      if (delayCloseMs > 0) setTimeout(() => { try { b.close(); } catch (e) { /* ignore */ } }, delayCloseMs);
      else { try { b.close(); } catch (e) { /* ignore */ } }
    }
  }
  _relayEnqueue(fn) {
    const run = () => Promise.resolve().then(fn).catch(() => {});
    this._relayRecvChain = (this._relayRecvChain || Promise.resolve()).then(run, run);
    return this._relayRecvChain;
  }
  _onRelayClientMessage(text) {
    this._relayEnqueue(async () => {
      if (!this.relayMode || this.role !== 'client') return;
      let env; try { env = JSON.parse(text); } catch (e) { return; }
      if (!env || env.from !== 'host') return;
      if (env.to && env.to !== this._relayCid) return;
      let m = env.payload;
      if (env.gz) {
        try { m = JSON.parse(await gunzipB64ToText(env.gz)); } catch (e) { return; }
      }
      this._handleRelayClientPayload(m);
    });
  }
  _handleRelayClientPayload(m) {
    if (!m || typeof m !== 'object' || !this.relayMode) return;
    // 已经在中继房间内：忽略房主因重复 join-room 补发的 joined，避免重置本地已加载状态
    if (m.t === 'joined' || m.t === 'joined-gz') return;
    if (m.t === 'pong') {
      if (Number.isFinite(Number(m.ts))) this.rtt = Math.max(0, Date.now() - Number(m.ts));
      this._emit(m);
      return;
    }
    if (m.t === 'room-closed') {
      const reason = m.reason || '房主已关闭房间';
      this._resetRelayClient();
      this.role = 'lobby'; this.localId = null; this.localCode = null;
      this._emit({ t: 'room-closed', reason });
      return;
    }
    if (m.t === 'map-chunk' && m.done) this._mapReady = true;
    this._emit(m);
  }
  _startRelayJoin(code, name, clientKey = this.clientKey, resume = false) {
    const token = ++this._relayToken;
    const baseCid = 'r-' + Date.now().toString(36) + '-' + randToken(4);
    const topic = relayTopic(code);
    const bridges = [], entries = [];
    let closed = false, helloIv = null, chosen = null, helloReleased = false;
    const attempt = { token, bridges, closed, timer: null, helloIv: null, graceTimer: null };
    this._relayAttempt = attempt;
    const cleanupAttempt = () => {
      closed = true; attempt.closed = true;
      clearTimeout(attempt.timer); clearTimeout(attempt.graceTimer); clearInterval(helloIv);
      for (const b of bridges) { try { b.close(); } catch (e) { /* ignore */ } }
      if (this._relayAttempt === attempt) this._relayAttempt = null;
    };
    const finishFail = msg => {
      if (closed || token !== this._relayToken) return;
      cleanupAttempt();
      this._onRelayJoinFail(msg);
    };
    const publishHello = () => {
      if (!helloReleased) return;
      for (const e of entries) {
        const env = JSON.stringify({ from: e.cid, payload: { t: 'join-room', code, name, clientKey, resume: !!resume, attemptKey: `${clientKey || ''}:${this._joinNonce || ''}` } });
        try { e.b.publish(env); } catch (err) { /* ignore */ }
      }
    };
    const releaseHello = () => {
      if (helloReleased || closed || token !== this._relayToken) return;
      helloReleased = true;
      clearTimeout(attempt.graceTimer); attempt.graceTimer = null;
      if (!entries.length) return;
      publishHello();
      if (!helloIv) { helloIv = setInterval(publishHello, 700); attempt.helloIv = helloIv; }
    };
    attempt.release = releaseHello;
    attempt.timer = setTimeout(() => finishFail('连接超时：房号错误、房主不在线或网络不可用'), 24000);
    // 优先给 WebRTC 直连留出握手时间：直连通常延迟远低于公共 MQTT 中继；
    // 宽限期后才发布中继加入请求，直连提前失败则立即释放中继，两者兼顾低延迟与连通性。
    if (this._peerDone) releaseHello();
    else attempt.graceTimer = setTimeout(() => { if (token === this._relayToken && !closed) releaseHello(); }, 1500);
    const onHostText = (b, bridgeCid) => raw => {
      this._relayEnqueue(async () => {
        if (token !== this._relayToken) return;
        let env; try { env = JSON.parse(raw); } catch (e) { return; }
        if (!env || env.from !== 'host') return;
        if (env.to && env.to !== bridgeCid) return;
        let m = env.payload;
        if (env.gz) {
          try { m = JSON.parse(await gunzipB64ToText(env.gz)); } catch (e) { return; }
        }
        // 加入成功后，同一队列继续按到达顺序处理 joined 之后的地图/状态消息，避免异步解压乱序丢分片
        if (this.relayMode && this.role === 'client') {
          if (this._relayBridge !== b) return;
          this._handleRelayClientPayload(m);
          return;
        }
        if (closed) return;
        if (!m || typeof m !== 'object') return;
        if (m.t === 'joined') {
          chosen = b;
          closed = true; attempt.closed = true;
          clearTimeout(attempt.timer); clearTimeout(attempt.graceTimer); clearInterval(helloIv);
          if (this._relayAttempt === attempt) this._relayAttempt = null;
          for (const other of bridges) if (other !== b) { try { other.close(); } catch (e) { /* ignore */ } }
          this._relayDone = true; this._peerDone = true;
          this._cancelPeerJoin();
          this._reconnectInfo = null; clearTimeout(this._reconnectTimer); this._reconnectTimer = null;
          this.role = 'client'; this.localId = m.playerId; this.localCode = code;
          this.relayMode = true; this._relayBridge = b; this._relayCid = bridgeCid; this._relayTopic = topic;
          b.onState = alive => {
            if (alive || this._relayBridge !== b || !this.relayMode) return;
            this._beginReconnect('与房主的连接已断开');
          };
          // 先发出存在心跳再处理耗时的状态/地图渲染，避免房主把加载中的客户端误判为离线
          this._startClientPresence();
          this._emit(m);
        } else if (m.t === 'error') {
          finishFail(m.message || '加入房间失败');
        }
      });
    };
    for (let bi = 0; bi < MQTT_URLS.length; bi++) {
      const url = MQTT_URLS[bi];
      // 每个备用 Broker 使用独立 cid：未选中的桥异常关闭时，其 MQTT 遗嘱不会误踢已连接的同一角色
      const bridgeCid = baseCid + '-' + bi;
      const will = {
        topic,
        message: JSON.stringify({ from: bridgeCid, payload: { t: 'leave-room' } })
      };
      const b = new MqttBridge(url, topic, null, null, will);
      b.onMessage = onHostText(b, bridgeCid);
      b.connect().then(() => {
        if (closed || token !== this._relayToken) { b.close(); return; }
        bridges.push(b);
        entries.push({ b, cid: bridgeCid });
        if (helloReleased) {
          publishHello();
          if (!helloIv) {
            helloIv = setInterval(publishHello, 700);
            attempt.helloIv = helloIv;
          }
        }
      }).catch(() => {});
    }
  }
  _startClientAttempt(code, name, attempt, clientKey = this.clientKey, resume = false) {
    const PeerCtor = peerCtor();
    if (!PeerCtor) { this._onPeerJoinFail('PeerJS 库加载失败'); return; }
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
    let connected = false, finished = false, gzBusy = false;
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
          this._startClientAttempt(code, name, attempt + 1, clientKey, resume);
        }, 700);
        return;
      }
      if (token !== this._joinToken) return;
      this._onPeerJoinFail(message);
    };
    const lost = reason => {
      if (finished || token !== this._joinToken) return;
      finished = true;
      cleanup();
      this._stopClientPresence();
      this._beginReconnect(reason || '与房主的连接已断开');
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
        connSend(conn, { t: 'join-room', code, name, clientKey, resume: !!resume, attemptKey: `${clientKey || ''}:${this._joinNonce || ''}` });
      });
      conn.on('data', raw => {
        if (!active()) return;
        const m = parseRaw(raw);
        if (!m || typeof m !== 'object') return;
        if (!connected) {
          const handleJoined = jm => {
            if (!active() || connected || !jm || jm.t !== 'joined') return;
            connected = true;
            if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
            this._relayDone = true; this._peerDone = true;
            this._cancelRelayJoin();
            this._resetRelayClient();
            this._reconnectInfo = null; clearTimeout(this._reconnectTimer); this._reconnectTimer = null;
            this.role = 'client'; this.localId = jm.playerId; this.localCode = code;
            this.relayMode = false;
            // 先发出存在心跳再处理耗时的状态/地图渲染，避免房主把加载中的客户端误判为离线
            this._startClientPresence();
            this._emit(jm);
          };
          if (m.t === 'joined') { handleJoined(m); }
          else if (m.t === 'joined-gz') {
            if (gzBusy) return;
            gzBusy = true;
            gunzipB64ToText(m.gz).then(t => {
              gzBusy = false;
              try { handleJoined(JSON.parse(t)); } catch (e) { /* ignore */ }
            }).catch(() => { gzBusy = false; });
          } else if (m.t === 'error') {
            // 房号不存在或房间已关闭，直接提示，不自动重试
            fail(m.message || '加入房间失败', false);
          }
          return;
        }
        if (m.t === 'room-closed') { lost(m.reason || '房主已关闭房间'); return; }
        if (m.t === 'map-chunk' && m.done) this._mapReady = true;
        if (m.t === 'joined' || m.t === 'joined-gz') return;
        if (m.t === 'pong') { if (Number.isFinite(Number(m.ts))) this.rtt = Math.max(0, Date.now() - Number(m.ts)); this._emit(m); return; }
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
    this._relayToken++;
    this._reconnectInfo = null;
    if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }
    this._stopClientPresence();
    this._cancelRelayJoin();
    const peer = this.peer;
    const conn = this.conn;
    const relayBridge = this._relayBridge, relayCid = this._relayCid;
    if (relayBridge) {
      // 公共 MQTT 可能丢包，离开通知连发 3 次再断开，保证房主及时把角色标记离线
      for (let i = 0; i < 3; i++) setTimeout(() => {
        try { relayBridge.publish(JSON.stringify({ from: relayCid, payload: { t: 'leave-room' } })); } catch (e) { /* ignore */ }
      }, i * 60);
    }
    try { if (conn) conn.send(JSON.stringify({ t: 'leave-room' })); } catch (e) { /* ignore */ }
    this._resetRelayClient(260);
    this.peer = null; this.conn = null;
    this.role = 'lobby'; this.localId = null; this.localCode = null;
    this._peerDone = false; this._relayDone = false;
    if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
    // 给离开消息留出发送时间，避免“退出→立刻重进”时旧连接还没被房主标记离线
    setTimeout(() => { try { if (conn) conn.close(); } catch (e) { /* ignore */ } }, 220);
    setTimeout(() => { try { if (peer && !peer.destroyed) peer.destroy(); } catch (e) { /* ignore */ } }, 260);
    this._emit({ t: 'left' });
  }
}