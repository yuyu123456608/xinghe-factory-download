// 星核工厂 —— 存档码 / 蓝图码：把压缩后的数据分块存到公共匿名 JSON 存储（MantleDB）
// 码格式：16 位小写英文数字，显示为 xxxx-xxxx-xxxx-xxxx；数据离线可被任何人按码读取。
const API_BASE = 'https://mantledb.sh/v2';
const NS_PREFIX = 'xh-';
// MantleDB 匿名接口每天最多新建 50 个 namespace；所有新码统一写入已存在的公共 namespace，按 key 区分
const SHARED_NS = 'xh-xkrap9bf2o392cwt';
const SHARED_PREFIX = 's2-';
const CODE_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const CODE_LEN = 16;
const CHUNK_SIZE = 48000;
export const SHARE_FORMAT_VERSION = 2;
export const SHARE_APP_VERSION = '20261224-fix58';

export function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
function shareError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}
export function validateShareCodeFormat(raw, expectedKind) {
  const code = sanitizeShareCode(raw);
  if (!isValidShareCode(code)) return { ok: false, code: 'FORMAT', message: '码格式不对，应为 xxxx-xxxx-xxxx-xxxx（16 位小写英文和数字）' };
  return { ok: true, code, kind: expectedKind || null };
}
export function validateSharePayload(kind, data) {
  if (!data || typeof data !== 'object') throw shareError('CORRUPT', '码内容不是有效数据，可能已损坏');
  if (kind === 'blueprint') {
    if (!Array.isArray(data.entities) || !data.entities.length) throw shareError('CORRUPT', '蓝图内容没有任何建筑，可能已损坏');
    if (!(Number(data.w) > 0) || !(Number(data.h) > 0)) throw shareError('CORRUPT', '蓝图尺寸无效，可能已损坏');
    for (const e of data.entities) {
      if (!e || typeof e.type !== 'string' || !Number.isFinite(Number(e.dx)) || !Number.isFinite(Number(e.dy))) throw shareError('CORRUPT', '蓝图里有无法识别的建筑条目');
    }
    return true;
  }
  if (kind === 'save') {
    if (!data.map || !Array.isArray(data.map.terrain) || !Array.isArray(data.map.ore) || !Array.isArray(data.map.oreAmt)) throw shareError('CORRUPT', '存档缺少地图数据，可能已损坏');
    if (!(Number(data.w) > 0) || !(Number(data.h) > 0)) throw shareError('CORRUPT', '存档尺寸无效，可能已损坏');
    if (!data.players || typeof data.players !== 'object') throw shareError('CORRUPT', '存档缺少玩家数据，可能已损坏');
    return true;
  }
  return true;
}
export function buildSharePreview(kind, data, meta = {}) {
  if (kind === 'blueprint') {
    const types = [...new Set((data?.entities || []).map(e => e.type))];
    return {
      kind, name: data?.name || meta.name || '未命名蓝图',
      w: Number(data?.w) || 0, h: Number(data?.h) || 0,
      entities: data?.entities?.length || 0, buildingTypes: types.length,
      summary: `${Number(data?.w) || 0}×${Number(data?.h) || 0} 格 · ${data?.entities?.length || 0} 个建筑`
    };
  }
  const players = Object.values(data?.players || {}).map(p => p?.name).filter(Boolean);
  return {
    kind: 'save', name: data?.name || meta.name || '未命名存档',
    seed: data?.seed, preset: data?.preset || 'standard',
    playSeconds: Math.round(data?.stats?.playTime || data?.time || 0),
    players: players.length, playerNames: players.slice(0, 6),
    buildings: Object.keys(data?.entities || {}).length,
    w: data?.w, h: data?.h, creative: !!data?.creative,
    summary: `${data?.w || '?'}×${data?.h || '?'} · 种子 ${data?.seed ?? '?'} · 玩家 ${players.length} 人 · 建筑 ${Object.keys(data?.entities || {}).length} 座 · 游戏时长 ${Math.floor((data?.stats?.playTime || data?.time || 0) / 60)} 分钟`
  };
}
export function describeShareError(err) {
  const code = err?.code;
  const map = { FORMAT: '格式错误', NOT_FOUND: '码不存在', KIND: '类型不匹配', VERSION: '版本不兼容', INCOMPLETE: '内容不完整', CORRUPT: '内容损坏' };
  if (code && map[code]) return `${map[code]}：${err.message}`;
  return err?.message || '读取分享码失败';
}

