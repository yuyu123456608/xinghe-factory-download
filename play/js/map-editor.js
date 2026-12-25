// 地图编辑器（Factorio 风格地图生成器）：预设 + 种子 + 资源/地貌/敌方/高级四页签 + 实时地图预览
import { createGame, normalizeGen } from '../shared/world.js';
import { MAP_PRESETS, WORLD_W as W, WORLD_H as H } from '../shared/data.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clone = o => JSON.parse(JSON.stringify(o));
const DEFAULTS = JSON.stringify(normalizeGen());

const RES_LIST = [
  { k: 'iron', name: '铁矿' }, { k: 'copper', name: '铜矿' }, { k: 'stone', name: '石矿' },
  { k: 'coal', name: '煤矿' }, { k: 'uranium', name: '铀矿' }, { k: 'oil', name: '原油' }
];
const TERRAIN_RGB = [
  [60, 90, 58], [29, 67, 108], [135, 123, 93], [75, 69, 56], [109, 106, 98],
  [156, 91, 69], [190, 151, 85], [113, 111, 67], [47, 75, 52], [102, 110, 114]
];
const ORE_RGB = { 1: [143, 167, 184], 2: [217, 135, 82], 3: [48, 52, 60], 4: [183, 170, 145], 5: [121, 215, 106], 6: [38, 35, 33], 7: [40, 71, 49], 8: [47, 127, 168] };
// 地图类型：与 Factorio 2.0 地貌页对应（常规 / 湖泊 / 岛屿）
const MAP_TYPES = [
  { id: 'normal', name: '常规', desc: '星球地表，包含草地、森林、荒漠与湖泊' },
  { id: 'lakes', name: '湖泊', desc: '湖泊数量更多、大小更接近，陆地区域被水域分隔成片' },
  { id: 'island', name: '岛屿', desc: '岛屿地形：出生点所在的一座大岛，四周都是无尽海洋' }
];
const mapTypeInfo = id => MAP_TYPES.find(t => t.id === id) || MAP_TYPES[0];

let api = null;
let preset = 'standard';
let seed = 0;
let gen = normalizeGen();
let activeTab = 'res';
let previewTimer = 0;
let previewZoom = 1, previewPanX = 0, previewPanY = 0;
let initialized = false;
const PREVIEW_ZOOM_MIN = 1, PREVIEW_ZOOM_MAX = 4;

const getPath = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);
const setPath = (obj, path, val) => {
  const ks = path.split('.'); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
  o[ks[ks.length - 1]] = val;
};
const isModified = () => JSON.stringify(gen) !== DEFAULTS;
const pct = (v, step = 1) => {
  const p = Math.round(v * 100);
  return p === 100 && step === 1 ? '100%' : `${p}%`;
};
const int = v => String(Math.round(Number(v) || 0));

function randomSeed() { return Math.floor(1 + Math.random() * 2147483646); }

// ── 控件 HTML ─────────────────────────────────────────────
function sliderHTML(label, path, min, max, step, fmt) {
  const v = Number(getPath(gen, path));
  const ratio = clamp((v - min) / Math.max(1e-9, max - min), 0, 1) * 100;
  return `<div class="me-slider-cell">
    <span class="me-slider-label">${label}</span>
    <div class="me-range-wrap"><i class="me-range-fill" data-fill-for="${path}" style="width:${ratio.toFixed(2)}%"></i><input type="range" data-path="${path}" min="${min}" max="${max}" step="${step}" value="${v}"></div>
    <b class="me-slider-val" data-val-for="${path}">${fmt(v)}</b>
  </div>`;
}
function checkHTML(label, path, extra = '') {
  return `<label class="me-check ${extra}"><input type="checkbox" data-path="${path}" ${getPath(gen, path) ? 'checked' : ''}><span>${label}</span></label>`;
}

