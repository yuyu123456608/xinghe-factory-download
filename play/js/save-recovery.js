// 星核工厂 —— 本地存档崩溃恢复：把燃料与背包库存同步写入 localStorage，
// 即使页面/APK 在 IndexedDB 异步压缩写入完成前被系统强制结束，下次打开也能恢复。
const KEY_PREFIX = 'sf-fuel-backup:';

export function fuelBackupKey(id) { return KEY_PREFIX + String(id || ''); }

function defaultStorage() {
  try { if (typeof localStorage !== 'undefined') return localStorage; } catch (e) { /* 禁用存储时忽略 */ }
  return null;
}

function isRecoverableFuelEntity(e) {
  return !!(e && !e.ghost && Number.isFinite(Number(e.fuel)) && Number.isFinite(Number(e.fuelMax)));
}

// 生成紧凑的燃料与库存快照：燃料实体只保存完整对象（数量很少），玩家只保存背包物品。
export function captureFuelBackup(state, now = Date.now()) {
  if (!state) return null;
  const entities = {};
  for (const [id, e] of Object.entries(state.entities || {})) {
    if (isRecoverableFuelEntity(e)) entities[id] = e;
  }
  const players = {};
  for (const [pid, p] of Object.entries(state.players || {})) {
    if (!p) continue;
    players[pid] = { inv: { ...(p.inv || {}) } };
  }
  return { t: now, entities, players };
}

export function writeFuelBackup(storage, state, now = Date.now()) {
  const st = storage || defaultStorage();
  if (!st || !state || !state.saveId) return null;
  const backup = captureFuelBackup(state, now);
  if (!backup) return null;
  try { st.setItem(fuelBackupKey(state.saveId), JSON.stringify(backup)); }
  catch (e) { /* 存储配额不足时忽略，不阻塞游戏 */ }
  return backup;
}

export function readFuelBackup(storage, id) {
  const st = storage || defaultStorage();
  if (!st || !id) return null;
  try {
    const raw = st.getItem(fuelBackupKey(id));
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return null;
    return { t: Number(obj.t) || 0, entities: obj.entities || {}, players: obj.players || {} };
  } catch (e) { return null; }
}

// 仅当备份比存档更新时，恢复其中燃料实体与玩家背包。返回是否发生恢复。
export function applyFuelBackup(data, backup) {
  if (!data || !backup || !(Number(backup.t) > (Number(data.updatedAt) || 0))) return false;
  let changed = false;
  data.entities = data.entities || {};
  let maxId = Number(data.nextId) || 1;
  for (const [id, saved] of Object.entries(backup.entities || {})) {
    if (!saved || !isRecoverableFuelEntity(saved)) continue;
    let e = data.entities[id];
    if (e) {
      const fuel = Math.max(0, Math.min(Number(e.fuelMax) || Number(saved.fuelMax) || 0, Number(saved.fuel) || 0));
      const fuelMax = Number(saved.fuelMax) || Number(e.fuelMax) || 0;
      if ((Number(e.fuel) || 0) !== fuel || (fuelMax > 0 && Number(e.fuelMax) !== fuelMax)) {
        e.fuel = fuel; e.fuelMax = fuelMax; changed = true;
      }
    } else {
      // 存档写入前刚放下并加好燃料的建筑：补回该燃料实体，避免整座建筑丢失。
      const copy = { ...saved };
      data.entities[id] = copy;
      changed = true;
    }
    if (Number(id) >= maxId) maxId = Number(id) + 1;
  }
  data.nextId = Math.max(Number(data.nextId) || 1, maxId);
  data.players = data.players || {};
  for (const [pid, saved] of Object.entries(backup.players || {})) {
    const p = data.players[pid];
    if (!p || !saved || typeof saved.inv !== 'object' || !saved.inv) continue;
    const cur = JSON.stringify(p.inv || {});
    const next = JSON.stringify(saved.inv);
    if (cur !== next) { p.inv = JSON.parse(next); changed = true; }
  }
  if (changed) data.updatedAt = Number(backup.t) || Date.now();
  return changed;
}

export function clearFuelBackupIfCovered(storage, id, savedAt) {
  const st = storage || defaultStorage();
  if (!st || !id) return;
  const backup = readFuelBackup(st, id);
  if (backup && backup.t <= Number(savedAt || 0)) {
    try { st.removeItem(fuelBackupKey(id)); } catch (e) { /* ignore */ }
  }
}