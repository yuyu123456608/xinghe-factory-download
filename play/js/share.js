// 星核工厂 —— 存档码 / 蓝图码：把压缩后的数据分块存到公共匿名 JSON 存储（MantleDB）
// 码格式：16 位小写英文数字，显示为 xxxx-xxxx-xxxx-xxxx；数据离线可被任何人按码读取。
const API_BASE = 'https://mantledb.sh/v2';
const NS_PREFIX = 'xh-';
const CODE_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const CODE_LEN = 16;
const CHUNK_SIZE = 48000;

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
  const ns = NS_PREFIX + compact;
  const encoded = await encodeData(data);
  const chunks = [];
  for (let i = 0; i < encoded.b64.length; i += CHUNK_SIZE) chunks.push(encoded.b64.slice(i, i + CHUNK_SIZE));
  if (chunks.length > 90) throw new Error('内容过大，无法生成共享码');
  for (let i = 0; i < chunks.length; i++) {
    await putEntry(ns, 'c' + i, { d: chunks[i] });
  }
  const meta = {
    v: 1,
    kind,
    name: String(opts.name || '').slice(0, 60),
    fmt: encoded.fmt,
    chunks: chunks.length,
    createdAt: Date.now()
  };
  await putEntry(ns, 'meta', meta);
  return { code, meta };
}

export async function downloadShareCode(rawCode, expectedKind) {
  const code = sanitizeShareCode(rawCode);
  if (!isValidShareCode(code)) throw new Error('码格式不对，应为 xxxx-xxxx-xxxx-xxxx（小写英文和数字）');
  const ns = NS_PREFIX + compactShareCode(code);
  const meta = await getEntry(ns, 'meta');
  if (!meta || typeof meta !== 'object' || meta.v !== 1) throw new Error('没有找到这个码对应的内容，请检查是否输错');
  if (expectedKind && meta.kind !== expectedKind) {
    throw new Error(expectedKind === 'save' ? '这是一个蓝图码，不是存档码' : '这是一个存档码，不是蓝图码');
  }
  const n = Math.max(0, Math.floor(Number(meta.chunks) || 0));
  if (!n || n > 100) throw new Error('这个码的数据已损坏');
  const parts = [];
  for (let i = 0; i < n; i++) {
    const chunk = await getEntry(ns, 'c' + i);
    if (!chunk || typeof chunk.d !== 'string') throw new Error('这个码的数据不完整或已损坏');
    parts.push(chunk.d);
  }
  let data;
  try {
    data = await decodeData(meta.fmt, parts.join(''));
  } catch (e) {
    throw new Error('这个码的数据无法解析，可能已损坏');
  }
  return { code, meta, data };
}