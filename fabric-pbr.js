/* 8 Real Indian-Market Fabric PBR Generator + Textured Swatches & Studio Lighting
 * Fabrics: Cotton Jersey, Heavy Fleece, Piqué/Matty, Dry-Fit (Dot Knit),
 *          Honeycomb, Polyester, PP (Polypropylene), Micro PP.
 * Compatible with bundled Three.js r128 — zero external downloads.
 */
const T = window.THREE;

function hash2D(x, y, seed = 1) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hexDist(u, v) {
  const q = Math.abs((u % 1) - 0.5);
  const r = Math.abs((v % 1) - 0.5);
  return Math.max(q * 0.866 + r * 0.5, r);
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const FABRIC_PRESETS = {
  cotton: {
    id: 'cotton',
    label: 'Cotton Jersey',
    short: 'Cotton',
    gsmRange: '180–200 GSM',
    defaultGsm: 190,
    feelTag: 'Soft matte V-knit · Breathable',
    roughness: 0.96,
    spec: 0.04,
    normalStrength: 2.3,
    bumpScale: 0.016,
    envIntensity: 0.22,
    repeat: [10, 10],
    sublimationOk: false,
    recommendedPrint: 'dtf',
    damping: 1.0,
  },
  fleece: {
    id: 'fleece',
    label: 'Heavy Fleece',
    short: 'Fleece',
    gsmRange: '320–400 GSM',
    defaultGsm: 360,
    feelTag: 'Plush brushed nap · Thick winter',
    roughness: 0.99,
    spec: 0.02,
    normalStrength: 2.6,
    bumpScale: 0.022,
    envIntensity: 0.16,
    repeat: [9, 9],
    sublimationOk: false,
    recommendedPrint: 'dtf',
    damping: 0.60,
  },
  pique: {
    id: 'pique',
    label: 'Piqué / Matty',
    short: 'Matty',
    gsmRange: '220–260 GSM',
    defaultGsm: 240,
    feelTag: 'Classic polo diamond dimple knit',
    roughness: 0.93,
    spec: 0.07,
    normalStrength: 3.4,
    bumpScale: 0.025,
    envIntensity: 0.24,
    repeat: [12, 12],
    sublimationOk: false,
    recommendedPrint: 'dtf',
    damping: 0.85,
  },
  dryfit: {
    id: 'dryfit',
    label: 'Dry-Fit (Dot)',
    short: 'Dry-Fit',
    gsmRange: '140–170 GSM',
    defaultGsm: 160,
    feelTag: 'Micro pinhole dots · Fast-dry',
    roughness: 0.82,
    spec: 0.15,
    normalStrength: 3.5,
    bumpScale: 0.026,
    envIntensity: 0.34,
    repeat: [12, 12],
    sublimationOk: true,
    recommendedPrint: 'sublimation',
    damping: 1.15,
  },
  honeycomb: {
    id: 'honeycomb',
    label: 'Honeycomb',
    short: 'Honeycomb',
    gsmRange: '160–190 GSM',
    defaultGsm: 175,
    feelTag: 'Bold hexagon mesh · Sports grade',
    roughness: 0.80,
    spec: 0.18,
    normalStrength: 4.0,
    bumpScale: 0.032,
    envIntensity: 0.36,
    repeat: [13, 13],
    sublimationOk: true,
    recommendedPrint: 'sublimation',
    damping: 1.08,
  },
  polyester: {
    id: 'polyester',
    label: 'Polyester',
    short: 'Polyester',
    gsmRange: '150–180 GSM',
    defaultGsm: 160,
    feelTag: 'Smooth flat interlock · Sublimation',
    roughness: 0.76,
    spec: 0.20,
    normalStrength: 1.4,
    bumpScale: 0.010,
    envIntensity: 0.40,
    repeat: [14, 14],
    sublimationOk: true,
    recommendedPrint: 'sublimation',
    damping: 1.12,
  },
  pp: {
    id: 'pp',
    label: 'PP',
    short: 'PP',
    gsmRange: '150–170 GSM',
    defaultGsm: 160,
    feelTag: 'Crisp cross-hatch synthetic grain',
    roughness: 0.84,
    spec: 0.13,
    normalStrength: 3.2,
    bumpScale: 0.024,
    envIntensity: 0.32,
    repeat: [11, 11],
    sublimationOk: true,
    recommendedPrint: 'sublimation',
    damping: 1.14,
  },
  micropp: {
    id: 'micropp',
    label: 'Micro PP',
    short: 'Micro PP',
    gsmRange: '130–155 GSM',
    defaultGsm: 140,
    feelTag: 'Ultra-fine smooth silky matte',
    roughness: 0.81,
    spec: 0.14,
    normalStrength: 1.9,
    bumpScale: 0.012,
    envIntensity: 0.35,
    repeat: [13, 13],
    sublimationOk: true,
    recommendedPrint: 'sublimation',
    damping: 1.18,
  },
};

const heightCache = new Map();
const textureCache = new Map();

function buildHeightField(kind, size = 256) {
  const key = `${kind}:${size}`;
  if (heightCache.has(key)) return heightCache.get(key);

  const h = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      let val = 0.5;
      let occ = 1.0;

      if (kind === 'cotton') {
        const u = nx * 16;
        const v = ny * 20;
        const fu = (u % 1) - 0.5;
        const fv = (v % 1) - 0.5;
        const vL = Math.exp(-Math.pow((fu + 0.18 - fv * 0.34) * 7.2, 2));
        const vR = Math.exp(-Math.pow((fu - 0.18 + fv * 0.34) * 7.2, 2));
        const twist = Math.sin(fv * Math.PI * 3 + Math.abs(fu) * 5) * 0.08;
        const slub = (hash2D(Math.floor(x / 6), y, 7) - 0.5) * 0.08;
        const fuzz = (hash2D(x, y, 3) - 0.5) * 0.08;
        val = 0.36 + (vL + vR) * 0.44 + twist + slub + fuzz;
        occ = 0.72 + Math.min(1, vL + vR) * 0.32;
      } else if (kind === 'fleece') {
        const macro =
          Math.sin(nx * Math.PI * 8 + Math.sin(ny * Math.PI * 6) * 0.9) * 0.10 +
          Math.cos(ny * Math.PI * 10 - Math.sin(nx * Math.PI * 5) * 0.8) * 0.09;
        const tuft = (hash2D(Math.floor(x / 4), Math.floor(y / 4), 11) - 0.5) * 0.30;
        const f1 = (hash2D(Math.floor(x / 2), Math.floor(y / 2), 17) - 0.5) * 0.28;
        const f2 = (hash2D(x, y, 23) - 0.5) * 0.20;
        val = 0.5 + macro + tuft + f1 + f2;
        occ = 0.74 + (tuft + 0.15) * 0.65;
      } else if (kind === 'pique') {
        const u = nx * 10;
        const v = ny * 10;
        const row = Math.floor(v);
        const fu = ((u + (row % 2) * 0.5) % 1) - 0.5;
        const fv = (v % 1) - 0.5;
        const diamond = Math.abs(fu) + Math.abs(fv);
        const raised = Math.max(0, 1 - diamond * 1.9);
        const pit = Math.max(0, (diamond - 0.38) * 2.4);
        const micro = Math.sin(u * Math.PI * 6) * Math.sin(v * Math.PI * 6) * 0.05;
        val = 0.38 + raised * 0.52 - pit * 0.28 + micro + (hash2D(x, y, 29) - 0.5) * 0.05;
        occ = 0.64 + raised * 0.42 - pit * 0.20;
      } else if (kind === 'dryfit') {
        const u = nx * 18;
        const v = ny * 14;
        const row = Math.floor(v);
        const fu = ((u + (row % 2) * 0.5) % 1) - 0.5;
        const fv = (v % 1) - 0.5;
        const dist = Math.hypot(fu * 1.15, fv * 0.92);
        const hole = Math.max(0, 1 - Math.pow(dist / 0.24, 2.6));
        const bridge = Math.sin(u * Math.PI * 4) * 0.04 + Math.cos(v * Math.PI * 4) * 0.05;
        val = 0.72 - hole * 0.64 + bridge + (hash2D(x, y, 37) - 0.5) * 0.03;
        occ = 1.04 - hole * 0.58;
      } else if (kind === 'honeycomb') {
        const u = nx * 9;
        const v = ny * 9 * 1.1547;
        const row = Math.floor(v);
        const d1 = hexDist(u + (row % 2) * 0.5, v);
        const ridge = Math.max(0, (d1 - 0.28) / 0.22);
        const wall = Math.min(1, ridge * ridge * 1.45);
        const rib = Math.sin((nx * 54 + ny * 54) * Math.PI) * 0.03;
        val = 0.22 + wall * 0.72 + rib + (hash2D(x, y, 47) - 0.5) * 0.03;
        occ = 0.44 + wall * 0.62;
      } else if (kind === 'polyester') {
        const u = nx * 40;
        const v = ny * 40;
        const fine = Math.sin(u * Math.PI * 2) * 0.14 + Math.sin(v * Math.PI * 2) * 0.10;
        const diag = Math.sin((u + v) * Math.PI) * 0.08;
        val = 0.52 + fine + diag + (hash2D(x, y, 59) - 0.5) * 0.02;
        occ = 0.94 + fine * 0.16;
      } else if (kind === 'pp') {
        const u = nx * 18;
        const v = ny * 18;
        const warp = Math.sin(u * Math.PI * 2);
        const weft = Math.sin(v * Math.PI * 2);
        const checker = Math.sin((Math.floor(u) + Math.floor(v)) * Math.PI);
        const twill = Math.sin((u + v) * Math.PI * 2) * 0.25;
        val = 0.5 + (warp * 0.24 + weft * 0.20) * (checker >= 0 ? 1 : -0.6) + twill + (hash2D(x, y, 67) - 0.5) * 0.05;
        occ = 0.76 + (val - 0.25) * 0.38;
      } else if (kind === 'micropp') {
        const u = nx * 36;
        const v = ny * 36;
        const rib = Math.sin(u * Math.PI * 2) * 0.22;
        const cross = Math.sin(v * Math.PI * 2 + Math.floor(u) * 1.3) * 0.12;
        val = 0.52 + rib + cross + (hash2D(x, y, 73) - 0.5) * 0.025;
        occ = 0.90 + rib * 0.22;
      }

      h[y * size + x] = Math.max(0, Math.min(1, val));
      ao[y * size + x] = Math.max(0.35, Math.min(1.12, occ));
    }
  }

  const out = { h, ao, size };
  heightCache.set(key, out);
  return out;
}