function renderResPane() {
  return `<div class="me-section-title">矿物与原油</div>` + RES_LIST.map(r => {
    const cfg = gen.res[r.k];
    const dis = cfg.enabled ? '' : ' disabled';
    return `<div class="me-res-row ${cfg.enabled ? '' : 'off'}" data-res="${r.k}">
      ${checkHTML(r.name, `res.${r.k}.enabled`, 'me-res-name')}
      ${sliderHTML('分布', `res.${r.k}.freq`, 0, 3, 0.05, v => pct(v)).replace('<input ', `<input${dis} `)}
      ${sliderHTML('尺寸', `res.${r.k}.size`, 0.25, 2.5, 0.05, v => pct(v)).replace('<input ', `<input${dis} `)}
      ${sliderHTML('含量', `res.${r.k}.amt`, 0.25, 3, 0.05, v => pct(v)).replace('<input ', `<input${dis} `)}
    </div>`;
  }).join('');
}

function renderLandPane() {
  const row = (label, onPath, sliders) => {
    const on = getPath(gen, onPath);
    return `<div class="me-row ${on ? '' : 'off'}">
      <div class="me-row-head">${checkHTML(label, onPath)}</div>
      ${sliders.map(s => sliderHTML(s[0], s[1], s[2], s[3], s[4], s[5]).replace('<input ', `<input${on ? '' : ' disabled'} `)).join('')}
    </div>`;
  };
  const mt = mapTypeInfo(gen.mapType);
  const typeOptions = MAP_TYPES.map(t => `<option value="${t.id}"${t.id === mt.id ? ' selected' : ''}>${t.name}</option>`).join('');
  return `<div class="me-section-title">地图类型</div>
    <div class="me-row me-row-inline"><span class="me-static-label">地图类型</span><select class="me-select" data-path="mapType" aria-label="地图类型">${typeOptions}</select><span class="me-hint" id="meMapTypeHint">${mt.desc}</span></div>
    <div class="me-section-title">地形</div>
    ${row('水域', 'land.water', [['尺寸', 'land.waterSize', 0.5, 2, 0.05, v => pct(v)], ['覆盖', 'land.waterCoverage', 0.5, 2, 0.05, v => pct(v)]])}
    ${row('森林', 'land.forest', [['尺寸', 'land.forestSize', 0.5, 2, 0.05, v => pct(v)], ['覆盖', 'land.forestCoverage', 0, 2, 0.05, v => pct(v)]])}
    ${row('悬崖', 'land.cliff', [['密度', 'land.cliffDensity', 0.25, 3, 0.05, v => pct(v)]])}
    <div class="me-section-title">地貌</div>
    <div class="me-row">
      <div class="me-row-head"><span class="me-static-label">地貌湿度</span></div>
      ${sliderHTML('尺寸', 'land.humiditySize', 0.5, 2, 0.05, v => pct(v))}
      ${sliderHTML('偏向', 'land.humidityBias', 0.5, 2, 0.05, v => pct(v))}
    </div>
    <div class="me-row">
      <div class="me-row-head"><span class="me-static-label">地貌类型</span></div>
      ${sliderHTML('尺寸', 'land.typeSize', 0.5, 2, 0.05, v => pct(v))}
      ${sliderHTML('偏向', 'land.typeBias', 0.5, 2, 0.05, v => pct(v))}
    </div>`;
}

