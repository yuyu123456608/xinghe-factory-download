// 星核工厂 —— 共享游戏数据（浏览器与服务端共用）
export const TILE = 32;
export const WORLD_W = 192;
export const WORLD_H = 192;
export const TICK_RATE = 20;

// 新存档地图预设（只影响地图生成：水域比例、矿脉规模、虫巢数量与压力）
export const MAP_PRESETS = {
  standard: {
    id: 'standard', name: '标准', desc: '均衡的湖泊、悬崖、矿脉与虫巢，推荐第一次游玩。',
    water: 0.325, cliff: 0.028, spitter: 0.18, oreMult: 1, patchMult: 1, nestCount: 10, nestHpMult: 1, attackInterval: 1
  },
  lakes: {
    id: 'lakes', name: '多水', desc: '湖泊更多更大，抽水机容易找水源；陆地被水面分隔，悬崖较少。',
    water: 0.355, cliff: 0.018, spitter: 0.18, oreMult: 1, patchMult: 1, nestCount: 10, nestHpMult: 1, attackInterval: 1
  },
  rich: {
    id: 'rich', name: '富矿', desc: '矿脉更大更富，虫巢略少，悬崖较少，适合熟悉自动化流程。',
    water: 0.315, cliff: 0.022, spitter: 0.12, oreMult: 1.7, patchMult: 1.22, nestCount: 8, nestHpMult: 0.9, attackInterval: 1.25
  },
  warlike: {
    id: 'warlike', name: '好战', desc: '虫巢更多、更硬、进攻更频繁，悬崖与喷吐虫更多，适合已经会造防线的玩家。',
    water: 0.325, cliff: 0.038, spitter: 0.28, oreMult: 1, patchMult: 1, nestCount: 16, nestHpMult: 1.5, attackInterval: 0.65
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
    desc: '在科技树里完成「电力」研究，解锁锅炉、蒸汽机和电动采矿机。',
    goal: { type: 'research-completed', tech: 'electric-power' },
    goalText: '完成科技「电力」的研究',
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
    desc: '完成「军事学」研究后放置 1 座雷达，它会每隔一段时间自动揭开周围迷雾。',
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
function I(id, name, cat, o = {}) {
  ITEMS[id] = {
    id, name, cat,
    stack: o.stack ?? 100,
    fuel: o.fuel ?? 0,
    fluid: !!o.fluid,
    color: o.color ?? '#8ea0ae',
    icon: o.icon ?? id,
    shape: o.shape ?? 'part',
    mag: o.mag ?? 0,
    damage: o.damage ?? 0,
    desc: o.desc ?? ''
  };
}

// ── 原料与流体 ──────────────────────────────────────────────
I('iron-ore', '铁矿石', 'raw', { color: '#8fa7b8', shape: 'ore', stack: 200, desc: '灰蓝色矿石，熔炼成铁板。' });
I('copper-ore', '铜矿石', 'raw', { color: '#d98752', shape: 'ore', stack: 200, desc: '橙红色矿石，熔炼成铜板。' });
I('coal', '煤炭', 'raw', { color: '#33373f', shape: 'coal', fuel: 4e6, stack: 200, desc: '基础燃料，4 兆焦。' });
I('stone', '石料', 'raw', { color: '#b7aa91', shape: 'ore', stack: 200, desc: '烧制石砖或直接砌墙。' });
I('uranium-ore', '铀矿石', 'raw', { color: '#79d76a', shape: 'ore', stack: 100, desc: '发绿光的稀有矿石。' });
I('wood', '木材', 'raw', { color: '#9a6b3c', shape: 'wood', fuel: 2e6, stack: 200, desc: '砍树获得，可作燃料或木箱。' });
I('crude-oil', '原油', 'fluid', { fluid: true, color: '#2a2726', stack: 0, desc: '从油田抽取的黑色原油。' });
I('water', '水', 'fluid', { fluid: true, color: '#3d8bff', stack: 0, desc: '抽水机从湖面抽取。' });
I('steam', '蒸汽', 'fluid', { fluid: true, color: '#d7e7f2', stack: 0, desc: '锅炉产生，推动蒸汽机发电。' });
I('heavy-oil', '重油', 'fluid', { fluid: true, color: '#a85a2a', stack: 0, desc: '可裂化为轻油或做固体燃料。' });
I('light-oil', '轻油', 'fluid', { fluid: true, color: '#e2b13c', stack: 0, desc: '可裂化为石油气或做火箭燃料。' });
I('petroleum', '石油气', 'fluid', { fluid: true, color: '#a98cff', stack: 0, desc: '塑料、硫磺和高级电路的基础。' });
I('lubricant', '润滑油', 'fluid', { fluid: true, color: '#6b9a3a', stack: 0, desc: '由重油加工得到。' });
I('sulfuric-acid', '硫酸', 'fluid', { fluid: true, color: '#b7d63c', stack: 0, desc: '化工厂产出的腐蚀性液体。' });

// ── 中间材料 ────────────────────────────────────────────────
I('iron-plate', '铁板', 'material', { color: '#b9c3cc', shape: 'plate', desc: '最基础的金属材料。' });
I('copper-plate', '铜板', 'material', { color: '#dd8f5e', shape: 'plate', desc: '导线与电路的原料。' });
I('steel-plate', '钢板', 'material', { color: '#7f8f9f', shape: 'plate', desc: '高强度结构材料。' });
I('stone-brick', '石砖', 'material', { color: '#cbbda2', shape: 'brick', desc: '熔炉和高级建筑的耐火材料。' });
I('iron-gear-wheel', '铁齿轮', 'material', { color: '#9ba7b2', shape: 'gear', desc: '几乎所有机械都要用到。' });
I('copper-cable', '铜线', 'material', { color: '#e5a16e', shape: 'cable', desc: '电路与电线杆的原料。' });
I('electronic-circuit', '电路板', 'material', { color: '#4fb36b', shape: 'circuit', desc: '绿色基础电路。' });
I('advanced-circuit', '高级电路', 'material', { color: '#d84e4e', shape: 'circuit', desc: '红色精密电路。' });
I('processing-unit', '处理器', 'material', { color: '#4f79e8', shape: 'circuit', desc: '蓝色运算核心。' });
I('engine-unit', '发动机', 'material', { color: '#c0a46a', shape: 'gear', desc: '内燃机核心，用于蓝瓶和列车。' });
I('electric-motor', '电动机', 'material', { color: '#7dc7c9', shape: 'gear', desc: '机器人与高级设备的驱动部件。' });
I('battery', '蓄电池', 'material', { color: '#c7cf58', shape: 'battery', desc: '储电单元。' });
I('plastic-bar', '塑料棒', 'material', { color: '#eeeeee', shape: 'bar', desc: '由石油气制成。' });
I('sulfur', '硫磺', 'material', { color: '#e6d43a', shape: 'powder', desc: '化工与弹药原料。' });
I('solid-fuel', '固体燃料', 'material', { color: '#5d5868', shape: 'fuel', fuel: 12e6, stack: 100, desc: '高热值燃料，12 兆焦。' });
I('rocket-fuel', '火箭燃料', 'material', { color: '#d86b37', shape: 'fuel', fuel: 100e6, stack: 50, desc: '火箭发射所需的高能燃料。' });
I('low-density-structure', '轻质框架', 'material', { color: '#a9c7c9', shape: 'frame', desc: '火箭箭体的轻量化骨架。' });
I('rocket-control-unit', '火箭控制单元', 'material', { color: '#6cc2e8', shape: 'circuit', desc: '火箭飞控电脑。' });
I('rocket-part', '火箭部件', 'material', { color: '#c8d2da', shape: 'frame', stack: 50, desc: '在火箭发射井中制造的部件，凑满 100 个即可发射火箭。' });
I('repair-pack', '修理包', 'material', { color: '#d9a066', shape: 'gear', desc: '由电路板和齿轮组成的维修备件。' });

// ── 科技包与弹药 ────────────────────────────────────────────
I('science-red', '红瓶·自动化科技包', 'science', { color: '#e15a5a', shape: 'flask', desc: '基础科研消耗品。' });
I('science-green', '绿瓶·物流科技包', 'science', { color: '#55c56f', shape: 'flask', desc: '物流科研消耗品。' });
I('science-blue', '蓝瓶·化工科技包', 'science', { color: '#4b8fe8', shape: 'flask', desc: '化工科研消耗品。' });
I('science-military', '灰瓶·军事科技包', 'science', { color: '#a8adb5', shape: 'flask', desc: '军事科研消耗品。' });
I('science-production', '紫瓶·生产科技包', 'science', { color: '#b36ae0', shape: 'flask', desc: '生产科研消耗品。' });
I('science-utility', '黄瓶·效用科技包', 'science', { color: '#e3c344', shape: 'flask', desc: '效用科研消耗品。' });
I('firearm-magazine', '普通弹匣', 'ammo', { color: '#c9a45d', shape: 'ammo', stack: 200, mag: 10, damage: 12, desc: '弹匣容量 10 发，每发伤害 12，供手枪与机枪炮塔使用。' });
I('piercing-rounds-magazine', '穿甲弹匣', 'ammo', { color: '#d97a4a', shape: 'ammo', stack: 200, mag: 8, damage: 22, desc: '弹匣容量 8 发，每发伤害 22；穿甲能力更强但弹匣更小。' });
I('pistol', '手枪', 'tool', { color: '#b8c2cb', shape: 'pistol', stack: 1, desc: '基础枪械。必须携带手枪才能射击，每次射击消耗当前弹匣 1 发子弹。' });

// ── 建筑物品 ────────────────────────────────────────────────
const B = (id, name, o = {}) => I(id, name, 'building', { stack: o.stack ?? 50, color: o.color ?? '#7b8b99', shape: o.shape ?? 'building', desc: o.desc ?? '' });
B('transport-belt', '传送带', { color: '#c9a53d', shape: 'belt', desc: '以每秒 1.875 格运送物品。' });
B('underground-belt', '地下传送带', { color: '#b08c2f', shape: 'belt', desc: '同方向成对放置，跨越最多 4 格。' });
B('splitter', '分流器', { color: '#d2b14c', shape: 'splitter', desc: '一进两出，自动轮流分配物品。' });
B('inserter', '机械臂', { color: '#d6b34a', shape: 'inserter', desc: '从身后抓取物品放到身前，周期 0.75 秒。' });
B('fast-inserter', '快速机械臂', { color: '#52b86a', shape: 'inserter', desc: '周期 0.4 秒。' });
B('stack-inserter', '集装机械臂', { color: '#4d8fe0', shape: 'inserter', desc: '周期 0.25 秒，一次搬运 2 个。' });
B('long-handed-inserter', '长臂机械臂', { color: '#d65a4a', shape: 'inserter', desc: '目标距离 2 格，周期 0.9 秒。' });
B('burner-inserter', '热能机械臂', { color: '#b57a45', shape: 'inserter', desc: '烧燃料驱动，周期 0.9 秒。' });
B('pipe', '管道', { color: '#7f8d99', shape: 'pipe', desc: '连接相邻的流体设备。' });
B('storage-tank', '储液罐', { color: '#9aa8b4', shape: 'tank', stack: 20, desc: '大容量流体储存。' });
B('pump', '泵', { color: '#6e98b8', shape: 'pipe', desc: '接入流体网络的管道节点。' });
B('rail', '铁轨', { color: '#8a949d', shape: 'rail', stack: 100, desc: '列车行驶的轨道，相邻铁轨自动连通。' });
B('train-stop', '火车站', { color: '#d0a54b', shape: 'station', stack: 20, desc: '列车停靠并装卸货物，可重命名。' });
B('train', '列车（车头+2 货厢）', { color: '#c7a34e', shape: 'train', stack: 10, desc: '放在铁轨上，自动往返最近的车站。' });
B('burner-mining-drill', '热能采矿机', { color: '#a7794d', shape: 'drill', desc: '烧燃料，每 4 秒采 1 个矿物并自动送到面前一格。' });
B('electric-mining-drill', '电动采矿机', { color: '#6f9fc0', shape: 'drill', desc: '耗电 90 千瓦，每 2 秒采 1 个矿物。' });
B('pumpjack', '抽油机', { color: '#8f7f68', shape: 'pumpjack', desc: '建在原油油田上，每秒抽取 1 单位原油。' });
B('offshore-pump', '抽水机', { color: '#5a9bd8', shape: 'pumpjack', desc: '建在紧邻湖水的陆地格上，每秒产 120 单位水。' });
B('stone-furnace', '石炉', { color: '#a5947a', shape: 'furnace', desc: '烧燃料，冶炼速度 1。' });
B('steel-furnace', '钢炉', { color: '#7f93a6', shape: 'furnace', desc: '烧燃料，冶炼速度 2。' });
B('electric-furnace', '电炉', { color: '#6c9ed6', shape: 'furnace', desc: '耗电 180 千瓦，冶炼速度 2。' });
B('assembling-machine-1', '组装机 1 型', { color: '#6f9b86', shape: 'assembler', desc: '制造速度 0.5，耗电 75 千瓦。' });
B('assembling-machine-2', '组装机 2 型', { color: '#4f8fb0', shape: 'assembler', desc: '制造速度 0.75，耗电 150 千瓦。' });
B('assembling-machine-3', '组装机 3 型', { color: '#7b6fd6', shape: 'assembler', desc: '制造速度 1.25，耗电 375 千瓦。' });
B('oil-refinery', '炼油厂', { color: '#6d7694', shape: 'refinery', desc: '执行原油加工与裂化配方。' });
B('chemical-plant', '化工厂', { color: '#7a8bb0', shape: 'chemical', desc: '生产塑料、硫磺、电池等化工产品。' });
B('boiler', '锅炉', { color: '#b0895a', shape: 'boiler', desc: '烧燃料把水变成蒸汽，额定 1.8 兆瓦。' });
B('steam-engine', '蒸汽机', { color: '#8d9ba7', shape: 'engine', desc: '消耗蒸汽发电，额定 900 千瓦。' });
B('solar-panel', '太阳能板', { color: '#4e77b8', shape: 'solar', desc: '白天发电 60 千瓦。' });
B('accumulator', '蓄电池组', { color: '#b4b957', shape: 'battery', desc: '储存 5 兆焦电能，充放电 300 千瓦。' });
B('lab', '研究中心', { color: '#7f95c7', shape: 'lab', desc: '消耗科技包推进当前研究，耗电 60 千瓦。' });
B('roboport', '机器人指令中心', { color: '#d6a84a', shape: 'roboport', desc: '覆盖 20 格范围，提供物流与建设机器人。' });
B('wooden-chest', '木箱', { color: '#a97843', shape: 'chest', desc: '容量 800。' });
B('iron-chest', '铁箱', { color: '#8d9ba8', shape: 'chest', desc: '容量 1600。' });
B('steel-chest', '钢箱', { color: '#657a8d', shape: 'chest', stack: 30, desc: '容量 2400。' });
B('storage-chest', '物流储存箱', { color: '#bf8a3e', shape: 'chest', desc: '物流网络仓储，机器人可从中取货。' });
B('provider-chest', '物流供货箱', { color: '#c95b46', shape: 'chest', desc: '向物流网络提供物品，机器人可取出。' });
B('requester-chest', '物流需求箱', { color: '#4d7fc9', shape: 'chest', desc: '机器人会把指定物品送入此箱。' });
B('wooden-pole', '木电线杆', { color: '#a87848', shape: 'pole', stack: 100, desc: '供电范围 7 格。' });
B('iron-pole', '铁电线杆', { color: '#9aa9b6', shape: 'pole', stack: 100, desc: '供电范围 9 格。' });
B('big-pole', '大型输电塔', { color: '#7f93a5', shape: 'pole', stack: 50, desc: '供电范围 13 格。' });
B('gun-turret', '机枪炮塔', { color: '#b08a5e', shape: 'turret', desc: '消耗弹匣自动射击 7 格内敌人。' });
B('laser-turret', '激光炮塔', { color: '#5c9ee0', shape: 'turret', stack: 30, desc: '耗电 800 千瓦，自动射击 8 格内敌人。' });
B('wall', '石墙', { color: '#b3a58d', shape: 'wall', stack: 100, desc: '阻挡虫族前进。' });
B('radar', '雷达', { color: '#6ca1c4', shape: 'radar', desc: '照亮 20 格地图，耗电 90 千瓦。' });
B('constant-combinator', '常量信号器', { color: '#c9a94a', shape: 'combinator', desc: '输出一个固定信号，可接红绿线。' });
B('arithmetic-combinator', '算术运算器', { color: '#b28c3e', shape: 'combinator', desc: '对输入信号做加减乘除并输出。' });
B('decider-combinator', '判断运算器', { color: '#a27e37', shape: 'combinator', desc: '比较信号并输出 1。' });
B('lamp', '信号灯', { color: '#e3d188', shape: 'lamp', desc: '有正信号输入时发亮。' });
B('rocket-silo', '火箭发射井', { color: '#9aaebe', shape: 'silo', stack: 5, desc: '制造 100 个火箭部件后发射火箭，完成通关。' });

// ── 配方 ────────────────────────────────────────────────────
// cat: hand(可手搓) / crafting(组装机) / smelting(熔炉) / chemistry(化工厂) / oil(炼油厂) / rocket(发射井)
export const RECIPES = {};
function R(id, name, cat, time, ingredients, results, o = {}) {
  RECIPES[id] = { id, name, cat, time, ingredients, results, ...o };
}
const ing = obj => Object.entries(obj).map(([item, count]) => ({ item, count }));
const res = obj => Object.entries(obj).map(([item, count]) => ({ item, count }));

// 冶炼
R('iron-plate', '铁板', 'smelting', 3.2, ing({ 'iron-ore': 1 }), res({ 'iron-plate': 1 }));
R('copper-plate', '铜板', 'smelting', 3.2, ing({ 'copper-ore': 1 }), res({ 'copper-plate': 1 }));
R('stone-brick', '石砖', 'smelting', 3.2, ing({ stone: 2 }), res({ 'stone-brick': 1 }));
R('steel-plate', '钢板', 'smelting', 16, ing({ 'iron-plate': 5 }), res({ 'steel-plate': 1 }));

// 手搓 / 组装
R('iron-gear-wheel', '铁齿轮', 'hand', 0.5, ing({ 'iron-plate': 2 }), res({ 'iron-gear-wheel': 1 }));
R('copper-cable', '铜线', 'hand', 0.5, ing({ 'copper-plate': 1 }), res({ 'copper-cable': 2 }));
R('electronic-circuit', '电路板', 'hand', 0.5, ing({ 'iron-plate': 1, 'copper-cable': 3 }), res({ 'electronic-circuit': 1 }));
R('advanced-circuit', '高级电路', 'hand', 6, ing({ 'electronic-circuit': 2, 'plastic-bar': 4, 'copper-cable': 4 }), res({ 'advanced-circuit': 1 }));
R('processing-unit', '处理器', 'hand', 10, ing({ 'electronic-circuit': 20, 'advanced-circuit': 2, sulfur: 8 }), res({ 'processing-unit': 1 }));
R('engine-unit', '发动机', 'hand', 10, ing({ 'steel-plate': 1, 'iron-gear-wheel': 1, pipe: 2 }), res({ 'engine-unit': 1 }));
R('electric-motor', '电动机', 'hand', 2, ing({ 'iron-plate': 2, 'iron-gear-wheel': 1, 'copper-cable': 1 }), res({ 'electric-motor': 1 }));
R('firearm-magazine', '普通弹匣', 'hand', 1, ing({ 'iron-plate': 4 }), res({ 'firearm-magazine': 1 }));
R('piercing-rounds-magazine', '穿甲弹匣', 'hand', 2, ing({ 'firearm-magazine': 1, 'copper-plate': 5, 'steel-plate': 1 }), res({ 'piercing-rounds-magazine': 1 }));
R('repair-pack', '修理包', 'hand', 0.5, ing({ 'electronic-circuit': 1, 'iron-gear-wheel': 1 }), res({ 'repair-pack': 1 }));

R('transport-belt', '传送带', 'hand', 0.5, ing({ 'iron-gear-wheel': 1, 'iron-plate': 1 }), res({ 'transport-belt': 2 }));
R('underground-belt', '地下传送带', 'hand', 1, ing({ 'transport-belt': 2, 'iron-plate': 4 }), res({ 'underground-belt': 2 }));
R('splitter', '分流器', 'hand', 1, ing({ 'iron-plate': 5, 'iron-gear-wheel': 4, 'electronic-circuit': 2 }), res({ splitter: 1 }));
R('inserter', '机械臂', 'hand', 0.5, ing({ 'iron-gear-wheel': 1, 'iron-plate': 1, 'electronic-circuit': 1 }), res({ inserter: 1 }));
R('burner-inserter', '热能机械臂', 'hand', 0.5, ing({ 'iron-plate': 2, 'iron-gear-wheel': 1 }), res({ 'burner-inserter': 1 }));
R('fast-inserter', '快速机械臂', 'hand', 0.5, ing({ inserter: 1, 'iron-plate': 1, 'electronic-circuit': 2 }), res({ 'fast-inserter': 1 }));
R('long-handed-inserter', '长臂机械臂', 'hand', 1, ing({ inserter: 1, 'iron-plate': 3, 'iron-gear-wheel': 1 }), res({ 'long-handed-inserter': 1 }));
R('stack-inserter', '集装机械臂', 'hand', 0.5, ing({ 'fast-inserter': 1, 'advanced-circuit': 1, 'iron-gear-wheel': 2 }), res({ 'stack-inserter': 1 }));
R('pipe', '管道', 'hand', 0.5, ing({ 'iron-plate': 1 }), res({ pipe: 1 }));
R('storage-tank', '储液罐', 'hand', 2, ing({ 'iron-plate': 20, 'steel-plate': 5 }), res({ 'storage-tank': 1 }));
R('pump', '泵', 'hand', 2, ing({ pipe: 2, 'iron-gear-wheel': 1, 'steel-plate': 1 }), res({ pump: 1 }));
R('rail', '铁轨', 'hand', 0.5, ing({ 'steel-plate': 1, stone: 1, 'iron-gear-wheel': 1 }), res({ rail: 2 }));
R('train-stop', '火车站', 'hand', 2, ing({ 'iron-plate': 10, 'steel-plate': 5, 'electronic-circuit': 5 }), res({ 'train-stop': 1 }));
R('train', '列车', 'hand', 4, ing({ 'engine-unit': 3, 'steel-plate': 10, 'electronic-circuit': 10 }), res({ train: 1 }));
R('burner-mining-drill', '热能采矿机', 'hand', 1, ing({ 'iron-gear-wheel': 3, 'iron-plate': 3, 'stone-furnace': 1 }), res({ 'burner-mining-drill': 1 }));
R('electric-mining-drill', '电动采矿机', 'hand', 2, ing({ 'electronic-circuit': 3, 'iron-gear-wheel': 2, 'steel-plate': 2 }), res({ 'electric-mining-drill': 1 }));
R('pumpjack', '抽油机', 'hand', 3, ing({ 'iron-gear-wheel': 5, 'iron-plate': 10, pipe: 3 }), res({ pumpjack: 1 }));
R('offshore-pump', '抽水机', 'hand', 1, ing({ pipe: 2, 'iron-gear-wheel': 1, 'iron-plate': 2 }), res({ 'offshore-pump': 1 }));
R('stone-furnace', '石炉', 'hand', 1, ing({ stone: 5 }), res({ 'stone-furnace': 1 }));
R('steel-furnace', '钢炉', 'hand', 3, ing({ 'steel-plate': 6, 'stone-brick': 10 }), res({ 'steel-furnace': 1 }));
R('electric-furnace', '电炉', 'hand', 5, ing({ 'steel-plate': 5, 'stone-brick': 10, 'electronic-circuit': 10, 'advanced-circuit': 5 }), res({ 'electric-furnace': 1 }));
R('assembling-machine-1', '组装机 1 型', 'hand', 1, ing({ 'electronic-circuit': 3, 'iron-gear-wheel': 5, 'iron-plate': 9 }), res({ 'assembling-machine-1': 1 }));
R('assembling-machine-2', '组装机 2 型', 'hand', 2, ing({ 'assembling-machine-1': 1, 'iron-gear-wheel': 3, 'electronic-circuit': 6, 'steel-plate': 2 }), res({ 'assembling-machine-2': 1 }));
R('assembling-machine-3', '组装机 3 型', 'hand', 3, ing({ 'assembling-machine-2': 2, 'iron-gear-wheel': 10, 'electronic-circuit': 10, 'advanced-circuit': 5 }), res({ 'assembling-machine-3': 1 }));
R('oil-refinery', '炼油厂', 'hand', 4, ing({ 'steel-plate': 10, pipe: 10, 'electronic-circuit': 10, 'iron-gear-wheel': 5 }), res({ 'oil-refinery': 1 }));
R('chemical-plant', '化工厂', 'hand', 3, ing({ 'steel-plate': 5, pipe: 5, 'electronic-circuit': 5, 'iron-gear-wheel': 5 }), res({ 'chemical-plant': 1 }));
R('boiler', '锅炉', 'hand', 2, ing({ pipe: 4, 'steel-plate': 2, 'stone-brick': 4 }), res({ boiler: 1 }));
R('steam-engine', '蒸汽机', 'hand', 3, ing({ 'iron-plate': 10, pipe: 10, 'iron-gear-wheel': 5, 'electronic-circuit': 3 }), res({ 'steam-engine': 1 }));
R('solar-panel', '太阳能板', 'hand', 5, ing({ 'steel-plate': 10, 'copper-plate': 10, 'electronic-circuit': 10, 'plastic-bar': 5 }), res({ 'solar-panel': 1 }));
R('accumulator', '蓄电池组', 'hand', 2, ing({ 'iron-plate': 5, battery: 5, 'copper-cable': 2 }), res({ accumulator: 1 }));
R('lab', '研究中心', 'hand', 3, ing({ 'electronic-circuit': 10, 'iron-gear-wheel': 10, 'iron-plate': 10, 'copper-plate': 10 }), res({ lab: 1 }));
R('roboport', '机器人指令中心', 'hand', 5, ing({ 'steel-plate': 20, 'iron-gear-wheel': 20, 'electronic-circuit': 20, 'advanced-circuit': 10 }), res({ roboport: 1 }));
R('wooden-chest', '木箱', 'hand', 0.5, ing({ wood: 4 }), res({ 'wooden-chest': 1 }));
R('iron-chest', '铁箱', 'hand', 1, ing({ 'iron-plate': 8 }), res({ 'iron-chest': 1 }));
R('steel-chest', '钢箱', 'hand', 1, ing({ 'steel-plate': 8 }), res({ 'steel-chest': 1 }));
R('storage-chest', '物流储存箱', 'hand', 1, ing({ 'iron-chest': 2, 'electronic-circuit': 2 }), res({ 'storage-chest': 1 }));
R('provider-chest', '物流供货箱', 'hand', 1, ing({ 'storage-chest': 1, 'electronic-circuit': 1 }), res({ 'provider-chest': 1 }));
R('requester-chest', '物流需求箱', 'hand', 1, ing({ 'storage-chest': 1, 'electronic-circuit': 2 }), res({ 'requester-chest': 1 }));
R('wooden-pole', '木电线杆', 'hand', 0.5, ing({ wood: 2, 'copper-cable': 1 }), res({ 'wooden-pole': 2 }));
R('iron-pole', '铁电线杆', 'hand', 0.5, ing({ 'steel-plate': 2, 'copper-cable': 2 }), res({ 'iron-pole': 2 }));
R('big-pole', '大型输电塔', 'hand', 1, ing({ 'steel-plate': 4, 'copper-cable': 6 }), res({ 'big-pole': 1 }));
R('gun-turret', '机枪炮塔', 'hand', 2, ing({ 'iron-plate': 10, 'copper-plate': 10, 'electronic-circuit': 10, 'iron-gear-wheel': 5 }), res({ 'gun-turret': 1 }));
R('laser-turret', '激光炮塔', 'hand', 3, ing({ 'steel-plate': 5, 'electronic-circuit': 5, 'advanced-circuit': 2, battery: 5 }), res({ 'laser-turret': 1 }));
R('wall', '石墙', 'hand', 0.5, ing({ stone: 5 }), res({ wall: 1 }));
R('radar', '雷达', 'hand', 2, ing({ 'iron-plate': 10, 'electronic-circuit': 10, 'iron-gear-wheel': 5 }), res({ radar: 1 }));
R('constant-combinator', '常量信号器', 'hand', 0.5, ing({ 'electronic-circuit': 1, 'copper-cable': 1, 'iron-plate': 2 }), res({ 'constant-combinator': 1 }));
R('arithmetic-combinator', '算术运算器', 'hand', 0.5, ing({ 'electronic-circuit': 2, 'copper-cable': 2, 'iron-plate': 2 }), res({ 'arithmetic-combinator': 1 }));
R('decider-combinator', '判断运算器', 'hand', 0.5, ing({ 'electronic-circuit': 2, 'copper-cable': 2, 'iron-plate': 2 }), res({ 'decider-combinator': 1 }));
R('lamp', '信号灯', 'hand', 0.5, ing({ 'electronic-circuit': 1, 'iron-plate': 1, 'copper-cable': 1 }), res({ lamp: 1 }));
R('rocket-silo', '火箭发射井', 'hand', 10, ing({ 'steel-plate': 100, pipe: 100, 'electronic-circuit': 100, 'advanced-circuit': 50, 'electric-motor': 20 }), res({ 'rocket-silo': 1 }));

// 化工与炼油
R('plastic-bar', '塑料棒', 'chemistry', 1, ing({ petroleum: 20, coal: 1 }), res({ 'plastic-bar': 2 }));
R('sulfur', '硫磺', 'chemistry', 1, ing({ petroleum: 30, water: 30 }), res({ sulfur: 2 }));
R('sulfuric-acid', '硫酸', 'chemistry', 1, ing({ sulfur: 5, 'iron-plate': 1, water: 100 }), res({ 'sulfuric-acid': 50 }));
R('battery', '蓄电池', 'chemistry', 5, ing({ 'iron-plate': 1, 'copper-plate': 1, sulfur: 2 }), res({ battery: 1 }));
R('solid-fuel', '固体燃料', 'chemistry', 2, ing({ 'heavy-oil': 20 }), res({ 'solid-fuel': 1 }));
R('rocket-fuel', '火箭燃料', 'chemistry', 15, ing({ 'solid-fuel': 10, 'light-oil': 10 }), res({ 'rocket-fuel': 1 }));
R('low-density-structure', '轻质框架', 'chemistry', 15, ing({ 'copper-plate': 20, 'steel-plate': 2, 'plastic-bar': 5 }), res({ 'low-density-structure': 1 }));
R('rocket-control-unit', '火箭控制单元', 'chemistry', 30, ing({ 'processing-unit': 1, 'electric-motor': 1, 'advanced-circuit': 2 }), res({ 'rocket-control-unit': 1 }));

R('basic-oil-processing', '基础原油加工', 'oil', 5, ing({ 'crude-oil': 100 }), res({ petroleum: 90 }));
R('advanced-oil-processing', '高级原油加工', 'oil', 5, ing({ 'crude-oil': 100, water: 50 }), res({ 'heavy-oil': 10, 'light-oil': 45, petroleum: 55 }));
R('heavy-oil-cracking', '重油裂化', 'oil', 2, ing({ 'heavy-oil': 40, water: 30 }), res({ 'light-oil': 30 }));
R('light-oil-cracking', '轻油裂化', 'oil', 2, ing({ 'light-oil': 30, water: 30 }), res({ petroleum: 20 }));
R('coal-liquefaction', '煤液化', 'oil', 5, ing({ coal: 10, 'heavy-oil': 25, steam: 50 }), res({ 'heavy-oil': 90, 'light-oil': 20, petroleum: 10 }));
R('lubricant', '润滑油', 'oil', 1, ing({ 'heavy-oil': 10 }), res({ lubricant: 10 }));

// 科技包
R('science-red', '红瓶·自动化科技包', 'hand', 5, ing({ 'copper-plate': 1, 'iron-gear-wheel': 1 }), res({ 'science-red': 1 }));
R('science-green', '绿瓶·物流科技包', 'hand', 6, ing({ 'transport-belt': 1, inserter: 1 }), res({ 'science-green': 1 }));
R('science-blue', '蓝瓶·化工科技包', 'hand', 10, ing({ 'advanced-circuit': 1, 'engine-unit': 1, sulfur: 1 }), res({ 'science-blue': 1 }));
R('science-military', '灰瓶·军事科技包', 'hand', 10, ing({ 'firearm-magazine': 2, wall: 1, 'piercing-rounds-magazine': 1 }), res({ 'science-military': 1 }));
R('science-production', '紫瓶·生产科技包', 'hand', 10, ing({ 'electric-furnace': 1, 'advanced-circuit': 1, 'plastic-bar': 2 }), res({ 'science-production': 1 }));
R('science-utility', '黄瓶·效用科技包', 'hand', 10, ing({ 'processing-unit': 1, 'electric-motor': 1, battery: 2, 'low-density-structure': 1 }), res({ 'science-utility': 1 }));

// 火箭
R('rocket-part', '火箭部件', 'rocket', 3, ing({ 'low-density-structure': 1, 'rocket-control-unit': 1, 'rocket-fuel': 1 }), res({ 'rocket-part': 1 }));

// 组装机兼容：把手搓配方也标记为可在组装机制造
for (const id of Object.keys(RECIPES)) {
  const r = RECIPES[id];
  r.machineCats = r.cat === 'hand' ? ['hand', 'crafting'] : [r.cat];
}

// ── 科技树 ──────────────────────────────────────────────────
// cost: {science-red: n, ...}; unlock: 配方 id 数组
export const TECHS = {
  automation: {
    name: '自动化', cost: { 'science-red': 10 }, time: 10, prereq: [],
    desc: '解锁组装机 1 型与绿瓶科技包。',
    unlock: ['assembling-machine-1', 'science-green']
  },
  logistics: {
    name: '物流学', cost: { 'science-red': 20 }, time: 15, prereq: ['automation'],
    desc: '解锁地下传送带、分流器、快速机械臂、铁箱和铁电线杆。',
    unlock: ['underground-belt', 'splitter', 'fast-inserter', 'long-handed-inserter', 'iron-chest', 'iron-pole']
  },
  'electric-power': {
    name: '电力', cost: { 'science-red': 30 }, time: 20, prereq: ['automation'],
    desc: '解锁锅炉、蒸汽机、电动采矿机和大型输电塔。',
    unlock: ['boiler', 'steam-engine', 'electric-mining-drill', 'big-pole']
  },
  'steel-processing': {
    name: '炼钢', cost: { 'science-red': 30, 'science-green': 30 }, time: 25, prereq: ['automation'],
    desc: '解锁钢板、钢炉和钢箱。',
    unlock: ['steel-plate', 'steel-furnace', 'steel-chest']
  },
  military: {
    name: '军事学', cost: { 'science-red': 20, 'science-green': 20 }, time: 20, prereq: ['automation'],
    desc: '解锁穿甲弹、灰瓶科技包和雷达。',
    unlock: ['piercing-rounds-magazine', 'science-military', 'radar']
  },
  'oil-processing': {
    name: '石油加工', cost: { 'science-red': 50, 'science-green': 50 }, time: 30, prereq: ['steel-processing', 'electric-power'],
    desc: '解锁炼油厂、化工厂、抽油机、储液罐和基础炼油。',
    unlock: ['oil-refinery', 'chemical-plant', 'pumpjack', 'storage-tank', 'pump', 'basic-oil-processing', 'plastic-bar', 'sulfur', 'science-blue', 'sulfuric-acid']
  },
  'advanced-electronics': {
    name: '高级电子学', cost: { 'science-red': 50, 'science-green': 50 }, time: 30, prereq: ['oil-processing', 'logistics'],
    desc: '解锁高级电路、组装机 2 型和集装机械臂。',
    unlock: ['advanced-circuit', 'assembling-machine-2', 'stack-inserter']
  },
  'advanced-oil-processing': {
    name: '高级石油加工', cost: { 'science-red': 50, 'science-green': 50, 'science-blue': 50 }, time: 35, prereq: ['oil-processing', 'advanced-electronics'],
    desc: '解锁高级原油加工、裂化、煤液化和火箭燃料。',
    unlock: ['advanced-oil-processing', 'heavy-oil-cracking', 'light-oil-cracking', 'coal-liquefaction', 'lubricant', 'rocket-fuel', 'solid-fuel']
  },
  'solar-energy': {
    name: '太阳能', cost: { 'science-red': 50, 'science-green': 50, 'science-blue': 50 }, time: 30, prereq: ['electric-power', 'advanced-electronics'],
    desc: '解锁太阳能板、蓄电池组与 3 型组装机。',
    unlock: ['solar-panel', 'accumulator', 'assembling-machine-3']
  },
  robotics: {
    name: '机器人技术', cost: { 'science-red': 50, 'science-green': 50, 'science-blue': 50 }, time: 35, prereq: ['advanced-electronics', 'electric-power'],
    desc: '解锁机器人指令中心、物流箱与电动机。',
    unlock: ['roboport', 'storage-chest', 'provider-chest', 'requester-chest', 'electric-motor']
  },
  railways: {
    name: '铁路运输', cost: { 'science-red': 50, 'science-green': 50, 'science-blue': 50 }, time: 35, prereq: ['steel-processing', 'advanced-electronics'],
    desc: '解锁铁轨、火车站和列车。',
    unlock: ['rail', 'train-stop', 'train']
  },
  'circuit-network': {
    name: '电路网络', cost: { 'science-red': 30, 'science-green': 30, 'science-blue': 30 }, time: 25, prereq: ['advanced-electronics'],
    desc: '解锁常量信号器、算术运算器、判断运算器和信号灯。',
    unlock: ['constant-combinator', 'arithmetic-combinator', 'decider-combinator', 'lamp']
  },
  'laser-turrets': {
    name: '激光炮塔', cost: { 'science-red': 50, 'science-green': 50, 'science-blue': 50, 'science-military': 50 }, time: 35, prereq: ['military', 'advanced-electronics'],
    desc: '解锁电力驱动的激光炮塔。',
    unlock: ['laser-turret']
  },
  'production-science': {
    name: '生产科学', cost: { 'science-red': 80, 'science-green': 80, 'science-blue': 80, 'science-military': 30 }, time: 40, prereq: ['advanced-electronics', 'military'],
    desc: '解锁电炉与紫瓶科技包。',
    unlock: ['electric-furnace', 'science-production']
  },
  'utility-science': {
    name: '效用科学', cost: { 'science-red': 80, 'science-green': 80, 'science-blue': 80, 'science-production': 50 }, time: 45, prereq: ['production-science', 'solar-energy', 'robotics'],
    desc: '解锁处理器、蓄电池、轻质框架和黄瓶科技包。',
    unlock: ['processing-unit', 'battery', 'low-density-structure', 'science-utility']
  },
  'rocket-silo': {
    name: '火箭发射井', cost: { 'science-red': 100, 'science-green': 100, 'science-blue': 100, 'science-production': 80, 'science-utility': 80 }, time: 60, prereq: ['utility-science', 'advanced-oil-processing'],
    desc: '解锁火箭发射井、火箭控制单元和火箭部件。制造 100 个火箭部件即可发射火箭通关。',
    unlock: ['rocket-silo', 'rocket-control-unit', 'rocket-part']
  }
};
// 传播前置关系（从 unlock 反推科技包可制造性无需处理）
export const START_RECIPES = Object.keys(RECIPES).filter(id => {
  const r = RECIPES[id];
  return ![
    'assembling-machine-1', 'assembling-machine-2', 'assembling-machine-3', 'science-green', 'underground-belt', 'splitter',
    'fast-inserter', 'long-handed-inserter', 'iron-chest', 'iron-pole', 'boiler', 'steam-engine', 'electric-mining-drill',
    'big-pole', 'steel-plate', 'steel-furnace', 'steel-chest', 'piercing-rounds-magazine', 'science-military', 'radar',
    'oil-refinery', 'chemical-plant', 'pumpjack', 'storage-tank', 'pump', 'basic-oil-processing', 'plastic-bar', 'sulfur',
    'science-blue', 'sulfuric-acid', 'advanced-circuit', 'stack-inserter', 'advanced-oil-processing', 'heavy-oil-cracking',
    'light-oil-cracking', 'coal-liquefaction', 'lubricant', 'rocket-fuel', 'solid-fuel', 'solar-panel', 'accumulator',
    'roboport', 'storage-chest', 'provider-chest', 'requester-chest', 'electric-motor', 'rail', 'train-stop', 'train',
    'constant-combinator', 'arithmetic-combinator', 'decider-combinator', 'lamp', 'laser-turret', 'electric-furnace',
    'science-production', 'processing-unit', 'battery', 'low-density-structure', 'science-utility', 'rocket-silo',
    'rocket-control-unit', 'rocket-part'
  ].includes(id);
});

// ── 建筑实体定义 ────────────────────────────────────────────
export const BUILDINGS = {};
function D(id, o) { BUILDINGS[id] = { id, name: ITEMS[id]?.name ?? id, ...o }; }

D('belt', { item: 'transport-belt', draw: 'belt', rotatable: true, speed: 1.875, belt: true });
D('underground', { item: 'underground-belt', draw: 'underground', rotatable: true, speed: 1.875, underground: true });
D('splitter', { item: 'splitter', draw: 'splitter', rotatable: true, speed: 1.875, splitter: true });
D('inserter', { item: 'inserter', draw: 'inserter', rotatable: true, inserter: { cycle: 0.75, reach: 1, stack: 1, energy: 13000 } });
D('fast-inserter', { item: 'fast-inserter', draw: 'inserter', rotatable: true, inserter: { cycle: 0.4, reach: 1, stack: 1, energy: 46000 } });
D('stack-inserter', { item: 'stack-inserter', draw: 'inserter', rotatable: true, inserter: { cycle: 0.25, reach: 1, stack: 2, energy: 46000 } });
D('long-handed-inserter', { item: 'long-handed-inserter', draw: 'inserter', rotatable: true, inserter: { cycle: 0.9, reach: 2, stack: 1, energy: 22000 } });
D('burner-inserter', { item: 'burner-inserter', draw: 'inserter', rotatable: true, inserter: { cycle: 0.9, reach: 1, stack: 1, energy: 100000, fuel: true } });
D('pipe', { item: 'pipe', draw: 'pipe', fluid: { cap: 200 } });
D('storage-tank', { item: 'storage-tank', draw: 'tank', fluid: { cap: 25000 } });
D('pump', { item: 'pump', draw: 'pipe', fluid: { cap: 400 }, electric: { usage: 30000 } });
D('boiler', { item: 'boiler', draw: 'boiler', fluid: { cap: 200 }, burner: { usage: 1800000 }, boiler: true });
D('steam-engine', { item: 'steam-engine', draw: 'engine', fluid: { cap: 200 }, steamEngine: true });
D('solar-panel', { item: 'solar-panel', draw: 'solar', solar: true });
D('accumulator', { item: 'accumulator', draw: 'battery', accumulator: true });
D('wooden-pole', { item: 'wooden-pole', draw: 'pole', pole: { wire: 7 } });
D('iron-pole', { item: 'iron-pole', draw: 'pole', pole: { wire: 9 } });
D('big-pole', { item: 'big-pole', draw: 'pole', pole: { wire: 13 } });
D('burner-mining-drill', { item: 'burner-mining-drill', draw: 'drill', rotatable: true, burner: { usage: 150000 }, miner: { speed: 0.25, energyPerItem: 600000 } });
D('electric-mining-drill', { item: 'electric-mining-drill', draw: 'drill', rotatable: true, electric: { usage: 90000 }, miner: { speed: 0.5 } });
D('pumpjack', { item: 'pumpjack', draw: 'pumpjack', electric: { usage: 90000 }, pumpjack: true, fluid: { cap: 200 } });
D('offshore-pump', { item: 'offshore-pump', draw: 'pumpjack', offshorePump: true, fluid: { cap: 200 } });
D('stone-furnace', { item: 'stone-furnace', draw: 'furnace', burner: { usage: 90000 }, machine: { cats: ['smelting'], speed: 1, fuel: true } });
D('steel-furnace', { item: 'steel-furnace', draw: 'furnace', burner: { usage: 180000 }, machine: { cats: ['smelting'], speed: 2, fuel: true } });
D('electric-furnace', { item: 'electric-furnace', draw: 'furnace', electric: { usage: 180000 }, machine: { cats: ['smelting'], speed: 2 } });
D('assembling-machine-1', { item: 'assembling-machine-1', draw: 'assembler', electric: { usage: 75000 }, machine: { cats: ['crafting'], speed: 0.5 } });
D('assembling-machine-2', { item: 'assembling-machine-2', draw: 'assembler', electric: { usage: 150000 }, machine: { cats: ['crafting'], speed: 0.75 } });
D('assembling-machine-3', { item: 'assembling-machine-3', draw: 'assembler', electric: { usage: 375000 }, machine: { cats: ['crafting'], speed: 1.25 } });
D('oil-refinery', { item: 'oil-refinery', draw: 'refinery', electric: { usage: 420000 }, fluid: { cap: 1000 }, machine: { cats: ['oil'], speed: 1 } });
D('chemical-plant', { item: 'chemical-plant', draw: 'chemical', electric: { usage: 210000 }, fluid: { cap: 1000 }, machine: { cats: ['chemistry'], speed: 1 } });
D('lab', { item: 'lab', draw: 'lab', electric: { usage: 60000 }, lab: true });
D('roboport', { item: 'roboport', draw: 'roboport', electric: { usage: 60000 }, roboport: { range: 20 } });
D('wooden-chest', { item: 'wooden-chest', draw: 'chest', chest: { cap: 800 } });
D('iron-chest', { item: 'iron-chest', draw: 'chest', chest: { cap: 1600 } });
D('steel-chest', { item: 'steel-chest', draw: 'chest', chest: { cap: 2400 } });
D('storage-chest', { item: 'storage-chest', draw: 'chest', chest: { cap: 2400 }, logistic: 'storage' });
D('provider-chest', { item: 'provider-chest', draw: 'chest', chest: { cap: 2400 }, logistic: 'provider' });
D('requester-chest', { item: 'requester-chest', draw: 'chest', chest: { cap: 1600 }, logistic: 'requester' });
D('gun-turret', { item: 'gun-turret', draw: 'turret', turret: { range: 7, damage: 12, cooldown: 0.25, ammo: 'firearm-magazine', ammo2: 'piercing-rounds-magazine' } });
D('laser-turret', { item: 'laser-turret', draw: 'turret', electric: { usage: 800000 }, turret: { range: 8, damage: 35, cooldown: 0.7, laser: true } });
D('wall', { item: 'wall', draw: 'wall', hp: 400 });
D('radar', { item: 'radar', draw: 'radar', electric: { usage: 300000 }, radar: true });
D('constant-combinator', { item: 'constant-combinator', draw: 'combinator', circuitOut: true });
D('arithmetic-combinator', { item: 'arithmetic-combinator', draw: 'combinator', circuitOut: true });
D('decider-combinator', { item: 'decider-combinator', draw: 'combinator', circuitOut: true });
D('lamp', { item: 'lamp', draw: 'lamp', lamp: true });
D('rocket-silo', { item: 'rocket-silo', draw: 'silo', electric: { usage: 4000000 }, machine: { cats: ['rocket'], speed: 1 }, rocketSilo: true, hp: 2000 });
D('rail', { item: 'rail', draw: 'rail', rail: true });
D('train-stop', { item: 'train-stop', draw: 'station', railStop: true });
D('train', { item: 'train', draw: 'train', train: true, rotatable: true });
// 地图上的遗址：不是玩家可建造建筑，右键拆除后会把里面存的物资全部交给拆除者
D('ruin-camp', { name: '废弃营地', draw: 'ruin', ruin: { kind: 'camp', desc: '旧时代的临时营地，帐篷与木箱里还留着一些基础物资。' }, hp: 160 });
D('ruin-workshop', { name: '废弃工坊', draw: 'ruin', ruin: { kind: 'workshop', desc: '半塌的老工坊，机器残骸和货架里散落着零件与电路。' }, hp: 200 });
D('ruin-lab', { name: '废弃实验室', draw: 'ruin', ruin: { kind: 'lab', desc: '荒废的研究站，密封箱里保存着少量珍贵材料。' }, hp: 240 });

export const PLACE_ITEMS = Object.entries(BUILDINGS).map(([type, def]) => ({ type, ...def }));

// 哪类机器能执行哪些配方
export function recipesForMachine(entityType) {
  const def = BUILDINGS[entityType];
  if (!def?.machine) return [];
  const cats = def.machine.cats;
  return Object.values(RECIPES).filter(r => (r.machineCats || [r.cat]).some(c => cats.includes(c) && c !== 'hand'));
}

// 建筑是否耗电（用于电网需求统计）
export function electricUsage(def) {
  return def.electric?.usage ?? 0;
}

// 实体默认库存（新建实体时由服务端补水）
export const FLUID_COLORS = {
  'crude-oil': '#2a2726', water: '#3d8bff', steam: '#d7e7f2', 'heavy-oil': '#a85a2a',
  'light-oil': '#e2b13c', petroleum: '#a98cff', lubricant: '#6b9a3a', 'sulfuric-acid': '#b7d63c'
};