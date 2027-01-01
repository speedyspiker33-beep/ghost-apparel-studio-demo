/* City Gift Studio — Toy Block 3D Apparel Studio Controller (V2)
 * Wires:
 *  - 5 optimized CC0 GLB garments (Regular, Drop-Shoulder, Polo, Hoodie, Sports)
 *  - 8 Indian-market fabrics with 6× macro box, textured stock color buttons & 3D weave blending
 *  - 3 Print Methods (Sublimation / DTF / Vinyl) with live compatibility warning
 *  - 4 Print Zones (Front, Back, L-Arm, R-Arm) + Multi-Layer Artwork + Full Transform Box
 *  - Shop-ready Print Export Engine (Sublimation A4 / DTF 23" Roll / Vinyl A4 & 1×1 ft + SVG)
 */
import {
  GARMENT_PRESETS,
  AVAILABLE_COLORS,
  PRINT_ZONES,
  isLightColor,
  loadGhostGarment,
} from './ghost-garments.js?v=6';
import {
  FABRIC_PRESETS,
  paintFabricSwatch,
  buildStudioEnvironment,
  createBackdropTexture,
  createContactShadowTexture,
} from './fabric-pbr.js?v=5';
import {
  buildPackItems,
  planImposition,
  renderImpositionSheet,
  buildVinylCutSvg,
  pngWithDpi,
  downloadBlob,
  zipAndDownload,
} from './export-engine.js?v=5';

const T = window.THREE;
const $ = id => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const GARMENT_META = {
  regular: { gc: '#ff5c7c', bg: '#fff0f3', svg: `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M22 8c3 5 17 5 20 0l10 4 9 11-9 9-6-6v24H18V26l-6 6-9-9 9-11 10-4Z"/></svg>` },
  drop:    { gc: '#7c5cff', bg: '#f1edff', svg: `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M23 9c3 4 15 4 18 0l12 4 9 17-11 5-4-9v24H17V26l-4 9-11-5 9-17 12-4Z"/></svg>` },
  polo:    { gc: '#14b8a6', bg: '#e6faf7', svg: `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M22 10l10 7 10-7 10 3 9 11-9 8-6-5v23H18V27l-6 5-9-8 9-11 10-3Z"/><path d="M22 10l5-4 5 7 5-7 5 4M32 17v11"/></svg>` },
  hoodie:  { gc: '#f59e0b', bg: '#fff6e5', svg: `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M20 14c0-7 5-11 12-11s12 4 12 11l9 4 7 25-8 2-4-16v21H16V29l-4 16-8-2 7-25 9-4Z"/><path d="M22 14c4 4 16 4 20 0M24 38h16l2 7H22l2-7Z"/></svg>` },
  sports:  { gc: '#2563eb', bg: '#edf5ff', svg: `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M21 8l11 9 11-9 9 4 9 11-9 8-6-5v24H18V26l-6 5-9-8 9-11 9-4Z"/><path d="M21 8l-3 18M43 8l3 18"/></svg>` },
};

// Offscreen zone canvases (shared straight onto 3D DecalGeometry!)
const zoneCanvases = {};
for (const z of Object.values(PRINT_ZONES)) {
  const cv = document.createElement('canvas');
  cv.width = z.canvasW;
  cv.height = z.canvasH;
  zoneCanvases[z.id] = cv;
}

