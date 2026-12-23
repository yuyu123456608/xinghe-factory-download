// 本文件由 tools/generate-factorio2-data.mjs 根据官方 wube/factorio-data 2.0.77 标签下的 base 原型自动生成。
// 不要手动修改数值；如需调整翻译或兼容映射，请修改生成脚本后重新生成。
// 官方来源：https://github.com/wube/factorio-data/tree/2.0.77/base/prototypes
import { F2_ITEMS, F2_RECIPES, F2_TECHS, F2_START_RECIPES } from './factorio2-data.js';
// 星核工厂 —— 共享游戏数据（浏览器与服务端共用）
export const TILE = 32;
export const WORLD_W = 640;
export const WORLD_H = 640;
export const TICK_RATE = 20;

// 新存档地图预设（按 Factorio 2.0.77 原版预设校准；只影响地图生成与敌人压力）
// 原版预设：默认 / 湖泊 / 富矿资源（仅富集程度 200%）/ 死亡世界（敌方频率 200%、规模 200%、起始区 75%、时间因子 200%）
export const MAP_PRESETS = {
  standard: {
    id: 'standard', name: '默认', desc: '原版默认参数：标准水量、矿脉、悬崖与虫巢，推荐第一次游玩。',
    water: 0.335, cliff: 0.020, treeCoverage: 1, spitter: 0.14, oreMult: 1, patchMult: 1,
    nestCount: 6, nestHpMult: 1, attackInterval: 1, evoMult: 1, pollutionEvoMult: 1, startingArea: 1
  },
  lakes: {
    id: 'lakes', name: '湖泊', desc: '原版“湖泊”预设：水量更大、湖泊更成片，树木覆盖率 50%，悬崖更少。',
    water: 0.375, cliff: 0.012, treeCoverage: 0.5, spitter: 0.14, oreMult: 1, patchMult: 1,
    nestCount: 6, nestHpMult: 1, attackInterval: 1, evoMult: 1, pollutionEvoMult: 1, startingArea: 1
  },
  rich: {
    id: 'rich', name: '富矿', desc: '原版“富矿资源”预设：仅矿石富集程度提高到 200%，水域、矿脉大小与敌人都保持默认。',
    water: 0.335, cliff: 0.020, treeCoverage: 1, spitter: 0.14, oreMult: 2, patchMult: 1,
    nestCount: 6, nestHpMult: 1, attackInterval: 1, evoMult: 1, pollutionEvoMult: 1, startingArea: 1
  },
  warlike: {
    id: 'warlike', name: '死亡世界', desc: '原版“死亡世界”预设：敌方基地频率与规模 200%、起始区 75%、进化时间因子 200%、污染因子 12。',
    water: 0.335, cliff: 0.020, treeCoverage: 1, spitter: 0.14, oreMult: 1, patchMult: 1,
    nestCount: 12, nestHpMult: 2, attackInterval: 1, evoMult: 2, pollutionEvoMult: 1.3333, startingArea: 0.75
  }
};

// 新手任务链：目标与奖励都写在数据里，服务端负责进度与领奖
export const TASKS = {
  'mine-iron': {
    id: 'mine-iron', order: 1, name: '采矿入门',
    desc: '对着铁矿脉按住左键手动采集，凑够第一批铁矿石。',
    goal: { type: 'manual-harvest', item: 'iron-ore', count: 10 },
    goalText: '手动采集铁矿石 10 个',
    reward: { 'iron-plate': 20, 'transport-belt': 10 }
  },
  'first-furnace': {
    id: 'first-furnace', order: 2, name: '搭建第一座石炉',
    desc: '把石炉放在出生点附近的空地上，准备开始熔炼铁板。',
    goal: { type: 'building-count', building: 'stone-furnace', count: 1 },
    goalText: '在空地上放置 1 台石炉',
    reward: { 'burner-mining-drill': 1, coal: 30 }
  },
  'first-power': {
    id: 'first-power', order: 3, name: '接好第一套供电',
    desc: '抽水机、锅炉、蒸汽机与电线杆组成基础电网，为研究中心和机器供电。',
    goal: {
      type: 'building-list',
      requirements: [
        { building: 'boiler', count: 1 },
        { building: 'steam-engine', count: 1 },
        { building: 'wooden-pole', count: 1 }
      ]
    },
    goalText: '放置 1 座锅炉、1 台蒸汽机和 1 根木电线杆',
    reward: { 'iron-plate': 40, 'electronic-circuit': 10 }
  },
  'research-automation': {
    id: 'research-automation', order: 4, name: '启动自动化研究',
    desc: '打开科技树，选择根科技「自动化」并开始研究。',
    goal: { type: 'research-started', tech: 'automation' },
    goalText: '在科技树中选择并开始研究「自动化」',
    reward: { 'science-red': 5, 'copper-plate': 30 }
  },
  'first-turret': {
    id: 'first-turret', order: 5, name: '准备第一座炮塔',
    desc: '虫族会随着污染靠近基地，先放置一座机枪炮塔守住阵地。',
    goal: { type: 'building-count', building: 'gun-turret', count: 1 },
    goalText: '在空地上放置 1 座机枪炮塔',
    reward: { 'firearm-magazine': 30, 'iron-plate': 20 }
  },
  // 第二阶段任务链：带前置解锁、科研完成目标与中后期生产目标
  'automation-line': {
    id: 'automation-line', order: 6, name: '组装机与研究中心', prereq: ['research-automation'],
    desc: '自动化研究完成后，放下组装机 1 型和研究中心，准备批量生产零件与科研包。',
    goal: { type: 'building-list', requirements: [{ building: 'assembling-machine-1', count: 1 }, { building: 'lab', count: 1 }] },
    goalText: '放置 1 台组装机 1 型和 1 座研究中心',
    reward: { 'transport-belt': 20, inserter: 6, 'electronic-circuit': 10 }
  },
  'electric-power-tech': {
    id: 'electric-power-tech', order: 7, name: '掌握电力科技', prereq: ['research-automation'],
    desc: '在科技树里完成「蒸汽动力」研究，解锁锅炉、蒸汽机和管道。',
    goal: { type: 'research-completed', tech: 'steam-power' },
    goalText: '完成科技「蒸汽动力」的研究',
    reward: { 'electronic-circuit': 12, 'copper-plate': 40, 'iron-plate': 40 }
  },
  'electric-drills': {
    id: 'electric-drills', order: 8, name: '电动采矿队', prereq: ['electric-power-tech'],
    desc: '「电力」研究完成后，用电动采矿机替换手采和热能采矿机，放置 2 台。',
    goal: { type: 'building-count', building: 'electric-mining-drill', count: 2 },
    goalText: '放置 2 台电动采矿机',
    reward: { 'iron-plate': 60, coal: 50, 'copper-plate': 30 }
  },
  'steel-forge': {
    id: 'steel-forge', order: 9, name: '炼钢车间', prereq: ['automation-line'],
    desc: '先完成「炼钢」研究，再把 2 座钢炉放到空地上，为后期建筑准备钢材。',
    goal: { type: 'building-count', building: 'steel-furnace', count: 2 },
    goalText: '放置 2 座钢炉',
    reward: { 'steel-plate': 40, 'iron-plate': 80 }
  },
  'fortify': {
    id: 'fortify', order: 10, name: '加固防线', prereq: ['first-turret'],
    desc: '在第一座炮塔的基础上，把机枪炮塔扩充到 3 座，并用 20 段石墙围住阵地。',
    goal: { type: 'building-list', requirements: [{ building: 'gun-turret', count: 3 }, { building: 'wall', count: 20 }] },
    goalText: '拥有 3 座机枪炮塔和 20 段石墙',
    reward: { 'firearm-magazine': 60, 'iron-plate': 50 }
  },
  'radar-cover': {
    id: 'radar-cover', order: 11, name: '架设雷达', prereq: ['fortify'],
    desc: '完成「军事学」研究后放置 1 座雷达，它会持续扫描周围区域并统计矿产储量。',
    goal: { type: 'building-count', building: 'radar', count: 1 },
    goalText: '放置 1 座雷达',
    reward: { 'electronic-circuit': 12, 'copper-plate': 40 }
  },
  'oil-industry': {
    id: 'oil-industry', order: 12, name: '石油工业', prereq: ['electric-drills', 'steel-forge'],
    desc: '完成「石油加工」研究后，放置 1 台抽油机和 1 座炼油厂，开始生产塑料与蓝色科研包。',
    goal: { type: 'building-list', requirements: [{ building: 'pumpjack', count: 1 }, { building: 'oil-refinery', count: 1 }] },
    goalText: '放置 1 台抽油机和 1 座炼油厂',
    reward: { 'advanced-circuit': 8, 'steel-plate': 50 }
  },
  'rocket-program': {
    id: 'rocket-program', order: 13, name: '火箭计划', prereq: ['oil-industry'],
    desc: '完成「火箭发射井」研究后，在空地上建成 1 座发射井，向星空迈出最后一步。',
    goal: { type: 'building-count', building: 'rocket-silo', count: 1 },
    goalText: '放置 1 座火箭发射井',
    reward: { 'processing-unit': 10, 'low-density-structure': 20 }
  }
};
export const DIRS = [
  { dx: 1, dy: 0, name: '东' },
  { dx: 0, dy: 1, name: '南' },
  { dx: -1, dy: 0, name: '西' },
  { dx: 0, dy: -1, name: '北' }
];
export const opposite = d => (d + 2) % 4;
export const rightOf = d => (d + 1) % 4;
export const leftOf = d => (d + 3) % 4;