function renderEnemyPane() {
  const nests = gen.enemy.nests;
  return `<div class="me-section-title">虫巢</div>
    <div class="me-row ${nests ? '' : 'off'}">
      <div class="me-row-head">${checkHTML('生成虫巢', 'enemy.nests')} ${checkHTML('和平模式', 'enemy.peaceful')}</div>
      ${sliderHTML('分布', 'enemy.freq', 0, 3, 0.05, v => pct(v)).replace('<input ', `<input${nests ? '' : ' disabled'} `)}
      ${sliderHTML('尺寸', 'enemy.size', 0.25, 2.5, 0.05, v => pct(v)).replace('<input ', `<input${nests ? '' : ' disabled'} `)}
      ${sliderHTML('起始区域', 'enemy.startingArea', 0.5, 2.5, 0.05, v => pct(v)).replace('<input ', `<input${nests ? '' : ' disabled'} `)}
    </div>
    <div class="me-section-title">虫族进攻</div>
    <div class="me-row ${gen.enemy.attacks ? '' : 'off'}">
      <div class="me-row-head">${checkHTML('启用有组织进攻', 'enemy.attacks')}</div>
      ${sliderHTML('进攻间隔', 'enemy.attackInterval', 0.25, 3, 0.05, v => pct(v)).replace('<input ', `<input${gen.enemy.attacks ? '' : ' disabled'} `)}
    </div>
    <div class="me-section-title">进化因子</div>
    <div class="me-row">
      ${sliderHTML('时间', 'enemy.evoTime', 0, 3, 0.05, v => pct(v))}
      ${sliderHTML('摧毁虫巢', 'enemy.evoKill', 0, 3, 0.05, v => pct(v))}
      ${sliderHTML('污染', 'enemy.evoPollution', 0, 3, 0.05, v => pct(v))}
    </div>`;
}

function renderAdvPane() {
  return `<div class="me-section-title">世界</div>
    <div class="me-row">
      ${sliderHTML('遗址数量', 'adv.ruins', 0, 30, 1, int)}
    </div>
    <div class="me-row">
      <div class="me-row-head">${checkHTML('创造模式（无限物品、免费建造、全部科技解锁、角色无敌）', 'adv.creative')}</div>
    </div>`;
}

const PANE_RENDERERS = { res: renderResPane, land: renderLandPane, enemy: renderEnemyPane, adv: renderAdvPane };

function renderPane() {
  const pane = $('mePane'); if (!pane) return;
  pane.innerHTML = PANE_RENDERERS[activeTab]();
  document.querySelectorAll('.me-tab').forEach(b => b.classList.toggle('active', b.dataset.meTab === activeTab));
}

function syncHeader() {
  const sel = $('mePreset'); if (sel) sel.value = preset;
  const sd = $('meSeed'); if (sd && String(sd.value) !== String(seed)) sd.value = seed;
  $('meModified')?.classList.toggle('hidden', !isModified());
  const desc = $('mePresetDesc'); const p = MAP_PRESETS[preset] || MAP_PRESETS.standard;
  if (desc) desc.textContent = p.desc || '';
  const info = $('mePreviewInfo'); if (info) info.textContent = `${W} × ${H} · 种子 ${seed}`;
}