// Per-zone multi-layer artwork state (normalized x,y = center 0..1; w,h = fraction of zone inches)
function makeSampleData(kind, ink = '#1e1d26') {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (kind === 'badge') {
    ctx.lineWidth = 18;
    ctx.beginPath(); ctx.arc(256, 256, 200, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '800 135px Georgia, serif';
    ctx.fillText('CG', 256, 248);
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText('STUDIO', 256, 360);
  } else if (kind === 'box') {
    ctx.lineWidth = 14;
    ctx.strokeRect(48, 72, 416, 368);
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('CITY GIFT CLUB', 256, 165);
    ctx.font = '800 124px Georgia, serif';
    ctx.fillText('2027', 256, 278);
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText('PRINT STUDIO', 256, 376);
  } else if (kind === 'num') {
    ctx.font = '900 300px Arial Black, Impact, sans-serif';
    ctx.fillText('07', 256, 250);
    ctx.font = '800 46px system-ui, sans-serif';
    ctx.fillText('ATHLETICS', 256, 420);
  } else if (kind === 'crest') {
    ctx.beginPath();
    ctx.moveTo(256, 62); ctx.lineTo(410, 128); ctx.lineTo(390, 326);
    ctx.lineTo(256, 444); ctx.lineTo(122, 326); ctx.lineTo(102, 128); ctx.closePath();
    ctx.lineWidth = 20; ctx.stroke();
    ctx.font = '900 120px Georgia, serif';
    ctx.fillText('★', 256, 248);
  }
  return cv;
}

const sampleCanvasCache = {};
const getSampleCanvas = (kind, ink) => {
  const k = `${kind}:${ink}`;
  if (!sampleCanvasCache[k]) sampleCanvasCache[k] = makeSampleData(kind, ink);
  return sampleCanvasCache[k];
};

const state = {
  garmentId: 'regular',
  fabric: GARMENT_PRESETS.regular.fabric,
  color: AVAILABLE_COLORS.regular[0],
  printMethod: 'dtf', // 'dtf' | 'sublimation' | 'vinyl'
  activeZone: 'front',
  viewMode: '3d',     // '3d' | '2d'
  motion: 'walk',
  playing: true,
  speed: 1.0,
  strength: 1.0,
  bgMode: 'studio',
  exposure: 1.10,
  lightAngle: -32,
  shadowOpacity: 0.34,
  selectedLayerId: null,
  zones: {
    front: {
      ...PRINT_ZONES.front,
      layers: [
        { id: 'f1', kind: 'sample', sample: 'box', name: 'Club 2027', ink: '#1e1d26', x: 0.5, y: 0.44, w: 0.62, h: 0.46, rot: 0, aspect: 1 },
      ],
    },
    back: {
      ...PRINT_ZONES.back,
      layers: [
        { id: 'b1', kind: 'sample', sample: 'badge', name: 'CG Badge', ink: '#1e1d26', x: 0.5, y: 0.38, w: 0.52, h: 0.39, rot: 0, aspect: 1 },
      ],
    },
    leftSleeve: {
      ...PRINT_ZONES.leftSleeve,
      layers: [
        { id: 'l1', kind: 'sample', sample: 'crest', name: 'Sleeve Crest', ink: '#1e1d26', x: 0.5, y: 0.5, w: 0.62, h: 0.62, rot: 0, aspect: 1 },
      ],
    },
    rightSleeve: {
      ...PRINT_ZONES.rightSleeve,
      layers: [],
    },
  },
  export: {
    method: 'dtf',
    sheetId: 'a4',
    qty: 4,
    gap: 0.25,
    mirror: false,
    oversizeMode: 'fit',
    zones: ['front', 'back', 'leftSleeve', 'rightSleeve'],
    pageIdx: 0,
    plan: null,
  },
};

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function getZone() { return state.zones[state.activeZone]; }
function getSelectedLayer() { return getZone().layers.find(l => l.id === state.selectedLayerId) || null; }

function autoInk() {
  return isLightColor(state.color.hex) ? '#1e1b26' : '#f4f0e8';
}

// ---------- ZONE CANVAS RENDERING ----------
function drawLayerOnCtx(ctx, layer, W, H) {
  ctx.save();
  ctx.translate(layer.x * W, layer.y * H);
  ctx.rotate((layer.rot * Math.PI) / 180);
  const pw = layer.w * W;
  const ph = layer.h * H;
  if (layer.kind === 'image' && layer.img) {
    ctx.drawImage(layer.img, -pw / 2, -ph / 2, pw, ph);
  } else if (layer.kind === 'sample') {
    const sc = getSampleCanvas(layer.sample, layer.ink || autoInk());
    ctx.drawImage(sc, -pw / 2, -ph / 2, pw, ph);
  } else if (layer.kind === 'text') {
    ctx.fillStyle = layer.ink || autoInk();
    ctx.font = `900 ${Math.max(16, Math.round(ph * 0.82))}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(layer.text, 0, 0, pw);
  }
  ctx.restore();
}

function renderZoneCanvas(zId) {
  const z = state.zones[zId];
  const cv = zoneCanvases[zId];
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  for (const l of z.layers) drawLayerOnCtx(ctx, l, cv.width, cv.height);
  garment?.refreshZone(zId);
  if (state.viewMode === '2d' && state.activeZone === zId) render2DEditor();
}

function renderAllZones() {
  const ink = autoInk();
  for (const zId of Object.keys(state.zones)) {
    for (const l of state.zones[zId].layers) {
      if (l.kind === 'sample') l.ink = ink;
    }
    renderZoneCanvas(zId);
  }
}

function renderLayerCrop(layer, zone) {
  const dpi = 200;
  const wPx = Math.max(40, Math.round(layer.w * zone.widthIn * dpi));
  const hPx = Math.max(40, Math.round(layer.h * zone.heightIn * dpi));
  const cv = document.createElement('canvas');
  cv.width = wPx;
  cv.height = hPx;
  const ctx = cv.getContext('2d');
  if (layer.kind === 'image' && layer.img) {
    ctx.drawImage(layer.img, 0, 0, wPx, hPx);
  } else if (layer.kind === 'sample') {
    ctx.drawImage(getSampleCanvas(layer.sample, layer.ink || '#1e1b26'), 0, 0, wPx, hPx);
  } else if (layer.kind === 'text') {
    ctx.fillStyle = layer.ink || '#1e1b26';
    ctx.font = `900 ${Math.round(hPx * 0.8)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(layer.text, wPx / 2, hPx / 2, wPx);
  }
  return cv;
}

// ---------- INTERACTIVE 2D TRANSFORM BOX EDITOR ----------
function size2DSheet() {
  const area = document.querySelector('.tb-2d-canvas-area');
  const sheet = $('zoneSheet');
  if (!area || !sheet || state.viewMode !== '2d') return;
  const z = getZone();
  const maxW = Math.max(120, area.clientWidth - 48);
  const maxH = Math.max(120, area.clientHeight - 48);
  const ar = z.widthIn / z.heightIn;
  let sw = maxW;
  let sh = sw / ar;
  if (sh > maxH) { sh = maxH; sw = sh * ar; }
  sheet.style.width = Math.round(sw) + 'px';
  sheet.style.height = Math.round(sh) + 'px';
}

function render2DEditor() {
  size2DSheet();
  const z = getZone();
  const cv = $('zonePreviewCanvas');
  cv.width = z.canvasW;
  cv.height = z.canvasH;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  for (const l of z.layers) drawLayerOnCtx(ctx, l, cv.width, cv.height);
  $('zoneDimBadge').textContent = `Print Zone: ${z.label} (${z.widthIn} × ${z.heightIn} in)`;

  const overlay = $('transformOverlay');
  overlay.innerHTML = '';
  const sel = getSelectedLayer();

  // Hit-select any layer on empty click inside sheet
  overlay.onpointerdown = e => {
    if (e.target !== overlay) return;
    const r = overlay.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    const hit = [...z.layers].reverse().find(l => Math.abs(nx - l.x) <= l.w / 2 && Math.abs(ny - l.y) <= l.h / 2);
    state.selectedLayerId = hit ? hit.id : null;
    render2DEditor();
    syncLayerUI();
  };

  if (!sel) return;

  const box = document.createElement('div');
  box.className = 'tb-tbox';
  const applyBoxStyle = () => {
    box.style.left = `${(sel.x - sel.w / 2) * 100}%`;
    box.style.top = `${(sel.y - sel.h / 2) * 100}%`;
    box.style.width = `${sel.w * 100}%`;
    box.style.height = `${sel.h * 100}%`;
    box.style.transform = `rotate(${sel.rot}deg)`;
    const wi = (sel.w * z.widthIn).toFixed(1);
    const hi = (sel.h * z.heightIn).toFixed(1);
    badge.textContent = `${wi} × ${hi} in`;
    $('selectedSizeTag').textContent = `${wi} × ${hi} in`;
  };

  const stem = document.createElement('div');
  stem.className = 'tb-rot-stem';
  const hRot = document.createElement('div');
  hRot.className = 'tb-handle rot';
  hRot.textContent = '↻';
  const hBR = document.createElement('div');
  hBR.className = 'tb-handle corner-br';
  const hT = document.createElement('div'); hT.className = 'tb-handle edge-t';
  const hB = document.createElement('div'); hB.className = 'tb-handle edge-b';
  const hL = document.createElement('div'); hL.className = 'tb-handle edge-l';
  const hR = document.createElement('div'); hR.className = 'tb-handle edge-r';
  const badge = document.createElement('div');
  badge.className = 'tb-size-badge';

  box.append(stem, hRot, hBR, hT, hB, hL, hR, badge);
  overlay.append(box);
  applyBoxStyle();

  const startDrag = (mode, e) => {
    e.stopPropagation();
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const r = overlay.getBoundingClientRect();
    const sx = e.clientX;
    const sy = e.clientY;
    const init = { x: sel.x, y: sel.y, w: sel.w, h: sel.h, rot: sel.rot };
    const cx = r.left + sel.x * r.width;
    const cy = r.top + sel.y * r.height;
    const startAng = Math.atan2(e.clientY - cy, e.clientX - cx);
    const startDist = Math.max(12, Math.hypot(e.clientX - cx, e.clientY - cy));

    const onMove = ev => {
      if (mode === 'move') {
        sel.x = Math.max(0.05, Math.min(0.95, init.x + (ev.clientX - sx) / r.width));
        sel.y = Math.max(0.05, Math.min(0.95, init.y + (ev.clientY - sy) / r.height));
      } else if (mode === 'ratio') {
        const dist = Math.max(16, Math.hypot(ev.clientX - cx, ev.clientY - cy));
        const rawK = dist / startDist;
        const minK = Math.max(0.06 / init.w, 0.06 / init.h);
        const maxK = Math.min(1.0 / init.w, 1.0 / init.h);
        const k = Math.max(minK, Math.min(maxK, rawK));
        sel.w = init.w * k;
        sel.h = init.h * k;
      } else if (mode === 'rot') {
        const ang = Math.atan2(ev.clientY - cy, ev.clientX - cx);
        sel.rot = Math.round(init.rot + ((ang - startAng) * 180) / Math.PI);
      } else {
        // Rotate screen delta into layer local space for crisp edge resizing
        const rad = (-init.rot * Math.PI) / 180;
        const dxPx = ev.clientX - sx;
        const dyPx = ev.clientY - sy;
        const lx = (dxPx * Math.cos(rad) - dyPx * Math.sin(rad)) / r.width;
        const ly = (dxPx * Math.sin(rad) + dyPx * Math.cos(rad)) / r.height;
        if (mode === 'r') sel.w = Math.max(0.06, Math.min(1.0, init.w + lx * 2));
        if (mode === 'l') sel.w = Math.max(0.06, Math.min(1.0, init.w - lx * 2));
        if (mode === 'b') sel.h = Math.max(0.06, Math.min(1.0, init.h + ly * 2));
        if (mode === 't') sel.h = Math.max(0.06, Math.min(1.0, init.h - ly * 2));
      }
      applyBoxStyle();
      renderZoneCanvas(state.activeZone);
    };

    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      syncLayerUI();
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  box.addEventListener('pointerdown', e => startDrag('move', e));
  hBR.addEventListener('pointerdown', e => startDrag('ratio', e));
  hRot.addEventListener('pointerdown', e => startDrag('rot', e));
  hT.addEventListener('pointerdown', e => startDrag('t', e));
  hB.addEventListener('pointerdown', e => startDrag('b', e));
  hL.addEventListener('pointerdown', e => startDrag('l', e));
  hR.addEventListener('pointerdown', e => startDrag('r', e));
}

// ---------- THREE.JS STUDIO SCENE ----------
const canvas = $('sceneCanvas');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
if (T.ACESFilmicToneMapping) {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = state.exposure;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

const scene = new T.Scene();
const envTex = buildStudioEnvironment(renderer);
if (envTex) scene.environment = envTex;

const camera = new T.PerspectiveCamera(32, 1, 0.1, 100);
let camYaw = 0.24, camPitch = 0.05, camDist = 5.1;
let targetYaw = camYaw, targetPitch = camPitch, targetDist = camDist;

const hemiLight = new T.HemisphereLight(0xffffff, 0x8a8278, 0.68);
scene.add(hemiLight);
const keyLight = new T.DirectionalLight(0xfff8ee, 1.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);
const fillLight = new T.DirectionalLight(0xeef3ff, 0.6);
fillLight.position.set(4.5, 1.5, 3.8);
scene.add(fillLight);
const rimLight = new T.DirectionalLight(0xffffff, 1.0);
rimLight.position.set(0.8, 3.0, -5.0);
scene.add(rimLight);

function updateKeyLight() {
  const rad = (state.lightAngle * Math.PI) / 180;
  keyLight.position.set(Math.sin(rad) * 5.2, 4.4, Math.cos(rad) * 5.2);
}
updateKeyLight();

function applyBackdrop() {
  const cv = createBackdropTexture(state.bgMode);
  $('view3dWrap').style.backgroundImage = `url(${cv.toDataURL('image/jpeg', 0.88)})`;
  hemiLight.intensity = state.bgMode === 'dark' ? 0.44 : 0.68;
  rimLight.intensity = state.bgMode === 'dark' ? 1.8 : 1.0;
}
applyBackdrop();

const shadowMat = new T.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, opacity: state.shadowOpacity, depthWrite: false });
const shadowPlane = new T.Mesh(new T.PlaneGeometry(2.6, 1.6), shadowMat);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -1.3;
scene.add(shadowPlane);

const garmentHolder = new T.Group();
scene.add(garmentHolder);
let garment = null;
let loadToken = 0;

async function rebuildGarment() {
  const tok = ++loadToken;
  const preset = GARMENT_PRESETS[state.garmentId];
  const allowedColors = AVAILABLE_COLORS[state.garmentId];
  if (!allowedColors.some(c => c.hex === state.color.hex)) {
    state.color = allowedColors[0];
  }
  if (!preset.allowedFabrics.includes(state.fabric)) {
    state.fabric = preset.fabric;
  }
  $('statusPill').textContent = `Loading ${preset.short}…`;

  try {
    const next = await loadGhostGarment({
      id: state.garmentId,
      color: state.color.hex,
      fabric: state.fabric,
      printMethod: state.printMethod,
      zoneCanvases,
    });
    if (tok !== loadToken) { next.dispose(); return; }
    if (garment) { garmentHolder.remove(garment.root); garment.dispose(); }
    garment = next;
    garmentHolder.add(garment.root);
    renderAllZones();
    syncUI();
  } catch (e) {
    console.error('GLB load failed:', e);
    showToast('Model load error');
    $('statusPill').textContent = 'Model error';
  }
}

// Orbit Camera Controls
let drag = null;
const ptrs = new Map();
let pinch0 = 0, dist0 = camDist;
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
    dist0 = targetDist;
    drag = null;
  } else {
    drag = { x: e.clientX, y: e.clientY };
  }
});
canvas.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2 && pinch0 > 0) {
    const [a, b] = [...ptrs.values()];
    targetDist = Math.max(2.5, Math.min(8.0, dist0 * (pinch0 / Math.hypot(a.x - b.x, a.y - b.y))));
  } else if (drag) {
    targetYaw -= (e.clientX - drag.x) * 0.0095;
    targetPitch = Math.max(-0.5, Math.min(0.85, targetPitch + (e.clientY - drag.y) * 0.0065));
    drag.x = e.clientX; drag.y = e.clientY;
  }
});
const endPtr = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; if (!ptrs.size) drag = null; };
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); targetDist = Math.max(2.4, Math.min(8.2, targetDist + e.deltaY * 0.0025)); }, { passive: false });