/**
 * Generates seamless Three.js bumpMap (height) + roughnessMap for a fabric.
 */
export function getFabricMaps(kind) {
  if (textureCache.has(kind)) return textureCache.get(kind);
  const preset = FABRIC_PRESETS[kind] || FABRIC_PRESETS.cotton;
  const size = 256;
  const { h, ao } = buildHeightField(kind, size);

  const bCv = makeCanvas(size, size);
  const bCtx = bCv.getContext('2d');
  const bImg = bCtx.createImageData(size, size);

  const rCv = makeCanvas(size, size);
  const rCtx = rCv.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  // Also a subtle grayscale AO map multiplied on top of GLB base color so weave visibly shows on 3D!
  const aCv = makeCanvas(size, size);
  const aCtx = aCv.getContext('2d');
  const aImg = aCtx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const bv = Math.round(h[i] * 255);
    const rv = Math.round(Math.max(0.45, Math.min(1, preset.roughness + (0.5 - h[i]) * 0.14)) * 255);
    // Keep 3D weave AO super subtle (max ~14% micro-shading) so it reads as real cloth quality, never a printed pattern!
    const av = Math.round(Math.max(216, Math.min(255, 218 + (ao[i] - 0.5) * 56)));
    const o = i * 4;
    bImg.data[o] = bImg.data[o + 1] = bImg.data[o + 2] = bv; bImg.data[o + 3] = 255;
    rImg.data[o] = rImg.data[o + 1] = rImg.data[o + 2] = rv; rImg.data[o + 3] = 255;
    aImg.data[o] = aImg.data[o + 1] = aImg.data[o + 2] = av; aImg.data[o + 3] = 255;
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const makeTex = cv => {
    const t = new T.CanvasTexture(cv);
    t.wrapS = T.RepeatWrapping;
    t.wrapT = T.RepeatWrapping;
    t.repeat.set(preset.repeat[0], preset.repeat[1]);
    t.anisotropy = 4;
    return t;
  };

  const result = {
    bumpMap: makeTex(bCv),
    roughnessMap: makeTex(rCv),
    aoCanvas: aCv,
    preset,
  };
  textureCache.set(kind, result);
  return result;
}