// ── 预览 ───────────────────────────────────────────────────
function paintPreview(st) {
  const cv = $('mePreview'); if (!cv) return;
  const c = cv.getContext('2d'); const S = cv.width; // 640×640，与地图逐格对应，放大后仍能看清矿脉和海岸
  const img = c.createImageData(S, S);
  const { terrain, ore, oreAmt } = st.map;
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const tx = Math.min(W - 1, Math.max(0, Math.floor(px * W / S))), ty = Math.min(H - 1, Math.max(0, Math.floor(py * H / S)));
      const i = ty * W + tx;
      let rgb = TERRAIN_RGB[terrain[i]] || TERRAIN_RGB[0];
      const o = ore[i], a = oreAmt[i];
      if (o && a > 0) rgb = ORE_RGB[o] || rgb;
      const n = ((px * 7 + py * 13) % 5) * 3 - 6;
      const k = (py * S + px) * 4;
      img.data[k] = clamp(rgb[0] + n, 0, 255); img.data[k + 1] = clamp(rgb[1] + n, 0, 255); img.data[k + 2] = clamp(rgb[2] + n, 0, 255); img.data[k + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  c.imageSmoothingEnabled = false;
  const m = S / 320; // 标记尺寸随内部分辨率等比缩放
  // 虫巢（红点）
  for (const nest of st.nests || []) {
    const x = Math.round(nest.x * S / W), y = Math.round(nest.y * S / H);
    c.fillStyle = '#e0442e'; c.fillRect(x - 2 * m, y - 2 * m, 5 * m, 5 * m);
    c.fillStyle = '#ffb199'; c.fillRect(x - 1 * m, y - 1 * m, 2 * m, 2 * m);
  }
  // 出生点（白十字）
  const sx = Math.round((st.spawn?.x ?? W / 2) * S / W), sy = Math.round((st.spawn?.y ?? H / 2) * S / H);
  c.fillStyle = '#ffffff'; c.fillRect(sx - 5 * m, sy - 1 * m, 11 * m, 3 * m); c.fillRect(sx - 1 * m, sy - 5 * m, 3 * m, 11 * m);
  c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = m; c.strokeRect(sx - 6.5 * m, sy - 6.5 * m, 14 * m, 14 * m);
}

function applyPreviewTransform() {
  const cv = $('mePreview'); if (!cv) return;
  cv.style.transform = `translate(${previewPanX.toFixed(1)}px, ${previewPanY.toFixed(1)}px) scale(${previewZoom.toFixed(3)})`;
  cv.style.cursor = previewZoom > 1.001 ? 'grab' : 'zoom-in';
  const val = $('meZoomReset'); if (val) val.textContent = Math.round(previewZoom * 100) + '%';
  const out = $('meZoomOut'); if (out) out.disabled = previewZoom <= PREVIEW_ZOOM_MIN + 0.001;
  const inn = $('meZoomIn'); if (inn) inn.disabled = previewZoom >= PREVIEW_ZOOM_MAX - 0.001;
}
function clampPreviewPan() {
  const cv = $('mePreview'), wrap = cv?.parentElement;
  if (!cv || !wrap) return;
  const bw = cv.offsetWidth || 0, bh = cv.offsetHeight || 0;
  const maxX = Math.max(0, (bw * previewZoom - wrap.clientWidth) / 2);
  const maxY = Math.max(0, (bh * previewZoom - wrap.clientHeight) / 2);
  previewPanX = clamp(previewPanX, -maxX, maxX);
  previewPanY = clamp(previewPanY, -maxY, maxY);
}
function setPreviewZoom(z) {
  previewZoom = clamp(Number(z) || 1, PREVIEW_ZOOM_MIN, PREVIEW_ZOOM_MAX);
  if (previewZoom <= PREVIEW_ZOOM_MIN + 0.001) { previewZoom = 1; previewPanX = 0; previewPanY = 0; }
  clampPreviewPan();
  applyPreviewTransform();
  return previewZoom;
}
function bindPreviewGestures() {
  const wrap = document.querySelector('.me-preview-wrap');
  if (!wrap || wrap.dataset.zoomBound) return;
  wrap.dataset.zoomBound = '1';
  const pts = new Map();
  let drag = null, pinch = null;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  wrap.addEventListener('pointerdown', e => {
    if (e.target.closest('.me-zoom, .me-preview-loading')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (pts.size === 1) { drag = { x: e.clientX, y: e.clientY, panX: previewPanX, panY: previewPanY }; pinch = null; }
    else if (pts.size === 2) { pinch = { d: dist(), z: previewZoom }; drag = null; }
  });
  wrap.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch) {
      setPreviewZoom(pinch.z * dist() / pinch.d);
      e.preventDefault();
    } else if (pts.size === 1 && drag && previewZoom > 1.001) {
      previewPanX = drag.panX + (e.clientX - drag.x);
      previewPanY = drag.panY + (e.clientY - drag.y);
      clampPreviewPan(); applyPreviewTransform();
      e.preventDefault();
    }
  });
  const end = e => {
    pts.delete(e.pointerId);
    if (pts.size === 1) { const p = [...pts.values()][0]; drag = { x: p.x, y: p.y, panX: previewPanX, panY: previewPanY }; pinch = null; }
    else if (pts.size === 0) { drag = null; pinch = null; }
  };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);
  wrap.addEventListener('wheel', e => {
    e.preventDefault();
    setPreviewZoom(previewZoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2));
  }, { passive: false });
  wrap.addEventListener('dblclick', e => {
    if (e.target.closest('.me-zoom')) return;
    setPreviewZoom(previewZoom > 1.001 ? 1 : 2);
  });
}