export function sanitizeShareCode(raw) {
  const compact = String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, CODE_LEN);
  if (compact.length === CODE_LEN) return compact.replace(/^(.{4})(.{4})(.{4})(.{4})$/, '$1-$2-$3-$4');
  return compact;
}

export function compactShareCode(raw) {
  return String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function isValidShareCode(raw) {
  return compactShareCode(raw).length === CODE_LEN;
}

export function generateShareCode() {
  const out = [];
  const limit = Math.floor(256 / CODE_ALPHABET.length) * CODE_ALPHABET.length;
  while (out.length < CODE_LEN) {
    const buf = new Uint8Array(CODE_LEN * 2);
    crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b >= limit) continue;
      out.push(CODE_ALPHABET[b % CODE_ALPHABET.length]);
      if (out.length >= CODE_LEN) break;
    }
  }
  const s = out.join('');
  return s.replace(/^(.{4})(.{4})(.{4})(.{4})$/, '$1-$2-$3-$4');
}

function b64FromBytes(bytes) {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

function bytesFromB64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function encodeData(data) {
  const json = JSON.stringify(data);
  if (typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined') {
    const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    return { fmt: 'gzip', b64: b64FromBytes(new Uint8Array(buf)) };
  }
  // 旧浏览器兜底：不压缩直接 base64；存档可能超过公共存储体积限制
  const bytes = new TextEncoder().encode(json);
  return { fmt: 'raw', b64: b64FromBytes(bytes) };
}

async function decodeData(fmt, b64) {
  const bytes = bytesFromB64(b64);
  if (fmt === 'gzip') {
    if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器版本过旧，无法解压这个码');
    const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(buf));
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function requestJson(url, opts = {}, timeout = 18000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal, cache: 'no-store' });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) { /* ignore */ }
    if (!res.ok) {
      if (res.status === 404) return { ok: false, notFound: true };
      const msg = json?.error || json?.message || json?.msg || `HTTP ${res.status}`;
      return { ok: false, status: res.status, error: msg };
    }
    return { ok: true, data: json };
  } catch (e) {
    return { ok: false, error: e?.name === 'AbortError' ? '连接公共存储超时' : '无法连接公共存储' };
  } finally {
    clearTimeout(timer);
  }
}

