/* Procedural PBR Fabric Maps, Studio Softbox PMREM & Shadow Gobo Engine
 * Compatible with bundled Three.js r128 — zero external downloads or HDR files.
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

/**
 * Convert a grayscale height buffer (0..1) into a seamless tangent-space normal map.
 */
function heightToNormalTexture(height, size, strength = 2.0, repeat = [6, 6]) {
  const cv = makeCanvas(size, size);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      let nx = -dx;
      let ny = dy;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const i = (y * size + x) * 4;
      d[i]     = Math.round((nx * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new T.CanvasTexture(cv);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  return tex;
}

function heightToRoughnessTexture(height, size, baseRough, spread, repeat = [6, 6]) {
  const cv = makeCanvas(size, size);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const r = Math.max(0.08, Math.min(1, baseRough + (0.5 - height[i]) * spread));
    const v = Math.round(r * 255);
    const o = i * 4;
    d[o] = v; d[o + 1] = v; d[o + 2] = v; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(cv);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  return tex;
}

function buildFabricHeight(kind, size = 256) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let val = 0.5;
      if (kind === 'cotton') {
        // Fine jersey V-stitch knit wales + subtle horizontal slub
        const col = Math.sin((x / size) * Math.PI * 64);
        const chev = Math.sin(((y / size) * Math.PI * 64) + Math.abs(col) * 1.15);
        const slub = (hash2D(x >> 2, y, 7) - 0.5) * 0.14;
        const grain = (hash2D(x, y, 3) - 0.5) * 0.08;
        val = 0.5 + col * 0.16 + chev * 0.14 + slub + grain;
      } else if (kind === 'fleece') {
        // Plush heavyweight cotton fleece with thicker softer nap
        const macro =
          Math.sin((x / size) * Math.PI * 16 + Math.sin((y / size) * Math.PI * 8)) * 0.08 +
          Math.cos((y / size) * Math.PI * 24) * 0.06;
        const n1 = (hash2D(x >> 1, y >> 1, 13) - 0.5) * 0.28;
        const n2 = (hash2D(x, y, 19) - 0.5) * 0.18;
        const wales = Math.sin((x / size) * Math.PI * 48) * 0.09;
        val = 0.5 + macro + wales + n1 + n2;
      } else if (kind === 'pique') {
        // Classic honeycomb polo piqué knit
        const u = (x / size) * 32;
        const v = (y / size) * 32;
        const rowShift = (Math.floor(v) % 2) * 0.5;
        const fx = ((u + rowShift) % 1) - 0.5;
        const fy = (v % 1) - 0.5;
        const cell = Math.hypot(fx * 1.2, fy * 1.2);
        const dimple = Math.max(0, 1 - cell * 2.25);
        const ridge = Math.sin(u * Math.PI * 2) * Math.cos(v * Math.PI * 2) * 0.1;
        val = 0.62 - dimple * 0.45 + ridge + (hash2D(x, y, 29) - 0.5) * 0.07;
      } else if (kind === 'mesh') {
        // Athletic breathable dry-fit micro-mesh
        const u = (x / size) * 28;
        const v = (y / size) * 28;
        const rowShift = (Math.floor(v) % 2) * 0.5;
        const fx = ((u + rowShift) % 1) - 0.5;
        const fy = (v % 1) - 0.5;
        const hole = Math.max(0, 1 - Math.hypot(fx * 1.85, fy * 1.35) * 2.2);
        const weave = Math.sin(u * Math.PI * 4) * 0.06 + Math.sin(v * Math.PI * 4) * 0.06;
        val = 0.68 - hole * 0.62 + weave + (hash2D(x, y, 41) - 0.5) * 0.04;
      } else if (kind === 'rib') {
        // Vertical 1x1 rib knit for collars, sleeve cuffs & hoodie waistbands
        const rib = Math.sin((x / size) * Math.PI * 48);
        const stitch = Math.sin((y / size) * Math.PI * 64 + rib * 0.5) * 0.12;
        val = 0.5 + rib * 0.36 + stitch + (hash2D(x, y, 53) - 0.5) * 0.06;
      }
      h[y * size + x] = Math.max(0, Math.min(1, val));
    }
  }
  return h;
}

export const FABRIC_PRESETS = {
  cotton: {
    label: 'Cotton Jersey',
    roughness: 0.9,
    metalness: 0.0,
    normalScale: 0.55,
    sheen: 0.22,
    defaultGsm: 200,
    spread: 0.16,
    repeat: [7, 7],
    damping: 1.0,
  },
  fleece: {
    label: 'Heavy Fleece',
    roughness: 0.96,
    metalness: 0.0,
    normalScale: 0.78,
    sheen: 0.35,
    defaultGsm: 360,
    spread: 0.18,
    repeat: [6, 6],
    damping: 0.62,
  },
  pique: {
    label: 'Piqué Knit',
    roughness: 0.87,
    metalness: 0.0,
    normalScale: 0.92,
    sheen: 0.18,
    defaultGsm: 240,
    spread: 0.22,
    repeat: [8, 8],
    damping: 0.86,
  },
  mesh: {
    label: 'Sports Dry-Fit',
    roughness: 0.62,
    metalness: 0.04,
    normalScale: 0.76,
    sheen: 0.42,
    defaultGsm: 155,
    spread: 0.26,
    repeat: [9, 9],
    damping: 1.15,
  },
};

const fabricCache = new Map();

export function getFabricMaps(kind) {
  if (fabricCache.has(kind)) return fabricCache.get(kind);
  const preset = FABRIC_PRESETS[kind] || FABRIC_PRESETS.cotton;
  const size = 256;
  const height = buildFabricHeight(kind, size);
  const normalMap = heightToNormalTexture(height, size, kind === 'pique' || kind === 'mesh' ? 3.1 : 2.1, preset.repeat);
  const roughnessMap = heightToRoughnessTexture(height, size, preset.roughness, preset.spread, preset.repeat);
  const maps = { normalMap, roughnessMap, preset };
  fabricCache.set(kind, maps);
  return maps;
}