function snapCamera(cam) {
  const angles = {
    front: [0, 0.04, 5.0],
    threeq: [0.42, 0.08, 5.1],
    back: [Math.PI, 0.04, 5.0],
    leftSleeve: [Math.PI / 2, 0.08, 4.4],
    rightSleeve: [-Math.PI / 2, 0.08, 4.4],
  };
  const [y, p, d] = angles[cam] || angles.front;
  targetYaw = y; targetPitch = p; targetDist = d;
  document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === cam));
}

// ---------- UI SYNC ----------
function buildGarmentRail() {
  const rail = $('garmentRail');
  rail.innerHTML = Object.values(GARMENT_PRESETS).map(p => {
    const m = GARMENT_META[p.id];
    return `<button class="tb-garment-btn ${p.id === state.garmentId ? 'active' : ''}" data-g="${p.id}" style="--gc:${m.gc};--gc-bg:${m.bg}" type="button">${m.svg}<span>${p.short}</span></button>`;
  }).join('');
  rail.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
    if (b.dataset.g === state.garmentId) return;
    state.garmentId = b.dataset.g;
    rebuildGarment();
    showToast(`${GARMENT_PRESETS[state.garmentId].name} loaded`);
  });
}

function syncFabricAndSwatches() {
  const preset = GARMENT_PRESETS[state.garmentId];
  const fab = FABRIC_PRESETS[state.fabric];

  // Macro Close-Up Square Box (crisp magnified view of actual weave difference)
  paintFabricSwatch($('macroCanvas'), state.fabric, state.color.hex, 1.35, 0.95);
  $('macroName').textContent = fab.label;
  $('macroGsm').textContent = fab.gsmRange;
  $('macroFeel').textContent = fab.feelTag;
  $('macroPrintTag').textContent = fab.sublimationOk ? 'Sublimation / DTF / Vinyl OK' : 'Best for DTF / Vinyl';
  $('activeColorName').textContent = state.color.name;

  // Print method compatibility warning!
  const warn = $('methodWarning');
  const dark = !isLightColor(state.color.hex);
  if (state.printMethod === 'sublimation' && (!fab.sublimationOk || dark)) {
    warn.classList.remove('hidden');
    warn.textContent = dark
      ? '⚠ Sublimation dark colour par nahi hota — light/white colour ya DTF / Vinyl choose karo.'
      : `⚠ ${fab.label} par Sublimation ink nahi pakadta — Polyester / Dry-Fit / Honeycomb / PP choose karo ya DTF use karo.`;
  } else {
    warn.classList.add('hidden');
  }

  // 8 fabric chips (only garment-allowed fabrics shown!)
  const fg = $('fabricGrid');
  fg.innerHTML = preset.allowedFabrics.map(fid => {
    const f = FABRIC_PRESETS[fid];
    return `<button class="tb-fab-btn ${fid === state.fabric ? 'active' : ''}" data-fab="${fid}" type="button">${f.short}</button>`;
  }).join('');
  fg.querySelectorAll('[data-fab]').forEach(b => b.onclick = () => {
    state.fabric = b.dataset.fab;
    garment?.setFabric(state.fabric);
    syncFabricAndSwatches();
    updateStatusPill();
  });

  // Textured Limited Stock Color Buttons (subtle fine cloth weave inside every button!)
  const sg = $('swatchGrid');
  sg.innerHTML = '';
  for (const c of AVAILABLE_COLORS[state.garmentId]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tb-swatch-btn ${c.hex === state.color.hex ? 'active' : ''}`;
    const cv = document.createElement('canvas');
    cv.width = 72; cv.height = 72;
    paintFabricSwatch(cv, state.fabric, c.hex, 2.5, 0.48);
    const lbl = document.createElement('span');
    lbl.textContent = c.name;
    btn.append(cv, lbl);
    btn.onclick = () => {
      state.color = c;
      garment?.setColor(c.hex);
      renderAllZones();
      syncFabricAndSwatches();
    };
    sg.appendChild(btn);
  }
}

function syncZoneButtons() {
  const html = Object.values(PRINT_ZONES).map(z =>
    `<button class="tb-zone-btn ${z.id === state.activeZone ? 'active' : ''}" data-z="${z.id}" type="button">${z.short}<small>${z.widthIn}×${z.heightIn}"</small></button>`
  ).join('');
  $('sideZoneGrid').innerHTML = html;
  $('editorZonePills').innerHTML = Object.values(PRINT_ZONES).map(z =>
    `<button class="${z.id === state.activeZone ? 'active' : ''}" data-z="${z.id}" type="button">${z.label} (${z.widthIn}×${z.heightIn}")</button>`
  ).join('');

  document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => {
    state.activeZone = b.dataset.z;
    state.selectedLayerId = getZone().layers.at(-1)?.id || null;
    snapCamera(state.activeZone);
    syncZoneButtons();
    syncLayerUI();
    if (state.viewMode === '2d') render2DEditor();
  });
}

