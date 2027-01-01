/* Real 3D Garment GLB Engine — V2 Toy Block Edition
 * 5 Optimized CC0 glTF 2.0 Garments (620–645 KB each, V-Neck removed):
 *   Regular T-Shirt, Drop-Shoulder, Collar Polo, Heavy Hoodie, Sports Jersey
 *
 * Features:
 *  - Limited realistic stock colors per garment (no open rainbow wheel)
 *  - Composite 3D weave texture blending baked GLB folds + live Indian fabric weaves
 *  - 4 Print Zones with DecalGeometry: Front, Back, Left Sleeve, Right Sleeve
 *  - 3 Print Methods: Sublimation (matte, light poly only), DTF (opaque satin), Vinyl (crisp HTV)
 *  - Synchronized Ghost-Walking, Wind/Waves, 360° Rotate & Stable/Still animation
 */
import { FABRIC_PRESETS, getFabricMaps } from './fabric-pbr.js?v=5';

const T = window.THREE;

function toLinearColor(hex, mult = 1.0) {
  const c = new T.Color(hex);
  if (c.convertSRGBToLinear) c.convertSRGBToLinear();
  if (mult !== 1.0) c.multiplyScalar(mult);
  return c;
}

export function isLightColor(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum >= 0.56;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Curated stock colors per garment (edit this single table to match real inventory!)
export const AVAILABLE_COLORS = {
  regular: [
    { name: 'Heather Steel', hex: '#94acc0' },
    { name: 'Off-White',     hex: '#f2eee6' },
    { name: 'Warm Sand',     hex: '#d5c6b0' },
    { name: 'Sage Leaf',     hex: '#84a089' },
    { name: 'Coral Red',     hex: '#cb4b5c' },
    { name: 'Slate Navy',    hex: '#2b415e' },
    { name: 'Charcoal',      hex: '#2d3139' },
    { name: 'Jet Black',     hex: '#1c1d22' },
  ],
  drop: [
    { name: 'Warm Stone',    hex: '#cfc7b8' },
    { name: 'Dusty Sage',    hex: '#879886' },
    { name: 'Sky Grey',      hex: '#9fb0bf' },
    { name: 'Off-White',     hex: '#f4f0e8' },
    { name: 'Cocoa',         hex: '#6a5347' },
    { name: 'Charcoal',      hex: '#2e3138' },
  ],
  polo: [
    { name: 'Powder Blue',   hex: '#8ca9c4' },
    { name: 'Pearl White',   hex: '#f3f0ea' },
    { name: 'Mint Sage',     hex: '#8fa99b' },
    { name: 'Slate Navy',    hex: '#27405d' },
    { name: 'Maroon',        hex: '#7e2a38' },
    { name: 'Classic Black', hex: '#1f2026' },
  ],
  hoodie: [
    { name: 'Ash Grey',      hex: '#b5b8bd' },
    { name: 'Warm Cream',    hex: '#eae3d6' },
    { name: 'Olive Grey',    hex: '#7a8576' },
    { name: 'Steel Blue',    hex: '#5c7591' },
    { name: 'Charcoal',      hex: '#2f323a' },
    { name: 'Jet Black',     hex: '#1a1b20' },
  ],
  sports: [
    { name: 'Ice White',     hex: '#f3f4f6' },
    { name: 'Sky Cyan',      hex: '#6da9d2' },
    { name: 'Coral Red',     hex: '#d24552' },
    { name: 'Royal Blue',    hex: '#2c5fb0' },
    { name: 'Mint Lime',     hex: '#7ab896' },
    { name: 'Dark Slate',    hex: '#262b35' },
  ],
};

export const PRINT_ZONES = {
  front:       { id: 'front',       label: 'Front',        short: 'Front',  widthIn: 12, heightIn: 16, canvasW: 768, canvasH: 1024 },
  back:        { id: 'back',        label: 'Back',         short: 'Back',   widthIn: 12, heightIn: 16, canvasW: 768, canvasH: 1024 },
  leftSleeve:  { id: 'leftSleeve',  label: 'Left Sleeve',  short: 'L-Arm',  widthIn: 4,  heightIn: 4,  canvasW: 512, canvasH: 512 },
  rightSleeve: { id: 'rightSleeve', label: 'Right Sleeve', short: 'R-Arm',  widthIn: 4,  heightIn: 4,  canvasW: 512, canvasH: 512 },
};

export const GARMENT_PRESETS = {
  regular: {
    id: 'regular',
    name: 'Regular T-Shirt',
    short: 'T-Shirt',
    url: 'models/regular.glb',
    fabric: 'cotton',
    allowedFabrics: ['cotton', 'dryfit', 'honeycomb', 'polyester', 'pp', 'micropp'],
    gsm: 190,
    decal: {
      front:       { x: 0, y: 0.22, z: 0.35, w: 0.62, h: 0.82, depth: 0.50 },
      back:        { x: 0, y: 0.18, z: -0.35, w: 0.62, h: 0.82, depth: 0.50 },
      leftSleeve:  { x: 0.66, y: 0.36, z: 0.0, w: 0.23, h: 0.23, depth: 0.20 },
      rightSleeve: { x: -0.66, y: 0.36, z: 0.0, w: 0.23, h: 0.23, depth: 0.20 },
    },
    sleeveXStart: 0.34,
    sleeveXEnd: 0.78,
  },
  drop: {
    id: 'drop',
    name: 'Drop-Shoulder',
    short: 'Drop-Sh.',
    url: 'models/drop.glb',
    fabric: 'fleece',
    allowedFabrics: ['cotton', 'fleece', 'honeycomb', 'pp', 'micropp'],
    gsm: 280,
    decal: {
      front:       { x: 0, y: 0.22, z: 0.35, w: 0.68, h: 0.90, depth: 0.50 },
      back:        { x: 0, y: 0.18, z: -0.35, w: 0.68, h: 0.90, depth: 0.50 },
      leftSleeve:  { x: 0.70, y: 0.30, z: 0.0, w: 0.25, h: 0.25, depth: 0.20 },
      rightSleeve: { x: -0.70, y: 0.30, z: 0.0, w: 0.25, h: 0.25, depth: 0.20 },
    },
    sleeveXStart: 0.38,
    sleeveXEnd: 0.84,
  },
  polo: {
    id: 'polo',
    name: 'Collar Polo',
    short: 'Polo',
    url: 'models/polo.glb',
    fabric: 'pique',
    allowedFabrics: ['pique', 'cotton', 'dryfit', 'honeycomb', 'micropp'],
    gsm: 240,
    decal: {
      front:       { x: 0, y: 0.14, z: 0.35, w: 0.56, h: 0.74, depth: 0.50 },
      back:        { x: 0, y: 0.18, z: -0.35, w: 0.60, h: 0.80, depth: 0.50 },
      leftSleeve:  { x: 0.60, y: 0.36, z: 0.0, w: 0.20, h: 0.20, depth: 0.18 },
      rightSleeve: { x: -0.60, y: 0.36, z: 0.0, w: 0.20, h: 0.20, depth: 0.18 },
    },
    sleeveXStart: 0.33,
    sleeveXEnd: 0.70,
  },
  hoodie: {
    id: 'hoodie',
    name: 'Heavy Hoodie',
    short: 'Hoodie',
    url: 'models/hoodie.glb',
    fabric: 'fleece',
    allowedFabrics: ['fleece', 'cotton'],
    gsm: 360,
    decal: {
      front:       { x: 0, y: 0.24, z: 0.38, w: 0.60, h: 0.76, depth: 0.50 },
      back:        { x: 0, y: 0.18, z: -0.38, w: 0.64, h: 0.84, depth: 0.50 },
      leftSleeve:  { x: 0.62, y: 0.28, z: 0.0, w: 0.22, h: 0.22, depth: 0.20 },
      rightSleeve: { x: -0.62, y: 0.28, z: 0.0, w: 0.22, h: 0.22, depth: 0.20 },
    },
    sleeveXStart: 0.36,
    sleeveXEnd: 0.74,
  },
  sports: {
    id: 'sports',
    name: 'Sports Jersey',
    short: 'Sports',
    url: 'models/sports.glb',
    fabric: 'honeycomb',
    allowedFabrics: ['honeycomb', 'dryfit', 'polyester', 'pp', 'micropp'],
    gsm: 175,
    decal: {
      front:       { x: 0, y: 0.20, z: 0.35, w: 0.60, h: 0.80, depth: 0.50 },
      back:        { x: 0, y: 0.18, z: -0.35, w: 0.62, h: 0.82, depth: 0.50 },
      leftSleeve:  { x: 0.64, y: 0.36, z: 0.0, w: 0.22, h: 0.22, depth: 0.18 },
      rightSleeve: { x: -0.64, y: 0.36, z: 0.0, w: 0.22, h: 0.22, depth: 0.18 },
    },
    sleeveXStart: 0.33,
    sleeveXEnd: 0.75,
  },
};

const loader = new T.GLTFLoader();
const gltfCache = new Map();
const compositeTexCache = new Map();

function loadGLB(url) {
  if (gltfCache.has(url)) return gltfCache.get(url);
  const p = new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
  gltfCache.set(url, p);
  return p;
}

/**
 * Composites the GLB's original baked AO map with the selected fabric's seamless weave AO tile.
 * Works identically on every mobile GPU/WebView with ZERO custom shader risk!
 */
function buildCompositeAlbedoMap(garmentId, fabricId, origMap) {
  const key = `${garmentId}:${fabricId}`;
  if (compositeTexCache.has(key)) return compositeTexCache.get(key);

  const maps = getFabricMaps(fabricId);
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');

  // Layer 1: Baked GLB AO/folds (preserves real garment shadows & seams)
  if (origMap?.image) {
    try {
      ctx.drawImage(origMap.image, 0, 0, S, S);
    } catch {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, S, S);
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, S, S);
  }

  // Layer 2: Ultra-fine micro-weave tile (cloth quality, NOT a bold printed pattern!)
  // Higher tile density across 1024px UV atlas keeps honeycomb/dry-fit/pique cells tiny & authentic.
  const fineCfg = {
    cotton:    { tilePx: 22, alpha: 0.24 },
    fleece:    { tilePx: 28, alpha: 0.28 },
    pique:     { tilePx: 24, alpha: 0.34 },
    dryfit:    { tilePx: 22, alpha: 0.32 },
    honeycomb: { tilePx: 26, alpha: 0.36 },
    polyester: { tilePx: 18, alpha: 0.16 },
    pp:        { tilePx: 22, alpha: 0.26 },
    micropp:   { tilePx: 18, alpha: 0.18 },
  }[fabricId] || { tilePx: 22, alpha: 0.24 };

  const pattern = ctx.createPattern(maps.aoCanvas, 'repeat');
  if (pattern) {
    const scale = fineCfg.tilePx / maps.aoCanvas.width;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = fineCfg.alpha;
    ctx.scale(scale, scale);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, S / scale, S / scale);
    ctx.restore();
  }

  const tex = new T.CanvasTexture(cv);
  if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
  tex.flipY = origMap ? origMap.flipY : false;
  tex.anisotropy = 4;
  compositeTexCache.set(key, tex);
  return tex;
}