export const ITEMS = {};
for (const it of F2_ITEMS) ITEMS[it.id] = { ...it };
// 旧存档兼容物品（正常新存档不再产出）
ITEMS['legacy-train'] = {
  id: 'legacy-train', official: null, name: '旧式列车', cat: 'building', stack: 1, fuel: 0, fluid: false,
  color: '#c7a34e', icon: 'locomotive', shape: 'train', legacy: true, desc: '旧版本的综合列车物品，仅用于兼容旧存档。'
};
ITEMS['legacy-electric-motor'] = {
  id: 'legacy-electric-motor', official: null, name: '旧式电动机', cat: 'material', stack: 100, fuel: 0, fluid: false,
  color: '#7dc7c9', icon: 'electric-engine-unit', shape: 'gear', legacy: true, desc: '旧版本物品，仅用于兼容旧存档。'
};
ITEMS['legacy-rocket-control-unit'] = {
  id: 'legacy-rocket-control-unit', official: null, name: '旧式火箭控制单元', cat: 'material', stack: 100, fuel: 0, fluid: false,
  color: '#4f79e8', icon: 'processing-unit', shape: 'circuit', legacy: true, desc: '旧版本物品，仅用于兼容旧存档。'
};
// 星核工厂扩展建筑（原创建筑，默认开局即可手搓）
ITEMS['wind-turbine'] = {
  id: 'wind-turbine', official: null, name: '风力发电机', cat: 'building', stack: 50, fuel: 0, fluid: false,
  color: '#7fd5d9', icon: 'wind-turbine', shape: 'beacon', mag: 0, damage: 0,
  desc: '风力发电机：绿色清洁能源，随风速稳定输出约 220 kW 电力，无需燃料。', officialType: 'item', place: 'wind-turbine'
};
ITEMS['big-solar-panel'] = {
  id: 'big-solar-panel', official: null, name: '太阳能阵列', cat: 'building', stack: 50, fuel: 0, fluid: false,
  color: '#315eaa', icon: 'big-solar-panel', shape: 'solar', mag: 0, damage: 0,
  desc: '太阳能阵列：大型光伏方阵，白天输出 180 kW 电力，是普通太阳能板的 3 倍。', officialType: 'item', place: 'big-solar-panel'
};
ITEMS['warehouse'] = {
  id: 'warehouse', official: null, name: '大型仓库', cat: 'building', stack: 25, fuel: 0, fluid: false,
  color: '#b0824d', icon: 'warehouse', shape: 'chest', mag: 0, damage: 0,
  desc: '大型仓库：拥有 96 格储物空间，适合作为基地物流中枢缓存大量物资。', officialType: 'item', place: 'warehouse'
};
ITEMS['reinforced-wall'] = {
  id: 'reinforced-wall', official: null, name: '强化壁垒', cat: 'building', stack: 100, fuel: 0, fluid: false,
  color: '#8c9aa2', icon: 'reinforced-wall', shape: 'wall', mag: 0, damage: 0,
  desc: '强化壁垒：钢筋混凝土复合防御墙，生命值 1200，是普通石墙的两倍。', officialType: 'item', place: 'reinforced-wall'
};
ITEMS['repair-station'] = {
  id: 'repair-station', official: null, name: '维修站', cat: 'building', stack: 20, fuel: 0, fluid: false,
  color: '#7fc98a', icon: 'repair-station', shape: 'beacon', mag: 0, damage: 0,
  desc: '维修站：耗电 120 kW，自动修复半径 9 格内受损的己方建筑（每秒 20 点生命值）。', officialType: 'item', place: 'repair-station'
};
ITEMS['arc-turret'] = {
  id: 'arc-turret', official: null, name: '电弧炮塔', cat: 'building', stack: 30, fuel: 0, fluid: false,
  color: '#65b8ff', icon: 'arc-turret', shape: 'turret', mag: 0, damage: 0,
  desc: '电弧炮塔：耗电 260 kW，向 17 格内虫族释放高压电弧，单发 38 伤害、0.9 秒冷却。', officialType: 'item', place: 'arc-turret'
};