let cachedRibMaps = null;
export function getRibMaps() {
  if (cachedRibMaps) return cachedRibMaps;
  const size = 128;
  const height = buildFabricHeight('rib', size);
  cachedRibMaps = {
    normalMap: heightToNormalTexture(height, size, 3.6, [6, 2]),
    roughnessMap: heightToRoughnessTexture(height, size, 0.92, 0.16, [6, 2]),
  };
  return cachedRibMaps;
}

/**
 * Generates a woven brand neck label texture (curved onto inner back collar).
 */
export function createNeckLabelTexture(brandText = 'CITY GIFT', sizeText = 'L') {
  const cv = makeCanvas(512, 192);
  const ctx = cv.getContext('2d');

  // Woven cream satin background
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, cv.width, cv.height);

  // Subtle horizontal weave lines
  ctx.fillStyle = 'rgba(0,0,0,0.035)';
  for (let y = 0; y < cv.height; y += 4) ctx.fillRect(0, y, cv.width, 1);

  // Fine border stitching
  ctx.strokeStyle = '#c8bfb0';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, cv.width - 28, cv.height - 28);
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = '#a89f90';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, cv.width - 48, cv.height - 48);
  ctx.setLineDash([]);

  // Brand name
  ctx.fillStyle = '#23202a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 48px "Georgia", serif';
  ctx.fillText((brandText || 'STUDIO').toUpperCase().slice(0, 14), 256, 82);

  // Sub-line + size badge
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#6d665c';
  ctx.fillText(`PREMIUM APPAREL  •  SIZE ${sizeText}`, 256, 134);

  const tex = new T.CanvasTexture(cv);
  if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a softbox photography studio environment map via PMREMGenerator.
 * Gives soft silky highlights along folds, ribbed edges, buttons and metallic aglets.
 */
export function buildStudioEnvironment(renderer) {
  if (!T.PMREMGenerator) return null;
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new T.Scene();
  envScene.background = new T.Color(0xebe6de);

  const addPanel = (w, h, color, pos, look = [0, 0, 0]) => {
    const mat = new T.MeshBasicMaterial({ color });
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(...look);
    envScene.add(mesh);
  };

  // Overhead warm-white main softbox
  addPanel(14, 14, 0xffffff, [0, 8, 2]);
  // Left cool-neutral fill card
  addPanel(10, 8, 0xeef3fa, [-9, 2, 4]);
  // Right warm key strip
  addPanel(7, 10, 0xfff3e2, [9, 3, 5]);
  // Back rim strip to separate garment silhouette (essential for dark tees!)
  addPanel(16, 4, 0xffffff, [0, 5, -9]);
  addPanel(6, 12, 0xf3f0ff, [-6, 1, -8]);
  addPanel(6, 12, 0xfff7ea, [6, 1, -8]);
  // Darkened floor bounce
  addPanel(20, 20, 0xbab3a8, [0, -8, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse(o => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return rt.texture;
}

/**
 * Soft contact shadow texture positioned directly below the floating ghost garment.
 */
export function createContactShadowTexture() {
  const cv = makeCanvas(256, 256);
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 118);
  g.addColorStop(0, 'rgba(30, 24, 20, 0.34)');
  g.addColorStop(0.45, 'rgba(30, 24, 20, 0.14)');
  g.addColorStop(0.75, 'rgba(30, 24, 20, 0.04)');
  g.addColorStop(1, 'rgba(30, 24, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new T.CanvasTexture(cv);
  return tex;
}

/**
 * Studio gobo/window-shadow backdrop textures for VirtualThreads-style ambiance.
 */
export function createBackdropTexture(mode = 'studio') {
  const cv = makeCanvas(1024, 1024);
  const ctx = cv.getContext('2d');

  if (mode === 'dark') {
    const g = ctx.createRadialGradient(512, 420, 60, 512, 512, 760);
    g.addColorStop(0, '#363842');
    g.addColorStop(0.55, '#202229');
    g.addColorStop(1, '#121318');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
  } else {
    const g = ctx.createRadialGradient(512, 390, 90, 512, 512, 780);
    g.addColorStop(0, '#faf8f5');
    g.addColorStop(0.55, '#ede7df');
    g.addColorStop(1, '#dad1c6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
  }

  // Soft studio cyclorama floor fade at bottom
  const fg = ctx.createLinearGradient(0, 740, 0, 1024);
  fg.addColorStop(0, 'rgba(0,0,0,0)');
  fg.addColorStop(1, mode === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(92,78,66,0.14)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 740, 1024, 284);

  if (mode === 'window') {
    ctx.save();
    ctx.filter = 'blur(22px)';
    ctx.fillStyle = 'rgba(255, 250, 238, 0.72)';
    ctx.transform(1, -0.18, -0.22, 1, 140, 60);
    const cols = 2, rows = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillRect(140 + c * 310, 90 + r * 320, 270, 275);
      }
    }
    ctx.restore();
    // Subtle dark mullion shadow contrast
    ctx.save();
    ctx.filter = 'blur(18px)';
    ctx.fillStyle = 'rgba(96, 84, 72, 0.16)';
    ctx.transform(1, -0.18, -0.22, 1, 140, 60);
    ctx.fillRect(0, 0, 1024, 100);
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
      ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 55, 48, 0.22)' : 'rgba(255, 251, 244, 0.34)';
      ctx.fillRect(0, i * 80, 1400, 42);
    }
    ctx.restore();
  }

  return cv;
}
