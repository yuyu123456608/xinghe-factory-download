// 物品图标：全部用 Canvas 程序化绘制，不依赖外部图片素材
import { ITEMS } from '../shared/data.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, Math.round(r * f))); g = Math.max(0, Math.min(255, Math.round(g * f))); b = Math.max(0, Math.min(255, Math.round(b * f)));
  return `rgb(${r},${g},${b})`;
}

let _iconScratch = null;
// 像素风物品图标：先画到 24×24 低分辨率缓冲，再用最近邻放大，得到硬边像素块
export function drawItemIcon(canvas, itemId, size = 36) {
  if (!canvas) return;
  const item = ITEMS[itemId];
  if (!item) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = Math.round(size * dpr);
  if (canvas.width !== px || canvas.height !== px) { canvas.width = px; canvas.height = px; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, px, px);
  const ICON_PIX = 24;
  if (!_iconScratch) _iconScratch = document.createElement('canvas');
  const sc = _iconScratch;
  if (sc.width !== ICON_PIX || sc.height !== ICON_PIX) { sc.width = ICON_PIX; sc.height = ICON_PIX; }
  const sctx = sc.getContext('2d');
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.imageSmoothingEnabled = false;
  sctx.clearRect(0, 0, ICON_PIX, ICON_PIX);
  paintItemVector(sctx, item, itemId, ICON_PIX);
  ctx.drawImage(sc, 0, 0, ICON_PIX, ICON_PIX, 0, 0, px, px);
}
function paintItemVector(ctx, item, itemId, size) {
  const c = item.color, s = size, u = s / 32;
  ctx.save();
  ctx.translate(s / 2, s / 2);
  ctx.scale(u, u);
  // 背景底板
  const catBg = { raw: '#26303a', material: '#28323c', science: '#2a2f3e', ammo: '#332c25', tool: '#2f3339', building: '#272f38', fluid: '#222b34' }[item.cat] || '#28313a';
  rr(ctx, -15, -15, 30, 30, 6); ctx.fillStyle = catBg; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.stroke();
  const shape = item.shape;
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1.5;
  if (shape === 'ore') {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7 + 0.4, r = i === 0 ? 0 : 6.5;
      const x = Math.cos(a) * r * 0.8, y = Math.sin(a) * r * 0.65 + 1;
      ctx.beginPath(); ctx.moveTo(x - 4, y + 2.5); ctx.lineTo(x - 2, y - 3.5); ctx.lineTo(x + 2.5, y - 4); ctx.lineTo(x + 4.5, y + 0.5); ctx.lineTo(x + 1.5, y + 4); ctx.closePath();
      ctx.fillStyle = i === 0 ? c : shade(c, i % 2 ? 1.15 : 0.82); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.7; ctx.stroke();
    }
  } else if (shape === 'coal') {
    for (const [x, y, r] of [[-4, 2, 7], [5, -1, 6], [1, 6, 5], [-6, -4, 4]]) {
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + x; const rad = r * (0.82 + (k % 2) * 0.2); ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad * 0.85); } ctx.closePath(); ctx.fillStyle = shade(c, 1 + (x % 3) * 0.12); ctx.fill(); ctx.strokeStyle = 'rgba(160,190,220,.25)'; ctx.stroke();
    }
  } else if (shape === 'wood') {
    for (const [x, y, rot] of [[-6, 2, -0.2], [4, -3, 0.25], [3, 5, 0.05]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); rr(ctx, -8, -3, 16, 6, 3); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = shade(c, 0.65); ctx.stroke(); ctx.beginPath(); ctx.arc(7, 0, 3, 0, 6.28); ctx.fillStyle = '#d5b07d'; ctx.fill(); ctx.beginPath(); ctx.arc(7, 0, 1.3, 0, 6.28); ctx.strokeStyle = '#8d6438'; ctx.stroke(); ctx.restore();
    }
  } else if (shape === 'plate') {
    ctx.save(); ctx.rotate(-0.18);
    rr(ctx, -11, -8, 22, 16, 3); const g = ctx.createLinearGradient(-10, -8, 10, 8); g.addColorStop(0, shade(c, 1.25)); g.addColorStop(0.5, c); g.addColorStop(1, shade(c, 0.7)); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-8, -6, 12, 2);
    ctx.restore();
    ctx.beginPath(); ctx.arc(-8, -7, 1.4, 0, 6.28); ctx.arc(8, -7, 1.4, 0, 6.28); ctx.arc(-8, 7, 1.4, 0, 6.28); ctx.arc(8, 7, 1.4, 0, 6.28); ctx.fillStyle = 'rgba(30,40,50,.5)'; ctx.fill();
  } else if (shape === 'brick') {
    for (const [x, y] of [[-9, -8], [1, -8], [-4, 1], [6, 1], [-9, 10], [1, 10]]) { rr(ctx, x, y - 4, 9, 8, 1.5); ctx.fillStyle = shade(c, 0.9 + Math.abs(x % 3) * 0.06); ctx.fill(); ctx.strokeStyle = 'rgba(60,45,30,.5)'; ctx.lineWidth = 0.8; ctx.stroke(); }
  } else if (shape === 'gear') {
    const teeth = 8; ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * 6.283; const r = i % 2 ? 9 : 12; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); const g = ctx.createRadialGradient(-3, -4, 2, 0, 0, 12); g.addColorStop(0, shade(c, 1.35)); g.addColorStop(1, shade(c, 0.75)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, 6.28); ctx.fillStyle = '#1c242c'; ctx.fill(); ctx.strokeStyle = shade(c, 1.2); ctx.lineWidth = 1.4; ctx.stroke();
  } else if (shape === 'cable') {
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-3 + i * 3, 0, 8 - i * 1.3, 0.3, 5.6); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(-3, 0, 8, 0.7, 4.8); ctx.stroke();
  } else if (shape === 'circuit') {
    rr(ctx, -11, -10, 22, 20, 2.5); ctx.fillStyle = shade(c, 0.55); ctx.fill(); ctx.strokeStyle = shade(c, 1.2); ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(-2, -5); ctx.lineTo(-2, 1); ctx.lineTo(7, 1); ctx.moveTo(-7, 5); ctx.lineTo(1, 5); ctx.lineTo(1, -6); ctx.lineTo(7, -6); ctx.stroke();
    rr(ctx, -4, -3, 8, 7, 1); ctx.fillStyle = '#1b222a'; ctx.fill(); ctx.fillStyle = '#e3c45b'; for (const x of [-7, 2, 6]) for (const y of [-7, 6]) { ctx.beginPath(); ctx.arc(x, y, 1.2, 0, 6.28); ctx.fill(); }
  } else if (shape === 'flask') {
    ctx.beginPath(); ctx.moveTo(-4, -11); ctx.lineTo(4, -11); ctx.lineTo(4, -4); ctx.lineTo(11, 9); ctx.quadraticCurveTo(8, 12, 3, 10); ctx.lineTo(-3, 10); ctx.quadraticCurveTo(-8, 12, -11, 9); ctx.lineTo(-4, -4); ctx.closePath();
    ctx.fillStyle = 'rgba(210,230,245,.22)'; ctx.fill(); ctx.strokeStyle = 'rgba(230,245,255,.75)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.save(); ctx.clip(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-13, 3); ctx.quadraticCurveTo(-3, 0, 0, 3); ctx.quadraticCurveTo(5, 5, 13, 2); ctx.lineTo(13, 13); ctx.lineTo(-13, 13); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-8, 4, 2.5, 7); ctx.restore();
    rr(ctx, -5, -13, 10, 3.5, 1.2); ctx.fillStyle = shade(c, 1.25); ctx.fill();
  } else if (shape === 'ammo') {
    ctx.save(); ctx.rotate(0.25);
    for (const x of [-6, 0, 6]) { rr(ctx, x - 2.6, -3, 5.2, 13, 1.5); ctx.fillStyle = shade(c, 0.8); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 2.6, -3); ctx.quadraticCurveTo(x, -13, x + 2.6, -3); ctx.fillStyle = '#e2b85f'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - 1.5, -7, 1.2, 5); }
    ctx.restore();
  } else if (shape === 'pistol') {
    rr(ctx, -12, -8, 21, 8, 2.2); const pg = ctx.createLinearGradient(0, -8, 0, 0); pg.addColorStop(0, shade(c, 1.25)); pg.addColorStop(1, shade(c, 0.62)); ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); ctx.translate(3, -1); ctx.rotate(0.22); rr(ctx, -3.5, 0, 7, 12, 2); ctx.fillStyle = '#4a3c32'; ctx.fill(); ctx.strokeStyle = '#241d18'; ctx.lineWidth = 0.9; ctx.stroke(); ctx.restore();
    ctx.strokeStyle = shade(c, 0.5); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-1, 2, 4.5, 0.1, 2.3); ctx.stroke();
    rr(ctx, 7, -6.5, 6, 2.5, 1); ctx.fillStyle = '#d7e1e8'; ctx.fill();
  } else if (shape === 'belt') {
    rr(ctx, -13, -7, 26, 14, 4); ctx.fillStyle = '#2d333b'; ctx.fill(); ctx.strokeStyle = '#5f6a72'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 2; for (const x of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(x - 3, -3.5); ctx.lineTo(x, 0); ctx.lineTo(x - 3, 3.5); ctx.stroke(); }
    ctx.fillStyle = '#1a1f25'; for (const x of [-11, 11]) { ctx.beginPath(); ctx.arc(x, 0, 2, 0, 6.28); ctx.fill(); }
  } else if (shape === 'splitter') {
    rr(ctx, -13, -9, 26, 18, 4); ctx.fillStyle = '#30373f'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(0, 0); ctx.lineTo(8, -5); ctx.moveTo(0, 0); ctx.lineTo(8, 5); ctx.stroke();
  } else if (shape === 'inserter') {
    ctx.beginPath(); ctx.arc(-7, 6, 5.5, 0, 6.28); ctx.fillStyle = '#3a434c'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(3, -3); ctx.lineTo(10, -7); ctx.stroke();
    ctx.fillStyle = '#e2c45b'; ctx.beginPath(); ctx.arc(10, -7, 3, 0, 6.28); ctx.fill();
  } else if (shape === 'chest') {
    rr(ctx, -11, -7, 22, 16, 3); const g = ctx.createLinearGradient(0, -7, 0, 9); g.addColorStop(0, shade(c, 1.25)); g.addColorStop(1, shade(c, 0.7)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(c, 0.55); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -1); ctx.lineTo(11, -1); ctx.strokeStyle = shade(c, 0.5); ctx.stroke(); rr(ctx, -2.5, -3, 5, 6, 1.2); ctx.fillStyle = '#e0c05d'; ctx.fill();
  } else if (shape === 'pipe') {
    ctx.strokeStyle = '#4b545d'; ctx.lineWidth = 11; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-13, 5); ctx.lineTo(-13, -2); ctx.quadraticCurveTo(-13, -9, -5, -9); ctx.lineTo(13, -9); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-13, 5); ctx.lineTo(-13, -2); ctx.quadraticCurveTo(-13, -9, -5, -9); ctx.lineTo(13, -9); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-14.2, 2); ctx.lineTo(-14.2, -2); ctx.quadraticCurveTo(-14.2, -10.2, -5, -10.2); ctx.lineTo(12, -10.2); ctx.stroke();
    for (const x of [-13, 10]) { rr(ctx, x - 2, x < 0 ? 2 : -12, 4, 5, 1); ctx.fillStyle = '#7b8791'; ctx.fill(); }
  } else if (shape === 'tank') {
    rr(ctx, -9, -11, 18, 22, 5); const g = ctx.createLinearGradient(-9, 0, 9, 0); g.addColorStop(0, shade(c, 0.65)); g.addColorStop(0.45, shade(c, 1.3)); g.addColorStop(1, shade(c, 0.6)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(c, 0.5); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.strokeStyle = 'rgba(20,30,40,.35)'; ctx.lineWidth = 1; for (const y of [-5, 1, 6]) { ctx.beginPath(); ctx.moveTo(-8, y); ctx.lineTo(8, y); ctx.stroke(); }
  } else if (shape === 'pole') {
    ctx.strokeStyle = '#5c4a38'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -7); ctx.stroke();
    ctx.strokeStyle = '#8c9aa5'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-9, -7); ctx.lineTo(9, -7); ctx.moveTo(-6, -2); ctx.lineTo(6, -2); ctx.stroke();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(-9, -7, 2, 0, 6.28); ctx.arc(9, -7, 2, 0, 6.28); ctx.fill();
  } else if (shape === 'furnace') {
    rr(ctx, -11, -8, 22, 19, 3); const g = ctx.createLinearGradient(0, -8, 0, 11); g.addColorStop(0, shade(c, 1.25)); g.addColorStop(1, shade(c, 0.7)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1.3; ctx.stroke();
    rr(ctx, -5, 0, 10, 8, 2); ctx.fillStyle = '#1a1715'; ctx.fill(); const fg = ctx.createRadialGradient(0, 5, 0, 0, 5, 6); fg.addColorStop(0, '#ffe58a'); fg.addColorStop(0.5, '#ff9a3d'); fg.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = fg; ctx.fill();
    rr(ctx, 4, -15, 4, 8, 1); ctx.fillStyle = shade(c, 0.55); ctx.fill();
  } else if (shape === 'assembler') {
    rr(ctx, -11, -9, 22, 20, 3); const g = ctx.createLinearGradient(0, -9, 0, 11); g.addColorStop(0, shade(c, 1.2)); g.addColorStop(1, shade(c, 0.7)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(c, 0.5); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.strokeStyle = '#d6bf62'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 2, 5, 0, 5); ctx.stroke(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 5, 2 + Math.sin(a) * 5); ctx.lineTo(Math.cos(a) * 7.5, 2 + Math.sin(a) * 7.5); ctx.stroke(); }
    rr(ctx, -8, -7, 16, 3, 1); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fill();
  } else if (shape === 'drill') {
    rr(ctx, -11, -9, 22, 19, 3); ctx.fillStyle = shade(c, 0.95); ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 2); ctx.lineTo(0, 8); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fillStyle = '#d8dee3'; ctx.fill(); ctx.strokeStyle = '#5c6770'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(3, 2); ctx.moveTo(0, -1); ctx.lineTo(0, 5); ctx.strokeStyle = '#6a747d'; ctx.stroke();
  } else if (shape === 'pumpjack') {
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, 11); ctx.lineTo(-2, -5); ctx.lineTo(10, -9); ctx.stroke();
    ctx.fillStyle = '#5d6872'; ctx.beginPath(); ctx.arc(-2, -5, 3, 0, 6.28); ctx.fill(); rr(ctx, -12, 6, 15, 6, 2); ctx.fillStyle = shade(c, 0.7); ctx.fill();
  } else if (shape === 'refinery' || shape === 'chemical') {
    for (const [x, h, r] of [[-6, 13, 5], [3, 18, 4], [9, 10, 3.5]]) { rr(ctx, x - r, 12 - h, r * 2, h, r); const g = ctx.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0, shade(c, 0.65)); g.addColorStop(0.5, shade(c, 1.3)); g.addColorStop(1, shade(c, 0.6)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1; ctx.stroke(); }
    ctx.strokeStyle = '#c7d0d7'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-2, 1); ctx.lineTo(9, 1); ctx.stroke(); if (shape === 'chemical') { ctx.beginPath(); ctx.arc(3, 3, 4, 0, 6.28); ctx.fillStyle = '#b86be0'; ctx.fill(); }
  } else if (shape === 'engine' || shape === 'boiler') {
    rr(ctx, -10, -8, 20, 17, 4); ctx.fillStyle = shade(c, 0.9); ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#313941'; for (const x of [-5, 0, 5]) { rr(ctx, x - 1.2, -5, 2.4, 11, 1); ctx.fill(); }
    ctx.beginPath(); ctx.arc(-7, -8, 3.5, 0, 6.28); ctx.fillStyle = '#aab5bd'; ctx.fill();
    if (shape === 'boiler') { ctx.beginPath(); ctx.arc(3, 5, 5, 0, 6.28); ctx.fillStyle = 'rgba(255,150,50,.75)'; ctx.fill(); }
  } else if (shape === 'solar') {
    ctx.save(); ctx.rotate(-0.2); rr(ctx, -11, -9, 22, 18, 2); const g = ctx.createLinearGradient(-11, -9, 11, 9); g.addColorStop(0, '#6ea7e8'); g.addColorStop(1, '#234f91'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#bcd5f2'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; for (const x of [-4, 3]) { ctx.beginPath(); ctx.moveTo(x, -9); ctx.lineTo(x, 9); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke(); ctx.restore();
  } else if (shape === 'battery') {
    rr(ctx, -8, -9, 16, 19, 3); ctx.fillStyle = '#343b3e'; ctx.fill(); ctx.strokeStyle = '#89949c'; ctx.lineWidth = 1.3; ctx.stroke(); rr(ctx, -3, -12, 6, 3, 1); ctx.fillStyle = '#9ca7ae'; ctx.fill();
    for (let i = 0; i < 3; i++) { rr(ctx, -5.5, 6 - i * 5, 11, 3.6, 1); ctx.fillStyle = i === 2 ? '#e1cf5c' : '#c2b74e'; ctx.fill(); }
  } else if (shape === 'lab') {
    rr(ctx, -11, -6, 22, 17, 4); ctx.fillStyle = shade(c, 0.8); ctx.fill(); ctx.strokeStyle = shade(c, 1.25); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 1, 6, 0, 6.28); const g = ctx.createRadialGradient(-2, -2, 1, 0, 1, 6); g.addColorStop(0, '#d9f4ff'); g.addColorStop(1, '#4f9fe0'); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#d0d9df'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 1, 7.5, 0.4, 2.8); ctx.stroke();
  } else if (shape === 'roboport') {
    ctx.beginPath(); ctx.arc(0, 3, 11, 0, 6.28); ctx.fillStyle = shade(c, 0.7); ctx.fill(); ctx.strokeStyle = shade(c, 1.25); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 2, 6, 3.14, 6.283); ctx.fillStyle = '#66c8ff'; ctx.fill(); ctx.fillStyle = '#262e35'; ctx.fillRect(-9, 9, 18, 3); ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(0, -6, 2.2, 0, 6.28); ctx.fill();
  } else if (shape === 'turret') {
    ctx.beginPath(); ctx.arc(0, 3, 9, 0, 6.28); ctx.fillStyle = shade(c, 0.8); ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1.3; ctx.stroke();
    rr(ctx, -2, -12, 4, 13, 1.5); ctx.fillStyle = '#535d65'; ctx.fill(); rr(ctx, -7, -2, 14, 7, 2); ctx.fillStyle = shade(c, 1.15); ctx.fill(); ctx.beginPath(); ctx.arc(0, -9, 1.6, 0, 6.28); ctx.fillStyle = '#ffd36b'; ctx.fill();
  } else if (shape === 'wall') {
    for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) { const x = -11 + col * 11 + (row % 2 ? 2 : 0); rr(ctx, x, -9 + row * 6.5, 10, 5.5, 1); ctx.fillStyle = shade(c, 0.9 + ((row + col) % 2) * 0.18); ctx.fill(); ctx.strokeStyle = 'rgba(55,45,30,.55)'; ctx.lineWidth = 0.8; ctx.stroke(); }
  } else if (shape === 'rail') {
    ctx.strokeStyle = '#785a3c'; ctx.lineWidth = 2.2; for (let y = -9; y <= 9; y += 5) { ctx.beginPath(); ctx.moveTo(-10, y); ctx.lineTo(10, y); ctx.stroke(); }
    ctx.strokeStyle = '#aab4bd'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-5, -12); ctx.lineTo(-5, 12); ctx.moveTo(5, -12); ctx.lineTo(5, 12); ctx.stroke();
  } else if (shape === 'station') {
    rr(ctx, -11, -8, 22, 17, 2); ctx.fillStyle = shade(c, 0.75); ctx.fill(); ctx.strokeStyle = '#f2d27a'; ctx.lineWidth = 1.2; ctx.stroke(); rr(ctx, -9, -11, 18, 5, 2); ctx.fillStyle = c; ctx.fill(); ctx.fillStyle = '#e8eef2'; ctx.fillRect(-5, -1, 10, 2.2); ctx.fillRect(-1, 2, 2.2, 5);
  } else if (shape === 'rail' || shape === 'train') {
    rr(ctx, -11, -7, 22, 14, 5); const g = ctx.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, shade(c, 1.25)); g.addColorStop(1, shade(c, 0.65)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1.3; ctx.stroke(); rr(ctx, -5, -4, 9, 8, 2); ctx.fillStyle = '#262e36'; ctx.fill(); ctx.beginPath(); ctx.arc(7, 0, 2.5, 0, 6.28); ctx.fillStyle = '#ffe9a3'; ctx.fill(); ctx.fillStyle = '#3a3f45'; ctx.beginPath(); ctx.arc(-6, -4, 3, 0, 6.28); ctx.arc(4, -4, 3, 0, 6.28); ctx.fill();
  } else if (shape === 'combinator') {
    rr(ctx, -10, -9, 20, 18, 3); ctx.fillStyle = shade(c, 0.7); ctx.fill(); ctx.strokeStyle = shade(c, 1.3); ctx.lineWidth = 1.3; ctx.stroke();
    for (const [x, y, col] of [[-4, -3, '#ff6b5a'], [4, -3, '#66d67a'], [-4, 4, '#e6ca58'], [4, 4, '#5aa9e6']]) { ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.28); ctx.fillStyle = col; ctx.fill(); }
  } else if (shape === 'lamp') {
    ctx.strokeStyle = '#7b8790'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 1); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -4, 7, 0, 6.28); const g = ctx.createRadialGradient(-2, -6, 1, 0, -4, 7); g.addColorStop(0, '#fff8ce'); g.addColorStop(1, c); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(c, 0.55); ctx.lineWidth = 1.2; ctx.stroke();
  } else if (shape === 'silo') {
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(5, -2); ctx.lineTo(5, 10); ctx.lineTo(-5, 10); ctx.lineTo(-5, -2); ctx.closePath(); const g = ctx.createLinearGradient(-5, 0, 5, 0); g.addColorStop(0, '#c4ced6'); g.addColorStop(0.5, '#f0f4f7'); g.addColorStop(1, '#8d9aa4'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#5d6b75'; ctx.lineWidth = 1; ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 10); ctx.moveTo(-5, -2); ctx.lineTo(5, -2); ctx.strokeStyle = '#63727d'; ctx.stroke(); ctx.fillStyle = '#ff9f4a'; ctx.beginPath(); ctx.moveTo(-3, 10); ctx.quadraticCurveTo(0, 4, 3, 10); ctx.fill();
  } else if (shape === 'frame') {
    ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(10, -8); ctx.lineTo(8, 9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.moveTo(-10, -8); ctx.lineTo(8, 9); ctx.moveTo(10, -8); ctx.lineTo(-8, 9); ctx.stroke(); ctx.fillStyle = shade(c, 0.7); for (const [x, y] of [[-10, -8], [10, -8], [-8, 9], [8, 9]]) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.28); ctx.fill(); }
  } else if (shape === 'fuel') {
    rr(ctx, -8, -10, 16, 20, 4); const g = ctx.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, shade(c, 0.65)); g.addColorStop(0.5, shade(c, 1.25)); g.addColorStop(1, shade(c, 0.6)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#1f252b'; ctx.lineWidth = 1.3; ctx.stroke(); rr(ctx, -3, -13, 6, 4, 1.2); ctx.fillStyle = '#aab4bb'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-5, -6, 2.5, 12);
  } else if (shape === 'powder') {
    ctx.beginPath(); ctx.moveTo(-9, 8); ctx.quadraticCurveTo(-11, -3, 0, -6); ctx.quadraticCurveTo(11, -3, 9, 8); ctx.closePath(); ctx.fillStyle = shade(c, 0.8); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -6, 5, 2.2, 0, 0, 6.28); ctx.fillStyle = c; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; for (const [x, y] of [[-4, 2], [2, 4], [4, -1]]) { ctx.beginPath(); ctx.arc(x, y, 1, 0, 6.28); ctx.fill(); }
  } else if (shape === 'bar') {
    ctx.save(); ctx.rotate(-0.3); rr(ctx, -11, -5, 22, 8, 3); const g = ctx.createLinearGradient(0, -5, 0, 3); g.addColorStop(0, '#ffffff'); g.addColorStop(1, shade(c, 0.8)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#8d979e'; ctx.lineWidth = 1; ctx.stroke(); rr(ctx, -7, 3, 22, 6, 3); ctx.fillStyle = shade(c, 0.92); ctx.fill(); ctx.stroke(); ctx.restore();
  } else if (shape === 'radar') {
    ctx.strokeStyle = '#8d99a2'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -2); ctx.stroke(); ctx.save(); ctx.translate(0, -5); ctx.rotate(-0.45); ctx.beginPath(); ctx.ellipse(0, 0, 11, 4, 0, 0, 6.28); ctx.fillStyle = shade(c, 1.1); ctx.fill(); ctx.strokeStyle = '#e7eef3'; ctx.lineWidth = 1.3; ctx.stroke(); ctx.restore();
  } else if (shape === 'fluid') {
    rr(ctx, -9, -10, 18, 21, 5); const fg2 = ctx.createLinearGradient(-9, 0, 9, 0); fg2.addColorStop(0, shade(c, 0.6)); fg2.addColorStop(0.45, shade(c, 1.25)); fg2.addColorStop(1, shade(c, 0.55)); ctx.fillStyle = fg2; ctx.fill(); ctx.strokeStyle = 'rgba(20,28,36,.65)'; ctx.lineWidth = 1.2; ctx.stroke();
    rr(ctx, -4, -13, 8, 4, 1.5); ctx.fillStyle = '#9aa7b0'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-5, -6, 2.5, 12); rr(ctx, -5, -1, 10, 5, 1); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fill();
  } else if (shape === 'gun') {
    rr(ctx, -13, -4, 24, 6, 1.6); ctx.fillStyle = shade(c, 0.9); ctx.fill(); ctx.strokeStyle = shade(c, 0.4); ctx.lineWidth = 1; ctx.stroke();
    rr(ctx, 9, -2.5, 5, 3, 1); ctx.fillStyle = '#6d7881'; ctx.fill();
    ctx.save(); ctx.translate(-3, 2); ctx.rotate(0.28); rr(ctx, -2.5, 0, 5, 10, 1.5); ctx.fillStyle = '#4b3d33'; ctx.fill(); ctx.restore();
    rr(ctx, -7, 2, 7, 4, 1); ctx.fillStyle = '#59636c'; ctx.fill();
    ctx.strokeStyle = '#8e9aa3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(-10, -8); ctx.stroke();
  } else if (shape === 'armor') {
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-3, -12); ctx.lineTo(0, -9.5); ctx.lineTo(3, -12); ctx.lineTo(8, -10); ctx.lineTo(10, 2); ctx.lineTo(5, 11); ctx.lineTo(-5, 11); ctx.lineTo(-10, 2); ctx.closePath();
    const ag = ctx.createLinearGradient(0, -12, 0, 11); ag.addColorStop(0, shade(c, 1.3)); ag.addColorStop(1, shade(c, 0.65)); ctx.fillStyle = ag; ctx.fill(); ctx.strokeStyle = shade(c, 0.4); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 10); ctx.moveTo(-8, 1); ctx.lineTo(-2, 1); ctx.moveTo(8, 1); ctx.lineTo(2, 1); ctx.stroke();
    rr(ctx, -4, 4, 8, 4, 1); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill();
  } else if (shape === 'module') {
    rr(ctx, -10, -10, 20, 20, 3); ctx.fillStyle = '#243038'; ctx.fill(); ctx.strokeStyle = '#8fa3b0'; ctx.lineWidth = 1.2; ctx.stroke();
    for (let k = 0; k < 4; k++) { ctx.fillStyle = '#d8c56a'; const px = [-9, 7][k % 2], py = [-9, 7][Math.floor(k / 2)]; ctx.fillRect(px, py, 2.4, 2.4); }
    rr(ctx, -6, -6, 12, 12, 2.5); const mg = ctx.createRadialGradient(-2, -3, 1, 0, 0, 7); mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.35, c); mg.addColorStop(1, shade(c, 0.45)); ctx.fillStyle = mg; ctx.fill(); ctx.strokeStyle = shade(c, 0.6); ctx.stroke();
  } else if (shape === 'robot') {
    rr(ctx, -8, -7, 16, 11, 4); const rg = ctx.createLinearGradient(0, -7, 0, 4); rg.addColorStop(0, shade(c, 1.3)); rg.addColorStop(1, shade(c, 0.65)); ctx.fillStyle = rg; ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#8fd8ff'; ctx.beginPath(); ctx.arc(-3, -2, 1.8, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#7c8993'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-13, -7); ctx.moveTo(8, -4); ctx.lineTo(13, -7); ctx.stroke();
    ctx.fillStyle = '#a9b4bc'; ctx.beginPath(); ctx.arc(-13, -7, 2, 0, 6.28); ctx.arc(13, -7, 2, 0, 6.28); ctx.fill();
    rr(ctx, -3, 4, 6, 5, 1.5); ctx.fillStyle = '#48545d'; ctx.fill(); ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, 9.5, 1.6, 0, 6.28); ctx.fill();
  } else if (shape === 'beacon') {
    ctx.beginPath(); ctx.moveTo(-7, 12); ctx.lineTo(-2, -6); ctx.lineTo(2, -6); ctx.lineTo(7, 12); ctx.closePath(); ctx.fillStyle = shade(c, 0.8); ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -8, 4, 0, 6.28); ctx.fillStyle = '#ffd36a'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(0, -8, 8, -2.4, -0.75); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -8, 11.5, -2.2, -0.95); ctx.stroke();
    rr(ctx, -5, 8, 10, 4, 1); ctx.fillStyle = '#3c464e'; ctx.fill();
  } else if (shape === 'reactor') {
    ctx.beginPath(); ctx.arc(0, 2, 11, 0, 6.28); const rg2 = ctx.createRadialGradient(-3, -2, 2, 0, 2, 12); rg2.addColorStop(0, shade(c, 1.4)); rg2.addColorStop(0.6, c); rg2.addColorStop(1, shade(c, 0.4)); ctx.fillStyle = rg2; ctx.fill(); ctx.strokeStyle = '#1c262e'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 2, 6, 0, 6.28); ctx.stroke();
    ctx.fillStyle = '#7ff0b0'; ctx.beginPath(); ctx.arc(0, 2, 2.6, 0, 6.28); ctx.fill(); ctx.fillStyle = '#3c4a54'; ctx.fillRect(-8, 12, 16, 3);
  } else if (shape === 'centrifuge') {
    ctx.beginPath(); ctx.ellipse(0, 1, 12, 10, 0, 0, 6.28); ctx.fillStyle = shade(c, 0.7); ctx.fill(); ctx.strokeStyle = shade(c, 1.25); ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 1, 7, 6, 0, 0, 6.28); ctx.fillStyle = '#232d35'; ctx.fill(); ctx.strokeStyle = '#9fe6c4'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = c; for (let k = 0; k < 3; k++) { const a = k * 2.094; ctx.beginPath(); ctx.arc(Math.cos(a) * 4.5, 1 + Math.sin(a) * 3.8, 1.6, 0, 6.28); ctx.fill(); }
    rr(ctx, -12, 10, 24, 4, 2); ctx.fillStyle = '#4a5863'; ctx.fill();
  } else if (shape === 'vehicle') {
    ctx.save(); ctx.rotate(-0.12); rr(ctx, -12, -5, 24, 10, 3); ctx.fillStyle = shade(c, 0.85); ctx.fill(); ctx.strokeStyle = shade(c, 0.4); ctx.lineWidth = 1.2; ctx.stroke();
    rr(ctx, -6, -9, 11, 6, 2); ctx.fillStyle = '#31414d'; ctx.fill(); ctx.fillStyle = '#7fb6d8'; ctx.fillRect(-4, -8, 7, 3.5);
    ctx.fillStyle = '#1e252b'; for (const x of [-7, 7]) { ctx.beginPath(); ctx.arc(x, 5, 3.6, 0, 6.28); ctx.fill(); ctx.fillStyle = '#8a969f'; ctx.beginPath(); ctx.arc(x, 5, 1.5, 0, 6.28); ctx.fill(); ctx.fillStyle = '#1e252b'; }
    ctx.restore();
  } else if (shape === 'train') {
    ctx.save(); ctx.rotate(-0.2); rr(ctx, -13, -6, 26, 12, 3); const tg = ctx.createLinearGradient(0, -6, 0, 6); tg.addColorStop(0, shade(c, 1.35)); tg.addColorStop(1, shade(c, 0.65)); ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = shade(c, 0.4); ctx.lineWidth = 1.2; ctx.stroke();
    rr(ctx, 3, -4, 7, 5, 1.2); ctx.fillStyle = '#28343d'; ctx.fill(); rr(ctx, -10, -4, 8, 8, 1.5); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
    ctx.fillStyle = '#20272d'; for (const x of [-7, -1, 6]) { ctx.beginPath(); ctx.arc(x, 6, 2.4, 0, 6.28); ctx.fill(); }
    ctx.restore();
  } else if (shape === 'signal') {
    rr(ctx, -3, -2, 6, 14, 2); ctx.fillStyle = '#59656e'; ctx.fill();
    rr(ctx, -7, -12, 14, 12, 4); ctx.fillStyle = '#242d34'; ctx.fill(); ctx.strokeStyle = '#8895a0'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -8.5, 2.4, 0, 6.28); ctx.fillStyle = '#ff5c4a'; ctx.fill(); ctx.beginPath(); ctx.arc(0, -4, 2.4, 0, 6.28); ctx.fillStyle = '#5fe07a'; ctx.fill();
    ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.arc(0, 11, 2, 0, 6.28); ctx.fill();
  } else if (shape === 'tile') {
    for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) { rr(ctx, -12 + col * 8.2, -12 + r * 8.2, 7.2, 7.2, 1); ctx.fillStyle = shade(c, 0.85 + ((r + col) % 2) * 0.22); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 0.7; ctx.stroke(); }
  } else if (shape === 'mine') {
    ctx.beginPath(); ctx.ellipse(0, 4, 11, 6, 0, 0, 6.28); ctx.fillStyle = shade(c, 0.75); ctx.fill(); ctx.strokeStyle = shade(c, 0.4); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = shade(c, 1.2); ctx.beginPath(); ctx.ellipse(0, 1, 7, 3.5, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#d6dee4'; ctx.lineWidth = 1.8; for (const a of [-2.3, -1.57, -0.85]) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * 4, 1 + Math.sin(a) * 4); ctx.lineTo(Math.cos(a) * 9, 1 + Math.sin(a) * 9); ctx.stroke(); }
    ctx.fillStyle = '#ff6a5a'; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, 6.28); ctx.fill();
  } else if (shape === 'part') {
    const kind = itemId.replace(/^(advanced-|low-density-|processing-|electric-|engine-|flying-robot-|rocket-|satellite-|space-|uranium-|iron-|copper-|steel-|battery-|speed-|productivity-|efficiency-|utility-|logistic-|construction-|raw-|empty-|solid-|nuclear-|heat-|boiler-|steam-|pipe-|transport-belt|underground-belt|splitter|inserter|fast-|stack-|long-handed-|burner-|lab|radar|lamp|solar-|accumulator|gun-turret|laser-turret|flamethrower-turret|artillery-turret|stone-wall|gate|beacon|roboport|rocket-silo|land-mine|locomotive|cargo-wagon|fluid-wagon|artillery-wagon|car|tank|spidertron|item-|assembling-machine-|oil-refinery|chemical-plant|centrifuge|electric-furnace|steel-furnace|stone-furnace|offshore-pump|pumpjack|oil-|mining-drill|electric-mining-drill|big-mining-drill|boiler|steam-engine|steam-turbine|nuclear-reactor|heat-exchanger|heat-pipe|pipe|pipe-to-ground|small-electric-pole|medium-electric-pole|big-electric-pole|substation|wooden-chest|iron-chest|steel-chest|logistic-chest-|storage-chest|buffer-chest|requester-chest|active-provider-chest|passive-provider-chest|constant-combinator|arithmetic-combinator|decider-combinator|comparator|programmable-speaker|power-switch|display-panel|selector-combinator|red-wire|green-wire|copper-cable|electronic-circuit|advanced-circuit|processing-unit|rocket-control-unit|rocket-part|satellite|space-science-pack|automation-science-pack|logistic-science-pack|military-science-pack|chemical-science-pack|production-science-pack|utility-science-pack|stone-brick|concrete|hazard-concrete|refined-concrete|refined-hazard-concrete|landfill|iron-ore|copper-ore|coal|stone|uranium-ore|crude-oil|water|steam|petroleum-gas|light-oil|heavy-oil|lubricant|sulfuric-acid|iron-plate|copper-plate|steel-plate|iron-gear-wheel|copper-cable|iron-stick|stone-brick|plastic-bar|sulfur|explosives|battery|low-density-structure|rocket-fuel|nuclear-fuel|uranium-235|uranium-238|depleted-uranium-fuel-cell|uranium-fuel-cell|used-up-uranium-fuel-cell|wood|raw-fish|repair-pack|firearm-magazine|piercing-rounds-magazine|uranium-rounds-magazine|shotgun-shell|piercing-shotgun-shell|cannon-shell|explosive-cannon-shell|uranium-cannon-shell|explosive-uranium-cannon-shell|rocket|explosive-rocket|atomic-bomb|flamethrower-ammo|artillery-shell|grenade|cluster-grenade|poison-capsule|slowdown-capsule|defender-capsule|destroyer-capsule|distractor-capsule|cliff-explosives|discharge-defense-remote|artillery-targeting-remote|light-armor|heavy-armor|modular-armor|power-armor|power-armor-mk2|pistol|submachine-gun|shotgun|combat-shotgun|rocket-launcher|flamethrower|speed-module|speed-module-2|speed-module-3|productivity-module|productivity-module-2|productivity-module-3|efficiency-module|efficiency-module-2|efficiency-module-3|logistic-robot|construction-robot)/, '');
    rr(ctx, -9, -9, 18, 18, 3); const pg2 = ctx.createLinearGradient(0, -9, 0, 9); pg2.addColorStop(0, shade(c, 1.35)); pg2.addColorStop(1, shade(c, 0.6)); ctx.fillStyle = pg2; ctx.fill(); ctx.strokeStyle = shade(c, 0.42); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; for (const [x, y] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.28); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.28); ctx.fillStyle = '#1f2a33'; ctx.fill(); ctx.strokeStyle = shade(c, 1.4); ctx.lineWidth = 1.2; ctx.stroke();
  } else {
    // 通用建筑：箱子/立方体
    rr(ctx, -10, -9, 20, 18, 3); const g = ctx.createLinearGradient(0, -9, 0, 9); g.addColorStop(0, shade(c, 1.25)); g.addColorStop(1, shade(c, 0.68)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(c, 0.45); ctx.lineWidth = 1.3; ctx.stroke(); rr(ctx, -6, -6, 12, 5, 1); ctx.fillStyle = 'rgba(255,255,255,.24)'; ctx.fill();
  }
  ctx.restore();
}


export function itemIconHTML(itemId, size = 36, extra = '') {
  const item = ITEMS[itemId];
  return `<span class="item-icon-wrap ${extra}" title="${item?.name || itemId}"><canvas class="item-icon" data-item="${itemId}" data-size="${size}" style="width:${size}px;height:${size}px"></canvas></span>`;
}
export function hydrateIcons(root = document) {
  root.querySelectorAll('canvas.item-icon[data-item]').forEach(c => {
    if (c._drawnItem === c.dataset.item && c._drawnSize === c.dataset.size) return;
    drawItemIcon(c, c.dataset.item, Number(c.dataset.size) || 36);
    c._drawnItem = c.dataset.item; c._drawnSize = c.dataset.size;
  });
}
export { rr as roundRect, shade };