export const RECIPES = {};
for (const r of F2_RECIPES) {
  const ings = (r.ingredients || []).map(g => ({ ...g }));
  const outs = (r.results || []).map(g => ({ ...g }));
  RECIPES[r.id] = { ...r, ingredients: ings, results: outs };
}

export const TECHS = {};
for (const id of Object.keys(F2_TECHS)) TECHS[id] = { ...F2_TECHS[id] };
export const START_RECIPES = [...F2_START_RECIPES];
// 星核工厂扩展建筑配方（开局可手搓）
function addCustomBuildingRecipe(id, name, time, ingredients, count = 1, machineCats = ['hand', 'crafting']) {
  RECIPES[id] = {
    id, official: null, name, cat: 'hand', machineCats, hand: true, time, ingredients,
    results: [{ item: id, count }], allowProductivity: false, enabledAtStart: true
  };
  if (!START_RECIPES.includes(id)) START_RECIPES.push(id);
}
addCustomBuildingRecipe('wind-turbine', '制作 风力发电机', 2, [
  { item: 'iron-plate', count: 10 }, { item: 'copper-cable', count: 6 }, { item: 'iron-gear-wheel', count: 3 }
]);
addCustomBuildingRecipe('big-solar-panel', '制作 太阳能阵列', 4, [
  { item: 'iron-plate', count: 16 }, { item: 'copper-plate', count: 12 }, { item: 'stone-brick', count: 8 }
]);
addCustomBuildingRecipe('warehouse', '制作 大型仓库', 1.5, [
  { item: 'wood', count: 8 }, { item: 'iron-plate', count: 8 }, { item: 'copper-plate', count: 4 }
]);
addCustomBuildingRecipe('reinforced-wall', '制作 强化壁垒', 1, [
  { item: 'stone-brick', count: 2 }, { item: 'iron-plate', count: 2 }, { item: 'copper-plate', count: 1 }
]);
addCustomBuildingRecipe('repair-station', '制作 维修站', 3, [
  { item: 'iron-plate', count: 15 }, { item: 'copper-cable', count: 8 }, { item: 'iron-gear-wheel', count: 6 }, { item: 'stone-brick', count: 4 }
]);
addCustomBuildingRecipe('arc-turret', '制作 电弧炮塔', 4, [
  { item: 'iron-plate', count: 20 }, { item: 'copper-cable', count: 12 }, { item: 'iron-gear-wheel', count: 8 }, { item: 'stone-brick', count: 10 }
]);

// 模块效果（用于机器、研究中心、信标与检视面板）
export const MODULES = {
  'speed-module': { name: '速度模块 1', speed: 0.2, power: 0.5, productivity: 0, label: '速度 +20%，耗电 +50%' },
  'speed-module-2': { name: '速度模块 2', speed: 0.3, power: 0.6, productivity: 0, label: '速度 +30%，耗电 +60%' },
  'speed-module-3': { name: '速度模块 3', speed: 0.5, power: 0.7, productivity: 0, label: '速度 +50%，耗电 +70%' },
  'productivity-module': { name: '产能模块 1', speed: -0.05, power: 0.4, productivity: 0.04, label: '产能 +4%，速度 -5%，耗电 +40%' },
  'productivity-module-2': { name: '产能模块 2', speed: -0.1, power: 0.6, productivity: 0.06, label: '产能 +6%，速度 -10%，耗电 +60%' },
  'productivity-module-3': { name: '产能模块 3', speed: -0.15, power: 0.8, productivity: 0.1, label: '产能 +10%，速度 -15%，耗电 +80%' },
  'efficiency-module': { name: '节能模块 1', speed: 0, power: -0.3, productivity: 0, label: '耗电 -30%' },
  'efficiency-module-2': { name: '节能模块 2', speed: 0, power: -0.4, productivity: 0, label: '耗电 -40%' },
  'efficiency-module-3': { name: '节能模块 3', speed: 0, power: -0.5, productivity: 0, label: '耗电 -50%' }
};

// ── 建筑实体定义 ────────────────────────────────────────────
export const BUILDINGS = {};
function D(id, o) { BUILDINGS[id] = { id, name: ITEMS[o.item]?.name ?? o.name ?? id, ...o }; }

// 传送带
D('belt', { item: 'transport-belt', draw: 'belt', rotatable: true, speed: 1.875, belt: true, tab: '传送带' });
D('fast-transport-belt', { item: 'fast-transport-belt', draw: 'belt', rotatable: true, speed: 3.75, belt: true, tab: '传送带' });
D('express-transport-belt', { item: 'express-transport-belt', draw: 'belt', rotatable: true, speed: 5.625, belt: true, tab: '传送带' });
D('underground', { item: 'underground-belt', draw: 'underground', rotatable: true, speed: 1.875, ugMax: 5, underground: true, tab: '传送带' });
D('fast-underground-belt', { item: 'fast-underground-belt', draw: 'underground', rotatable: true, speed: 3.75, ugMax: 7, underground: true, tab: '传送带' });
D('express-underground-belt', { item: 'express-underground-belt', draw: 'underground', rotatable: true, speed: 5.625, ugMax: 9, underground: true, tab: '传送带' });
D('splitter', { item: 'splitter', draw: 'splitter', rotatable: true, speed: 1.875, splitter: true, tab: '传送带' });
D('fast-splitter', { item: 'fast-splitter', draw: 'splitter', rotatable: true, speed: 3.75, splitter: true, tab: '传送带' });
D('express-splitter', { item: 'express-splitter', draw: 'splitter', rotatable: true, speed: 5.625, splitter: true, tab: '传送带' });