function syncLayerUI() {
  const z = getZone();
  const list = $('layerList');
  if (!z.layers.length) {
    list.innerHTML = `<span style="font-size:11px;color:var(--muted)">No artwork yet — add photo, text or preset.</span>`;
    $('layerActions').classList.add('hidden');
    $('selectedSizeTag').textContent = '—';
    return;
  }
  list.innerHTML = z.layers.map(l =>
    `<button class="tb-layer-chip ${l.id === state.selectedLayerId ? 'active' : ''}" data-lid="${esc(l.id)}" type="button">${esc(l.kind === 'text' ? 'T: ' + l.text.slice(0, 10) : l.name)}</button>`
  ).join('');
  list.querySelectorAll('[data-lid]').forEach(b => b.onclick = () => {
    state.selectedLayerId = b.dataset.lid;
    syncLayerUI();
    if (state.viewMode === '2d') render2DEditor();
  });

  const sel = getSelectedLayer();
  $('layerActions').classList.toggle('hidden', !sel);
  $('selectedSizeTag').textContent = sel ? `${(sel.w * z.widthIn).toFixed(1)} × ${(sel.h * z.heightIn).toFixed(1)} in` : '—';
}

function updateStatusPill() {
  const m = { stable: 'Stable', walk: 'Walk', waves: 'Wind', turntable: '360°' }[state.motion];
  const f = FABRIC_PRESETS[state.fabric]?.short || 'Cotton';
  const pm = state.printMethod.toUpperCase();
  $('statusPill').textContent = `${m} · ${f} · ${pm}`;
}

