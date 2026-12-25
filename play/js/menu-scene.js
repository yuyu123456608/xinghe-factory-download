// 主菜单背景：Canvas 程序化绘制的俯视工厂流水线，缓慢运镜，不使用任何外部图片
// 画面语言参考 Factorio 主菜单：暗色钢板地面、橙色熔炉火光、传送带运矿、旋转齿轮与机械臂

let raf = 0;
let running = false;
let canvas = null;
let ctx = null;
let W = 0, H = 0, dpr = 1;

const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const TAU = Math.PI * 2;

// 场景按固定世界坐标绘制，与当前屏幕宽高无关；相机只在这个世界里取景。
// 之前底图按屏幕 W×H 绘制，手机横屏高度只有 ~390，导致 y=452/520/726 的三条传送带全被裁掉，只剩悬浮的矿石。
const WORLD_W = 1520, WORLD_H = 940;
const BELT_SPAN = 118, BELT_ITEM_COUNT = 14;

const BELTS = [
  { y: 452, dir: 1, speed: 0.16, items: ['iron', 'iron', 'copper', 'iron', 'coal', 'iron', 'copper', 'iron'] },
  { y: 520, dir: -1, speed: 0.13, items: ['copper', 'iron', 'iron', 'coal', 'copper', 'iron', 'iron', 'copper'] },
  { y: 726, dir: 1, speed: 0.19, items: ['iron', 'coal', 'iron', 'iron', 'copper', 'iron', 'coal', 'iron'] },
];

function resize() {
  if (!canvas) return;
  W = window.innerWidth || 1280; H = window.innerHeight || 720;
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(W * dpr));
  canvas.height = Math.max(1, Math.round(H * dpr));
  ctx = canvas.getContext('2d');
}

// 静态底图：钢板地面、拼接缝、管线与阴影，缓存在离屏画布上避免每帧重画
let base = null;
function buildBase() {
  base = document.createElement('canvas');
  const bs = Math.min(2, Math.max(1.5, dpr));
  base.width = Math.round(WORLD_W * bs); base.height = Math.round(WORLD_H * bs);
  const b = base.getContext('2d');
  b.setTransform(bs, 0, 0, bs, 0, 0);
  b.fillStyle = '#14181c'; b.fillRect(0, 0, WORLD_W, WORLD_H);
  // 大块钢板
  const tile = 96;
  for (let gy = 0; gy * tile < WORLD_H + tile; gy++) {
    for (let gx = 0; gx * tile < WORLD_W + tile; gx++) {
      const n = rnd(gx * 31.7 + gy * 17.3);
      b.fillStyle = n > 0.72 ? '#1a2025' : n > 0.36 ? '#171c21' : '#151a1e';
      b.fillRect(gx * tile + 1, gy * tile + 1, tile - 2, tile - 2);
      b.strokeStyle = 'rgba(0,0,0,.45)'; b.lineWidth = 2; b.strokeRect(gx * tile + 1, gy * tile + 1, tile - 2, tile - 2);
      if (n > 0.5) { b.fillStyle = 'rgba(255,255,255,.035)'; b.fillRect(gx * tile + 6, gy * tile + 6, tile - 12, 3); }
      // 铆钉
      for (const [ox, oy] of [[10, 10], [tile - 10, 10], [10, tile - 10], [tile - 10, tile - 10]]) {
        b.fillStyle = 'rgba(0,0,0,.4)'; b.beginPath(); b.arc(gx * tile + ox, gy * tile + oy, 2.2, 0, TAU); b.fill();
        b.fillStyle = 'rgba(150,165,175,.16)'; b.beginPath(); b.arc(gx * tile + ox - 0.7, gy * tile + oy - 0.7, 1.1, 0, TAU); b.fill();
      }
    }
  }
  // 远处暗色工业结构块（顶部管线区与最底部地面收边）
  b.fillStyle = 'rgba(8,10,12,.55)';
  b.fillRect(0, 0, WORLD_W, 120); b.fillRect(0, WORLD_H - 80, WORLD_W, 80);
  // 冷却管道
  for (let i = 0; i < 3; i++) {
    const py = 150 + i * 26 + 18;
    b.fillStyle = '#232a30'; b.fillRect(0, py, WORLD_W, 16);
    b.fillStyle = '#2d363d'; b.fillRect(0, py + 2, WORLD_W, 4);
    b.fillStyle = 'rgba(0,0,0,.5)'; b.fillRect(0, py + 13, WORLD_W, 4);
    for (let x = 40; x < WORLD_W; x += 170) { b.fillStyle = '#3a444c'; b.fillRect(x, py - 3, 12, 22); b.fillStyle = 'rgba(0,0,0,.4)'; b.fillRect(x + 9, py - 3, 3, 22); }
  }
  // 传送带底座
  for (const belt of BELTS) {
    const bh = 46;
    b.fillStyle = 'rgba(0,0,0,.5)'; b.fillRect(0, belt.y + bh - 8, WORLD_W, 14);
    b.fillStyle = '#1f252a'; b.fillRect(0, belt.y - 8, WORLD_W, bh + 12);
    b.fillStyle = '#30383f'; b.fillRect(0, belt.y - 6, WORLD_W, 6);
    b.fillStyle = '#3a4249'; b.fillRect(0, belt.y + bh + 1, WORLD_W, 5);
    b.fillStyle = '#0f1215'; b.fillRect(0, belt.y + 1, WORLD_W, bh - 2);
    for (let x = 0; x < WORLD_W + 36; x += 36) {
      b.fillStyle = 'rgba(255,255,255,.045)'; b.fillRect(x, belt.y + 3, 2, bh - 6);
      b.fillStyle = 'rgba(0,0,0,.55)'; b.fillRect(x + 2, belt.y + 3, 3, bh - 6);
    }
    // 两侧黄黑警示条（纯色块）
    for (let x = 0; x < WORLD_W + 28; x += 28) {
      b.fillStyle = (Math.floor(x / 28) % 2 === 0) ? '#7a6326' : '#25292c';
      b.fillRect(x, belt.y - 12, 28, 4);
      b.fillStyle = (Math.floor(x / 28) % 2 === 0) ? '#25292c' : '#7a6326';
      b.fillRect(x, belt.y + bh + 10, 28, 4);
    }
  }
  // 地面接缝
  b.strokeStyle = 'rgba(0,0,0,.38)'; b.lineWidth = 2;
  for (let y = 190; y < WORLD_H - 80; y += 150) { b.beginPath(); b.moveTo(0, y); b.lineTo(WORLD_W, y); b.stroke(); }
}

