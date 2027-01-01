/* Real 3D Garment GLB Engine with Decal Projection & Ghost-Walking Deformation
 * Powered by CC0 1.0 sculpted glTF 2.0 garment models (1.1–1.4 MB each, ~19K tris).
 * Uses bundled Three.js r128 + GLTFLoader + DecalGeometry — zero external runtime calls.
 *
 * Includes:
 *  - Regular T-Shirt (crew neck), V-Neck / Round Tee, Oversized Drop-Shoulder,
 *    Collar Polo, Heavy Hoodie, Sports Jersey
 *  - Real baked cloth folds, seams, cuffs & hollow neck openings preserved from GLBs
 *  - Curved DecalGeometry artwork projection locked to moving cloth wrinkles
 *  - Smooth Ghost-Mannequin Walking, Wind/Waves, 360° Rotate & Stable/Still modes
 */
import { FABRIC_PRESETS, getFabricMaps } from './fabric-pbr.js';

const T = window.THREE;

function toLinearColor(hex, mult = 1.0) {
  const c = new T.Color(hex);
  if (c.convertSRGBToLinear) c.convertSRGBToLinear();
  if (mult !== 1.0) c.multiplyScalar(mult);
  return c;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export const GARMENT_PRESETS = {
  regular: {
    id: 'regular',
    name: 'Regular T-Shirt',
    short: 'T-Shirt',
    url: 'models/regular.glb',
    fabric: 'cotton',
    gsm: 190,
    defaultColor: '#2a2e38',
    defaultAccent: '#d9d4cc',
    decalFront: { y: 0.16, w: 0.56, h: 0.62 },
    decalBack:  { y: 0.16, w: 0.60, h: 0.68 },
    flipY: false,
    sleeveXStart: 0.34,
    sleeveXEnd: 0.78,
  },
  round: {
    id: 'round',
    name: 'V / Round Neck',
    short: 'V-Neck',
    url: 'models/round.glb',
    fabric: 'cotton',
    gsm: 175,
    defaultColor: '#ede8df',
    defaultAccent: '#cfc7ba',
    decalFront: { y: 0.10, w: 0.54, h: 0.60 },
    decalBack:  { y: 0.14, w: 0.58, h: 0.66 },
    flipY: false,
    sleeveXStart: 0.33,
    sleeveXEnd: 0.74,
  },
  drop: {
    id: 'drop',
    name: 'Drop-Shoulder',
    short: 'Drop-Shoulder',
    url: 'models/drop.glb',
    fabric: 'fleece',
    gsm: 280,
    defaultColor: '#7b8977',
    defaultAccent: '#5f6b5a',
    decalFront: { y: 0.14, w: 0.62, h: 0.68 },
    decalBack:  { y: 0.15, w: 0.66, h: 0.72 },
    flipY: false,
    sleeveXStart: 0.38,
    sleeveXEnd: 0.84,
  },
  polo: {
    id: 'polo',
    name: 'Collar Polo',
    short: 'Polo',
    url: 'models/polo.glb',
    fabric: 'pique',
    gsm: 240,
    defaultColor: '#20364f',
    defaultAccent: '#f2ece1',
    decalFront: { y: 0.08, w: 0.48, h: 0.52 },
    decalBack:  { y: 0.15, w: 0.56, h: 0.64 },
    flipY: false,
    sleeveXStart: 0.33,
    sleeveXEnd: 0.70,
  },
  hoodie: {
    id: 'hoodie',
    name: 'Heavy Hoodie',
    short: 'Hoodie',
    url: 'models/hoodie.glb',
    fabric: 'fleece',
    gsm: 400,
    defaultColor: '#2d3138',
    defaultAccent: '#484d57',
    decalFront: { y: 0.24, w: 0.54, h: 0.48 },
    decalBack:  { y: 0.14, w: 0.62, h: 0.66 },
    flipY: false,
    sleeveXStart: 0.36,
    sleeveXEnd: 0.74,
  },
  sports: {
    id: 'sports',
    name: 'Sports Jersey',
    short: 'Sports',
    url: 'models/sports.glb',
    fabric: 'mesh',
    gsm: 155,
    defaultColor: '#b5283a',
    defaultAccent: '#181b21',
    decalFront: { y: 0.12, w: 0.54, h: 0.60 },
    decalBack:  { y: 0.14, w: 0.58, h: 0.66 },
    flipY: false,
    sleeveXStart: 0.33,
    sleeveXEnd: 0.75,
  },
};

const loader = new T.GLTFLoader();
const gltfCache = new Map();

function loadGLB(url) {
  if (gltfCache.has(url)) return gltfCache.get(url);
  const p = new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
  gltfCache.set(url, p);
  return p;
}

/**
 * Deterministic spatial cloth displacement shared identically by the base garment mesh
 * AND the front/back artwork decals — guaranteeing artwork never drifts or clips!
 */
function clothOffset(bx, by, bz, t, mode, strength, damp, preset) {
  const amp = strength * damp;
  if (amp <= 0.0005 || (mode !== 'walk' && mode !== 'waves')) {
    return [0, 0, 0];
  }

  // Normalized weights: collar anchored (0), hem & outer sleeves move smoothly (1)
  const hemW = smoothstep(0.68, -0.95, by);
  const sleeveW = smoothstep(preset.sleeveXStart, preset.sleeveXEnd, Math.abs(bx));
  const armSign = bx >= 0 ? 1 : -1;

  let dx = 0, dy = 0, dz = 0;

  if (mode === 'walk') {
    const w = t * 5.0; // Natural human stride (~96 steps/min at 1x)
    // Opposite-phase arm/sleeve swing (smooth ghost mannequin illusion!)
    const armPhase = Math.sin(w) * armSign;
    const armLag = Math.sin(w - 0.52) * armSign;
    dz += sleeveW * (armPhase * 0.155 + armLag * 0.055) * amp;
    dy += sleeveW * Math.abs(Math.cos(w)) * 0.022 * amp;
    dx -= sleeveW * armSign * Math.abs(armPhase) * 0.028 * amp;

    // Traveling vertical cloth ripple down the torso
    const ripple =
      Math.sin(w - by * 3.1 + bx * 2.0) * 0.020 +
      Math.sin(w * 2.0 - by * 4.6) * 0.008;
    dz += ripple * hemW * (1 - sleeveW * 0.4) * amp;
    dx += Math.sin(w + 0.35) * 0.028 * hemW * hemW * amp;

    // Subtle breathing / stride chest swell
    const chest = Math.exp(-Math.pow((by - 0.25) / 0.35, 2));
    dz += Math.sign(bz || 1) * Math.sin(w) * 0.007 * chest * amp;
  } else if (mode === 'waves') {
    const w = t * 2.5;
    const breeze =
      Math.sin(w - bx * 2.5 - by * 2.0) * 0.046 +
      Math.cos(w * 1.65 + bx * 3.3 - by * 2.9) * 0.020;
    dz += breeze * (0.20 + 0.80 * Math.max(hemW, sleeveW)) * amp;
    dx += Math.sin(w * 0.9 - by * 2.3) * 0.024 * hemW * amp;
    dy += Math.cos(w * 1.2 + bx * 2.2) * 0.014 * Math.max(hemW, sleeveW) * amp;
  }

  return [dx, dy, dz];
}

/**
 * Loads a real CC0 garment GLB, normalizes scale/orientation, applies PBR color/fabric,
 * projects curved front/back artwork decals, and animates seamlessly.
 */
export async function loadGhostGarment(opts) {
  const {
    id = 'regular',
    color,
    fabric = null,
    gsm = null,
    frontCanvas,
    backCanvas,
    puffPrint = false,
    artState,
  } = opts;

  const preset = GARMENT_PRESETS[id] || GARMENT_PRESETS.regular;
  const fabricId = fabric || preset.fabric;
  const maps = getFabricMaps(fabricId);
  const baseColor = color || preset.defaultColor;
  let effGsm = gsm ?? preset.gsm;

  const gltf = await loadGLB(preset.url);
  const cloned = gltf.scene.clone(true);

  const root = new T.Group();
  const garmentPivot = new T.Group();
  root.add(garmentPivot);

  // Find primary garment mesh(es) & store base positions for cloth deformation
  const meshes = [];
  const meshData = [];
  const originals = [];

  cloned.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      // Clone geometry & material so cached GLB remains untouched
      obj.geometry = obj.geometry.clone();
      const origMat = obj.material;
      const hasBakedNormal = !!origMat?.normalMap;
      const mat = new T.MeshStandardMaterial({
        color: toLinearColor(baseColor),
        map: origMat?.map || null,
        normalMap: origMat?.normalMap || maps.normalMap,
        normalScale: new T.Vector2(hasBakedNormal ? 0.92 : maps.preset.normalScale, hasBakedNormal ? 0.92 : maps.preset.normalScale),
        roughnessMap: maps.roughnessMap,
        roughness: fabricId === 'mesh' ? 0.88 : 1.0,
        metalness: 0.0,
        envMapIntensity: fabricId === 'mesh' ? 0.34 : 0.24,
        side: T.DoubleSide,
      });
      if (mat.map && T.sRGBEncoding) mat.map.encoding = T.sRGBEncoding;
      obj.material = mat;
      originals.push({ mat, bakedNormal: origMat?.normalMap || null });
      meshes.push(obj);
    }
  });

  // Normalize bounding box cleanly around origin with height ~2.05
  cloned.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(cloned);
  const size = box.getSize(new T.Vector3());
  const center = box.getCenter(new T.Vector3());
  const scale = 2.06 / Math.max(0.01, size.y);
  cloned.scale.setScalar(scale);
  cloned.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  garmentPivot.add(cloned);
  garmentPivot.updateMatrixWorld(true);

  // Pick the largest mesh as the primary target for DecalGeometry projection
  let primaryMesh = meshes[0];
  let maxVerts = 0;
  for (const m of meshes) {
    const cnt = m.geometry.attributes.position?.count || 0;
    if (cnt > maxVerts) { maxVerts = cnt; primaryMesh = m; }
    meshData.push({
      mesh: m,
      basePos: new Float32Array(m.geometry.attributes.position.array),
    });
  }

  // Dedicated Front & Back decal textures
  const frontTex = new T.CanvasTexture(frontCanvas);
  const backTex = new T.CanvasTexture(backCanvas);
  if (T.sRGBEncoding) {
    frontTex.encoding = T.sRGBEncoding;
    backTex.encoding = T.sRGBEncoding;
  }
  frontTex.anisotropy = 4;
  backTex.anisotropy = 4;

  const frontDecalMat = new T.MeshStandardMaterial({
    map: frontTex,
    transparent: true,
    alphaTest: 0.02,
    depthTest: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    roughness: puffPrint ? 0.50 : 0.78,
    metalness: 0.02,
    bumpMap: puffPrint ? frontTex : null,
    bumpScale: puffPrint ? 0.014 : 0,
    side: T.FrontSide,
  });

  const backDecalMat = frontDecalMat.clone();
  backDecalMat.map = backTex;
  backDecalMat.bumpMap = puffPrint ? backTex : null;

  // Store rest-state decals (in garmentPivot space so deformation matches mesh!)
  let frontDecal = null;
  let backDecal = null;
  let frontDecalBase = null;
  let backDecalBase = null;

  const ray = new T.Raycaster();
  let animTime = 0;
  let lastMode = 'stable';

  // Helper: convert mesh local -> garmentPivot space and back
  function buildDecalForSide(side, sideArt) {
    if (!primaryMesh || !T.DecalGeometry) return null;

    // Project from rest pose first so decals stay accurately centered
    const savedPose = [];
    for (const d of meshData) {
      savedPose.push(new Float32Array(d.mesh.geometry.attributes.position.array));
      d.mesh.geometry.attributes.position.array.set(d.basePos);
      d.mesh.geometry.attributes.position.needsUpdate = true;
    }
    const savedPos = garmentPivot.position.clone();
    const savedRot = garmentPivot.rotation.clone();
    garmentPivot.position.set(0, 0, 0);
    garmentPivot.rotation.set(0, 0, 0);
    garmentPivot.updateMatrixWorld(true);

    const cfg = side === 'front' ? preset.decalFront : preset.decalBack;
    const xOff = (sideArt.x - 0.5) * 0.72 * (side === 'front' ? 1 : -1);
    const yPos = cfg.y + (sideArt.y - 0.5) * 0.90;
    const dirZ = side === 'front' ? -1 : 1;

    ray.set(new T.Vector3(xOff, yPos, side === 'front' ? 3 : -3), new T.Vector3(0, 0, dirZ));
    const hits = ray.intersectObject(primaryMesh, false);
    let pos = new T.Vector3(xOff, yPos, side === 'front' ? 0.25 : -0.25);
    if (hits.length) {
      pos.copy(hits[0].point);
    }

    const orient = new T.Euler(0, side === 'front' ? 0 : Math.PI, (sideArt.rot * Math.PI) / 180);
    const decalScale = Math.max(0.18, Math.min(1.05, sideArt.scale * 1.15));
    const sz = new T.Vector3(cfg.w * decalScale * 1.5, cfg.h * decalScale * 1.5, 0.55);

    const geo = new T.DecalGeometry(primaryMesh, pos, orient, sz);

    // Restore live animation pose immediately
    for (let i = 0; i < meshData.length; i++) {
      meshData[i].mesh.geometry.attributes.position.array.set(savedPose[i]);
      meshData[i].mesh.geometry.attributes.position.needsUpdate = true;
    }
    garmentPivot.position.copy(savedPos);
    garmentPivot.rotation.copy(savedRot);
    garmentPivot.updateMatrixWorld(true);

    const mat = side === 'front' ? frontDecalMat : backDecalMat;
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = 2;
    return { mesh, basePos: new Float32Array(geo.attributes.position.array) };
  }

  function rebuildDecals(newArtState) {
    if (frontDecal) { garmentPivot.remove(frontDecal); frontDecal.geometry.dispose(); frontDecal = null; frontDecalBase = null; }
    if (backDecal)  { garmentPivot.remove(backDecal);  backDecal.geometry.dispose();  backDecal = null;  backDecalBase = null; }

    const fBuilt = buildDecalForSide('front', newArtState.front);
    if (fBuilt) { frontDecal = fBuilt.mesh; frontDecalBase = fBuilt.basePos; garmentPivot.add(frontDecal); }
    const bBuilt = buildDecalForSide('back', newArtState.back);
    if (bBuilt) { backDecal = bBuilt.mesh; backDecalBase = bBuilt.basePos; garmentPivot.add(backDecal); }
  }

  rebuildDecals(artState);

  function deformAll(t, mode, strength, damp) {
    // 1. Deform base GLB garment vertices (convert into garmentPivot space for consistent math!)
    for (const d of meshData) {
      const m = d.mesh;
      const arr = m.geometry.attributes.position.array;
      const base = d.basePos;
      if (mode === 'stable' || mode === 'turntable' || strength <= 0.001) {
        arr.set(base);
      } else {
        const sInv = 1 / scale;
        const mPos = m.position;
        const offsetX = cloned.position.x;
        const offsetY = cloned.position.y;
        const offsetZ = cloned.position.z;
        for (let i = 0; i < arr.length; i += 3) {
          const lx = base[i], ly = base[i + 1], lz = base[i + 2];
          // Approx garmentPivot world coords
          const wx = (lx + mPos.x) * scale + offsetX;
          const wy = (ly + mPos.y) * scale + offsetY;
          const wz = (lz + mPos.z) * scale + offsetZ;
          const [dx, dy, dz] = clothOffset(wx, wy, wz, t, mode, strength, damp, preset);
          arr[i]     = lx + dx * sInv;
          arr[i + 1] = ly + dy * sInv;
          arr[i + 2] = lz + dz * sInv;
        }
      }
      m.geometry.attributes.position.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }

    // 2. Deform DecalGeometry vertices identically (already in garmentPivot space!)
    for (const [decal, base] of [[frontDecal, frontDecalBase], [backDecal, backDecalBase]]) {
      if (!decal || !base) continue;
      const arr = decal.geometry.attributes.position.array;
      if (mode === 'stable' || mode === 'turntable' || strength <= 0.001) {
        arr.set(base);
      } else {
        for (let i = 0; i < arr.length; i += 3) {
          const wx = base[i], wy = base[i + 1], wz = base[i + 2];
          const [dx, dy, dz] = clothOffset(wx, wy, wz, t, mode, strength, damp, preset);
          arr[i]     = wx + dx;
          arr[i + 1] = wy + dy;
          arr[i + 2] = wz + dz;
        }
      }
      decal.geometry.attributes.position.needsUpdate = true;
      decal.geometry.computeVertexNormals();
    }
  }

  function updateAnimation(dt, mode, speed = 1.0, strength = 1.0) {
    const fPreset = FABRIC_PRESETS[fabricId] || FABRIC_PRESETS.cotton;
    const damp = Math.max(0.45, Math.min(1.2, fPreset.damping * (220 / Math.max(150, effGsm))));

    if (mode !== 'stable' && mode !== 'turntable') {
      animTime += dt * speed;
    }

    const t = animTime;
    const s = strength * damp;

    if (mode === 'walk') {
      const w = t * 5.0;
      garmentPivot.position.y = Math.abs(Math.sin(w * 0.5)) * 0.062 * s - 0.02;
      garmentPivot.rotation.x = 0.026 * s + Math.sin(w * 2) * 0.012 * s;
      garmentPivot.rotation.z = Math.sin(w * 0.5) * 0.028 * s;
      garmentPivot.rotation.y = Math.sin(w) * 0.145 * s;
    } else if (mode === 'waves') {
      const w = t * 2.5;
      garmentPivot.position.y = Math.sin(w * 0.8) * 0.032 * s;
      garmentPivot.rotation.x = Math.sin(w * 0.7) * 0.02 * s;
      garmentPivot.rotation.z = Math.sin(w * 0.6) * 0.025 * s;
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
    for (const o of originals) o.mat.color.copy(col);
  }

  function setFabric(kind, newGsm) {
    effGsm = newGsm ?? FABRIC_PRESETS[kind]?.defaultGsm ?? 200;
    const m = getFabricMaps(kind);
    const gFactor = Math.max(0.7, Math.min(1.45, effGsm / 220));
    for (const o of originals) {
      o.mat.roughnessMap = m.roughnessMap;
      o.mat.roughness = kind === 'mesh' ? 0.88 : 1.0;
      o.mat.metalness = 0.0;
      o.mat.envMapIntensity = kind === 'mesh' ? 0.34 : 0.24;
      if (o.bakedNormal) {
        o.mat.normalMap = o.bakedNormal;
        o.mat.normalScale.set(0.92 * Math.sqrt(gFactor), 0.92 * Math.sqrt(gFactor));
      } else {
        o.mat.normalMap = m.normalMap;
        o.mat.normalScale.set(m.preset.normalScale * Math.sqrt(gFactor), m.preset.normalScale * Math.sqrt(gFactor));
      }
      o.mat.needsUpdate = true;
    }
  }

  function setPuffPrint(enabled) {
    [frontDecalMat, backDecalMat].forEach(mat => {
      mat.roughness = enabled ? 0.48 : 0.78;
      mat.bumpMap = enabled ? mat.map : null;
      mat.bumpScale = enabled ? 0.015 : 0;
      mat.needsUpdate = true;
    });
  }

  function refreshPrints() {
    frontTex.needsUpdate = true;
    backTex.needsUpdate = true;
  }

  function dispose() {
    frontTex.dispose();
    backTex.dispose();
    frontDecalMat.dispose();
    backDecalMat.dispose();
    if (frontDecal) frontDecal.geometry.dispose();
    if (backDecal) backDecal.geometry.dispose();
    for (const m of meshes) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }

  return {
    root,
    garmentPivot,
    preset,
    rayTargets: meshes,
    updateAnimation,
    rebuildDecals,
    setColor,
    setFabric,
    setPuffPrint,
    refreshPrints,
    dispose,
  };
}