function syncUI() {
  document.querySelectorAll('[data-g]').forEach(b => b.classList.toggle('active', b.dataset.g === state.garmentId));
  document.querySelectorAll('[data-method]').forEach(b => b.classList.toggle('active', b.dataset.method === state.printMethod));
  document.querySelectorAll('[data-motion]').forEach(b => b.classList.toggle('active', b.dataset.motion === state.motion));
  document.querySelectorAll('[data-qmotion]').forEach(b => b.classList.toggle('active', b.dataset.qmotion === state.motion));
  document.querySelectorAll('[data-bg]').forEach(b => b.classList.toggle('active', b.dataset.bg === state.bgMode));
  $('btnPlayPause').textContent = state.playing ? '❚❚' : '▶';
  syncFabricAndSwatches();
  syncZoneButtons();
  syncLayerUI();
  updateStatusPill();
}

function setViewMode(mode) {
  state.viewMode = mode;
  $('view3dWrap').classList.toggle('hidden', mode !== '3d');
  $('view2dWrap').classList.toggle('hidden', mode !== '2d');
  $('btnView3d').classList.toggle('active', mode === '3d');
  $('btnView2d').classList.toggle('active', mode === '2d');
  if (mode === '2d') {
    if (!state.selectedLayerId && getZone().layers.length) {
      state.selectedLayerId = getZone().layers.at(-1).id;
    }
    requestAnimationFrame(render2DEditor);
  } else {
    requestAnimationFrame(fitViewport);
  }
}

