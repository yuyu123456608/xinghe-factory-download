// 星核工厂 —— Canvas 2D 渲染器（地形离屏缓存 + 程序化实体绘制）
import { TILE, WORLD_W as W, WORLD_H as H, ITEMS, BUILDINGS, RECIPES, DIRS, FLUID_COLORS, rightOf } from '../shared/data.js';
import { drawItemIcon, roundRect, shade } from './icons.js';
import { BELT_LANE_OFFSET, normalizeBeltTurn, beltExitDir, beltLanePoint, beltLocalToWorld } from '../shared/belt-path.js';
import { flipDirection, flipBeltTurn, flipSplitterMask, footprintOf, blueprintPlacement, blueprintSize, entityOutputTile } from '../shared/world.js';

const MAP_PX = 40;
// 384×384 地图改用分块懒加载缓存：每块 16×16 格（512×512 像素），只画可见区域
const CHUNK_TILES = 16;
const CHUNK_PX = CHUNK_TILES * MAP_PX;
const MAX_CHUNKS = 48;
const TERRAIN_COLORS = ['#425e3d', '#1d436c', '#877b5d', '#4b4538', '#5b626a'];
const ORE_COLORS = { 1: '#8fa7b8', 2: '#d98752', 3: '#30343c', 4: '#b7aa91', 5: '#79d76a', 6: '#262321', 7: '#5d8a45', 8: '#2f7fa8' };
const ITEM_COLORS = new Proxy({}, { get: (_, k) => ITEMS[k]?.color || '#aab4bd' });
const OPP = d => (d + 2) % 4;
const fpo = e => footprintOf(e);
const eco = e => { const f = fpo(e); return { x: e.x + f.w / 2, y: e.y + f.h / 2 }; };
const _groundIconCache = new Map();
function groundItemIcon(itemId) {
  if (_groundIconCache.has(itemId)) return _groundIconCache.get(itemId);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  drawItemIcon(c, itemId, 32);
  _groundIconCache.set(itemId, c);
  return c;
}
// 传送带物品贴图缓存：把阴影、彩色方块、描边和高光预渲染成一张小图，满带时只做 drawImage，避免每件物品每帧创建多条路径
const _beltItemSpriteCache = new Map();
function beltItemSprite(itemId) {
  const key = itemId || '';
  if (_beltItemSpriteCache.has(key)) return _beltItemSpriteCache.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const S = 160; // 贴图覆盖局部坐标 [-0.20, 0.20]
  g.setTransform(S, 0, 0, S, 32, 32);
  const col = ITEM_COLORS[itemId] || '#ccd';
  g.fillStyle = 'rgba(0,0,0,.35)'; roundRect(g, -0.13, -0.08, 0.26, 0.26, 0.05); g.fill();
  g.fillStyle = col; roundRect(g, -0.14, -0.16, 0.28, 0.28, 0.06); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.022; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.35)'; roundRect(g, -0.09, -0.12, 0.11, 0.08, 0.03); g.fill();
  _beltItemSpriteCache.set(key, c);
  return c;
}

