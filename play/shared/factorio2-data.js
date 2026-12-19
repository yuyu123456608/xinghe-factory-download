// 本文件由 tools/generate-factorio2-data.mjs 根据官方 wube/factorio-data 2.0.77 标签下的 base 原型自动生成。
// 不要手动修改数值；如需调整翻译或兼容映射，请修改生成脚本后重新生成。
// 官方来源：https://github.com/wube/factorio-data/tree/2.0.77/base/prototypes
export const F2_VERSION = '2.0.77';
export const F2_ITEM_ALIAS = {
  "automation-science-pack": "science-red",
  "logistic-science-pack": "science-green",
  "chemical-science-pack": "science-blue",
  "military-science-pack": "science-military",
  "production-science-pack": "science-production",
  "utility-science-pack": "science-utility",
  "petroleum-gas": "petroleum",
  "bulk-inserter": "stack-inserter",
  "stone-wall": "wall",
  "small-lamp": "lamp",
  "small-electric-pole": "wooden-pole",
  "medium-electric-pole": "iron-pole",
  "big-electric-pole": "big-pole",
  "passive-provider-chest": "provider-chest"
};
export const F2_ITEMS = [
  {
    "id": "water",
    "official": "water",
    "name": "水",
    "cat": "fluid",
    "stack": 0,
    "fuel": 0,
    "fluid": true,
    "color": "#3d8bff",
    "icon": "water",
    "shape": "fluid",
    "desc": "由抽水机从湖面抽取。"
  },
  {
    "id": "steam",
    "official": "steam",
    "name": "蒸汽",
    "cat": "fluid",
    "stack": 0,
    "fuel": 0,
    "fluid": true,
    "color": "#d7e7f2",
    "icon": "steam",
    "shape": "fluid",
    "desc": "锅炉或换热器产生的蒸汽，用于发电。"
  },
  {
    "id": "sulfuric-acid",
    "official": "sulfuric-acid",
    "name": "硫酸",
    "cat": "fluid",
    "stack": 0,
    "fuel": 0,
    "fluid": true,
    "color": "#b7d63c",
    "icon": "sulfuric-acid",
    "shape": "fluid",
    "desc": "铀矿开采、电池与化工生产需要的腐蚀性液体。"
  },
  {
    "id": "crude-oil",
    "official": "crude-oil",
    "name": "原油",
    "cat": "fluid",
    "stack": 0,
    "fuel": 0,
    "fluid": true,
    "color": "#2a2726",
    "icon": "crude-oil",
    "shape": "fluid",
    "desc": "从原油油田抽取的黑色液体。"
  },
  {
    "id": "heavy-oil",
    "official": "heavy-oil",
    "name": "重油",
    "cat": "fluid",
    "stack": 0,
    "fuel": 0,
    "fluid": true,
    "color": "#a85a2a",
    "icon": "heavy-oil",
    "shape": "fluid",
    "desc": "可裂化为轻油，或生产润滑油和固体燃料。"
  },
  {
    "id": "light-oil",
    "official": "light-oil",
    "name": "轻油",
    "cat": "fluid",
    "stack": 0,
    "fuel": 0,
    "fluid": true,
    "color": "#e2b13c",
    "icon": "light-oil",
    "shape": "fluid",
    "desc": "可裂化为石油气，或生产固体燃料与火箭燃料。"
  },
  {
    "id": "petroleum",
    "official": "petroleum-gas",
    "name": "石油气",
    "cat": "fluid",
    "stack": 0,
    "fuel": 0,
    "fluid": true,
    "color": "#a98cff",
    "icon": "petroleum",
    "shape": "fluid",
    "desc": "生产塑料、硫磺和高级电路的基础流体。"
  },
  {
    "id": "lubricant",
    "official": "lubricant",
    "name": "润滑油",
    "cat": "fluid",
    "stack": 0,
    "fuel": 0,
    "fluid": true,
    "color": "#6b9a3a",
    "icon": "lubricant",
    "shape": "fluid",
    "desc": "由重油加工得到，用于电动机组。"
  },
  {
    "id": "stone-brick",
    "official": "stone-brick",
    "name": "石砖",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#cbbda2",
    "icon": "stone-brick",
    "shape": "brick",
    "mag": 0,
    "damage": 0,
    "desc": "石砖：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "wood",
    "official": "wood",
    "name": "木材",
    "cat": "raw",
    "stack": 100,
    "fuel": 2000000,
    "fluid": false,
    "color": "#9a6b3c",
    "icon": "wood",
    "shape": "wood",
    "mag": 0,
    "damage": 0,
    "desc": "木材：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "coal",
    "official": "coal",
    "name": "煤炭",
    "cat": "raw",
    "stack": 50,
    "fuel": 4000000,
    "fluid": false,
    "color": "#33373f",
    "icon": "coal",
    "shape": "coal",
    "mag": 0,
    "damage": 0,
    "desc": "煤炭：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "stone",
    "official": "stone",
    "name": "石料",
    "cat": "raw",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b7aa91",
    "icon": "stone",
    "shape": "ore",
    "mag": 0,
    "damage": 0,
    "desc": "石料：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "iron-ore",
    "official": "iron-ore",
    "name": "铁矿石",
    "cat": "raw",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#8fa7b8",
    "icon": "iron-ore",
    "shape": "ore",
    "mag": 0,
    "damage": 0,
    "desc": "铁矿石：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "copper-ore",
    "official": "copper-ore",
    "name": "铜矿石",
    "cat": "raw",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#d98752",
    "icon": "copper-ore",
    "shape": "ore",
    "mag": 0,
    "damage": 0,
    "desc": "铜矿石：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "iron-plate",
    "official": "iron-plate",
    "name": "铁板",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#b9c3cc",
    "icon": "iron-plate",
    "shape": "plate",
    "mag": 0,
    "damage": 0,
    "desc": "由铁矿石在熔炉中冶炼而成，最基础的金属材料。",
    "officialType": "item"
  },
  {
    "id": "copper-plate",
    "official": "copper-plate",
    "name": "铜板",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#dd8f5e",
    "icon": "copper-plate",
    "shape": "plate",
    "mag": 0,
    "damage": 0,
    "desc": "由铜矿石冶炼而成，用于铜线和电路。",
    "officialType": "item"
  },
  {
    "id": "copper-cable",
    "official": "copper-cable",
    "name": "铜线",
    "cat": "material",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#e5a16e",
    "icon": "copper-cable",
    "shape": "cable",
    "mag": 0,
    "damage": 0,
    "desc": "铜线：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "iron-stick",
    "official": "iron-stick",
    "name": "铁棒",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "iron-stick",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "铁棒：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "iron-gear-wheel",
    "official": "iron-gear-wheel",
    "name": "铁齿轮",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#9ba7b2",
    "icon": "iron-gear-wheel",
    "shape": "gear",
    "mag": 0,
    "damage": 0,
    "desc": "铁齿轮：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "electronic-circuit",
    "official": "electronic-circuit",
    "name": "电路板",
    "cat": "material",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#4fb36b",
    "icon": "electronic-circuit",
    "shape": "circuit",
    "mag": 0,
    "damage": 0,
    "desc": "由铁板和铜线制成的基础电路。",
    "officialType": "item"
  },
  {
    "id": "wooden-chest",
    "official": "wooden-chest",
    "name": "木箱",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#a97843",
    "icon": "wooden-chest",
    "shape": "chest",
    "mag": 0,
    "damage": 0,
    "desc": "木箱：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "wooden-chest"
  },
  {
    "id": "stone-furnace",
    "official": "stone-furnace",
    "name": "石炉",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#a5947a",
    "icon": "stone-furnace",
    "shape": "furnace",
    "mag": 0,
    "damage": 0,
    "desc": "石炉：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "stone-furnace"
  },
  {
    "id": "burner-mining-drill",
    "official": "burner-mining-drill",
    "name": "热能采矿机",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#a7794d",
    "icon": "burner-mining-drill",
    "shape": "drill",
    "mag": 0,
    "damage": 0,
    "desc": "热能采矿机：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "burner-mining-drill"
  },
  {
    "id": "electric-mining-drill",
    "official": "electric-mining-drill",
    "name": "电动采矿机",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6f9fc0",
    "icon": "electric-mining-drill",
    "shape": "drill",
    "mag": 0,
    "damage": 0,
    "desc": "电动采矿机：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "electric-mining-drill"
  },
  {
    "id": "burner-inserter",
    "official": "burner-inserter",
    "name": "热能机械臂",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b57a45",
    "icon": "burner-inserter",
    "shape": "inserter",
    "mag": 0,
    "damage": 0,
    "desc": "热能机械臂：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "burner-inserter"
  },
  {
    "id": "inserter",
    "official": "inserter",
    "name": "机械臂",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#d6b34a",
    "icon": "inserter",
    "shape": "inserter",
    "mag": 0,
    "damage": 0,
    "desc": "机械臂：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "inserter"
  },
  {
    "id": "fast-inserter",
    "official": "fast-inserter",
    "name": "快速机械臂",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#52b86a",
    "icon": "fast-inserter",
    "shape": "inserter",
    "mag": 0,
    "damage": 0,
    "desc": "快速机械臂：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "fast-inserter"
  },
  {
    "id": "long-handed-inserter",
    "official": "long-handed-inserter",
    "name": "长臂机械臂",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#d65a4a",
    "icon": "long-handed-inserter",
    "shape": "inserter",
    "mag": 0,
    "damage": 0,
    "desc": "长臂机械臂：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "long-handed-inserter"
  },
  {
    "id": "offshore-pump",
    "official": "offshore-pump",
    "name": "抽水机",
    "cat": "building",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#5a9bd8",
    "icon": "offshore-pump",
    "shape": "pumpjack",
    "mag": 0,
    "damage": 0,
    "desc": "抽水机：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "offshore-pump"
  },
  {
    "id": "pipe",
    "official": "pipe",
    "name": "管道",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#7f8d99",
    "icon": "pipe",
    "shape": "pipe",
    "mag": 0,
    "damage": 0,
    "desc": "管道：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "pipe"
  },
  {
    "id": "boiler",
    "official": "boiler",
    "name": "锅炉",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b0895a",
    "icon": "boiler",
    "shape": "boiler",
    "mag": 0,
    "damage": 0,
    "desc": "锅炉：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "boiler"
  },
  {
    "id": "steam-engine",
    "official": "steam-engine",
    "name": "蒸汽机",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#8d9ba7",
    "icon": "steam-engine",
    "shape": "engine",
    "mag": 0,
    "damage": 0,
    "desc": "蒸汽机：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "steam-engine"
  },
  {
    "id": "wooden-pole",
    "official": "small-electric-pole",
    "name": "小型电线杆",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#a87848",
    "icon": "wooden-pole",
    "shape": "pole",
    "mag": 0,
    "damage": 0,
    "desc": "小型电线杆：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "small-electric-pole"
  },
  {
    "id": "radar",
    "official": "radar",
    "name": "雷达",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6ca1c4",
    "icon": "radar",
    "shape": "radar",
    "mag": 0,
    "damage": 0,
    "desc": "雷达：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "radar"
  },
  {
    "id": "lamp",
    "official": "small-lamp",
    "name": "照明灯",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#e3d188",
    "icon": "lamp",
    "shape": "lamp",
    "mag": 0,
    "damage": 0,
    "desc": "照明灯：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "small-lamp"
  },
  {
    "id": "pipe-to-ground",
    "official": "pipe-to-ground",
    "name": "地下管道",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6f7f8c",
    "icon": "pipe-to-ground",
    "shape": "pipe",
    "mag": 0,
    "damage": 0,
    "desc": "地下管道：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "pipe-to-ground"
  },
  {
    "id": "assembling-machine-1",
    "official": "assembling-machine-1",
    "name": "组装机 1 型",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6f9b86",
    "icon": "assembling-machine-1",
    "shape": "assembler",
    "mag": 0,
    "damage": 0,
    "desc": "组装机 1 型：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "assembling-machine-1"
  },
  {
    "id": "assembling-machine-2",
    "official": "assembling-machine-2",
    "name": "组装机 2 型",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#4f8fb0",
    "icon": "assembling-machine-2",
    "shape": "assembler",
    "mag": 0,
    "damage": 0,
    "desc": "组装机 2 型：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "assembling-machine-2"
  },
  {
    "id": "red-wire",
    "official": "red-wire",
    "name": "红线",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "red-wire",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "红线：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "green-wire",
    "official": "green-wire",
    "name": "绿线",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#c0a05a",
    "icon": "green-wire",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "绿线：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "copper-wire",
    "official": "copper-wire",
    "name": "铜线缆",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "copper-wire",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "铜线缆：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "raw-fish",
    "official": "raw-fish",
    "name": "生鱼",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#8a7fc2",
    "icon": "raw-fish",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "生鱼，使用后可以恢复生命值。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "repair-pack",
    "official": "repair-pack",
    "name": "修理包",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "repair-pack",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "修理包：官方 2.0.77 基础版物品。",
    "officialType": "repair-tool"
  },
  {
    "id": "wall",
    "official": "stone-wall",
    "name": "石墙",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#b3a58d",
    "icon": "wall",
    "shape": "wall",
    "mag": 0,
    "damage": 0,
    "desc": "石墙：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "stone-wall"
  },
  {
    "id": "lab",
    "official": "lab",
    "name": "研究中心",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#7f95c7",
    "icon": "lab",
    "shape": "lab",
    "mag": 0,
    "damage": 0,
    "desc": "研究中心：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "lab"
  },
  {
    "id": "blueprint",
    "official": "blueprint",
    "name": "蓝图",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "blueprint",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "蓝图：官方 2.0.77 基础版物品。",
    "officialType": "blueprint",
    "tool": true
  },
  {
    "id": "science-red",
    "official": "automation-science-pack",
    "name": "自动化科技包",
    "cat": "science",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#e15a5a",
    "icon": "science-red",
    "shape": "flask",
    "mag": 0,
    "damage": 0,
    "desc": "自动化科技包：官方 2.0.77 基础版物品。",
    "officialType": "tool"
  },
  {
    "id": "science-green",
    "official": "logistic-science-pack",
    "name": "物流科技包",
    "cat": "science",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#55c56f",
    "icon": "science-green",
    "shape": "flask",
    "mag": 0,
    "damage": 0,
    "desc": "物流科技包：官方 2.0.77 基础版物品。",
    "officialType": "tool"
  },
  {
    "id": "steel-plate",
    "official": "steel-plate",
    "name": "钢板",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#7f8f9f",
    "icon": "steel-plate",
    "shape": "plate",
    "mag": 0,
    "damage": 0,
    "desc": "由 5 块铁板在熔炉中冶炼而成，高强度结构材料。",
    "officialType": "item"
  },
  {
    "id": "car",
    "official": "car",
    "name": "汽车",
    "cat": "building",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "car",
    "shape": "vehicle",
    "mag": 0,
    "damage": 0,
    "desc": "汽车：官方 2.0.77 基础版物品。",
    "officialType": "item-with-entity-data",
    "place": "car"
  },
  {
    "id": "engine-unit",
    "official": "engine-unit",
    "name": "发动机",
    "cat": "material",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#c0a46a",
    "icon": "engine-unit",
    "shape": "gear",
    "mag": 0,
    "damage": 0,
    "desc": "发动机：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "electric-furnace",
    "official": "electric-furnace",
    "name": "电炉",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6c9ed6",
    "icon": "electric-furnace",
    "shape": "furnace",
    "mag": 0,
    "damage": 0,
    "desc": "电炉：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "electric-furnace"
  },
  {
    "id": "solid-fuel",
    "official": "solid-fuel",
    "name": "固体燃料",
    "cat": "material",
    "stack": 50,
    "fuel": 12000000,
    "fluid": false,
    "color": "#5d5868",
    "icon": "solid-fuel",
    "shape": "fuel",
    "mag": 0,
    "damage": 0,
    "desc": "固体燃料：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "rocket-fuel",
    "official": "rocket-fuel",
    "name": "火箭燃料",
    "cat": "material",
    "stack": 20,
    "fuel": 100000000,
    "fluid": false,
    "color": "#d86b37",
    "icon": "rocket-fuel",
    "shape": "fuel",
    "mag": 0,
    "damage": 0,
    "desc": "火箭燃料：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "iron-chest",
    "official": "iron-chest",
    "name": "铁箱",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#8d9ba8",
    "icon": "iron-chest",
    "shape": "chest",
    "mag": 0,
    "damage": 0,
    "desc": "铁箱：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "iron-chest"
  },
  {
    "id": "big-pole",
    "official": "big-electric-pole",
    "name": "大型输电塔",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#7f93a5",
    "icon": "big-pole",
    "shape": "pole",
    "mag": 0,
    "damage": 0,
    "desc": "大型输电塔：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "big-electric-pole"
  },
  {
    "id": "iron-pole",
    "official": "medium-electric-pole",
    "name": "中型电线杆",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#9aa9b6",
    "icon": "iron-pole",
    "shape": "pole",
    "mag": 0,
    "damage": 0,
    "desc": "中型电线杆：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "medium-electric-pole"
  },
  {
    "id": "grenade",
    "official": "grenade",
    "name": "手雷",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "grenade",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "手雷：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "steel-furnace",
    "official": "steel-furnace",
    "name": "钢炉",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#7f93a6",
    "icon": "steel-furnace",
    "shape": "furnace",
    "mag": 0,
    "damage": 0,
    "desc": "钢炉：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "steel-furnace"
  },
  {
    "id": "gate",
    "official": "gate",
    "name": "大门",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#9a8f7a",
    "icon": "gate",
    "shape": "wall",
    "mag": 0,
    "damage": 0,
    "desc": "大门：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "gate"
  },
  {
    "id": "steel-chest",
    "official": "steel-chest",
    "name": "钢箱",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#657a8d",
    "icon": "steel-chest",
    "shape": "chest",
    "mag": 0,
    "damage": 0,
    "desc": "钢箱：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "steel-chest"
  },
  {
    "id": "solar-panel",
    "official": "solar-panel",
    "name": "太阳能板",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#4e77b8",
    "icon": "solar-panel",
    "shape": "solar",
    "mag": 0,
    "damage": 0,
    "desc": "太阳能板：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "solar-panel"
  },
  {
    "id": "locomotive",
    "official": "locomotive",
    "name": "机车",
    "cat": "building",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#c7a34e",
    "icon": "locomotive",
    "shape": "train",
    "mag": 0,
    "damage": 0,
    "desc": "机车：官方 2.0.77 基础版物品。",
    "officialType": "item-with-entity-data",
    "place": "locomotive"
  },
  {
    "id": "cargo-wagon",
    "official": "cargo-wagon",
    "name": "货运车厢",
    "cat": "building",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#c7a34e",
    "icon": "cargo-wagon",
    "shape": "train",
    "mag": 0,
    "damage": 0,
    "desc": "货运车厢：官方 2.0.77 基础版物品。",
    "officialType": "item-with-entity-data",
    "place": "cargo-wagon"
  },
  {
    "id": "rail",
    "official": "rail",
    "name": "铁轨",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#8a949d",
    "icon": "rail",
    "shape": "rail",
    "mag": 0,
    "damage": 0,
    "desc": "铁轨：官方 2.0.77 基础版物品。",
    "officialType": "rail-planner",
    "place": "straight-rail"
  },
  {
    "id": "train-stop",
    "official": "train-stop",
    "name": "火车站",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#d0a54b",
    "icon": "train-stop",
    "shape": "station",
    "mag": 0,
    "damage": 0,
    "desc": "火车站：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "train-stop"
  },
  {
    "id": "rail-signal",
    "official": "rail-signal",
    "name": "铁路信号灯",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#d0a54b",
    "icon": "rail-signal",
    "shape": "signal",
    "mag": 0,
    "damage": 0,
    "desc": "铁路信号灯：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "rail-signal"
  },
  {
    "id": "rail-chain-signal",
    "official": "rail-chain-signal",
    "name": "铁路连锁信号灯",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#8fb4d0",
    "icon": "rail-chain-signal",
    "shape": "signal",
    "mag": 0,
    "damage": 0,
    "desc": "铁路连锁信号灯：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "rail-chain-signal"
  },
  {
    "id": "concrete",
    "official": "concrete",
    "name": "混凝土",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#9a9a94",
    "icon": "concrete",
    "shape": "tile",
    "mag": 0,
    "damage": 0,
    "desc": "混凝土：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "refined-concrete",
    "official": "refined-concrete",
    "name": "精制混凝土",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#8a8a86",
    "icon": "refined-concrete",
    "shape": "tile",
    "mag": 0,
    "damage": 0,
    "desc": "精制混凝土：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "hazard-concrete",
    "official": "hazard-concrete",
    "name": "危险混凝土",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#c9a53d",
    "icon": "hazard-concrete",
    "shape": "tile",
    "mag": 0,
    "damage": 0,
    "desc": "危险混凝土：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "refined-hazard-concrete",
    "official": "refined-hazard-concrete",
    "name": "精制危险混凝土",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#b89a3d",
    "icon": "refined-hazard-concrete",
    "shape": "tile",
    "mag": 0,
    "damage": 0,
    "desc": "精制危险混凝土：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "landfill",
    "official": "landfill",
    "name": "填海料",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#8a7f6a",
    "icon": "landfill",
    "shape": "tile",
    "mag": 0,
    "damage": 0,
    "desc": "填海料：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "accumulator",
    "official": "accumulator",
    "name": "蓄电池组",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b4b957",
    "icon": "accumulator",
    "shape": "battery",
    "mag": 0,
    "damage": 0,
    "desc": "蓄电池组：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "accumulator"
  },
  {
    "id": "uranium-ore",
    "official": "uranium-ore",
    "name": "铀矿石",
    "cat": "raw",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#79d76a",
    "icon": "uranium-ore",
    "shape": "ore",
    "mag": 0,
    "damage": 0,
    "desc": "铀矿石：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "defender-capsule",
    "official": "defender-capsule",
    "name": "防御无人机胶囊",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "defender-capsule",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "防御无人机胶囊：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "transport-belt",
    "official": "transport-belt",
    "name": "传送带",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#c9a53d",
    "icon": "transport-belt",
    "shape": "belt",
    "mag": 0,
    "damage": 0,
    "desc": "传送带：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "transport-belt"
  },
  {
    "id": "fast-transport-belt",
    "official": "fast-transport-belt",
    "name": "高速传送带",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#d04f3f",
    "icon": "fast-transport-belt",
    "shape": "belt",
    "mag": 0,
    "damage": 0,
    "desc": "高速传送带：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "fast-transport-belt"
  },
  {
    "id": "express-transport-belt",
    "official": "express-transport-belt",
    "name": "极速传送带",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#4f8ad0",
    "icon": "express-transport-belt",
    "shape": "belt",
    "mag": 0,
    "damage": 0,
    "desc": "极速传送带：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "express-transport-belt"
  },
  {
    "id": "stack-inserter",
    "official": "bulk-inserter",
    "name": "集装机械臂",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#4d8fe0",
    "icon": "stack-inserter",
    "shape": "inserter",
    "mag": 0,
    "damage": 0,
    "desc": "集装机械臂：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "bulk-inserter"
  },
  {
    "id": "assembling-machine-3",
    "official": "assembling-machine-3",
    "name": "组装机 3 型",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#7b6fd6",
    "icon": "assembling-machine-3",
    "shape": "assembler",
    "mag": 0,
    "damage": 0,
    "desc": "组装机 3 型：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "assembling-machine-3"
  },
  {
    "id": "fluid-wagon",
    "official": "fluid-wagon",
    "name": "液罐车厢",
    "cat": "building",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#8aa0b8",
    "icon": "fluid-wagon",
    "shape": "train",
    "mag": 0,
    "damage": 0,
    "desc": "液罐车厢：官方 2.0.77 基础版物品。",
    "officialType": "item-with-entity-data",
    "place": "fluid-wagon"
  },
  {
    "id": "artillery-wagon",
    "official": "artillery-wagon",
    "name": "火炮车厢",
    "cat": "building",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#9a8a6a",
    "icon": "artillery-wagon",
    "shape": "train",
    "mag": 0,
    "damage": 0,
    "desc": "火炮车厢：官方 2.0.77 基础版物品。",
    "officialType": "item-with-entity-data",
    "place": "artillery-wagon"
  },
  {
    "id": "tank",
    "official": "tank",
    "name": "坦克",
    "cat": "building",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#7f8a6a",
    "icon": "tank",
    "shape": "vehicle",
    "mag": 0,
    "damage": 0,
    "desc": "坦克：官方 2.0.77 基础版物品。",
    "officialType": "item-with-entity-data",
    "place": "tank"
  },
  {
    "id": "science-blue",
    "official": "chemical-science-pack",
    "name": "化工科技包",
    "cat": "science",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#4b8fe8",
    "icon": "science-blue",
    "shape": "flask",
    "mag": 0,
    "damage": 0,
    "desc": "化工科技包：官方 2.0.77 基础版物品。",
    "officialType": "tool"
  },
  {
    "id": "science-military",
    "official": "military-science-pack",
    "name": "军事科技包",
    "cat": "science",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#a8adb5",
    "icon": "science-military",
    "shape": "flask",
    "mag": 0,
    "damage": 0,
    "desc": "军事科技包：官方 2.0.77 基础版物品。",
    "officialType": "tool"
  },
  {
    "id": "science-production",
    "official": "production-science-pack",
    "name": "生产科技包",
    "cat": "science",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#b36ae0",
    "icon": "science-production",
    "shape": "flask",
    "mag": 0,
    "damage": 0,
    "desc": "生产科技包：官方 2.0.77 基础版物品。",
    "officialType": "tool"
  },
  {
    "id": "science-utility",
    "official": "utility-science-pack",
    "name": "效用科技包",
    "cat": "science",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#e3c344",
    "icon": "science-utility",
    "shape": "flask",
    "mag": 0,
    "damage": 0,
    "desc": "效用科技包：官方 2.0.77 基础版物品。",
    "officialType": "tool"
  },
  {
    "id": "space-science-pack",
    "official": "space-science-pack",
    "name": "太空科技包",
    "cat": "science",
    "stack": 2000,
    "fuel": 0,
    "fluid": false,
    "color": "#f2f5f8",
    "icon": "space-science-pack",
    "shape": "flask",
    "mag": 0,
    "damage": 0,
    "desc": "太空科技包，在基础版中通过向太空发射火箭获得。",
    "officialType": "tool"
  },
  {
    "id": "underground-belt",
    "official": "underground-belt",
    "name": "地下传送带",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b08c2f",
    "icon": "underground-belt",
    "shape": "belt",
    "mag": 0,
    "damage": 0,
    "desc": "地下传送带：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "underground-belt"
  },
  {
    "id": "fast-underground-belt",
    "official": "fast-underground-belt",
    "name": "高速地下传送带",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#c24a3f",
    "icon": "fast-underground-belt",
    "shape": "belt",
    "mag": 0,
    "damage": 0,
    "desc": "高速地下传送带：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "fast-underground-belt"
  },
  {
    "id": "express-underground-belt",
    "official": "express-underground-belt",
    "name": "极速地下传送带",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#4a7fc2",
    "icon": "express-underground-belt",
    "shape": "belt",
    "mag": 0,
    "damage": 0,
    "desc": "极速地下传送带：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "express-underground-belt"
  },
  {
    "id": "splitter",
    "official": "splitter",
    "name": "分流器",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#d2b14c",
    "icon": "splitter",
    "shape": "splitter",
    "mag": 0,
    "damage": 0,
    "desc": "分流器：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "splitter"
  },
  {
    "id": "fast-splitter",
    "official": "fast-splitter",
    "name": "高速分流器",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#d05545",
    "icon": "fast-splitter",
    "shape": "splitter",
    "mag": 0,
    "damage": 0,
    "desc": "高速分流器：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "fast-splitter"
  },
  {
    "id": "express-splitter",
    "official": "express-splitter",
    "name": "极速分流器",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#4f8ad0",
    "icon": "express-splitter",
    "shape": "splitter",
    "mag": 0,
    "damage": 0,
    "desc": "极速分流器：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "express-splitter"
  },
  {
    "id": "advanced-circuit",
    "official": "advanced-circuit",
    "name": "高级电路",
    "cat": "material",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#d84e4e",
    "icon": "advanced-circuit",
    "shape": "circuit",
    "mag": 0,
    "damage": 0,
    "desc": "由电路板、塑料和铜线制成的高级电路。",
    "officialType": "item"
  },
  {
    "id": "processing-unit",
    "official": "processing-unit",
    "name": "处理器",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#4f79e8",
    "icon": "processing-unit",
    "shape": "circuit",
    "mag": 0,
    "damage": 0,
    "desc": "由电路板、高级电路和硫酸制成的运算核心。",
    "officialType": "item"
  },
  {
    "id": "logistic-robot",
    "official": "logistic-robot",
    "name": "物流机器人",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#d6a84a",
    "icon": "logistic-robot",
    "shape": "robot",
    "mag": 0,
    "damage": 0,
    "desc": "物流机器人：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "logistic-robot"
  },
  {
    "id": "construction-robot",
    "official": "construction-robot",
    "name": "建设机器人",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#d6a84a",
    "icon": "construction-robot",
    "shape": "robot",
    "mag": 0,
    "damage": 0,
    "desc": "建设机器人：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "construction-robot"
  },
  {
    "id": "provider-chest",
    "official": "passive-provider-chest",
    "name": "被动供货箱",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#c95b46",
    "icon": "provider-chest",
    "shape": "chest",
    "mag": 0,
    "damage": 0,
    "desc": "被动供货箱：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "passive-provider-chest"
  },
  {
    "id": "active-provider-chest",
    "official": "active-provider-chest",
    "name": "主动供货箱",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b84a38",
    "icon": "active-provider-chest",
    "shape": "chest",
    "mag": 0,
    "damage": 0,
    "desc": "主动供货箱：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "active-provider-chest"
  },
  {
    "id": "storage-chest",
    "official": "storage-chest",
    "name": "物流储存箱",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#bf8a3e",
    "icon": "storage-chest",
    "shape": "chest",
    "mag": 0,
    "damage": 0,
    "desc": "物流储存箱：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "storage-chest"
  },
  {
    "id": "buffer-chest",
    "official": "buffer-chest",
    "name": "物流缓冲箱",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#c28a52",
    "icon": "buffer-chest",
    "shape": "chest",
    "mag": 0,
    "damage": 0,
    "desc": "物流缓冲箱：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "buffer-chest"
  },
  {
    "id": "requester-chest",
    "official": "requester-chest",
    "name": "物流需求箱",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#4d7fc9",
    "icon": "requester-chest",
    "shape": "chest",
    "mag": 0,
    "damage": 0,
    "desc": "物流需求箱：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "requester-chest"
  },
  {
    "id": "rocket-silo",
    "official": "rocket-silo",
    "name": "火箭发射井",
    "cat": "building",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#9aaebe",
    "icon": "rocket-silo",
    "shape": "silo",
    "mag": 0,
    "damage": 0,
    "desc": "火箭发射井：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "rocket-silo"
  },
  {
    "id": "cargo-landing-pad",
    "official": "cargo-landing-pad",
    "name": "货运着陆平台",
    "cat": "building",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#8a9aa8",
    "icon": "cargo-landing-pad",
    "shape": "station",
    "mag": 0,
    "damage": 0,
    "desc": "货运着陆平台：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "cargo-landing-pad"
  },
  {
    "id": "roboport",
    "official": "roboport",
    "name": "机器人指令中心",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#d6a84a",
    "icon": "roboport",
    "shape": "roboport",
    "mag": 0,
    "damage": 0,
    "desc": "机器人指令中心：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "roboport"
  },
  {
    "id": "substation",
    "official": "substation",
    "name": "变电站",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9fc2",
    "icon": "substation",
    "shape": "pole",
    "mag": 0,
    "damage": 0,
    "desc": "变电站：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "substation"
  },
  {
    "id": "beacon",
    "official": "beacon",
    "name": "信标",
    "cat": "building",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#7f8ad0",
    "icon": "beacon",
    "shape": "beacon",
    "mag": 0,
    "damage": 0,
    "desc": "信标：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "beacon"
  },
  {
    "id": "storage-tank",
    "official": "storage-tank",
    "name": "储液罐",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#9aa8b4",
    "icon": "storage-tank",
    "shape": "tank",
    "mag": 0,
    "damage": 0,
    "desc": "储液罐：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "storage-tank"
  },
  {
    "id": "pump",
    "official": "pump",
    "name": "泵",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6e98b8",
    "icon": "pump",
    "shape": "pipe",
    "mag": 0,
    "damage": 0,
    "desc": "泵：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "pump"
  },
  {
    "id": "upgrade-planner",
    "official": "upgrade-planner",
    "name": "升级规划器",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "upgrade-planner",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "升级规划器：官方 2.0.77 基础版物品。",
    "officialType": "upgrade-item",
    "tool": true
  },
  {
    "id": "deconstruction-planner",
    "official": "deconstruction-planner",
    "name": "拆除规划器",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#c0a05a",
    "icon": "deconstruction-planner",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "拆除规划器：官方 2.0.77 基础版物品。",
    "officialType": "deconstruction-item",
    "tool": true
  },
  {
    "id": "blueprint-book",
    "official": "blueprint-book",
    "name": "蓝图簿",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "blueprint-book",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "蓝图簿：官方 2.0.77 基础版物品。",
    "officialType": "blueprint-book",
    "tool": true
  },
  {
    "id": "pumpjack",
    "official": "pumpjack",
    "name": "抽油机",
    "cat": "building",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#8f7f68",
    "icon": "pumpjack",
    "shape": "pumpjack",
    "mag": 0,
    "damage": 0,
    "desc": "抽油机：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "pumpjack"
  },
  {
    "id": "oil-refinery",
    "official": "oil-refinery",
    "name": "炼油厂",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#6d7694",
    "icon": "oil-refinery",
    "shape": "refinery",
    "mag": 0,
    "damage": 0,
    "desc": "炼油厂：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "oil-refinery"
  },
  {
    "id": "chemical-plant",
    "official": "chemical-plant",
    "name": "化工厂",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#7a8bb0",
    "icon": "chemical-plant",
    "shape": "chemical",
    "mag": 0,
    "damage": 0,
    "desc": "化工厂：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "chemical-plant"
  },
  {
    "id": "sulfur",
    "official": "sulfur",
    "name": "硫磺",
    "cat": "material",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#e6d43a",
    "icon": "sulfur",
    "shape": "powder",
    "mag": 0,
    "damage": 0,
    "desc": "硫磺：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "barrel",
    "official": "barrel",
    "name": "桶",
    "cat": "material",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "barrel",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "桶：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "plastic-bar",
    "official": "plastic-bar",
    "name": "塑料棒",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#eeeeee",
    "icon": "plastic-bar",
    "shape": "bar",
    "mag": 0,
    "damage": 0,
    "desc": "塑料棒：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "electric-engine-unit",
    "official": "electric-engine-unit",
    "name": "电动机组",
    "cat": "material",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#7dc7c9",
    "icon": "electric-engine-unit",
    "shape": "gear",
    "mag": 0,
    "damage": 0,
    "desc": "电动机组：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "explosives",
    "official": "explosives",
    "name": "炸药",
    "cat": "material",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "explosives",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "炸药：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "battery",
    "official": "battery",
    "name": "蓄电池",
    "cat": "material",
    "stack": 200,
    "fuel": 0,
    "fluid": false,
    "color": "#c7cf58",
    "icon": "battery",
    "shape": "battery",
    "mag": 0,
    "damage": 0,
    "desc": "蓄电池：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "flying-robot-frame",
    "official": "flying-robot-frame",
    "name": "飞行机器人框架",
    "cat": "material",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#a9c7c9",
    "icon": "flying-robot-frame",
    "shape": "frame",
    "mag": 0,
    "damage": 0,
    "desc": "飞行机器人框架：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "low-density-structure",
    "official": "low-density-structure",
    "name": "轻质框架",
    "cat": "material",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#a9c7c9",
    "icon": "low-density-structure",
    "shape": "frame",
    "mag": 0,
    "damage": 0,
    "desc": "轻质框架：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "nuclear-fuel",
    "official": "nuclear-fuel",
    "name": "核燃料",
    "cat": "material",
    "stack": 1,
    "fuel": 1210000000,
    "fluid": false,
    "color": "#8ee06a",
    "icon": "nuclear-fuel",
    "shape": "fuel",
    "mag": 0,
    "damage": 0,
    "desc": "高能燃料，可在列车、锅炉和核反应堆中使用。",
    "officialType": "item"
  },
  {
    "id": "rocket-part",
    "official": "rocket-part",
    "name": "火箭部件",
    "cat": "material",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#c8d2da",
    "icon": "rocket-part",
    "shape": "frame",
    "mag": 0,
    "damage": 0,
    "desc": "在火箭发射井中生产，集齐 100 个即可发射火箭。",
    "officialType": "item",
    "hiddenInList": true
  },
  {
    "id": "satellite",
    "official": "satellite",
    "name": "卫星",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "satellite",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "卫星：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "spidertron",
    "official": "spidertron",
    "name": "蜘蛛机甲",
    "cat": "building",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "spidertron",
    "shape": "vehicle",
    "mag": 0,
    "damage": 0,
    "desc": "蜘蛛机甲：官方 2.0.77 基础版物品。",
    "officialType": "item-with-entity-data",
    "place": "spidertron"
  },
  {
    "id": "spidertron-remote",
    "official": "spidertron-remote",
    "name": "蜘蛛机甲遥控器",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "spidertron-remote",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "蜘蛛机甲遥控器：官方 2.0.77 基础版物品。",
    "officialType": "spidertron-remote",
    "usable": true
  },
  {
    "id": "nuclear-reactor",
    "official": "nuclear-reactor",
    "name": "核反应堆",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "nuclear-reactor",
    "shape": "reactor",
    "mag": 0,
    "damage": 0,
    "desc": "核反应堆：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "nuclear-reactor"
  },
  {
    "id": "uranium-235",
    "official": "uranium-235",
    "name": "铀-235",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#7ff06a",
    "icon": "uranium-235",
    "shape": "powder",
    "mag": 0,
    "damage": 0,
    "desc": "在离心机中处理铀矿石得到的稀有同位素，用于核燃料与核弹。",
    "officialType": "item"
  },
  {
    "id": "uranium-238",
    "official": "uranium-238",
    "name": "铀-238",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#6d8b66",
    "icon": "uranium-238",
    "shape": "powder",
    "mag": 0,
    "damage": 0,
    "desc": "在离心机中处理铀矿石得到的常见同位素，用于铀燃料棒和穿甲弹。",
    "officialType": "item"
  },
  {
    "id": "centrifuge",
    "official": "centrifuge",
    "name": "离心机",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9fb0",
    "icon": "centrifuge",
    "shape": "centrifuge",
    "mag": 0,
    "damage": 0,
    "desc": "离心机：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "centrifuge"
  },
  {
    "id": "uranium-fuel-cell",
    "official": "uranium-fuel-cell",
    "name": "铀燃料棒",
    "cat": "material",
    "stack": 50,
    "fuel": 8000000000,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "uranium-fuel-cell",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "铀燃料棒：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "depleted-uranium-fuel-cell",
    "official": "depleted-uranium-fuel-cell",
    "name": "乏铀燃料棒",
    "cat": "material",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "depleted-uranium-fuel-cell",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "乏铀燃料棒：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "heat-exchanger",
    "official": "heat-exchanger",
    "name": "换热器",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b0896a",
    "icon": "heat-exchanger",
    "shape": "boiler",
    "mag": 0,
    "damage": 0,
    "desc": "换热器：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "heat-exchanger"
  },
  {
    "id": "steam-turbine",
    "official": "steam-turbine",
    "name": "蒸汽涡轮机",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#8d9ba7",
    "icon": "steam-turbine",
    "shape": "engine",
    "mag": 0,
    "damage": 0,
    "desc": "蒸汽涡轮机：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "steam-turbine"
  },
  {
    "id": "heat-pipe",
    "official": "heat-pipe",
    "name": "热管",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#a06a4a",
    "icon": "heat-pipe",
    "shape": "pipe",
    "mag": 0,
    "damage": 0,
    "desc": "热管：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "heat-pipe"
  },
  {
    "id": "speed-module",
    "official": "speed-module",
    "name": "速度模块 1",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6f9fc0",
    "icon": "speed-module",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "速度模块 1：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "speed-module-2",
    "official": "speed-module-2",
    "name": "速度模块 2",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#c0a05a",
    "icon": "speed-module-2",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "速度模块 2：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "speed-module-3",
    "official": "speed-module-3",
    "name": "速度模块 3",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#9aa7b2",
    "icon": "speed-module-3",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "速度模块 3：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "efficiency-module",
    "official": "efficiency-module",
    "name": "节能模块 1",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#9aa7b2",
    "icon": "efficiency-module",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "节能模块 1：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "efficiency-module-2",
    "official": "efficiency-module-2",
    "name": "节能模块 2",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#8a7fc2",
    "icon": "efficiency-module-2",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "节能模块 2：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "efficiency-module-3",
    "official": "efficiency-module-3",
    "name": "节能模块 3",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "efficiency-module-3",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "节能模块 3：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "productivity-module",
    "official": "productivity-module",
    "name": "产能模块 1",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#c0a05a",
    "icon": "productivity-module",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "产能模块 1：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "productivity-module-2",
    "official": "productivity-module-2",
    "name": "产能模块 2",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b06a6a",
    "icon": "productivity-module-2",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "产能模块 2：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "productivity-module-3",
    "official": "productivity-module-3",
    "name": "产能模块 3",
    "cat": "module",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#8a7fc2",
    "icon": "productivity-module-3",
    "shape": "module",
    "mag": 0,
    "damage": 0,
    "desc": "产能模块 3：官方 2.0.77 基础版物品。",
    "officialType": "module",
    "module": true
  },
  {
    "id": "uranium-rounds-magazine",
    "official": "uranium-rounds-magazine",
    "name": "铀弹匣",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#7fd85f",
    "icon": "uranium-rounds-magazine",
    "shape": "ammo",
    "mag": 10,
    "damage": 24,
    "desc": "铀弹匣：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 0,
    "splashDamage": 0,
    "pellets": 1,
    "weapons": [
      "pistol",
      "submachine-gun",
      "gun-turret"
    ],
    "ammoCat": "bullet"
  },
  {
    "id": "flamethrower-ammo",
    "official": "flamethrower-ammo",
    "name": "喷火器燃料",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#e07a3a",
    "icon": "flamethrower-ammo",
    "shape": "fuel",
    "mag": 100,
    "damage": 2,
    "desc": "喷火器燃料：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 2.5,
    "splashDamage": 2,
    "pellets": 1,
    "weapons": [
      "flamethrower"
    ],
    "ammoCat": "flamethrower"
  },
  {
    "id": "rocket",
    "official": "rocket",
    "name": "火箭弹",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#c9b384",
    "icon": "rocket",
    "shape": "ammo",
    "mag": 1,
    "damage": 200,
    "desc": "火箭弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 0,
    "splashDamage": 0,
    "pellets": 1,
    "weapons": [
      "rocket-launcher",
      "spidertron"
    ],
    "ammoCat": "rocket"
  },
  {
    "id": "explosive-rocket",
    "official": "explosive-rocket",
    "name": "爆炸火箭弹",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#e06a3a",
    "icon": "explosive-rocket",
    "shape": "ammo",
    "mag": 1,
    "damage": 50,
    "desc": "爆炸火箭弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 6.5,
    "splashDamage": 100,
    "pellets": 1,
    "weapons": [
      "rocket-launcher",
      "spidertron"
    ],
    "ammoCat": "rocket"
  },
  {
    "id": "atomic-bomb",
    "official": "atomic-bomb",
    "name": "原子弹",
    "cat": "ammo",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#a8f06a",
    "icon": "atomic-bomb",
    "shape": "ammo",
    "mag": 1,
    "damage": 400,
    "desc": "原子弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 7,
    "splashDamage": 100,
    "pellets": 1,
    "weapons": [
      "rocket-launcher",
      "spidertron"
    ],
    "ammoCat": "rocket",
    "atomic": {
      "innerRadius": 7,
      "innerDamage": 100,
      "innerFalloff": 0.01,
      "radius": 35,
      "waveDamage": 400,
      "waveMinModifier": 0.1
    }
  },
  {
    "id": "piercing-shotgun-shell",
    "official": "piercing-shotgun-shell",
    "name": "穿甲霰弹",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#e0844a",
    "icon": "piercing-shotgun-shell",
    "shape": "ammo",
    "mag": 10,
    "damage": 8,
    "desc": "穿甲霰弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 0,
    "splashDamage": 0,
    "pellets": 16,
    "weapons": [
      "shotgun",
      "combat-shotgun"
    ],
    "ammoCat": "shotgun-shell"
  },
  {
    "id": "cannon-shell",
    "official": "cannon-shell",
    "name": "加农炮弹",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#b8904a",
    "icon": "cannon-shell",
    "shape": "ammo",
    "mag": 1,
    "damage": 1100,
    "desc": "加农炮弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 0,
    "splashDamage": 0,
    "pellets": 1,
    "weapons": [
      "tank-cannon"
    ],
    "ammoCat": "cannon-shell",
    "pierce": 1000,
    "direct": [
      {
        "amount": 1000,
        "type": "physical"
      },
      {
        "amount": 100,
        "type": "explosion"
      }
    ]
  },
  {
    "id": "explosive-cannon-shell",
    "official": "explosive-cannon-shell",
    "name": "爆炸加农炮弹",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#d67a3a",
    "icon": "explosive-cannon-shell",
    "shape": "ammo",
    "mag": 1,
    "damage": 180,
    "desc": "爆炸加农炮弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 4,
    "splashDamage": 300,
    "pellets": 1,
    "weapons": [
      "tank-cannon"
    ],
    "ammoCat": "cannon-shell",
    "pierce": 100,
    "direct": [
      {
        "amount": 180,
        "type": "physical"
      }
    ]
  },
  {
    "id": "uranium-cannon-shell",
    "official": "uranium-cannon-shell",
    "name": "铀加农炮弹",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "uranium-cannon-shell",
    "shape": "ammo",
    "mag": 1,
    "damage": 2200,
    "desc": "铀加农炮弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 0,
    "splashDamage": 0,
    "pellets": 1,
    "weapons": [
      "tank-cannon"
    ],
    "ammoCat": "cannon-shell",
    "pierce": 2200,
    "direct": [
      {
        "amount": 2000,
        "type": "physical"
      },
      {
        "amount": 200,
        "type": "explosion"
      }
    ]
  },
  {
    "id": "explosive-uranium-cannon-shell",
    "official": "explosive-uranium-cannon-shell",
    "name": "爆炸铀加农炮弹",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "explosive-uranium-cannon-shell",
    "shape": "ammo",
    "mag": 1,
    "damage": 350,
    "desc": "爆炸铀加农炮弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 4.25,
    "splashDamage": 315,
    "pellets": 1,
    "weapons": [
      "tank-cannon"
    ],
    "ammoCat": "cannon-shell",
    "pierce": 150,
    "direct": [
      {
        "amount": 350,
        "type": "physical"
      }
    ]
  },
  {
    "id": "artillery-shell",
    "official": "artillery-shell",
    "name": "火炮弹药",
    "cat": "ammo",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#9aa4ad",
    "icon": "artillery-shell",
    "shape": "ammo",
    "mag": 1,
    "damage": 2000,
    "desc": "火炮弹药：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 4,
    "splashDamage": 2000,
    "pellets": 1,
    "weapons": [
      "artillery-turret"
    ],
    "ammoCat": "artillery-shell"
  },
  {
    "id": "flamethrower",
    "official": "flamethrower",
    "name": "喷火器",
    "cat": "tool",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#d06a3a",
    "icon": "flamethrower",
    "shape": "gun",
    "mag": 0,
    "damage": 0,
    "desc": "喷火器：官方 2.0.77 基础版物品。",
    "officialType": "gun",
    "gun": true,
    "cooldown": 0.05,
    "range": 15,
    "minRange": 3,
    "damageModifier": 1,
    "weapons": [
      "flamethrower-ammo"
    ]
  },
  {
    "id": "land-mine",
    "official": "land-mine",
    "name": "地雷",
    "cat": "building",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#6a6a6a",
    "icon": "land-mine",
    "shape": "mine",
    "mag": 0,
    "damage": 0,
    "desc": "地雷：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "land-mine"
  },
  {
    "id": "rocket-launcher",
    "official": "rocket-launcher",
    "name": "火箭筒",
    "cat": "tool",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#7d9c6a",
    "icon": "rocket-launcher",
    "shape": "gun",
    "mag": 0,
    "damage": 0,
    "desc": "火箭筒：官方 2.0.77 基础版物品。",
    "officialType": "gun",
    "gun": true,
    "cooldown": 1,
    "range": 36,
    "minRange": 0,
    "damageModifier": 1,
    "weapons": [
      "rocket",
      "explosive-rocket",
      "atomic-bomb"
    ]
  },
  {
    "id": "combat-shotgun",
    "official": "combat-shotgun",
    "name": "战斗霰弹枪",
    "cat": "tool",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#8f7a6a",
    "icon": "combat-shotgun",
    "shape": "gun",
    "mag": 0,
    "damage": 0,
    "desc": "战斗霰弹枪：官方 2.0.77 基础版物品。",
    "officialType": "gun",
    "gun": true,
    "cooldown": 0.5,
    "range": 15,
    "minRange": 0,
    "damageModifier": 1.2,
    "weapons": [
      "shotgun-shell",
      "piercing-shotgun-shell"
    ]
  },
  {
    "id": "modular-armor",
    "official": "modular-armor",
    "name": "模块化护甲",
    "cat": "equipment",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#6f9e9e",
    "icon": "modular-armor",
    "shape": "armor",
    "mag": 0,
    "damage": 0,
    "desc": "模块化护甲：官方 2.0.77 基础版物品。",
    "officialType": "armor",
    "armor": {
      "physical": {
        "decrease": 6,
        "percent": 30
      },
      "acid": {
        "decrease": 0,
        "percent": 50
      },
      "explosion": {
        "decrease": 30,
        "percent": 35
      },
      "fire": {
        "decrease": 0,
        "percent": 40
      }
    }
  },
  {
    "id": "power-armor",
    "official": "power-armor",
    "name": "动力装甲",
    "cat": "equipment",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#6d84c8",
    "icon": "power-armor",
    "shape": "armor",
    "mag": 0,
    "damage": 0,
    "desc": "动力装甲：官方 2.0.77 基础版物品。",
    "officialType": "armor",
    "armor": {
      "physical": {
        "decrease": 8,
        "percent": 30
      },
      "acid": {
        "decrease": 0,
        "percent": 60
      },
      "explosion": {
        "decrease": 40,
        "percent": 40
      },
      "fire": {
        "decrease": 0,
        "percent": 60
      }
    }
  },
  {
    "id": "power-armor-mk2",
    "official": "power-armor-mk2",
    "name": "动力装甲 MK2",
    "cat": "equipment",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#8a6fd6",
    "icon": "power-armor-mk2",
    "shape": "armor",
    "mag": 0,
    "damage": 0,
    "desc": "动力装甲 MK2：官方 2.0.77 基础版物品。",
    "officialType": "armor",
    "armor": {
      "physical": {
        "decrease": 10,
        "percent": 40
      },
      "acid": {
        "decrease": 0,
        "percent": 70
      },
      "explosion": {
        "decrease": 60,
        "percent": 50
      },
      "fire": {
        "decrease": 0,
        "percent": 70
      }
    }
  },
  {
    "id": "cluster-grenade",
    "official": "cluster-grenade",
    "name": "集束手雷",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "cluster-grenade",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "集束手雷：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "poison-capsule",
    "official": "poison-capsule",
    "name": "毒气胶囊",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#9aa7b2",
    "icon": "poison-capsule",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "毒气胶囊：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "slowdown-capsule",
    "official": "slowdown-capsule",
    "name": "减速胶囊",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "slowdown-capsule",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "减速胶囊：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "distractor-capsule",
    "official": "distractor-capsule",
    "name": "干扰无人机胶囊",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "distractor-capsule",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "干扰无人机胶囊：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "destroyer-capsule",
    "official": "destroyer-capsule",
    "name": "毁灭无人机胶囊",
    "cat": "material",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#c0a05a",
    "icon": "destroyer-capsule",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "毁灭无人机胶囊：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "cliff-explosives",
    "official": "cliff-explosives",
    "name": "悬崖炸药",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "cliff-explosives",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "悬崖炸药：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "firearm-magazine",
    "official": "firearm-magazine",
    "name": "普通弹匣",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#c9a45d",
    "icon": "firearm-magazine",
    "shape": "ammo",
    "mag": 10,
    "damage": 5,
    "desc": "弹匣容量 10 发，每发 5 点物理伤害，供手枪、冲锋枪与机枪炮塔使用。",
    "officialType": "ammo",
    "splash": 0,
    "splashDamage": 0,
    "pellets": 1,
    "weapons": [
      "pistol",
      "submachine-gun",
      "gun-turret"
    ],
    "ammoCat": "bullet"
  },
  {
    "id": "piercing-rounds-magazine",
    "official": "piercing-rounds-magazine",
    "name": "穿甲弹匣",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#d97a4a",
    "icon": "piercing-rounds-magazine",
    "shape": "ammo",
    "mag": 10,
    "damage": 8,
    "desc": "弹匣容量 10 发，每发 8 点物理伤害，供手枪、冲锋枪与机枪炮塔使用。",
    "officialType": "ammo",
    "splash": 0,
    "splashDamage": 0,
    "pellets": 1,
    "weapons": [
      "pistol",
      "submachine-gun",
      "gun-turret"
    ],
    "ammoCat": "bullet"
  },
  {
    "id": "shotgun-shell",
    "official": "shotgun-shell",
    "name": "霰弹",
    "cat": "ammo",
    "stack": 100,
    "fuel": 0,
    "fluid": false,
    "color": "#d65a4a",
    "icon": "shotgun-shell",
    "shape": "ammo",
    "mag": 10,
    "damage": 8,
    "desc": "霰弹：官方 2.0.77 基础版物品。",
    "officialType": "ammo",
    "splash": 0,
    "splashDamage": 0,
    "pellets": 12,
    "weapons": [
      "shotgun",
      "combat-shotgun"
    ],
    "ammoCat": "shotgun-shell"
  },
  {
    "id": "light-armor",
    "official": "light-armor",
    "name": "轻型护甲",
    "cat": "equipment",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#b08c5a",
    "icon": "light-armor",
    "shape": "armor",
    "mag": 0,
    "damage": 0,
    "desc": "轻型护甲：官方 2.0.77 基础版物品。",
    "officialType": "armor",
    "armor": {
      "physical": {
        "decrease": 3,
        "percent": 20
      },
      "acid": {
        "decrease": 0,
        "percent": 20
      },
      "explosion": {
        "decrease": 2,
        "percent": 20
      },
      "fire": {
        "decrease": 0,
        "percent": 10
      }
    }
  },
  {
    "id": "heavy-armor",
    "official": "heavy-armor",
    "name": "重型护甲",
    "cat": "equipment",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "heavy-armor",
    "shape": "armor",
    "mag": 0,
    "damage": 0,
    "desc": "重型护甲：官方 2.0.77 基础版物品。",
    "officialType": "armor",
    "armor": {
      "physical": {
        "decrease": 6,
        "percent": 30
      },
      "explosion": {
        "decrease": 20,
        "percent": 30
      },
      "acid": {
        "decrease": 0,
        "percent": 40
      },
      "fire": {
        "decrease": 0,
        "percent": 30
      }
    }
  },
  {
    "id": "pistol",
    "official": "pistol",
    "name": "手枪",
    "cat": "tool",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#b8c2cb",
    "icon": "pistol",
    "shape": "pistol",
    "mag": 0,
    "damage": 0,
    "desc": "手枪：官方 2.0.77 基础版物品。",
    "officialType": "gun",
    "gun": true,
    "cooldown": 0.25,
    "range": 15,
    "minRange": 0,
    "damageModifier": 1,
    "weapons": [
      "firearm-magazine",
      "piercing-rounds-magazine",
      "uranium-rounds-magazine"
    ]
  },
  {
    "id": "submachine-gun",
    "official": "submachine-gun",
    "name": "冲锋枪",
    "cat": "tool",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#9aa8b5",
    "icon": "submachine-gun",
    "shape": "gun",
    "mag": 0,
    "damage": 0,
    "desc": "冲锋枪：官方 2.0.77 基础版物品。",
    "officialType": "gun",
    "gun": true,
    "cooldown": 0.1,
    "range": 18,
    "minRange": 0,
    "damageModifier": 1,
    "weapons": [
      "firearm-magazine",
      "piercing-rounds-magazine",
      "uranium-rounds-magazine"
    ]
  },
  {
    "id": "shotgun",
    "official": "shotgun",
    "name": "霰弹枪",
    "cat": "tool",
    "stack": 5,
    "fuel": 0,
    "fluid": false,
    "color": "#b58a5a",
    "icon": "shotgun",
    "shape": "gun",
    "mag": 0,
    "damage": 0,
    "desc": "霰弹枪：官方 2.0.77 基础版物品。",
    "officialType": "gun",
    "gun": true,
    "cooldown": 1,
    "range": 15,
    "minRange": 1,
    "damageModifier": 1,
    "weapons": [
      "shotgun-shell",
      "piercing-shotgun-shell"
    ]
  },
  {
    "id": "solar-panel-equipment",
    "official": "solar-panel-equipment",
    "name": "太阳能板装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "solar-panel-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "太阳能板装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "fission-reactor-equipment",
    "official": "fission-reactor-equipment",
    "name": "裂变反应堆装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#7f9a6a",
    "icon": "fission-reactor-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "裂变反应堆装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "battery-equipment",
    "official": "battery-equipment",
    "name": "电池装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "battery-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "电池装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "battery-mk2-equipment",
    "official": "battery-mk2-equipment",
    "name": "电池 MK2 装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#8a7fc2",
    "icon": "battery-mk2-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "电池 MK2 装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "belt-immunity-equipment",
    "official": "belt-immunity-equipment",
    "name": "防传送带装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#c0a05a",
    "icon": "belt-immunity-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "防传送带装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "exoskeleton-equipment",
    "official": "exoskeleton-equipment",
    "name": "外骨骼装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#6f9fc0",
    "icon": "exoskeleton-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "外骨骼装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "personal-roboport-equipment",
    "official": "personal-roboport-equipment",
    "name": "个人机器人指令中心装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "personal-roboport-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "个人机器人指令中心装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "personal-roboport-mk2-equipment",
    "official": "personal-roboport-mk2-equipment",
    "name": "个人机器人指令中心 MK2 装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#9aa7b2",
    "icon": "personal-roboport-mk2-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "个人机器人指令中心 MK2 装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "night-vision-equipment",
    "official": "night-vision-equipment",
    "name": "夜视装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "night-vision-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "夜视装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "energy-shield-equipment",
    "official": "energy-shield-equipment",
    "name": "能量护盾装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#c0a05a",
    "icon": "energy-shield-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "能量护盾装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "energy-shield-mk2-equipment",
    "official": "energy-shield-mk2-equipment",
    "name": "能量护盾 MK2 装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "energy-shield-mk2-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "能量护盾 MK2 装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "personal-laser-defense-equipment",
    "official": "personal-laser-defense-equipment",
    "name": "个人激光防御装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#6f9fc0",
    "icon": "personal-laser-defense-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "个人激光防御装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "discharge-defense-equipment",
    "official": "discharge-defense-equipment",
    "name": "放电防御装备",
    "cat": "material",
    "stack": 20,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "discharge-defense-equipment",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "放电防御装备：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "discharge-defense-remote",
    "official": "discharge-defense-remote",
    "name": "放电防御遥控器",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#6fa89a",
    "icon": "discharge-defense-remote",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "放电防御遥控器：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "gun-turret",
    "official": "gun-turret",
    "name": "机枪炮塔",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "gun-turret",
    "shape": "turret",
    "mag": 0,
    "damage": 0,
    "desc": "机枪炮塔：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "gun-turret"
  },
  {
    "id": "laser-turret",
    "official": "laser-turret",
    "name": "激光炮塔",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#5c9ee0",
    "icon": "laser-turret",
    "shape": "turret",
    "mag": 0,
    "damage": 0,
    "desc": "激光炮塔：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "laser-turret"
  },
  {
    "id": "flamethrower-turret",
    "official": "flamethrower-turret",
    "name": "喷火炮塔",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#c06a3a",
    "icon": "flamethrower-turret",
    "shape": "turret",
    "mag": 0,
    "damage": 0,
    "desc": "喷火炮塔：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "flamethrower-turret"
  },
  {
    "id": "artillery-turret",
    "official": "artillery-turret",
    "name": "火炮炮塔",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#8a94a0",
    "icon": "artillery-turret",
    "shape": "turret",
    "mag": 0,
    "damage": 0,
    "desc": "火炮炮塔：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "artillery-turret"
  },
  {
    "id": "artillery-targeting-remote",
    "official": "artillery-targeting-remote",
    "name": "火炮瞄准遥控器",
    "cat": "material",
    "stack": 1,
    "fuel": 0,
    "fluid": false,
    "color": "#b08a5e",
    "icon": "artillery-targeting-remote",
    "shape": "part",
    "mag": 0,
    "damage": 0,
    "desc": "火炮瞄准遥控器：官方 2.0.77 基础版物品。",
    "officialType": "capsule",
    "usable": true
  },
  {
    "id": "arithmetic-combinator",
    "official": "arithmetic-combinator",
    "name": "算术运算器",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#b28c3e",
    "icon": "arithmetic-combinator",
    "shape": "combinator",
    "mag": 0,
    "damage": 0,
    "desc": "算术运算器：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "arithmetic-combinator"
  },
  {
    "id": "decider-combinator",
    "official": "decider-combinator",
    "name": "判断运算器",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#a27e37",
    "icon": "decider-combinator",
    "shape": "combinator",
    "mag": 0,
    "damage": 0,
    "desc": "判断运算器：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "decider-combinator"
  },
  {
    "id": "constant-combinator",
    "official": "constant-combinator",
    "name": "常量信号器",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#c9a94a",
    "icon": "constant-combinator",
    "shape": "combinator",
    "mag": 0,
    "damage": 0,
    "desc": "常量信号器：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "constant-combinator"
  },
  {
    "id": "selector-combinator",
    "official": "selector-combinator",
    "name": "选择运算器",
    "cat": "building",
    "stack": 50,
    "fuel": 0,
    "fluid": false,
    "color": "#967a38",
    "icon": "selector-combinator",
    "shape": "combinator",
    "mag": 0,
    "damage": 0,
    "desc": "选择运算器：官方 2.0.77 基础版物品。",
    "officialType": "item"
  },
  {
    "id": "power-switch",
    "official": "power-switch",
    "name": "电源开关",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#8a9aa6",
    "icon": "power-switch",
    "shape": "combinator",
    "mag": 0,
    "damage": 0,
    "desc": "电源开关：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "power-switch"
  },
  {
    "id": "programmable-speaker",
    "official": "programmable-speaker",
    "name": "可编程扬声器",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#a89060",
    "icon": "programmable-speaker",
    "shape": "combinator",
    "mag": 0,
    "damage": 0,
    "desc": "可编程扬声器：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "programmable-speaker"
  },
  {
    "id": "display-panel",
    "official": "display-panel",
    "name": "显示屏",
    "cat": "building",
    "stack": 10,
    "fuel": 0,
    "fluid": false,
    "color": "#7890a8",
    "icon": "display-panel",
    "shape": "combinator",
    "mag": 0,
    "damage": 0,
    "desc": "显示屏：官方 2.0.77 基础版物品。",
    "officialType": "item",
    "place": "display-panel"
  }
];
export const F2_RECIPES = [
  {
    "id": "speed-module",
    "official": "speed-module",
    "name": "速度模块 1",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "speed-module",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "speed-module-2",
    "official": "speed-module-2",
    "name": "速度模块 2",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 30,
    "ingredients": [
      {
        "item": "speed-module",
        "count": 4
      },
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "processing-unit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "speed-module-2",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "speed-module-3",
    "official": "speed-module-3",
    "name": "速度模块 3",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 60,
    "ingredients": [
      {
        "item": "speed-module-2",
        "count": 4
      },
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "processing-unit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "speed-module-3",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "productivity-module",
    "official": "productivity-module",
    "name": "产能模块 1",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "productivity-module",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "productivity-module-2",
    "official": "productivity-module-2",
    "name": "产能模块 2",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 30,
    "ingredients": [
      {
        "item": "productivity-module",
        "count": 4
      },
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "processing-unit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "productivity-module-2",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "productivity-module-3",
    "official": "productivity-module-3",
    "name": "产能模块 3",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 60,
    "ingredients": [
      {
        "item": "productivity-module-2",
        "count": 4
      },
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "processing-unit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "productivity-module-3",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "efficiency-module",
    "official": "efficiency-module",
    "name": "节能模块 1",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "efficiency-module",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "efficiency-module-2",
    "official": "efficiency-module-2",
    "name": "节能模块 2",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 30,
    "ingredients": [
      {
        "item": "efficiency-module",
        "count": 4
      },
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "processing-unit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "efficiency-module-2",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "efficiency-module-3",
    "official": "efficiency-module-3",
    "name": "节能模块 3",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 60,
    "ingredients": [
      {
        "item": "efficiency-module-2",
        "count": 4
      },
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "processing-unit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "efficiency-module-3",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "stack-inserter",
    "official": "bulk-inserter",
    "name": "集装机械臂",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 15
      },
      {
        "item": "electronic-circuit",
        "count": 15
      },
      {
        "item": "advanced-circuit",
        "count": 1
      },
      {
        "item": "fast-inserter",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "stack-inserter",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "basic-oil-processing",
    "official": "basic-oil-processing",
    "name": "基础原油加工",
    "cat": "oil",
    "officialCategory": "oil-processing",
    "machineCats": [
      "oil"
    ],
    "hand": false,
    "time": 5,
    "ingredients": [
      {
        "item": "crude-oil",
        "count": 100,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "petroleum",
        "count": 45,
        "fluid": true
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "advanced-oil-processing",
    "official": "advanced-oil-processing",
    "name": "高级原油加工",
    "cat": "oil",
    "officialCategory": "oil-processing",
    "machineCats": [
      "oil"
    ],
    "hand": false,
    "time": 5,
    "ingredients": [
      {
        "item": "water",
        "count": 50,
        "fluid": true
      },
      {
        "item": "crude-oil",
        "count": 100,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "heavy-oil",
        "count": 25,
        "fluid": true
      },
      {
        "item": "light-oil",
        "count": 45,
        "fluid": true
      },
      {
        "item": "petroleum",
        "count": 55,
        "fluid": true
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "coal-liquefaction",
    "official": "coal-liquefaction",
    "name": "煤液化",
    "cat": "oil",
    "officialCategory": "oil-processing",
    "machineCats": [
      "oil"
    ],
    "hand": false,
    "time": 5,
    "ingredients": [
      {
        "item": "coal",
        "count": 10
      },
      {
        "item": "heavy-oil",
        "count": 25,
        "fluid": true,
        "catalyst": 25
      },
      {
        "item": "steam",
        "count": 50,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "heavy-oil",
        "count": 90,
        "fluid": true,
        "catalyst": 25
      },
      {
        "item": "light-oil",
        "count": 20,
        "fluid": true
      },
      {
        "item": "petroleum",
        "count": 10,
        "fluid": true
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "heavy-oil-cracking",
    "official": "heavy-oil-cracking",
    "name": "重油裂化",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 2,
    "ingredients": [
      {
        "item": "water",
        "count": 30,
        "fluid": true
      },
      {
        "item": "heavy-oil",
        "count": 40,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "light-oil",
        "count": 30,
        "fluid": true
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "light-oil-cracking",
    "official": "light-oil-cracking",
    "name": "轻油裂化",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 2,
    "ingredients": [
      {
        "item": "water",
        "count": 30,
        "fluid": true
      },
      {
        "item": "light-oil",
        "count": 30,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "petroleum",
        "count": 20,
        "fluid": true
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "sulfuric-acid",
    "official": "sulfuric-acid",
    "name": "硫酸",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 1,
    "ingredients": [
      {
        "item": "sulfur",
        "count": 5
      },
      {
        "item": "iron-plate",
        "count": 1
      },
      {
        "item": "water",
        "count": 100,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "sulfuric-acid",
        "count": 50,
        "fluid": true
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "plastic-bar",
    "official": "plastic-bar",
    "name": "塑料棒",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 1,
    "ingredients": [
      {
        "item": "petroleum",
        "count": 20,
        "fluid": true
      },
      {
        "item": "coal",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "plastic-bar",
        "count": 2
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "solid-fuel-from-light-oil",
    "official": "solid-fuel-from-light-oil",
    "name": "轻油制固体燃料",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 1,
    "ingredients": [
      {
        "item": "light-oil",
        "count": 10,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "solid-fuel",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "solid-fuel-from-petroleum-gas",
    "official": "solid-fuel-from-petroleum-gas",
    "name": "石油气制固体燃料",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 1,
    "ingredients": [
      {
        "item": "petroleum",
        "count": 20,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "solid-fuel",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "solid-fuel-from-heavy-oil",
    "official": "solid-fuel-from-heavy-oil",
    "name": "重油制固体燃料",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 1,
    "ingredients": [
      {
        "item": "heavy-oil",
        "count": 20,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "solid-fuel",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "sulfur",
    "official": "sulfur",
    "name": "硫磺",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 1,
    "ingredients": [
      {
        "item": "water",
        "count": 30,
        "fluid": true
      },
      {
        "item": "petroleum",
        "count": 30,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "sulfur",
        "count": 2
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "lubricant",
    "official": "lubricant",
    "name": "润滑油",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 1,
    "ingredients": [
      {
        "item": "heavy-oil",
        "count": 10,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "lubricant",
        "count": 10,
        "fluid": true
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "barrel",
    "official": "barrel",
    "name": "桶",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 1,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "barrel",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "night-vision-equipment",
    "official": "night-vision-equipment",
    "name": "夜视装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "steel-plate",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "night-vision-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "belt-immunity-equipment",
    "official": "belt-immunity-equipment",
    "name": "防传送带装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "steel-plate",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "belt-immunity-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "energy-shield-equipment",
    "official": "energy-shield-equipment",
    "name": "能量护盾装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "steel-plate",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "energy-shield-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "energy-shield-mk2-equipment",
    "official": "energy-shield-mk2-equipment",
    "name": "能量护盾 MK2 装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "energy-shield-equipment",
        "count": 10
      },
      {
        "item": "processing-unit",
        "count": 5
      },
      {
        "item": "low-density-structure",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "energy-shield-mk2-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "battery-equipment",
    "official": "battery-equipment",
    "name": "电池装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "battery",
        "count": 5
      },
      {
        "item": "steel-plate",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "battery-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "battery-mk2-equipment",
    "official": "battery-mk2-equipment",
    "name": "电池 MK2 装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "battery-equipment",
        "count": 10
      },
      {
        "item": "processing-unit",
        "count": 15
      },
      {
        "item": "low-density-structure",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "battery-mk2-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "solar-panel-equipment",
    "official": "solar-panel-equipment",
    "name": "太阳能板装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "solar-panel",
        "count": 1
      },
      {
        "item": "advanced-circuit",
        "count": 2
      },
      {
        "item": "steel-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "solar-panel-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "fission-reactor-equipment",
    "official": "fission-reactor-equipment",
    "name": "裂变反应堆装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "processing-unit",
        "count": 200
      },
      {
        "item": "low-density-structure",
        "count": 50
      },
      {
        "item": "uranium-fuel-cell",
        "count": 4
      }
    ],
    "results": [
      {
        "item": "fission-reactor-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "personal-laser-defense-equipment",
    "official": "personal-laser-defense-equipment",
    "name": "个人激光防御装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "processing-unit",
        "count": 20
      },
      {
        "item": "low-density-structure",
        "count": 5
      },
      {
        "item": "laser-turret",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "personal-laser-defense-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "discharge-defense-equipment",
    "official": "discharge-defense-equipment",
    "name": "放电防御装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "processing-unit",
        "count": 5
      },
      {
        "item": "steel-plate",
        "count": 20
      },
      {
        "item": "laser-turret",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "discharge-defense-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "exoskeleton-equipment",
    "official": "exoskeleton-equipment",
    "name": "外骨骼装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "processing-unit",
        "count": 10
      },
      {
        "item": "electric-engine-unit",
        "count": 30
      },
      {
        "item": "steel-plate",
        "count": 20
      }
    ],
    "results": [
      {
        "item": "exoskeleton-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "personal-roboport-equipment",
    "official": "personal-roboport-equipment",
    "name": "个人机器人指令中心装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 10
      },
      {
        "item": "iron-gear-wheel",
        "count": 40
      },
      {
        "item": "steel-plate",
        "count": 20
      },
      {
        "item": "battery",
        "count": 45
      }
    ],
    "results": [
      {
        "item": "personal-roboport-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "personal-roboport-mk2-equipment",
    "official": "personal-roboport-mk2-equipment",
    "name": "个人机器人指令中心 MK2 装备",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 20,
    "ingredients": [
      {
        "item": "personal-roboport-equipment",
        "count": 5
      },
      {
        "item": "processing-unit",
        "count": 100
      },
      {
        "item": "low-density-structure",
        "count": 20
      }
    ],
    "results": [
      {
        "item": "personal-roboport-mk2-equipment",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "laser-turret",
    "official": "laser-turret",
    "name": "激光炮塔",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 20,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 20
      },
      {
        "item": "electronic-circuit",
        "count": 20
      },
      {
        "item": "battery",
        "count": 12
      }
    ],
    "results": [
      {
        "item": "laser-turret",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "flamethrower-turret",
    "official": "flamethrower-turret",
    "name": "喷火炮塔",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 20,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 30
      },
      {
        "item": "iron-gear-wheel",
        "count": 15
      },
      {
        "item": "pipe",
        "count": 10
      },
      {
        "item": "engine-unit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "flamethrower-turret",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "artillery-turret",
    "official": "artillery-turret",
    "name": "火炮炮塔",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 40,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 60
      },
      {
        "item": "concrete",
        "count": 60
      },
      {
        "item": "iron-gear-wheel",
        "count": 40
      },
      {
        "item": "advanced-circuit",
        "count": 20
      }
    ],
    "results": [
      {
        "item": "artillery-turret",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "gun-turret",
    "official": "gun-turret",
    "name": "机枪炮塔",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "copper-plate",
        "count": 10
      },
      {
        "item": "iron-plate",
        "count": 20
      }
    ],
    "results": [
      {
        "item": "gun-turret",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "wooden-chest",
    "official": "wooden-chest",
    "name": "木箱",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "wood",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "wooden-chest",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": true
  },
  {
    "id": "display-panel",
    "official": "display-panel",
    "name": "显示屏",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 1
      },
      {
        "item": "electronic-circuit",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "display-panel",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "iron-stick",
    "official": "iron-stick",
    "name": "铁棒",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "iron-stick",
        "count": 2
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "stone-furnace",
    "official": "stone-furnace",
    "name": "石炉",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "stone",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "stone-furnace",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": true
  },
  {
    "id": "boiler",
    "official": "boiler",
    "name": "锅炉",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "stone-furnace",
        "count": 1
      },
      {
        "item": "pipe",
        "count": 4
      }
    ],
    "results": [
      {
        "item": "boiler",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "steam-engine",
    "official": "steam-engine",
    "name": "蒸汽机",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 8
      },
      {
        "item": "pipe",
        "count": 5
      },
      {
        "item": "iron-plate",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "steam-engine",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "iron-gear-wheel",
    "official": "iron-gear-wheel",
    "name": "铁齿轮",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "iron-gear-wheel",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": true
  },
  {
    "id": "electronic-circuit",
    "official": "electronic-circuit",
    "name": "电路板",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 1
      },
      {
        "item": "copper-cable",
        "count": 3
      }
    ],
    "results": [
      {
        "item": "electronic-circuit",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "transport-belt",
    "official": "transport-belt",
    "name": "传送带",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 1
      },
      {
        "item": "iron-gear-wheel",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "transport-belt",
        "count": 2
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": true
  },
  {
    "id": "electric-mining-drill",
    "official": "electric-mining-drill",
    "name": "电动采矿机",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "iron-plate",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "electric-mining-drill",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "burner-mining-drill",
    "official": "burner-mining-drill",
    "name": "热能采矿机",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 3
      },
      {
        "item": "stone-furnace",
        "count": 1
      },
      {
        "item": "iron-plate",
        "count": 3
      }
    ],
    "results": [
      {
        "item": "burner-mining-drill",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": true
  },
  {
    "id": "inserter",
    "official": "inserter",
    "name": "机械臂",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 1
      },
      {
        "item": "iron-gear-wheel",
        "count": 1
      },
      {
        "item": "iron-plate",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "inserter",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "fast-inserter",
    "official": "fast-inserter",
    "name": "快速机械臂",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 2
      },
      {
        "item": "iron-plate",
        "count": 2
      },
      {
        "item": "inserter",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "fast-inserter",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "long-handed-inserter",
    "official": "long-handed-inserter",
    "name": "长臂机械臂",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 1
      },
      {
        "item": "iron-plate",
        "count": 1
      },
      {
        "item": "inserter",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "long-handed-inserter",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "burner-inserter",
    "official": "burner-inserter",
    "name": "热能机械臂",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 1
      },
      {
        "item": "iron-gear-wheel",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "burner-inserter",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": true
  },
  {
    "id": "pipe",
    "official": "pipe",
    "name": "管道",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "pipe",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "offshore-pump",
    "official": "offshore-pump",
    "name": "抽水机",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "pipe",
        "count": 3
      },
      {
        "item": "iron-gear-wheel",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "offshore-pump",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "copper-cable",
    "official": "copper-cable",
    "name": "铜线",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "copper-plate",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "copper-cable",
        "count": 2
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "wooden-pole",
    "official": "small-electric-pole",
    "name": "小型电线杆",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "wood",
        "count": 1
      },
      {
        "item": "copper-cable",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "wooden-pole",
        "count": 2
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "submachine-gun",
    "official": "submachine-gun",
    "name": "冲锋枪",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "copper-plate",
        "count": 5
      },
      {
        "item": "iron-plate",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "submachine-gun",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "firearm-magazine",
    "official": "firearm-magazine",
    "name": "普通弹匣",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 1,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 4
      }
    ],
    "results": [
      {
        "item": "firearm-magazine",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": true
  },
  {
    "id": "light-armor",
    "official": "light-armor",
    "name": "轻型护甲",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 3,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 40
      }
    ],
    "results": [
      {
        "item": "light-armor",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": true
  },
  {
    "id": "radar",
    "official": "radar",
    "name": "雷达",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 5
      },
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "iron-plate",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "radar",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "lamp",
    "official": "small-lamp",
    "name": "照明灯",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 1
      },
      {
        "item": "copper-cable",
        "count": 3
      },
      {
        "item": "iron-plate",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "lamp",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "pipe-to-ground",
    "official": "pipe-to-ground",
    "name": "地下管道",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "pipe",
        "count": 10
      },
      {
        "item": "iron-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "pipe-to-ground",
        "count": 2
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "assembling-machine-1",
    "official": "assembling-machine-1",
    "name": "组装机 1 型",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "iron-plate",
        "count": 9
      }
    ],
    "results": [
      {
        "item": "assembling-machine-1",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "repair-pack",
    "official": "repair-pack",
    "name": "修理包",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 2
      },
      {
        "item": "iron-gear-wheel",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "repair-pack",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "science-red",
    "official": "automation-science-pack",
    "name": "自动化科技包",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 5,
    "ingredients": [
      {
        "item": "copper-plate",
        "count": 1
      },
      {
        "item": "iron-gear-wheel",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "science-red",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "science-green",
    "official": "logistic-science-pack",
    "name": "物流科技包",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 6,
    "ingredients": [
      {
        "item": "inserter",
        "count": 1
      },
      {
        "item": "transport-belt",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "science-green",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "lab",
    "official": "lab",
    "name": "研究中心",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 10
      },
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "transport-belt",
        "count": 4
      }
    ],
    "results": [
      {
        "item": "lab",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "wall",
    "official": "stone-wall",
    "name": "石墙",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "stone-brick",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "wall",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "assembling-machine-2",
    "official": "assembling-machine-2",
    "name": "组装机 2 型",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 2
      },
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "assembling-machine-1",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "assembling-machine-2",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "splitter",
    "official": "splitter",
    "name": "分流器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 1,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 5
      },
      {
        "item": "iron-plate",
        "count": 5
      },
      {
        "item": "transport-belt",
        "count": 4
      }
    ],
    "results": [
      {
        "item": "splitter",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "underground-belt",
    "official": "underground-belt",
    "name": "地下传送带",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 1,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 10
      },
      {
        "item": "transport-belt",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "underground-belt",
        "count": 2
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "car",
    "official": "car",
    "name": "汽车",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "engine-unit",
        "count": 8
      },
      {
        "item": "iron-plate",
        "count": 20
      },
      {
        "item": "steel-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "car",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "engine-unit",
    "official": "engine-unit",
    "name": "发动机",
    "cat": "crafting",
    "officialCategory": "advanced-crafting",
    "machineCats": [
      "crafting"
    ],
    "hand": false,
    "time": 10,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 1
      },
      {
        "item": "iron-gear-wheel",
        "count": 1
      },
      {
        "item": "pipe",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "engine-unit",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "iron-chest",
    "official": "iron-chest",
    "name": "铁箱",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 8
      }
    ],
    "results": [
      {
        "item": "iron-chest",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": true
  },
  {
    "id": "big-pole",
    "official": "big-electric-pole",
    "name": "大型输电塔",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-stick",
        "count": 8
      },
      {
        "item": "steel-plate",
        "count": 5
      },
      {
        "item": "copper-cable",
        "count": 4
      }
    ],
    "results": [
      {
        "item": "big-pole",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "iron-pole",
    "official": "medium-electric-pole",
    "name": "中型电线杆",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-stick",
        "count": 4
      },
      {
        "item": "steel-plate",
        "count": 2
      },
      {
        "item": "copper-cable",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "iron-pole",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "shotgun",
    "official": "shotgun",
    "name": "霰弹枪",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 15
      },
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "copper-plate",
        "count": 10
      },
      {
        "item": "wood",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "shotgun",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "shotgun-shell",
    "official": "shotgun-shell",
    "name": "霰弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 3,
    "ingredients": [
      {
        "item": "copper-plate",
        "count": 2
      },
      {
        "item": "iron-plate",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "shotgun-shell",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "piercing-rounds-magazine",
    "official": "piercing-rounds-magazine",
    "name": "穿甲弹匣",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 6,
    "ingredients": [
      {
        "item": "firearm-magazine",
        "count": 2
      },
      {
        "item": "steel-plate",
        "count": 1
      },
      {
        "item": "copper-plate",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "piercing-rounds-magazine",
        "count": 2
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "grenade",
    "official": "grenade",
    "name": "手雷",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 5
      },
      {
        "item": "coal",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "grenade",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "steel-furnace",
    "official": "steel-furnace",
    "name": "钢炉",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 3,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 6
      },
      {
        "item": "stone-brick",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "steel-furnace",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "gate",
    "official": "gate",
    "name": "大门",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "wall",
        "count": 1
      },
      {
        "item": "steel-plate",
        "count": 2
      },
      {
        "item": "electronic-circuit",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "gate",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "heavy-armor",
    "official": "heavy-armor",
    "name": "重型护甲",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "copper-plate",
        "count": 100
      },
      {
        "item": "steel-plate",
        "count": 50
      }
    ],
    "results": [
      {
        "item": "heavy-armor",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "steel-chest",
    "official": "steel-chest",
    "name": "钢箱",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 8
      }
    ],
    "results": [
      {
        "item": "steel-chest",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "fast-underground-belt",
    "official": "fast-underground-belt",
    "name": "高速地下传送带",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 40
      },
      {
        "item": "underground-belt",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "fast-underground-belt",
        "count": 2
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "fast-splitter",
    "official": "fast-splitter",
    "name": "高速分流器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "splitter",
        "count": 1
      },
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "electronic-circuit",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "fast-splitter",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "concrete",
    "official": "concrete",
    "name": "混凝土",
    "cat": "crafting",
    "officialCategory": "crafting-with-fluid",
    "machineCats": [
      "crafting-with-fluid"
    ],
    "hand": false,
    "time": 10,
    "ingredients": [
      {
        "item": "stone-brick",
        "count": 5
      },
      {
        "item": "iron-ore",
        "count": 1
      },
      {
        "item": "water",
        "count": 100,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "concrete",
        "count": 10
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "hazard-concrete",
    "official": "hazard-concrete",
    "name": "危险混凝土",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.25,
    "ingredients": [
      {
        "item": "concrete",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "hazard-concrete",
        "count": 10
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "refined-concrete",
    "official": "refined-concrete",
    "name": "精制混凝土",
    "cat": "crafting",
    "officialCategory": "crafting-with-fluid",
    "machineCats": [
      "crafting-with-fluid"
    ],
    "hand": false,
    "time": 15,
    "ingredients": [
      {
        "item": "concrete",
        "count": 20
      },
      {
        "item": "iron-stick",
        "count": 8
      },
      {
        "item": "steel-plate",
        "count": 1
      },
      {
        "item": "water",
        "count": 100,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "refined-concrete",
        "count": 10
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "refined-hazard-concrete",
    "official": "refined-hazard-concrete",
    "name": "精制危险混凝土",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.25,
    "ingredients": [
      {
        "item": "refined-concrete",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "refined-hazard-concrete",
        "count": 10
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "landfill",
    "official": "landfill",
    "name": "填海料",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "stone",
        "count": 50
      }
    ],
    "results": [
      {
        "item": "landfill",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "fast-transport-belt",
    "official": "fast-transport-belt",
    "name": "高速传送带",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "transport-belt",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "fast-transport-belt",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "solar-panel",
    "official": "solar-panel",
    "name": "太阳能板",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 15
      },
      {
        "item": "copper-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "solar-panel",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "rail",
    "official": "rail",
    "name": "铁轨",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "stone",
        "count": 1
      },
      {
        "item": "iron-stick",
        "count": 1
      },
      {
        "item": "steel-plate",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "rail",
        "count": 2
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "locomotive",
    "official": "locomotive",
    "name": "机车",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 4,
    "ingredients": [
      {
        "item": "engine-unit",
        "count": 20
      },
      {
        "item": "electronic-circuit",
        "count": 10
      },
      {
        "item": "steel-plate",
        "count": 30
      }
    ],
    "results": [
      {
        "item": "locomotive",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "cargo-wagon",
    "official": "cargo-wagon",
    "name": "货运车厢",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 1,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "iron-plate",
        "count": 20
      },
      {
        "item": "steel-plate",
        "count": 20
      }
    ],
    "results": [
      {
        "item": "cargo-wagon",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "rail-signal",
    "official": "rail-signal",
    "name": "铁路信号灯",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 1
      },
      {
        "item": "iron-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "rail-signal",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "rail-chain-signal",
    "official": "rail-chain-signal",
    "name": "铁路连锁信号灯",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 1
      },
      {
        "item": "iron-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "rail-chain-signal",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "train-stop",
    "official": "train-stop",
    "name": "火车站",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 5
      },
      {
        "item": "iron-plate",
        "count": 6
      },
      {
        "item": "iron-stick",
        "count": 6
      },
      {
        "item": "steel-plate",
        "count": 3
      }
    ],
    "results": [
      {
        "item": "train-stop",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "copper-plate",
    "official": "copper-plate",
    "name": "铜板",
    "cat": "smelting",
    "officialCategory": "smelting",
    "machineCats": [
      "smelting"
    ],
    "hand": false,
    "time": 3.2,
    "ingredients": [
      {
        "item": "copper-ore",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "copper-plate",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": true
  },
  {
    "id": "iron-plate",
    "official": "iron-plate",
    "name": "铁板",
    "cat": "smelting",
    "officialCategory": "smelting",
    "machineCats": [
      "smelting"
    ],
    "hand": false,
    "time": 3.2,
    "ingredients": [
      {
        "item": "iron-ore",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "iron-plate",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": true
  },
  {
    "id": "stone-brick",
    "official": "stone-brick",
    "name": "石砖",
    "cat": "smelting",
    "officialCategory": "smelting",
    "machineCats": [
      "smelting"
    ],
    "hand": false,
    "time": 3.2,
    "ingredients": [
      {
        "item": "stone",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "stone-brick",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": true
  },
  {
    "id": "steel-plate",
    "official": "steel-plate",
    "name": "钢板",
    "cat": "smelting",
    "officialCategory": "smelting",
    "machineCats": [
      "smelting"
    ],
    "hand": false,
    "time": 16,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "steel-plate",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "arithmetic-combinator",
    "official": "arithmetic-combinator",
    "name": "算术运算器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "copper-cable",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "arithmetic-combinator",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "decider-combinator",
    "official": "decider-combinator",
    "name": "判断运算器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "copper-cable",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "decider-combinator",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "constant-combinator",
    "official": "constant-combinator",
    "name": "常量信号器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "copper-cable",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "constant-combinator",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "selector-combinator",
    "official": "selector-combinator",
    "name": "选择运算器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 2
      },
      {
        "item": "decider-combinator",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "selector-combinator",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "power-switch",
    "official": "power-switch",
    "name": "电源开关",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 5
      },
      {
        "item": "copper-cable",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "power-switch",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "programmable-speaker",
    "official": "programmable-speaker",
    "name": "可编程扬声器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 3
      },
      {
        "item": "iron-stick",
        "count": 4
      },
      {
        "item": "copper-cable",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 4
      }
    ],
    "results": [
      {
        "item": "programmable-speaker",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "poison-capsule",
    "official": "poison-capsule",
    "name": "毒气胶囊",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 3
      },
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "coal",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "poison-capsule",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "slowdown-capsule",
    "official": "slowdown-capsule",
    "name": "减速胶囊",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 2
      },
      {
        "item": "electronic-circuit",
        "count": 2
      },
      {
        "item": "coal",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "slowdown-capsule",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "cluster-grenade",
    "official": "cluster-grenade",
    "name": "集束手雷",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "grenade",
        "count": 7
      },
      {
        "item": "explosives",
        "count": 5
      },
      {
        "item": "steel-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "cluster-grenade",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "defender-capsule",
    "official": "defender-capsule",
    "name": "防御无人机胶囊",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "piercing-rounds-magazine",
        "count": 3
      },
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "iron-gear-wheel",
        "count": 3
      }
    ],
    "results": [
      {
        "item": "defender-capsule",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "distractor-capsule",
    "official": "distractor-capsule",
    "name": "干扰无人机胶囊",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "defender-capsule",
        "count": 4
      },
      {
        "item": "advanced-circuit",
        "count": 3
      }
    ],
    "results": [
      {
        "item": "distractor-capsule",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "destroyer-capsule",
    "official": "destroyer-capsule",
    "name": "毁灭无人机胶囊",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "distractor-capsule",
        "count": 4
      },
      {
        "item": "speed-module",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "destroyer-capsule",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "cliff-explosives",
    "official": "cliff-explosives",
    "name": "悬崖炸药",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "explosives",
        "count": 10
      },
      {
        "item": "grenade",
        "count": 1
      },
      {
        "item": "barrel",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "cliff-explosives",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "uranium-rounds-magazine",
    "official": "uranium-rounds-magazine",
    "name": "铀弹匣",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "piercing-rounds-magazine",
        "count": 1
      },
      {
        "item": "uranium-238",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "uranium-rounds-magazine",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "rocket",
    "official": "rocket",
    "name": "火箭弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 4,
    "ingredients": [
      {
        "item": "explosives",
        "count": 1
      },
      {
        "item": "iron-plate",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "rocket",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "explosive-rocket",
    "official": "explosive-rocket",
    "name": "爆炸火箭弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "rocket",
        "count": 1
      },
      {
        "item": "explosives",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "explosive-rocket",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "atomic-bomb",
    "official": "atomic-bomb",
    "name": "原子弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 50,
    "ingredients": [
      {
        "item": "processing-unit",
        "count": 10
      },
      {
        "item": "explosives",
        "count": 10
      },
      {
        "item": "uranium-235",
        "count": 30
      }
    ],
    "results": [
      {
        "item": "atomic-bomb",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "piercing-shotgun-shell",
    "official": "piercing-shotgun-shell",
    "name": "穿甲霰弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "shotgun-shell",
        "count": 2
      },
      {
        "item": "copper-plate",
        "count": 5
      },
      {
        "item": "steel-plate",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "piercing-shotgun-shell",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "cannon-shell",
    "official": "cannon-shell",
    "name": "加农炮弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 2
      },
      {
        "item": "plastic-bar",
        "count": 2
      },
      {
        "item": "explosives",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "cannon-shell",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "explosive-cannon-shell",
    "official": "explosive-cannon-shell",
    "name": "爆炸加农炮弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 2
      },
      {
        "item": "plastic-bar",
        "count": 2
      },
      {
        "item": "explosives",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "explosive-cannon-shell",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "uranium-cannon-shell",
    "official": "uranium-cannon-shell",
    "name": "铀加农炮弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 12,
    "ingredients": [
      {
        "item": "cannon-shell",
        "count": 1
      },
      {
        "item": "uranium-238",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "uranium-cannon-shell",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "explosive-uranium-cannon-shell",
    "official": "explosive-uranium-cannon-shell",
    "name": "爆炸铀加农炮弹",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 12,
    "ingredients": [
      {
        "item": "explosive-cannon-shell",
        "count": 1
      },
      {
        "item": "uranium-238",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "explosive-uranium-cannon-shell",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "artillery-shell",
    "official": "artillery-shell",
    "name": "火炮弹药",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "explosive-cannon-shell",
        "count": 4
      },
      {
        "item": "radar",
        "count": 1
      },
      {
        "item": "explosives",
        "count": 8
      }
    ],
    "results": [
      {
        "item": "artillery-shell",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "flamethrower-ammo",
    "official": "flamethrower-ammo",
    "name": "喷火器燃料",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 6,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 5
      },
      {
        "item": "crude-oil",
        "count": 100,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "flamethrower-ammo",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "express-transport-belt",
    "official": "express-transport-belt",
    "name": "极速传送带",
    "cat": "crafting",
    "officialCategory": "crafting-with-fluid",
    "machineCats": [
      "crafting-with-fluid"
    ],
    "hand": false,
    "time": 0.5,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "fast-transport-belt",
        "count": 1
      },
      {
        "item": "lubricant",
        "count": 20,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "express-transport-belt",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "assembling-machine-3",
    "official": "assembling-machine-3",
    "name": "组装机 3 型",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "speed-module",
        "count": 4
      },
      {
        "item": "assembling-machine-2",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "assembling-machine-3",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "tank",
    "official": "tank",
    "name": "坦克",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 5,
    "ingredients": [
      {
        "item": "engine-unit",
        "count": 32
      },
      {
        "item": "steel-plate",
        "count": 50
      },
      {
        "item": "iron-gear-wheel",
        "count": 15
      },
      {
        "item": "advanced-circuit",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "tank",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "spidertron",
    "official": "spidertron",
    "name": "蜘蛛机甲",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "exoskeleton-equipment",
        "count": 4
      },
      {
        "item": "fission-reactor-equipment",
        "count": 2
      },
      {
        "item": "rocket-launcher",
        "count": 4
      },
      {
        "item": "processing-unit",
        "count": 16
      },
      {
        "item": "low-density-structure",
        "count": 150
      },
      {
        "item": "radar",
        "count": 2
      },
      {
        "item": "efficiency-module-3",
        "count": 2
      },
      {
        "item": "raw-fish",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "spidertron",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "fluid-wagon",
    "official": "fluid-wagon",
    "name": "液罐车厢",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 1.5,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "steel-plate",
        "count": 16
      },
      {
        "item": "pipe",
        "count": 8
      },
      {
        "item": "storage-tank",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "fluid-wagon",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "artillery-wagon",
    "official": "artillery-wagon",
    "name": "火炮车厢",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 4,
    "ingredients": [
      {
        "item": "engine-unit",
        "count": 64
      },
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "steel-plate",
        "count": 40
      },
      {
        "item": "pipe",
        "count": 16
      },
      {
        "item": "advanced-circuit",
        "count": 20
      }
    ],
    "results": [
      {
        "item": "artillery-wagon",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "modular-armor",
    "official": "modular-armor",
    "name": "模块化护甲",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "advanced-circuit",
        "count": 30
      },
      {
        "item": "steel-plate",
        "count": 50
      }
    ],
    "results": [
      {
        "item": "modular-armor",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "power-armor",
    "official": "power-armor",
    "name": "动力装甲",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 20,
    "ingredients": [
      {
        "item": "processing-unit",
        "count": 40
      },
      {
        "item": "electric-engine-unit",
        "count": 20
      },
      {
        "item": "steel-plate",
        "count": 40
      }
    ],
    "results": [
      {
        "item": "power-armor",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "power-armor-mk2",
    "official": "power-armor-mk2",
    "name": "动力装甲 MK2",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 25,
    "ingredients": [
      {
        "item": "efficiency-module-2",
        "count": 25
      },
      {
        "item": "speed-module-2",
        "count": 25
      },
      {
        "item": "processing-unit",
        "count": 60
      },
      {
        "item": "electric-engine-unit",
        "count": 40
      },
      {
        "item": "low-density-structure",
        "count": 30
      }
    ],
    "results": [
      {
        "item": "power-armor-mk2",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "flamethrower",
    "official": "flamethrower",
    "name": "喷火器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 5
      },
      {
        "item": "iron-gear-wheel",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "flamethrower",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "land-mine",
    "official": "land-mine",
    "name": "地雷",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 5,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 1
      },
      {
        "item": "explosives",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "land-mine",
        "count": 4
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "rocket-launcher",
    "official": "rocket-launcher",
    "name": "火箭筒",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 5
      },
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "rocket-launcher",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "combat-shotgun",
    "official": "combat-shotgun",
    "name": "战斗霰弹枪",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 15
      },
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "copper-plate",
        "count": 10
      },
      {
        "item": "wood",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "combat-shotgun",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "science-blue",
    "official": "chemical-science-pack",
    "name": "化工科技包",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 24,
    "ingredients": [
      {
        "item": "engine-unit",
        "count": 2
      },
      {
        "item": "advanced-circuit",
        "count": 3
      },
      {
        "item": "sulfur",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "science-blue",
        "count": 2
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "science-military",
    "official": "military-science-pack",
    "name": "军事科技包",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "piercing-rounds-magazine",
        "count": 1
      },
      {
        "item": "grenade",
        "count": 1
      },
      {
        "item": "wall",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "science-military",
        "count": 2
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "science-production",
    "official": "production-science-pack",
    "name": "生产科技包",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 21,
    "ingredients": [
      {
        "item": "electric-furnace",
        "count": 1
      },
      {
        "item": "productivity-module",
        "count": 1
      },
      {
        "item": "rail",
        "count": 30
      }
    ],
    "results": [
      {
        "item": "science-production",
        "count": 3
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "science-utility",
    "official": "utility-science-pack",
    "name": "效用科技包",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 21,
    "ingredients": [
      {
        "item": "low-density-structure",
        "count": 3
      },
      {
        "item": "processing-unit",
        "count": 2
      },
      {
        "item": "flying-robot-frame",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "science-utility",
        "count": 3
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "express-underground-belt",
    "official": "express-underground-belt",
    "name": "极速地下传送带",
    "cat": "crafting",
    "officialCategory": "crafting-with-fluid",
    "machineCats": [
      "crafting-with-fluid"
    ],
    "hand": false,
    "time": 2,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 80
      },
      {
        "item": "fast-underground-belt",
        "count": 2
      },
      {
        "item": "lubricant",
        "count": 40,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "express-underground-belt",
        "count": 2
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "express-splitter",
    "official": "express-splitter",
    "name": "极速分流器",
    "cat": "crafting",
    "officialCategory": "crafting-with-fluid",
    "machineCats": [
      "crafting-with-fluid"
    ],
    "hand": false,
    "time": 2,
    "ingredients": [
      {
        "item": "fast-splitter",
        "count": 1
      },
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "advanced-circuit",
        "count": 10
      },
      {
        "item": "lubricant",
        "count": 80,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "express-splitter",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "advanced-circuit",
    "official": "advanced-circuit",
    "name": "高级电路",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 6,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 2
      },
      {
        "item": "plastic-bar",
        "count": 2
      },
      {
        "item": "copper-cable",
        "count": 4
      }
    ],
    "results": [
      {
        "item": "advanced-circuit",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "processing-unit",
    "official": "processing-unit",
    "name": "处理器",
    "cat": "crafting",
    "officialCategory": "crafting-with-fluid",
    "machineCats": [
      "crafting-with-fluid"
    ],
    "hand": false,
    "time": 10,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 20
      },
      {
        "item": "advanced-circuit",
        "count": 2
      },
      {
        "item": "sulfuric-acid",
        "count": 5,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "processing-unit",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "logistic-robot",
    "official": "logistic-robot",
    "name": "物流机器人",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "flying-robot-frame",
        "count": 1
      },
      {
        "item": "advanced-circuit",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "logistic-robot",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "construction-robot",
    "official": "construction-robot",
    "name": "建设机器人",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "flying-robot-frame",
        "count": 1
      },
      {
        "item": "electronic-circuit",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "construction-robot",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "provider-chest",
    "official": "passive-provider-chest",
    "name": "被动供货箱",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "steel-chest",
        "count": 1
      },
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "advanced-circuit",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "provider-chest",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "active-provider-chest",
    "official": "active-provider-chest",
    "name": "主动供货箱",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "steel-chest",
        "count": 1
      },
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "advanced-circuit",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "active-provider-chest",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "storage-chest",
    "official": "storage-chest",
    "name": "物流储存箱",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "steel-chest",
        "count": 1
      },
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "advanced-circuit",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "storage-chest",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "buffer-chest",
    "official": "buffer-chest",
    "name": "物流缓冲箱",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "steel-chest",
        "count": 1
      },
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "advanced-circuit",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "buffer-chest",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "requester-chest",
    "official": "requester-chest",
    "name": "物流需求箱",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "steel-chest",
        "count": 1
      },
      {
        "item": "electronic-circuit",
        "count": 3
      },
      {
        "item": "advanced-circuit",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "requester-chest",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "rocket-silo",
    "official": "rocket-silo",
    "name": "火箭发射井",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 30,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 1000
      },
      {
        "item": "concrete",
        "count": 1000
      },
      {
        "item": "pipe",
        "count": 100
      },
      {
        "item": "processing-unit",
        "count": 200
      },
      {
        "item": "electric-engine-unit",
        "count": 200
      }
    ],
    "results": [
      {
        "item": "rocket-silo",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "cargo-landing-pad",
    "official": "cargo-landing-pad",
    "name": "货运着陆平台",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 30,
    "ingredients": [
      {
        "item": "concrete",
        "count": 200
      },
      {
        "item": "steel-plate",
        "count": 25
      },
      {
        "item": "processing-unit",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "cargo-landing-pad",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "roboport",
    "official": "roboport",
    "name": "机器人指令中心",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 5,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 45
      },
      {
        "item": "iron-gear-wheel",
        "count": 45
      },
      {
        "item": "advanced-circuit",
        "count": 45
      }
    ],
    "results": [
      {
        "item": "roboport",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "substation",
    "official": "substation",
    "name": "变电站",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 0.5,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 10
      },
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "copper-cable",
        "count": 6
      }
    ],
    "results": [
      {
        "item": "substation",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "accumulator",
    "official": "accumulator",
    "name": "蓄电池组",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 2
      },
      {
        "item": "battery",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "accumulator",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "electric-furnace",
    "official": "electric-furnace",
    "name": "电炉",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 5,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 10
      },
      {
        "item": "advanced-circuit",
        "count": 5
      },
      {
        "item": "stone-brick",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "electric-furnace",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "beacon",
    "official": "beacon",
    "name": "信标",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "electronic-circuit",
        "count": 20
      },
      {
        "item": "advanced-circuit",
        "count": 20
      },
      {
        "item": "steel-plate",
        "count": 10
      },
      {
        "item": "copper-cable",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "beacon",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "pumpjack",
    "official": "pumpjack",
    "name": "抽油机",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 5,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 5
      },
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "electronic-circuit",
        "count": 5
      },
      {
        "item": "pipe",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "pumpjack",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "oil-refinery",
    "official": "oil-refinery",
    "name": "炼油厂",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 15
      },
      {
        "item": "iron-gear-wheel",
        "count": 10
      },
      {
        "item": "stone-brick",
        "count": 10
      },
      {
        "item": "electronic-circuit",
        "count": 10
      },
      {
        "item": "pipe",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "oil-refinery",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "electric-engine-unit",
    "official": "electric-engine-unit",
    "name": "电动机组",
    "cat": "crafting",
    "officialCategory": "crafting-with-fluid",
    "machineCats": [
      "crafting-with-fluid"
    ],
    "hand": false,
    "time": 10,
    "ingredients": [
      {
        "item": "engine-unit",
        "count": 1
      },
      {
        "item": "lubricant",
        "count": 15,
        "fluid": true
      },
      {
        "item": "electronic-circuit",
        "count": 2
      }
    ],
    "results": [
      {
        "item": "electric-engine-unit",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "flying-robot-frame",
    "official": "flying-robot-frame",
    "name": "飞行机器人框架",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 20,
    "ingredients": [
      {
        "item": "electric-engine-unit",
        "count": 1
      },
      {
        "item": "battery",
        "count": 2
      },
      {
        "item": "steel-plate",
        "count": 1
      },
      {
        "item": "electronic-circuit",
        "count": 3
      }
    ],
    "results": [
      {
        "item": "flying-robot-frame",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "explosives",
    "official": "explosives",
    "name": "炸药",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 4,
    "ingredients": [
      {
        "item": "sulfur",
        "count": 1
      },
      {
        "item": "coal",
        "count": 1
      },
      {
        "item": "water",
        "count": 10,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "explosives",
        "count": 2
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "battery",
    "official": "battery",
    "name": "蓄电池",
    "cat": "chemistry",
    "officialCategory": "chemistry",
    "machineCats": [
      "chemistry"
    ],
    "hand": false,
    "time": 4,
    "ingredients": [
      {
        "item": "sulfuric-acid",
        "count": 20,
        "fluid": true
      },
      {
        "item": "iron-plate",
        "count": 1
      },
      {
        "item": "copper-plate",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "battery",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "storage-tank",
    "official": "storage-tank",
    "name": "储液罐",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 3,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 20
      },
      {
        "item": "steel-plate",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "storage-tank",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "pump",
    "official": "pump",
    "name": "泵",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 2,
    "ingredients": [
      {
        "item": "engine-unit",
        "count": 1
      },
      {
        "item": "steel-plate",
        "count": 1
      },
      {
        "item": "pipe",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "pump",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "chemical-plant",
    "official": "chemical-plant",
    "name": "化工厂",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 5,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 5
      },
      {
        "item": "iron-gear-wheel",
        "count": 5
      },
      {
        "item": "electronic-circuit",
        "count": 5
      },
      {
        "item": "pipe",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "chemical-plant",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "low-density-structure",
    "official": "low-density-structure",
    "name": "轻质框架",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 15,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 2
      },
      {
        "item": "copper-plate",
        "count": 20
      },
      {
        "item": "plastic-bar",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "low-density-structure",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "rocket-fuel",
    "official": "rocket-fuel",
    "name": "火箭燃料",
    "cat": "crafting",
    "officialCategory": "crafting-with-fluid",
    "machineCats": [
      "crafting-with-fluid"
    ],
    "hand": false,
    "time": 15,
    "ingredients": [
      {
        "item": "solid-fuel",
        "count": 10
      },
      {
        "item": "light-oil",
        "count": 10,
        "fluid": true
      }
    ],
    "results": [
      {
        "item": "rocket-fuel",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "rocket-part",
    "official": "rocket-part",
    "name": "火箭部件",
    "cat": "rocket",
    "officialCategory": "rocket-building",
    "machineCats": [
      "rocket"
    ],
    "hand": false,
    "time": 3,
    "ingredients": [
      {
        "item": "processing-unit",
        "count": 10
      },
      {
        "item": "low-density-structure",
        "count": 10
      },
      {
        "item": "rocket-fuel",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "rocket-part",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "satellite",
    "official": "satellite",
    "name": "卫星",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 5,
    "ingredients": [
      {
        "item": "low-density-structure",
        "count": 100
      },
      {
        "item": "solar-panel",
        "count": 100
      },
      {
        "item": "accumulator",
        "count": 100
      },
      {
        "item": "radar",
        "count": 5
      },
      {
        "item": "processing-unit",
        "count": 100
      },
      {
        "item": "rocket-fuel",
        "count": 50
      }
    ],
    "results": [
      {
        "item": "satellite",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "nuclear-reactor",
    "official": "nuclear-reactor",
    "name": "核反应堆",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 8,
    "ingredients": [
      {
        "item": "concrete",
        "count": 500
      },
      {
        "item": "steel-plate",
        "count": 500
      },
      {
        "item": "advanced-circuit",
        "count": 500
      },
      {
        "item": "copper-plate",
        "count": 500
      }
    ],
    "results": [
      {
        "item": "nuclear-reactor",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "centrifuge",
    "official": "centrifuge",
    "name": "离心机",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 4,
    "ingredients": [
      {
        "item": "concrete",
        "count": 100
      },
      {
        "item": "steel-plate",
        "count": 50
      },
      {
        "item": "advanced-circuit",
        "count": 100
      },
      {
        "item": "iron-gear-wheel",
        "count": 100
      }
    ],
    "results": [
      {
        "item": "centrifuge",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "uranium-processing",
    "official": "uranium-processing",
    "name": "铀加工",
    "cat": "centrifuging",
    "officialCategory": "centrifuging",
    "machineCats": [
      "centrifuging"
    ],
    "hand": false,
    "time": 12,
    "ingredients": [
      {
        "item": "uranium-ore",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "uranium-235",
        "count": 1,
        "chance": 0.007
      },
      {
        "item": "uranium-238",
        "count": 1,
        "chance": 0.993
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "kovarex-enrichment-process",
    "official": "kovarex-enrichment-process",
    "name": "科瓦雷克斯浓缩工艺",
    "cat": "centrifuging",
    "officialCategory": "centrifuging",
    "machineCats": [
      "centrifuging"
    ],
    "hand": false,
    "time": 60,
    "ingredients": [
      {
        "item": "uranium-235",
        "count": 40,
        "catalyst": 40
      },
      {
        "item": "uranium-238",
        "count": 5,
        "catalyst": 2
      }
    ],
    "results": [
      {
        "item": "uranium-235",
        "count": 41,
        "catalyst": 40
      },
      {
        "item": "uranium-238",
        "count": 2,
        "catalyst": 2
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "nuclear-fuel",
    "official": "nuclear-fuel",
    "name": "核燃料",
    "cat": "centrifuging",
    "officialCategory": "centrifuging",
    "machineCats": [
      "centrifuging"
    ],
    "hand": false,
    "time": 90,
    "ingredients": [
      {
        "item": "uranium-235",
        "count": 1
      },
      {
        "item": "rocket-fuel",
        "count": 1
      }
    ],
    "results": [
      {
        "item": "nuclear-fuel",
        "count": 1
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "nuclear-fuel-reprocessing",
    "official": "nuclear-fuel-reprocessing",
    "name": "核燃料再处理",
    "cat": "centrifuging",
    "officialCategory": "centrifuging",
    "machineCats": [
      "centrifuging"
    ],
    "hand": false,
    "time": 60,
    "ingredients": [
      {
        "item": "depleted-uranium-fuel-cell",
        "count": 5
      }
    ],
    "results": [
      {
        "item": "uranium-238",
        "count": 3
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "uranium-fuel-cell",
    "official": "uranium-fuel-cell",
    "name": "铀燃料棒",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 10,
    "ingredients": [
      {
        "item": "iron-plate",
        "count": 10
      },
      {
        "item": "uranium-235",
        "count": 1
      },
      {
        "item": "uranium-238",
        "count": 19
      }
    ],
    "results": [
      {
        "item": "uranium-fuel-cell",
        "count": 10
      }
    ],
    "allowProductivity": true,
    "enabledAtStart": false
  },
  {
    "id": "heat-exchanger",
    "official": "heat-exchanger",
    "name": "换热器",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 3,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 10
      },
      {
        "item": "copper-plate",
        "count": 100
      },
      {
        "item": "pipe",
        "count": 10
      }
    ],
    "results": [
      {
        "item": "heat-exchanger",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "heat-pipe",
    "official": "heat-pipe",
    "name": "热管",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 1,
    "ingredients": [
      {
        "item": "steel-plate",
        "count": 10
      },
      {
        "item": "copper-plate",
        "count": 20
      }
    ],
    "results": [
      {
        "item": "heat-pipe",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  },
  {
    "id": "steam-turbine",
    "official": "steam-turbine",
    "name": "蒸汽涡轮机",
    "cat": "hand",
    "officialCategory": "crafting",
    "machineCats": [
      "hand",
      "crafting"
    ],
    "hand": true,
    "time": 3,
    "ingredients": [
      {
        "item": "iron-gear-wheel",
        "count": 50
      },
      {
        "item": "copper-plate",
        "count": 50
      },
      {
        "item": "pipe",
        "count": 20
      }
    ],
    "results": [
      {
        "item": "steam-turbine",
        "count": 1
      }
    ],
    "allowProductivity": false,
    "enabledAtStart": false
  }
];
export const F2_START_RECIPES = [
  "wooden-chest",
  "stone-furnace",
  "iron-gear-wheel",
  "transport-belt",
  "burner-mining-drill",
  "burner-inserter",
  "firearm-magazine",
  "light-armor",
  "iron-chest",
  "copper-plate",
  "iron-plate",
  "stone-brick"
];
export const F2_TECHS = {
  "steam-power": {
    "id": "steam-power",
    "name": "蒸汽动力",
    "desc": "触发条件：制作 铁板 50 个。",
    "cost": {},
    "unitCost": {},
    "time": 0,
    "cycleTime": 5,
    "prereq": [],
    "unlock": [
      "pipe",
      "pipe-to-ground",
      "offshore-pump",
      "boiler",
      "steam-engine"
    ],
    "effects": [],
    "trigger": {
      "type": "craft-item",
      "item": "iron-plate",
      "count": 50
    }
  },
  "electronics": {
    "id": "electronics",
    "name": "电子学",
    "desc": "触发条件：制作 铜板 10 个。",
    "cost": {},
    "unitCost": {},
    "time": 0,
    "cycleTime": 5,
    "prereq": [],
    "unlock": [
      "copper-cable",
      "electronic-circuit",
      "lab",
      "inserter",
      "wooden-pole"
    ],
    "effects": [],
    "trigger": {
      "type": "craft-item",
      "item": "copper-plate",
      "count": 10
    }
  },
  "automation-science-pack": {
    "id": "automation-science-pack",
    "name": "自动化科技包",
    "desc": "触发条件：制作 研究中心 1 个。",
    "cost": {},
    "unitCost": {},
    "time": 0,
    "cycleTime": 5,
    "prereq": [
      "steam-power",
      "electronics"
    ],
    "unlock": [
      "science-red"
    ],
    "effects": [],
    "trigger": {
      "type": "craft-item",
      "item": "lab",
      "count": 1
    }
  },
  "electric-mining-drill": {
    "id": "electric-mining-drill",
    "name": "电动采矿机",
    "desc": "完成研究后解锁：电动采矿机。",
    "cost": {
      "science-red": 25
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 250,
    "cycleTime": 10,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "electric-mining-drill"
    ],
    "effects": [],
    "trigger": null
  },
  "repair-pack": {
    "id": "repair-pack",
    "name": "修理包",
    "desc": "完成研究后解锁：修理包。",
    "cost": {
      "science-red": 25
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 250,
    "cycleTime": 10,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "repair-pack"
    ],
    "effects": [],
    "trigger": null
  },
  "radar": {
    "id": "radar",
    "name": "雷达",
    "desc": "完成研究后解锁：雷达。",
    "cost": {
      "science-red": 20
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 200,
    "cycleTime": 10,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "radar"
    ],
    "effects": [],
    "trigger": null
  },
  "physical-projectile-damage-1": {
    "id": "physical-projectile-damage-1",
    "name": "物理投射物伤害 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "military"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "bullet",
        "modifier": 0.1
      },
      {
        "type": "turret-attack",
        "turret_id": "gun-turret",
        "modifier": 0.1
      },
      {
        "type": "ammo-damage",
        "ammo_category": "shotgun-shell",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "physical-projectile-damage-2": {
    "id": "physical-projectile-damage-2",
    "name": "物理投射物伤害 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "physical-projectile-damage-1",
      "logistic-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "bullet",
        "modifier": 0.1
      },
      {
        "type": "turret-attack",
        "turret_id": "gun-turret",
        "modifier": 0.1
      },
      {
        "type": "ammo-damage",
        "ammo_category": "shotgun-shell",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "weapon-shooting-speed-1": {
    "id": "weapon-shooting-speed-1",
    "name": "武器射速 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "military"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "bullet",
        "modifier": 0.1
      },
      {
        "type": "gun-speed",
        "ammo_category": "shotgun-shell",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "weapon-shooting-speed-2": {
    "id": "weapon-shooting-speed-2",
    "name": "武器射速 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "weapon-shooting-speed-1",
      "logistic-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "bullet",
        "modifier": 0.2
      },
      {
        "type": "gun-speed",
        "ammo_category": "shotgun-shell",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "stronger-explosives-1": {
    "id": "stronger-explosives-1",
    "name": "炸药威力 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "military-2"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "grenade",
        "modifier": 0.25
      }
    ],
    "trigger": null
  },
  "physical-projectile-damage-3": {
    "id": "physical-projectile-damage-3",
    "name": "物理投射物伤害 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-military": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "physical-projectile-damage-2",
      "military-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "bullet",
        "modifier": 0.2
      },
      {
        "type": "turret-attack",
        "turret_id": "gun-turret",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "shotgun-shell",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "physical-projectile-damage-4": {
    "id": "physical-projectile-damage-4",
    "name": "物理投射物伤害 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 400,
      "science-green": 400,
      "science-military": 400
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 24000,
    "cycleTime": 60,
    "prereq": [
      "physical-projectile-damage-3"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "bullet",
        "modifier": 0.2
      },
      {
        "type": "turret-attack",
        "turret_id": "gun-turret",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "shotgun-shell",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "physical-projectile-damage-5": {
    "id": "physical-projectile-damage-5",
    "name": "物理投射物伤害 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500,
      "science-military": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 30000,
    "cycleTime": 60,
    "prereq": [
      "physical-projectile-damage-4",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "bullet",
        "modifier": 0.2
      },
      {
        "type": "turret-attack",
        "turret_id": "gun-turret",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "shotgun-shell",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "cannon-shell",
        "modifier": 0.9
      }
    ],
    "trigger": null
  },
  "physical-projectile-damage-6": {
    "id": "physical-projectile-damage-6",
    "name": "物理投射物伤害 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 600,
      "science-green": 600,
      "science-blue": 600,
      "science-military": 600,
      "science-utility": 600
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 36000,
    "cycleTime": 60,
    "prereq": [
      "physical-projectile-damage-5",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "bullet",
        "modifier": 0.4
      },
      {
        "type": "turret-attack",
        "turret_id": "gun-turret",
        "modifier": 0.4
      },
      {
        "type": "ammo-damage",
        "ammo_category": "shotgun-shell",
        "modifier": 0.4
      },
      {
        "type": "ammo-damage",
        "ammo_category": "cannon-shell",
        "modifier": 1.3
      }
    ],
    "trigger": null
  },
  "physical-projectile-damage-7": {
    "id": "physical-projectile-damage-7",
    "name": "物理投射物伤害 7",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 60,
    "cycleTime": 60,
    "prereq": [
      "physical-projectile-damage-6",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "bullet",
        "modifier": 0.4
      },
      {
        "type": "turret-attack",
        "turret_id": "gun-turret",
        "modifier": 0.7
      },
      {
        "type": "ammo-damage",
        "ammo_category": "shotgun-shell",
        "modifier": 0.4
      },
      {
        "type": "ammo-damage",
        "ammo_category": "cannon-shell",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "stronger-explosives-2": {
    "id": "stronger-explosives-2",
    "name": "炸药威力 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-military": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "stronger-explosives-1",
      "military-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "grenade",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "landmine",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "stronger-explosives-3": {
    "id": "stronger-explosives-3",
    "name": "炸药威力 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-military": 300,
      "science-blue": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "stronger-explosives-2",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "rocket",
        "modifier": 0.3
      },
      {
        "type": "ammo-damage",
        "ammo_category": "grenade",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "landmine",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "stronger-explosives-4": {
    "id": "stronger-explosives-4",
    "name": "炸药威力 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 400,
      "science-green": 400,
      "science-military": 400,
      "science-blue": 400,
      "science-utility": 400
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1,
      "science-utility": 1
    },
    "time": 24000,
    "cycleTime": 60,
    "prereq": [
      "stronger-explosives-3",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "rocket",
        "modifier": 0.4
      },
      {
        "type": "ammo-damage",
        "ammo_category": "grenade",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "landmine",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "stronger-explosives-5": {
    "id": "stronger-explosives-5",
    "name": "炸药威力 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-military": 500,
      "science-blue": 500,
      "science-utility": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1,
      "science-utility": 1
    },
    "time": 30000,
    "cycleTime": 60,
    "prereq": [
      "stronger-explosives-4"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "rocket",
        "modifier": 0.5
      },
      {
        "type": "ammo-damage",
        "ammo_category": "grenade",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "landmine",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "stronger-explosives-6": {
    "id": "stronger-explosives-6",
    "name": "炸药威力 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 600,
      "science-green": 600,
      "science-blue": 600,
      "science-military": 600,
      "science-utility": 600
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 36000,
    "cycleTime": 60,
    "prereq": [
      "stronger-explosives-5"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "rocket",
        "modifier": 0.6
      },
      {
        "type": "ammo-damage",
        "ammo_category": "grenade",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "landmine",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "stronger-explosives-7": {
    "id": "stronger-explosives-7",
    "name": "炸药威力 7",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 60,
    "cycleTime": 60,
    "prereq": [
      "stronger-explosives-6",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "rocket",
        "modifier": 0.5
      },
      {
        "type": "ammo-damage",
        "ammo_category": "grenade",
        "modifier": 0.2
      },
      {
        "type": "ammo-damage",
        "ammo_category": "landmine",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "refined-flammables-1": {
    "id": "refined-flammables-1",
    "name": "精炼可燃物 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-military": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "flamethrower"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "flamethrower",
        "modifier": 0.2
      },
      {
        "type": "turret-attack",
        "turret_id": "flamethrower-turret",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "refined-flammables-2": {
    "id": "refined-flammables-2",
    "name": "精炼可燃物 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-military": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "refined-flammables-1"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "flamethrower",
        "modifier": 0.2
      },
      {
        "type": "turret-attack",
        "turret_id": "flamethrower-turret",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "refined-flammables-3": {
    "id": "refined-flammables-3",
    "name": "精炼可燃物 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-military": 300,
      "science-blue": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "refined-flammables-2",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "flamethrower",
        "modifier": 0.2
      },
      {
        "type": "turret-attack",
        "turret_id": "flamethrower-turret",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "refined-flammables-4": {
    "id": "refined-flammables-4",
    "name": "精炼可燃物 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 400,
      "science-green": 400,
      "science-military": 400,
      "science-blue": 400,
      "science-utility": 400
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1,
      "science-utility": 1
    },
    "time": 24000,
    "cycleTime": 60,
    "prereq": [
      "refined-flammables-3",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "flamethrower",
        "modifier": 0.3
      },
      {
        "type": "turret-attack",
        "turret_id": "flamethrower-turret",
        "modifier": 0.3
      }
    ],
    "trigger": null
  },
  "refined-flammables-5": {
    "id": "refined-flammables-5",
    "name": "精炼可燃物 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-military": 500,
      "science-blue": 500,
      "science-utility": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1,
      "science-utility": 1
    },
    "time": 30000,
    "cycleTime": 60,
    "prereq": [
      "refined-flammables-4"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "flamethrower",
        "modifier": 0.3
      },
      {
        "type": "turret-attack",
        "turret_id": "flamethrower-turret",
        "modifier": 0.3
      }
    ],
    "trigger": null
  },
  "refined-flammables-6": {
    "id": "refined-flammables-6",
    "name": "精炼可燃物 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 600,
      "science-green": 600,
      "science-blue": 600,
      "science-military": 600,
      "science-utility": 600
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 36000,
    "cycleTime": 60,
    "prereq": [
      "refined-flammables-5"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "flamethrower",
        "modifier": 0.4
      },
      {
        "type": "turret-attack",
        "turret_id": "flamethrower-turret",
        "modifier": 0.4
      }
    ],
    "trigger": null
  },
  "refined-flammables-7": {
    "id": "refined-flammables-7",
    "name": "精炼可燃物 7",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 60,
    "cycleTime": 60,
    "prereq": [
      "refined-flammables-6",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "flamethrower",
        "modifier": 0.2
      },
      {
        "type": "turret-attack",
        "turret_id": "flamethrower-turret",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "laser-weapons-damage-1": {
    "id": "laser-weapons-damage-1",
    "name": "激光武器伤害 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-military": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "laser",
      "military-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "laser",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "laser-weapons-damage-2": {
    "id": "laser-weapons-damage-2",
    "name": "激光武器伤害 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-military": 200,
      "science-blue": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "laser-weapons-damage-1"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "laser",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "laser-weapons-damage-3": {
    "id": "laser-weapons-damage-3",
    "name": "激光武器伤害 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-military": 300,
      "science-blue": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "laser-weapons-damage-2"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "laser",
        "modifier": 0.3
      }
    ],
    "trigger": null
  },
  "laser-weapons-damage-4": {
    "id": "laser-weapons-damage-4",
    "name": "激光武器伤害 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 400,
      "science-green": 400,
      "science-military": 400,
      "science-blue": 400
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 24000,
    "cycleTime": 60,
    "prereq": [
      "laser-weapons-damage-3"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "laser",
        "modifier": 0.4
      }
    ],
    "trigger": null
  },
  "laser-weapons-damage-5": {
    "id": "laser-weapons-damage-5",
    "name": "激光武器伤害 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500,
      "science-military": 500,
      "science-utility": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 30000,
    "cycleTime": 60,
    "prereq": [
      "laser-weapons-damage-4",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "laser",
        "modifier": 0.5
      },
      {
        "type": "ammo-damage",
        "ammo_category": "beam",
        "modifier": 0.4
      }
    ],
    "trigger": null
  },
  "laser-weapons-damage-6": {
    "id": "laser-weapons-damage-6",
    "name": "激光武器伤害 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 600,
      "science-green": 600,
      "science-blue": 600,
      "science-military": 600,
      "science-utility": 600
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 36000,
    "cycleTime": 60,
    "prereq": [
      "laser-weapons-damage-5"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "laser",
        "modifier": 0.7
      },
      {
        "type": "ammo-damage",
        "ammo_category": "electric",
        "modifier": 0.7
      },
      {
        "type": "ammo-damage",
        "ammo_category": "beam",
        "modifier": 0.6
      }
    ],
    "trigger": null
  },
  "laser-weapons-damage-7": {
    "id": "laser-weapons-damage-7",
    "name": "激光武器伤害 7",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 60,
    "cycleTime": 60,
    "prereq": [
      "laser-weapons-damage-6",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "ammo-damage",
        "ammo_category": "laser",
        "modifier": 0.7
      },
      {
        "type": "ammo-damage",
        "ammo_category": "electric",
        "modifier": 0.7
      },
      {
        "type": "ammo-damage",
        "ammo_category": "beam",
        "modifier": 0.3
      }
    ],
    "trigger": null
  },
  "weapon-shooting-speed-3": {
    "id": "weapon-shooting-speed-3",
    "name": "武器射速 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-military": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "weapon-shooting-speed-2",
      "military-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "bullet",
        "modifier": 0.2
      },
      {
        "type": "gun-speed",
        "ammo_category": "shotgun-shell",
        "modifier": 0.2
      },
      {
        "type": "gun-speed",
        "ammo_category": "rocket",
        "modifier": 0.5
      }
    ],
    "trigger": null
  },
  "weapon-shooting-speed-4": {
    "id": "weapon-shooting-speed-4",
    "name": "武器射速 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 400,
      "science-green": 400,
      "science-military": 400
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 24000,
    "cycleTime": 60,
    "prereq": [
      "weapon-shooting-speed-3"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "bullet",
        "modifier": 0.3
      },
      {
        "type": "gun-speed",
        "ammo_category": "shotgun-shell",
        "modifier": 0.3
      },
      {
        "type": "gun-speed",
        "ammo_category": "rocket",
        "modifier": 0.7
      }
    ],
    "trigger": null
  },
  "weapon-shooting-speed-5": {
    "id": "weapon-shooting-speed-5",
    "name": "武器射速 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500,
      "science-military": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 30000,
    "cycleTime": 60,
    "prereq": [
      "weapon-shooting-speed-4",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "bullet",
        "modifier": 0.3
      },
      {
        "type": "gun-speed",
        "ammo_category": "shotgun-shell",
        "modifier": 0.4
      },
      {
        "type": "gun-speed",
        "ammo_category": "cannon-shell",
        "modifier": 0.8
      },
      {
        "type": "gun-speed",
        "ammo_category": "rocket",
        "modifier": 0.9
      }
    ],
    "trigger": null
  },
  "weapon-shooting-speed-6": {
    "id": "weapon-shooting-speed-6",
    "name": "武器射速 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 600,
      "science-green": 600,
      "science-blue": 600,
      "science-military": 600,
      "science-utility": 600
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 36000,
    "cycleTime": 60,
    "prereq": [
      "weapon-shooting-speed-5",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "bullet",
        "modifier": 0.4
      },
      {
        "type": "gun-speed",
        "ammo_category": "shotgun-shell",
        "modifier": 0.4
      },
      {
        "type": "gun-speed",
        "ammo_category": "cannon-shell",
        "modifier": 1.5
      },
      {
        "type": "gun-speed",
        "ammo_category": "rocket",
        "modifier": 1.3
      }
    ],
    "trigger": null
  },
  "laser-shooting-speed-1": {
    "id": "laser-shooting-speed-1",
    "name": "激光射速 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-military": 50,
      "science-blue": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "laser",
      "military-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "laser",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "laser-shooting-speed-2": {
    "id": "laser-shooting-speed-2",
    "name": "激光射速 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-military": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "laser-shooting-speed-1"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "laser",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "laser-shooting-speed-3": {
    "id": "laser-shooting-speed-3",
    "name": "激光射速 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200,
      "science-military": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 12000,
    "cycleTime": 60,
    "prereq": [
      "laser-shooting-speed-2"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "laser",
        "modifier": 0.3
      }
    ],
    "trigger": null
  },
  "laser-shooting-speed-4": {
    "id": "laser-shooting-speed-4",
    "name": "激光射速 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200,
      "science-military": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 12000,
    "cycleTime": 60,
    "prereq": [
      "laser-shooting-speed-3"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "laser",
        "modifier": 0.3
      }
    ],
    "trigger": null
  },
  "laser-shooting-speed-5": {
    "id": "laser-shooting-speed-5",
    "name": "激光射速 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200,
      "science-military": 200,
      "science-utility": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 12000,
    "cycleTime": 60,
    "prereq": [
      "laser-shooting-speed-4",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "laser",
        "modifier": 0.4
      }
    ],
    "trigger": null
  },
  "laser-shooting-speed-6": {
    "id": "laser-shooting-speed-6",
    "name": "激光射速 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 350,
      "science-green": 350,
      "science-blue": 350,
      "science-military": 350,
      "science-utility": 350
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 21000,
    "cycleTime": 60,
    "prereq": [
      "laser-shooting-speed-5"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "laser",
        "modifier": 0.4
      }
    ],
    "trigger": null
  },
  "laser-shooting-speed-7": {
    "id": "laser-shooting-speed-7",
    "name": "激光射速 7",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 450,
      "science-green": 450,
      "science-blue": 450,
      "science-military": 450,
      "science-utility": 450
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 27000,
    "cycleTime": 60,
    "prereq": [
      "laser-shooting-speed-6"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "laser",
        "modifier": 0.5
      }
    ],
    "trigger": null
  },
  "artillery-shell-range-1": {
    "id": "artillery-shell-range-1",
    "name": "火炮弹药射程 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 60,
    "cycleTime": 60,
    "prereq": [
      "artillery",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "artillery-range",
        "modifier": 0.3
      }
    ],
    "trigger": null
  },
  "artillery-shell-speed-1": {
    "id": "artillery-shell-speed-1",
    "name": "火炮弹药速度 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 60,
    "cycleTime": 60,
    "prereq": [
      "artillery",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "gun-speed",
        "ammo_category": "artillery-shell",
        "icon": "__base__/graphics/icons/artillery-shell.png",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "follower-robot-count-1": {
    "id": "follower-robot-count-1",
    "name": "追随机器人数量 1",
    "desc": "提升可同时跟随的机器人数量上限（+5）。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-military": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "defender"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "maximum-following-robots-count",
        "modifier": 5
      }
    ],
    "trigger": null
  },
  "follower-robot-count-5": {
    "id": "follower-robot-count-5",
    "name": "追随机器人数量 5",
    "desc": "提升可同时跟随的机器人数量上限（+25）。",
    "cost": {
      "science-red": 1000,
      "science-green": 1000,
      "science-blue": 1000,
      "science-military": 1000,
      "science-production": 1000,
      "science-utility": 1000,
      "space-science-pack": 1000
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-production": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 30000,
    "cycleTime": 30,
    "prereq": [
      "follower-robot-count-4",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "maximum-following-robots-count",
        "modifier": 25
      }
    ],
    "trigger": null
  },
  "bulk-inserter": {
    "id": "bulk-inserter",
    "name": "集装机械臂",
    "desc": "完成研究后解锁：集装机械臂。",
    "cost": {
      "science-red": 150,
      "science-green": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 4500,
    "cycleTime": 30,
    "prereq": [
      "fast-inserter",
      "logistics-2",
      "advanced-circuit"
    ],
    "unlock": [
      "stack-inserter"
    ],
    "effects": [
      {
        "type": "bulk-inserter-capacity-bonus",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "inserter-capacity-bonus-1": {
    "id": "inserter-capacity-bonus-1",
    "name": "机械臂容量加成 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "bulk-inserter"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "bulk-inserter-capacity-bonus",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "inserter-capacity-bonus-2": {
    "id": "inserter-capacity-bonus-2",
    "name": "机械臂容量加成 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 250,
      "science-green": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "inserter-capacity-bonus-1"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "inserter-stack-size-bonus",
        "modifier": 1
      },
      {
        "type": "bulk-inserter-capacity-bonus",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "inserter-capacity-bonus-3": {
    "id": "inserter-capacity-bonus-3",
    "name": "机械臂容量加成 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "inserter-capacity-bonus-2",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "bulk-inserter-capacity-bonus",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "inserter-capacity-bonus-4": {
    "id": "inserter-capacity-bonus-4",
    "name": "机械臂容量加成 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250,
      "science-production": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "inserter-capacity-bonus-3",
      "production-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "bulk-inserter-capacity-bonus",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "inserter-capacity-bonus-5": {
    "id": "inserter-capacity-bonus-5",
    "name": "机械臂容量加成 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300,
      "science-production": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 9000,
    "cycleTime": 30,
    "prereq": [
      "inserter-capacity-bonus-4"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "bulk-inserter-capacity-bonus",
        "modifier": 2
      }
    ],
    "trigger": null
  },
  "inserter-capacity-bonus-6": {
    "id": "inserter-capacity-bonus-6",
    "name": "机械臂容量加成 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 400,
      "science-green": 400,
      "science-blue": 400,
      "science-production": 400
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 12000,
    "cycleTime": 30,
    "prereq": [
      "inserter-capacity-bonus-5"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "bulk-inserter-capacity-bonus",
        "modifier": 2
      }
    ],
    "trigger": null
  },
  "inserter-capacity-bonus-7": {
    "id": "inserter-capacity-bonus-7",
    "name": "机械臂容量加成 7",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 600,
      "science-green": 600,
      "science-blue": 600,
      "science-production": 600,
      "science-utility": 600
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 18000,
    "cycleTime": 30,
    "prereq": [
      "inserter-capacity-bonus-6",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "inserter-stack-size-bonus",
        "modifier": 1
      },
      {
        "type": "bulk-inserter-capacity-bonus",
        "modifier": 2
      }
    ],
    "trigger": null
  },
  "automation": {
    "id": "automation",
    "name": "自动化",
    "desc": "完成研究后解锁：组装机 1 型、长臂机械臂。",
    "cost": {
      "science-red": 10
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 100,
    "cycleTime": 10,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "assembling-machine-1",
      "long-handed-inserter"
    ],
    "effects": [],
    "trigger": null
  },
  "automation-2": {
    "id": "automation-2",
    "name": "自动化 2",
    "desc": "完成研究后解锁：组装机 2 型。",
    "cost": {
      "science-red": 40,
      "science-green": 40
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 600,
    "cycleTime": 15,
    "prereq": [
      "automation",
      "steel-processing",
      "logistic-science-pack"
    ],
    "unlock": [
      "assembling-machine-2"
    ],
    "effects": [],
    "trigger": null
  },
  "logistic-science-pack": {
    "id": "logistic-science-pack",
    "name": "物流科技包",
    "desc": "完成研究后解锁：物流科技包。",
    "cost": {
      "science-red": 75
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 375,
    "cycleTime": 5,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "science-green"
    ],
    "effects": [],
    "trigger": null
  },
  "steel-processing": {
    "id": "steel-processing",
    "name": "炼钢",
    "desc": "完成研究后解锁：钢板、钢箱。",
    "cost": {
      "science-red": 50
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 250,
    "cycleTime": 5,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "steel-plate",
      "steel-chest"
    ],
    "effects": [],
    "trigger": null
  },
  "steel-axe": {
    "id": "steel-axe",
    "name": "钢斧",
    "desc": "触发条件：制作 钢板 50 个。",
    "cost": {},
    "unitCost": {},
    "time": 0,
    "cycleTime": 5,
    "prereq": [
      "steel-processing"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "character-mining-speed",
        "modifier": 1
      }
    ],
    "trigger": {
      "type": "craft-item",
      "item": "steel-plate",
      "count": 50
    }
  },
  "military": {
    "id": "military",
    "name": "军事学",
    "desc": "完成研究后解锁：冲锋枪、霰弹枪、霰弹。",
    "cost": {
      "science-red": 10
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 150,
    "cycleTime": 15,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "submachine-gun",
      "shotgun",
      "shotgun-shell"
    ],
    "effects": [],
    "trigger": null
  },
  "military-2": {
    "id": "military-2",
    "name": "军事学 2",
    "desc": "完成研究后解锁：穿甲弹匣、手雷。",
    "cost": {
      "science-red": 20,
      "science-green": 20
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 300,
    "cycleTime": 15,
    "prereq": [
      "military",
      "steel-processing",
      "logistic-science-pack"
    ],
    "unlock": [
      "piercing-rounds-magazine",
      "grenade"
    ],
    "effects": [],
    "trigger": null
  },
  "fast-inserter": {
    "id": "fast-inserter",
    "name": "快速机械臂",
    "desc": "完成研究后解锁：快速机械臂。",
    "cost": {
      "science-red": 30
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 450,
    "cycleTime": 15,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "fast-inserter"
    ],
    "effects": [],
    "trigger": null
  },
  "logistics": {
    "id": "logistics",
    "name": "物流学",
    "desc": "完成研究后解锁：地下传送带、分流器。",
    "cost": {
      "science-red": 20
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 300,
    "cycleTime": 15,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "underground-belt",
      "splitter"
    ],
    "effects": [],
    "trigger": null
  },
  "railway": {
    "id": "railway",
    "name": "铁路",
    "desc": "完成研究后解锁：铁轨、机车、货运车厢、铁棒。",
    "cost": {
      "science-red": 75,
      "science-green": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 2250,
    "cycleTime": 30,
    "prereq": [
      "logistics-2",
      "engine"
    ],
    "unlock": [
      "rail",
      "locomotive",
      "cargo-wagon",
      "iron-stick"
    ],
    "effects": [],
    "trigger": null
  },
  "automated-rail-transportation": {
    "id": "automated-rail-transportation",
    "name": "自动铁路运输",
    "desc": "完成研究后解锁：火车站、铁路信号灯、铁路连锁信号灯。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "railway"
    ],
    "unlock": [
      "train-stop",
      "rail-signal",
      "rail-chain-signal"
    ],
    "effects": [],
    "trigger": null
  },
  "automobilism": {
    "id": "automobilism",
    "name": "汽车",
    "desc": "完成研究后解锁：汽车。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "logistics-2",
      "engine"
    ],
    "unlock": [
      "car"
    ],
    "effects": [],
    "trigger": null
  },
  "lamp": {
    "id": "lamp",
    "name": "照明",
    "desc": "完成研究后解锁：照明灯。",
    "cost": {
      "science-red": 10
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 150,
    "cycleTime": 15,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "lamp"
    ],
    "effects": [],
    "trigger": null
  },
  "solar-energy": {
    "id": "solar-energy",
    "name": "太阳能",
    "desc": "完成研究后解锁：太阳能板。",
    "cost": {
      "science-red": 250,
      "science-green": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "steel-processing",
      "logistic-science-pack"
    ],
    "unlock": [
      "solar-panel"
    ],
    "effects": [],
    "trigger": null
  },
  "heavy-armor": {
    "id": "heavy-armor",
    "name": "重型护甲",
    "desc": "完成研究后解锁：重型护甲。",
    "cost": {
      "science-red": 30
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 900,
    "cycleTime": 30,
    "prereq": [
      "military",
      "steel-processing"
    ],
    "unlock": [
      "heavy-armor"
    ],
    "effects": [],
    "trigger": null
  },
  "gun-turret": {
    "id": "gun-turret",
    "name": "机枪炮塔",
    "desc": "完成研究后解锁：机枪炮塔。",
    "cost": {
      "science-red": 10
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 100,
    "cycleTime": 10,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "gun-turret"
    ],
    "effects": [],
    "trigger": null
  },
  "research-speed-1": {
    "id": "research-speed-1",
    "name": "研究速度 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "automation-2"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "laboratory-speed",
        "modifier": 0.2
      }
    ],
    "trigger": null
  },
  "research-speed-2": {
    "id": "research-speed-2",
    "name": "研究速度 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "research-speed-1"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "laboratory-speed",
        "modifier": 0.3
      }
    ],
    "trigger": null
  },
  "electric-energy-distribution-1": {
    "id": "electric-energy-distribution-1",
    "name": "配电 1",
    "desc": "完成研究后解锁：中型电线杆、大型输电塔、铁棒。",
    "cost": {
      "science-red": 120,
      "science-green": 120
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3600,
    "cycleTime": 30,
    "prereq": [
      "steel-processing",
      "logistic-science-pack"
    ],
    "unlock": [
      "iron-pole",
      "big-pole",
      "iron-stick"
    ],
    "effects": [],
    "trigger": null
  },
  "advanced-material-processing": {
    "id": "advanced-material-processing",
    "name": "高级材料加工",
    "desc": "完成研究后解锁：钢炉。",
    "cost": {
      "science-red": 75,
      "science-green": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 2250,
    "cycleTime": 30,
    "prereq": [
      "steel-processing",
      "logistic-science-pack"
    ],
    "unlock": [
      "steel-furnace"
    ],
    "effects": [],
    "trigger": null
  },
  "concrete": {
    "id": "concrete",
    "name": "混凝土",
    "desc": "完成研究后解锁：混凝土、危险混凝土、精制混凝土、精制危险混凝土、铁棒。",
    "cost": {
      "science-red": 250,
      "science-green": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "advanced-material-processing",
      "automation-2"
    ],
    "unlock": [
      "concrete",
      "hazard-concrete",
      "refined-concrete",
      "refined-hazard-concrete",
      "iron-stick"
    ],
    "effects": [],
    "trigger": null
  },
  "engine": {
    "id": "engine",
    "name": "发动机",
    "desc": "完成研究后解锁：发动机。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 15,
    "prereq": [
      "steel-processing",
      "logistic-science-pack"
    ],
    "unlock": [
      "engine-unit"
    ],
    "effects": [],
    "trigger": null
  },
  "landfill": {
    "id": "landfill",
    "name": "填海",
    "desc": "完成研究后解锁：填海料。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "logistic-science-pack"
    ],
    "unlock": [
      "landfill"
    ],
    "effects": [],
    "trigger": null
  },
  "logistics-2": {
    "id": "logistics-2",
    "name": "物流学 2",
    "desc": "完成研究后解锁：高速传送带、高速地下传送带、高速分流器。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "logistics",
      "logistic-science-pack"
    ],
    "unlock": [
      "fast-transport-belt",
      "fast-underground-belt",
      "fast-splitter"
    ],
    "effects": [],
    "trigger": null
  },
  "toolbelt": {
    "id": "toolbelt",
    "name": "工具带",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "logistic-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "character-inventory-slots-bonus",
        "modifier": 10
      }
    ],
    "trigger": null
  },
  "stone-wall": {
    "id": "stone-wall",
    "name": "石墙",
    "desc": "完成研究后解锁：石墙。",
    "cost": {
      "science-red": 10
    },
    "unitCost": {
      "science-red": 1
    },
    "time": 100,
    "cycleTime": 10,
    "prereq": [
      "automation-science-pack"
    ],
    "unlock": [
      "wall"
    ],
    "effects": [],
    "trigger": null
  },
  "gate": {
    "id": "gate",
    "name": "大门",
    "desc": "完成研究后解锁：大门。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "stone-wall",
      "military-2"
    ],
    "unlock": [
      "gate"
    ],
    "effects": [],
    "trigger": null
  },
  "chemical-science-pack": {
    "id": "chemical-science-pack",
    "name": "化工科技包",
    "desc": "完成研究后解锁：化工科技包。",
    "cost": {
      "science-red": 75,
      "science-green": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 750,
    "cycleTime": 10,
    "prereq": [
      "advanced-circuit",
      "sulfur-processing"
    ],
    "unlock": [
      "science-blue"
    ],
    "effects": [],
    "trigger": null
  },
  "military-science-pack": {
    "id": "military-science-pack",
    "name": "军事科技包",
    "desc": "完成研究后解锁：军事科技包。",
    "cost": {
      "science-red": 30,
      "science-green": 30
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 450,
    "cycleTime": 15,
    "prereq": [
      "military-2",
      "stone-wall"
    ],
    "unlock": [
      "science-military"
    ],
    "effects": [],
    "trigger": null
  },
  "production-science-pack": {
    "id": "production-science-pack",
    "name": "生产科技包",
    "desc": "完成研究后解锁：生产科技包。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "productivity-module",
      "advanced-material-processing-2",
      "railway"
    ],
    "unlock": [
      "science-production"
    ],
    "effects": [],
    "trigger": null
  },
  "utility-science-pack": {
    "id": "utility-science-pack",
    "name": "效用科技包",
    "desc": "完成研究后解锁：效用科技包。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "robotics",
      "processing-unit",
      "low-density-structure"
    ],
    "unlock": [
      "science-utility"
    ],
    "effects": [],
    "trigger": null
  },
  "space-science-pack": {
    "id": "space-science-pack",
    "name": "太空科技包",
    "desc": "触发条件：把卫星送入轨道。",
    "cost": {},
    "unitCost": {},
    "time": 0,
    "cycleTime": 5,
    "prereq": [
      "rocket-silo"
    ],
    "unlock": [],
    "effects": [],
    "trigger": {
      "type": "send-item-to-orbit",
      "item": "satellite",
      "count": 1
    }
  },
  "military-3": {
    "id": "military-3",
    "name": "军事学 3",
    "desc": "完成研究后解锁：毒气胶囊、减速胶囊、战斗霰弹枪。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100,
      "science-military": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "chemical-science-pack",
      "military-science-pack"
    ],
    "unlock": [
      "poison-capsule",
      "slowdown-capsule",
      "combat-shotgun"
    ],
    "effects": [],
    "trigger": null
  },
  "military-4": {
    "id": "military-4",
    "name": "军事学 4",
    "desc": "完成研究后解锁：穿甲霰弹、集束手雷。",
    "cost": {
      "science-red": 150,
      "science-green": 150,
      "science-blue": 150,
      "science-military": 150,
      "science-utility": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 6750,
    "cycleTime": 45,
    "prereq": [
      "military-3",
      "utility-science-pack",
      "explosives"
    ],
    "unlock": [
      "piercing-shotgun-shell",
      "cluster-grenade"
    ],
    "effects": [],
    "trigger": null
  },
  "uranium-ammo": {
    "id": "uranium-ammo",
    "name": "铀弹药",
    "desc": "完成研究后解锁：铀弹匣、铀加农炮弹、爆炸铀加农炮弹。",
    "cost": {
      "science-red": 1000,
      "science-green": 1000,
      "science-blue": 1000,
      "science-military": 1000,
      "science-utility": 1000
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 45000,
    "cycleTime": 45,
    "prereq": [
      "uranium-processing",
      "military-4",
      "tank"
    ],
    "unlock": [
      "uranium-rounds-magazine",
      "uranium-cannon-shell",
      "explosive-uranium-cannon-shell"
    ],
    "effects": [],
    "trigger": null
  },
  "atomic-bomb": {
    "id": "atomic-bomb",
    "name": "原子弹",
    "desc": "完成研究后解锁：原子弹。",
    "cost": {
      "science-red": 5000,
      "science-green": 5000,
      "science-blue": 5000,
      "science-military": 5000,
      "science-production": 5000,
      "science-utility": 5000
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 225000,
    "cycleTime": 45,
    "prereq": [
      "military-4",
      "kovarex-enrichment-process",
      "rocketry"
    ],
    "unlock": [
      "atomic-bomb"
    ],
    "effects": [],
    "trigger": null
  },
  "automation-3": {
    "id": "automation-3",
    "name": "自动化 3",
    "desc": "完成研究后解锁：组装机 3 型。",
    "cost": {
      "science-red": 150,
      "science-green": 150,
      "science-blue": 150,
      "science-production": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 9000,
    "cycleTime": 60,
    "prereq": [
      "speed-module",
      "production-science-pack",
      "electric-engine"
    ],
    "unlock": [
      "assembling-machine-3"
    ],
    "effects": [],
    "trigger": null
  },
  "explosives": {
    "id": "explosives",
    "name": "炸药",
    "desc": "完成研究后解锁：炸药。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 15,
    "prereq": [
      "sulfur-processing"
    ],
    "unlock": [
      "explosives"
    ],
    "effects": [],
    "trigger": null
  },
  "cliff-explosives": {
    "id": "cliff-explosives",
    "name": "悬崖炸药",
    "desc": "完成研究后解锁：悬崖炸药。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 15,
    "prereq": [
      "explosives",
      "military-2"
    ],
    "unlock": [
      "cliff-explosives"
    ],
    "effects": [
      {
        "type": "cliff-deconstruction-enabled",
        "modifier": true
      }
    ],
    "trigger": null
  },
  "flammables": {
    "id": "flammables",
    "name": "可燃物",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "oil-processing"
    ],
    "unlock": [],
    "effects": [],
    "trigger": null
  },
  "land-mine": {
    "id": "land-mine",
    "name": "地雷",
    "desc": "完成研究后解锁：地雷。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-military": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "explosives",
      "military-science-pack"
    ],
    "unlock": [
      "land-mine"
    ],
    "effects": [],
    "trigger": null
  },
  "flamethrower": {
    "id": "flamethrower",
    "name": "喷火器",
    "desc": "完成研究后解锁：喷火器、喷火器燃料、喷火炮塔。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-military": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "flammables",
      "military-science-pack"
    ],
    "unlock": [
      "flamethrower",
      "flamethrower-ammo",
      "flamethrower-turret"
    ],
    "effects": [],
    "trigger": null
  },
  "advanced-circuit": {
    "id": "advanced-circuit",
    "name": "高级电路",
    "desc": "完成研究后解锁：高级电路。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 15,
    "prereq": [
      "plastics"
    ],
    "unlock": [
      "advanced-circuit"
    ],
    "effects": [],
    "trigger": null
  },
  "processing-unit": {
    "id": "processing-unit",
    "name": "处理器",
    "desc": "完成研究后解锁：处理器。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 9000,
    "cycleTime": 30,
    "prereq": [
      "chemical-science-pack"
    ],
    "unlock": [
      "processing-unit"
    ],
    "effects": [],
    "trigger": null
  },
  "fluid-wagon": {
    "id": "fluid-wagon",
    "name": "液罐车厢",
    "desc": "完成研究后解锁：液罐车厢。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "railway",
      "fluid-handling"
    ],
    "unlock": [
      "fluid-wagon"
    ],
    "effects": [],
    "trigger": null
  },
  "braking-force-1": {
    "id": "braking-force-1",
    "name": "制动力 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "railway",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "train-braking-force-bonus",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "braking-force-2": {
    "id": "braking-force-2",
    "name": "制动力 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "braking-force-1"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "train-braking-force-bonus",
        "modifier": 0.15
      }
    ],
    "trigger": null
  },
  "braking-force-3": {
    "id": "braking-force-3",
    "name": "制动力 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250,
      "science-production": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "braking-force-2",
      "production-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "train-braking-force-bonus",
        "modifier": 0.15
      }
    ],
    "trigger": null
  },
  "braking-force-4": {
    "id": "braking-force-4",
    "name": "制动力 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 350,
      "science-green": 350,
      "science-blue": 350,
      "science-production": 350
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 10500,
    "cycleTime": 30,
    "prereq": [
      "braking-force-3"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "train-braking-force-bonus",
        "modifier": 0.15
      }
    ],
    "trigger": null
  },
  "braking-force-5": {
    "id": "braking-force-5",
    "name": "制动力 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 450,
      "science-green": 450,
      "science-blue": 450,
      "science-production": 450
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 15750,
    "cycleTime": 35,
    "prereq": [
      "braking-force-4"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "train-braking-force-bonus",
        "modifier": 0.15
      }
    ],
    "trigger": null
  },
  "braking-force-6": {
    "id": "braking-force-6",
    "name": "制动力 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 550,
      "science-green": 550,
      "science-blue": 550,
      "science-production": 550,
      "science-utility": 550
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 24750,
    "cycleTime": 45,
    "prereq": [
      "braking-force-5",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "train-braking-force-bonus",
        "modifier": 0.15
      }
    ],
    "trigger": null
  },
  "braking-force-7": {
    "id": "braking-force-7",
    "name": "制动力 7",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 650,
      "science-green": 650,
      "science-blue": 650,
      "science-production": 650,
      "science-utility": 650
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 39000,
    "cycleTime": 60,
    "prereq": [
      "braking-force-6"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "train-braking-force-bonus",
        "modifier": 0.15
      }
    ],
    "trigger": null
  },
  "tank": {
    "id": "tank",
    "name": "坦克",
    "desc": "完成研究后解锁：坦克、加农炮弹、爆炸加农炮弹。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250,
      "science-military": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "automobilism",
      "military-3",
      "explosives"
    ],
    "unlock": [
      "tank",
      "cannon-shell",
      "explosive-cannon-shell"
    ],
    "effects": [],
    "trigger": null
  },
  "logistics-3": {
    "id": "logistics-3",
    "name": "物流学 3",
    "desc": "完成研究后解锁：极速传送带、极速地下传送带、极速分流器。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300,
      "science-production": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 4500,
    "cycleTime": 15,
    "prereq": [
      "production-science-pack",
      "lubricant"
    ],
    "unlock": [
      "express-transport-belt",
      "express-underground-belt",
      "express-splitter"
    ],
    "effects": [],
    "trigger": null
  },
  "laser": {
    "id": "laser",
    "name": "激光",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "battery",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [],
    "trigger": null
  },
  "rocketry": {
    "id": "rocketry",
    "name": "火箭技术",
    "desc": "完成研究后解锁：火箭筒、火箭弹。",
    "cost": {
      "science-red": 120,
      "science-green": 120,
      "science-military": 120
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 1800,
    "cycleTime": 15,
    "prereq": [
      "explosives",
      "flammables",
      "military-science-pack"
    ],
    "unlock": [
      "rocket-launcher",
      "rocket"
    ],
    "effects": [],
    "trigger": null
  },
  "explosive-rocketry": {
    "id": "explosive-rocketry",
    "name": "爆炸火箭技术",
    "desc": "完成研究后解锁：爆炸火箭弹。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100,
      "science-military": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "rocketry",
      "military-3"
    ],
    "unlock": [
      "explosive-rocket"
    ],
    "effects": [],
    "trigger": null
  },
  "modular-armor": {
    "id": "modular-armor",
    "name": "模块化护甲",
    "desc": "完成研究后解锁：模块化护甲。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "heavy-armor",
      "advanced-circuit"
    ],
    "unlock": [
      "modular-armor"
    ],
    "effects": [],
    "trigger": null
  },
  "power-armor": {
    "id": "power-armor",
    "name": "动力装甲",
    "desc": "完成研究后解锁：动力装甲。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "modular-armor",
      "electric-engine",
      "processing-unit"
    ],
    "unlock": [
      "power-armor"
    ],
    "effects": [],
    "trigger": null
  },
  "power-armor-mk2": {
    "id": "power-armor-mk2",
    "name": "动力装甲 MK2",
    "desc": "完成研究后解锁：动力装甲 MK2。",
    "cost": {
      "science-red": 400,
      "science-green": 400,
      "science-blue": 400,
      "science-military": 400,
      "science-utility": 400
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 12000,
    "cycleTime": 30,
    "prereq": [
      "power-armor",
      "military-4",
      "speed-module-2",
      "efficiency-module-2"
    ],
    "unlock": [
      "power-armor-mk2"
    ],
    "effects": [],
    "trigger": null
  },
  "laser-turret": {
    "id": "laser-turret",
    "name": "激光炮塔",
    "desc": "完成研究后解锁：激光炮塔。",
    "cost": {
      "science-red": 150,
      "science-green": 150,
      "science-military": 150,
      "science-blue": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1
    },
    "time": 4500,
    "cycleTime": 30,
    "prereq": [
      "laser",
      "military-science-pack"
    ],
    "unlock": [
      "laser-turret"
    ],
    "effects": [],
    "trigger": null
  },
  "robotics": {
    "id": "robotics",
    "name": "机器人技术",
    "desc": "完成研究后解锁：飞行机器人框架。",
    "cost": {
      "science-red": 75,
      "science-green": 75,
      "science-blue": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 2250,
    "cycleTime": 30,
    "prereq": [
      "electric-engine",
      "battery"
    ],
    "unlock": [
      "flying-robot-frame"
    ],
    "effects": [],
    "trigger": null
  },
  "rocket-fuel": {
    "id": "rocket-fuel",
    "name": "火箭燃料",
    "desc": "完成研究后解锁：火箭燃料。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 13500,
    "cycleTime": 45,
    "prereq": [
      "flammables",
      "advanced-oil-processing"
    ],
    "unlock": [
      "rocket-fuel"
    ],
    "effects": [],
    "trigger": null
  },
  "low-density-structure": {
    "id": "low-density-structure",
    "name": "轻质框架",
    "desc": "完成研究后解锁：轻质框架。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 13500,
    "cycleTime": 45,
    "prereq": [
      "advanced-material-processing",
      "chemical-science-pack"
    ],
    "unlock": [
      "low-density-structure"
    ],
    "effects": [],
    "trigger": null
  },
  "rocket-silo": {
    "id": "rocket-silo",
    "name": "火箭发射井",
    "desc": "完成研究后解锁：火箭发射井、火箭部件、货运着陆平台、卫星。",
    "cost": {
      "science-red": 1000,
      "science-green": 1000,
      "science-blue": 1000,
      "science-production": 1000,
      "science-utility": 1000
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 60000,
    "cycleTime": 60,
    "prereq": [
      "concrete",
      "rocket-fuel",
      "electric-energy-accumulators",
      "solar-energy",
      "utility-science-pack",
      "speed-module-3",
      "productivity-module-3",
      "radar"
    ],
    "unlock": [
      "rocket-silo",
      "rocket-part",
      "cargo-landing-pad",
      "satellite"
    ],
    "effects": [],
    "trigger": null
  },
  "research-speed-3": {
    "id": "research-speed-3",
    "name": "研究速度 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "research-speed-2",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "laboratory-speed",
        "modifier": 0.4
      }
    ],
    "trigger": null
  },
  "research-speed-4": {
    "id": "research-speed-4",
    "name": "研究速度 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 15000,
    "cycleTime": 30,
    "prereq": [
      "research-speed-3"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "laboratory-speed",
        "modifier": 0.5
      }
    ],
    "trigger": null
  },
  "research-speed-5": {
    "id": "research-speed-5",
    "name": "研究速度 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500,
      "science-production": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 15000,
    "cycleTime": 30,
    "prereq": [
      "research-speed-4",
      "production-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "laboratory-speed",
        "modifier": 0.5
      }
    ],
    "trigger": null
  },
  "research-speed-6": {
    "id": "research-speed-6",
    "name": "研究速度 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500,
      "science-production": 500,
      "science-utility": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 15000,
    "cycleTime": 30,
    "prereq": [
      "research-speed-5",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "laboratory-speed",
        "modifier": 0.6
      }
    ],
    "trigger": null
  },
  "electric-energy-distribution-2": {
    "id": "electric-energy-distribution-2",
    "name": "配电 2",
    "desc": "完成研究后解锁：变电站。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 4500,
    "cycleTime": 45,
    "prereq": [
      "electric-energy-distribution-1",
      "chemical-science-pack"
    ],
    "unlock": [
      "substation"
    ],
    "effects": [],
    "trigger": null
  },
  "electric-energy-accumulators": {
    "id": "electric-energy-accumulators",
    "name": "电力储存",
    "desc": "完成研究后解锁：蓄电池组。",
    "cost": {
      "science-red": 150,
      "science-green": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 4500,
    "cycleTime": 30,
    "prereq": [
      "electric-energy-distribution-1",
      "battery"
    ],
    "unlock": [
      "accumulator"
    ],
    "effects": [],
    "trigger": null
  },
  "advanced-material-processing-2": {
    "id": "advanced-material-processing-2",
    "name": "高级材料加工 2",
    "desc": "完成研究后解锁：电炉。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "advanced-material-processing",
      "chemical-science-pack"
    ],
    "unlock": [
      "electric-furnace"
    ],
    "effects": [],
    "trigger": null
  },
  "effect-transmission": {
    "id": "effect-transmission",
    "name": "效果传播（信标）",
    "desc": "完成研究后解锁：信标。",
    "cost": {
      "science-red": 75,
      "science-green": 75,
      "science-blue": 75,
      "science-production": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 2250,
    "cycleTime": 30,
    "prereq": [
      "processing-unit",
      "production-science-pack"
    ],
    "unlock": [
      "beacon"
    ],
    "effects": [],
    "trigger": null
  },
  "lubricant": {
    "id": "lubricant",
    "name": "润滑油",
    "desc": "完成研究后解锁：润滑油。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-blue": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "advanced-oil-processing"
    ],
    "unlock": [
      "lubricant"
    ],
    "effects": [],
    "trigger": null
  },
  "electric-engine": {
    "id": "electric-engine",
    "name": "电动机组",
    "desc": "完成研究后解锁：电动机组。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-blue": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "lubricant"
    ],
    "unlock": [
      "electric-engine-unit"
    ],
    "effects": [],
    "trigger": null
  },
  "battery": {
    "id": "battery",
    "name": "蓄电池",
    "desc": "完成研究后解锁：蓄电池。",
    "cost": {
      "science-red": 150,
      "science-green": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 4500,
    "cycleTime": 30,
    "prereq": [
      "sulfur-processing"
    ],
    "unlock": [
      "battery"
    ],
    "effects": [],
    "trigger": null
  },
  "construction-robotics": {
    "id": "construction-robotics",
    "name": "建设机器人技术",
    "desc": "完成研究后解锁：机器人指令中心、被动供货箱、物流储存箱、建设机器人。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "robotics"
    ],
    "unlock": [
      "roboport",
      "provider-chest",
      "storage-chest",
      "construction-robot"
    ],
    "effects": [
      {
        "type": "create-ghost-on-entity-death",
        "modifier": true
      }
    ],
    "trigger": null
  },
  "logistic-robotics": {
    "id": "logistic-robotics",
    "name": "物流机器人技术",
    "desc": "完成研究后解锁：机器人指令中心、被动供货箱、物流储存箱、物流机器人。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "robotics"
    ],
    "unlock": [
      "roboport",
      "provider-chest",
      "storage-chest",
      "logistic-robot"
    ],
    "effects": [
      {
        "type": "character-logistic-requests",
        "modifier": true
      },
      {
        "type": "character-logistic-trash-slots",
        "modifier": 30
      }
    ],
    "trigger": null
  },
  "logistic-system": {
    "id": "logistic-system",
    "name": "物流系统",
    "desc": "完成研究后解锁：主动供货箱、物流需求箱、物流缓冲箱。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500,
      "science-utility": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-utility": 1
    },
    "time": 15000,
    "cycleTime": 30,
    "prereq": [
      "utility-science-pack",
      "logistic-robotics"
    ],
    "unlock": [
      "active-provider-chest",
      "requester-chest",
      "buffer-chest"
    ],
    "effects": [
      {
        "type": "vehicle-logistics",
        "modifier": true
      }
    ],
    "trigger": null
  },
  "worker-robots-speed-1": {
    "id": "worker-robots-speed-1",
    "name": "工作机器人速度 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-blue": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "robotics"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-speed",
        "modifier": 0.35
      }
    ],
    "trigger": null
  },
  "worker-robots-speed-2": {
    "id": "worker-robots-speed-2",
    "name": "工作机器人速度 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "worker-robots-speed-1"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-speed",
        "modifier": 0.4
      }
    ],
    "trigger": null
  },
  "worker-robots-speed-3": {
    "id": "worker-robots-speed-3",
    "name": "工作机器人速度 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 150,
      "science-green": 150,
      "science-blue": 150,
      "science-utility": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-utility": 1
    },
    "time": 9000,
    "cycleTime": 60,
    "prereq": [
      "worker-robots-speed-2",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-speed",
        "modifier": 0.45
      }
    ],
    "trigger": null
  },
  "worker-robots-speed-4": {
    "id": "worker-robots-speed-4",
    "name": "工作机器人速度 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250,
      "science-utility": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-utility": 1
    },
    "time": 15000,
    "cycleTime": 60,
    "prereq": [
      "worker-robots-speed-3"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-speed",
        "modifier": 0.55
      }
    ],
    "trigger": null
  },
  "worker-robots-speed-5": {
    "id": "worker-robots-speed-5",
    "name": "工作机器人速度 5",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500,
      "science-production": 500,
      "science-utility": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 30000,
    "cycleTime": 60,
    "prereq": [
      "worker-robots-speed-4",
      "production-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-speed",
        "modifier": 0.65
      }
    ],
    "trigger": null
  },
  "worker-robots-speed-6": {
    "id": "worker-robots-speed-6",
    "name": "工作机器人速度 6",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 60,
    "cycleTime": 60,
    "prereq": [
      "worker-robots-speed-5",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-speed",
        "modifier": 0.65
      }
    ],
    "trigger": null
  },
  "worker-robots-storage-1": {
    "id": "worker-robots-storage-1",
    "name": "工作机器人储物 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "robotics"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-storage",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "worker-robots-storage-2": {
    "id": "worker-robots-storage-2",
    "name": "工作机器人储物 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300,
      "science-production": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "worker-robots-storage-1",
      "production-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-storage",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "worker-robots-storage-3": {
    "id": "worker-robots-storage-3",
    "name": "工作机器人储物 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 450,
      "science-green": 450,
      "science-blue": 450,
      "science-production": 450,
      "science-utility": 450
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 27000,
    "cycleTime": 60,
    "prereq": [
      "worker-robots-storage-2",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "worker-robot-storage",
        "modifier": 1
      }
    ],
    "trigger": null
  },
  "energy-shield-equipment": {
    "id": "energy-shield-equipment",
    "name": "能量护盾装备",
    "desc": "完成研究后解锁：能量护盾装备。",
    "cost": {
      "science-red": 150,
      "science-green": 150,
      "science-military": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 2250,
    "cycleTime": 15,
    "prereq": [
      "solar-panel-equipment",
      "military-science-pack"
    ],
    "unlock": [
      "energy-shield-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "night-vision-equipment": {
    "id": "night-vision-equipment",
    "name": "夜视装备",
    "desc": "完成研究后解锁：夜视装备。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 750,
    "cycleTime": 15,
    "prereq": [
      "solar-panel-equipment"
    ],
    "unlock": [
      "night-vision-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "belt-immunity-equipment": {
    "id": "belt-immunity-equipment",
    "name": "防传送带装备",
    "desc": "完成研究后解锁：防传送带装备。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 750,
    "cycleTime": 15,
    "prereq": [
      "solar-panel-equipment"
    ],
    "unlock": [
      "belt-immunity-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "energy-shield-mk2-equipment": {
    "id": "energy-shield-mk2-equipment",
    "name": "能量护盾 MK2 装备",
    "desc": "完成研究后解锁：能量护盾 MK2 装备。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200,
      "science-military": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "energy-shield-equipment",
      "military-3",
      "low-density-structure",
      "power-armor"
    ],
    "unlock": [
      "energy-shield-mk2-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "battery-equipment": {
    "id": "battery-equipment",
    "name": "电池装备",
    "desc": "完成研究后解锁：电池装备。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 750,
    "cycleTime": 15,
    "prereq": [
      "battery",
      "solar-panel-equipment"
    ],
    "unlock": [
      "battery-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "battery-mk2-equipment": {
    "id": "battery-mk2-equipment",
    "name": "电池 MK2 装备",
    "desc": "完成研究后解锁：电池 MK2 装备。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "battery-equipment",
      "low-density-structure",
      "power-armor"
    ],
    "unlock": [
      "battery-mk2-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "solar-panel-equipment": {
    "id": "solar-panel-equipment",
    "name": "太阳能板装备",
    "desc": "完成研究后解锁：太阳能板装备。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 15,
    "prereq": [
      "modular-armor",
      "solar-energy"
    ],
    "unlock": [
      "solar-panel-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "personal-laser-defense-equipment": {
    "id": "personal-laser-defense-equipment",
    "name": "个人激光防御装备",
    "desc": "完成研究后解锁：个人激光防御装备。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100,
      "science-military": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "laser-turret",
      "military-3",
      "low-density-structure",
      "power-armor",
      "solar-panel-equipment"
    ],
    "unlock": [
      "personal-laser-defense-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "discharge-defense-equipment": {
    "id": "discharge-defense-equipment",
    "name": "放电防御装备",
    "desc": "完成研究后解锁：放电防御装备。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100,
      "science-military": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "laser-turret",
      "military-3",
      "power-armor",
      "solar-panel-equipment"
    ],
    "unlock": [
      "discharge-defense-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "fission-reactor-equipment": {
    "id": "fission-reactor-equipment",
    "name": "裂变反应堆装备",
    "desc": "完成研究后解锁：裂变反应堆装备。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200,
      "science-military": 200,
      "science-utility": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "utility-science-pack",
      "power-armor",
      "military-science-pack",
      "nuclear-power"
    ],
    "unlock": [
      "fission-reactor-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "exoskeleton-equipment": {
    "id": "exoskeleton-equipment",
    "name": "外骨骼装备",
    "desc": "完成研究后解锁：外骨骼装备。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-blue": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "processing-unit",
      "electric-engine",
      "solar-panel-equipment"
    ],
    "unlock": [
      "exoskeleton-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "personal-roboport-equipment": {
    "id": "personal-roboport-equipment",
    "name": "个人机器人指令中心装备",
    "desc": "完成研究后解锁：个人机器人指令中心装备。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-blue": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "construction-robotics",
      "solar-panel-equipment"
    ],
    "unlock": [
      "personal-roboport-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "personal-roboport-mk2-equipment": {
    "id": "personal-roboport-mk2-equipment",
    "name": "个人机器人指令中心 MK2 装备",
    "desc": "完成研究后解锁：个人机器人指令中心 MK2 装备。",
    "cost": {
      "science-red": 250,
      "science-green": 250,
      "science-blue": 250,
      "science-utility": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-utility": 1
    },
    "time": 7500,
    "cycleTime": 30,
    "prereq": [
      "personal-roboport-equipment",
      "utility-science-pack"
    ],
    "unlock": [
      "personal-roboport-mk2-equipment"
    ],
    "effects": [],
    "trigger": null
  },
  "fluid-handling": {
    "id": "fluid-handling",
    "name": "流体处理",
    "desc": "完成研究后解锁：储液罐、泵、桶。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 750,
    "cycleTime": 15,
    "prereq": [
      "automation-2",
      "engine"
    ],
    "unlock": [
      "storage-tank",
      "pump",
      "barrel"
    ],
    "effects": [],
    "trigger": null
  },
  "oil-gathering": {
    "id": "oil-gathering",
    "name": "采油",
    "desc": "完成研究后解锁：抽油机。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "fluid-handling"
    ],
    "unlock": [
      "pumpjack"
    ],
    "effects": [],
    "trigger": null
  },
  "oil-processing": {
    "id": "oil-processing",
    "name": "石油加工",
    "desc": "触发条件：开采 资源。",
    "cost": {},
    "unitCost": {},
    "time": 0,
    "cycleTime": 5,
    "prereq": [
      "oil-gathering"
    ],
    "unlock": [
      "oil-refinery",
      "chemical-plant",
      "basic-oil-processing",
      "solid-fuel-from-petroleum-gas"
    ],
    "effects": [],
    "trigger": {
      "type": "mine-entity",
      "count": 1,
      "item": null
    }
  },
  "advanced-oil-processing": {
    "id": "advanced-oil-processing",
    "name": "高级石油加工",
    "desc": "完成研究后解锁：高级原油加工、重油裂化、轻油裂化、重油制固体燃料、轻油制固体燃料。",
    "cost": {
      "science-red": 75,
      "science-green": 75,
      "science-blue": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 2250,
    "cycleTime": 30,
    "prereq": [
      "chemical-science-pack"
    ],
    "unlock": [
      "advanced-oil-processing",
      "heavy-oil-cracking",
      "light-oil-cracking",
      "solid-fuel-from-heavy-oil",
      "solid-fuel-from-light-oil"
    ],
    "effects": [],
    "trigger": null
  },
  "coal-liquefaction": {
    "id": "coal-liquefaction",
    "name": "煤液化",
    "desc": "完成研究后解锁：煤液化。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200,
      "science-production": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "advanced-oil-processing",
      "production-science-pack"
    ],
    "unlock": [
      "coal-liquefaction"
    ],
    "effects": [],
    "trigger": null
  },
  "sulfur-processing": {
    "id": "sulfur-processing",
    "name": "硫加工",
    "desc": "完成研究后解锁：硫酸、硫磺。",
    "cost": {
      "science-red": 150,
      "science-green": 150
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 4500,
    "cycleTime": 30,
    "prereq": [
      "oil-processing"
    ],
    "unlock": [
      "sulfuric-acid",
      "sulfur"
    ],
    "effects": [],
    "trigger": null
  },
  "plastics": {
    "id": "plastics",
    "name": "塑料",
    "desc": "完成研究后解锁：塑料棒。",
    "cost": {
      "science-red": 200,
      "science-green": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "oil-processing"
    ],
    "unlock": [
      "plastic-bar"
    ],
    "effects": [],
    "trigger": null
  },
  "modules": {
    "id": "modules",
    "name": "模块",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "advanced-circuit"
    ],
    "unlock": [],
    "effects": [],
    "trigger": null
  },
  "speed-module": {
    "id": "speed-module",
    "name": "速度模块 1",
    "desc": "完成研究后解锁：速度模块 1。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "modules"
    ],
    "unlock": [
      "speed-module"
    ],
    "effects": [],
    "trigger": null
  },
  "speed-module-2": {
    "id": "speed-module-2",
    "name": "速度模块 2",
    "desc": "完成研究后解锁：速度模块 2。",
    "cost": {
      "science-red": 75,
      "science-green": 75,
      "science-blue": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 2250,
    "cycleTime": 30,
    "prereq": [
      "speed-module",
      "processing-unit"
    ],
    "unlock": [
      "speed-module-2"
    ],
    "effects": [],
    "trigger": null
  },
  "speed-module-3": {
    "id": "speed-module-3",
    "name": "速度模块 3",
    "desc": "完成研究后解锁：速度模块 3。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300,
      "science-production": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "speed-module-2",
      "production-science-pack"
    ],
    "unlock": [
      "speed-module-3"
    ],
    "effects": [],
    "trigger": null
  },
  "productivity-module": {
    "id": "productivity-module",
    "name": "产能模块 1",
    "desc": "完成研究后解锁：产能模块 1。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "modules"
    ],
    "unlock": [
      "productivity-module"
    ],
    "effects": [],
    "trigger": null
  },
  "productivity-module-2": {
    "id": "productivity-module-2",
    "name": "产能模块 2",
    "desc": "完成研究后解锁：产能模块 2。",
    "cost": {
      "science-red": 75,
      "science-green": 75,
      "science-blue": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 2250,
    "cycleTime": 30,
    "prereq": [
      "productivity-module",
      "processing-unit"
    ],
    "unlock": [
      "productivity-module-2"
    ],
    "effects": [],
    "trigger": null
  },
  "productivity-module-3": {
    "id": "productivity-module-3",
    "name": "产能模块 3",
    "desc": "完成研究后解锁：产能模块 3。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300,
      "science-production": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "productivity-module-2",
      "production-science-pack"
    ],
    "unlock": [
      "productivity-module-3"
    ],
    "effects": [],
    "trigger": null
  },
  "efficiency-module": {
    "id": "efficiency-module",
    "name": "节能模块 1",
    "desc": "完成研究后解锁：节能模块 1。",
    "cost": {
      "science-red": 50,
      "science-green": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "modules"
    ],
    "unlock": [
      "efficiency-module"
    ],
    "effects": [],
    "trigger": null
  },
  "efficiency-module-2": {
    "id": "efficiency-module-2",
    "name": "节能模块 2",
    "desc": "完成研究后解锁：节能模块 2。",
    "cost": {
      "science-red": 75,
      "science-green": 75,
      "science-blue": 75
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 2250,
    "cycleTime": 30,
    "prereq": [
      "efficiency-module",
      "processing-unit"
    ],
    "unlock": [
      "efficiency-module-2"
    ],
    "effects": [],
    "trigger": null
  },
  "efficiency-module-3": {
    "id": "efficiency-module-3",
    "name": "节能模块 3",
    "desc": "完成研究后解锁：节能模块 3。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300,
      "science-production": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 18000,
    "cycleTime": 60,
    "prereq": [
      "efficiency-module-2",
      "production-science-pack"
    ],
    "unlock": [
      "efficiency-module-3"
    ],
    "effects": [],
    "trigger": null
  },
  "defender": {
    "id": "defender",
    "name": "防御无人机",
    "desc": "完成研究后解锁：防御无人机胶囊。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-military": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "military-science-pack"
    ],
    "unlock": [
      "defender-capsule"
    ],
    "effects": [
      {
        "type": "maximum-following-robots-count",
        "modifier": 4
      }
    ],
    "trigger": null
  },
  "distractor": {
    "id": "distractor",
    "name": "干扰无人机",
    "desc": "完成研究后解锁：干扰无人机胶囊。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-blue": 200,
      "science-military": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "defender",
      "military-3",
      "laser"
    ],
    "unlock": [
      "distractor-capsule"
    ],
    "effects": [],
    "trigger": null
  },
  "destroyer": {
    "id": "destroyer",
    "name": "毁灭无人机",
    "desc": "完成研究后解锁：毁灭无人机胶囊。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300,
      "science-military": 300,
      "science-utility": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 9000,
    "cycleTime": 30,
    "prereq": [
      "military-4",
      "distractor",
      "speed-module"
    ],
    "unlock": [
      "destroyer-capsule"
    ],
    "effects": [],
    "trigger": null
  },
  "uranium-mining": {
    "id": "uranium-mining",
    "name": "铀矿开采",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 100,
      "science-green": 100,
      "science-blue": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 3000,
    "cycleTime": 30,
    "prereq": [
      "chemical-science-pack",
      "concrete"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "mining-with-fluid",
        "modifier": true
      }
    ],
    "trigger": null
  },
  "uranium-processing": {
    "id": "uranium-processing",
    "name": "铀加工",
    "desc": "触发条件：开采 资源。",
    "cost": {},
    "unitCost": {},
    "time": 0,
    "cycleTime": 5,
    "prereq": [
      "uranium-mining"
    ],
    "unlock": [
      "centrifuge",
      "uranium-processing"
    ],
    "effects": [],
    "trigger": {
      "type": "mine-entity",
      "count": 1,
      "item": null
    }
  },
  "nuclear-power": {
    "id": "nuclear-power",
    "name": "核能",
    "desc": "完成研究后解锁：核反应堆、换热器、热管、蒸汽涡轮机、铀燃料棒。",
    "cost": {
      "science-red": 800,
      "science-green": 800,
      "science-blue": 800
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 24000,
    "cycleTime": 30,
    "prereq": [
      "uranium-processing"
    ],
    "unlock": [
      "nuclear-reactor",
      "heat-exchanger",
      "heat-pipe",
      "steam-turbine",
      "uranium-fuel-cell"
    ],
    "effects": [],
    "trigger": null
  },
  "kovarex-enrichment-process": {
    "id": "kovarex-enrichment-process",
    "name": "科瓦雷克斯浓缩工艺",
    "desc": "完成研究后解锁：科瓦雷克斯浓缩工艺、核燃料。",
    "cost": {
      "science-red": 1500,
      "science-green": 1500,
      "science-blue": 1500,
      "science-production": 1500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 45000,
    "cycleTime": 30,
    "prereq": [
      "production-science-pack",
      "uranium-processing",
      "rocket-fuel"
    ],
    "unlock": [
      "kovarex-enrichment-process",
      "nuclear-fuel"
    ],
    "effects": [],
    "trigger": null
  },
  "nuclear-fuel-reprocessing": {
    "id": "nuclear-fuel-reprocessing",
    "name": "核燃料再处理",
    "desc": "完成研究后解锁：核燃料再处理。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-blue": 50,
      "science-production": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "nuclear-power",
      "production-science-pack"
    ],
    "unlock": [
      "nuclear-fuel-reprocessing"
    ],
    "effects": [],
    "trigger": null
  },
  "mining-productivity-1": {
    "id": "mining-productivity-1",
    "name": "采矿产能 1",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 250,
      "science-green": 250
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 15000,
    "cycleTime": 60,
    "prereq": [
      "advanced-circuit"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "mining-drill-productivity-bonus",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "mining-productivity-2": {
    "id": "mining-productivity-2",
    "name": "采矿产能 2",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 500,
      "science-green": 500,
      "science-blue": 500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 30000,
    "cycleTime": 60,
    "prereq": [
      "mining-productivity-1",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "mining-drill-productivity-bonus",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "mining-productivity-3": {
    "id": "mining-productivity-3",
    "name": "采矿产能 3",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1000,
      "science-green": 1000,
      "science-blue": 1000,
      "science-production": 1000,
      "science-utility": 1000
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 60000,
    "cycleTime": 60,
    "prereq": [
      "mining-productivity-2",
      "production-science-pack",
      "utility-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "mining-drill-productivity-bonus",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "mining-productivity-4": {
    "id": "mining-productivity-4",
    "name": "采矿产能 4",
    "desc": "提升对应设备或武器性能的研究。",
    "cost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1,
      "space-science-pack": 1
    },
    "time": 60,
    "cycleTime": 60,
    "prereq": [
      "mining-productivity-3",
      "space-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "mining-drill-productivity-bonus",
        "modifier": 0.1
      }
    ],
    "trigger": null
  },
  "artillery": {
    "id": "artillery",
    "name": "火炮",
    "desc": "完成研究后解锁：火炮车厢、火炮炮塔、火炮弹药。",
    "cost": {
      "science-red": 2000,
      "science-green": 2000,
      "science-blue": 2000,
      "science-military": 2000,
      "science-utility": 2000
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 60000,
    "cycleTime": 30,
    "prereq": [
      "military-4",
      "tank",
      "concrete",
      "radar"
    ],
    "unlock": [
      "artillery-wagon",
      "artillery-turret",
      "artillery-shell"
    ],
    "effects": [],
    "trigger": null
  },
  "spidertron": {
    "id": "spidertron",
    "name": "蜘蛛机甲",
    "desc": "完成研究后解锁：蜘蛛机甲。",
    "cost": {
      "science-red": 2500,
      "science-green": 2500,
      "science-military": 2500,
      "science-blue": 2500,
      "science-production": 2500,
      "science-utility": 2500
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1,
      "science-blue": 1,
      "science-production": 1,
      "science-utility": 1
    },
    "time": 75000,
    "cycleTime": 30,
    "prereq": [
      "military-4",
      "exoskeleton-equipment",
      "fission-reactor-equipment",
      "rocketry",
      "efficiency-module-3",
      "radar"
    ],
    "unlock": [
      "spidertron"
    ],
    "effects": [],
    "trigger": null
  },
  "circuit-network": {
    "id": "circuit-network",
    "name": "电路网络",
    "desc": "完成研究后解锁：算术运算器、判断运算器、常量信号器、电源开关、可编程扬声器 等 7 项配方。",
    "cost": {
      "science-red": 100,
      "science-green": 100
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1
    },
    "time": 1500,
    "cycleTime": 15,
    "prereq": [
      "logistic-science-pack"
    ],
    "unlock": [
      "arithmetic-combinator",
      "decider-combinator",
      "constant-combinator",
      "power-switch",
      "programmable-speaker",
      "display-panel",
      "iron-stick"
    ],
    "effects": [
      {
        "type": "unlock-circuit-network",
        "modifier": true
      }
    ],
    "trigger": null
  },
  "advanced-combinators": {
    "id": "advanced-combinators",
    "name": "高级组合器",
    "desc": "完成研究后解锁：选择运算器。",
    "cost": {
      "science-red": 50,
      "science-green": 50,
      "science-blue": 50
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1
    },
    "time": 1500,
    "cycleTime": 30,
    "prereq": [
      "circuit-network",
      "chemical-science-pack"
    ],
    "unlock": [
      "selector-combinator"
    ],
    "effects": [],
    "trigger": null
  },
  "follower-robot-count-2": {
    "id": "follower-robot-count-2",
    "name": "追随机器人数量 2",
    "desc": "提升可同时跟随的机器人数量上限（+10）。",
    "cost": {
      "science-red": 200,
      "science-green": 200,
      "science-military": 200
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-military": 1
    },
    "time": 6000,
    "cycleTime": 30,
    "prereq": [
      "follower-robot-count-1"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "maximum-following-robots-count",
        "modifier": 10
      }
    ],
    "trigger": null
  },
  "follower-robot-count-3": {
    "id": "follower-robot-count-3",
    "name": "追随机器人数量 3",
    "desc": "提升可同时跟随的机器人数量上限（+10）。",
    "cost": {
      "science-red": 300,
      "science-green": 300,
      "science-blue": 300,
      "science-military": 300
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1
    },
    "time": 9000,
    "cycleTime": 30,
    "prereq": [
      "follower-robot-count-2",
      "chemical-science-pack"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "maximum-following-robots-count",
        "modifier": 10
      }
    ],
    "trigger": null
  },
  "follower-robot-count-4": {
    "id": "follower-robot-count-4",
    "name": "追随机器人数量 4",
    "desc": "提升可同时跟随的机器人数量上限（+20）。",
    "cost": {
      "science-red": 400,
      "science-green": 400,
      "science-blue": 400,
      "science-military": 400,
      "science-utility": 400
    },
    "unitCost": {
      "science-red": 1,
      "science-green": 1,
      "science-blue": 1,
      "science-military": 1,
      "science-utility": 1
    },
    "time": 12000,
    "cycleTime": 30,
    "prereq": [
      "follower-robot-count-3",
      "destroyer"
    ],
    "unlock": [],
    "effects": [
      {
        "type": "maximum-following-robots-count",
        "modifier": 20
      }
    ],
    "trigger": null
  }
};