// 机械臂
D('inserter', { item: 'inserter', draw: 'inserter', rotatable: true, electric: { usage: 0, drain: 400 }, inserter: { cycle: 0.75, reach: 1, stack: 1, energy: 13000 }, tab: '机械臂与物流' });
D('fast-inserter', { item: 'fast-inserter', draw: 'inserter', rotatable: true, electric: { usage: 0, drain: 500 }, inserter: { cycle: 0.4, reach: 1, stack: 1, energy: 46000 }, tab: '机械臂与物流' });
D('stack-inserter', { item: 'stack-inserter', draw: 'inserter', rotatable: true, electric: { usage: 0, drain: 1000 }, inserter: { cycle: 0.25, reach: 1, stack: 4, energy: 46000 }, tab: '机械臂与物流' });
D('long-handed-inserter', { item: 'long-handed-inserter', draw: 'inserter', rotatable: true, electric: { usage: 0, drain: 400 }, inserter: { cycle: 0.9, reach: 2, stack: 1, energy: 22000 }, tab: '机械臂与物流' });
D('burner-inserter', { item: 'burner-inserter', draw: 'inserter', rotatable: true, inserter: { cycle: 0.9, reach: 1, stack: 1, energy: 100000, fuel: true }, tab: '机械臂与物流' });

// 流体与储罐
D('pipe', { item: 'pipe', draw: 'pipe', fluid: { cap: 100 }, tab: '流体' });
D('pipe-to-ground', { item: 'pipe-to-ground', draw: 'pipe', rotatable: true, fluid: { cap: 100 }, pipeGround: true, ugMax: 10, tab: '流体' });
D('storage-tank', { item: 'storage-tank', draw: 'tank', fluid: { cap: 25000 }, tab: '流体' });
D('pump', { item: 'pump', draw: 'pipe', fluid: { cap: 400 }, electric: { usage: 29000, drain: 1000 }, tab: '流体' });
D('boiler', { item: 'boiler', draw: 'boiler', fluid: { cap: 200 }, burner: { usage: 1800000 }, boiler: true, tab: '流体' });
D('steam-engine', { item: 'steam-engine', draw: 'engine', fluid: { cap: 200 }, steamEngine: { power: 900000, steam: 30 }, tab: '电力' });
D('steam-turbine', { item: 'steam-turbine', draw: 'engine', fluid: { cap: 200 }, steamEngine: { power: 5820000, steam: 60 }, tab: '电力' });
D('heat-pipe', { item: 'heat-pipe', draw: 'pipe', heatPipe: true, tab: '电力' });
D('heat-exchanger', { item: 'heat-exchanger', draw: 'boiler', fluid: { cap: 200 }, heatExchanger: { power: 10000000, water: 103.09278, targetTemp: 500 }, tab: '电力' });
D('nuclear-reactor', { item: 'nuclear-reactor', draw: 'reactor', reactor: { fuelBurn: 200, powerMW: 40, neighborBonus: 1, heatSupply: 4 }, hp: 1000, tab: '电力' });
D('solar-panel', { item: 'solar-panel', draw: 'solar', solar: true, tab: '电力' });
D('accumulator', { item: 'accumulator', draw: 'battery', accumulator: true, tab: '电力' });
D('wooden-pole', { item: 'wooden-pole', draw: 'pole', pole: { wire: 7.5 }, tab: '电力' });
D('iron-pole', { item: 'iron-pole', draw: 'pole', pole: { wire: 9 }, tab: '电力' });
D('big-pole', { item: 'big-pole', draw: 'pole', pole: { wire: 32 }, tab: '电力' });
D('substation', { item: 'substation', draw: 'pole', pole: { wire: 18 }, tab: '电力' });

// 采矿与生产
D('burner-mining-drill', { item: 'burner-mining-drill', draw: 'drill', rotatable: true, burner: { usage: 150000 }, miner: { speed: 0.25, energyPerItem: 600000 }, tab: '生产' });
D('electric-mining-drill', { item: 'electric-mining-drill', draw: 'drill', rotatable: true, electric: { usage: 90000 }, miner: { speed: 0.5, radius: 2.49 }, fluid: { cap: 200 }, moduleSlots: 3, tab: '生产' });
D('pumpjack', { item: 'pumpjack', draw: 'pumpjack', electric: { usage: 90000 }, pumpjack: true, fluid: { cap: 1000 }, moduleSlots: 2, tab: '流体' });
D('offshore-pump', { item: 'offshore-pump', draw: 'pumpjack', offshorePump: true, fluid: { cap: 100 }, tab: '流体' });
D('stone-furnace', { item: 'stone-furnace', draw: 'furnace', burner: { usage: 90000 }, machine: { cats: ['smelting'], speed: 1, fuel: true }, tab: '生产' });
D('steel-furnace', { item: 'steel-furnace', draw: 'furnace', burner: { usage: 90000 }, machine: { cats: ['smelting'], speed: 2, fuel: true }, tab: '生产' });
D('electric-furnace', { item: 'electric-furnace', draw: 'furnace', electric: { usage: 180000 }, machine: { cats: ['smelting'], speed: 2 }, moduleSlots: 2, tab: '生产' });
D('assembling-machine-1', { item: 'assembling-machine-1', draw: 'assembler', electric: { usage: 75000 }, machine: { cats: ['crafting'], speed: 0.5 }, moduleSlots: 0, tab: '生产' });
D('assembling-machine-2', { item: 'assembling-machine-2', draw: 'assembler', electric: { usage: 150000 }, machine: { cats: ['crafting', 'crafting-with-fluid'], speed: 0.75 }, fluid: { cap: 1000 }, moduleSlots: 2, tab: '生产' });
D('assembling-machine-3', { item: 'assembling-machine-3', draw: 'assembler', electric: { usage: 375000 }, machine: { cats: ['crafting', 'crafting-with-fluid'], speed: 1.25 }, fluid: { cap: 1000 }, moduleSlots: 4, tab: '生产' });
D('oil-refinery', { item: 'oil-refinery', draw: 'refinery', electric: { usage: 420000 }, fluid: { cap: 1000 }, machine: { cats: ['oil'], speed: 1 }, moduleSlots: 3, tab: '流体' });
D('chemical-plant', { item: 'chemical-plant', draw: 'chemical', electric: { usage: 210000 }, fluid: { cap: 1000 }, machine: { cats: ['chemistry'], speed: 1 }, moduleSlots: 3, tab: '流体' });
D('centrifuge', { item: 'centrifuge', draw: 'centrifuge', electric: { usage: 350000 }, machine: { cats: ['centrifuging'], speed: 1 }, moduleSlots: 2, tab: '生产' });
D('lab', { item: 'lab', draw: 'lab', electric: { usage: 60000 }, lab: true, moduleSlots: 2, tab: '生产' });
D('beacon', { item: 'beacon', draw: 'beacon', electric: { usage: 480000 }, beacon: { radius: 4, slots: 2, distribution: 1.5 }, moduleSlots: 2, tab: '生产' });
D('rocket-silo', { item: 'rocket-silo', draw: 'silo', electric: { usage: 250000 }, machine: { cats: ['rocket'], speed: 1 }, rocketSilo: true, hp: 5000, moduleSlots: 4, tab: '生产' });
D('cargo-landing-pad', { item: 'cargo-landing-pad', draw: 'station', chest: { slots: 48 }, cargoPad: true, tab: '物流' });