// ---------- EXPORT ENGINE MODAL ----------
function updateExportPreview() {
  const ex = state.export;
  const isRoll = ex.method === 'dtf';
  $('expSheetWrap').classList.toggle('hidden', isRoll);
  $('btnDlSvg').classList.toggle('hidden', ex.method !== 'vinyl');
  $('expMirror').checked = ex.mirror;
  $('expQty').value = ex.qty;
  $('expGap').value = ex.gap;
  $('expSheet').value = ex.sheetId;

  document.querySelectorAll('[data-expmethod]').forEach(b => b.classList.toggle('active', b.dataset.expmethod === ex.method));
  document.querySelectorAll('[data-oversize]').forEach(b => b.classList.toggle('active', b.dataset.oversize === ex.oversizeMode));

  const items = buildPackItems(state.zones, ex.zones, ex.qty, renderLayerCrop);
  if (!items.length) {
    $('expStats').textContent = 'No artwork found in selected zones — add a logo or text first.';
    const cv = $('expPreviewCanvas');
    cv.width = 400; cv.height = 240;
    cv.getContext('2d').clearRect(0, 0, 400, 240);
    $('oversizeBox').classList.add('hidden');
    ex.plan = null;
    return;
  }

  const plan = planImposition(items, {
    method: ex.method,
    sheetId: ex.sheetId,
    gap: ex.gap,
    oversizeMode: ex.oversizeMode === 'large' ? 'fit' : ex.oversizeMode,
  });
  ex.plan = plan;
  ex.pageIdx = Math.min(ex.pageIdx, Math.max(0, plan.pages.length - 1));

  // Auto-show oversize prompt whenever a design exceeds A4/selected fixed sheet!
  $('oversizeBox').classList.toggle('hidden', isRoll || plan.oversizedCount === 0);

  const lenFt = (plan.sheetH / 12).toFixed(2);
  $('expStats').textContent = isRoll
    ? `23" × ${plan.sheetH.toFixed(1)}" (${lenFt} ft) Roll · ${plan.totalItems} pieces · ${plan.efficiency}% fill · Transparent PNG`
    : `${plan.pages.length} Sheet(s) (${plan.sheetW}×${plan.sheetH}") · ${plan.totalItems} pieces · ${plan.efficiency}% fill${ex.mirror ? ' · Mirrored' : ''}`;
  $('expPageLbl').textContent = `Sheet ${ex.pageIdx + 1} / ${Math.max(1, plan.pages.length)}`;
  $('expPrev').disabled = ex.pageIdx <= 0;
  $('expNext').disabled = ex.pageIdx >= plan.pages.length - 1;

  const previewCv = renderImpositionSheet(plan, ex.pageIdx, isRoll ? 40 : 72, { mirror: ex.mirror, preview: true });
  const dst = $('expPreviewCanvas');
  dst.width = previewCv.width;
  dst.height = previewCv.height;
  dst.getContext('2d').drawImage(previewCv, 0, 0);
}

function openExportModal() {
  state.export.method = state.printMethod;
  state.export.mirror = state.printMethod !== 'dtf';
  state.export.sheetId = state.printMethod === 'vinyl' ? 'ft1' : 'a4';
  state.export.oversizeMode = 'fit';
  state.export.pageIdx = 0;
  updateExportPreview();
  $('exportDialog').showModal();
}

// ---------- EVENT BINDINGS ----------
$('btnView3d').onclick = () => setViewMode('3d');
$('btnView2d').onclick = () => setViewMode('2d');
$('btnBackTo3d').onclick = () => setViewMode('3d');
$('btnOpenEditor').onclick = () => setViewMode('2d');
$('btnOpenExport').onclick = openExportModal;
$('btnCloseExport').onclick = () => $('exportDialog').close();

document.querySelectorAll('[data-cam]').forEach(b => b.onclick = () => snapCamera(b.dataset.cam));
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-tab]').forEach(t => t.classList.toggle('active', t === b));
  document.querySelectorAll('.tb-pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + b.dataset.tab));
  $('inspector').classList.remove('collapsed');
});
$('drawerToggle').onclick = () => {
  const c = $('inspector').classList.toggle('collapsed');
  $('drawerToggle').textContent = c ? '⌃' : '⌄';
  setTimeout(fitViewport, 60);
};

document.querySelectorAll('[data-method]').forEach(b => b.onclick = () => {
  state.printMethod = b.dataset.method;
  garment?.setPrintMethod(state.printMethod);
  syncUI();
});

$('btnAddPhoto').onclick = () => $('artFileInput').click();
$('artFileInput').onchange = e => {
  const files = [...(e.target.files || [])];
  e.target.value = '';
  if (!files.length) return;
  const z = getZone();
  files.forEach((f, idx) => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const ar = im.naturalWidth / Math.max(1, im.naturalHeight);
        const w = z.id.includes('Sleeve') ? 0.65 : 0.45;
        const h = Math.min(0.65, (w * z.widthIn / ar) / z.heightIn);
        const l = { id: uid(), kind: 'image', img: im, name: f.name.replace(/\.[^.]+$/, '').slice(0, 14), x: 0.5 + idx * 0.06, y: 0.46 + idx * 0.06, w, h, rot: 0, aspect: ar };
        z.layers.push(l);
        state.selectedLayerId = l.id;
        renderZoneCanvas(z.id);
        syncLayerUI();
        setViewMode('2d');
        showToast('Added! Drag handles to resize or rotate');
      };
      im.src = r.result;
    };
    r.readAsDataURL(f);
  });
};

