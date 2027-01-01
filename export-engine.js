/* Production Apparel Print Export Engine
 * Supports:
 *  - Sublimation: A4 (8.27×11.69 in) sheets, Mirrored default ON, oversize handler (Fit / Tile / 12×18")
 *  - DTF: 23-inch wide roll gang-sheet (auto height), transparent 300 PPI PNG, Mirror OFF, quantity shelf packing
 *  - Vinyl (HTV): A4 or 12×12 in (1×1 ft) cutting sheet, Mirrored default ON, Plotter Cut-Line SVG + PNG
 */

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = (n & 1) ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const x of bytes) c = CRC_TABLE[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export async function pngWithDpi(blob, dpi = 300) {
  const b = new Uint8Array(await blob.arrayBuffer());
  const parts = [b.slice(0, 8)];
  const d = new DataView(b.buffer);
  const p = new Uint8Array(21);
  const v = new DataView(p.buffer);
  v.setUint32(0, 9);
  p.set([112, 72, 89, 115], 4); // 'pHYs'
  const ppm = Math.round(dpi / 0.0254);
  v.setUint32(8, ppm);
  v.setUint32(12, ppm);
  p[16] = 1; // meter
  v.setUint32(17, crc32(p.subarray(4, 17)));
  for (let i = 8; i < b.length;) {
    const n = d.getUint32(i);
    const end = i + n + 12;
    const type = String.fromCharCode(...b.subarray(i + 4, i + 8));
    if (end > b.length) break;
    if (type !== 'pHYs') parts.push(b.slice(i, end));
    if (type === 'IHDR') parts.push(p);
    i = end;
  }
  return new Blob(parts, { type: 'image/png' });
}

export function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  const u = URL.createObjectURL(blob);
  a.href = u;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}

export async function zipAndDownload(files, zipName) {
  const chunks = [];
  const central = [];
  let offset = 0;
  let centSize = 0;
  for (const f of files) {
    const b = f.data instanceof Blob
      ? new Uint8Array(await f.data.arrayBuffer())
      : typeof f.data === 'string'
        ? new TextEncoder().encode(f.data)
        : f.data;
    const n = new TextEncoder().encode(f.name);
    const crc = crc32(b);
    const h = new Uint8Array(30 + n.length);
    const v = new DataView(h.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x800, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, b.length, true);
    v.setUint32(22, b.length, true);
    v.setUint16(26, n.length, true);
    h.set(n, 30);
    chunks.push(h, b);

    const c = new Uint8Array(46 + n.length);
    const d = new DataView(c.buffer);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(8, 0x800, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, b.length, true);
    d.setUint32(24, b.length, true);
    d.setUint16(28, n.length, true);
    d.setUint32(42, offset, true);
    c.set(n, 46);
    central.push(c);
    centSize += c.length;
    offset += h.length + b.length;
  }
  const e = new Uint8Array(22);
  const d = new DataView(e.buffer);
  d.setUint32(0, 0x06054b50, true);
  d.setUint16(8, files.length, true);
  d.setUint16(10, files.length, true);
  d.setUint32(12, centSize, true);
  d.setUint32(16, offset, true);
  downloadBlob(new Blob([...chunks, ...central, e], { type: 'application/zip' }), zipName);
}

export const SHEET_SPECS = {
  a4:   { id: 'a4',   label: 'A4 (8.27 × 11.69")', w: 8.27, h: 11.69, margin: 0.2 },
  ft1:  { id: 'ft1',  label: '1×1 ft (12 × 12")',  w: 12.0, h: 12.0,  margin: 0.2 },
  s12x18:{ id: 's12x18', label: '12 × 18" Sheet',  w: 12.0, h: 18.0,  margin: 0.25 },
  dtf23:{ id: 'dtf23', label: '23" DTF Roll',      w: 23.0, h: 0,     margin: 0.25 },
};

/**
 * Computes tight physical bounding box (in inches) of all layers inside a zone canvas.
 * Returns { items: [{ label, wIn, hIn, canvas }] } for packing!
 */
export function buildPackItems(zonesData, selectedZones, qty, renderZoneCrop) {
  const raw = [];
  for (const zId of selectedZones) {
    const z = zonesData[zId];
    if (!z || !z.layers.length) continue;
    for (const layer of z.layers) {
      const wIn = Math.max(0.5, layer.w * z.widthIn);
      const hIn = Math.max(0.5, layer.h * z.heightIn);
      const cropCanvas = renderZoneCrop(layer, z);
      for (let q = 0; q < qty; q++) {
        raw.push({
          zone: zId,
          label: `${z.short} · ${layer.kind === 'text' ? layer.text.slice(0, 10) : layer.name.slice(0, 10)}`,
          wIn,
          hIn,
          canvas: cropCanvas,
          copy: q + 1,
        });
      }
    }
  }
  // Sort tallest first for efficient shelf packing
  raw.sort((a, b) => b.hIn - a.hIn || b.wIn - a.wIn);
  return raw;
}