// 传送带双轨 UI：每格两条独立轨道（上轨/下轨），双排流动箭头 + 中央隔条 + 两侧金属护栏
const BELT_ITEM_SIZE = 0.31;
const BELT_LANE_SPACING = 0.25;
const VISUAL_ROTATE_DRAWS = new Set(['furnace', 'assembler', 'refinery', 'chemical', 'centrifuge', 'lab', 'pumpjack']);
// 传送带物品在两次 20Hz 快照之间按带速本地外推；同一轨道保持最小间距，堵带时不会叠在一起
export function beltVisualP(items, i, move) {
  if (!(move > 0)) return items[i].p;
  const it = items[i], lane = it.l === 1 ? 1 : 0;
  let ahead = 1;
  for (let j = i + 1; j < items.length; j++) {
    const nx = items[j];
    if ((nx.l === 1 ? 1 : 0) !== lane) continue;
    if (nx.p > it.p + 1e-6) { ahead = Math.max(it.p, Math.min(1, nx.p + move) - BELT_LANE_SPACING); break; }
  }
  return Math.max(it.p, Math.min(1, it.p + move, ahead));
}
// 预放置方向提示线：灰色细线 + 端点圆点，随建筑朝向旋转
const GHOST_DIR_LINE_COLOR = 'rgba(176,190,204,.9)';
function beltAnimPhase(def, now, lowQuality) {
  if (lowQuality) return 0;
  const speed = Number(def?.speed) || 1.875;
  return Math.floor((((now * speed) % 0.32) / 0.32) * BELT_PHASES) % BELT_PHASES;
}
function drawBeltBaseLocal(g, itemId, phase) {
  const col = ITEMS[itemId]?.color || '#c9a53d';
  // 外框
  roundRect(g, -0.5, -0.44, 1.0, 0.88, 0.1); g.fillStyle = '#20262c'; g.fill();
  g.strokeStyle = '#48545f'; g.lineWidth = 0.035; g.stroke();
  // 内凹槽
  roundRect(g, -0.46, -0.385, 0.92, 0.77, 0.055); g.fillStyle = '#14191e'; g.fill();
  // 上下两条独立轨道底色
  g.fillStyle = '#2b343c';
  roundRect(g, -0.45, -0.37, 0.9, 0.325, 0.035); g.fill();
  roundRect(g, -0.45, 0.045, 0.9, 0.325, 0.035); g.fill();
  g.fillStyle = '#343e47';
  roundRect(g, -0.45, -0.355, 0.9, 0.295, 0.028); g.fill();
  roundRect(g, -0.45, 0.06, 0.9, 0.295, 0.028); g.fill();
  // 轨道边缘阴影
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(-0.45, -0.045, 0.9, 0.02);
  g.fillRect(-0.45, 0.025, 0.9, 0.02);
  // 中央双轨隔条
  g.fillStyle = '#181e24'; g.fillRect(-0.46, -0.018, 0.92, 0.036);
  g.fillStyle = 'rgba(130,148,164,.38)'; g.fillRect(-0.46, -0.018, 0.92, 0.008);
  // 两条轨道上各自流动的箭头（相位与传送带速度同步）
  const off = phase * (0.32 / BELT_PHASES);
  g.strokeStyle = col; g.lineWidth = 0.05; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 0.92;
  for (const lane of [-0.2, 0.2]) {
    for (let k = -2; k <= 2; k++) {
      const x = -0.55 + k * 0.32 + off;
      if (x < -0.47 || x > 0.47) continue;
      g.beginPath();
      g.moveTo(x - 0.075, lane - 0.095);
      g.lineTo(x + 0.025, lane);
      g.lineTo(x - 0.075, lane + 0.095);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  // 两侧金属护栏与分段铆钉
  g.fillStyle = '#5d6c79';
  g.fillRect(-0.5, -0.44, 1.0, 0.052);
  g.fillRect(-0.5, 0.388, 1.0, 0.052);
  g.fillStyle = 'rgba(255,255,255,.14)';
  g.fillRect(-0.5, -0.44, 1.0, 0.014);
  g.fillRect(-0.5, 0.388, 1.0, 0.014);
  g.fillStyle = '#232a31';
  for (const rx of [-0.27, 0.27]) {
    g.beginPath(); g.arc(rx, -0.414, 0.023, 0, 6.28); g.fill();
    g.beginPath(); g.arc(rx, 0.414, 0.023, 0, 6.28); g.fill();
  }
  // 轨道两端接缝压边
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(-0.455, -0.37, 0.012, 0.74);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0.443, -0.37, 0.012, 0.74);
}

// 显式弯道底座：绕拐角圆心绘制四分之一圆环双轨，内外轨、隔条、护栏、铆钉与直行底座保持同一套材质
function _beltArcBand(g, cx, cy, r0, r1, a0, a1, acw) {
  g.beginPath();
  g.arc(cx, cy, r1, a0, a1, acw);
  g.arc(cx, cy, r0, a1, a0, !acw);
  g.closePath();
}
function _beltArcStroke(g, cx, cy, r, a0, a1, acw) {
  g.beginPath(); g.arc(cx, cy, r, a0, a1, acw); g.stroke();
}
function drawBeltCurveLocal(g, itemId, turn, phase) {
  const t = normalizeBeltTurn(turn);
  if (!t) { drawBeltBaseLocal(g, itemId, phase); return; }
  const col = ITEMS[itemId]?.color || '#c9a53d';
  const left = t === 1;
  const cx = -0.5, cy = left ? -0.5 : 0.5;
  const a0 = left ? Math.PI / 2 : -Math.PI / 2;
  const a1 = 0;
  const acw = left;
  // 外框与内凹槽
  _beltArcBand(g, cx, cy, 0.06, 0.94, a0, a1, acw); g.fillStyle = '#20262c'; g.fill();
  g.strokeStyle = '#48545f'; g.lineWidth = 0.035;
  _beltArcStroke(g, cx, cy, 0.93, a0, a1, acw);
  _beltArcStroke(g, cx, cy, 0.07, a0, a1, acw);
  _beltArcBand(g, cx, cy, 0.115, 0.885, a0, a1, acw); g.fillStyle = '#14191e'; g.fill();
  // 上下两条独立轨道底色（随左右拐切换内外圈）
  const bands = left ? [[0.13, 0.455], [0.545, 0.87]] : [[0.545, 0.87], [0.13, 0.455]];
  for (const [r0, r1] of bands) {
    _beltArcBand(g, cx, cy, r0, r1, a0, a1, acw); g.fillStyle = '#2b343c'; g.fill();
    _beltArcBand(g, cx, cy, r0 + 0.015, r1 - 0.03, a0, a1, acw); g.fillStyle = '#343e47'; g.fill();
  }
  // 轨道边缘阴影
  g.fillStyle = 'rgba(0,0,0,.35)';
  _beltArcBand(g, cx, cy, 0.455, 0.475, a0, a1, acw); g.fill();
  _beltArcBand(g, cx, cy, 0.525, 0.545, a0, a1, acw); g.fill();
  // 中央双轨隔条
  _beltArcBand(g, cx, cy, 0.482, 0.518, a0, a1, acw); g.fillStyle = '#181e24'; g.fill();
  _beltArcBand(g, cx, cy, 0.5, 0.508, a0, a1, acw); g.fillStyle = 'rgba(130,148,164,.38)'; g.fill();
  // 两条轨道上各自沿弧线流动的箭头
  g.strokeStyle = col; g.lineWidth = 0.05; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 0.92;
  const off = phase * (0.32 / BELT_PHASES);
  for (const side of [-1, 1]) {
    const r = 0.5 + side * BELT_LANE_OFFSET;
    const L = r * (Math.PI / 2);
    for (let k = -1; k <= 5; k++) {
      const s = k * 0.32 + off;
      if (s < 0.06 || s > L - 0.06) continue;
      const p = s / L;
      const th = left ? (Math.PI / 2) * (1 - p) : -Math.PI / 2 + p * (Math.PI / 2);
      const px = cx + r * Math.cos(th), py = cy + r * Math.sin(th);
      const tx = left ? Math.sin(th) : -Math.sin(th);
      const ty = left ? -Math.cos(th) : Math.cos(th);
      g.save(); g.translate(px, py); g.rotate(Math.atan2(ty, tx));
      g.beginPath(); g.moveTo(-0.075, -0.095); g.lineTo(0.025, 0); g.lineTo(-0.075, 0.095); g.stroke();
      g.restore();
    }
  }
  g.globalAlpha = 1;
  // 内外金属护栏与分段高光
  for (const [r0, r1] of [[0.06, 0.112], [0.888, 0.94]]) {
    _beltArcBand(g, cx, cy, r0, r1, a0, a1, acw); g.fillStyle = '#5d6c79'; g.fill();
  }
  _beltArcBand(g, cx, cy, 0.06, 0.074, a0, a1, acw); g.fillStyle = 'rgba(255,255,255,.14)'; g.fill();
  _beltArcBand(g, cx, cy, 0.888, 0.902, a0, a1, acw); g.fillStyle = 'rgba(255,255,255,.14)'; g.fill();
  // 护栏铆钉
  g.fillStyle = '#232a31';
  for (const rr of [0.086, 0.914]) {
    for (const frac of [0.25, 0.75]) {
      const th = left ? (Math.PI / 2) * (1 - frac) : -Math.PI / 2 + frac * (Math.PI / 2);
      g.beginPath(); g.arc(cx + rr * Math.cos(th), cy + rr * Math.sin(th), 0.023, 0, 6.28); g.fill();
    }
  }
}

// 传送带底座贴图缓存：把双轨底座、流动箭头和护栏按 8 个动画相位预渲染，满带时每格只画一张图
const _beltTileSpriteCache = new Map();
const BELT_PHASES = 8;
function beltTileSprite(itemId, phase) {
  const key = itemId + '|' + phase;
  if (_beltTileSpriteCache.has(key)) return _beltTileSpriteCache.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 96; c.height = 96;
  const g = c.getContext('2d');
  g.setTransform(96, 0, 0, 96, 48, 48); // 局部坐标 [-0.5, 0.5]
  drawBeltBaseLocal(g, itemId, phase);
  _beltTileSpriteCache.set(key, c);
  return c;
}

// 屏幕像素级传送带底座缓存：按“物品|朝向|动画相位|设备像素尺寸”预渲染，满带时按 1:1 贴图直接落屏，不再旋转缩放
const _beltPixelSpriteCache = new Map();
// 8 相位 × 4 朝向 × 4 弯道形态 × 3 档传送带 ≈ 384 张，上限 512 可容纳整套组合，避免大型工厂下反复淘汰重建贴图
const BELT_PIXEL_CACHE_MAX = 512;
function beltPixelSprite(itemId, dir, turn, phase, size) {
  const key = itemId + '|' + dir + '|' + turn + '|' + phase + '|' + size;
  const hit = _beltPixelSpriteCache.get(key);
  if (hit) {
    _beltPixelSpriteCache.delete(key); _beltPixelSpriteCache.set(key, hit);
    return hit;
  }
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  g.rotate(dir * Math.PI / 2);
  g.scale(size, size); // 局部坐标 [-0.5, 0.5]
  if (turn) drawBeltCurveLocal(g, itemId, turn, phase);
  else drawBeltBaseLocal(g, itemId, phase);
  _beltPixelSpriteCache.set(key, c);
  while (_beltPixelSpriteCache.size > BELT_PIXEL_CACHE_MAX) {
    const oldestKey = _beltPixelSpriteCache.keys().next().value;
    const old = _beltPixelSpriteCache.get(oldestKey);
    if (old) { try { old.width = 0; old.height = 0; } catch (e) { /* ignore */ } }
    _beltPixelSpriteCache.delete(oldestKey);
  }
  return c;
}

function hashTile(x, y, s = 0) {
  let h = Math.imul(x + 13, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(s + 3, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function lerpColor(a, b, t) { return a; }
const GROUND_DRAW_TYPES = new Set(['belt', 'underground', 'splitter', 'wall', 'rail', 'lamp', 'combinator', 'tile', 'mine']);
// 静态建筑分块离屏缓存：外观不随时间/工作状态变化的建筑一次性烘焙到区块画布，每帧只需贴图
const STATIC_CHUNK_PX = 40;
const STATIC_DRAW_TYPES = new Set(['chest', 'pole', 'wall', 'ruin', 'station', 'tile']);

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.mapChunks = new Map(); // key "cx,cy" -> 离屏画布；Map 的插入顺序兼作 LRU
    this.remoteRender = new Map(); // 队友位置平滑：快照到达后在帧间插值，避免 20Hz 一跳一跳
    this._inserterSmooth = new Map(); // 机械臂摆臂/回收平滑
    this._groundFx = new Map(); // 地面物品落地/堆叠变化平滑
    this._groundFxSeeded = false;
    this._groundFxFrame = 0;
    this.mapBuilt = false;
    this.fogReady = false;
    this.fogCanvas = null;
    this.fogCtx = null;
    this.fogImg = null;
    this._vignette = null;
    this._vignetteKey = '';
    this._beltItemGroups = new Map(); // 屏幕空间传送带物品按颜色分批绘制：color -> [x,y,...]
    this._beltItemShadow = [];
    this._beltItemHi = [];
    this._beltItemText = [];
    // 实体数组/电线连接缓存：状态结构或实体版本变化时才重建，避免每帧 Object.values 与 O(n²) 电线配对
    this._entsRef = null; this._entsVersion = -1; this._entsList = [];
    this._wiresRef = null; this._wiresVersion = -1; this._wirePairs = [];
    // 静态建筑分块缓存：chunkKey -> 离屏画布；_staticChunkLists 为每个区块的静态实体列表
    this.staticChunks = new Map();
    this._staticChunkLists = new Map();
    this._staticSigs = new Map();
    // 缩远 LOD：视野拉大后分块数量成倍增加，远缩放档位改用半分辨率分块，控制显存与构建开销；
    // 带迟滞避免滚轮在阈值附近来回抖动时反复重建分块
    this._zoomLodScale = 1;
    this._frameChunkNeed = 0;
    this._frameStaticNeed = 0;
    this._chunkBuildCount = 0;
    this._staticBuildCount = 0;
    // 手机/平板 WebView 显存较紧：限制主画布像素比与地形分块缓存数量，避免长时间游玩后闪退
    this.isMobile = (typeof window !== 'undefined') && (
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      Math.min(window.innerWidth || 9999, window.innerHeight || 9999) < 900
    );
    // 渲染自适应分辨率：移动端默认像素比不超过 1.25，掉帧时进一步降低内部渲染像素（最低 0.7 倍），流畅后再缓慢恢复
    this._baseDpr = Math.min(this.isMobile ? 1.25 : 2, window.devicePixelRatio || 1);
    this._renderScale = 1;
    this._slowFrames = 0; this._fastFrames = 0;
    this.dpr = this._baseDpr;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resetSmoothing() {
    this.remoteRender.clear();
    this._inserterSmooth.clear();
    this._groundFx.clear();
    this._groundFxSeeded = false;
    this._groundFxFrame = 0;
  }
  // 机器进度插值：快照里带 progressRate，在两次快照之间按真实帧时间平滑推进
  visualProgress(e, o, limit = 1) {
    const base = Math.max(0, Number(e?.progress) || 0);
    if (!e?.working) return Math.min(limit, base);
    const rate = Number(e?.progressRate);
    const age = Number(o?.snapAge) || 0;
    const add = Number.isFinite(rate) && rate > 0 ? rate * age : 0;
    return Math.min(limit, base + add);
  }
  // 机械臂摆臂：持物时按 timer 连续外推，放下后平滑收回，不再跟着 20Hz 快照跳格
  smoothInserter(e, o) {
    const ins = BUILDINGS[e.type]?.inserter;
    let s = this._inserterSmooth.get(e.id);
    if (!s) { s = { k: 0 }; this._inserterSmooth.set(e.id, s); }
    if (!ins) return s;
    const dt = Number.isFinite(o?.dt) ? Math.max(0, Math.min(0.05, o.dt)) : 0.016;
    if (e.held) {
      const speed = ins.fuel ? 1 : Math.max(0, Math.min(1.5, Number(e.sat ?? 1) || 1));
      const timer = Math.max(0, Number(e.timer) || 0) + (Number(o?.snapAge) || 0) * speed;
      const target = Math.max(0, Math.min(1, timer / (ins.cycle || 0.5)));
      if (target >= s.k) s.k = target;
      else s.k = Math.max(target, s.k - Math.max(dt * 16, (s.k - target) * Math.min(1, dt * 28)));
    } else {
      s.k = Math.max(0, s.k - dt * 7.5);
    }
    return s;
  }
  // 每帧传入原始帧间隔（秒）：连续 35 帧慢于约 24fps 就降低一档渲染像素，持续流畅 240 帧后再恢复
  adaptResolution(rawDt) {
    if (!this.isMobile && this._baseDpr <= 1) return;
    if (!(rawDt > 0.004) || rawDt > 0.25) return;
    if (rawDt > 0.042) { this._slowFrames++; this._fastFrames = 0; }
    else if (rawDt < 0.023) { this._fastFrames++; this._slowFrames = 0; }
    else { this._slowFrames = 0; }
    if (this._slowFrames >= 35 && this._renderScale > 0.7) {
      this._renderScale = Math.max(0.7, +(this._renderScale - 0.1).toFixed(2));
      this._slowFrames = 0; this._fastFrames = 0;
      this.dpr = this._baseDpr * this._renderScale;
      this.resize();
    } else if (this._fastFrames >= 240 && this._renderScale < 1) {
      this._renderScale = Math.min(1, +(this._renderScale + 0.05).toFixed(2));
      this._fastFrames = 0;
      this.dpr = this._baseDpr * this._renderScale;
      this.resize();
    }
  }
  resize() {
    const c = this.canvas;
    c.width = Math.floor(window.innerWidth * this.dpr);
    c.height = Math.floor(window.innerHeight * this.dpr);
    c.style.width = window.innerWidth + 'px'; c.style.height = window.innerHeight + 'px';
    if (this._vignette) {
      try { this._vignette.width = 0; this._vignette.height = 0; } catch (e) { /* ignore */ }
      this._vignette = null; this._vignetteKey = '';
    }
  }
  // 缩远后可见分块数可能远超固定上限：缓存容量至少覆盖当前视野全部分块 + 一圈缓冲，避免每帧淘汰仍在视野内的分块
  maxChunks() {
    const base = this.lowQuality ? (this.isMobile ? 8 : 16) : (this.isMobile ? 12 : 24);
    const extra = this.isMobile ? 6 : 8;
    return Math.max(base, Math.min(256, (this._frameChunkNeed || 0) + extra));
  }
  // 缩远档位（zoom < 0.68 进入，> 0.84 退出）分块降为半分辨率；移动端或可见分块过多的桌面大屏才启用，普通 1080p 桌面保持全分辨率避免切档重建
  _updateZoomLod(z) {
    if (!Number.isFinite(z)) return;
    const wantLow = this.isMobile || (this._frameChunkNeed || 0) > 56;
    if (this._zoomLodScale >= 1 && wantLow && z < 0.68) this._zoomLodScale = 0.5;
    else if (this._zoomLodScale < 1 && z > 0.84) this._zoomLodScale = 1;
  }
  chunkScale() {
    const base = this.lowQuality ? (this.isMobile ? 0.55 : 0.7) : (this.isMobile ? 0.75 : 1);
    return Math.min(base, this._zoomLodScale || 1);
  }
  dropChunk(key) {
    const c = this.mapChunks.get(key);
    if (c) { try { c.width = 0; c.height = 0; } catch (e) { /* ignore */ } }
    this.mapChunks.delete(key);
  }
  // 内存压力回调：释放可从可见区域按需重建的离屏缓存，降低 Android WebView 渲染进程被回收的概率
  trimMemory() {
    for (const k of [...this.mapChunks.keys()]) this.dropChunk(k);
    this._clearStaticChunks();
    if (this._vignette) {
      try { this._vignette.width = 0; this._vignette.height = 0; } catch (e) { /* ignore */ }
      this._vignette = null; this._vignetteKey = '';
    }
    for (const c of _beltPixelSpriteCache.values()) {
      try { c.width = 0; c.height = 0; } catch (e) { /* ignore */ }
    }
    _beltPixelSpriteCache.clear();
  }
  // ── 地形分块缓存 ─────────────────────────────────────────
  buildMap() {
    const st = this.game.state;
    if (!st?.map) return;
    for (const k of [...this.mapChunks.keys()]) this.dropChunk(k);
    this._clearStaticChunks();
    this._staticSigs.clear();
    this._staticChunkLists = new Map();
    this.mapBuilt = true;
  }
  _clearStaticChunks() {
    for (const c of this.staticChunks.values()) {
      try { c.width = 0; c.height = 0; } catch (e) { /* ignore */ }
    }
    this.staticChunks.clear();
  }
  dropStaticChunk(key) {
    const c = this.staticChunks.get(key);
    if (c) { try { c.width = 0; c.height = 0; } catch (e) { /* ignore */ } }
    this.staticChunks.delete(key);
  }
  maxStaticChunks() {
    const base = this.lowQuality ? (this.isMobile ? 4 : 8) : (this.isMobile ? 8 : 16);
    const extra = this.isMobile ? 6 : 8;
    return Math.max(base, Math.min(256, (this._frameStaticNeed || 0) + extra));
  }
  _isStaticChunkEntity(e) {
    if (!e || e.ghost) return false;
    const def = BUILDINGS[e.type];
    if (!def || !STATIC_DRAW_TYPES.has(def.draw)) return false;
    const _ft = fpo(e); if (_ft.w > 1 || _ft.h > 1) return false; // 多格建筑可能跨区块，留在动态层避免被区块画布裁切（含随朝向旋转的分流器）
    if (def.draw === 'wall' && def.gate) return false; // 大门开关状态会变化，留在动态层
    return true;
  }
  // 只在实体版本变化时重建静态建筑分区；只有内容/位置/朝向/血量变化的区块才丢弃离屏缓存
  _syncStaticChunks(ents) {
    const cur = new Map();
    const fnv = s => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
    for (const e of ents) {
      if (!this._isStaticChunkEntity(e)) continue;
      const key = this.chunkKey(e.x, e.y);
      let rec = cur.get(key);
      if (!rec) { rec = { list: [], hash: 2166136261 >>> 0 }; cur.set(key, rec); }
      rec.list.push(e);
      const wallHp = BUILDINGS[e.type]?.draw === 'wall' ? (Number(e.hp) || 0) : 0;
      const h = fnv(e.id + '|' + e.type + '|' + (Number(e.dir) || 0) + '|' + wallHp);
      rec.hash = (Math.imul(rec.hash ^ h, 16777619) >>> 0);
    }
    for (const [key, rec] of cur) {
      if (this._staticSigs.get(key) !== rec.hash) {
        this.dropStaticChunk(key);
        this._staticSigs.set(key, rec.hash);
      }
    }
    for (const key of [...this._staticSigs.keys()]) {
      if (!cur.has(key)) { this._staticSigs.delete(key); this.dropStaticChunk(key); }
    }
    const lists = new Map();
    for (const [key, rec] of cur) lists.set(key, rec.list);
    this._staticChunkLists = lists;
  }
  getStaticChunk(cx, cy) {
    const key = cx + ',' + cy;
    const list = this._staticChunkLists.get(key);
    if (!list || !list.length) return null;
    const scale = this.chunkScale();
    let c = this.staticChunks.get(key);
    if (c && Math.abs((c._chunkScale || 1) - scale) > 0.001) { this.dropStaticChunk(key); c = null; }
    if (c) { this.staticChunks.delete(key); this.staticChunks.set(key, c); return c; }
    const size = Math.max(1, Math.round(CHUNK_TILES * STATIC_CHUNK_PX * scale));
    c = document.createElement('canvas');
    c.width = size; c.height = size;
    c._chunkScale = scale;
    const sctx = c.getContext('2d');
    sctx.scale(STATIC_CHUNK_PX * scale, STATIC_CHUNK_PX * scale);
    sctx.translate(-cx * CHUNK_TILES, -cy * CHUNK_TILES);
    const o = { g: this.game, st: this.game.state, now: 0, dt: 0, snapAge: 0, lowQuality: true, visible: () => true };
    for (const e of list) this.drawEntity(sctx, e, o);
    this.staticChunks.set(key, c);
    this._staticBuildCount++;
    while (this.staticChunks.size > this.maxStaticChunks()) {
      const oldest = this.staticChunks.keys().next().value;
      this.dropStaticChunk(oldest);
    }
    return c;
  }
  chunkKey(x, y) { return Math.floor(x / CHUNK_TILES) + ',' + Math.floor(y / CHUNK_TILES); }
  getChunk(cx, cy) {
    const key = cx + ',' + cy;
    const scale = this.chunkScale();
    let c = this.mapChunks.get(key);
    if (c && Math.abs((c._chunkScale || 1) - scale) > 0.001) { this.dropChunk(key); c = null; }
    if (c) { this.mapChunks.delete(key); this.mapChunks.set(key, c); return c; }
    const cw = Math.max(1, Math.round(CHUNK_PX * scale)), ch = Math.max(1, Math.round(CHUNK_PX * scale));
    c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    c._chunkScale = scale;
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    const x0 = cx * CHUNK_TILES, y0 = cy * CHUNK_TILES;
    ctx.translate(-x0 * MAP_PX, -y0 * MAP_PX);
    for (let y = y0; y < Math.min(H, y0 + CHUNK_TILES); y++) {
      for (let x = x0; x < Math.min(W, x0 + CHUNK_TILES); x++) this.drawMapTile(ctx, x, y);
    }
    this.mapChunks.set(key, c);
    this._chunkBuildCount++;
    while (this.mapChunks.size > this.maxChunks()) {
      const oldest = this.mapChunks.keys().next().value;
      this.dropChunk(oldest);
    }
    return c;
  }
  updateMapTile(x, y) {
    if (!this.mapBuilt || !this.game.state?.map) return;
    this.dropChunk(this.chunkKey(x, y));
  }
  // 黑雾机制已取消：不再生成/绘制探索迷雾遮罩
  buildFog() {
    if (this.fogCanvas) { try { this.fogCanvas.width = 0; this.fogCanvas.height = 0; } catch (e) { /* ignore */ } }
    this.fogCanvas = null; this.fogCtx = null; this.fogImg = null; this.fogReady = false;
  }
  revealFogTiles(tiles) {}
  drawMapTile(ctx, x, y) {
    const st = this.game.state, i = y * W + x, t = st.map.terrain[i], ore = st.map.ore[i], amt = st.map.oreAmt[i];
    const px = x * MAP_PX, py = y * MAP_PX, S = MAP_PX;
    const h = (k) => hashTile(x, y, k);
    const cAt = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= H) ? -1 : st.map.terrain[yy * W + xx];
    const baseFill = (col) => { ctx.fillStyle = col; ctx.fillRect(px, py, S, S); };
    const blob = (cx, cy, rx, ry, col, rot = 0) => {
      ctx.save(); ctx.translate(px + cx * S, py + cy * S); ctx.rotate(rot);
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, rx * S, ry * S, 0, 0, 6.283); ctx.fill(); ctx.restore();
    };
    const strand = (x1, y1, x2, y2, cx, cy, col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px + x1 * S, py + y1 * S); ctx.quadraticCurveTo(px + cx * S, py + cy * S, px + x2 * S, py + y2 * S); ctx.stroke();
    };
    ctx.save();

    if (t === 0) {
      // 平滑草地：统一底色保证无缝，再叠加柔边草丛色块和细叶
      baseFill('#425e3d');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.40, 0.20 + h(13) * 0.14, 0.15 + h(14) * 0.10, h(15) < 0.5 ? 'rgba(88,124,70,.20)' : 'rgba(49,76,45,.22)', h(16) * 3.14);
      blob(0.32 + h(17) * 0.36, 0.34 + h(18) * 0.34, 0.18 + h(19) * 0.12, 0.13 + h(20) * 0.09, 'rgba(108,144,86,.13)', h(21) * 3.14);
      for (let k = 0; k < 2; k++) {
        const gx = 0.24 + h(21 + k) * 0.52, gy = 0.28 + h(41 + k) * 0.44;
        strand(gx, gy + 0.12, gx + (h(51 + k) - 0.5) * 0.10, gy - 0.08, gx + (h(61 + k) - 0.5) * 0.16, gy, 'rgba(125,164,96,.40)', 0.95);
      }
    } else if (t === 1) {
      // 平滑水面：统一深蓝底色 + 柔和水波 + 岸边浅色水线
      baseFill('#1c426b');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.40, 0.22 + h(13) * 0.14, 0.15 + h(14) * 0.10, 'rgba(63,120,168,.16)', 0.35 + h(15) * 0.4);
      strand(0.16 + h(21) * 0.16, 0.34 + h(22) * 0.32, 0.66 + h(23) * 0.16, 0.38 + h(24) * 0.28, 0.45, 0.24 + h(25) * 0.38, 'rgba(126,184,218,.20)', 1.15);
      const foam = 'rgba(154,208,232,.82)';
      if (cAt(x, y - 1) >= 0 && cAt(x, y - 1) !== 1) strand(0.02, 0.055, 0.98, 0.045, 0.5, 0.095, foam, 2.4);
      if (cAt(x, y + 1) >= 0 && cAt(x, y + 1) !== 1) strand(0.02, 0.945, 0.98, 0.955, 0.5, 0.905, foam, 2.4);
      if (cAt(x - 1, y) >= 0 && cAt(x - 1, y) !== 1) strand(0.055, 0.02, 0.045, 0.98, 0.095, 0.5, foam, 2.4);
      if (cAt(x + 1, y) >= 0 && cAt(x + 1, y) !== 1) strand(0.945, 0.02, 0.955, 0.98, 0.905, 0.5, foam, 2.4);
    } else if (t === 2) {
      // 平滑沙滩：统一暖沙底色 + 柔和沙丘纹理 + 小卵石
      baseFill('#877b5d');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.38, 0.22 + h(13) * 0.14, 0.14 + h(14) * 0.10, 'rgba(178,163,124,.20)', 0.1 + h(15) * 0.3);
      blob(0.32 + h(16) * 0.36, 0.36 + h(17) * 0.32, 0.18 + h(18) * 0.12, 0.12 + h(19) * 0.08, 'rgba(98,90,68,.17)', h(20) * 0.6 - 0.3);
      strand(0.14 + h(21) * 0.12, 0.34 + h(22) * 0.16, 0.76 + h(23) * 0.12, 0.30 + h(24) * 0.2, 0.5, 0.44 + h(25) * 0.12, 'rgba(170,157,121,.22)', 1.15);
      for (let k = 0; k < 2; k++) {
        const rx = 0.26 + h(61 + k) * 0.48, ry = 0.28 + h(71 + k) * 0.44, rr = 0.04 + h(81 + k) * 0.022;
        ctx.fillStyle = 'rgba(79,70,52,.42)'; ctx.beginPath(); ctx.ellipse(px + rx * S, py + ry * S + 0.8, rr * S, rr * S * 0.72, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(160,146,112,.68)'; ctx.beginPath(); ctx.ellipse(px + rx * S, py + ry * S, rr * S * 0.75, rr * S * 0.52, 0, 0, 6.283); ctx.fill();
      }
    } else if (t === 3) {
      // 平滑泥地：统一土色底色 + 柔边土斑 + 细裂纹
      baseFill('#4b4538');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.36, 0.22 + h(13) * 0.13, 0.15 + h(14) * 0.09, 'rgba(93,84,66,.24)', h(15) * 3.14);
      blob(0.32 + h(16) * 0.36, 0.36 + h(17) * 0.32, 0.18 + h(18) * 0.11, 0.12 + h(19) * 0.08, 'rgba(48,43,35,.28)', h(20) * 3.14);
      strand(0.20 + h(21) * 0.14, 0.26 + h(22) * 0.10, 0.52 + h(23) * 0.16, 0.44 + h(24) * 0.10, 0.36, 0.42, 'rgba(37,32,26,.45)', 1.0);
      strand(0.52 + h(23) * 0.16, 0.44 + h(24) * 0.10, 0.76 + h(25) * 0.08, 0.66 + h(26) * 0.14, 0.70, 0.5, 'rgba(37,32,26,.36)', 0.9);
    } else if (t === 4) {
      // 平滑悬崖：统一暖灰褐山石底色 + 柔和岩层纹理 + 细裂纹与边缘明暗
      baseFill('#6f6555');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.34, 0.22 + h(13) * 0.13, 0.14 + h(14) * 0.09, 'rgba(148,135,114,.16)', h(15) * 0.5 - 0.25);
      blob(0.32 + h(16) * 0.36, 0.36 + h(17) * 0.30, 0.18 + h(18) * 0.12, 0.12 + h(19) * 0.08, 'rgba(74,66,54,.18)', h(20) * 0.5 - 0.25);
      for (let k = 0; k < 3; k++) {
        const yy = 0.22 + k * 0.27 + h(91 + k) * 0.08;
        strand(0.08, yy, 0.92, yy + (h(101 + k) - 0.5) * 0.08, 0.5, yy + (h(111 + k) - 0.5) * 0.10, k % 2 ? 'rgba(150,137,116,.30)' : 'rgba(72,64,53,.28)', 1.5);
      }
      ctx.strokeStyle = 'rgba(48,42,34,.52)'; ctx.lineWidth = 1.0; ctx.lineCap = 'round';
      const cx1 = 0.24 + h(121) * 0.22, cy1 = 0.3 + h(122) * 0.2;
      ctx.beginPath(); ctx.moveTo(px + cx1 * S, py + cy1 * S); ctx.lineTo(px + (cx1 + 0.09) * S, py + (cy1 + 0.14) * S); ctx.lineTo(px + (cx1 + 0.04) * S, py + (cy1 + 0.3) * S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + (cx1 + 0.09) * S, py + (cy1 + 0.14) * S); ctx.lineTo(px + (cx1 + 0.2) * S, py + (cy1 + 0.17) * S); ctx.stroke();
      const upC = cAt(x, y - 1) === 4, downC = cAt(x, y + 1) === 4, leftC = cAt(x - 1, y) === 4, rightC = cAt(x + 1, y) === 4;
      if (!upC) {
        const gg = ctx.createLinearGradient(px, py, px, py + S * 0.24);
        gg.addColorStop(0, 'rgba(156,143,122,.85)'); gg.addColorStop(0.45, 'rgba(140,127,108,.38)'); gg.addColorStop(1, 'rgba(113,103,86,0)');
        ctx.fillStyle = gg; ctx.fillRect(px, py, S, S * 0.24);
        for (let k = 0; k < 3; k++) {
          const gx = 0.12 + h(141 + k) * 0.72;
          ctx.fillStyle = k % 2 ? 'rgba(86,126,68,.72)' : 'rgba(104,143,82,.66)';
          ctx.beginPath(); ctx.ellipse(px + gx * S, py + 0.95, S * 0.075, S * 0.04, 0, 0, 6.283); ctx.fill();
        }
      }
      if (!downC) {
        const gs = ctx.createLinearGradient(px, py + S * 0.72, px, py + S);
        gs.addColorStop(0, 'rgba(66,58,47,0)'); gs.addColorStop(0.55, 'rgba(62,55,45,.62)'); gs.addColorStop(1, 'rgba(42,37,31,.9)');
        ctx.fillStyle = gs; ctx.fillRect(px, py + S * 0.72, S, S * 0.28);
      }
      if (!leftC) { const gl = ctx.createLinearGradient(px, py, px + S * 0.16, py); gl.addColorStop(0, 'rgba(52,46,38,.62)'); gl.addColorStop(1, 'rgba(52,46,38,0)'); ctx.fillStyle = gl; ctx.fillRect(px, py, S * 0.16, S); }
      if (!rightC) { const gr = ctx.createLinearGradient(px + S * 0.84, py, px + S, py); gr.addColorStop(0, 'rgba(140,128,108,0)'); gr.addColorStop(1, 'rgba(150,137,116,.42)'); ctx.fillStyle = gr; ctx.fillRect(px + S * 0.84, py, S * 0.16, S); }
      const nbL = cAt(x - 1, y), nbR = cAt(x + 1, y);
      const nbCol = ['#425e3d', '#1c426b', '#877b5d', '#4b4538', '#6f6555', '#9c5b45', '#c39a56', '#716f43', '#2f4b34', '#5d6266'];
      if (!leftC && nbL >= 0) { ctx.globalAlpha = 0.4; ctx.fillStyle = nbCol[nbL] || '#4f6a45'; ctx.beginPath(); ctx.ellipse(px, py + S * 0.5, S * 0.11, S * 0.48, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
      if (!rightC && nbR >= 0) { ctx.globalAlpha = 0.35; ctx.fillStyle = nbCol[nbR] || '#4f6a45'; ctx.beginPath(); ctx.ellipse(px + S, py + S * 0.5, S * 0.11, S * 0.48, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
    } else if (t === 5) {
      // 红沙漠：原版 Nauvis 红沙漠（Red Desert）底色 + 砂岩明暗 + 风蚀波纹
      baseFill('#9c5b45');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.36, 0.24 + h(13) * 0.14, 0.15 + h(14) * 0.10, 'rgba(188,117,86,.36)', h(15) * 2.4);
      blob(0.32 + h(16) * 0.36, 0.36 + h(17) * 0.32, 0.19 + h(18) * 0.12, 0.12 + h(19) * 0.08, 'rgba(112,62,49,.26)', h(20) * 2.4);
      for (let k = 0; k < 3; k++) {
        const yy = 0.24 + k * 0.22 + h(91 + k) * 0.07;
        strand(0.10 + h(101 + k) * 0.14, yy, 0.76 + h(111 + k) * 0.14, yy + (h(121 + k) - 0.5) * 0.09, 0.5, yy - 0.12, k % 2 ? 'rgba(213,142,106,.40)' : 'rgba(105,57,45,.30)', 1.35);
      }
      for (let k = 0; k < 2; k++) {
        const rx = 0.30 + h(131 + k) * 0.4, ry = 0.34 + h(141 + k) * 0.36;
        ctx.fillStyle = 'rgba(80,44,37,.38)'; ctx.beginPath(); ctx.ellipse(px + rx * S, py + ry * S, 2.2, 1.5, 0.3, 0, 6.283); ctx.fill();
      }
    } else if (t === 6) {
      // 干旱沙漠：暖金沙地底色 + 沙丘明暗 + 风蚀波纹
      baseFill('#c39a56');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.36, 0.24 + h(13) * 0.14, 0.15 + h(14) * 0.10, 'rgba(231,203,134,.36)', h(15) * 2.4);
      blob(0.32 + h(16) * 0.36, 0.36 + h(17) * 0.32, 0.19 + h(18) * 0.12, 0.12 + h(19) * 0.08, 'rgba(154,113,60,.24)', h(20) * 2.4);
      for (let k = 0; k < 3; k++) {
        const yy = 0.24 + k * 0.22 + h(91 + k) * 0.07;
        strand(0.10 + h(101 + k) * 0.14, yy, 0.76 + h(111 + k) * 0.14, yy + (h(121 + k) - 0.5) * 0.09, 0.5, yy - 0.12, k % 2 ? 'rgba(238,213,151,.42)' : 'rgba(145,105,55,.30)', 1.35);
      }
      for (let k = 0; k < 2; k++) {
        const rx = 0.30 + h(131 + k) * 0.4, ry = 0.34 + h(141 + k) * 0.36;
        ctx.fillStyle = 'rgba(112,89,55,.38)'; ctx.beginPath(); ctx.ellipse(px + rx * S, py + ry * S, 2.2, 1.5, 0.3, 0, 6.283); ctx.fill();
      }
    } else if (t === 7) {
      // 干草地：原版沙漠与草地之间的过渡带——暗黄绿底色 + 枯草簇 + 零星裸土
      baseFill('#716f43');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.38, 0.23 + h(13) * 0.14, 0.15 + h(14) * 0.10, 'rgba(145,137,79,.36)', h(15) * 3.14);
      blob(0.32 + h(16) * 0.36, 0.36 + h(17) * 0.32, 0.17 + h(18) * 0.11, 0.11 + h(19) * 0.08, 'rgba(72,65,37,.34)', h(20) * 3.14);
      blob(0.34 + h(22) * 0.30, 0.36 + h(23) * 0.26, 0.14 + h(24) * 0.08, 0.10 + h(25) * 0.05, 'rgba(118,90,54,.30)', h(26) * 3.14);
      for (let k = 0; k < 3; k++) {
        const gx = 0.20 + h(61 + k) * 0.58, gy = 0.30 + h(71 + k) * 0.42;
        strand(gx, gy + 0.15, gx + (h(81 + k) - 0.5) * 0.07, gy - 0.09, gx + (h(91 + k) - 0.5) * 0.10, gy, 'rgba(186,172,102,.62)', 1.15);
        strand(gx + 0.04, gy + 0.14, gx + 0.01 + (h(101 + k) - 0.5) * 0.05, gy - 0.05, gx + 0.02, gy + 0.01, 'rgba(203,189,118,.46)', 1.0);
      }
    } else if (t === 8) {
      // 林地草地（湿润森林地表）：深绿绒苔底色 + 落叶斑块 + 蕨叶与树根
      baseFill('#2f4b34');
      blob(0.30 + h(11) * 0.40, 0.30 + h(12) * 0.38, 0.23 + h(13) * 0.14, 0.15 + h(14) * 0.10, 'rgba(73,112,66,.36)', h(15) * 3.14);
      blob(0.32 + h(16) * 0.36, 0.36 + h(17) * 0.32, 0.19 + h(18) * 0.12, 0.12 + h(19) * 0.08, 'rgba(23,43,33,.42)', h(20) * 3.14);
      strand(0.16 + h(21) * 0.12, 0.34 + h(22) * 0.14, 0.76 + h(23) * 0.12, 0.62 + h(24) * 0.14, 0.48, 0.34, 'rgba(74,55,35,.55)', 1.7);
      for (let k = 0; k < 3; k++) {
        const fx = 0.24 + h(61 + k) * 0.52, fy = 0.30 + h(71 + k) * 0.40;
        strand(fx, fy, fx + 0.12, fy - 0.13, fx + 0.05, fy - 0.09, 'rgba(113,163,88,.62)', 1.15);
        strand(fx - 0.02, fy + 0.02, fx - 0.12, fy - 0.09, fx - 0.04, fy - 0.08, 'rgba(96,146,76,.52)', 1.05);
      }
      for (let k = 0; k < 2; k++) {
        const lx = 0.28 + h(131 + k) * 0.44, ly = 0.36 + h(141 + k) * 0.34;
        ctx.fillStyle = k ? 'rgba(176,132,63,.48)' : 'rgba(135,94,48,.44)';
        ctx.beginPath(); ctx.ellipse(px + lx * S, py + ly * S, 2.2, 1.2, h(151 + k) * 3, 0, 6.283); ctx.fill();
      }
    } else if (t === 9) {
      // 岩石高地：冷灰岩面 + 棱角岩块明暗 + 裂隙矿脉
      baseFill('#5d6468');
      ctx.fillStyle = 'rgba(157,166,170,.30)'; ctx.beginPath(); ctx.moveTo(px + 0.16 * S, py + 0.46 * S); ctx.lineTo(px + 0.42 * S, py + 0.14 * S); ctx.lineTo(px + 0.66 * S, py + 0.38 * S); ctx.lineTo(px + 0.38 * S, py + 0.58 * S); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(39,45,49,.34)'; ctx.beginPath(); ctx.moveTo(px + 0.42 * S, py + 0.58 * S); ctx.lineTo(px + 0.66 * S, py + 0.38 * S); ctx.lineTo(px + 0.84 * S, py + 0.72 * S); ctx.lineTo(px + 0.52 * S, py + 0.88 * S); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(190,198,200,.22)'; ctx.beginPath(); ctx.moveTo(px + 0.42 * S, py + 0.14 * S); ctx.lineTo(px + 0.78 * S, py + 0.18 * S); ctx.lineTo(px + 0.66 * S, py + 0.38 * S); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(31,36,40,.62)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(px + 0.42 * S, py + 0.14 * S); ctx.lineTo(px + 0.38 * S, py + 0.58 * S); ctx.lineTo(px + 0.52 * S, py + 0.88 * S); ctx.stroke();
      strand(0.14 + h(21) * 0.12, 0.26 + h(22) * 0.1, 0.72 + h(23) * 0.14, 0.54 + h(24) * 0.16, 0.44, 0.32, 'rgba(193,201,203,.30)', 1.1);
    }

    if (!ore || amt <= 0) { ctx.restore(); return; }
    if (ore === 7) {
      // 平滑树木：圆形分层树冠 + 柔和阴影与树干
      const bx = px + (0.2 + h(3) * 0.22) * S, by = py + (0.18 + h(4) * 0.16) * S;
      ctx.fillStyle = 'rgba(26,36,24,.30)'; ctx.beginPath(); ctx.ellipse(bx + 0.56 * S, by + 0.67 * S, 0.28 * S, 0.14 * S, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#4a3523'; roundRect(ctx, bx + 0.20 * S, by + 0.48 * S, 0.12 * S, 0.24 * S, 2); ctx.fill();
      const gd = ctx.createLinearGradient(bx, by, bx + 0.5 * S, by + 0.55 * S); gd.addColorStop(0, '#5d9650'); gd.addColorStop(0.55, '#356b3d'); gd.addColorStop(1, '#1c3b27');
      const crown = [[0.26, 0.26, 0.27], [0.16, 0.36, 0.21], [0.40, 0.35, 0.22], [0.28, 0.46, 0.21]];
      for (const [dx, dy, rr] of crown) { ctx.fillStyle = gd; ctx.beginPath(); ctx.arc(bx + dx * S, by + dy * S, rr * S, 0, 6.283); ctx.fill(); }
      ctx.fillStyle = 'rgba(116,169,90,.55)'; ctx.beginPath(); ctx.ellipse(bx + 0.22 * S, by + 0.20 * S, 0.11 * S, 0.075 * S, -0.4, 0, 6.283); ctx.fill();
      return ctx.restore();
    }
    if (ore === 8) {
      // 平滑鱼群：椭圆鱼身和尾鳍
      for (let k = 0; k < 2; k++) {
        const fx = px + (0.25 + h(k + 351) * 0.35) * S, fy = py + (0.28 + h(k + 381) * 0.42) * S, fl = 0.14 + h(k + 391) * 0.05;
        ctx.save(); ctx.translate(fx, fy); ctx.rotate((h(k + 411) - 0.5) * 1.2);
        ctx.fillStyle = 'rgba(8,28,48,.72)'; ctx.beginPath(); ctx.ellipse(0, 0, fl * S, fl * S * 0.42, 0, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-fl * S * 0.85, 0); ctx.lineTo(-fl * S * 1.45, -fl * S * 0.45); ctx.lineTo(-fl * S * 1.45, fl * S * 0.45); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(94,164,204,.75)'; ctx.beginPath(); ctx.ellipse(fl * S * 0.12, -fl * S * 0.08, fl * S * 0.55, fl * S * 0.16, 0, 0, 6.283); ctx.fill();
        ctx.restore();
      }
      return ctx.restore();
    }
    const c = ORE_COLORS[ore] || '#999999';
    const dense = Math.min(1, amt / 12000);
    const count = ore === 6 ? 3 : Math.round(3 + dense * 3);
    for (let k = 0; k < count; k++) {
      const cx = px + (0.16 + h(k + 31) * 0.68) * S, cy = py + (0.16 + h(k + 61) * 0.68) * S;
      if (ore === 6) {
        const rr = (0.09 + h(k + 71) * 0.035) * S;
        ctx.fillStyle = 'rgba(10,10,12,.6)'; ctx.beginPath(); ctx.ellipse(cx + 1, cy + 1.6, rr * 1.05, rr * 0.8, -0.2, 0, 6.283); ctx.fill();
        const g = ctx.createRadialGradient(cx - rr * 0.3, cy - rr * 0.35, rr * 0.1, cx, cy, rr * 1.15);
        g.addColorStop(0, '#8f82d6'); g.addColorStop(0.4, '#3b365f'); g.addColorStop(1, '#121116');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rr, rr * 0.78, -0.25, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(186,172,240,.78)'; ctx.beginPath(); ctx.ellipse(cx - rr * 0.28, cy - rr * 0.3, rr * 0.26, rr * 0.16, -0.5, 0, 6.283); ctx.fill();
      } else {
        const rr = (0.075 + h(k + 71) * 0.035) * S;
        ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(cx + 0.8, cy + 1.2, rr * 1.05, rr * 0.8, 0.2, 0, 6.283); ctx.fill();
        const g = ctx.createRadialGradient(cx - rr * 0.32, cy - rr * 0.36, rr * 0.08, cx, cy, rr * 1.15);
        g.addColorStop(0, shade(c, 1.35)); g.addColorStop(0.45, c); g.addColorStop(1, shade(c, 0.5));
        ctx.fillStyle = g; ctx.beginPath();
        ctx.moveTo(cx, cy - rr); ctx.lineTo(cx + rr * 0.85, cy - rr * 0.15); ctx.lineTo(cx + rr * 0.5, cy + rr * 0.85); ctx.lineTo(cx - rr * 0.55, cy + rr * 0.75); ctx.lineTo(cx - rr * 0.9, cy - rr * 0.1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(cx - rr * 0.25, cy - rr * 0.3, rr * 0.24, rr * 0.14, -0.5, 0, 6.283); ctx.fill();
      }
    }
    ctx.restore();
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
    const g = this.game, st = g.state;
    if (!st) return;
    const lq = this.lowQuality = (g.lowQuality === true || (typeof localStorage !== 'undefined' && localStorage.getItem('sf_quality') === 'low'));
    if (!this.mapBuilt) this.buildMap();
    const dpr = this.dpr, Wpx = window.innerWidth, Hpx = window.innerHeight;
    // 恢复高清晰平滑渲染：直接按设备像素比画到主画布，不再降采样成粗像素块
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = '#0a0f15'; ctx.fillRect(0, 0, Wpx, Hpx);

    ctx.save();
    ctx.translate(Wpx / 2, Hpx / 2);
    ctx.scale(TILE * g.zoom, TILE * g.zoom);
    ctx.translate(-g.camera.x, -g.camera.y);

    // 地图（只绘制可见范围内的分块）
    const halfW0 = Wpx / 2 / (TILE * g.zoom), halfH0 = Hpx / 2 / (TILE * g.zoom);
    const cx0 = Math.max(0, Math.floor((g.camera.x - halfW0) / CHUNK_TILES));
    const cx1 = Math.min(Math.ceil(W / CHUNK_TILES) - 1, Math.floor((g.camera.x + halfW0) / CHUNK_TILES));
    const cy0 = Math.max(0, Math.floor((g.camera.y - halfH0) / CHUNK_TILES));
    const cy1 = Math.min(Math.ceil(H / CHUNK_TILES) - 1, Math.floor((g.camera.y + halfH0) / CHUNK_TILES));
    this._frameChunkNeed = Math.max(0, (cx1 - cx0 + 1) * (cy1 - cy0 + 1));
    this._frameStaticNeed = this._frameChunkNeed;
    this._updateZoomLod(g.zoom);
    if (this.mapBuilt) {
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const chunk = this.getChunk(cx, cy);
        const tx = cx * CHUNK_TILES, ty = cy * CHUNK_TILES;
        const tw = Math.min(CHUNK_TILES, W - tx), th = Math.min(CHUNK_TILES, H - ty);
        const cs = chunk._chunkScale || 1;
        ctx.drawImage(chunk, 0, 0, tw * MAP_PX * cs, th * MAP_PX * cs, tx, ty, tw, th);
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
    const entObj = st.entities || {};
    const ver = Number(g._entitiesVersion) || 0;
    if (this._entsRef !== entObj || this._entsVersion !== ver) {
      this._entsRef = entObj; this._entsVersion = ver;
      this._entsList = Object.values(entObj);
      this._syncStaticChunks(this._entsList);
    }
    const ents = this._entsList;
    const snapAt = Number(g.lastSnapshotTime) || 0;
    const snapAge = snapAt > 0 ? Math.max(0, Math.min(0.42, now - snapAt / 1000)) : 0;
    const ctxObj = { g, st, now, dt, snapAge, visible, lowRes: true, lowQuality: lq };
    // 酸液弹落点预警：画在地面层，让玩家能看清落点并提前走开
    for (const s of st.acidShots || []) if (visible(s.tx, s.ty, 1)) this.drawAcidWarning(ctx, s, ctxObj);

    // 铁轨（先画）
    for (const e of ents) if (e.type === 'rail' && !e.ghost && visible(e.x, e.y, 2)) this.drawRail(ctx, e, ctxObj);
    // 电线杆之间的电线
    this.drawPowerWires(ctx, ents, ctxObj);
    // 电路信号线
    if (st.circuits?.length) this.drawCircuitWires(ctx, ents, ctxObj);

    // 静态建筑分块贴图：墙、电线杆、箱子、废墟、车站、地砖等外观不变的建筑一次性烘焙，每帧只贴可见区块
    if (this._staticChunkLists.size) {
      const scx0 = Math.max(0, Math.floor((g.camera.x - halfW) / CHUNK_TILES));
      const scx1 = Math.min(Math.ceil(W / CHUNK_TILES) - 1, Math.floor((g.camera.x + halfW) / CHUNK_TILES));
      const scy0 = Math.max(0, Math.floor((g.camera.y - halfH) / CHUNK_TILES));
      const scy1 = Math.min(Math.ceil(H / CHUNK_TILES) - 1, Math.floor((g.camera.y + halfH) / CHUNK_TILES));
      const spx = CHUNK_TILES * STATIC_CHUNK_PX;
      for (let cy = scy0; cy <= scy1; cy++) for (let cx = scx0; cx <= scx1; cx++) {
        const sc = this.getStaticChunk(cx, cy);
        if (!sc) continue;
        const tx = cx * CHUNK_TILES, ty = cy * CHUNK_TILES;
        const tw = Math.min(CHUNK_TILES, W - tx), th = Math.min(CHUNK_TILES, H - ty);
        const scs = sc._chunkScale || 1;
        ctx.drawImage(sc, 0, 0, tw * STATIC_CHUNK_PX * scs, th * STATIC_CHUNK_PX * scs, tx, ty, tw, th);
      }
    }

    // 普通实体（按类型绘制，先传送带等地面层，再高物体）
    const groundTypes = GROUND_DRAW_TYPES;
    for (const e of ents) {
      if (e.ghost) continue;
      if (this._isStaticChunkEntity(e)) continue;
      if (groundTypes.has(BUILDINGS[e.type]?.draw) || groundTypes.has(e.type)) continue;
      { const f = fpo(e); if (!visible(e.x + f.w / 2, e.y + f.h / 2, 2.5 + Math.max(f.w, f.h) / 2)) continue; }
      this.drawEntity(ctx, e, ctxObj);
    }
    for (const e of ents) {
      if (e.ghost) continue;
      if (this._isStaticChunkEntity(e)) continue;
      if (!(groundTypes.has(BUILDINGS[e.type]?.draw) || groundTypes.has(e.type))) continue;
      if (e.type === 'rail' || e.type === 'train' || e.type === 'belt') continue;
      { const f = fpo(e); if (!visible(e.x + f.w / 2, e.y + f.h / 2, 2.5 + Math.max(f.w, f.h) / 2)) continue; }
      this.drawEntity(ctx, e, ctxObj);
    }
    // 传送带走屏幕像素级批量绘制：1:1 贴图底座 + 按颜色合并路径的物品，显著降低满带时的栅格化开销
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawBeltsFast(ctx, ents, minX, maxX, minY, maxY, Wpx, Hpx, dpr, now, lq, ctxObj);
    ctx.restore();
    // 列车
    for (const e of ents) if (e.type === 'train' && !e.ghost && visible(e.locoX ?? e.x, e.locoY ?? e.y, 8)) this.drawTrain(ctx, e, ctxObj);
    // 蓝图幽灵
    for (const e of ents) if (e.ghost) { const f = fpo(e); const ec = eco(e); if (visible(ec.x, ec.y, 1.5 + Math.max(f.w, f.h) / 2)) this.drawGhost(ctx, e.type, ec.x, ec.y, e.dir, ctxObj, 0.55, { beltTurn: e.beltTurn, splitterOutputs: e.splitterOutputs }); }

    // 丢在地上的物品：新落地/堆叠数量变化时做短促的弹出过渡，避免直接跳出来
    if (!this._groundFxSeeded) {
      for (const gi of st.groundItems || []) if (gi) this._groundFx.set(gi.id, { spawnAt: -1e9, count: Math.max(1, Number(gi.count) || 1), countAt: -1e9 });
      this._groundFxSeeded = true;
    }
    for (const gi of st.groundItems || []) {
      if (!gi) continue;
      const inView = visible(gi.x, gi.y, 1.2);
      const count = Math.max(1, Number(gi.count) || 1);
      let fx = this._groundFx.get(gi.id);
      if (!fx) {
        fx = { spawnAt: inView ? now : -1e9, count, countAt: inView ? now : -1e9 };
        this._groundFx.set(gi.id, fx);
      } else if (fx.count !== count) {
        fx.count = count; fx.countAt = inView ? now : -1e9;
      }
      if (inView) this.drawGroundItem(ctx, gi, ctxObj, fx);
    }
    if (++this._groundFxFrame % 180 === 0) {
      const live = this._groundFxLive || (this._groundFxLive = new Set());
      live.clear();
      for (const gi of st.groundItems || []) if (gi) live.add(gi.id);
      for (const id of this._groundFx.keys()) if (!live.has(id)) this._groundFx.delete(id);
    }

    // 酸液滩（地面持续伤害区域）
    for (const p of st.acidPuddles || []) if (p && visible(p.x, p.y, 2.5)) this.drawAcidPuddle(ctx, p, ctxObj);

    // 机器人
    for (const b of st.bots || []) if (visible(b.px, b.py, 1)) this.drawBot(ctx, b, ctxObj);
    // 虫巢、敌人、沙虫
    for (const n of st.nests || []) if (visible(n.x, n.y, 3)) this.drawNest(ctx, n, ctxObj);
    for (const w of st.worms || []) {
      if (!visible(w.x, w.y, 2.5)) continue;
      this.drawWorm(ctx, w, ctxObj);
    }
    for (const en of st.enemies || []) {
      if (!visible(en.x, en.y, 2)) continue;
      if (en.kind === 'spitter') this.drawSpitter(ctx, en, ctxObj); else this.drawBiter(ctx, en, ctxObj);
    }
    // 玩家
    for (const pid of this.remoteRender.keys()) { if (!st.players || !st.players[pid] || st.players[pid].online === false || st.players[pid].dead) this.remoteRender.delete(pid); }
    for (const pid in st.players) {
      const p = st.players[pid];
      if (p.online === false || p.dead) continue;
      if (pid === g.playerId) {
        if (!visible(p.x, p.y, 2)) continue;
        this.drawPlayer(ctx, p, true, ctxObj);
      } else {
        const sm = this.smoothRemote(pid, p, dt, now);
        if (!visible(sm.x, sm.y, 2)) continue;
        // 复用玩家绘制临时对象，避免每个远端玩家每帧复制一份 {...p}
        const rp = this._playerDrawTmp || (this._playerDrawTmp = {});
        for (const k in rp) if (!(k in p)) delete rp[k];
        for (const k in p) rp[k] = p[k];
        rp.x = sm.x; rp.y = sm.y; rp.face = sm.face;
        this.drawPlayer(ctx, rp, false, ctxObj);
      }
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

    ctx.restore();

    // 昼夜遮罩、灯光与暗角直接画在当前主画布上
    this.drawNight(ctxObj, Wpx, Hpx, dpr, ctx);
    // 玩家名字与血条用清晰文字叠在场景上，保证可读
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawPlayerLabels(ctx, ctxObj, Wpx, Hpx);
    this.drawStatusIcons(ctxObj, Wpx, Hpx);
  }

  // 无燃料 / 无电提示：仿 Factorio 红色三角内黑色油泵 / 闪电符号，按时间闪烁
  drawStatusIcons(o, Wpx, Hpx) {
    const g = o.g, st = o.st;
    if (!st || !st.entities) return;
    const phase = (o.now * 1.3) % 1;
    if (phase > 0.68) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(Wpx / 2, Hpx / 2); ctx.scale(TILE * g.zoom, TILE * g.zoom); ctx.translate(-g.camera.x, -g.camera.y);
    const viewR = Math.hypot(Wpx / 2, Hpx / 2) / (TILE * g.zoom) + 3;
    for (const id in st.entities) {
      const e = st.entities[id];
      if (!e || e.dead || e.ghost) continue;
      const def = BUILDINGS[e.type];
      if (!def) continue;
      const burner = !!(def.burner || def.inserter?.fuel);
      const noFuel = burner && !((e.fuel || 0) > 0);
      const noPower = !burner && !!def.electric && ((e.sat ?? 1) <= 0.02);
      if (!noFuel && !noPower) continue;
      const f = footprintOf(e);
      // 警告图标放在方块正中心（不再悬在方块上方），确保不会被误认为别的建筑
      const cx = e.x + f.w / 2, cy = e.y + f.h / 2;
      if (Math.hypot(cx - g.camera.x, cy - g.camera.y) > viewR) continue;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(0.92, 0.92);
      // 柔和黑色底衬，保证在亮色地形和火光上都清晰
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath(); ctx.moveTo(0, -0.46); ctx.lineTo(0.54, 0.46); ctx.lineTo(-0.54, 0.46); ctx.closePath(); ctx.fill();
      // 红色三角
      ctx.beginPath(); ctx.moveTo(0, -0.5); ctx.lineTo(0.52, 0.42); ctx.lineTo(-0.52, 0.42); ctx.closePath();
      ctx.fillStyle = '#e23b26'; ctx.fill();
      ctx.lineWidth = 0.075; ctx.lineJoin = 'round'; ctx.strokeStyle = '#5e1209'; ctx.stroke();
      ctx.lineWidth = 0.03; ctx.strokeStyle = 'rgba(255,150,120,.55)';
      ctx.beginPath(); ctx.moveTo(-0.38, 0.36); ctx.lineTo(0, -0.36); ctx.stroke();
      ctx.fillStyle = '#1c1512'; ctx.strokeStyle = '#1c1512';
      if (noFuel) {
        // 油泵：机身 + 右侧出油嘴 + 底座 + 观察窗
        ctx.fillRect(-0.19, -0.11, 0.28, 0.27);
        ctx.fillRect(0.07, -0.03, 0.17, 0.09);
        ctx.fillRect(0.16, -0.13, 0.085, 0.22);
        ctx.fillRect(-0.25, 0.19, 0.42, 0.075);
        ctx.fillRect(-0.07, -0.16, 0.1, 0.05);
        ctx.fillStyle = '#e23b26'; ctx.fillRect(-0.13, -0.055, 0.12, 0.075);
        ctx.fillStyle = '#1c1512'; ctx.fillRect(-0.035, -0.055, 0.025, 0.075);
      } else {
        // 闪电
        ctx.beginPath();
        ctx.moveTo(0.06, -0.2); ctx.lineTo(-0.15, 0.045); ctx.lineTo(-0.02, 0.045);
        ctx.lineTo(-0.08, 0.24); ctx.lineTo(0.15, -0.03); ctx.lineTo(0.02, -0.03); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  drawPlayerLabels(ctx, o, Wpx, Hpx) {
    const g = o.g, st = o.st;
    ctx.save();
    ctx.translate(Wpx / 2, Hpx / 2); ctx.scale(TILE * g.zoom, TILE * g.zoom); ctx.translate(-g.camera.x, -g.camera.y);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    for (const pid in st.players) {
      const p = st.players[pid];
      if (p.online === false || p.dead) continue;
      const pos = pid === g.playerId ? (g.localPos || p) : (this.remoteRender.get(pid) || p);
      if (!o.visible(pos.x, pos.y, 2)) continue;
      ctx.font = 'bold 0.32px "Microsoft YaHei", sans-serif';
      ctx.lineJoin = 'round'; ctx.lineWidth = 0.1; ctx.strokeStyle = 'rgba(8,12,18,.88)';
      ctx.strokeText(p.name, pos.x, pos.y - 0.56);
      ctx.fillStyle = pid === g.playerId ? '#aef0ff' : '#ffffff';
      ctx.fillText(p.name, pos.x, pos.y - 0.56);
      if (p.hp < p.maxHp) {
        ctx.fillStyle = '#161d24'; ctx.fillRect(pos.x - 0.3, pos.y - 0.48, 0.6, 0.065);
        ctx.fillStyle = p.hp / p.maxHp < 0.35 ? '#ff6b5a' : '#71dc88';
        ctx.fillRect(pos.x - 0.3, pos.y - 0.48, 0.6 * Math.max(0, p.hp / p.maxHp), 0.065);
      }
    }
    ctx.restore();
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
  drawPowerWires(ctx, ents, o) {
    const g = this.game, entObj = g.state?.entities || {};
    const ver = Number(g._entitiesVersion) || 0;
    if (this._wiresRef !== entObj || this._wiresVersion !== ver) {
      const poles = [];
      for (const e of ents) {
        if (!e.ghost && BUILDINGS[e.type]?.pole) poles.push(e);
      }
      const pairs = [];
      for (let i = 0; i < poles.length; i++) {
        const a = poles[i];
        const wa = BUILDINGS[a.type]?.pole?.wire || 0;
        if (!wa) continue;
        const ax = eco(a).x, ay = eco(a).y;
        for (let j = i + 1; j < poles.length; j++) {
          const b = poles[j];
          const wb = BUILDINGS[b.type]?.pole?.wire || 0;
          if (!wb) continue;
          const bx = eco(b).x, by = eco(b).y;
          const dx = ax - bx, dy = ay - by;
          const d = Math.hypot(dx, dy);
          if (d > Math.min(wa, wb) + 0.5) continue;
          pairs.push([ax, ay, bx, by, (ax + bx) / 2, (ay + by) / 2 + Math.min(0.45, d * 0.05)]);
        }
      }
      this._wirePairs = pairs;
      this._wiresRef = entObj;
      this._wiresVersion = ver;
    }
    const pairs = this._wirePairs;
    if (!pairs || pairs.length < 1) return;
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < pairs.length; i++) {
      const w = pairs[i];
      if (!o.visible(w[0], w[1], 9) && !o.visible(w[2], w[3], 9)) continue;
      ctx.strokeStyle = 'rgba(8,12,16,.8)'; ctx.lineWidth = 0.055;
      ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.quadraticCurveTo(w[4], w[5], w[2], w[3]); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,140,86,.7)'; ctx.lineWidth = 0.022;
      ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.quadraticCurveTo(w[4], w[5], w[2], w[3]); ctx.stroke();
    }
    ctx.restore();
  }
  drawCircuitWires(ctx, ents) {
    try {
      ctx.save(); ctx.lineCap = 'round';
      for (const c of this.game.state.circuits) {
        const a = this.game.state.entities[c.a], b = this.game.state.entities[c.b];
        if (!a || !b) continue;
        const ac = eco(a), bc = eco(b);
        const ax = ac.x, ay = ac.y, bx = bc.x, by = bc.y;
        const off = c.color === 'red' ? 0.1 : -0.1;
        ctx.strokeStyle = c.color === 'red' ? '#ff5c58' : '#57d77a';
        ctx.lineWidth = 0.04; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.moveTo(ax + off, ay - off); ctx.lineTo(bx + off, by - off); ctx.stroke();
      }
      ctx.restore();
    } catch (e) { /* ignore */ }
  }

  // ── 多格建筑原生绘制（每个建筑按实际占格重新画，不再把 1×1 图标整体拉伸）──
  _mtShadow(ctx, w, h, noShadow, inset = 0.1) {
    if (noShadow) return;
    ctx.fillStyle = 'rgba(0,0,0,.26)';
    roundRect(ctx, -w / 2 + inset, -h / 2 + inset + 0.08, w - inset * 2, h - inset * 2, Math.min(w, h) * 0.16);
    ctx.fill();
  }
  _mtLamp(ctx, e, x, y, r = 0.075, on) {
    const lit = on === undefined ? e.working : on;
    ctx.fillStyle = lit ? '#7ce38a' : '#655246';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(0.022, r * 0.28); ctx.stroke();
  }
  _mtBar(ctx, e, o, x, y, w, h, color, frac) {
    const p = Math.max(0, Math.min(1, frac));
    ctx.fillStyle = '#182129'; roundRect(ctx, x, y, w, h, h * 0.35); ctx.fill();
    if (p > 0.001) { ctx.fillStyle = color; roundRect(ctx, x, y, Math.max(h, w * p), h, h * 0.35); ctx.fill(); }
  }
  _mtFrame(ctx, w, h, col, pad = 0.12, radius = 0.22, inner = '#27333d') {
    roundRect(ctx, -w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2, radius);
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, shade(col, 1.28)); g.addColorStop(0.55, shade(col, 0.96)); g.addColorStop(1, shade(col, 0.58));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = shade(col, 0.38); ctx.lineWidth = 0.055; ctx.stroke();
    if (inner) {
      roundRect(ctx, -w / 2 + pad + 0.16, -h / 2 + pad + 0.16, w - pad * 2 - 0.32, h - pad * 2 - 0.32, Math.max(0.08, radius - 0.08));
      ctx.fillStyle = inner; ctx.globalAlpha = 0.36; ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  drawNativeMulti(ctx, e, o, def, fp, opts = {}) {
    const w = fp.w, h = fp.h, draw = def.draw;
    ctx.save();
    ctx.translate(e.x + w / 2, e.y + h / 2);
    if (VISUAL_ROTATE_DRAWS.has(draw)) {
      const rot = ((((Number(e.dir) || 0) % 4) + 4) % 4);
      if (rot) ctx.rotate(rot * Math.PI / 2);
    }
    this._mtShadow(ctx, w, h, opts.noShadow);
    switch (draw) {
      case 'boiler': this._mtBoiler(ctx, e, o, def, w, h); break;
      case 'engine': this._mtEngine(ctx, e, o, def, w, h); break;
      case 'furnace': this._mtFurnace(ctx, e, o, def, w, h); break;
      case 'assembler': this._mtAssembler(ctx, e, o, def, w, h); break;
      case 'drill': this._mtDrill(ctx, e, o, def, w, h); break;
      case 'pumpjack': this._mtPumpjack(ctx, e, o, def, w, h); break;
      case 'refinery': this._mtRefinery(ctx, e, o, def, w, h); break;
      case 'chemical': this._mtChemical(ctx, e, o, def, w, h); break;
      case 'lab': this._mtLab(ctx, e, o, def, w, h); break;
      case 'roboport': this._mtRoboport(ctx, e, o, def, w, h); break;
      case 'turret': this._mtTurret(ctx, e, o, def, w, h); break;
      case 'radar': this._mtRadar(ctx, e, o, def, w, h); break;
      case 'tank': this._mtTank(ctx, e, o, def, w, h); break;
      case 'solar': case 'solarBig': this._mtSolar(ctx, e, o, def, w, h); break;
      case 'wind': this._mtWind(ctx, e, o, def, w, h); break;
      case 'battery': this._mtBattery(ctx, e, o, def, w, h); break;
      case 'pole': this._mtPole(ctx, e, o, def, w, h); break;
      case 'silo': this._mtSilo(ctx, e, o, def, w, h); break;
      case 'station': this._mtStation(ctx, e, o, def, w, h); break;
      case 'reactor': this._mtReactor(ctx, e, o, def, w, h); break;
      case 'centrifuge': this._mtCentrifuge(ctx, e, o, def, w, h); break;
      case 'beacon': this._mtBeacon(ctx, e, o, def, w, h); break;
      case 'chest': this._mtWarehouse(ctx, e, o, def, w, h); break;
      default: ctx.restore(); return false;
    }
    ctx.restore();
    return true;
  }
  _mtBoiler(ctx, e, o, def, w, h) {
    const isEx = e.type === 'heat-exchanger';
    const col = isEx ? '#7f97a6' : (ITEMS[e.type]?.color || '#c88c48');
    if (isEx) {
      // 3×2 横向换热器：外壳、两端管箱、中间管束、顶部散热片
      roundRect(ctx, -1.36, -0.74, 2.72, 1.48, 0.18); const g = ctx.createLinearGradient(0, -0.74, 0, 0.74); g.addColorStop(0, shade(col, 1.28)); g.addColorStop(0.55, shade(col, 0.95)); g.addColorStop(1, shade(col, 0.56)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.38); ctx.lineWidth = 0.055; ctx.stroke();
      // 顶部散热鳍片
      for (let k = 0; k < 9; k++) { const x = -0.98 + k * 0.245; roundRect(ctx, x, -0.92, 0.14, 0.26, 0.04); ctx.fillStyle = k % 2 ? '#aeb9c0' : '#8c9aa4'; ctx.fill(); ctx.strokeStyle = '#52606b'; ctx.lineWidth = 0.025; ctx.stroke(); }
      // 管口
      for (const x of [-1.28, 1.28]) {
        roundRect(ctx, x - 0.1, -0.42, 0.2, 0.84, 0.06); ctx.fillStyle = '#394751'; ctx.fill(); ctx.strokeStyle = '#a8b6c0'; ctx.lineWidth = 0.035; ctx.stroke();
        ctx.fillStyle = '#d2dde4'; ctx.beginPath(); ctx.arc(x, -0.42, 0.08, 0, 6.28); ctx.fill(); ctx.fillStyle = '#d2dde4'; ctx.beginPath(); ctx.arc(x, 0.42, 0.08, 0, 6.28); ctx.fill();
      }
      // 管束观察窗
      roundRect(ctx, -0.78, -0.36, 1.56, 0.7, 0.08); ctx.fillStyle = '#202b33'; ctx.fill(); ctx.strokeStyle = '#5d6e7a'; ctx.lineWidth = 0.04; ctx.stroke();
      for (let k = 0; k < 5; k++) { ctx.strokeStyle = k % 2 ? '#d58a4f' : '#c6d1d8'; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.moveTo(-0.68, -0.23 + k * 0.115); ctx.lineTo(0.68, -0.23 + k * 0.115); ctx.stroke(); }
      // 热流体发光条与状态
      ctx.fillStyle = `rgba(255,140,60,${e.working ? 0.72 : 0.28})`; roundRect(ctx, -0.62, 0.53, 1.24, 0.12, 0.06); ctx.fill();
      if (e.working) { ctx.fillStyle = 'rgba(255,180,90,.22)'; ctx.beginPath(); ctx.arc(0, 0, 1.15, 0, 6.28); ctx.fill(); }
      this._mtLamp(ctx, e, 1.04, 0.8, 0.07);
      return;
    }
    // 2×3 竖向锅炉：炉体、底部火门、顶部烟道、压力表与水位窗口
    roundRect(ctx, -0.78, -1.22, 1.56, 2.5, 0.2); const g = ctx.createLinearGradient(-0.78, 0, 0.78, 0); g.addColorStop(0, shade(col, 0.62)); g.addColorStop(0.38, shade(col, 1.28)); g.addColorStop(0.68, shade(col, 1.02)); g.addColorStop(1, shade(col, 0.55)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.4); ctx.lineWidth = 0.06; ctx.stroke();
    // 铆接箍带
    for (const y of [-0.84, -0.18, 0.46, 1.08]) { ctx.strokeStyle = 'rgba(40,35,30,.34)'; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.moveTo(-0.74, y); ctx.lineTo(0.74, y); ctx.stroke(); ctx.fillStyle = 'rgba(255,235,200,.32)'; for (const x of [-0.56, -0.28, 0, 0.28, 0.56]) { ctx.beginPath(); ctx.arc(x, y, 0.035, 0, 6.28); ctx.fill(); } }
    // 顶部烟道
    roundRect(ctx, -0.3, -1.45, 0.6, 0.3, 0.07); ctx.fillStyle = '#4e5a64'; ctx.fill(); ctx.strokeStyle = '#8b99a4'; ctx.lineWidth = 0.04; ctx.stroke(); ctx.fillStyle = '#27313a'; roundRect(ctx, -0.22, -1.45, 0.44, 0.08, 0.04); ctx.fill();
    // 压力表（保持圆形）
    ctx.fillStyle = '#dce6ec'; ctx.beginPath(); ctx.arc(-0.34, -0.56, 0.24, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#394650'; ctx.lineWidth = 0.05; ctx.stroke();
    ctx.strokeStyle = '#c94a3a'; ctx.lineWidth = 0.035; const ga = -2.35 + Math.sin(o.now * 1.8 + e.id) * 0.16; ctx.beginPath(); ctx.moveTo(-0.34, -0.56); ctx.lineTo(-0.34 + Math.cos(ga) * 0.17, -0.56 + Math.sin(ga) * 0.17); ctx.stroke(); ctx.fillStyle = '#394650'; ctx.beginPath(); ctx.arc(-0.34, -0.56, 0.045, 0, 6.28); ctx.fill();
    // 水位视镜
    roundRect(ctx, 0.2, -0.82, 0.32, 0.66, 0.1); ctx.fillStyle = '#17232b'; ctx.fill(); ctx.strokeStyle = '#8fa3b1'; ctx.lineWidth = 0.035; ctx.stroke();
    const lvl = Math.max(0.12, Math.min(1, (e.fluids?.water || 0) / 200));
    ctx.fillStyle = 'rgba(84,175,235,.85)'; roundRect(ctx, 0.25, -0.2 - 0.52 * lvl, 0.22, 0.52 * lvl, 0.07); ctx.fill();
    // 底部火门
    roundRect(ctx, -0.46, 0.4, 0.92, 0.68, 0.1); ctx.fillStyle = '#171411'; ctx.fill(); ctx.strokeStyle = '#4e4036'; ctx.lineWidth = 0.05; ctx.stroke();
    if (e.working) { const flick = o.lowQuality ? 0.9 : 0.85 + Math.sin(o.now * 13 + e.id) * 0.15; const fg = ctx.createRadialGradient(0, 0.74, 0.02, 0, 0.74, 0.42 * flick); fg.addColorStop(0, '#fff4b0'); fg.addColorStop(0.45, '#ff9a3a'); fg.addColorStop(1, 'rgba(255,80,10,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0.74, 0.44, 0, 6.28); ctx.fill(); } else { ctx.fillStyle = '#3e2c24'; ctx.beginPath(); ctx.arc(0, 0.74, 0.13, 0, 6.28); ctx.fill(); }
    // 侧面接口与底部燃料条
    ctx.fillStyle = '#56646f'; roundRect(ctx, -0.94, -0.3, 0.18, 0.54, 0.05); ctx.fill(); roundRect(ctx, 0.76, -0.3, 0.18, 0.54, 0.05); ctx.fill();
    this._mtBar(ctx, e, o, -0.58, 1.16, 1.16, 0.11, '#ffb24a', (e.fuel || 0) / (e.fuelMax || 1));
    this._mtLamp(ctx, e, 0.56, 0.52, 0.07);
  }
  _mtEngine(ctx, e, o, def, w, h) {
    const turb = e.type === 'steam-turbine';
    const col = ITEMS[e.type]?.color || '#b8c4cc';
    if (turb) {
      // 3×5 蒸汽涡轮：长筒机壳、上下蒸汽管口、转子观察窗与旋转叶片
      roundRect(ctx, -1.3, -2.12, 2.6, 4.24, 0.28); const g = ctx.createLinearGradient(-1.3, 0, 1.3, 0); g.addColorStop(0, shade(col, 0.58)); g.addColorStop(0.3, shade(col, 1.28)); g.addColorStop(0.65, shade(col, 1.04)); g.addColorStop(1, shade(col, 0.55)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.38); ctx.lineWidth = 0.07; ctx.stroke();
      // 加固环
      for (const y of [-1.45, -0.5, 0.45, 1.4]) { roundRect(ctx, -1.22, y - 0.11, 2.44, 0.22, 0.08); ctx.fillStyle = shade(col, 0.74); ctx.fill(); ctx.strokeStyle = shade(col, 0.36); ctx.lineWidth = 0.035; ctx.stroke(); }
      // 两端管口
      roundRect(ctx, -0.52, -2.36, 1.04, 0.42, 0.09); ctx.fillStyle = '#4f5f6b'; ctx.fill(); ctx.strokeStyle = '#9fb0bc'; ctx.lineWidth = 0.045; ctx.stroke();
      roundRect(ctx, -0.52, 1.94, 1.04, 0.42, 0.09); ctx.fillStyle = '#4f5f6b'; ctx.fill(); ctx.strokeStyle = '#9fb0bc'; ctx.lineWidth = 0.045; ctx.stroke();
      // 三个转子观察窗
      for (let k = 0; k < 3; k++) {
        const cy = -1.22 + k * 1.22;
        roundRect(ctx, -0.88, cy - 0.38, 1.76, 0.76, 0.14); ctx.fillStyle = '#1d2932'; ctx.fill(); ctx.strokeStyle = '#7d93a2'; ctx.lineWidth = 0.045; ctx.stroke();
        ctx.save(); ctx.translate(0, cy); ctx.rotate(e.working && !o.lowQuality ? o.now * (2.2 + k * 0.4) + k : 0.3 + k);
        ctx.fillStyle = '#94b7cc'; for (let b = 0; b < 6; b++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0.08, -0.08); ctx.lineTo(0.63, -0.12); ctx.lineTo(0.63, 0.12); ctx.lineTo(0.08, 0.08); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = '#d7e4ec'; ctx.beginPath(); ctx.arc(0, 0, 0.16, 0, 6.28); ctx.fill(); ctx.restore();
      }
      // 顶部蒸汽发光与底部排气
      ctx.fillStyle = e.working ? `rgba(150,220,255,${0.55 + Math.sin(o.now * 5) * 0.25})` : 'rgba(90,120,140,.35)'; roundRect(ctx, -1.04, -2.28, 0.42, 0.14, 0.07); ctx.fill(); roundRect(ctx, 0.62, 1.88, 0.42, 0.14, 0.07); ctx.fill();
      this._mtLamp(ctx, e, 0.94, 1.72, 0.075);
      return;
    }
    // 3×5 蒸汽机：底座、三组汽缸与活塞、飞轮和进排气管
    this._mtFrame(ctx, 3, 5, col, 0.12, 0.26, '#26333d');
    for (const x of [-1.02, 1.02]) { ctx.fillStyle = '#3b4954'; roundRect(ctx, x - 0.13, -2.08, 0.26, 4.16, 0.08); ctx.fill(); ctx.strokeStyle = '#748694'; ctx.lineWidth = 0.035; ctx.stroke(); for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.arc(x, -1.78 + k * 0.6, 0.035, 0, 6.28); ctx.stroke(); } }
    // 上下总管
    for (const y of [-1.96, 1.96]) { roundRect(ctx, -0.92, y - 0.15, 1.84, 0.3, 0.08); ctx.fillStyle = '#576671'; ctx.fill(); ctx.strokeStyle = '#9caebb'; ctx.lineWidth = 0.04; ctx.stroke(); }
    const ph = e.produced > 0 && !o.lowQuality ? Math.sin(o.now * 9 + e.id) * 0.26 : 0;
    for (let k = 0; k < 3; k++) {
      const cy = -1.42 + k * 1.42;
      roundRect(ctx, -0.88, cy - 0.48, 1.28, 0.96, 0.18); const cg = ctx.createLinearGradient(0, cy - 0.48, 0, cy + 0.48); cg.addColorStop(0, '#d5e0e7'); cg.addColorStop(0.5, '#9db0bc'); cg.addColorStop(1, '#5b6c78'); ctx.fillStyle = cg; ctx.fill(); ctx.strokeStyle = '#43525d'; ctx.lineWidth = 0.05; ctx.stroke();
      // 活塞杆与十字头
      ctx.strokeStyle = '#dce6ec'; ctx.lineWidth = 0.11; ctx.beginPath(); ctx.moveTo(0.18 + ph, cy); ctx.lineTo(0.74 + ph, cy); ctx.stroke();
      ctx.fillStyle = '#e5edf2'; ctx.beginPath(); ctx.arc(-0.22 + ph, cy, 0.22, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#3e4d58'; ctx.lineWidth = 0.04; ctx.stroke();
      ctx.fillStyle = '#374550'; ctx.beginPath(); ctx.arc(-0.22 + ph, cy, 0.07, 0, 6.28); ctx.fill();
      // 汽缸散热片
      ctx.strokeStyle = 'rgba(40,52,62,.45)'; ctx.lineWidth = 0.035; for (let r = 0; r < 4; r++) { ctx.beginPath(); ctx.moveTo(-0.75, cy - 0.3 + r * 0.2); ctx.lineTo(-0.52, cy - 0.3 + r * 0.2); ctx.stroke(); }
      this._mtLamp(ctx, e, 0.66, cy - 0.33, 0.055, e.produced > 0);
    }
    // 飞轮
    ctx.save(); ctx.translate(0.76, 0.04); ctx.rotate(e.produced > 0 && !o.lowQuality ? o.now * 3 : 0);
    ctx.strokeStyle = '#d2b566'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.arc(0, 0, 0.36, 0, 6.28); ctx.stroke(); ctx.strokeStyle = '#7d8c97'; ctx.lineWidth = 0.055; for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -0.34); ctx.stroke(); }
    ctx.fillStyle = '#e7d486'; ctx.beginPath(); ctx.arc(0, 0, 0.1, 0, 6.28); ctx.fill(); ctx.restore();
    this._mtLamp(ctx, e, -1.08, -2.2, 0.07);
  }
  _mtFurnace(ctx, e, o, def, w, h) {
    const col = ITEMS[e.type]?.color || '#a5947a', r = w / 2;
    this._mtFrame(ctx, w, h, col, 0.12, 0.2, '#2a241d');
    // 炉砖/钢板分缝
    ctx.strokeStyle = 'rgba(35,28,20,.35)'; ctx.lineWidth = 0.045;
    for (const y of [-r * 0.58, -r * 0.08, r * 0.42]) { ctx.beginPath(); ctx.moveTo(-r * 0.86, y); ctx.lineTo(r * 0.86, y); ctx.stroke(); }
    // 顶部烟囱
    roundRect(ctx, r * 0.34, -r * 0.94, r * 0.34, r * 0.62, 0.08); ctx.fillStyle = shade(col, 0.55); ctx.fill(); ctx.strokeStyle = shade(col, 0.34); ctx.lineWidth = 0.045; ctx.stroke();
    // 炉门与火焰
    roundRect(ctx, -r * 0.48, r * 0.08, r * 0.96, r * 0.62, 0.12); ctx.fillStyle = '#18120f'; ctx.fill(); ctx.strokeStyle = '#594638'; ctx.lineWidth = 0.055; ctx.stroke();
    if (e.working) {
      const flick = o.lowQuality ? 0.9 : 0.85 + Math.sin(o.now * 13 + e.id) * 0.15;
      const fy = r * 0.42, fr = r * (0.56 + 0.04 * flick);
      const fg = ctx.createRadialGradient(0, fy, 0.02, 0, fy, fr); fg.addColorStop(0, '#fff4b0'); fg.addColorStop(0.42, '#ff9a3a'); fg.addColorStop(1, 'rgba(255,80,10,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, fy, fr, 0, 6.28); ctx.fill();
    } else { ctx.fillStyle = '#46342b'; ctx.beginPath(); ctx.arc(0, r * 0.4, r * 0.16, 0, 6.28); ctx.fill(); }
    // 侧面散热格栅
    for (const sx of [-1, 1]) { roundRect(ctx, sx * r * 0.75 - 0.1, -r * 0.16, 0.2, r * 0.78, 0.05); ctx.fillStyle = 'rgba(25,20,16,.42)'; ctx.fill(); for (let k = 0; k < 4; k++) { ctx.strokeStyle = 'rgba(220,200,170,.22)'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(sx * r * 0.75 - 0.08, -r * 0.04 + k * r * 0.18); ctx.lineTo(sx * r * 0.75 + 0.08, -r * 0.04 + k * r * 0.18); ctx.stroke(); } }
    this.drawRecipeBadge(ctx, e, -r * 0.64, -r * 0.62, r * 0.36);
    if (e.recipe) { ctx.fillStyle = ITEM_COLORS[RECIPES[e.recipe].results[0]?.item] || '#ccd'; ctx.beginPath(); ctx.arc(r * 0.68, -r * 0.48, r * 0.14, 0, 6.28); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.035; ctx.stroke(); }
    if (e.recipe && e.progress > 0) { const rt = RECIPES[e.recipe].time; this._mtBar(ctx, e, o, -r * 0.78, r * 0.82, r * 1.56, 0.13, def.id === 'electric-furnace' ? '#69c6ff' : '#ffc14d', this.visualProgress(e, o, rt) / rt); }
    this._mtLamp(ctx, e, -r * 0.78, r * 0.76, 0.07);
  }
  _mtAssembler(ctx, e, o, def, w, h) {
    const col = ITEMS[e.type]?.color || '#4f8fb0', r = w / 2;
    this._mtFrame(ctx, w, h, col, 0.1, 0.24, '#25333d');
    // 两侧机械臂轨道
    for (const sx of [-1, 1]) { roundRect(ctx, sx * r * 0.78 - 0.13, -r * 0.66, 0.26, r * 1.32, 0.1); ctx.fillStyle = '#344651'; ctx.fill(); ctx.strokeStyle = '#738895'; ctx.lineWidth = 0.035; ctx.stroke(); }
    // 中央操作窗
    roundRect(ctx, -r * 0.58, -r * 0.58, r * 1.16, r * 1.16, 0.14); ctx.fillStyle = '#18252e'; ctx.fill(); ctx.strokeStyle = '#6f8898'; ctx.lineWidth = 0.045; ctx.stroke();
    const rot = e.working && !o.lowQuality ? o.now * 1.7 : 0;
    ctx.save(); ctx.translate(0, -r * 0.06); ctx.rotate(rot);
    ctx.strokeStyle = '#d6c06c'; ctx.lineWidth = 0.16; ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, 6.28); ctx.stroke();
    ctx.lineWidth = 0.13; for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38); ctx.lineTo(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54); ctx.stroke(); }
    ctx.fillStyle = '#e8d78e'; ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, 6.28); ctx.fill(); ctx.restore();
    // 状态灯
    this._mtLamp(ctx, e, -r * 0.67, -r * 0.72, 0.075);
    this._mtLamp(ctx, e, r * 0.67, -r * 0.72, 0.075, (e.sat ?? 1) > 0.05);
    if (e.recipe) { const res = RECIPES[e.recipe].results[0]; roundRect(ctx, -0.24, r * 0.34, 0.48, 0.48, 0.08); ctx.fillStyle = '#121a20'; ctx.fill(); ctx.fillStyle = ITEM_COLORS[res?.item] || '#ccd'; roundRect(ctx, -0.16, r * 0.42, 0.32, 0.32, 0.06); ctx.fill(); }
    if (e.recipe && e.progress > 0) { const rt = RECIPES[e.recipe].time; this._mtBar(ctx, e, o, -r * 0.68, r * 0.84, r * 1.36, 0.14, '#6fd88a', this.visualProgress(e, o, rt) / rt); }
    else if (!e.recipe) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = `bold ${r * 0.52}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('?', 0, r * 0.18); }
  }
  _mtDrill(ctx, e, o, def, w, h) {
    const col = ITEMS[def.item]?.color || '#a7794d', r = Math.min(w, h) / 2;
    ctx.rotate((Number(e.dir) || 0) * Math.PI / 2);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(ctx, -r * 0.86, -r * 0.82, r * 1.72, r * 1.64, 0.16); ctx.fill();
    // 履带底盘
    for (const sy of [-1, 1]) { roundRect(ctx, -r * 0.9, sy * r * 0.72 - 0.18, r * 1.8, 0.36, 0.12); ctx.fillStyle = '#343f48'; ctx.fill(); ctx.strokeStyle = '#73818c'; ctx.lineWidth = 0.035; ctx.stroke(); for (let k = 0; k < 5; k++) { ctx.fillStyle = '#8b98a2'; ctx.beginPath(); ctx.arc(-r * 0.68 + k * r * 0.34, sy * r * 0.72, 0.07, 0, 6.28); ctx.fill(); } }
    // 机身
    roundRect(ctx, -r * 0.72, -r * 0.46, r * 1.44, r * 0.92, 0.16); const g = ctx.createLinearGradient(0, -r * 0.46, 0, r * 0.46); g.addColorStop(0, shade(col, 1.28)); g.addColorStop(1, shade(col, 0.62)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.4); ctx.lineWidth = 0.05; ctx.stroke();
    // 钻机中心
    const ore = o.st.map.ore[e.y * W + e.x];
    ctx.fillStyle = ORE_COLORS[ore] || '#55616b'; ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, 6.28); ctx.fill();
    if (e.working && !o.lowQuality) { ctx.save(); ctx.translate(r * 0.04, 0); ctx.rotate(o.now * 4 + e.id); ctx.fillStyle = '#d8e0e5'; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; ctx.lineTo(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38); ctx.lineTo(Math.cos(a + 0.5) * r * 0.15, Math.sin(a + 0.5) * r * 0.15); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#57646e'; ctx.lineWidth = 0.04; ctx.stroke(); ctx.restore(); }
    else { ctx.fillStyle = '#cbd4da'; ctx.beginPath(); ctx.arc(r * 0.04, 0, r * 0.25, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#66737d'; ctx.lineWidth = 0.04; ctx.stroke(); }
    // 正面输出箭头：对齐真实出料格中心（2×2 建筑偏在该侧第一格，不再画在正中让人误判）
    const outY = Math.floor((h - 1) / 2) + 0.5 - h / 2;
    ctx.save(); ctx.translate(0, outY);
    ctx.fillStyle = '#e8c65a'; ctx.beginPath(); ctx.moveTo(r * 0.58, -r * 0.22); ctx.lineTo(r * 0.98, 0); ctx.lineTo(r * 0.58, r * 0.22); ctx.closePath(); ctx.fill();
    ctx.restore();
    this._mtLamp(ctx, e, -r * 0.62, -r * 0.58, 0.075);
    if (def.burner) this._mtBar(ctx, e, o, -r * 0.62, r * 0.6, r * 1.24, 0.12, '#ffb24a', (e.fuel || 0) / (e.fuelMax || 1));
    if (e.progress > 0) this._mtBar(ctx, e, o, -r * 0.8, -r * 0.92, r * 1.6, 0.1, '#7ce38a', this.visualProgress(e, o, 1));
  }
  _mtPumpjack(ctx, e, o, def, w, h) {
    const r = 1.5, col = ITEMS[def.item]?.color || '#8f7f68';
    this._mtFrame(ctx, w, h, col, 0.12, 0.22, '#26323b');
    // 底座与井口
    roundRect(ctx, -1.18, 0.74, 2.36, 0.42, 0.12); ctx.fillStyle = '#4b5b66'; ctx.fill(); ctx.strokeStyle = '#8fa0ab'; ctx.lineWidth = 0.045; ctx.stroke();
    roundRect(ctx, 0.62, 0.22, 0.3, 0.58, 0.06); ctx.fillStyle = '#b6c3cc'; ctx.fill(); ctx.strokeStyle = '#4b5963'; ctx.lineWidth = 0.04; ctx.stroke();
    // 支架
    ctx.strokeStyle = '#7a8a96'; ctx.lineWidth = 0.12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-0.12, 0.74); ctx.lineTo(-0.42, -0.55); ctx.moveTo(0.34, 0.74); ctx.lineTo(-0.42, -0.55); ctx.stroke();
    // 摆梁
    const ang = o.lowQuality ? -0.32 : -0.32 + Math.sin(o.now * 2.4 + e.id) * 0.13;
    ctx.save(); ctx.translate(-0.3, -0.72); ctx.rotate(ang);
    roundRect(ctx, -0.92, -0.14, 2.1, 0.28, 0.12); ctx.fillStyle = '#d9b65b'; ctx.fill(); ctx.strokeStyle = '#7d652c'; ctx.lineWidth = 0.045; ctx.stroke();
    ctx.fillStyle = '#4c5862'; ctx.beginPath(); ctx.moveTo(0.84, -0.38); ctx.lineTo(1.26, 0); ctx.lineTo(0.84, 0.38); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#27313a'; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.fillStyle = '#9eabb5'; ctx.beginPath(); ctx.arc(-0.82, 0, 0.25, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#4c5862'; ctx.lineWidth = 0.045; ctx.stroke();
    ctx.restore();
    // 曲柄轮
    ctx.save(); ctx.translate(-0.86, 0.52); ctx.rotate(o.lowQuality ? 0 : o.now * 2.2);
    ctx.fillStyle = '#3e4c56'; ctx.beginPath(); ctx.arc(0, 0, 0.4, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#8fa0ab'; ctx.lineWidth = 0.055; ctx.stroke();
    ctx.strokeStyle = '#d9b65b'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(-0.26, 0); ctx.lineTo(0.26, 0); ctx.stroke(); ctx.restore();
    this._mtLamp(ctx, e, 1.02, -0.94, 0.075);
  }
  _mtRefinery(ctx, e, o, def, w, h) {
    const col = ITEMS['oil-refinery']?.color || '#8a6f55';
    this._mtFrame(ctx, w, h, '#4e5b66', 0.14, 0.28, '#202a34');
    // 管廊
    for (const y of [-1.36, 1.3]) { ctx.strokeStyle = '#8e9ca6'; ctx.lineWidth = 0.11; ctx.beginPath(); ctx.moveTo(-2.0, y); ctx.lineTo(2.0, y); ctx.stroke(); ctx.strokeStyle = '#d6a05a'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(-2.0, y - 0.1); ctx.lineTo(2.0, y - 0.1); ctx.stroke(); }
    // 四座蒸馏塔，高低错落
    const towers = [[-1.45, 3.0, 0.56, 0.46], [-0.35, 3.8, 0.62, 0.44], [0.9, 2.6, 0.54, 0.4], [1.75, 3.3, 0.44, 0.36]];
    for (const [x, th, tw, top] of towers) {
      const baseY = 1.62, y0 = baseY - th;
      const g = ctx.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0); g.addColorStop(0, shade(col, 0.5)); g.addColorStop(0.42, shade(col, 1.35)); g.addColorStop(1, shade(col, 0.5));
      roundRect(ctx, x - tw / 2, y0, tw, th, top); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.36); ctx.lineWidth = 0.055; ctx.stroke();
      ctx.fillStyle = '#aebac3'; roundRect(ctx, x - tw / 2 - 0.02, y0 + 0.08, tw + 0.04, 0.12, 0.04); ctx.fill();
      roundRect(ctx, x - tw / 2 + 0.18, y0 + 0.16, tw, 0.12, 0.04); ctx.fill();
      ctx.strokeStyle = 'rgba(30,38,45,.4)'; ctx.lineWidth = 0.04; for (let k = 1; k < 5; k++) { const yy = y0 + th * k / 5; ctx.beginPath(); ctx.moveTo(x - tw / 2, yy); ctx.lineTo(x + tw / 2, yy); ctx.stroke(); }
      ctx.fillStyle = '#222d36'; roundRect(ctx, x - 0.1, y0 + 0.25, 0.2, 0.24, 0.05); ctx.fill();
    }
    // 平台与扶梯
    roundRect(ctx, -1.95, 0.55, 3.9, 0.1, 0.04); ctx.fillStyle = '#8b98a2'; ctx.fill();
    // 加热炉火焰
    if (e.working) { const fx = 1.68, fy = 1.22; const fg = ctx.createRadialGradient(fx, fy, 0.02, fx, fy, 0.4); fg.addColorStop(0, '#fff0a0'); fg.addColorStop(0.5, '#ff9a3a'); fg.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, 0.4, 0, 6.28); ctx.fill(); this._mtLamp(ctx, e, -2.02, -2.02, 0.085); }
    if (e.recipe && e.progress > 0) { const rt = RECIPES[e.recipe].time; this._mtBar(ctx, e, o, -2.0, 2.08, 4.0, 0.16, '#c984ff', this.visualProgress(e, o, rt) / rt); }
    this._mtLamp(ctx, e, 2.02, -2.0, 0.085);
  }
  _mtChemical(ctx, e, o, def, w, h) {
    const col = ITEMS['chemical-plant']?.color || '#6f8e5f', r = w / 2;
    this._mtFrame(ctx, w, h, '#46565f', 0.12, 0.24, '#1d2a31');
    // 两个球罐与原位管道
    const tanks = [[-0.58, -0.18, 0.58, '#b26be0'], [0.58, 0.38, 0.66, '#5ab8e8']];
    for (const [x, y, rr, c] of tanks) {
      const g = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.35, 0.03, x, y, rr); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.35, c); g.addColorStop(1, shade(c, 0.46)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.28); ctx.fill(); ctx.strokeStyle = 'rgba(220,240,250,.5)'; ctx.lineWidth = 0.055; ctx.stroke();
      ctx.strokeStyle = 'rgba(25,35,45,.3)'; ctx.lineWidth = 0.045; ctx.beginPath(); ctx.ellipse(x, y, rr * 0.78, rr * 0.3, 0, 0, 6.28); ctx.stroke();
    }
    // 玻璃管与支架
    roundRect(ctx, -1.0, 0.88, 2.0, 0.2, 0.08); ctx.fillStyle = '#8b99a4'; ctx.fill(); ctx.strokeStyle = '#3f4b55'; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.strokeStyle = '#c2ced6'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(-0.88, 0.74); ctx.lineTo(-0.88, 0.22); ctx.moveTo(0.88, 0.74); ctx.lineTo(0.88, 0.12); ctx.stroke();
    roundRect(ctx, -0.38, 0.42, 0.76, 0.3, 0.08); ctx.fillStyle = '#34434d'; ctx.fill(); ctx.strokeStyle = '#98a8b2'; ctx.lineWidth = 0.04; ctx.stroke();
    if (e.working) { ctx.fillStyle = `rgba(190,130,255,${0.52 + Math.sin(o.now * 6 + e.id) * 0.25})`; ctx.beginPath(); ctx.arc(0.58, 0.38, 0.26, 0, 6.28); ctx.fill(); this._mtLamp(ctx, e, -1.02, -1.02, 0.08); }
    if (e.recipe && e.progress > 0) { const rt = RECIPES[e.recipe].time; this._mtBar(ctx, e, o, -1.04, 1.14, 2.08, 0.14, '#6fd88a', this.visualProgress(e, o, rt) / rt); }
  }
  _mtLab(ctx, e, o, def, w, h) {
    const col = ITEMS.lab?.color || '#7fb7ff', r = w / 2;
    this._mtFrame(ctx, w, h, col, 0.12, 0.26, '#1b2a35');
    // 底座刻度槽
    ctx.strokeStyle = '#34566c'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, 6.28); ctx.stroke();
    const pulse = e.working ? 0.78 + Math.sin(o.now * 4 + e.id) * 0.22 : 0.35;
    const gg = ctx.createRadialGradient(-0.12, -0.15, 0.03, 0, 0, r * 0.72); gg.addColorStop(0, '#f1fdff'); gg.addColorStop(0.35, `rgba(95,190,255,${pulse})`); gg.addColorStop(1, 'rgba(30,90,160,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, 6.283); ctx.fill();
    // 环形研究架
    ctx.strokeStyle = '#cbd9e4'; ctx.lineWidth = 0.11; ctx.beginPath(); ctx.arc(0, 0, r * 0.46, 0, 6.28); ctx.stroke(); ctx.strokeStyle = '#6f92ac'; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0.2, 2.75); ctx.stroke();
    // 玻璃球高光
    ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.beginPath(); ctx.ellipse(-r * 0.18, -r * 0.25, r * 0.13, r * 0.08, -0.6, 0, 6.28); ctx.fill();
    if (e.progress > 0) { ctx.strokeStyle = '#7ee0a0'; ctx.lineWidth = 0.12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, r * 0.84, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, this.visualProgress(e, o, 5) / 5)); ctx.stroke(); }
    this._mtLamp(ctx, e, r * 0.6, r * 0.58, 0.08);
  }
  _mtRoboport(ctx, e, o, def, w, h) {
    const repair = e.type === 'repair-station', col = ITEMS[repair ? 'repair-station' : 'roboport']?.color || '#d6a64e';
    this._mtFrame(ctx, w, h, '#495862', 0.12, 0.26, '#202b33');
    roundRect(ctx, -w / 2 + 0.34, -h / 2 + 0.34, w - 0.68, h * 0.42, 0.18); ctx.fillStyle = shade(col, 0.88); ctx.fill(); ctx.strokeStyle = shade(col, 0.45); ctx.lineWidth = 0.05; ctx.stroke();
    // 停机坪格栅
    const gy = h * 0.12, gh = h * 0.32;
    roundRect(ctx, -w / 2 + 0.5, gy, w - 1.0, gh, 0.12); ctx.fillStyle = '#172128'; ctx.fill(); ctx.strokeStyle = '#7f929f'; ctx.lineWidth = 0.045; ctx.stroke();
    const n = 3; const gw = (w - 1.3) / n;
    for (let k = 0; k < n; k++) { roundRect(ctx, -w / 2 + 0.65 + k * gw, gy + 0.13, gw - 0.13, gh - 0.26, 0.07); ctx.fillStyle = (e.working || k === 1) ? 'rgba(108,201,255,.75)' : 'rgba(74,102,120,.55)'; ctx.fill(); }
    // 旋转扫描环
    ctx.strokeStyle = 'rgba(120,210,255,.72)'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.arc(0, h * 0.28, Math.min(w, h) * 0.33, o.now * 1.5, o.now * 1.5 + 1.8); ctx.stroke();
    // 天线
    ctx.strokeStyle = '#a9b8c2'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(w * 0.28, -h / 2 + 0.36); ctx.lineTo(w * 0.28, -h / 2 + 0.78); ctx.stroke(); ctx.fillStyle = '#ffe38a'; ctx.beginPath(); ctx.arc(w * 0.28, -h / 2 + 0.76, 0.075, 0, 6.28); ctx.fill();
    if (repair) { // 维修标志：圆形内的十字扳手
      const yy = h * 0.29; ctx.strokeStyle = '#f0f5f8'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.arc(-w * 0.28, yy, 0.24, 0, 6.28); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-w * 0.28 - 0.12, yy); ctx.lineTo(-w * 0.28 + 0.12, yy); ctx.moveTo(-w * 0.28, yy - 0.12); ctx.lineTo(-w * 0.28, yy + 0.12); ctx.stroke();
    }
    this._mtLamp(ctx, e, -w * 0.34, -h * 0.1, 0.075);
  }
  _mtTurret(ctx, e, o, def, w, h) {
    const r = Math.min(w, h) / 2, col = ITEMS[def.item]?.color || '#b08a5e', art = e.type === 'artillery-turret', arc = e.type === 'arc-turret', flame = e.type === 'flamethrower-turret';
    // 底座与装甲圈
    ctx.fillStyle = '#222c33'; ctx.beginPath(); ctx.arc(0, 0.06, r * 0.82, 0, 6.28); ctx.fill(); ctx.strokeStyle = shade(col, 0.75); ctx.lineWidth = 0.075; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(0, 0.02, r * 0.68, 0, 6.28); ctx.stroke();
    let ang = -Math.PI / 2, bd = def.turret.range;
    for (const en of o.st.enemies || []) { const d = Math.hypot(en.x - (e.x + w / 2), en.y - (e.y + h / 2)); if (d <= bd) { bd = d; ang = Math.atan2(en.y - (e.y + h / 2), en.x - (e.x + w / 2)); } }
    ctx.save(); ctx.rotate(ang);
    // 炮塔壳体
    roundRect(ctx, -r * 0.36, -r * 0.44, r * 0.78, r * 0.88, r * 0.18); const g = ctx.createLinearGradient(0, -r * 0.44, 0, r * 0.44); g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.6)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 0.36); ctx.lineWidth = 0.06; ctx.stroke();
    if (art) {
      ctx.fillStyle = '#3f4d58'; roundRect(ctx, r * 0.16, -0.14, r * 0.66, 0.28, 0.08); ctx.fill(); ctx.strokeStyle = '#9aabb6'; ctx.lineWidth = 0.045; ctx.stroke(); ctx.fillStyle = '#8fa0ac'; roundRect(ctx, r * 0.78, -0.2, 0.17, 0.4, 0.06); ctx.fill();
    } else if (flame) {
      roundRect(ctx, -0.16, -r * 0.58, 0.32, r * 0.5, 0.1); ctx.fillStyle = '#6d4a32'; ctx.fill(); ctx.strokeStyle = '#b88757'; ctx.lineWidth = 0.04; ctx.stroke();
      ctx.fillStyle = '#4d5a64'; roundRect(ctx, r * 0.14, -0.11, r * 0.6, 0.22, 0.08); ctx.fill(); roundRect(ctx, r * 0.14, 0.02, r * 0.6, 0.17, 0.08); ctx.fill();
      if (e.working) { ctx.fillStyle = 'rgba(255,145,55,.85)'; ctx.beginPath(); ctx.arc(r * 0.82, 0.04, 0.16, 0, 6.28); ctx.fill(); }
    } else if (arc) {
      ctx.strokeStyle = '#7edcff'; ctx.lineWidth = 0.085; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.46, -0.13); ctx.lineTo(r * 0.66, 0.13); ctx.lineTo(r * 0.82, 0); ctx.stroke();
      ctx.fillStyle = '#d6f4ff'; ctx.beginPath(); ctx.arc(r * 0.84, 0, r * 0.13, 0, 6.28); ctx.fill();
      if (e.working) { ctx.strokeStyle = `rgba(150,230,255,${0.6 + Math.sin(o.now * 10) * 0.3})`; ctx.lineWidth = 0.045; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * 0.46, 0); ctx.lineTo(r * 0.76, k * 0.34); ctx.stroke(); } }
    } else {
      const barrels = w >= 3 ? 2 : 1;
      for (let k = 0; k < barrels; k++) { const by = barrels === 1 ? 0 : (k ? r * 0.2 : -r * 0.2); roundRect(ctx, r * 0.18, by - 0.09, r * 0.58, 0.18, 0.05); ctx.fillStyle = '#4d5a64'; ctx.fill(); ctx.strokeStyle = '#93a3ae'; ctx.lineWidth = 0.035; ctx.stroke(); }
      if (def.turret.laser) { ctx.fillStyle = `rgba(100,205,255,${0.7 + Math.sin(o.now * 6) * 0.3})`; ctx.beginPath(); ctx.arc(r * 0.82, 0, r * 0.14, 0, 6.28); ctx.fill(); }
    }
    ctx.restore();
    if (!def.turret.laser) {
      const inv = (e.inv?.[def.turret.ammo2] || 0) * (ITEMS[def.turret.ammo2]?.mag || 0) + (e.inv?.[def.turret.ammo] || 0) * (ITEMS[def.turret.ammo]?.mag || 0);
      const loaded = e.loadedMag ? Math.max(0, e.loadedMag.ammo || 0) : 0;
      this._mtBar(ctx, e, o, -r * 0.62, -r * 0.9, r * 1.24, 0.13, (inv + loaded) > 0 ? '#ffd166' : '#6f4a3a', (inv + loaded) / 50);
    }
    this._mtLamp(ctx, e, -r * 0.64, r * 0.56, 0.075, e.targetId ? true : ((e.sat ?? 1) > 0.05));
  }
  _mtRadar(ctx, e, o, def, w, h) {
    const r = w / 2;
    this._mtFrame(ctx, w, h, '#4c6677', 0.14, 0.24, '#1e2a33');
    // 机房
    roundRect(ctx, -r * 0.72, 0.12, r * 1.44, r * 0.72, 0.14); ctx.fillStyle = '#374853'; ctx.fill(); ctx.strokeStyle = '#86a5ba'; ctx.lineWidth = 0.055; ctx.stroke();
    ctx.fillStyle = '#1a252d'; for (let k = 0; k < 4; k++) { roundRect(ctx, -r * 0.56 + k * r * 0.3, 0.34, r * 0.18, 0.26, 0.04); ctx.fill(); }
    // 雷达塔与旋转天线
    roundRect(ctx, -0.12, -r * 0.42, 0.24, r * 0.58, 0.07); ctx.fillStyle = '#8c9da9'; ctx.fill(); ctx.strokeStyle = '#3f4e59'; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.save(); ctx.translate(0, -r * 0.5); ctx.rotate(o.now * (e.working ? 1.1 : 0.18));
    roundRect(ctx, -r * 0.72, -0.16, r * 1.44, 0.32, 0.16); ctx.fillStyle = '#86b8d9'; ctx.fill(); ctx.strokeStyle = '#e3f1fb'; ctx.lineWidth = 0.045; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 0.04; for (const x of [-0.36, 0, 0.36]) { ctx.beginPath(); ctx.moveTo(r * x, -0.13); ctx.lineTo(r * x, 0.13); ctx.stroke(); }
    ctx.fillStyle = '#d5e6f2'; ctx.beginPath(); ctx.arc(0, 0, 0.11, 0, 6.28); ctx.fill(); ctx.restore();
    this._mtLamp(ctx, e, r * 0.62, r * 0.1, 0.075);
  }
  _mtTank(ctx, e, o, def, w, h) {
    const r = w / 2 - 0.12, col = this.fluidColorFor(e) || '#8fa1ae', total = Object.values(e.fluids || {}).reduce((s, v) => s + v, 0), level = Math.max(0, Math.min(1, total / (def.fluid?.cap || 1)));
    ctx.fillStyle = '#34434d'; ctx.beginPath(); ctx.arc(0, 0.1, r * 1.02, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#98aab6'; ctx.lineWidth = 0.08; ctx.stroke();
    const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, '#4c5d69'); g.addColorStop(0.45, '#9ab0bd'); g.addColorStop(1, '#43535e'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#aebdc7'; ctx.lineWidth = 0.05; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.76, 0, 6.28); ctx.clip();
    const fy = r * 0.76 - (r * 1.52) * level;
    ctx.fillStyle = col; ctx.fillRect(-r, fy, r * 2, r * 1.52); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-r * 0.64, fy, r * 0.3, r * 1.52);
    ctx.strokeStyle = 'rgba(20,30,38,.35)'; ctx.lineWidth = 0.045; for (const yy of [-0.3, 0.26]) { ctx.beginPath(); ctx.moveTo(-r, r * yy); ctx.lineTo(r, r * yy); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#7c8e9a'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.arc(0, 0, r * 0.76, 0, 6.28); ctx.stroke();
    ctx.fillStyle = '#d1dde5'; roundRect(ctx, -0.28, -0.2, 0.56, 0.4, 0.09); ctx.fill(); ctx.strokeStyle = '#556672'; ctx.lineWidth = 0.035; ctx.stroke();
  }
  _mtSolar(ctx, e, o, def, w, h) {
    const big = w >= 4;
    this._mtFrame(ctx, w, h, '#46637a', 0.1, 0.18, '#16283a');
    const cols = big ? 4 : 2, rows = big ? 4 : 2, pad = big ? 0.3 : 0.24, gap = big ? 0.16 : 0.14;
    const W2 = w - pad * 2, H2 = h - pad * 2, cw = (W2 - gap * (cols - 1)) / cols, ch = (H2 - gap * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = -W2 / 2 + c * (cw + gap), y = -H2 / 2 + r * (ch + gap);
      const pg = ctx.createLinearGradient(x, y, x + cw, y + ch); pg.addColorStop(0, '#75b9f2'); pg.addColorStop(0.55, '#2f6eb2'); pg.addColorStop(1, '#173967'); roundRect(ctx, x, y, cw, ch, 0.06); ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = 'rgba(205,235,255,.55)'; ctx.lineWidth = 0.04; ctx.stroke();
      ctx.strokeStyle = 'rgba(220,242,255,.28)'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(x + cw / 2, y + 0.04); ctx.lineTo(x + cw / 2, y + ch - 0.04); ctx.moveTo(x + 0.04, y + ch / 2); ctx.lineTo(x + cw - 0.04, y + ch / 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.moveTo(x + 0.06, y + 0.08); ctx.lineTo(x + cw * 0.5, y + 0.08); ctx.lineTo(x + cw * 0.22, y + ch - 0.08); ctx.lineTo(x + 0.06, y + ch - 0.08); ctx.closePath(); ctx.fill();
    }
    this._mtLamp(ctx, e, w / 2 - 0.28, h / 2 - 0.26, 0.07, e.produced > 0);
  }
  _mtWind(ctx, e, o, def, w, h) {
    const r = w / 2, spin = e.produced > 0 && !o.lowQuality ? o.now * 2.6 + e.x * 0.7 + e.y * 0.3 : 0.45;
    const hubY = -0.16;
    // 地基与塔筒
    ctx.fillStyle = '#3e4d57'; roundRect(ctx, -0.52, r - 0.56, 1.04, 0.34, 0.12); ctx.fill(); ctx.strokeStyle = '#7c8d98'; ctx.lineWidth = 0.045; ctx.stroke();
    ctx.strokeStyle = '#c8d4dc'; ctx.lineWidth = 0.24; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, r - 0.24); ctx.lineTo(0, hubY + 0.12); ctx.stroke();
    ctx.strokeStyle = '#94a6b2'; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.moveTo(-0.1, r - 0.24); ctx.lineTo(0, hubY + 0.08); ctx.stroke();
    // 机舱与轮毂
    ctx.fillStyle = '#8696a2'; roundRect(ctx, -0.36, hubY - 0.14, 0.72, 0.34, 0.14); ctx.fill();
    ctx.fillStyle = '#aebac3'; ctx.beginPath(); ctx.arc(0, hubY, 0.2, 0, 6.28); ctx.fill();
    ctx.save(); ctx.translate(0, hubY); ctx.rotate(spin);
    const bladeLen = 1.24;
    for (let k = 0; k < 3; k++) {
      ctx.rotate(Math.PI * 2 / 3);
      ctx.beginPath(); ctx.moveTo(0, -0.08); ctx.lineTo(0.15, -bladeLen); ctx.lineTo(0.015, -bladeLen - 0.08); ctx.lineTo(-0.1, -0.1); ctx.closePath(); ctx.fillStyle = k === 0 ? '#eef8fb' : '#c5e8ec'; ctx.fill(); ctx.strokeStyle = '#6d9aa3'; ctx.lineWidth = 0.045; ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#dfe9ef'; ctx.beginPath(); ctx.arc(0, hubY, 0.13, 0, 6.28); ctx.fill();
    this._mtLamp(ctx, e, r * 0.56, r - 0.56, 0.075, e.produced > 0);
  }
  _mtBattery(ctx, e, o, def, w, h) {
    const r = w / 2, rate = Math.max(0, Math.min(1, (e.energy || 0) / (e.energyMax || 5e6)));
    this._mtFrame(ctx, w, h, '#596772', 0.14, 0.22, '#202930');
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
      const x = -r + 0.32 + col * (r - 0.02), y = -r + 0.34 + row * (r - 0.02), sw = r - 0.34, sh = r - 0.34;
      roundRect(ctx, x, y, sw, sh, 0.1); ctx.fillStyle = '#313e47'; ctx.fill(); ctx.strokeStyle = '#8497a4'; ctx.lineWidth = 0.045; ctx.stroke();
      const lit = Math.ceil(rate * 4) > row * 2 + col;
      ctx.fillStyle = lit ? '#e3d25e' : '#4b534a'; roundRect(ctx, x + 0.1, y + 0.12, sw - 0.2, sh - 0.32, 0.06); ctx.fill();
      ctx.fillStyle = '#a7b5bf'; roundRect(ctx, x + sw * 0.28, y - 0.06, sw * 0.44, 0.1, 0.03); ctx.fill();
    }
    this._mtLamp(ctx, e, r * 0.58, r * 0.6, 0.075, e.charge > 0);
  }
  _mtPole(ctx, e, o, def, w, h) {
    const r = w / 2, col = ITEMS[def.item]?.color || '#8a6a45';
    if (e.type === 'substation') {
      this._mtFrame(ctx, w, h, '#56656f', 0.14, 0.22, '#202b33');
      for (const x of [-0.38, 0.38]) {
        roundRect(ctx, x - 0.3, -0.44, 0.6, 0.9, 0.14); ctx.fillStyle = shade(col, 0.92); ctx.fill(); ctx.strokeStyle = shade(col, 0.45); ctx.lineWidth = 0.055; ctx.stroke();
        ctx.strokeStyle = '#c6d2da'; ctx.lineWidth = 0.07; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - 0.26, -0.3 + k * 0.2); ctx.lineTo(x + 0.26, -0.3 + k * 0.2); ctx.stroke(); }
        ctx.fillStyle = '#dfe8ee'; roundRect(ctx, x - 0.12, -0.74, 0.24, 0.3, 0.06); ctx.fill(); ctx.strokeStyle = '#6b7c88'; ctx.lineWidth = 0.035; ctx.stroke();
      }
      this._mtLamp(ctx, e, 0, 0.62, 0.075);
      return;
    }
    // 2×2 大型输电塔
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0.08, r * 0.78, r * 0.62, r * 0.22, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#788995'; ctx.lineWidth = 0.14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-0.34, r * 0.76); ctx.lineTo(0, -r * 0.32); ctx.lineTo(0.34, r * 0.76); ctx.stroke();
    ctx.strokeStyle = '#aab7c0'; ctx.lineWidth = 0.075; ctx.beginPath(); ctx.moveTo(-0.26, 0.34); ctx.lineTo(0.26, 0.34); ctx.moveTo(-0.18, -0.02); ctx.lineTo(0.18, -0.02); ctx.moveTo(-0.24, 0.32); ctx.lineTo(0.17, -0.02); ctx.moveTo(0.24, 0.32); ctx.lineTo(-0.17, -0.02); ctx.stroke();
    // 横担与绝缘子
    ctx.strokeStyle = '#aab7c1'; ctx.lineWidth = 0.11; ctx.beginPath(); ctx.moveTo(-r * 0.72, -r * 0.36); ctx.lineTo(r * 0.72, -r * 0.36); ctx.stroke();
    for (const x of [-r * 0.68, -r * 0.34, r * 0.34, r * 0.68]) { roundRect(ctx, x - 0.09, -r * 0.34, 0.18, 0.34, 0.06); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = shade(col, 0.5); ctx.lineWidth = 0.035; ctx.stroke(); ctx.fillStyle = '#ffe7a3'; ctx.beginPath(); ctx.arc(x, -r * 0.04, 0.07, 0, 6.28); ctx.fill(); }
    this._mtLamp(ctx, e, 0, -r * 0.68, 0.07);
  }
  _mtSilo(ctx, e, o, def, w, h) {
    const r = w / 2;
    // 发射台与同心环
    ctx.fillStyle = '#252f38'; ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#7c8e9b'; ctx.lineWidth = 0.12; ctx.stroke();
    ctx.strokeStyle = '#d9b651'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, 6.28); ctx.stroke();
    ctx.strokeStyle = 'rgba(160,190,210,.32)'; ctx.lineWidth = 0.055; for (const rr of [0.64, 0.46, 0.28]) { ctx.beginPath(); ctx.arc(0, 0, r * rr, 0, 6.28); ctx.stroke(); }
    // 四座勤务塔
    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; ctx.save(); ctx.translate(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48); ctx.rotate(a); roundRect(ctx, -0.28, -0.34, 0.72, 0.68, 0.1); ctx.fillStyle = '#596975'; ctx.fill(); ctx.strokeStyle = '#9babb6'; ctx.lineWidth = 0.05; ctx.stroke(); ctx.restore(); }
    // 火箭
    const p = Math.max(0, Math.min(1, (e.parts || 0) / 100));
    ctx.save(); ctx.translate(0, 0.12);
    ctx.fillStyle = '#dce6ed'; ctx.beginPath(); ctx.moveTo(0, -r * 0.84); ctx.quadraticCurveTo(r * 0.28, -r * 0.54, r * 0.26, r * 0.12); ctx.lineTo(r * 0.26, r * 0.56); ctx.lineTo(-r * 0.26, r * 0.56); ctx.lineTo(-r * 0.26, r * 0.12); ctx.quadraticCurveTo(-r * 0.28, -r * 0.54, 0, -r * 0.84); ctx.fill(); ctx.strokeStyle = '#73838f'; ctx.lineWidth = 0.06; ctx.stroke();
    ctx.fillStyle = '#e3664a'; ctx.beginPath(); ctx.moveTo(0, -r * 0.84); ctx.quadraticCurveTo(r * 0.18, -r * 0.62, r * 0.18, -r * 0.4); ctx.lineTo(-r * 0.18, -r * 0.4); ctx.quadraticCurveTo(-r * 0.18, -r * 0.62, 0, -r * 0.84); ctx.fill();
    roundRect(ctx, -r * 0.42, -r * 0.2, r * 0.84, r * 0.22, 0.08); ctx.fillStyle = '#9fb0bc'; ctx.fill(); ctx.strokeStyle = '#53636f'; ctx.lineWidth = 0.045; ctx.stroke();
    ctx.fillStyle = '#dce6ed'; ctx.beginPath(); ctx.moveTo(-r * 0.26, r * 0.2); ctx.lineTo(-r * 0.52, r * 0.68); ctx.lineTo(-r * 0.26, r * 0.62); ctx.fill(); ctx.beginPath(); ctx.moveTo(r * 0.26, r * 0.2); ctx.lineTo(r * 0.52, r * 0.68); ctx.lineTo(r * 0.26, r * 0.62); ctx.fill();
    ctx.fillStyle = '#364754'; ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.1, 0, 6.28); ctx.fill(); ctx.restore();
    // 进度环与灯
    ctx.strokeStyle = '#172129'; ctx.lineWidth = 0.16; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = '#ffb24a'; ctx.lineWidth = 0.16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, -Math.PI / 2, -Math.PI / 2 + 6.283 * p); ctx.stroke();
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283 + o.now * 0.15; ctx.fillStyle = k < Math.round(p * 12) ? '#ffe58a' : '#4e5c67'; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, 0.09, 0, 6.28); ctx.fill(); }
  }
  _mtStation(ctx, e, o, def, w, h) {
    // 5×5 货运着陆场
    this._mtFrame(ctx, w, h, '#5a6772', 0.14, 0.22, '#26323b');
    const r = w / 2;
    // 四角警示条
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.save(); ctx.translate(sx * (r - 0.42), sy * (h / 2 - 0.42)); ctx.rotate(sy * sx > 0 ? Math.PI / 4 : -Math.PI / 4);
      ctx.fillStyle = '#e0b73b'; ctx.fillRect(-0.3, -0.07, 0.6, 0.14); ctx.restore();
    }
    // 中央起降圈与货箱
    roundRect(ctx, -r * 0.78, -r * 0.74, r * 1.56, r * 1.48, 0.2); ctx.fillStyle = '#1d2931'; ctx.fill(); ctx.strokeStyle = '#8aa2b3'; ctx.lineWidth = 0.06; ctx.stroke();
    ctx.strokeStyle = '#e0b73b'; ctx.lineWidth = 0.09; ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, 6.28); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.lineTo(r * 0.2, 0); ctx.moveTo(0, -r * 0.2); ctx.lineTo(0, r * 0.2); ctx.stroke();
    // 货箱与固定扣
    roundRect(ctx, -0.65, -0.55, 1.3, 1.1, 0.12); ctx.fillStyle = '#b08c55'; ctx.fill(); ctx.strokeStyle = '#5a4528'; ctx.lineWidth = 0.06; ctx.stroke();
    ctx.strokeStyle = '#7a6038'; ctx.lineWidth = 0.055; for (const x of [-0.28, 0.28]) { ctx.beginPath(); ctx.moveTo(x, -0.52); ctx.lineTo(x, 0.52); ctx.stroke(); }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { ctx.fillStyle = '#6c7b86'; ctx.beginPath(); ctx.arc(sx * r * 0.56, sy * r * 0.5, 0.1, 0, 6.28); ctx.fill(); }
    this._mtLamp(ctx, e, r * 0.7, r * 0.7, 0.09);
  }
  _mtReactor(ctx, e, o, def, w, h) {
    const r = w / 2, burning = (e.burn || 0) > 0;
    this._mtFrame(ctx, w, h, '#5a6a74', 0.14, 0.26, '#1e2931');
    // 外围热管口
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; ctx.save(); ctx.translate(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); ctx.rotate(a); roundRect(ctx, -0.18, -0.16, 0.36, 0.32, 0.07); ctx.fillStyle = '#5f737f'; ctx.fill(); ctx.strokeStyle = '#a1b2bd'; ctx.lineWidth = 0.04; ctx.stroke(); ctx.restore(); }
    // 圆形安全壳
    const g = ctx.createRadialGradient(-r * 0.16, -r * 0.22, 0.05, 0, 0, r * 0.72);
    g.addColorStop(0, burning ? '#d8fff0' : '#85959e'); g.addColorStop(0.42, burning ? '#4fd99a' : '#465761'); g.addColorStop(1, burning ? '#175d47' : '#25313a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#172128'; ctx.lineWidth = 0.12; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.arc(0, 0, r * 0.48, 0, 6.283); ctx.stroke();
    // 控制棒
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.3; ctx.save(); ctx.translate(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38); ctx.rotate(a); ctx.fillStyle = burning ? '#bfffe0' : '#7d8d96'; roundRect(ctx, -0.14, -0.09, 0.28, 0.18, 0.05); ctx.fill(); ctx.restore(); }
    if (burning) { const pulse = 0.55 + 0.35 * Math.sin(o.now * 5); ctx.fillStyle = `rgba(120,255,190,${pulse})`; ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, 6.283); ctx.fill(); }
    this._mtLamp(ctx, e, r * 0.66, r * 0.66, 0.09, (e.inv?.['uranium-fuel-cell'] || 0) > 0);
  }
  _mtCentrifuge(ctx, e, o, def, w, h) {
    const r = w / 2, col = ITEMS['centrifuge']?.color || '#7bc6c9';
    this._mtFrame(ctx, w, h, '#506c77', 0.14, 0.28, '#1c2830');
    ctx.fillStyle = '#1f2c34'; ctx.beginPath(); ctx.arc(0, 0, r * 0.64, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#708591'; ctx.lineWidth = 0.075; ctx.stroke();
    ctx.save(); ctx.rotate(e.working && !o.lowQuality ? o.now * 3 : 0);
    ctx.strokeStyle = col; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.arc(0, 0, r * 0.43, 0, 6.28); ctx.stroke();
    ctx.fillStyle = col; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, 0.17, 0, 6.28); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#d5e1e8'; ctx.beginPath(); ctx.arc(0, 0, r * 0.13, 0, 6.28); ctx.fill();
    this._mtLamp(ctx, e, r * 0.66, -r * 0.66, 0.08);
  }
  _mtBeacon(ctx, e, o, def, w, h) {
    const r = w / 2, col = ITEMS['beacon']?.color || '#7ad0ff', on = (e.sat ?? 1) > 0.05 && (e.modules?.length > 0), pulse = on ? 0.5 + 0.5 * Math.sin(o.now * 4) : 0;
    this._mtFrame(ctx, w, h, '#4c6572', 0.14, 0.24, '#202c34');
    roundRect(ctx, -r * 0.36, -r * 0.45, r * 0.72, r * 1.02, 0.14); ctx.fillStyle = '#566772'; ctx.fill(); ctx.strokeStyle = '#9dafb9'; ctx.lineWidth = 0.05; ctx.stroke();
    // 模块槽
    for (let k = 0; k < 2; k++) { roundRect(ctx, -r * 0.24, r * 0.18 + k * 0.26, r * 0.48, 0.16, 0.05); ctx.fillStyle = k < (e.modules?.length || 0) ? '#7dd6ff' : '#33454f'; ctx.fill(); }
    ctx.fillStyle = on ? `rgba(130,220,255,${0.45 + pulse * 0.5})` : '#5c6d78'; ctx.beginPath(); ctx.arc(0, -r * 0.56, r * 0.24, 0, 6.283); ctx.fill();
    if (on) { ctx.strokeStyle = `rgba(130,220,255,${0.24 + pulse * 0.28})`; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.arc(0, -r * 0.56, r * 0.44 + pulse * 0.08, 0, 6.283); ctx.stroke(); }
  }
  _mtWarehouse(ctx, e, o, def, w, h) {
    const r = w / 2;
    this._mtFrame(ctx, w, h, '#6d6558', 0.12, 0.22, '#2d3033');
    // 屋顶波纹
    for (let k = 0; k < 8; k++) { ctx.strokeStyle = k % 2 ? 'rgba(255,255,255,.08)' : 'rgba(20,22,24,.25)'; ctx.lineWidth = 0.045; ctx.beginPath(); ctx.moveTo(-r + 0.34 + k * (w - 0.68) / 8, -r + 0.24); ctx.lineTo(-r + 0.34 + k * (w - 0.68) / 8, r - 0.24); ctx.stroke(); }
    // 中央卷帘门
    roundRect(ctx, -r * 0.52, -r * 0.12, r * 1.04, r * 0.92, 0.1); ctx.fillStyle = '#252f36'; ctx.fill(); ctx.strokeStyle = '#a69478'; ctx.lineWidth = 0.06; ctx.stroke();
    for (let k = 0; k < 6; k++) { ctx.strokeStyle = 'rgba(200,210,216,.28)'; ctx.lineWidth = 0.045; ctx.beginPath(); ctx.moveTo(-r * 0.46, -r * 0.04 + k * r * 0.15); ctx.lineTo(r * 0.46, -r * 0.04 + k * r * 0.15); ctx.stroke(); }
    // 两侧装卸口与警示灯
    for (const sx of [-1, 1]) { roundRect(ctx, sx * r * 0.72 - 0.22, -r * 0.42, 0.44, 0.44, 0.07); ctx.fillStyle = '#34434c'; ctx.fill(); ctx.strokeStyle = '#9eacb6'; ctx.lineWidth = 0.045; ctx.stroke(); }
    this._mtLamp(ctx, e, -r * 0.82, r * 0.8, 0.075);
    this._mtLamp(ctx, e, r * 0.82, r * 0.8, 0.075);
  }

  // ── 实体绘制分发 ─────────────────────────────────────────
  drawEntity(ctx, e, o, opts = {}) {
    const def = BUILDINGS[e.type];
    if (!def) return;
    const draw = def.draw;
    const fp = fpo(e);
    const fw = fp.w, fh = fp.h;
    // 多格建筑统一按实际占格原生绘制，避免把单格图标整体拉伸导致比例失真
    if (draw !== 'splitter' && (fw > 1 || fh > 1)) {
      if (this.drawNativeMulti(ctx, e, o, def, fp, opts)) return;
    }
    ctx.save();
    // 兜底：未单独适配的多格建筑仍保留旧的放大路径
    // 分流器按 2×1 专门绘制自身外形，不走统一拉伸
    if (draw !== 'splitter' && (fw > 1 || fh > 1)) {
      ctx.translate(e.x + fw / 2, e.y + fh / 2);
      ctx.scale(fw, fh);
      ctx.translate(-(e.x + 0.5), -(e.y + 0.5));
    }
    const cx = e.x + 0.5, cy = e.y + 0.5;
    // 工作方块与锅炉/换热器/蒸汽机等随朝向整体旋转
    if (VISUAL_ROTATE_DRAWS.has(draw)) {
      const rot = ((((Number(e.dir) || 0) % 4) + 4) % 4);
      if (rot) { ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 2); ctx.translate(-cx, -cy); }
    }
    // 阴影
    if (!opts.noShadow && draw !== 'rail') { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(cx + 0.06, cy + 0.1, 0.4, 0.27, 0, 0, 6.283); ctx.fill(); }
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
      case 'solarBig': this.drawSolar(ctx, e, o, true); break;
      case 'wind': this.drawWindTurbine(ctx, e, o); break;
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
    ctx.restore();
  }

  drawBeltItems(ctx, e, o, frontOnly = false) {
    const items = e.items;
    if (!items || !items.length) return;
    const turn = normalizeBeltTurn(e.beltTurn);
    const s = BELT_ITEM_SIZE;
    const move = (Number(BUILDINGS[e.type]?.speed) || 1.875) * (Number(o?.snapAge) || 0);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const l = it.l === 1 ? 1 : 0;
      const pt = beltLanePoint(turn, l, beltVisualP(items, i, move));
      const icon = beltItemSprite(it.it);
      const ang = Math.atan2(pt.ty, pt.tx);
      if (icon) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        if (ang) ctx.rotate(ang);
        ctx.drawImage(icon, -s / 2, -s / 2, s, s);
        ctx.restore();
      }
      if (it.n > 1) {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 0.2px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(String(it.n), pt.x + 0.09, pt.y + 0.17);
      }
    }
  }
  drawBelt(ctx, e, o) {
    const def = BUILDINGS[e.type];
    const itemId = def?.item || 'transport-belt';
    const turn = normalizeBeltTurn(e.beltTurn);
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5); ctx.rotate(e.dir * Math.PI / 2);
    const phase = beltAnimPhase(def, o.now, o.lowQuality);
    if (turn) drawBeltCurveLocal(ctx, itemId, turn, phase);
    else {
      const tile = beltTileSprite(itemId, phase);
      if (tile) ctx.drawImage(tile, -0.5, -0.5, 1, 1);
    }
    this.drawBeltItems(ctx, e, o);
    ctx.restore();
  }
  // 满带高速绘制：底座使用屏幕像素级 1:1 贴图，物品按颜色合批为少量填充路径（调用方已切到设备像素坐标）
  drawBeltsFast(ctx, ents, minX, maxX, minY, maxY, Wpx, Hpx, dpr, now, lq, o) {
    const belts = this._fastBelts || (this._fastBelts = []);
    belts.length = 0;
    for (const e of ents) {
      if (e.type !== 'belt' || e.ghost) continue;
      if (e.x < minX - 2.5 || e.x > maxX + 2.5 || e.y < minY - 2.5 || e.y > maxY + 2.5) continue;
      belts.push(e);
    }
    if (!belts.length) return;
    const g = this.game;
    const scalePx = TILE * g.zoom * dpr;
    const size = Math.max(8, Math.ceil(scalePx));
    const halfWpx = Wpx * dpr / 2, halfHpx = Hpx * dpr / 2;
    const camx = g.camera.x, camy = g.camera.y;
    // 相位按传送带档位速度分别计算（传送带 / 高速 / 极速）；复用对象避免每帧新建
    const phaseCache = this._beltPhaseCache || (this._beltPhaseCache = Object.create(null));
    for (const k in phaseCache) delete phaseCache[k];
    const phaseForDef = def => {
      const itemId = def?.item || 'transport-belt';
      let ph = phaseCache[itemId];
      if (ph === undefined) ph = phaseCache[itemId] = beltAnimPhase(def, now, lq);
      return ph;
    };
    // 底座：直接按设备像素 1:1 贴图，避免逐格 save/rotate/缩放的栅格化成本
    for (const e of belts) {
      const def = BUILDINGS[e.type];
      const itemId = def?.item || 'transport-belt';
      const dir = ((e.dir % 4) + 4) % 4;
      const turn = normalizeBeltTurn(e.beltTurn);
      const spr = beltPixelSprite(itemId, dir, turn, phaseForDef(def), size);
      if (!spr) continue;
      const x = Math.round(halfWpx + (e.x - camx) * scalePx);
      const y = Math.round(halfHpx + (e.y - camy) * scalePx);
      ctx.drawImage(spr, x, y);
    }
    // 物品：阴影 / 高光各合批一次，主色按物品颜色分组填充
    const groups = this._beltItemGroups;
    for (const arr of groups.values()) arr.length = 0;
    const shadow = this._beltItemShadow; shadow.length = 0;
    const hi = this._beltItemHi; hi.length = 0;
    const texts = this._beltItemText; texts.length = 0;
    const itemPx = Math.max(3, Math.round(scalePx * BELT_ITEM_SIZE));
    const hiOff = Math.max(1, Math.round(itemPx * 0.16));
    let hasItems = false;
    const curve = this._beltCurveItems || (this._beltCurveItems = []);
    curve.length = 0;
    for (const e of belts) {
      const items = e.items;
      if (!items || !items.length) continue;
      const dir = ((e.dir % 4) + 4) % 4;
      const turn = normalizeBeltTurn(e.beltTurn);
      const move = (Number(BUILDINGS[e.type]?.speed) || 1.875) * (Number(o?.snapAge) || 0);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const vp = beltVisualP(items, i, move);
        let wx, wy;
        if (turn) {
          const lp = beltLanePoint(turn, it.l === 1 ? 1 : 0, vp);
          const wp = beltLocalToWorld(e, lp.x, lp.y);
          wx = wp.x; wy = wp.y;
          const cx = halfWpx + (wx - camx) * scalePx;
          const cy = halfHpx + (wy - camy) * scalePx;
          curve.push(cx, cy, dir * Math.PI / 2 + Math.atan2(lp.ty, lp.tx), ITEM_COLORS[it.it] || '#aab4bd', it.n);
          hasItems = true;
          continue;
        }
        const off = it.l === 1 ? BELT_LANE_OFFSET : -BELT_LANE_OFFSET;
        if (dir === 0) { wx = e.x + vp; wy = e.y + 0.5 + off; }
        else if (dir === 1) { wx = e.x + 0.5 - off; wy = e.y + vp; }
        else if (dir === 2) { wx = e.x + 1 - vp; wy = e.y + 0.5 - off; }
        else { wx = e.x + 0.5 + off; wy = e.y + 1 - vp; }
        const cx = halfWpx + (wx - camx) * scalePx;
        const cy = halfHpx + (wy - camy) * scalePx;
        const x = Math.round(cx - itemPx / 2), y = Math.round(cy - itemPx / 2);
        hasItems = true;
        shadow.push(x + 1, y + 1);
        hi.push(x + hiOff, y + hiOff);
        const col = ITEM_COLORS[it.it] || '#aab4bd';
        let arr = groups.get(col);
        if (!arr) { arr = []; groups.set(col, arr); }
        arr.push(x, y);
        if (it.n > 1) texts.push(x + itemPx * 0.78, y + itemPx * 0.92, it.n);
      }
    }
    if (!hasItems) return;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    for (let i = 0; i < shadow.length; i += 2) ctx.rect(shadow[i], shadow[i + 1], itemPx, itemPx);
    ctx.fill();
    for (const [col, arr] of groups) {
      if (!arr.length) continue;
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i < arr.length; i += 2) ctx.rect(arr[i], arr[i + 1], itemPx, itemPx);
      ctx.fill();
    }
    const hiW = Math.max(1, Math.round(itemPx * 0.4)), hiH = Math.max(1, Math.round(itemPx * 0.28));
    ctx.fillStyle = 'rgba(255,255,255,.32)';
    ctx.beginPath();
    for (let i = 0; i < hi.length; i += 2) ctx.rect(hi[i], hi[i + 1], hiW, hiH);
    ctx.fill();
    if (texts.length) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.max(8, Math.round(itemPx * 0.68)) + 'px sans-serif'; ctx.textAlign = 'center';
      for (let i = 0; i < texts.length; i += 3) ctx.fillText(String(texts[i + 2]), texts[i], texts[i + 1]);
    }
    // 弯道物品逐件旋转到当前切线方向（通常数量少，保持与普通绘制一致的朝向）
    if (curve.length) {
      const half = itemPx / 2;
      for (let i = 0; i < curve.length; i += 5) {
        const cx = curve[i], cy = curve[i + 1], ang = curve[i + 2], col = curve[i + 3], n = curve[i + 4];
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-half + 1, -half + 1, itemPx, itemPx);
        ctx.fillStyle = col; ctx.fillRect(-half, -half, itemPx, itemPx);
        ctx.fillStyle = 'rgba(255,255,255,.32)'; ctx.fillRect(-half + hiOff, -half + hiOff, hiW, hiH);
        ctx.restore();
        if (n > 1) {
          ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.max(8, Math.round(itemPx * 0.68)) + 'px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(String(n), cx + itemPx * 0.78, cy + itemPx * 0.92);
        }
      }
    }
  }
  drawUnderground(ctx, e, o) {
    const def = BUILDINGS[e.type];
    const col = ITEMS['underground-belt']?.color || '#b08c2f';
    ctx.save(); ctx.translate(e.x + 0.5, e.y + 0.5); ctx.rotate(e.dir * Math.PI / 2);
    // 与普通传送带一致的双轨底座
    drawBeltBaseLocal(ctx, def?.item || 'underground-belt', beltAnimPhase(def, o.now, o.lowQuality));
    // 入口/出口罩（覆盖在轨道上方）
    ctx.fillStyle = col; ctx.beginPath();
    if (e.role === 'entry') { ctx.moveTo(-0.38, -0.32); ctx.quadraticCurveTo(0.12, -0.35, 0.14, 0); ctx.quadraticCurveTo(0.12, 0.35, -0.38, 0.32); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#161b20'; ctx.beginPath(); ctx.ellipse(0.02, 0, 0.09, 0.235, 0, 0, 6.28); ctx.fill(); }
    else { ctx.moveTo(0.38, -0.32); ctx.quadraticCurveTo(-0.12, -0.35, -0.14, 0); ctx.quadraticCurveTo(-0.12, 0.35, 0.38, 0.32); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#161b20'; ctx.beginPath(); ctx.ellipse(0.08, 0, 0.11, 0.235, 0, 0, 6.28); ctx.fill(); }
    ctx.strokeStyle = '#e0bd59'; ctx.lineWidth = 0.045; ctx.beginPath(); if (e.role === 'entry') { ctx.moveTo(-0.25, -0.12); ctx.lineTo(-0.1, 0); ctx.lineTo(-0.25, 0.12); } else { ctx.moveTo(0.18, -0.12); ctx.lineTo(0.32, 0); ctx.lineTo(0.18, 0.12); } ctx.stroke();
    this.drawBeltItems(ctx, e, o);
    ctx.restore();
  }
  drawSplitter(ctx, e, o) {
    const def = BUILDINGS[e.type] || {};
    const fp = fpo(e);
    const base = footprintOf({ type: e.type, dir: 0 });
    const len = Math.max(1, base.w), wid = Math.max(1, base.h);
    ctx.save(); ctx.translate(e.x + fp.w / 2, e.y + fp.h / 2); ctx.rotate(e.dir * Math.PI / 2);
    // 2×1 双轨底座：沿行进方向铺两格传送带贴图
    const phase = beltAnimPhase(def, o.now, o.lowQuality);
    for (let i = 0; i < len; i++) {
      ctx.save(); ctx.translate(-len / 2 + 0.5 + i, 0);
      drawBeltBaseLocal(ctx, def.item || 'splitter', phase);
      ctx.restore();
    }
    const rawMask = Number(e.splitterOutputs);
    const mask = (Number.isInteger(rawMask) && rawMask >= 1 && rawMask <= 7) ? rawMask : 5;
    const off = (o.lowQuality ? 0 : (o.now * 1.4) % 0.24);
    const fx = len / 2 - 0.5; // 前进方向的端部格中心
    // 分流器中央分拣机构与侧向护栏
    roundRect(ctx, -0.12, -wid * 0.34, 0.24, wid * 0.68, 0.06); ctx.fillStyle = '#3a444d'; ctx.fill(); ctx.strokeStyle = '#5d6c79'; ctx.lineWidth = 0.03; ctx.stroke();
    ctx.fillStyle = '#d2b14c'; ctx.beginPath(); ctx.arc(fx, 0, 0.09, 0, 6.28); ctx.fill();
    // 前 / 左 / 右 出口箭头
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (mask & 1) {
      ctx.strokeStyle = '#d2b14c'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(fx + 0.08, 0); ctx.lineTo(len / 2, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(len / 2 - 0.07, -0.085); ctx.lineTo(len / 2 + 0.03, 0); ctx.lineTo(len / 2 - 0.07, 0.085); ctx.stroke();
    }
    for (const [bit, side] of [[2, -1], [4, 1]]) {
      if (!(mask & bit)) continue;
      const y0 = side * 0.1, y1 = side * (wid / 2 - 0.02);
      ctx.strokeStyle = '#d2b14c'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(fx, y0); ctx.lineTo(fx, y1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx - 0.085, y1 - side * 0.07); ctx.lineTo(fx, y1 + side * 0.03); ctx.lineTo(fx + 0.085, y1 - side * 0.07); ctx.stroke();
      ctx.strokeStyle = '#f0d878'; ctx.lineWidth = 0.042; ctx.beginPath();
      ctx.moveTo(fx - 0.06, side * (0.22 + off)); ctx.lineTo(fx, side * (0.3 + off)); ctx.lineTo(fx + 0.06, side * (0.22 + off)); ctx.stroke();
    }
    const filter = e.splitterFilter && ITEMS[e.splitterFilter] && !ITEMS[e.splitterFilter].fluid ? e.splitterFilter : '';
    if (filter) {
      ctx.fillStyle = ITEMS[filter].color || '#ffffff';
      ctx.beginPath(); ctx.arc(fx, 0, 0.055, 0, 6.28); ctx.fill();
    }
    ctx.save(); ctx.scale(len, wid); this.drawBeltItems(ctx, e, o); ctx.restore();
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
    const k = this.smoothInserter(e, o).k;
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
  drawSolar(ctx, e, o, big = false) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.12);
    if (big) {
      roundRect(ctx, -0.49, -0.45, 0.98, 0.9, 0.06); ctx.fillStyle = '#243b5e'; ctx.fill(); ctx.strokeStyle = '#a9c9e8'; ctx.lineWidth = 0.045; ctx.stroke();
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
        const px = -0.43 + c * 0.45, py = -0.39 + r * 0.42;
        const g = ctx.createLinearGradient(px, py, px + 0.4, py + 0.37); g.addColorStop(0, '#73b5f4'); g.addColorStop(1, '#183b73');
        roundRect(ctx, px, py, 0.41, 0.37, 0.035); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(200,230,255,.45)'; ctx.lineWidth = 0.022; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.moveTo(px + 0.04, py + 0.03); ctx.lineTo(px + 0.22, py + 0.03); ctx.lineTo(px + 0.12, py + 0.34); ctx.lineTo(px + 0.04, py + 0.34); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = e.produced > 0 ? '#ffe77a' : '#456'; ctx.beginPath(); ctx.arc(0.42, 0.4, 0.055, 0, 6.28); ctx.fill();
    } else {
      roundRect(ctx, -0.45, -0.38, 0.9, 0.76, 0.06); const g = ctx.createLinearGradient(-0.4, -0.35, 0.4, 0.35); g.addColorStop(0, '#5a9ce2'); g.addColorStop(1, '#1c447f'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#b3d2ef'; ctx.lineWidth = 0.045; ctx.stroke();
      ctx.strokeStyle = 'rgba(200,230,255,.3)'; ctx.lineWidth = 0.025; for (const x of [-0.15, 0.15]) { ctx.beginPath(); ctx.moveTo(x, -0.36); ctx.lineTo(x, 0.36); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-0.43, 0); ctx.lineTo(0.43, 0); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(-0.4, -0.34); ctx.lineTo(-0.05, -0.34); ctx.lineTo(-0.28, 0.34); ctx.lineTo(-0.42, 0.34); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  drawWindTurbine(ctx, e, o) {
    const cx = e.x + 0.5, cy = e.y + 0.5;
    const spin = (e.produced || 0) > 0 ? o.now * 2.6 + e.x * 0.7 + e.y * 0.3 : 0.45;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#4d5a63'; roundRect(ctx, -0.24, 0.32, 0.48, 0.14, 0.05); ctx.fill();
    ctx.strokeStyle = '#c8d4dc'; ctx.lineWidth = 0.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0.34); ctx.lineTo(0, -0.12); ctx.stroke();
    ctx.fillStyle = '#8fa0ac'; ctx.beginPath(); ctx.arc(0, -0.12, 0.095, 0, 6.28); ctx.fill();
    ctx.save(); ctx.translate(0, -0.12); ctx.rotate(spin);
    for (let k = 0; k < 3; k++) {
      ctx.rotate(Math.PI * 2 / 3);
      ctx.beginPath(); ctx.moveTo(0, -0.03); ctx.lineTo(0.075, -0.44); ctx.lineTo(0.015, -0.48); ctx.lineTo(-0.045, -0.06); ctx.closePath();
      ctx.fillStyle = k === 0 ? '#eef8fb' : '#c5e8ec'; ctx.fill(); ctx.strokeStyle = '#6d9aa3'; ctx.lineWidth = 0.02; ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = e.produced > 0 ? '#7bf0a0' : '#5a4c45'; ctx.beginPath(); ctx.arc(0.27, 0.35, 0.055, 0, 6.28); ctx.fill();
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
    if (e.working && !o.lowQuality) { ctx.save(); ctx.translate(0.03, 0); ctx.rotate(o.now * 4 + e.id); ctx.fillStyle = '#d6dde2'; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; ctx.lineTo(Math.cos(a) * 0.25, Math.sin(a) * 0.25); ctx.lineTo(Math.cos(a + 0.5) * 0.1, Math.sin(a + 0.5) * 0.1); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#5d6973'; ctx.lineWidth = 0.03; ctx.stroke(); ctx.restore(); }
    else { ctx.fillStyle = '#c9d2d9'; ctx.beginPath(); ctx.arc(0.03, 0, 0.17, 0, 6.28); ctx.fill(); }
    // 输出方向箭头
    ctx.fillStyle = '#e8c65a'; ctx.beginPath(); ctx.moveTo(0.34, -0.12); ctx.lineTo(0.49, 0); ctx.lineTo(0.34, 0.12); ctx.fill();
    // 状态灯与燃料
    ctx.fillStyle = e.working ? '#7ce38a' : '#7a4a3a'; ctx.beginPath(); ctx.arc(-0.3, -0.3, 0.06, 0, 6.28); ctx.fill();
    if (def.burner) { ctx.fillStyle = '#231f1b'; ctx.fillRect(-0.3, 0.3, 0.5, 0.07); ctx.fillStyle = '#ffb24a'; ctx.fillRect(-0.3, 0.3, 0.5 * Math.min(1, (e.fuel || 0) / (e.fuelMax || 1)), 0.07); }
    if (e.progress > 0) { ctx.fillStyle = '#7ce38a'; ctx.fillRect(-0.42, -0.48, 0.84 * this.visualProgress(e, o, 1), 0.05); }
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
      const ang = o.lowQuality ? -0.35 : -0.35 + Math.sin(o.now * 2.4 + e.id) * 0.13;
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
      const flick = o.lowQuality ? 0.9 : 0.85 + Math.sin(o.now * 13 + e.id) * 0.15;
      const fg = ctx.createRadialGradient(0, 0.2, 0.01, 0, 0.2, 0.25 * flick); fg.addColorStop(0, '#fff4b0'); fg.addColorStop(0.45, '#ff9a3a'); fg.addColorStop(1, 'rgba(255,80,10,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0.2, 0.26, 0, 6.28); ctx.fill();
    } else { ctx.fillStyle = '#46342b'; ctx.beginPath(); ctx.arc(0, 0.18, 0.08, 0, 6.28); ctx.fill(); }
    // 烟囱
    roundRect(ctx, 0.18, -0.5, 0.14, 0.25, 0.03); ctx.fillStyle = shade(col, 0.55); ctx.fill(); ctx.strokeStyle = shade(col, 0.35); ctx.lineWidth = 0.03; ctx.stroke();
    // 配方与进度条
    this.drawRecipeBadge(ctx, e, -0.3, -0.3, 0.22);
    if (e.progress > 0 && e.recipe) { const r = RECIPES[e.recipe]; const p = Math.min(1, this.visualProgress(e, o, r.time) / r.time); ctx.fillStyle = '#1d252c'; ctx.fillRect(-0.38, 0.39, 0.76, 0.06); ctx.fillStyle = def.id === 'electric-furnace' ? '#69c6ff' : '#ffc14d'; ctx.fillRect(-0.38, 0.39, 0.76 * p, 0.06); }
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
    const rot = e.working && !o.lowQuality ? o.now * 1.6 : 0;
    ctx.save(); ctx.translate(0.0, -0.06); ctx.rotate(rot);
    ctx.strokeStyle = '#d6c06c'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.arc(0, 0, 0.15, 0, 6.28); ctx.stroke();
    ctx.strokeStyle = '#d6c06c'; ctx.lineWidth = 0.06; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.17, Math.sin(a) * 0.17); ctx.lineTo(Math.cos(a) * 0.25, Math.sin(a) * 0.25); ctx.stroke(); }
    ctx.fillStyle = '#e5d386'; ctx.beginPath(); ctx.arc(0, 0, 0.06, 0, 6.28); ctx.fill(); ctx.restore();
    // 顶部状态条
    ctx.fillStyle = e.working ? '#7ce38a' : '#776a55'; ctx.beginPath(); ctx.arc(-0.32, -0.32, 0.055, 0, 6.28); ctx.fill();
    ctx.fillStyle = (e.sat ?? 1) > 0.05 ? '#5fc6ff' : '#6b4a3c'; ctx.beginPath(); ctx.arc(0.32, -0.32, 0.055, 0, 6.28); ctx.fill();
    // 配方角标
    if (e.recipe) { const res = RECIPES[e.recipe].results[0]; ctx.save(); ctx.translate(0, 0.12); ctx.fillStyle = ITEM_COLORS[res?.item] || '#ccd'; roundRect(ctx, -0.13, -0.13, 0.26, 0.26, 0.05); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 0.025; ctx.stroke(); ctx.restore(); }
    if (e.recipe && e.progress > 0) { const rt = RECIPES[e.recipe].time; const p = Math.min(1, this.visualProgress(e, o, rt) / rt); ctx.fillStyle = '#1b232b'; roundRect(ctx, -0.36, 0.37, 0.72, 0.075, 0.03); ctx.fill(); ctx.fillStyle = '#6fd88a'; roundRect(ctx, -0.36, 0.37, 0.72 * p, 0.075, 0.03); ctx.fill(); }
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
    if (e.working) { ctx.fillStyle = o.lowQuality ? 'rgba(255,150,60,.65)' : `rgba(255,150,60,${0.55 + Math.sin(o.now * 8) * 0.25})`; ctx.beginPath(); ctx.arc(0.28, 0.08, 0.06, 0, 6.28); ctx.fill(); }
    if (e.recipe && e.progress > 0) { const rt = RECIPES[e.recipe].time; const p = Math.min(1, this.visualProgress(e, o, rt) / rt); ctx.fillStyle = '#16202a'; roundRect(ctx, -0.4, 0.36, 0.8, 0.07, 0.03); ctx.fill(); ctx.fillStyle = '#c984ff'; roundRect(ctx, -0.4, 0.36, 0.8 * p, 0.07, 0.03); ctx.fill(); }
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
    if (e.recipe && e.progress > 0) { const rt = RECIPES[e.recipe].time; const p = Math.min(1, this.visualProgress(e, o, rt) / rt); ctx.fillStyle = '#1a222b'; roundRect(ctx, -0.38, 0.38, 0.76, 0.065, 0.03); ctx.fill(); ctx.fillStyle = '#6fd88a'; roundRect(ctx, -0.38, 0.38, 0.76 * p, 0.065, 0.03); ctx.fill(); }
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
    if (e.progress > 0) { ctx.strokeStyle = '#7ee0a0'; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.arc(0, 0.02, 0.3, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, this.visualProgress(e, o, 5) / 5)); ctx.stroke(); }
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
      ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 0.055; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-0.08, -0.08); ctx.lineTo(0.08, 0.08); ctx.moveTo(0.08, -0.08); ctx.lineTo(-0.08, 0.08); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 0.02; ctx.stroke();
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
        if (e.state === 'moving' && (e.fuel || 0) > 0 && !o.lowQuality) {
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
    ctx.fillStyle = b.kind === 'build' ? '#f1c45a' : b.kind === 'resupply' ? '#ffb24a' : '#69b7ff'; ctx.beginPath(); ctx.arc(0, 0, 0.17, 0, 6.28); ctx.fill(); ctx.strokeStyle = '#1f2830'; ctx.lineWidth = 0.035; ctx.stroke();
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
    const tier = Math.max(0, Math.min(3, en.tier || 0));
    const sc = en.scale || [0.78, 0.95, 1.12, 1.35][tier];
    const palettes = [
      { body: ['#c28a64', '#8f5a45', '#4b2a22'], head: '#9d624b', leg: '#5a3a31', ridge: 'rgba(255,220,180,.3)' },
      { body: ['#b8754a', '#7d482d', '#431f16'], head: '#a0603d', leg: '#59321f', ridge: 'rgba(255,190,140,.3)' },
      { body: ['#7b8fa6', '#405a76', '#1d3044'], head: '#60758f', leg: '#2f4052', ridge: 'rgba(190,225,255,.32)' },
      { body: ['#587b44', '#2e4a2c', '#122113'], head: '#4b6e3d', leg: '#283d22', ridge: 'rgba(200,255,170,.3)' }
    ];
    const pal = palettes[tier];
    ctx.save(); ctx.translate(x, y); ctx.rotate(en.dir || 0); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.05, 0.14, 0.34, 0.19, 0, 0, 6.28); ctx.fill();
    // 腿
    ctx.strokeStyle = pal.leg; ctx.lineWidth = 0.06; ctx.lineCap = 'round';
    const legPh = Math.sin(o.now * 12 + en.id * 2) * 0.08;
    for (const [lx, side] of [[0.12, 1], [0.02, 1], [-0.08, 1], [0.12, -1], [0.02, -1], [-0.08, -1]]) { ctx.beginPath(); ctx.moveTo(lx, side * 0.12); ctx.lineTo(lx + legPh * side, side * 0.34); ctx.stroke(); }
    // 身体
    const g = ctx.createRadialGradient(-0.08, -0.1, 0.03, 0, 0, 0.36); g.addColorStop(0, pal.body[0]); g.addColorStop(0.6, pal.body[1]); g.addColorStop(1, pal.body[2]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 0.34, 0.23, 0, 0, 6.28); ctx.fill(); ctx.strokeStyle = pal.body[2]; ctx.lineWidth = 0.04; ctx.stroke();
    // 背部甲纹；大型/巨型再画一排背刺
    ctx.strokeStyle = pal.ridge; ctx.lineWidth = 0.03; for (const bx of [-0.14, -0.02, 0.1]) { ctx.beginPath(); ctx.moveTo(bx, -0.15); ctx.lineTo(bx - 0.05, 0.15); ctx.stroke(); }
    if (tier >= 2) {
      ctx.fillStyle = pal.body[2];
      for (const bx of [-0.2, -0.06, 0.08]) { ctx.beginPath(); ctx.moveTo(bx, -0.17); ctx.lineTo(bx - 0.03, -0.31); ctx.lineTo(bx + 0.07, -0.19); ctx.closePath(); ctx.fill(); }
    }
    // 头与颚
    ctx.fillStyle = pal.head; ctx.beginPath(); ctx.ellipse(0.3, 0, 0.16, 0.15, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#2d1815'; ctx.beginPath(); ctx.moveTo(0.38, -0.1); ctx.lineTo(0.56, -0.04); ctx.lineTo(0.4, -0.01); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.38, 0.1); ctx.lineTo(0.56, 0.04); ctx.lineTo(0.4, 0.01); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe37a'; ctx.beginPath(); ctx.arc(0.32, -0.07, 0.032, 0, 6.28); ctx.arc(0.32, 0.07, 0.032, 0, 6.28); ctx.fill();
    ctx.restore();
    if (en.hp < en.maxHp) { const bw = 0.6 * Math.max(0.8, sc); ctx.fillStyle = '#1b1416'; ctx.fillRect(x - bw / 2, y - 0.44 - (sc - 1) * 0.2, bw, 0.06); ctx.fillStyle = '#ff8a66'; ctx.fillRect(x - bw / 2, y - 0.44 - (sc - 1) * 0.2, bw * Math.max(0, en.hp / en.maxHp), 0.06); }
  }
  drawSpitter(ctx, en, o) {
    const x = en.x, y = en.y;
    const tier = Math.max(0, Math.min(3, en.tier || 0));
    const sc = en.scale || [0.78, 0.92, 1.08, 1.28][tier];
    const sacPalettes = [
      ['#e7ff9e', '#9bd94e', '#5c8d35', '#2e4723'],
      ['#f0ffb4', '#b4d94e', '#718d36', '#38451d'],
      ['#c8ffe4', '#63d6a8', '#2f7a61', '#1b4036'],
      ['#e4ffd0', '#82df66', '#377f3c', '#1c4a25']
    ];
    const sp = sacPalettes[tier], legCol = ['#3f5937', '#4e5c32', '#345e56', '#2d5934'][tier], headCol = ['#4b6b3a', '#5f6f38', '#3a7064', '#3d6f3d'][tier];
    ctx.save(); ctx.translate(x, y); ctx.rotate(en.dir || 0); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.06, 0.15, 0.4, 0.21, 0, 0, 6.28); ctx.fill();
    // 细长的节肢
    ctx.strokeStyle = legCol; ctx.lineWidth = 0.055; ctx.lineCap = 'round';
    const legPh = Math.sin(o.now * 9 + en.id * 2) * 0.06;
    for (const [lx, side] of [[0.22, 1], [0.1, 1], [-0.04, 1], [0.22, -1], [0.1, -1], [-0.04, -1]]) {
      ctx.beginPath(); ctx.moveTo(lx, side * 0.12); ctx.lineTo(lx + 0.05 + legPh * side, side * 0.27); ctx.lineTo(lx - 0.02 + legPh * side, side * 0.4); ctx.stroke();
    }
    // 鼓起的酸液囊（随呼吸脉动）
    const pulse = 1 + Math.sin(o.now * 5 + en.id) * 0.07;
    const sac = ctx.createRadialGradient(-0.12, -0.08, 0.02, -0.08, 0, 0.34);
    sac.addColorStop(0, sp[0]); sac.addColorStop(0.5, sp[1]); sac.addColorStop(0.85, sp[2]); sac.addColorStop(1, sp[3]);
    ctx.fillStyle = sac; ctx.beginPath(); ctx.ellipse(-0.1, 0, 0.3 * pulse, 0.25 * pulse, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = sp[3]; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,225,.4)'; ctx.beginPath(); ctx.ellipse(-0.16, -0.08, 0.09, 0.045, -0.4, 0, 6.28); ctx.fill();
    // 背部尖刺
    ctx.fillStyle = sp[3];
    for (const bx of [-0.22, -0.1, 0.02]) { ctx.beginPath(); ctx.moveTo(bx, -0.16); ctx.lineTo(bx - 0.03, -0.28); ctx.lineTo(bx + 0.06, -0.18); ctx.closePath(); ctx.fill(); }
    if (tier >= 2) {
      for (const bx of [-0.2, -0.06]) { ctx.beginPath(); ctx.moveTo(bx, 0.16); ctx.lineTo(bx - 0.03, 0.28); ctx.lineTo(bx + 0.06, 0.18); ctx.closePath(); ctx.fill(); }
    }
    // 深色头甲与喷吐口
    ctx.fillStyle = headCol; ctx.beginPath(); ctx.ellipse(0.27, 0, 0.17, 0.14, 0, 0, 6.28); ctx.fill(); ctx.strokeStyle = sp[3]; ctx.lineWidth = 0.03; ctx.stroke();
    ctx.fillStyle = sp[3]; ctx.beginPath(); ctx.moveTo(0.38, -0.08); ctx.lineTo(0.58, 0); ctx.lineTo(0.38, 0.08); ctx.closePath(); ctx.fill();
    const glow = 0.6 + 0.4 * Math.sin(o.now * 7 + en.id * 1.7);
    ctx.fillStyle = `rgba(190,255,90,${0.55 + glow * 0.4})`; ctx.beginPath(); ctx.arc(0.43, 0, 0.055, 0, 6.28); ctx.fill();
    ctx.fillStyle = sp[0]; ctx.beginPath(); ctx.arc(0.3, -0.075, 0.03, 0, 6.28); ctx.arc(0.3, 0.075, 0.03, 0, 6.28); ctx.fill();
    ctx.restore();
    if (en.hp < en.maxHp) { const bw = 0.6 * Math.max(0.8, sc); ctx.fillStyle = '#141a12'; ctx.fillRect(x - bw / 2, y - 0.46 - (sc - 1) * 0.18, bw, 0.06); ctx.fillStyle = '#b6e85c'; ctx.fillRect(x - bw / 2, y - 0.46 - (sc - 1) * 0.18, bw * Math.max(0, en.hp / en.maxHp), 0.06); }
  }
  drawWorm(ctx, w, o) {
    const x = w.x, y = w.y;
    const tier = Math.max(0, Math.min(3, w.tier || 0));
    const sc = w.scale || [0.78, 0.95, 1.18, 1.45][tier];
    const cols = [
      ['#d8b18c', '#9a7356', '#573d31'],
      ['#d6a27a', '#936346', '#513329'],
      ['#a9b8d0', '#617896', '#2e4159'],
      ['#a9c98c', '#5d8352', '#2c472c']
    ][tier];
    ctx.save(); ctx.translate(x, y);
    // 地面阴影与破土洞口
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.06, 0.16, 0.72 * sc, 0.34 * sc, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#3a2b25'; ctx.beginPath(); ctx.ellipse(-0.32 * sc, 0.08, 0.45 * sc, 0.24 * sc, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#564038'; ctx.beginPath(); ctx.ellipse(-0.34 * sc, 0.02, 0.34 * sc, 0.16 * sc, 0, 0, 6.28); ctx.fill();
    ctx.rotate(w.dir || 0); ctx.scale(sc, sc);
    const bob = Math.sin((o.now || 0) * 3.2 + (w.id || 0)) * 0.035;
    // 分节虫身
    const segs = [[-0.42, 0.06], [-0.18, 0.02 + bob], [0.08, 0.0 + bob], [0.30, -0.01 + bob]];
    for (let i = 0; i < segs.length; i++) {
      const [sx, sy] = segs[i];
      const rg = ctx.createRadialGradient(sx - 0.06, sy - 0.07, 0.02, sx, sy, 0.28 - i * 0.025);
      rg.addColorStop(0, cols[0]); rg.addColorStop(0.65, cols[1]); rg.addColorStop(1, cols[2]);
      ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(sx, sy, 0.25 - i * 0.025, 0.2 - i * 0.02, 0, 0, 6.28); ctx.fill();
      ctx.strokeStyle = cols[2]; ctx.lineWidth = 0.035; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,235,210,.28)'; ctx.lineWidth = 0.025;
      ctx.beginPath(); ctx.moveTo(sx, sy - 0.15 + i * 0.015); ctx.lineTo(sx + 0.04, sy + 0.14 - i * 0.015); ctx.stroke();
    }
    // 头部与环形口器
    const hx = 0.46, hy = -0.01 + bob;
    const hg = ctx.createRadialGradient(hx - 0.05, hy - 0.06, 0.02, hx, hy, 0.25);
    hg.addColorStop(0, cols[0]); hg.addColorStop(0.7, cols[1]); hg.addColorStop(1, cols[2]);
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(hx, hy, 0.23, 0.2, 0, 0, 6.28); ctx.fill(); ctx.strokeStyle = cols[2]; ctx.lineWidth = 0.035; ctx.stroke();
    ctx.fillStyle = '#2a1418'; ctx.beginPath(); ctx.ellipse(hx + 0.12, hy, 0.11, 0.12, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#c35a70'; ctx.beginPath(); ctx.ellipse(hx + 0.14, hy, 0.06, 0.075, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#f0d5a8';
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; ctx.beginPath(); ctx.moveTo(hx + 0.12 + Math.cos(a) * 0.065, hy + Math.sin(a) * 0.075); ctx.lineTo(hx + 0.12 + Math.cos(a) * 0.12, hy + Math.sin(a) * 0.13); ctx.lineTo(hx + 0.12 + Math.cos(a + 0.35) * 0.06, hy + Math.sin(a + 0.35) * 0.07); ctx.closePath(); ctx.fill(); }
    // 头部小眼
    ctx.fillStyle = '#ffd86b'; ctx.beginPath(); ctx.arc(hx - 0.05, hy - 0.12, 0.035, 0, 6.28); ctx.arc(hx - 0.05, hy + 0.12, 0.035, 0, 6.28); ctx.fill();
    ctx.restore();
    if (w.hp < w.maxHp) { const bw = 0.95 * sc; ctx.fillStyle = '#1b1712'; ctx.fillRect(x - bw / 2, y - 0.62 * sc, bw, 0.065); ctx.fillStyle = '#d8c36a'; ctx.fillRect(x - bw / 2, y - 0.62 * sc, bw * Math.max(0, w.hp / w.maxHp), 0.065); }
  }
  drawAcidPuddle(ctx, p, o) {
    const r = Math.max(0.4, p.radius || 0.7);
    const fade = Math.min(1, Math.max(0.15, (p.ttl ?? 1) / 4));
    const pulse = 1 + Math.sin((o.now || 0) * 2.6 + (p.id || 0)) * 0.035;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(pulse, pulse * 0.82);
    const g = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 1.15);
    g.addColorStop(0, `rgba(190,245,92,${0.34 * fade})`); g.addColorStop(0.55, `rgba(130,205,62,${0.24 * fade})`); g.addColorStop(1, 'rgba(70,130,35,0)');
    ctx.fillStyle = g; ctx.beginPath();
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, rr = r * (1.0 + Math.sin(k * 2.3 + (p.id || 0)) * 0.13); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(205,250,115,${0.32 * fade})`; ctx.lineWidth = 0.045; ctx.stroke();
    // 酸液气泡
    ctx.fillStyle = `rgba(225,255,145,${0.4 * fade})`;
    for (let k = 0; k < 3; k++) { const a = (o.now || 0) * 0.7 + k * 2.1 + (p.id || 0); const rr = r * (0.28 + k * 0.2); ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * 0.7, 0.055 + k * 0.012, 0, 6.28); ctx.fill(); }
    ctx.restore();
  }
  drawAcidWarning(ctx, s, o) {
    const distToTarget = Math.hypot(s.tx - s.x, s.ty - s.y);
    const remain = Math.max(0, Math.min(s.ttl ?? 99, distToTarget / (s.speed || 5.2)));
    const urgency = 1 - Math.min(1, remain / 1.1);
    const baseR = Number.isFinite(s.radius) ? Math.max(0.7, s.radius) : 0.68;
    const r = baseR * (1 - 0.18 * urgency);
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
  drawGroundItem(ctx, gi, o, fx = null) {
    const item = ITEMS[gi.item];
    if (!item) return;
    const pulse = 0.5 + 0.5 * Math.sin((o.now || 0) * 3.2 + (Number(String(gi.id).replace?.(/^\D+/, '') || 0)));
    let scale = 1, lift = 0, alpha = 1;
    if (fx) {
      const spawnAge = (o.now || 0) - fx.spawnAt;
      if (spawnAge >= 0 && spawnAge < 0.22) {
        const u = spawnAge / 0.22, ease = 1 - Math.pow(1 - u, 3);
        scale = 0.55 + 0.45 * ease; lift = -0.18 * (1 - ease); alpha = 0.3 + 0.7 * ease;
      }
      const countAge = (o.now || 0) - fx.countAt;
      if (countAge >= 0 && countAge < 0.18) scale *= 1 + 0.13 * Math.sin(Math.PI * countAge / 0.18);
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(gi.x, gi.y + lift);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0,0,0,.32)';
    ctx.beginPath(); ctx.ellipse(0, 0.23, 0.32, 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,216,120,${0.22 + pulse * 0.32})`;
    ctx.lineWidth = 0.035;
    ctx.beginPath(); ctx.arc(0, 0, 0.38 + pulse * 0.05, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(15,24,34,.78)';
    ctx.beginPath(); ctx.arc(0, 0, 0.31, 0, Math.PI * 2); ctx.fill();
    const ic = groundItemIcon(gi.item);
    if (ic) ctx.drawImage(ic, 0, 0, ic.width, ic.height, -0.27, -0.31, 0.54, 0.54);
    const count = Math.max(1, Math.floor(Number(gi.count) || 1));
    if (count > 1) {
      ctx.font = 'bold 0.24px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 0.09; ctx.strokeStyle = 'rgba(8,12,18,.9)';
      ctx.strokeText('×' + count, 0.14, 0.38);
      ctx.fillStyle = '#ffe4a3';
      ctx.fillText('×' + count, 0.14, 0.38);
    }
    ctx.restore();
  }

  // 队友位置/朝向平滑：缓存近期快照样本，按自适应延迟（约 1.5 个快照间隔）线性插值，断流时短暂外推，避免随 10~20Hz 快照一顿一顿
  smoothRemote(pid, p, dt, nowSec) {
    const face = Number.isFinite(p.face) ? p.face : (p.dir || 0) * Math.PI / 2;
    const now = Number.isFinite(nowSec) ? nowSec * 1000 : performance.now();
    const normAngle = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
    const lerpFace = (a, b, u) => a + normAngle(b - a) * u;
    const seed = (x, y, f) => [{ t: now - 220, x, y, face: f }, { t: now, x, y, face: f }];
    let r = this.remoteRender.get(pid);
    if (!r) {
      r = { x: p.x, y: p.y, face, samples: seed(p.x, p.y, face), lastX: p.x, lastY: p.y, lastFace: face, interval: 80 };
      this.remoteRender.set(pid, r);
      return r;
    }
    const jump = Math.hypot(p.x - r.lastX, p.y - r.lastY);
    const turned = Math.abs(normAngle(face - r.lastFace)) > 0.03;
    if (jump > 0.002 || turned) {
      if (jump > 6) {
        r.samples = seed(p.x, p.y, face);
        r.interval = 80;
      } else {
        const last = r.samples[r.samples.length - 1];
        const gap = Math.max(8, now - last.t);
        if (gap > 450) {
          // 从静止/断线恢复时重置缓冲，避免把长时间间隔当成一段缓慢位移
          r.samples = seed(p.x, p.y, face);
          r.interval = 80;
        } else {
          r.samples.push({ t: now, x: p.x, y: p.y, face });
          if (r.samples.length > 24) r.samples.shift();
          if (gap < 260) r.interval = (r.interval || gap) * 0.7 + gap * 0.3;
        }
      }
      r.lastX = p.x; r.lastY = p.y; r.lastFace = face;
    }
    const samples = r.samples;
    const delay = Math.max(60, Math.min(300, (r.interval || 80) * 1.5 + 20));
    const targetT = now - delay;
    const first = samples[0], last = samples[samples.length - 1];
    if (targetT <= first.t) {
      r.x = first.x; r.y = first.y; r.face = first.face;
    } else if (targetT >= last.t) {
      const prev = samples.length > 1 ? samples[samples.length - 2] : last;
      const span = last.t - prev.t;
      if (span > 1) {
        const u = Math.min(1.4, Math.min(120, targetT - last.t) / span);
        r.x = last.x + (last.x - prev.x) * u;
        r.y = last.y + (last.y - prev.y) * u;
        r.face = lerpFace(prev.face, last.face, Math.min(1.6, 1 + u));
      } else {
        r.x = last.x; r.y = last.y; r.face = last.face;
      }
    } else {
      let i = samples.length - 2;
      while (i > 0 && samples[i].t > targetT) i--;
      const a = samples[i], b = samples[i + 1];
      const u = b.t > a.t ? Math.max(0, Math.min(1, (targetT - a.t) / (b.t - a.t))) : 1;
      r.x = a.x + (b.x - a.x) * u; r.y = a.y + (b.y - a.y) * u;
      r.face = lerpFace(a.face, b.face, u);
    }
    return r;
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
    // 朝向：优先使用八方向朝向角（斜向行走时朝左上等对角线），旧存档没有该字段时退回四方向
    const faceAng = (isLocal && Number.isFinite(this.game.localFace)) ? this.game.localFace
      : (Number.isFinite(p.face) ? p.face : (p.dir || 0) * Math.PI / 2);
    // 面罩
    ctx.fillStyle = '#1e2b36'; ctx.save(); ctx.rotate(faceAng); roundRect(ctx, 0.08, -0.09, 0.11, 0.18, 0.04); ctx.fill(); ctx.restore();
    // 枪
    ctx.save(); ctx.rotate(faceAng); ctx.fillStyle = '#303941'; roundRect(ctx, 0.05, -0.07, 0.42, 0.1, 0.03); ctx.fill(); ctx.fillStyle = '#c9a55e'; roundRect(ctx, 0.05, -0.02, 0.16, 0.05, 0.02); ctx.fill(); ctx.restore();
    // 名字与血条：像素小画布上跳过，放大后由 drawPlayerLabels 清晰绘制
    if (!o.lowRes) {
      ctx.font = 'bold 0.32px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 0.1; ctx.strokeStyle = 'rgba(8,12,18,.85)'; ctx.strokeText(p.name, 0, -0.56); ctx.fillStyle = isLocal ? '#aef0ff' : '#ffffff'; ctx.fillText(p.name, 0, -0.56);
      if (p.hp < p.maxHp) { ctx.fillStyle = '#161d24'; ctx.fillRect(-0.3, -0.48, 0.6, 0.065); ctx.fillStyle = p.hp / p.maxHp < 0.35 ? '#ff6b5a' : '#71dc88'; ctx.fillRect(-0.3, -0.48, 0.6 * Math.max(0, p.hp / p.maxHp), 0.065); }
    }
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
      const e = st.entities[g.wireFrom], ec = eco(e);
      ctx.save(); ctx.strokeStyle = g.wireColor === 'green' ? 'rgba(110,230,130,.9)' : 'rgba(255,110,100,.9)';
      ctx.lineWidth = 0.07; ctx.setLineDash([0.22, 0.14]);
      ctx.beginPath(); ctx.moveTo(ec.x, ec.y); ctx.lineTo(g.mouse.wx, g.mouse.wy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = g.wireColor === 'green' ? '#7be68a' : '#ff7a6c'; ctx.beginPath(); ctx.arc(ec.x, ec.y, 0.14, 0, 6.28); ctx.fill();
      ctx.restore();
    }
    // 选中实体
    if (g.inspectorId && st.entities[g.inspectorId]) {
      const e = st.entities[g.inspectorId];
      if (e.type === 'train') { for (const p of e.carPos || []) { ctx.strokeStyle = 'rgba(255,220,120,.8)'; ctx.lineWidth = 0.05; ctx.strokeRect(p.x - 0.55, p.y - 0.38, 1.1, 0.76); } }
      else { const f = fpo(e); ctx.strokeStyle = 'rgba(255,220,120,.8)'; ctx.lineWidth = 0.055; ctx.setLineDash([0.16, 0.1]); ctx.strokeRect(e.x + 0.02, e.y + 0.02, f.w - 0.04, f.h - 0.04); ctx.setLineDash([]); }
    }
    // 采矿机出料格：悬停或选中时标出真正会接收矿石的那一格
    const hoverEnt = g.hoverEntityId ? st.entities[g.hoverEntityId] : null;
    if (hoverEnt && BUILDINGS[hoverEnt.type]?.miner) this.drawMinerOutputTile(ctx, hoverEnt);
    const inspEnt = g.inspectorId ? st.entities[g.inspectorId] : null;
    if (inspEnt && (!hoverEnt || inspEnt.id !== hoverEnt.id) && BUILDINGS[inspEnt.type]?.miner) this.drawMinerOutputTile(ctx, inspEnt);
  }
  drawMinerOutputTile(ctx, e) {
    if (!e || e.ghost || !BUILDINGS[e.type]?.miner) return;
    const out = entityOutputTile(e, e.dir || 0);
    if (out.x < 0 || out.y < 0 || out.x >= W || out.y >= H) return;
    ctx.save();
    ctx.fillStyle = 'rgba(232,198,90,.14)'; ctx.strokeStyle = 'rgba(232,198,90,.85)';
    ctx.lineWidth = 0.055; ctx.setLineDash([0.16, 0.1]);
    roundRect(ctx, out.x + 0.06, out.y + 0.06, 0.88, 0.88, 0.08); ctx.fill(); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  }
  clientCanPlace(st, type, x, y, tileMap, dir = 0) {
    const def = BUILDINGS[type]; if (!def) return { ok: false, why: '未知建筑' };
    const fp = footprintOf(type, dir);
    const fw = fp.w, fh = fp.h;
    if (x < 0 || y < 0 || x + fw > W || y + fh > H) return { ok: false, why: '超出地图' };
    if (def.item === 'landfill') {
      const t = st.map.terrain[y * W + x];
      const existing = st.entities[tileMap.get(y * W + x)];
      if (t !== 1) return { ok: false, why: '填海料只能填在水面上' };
      if (existing) return { ok: false, why: '位置被占用' };
      return { ok: true };
    }
    if (def.train || def.trainCar) {
      const existing = st.entities[tileMap.get(y * W + x)];
      if (!existing || existing.type !== 'rail') return { ok: false, why: '机车与车厢只能放在铁轨上' };
      if (existing.trainOccupied) return { ok: false, why: '这段铁轨上已经停着列车或车厢' };
      return { ok: true };
    }
    let minerOre = false, oil = false;
    for (let dy = 0; dy < fh; dy++) for (let dx = 0; dx < fw; dx++) {
      const tx = x + dx, ty = y + dy, i = ty * W + tx;
      const existing = st.entities[tileMap.get(i)];
      if (existing) return { ok: false, why: '位置被占用' };
      const t = st.map.terrain[i];
      if (t === 1) return { ok: false, why: '水面无法建造' };
      if (t === 4) return { ok: false, why: '悬崖上无法建造' };
      const ore = st.map.ore[i], amt = st.map.oreAmt[i];
      if (ore === 7 && amt > 0) return { ok: false, why: '需要先砍树' };
      if (ore >= 1 && ore <= 5 && amt > 0) minerOre = true;
      if (ore === 6) oil = true;
    }
    if (def.miner && !minerOre) return { ok: false, why: '需要放在矿脉上' };
    if (def.pumpjack && !oil) return { ok: false, why: '需要放在油田上' };
    if (type === 'offshore-pump') {
      let w = false;
      for (let dx = 0; dx < fw; dx++) { for (const ty of [y - 1, y + fh]) if (ty >= 0 && ty < H && st.map.terrain[ty * W + x + dx] === 1) w = true; }
      for (let dy = 0; dy < fh; dy++) { for (const tx of [x - 1, x + fw]) if (tx >= 0 && tx < W && st.map.terrain[(y + dy) * W + tx] === 1) w = true; }
      if (!w) return { ok: false, why: '需要紧邻湖水' };
    }
    if (def.railStop) {
      let r = false;
      for (let dx = 0; dx < fw; dx++) for (const ty of [y - 1, y + fh]) { if (ty < 0 || ty >= H) continue; const n = st.entities[tileMap.get(ty * W + x + dx)]; if (n && n.type === 'rail') r = true; }
      for (let dy = 0; dy < fh; dy++) for (const tx of [x - 1, x + fw]) { if (tx < 0 || tx >= W) continue; const n = st.entities[tileMap.get((y + dy) * W + tx)]; if (n && n.type === 'rail') r = true; }
      if (!r) return { ok: false, why: '需要紧邻铁轨' };
    }
    return { ok: true };
  }
  drawGhost(ctx, type, cx, cy, dir, o, alpha = 0.6, opts = {}) {
    const def = BUILDINGS[type]; if (!def) return;
    const nd = (((Number(dir) || 0) % 4) + 4) % 4;
    const fp = footprintOf({ type, dir: nd });
    const fw = fp.w, fh = fp.h;
    ctx.save();
    ctx.globalAlpha = alpha;
    // 占位底色（不画虚线框）；建筑本身由与占格同尺寸的模型直接绘制
    roundRect(ctx, cx - fw / 2 + 0.03, cy - fh / 2 + 0.03, fw - 0.06, fh - 0.06, 0.1);
    ctx.fillStyle = 'rgba(70,160,230,.14)'; ctx.fill();
    // 用与落地后完全相同的模型与朝向绘制预览，旋转时同步转动
    const fake = { id: 0, type, x: cx - fw / 2, y: cy - fh / 2, dir: nd, beltTurn: normalizeBeltTurn(opts.beltTurn), splitterOutputs: opts.splitterOutputs, ghost: true, working: false };
    this.drawEntity(ctx, fake, o, { noShadow: true });
    // 方向提示：灰色细线 + 端点圆点（仅单建筑预放置显示，蓝图幽灵不显示）；传送带按弯道出口方向绘制
    if (opts.dirHint === true) {
      const lineDir = def.belt ? beltExitDir(nd, opts.beltTurn) : nd;
      const d = DIRS[lineDir];
      const len = Math.min(fw, fh) * 0.44;
      ctx.save();
      ctx.strokeStyle = GHOST_DIR_LINE_COLOR; ctx.fillStyle = GHOST_DIR_LINE_COLOR;
      ctx.lineWidth = 0.07; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + d.dx * len, cy + d.dy * len); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + d.dx * (len + 0.02), cy + d.dy * (len + 0.02), 0.075, 0, 6.28); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  drawPlacement(ctx, o) {
    const g = o.g, st = o.st; if (!g.hover) return;
    const pos = g.touchMode && g.touchPlacePreview ? g.touchPlacePreview : g.hover;
    const { x, y } = pos;
    if (g.selected?.kind === 'item') {
      const type = g.selected.building;
      const fp = footprintOf({ type, dir: g.buildDir });
      const chk = this.clientCanPlace(st, type, x, y, g.tileMap, g.buildDir);
      const def = BUILDINGS[type];
      const fw = fp.w, fh = fp.h;
      // 覆盖范围
      if (def.pole || def.roboport || def.turret || def.radar) {
        const range = def.pole?.wire || def.roboport?.range || def.turret?.range || 20;
        ctx.save(); ctx.strokeStyle = chk.ok ? 'rgba(120,220,255,.35)' : 'rgba(255,110,90,.3)'; ctx.fillStyle = 'rgba(100,190,255,.06)'; ctx.lineWidth = 0.06; ctx.setLineDash([0.25, 0.18]); ctx.beginPath(); ctx.arc(x + fw / 2, y + fh / 2, range, 0, 6.28); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      if (def.plasma) {}
      if (!chk.ok) {
        ctx.save(); ctx.fillStyle = 'rgba(255,80,60,.28)'; ctx.strokeStyle = '#ff6b5a'; ctx.lineWidth = 0.06; roundRect(ctx, x + 0.06, y + 0.06, fw - 0.12, fh - 0.12, 0.08); ctx.fill(); ctx.stroke();
        const pad = Math.min(fw, fh) * 0.25;
        ctx.beginPath(); ctx.moveTo(x + pad, y + pad); ctx.lineTo(x + fw - pad, y + fh - pad); ctx.moveTo(x + fw - pad, y + pad); ctx.lineTo(x + pad, y + fh - pad); ctx.lineWidth = 0.08; ctx.stroke(); ctx.restore();
      } else {
        this.drawGhost(ctx, type, x + fw / 2, y + fh / 2, g.buildDir, o, 0.78, { dirHint: true, beltTurn: def.belt ? g.buildTurn : 0, splitterOutputs: def.splitter ? g.buildSplitterOutputs : undefined });
        if (def.miner) this.drawMinerOutputTile(ctx, { type, x, y, dir: g.buildDir });
      }
    } else if (g.selected?.kind === 'blueprint') {
      const bp = st.blueprints[g.selected.id];
      if (bp) {
        const fh = !!g.bpFlipH, fv = !!g.bpFlipV;
        for (const be of bp.entities) {
          const pl = blueprintPlacement(be, bp, fh, fv);
          const bx = x + pl.x, by = y + pl.y, dir = pl.dir;
          let bt = normalizeBeltTurn(be.beltTurn); if (fh) bt = flipBeltTurn(bt, 'h'); if (fv) bt = flipBeltTurn(bt, 'v');
          let so; if (Number.isInteger(Number(be.splitterOutputs))) { so = Number(be.splitterOutputs); if (fh) so = flipSplitterMask(so, 'h'); if (fv) so = flipSplitterMask(so, 'v'); }
          const chk = this.clientCanPlace(st, be.type, bx, by, g.tileMap, dir);
          const bd = footprintOf({ type: be.type, dir });
          if (chk.ok) this.drawGhost(ctx, be.type, bx + bd.w / 2, by + bd.h / 2, dir, o, 0.5, { dirHint: false, beltTurn: bt, splitterOutputs: so });
          else { ctx.fillStyle = 'rgba(255,80,60,.16)'; ctx.fillRect(bx, by, bd.w, bd.h); }
        }
      }
      ctx.strokeStyle = 'rgba(150,215,255,.7)'; ctx.lineWidth = 0.05; ctx.setLineDash([0.2, 0.12]); const bp2 = st.blueprints[g.selected.id]; if (bp2) { const bs = blueprintSize(bp2); ctx.strokeRect(x, y, bs.w, bs.h); ctx.setLineDash([]); }
    }
    if (g.buildCapture) {
      const sx = g.captureStart?.x ?? x, sy = g.captureStart?.y ?? y;
      const x0 = Math.min(sx, x), y0 = Math.min(sy, y), w = Math.abs(x - sx) + 1, h = Math.abs(y - sy) + 1;
      ctx.fillStyle = 'rgba(90,180,255,.12)'; ctx.strokeStyle = '#7bc8ff'; ctx.lineWidth = 0.07; ctx.setLineDash([0.25, 0.15]); ctx.fillRect(x0, y0, w, h); ctx.strokeRect(x0, y0, w, h); ctx.setLineDash([]);
    }
  }
  drawNight(o, Wpx, Hpx, dpr, targetCtx = this.ctx) {
    const st = o.st, ctx = targetCtx, g = this.game;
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
        // 只给视野附近的灯源创建径向渐变，避免夜晚密集工厂整图光源每帧全部重建导致掉帧
        const ec = eco(e);
        if (!o.visible(ec.x, ec.y, r + 1)) continue;
        const gg = ctx.createRadialGradient(ec.x, ec.y, 0.1, ec.x, ec.y, r);
        gg.addColorStop(0, `rgba(${col},${0.32 * (dark / 0.5)})`); gg.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(ec.x, ec.y, r, 0, 6.28); ctx.fill();
      }
      // 玩家头灯
      const p = st.players[g.playerId]; const lp = g.localPos || p;
      if (lp) { const grad = ctx.createRadialGradient(lp.x, lp.y, 0.2, lp.x, lp.y, 5.5); grad.addColorStop(0, `rgba(190,220,255,${0.28 * (dark / 0.5)})`); grad.addColorStop(1, 'rgba(190,220,255,0)'); ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(lp.x, lp.y, 5.5, 0, 6.28); ctx.fill(); }
      ctx.restore();
    }
    // 暗角：按窗口尺寸/像素比缓存成离屏贴图，每帧 1:1 贴回，避免每帧创建全屏径向渐变
    const vkey = Wpx + 'x' + Hpx + '@' + dpr;
    if (!this._vignette || this._vignetteKey !== vkey) {
      if (this._vignette) { try { this._vignette.width = 0; this._vignette.height = 0; } catch (e) { /* ignore */ } }
      const vc = document.createElement('canvas');
      vc.width = Math.max(1, Math.round(Wpx * dpr)); vc.height = Math.max(1, Math.round(Hpx * dpr));
      const vgx = vc.getContext('2d');
      vgx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const vg = vgx.createRadialGradient(Wpx / 2, Hpx / 2, Math.min(Wpx, Hpx) * 0.35, Wpx / 2, Hpx / 2, Math.max(Wpx, Hpx) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.32)'); vgx.fillStyle = vg; vgx.fillRect(0, 0, Wpx, Hpx);
      this._vignette = vc; this._vignetteKey = vkey;
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this._vignette, 0, 0);
    ctx.restore();
  }
  ensureMiniMap(st) {
    const miniKey = st.seed + ':' + (st.preset || 'standard') + ':' + W + 'x' + H + (st.gen ? ':' + JSON.stringify(st.gen) : '');
    if (this._miniMap && this._miniSeed === miniKey) return;
    if (this._miniMap) { try { this._miniMap.width = 0; this._miniMap.height = 0; } catch (e) { /* ignore */ } }
    this._miniMap = document.createElement('canvas'); this._miniMap.width = W; this._miniMap.height = H;
    const mc = this._miniMap.getContext('2d'); const img = mc.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; let rgb = [44, 66, 44];
      const t = st.map.terrain[i];
      if (t === 1) rgb = [23, 57, 95];
      else if (t === 2) rgb = [133, 121, 91];
      else if (t === 3) rgb = [73, 67, 54];
      else if (t === 4) rgb = [111, 101, 85];
      else if (t === 5) rgb = [156, 91, 69];
      else if (t === 6) rgb = [190, 151, 85];
      else if (t === 7) rgb = [113, 111, 67];
      else if (t === 8) rgb = [47, 75, 52];
      else if (t === 9) rgb = [102, 110, 114];
      const ore = st.map.ore[i], amt = st.map.oreAmt[i];
      if (ore && amt > 0) {
        const c = ORE_COLORS[ore]; const n = parseInt(c.slice(1), 16);
        rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; if (ore === 7) rgb = [39, 80, 47];
      }
      const o = i * 4; img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
    }
    mc.putImageData(img, 0, 0); this._miniSeed = miniKey;
  }
  // 通用地图绘制：小地图（big=false）与 M 键放大的星球地图（big=true）共用同一套图层
  drawMapCanvas(canvas, opts = {}) {
    const st = this.game.state; if (!st || !st.map) return;
    const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
    const big = !!opts.big, zoom = Math.max(1, opts.zoom || 1), fit = Math.min(w, h);
    const scale = fit / W * zoom;
    const cx = opts.cx ?? W / 2, cy = opts.cy ?? H / 2;
    const ox = w / 2 - cx * scale, oy = h / 2 - cy * scale;
    // 大地图只绘制当前视口内的实体（视野外分块裁剪），降低缩小时的绘制开销
    const vx0 = big ? Math.max(0, (0 - ox) / scale - 3) : 0, vx1 = big ? Math.min(W, (w - ox) / scale + 3) : W;
    const vy0 = big ? Math.max(0, (0 - oy) / scale - 3) : 0, vy1 = big ? Math.min(H, (h - oy) / scale + 3) : H;
    const inView = (x, y) => !big || (x >= vx0 && x <= vx1 && y >= vy0 && y <= vy1);
    const px = (x) => ox + x * scale, py = (y) => oy + y * scale;
    this.ensureMiniMap(st);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0b1118'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(this._miniMap, ox, oy, W * scale, H * scale);
    // 区块污染云（32×32 区块，红色半透明覆盖）
    if (Array.isArray(st.pollutionGrid) && st.pollutionGrid.length) {
      const csz = 32, cw = Math.ceil(W / csz), ch = Math.ceil(H / csz);
      for (let i = 0; i < st.pollutionGrid.length; i++) {
        const v = st.pollutionGrid[i] || 0;
        if (v <= 1) continue;
        const cx = (i % cw) * csz, cy = Math.floor(i / cw) * csz;
        if (big && (cx + csz < vx0 || cx > vx1 || cy + csz < vy0 || cy > vy1)) continue;
        const a = Math.min(0.42, 0.06 + v / 1200);
        ctx.fillStyle = `rgba(190,45,35,${a.toFixed(3)})`;
        ctx.fillRect(px(cx), py(cy), Math.min(csz, W - cx) * scale, Math.min(csz, H - cy) * scale);
      }
    }
    if (big && scale >= 3) {
      // 放大后显示 16 格区块参考线
      ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let t = 0; t <= W; t += 16) { const x = Math.round(px(t)) + 0.5; ctx.moveTo(x, py(0)); ctx.lineTo(x, py(H)); const y = Math.round(py(t)) + 0.5; ctx.moveTo(px(0), y); ctx.lineTo(px(W), y); }
      ctx.stroke(); ctx.restore();
    }
    const colors = { belt: '#c9a53d', underground: '#c9a53d', splitter: '#d2b14c', inserter: '#e0bd59', chest: '#d6a15a', pipe: '#7da4c4', boiler: '#ffb05a', 'steam-engine': '#c5d0d8', 'solar-panel': '#4f8fe0', lab: '#7fb7ff', roboport: '#ffd166', 'assembling-machine-1': '#6fbf9a', 'assembling-machine-2': '#5fa8d8', 'assembling-machine-3': '#9a8cff', 'stone-furnace': '#c59a6a', 'steel-furnace': '#9fb3c5', 'electric-furnace': '#7cc2ff', 'ruin-camp': '#c8b678', 'ruin-workshop': '#b79b70', 'ruin-lab': '#8fc7cf', 'tombstone': '#e2e7ec' };
    const mw = Math.max(big ? 2.4 : 2, scale * 0.85);
    for (const id in st.entities) {
      const e = st.entities[id]; if (e.ghost) continue;
      const f = fpo(e);
      if (!inView(e.x + f.w / 2, e.y + f.h / 2)) continue;
      if (e.type === 'rail') { ctx.fillStyle = '#9da8b2'; ctx.fillRect(px(e.x), py(e.y), Math.max(1, scale), Math.max(1, scale)); }
      else if (e.type === 'train') { if (e.carPos) for (const cp of e.carPos) { ctx.fillStyle = '#ffd166'; ctx.fillRect(px(cp.x) - mw * 0.7, py(cp.y) - mw * 0.7, mw * 1.4, mw * 1.4); } }
      else {
        ctx.fillStyle = colors[e.type] || (BUILDINGS[e.type]?.machine ? '#7dd3a0' : '#adc0d0');
        ctx.fillRect(px(e.x), py(e.y), mw * f.w, mw * f.h);
      }
    }
    const prad = big ? Math.max(4.5, fit * 0.009) : 3.2;
    for (const pid in st.players) {
      const p = st.players[pid]; if (p.online === false || p.dead || !inView(p.x, p.y)) continue;
      const x = px(p.x), y = py(p.y);
      ctx.fillStyle = '#0b1118'; ctx.fillRect(x - prad - 1, y - prad - 1, prad * 2 + 2, prad * 2 + 2);
      ctx.fillStyle = p.color || '#4fa3ff'; ctx.fillRect(x - prad, y - prad, prad * 2, prad * 2);
      ctx.fillStyle = pid === this.game.playerId ? '#ffffff' : '#1a222b'; ctx.fillRect(x - prad, y - prad, prad * 2, prad * 2);
      ctx.fillStyle = p.color || '#4fa3ff'; ctx.fillRect(x - prad + 1.5, y - prad + 1.5, prad * 2 - 3, prad * 2 - 3);
    }
    const nrad = big ? Math.max(3.6, fit * 0.007) : 3;
    for (const n of st.nests || []) {
      if (!inView(n.x, n.y)) continue;
      const x = px(n.x), y = py(n.y);
      ctx.fillStyle = '#3a1018'; ctx.fillRect(x - nrad - 1, y - nrad - 1, nrad * 2 + 2, nrad * 2 + 2);
      ctx.fillStyle = '#ff5d7a'; ctx.fillRect(x - nrad, y - nrad, nrad * 2, nrad * 2);
    }
    const erad = Math.max(1.5, mw * 0.55);
    for (const en of st.enemies || []) { if (!inView(en.x, en.y)) continue; ctx.fillStyle = en.kind === 'spitter' ? '#b6e85c' : '#ff9a5c'; ctx.fillRect(px(en.x) - erad, py(en.y) - erad, erad * 2, erad * 2); }
    // 沙虫与酸液滩
    for (const w of st.worms || []) { if (!inView(w.x, w.y)) continue; const wr = erad * 1.4, wx = px(w.x), wy = py(w.y); ctx.fillStyle = '#2a1712'; ctx.beginPath(); ctx.arc(wx, wy, wr + 1, 0, 6.28); ctx.fill(); ctx.fillStyle = '#d8a15f'; ctx.beginPath(); ctx.arc(wx, wy, wr, 0, 6.28); ctx.fill(); }
    for (const p of st.acidPuddles || []) { if (!inView(p.x, p.y)) continue; ctx.fillStyle = 'rgba(155,220,75,.5)'; ctx.beginPath(); ctx.arc(px(p.x), py(p.y), Math.max(1.2, (p.radius || 0.7) * scale * 0.85), 0, 6.28); ctx.fill(); }
    // 当前视野框
    const cam = this.game.camera, z = this.game.zoom;
    const vw = window.innerWidth / (TILE * z) * scale, vh = window.innerHeight / (TILE * z) * scale;
    ctx.fillStyle = 'rgba(170,225,255,.08)'; ctx.fillRect(px(cam.x) - vw / 2, py(cam.y) - vh / 2, vw, vh);
    ctx.strokeStyle = big ? 'rgba(190,235,255,.95)' : 'rgba(170,225,255,.8)'; ctx.lineWidth = big ? 2 : 1.2;
    ctx.strokeRect(px(cam.x) - vw / 2, py(cam.y) - vh / 2, vw, vh);
    // 死亡地点红叉（点击对应墓碑后消除）
    for (const m of st.deathMarkers || []) {
      const mx = px(m.x + 0.5), my = py(m.y + 0.5);
      const r = big ? Math.max(5, fit * 0.009) : Math.max(3, fit * 0.022);
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,.9)'; ctx.lineWidth = Math.max(2.4, r * 0.58);
      ctx.beginPath(); ctx.moveTo(mx - r, my - r); ctx.lineTo(mx + r, my + r); ctx.moveTo(mx + r, my - r); ctx.lineTo(mx - r, my + r); ctx.stroke();
      ctx.strokeStyle = '#ff2d2d'; ctx.lineWidth = Math.max(1.5, r * 0.32);
      ctx.beginPath(); ctx.moveTo(mx - r, my - r); ctx.lineTo(mx + r, my + r); ctx.moveTo(mx + r, my - r); ctx.lineTo(mx - r, my + r); ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = big ? '#3b5063' : 'rgba(120,160,190,.45)'; ctx.lineWidth = big ? 2 : 1; ctx.strokeRect(ox + 0.5, oy + 0.5, W * scale - 1, H * scale - 1);
  }
  drawMinimap(canvas) { this.drawMapCanvas(canvas, { big: false }); }
  drawBigMap(canvas, view = {}) { this.drawMapCanvas(canvas, { big: true, zoom: view.zoom, cx: view.cx, cy: view.cy }); }
}
