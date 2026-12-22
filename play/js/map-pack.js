// 星核工厂 —— 地图整包压缩传输（P2P 加入房间时替代数百个逐个 JSON 分块）
// 二进制布局：terrain[u8] + ore[u8] + fog[u8] + oreAmt[u32 little-endian]
export const MAP_PACK_SLICE_CHARS = 48000;

export function bytesToB64(bytes) {
  let s = ''; const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(s);
}
export function b64ToBytes(b64) {
  const bin = atob(b64); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function mapSlots(w, h) { const n = w * h; return { terrain: 0, ore: n, fog: 2 * n, oreAmt: 3 * n, bytes: 3 * n + 4 * n }; }

export function encodeMapRaw(map, fog, w, h) {
  const n = w * h, s = mapSlots(w, h);
  const out = new Uint8Array(s.bytes);
  const terrain = map.terrain || [], ore = map.ore || [], oreAmt = map.oreAmt || [];
  for (let i = 0; i < n; i++) {
    out[s.terrain + i] = (Number(terrain[i]) || 0) & 255;
    out[s.ore + i] = (Number(ore[i]) || 0) & 255;
    out[s.fog + i] = (fog && fog[i]) ? 1 : 0;
  }
  const dv = new DataView(out.buffer, s.oreAmt, n * 4);
  for (let i = 0; i < n; i++) dv.setUint32(i * 4, Math.max(0, Math.round(Number(oreAmt[i]) || 0)) >>> 0, true);
  return out;
}

export function decodeMapRaw(bytes, w, h) {
  const n = w * h, s = mapSlots(w, h);
  if (!bytes || bytes.length < s.bytes) throw new Error('地图数据长度不正确');
  const terrain = new Uint8Array(n), ore = new Uint8Array(n), fog = new Uint8Array(n), oreAmt = new Uint32Array(n);
  terrain.set(bytes.subarray(s.terrain, s.terrain + n));
  ore.set(bytes.subarray(s.ore, s.ore + n));
  fog.set(bytes.subarray(s.fog, s.fog + n));
  const dv = new DataView(bytes.buffer, bytes.byteOffset + s.oreAmt, n * 4);
  for (let i = 0; i < n; i++) oreAmt[i] = dv.getUint32(i * 4, true);
  return { terrain, ore, oreAmt, fog };
}

async function gzipBytes(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  return new Uint8Array(buf);
}
async function gunzipBytes(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持地图解压');
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new Uint8Array(buf);
}

export async function encodeMapPack(map, fog, w, h) {
  const raw = encodeMapRaw(map, fog, w, h);
  let gz = null;
  try { gz = await gzipBytes(raw); } catch (e) { gz = null; }
  const payload = gz || raw;
  return { gz: !!gz, b64: bytesToB64(payload) };
}

export async function decodeMapPack(b64, gz, w, h) {
  let bytes = b64ToBytes(b64);
  if (gz) bytes = await gunzipBytes(bytes);
  return decodeMapRaw(bytes, w, h);
}

export function slicePack(b64, size = MAP_PACK_SLICE_CHARS) {
  const out = [];
  const step = Math.max(1024, size | 0);
  for (let i = 0; i < b64.length; i += step) out.push(b64.slice(i, i + step));
  return out.length ? out : [''];
}