function beltX(itemIndex, belt, t) {
  const period = BELT_ITEM_COUNT * BELT_SPAN;
  const travel = (t * belt.speed * 38) % BELT_SPAN;
  let raw = itemIndex * BELT_SPAN + travel;
  if (belt.dir < 0) raw = -raw;
  let x = raw % period; if (x < 0) x += period;
  return x - BELT_SPAN;
}

function drawItem(c, x, y, kind) {
  const col = kind === 'iron' ? '#8fa7b8' : kind === 'copper' ? '#d98752' : '#2c3036';
  c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x - 11, y - 7, 26, 18);
  c.fillStyle = col; c.fillRect(x - 12, y - 9, 24, 15);
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x - 12, y - 9, 24, 3);
  c.fillStyle = 'rgba(0,0,0,.32)'; c.fillRect(x - 12, y + 3, 24, 3);
  c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1; c.strokeRect(x - 12, y - 9, 24, 15);
  if (kind === 'coal') { c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x - 6, y - 5, 5, 4); c.fillRect(x + 2, y - 1, 4, 3); }
}

function drawFurnace(c, x, y, t, i) {
  const pulse = 0.72 + 0.28 * Math.sin(t * 3.1 + i * 1.7);
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x - 44, y + 44, 104, 18);
  // 炉体
  c.fillStyle = '#2a3036'; c.fillRect(x - 46, y - 44, 92, 92);
  c.fillStyle = '#3b434a'; c.fillRect(x - 46, y - 44, 92, 12);
  c.fillStyle = '#1b2024'; c.fillRect(x - 40, y - 30, 80, 44);
  // 砖缝
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
  for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x - 40, y + k * 14 - 2); c.lineTo(x + 40, y + k * 14 - 2); c.stroke(); }
  // 炉口火光
  const g = c.createRadialGradient(x, y - 2, 2, x, y - 2, 64);
  g.addColorStop(0, `rgba(255,140,40,${0.5 * pulse})`); g.addColorStop(1, 'rgba(255,110,20,0)');
  c.fillStyle = g; c.fillRect(x - 66, y - 68, 132, 132);
  c.fillStyle = '#0c0d0e'; c.fillRect(x - 20, y - 14, 40, 26);
  c.fillStyle = `rgba(255,${Math.round(110 + 60 * pulse)},30,${0.92 * pulse})`; c.fillRect(x - 15, y - 9, 30, 16);
  c.fillStyle = `rgba(255,220,140,${0.85 * pulse})`; c.fillRect(x - 8, y - 4, 16, 7);
  // 烟囱
  c.fillStyle = '#343c43'; c.fillRect(x + 22, y - 62, 16, 26);
  c.fillStyle = '#12161a'; c.fillRect(x + 24, y - 64, 12, 4);
  // 螺丝
  for (const [ox, oy] of [[-38, -36], [38, -36], [-38, 38], [38, 38]]) { c.fillStyle = '#14181b'; c.fillRect(x + ox - 2, y + oy - 2, 5, 5); }
  // 烟雾
  for (let s = 0; s < 4; s++) {
    const ph = ((t * 0.22 + s * 0.25 + i * 0.13) % 1);
    c.fillStyle = `rgba(120,130,138,${0.22 * (1 - ph)})`;
    c.beginPath(); c.arc(x + 30 + Math.sin(ph * 5 + i) * 12 * ph, y - 66 - ph * 88, 5 + ph * 14, 0, TAU); c.fill();
  }
}