/**
 * Shelf-packs print items into either:
 *  - Fixed sheets (A4 / 12×12 / 12×18) with optional oversize mode ('fit' | 'tile')
 *  - Continuous 23" DTF Roll (single sheet with dynamic height)
 */
export function planImposition(items, opts) {
  const {
    method = 'dtf',      // 'sublimation' | 'dtf' | 'vinyl'
    sheetId = 'a4',
    gap = 0.25,
    oversizeMode = 'fit', // 'fit' | 'tile'
    overlap = 0.25,
  } = opts;

  const isRoll = method === 'dtf';
  const spec = isRoll ? SHEET_SPECS.dtf23 : (SHEET_SPECS[sheetId] || SHEET_SPECS.a4);
  const m = spec.margin;
  const usableW = spec.w - m * 2;
  const usableH = isRoll ? 9999 : spec.h - m * 2;

  const oversized = [];
  const expanded = [];

  for (const it of items) {
    if (!isRoll && (it.wIn > usableW + 0.01 || it.hIn > usableH + 0.01)) {
      oversized.push(it);
      if (oversizeMode === 'tile') {
        const cols = Math.ceil((it.wIn - overlap) / Math.max(1, usableW - overlap));
        const rows = Math.ceil((it.hIn - overlap) / Math.max(1, usableH - overlap));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const sx = c * (usableW - overlap);
            const sy = r * (usableH - overlap);
            const tw = Math.min(usableW, it.wIn - sx);
            const th = Math.min(usableH, it.hIn - sy);
            expanded.push({
              ...it,
              label: `${it.label} T${r + 1}-${c + 1}`,
              wIn: tw,
              hIn: th,
              tile: { sxFrac: sx / it.wIn, syFrac: sy / it.hIn, swFrac: tw / it.wIn, shFrac: th / it.hIn },
            });
          }
        }
      } else {
        // Fit proportionally to sheet printable area
        const k = Math.min(usableW / it.wIn, usableH / it.hIn);
        expanded.push({ ...it, wIn: it.wIn * k, hIn: it.hIn * k, scaledToFit: true });
      }
    } else {
      expanded.push(it);
    }
  }

  const pages = [];
  let curPage = [];
  let cx = m;
  let cy = m;
  let rowH = 0;
  let maxUsedY = m;

  const pushPage = () => {
    if (curPage.length) pages.push(curPage);
    curPage = [];
    cx = m;
    cy = m;
    rowH = 0;
  };

  for (const it of expanded) {
    // Allow auto-rotate 90° if item fits rotated better on fixed sheet
    let w = it.wIn;
    let h = it.hIn;
    let rotated = false;
    if (cx + w > spec.w - m + 0.001 && h <= usableW && cx + h <= spec.w - m + 0.001) {
      [w, h] = [h, w];
      rotated = true;
    }

    if (cx > m && cx + w > spec.w - m + 0.001) {
      cx = m;
      cy += rowH + gap;
      rowH = 0;
    }

    if (!isRoll && cy > m && cy + h > spec.h - m + 0.001) {
      pushPage();
    }

    curPage.push({ ...it, x: cx, y: cy, w, h, rotated });
    cx += w + gap;
    rowH = Math.max(rowH, h);
    maxUsedY = Math.max(maxUsedY, cy + rowH);
  }
  pushPage();

  const sheetH = isRoll ? Math.max(4, Math.ceil((maxUsedY + m) * 2) / 2) : spec.h;
  const totalArea = expanded.reduce((s, x) => s + x.wIn * x.hIn, 0);
  const sheetArea = pages.length * spec.w * sheetH;

  return {
    method,
    isRoll,
    sheetW: spec.w,
    sheetH,
    margin: m,
    gap,
    pages,
    oversizedCount: oversized.length,
    totalItems: expanded.length,
    efficiency: sheetArea > 0 ? Math.min(99, Math.round((totalArea / sheetArea) * 100)) : 0,
  };
}

/**
 * Renders one imposed sheet to a Canvas at specified DPI (transparent for DTF, white for preview/Sub/Vinyl).
 */
