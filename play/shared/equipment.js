// 官方 Factorio 2.0.77 装备与装备网格参数（来源：base/prototypes/equipment.lua 与护甲网格尺寸）
// 尺寸单位为格（w×h），能量单位为焦耳，功率单位为瓦。
export const EQUIPMENT = {
  'solar-panel-equipment': { w: 1, h: 1, power: 30000, cats: ['armor', 'tank', 'spidertron'] },
  'battery-equipment': { w: 1, h: 2, capacity: 20e6, cats: ['armor', 'tank', 'spidertron'] },
  'battery-mk2-equipment': { w: 1, h: 2, capacity: 100e6, cats: ['armor', 'tank', 'spidertron'] },
  'fission-reactor-equipment': { w: 4, h: 4, power: 750000, cats: ['armor', 'tank', 'spidertron'] },
  'energy-shield-equipment': { w: 2, h: 2, maxShield: 50, energyPerShield: 20000, buffer: 120000, inputFlow: 240000, cats: ['armor', 'tank', 'spidertron'] },
  'energy-shield-mk2-equipment': { w: 2, h: 2, maxShield: 150, energyPerShield: 30000, buffer: 180000, inputFlow: 360000, cats: ['armor', 'tank', 'spidertron'] },
  'exoskeleton-equipment': { w: 2, h: 4, usage: 200000, movementBonus: 0.3, cats: ['armor'] },
  'personal-roboport-equipment': { w: 2, h: 2, buffer: 35e6, inputFlow: 3500000, robotLimit: 10, radius: 15, cats: ['armor'] },
  'personal-roboport-mk2-equipment': { w: 2, h: 2, buffer: 35e6, inputFlow: 22500000, robotLimit: 25, radius: 20, cats: ['armor'] },
  'night-vision-equipment': { w: 2, h: 2, usage: 10000, buffer: 120000, inputFlow: 240000, unique: true, cats: ['armor'] },
  'belt-immunity-equipment': { w: 1, h: 1, usage: 100000, buffer: 100000, inputFlow: 240000, unique: true, cats: ['armor'] },
  'personal-laser-defense-equipment': { w: 2, h: 2, buffer: 220000, cooldown: 40 / 60, range: 15, energyPerShot: 50000, damage: 20, cats: ['armor'] },
  'discharge-defense-equipment': { w: 2, h: 2, buffer: 4040e3, cooldown: 150 / 60, range: 10, energyPerShot: 2e6, unique: true, cats: ['armor'] }
};
export const EQUIPMENT_IDS = Object.keys(EQUIPMENT);
export const ARMOR_GRID = {
  'light-armor': null,
  'heavy-armor': null,
  'modular-armor': { w: 5, h: 5 },
  'power-armor': { w: 7, h: 7 },
  'power-armor-mk2': { w: 10, h: 10 }
};
export const VEHICLE_GRID = {
  car: null,
  tank: { w: 10, h: 10 },
  spidertron: { w: 10, h: 10 }
};
export function ensureEquipGrid(holder, dims) {
  if (!dims || !dims.w || !dims.h) { if (holder) holder.equipGrid = null; return null; }
  if (!holder.equipGrid || holder.equipGrid.w !== dims.w || holder.equipGrid.h !== dims.h) {
    const old = holder.equipGrid;
    holder.equipGrid = { w: dims.w, h: dims.h, items: Array.isArray(old?.items) ? old.items : [], energy: Number(old?.energy) || 0, shield: Number(old?.shield) || 0, nextUid: old?.nextUid || 1 };
  }
  const g = holder.equipGrid;
  if (!Array.isArray(g.items)) g.items = [];
  if (!Number.isFinite(g.energy)) g.energy = 0;
  if (!Number.isFinite(g.shield)) g.shield = 0;
  if (!Number.isFinite(g.nextUid)) g.nextUid = 1;
  return g;
}
export function equipGridCells(grid, x, y, w, h, skipUid = null) {
  const cells = new Set();
  for (const it of grid.items || []) {
    if (!it || it.uid === skipUid) continue;
    for (let yy = it.y; yy < it.y + it.h; yy++) for (let xx = it.x; xx < it.x + it.w; xx++) cells.add(yy * grid.w + xx);
  }
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
    if (xx < 0 || yy < 0 || xx >= grid.w || yy >= grid.h) return null;
    if (cells.has(yy * grid.w + xx)) return null;
  }
  return cells;
}
export function equipFindSpot(grid, itemId) {
  const def = EQUIPMENT[itemId];
  if (!grid || !def) return null;
  if (!def.cats.includes('armor') && !def.cats.includes('tank') && !def.cats.includes('spidertron')) return null;
  if (def.unique && grid.items.some(it => it.item === itemId)) return null;
  for (let y = 0; y <= grid.h - def.h; y++) for (let x = 0; x <= grid.w - def.w; x++) {
    if (equipGridCells(grid, x, y, def.w, def.h)) return { x, y };
  }
  return null;
}
export function equipAdd(grid, itemId, opts = {}) {
  const def = EQUIPMENT[itemId];
  if (!def || !grid) return null;
  const spot = equipFindSpot(grid, itemId);
  if (!spot) return null;
  const it = { uid: grid.nextUid++, item: itemId, x: spot.x, y: spot.y, w: def.w, h: def.h, cd: 0, ...opts };
  grid.items.push(it);
  return it;
}
export function equipRemove(grid, uid) {
  if (!grid) return null;
  const idx = (grid.items || []).findIndex(it => it.uid === uid);
  if (idx < 0) return null;
  return grid.items.splice(idx, 1)[0];
}
export function equipmentStats(grid, daylight = 1) {
  const out = {
    power: 0, capacity: 0, maxShield: 0, shieldChargePower: 0, exoUsage: 0, baseUsage: 0,
    movementBonus: 0, robotLimit: 0, robotRadius: 0, nightVision: false, beltImmunity: false,
    lasers: [], discharges: [], count: 0
  };
  if (!grid || !Array.isArray(grid.items)) return out;
  for (const it of grid.items) {
    const def = EQUIPMENT[it.item];
    if (!def) continue;
    out.count++;
    if (def.power) out.power += def.power * (it.item === 'solar-panel-equipment' ? daylight : 1);
    if (def.capacity) out.capacity += def.capacity;
    if (def.buffer) out.capacity += def.buffer;
    if (def.maxShield) { out.maxShield += def.maxShield; out.shieldChargePower += def.inputFlow || 0; }
    if (def.movementBonus) { out.exoUsage += def.usage || 0; out.movementBonus += def.movementBonus; }
    else if (def.usage && it.item !== 'night-vision-equipment') out.baseUsage += def.usage;
    if (def.robotLimit) { out.robotLimit += def.robotLimit; out.robotRadius = Math.max(out.robotRadius, def.radius || 0); }
    if (it.item === 'night-vision-equipment') out.nightVision = true;
    if (it.item === 'belt-immunity-equipment') out.beltImmunity = true;
    if (it.item === 'personal-laser-defense-equipment') out.lasers.push(it);
    if (it.item === 'discharge-defense-equipment') out.discharges.push(it);
  }
  return out;
}