// 箱子与机器人（官方 2.0.77：木箱 16 栏、铁箱 32 栏，其余箱子均为 48 栏）
D('wooden-chest', { item: 'wooden-chest', draw: 'chest', chest: { slots: 16 }, tab: '机械臂与物流' });
D('iron-chest', { item: 'iron-chest', draw: 'chest', chest: { slots: 32 }, tab: '机械臂与物流' });
D('steel-chest', { item: 'steel-chest', draw: 'chest', chest: { slots: 48 }, tab: '机械臂与物流' });
D('storage-chest', { item: 'storage-chest', draw: 'chest', chest: { slots: 48 }, logistic: 'storage', tab: '机械臂与物流' });
D('provider-chest', { item: 'provider-chest', draw: 'chest', chest: { slots: 48 }, logistic: 'provider', tab: '机械臂与物流' });
D('active-provider-chest', { item: 'active-provider-chest', draw: 'chest', chest: { slots: 48 }, logistic: 'provider', tab: '机械臂与物流' });
D('buffer-chest', { item: 'buffer-chest', draw: 'chest', chest: { slots: 48 }, logistic: 'buffer', tab: '机械臂与物流' });
D('requester-chest', { item: 'requester-chest', draw: 'chest', chest: { slots: 48 }, logistic: 'requester', tab: '机械臂与物流' });
D('roboport', { item: 'roboport', draw: 'roboport', electric: { usage: 50000 }, roboport: { logisticRange: 25, constructionRange: 55 }, tab: '机械臂与物流' });
D('logistic-robot', { item: 'logistic-robot', draw: 'robot', robotItem: true, tab: '机械臂与物流', legacy: true, noPlace: true });
D('construction-robot', { item: 'construction-robot', draw: 'robot', robotItem: true, tab: '机械臂与物流', legacy: true, noPlace: true });

// 防御与炮塔
D('gun-turret', { item: 'gun-turret', draw: 'turret', hp: 400, turret: { range: 18, damage: 5, cooldown: 0.1, ammo: 'firearm-magazine', ammo2: 'piercing-rounds-magazine', ammo3: 'uranium-rounds-magazine' }, tab: '炮塔与防御' });
D('laser-turret', { item: 'laser-turret', draw: 'turret', hp: 1000, electric: { usage: 24000 }, moduleSlots: 2, turret: { range: 24, damage: 20, cooldown: 40 / 60, laser: true, idlePower: 24000, peakPower: 1200000, energyPerShot: 800000 }, tab: '炮塔与防御' });
D('flamethrower-turret', { item: 'flamethrower-turret', draw: 'turret', hp: 1400, fluid: { cap: 1000 }, turret: { range: 30, minRange: 6, cooldown: 0.2, damage: 3, splash: 2.5, fluidUse: 0.2, fluidRate: 1, flame: true }, tab: '炮塔与防御' });
D('artillery-turret', { item: 'artillery-turret', draw: 'turret', hp: 2000, turret: { range: 224, minRange: 32, damage: 2000, cooldown: 200 / 60, ammo: 'artillery-shell', ammo2: 'artillery-shell', splash: 4 }, tab: '炮塔与防御' });
D('wall', { item: 'wall', draw: 'wall', hp: 350, tab: '炮塔与防御' });
D('gate', { item: 'gate', draw: 'wall', hp: 350, gate: true, tab: '炮塔与防御' });
D('land-mine', { item: 'land-mine', draw: 'mine', mine: { damage: 100, splash: 3 }, hp: 15, tab: '炮塔与防御' });

// 电路与照明
D('radar', { item: 'radar', draw: 'radar', electric: { usage: 300000 }, radar: true, tab: '生产' });
D('constant-combinator', { item: 'constant-combinator', draw: 'combinator', circuitOut: true, tab: '电路' });
D('arithmetic-combinator', { item: 'arithmetic-combinator', draw: 'combinator', circuitOut: true, tab: '电路' });
D('decider-combinator', { item: 'decider-combinator', draw: 'combinator', circuitOut: true, tab: '电路' });
D('selector-combinator', { item: 'selector-combinator', draw: 'combinator', circuitOut: true, selectorCombinator: true, tab: '电路' });
D('power-switch', { item: 'power-switch', draw: 'combinator', powerSwitch: true, tab: '电路' });
D('programmable-speaker', { item: 'programmable-speaker', draw: 'combinator', speaker: true, tab: '电路' });
D('display-panel', { item: 'display-panel', draw: 'combinator', display: true, tab: '电路' });
D('lamp', { item: 'lamp', draw: 'lamp', electric: { usage: 5000 }, lamp: true, tab: '电路' });

// 铁路与载具
D('rail', { item: 'rail', draw: 'rail', rail: true, tab: '铁路' });
D('train-stop', { item: 'train-stop', draw: 'station', railStop: true, tab: '铁路' });
D('rail-signal', { item: 'rail-signal', draw: 'signal', railSignal: true, rotatable: true, tab: '铁路' });
D('rail-chain-signal', { item: 'rail-chain-signal', draw: 'signal', railSignal: true, chainSignal: true, rotatable: true, tab: '铁路' });
D('locomotive', { item: 'locomotive', draw: 'train', locomotive: true, train: true, rotatable: true, tab: '铁路' });
D('cargo-wagon', { item: 'cargo-wagon', draw: 'train', trainCar: 'cargo', rotatable: true, tab: '铁路' });
D('fluid-wagon', { item: 'fluid-wagon', draw: 'train', trainCar: 'fluid', rotatable: true, tab: '铁路' });
D('artillery-wagon', { item: 'artillery-wagon', draw: 'train', trainCar: 'artillery', rotatable: true, tab: '铁路' });
D('train', { item: 'legacy-train', draw: 'train', train: true, rotatable: true, legacy: true, tab: '铁路' });
D('car', { item: 'car', draw: 'vehicle', vehicle: { kind: 'car', speed: 1.55, hp: 450, weapons: ['vehicle-machine-gun'] }, rotatable: true, tab: '特殊' });
D('tank', { item: 'tank', draw: 'vehicle', vehicle: { kind: 'tank', speed: 1.1, hp: 2000, weapons: ['tank-cannon', 'tank-machine-gun', 'tank-flamethrower'] }, rotatable: true, tab: '特殊' });
D('spidertron', { item: 'spidertron', draw: 'vehicle', vehicle: { kind: 'spidertron', speed: 1.3, hp: 3000, weapons: ['spidertron'] }, rotatable: true, tab: '特殊' });