function renderPreview() {
  const loading = $('mePreviewLoading');
  if (loading) loading.classList.remove('hidden');
  try {
    const st = createGame(seed, '地图预览', preset, { gen: clone(gen) });
    paintPreview(st);
  } catch (e) {
    console.warn('map preview failed', e);
  } finally {
    if (loading) loading.classList.add('hidden');
  }
}
function schedulePreview(delay = 120) {
  if (previewTimer) clearTimeout(previewTimer);
  // 延迟到拖动结束后再生成地图：直接创建 640×640 世界在手机 WebView 上会阻塞主线程导致滑杆卡顿
  previewTimer = setTimeout(() => {
    previewTimer = 0;
    $('mePreviewLoading')?.classList.remove('hidden');
    requestAnimationFrame(() => setTimeout(renderPreview, 0));
  }, delay);
}

// ── 地图共享代码 ───────────────────────────────────────────
function encodeMapCode() {
  const payload = JSON.stringify({ v: 1, preset, seed, gen });
  let bin = '';
  const bytes = new TextEncoder().encode(payload);
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'SFM1-' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeMapCode(code) {
  try {
    const raw = String(code || '').trim();
    if (!raw.startsWith('SFM1-')) return null;
    const b64 = raw.slice(5).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
    const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    if (!obj || obj.v !== 1 || !MAP_PRESETS[obj.preset]) return null;
    return { preset: obj.preset, seed: Number(obj.seed) || 1, gen: normalizeGen(obj.gen) };
  } catch (e) { return null; }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fallback */ }
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}

// ── 行为 ───────────────────────────────────────────────────
function applyPreset(id) {
  preset = MAP_PRESETS[id] ? id : 'standard';
  gen = normalizeGen();
  setPreviewZoom(1);
  syncHeader(); renderPane(); schedulePreview();
}
function reroll() {
  seed = randomSeed();
  syncHeader(); schedulePreview();
}

function onChange(e, committed = false) {
  const el = e.target; const path = el?.dataset?.path;
  if (!path) return;
  if (el.tagName === 'SELECT') {
    setPath(gen, path, el.value);
    if (path === 'mapType') {
      const hint = $('meMapTypeHint'); if (hint) hint.textContent = mapTypeInfo(el.value).desc;
    }
    $('meModified')?.classList.toggle('hidden', !isModified());
    schedulePreview(20);
  } else if (el.type === 'checkbox') {
    setPath(gen, path, !!el.checked);
    // 切换启用项后整页重绘以同步滑杆的禁用状态
    renderPane();
    $('meModified')?.classList.toggle('hidden', !isModified());
    schedulePreview(30);
  } else if (el.type === 'range') {
    const v = Number(el.value);
    if (!Number.isFinite(v)) return;
    setPath(gen, path, v);
    const b = document.querySelector(`[data-val-for="${path}"]`);
    if (b) b.textContent = path === 'adv.ruins' ? int(v) : pct(v);
    const fill = document.querySelector(`[data-fill-for="${path}"]`);
    if (fill) {
      const min = Number(el.min) || 0, max = Number(el.max) || 1;
      fill.style.width = (clamp((v - min) / Math.max(1e-9, max - min), 0, 1) * 100).toFixed(2) + '%';
    }
    $('meModified')?.classList.toggle('hidden', !isModified());
    // 拖动过程中只更新数值与进度条；松开（change）立即重绘，持续拖动期间不生成地图
    schedulePreview(committed ? 20 : 900);
  }
}

