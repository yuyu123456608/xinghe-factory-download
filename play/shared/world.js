// 星核工厂 —— 共享模拟核心（服务端权威运行，浏览器只渲染与发指令）
import {
  TILE, WORLD_W, WORLD_H, DIRS, ITEMS, RECIPES, BUILDINGS, TECHS,
  START_RECIPES, MAP_PRESETS, TASKS, opposite, rightOf, leftOf, FLUID_COLORS, MODULES
} from './data.js';
import {
  EQUIPMENT, EQUIPMENT_IDS, ARMOR_GRID, VEHICLE_GRID, ensureEquipGrid, equipFindSpot, equipAdd, equipRemove, equipmentStats
} from './equipment.js';
import { normalizeBeltTurn, beltExitDir, BELT_LANE_OFFSET, BELT_TURN_LEFT, BELT_TURN_RIGHT } from './belt-path.js';

const W = WORLD_W, H = WORLD_H;
const MAP_SCALE = W / 192; // 地图由 192×192 扩展到更大尺寸时，外围资源/虫巢/遗址半径按比例外扩
const SPACING = 0.125; // 官方 2.0.77 传送带每格最多 8 件（黄带 15/秒、红带 30/秒、蓝带 45/秒）
const LANE_SPACING = SPACING * 2; // 双轨：每条轨道每格 4 件，整格 2×4=8 件
const TRAIN_CAR_SPACING = 0.95;
const TRAIN_SPEED = 3.0;
const TRAIN_CAR_ITEM = { loco: 'locomotive', cargo: 'cargo-wagon', fluid: 'fluid-wagon', artillery: 'artillery-wagon' };
export const FLUID_WAGON_CAP = 25000;
const FLUID_WAGON_RATE = 1200; // 液罐车厢与相邻流体网络直连装卸速度（流体/秒）
const IDX = (x, y) => y * W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// ── 建筑占格（e.x/e.y 保存左上角格，炉子/矿机/组装机等 2×2、3×3 建筑按占格参与碰撞、交互与渲染）──
// 布局版本 6：锅炉/蒸汽机/涡轮机/换热器改为随朝向旋转并交换占格宽高，旧存档需重查重叠
export const LAYOUT_VERSION = 6;
export function footprintOf(eOrType, dirOverride) {
  const type = typeof eOrType === 'string' ? eOrType : eOrType?.type;
  const def = BUILDINGS[type];
  let w = Math.max(1, Number(def?.w) || 1), h = Math.max(1, Number(def?.h) || 1);
  if (def?.rotateFootprint) {
    const dir = dirOverride !== undefined ? (Number(dirOverride) || 0) : (Number(eOrType?.dir) || 0);
    if (dir & 1) [w, h] = [h, w];
  }
  return { w, h };
}
export function entityCenter(e) {
  const { w, h } = footprintOf(e);
  return { x: (Number(e?.x) || 0) + w / 2, y: (Number(e?.y) || 0) + h / 2 };
}
export function distanceToEntity(e, x, y) {
  const { w, h } = footprintOf(e);
  const dx = x < e.x ? e.x - x : (x > e.x + w ? x - (e.x + w) : 0);
  const dy = y < e.y ? e.y - y : (y > e.y + h ? y - (e.y + h) : 0);
  return Math.hypot(dx, dy);
}
export function entityTiles(e) {
  const { w, h } = footprintOf(e);
  const list = [];
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) list.push({ x: e.x + dx, y: e.y + dy });
  return list;
}
export function entityAdjacentTiles(e) {
  const { w, h } = footprintOf(e);
  const out = [], seen = new Set();
  const add = (x, y) => { const k = y * W + x; if (!seen.has(k)) { seen.add(k); out.push({ x, y }); } };
  for (let dx = 0; dx < w; dx++) { add(e.x + dx, e.y - 1); add(e.x + dx, e.y + h); }
  for (let dy = 0; dy < h; dy++) { add(e.x - 1, e.y + dy); add(e.x + w, e.y + dy); }
  return out;
}
// 采矿机朝向正面的整条外沿都可以接料：2×2 朝右/朝左时上下两格都有效，3×3 时三格都有效。
// 返回顺序以原版旋转对应的主出料格优先，其余前沿格依次跟上。
export function entityOutputTiles(e, dir = e.dir || 0) {
  const { w, h } = footprintOf(e);
  const d = (((Math.trunc(Number(dir) || 0) % 4) + 4) % 4);
  const out = [];
  const add = (x, y) => { if (!out.some(t => t.x === x && t.y === y)) out.push({ x, y }); };
  if (d === 0) {
    const py = e.y + Math.floor((h - 1) / 2);
    add(e.x + w, py);
    for (let dy = 0; dy < h; dy++) add(e.x + w, e.y + dy);
  } else if (d === 1) {
    const px = e.x + Math.floor(w / 2);
    add(px, e.y + h);
    for (let dx = 0; dx < w; dx++) add(e.x + dx, e.y + h);
  } else if (d === 2) {
    const py = e.y + Math.floor(h / 2);
    add(e.x - 1, py);
    for (let dy = 0; dy < h; dy++) add(e.x - 1, e.y + dy);
  } else {
    const px = e.x + Math.floor((w - 1) / 2);
    add(px, e.y - 1);
    for (let dx = 0; dx < w; dx++) add(e.x + dx, e.y - 1);
  }
  return out;
}
export function entityOutputTile(e, dir = e.dir || 0) {
  return entityOutputTiles(e, dir)[0];
}
const PLAYER_COLORS = ['#4fa3ff', '#ffb84a', '#7ed36b', '#ff6b8a', '#c38cff', '#52d6d0', '#ff8b52', '#d9d95b'];
export const RELOAD_TIME = 1.6; // 更换弹匣耗时（秒）
export const INTERACT_RANGE = 8; // 拆除遗址 / 墓碑与客户端界面自动关闭的交互距离（格）

// 确定性随机数，用于配方概率产物，保证同一存档回放一致
function nextRand(state) {
  state.rngState = (Math.imul(state.rngState || 1, 1664525) + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

const LEGACY_TECH_ALIAS = {
  'electric-power': 'steam-power', 'advanced-electronics': 'advanced-circuit', 'laser-turrets': 'laser-turret',
  'railways': 'railway', 'production-science': 'production-science-pack', 'utility-science': 'utility-science-pack'
};
const LEGACY_ITEM_ALIAS = {
  'electric-motor': 'electric-engine-unit', 'rocket-control-unit': 'processing-unit',
  'train': 'locomotive', 'legacy-electric-motor': 'electric-engine-unit',
  'legacy-rocket-control-unit': 'processing-unit', 'legacy-train': 'locomotive'
};
// 已完成的非解锁类科技效果汇总。官方 2.0.77 的 21 类效果在这里统一解析，
// 供武器、炮塔、实验室、采矿机、机械臂、机器人与角色系统读取。
const TECH_MOD_CACHE = new WeakMap();
const EMPTY_TECH_MODS = Object.freeze({
  ammoDamage: {}, gunSpeed: {}, turretAttack: {}, artilleryRange: 0, followers: 0,
  bulkInserter: 0, inserterStack: 0, miningSpeed: 0, labSpeed: 0, invSlots: 0,
  workerSpeed: 0, workerStorage: 0, minerProd: 0, trainBraking: 0, flags: {}
});
export function getTechMods(state) {
  const arr = state?.research?.completed;
  if (!Array.isArray(arr) || !arr.length) return EMPTY_TECH_MODS;
  const key = arr.length + ':' + arr[arr.length - 1];
  const cached = TECH_MOD_CACHE.get(arr);
  if (cached && cached.key === key) return cached.mods;
  const mods = {
    ammoDamage: {}, gunSpeed: {}, turretAttack: {}, artilleryRange: 0, followers: 0,
    bulkInserter: 0, inserterStack: 0, miningSpeed: 0, labSpeed: 0, invSlots: 0,
    workerSpeed: 0, workerStorage: 0, minerProd: 0, trainBraking: 0, flags: {}
  };
  for (const tid of arr) {
    const tech = TECHS[tid];
    if (!tech) continue;
    for (const eff of tech.effects || []) {
      const m = Number(eff.modifier) || 0;
      switch (eff.type) {
        case 'ammo-damage': if (eff.ammo_category) mods.ammoDamage[eff.ammo_category] = (mods.ammoDamage[eff.ammo_category] || 0) + m; break;
        case 'gun-speed': if (eff.ammo_category) mods.gunSpeed[eff.ammo_category] = (mods.gunSpeed[eff.ammo_category] || 0) + m; break;
        case 'turret-attack': if (eff.turret_id) mods.turretAttack[eff.turret_id] = (mods.turretAttack[eff.turret_id] || 0) + m; break;
        case 'artillery-range': mods.artilleryRange += m; break;
        case 'maximum-following-robots-count': mods.followers += m; break;
        case 'bulk-inserter-capacity-bonus': mods.bulkInserter += m; break;
        case 'inserter-stack-size-bonus': mods.inserterStack += m; break;
        case 'character-mining-speed': mods.miningSpeed += m; break;
        case 'laboratory-speed': mods.labSpeed += m; break;
        case 'character-inventory-slots-bonus': mods.invSlots += m; break;
        case 'worker-robot-speed': mods.workerSpeed += m; break;
        case 'worker-robot-storage': mods.workerStorage += m; break;
        case 'mining-drill-productivity-bonus': mods.minerProd += m; break;
        case 'train-braking-force-bonus': mods.trainBraking += m; break;
        case 'cliff-deconstruction-enabled':
        case 'create-ghost-on-entity-death':
        case 'character-logistic-requests':
        case 'character-logistic-trash-slots':
        case 'vehicle-logistics':
        case 'mining-with-fluid':
        case 'unlock-circuit-network':
          if (eff.modifier) mods.flags[eff.type] = eff.modifier; break;
      }
    }
  }
  TECH_MOD_CACHE.set(arr, { key, mods });
  return mods;
}
function completeTech(state, techId, events) {
  const tech = TECHS[techId];
  if (!tech || state.research.completed.includes(techId)) return false;
  state.research.completed.push(techId);
  for (const rid of tech.unlock || []) if (RECIPES[rid] && !state.unlockedRecipes.includes(rid)) state.unlockedRecipes.push(rid);
  state.stats.researchDone = (state.stats.researchDone || 0) + 1;
  const isTrigger = !!tech.trigger;
  events?.push({ type: 'research', tech: techId, name: tech.name, trigger: isTrigger });
  if (isTrigger) events?.push({ type: 'toast', text: `科技「${tech.name}」条件达成，已自动解锁`, to: 'all' });
  events?.push({ type: 'sfx', name: 'tech' });
  // 完成前置科技后，可能让另一个已满足触发条件的科技立即生效
  checkTechTriggers(state, events);
  return true;
}
function triggerMet(state, tech) {
  const tr = tech?.trigger;
  if (!tr) return false;
  if (tr.type === 'craft-item') return (state.craftCounts?.[tr.item] || 0) >= (tr.count || 1);
  if (tr.type === 'mine-entity') return ((state.minedEntities?.[tr.entity] || state.minedEntities?.[tr.item]) || 0) >= (tr.count || 1);
  if (tr.type === 'send-item-to-orbit') return (state.minedEntities?.['orbit:' + tr.item] || 0) >= (tr.count || 1);
  return false;
}
export function checkTechTriggers(state, events) {
  for (const id of Object.keys(TECHS)) {
    const tech = TECHS[id];
    if (!tech.trigger || state.research.completed.includes(id)) continue;
    if (!(tech.prereq || []).every(q => state.research.completed.includes(q))) continue;
    if (!triggerMet(state, tech)) continue;
    completeTech(state, id, events);
  }
}
function recordCraft(state, item, n, events) {
  if (!item || n <= 0) return;
  state.craftCounts = state.craftCounts || {};
  state.craftCounts[item] = (state.craftCounts[item] || 0) + n;
  checkTechTriggers(state, events);
}
function recordMined(state, entityName, n = 1, events) {
  if (!entityName || n <= 0) return;
  state.minedEntities = state.minedEntities || {};
  state.minedEntities[entityName] = (state.minedEntities[entityName] || 0) + n;
  checkTechTriggers(state, events);
}
export function ensureStateCompat(state) {
  if (!state) return;
  if (!state.craftCounts) state.craftCounts = {};
  if (!state.minedEntities) state.minedEntities = {};
  if (!Array.isArray(state.followers)) state.followers = [];
  if (!Array.isArray(state.groundItems)) state.groundItems = [];
  if (!Number.isFinite(state.rngState)) state.rngState = ((state.seed || 1) ^ 0x9e3779b9) >>> 0;
  if (state.compatVersion >= 4) return;
  // 研究完成记录与科技 ID 迁移到官方 2.0 ID
  const oldCompleted = Array.isArray(state.research?.completed) ? state.research.completed : [];
  state.research = state.research || { current: null, queue: [], progress: 0, completed: [] };
  const mappedCompleted = [];
  for (const id of oldCompleted) { const nid = LEGACY_TECH_ALIAS[id] || id; if (TECHS[nid] && !mappedCompleted.includes(nid)) mappedCompleted.push(nid); }
  state.research.completed = mappedCompleted;
  state.research.queue = (state.research.queue || []).map(id => LEGACY_TECH_ALIAS[id] || id).filter(id => TECHS[id] && !mappedCompleted.includes(id));
  if (state.research.current) { const cur = LEGACY_TECH_ALIAS[state.research.current] || state.research.current; state.research.current = TECHS[cur] && !mappedCompleted.includes(cur) ? cur : (state.research.queue.shift() || null); }
  // 配方解锁迁移
  const un = new Set(START_RECIPES);
  for (const id of Object.keys(RECIPES)) {
    const r = RECIPES[id];
    if (r && r.enabledAtStart) un.add(id);
  }
  for (const tid of state.research.completed) for (const rid of TECHS[tid]?.unlock || []) if (RECIPES[rid]) un.add(rid);
  // 旧存档已解锁但新科技树里仍合法的手工配方保留
  for (const rid of state.unlockedRecipes || []) if (RECIPES[rid]) un.add(rid);
  state.unlockedRecipes = [...un];
  // 玩家物品迁移与新字段
  for (const p of Object.values(state.players || {})) {
    if (!p) continue;
    p.inv = p.inv || {};
    for (const [oldId, newId] of Object.entries(LEGACY_ITEM_ALIAS)) {
      const n = p.inv[oldId] || 0;
      if (n > 0 && oldId !== newId) { delete p.inv[oldId]; invAdd(p.inv, newId, n); }
    }
    if (!p.equippedWeapon) p.equippedWeapon = 'pistol';
    if (!p.armor) p.armor = null;
    ensureEquipGrid(p, ARMOR_GRID[p.armor] || null);
    ensurePlayerMagazines(p);
    p.craftQueue = Array.isArray(p.craftQueue) ? p.craftQueue.filter(j => RECIPES[j.recipe]) : [];
  }
  // 实体新字段（矿物机、核反应堆、模块、机器人数量等）
  for (const e of Object.values(state.entities || {})) {
    if (!e || e.ghost) continue;
    const def = BUILDINGS[e.type];
    if (!def) continue;
    if (def.moduleSlots && !Array.isArray(e.modules)) e.modules = [];
    if (def.roboport) ensureRoboportState(e);
    if (def.reactor) { e.inv = e.inv || {}; e.out = e.out || {}; e.burnLeft = e.burnLeft || 0; }
    if (def.logistic && ['provider', 'requester', 'buffer', 'storage'].includes(def.logistic)) e.inv = e.inv || {};
    if (def.vehicle) { e.inv = e.inv || {}; ensureEquipGrid(e, VEHICLE_GRID[def.vehicle.kind] || null); }
  }
  // v4：给旧存档水体补鱼群，保证旧存档也能捕捞生鱼制作蜘蛛机甲
  if (state.map?.terrain && state.map.ore && state.map.oreAmt) {
    const terrain = state.map.terrain, ore = state.map.ore, oreAmt = state.map.oreAmt;
    let hasFish = false;
    for (let i = 0; i < ore.length; i++) if (ore[i] === 8 && oreAmt[i] > 0) { hasFish = true; break; }
    if (!hasFish) {
      const seed = Number(state.seed) || 1;
      let added = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = IDX(x, y);
        if (terrain[i] === 1 && ore[i] === 0 && hash2(x, y, seed + 811) < 0.035) { ore[i] = 8; oreAmt[i] = 5; added++; }
      }
      if (!added) {
        for (let i = 0; i < terrain.length; i++) if (terrain[i] === 1) { ore[i] = 8; oreAmt[i] = 5; break; }
      }
    }
  }
  state.compatVersion = 4;
}

export { W as WORLD_W, H as WORLD_H, IDX as tileIndex, inMap, dist };

// ── 随机数与噪声 ────────────────────────────────────────────
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smoothNoise(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed), b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed), d = hash2(x0 + 1, y0 + 1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}
function fbm(x, y, seed) {
  return smoothNoise(x, y, seed) * 0.55 + smoothNoise(x * 2.1, y * 2.1, seed + 17) * 0.3 + smoothNoise(x * 4.3, y * 4.3, seed + 39) * 0.15;
}

// ── 新世界生成 ──────────────────────────────────────────────
export const PLAYER_REVEAL_RADIUS = 9;
// 官方 2.0.77 雷达持续揭示 7×7 区块（224×224 格），即中心外 3 个区块 = 96 格半径的方形区域，约每秒脉冲一次。
// 当前 384×384 地图仍短于 29×29 区块的远程扫描范围（14 区块 = 448 格），因此远程扫描在本图内不会超出持续覆盖区。
export const RADAR_REVEAL_RADIUS = 96;
export const RADAR_SCAN_INTERVAL = 1.0;
// 记录每个玩家上一次揭雾时所在的格子（运行期临时数据，不写入存档）
const fogSeenTile = new WeakMap();

// 黑雾机制已取消：保留全可见 fog 数组仅用于兼容旧存档与网络格式
export function ensureFog(state) {
  const n = W * H;
  if (!Array.isArray(state.fog) || state.fog.length !== n) state.fog = new Array(n).fill(1);
  return state.fog;
}
export function revealFogCircle(state, cx, cy, radius) {
  ensureFog(state);
  return [];
}
export function revealFogSquare(state, cx, cy, radius) {
  ensureFog(state);
  return [];
}
function updateFog(state, dt, events) {
  ensureFog(state);
}

// ── 原版区块污染 ──────────────────────────────────────────────
export const POLLUTION_CHUNK_SIZE = 32;
export const POLLUTION_CHUNKS_X = Math.ceil(W / POLLUTION_CHUNK_SIZE);
export const POLLUTION_CHUNKS_Y = Math.ceil(H / POLLUTION_CHUNK_SIZE);
// 原版 Factorio 2.0.77 建筑污染排放：每分钟污染值
const POLLUTION_PER_MINUTE = {
  'boiler': 30,
  'burner-mining-drill': 12,
  'electric-mining-drill': 10,
  'pumpjack': 10,
  'stone-furnace': 2,
  'steel-furnace': 4,
  'electric-furnace': 1,
  'oil-refinery': 6,
  'chemical-plant': 4,
  'centrifuge': 4,
  'assembling-machine-1': 4,
  'assembling-machine-2': 3,
  'assembling-machine-3': 2,
  'foundry': 6,
  'electromagnetic-plant': 4,
  'cryogenic-plant': 6
};
export function pollutionPerMinute(type) { return POLLUTION_PER_MINUTE[type] || 0; }
export function pollutionChunkIndexAt(x, y) {
  const cx = Math.max(0, Math.min(POLLUTION_CHUNKS_X - 1, Math.floor(x / POLLUTION_CHUNK_SIZE)));
  const cy = Math.max(0, Math.min(POLLUTION_CHUNKS_Y - 1, Math.floor(y / POLLUTION_CHUNK_SIZE)));
  return cy * POLLUTION_CHUNKS_X + cx;
}
export function ensurePollutionGrid(state) {
  const n = POLLUTION_CHUNKS_X * POLLUTION_CHUNKS_Y;
  if (!Array.isArray(state.pollutionGrid) || state.pollutionGrid.length !== n) {
    const old = Math.max(0, Number(state.pollution) || 0);
    const grid = new Array(n).fill(0);
    if (old > 0) {
      const sp = state.spawn || { x: Math.floor(W / 2), y: Math.floor(H / 2) };
      grid[pollutionChunkIndexAt(sp.x, sp.y)] = old;
    }
    state.pollutionGrid = grid;
  }
  return state.pollutionGrid;
}
export function chunkPollution(state, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= POLLUTION_CHUNKS_X || cy >= POLLUTION_CHUNKS_Y) return 0;
  const grid = state.pollutionGrid;
  return Array.isArray(grid) ? (grid[cy * POLLUTION_CHUNKS_X + cx] || 0) : 0;
}
export function pollutionAt(state, x, y) {
  const grid = state.pollutionGrid;
  if (!Array.isArray(grid)) return 0;
  return grid[pollutionChunkIndexAt(x, y)] || 0;
}
// 每个区块地表的自然吸收量（污染/秒），按原版地表表映射现有 terrain 类型
const TILE_POLLUTION_ABSORB = [0.000018, 0.000025, 0.000015, 0.000018, 0, 0.000015, 0.000015, 0.000018, 0.000018, 0.0000125];
function absorbPollutionChunks(state, grid, stepDt) {
  const terrain = state.map?.terrain, ore = state.map?.ore;
  const rates = new Array(POLLUTION_CHUNKS_X * POLLUTION_CHUNKS_Y).fill(0);
  if (Array.isArray(terrain)) {
    const w = W, csz = POLLUTION_CHUNK_SIZE;
    for (let y = 0; y < H; y++) {
      const cy = Math.floor(y / csz);
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const t = terrain[i] || 0;
        let a = TILE_POLLUTION_ABSORB[t] || 0;
        if (Array.isArray(ore) && ore[i] === 7) a += 0.001; // 树木按原版满叶状态吸收
        rates[cy * POLLUTION_CHUNKS_X + Math.floor(x / csz)] += a;
      }
    }
  }
  for (let i = 0; i < grid.length; i++) if (grid[i] > 0) grid[i] = Math.max(0, grid[i] - (rates[i] || 0) * stepDt);
}
function spreadPollutionChunks(state, grid, dtStep) {
  absorbPollutionChunks(state, grid, dtStep);
  const deltas = new Array(grid.length).fill(0);
  const cw = POLLUTION_CHUNKS_X, ch = POLLUTION_CHUNKS_Y;
  const move = 0.02; // 每 64 tick，每个相邻区块按源区块 2% 扩散
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    const i = cy * cw + cx, v = grid[i];
    if (v <= 15) continue;
    const out = v * move;
    let sent = 0;
    if (cx > 0) { deltas[i - 1] += out; sent += out; }
    if (cx < cw - 1) { deltas[i + 1] += out; sent += out; }
    if (cy > 0) { deltas[i - cw] += out; sent += out; }
    if (cy < ch - 1) { deltas[i + cw] += out; sent += out; }
    deltas[i] -= sent;
  }
  for (let i = 0; i < grid.length; i++) grid[i] = Math.max(0, grid[i] + deltas[i]);
}

function makeRuinLoot(type, rng) {
  const n = (min, max) => min + Math.floor(rng() * (max - min + 1));
  if (type === 'ruin-camp') {
    return {
      'iron-plate': n(12, 24), wood: n(6, 14), coal: n(10, 20),
      'copper-cable': n(4, 10), 'firearm-magazine': n(4, 8)
    };
  }
  if (type === 'ruin-workshop') {
    return {
      'iron-gear-wheel': n(6, 12), 'iron-plate': n(10, 20), 'electronic-circuit': n(4, 9),
      'transport-belt': n(4, 10), inserter: n(1, 3), 'copper-plate': n(6, 14)
    };
  }
  const loot = {
    'electronic-circuit': n(6, 12), 'advanced-circuit': n(2, 5), 'science-red': n(3, 7),
    battery: n(1, 3), 'steel-plate': n(3, 6)
  };
  if (rng() < 0.35) loot['processing-unit'] = 1;
  return loot;
}

const GEN_RES_KEYS = ['iron', 'copper', 'stone', 'coal', 'uranium', 'oil'];
function genNum(v, lo, hi, def = 1) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(lo, Math.min(hi, n));
}
function genResCfg(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return { enabled: r.enabled !== false, freq: genNum(r.freq, 0, 3, 1), size: genNum(r.size, 0.3, 2.5, 1), amt: genNum(r.amt, 0.2, 4, 1) };
}
// 地图编辑器参数归一化：所有默认值为 1 / true，保证默认预设与原有 createGame 输出完全一致
export function normalizeGen(raw) {
  const g = raw && typeof raw === 'object' ? raw : {};
  const r = g.res && typeof g.res === 'object' ? g.res : {};
  const l = g.land && typeof g.land === 'object' ? g.land : {};
  const e = g.enemy && typeof g.enemy === 'object' ? g.enemy : {};
  const a = g.adv && typeof g.adv === 'object' ? g.adv : {};
  const res = {};
  for (const k of GEN_RES_KEYS) res[k] = genResCfg(RES_MAP_KEYS[k] ? r[RES_MAP_KEYS[k]] : r[k]);
  return {
    // 地图类型（对应 Factorio 2.0 地貌页：常规 / 湖泊 / 岛屿），默认 normal 与旧地图输出完全一致
    mapType: ['normal', 'lakes', 'island'].includes(g.mapType) ? g.mapType : 'normal',
    res,
    land: {
      water: l.water !== false,
      waterSize: genNum(l.waterSize, 0.5, 2, 1), waterCoverage: genNum(l.waterCoverage, 0.5, 2, 1),
      forest: l.forest !== false,
      forestSize: genNum(l.forestSize, 0.5, 2, 1), forestCoverage: genNum(l.forestCoverage, 0, 2.5, 1),
      cliff: l.cliff !== false, cliffDensity: genNum(l.cliffDensity, 0, 2.5, 1),
      humiditySize: genNum(l.humiditySize, 0.5, 2, 1), humidityBias: genNum(l.humidityBias, 0.5, 1.5, 1),
      typeSize: genNum(l.typeSize, 0.5, 2, 1), typeBias: genNum(l.typeBias, 0.5, 1.5, 1)
    },
    enemy: {
      nests: e.nests !== false, freq: genNum(e.freq, 0, 3, 1), size: genNum(e.size, 0.5, 2.5, 1),
      peaceful: e.peaceful === true, attacks: e.attacks !== false,
      attackInterval: genNum(e.attackInterval, 0.4, 2.5, 1),
      startingArea: genNum(e.startingArea, 0.4, 2.5, 1),
      evoTime: genNum(e.evoTime, 0, 4, 1), evoKill: genNum(e.evoKill, 0, 4, 1), evoPollution: genNum(e.evoPollution, 0, 4, 1)
    },
    adv: { ruins: Math.round(genNum(a.ruins, 0, 30, 10)), creative: a.creative === true }
  };
}
// 编辑器资源键名与地图 ore 种类对应关系（允许 UI 使用 iron/copper 等直观键名，也兼容旧键名）
const RES_MAP_KEYS = { iron: 'iron', copper: 'copper', stone: 'stone', coal: 'coal', uranium: 'uranium', oil: 'oil' };
const RES_KIND_KEY = { 1: 'iron', 2: 'copper', 3: 'coal', 4: 'stone', 5: 'uranium', 6: 'oil' };

export function createGame(seed = 20261219, name = '新的星核', presetId = 'standard', options = {}) {
  const preset = MAP_PRESETS[presetId] || MAP_PRESETS.standard;
  const gen = normalizeGen(options && options.gen);
  const hasCustomGen = !!(options && options.gen && typeof options.gen === 'object');
  const noEnemies = !!(options && (options.noEnemies || options.peaceful)) || gen.enemy.peaceful || !gen.enemy.nests;
  const creative = !!(options && options.creative) || gen.adv.creative;
  const S = { x: Math.floor(W / 2), y: Math.floor(H / 2) };
  const state = {
    version: 1, seed, name, preset: preset.id, noEnemies, creative,
    createdAt: Date.now(), updatedAt: Date.now(),
    time: 0, dayTime: 0.26,
    w: W, h: H,
    spawn: { x: S.x, y: S.y },
    map: { terrain: new Array(W * H).fill(0), ore: new Array(W * H).fill(0), oreAmt: new Array(W * H).fill(0) },
    entities: {}, nextId: 1,
    players: {},
    research: { current: null, queue: [], progress: 0, completed: [] },
    unlockedRecipes: [...START_RECIPES],
    craftCounts: {}, minedEntities: {}, rngState: (seed ^ 0x9e3779b9) >>> 0, compatVersion: 3,
    followers: [], lastUtility: 0,
    nests: [], nextEnemyId: 1,
    enemies: [], worms: [], acidShots: [], acidPuddles: [], nextShotId: 1, spitterAcc: 0, bots: [], circuits: [], blueprints: {},
    signals: {}, effects: [], deathMarkers: [], groundItems: [], chat: [],
    tasks: { tracked: null, entries: {}, stats: { manualHarvest: {} } },
    fog: new Array(W * H).fill(1),
    victory: false, rocketsLaunched: 0, rocketPartsMax: 100,
    pollution: 0, evolution: 0,
    pollutionGrid: new Array(POLLUTION_CHUNKS_X * POLLUTION_CHUNKS_Y).fill(0),
    pollTimer: 0, pollutionRate: 0,
    attackTimer: noEnemies ? 1e9 : 60, nestTimer: noEnemies ? 1e9 : 8, botTimer: 0, circuitTimer: 0,
    stats: { itemsProduced: 0, enemiesKilled: 0, buildingsBuilt: 0, researchDone: 0 },
    _tileMap: new Map()
  };
  if (hasCustomGen) state.gen = gen;
  if (creative) unlockCreativeContent(state);
  const rng = mulberry32(seed);
  const layoutRng = mulberry32((seed ^ 0x7f4a7c15) >>> 0);
  const TAU = Math.PI * 2;
  const { terrain, ore, oreAmt } = state.map;
  const GL = gen.land, GR = gen.res, GE = gen.enemy;
  const mapType = gen.mapType || 'normal';
  const patchMult = preset.patchMult ?? 1;
  const oreMult = preset.oreMult ?? 1;
  const baseWater = preset.water ?? 0.325;
  const waterLevel = GL.water ? baseWater + (GL.waterCoverage - 1) * 0.085 + (mapType === 'lakes' ? 0.06 : 0) : -999;
  const effectiveStartingArea = (preset.startingArea ?? 1) * GE.startingArea;

  // 地形：按 Factorio 2.0.77 原版 Nauvis 默认地图规则校准（地貌连续、大片草地/泥地/荒漠、成片森林与湖泊）
  // terrain 值：0 草地 / 1 水 / 2 沙地 / 3 泥地 / 4 悬崖 / 5 红沙漠 / 6 黄沙荒漠 / 7 干草地 / 8 林地草地 / 9 岩石高地（旧存档兼容）
  const treeCoverage = (preset.treeCoverage ?? 1) * (GL.forest ? GL.forestCoverage : 0);
  const humShift = (GL.humidityBias - 1) * 0.16;
  const typeShift = (GL.typeBias - 1) * 0.14;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // 低频域扭曲：让海岸线和群系边界呈自然弯曲，避免规则圆形/直线
      const wx = x + (fbm(x * 0.011 + 3.1, y * 0.011 - 7.9, seed + 401) - 0.5) * 24;
      const wy = y + (fbm(x * 0.011 - 8.7, y * 0.011 + 2.3, seed + 433) - 0.5) * 24;
      const baseElev = fbm(wx * 0.014 / GL.waterSize, wy * 0.014 / GL.waterSize, seed);
      // 湖泊类型：把低频大陆噪声与中频湖泊噪声混合，生成更多大小接近的独立湖泊；常规/岛屿仍用原高程
      const elev = mapType === 'lakes'
        ? baseElev * 0.55 + fbm(wx * 0.024 / GL.waterSize, wy * 0.024 / GL.waterSize, seed + 601) * 0.45
        : baseElev;
      const moisture = fbm(wx * 0.012 / GL.humiditySize - 13.7, wy * 0.012 / GL.humiditySize + 21.4, seed + 97) + humShift;
      const aux = fbm(wx * 0.010 / GL.typeSize + 7.3, wy * 0.010 / GL.typeSize - 11.8, seed + 173) + typeShift;
      const forest = fbm(wx * 0.040 / GL.forestSize + 19.1, wy * 0.040 / GL.forestSize - 5.3, seed + 211);
      let t = 0;
      if (elev < waterLevel) t = 1;
      else if (moisture >= 0.545) {
        // 湿润草地：成片林地 + 草地 + 少量泥地
        t = forest > 0.555 - (moisture - 0.545) * 1.1 ? 8 : (aux > 0.66 ? 3 : 0);
      } else if (moisture >= 0.47) {
        // 半湿润过渡带：草地与零星林地，低洼处为泥地
        t = forest > 0.585 ? 8 : (aux > 0.62 ? 3 : 0);
      } else if (moisture >= 0.405) {
        // 干燥过渡带：干草地与泥地
        t = aux > 0.595 ? 3 : 7;
      } else {
        // 干旱荒漠：aux（原版 terrain type）区分黄沙荒漠与红沙漠
        t = aux > 0.535 ? 5 : 6;
      }
      // 岛屿类型：以出生点为中心生成一座带自然岸线起伏的大岛，岛外全部为无尽海洋
      if (mapType === 'island') {
        const dx = (x - S.x) / (W * 0.34), dy = (y - S.y) / (H * 0.34);
        const ang = Math.atan2(dy, dx);
        const edge = 1 + (fbm(Math.cos(ang) * 1.7 + 11.3, Math.sin(ang) * 1.7 - 4.2, seed + 613) - 0.5) * 0.42;
        if (Math.hypot(dx, dy) > edge) t = 1;
      }
      terrain[IDX(x, y)] = t;
    }
  }
  // 湖岸与荒漠水岸生成一圈沙地（仅沙漠/干草地湖岸，草地湖岸保留草地，贴近原版 2.0 海岸表现）
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = IDX(x, y), t = terrain[i];
      if (t !== 5 && t !== 6 && t !== 7) continue;
      if (terrain[i - 1] === 1 || terrain[i + 1] === 1 || terrain[i - W] === 1 || terrain[i + W] === 1) terrain[i] = 2;
    }
  }
  // 整平一片区域：变成草地，并清掉矿石与树
  const clearArea = (cx, cy, r, t = 0) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(H, Math.ceil(cy + r + 1)); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(W, Math.ceil(cx + r + 1)); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= r + (hash2(x, y, seed + 7) - 0.5) * 1.4) { terrain[IDX(x, y)] = t; ore[IDX(x, y)] = 0; oreAmt[IDX(x, y)] = 0; }
      }
    }
  };
  clearArea(S.x + 0.5, S.y + 0.5, 7.2, 0);
  // 起始区保底：若出生点 46 格内被大湖/水域淹没超过 42%，按种子噪声回填部分水面为草地/森林，
  // 保留自然岸线，同时保证四种矿、小湖与出生点之间都有可通行陆地（湖泊预设极端种子也不会困在水中央）
  {
    let wCnt = 0, tot = 0;
    for (let y = Math.max(0, S.y - 46); y <= Math.min(H - 1, S.y + 46); y++) {
      for (let x = Math.max(0, S.x - 46); x <= Math.min(W - 1, S.x + 46); x++) {
        if ((x - S.x) * (x - S.x) + (y - S.y) * (y - S.y) > 46 * 46) continue;
        tot++;
        if (terrain[IDX(x, y)] === 1) wCnt++;
      }
    }
    const wRatio = wCnt / Math.max(1, tot);
    if (wRatio > 0.42) {
      const keepWater = 0.42 / wRatio;
      for (let y = Math.max(0, S.y - 46); y <= Math.min(H - 1, S.y + 46); y++) {
        for (let x = Math.max(0, S.x - 46); x <= Math.min(W - 1, S.x + 46); x++) {
          if ((x - S.x) * (x - S.x) + (y - S.y) * (y - S.y) > 46 * 46) continue;
          const i = IDX(x, y);
          if (terrain[i] === 1 && hash2(x, y, seed + 431) > keepWater) terrain[i] = hash2(x, y, seed + 733) < 0.35 ? 3 : 0;
        }
      }
    }
  }
  const landScore = (cx, cy, r) => {
    let ok = 0, total = 0;
    for (const [ox, oy] of [[0, 0], [r * 0.65, 0], [-r * 0.65, 0], [0, r * 0.65], [0, -r * 0.65], [r * 0.45, r * 0.45], [-r * 0.45, r * 0.45], [r * 0.45, -r * 0.45], [-r * 0.45, -r * 0.45]]) {
      const x = Math.round(cx + ox), y = Math.round(cy + oy);
      total++;
      if (inMap(x, y) && terrain[IDX(x, y)] !== 1 && terrain[IDX(x, y)] !== 4) ok++;
    }
    return ok / total;
  };
  const isLandish = (cx, cy, r, ratio = 0.7) => landScore(cx, cy, r) >= ratio;

  // 矿脉生成器：按原版 2.0 的不规则多叶矿块生成（主矿体 + 1~2 个偏置卫星矿体，噪声啃边）
  // 丰度公式按官方 rich(1) = slider * patch * max((1000 + d) / 2600, 1)：本作地图 640×640，d 远小于 1600，故无“越远越富”，只受矿种系数、起始区系数与矿块内位置影响
  const patch = (cx, cy, r, kind, baseAmt, opt = {}) => {
    const rr = r * patchMult;
    const amtMult = opt.amtMult ?? 1;
    const edge = opt.edge ?? 0.55;
    const minSpawn = opt.minSpawnDist ?? 4.6;
    const lobeRng = mulberry32(((seed ^ Math.imul(kind, 0x9e3779b1) ^ Math.imul(cx | 0, 374761393) ^ Math.imul(cy | 0, 668265263)) >>> 0));
    const lobes = [{ x: cx, y: cy, r: rr * 0.70 }];
    const extra = kind === 5 ? 1 : 2;
    for (let li = 0; li < extra; li++) {
      const a = lobeRng() * TAU;
      const off = rr * (0.40 + lobeRng() * 0.34);
      lobes.push({ x: cx + Math.cos(a) * off, y: cy + Math.sin(a) * off, r: rr * (0.38 + lobeRng() * 0.16) });
    }
    const bound = Math.ceil(rr * 1.55 + 2);
    for (let y = Math.max(0, Math.floor(cy - bound)); y < Math.min(H, Math.ceil(cy + bound)); y++) {
      for (let x = Math.max(0, Math.floor(cx - bound)); x < Math.min(W, Math.ceil(cx + bound)); x++) {
        const i = IDX(x, y);
        if (terrain[i] === 1 || terrain[i] === 4) continue;
        if (dist(x + 0.5, y + 0.5, S.x + 0.5, S.y + 0.5) < minSpawn) continue;
        let q = 0;
        for (let li = 0; li < lobes.length; li++) {
          const lb = lobes[li];
          const wob = (fbm(x * 0.21 + li * 9.3, y * 0.21 - li * 4.7, seed + kind * 61 + li * 13) - 0.5) * edge * 2.2;
          const d = Math.hypot(x + 0.5 - lb.x, y + 0.5 - lb.y) / Math.max(0.25, lb.r * (1 + wob));
          const v = 1 - d;
          if (v > q) q = v;
        }
        if (q <= 0.02) continue;
        const core = clamp(q, 0, 1);
        const richness = (0.66 + 0.9 * core) * (0.86 + hash2(x, y, seed + 77) * 0.28);
        ore[i] = kind;
        oreAmt[i] = baseAmt === 'inf' ? 1e9 : Math.round(baseAmt * oreMult * amtMult * richness);
      }
    }
  };
  const siteEff = (r) => r * patchMult * 1.48;

  // 一级资源（起始区保底）：在出生点周围一片区域内随机刷新铁、铜、煤、石各一处与一处小湖。
  // 四种矿不再排成等距圆环：距离按 4 个不同档位随机分配，方位分成“一侧三处 + 另一侧一处”的自然簇状，
  // 各矿块半径也按矿种与种子随机浮动（铁/煤偏大、铜居中、石偏小），避免围成一圈且大小雷同。
  const starterDefs = [
    { kind: 1, key: 'iron', r: 7.6, rMin: 0.94, rMax: 1.16, amt: Math.round(4500 * 1.5) },   // 铁矿 6750，最大片
    { kind: 2, key: 'copper', r: 5.9, rMin: 0.86, rMax: 1.03, amt: Math.round(3800 * 1.2) }, // 铜矿 4560，中等偏小
    { kind: 3, key: 'coal', r: 6.6, rMin: 0.88, rMax: 1.08, amt: Math.round(3600 * 1.1) },   // 煤田 3960，中等偏大
    { kind: 4, key: 'stone', r: 4.9, rMin: 0.84, rMax: 0.94, amt: Math.round(3400 * 1.1) }   // 石料 3740，最小片
  ].filter(def => GR[def.key].enabled);
  const starterSites = [];
  let starterLake = null;
  const spawnCx = S.x + 0.5, spawnCy = S.y + 0.5;
  const shuffleArr = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(layoutRng() * (i + 1)); const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; } return arr; };
  // 出生点附近的小湖：随机方位 + 随机岸距（约 8.5–23.5 格），保证婴儿期可取水又不贴脸
  if (GL.water) {
    const lakeR = (4.5 + layoutRng() * 0.5) * clamp(GL.waterSize, 0.8, 1.3);
    let lake = null, fallbackLake = null, fallbackScore = -99;
    for (let tries = 0; tries < 700; tries++) {
      const lakeAng = layoutRng() * TAU;
      const lakeGap = 8.5 + layoutRng() * 15; // 湖岸距出生点约 8.5–23.5 格
      const lakeRad = lakeR * 1.32 + lakeGap; // 湖心距出生点约 15–32 格
      const lakeCx = Math.round(S.x + Math.cos(lakeAng) * lakeRad) + 0.5;
      const lakeCy = Math.round(S.y + Math.sin(lakeAng) * lakeRad) + 0.5;
      const tx = Math.floor(lakeCx), ty = Math.floor(lakeCy);
      if (!inMap(tx, ty)) continue;
      const score = landScore(lakeCx, lakeCy, lakeR * 0.9);
      if (score > fallbackScore) { fallbackScore = score; fallbackLake = { cx: lakeCx, cy: lakeCy, r: lakeR }; }
      if (score < 0.55) continue;
      lake = { cx: lakeCx, cy: lakeCy, r: lakeR };
      break;
    }
    lake = lake || fallbackLake;
    if (lake) {
      const lakeCx = lake.cx, lakeCy = lake.cy, lakeR = lake.r;
      const lakeReach = Math.ceil(lakeR + 3);
      for (let y = Math.max(0, Math.round(lakeCy) - lakeReach); y <= Math.min(H - 1, Math.round(lakeCy) + lakeReach); y++) {
        for (let x = Math.max(0, Math.round(lakeCx) - lakeReach); x <= Math.min(W - 1, Math.round(lakeCx) + lakeReach); x++) {
          const wob = (fbm(x * 0.17 + 4.2, y * 0.17 - 8.1, seed + 19) - 0.5) * 2.4;
          const d = Math.hypot(x + 0.5 - lakeCx, (y + 0.5 - lakeCy) * 1.12);
          if (d < lakeR + wob) terrain[IDX(x, y)] = 1;
        }
      }
      // 湖泊外圈 1 格沙岸（只铺在陆地一侧）
      for (let y = Math.max(1, Math.round(lakeCy) - lakeReach); y <= Math.min(H - 2, Math.round(lakeCy) + lakeReach); y++) {
        for (let x = Math.max(1, Math.round(lakeCx) - lakeReach); x <= Math.min(W - 2, Math.round(lakeCx) + lakeReach); x++) {
          const i = IDX(x, y);
          if (terrain[i] === 1) continue;
          if (terrain[i - 1] === 1 || terrain[i + 1] === 1 || terrain[i - W] === 1 || terrain[i + W] === 1) terrain[i] = 2;
        }
      }
      starterLake = { cx: lakeCx, cy: lakeCy, r: lakeR };
      // 保留出生点中央一小块干净空地，避免湖岸和矿脉把多格建筑堵在出生点脚下
      clearArea(spawnCx, spawnCy, 6.0, 0);
    }
  }
  // 四个“矿心到出生点的空隙档位”（按矿块最远叶瓣 1.45r 估算），各矿随机占一档，彼此距离明显不同
  const gapBands = [[8.8, 11.0], [13.0, 15.8], [17.5, 20.8], [22.5, 26.5]];
  if (starterDefs.length) {
    let chosen = [];
    // 自然簇状布局：三处落在同一侧 ±70° 内，另一处落在另一侧，避免四矿像十字/圆环一样均匀围着出生点
    for (let attempt = 0; attempt < 160; attempt++) {
      const baseAng = layoutRng() * TAU;
      const clusterSide = layoutRng() < 0.5 ? 1 : -1;
      const offsets = shuffleArr([
        (layoutRng() - 0.5) * 0.25,
        clusterSide * (0.55 + layoutRng() * 0.45),
        -clusterSide * (0.62 + layoutRng() * 0.5),
        Math.PI + (layoutRng() - 0.5) * 0.9
      ]);
      const bandOrder = shuffleArr(gapBands.map((_, i) => i));
      const cand = [];
      let ok = true;
      for (let i = 0; i < starterDefs.length; i++) {
        const def = starterDefs[i];
        const sizeMult = clamp(GR[def.key].size, 0.6, 1.45);
        const r = clamp(def.r * sizeMult * (def.rMin + layoutRng() * (def.rMax - def.rMin)), 3.3, 11.2);
        const band = gapBands[bandOrder[i % bandOrder.length]];
        const gap = band[0] + layoutRng() * (band[1] - band[0]);
        const ang = baseAng + offsets[i % offsets.length] + (layoutRng() - 0.5) * 0.2;
        const rad = r * 1.45 + gap;
        if (rad > 41) { ok = false; break; }
        const cx = Math.round(S.x + Math.cos(ang) * rad), cy = Math.round(S.y + Math.sin(ang) * rad);
        if (!inMap(cx, cy) || terrain[IDX(cx, cy)] === 1) { ok = false; break; }
        const score = landScore(cx, cy, r * 1.05);
        const lakeGap = starterLake ? dist(cx + 0.5, cy + 0.5, starterLake.cx, starterLake.cy) - (starterLake.r * 1.2 + r * 1.3 + 2.5) : 10;
        let siteGap = 10;
        for (const p of cand) siteGap = Math.min(siteGap, dist(cx + 0.5, cy + 0.5, p.cx + 0.5, p.cy + 0.5) - ((p.r + r) * 1.16 + 2.2));
        if (score < 0.56 || lakeGap < 0 || siteGap < 0) { ok = false; break; }
        cand.push({ cx, cy, r, ang, rad, bandIdx: bandOrder[i % bandOrder.length], def });
      }
      if (ok && cand.length === starterDefs.length) { chosen = cand; break; }
    }
    // 兜底：极端水域/岩石地形下逐矿补齐，仍尽量占不同距离档位与不同方位
    if (chosen.length < starterDefs.length) {
      const usedBands = new Set(chosen.map(s => s.bandIdx));
      let missIdx = chosen.length;
      for (const def of starterDefs) {
        if (chosen.some(s => s.def === def)) continue;
        const sizeMult = clamp(GR[def.key].size, 0.6, 1.45);
        const r = clamp(def.r * sizeMult * (def.rMin + layoutRng() * (def.rMax - def.rMin)), 3.3, 11.2);
        const freeBands = [0, 1, 2, 3].filter(b => !usedBands.has(b));
        const assignedBand = freeBands.length ? freeBands[missIdx % freeBands.length] : missIdx % 4;
        let site = null, fb = null, fbq = -1e9;
        for (let tries = 0; tries < 2200; tries++) {
          const ang = layoutRng() * TAU;
          const gapBand = gapBands[tries < 1300 ? assignedBand : Math.floor(layoutRng() * gapBands.length)];
          const gapV = gapBand[0] + layoutRng() * (gapBand[1] - gapBand[0]);
          const rad = r * 1.45 + gapV;
          if (rad > 43) continue;
          const cx = Math.round(S.x + Math.cos(ang) * rad), cy = Math.round(S.y + Math.sin(ang) * rad);
          if (!inMap(cx, cy) || terrain[IDX(cx, cy)] === 1) continue;
          const score = landScore(cx, cy, r * 1.05);
          const lakeGap = starterLake ? dist(cx + 0.5, cy + 0.5, starterLake.cx, starterLake.cy) - (starterLake.r * 1.1 + r * 1.15 + 1.4) : 10;
          let siteGap = 10;
          for (const p of chosen) siteGap = Math.min(siteGap, dist(cx + 0.5, cy + 0.5, p.cx + 0.5, p.cy + 0.5) - ((p.r + r) * 0.95 + 1.6));
          const q = score + Math.min(0, lakeGap) * 0.1 + Math.min(0, siteGap) * 0.12;
          if (q > fbq) { fbq = q; fb = { cx, cy, r, ang, rad, bandIdx: assignedBand, def }; }
          if (score < 0.45 || lakeGap < 0 || siteGap < 0) continue;
          site = { cx, cy, r, ang, rad, bandIdx: assignedBand, def };
          break;
        }
        const pick = site || fb;
        if (pick) { chosen.push(pick); usedBands.add(pick.bandIdx); }
        missIdx++;
      }
    }
    for (const s of chosen) starterSites.push(s);
  }
  // 铺出生点的四个基础矿区；小幅整平会压住湖面边缘但不会覆盖湖心，保证抽水岸线仍在
  for (const site of starterSites) {
    const resCfg = GR[site.def.key];
    clearArea(site.cx + 0.5, site.cy + 0.5, site.r * patchMult * 0.62, 0);
    patch(site.cx + 0.5, site.cy + 0.5, site.r, site.def.kind, site.def.amt, { edge: 0.55, minSpawnDist: 7.2, amtMult: resCfg.amt });
  }
  // 二级与外围资源：按原版默认频率（每种矿各自均匀随机分布在地图可用陆地上，越靠外侧没有额外富集）
  // 矿点数量与原版默认 satellite 频率折算：铁 4、铜 3、煤 3、石 3；另加 2 处铀矿与 2 片油田
  const outerSites = starterSites.map(s => ({ x: s.cx + 0.5, y: s.cy + 0.5, r: siteEff(s.r), kind: s.def.kind }));
  const baseAmtFor = { 1: Math.round(4500 * 1.10), 2: Math.round(3800 * 1.10), 3: 3600, 4: 3400 }; // 原版常规富集系数
  const outerSpecs = [
    { kind: 1, count: 4, minR: 5.8, maxR: 9.6 },
    { kind: 2, count: 3, minR: 5.2, maxR: 8.6 },
    { kind: 3, count: 3, minR: 4.8, maxR: 8.2 },
    { kind: 4, count: 3, minR: 4.2, maxR: 7.2 }
  ];
  const findSite = (r, opt = {}) => {
    const minDist = opt.minDist ?? 34;
    const maxDist = opt.maxDist ?? (Math.min(W, H) / 2 - 26);
    const eff = siteEff(r);
    for (let tries = 0; tries < 700; tries++) {
      const ang = layoutRng() * TAU;
      const rad = minDist + Math.sqrt(layoutRng()) * Math.max(1, maxDist - minDist);
      const cx = Math.round(S.x + Math.cos(ang) * rad) + 0.5, cy = Math.round(S.y + Math.sin(ang) * rad) + 0.5;
      if (cx < eff + 8 || cy < eff + 8 || cx >= W - eff - 8 || cy >= H - eff - 8) continue;
      if (!isLandish(cx, cy, eff * 0.82, 0.72)) continue;
      if (outerSites.some(p => dist(p.x, p.y, cx, cy) < (p.r + eff) * 0.72 + 3)) continue;
      if (opt.avoidOil && outerSites.some(p => p.kind === 6 && dist(p.x, p.y, cx, cy) < 14 + eff)) continue;
      return { x: cx, y: cy, r: eff };
    }
    return null;
  };
  for (const spec of outerSpecs) {
    const cfg = GR[RES_KIND_KEY[spec.kind]];
    if (!cfg || !cfg.enabled) continue;
    const count = Math.max(0, Math.round(spec.count * cfg.freq));
    for (let c = 0; c < count; c++) {
      let site = null;
      const r = (spec.minR + layoutRng() * (spec.maxR - spec.minR)) * cfg.size;
      let rr = r;
      // 先按期望半径寻找位置；若失败则退到较小半径，再退到兜底陆地
      for (let retry = 0; retry < 4 && !site; retry++) {
        rr = r * (1 - retry * 0.16);
        site = findSite(rr);
      }
      if (!site) {
        for (let k = 0; k < 40 && !site; k++) {
          const ang = (k / 40) * TAU + layoutRng() * 0.15;
          const rad = (spec.kind === 1 ? 58 : spec.kind === 2 ? 82 : spec.kind === 3 ? 106 : 130) + layoutRng() * 60;
          const cx = Math.round(S.x + Math.cos(ang) * rad) + 0.5, cy = Math.round(S.y + Math.sin(ang) * rad) + 0.5;
          if (cx < 12 || cy < 12 || cx >= W - 12 || cy >= H - 12) continue;
          if (terrain[IDX(Math.floor(cx), Math.floor(cy))] === 1) continue;
          if (outerSites.some(p => dist(p.x, p.y, cx, cy) < (p.r + siteEff(rr)) * 0.6)) continue;
          site = { x: cx, y: cy, r: siteEff(rr) };
        }
      }
      if (!site) continue;
      outerSites.push({ ...site, kind: spec.kind });
      patch(site.x, site.y, rr, spec.kind, baseAmtFor[spec.kind] * (0.9 + layoutRng() * 0.2), { edge: 0.58, minSpawnDist: 6, amtMult: cfg.amt });
    }
  }

  // 铀矿：原版不在起始区生成，仅分布在外围陆地，矿块比基础矿小且更稀疏（base_density 0.9）
  {
    const cfg = GR.uranium;
    const count = cfg.enabled ? Math.max(0, Math.round(2 * cfg.freq)) : 0;
    for (let c = 0; c < count; c++) {
      let placed = false;
      for (let tries = 0; tries < 800 && !placed; tries++) {
        const ang = layoutRng() * TAU;
        const rad = 82 + Math.sqrt(layoutRng()) * (Math.min(W, H) / 2 - 100);
        const r = (3.6 + layoutRng() * 1.9) * cfg.size;
        const eff = siteEff(r);
        const cx = Math.round(S.x + Math.cos(ang) * rad) + 0.5, cy = Math.round(S.y + Math.sin(ang) * rad) + 0.5;
        if (cx < eff + 10 || cy < eff + 10 || cx >= W - eff - 10 || cy >= H - eff - 10) continue;
        if (dist(cx, cy, S.x, S.y) < 76) continue;
        if (!isLandish(cx, cy, eff * 0.82, 0.75)) continue;
        if (outerSites.some(p => dist(p.x, p.y, cx, cy) < (p.r + eff) * 0.72 + 4)) continue;
        outerSites.push({ x: cx, y: cy, r: eff, kind: 5 });
        patch(cx, cy, r, 5, 1450 * (0.9 + layoutRng() * 0.2), { edge: 0.52, minSpawnDist: 6, amtMult: cfg.amt });
        placed = true;
      }
    }
  }

  // 油田：原版 2.0 原油为无限资源，每片油田由多个分散的小油井组成（随机 2–4 井规模，基地密度折算为 2 片、每片 6–9 井）
  // 每口油井初始储量按原版最小值 60000、常规 300000 的区间取值；抽油机每周期 10 原油并衰减到 20%（world.js 生产中已实现）
  {
    const cfg = GR.oil;
    const fieldCount = cfg.enabled ? Math.max(0, Math.round(2 * cfg.freq)) : 0;
    const oilSize = clamp(cfg.size, 0.6, 1.6);
    const wellSpread = 5.8 * clamp(cfg.size, 0.75, 1.5);
    for (let f = 0; f < fieldCount; f++) {
      let placed = false;
      for (let tries = 0; tries < 900 && !placed; tries++) {
        const ang = layoutRng() * TAU;
        const rad = f === 0 ? 62 + Math.sqrt(layoutRng()) * 58 : 116 + Math.sqrt(layoutRng()) * 112;
        const cx = Math.round(S.x + Math.cos(ang) * rad), cy = Math.round(S.y + Math.sin(ang) * rad);
        if (cx < 14 || cy < 14 || cx >= W - 14 || cy >= H - 14) continue;
        if (!isLandish(cx, cy, 5.0 * oilSize, 0.8)) continue;
        if (outerSites.some(p => dist(p.x, p.y, cx, cy) < p.r + 7)) continue;
        const wells = [];
        const want = Math.max(3, Math.round((6 + Math.floor(layoutRng() * 4)) * clamp(oilSize, 0.7, 1.4)));
        for (let w = 0; w < want; w++) {
          for (let wt = 0; wt < 60; wt++) {
            const wa = layoutRng() * TAU, wd = Math.sqrt(layoutRng()) * wellSpread;
            const wx = Math.round(cx + Math.cos(wa) * wd), wy = Math.round(cy + Math.sin(wa) * wd);
            if (wx < 6 || wy < 6 || wx >= W - 6 || wy >= H - 6) continue;
            const wi = IDX(wx, wy);
            if (terrain[wi] === 1 || terrain[wi] === 4 || ore[wi] !== 0) continue;
            if (dist(wx, wy, S.x, S.y) < 58) continue;
            if (wells.some(o => dist(o.x, o.y, wx, wy) < 2.05)) continue;
            wells.push({ x: wx, y: wy });
            break;
          }
        }
        if (wells.length < Math.min(4, want)) continue;
        for (const wd of wells) {
          const wi = IDX(wd.x, wd.y);
          ore[wi] = 6; oreAmt[wi] = 1e9;
          outerSites.push({ x: wd.x + 0.5, y: wd.y + 0.5, r: 2.6, kind: 6 });
        }
        outerSites.push({ x: cx + 0.5, y: cy + 0.5, r: 8, kind: 6 });
        placed = true;
      }
    }
  }

  // 悬崖：按原版默认 100% 悬崖频率/规模折算，生成更长的蜿蜒岩脊（单条 22–60 格、连续性强、少碎点）
  // 原版起始区 100% 时内部不生成悬崖，这里以出生点 38 格（死亡世界 75% 时为 28.5 格）作为安全半径
  const cliffRatio = GL.cliff ? (preset.cliff ?? 0.020) * GL.cliffDensity : 0;
  const startingArea = effectiveStartingArea;
  const cliffSafe = 38 * startingArea;
  let landTiles = 0;
  for (let i = 0; i < W * H; i++) if (terrain[i] !== 1) landTiles++;
  const targetCliffs = Math.round(landTiles * cliffRatio);
  const cliffRng = mulberry32(((seed ^ 0x5f3759df) + 7919) >>> 0);
  const canCliff = (x, y) => {
    if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3) return false;
    const i = IDX(x, y);
    if (terrain[i] === 1 || terrain[i] === 4 || ore[i] !== 0 || oreAmt[i] !== 0) return false;
    return dist(x, y, S.x, S.y) >= cliffSafe;
  };
  const dirs4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let cliffCells = 0, ridgeTries = 0;
  while (cliffCells < targetCliffs && ridgeTries++ < 4000) {
    let x = 4 + Math.floor(cliffRng() * (W - 8)), y = 4 + Math.floor(cliffRng() * (H - 8));
    if (dist(x, y, S.x, S.y) < cliffSafe + 6) continue;
    const len = 22 + Math.floor(cliffRng() * 39);
    let d = Math.floor(cliffRng() * 4);
    for (let step = 0; step < len && cliffCells < targetCliffs; step++) {
      if (canCliff(x, y)) {
        terrain[IDX(x, y)] = 4; ore[IDX(x, y)] = 0; oreAmt[IDX(x, y)] = 0; cliffCells++;
        // 少量弯折处加厚一格，形成更自然的岩壁截面
        if (step % 5 === 2 && cliffRng() < 0.25) {
          const sx = x - dirs4[d][1], sy = y + dirs4[d][0];
          if (canCliff(sx, sy)) { terrain[IDX(sx, sy)] = 4; ore[IDX(sx, sy)] = 0; oreAmt[IDX(sx, sy)] = 0; cliffCells++; }
        }
      }
      // 方向惯性：多数时候直行，偶尔左右拐弯或折返，避免形成规则折线
      const turn = cliffRng();
      if (turn < 0.10) d = (d + 1) % 4;
      else if (turn < 0.20) d = (d + 3) % 4;
      else if (turn < 0.215) d = (d + 2) % 4;
      x += dirs4[d][0]; y += dirs4[d][1];
    }
  }

  // 树木：按原版 2.0 森林噪声与湿度分布——草地/干草地稀疏，林地草地成片较密，沙地/荒漠几乎无树，水上无树
  // 湖泊预设将树木覆盖率乘以 50%
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    const i = IDX(x, y), t = terrain[i];
    if (t !== 0 && t !== 8 && t !== 3 && t !== 7) continue;
    if (ore[i] !== 0) continue;
    if (dist(x, y, S.x, S.y) < 5.5) continue;
    const treeChance = (t === 8 ? 0.18 : t === 0 ? 0.016 : t === 3 ? 0.022 : 0.004) * treeCoverage;
    if (rng() < treeChance) { ore[i] = 7; oreAmt[i] = 100; }
  }

  // 虫巢：原版 2.0 敌方基地——远离起始区随机分布在外围陆地，避开矿脉、树木与油田；默认 6 处、死亡世界 12 处
  // 每处血量按 biter-spawner 原版 350（死亡世界规模 200% 折算为 700）
  const nestCount = noEnemies ? 0 : Math.min(Math.round((preset.nestCount ?? 6) * GE.freq), 24);
  const nestHp = Math.round(350 * (preset.nestHpMult ?? 1) * GE.size);
  const nestSafe = Math.max(60, 44 * MAP_SCALE * startingArea);
  const nestMaxR = Math.min(W, H) / 2 - 34;
  const nestSpotOk = (tx, ty) => {
    if (tx < 6 || ty < 6 || tx >= W - 6 || ty >= H - 6) return false;
    const tidx = IDX(tx, ty);
    if (terrain[tidx] === 1 || terrain[tidx] === 4 || ore[tidx] !== 0) return false;
    if (dist(tx, ty, S.x, S.y) < nestSafe) return false;
    if (state.nests.some(nt => dist(nt.x, nt.y, tx, ty) < 26)) return false;
    if (outerSites.some(p => dist(p.x, p.y, tx, ty) < p.r + 6)) return false;
    return true;
  };
  for (let i = 0; i < nestCount; i++) {
    let px = 0, py = 0, placed = false;
    for (let tries = 0; tries < 700 && !placed; tries++) {
      const ang = layoutRng() * TAU;
      const rad = nestSafe + Math.sqrt(layoutRng()) * Math.max(1, nestMaxR - nestSafe);
      const tx = Math.round(S.x + Math.cos(ang) * rad), ty = Math.round(S.y + Math.sin(ang) * rad);
      if (!nestSpotOk(tx, ty)) continue;
      px = tx; py = ty; placed = true;
    }
    if (!placed) {
      // 兜底：全图随机找可用陆地，保证巢穴数量与预设一致
      for (let tries = 0; tries < 4000 && !placed; tries++) {
        const tx = 8 + Math.floor(layoutRng() * (W - 16)), ty = 8 + Math.floor(layoutRng() * (H - 16));
        if (!nestSpotOk(tx, ty)) continue;
        px = tx; py = ty; placed = true;
      }
    }
    if (!placed) continue;
    state.nests.push({ id: state.nextId++, x: px, y: py, hp: nestHp, maxHp: nestHp, cooldown: 2.5 + rng() * 3.5, absorbed: 0 });
    const homeNest = state.nests[state.nests.length - 1];
    // 原版沙虫：作为敌方基地的固定防御炮台生成在虫巢附近，不占虫巢 7 只产兵上限。
    // 越靠近地图外围、预设越危险，沙虫等级越高；死亡世界有更高概率多生成 1 条。
    const distRatio = clamp((dist(px, py, S.x, S.y) - nestSafe) / Math.max(1, nestMaxR - nestSafe), 0, 1);
    const wormRoll = layoutRng() * 0.75 + distRatio * 0.35 + (preset.id === 'warlike' ? 0.12 : 0);
    const wormTier = wormRoll < 0.45 ? 0 : wormRoll < 0.72 ? 1 : wormRoll < 0.90 ? 2 : 3;
    const wormCount = 1 + (layoutRng() < (preset.id === 'warlike' ? 0.65 : 0.35) ? 1 : 0);
    for (let wi = 0; wi < wormCount; wi++) {
      let wx = 0, wy = 0, wPlaced = false;
      for (let tries = 0; tries < 80 && !wPlaced; tries++) {
        const wa = layoutRng() * TAU, wd = 3.5 + layoutRng() * 5.5;
        const tx = Math.round(px + Math.cos(wa) * wd), ty = Math.round(py + Math.sin(wa) * wd);
        if (tx < 4 || ty < 4 || tx >= W - 4 || ty >= H - 4) continue;
        const ti = IDX(tx, ty);
        if (terrain[ti] === 1 || terrain[ti] === 4 || ore[ti] !== 0) continue;
        if (entityAt(state, tx, ty)) continue;
        if (state.nests.some(nt => nt !== homeNest && dist(nt.x, nt.y, tx, ty) < 5)) continue;
        if (state.worms.some(w => dist(w.x, w.y, tx + 0.5, ty + 0.5) < 3)) continue;
        if (dist(tx, ty, S.x, S.y) < 36) continue;
        wx = tx; wy = ty; wPlaced = true;
      }
      if (wPlaced) spawnWorm(state, wx + 0.5, wy + 0.5, wormTier);
    }
  }
  // 遗址：分散在出生点 16–52 格的中近距离陆地上（半径随地图尺寸比例外扩），默认 10 处，可在高级设定里调整；拆除后回收里面的物资
  const baseRuinTypes = ['ruin-camp', 'ruin-camp', 'ruin-camp', 'ruin-camp', 'ruin-workshop', 'ruin-workshop', 'ruin-workshop', 'ruin-workshop', 'ruin-lab', 'ruin-lab'];
  const ruinCount = clamp(Math.round(gen.adv.ruins), 0, 30);
  const ruinTypes = Array.from({ length: ruinCount }, (_, i) => baseRuinTypes[i % baseRuinTypes.length]);
  const ruinRng = mulberry32((seed ^ 0x2c1b3c6d) >>> 0);
  const ruinPositions = [];
  let ruinAttempts = 0;
  while (ruinPositions.length < ruinTypes.length && ruinAttempts++ < 8000) {
    const ang = ruinRng() * Math.PI * 2, rad = (16 + ruinRng() * 36) * MAP_SCALE;
    const x = Math.round(S.x + Math.cos(ang) * rad), y = Math.round(S.y + Math.sin(ang) * rad);
    if (x < 6 || y < 6 || x >= W - 6 || y >= H - 6) continue;
    const i = IDX(x, y);
    if (terrain[i] === 1 || terrain[i] === 4 || ore[i] !== 0 || oreAmt[i] !== 0) continue;
    if (entityAt(state, x, y)) continue;
    if (ruinPositions.some(p => dist(p.x, p.y, x, y) < 7)) continue;
    if (state.nests.some(nt => dist(nt.x, nt.y, x, y) < 12)) continue;
    const type = ruinTypes[ruinPositions.length];
    const loot = makeRuinLoot(type, ruinRng);
    if (addEntity(state, type, x, y, 0, { inv: loot })) ruinPositions.push({ x, y });
  }
  // 鱼群：官方 2.0.77 中生鱼来自水体中游动的鱼群，每条鱼群可采集 5 条生鱼；陆地填埋会清除水里的鱼
  let lakeFish = 0, anyFish = false;
  const lakeWaterTiles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = IDX(x, y);
    if (terrain[i] !== 1 || ore[i] !== 0) continue;
    const inLake = !!starterLake && Math.hypot(x + 0.5 - starterLake.cx, y + 0.5 - starterLake.cy) <= starterLake.r + 1.2;
    if (inLake) lakeWaterTiles.push({ x, y, i });
    if (hash2(x, y, seed + 811) < 0.028) {
      ore[i] = 8; oreAmt[i] = 5; anyFish = true;
      if (inLake) lakeFish++;
    }
  }
  for (const t of lakeWaterTiles) {
    if (lakeFish >= 8) break;
    if (ore[t.i] !== 0) continue;
    ore[t.i] = 8; oreAmt[t.i] = 5; lakeFish++; anyFish = true;
  }
  if (!anyFish) {
    for (let y = 0; y < H && !anyFish; y++) for (let x = 0; x < W && !anyFish; x++) {
      const i = IDX(x, y);
      if (terrain[i] === 1 && ore[i] === 0) { ore[i] = 8; oreAmt[i] = 5; anyFish = true; }
    }
  }
  // 新存档初始只揭开出生点周围一小圈，其余区域保持未探索
  revealFogCircle(state, S.x + 0.5, S.y + 0.5, PLAYER_REVEAL_RADIUS);
  state.layoutVersion = LAYOUT_VERSION; // 新存档直接采用当前多格占格版本，加载时无需跑旧存档迁移
  return state;
}

// 旧版存档迁移：兼容 192×192 与 384×384 旧地图，把旧地图与全部实体整体平移到新地图中央，外围保留新生成的外圈资源、虫巢与遗址。
export function migrateLegacySave(data) {
  if (!data || !data.map) return null;
  const oldW = Number(data.w), oldH = Number(data.h);
  if (!Number.isInteger(oldW) || !Number.isInteger(oldH) || oldW <= 0 || oldH <= 0) return null;
  if (oldW === W && oldH === H) return null;
  if (oldW > W || oldH > H) return null;
  const oldN = oldW * oldH;
  if (data.map.terrain?.length !== oldN || data.map.ore?.length !== oldN || data.map.oreAmt?.length !== oldN) return null;
  const presetId = MAP_PRESETS[data.preset] ? data.preset : 'standard';
  const fresh = createGame(Number.isFinite(data.seed) ? data.seed : 20261219, data.name || '未命名存档', presetId, { noEnemies: !!data.noEnemies, creative: !!data.creative });
  const dx = Math.floor((W - oldW) / 2), dy = Math.floor((H - oldH) / 2);
  const insideOld = (x, y) => x >= dx && x < dx + oldW && y >= dy && y < dy + oldH;
  const oldFogOk = Array.isArray(data.fog) && data.fog.length === oldN;
  for (let y = 0; y < oldH; y++) {
    for (let x = 0; x < oldW; x++) {
      const oi = y * oldW + x, ni = (y + dy) * W + (x + dx);
      fresh.map.terrain[ni] = data.map.terrain[oi];
      fresh.map.ore[ni] = data.map.ore[oi];
      fresh.map.oreAmt[ni] = data.map.oreAmt[oi];
    }
  }
  const extRuins = Object.values(fresh.entities).filter(e => !insideOld(e.x, e.y)).map(e => ({ ...e }));
  const extNests = fresh.nests.filter(nt => !insideOld(nt.x, nt.y)).map(nt => ({ ...nt }));
  fresh.entities = {};
  fresh.nests = [];
  const oldPlayers = data.players || {};
  const skip = new Set(['version', 'w', 'h', 'map', 'entities', 'nests', 'fog', 'spawn', '_tileMap', 'bots', 'effects', 'signals', 'players', 'enemies', 'worms', 'acidShots', 'acidPuddles', 'followers', 'deathMarkers', 'groundItems', 'nextId', 'pollutionGrid', 'pollTimer', 'pollutionRate']);
  for (const key of Object.keys(data)) {
    if (!skip.has(key)) fresh[key] = data[key];
  }
  fresh.w = W; fresh.h = H;
  fresh.spawn = { x: (Number(data.spawn?.x) || 0) + dx, y: (Number(data.spawn?.y) || 0) + dy };
  fresh.nextId = Math.max(Number(data.nextId) || 1, 1);
  const oldEntities = data.entities || {};
  for (const id in oldEntities) {
    const e = { ...oldEntities[id] };
    e.x = (Number(e.x) || 0) + dx; e.y = (Number(e.y) || 0) + dy;
    fresh.entities[id] = e;
  }
  for (const e of extRuins) {
    e.id = fresh.nextId++;
    fresh.entities[e.id] = e;
  }
  const oldNests = Array.isArray(data.nests) ? data.nests : [];
  for (const nt of (fresh.noEnemies ? [] : oldNests)) {
    const copy = { ...nt };
    copy.x = (Number(copy.x) || 0) + dx; copy.y = (Number(copy.y) || 0) + dy;
    fresh.nests.push(copy);
  }
  for (const nt of extNests) {
    nt.id = fresh.nextId++;
    fresh.nests.push(nt);
  }
  fresh.players = oldPlayers;
  for (const pid in fresh.players) {
    const p = fresh.players[pid];
    p.x = (Number(p.x) || 0) + dx; p.y = (Number(p.y) || 0) + dy;
  }
  fresh.enemies = fresh.noEnemies ? [] : (Array.isArray(data.enemies) ? data.enemies : []);
  for (const en of fresh.enemies) {
    en.x = (Number(en.x) || 0) + dx; en.y = (Number(en.y) || 0) + dy;
    if (Number.isFinite(en.nestX)) en.nestX += dx;
    if (Number.isFinite(en.nestY)) en.nestY += dy;
  }
  fresh.acidShots = fresh.noEnemies ? [] : (Array.isArray(data.acidShots) ? data.acidShots : []);
  for (const s of fresh.acidShots) {
    for (const k of ['x', 'y', 'sx', 'sy', 'tx', 'ty']) if (Number.isFinite(s[k])) s[k] += k[0] === 'x' || k === 'sx' || k === 'tx' ? dx : dy;
  }
  fresh.worms = fresh.noEnemies ? [] : (Array.isArray(data.worms) ? data.worms : []);
  for (const w of fresh.worms) {
    if (Number.isFinite(w.x)) w.x += dx;
    if (Number.isFinite(w.y)) w.y += dy;
  }
  fresh.acidPuddles = fresh.noEnemies ? [] : (Array.isArray(data.acidPuddles) ? data.acidPuddles : []);
  for (const p of fresh.acidPuddles) {
    if (Number.isFinite(p.x)) p.x += dx;
    if (Number.isFinite(p.y)) p.y += dy;
  }
  fresh.followers = Array.isArray(data.followers) ? data.followers : [];
  for (const f of fresh.followers) {
    if (Number.isFinite(f.x)) f.x += dx;
    if (Number.isFinite(f.y)) f.y += dy;
  }
  fresh.deathMarkers = Array.isArray(data.deathMarkers) ? data.deathMarkers : [];
  for (const m of fresh.deathMarkers) {
    if (Number.isFinite(m.x)) m.x += dx;
    if (Number.isFinite(m.y)) m.y += dy;
  }
  fresh.groundItems = Array.isArray(data.groundItems) ? data.groundItems.map(g => ({ ...g })) : [];
  for (const g of fresh.groundItems) {
    if (Number.isFinite(g.x)) g.x += dx;
    if (Number.isFinite(g.y)) g.y += dy;
  }
  fresh._tileMap = new Map();
  rebuildTileMap(fresh);
  if (fresh.creative) refreshCreativeState(fresh);
  return fresh;
}

export function rebuildTileMap(state) {
  state._tileMap = new Map();
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.type === 'train') continue; // 列车不占用铁轨格
    const { w, h } = footprintOf(e);
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
      const tx = e.x + dx, ty = e.y + dy;
      if (tx >= 0 && ty >= 0 && tx < W && ty < H) state._tileMap.set(IDX(tx, ty), id);
    }
  }
}
export function getTileMap(state) {
  if (!state._tileMap) rebuildTileMap(state);
  return state._tileMap;
}
// 旧存档（fix57～fix70 的 1×1 或仅 2×2/3×3 布局）升级到完整 Factorio 占格：优先把多格建筑搬到最近的空地，实在放不下才拆除并返还物品
export function migrateFootprintLayout(state) {
  if (!state || (Number(state.layoutVersion) || 0) >= LAYOUT_VERSION) return { changed: false, refunded: [], relocated: [] };
  if (!state.entities) state.entities = {};
  if (!Array.isArray(state.groundItems)) state.groundItems = [];
  const oldLayout = Number(state.layoutVersion) || 0;
  // layoutVersion 1~3 的旧坐标是 1×1 锚点，放大后的多格建筑要居中摆回锚点；
  // layoutVersion 4 已经是新占格，只需要修复历史上多格建筑压住邻居的重叠，不再整体居中偏移。
  const legacyAnchor = oldLayout < 4;
  const players = Object.values(state.players || {}).filter(Boolean);
  const refundPlayer = players.find(p => p.online !== false) || players[0] || null;
  const list = Object.values(state.entities).filter(Boolean).sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
  const isExpandableTarget = (e) => {
    const { w, h } = footprintOf(e);
    return (w > 1 || h > 1) && !e.ghost && !BUILDINGS[e.type]?.ruin;
  };
  const targetIds = new Set(list.filter(isExpandableTarget).map(e => e.id));
  const occupied = new Map();
  const setOcc = (e) => {
    const { w, h } = footprintOf(e);
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
      const tx = e.x + dx, ty = e.y + dy;
      if (inMap(tx, ty)) occupied.set(IDX(tx, ty), e.id);
    }
  };
  const clearOcc = (id) => { for (const [k, v] of occupied) if (v === id) occupied.delete(k); };
  const blockedTile = (x, y) => {
    if (!inMap(x, y)) return true;
    const t = terrainAt(state, x, y);
    if (t === 1 || t === 4) return true;
    const o = oreAt(state, x, y);
    if (o.ore === 7 && o.amt > 0) return true;
    return false;
  };
  const canFit = (e, x, y) => {
    const { w, h } = footprintOf(e);
    if (x < 0 || y < 0 || x + w > W || y + h > H) return false;
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
      const tx = x + dx, ty = y + dy;
      if (blockedTile(tx, ty)) return false;
      const oid = occupied.get(IDX(tx, ty));
      if (oid && oid !== e.id) return false;
    }
    return true;
  };
  const refunded = [], relocated = [];
  const dropOrRefund = (ce) => {
    if (!ce) return;
    if (!ce.ghost) {
      if (refundPlayer) refundEntityToPlayer(ce, refundPlayer);
      else {
        const def = BUILDINGS[ce.type];
        if (def?.item) spawnGroundStack(state, def.item, 1, ce.x + 0.5, ce.y + 0.5);
        for (const [k, v] of Object.entries(ce.inv || {})) if (v > 0) spawnGroundStack(state, k, v, ce.x + 0.5, ce.y + 0.5);
        for (const [k, v] of Object.entries(ce.out || {})) if (v > 0) spawnGroundStack(state, k, v, ce.x + 0.5, ce.y + 0.5);
        for (const it of ce.items || []) if (it?.it && it.n > 0) spawnGroundStack(state, it.it, it.n, ce.x + 0.5, ce.y + 0.5);
      }
      refunded.push(ce.type);
    }
    clearOcc(ce.id);
    removeEntityById(state, ce.id);
  };
  // 先固定所有普通建筑（1×1、隧道等非扩张建筑），让放大的多格建筑给它们让路，绝不反向覆盖。
  for (const e of list) if (!targetIds.has(e.id)) setOcc(e);
  // 再按 id 从小到大处理多格建筑：无冲突原位保留，有冲突优先搬到附近空地，没位置才拆除返还。
  for (const e of list) {
    if (!state.entities[e.id] || !targetIds.has(e.id)) continue;
    const { w, h } = footprintOf(e);
    const oldX = e.x, oldY = e.y;
    const baseX = legacyAnchor ? oldX - Math.floor((w - 1) / 2) : oldX;
    const baseY = legacyAnchor ? oldY - Math.floor((h - 1) / 2) : oldY;
    let use = canFit(e, baseX, baseY) ? { x: baseX, y: baseY } : null;
    if (!use) {
      for (let r = 1; r <= 12 && !use; r++) {
        for (let oy = -r; oy <= r && !use; oy++) for (let ox = -r; ox <= r && !use; ox++) {
          if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
          const tx = baseX + ox, ty = baseY + oy;
          if (canFit(e, tx, ty)) use = { x: tx, y: ty };
        }
      }
    }
    if (!use) { dropOrRefund(e); continue; }
    const moved = (use.x !== oldX || use.y !== oldY);
    e.x = use.x; e.y = use.y;
    setOcc(e);
    if (moved) relocated.push({ id: e.id, type: e.type, from: { x: oldX, y: oldY }, to: { x: e.x, y: e.y } });
  }
  state.layoutVersion = LAYOUT_VERSION;
  state._entityRev = (Number(state._entityRev) || 0) + 1;
  state._taskCounts = null;
  rebuildTileMap(state);
  return { changed: true, refunded, relocated };
}

// 旧存档占格迁移结果转成给玩家看的一次性提示
export function formatFootprintMigrationNotice(res) {
  if (!res || !res.changed) return '';
  const moved = Array.isArray(res.relocated) ? res.relocated.length : 0;
  const refunded = Array.isArray(res.refunded) ? res.refunded.length : 0;
  if (!moved && !refunded) return '';
  const parts = [];
  if (moved) parts.push(`搬迁 ${moved} 座多格建筑`);
  if (refunded) parts.push(`拆除返还 ${refunded} 座`);
  return `旧存档已适配新占格：${parts.join('，')}；请检查基地布局`;
}
export function entityAt(state, x, y) {
  if (!inMap(x, y)) return null;
  const id = getTileMap(state).get(IDX(x, y));
  return id ? (state.entities[id] || null) : null;
}
export function terrainAt(state, x, y) {
  if (!inMap(x, y)) return 1;
  return state.map.terrain[IDX(x, y)];
}
export function oreAt(state, x, y) {
  if (!inMap(x, y)) return { ore: 0, amt: 0 };
  const i = IDX(x, y);
  return { ore: state.map.ore[i], amt: state.map.oreAmt[i] };
}
export function setOre(state, x, y, oreKind, amt, events) {
  const i = IDX(x, y);
  state.map.ore[i] = oreKind; state.map.oreAmt[i] = Math.max(0, Math.round(amt));
  if (events) events.push({ type: 'ore', i, ore: oreKind, amt: state.map.oreAmt[i] });
}
export function isWaterTile(state, x, y) { return terrainAt(state, x, y) === 1; }
export function isBlockedTerrain(t) { return t === 1 || t === 4; }
export function hasAdjacentWater(state, x, y) {
  for (const d of DIRS) if (isWaterTile(state, x + d.dx, y + d.dy)) return true;
  return false;
}

// ── 玩家 ────────────────────────────────────────────────────
export const STARTER_KIT = {
  'burner-mining-drill': 1, 'stone-furnace': 1, 'iron-plate': 8, pistol: 1
};
export const STARTER_MAGAZINE_COUNTS = { 'firearm-magazine': 10 };
export const CREATIVE_ITEM_COUNT = 9999;
export function unlockCreativeContent(state) {
  if (!state) return;
  state.creative = true;
  state.unlockedRecipes = Array.from(new Set([...(state.unlockedRecipes || []), ...Object.keys(RECIPES)]));
  state.research = state.research || { current: null, queue: [], progress: 0, completed: [] };
  state.research.current = null;
  state.research.queue = [];
  state.research.progress = 0;
  state.research.completed = Object.keys(TECHS);
  state.stats = state.stats || {};
  state.stats.researchDone = Math.max(state.stats.researchDone || 0, Object.keys(TECHS).length);
}
export function topUpCreativePlayer(player) {
  if (!player) return;
  player.inv = player.inv || {};
  for (const [item, def] of Object.entries(ITEMS)) {
    if (!def || def.fluid || (def.mag || 0) > 0) continue; // 弹匣走独立弹匣列表，不放进普通物品栏
    if ((player.inv[item] || 0) < 500) player.inv[item] = CREATIVE_ITEM_COUNT;
  }
  ensurePlayerMagazines(player);
  for (const type of MAGAZINE_ITEM_IDS) {
    let have = (player.magazines || []).filter(m => m.type === type && m.ammo > 0).length;
    while (have < 5) { addFullMagazine(player, type); have++; }
  }
  if (!player.activeMagId || !(player.magazines || []).some(m => m.id === player.activeMagId && m.ammo > 0)) {
    player.activeMagId = (player.magazines || []).find(m => m.ammo > 0)?.id || null;
  }
}
export function refreshCreativeState(state) {
  if (!state?.creative) return;
  unlockCreativeContent(state);
  for (const pid in state.players) topUpCreativePlayer(state.players[pid]);
}
export function addPlayer(state, id, name, colorIdx = 0) {
  const p = {
    id, name: String(name || '工程师').slice(0, 16), color: PLAYER_COLORS[colorIdx % PLAYER_COLORS.length],
    x: state.spawn.x, y: state.spawn.y, dir: 1, hp: 100, maxHp: 100,
    inv: { ...STARTER_KIT }, magazines: [], activeMagId: null, nextMagId: 1, ammoVersion: 2,
    reloadLeft: 0, reloadTotal: 0, reloadMagId: null,
    equippedWeapon: 'pistol', armor: null, equipGrid: null, speedBonus: 1, nightVision: false, beltImmunity: false,
    craftQueue: [], dead: false, respawn: 0, spawnGuard: 0,
    cooldown: 0, lastHarvest: -10, lastDamage: -10, lastMsg: 0, kills: 0, joinedAt: state.time, online: true
  };
  for (const [type, count] of Object.entries(STARTER_MAGAZINE_COUNTS)) {
    for (let i = 0; i < count; i++) addFullMagazine(p, type);
  }
  p.activeMagId = p.magazines[0]?.id || null;
  state.players[id] = p;
  if (state.creative) topUpCreativePlayer(p);
  return p;
}
export function removePlayer(state, id) {
  delete state.players[id];
}

// ── 物品栏辅助 ──────────────────────────────────────────────
export function invCount(inv, item) { return inv?.[item] || 0; }
export function invAdd(inv, item, n) {
  if (n <= 0) return 0;
  inv[item] = (inv[item] || 0) + n;
  return n;
}
export function invRemove(inv, item, n) {
  const have = inv[item] || 0;
  const take = Math.min(have, n);
  if (take <= 0) return 0;
  if (have - take <= 0) delete inv[item]; else inv[item] = have - take;
  return take;
}
// ── 弹匣系统：每个弹匣独立记录剩余子弹 ──────────────────────
export const MAGAZINE_ITEM_IDS = Object.keys(ITEMS).filter(k => (ITEMS[k].mag || 0) > 0);
export function isMagazineItem(item) { return (ITEMS[item]?.mag || 0) > 0; }
export function magazineCapacity(item) { return ITEMS[item]?.mag || 0; }
export function magazineDamage(item) { return ITEMS[item]?.damage || 0; }
export function ensurePlayerMagazines(player) {
  if (!player) return;
  if (!Array.isArray(player.magazines)) player.magazines = [];
  if (!Number.isFinite(player.nextMagId) || player.nextMagId < 1) player.nextMagId = 1;
  if (player.ammoVersion !== 2) {
    player.inv = player.inv || {};
    if ((player.inv.pistol || 0) <= 0) player.inv.pistol = 1;
    player.ammoVersion = 2;
  }
  const seen = new Set();
  const clean = [];
  for (const raw of player.magazines) {
    if (!raw || !isMagazineItem(raw.type)) continue;
    const cap = magazineCapacity(raw.type);
    let ammo = Number(raw.ammo);
    if (!Number.isFinite(ammo)) ammo = cap;
    ammo = clamp(Math.floor(ammo), 0, cap);
    if (ammo <= 0) continue;
    let id = raw.id;
    if (!id || seen.has(id)) {
      do { id = 'm' + (player.nextMagId++); } while (seen.has(id));
    }
    seen.add(id);
    const m = /^m(\d+)$/.exec(id);
    if (m) player.nextMagId = Math.max(player.nextMagId, Number(m[1]) + 1);
    clean.push({ id, type: raw.type, ammo });
  }
  player.magazines = clean;
  if (player.inv) {
    for (const type of MAGAZINE_ITEM_IDS) {
      const n = player.inv[type] || 0;
      if (n > 0) { delete player.inv[type]; for (let i = 0; i < n; i++) addFullMagazine(player, type); }
      else delete player.inv[type];
    }
  }
  if (!player.equippedWeapon) player.equippedWeapon = 'pistol';
  if (player.armor === undefined) player.armor = null;
  if (!Number.isFinite(player.reloadLeft)) player.reloadLeft = 0;
  if (!Number.isFinite(player.reloadTotal)) player.reloadTotal = 0;
  if (player.reloadMagId === undefined) player.reloadMagId = null;
  if (!Number.isFinite(player.spawnGuard)) player.spawnGuard = 0;
  const fits = m => m && m.ammo > 0 && magazineFitsWeapon(player.equippedWeapon, m.type);
  if (!player.activeMagId || !player.magazines.some(m => m.id === player.activeMagId && fits(m))) {
    const mag = player.magazines.find(fits) || null;
    player.activeMagId = mag?.id || null;
    if (player.reloadLeft > 0 && !player.magazines.some(m => m.id === player.reloadMagId && fits(m))) {
      player.reloadLeft = 0; player.reloadTotal = 0; player.reloadMagId = null;
    }
  }
}
// 武器与弹匣兼容性
export function weaponAmmoList(weaponId) { return ITEMS[weaponId]?.weapons || []; }
export function magazineFitsWeapon(weaponId, ammoType) {
  if (!weaponId || !ammoType) return false;
  const w = ITEMS[weaponId];
  if (!w?.gun) return false;
  return (w.weapons || []).includes(ammoType) || (weaponId === 'pistol' && ['firearm-magazine', 'piercing-rounds-magazine', 'uranium-rounds-magazine'].includes(ammoType));
}
export function addFullMagazine(player, type, ammo = null) {
  if (!player) return null;
  if (!Array.isArray(player.magazines)) player.magazines = [];
  const cap = magazineCapacity(type);
  if (!cap) return null;
  const amount = ammo == null ? cap : clamp(Math.floor(ammo), 0, cap);
  if (amount <= 0) return null;
  if (!Number.isFinite(player.nextMagId) || player.nextMagId < 1) player.nextMagId = 1;
  let id;
  do { id = 'm' + (player.nextMagId++); } while (player.magazines.some(m => m.id === id));
  const mag = { id, type, ammo: amount };
  player.magazines.push(mag);
  if (!player.activeMagId || !player.magazines.some(m => m.id === player.activeMagId)) player.activeMagId = id;
  return mag;
}
export function getActiveMagazine(player) {
  if (!player || !Array.isArray(player.magazines)) return null;
  if ((player.reloadLeft || 0) > 0) return null;
  const fits = m => m && m.ammo > 0 && magazineFitsWeapon(player.equippedWeapon, m.type);
  let mag = player.magazines.find(m => m.id === player.activeMagId && fits(m));
  if (!mag) {
    mag = player.magazines.find(fits) || null;
    player.activeMagId = mag?.id || null;
  }
  return mag;
}
function beginReloadForMag(player, mag) {
  player.activeMagId = mag.id;
  player.reloadLeft = RELOAD_TIME;
  player.reloadTotal = RELOAD_TIME;
  player.reloadMagId = mag.id;
}
export function selectPlayerMagazine(player, id) {
  if (!player || player.dead) return false;
  const mag = (player.magazines || []).find(m => m.id === id && m.ammo > 0);
  if (!mag || !magazineFitsWeapon(player.equippedWeapon, mag.type)) return false;
  if ((player.reloadLeft || 0) > 0) {
    if (player.reloadMagId === mag.id) return false;
  } else if (player.activeMagId === mag.id) {
    return false;
  }
  beginReloadForMag(player, mag);
  return true;
}
export function countPlayerMagazines(player, type = null) {
  return (player?.magazines || []).filter(m => m.ammo > 0 && (!type || m.type === type)).length;
}
export function playerTotalRounds(player) {
  return (player?.magazines || []).reduce((s, m) => s + (m.ammo || 0), 0);
}
export function consumePlayerMagazines(player, type, count = 1) {
  let need = count;
  while (need > 0) {
    const candidates = (player.magazines || []).filter(m => m.type === type && m.ammo > 0).sort((a, b) => a.ammo - b.ammo);
    const mag = candidates[0];
    if (!mag) return false;
    player.magazines = player.magazines.filter(m => m.id !== mag.id);
    if (player.activeMagId === mag.id) {
        if (player.reloadMagId === mag.id) { player.reloadLeft = 0; player.reloadTotal = 0; player.reloadMagId = null; }
        const next = (player.magazines || []).find(m => m.ammo > 0 && magazineFitsWeapon(player.equippedWeapon, m.type));
        if (next) beginReloadForMag(player, next);
        else { player.activeMagId = null; player.reloadLeft = 0; player.reloadTotal = 0; player.reloadMagId = null; }
      }
    need--;
  }
  return true;
}
export function givePlayerItem(player, item, n = 1) {
  if (!player || n <= 0) return;
  if (isMagazineItem(item)) { for (let i = 0; i < n; i++) addFullMagazine(player, item); }
  else invAdd(player.inv, item, n);
}
export function playerHasIngredients(player, ingredients, mult = 1) {
  for (const g of ingredients) {
    if (ITEMS[g.item]?.fluid) continue;
    const need = g.count * mult;
    const have = isMagazineItem(g.item) ? countPlayerMagazines(player, g.item) : (player.inv?.[g.item] || 0);
    if (have < need) return false;
  }
  return true;
}
export function playerConsumeIngredients(player, ingredients, mult = 1) {
  for (const g of ingredients) {
    if (ITEMS[g.item]?.fluid) continue;
    if (isMagazineItem(g.item)) consumePlayerMagazines(player, g.item, g.count * mult);
    else invRemove(player.inv, g.item, g.count * mult);
  }
}
export function invTotal(inv) { let s = 0; for (const k in inv) s += inv[k]; return s; }
export function invHasAll(inv, ingredients, mult = 1) {
  return ingredients.every(g => ITEMS[g.item]?.fluid || (inv[g.item] || 0) >= g.count * mult);
}
export function invConsumeAll(inv, ingredients, mult = 1) {
  for (const g of ingredients) if (!ITEMS[g.item]?.fluid) invRemove(inv, g.item, g.count * mult);
}
export function invGiveItems(state, player, items) {
  if (!player) return;
  for (const [k, v] of Object.entries(items)) if (v > 0) givePlayerItem(player, k, v);
}

// ── 建筑与库存容器 ──────────────────────────────────────────
export function entityDef(e) { return BUILDINGS[e.type]; }
export function chestCap(e) { return entityDef(e)?.chest?.cap ?? 100000; }
export function chestSlots(e) {
  const def = entityDef(e);
  if (def?.chest?.slots) return def.chest.slots;
  if (def?.vehicle) return 80; // 官方汽车/坦克/蜘蛛机甲各 80 格物品栏
  return 48;
}
export function itemStackSize(item) { return Math.max(1, ITEMS[item]?.stack || 1); }
export function invSlotsUsed(inv) {
  let used = 0;
  for (const k in inv) if (inv[k] > 0) used += Math.ceil(inv[k] / itemStackSize(k));
  return used;
}
// 箱子按官方栏位容量计算：每栏只放同一种物品，最多叠到该物品的堆叠上限。
export function containerRoomFor(e, item) {
  const stack = itemStackSize(item);
  const inv = e.inv || {};
  const used = invSlotsUsed(inv);
  const free = Math.max(0, chestSlots(e) - used);
  const cur = inv[item] || 0;
  const partial = cur % stack ? stack - (cur % stack) : 0;
  return free * stack + partial;
}
export function containerCapacityText(e) {
  return `${invSlotsUsed(e.inv || {})} / ${chestSlots(e)} 栏`;
}
export function containerName(e) { return e.train ? '列车车厢' : (BUILDINGS[e.type]?.name ?? '容器'); }

// 旧存档迁移：采矿机过去的内部产物缓冲改为掉在正面地面（不丢矿）
function flushLegacyMinerOut(state, e) {
  const items = Object.entries(e.out || {}).filter(([, v]) => v > 0);
  if (!items.length) return;
  if (!Array.isArray(state.groundItems)) state.groundItems = [];
  const outTiles = entityOutputTiles(e, e.dir || 0);
  // 优先掉在前沿没有被容器占用的格子，避免物品压在箱子/建筑下面无法拾取
  const out = outTiles.find(t => inMap(t.x, t.y) && !containerAt(state, t.x, t.y))
    || outTiles.find(t => inMap(t.x, t.y)) || { x: e.x, y: e.y };
  let fx = out.x, fy = out.y;
  if (!inMap(fx, fy)) { fx = e.x; fy = e.y; }
  for (const [item, n] of items) {
    state.groundItems.push({ id: 'g' + (state.nextId++), item, count: n, ammo: null, x: fx + 0.5, y: fy + 0.5, pickupDelay: 1.2, age: 0 });
  }
}

export function initEntityState(state, e, opts = {}) {
  const def = BUILDINGS[e.type];
  if (!def) return;
  try { Object.defineProperty(e, '_stateRef', { value: state, writable: true, enumerable: false, configurable: true }); } catch {}
  if (e.ghost) { e.items = undefined; return; }
  const id = e.id;
  if (def.belt || def.underground || def.splitter) { e.items = []; e.rr = 0; }
  if (def.belt) e.beltTurn = normalizeBeltTurn(e.beltTurn);
  if (def.underground || def.pipeGround) { e.role = e.role || 'entry'; e.pairId = e.pairId || null; }
  if (def.moduleSlots && !Array.isArray(e.modules)) e.modules = [];
  const usesFuel = !!(def.burner || def.inserter?.fuel || e.type === 'train');
  if (usesFuel) {
    e.fuel = e.fuel || 0;
    // 原版：燃料槽 1 格，最多堆叠 50 个煤炭（每格按该燃料的堆叠上限）；旧存档没有 fuelItem 时按煤炭迁移
    if (e.fuel > 0 && !e.fuelItem) {
      e.fuelItem = 'coal';
      const fv = fuelValue('coal') || 4e6;
      const cap = fuelSlotStackLimit(e, 'coal') * fv;
      e.fuel = Math.min(cap, Math.max(1, Math.ceil(e.fuel / fv - 1e-9)) * fv);
    }
    if (e.fuel <= 0) e.fuelItem = null;
    const fuelItem = e.fuelItem || 'coal';
    const cap = fuelCapEnergy(e, fuelItem);
    if (e.fuelItem) e.fuelMax = cap;
    else if (!e.fuelMax) e.fuelMax = cap;
  }
  if (def.inserter) {
    e.held = null; e.timer = 0; e.working = false; e.sat = 1;
    e.condSignal = e.condSignal || ''; e.condOp = e.condOp || '>'; e.condValue = e.condValue ?? 0;
  }
  if (def.chest) e.inv = e.inv || {};
  if (def.logistic === 'requester') e.requests = e.requests || {};
  if (def.machine) {
    if (isAutoFurnaceDef(def)) e.recipe = null;
    else e.recipe = e.recipe ?? null;
    e.progress = e.progress || 0; e.inv = e.inv || {}; e.out = e.out || {}; e.working = false; e.sat = 1;
  }
  if (def.miner) {
    e.progress = e.progress || 0; e.working = false; e.sat = 1;
    // 原版采矿机没有内部矿物槽：旧存档里遗留的输出缓冲改掉到正面地面，避免丢矿
    if (e.out && invTotal(e.out) > 0) flushLegacyMinerOut(state, e);
    delete e.out;
  }
  if (def.fluid) e.fluids = e.fluids || {};
  if (def.boiler) { e.working = false; e.sat = 1; }
  if (def.steamEngine) { e.produced = 0; e.sat = 1; }
  if (e.type === 'offshore-pump') e.sat = 1;
  if (def.pumpjack) e.sat = 1;
  if (def.solar) { e.produced = 0; }
  if (def.wind) { e.produced = 0; }
  if (def.repairStation) { e.working = false; e.sat = 0; }
  if (def.accumulator) { e.energy = e.energy ?? 0; e.energyMax = 5e6; e.produced = 0; e.charge = 0; }
  if (def.pole) { e.sat = 1; }
  if (def.lab) { e.inv = e.inv || {}; e.progress = e.progress || 0; e.working = false; e.sat = 1; }
  if (def.turret) { e.inv = e.inv || {}; e.cd = e.cd || 0; e.targetId = null; e.sat = 1; e.loadedMag = e.loadedMag || null; }
  if (def.roboport) { e.sat = 1; ensureRoboportState(e); }
  if (def.radar) { e.sat = 1; e.fogTimer = 0; }
  if (def.beacon) { e.sat = 0; }
  if (def.reactor) { e.inv = e.inv || {}; e.out = e.out || {}; e.burnLeft = e.burnLeft || 0; e.working = false; }
  if (def.heatExchanger) { e.working = false; }
  if (def.vehicle) {
    e.hp = e.hp || def.vehicle.hp; e.driverId = e.driverId || null; e.inv = e.inv || {};
    ensureEquipGrid(e, VEHICLE_GRID[def.vehicle.kind] || null);
  }
  if (def.circuitOut) {
    e.signal = e.signal || 'iron-plate'; e.value = e.value ?? 1;
    e.aSignal = e.aSignal || 'iron-plate'; e.op = e.op || '+'; e.bConst = e.bConst ?? 1; e.outSignal = e.outSignal || 'iron-plate';
    e.cmp = e.cmp || '>'; e.outValue = e.outValue ?? 1;
  }
  if (def.lamp) { e.lit = false; e.label = e.label || ''; }
  if (def.railStop) {
    e.stationName = e.stationName || ('车站 ' + id);
    if (!['off', 'load', 'unload'].includes(e.fluidMode)) e.fluidMode = 'off';
  }
  if (def.train) {
    e.cars = e.cars || [
      { km: 'loco', inv: {} }, { km: 'cargo', inv: {} }, { km: 'cargo', inv: {} }
    ];
    e.fuel = e.fuel || 0; e.fuelMax = 200e6;
    e.route = e.route || null; e.dist = e.dist || 0; e.state = e.state || 'idle';
    e.stationId = e.stationId || null; e.waitTimer = e.waitTimer || 0; e.carPos = e.carPos || null;
    e.cd = 0;
  }
  if (def.rocketSilo) { e.parts = e.parts || 0; e.inv = e.inv || {}; e.out = {}; e.sat = 1; }
}

export function addEntity(state, type, x, y, dir = 0, opts = {}) {
  const def = BUILDINGS[type];
  if (!def || !inMap(x, y)) return null;
  const { w, h } = footprintOf(type, dir);
  if (x + w > W || y + h > H) return null;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
    if (entityAt(state, x + dx, y + dy)) return null;
  }
  const id = state.nextId++;
  const e = { id, type, x, y, dir: dir & 3, hp: def.hp || 200, maxHp: def.hp || 200, ...opts };
  if (opts.ghost) e.ghost = true;
  initEntityState(state, e, opts);
  state.entities[id] = e;
  const tm = getTileMap(state);
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) tm.set(IDX(x + dx, y + dy), id);
  state._entityRev = (Number(state._entityRev) || 0) + 1;
  state._taskCounts = null;
  if ((def.underground || def.pipeGround) && !e.ghost) pairUnderground(state, e);
  return e;
}

// 列车直接停在铁轨上，不覆盖铁轨在图块表里的位置
export function addTrainOnRail(state, x, y, dir = 0, opts = {}) {
  const under = entityAt(state, x, y);
  if (!under || under.type !== 'rail') return null;
  const def = BUILDINGS.train;
  const id = state.nextId++;
  const e = { id, type: 'train', x, y, dir: dir & 3, hp: def.hp || 200, maxHp: def.hp || 200, ...opts };
  initEntityState(state, e, opts);
  state.entities[id] = e;
  // 列车不写入图块表，但新列车必须让按 entityRev 缓存的实体列表立即失效
  state._entityRev = (Number(state._entityRev) || 0) + 1;
  state._taskCounts = null;
  updateTrainCarPositions(state, e);
  return e;
}

// 撤掉列车或车厢实体，并归还占用标记
export function removeTrainById(state, id) {
  const e = state.entities[id];
  if (!e) return null;
  const under = entityAt(state, e.x, e.y);
  if (under && under.trainOccupied === e.id) under.trainOccupied = null;
  return removeEntityById(state, id);
}

export function removeEntityById(state, id) {
  const e = state.entities[id];
  if (!e) return null;
  if (e.type === 'train') {
    const under = entityAt(state, e.x, e.y);
    if (under && under.trainOccupied === e.id) under.trainOccupied = null;
  }
  if (BUILDINGS[e.type]?.vehicle) {
    for (const p of Object.values(state.players || {})) if (p && p.vehicleId === e.id) p.vehicleId = null;
  }
  if (BUILDINGS[e.type]?.tombstone && Array.isArray(state.deathMarkers)) {
    state.deathMarkers = state.deathMarkers.filter(m => m.tombstoneId !== e.id && m.id !== e.id);
  }
  if (e.type !== 'train') {
    const { w, h } = footprintOf(e);
    const tm = getTileMap(state);
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
      const k = IDX(e.x + dx, e.y + dy);
      if (tm.get(k) === e.id) tm.delete(k);
    }
  }
  delete state.entities[id];
  state._entityRev = (Number(state._entityRev) || 0) + 1;
  state._taskCounts = null;
  state.circuits = state.circuits.filter(c => c.a !== id && c.b !== id);
  delete state.signals[id];
  if ((BUILDINGS[e.type]?.underground || BUILDINGS[e.type]?.pipeGround) && e.pairId) {
    const other = state.entities[e.pairId];
    if (other) { other.pairId = null; }
  }
  if (e.type === 'train') e._removed = true;
  return e;
}

export function refundEntityToPlayer(e, player) {
  if (!player || !e || e.ghost) return;
  ensurePlayerMagazines(player);
  const def = BUILDINGS[e.type];
  const addInv = inv => { for (const [k, v] of Object.entries(inv || {})) if (v > 0) givePlayerItem(player, k, v); };
  if (e.items) for (const it of e.items) if (it.n > 0) givePlayerItem(player, it.it, it.n);
  if (e.inv) addInv(e.inv);
  if (e.out) addInv(e.out);
  // 炉子等燃烧设备的燃料以剩余能量保存，拆除时按燃料槽显示的数量折算成物品退回，不能直接丢掉
  if ((e.fuel || 0) > 0) {
    const fuelKind = e.fuelItem || 'coal';
    if (fuelValue(fuelKind) > 0) addInv({ [fuelKind]: fuelItemCount(e, fuelKind) });
  }
  // 正在加工的一轮原料在开工时已从输入槽扣除，拆除时按当前配方原样退回，避免半成品进度吞材料
  if ((e.progress || 0) > 0 && e.recipe && RECIPES[e.recipe]) {
    const inProgress = {};
    for (const g of RECIPES[e.recipe].ingredients || []) {
      if (!ITEMS[g.item]?.fluid && g.count > 0) inProgress[g.item] = (inProgress[g.item] || 0) + g.count;
    }
    addInv(inProgress);
  }
  if (e.cars) for (const c of e.cars) addInv(c.inv);
  if (e.loadedMag && isMagazineItem(e.loadedMag.type) && e.loadedMag.ammo > 0) addFullMagazine(player, e.loadedMag.type, e.loadedMag.ammo);
  // 机器人中心里额外装载的机器人归还给玩家
  if (e.robotExtras) for (const [k, v] of Object.entries(e.robotExtras)) if (v > 0) invAdd(player.inv, k, v);
  if (def.item) invAdd(player.inv, e.sourceItem || def.item, 1);
  // 列车车厢是实际挂在列车实体上的，拆除整列车时除车头外也要把每节车厢按物品返还
  if (e.type === 'train' && !e.staticWagon && Array.isArray(e.cars)) {
    for (const car of e.cars) {
      if (!car || car.km === 'loco') continue;
      const carItem = TRAIN_CAR_ITEM[car.km];
      if (carItem) invAdd(player.inv, carItem, 1);
    }
  }
  // 机器/电炉里安装的模块随建筑一起拆回
  if (Array.isArray(e.modules)) for (const m of e.modules) invAdd(player.inv, m, 1);
  if (def.machine?.cats?.includes('smelting') && e.recipe) {
    // 不返还配方本身
  }
}

// ── 燃料 ────────────────────────────────────────────────────
export function fuelValue(item) { return ITEMS[item]?.fuel || 0; }
// 原版燃料槽固定 1 格：煤炭/矿石等按物品堆叠上限（煤炭 50）；列车沿用 50 煤的总容量
export function fuelSlotStackLimit(e, item) {
  if (e?.type === 'train') return 50;
  return itemStackSize(item);
}
export function fuelCapEnergy(e, item) {
  if (e?.type === 'train') return 200e6;
  return fuelSlotStackLimit(e, item) * (fuelValue(item) || 0);
}
export function fuelMaxFor(e) {
  const def = BUILDINGS[e.type];
  if (e.type === 'train') return 200e6;
  if (def?.burner || def?.inserter?.fuel || def?.machine?.fuel) return fuelCapEnergy(e, 'coal');
  return 0;
}
export function fuelItemCount(e, item = null) {
  if (!e || !((e.fuel || 0) > 0)) return 0;
  const kind = item || e.fuelItem || 'coal';
  const fv = fuelValue(kind);
  if (fv <= 0) return 0;
  return Math.max(1, Math.ceil((e.fuel || 0) / fv - 1e-9));
}
// 燃料槽此刻还能放入多少个这种燃料（不同燃料不能混进同一格）
export function fuelRoom(e, item) {
  const fv = fuelValue(item);
  if (!e || fv <= 0) return 0;
  const cap = fuelCapEnergy(e, item);
  if ((e.fuel || 0) <= 0) return Math.floor(cap / fv + 1e-9);
  if (e.fuelItem && e.fuelItem !== item) return 0;
  return Math.max(0, Math.floor((cap - (e.fuel || 0)) / fv + 1e-9));
}
export function canTakeFuel(e, item) { return fuelValue(item) > 0 && (BUILDINGS[e.type]?.burner || BUILDINGS[e.type]?.inserter?.fuel || e.type === 'train'); }
export function addFuel(e, item, count = 1) {
  const fv = fuelValue(item);
  if (fv <= 0 || count <= 0) return 0;
  if ((e.fuel || 0) <= 0) { e.fuel = 0; e.fuelItem = item; }
  else if (!e.fuelItem) e.fuelItem = item;
  else if (e.fuelItem !== item) return 0;
  const cap = fuelCapEnergy(e, item);
  const room = Math.max(0, Math.floor((cap - (e.fuel || 0)) / fv + 1e-9));
  const put = Math.min(count, room);
  if (put <= 0) return 0;
  e.fuel = Math.min(cap, (e.fuel || 0) + put * fv);
  e.fuelMax = cap;
  return put;
}
export function burnFuel(e, dt) {
  const def = BUILDINGS[e.type];
  const usage = def.burner?.usage ?? (def.inserter?.fuel ? def.inserter.energy : 0);
  if (!usage) return false;
  if ((e.fuel || 0) <= 0) return false;
  e.fuel = Math.max(0, e.fuel - usage * dt);
  if (e.fuel <= 1e-6) { e.fuel = 0; e.fuelItem = null; }
  return true;
}

// ── 传送带 ──────────────────────────────────────────────────
// 传送带分为左右两条独立轨道（玩家视角：上轨/下轨），每轨每格最多 4 件，整格仍为 8 件
function laneOf(it) { return it && it.l === 1 ? 1 : 0; }
function laneSpace(b, lane) {
  if (!b || !b.items) return false;
  for (let i = 0; i < b.items.length; i++) {
    const it = b.items[i];
    if (laneOf(it) === lane && it.p < LANE_SPACING - 1e-6) return false;
  }
  return true;
}
function beltSpace(b, lane) {
  if (lane === 0 || lane === 1) return laneSpace(b, lane);
  return laneSpace(b, 0) || laneSpace(b, 1);
}
function insertBeltLane(b, item, n, lane, p = 0) {
  const l = lane === 1 ? 1 : 0;
  if (!laneSpace(b, l)) return false;
  b.items.unshift({ it: item, n, p, l });
  return true;
}
// 侧向并入时按源轨道在共享边上的实际横向位置插入目标轨道中段，避免物品瞬移到目标格入口
function laneSpaceAt(b, lane, p) {
  for (let i = 0; i < b.items.length; i++) {
    const it = b.items[i];
    if (laneOf(it) === lane && Math.abs(it.p - p) < LANE_SPACING - 1e-6) return false;
  }
  return true;
}
function insertBeltLaneAt(b, item, n, lane, p) {
  const l = lane === 1 ? 1 : 0;
  if (!laneSpaceAt(b, l, p)) return false;
  b.items.unshift({ it: item, n, p, l });
  return true;
}
function sideLoadEntryP(targetDir, enterDir, sourceLane) {
  const td = ((Math.round(Number(targetDir) || 0) % 4) + 4) % 4;
  const ed = ((Math.round(Number(enterDir) || 0) % 4) + 4) % 4;
  const off = sourceLane === 1 ? BELT_LANE_OFFSET : -BELT_LANE_OFFSET;
  const fd = DIRS[ed], ft = DIRS[td], rd = DIRS[(ed + 1) % 4];
  const wx = -fd.dx * 0.5 + rd.dx * off;
  const wy = -fd.dy * 0.5 + rd.dy * off;
  const lx = wx * ft.dx + wy * ft.dy;
  return Math.max(0.125, Math.min(0.875, 0.5 + lx));
}
export function beltInsert(b, item, n = 1, p = 0, lane) {
  if (!b || !b.items) return 0;
  let l;
  if (lane === 0 || lane === 1) {
    l = lane;
    if (!laneSpace(b, l)) return 0;
  } else {
    const free0 = laneSpace(b, 0), free1 = laneSpace(b, 1);
    if (!free0 && !free1) return 0;
    const next = b.nextLane === 1 ? 1 : 0;
    l = (next === 0 ? free0 : free1) ? next : (free0 ? 0 : 1);
    b.nextLane = l === 0 ? 1 : 0;
  }
  b.items.unshift({ it: item, n, p, l });
  return n;
}
function beltEntityDir(e) { return ((Math.round(Number(e?.dir) || 0) % 4) + 4) % 4; }
function splitterFrontTile(b) {
  const { w, h } = footprintOf(b);
  const dir = beltEntityDir(b);
  if (dir === 0) return { x: b.x + w - 1, y: b.y + Math.floor((h - 1) / 2) };
  if (dir === 1) return { x: b.x + Math.floor((w - 1) / 2), y: b.y + h - 1 };
  if (dir === 2) return { x: b.x, y: b.y + Math.floor((h - 1) / 2) };
  return { x: b.x + Math.floor((w - 1) / 2), y: b.y };
}
function targetOfBelt(e) {
  const outDir = BUILDINGS[e.type]?.belt ? beltExitDir(e.dir, e.beltTurn) : beltEntityDir(e);
  const d = DIRS[outDir];
  return { x: e.x + d.dx, y: e.y + d.dy, dir: outDir };
}
// 传送带交接规则：
// - 主入口：来料方向与目标朝向一致，保持原轨道进入；
// - 侧向并入（仅直行传送带）：从左/右侧垂直汇入，固定并入对应一侧轨道，不改变目标直行形状；
// - 迎面/背面撞入（来料方向与目标朝向相反）、弯道/分流器/地下入口的侧向一律不接收。
// 返回 { next, forceLane }，forceLane 为 null 表示保持来源轨道。
function canAcceptFromBelt(state, type, tx, ty, item, enterDir) {
  if (!inMap(tx, ty)) return null;
  const next = entityAt(state, tx, ty);
  if (!next || next.ghost || !(BUILDINGS[next.type].belt || BUILDINGS[next.type].underground || BUILDINGS[next.type].splitter)) return null;
  if (BUILDINGS[next.type].underground && next.role !== 'entry') return null; // 出口不能从后面进料
  const tdir = beltEntityDir(next);
  if (enterDir === undefined) return { next, forceLane: null };
  const d = ((Math.round(Number(enterDir) || 0) % 4) + 4) % 4;
  if (d === tdir) return { next, forceLane: null };
  // 所有直行传送带（基础/高速/极速）都可以从左右两侧并入：目标保持直行，物品并入靠来料一侧的轨道
  if (BUILDINGS[next.type]?.belt && normalizeBeltTurn(next.beltTurn) === 0) {
    if (d === (tdir + 1) % 4) return { next, forceLane: 0 };
    if (d === (tdir + 3) % 4) return { next, forceLane: 1 };
  }
  return null;
}
// 分流器：相对方向 0=前、1=左、2=右；e.splitterOutputs 为 3 位掩码（默认 1|4=前方+右侧）
const SPLITTER_REL_OFFSETS = [0, 3, 1];
function splitterMask(e) {
  const m = Number(e?.splitterOutputs);
  return (Number.isInteger(m) && m >= 1 && m <= 7) ? m : 5;
}
function splitterEnabledRels(mask) {
  const out = [];
  for (let i = 0; i < 3; i++) if (mask & (1 << i)) out.push(i);
  return out.length ? out : [0];
}
function splitterFilterItem(e) {
  const f = e?.splitterFilter;
  return f && ITEMS[f] && !ITEMS[f].fluid ? f : '';
}
function splitterFilterRel(e, mask) {
  const rels = splitterEnabledRels(mask);
  const n = Number(e?.splitterFilterOut);
  if ((n === 0 || n === 1 || n === 2) && rels.includes(n)) return n;
  return rels[0];
}
function splitterPriorityRel(e, mask) {
  const n = Number(e?.splitterPriority);
  if ((n === 0 || n === 1 || n === 2) && (mask & (1 << n))) return n;
  return -1;
}
function splitterOrderedRels(e, item) {
  const mask = splitterMask(e);
  let rels = splitterEnabledRels(mask);
  const filter = splitterFilterItem(e);
  const filterRel = splitterFilterRel(e, mask);
  if (filter && item === filter) return [filterRel];
  if (filter) {
    const others = rels.filter(r => r !== filterRel);
    if (others.length) rels = others;
  }
  const pri = splitterPriorityRel(e, mask);
  if (pri >= 0 && rels.includes(pri)) rels = [pri, ...rels.filter(r => r !== pri)];
  const n = rels.length;
  const start = (((Math.floor(Number(e.rr) || 0) % n) + n) % n);
  return rels.slice(start).concat(rels.slice(0, start));
}
function tryPushBelt(state, b, item, n, lane) {
  const l = lane === 1 ? 1 : 0;
  const def = BUILDINGS[b.type];
  if (def.underground && b.role === 'entry') {
    if (!b.pairId) return false;
    const exit = state.entities[b.pairId];
    if (!exit || exit.ghost || !exit.items || exit.role !== 'exit') return false;
    return insertBeltLane(exit, item.it, n, l);
  }
  let targets;
  if (def.splitter) {
    const base = splitterFrontTile(b);
    targets = splitterOrderedRels(b, item.it).map(rel => {
      const outDir = (beltEntityDir(b) + SPLITTER_REL_OFFSETS[rel]) % 4;
      const d = DIRS[outDir];
      return { x: base.x + d.dx, y: base.y + d.dy, dir: outDir };
    });
  } else {
    const t = targetOfBelt(b);
    targets = [t];
  }
  for (const t of targets) {
    const entry = canAcceptFromBelt(state, b.type, t.x, t.y, item.it, t.dir);
    if (!entry) continue;
    // 主入口轨道身份跟随行进方向固定（左轨始终左轨、右轨始终右轨）；侧向并入固定落到靠来料一侧的轨道，并从共享边实际并入位置插入
    const sideLoad = entry.forceLane === 0 || entry.forceLane === 1;
    const destLane = sideLoad ? entry.forceLane : l;
    const inserted = sideLoad
      ? insertBeltLaneAt(entry.next, item.it, n, destLane, sideLoadEntryP(beltEntityDir(entry.next), t.dir, l))
      : insertBeltLane(entry.next, item.it, n, destLane);
    if (!inserted) continue;
    if (def.splitter) b.rr = ((Math.floor(Number(b.rr) || 0) + 1) % 12);
    return true;
  }
  return false;
}
// 传送带每 tick 复用的分道缓冲区与比较器：避免每个带子每次创建 filter/sort 临时数组
const _beltLane0 = [], _beltLane1 = [];
const _beltCmpByP = (a, b) => a.p - b.p;
const _beltCmpFull = (a, b) => a.p - b.p || laneOf(a) - laneOf(b);
function updateBelt(state, e, dt) {
  if (!e.items || e.items.length === 0) return;
  const def = BUILDINGS[e.type];
  const speed = def.speed || 1.875;
  const move = speed * dt;
  const l0 = _beltLane0, l1 = _beltLane1;
  l0.length = 0; l1.length = 0;
  for (let i = 0; i < e.items.length; i++) {
    const it = e.items[i];
    const lane = laneOf(it);
    if (lane === 0) l0.push(it); else if (lane === 1) l1.push(it);
  }
  for (let lane = 0; lane < 2; lane++) {
    const arr = lane === 0 ? l0 : l1;
    if (!arr.length) continue;
    if (arr.length > 1) arr.sort(_beltCmpByP);
    let ahead = 1;
    for (let i = arr.length - 1; i >= 0; i--) {
      const it = arr[i];
      let np = Math.min(it.p + move, ahead, 1);
      if (i === arr.length - 1 && it.p + move >= 1) {
        if (tryPushBelt(state, e, it, it.n, lane)) {
          const idx = e.items.indexOf(it);
          if (idx >= 0) e.items.splice(idx, 1);
          continue;
        }
        np = 1;
      }
      it.p = Math.max(it.p, np);
      ahead = it.p - LANE_SPACING;
    }
  }
  if (e.items.length > 1) e.items.sort(_beltCmpFull);
}

// 地下传送带出入口配对
function pairUnderground(state, e) {
  const def = BUILDINGS[e.type];
  const sameKind = other => other && !other.ghost && other.type === e.type && (other.dir === e.dir || (def.pipeGround && other.dir === opposite(e.dir)));
  const d = DIRS[e.dir];
  e.role = 'entry'; e.pairId = null;
  const maxK = Math.max(1, Math.floor(def.ugMax || 4));
  // 看身后 1..maxK 格有没有同向且未配对的入口 → 当前是出口
  for (let k = 1; k <= maxK; k++) {
    const x = e.x - d.dx * k, y = e.y - d.dy * k;
    const prev = entityAt(state, x, y);
    if (!sameKind(prev)) continue;
    if (prev.role === 'entry' && !prev.pairId) { prev.pairId = e.id; e.pairId = prev.id; e.role = 'exit'; return; }
    break;
  }
  // 看前方 1..maxK 格有没有同向且未配对的出口 → 当前是入口
  for (let k = 1; k <= maxK; k++) {
    const x = e.x + d.dx * k, y = e.y + d.dy * k;
    const nxt = entityAt(state, x, y);
    if (!sameKind(nxt)) continue;
    if (nxt.role === 'exit' && !nxt.pairId) { nxt.pairId = e.id; e.pairId = nxt.id; e.role = 'entry'; return; }
    break;
  }
}

// ── 玩家采矿、射击、制作 ───────────────────────────────────
export function oreItem(ore) {
  return ({ 1: 'iron-ore', 2: 'copper-ore', 3: 'coal', 4: 'stone', 5: 'uranium-ore', 6: 'crude-oil', 7: 'wood' })[ore] || null;
}
export function harvestTile(state, player, x, y, events) {
  if (player.dead) return false;
  if (!inMap(x, y)) return false;
  const i = IDX(x, y);
  const ore = state.map.ore[i], amt = state.map.oreAmt[i];
  if (!ore || amt <= 0) return false;
  const tm = getTechMods(state);
  const harvestInterval = (ore === 8 ? 0.4 : 0.3) / (1 + (tm.miningSpeed || 0));
  if (state.time - player.lastHarvest < harvestInterval) return false;
  if (dist(player.x, player.y, x + 0.5, y + 0.5) > 4.2) return false;
  player.lastHarvest = state.time;
  if (ore === 8) { // 鱼群：每次捕捞获得 5 条生鱼，鱼群消失
    invAdd(player.inv, 'raw-fish', 5);
    setOre(state, x, y, 0, 0, events);
    events?.push({ type: 'harvest', x, y, item: 'raw-fish', n: 5 });
    events?.push({ type: 'toast', text: '捕捞到 5 条生鱼（可用来制作蜘蛛机甲）', to: player.id });
    return true;
  }
  if (ore === 7) {
    invAdd(player.inv, 'wood', 4);
    setOre(state, x, y, 0, 0, events);
    events.push({ type: 'harvest', x, y, item: 'wood', n: 4 });
    return true;
  }
  if (ore === 6) { // 原油不能手挖
    return false;
  }
  if (ore === 5) { // 官方：铀矿石必须由电动采矿机通入硫酸开采，不能手挖
    events?.push({ type: 'toast', text: '铀矿石不能用镐手挖，需要电动采矿机并接入硫酸', to: player.id });
    return false;
  }
  const item = oreItem(ore);
  invAdd(player.inv, item, 1);
  if (item === 'uranium-ore') recordMined(state, 'uranium-ore', 1, events);
  const tk = ensureTasks(state);
  tk.stats.manualHarvest[item] = (tk.stats.manualHarvest[item] || 0) + 1;
  const left = amt - 1;
  setOre(state, x, y, left <= 0 ? 0 : ore, left, events);
  events.push({ type: 'harvest', x, y, item, n: 1 });
  return true;
}

export function shoot(state, player, tx, ty, events) {
  if (player.dead || player.cooldown > 0) return;
  const driven = player.vehicleId ? state.entities[player.vehicleId] : null;
  if (driven && !driven.ghost && driven.driverId === player.id && BUILDINGS[driven.type]?.vehicle) {
    shootVehicle(state, player, driven, tx, ty, events);
    return;
  }
  ensurePlayerMagazines(player);
  let weapon = player.equippedWeapon || 'pistol';
  if (invCount(player.inv, weapon) <= 0) {
    if (invCount(player.inv, 'pistol') > 0) { weapon = 'pistol'; player.equippedWeapon = 'pistol'; }
    else { events.push({ type: 'sfx', name: 'empty', x: player.x, y: player.y }); player.cooldown = 0.25; return; }
  }
  const wdef = ITEMS[weapon] || {};
  if ((player.reloadLeft || 0) > 0) {
    player.cooldown = Math.max(player.cooldown || 0, 0.12);
    return;
  }
  const mag = getActiveMagazine(player);
  if (!mag) {
    events.push({ type: 'sfx', name: 'empty', x: player.x, y: player.y });
    events.push({ type: 'toast', text: `没有适配「${wdef.name || weapon}」的弹匣`, to: player.id });
    player.cooldown = 0.25; return;
  }
  const ammoKind = mag.type;
  const ammoDef = ITEMS[ammoKind] || {};
  mag.ammo -= 1;
  if (mag.ammo <= 0) {
    player.magazines = player.magazines.filter(m => m.id !== mag.id);
    const next = player.magazines.find(m => m.ammo > 0 && magazineFitsWeapon(weapon, m.type));
    if (next) beginReloadForMag(player, next);
    else { player.activeMagId = null; player.reloadLeft = 0; player.reloadTotal = 0; player.reloadMagId = null; }
  }
  const cd = (wdef.cooldown || 0.25) / (1 + (getTechMods(state).gunSpeed[ammoDef.ammoCat || 'bullet'] || 0));
  player.cooldown = cd;
  player.firing = Math.max(0.06, Math.min(0.18, cd));
  const techM = getTechMods(state);
  const dmgMult = (wdef.damageModifier || 1) * (1 + (techM.ammoDamage[ammoDef.ammoCat || 'bullet'] || 0));
  const dmg = (ammoDef.damage || 0) * dmgMult;
  const splash = ammoDef.splash || 0;
  const splashDmg = (ammoDef.splashDamage ?? ammoDef.damage ?? 0) * dmgMult;
  const range = wdef.range || 15;
  const minRange = wdef.minRange || 0;
  const angle = Math.atan2(ty - player.y, tx - player.x);
  const dToAim = dist(player.x, player.y, tx, ty);
  const reach = Math.min(range, Math.max(minRange, dToAim));
  const ix = player.x + Math.cos(angle) * reach, iy = player.y + Math.sin(angle) * reach;
  const cat = ammoDef.ammoCat || 'bullet';
  const isShotgun = cat === 'shotgun-shell';
  const isFlame = cat === 'flamethrower';
  const isAtomic = ammoKind === 'atomic-bomb' || cat === 'atomic-bomb';
  const heavy = isAtomic || cat === 'rocket' || cat === 'cannon-shell' || cat === 'artillery-shell';
  const color = isFlame ? '#ff8a3a' : (isShotgun ? '#ffd08a' : (splash ? '#ffb06a' : '#ffe28a'));
  const shotType = isFlame ? 'fire' : (isAtomic || heavy) ? 'explosion' : 'physical';
  const targets = allCombatTargets(state);
  let best = null, bestD = 1.15;
  for (const en of targets) {
    const d = dist(en.x, en.y, tx, ty);
    const pd = dist(en.x, en.y, player.x, player.y);
    if (d < bestD && pd <= range) { bestD = d; best = en; }
  }
  let bestNest = null, nestD = 1.6;
  for (const n of state.nests) {
    const d = dist(n.x + 0.5, n.y + 0.5, tx, ty);
    if (d < nestD && dist(n.x + 0.5, n.y + 0.5, player.x, player.y) <= range) { nestD = d; bestNest = n; }
  }
  const cx = best ? best.x : ix, cy = best ? best.y : iy;
  let hitSomething = false;
  const hitEnemy = (en, amount) => {
    if (!en || amount <= 0) return;
    hurtEnemy(state, en, amount, player.id, events, shotType); hitSomething = true;
  };
  const hurtNest = (nest, amount) => {
    if (!nest || amount <= 0) return;
    nest.hp -= amount; hitSomething = true;
    alertNestGuards(state, nest, player.id);
  };
  const areaEnemies = (x, y, radius, amountFn) => {
    for (const en of allCombatTargets(state)) {
      const d = dist(en.x, en.y, x, y);
      if (d <= radius) hitEnemy(en, typeof amountFn === 'function' ? amountFn(d) : amountFn);
    }
  };
  const areaNests = (x, y, radius, amountFn) => {
    for (const nest of [...state.nests]) {
      const d = dist(nest.x + 0.5, nest.y + 0.5, x, y);
      if (d <= radius + 0.6) hurtNest(nest, typeof amountFn === 'function' ? amountFn(d) : amountFn);
    }
  };
  const directTarget = best || bestNest;

  if (isFlame) {
    // 手持喷火器：官方 2.0.77 为 stream 武器，每 tick 冷却对 2.5 格范围造成 2 点火焰伤害（每发燃料消耗 1）
    areaEnemies(cx, cy, 2.5, dmg);
    areaNests(cx, cy, 2.5, dmg);
    events.push({ type: 'shot', x1: player.x, y1: player.y, x2: ix, y2: iy, color });
    events.push({ type: 'explosion', x: cx, y: cy, color: '#ff7a2a', ttl: 0.2 });
  } else if (isAtomic) {
    // 原子弹：直达 400 爆炸伤害 + 半径 7 格 100 伤害 + 半径 35 格 400 冲击波（距离 0→35 线性衰减 1→0.1）
    const at = ammoDef.atomic || { innerRadius: 7, innerDamage: 100, innerFalloff: 0.01, radius: 35, waveDamage: 400, waveMinModifier: 0.1 };
    const atomicEnemyDmg = d => {
      let total = 0;
      if (d <= at.radius) {
        const k = 1 - (1 - (at.waveMinModifier ?? 0.1)) * (d / at.radius);
        total += (at.waveDamage || 400) * dmgMult * k;
      }
      if (d <= at.innerRadius) {
        const k = 1 - (1 - (at.innerFalloff ?? 0.01)) * (d / at.innerRadius);
        total += (at.innerDamage || 100) * dmgMult * k;
      }
      if (d <= 1.5) total += 400 * dmgMult;
      return total;
    };
    areaEnemies(cx, cy, at.radius, atomicEnemyDmg);
    areaNests(cx, cy, at.radius, atomicEnemyDmg);
    events.push({ type: 'shot', x1: player.x, y1: player.y, x2: cx, y2: cy, color: '#fff2c0' });
    events.push({ type: 'explosion', x: cx, y: cy, color: '#fff0b0', ttl: 0.95 });
  } else if (isShotgun) {
    // 霰弹：12 或 16 颗弹丸，每颗 8 物理伤害；战斗霰弹枪再乘 1.2 伤害倍率
    const total = dmg * (ammoDef.pellets || 1);
    for (const en of allCombatTargets(state)) {
      if (dist(en.x, en.y, cx, cy) <= 2.1 && dist(en.x, en.y, player.x, player.y) <= range) hitEnemy(en, total);
    }
    for (const nest of [...state.nests]) {
      if (dist(nest.x + 0.5, nest.y + 0.5, tx, ty) <= 1.8 && dist(nest.x + 0.5, nest.y + 0.5, player.x, player.y) <= range) hurtNest(nest, total);
    }
    for (let k = 0; k < 3; k++) {
      const a = angle + (k - 1) * 0.05;
      events.push({ type: 'shot', x1: player.x, y1: player.y, x2: player.x + Math.cos(a) * reach, y2: player.y + Math.sin(a) * reach, color });
    }
  } else if (cat === 'artillery-shell') {
    // 火炮弹药：半径 4 格内 1000 物理 + 1000 爆炸，共 2000 伤害
    areaEnemies(cx, cy, splash || 4, ammoDef.damage * dmgMult);
    areaNests(cx, cy, splash || 4, ammoDef.damage * dmgMult);
    events.push({ type: 'shot', x1: player.x, y1: player.y, x2: cx, y2: cy, color: '#ffb06a' });
    events.push({ type: 'explosion', x: cx, y: cy, color: '#ffb04a', ttl: 0.55 });
  } else {
    // 直击目标（炮塔/火箭/加农炮的直击伤害只结算给主目标）
    if (directTarget) {
      const tx2 = bestNest && !best ? bestNest.x + 0.5 : best.x;
      const ty2 = bestNest && !best ? bestNest.y + 0.5 : best.y;
      if (best && directTarget === best) hitEnemy(best, dmg);
      else if (bestNest) hurtNest(bestNest, dmg);
      events.push({ type: 'shot', x1: player.x, y1: player.y, x2: tx2, y2: ty2, color });
    } else {
      events.push({ type: 'shot', x1: player.x, y1: player.y, x2: cx, y2: cy, color });
    }
    // 范围伤害：爆炸加农炮、爆炸火箭等
    if (splash > 0 && splashDmg > 0) {
      areaEnemies(cx, cy, splash, splashDmg);
      areaNests(cx, cy, splash, splashDmg);
      events.push({ type: 'explosion', x: cx, y: cy, color: '#ffb04a', ttl: 0.45 });
    }
    // 加农炮贯穿：主目标之外的敌人沿射线方向受到 piercing_damage
    if (ammoDef.pierce > 0 && directTarget) {
      const ux = Math.cos(angle), uy = Math.sin(angle);
      const px0 = bestNest && !best ? bestNest.x + 0.5 : best.x;
      const py0 = bestNest && !best ? bestNest.y + 0.5 : best.y;
      const primaryT = (px0 - player.x) * ux + (py0 - player.y) * uy;
      for (const en of allCombatTargets(state)) {
        if (en === best) continue;
        const relx = en.x - player.x, rely = en.y - player.y;
        const t = relx * ux + rely * uy;
        const perp = Math.abs(relx * uy - rely * ux);
        if (t > primaryT + 0.3 && t <= range && perp <= 0.8) hitEnemy(en, ammoDef.pierce * dmgMult);
      }
    }
    if (heavy && !(splash > 0 && splashDmg > 0)) events.push({ type: 'explosion', x: cx, y: cy, color: '#ffb04a', ttl: 0.35 });
  }
  events.push({ type: 'sfx', name: isFlame ? 'flame' : (heavy ? 'explosion' : 'shoot') });
}

export function startHandCraft(state, player, recipeId, count = 1) {
  const r = RECIPES[recipeId];
  if (!r || !state.unlockedRecipes.includes(recipeId)) return false;
  if (!(r.machineCats || [r.cat]).includes('hand')) return false;
  ensurePlayerMagazines(player);
  if (!playerHasIngredients(player, r.ingredients, 1)) return false;
  playerConsumeIngredients(player, r.ingredients, 1);
  const last = player.craftQueue[player.craftQueue.length - 1];
  if (last && last.recipe === recipeId && last.count < 99) last.count += count;
  else player.craftQueue.push({ recipe: recipeId, count, progress: 0 });
  return true;
}
function addCraftResults(state, player, r, events) {
  for (const g of r.results) {
    if (g.chance !== undefined && g.chance < 1 && nextRand(state) > g.chance) continue;
    if (isMagazineItem(g.item)) { for (let i = 0; i < g.count; i++) addFullMagazine(player, g.item); }
    else invAdd(player.inv, g.item, g.count);
    recordCraft(state, g.item, g.count, events);
  }
}
function updateCraftQueue(state, p, dt, events) {
  if (!p.craftQueue.length) return;
  ensurePlayerMagazines(p);
  const job = p.craftQueue[0];
  const r = RECIPES[job.recipe];
  if (!r) { p.craftQueue.shift(); return; }
  job.progress += dt;
  while (job.progress >= r.time) {
    job.progress -= r.time;
    addCraftResults(state, p, r, events);
    state.stats.itemsProduced += 1;
    job.count--;
    if (job.count <= 0) { p.craftQueue.shift(); break; }
    // 原料在入队时已按队列数量全部扣除，完成每一件后不能再重复扣材料
  }
}

// ── 流体网络 ────────────────────────────────────────────────
export function fluidCap(e) { return BUILDINGS[e.type]?.fluid?.cap ?? 0; }
export function fluidAmountOf(e, type) { return e.fluids?.[type] || 0; }
export function fluidNetwork(state, start) {
  const list = [], seen = new Set();
  if (!start || start.ghost || !BUILDINGS[start.type]?.fluid || !fluidCap(start)) return list;
  const q = [start]; seen.add(start.id);
  while (q.length) {
    const cur = q.shift(); list.push(cur);
    let edges;
    const fw = BUILDINGS[cur.type]?.w || 1, fh = BUILDINGS[cur.type]?.h || 1;
    if (fw === 1 && fh === 1) edges = DIRS.map(d => entityAt(state, cur.x + d.dx, cur.y + d.dy));
    else edges = entityAdjacentTiles(cur).map(t => entityAt(state, t.x, t.y));
    if (BUILDINGS[cur.type]?.pipeGround && cur.pairId) edges.push(state.entities[cur.pairId]);
    for (const n of edges) {
      if (n && !n.ghost && n.id !== start.id && !seen.has(n.id) && fluidCap(n) > 0 && BUILDINGS[n.type]?.fluid && (n.role !== 'exit' || BUILDINGS[cur.type]?.pipeGround || true)) {
        // 地下管道对的另一端可以跳过中间距离；普通管道只连相邻流体设备
        seen.add(n.id); q.push(n);
      }
    }
  }
  return list;
}
export function fluidNetworkAmount(state, start, type) {
  let s = 0;
  for (const e of fluidNetwork(state, start)) s += e.fluids?.[type] || 0;
  return s;
}
export function fluidNetworkRoom(state, start, type) {
  let s = 0;
  for (const e of fluidNetwork(state, start)) s += Math.max(0, fluidCap(e) - (e.fluids?.[type] || 0));
  return s;
}
export function fluidNetworkAdd(state, start, type, amount) {
  let left = amount;
  const net = fluidNetwork(state, start);
  for (const e of net) {
    const cap = fluidCap(e), cur = e.fluids?.[type] || 0, room = cap - cur;
    if (room <= 0) continue;
    const take = Math.min(room, left);
    e.fluids = e.fluids || {}; e.fluids[type] = cur + take; left -= take;
    if (left <= 1e-9) break;
  }
  return amount - left;
}
export function fluidNetworkTake(state, start, type, amount) {
  let left = amount;
  const net = fluidNetwork(state, start);
  for (const e of net) {
    const cur = e.fluids?.[type] || 0;
    if (cur <= 0) continue;
    const take = Math.min(cur, left);
    e.fluids[type] = cur - take; if (e.fluids[type] <= 1e-9) delete e.fluids[type];
    left -= take;
    if (left <= 1e-9) break;
  }
  return amount - left;
}

// ── 容器/机械的输入输出（供机械臂与采矿机使用）────────────────
// 所有炉子（石炉/钢炉/电炉）不再手动选配方：按投入的原料自动匹配对应熔炼配方
export function isAutoFurnaceDef(def) {
  return !!(def?.machine && def.machine.cats.includes('smelting'));
}
// 原版炉子：原料槽 1 格、产物槽 1 格，均按物品堆叠上限（铁矿石 50、铁板 100 等）
export function furnaceInputLimit(item) { return itemStackSize(item); }
export function furnaceOutputLimit(item) { return itemStackSize(item); }
// 自动熔炼配方列表按（已解锁配方数组、数组长度、机器品类）缓存：避免每台炉子每 tick 全量 filter+sort
let _furnaceRecipesUnlocked = null, _furnaceRecipesLen = -1, _furnaceRecipesCats = '', _furnaceRecipesList = [];
export function furnaceAutoRecipes(state, def) {
  if (!isAutoFurnaceDef(def)) return [];
  const unlocked = state?.unlockedRecipes;
  const catsKey = def.machine.cats.join(',');
  const len = unlocked ? unlocked.length : -1;
  if (_furnaceRecipesUnlocked === unlocked && _furnaceRecipesLen === len && _furnaceRecipesCats === catsKey) return _furnaceRecipesList;
  const cats = def.machine.cats;
  const list = [];
  for (const rid in RECIPES) {
    const r = RECIPES[rid];
    if (!r || !r.ingredients?.length || !r.results?.length) continue;
    let catOk = false;
    const rcats = r.machineCats || [r.cat];
    for (let i = 0; i < rcats.length; i++) if (cats.includes(rcats[i]) && rcats[i] !== 'hand') { catOk = true; break; }
    if (!catOk) continue;
    let hasFluid = false;
    for (let i = 0; i < r.ingredients.length; i++) if (ITEMS[r.ingredients[i].item]?.fluid) { hasFluid = true; break; }
    if (!hasFluid) for (let i = 0; i < r.results.length; i++) if (ITEMS[r.results[i].item]?.fluid) { hasFluid = true; break; }
    if (hasFluid) continue;
    if (unlocked && !unlocked.includes(r.id)) continue;
    list.push(r);
  }
  list.sort((a, b) => a.id.localeCompare(b.id));
  _furnaceRecipesUnlocked = unlocked; _furnaceRecipesLen = len; _furnaceRecipesCats = catsKey; _furnaceRecipesList = list;
  return list;
}
export function furnaceRecipeForItem(state, def, item) {
  const list = furnaceAutoRecipes(state, def);
  for (let i = 0; i < list.length; i++) {
    const ings = list[i].ingredients;
    for (let j = 0; j < ings.length; j++) if (ings[j].item === item) return list[i];
  }
  return null;
}
export function getMachineRecipe(e) { return e.recipe ? RECIPES[e.recipe] : null; }
export function machineAcceptsItem(e, item) {
  const def = BUILDINGS[e.type];
  if (!def) return false;
  if (def.chest || e.type === 'train') return true;
  if (e.type === 'lab') return ITEMS[item]?.cat === 'science';
  if (def.turret) return item === def.turret.ammo || item === def.turret.ammo2 || item === def.turret.ammo3;
  if (def.reactor) return item === 'uranium-fuel-cell';
  if (def.rocketSilo && item === 'satellite') return true;
  if (def.machine) {
    if (def.burner && fuelValue(item) > 0) return fuelRoom(e, item) > 0;
    if (isAutoFurnaceDef(def)) return !!furnaceRecipeForItem(null, def, item);
    const r = getMachineRecipe(e);
    if (r && r.ingredients.some(g => g.item === item)) return true;
    return false;
  }
  if (def.miner) {
    if (def.burner && fuelValue(item) > 0) return fuelRoom(e, item) > 0;
    return false;
  }
  if (def.boiler) return fuelValue(item) > 0 && fuelRoom(e, item) > 0;
  return false;
}
export function depositItem(state, target, item, n = 1, lane = undefined) {
  if (!target) return 0;
  if (target.items) { // 传送带
    if (BUILDINGS[target.type]?.underground && target.role !== 'entry') return 0;
    return beltInsert(target, item, n, 0, lane);
  }
  if (target.ghost) return 0;
  const def = BUILDINGS[target.type];
  if (!def) return 0;
  if (target.type === 'train') {
    // 机车只接收可燃燃料并直接加进燃料槽；货运/火炮车厢只收固体物品；液罐车厢只收流体
    if (target.km === 'loco') {
      if (fuelValue(item) <= 0) return 0;
      const room = fuelRoom(target.train, item);
      const take = Math.min(n, room);
      if (take <= 0) return 0;
      const put = addFuel(target.train, item, take);
      if (put > 0) target.fuel = target.train.fuel;
      return put;
    }
    const isFluid = !!ITEMS[item]?.fluid;
    if (target.km === 'fluid') {
      if (!isFluid || !target.car) return 0;
      const car = target.car;
      car.fluids = car.fluids || {};
      const curType = Object.keys(car.fluids).find(k => (car.fluids[k] || 0) > 1e-6);
      if (curType && curType !== item) return 0; // 液罐车厢一次只能装一种流体
      const used = trainCarFluidTotal(car);
      const take = Math.min(n, Math.max(0, FLUID_WAGON_CAP - used));
      if (take <= 0) return 0;
      car.fluids[item] = (car.fluids[item] || 0) + take;
      return take;
    }
    if (isFluid) return 0;
    const take = Math.min(n, Math.max(0, 3000 - invTotal(target.inv)));
    if (take <= 0) return 0;
    invAdd(target.inv, item, take);
    return take;
  }
  if (def.chest || def.vehicle) {
    const take = Math.min(n, containerRoomFor(target, item));
    if (take <= 0) return 0;
    invAdd(target.inv, item, take);
    return take;
  }
  if (def.turret) {
    if (item !== def.turret.ammo && item !== def.turret.ammo2 && item !== def.turret.ammo3) return 0;
    const have = invCount(target.inv, item);
    const take = Math.min(n, Math.max(0, 200 - have));
    if (take <= 0) return 0;
    invAdd(target.inv, item, take); return take;
  }
  if (target.type === 'lab') {
    if (ITEMS[item]?.cat !== 'science') return 0;
    const take = Math.min(n, Math.max(0, 50 - (target.inv[item] || 0)));
    if (take <= 0) return 0;
    invAdd(target.inv, item, take); return take;
  }
  if (def.reactor) {
    if (item !== 'uranium-fuel-cell') return 0;
    const take = Math.min(n, Math.max(0, 10 - (target.inv[item] || 0)));
    if (take <= 0) return 0;
    invAdd(target.inv, item, take); return take;
  }
  if (def.rocketSilo && item === 'satellite') {
    const take = Math.min(n, Math.max(0, 1 - (target.inv[item] || 0)));
    if (take <= 0) return 0;
    invAdd(target.inv, item, take); return take;
  }
  if (def.burner && fuelValue(item) > 0) {
    return fuelRoom(target, item) > 0 ? addFuel(target, item, n) : 0;
  }
  if (def.machine) {
    const r = isAutoFurnaceDef(def) ? furnaceRecipeForItem(state, def, item) : getMachineRecipe(target);
    if (!r) return 0;
    const ing = r.ingredients.find(g => g.item === item && !ITEMS[g.item]?.fluid);
    if (!ing) return 0;
    // 原版炉子原料槽 1 格：按该物品堆叠上限（铁矿石/铜矿石/石料 50，铁板 100 等）；其他机器沿用配方需求 10 倍
    const maxKeep = isAutoFurnaceDef(def) ? furnaceInputLimit(item) : ing.count * 10;
    const have = target.inv[item] || 0;
    const take = Math.min(n, Math.max(0, maxKeep - have));
    if (take <= 0) return 0;
    invAdd(target.inv, item, take); return take;
  }
  return 0;
}
// 实体类型列表缓存：按 entityRev 失效，避免每 tick 多次全量扫描所有实体找列车/换热器/维修站/炮塔等
const _typeListCache = new WeakMap();
function getTypeList(state, key, pred) {
  const rev = Number(state._entityRev) || 0;
  let cache = _typeListCache.get(state);
  if (!cache || cache.rev !== rev) { cache = { rev, lists: new Map() }; _typeListCache.set(state, cache); }
  let list = cache.lists.get(key);
  if (!list) {
    list = [];
    for (const id in state.entities) {
      const e = state.entities[id];
      if (e && !e._removed && pred(e)) list.push(e);
    }
    cache.lists.set(key, list);
  }
  return list;
}
// 列车列表缓存：findTrainCarAt 每次取货/供电判断都会被调用，不能每次遍历全部实体（大存档下会退化成 O(N²) 卡顿）
function getTrainList(state) {
  return getTypeList(state, 'train', e => e.type === 'train');
}
// 只有停稳的列车（站内装卸、静止车厢、无车站停靠或等信号/缺燃料/前方有车/铁轨中断）才允许机械臂装卸；
// 正常行驶中的列车不会在路过站台时被机械臂抓走或塞入物品。
function trainCarAccessible(e) {
  if (!e) return false;
  if (e.staticWagon) return true;
  if (e.state === 'loading' || e.state === 'idle') return true;
  if (e.state === 'moving' && e.blocked) return true;
  return false;
}
function findTrainCarAt(state, x, y) {
  const list = getTrainList(state);
  if (!list.length) return null;
  for (let ti = 0; ti < list.length; ti++) {
    const e = list[ti];
    if (!e.carPos || !trainCarAccessible(e)) continue;
    const cars = e.cars || [];
    for (let ci = 0; ci < e.carPos.length; ci++) {
      const cp = e.carPos[ci];
      const car = cars[ci];
      if (!car) continue;
      if (cp && Math.abs(cp.x - (x + 0.5)) <= 0.72 && Math.abs(cp.y - (y + 0.5)) <= 0.72) {
        const name = car.km === 'loco' ? '列车车头' : car.km === 'fluid' ? '液罐车厢' : car.km === 'artillery' ? '火炮车厢' : '货运车厢';
        return { proxy: true, train: e, car, carIndex: ci, km: car.km, inv: car.inv, x, y, type: 'train', fuel: car.km === 'loco' ? e.fuel : 0, name };
      }
    }
  }
  return null;
}
// 查找某格上的可取货/放货容器（建筑或列车车厢）
export function containerAt(state, x, y) {
  if (!inMap(x, y)) return null;
  const car = findTrainCarAt(state, x, y);
  if (car) return car;
  const e = entityAt(state, x, y);
  if (!e || e.ghost) return null;
  return e;
}
export function containerHasTakeable(target, filterItem = null) {
  if (!target) return null;
  if (target.items) {
    for (let i = target.items.length - 1; i >= 0; i--) {
      const it = target.items[i];
      if (filterItem && it.it !== filterItem) continue;
      if (it.p >= 0.55) return it; // 机械臂只从传送带后半段抓取
      break;
    }
    return null;
  }
  const def = BUILDINGS[target.type];
  if (!def) return null;
  if (def.machine || def.reactor || def.rocketSilo) {
    for (const it in target.out) if (target.out[it] > 0 && (!filterItem || it === filterItem)) return { it, n: target.out[it] };
    return null;
  }
  if (target.type === 'train' && target.km === 'loco') {
    const tr = target.train;
    if (tr && (tr.fuel || 0) > 0) {
      const fi = tr.fuelItem || 'coal';
      const cnt = Math.floor((tr.fuel || 0) / (fuelValue(fi) || 1) + 1e-9);
      if (cnt > 0 && (!filterItem || fi === filterItem)) return { it: fi, n: cnt };
    }
    for (const it in target.inv) if (target.inv[it] > 0 && (!filterItem || it === filterItem)) return { it, n: target.inv[it] };
    return null;
  }
  if (target.type === 'train' && target.km === 'fluid' && target.car) {
    const fs = target.car.fluids || {};
    for (const it in fs) {
      const cnt = Math.floor((fs[it] || 0) + 1e-9);
      if (cnt > 0 && (!filterItem || it === filterItem)) return { it, n: cnt };
    }
    for (const it in target.inv) if (target.inv[it] > 0 && (!filterItem || it === filterItem)) return { it, n: target.inv[it] };
    return null;
  }
  if (def.chest || target.type === 'train') {
    for (const it in target.inv) if (target.inv[it] > 0 && (!filterItem || it === filterItem)) return { it, n: target.inv[it] };
    return null;
  }
  if (def.turret) {
    for (const it of [def.turret.ammo2, def.turret.ammo]) if (target.inv[it] > 0 && (!filterItem || it === filterItem)) return { it, n: target.inv[it] };
    return null;
  }
  return null;
}
export function takeFromContainer(target, item, n) {
  if (!target) return 0;
  if (target.items) {
    // 传送带上的物品按件分散存放：一次取多件时要累计多格，不能只取最后一个匹配项
    let remain = Math.max(0, Math.floor(Number(n) || 0));
    let got = 0;
    for (let i = target.items.length - 1; i >= 0 && remain > 0; i--) {
      const it = target.items[i];
      if (it.it !== item) continue;
      const have = Math.max(0, it.n || 1);
      const take = Math.min(remain, have);
      it.n = have - take;
      remain -= take; got += take;
      if (it.n <= 0) target.items.splice(i, 1);
    }
    return got;
  }
  if (target.type === 'train' && target.km === 'loco') {
    const tr = target.train;
    let remain = Math.max(0, Math.floor(Number(n) || 0));
    let got = 0;
    const fv = fuelValue(item);
    if (tr && fv > 0 && (tr.fuel || 0) > 0 && (tr.fuelItem || 'coal') === item) {
      const avail = Math.floor((tr.fuel || 0) / fv + 1e-9);
      const take = Math.min(remain, avail);
      if (take > 0) {
        tr.fuel = Math.max(0, tr.fuel - take * fv);
        if (tr.fuel <= 1e-6) { tr.fuel = 0; tr.fuelItem = null; }
        target.fuel = tr.fuel;
        remain -= take; got += take;
      }
    }
    if (remain > 0 && target.inv) got += invRemove(target.inv, item, remain);
    return got;
  }
  if (target.type === 'train' && target.km === 'fluid' && target.car) {
    const car = target.car;
    car.fluids = car.fluids || {};
    let remain = Math.max(0, Math.floor(Number(n) || 0));
    let got = 0;
    if (ITEMS[item]?.fluid && (car.fluids[item] || 0) >= 1) {
      const take = Math.min(remain, Math.floor(car.fluids[item] + 1e-9));
      if (take > 0) {
        car.fluids[item] -= take;
        if (car.fluids[item] <= 1e-9) delete car.fluids[item];
        remain -= take; got += take;
      }
    }
    if (remain > 0 && target.inv) got += invRemove(target.inv, item, remain);
    return got;
  }
  // 生产机器成品存放在 out 里，箱子/实验室/炮塔存放在 inv 里
  const def = BUILDINGS[target.type];
  if (def?.machine || def?.reactor || def?.rocketSilo) return invRemove(target.out, item, n);
  const inv = target.inv;
  if (!inv) return 0;
  return invRemove(inv, item, n);
}

// ── 机械臂 ──────────────────────────────────────────────────
function inserterTile(e, reach, sign) {
  const d = DIRS[e.dir];
  return { x: e.x + d.dx * reach * sign, y: e.y + d.dy * reach * sign };
}
function inserterFuel(e) {
  const def = BUILDINGS[e.type];
  if (!def.inserter?.fuel) return true;
  if ((e.fuel || 0) > 0) return true;
  return false;
}
// 原版规则：机械臂向传送带投料时固定落在远离机械臂的一侧轨道；
// 若机械臂与传送带同向/反向（没有远近侧之分），则落在传送带自身视角的右侧轨道（lane 1）。
function inserterDropLane(e, dst) {
  const insDir = ((Number(e.dir) || 0) % 4 + 4) % 4;
  const beltDir = ((Number(dst.dir) || 0) % 4 + 4) % 4;
  const leftDir = (beltDir + 3) % 4;  // lane 0：传送带左侧
  const rightDir = (beltDir + 1) % 4; // lane 1：传送带右侧
  if (insDir === leftDir) return 0;
  if (insDir === rightDir) return 1;
  return 1; // 同向或反向：传送带右侧轨道
}
// 目标此刻能否真正接收该物品（用于机械臂选货，避免抓错物品卡死）
function destinationAcceptsItem(state, dst, item, lane = undefined) {
  if (!dst || dst.ghost) return false;
  if (dst.items) {
    if (BUILDINGS[dst.type]?.underground && dst.role !== 'entry') return false;
    if (lane === 0 || lane === 1) return laneSpace(dst, lane);
    return beltSpace(dst);
  }
  const def = BUILDINGS[dst.type];
  if (!def) return false;
  if (dst.type === 'train') {
    if (dst.km === 'loco') return fuelValue(item) > 0 && fuelRoom(dst.train, item) > 0;
    if (dst.km === 'fluid') {
      if (!ITEMS[item]?.fluid || !dst.car) return false;
      const car = dst.car;
      const curType = Object.keys(car.fluids || {}).find(k => (car.fluids[k] || 0) > 1e-6);
      if (curType && curType !== item) return false;
      return trainCarFluidTotal(car) < FLUID_WAGON_CAP - 1e-6;
    }
    if (ITEMS[item]?.fluid) return false;
    return invTotal(dst.inv || {}) < 3000;
  }
  if (def.chest) return containerRoomFor(dst, item) > 0;
  if (def.turret) {
    if (item !== def.turret.ammo && item !== def.turret.ammo2) return false;
    return (dst.inv?.[item] || 0) < 200;
  }
  if (dst.type === 'lab') {
    if (ITEMS[item]?.cat !== 'science') return false;
    return (dst.inv?.[item] || 0) < 10;
  }
  if (def.reactor) return item === 'uranium-fuel-cell' && (dst.inv?.[item] || 0) < 10;
  if (def.rocketSilo && item === 'satellite') return (dst.inv?.[item] || 0) < 1;
  if (def.burner) {
    if (fuelValue(item) > 0) return fuelRoom(dst, item) > 0;
  }
  if (def.machine) {
    const r = isAutoFurnaceDef(def) ? furnaceRecipeForItem(state, def, item) : getMachineRecipe(dst);
    if (!r) return false;
    const ing = r.ingredients.find(g => g.item === item && !ITEMS[g.item]?.fluid);
    if (!ing) return false;
    const limit = isAutoFurnaceDef(def) ? furnaceInputLimit(item) : ing.count * 10;
    return (dst.inv?.[item] || 0) < limit;
  }
  return false;
}
function sourceTakeableItems(src) {
  if (!src) return [];
  if (src.items) {
    const front = src.items.filter(it => it.p >= 0.55).sort((a, b) => b.p - a.p || laneOf(b) - laneOf(a));
    const out = [], seen = new Set();
    for (const it of front) {
      if (seen.has(it.it)) continue;
      seen.add(it.it);
      out.push({ it: it.it, n: it.n });
      if (out.length >= 2) break;
    }
    return out;
  }
  const def = BUILDINGS[src.type];
  if (!def) return [];
  const list = [];
  if (def.machine || def.reactor || def.rocketSilo) { for (const it in src.out) if (src.out[it] > 0) list.push({ it, n: src.out[it] }); }
  else if (src.type === 'train' && src.km === 'loco') {
    const tr = src.train;
    if (tr && (tr.fuel || 0) > 0) {
      const fi = tr.fuelItem || 'coal';
      const cnt = Math.floor((tr.fuel || 0) / (fuelValue(fi) || 1) + 1e-9);
      if (cnt > 0) list.push({ it: fi, n: cnt });
    }
    for (const it in src.inv) if (src.inv[it] > 0) list.push({ it, n: src.inv[it] });
  }
  else if (src.type === 'train' && src.km === 'fluid' && src.car) {
    const fs = src.car.fluids || {};
    for (const it in fs) { const cnt = Math.floor((fs[it] || 0) + 1e-9); if (cnt > 0) list.push({ it, n: cnt }); }
    for (const it in src.inv) if (src.inv[it] > 0) list.push({ it, n: src.inv[it] });
  }
  else if (def.chest || src.type === 'train') { for (const it in src.inv) if (src.inv[it] > 0) list.push({ it, n: src.inv[it] }); }
  else if (def.turret) { for (const it of [def.turret.ammo2, def.turret.ammo]) if (src.inv?.[it] > 0) list.push({ it, n: src.inv[it] }); }
  return list;
}
// 机械臂优先给燃料槽没满的燃烧建筑补燃料（原版会把 1 格燃料槽补满）
function orderedFuelNeeded(dst) {
  if (!dst) return false;
  return fuelRoom(dst, dst.fuelItem || 'coal') > 0;
}
function pickInserterItem(state, src, dst, lane = undefined) {
  if (!src || !dst || dst.ghost) return null;
  const cands = sourceTakeableItems(src);
  if (!cands.length) return null;
  const dstDef = BUILDINGS[dst.type];
  const fuelLow = !!dstDef?.burner && orderedFuelNeeded(dst);
  const ordered = fuelLow ? [...cands].sort((a, b) => (fuelValue(b.it) > 0 ? 1 : 0) - (fuelValue(a.it) > 0 ? 1 : 0)) : cands;
  for (const c of ordered) if (destinationAcceptsItem(state, dst, c.it, lane)) return c;
  return null;
}
// ── 电路快捷模块（自动开关 / 库存阈值 / 灯光指示）──────────
function countStockNear(state, e, item) {
  if (!item) return 0;
  let n = (e.inv?.[item] || 0) + (e.out?.[item] || 0);
  const ex = Math.floor(e.x), ey = Math.floor(e.y);
  for (let y = ey - 4; y <= ey + 4; y++) for (let x = ex - 4; x <= ex + 4; x++) {
    if (x === ex && y === ey) continue;
    const o = entityAt(state, x, y);
    if (!o || o.ghost || !o.inv) continue;
    const od = BUILDINGS[o.type];
    if (!(od?.chest || od?.logistic || od?.machine || od?.turret || od?.lab || od?.reactor)) continue;
    n += o.inv[item] || 0;
  }
  return n;
}
function circuitPresetAllows(state, e) {
  if (!e || !e.circuitPreset || e.circuitPreset === 'none') return true;
  if (e.circuitPreset === 'auto-switch') {
    const period = Math.max(0.5, Number(e.presetPeriod) || 2);
    return (Math.floor((state.time || 0) / period) % 2) === 0;
  }
  if (e.circuitPreset === 'stock') {
    const c = countStockNear(state, e, e.presetItem);
    e.stockCount = c;
    return e.presetMode === 'above' ? c >= (e.presetValue || 0) : c < (e.presetValue || 0);
  }
  return true;
}
function updateInserter(state, e, dt, events) {
  const def = BUILDINGS[e.type];
  const ins = def.inserter;
  if (!ins.fuel && (e.sat ?? 0) <= 0.02) { e.working = false; return; }
  if (!circuitPresetAllows(state, e)) { e.working = false; return; }
  const idir = DIRS[e.dir] || DIRS[0];
  const srcX = e.x - idir.dx * ins.reach, srcY = e.y - idir.dy * ins.reach;
  const dstX = e.x + idir.dx * ins.reach, dstY = e.y + idir.dy * ins.reach;
  if (def.inserter.fuel) {
    const src = containerAt(state, srcX, srcY);
    // 热能机械臂没燃料时从来源容器里找燃料
    if ((e.fuel || 0) <= 0 && src) {
      for (const f of ['coal', 'solid-fuel', 'wood']) {
        if (containerHasTakeable(src, f)) {
          const got = takeFromContainer(src, f, 1);
          if (got) { addFuel(e, f, got); break; }
        }
      }
    }
    if ((e.fuel || 0) <= 0) { e.working = false; return; }
  } else if ((e.sat ?? 0) <= 0.02) { e.working = false; return; }
  // 电路条件
  if (e.condSignal) {
    const sig = state.signals?.[e.id] || {};
    const val = sig[e.condSignal] || 0;
    const ok = e.condOp === '>' ? val > e.condValue : e.condOp === '<' ? val < e.condValue : e.condOp === '==' ? val === e.condValue : val >= e.condValue;
    if (!ok) { e.working = false; return; }
  }
  const src = containerAt(state, srcX, srcY);
  const dst = containerAt(state, dstX, dstY);
  const dropLane = dst && dst.items ? inserterDropLane(e, dst) : undefined;
  const speedFactor = def.inserter.fuel ? 1 : (e.sat ?? 1);
  let active = false;
  if (!e.held) {
    const cand = pickInserterItem(state, src, dst, dropLane);
    if (cand) {
      const tm = getTechMods(state);
      const capBonus = e.type === 'stack-inserter' ? (tm.bulkInserter || 0) + (tm.inserterStack || 0) : 0;
      const want = Math.min(Math.max(1, (ins.stack || 1) + capBonus), cand.n);
      const got = takeFromContainer(src, cand.it, want);
      if (got > 0) { e.held = { it: cand.it, n: got }; e.timer = 0; active = true; }
    }
  } else {
    e.timer += dt * speedFactor;
    if (e.timer >= ins.cycle) {
      const put = depositItem(state, dst, e.held.it, e.held.n, dropLane);
      if (put > 0) {
        e.held.n -= put;
        if (e.held.n <= 0) e.held = null;
        e.timer = 0; active = true;
        events.push({ type: 'sfx', name: 'insert', x: e.x, y: e.y });
      } else { e.timer = ins.cycle; active = true; }
    } else active = true;
  }
  if (active && def.inserter.fuel) burnFuel(e, dt);
  e.working = active;
}

// ── 电力网络 ────────────────────────────────────────────────
export function daylightFactor(state) {
  const s = Math.sin(state.dayTime * Math.PI * 2);
  // 夜间太阳能输出为 0（官方太阳能板只在白天发电）
  return clamp(0.2 + 0.8 * s, 0, 1);
}
export function entityWantsPower(state, e) {
  const def = BUILDINGS[e.type];
  if (!def?.electric) return false;
  if (def.inserter) {
    if (e.held) return true;
    const ins = def.inserter;
    const srcP = inserterTile(e, ins.reach, -1);
    return !!containerHasTakeable(containerAt(state, srcP.x, srcP.y));
  }
  if (def.miner) {
    const target = minerOreTarget(state, e);
    return !!target && minerCanOutput(state, e, oreItem(target.ore));
  }
  if (def.pumpjack) return oreAt(state, e.x, e.y).ore === 6;
  if (def.lamp) return !!e.lit;
  if (def.rocketSilo && e.launching) return true;
  if (def.machine) {
    if (isAutoFurnaceDef(def)) {
      if (e.progress > 0) return true;
      const list = furnaceAutoRecipes(state, def);
      for (let i = 0; i < list.length; i++) if (hasCraftIngredients(state, e, list[i]) && canOutputRecipe(state, e, list[i])) return true;
      return false;
    }
    if (!e.recipe) return false;
    if (e.progress > 0) return true;
    const r = RECIPES[e.recipe];
    return r ? hasCraftIngredients(state, e, r) : false;
  }
  if (def.lab) return !!state.research.current && labHasPacks(e, state.research.current);
  if (def.repairStation) return true;
  if (def.radar || def.roboport || def.beacon) return true;
  if (def.turret) {
    if (def.turret.laser) {
      const c = entityCenter(e), r2 = def.turret.range * def.turret.range;
      for (const en of allCombatTargets(state)) { const dx = en.x - c.x, dy = en.y - c.y; if (dx * dx + dy * dy <= r2) return true; }
      return false;
    }
    return false;
  }
  if (e.type === 'pump') return true;
  return false;
}
// 电网每 tick 复用收集数组，避免反复分配
const _powerPoles = [], _powerConsumers = [], _powerProducers = [], _powerOffSwitches = [];
const POWER_POLE_BUCKET = 8;
function updatePower(state, dt, events, allEntities = null) {
  // 收集电线杆（复用数组）
  const poles = _powerPoles, consumers = _powerConsumers, producers = _powerProducers, offSwitches = _powerOffSwitches;
  poles.length = 0; consumers.length = 0; producers.length = 0; offSwitches.length = 0;
  if (Array.isArray(allEntities)) {
    for (let i = 0; i < allEntities.length; i++) {
      const e = allEntities[i];
      if (e.ghost) continue;
      const def = BUILDINGS[e.type];
      if (!def) continue;
      if (def.pole) poles.push(e);
      if (def.electric) consumers.push(e);
      if (def.solar || def.wind || def.steamEngine || def.accumulator) producers.push(e);
      if (def.powerSwitch && (e.enabled === false || !circuitPresetAllows(state, e))) offSwitches.push(e);
    }
  } else {
    for (const id in state.entities) {
      const e = state.entities[id];
      if (e.ghost) continue;
      const def = BUILDINGS[e.type];
      if (!def) continue;
      if (def.pole) poles.push(e);
      if (def.electric) consumers.push(e);
      if (def.solar || def.wind || def.steamEngine || def.accumulator) producers.push(e);
      if (def.powerSwitch && (e.enabled === false || !circuitPresetAllows(state, e))) offSwitches.push(e);
    }
  }
  // 电网连接与归属查询用 8×8 空间桶：大基地里电线杆成百上千，原来全量两两比较 + 每个设备扫描所有电杆会退化成 O(N²)
  const poleCount = poles.length;
  const poleInfo = new Array(poleCount);
  const buckets = new Map();
  const bucketKey = (cx, cy) => (cx + 2048) * 8192 + (cy + 2048);
  let maxWire = 0;
  for (let i = 0; i < poleCount; i++) {
    const p = poles[i];
    const wire = BUILDINGS[p.type].pole.wire;
    if (wire > maxWire) maxWire = wire;
    const c = entityCenter(p);
    const info = { e: p, x: c.x, y: c.y, wire };
    poleInfo[i] = info;
    const cx = Math.floor(c.x / POWER_POLE_BUCKET), cy = Math.floor(c.y / POWER_POLE_BUCKET);
    const k = bucketKey(cx, cy);
    let arr = buckets.get(k);
    if (!arr) { arr = []; buckets.set(k, arr); }
    arr.push(i);
  }
  const forEachPoleNear = (x, y, radius, fn) => {
    if (!poleCount) return;
    const cx0 = Math.floor((x - radius) / POWER_POLE_BUCKET), cx1 = Math.floor((x + radius) / POWER_POLE_BUCKET);
    const cy0 = Math.floor((y - radius) / POWER_POLE_BUCKET), cy1 = Math.floor((y + radius) / POWER_POLE_BUCKET);
    for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
      const arr = buckets.get(bucketKey(cx, cy));
      if (!arr) continue;
      for (let z = 0; z < arr.length; z++) fn(arr[z]);
    }
  };
  // 断开的电源开关会切断其连接的电杆网络（不是只关掉身边 1.5 格内的设备）。
  const markNearOff = e => {
    e._nearOff = false;
    if (!offSwitches.length) return;
    const ec = entityCenter(e);
    for (let i = 0; i < offSwitches.length; i++) {
      const s = offSwitches[i], sc = entityCenter(s);
      const dx = ec.x - sc.x, dy = ec.y - sc.y;
      if (dx * dx + dy * dy <= 2.25) { e._nearOff = true; break; }
    }
  };
  // 并查集
  const parent = new Map();
  for (let i = 0; i < poleCount; i++) parent.set(poles[i].id, poles[i].id);
  const find = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  // 只在空间桶附近查找可能相连的电杆，保留原来的距离判定（min(双方供电范围)+0.5）
  for (let i = 0; i < poleCount; i++) {
    const a = poleInfo[i];
    const radius = a.wire + 0.5;
    forEachPoleNear(a.x, a.y, radius, j => {
      if (j <= i) return;
      const b = poleInfo[j];
      const reach = Math.min(a.wire, b.wire) + 0.5;
      const dx = a.x - b.x, dy = a.y - b.y;
      if (dx * dx + dy * dy <= reach * reach) union(a.e.id, b.e.id);
    });
  }
  const poleRoot = new Array(poleCount);
  for (let i = 0; i < poleCount; i++) poleRoot[i] = find(poles[i].id);
  // 每个用电/发电设备归属到最近的电线杆网络（空间桶查找附近电杆，避免每个设备扫描全部电杆）
  const netQueryRadius = maxWire + 0.25;
  const netOf = e => {
    if (!poleCount) return null;
    const ec = entityCenter(e), ex = ec.x, ey = ec.y;
    let bestIdx = -1, bd2 = Infinity;
    forEachPoleNear(ex, ey, netQueryRadius, i => {
      const p = poleInfo[i];
      const reach = p.wire + 0.25;
      const dx = ex - p.x, dy = ey - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= reach * reach && (d2 < bd2 || (d2 === bd2 && (bestIdx < 0 || i < bestIdx)))) { bd2 = d2; bestIdx = i; }
    });
    return bestIdx >= 0 ? poleRoot[bestIdx] : null;
  };
  const nets = new Map();
  const getNet = key => { if (!nets.has(key)) nets.set(key, { consumers: [], solar: [], wind: [], steam: [], acc: [] }); return nets.get(key); };
  // 每个断开的电源开关会切断它连接到的整张电杆网络
  const offNetRoots = new Set();
  if (offSwitches.length) {
    for (const s of offSwitches) {
      const sc = entityCenter(s);
      let bestIdx = -1, bd = 1e9;
      forEachPoleNear(sc.x, sc.y, maxWire + 1.5, i => {
        const p = poleInfo[i];
        const reach = p.wire + 1.5;
        const d = dist(sc.x, sc.y, p.x, p.y);
        if (d <= reach && d < bd) { bd = d; bestIdx = i; }
      });
      if (bestIdx >= 0) offNetRoots.add(poleRoot[bestIdx]);
      // 开关两侧若各有一根不相连的电杆，则两侧一起视为被开关分隔
      forEachPoleNear(sc.x, sc.y, 2.4, i => {
        const p = poleInfo[i];
        if (dist(sc.x, sc.y, p.x, p.y) <= 2.4) offNetRoots.add(poleRoot[i]);
      });
    }
  }
  for (const e of consumers) {
    const k = netOf(e);
    e._net = k;
    if (k != null) getNet(k).consumers.push(e);
  }
  for (const e of producers) {
    const k = netOf(e);
    e._net = k;
    if (k == null) { e.produced = 0; if (BUILDINGS[e.type].accumulator) e.charge = 0; continue; }
    const net = getNet(k);
    const bdef = BUILDINGS[e.type];
    if (bdef.solar) net.solar.push(e);
    else if (bdef.wind) net.wind.push(e);
    else if (bdef.steamEngine) net.steam.push(e);
    else if (bdef.accumulator) net.acc.push(e);
  }
  const dayF = daylightFactor(state);
  // 先让蒸汽机、太阳能与风力发电机按容量发电
  for (const [k, net] of nets) {
    for (const e of net.solar) e.produced = (BUILDINGS[e.type].solarPower ?? 60000) * dayF;
    for (const e of net.wind) {
      // 风向/风速随位置和时间缓慢变化，输出在 60%–100% 额定功率之间波动
      const gust = 0.8 + 0.2 * Math.sin(state.time * 0.43 + e.x * 0.17 + e.y * 0.11) * Math.cos(state.time * 0.17 + e.y * 0.07);
      e.produced = Math.round((BUILDINGS[e.type].windPower ?? 220000) * clamp(gust, 0.6, 1));
    }
    for (const e of net.steam) {
      const se = BUILDINGS[e.type].steamEngine || {};
      e.powerCap = se.power || 900000;
      e.steamRate = se.steam || 30;
      e.cap = fluidNetworkAmount(state, e, 'steam') > 0.05 ? e.powerCap : 0;
      e.produced = 0;
    }
    let demand = 0;
    for (const e of net.consumers) {
      const wants = entityWantsPowerCache.has(e.id) ? entityWantsPowerCache.get(e.id) : entityWantsPower(state, e);
      if (wants) demand += BUILDDINGS_usage(e);
    }
    const baseSupply = net.solar.reduce((s, e) => s + e.produced, 0) + net.wind.reduce((s, e) => s + e.produced, 0) + net.steam.reduce((s, e) => s + e.cap, 0);
    let delivered = Math.min(demand, baseSupply);
    // 发电设备实际出力按需求分配
    let remain = delivered;
    for (const e of net.solar) { const use = Math.min(e.produced, remain); e.produced = use; remain -= use; }
    for (const e of net.wind) { const use = Math.min(e.produced, remain); e.produced = use; remain -= use; }
    for (const e of net.steam) { const use = Math.min(e.cap, remain); e.produced = use; remain -= use; }
    let deficit = demand - delivered;
    let accOut = 0, accIn = 0;
    if (deficit > 0 && net.acc.length) {
      const capSum = net.acc.length * 300000 * dt;
      let need = deficit * dt;
      for (const a of net.acc) {
        if (need <= 0) break;
        const avail = Math.min(a.energy, 300000 * dt);
        const take = Math.min(avail, need);
        a.energy -= take; a.charge = -take / dt; need -= take; accOut += take / dt;
      }
      deficit = Math.max(0, demand - delivered - accOut);
    } else if (delivered > demand && net.acc.length) {
      let surplus = (delivered - demand) * dt;
      for (const a of net.acc) {
        if (surplus <= 0) break;
        const room = Math.min(a.energyMax - a.energy, 300000 * dt);
        const put = Math.min(room, surplus);
        a.energy += put; a.charge = put / dt; surplus -= put; accIn += put / dt;
      }
    }
    const sat = demand > 0 ? clamp((delivered + accOut) / demand, 0, 1) : (baseSupply > 0 ? 1 : 0);
    const netOff = offNetRoots.has(k);
    for (const e of net.consumers) { if (offSwitches.length) markNearOff(e); e.sat = (netOff || (offSwitches.length && e._nearOff)) ? 0 : sat; }
    for (const a of net.acc) if (a.charge === undefined) a.charge = 0;
    // 蒸汽机消耗蒸汽
    for (const e of net.steam) {
      if (e.produced > 0) fluidNetworkTake(state, e, 'steam', (e.produced / (e.powerCap || 900000)) * (e.steamRate || 30) * dt);
    }
  }
  // 不在任何电网里的设备
  for (const e of consumers) if (e._net == null) e.sat = 0;
  for (const p of poles) p.sat = 1;
}
function BUILDDINGS_usage(e) {
  const def = BUILDINGS[e.type];
  if (def?.rocketSilo && e.launching) return 3990000; // 官方 active_energy_usage = 3990kW
  if (def?.turret?.laser) {
    // 激光炮塔：开火时 1.2MW 峰值，待机 24kW
    return entityWantsPowerCache.get(e.id) === false ? (def.turret.idlePower || 0) : (def.turret.peakPower || 1200000);
  }
  if (def?.inserter && def.electric) {
    if (entityWantsPowerCache.get(e.id) === false) return def.electric.drain || 0;
    const cycle = Math.max(0.05, def.inserter.cycle || 1);
    return (def.inserter.energy || 0) / cycle;
  }
  const u = def?.electric?.usage || 0;
  const m = e.type === 'beacon' ? 1 : getModuleStats(e._stateRef || null, e).power;
  const base = u * m;
  // 官方只有具备待机耗电（drain）的建筑在停机时耗电，其余建筑停机不耗电。
  return entityWantsPowerCache.get(e.id) === false ? (def?.electric?.drain || 0) : base;
}
// 模块与信标加成：2.0 信标覆盖 9×9 区域，单信标分布效率 1.5，
// 多信标按 1/sqrt(n) 递减（n 台同类型信标共同影响同一机器）。
// 信标列表按 tick 缓存：避免每台带模块槽的机器每 tick 都 Object.values 全实体扫描
let _beaconCacheState = null, _beaconCacheTime = -1;
let _statsTickState = null, _statsTickTime = -1;
const _beaconCacheList = [];
export function getModuleStats(state, e) {
  let speed = 0, power = 0, productivity = 0;
  const def = BUILDINGS[e?.type];
  if (!e || !def) return { speed: 1, power: 1, productivity: 0 };
  // 官方规则：产能模块只能用于 allow_productivity = true 的配方。
  const curRecipe = def.machine && e.recipe ? RECIPES[e.recipe] : null;
  const prodAllowed = !def.machine || (curRecipe && curRecipe.allowProductivity === true);
  const own = e.modules;
  if (own && own.length) for (let i = 0; i < own.length; i++) {
    const mod = MODULES[own[i]];
    if (!mod) continue;
    speed += mod.speed; power += mod.power;
    if (prodAllowed) productivity += mod.productivity;
  }
  if (!def.beacon && state && def.moduleSlots > 0) {
    const ew = def.w || 1, eh = def.h || 1;
    const ecx = e.x + ew / 2, ecy = e.y + eh / 2;
    const cacheable = _statsTickState === state && _statsTickTime === state.time;
    if (!cacheable || _beaconCacheState !== state || _beaconCacheTime !== state.time) {
      _beaconCacheList.length = 0;
      for (const id in state.entities) {
        const b = state.entities[id];
        if (!b || b.ghost) continue;
        if (BUILDINGS[b.type]?.beacon) _beaconCacheList.push(b);
      }
      _beaconCacheState = state; _beaconCacheTime = state.time;
    }
    let count = 0, first = null;
    for (let i = 0; i < _beaconCacheList.length; i++) {
      const b = _beaconCacheList[i];
      if (!b.modules?.length || (b.sat ?? 0) <= 0.05) continue;
      // 9×9 覆盖区域：以信标格为中心的 9×9 方形（官方 supply_area_distance = 3，外扩 3 格）
      const radius = BUILDINGS[b.type].beacon.radius ?? 4;
      const bw = BUILDINGS[b.type]?.w || 1, bh = BUILDINGS[b.type]?.h || 1;
      if (Math.abs(b.x + bw / 2 - ecx) > radius || Math.abs(b.y + bh / 2 - ecy) > radius) continue;
      if (!count) first = b;
      count++;
    }
    if (count) {
      const dist = BUILDINGS[first.type]?.beacon?.distribution ?? 1.5;
      const factor = dist / Math.sqrt(count);
      for (let i = 0; i < _beaconCacheList.length; i++) {
        const b = _beaconCacheList[i];
        if (!b.modules?.length || (b.sat ?? 0) <= 0.05) continue;
        const radius = BUILDINGS[b.type].beacon.radius ?? 4;
        if (Math.abs(b.x - e.x) > radius || Math.abs(b.y - e.y) > radius) continue;
        const bm = b.modules;
        for (let j = 0; j < bm.length; j++) {
          const mod = MODULES[bm[j]];
          if (!mod) continue;
          speed += mod.speed * factor; power += mod.power * factor;
        }
      }
    }
  }
  return {
    speed: Math.max(0.1, 1 + speed),
    power: Math.max(0.2, 1 + power),
    productivity: clamp(productivity, 0, 4)
  };
}
// 用来记录本帧需求判断，避免在 BUILDDINGS_usage 中重复计算
const entityWantsPowerCache = new Map();

// ── 机器、采矿、锅炉、流体、研究中心 ─────────────────────────
function hasCraftIngredients(state, e, r) {
  for (const g of r.ingredients) {
    if (ITEMS[g.item]?.fluid) {
      if (fluidNetworkAmount(state, e, g.item) < g.count - 1e-6) return false;
    } else if ((e.inv[g.item] || 0) < g.count) return false;
  }
  return true;
}
function consumeCraftIngredients(state, e, r) {
  for (const g of r.ingredients) {
    if (ITEMS[g.item]?.fluid) fluidNetworkTake(state, e, g.item, g.count);
    else invRemove(e.inv, g.item, g.count);
  }
}
function canOutputRecipe(state, e, r) {
  const furnace = isAutoFurnaceDef(BUILDINGS[e.type]);
  for (const g of r.results) {
    if (ITEMS[g.item]?.fluid) {
      if (fluidNetworkRoom(state, e, g.item) < g.count - 1e-6) return false;
    } else if (furnace) {
      // 原版炉子产物槽 1 格：满 1 组堆叠（铁板 100 等）后停止生产等待取出
      if ((e.out?.[g.item] || 0) + g.count > furnaceOutputLimit(g.item)) return false;
    }
  }
  return true;
}
// 炉子自动选配方：只从已解锁的熔炼配方中选当前有原料的，按游标轮询避免混放时某种原料长期被饿死
function chooseFurnaceRecipe(state, e, def) {
  const list = furnaceAutoRecipes(state, def);
  if (!list.length) return null;
  const n = list.length;
  const start = ((Number.isFinite(e.autoCursor) ? Math.trunc(e.autoCursor) : 0) % n + n) % n;
  for (let k = 0; k < n; k++) {
    const idx = (start + k) % n;
    const r = list[idx];
    if (hasCraftIngredients(state, e, r) && canOutputRecipe(state, e, r)) {
      e.autoCursor = (idx + 1) % n;
      return r;
    }
  }
  return null;
}
function produceRecipeResults(state, e, r, events, player, prodBonus = 0) {
  for (const g of r.results) {
    if (g.chance !== undefined && g.chance < 1 && nextRand(state) > g.chance) continue;
    if (ITEMS[g.item]?.fluid) {
      fluidNetworkAdd(state, e, g.item, g.count);
      recordCraft(state, g.item, g.count, events);
    } else if (BUILDINGS[e.type]?.rocketSilo && g.item === 'rocket-part') {
      e.parts = (e.parts || 0) + g.count;
      state.rocketParts = Math.max(state.rocketParts || 0, e.parts);
      recordCraft(state, g.item, g.count, events);
      if (e.parts >= 100 && !e.launching) {
        e.parts = 0; e.launching = true; e.launchTimer = 8; state.victory = true; state.rocketsLaunched++;
        const hadSat = (e.inv?.satellite || 0) > 0;
        if (hadSat) {
          invRemove(e.inv, 'satellite', 1);
          recordMined(state, 'orbit:satellite', 1, events);
          for (const p of Object.values(state.players || {})) if (p && p.online !== false) givePlayerItem(p, 'space-science-pack', 1000);
          events.push({ type: 'toast-all', text: '卫星送入轨道！获得 1000 个太空科技包，并解锁太空科技。' });
        } else {
          events.push({ type: 'toast-all', text: '火箭发射成功！在发射井中装入卫星后再发射可获得太空科技包。' });
        }
        events.push({ type: 'victory', silo: e.id, satellite: hadSat });
        events.push({ type: 'sfx', name: 'victory' });
      }
    } else {
      let count = g.count;
      if (prodBonus > 0 && !r.hand && r.allowProductivity) {
        // 产能模块产生额外产出，使用确定性随机保证存档一致
        const bonus = count * prodBonus;
        count += Math.floor(bonus) + (nextRand(state) < (bonus - Math.floor(bonus)) ? 1 : 0);
      }
      if (isAutoFurnaceDef(BUILDINGS[e.type])) {
        // 炉子产物槽 1 格：产能奖励也不能把产物槽顶出堆叠上限
        const room = Math.max(0, furnaceOutputLimit(g.item) - (e.out?.[g.item] || 0));
        count = Math.min(count, room);
        if (count <= 0) continue;
      }
      invAdd(e.out, g.item, count);
      recordCraft(state, g.item, count, events);
    }
    state.stats.itemsProduced += g.count;
  }
}
function updateMachine(state, e, dt, events, player) {
  const def = BUILDINGS[e.type];
  const m = def.machine;
  e.progressRate = 0;
  if (!m || e.ghost) { e.working = false; return; }
  if (e.launching) { e.working = false; return; }
  if (def.electric && (e.sat ?? 0) <= 0.02) { e.working = false; return; }
  const autoFurnace = isAutoFurnaceDef(def);
  let r = null;
  if (autoFurnace) {
    if (e.progress > 0 && e.recipe && RECIPES[e.recipe]) r = RECIPES[e.recipe];
    else {
      r = chooseFurnaceRecipe(state, e, def);
      e.recipe = r ? r.id : null;
    }
  } else {
    r = e.recipe ? RECIPES[e.recipe] : null;
  }
  if (!r) { e.working = false; return; }
  const mods = getModuleStats(state, e);
  const speedFactor = (def.electric ? (e.sat ?? 1) : 1) * mods.speed;
  if (e.progress <= 0) {
    if (!hasCraftIngredients(state, e, r)) { e.working = false; return; }
    if (!canOutputRecipe(state, e, r)) { e.working = false; return; }
    if (def.burner && (e.fuel || 0) <= 0) { e.working = false; return; }
    consumeCraftIngredients(state, e, r);
    e.progress = 0.0001;
  }
  if (def.burner && !burnFuel(e, dt)) { e.working = false; return; }
  const progressRate = m.speed * speedFactor;
  e.progress += dt * progressRate;
  e.progressRate = progressRate;
  e.working = true;
  if (e.progress >= r.time) {
    if (canOutputRecipe(state, e, r)) {
      produceRecipeResults(state, e, r, events, player, mods.productivity);
      e.progress = 0; e.working = false;
      if (def.burner && e.fuel > 0) e.working = true;
    } else { e.progress = r.time; e.working = false; }
  }
}

function updateBoiler(state, e, dt, events) {
  const def = BUILDINGS[e.type];
  if (!def.boiler) return;
  // 官方 2.0.77：1.8MW 锅炉把 60 水/秒加热成 60 蒸汽/秒，可供 2 台 30 蒸汽/秒的蒸汽机
  const waterNeed = 60 * dt, steamOut = 60 * dt;
  if (fluidNetworkAmount(state, e, 'water') < waterNeed) { e.working = false; return; }
  if (fluidNetworkRoom(state, e, 'steam') < steamOut) { e.working = false; return; }
  if ((e.fuel || 0) <= 0) { e.working = false; return; }
  if (!burnFuel(e, dt)) { e.working = false; return; }
  fluidNetworkTake(state, e, 'water', waterNeed);
  fluidNetworkAdd(state, e, 'steam', steamOut);
  e.working = true;
}
function reactorActive(r) {
  if (!r || r.ghost || !BUILDINGS[r.type]?.reactor) return false;
  return r.working === true || r.burnLeft > 0 || (r.inv?.['uranium-fuel-cell'] || 0) > 0;
}
function reactorNeighborCount(state, r) {
  const seen = new Set();
  let n = 0;
  // 多格反应堆：沿整个占格外沿寻找相邻反应堆，每个相邻反应堆只计一次
  for (const t of entityAdjacentTiles(r)) {
    const o = entityAt(state, t.x, t.y);
    if (!o || o.ghost || o.id === r.id || seen.has(o.id)) continue;
    seen.add(o.id);
    if (reactorActive(o)) n++;
  }
  return n;
}
// 核反应堆与热交换器：单堆 40MW，每个相邻运行中的反应堆提供 +100% 邻接加成（neighbour_bonus = 1）。
// 每台换热器消耗 10MW 热量，并通过热管从所在热网获取配额。
function updateReactor(state, e, dt, events) {
  const def = BUILDINGS[e.type];
  if (!def.reactor || e.ghost) return;
  const neighbors = reactorNeighborCount(state, e);
  const bonus = def.reactor.neighborBonus ?? 1;
  const speedMul = 1 + neighbors * bonus;
  if (e.burnLeft > 0) {
    e.burnLeft = Math.max(0, e.burnLeft - dt * speedMul);
    e.working = true;
    if (e.burnLeft <= 0) {
      invAdd(e.out, 'depleted-uranium-fuel-cell', 1);
      events?.push({ type: 'toast', text: '核反应堆产生了一根乏铀燃料棒', x: e.x, y: e.y });
    }
  } else {
    e.working = false;
    if ((e.inv?.['uranium-fuel-cell'] || 0) > 0) {
      invRemove(e.inv, 'uranium-fuel-cell', 1);
      e.burnLeft = def.reactor.fuelBurn || 200;
      e.working = true;
    }
  }
  e.neighborCount = neighbors;
  e.powerMW = e.working ? (def.reactor.powerMW || 40) * (1 + neighbors * bonus) : 0;
}
// 换热器每 tick 复用集合与数组，无核能设备时零分配快速返回
const _heatExchangers = [], _heatNodes = [], _heatNodeIds = new Set(), _heatExchIds = new Set(), _heatVisited = new Set(), _heatHeated = new Set();
function updateHeatExchangers(state, dt, events) {
  const exchAll = getTypeList(state, 'heatExchangers', e => !!BUILDINGS[e.type]?.heatExchanger);
  if (!exchAll.length) return;
  const exchangers = _heatExchangers; exchangers.length = 0;
  for (let i = 0; i < exchAll.length; i++) { const e = exchAll[i]; if (!e.ghost) exchangers.push(e); }
  for (let i = 0; i < exchangers.length; i++) { exchangers[i]._heat = false; exchangers[i].working = false; }
  if (!exchangers.length) return;
  const nodeAll = getTypeList(state, 'heatNodes', e => { const d = BUILDINGS[e.type]; return !!(d?.reactor || d?.heatPipe); });
  const nodes = _heatNodes; nodes.length = 0;
  for (let i = 0; i < nodeAll.length; i++) { const e = nodeAll[i]; if (!e.ghost) nodes.push(e); }
  if (!nodes.length) return;
  const nodeIds = _heatNodeIds, exchIds = _heatExchIds, visited = _heatVisited, heatedExch = _heatHeated;
  nodeIds.clear(); exchIds.clear(); visited.clear(); heatedExch.clear();
  for (let i = 0; i < nodes.length; i++) nodeIds.add(nodes[i].id);
  for (let i = 0; i < exchangers.length; i++) exchIds.add(exchangers[i].id);
  for (let ni = 0; ni < nodes.length; ni++) {
    const start = nodes[ni];
    if (visited.has(start.id)) continue;
    // 先找同一个热管/反应堆连通分量
    const comp = [], queue = [start];
    visited.add(start.id);
    let qhead = 0;
    while (qhead < queue.length) {
      const cur = queue[qhead++]; comp.push(cur);
      for (const t of entityAdjacentTiles(cur)) {
        const n = entityAt(state, t.x, t.y);
        if (!n || !nodeIds.has(n.id) || visited.has(n.id)) continue;
        visited.add(n.id); queue.push(n);
      }
    }
    const activeReactors = [];
    for (let i = 0; i < comp.length; i++) if (BUILDINGS[comp[i].type]?.reactor && comp[i].working) activeReactors.push(comp[i]);
    if (!activeReactors.length) continue;
    let totalMW = 0;
    for (let i = 0; i < activeReactors.length; i++) {
      const r = activeReactors[i];
      const rd = BUILDINGS[r.type].reactor;
      const adj = reactorNeighborCount(state, r);
      r.neighborCount = adj;
      r.powerMW = (rd.powerMW || 40) * (1 + adj * (rd.neighborBonus ?? 1));
      totalMW += r.powerMW;
    }
    const slots = Math.floor(totalMW / 10 + 1e-6);
    if (slots <= 0) continue;
    // 收集紧贴热网（反应堆或热管）外沿的换热器，按总热量配额分配
    const candidates = [];
    const seenEx = new Set();
    for (let ci = 0; ci < comp.length; ci++) {
      const cur = comp[ci];
      for (const t of entityAdjacentTiles(cur)) {
        const n = entityAt(state, t.x, t.y);
        if (!n || n.ghost || !exchIds.has(n.id) || heatedExch.has(n.id) || seenEx.has(n.id)) continue;
        seenEx.add(n.id); candidates.push(n);
      }
    }
    let used = 0;
    for (let i = 0; i < candidates.length; i++) {
      if (used >= slots) break;
      const ex = candidates[i];
      if (heatedExch.has(ex.id)) continue;
      heatedExch.add(ex.id); ex._heat = true; used++;
    }
  }
  for (const ex of exchangers) {
    if (!ex._heat) continue;
    const rate = BUILDINGS[ex.type]?.heatExchanger?.water || 103.09278;
    const waterNeed = rate * dt, steamOut = rate * dt;
    if (fluidNetworkAmount(state, ex, 'water') < waterNeed - 1e-9) { ex.working = false; continue; }
    if (fluidNetworkRoom(state, ex, 'steam') < steamOut - 1e-9) { ex.working = false; continue; }
    fluidNetworkTake(state, ex, 'water', waterNeed);
    fluidNetworkAdd(state, ex, 'steam', steamOut);
    ex.working = true;
  }
}
function updatePumpjack(state, e, dt, events) {
  if (e.ghost) return;
  const def = BUILDINGS[e.type];
  const mods = getModuleStats(state, e);
  if (def.pumpjack) {
    if ((e.sat ?? 0) <= 0.02) { e.working = false; return; }
    // 抽油机覆盖整个占格：任意一格落在油田上即可工作
    let oilTile = null;
    const pw = BUILDINGS[e.type]?.w || 1, ph = BUILDINGS[e.type]?.h || 1;
    for (let dy = 0; dy < ph && !oilTile; dy++) for (let dx = 0; dx < pw; dx++) {
      const tx = e.x + dx, ty = e.y + dy;
      if (inMap(tx, ty) && oreAt(state, tx, ty).ore === 6) { oilTile = { x: tx, y: ty }; break; }
    }
    if (!oilTile) { e.working = false; return; }
    const idx = IDX(oilTile.x, oilTile.y);
    const key = String(idx);
    state.oilInitialYield = state.oilInitialYield || {};
    state.oilExtracted = state.oilExtracted || {};
    if (state.oilInitialYield[key] === undefined) {
      // 油田单格初始丰度 30%～100%，按地图种子与坐标确定性生成
      const h = (((Math.imul(oilTile.x + 1, 374761393) ^ Math.imul(oilTile.y + 1, 668265263) ^ Math.imul((state.seed || 1) | 0, 2246822519)) >>> 0) / 4294967296);
      state.oilInitialYield[key] = 0.3 + h * 0.7;
    }
    const initial = state.oilInitialYield[key];
    const extracted = state.oilExtracted[key] || 0;
    // 官方：每开采 300 原油，丰度下降 1%，最低不低于 20%；100% 丰度对应 10 原油/秒。
    const yieldPct = Math.max(0.2, initial - 0.01 * Math.floor(extracted / 300));
    const oilAmtMult = state.gen?.res?.oil?.amt ?? 1;
    const rate = 10 * yieldPct * (e.sat ?? 1) * mods.speed * oilAmtMult;
    const room = fluidNetworkRoom(state, e, 'crude-oil');
    const baseAdd = Math.min(room, dt * rate);
    if (baseAdd > 0) {
      let out = baseAdd;
      const prod = mods.productivity || 0;
      if (prod > 0) {
        const bonus = baseAdd * prod;
        out += Math.floor(bonus) + (nextRand(state) < (bonus - Math.floor(bonus)) ? 1 : 0);
        out = Math.min(out, room);
      }
      fluidNetworkAdd(state, e, 'crude-oil', out);
      state.oilExtracted[key] = extracted + baseAdd;
      recordMined(state, 'crude-oil', out, events);
    }
    e.working = baseAdd > 0;
  } else if (e.type === 'offshore-pump') {
    if (!hasAdjacentWater(state, e.x, e.y)) { e.working = false; return; }
    const room = fluidNetworkRoom(state, e, 'water');
    // 官方 2.0.77：抽水速度 20 流体/tick = 1200 水/秒
    const add = Math.min(room, 1200 * dt);
    if (add > 0) fluidNetworkAdd(state, e, 'water', add);
    e.working = add > 0;
  }
}

// 官方采矿机搜索范围：电动采矿机 2.49 格（约 5×5），热能采矿机 0.99 格（3×3）。
// 铀矿石只能由通电并接入硫酸的电动采矿机开采，每挖 1 个消耗 1 硫酸。
function minerOreTarget(state, e) {
  const def = BUILDINGS[e.type];
  if (!def?.miner) return null;
  const r = def.miner.radius ?? (def.burner ? 0.99 : 2.49);
  const span = Math.ceil(r) + 1;
  const tech = getTechMods(state);
  let best = null, bestD = 1e9, bestKey = 0;
  const center = entityCenter(e);
  const baseX = Math.floor(center.x), baseY = Math.floor(center.y);
  for (let dy = -span; dy <= span; dy++) for (let dx = -span; dx <= span; dx++) {
    const x = baseX + dx, y = baseY + dy;
    if (!inMap(x, y)) continue;
    const d = Math.hypot(x + 0.5 - center.x, y + 0.5 - center.y);
    if (d > r + 0.001) continue;
    const c = oreAt(state, x, y);
    if (c.ore < 1 || c.ore > 5 || c.amt <= 0) continue;
    if (c.ore === 5) {
      if (def.burner || !def.electric) continue;
      if (!tech.flags['mining-with-fluid']) continue;
      if (fluidNetworkAmount(state, e, 'sulfuric-acid') < 1 - 1e-6) continue;
    }
    const key = y * W + x;
    if (d < bestD - 1e-9 || (Math.abs(d - bestD) <= 1e-9 && key < bestKey)) {
      best = { x, y, ore: c.ore, amt: c.amt }; bestD = d; bestKey = key;
    }
  }
  return best;
}

function minerFrontTiles(e) {
  return entityOutputTiles(e, e.dir || 0).filter(t => inMap(t.x, t.y));
}
function minerGroundStack(state, fx, fy, item) {
  if (!Array.isArray(state.groundItems)) return null;
  for (const g of state.groundItems) {
    if (!g || g.item !== item || g.ammo != null) continue;
    if (Math.floor(g.x) === fx && Math.floor(g.y) === fy) return g;
  }
  return null;
}
// 朝向正面的整条外沿都能接料（2×2 上下两格 / 3×3 三格）：
// 优先送入前沿任意一格能接收矿物的容器或传送带；前沿有容器但都收不下时停工；
// 前沿没有容器时才掉落地面（优先叠到已有同类矿堆，再找空格）。
function minerOutputPlan(state, e, item) {
  const tiles = minerFrontTiles(e);
  if (!tiles.length) return null;
  let blockedByContainer = false;
  for (const f of tiles) {
    const dst = containerAt(state, f.x, f.y);
    if (!dst) continue;
    if (destinationAcceptsItem(state, dst, item)) return { kind: 'container', tile: f, dst };
    blockedByContainer = true;
  }
  if (blockedByContainer) return null;
  const lim = itemStackSize(item);
  for (const f of tiles) {
    const g = minerGroundStack(state, f.x, f.y, item);
    if (g && (g.count || 0) < lim) return { kind: 'ground', tile: f, ground: g };
  }
  for (const f of tiles) {
    if (!minerGroundStack(state, f.x, f.y, item)) return { kind: 'ground', tile: f, ground: null };
  }
  return null;
}
function minerCanOutput(state, e, item) {
  return !!minerOutputPlan(state, e, item);
}
function minerOutputOne(state, e, item) {
  const plan = minerOutputPlan(state, e, item);
  if (!plan) return 0;
  if (plan.kind === 'container') return depositItem(state, plan.dst, item, 1) > 0 ? 1 : 0;
  if (!Array.isArray(state.groundItems)) state.groundItems = [];
  if (plan.ground) {
    plan.ground.count = (plan.ground.count || 0) + 1; plan.ground.age = 0;
    plan.ground.pickupDelay = Math.max(Number(plan.ground.pickupDelay) || 0, 1.2);
    return 1;
  }
  if (state.groundItems.length >= 240) return 0;
  state.groundItems.push({ id: 'g' + (state.nextId++), item, count: 1, ammo: null, x: plan.tile.x + 0.5, y: plan.tile.y + 0.5, pickupDelay: 1.2, age: 0 });
  return 1;
}
function updateMiner(state, e, dt, events, player) {
  const def = BUILDINGS[e.type];
  e.progressRate = 0;
  if (!def.miner || e.ghost) return;
  const mods = getModuleStats(state, e);
  const target = minerOreTarget(state, e);
  if (!target) {
    if (!e.oreDepletedNotified) {
      e.oreDepletedNotified = true;
      events?.push({ type: 'toast-all', text: `采矿机（${e.x}, ${e.y}）下方矿脉已耗尽，请拆除或搬到新的矿脉上` });
    }
    e.working = false; return;
  }
  if (e.oreDepletedNotified) e.oreDepletedNotified = false;
  const oreItemId = oreItem(target.ore);
  // 正面一格被堵住/装满时停工，不消耗燃料也不挖矿
  if (!minerCanOutput(state, e, oreItemId)) { e.working = false; return; }
  if (def.burner) { if ((e.fuel || 0) <= 0 || !burnFuel(e, dt)) { e.working = false; return; } }
  else {
    if ((e.sat ?? 0) <= 0.02) { e.working = false; return; }
    const rate = (e.sat ?? 1) * mods.speed * def.miner.speed;
    e.progress += dt * rate;
    e.progressRate = rate;
    e.working = true;
  }
  if (def.burner) { const rate = def.miner.speed * mods.speed; e.progress += dt * rate; e.progressRate = rate; e.working = true; }
  const tm = getTechMods(state);
  const prodChance = (mods.productivity || 0) + (tm.minerProd || 0);
  while (e.progress >= 1) {
    const cur = minerOreTarget(state, e);
    if (!cur) break;
    const item = oreItem(cur.ore);
    if (!minerCanOutput(state, e, item)) break;
    if (cur.ore === 5) {
      if (fluidNetworkAmount(state, e, 'sulfuric-acid') < 1 - 1e-6) break;
      fluidNetworkTake(state, e, 'sulfuric-acid', 1);
    }
    const first = minerOutputOne(state, e, item);
    if (!first) break;
    e.progress -= 1;
    let extra = Math.floor(prodChance);
    if (nextRand(state) < (prodChance - extra)) extra++;
    let total = 1;
    for (let k = 0; k < extra; k++) if (minerOutputOne(state, e, item)) total++;
    if (item === 'uranium-ore') recordMined(state, 'uranium-ore', total, events);
    const left = cur.amt - 1;
    setOre(state, cur.x, cur.y, left <= 0 ? 0 : cur.ore, left, events);
  }
}

function labHasPacks(e, techId) {
  const tech = TECHS[techId];
  if (!tech) return false;
  const need = tech.unitCost || tech.cost || {};
  return Object.keys(need).every(sc => (e.inv[sc] || 0) >= need[sc]);
}
function updateLabs(state, e, dt, events) {
  e.progressRate = 0;
  if (e.ghost) return;
  const def = BUILDINGS[e.type];
  if (!def.lab) return;
  const techId = state.research.current;
  if (!techId || (e.sat ?? 0) <= 0.02) { e.working = false; return; }
  const tech = TECHS[techId];
  if (!tech || !tech.unitCost || !Object.keys(tech.unitCost).length) { e.working = false; return; }
  const cycle = tech.cycleTime || 5;
  const mods = getModuleStats(state, e);
  const labSpeedMult = 1 + (getTechMods(state).labSpeed || 0);
  if (e.progress <= 0) {
    if (!labHasPacks(e, techId)) { e.working = false; return; }
    for (const sc of Object.keys(tech.unitCost)) invRemove(e.inv, sc, tech.unitCost[sc]);
    e.progress = 0.0001;
  }
  const labRate = (e.sat ?? 1) * mods.speed * labSpeedMult;
  e.progress += dt * labRate;
  e.progressRate = labRate;
  e.working = true;
  if (e.progress >= cycle) {
    e.progress = 0;
    state.research.progress += cycle;
    events.push({ type: 'sfx', name: 'research' });
    while (state.research.current && state.research.progress >= TECHS[state.research.current].time) {
      finishResearch(state, events);
    }
  }
}
function finishResearch(state, events) {
  const techId = state.research.current;
  if (!techId) return;
  const tech = TECHS[techId];
  state.research.progress -= tech.time || 0;
  completeTech(state, techId, events);
  state.research.current = state.research.queue.shift() || null;
  if (!state.research.current) state.research.progress = 0;
  // 队列里的触发式科技不需要实验室，若条件已满足直接完成
  checkTechTriggers(state, events);
  while (state.research.current && TECHS[state.research.current]?.trigger) {
    if (triggerMet(state, TECHS[state.research.current]) && (TECHS[state.research.current].prereq || []).every(q => state.research.completed.includes(q))) {
      const auto = state.research.current;
      state.research.current = state.research.queue.shift() || null;
      completeTech(state, auto, events);
    } else { state.research.current = state.research.queue.shift() || null; }
  }
}

// ── 建造/交互校验 ───────────────────────────────────────────
export function canPlaceType(state, type, x, y, dir, opts = {}) {
  if (!inMap(x, y)) return { ok: false, why: '超出地图边界' };
  const def = BUILDINGS[type];
  if (!def) return { ok: false, why: '未知建筑' };
  const { w, h } = footprintOf(type, dir);
  if (x + w > W || y + h > H) return { ok: false, why: '超出地图边界' };
  const existing = entityAt(state, x, y);
  const terrain = terrainAt(state, x, y);
  if (def.landfill) {
    if (terrain !== 1) return { ok: false, why: '填海料只能铺在水面上' };
    if (existing && !(opts.replaceGhost && existing.ghost)) return { ok: false, why: '这里已有建筑' };
    return { ok: true };
  }
  if (def.train || def.trainCar) {
    const onRail = existing && existing.type === 'rail';
    if (!onRail) return { ok: false, why: '列车与车厢只能放在铁轨上' };
    if (isRailOccupiedByTrain(state, x, y)) return { ok: false, why: '这段铁轨上已经停着列车或车厢' };
    return { ok: true };
  }
  let hasMinerOre = false, hasOil = false;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
    const tx = x + dx, ty = y + dy;
    if (!inMap(tx, ty)) return { ok: false, why: '超出地图边界' };
    const ex = entityAt(state, tx, ty);
    if (ex && !(opts.replaceGhost && ex.ghost)) return { ok: false, why: '这里已有建筑' };
    const tt = terrainAt(state, tx, ty);
    if (tt === 1) return { ok: false, why: '不能建在水面上' };
    if (tt === 4) return { ok: false, why: '不能建在悬崖上' };
    const oo = oreAt(state, tx, ty);
    if (oo.ore === 7 && oo.amt > 0) return { ok: false, why: '先砍掉这里的树' };
    if (oo.ore >= 1 && oo.ore <= 5 && oo.amt > 0) hasMinerOre = true;
    if (oo.ore === 6) hasOil = true;
  }
  if (def.miner && !hasMinerOre) return { ok: false, why: '采矿机必须放在矿脉上' };
  if (def.pumpjack && !hasOil) return { ok: false, why: '抽油机必须放在原油油田上' };
  if (type === 'offshore-pump') {
    const probe = { type, x, y };
    let adjWater = false;
    for (const t of entityAdjacentTiles(probe)) {
      if (inMap(t.x, t.y) && terrainAt(state, t.x, t.y) === 1) { adjWater = true; break; }
    }
    if (!adjWater) return { ok: false, why: '抽水机必须紧邻湖水' };
  }
  const railTileOk = (tx, ty) => {
    if (opts.railTileSet && opts.railTileSet.has(ty * W + tx)) return true;
    const n = entityAt(state, tx, ty);
    return !!(n && n.type === 'rail' && (!n.ghost || opts.ghostRailOk));
  };
  if (def.railStop) {
    const probe = { type, x, y };
    let adjRail = false;
    for (const t of entityAdjacentTiles(probe)) {
      if (!inMap(t.x, t.y)) continue;
      if (railTileOk(t.x, t.y)) { adjRail = true; break; }
    }
    if (!adjRail) return { ok: false, why: '火车站必须紧邻铁轨' };
  }
  if (def.railSignal) {
    let adjRail = false;
    for (const d of DIRS) if (inMap(x + d.dx, y + d.dy) && railTileOk(x + d.dx, y + d.dy)) { adjRail = true; break; }
    if (!adjRail) return { ok: false, why: '铁路信号灯必须紧邻铁轨' };
  }
  return { ok: true };
}

// ── 任务系统（共享进度、服务端校验、存档同步）──────────────
export function ensureTasks(state) {
  if (!state.tasks || typeof state.tasks !== 'object') state.tasks = { tracked: null, entries: {}, stats: { manualHarvest: {} } };
  const tk = state.tasks;
  if (!tk.entries || typeof tk.entries !== 'object') tk.entries = {};
  if (!tk.stats || typeof tk.stats !== 'object') tk.stats = { manualHarvest: {} };
  if (!tk.stats.manualHarvest || typeof tk.stats.manualHarvest !== 'object') tk.stats.manualHarvest = {};
  if (tk.tracked === undefined) tk.tracked = null;
  return tk;
}
function countWorldBuildings(state) {
  const rev = Number(state._entityRev) || 0;
  if (state._taskCounts && state._taskCountsRev === rev && state._taskCountsEnts === state.entities) return state._taskCounts;
  const counts = {};
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost) continue;
    counts[e.type] = (counts[e.type] || 0) + 1;
  }
  state._taskCounts = counts;
  state._taskCountsRev = rev;
  state._taskCountsEnts = state.entities;
  return counts;
}
export function taskLockedBy(state, task, tk = null) {
  const t = tk || ensureTasks(state);
  return (task?.prereq || []).filter(id => t.entries[id]?.status !== 'completed');
}
export function evaluateTask(state, task, counts = null) {
  const tk = ensureTasks(state);
  const g = task.goal;
  let parts = [];
  if (g.type === 'manual-harvest') {
    const have = Math.min(g.count, tk.stats.manualHarvest[g.item] || 0);
    parts = [{ label: ITEMS[g.item]?.name || g.item, have, need: g.count }];
  } else if (g.type === 'building-count') {
    const cnt = counts || countWorldBuildings(state);
    const have = Math.min(g.count, cnt[g.building] || 0);
    parts = [{ label: BUILDINGS[g.building]?.name || g.building, have, need: g.count }];
  } else if (g.type === 'building-list') {
    const cnt = counts || countWorldBuildings(state);
    for (const req of g.requirements) {
      const have = Math.min(req.count, cnt[req.building] || 0);
      parts.push({ label: BUILDINGS[req.building]?.name || req.building, have, need: req.count });
    }
  } else if (g.type === 'research-started') {
    const started = state.research?.current === g.tech || (state.research?.completed || []).includes(g.tech);
    parts = [{ label: `研究「${TECHS[g.tech]?.name || g.tech}」`, have: started ? 1 : 0, need: 1 }];
  } else if (g.type === 'research-completed') {
    const done = (state.research?.completed || []).includes(g.tech);
    parts = [{ label: `完成研究「${TECHS[g.tech]?.name || g.tech}」`, have: done ? 1 : 0, need: 1 }];
  }
  const progress = parts.reduce((sum, x) => sum + x.have, 0);
  const target = parts.reduce((sum, x) => sum + x.need, 0);
  return { progress, target, parts };
}
function pickTrackedTask(tk) {
  const list = Object.values(TASKS).sort((a, b) => a.order - b.order);
  const claimable = list.find(t => tk.entries[t.id]?.status === 'claimable');
  if (claimable) return claimable.id;
  const active = list.find(t => tk.entries[t.id]?.status === 'active');
  return active ? active.id : null;
}
export function updateTasks(state, events) {
  const tk = ensureTasks(state);
  let hasActive = false;
  for (const id in tk.entries) { const entry = tk.entries[id]; if (entry && TASKS[id] && entry.status !== 'completed') { hasActive = true; break; } }
  if (hasActive) {
    const counts = countWorldBuildings(state);
    for (const id in tk.entries) {
      const entry = tk.entries[id], task = TASKS[id];
      if (!entry || !task || entry.status === 'completed') continue;
      const ev = evaluateTask(state, task, counts);
      entry.progress = ev.progress; entry.target = ev.target; entry.parts = ev.parts;
      if (ev.progress >= ev.target && entry.status !== 'claimable') {
        entry.status = 'claimable';
        events?.push({ type: 'task-ready', taskId: id, name: task.name });
      }
    }
  }
  if (tk.tracked) {
    const t = tk.entries[tk.tracked];
    if (!t || t.status === 'completed') tk.tracked = pickTrackedTask(tk);
  }
  return tk;
}
function taskRewardText(reward) {
  return Object.entries(reward || {}).map(([k, n]) => `${ITEMS[k]?.name || k} ×${n}`).join('、');
}

function findGroundDropPos(state, p) {
  const base = Number.isFinite(p.face) ? p.face : ((p.dir || 0) * Math.PI / 2);
  const spreads = [0, 0.45, -0.45, 0.9, -0.9, 1.57, -1.57, Math.PI];
  for (const d of [2.1, 1.4, 0.75]) {
    for (const sp of spreads) {
      const a = base + sp;
      const nx = p.x + Math.cos(a) * d, ny = p.y + Math.sin(a) * d;
      const tx = Math.floor(nx), ty = Math.floor(ny);
      if (!inMap(tx, ty)) continue;
      if (isBlockedTerrain(terrainAt(state, tx, ty))) continue;
      return { x: nx, y: ny };
    }
  }
  return { x: p.x, y: p.y };
}

// 镜像方向：水平翻转左右、垂直翻转上下；每次镜像都会交换实体自身的左右手（传送带弯道/分流器侧出口）
// 蓝图尺寸：自动补齐多格建筑锚点之外的占格范围，避免蓝图边缘裁掉多格建筑
const _bpSizeCache = new WeakMap();
export function blueprintSize(bp) {
  if (!bp || typeof bp !== 'object') return { w: Math.max(1, Number(bp?.w) || 1), h: Math.max(1, Number(bp?.h) || 1) };
  const cached = _bpSizeCache.get(bp);
  const len = Array.isArray(bp.entities) ? bp.entities.length : 0;
  if (cached && cached.entities === bp.entities && cached.len === len && cached.w0 === bp.w && cached.h0 === bp.h) return { w: cached.w, h: cached.h };
  let w = Math.max(1, Number(bp.w) || 1), h = Math.max(1, Number(bp.h) || 1);
  for (const be of Array.isArray(bp.entities) ? bp.entities : []) {
    if (!be || !BUILDINGS[be.type]) continue;
    const f = footprintOf({ type: be.type, dir: be.dir });
    w = Math.max(w, (Number(be.dx) || 0) + f.w);
    h = Math.max(h, (Number(be.dy) || 0) + f.h);
  }
  _bpSizeCache.set(bp, { entities: bp.entities, len, w0: bp.w, h0: bp.h, w, h });
  return { w, h };
}
// 计算蓝图内某个建筑在放置/翻转后的实际锚点与朝向
export function blueprintPlacement(be, bp, flipH, flipV) {
  let dir = ((Math.round(Number(be.dir) || 0) % 4) + 4) % 4;
  if (flipH) dir = flipDirection(dir, 'h');
  if (flipV) dir = flipDirection(dir, 'v');
  const orig = footprintOf({ type: be.type, dir: be.dir });
  const size = blueprintSize(bp);
  const x = flipH ? size.w - ((Number(be.dx) || 0) + orig.w) : (Number(be.dx) || 0);
  const y = flipV ? size.h - ((Number(be.dy) || 0) + orig.h) : (Number(be.dy) || 0);
  return { x, y, dir };
}
export function flipDirection(dir, axis) {
  const d = ((Math.round(Number(dir) || 0) % 4) + 4) % 4;
  return axis === 'h' ? [2, 1, 0, 3][d] : [0, 3, 2, 1][d];
}
export function flipBeltTurn(turn, axis) {
  const t = normalizeBeltTurn(turn);
  if (axis !== 'h' && axis !== 'v') return t;
  return t === BELT_TURN_LEFT ? BELT_TURN_RIGHT : t === BELT_TURN_RIGHT ? BELT_TURN_LEFT : t;
}
export function flipSplitterMask(mask, axis) {
  const m = (Number.isInteger(Number(mask)) && Number(mask) >= 1 && Number(mask) <= 7) ? Number(mask) : 5;
  if (axis !== 'h' && axis !== 'v') return m;
  return (m & 1) | ((m & 2) ? 4 : 0) | ((m & 4) ? 2 : 0);
}
function flipRelSide(rel) {
  const n = Number(rel);
  if (n === 1) return 2;
  if (n === 2) return 1;
  return rel;
}
function applyEntityFlip(e, axis) {
  if (!e || (axis !== 'h' && axis !== 'v')) return false;
  const def = BUILDINGS[e.type] || {};
  e.dir = flipDirection(e.dir, axis);
  if (typeof e.outputDir === 'number') e.outputDir = flipDirection(e.outputDir, axis);
  if (def.belt || def.splitter || def.underground) e.beltTurn = flipBeltTurn(e.beltTurn, axis);
  if (def.splitter) {
    e.splitterOutputs = flipSplitterMask(splitterMask(e), axis);
    if (e.splitterFilterOut === 1 || e.splitterFilterOut === 2) e.splitterFilterOut = flipRelSide(e.splitterFilterOut);
    if (e.splitterPriority === 1 || e.splitterPriority === 2) e.splitterPriority = flipRelSide(e.splitterPriority);
  }
  return true;
}
function spawnGroundStack(state, item, count, x, y, ammo = null) {
  if (!Array.isArray(state.groundItems)) state.groundItems = [];
  const stackLim = Math.max(1, Number(ITEMS[item]?.stack) || 100);
  for (const g of state.groundItems) {
    if (!g || g.item !== item) continue;
    if ((g.ammo ?? null) !== (ammo ?? null)) continue;
    if (dist(g.x, g.y, x, y) > 1.6) continue;
    if (ammo == null && (Number(g.count) || 0) + count > stackLim) continue;
    g.count = (Number(g.count) || 0) + count;
    g.age = 0;
    g.pickupDelay = Math.max(Number(g.pickupDelay) || 0, 1.2);
    return g;
  }
  const g = { id: 'g' + (state.nextId++), item, count, ammo, x, y, pickupDelay: 1.2, age: 0 };
  state.groundItems.push(g);
  if (state.groundItems.length > 240) state.groundItems.splice(0, state.groundItems.length - 240);
  return g;
}
const _autoPickupBuf = new WeakMap();
function emitPickupFeedback(events, playerId, items) {
  const parts = [];
  for (const k in items) { const n = items[k]; if (n > 0) parts.push(`${ITEMS[k]?.name || k} ×${n}`); }
  if (!parts.length) return;
  events?.push({ type: 'sfx', name: 'insert' });
  events?.push({ type: 'toast', text: `已拾取 ${parts.join('、')}`, to: playerId });
}
function queueAutoPickupFeedback(state, playerId, item, n, events) {
  let map = _autoPickupBuf.get(state);
  if (!map) { map = new Map(); _autoPickupBuf.set(state, map); }
  let buf = map.get(playerId);
  if (!buf) { buf = { items: {}, timer: 0 }; map.set(playerId, buf); }
  buf.items[item] = (buf.items[item] || 0) + n;
  // 第一条立即提示，之后 0.25 秒内连续拾取合并成一条，避免把几百条 toast/sfx 挤进同一帧
  if (buf.timer <= 0) {
    emitPickupFeedback(events, playerId, buf.items);
    buf.items = {};
    buf.timer = 0.25;
  }
}
function updateAutoPickupFeedback(state, dt, events) {
  const map = _autoPickupBuf.get(state);
  if (!map) return;
  for (const [pid, buf] of map) {
    buf.timer -= dt;
    if (buf.timer > 0) continue;
    if (Object.keys(buf.items).length) {
      emitPickupFeedback(events, pid, buf.items);
      buf.items = {};
      buf.timer = 0.25;
    } else map.delete(pid);
  }
}
function pickupGroundStack(state, index, p, events, playerId) {
  const g = state.groundItems[index];
  if (!g || !ITEMS[g.item]) return 0;
  const n = Math.max(1, Math.floor(Number(g.count) || 1));
  if (isMagazineItem(g.item)) {
    const ammo = g.ammo == null ? null : Math.max(1, Math.floor(Number(g.ammo) || 1));
    for (let k = 0; k < n; k++) addFullMagazine(p, g.item, ammo);
  } else invAdd(p.inv, g.item, n);
  state.groundItems.splice(index, 1);
  events?.push({ type: 'sfx', name: 'insert' });
  events?.push({ type: 'toast', text: `已拾取 ${ITEMS[g.item]?.name || g.item} ×${n}`, to: playerId });
  return n;
}

function updateGroundItems(state, dt, events) {
  if (!Array.isArray(state.groundItems)) state.groundItems = [];
  for (const g of state.groundItems) if (g) g.age = (g.age || 0) + dt;
  for (let i = state.groundItems.length - 1; i >= 0; i--) {
    const g = state.groundItems[i];
    if (!g || !ITEMS[g.item]) { state.groundItems.splice(i, 1); continue; }
    if ((g.age || 0) < (g.pickupDelay ?? 1.2)) continue;
    for (const pid in state.players) {
      const p = state.players[pid];
      if (!p || p.dead) continue;
      if (dist(p.x, p.y, g.x, g.y) > 1.05) continue;
      const n = Math.max(1, Math.floor(Number(g.count) || 1));
      if (isMagazineItem(g.item)) {
        const ammo = g.ammo == null ? null : Math.max(1, Math.floor(Number(g.ammo) || 1));
        for (let k = 0; k < n; k++) addFullMagazine(p, g.item, ammo);
      } else {
        invAdd(p.inv, g.item, n);
      }
      state.groundItems.splice(i, 1);
      queueAutoPickupFeedback(state, pid, g.item, n, events);
      break;
    }
  }
}

// ── 交互动作分发 ────────────────────────────────────────────
export function applyAction(state, playerId, a, events) {
  const p = state.players[playerId];
  if (!p || !a) return;
  ensurePlayerMagazines(p);
  switch (a.type) {
    case 'place': {
      if (p.dead) return;
      const def = BUILDINGS[a.building];
      if (!def) return;
      const dir = a.dir & 3;
      const car = def.item;
      // 填海：把水面直接变成陆地
      if (def.landfill) {
        if (a.ghost) return;
        if (!state.creative && invCount(p.inv, car) <= 0) return;
        if (terrainAt(state, a.x, a.y) !== 1) { events.push({ type: 'toast', text: '填海料只能铺在水面上', to: playerId }); return; }
        const ex = entityAt(state, a.x, a.y);
        if (ex && !ex.ghost) { events.push({ type: 'toast', text: '水面上已有建筑', to: playerId }); return; }
        if (!state.creative) invRemove(p.inv, car, 1);
        state.map.terrain[IDX(a.x, a.y)] = 2;
        state.map.ore[IDX(a.x, a.y)] = 0; state.map.oreAmt[IDX(a.x, a.y)] = 0;
        state.stats.buildingsBuilt++;
        events.push({ type: 'sfx', name: 'place', x: a.x, y: a.y });
        return;
      }
      // 铁轨上的机车与车厢：车厢放在列车尾部相邻铁轨时优先挂接，否则作为独立静止车厢
      if (def.train || def.trainCar) {
        const under = entityAt(state, a.x, a.y);
        if (!under || under.type !== 'rail') { events.push({ type: 'toast', text: '机车与车厢只能放在铁轨上', to: playerId }); return; }
        if (a.ghost) return;
        if (!state.creative && invCount(p.inv, car) <= 0) return;
        if (isRailOccupiedByTrain(state, a.x, a.y)) { events.push({ type: 'toast', text: '这段铁轨上已经停着列车或车厢', to: playerId }); return; }
        if (!state.creative) invRemove(p.inv, car, 1);
        let tr = null;
        if (def.trainCar) tr = tryCoupleWagon(state, a.x, a.y, def.trainCar);
        if (!tr) {
          const opts = { sourceItem: car };
          if (def.trainCar) { opts.cars = [{ km: def.trainCar, inv: {} }]; opts.staticWagon = true; }
          else if (def.locomotive) opts.cars = [{ km: 'loco', inv: {} }];
          tr = addTrainOnRail(state, a.x, a.y, dir, opts);
        }
        if (tr) { state.stats.buildingsBuilt++; events.push({ type: 'sfx', name: 'place', x: a.x, y: a.y }); }
        else if (!state.creative) invAdd(p.inv, car, 1);
        return;
      }
      const existing = entityAt(state, a.x, a.y);
      if (existing && !existing.ghost) return;
      if (!a.ghost) {
        if (!state.creative && invCount(p.inv, car) <= 0) return;
        const chk = canPlaceType(state, a.building, a.x, a.y, dir);
        if (!chk.ok) { events.push({ type: 'toast', text: chk.why, to: playerId }); return; }
        if (!state.creative) invRemove(p.inv, car, 1);
      } else if (existing) return;
      if (existing && existing.ghost) removeEntityById(state, existing.id);
      const opts = { sourceItem: car };
      if (def.belt) opts.beltTurn = normalizeBeltTurn(a.beltTurn);
      if (def.splitter && Number.isInteger(Number(a.splitterOutputs)) && Number(a.splitterOutputs) >= 1 && Number(a.splitterOutputs) <= 7) opts.splitterOutputs = Number(a.splitterOutputs);
      if (a.building === 'train') opts.dir = dir;
      const e = addEntity(state, a.building, a.x, a.y, dir, opts);
      if (e) {
        if (!a.ghost) state.stats.buildingsBuilt++;
        events.push({ type: 'sfx', name: 'place', x: a.x, y: a.y });
      }
      break;
    }
    case 'rotate-entity': {
      if (p.dead) return;
      const e = entityAt(state, a.x, a.y), def = e && BUILDINGS[e.type];
      if (!e || e.ghost || !def || def.ruin || def.tombstone || def.train || def.trainCar) return;
      if (distanceToEntity(e, p.x, p.y) > INTERACT_RANGE) { events.push({ type: 'toast', text: '距离太远，无法旋转', to: playerId }); return; }
      const step = a.reverse ? 3 : 1;
      const newDir = ((e.dir || 0) + step) & 3;
      const oldF = footprintOf(e), newF = footprintOf(e.type, newDir);
      if (newF.w !== oldF.w || newF.h !== oldF.h) {
        // 分流器等随朝向交换宽高的建筑：旋转时保持近似位置，不压住别的建筑
        const cx2 = e.x + oldF.w / 2, cy2 = e.y + oldF.h / 2;
        const ix = cx2 - newF.w / 2, iy = cy2 - newF.h / 2;
        const cands = [
          { x: e.x, y: e.y },
          { x: Math.floor(ix + 0.5), y: Math.floor(iy + 0.5) },
          { x: Math.floor(ix), y: Math.floor(iy) },
          { x: Math.ceil(ix), y: Math.ceil(iy) },
          { x: Math.floor(ix), y: Math.ceil(iy) },
          { x: Math.ceil(ix), y: Math.floor(iy) }
        ];
        const seen = new Set(); let found = null;
        for (const c of cands) {
          const k = c.x + ',' + c.y;
          if (seen.has(k)) continue; seen.add(k);
          if (c.x < 0 || c.y < 0 || c.x + newF.w > W || c.y + newF.h > H) continue;
          let blocked = false;
          for (let dy = 0; dy < newF.h && !blocked; dy++) for (let dx = 0; dx < newF.w; dx++) {
            const oid = entityAt(state, c.x + dx, c.y + dy);
            if (oid && oid.id !== e.id) { blocked = true; break; }
          }
          if (!blocked) { found = c; break; }
        }
        if (!found) { events.push({ type: 'toast', text: '旋转空间不足，周围被挡住', to: playerId }); return; }
        const tm = getTileMap(state);
        for (let dy = 0; dy < oldF.h; dy++) for (let dx = 0; dx < oldF.w; dx++) {
          const k = IDX(e.x + dx, e.y + dy); if (tm.get(k) === e.id) tm.delete(k);
        }
        e.x = found.x; e.y = found.y; e.dir = newDir;
        for (let dy = 0; dy < newF.h; dy++) for (let dx = 0; dx < newF.w; dx++) tm.set(IDX(e.x + dx, e.y + dy), e.id);
        state._entityRev = (Number(state._entityRev) || 0) + 1;
      } else { e.dir = newDir; state._entityRev = (Number(state._entityRev) || 0) + 1; }
      // 旋转后同步调整传送带等实体附带的朝向字段
      if (typeof e.outputDir === 'number') e.outputDir = (e.outputDir + step) & 3;
      events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'flip-entity': {
      if (p.dead) return;
      const e = entityAt(state, a.x, a.y), def = e && BUILDINGS[e.type];
      if (!e || e.ghost || !def || def.ruin || def.tombstone || def.train || def.trainCar) return;
      if (a.axis !== 'h' && a.axis !== 'v') return;
      if (distanceToEntity(e, p.x, p.y) > INTERACT_RANGE) { events.push({ type: 'toast', text: '距离太远，无法翻转', to: playerId }); return; }
      applyEntityFlip(e, a.axis);
      state._entityRev = (Number(state._entityRev) || 0) + 1;
      events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'pickup-item': {
      if (p.dead) return;
      const hasTarget = Number.isFinite(Number(a.x)) && Number.isFinite(Number(a.y));
      const hx = hasTarget ? Math.floor(Number(a.x)) : null;
      const hy = hasTarget ? Math.floor(Number(a.y)) : null;
      if (hasTarget && inMap(hx, hy) && dist(p.x, p.y, hx + 0.5, hy + 0.5) <= INTERACT_RANGE) {
        const e = entityAt(state, hx, hy);
        if (e && !e.ghost && Array.isArray(e.items) && e.items.length) {
          let idx = -1, maxP = -1;
          for (let i = 0; i < e.items.length; i++) {
            const it = e.items[i];
            if (it && it.n > 0 && it.p > maxP) { maxP = it.p; idx = i; }
          }
          if (idx >= 0) {
            const it = e.items[idx];
            if (isMagazineItem(it.it)) addFullMagazine(p, it.it, null); else invAdd(p.inv, it.it, 1);
            it.n -= 1;
            if (it.n <= 0) e.items.splice(idx, 1);
            events.push({ type: 'sfx', name: 'insert' });
            return;
          }
        }
        if (Array.isArray(state.groundItems)) {
          let gi = -1, gd = 1.05;
          for (let i = 0; i < state.groundItems.length; i++) {
            const g = state.groundItems[i];
            if (!g || !ITEMS[g.item]) continue;
            const d = dist(g.x, g.y, hx + 0.5, hy + 0.5);
            if (d <= gd) { gd = d; gi = i; }
          }
          if (gi >= 0) { pickupGroundStack(state, gi, p, events, playerId); return; }
        }
      }
      // 没有瞄准到可拾取目标时，优先拾取角色脚边 1.7 格内的地面物品
      if (Array.isArray(state.groundItems)) {
        let gi = -1, gd = 1.7;
        for (let i = 0; i < state.groundItems.length; i++) {
          const g = state.groundItems[i];
          if (!g || !ITEMS[g.item]) continue;
          const d = dist(g.x, g.y, p.x, p.y);
          if (d <= gd) { gd = d; gi = i; }
        }
        if (gi >= 0) pickupGroundStack(state, gi, p, events, playerId);
      }
      break;
    }
    case 'drop-one': {
      if (p.dead) return;
      const item = a.item;
      if (!ITEMS[item]) return;
      const mag = isMagazineItem(item) ? (p.magazines || []).find(m => m.type === item && m.ammo > 0) : null;
      const have = mag ? 1 : invCount(p.inv, item);
      if (have <= 0) { events.push({ type: 'toast', text: `背包里没有「${ITEMS[item]?.name || item}」`, to: playerId }); return; }
      const consumeOne = () => {
        if (mag) {
          ensurePlayerMagazines(p);
          const idx = (p.magazines || []).indexOf(mag);
          if (idx < 0) return 0;
          p.magazines.splice(idx, 1);
          if (p.reloadMagId === mag.id) { p.reloadLeft = 0; p.reloadTotal = 0; p.reloadMagId = null; }
          if (p.activeMagId === mag.id) p.activeMagId = null;
          return 1;
        }
        return invRemove(p.inv, item, 1);
      };
      const hasTarget = Number.isFinite(Number(a.x)) && Number.isFinite(Number(a.y));
      if (hasTarget) {
        const tx = Math.floor(Number(a.x)), ty = Math.floor(Number(a.y));
        if (!inMap(tx, ty)) return;
        if (dist(p.x, p.y, tx + 0.5, ty + 0.5) > INTERACT_RANGE) { events.push({ type: 'toast', text: '距离太远，无法放置物品', to: playerId }); return; }
        const e = entityAt(state, tx, ty);
        if (e && !e.ghost) {
          const put = depositItem(state, e, item, 1);
          if (put > 0) {
            consumeOne();
            events.push({ type: 'sfx', name: 'place', x: tx, y: ty });
            events.push({ type: 'toast', text: `已将「${ITEMS[item]?.name || item}」×1 放入「${BUILDINGS[e.type]?.name || '建筑'}」`, to: playerId });
          } else {
            events.push({ type: 'toast', text: `这里放不进去（空间不足或目标不接受「${ITEMS[item]?.name || item}」）`, to: playerId });
          }
          return;
        }
        if (isBlockedTerrain(terrainAt(state, tx, ty))) { events.push({ type: 'toast', text: '这里的地形不能放置物品', to: playerId }); return; }
        if (consumeOne() > 0) {
          spawnGroundStack(state, item, 1, tx + 0.5, ty + 0.5, mag ? mag.ammo : null);
          events.push({ type: 'sfx', name: 'place', x: tx, y: ty });
          events.push({ type: 'toast', text: `已将「${ITEMS[item]?.name || item}」×1 放到地面`, to: playerId });
        }
        return;
      }
      if (consumeOne() > 0) {
        const pos = findGroundDropPos(state, p);
        spawnGroundStack(state, item, 1, pos.x, pos.y, mag ? mag.ammo : null);
        events.push({ type: 'sfx', name: 'place', x: pos.x, y: pos.y });
        events.push({ type: 'toast', text: `已将「${ITEMS[item]?.name || item}」×1 放到地面`, to: playerId });
      }
      break;
    }
    case 'remove': {
      const e = entityAt(state, a.x, a.y);
      if (!e) return;
      const ruinDef = BUILDINGS[e.type]?.ruin ? BUILDINGS[e.type] : null;
      const isTomb = !!BUILDINGS[e.type]?.tombstone;
      if ((ruinDef || isTomb) && dist(p.x, p.y, e.x + 0.5, e.y + 0.5) > INTERACT_RANGE) {
        events.push({ type: 'toast', text: ruinDef ? '距离遗址太远，无法拆除' : '距离墓碑太远，无法拆除', to: playerId });
        return;
      }
      if (isTomb) {
        const lost = invTotal(e.inv || {});
        removeEntityById(state, e.id);
        events.push({ type: 'toast', text: lost > 0 ? `已拆除墓碑，其中 ${lost} 件物品已销毁` : '已拆除墓碑', to: playerId });
        events.push({ type: 'sfx', name: 'remove', x: a.x, y: a.y });
        return;
      }
      const ruinInv = ruinDef ? { ...(e.inv || {}) } : null;
      refundEntityToPlayer(e, p); removeEntityById(state, e.id);
      if (ruinDef) events.push({ type: 'toast', text: `已拆除${ruinDef.name}，回收：${taskRewardText(ruinInv)}`, to: playerId });
      events.push({ type: 'sfx', name: 'remove', x: a.x, y: a.y });
      break;
    }
    case 'remove-id': {
      const e = state.entities[a.id];
      if (!e) return;
      const isTomb = !!BUILDINGS[e.type]?.tombstone;
      if (isTomb && dist(p.x, p.y, e.x + 0.5, e.y + 0.5) > INTERACT_RANGE) {
        events.push({ type: 'toast', text: '距离墓碑太远，无法拆除', to: playerId });
        return;
      }
      if (isTomb) {
        const lost = invTotal(e.inv || {});
        removeEntityById(state, e.id);
        events.push({ type: 'toast', text: lost > 0 ? `已拆除墓碑，其中 ${lost} 件物品已销毁` : '已拆除墓碑', to: playerId });
        events.push({ type: 'sfx', name: 'remove', x: e.x, y: e.y });
        return;
      }
      if (e.type === 'rail' && isRailOccupiedByTrain(state, e.x, e.y)) {
        events.push({ type: 'toast', text: '铁轨上有列车，不能拆除', to: playerId });
        return;
      }
      refundEntityToPlayer(e, p); removeEntityById(state, e.id);
      events.push({ type: 'sfx', name: 'remove', x: e.x, y: e.y });
      break;
    }
    case 'visit-tombstone': {
      const e = state.entities[a.id];
      if (!e || !BUILDINGS[e.type]?.tombstone) return;
      if (Array.isArray(state.deathMarkers)) state.deathMarkers = state.deathMarkers.filter(m => m.tombstoneId !== e.id && m.id !== e.id);
      break;
    }
    case 'refuel-id': {
      const e = state.entities[a.id];
      if (!e || e.ghost) return;
      const item = a.item;
      if (!canTakeFuel(e, item)) return;
      const available = invCount(p.inv, item);
      if (available <= 0) return;
      const want = a.count != null ? clamp(Math.round(Number(a.count) || 1), 1, available) : Math.min(available, 20);
      for (let i = 0; i < Math.min(want, 500); i++) { if (!addFuel(e, item, 1)) break; invRemove(p.inv, item, 1); }
      break;
    }
    case 'set-recipe': {
      const e = entityAt(state, a.x, a.y);
      if (!e || e.ghost) return;
      const def = BUILDINGS[e.type];
      if (!def.machine) return;
      if (isAutoFurnaceDef(def)) {
        events.push({ type: 'toast', text: '所有炉子都会按投入的原料自动熔炼，无需选择配方', to: playerId });
        return;
      }
      if (a.recipe === null) {
        if (invTotal(e.inv) > 0 || invTotal(e.out) > 0) invGiveItems(state, p, e.inv);
        e.recipe = null; e.inv = {}; e.progress = 0; e.working = false; return;
      }
      const r = RECIPES[a.recipe];
      if (!r || !(r.machineCats || [r.cat]).some(c => def.machine.cats.includes(c) && c !== 'hand')) {
        events.push({ type: 'toast', text: '这台机器不能生产该配方', to: playerId }); return;
      }
      if ((r.machineCats || [r.cat]).includes('crafting-with-fluid') && !def.fluid) {
        events.push({ type: 'toast', text: '这个配方需要流体接口，请使用组装机 2 型或 3 型', to: playerId }); return;
      }
      if (e.recipe !== a.recipe) {
        if (invTotal(e.inv) > 0) invGiveItems(state, p, e.inv);
        if (invTotal(e.out) > 0) invGiveItems(state, p, e.out);
        e.recipe = a.recipe; e.inv = {}; e.out = {}; e.progress = 0; e.working = false;
      }
      break;
    }
    case 'set-request': {
      const e = entityAt(state, a.x, a.y);
      if (!e || e.ghost || !['requester', 'buffer'].includes(BUILDINGS[e.type]?.logistic)) return;
      if (a.count <= 0) delete e.requests[a.item]; else e.requests[a.item] = clamp(Math.round(a.count), 0, 500);
      break;
    }
    case 'patch': {
      const e = entityAt(state, a.x, a.y);
      if (!e || e.ghost) return;
      const def = BUILDINGS[e.type];
      if (['circuitPreset', 'presetItem', 'presetMode'].includes(a.field)) {
        e[a.field] = String(a.value || '').slice(0, 32);
      } else if (['presetValue', 'presetPeriod'].includes(a.field)) {
        e[a.field] = clamp(Number(a.value) || 0, 0, 999999);
      } else if (def.turret && a.field === 'autoResupply') {
        e.autoResupply = !(a.value === false || a.value === 'false' || a.value === '0' || a.value === 0);
      } else if (a.field === 'stationName' && def.railStop) e.stationName = String(a.value || '车站').slice(0, 20);
      else if (def.circuitOut) {
        const allowed = ['signal', 'value', 'aSignal', 'op', 'bConst', 'outSignal', 'cmp', 'outValue', 'mode'];
        if (allowed.includes(a.field)) e[a.field] = (a.field === 'value' || a.field === 'bConst' || a.field === 'outValue') ? clamp(Number(a.value) || 0, -9999, 9999) : a.value;
      } else if (def.inserter) {
        if (['condSignal', 'condOp', 'condValue'].includes(a.field)) e[a.field] = a.field === 'condValue' ? Number(a.value) || 0 : a.value;
      } else if (def.lamp) {
        if (a.field === 'label') e.label = String(a.value || '').slice(0, 24);
      } else if (def.powerSwitch || def.gate) {
        if (a.field === 'enabled') e.enabled = !(a.value === false || a.value === 'false' || a.value === '0' || a.value === 0);
      } else if (def.display) {
        if (a.field === 'displayItem') e.displayItem = ITEMS[a.value] ? a.value : '';
        else if (a.field === 'note') e.note = String(a.value || '').slice(0, 24);
      } else if (def.splitter) {
        if (a.field === 'splitterOutputs') {
          const m = Math.round(Number(a.value));
          if (Number.isInteger(m) && m >= 1 && m <= 7) e.splitterOutputs = m;
        } else if (a.field === 'splitterFilter') {
          e.splitterFilter = (a.value && ITEMS[a.value] && !ITEMS[a.value].fluid) ? a.value : '';
        } else if (a.field === 'splitterFilterOut') {
          const n = Math.round(Number(a.value));
          if (n >= 0 && n <= 2) e.splitterFilterOut = n;
        } else if (a.field === 'splitterPriority') {
          const n = Math.round(Number(a.value));
          if (n >= -1 && n <= 2) e.splitterPriority = n;
        }
      }
      break;
    }
    case 'refuel': {
      const e = entityAt(state, a.x, a.y);
      if (!e || e.ghost) return;
      const item = a.item;
      if (!canTakeFuel(e, item)) return;
      if (invCount(p.inv, item) <= 0) return;
      const before = invCount(p.inv, item);
      if (before <= 0) return;
      const want = a.count != null ? clamp(Math.round(Number(a.count) || 1), 1, before) : (a.all ? before : 1);
      const left = Math.min(want, before);
      let addedTotal = 0;
      for (let i = 0; i < Math.min(left, 500); i++) {
        const add = addFuel(e, item, 1);
        if (!add) break;
        invRemove(p.inv, item, 1); addedTotal += add;
      }
      if (addedTotal > 0) events.push({ type: 'sfx', name: 'fuel', x: e.x, y: e.y });
      break;
    }
    case 'craft': {
      if (p.dead) return;
      const n = clamp(Math.round(a.count || 1), 1, 50);
      if (state.creative) {
        const r = RECIPES[a.recipe];
        if (!r) return;
        for (let i = 0; i < n; i++) for (const g of r.results || []) givePlayerItem(p, g.item, g.count);
        state.stats.itemsProduced = (state.stats.itemsProduced || 0) + n;
        events.push({ type: 'sfx', name: 'craft' });
        break;
      }
      let started = 0;
      for (let i = 0; i < n; i++) if (startHandCraft(state, p, a.recipe, 1)) started++; else break;
      if (!started) events.push({ type: 'toast', text: '材料不足或尚未解锁', to: playerId });
      break;
    }
    case 'research': {
      const techId = a.tech;
      const tech = TECHS[techId];
      if (!tech || state.research.completed.includes(techId)) return;
      if (tech.trigger) { events.push({ type: 'toast', text: `科技「${tech.name}」会在满足条件后自动解锁，不需要研究`, to: playerId }); return; }
      if (!(tech.prereq || []).every(q => state.research.completed.includes(q))) { events.push({ type: 'toast', text: '前置科技尚未完成', to: playerId }); return; }
      if (state.research.current === techId || state.research.queue.includes(techId)) return;
      if (!state.research.current) { state.research.current = techId; state.research.progress = 0; events.push({ type: 'sfx', name: 'click' }); }
      else state.research.queue.push(techId);
      break;
    }
    case 'cancel-research': {
      const r = state.research;
      const scope = a.scope || (a.tech ? 'tech' : 'current');
      const pushToast = text => events.push({ type: 'toast', text, to: playerId });
      const startNext = () => {
        r.current = r.queue.shift() || null;
        r.progress = 0;
        while (r.current && TECHS[r.current]?.trigger) r.current = r.queue.shift() || null;
      };
      if (scope === 'queue') {
        const removed = r.queue.pop();
        if (removed) { pushToast(`已取消排队「${TECHS[removed]?.name || removed}」`); events.push({ type: 'sfx', name: 'click' }); }
      } else if (scope === 'tech') {
        const techId = a.tech;
        const qi = r.queue.indexOf(techId);
        if (qi >= 0) {
          r.queue.splice(qi, 1);
          pushToast(`已取消排队「${TECHS[techId]?.name || techId}」`);
          events.push({ type: 'sfx', name: 'click' });
        } else if (r.current === techId) {
          const canceledName = TECHS[techId]?.name || techId;
          startNext();
          pushToast(r.current ? `已取消研究「${canceledName}」，开始研究「${TECHS[r.current]?.name || r.current}」` : `已取消研究「${canceledName}」`);
          events.push({ type: 'sfx', name: 'click' });
        }
      } else if (scope === 'all') {
        if (r.current || r.queue.length) {
          r.current = null; r.queue = []; r.progress = 0;
          pushToast('已取消全部研究和排队');
          events.push({ type: 'sfx', name: 'click' });
        }
      } else if (r.current) {
        const canceledName = TECHS[r.current]?.name || r.current;
        startNext();
        pushToast(r.current ? `已取消研究「${canceledName}」，开始研究「${TECHS[r.current]?.name || r.current}」` : `已取消研究「${canceledName}」`);
        events.push({ type: 'sfx', name: 'click' });
      }
      break;
    }
    case 'accept-task': {
      const task = TASKS[a.taskId];
      if (!task) return;
      const tk = ensureTasks(state);
      if (tk.entries[a.taskId]) { events.push({ type: 'toast', text: '这个任务已经接取过了', to: playerId }); return; }
      const unmet = taskLockedBy(state, task, tk);
      if (unmet.length) {
        events.push({ type: 'toast', text: `尚未解锁，需要先完成任务：${unmet.map(id => TASKS[id]?.name || id).join('、')}`, to: playerId });
        return;
      }
      const stopped = [];
      for (const [id, ent] of Object.entries(tk.entries)) {
        if (id !== a.taskId && ent && ent.status === 'active') {
          delete tk.entries[id];
          stopped.push(TASKS[id]?.name || id);
        }
      }
      const ev = evaluateTask(state, task);
      tk.entries[a.taskId] = {
        status: ev.progress >= ev.target ? 'claimable' : 'active',
        progress: ev.progress, target: ev.target, parts: ev.parts,
        acceptedAt: state.time, acceptedBy: p.name
      };
      tk.tracked = a.taskId;
      events.push({ type: 'sfx', name: 'click' });
      events.push({ type: 'toast', text: stopped.length ? `已接取任务「${task.name}」，已自动停止「${stopped.join('」「')}」` : `已接取任务「${task.name}」，右侧任务悬浮窗已显示`, to: playerId });
      break;
    }
    case 'abandon-task': {
      const task = TASKS[a.taskId], tk = ensureTasks(state), entry = tk.entries[a.taskId];
      if (!task || !entry || entry.status === 'completed') return;
      delete tk.entries[a.taskId];
      if (tk.tracked === a.taskId) tk.tracked = pickTrackedTask(tk);
      events.push({ type: 'sfx', name: 'remove' });
      events.push({ type: 'toast', text: `已放弃任务「${task.name}」，任务进度已清空`, to: playerId });
      break;
    }
    case 'track-task': {
      const tk = ensureTasks(state), entry = tk.entries[a.taskId];
      if (!entry || entry.status === 'completed') return;
      tk.tracked = a.taskId;
      events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'untrack-task': {
      const tk = ensureTasks(state);
      if (tk.tracked === a.taskId) tk.tracked = null;
      events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'claim-task': {
      const task = TASKS[a.taskId], tk = ensureTasks(state), entry = tk.entries[a.taskId];
      if (!task || !entry) return;
      if (entry.status === 'completed') { events.push({ type: 'toast', text: '这个任务的奖励已经领取过了', to: playerId }); return; }
      const ev = evaluateTask(state, task);
      if (entry.status === 'active' && ev.progress >= ev.target) {
        entry.status = 'claimable'; entry.progress = ev.progress; entry.target = ev.target; entry.parts = ev.parts;
      }
      if (entry.status !== 'claimable') { events.push({ type: 'toast', text: '任务目标还没有完成，不能领取奖励', to: playerId }); return; }
      for (const [item, count] of Object.entries(task.reward || {})) givePlayerItem(p, item, count);
      entry.status = 'completed'; entry.progress = entry.target; entry.claimedAt = state.time; entry.claimedBy = p.name;
      if (tk.tracked === a.taskId) tk.tracked = pickTrackedTask(tk);
      events.push({ type: 'sfx', name: 'tech' });
      events.push({ type: 'task-claimed', taskId: a.taskId, name: task.name, by: p.name, reward: task.reward, text: `${p.name} 完成任务「${task.name}」并领取奖励：${taskRewardText(task.reward)}` });
      for (const other of Object.values(TASKS).sort((x, y) => x.order - y.order)) {
        if (!(other.prereq || []).includes(a.taskId) || tk.entries[other.id]) continue;
        if (taskLockedBy(state, other, tk).length === 0) events.push({ type: 'toast', text: `新任务已解锁：「${other.name}」`, to: playerId });
      }
      break;
    }
    case 'shoot': shoot(state, p, a.tx, a.ty, events); break;
    case 'drop-item': {
      if (p.dead) return;
      let item = a.item;
      let count = 0;
      let ammo = null;
      if (a.magId) {
        ensurePlayerMagazines(p);
        const idx = (p.magazines || []).findIndex(m => m.id === a.magId && m.ammo > 0);
        if (idx < 0) return;
        const mag = p.magazines[idx];
        item = mag.type;
        count = 1;
        ammo = mag.ammo;
        p.magazines.splice(idx, 1);
        if (p.reloadMagId === mag.id) { p.reloadLeft = 0; p.reloadTotal = 0; p.reloadMagId = null; }
        if (p.activeMagId === mag.id) p.activeMagId = null;
      } else {
        if (!ITEMS[item]) return;
        if (isMagazineItem(item)) {
          ensurePlayerMagazines(p);
          const mag = (p.magazines || []).find(m => m.type === item && m.ammo > 0);
          if (!mag) return;
          applyAction(state, playerId, { type: 'drop-item', magId: mag.id }, events);
          return;
        }
        const have = invCount(p.inv, item);
        if (have <= 0) return;
        const want = a.count == null ? have : clamp(Math.round(Number(a.count) || 1), 1, have);
        count = invRemove(p.inv, item, want);
        if (count <= 0) return;
      }
      if (!ITEMS[item]) return;
      if (!Array.isArray(state.groundItems)) state.groundItems = [];
      const pos = findGroundDropPos(state, p);
      const stackLim = Math.max(1, Number(ITEMS[item]?.stack) || 100);
      let merged = false;
      for (const g of state.groundItems) {
        if (!g || g.item !== item) continue;
        if ((g.ammo ?? null) !== (ammo ?? null)) continue;
        if (dist(g.x, g.y, pos.x, pos.y) > 1.6) continue;
        if (ammo == null && (Number(g.count) || 0) + count > stackLim) continue;
        g.count = (Number(g.count) || 0) + count;
        g.age = 0;
        g.pickupDelay = Math.max(Number(g.pickupDelay) || 0, 1.2);
        merged = true;
        break;
      }
      if (!merged) {
        state.groundItems.push({ id: 'g' + (state.nextId++), item, count, ammo, x: pos.x, y: pos.y, pickupDelay: 1.2, age: 0 });
      }
      if (state.groundItems.length > 240) state.groundItems.splice(0, state.groundItems.length - 240);
      events.push({ type: 'sfx', name: 'place', x: pos.x, y: pos.y });
      events.push({ type: 'toast', text: `已将 ${ITEMS[item]?.name || item} ×${count} 丢到地上，走近即可自动拾取`, to: playerId });
      break;
    }
    case 'select-magazine': {
      if (selectPlayerMagazine(p, a.id)) events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'harvest': harvestTile(state, p, a.x, a.y, events); break;
    case 'wire': {
      const ea = state.entities[a.a], eb = state.entities[a.b];
      if (!ea || !eb || ea.id === eb.id || ea.ghost || eb.ghost) return;
      if (dist(ea.x, ea.y, eb.x, eb.y) > 14) return;
      const color = a.color === 'green' ? 'green' : 'red';
      const idx = state.circuits.findIndex(c => ((c.a === a.a && c.b === a.b) || (c.a === a.b && c.b === a.a)) && c.color === color);
      if (idx >= 0) { state.circuits.splice(idx, 1); events.push({ type: 'sfx', name: 'remove' }); }
      else { state.circuits.push({ a: ea.id, b: eb.id, color }); events.push({ type: 'sfx', name: 'wire' }); }
      break;
    }
    case 'save-blueprint': {
      const x1 = Math.min(a.x1, a.x2), y1 = Math.min(a.y1, a.y2), x2 = Math.max(a.x1, a.x2), y2 = Math.max(a.y1, a.y2);
      if ((x2 - x1 + 1) * (y2 - y1 + 1) > 1600) { events.push({ type: 'toast', text: '蓝图区域过大', to: playerId }); return; }
      const ents = [];
      const picked = [];
      let minX = x1, minY = y1, maxX = x2, maxY = y2;
      for (const id in state.entities) {
        const e = state.entities[id];
        if (e.ghost || e.type === 'train') continue; // 列车不进蓝图；铁轨/车站/信号灯可保存
        const f = footprintOf(e);
        // 与框选范围有任意占格相交即纳入蓝图（多格建筑不会被框选边缘裁掉）
        if (e.x > x2 || e.y > y2 || e.x + f.w - 1 < x1 || e.y + f.h - 1 < y1) continue;
        picked.push(e);
        minX = Math.min(minX, e.x); minY = Math.min(minY, e.y);
        maxX = Math.max(maxX, e.x + f.w - 1); maxY = Math.max(maxY, e.y + f.h - 1);
      }
      if ((maxX - minX + 1) * (maxY - minY + 1) > 2500) { events.push({ type: 'toast', text: '蓝图区域过大', to: playerId }); return; }
      for (const e of picked) {
        const copy = { type: e.type, dx: e.x - minX, dy: e.y - minY, dir: e.dir };
        if (BUILDINGS[e.type].belt) copy.beltTurn = normalizeBeltTurn(e.beltTurn);
        if (BUILDINGS[e.type].splitter && Number.isInteger(Number(e.splitterOutputs)) && Number(e.splitterOutputs) >= 1 && Number(e.splitterOutputs) <= 7) copy.splitterOutputs = Number(e.splitterOutputs);
        if (BUILDINGS[e.type].machine && e.recipe) copy.recipe = e.recipe;
        if (BUILDINGS[e.type].railStop) {
          copy.stationName = e.stationName;
          copy.fluidMode = ['off', 'load', 'unload'].includes(e.fluidMode) ? e.fluidMode : 'off';
        }
        if (BUILDINGS[e.type].circuitOut) Object.assign(copy, { signal: e.signal, value: e.value, aSignal: e.aSignal, op: e.op, bConst: e.bConst, outSignal: e.outSignal, cmp: e.cmp, outValue: e.outValue });
        if (['auto-switch', 'stock', 'indicator'].includes(e.circuitPreset)) {
          copy.circuitPreset = e.circuitPreset;
          if (typeof e.presetItem === 'string' && ITEMS[e.presetItem]) copy.presetItem = e.presetItem;
          if (e.presetMode === 'above' || e.presetMode === 'below') copy.presetMode = e.presetMode;
          if (Number.isFinite(Number(e.presetValue))) copy.presetValue = Number(e.presetValue);
          if (Number.isFinite(Number(e.presetPeriod))) copy.presetPeriod = Number(e.presetPeriod);
        }
        if (BUILDINGS[e.type].inserter) Object.assign(copy, { condSignal: e.condSignal, condOp: e.condOp, condValue: e.condValue });
        if (BUILDINGS[e.type].logistic === 'requester') copy.requests = { ...e.requests };
        ents.push(copy);
      }
      if (!ents.length) { events.push({ type: 'toast', text: '框选范围内没有可保存的建筑', to: playerId }); return; }
      const bid = 'bp' + (state.nextId++);
      state.blueprints[bid] = { id: bid, name: String(a.name || `蓝图 ${Object.keys(state.blueprints).length + 1}`).slice(0, 24), w: maxX - minX + 1, h: maxY - minY + 1, entities: ents, createdAt: Date.now() };
      events.push({ type: 'blueprint-saved', id: bid, to: playerId });
      break;
    }
    case 'delete-blueprint': delete state.blueprints[a.id]; break;
    case 'import-blueprint': {
      const raw = a.blueprint;
      if (!raw || typeof raw !== 'object') return;
      const w = Math.floor(Number(raw.w)), h = Math.floor(Number(raw.h));
      const ents = Array.isArray(raw.entities) ? raw.entities : [];
      if (!(w >= 1 && h >= 1 && w <= 100 && h <= 100 && w * h <= 2500) || ents.length > 1600) {
        events.push({ type: 'toast', text: '蓝图格式无效或区域过大', to: playerId });
        return;
      }
      const clean = [];
      for (const be of ents.slice(0, 1600)) {
        if (!be || !BUILDINGS[be.type] || be.type === 'train') continue; // 允许铁轨/车站/信号灯导入
        const dx = Math.floor(Number(be.dx)), dy = Math.floor(Number(be.dy));
        if (!(dx >= 0 && dy >= 0 && dx < w && dy < h)) continue;
        const copy = { type: be.type, dx, dy, dir: ((Math.round(Number(be.dir) || 0) % 4) + 4) % 4 };
        if (BUILDINGS[be.type].belt) copy.beltTurn = normalizeBeltTurn(be.beltTurn);
        if (BUILDINGS[be.type].splitter && Number.isInteger(Number(be.splitterOutputs)) && Number(be.splitterOutputs) >= 1 && Number(be.splitterOutputs) <= 7) copy.splitterOutputs = Number(be.splitterOutputs);
        if (BUILDINGS[be.type].machine && be.recipe && RECIPES[be.recipe]) copy.recipe = be.recipe;
        if (BUILDINGS[be.type].railStop) {
          copy.stationName = String(be.stationName || '').slice(0, 24);
          copy.fluidMode = ['off', 'load', 'unload'].includes(be.fluidMode) ? be.fluidMode : 'off';
        }
        if (BUILDINGS[be.type].circuitOut) {
          for (const k of ['signal', 'aSignal', 'outSignal', 'op', 'cmp']) if (typeof be[k] === 'string') copy[k] = be[k].slice(0, 24);
          for (const k of ['value', 'bConst', 'outValue']) if (Number.isFinite(Number(be[k]))) copy[k] = Number(be[k]);
        }
        if (BUILDINGS[be.type].inserter) {
          if (typeof be.condSignal === 'string') copy.condSignal = be.condSignal.slice(0, 24);
          if (typeof be.condOp === 'string') copy.condOp = be.condOp.slice(0, 4);
          if (Number.isFinite(Number(be.condValue))) copy.condValue = Number(be.condValue);
        }
        if (BUILDINGS[be.type].logistic === 'requester' && be.requests && typeof be.requests === 'object') {
          copy.requests = {};
          for (const [ik, iv] of Object.entries(be.requests).slice(0, 60)) {
            if (ITEMS[ik] && Number.isFinite(Number(iv))) copy.requests[ik] = Math.max(0, Math.floor(Number(iv)));
          }
        }
        if (['auto-switch', 'stock', 'indicator'].includes(be.circuitPreset)) copy.circuitPreset = be.circuitPreset;
        if (typeof be.presetItem === 'string' && ITEMS[be.presetItem]) copy.presetItem = be.presetItem;
        if (be.presetMode === 'above' || be.presetMode === 'below') copy.presetMode = be.presetMode;
        if (Number.isFinite(Number(be.presetValue))) copy.presetValue = Number(be.presetValue);
        if (Number.isFinite(Number(be.presetPeriod))) copy.presetPeriod = Number(be.presetPeriod);
        clean.push(copy);
      }
      if (!clean.length) {
        events.push({ type: 'toast', text: '蓝图里没有可导入的建筑', to: playerId });
        return;
      }
      let finalW = w, finalH = h;
      for (const be of clean) {
        const f = footprintOf(be);
        finalW = Math.max(finalW, be.dx + f.w);
        finalH = Math.max(finalH, be.dy + f.h);
      }
      if (finalW > 100 || finalH > 100 || finalW * finalH > 2500) {
        events.push({ type: 'toast', text: '蓝图格式无效或区域过大', to: playerId });
        return;
      }
      state.blueprints = state.blueprints || {};
      if (Object.keys(state.blueprints).length >= 120) {
        events.push({ type: 'toast', text: '蓝图库已满（最多 120 个），请先删除一些蓝图', to: playerId });
        return;
      }
      const nid = 'bp' + (state.nextId++);
      state.blueprints[nid] = {
        id: nid,
        name: String(raw.name || '导入的蓝图').trim().slice(0, 24) || '导入的蓝图',
        w: finalW, h: finalH, entities: clean, createdAt: Date.now()
      };
      events.push({ type: 'blueprint-imported', id: nid, to: playerId });
      break;
    }
    case 'place-blueprint': {
      const bp = state.blueprints[a.id];
      if (!bp) return;
      const flipH = !!a.flipH, flipV = !!a.flipV;
      const railTileSet = new Set();
      for (const be of bp.entities) {
        if (be.type !== 'rail') continue;
        const pl = blueprintPlacement(be, bp, flipH, flipV);
        const rx = a.x + pl.x, ry = a.y + pl.y;
        if (inMap(rx, ry)) railTileSet.add(ry * W + rx);
      }
      // 先放铁轨，再放依赖铁轨的车站/信号灯，避免同一次蓝图放置因顺序导致校验失败
      const ordered = bp.entities.slice().sort((e1, e2) => (e2.type === 'rail' ? 1 : 0) - (e1.type === 'rail' ? 1 : 0));
      const placedRailTiles = new Set();
      let placed = 0;
      for (const be of ordered) {
        const place = blueprintPlacement(be, bp, flipH, flipV);
        const x = a.x + place.x, y = a.y + place.y;
        if (!inMap(x, y)) continue;
        const dir = place.dir;
        let beltTurn = normalizeBeltTurn(be.beltTurn);
        if (flipH) beltTurn = flipBeltTurn(beltTurn, 'h');
        if (flipV) beltTurn = flipBeltTurn(beltTurn, 'v');
        let splitterOutputs;
        if (Number.isInteger(Number(be.splitterOutputs)) && Number(be.splitterOutputs) >= 1 && Number(be.splitterOutputs) <= 7) {
          splitterOutputs = Number(be.splitterOutputs);
          if (flipH) splitterOutputs = flipSplitterMask(splitterOutputs, 'h');
          if (flipV) splitterOutputs = flipSplitterMask(splitterOutputs, 'v');
        }
        // 幽灵蓝图可依赖蓝图内尚未落地的铁轨；直接落地时只把已经实际放下的铁轨当作有效邻轨
        const checkOpts = a.instant ? { railTileSet: placedRailTiles } : { ghostRailOk: true, railTileSet };
        if (!canPlaceType(state, be.type, x, y, dir, checkOpts).ok) continue;
        const opts = { ghost: !a.instant };
        if (BUILDINGS[be.type].belt) opts.beltTurn = beltTurn;
        if (BUILDINGS[be.type].splitter && splitterOutputs !== undefined) opts.splitterOutputs = splitterOutputs;
        if (be.recipe) opts.recipe = be.recipe;
        if (be.stationName) opts.stationName = be.stationName;
        if (BUILDINGS[be.type].railStop && ['off', 'load', 'unload'].includes(be.fluidMode)) opts.fluidMode = be.fluidMode;
        for (const k of ['signal', 'value', 'aSignal', 'op', 'bConst', 'outSignal', 'cmp', 'outValue', 'condSignal', 'condOp', 'condValue', 'requests', 'circuitPreset', 'presetItem', 'presetMode', 'presetValue', 'presetPeriod']) if (be[k] !== undefined) opts[k] = structuredCloneSafe(be[k]);
        if (a.instant && !state.creative) {
          if (invCount(p.inv, BUILDINGS[be.type].item) <= 0) continue;
          invRemove(p.inv, BUILDINGS[be.type].item, 1);
        }
        addEntity(state, be.type, x, y, dir, opts);
        if (be.type === 'rail') placedRailTiles.add(y * W + x);
        placed++;
      }
      if (placed) events.push({ type: 'sfx', name: 'place' });
      break;
    }
    case 'apply-circuit-preset': {
      const e = entityAt(state, a.x, a.y);
      if (!e || e.ghost) return;
      const def = BUILDINGS[e.type];
      const preset = a.preset || 'none';
      const supported = !!(def.inserter || def.machine || def.miner || def.pumpjack || def.boiler || def.turret || def.powerSwitch || def.gate || def.lamp);
      if (preset === 'none') {
        delete e.circuitPreset; delete e.presetItem; delete e.presetMode; delete e.presetValue; delete e.presetPeriod; delete e.stockCount; delete e.controlling;
        events.push({ type: 'toast', text: '已关闭快捷电路模块', to: playerId });
        events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
        return;
      }
      if (!supported) { events.push({ type: 'toast', text: '这个建筑不支持快捷电路模块（支持机械臂、机器、采矿机、抽油机、锅炉、炮塔、电源开关、大门和信号灯）', to: playerId }); return; }
      if (preset === 'indicator' && !def.lamp) { events.push({ type: 'toast', text: '灯光指示模块只能应用在信号灯上', to: playerId }); return; }
      if (!['auto-switch', 'stock', 'indicator'].includes(preset)) return;
      e.circuitPreset = preset;
      if (preset === 'auto-switch') {
        e.presetPeriod = clamp(Number(a.value) || 2, 0.5, 60);
        delete e.presetItem; delete e.presetMode; delete e.presetValue;
        events.push({ type: 'toast', text: `已启用「自动开关」：每 ${e.presetPeriod} 秒自动循环启停一次`, to: playerId });
      } else {
        e.presetItem = (a.item && ITEMS[a.item]) ? a.item : ((e.presetItem && ITEMS[e.presetItem]) ? e.presetItem : 'iron-plate');
        e.presetMode = a.mode === 'above' ? 'above' : 'below';
        const defVal = preset === 'indicator' ? 10 : 50;
        e.presetValue = clamp(Number(a.value) || defVal, 0, 99999);
        e.stockCount = countStockNear(state, e, e.presetItem);
        const on = e.presetMode === 'above' ? e.stockCount >= e.presetValue : e.stockCount < e.presetValue;
        if (preset === 'indicator') e.lit = on;
        events.push({ type: 'toast', text: `已启用「${preset === 'indicator' ? '灯光指示' : '库存阈值控制'}」：附近${ITEMS[e.presetItem]?.name || e.presetItem} ${e.stockCount} ${e.presetMode === 'above' ? '≥' : '<'} ${e.presetValue} 时${preset === 'indicator' ? '点亮' : '开启'}`, to: playerId });
      }
      events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
      break;
    }
    case 'auto-build-blueprint': {
      const bp = state.blueprints?.[a.id];
      if (!bp || !Array.isArray(bp.entities) || !bp.entities.length) { events.push({ type: 'toast', text: '蓝图不存在或为空', to: playerId }); return; }
      const rps = Object.values(state.entities).filter(e => e && !e.ghost && e.type === 'roboport' && (e.sat ?? 0) > 0.05);
      if (!rps.length) { events.push({ type: 'toast', text: '自动施工需要至少一座通电的机器人指令中心（并装入建设机器人）', to: playerId }); return; }
      const anchor = p ? { x: Math.floor(p.x), y: Math.floor(p.y) } : { x: Math.floor(rps[0].x), y: Math.floor(rps[0].y) };
      const bpSize = blueprintSize(bp);
      const railSetAt = (x0, y0) => {
        const set = new Set();
        for (const be of bp.entities) {
          if (be.type !== 'rail') continue;
          const place = blueprintPlacement(be, bp, false, false);
          const rx = x0 + place.x, ry = y0 + place.y;
          if (inMap(rx, ry)) set.add(ry * W + rx);
        }
        return set;
      };
      const canAt = (x0, y0) => {
        if (x0 < 1 || y0 < 1 || x0 + bpSize.w >= W - 1 || y0 + bpSize.h >= H - 1) return false;
        const railTileSet = railSetAt(x0, y0);
        for (const be of bp.entities) {
          if (be.type === 'train') return false;
          const place = blueprintPlacement(be, bp, false, false);
          if (!canPlaceType(state, be.type, x0 + place.x, y0 + place.y, place.dir, { ghostRailOk: true, railTileSet }).ok) return false;
        }
        return true;
      };
      const cx = anchor.x - Math.floor(bpSize.w / 2), cy = anchor.y - Math.floor(bpSize.h / 2);
      let start = null;
      for (let rad = 0; rad <= 30 && !start; rad++) {
        for (let dy = -rad; dy <= rad && !start; dy++) for (let dx = -rad; dx <= rad && !start; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
          if (canAt(cx + dx, cy + dy)) { start = { x: cx + dx, y: cy + dy }; break; }
        }
      }
      if (!start) { events.push({ type: 'toast', text: '基地附近 30 格内找不到能放下整张蓝图的空地，请清理障碍或靠近空地再试', to: playerId }); return; }
      let placed = 0;
      const startRailSet = railSetAt(start.x, start.y);
      const ordered = bp.entities.slice().sort((e1, e2) => (e2.type === 'rail' ? 1 : 0) - (e1.type === 'rail' ? 1 : 0));
      for (const be of ordered) {
        const place = blueprintPlacement(be, bp, false, false);
        const x = start.x + place.x, y = start.y + place.y;
        if (!inMap(x, y) || !canPlaceType(state, be.type, x, y, place.dir, { ghostRailOk: true, railTileSet: startRailSet }).ok) continue;
        const opts = { ghost: true };
        if (BUILDINGS[be.type].belt) opts.beltTurn = normalizeBeltTurn(be.beltTurn);
        if (BUILDINGS[be.type].splitter && Number.isInteger(Number(be.splitterOutputs)) && Number(be.splitterOutputs) >= 1 && Number(be.splitterOutputs) <= 7) opts.splitterOutputs = Number(be.splitterOutputs);
        if (BUILDINGS[be.type].railStop && ['off', 'load', 'unload'].includes(be.fluidMode)) opts.fluidMode = be.fluidMode;
        for (const k of ['recipe', 'stationName', 'signal', 'value', 'aSignal', 'op', 'bConst', 'outSignal', 'cmp', 'outValue', 'condSignal', 'condOp', 'condValue', 'requests', 'circuitPreset', 'presetItem', 'presetMode', 'presetValue', 'presetPeriod']) if (be[k] !== undefined) opts[k] = structuredCloneSafe(be[k]);
        addEntity(state, be.type, x, y, place.dir, opts);
        placed++;
      }
      const need = {};
      for (const be of bp.entities) { const it = BUILDINGS[be.type]?.item; if (it) need[it] = (need[it] || 0) + 1; }
      const supplyChests = Object.values(state.entities).filter(c => c && !c.ghost && ['provider-chest', 'active-provider-chest', 'storage-chest', 'buffer-chest'].includes(c.type));
      const missing = [];
      for (const [it, n] of Object.entries(need)) {
        const have = supplyChests.reduce((s, c) => s + (c.inv?.[it] || 0), 0);
        if (have < n) missing.push({ item: it, name: ITEMS[it]?.name || it, need: n, have });
      }
      const robots = rps.reduce((s, rp) => s + ((rp.robotCounts?.construction) || 0), 0);
      const missText = missing.length ? `缺料：${missing.slice(0, 4).map(m => `${m.name} ${m.have}/${m.need}`).join('、')}${missing.length > 4 ? ` 等 ${missing.length} 项` : ''}` : '材料齐备，建设机器人会自动取料施工';
      events.push({ type: 'blueprint-auto-started', id: bp.id, name: bp.name, x: start.x, y: start.y, placed, missing, robots, to: playerId });
      events.push({ type: 'toast', text: `蓝图机器人已在（${start.x}, ${start.y}）开工：${placed} 个建筑幽灵；${missText}${robots ? `（可用建设机器人 ${robots} 台）` : '（尚未装入建设机器人）'}`, to: playerId });
      events.push({ type: 'sfx', name: 'place' });
      break;
    }
    case 'station-fluid': {
      const e = a.id ? state.entities[a.id] : entityAt(state, a.x, a.y);
      if (!e || e.ghost || !BUILDINGS[e.type]?.railStop) return;
      const mode = ['off', 'load', 'unload'].includes(a.mode) ? a.mode : 'off';
      e.fluidMode = mode;
      events.push({ type: 'toast', text: mode === 'load' ? '车站已设为「装液」：液罐车厢停稳后从紧邻的管道/储液罐自动装液' : mode === 'unload' ? '车站已设为「卸液」：液罐车厢停稳后向紧邻的管道/储液罐自动卸液' : '车站液体装卸已关闭', to: playerId });
      events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
      break;
    }
    case 'train-schedule': {
      const e = a.id ? state.entities[a.id] : entityAt(state, a.x, a.y);
      if (!e || e.ghost || e.type !== 'train' || e.staticWagon) return;
      if (a.op === 'reset') {
        delete e.schedule;
        events.push({ type: 'toast', text: '列车时刻表已恢复为自动：按全部车站的建造顺序循环停靠', to: playerId });
      } else {
        const ids = trainStationsFor(state, e).map(s => s.id);
        if (a.op === 'add') {
          const st = state.entities[a.stationId];
          if (!st || st.ghost || !BUILDINGS[st.type]?.railStop) return;
          if (!ids.includes(st.id)) ids.push(st.id);
          e.schedule = ids;
          events.push({ type: 'toast', text: `已把「${st.stationName || '车站'}」加入列车时刻表`, to: playerId });
        } else if (a.op === 'remove') {
          e.schedule = ids.filter(id => id !== a.stationId);
          events.push({ type: 'toast', text: '已从列车时刻表移除该车站', to: playerId });
        } else if (a.op === 'move') {
          const idx = ids.indexOf(a.stationId);
          const to = idx + Math.round(Number(a.delta) || 0);
          if (idx >= 0 && to >= 0 && to < ids.length && to !== idx) {
            [ids[idx], ids[to]] = [ids[to], ids[idx]];
            e.schedule = ids;
          }
        }
      }
      events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
      break;
    }
    case 'train-dispatch': {
      const e = a.id ? state.entities[a.id] : entityAt(state, a.x, a.y);
      if (!e || e.ghost || e.type !== 'train') return;
      if (a.mode === 'hold' || a.mode === 'auto') {
        e.dispatchMode = a.mode;
        events.push({ type: 'toast', text: a.mode === 'hold' ? '列车已切换为「站内等待」，装卸完成后不会自动发车' : '列车已切换为「自动调度」，装卸 6 秒后自动发车', to: playerId });
      }
      if (a.minLoad !== undefined) {
        e.minLoad = clamp(Math.round(Number(a.minLoad) || 0), 0, 5000);
        if (e.minLoad > 0) e.dispatchMode = 'auto';
        events.push({ type: 'toast', text: e.minLoad > 0 ? `已设置满载发车阈值：货厢总载货 ≥ ${e.minLoad} 才自动发车` : '已取消满载发车阈值', to: playerId });
      }
      if (a.depart) {
        if (e.staticWagon) return;
        if ((e.fuel || 0) <= 0) {
          events.push({ type: 'toast', text: '列车缺少燃料，无法发车', to: playerId });
        } else if (e.state === 'loading' || (e.state === 'idle' && trainStationsFor(state, e).length)) {
          if (departTrain(state, e)) events.push({ type: 'toast', text: '列车已手动发车', to: playerId });
          else events.push({ type: 'toast', text: '没有可到达的其他车站', to: playerId });
        } else events.push({ type: 'toast', text: '列车当前无法发车（需要在车站且有燃料）', to: playerId });
      }
      events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
      break;
    }
    case 'build-ghost': {
      const e = entityAt(state, a.x, a.y);
      if (!e || !e.ghost) return;
      const def = BUILDINGS[e.type];
      if (!state.creative) {
        if (invCount(p.inv, def.item) <= 0) { events.push({ type: 'toast', text: '背包里没有该建筑', to: playerId }); return; }
        invRemove(p.inv, def.item, 1);
      }
      e.ghost = false;
      state._entityRev = (Number(state._entityRev) || 0) + 1;
      state._taskCounts = null;
      initEntityState(state, e, e);
      if (BUILDINGS[e.type]?.underground) pairUnderground(state, e);
      state.stats.buildingsBuilt++;
      events.push({ type: 'sfx', name: 'place', x: e.x, y: e.y });
      break;
    }
    case 'install-module': {
      const e = entityAt(state, a.x, a.y);
      if (!e || e.ghost) return;
      const def = BUILDINGS[e.type];
      if (!def?.moduleSlots) { events.push({ type: 'toast', text: '这个建筑没有模块插槽', to: playerId }); return; }
      const mid = a.item || a.module;
      if (!MODULES[mid] || !ITEMS[mid]) return;
      if (def.beacon && MODULES[mid].productivity > 0) { events.push({ type: 'toast', text: '信标不能安装产能模块', to: playerId }); return; }
      if (invCount(p.inv, mid) <= 0) return;
      if (!Array.isArray(e.modules)) e.modules = [];
      if (e.modules.length >= def.moduleSlots) { events.push({ type: 'toast', text: '模块插槽已满', to: playerId }); return; }
      invRemove(p.inv, mid, 1);
      e.modules.push(mid);
      events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
      break;
    }
    case 'remove-module': {
      const e = entityAt(state, a.x, a.y);
      if (!e || e.ghost || !Array.isArray(e.modules)) return;
      const idx = Number(a.index);
      if (!Number.isInteger(idx) || idx < 0 || idx >= e.modules.length) return;
      const item = e.modules.splice(idx, 1)[0];
      invAdd(p.inv, item, 1);
      events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
      break;
    }
    case 'deposit': {
      const e = a.id ? state.entities[a.id] : entityAt(state, a.x, a.y);
      if (!e || e.ghost) return;
      if (BUILDINGS[e.type]?.tombstone) { events.push({ type: 'toast', text: '墓碑不能存入物品', to: playerId }); return; }
      const item = a.item;
      if (isMagazineItem(item)) {
        // 弹匣在玩家身上单独按发数保存，存入时逐匣转移（优先给出剩余子弹少的弹匣）
        const have = countPlayerMagazines(p, item);
        const want = clamp(Math.round(Number(a.count) || have), 1, 5000);
        let put = 0;
        for (let i = 0; i < Math.min(have, want); i++) {
          if (!depositItem(state, e, item, 1)) break;
          consumePlayerMagazines(p, item, 1);
          put++;
        }
        if (put > 0) events.push({ type: 'sfx', name: 'place', x: e.x, y: e.y });
        break;
      }
      const have = invCount(p.inv, item);
      const want = clamp(Math.round(Number(a.count) || have), 1, 5000);
      const put = depositItem(state, e, item, Math.min(have, want));
      if (put > 0) { invRemove(p.inv, item, put); events.push({ type: 'sfx', name: 'place', x: e.x, y: e.y }); }
      break;
    }
    case 'withdraw-all': {
      if (p.dead) return;
      const e = a.id ? state.entities[a.id] : entityAt(state, a.x, a.y);
      if (!e || e.ghost) return;
      const def = BUILDINGS[e.type];
      if (!def || !def.tombstone) return;
      if (dist(p.x, p.y, e.x + 0.5, e.y + 0.5) > INTERACT_RANGE) {
        events.push({ type: 'toast', text: '距离墓碑太远，无法取出物品', to: playerId });
        return;
      }
      let total = 0, kinds = 0;
      for (const [item, v] of Object.entries(e.inv || {})) {
        const n = Math.floor(Number(v) || 0);
        if (n <= 0) continue;
        givePlayerItem(p, item, n);
        total += n; kinds++;
      }
      e.inv = {};
      if (total > 0) {
        removeEntityById(state, e.id);
        events.push({ type: 'toast', text: `已一键取回墓碑内全部 ${total} 件物品（${kinds} 种），墓碑消失`, to: playerId });
        events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
      } else {
        removeEntityById(state, e.id);
        events.push({ type: 'toast', text: '墓碑已经空了', to: playerId });
      }
      break;
    }
    case 'withdraw': {
      const e = a.id ? state.entities[a.id] : entityAt(state, a.x, a.y);
      if (!e || e.ghost) return;
      const def = BUILDINGS[e.type];
      const item = a.item;
      const want = clamp(Math.round(Number(a.count) || 1), 1, 5000);
      let got = 0;
      if (def.chest || def.machine || def.reactor || def.rocketSilo || def.vehicle || def.tombstone || def.belt || def.underground || def.splitter) got = takeFromContainer(e, item, want);
      if (got <= 0 && (def.reactor || def.rocketSilo || def.lab || def.turret) && e.inv?.[item] > 0) got = invRemove(e.inv, item, want);
      if (got > 0) {
        givePlayerItem(p, item, got);
        events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
        if (def.tombstone && invTotal(e.inv || {}) <= 0) {
          removeEntityById(state, e.id);
          events.push({ type: 'toast', text: '墓碑里的物品已全部取回，墓碑消失', to: playerId });
        }
      }
      break;
    }
    case 'load-robot': {
      const e = a.id ? state.entities[a.id] : entityAt(state, a.x, a.y);
      if (!e || e.ghost || !BUILDINGS[e.type]?.roboport) return;
      const item = a.item;
      if (item !== 'logistic-robot' && item !== 'construction-robot') return;
      ensureRoboportState(e);
      const kind = item === 'logistic-robot' ? 'logistic' : 'construction';
      if (e.robotCounts[kind] >= 50) { events.push({ type: 'toast', text: '机器人中心已经装满这种机器人了', to: playerId }); return; }
      const want = a.count != null ? clamp(Math.round(Number(a.count) || 1), 1, 5000) : 5000;
      const n = Math.min(invCount(p.inv, item), 50 - e.robotCounts[kind], want);
      if (n <= 0) return;
      invRemove(p.inv, item, n);
      e.robotCounts[kind] += n;
      e.robotExtras = e.robotExtras || {};
      e.robotExtras[item] = (e.robotExtras[item] || 0) + n;
      events.push({ type: 'sfx', name: 'click', x: e.x, y: e.y });
      break;
    }
    case 'equip-weapon': {
      const item = a.item;
      if (!item || !ITEMS[item]?.gun) return;
      if (invCount(p.inv, item) <= 0) return;
      p.equippedWeapon = item;
      p.reloadLeft = 0; p.reloadTotal = 0; p.reloadMagId = null;
      const fits = m => m.ammo > 0 && magazineFitsWeapon(item, m.type);
      if (!p.magazines.some(m => m.id === p.activeMagId && fits(m))) {
        const mag = p.magazines.find(fits);
        if (mag) beginReloadForMag(p, mag);
        else { p.activeMagId = null; p.reloadLeft = 0; p.reloadTotal = 0; p.reloadMagId = null; }
      }
      events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'equip-armor': {
      const item = a.item;
      const returnGrid = () => {
        const g = p.equipGrid;
        if (g?.items?.length) for (const it of g.items) invAdd(p.inv, it.item, 1);
        p.equipGrid = null;
      };
      if (!item) {
        if (p.armor) { returnGrid(); invAdd(p.inv, p.armor, 1); p.armor = null; }
        break;
      }
      if (!ITEMS[item]?.armor) return;
      if (invCount(p.inv, item) <= 0) return;
      if (p.armor) { returnGrid(); invAdd(p.inv, p.armor, 1); }
      invRemove(p.inv, item, 1);
      p.armor = item;
      ensureEquipGrid(p, ARMOR_GRID[item] || null);
      events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'equip-equipment':
    case 'unequip-equipment': {
      // 护甲/载具装备网格：自动放入第一个合法的连续空格，卸下时退回背包
      let holder = p, dims = ARMOR_GRID[p.armor] || null, cat = 'armor';
      if (a.id) {
        const veh = state.entities[a.id];
        const vdef = veh && !veh.ghost ? BUILDINGS[veh.type] : null;
        if (!vdef?.vehicle) return;
        if (p.vehicleId !== veh.id && dist(p.x, p.y, veh.x + 0.5, veh.y + 0.5) > 4.5) return;
        holder = veh; dims = VEHICLE_GRID[vdef.vehicle.kind] || null; cat = vdef.vehicle.kind;
      }
      if (!dims) {
        events.push({ type: 'toast', text: a.id ? '这辆载具没有装备网格' : '当前护甲没有装备网格，需要模块化护甲或动力装甲', to: playerId });
        return;
      }
      const grid = ensureEquipGrid(holder, dims);
      if (a.type === 'equip-equipment') {
        const item = a.item;
        const edef = EQUIPMENT[item];
        if (!edef || !edef.cats.includes(cat)) { events.push({ type: 'toast', text: '这种装备不能装入当前网格', to: playerId }); return; }
        if (invCount(p.inv, item) <= 0) return;
        if (edef.unique && grid.items.some(it => it.item === item)) { events.push({ type: 'toast', text: '这种装备只能安装一件', to: playerId }); return; }
        if (!equipAdd(grid, item)) { events.push({ type: 'toast', text: edef.unique ? '这种装备只能安装一件' : '装备网格空间不足', to: playerId }); return; }
        invRemove(p.inv, item, 1);
        events.push({ type: 'sfx', name: 'click' });
      } else {
        const rem = equipRemove(grid, Number(a.uid));
        if (!rem) return;
        invAdd(p.inv, rem.item, 1);
        events.push({ type: 'sfx', name: 'click' });
      }
      break;
    }
    case 'use-item': {
      const item = a.item;
      if (invCount(p.inv, item) <= 0) return;
      if (item === 'raw-fish') {
        if (state.time < (p.fishCdTill || 0)) return;
        p.fishCdTill = state.time + 1;
        invRemove(p.inv, item, 1);
        p.hp = Math.min(p.maxHp, p.hp + 80); // 官方 2.0.77：每条生鱼恢复 80 点生命
        events.push({ type: 'toast', text: '吃下生鱼，恢复 80 点生命', to: playerId });
      } else if (item === 'repair-pack') {
        const e = entityAt(state, a.x, a.y);
        if (!e || e.ghost || e.hp >= (e.maxHp || 200)) return;
        invRemove(p.inv, item, 1);
        e.hp = Math.min(e.maxHp || 200, e.hp + 50);
        events.push({ type: 'toast', text: `修复完成：${BUILDINGS[e.type]?.name || '建筑'} 耐久 +50`, to: playerId });
      } else if (a.tx !== undefined && a.ty !== undefined) {
        applyAction(state, playerId, { type: 'throw-item', item, tx: a.tx, ty: a.ty }, events);
      }
      break;
    }
    case 'throw-item': {
      const item = a.item;
      if (invCount(p.inv, item) <= 0) return;
      const tx = Number(a.tx), ty = Number(a.ty);
      if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
      const d = dist(p.x, p.y, tx, ty);
      if (d > 18) return;
      if (item === 'cliff-explosives') {
        if (!getTechMods(state).flags['cliff-deconstruction-enabled']) {
          events.push({ type: 'toast', text: '需要先完成「悬崖炸药」研究才能使用悬崖炸药', to: playerId });
          return;
        }
        invRemove(p.inv, item, 1);
        let broken = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const x = Math.floor(tx) + dx, y = Math.floor(ty) + dy;
          if (!inMap(x, y) || dist(tx, ty, x + 0.5, y + 0.5) > 2.6) continue;
          if (terrainAt(state, x, y) === 4) { state.map.terrain[IDX(x, y)] = 0; broken++; state._tileMap = null; }
        }
        events.push({ type: 'explosion', x: tx, y: ty, color: '#ffb04a', ttl: 0.5 });
        events.push({ type: 'sfx', name: 'explosion' });
        events.push({ type: 'toast', text: broken ? `炸掉了 ${broken} 格山崖` : '范围内没有山崖', to: playerId });
        return;
      }
      if (['defender-capsule', 'destroyer-capsule', 'distractor-capsule'].includes(item)) {
        const tm = getTechMods(state);
        const cap = Math.max(0, tm.followers || 0);
        const cur = (state.followers || []).filter(f => f.ownerId === playerId).length;
        const want = item === 'destroyer-capsule' ? 3 : 2;
        const n = Math.min(want, Math.max(0, cap - cur));
        if (n <= 0) {
          events.push({ type: 'toast', text: cap <= 0 ? '尚未研究「追随机器人数量」科技，无法放出无人机' : `追随机器人已达上限（${cur}/${cap}）`, to: playerId });
          return;
        }
        invRemove(p.inv, item, 1);
        const strong = item === 'destroyer-capsule';
        const kind = item === 'distractor-capsule' ? 'distractor' : (strong ? 'destroyer' : 'defender');
        for (let i = 0; i < n; i++) {
          state.followers.push({
            id: state.nextId++, kind, ownerId: playerId, ttl: strong ? 90 : 45,
            x: p.x + (Math.random() - 0.5) * 1.2, y: p.y + (Math.random() - 0.5) * 1.2, cd: 0
          });
        }
        events.push({ type: 'sfx', name: 'place', x: p.x, y: p.y });
        return;
      }
      if (item === 'artillery-targeting-remote') {
        // 官方遥控器不消耗；放置一个火炮目标标记，射程内火炮炮塔会向标记开火
        state.artilleryTargets = [{ id: state.nextId++, x: tx, y: ty, by: playerId }];
        events.push({ type: 'ring', x: tx, y: ty, ttl: 0.6, color: '#ff6b6b' });
        events.push({ type: 'sfx', name: 'beep' });
        events.push({ type: 'toast', text: '已设置火炮瞄准点，射程内的火炮炮塔会自动开火', to: playerId });
        return;
      }
      if (item === 'discharge-defense-remote') {
        // 官方：需要先装备放电防御装备；每次消耗装备 2MJ 能量并冷却 2.5 秒，范围 8 格
        const grid = p.equipGrid;
        const hasDischarge = grid?.items?.some(it => it.item === 'discharge-defense-equipment');
        if (!hasDischarge) { events.push({ type: 'toast', text: '需要先在护甲中装备「放电防御装备」', to: playerId }); return; }
        if (state.time < (p.dischargeCdTill || 0)) { events.push({ type: 'toast', text: '放电防御正在冷却', to: playerId }); return; }
        if ((grid.energy || 0) < 2e6) { events.push({ type: 'toast', text: '放电防御装备能量不足（需要 2 MJ）', to: playerId }); return; }
        grid.energy -= 2e6;
        p.dischargeCdTill = state.time + 2.5;
        const radius = 8, dmg = 200;
        for (const en of allCombatTargets(state)) if (dist(en.x, en.y, tx, ty) <= radius) hurtEnemy(state, en, dmg, playerId, events, 'explosion');
        for (const nest of [...state.nests]) if (dist(nest.x + 0.5, nest.y + 0.5, tx, ty) <= radius) nest.hp -= dmg;
        events.push({ type: 'explosion', x: tx, y: ty, color: '#8fd0ff', ttl: 0.55 });
        events.push({ type: 'ring', x: tx, y: ty, ttl: 0.4, color: '#8fd0ff' });
        events.push({ type: 'sfx', name: 'explosion' });
        return;
      }
      if (item === 'spidertron-remote') {
        // 遥控器不消耗：命令最近的蜘蛛机甲移动到目标位置
        let best = null, bd = 1e9;
        for (const id in state.entities) {
          const e = state.entities[id];
          if (!e || e.ghost || e.type !== 'spidertron') continue;
          const d = dist(p.x, p.y, e.x + 0.5, e.y + 0.5);
          if (d < bd) { bd = d; best = e; }
        }
        if (!best) { events.push({ type: 'toast', text: '附近没有蜘蛛机甲', to: playerId }); return; }
        best.remoteTarget = { x: tx, y: ty };
        events.push({ type: 'ring', x: tx, y: ty, ttl: 0.4, color: '#7ed36b' });
        events.push({ type: 'sfx', name: 'click' });
        return;
      }
      const specs = {
        'grenade': { radius: 3.2, dmg: 80, color: '#ffb04a' },
        'cluster-grenade': { radius: 4.6, dmg: 130, color: '#ff7a45' },
        'poison-capsule': { radius: 5.5, dmg: 35, color: '#8fe06a' },
        'slowdown-capsule': { radius: 5.5, dmg: 15, color: '#7fd0ff' },
        'discharge-defense-remote': { radius: 6.5, dmg: 200, color: '#8fd0ff', reusable: true }
      };
      if (!(item in specs) || !specs[item]) return;
      const sp = specs[item];
      if (!sp.reusable) invRemove(p.inv, item, 1);
      for (const en of allCombatTargets(state)) if (dist(en.x, en.y, tx, ty) <= sp.radius) hurtEnemy(state, en, sp.dmg, playerId, events, 'explosion');
      for (const nest of [...state.nests]) if (dist(nest.x + 0.5, nest.y + 0.5, tx, ty) <= sp.radius) nest.hp -= sp.dmg;
      events.push({ type: 'explosion', x: tx, y: ty, color: sp.color, ttl: 0.55 });
      events.push({ type: 'sfx', name: 'explosion' });
      break;
    }
    case 'enter-vehicle': {
      const e = a.id ? state.entities[a.id] : entityAt(state, a.x, a.y);
      if (!e || e.ghost || !BUILDINGS[e.type]?.vehicle || e.driverId) return;
      if (dist(p.x, p.y, e.x + 0.5, e.y + 0.5) > 2.6) return;
      p.vehicleId = e.id; e.driverId = playerId; p.x = e.x + 0.5; p.y = e.y + 0.5;
      events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'exit-vehicle': {
      const e = state.entities[p.vehicleId];
      if (p.vehicleId && e?.driverId === playerId) e.driverId = null;
      p.vehicleId = null;
      // 找旁边一格不在水面/悬崖的位置下车
      for (const d of DIRS) {
        const nx = Math.floor(e?.x ?? p.x) + d.dx + 0.5, ny = Math.floor(e?.y ?? p.y) + d.dy + 0.5;
        if (!inMap(Math.floor(nx), Math.floor(ny))) continue;
        if (isBlockedTerrain(terrainAt(state, Math.floor(nx), Math.floor(ny)))) continue;
        p.x = nx; p.y = ny; break;
      }
      events.push({ type: 'sfx', name: 'click' });
      break;
    }
    case 'chat': {
      const text = String(a.text || '').trim().slice(0, 120);
      if (!text) return;
      state.chat.push({ name: p.name, color: p.color, text, time: state.time });
      if (state.chat.length > 40) state.chat.shift();
      events.push({ type: 'chat', name: p.name, color: p.color, text });
      break;
    }
    default: break;
  }
}
// 房主权威移动：人在载具里时移动载具并同步玩家坐标
export function movePlayerOrVehicle(state, pid, x, y, dir, face, seq) {
  const p = state?.players?.[pid];
  if (!p || p.dead) return false;
  const nx = Number(x), ny = Number(y);
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return false;
  const setFacing = () => {
    if (Number.isFinite(dir)) p.dir = ((Math.round(dir) % 4) + 4) % 4;
    const f = Number(face);
    if (Number.isFinite(f)) p.face = Math.atan2(Math.sin(f), Math.cos(f)); // 八方向朝向角（弧度），用于斜向行走时人物与枪口指向
    else if (Number.isFinite(dir)) p.face = p.dir * Math.PI / 2;
  };
  if (Number.isFinite(seq)) p.moveSeq = seq;
  const stepTo = (tx, ty, maxStep) => {
    let mx = tx, my = ty;
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d > maxStep) { const k = maxStep / d; mx = p.x + dx * k; my = p.y + dy * k; }
    return { mx, my };
  };
  // 沿移动线段按 0.2 格采样检查地形，防止大跨度补帧时越过薄墙/悬崖/水域
  const segmentClear = (fx, fy, tx, ty, allowWater) => {
    const dd = Math.hypot(tx - fx, ty - fy);
    const n = Math.max(1, Math.ceil(dd / 0.2));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const cx = Math.floor(fx + (tx - fx) * u), cy = Math.floor(fy + (ty - fy) * u);
      if (!inMap(cx, cy)) return false;
      if (!allowWater && isBlockedTerrain(terrainAt(state, cx, cy))) return false;
    }
    return true;
  };
  const pickMove = (tx, ty, maxStep, allowWater) => {
    const list = [];
    const needCatchup = Math.hypot(tx - p.x, ty - p.y) > maxStep + 1e-6;
    list.push(stepTo(tx, ty, maxStep));
    if (needCatchup) {
      // 仅在网络补帧追赶时才用单轴绕行，正常小步移动仍严格校验路径
      list.push(stepTo(tx, p.y, maxStep));
      list.push(stepTo(p.x, ty, maxStep));
    }
    for (const c of list) {
      if (Math.hypot(c.mx - p.x, c.my - p.y) < 1e-6) continue;
      if (!segmentClear(p.x, p.y, c.mx, c.my, allowWater)) continue;
      return c;
    }
    return null;
  };
  const veh = p.vehicleId ? state.entities?.[p.vehicleId] : null;
  const vdef = veh && veh.driverId === pid ? BUILDINGS[veh.type] : null;
  if (vdef?.vehicle) {
    // 网络抖动/低帧率导致移动包间隔变长时，允许每包最多 2 格追赶客户端位置（低帧率下 0.25s 最多移动 1.4 格）
    const chosen = pickMove(nx, ny, 2.0, vdef.vehicle.kind === 'spidertron');
    if (!chosen) return false;
    veh.x = Math.max(0, Math.min(W - 1, chosen.mx - 0.5));
    veh.y = Math.max(0, Math.min(H - 1, chosen.my - 0.5));
    if (Number.isFinite(dir)) veh.dir = ((Math.round(dir) % 4) + 4) % 4;
    p.x = chosen.mx; p.y = chosen.my; p.lastMoveAt = state.time;
    setFacing();
    // 蜘蛛机甲遥控器：到达目标点后清除指令
    if (veh.remoteTarget && dist(p.x, p.y, veh.remoteTarget.x, veh.remoteTarget.y) < 0.6) veh.remoteTarget = null;
    return true;
  }
  const chosen = pickMove(nx, ny, 2.0, false);
  if (!chosen) return false;
  p.x = chosen.mx; p.y = chosen.my; p.lastMoveAt = state.time;
  setFacing();
  return true;
}
function structuredCloneSafe(o) { return JSON.parse(JSON.stringify(o)); }

// ── 装备网格（护甲与载具通用）与车载武器 ──────────────────────
function updateEquipmentGrid(state, holder, dt, dayF, events, isPlayer) {
  const grid = holder.equipGrid;
  if (!grid) {
    if (isPlayer) { holder.speedBonus = 1; holder.nightVision = false; holder.beltImmunity = false; }
    return;
  }
  const stats = equipmentStats(grid, dayF);
  const capacity = Math.max(0, stats.capacity);
  let energy = Number.isFinite(grid.energy) ? Math.max(0, grid.energy) : 0;
  if (grid.shield > stats.maxShield) grid.shield = stats.maxShield;
  if (!Number.isFinite(grid.shield)) grid.shield = 0;
  let spend = Math.min(capacity, energy) + stats.power * dt;
  const dark = dayF < 0.5;
  const moving = isPlayer && (state.time - (holder.lastMoveAt ?? -99) < 0.3);
  const baseNeed = stats.baseUsage * dt;
  const nvNeed = stats.nightVision && dark ? 10000 * dt : 0;
  const exoNeed = moving ? stats.exoUsage * dt : 0;
  const payBase = Math.min(spend, baseNeed); spend -= payBase;
  const baseOk = payBase >= baseNeed - 1e-6;
  if (!baseOk) spend += payBase; // 电力不足时设备不启动，也不白白耗光电量
  const payNv = Math.min(spend, nvNeed); spend -= payNv;
  const nvOk = nvNeed <= 0 || payNv >= nvNeed - 1e-6;
  if (!nvOk) spend += payNv;
  const payExo = Math.min(spend, exoNeed); spend -= payExo;
  const exoOk = exoNeed <= 0 || payExo >= exoNeed - 1e-6;
  if (!exoOk) spend += payExo;
  // 能量护盾：每点护盾消耗能量（官方 20kJ/50 护盾、30kJ/150 护盾，统一按约 25kJ/点近似），受输入功率上限约束
  if (stats.maxShield > 0 && grid.shield < stats.maxShield - 1e-6) {
    const maxPointsByPower = stats.shieldChargePower * dt / 25000;
    const addPoints = Math.min(stats.maxShield - grid.shield, maxPointsByPower);
    const needPower = addPoints * 25000;
    const pay = Math.min(spend, needPower);
    spend -= pay;
    grid.shield = Math.min(stats.maxShield, grid.shield + pay / 25000);
  }
  // 护甲/载具上的个人激光防御装备：自动攻击 15 格内最近虫族，每发 50kJ
  const hx = isPlayer ? holder.x : holder.x + 0.5, hy = isPlayer ? holder.y : holder.y + 0.5;
  const tm = getTechMods(state);
  for (const it of stats.lasers) {
    it.cd = Math.max(0, (it.cd || 0) - dt);
    if (it.cd > 0) continue;
    const def = EQUIPMENT[it.item];
    let best = null, bd = def.range;
    for (const en of allCombatTargets(state)) {
      const d = dist(en.x, en.y, hx, hy);
      if (d <= bd) { bd = d; best = en; }
    }
    if (!best || spend < def.energyPerShot) continue;
    spend -= def.energyPerShot;
    it.cd = def.cooldown / (1 + (tm.gunSpeed.laser || 0));
    const dmg = def.damage * (1 + (tm.ammoDamage.laser || 0));
    events.push({ type: 'shot', x1: hx, y1: hy, x2: best.x, y2: best.y, color: '#66c8ff' });
    events.push({ type: 'sfx', name: 'laser' });
    hurtEnemy(state, best, dmg, isPlayer ? holder.id : null, events, 'laser');
  }
  grid.energy = capacity > 0 ? Math.min(capacity, Math.max(0, spend)) : 0;
  if (isPlayer) {
    holder.speedBonus = exoOk ? 1 + stats.movementBonus : 1;
    holder.nightVision = nvOk && stats.nightVision && dark;
    holder.beltImmunity = baseOk && stats.beltImmunity;
    holder.equipInfo = {
      energy: grid.energy, capacity, shield: grid.shield, maxShield: stats.maxShield,
      movementBonus: holder.speedBonus - 1, nightVision: holder.nightVision,
      robotLimit: stats.robotLimit, robotRadius: stats.robotRadius, power: stats.power
    };
  }
}
function updateVehicles(state, dt, events) {
  const dayF = daylightFactor(state);
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost || !BUILDINGS[e.type]?.vehicle) continue;
    // 蜘蛛机甲遥控器自动移动
    if (e.type === 'spidertron' && e.remoteTarget && !e.driverId) {
      const tx = e.remoteTarget.x, ty = e.remoteTarget.y;
      const dx = tx - (e.x + 0.5), dy = ty - (e.y + 0.5);
      const d = Math.hypot(dx, dy);
      if (d < 0.35) { e.remoteTarget = null; }
      else {
        const sp = Math.min(d, 1.3 * 2.2 * dt);
        const nx = e.x + 0.5 + dx / d * sp, ny = e.y + 0.5 + dy / d * sp;
        e.x = Math.max(0, Math.min(W - 1, nx - 0.5)); e.y = Math.max(0, Math.min(H - 1, ny - 0.5));
        e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
      }
    }
    if (e.equipGrid) updateEquipmentGrid(state, e, dt, dayF, events, false);
  }
}
function shootVehicle(state, player, veh, tx, ty, events) {
  ensurePlayerMagazines(player);
  const kind = BUILDINGS[veh.type]?.vehicle?.kind;
  const vx = veh.x + 0.5, vy = veh.y + 0.5;
  let profiles;
  if (kind === 'car') profiles = [{ cat: 'bullet', cd: 4 / 60, range: 20 }];
  else if (kind === 'tank') profiles = [
    { cat: 'cannon-shell', cd: 90 / 60, range: 30 },
    { cat: 'bullet', cd: 4 / 60, range: 20 },
    { cat: 'flamethrower', cd: 0.12, range: 9, minRange: 3 }
  ];
  else profiles = [{ cat: 'rocket', cd: 60 / 60, range: 36, shots: 4 }];
  let picked = null;
  const ammoTypesFor = prof => Object.keys(veh.inv || {}).filter(t => {
    const ad = ITEMS[t]; if (!ad || !(ad.mag > 0)) return false;
    if ((ad.ammoCat || 'bullet') !== prof.cat) return false;
    return (veh.inv[t] || 0) * ad.mag - (veh.ammoUsed?.[t] || 0) > 0;
  }).map(t => ({ type: t, rounds: (veh.inv[t] || 0) * ITEMS[t].mag - (veh.ammoUsed?.[t] || 0) }));
  for (const prof of profiles) {
    const types = ammoTypesFor(prof);
    if (types.length) { picked = { prof, types }; break; }
  }
  if (!picked) {
    events.push({ type: 'sfx', name: 'empty' });
    events.push({ type: 'toast', text: kind === 'spidertron' ? '蜘蛛机甲需要火箭弹（请存入载具物品栏）' : (kind === 'tank' ? '坦克需要加农炮弹、子弹或喷火器燃料（请存入载具物品栏）' : '汽车机枪需要子弹弹匣（请存入载具物品栏）'), to: player.id });
    player.cooldown = 0.3;
    return;
  }
  const { prof, types } = picked;
  if (!veh.ammoUsed) veh.ammoUsed = {};
  const tm = getTechMods(state);
  const totalAvailable = types.reduce((s, x) => s + x.rounds, 0);
  const shots = Math.min(prof.shots || 1, totalAvailable);
  let totalDirect = 0, totalSplash = 0, splashR = 0, flame = prof.cat === 'flamethrower';
  for (let i = 0; i < shots; i++) {
    let t = types.find(x => x.rounds > 0);
    if (!t) break;
    const type = t.type, cap = ITEMS[type].mag || 1;
    const ad = ITEMS[type];
    // 从载具物品栏逐发消耗：一盒满弹匣打完后才从物品栏扣除该弹匣
    let used = (veh.ammoUsed[type] || 0) + 1;
    t.rounds -= 1;
    if (used >= cap) { invRemove(veh.inv, type, 1); used = 0; }
    if (used > 0) veh.ammoUsed[type] = used; else delete veh.ammoUsed[type];
    const dmgMult = 1 + (tm.ammoDamage[prof.cat] || 0);
    totalDirect += (ad.damage || 0) * dmgMult;
    if (ad.splash) {
      splashR = Math.max(splashR, ad.splash);
      totalSplash += (ad.splashDamage ?? ad.damage ?? 0) * dmgMult;
    }
  }
  if (!Object.keys(veh.ammoUsed).length) delete veh.ammoUsed;
  // 保持载具驾驶员冷却，不误改玩家手持武器状态
  player.cooldown = prof.cd / (1 + (tm.gunSpeed[prof.cat] || 0));
  player.firing = Math.max(0.06, Math.min(0.18, player.cooldown));
  const dAim = dist(vx, vy, tx, ty);
  const angle = Math.atan2(ty - vy, tx - vx);
  const reach = Math.min(prof.range, Math.max(prof.minRange || 0, dAim));
  const ix = vx + Math.cos(angle) * reach, iy = vy + Math.sin(angle) * reach;
  const vehTargetType = flame ? 'fire' : (splashR > 0 || prof.cat === 'cannon-shell' || prof.cat === 'rocket' || prof.cat === 'artillery-shell') ? 'explosion' : 'physical';
  let best = null, bestD = flame ? 2.5 : 1.3;
  for (const en of allCombatTargets(state)) {
    const d = dist(en.x, en.y, tx, ty);
    if (d < bestD && dist(en.x, en.y, vx, vy) <= prof.range) { bestD = d; best = en; }
  }
  let bestNest = null, nestD = 1.8;
  for (const n of state.nests) {
    const d = dist(n.x + 0.5, n.y + 0.5, tx, ty);
    if (d < nestD && dist(n.x + 0.5, n.y + 0.5, vx, vy) <= prof.range) { nestD = d; bestNest = n; }
  }
  const cx = best ? best.x : (bestNest ? bestNest.x + 0.5 : ix), cy = best ? best.y : (bestNest ? bestNest.y + 0.5 : iy);
  const hurt = (en, amount) => { if (amount > 0) hurtEnemy(state, en, amount, player.id, events, vehTargetType); };
  if (flame) {
    for (const en of allCombatTargets(state)) if (dist(en.x, en.y, cx, cy) <= 2.5) hurt(en, totalDirect);
    for (const nest of [...state.nests]) if (dist(nest.x + 0.5, nest.y + 0.5, cx, cy) <= 3.1) nest.hp -= totalDirect;
    events.push({ type: 'shot', x1: vx, y1: vy, x2: ix, y2: iy, color: '#ff8a3a' });
    events.push({ type: 'explosion', x: cx, y: cy, color: '#ff7a2a', ttl: 0.2 });
  } else {
    if (splashR > 0) {
      for (const en of allCombatTargets(state)) if (dist(en.x, en.y, cx, cy) <= splashR) hurt(en, totalSplash);
      for (const nest of [...state.nests]) if (dist(nest.x + 0.5, nest.y + 0.5, cx, cy) <= splashR + 0.6) nest.hp -= totalSplash;
    }
    if (best) hurt(best, totalDirect);
    if (bestNest) bestNest.hp -= totalDirect;
    const color = prof.cat === 'rocket' ? '#ffb06a' : (prof.cat === 'cannon-shell' ? '#ffd08a' : '#ffe28a');
    events.push({ type: 'shot', x1: vx, y1: vy, x2: cx, y2: cy, color });
    if (splashR > 0) events.push({ type: 'explosion', x: cx, y: cy, color: '#ffb04a', ttl: 0.35 });
  }
  events.push({ type: 'sfx', name: splashR > 0 || prof.cat === 'cannon-shell' ? 'explosion' : 'shoot' });
}

// ── 主循环 ──────────────────────────────────────────────────
function takeRepairPack(state, st) {
  let best = null, bd = 7;
  for (const id in state.entities) {
    const c = state.entities[id];
    if (!c || c === st || c.ghost || c._removed || !c.inv) continue;
    if (!(BUILDINGS[c.type]?.chest || BUILDINGS[c.type]?.logistic)) continue;
    if ((c.inv['repair-pack'] || 0) <= 0) continue;
    const d = dist(c.x + 0.5, c.y + 0.5, st.x + 0.5, st.y + 0.5);
    if (d < bd) { bd = d; best = c; }
  }
  if (!best) return false;
  invRemove(best.inv, 'repair-pack', 1);
  return true;
}
// 维修站：通电后优先修复城墙/大门，其次炮塔，再其次其他建筑；附近箱子有维修包时修复速度 +50%
const _repairStations = [];
function updateRepairStations(state, dt, events) {
  const stationList = getTypeList(state, 'repairStations', e => !!BUILDINGS[e.type]?.repairStation);
  if (!stationList.length) return;
  const stations = _repairStations; stations.length = 0;
  for (let i = 0; i < stationList.length; i++) { const e = stationList[i]; if (!e.ghost) stations.push(e); }
  if (!stations.length) return;
  for (const st of stations) {
    st.working = false;
    if ((st.sat ?? 0) <= 0.05) continue;
    const spec = BUILDINGS[st.type].repairStation;
    const r = spec.radius ?? 9;
    const scx = st.x + 0.5, scy = st.y + 0.5;
    const targets = [];
    for (const id in state.entities) {
      const t = state.entities[id];
      if (!t || t === st || t.ghost || t._removed) continue;
      if (!Number.isFinite(t.hp) || !Number.isFinite(t.maxHp) || t.hp >= t.maxHp || t.hp <= 0) continue;
      const tdef = BUILDINGS[t.type];
      if (!tdef || tdef.ruin || tdef.tombstone) continue;
      const d = dist(t.x + 0.5, t.y + 0.5, scx, scy);
      if (d > r) continue;
      const isWall = !!(tdef.wall || tdef.gate || t.type === 'wall' || t.type === 'reinforced-wall' || t.type === 'gate');
      const tier = isWall ? 0 : (tdef.turret ? 1 : 2);
      targets.push({ t, tier, d, ratio: t.hp / t.maxHp });
    }
    if (!targets.length) { if (st.packLeft > 0) st.packLeft = Math.max(0, st.packLeft - dt); continue; }
    // 维修包：每包持续 25 秒，期间修复速度 ×1.5
    if (st.packLeft > 0) {
      st.packLeft = Math.max(0, st.packLeft - dt);
    } else if (takeRepairPack(state, st)) {
      st.packLeft = 25;
      st.packsUsed = (st.packsUsed || 0) + 1;
      events?.push({ type: 'toast-all', text: `维修站（${st.x}, ${st.y}）消耗了 1 个维修包，修复速度提升 50%` });
    }
    st.usingPack = st.packLeft > 0;
    const speedMult = st.usingPack ? 1.5 : 1;
    const perTick = (spec.hpPerSec ?? 20) * dt * speedMult;
    targets.sort((a, b) => (a.tier - b.tier) || (a.ratio - b.ratio) || (a.d - b.d));
    // 同时最多维修 3 个目标：预算优先给城墙/大门，其次炮塔，再其次其他建筑
    let budget = perTick * 3;
    const maxTargets = 3;
    for (let i = 0; i < targets.length && i < maxTargets && budget > 1e-6; i++) {
      const t = targets[i].t;
      const add = Math.min(budget, perTick, t.maxHp - t.hp);
      if (add <= 0) continue;
      t.hp = Math.min(t.maxHp, t.hp + add);
      budget -= add;
      st.working = true;
    }
    st.healedTotal = (st.healedTotal || 0) + (perTick * maxTargets - budget);
  }
}

// tickGame 内部复用的实体快照，单次收集后供各阶段遍历，避免每帧多次 for-in
const _tickAll = [];
export function tickGame(state, dt, events) {
  ensureStateCompat(state);
  if (state.creative && state.time - (state._creativeTopAt ?? -99) >= 1) {
    state._creativeTopAt = state.time;
    refreshCreativeState(state);
  }
  if (!Array.isArray(events)) events = [];
  state.time += dt;
  _statsTickState = state; _statsTickTime = state.time;
  state.dayTime = (state.dayTime + dt / 420) % 1; // 官方 2.0.77 默认昼夜周期 420 秒（白天 250 + 黄昏 50 + 夜晚 70 + 黎明 50）
  if (!state._tileMap) rebuildTileMap(state);
  if (state.circuitTimer === undefined) state.circuitTimer = 0;
  if (!Array.isArray(state.effects)) state.effects = [];
  if (!Array.isArray(state.acidShots)) state.acidShots = [];

  // 清理失效目标
  for (const id in state.entities) {
    const e = state.entities[id];
    if (e && e._removed) {
      const { w, h } = footprintOf(e);
      if (e.type !== 'train' && state._tileMap) for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const k = IDX(e.x + dx, e.y + dy); if (state._tileMap.get(k) === e.id) state._tileMap.delete(k); }
      delete state.entities[id];
      state._entityRev = (Number(state._entityRev) || 0) + 1;
      state._taskCounts = null;
    }
  }
  // 单次收集当前全部实体（不做任何跳过/休眠，所有机器仍按原规则逐 tick 更新）
  const all = _tickAll; all.length = 0;
  for (const id in state.entities) { const e = state.entities[id]; if (e && !e._removed) all.push(e); }
  // 每帧缓存“是否需要电”，供需求估算用（只对用电设备计算，避免大量箱子/传送带也白白调用）
  entityWantsPowerCache.clear();
  for (let i = 0; i < all.length; i++) {
    const e = all[i];
    if (e.ghost || !BUILDINGS[e.type]?.electric) continue;
    entityWantsPowerCache.set(e.id, entityWantsPower(state, e));
  }

  // 锅炉先产蒸汽，再计算电网
  for (let i = 0; i < all.length; i++) {
    const e = all[i];
    if (!e._stateRef) { try { Object.defineProperty(e, '_stateRef', { value: state, writable: true, enumerable: false, configurable: true }); } catch {} }
    if (e.ghost) continue;
    if (BUILDINGS[e.type]?.boiler) updateBoiler(state, e, dt, events);
  }
  updatePower(state, dt, events, all);
  updateRepairStations(state, dt);
  for (let i = 0; i < all.length; i++) { const e = all[i]; if (!e.ghost && BUILDINGS[e.type]?.reactor) updateReactor(state, e, dt, events); }
  updateHeatExchangers(state, dt, events);

  // 玩家
  if (!Array.isArray(state.deathMarkers)) state.deathMarkers = [];
  for (const pid in state.players) {
    const p = state.players[pid];
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.firing = Math.max(0, (p.firing || 0) - dt);
    if (p.dead) {
      p.hp = 0;
      p.reloadLeft = 0; p.reloadTotal = 0; p.reloadMagId = null;
      p.respawn = Math.max(0, (p.respawn || 0) - dt);
      if (p.respawn <= 0) {
        p.dead = false; p.hp = p.maxHp; p.x = state.spawn.x; p.y = state.spawn.y;
        p.spawnGuard = RESPAWN_GUARD_SECONDS; p.lastDamage = state.time;
        secureSpawnAfterRespawn(state, p);
        events.push({ type: 'respawn', id: pid });
      }
    } else {
      if (p.spawnGuard > 0) p.spawnGuard = Math.max(0, p.spawnGuard - dt);
      if (p.hp < 0) p.hp = 0;
      if ((p.reloadLeft || 0) > 0) {
        p.reloadLeft = Math.max(0, p.reloadLeft - dt);
        if (p.reloadLeft <= 0) {
          const fits = m => m && m.ammo > 0 && magazineFitsWeapon(p.equippedWeapon, m.type);
          const mag = (p.magazines || []).find(m => m.id === p.reloadMagId && fits(m))
            || (p.magazines || []).find(fits) || null;
          p.activeMagId = mag?.id || null;
          p.reloadLeft = 0; p.reloadTotal = 0; p.reloadMagId = null;
        }
      }
      if (state.time - p.lastDamage > 5 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 2 * dt);
    }
    updateCraftQueue(state, p, dt, events);
    updateEquipmentGrid(state, p, dt, daylightFactor(state), events, true);
  }
  updateVehicles(state, dt, events);

  // 实体
  for (let i = 0; i < all.length; i++) {
    const e = all[i];
    if (!e._stateRef) { try { Object.defineProperty(e, '_stateRef', { value: state, writable: true, enumerable: false, configurable: true }); } catch {} }
    if (e.ghost) continue;
    const def = BUILDINGS[e.type];
    if (!def) continue;
    if (def.belt || def.underground || def.splitter) updateBelt(state, e, dt);
  }
  for (let i = 0; i < all.length; i++) {
    const e = all[i];
    if (e.ghost || e._removed) continue;
    const def = BUILDINGS[e.type];
    if (!def) continue;
    if (e.launching) { e.launchTimer = (e.launchTimer || 0) - dt; if (e.launchTimer <= 0) { e.launching = false; e.launchTimer = 0; } }
    if (def.inserter) updateInserter(state, e, dt, events);
    else if (def.miner) updateMiner(state, e, dt, events);
    else if (def.pumpjack) updatePumpjack(state, e, dt, events);
    else if (e.type === 'offshore-pump') updatePumpjack(state, e, dt, events);
    else if (def.machine) updateMachine(state, e, dt, events);
    else if (def.lab) updateLabs(state, e, dt, events);
  }

  updateTrains(state, dt, events);
  updateCircuits(state, dt, events);
  updateRobots(state, dt, events);
  updateFollowers(state, dt, events);
  updateGroundItems(state, dt, events);
  updateAutoPickupFeedback(state, dt, events);
  updateCombat(state, dt, events);
  updateBotsFlying(state, dt);

  // 效果计时
  for (let i = state.effects.length - 1; i >= 0; i--) { state.effects[i].ttl -= dt; if (state.effects[i].ttl <= 0) state.effects.splice(i, 1); }
  // 清理被标记删除
  for (const id in state.entities) {
    const e = state.entities[id];
    if (e && e._removed) {
      const { w, h } = footprintOf(e);
      if (e.type !== 'train' && state._tileMap) for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const k = IDX(e.x + dx, e.y + dy); if (state._tileMap.get(k) === e.id) state._tileMap.delete(k); }
      delete state.entities[id];
      state._entityRev = (Number(state._entityRev) || 0) + 1;
      state._taskCounts = null;
    }
  }
  updateFog(state, dt, events);
  updateTasks(state, events);
  // 同一 tick 内同名音效只保留一条，避免几十台机器同时工作/拾取时把音效事件与混音堆爆
  if (events.length) {
    const seenSfx = new Set();
    let write = 0;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev && ev.type === 'sfx') {
        if (seenSfx.has(ev.name)) continue;
        seenSfx.add(ev.name);
      }
      events[write++] = ev;
    }
    events.length = write;
  }
}

// ── 铁路与列车 ──────────────────────────────────────────────
// 铁轨只按上下左右四向连通；不允许对角穿轨或斜穿没有铁轨的拐角
function isRailAt(state, x, y) {
  const e = entityAt(state, x, y);
  return !!e && !e.ghost && e.type === 'rail';
}
function railNeighbors(state, x, y) {
  const out = [];
  for (const d of DIRS) {
    const nx = x + d.dx, ny = y + d.dy;
    if (isRailAt(state, nx, ny)) out.push({ x: nx, y: ny });
  }
  return out;
}
function stationRailTiles(state, station) {
  const out = [];
  for (const d of DIRS) {
    const nx = station.x + d.dx, ny = station.y + d.dy;
    if (isRailAt(state, nx, ny)) out.push({ x: nx, y: ny });
  }
  return out;
}
function nearestRailTile(state, px, py) {
  const bx = Math.floor(px), by = Math.floor(py);
  let best = null, bestD = 1e9;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const tx = bx + dx, ty = by + dy;
    if (!isRailAt(state, tx, ty)) continue;
    const d = Math.hypot(tx + 0.5 - px, ty + 0.5 - py);
    if (d < bestD) { bestD = d; best = { x: tx, y: ty }; }
  }
  if (best) return best;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const tx = bx + dx, ty = by + dy;
    if (!isRailAt(state, tx, ty)) continue;
    const d = Math.hypot(tx + 0.5 - px, ty + 0.5 - py);
    if (d < bestD) { bestD = d; best = { x: tx, y: ty }; }
  }
  return best;
}
// 动态判断某段铁轨上是否停着/经过列车（旧 trainOccupied 只在放置时写入，列车开走后会永久占格）
function isRailOccupiedByTrain(state, x, y, exceptId = null) {
  const cx = x + 0.5, cy = y + 0.5;
  const list = getTrainList(state);
  for (let ti = 0; ti < list.length; ti++) {
    const tr = list[ti];
    if (!tr || tr.ghost || tr._removed || tr.id === exceptId) continue;
    const pos = tr.carPos || [];
    for (let i = 0; i < pos.length; i++) {
      const p = pos[i];
      if (p && Math.hypot(p.x - cx, p.y - cy) <= 0.68) return true;
    }
  }
  return false;
}
function findRailRoute(state, sx, sy, targets) {
  // 从 (sx,sy) 出发，用 BFS 找最近的目标铁轨格；返回的路线点使用轨道格中心坐标
  if (!inMap(sx, sy)) return null;
  let start = isRailAt(state, sx, sy) ? { x: sx, y: sy } : null;
  if (!start) {
    for (const n of railNeighbors(state, sx, sy)) { start = n; break; }
    if (!start) {
      for (const d of DIRS) if (isRailAt(state, sx + d.dx, sy + d.dy)) { start = { x: sx + d.dx, y: sy + d.dy }; break; }
    }
  }
  if (!start) return null;
  const key = (x, y) => y * W + x;
  const targetSet = new Set(targets.map(t => key(t.x, t.y)));
  const prev = new Map(); prev.set(key(start.x, start.y), null);
  const q = [start]; let head = 0, found = null;
  while (head < q.length) {
    const cur = q[head++];
    const k = key(cur.x, cur.y);
    if (targetSet.has(k)) { found = cur; break; }
    for (const n of railNeighbors(state, cur.x, cur.y)) {
      const nk = key(n.x, n.y);
      if (prev.has(nk)) continue;
      prev.set(nk, cur); q.push(n);
    }
  }
  if (!found) return null;
  const path = []; let cur = found;
  while (cur) { path.push({ x: cur.x, y: cur.y }); cur = prev.get(key(cur.x, cur.y)); }
  path.reverse();
  return path.map(pt => ({ x: pt.x + 0.5, y: pt.y + 0.5 }));
}
function trainStations(state) {
  return Object.values(state.entities).filter(e => !e.ghost && BUILDINGS[e.type]?.railStop).sort((a, b) => a.id - b.id);
}
// 列车有效时刻表：未自定义时自动按全部车站的建造顺序；自定义时按 e.schedule 顺序，自动忽略已拆除的车站并去重
function trainStationsFor(state, e) {
  const all = trainStations(state);
  if (!e || !Array.isArray(e.schedule)) return all;
  const byId = new Map(all.map(s => [s.id, s]));
  const out = [], seen = new Set();
  for (const id of e.schedule) {
    if (seen.has(id)) continue;
    const s = byId.get(id);
    if (s) { seen.add(id); out.push(s); }
  }
  return out;
}
function sampleRoute(route, d) {
  if (!route || !route.length) return null;
  if (route.length === 1) return { x: route[0].x, y: route[0].y };
  if (d <= 0) {
    const a = route[0], b = route[1];
    const dx = a.x - b.x, dy = a.y - b.y, l = Math.hypot(dx, dy);
    if (l <= 1e-6) return { x: a.x, y: a.y };
    const k = -d / l;
    return { x: a.x + dx * k, y: a.y + dy * k };
  }
  let remain = d;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i], b = route[i + 1];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (remain <= seg) { const t = seg > 0 ? remain / seg : 0; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; }
    remain -= seg;
  }
  const last = route[route.length - 1];
  return { x: last.x, y: last.y };
}
function routeLength(route) {
  if (!route || route.length < 2) return 0;
  let len = 0;
  for (let i = 0; i < route.length - 1; i++) len += Math.hypot(route[i + 1].x - route[i].x, route[i + 1].y - route[i].y);
  return len;
}
function routePointAhead(route, dist) {
  if (!route || !route.length) return null;
  let remain = Math.max(0, Number(dist) || 0);
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i], b = route[i + 1];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (remain < seg) return b;
    remain -= seg;
  }
  return route[route.length - 1];
}
function predictTrainCarPositions(e, dist) {
  const cars = e.cars || [];
  const out = [];
  if (e.route && e.route.length > 1) {
    for (let i = 0; i < cars.length; i++) out.push(sampleRoute(e.route, dist - i * TRAIN_CAR_SPACING));
    return out;
  }
  if (e.route && e.route.length === 1) {
    const base = e.route[0], d = DIRS[e.dir & 3] || DIRS[0];
    for (let i = 0; i < cars.length; i++) out.push({ x: base.x - d.dx * i * TRAIN_CAR_SPACING, y: base.y - d.dy * i * TRAIN_CAR_SPACING });
    return out;
  }
  if (e.carPos && e.carPos.length === cars.length) {
    for (let i = 0; i < e.carPos.length; i++) out.push({ x: e.carPos[i].x, y: e.carPos[i].y });
    return out;
  }
  const base = e.carPos?.[0] || { x: (e.locoX ?? (e.x + 0.5)), y: (e.locoY ?? (e.y + 0.5)) };
  const d = DIRS[e.dir & 3] || DIRS[0];
  for (let i = 0; i < cars.length; i++) out.push({ x: base.x - d.dx * i * TRAIN_CAR_SPACING, y: base.y - d.dy * i * TRAIN_CAR_SPACING });
  return out;
}
function updateTrainCarPositions(state, e) {
  const carPos = predictTrainCarPositions(e, e.dist || 0);
  e.carPos = carPos;
  e.locoX = carPos[0]?.x ?? e.x + 0.5; e.locoY = carPos[0]?.y ?? e.y + 0.5;
  // 没有后节车厢时车头朝向靠 e.dir；沿路线行驶时同步更新，避免单节机车转弯后车头仍朝旧方向
  if (e.route && e.route.length > 1 && carPos[0]) {
    const head = carPos[0];
    const ahead = sampleRoute(e.route, (e.dist || 0) + 0.05);
    if (ahead) {
      const dx = ahead.x - head.x, dy = ahead.y - head.y;
      if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4) {
        if (Math.abs(dx) >= Math.abs(dy)) e.dir = dx >= 0 ? 0 : 2;
        else e.dir = dy >= 0 ? 1 : 3;
      }
    }
  }
}
// 把新路线接在当前列车车尾之后，避免从车站发车时所有车厢先挤到车头再重新拉开
function trainTailPoints(e) {
  const n = e.cars?.length || 0;
  if (n <= 1) return [];
  if (e.route && e.route.length > 1) {
    const pts = [];
    for (let i = n - 1; i >= 1; i--) {
      const p = sampleRoute(e.route, (e.dist || 0) - i * TRAIN_CAR_SPACING);
      if (p) pts.push({ x: p.x, y: p.y });
    }
    return pts;
  }
  if (e.carPos && e.carPos.length >= n) {
    return e.carPos.slice(1, n).reverse().map(p => ({ x: p.x, y: p.y }));
  }
  return [];
}
function buildDepartureRoute(e, forwardRoute) {
  const fwd = forwardRoute.map(p => ({ x: p.x, y: p.y }));
  if (!fwd.length) return { route: [], dist: 0 };
  if (fwd.length < 2) return { route: fwd, dist: 0 };
  const tail = trainTailPoints(e);
  if (!tail.length) return { route: fwd, dist: 0 };
  // 只有当前车厢确实位于出发方向的后方时才能把旧车尾路线接在前面；
  // 若列车在终点站掉头出发（车头在前、车厢在车头后方却正好位于新路线前方），
  // 旧车尾路线会造成车厢重叠、倒着穿过车头，此时直接以当前车头为新路线起点，
  // 让车厢按出发方向重新排在车头后方。
  const fx = fwd[1].x - fwd[0].x, fy = fwd[1].y - fwd[0].y;
  const head = e.carPos?.[0] || { x: fwd[0].x, y: fwd[0].y };
  const c1 = e.carPos?.[1] || tail[tail.length - 1];
  if (!c1 || (c1.x - head.x) * fx + (c1.y - head.y) * fy >= -1e-4) return { route: fwd, dist: 0 };
  const route = tail.concat(fwd);
  let d = 0;
  for (let i = 1; i <= tail.length; i++) d += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
  return { route, dist: d };
}
function tryCoupleWagon(state, x, y, carType) {
  const tx = x + 0.5, ty = y + 0.5;
  let best = null, bestD = 1e9;
  const list = getTrainList(state);
  for (let ti = 0; ti < list.length; ti++) {
    const tr = list[ti];
    if (!tr || tr.ghost || tr._removed || tr.staticWagon || tr.state === 'moving') continue;
    const cars = tr.cars || [];
    if (!cars.length) continue;
    const tail = tr.carPos?.[cars.length - 1];
    if (!tail) continue;
    // 只允许挂在车尾正后方的相邻铁轨格，侧面相邻铁轨仍作为独立静止车厢
    let ux, uy;
    const prevCar = cars.length >= 2 ? tr.carPos?.[cars.length - 2] : null;
    if (prevCar) {
      const dx = prevCar.x - tail.x, dy = prevCar.y - tail.y, l = Math.hypot(dx, dy);
      if (l > 1e-4) { ux = dx / l; uy = dy / l; }
    }
    if (ux === undefined) { const d = DIRS[tr.dir & 3] || DIRS[0]; ux = d.dx; uy = d.dy; }
    const behindX = Math.floor(tail.x - ux * 0.98), behindY = Math.floor(tail.y - uy * 0.98);
    if (behindX !== x || behindY !== y) continue;
    const d = Math.hypot(tail.x - tx, tail.y - ty);
    if (d < 1.45 && d < bestD) { bestD = d; best = tr; }
  }
  if (!best) return null;
  best.cars.push({ km: carType, inv: {} });
  updateTrainCarPositions(state, best);
  return best;
}
// 每个火车站有一个固定的站台侧：朝向循环顺序中的上一个车站。
// 列车正常从上一站方向驶来时车头停在站台铁轨格、车厢拖在站台侧；
// 如果列车首次从反方向驶来，则让它越过站台再停，使车厢仍停在固定的站台侧，装卸位置不会因首次来向不同而错位。
function stationPlatformSide(state, station, train = null) {
  let stations = train ? trainStationsFor(state, train) : trainStations(state);
  if (stations.length < 2) stations = trainStations(state);
  if (stations.length < 2) return null;
  const idx = stations.findIndex(s => s.id === station.id);
  if (idx < 0) return null;
  const prev = stations[(idx - 1 + stations.length) % stations.length];
  const myTiles = stationRailTiles(state, station);
  const prevTiles = stationRailTiles(state, prev);
  if (!myTiles.length || !prevTiles.length) return null;
  let best = null, bestD = 1e9;
  for (const mt of myTiles) for (const pt of prevTiles) {
    const d = Math.hypot(mt.x - pt.x, mt.y - pt.y);
    if (d < bestD) { bestD = d; best = { my: mt, prev: pt }; }
  }
  if (!best) return null;
  let dx = best.prev.x - best.my.x, dy = best.prev.y - best.my.y;
  if (Math.abs(dx) >= Math.abs(dy)) { dx = dx >= 0 ? 1 : -1; dy = 0; } else { dy = dy >= 0 ? 1 : -1; dx = 0; }
  if (!dx && !dy) return null;
  return { myTile: best.my, pdx: dx, pdy: dy };
}
function assignTrainToStation(state, e, station) {
  if (!station) return false;
  const targets = stationRailTiles(state, station);
  if (!targets.length) return false;
  const head = e.carPos?.[0] || { x: (e.locoX ?? (e.x + 0.5)), y: (e.locoY ?? (e.y + 0.5)) };
  const start = nearestRailTile(state, head.x, head.y);
  if (!start) return false;
  let forward = findRailRoute(state, start.x, start.y, targets);
  if (!forward || !forward.length) return false;
  // 站台侧对齐：若从反方向进站，则找一个越过站台的车头停靠格，让所有车厢仍落在固定站台侧
  const side = stationPlatformSide(state, station, e);
  if (side && forward.length >= 2) {
    const end = forward[forward.length - 1];
    const atMyTile = Math.abs(end.x - (side.myTile.x + 0.5)) < 1e-6 && Math.abs(end.y - (side.myTile.y + 0.5)) < 1e-6;
    if (atMyTile) {
      const prevPt = forward[forward.length - 2];
      const cameDot = (end.x - prevPt.x) * side.pdx + (end.y - prevPt.y) * side.pdy;
      if (cameDot > 1e-4) {
        const n = e.cars?.length || 0;
        if (n >= 2) {
          let okPath = true;
          for (let k = 1; k <= n; k++) if (!isRailAt(state, side.myTile.x + side.pdx * k, side.myTile.y + side.pdy * k)) { okPath = false; break; }
          if (okPath) {
            const ox = side.myTile.x + side.pdx * n, oy = side.myTile.y + side.pdy * n;
            const overRoute = findRailRoute(state, start.x, start.y, [{ x: ox, y: oy }]);
            if (overRoute && overRoute.length >= 2) {
              const oe = overRoute[overRoute.length - 1], op = overRoute[overRoute.length - 2];
              const overDot = (oe.x - op.x) * side.pdx + (oe.y - op.y) * side.pdy;
              const passesStation = overRoute.some(pt => Math.abs(pt.x - (side.myTile.x + 0.5)) < 1e-6 && Math.abs(pt.y - (side.myTile.y + 0.5)) < 1e-6);
              if (overDot > 1e-4 && passesStation) forward = overRoute;
            }
          }
        }
      }
    }
  }
  const built = buildDepartureRoute(e, forward);
  e.route = built.route; e.dist = built.dist; e.state = 'moving'; e.stationId = station.id; e.waitTimer = 0; e.blocked = null;
  updateTrainCarPositions(state, e);
  return true;
}
function departTrain(state, e) {
  const stations = trainStationsFor(state, e);
  if (!stations.length) {
    e.state = 'idle'; e.route = null; e.dist = 0; e.stationId = null; e.blocked = 'nostation';
    return false;
  }
  const idx = stations.findIndex(s => s.id === e.stationId);
  const others = stations.filter(s => s.id !== e.stationId);
  if (!others.length) {
    // 只有一个车站时不能原地循环发车：留在站内等待，新增第二个车站后再自动出发
    if (e.stationId) { e.state = 'loading'; e.waitTimer = 1; e.blocked = null; }
    else { e.state = 'idle'; e.blocked = 'noroute'; }
    return false;
  }
  let order = [];
  if (idx >= 0) {
    for (let k = 1; k < stations.length; k++) order.push(stations[(idx + k) % stations.length]);
  } else {
    const hx = e.locoX ?? (e.x + 0.5), hy = e.locoY ?? (e.y + 0.5);
    order = others.slice().sort((a, b) => dist(hx, hy, a.x + 0.5, a.y + 0.5) - dist(hx, hy, b.x + 0.5, b.y + 0.5));
  }
  for (const s of order) {
    if (s.id === e.stationId) continue;
    if (assignTrainToStation(state, e, s)) return true;
  }
  e.state = 'idle'; e.blocked = 'noroute';
  return false;
}
function trainCargoTotal(e) {
  let n = 0;
  for (const car of e.cars || []) for (const v of Object.values(car.inv || {})) n += v || 0;
  return n;
}
export function trainCarFluidTotal(car) {
  if (!car || !car.fluids) return 0;
  let n = 0;
  for (const v of Object.values(car.fluids)) n += Number(v) || 0;
  return n;
}
function normalizeTrainCars(e) {
  const cars = e.cars || [];
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    if (!car || car.km !== 'fluid') continue;
    if (!car.fluids || typeof car.fluids !== 'object') car.fluids = {};
    // 旧存档中放进液罐车厢物品栏的流体物品迁移到液罐流体仓（1 件折 1 单位）
    if (car.inv) {
      for (const k of Object.keys(car.inv)) {
        if (!ITEMS[k]?.fluid) continue;
        const n = Math.max(0, Math.floor(Number(car.inv[k]) || 0));
        if (n <= 0) { delete car.inv[k]; continue; }
        const room = Math.max(0, FLUID_WAGON_CAP - trainCarFluidTotal(car));
        const curType = Object.keys(car.fluids).find(t => (car.fluids[t] || 0) > 1e-6);
        const take = (curType && curType !== k) ? 0 : Math.min(n, room);
        if (take > 0) car.fluids[k] = (car.fluids[k] || 0) + take;
        if (take >= n) delete car.inv[k]; else car.inv[k] = n - take;
      }
    }
  }
}
// 找出紧邻某格（液罐车厢所在铁轨格）的所有独立流体网络入口实体
function fluidNetworksAdjacentToTile(state, tx, ty) {
  const seen = new Set(), nets = [];
  for (const d of DIRS) {
    const e = entityAt(state, tx + d.dx, ty + d.dy);
    if (!e || e.ghost || !BUILDINGS[e.type]?.fluid || fluidCap(e) <= 0) continue;
    const net = fluidNetwork(state, e);
    let minId = e.id;
    for (const n of net) if (n.id < minId) minId = n.id;
    if (seen.has(minId)) continue;
    seen.add(minId); nets.push(e);
  }
  return nets;
}
// 液罐车厢与相邻流体网络直连装卸。返回实际转移量（流体单位）
function transferWagonFluid(state, car, netStart, mode, budget) {
  if (!car || budget <= 1e-9) return 0;
  if (!car.fluids || typeof car.fluids !== 'object') car.fluids = {};
  if (mode === 'load') {
    let type = Object.keys(car.fluids).find(k => (car.fluids[k] || 0) > 1e-6) || null;
    if (!type) {
      // 空罐车厢选择相邻网络中存量最多的流体（不混装）
      let best = -1;
      for (const ent of fluidNetwork(state, netStart)) {
        for (const k in (ent.fluids || {})) {
          if (!ITEMS[k]?.fluid) continue;
          const amt = Number(ent.fluids[k]) || 0;
          if (amt > best && fluidNetworkAmount(state, netStart, k) > 1e-6) { best = amt; type = k; }
        }
      }
      if (!type) return 0;
    }
    const room = Math.max(0, FLUID_WAGON_CAP - trainCarFluidTotal(car));
    if (room <= 1e-6) return 0;
    const avail = fluidNetworkAmount(state, netStart, type);
    const amt = Math.min(budget, room, avail);
    if (amt <= 1e-9) return 0;
    const got = fluidNetworkTake(state, netStart, type, amt);
    if (got > 0) car.fluids[type] = (car.fluids[type] || 0) + got;
    return got;
  }
  if (mode === 'unload') {
    let moved = 0;
    for (const type of Object.keys(car.fluids)) {
      const have = Number(car.fluids[type]) || 0;
      if (have <= 1e-6) { delete car.fluids[type]; continue; }
      const left = Math.min(budget - moved, have);
      if (left <= 1e-9) break;
      const room = fluidNetworkRoom(state, netStart, type);
      const amt = Math.min(left, room);
      if (amt <= 1e-9) continue;
      const put = fluidNetworkAdd(state, netStart, type, amt);
      if (put > 0) {
        car.fluids[type] = have - put;
        if (car.fluids[type] <= 1e-9) delete car.fluids[type];
        moved += put;
      }
    }
    return moved;
  }
  return 0;
}
function updateTrainFluidTransfer(state, e, dt) {
  const st = e.stationId ? state.entities[e.stationId] : null;
  if (!st || st.ghost || !BUILDINGS[st.type]?.railStop) return;
  const mode = st.fluidMode || 'off';
  if (mode !== 'load' && mode !== 'unload') return;
  const cars = e.cars || [];
  for (let ci = 0; ci < cars.length; ci++) {
    const car = cars[ci];
    if (!car || car.km !== 'fluid') continue;
    const cp = e.carPos?.[ci];
    if (!cp) continue;
    const nets = fluidNetworksAdjacentToTile(state, Math.floor(cp.x), Math.floor(cp.y));
    if (!nets.length) continue;
    let budget = FLUID_WAGON_RATE * dt;
    for (const netStart of nets) {
      if (budget <= 1e-9) break;
      const moved = transferWagonFluid(state, car, netStart, mode, budget);
      budget -= moved;
    }
  }
}
function normalizeTrainRoutes(trainList) {
  for (let i = 0; i < trainList.length; i++) {
    const e = trainList[i];
    if (!e) continue;
    normalizeTrainCars(e);
    if (!Array.isArray(e.route) || !e.route.length) continue;
    // 旧版路线存的是整数格坐标，新版统一存格中心坐标（.5 偏移），只迁移一次
    if (e.route.every(pt => pt && Number.isInteger(pt.x) && Number.isInteger(pt.y))) {
      e.route = e.route.map(pt => ({ x: pt.x + 0.5, y: pt.y + 0.5 }));
    }
  }
}
// 信号灯拓扑：以信号灯所控制的铁轨格作为闭塞区间起点，区间延伸到下一个信号灯控制的铁轨格之前
const _railTopoCache = new WeakMap();
function signalControlledTile(state, e) {
  const d = DIRS[(e.dir | 0) & 3] || DIRS[0];
  if (isRailAt(state, e.x + d.dx, e.y + d.dy)) return { x: e.x + d.dx, y: e.y + d.dy };
  for (const dd of DIRS) if (isRailAt(state, e.x + dd.dx, e.y + dd.dy)) return { x: e.x + dd.dx, y: e.y + dd.dy };
  return null;
}
function buildRailSignalTopology(state) {
  const rev = Number(state._entityRev) || 0;
  const cached = _railTopoCache.get(state);
  if (cached && cached.rev === rev) return cached.topo;
  const sigs = [];
  const controlled = new Map();
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost || e._removed || !BUILDINGS[e.type]?.railSignal) continue;
    const tile = signalControlledTile(state, e);
    if (!tile) continue;
    const key = IDX(tile.x, tile.y);
    if (controlled.has(key)) continue;
    controlled.set(key, e);
    sigs.push({ signal: e, tile, key, blockIndex: sigs.length, block: null });
  }
  for (let si = 0; si < sigs.length; si++) {
    const topo = sigs[si];
    const set = new Set([topo.key]);
    const q = [topo.tile]; let h = 0;
    while (h < q.length) {
      const cur = q[h++];
      for (const n of railNeighbors(state, cur.x, cur.y)) {
        const nk = IDX(n.x, n.y);
        if (set.has(nk)) continue;
        const ctrl = controlled.get(nk);
        if (ctrl && ctrl !== topo.signal) continue;
        set.add(nk); q.push(n);
      }
    }
    topo.block = set;
  }
  const sigById = new Map();
  for (let si = 0; si < sigs.length; si++) sigById.set(sigs[si].signal.id, si);
  const topo = { sigs, controlled, sigById };
  _railTopoCache.set(state, { rev, topo });
  return topo;
}
function computeTrainBlockOccupancy(topo, trainList) {
  const tileOwners = new Map();
  for (let ti = 0; ti < trainList.length; ti++) {
    const tr = trainList[ti];
    if (!tr || tr.ghost || tr._removed) continue;
    for (const p of tr.carPos || []) {
      if (!p) continue;
      const tx = Math.floor(p.x), ty = Math.floor(p.y);
      if (!inMap(tx, ty)) continue;
      const k = IDX(tx, ty);
      let set = tileOwners.get(k);
      if (!set) { set = new Set(); tileOwners.set(k, set); }
      set.add(tr.id);
    }
  }
  return topo.sigs.map(sig => {
    const occ = new Set();
    for (const k of sig.block) {
      const owners = tileOwners.get(k);
      if (owners) for (const id of owners) occ.add(id);
    }
    return occ;
  });
}
function findRedSignalStop(topo, blockOcc, e, dist, lookahead = 12) {
  if (!e.route || e.route.length < 2) return null;
  let cum = 0;
  for (let i = 1; i < e.route.length; i++) {
    const prev = e.route[i - 1], cur = e.route[i];
    cum += Math.hypot(cur.x - prev.x, cur.y - prev.y);
    if (cum <= dist + 0.02) continue;
    if (cum - dist > lookahead) break;
    const tx = Math.floor(cur.x), ty = Math.floor(cur.y);
    if (!inMap(tx, ty)) continue;
    const sig = topo.controlled.get(IDX(tx, ty));
    if (!sig) continue;
    const bi = topo.sigById.get(sig.id);
    if (bi === undefined) continue;
    const occ = blockOcc[bi];
    let blocked = false;
    if (occ) for (const id of occ) if (id !== e.id) { blocked = true; break; }
    if (blocked) return Math.max(dist, cum - 1.05);
  }
  return null;
}
function trainsCollide(e, predicted, trainList) {
  for (let ti = 0; ti < trainList.length; ti++) {
    const other = trainList[ti];
    if (!other || other.ghost || other._removed || other.id === e.id) continue;
    const op = other.carPos || [];
    for (let oi = 0; oi < op.length; oi++) {
      const b = op[oi];
      if (!b) continue;
      for (let pi = 0; pi < predicted.length; pi++) {
        const a = predicted[pi];
        if (a && Math.hypot(a.x - b.x, a.y - b.y) < 1.0) return true;
      }
    }
  }
  return false;
}
function arriveAtStation(state, e, len) {
  e.dist = len;
  const st = state.entities[e.stationId];
  if (st && !st.ghost && BUILDINGS[st.type]?.railStop) {
    e.state = 'loading'; e.waitTimer = 6;
    e._arriveCargo = trainCargoTotal(e);
    e._waitingCargoNotice = false;
    e.blocked = null;
  } else {
    e.state = 'idle'; e.stationId = null; e.route = null; e.dist = 0; e.blocked = 'nostation';
  }
}
function updateTrains(state, dt, events) {
  const trainList = getTrainList(state);
  normalizeTrainRoutes(trainList);
  const topo = buildRailSignalTopology(state);
  const blockOcc = computeTrainBlockOccupancy(topo, trainList);
  for (let ti = 0; ti < trainList.length; ti++) {
    const e = trainList[ti];
    if (!e || e.ghost) continue;
    if (e.staticWagon) { e.blocked = null; updateTrainCarPositions(state, e); continue; }
    if (!e.cargoStats) e.cargoStats = { trips: 0, loaded: 0, unloaded: 0 };
    if (e.state === 'moving' && e.route && e.route.length) {
      const len = routeLength(e.route);
      if ((e.fuel || 0) <= 0) {
        // 没燃料时停在当前路线位置，保留 route/dist，补燃料后继续行驶
        e.blocked = 'fuel';
        updateTrainCarPositions(state, e);
        continue;
      }
      if (e.dist >= len - 1e-6) {
        arriveAtStation(state, e, len);
      } else {
        const nextPt = routePointAhead(e.route, e.dist);
        const ntx = nextPt ? Math.floor(nextPt.x) : -1, nty = nextPt ? Math.floor(nextPt.y) : -1;
        if (!nextPt || !isRailAt(state, ntx, nty)) {
          e.blocked = 'norail';
          updateTrainCarPositions(state, e);
          continue;
        }
        let stopAt = len;
        let blockReason = null;
        const sigStop = findRedSignalStop(topo, blockOcc, e, e.dist, 12);
        if (sigStop !== null) { stopAt = Math.min(stopAt, sigStop); blockReason = 'signal'; }
        const maxAdvance = Math.min(len, e.dist + TRAIN_SPEED * dt, stopAt);
        let newDist = e.dist;
        if (maxAdvance > e.dist + 1e-6) {
          const predicted = predictTrainCarPositions(e, maxAdvance);
          if (trainsCollide(e, predicted, trainList)) {
            blockReason = 'train';
          } else {
            newDist = maxAdvance;
            blockReason = null;
          }
        } else if (sigStop !== null && stopAt <= e.dist + 1e-4) {
          blockReason = 'signal';
        }
        if (newDist > e.dist + 1e-6) {
          const moved = newDist - e.dist;
          e.fuel = Math.max(0, (e.fuel || 0) - moved * 200000);
          e.dist = newDist;
          e.blocked = null;
        } else {
          e.blocked = blockReason;
        }
        if (e.dist >= len - 1e-6) arriveAtStation(state, e, len);
      }
    } else if (e.state === 'loading') {
      updateTrainFluidTransfer(state, e, dt);
      if (e.dispatchMode === 'hold') {
        e.waitTimer = 0;
        e.blocked = null;
      } else {
        e.waitTimer -= dt;
        const cargo = trainCargoTotal(e);
        const minLoad = Math.max(0, Number(e.minLoad) || 0);
        if (e.waitTimer <= 0) {
          if ((e.fuel || 0) <= 0) {
            e.blocked = 'fuel';
            e.waitTimer = 1;
          } else {
            // 满载阈值只用于装货站：到站后货量比到站时少，说明这一站正在卸货，停靠时间结束就发车；
            // 否则卸货站会因为货量低于阈值而永远不发车。
            const arrivedCargo = Math.max(0, Number(e._arriveCargo ?? cargo) || 0);
            const unloadingStop = cargo < arrivedCargo - 1e-6;
            const mayDepart = minLoad <= 0 || cargo >= minLoad || unloadingStop;
            if (mayDepart) {
              if (departTrain(state, e)) {
                const before = e._arriveCargo ?? cargo;
                if (!e.cargoStats) e.cargoStats = { trips: 0, loaded: 0, unloaded: 0 };
                e.cargoStats.trips += 1;
                e.cargoStats.loaded += Math.max(0, cargo - before);
                e.cargoStats.unloaded += Math.max(0, before - cargo);
                e.lastCargoDelta = cargo - before;
                e._arriveCargo = cargo;
              }
            } else if (!e._waitingCargoNotice) {
              e._waitingCargoNotice = true;
              events.push({ type: 'toast-all', text: `列车在「${state.entities[e.stationId]?.stationName || '车站'}」等待装货：当前 ${cargo} / 目标 ${minLoad}` });
            }
          }
        }
      }
    } else {
      e.cd = Math.max(0, (e.cd || 0) - dt);
      if ((e.fuel || 0) <= 0) {
        e.blocked = 'fuel';
      } else if (e.cd <= 0 && trainStationsFor(state, e).length) {
        e.cd = 2;
        if (!e.route || !e.route.length) departTrain(state, e);
      }
    }
    updateTrainCarPositions(state, e);
  }
  // 基于移动后的位置刷新信号灯状态：闭塞区间内有任意车厢时亮红灯
  const blockOccAfter = computeTrainBlockOccupancy(topo, trainList);
  for (let si = 0; si < topo.sigs.length; si++) {
    const sig = topo.sigs[si].signal;
    const occupied = blockOccAfter[si] && blockOccAfter[si].size > 0;
    sig.railSignalState = occupied ? 'red' : 'green';
    sig.working = !occupied;
  }
  // 铁路道口：有人靠近时自动打开
  const players = Object.values(state.players || {});
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost) continue;
    if (BUILDINGS[e.type]?.gate) {
      e.open = (e.enabled !== false) && circuitPresetAllows(state, e) && players.some(p => !p.dead && dist(p.x, p.y, e.x + 0.5, e.y + 0.5) <= 2.4);
    }
  }
}

// ── 电路网络 ────────────────────────────────────────────────
function updateCircuits(state, dt, events = []) {
  if (!Array.isArray(state.circuits)) state.circuits = [];
  state.circuitTimer = (state.circuitTimer || 0) + dt;
  if (state.circuits.length) for (const id in state.entities) {
    const e = state.entities[id];
    if (e && e.speakerCd > 0) e.speakerCd = Math.max(0, e.speakerCd - dt);
  }
  // 每 2 帧（0.1 秒）重算一次
  if (state.circuitTimer < 0.1) return;
  state.circuitTimer = 0;
  const adj = new Map();
  const addEdge = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); if (!adj.has(b)) adj.set(b, new Set()); adj.get(a).add(b); adj.get(b).add(a); };
  for (const c of state.circuits) {
    if (!state.entities[c.a] || !state.entities[c.b]) continue;
    addEdge(c.a, c.b);
  }
  const seen = new Set(), signals = {}, nextSignals = {};
  // 先计算“上一帧组合器输出之和”，避免把整张网络的汇总值重复累加造成反馈爆炸
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const comp = [], q = [start]; seen.add(start);
    while (q.length) { const cur = q.shift(); comp.push(cur); for (const n of adj.get(cur)) if (!seen.has(n)) { seen.add(n); q.push(n); } }
    const prevSum = {};
    for (const id of comp) {
      const e = state.entities[id];
      if (!e || !BUILDINGS[e.type]?.circuitOut) continue;
      const prev = e.lastOut;
      if (!prev) continue;
      for (const k in prev) prevSum[k] = (prevSum[k] || 0) + prev[k];
    }
    // 计算组合逻辑输出
    const outSum = {};
    for (const id of comp) {
      const e = state.entities[id];
      const def = BUILDINGS[e?.type];
      if (!def?.circuitOut) continue;
      const inputOf = (e, excludeSelf) => {
        const inp = {};
        for (const id of comp) {
          const o = state.entities[id];
          if (!o || !BUILDINGS[o.type]?.circuitOut) continue;
          if (o.id === excludeSelf) continue;
          const prev = o.lastOut;
          if (!prev) continue;
          for (const k in prev) inp[k] = (inp[k] || 0) + prev[k];
        }
        return inp;
      };
      let out = {};
      if (e.type === 'constant-combinator') out = { [e.signal]: e.value || 0 };
      else if (e.type === 'arithmetic-combinator') {
        const inp = inputOf(e, e.id);
        const A = inp[e.aSignal] || 0, B = e.bConst || 0;
        let R = 0;
        if (e.op === '+') R = A + B; else if (e.op === '-') R = A - B; else if (e.op === '*') R = A * B; else if (e.op === '/') R = B === 0 ? 0 : Math.floor(A / B);
        out = { [e.outSignal]: R };
      } else if (e.type === 'decider-combinator') {
        const inp = inputOf(e, e.id);
        const A = inp[e.aSignal] || 0, B = e.bConst || 0;
        const ok = e.cmp === '>' ? A > B : e.cmp === '<' ? A < B : e.cmp === '>=' ? A >= B : e.cmp === '<=' ? A <= B : A === B;
        out = ok ? { [e.outSignal]: e.outValue || 1 } : {};
      } else if (e.type === 'selector-combinator') {
        const inp = inputOf(e, e.id);
        const vals = Object.entries(inp).filter(([, v]) => v > 0);
        const target = e.outSignal || vals[0]?.[0];
        if (target) out = { [target]: e.mode === 'count' ? vals.length : (vals[0]?.[1] || 0) };
      }
      e.lastOut = out;
      for (const k in out) outSum[k] = (outSum[k] || 0) + out[k];
    }
    for (const id of comp) {
      if (!state.entities[id]) continue;
      signals[id] = { ...outSum };
    }
    for (const id of comp) {
      const e = state.entities[id];
      if (!e) continue;
      if (BUILDINGS[e.type]?.lamp) e.lit = Object.values(signals[id]).some(v => v > 0);
      if (BUILDINGS[e.type]?.speaker) {
        const sum = Object.values(signals[id]).reduce((s, v) => s + Math.max(0, v), 0);
        e.signalSum = sum;
        if (sum > 0 && (e.speakerCd || 0) <= 0) { e.speakerCd = 2; events.push({ type: 'sfx', name: 'beep', x: e.x, y: e.y }); }
      }
    }
  }
  // 快捷电路模块：灯光指示（根据附近库存阈值点亮/熄灭信号灯）
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost || e.circuitPreset !== 'indicator' || !BUILDINGS[e.type]?.lamp) continue;
    const c = countStockNear(state, e, e.presetItem);
    e.stockCount = c;
    const on = e.presetMode === 'above' ? c >= (e.presetValue || 0) : c < (e.presetValue || 0);
    e.controlling = on;
    e.lit = on;
  }
  // 没连线的常量信号器和灯
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost || signals[id]) continue;
    if (e.type === 'constant-combinator') { signals[id] = { [e.signal]: e.value || 0 }; e.lastOut = signals[id]; }
    if (BUILDINGS[e.type]?.lamp && e.circuitPreset !== 'indicator') e.lit = false;
  }
  state.signals = signals;
}

// ── 机器人：物流与建设 ──────────────────────────────────────
function chestHasForLogistic(state, chest) { return chest && !chest.ghost && ['provider-chest', 'active-provider-chest', 'storage-chest', 'buffer-chest'].includes(chest.type); }
function ensureRoboportState(e) {
  if (!e) return;
  // 官方 2.0.77：机器人指令中心出厂不附带机器人，需要玩家把物流/建设机器人装入
  if (!e.robotCounts) e.robotCounts = { logistic: 0, construction: 0 };
  if (typeof e.robotCounts.logistic !== 'number') e.robotCounts.logistic = 0;
  if (typeof e.robotCounts.construction !== 'number') e.robotCounts.construction = 0;
  e.inv = e.inv || {};
}
function takeReserved(state, chests, item, qty) {
  for (const c of chests) {
    const have = c.inv?.[item] || 0;
    if (have <= 0) continue;
    const take = Math.min(have, qty);
    invRemove(c.inv, item, take);
    return { chest: c, qty: take };
  }
  return null;
}
function updateRobots(state, dt, events) {
  state.botTimer -= dt;
  if (state.botTimer > 0) return;
  state.botTimer = 0.45;
  const roboportList = getTypeList(state, 'roboports', e => e.type === 'roboport');
  const roboports = [];
  for (let i = 0; i < roboportList.length; i++) {
    const e = roboportList[i];
    if (!e.ghost && (e.sat ?? 0) > 0.05) roboports.push(e);
  }
  if (!roboports.length) return;
  for (const rp of roboports) ensureRoboportState(rp);
  const rpRanges = rp => {
    const rd = BUILDINGS[rp.type]?.roboport || {};
    return { logistic: rd.logisticRange ?? 25, construction: rd.constructionRange ?? 55 };
  };
  const tm = getTechMods(state);
  const botSpeed = 1 + (tm.workerSpeed || 0);
  const botCargo = 1 + Math.floor(tm.workerStorage || 0);
  const chests = [], requesters = [], ghosts = [];
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e) continue;
    if (e.ghost) ghosts.push(e);
    else {
      if (chestHasForLogistic(e, e)) chests.push(e);
      const lt = BUILDINGS[e.type]?.logistic;
      if (lt === 'requester' || lt === 'buffer') requesters.push(e);
    }
  }
  if (!ghosts.length && !requesters.length) return;
  // 每轮只统计一次机器人占用与在途货物，避免在每个建筑内重复遍历 state.bots
  const botUse = new Map();
  for (const b of state.bots) {
    const k = b.homeId + '|' + (b.kind === 'resupply' ? 'logistic' : b.kind);
    botUse.set(k, (botUse.get(k) || 0) + 1);
  }
  const botCount = (rpId, kind) => botUse.get(rpId + '|' + kind) || 0;
  const inflightMap = new Map();
  for (const b of state.bots) {
    if (b.kind === 'logistic') {
      const k = b.reqId + '|' + b.item;
      inflightMap.set(k, (inflightMap.get(k) || 0) + (b.qty || 0));
    }
  }
  // 建设机器人优先：建造范围 55 格，取货箱位于该中心的物流范围 25 格内
  for (const g of ghosts) {
    const item = BUILDINGS[g.type]?.item;
    if (!item) continue;
    let bestRp = null, bestD = 1e9;
    for (const rp of roboports) {
      if (botCount(rp.id, 'build') >= (rp.robotCounts?.construction || 0)) continue;
      const d = dist(rp.x + 0.5, rp.y + 0.5, g.x + 0.5, g.y + 0.5);
      if (d <= rpRanges(rp).construction && d < bestD) { bestD = d; bestRp = rp; }
    }
    if (!bestRp) continue;
    const avail = chests.filter(c => dist(c.x + 0.5, c.y + 0.5, bestRp.x + 0.5, bestRp.y + 0.5) <= rpRanges(bestRp).logistic && (c.inv?.[item] || 0) > 0);
    const got = takeReserved(state, avail, item, 1);
    if (!got) continue;
    const src = got.chest;
    const d1 = dist(bestRp.x + 0.5, bestRp.y + 0.5, src.x + 0.5, src.y + 0.5);
    const d2 = dist(src.x + 0.5, src.y + 0.5, g.x + 0.5, g.y + 0.5);
    state.bots.push({
      id: 'bot' + state.nextId++, homeId: bestRp.id, kind: 'build', phase: 0, t: 0,
      from: { x: bestRp.x + 0.5, y: bestRp.y + 0.5 }, pick: { x: src.x + 0.5, y: src.y + 0.5 }, to: { x: g.x + 0.5, y: g.y + 0.5 },
      dur1: Math.max(0.15, d1 / (8 * botSpeed)), dur2: Math.max(0.15, d2 / (8 * botSpeed)), item, qty: 1, ghost: g.id,
      px: bestRp.x + 0.5, py: bestRp.y + 0.5, color: '#f1c45a'
    });
    botUse.set(bestRp.id + '|build', botCount(bestRp.id, 'build') + 1);
  }
  // 物流机器人：把供货箱/储存箱的物品送到需求箱
  for (const req of requesters) {
    for (const item in req.requests) {
      const needTotal = req.requests[item] || 0;
      const have = req.inv?.[item] || 0;
      // 已预定的在途数量
      const inflight = inflightMap.get(req.id + '|' + item) || 0;
      let deficit = needTotal - have - inflight;
      if (deficit <= 0) continue;
      // 需求箱同样受官方栏位容量限制，扣除已在途数量后不能超装
      const room = Math.max(0, containerRoomFor(req, item) - inflight);
      deficit = Math.min(deficit, room);
      if (deficit <= 0) continue;
      // 找机器人中心
      let bestRp = null, bd = 1e9;
      for (const rp of roboports) {
        if (botCount(rp.id, 'logistic') >= (rp.robotCounts?.logistic || 0)) continue;
        const d = dist(rp.x + 0.5, rp.y + 0.5, req.x + 0.5, req.y + 0.5);
        if (d <= rpRanges(rp).logistic && d < bd) { bd = d; bestRp = rp; }
      }
      if (!bestRp) continue;
      const availChests = chests.filter(c => dist(c.x + 0.5, c.y + 0.5, bestRp.x + 0.5, bestRp.y + 0.5) <= rpRanges(bestRp).logistic && (c.inv?.[item] || 0) > 0);
      const got = takeReserved(state, availChests, item, Math.min(deficit, botCargo));
      if (!got) continue;
      const src = got.chest;
      const d1 = dist(bestRp.x + 0.5, bestRp.y + 0.5, src.x + 0.5, src.y + 0.5);
      const d2 = dist(src.x + 0.5, src.y + 0.5, req.x + 0.5, req.y + 0.5);
      state.bots.push({
        id: 'bot' + state.nextId++, homeId: bestRp.id, kind: 'logistic', phase: 0, t: 0,
        from: { x: bestRp.x + 0.5, y: bestRp.y + 0.5 }, pick: { x: src.x + 0.5, y: src.y + 0.5 }, to: { x: req.x + 0.5, y: req.y + 0.5 },
        dur1: Math.max(0.15, d1 / (8 * botSpeed)), dur2: Math.max(0.15, d2 / (8 * botSpeed)), item, qty: got.qty, reqId: req.id,
        px: bestRp.x + 0.5, py: bestRp.y + 0.5, color: '#69b7ff'
      });
      botUse.set(bestRp.id + '|logistic', botCount(bestRp.id, 'logistic') + 1);
      deficit -= got.qty;
      if (deficit <= 0) break;
    }
  }
  // 炮塔弹药自动补给：弹药不足的实弹炮塔会由附近指令中心派物流机器人从供货箱/储存箱补弹
  const turretResupply = new Map();
  for (const b of state.bots) if (b.kind === 'resupply') turretResupply.set(b.turretId, (turretResupply.get(b.turretId) || 0) + (b.qty || 0));
  const turrets = [];
  for (const id in state.entities) {
    const e = state.entities[id];
    if (e && !e.ghost && BUILDINGS[e.type]?.turret && !BUILDINGS[e.type].turret.laser && !BUILDINGS[e.type].turret.flame && e.autoResupply !== false) turrets.push(e);
  }
  for (const e of turrets) {
    const t = BUILDINGS[e.type].turret;
    const opts = [...new Set([t.ammo3, t.ammo2, t.ammo].filter(Boolean))];
    const targetStock = e.type === 'artillery-turret' ? 6 : 20;
    const have = opts.reduce((s, k) => s + (e.inv?.[k] || 0), 0) + (e.loadedMag ? 1 : 0);
    const inflight = turretResupply.get(e.id) || 0;
    let deficit = targetStock - have - inflight;
    if (deficit <= 0) continue;
    if (invTotal(e.inv || {}) >= 500) continue;
    let bestRp = null, bd = 1e9;
    const ec = entityCenter(e);
    for (const rp of roboports) {
      if (botCount(rp.id, 'logistic') >= (rp.robotCounts?.logistic || 0)) continue;
      const d = dist(rp.x + 0.5, rp.y + 0.5, ec.x, ec.y);
      if (d <= rpRanges(rp).logistic && d < bd) { bd = d; bestRp = rp; }
    }
    if (!bestRp) continue;
    const inRange = chests.filter(c => dist(c.x + 0.5, c.y + 0.5, bestRp.x + 0.5, bestRp.y + 0.5) <= rpRanges(bestRp).logistic);
    for (const k of opts) {
      if (deficit <= 0) break;
      const availChests = inRange.filter(c => (c.inv?.[k] || 0) > 0);
      if (!availChests.length) continue;
      const got = takeReserved(state, availChests, k, Math.min(deficit, botCargo));
      if (!got) continue;
      const src = got.chest;
      const d1 = dist(bestRp.x + 0.5, bestRp.y + 0.5, src.x + 0.5, src.y + 0.5);
      const d2 = dist(src.x + 0.5, src.y + 0.5, ec.x, ec.y);
      state.bots.push({
        id: 'bot' + state.nextId++, homeId: bestRp.id, kind: 'resupply', phase: 0, t: 0,
        from: { x: bestRp.x + 0.5, y: bestRp.y + 0.5 }, pick: { x: src.x + 0.5, y: src.y + 0.5 }, to: { x: ec.x, y: ec.y },
        dur1: Math.max(0.15, d1 / (8 * botSpeed)), dur2: Math.max(0.15, d2 / (8 * botSpeed)), item: k, qty: got.qty, turretId: e.id,
        px: bestRp.x + 0.5, py: bestRp.y + 0.5, color: '#ffb24a'
      });
      botUse.set(bestRp.id + '|logistic', botCount(bestRp.id, 'logistic') + 1);
      deficit -= got.qty;
    }
  }
}
function updateBotsFlying(state, dt) {
  for (let i = state.bots.length - 1; i >= 0; i--) {
    const b = state.bots[i];
    if (!state.entities[b.homeId]) { state.bots.splice(i, 1); continue; }
    b.t += dt;
    const dur = b.phase === 0 ? b.dur1 : b.dur2;
    const a = b.phase === 0 ? b.from : b.pick;
    const c = b.phase === 0 ? b.pick : b.to;
    const k = clamp(b.t / dur, 0, 1);
    b.px = a.x + (c.x - a.x) * k; b.py = a.y + (c.y - a.y) * k;
    if (b.t >= dur) {
      if (b.phase === 0) { b.phase = 1; b.t = 0; continue; }
      // 到达
      if (b.kind === 'build') {
        const g = state.entities[b.ghost];
        if (g && g.ghost) {
          g.ghost = false;
          state._entityRev = (Number(state._entityRev) || 0) + 1;
          state._taskCounts = null;
          initEntityState(state, g, g);
          if (BUILDINGS[g.type]?.underground) pairUnderground(state, g);
          state.stats.buildingsBuilt++;
          const gc = entityCenter(g);
          state.effects.push({ type: 'ring', x: gc.x, y: gc.y, ttl: 0.4, color: '#f1c45a' });
        }
      } else if (b.kind === 'logistic') {
        const req = state.entities[b.reqId];
        if (req && !req.ghost) invAdd(req.inv, b.item, b.qty);
      } else if (b.kind === 'resupply') {
        const tur = state.entities[b.turretId];
        if (tur && !tur.ghost) {
          tur.inv = tur.inv || {};
          invAdd(tur.inv, b.item, b.qty);
          const tuc = entityCenter(tur);
          state.effects.push({ type: 'ring', x: tuc.x, y: tuc.y, ttl: 0.35, color: '#ffb24a' });
        }
      }
      state.bots.splice(i, 1);
    }
  }
}

// ── 战斗、虫族、污染 ────────────────────────────────────────
const AGGRO_RADIUS = 42;          // 虫子在 42 格内会主动接近玩家（可见地追来）；真正近战伤害只在贴身时结算
const RESPAWN_GUARD_SECONDS = 8;  // 重生保护时间，避免在出生点被连续击杀
const EARLY_GRACE_SECONDS = 0;    // 原版没有开局免战计时：起始区不生成虫巢，玩家扩张到虫巢附近才会接触敌人
const MIN_HATCH_POLLUTION = 0;    // 原版虫巢不依赖污染也会自然产兵（污染只决定进攻波次）
// 原版 Nauvis 敌人：撕咬虫 4 级、喷吐虫 4 级、沙虫 4 级。
// 移速按本作玩家 5.6 格/秒与 Factorio 玩家 9 格/秒的比例折算，保留原版相对快慢关系；
// 生命、伤害、射程、攻击间隔、酸液滩 DPS、抗性直接采用 Factorio 2.0.77 原版数值。
const ENEMY_TIERS = {
  biter: [
    { name: '小型撕咬虫', phase: '前期', hp: 15, damage: 7, speed: 1.45, cooldown: 35 / 60, range: 0.85, regen: 0, scale: 0.78, resist: {} },
    { name: '中型撕咬虫', phase: '中期', hp: 75, damage: 15, speed: 1.74, cooldown: 35 / 60, range: 1.05, regen: 0, scale: 0.95, resist: { physical: { decrease: 4, percent: 10 }, explosion: { decrease: 0, percent: 10 } } },
    { name: '大型撕咬虫', phase: '后期', hp: 375, damage: 30, speed: 1.67, cooldown: 35 / 60, range: 1.25, regen: 0, scale: 1.12, resist: { physical: { decrease: 8, percent: 10 }, explosion: { decrease: 0, percent: 10 } } },
    { name: '巨型撕咬虫', phase: '终局', hp: 3000, damage: 90, speed: 2.17, cooldown: 50 / 60, range: 1.45, regen: 0, scale: 1.35, resist: { physical: { decrease: 12, percent: 10 }, explosion: { decrease: 12, percent: 10 } } }
  ],
  spitter: [
    { name: '小型喷吐虫', phase: '前期', hp: 10, damage: 12, puddleDps: 7.2, slow: 0.6, speed: 1.0, cooldown: 1.667, range: 13, radius: 1.0, minKeep: 4.0, scale: 0.78, resist: {} },
    { name: '中型喷吐虫', phase: '中期', hp: 50, damage: 24, puddleDps: 28.8, slow: 0.5, speed: 0.89, cooldown: 1.667, range: 14, radius: 1.25, minKeep: 4.5, scale: 0.92, resist: { explosion: { decrease: 0, percent: 10 } } },
    { name: '大型喷吐虫', phase: '后期', hp: 200, damage: 36, puddleDps: 130, slow: 0.4, speed: 0.81, cooldown: 1.667, range: 15, radius: 1.35, minKeep: 5.0, scale: 1.08, resist: { explosion: { decrease: 0, percent: 30 } } },
    { name: '巨型喷吐虫', phase: '终局', hp: 1500, damage: 60, puddleDps: 360, slow: 0.3, speed: 0.81, cooldown: 1.667, range: 16, radius: 1.75, minKeep: 5.5, scale: 1.28, resist: { explosion: { decrease: 0, percent: 30 } } }
  ],
  worm: [
    { name: '小型沙虫', phase: '前期', hp: 200, damage: 36, speed: 0, cooldown: 1 / 0.65, range: 25, radius: 1.4, puddleDps: 21.6, slow: 0.6, regen: 0, scale: 0.78, resist: { physical: { decrease: 0, percent: 15 }, explosion: { decrease: 5, percent: 15 }, fire: { decrease: 3, percent: 60 } } },
    { name: '中型沙虫', phase: '中期', hp: 500, damage: 48, speed: 0, cooldown: 1 / 0.65, range: 30, radius: 1.55, puddleDps: 57.6, slow: 0.5, regen: 0, scale: 0.95, resist: { physical: { decrease: 0, percent: 15 }, explosion: { decrease: 5, percent: 15 }, fire: { decrease: 3, percent: 60 } } },
    { name: '大型沙虫', phase: '后期', hp: 1500, damage: 72, speed: 0, cooldown: 1 / 0.65, range: 38, radius: 1.75, puddleDps: 259, slow: 0.4, regen: 0, scale: 1.18, resist: { physical: { decrease: 0, percent: 15 }, explosion: { decrease: 5, percent: 15 }, fire: { decrease: 3, percent: 60 }, laser: { decrease: 0, percent: 40 } } },
    { name: '巨型沙虫', phase: '终局', hp: 3000, damage: 96, speed: 0, cooldown: 1 / 0.65, range: 48, radius: 2.0, puddleDps: 691, slow: 0.3, regen: 0, scale: 1.45, resist: { physical: { decrease: 0, percent: 15 }, explosion: { decrease: 5, percent: 15 }, fire: { decrease: 3, percent: 60 }, laser: { decrease: 0, percent: 70 } } }
  ]
};
// 原版进化因子——按虫巢生成权重插值（小型到 60% 停止，中型 20% 起、大型 50% 起、巨型 90% 起）
const BITER_TIER_WEIGHTS = [
  [0.00, [1, 0, 0, 0]],
  [0.20, [1, 0, 0, 0]],
  [0.50, [0.18, 0.82, 0, 0]],
  [0.60, [0, 0.65, 0.35, 0]],
  [0.70, [0, 0.385, 0.615, 0]],
  [0.90, [0, 0, 1, 0]],
  [1.00, [0, 0, 0.571, 0.429]]
];
// 原版进攻队兵种污染成本（小/中/大/巨型）
const ATTACK_POLLUTION_COST = {
  biter: [4, 20, 80, 400],
  spitter: [4, 12, 30, 200]
};
function attackCostFor(kind, tier) {
  const list = ATTACK_POLLUTION_COST[kind] || ATTACK_POLLUTION_COST.biter;
  return list[clamp(Math.round(Number(tier) || 0), 0, list.length - 1)];
}
// 当前进化度下虫巢能产出的最贵兵种成本（原版每巢最多积攒 3 倍该成本）
function maxSpawnableCost(evo) {
  let cost = 4;
  for (const kind of ['biter', 'spitter']) {
    const weights = tierWeightsAt(kind === 'spitter' ? SPITTER_TIER_WEIGHTS : BITER_TIER_WEIGHTS, evo);
    for (let t = 0; t < weights.length; t++) if (weights[t] > 1e-6) cost = Math.max(cost, attackCostFor(kind, t));
  }
  return cost;
}
const SPITTER_TIER_WEIGHTS = [
  [0.00, [1, 0, 0, 0]],
  [0.25, [1, 0, 0, 0]],
  [0.40, [0.45, 0.55, 0, 0]],
  [0.55, [0, 0.60, 0.40, 0]],
  [0.70, [0, 0.20, 0.80, 0]],
  [0.90, [0, 0, 0.65, 0.35]],
  [1.00, [0, 0, 0.15, 0.85]]
];
function tierWeightsAt(table, evo) {
  const e = clamp(evo || 0, 0, 1);
  for (let i = 0; i < table.length - 1; i++) {
    const [e0, w0] = table[i], [e1, w1] = table[i + 1];
    if (e <= e1 || i === table.length - 2) {
      const f = e1 <= e0 ? 0 : clamp((e - e0) / (e1 - e0), 0, 1);
      return w0.map((v, k) => v + (w1[k] - v) * f);
    }
  }
  return table[table.length - 1][1];
}
function chooseEnemyTier(kind, evo) {
  const table = kind === 'spitter' ? SPITTER_TIER_WEIGHTS : BITER_TIER_WEIGHTS;
  const weights = tierWeightsAt(table, evo);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let roll = Math.random() * total;
  for (let i = 0; i < weights.length; i++) { roll -= weights[i]; if (roll <= 0) return i; }
  return weights.length - 1;
}
function enemySpec(kind, tier) {
  const list = ENEMY_TIERS[kind] || ENEMY_TIERS.biter;
  return list[clamp(Math.round(Number(tier) || 0), 0, list.length - 1)];
}
function ensureEnemyFields(en) {
  if (!en) return;
  if (!en.kind) en.kind = 'biter';
  if (!Number.isInteger(en.tier)) en.tier = 0;
  const spec = enemySpec(en.kind, en.tier);
  if (!en.tierName) en.tierName = spec.name;
  if (!Number.isFinite(en.damage)) en.damage = spec.damage;
  if (!Number.isFinite(en.attackCd)) en.attackCd = spec.cooldown;
  if (!Number.isFinite(en.range)) en.range = spec.range;
  if (!Number.isFinite(en.regen)) en.regen = spec.regen || 0;
  if (!Number.isFinite(en.scale)) en.scale = spec.scale || 1;
  if (!Number.isFinite(en.cd)) en.cd = 0.5;
  if (!Number.isFinite(en.speed)) en.speed = spec.speed || 0;
  if (!Number.isFinite(en.dir)) en.dir = 0;
  if (en.kind === 'spitter') {
    if (!Number.isFinite(en.radius)) en.radius = spec.radius;
    if (!Number.isFinite(en.puddleDps)) en.puddleDps = spec.puddleDps;
    if (!Number.isFinite(en.slow)) en.slow = spec.slow;
    if (!Number.isFinite(en.minKeep)) en.minKeep = spec.minKeep;
  }
  if (!Number.isFinite(en.hp)) en.hp = Math.max(0, en.hp || 0);
  if (!Number.isFinite(en.maxHp)) en.maxHp = Math.max(0, en.hp || 0);
  return en;
}
function enemyResistAmount(en, amount, kind = 'physical') {
  if (!(amount > 0) || !en) return 0;
  const spec = enemySpec(en.kind || 'biter', en.tier || 0);
  const r = spec?.resist?.[kind];
  if (!r) return amount;
  return Math.max(0, (amount - (r.decrease || 0)) * (1 - (r.percent || 0) / 100));
}
function alertEnemyAllies(state, source, playerId) {
  if (!source || !playerId) return;
  for (const other of state.enemies || []) {
    if (!other || other === source || other.kind === 'worm' || other.hp <= 0 || other.agg) continue;
    if (dist(other.x, other.y, source.x, source.y) <= 18) { other.alert = true; other.aggro = playerId; other.agg = playerId; }
  }
}
function alertNestGuards(state, nest, playerId) {
  if (!nest || !playerId) return;
  for (const en of state.enemies || []) {
    if (!en || en.hp <= 0 || en.kind === 'worm' || en.agg) continue;
    if (dist(en.x, en.y, nest.x + 0.5, nest.y + 0.5) <= 24) { en.alert = true; en.aggro = playerId; en.agg = playerId; }
  }
}
function hurtEnemy(state, en, amount, byPlayerId, events, damageType = 'physical') {
  if (!en || en.hp <= 0 || !(amount > 0)) return;
  const dmg = enemyResistAmount(en, amount, damageType);
  en.hp = Math.max(0, en.hp - dmg);
  if (byPlayerId) {
    en.alert = true; en.aggro = byPlayerId;
    if (state.players?.[byPlayerId] && !state.players[byPlayerId].dead) en.agg = byPlayerId;
    if (en.kind !== 'worm') alertEnemyAllies(state, en, byPlayerId);
    else alertNestGuards(state, { x: Math.floor(en.x), y: Math.floor(en.y) }, byPlayerId);
  }
  if (en.hp <= 0) killEnemy(state, en, byPlayerId, events);
}
const MIN_ATTACK_POLLUTION = 180; // 污染达到该阈值后组织进攻波次
const MAX_ENEMIES = 60;           // 全图同时存在的虫子上限，防止长时间游玩后无限累积（性能保护）
const MAX_ENEMIES_PER_NEST = 7;   // 原版 biter-spawner：max_count_of_owned_units = 7
const MAX_IDLE_PER_NEST = 7;      // 原版每座虫巢最多保留 7 只待机虫
const NEST_CROWD_RADIUS = 10;     // 原版 biter-spawner：spawning_radius = 10
function countEnemiesNearNest(state, x, y, radius = NEST_CROWD_RADIUS) {
  let n = 0;
  for (const en of state.enemies || []) if (en && en.kind !== 'worm' && en.hp > 0 && dist(en.x, en.y, x, y) <= radius) n++;
  return n;
}
function nestSpawnRoom(state, x, y) {
  if (!Array.isArray(state.enemies)) state.enemies = [];
  return Math.max(0, Math.min(MAX_ENEMIES - state.enemies.length, MAX_ENEMIES_PER_NEST - countEnemiesNearNest(state, x, y)));
}
function pruneIdleEnemyPiles(state) {
  if (!Array.isArray(state.enemies) || state.enemies.length <= MAX_IDLE_PER_NEST) return;
  const alivePlayers = Object.values(state.players || {}).filter(p => p && !p.dead && p.online !== false);
  const structures = Object.values(state.entities || {}).filter(e => e && !e.ghost && !e._removed && e.type !== 'rail' && !BUILDINGS[e.type]?.ruin && !BUILDINGS[e.type]?.tombstone);
  const groups = new Map();
  const nests = Array.isArray(state.nests) ? state.nests : [];
  for (const en of state.enemies) {
    if (!en || en.agg || !Number.isFinite(en.nestX) || !Number.isFinite(en.nestY)) continue;
    // 以最近的真实虫巢为聚集中心（孵化时出生点有随机抖动，不能用单个虫子的 nestX 坐标分组）
    let home = null, hd = NEST_CROWD_RADIUS + 4;
    for (const nt of nests) { const d = dist(en.x, en.y, nt.x, nt.y); if (d <= hd) { hd = d; home = nt; } }
    const hx = home ? home.x : en.nestX, hy = home ? home.y : en.nestY;
    if (dist(en.x, en.y, hx, hy) > NEST_CROWD_RADIUS) continue;
    if (alivePlayers.some(p => dist(p.x, p.y, en.x, en.y) < AGGRO_RADIUS)) continue;
    if (structures.some(e => dist(e.x + 0.5, e.y + 0.5, en.x, en.y) < 40)) continue;
    const key = home ? 'n:' + home.id : 'p:' + Math.round(en.nestX / 8) + ',' + Math.round(en.nestY / 8);
    let arr = groups.get(key);
    if (!arr) { arr = []; groups.set(key, arr); }
    arr.push(en);
  }
  const remove = new Set();
  for (const arr of groups.values()) {
    if (arr.length <= MAX_IDLE_PER_NEST) continue;
    const centerOf = en => {
      let best = null, bd = NEST_CROWD_RADIUS + 4;
      for (const nt of nests) { const d = dist(en.x, en.y, nt.x, nt.y); if (d <= bd) { bd = d; best = nt; } }
      return best || { x: en.nestX, y: en.nestY };
    };
    arr.sort((a, b) => { const ha = centerOf(a), hb = centerOf(b); return dist(b.x, b.y, hb.x, hb.y) - dist(a.x, a.y, ha.x, ha.y); });
    const excess = arr.length - MAX_IDLE_PER_NEST;
    for (let i = 0; i < excess; i++) remove.add(arr[i]);
  }
  if (remove.size) state.enemies = state.enemies.filter(en => !remove.has(en));
}
export function spawnBiter(state, x, y, targetPlayerId = null, forcedTier = null) {
  const evo = state.evolution || 0;
  const tier = Number.isInteger(forcedTier) ? clamp(forcedTier, 0, 3) : chooseEnemyTier('biter', evo);
  const spec = ENEMY_TIERS.biter[tier];
  const b = ensureEnemyFields({
    id: state.nextEnemyId++, kind: 'biter', tier, tierName: spec.name, phase: spec.phase, x, y,
    hp: spec.hp, maxHp: spec.hp, speed: spec.speed, damage: spec.damage, attackCd: spec.cooldown,
    range: spec.range, regen: spec.regen, scale: spec.scale, cd: 0.4, agg: targetPlayerId,
    nestX: x, nestY: y, dir: Math.random() * 6.28
  });
  state.enemies.push(b);
  return b;
}
// 远程喷吐虫：4 个等级，14% 基础混编比例；13–16 格射程内喷出可躲避的酸液弹并留下酸液滩
export function spawnSpitter(state, x, y, targetPlayerId = null, forcedTier = null) {
  const evo = state.evolution || 0;
  const tier = Number.isInteger(forcedTier) ? clamp(forcedTier, 0, 3) : chooseEnemyTier('spitter', evo);
  const spec = ENEMY_TIERS.spitter[tier];
  const b = ensureEnemyFields({
    id: state.nextEnemyId++, kind: 'spitter', tier, tierName: spec.name, phase: spec.phase, x, y,
    hp: spec.hp, maxHp: spec.hp, speed: spec.speed, damage: spec.damage, attackCd: spec.cooldown,
    range: spec.range, radius: spec.radius, puddleDps: spec.puddleDps, slow: spec.slow, minKeep: spec.minKeep,
    regen: spec.regen || 0, scale: spec.scale, cd: 1.0, agg: targetPlayerId,
    nestX: x, nestY: y, dir: Math.random() * 6.28
  });
  state.enemies.push(b);
  return b;
}
// 沙虫：固定不动的原版防御炮台，25–48 格超远射程，酸液弹带范围伤害和酸液滩
export function spawnWorm(state, x, y, forcedTier = null) {
  if (!Array.isArray(state.worms)) state.worms = [];
  const evo = state.evolution || 0;
  const tier = Number.isInteger(forcedTier) ? clamp(forcedTier, 0, 3) : chooseEnemyTier('biter', evo);
  const spec = ENEMY_TIERS.worm[tier];
  const w = ensureEnemyFields({
    id: state.nextEnemyId++, kind: 'worm', tier, tierName: spec.name, phase: spec.phase, x, y,
    hp: spec.hp, maxHp: spec.hp, speed: 0, damage: spec.damage, attackCd: spec.cooldown,
    range: spec.range, radius: spec.radius, puddleDps: spec.puddleDps, slow: spec.slow,
    regen: spec.regen, scale: spec.scale, cd: 0.6 + Math.random() * 1.2, agg: null, dir: 0
  });
  state.worms.push(w);
  return w;
}
let _combatTargetsState = null, _combatTargetsTime = -1, _combatTargetsEnemies = null, _combatTargetsWormsLen = -1, _combatTargetsList = null;
function allCombatTargets(state) {
  const worms = state.worms;
  if (!worms || !worms.length) return state.enemies;
  if (_combatTargetsState === state && _combatTargetsTime === state.time && _combatTargetsEnemies === state.enemies && _combatTargetsWormsLen === worms.length) return _combatTargetsList;
  _combatTargetsState = state; _combatTargetsTime = state.time; _combatTargetsEnemies = state.enemies; _combatTargetsWormsLen = worms.length;
  _combatTargetsList = state.enemies.concat(worms);
  return _combatTargetsList;
}
function spawnWaveEnemy(state, x, y, targetPlayerId = null) {
  const presetChance = MAP_PRESETS[state.preset]?.spitter ?? 0.18;
  const chance = clamp(presetChance + (state.evolution || 0) * 0.35, 0.1, 0.75);
  state.spitterAcc = (state.spitterAcc || 0) + chance;
  if (state.spitterAcc >= 1) {
    state.spitterAcc -= 1;
    return spawnSpitter(state, x, y, targetPlayerId);
  }
  return spawnBiter(state, x, y, targetPlayerId);
}
function killEnemy(state, en, byPlayerId, events) {
  const i = state.enemies.indexOf(en);
  let removed = false;
  if (i >= 0) { state.enemies.splice(i, 1); removed = true; }
  else if (Array.isArray(state.worms)) {
    const wi = state.worms.indexOf(en);
    if (wi >= 0) { state.worms.splice(wi, 1); removed = true; }
  }
  if (!removed) return;
  state.stats.enemiesKilled++;
  if (byPlayerId && state.players[byPlayerId]) state.players[byPlayerId].kills++;
  events.push({ type: 'explosion', x: en.x, y: en.y, color: en.kind === 'worm' ? '#d9b96a' : '#9fe86b', ttl: 0.35 });
  events.push({ type: 'sfx', name: 'kill' });
}
function mergeInvInto(dst, src) {
  for (const [k, v] of Object.entries(src || {})) if (v > 0) invAdd(dst, k, v);
}
function deathMarkerFor(state, tombstoneId) {
  if (!Array.isArray(state.deathMarkers)) state.deathMarkers = [];
  return state.deathMarkers.find(m => m.tombstoneId === tombstoneId) || null;
}
function addDeathMarker(state, e, p) {
  if (!Array.isArray(state.deathMarkers)) state.deathMarkers = [];
  if (state.deathMarkers.some(m => m.tombstoneId === e.id)) return;
  state.deathMarkers.push({ id: e.id, x: e.x, y: e.y, tombstoneId: e.id, name: p?.name || '', time: state.time });
}
function dropPlayerLootToTombstone(state, p) {
  if (!p) return null;
  ensurePlayerMagazines(p);
  const loot = {};
  for (const [k, v] of Object.entries(p.inv || {})) if (v > 0) loot[k] = (loot[k] || 0) + v;
  for (const m of (p.magazines || [])) if (m && m.ammo > 0 && m.type) loot[m.type] = (loot[m.type] || 0) + 1;
  if (p.armor) loot[p.armor] = (loot[p.armor] || 0) + 1;
  if (Array.isArray(p.equipGrid?.items)) for (const it of p.equipGrid.items) if (it?.item) loot[it.item] = (loot[it.item] || 0) + 1;
  // 清空玩家背包、弹匣、护甲与装备网格
  p.inv = {};
  p.magazines = []; p.activeMagId = null;
  p.armor = null; p.equipGrid = null;
  p.equippedWeapon = 'pistol';
  p.reloadLeft = 0; p.reloadTotal = 0; p.reloadMagId = null;
  // 玩家在载具中死亡时先离开载具
  if (p.vehicleId) {
    const veh = state.entities[p.vehicleId];
    if (veh && veh.driverId === p.id) veh.driverId = null;
    p.vehicleId = null;
  }
  // 同一位置已有墓碑则合并
  const tx0 = clamp(Math.floor(p.x), 0, W - 1), ty0 = clamp(Math.floor(p.y), 0, H - 1);
  const same = entityAt(state, tx0, ty0);
  if (same && same.type === 'tombstone') {
    same.inv = same.inv || {};
    mergeInvInto(same.inv, loot);
    addDeathMarker(state, same, p);
    return same;
  }
  let tx = tx0, ty = ty0, found = false;
  if (!same && !isBlockedTerrain(terrainAt(state, tx0, ty0))) found = true;
  if (!found) {
    for (let r = 1; r <= 6 && !found; r++) {
      for (let dy = -r; dy <= r && !found; dy++) {
        for (let dx = -r; dx <= r && !found; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = tx0 + dx, y = ty0 + dy;
          if (!inMap(x, y) || isBlockedTerrain(terrainAt(state, x, y))) continue;
          const ent = entityAt(state, x, y);
          if (!ent) { tx = x; ty = y; found = true; }
          else if (ent.type === 'tombstone') {
            ent.inv = ent.inv || {};
            mergeInvInto(ent.inv, loot);
            addDeathMarker(state, ent, p);
            return ent;
          }
        }
      }
    }
  }
  if (!found) return null;
  const tomb = addEntity(state, 'tombstone', tx, ty, 0);
  if (!tomb) return null;
  tomb.inv = loot;
  tomb.ownerName = p.name || '';
  tomb.ownerId = p.id || '';
  addDeathMarker(state, tomb, p);
  return tomb;
}
function clearEnemyAggroForPlayer(state, pid) {
  if (!state || !pid) return;
  for (const en of state.enemies || []) if (en && en.agg === pid) en.agg = null;
  if (Array.isArray(state.acidShots)) state.acidShots = state.acidShots.filter(s => s && s.targetP !== pid);
}
// 重生时清理出生点附近的围攻虫：没有其他玩家在出生点附近时把它们送回原巢，避免无限守尸
function secureSpawnAfterRespawn(state, p) {
  if (!state || !p) return;
  clearEnemyAggroForPlayer(state, p.id);
  const sp = state.spawn || { x: p.x, y: p.y };
  const otherNear = Object.values(state.players || {}).some(q => q && q.id !== p.id && !q.dead && q.online !== false && dist(q.x, q.y, sp.x, sp.y) < 14);
  if (otherNear) return;
  for (const en of state.enemies || []) {
    if (!en || dist(en.x, en.y, sp.x, sp.y) > 12) continue;
    let nx = Number.isFinite(en.nestX) ? en.nestX : sp.x + 24;
    let ny = Number.isFinite(en.nestY) ? en.nestY : sp.y;
    if (dist(nx, ny, sp.x, sp.y) < AGGRO_RADIUS + 4) {
      let ang = Math.atan2(ny - sp.y, nx - sp.x);
      if (!Number.isFinite(ang)) ang = 0;
      nx = clamp(sp.x + Math.cos(ang) * (AGGRO_RADIUS + 6), 1, W - 2);
      ny = clamp(sp.y + Math.sin(ang) * (AGGRO_RADIUS + 6), 1, H - 2);
      en.nestX = nx; en.nestY = ny; // 原巢离出生点太近时，把它送回更远的巢位，避免它走回警戒圈再次守尸
    }
    en.x = nx; en.y = ny; en.agg = null; en.cd = Math.max(en.cd || 0, 1.2);
  }
  if (Array.isArray(state.acidShots)) state.acidShots = state.acidShots.filter(s => s && s.targetP !== p.id);
}
function damagePlayer(state, p, dmg, events, kind = 'physical') {
  if (!p || p.dead || state.creative) return;
  if ((p.spawnGuard || 0) > 0) return;
  // 能量护盾先吸收伤害，每吸收 1 点伤害消耗 1 点护盾
  if (p.equipGrid && p.equipGrid.shield > 0) {
    const absorbed = Math.min(p.equipGrid.shield, dmg);
    p.equipGrid.shield -= absorbed;
    dmg -= absorbed;
    if (dmg <= 0.01) { p.lastDamage = state.time; return; }
  }
  const armor = p.armor ? ITEMS[p.armor]?.armor?.[kind] : null;
  if (armor) dmg = Math.max(1, (dmg - (armor.decrease || 0)) * (1 - (armor.percent || 0) / 100));
  dmg = Math.max(0, Math.round(dmg));
  p.hp = Math.max(0, p.hp - dmg); p.lastDamage = state.time;
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true; p.respawn = 3; p.cooldown = 0.3; p.firing = 0;
    p.reloadLeft = 0; p.reloadTotal = 0; p.reloadMagId = null;
    clearEnemyAggroForPlayer(state, p.id);
    dropPlayerLootToTombstone(state, p);
    events.push({ type: 'player-dead', id: p.id, name: p.name });
    events.push({ type: 'sfx', name: 'hurt' });
  }
}
function destroyStructure(state, e, events) {
  if (!e || e.ghost) return;
  const dc = entityCenter(e);
  events.push({ type: 'explosion', x: dc.x, y: dc.y, color: '#ff9a4a', ttl: 0.4 });
  const def = BUILDINGS[e.type];
  const leaveGhost = !!def && !def.ruin && !def.vehicle && e.type !== 'train' &&
    !!getTechMods(state).flags['create-ghost-on-entity-death'];
  const copy = leaveGhost ? { x: e.x, y: e.y, dir: e.dir, type: e.type, recipe: e.recipe } : null;
  removeEntityById(state, e.id);
  // 建设机器人科技「create-ghost-on-entity-death」：被虫族摧毁的建筑留下幽灵，机器人可自动重建
  if (copy && !entityAt(state, copy.x, copy.y)) {
    const g = addEntity(state, copy.type, copy.x, copy.y, copy.dir, { ghost: true, recipe: copy.recipe });
    if (g) events.push({ type: 'ring', x: g.x + 0.5, y: g.y + 0.5, ttl: 0.4, color: '#f1c45a' });
  }
}
// ── 虫族寻路：八方向 A* + 视线平滑 + 卡死重算 ─────────────────
// 以前虫子只按直线方向走，撞上悬崖、湖水或建筑后靠单轴滑动，遇到凹形障碍就会原地卡住。
// 现在为每只虫子缓存一条寻路路径，定期或卡住时重算，并允许斜向沿路径绕开障碍。
const ENEMY_NAV = new WeakMap();
const PF_SIZE = W * H;
const pfStamp = new Int32Array(PF_SIZE);
const pfClosed = new Int32Array(PF_SIZE);
const pfParent = new Int32Array(PF_SIZE);
const pfG = new Float32Array(PF_SIZE);
const pfF = new Float32Array(PF_SIZE);
let pfGen = 0;
const PF_DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, 1.41421356], [1, -1, 1.41421356], [-1, 1, 1.41421356], [-1, -1, 1.41421356]
];
function enemyNavBlocked(state, x, y, allowEntityId) {
  if (!inMap(x, y)) return true;
  if (isBlockedTerrain(state.map.terrain[IDX(x, y)])) return true;
  const eid = state._tileMap ? state._tileMap.get(IDX(x, y)) : null;
  if (eid && eid !== allowEntityId) {
    const e = state.entities[eid];
    // 建筑会挡住虫子的去路；铁轨、列车、幽灵蓝图、遗址和墓碑不挡路
    if (e && !e.ghost && e.type !== 'rail' && e.type !== 'train' && !BUILDINGS[e.type]?.ruin && !BUILDINGS[e.type]?.tombstone) return true;
  }
  return false;
}
function nearestEnemyStandTile(state, gx, gy, allowEntityId) {
  if (!enemyNavBlocked(state, gx, gy, allowEntityId)) return { x: gx, y: gy };
  // 目标格被挡住时，找最近的可站立格作为路径终点
  for (let r = 1; r <= 8; r++) {
    let best = null, bestD = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = gx + dx, y = gy + dy;
      if (enemyNavBlocked(state, x, y, allowEntityId)) continue;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = { x, y }; }
    }
    if (best) return best;
  }
  return null;
}
function findEnemyPath(state, sx, sy, gx, gy, allowEntityId) {
  if (sx === gx && sy === gy) return [];
  if (pfGen > 2000000000) { pfStamp.fill(0); pfClosed.fill(0); pfGen = 0; }
  const gen = ++pfGen;
  const start = IDX(sx, sy), goal = IDX(gx, gy);
  const heap = [];
  const push = i => {
    heap.push(i); let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (pfF[heap[p]] <= pfF[heap[k]]) break;
      const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let k = 0;
      for (;;) {
        const l = k * 2 + 1, r = l + 1; let m = k;
        if (l < heap.length && pfF[heap[l]] < pfF[heap[m]]) m = l;
        if (r < heap.length && pfF[heap[r]] < pfF[heap[m]]) m = r;
        if (m === k) break;
        const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m;
      }
    }
    return top;
  };
  pfStamp[start] = gen; pfClosed[start] = 0; pfG[start] = 0; pfParent[start] = -1; pfF[start] = 0;
  push(start);
  let expanded = 0, found = false;
  while (heap.length && expanded < 9000) {
    const cur = pop();
    if (pfClosed[cur] === gen) continue;
    pfClosed[cur] = gen; expanded++;
    if (cur === goal) { found = true; break; }
    const cx = cur % W, cy = (cur / W) | 0;
    for (const [dx, dy, cost] of PF_DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = IDX(nx, ny);
      if (pfClosed[ni] === gen) continue;
      if (enemyNavBlocked(state, nx, ny, allowEntityId)) continue;
      // 斜向走时不允许从两个障碍的夹缝里穿过去
      if (dx !== 0 && dy !== 0) {
        if (enemyNavBlocked(state, cx + dx, cy, allowEntityId) || enemyNavBlocked(state, cx, cy + dy, allowEntityId)) continue;
      }
      const ng = pfG[cur] + cost;
      if (pfStamp[ni] !== gen || ng < pfG[ni] - 1e-6) {
        pfStamp[ni] = gen; pfG[ni] = ng; pfParent[ni] = cur;
        const adx = Math.abs(nx - gx), ady = Math.abs(ny - gy);
        pfF[ni] = ng + Math.max(adx, ady) + 0.41421356 * Math.min(adx, ady);
        push(ni);
      }
    }
  }
  if (!found) return null;
  const path = []; let cur = goal, guard = 0;
  while (cur !== start && cur !== -1 && guard++ < PF_SIZE) { path.push(cur); cur = pfParent[cur]; }
  path.reverse();
  return path;
}
function enemyLineClear(state, x0, y0, x1, y1, allowEntityId) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(d / 0.22));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    if (enemyNavBlocked(state, Math.floor(x), Math.floor(y), allowEntityId)) return false;
  }
  return true;
}
function enemyNavFor(en) {
  let c = ENEMY_NAV.get(en);
  if (!c) {
    c = { path: null, idx: 0, goalPX: NaN, goalPY: NaN, goalId: null, nextRepath: 0, stuck: 0 };
    ENEMY_NAV.set(en, c);
  }
  return c;
}
function moveEnemyToward(state, en, tx, ty, dt, allowEntityId = null) {
  if (!(dt > 0)) return;
  const c = enemyNavFor(en);
  const now = state.time;
  const gx = Math.floor(tx), gy = Math.floor(ty);
  const stand = nearestEnemyStandTile(state, gx, gy, allowEntityId);
  if (!stand) return;
  const goalMoved = !Number.isFinite(c.goalPX) || Math.hypot(tx - c.goalPX, ty - c.goalPY) > 1.6 || c.goalId !== (allowEntityId || null);
  if (!c.path || now >= c.nextRepath || goalMoved) {
    const raw = findEnemyPath(state, Math.floor(en.x), Math.floor(en.y), stand.x, stand.y, allowEntityId);
    c.path = raw || [];
    c.idx = 0; c.goalPX = tx; c.goalPY = ty; c.goalId = allowEntityId || null;
    c.nextRepath = now + 0.45 + ((en.id * 13) % 7) * 0.04;
    c.stuck = 0;
  }
  // 跳过已经到达的路径点
  while (c.idx < c.path.length) {
    const ti = c.path[c.idx], px = (ti % W) + 0.5, py = ((ti / W) | 0) + 0.5;
    if (Math.hypot(px - en.x, py - en.y) < 0.42) c.idx++; else break;
  }
  let wx = tx, wy = ty;
  if (c.idx < c.path.length) {
    // 视线平滑：前方几个路径点只要直线可走就直接抄近路，走起来更自然
    let pick = c.idx;
    const maxLook = Math.min(c.path.length - 1, c.idx + 5);
    for (let k = maxLook; k > c.idx; k--) {
      const ti = c.path[k], px = (ti % W) + 0.5, py = ((ti / W) | 0) + 0.5;
      if (enemyLineClear(state, en.x, en.y, px, py, allowEntityId)) { pick = k; break; }
    }
    const ti = c.path[pick];
    wx = (ti % W) + 0.5; wy = ((ti / W) | 0) + 0.5;
  }
  let dx = wx - en.x, dy = wy - en.y, d = Math.hypot(dx, dy);
  if (d < 0.03 && c.idx < c.path.length) { c.idx++; return; }
  if (d < 0.001) { dx = tx - en.x; dy = ty - en.y; d = Math.hypot(dx, dy) || 1; }
  const step = Math.min(en.speed * dt, d);
  en.dir = Math.atan2(dy, dx);
  const ox = en.x, oy = en.y;
  const nx = ox + dx / d * step, ny = oy + dy / d * step;
  let moved = false;
  if (!enemyNavBlocked(state, Math.floor(nx), Math.floor(ny), allowEntityId)) { en.x = nx; en.y = ny; moved = true; }
  else if (!enemyNavBlocked(state, Math.floor(nx), Math.floor(oy), allowEntityId)) { en.x = nx; moved = true; }
  else if (!enemyNavBlocked(state, Math.floor(ox), Math.floor(ny), allowEntityId)) { en.y = ny; moved = true; }
  const actual = Math.hypot(en.x - ox, en.y - oy);
  if (!moved || actual < step * 0.2) {
    c.stuck += dt;
    if (c.stuck > 0.18) {
      // 被新放下的建筑挡住或卡在拐角：横向侧移一步并尽快重算路径
      const side = ((en.id + Math.floor(now * 2)) & 1) ? 1 : -1;
      const sx2 = ox - dy / d * step * side, sy2 = oy + dx / d * step * side;
      if (!enemyNavBlocked(state, Math.floor(sx2), Math.floor(sy2), allowEntityId)) { en.x = sx2; en.y = sy2; }
      c.path = []; c.nextRepath = now + 0.28; c.stuck = 0;
    }
  } else {
    c.stuck = Math.max(0, c.stuck - dt * 0.5);
  }
}
function fireAcidShot(state, en, hitX, hitY, targetPId, targetEId, events) {
  if (!Array.isArray(state.acidShots)) state.acidShots = [];
  if (!state.nextShotId) state.nextShotId = 1;
  const spec = enemySpec(en.kind, en.tier || 0);
  const isWorm = en.kind === 'worm';
  const dmg = Number.isFinite(en.damage) ? en.damage : spec.damage;
  const radius = Number.isFinite(en.radius) ? en.radius : spec.radius;
  const puddleDps = Number.isFinite(en.puddleDps) ? en.puddleDps : spec.puddleDps;
  const slow = Number.isFinite(en.slow) ? en.slow : spec.slow;
  state.acidShots.push({
    id: state.nextShotId++, x: en.x, y: en.y, sx: en.x, sy: en.y, tx: hitX, ty: hitY,
    speed: isWorm ? 7.5 : 5.2, ttl: isWorm ? 8 : 3.2, dmg, targetP: targetPId, targetE: targetEId,
    radius, puddleDps, slow, sourceKind: en.kind, tier: en.tier || 0
  });
  events.push({ type: 'spit', x: en.x, y: en.y, tx: hitX, ty: hitY });
  events.push({ type: 'sfx', name: 'spit', x: en.x, y: en.y });
}
function updateSpitter(state, en, players, dt, events) {
  const spec = enemySpec('spitter', en.tier || 0);
  const spitRange = en.range || spec.range;
  const spitCd = en.attackCd || spec.cooldown;
  const minKeep = en.minKeep || spec.minKeep;
  if (en.muster && !en.agg) {
    const rx = Number.isFinite(en.rallyX) ? en.rallyX : en.nestX, ry = Number.isFinite(en.rallyY) ? en.rallyY : en.nestY;
    if (dist(en.x, en.y, rx, ry) > 0.45) moveEnemyToward(state, en, rx, ry, dt, null);
    return;
  }
  let targetP = null, bd = 1e9;
  for (const p of players) { if (p.dead) continue; const d = dist(p.x, p.y, en.x, en.y); if (d < bd) { bd = d; targetP = p; } }
  let targetE = null, ed = 40;
  if ((!targetP || (bd >= AGGRO_RADIUS && en.agg !== targetP.id)) && pollutionAt(state, en.x, en.y) > 0) {
    const pe = nearestPolluterFor(state, en.x, en.y, 40);
    if (pe) { targetE = pe; const pc = entityCenter(pe); ed = dist(pc.x, pc.y, en.x, en.y); }
  }
  let moveX = null, moveY = null, fire = false, hitX = 0, hitY = 0, targetPId = null, targetEId = null;
  if (targetP && (bd < AGGRO_RADIUS || en.agg === targetP.id)) {
    targetPId = targetP.id; hitX = targetP.x; hitY = targetP.y;
    if (bd <= spitRange) fire = true;
    if (bd > spitRange) { moveX = targetP.x; moveY = targetP.y; }
    else if (bd < minKeep) { moveX = en.x - (targetP.x - en.x) * 2; moveY = en.y - (targetP.y - en.y) * 2; }
    else { en.dir = Math.atan2(targetP.y - en.y, targetP.x - en.x); }
  } else if (targetE) {
    const tc = entityCenter(targetE);
    targetEId = targetE.id; hitX = tc.x; hitY = tc.y;
    if (ed <= spitRange) fire = true;
    if (ed > spitRange) { moveX = tc.x; moveY = tc.y; }
    else if (ed < Math.max(2.6, minKeep - 0.8)) { moveX = en.x - (tc.x - en.x) * 2; moveY = en.y - (tc.y - en.y) * 2; }
    else { en.dir = Math.atan2(tc.y - en.y, tc.x - en.x); }
  } else {
    moveX = en.nestX + Math.sin(state.time * 0.5 + en.id) * 2.5;
    moveY = en.nestY + Math.cos(state.time * 0.4 + en.id) * 2.5;
  }
  if (fire && en.cd <= 0) {
    en.cd = spitCd;
    fireAcidShot(state, en, hitX, hitY, targetPId, targetEId, events);
  }
  if (moveX != null) {
    moveEnemyToward(state, en, moveX, moveY, dt, targetEId || null);
  }
}
// 沙虫索敌用 16×16 空间桶（每 tick 首次需要时构建一次）：避免每只沙虫都全量扫描所有建筑，大基地里会退化成 O(沙虫×建筑)
const WORM_BUCKET_CELL = 16, WORM_BUCKET_MARGIN = 8;
let _wormBucketState = null, _wormBucketTime = -1, _wormBucketMap = null;
function getWormTargetBuckets(state) {
  if (_wormBucketState === state && _wormBucketTime === state.time && _wormBucketMap) return _wormBucketMap;
  const map = new Map();
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost || e.type === 'train' || e.type === 'rail' || BUILDINGS[e.type]?.ruin || BUILDINGS[e.type]?.tombstone) continue;
    const c = entityCenter(e);
    const k = Math.floor(c.x / WORM_BUCKET_CELL) * 1024 + Math.floor(c.y / WORM_BUCKET_CELL);
    let arr = map.get(k);
    if (!arr) { arr = []; map.set(k, arr); }
    arr.push(e);
  }
  _wormBucketState = state; _wormBucketTime = state.time; _wormBucketMap = map;
  return map;
}
function findWormBuildingTarget(state, wx, wy, range) {
  const buckets = getWormTargetBuckets(state);
  const reach = range + WORM_BUCKET_MARGIN;
  const cx0 = Math.floor((wx - reach) / WORM_BUCKET_CELL), cx1 = Math.floor((wx + reach) / WORM_BUCKET_CELL);
  const cy0 = Math.floor((wy - reach) / WORM_BUCKET_CELL), cy1 = Math.floor((wy + reach) / WORM_BUCKET_CELL);
  let best = null, bestD = range;
  for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
    const arr = buckets.get(cx * 1024 + cy);
    if (!arr) continue;
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      const d = distanceToEntity(e, wx, wy);
      if (d <= bestD) { bestD = d; best = e; }
    }
  }
  return best;
}
function updateWorm(state, w, players, dt, events) {
  const spec = enemySpec('worm', w.tier || 0);
  const range = w.range || spec.range;
  let targetP = null, bd = range;
  for (const p of players) {
    if (p.dead) continue;
    const d = dist(p.x, p.y, w.x, w.y);
    if (d <= bd) { bd = d; targetP = p; }
  }
  let targetE = null;
  if (!targetP) targetE = findWormBuildingTarget(state, w.x, w.y, range);
  let hitX = 0, hitY = 0, targetPId = null, targetEId = null;
  if (targetP) { hitX = targetP.x; hitY = targetP.y; targetPId = targetP.id; }
  else if (targetE) { const tc = entityCenter(targetE); hitX = tc.x; hitY = tc.y; targetEId = targetE.id; }
  else return;
  w.dir = Math.atan2(hitY - w.y, hitX - w.x);
  if (w.cd <= 0) {
    w.cd = w.attackCd || spec.cooldown;
    fireAcidShot(state, w, hitX, hitY, targetPId, targetEId, events);
  }
}
function impactAcid(state, s, events) {
  events.push({ type: 'acid-splash', x: s.tx, y: s.ty });
  events.push({ type: 'sfx', name: 'splat', x: s.tx, y: s.ty });
  const radius = Math.max(0.85, Number.isFinite(s.radius) ? s.radius : 0.95);
  const hits = new Set();
  // 原版酸液弹：落点范围内所有玩家/载具结算酸液伤害（可走出预警圈躲避）
  for (const pid in state.players) {
    const p = state.players[pid];
    if (!p || p.dead || p.online === false || hits.has(pid)) continue;
    if (dist(p.x, p.y, s.tx, s.ty) <= radius) {
      damagePlayer(state, p, s.dmg, events, 'acid'); hits.add(pid);
    }
  }
  // 落点范围内的建筑受到酸液伤害；建筑不会留下酸液滩
  const hitStruct = new Set();
  const hitOne = e => {
    if (!e || e.ghost || e._removed || e.type === 'train' || e.type === 'rail' || BUILDINGS[e.type]?.tombstone || hitStruct.has(e.id)) return;
    const d = distanceToEntity(e, s.tx, s.ty);
    if (d > radius + 0.55) return;
    e.hp -= s.dmg; hitStruct.add(e.id);
    events.push({ type: 'acid-hit', x: s.tx, y: s.ty, id: e.id });
    if (e.hp <= 0) destroyStructure(state, e, events);
  };
  if (s.targetE) hitOne(state.entities[s.targetE]);
  const x0 = Math.max(0, Math.floor(s.tx - radius - 1)), x1 = Math.min(W - 1, Math.ceil(s.tx + radius + 1));
  const y0 = Math.max(0, Math.floor(s.ty - radius - 1)), y1 = Math.min(H - 1, Math.ceil(s.ty + radius + 1));
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) hitOne(entityAt(state, tx, ty));
  // 原版酸液弹会在地面留下持续伤害并减速的酸液滩
  if ((s.puddleDps || 0) > 0) {
    if (!Array.isArray(state.acidPuddles)) state.acidPuddles = [];
    if (!state.nextShotId) state.nextShotId = 1;
    state.acidPuddles.push({
      id: state.nextShotId++, x: s.tx, y: s.ty, radius: Math.max(0.7, radius * 0.72),
      dps: s.puddleDps, slow: Number.isFinite(s.slow) ? s.slow : 0.6,
      ttl: 32, nextHit: 1.0, sourceKind: s.sourceKind || 'spitter', tier: s.tier || 0
    });
    if (state.acidPuddles.length > 48) state.acidPuddles.splice(0, state.acidPuddles.length - 48);
  }
}
function updateAcidPuddles(state, dt, events) {
  if (!Array.isArray(state.acidPuddles)) { state.acidPuddles = []; return; }
  for (let i = state.acidPuddles.length - 1; i >= 0; i--) {
    const p = state.acidPuddles[i];
    p.ttl -= dt; p.nextHit = (p.nextHit ?? 0.5) - dt;
    if (p.ttl <= 0) { state.acidPuddles.splice(i, 1); continue; }
    if (p.nextHit > 0) continue;
    p.nextHit = 0.5;
    const hit = Math.max(1, Math.round((p.dps || 1) * 0.5));
    for (const pid in state.players) {
      const pl = state.players[pid];
      if (!pl || pl.dead || pl.online === false) continue;
      if (dist(pl.x, pl.y, p.x, p.y) <= p.radius) {
        damagePlayer(state, pl, hit, events, 'acid');
        const prevSlow = pl.slowUntil && state.time < pl.slowUntil ? (pl.slowFactor || 1) : 1;
        pl.slowFactor = Math.min(prevSlow, p.slow || 0.6);
        pl.slowUntil = state.time + 0.7;
      }
    }
  }
}
function updateAcidShots(state, dt, events) {
  if (!Array.isArray(state.acidShots)) { state.acidShots = []; return; }
  for (let i = state.acidShots.length - 1; i >= 0; i--) {
    const s = state.acidShots[i];
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy);
    const step = s.speed * dt;
    s.ttl -= dt;
    if (d <= step || s.ttl <= 0) {
      state.acidShots.splice(i, 1);
      impactAcid(state, s, events);
    } else {
      s.x += dx / d * step; s.y += dy / d * step;
    }
  }
}
// 胶囊召唤的跟随无人机：围着主人飞行，自动攻击附近虫子
function updateFollowers(state, dt, events) {
  if (!Array.isArray(state.followers) || !state.followers.length) return;
  for (let i = state.followers.length - 1; i >= 0; i--) {
    const f = state.followers[i];
    f.ttl -= dt; f.cd = Math.max(0, (f.cd || 0) - dt);
    const owner = state.players[f.ownerId];
    if (f.ttl <= 0 || !owner || owner.dead) { state.followers.splice(i, 1); continue; }
    const ang = state.time * 2 + f.id;
    const tx = owner.x + Math.cos(ang) * 1.5, ty = owner.y + Math.sin(ang) * 1.5;
    f.x += (tx - f.x) * Math.min(1, dt * 5); f.y += (ty - f.y) * Math.min(1, dt * 5);
    if (f.cd > 0) continue;
    let best = null, bd = 9;
    for (const en of allCombatTargets(state)) { const d = dist(en.x, en.y, f.x, f.y); if (d < bd) { bd = d; best = en; } }
    if (!best) continue;
    f.cd = 0.5;
    const dmg = f.kind === 'destroyer' ? 28 : (f.kind === 'distractor' ? 8 : 12);
    events.push({ type: 'shot', x1: f.x, y1: f.y, x2: best.x, y2: best.y, color: f.kind === 'distractor' ? '#7fd0ff' : '#ffe28a' });
    hurtEnemy(state, best, dmg, f.ownerId, events, 'physical');
  }
}
function nearestPolluterFor(state, x, y, maxDist = 40) {
  let best = null, bd = maxDist;
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost || !e.working || pollutionPerMinute(e.type) <= 0) continue;
    const d = distanceToEntity(e, x, y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
// 虫巢按原版污染成本把虫子编入进攻队；污染吸收量满 3 倍最贵兵种成本后停止继续吸收
function updateNestPollutionMustering(state, grid) {
  if (!Array.isArray(state.nests) || !state.nests.length) return;
  const alivePlayers = Object.values(state.players || {}).filter(p => p && !p.dead && p.online !== false);
  const targetP = alivePlayers[0] || null;
  if (!targetP) return;
  const evo = state.evolution || 0;
  const threshold = 3 * maxSpawnableCost(evo);
  const presetChance = MAP_PRESETS[state.preset]?.spitter ?? 0.18;
  for (const nest of state.nests) {
    if (!nest || nest.hp <= 0) continue;
    nest.absorbed = Math.max(0, Number(nest.absorbed) || 0);
    const idx = pollutionChunkIndexAt(nest.x, nest.y);
    let chunkV = grid[idx] || 0;
    if (chunkV > 0 && nest.absorbed < threshold) {
      const want = chunkV > 20 ? 20 + 0.01 * chunkV : threshold;
      const take = Math.min(chunkV, want, Math.max(0, threshold - nest.absorbed));
      if (take > 0) { grid[idx] = Math.max(0, chunkV - take); nest.absorbed += take; }
    }
    let guard = 0;
    while (nest.absorbed >= 4 && guard < 4) {
      guard++;
      const chance = clamp(presetChance + evo * 0.35, 0.1, 0.75);
      const kind = Math.random() < chance ? 'spitter' : 'biter';
      const tier = chooseEnemyTier(kind, evo);
      const cost = attackCostFor(kind, tier);
      if (nest.absorbed < cost) break;
      let pick = null, pd = 1e9;
      for (const en of state.enemies || []) {
        if (!en || en.hp <= 0 || en.kind !== kind || en.agg || en.muster) continue;
        const d = dist(en.x, en.y, nest.x + 0.5, nest.y + 0.5);
        if (d <= 12 && d < pd) { pd = d; pick = en; }
      }
      if (!pick) {
        if ((state.enemies?.length || 0) >= MAX_ENEMIES) break;
        const sx = nest.x + 0.5 + (Math.random() - 0.5), sy = nest.y + 0.5 + (Math.random() - 0.5);
        pick = kind === 'spitter' ? spawnSpitter(state, sx, sy, null, tier) : spawnBiter(state, sx, sy, null, tier);
        if (!state.enemies.includes(pick)) state.enemies.push(pick);
      }
      nest.absorbed -= cost;
      pick.muster = true;
      pick.musterSince = state.time;
      pick.musterNest = nest.id;
      pick.nestX = nest.x; pick.nestY = nest.y;
      pick.rallyX = nest.x + 0.5 + (((pick.id || 0) % 5) - 2) * 0.55;
      pick.rallyY = nest.y + 0.5 + ((Math.floor((pick.id || 0) / 5) % 5) - 2) * 0.55;
      pick.agg = null; pick.aggro = null;
    }
  }
}
function updateCombat(state, dt, events) {
  // 地雷：有虫子靠近就引爆（按实体版本缓存地雷列表，无地雷时不再每 tick 全量扫描）
  const mineList = getTypeList(state, 'mines', e => !!BUILDINGS[e.type]?.mine);
  for (let mi = 0; mi < mineList.length; mi++) {
    const m = mineList[mi];
    if (!m || m.ghost || m._removed) continue;
    const spec = BUILDINGS[m.type].mine;
    const near = allCombatTargets(state).find(en => dist(en.x, en.y, m.x + 0.5, m.y + 0.5) <= 1.25);
    if (!near) continue;
    for (const en of allCombatTargets(state)) if (dist(en.x, en.y, m.x + 0.5, m.y + 0.5) <= spec.splash) hurtEnemy(state, en, spec.damage, null, events, 'explosion');
    events.push({ type: 'explosion', x: m.x + 0.5, y: m.y + 0.5, color: '#ffb04a', ttl: 0.45 });
    events.push({ type: 'sfx', name: 'explosion' });
    removeEntityById(state, m.id);
  }
  if (!Array.isArray(state.acidShots)) state.acidShots = [];
  if (!Array.isArray(state.worms)) state.worms = [];
  if (!Array.isArray(state.acidPuddles)) state.acidPuddles = [];
  if (!state.nextShotId) state.nextShotId = 1;
  if (state.spitterAcc === undefined) state.spitterAcc = 0;
  // 污染与进化：按原版 32×32 区块污染云计算
  const pollGrid = ensurePollutionGrid(state);
  let pollRate = 0; // 每秒“产生”的污染总量（用于进化度，不受扩散/吸收影响）
  for (const id in state.entities) {
    const e = state.entities[id];
    if (!e || e.ghost || !e.working) continue;
    const perMin = pollutionPerMinute(e.type);
    if (perMin <= 0) continue;
    const pps = perMin / 60;
    pollRate += pps;
    const _pc = entityCenter(e);
    pollGrid[pollutionChunkIndexAt(_pc.x, _pc.y)] += pps * dt;
  }
  state.pollutionRate = pollRate;
  state.pollTimer = (state.pollTimer || 0) + dt;
  const pollStepSec = 64 / 60;
  let pollSteps = 0;
  while (state.pollTimer >= pollStepSec && pollSteps < 12) {
    state.pollTimer -= pollStepSec; pollSteps++;
    spreadPollutionChunks(state, pollGrid, pollStepSec);
    if (!state.noEnemies) updateNestPollutionMustering(state, pollGrid);
  }
  if (pollSteps >= 12) state.pollTimer = 0;
  let totalPollution = 0;
  for (let i = 0; i < pollGrid.length; i++) totalPollution += pollGrid[i];
  state.pollution = totalPollution;
  const presetCfg = MAP_PRESETS[state.preset] || MAP_PRESETS.standard;
  // 原版默认进化来源：时间 0.000004/秒、污染 0.0000009/单位（仅按产生量）、摧毁虫巢 0.002/座；
  // 总进化按 total/(1+total) 压缩，因此边际增量乘以 (1 - 当前进化度)²。
  const genEnemy = state.gen?.enemy;
  const evoTime = 0.000004 * (presetCfg.evoMult ?? 1) * (genEnemy?.evoTime ?? 1);
  const evoPoll = pollRate * 0.0000009 * (presetCfg.pollutionEvoMult ?? 1) * (genEnemy?.evoPollution ?? 1);
  const evoDelta = dt * evoTime + dt * evoPoll;
  const evoLeft = 1 - (state.evolution || 0);
  state.evolution = clamp((state.evolution || 0) + evoDelta * evoLeft * evoLeft, 0, 1);

  // 无怪模式：不保留虫巢、虫族和酸液弹，也不进行孵化/进攻判定
  if (state.noEnemies) {
    if (state.nests?.length) state.nests = [];
    if (state.enemies?.length) state.enemies = [];
    if (state.worms?.length) state.worms = [];
    if (state.acidShots?.length) state.acidShots = [];
    if (state.acidPuddles?.length) state.acidPuddles = [];
  } else {
  // 虫巢孵化（按原版 biter-spawner：冷却 360→150 tick，即 6→2.5 秒，无污染/开局免战限制，每巢最多 7 只）
  state.nestTimer -= dt;
  if (state.nestTimer <= 0) {
    state.nestTimer = 2.5;
    for (const nest of state.nests) {
      nest.cooldown -= 2.5;
      if (nest.cooldown > 0 || state.enemies.length >= MAX_ENEMIES) continue;
      const room = nestSpawnRoom(state, nest.x, nest.y);
      if (room <= 0) continue;
      // 进化度越高冷却越短：6 秒 → 2.5 秒
      nest.cooldown = Math.max(2.5, 6 - state.evolution * 3.5);
      const en = spawnWaveEnemy(state, nest.x + (Math.random() - 0.5) * 1.5, nest.y + (Math.random() - 0.5) * 1.5, null);
      en.nestX = nest.x; en.nestY = nest.y;
    }
  }
  // 原版有组织进攻：已编入进攻队的虫子在 1～10 分钟随机周期后出发
  state.attackTimer -= dt;
  if (state.attackTimer <= 0) {
    if (genEnemy?.attacks === false) { state.attackTimer = 1e9; }
    else {
    const alivePlayers = Object.values(state.players).filter(p => !p.dead && p.online !== false);
    const targetP = alivePlayers[0] || null;
    const mustered = (state.enemies || []).filter(en => en && en.hp > 0 && en.muster && !en.agg);
    let count = 0, spitterCount = 0;
    if (targetP && mustered.length) {
      for (const en of mustered) {
        en.muster = false; en.agg = targetP.id; en.aggro = targetP.id; en.alert = true;
        count++; if (en.kind === 'spitter') spitterCount++;
      }
      events.push({ type: 'toast-all', text: `虫族从巢穴出动，${count} 只虫子正在逼近${spitterCount ? `（含 ${spitterCount} 只喷吐虫）` : ''}！` });
      events.push({ type: 'sfx', name: 'alert' });
    }
    const iv = (presetCfg.attackInterval ?? 1) * (genEnemy?.attackInterval ?? 1);
    state.attackTimer = genEnemy?.attacks === false ? 1e9 : (60 + Math.random() * 540) * iv;
    }
  }

  }
  // 炮塔开火（按官方 2.0.77 参数：机枪 18 格/0.1 秒，激光 24 格/0.667 秒/20 伤害，
  // 喷火 30 格/0.2 秒/2.5 格范围/消耗 0.2 原油类流体，火炮 224 格/3.333 秒/半径 4 格 2000 伤害）
  const turretTech = getTechMods(state);
  state.artilleryTargets = Array.isArray(state.artilleryTargets) ? state.artilleryTargets : [];
  const turretList = getTypeList(state, 'turrets', e => !!BUILDINGS[e.type]?.turret);
  for (let ti = 0; ti < turretList.length; ti++) {
    const e = turretList[ti];
    if (!e || e.ghost || e._removed) continue;
    const def = BUILDINGS[e.type];
    const t = def.turret;
    if (!circuitPresetAllows(state, e)) continue;
    e.cd = Math.max(0, (e.cd || 0) - dt);
    const isArtillery = e.type === 'artillery-turret';
    const range = t.range * (isArtillery ? (1 + (turretTech.artilleryRange || 0)) : 1);
    const minR = t.minRange || 0;
    const eCenter = entityCenter(e);
    let target = null, bd = range;
    for (const en of allCombatTargets(state)) {
      const d = dist(en.x, en.y, eCenter.x, eCenter.y);
      if (d >= minR && d <= bd) { bd = d; target = en; }
    }
    // 没有虫子时，火炮炮塔可以轰击射程内的虫巢；喷火炮塔也会烧射程内的虫巢
    let targetNest = null;
    if (!target && (isArtillery || t.flame)) {
      let nbd = range;
      for (const n of state.nests) {
        const d = dist(n.x + 0.5, n.y + 0.5, eCenter.x, eCenter.y);
        if (d >= minR && d <= nbd) { nbd = d; targetNest = n; }
      }
    }
    // 火炮瞄准遥控器放置的目标标记：射程内的火炮炮塔优先向标记开火
    let remoteTarget = null;
    if (isArtillery) {
      for (const mk of state.artilleryTargets) {
        const d = dist(mk.x, mk.y, eCenter.x, eCenter.y);
        if (d >= minR && d <= range) { remoteTarget = mk; break; }
      }
    }
    if ((!target && !targetNest && !remoteTarget) || e.cd > 0) continue;
    if (t.laser) {
      if (!target || (e.sat ?? 0) <= 0.05) continue;
      e.cd = t.cooldown / (1 + (turretTech.gunSpeed.laser || 0));
      const laserDmg = t.damage * (1 + (turretTech.ammoDamage.laser || 0));
      events.push({ type: 'shot', x1: eCenter.x, y1: eCenter.y, x2: target.x, y2: target.y, color: '#66c8ff' });
      events.push({ type: 'sfx', name: 'laser' });
      hurtEnemy(state, target, laserDmg, null, events, 'laser');
    } else if (t.flame) {
      // 喷火炮塔：从流体网络抽取轻油/重油/原油，轻油 1.1 倍、重油 1.05 倍、原油 1 倍伤害
      const fluidOpts = [['light-oil', 1.1], ['heavy-oil', 1.05], ['crude-oil', 1]];
      let picked = null;
      for (const [fl, mult] of fluidOpts) {
        if (fluidNetworkAmount(state, e, fl) >= (t.fluidUse ?? 0.2) - 1e-9) { picked = { fl, mult }; break; }
      }
      if (!picked) continue;
      fluidNetworkTake(state, e, picked.fl, t.fluidUse ?? 0.2);
      e.cd = t.cooldown;
      const tx = target ? target.x : targetNest.x + 0.5, ty = target ? target.y : targetNest.y + 0.5;
      const dmg = (t.damage || 3) * picked.mult
        * (1 + (turretTech.ammoDamage.flamethrower || 0) + (turretTech.turretAttack['flamethrower-turret'] || 0));
      for (const en of allCombatTargets(state)) {
        if (dist(en.x, en.y, tx, ty) <= (t.splash || 2.5)) hurtEnemy(state, en, dmg, null, events, 'fire');
      }
      for (const nest of [...state.nests]) {
        if (dist(nest.x + 0.5, nest.y + 0.5, tx, ty) <= (t.splash || 2.5) + 0.6) nest.hp -= dmg;
      }
      events.push({ type: 'shot', x1: eCenter.x, y1: eCenter.y, x2: tx, y2: ty, color: '#ff9a4a' });
      events.push({ type: 'explosion', x: tx, y: ty, color: '#ff7a2a', ttl: 0.22 });
      events.push({ type: 'sfx', name: 'flame' });
    } else {
      let mag = e.loadedMag;
      if (!mag || !isMagazineItem(mag.type) || (mag.ammo || 0) <= 0) {
        const opts = [t.ammo3, t.ammo2, t.ammo].filter(Boolean);
        const ammo = opts.find(k => (e.inv?.[k] || 0) > 0) || null;
        if (!ammo) continue;
        invRemove(e.inv, ammo, 1);
        mag = { type: ammo, ammo: magazineCapacity(ammo) };
        e.loadedMag = mag;
      }
      mag.ammo -= 1;
      if (mag.ammo <= 0) e.loadedMag = null;
      const ad = ITEMS[mag.type] || {};
      const ammoCat = ad.ammoCat || 'bullet';
      const turretBonus = e.type === 'gun-turret' ? (turretTech.turretAttack['gun-turret'] || 0) : 0;
      e.cd = t.cooldown / (1 + (turretTech.gunSpeed[ammoCat] || 0));
      const tx = remoteTarget ? remoteTarget.x : (target ? target.x : targetNest.x + 0.5);
      const ty = remoteTarget ? remoteTarget.y : (target ? target.y : targetNest.y + 0.5);
      const direct = (ad.damage || t.damage || 5) * (1 + (turretTech.ammoDamage[ammoCat] || 0) + turretBonus);
      const splashR = ad.splash || 0;
      const splashD = ad.splashDamage || 0;
      if (isArtillery) {
        // 火炮弹药：落点半径 4 格内结算 1000 物理 + 1000 爆炸伤害
        for (const en of allCombatTargets(state)) {
          if (dist(en.x, en.y, tx, ty) <= splashR || dist(en.x, en.y, tx, ty) <= 4) {
            hurtEnemy(state, en, direct, null, events, 'explosion');
          }
        }
        for (const nest of [...state.nests]) {
          if (dist(nest.x + 0.5, nest.y + 0.5, tx, ty) <= Math.max(splashR, 4) + 0.6) nest.hp -= direct;
        }
        if (remoteTarget) state.artilleryTargets = state.artilleryTargets.filter(m => m.id !== remoteTarget.id);
        events.push({ type: 'shot', x1: eCenter.x, y1: eCenter.y, x2: tx, y2: ty, color: '#ffb06a' });
        events.push({ type: 'explosion', x: tx, y: ty, color: '#ffb04a', ttl: 0.55 });
        events.push({ type: 'sfx', name: 'explosion' });
      } else {
        // 机枪炮塔：按弹匣的每发伤害结算（普通 5、穿甲 8、铀弹 24），射程 18 格，每秒 10 发
        if (target) {
          events.push({ type: 'shot', x1: eCenter.x, y1: eCenter.y, x2: target.x, y2: target.y, color: '#ffe28a' });
          hurtEnemy(state, target, direct, null, events, 'physical');
        } else if (targetNest) {
          targetNest.hp -= direct;
          events.push({ type: 'shot', x1: eCenter.x, y1: eCenter.y, x2: tx, y2: ty, color: '#ffe28a' });
        }
        events.push({ type: 'sfx', name: 'shoot' });
      }
    }
  }

  // 虫子移动与攻击（按原版等级结算伤害、攻击速度与攻击距离）
  const players = Object.values(state.players).filter(p => !p.dead && p.online !== false);
  for (const en of [...state.enemies]) {
    ensureEnemyFields(en);
    if (en.hp <= 0) { killEnemy(state, en, null, events); continue; }
    en.cd = Math.max(0, en.cd - dt);
    if (en.regen > 0 && en.hp < en.maxHp) en.hp = Math.min(en.maxHp, en.hp + en.regen * dt);
    if (en.kind === 'spitter') { updateSpitter(state, en, players, dt, events); continue; }
    if (en.kind === 'worm') { continue; }
    const spec = enemySpec('biter', en.tier || 0);
    const biteDamage = Number.isFinite(en.damage) ? en.damage : spec.damage;
    const biteCd = Number.isFinite(en.attackCd) ? en.attackCd : spec.cooldown;
    const biteReach = Number.isFinite(en.range) ? en.range : spec.range;
    if (en.muster && !en.agg) {
      const rx = Number.isFinite(en.rallyX) ? en.rallyX : en.nestX, ry = Number.isFinite(en.rallyY) ? en.rallyY : en.nestY;
      if (dist(en.x, en.y, rx, ry) > 0.45) moveEnemyToward(state, en, rx, ry, dt, null);
      continue;
    }
    let targetP = null, bd = 1e9;
    for (const p of players) { if (p.dead) continue; const d = dist(p.x, p.y, en.x, en.y); if (d < bd) { bd = d; targetP = p; } }
    // 贴到建筑旁时优先啃建筑（墙/炮塔等）
    let nearE = null, nd = 1.25;
    for (const id in state.entities) {
      const e = state.entities[id];
      if (!e || e.ghost || e.type === 'train' || BUILDINGS[e.type]?.ruin || BUILDINGS[e.type]?.tombstone) continue;
      const d = distanceToEntity(e, en.x, en.y);
      if (d < nd) { nd = d; nearE = e; }
    }
    if (nearE) {
      if (en.cd <= 0) {
        en.cd = biteCd;
        nearE.hp -= biteDamage;
        const nc = entityCenter(nearE);
        events.push({ type: 'bite', x: en.x, y: en.y, tx: nc.x, ty: nc.y });
        if (nearE.hp <= 0) destroyStructure(state, nearE, events);
      }
      continue;
    }
    // 追击目标：优先玩家；没有近处玩家时转向最近的建筑；都没有时绕着虫巢游荡
    let tx = null, ty = null, chaseEntity = null, chasingPlayer = false;
    if (targetP && (bd < AGGRO_RADIUS || en.agg === targetP.id)) { chasingPlayer = true; tx = targetP.x; ty = targetP.y; }
    else {
      // 原版：不在污染区内的空闲虫子不会主动拆远处的工厂，只在巢穴附近游荡
      if (pollutionAt(state, en.x, en.y) > 0) {
        const pe = nearestPolluterFor(state, en.x, en.y, 40);
        if (pe) { chaseEntity = pe; const pc = entityCenter(pe); tx = pc.x; ty = pc.y; }
      }
      if (tx == null) { tx = en.nestX + Math.sin(state.time * 0.5 + en.id) * 2.5; ty = en.nestY + Math.cos(state.time * 0.4 + en.id) * 2.5; }
    }
    const dx = tx - en.x, dy = ty - en.y;
    const dd = Math.hypot(dx, dy) || 1;
    en.dir = Math.atan2(dy, dx);
    if (dd > biteReach) {
      // 绕开湖水、悬崖和建筑，不再直线撞墙卡住
      moveEnemyToward(state, en, tx, ty, dt, chaseEntity ? chaseEntity.id : null);
    } else if (chaseEntity) {
      if (en.cd <= 0) {
        en.cd = biteCd;
        if (dist(en.x, en.y, tx, ty) <= biteReach + 0.3) {
          chaseEntity.hp -= biteDamage;
          events.push({ type: 'bite', x: en.x, y: en.y, tx, ty });
          if (chaseEntity.hp <= 0) destroyStructure(state, chaseEntity, events);
        }
      }
    } else if (chasingPlayer && targetP && !targetP.dead && dd <= biteReach + 0.15) {
      if (en.cd <= 0) {
        en.cd = biteCd;
        if ((targetP.spawnGuard || 0) > 0) continue;
        damagePlayer(state, targetP, biteDamage, events);
        events.push({ type: 'bite', x: en.x, y: en.y, tx: targetP.x, ty: targetP.y });
        events.push({ type: 'sfx', name: 'hurt' });
      }
    }
  }
  // 沙虫：固定炮台，不追人；射程内先打玩家，否则攻击玩家建筑
  for (const w of [...(state.worms || [])]) {
    ensureEnemyFields(w);
    if (w.hp <= 0) { killEnemy(state, w, null, events); continue; }
    w.cd = Math.max(0, (w.cd || 0) - dt);
    if (w.regen > 0 && w.hp < w.maxHp) w.hp = Math.min(w.maxHp, w.hp + w.regen * dt);
    updateWorm(state, w, players, dt, events);
  }
  // 定期清理远离玩家与建筑的待机虫群，避免长时间游玩后旧存档在虫巢旁无限堆积
  state.enemyPruneTimer = (state.enemyPruneTimer ?? 1) - dt;
  if (state.enemyPruneTimer <= 0) {
    state.enemyPruneTimer = 1;
    pruneIdleEnemyPiles(state);
  }
  // 酸液弹飞行与命中、酸液滩持续伤害
  updateAcidShots(state, dt, events);
  updateAcidPuddles(state, dt, events);
  // 清理血量归零的虫巢（由玩家射击造成）
  for (let i = state.nests.length - 1; i >= 0; i--) {
    const n = state.nests[i];
    if (n.hp <= 0) {
      state.nests.splice(i, 1);
      const evoLeft = 1 - (state.evolution || 0);
      state.evolution = clamp((state.evolution || 0) + 0.002 * (state.gen?.enemy?.evoKill ?? 1) * evoLeft * evoLeft, 0, 1);
      events.push({ type: 'explosion', x: n.x + 0.5, y: n.y + 0.5, color: '#ff7a45', ttl: 0.7 });
      events.push({ type: 'toast-all', text: '一座虫巢被摧毁了！' });
    }
  }
}

// ── 状态导出（给客户端）──────────────────────────────────────
export function exportFullState(state) {
  return {
    ...exportLightState(state),
    map: { terrain: state.map.terrain.slice(), ore: state.map.ore.slice(), oreAmt: state.map.oreAmt.slice() },
    fog: ensureFog(state).slice()
  };
}
export function exportLightState(state) {
  const tasks = ensureTasks(state);
  return {
    version: state.version, seed: state.seed, preset: state.preset || 'standard', noEnemies: !!state.noEnemies, creative: !!state.creative, name: state.name, createdAt: state.createdAt, updatedAt: state.updatedAt,
    ...(state.gen ? { gen: state.gen } : {}),
    time: state.time, dayTime: state.dayTime, w: state.w, h: state.h, spawn: state.spawn,
    entities: state.entities, nextId: state.nextId, players: state.players,
    research: state.research, unlockedRecipes: state.unlockedRecipes,
    nests: state.nests, nextEnemyId: state.nextEnemyId, enemies: state.enemies, worms: state.worms || [], acidShots: state.acidShots || [], acidPuddles: state.acidPuddles || [], bots: state.bots, followers: state.followers || [],
    deathMarkers: state.deathMarkers || [], groundItems: state.groundItems || [],
    circuits: state.circuits, blueprints: state.blueprints, signals: state.signals,
    tasks,
    victory: state.victory, rocketsLaunched: state.rocketsLaunched,
    pollution: state.pollution, pollutionGrid: Array.isArray(state.pollutionGrid) ? state.pollutionGrid.slice() : [], pollutionRate: state.pollutionRate || 0, evolution: state.evolution, attackTimer: state.attackTimer,
    stats: state.stats, chat: state.chat
  };
}
// 网络快照压缩：传送带/地下带/分流器上的物品数量大，用紧凑字符串代替逐件对象并量化位置，客户端收到后还原
const PACK_ITEM_IDS = Object.keys(ITEMS);
const PACK_ITEM_INDEX = new Map(PACK_ITEM_IDS.map((id, i) => [id, i]));
export function packBeltItemsString(items) {
  const parts = new Array(items.length);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const idx = PACK_ITEM_INDEX.get(it.it);
    const n = Math.max(1, Math.round(Number(it.n) || 1));
    const p = Math.round((Number(it.p) || 0) * 1000) / 1000;
    parts[i] = (idx === undefined ? it.it : idx) + ',' + n + ',' + p + ',' + laneOf(it);
  }
  return parts.join(';');
}
export function decodePackedBeltItems(str) {
  if (!str || typeof str !== 'string') return [];
  const out = [];
  for (const part of str.split(';')) {
    if (!part) continue;
    const a = part.split(',');
    const idx = Number(a[0]);
    const it = Number.isInteger(idx) && PACK_ITEM_IDS[idx] !== undefined ? PACK_ITEM_IDS[idx] : a[0];
    out.push({ it, n: Math.max(1, Number(a[1]) || 1), p: Number(a[2]) || 0, l: a[3] === '1' ? 1 : 0 });
  }
  return out;
}
export function packLightState(state) {
  const light = exportLightState(state);
  let packed = null;
  for (const id in state.entities) {
    const e = state.entities[id];
    const def = e && BUILDINGS[e.type];
    if (!def || !(def.belt || def.underground || def.splitter) || !Array.isArray(e.items) || !e.items.length) continue;
    if (!packed) packed = { ...state.entities };
    const copy = { ...e, itemsP: packBeltItemsString(e.items) };
    delete copy.items;
    packed[id] = copy;
  }
  if (packed) light.entities = packed;
  return light;
}
export function unpackLightState(state) {
  if (!state || !state.entities) return state;
  for (const id in state.entities) {
    const e = state.entities[id];
    if (e && typeof e.itemsP === 'string') {
      e.items = decodePackedBeltItems(e.itemsP);
      delete e.itemsP;
    }
  }
  return state;
}

// 网络快照差量器：每个快照只输出发生变化的顶层字段与实体，附带删除列表与序号；
// 首次或客户端主动请求全量时额外生成完整 key 快照。大幅降低大型工厂的带宽、序列化与解析卡顿。
// 实体变化判断用双通道 32 位哈希（不分配字符串），避免每份快照都对全部实体 JSON.stringify 造成主线程卡顿
const _ehDV = new DataView(new ArrayBuffer(8));
const _ehKeyIds = new Map();
let _eh1 = 2166136261 | 0, _eh2 = 0x9e3779b9 | 0;
// 内联混合运算（不再每个字段/字符调用辅助函数，也不做多余的 >>>0 转换——Math.imul 返回的就是 32 位整数），
// 键名用缓存整数代替逐字符哈希；2490 实体签名约 7ms，零字符串分配。
function _ehVal(v) {
  if (v === null) {
    _eh1 = Math.imul(_eh1 ^ 0x6e756c6c, 16777619);
    _eh2 = Math.imul(_eh2 ^ 0x6e756c6c, 2246822519);
    return;
  }
  const t = typeof v;
  if (t === 'number') {
    _eh1 = Math.imul(_eh1 ^ 0x4e554d, 16777619);
    _eh2 = Math.imul(_eh2 ^ 0x4e554d, 2246822519);
    if (Number.isInteger(v) && v >= -2147483648 && v <= 2147483647) {
      const x = v | 0;
      _eh1 = Math.imul(_eh1 ^ x, 16777619);
      _eh2 = Math.imul(_eh2 ^ (x + 0x9e3779b9), 2246822519);
    } else {
      _ehDV.setFloat64(0, v, true);
      const a = _ehDV.getUint32(0, true), b = _ehDV.getUint32(4, true);
      _eh1 = Math.imul(_eh1 ^ a, 16777619);
      _eh2 = Math.imul(_eh2 ^ a, 2246822519);
      _eh1 = Math.imul(_eh1 ^ b, 16777619);
      _eh2 = Math.imul(_eh2 ^ b, 2246822519);
    }
    return;
  }
  if (t === 'string') {
    _eh1 = Math.imul(_eh1 ^ 0x535452, 16777619);
    _eh2 = Math.imul(_eh2 ^ 0x535452, 2246822519);
    _eh1 = Math.imul(_eh1 ^ v.length, 16777619);
    _eh2 = Math.imul(_eh2 ^ v.length, 2246822519);
    for (let i = 0; i < v.length; i++) {
      const c = v.charCodeAt(i);
      _eh1 = Math.imul(_eh1 ^ c, 16777619);
      _eh2 = Math.imul(_eh2 ^ c, 2246822519);
    }
    return;
  }
  if (t === 'boolean') {
    const x = v ? 0x54525545 : 0x46414c53;
    _eh1 = Math.imul(_eh1 ^ x, 16777619);
    _eh2 = Math.imul(_eh2 ^ x, 2246822519);
    return;
  }
  if (t === 'undefined') {
    _eh1 = Math.imul(_eh1 ^ 0x554e4446, 16777619);
    _eh2 = Math.imul(_eh2 ^ 0x554e4446, 2246822519);
    return;
  }
  if (t !== 'object') return;
  if (Array.isArray(v)) {
    _eh1 = Math.imul(_eh1 ^ 0x41525259, 16777619);
    _eh2 = Math.imul(_eh2 ^ 0x41525259, 2246822519);
    _eh1 = Math.imul(_eh1 ^ v.length, 16777619);
    _eh2 = Math.imul(_eh2 ^ v.length, 2246822519);
    for (let i = 0; i < v.length; i++) _ehVal(v[i]);
    return;
  }
  _eh1 = Math.imul(_eh1 ^ 0x4f424a43, 16777619);
  _eh2 = Math.imul(_eh2 ^ 0x4f424a43, 2246822519);
  let n = 0;
  for (const k in v) {
    const val = v[k];
    if (val === undefined) continue;
    let kid = _ehKeyIds.get(k);
    if (kid === undefined) { kid = _ehKeyIds.size + 1; _ehKeyIds.set(k, kid); }
    _eh1 = Math.imul(_eh1 ^ kid, 16777619);
    _eh2 = Math.imul(_eh2 ^ kid, 2246822519);
    _ehVal(val);
    n++;
  }
  _eh1 = Math.imul(_eh1 ^ n, 16777619);
  _eh2 = Math.imul(_eh2 ^ n, 2246822519);
}
export function createLightSnapshotDiffer() {
  let seq = 0;
  let prevFieldStrings = new Map();
  let prevEntH1 = new Map(), prevEntH2 = new Map();
  return {
    get seq() { return seq; },
    reset() { seq = 0; prevFieldStrings = new Map(); prevEntH1 = new Map(); prevEntH2 = new Map(); },
    next(state, opts = {}) {
      const includeFull = !!opts.includeFull;
      seq++;
      const light = exportLightState(state);
      const ents = light.entities || {};
      const entSet = {};
      const entAll = includeFull ? {} : null;
      for (const id in ents) {
        const e = ents[id];
        _eh1 = 2166136261 | 0; _eh2 = 0x9e3779b9 | 0;
        _ehVal(e);
        const h1 = _eh1, h2 = _eh2;
        const old1 = prevEntH1.get(id), old2 = prevEntH2.get(id);
        const changed = old1 !== h1 || old2 !== h2;
        prevEntH1.set(id, h1); prevEntH2.set(id, h2);
        if (!includeFull && !changed) continue;
        let pe = e;
        const def = e && BUILDINGS[e.type];
        if (def && (def.belt || def.underground || def.splitter) && Array.isArray(e.items) && e.items.length) {
          pe = { ...e, itemsP: packBeltItemsString(e.items) };
          delete pe.items;
        }
        if (changed) entSet[id] = pe;
        if (entAll) entAll[id] = pe;
      }
      const del = [];
      for (const id of prevEntH1.keys()) {
        if (!Object.prototype.hasOwnProperty.call(ents, id)) { del.push(id); prevEntH2.delete(id); }
      }
      for (const id of del) prevEntH1.delete(id);
      const fields = {};
      const fieldStrings = new Map();
      const allFields = includeFull ? {} : null;
      for (const k in light) {
        if (k === 'entities') continue;
        const v = light[k];
        const str = JSON.stringify(v);
        fieldStrings.set(k, str);
        if (!prevFieldStrings.has(k) || prevFieldStrings.get(k) !== str) fields[k] = v;
        if (allFields) allFields[k] = v;
      }
      prevFieldStrings = fieldStrings;
      const delta = { t: 'state', seq, base: seq - 1, delta: true, fields, set: entSet, del };
      const full = includeFull ? { t: 'state', seq, key: true, state: { ...allFields, entities: entAll } } : null;
      return { seq, delta, full };
    }
  };
}

// 网络快照二进制编码：字符串表 + 变长整数 + 紧凑对象/数组标签，替代直接发送 JSON 文本。
// 仅用于状态快照消息（含差量 fields/set/del 与全量 state），解码后得到与 JSON 完全等价的对象。
const BIN_MAGIC = [0x53, 0x46, 0x42, 0x31]; // "SFB1"
const _binTE = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const _binTD = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;
const _binDV = new DataView(new ArrayBuffer(8));
const _binU8 = new Uint8Array(_binDV.buffer);
export function isSnapshotBinary(raw) {
  if (!raw) return false;
  let u = raw instanceof Uint8Array ? raw : (raw instanceof ArrayBuffer ? new Uint8Array(raw) : (ArrayBuffer.isView(raw) ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength) : null));
  if (!u || u.length < 4) return false;
  return u[0] === BIN_MAGIC[0] && u[1] === BIN_MAGIC[1] && u[2] === BIN_MAGIC[2] && u[3] === BIN_MAGIC[3];
}
export function encodeSnapshotBinary(value) {
  const strings = [], strMap = new Map();
  // 可扩容 Uint8Array；每个值进入时只做一次内联容量检查，不再为每个字节调用 ensure/writeVar 辅助闭包
  let out = new Uint8Array(128 * 1024), pos = 0, len = out.length;
  const grow = need => {
    let cap = len || 64 * 1024;
    while (cap < pos + need) cap *= 2;
    const nb = new Uint8Array(cap);
    nb.set(out.subarray(0, pos));
    out = nb; len = cap;
  };
  const putVar = n => {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (pos + 8 > len) grow(8);
    while (n >= 0x80) { out[pos++] = (n % 128) | 0x80; n = Math.floor(n / 128); }
    out[pos++] = n;
  };
  const enc = v => {
    if (pos + 16 > len) grow(16);
    if (v === null || v === undefined) { out[pos++] = 0; return; }
    const t = typeof v;
    if (t === 'boolean') { out[pos++] = v ? 2 : 1; return; }
    if (t === 'number') {
      if (Number.isFinite(v) && Number.isInteger(v) && v >= -2147483648 && v <= 2147483647) {
        out[pos++] = 0x10;
        putVar(((v << 1) ^ (v >> 31)) >>> 0);
      } else if (Number.isFinite(v)) {
        out[pos++] = 0x11;
        _binDV.setFloat64(0, v, true);
        out[pos++] = _binU8[0]; out[pos++] = _binU8[1]; out[pos++] = _binU8[2]; out[pos++] = _binU8[3];
        out[pos++] = _binU8[4]; out[pos++] = _binU8[5]; out[pos++] = _binU8[6]; out[pos++] = _binU8[7];
      } else out[pos++] = 0;
      return;
    }
    if (t === 'string') {
      out[pos++] = 0x20;
      let i = strMap.get(v);
      if (i === undefined) { i = strings.length; strings.push(v); strMap.set(v, i); }
      putVar(i);
      return;
    }
    if (Array.isArray(v)) {
      out[pos++] = 0x40; putVar(v.length);
      for (let i = 0; i < v.length; i++) enc(v[i]);
      return;
    }
    if (t === 'object') {
      if (ArrayBuffer.isView(v) && !(v instanceof DataView)) {
        out[pos++] = 0x40; putVar(v.length);
        for (let i = 0; i < v.length; i++) enc(v[i]);
        return;
      }
      let count = 0;
      for (const k in v) { const val = v[k]; if (val !== undefined && typeof val !== 'function') count++; }
      if (pos + 8 > len) grow(8);
      out[pos++] = 0x30; putVar(count);
      for (const k in v) {
        const val = v[k];
        if (val === undefined || typeof val === 'function') continue;
        if (pos + 12 > len) grow(12);
        let i = strMap.get(k);
        if (i === undefined) { i = strings.length; strings.push(k); strMap.set(k, i); }
        putVar(i);
        enc(val);
      }
      return;
    }
    out[pos++] = 0;
  };
  enc(value);
  // 直接写最终头部与字符串表，避免逐段创建临时 Uint8Array 与二次拷贝
  const encodedStrings = new Array(strings.length);
  const varLen = n => { let c = 1; n = Math.max(0, Math.floor(Number(n) || 0)); while (n >= 0x80) { c++; n = Math.floor(n / 128); } return c; };
  let headerSize = 4 + varLen(strings.length) + varLen(pos);
  for (let i = 0; i < strings.length; i++) {
    const b = _binTE ? _binTE.encode(strings[i]) : Buffer.from(strings[i], 'utf8');
    encodedStrings[i] = b;
    headerSize += varLen(b.length) + b.length;
  }
  const res = new Uint8Array(headerSize + pos);
  let p = 0;
  for (let i = 0; i < 4; i++) res[p++] = BIN_MAGIC[i];
  const putVarTo = (n) => {
    n = Math.max(0, Math.floor(Number(n) || 0));
    while (n >= 0x80) { res[p++] = (n % 128) | 0x80; n = Math.floor(n / 128); }
    res[p++] = n;
  };
  putVarTo(strings.length);
  for (let i = 0; i < encodedStrings.length; i++) {
    const b = encodedStrings[i];
    putVarTo(b.length);
    res.set(b, p); p += b.length;
  }
  putVarTo(pos);
  res.set(out.subarray(0, pos), p);
  return res;
}
export function decodeSnapshotBinary(raw) {
  const u = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
  if (!isSnapshotBinary(u)) return null;
  let p = 4;
  const readVar = () => { let n = 0, mul = 1; while (p < u.length) { const b = u[p++]; n += (b & 0x7f) * mul; if (!(b & 0x80)) break; mul *= 128; } return n; };
  const strCount = readVar();
  if (strCount > 1e6) return null;
  const strings = new Array(strCount);
  for (let i = 0; i < strCount; i++) {
    const len = readVar();
    const slice = u.subarray(p, p + len); p += len;
    strings[i] = _binTD ? _binTD.decode(slice) : Buffer.from(slice).toString('utf8');
  }
  readVar(); // value byte length（解码不需要，仅用于结构校验）
  const dec = () => {
    if (p >= u.length) return null;
    const tag = u[p++];
    if (tag === 0) return null;
    if (tag === 1) return false;
    if (tag === 2) return true;
    if (tag === 0x10) { const zz = readVar(); return (zz >>> 1) ^ -(zz & 1); }
    if (tag === 0x11) { for (let i = 0; i < 8; i++) _binDV.setUint8(i, u[p++]); return _binDV.getFloat64(0, true); }
    if (tag === 0x20) return strings[readVar()];
    if (tag === 0x40) { const n = readVar(); const a = new Array(n); for (let i = 0; i < n; i++) a[i] = dec(); return a; }
    if (tag === 0x30) {
      const n = readVar(); const o = {};
      for (let i = 0; i < n; i++) { const k = strings[readVar()]; o[k] = dec(); }
      return o;
    }
    return null;
  };
  return dec();
}

// 供测试使用：直接生成一局游戏并放几个玩家
export function createSoloGame(seed = 1, name = '测试存档', preset = 'standard') {
  const s = createGame(seed, name, preset);
  addPlayer(s, 'p1', '测试员', 0);
  return s;
}