$('btnAddText').onclick = () => {
  const txt = $('layerTextInput').value.trim();
  if (!txt) return showToast('Enter text first');
  const z = getZone();
  const l = { id: uid(), kind: 'text', text: txt, name: txt, ink: $('layerTextColor').value, x: 0.5, y: 0.55, w: 0.65, h: 0.14, rot: 0, aspect: 4 };
  z.layers.push(l);
  state.selectedLayerId = l.id;
  $('layerTextInput').value = '';
  renderZoneCanvas(z.id);
  syncLayerUI();
  setViewMode('2d');
};

document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => {
  const p = b.dataset.preset;
  const ink = autoInk();
  state.activeZone = 'front';
  const z = state.zones.front;
  let l;
  if (p === 'chest-left') l = { id: uid(), kind: 'sample', sample: 'badge', name: 'Left Logo', ink, x: 0.72, y: 0.24, w: 0.27, h: 0.20, rot: 0, aspect: 1 };
  else if (p === 'chest-right') l = { id: uid(), kind: 'sample', sample: 'crest', name: 'Right Logo', ink, x: 0.28, y: 0.24, w: 0.27, h: 0.20, rot: 0, aspect: 1 };
  else if (p === 'bottom-front') l = { id: uid(), kind: 'sample', sample: 'box', name: 'Bottom Art', ink, x: 0.5, y: 0.68, w: 0.66, h: 0.48, rot: 0, aspect: 1 };
  else l = { id: uid(), kind: 'sample', sample: 'num', name: 'Team #07', ink, x: 0.5, y: 0.46, w: 0.56, h: 0.42, rot: 0, aspect: 1 };
  z.layers.push(l);
  state.selectedLayerId = l.id;
  renderZoneCanvas('front');
  syncZoneButtons();
  syncLayerUI();
  snapCamera('front');
  showToast('Preset layer added!');
});

$('btnLayerDup').onclick = () => {
  const l = getSelectedLayer(); if (!l) return;
  const copy = { ...l, id: uid(), x: Math.min(0.88, l.x + 0.06), y: Math.min(0.88, l.y + 0.06) };
  getZone().layers.push(copy);
  state.selectedLayerId = copy.id;
  renderZoneCanvas(state.activeZone);
  syncLayerUI();
};
$('btnLayerFit').onclick = () => {
  const l = getSelectedLayer(); if (!l) return;
  l.x = 0.5; l.y = 0.48; l.rot = 0;
  renderZoneCanvas(state.activeZone);
  syncLayerUI();
};
$('btnLayerDel').onclick = () => {
  const z = getZone();
  z.layers = z.layers.filter(x => x.id !== state.selectedLayerId);
  state.selectedLayerId = z.layers.at(-1)?.id || null;
  renderZoneCanvas(z.id);
  syncLayerUI();
};

const setMotion = m => { state.motion = m; state.playing = true; syncUI(); };
document.querySelectorAll('[data-motion]').forEach(b => b.onclick = () => setMotion(b.dataset.motion));
document.querySelectorAll('[data-qmotion]').forEach(b => b.onclick = () => setMotion(b.dataset.qmotion));
$('btnPlayPause').onclick = () => { state.playing = !state.playing; syncUI(); };
$('slSpeed').oninput = e => { state.speed = +e.target.value; $('valSpeed').textContent = state.speed.toFixed(1) + '×'; };
$('slStrength').oninput = e => { state.strength = +e.target.value; $('valStrength').textContent = Math.round(state.strength * 100) + '%'; };

document.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { state.bgMode = b.dataset.bg; applyBackdrop(); syncUI(); });
$('slExp').oninput = e => { state.exposure = +e.target.value; renderer.toneMappingExposure = state.exposure; $('valExp').textContent = state.exposure.toFixed(2); };
$('slLightAng').oninput = e => { state.lightAngle = +e.target.value; $('valLightAng').textContent = state.lightAngle + '°'; updateKeyLight(); };
$('slShadow').oninput = e => { state.shadowOpacity = +e.target.value / 100; shadowMat.opacity = state.shadowOpacity; $('valShadow').textContent = e.target.value + '%'; };

// Snapshot & 4s Video Loop
$('btnSnapPng').onclick = () => {
  const out = document.createElement('canvas');
  out.width = canvas.width; out.height = canvas.height;
  const ctx = out.getContext('2d');
  ctx.drawImage(createBackdropTexture(state.bgMode), 0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, 0);
  out.toBlob(b => b && downloadBlob(b, `CGC-${state.garmentId}-${state.fabric}.png`), 'image/png');
  showToast('Saved 3D mockup PNG');
};
let recorder = null;
$('btnRecLoop').onclick = () => {
  if (recorder?.state === 'recording') { recorder.stop(); return; }
  if (!canvas.captureStream || !window.MediaRecorder) return showToast('Recording unsupported');
  const stream = canvas.captureStream(30);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  const chunks = [];
  recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
  recorder.onstop = () => {
    downloadBlob(new Blob(chunks, { type: mime }), `CGC-${state.garmentId}-${state.motion}.webm`);
    $('btnRecLoop').textContent = '● Video';
    $('btnRecLoop').classList.remove('rec');
    showToast('Saved 4s loop video');
  };
  recorder.start();
  $('btnRecLoop').textContent = '■ Stop';
  $('btnRecLoop').classList.add('rec');
  setTimeout(() => recorder?.state === 'recording' && recorder.stop(), 4000);
};