// 地面铺装（占一格但可行走，可拆除返还）
D('concrete', { item: 'concrete', draw: 'tile', tile: true, tileVariant: 'concrete', walkable: true, speedBonus: 0.3, tab: '特殊' });
D('refined-concrete', { item: 'refined-concrete', draw: 'tile', tile: true, tileVariant: 'refined-concrete', walkable: true, speedBonus: 0.4, tab: '特殊' });
D('hazard-concrete', { item: 'hazard-concrete', draw: 'tile', tile: true, tileVariant: 'hazard-concrete', walkable: true, speedBonus: 0.3, tab: '特殊' });
D('refined-hazard-concrete', { item: 'refined-hazard-concrete', draw: 'tile', tile: true, tileVariant: 'refined-hazard-concrete', walkable: true, speedBonus: 0.4, tab: '特殊' });
D('landfill', { item: 'landfill', draw: 'tile', landfill: true, tab: '特殊' });

// 星核工厂扩展建筑（原创，开局可造）
D('wind-turbine', { item: 'wind-turbine', draw: 'wind', hp: 500, wind: true, windPower: 220000, tab: '电力' });
D('big-solar-panel', { item: 'big-solar-panel', draw: 'solarBig', solar: true, solarPower: 180000, hp: 400, tab: '电力' });
D('warehouse', { item: 'warehouse', draw: 'chest', chest: { slots: 96 }, hp: 600, tab: '机械臂与物流' });
D('reinforced-wall', { item: 'reinforced-wall', draw: 'wall', hp: 1200, tab: '炮塔与防御' });
D('repair-station', { item: 'repair-station', draw: 'roboport', hp: 600, electric: { usage: 120000 }, repairStation: { radius: 9, hpPerSec: 20 }, tab: '机械臂与物流' });
D('arc-turret', { item: 'arc-turret', draw: 'turret', hp: 900, electric: { usage: 260000 }, turret: { range: 17, damage: 38, cooldown: 0.9, laser: true, idlePower: 26000, peakPower: 900000, energyPerShot: 700000 }, tab: '炮塔与防御' });

// 地图上的遗址：不是玩家可建造建筑，右键拆除后会把里面存的物资全部交给拆除者
D('ruin-camp', { name: '废弃营地', draw: 'ruin', ruin: { kind: 'camp', desc: '旧时代的临时营地，帐篷与木箱里还留着一些基础物资。' }, hp: 160, noPlace: true });
D('ruin-workshop', { name: '废弃工坊', draw: 'ruin', ruin: { kind: 'workshop', desc: '半塌的老工坊，机器残骸和货架里散落着零件与电路。' }, hp: 200, noPlace: true });
D('ruin-lab', { name: '废弃实验室', draw: 'ruin', ruin: { kind: 'lab', desc: '荒废的研究站，密封箱里保存着少量珍贵材料。' }, hp: 240, noPlace: true });
D('tombstone', { name: '墓碑', draw: 'tombstone', tombstone: true, hp: 500, noPlace: true });

// 原版 Factorio 建筑占格尺寸（宽×高，未列出的默认 1×1）
// 2×2：石炉/钢炉/热能采矿机/蓄电池/变电站/机枪炮塔/激光炮塔/喷火炮塔
// 2×3：锅炉；3×2：换热器；3×3：电炉/装配机/电采矿机/抽油机/化工厂/离心机/实验室/信标/雷达/太阳能板/储液罐
// 3×5：蒸汽机/蒸汽涡轮机；4×4：机器人指令中心/火炮炮塔；5×5：炼油厂/核反应堆/货运着陆平台；9×9：火箭发射井
export const BUILDING_FOOTPRINTS = {
  'stone-furnace': [2, 2], 'steel-furnace': [2, 2], 'electric-furnace': [3, 3],
  'assembling-machine-1': [3, 3], 'assembling-machine-2': [3, 3], 'assembling-machine-3': [3, 3],
  'burner-mining-drill': [2, 2], 'electric-mining-drill': [3, 3], 'pumpjack': [3, 3],
  'oil-refinery': [5, 5], 'chemical-plant': [3, 3], 'centrifuge': [3, 3], 'lab': [3, 3],
  'beacon': [3, 3], 'rocket-silo': [9, 9], 'cargo-landing-pad': [5, 5],
  'roboport': [4, 4], 'radar': [3, 3], 'solar-panel': [3, 3], 'accumulator': [2, 2], 'substation': [2, 2],
  'boiler': [2, 3], 'steam-engine': [3, 5], 'steam-turbine': [3, 5], 'heat-exchanger': [3, 2],
  'nuclear-reactor': [5, 5], 'storage-tank': [3, 3],
  'gun-turret': [2, 2], 'laser-turret': [2, 2], 'flamethrower-turret': [2, 2], 'artillery-turret': [4, 4]
};
for (const [id, [w, h]] of Object.entries(BUILDING_FOOTPRINTS)) {
  if (BUILDINGS[id]) { BUILDINGS[id].w = w; BUILDINGS[id].h = h; }
}

