/* Standalone Ghost Apparel Studio Controller (GLB Edition)
 * Powered by real CC0 1.0 sculpted 3D garment models + DecalGeometry + Ghost-Walk deformation.
 * Completely independent from dist/ — ready to drop into City Gift Studio later.
 */
import { GARMENT_PRESETS, loadGhostGarment } from './ghost-garments.js';
import {
  buildStudioEnvironment,
  createBackdropTexture,
  createContactShadowTexture,
  FABRIC_PRESETS,
} from './fabric-pbr.js';

const T = window.THREE;
const $ = id => document.getElementById(id);

const GARMENT_ICONS = {
  regular: `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M22 8c3 5 17 5 20 0l10 4 9 11-9 9-6-6v24H18V26l-6 6-9-9 9-11 10-4Z"/></svg>`,
  round:   `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M21 8l11 12 11-12 9 4 8 10-8 8-6-5v25H18V25l-6 5-8-8 8-10 9-4Z"/></svg>`,
  drop:    `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M23 9c3 4 15 4 18 0l12 4 9 17-11 5-4-9v24H17V26l-4 9-11-5 9-17 12-4Z"/></svg>`,
  polo:    `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M22 10l10 7 10-7 10 3 9 11-9 8-6-5v23H18V27l-6 5-9-8 9-11 10-3Z"/><path d="M22 10l5-4 5 7 5-7 5 4M32 17v11"/></svg>`,
  hoodie:  `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M20 14c0-7 5-11 12-11s12 4 12 11l9 4 7 25-8 2-4-16v21H16V29l-4 16-8-2 7-25 9-4Z"/><path d="M22 14c4 4 16 4 20 0M24 38h16l2 7H22l2-7ZM28 19v9M36 19v10"/></svg>`,
  sports:  `<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M21 8l11 9 11-9 9 4 9 11-9 8-6-5v24H18V26l-6 5-9-8 9-11 9-4Z"/><path d="M21 8l-3 18M43 8l3 18"/></svg>`,
};

const SWATCH_COLORS = [
  '#2a2e38', '#f2eee7', '#7b8977', '#20364f', '#b5283a',
  '#15161b', '#c9b9a3', '#6e4e44', '#4e5d73', '#d9a441',
  '#5d6b80',
];

const ACCENT_COLORS = [
  '#f2ece1', '#181a20', '#c42b3c', '#1f354d', '#d9a441',
  '#75826f', '#ffffff', '#484d57', '#a6b1be', '#9f2a3b',
  '#384459',
];

const state = {
  garmentId: 'regular',
  color: GARMENT_PRESETS.regular.defaultColor,
  fabric: GARMENT_PRESETS.regular.fabric,
  gsm: GARMENT_PRESETS.regular.gsm,
  side: 'front',
  interaction: 'orbit',
  motion: 'walk',
  playing: true,
  speed: 1.0,
  strength: 1.0,
  puffPrint: false,
  bgMode: 'studio',
  exposure: 1.12,
  lightAngle: -32,
  shadowOpacity: 0.36,
  art: {
    front: { sample: 'street', img: null, text: '', textColor: '#f4efe6', font: 'Georgia, serif', scale: 0.62, x: 0.5, y: 0.58, rot: 0 },
    back:  { sample: 'minimal', img: null, text: '', textColor: '#f4efe6', font: 'Georgia, serif', scale: 0.58, x: 0.5, y: 0.58, rot: 0 },
  },
};

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

// Centered high-res artwork canvases (DecalGeometry handles scale/position/rotation in 3D!)
const PRINT_RES = 1024;
const frontCanvas = document.createElement('canvas');
const backCanvas = document.createElement('canvas');
frontCanvas.width = backCanvas.width = PRINT_RES;
frontCanvas.height = backCanvas.height = PRINT_RES;

function contrastInk(hex) {
  const c = new T.Color(hex);
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  return lum > 0.55 ? '#1c1a1e' : '#f5f1ea';
}