async function putEntry(ns, path, value) {
  const body = JSON.stringify(value);
  if (new TextEncoder().encode(body).length > 63000) throw new Error('数据分块过大');
  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await requestJson(`${API_BASE}/${ns}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body
    });
    if (r.ok) return;
    lastErr = r.error || '上传失败';
    if (attempt < 2) await new Promise(res => setTimeout(res, 700 + attempt * 800));
  }
  throw new Error(`上传到公共存储失败：${lastErr}`);
}

async function getEntry(ns, path) {
  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await requestJson(`${API_BASE}/${ns}/${path}?t=${Date.now()}_${attempt}`, { method: 'GET' });
    if (r.ok) return r.data;
    if (r.notFound) return null;
    lastErr = r.error || '读取失败';
    if (attempt < 2) await new Promise(res => setTimeout(res, 700 + attempt * 800));
  }
  throw new Error(`读取公共存储失败：${lastErr}`);
}

// kind: 'save' | 'blueprint'
export async function uploadShareCode(kind, data, opts = {}) {
  const code = generateShareCode();
  const compact = compactShareCode(code);
  const encoded = await encodeData(data);
  const chunks = [];
  for (let i = 0; i < encoded.b64.length; i += CHUNK_SIZE) chunks.push(encoded.b64.slice(i, i + CHUNK_SIZE));
  if (chunks.length > 90) throw new Error('内容过大，无法生成共享码');
  for (let i = 0; i < chunks.length; i++) {
    await putEntry(SHARED_NS, `${SHARED_PREFIX}${compact}-c${i}`, { d: chunks[i], h: fnv1a32(chunks[i]) });
  }
  const checksum = fnv1a32(chunks.join(''));
  const preview = buildSharePreview(kind, data, opts);
  const meta = {
    v: SHARE_FORMAT_VERSION,
    kind,
    name: String(opts.name || preview.name || '').slice(0, 60),
    fmt: encoded.fmt,
    chunks: chunks.length,
    createdAt: Date.now(),
    appVersion: SHARE_APP_VERSION,
    schemaVersion: Number(data?.version) || 1,
    checksum: { algo: 'fnv1a32', value: checksum },
    preview
  };
  await putEntry(SHARED_NS, `${SHARED_PREFIX}${compact}-meta`, meta);
  return { code, meta };
}

export async function downloadShareCode(rawCode, expectedKind) {
  const fmt = validateShareCodeFormat(rawCode, expectedKind);
  if (!fmt.ok) throw shareError('FORMAT', fmt.message);
  const code = fmt.code;
  const compact = compactShareCode(code);
  const legacyNs = NS_PREFIX + compact;
  let meta = await getEntry(SHARED_NS, `${SHARED_PREFIX}${compact}-meta`);
  let legacy = false;
  if (!meta || typeof meta !== 'object') {
    // 兼容 fix38 之前按「一码一 namespace」写入的旧码
    meta = await getEntry(legacyNs, 'meta');
    legacy = true;
  }
  if (!meta || typeof meta !== 'object') throw shareError('NOT_FOUND', '没有找到这个码对应的内容，请检查是否输错');
  const mv = Number(meta.v) || 1;
  if (mv > SHARE_FORMAT_VERSION) throw shareError('VERSION', `这个码由更新版本（${meta.appVersion || ('v' + mv)}）生成，请先更新游戏再导入`);
  if (expectedKind && meta.kind !== expectedKind) {
    throw shareError('KIND', expectedKind === 'save' ? '这是一个蓝图码，不是存档码' : '这是一个存档码，不是蓝图码');
  }
  const n = Math.max(0, Math.floor(Number(meta.chunks) || 0));
  if (!n || n > 100) throw shareError('CORRUPT', '这个码的数据已损坏');
  const parts = [];
  for (let i = 0; i < n; i++) {
    const chunk = legacy ? await getEntry(legacyNs, 'c' + i) : await getEntry(SHARED_NS, `${SHARED_PREFIX}${compact}-c${i}`);
    if (!chunk || typeof chunk.d !== 'string') throw shareError('INCOMPLETE', `这个码的数据不完整（缺少第 ${i + 1}/${n} 段），可能已损坏`);
    if (mv >= 2 && chunk.h && fnv1a32(chunk.d) !== chunk.h) throw shareError('CORRUPT', `这个码的第 ${i + 1}/${n} 段校验失败，内容已损坏`);
    parts.push(chunk.d);
  }
  const joined = parts.join('');
  if (mv >= 2 && meta.checksum?.value && fnv1a32(joined) !== meta.checksum.value) {
    throw shareError('CORRUPT', '这个码的整体校验失败，内容可能被截断或损坏');
  }
  let data;
  try {
    data = await decodeData(meta.fmt, joined);
  } catch (e) {
    throw shareError('CORRUPT', '这个码的数据无法解析，可能已损坏');
  }
  try { validateSharePayload(meta.kind, data); }
  catch (e) { throw shareError(e.code || 'CORRUPT', e.message); }
  const preview = buildSharePreview(meta.kind, data, meta);
  let compatibility = 'current';
  if (mv < SHARE_FORMAT_VERSION) compatibility = 'legacy';
  else if (meta.appVersion && meta.appVersion !== SHARE_APP_VERSION) compatibility = 'version-note';
  return { code, meta, data, preview, compatibility, legacy: mv < SHARE_FORMAT_VERSION };
}