function startGame() {
  const p = MAP_PRESETS[preset] || MAP_PRESETS.standard;
  const s = Number($('meSeed')?.value);
  if (Number.isFinite(s) && s !== seed) { seed = Math.floor(s); syncHeader(); }
  const saveName = `${p.name} · ${String(seed).slice(-6)}`.slice(0, 28);
  api?.onStart?.({
    saveName, seed, preset, gen: clone(gen),
    noEnemies: gen.enemy.peaceful || !gen.enemy.nests, creative: !!gen.adv.creative
  });
}

function bindOnce() {
  if (initialized) return; initialized = true;
  $('mePreset')?.addEventListener('change', e => applyPreset(e.target.value));
  $('meReset')?.addEventListener('click', () => {
    applyPreset('standard');
    api?.toast?.('已恢复默认地图设置', 'good');
    api?.onInteract?.();
  });
  $('meReroll')?.addEventListener('click', () => { reroll(); api?.onInteract?.(); });
  $('meSeed')?.addEventListener('input', e => {
    const v = Math.floor(Number(e.target.value));
    if (Number.isFinite(v) && v > 0) { seed = v; syncHeader(); schedulePreview(600); }
  });
  $('meSeed')?.addEventListener('change', e => {
    let v = Math.floor(Number(e.target.value));
    if (!Number.isFinite(v) || v < 1) v = randomSeed();
    seed = v; syncHeader(); schedulePreview(20);
  });
  $('mePane')?.addEventListener('input', e => { if (e.target?.type !== 'checkbox' && e.target?.tagName !== 'SELECT') onChange(e, false); });
  $('mePane')?.addEventListener('change', e => {
    if (e.target?.type === 'checkbox') onChange(e, true);
    else if (e.target?.type === 'range' || e.target?.tagName === 'SELECT') onChange(e, true);
  });
  $('meZoomIn')?.addEventListener('click', () => { setPreviewZoom(previewZoom * 1.35); api?.onInteract?.(); });
  $('meZoomOut')?.addEventListener('click', () => { setPreviewZoom(previewZoom / 1.35); api?.onInteract?.(); });
  $('meZoomReset')?.addEventListener('click', () => { setPreviewZoom(1); api?.onInteract?.(); });
  bindPreviewGestures();
  window.addEventListener('resize', () => { clampPreviewPan(); applyPreviewTransform(); });
  document.querySelectorAll('.me-tab').forEach(b => b.addEventListener('click', () => {
    activeTab = b.dataset.meTab; renderPane(); api?.onInteract?.();
  }));
  $('meStart')?.addEventListener('click', startGame);
  $('meBack')?.addEventListener('click', () => api?.onBack?.());
  $('meShareCode')?.addEventListener('click', async () => {
    const ok = await copyText(encodeMapCode());
    api?.toast?.(ok ? '地图共享代码已复制，粘贴给朋友即可复现这张地图' : '复制失败，请检查浏览器剪贴板权限', ok ? 'good' : 'warn');
  });
}

export function initMapEditor(options = {}) {
  api = options;
  bindOnce();
  seed = randomSeed();
  gen = normalizeGen();
  preset = 'standard';
  activeTab = 'res';
  syncHeader(); renderPane();
  window.__sfMapEditor = {
    state: () => ({ preset, seed, gen: clone(gen), modified: isModified(), tab: activeTab }),
    setSeed: v => { seed = Math.floor(Number(v)) || randomSeed(); syncHeader(); schedulePreview(); },
    setPreset: applyPreset, reroll, start: startGame, encode: encodeMapCode
  };
}

export function openMapEditor() {
  bindOnce();
  if (!seed) seed = randomSeed();
  setPreviewZoom(1);
  syncHeader(); renderPane(); schedulePreview();
}

export function closeMapEditor() {
  if (previewTimer) { clearTimeout(previewTimer); previewTimer = 0; }
}