function clothOffset(bx, by, bz, t, mode, strength, damp, preset) {
  const amp = strength * damp;
  if (amp <= 0.0005 || (mode !== 'walk' && mode !== 'waves')) return [0, 0, 0];

  const hemW = smoothstep(0.68, -0.95, by);
  const sleeveW = smoothstep(preset.sleeveXStart, preset.sleeveXEnd, Math.abs(bx));
  const armSign = bx >= 0 ? 1 : -1;
  let dx = 0, dy = 0, dz = 0;

  if (mode === 'walk') {
    const w = t * 5.0;
    const armPhase = Math.sin(w) * armSign;
    const armLag = Math.sin(w - 0.52) * armSign;
    dz += sleeveW * (armPhase * 0.15 + armLag * 0.05) * amp;
    dy += sleeveW * Math.abs(Math.cos(w)) * 0.02 * amp;
    dx -= sleeveW * armSign * Math.abs(armPhase) * 0.025 * amp;

    const ripple = Math.sin(w - by * 3.1 + bx * 2.0) * 0.019 + Math.sin(w * 2.0 - by * 4.6) * 0.008;
    dz += ripple * hemW * (1 - sleeveW * 0.4) * amp;
    dx += Math.sin(w + 0.35) * 0.026 * hemW * hemW * amp;

    const chest = Math.exp(-Math.pow((by - 0.25) / 0.35, 2));
    dz += Math.sign(bz || 1) * Math.sin(w) * 0.006 * chest * amp;
  } else if (mode === 'waves') {
    const w = t * 2.5;
    const breeze = Math.sin(w - bx * 2.5 - by * 2.0) * 0.044 + Math.cos(w * 1.65 + bx * 3.3 - by * 2.9) * 0.019;
    dz += breeze * (0.20 + 0.80 * Math.max(hemW, sleeveW)) * amp;
    dx += Math.sin(w * 0.9 - by * 2.3) * 0.022 * hemW * amp;
    dy += Math.cos(w * 1.2 + bx * 2.2) * 0.013 * Math.max(hemW, sleeveW) * amp;
  }

  return [dx, dy, dz];
}