// Export modal bindings
document.querySelectorAll('[data-expmethod]').forEach(b => b.onclick = () => {
  state.export.method = b.dataset.expmethod;
  state.export.mirror = state.export.method !== 'dtf';
  if (state.export.method === 'vinyl') state.export.sheetId = 'ft1';
  else if (state.export.method === 'sublimation') state.export.sheetId = 'a4';
  state.export.oversizeMode = 'fit';
  state.export.pageIdx = 0;
  updateExportPreview();
});
document.querySelectorAll('[data-oversize]').forEach(b => b.onclick = () => {
  const mode = b.dataset.oversize;
  if (mode === 'large') {
    state.export.sheetId = 's12x18';
    state.export.oversizeMode = 'fit';
  } else {
    state.export.oversizeMode = mode;
  }
  state.export.pageIdx = 0;
  updateExportPreview();
});
$('expQty').oninput = e => { state.export.qty = Math.max(1, Math.min(100, +e.target.value || 1)); updateExportPreview(); };
$('expGap').oninput = e => { state.export.gap = Math.max(0.05, Math.min(1, +e.target.value || 0.25)); updateExportPreview(); };
$('expSheet').onchange = e => { state.export.sheetId = e.target.value; state.export.pageIdx = 0; updateExportPreview(); };
$('expMirror').onchange = e => { state.export.mirror = e.target.checked; updateExportPreview(); };
$('expZonesRow').querySelectorAll('input').forEach(chk => chk.onchange = () => {
  state.export.zones = [...$('expZonesRow').querySelectorAll('input:checked')].map(x => x.value);
  state.export.pageIdx = 0;
  updateExportPreview();
});
$('expPrev').onclick = () => { state.export.pageIdx = Math.max(0, state.export.pageIdx - 1); updateExportPreview(); };
$('expNext').onclick = () => { state.export.pageIdx++; updateExportPreview(); };

$('btnDlCurrentPng').onclick = async () => {
  const plan = state.export.plan; if (!plan) return;
  showToast('Rendering 300 PPI PNG…');
  // Cap DTF roll preview height to safe browser canvas limit (~14000 px) while keeping 300 PPI where possible
  const maxDimDpi = plan.sheetH > 40 ? Math.floor(14000 / plan.sheetH) : 300;
  const dpi = Math.min(300, Math.max(150, maxDimDpi));
  const cv = renderImpositionSheet(plan, state.export.pageIdx, dpi, { mirror: state.export.mirror, preview: false });
  const raw = await new Promise(r => cv.toBlob(r, 'image/png'));
  const tagged = await pngWithDpi(raw, dpi);
  downloadBlob(tagged, `CGC-${plan.method}-sheet-${state.export.pageIdx + 1}-${dpi}dpi.png`);
  showToast(`Downloaded ${dpi} PPI PNG`);
};
$('btnDlZip').onclick = async () => {
  const plan = state.export.plan; if (!plan) return;
  showToast('Building sheets ZIP…');
  const dpi = plan.sheetH > 40 ? 150 : 220;
  const files = [];
  for (let i = 0; i < plan.pages.length; i++) {
    const cv = renderImpositionSheet(plan, i, dpi, { mirror: state.export.mirror, preview: false });
    const raw = await new Promise(r => cv.toBlob(r, 'image/png'));
    files.push({ name: `${plan.method}-sheet-${i + 1}.png`, data: await pngWithDpi(raw, dpi) });
  }
  await zipAndDownload(files, `CGC-${plan.method}-sheets.zip`);
  showToast('ZIP exported!');
};
$('btnDlSvg').onclick = () => {
  const plan = state.export.plan; if (!plan) return;
  const svg = buildVinylCutSvg(plan, state.export.pageIdx);
  downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `CGC-vinyl-cut-sheet-${state.export.pageIdx + 1}.svg`);
  showToast('Downloaded Vinyl Cut SVG');
};

// Resize & Render Loop
function fitViewport() {
  const wrap = $('view3dWrap');
  const w = Math.max(10, wrap.clientWidth);
  const h = Math.max(10, wrap.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (state.viewMode === '2d') size2DSheet();
}
new ResizeObserver(fitViewport).observe($('stageWrap'));
fitViewport();

const _initG = new URLSearchParams(location.search).get('garment');
if (_initG && GARMENT_PRESETS[_initG]) state.garmentId = _initG;
buildGarmentRail();
rebuildGarment();

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.motion === 'turntable' && state.playing && !drag) targetYaw += dt * 0.72 * state.speed;

  const ease = 1 - Math.exp(-dt * 9);
  camYaw += (targetYaw - camYaw) * ease;
  camPitch += (targetPitch - camPitch) * ease;
  camDist += (targetDist - camDist) * ease;
  camera.position.set(Math.sin(camYaw) * Math.cos(camPitch) * camDist, Math.sin(camPitch) * camDist, Math.cos(camYaw) * Math.cos(camPitch) * camDist);
  camera.lookAt(0, 0, 0);

  if (garment) {
    garment.updateAnimation(state.playing ? dt : 0, state.motion, state.speed, state.strength);
    const lift = garment.garmentPivot?.position.y || 0;
    shadowPlane.scale.set(1 - lift * 1.4, 1 - lift * 1.4, 1);
    shadowMat.opacity = state.shadowOpacity * Math.max(0.65, 1 - lift * 2.2);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
