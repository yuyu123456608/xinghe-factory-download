// 星核工厂 —— 存档码 / 蓝图码：把压缩后的数据分块存到公共匿名存储
// 码格式：16 位小写英文数字，显示为 xxxx-xxxx-xxxx-xxxx；数据离线可被任何人按码读取。
// 新码主写 TextDB.dev，失败时自动切换 TextDB.online 备用；旧码继续从 MantleDB 兼容读取。
const LEGACY_API_BASE = 'https://mantledb.sh/v2';
const LEGACY_NS_PREFIX = 'xh-';
// MantleDB 免费 namespace 只有 100 项 / 1 MB，旧版共享 namespace 已写满，不再用于新上传
const LEGACY_SHARED_NS = 'xh-xkrap9bf2o392cwt';
const LEGACY_SHARED_PREFIX = 's2-';
// 新公共存储统一使用带项目随机前缀的 key，避免与其他应用撞 key
const STORAGE_KEY_PREFIX = 'xh-xkrap9bf2o392cwt-s3-';
const TEXTDB_DEV_BASE = 'https://textdb.dev/api/data';
const TEXTDB_ONLINE_BASE = 'https://textdb.online';
const CODE_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const CODE_LEN = 16;
const CHUNK_SIZE = 48000;
export const SHARE_FORMAT_VERSION = 2;
export const SHARE_APP_VERSION = '20261225-fix76';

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

function errText(e) { return e?.message || String(e || '未知错误'); }
function sleep(ms) { return new Promise(res => setTimeout(res, ms)); }
function isRetryableStatus(status) {
  return !status || status === 408 || status === 429 || status >= 500;
}
function assertEntrySize(body) {
  if (new TextEncoder().encode(body).length > 63000) throw new Error('数据分块过大');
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
    return { ok: true, data: json, text };
  } catch (e) {
    return { ok: false, error: e?.name === 'AbortError' ? '连接公共存储超时' : '无法连接公共存储' };
  } finally {
    clearTimeout(timer);
  }
}

// 主存储：TextDB.dev（无需账号、支持跨域、单条可存远大于分块的文本；不存在的 key 会返回 200 空正文）
const TEXTDB_DEV = {
  id: 'textdb-dev',
  async put(key, value) {
    const body = JSON.stringify(value);
    assertEntrySize(body);
    let lastErr = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await requestJson(`${TEXTDB_DEV_BASE}/${encodeURIComponent(key)}`, {
        method: 'POST',
        // 必须只写 text/plain：带 charset 参数时 TextDB.dev 会返回 500
        headers: { 'Content-Type': 'text/plain' },
        body
      });
      if (r.ok) return;
      lastErr = r.error || '上传失败';
      if (!isRetryableStatus(r.status)) break;
      if (attempt < 2) await sleep(700 + attempt * 800);
    }
    throw new Error(lastErr);
  },
  async get(key, { timeout = 18000, attempts = 3 } = {}) {
    let lastErr = '';
    for (let attempt = 0; attempt < attempts; attempt++) {
      const r = await requestJson(`${TEXTDB_DEV_BASE}/${encodeURIComponent(key)}?t=${Date.now()}_${attempt}`, { method: 'GET' }, timeout);
      if (r.ok) {
        if (!r.text.trim()) return null;
        if (r.data == null) throw new Error('公共存储返回了无法解析的内容');
        return r.data;
      }
      if (r.notFound) return null;
      lastErr = r.error || '读取失败';
      if (!isRetryableStatus(r.status)) break;
      if (attempt < attempts - 1) await sleep(700 + attempt * 800);
    }
    throw new Error(lastErr);
  }
};