export function renderImpositionSheet(plan, pageIdx, dpi = 100, { mirror = false, preview = true } = {}) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(60, Math.round(plan.sheetW * dpi));
  cv.height = Math.max(60, Math.round(plan.sheetH * dpi));
  const ctx = cv.getContext('2d');

  // DTF export is strictly transparent PNG; preview shows subtle checkerboard!
  if (preview) {
    if (plan.isRoll) {
      const sq = Math.max(8, Math.round(dpi * 0.25));
      for (let y = 0; y < cv.height; y += sq) {
        for (let x = 0; x < cv.width; x += sq) {
          ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#edeae5';
          ctx.fillRect(x, y, sq, sq);
        }
      }
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cv.width, cv.height);
    }
    // Draw safe printable margin box
    ctx.strokeStyle = '#9aa0ac';
    ctx.setLineDash([dpi * 0.08, dpi * 0.06]);
    ctx.lineWidth = Math.max(1, dpi * 0.012);
    ctx.strokeRect(
      plan.margin * dpi,
      plan.margin * dpi,
      (plan.sheetW - plan.margin * 2) * dpi,
      (plan.sheetH - plan.margin * 2) * dpi
    );
    ctx.setLineDash([]);
  } else if (plan.method !== 'dtf') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
  }

  const page = plan.pages[pageIdx] || [];
  for (const item of page) {
    ctx.save();
    const x = item.x * dpi;
    const y = item.y * dpi;
    const w = item.w * dpi;
    const h = item.h * dpi;

    ctx.translate(x + w / 2, y + h / 2);
    if (mirror) ctx.scale(-1, 1);
    if (item.rotated) ctx.rotate(Math.PI / 2);

    const drawW = item.rotated ? h : w;
    const drawH = item.rotated ? w : h;
    if (item.tile) {
      const tc = item.canvas;
      ctx.drawImage(
        tc,
        item.tile.sxFrac * tc.width,
        item.tile.syFrac * tc.height,
        item.tile.swFrac * tc.width,
        item.tile.shFrac * tc.height,
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH
      );
    } else {
      ctx.drawImage(item.canvas, -drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();

    if (preview) {
      ctx.strokeStyle = plan.method === 'vinyl' ? '#ff3366' : plan.method === 'dtf' ? '#2563eb' : '#7c5cff';
      ctx.lineWidth = Math.max(1.2, dpi * 0.015);
      ctx.strokeRect(x, y, w, h);
      const fs = Math.max(9, Math.round(dpi * 0.14));
      ctx.font = `700 ${fs}px system-ui, sans-serif`;
      const tag = `${item.w.toFixed(1)}×${item.h.toFixed(1)}"`;
      ctx.fillStyle = 'rgba(34,29,42,0.82)';
      ctx.fillRect(x, Math.max(0, y - fs - 4), ctx.measureText(tag).width + 8, fs + 4);
      ctx.fillStyle = '#fff';
      ctx.fillText(tag, x + 4, Math.max(fs - 2, y - 3));
    }
  }

  return cv;
}

/**
 * Generates Plotter-Ready Vinyl Cutting Die-Line SVG (hairline #ff0055 + crop marks) in inches/72pt.
 */
export function buildVinylCutSvg(plan, pageIdx = 0) {
  const dpi = 72;
  const W = plan.sheetW * dpi;
  const H = plan.sheetH * dpi;
  const out = [];
  out.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#cbd5e1" stroke-width="0.75"/>`);

  const addCrop = (x, y, w, h) => {
    const o = 4, l = 10;
    out.push(`<g stroke="#000" stroke-width="0.6">`);
    out.push(`<line x1="${x - o - l}" y1="${y}" x2="${x - o}" y2="${y}"/><line x1="${x}" y1="${y - o - l}" x2="${x}" y2="${y - o}"/>`);
    out.push(`<line x1="${x + w + o}" y1="${y}" x2="${x + w + o + l}" y2="${y}"/><line x1="${x + w}" y1="${y - o - l}" x2="${x + w}" y2="${y - o}"/>`);
    out.push(`<line x1="${x - o - l}" y1="${y + h}" x2="${x - o}" y2="${y + h}"/><line x1="${x}" y1="${y + h + o}" x2="${x}" y2="${y + h + o + l}"/>`);
    out.push(`<line x1="${x + w + o}" y1="${y + h}" x2="${x + w + o + l}" y2="${y + h}"/><line x1="${x + w}" y1="${y + h + o}" x2="${x + w}" y2="${y + h + o + l}"/>`);
    out.push(`</g>`);
  };

  for (const it of plan.pages[pageIdx] || []) {
    const x = it.x * dpi, y = it.y * dpi, w = it.w * dpi, h = it.h * dpi;
    out.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="4" fill="none" stroke="#ff0055" stroke-width="0.8"/>`);
    addCrop(x, y, w, h);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${plan.sheetW}in" height="${plan.sheetH}in" viewBox="0 0 ${W} ${H}">\n${out.join('\n')}\n</svg>`;
}