/**
 * Renders a crisp, normal-lit macro fabric texture onto any canvas.
 * Use intensity=1.0 for the 6x Macro Zoom box; lower intensity + higher repeatCount for subtle real-cloth color buttons.
 */
export function paintFabricSwatch(cv, kind, hexColor, repeatCount = 1.25, intensity = 1.0) {
  const ctx = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  const preset = FABRIC_PRESETS[kind] || FABRIC_PRESETS.cotton;
  const srcSize = 256;
  const { h, ao } = buildHeightField(kind, srcSize);
  const [br, bg, bb] = hexToRgb(hexColor);

  const img = ctx.createImageData(W, H);
  const data = img.data;

  // Low grazing studio light so every thread & honeycomb cell pops in macro zoom
  const lx = -0.52, ly = -0.55, lz = 0.65;
  const hx = lx, hy = ly, hz = lz + 1;
  const hInv = 1 / Math.hypot(hx, hy, hz);
  const nhx = hx * hInv, nhy = hy * hInv, nhz = hz * hInv;
  const shininess = preset.spec > 0.14 ? 20 : 9;
  const nStr = preset.normalStrength * intensity;
  const at = (ix, iy) => h[((iy + srcSize) % srcSize) * srcSize + ((ix + srcSize) % srcSize)];

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = ((x / W) * repeatCount) % 1;
      const v = ((y / H) * repeatCount) % 1;
      const sx = Math.floor(u * srcSize);
      const sy = Math.floor(v * srcSize);

      const dx = (at(sx + 1, sy) - at(sx - 1, sy)) * nStr;
      const dy = (at(sx, sy + 1) - at(sx, sy - 1)) * nStr;
      let nx = -dx, ny = -dy, nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;

      const diff = Math.max(0.22, nx * lx + ny * ly + nz * lz);
      const ndh = Math.max(0, nx * nhx + ny * nhy + nz * nhz);
      const spec = Math.pow(ndh, shininess) * preset.spec * intensity * 255;

      const occ = 1 + (ao[sy * srcSize + sx] - 1) * intensity;
      const rawShade = (0.45 + diff * 0.74) * occ;
      const shade = 1 + (rawShade - 1) * intensity;
      const o = (y * W + x) * 4;
      data[o]     = Math.max(0, Math.min(255, br * shade + spec));
      data[o + 1] = Math.max(0, Math.min(255, bg * shade + spec));
      data[o + 2] = Math.max(0, Math.min(255, bb * shade + spec));
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Generates a bright, smooth softbox photography studio PMREM environment.
 */
export function buildStudioEnvironment(renderer) {
  if (!T.PMREMGenerator) return null;
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new T.Scene();
  envScene.background = new T.Color(0xf0ece4);

  const addPanel = (w, h, color, pos) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color })
    );
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  addPanel(14, 14, 0xffffff, [0, 8, 2]);
  addPanel(10, 8, 0xf2f5fb, [-9, 2, 4]);
  addPanel(7, 10, 0xfff4e6, [9, 3, 5]);
  addPanel(16, 4, 0xffffff, [0, 5, -9]);
  addPanel(20, 20, 0xc3bcb2, [0, -8, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return rt.texture;
}

export function createContactShadowTexture() {
  const cv = makeCanvas(256, 256);
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 118);
  g.addColorStop(0, 'rgba(34, 29, 42, 0.30)');
  g.addColorStop(0.5, 'rgba(34, 29, 42, 0.12)');
  g.addColorStop(1, 'rgba(34, 29, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new T.CanvasTexture(cv);
}

export function createBackdropTexture(mode = 'studio') {
  const cv = makeCanvas(1024, 1024);
  const ctx = cv.getContext('2d');

  if (mode === 'dark') {
    const g = ctx.createRadialGradient(512, 420, 60, 512, 512, 760);
    g.addColorStop(0, '#363844');
    g.addColorStop(0.6, '#22232c');
    g.addColorStop(1, '#14151b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
  } else {
    const g = ctx.createRadialGradient(512, 390, 90, 512, 512, 780);
    g.addColorStop(0, '#fffdfb');
    g.addColorStop(0.58, '#f3efe9');
    g.addColorStop(1, '#e5ddd2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
  }

  if (mode === 'window') {
    ctx.save();
    ctx.filter = 'blur(22px)';
    ctx.fillStyle = 'rgba(255, 251, 240, 0.75)';
    ctx.transform(1, -0.18, -0.22, 1, 140, 60);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillRect(140 + c * 310, 90 + r * 320, 270, 275);
      }
    }
    ctx.restore();
    ctx.save();
    ctx.filter = 'blur(18px)';
    ctx.fillStyle = 'rgba(92, 82, 74, 0.14)';
    ctx.transform(1, -0.18, -0.22, 1, 140, 60);
    ctx.fillRect(410, 0, 42, 1024);
    ctx.fillRect(0, 365, 1024, 46);
    ctx.restore();
  } else if (mode === 'blinds') {
    ctx.save();
    ctx.filter = 'blur(14px)';
    ctx.translate(512, 512);
    ctx.rotate(-0.24);
    ctx.translate(-700, -700);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 55, 48, 0.18)' : 'rgba(255, 251, 244, 0.34)';
      ctx.fillRect(0, i * 80, 1400, 42);
    }
    ctx.restore();
  }
  return cv;
}
