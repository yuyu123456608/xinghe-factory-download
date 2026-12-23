// 《星核工厂》高细节 2D 工业方块：锅炉 / 换热器 / 蒸汽机 / 蒸汽涡轮机
// 坐标系为占格单元（0..w, 0..h），由 drawHdBoiler / drawHdEngine 完成与游戏单格坐标系的换算。
import { ITEMS } from '../shared/data.js';

const TAU = Math.PI * 2;
const INK = '#0a1016';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function shade(hex, f) {
  const h = String(hex || '#8d9ba7').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = Math.round(clamp(r * f, 0, 255)); g = Math.round(clamp(g * f, 0, 255)); b = Math.round(clamp(b * f, 0, 255));
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function lg(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) g.addColorStop(o, c); return g; }
function rg(ctx, x0, y0, r0, x1, y1, r1, stops) { const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1); for (const [o, c] of stops) g.addColorStop(o, c); return g; }
function shadow(ctx, cx, cy, rx, ry, a = 0.28) {
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${a * 0.6})`; ctx.beginPath(); ctx.ellipse(cx + rx * 0.05, cy + ry * 0.08, rx * 1.06, ry * 1.04, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
function body(ctx, x, y, w, h, r, base, o = {}) {
  const g = lg(ctx, x, y, x + w, y + h, [[0, shade(base, 1.3)], [.3, shade(base, 1.08)], [.68, base], [1, shade(base, .58)]]);
  rr(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = o.stroke || INK; ctx.lineWidth = o.lw || 0.05; ctx.stroke();
  if (o.hi !== false) {
    ctx.save(); rr(ctx, x + .06, y + .06, w - .12, h - .12, Math.max(.02, r - .05));
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 0.024; ctx.stroke(); ctx.restore();
  }
}
function plate(ctx, x, y, w, h, r, base, lw = 0.035) {
  body(ctx, x, y, w, h, r, base, { lw, hi: false });
  ctx.save(); rr(ctx, x + .035, y + .035, w - .07, h - .07, Math.max(.01, r - .03)); ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = .018; ctx.stroke(); ctx.restore();
}
function bolt(ctx, x, y, s = 0.03, c = '#c6d2db') {
  ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fillStyle = '#131b22'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, s * .64, 0, TAU); ctx.fillStyle = c; ctx.fill();
  ctx.beginPath(); ctx.arc(x - s * .18, y - s * .2, s * .26, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
}
function bolts(ctx, x, y, w, h, i = 0.1, s = 0.03) { for (const [px, py] of [[x + i, y + i], [x + w - i, y + i], [x + i, y + h - i], [x + w - i, y + h - i]]) bolt(ctx, px, py, s); }
function vents(ctx, x, y, w, h, n, vertical = false, base = '#12181e') {
  ctx.save();
  if (vertical) {
    for (let k = 0; k < n; k++) { const xx = x + k * w / n; rr(ctx, xx, y, w / n * .48, h, .02); ctx.fillStyle = base; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(xx + w / n * .5, y, .015, h); }
  } else {
    for (let k = 0; k < n; k++) { const yy = y + k * h / n; rr(ctx, x, yy, w, h / n * .48, .02); ctx.fillStyle = base; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(x, yy + h / n * .5, w, .015); }
  }
  ctx.restore();
}
function hazard(ctx, x, y, w, h, c1 = '#d6ab3d', c2 = '#1a2127', step = .13, r = 0.04) {
  ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip();
  ctx.fillStyle = c2; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = c1;
  const span = w + h;
  for (let k = -span; k < span; k += step * 2) {
    ctx.beginPath(); ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + step, y + h); ctx.lineTo(x + k + step + h, y); ctx.lineTo(x + k + h, y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  rr(ctx, x, y, w, h, r); ctx.strokeStyle = INK; ctx.lineWidth = .028; ctx.stroke();
}
function led(ctx, x, y, r, col, glow = true) {
  if (glow) { ctx.save(); ctx.fillStyle = rgba(col, .28); ctx.beginPath(); ctx.arc(x, y, r * 2.3, 0, TAU); ctx.fill(); ctx.restore(); }
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .018; ctx.stroke();
  ctx.beginPath(); ctx.arc(x - r * .25, y - r * .28, r * .32, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
}
function rgba(hex, a) {
  const h = String(hex || '#8d9ba7').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function gauge(ctx, x, y, r, needle = 0.5) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, TAU); ctx.fillStyle = '#1b2229'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = '#d7dfe3'; ctx.fill(); ctx.strokeStyle = '#36414a'; ctx.lineWidth = r * .12; ctx.stroke();
  ctx.strokeStyle = '#59666f'; ctx.lineWidth = r * .06;
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * .68, y + Math.sin(a) * r * .68); ctx.lineTo(x + Math.cos(a) * r * .86, y + Math.sin(a) * r * .86); ctx.stroke(); }
  const a = -1.9 + needle * 2.8;
  ctx.strokeStyle = '#c64b38'; ctx.lineWidth = r * .13; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * .6, y + Math.sin(a) * r * .6); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * .16, 0, TAU); ctx.fillStyle = '#27313a'; ctx.fill();
  ctx.beginPath(); ctx.arc(x - r * .28, y - r * .32, r * .2, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill(); ctx.restore();
}
function pipePath(ctx, pts, width, base = '#7d8c98', highlight = true) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, col] of [[width + .12, INK], [width, shade(base, .75)], [width * .68, base], [width * .22, highlight ? shade(base, 1.45) : base]]) {
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
  }
  ctx.restore();
}
function flange(ctx, x, y, size, base = '#8796a4', rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  rr(ctx, -size / 2, -size / 2, size, size, size * .22); ctx.fillStyle = shade(base, .8); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .035; ctx.stroke();
  ctx.fillStyle = '#1a2229'; ctx.beginPath(); ctx.arc(0, 0, size * .22, 0, TAU); ctx.fill();
  for (const [dx, dy] of [[-.32, -.32], [.32, -.32], [-.32, .32], [.32, .32]]) bolt(ctx, dx * size, dy * size, size * .095);
  ctx.restore();
}
function firebox(ctx, x, y, w, h, lit, now = 0, phase = 0) {
  rr(ctx, x, y, w, h, .08); ctx.fillStyle = '#1a130f'; ctx.fill(); ctx.strokeStyle = '#3f2d1f'; ctx.lineWidth = .05; ctx.stroke();
  ctx.save(); rr(ctx, x + .045, y + .045, w - .09, h - .09, .05); ctx.clip();
  if (lit) {
    const flick = 0.86 + Math.sin(now * 11 + phase) * 0.14;
    ctx.fillStyle = rg(ctx, x + w / 2, y + h * .64, .02, x + w / 2, y + h * .55, w * .78 * flick, [[0, '#fff6c2'], [.28, '#ffb545'], [.6, '#d85b26'], [1, '#3a160d']]); ctx.fillRect(x, y, w, h);
  } else {
    ctx.fillStyle = rg(ctx, x + w / 2, y + h * .72, .02, x + w / 2, y + h * .58, w * .7, [[0, '#8f5128'], [.4, '#4b2617'], [1, '#1b110c']]); ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(15,10,7,.55)'; for (const [cx, cy, r] of [[.24, .68, .1], [.52, .7, .13], [.78, .66, .09]]) { ctx.beginPath(); ctx.ellipse(x + w * cx, y + h * cy, w * r, h * r * .8, 0, 0, TAU); ctx.fill(); }
  }
  ctx.strokeStyle = 'rgba(28,17,11,.85)'; ctx.lineWidth = .035; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + w * k / 4, y + .02); ctx.lineTo(x + w * k / 4, y + h - .02); ctx.stroke(); }
  ctx.restore();
}

// ── 2×3 锅炉 ─────────────────────────────────────────────
function drawBoilerArt(ctx, e, o, col) {
  const lit = !!e.working;
  const now = Number(o?.now) || 0;
  const fuelMax = Math.max(1, Number(e.fuelMax) || 1);
  const fuel = clamp((Number(e.fuel) || 0) / fuelMax, 0, 1);
  if (!e.ghost) shadow(ctx, 1.0, 1.66, .82, 1.26, .28);
  body(ctx, .15, .2, 1.7, 2.6, .26, '#3d4751');
  // 锅筒主体
  body(ctx, .24, .28, 1.52, 2.24, .3, col);
  // 侧面保温箍带
  for (const y of [.54, 1.3, 2.2]) {
    rr(ctx, .27, y, 1.46, .09, .045); ctx.fillStyle = '#343d45'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .025; ctx.stroke();
    for (const x of [.46, .82, 1.18, 1.54]) bolt(ctx, x, y + .045, .022);
  }
  // 炉门与火焰
  firebox(ctx, .68, 1.54, .64, .58, lit, now, Number(e.id) || 0);
  if (lit) {
    ctx.save(); ctx.fillStyle = 'rgba(255,160,60,.16)'; ctx.beginPath(); ctx.ellipse(.99, 1.85, .58, .54, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.save(); rr(ctx, .63, 1.47, .74, .72, .13); ctx.strokeStyle = '#2a3138'; ctx.lineWidth = .085; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = .025; ctx.stroke(); ctx.restore();
  // 顶部烟囱
  ctx.beginPath(); ctx.arc(1.18, .55, .29, 0, TAU); ctx.fillStyle = rg(ctx, 1.1, .47, .02, 1.18, .55, .3, [[0, '#8d9aa4'], [.55, '#4c5862'], [1, '#232c33']]); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .045; ctx.stroke();
  ctx.beginPath(); ctx.arc(1.18, .55, .16, 0, TAU); ctx.fillStyle = '#0b1015'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = .025; ctx.stroke();
  // 顶部检修盖与铆钉
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .2; bolt(ctx, 1.18 + Math.cos(a) * .235, .55 + Math.sin(a) * .235, .02, '#b8c3cc'); }
  // 压力表
  gauge(ctx, .56, .86, .14, lit ? .35 + .35 * clamp((Number(e.sat) || 0), 0, 1) : .18);
  // 水位计
  rr(ctx, 1.42, 1.8, .14, .48, .06); ctx.fillStyle = '#1a2229'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .03; ctx.stroke();
  rr(ctx, 1.44, 2.03, .1, .22, .04); ctx.fillStyle = lit ? '#61c7ff' : '#2a6d92'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(1.45, 2.05, .025, .16);
  // 侧面管口
  flange(ctx, .09, .82, .36, '#8694a0', 0); pipePath(ctx, [[.12, .82], [.28, .82]], .17, '#7f8d99');
  flange(ctx, 1.91, 1.62, .36, '#8694a0', 0); pipePath(ctx, [[1.72, 1.62], [1.88, 1.62]], .17, '#7f8d99');
  if (lit) { // 接口蒸汽微光
    ctx.save(); ctx.fillStyle = 'rgba(150,220,255,.28)'; ctx.beginPath(); ctx.arc(1.9, 1.62, .17, 0, TAU); ctx.fill(); ctx.restore();
  }
  // 底部燃烧槽（随燃料量变化）
  rr(ctx, .36, 2.55, 1.28, .12, .05); ctx.fillStyle = '#161d23'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .025; ctx.stroke();
  const fw = Math.max(0, (1.28 - .06) * fuel);
  if (fw > .02) { rr(ctx, .39, 2.58, fw, .06, .025); ctx.fillStyle = lit ? '#ffb24a' : '#b96a35'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(.41, 2.59, Math.max(0, fw - .04), .016); }
  // 状态灯
  led(ctx, .55, 2.32, .05, lit ? '#7ce38a' : '#5a4a42');
  bolts(ctx, .15, .2, 1.7, 2.6, .11, .035);
}

// ── 3×2 换热器 ───────────────────────────────────────────
function drawExchangerArt(ctx, e, o, col) {
  const lit = !!e.working;
  const now = Number(o?.now) || 0;
  if (!e.ghost) shadow(ctx, 1.5, 1.15, 1.29, .87, .28);
  body(ctx, .12, .26, 2.76, 1.48, .22, '#434f5a');
  body(ctx, .2, .34, 2.6, 1.32, .17, col, { hi: false });
  // 两端水室
  for (const x of [.34, 2.15]) {
    ctx.beginPath(); ctx.arc(x + .25, 1.0, .28, 0, TAU); ctx.fillStyle = rg(ctx, x + .18, .9, .02, x + .25, 1.0, .3, [[0, shade(col, 1.55)], [.55, shade(col, .9)], [1, shade(col, .45)]]); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .04; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + .25, 1.0, .1, 0, TAU); ctx.fillStyle = lit ? '#5a2613' : '#2b1b11'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = .02; ctx.stroke();
    if (lit) { ctx.beginPath(); ctx.arc(x + .25, 1.0, .085, 0, TAU); ctx.fillStyle = rgba('#ff9d3c', .88); ctx.fill(); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3; bolt(ctx, x + .25 + Math.cos(a) * .235, 1.0 + Math.sin(a) * .235, .022, '#e3c9a9'); }
  }
  // 中部换热片
  for (let k = 0; k < 7; k++) {
    const y = .46 + k * .135;
    rr(ctx, 1.02, y, .96, .07, .025); ctx.fillStyle = k % 2 ? '#2c343c' : '#1a2229'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(1.03, y, .94, .015);
  }
  if (lit) { // 换热片热辉
    ctx.save(); ctx.fillStyle = rg(ctx, 1.5, .9, .02, 1.5, .9, .55, [[0, 'rgba(255,190,90,.28)'], [.55, 'rgba(255,130,45,.09)'], [1, 'rgba(255,120,30,0)']]); ctx.beginPath(); ctx.ellipse(1.5, .9, .58, .48, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  // 高温蒸汽/热水接口
  pipePath(ctx, [[.4, .13], [.4, .34]], .16, '#7a8995'); flange(ctx, .4, .25, .32, '#8b99a5', 0);
  pipePath(ctx, [[2.58, .13], [2.58, .34]], .16, '#7a8995'); flange(ctx, 2.58, .25, .32, '#8b99a5', 0);
  if (lit) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,205,130,.5)'; ctx.lineWidth = .035; ctx.beginPath(); ctx.arc(.4, .12, .13 + Math.sin(now * 4) * .02, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.restore();
  }
  // 控制表与指示灯
  gauge(ctx, 2.15, .58, .13, lit ? .72 : .28);
  led(ctx, 2.56, 1.42, .05, lit ? '#ffb347' : '#5a4a42');
  hazard(ctx, .66, 1.49, .72, .12, '#d6ab3d', '#1a2127', .09, .025);
  vents(ctx, 2.04, 1.48, .28, .1, 3, true);
  bolts(ctx, .12, .26, 2.76, 1.48, .11, .032);
}

// ── 3×5 蒸汽机 / 蒸汽涡轮机 ────────────────────────────────
function drawEngineArt(ctx, e, o, col, turbine) {
  const active = (Number(e.produced) || 0) > 0;
  const now = Number(o?.now) || 0;
  const low = !!o?.lowQuality;
  const spin = active ? (low ? 0.6 : now * (turbine ? 4.2 : 2.6) + (Number(e.id) || 0)) : 0.32;
  if (!e.ghost) shadow(ctx, 1.5, 2.65, 1.33, 2.13, .28);
  // 机架与彩色外壳
  body(ctx, .16, .16, 2.68, 4.68, .26, '#39434d');
  plate(ctx, .28, .28, 2.44, 4.44, .2, col);
  // 纵向加强筋
  for (const x of [.4, 2.6]) {
    rr(ctx, x - .055, .42, .11, 4.16, .04); ctx.fillStyle = 'rgba(20,28,36,.42)'; ctx.fill();
    rr(ctx, x - .055, .42, .035, 4.16, .018); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
  }
  // 顶部主轮机壳
  const cy1 = 1.32;
  ctx.beginPath(); ctx.arc(1.5, cy1, .92, 0, TAU); ctx.fillStyle = rg(ctx, 1.2, 1.03, .05, 1.5, cy1, .95, [[0, '#dfe8ee'], [.35, '#a2b0bb'], [.7, '#6b7984'], [1, '#2f3b44']]); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .06; ctx.stroke();
  // 内腔
  ctx.beginPath(); ctx.arc(1.5, cy1, .74, 0, TAU); ctx.fillStyle = rg(ctx, 1.5, cy1, .08, 1.5, cy1, .75, [[0, turbine ? '#355773' : '#4b3d2c'], [.6, '#232d36'], [1, '#131b22']]); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .035; ctx.stroke();
  ctx.beginPath(); ctx.arc(1.5, cy1, .74, 0, TAU); ctx.strokeStyle = turbine ? 'rgba(110,190,255,.65)' : 'rgba(240,190,100,.55)'; ctx.lineWidth = .055; ctx.stroke();
  // 旋转叶轮
  ctx.save(); ctx.translate(1.5, cy1); ctx.rotate(spin);
  const blades = turbine ? 14 : 8;
  for (let k = 0; k < blades; k++) {
    ctx.save(); ctx.rotate(k / blades * TAU);
    rr(ctx, .26, -.06, .38, .12, .035);
    ctx.fillStyle = turbine ? (k % 2 ? '#7bb5df' : '#4f8ad0') : (k % 2 ? '#b9b09b' : '#8d9ba7');
    ctx.fill(); ctx.strokeStyle = '#1d2832'; ctx.lineWidth = .022; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(ctx, .3, -.038, .28, .022, .01); ctx.fill();
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, .24, 0, TAU); ctx.fillStyle = '#3e4a54'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .04; ctx.stroke(); bolt(ctx, 0, 0, .062);
  ctx.restore();
  // 旋转高光弧
  if (active) {
    ctx.save(); ctx.strokeStyle = turbine ? 'rgba(120,200,255,.45)' : 'rgba(255,215,150,.3)'; ctx.lineWidth = .045; ctx.beginPath(); ctx.arc(1.5, cy1, .615, spin * .5, spin * .5 + 1.2); ctx.stroke(); ctx.restore();
  }
  // 外圈螺栓
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .2; bolt(ctx, 1.5 + Math.cos(a) * .93, cy1 + Math.sin(a) * .93, .04); }

  // 下部三组气缸 / 活塞
  for (let r = 0; r < 3; r++) {
    const y = 2.62 + r * .56;
    rr(ctx, .42, y, 2.16, .36, .08); ctx.fillStyle = lg(ctx, 0, y, 0, y + .36, [[0, '#a3b0ba'], [.45, '#687681'], [1, '#2c363e']]); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .035; ctx.stroke();
    const shift = active && !low ? Math.sin(now * (turbine ? 8 : 5) + r * 1.7 + (Number(e.id) || 0)) * .035 : 0;
    for (let k = 0; k < 5; k++) {
      const px = .55 + k * .39 + (r % 2 ? -shift : shift);
      rr(ctx, px, y + .07, .22, .22, .04); ctx.fillStyle = k % 2 ? '#25313a' : '#33414c'; ctx.fill(); ctx.strokeStyle = '#0f161c'; ctx.lineWidth = .02; ctx.stroke();
      if (active && k === (r === 1 ? 2 : 1)) { rr(ctx, px + .055, y + .115, .11, .13, .025); ctx.fillStyle = turbine ? '#5cb4ee' : '#e0b25a'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(px + .07, y + .125, .025, .11); }
    }
    bolt(ctx, .5, y + .18, .025); bolt(ctx, 2.5, y + .18, .025);
  }
  // 底部警示与散热
  hazard(ctx, .42, 4.36, 1.35, .13, '#d6ab3d', '#1a2127', .1, .03);
  vents(ctx, 1.92, 4.29, .62, .22, 4, true);
  // 仪表与状态灯
  gauge(ctx, 2.35, 1.48, .15, active ? .72 : .28);
  led(ctx, .58, 1.0, .06, active ? (turbine ? '#66c8ff' : '#ffad45') : '#584a41');
  led(ctx, 2.35, 2.26, .045, active ? '#7ce38a' : '#5a4a42');
  // 两侧蒸汽接口
  for (const y of [1.05, 3.2]) {
    pipePath(ctx, [[.04, y], [.34, y]], .22, turbine ? '#6d8ba1' : '#8e7a5f'); flange(ctx, .17, y, .43, '#98a6b1', 0);
    pipePath(ctx, [[2.66, y], [2.96, y]], .22, turbine ? '#6d8ba1' : '#8e7a5f'); flange(ctx, 2.83, y, .43, '#98a6b1', 0);
    if (active) { ctx.save(); ctx.fillStyle = turbine ? 'rgba(125,205,255,.28)' : 'rgba(255,190,105,.22)'; ctx.beginPath(); ctx.arc(y === 1.05 ? 2.88 : .12, y, .17, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  if (turbine) {
    ctx.save(); ctx.strokeStyle = 'rgba(110,195,255,.75)'; ctx.lineWidth = .035;
    for (const r0 of [.42, .57]) { ctx.beginPath(); ctx.arc(1.5, cy1, r0, .6, 2.5); ctx.stroke(); }
    ctx.restore();
    // 涡轮双排管线细节
    rr(ctx, .58, 2.16, .22, .28, .045); ctx.fillStyle = '#4f8ad0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .025; ctx.stroke();
  } else {
    rr(ctx, .58, 2.16, .22, .28, .045); ctx.fillStyle = '#a8824c'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = .025; ctx.stroke();
  }
  bolts(ctx, .16, .16, 2.68, 4.68, .12, .045);
  bolts(ctx, .28, .28, 2.44, 4.44, .1, .03);
}

export function drawHdBoiler(ctx, e, o, def) {
  const w = Math.max(1, Number(def?.w) || 1), h = Math.max(1, Number(def?.h) || 1);
  const col = ITEMS[def?.item]?.color || '#b0895a';
  ctx.save();
  ctx.translate(e.x + 0.5, e.y + 0.5); ctx.scale(1 / w, 1 / h); ctx.translate(-w / 2, -h / 2);
  if (e.type === 'heat-exchanger') drawExchangerArt(ctx, e, o, col);
  else drawBoilerArt(ctx, e, o, col);
  ctx.restore();
}

export function drawHdEngine(ctx, e, o, def) {
  const w = Math.max(1, Number(def?.w) || 1), h = Math.max(1, Number(def?.h) || 1);
  const col = ITEMS[def?.item]?.color || '#8d9ba7';
  ctx.save();
  ctx.translate(e.x + 0.5, e.y + 0.5); ctx.scale(1 / w, 1 / h); ctx.translate(-w / 2, -h / 2);
  drawEngineArt(ctx, e, o, col, e.type === 'steam-turbine');
  ctx.restore();
}