function drawSampleGraphic(ctx, sample, ink) {
  ctx.save();
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (sample === 'minimal') {
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(0, -18, 230, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 175px "Georgia", serif';
    ctx.fillText('CG', 0, -10);
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText('STUDIO EDITION', 0, 295);
  } else if (sample === 'street') {
    ctx.lineWidth = 16;
    ctx.strokeRect(-370, -330, 740, 660);
    ctx.lineWidth = 7;
    ctx.strokeRect(-338, -298, 676, 596);
    ctx.font = '800 58px system-ui, sans-serif';
    ctx.fillText('CITY GIFT CLUB', 0, -190);
    ctx.beginPath();
    ctx.moveTo(-250, -120);
    ctx.lineTo(250, -120);
    ctx.stroke();
    ctx.font = '700 175px "Georgia", serif';
    ctx.fillText('2027', 0, 26);
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText('HEAVYWEIGHT APPAREL', 0, 178);
    ctx.font = '600 32px ui-monospace, monospace';
    ctx.fillText('EST. • NO. 014 / LIMITED', 0, 245);
  } else if (sample === 'sport') {
    ctx.font = '900 460px "Arial Black", Impact, sans-serif';
    ctx.fillText('07', 0, 8);
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.fillText('ATHLETICS', 0, -290);
    ctx.fillRect(-260, 235, 520, 20);
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText('PERFORMANCE DIVISION', 0, 305);
  }
  ctx.restore();
}

function renderArtCanvas(side) {
  const cv = side === 'front' ? frontCanvas : backCanvas;
  const ctx = cv.getContext('2d');
  const a = state.art[side];
  ctx.clearRect(0, 0, PRINT_RES, PRINT_RES);

  const ink = contrastInk(state.color);
  ctx.save();
  ctx.translate(PRINT_RES / 2, PRINT_RES / 2);

  if (a.img) {
    const ar = a.img.naturalWidth / Math.max(1, a.img.naturalHeight);
    let drawW = PRINT_RES * 0.88;
    let drawH = drawW / ar;
    if (drawH > PRINT_RES * 0.88) {
      drawH = PRINT_RES * 0.88;
      drawW = drawH * ar;
    }
    ctx.drawImage(a.img, -drawW / 2, -drawH / 2, drawW, drawH);
  } else if (a.text) {
    ctx.fillStyle = a.textColor || ink;
    ctx.font = `800 185px ${a.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(a.text, 0, 0, PRINT_RES * 0.86);
  } else if (a.sample && a.sample !== 'none') {
    drawSampleGraphic(ctx, a.sample, ink);
  }
  ctx.restore();

  garment?.refreshPrints();
}

// ---------- THREE.JS STUDIO SCENE ----------
const canvas = $('sceneCanvas');
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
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
let camYaw = 0.24;
let camPitch = 0.06;
let camDist = 5.15;
let targetYaw = camYaw;
let targetPitch = camPitch;
let targetDist = camDist;
let targetLookY = 0.0;
let currentLookY = 0.0;

// Softbox 3-point lighting calibrated for real baked GLB normals
const hemiLight = new T.HemisphereLight(0xfaf8f5, 0x7b7268, 0.62);
scene.add(hemiLight);

const keyLight = new T.DirectionalLight(0xfff7ec, 1.85);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 16;
const sd = 2.6;
keyLight.shadow.camera.left = -sd;
keyLight.shadow.camera.right = sd;
keyLight.shadow.camera.top = sd;
keyLight.shadow.camera.bottom = -sd;
keyLight.shadow.bias = -0.0008;
scene.add(keyLight);

const fillLight = new T.DirectionalLight(0xeef3ff, 0.58);
fillLight.position.set(4.5, 1.5, 3.8);
scene.add(fillLight);

const rimLight = new T.DirectionalLight(0xffffff, 1.05);
rimLight.position.set(0.8, 3.0, -5.0);
scene.add(rimLight);

function updateKeyLightPosition() {
  const rad = (state.lightAngle * Math.PI) / 180;
  keyLight.position.set(Math.sin(rad) * 5.2, 4.4, Math.cos(rad) * 5.2);
}
updateKeyLightPosition();

const stageWrap = $('stageWrap');
function applyBackdrop() {
  const cv = createBackdropTexture(state.bgMode);
  const url = cv.toDataURL('image/jpeg', 0.88);
  stageWrap.style.backgroundImage = `url(${url})`;
  stageWrap.style.backgroundSize = 'cover';
  stageWrap.style.backgroundPosition = 'center';
  if (state.bgMode === 'dark') {
    hemiLight.intensity = 0.44;
    rimLight.intensity = 1.9;
    keyLight.intensity = 1.95;
  } else {
    hemiLight.intensity = 0.62;
    rimLight.intensity = 1.05;
    keyLight.intensity = 1.85;
  }
}
applyBackdrop();

const shadowMat = new T.MeshBasicMaterial({
  map: createContactShadowTexture(),
  transparent: true,
  opacity: state.shadowOpacity,
  depthWrite: false,
});
const shadowPlane = new T.Mesh(new T.PlaneGeometry(2.6, 1.6), shadowMat);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -1.30;
scene.add(shadowPlane);

const garmentHolder = new T.Group();
scene.add(garmentHolder);
let garment = null;
let loadToken = 0;

async function rebuildGarment(preserveColors = false) {
  const tok = ++loadToken;
  const preset = GARMENT_PRESETS[state.garmentId];
  const nextColor = preserveColors ? state.color : preset.defaultColor;
  const nextFabric = preserveColors ? state.fabric : preset.fabric;
  const nextGsm = preserveColors ? state.gsm : preset.gsm;

  $('statusPill').textContent = `Loading ${preset.short}…`;

  try {
    const next = await loadGhostGarment({
      id: state.garmentId,
      color: nextColor,
      fabric: nextFabric,
      gsm: nextGsm,
      frontCanvas,
      backCanvas,
      puffPrint: state.puffPrint,
      artState: state.art,
    });
    if (tok !== loadToken) {
      next.dispose();
      return;
    }
    state.color = nextColor;
    state.fabric = nextFabric;
    state.gsm = nextGsm;
    if (garment) {
      garmentHolder.remove(garment.root);
      garment.dispose();
    }
    garment = next;
    garmentHolder.add(garment.root);
    renderArtCanvas('front');
    renderArtCanvas('back');
    syncUI();
    updateStatusPill();
  } catch (err) {
    console.error('GLB load failed:', err);
    showToast('Failed to load 3D model');
    $('statusPill').textContent = 'Model load error';
  }
}

let decalTimer = null;
function scheduleDecalRebuild() {
  clearTimeout(decalTimer);
  decalTimer = setTimeout(() => {
    garment?.rebuildDecals(state.art);
  }, 16);
}

function updateStatusPill() {
  const mLabels = { stable: 'Stable', walk: 'Walk', waves: 'Wind', turntable: '360°' };
  const fLabel = FABRIC_PRESETS[state.fabric]?.label || 'Cotton';
  $('statusPill').textContent = `${mLabels[state.motion]} · ${fLabel} · ${state.gsm} GSM`;
}

// ---------- UI POPULATION & SYNC ----------
function buildGarmentRail() {
  const rail = $('garmentRail');
  rail.innerHTML = Object.values(GARMENT_PRESETS)
    .map(
      p => `<button class="garment-card ${p.id === state.garmentId ? 'active' : ''}" data-garment="${p.id}" type="button">
        ${GARMENT_ICONS[p.id]}
        <span>${p.short}</span>
      </button>`
    )
    .join('');

  rail.querySelectorAll('[data-garment]').forEach(btn => {
    btn.onclick = () => {
      if (btn.dataset.garment === state.garmentId) return;
      state.garmentId = btn.dataset.garment;
      rebuildGarment(false);
      showToast(`Loaded ${GARMENT_PRESETS[state.garmentId].name}`);
    };
  });
}

function buildSwatches(containerId, colors, current, onPick) {
  const el = $(containerId);
  el.innerHTML =
    colors
      .map(
        c => `<button class="swatch ${c.toLowerCase() === current.toLowerCase() ? 'active' : ''}" data-c="${c}" style="--sw:${c}" title="${c}" aria-label="${c}" type="button"></button>`
      )
      .join('') +
    `<label class="swatch-picker-wrap" title="Custom color"><input type="color" value="${current}" aria-label="Custom color picker" /></label>`;
  el.querySelectorAll('[data-c]').forEach(b => (b.onclick = () => onPick(b.dataset.c)));
  el.querySelector('input[type=color]').oninput = e => onPick(e.target.value);
}

function syncUI() {
  document.querySelectorAll('[data-garment]').forEach(b => b.classList.toggle('active', b.dataset.garment === state.garmentId));
  document.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('active', b.dataset.side === state.side));

  $('modeOrbit').classList.toggle('active', state.interaction === 'orbit');
  $('modePlace').classList.toggle('active', state.interaction === 'place');
  canvas.classList.toggle('place-mode', state.interaction === 'place');
  $('stageHint').textContent = state.interaction === 'place'
    ? 'Drag directly on 3D garment to move print'
    : 'Drag to orbit · Scroll to zoom';

  const a = state.art[state.side];
  $('slScale').value = Math.round(a.scale * 100);
  $('valScale').textContent = Math.round(a.scale * 100) + '%';
  $('slX').value = Math.round(a.x * 100);
  $('valX').textContent = Math.round(a.x * 100) + '%';
  $('slY').value = Math.round(a.y * 100);
  $('valY').textContent = Math.round(a.y * 100) + '%';
  $('slRot').value = Math.round(a.rot);
  $('valRot').textContent = Math.round(a.rot) + '°';
  $('designText').value = a.text;
  $('textColor').value = a.textColor;
  $('textFont').value = a.font;
  $('chkPuff').checked = state.puffPrint;

  $('hexInput').value = state.color.toUpperCase();
  buildSwatches('mainSwatches', SWATCH_COLORS, state.color, hex => {
    state.color = hex;
    $('hexInput').value = hex.toUpperCase();
    garment?.setColor(hex);
    renderArtCanvas('front');
    renderArtCanvas('back');
    syncSwatchActives();
  });

  // Hide accent trim control when GLB uses unified baked texture
  $('accentBlock').style.display = 'none';

  document.querySelectorAll('[data-fabric]').forEach(b => b.classList.toggle('active', b.dataset.fabric === state.fabric));
  $('slGsm').value = state.gsm;
  $('valGsm').textContent = state.gsm;

  document.querySelectorAll('[data-motion]').forEach(b => b.classList.toggle('active', b.dataset.motion === state.motion));
  document.querySelectorAll('[data-quick-motion]').forEach(b => b.classList.toggle('active', b.dataset.quickMotion === state.motion));
  $('btnPlayPause').textContent = state.playing ? '❚❚' : '▶';
  $('valSpeed').textContent = state.speed.toFixed(1) + '×';
  $('valStrength').textContent = Math.round(state.strength * 100) + '%';

  document.querySelectorAll('[data-bg]').forEach(b => b.classList.toggle('active', b.dataset.bg === state.bgMode));
  if (garment) updateStatusPill();
}

function syncSwatchActives() {
  $('mainSwatches').querySelectorAll('[data-c]').forEach(b => b.classList.toggle('active', b.dataset.c.toLowerCase() === state.color.toLowerCase()));
}

// ---------- INTERACTIVE CAMERA & DIRECT 3D RAYCAST PLACEMENT ----------
const raycaster = new T.Raycaster();
const ndc = new T.Vector2();
let activeDrag = null;
const activePointers = new Map();
let pinchStartDist = 0;
let pinchStartCamDist = camDist;

function hitGarmentPoint(e) {
  if (!garment) return null;
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(garment.rayTargets, false);
  if (!hits.length) return null;
  const pt = hits[0].point;
  const side = pt.z >= 0 ? 'front' : 'back';
  const preset = GARMENT_PRESETS[state.garmentId];
  const cfg = side === 'front' ? preset.decalFront : preset.decalBack;
  const x = Math.max(0.14, Math.min(0.86, 0.5 + (pt.x / 0.72) * (side === 'front' ? 1 : -1)));
  const y = Math.max(0.12, Math.min(0.88, 0.5 + (pt.y - cfg.y) / 0.90));
  return { side, x, y };
}

canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    pinchStartCamDist = targetDist;
    activeDrag = null;
    return;
  }

  if (state.interaction === 'place') {
    const hit = hitGarmentPoint(e);
    if (hit) {
      state.side = hit.side;
      state.art[state.side].x = hit.x;
      state.art[state.side].y = hit.y;
      garment?.rebuildDecals(state.art);
      syncUI();
      activeDrag = { kind: 'place' };
      return;
    }
  }
  activeDrag = { kind: 'orbit', x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointermove', e => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (pinchStartDist > 0) {
      targetDist = Math.max(2.4, Math.min(8.2, pinchStartCamDist * (pinchStartDist / dist)));
    }
    return;
  }

  if (!activeDrag) return;
  if (activeDrag.kind === 'place') {
    const hit = hitGarmentPoint(e);
    if (hit) {
      state.side = hit.side;
      state.art[state.side].x = hit.x;
      state.art[state.side].y = hit.y;
      scheduleDecalRebuild();
      $('slX').value = Math.round(hit.x * 100);
      $('valX').textContent = Math.round(hit.x * 100) + '%';
      $('slY').value = Math.round(hit.y * 100);
      $('valY').textContent = Math.round(hit.y * 100) + '%';
    }
  } else {
    targetYaw -= (e.clientX - activeDrag.x) * 0.0095;
    targetPitch = Math.max(-0.55, Math.min(0.95, targetPitch + (e.clientY - activeDrag.y) * 0.0065));
    activeDrag.x = e.clientX;
    activeDrag.y = e.clientY;
  }
});

const endPointer = e => {
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) pinchStartDist = 0;
  if (!activePointers.size) activeDrag = null;
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    targetDist = Math.max(2.3, Math.min(8.4, targetDist + e.deltaY * 0.0025));
  },
  { passive: false }
);

// ---------- EVENT BINDINGS ----------
function setCameraPreset(yaw, pitch, dist, lookY = 0.0, activeBtnId) {
  targetYaw = yaw;
  targetPitch = pitch;
  targetDist = dist;
  targetLookY = lookY;
  document.querySelectorAll('.stage-top-pills .pill-btn').forEach(b => b.classList.toggle('active', b.id === activeBtnId));
}

$('camFront').onclick = () => setCameraPreset(0, 0.04, 5.05, 0.0, 'camFront');
$('camThreeQ').onclick = () => setCameraPreset(0.38, 0.08, 5.15, 0.0, 'camThreeQ');
$('camSide').onclick = () => setCameraPreset(Math.PI / 2, 0.05, 5.15, 0.0, 'camSide');
$('camBack').onclick = () => setCameraPreset(Math.PI, 0.04, 5.05, 0.0, 'camBack');
$('camCollar').onclick = () => setCameraPreset(0.16, 0.56, 2.8, 0.58, 'camCollar');

$('modeOrbit').onclick = () => { state.interaction = 'orbit'; syncUI(); };
$('modePlace').onclick = () => { state.interaction = 'place'; syncUI(); showToast('Tap chest or back to place artwork'); };

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + btn.dataset.tab));
    $('inspector').classList.remove('collapsed');
    $('drawerToggle').textContent = '⌄';
  };
});
$('drawerToggle').onclick = () => {
  const collapsed = $('inspector').classList.toggle('collapsed');
  $('drawerToggle').textContent = collapsed ? '⌃' : '⌄';
  setTimeout(fitViewport, 60);
};

document.querySelectorAll('[data-side]').forEach(btn => {
  btn.onclick = () => {
    state.side = btn.dataset.side;
    setCameraPreset(state.side === 'front' ? 0.14 : Math.PI - 0.14, 0.05, 4.9, 0.0, state.side === 'front' ? 'camFront' : 'camBack');
    syncUI();
  };
});

$('btnUploadArt').onclick = () => $('artFileInput').click();
$('artFileInput').onchange = e => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const im = new Image();
    im.onload = () => {
      state.art[state.side].img = im;
      state.art[state.side].text = '';
      renderArtCanvas(state.side);
      garment?.rebuildDecals(state.art);
      showToast('Artwork projected onto 3D garment!');
    };
    im.src = reader.result;
  };
  reader.readAsDataURL(file);
};

$('btnClearArt').onclick = () => {
  Object.assign(state.art[state.side], { img: null, text: '', sample: 'none' });
  renderArtCanvas(state.side);
  syncUI();
};

$('btnApplyText').onclick = () => {
  const a = state.art[state.side];
  a.img = null;
  a.sample = 'none';
  a.text = $('designText').value.trim();
  a.textColor = $('textColor').value;
  a.font = $('textFont').value;
  renderArtCanvas(state.side);
  garment?.rebuildDecals(state.art);
  showToast(a.text ? 'Text projected onto 3D garment' : 'Cleared text');
};
$('textColor').oninput = () => {
  const a = state.art[state.side];
  if (a.text) { a.textColor = $('textColor').value; renderArtCanvas(state.side); }
};
$('textFont').onchange = () => {
  const a = state.art[state.side];
  if (a.text) { a.font = $('textFont').value; renderArtCanvas(state.side); }
};

document.querySelectorAll('[data-sample]').forEach(btn => {
  btn.onclick = () => {
    const a = state.art[state.side];
    a.img = null;
    a.text = '';
    a.sample = btn.dataset.sample;
    renderArtCanvas(state.side);
    garment?.rebuildDecals(state.art);
    syncUI();
  };
});

const bindArtSlider = (id, outId, key, format, scale = 1) => {
  $(id).oninput = e => {
    state.art[state.side][key] = Number(e.target.value) / scale;
    $(outId).textContent = format(e.target.value);
    scheduleDecalRebuild();
  };
};
bindArtSlider('slScale', 'valScale', 'scale', v => v + '%', 100);
bindArtSlider('slX', 'valX', 'x', v => v + '%', 100);
bindArtSlider('slY', 'valY', 'y', v => v + '%', 100);
bindArtSlider('slRot', 'valRot', 'rot', v => v + '°', 1);

$('chkPuff').onchange = e => {
  state.puffPrint = e.target.checked;
  garment?.setPuffPrint(state.puffPrint);
  showToast(state.puffPrint ? 'Raised puff print enabled' : 'Standard DTG print');
};

$('hexInput').onchange = e => {
  const v = e.target.value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) {
    state.color = v;
    garment?.setColor(v);
    renderArtCanvas('front');
    renderArtCanvas('back');
    syncSwatchActives();
  } else {
    $('hexInput').value = state.color.toUpperCase();
  }
};

document.querySelectorAll('[data-fabric]').forEach(btn => {
  btn.onclick = () => {
    state.fabric = btn.dataset.fabric;
    state.gsm = FABRIC_PRESETS[state.fabric].defaultGsm;
    garment?.setFabric(state.fabric, state.gsm);
    syncUI();
  };
});

$('slGsm').oninput = e => {
  state.gsm = Number(e.target.value);
  $('valGsm').textContent = state.gsm;
  garment?.setFabric(state.fabric, state.gsm);
  updateStatusPill();
};

const setMotion = mode => {
  state.motion = mode;
  state.playing = true;
  syncUI();
};
document.querySelectorAll('[data-motion]').forEach(b => (b.onclick = () => setMotion(b.dataset.motion)));
document.querySelectorAll('[data-quick-motion]').forEach(b => (b.onclick = () => setMotion(b.dataset.quickMotion)));
$('btnPlayPause').onclick = () => {
  state.playing = !state.playing;
  syncUI();
};
$('slSpeed').oninput = e => {
  state.speed = Number(e.target.value);
  $('valSpeed').textContent = state.speed.toFixed(1) + '×';
};
$('slStrength').oninput = e => {
  state.strength = Number(e.target.value);
  $('valStrength').textContent = Math.round(state.strength * 100) + '%';
};

document.querySelectorAll('[data-bg]').forEach(b => {
  b.onclick = () => {
    state.bgMode = b.dataset.bg;
    applyBackdrop();
    syncUI();
  };
});
$('slExp').oninput = e => {
  state.exposure = Number(e.target.value);
  renderer.toneMappingExposure = state.exposure;
  $('valExp').textContent = state.exposure.toFixed(2);
};
$('slLightAng').oninput = e => {
  state.lightAngle = Number(e.target.value);
  $('valLightAng').textContent = state.lightAngle + '°';
  updateKeyLightPosition();
};
$('slShadow').oninput = e => {
  state.shadowOpacity = Number(e.target.value) / 100;
  shadowMat.opacity = state.shadowOpacity;
  $('valShadow').textContent = e.target.value + '%';
};

$('btnSnapshot').onclick = () => {
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d');
  const bg = createBackdropTexture(state.bgMode);
  ctx.drawImage(bg, 0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, 0);
  out.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ghost-${state.garmentId}-${state.motion}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Exported high-res PNG snapshot');
  }, 'image/png');
};

let recorder = null;
$('btnRecord').onclick = () => {
  if (recorder && recorder.state === 'recording') {
    recorder.stop();
    return;
  }
  if (!canvas.captureStream || !window.MediaRecorder) {
    return showToast('Video recording unsupported in this browser');
  }
  const stream = canvas.captureStream(30);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  const chunks = [];
  recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_500_000 });
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ghost-${state.garmentId}-${state.motion}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    $('btnRecord').textContent = 'Record Loop';
    $('btnRecord').classList.remove('recording');
    showToast('Saved 3D motion loop (.webm)');
  };
  recorder.start();
  $('btnRecord').textContent = 'Stop • REC';
  $('btnRecord').classList.add('recording');
  showToast('Recording 4s loop…');
  setTimeout(() => { if (recorder && recorder.state === 'recording') recorder.stop(); }, 4000);
};

function fitViewport() {
  const w = Math.max(10, stageWrap.clientWidth);
  const h = Math.max(10, stageWrap.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(fitViewport).observe(stageWrap);
fitViewport();

const _initGarment = new URLSearchParams(location.search).get('garment');
if (_initGarment && GARMENT_PRESETS[_initGarment]) state.garmentId = _initGarment;
buildGarmentRail();
rebuildGarment(false);

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.motion === 'turntable' && state.playing && !activeDrag) {
    targetYaw += dt * 0.72 * state.speed;
  }

  const ease = 1 - Math.exp(-dt * 9);
  camYaw += (targetYaw - camYaw) * ease;
  camPitch += (targetPitch - camPitch) * ease;
  camDist += (targetDist - camDist) * ease;
  currentLookY += (targetLookY - currentLookY) * ease;

  const cx = Math.sin(camYaw) * Math.cos(camPitch) * camDist;
  const cy = Math.sin(camPitch) * camDist + currentLookY;
  const cz = Math.cos(camYaw) * Math.cos(camPitch) * camDist;
  camera.position.set(cx, cy, cz);
  camera.lookAt(0, currentLookY, 0);

  if (garment) {
    garment.updateAnimation(state.playing ? dt : 0, state.motion, state.speed, state.strength);
    const lift = garment.garmentPivot?.position.y || 0;
    const sScale = 1 - lift * 1.4;
    shadowPlane.scale.set(sScale, sScale, 1);
    shadowMat.opacity = state.shadowOpacity * Math.max(0.65, 1 - lift * 2.2);
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