function drawAssembler(c, x, y, t, i) {
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x - 58, y + 50, 128, 20);
  c.fillStyle = '#262d33'; c.fillRect(x - 60, y - 54, 120, 108);
  c.fillStyle = '#39434b'; c.fillRect(x - 60, y - 54, 120, 14);
  c.fillStyle = '#14191d'; c.fillRect(x - 48, y - 34, 96, 72);
  // 状态灯
  const blink = (Math.sin(t * 4 + i * 2.1) > 0);
  c.fillStyle = blink ? '#ff8a2a' : '#5a3a18'; c.fillRect(x - 50, y - 48, 10, 6);
  c.fillStyle = '#3d4b55'; c.fillRect(x + 36, y - 48, 10, 6);
  // 旋转齿轮
  c.save(); c.translate(x - 12, y + 2);
  c.fillStyle = '#4c5a64'; c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill();
  c.fillStyle = '#1a2025'; c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.fill();
  for (let k = 0; k < 10; k++) {
    const a = t * (0.5 + i * 0.08) + k * TAU / 10;
    c.fillStyle = '#66757f'; c.fillRect(Math.cos(a) * 31 - 4, Math.sin(a) * 31 - 4, 8, 8);
  }
  c.restore();
  c.save(); c.translate(x + 26, y - 10);
  c.fillStyle = '#5a6a74'; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill();
  c.fillStyle = '#1a2025'; c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.fill();
  for (let k = 0; k < 8; k++) {
    const a = -t * (0.7 + i * 0.06) + k * TAU / 8;
    c.fillStyle = '#7b8c96'; c.fillRect(Math.cos(a) * 19 - 3, Math.sin(a) * 19 - 3, 6, 6);
  }
  c.restore();
  // 顶部通风口
  c.fillStyle = 'rgba(0,0,0,.45)'; for (let k = 0; k < 4; k++) c.fillRect(x + 38, y + 20 + k * 6, 14, 3);
}

function drawInserter(c, x, y, t, i, phase = 0) {
  const a = Math.sin(t * 2.4 + i * 1.9 + phase) * 0.85;
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(x + 3, y + 8, 18, 10, 0, 0, TAU); c.fill();
  c.fillStyle = '#3d464d'; c.beginPath(); c.ellipse(x, y, 15, 15, 0, 0, TAU); c.fill();
  c.fillStyle = '#20262b'; c.beginPath(); c.ellipse(x, y, 8, 8, 0, 0, TAU); c.fill();
  c.save(); c.translate(x, y); c.rotate(a);
  c.strokeStyle = '#8b9aa4'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(42, 0); c.stroke();
  c.fillStyle = '#c9d3d9'; c.fillRect(34, -9, 14, 18);
  c.fillStyle = '#5d6b74'; c.fillRect(38, -5, 6, 10);
  c.restore();
}