// ── 固定流体接口（参照 Factorio 2.0.77 原型，适配本作现有占格与美术朝向）──────
// tile 为建筑占格内的局部格子坐标（左上角为 0,0），side 为该格朝外的边：
// 0=东(右) 1=南(下) 2=西(左) 3=北(上)。rotate=true 时随 e.dir 顺时针旋转（仅方形占格）。
// 固定朝向的建筑（锅炉/换热器/蒸汽机/储液罐/喷火炮塔等）保持基础朝向，避免旋转后与现有绘制不一致。
export const FLUID_PORT_CONFIG = {
  pipe: {
    boxes: ['main'],
    ports: [
      { tile: [0, 0], side: 0, mode: 'both', box: 'main' },
      { tile: [0, 0], side: 1, mode: 'both', box: 'main' },
      { tile: [0, 0], side: 2, mode: 'both', box: 'main' },
      { tile: [0, 0], side: 3, mode: 'both', box: 'main' }
    ]
  },
  'pipe-to-ground': { boxes: ['main'], dynamic: 'pipe-ground', ports: [] },
  'storage-tank': {
    boxes: ['main'],
    ports: [
      { tile: [0, 0], side: 3, mode: 'both', box: 'main' },
      { tile: [0, 0], side: 2, mode: 'both', box: 'main' },
      { tile: [2, 2], side: 0, mode: 'both', box: 'main' },
      { tile: [2, 2], side: 1, mode: 'both', box: 'main' }
    ]
  },
  pump: {
    boxes: ['in', 'out'], rotate: true,
    ports: [
      { tile: [0, 0], side: 2, mode: 'in', box: 'in' },
      { tile: [0, 0], side: 0, mode: 'out', box: 'out' }
    ]
  },
  boiler: {
    boxes: ['in', 'out'],
    // 原版 3×2：左右两侧进水，顶部出蒸汽；本作 2×3 占格下取两侧中间行和顶部右列
    ports: [
      { tile: [0, 1], side: 2, mode: 'in', box: 'in' },
      { tile: [1, 1], side: 0, mode: 'in', box: 'in' },
      { tile: [1, 0], side: 3, mode: 'out', box: 'out' }
    ]
  },
  'heat-exchanger': {
    boxes: ['in', 'out'],
    // 原版 3×2：左右两侧进水，顶部出蒸汽；热接口只在下边中心
    ports: [
      { tile: [0, 1], side: 2, mode: 'in', box: 'in' },
      { tile: [2, 1], side: 0, mode: 'in', box: 'in' },
      { tile: [1, 0], side: 3, mode: 'out', box: 'out' }
    ]
  },
  'steam-engine': {
    boxes: ['in'],
    // 3×5：上下两端中心各 1 个蒸汽口，只能进不能出
    ports: [
      { tile: [1, 0], side: 3, mode: 'in', box: 'in' },
      { tile: [1, 4], side: 1, mode: 'in', box: 'in' }
    ]
  },
  'steam-turbine': {
    boxes: ['in'],
    ports: [
      { tile: [1, 0], side: 3, mode: 'in', box: 'in' },
      { tile: [1, 4], side: 1, mode: 'in', box: 'in' }
    ]
  },
  pumpjack: {
    boxes: ['out'], rotate: true,
    // 3×3：只有正前方 1 个原油出口，随朝向旋转（出口格在占格边界上）
    ports: [{ tile: [2, 1], side: 0, mode: 'out', box: 'out' }]
  },
  'offshore-pump': {
    boxes: ['out'], rotate: true,
    // 1×1：基础朝向的出水口在美术出水嘴方向（北），随朝向旋转
    ports: [{ tile: [0, 0], side: 3, mode: 'out', box: 'out' }]
  },
  'electric-mining-drill': {
    boxes: ['in'], rotate: true,
    // 3×3：正前方（基础朝东）没有硫酸口，西/北/南三面边界中心格各 1 个
    ports: [
      { tile: [0, 1], side: 2, mode: 'in', box: 'in' },
      { tile: [1, 0], side: 3, mode: 'in', box: 'in' },
      { tile: [1, 2], side: 1, mode: 'in', box: 'in' }
    ]
  },
  'oil-refinery': {
    boxes: ['in', 'out'], rotate: true,
    // 5×5：底边 2 个进料口（第 2、4 列），顶边 3 个出料口（第 1、3、5 列）
    ports: [
      { tile: [1, 4], side: 1, mode: 'in', box: 'in' },
      { tile: [3, 4], side: 1, mode: 'in', box: 'in' },
      { tile: [0, 0], side: 3, mode: 'out', box: 'out' },
      { tile: [2, 0], side: 3, mode: 'out', box: 'out' },
      { tile: [4, 0], side: 3, mode: 'out', box: 'out' }
    ]
  },
  'chemical-plant': {
    boxes: ['in', 'out'], rotate: true,
    // 3×3：顶边左右两角进料，底边左右两角出料
    ports: [
      { tile: [0, 0], side: 3, mode: 'in', box: 'in' },
      { tile: [2, 0], side: 3, mode: 'in', box: 'in' },
      { tile: [0, 2], side: 1, mode: 'out', box: 'out' },
      { tile: [2, 2], side: 1, mode: 'out', box: 'out' }
    ]
  },
  'assembling-machine-2': {
    boxes: ['in', 'out'], rotate: true, fluidRecipeOnly: true,
    // 3×3：顶边中心进液、底边中心出液，仅流体配方启用
    ports: [
      { tile: [1, 0], side: 3, mode: 'in', box: 'in' },
      { tile: [1, 2], side: 1, mode: 'out', box: 'out' }
    ]
  },
  'assembling-machine-3': {
    boxes: ['in', 'out'], rotate: true, fluidRecipeOnly: true,
    ports: [
      { tile: [1, 0], side: 3, mode: 'in', box: 'in' },
      { tile: [1, 2], side: 1, mode: 'out', box: 'out' }
    ]
  },
  'flamethrower-turret': {
    boxes: ['in'],
    // 2×2 适配占格：背侧（南边）两格各 1 个燃料入口
    ports: [
      { tile: [0, 1], side: 1, mode: 'in', box: 'in' },
      { tile: [1, 1], side: 1, mode: 'in', box: 'in' }
    ]
  }
};
for (const [id, cfg] of Object.entries(FLUID_PORT_CONFIG)) {
  if (BUILDINGS[id]) BUILDINGS[id].fluidBoxes = cfg.boxes;
}

function recipeHasFluid(e) {
  const r = e?.recipe ? RECIPES[e.recipe] : null;
  if (!r) return false;
  return [...(r.ingredients || []), ...(r.results || [])].some(g => g && ITEMS[g.item]?.fluid);
}

function rotateGridTile(x, y, side, n, rot) {
  let tx = x, ty = y, sd = side;
  for (let k = 0; k < rot; k++) {
    const nx = n - 1 - ty, ny = tx;
    tx = nx; ty = ny; sd = (sd + 1) % 4;
  }
  return { tx, ty, side: sd };
}