export async function loadGhostGarment(opts) {
  const {
    id = 'regular',
    color,
    fabric = null,
    printMethod = 'dtf',
    zoneCanvases,
  } = opts;

  const preset = GARMENT_PRESETS[id] || GARMENT_PRESETS.regular;
  let activeFabric = fabric || preset.fabric;
  let activeMethod = printMethod;

  const gltf = await loadGLB(preset.url);
  const cloned = gltf.scene.clone(true);
  const root = new T.Group();
  const garmentPivot = new T.Group();
  root.add(garmentPivot);

  const meshes = [];
  const meshData = [];
  const matRecords = [];

  cloned.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.geometry = obj.geometry.clone();
      const origMat = obj.material;
      const origMap = origMat?.map || null;
      const bakedNormal = origMat?.normalMap || null;
      const maps = getFabricMaps(activeFabric);

      const mat = new T.MeshStandardMaterial({
        color: toLinearColor(color),
        map: buildCompositeAlbedoMap(id, activeFabric, origMap),
        normalMap: bakedNormal,
        normalScale: new T.Vector2(0.92, 0.92),
        roughnessMap: maps.roughnessMap,
        roughness: maps.preset.roughness,
        metalness: 0.0,
        envMapIntensity: maps.preset.envIntensity,
        side: T.DoubleSide,
      });
      obj.material = mat;
      matRecords.push({ mat, origMap, bakedNormal });
      meshes.push(obj);
    }
  });

  // Normalize garment centered at origin with height ~2.06
  cloned.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(cloned);
  const size = box.getSize(new T.Vector3());
  const center = box.getCenter(new T.Vector3());
  const scale = 2.06 / Math.max(0.01, size.y);
  cloned.scale.setScalar(scale);
  cloned.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  garmentPivot.add(cloned);
  garmentPivot.updateMatrixWorld(true);

  let primaryMesh = meshes[0];
  let maxVerts = 0;
  for (const m of meshes) {
    const cnt = m.geometry.attributes.position?.count || 0;
    if (cnt > maxVerts) { maxVerts = cnt; primaryMesh = m; }
    meshData.push({ mesh: m, basePos: new Float32Array(m.geometry.attributes.position.array) });
  }

  // Create 4 Decal Textures + Meshes (Front, Back, Left Sleeve, Right Sleeve)
  const zoneTex = {};
  const zoneDecalMats = {};
  const zoneDecals = {};
  const ray = new T.Raycaster();

  const applyMethodToDecalMat = (mat, tex, method) => {
    const maps = getFabricMaps(activeFabric);
    if (method === 'sublimation') {
      // Ink sinks inside fiber — matte, inherits fabric grain, zero raised film!
      mat.roughness = 0.96;
      mat.metalness = 0.0;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = 0.015;
      mat.opacity = 0.90;
    } else if (method === 'vinyl') {
      // Crisp HTV film sticker — slight sheen & raised cut edge!
      mat.roughness = 0.34;
      mat.metalness = 0.04;
      mat.bumpMap = tex;
      mat.bumpScale = 0.014;
      mat.opacity = 1.0;
    } else {
      // DTF — vibrant opaque transfer film with subtle soft satin sheen
      mat.roughness = 0.56;
      mat.metalness = 0.02;
      mat.bumpMap = tex;
      mat.bumpScale = 0.008;
      mat.opacity = 1.0;
    }
    mat.needsUpdate = true;
  };

  function buildAllDecals() {
    for (const zId of Object.keys(PRINT_ZONES)) {
      const cfg = preset.decal[zId];
      const tex = new T.CanvasTexture(zoneCanvases[zId]);
      if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
      tex.anisotropy = 4;
      zoneTex[zId] = tex;

      const mat = new T.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.03,
        depthTest: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        side: T.FrontSide,
      });
      applyMethodToDecalMat(mat, tex, activeMethod);
      zoneDecalMats[zId] = mat;

      if (!primaryMesh || !T.DecalGeometry) continue;

      let origin, dir, orient;
      if (zId === 'front') {
        origin = new T.Vector3(cfg.x, cfg.y, 3);
        dir = new T.Vector3(0, 0, -1);
        orient = new T.Euler(0, 0, 0);
      } else if (zId === 'back') {
        origin = new T.Vector3(cfg.x, cfg.y, -3);
        dir = new T.Vector3(0, 0, 1);
        orient = new T.Euler(0, Math.PI, 0);
      } else if (zId === 'leftSleeve') {
        origin = new T.Vector3(3, cfg.y, cfg.z);
        dir = new T.Vector3(-1, 0, 0);
        orient = new T.Euler(0, Math.PI / 2, 0);
      } else {
        origin = new T.Vector3(-3, cfg.y, cfg.z);
        dir = new T.Vector3(1, 0, 0);
        orient = new T.Euler(0, -Math.PI / 2, 0);
      }

      ray.set(origin, dir);
      const hits = ray.intersectObject(primaryMesh, false);
      const hitPt = hits.length ? hits[0].point.clone() : new T.Vector3(cfg.x, cfg.y, cfg.z);
      const sz = new T.Vector3(cfg.w, cfg.h, cfg.depth);

      const geo = new T.DecalGeometry(primaryMesh, hitPt, orient, sz);
      const mesh = new T.Mesh(geo, mat);
      mesh.renderOrder = 2;
      garmentPivot.add(mesh);
      zoneDecals[zId] = { mesh, basePos: new Float32Array(geo.attributes.position.array) };
    }
  }
  buildAllDecals();

  let animTime = 0;
  let lastMode = 'stable';

  function deformAll(t, mode, strength, damp) {
    for (const d of meshData) {
      const m = d.mesh;
      const arr = m.geometry.attributes.position.array;
      const base = d.basePos;
      if (mode === 'stable' || mode === 'turntable' || strength <= 0.001) {
        arr.set(base);
      } else {
        const sInv = 1 / scale;
        const mPos = m.position;
        const ox = cloned.position.x, oy = cloned.position.y, oz = cloned.position.z;
        for (let i = 0; i < arr.length; i += 3) {
          const lx = base[i], ly = base[i + 1], lz = base[i + 2];
          const [dx, dy, dz] = clothOffset(
            (lx + mPos.x) * scale + ox,
            (ly + mPos.y) * scale + oy,
            (lz + mPos.z) * scale + oz,
            t, mode, strength, damp, preset
          );
          arr[i] = lx + dx * sInv;
          arr[i + 1] = ly + dy * sInv;
          arr[i + 2] = lz + dz * sInv;
        }
      }
      m.geometry.attributes.position.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }

    for (const zId of Object.keys(zoneDecals)) {
      const zd = zoneDecals[zId];
      const arr = zd.mesh.geometry.attributes.position.array;
      const base = zd.basePos;
      if (mode === 'stable' || mode === 'turntable' || strength <= 0.001) {
        arr.set(base);
      } else {
        for (let i = 0; i < arr.length; i += 3) {
          const wx = base[i], wy = base[i + 1], wz = base[i + 2];
          const [dx, dy, dz] = clothOffset(wx, wy, wz, t, mode, strength, damp, preset);
          arr[i] = wx + dx;
          arr[i + 1] = wy + dy;
          arr[i + 2] = wz + dz;
        }
      }
      zd.mesh.geometry.attributes.position.needsUpdate = true;
      zd.mesh.geometry.computeVertexNormals();
    }
  }

  function updateAnimation(dt, mode, speed = 1.0, strength = 1.0) {
    const fPreset = FABRIC_PRESETS[activeFabric] || FABRIC_PRESETS.cotton;
    const damp = Math.max(0.45, Math.min(1.2, fPreset.damping));

    if (mode !== 'stable' && mode !== 'turntable') {
      animTime += dt * speed;
    }

    const t = animTime;
    const s = strength * damp;

    if (mode === 'walk') {
      const w = t * 5.0;
      garmentPivot.position.y = Math.abs(Math.sin(w * 0.5)) * 0.06 * s - 0.02;
      garmentPivot.rotation.x = 0.026 * s + Math.sin(w * 2) * 0.012 * s;
      garmentPivot.rotation.z = Math.sin(w * 0.5) * 0.028 * s;
      garmentPivot.rotation.y = Math.sin(w) * 0.145 * s;
    } else if (mode === 'waves') {
      const w = t * 2.5;
      garmentPivot.position.y = Math.sin(w * 0.8) * 0.03 * s;
      garmentPivot.rotation.x = Math.sin(w * 0.7) * 0.02 * s;
      garmentPivot.rotation.z = Math.sin(w * 0.6) * 0.024 * s;
      garmentPivot.rotation.y = Math.sin(w * 0.5) * 0.055 * s;
    } else {
      garmentPivot.position.set(0, 0, 0);
      garmentPivot.rotation.set(0, 0, 0);
    }

    if (mode !== lastMode || mode === 'walk' || mode === 'waves') {
      deformAll(t, mode, strength, damp);
      lastMode = mode;
    }
  }

  function setColor(hex) {
    const col = toLinearColor(hex);
    for (const r of matRecords) r.mat.color.copy(col);
  }

  function setFabric(kind) {
    activeFabric = kind;
    const maps = getFabricMaps(kind);
    for (const r of matRecords) {
      r.mat.map = buildCompositeAlbedoMap(id, kind, r.origMap);
      r.mat.roughnessMap = maps.roughnessMap;
      r.mat.roughness = maps.preset.roughness;
      r.mat.envMapIntensity = maps.preset.envIntensity;
      r.mat.needsUpdate = true;
    }
    setPrintMethod(activeMethod);
  }

  function setPrintMethod(method) {
    activeMethod = method;
    for (const zId of Object.keys(zoneDecalMats)) {
      applyMethodToDecalMat(zoneDecalMats[zId], zoneTex[zId], method);
    }
  }

  function refreshZone(zId) {
    if (zoneTex[zId]) zoneTex[zId].needsUpdate = true;
  }

  function dispose() {
    for (const zId of Object.keys(zoneTex)) {
      zoneTex[zId].dispose();
      zoneDecalMats[zId].dispose();
      zoneDecals[zId]?.mesh.geometry.dispose();
    }
    for (const m of meshes) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }

  return {
    root,
    garmentPivot,
    preset,
    updateAnimation,
    setColor,
    setFabric,
    setPrintMethod,
    refreshZone,
    dispose,
  };
}
