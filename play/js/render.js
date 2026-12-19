// 星核工厂 —— Canvas 2D 渲染器（地形离屏缓存 + 程序化实体绘制）
import { TILE, WORLD_W as W, WORLD_H as H, ITEMS, BUILDINGS, RECIPES, DIRS, FLUID_COLORS, rightOf } from '../shared/data.js';
import { drawItemIcon, roundRect, shade } from './icons.js';

const MAP_PX = 32;
// 384×384 地图改用分块懒加载缓存：每块 16×16 格（512×512 像素），只画可见区域
const CHUNK_TILES = 16;
const CHUNK_PX = CHUNK_TILES * MAP_PX;
const MAX_CHUNKS = 48;
const TERRAIN_COLORS = ['#425e3d', '#1d436c', '#877b5d', '#4b4538', '#5b626a'];
const ORE_COLORS = { 1: '#8fa7b8', 2: '#d98752', 3: '#30343c', 4: '#b7aa91', 5: '#79d76a', 6: '#262321', 7: '#5d8a45', 8: '#2f7fa8' };
const ITEM_COLORS = new Proxy({}, { get: (_, k) => ITEMS[k]?.color || '#aab4bd' });
const OPP = d => (d + 2) % 4;

function hashTile(x, y, s = 0) {
  let h = Math.imul(x + 13, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(s + 3, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function lerpColor(a, b, t) { return a; }

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.mapChunks = new Map(); // key "cx,cy" -> 离屏画布；Map 的插入顺序兼作 LRU
    this.mapBuilt = false;
    this.fogReady = false;
    this.fogCanvas = null;
    this.fogCtx = null;
    this.fogImg = null;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resize() {
    const c = this.canvas;
    c.width = Math.floor(window.innerWidth * this.dpr);
    c.height = Math.floor(window.innerHeight * this.dpr);
    c.style.width = window.innerWidth + 'px'; c.style.height = window.innerHeight + 'px';
  }
  // ── 地形分块缓存 ─────────────────────────────────────────
  buildMap() {
    const st = this.game.state;
    if (!st?.map) return;
    this.mapChunks.clear();
    this.mapBuilt = true;
  }
  chunkKey(x, y) { return Math.floor(x / CHUNK_TILES) + ',' + Math.floor(y / CHUNK_TILES); }
  getChunk(cx, cy) {
    const key = cx + ',' + cy;
    let c = this.mapChunks.get(key);
    if (c) { this.mapChunks.delete(key); this.mapChunks.set(key, c); return c; }
    c = document.createElement('canvas');
    c.width = CHUNK_PX; c.height = CHUNK_PX;
    const ctx = c.getContext('2d');
    const x0 = cx * CHUNK_TILES, y0 = cy * CHUNK_TILES;
    ctx.translate(-x0 * MAP_PX, -y0 * MAP_PX);
    for (let y = y0; y < Math.min(H, y0 + CHUNK_TILES); y++) {
      for (let x = x0; x < Math.min(W, x0 + CHUNK_TILES); x++) this.drawMapTile(ctx, x, y);
    }
    this.mapChunks.set(key, c);
    while (this.mapChunks.size > MAX_CHUNKS) {
      const oldest = this.mapChunks.keys().next().value;
      this.mapChunks.delete(oldest);
    }
    return c;
  }
  updateMapTile(x, y) {
    if (!this.mapBuilt || !this.game.state?.map) return;
    this.mapChunks.delete(this.chunkKey(x, y));
  }
  // ── 探索迷雾（1 像素 = 1 格，绘制时最近邻放大成黑色迷雾）──
  buildFog() {
    const st = this.game.state;
    if (!st) { this.fogReady = false; return; }
    if (!Array.isArray(st.fog) || st.fog.length !== W * H) st.fog = new Array(W * H).fill(0);
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = W; this.fogCanvas.height = H;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.fogImg = this.fogCtx.createImageData(W, H);
    const data = this.fogImg.data, fog = st.fog;
    for (let i = 0; i < W * H; i++) {
      const o = i * 4;
      data[o] = 5; data[o + 1] = 10; data[o + 2] = 16;
      data[o + 3] = fog[i] ? 0 : 255;
    }
    this.fogCtx.putImageData(this.fogImg, 0, 0);
    this.fogReady = true;
  }
  revealFogTiles(tiles) {
    const st = this.game.state;
    if (!st) return;
    if (!Array.isArray(st.fog) || st.fog.length !== W * H) st.fog = new Array(W * H).fill(0);
    if (!this.fogReady) this.buildFog();
    const fog = st.fog, data = this.fogImg.data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (const i of tiles || []) {
      if (!Number.isInteger(i) || i < 0 || i >= W * H) continue;
      fog[i] = 1;
      const x = i % W, y = (i / W) | 0, o = i * 4;
      if (data[o + 3] !== 0) {
        data[o + 3] = 0;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 >= x0 && y1 >= y0) this.fogCtx.putImageData(this.fogImg, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  }
  drawMapTile(ctx, x, y) {
    const st = this.game.state;
    const i = y * W + x, t = st.map.terrain[i], ore = st.map.ore[i], amt = st.map.oreAmt[i];
    const px = x * MAP_PX, py = y * MAP_PX;
    const h = hashTile(x, y, st.seed % 97);
    // 基础地形
    let col = TERRAIN_COLORS[t] || TERRAIN_COLORS[0];
    ctx.fillStyle = col; ctx.fillRect(px, py, MAP_PX, MAP_PX);
    if (t === 0) {
      const g = ctx.createLinearGradient(px, py, px + MAP_PX, py + MAP_PX);
      g.addColorStop(0, h > 0.5 ? '#46633f' : '#3e5939'); g.addColorStop(1, h > 0.5 ? '#3b5637' : '#45613f');
      ctx.fillStyle = g; ctx.fillRect(px, py, MAP_PX, MAP_PX);
      // 草叶
      ctx.strokeStyle = 'rgba(125,165,95,.28)'; ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        const gx = px + hashTile(x, y, k + 5) * MAP_PX, gy = py + hashTile(x, y, k + 11) * MAP_PX;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + (k % 2 ? 2 : -2), gy - 4); ctx.stroke();
      }
    } else if (t === 1) {
      const g = ctx.createLinearGradient(px, py, px, py + MAP_PX);
      g.addColorStop(0, '#1b3f67'); g.addColorStop(1, '#163558');
      ctx.fillStyle = g; ctx.fillRect(px, py, MAP_PX, MAP_PX);
      ctx.strokeStyle = `rgba(130,190,240,${0.10 + h * 0.12})`; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px + 4 + h * 8, py + 9); ctx.quadraticCurveTo(px + 12, py + 6, px + 23, py + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 8, py + 22); ctx.quadraticCurveTo(px + 17, py + 19 + h * 3, px + 27, py + 23); ctx.stroke();
      // 岸边泡沫
      const nbs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
      for (const [dx, dy] of nbs) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (st.map.terrain[ny * W + nx] !== 1) {
          ctx.fillStyle = 'rgba(205,232,245,.35)';
          if (dy === -1) ctx.fillRect(px, py, MAP_PX, 2.5); else if (dy === 1) ctx.fillRect(px, py + MAP_PX - 2.5, MAP_PX, 2.5);
          else if (dx === -1) ctx.fillRect(px, py, 2.5, MAP_PX); else ctx.fillRect(px + MAP_PX - 2.5, py, 2.5, MAP_PX);
        }
      }
    } else if (t === 2) {
      ctx.fillStyle = h > 0.5 ? '#8b7e60' : '#7f7357'; ctx.fillRect(px, py, MAP_PX, MAP_PX);
      ctx.fillStyle = 'rgba(240,225,180,.14)'; for (let k = 0; k < 5; k++) ctx.fillRect(px + hashTile(x, y, k) * 28, py + hashTile(x, y, k + 20) * 28, 2, 2);
    } else if (t === 3) {
      ctx.fillStyle = h > 0.5 ? '#50493b' : '#474134'; ctx.fillRect(px, py, MAP_PX, MAP_PX);
      ctx.fillStyle = 'rgba(30,26,20,.28)'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(px + hashTile(x, y, k) * 28, py + hashTile(x, y, k + 8) * 28, 3.5, 2, h * 3, 0, 6.28); ctx.fill(); }
    } else if (t === 4) {
      // 自然山崖：暖灰褐岩体、受光面与背光面、斜向裂隙、岩顶植被与底部碎石
      const cAt = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= H) ? -1 : st.map.terrain[yy * W + xx];
      const upC = cAt(x, y - 1) === 4, downC = cAt(x, y + 1) === 4, leftC = cAt(x - 1, y) === 4, rightC = cAt(x + 1, y) === 4;
      const g = ctx.createLinearGradient(px, py, px + MAP_PX * 0.8, py + MAP_PX);
      g.addColorStop(0, h > 0.5 ? '#857763' : '#786c5a');
      g.addColorStop(0.45, h > 0.5 ? '#625849' : '#594f42');
      g.addColorStop(1, h > 0.5 ? '#3f382f' : '#38322a');
      ctx.fillStyle = g; ctx.fillRect(px, py, MAP_PX, MAP_PX);
      // 大块岩面：每个岩面分受光面与背光面，形成山石体积感
      const rockFaces = [
        { x: px + 2 + hashTile(x, y, 201) * 6, y: py + 3 + hashTile(x, y, 211) * 6, w: 12 + hashTile(x, y, 221) * 7, hh: 11 + hashTile(x, y, 231) * 8 },
        { x: px + 14 + hashTile(x, y, 241) * 7, y: py + 11 + hashTile(x, y, 251) * 7, w: 9 + hashTile(x, y, 261) * 6, hh: 8 + hashTile(x, y, 271) * 6 }
      ];
      for (let k = 0; k < rockFaces.length; k++) {
        const f = rockFaces[k], rx = f.x, ry = f.y, rw = f.w, rh = f.hh;
        const tipX = rx + rw * (0.45 + hashTile(x, y, 281 + k) * 0.2), tipY = ry;
        ctx.beginPath(); ctx.moveTo(rx, ry + rh * 0.75); ctx.lineTo(rx + rw * 0.22, ry + rh * 0.12); ctx.lineTo(tipX, tipY); ctx.lineTo(rx + rw, ry + rh * 0.42); ctx.lineTo(rx + rw * 0.78, ry + rh); ctx.lineTo(rx + rw * 0.18, ry + rh * 0.95); ctx.closePath();
        ctx.fillStyle = k === 0 ? 'rgba(190,177,152,.20)' : 'rgba(205,194,170,.16)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(rx + rw, ry + rh * 0.42); ctx.lineTo(rx + rw * 0.78, ry + rh); ctx.lineTo(rx + rw * 0.5, ry + rh * 0.62); ctx.closePath();
        ctx.fillStyle = 'rgba(24,20,16,.26)'; ctx.fill();
        ctx.strokeStyle = 'rgba(28,24,20,.4)'; ctx.lineWidth = 0.9; ctx.stroke();
      }
      // 斜向裂隙与短岩纹，避免整齐平行线
      ctx.strokeStyle = 'rgba(20,16,12,.38)'; ctx.lineWidth = 1.1;
      const crackX = px + 6 + hashTile(x, y, 301) * 14, crackY = py + 5 + hashTile(x, y, 311) * 12;
      ctx.beginPath(); ctx.moveTo(crackX, crackY); ctx.lineTo(crackX + 5 + hashTile(x, y, 321) * 5, crackY + 6 + hashTile(x, y, 331) * 5); ctx.lineTo(crackX + 3 + hashTile(x, y, 341) * 6, crackY + 13 + hashTile(x, y, 351) * 4); ctx.stroke();
      ctx.strokeStyle = 'rgba(225,214,190,.18)'; ctx.lineWidth = 0.9;
      for (let k = 0; k < 3; k++) {
        const sx = px + 3 + hashTile(x, y, 361 + k) * 18, sy = py + 6 + hashTile(x, y, 371 + k) * 19;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 4 + hashTile(x, y, 381 + k) * 4, sy + 2.5); ctx.stroke();
      }
      // 岩顶植被：上方不是悬崖时，长出草丛与苔藓
      if (!upC) {
        ctx.fillStyle = 'rgba(74,96,52,.55)';
        ctx.beginPath(); ctx.ellipse(px + 9 + h * 8, py + 3.5, 8 + h * 3, 3.2, 0, 0, 6.28); ctx.fill();
        ctx.strokeStyle = '#6b8a4a'; ctx.lineWidth = 1;
        for (let k = 0; k < 5; k++) {
          const gx = px + 4 + hashTile(x, y, 401 + k) * 24, gh = 3 + hashTile(x, y, 411 + k) * 4;
          ctx.beginPath(); ctx.moveTo(gx, py + 5); ctx.lineTo(gx + (k % 2 ? 1.5 : -1.5), py + 5 - gh); ctx.stroke();
        }
      }
      // 崖底：下方不是悬崖时用阴影与碎石收边
      if (!downC) {
        const sg = ctx.createLinearGradient(px, py + MAP_PX - 7, px, py + MAP_PX);
        sg.addColorStop(0, 'rgba(15,12,9,0)'); sg.addColorStop(1, 'rgba(15,12,9,.45)');
        ctx.fillStyle = sg; ctx.fillRect(px, py + MAP_PX - 7, MAP_PX, 7);
        for (let k = 0; k < 4; k++) {
          const sx = px + 2 + hashTile(x, y, 421 + k) * 27, sy = py + MAP_PX - 1 - hashTile(x, y, 431 + k) * 2;
          ctx.fillStyle = k % 2 ? '#5b5144' : '#463e34';
          ctx.beginPath(); ctx.arc(sx, sy, 1.6 + hashTile(x, y, 441 + k) * 1.5, 0, 6.28); ctx.fill();
        }
      }
      // 侧边不规则咬合：用邻格地面颜色切出小锯齿，打破整齐的方格边界
      const nbL = cAt(x - 1, y), nbR = cAt(x + 1, y);
      if (!leftC && nbL >= 0) {
        ctx.fillStyle = TERRAIN_COLORS[nbL] || TERRAIN_COLORS[0];
        ctx.beginPath(); ctx.moveTo(px, py + h * 8); ctx.lineTo(px + 3.5 + h * 2, py + 6 + hashTile(x, y, 451) * 8); ctx.lineTo(px + 1.2, py + 16 + hashTile(x, y, 461) * 6); ctx.lineTo(px, py + 24); ctx.closePath(); ctx.fill();
      }
      if (!rightC && nbR >= 0) {
        ctx.fillStyle = TERRAIN_COLORS[nbR] || TERRAIN_COLORS[0];
        ctx.beginPath(); ctx.moveTo(px + MAP_PX, py + 5 + h * 6); ctx.lineTo(px + MAP_PX - 3 - h * 2, py + 11 + hashTile(x, y, 471) * 7); ctx.lineTo(px + MAP_PX - 1, py + 21 + hashTile(x, y, 481) * 5); ctx.lineTo(px + MAP_PX, py + 27); ctx.closePath(); ctx.fill();
      }
      // 苔藓斑点
      if (hashTile(x, y, 491) < 0.45) {
        ctx.fillStyle = 'rgba(82,104,56,.45)';
        ctx.beginPath(); ctx.ellipse(px + 6 + hashTile(x, y, 501) * 18, py + 8 + hashTile(x, y, 511) * 16, 3 + hashTile(x, y, 521) * 3, 1.8, h * 2, 0, 6.28); ctx.fill();
      }
    }
    // 普通地形保留很淡的网格辅助线；山崖不画方格线，避免看起来像人造砖墙
    if (t !== 4) {
      ctx.strokeStyle = 'rgba(0,0,0,.06)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, MAP_PX - 1, MAP_PX - 1);
    }

    if (!ore || amt <= 0) return;
    if (ore === 7) { // 树
      const cx = px + 16 + (hashTile(x, y, 3) - 0.5) * 6, cy = py + 16 + (hashTile(x, y, 4) - 0.5) * 6;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx + 3, cy + 9, 10, 5, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#5d4228'; ctx.fillRect(cx - 2, cy, 4, 11);
      const greens = ['#2e5a33', '#3a6e3c', '#4f8445'];
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.arc(cx + (k - 1) * 5, cy - 4 - (k === 1 ? 5 : 0), 8 - k * 0.8, 0, 6.28);
        ctx.fillStyle = greens[(k + Math.floor(h * 3)) % 3]; ctx.fill();
      }
      ctx.fillStyle = 'rgba(190,230,150,.22)'; ctx.beginPath(); ctx.arc(cx - 3, cy - 8, 3.5, 0, 6.28); ctx.fill();
      return;
    }
    if (ore === 8) { // 鱼群：水面下移动的深色鱼影
      for (let k = 0; k < 2; k++) {
        const cx = px + 8 + hashTile(x, y, k + 401) * 16, cy = py + 9 + hashTile(x, y, k + 431) * 14;
        ctx.fillStyle = 'rgba(6,18,34,.72)';
        ctx.beginPath(); ctx.ellipse(cx, cy, 4.2, 2.1, hashTile(x, y, k + 461) * 1.2 - 0.6, 0, 6.28); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx + 3.2, cy); ctx.lineTo(cx + 6.6, cy - 2.4); ctx.lineTo(cx + 6.6, cy + 2.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(150,205,235,.28)'; ctx.beginPath(); ctx.ellipse(cx - 1, cy - 0.7, 1.8, 0.6, 0, 0, 6.28); ctx.fill();
      }
      return;
    }
    // 矿脉 / 油田
    const c = ORE_COLORS[ore] || '#aaa';
    const dense = Math.min(1, amt / 12000);
    const count = ore === 6 ? 3 : Math.round(4 + dense * 6);
    for (let k = 0; k < count; k++) {
      const rx = px + 4 + hashTile(x, y, k + 31) * 24, ry = py + 4 + hashTile(x, y, k + 61) * 24, r = 2 + hashTile(x, y, k + 91) * 3.5;
      if (ore === 6) {
        ctx.fillStyle = 'rgba(15,14,14,.85)'; ctx.beginPath(); ctx.ellipse(rx, ry, r * 1.6, r, 0.5, 0, 6.28); ctx.fill();
        ctx.fillStyle = 'rgba(140,120,220,.35)'; ctx.beginPath(); ctx.ellipse(rx - 1, ry - 1, r * 0.6, r * 0.35, 0.5, 0, 6.28); ctx.fill();
      } else {
        ctx.beginPath();
        for (let j = 0; j < 5; j++) { const a = j / 5 * 6.283 + k; ctx.lineTo(rx + Math.cos(a) * r * 1.15, ry + Math.sin(a) * r); }
        ctx.closePath(); ctx.fillStyle = shade(c.startsWith('#') ? c : '#999999', 0.8 + (k % 3) * 0.17); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.8; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(rx - r * 0.25, ry - r * 0.3, r * 0.25, 0, 6.28); ctx.fill();
      }
    }
  }

  // ── 坐标换算 ─────────────────────────────────────────────
  worldToScreen(wx, wy) {
    const g = this.game, cam = g.camera, z = g.zoom;
    return { x: (wx - cam.x) * TILE * z + window.innerWidth / 2, y: (wy - cam.y) * TILE * z + window.innerHeight / 2 };
  }
  screenToWorld(sx, sy) {
    const g = this.game, cam = g.camera, z = g.zoom;
    return { x: (sx - window.innerWidth / 2) / (TILE * z) + cam.x, y: (sy - window.innerHeight / 2) / (TILE * z) + cam.y };
  }

  // ── 主渲染 ──────────────────────────────────────────────
  draw(now, dt) {
    const g = this.game, st = g.state, ctx = this.ctx;
    if (!st) return;
    if (!this.mapBuilt) this.buildMap();
    const dpr = this.dpr, Wpx = window.innerWidth, Hpx = window.innerHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0a0f15'; ctx.fillRect(0, 0, Wpx, Hpx);

    ctx.save();
    ctx.translate(Wpx / 2, Hpx / 2);
    ctx.scale(TILE * g.zoom, TILE * g.zoom);
    ctx.translate(-g.camera.x, -g.camera.y);

    // 地图（只绘制可见范围内的分块）
    if (this.mapBuilt) {
      const halfW0 = Wpx / 2 / (TILE * g.zoom), halfH0 = Hpx / 2 / (TILE * g.zoom);
      const cx0 = Math.max(0, Math.floor((g.camera.x - halfW0) / CHUNK_TILES));
      const cx1 = Math.min(Math.ceil(W / CHUNK_TILES) - 1, Math.floor((g.camera.x + halfW0) / CHUNK_TILES));
      const cy0 = Math.max(0, Math.floor((g.camera.y - halfH0) / CHUNK_TILES));
      const cy1 = Math.min(Math.ceil(H / CHUNK_TILES) - 1, Math.floor((g.camera.y + halfH0) / CHUNK_TILES));
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const chunk = this.getChunk(cx, cy);
        const tx = cx * CHUNK_TILES, ty = cy * CHUNK_TILES;
        const tw = Math.min(CHUNK_TILES, W - tx), th = Math.min(CHUNK_TILES, H - ty);
        ctx.drawImage(chunk, 0, 0, tw * MAP_PX, th * MAP_PX, tx, ty, tw, th);
      }
    }
    // 地图外景物/边界
    ctx.strokeStyle = 'rgba(140,170,200,.25)'; ctx.lineWidth = 0.15; ctx.strokeRect(0, 0, W, H);

    // 可见范围（世界单位）
    const halfW = Wpx / 2 / (TILE * g.zoom), halfH = Hpx / 2 / (TILE * g.zoom);
    const minX = g.camera.x - halfW - 2, maxX = g.camera.x + halfW + 2, minY = g.camera.y - halfH - 2, maxY = g.camera.y + halfH + 2;
    const visible = (x, y, m = 2) => x >= minX - m && x <= maxX + m && y >= minY - m && y <= maxY + m;

    // 建造网格
    if (g.selected || g.mode !== 'normal') this.drawGrid(ctx, minX, maxX, minY, maxY);

    // 实体列表
    const ents = Object.values(st.entities || {});
    const ctxObj = { g, st, now, dt, visible };
    // 酸液弹落点预警：画在地面层，让玩家能看清落点并提前走开
    for (const s of st.acidShots || []) if (visible(s.tx, s.ty, 1)) this.drawAcidWarning(ctx, s, ctxObj);

    // 铁轨（先画）
    for (const e of ents) if (e.type === 'rail' && !e.ghost && visible(e.x, e.y, 2)) this.drawRail(ctx, e, ctxObj);
    // 电线杆之间的电线
    this.drawPowerWires(ctx, ents, ctxObj);
    // 电路信号线
    if (st.circuits?.length) this.drawCircuitWires(ctx, ents, ctxObj);

    // 普通实体（按类型绘制，先传送带等地面层，再高物体）
    const groundTypes = new Set(['belt', 'underground', 'splitter', 'wall', 'rail', 'lamp', 'combinator', 'tile', 'mine']);
    for (const e of ents) {
      if (e.ghost) continue;
      if (groundTypes.has(BUILDINGS[e.type]?.draw) || groundTypes.has(e.type)) continue;
      if (!visible(e.x, e.y, 2.5)) continue;
      this.drawEntity(ctx, e, ctxObj);
    }
    for (const e of ents) {
      if (e.ghost) continue;
      if (!(groundTypes.has(BUILDINGS[e.type]?.draw) || groundTypes.has(e.type))) continue;
      if (e.type === 'rail' || e.type === 'train') continue;
      if (!visible(e.x, e.y, 2.5)) continue;
      this.drawEntity(ctx, e, ctxObj);
    }
    // 列车
    for (const e of ents) if (e.type === 'train' && !e.ghost && visible(e.locoX ?? e.x, e.locoY ?? e.y, 8)) this.drawTrain(ctx, e, ctxObj);
    // 蓝图幽灵
    for (const e of ents) if (e.ghost && visible(e.x, e.y, 1.5)) this.drawGhost(ctx, e.type, e.x + 0.5, e.y + 0.5, e.dir, ctxObj, 0.55);

    // 机器人
    for (const b of st.bots || []) if (visible(b.px, b.py, 1)) this.drawBot(ctx, b, ctxObj);
    // 虫巢、敌人
    for (const n of st.nests || []) if (visible(n.x, n.y, 3)) this.drawNest(ctx, n, ctxObj);
    for (const en of st.enemies || []) {
      if (!visible(en.x, en.y, 2)) continue;
      if (en.kind === 'spitter') this.drawSpitter(ctx, en, ctxObj); else this.drawBiter(ctx, en, ctxObj);
    }
    // 玩家
    for (const pid in st.players) {
      const p = st.players[pid];
      if (p.online === false || p.dead) continue;
      if (!visible(p.x, p.y, 2)) continue;
      this.drawPlayer(ctx, p, pid === g.playerId, ctxObj);
    }
    // 战斗胶囊召唤的跟随无人机
    for (const f of st.followers || []) {
      if (!visible(f.x, f.y, 1.5)) continue;
      ctx.save(); ctx.translate(f.x, f.y);
      const t = o.now * 4 + (f.id || 0);
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0.05, 0.28, 0.22, 0.09, 0, 0, 6.28); ctx.fill();
      const col = f.kind === 'destroyer' ? '#ff8a5b' : f.kind === 'distractor' ? '#8fd0ff' : '#7fe6a4';
      ctx.fillStyle = '#2b353e'; ctx.beginPath(); ctx.arc(0, 0, 0.2, 0, 6.28); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 0.045; ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(Math.sin(t) * 0.05, -0.02, 0.07, 0, 6.28); ctx.fill();
      ctx.strokeStyle = 'rgba(210,230,245,.55)'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(-0.24, -0.05); ctx.lineTo(0.24, -0.05); ctx.stroke();
      ctx.restore();
    }
    // 喷吐虫的酸液弹
    for (const s of st.acidShots || []) if (visible(s.x, s.y, 1)) this.drawAcidShot(ctx, s, ctxObj);

    // 射击、爆炸、采集等瞬时特效
    this.drawEffects(ctx, ctxObj);
    // 鼠标悬停/选中高亮
    this.drawHighlights(ctx, ctxObj);
    // 建造预览
    this.drawPlacement(ctx, ctxObj);
    // 探索迷雾：覆盖所有未探索区域的地形、矿石、建筑与特效
    if (!this.fogReady) this.buildFog();
    if (this.fogReady) {
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.fogCanvas, 0, 0, W, H);
      ctx.restore();
    }

    ctx.restore();

    // 昼夜遮罩与灯光
    this.drawNight(ctxObj, Wpx, Hpx, dpr);

    // 屏幕边缘受伤红色脉冲/低血量效果可以留给 HTML 覆盖层
  }

  drawGrid(ctx, minX, maxX, minY, maxY) {
    const x0 = Math.max(0, Math.floor(minX)), x1 = Math.min(W, Math.ceil(maxX));
    const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(H, Math.ceil(maxY));
    ctx.save();
    ctx.strokeStyle = 'rgba(200,225,245,.08)'; ctx.lineWidth = 0.025;
    ctx.beginPath();
    for (let x = x0; x <= x1; x++) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
    for (let y = y0; y <= y1; y++) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
    ctx.stroke(); ctx.restore();
  }

  // ── 电线 ────────────────────────────────────────────────
  drawPowerWires(ctx, ents) {
    const poles = ents.filter(e => !e.ghost && BUILDINGS[e.type]?.pole);
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < poles.length; i++) for (let j = i + 1; j < poles.length; j++) {
      const a = poles[i], b = poles[j];
      const ax = a.x + 0.5, ay = a.y + 0.5, bx = b.x + 0.5, by = b.y + 0.5;
      const d = Math.hypot(ax - bx, ay - by);
      if (d > Math.min(a.pole.wire, b.pole.wire) + 0.5) continue;
      const mx = (ax + bx) / 2, my = (ay + by) / 2 + Math.min(0.45, d * 0.05);
      ctx.strokeStyle = 'rgba(8,12,16,.8)'; ctx.lineWidth = 0.055;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,140,86,.7)'; ctx.lineWidth = 0.022;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
    }
    ctx.restore();
  }
  drawCircuitWires(ctx, ents) {
    try {
      ctx.save(); ctx.lineCap = 'round';
      for (const c of this.game.state.circuits) {
        const a = this.game.state.entities[c.a], b = this.game.state.entities[c.b];
        if (!a || !b) continue;
        const ax = a.x + 0.5, ay = a.y + 0.5, bx = b.x + 0.5, by = b.y + 0.5;
        const off = c.color === 'red' ? 0.1 : -0.1;
        ctx.strokeStyle = c.color === 'red' ? '#ff5c58' : '#57d77a';
        ctx.lineWidth = 0.04; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.moveTo(ax + off, ay - off); ctx.lineTo(bx + off, by - off); ctx.stroke();
      }
      ctx.restore();
    } catch (e) { /* ignore */ }
  }

  // ── 实体绘制分发 ─────────────────────────────────────────
  drawEntity(ctx, e, o) {
    const def = BUILDINGS[e.type];
    if (!def) return;
    const draw = def.draw;
    const cx = e.x + 0.5, cy = e.y + 0.5;
    // 阴影
    if (draw !== 'rail') { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(cx + 0.06, cy + 0.1, 0.4, 0.27, 0, 0, 6.283); ctx.fill(); }
    switch (draw) {
      case 'belt': this.drawBelt(ctx, e, o); break;
      case 'underground': this.drawUnderground(ctx, e, o); break;
      case 'splitter': this.drawSplitter(ctx, e, o); break;
      case 'inserter': this.drawInserter(ctx, e, o); break;
      case 'chest': this.drawChest(ctx, e, o); break;
      case 'pipe': this.drawPipeEntity(ctx, e, o); break;
      case 'tank': this.drawTank(ctx, e, o); break;
      case 'boiler': this.drawBoiler(ctx, e, o); break;
      case 'engine': this.drawSteamEngine(ctx, e, o); break;
      case 'solar': this.drawSolar(ctx, e, o); break;
      case 'battery': this.drawAccumulator(ctx, e, o); break;
      case 'pole': this.drawPole(ctx, e, o); break;
      case 'drill': this.drawDrill(ctx, e, o); break;
      case 'pumpjack': this.drawPumpjack(ctx, e, o); break;
      case 'furnace': this.drawFurnace(ctx, e, o); break;
      case 'assembler': this.drawAssembler(ctx, e, o); break;
      case 'refinery': this.drawRefinery(ctx, e, o); break;
      case 'chemical': this.drawChemical(ctx, e, o); break;
      case 'lab': this.drawLab(ctx, e, o); break;
      case 'roboport': this.drawRoboport(ctx, e, o); break;
      case 'turret': this.drawTurret(ctx, e, o); break;
      case 'wall': this.drawWall(ctx, e, o); break;
      case 'ruin': this.drawRuin(ctx, e, o); break;
      case 'tombstone': this.drawTombstone(ctx, e, o); break;
      case 'radar': this.drawRadar(ctx, e, o); break;
      case 'combinator': this.drawCombinator(ctx, e, o); break;
      case 'lamp': this.drawLamp(ctx, e, o); break;
      case 'silo': this.drawSilo(ctx, e, o); break;
      case 'station': this.drawStation(ctx, e, o); break;
      case 'rail': this.drawRail(ctx, e, o); break;
      case 'train': break;
      case 'reactor': this.drawReactor(ctx, e, o); break;
      case 'centrifuge': this.drawCentrifuge(ctx, e, o); break;
      case 'beacon': this.drawBeacon(ctx, e, o); break;
      case 'robot': this.drawRobotEntity(ctx, e, o); break;
      case 'mine': this.drawMine(ctx, e, o); break;
      case 'signal': this.drawSignal(ctx, e, o); break;
      case 'vehicle': this.drawVehicle(ctx, e, o); break;
      case 'tile': this.drawTile(ctx, e, o); break;
      default: this.drawGeneric(ctx, cx, cy, def.color || '#789', e, o);
    }
  }

  drawBeltItems(ctx, e, o, frontOnly = false) {
    if (!e.items?.length) return;
    for (const it of e.items) {
      const x = -0.5 + (e.dir === 0 || e.dir === 2 ? it.p : it.p) ; // 局部坐标：-0.5 → 0.5
      const lx = -0.5 + it.p;
      ctx.save();
      ctx.translate(lx, 0);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(ctx, -0.13, -0.08, 0.26, 0.26, 0.05); ctx.fill();
      const col = ITEM_COLORS[it.it] || '#ccd';
      ctx.fillStyle = col; roundRect(ctx, -0.14, -0.16, 0.28, 0.28, 0.06); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 0.022; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; roundRect(ctx, -0.09, -0.12, 0.11, 0.08, 0.03); ctx.fill();
      if (it.n > 1) { ctx.fillStyle = '#fff'; ctx.font = 'bold 0.22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(it.n), 0.12, 0.24); }
      ctx.restore();
    }
  }
  drawBelt(ctx, e, o) {
    const def = BUILDINGS[e.type];
    const col = ITEMS[def.item]?.color || '#c9a53d';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5); ctx.rotate(e.dir * Math.PI / 2);
    // 底座
    roundRect(ctx, -0.5, -0.4, 1.0, 0.8, 0.1); ctx.fillStyle = '#252b32'; ctx.fill();
    ctx.strokeStyle = '#46525e'; ctx.lineWidth = 0.04; ctx.stroke();
    roundRect(ctx, -0.5, -0.3, 1.0, 0.6, 0.06); ctx.fillStyle = '#313941'; ctx.fill();
    // 移动箭头纹理
    const off = (o.now * 1.9) % 0.32;
    ctx.strokeStyle = col; ctx.lineWidth = 0.065; ctx.globalAlpha = 0.9; ctx.lineCap = 'round';
    for (let k = -2; k <= 2; k++) {
      const x = -0.55 + k * 0.32 + off;
      if (x < -0.48 || x > 0.48) continue;
      ctx.beginPath(); ctx.moveTo(x - 0.09, -0.15); ctx.lineTo(x + 0.02, 0); ctx.lineTo(x - 0.09, 0.15); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // 两侧护栏
    ctx.fillStyle = '#596773'; ctx.fillRect(-0.5, -0.41, 1.0, 0.045); ctx.fillRect(-0.5, 0.365, 1.0, 0.045);
    this.drawBeltItems(ctx, e, o);
    ctx.restore();
  }
  drawUnderground(ctx, e, o) {
    const col = ITEMS['underground-belt']?.color || '#b08c2f';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5); ctx.rotate(e.dir * Math.PI / 2);
    roundRect(ctx, -0.46, -0.4, 0.92, 0.8, 0.12); ctx.fillStyle = '#252b32'; ctx.fill(); ctx.strokeStyle = '#4c5965'; ctx.lineWidth = 0.04; ctx.stroke();
    // 入口/出口罩
    ctx.fillStyle = col; ctx.beginPath();
    if (e.role === 'entry') { ctx.moveTo(-0.38, -0.3); ctx.quadraticCurveTo(0.15, -0.34, 0.16, 0); ctx.quadraticCurveTo(0.15, 0.34, -0.38, 0.3); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#161b20'; ctx.beginPath(); ctx.ellipse(0.04, 0, 0.1, 0.23, 0, 0, 6.28); ctx.fill(); }
    else { ctx.moveTo(0.38, -0.3); ctx.quadraticCurveTo(-0.15, -0.34, -0.16, 0); ctx.quadraticCurveTo(-0.15, 0.34, 0.38, 0.3); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#161b20'; ctx.beginPath(); ctx.ellipse(0.1, 0, 0.13, 0.23, 0, 0, 6.28); ctx.fill(); }
    ctx.strokeStyle = '#e0bd59'; ctx.lineWidth = 0.045; ctx.beginPath(); if (e.role === 'entry') { ctx.moveTo(-0.25, -0.12); ctx.lineTo(-0.1, 0); ctx.lineTo(-0.25, 0.12); } else { ctx.moveTo(0.18, -0.12); ctx.lineTo(0.32, 0); ctx.lineTo(0.18, 0.12); } ctx.stroke();
    this.drawBeltItems(ctx, e, o);
    ctx.restore();
  }
  drawSplitter(ctx, e, o) {
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5); ctx.rotate(e.dir * Math.PI / 2);
    roundRect(ctx, -0.5, -0.46, 1.0, 0.92, 0.14); ctx.fillStyle = '#252b32'; ctx.fill(); ctx.strokeStyle = '#52606c'; ctx.lineWidth = 0.045; ctx.stroke();
    roundRect(ctx, -0.44, -0.4, 0.88, 0.8, 0.1); ctx.fillStyle = '#323b44'; ctx.fill();
    ctx.strokeStyle = '#d2b14c'; ctx.lineWidth = 0.06; ctx.lineCap = 'round';
    const off = (o.now * 1.6) % 0.3;
    for (let k = 0; k < 2; k++) { const x = -0.34 + k * 0.32 + off - 0.15; ctx.beginPath(); ctx.moveTo(x, -0.12); ctx.lineTo(x + 0.12, 0); ctx.lineTo(x, 0.12); ctx.stroke(); }
    ctx.strokeStyle = '#e3c45b'; ctx.beginPath(); ctx.moveTo(0.0, 0); ctx.lineTo(0.26, -0.26); ctx.moveTo(0.0, 0); ctx.lineTo(0.26, 0.26); ctx.stroke();
    ctx.fillStyle = '#d2b14c'; ctx.beginPath(); ctx.arc(-0.28, 0, 0.1, 0, 6.28); ctx.fill();
    this.drawBeltItems(ctx, e, o);
    ctx.restore();
  }
  drawInserter(ctx, e, o) {
    const def = BUILDINGS[e.type], ins = def.inserter;
    const col = ITEMS[def.item]?.color || '#d6b34a';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5); ctx.rotate(e.dir * Math.PI / 2);
    roundRect(ctx, -0.34, -0.3, 0.68, 0.6, 0.12); ctx.fillStyle = '#262d34'; ctx.fill(); ctx.strokeStyle = '#4a5662'; ctx.lineWidth = 0.04; ctx.stroke();
    // 底座转轴
    ctx.fillStyle = shade(col, 0.75); ctx.beginPath(); ctx.arc(-0.05, 0, 0.2, 0, 6.28); ctx.fill(); ctx.strokeStyle = shade(col, 1.2); ctx.lineWidth = 0.04; ctx.stroke();
    ctx.fillStyle = '#10151a'; ctx.beginPath(); ctx.arc(-0.05, 0, 0.07, 0, 6.28); ctx.fill();
    const len = 0.38 + (ins.reach - 1) * 0.26;
    let k = 0;
    if (e.held) k = Math.min(1, e.timer / ins.cycle);
    else k = 0;
    const hx = -len + k * len * 2, hy = k > 0 && k < 1 ? -Math.sin(k * Math.PI) * 0.06 : 0;
    ctx.strokeStyle = '#141a20'; ctx.lineWidth = 0.13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.05, 0); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 0.075;
    ctx.beginPath(); ctx.moveTo(-0.05, 0); ctx.lineTo(hx, hy); ctx.stroke();
    // 夹爪
    ctx.fillStyle = shade(col, 1.2); ctx.beginPath(); ctx.arc(hx, hy, 0.12, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#26303a'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 0.13, hy - 0.1); ctx.moveTo(hx, hy); ctx.lineTo(hx + 0.13, hy + 0.1); ctx.stroke();
    if (e.held) {
      ctx.save(); ctx.translate(hx, hy - 0.1); ctx.fillStyle = ITEM_COLORS[e.held.it] || '#ccd'; roundRect(ctx, -0.14, -0.14, 0.28, 0.28, 0.05); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.025; ctx.stroke(); ctx.restore();
    }
    // 状态小灯
    ctx.fillStyle = e.working ? '#72e08a' : '#704a3d'; ctx.beginPath(); ctx.arc(0.22, 0.2, 0.05, 0, 6.28); ctx.fill();
    if (ins.fuel) { ctx.fillStyle = '#2a3036'; ctx.fillRect(-0.28, 0.22, 0.36, 0.07); const r = Math.min(1, (e.fuel || 0) / (e.fuelMax || 1)); ctx.fillStyle = '#ffb24a'; ctx.fillRect(-0.28, 0.22, 0.36 * r, 0.07); }
    ctx.restore();
  }
  drawChest(ctx, e, o) {
    const def = BUILDINGS[e.type]; const col = ITEMS[def.item]?.color || '#a97843';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5);
    roundRect(ctx, -0.4, -0.34, 0.8, 0.7, 0.08); const g = ctx.createLinearGradient(0, -0.34, 0, 0.36); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.68)); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = shade(col, 0.45); ctx.lineWidth = 0.045; ctx.stroke();
    ctx.strokeStyle = shade(col, 0.5); ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(-0.38, -0.05); ctx.lineTo(0.38, -0.05); ctx.stroke();
    ctx.fillStyle = '#e2c15d'; roundRect(ctx, -0.07, -0.1, 0.14, 0.18, 0.03); ctx.fill();
    if (def.logistic) { ctx.fillStyle = def.logistic === 'requester' ? '#5aa5ff' : def.logistic === 'provider' ? '#ff7a5c' : '#ffd166'; ctx.fillRect(-0.4, -0.4, 0.8, 0.08); }
    ctx.restore();
  }
  fluidColorFor(e) {
    if (!e.fluids) return null;
    let best = null, amt = 0;
    for (const k in e.fluids) if (e.fluids[k] > amt) { amt = e.fluids[k]; best = k; }
    return best ? (FLUID_COLORS[best] || '#6aa7d8') : null;
  }
  fluidNeighbors(ctx, e, o) {
    const st = o.st; const conns = [];
    for (const d of DIRS) {
      const n = st.entities?.[this.game.tileMap?.get((e.y + d.dy) * W + (e.x + d.dx))];
      if (n && !n.ghost && BUILDINGS[n.type]?.fluid) conns.push(d);
    }
    return conns;
  }
  drawPipeEntity(ctx, e, o) {
    const conns = this.fluidNeighbors(ctx, e, o);
    const col = this.fluidColorFor(e) || '#5c6a76';
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save();
    // 中心
    ctx.fillStyle = '#3c464f'; ctx.beginPath(); ctx.arc(cx, cy, 0.28, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#85939f'; ctx.lineWidth = 0.04; ctx.stroke();
    // 连到相邻管道
    for (const d of conns) {
      ctx.strokeStyle = '#3c464f'; ctx.lineWidth = 0.38; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + d.dx * 0.5, cy + d.dy * 0.5); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 0.2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + d.dx * 0.5, cy + d.dy * 0.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.04;
      ctx.beginPath(); ctx.moveTo(cx + d.dx * 0.3 - (d.dy ? 0.07 : 0), cy + d.dy * 0.3 - (d.dx ? 0.07 : 0)); ctx.lineTo(cx + d.dx * 0.5 - (d.dy ? 0.07 : 0), cy + d.dy * 0.5 - (d.dx ? 0.07 : 0)); ctx.stroke();
    }
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, 0.15, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#98a6b2'; ctx.beginPath(); ctx.arc(cx, cy, 0.07, 0, 6.28); ctx.fill();
    if (e.type === 'pump') { ctx.strokeStyle = e.working ? '#72e08a' : '#72614a'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(cx, cy, 0.37, 0, 6.28); ctx.stroke(); }
    ctx.restore();
  }
  drawTank(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5, col = this.fluidColorFor(e) || '#8fa1ae';
    ctx.save();
    roundRect(ctx, cx - 0.42, cy - 0.42, 0.84, 0.88, 0.16); ctx.fillStyle = '#55636f'; ctx.fill(); ctx.strokeStyle = '#9fb0bd'; ctx.lineWidth = 0.045; ctx.stroke();
    // 液位
    const total = Object.values(e.fluids || {}).reduce((s, v) => s + v, 0);
    const level = Math.max(0, Math.min(1, total / (BUILDINGS['storage-tank'].fluid.cap || 1)));
    ctx.save(); roundRect(ctx, cx - 0.34, cy - 0.34, 0.68, 0.72, 0.1); ctx.clip();
    ctx.fillStyle = col; ctx.fillRect(cx - 0.34, cy + 0.38 - 0.72 * level, 0.68, 0.72 * level);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(cx - 0.34, cy + 0.38 - 0.72 * level, 0.16, 0.72 * level);
    ctx.restore();
    ctx.strokeStyle = 'rgba(20,30,40,.4)'; ctx.lineWidth = 0.03; for (const y of [-0.16, 0.1]) { ctx.beginPath(); ctx.moveTo(cx - 0.38, cy + y); ctx.lineTo(cx + 0.38, cy + y); ctx.stroke(); }
    ctx.restore();
  }
  drawBoiler(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5; const col = ITEMS['boiler'].color;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.42, -0.38, 0.84, 0.78, 0.12); const g = ctx.createLinearGradient(-0.42, 0, 0.42, 0); g.addColorStop(0, shade(col, 0.65)); g.addColorStop(0.45, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.6)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.42); ctx.lineWidth = 0.045; ctx.stroke();
    // 火窗
    roundRect(ctx, -0.2, 0.05, 0.4, 0.24, 0.05); ctx.fillStyle = '#1a1613'; ctx.fill();
    if (e.working) { const fg = ctx.createRadialGradient(0, 0.17, 0.01, 0, 0.17, 0.25); fg.addColorStop(0, '#fff0a0'); fg.addColorStop(0.5, '#ff9a3a'); fg.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0.17, 0.25, 0, 6.28); ctx.fill(); }
    // 压力表
    ctx.fillStyle = '#d8e1e7'; ctx.beginPath(); ctx.arc(0.24, -0.18, 0.1, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#39444c'; ctx.lineWidth = 0.025; ctx.stroke();
    ctx.strokeStyle = '#c94a3a'; ctx.beginPath(); ctx.moveTo(0.24, -0.18); ctx.lineTo(0.29 + Math.sin(o.now * 2 + e.id) * 0.035, -0.23); ctx.stroke();
    // 水管接头
    ctx.fillStyle = '#697782'; ctx.fillRect(-0.5, -0.13, 0.1, 0.26); ctx.fillRect(0.4, -0.13, 0.1, 0.26);
    // 燃料槽
    ctx.fillStyle = '#252c33'; roundRect(ctx, -0.36, 0.33, 0.72, 0.08, 0.03); ctx.fill(); ctx.fillStyle = '#ffb24a'; roundRect(ctx, -0.36, 0.33, 0.72 * Math.min(1, (e.fuel || 0) / (e.fuelMax || 1)), 0.08, 0.03); ctx.fill();
    ctx.restore();
  }
  drawSteamEngine(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5; const col = ITEMS['steam-engine'].color;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.42, -0.36, 0.84, 0.74, 0.12); const g = ctx.createLinearGradient(0, -0.36, 0, 0.38); g.addColorStop(0, shade(col, 1.3)); g.addColorStop(1, shade(col, 0.66)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.45); ctx.lineWidth = 0.045; ctx.stroke();
    roundRect(ctx, -0.5, -0.5, 0.2, 0.06, 0.02); ctx.fillStyle = '#7b8893'; ctx.fill(); // 顶部烟囱/管
    ctx.fillStyle = '#222a31'; for (const x of [-0.22, 0, 0.22]) { roundRect(ctx, x - 0.05, -0.18, 0.1, 0.4, 0.04); ctx.fill(); }
    // 活塞动画
    const ph = e.produced > 0 ? (Math.sin(o.now * 12 + e.id) * 0.08) : 0;
    ctx.fillStyle = '#a9b6c1'; ctx.beginPath(); ctx.arc(-0.22 + ph, 0.03, 0.11, 0, 6.28); ctx.fill();
    ctx.fillStyle = e.produced > 0 ? '#84e895' : '#594b44'; ctx.beginPath(); ctx.arc(0.28, 0.24, 0.06, 0, 6.28); ctx.fill();
    ctx.restore();
  }
  drawSolar(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.12);
    roundRect(ctx, -0.45, -0.38, 0.9, 0.76, 0.06); const g = ctx.createLinearGradient(-0.4, -0.35, 0.4, 0.35); g.addColorStop(0, '#5a9ce2'); g.addColorStop(1, '#1c447f'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#b3d2ef'; ctx.lineWidth = 0.045; ctx.stroke();
    ctx.strokeStyle = 'rgba(200,230,255,.3)'; ctx.lineWidth = 0.025; for (const x of [-0.15, 0.15]) { ctx.beginPath(); ctx.moveTo(x, -0.36); ctx.lineTo(x, 0.36); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-0.43, 0); ctx.lineTo(0.43, 0); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(-0.4, -0.34); ctx.lineTo(-0.05, -0.34); ctx.lineTo(-0.28, 0.34); ctx.lineTo(-0.42, 0.34); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawAccumulator(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    const rate = (e.energy || 0) / (e.energyMax || 5e6);
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.34, -0.4, 0.68, 0.8, 0.1); ctx.fillStyle = '#30373c'; ctx.fill(); ctx.strokeStyle = '#89949c'; ctx.lineWidth = 0.045; ctx.stroke();
    ctx.fillStyle = '#a9b4bb'; ctx.fillRect(-0.12, -0.47, 0.24, 0.09);
    for (let i = 0; i < 4; i++) { roundRect(ctx, -0.23, 0.25 - i * 0.16, 0.46, 0.11, 0.03); ctx.fillStyle = i < Math.ceil(rate * 4) ? '#d9c956' : '#464d42'; ctx.fill(); }
    ctx.fillStyle = e.charge > 0 ? '#ffe77a' : e.charge < 0 ? '#ff9f5a' : '#777'; ctx.beginPath(); ctx.arc(0.27, -0.3, 0.055, 0, 6.28); ctx.fill();
    ctx.restore();
  }
  drawPole(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5; const def = BUILDINGS[e.type]; const col = ITEMS[def.item]?.color || '#8a6a45';
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.06, 0.34, 0.28, 0.13, 0, 0, 6.28); ctx.fill();
    roundRect(ctx, -0.16, 0.2, 0.32, 0.16, 0.04); ctx.fillStyle = '#5a6670'; ctx.fill();
    ctx.strokeStyle = def.id === 'wooden-pole' ? '#7a5a3a' : '#8f9eab'; ctx.lineWidth = 0.07; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0.22); ctx.lineTo(0, -0.26); ctx.stroke();
    ctx.strokeStyle = '#aab6c1'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-0.3, -0.2); ctx.lineTo(0.3, -0.2); ctx.moveTo(-0.22, -0.06); ctx.lineTo(0.22, -0.06); ctx.stroke();
    ctx.fillStyle = col; for (const x of [-0.3, 0.3]) { ctx.beginPath(); ctx.arc(x, -0.22, 0.075, 0, 6.28); ctx.fill(); }
    ctx.fillStyle = '#ffe7a3'; ctx.beginPath(); ctx.arc(0, -0.3, 0.05, 0, 6.28); ctx.fill();
    if (def.id === 'big-pole') { ctx.strokeStyle = '#b8c4ce'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(-0.18, -0.2); ctx.lineTo(0, -0.46); ctx.lineTo(0.18, -0.2); ctx.stroke(); ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.arc(0, -0.48, 0.07, 0, 6.28); ctx.fill(); }
    ctx.restore();
  }
  drawDrill(ctx, e, o) {
    const def = BUILDINGS[e.type], col = ITEMS[def.item]?.color || '#a7794d';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5); ctx.rotate(e.dir * Math.PI / 2);
    roundRect(ctx, -0.44, -0.42, 0.88, 0.84, 0.1); const g = ctx.createLinearGradient(0, -0.42, 0, 0.42); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.62)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.42); ctx.lineWidth = 0.045; ctx.stroke();
    // 矿脉底
    const ore = o.st.map.ore[e.y * W + e.x];
    ctx.fillStyle = ORE_COLORS[ore] || '#5a646e'; roundRect(ctx, -0.3, -0.26, 0.6, 0.52, 0.06); ctx.fill();
    // 旋转钻头
    if (e.working) { ctx.save(); ctx.translate(0.03, 0); ctx.rotate(o.now * 4 + e.id); ctx.fillStyle = '#d6dde2'; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; ctx.lineTo(Math.cos(a) * 0.25, Math.sin(a) * 0.25); ctx.lineTo(Math.cos(a + 0.5) * 0.1, Math.sin(a + 0.5) * 0.1); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#5d6973'; ctx.lineWidth = 0.03; ctx.stroke(); ctx.restore(); }
    else { ctx.fillStyle = '#c9d2d9'; ctx.beginPath(); ctx.arc(0.03, 0, 0.17, 0, 6.28); ctx.fill(); }
    // 输出方向箭头
    ctx.fillStyle = '#e8c65a'; ctx.beginPath(); ctx.moveTo(0.34, -0.12); ctx.lineTo(0.49, 0); ctx.lineTo(0.34, 0.12); ctx.fill();
    // 状态灯与燃料
    ctx.fillStyle = e.working ? '#7ce38a' : '#7a4a3a'; ctx.beginPath(); ctx.arc(-0.3, -0.3, 0.06, 0, 6.28); ctx.fill();
    if (def.burner) { ctx.fillStyle = '#231f1b'; ctx.fillRect(-0.3, 0.3, 0.5, 0.07); ctx.fillStyle = '#ffb24a'; ctx.fillRect(-0.3, 0.3, 0.5 * Math.min(1, (e.fuel || 0) / (e.fuelMax || 1)), 0.07); }
    if (e.progress > 0) { ctx.fillStyle = '#7ce38a'; ctx.fillRect(-0.42, -0.48, 0.84 * Math.min(1, e.progress), 0.05); }
    ctx.restore();
  }
  drawPumpjack(ctx, e, o) {
    const def = BUILDINGS[e.type], col = ITEMS[def.item]?.color || '#8f7f68';
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.42, 0.15, 0.84, 0.3, 0.08); ctx.fillStyle = shade(col, 0.8); ctx.fill(); ctx.strokeStyle = shade(col, 0.42); ctx.lineWidth = 0.04; ctx.stroke();
    if (e.type === 'offshore-pump') {
      ctx.fillStyle = '#3f5568'; roundRect(ctx, -0.3, -0.3, 0.6, 0.5, 0.1); ctx.fill(); ctx.strokeStyle = '#9bb3c7'; ctx.stroke();
      ctx.fillStyle = '#55a9ff'; ctx.beginPath(); ctx.arc(0, -0.05, 0.15, 0, 6.28); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(-0.05, -0.1, 0.05, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#d4e1ec'; ctx.beginPath(); ctx.moveTo(-0.15, -0.3); ctx.lineTo(0.15, -0.3); ctx.lineTo(0.08, -0.5); ctx.lineTo(-0.08, -0.5); ctx.fill();
    } else {
      const ang = -0.35 + Math.sin(o.now * 2.4 + e.id) * 0.13;
      ctx.save(); ctx.translate(-0.12, -0.06); ctx.rotate(ang);
      ctx.strokeStyle = '#d9b65b'; ctx.lineWidth = 0.11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-0.36, 0); ctx.lineTo(0.38, 0); ctx.stroke();
      ctx.fillStyle = '#4c5862'; ctx.beginPath(); ctx.moveTo(0.36, -0.15); ctx.lineTo(0.52, 0); ctx.lineTo(0.36, 0.15); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#7f8c96'; ctx.beginPath(); ctx.arc(-0.12, -0.06, 0.14, 0, 6.28); ctx.fill(); ctx.fillStyle = '#2a333b'; ctx.beginPath(); ctx.arc(-0.12, -0.06, 0.06, 0, 6.28); ctx.fill();
      ctx.fillStyle = e.working ? '#7ce38a' : '#6e4e3b'; ctx.beginPath(); ctx.arc(0.3, 0.05, 0.055, 0, 6.28); ctx.fill();
    }
    ctx.restore();
  }
  drawFurnace(ctx, e, o) {
    const def = BUILDINGS[e.type], col = ITEMS[def.item]?.color || '#a5947a';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5);
    const g = ctx.createLinearGradient(0, -0.4, 0, 0.4); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.62));
    roundRect(ctx, -0.42, -0.36, 0.84, 0.76, 0.1); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.42); ctx.lineWidth = 0.045; ctx.stroke();
    // 炉砖缝
    ctx.strokeStyle = 'rgba(30,24,18,.28)'; ctx.lineWidth = 0.025; for (const y of [-0.16, 0.06]) { ctx.beginPath(); ctx.moveTo(-0.4, y); ctx.lineTo(0.4, y); ctx.stroke(); }
    // 炉门与火
    roundRect(ctx, -0.2, 0.03, 0.4, 0.27, 0.05); ctx.fillStyle = '#1a1512'; ctx.fill();
    if (e.working) {
      const flick = 0.85 + Math.sin(o.now * 13 + e.id) * 0.15;
      const fg = ctx.createRadialGradient(0, 0.2, 0.01, 0, 0.2, 0.25 * flick); fg.addColorStop(0, '#fff4b0'); fg.addColorStop(0.45, '#ff9a3a'); fg.addColorStop(1, 'rgba(255,80,10,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0.2, 0.26, 0, 6.28); ctx.fill();
    } else { ctx.fillStyle = '#46342b'; ctx.beginPath(); ctx.arc(0, 0.18, 0.08, 0, 6.28); ctx.fill(); }
    // 烟囱
    roundRect(ctx, 0.18, -0.5, 0.14, 0.25, 0.03); ctx.fillStyle = shade(col, 0.55); ctx.fill(); ctx.strokeStyle = shade(col, 0.35); ctx.lineWidth = 0.03; ctx.stroke();
    // 配方与进度条
    this.drawRecipeBadge(ctx, e, -0.3, -0.3, 0.22);
    if (e.progress > 0 && e.recipe) { const r = RECIPES[e.recipe]; const p = Math.min(1, e.progress / r.time); ctx.fillStyle = '#1d252c'; ctx.fillRect(-0.38, 0.39, 0.76, 0.06); ctx.fillStyle = def.id === 'electric-furnace' ? '#69c6ff' : '#ffc14d'; ctx.fillRect(-0.38, 0.39, 0.76 * p, 0.06); }
    if (e.recipe) { ctx.save(); ctx.translate(0.3, -0.2); ctx.fillStyle = ITEM_COLORS[RECIPES[e.recipe].results[0]?.item] || '#ccd'; ctx.beginPath(); ctx.arc(0, 0, 0.065, 0, 6.28); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.025; ctx.stroke(); ctx.restore(); }
    ctx.restore();
  }
  drawRecipeBadge(ctx, e, x, y, size) {
    if (!e.recipe) return;
    const r = RECIPES[e.recipe]; const item = r?.results?.[0]?.item; const col = ITEM_COLORS[item] || '#ccd';
    ctx.save(); ctx.translate(x, y); roundRect(ctx, -size / 2, -size / 2, size, size, 0.05); ctx.fillStyle = '#181f26'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 0.025; ctx.stroke(); ctx.fillStyle = col; roundRect(ctx, -size * 0.3, -size * 0.3, size * 0.6, size * 0.6, 0.035); ctx.fill(); ctx.restore();
  }
  drawAssembler(ctx, e, o) {
    const def = BUILDINGS[e.type], col = ITEMS[def.item]?.color || '#4f8fb0';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5);
    const g = ctx.createLinearGradient(0, -0.42, 0, 0.44); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.62));
    roundRect(ctx, -0.43, -0.4, 0.86, 0.82, 0.11); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.42); ctx.lineWidth = 0.045; ctx.stroke();
    roundRect(ctx, -0.34, -0.3, 0.68, 0.48, 0.06); ctx.fillStyle = 'rgba(15,22,29,.55)'; ctx.fill();
    // 齿轮
    const rot = e.working ? o.now * 1.6 : 0;
    ctx.save(); ctx.translate(0.0, -0.06); ctx.rotate(rot);
    ctx.strokeStyle = '#d6c06c'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.arc(0, 0, 0.15, 0, 6.28); ctx.stroke();
    ctx.strokeStyle = '#d6c06c'; ctx.lineWidth = 0.06; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.17, Math.sin(a) * 0.17); ctx.lineTo(Math.cos(a) * 0.25, Math.sin(a) * 0.25); ctx.stroke(); }
    ctx.fillStyle = '#e5d386'; ctx.beginPath(); ctx.arc(0, 0, 0.06, 0, 6.28); ctx.fill(); ctx.restore();
    // 顶部状态条
    ctx.fillStyle = e.working ? '#7ce38a' : '#776a55'; ctx.beginPath(); ctx.arc(-0.32, -0.32, 0.055, 0, 6.28); ctx.fill();
    ctx.fillStyle = (e.sat ?? 1) > 0.05 ? '#5fc6ff' : '#6b4a3c'; ctx.beginPath(); ctx.arc(0.32, -0.32, 0.055, 0, 6.28); ctx.fill();
    // 配方角标
    if (e.recipe) { const res = RECIPES[e.recipe].results[0]; ctx.save(); ctx.translate(0, 0.12); ctx.fillStyle = ITEM_COLORS[res?.item] || '#ccd'; roundRect(ctx, -0.13, -0.13, 0.26, 0.26, 0.05); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 0.025; ctx.stroke(); ctx.restore(); }
    if (e.recipe && e.progress > 0) { const p = Math.min(1, e.progress / RECIPES[e.recipe].time); ctx.fillStyle = '#1b232b'; roundRect(ctx, -0.36, 0.37, 0.72, 0.075, 0.03); ctx.fill(); ctx.fillStyle = '#6fd88a'; roundRect(ctx, -0.36, 0.37, 0.72 * p, 0.075, 0.03); ctx.fill(); }
    else if (!e.recipe) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = 'bold 0.28px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', 0, 0.08); }
    ctx.restore();
  }
  drawRefinery(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5, col = ITEMS['oil-refinery'].color;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.45, -0.35, 0.9, 0.78, 0.08); ctx.fillStyle = '#2c3541'; ctx.fill(); ctx.strokeStyle = '#59687a'; ctx.lineWidth = 0.04; ctx.stroke();
    for (const [x, h, r] of [[-0.22, 0.52, 0.12], [0.04, 0.66, 0.11], [0.28, 0.42, 0.1]]) {
      const g = ctx.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0, shade(col, 0.6)); g.addColorStop(0.45, shade(col, 1.35)); g.addColorStop(1, shade(col, 0.55));
      roundRect(ctx, x - r, 0.26 - h, r * 2, h, r); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.4); ctx.lineWidth = 0.03; ctx.stroke();
      ctx.fillStyle = '#d0dae2'; ctx.fillRect(x - r, -0.08, r * 2, 0.04);
    }
    ctx.strokeStyle = '#c0ccd5'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(-0.1, -0.1); ctx.lineTo(0.28, -0.02); ctx.stroke();
    if (e.working) { ctx.fillStyle = `rgba(255,150,60,${0.55 + Math.sin(o.now * 8) * 0.25})`; ctx.beginPath(); ctx.arc(0.28, 0.08, 0.06, 0, 6.28); ctx.fill(); }
    if (e.recipe && e.progress > 0) { const p = Math.min(1, e.progress / RECIPES[e.recipe].time); ctx.fillStyle = '#16202a'; roundRect(ctx, -0.4, 0.36, 0.8, 0.07, 0.03); ctx.fill(); ctx.fillStyle = '#c984ff'; roundRect(ctx, -0.4, 0.36, 0.8 * p, 0.07, 0.03); ctx.fill(); }
    ctx.restore();
  }
  drawChemical(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5, col = ITEMS['chemical-plant'].color;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.43, -0.36, 0.86, 0.78, 0.1); ctx.fillStyle = '#2b3440'; ctx.fill(); ctx.strokeStyle = shade(col, 1.15); ctx.lineWidth = 0.04; ctx.stroke();
    // 球罐与玻璃管
    for (const [x, y, r, c] of [[-0.18, -0.06, 0.17, '#b26be0'], [0.18, 0.04, 0.2, '#5ab8e8']]) {
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.02, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(0.35, c); g.addColorStop(1, shade(c, 0.55)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.025; ctx.stroke();
    }
    ctx.strokeStyle = '#aab8c4'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.3, 0.26); ctx.lineTo(0.3, 0.26); ctx.moveTo(0, -0.28); ctx.lineTo(0, 0.26); ctx.stroke();
    if (e.working) { ctx.fillStyle = `rgba(190,130,255,${0.55 + Math.sin(o.now * 6 + e.id) * 0.25})`; ctx.beginPath(); ctx.arc(0.18, 0.04, 0.09, 0, 6.28); ctx.fill(); }
    if (e.recipe && e.progress > 0) { const p = Math.min(1, e.progress / RECIPES[e.recipe].time); ctx.fillStyle = '#1a222b'; roundRect(ctx, -0.38, 0.38, 0.76, 0.065, 0.03); ctx.fill(); ctx.fillStyle = '#6fd88a'; roundRect(ctx, -0.38, 0.38, 0.76 * p, 0.065, 0.03); ctx.fill(); }
    ctx.restore();
  }
  drawLab(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5, col = ITEMS.lab.color;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.42, -0.34, 0.84, 0.74, 0.12); const g = ctx.createLinearGradient(0, -0.34, 0, 0.4); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.6)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.4); ctx.lineWidth = 0.045; ctx.stroke();
    // 发光球
    const pulse = e.working ? 0.75 + Math.sin(o.now * 4 + e.id) * 0.25 : 0.35;
    const gg = ctx.createRadialGradient(-0.06, -0.02, 0.02, 0, 0.02, 0.28); gg.addColorStop(0, '#e9fbff'); gg.addColorStop(0.4, `rgba(95,190,255,${pulse})`); gg.addColorStop(1, 'rgba(30,90,160,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0.02, 0.3, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#d5e0e8'; ctx.lineWidth = 0.045; ctx.beginPath(); ctx.arc(0, 0.02, 0.21, 0.4, 2.7); ctx.stroke();
    // 进度环
    if (e.progress > 0) { ctx.strokeStyle = '#7ee0a0'; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.arc(0, 0.02, 0.3, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, e.progress / 5)); ctx.stroke(); }
    ctx.fillStyle = e.working ? '#8ff0a5' : '#6b5b4a'; ctx.beginPath(); ctx.arc(0.3, 0.26, 0.05, 0, 6.28); ctx.fill();
    ctx.restore();
  }
  drawRoboport(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5, col = ITEMS.roboport.color;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.46, -0.4, 0.92, 0.82, 0.12); ctx.fillStyle = '#303a43'; ctx.fill(); ctx.strokeStyle = shade(col, 0.8); ctx.lineWidth = 0.045; ctx.stroke();
    ctx.fillStyle = shade(col, 0.8); roundRect(ctx, -0.34, -0.3, 0.68, 0.5, 0.16); ctx.fill();
    ctx.fillStyle = '#1f2a33'; roundRect(ctx, -0.24, -0.22, 0.48, 0.28, 0.1); ctx.fill();
    ctx.fillStyle = '#6cc9ff'; for (let k = 0; k < 3; k++) { ctx.globalAlpha = 0.5 + 0.4 * Math.sin(o.now * 3 + k); ctx.fillRect(-0.16 + k * 0.14, -0.16, 0.07, 0.14); } ctx.globalAlpha = 1;
    // 旋转扫描环
    ctx.strokeStyle = 'rgba(120,210,255,.7)'; ctx.lineWidth = 0.045; ctx.beginPath(); ctx.arc(0, 0, 0.3, o.now * 1.5, o.now * 1.5 + 1.8); ctx.stroke();
    ctx.fillStyle = e.working ? '#7ce38a' : '#6d5b4a'; ctx.beginPath(); ctx.arc(0.32, 0.28, 0.055, 0, 6.28); ctx.fill();
    ctx.restore();
  }
  drawTurret(ctx, e, o) {
    const def = BUILDINGS[e.type], col = ITEMS[def.item]?.color || '#b08a5e';
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#2a3239'; ctx.beginPath(); ctx.arc(0, 0.06, 0.33, 0, 6.28); ctx.fill(); ctx.strokeStyle = shade(col, 0.8); ctx.lineWidth = 0.045; ctx.stroke();
    // 找最近虫子的角度
    let ang = -Math.PI / 2, bd = def.turret.range;
    for (const en of o.st.enemies || []) { const d = Math.hypot(en.x - cx, en.y - cy); if (d <= bd) { bd = d; ang = Math.atan2(en.y - cy, en.x - cx); } }
    ctx.save(); ctx.rotate(ang);
    ctx.fillStyle = shade(col, 1.15); roundRect(ctx, -0.14, -0.18, 0.36, 0.36, 0.09); ctx.fill(); ctx.strokeStyle = shade(col, 0.4); ctx.lineWidth = 0.035; ctx.stroke();
    ctx.fillStyle = '#4d5a64'; roundRect(ctx, 0.12, -0.08, 0.46, 0.07, 0.03); ctx.fill(); roundRect(ctx, 0.12, 0.01, 0.46, 0.07, 0.03); ctx.fill();
    if (def.turret.laser) { ctx.fillStyle = `rgba(100,205,255,${0.7 + Math.sin(o.now * 6) * 0.3})`; ctx.beginPath(); ctx.arc(0.5, 0, 0.07, 0, 6.28); ctx.fill(); }
    ctx.restore();
    if (!def.turret.laser) {
      const invRounds = (e.inv?.[def.turret.ammo2] || 0) * (ITEMS[def.turret.ammo2]?.mag || 0) + (e.inv?.[def.turret.ammo] || 0) * (ITEMS[def.turret.ammo]?.mag || 0);
      const loadedRounds = e.loadedMag ? Math.max(0, e.loadedMag.ammo || 0) : 0;
      const totalRounds = invRounds + loadedRounds;
      ctx.fillStyle = '#1b2228'; ctx.fillRect(-0.3, -0.44, 0.6, 0.06);
      ctx.fillStyle = totalRounds > 0 ? '#ffd166' : '#6f4a3a';
      ctx.fillRect(-0.3, -0.44, 0.6 * Math.min(1, totalRounds / 50), 0.06);
      if (loadedRounds > 0) { ctx.fillStyle = '#fff1b8'; ctx.fillRect(-0.3, -0.44, 0.6 * Math.min(1, loadedRounds / 50), 0.06); }
    }
    ctx.fillStyle = e.targetId ? '#ff7760' : ((e.sat ?? 1) > 0.05 ? '#7ce38a' : '#66584a'); ctx.beginPath(); ctx.arc(-0.28, -0.28, 0.05, 0, 6.28); ctx.fill();
    ctx.restore();
  }
  drawWall(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    if (BUILDINGS[e.type]?.gate) {
      ctx.save(); ctx.translate(cx, cy);
      ctx.fillStyle = '#5b6670'; ctx.fillRect(-0.46, -0.42, 0.1, 0.84); ctx.fillRect(0.36, -0.42, 0.1, 0.84);
      if (e.open) { ctx.fillStyle = '#8d9aa6'; ctx.fillRect(-0.38, -0.34, 0.34, 0.14); ctx.fillRect(0.04, -0.34, 0.34, 0.14); ctx.fillRect(-0.38, 0.2, 0.34, 0.14); ctx.fillRect(0.04, 0.2, 0.34, 0.14); }
      else { ctx.fillStyle = '#a9b4be'; for (let k = 0; k < 4; k++) ctx.fillRect(-0.36, -0.32 + k * 0.2, 0.72, 0.12); ctx.fillStyle = e.enabled === false ? '#e06b5a' : '#7fe08a'; ctx.beginPath(); ctx.arc(0, 0, 0.07, 0, 6.28); ctx.fill(); }
      ctx.restore(); return;
    }
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.46, -0.42, 0.92, 0.84, 0.06); ctx.fillStyle = '#7d7362'; ctx.fill();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
      const x = -0.42 + c * 0.43 + (r % 2 ? 0.09 : 0), y = -0.38 + r * 0.27;
      roundRect(ctx, x, y, 0.4, 0.23, 0.03); ctx.fillStyle = shade('#b3a58d', 0.9 + ((r + c) % 2) * 0.12); ctx.fill(); ctx.strokeStyle = 'rgba(40,32,24,.55)'; ctx.lineWidth = 0.025; ctx.stroke();
    }
    if (e.hp < e.maxHp) { ctx.fillStyle = '#1b2026'; ctx.fillRect(-0.36, -0.48, 0.72, 0.05); ctx.fillStyle = '#ffab5e'; ctx.fillRect(-0.36, -0.48, 0.72 * Math.max(0, e.hp / e.maxHp), 0.05); }
    ctx.restore();
  }
  drawTombstone(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    const hasMarker = (this.game.state.deathMarkers || []).some(m => m.tombstoneId === e.id || m.id === e.id);
    ctx.save(); ctx.translate(cx, cy);
    // 坟土
    ctx.fillStyle = '#352e27'; ctx.beginPath(); ctx.ellipse(0, 0.25, 0.4, 0.2, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#4a4035'; ctx.beginPath(); ctx.ellipse(0, 0.2, 0.30, 0.13, 0, 0, 6.283); ctx.fill();
    // 石碑主体
    ctx.fillStyle = '#7e8791'; ctx.strokeStyle = '#30363d'; ctx.lineWidth = 0.045;
    ctx.beginPath(); ctx.moveTo(-0.24, 0.26); ctx.lineTo(-0.24, -0.14); ctx.quadraticCurveTo(-0.24, -0.36, 0, -0.36); ctx.quadraticCurveTo(0.24, -0.36, 0.24, -0.14); ctx.lineTo(0.24, 0.26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(-0.2, -0.12); ctx.quadraticCurveTo(-0.2, -0.31, 0, -0.31); ctx.quadraticCurveTo(-0.04, -0.2, -0.1, -0.1); ctx.lineTo(-0.2, 0.2); ctx.closePath(); ctx.fill();
    // 十字刻痕
    ctx.strokeStyle = '#dfe5eb'; ctx.lineWidth = 0.055; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -0.24); ctx.lineTo(0, 0.02); ctx.moveTo(-0.11, -0.13); ctx.lineTo(0.11, -0.13); ctx.stroke();
    ctx.strokeStyle = 'rgba(20,24,28,.5)'; ctx.lineWidth = 0.02;
    ctx.beginPath(); ctx.moveTo(0.05, -0.22); ctx.lineTo(0.12, -0.08); ctx.lineTo(0.07, 0.07); ctx.stroke();
    // 破损底部阴影
    ctx.fillStyle = 'rgba(16,18,22,.35)'; ctx.beginPath(); ctx.ellipse(0.02, 0.27, 0.28, 0.08, 0, 0, 6.283); ctx.fill();
    ctx.restore();
    if (hasMarker) {
      // 未查看墓碑的世界内红叉提示
      ctx.save(); ctx.translate(cx + 0.30, cy - 0.36);
      ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 0.075; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-0.11, -0.11); ctx.lineTo(0.11, 0.11); ctx.moveTo(0.11, -0.11); ctx.lineTo(-0.11, 0.11); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 0.025; ctx.stroke();
      ctx.restore();
    }
  }
  drawRuin(ctx, e, o) {
    const def = BUILDINGS[e.type], kind = def.ruin?.kind || 'camp';
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    // 残破地基与裂纹
    ctx.fillStyle = 'rgba(38, 34, 29, .5)'; roundRect(ctx, -0.45, -0.39, 0.9, 0.78, 0.09); ctx.fill();
    ctx.strokeStyle = 'rgba(95, 86, 70, .65)'; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.strokeStyle = 'rgba(28, 25, 22, .5)'; ctx.lineWidth = 0.028;
    ctx.beginPath(); ctx.moveTo(-0.3, 0.24); ctx.lineTo(-0.1, 0.09); ctx.lineTo(0.04, 0.16); ctx.lineTo(0.25, -0.02); ctx.stroke();
    if (kind === 'camp') {
      // 破帐篷：歪斜的米色帆布、深色门洞与木箱
      ctx.save(); ctx.rotate(-0.09);
      ctx.fillStyle = '#7d6d55'; ctx.beginPath(); ctx.moveTo(-0.32, 0.22); ctx.lineTo(-0.05, -0.3); ctx.lineTo(0.28, 0.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a29276'; ctx.beginPath(); ctx.moveTo(-0.08, -0.28); ctx.lineTo(0.25, 0.18); ctx.lineTo(0.05, 0.18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#28231d'; ctx.beginPath(); ctx.moveTo(-0.17, 0.21); ctx.lineTo(-0.03, -0.07); ctx.lineTo(0.11, 0.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#4a3d2d'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(-0.05, -0.31); ctx.lineTo(-0.05, -0.42); ctx.stroke();
      ctx.restore();
      // 木箱与熄灭的篝火
      roundRect(ctx, 0.18, 0.02, 0.18, 0.18, 0.03); ctx.fillStyle = '#8c6a43'; ctx.fill(); ctx.strokeStyle = '#4d3723'; ctx.lineWidth = 0.025; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0.18, 0.02); ctx.lineTo(0.36, 0.2); ctx.moveTo(0.36, 0.02); ctx.lineTo(0.18, 0.2); ctx.stroke();
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + 0.3; ctx.fillStyle = '#77705f'; ctx.beginPath(); ctx.arc(-0.27 + Math.cos(a) * 0.09, 0.25 + Math.sin(a) * 0.055, 0.032, 0, 6.28); ctx.fill(); }
      ctx.fillStyle = '#3b3229'; ctx.beginPath(); ctx.arc(-0.27, 0.25, 0.045, 0, 6.28); ctx.fill();
    } else if (kind === 'workshop') {
      // 半塌工坊：断墙、歪斜屋梁、锈齿轮与散落零件
      ctx.fillStyle = '#6b6253'; ctx.fillRect(-0.35, -0.28, 0.22, 0.48);
      ctx.fillStyle = '#7e7462'; ctx.fillRect(0.12, -0.2, 0.24, 0.4);
      ctx.strokeStyle = '#473d30'; ctx.lineWidth = 0.035;
      for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.moveTo(-0.35, -0.18 + r * 0.13); ctx.lineTo(-0.13, -0.18 + r * 0.13); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0.12, -0.11 + r * 0.12); ctx.lineTo(0.36, -0.11 + r * 0.12); ctx.stroke(); }
      ctx.strokeStyle = '#594936'; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.moveTo(-0.38, -0.3); ctx.lineTo(0.34, -0.12); ctx.stroke();
      // 锈蚀齿轮
      ctx.save(); ctx.translate(-0.08, 0.11); ctx.fillStyle = '#7e6a4c'; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, rr = k % 2 ? 0.1 : 0.14; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2d2923'; ctx.beginPath(); ctx.arc(0, 0, 0.045, 0, 6.28); ctx.fill(); ctx.restore();
      roundRect(ctx, 0.16, 0.21, 0.18, 0.13, 0.025); ctx.fillStyle = '#876541'; ctx.fill();
      ctx.strokeStyle = '#4f6b46'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(-0.2, -0.3); ctx.quadraticCurveTo(-0.05, -0.35, 0.08, -0.3); ctx.stroke();
    } else {
      // 荒废实验室：破损圆顶、密封罐与冷色残光
      ctx.fillStyle = '#53606a'; ctx.beginPath(); ctx.arc(0, 0.04, 0.34, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8898a3'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.arc(0, 0.04, 0.34, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
      ctx.strokeStyle = '#29313a'; ctx.lineWidth = 0.028; ctx.beginPath(); ctx.moveTo(0.09, -0.28); ctx.lineTo(0.14, -0.17); ctx.lineTo(0.05, -0.1); ctx.stroke();
      // 破裂的样品罐
      ctx.fillStyle = 'rgba(110, 205, 220, .3)'; roundRect(ctx, -0.24, -0.06, 0.19, 0.31, 0.05); ctx.fill();
      ctx.strokeStyle = '#9cc7cf'; ctx.lineWidth = 0.032; ctx.stroke();
      ctx.fillStyle = 'rgba(140, 240, 210, .75)'; ctx.fillRect(-0.21, 0.09, 0.13, 0.09);
      ctx.strokeStyle = '#28323a'; ctx.lineWidth = 0.026; ctx.beginPath(); ctx.moveTo(-0.2, 0.05); ctx.lineTo(-0.1, 0.12); ctx.lineTo(-0.17, 0.2); ctx.stroke();
      // 仪器底座与警示条
      roundRect(ctx, 0.08, 0.08, 0.25, 0.22, 0.04); ctx.fillStyle = '#4a5560'; ctx.fill(); ctx.strokeStyle = '#222a31'; ctx.lineWidth = 0.03; ctx.stroke();
      ctx.fillStyle = '#d9b24c'; ctx.fillRect(0.11, 0.22, 0.19, 0.035);
      ctx.fillStyle = '#7ee4c8'; ctx.beginPath(); ctx.arc(0.2, 0.15, 0.028, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(80, 180, 130, .7)'; ctx.beginPath(); ctx.arc(-0.31, 0.3, 0.05, 0, 6.28); ctx.arc(0.34, -0.12, 0.04, 0, 6.28); ctx.fill();
    }
    // 青苔与风化的暗角
    ctx.fillStyle = 'rgba(70, 105, 62, .55)';
    ctx.beginPath(); ctx.arc(-0.35, 0.32, 0.055, 0, 6.28); ctx.arc(0.3, 0.33, 0.045, 0, 6.28); ctx.fill();
    if (e.hp < e.maxHp) { ctx.fillStyle = '#1b1c1a'; ctx.fillRect(-0.36, -0.48, 0.72, 0.055); ctx.fillStyle = '#c8b678'; ctx.fillRect(-0.36, -0.48, 0.72 * Math.max(0, e.hp / e.maxHp), 0.055); }
    ctx.restore();
  }
  drawRadar(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.34, -0.08, 0.68, 0.46, 0.08); ctx.fillStyle = '#3a4651'; ctx.fill(); ctx.strokeStyle = '#7fa6c2'; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.fillStyle = '#8193a2'; ctx.fillRect(-0.07, -0.28, 0.14, 0.28);
    ctx.save(); ctx.translate(0, -0.3); ctx.rotate(o.now * (e.working ? 1.2 : 0.2));
    ctx.beginPath(); ctx.ellipse(0, 0, 0.32, 0.13, 0, 0, 6.28); ctx.fillStyle = '#84b8db'; ctx.fill(); ctx.strokeStyle = '#e5f2fb'; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = e.working ? '#7ce38a' : '#66584a'; ctx.beginPath(); ctx.arc(0.24, 0.24, 0.05, 0, 6.28); ctx.fill();
    ctx.restore();
  }
  drawCombinator(ctx, e, o) {
    const bdef = BUILDINGS[e.type];
    const cx = e.x + 0.5, cy = e.y + 0.5;
    if (bdef?.display) {
      ctx.save(); ctx.translate(cx, cy);
      roundRect(ctx, -0.42, -0.34, 0.84, 0.68, 0.06); ctx.fillStyle = '#1b232c'; ctx.fill(); ctx.strokeStyle = '#5c7082'; ctx.lineWidth = 0.05; ctx.stroke();
      if (e.displayItem) {
        const it = ITEMS[e.displayItem]; const col = it?.color || '#8fd3ff';
        ctx.save(); ctx.translate(0, -0.04); ctx.rotate(Math.PI / 4); ctx.fillStyle = col; roundRect(ctx, -0.16, -0.16, 0.32, 0.32, 0.05); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.03; ctx.stroke(); ctx.restore();
      } else { ctx.fillStyle = 'rgba(120,150,175,.35)'; roundRect(ctx, -0.24, -0.16, 0.48, 0.26, 0.03); ctx.fill(); }
      ctx.restore(); return;
    }
    if (bdef?.powerSwitch) {
      const on = e.enabled !== false;
      ctx.save(); ctx.translate(cx, cy);
      roundRect(ctx, -0.34, -0.3, 0.68, 0.62, 0.07); ctx.fillStyle = on ? '#4d7f5c' : '#6b3d3d'; ctx.fill(); ctx.strokeStyle = on ? '#9fe0ad' : '#e08a8a'; ctx.lineWidth = 0.05; ctx.stroke();
      ctx.strokeStyle = '#e9eef2'; ctx.lineWidth = 0.09; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0.1); ctx.lineTo(on ? 0.14 : -0.12, -0.16); ctx.stroke();
      ctx.fillStyle = '#e9eef2'; ctx.beginPath(); ctx.arc(0, 0.1, 0.06, 0, 6.28); ctx.fill();
      ctx.restore(); return;
    }
    if (bdef?.speaker) {
      ctx.save(); ctx.translate(cx, cy);
      roundRect(ctx, -0.34, -0.3, 0.68, 0.64, 0.08); ctx.fillStyle = '#5a4a34'; ctx.fill(); ctx.strokeStyle = '#c99a54'; ctx.lineWidth = 0.04; ctx.stroke();
      ctx.fillStyle = '#e4b96a'; ctx.beginPath(); ctx.moveTo(-0.18, 0.02); ctx.lineTo(-0.02, -0.15); ctx.lineTo(-0.02, 0.19); ctx.lineTo(-0.18, 0.02); ctx.fill();
      if ((e.signalSum || 0) > 0) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 0.04; for (let k = 1; k <= 2; k++) { ctx.beginPath(); ctx.arc(0.02, 0.02, 0.08 + k * 0.08, -0.8, 0.8); ctx.stroke(); } }
      ctx.restore(); return;
    }
    const col = ITEMS[bdef?.item]?.color || '#c9a94a';
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.34, -0.3, 0.68, 0.64, 0.08); const g = ctx.createLinearGradient(0, -0.3, 0, 0.34); g.addColorStop(0, shade(col, 1.2)); g.addColorStop(1, shade(col, 0.62)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.4); ctx.lineWidth = 0.04; ctx.stroke();
    const cols = ['#ff6b5a', '#66d67a', '#e6ca58', '#5aa9e6']; let i = 0;
    for (const y of [-0.14, 0.07]) for (const x of [-0.15, 0.15]) { ctx.fillStyle = cols[i++]; ctx.beginPath(); ctx.arc(x, y, 0.055, 0, 6.28); ctx.fill(); }
    ctx.fillStyle = '#1d242b'; ctx.fillRect(-0.22, -0.04, 0.44, 0.08);
    ctx.restore();
  }
  drawLamp(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#4a5662'; ctx.beginPath(); ctx.arc(0, 0.2, 0.2, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#8a97a3'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(0, 0.2); ctx.lineTo(0, -0.06); ctx.stroke();
    const c = e.lit ? '#ffe58a' : '#7a7d79';
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -0.14, 0.16, 0, 6.28); ctx.fill(); ctx.strokeStyle = e.lit ? '#fff6c9' : '#444c52'; ctx.lineWidth = 0.04; ctx.stroke();
    if (e.lit) { const gl = ctx.createRadialGradient(0, -0.14, 0.02, 0, -0.14, 0.46); gl.addColorStop(0, 'rgba(255,235,160,.55)'); gl.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, -0.14, 0.46, 0, 6.28); ctx.fill(); }
    ctx.restore();
  }
  drawSilo(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    // 发射台
    ctx.fillStyle = '#2a333c'; ctx.beginPath(); ctx.arc(0, 0.08, 0.47, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#758694'; ctx.lineWidth = 0.05; ctx.stroke();
    ctx.strokeStyle = '#e4c35c'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(0, 0.08, 0.38, 0, 6.28); ctx.stroke();
    // 火箭
    const p = Math.min(1, (e.parts || 0) / 100);
    ctx.save(); ctx.translate(0, 0.08 - p * 0.06);
    ctx.fillStyle = '#d7e1e8'; ctx.beginPath(); ctx.moveTo(0, -0.46); ctx.quadraticCurveTo(0.16, -0.28, 0.15, 0.1); ctx.lineTo(0.15, 0.28); ctx.lineTo(-0.15, 0.28); ctx.lineTo(-0.15, 0.1); ctx.quadraticCurveTo(-0.16, -0.28, 0, -0.46); ctx.fill();
    ctx.strokeStyle = '#73828e'; ctx.lineWidth = 0.03; ctx.stroke();
    ctx.fillStyle = '#e3664a'; ctx.beginPath(); ctx.moveTo(0, -0.46); ctx.quadraticCurveTo(0.09, -0.34, 0.09, -0.22); ctx.lineTo(-0.09, -0.22); ctx.quadraticCurveTo(-0.09, -0.34, 0, -0.46); ctx.fill();
    ctx.fillStyle = '#3f5162'; ctx.beginPath(); ctx.arc(0, -0.06, 0.06, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#d7e1e8'; ctx.beginPath(); ctx.moveTo(-0.15, 0.1); ctx.lineTo(-0.28, 0.3); ctx.lineTo(-0.15, 0.3); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.15, 0.1); ctx.lineTo(0.28, 0.3); ctx.lineTo(0.15, 0.3); ctx.fill();
    ctx.restore();
    // 进度环与外圈灯
    ctx.strokeStyle = '#1a222a'; ctx.lineWidth = 0.085; ctx.beginPath(); ctx.arc(0, 0.08, 0.46, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = '#ffb24a'; ctx.lineWidth = 0.085; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0.08, 0.46, -Math.PI / 2, -Math.PI / 2 + 6.283 * p); ctx.stroke();
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + o.now * 0.2; ctx.fillStyle = k < Math.round(p * 8) ? '#ffe58a' : '#55606b'; ctx.beginPath(); ctx.arc(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.04, 0, 6.28); ctx.fill(); }
    ctx.restore();
  }
  drawStation(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5; const col = ITEMS['train-stop'].color;
    ctx.save(); ctx.translate(cx, cy);
    roundRect(ctx, -0.4, -0.34, 0.8, 0.68, 0.08); ctx.fillStyle = '#35414c'; ctx.fill(); ctx.strokeStyle = shade(col, 0.9); ctx.lineWidth = 0.045; ctx.stroke();
    roundRect(ctx, -0.42, -0.42, 0.84, 0.2, 0.05); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = '#1b222a'; roundRect(ctx, -0.3, -0.12, 0.6, 0.26, 0.04); ctx.fill();
    ctx.fillStyle = '#ffe7a0'; ctx.font = 'bold 0.15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('站', 0, 0.04);
    ctx.fillStyle = '#9fb0bd'; ctx.fillRect(-0.26, 0.24, 0.52, 0.05);
    ctx.fillStyle = '#7ce38a'; ctx.beginPath(); ctx.arc(-0.3, 0.24, 0.05, 0, 6.28); ctx.fill();
    ctx.restore();
  }
  drawReactor(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    const burning = (e.burn || 0) > 0;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#2b343c'; roundRect(ctx, -0.44, -0.42, 0.88, 0.82, 0.12); ctx.fill(); ctx.strokeStyle = '#66757f'; ctx.lineWidth = 0.04; ctx.stroke();
    const g = ctx.createRadialGradient(-0.08, -0.12, 0.03, 0, 0, 0.34);
    g.addColorStop(0, burning ? '#d8fff0' : '#7b8c94'); g.addColorStop(0.45, burning ? '#4fd99a' : '#4a5a64'); g.addColorStop(1, burning ? '#1c6b52' : '#2a353d');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 0.32, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#1c242a'; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.arc(0, 0, 0.2, 0, 6.283); ctx.stroke();
    if (burning) { const pulse = 0.55 + 0.35 * Math.sin(o.now * 5); ctx.fillStyle = `rgba(120,255,190,${pulse})`; ctx.beginPath(); ctx.arc(0, 0, 0.1, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = (e.inv?.['uranium-fuel-cell'] || 0) > 0 ? '#ffe07a' : '#5d6a73'; ctx.fillRect(-0.34, 0.3, 0.16, 0.06); ctx.fillStyle = (e.out?.['depleted-uranium-fuel-cell'] || 0) > 0 ? '#a7b0b6' : '#46525b'; ctx.fillRect(0.18, 0.3, 0.16, 0.06);
    ctx.restore();
  }
  drawCentrifuge(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5; const col = ITEMS['centrifuge']?.color || '#7bc6c9';
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#36414a'; roundRect(ctx, -0.46, -0.44, 0.92, 0.88, 0.14); ctx.fill(); ctx.strokeStyle = shade(col, 0.9); ctx.lineWidth = 0.045; ctx.stroke();
    ctx.save(); ctx.rotate(e.working ? o.now * 3 : 0);
    ctx.fillStyle = '#1f2930'; ctx.beginPath(); ctx.arc(0, 0, 0.29, 0, 6.283); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.arc(0, 0, 0.2, 0, 6.283); ctx.stroke();
    for (let k = 0; k < 3; k++) { const a = k * 2.094; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.05, 0, 6.283); ctx.fill(); }
    ctx.restore();
    if (e.working) { ctx.fillStyle = '#8affc4'; ctx.beginPath(); ctx.arc(0.36, -0.34, 0.045, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }
  drawBeacon(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5; const col = ITEMS['beacon']?.color || '#7ad0ff';
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#303b44'; roundRect(ctx, -0.38, -0.38, 0.76, 0.76, 0.1); ctx.fill(); ctx.strokeStyle = shade(col, 0.85); ctx.lineWidth = 0.04; ctx.stroke();
    ctx.fillStyle = '#54636e'; roundRect(ctx, -0.16, -0.1, 0.32, 0.44, 0.06); ctx.fill();
    const on = (e.sat ?? 1) > 0.05 && (e.modules?.length > 0);
    const pulse = on ? 0.5 + 0.5 * Math.sin(o.now * 4) : 0;
    ctx.fillStyle = on ? `rgba(130,220,255,${0.45 + pulse * 0.5})` : '#5c6d78';
    ctx.beginPath(); ctx.arc(0, -0.2, 0.11, 0, 6.283); ctx.fill();
    if (on) { ctx.strokeStyle = `rgba(130,220,255,${0.22 + pulse * 0.25})`; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.arc(0, -0.2, 0.22 + pulse * 0.04, 0, 6.283); ctx.stroke(); }
    ctx.restore();
  }
  drawRobotEntity(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5; const col = ITEMS['logistic-robot']?.color || '#69b7ff';
    ctx.save(); ctx.translate(cx, cy + Math.sin(o.now * 3 + e.x) * 0.03);
    ctx.fillStyle = '#2b353e'; ctx.beginPath(); ctx.arc(0, 0, 0.26, 0, 6.283); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 0.05; ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -0.04, 0.09, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(220,235,245,.6)'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(-0.3, -0.08); ctx.lineTo(0.3, -0.08); ctx.stroke();
    ctx.restore();
  }
  drawMine(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(40,40,38,.55)'; ctx.beginPath(); ctx.ellipse(0, 0.06, 0.34, 0.28, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#4c565c'; ctx.beginPath(); ctx.ellipse(0, 0, 0.28, 0.24, 0, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#8a979f'; ctx.lineWidth = 0.03; ctx.stroke();
    ctx.fillStyle = '#ff6a58'; ctx.beginPath(); ctx.arc(0, 0, 0.06, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#c9d3d9'; ctx.lineWidth = 0.03; for (const a of [-2.2, -1.57, -0.9]) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.14, Math.sin(a) * 0.14); ctx.lineTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34); ctx.stroke(); }
    ctx.restore();
  }
  drawSignal(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#3d4851'; ctx.beginPath(); ctx.arc(0, 0, 0.2, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#8897a3'; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.fillStyle = '#161d23'; roundRect(ctx, -0.12, -0.34, 0.24, 0.5, 0.06); ctx.fill();
    const red = !e.working && !e.railSignalState;
    ctx.fillStyle = red ? '#ff5c4a' : '#3b2320'; ctx.beginPath(); ctx.arc(0, -0.2, 0.055, 0, 6.283); ctx.fill();
    ctx.fillStyle = !red ? '#5fe07a' : '#1f3524'; ctx.beginPath(); ctx.arc(0, -0.05, 0.055, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  drawVehicle(ctx, e, o) {
    const def = BUILDINGS[e.type]; const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((e.dir || 0) * Math.PI / 2);
    const col = ITEMS[def?.item]?.color || '#b48a54';
    if (e.type === 'tank') {
      ctx.fillStyle = '#2f3a42'; roundRect(ctx, -0.48, -0.34, 0.96, 0.68, 0.1); ctx.fill();
      ctx.strokeStyle = '#7d8a93'; ctx.lineWidth = 0.035; ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 0.22, 0, 6.283); ctx.fill(); ctx.strokeStyle = shade(col, 0.5); ctx.stroke();
      ctx.strokeStyle = '#8d9aa3'; ctx.lineWidth = 0.075; ctx.beginPath(); ctx.moveTo(0.05, 0); ctx.lineTo(0.62, 0); ctx.stroke();
    } else if (e.type === 'spidertron') {
      ctx.strokeStyle = '#5d4a36'; ctx.lineWidth = 0.055; ctx.lineCap = 'round';
      for (const k of [-1, 1]) for (const j of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(j * 0.16, k * 0.18); ctx.lineTo(j * 0.34, k * 0.46); ctx.lineTo(j * 0.4 + Math.sin(o.now * 2 + j) * 0.03, k * 0.55); ctx.stroke(); }
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 0.3, 0.24, 0, 0, 6.283); ctx.fill(); ctx.strokeStyle = shade(col, 0.5); ctx.lineWidth = 0.035; ctx.stroke();
      ctx.fillStyle = '#ff8a5b'; ctx.beginPath(); ctx.arc(0, -0.02, 0.07, 0, 6.283); ctx.fill();
    } else {
      ctx.fillStyle = shade(col, 0.85); roundRect(ctx, -0.42, -0.28, 0.84, 0.56, 0.12); ctx.fill(); ctx.strokeStyle = shade(col, 0.4); ctx.lineWidth = 0.035; ctx.stroke();
      ctx.fillStyle = '#22303a'; roundRect(ctx, -0.12, -0.22, 0.34, 0.44, 0.07); ctx.fill();
      ctx.fillStyle = 'rgba(130,200,240,.6)'; roundRect(ctx, 0.16, -0.17, 0.08, 0.34, 0.03); ctx.fill();
      ctx.fillStyle = '#ffe6a0'; ctx.beginPath(); ctx.arc(0.36, 0.18, 0.045, 0, 6.283); ctx.arc(0.36, -0.18, 0.045, 0, 6.283); ctx.fill();
    }
    if ((e.hp || 0) < (e.maxHp || 1)) { const p = Math.max(0, e.hp / e.maxHp); ctx.fillStyle = '#1a222a'; ctx.fillRect(-0.34, -0.6, 0.68, 0.07); ctx.fillStyle = p > 0.5 ? '#6fe08a' : p > 0.25 ? '#ffd166' : '#ff6a5a'; ctx.fillRect(-0.34, -0.6, 0.68 * p, 0.07); }
    ctx.restore();
  }
  drawTile(ctx, e, o) {
    const def = BUILDINGS[e.type]; const col = ITEMS[def?.item]?.color || '#8a8a86';
    const variant = def?.tileVariant || 'concrete';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5);
    ctx.fillStyle = col; ctx.fillRect(-0.5, -0.5, 1, 1);
    if (variant === 'landfill') { ctx.fillStyle = 'rgba(120,100,70,.35)'; for (let k = 0; k < 5; k++) { const a = k * 1.3 + e.x * 0.7; ctx.beginPath(); ctx.arc(Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.07, 0, 6.283); ctx.fill(); } }
    else if (variant.includes('hazard')) { ctx.strokeStyle = '#e2b93b'; ctx.lineWidth = 0.13; ctx.beginPath(); ctx.moveTo(-0.5, 0.5); ctx.lineTo(0.5, -0.5); ctx.stroke(); ctx.strokeStyle = 'rgba(30,32,34,.65)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-0.5, 0.5); ctx.lineTo(0.5, -0.5); ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(-0.5, -0.5, 0.5, 0.5); ctx.strokeStyle = 'rgba(20,22,24,.28)'; ctx.lineWidth = 0.025; ctx.strokeRect(-0.5, -0.5, 1, 1); }
    ctx.restore();
  }
  drawRail(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(40,37,34,.45)'; ctx.fillRect(-0.5, -0.5, 1, 1);
    // 枕木与钢轨：朝相邻铁轨连线
    const st = o.st;
    const dirs = [];
    for (const d of DIRS) {
      const n = st.entities?.[this.game.tileMap?.get((e.y + d.dy) * W + (e.x + d.dx))];
      if (n && n.type === 'rail') dirs.push(d);
    }
    const drawSeg = (dx, dy) => {
      const len = 0.5, nx = dx * len, ny = dy * len;
      const tx = -dy, ty = dx;
      ctx.strokeStyle = '#6c563e'; ctx.lineWidth = 0.14; ctx.setLineDash([0.11, 0.1]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(nx, ny); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#aab4bd'; ctx.lineWidth = 0.055;
      for (const s of [-0.13, 0.13]) { ctx.beginPath(); ctx.moveTo(tx * s, ty * s); ctx.lineTo(nx + tx * s, ny + ty * s); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.018; for (const s of [-0.13, 0.13]) { ctx.beginPath(); ctx.moveTo(tx * (s - 0.015), ty * (s - 0.015)); ctx.lineTo(nx + tx * (s - 0.015), ny + ty * (s - 0.015)); ctx.stroke(); }
    };
    if (dirs.length) for (const d of dirs) drawSeg(d.dx, d.dy);
    else { ctx.strokeStyle = '#aab4bd'; ctx.lineWidth = 0.055; for (const s of [-0.13, 0.13]) { ctx.beginPath(); ctx.moveTo(-0.35, s); ctx.lineTo(0.35, s); ctx.stroke(); } }
    ctx.restore();
  }
  drawTrain(ctx, e, o) {
    const pos = e.carPos; if (!pos) return;
    for (let i = pos.length - 1; i >= 0; i--) {
      const p = pos[i]; const prev = i > 0 ? pos[i - 1] : pos[0], nextP = i < pos.length - 1 ? pos[i + 1] : pos[0];
      // 朝向：沿车头方向；用相邻车中心确定
      const ahead = i > 0 ? prev : (e.route ? null : null);
      let ang = 0;
      if (i === 0) {
        const p2 = pos[1];
        ang = p2 ? Math.atan2(p.y - p2.y, p.x - p2.x) : (e.dir * Math.PI / 2);
      } else {
        ang = Math.atan2(prev.y - p.y, prev.x - p.x);
      }
      const car = e.cars[i]; const isLoco = car.km === 'loco';
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(ctx, -0.56, -0.28, 1.12, 0.62, 0.14); ctx.fill();
      if (isLoco) {
        const g = ctx.createLinearGradient(0, -0.32, 0, 0.32); g.addColorStop(0, '#e3c15e'); g.addColorStop(1, '#8e6c2d'); ctx.fillStyle = g;
        roundRect(ctx, -0.58, -0.32, 1.16, 0.64, 0.16); ctx.fill(); ctx.strokeStyle = '#4e3d1d'; ctx.lineWidth = 0.04; ctx.stroke();
        ctx.fillStyle = '#28323b'; roundRect(ctx, 0.1, -0.23, 0.36, 0.46, 0.08); ctx.fill();
        ctx.fillStyle = 'rgba(140,210,255,.65)'; roundRect(ctx, 0.34, -0.18, 0.08, 0.36, 0.04); ctx.fill();
        ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(0.53, 0, 0.06, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#323a42'; ctx.fillRect(-0.5, -0.27, 0.3, 0.09); ctx.fillRect(-0.5, 0.18, 0.3, 0.09); ctx.fillRect(-0.12, -0.27, 0.3, 0.09); ctx.fillRect(-0.12, 0.18, 0.3, 0.09);
        if (e.state === 'moving' && (e.fuel || 0) > 0) {
          for (let k = 0; k < 3; k++) { const a = 0.25 - ((o.now * 1.5 + k * 0.33) % 1); ctx.fillStyle = `rgba(220,230,240,${0.25 * (a + 0.5)})`; ctx.beginPath(); ctx.arc(-0.6 + a * 0.5, Math.sin(o.now * 5 + k) * 0.08, 0.09 + k * 0.025, 0, 6.28); ctx.fill(); }
        }
        if ((e.fuel || 0) <= 0) { ctx.fillStyle = '#ff7d62'; ctx.beginPath(); ctx.arc(-0.2, 0, 0.055, 0, 6.28); ctx.fill(); }
      } else {
        const g = ctx.createLinearGradient(0, -0.3, 0, 0.3); g.addColorStop(0, '#b6bbc0'); g.addColorStop(1, '#646b72'); ctx.fillStyle = g;
        roundRect(ctx, -0.55, -0.31, 1.1, 0.62, 0.1); ctx.fill(); ctx.strokeStyle = '#3b444c'; ctx.lineWidth = 0.04; ctx.stroke();
        ctx.fillStyle = '#8b6b45'; for (const x of [-0.38, -0.05, 0.28]) { roundRect(ctx, x, -0.24, 0.28, 0.48, 0.04); ctx.fill(); ctx.strokeStyle = '#5a452b'; ctx.lineWidth = 0.025; ctx.stroke(); }
        ctx.fillStyle = '#525d66'; ctx.beginPath(); ctx.arc(-0.36, 0, 0.11, 0, 6.28); ctx.arc(0.36, 0, 0.11, 0, 6.28); ctx.fill();
      }
      ctx.restore();
    }
    if (e.state === 'loading') { ctx.fillStyle = 'rgba(255,225,140,.9)'; ctx.font = 'bold 0.34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('装卸中', pos[0].x, pos[0].y - 0.65); }
  }
  drawBot(ctx, b, o) {
    const x = b.px, y = b.py;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0.06, 0.22, 0.2, 0.08, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(210,230,245,.5)'; ctx.lineWidth = 0.03; const sp = o.now * 30 + b.id.length;
    ctx.beginPath(); ctx.moveTo(-0.22, -0.03); ctx.lineTo(0.22, -0.03 + Math.sin(sp) * 0.02); ctx.stroke();
    ctx.fillStyle = b.kind === 'build' ? '#f1c45a' : '#69b7ff'; ctx.beginPath(); ctx.arc(0, 0, 0.17, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#1f2830'; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.fillStyle = '#39444e'; roundRect(ctx, -0.14, -0.08, 0.28, 0.12, 0.04); ctx.fill();
    ctx.fillStyle = b.kind === 'build' && b.item ? (ITEM_COLORS[b.item] || '#ddd') : '#dce9f4'; roundRect(ctx, -0.09, 0.15, 0.18, 0.15, 0.04); ctx.fill();
    ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(0, -0.05, 0.035, 0, 6.28); ctx.fill();
    ctx.restore();
  }
  drawNest(ctx, n, o) {
    const cx = n.x + 0.5, cy = n.y + 0.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.08, 0.18, 0.55, 0.3, 0, 0, 6.28); ctx.fill();
    // 有机巢穴
    const g = ctx.createRadialGradient(-0.12, -0.15, 0.05, 0, 0, 0.55); g.addColorStop(0, '#a86a88'); g.addColorStop(0.55, '#6a3556'); g.addColorStop(1, '#321b30');
    ctx.fillStyle = g; ctx.beginPath();
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, r = 0.43 + Math.sin(k * 2.1 + n.id) * 0.08 + (k % 2 ? 0.08 : 0); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8 + 0.04); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#b27392'; ctx.lineWidth = 0.045; ctx.stroke();
    // 发光核心
    const pulse = 0.55 + Math.sin(o.now * 2.5 + n.id) * 0.25;
    const gg = ctx.createRadialGradient(0, 0.02, 0.01, 0, 0.02, 0.3); gg.addColorStop(0, `rgba(255,130,170,${pulse})`); gg.addColorStop(0.5, 'rgba(180,60,110,.5)'); gg.addColorStop(1, 'rgba(80,20,50,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0.02, 0.3, 0, 6.28); ctx.fill();
    // 尖刺
    ctx.fillStyle = '#8b4c6f'; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.38, Math.sin(a) * 0.32 + 0.04); ctx.lineTo(Math.cos(a) * 0.62, Math.sin(a) * 0.52 + 0.04); ctx.lineTo(Math.cos(a + 0.35) * 0.38, Math.sin(a + 0.35) * 0.32 + 0.04); ctx.closePath(); ctx.fill(); }
    // 血条
    ctx.fillStyle = '#1a1418'; ctx.fillRect(-0.4, -0.56, 0.8, 0.07); ctx.fillStyle = '#ff6b7e'; ctx.fillRect(-0.4, -0.56, 0.8 * Math.max(0, n.hp / n.maxHp), 0.07);
    ctx.restore();
  }
  drawBiter(ctx, en, o) {
    const x = en.x, y = en.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate(en.dir || 0);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.05, 0.14, 0.34, 0.19, 0, 0, 6.28); ctx.fill();
    // 腿
    ctx.strokeStyle = '#55352f'; ctx.lineWidth = 0.06; ctx.lineCap = 'round';
    const legPh = Math.sin(o.now * 12 + en.id * 2) * 0.08;
    for (const [lx, side] of [[0.12, 1], [0.02, 1], [-0.08, 1], [0.12, -1], [0.02, -1], [-0.08, -1]]) { ctx.beginPath(); ctx.moveTo(lx, side * 0.12); ctx.lineTo(lx + legPh * side, side * 0.34); ctx.stroke(); }
    // 身体
    const g = ctx.createRadialGradient(-0.08, -0.1, 0.03, 0, 0, 0.36); g.addColorStop(0, '#b06a52'); g.addColorStop(0.6, '#7a4137'); g.addColorStop(1, '#42231f');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 0.34, 0.23, 0, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#3b1e1b'; ctx.lineWidth = 0.04; ctx.stroke();
    // 背甲纹
    ctx.strokeStyle = 'rgba(255,180,130,.3)'; ctx.lineWidth = 0.03; for (const bx of [-0.14, -0.02, 0.1]) { ctx.beginPath(); ctx.moveTo(bx, -0.15); ctx.lineTo(bx - 0.05, 0.15); ctx.stroke(); }
    // 头与颚
    ctx.fillStyle = '#8f4f40'; ctx.beginPath(); ctx.ellipse(0.3, 0, 0.16, 0.15, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#2d1815'; ctx.beginPath(); ctx.moveTo(0.38, -0.1); ctx.lineTo(0.56, -0.04); ctx.lineTo(0.4, -0.01); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.38, 0.1); ctx.lineTo(0.56, 0.04); ctx.lineTo(0.4, 0.01); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffdf6b'; ctx.beginPath(); ctx.arc(0.32, -0.07, 0.032, 0, 6.28); ctx.arc(0.32, 0.07, 0.032, 0, 6.28); ctx.fill();
    ctx.restore();
    if (en.hp < en.maxHp) { ctx.fillStyle = '#1b1416'; ctx.fillRect(x - 0.3, y - 0.44, 0.6, 0.06); ctx.fillStyle = '#ff8a66'; ctx.fillRect(x - 0.3, y - 0.44, 0.6 * Math.max(0, en.hp / en.maxHp), 0.06); }
  }
  drawSpitter(ctx, en, o) {
    const x = en.x, y = en.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate(en.dir || 0);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.06, 0.15, 0.4, 0.21, 0, 0, 6.28); ctx.fill();
    // 细长的节肢
    ctx.strokeStyle = '#3f5937'; ctx.lineWidth = 0.055; ctx.lineCap = 'round';
    const legPh = Math.sin(o.now * 9 + en.id * 2) * 0.06;
    for (const [lx, side] of [[0.22, 1], [0.1, 1], [-0.04, 1], [0.22, -1], [0.1, -1], [-0.04, -1]]) {
      ctx.beginPath(); ctx.moveTo(lx, side * 0.12); ctx.lineTo(lx + 0.05 + legPh * side, side * 0.27); ctx.lineTo(lx - 0.02 + legPh * side, side * 0.4); ctx.stroke();
    }
    // 鼓起的酸液囊（随呼吸脉动）
    const pulse = 1 + Math.sin(o.now * 5 + en.id) * 0.07;
    const sac = ctx.createRadialGradient(-0.12, -0.08, 0.02, -0.08, 0, 0.34);
    sac.addColorStop(0, '#e7ff9e'); sac.addColorStop(0.5, '#9bd94e'); sac.addColorStop(0.85, '#5c8d35'); sac.addColorStop(1, '#2e4723');
    ctx.fillStyle = sac; ctx.beginPath(); ctx.ellipse(-0.1, 0, 0.3 * pulse, 0.25 * pulse, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#2b3d21'; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,205,.42)'; ctx.beginPath(); ctx.ellipse(-0.16, -0.08, 0.09, 0.045, -0.4, 0, 6.28); ctx.fill();
    // 背部尖刺
    ctx.fillStyle = '#3d522d';
    for (const bx of [-0.22, -0.1, 0.02]) { ctx.beginPath(); ctx.moveTo(bx, -0.16); ctx.lineTo(bx - 0.03, -0.28); ctx.lineTo(bx + 0.06, -0.18); ctx.closePath(); ctx.fill(); }
    // 深色头甲与喷吐口
    ctx.fillStyle = '#4b6b3a'; ctx.beginPath(); ctx.ellipse(0.27, 0, 0.17, 0.14, 0, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#22301b'; ctx.lineWidth = 0.03; ctx.stroke();
    ctx.fillStyle = '#26361f'; ctx.beginPath(); ctx.moveTo(0.38, -0.08); ctx.lineTo(0.58, 0); ctx.lineTo(0.38, 0.08); ctx.closePath(); ctx.fill();
    const glow = 0.6 + 0.4 * Math.sin(o.now * 7 + en.id * 1.7);
    ctx.fillStyle = `rgba(190,255,90,${0.55 + glow * 0.4})`; ctx.beginPath(); ctx.arc(0.43, 0, 0.055, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#e9ff8e'; ctx.beginPath(); ctx.arc(0.3, -0.075, 0.03, 0, 6.28); ctx.arc(0.3, 0.075, 0.03, 0, 6.28); ctx.fill();
    ctx.restore();
    if (en.hp < en.maxHp) { ctx.fillStyle = '#141a12'; ctx.fillRect(x - 0.3, y - 0.46, 0.6, 0.06); ctx.fillStyle = '#b6e85c'; ctx.fillRect(x - 0.3, y - 0.46, 0.6 * Math.max(0, en.hp / en.maxHp), 0.06); }
  }
  drawAcidWarning(ctx, s, o) {
    const distToTarget = Math.hypot(s.tx - s.x, s.ty - s.y);
    const remain = Math.max(0, Math.min(s.ttl ?? 99, distToTarget / (s.speed || 5.2)));
    const urgency = 1 - Math.min(1, remain / 1.1);
    const r = 0.68 - 0.46 * urgency;
    ctx.save();
    ctx.fillStyle = `rgba(185, 238, 85, ${0.08 + urgency * 0.16})`;
    ctx.beginPath(); ctx.arc(s.tx, s.ty, r, 0, 6.28); ctx.fill();
    ctx.strokeStyle = `rgba(205, 248, 110, ${0.62 + urgency * 0.3})`;
    ctx.lineWidth = 0.05; ctx.setLineDash([0.17, 0.1]); ctx.lineDashOffset = -o.now * 0.9;
    ctx.beginPath(); ctx.arc(s.tx, s.ty, r, 0, 6.28); ctx.stroke();
    ctx.setLineDash([]);
    // 落点中心十字
    ctx.strokeStyle = 'rgba(225, 255, 145, .78)'; ctx.lineWidth = 0.035;
    ctx.beginPath(); ctx.moveTo(s.tx - 0.09, s.ty); ctx.lineTo(s.tx + 0.09, s.ty); ctx.moveTo(s.tx, s.ty - 0.09); ctx.lineTo(s.tx, s.ty + 0.09); ctx.stroke();
    ctx.restore();
  }
  drawAcidShot(ctx, s, o) {
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    ctx.save();
    // 拖尾光带与散落酸滴
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(170,235,80,.5)'; ctx.lineWidth = 0.1;
    ctx.beginPath(); ctx.moveTo(s.x - ux * 0.48, s.y - uy * 0.48); ctx.lineTo(s.x - ux * 0.08, s.y - uy * 0.08); ctx.stroke();
    ctx.fillStyle = 'rgba(170,235,80,.55)';
    for (let j = 1; j <= 3; j++) { const t = j * 0.14; ctx.beginPath(); ctx.arc(s.x - ux * (0.22 + t), s.y - uy * (0.22 + t) + Math.sin(o.now * 14 + s.id + j) * 0.03, 0.04 - j * 0.006, 0, 6.28); ctx.fill(); }
    // 发光酸液核心
    const pulse = 1 + Math.sin(o.now * 18 + s.id) * 0.12;
    const g = ctx.createRadialGradient(s.x - 0.03, s.y - 0.03, 0.01, s.x, s.y, 0.22 * pulse);
    g.addColorStop(0, '#f6ffc4'); g.addColorStop(0.35, '#c8f46a'); g.addColorStop(0.7, '#7fc23f'); g.addColorStop(1, 'rgba(60,120,35,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, 0.22 * pulse, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(220,255,150,.85)'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.arc(s.x, s.y, 0.095, 0, 6.28); ctx.stroke();
    ctx.restore();
  }
  drawPlayer(ctx, p, isLocal, o) {
    const pos = isLocal ? (this.game.localPos || p) : p;
    const x = pos.x, y = pos.y;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0.04, 0.2, 0.28, 0.15, 0, 0, 6.28); ctx.fill();
    if (isLocal) { ctx.strokeStyle = 'rgba(120,220,255,.65)'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(0, 0.06, 0.38, 0, 6.28); ctx.stroke(); }
    // 背包
    ctx.fillStyle = '#35404a'; roundRect(ctx, -0.17, 0.02, 0.34, 0.28, 0.08); ctx.fill(); ctx.strokeStyle = '#657480'; ctx.lineWidth = 0.035; ctx.stroke();
    // 身体
    const bodyCol = p.color || '#4fa3ff';
    const bg = ctx.createRadialGradient(-0.08, -0.1, 0.02, 0, 0, 0.34); bg.addColorStop(0, shade(bodyCol, 1.25)); bg.addColorStop(1, shade(bodyCol, 0.62));
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, 0.27, 0, 6.28); ctx.fill(); ctx.strokeStyle = 'rgba(10,16,22,.6)'; ctx.lineWidth = 0.045; ctx.stroke();
    // 头盔
    ctx.fillStyle = '#d7e0e7'; ctx.beginPath(); ctx.arc(0, -0.04, 0.17, 0, 6.28); ctx.fill(); ctx.fillStyle = bodyCol; ctx.beginPath(); ctx.arc(0, -0.06, 0.11, Math.PI, 0); ctx.fill();
    // 面罩
    ctx.fillStyle = '#1e2b36'; const a = (p.dir || 0) * Math.PI / 2; ctx.save(); ctx.rotate(a); roundRect(ctx, 0.08, -0.09, 0.11, 0.18, 0.04); ctx.fill(); ctx.restore();
    // 枪
    ctx.save(); ctx.rotate((p.dir || 0) * Math.PI / 2); ctx.fillStyle = '#303941'; roundRect(ctx, 0.05, -0.07, 0.42, 0.1, 0.03); ctx.fill(); ctx.fillStyle = '#c9a55e'; roundRect(ctx, 0.05, -0.02, 0.16, 0.05, 0.02); ctx.fill(); ctx.restore();
    // 名字与血条
    ctx.font = 'bold 0.32px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 0.1; ctx.strokeStyle = 'rgba(8,12,18,.85)'; ctx.strokeText(p.name, 0, -0.56); ctx.fillStyle = isLocal ? '#aef0ff' : '#ffffff'; ctx.fillText(p.name, 0, -0.56);
    if (p.hp < p.maxHp) { ctx.fillStyle = '#161d24'; ctx.fillRect(-0.3, -0.48, 0.6, 0.065); ctx.fillStyle = p.hp / p.maxHp < 0.35 ? '#ff6b5a' : '#71dc88'; ctx.fillRect(-0.3, -0.48, 0.6 * Math.max(0, p.hp / p.maxHp), 0.065); }
    ctx.restore();
  }
  drawEffects(ctx, o) {
    for (const ef of o.g.effects) {
      const k = Math.max(0, ef.ttl / (ef.maxTtl || 0.25));
      if (ef.type === 'shot') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = ef.color || '#ffe28a'; ctx.globalAlpha = Math.min(1, k * 1.5); ctx.lineWidth = 0.075; ctx.shadowColor = ef.color || '#ffe28a'; ctx.shadowBlur = 0.25; ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo(ef.x2, ef.y2); ctx.stroke(); ctx.restore();
      } else if (ef.type === 'explosion' || ef.type === 'ring') {
        const age = 1 - k; const r = (ef.type === 'ring' ? 0.15 + age * 0.5 : 0.15 + age * 0.85);
        ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = ef.color || '#ff9a4a'; ctx.lineWidth = 0.09; ctx.beginPath(); ctx.arc(ef.x, ef.y, r, 0, 6.28); ctx.stroke();
        if (ef.type === 'explosion') { ctx.fillStyle = ef.color || '#ff9a4a'; ctx.globalAlpha = k * 0.45; ctx.beginPath(); ctx.arc(ef.x, ef.y, r * 0.55, 0, 6.28); ctx.fill(); }
        ctx.restore();
      } else if (ef.type === 'bite') {
        ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = '#ff6b5a'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(ef.x, ef.y); ctx.lineTo(ef.x + (ef.tx - ef.x) * 0.45, ef.y + (ef.ty - ef.y) * 0.45); ctx.stroke(); ctx.restore();
      } else if (ef.type === 'harvest') {
        ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = ITEM_COLORS[ef.item] || '#ffe58a'; for (let i = 0; i < 5; i++) { const a = i * 1.3 + (1 - k) * 2; ctx.beginPath(); ctx.arc(ef.x + 0.5 + Math.cos(a) * (0.15 + (1 - k) * 0.4), ef.y + 0.5 + Math.sin(a) * (0.15 + (1 - k) * 0.35), 0.06, 0, 6.28); ctx.fill(); } ctx.restore();
      } else if (ef.type === 'spit') {
        const dx = ef.tx - ef.x, dy = ef.ty - ef.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
        ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = 'rgba(190,240,100,.75)'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(ef.x, ef.y); ctx.lineTo(ef.x + ux * 0.5, ef.y + uy * 0.5); ctx.stroke();
        ctx.fillStyle = '#c8f46a'; ctx.beginPath(); ctx.arc(ef.x + ux * 0.2, ef.y + uy * 0.2, 0.11 + (1 - k) * 0.05, 0, 6.28); ctx.fill(); ctx.restore();
      } else if (ef.type === 'acid-splash' || ef.type === 'acid-hit') {
        const age = 1 - k, r = 0.12 + age * 0.55;
        ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = ef.type === 'acid-hit' ? '#d8ff7a' : '#a8e04c'; ctx.lineWidth = 0.085; ctx.beginPath(); ctx.arc(ef.x, ef.y, r, 0, 6.28); ctx.stroke();
        ctx.fillStyle = 'rgba(165,230,85,.42)'; ctx.beginPath(); ctx.arc(ef.x, ef.y, r * 0.52, 0, 6.28); ctx.fill();
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + age * 1.4; ctx.beginPath(); ctx.arc(ef.x + Math.cos(a) * r * 1.05, ef.y + Math.sin(a) * r * 1.05, 0.035, 0, 6.28); ctx.fill(); }
        ctx.restore();
      }
    }
  }
  drawHighlights(ctx, o) {
    const g = o.g, st = o.st;
    // 悬停格子
    if (g.hover && !g.selected && g.mode === 'normal') {
      const { x, y } = g.hover;
      ctx.strokeStyle = 'rgba(220,235,250,.35)'; ctx.lineWidth = 0.04; ctx.strokeRect(x, y, 1, 1);
    }
    // 电路接线预览：从已选第一个建筑连到鼠标位置
    if (g.mode === 'wire' && g.wireFrom && st.entities[g.wireFrom] && g.mouse) {
      const e = st.entities[g.wireFrom];
      ctx.save(); ctx.strokeStyle = g.wireColor === 'green' ? 'rgba(110,230,130,.9)' : 'rgba(255,110,100,.9)';
      ctx.lineWidth = 0.07; ctx.setLineDash([0.22, 0.14]);
      ctx.beginPath(); ctx.moveTo(e.x + 0.5, e.y + 0.5); ctx.lineTo(g.mouse.wx, g.mouse.wy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = g.wireColor === 'green' ? '#7be68a' : '#ff7a6c'; ctx.beginPath(); ctx.arc(e.x + 0.5, e.y + 0.5, 0.14, 0, 6.28); ctx.fill();
      ctx.restore();
    }
    // 选中实体
    if (g.inspectorId && st.entities[g.inspectorId]) {
      const e = st.entities[g.inspectorId];
      if (e.type === 'train') { for (const p of e.carPos || []) { ctx.strokeStyle = 'rgba(255,220,120,.8)'; ctx.lineWidth = 0.05; ctx.strokeRect(p.x - 0.55, p.y - 0.38, 1.1, 0.76); } }
      else { ctx.strokeStyle = 'rgba(255,220,120,.8)'; ctx.lineWidth = 0.055; ctx.setLineDash([0.16, 0.1]); ctx.strokeRect(e.x + 0.02, e.y + 0.02, 0.96, 0.96); ctx.setLineDash([]); }
    }
  }
  clientCanPlace(st, type, x, y, tileMap) {
    if (x < 0 || y < 0 || x >= W || y >= H) return { ok: false, why: '超出地图' };
    const def = BUILDINGS[type]; if (!def) return { ok: false, why: '未知建筑' };
    const t = st.map.terrain[y * W + x];
    const existing = st.entities[tileMap.get(y * W + x)];
    if (def.item === 'landfill') {
      if (t !== 1) return { ok: false, why: '填海料只能填在水面上' };
      if (existing) return { ok: false, why: '位置被占用' };
      return { ok: true };
    }
    if (t === 1) return { ok: false, why: '水面无法建造' };
    if (t === 4) return { ok: false, why: '悬崖上无法建造' };
    const ore = st.map.ore[y * W + x], amt = st.map.oreAmt[y * W + x];
    if (ore === 7 && amt > 0) return { ok: false, why: '需要先砍树' };
    if (def.train || def.trainCar) {
      if (!existing || existing.type !== 'rail') return { ok: false, why: '机车与车厢只能放在铁轨上' };
      if (existing.trainOccupied) return { ok: false, why: '这段铁轨上已经停着列车或车厢' };
      return { ok: true };
    }
    if (existing) return { ok: false, why: '位置被占用' };
    if (def.miner && (ore < 1 || ore > 5 || amt <= 0)) return { ok: false, why: '需要放在矿脉上' };
    if (def.pumpjack && ore !== 6) return { ok: false, why: '需要放在油田上' };
    if (type === 'offshore-pump') { let w = false; for (const d of DIRS) if (st.map.terrain[(y + d.dy) * W + x + d.dx] === 1) w = true; if (!w) return { ok: false, why: '需要紧邻湖水' }; }
    if (def.railStop) { let r = false; for (const d of DIRS) { const n = st.entities[tileMap.get((y + d.dy) * W + x + d.dx)]; if (n && n.type === 'rail') r = true; } if (!r) return { ok: false, why: '需要紧邻铁轨' }; }
    return { ok: true };
  }
  drawGhost(ctx, type, cx, cy, dir, o, alpha = 0.6) {
    const def = BUILDINGS[type]; if (!def) return;
    const col = ITEMS[def.item]?.color || '#8ec8ff';
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(cx, cy); ctx.rotate((dir || 0) * Math.PI / 2);
    roundRect(ctx, -0.42, -0.38, 0.84, 0.76, 0.1); ctx.fillStyle = 'rgba(110,190,255,.22)'; ctx.fill(); ctx.strokeStyle = '#9bd6ff'; ctx.lineWidth = 0.05; ctx.setLineDash([0.12, 0.08]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = col; ctx.globalAlpha = alpha * 0.55; roundRect(ctx, -0.24, -0.22, 0.48, 0.44, 0.08); ctx.fill();
    ctx.restore();
  }
  drawPlacement(ctx, o) {
    const g = o.g, st = o.st; if (!g.hover) return;
    const { x, y } = g.hover;
    if (g.selected?.kind === 'item') {
      const type = g.selected.building;
      const chk = this.clientCanPlace(st, type, x, y, g.tileMap);
      const def = BUILDINGS[type];
      // 覆盖范围
      if (def.pole || def.roboport || def.turret || def.radar) {
        const range = def.pole?.wire || def.roboport?.range || def.turret?.range || 20;
        ctx.save(); ctx.strokeStyle = chk.ok ? 'rgba(120,220,255,.35)' : 'rgba(255,110,90,.3)'; ctx.fillStyle = 'rgba(100,190,255,.06)'; ctx.lineWidth = 0.06; ctx.setLineDash([0.25, 0.18]); ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, range, 0, 6.28); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      if (def.plasma) {}
      if (!chk.ok) {
        ctx.save(); ctx.fillStyle = 'rgba(255,80,60,.28)'; ctx.strokeStyle = '#ff6b5a'; ctx.lineWidth = 0.06; roundRect(ctx, x + 0.06, y + 0.06, 0.88, 0.88, 0.08); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 0.25, y + 0.25); ctx.lineTo(x + 0.75, y + 0.75); ctx.moveTo(x + 0.75, y + 0.25); ctx.lineTo(x + 0.25, y + 0.75); ctx.lineWidth = 0.08; ctx.stroke(); ctx.restore();
      } else {
        this.drawGhost(ctx, type, x + 0.5, y + 0.5, g.buildDir, o, 0.75);
        // 方向箭头
        const d = DIRS[g.buildDir];
        ctx.save(); ctx.strokeStyle = '#ffe58a'; ctx.fillStyle = '#ffe58a'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(x + 0.5, y + 0.5); ctx.lineTo(x + 0.5 + d.dx * 0.46, y + 0.5 + d.dy * 0.46); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 0.5 + d.dx * 0.5, y + 0.5 + d.dy * 0.5, 0.08, 0, 6.28); ctx.fill(); ctx.restore();
      }
    } else if (g.selected?.kind === 'blueprint') {
      const bp = st.blueprints[g.selected.id];
      if (bp) for (const be of bp.entities) {
        const bx = x + be.dx, by = y + be.dy;
        const chk = this.clientCanPlace(st, be.type, bx, by, g.tileMap);
        if (chk.ok) this.drawGhost(ctx, be.type, bx + 0.5, by + 0.5, be.dir, o, 0.5);
        else { ctx.fillStyle = 'rgba(255,80,60,.16)'; ctx.fillRect(bx, by, 1, 1); }
      }
      ctx.strokeStyle = 'rgba(150,215,255,.7)'; ctx.lineWidth = 0.05; ctx.setLineDash([0.2, 0.12]); const bp2 = st.blueprints[g.selected.id]; if (bp2) { ctx.strokeRect(x, y, bp2.w, bp2.h); ctx.setLineDash([]); }
    }
    if (g.buildCapture) {
      const sx = g.captureStart?.x ?? x, sy = g.captureStart?.y ?? y;
      const x0 = Math.min(sx, x), y0 = Math.min(sy, y), w = Math.abs(x - sx) + 1, h = Math.abs(y - sy) + 1;
      ctx.fillStyle = 'rgba(90,180,255,.12)'; ctx.strokeStyle = '#7bc8ff'; ctx.lineWidth = 0.07; ctx.setLineDash([0.25, 0.15]); ctx.fillRect(x0, y0, w, h); ctx.strokeRect(x0, y0, w, h); ctx.setLineDash([]);
    }
  }
  drawNight(o, Wpx, Hpx, dpr) {
    const st = o.st, ctx = this.ctx, g = this.game;
    const dayF = Math.max(0, Math.min(1, 0.2 + 0.8 * Math.sin(st.dayTime * Math.PI * 2)));
    const me = g.playerId ? st.players?.[g.playerId] : null;
    const dark = (1 - dayF) * 0.62 * (me?.nightVision ? 0.12 : 1);
    if (dark > 0.02) {
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = `rgba(8,14,32,${dark})`; ctx.fillRect(0, 0, Wpx, Hpx); ctx.restore();
      // 灯光
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.translate(Wpx / 2, Hpx / 2); ctx.scale(TILE * g.zoom, TILE * g.zoom); ctx.translate(-g.camera.x, -g.camera.y);
      for (const id in st.entities) {
        const e = st.entities[id];
        if (!e || e.ghost) continue;
        let r = 0, col = '255,235,170';
        if (e.type === 'lamp' && e.lit) { r = 3.5; col = '255,235,160'; }
        else if ((e.type === 'stone-furnace' || e.type === 'steel-furnace' || e.type === 'electric-furnace' || e.type === 'boiler') && e.working) { r = 2.0; col = '255,150,70'; }
        else if (e.type === 'lab' && e.working) { r = 2.3; col = '110,200,255'; }
        else if (e.type === 'rocket-silo') { r = 4.5; col = '255,190,100'; }
        if (!r) continue;
        const grad = ctx.createRadialGradient(e.x + 0.5, e.y + 0.5, 0.1, e.x + 0.5, e.y + 0.5, r);
        grad.addColorStop(0, `rgba(${col},${0.32 * (dark / 0.5)})`); grad.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(e.x + 0.5, e.y + 0.5, r, 0, 6.28); ctx.fill();
      }
      // 玩家头灯
      const p = st.players[g.playerId]; const lp = g.localPos || p;
      if (lp) { const grad = ctx.createRadialGradient(lp.x, lp.y, 0.2, lp.x, lp.y, 5.5); grad.addColorStop(0, `rgba(190,220,255,${0.28 * (dark / 0.5)})`); grad.addColorStop(1, 'rgba(190,220,255,0)'); ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(lp.x, lp.y, 5.5, 0, 6.28); ctx.fill(); }
      ctx.restore();
    }
    // 暗角
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vg = ctx.createRadialGradient(Wpx / 2, Hpx / 2, Math.min(Wpx, Hpx) * 0.35, Wpx / 2, Hpx / 2, Math.max(Wpx, Hpx) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.32)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, Wpx, Hpx); ctx.restore();
  }
  drawMinimap(canvas) {
    const st = this.game.state; if (!st || !st.map) return;
    const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
    const sx = w / W, sy = h / H;
    // 地形用低分辨率离屏生成一次（按 seed+preset 区分不同地图）
    const miniKey = st.seed + ':' + (st.preset || 'standard') + ':' + W + 'x' + H;
    if (!this._miniMap || this._miniSeed !== miniKey) {
      this._miniMap = document.createElement('canvas'); this._miniMap.width = W; this._miniMap.height = H;
      const mc = this._miniMap.getContext('2d'); const img = mc.createImageData(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; let rgb = [40, 52, 40];
        const t = st.map.terrain[i];
        if (t === 1) rgb = [24, 60, 100]; else if (t === 2) rgb = [125, 115, 88]; else if (t === 3) rgb = [72, 66, 54]; else if (t === 4) rgb = [116, 104, 86];
        const ore = st.map.ore[i], amt = st.map.oreAmt[i];
        if (ore && amt > 0) {
          const c = ORE_COLORS[ore]; const n = parseInt(c.slice(1), 16);
          rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; if (ore === 7) rgb = [52, 92, 52];
        }
        const o = i * 4; img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
      }
      mc.putImageData(img, 0, 0); this._miniSeed = miniKey;
    }
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#0b1118'; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(this._miniMap, 0, 0, w, h);
    // 资源变化过多时重建小地图
    this._miniTilesLeft = (this._miniTilesLeft ?? 0) - 1;
    // 实体
    const colors = { belt: '#c9a53d', underground: '#c9a53d', splitter: '#d2b14c', inserter: '#e0bd59', chest: '#d6a15a', pipe: '#7da4c4', boiler: '#ffb05a', 'steam-engine': '#c5d0d8', 'solar-panel': '#4f8fe0', lab: '#7fb7ff', roboport: '#ffd166', 'assembling-machine-1': '#6fbf9a', 'assembling-machine-2': '#5fa8d8', 'assembling-machine-3': '#9a8cff', 'stone-furnace': '#c59a6a', 'steel-furnace': '#9fb3c5', 'electric-furnace': '#7cc2ff', 'ruin-camp': '#c8b678', 'ruin-workshop': '#b79b70', 'ruin-lab': '#8fc7cf', 'tombstone': '#e2e7ec' };
    for (const id in st.entities) {
      const e = st.entities[id]; if (e.ghost) continue;
      if (e.type === 'rail') { ctx.fillStyle = '#9da8b2'; ctx.fillRect(e.x * sx, e.y * sy, Math.ceil(sx), Math.ceil(sy)); }
      else if (e.type === 'train') { if (e.carPos) for (const cp of e.carPos) { ctx.fillStyle = '#ffd166'; ctx.fillRect(cp.x * sx - 2, cp.y * sy - 2, 5, 5); } }
      else { ctx.fillStyle = colors[e.type] || (BUILDINGS[e.type]?.machine ? '#7dd3a0' : '#adc0d0'); ctx.fillRect(e.x * sx, e.y * sy, Math.max(2, sx), Math.max(2, sy)); }
    }
    for (const pid in st.players) { const p = st.players[pid]; if (p.online === false) continue; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, 3.2, 0, 6.28); ctx.fill(); ctx.strokeStyle = pid === this.game.playerId ? '#fff' : '#111'; ctx.stroke(); }
    for (const n of st.nests || []) { ctx.fillStyle = '#ff5d7a'; ctx.beginPath(); ctx.arc(n.x * sx, n.y * sy, 3, 0, 6.28); ctx.fill(); }
    for (const en of st.enemies || []) { ctx.fillStyle = en.kind === 'spitter' ? '#b6e85c' : '#ff9a5c'; ctx.fillRect(en.x * sx - 1.5, en.y * sy - 1.5, 3, 3); }
    // 小地图同步迷雾：未探索格完全遮黑
    if (!this.fogReady) this.buildFog();
    if (this.fogReady && this.fogCanvas) {
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.fogCanvas, 0, 0, w, h);
      ctx.restore();
    }
    // 视野框
    const cam = this.game.camera, z = this.game.zoom;
    const vw = window.innerWidth / (TILE * z) * sx, vh = window.innerHeight / (TILE * z) * sy;
    ctx.strokeStyle = 'rgba(170,225,255,.8)'; ctx.lineWidth = 1.2; ctx.strokeRect(cam.x * sx - vw / 2, cam.y * sy - vh / 2, vw, vh);
    // 死亡地点红叉（点击对应墓碑后消除）
    for (const m of st.deathMarkers || []) {
      const mx = (m.x + 0.5) * sx, my = (m.y + 0.5) * sy;
      const r = Math.max(4.5, Math.min(w, h) * 0.04);
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineWidth = Math.max(3.6, r * 0.62);
      ctx.beginPath(); ctx.moveTo(mx - r, my - r); ctx.lineTo(mx + r, my + r); ctx.moveTo(mx + r, my - r); ctx.lineTo(mx - r, my + r); ctx.stroke();
      ctx.strokeStyle = '#ff2d2d'; ctx.lineWidth = Math.max(2.2, r * 0.36);
      ctx.beginPath(); ctx.moveTo(mx - r, my - r); ctx.lineTo(mx + r, my + r); ctx.moveTo(mx + r, my - r); ctx.lineTo(mx - r, my + r); ctx.stroke();
      ctx.restore();
    }
  }
}