// 备用存储：TextDB.online（Cloudflare 托管，写接口用表单提交，不存在的 key 同样返回 200 空正文）
const TEXTDB_ONLINE = {
  id: 'textdb-online',
  async put(key, value) {
    const body = JSON.stringify(value);
    assertEntrySize(body);
    const form = new URLSearchParams();
    form.set('key', key);
    form.set('value', body);
    let lastErr = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await requestJson(`${TEXTDB_ONLINE_BASE}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString()
      }, 35000);
      if (r.ok) {
        if (r.data && Number(r.data.status) === 1) return;
        // 200 但 status 不为 1 通常是写入被限流/拒绝，换下一个存储或直接报错
        throw new Error(r.data?.message || r.data?.msg || r.data?.error || '备用公共存储返回异常');
      }
      lastErr = r.error || '上传失败';
      if (!isRetryableStatus(r.status)) break;
      if (attempt < 2) await sleep(700 + attempt * 800);
    }
    throw new Error(lastErr);
  },
  async get(key, { timeout = 20000, attempts = 3 } = {}) {
    let lastErr = '';
    for (let attempt = 0; attempt < attempts; attempt++) {
      const r = await requestJson(`${TEXTDB_ONLINE_BASE}/${encodeURIComponent(key)}?t=${Date.now()}_${attempt}`, { method: 'GET' }, timeout);
      if (r.ok) {
        if (!r.text.trim()) return null;
        if (r.data == null) throw new Error('公共存储返回了无法解析的内容');
        return r.data;
      }
      if (r.notFound) return null;
      lastErr = r.error || '读取失败';
      if (!isRetryableStatus(r.status)) break;
      if (attempt < attempts - 1) await sleep(700 + attempt * 800);
    }
    throw new Error(lastErr);
  }
};

const STORAGE_PROVIDERS = [TEXTDB_DEV, TEXTDB_ONLINE];

function storageKey(compact, suffix) {
  return `${STORAGE_KEY_PREFIX}${compact}-${suffix}`;
}

// 旧 MantleDB 仅保留读取：兼容之前生成的存档码/蓝图码
async function mantleGet(ns, path, attempts = 3) {
  let lastErr = '';
  for (let attempt = 0; attempt < attempts; attempt++) {
    const r = await requestJson(`${LEGACY_API_BASE}/${ns}/${path}?t=${Date.now()}_${attempt}`, { method: 'GET' });
    if (r.ok) return r.data;
    if (r.notFound) return null;
    lastErr = r.error || '读取失败';
    if (!isRetryableStatus(r.status)) break;
    if (attempt < attempts - 1) await sleep(700 + attempt * 800);
  }
  throw new Error(lastErr);
}

async function readShareMeta(compact) {
  const errors = [];
  for (const provider of STORAGE_PROVIDERS) {
    try {
      const meta = await provider.get(storageKey(compact, 'meta'), { timeout: 9000, attempts: 2 });
      if (meta && typeof meta === 'object') return { meta, source: { type: 'provider', provider } };
    } catch (e) { errors.push(e); }
  }
  try {
    const meta = await mantleGet(LEGACY_SHARED_NS, `${LEGACY_SHARED_PREFIX}${compact}-meta`, 2);
    if (meta && typeof meta === 'object') return { meta, source: { type: 'mantle-shared' } };
  } catch (e) { errors.push(e); }
  try {
    const meta = await mantleGet(LEGACY_NS_PREFIX + compact, 'meta', 2);
    if (meta && typeof meta === 'object') return { meta, source: { type: 'mantle-v1' } };
  } catch (e) { errors.push(e); }
  if (errors.length) throw new Error(`读取公共存储失败：${errText(errors[0])}`);
  return null;
}

async function readShareChunk(compact, index, source) {
  if (source.type === 'mantle-shared') {
    return await mantleGet(LEGACY_SHARED_NS, `${LEGACY_SHARED_PREFIX}${compact}-c${index}`);
  }
  if (source.type === 'mantle-v1') {
    return await mantleGet(LEGACY_NS_PREFIX + compact, 'c' + index);
  }
  const errors = [];
  const order = [source.provider, ...STORAGE_PROVIDERS.filter(p => p.id !== source.provider.id)];
  for (const provider of order) {
    try {
      const chunk = await provider.get(storageKey(compact, `c${index}`));
      if (chunk && typeof chunk.d === 'string') return chunk;
    } catch (e) { errors.push(e); }
  }
  if (errors.length) throw new Error(`读取公共存储失败：${errText(errors[0])}`);
  return null;
}

// kind: 'save' | 'blueprint'
export async function uploadShareCode(kind, data, opts = {}) {
  const code = generateShareCode();
  const compact = compactShareCode(code);
  const encoded = await encodeData(data);
  const chunks = [];
  for (let i = 0; i < encoded.b64.length; i += CHUNK_SIZE) chunks.push(encoded.b64.slice(i, i + CHUNK_SIZE));
  if (chunks.length > 90) throw new Error('内容过大，无法生成共享码');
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
  let lastErr = null;
  for (const provider of STORAGE_PROVIDERS) {
    try {
      for (let i = 0; i < chunks.length; i++) {
        await provider.put(storageKey(compact, `c${i}`), { d: chunks[i], h: fnv1a32(chunks[i]) });
      }
      meta.storage = provider.id;
      await provider.put(storageKey(compact, 'meta'), meta);
      return { code, meta };
    } catch (e) {
      lastErr = e;
      console.warn(`[share] ${provider.id} 上传失败，自动切换下一个公共存储`, e);
    }
  }
  throw new Error(`上传到公共存储失败：${errText(lastErr)}`);
}

export async function downloadShareCode(rawCode, expectedKind) {
  const fmt = validateShareCodeFormat(rawCode, expectedKind);
  if (!fmt.ok) throw shareError('FORMAT', fmt.message);
  const code = fmt.code;
  const compact = compactShareCode(code);
  const found = await readShareMeta(compact);
  if (!found) throw shareError('NOT_FOUND', '没有找到这个码对应的内容，请检查是否输错');
  const { meta, source } = found;
  const mv = Number(meta.v) || 1;
  if (mv > SHARE_FORMAT_VERSION) throw shareError('VERSION', `这个码由更新版本（${meta.appVersion || ('v' + mv)}）生成，请先更新游戏再导入`);
  if (expectedKind && meta.kind !== expectedKind) {
    throw shareError('KIND', expectedKind === 'save' ? '这是一个蓝图码，不是存档码' : '这是一个存档码，不是蓝图码');
  }
  const n = Math.max(0, Math.floor(Number(meta.chunks) || 0));
  if (!n || n > 100) throw shareError('CORRUPT', '这个码的数据已损坏');
  const parts = [];
  for (let i = 0; i < n; i++) {
    const chunk = await readShareChunk(compact, i, source);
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