export function buildingFluidPorts(e, state = null) {
  const type = typeof e === 'string' ? e : e?.type;
  const cfg = FLUID_PORT_CONFIG[type];
  if (!cfg || !e || typeof e === 'string') return [];
  if (e.ghost) return [];
  if (cfg.fluidRecipeOnly && !recipeHasFluid(e)) return [];
  if (cfg.dynamic === 'pipe-ground') {
    const dir = ((Number(e.dir) || 0) % 4 + 4) % 4;
    const pair = e.pairId && state?.entities ? state.entities[e.pairId] : null;
    let openSide = opposite(dir);
    if (pair && !pair.ghost) {
      const dx = pair.x - e.x, dy = pair.y - e.y;
      const tunnelDir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
      openSide = opposite(tunnelDir); // 无论入口还是出口，开口都背向地下隧道段
    }
    return [{ x: e.x, y: e.y, side: openSide, mode: 'both', box: 'main' }];
  }
  const def = BUILDINGS[type];
  const w = Math.max(1, Number(def?.w) || 1), h = Math.max(1, Number(def?.h) || 1);
  const canRotate = !!cfg.rotate && w === h;
  const rot = canRotate ? (((Number(e.dir) || 0) % 4 + 4) % 4) : 0;
  return cfg.ports.map(p => {
    let tx = p.tile[0], ty = p.tile[1], side = p.side;
    if (rot) ({ tx, ty, side } = rotateGridTile(tx, ty, side, w, rot));
    return { x: e.x + tx, y: e.y + ty, side, mode: p.mode, box: p.box };
  });
}

// 热接口：热管四向、核反应堆四边各 3 个、换热器只认底部中心 1 个
export const HEAT_PORT_CONFIG = {
  'heat-pipe': {
    ports: [
      { tile: [0, 0], side: 0, mode: 'both' }, { tile: [0, 0], side: 1, mode: 'both' },
      { tile: [0, 0], side: 2, mode: 'both' }, { tile: [0, 0], side: 3, mode: 'both' }
    ]
  },
  'nuclear-reactor': {
    ports: [
      ...[1, 2, 3].map(x => ({ tile: [x, 0], side: 3, mode: 'both' })),
      ...[1, 2, 3].map(x => ({ tile: [x, 4], side: 1, mode: 'both' })),
      ...[1, 2, 3].map(y => ({ tile: [0, y], side: 2, mode: 'both' })),
      ...[1, 2, 3].map(y => ({ tile: [4, y], side: 0, mode: 'both' }))
    ]
  },
  'heat-exchanger': {
    ports: [{ tile: [1, 1], side: 1, mode: 'in' }]
  }
};

export function buildingHeatPorts(e) {
  if (!e || e.ghost) return [];
  const cfg = HEAT_PORT_CONFIG[e.type];
  if (!cfg) return [];
  return cfg.ports.map(p => ({ x: e.x + p.tile[0], y: e.y + p.tile[1], side: p.side, mode: p.mode }));
}

export function portModesConnect(a, b) {
  if (!a || !b) return false;
  const aOut = a.mode === 'out' || a.mode === 'both', aIn = a.mode === 'in' || a.mode === 'both';
  const bOut = b.mode === 'out' || b.mode === 'both', bIn = b.mode === 'in' || b.mode === 'both';
  return (aOut && bIn) || (bOut && aIn);
}

// 两个网格端口是否在同一条公共边上相对（a 朝外跨一格正好到 b 所在格，且 b 朝回 a）
export function portsFaceEachOther(pa, pb) {
  if (!pa || !pb) return false;
  const d = DIRS[pa.side];
  return pa.x + d.dx === pb.x && pa.y + d.dy === pb.y && pb.side === opposite(pa.side);
}

export function fluidPortsConnect(pa, pb) {
  return portsFaceEachOther(pa, pb) && portModesConnect(pa, pb);
}
export function heatPortsConnect(pa, pb) {
  return portsFaceEachOther(pa, pb) && portModesConnect(pa, pb);
}

// 原版 Alt 模式风格的输入/输出口提示：只给真正有物品/流体端口的工作方块配置，
// 传送带、机械臂、电线杆、墙、箱子、炮塔等不给箭头。方向以建筑自身朝向为基准：
// front=正前方输出口，back/left/right=其余输入面。
const MACHINE_PORTS = { inputs: ['back', 'left', 'right'], outputs: ['front'] };
export const BUILDING_PORTS = {
  'stone-furnace': MACHINE_PORTS,
  'steel-furnace': MACHINE_PORTS,
  'electric-furnace': MACHINE_PORTS,
  'assembling-machine-1': MACHINE_PORTS,
  'assembling-machine-2': MACHINE_PORTS,
  'assembling-machine-3': MACHINE_PORTS,
  'oil-refinery': MACHINE_PORTS,
  'chemical-plant': MACHINE_PORTS,
  'centrifuge': MACHINE_PORTS,
  'lab': { inputs: ['front', 'back', 'left', 'right'], outputs: [] }
};
for (const [id, ports] of Object.entries(BUILDING_PORTS)) {
  if (BUILDINGS[id]) BUILDINGS[id].ports = ports;
}

export const BUILD_TABS = [
  { id: '传送带', icon: 'belt' }, { id: '机械臂与物流', icon: 'inserter' }, { id: '生产', icon: 'assembler' },
  { id: '流体', icon: 'pipe' }, { id: '电力', icon: 'pole' }, { id: '炮塔与防御', icon: 'turret' },
  { id: '电路', icon: 'combinator' }, { id: '铁路', icon: 'rail' }, { id: '特殊', icon: 'road' }
];
export const PLACE_ITEMS = Object.entries(BUILDINGS)
  .filter(([type, def]) => !def.noPlace && !def.legacy && def.tab && ITEMS[def.item])
  .map(([type, def]) => ({ type, ...def }));

// 哪类机器能执行哪些配方
export function recipesForMachine(entityType) {
  const def = BUILDINGS[entityType];
  if (!def?.machine) return [];
  const cats = def.machine.cats;
  return Object.values(RECIPES).filter(r => (r.machineCats || [r.cat]).some(c => cats.includes(c) && c !== 'hand'));
}

// 建筑是否耗电（用于电网需求统计）
export function electricUsage(def) {
  const u = def.electric?.usage ?? 0;
  if (def.beacon) return u;
  return u;
}

export const FLUID_COLORS = {
  'crude-oil': '#2a2726', water: '#3d8bff', steam: '#d7e7f2', 'heavy-oil': '#a85a2a',
  'light-oil': '#e2b13c', petroleum: '#a98cff', lubricant: '#6b9a3a', 'sulfuric-acid': '#b7d63c'
};