function drawRobot(c, x, y, t, i) {
  const fx = x + Math.sin(t * 0.5 + i * 1.3) * 70;
  const fy = y + Math.cos(t * 0.7 + i * 2.1) * 26;
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(fx + 8, fy + 44, 12, 5, 0, 0, TAU); c.fill();
  c.fillStyle = '#2f383f'; c.beginPath(); c.ellipse(fx, fy, 16, 11, 0, 0, TAU); c.fill();
  c.fillStyle = '#e08a2e'; c.beginPath(); c.arc(fx, fy - 2, 4, 0, TAU); c.fill();
  c.fillStyle = 'rgba(224,138,46,.25)'; c.beginPath(); c.arc(fx, fy - 2, 9 + Math.sin(t * 3 + i) * 2, 0, TAU); c.fill();
}

function draw(t) {
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // 缓慢运镜：放大并轻微平移；视野中心下移到工厂下部，确保第三排传送带在手机横屏和桌面端都完整露出
  const zoom = Math.max(W / 1500, H / 860) * 1.1;
  const panX = Math.sin(t * 0.035) * 34;
  const panY = Math.cos(t * 0.028) * 14;
  ctx.fillStyle = '#0c0f12'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(panX - 760, panY - 510);
  if (base) ctx.drawImage(base, 0, 0, WORLD_W, WORLD_H);
  // 传送带上的矿石（按世界宽度铺满三条传送带）
  for (const belt of BELTS) {
    for (let idx = 0; idx < BELT_ITEM_COUNT; idx++) {
      const kind = belt.items[idx % belt.items.length];
      const x = beltX(idx, belt, t);
      if (x > WORLD_W + 20 || x < -40) continue;
      drawItem(ctx, x, belt.y + 22, kind);
    }
  }
  // 熔炉阵列
  for (let i = 0; i < 4; i++) drawFurnace(ctx, 420 + i * 132, 330, t, i);
  // 组装机
  for (let i = 0; i < 2; i++) drawAssembler(ctx, 990 + i * 180, 326, t, i + 1);
  // 机械臂
  for (let i = 0; i < 6; i++) drawInserter(ctx, 400 + i * 136, 402, t, i, i > 2 ? 1.2 : 0);
  for (let i = 0; i < 4; i++) drawInserter(ctx, 600 + i * 160, 580, t, i + 6, 0.5);
  // 第二排组装机（下方）
  for (let i = 0; i < 3; i++) drawAssembler(ctx, 560 + i * 190, 668, t, i + 4);
  // 飞行物流机器人
  for (let i = 0; i < 5; i++) drawRobot(ctx, 340 + i * 260, 260 + (i % 2) * 40, t, i);
  // 蒸汽/热浪
  ctx.fillStyle = `rgba(255,140,50,${0.022 + 0.012 * Math.sin(t * 1.6)})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // 四周压暗，中央区域保留工厂，保证菜单文字可读
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.18, W * 0.5, H * 0.46, Math.max(W, H) * 0.72);
  vg.addColorStop(0, 'rgba(6,8,10,0.18)'); vg.addColorStop(0.55, 'rgba(6,8,10,0.52)'); vg.addColorStop(1, 'rgba(4,6,8,0.86)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function loop(now) {
  if (!running) return;
  const lobby = document.getElementById('lobby');
  const menu = document.getElementById('mainMenu');
  const visible = lobby && !lobby.classList.contains('hidden') && menu && !menu.classList.contains('hidden');
  if (visible && ctx) draw(now / 1000);
  raf = requestAnimationFrame(loop);
}

export function startMenuScene() {
  canvas = document.getElementById('menuBg');
  if (!canvas) return;
  if (!running) {
    resize();
    buildBase();
    running = true;
    window.addEventListener('resize', onResize);
    raf = requestAnimationFrame(loop);
  }
}

export function stopMenuScene() {
  running = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  window.removeEventListener('resize', onResize);
}

function onResize() {
  if (!running) return;
  resize(); buildBase();
}