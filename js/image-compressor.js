/**
 * TinyPNG-style Client-Side Smart Image Compressor (Zero Dependencies).
 *
 * - PNG: Real PNG-8 indexed palette (PLTE + minimal tRNS alpha chunk) with
 *        perceptual Median-Cut RGBA quantization, gentle Floyd-Steinberg
 *        dithering, optimal bit-depth packing (1/2/4/8-bit), and native
 *        zlib DEFLATE via CompressionStream("deflate").
 * - JPEG: Metadata stripping + perceptual PSNR-guided quality selection.
 * - WebP: Smart quality re-encoding.
 * - GIF:  Delta-frame + shared Global Color Table + palette optimization
 *         retaining 100% of animation.
 *
 * Safety guarantee: never returns a file larger than the original input.
 */

import { crc32 } from "./zip-writer.js";
import { decodeGif, encodeGif, isGifBytes } from "./gif-codec.js";

// ---------------------------------------------------------------------------
// Compression Presets
// ---------------------------------------------------------------------------

export const COMPRESS_LEVELS = {
  high: {
    id: "high",
    label: "Alta fidelidade",
    pngMaxColors: 256,
    pngDither: 0.55,
    jpgQualities: [0.90, 0.85, 0.81],
    jpgMinPsnr: 38.0,
    webpQuality: 0.86,
    gifMaxColors: 256,
  },
  balanced: {
    id: "balanced",
    label: "Equilibrado",
    pngMaxColors: 256,
    pngDither: 0.45,
    jpgQualities: [0.84, 0.78, 0.73],
    jpgMinPsnr: 35.0,
    webpQuality: 0.78,
    gifMaxColors: 128,
  },
  max: {
    id: "max",
    label: "Máxima compressão",
    pngMaxColors: 128,
    pngDither: 0.35,
    jpgQualities: [0.74, 0.66, 0.58],
    jpgMinPsnr: 32.0,
    webpQuality: 0.68,
    gifMaxColors: 64,
  },
};

export function getCompressLevel(id) {
  return COMPRESS_LEVELS[id] || COMPRESS_LEVELS.balanced;
}

// ---------------------------------------------------------------------------
// PNG-8 RGBA Quantizer (Exact Fast Path + Perceptual Median-Cut + Dithering)
// ---------------------------------------------------------------------------

/**
 * Quantizes an RGBA pixel buffer into an indexed palette (<= maxColors) with
 * full RGBA alpha support (for PNG-8 PLTE + tRNS), sorting palette entries so
 * transparent/semi-transparent entries come first (minimizing the tRNS chunk).
 *
 * @param {Uint8ClampedArray} rgba
 * @param {number} width
 * @param {number} height
 * @param {{ maxColors?: number, ditherStrength?: number }} [opts]
 */
export function quantizeRgbaForPng8(
  rgba,
  width,
  height,
  { maxColors = 256, ditherStrength = 0.45 } = {}
) {
  const pixelCount = width * height;
  const limit = Math.max(2, Math.min(256, Math.round(maxColors) || 256));

  // 1. Try 100% lossless exact RGBA collection first (flat UI, logos, icons)
  const exactMap = new Map();
  const exactPalette = []; // Array<[r, g, b, a]>
  let overflow = false;

  for (let p = 0; p < pixelCount; p++) {
    const off = p * 4;
    const a = rgba[off + 3];
    // Canonicalize fully transparent pixels to (0,0,0,0)
    const r = a === 0 ? 0 : rgba[off];
    const g = a === 0 ? 0 : rgba[off + 1];
    const b = a === 0 ? 0 : rgba[off + 2];
    const key = (r * 16777216) + ((g << 16) | (b << 8) | a);

    if (!exactMap.has(key)) {
      if (exactPalette.length >= limit) {
        overflow = true;
        break;
      }
      exactMap.set(key, exactPalette.length);
      exactPalette.push([r, g, b, a]);
    }
  }

  if (!overflow) {
    // Sort palette so alpha < 255 entries come first -> minimal tRNS chunk
    const order = exactPalette.map((c, i) => ({ c, oldIdx: i }));
    order.sort((x, y) => x.c[3] - y.c[3]);
    const remap = new Uint8Array(exactPalette.length);
    const sortedPalette = [];
    for (let i = 0; i < order.length; i++) {
      remap[order[i].oldIdx] = i;
      sortedPalette.push(order[i].c);
    }

    const indices = new Uint8Array(pixelCount);
    for (let p = 0; p < pixelCount; p++) {
      const off = p * 4;
      const a = rgba[off + 3];
      const r = a === 0 ? 0 : rgba[off];
      const g = a === 0 ? 0 : rgba[off + 1];
      const b = a === 0 ? 0 : rgba[off + 2];
      const key = (r * 16777216) + ((g << 16) | (b << 8) | a);
      indices[p] = remap[exactMap.get(key)];
    }

    return { palette: sortedPalette, indices, lossless: true };
  }

  // 2. Perceptual 4D RGBA Histogram (R:5, G:5, B:5, A:3 -> 18-bit key) + Median-Cut
  let hasFullyTransparent = false;
  const hist = new Map();

  for (let p = 0; p < pixelCount; p++) {
    const off = p * 4;
    const a = rgba[off + 3];
    if (a < 16) {
      hasFullyTransparent = true;
      continue;
    }
    const r = rgba[off];
    const g = rgba[off + 1];
    const b = rgba[off + 2];
    const qr = r >> 3;
    const qg = g >> 3;
    const qb = b >> 3;
    const qa = a >> 5;
    const key = (qa << 15) | (qr << 10) | (qg << 5) | qb;

    let bin = hist.get(key);
    if (!bin) {
      bin = { r: qr, g: qg, b: qb, a: qa, count: 0, sr: 0, sg: 0, sb: 0, sa: 0 };
      hist.set(key, bin);
    }
    bin.count++;
    bin.sr += r;
    bin.sg += g;
    bin.sb += b;
    bin.sa += a;
  }

  const allBins = Array.from(hist.values());
  const targetBoxes = hasFullyTransparent ? Math.max(1, limit - 1) : limit;

  function makeBox(items) {
    let rMin = 31, rMax = 0;
    let gMin = 31, gMax = 0;
    let bMin = 31, bMax = 0;
    let aMin = 7, aMax = 0;
    let total = 0;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.r < rMin) rMin = it.r;
      if (it.r > rMax) rMax = it.r;
      if (it.g < gMin) gMin = it.g;
      if (it.g > gMax) gMax = it.g;
      if (it.b < bMin) bMin = it.b;
      if (it.b > bMax) bMax = it.b;
      if (it.a < aMin) aMin = it.a;
      if (it.a > aMax) aMax = it.a;
      total += it.count;
    }

    // Perceptually weighted channel spans (green & alpha weighted highest)
    const rSpan = (rMax - rMin) * 0.85;
    const gSpan = (gMax - gMin) * 1.15;
    const bSpan = (bMax - bMin) * 0.65;
    const aSpan = (aMax - aMin) * 3.5;
    const maxSpan = Math.max(rSpan, gSpan, bSpan, aSpan);

    return { items, total, rSpan, gSpan, bSpan, aSpan, maxSpan };
  }

  const boxes = allBins.length > 0 ? [makeBox(allBins)] : [];

  while (boxes.length < targetBoxes) {
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < boxes.length; i++) {
      const bx = boxes[i];
      if (bx.items.length < 2 || bx.maxSpan === 0) continue;
      const score = bx.maxSpan * Math.sqrt(bx.total);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;

    const box = boxes[bestIdx];
    const ch =
      box.aSpan >= box.gSpan && box.aSpan >= box.rSpan && box.aSpan >= box.bSpan
        ? "a"
        : box.gSpan >= box.rSpan && box.gSpan >= box.bSpan
        ? "g"
        : box.rSpan >= box.bSpan
        ? "r"
        : "b";

    box.items.sort((x, y) => x[ch] - y[ch]);

    const half = box.total / 2;
    let acc = 0;
    let splitAt = 1;
    for (let i = 0; i < box.items.length - 1; i++) {
      acc += box.items[i].count;
      if (acc >= half) {
        splitAt = i + 1;
        break;
      }
    }

    boxes.splice(
      bestIdx,
      1,
      makeBox(box.items.slice(0, splitAt)),
      makeBox(box.items.slice(splitAt))
    );
  }

  const palette = [];
  if (hasFullyTransparent) {
    palette.push([0, 0, 0, 0]);
  }
  for (const bx of boxes) {
    let sr = 0, sg = 0, sb = 0, sa = 0, c = 0;
    for (const it of bx.items) {
      sr += it.sr;
      sg += it.sg;
      sb += it.sb;
      sa += it.sa;
      c += it.count;
    }
    const avgA = Math.round(sa / c);
    palette.push([
      Math.round(sr / c),
      Math.round(sg / c),
      Math.round(sb / c),
      avgA >= 250 ? 255 : avgA,
    ]);
  }

  // Sort palette by alpha ascending (minimal tRNS chunk), then perceptual luminance (better DEFLATE/Sub compression)
  const luma = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  palette.sort((x, y) => (x[3] !== y[3] ? x[3] - y[3] : luma(x) - luma(y)));

  const palLen = palette.length;
  const palR = new Int16Array(palLen);
  const palG = new Int16Array(palLen);
  const palB = new Int16Array(palLen);
  const palA = new Int16Array(palLen);
  for (let i = 0; i < palLen; i++) {
    palR[i] = palette[i][0];
    palG[i] = palette[i][1];
    palB[i] = palette[i][2];
    palA[i] = palette[i][3];
  }

  // Fast 18-bit RGBA cache for nearest palette lookup
  const nearestCache = new Map();
  function findNearest(r, g, b, a) {
    if (a < 16 && hasFullyTransparent) return 0;
    const key = ((a >> 5) << 15) | ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const cached = nearestCache.get(key);
    if (cached !== undefined) return cached;

    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < palLen; i++) {
      const dr = r - palR[i];
      const dg = g - palG[i];
      const db = b - palB[i];
      const da = a - palA[i];
      // Perceptual RGB + alpha distance
      const dist = dr * dr * 2 + dg * dg * 4 + db * db + da * da * 6;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
        if (dist === 0) break;
      }
    }
    nearestCache.set(key, best);
    return best;
  }

  // 3. Map pixels with gentle clamped Floyd-Steinberg dithering
  const indices = new Uint8Array(pixelCount);
  const strength = Math.max(0, Math.min(1, ditherStrength));

  if (strength === 0) {
    for (let p = 0; p < pixelCount; p++) {
      const off = p * 4;
      indices[p] = findNearest(rgba[off], rgba[off + 1], rgba[off + 2], rgba[off + 3]);
    }
  } else {
    let errCurR = new Float32Array(width + 2);
    let errCurG = new Float32Array(width + 2);
    let errCurB = new Float32Array(width + 2);
    let errNxtR = new Float32Array(width + 2);
    let errNxtG = new Float32Array(width + 2);
    let errNxtB = new Float32Array(width + 2);

    const clampByte = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

    for (let y = 0; y < height; y++) {
      errNxtR.fill(0);
      errNxtG.fill(0);
      errNxtB.fill(0);

      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const off = p * 4;
        const a = rgba[off + 3];

        if (a < 16 && hasFullyTransparent) {
          indices[p] = 0;
          continue;
        }

        const xi = x + 1;
        const r = clampByte(rgba[off] + errCurR[xi]);
        const g = clampByte(rgba[off + 1] + errCurG[xi]);
        const b = clampByte(rgba[off + 2] + errCurB[xi]);

        const idx = findNearest(r, g, b, a);
        indices[p] = idx;

        // Diffuse clamped error (avoid speckling across sharp high-contrast edges)
        const er = Math.max(-48, Math.min(48, r - palR[idx])) * strength;
        const eg = Math.max(-48, Math.min(48, g - palG[idx])) * strength;
        const eb = Math.max(-48, Math.min(48, b - palB[idx])) * strength;

        errCurR[xi + 1] += er * 0.4375; // 7/16
        errCurG[xi + 1] += eg * 0.4375;
        errCurB[xi + 1] += eb * 0.4375;

        errNxtR[xi - 1] += er * 0.1875; // 3/16
        errNxtG[xi - 1] += eg * 0.1875;
        errNxtB[xi - 1] += eb * 0.1875;

        errNxtR[xi] += er * 0.3125; // 5/16
        errNxtG[xi] += eg * 0.3125;
        errNxtB[xi] += eb * 0.3125;

        errNxtR[xi + 1] += er * 0.0625; // 1/16
        errNxtG[xi + 1] += eg * 0.0625;
        errNxtB[xi + 1] += eb * 0.0625;
      }

      // Swap error rows
      [errCurR, errNxtR] = [errNxtR, errCurR];
      [errCurG, errNxtG] = [errNxtG, errCurG];
      [errCurB, errNxtB] = [errNxtB, errCurB];
    }
  }

  return { palette, indices, lossless: false };
}

// ---------------------------------------------------------------------------
// Native Zlib + PNG-8 Binary Encoder (IHDR + PLTE + tRNS + IDAT + IEND)
// ---------------------------------------------------------------------------

async function zlibDeflate(bytes) {
  const cs = new CompressionStream("deflate");
  const writer = cs.writable.getWriter();
  writer.write(bytes);
  writer.close();

  const chunks = [];
  let totalLen = 0;
  const reader = cs.readable.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    totalLen += value.length;
  }

  const out = new Uint8Array(totalLen);
  let off = 0;
  for (const ch of chunks) {
    out.set(ch, off);
    off += ch.length;
  }
  return out;
}

function makePngChunk(typeStr, data) {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length, false); // Big-endian length
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = typeStr.charCodeAt(i);
  }
  chunk.set(data, 8);
  const crc = crc32(chunk.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc, false); // Big-endian CRC-32
  return chunk;
}

/**
 * Encodes an RGBA buffer as a compact, spec-compliant PNG-8 (colorType = 3)
 * with minimal bit depth (1/2/4/8-bit), PLTE, optional minimal tRNS alpha chunk,
 * and native zlib DEFLATE compression.
 *
 * @param {Uint8ClampedArray} rgba
 * @param {number} width
 * @param {number} height
 * @param {{ maxColors?: number, ditherStrength?: number }} [opts]
 * @returns {Promise<{ bytes: Uint8Array, colors: number, bitDepth: number, lossless: boolean }>}
 */
export async function encodePng8FromRgba(rgba, width, height, opts = {}) {
  const { palette, indices, lossless } = quantizeRgbaForPng8(rgba, width, height, opts);
  const colorCount = palette.length;

  // Choose smallest PNG indexed bit depth (1, 2, 4, or 8)
  const bitDepth =
    colorCount <= 2 ? 1 : colorCount <= 4 ? 2 : colorCount <= 16 ? 4 : 8;
  const pixelsPerByte = 8 / bitDepth;
  const rowBytes = Math.ceil(width / pixelsPerByte);

  // Pack indexed pixels into scanlines (Filter 0 = None)
  const rawNone = new Uint8Array(height * (1 + rowBytes));
  if (bitDepth === 8) {
    for (let y = 0; y < height; y++) {
      const dstRow = y * (1 + rowBytes);
      rawNone[dstRow] = 0; // Filter type 0 (None)
      rawNone.set(indices.subarray(y * width, (y + 1) * width), dstRow + 1);
    }
  } else {
    const mask = (1 << bitDepth) - 1;
    for (let y = 0; y < height; y++) {
      const dstRow = y * (1 + rowBytes);
      rawNone[dstRow] = 0;
      const srcRow = y * width;
      for (let x = 0; x < width; x++) {
        const byteIdx = x >> (bitDepth === 4 ? 1 : bitDepth === 2 ? 2 : 3);
        const shift = 8 - bitDepth - ((x % pixelsPerByte) * bitDepth);
        rawNone[dstRow + 1 + byteIdx] |= (indices[srcRow + x] & mask) << shift;
      }
    }
  }

  // Also test Filter 1 (Sub) for 8-bit indexed images and pick smaller IDAT
  let compressedIdat = await zlibDeflate(rawNone);
  if (bitDepth === 8 && width * height <= 2_500_000) {
    const rawSub = new Uint8Array(height * (1 + rowBytes));
    for (let y = 0; y < height; y++) {
      const srcRow = y * (1 + rowBytes) + 1;
      const dstRow = y * (1 + rowBytes);
      rawSub[dstRow] = 1; // Filter type 1 (Sub)
      let prev = 0;
      for (let x = 0; x < rowBytes; x++) {
        const cur = rawNone[srcRow + x];
        rawSub[dstRow + 1 + x] = (cur - prev) & 0xff;
        prev = cur;
      }
    }
    const idatSub = await zlibDeflate(rawSub);
    if (idatSub.length < compressedIdat.length) {
      compressedIdat = idatSub;
    }
  }

  // IHDR chunk (13 bytes)
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = bitDepth;
  ihdr[9] = 3; // Color type 3 = Indexed-color (PNG-8)
  ihdr[10] = 0; // Compression: deflate
  ihdr[11] = 0; // Filter: adaptive
  ihdr[12] = 0; // Interlace: none

  // PLTE chunk (3 * colorCount bytes)
  const plte = new Uint8Array(colorCount * 3);
  let lastAlphaIdx = -1;
  for (let i = 0; i < colorCount; i++) {
    plte[i * 3] = palette[i][0];
    plte[i * 3 + 1] = palette[i][1];
    plte[i * 3 + 2] = palette[i][2];
    if (palette[i][3] < 255) lastAlphaIdx = i;
  }

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [
    signature,
    makePngChunk("IHDR", ihdr),
    makePngChunk("PLTE", plte),
  ];

  // Optional minimal tRNS chunk (only up to the last non-opaque palette entry)
  if (lastAlphaIdx >= 0) {
    const trns = new Uint8Array(lastAlphaIdx + 1);
    for (let i = 0; i <= lastAlphaIdx; i++) {
      trns[i] = palette[i][3];
    }
    parts.push(makePngChunk("tRNS", trns));
  }

  parts.push(makePngChunk("IDAT", compressedIdat));
  parts.push(makePngChunk("IEND", new Uint8Array(0)));

  const totalLen = parts.reduce((s, p) => s + p.length, 0);
  const pngBytes = new Uint8Array(totalLen);
  let off = 0;
  for (const p of parts) {
    pngBytes.set(p, off);
    off += p.length;
  }

  return { bytes: pngBytes, colors: colorCount, bitDepth, lossless };
}

// ---------------------------------------------------------------------------
// Perceptual Quality Metric (PSNR) & High-Level Browser Compressor
// ---------------------------------------------------------------------------

/**
 * Computes RGB PSNR (in dB) between two same-size RGBA buffers.
 * >= 38 dB: virtually indistinguishable; 34-37 dB: high quality; < 30 dB: visible loss.
 */
export function computeRgbaPsnr(origRgba, compRgba) {
  const len = origRgba.length;
  let mseSum = 0;
  let samples = 0;
  // Stride by 4 pixels on huge images for instant calculation
  const step = len > 4_000_000 ? 16 : 4;
  for (let i = 0; i < len; i += step) {
    const dr = origRgba[i] - compRgba[i];
    const dg = origRgba[i + 1] - compRgba[i + 1];
    const db = origRgba[i + 2] - compRgba[i + 2];
    mseSum += dr * dr + dg * dg + db * db;
    samples += 3;
  }
  const mse = mseSum / Math.max(1, samples);
  if (mse === 0) return 99;
  return 10 * Math.log10((255 * 255) / mse);
}

async function decodeBlobToRgba(blob, width, height) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("Falha ao decodificar candidata."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Compresses any supported image File (PNG, JPEG, WebP, or animated GIF)
 * in the browser while preserving visual quality and original format.
 * Never returns a file larger than the original.
 *
 * @param {File} file
 * @param {{ levelId?: "high" | "balanced" | "max", onProgress?: (pct: number) => void }} [opts]
 */
export async function compressImageFile(file, { levelId = "balanced", onProgress = null } = {}) {
  const level = getCompressLevel(levelId);
  const origBytes = new Uint8Array(await file.arrayBuffer());
  const origSize = origBytes.length;

  // 1. Animated / Static GIF -> delta-frame + palette optimization
  if (isGifBytes(origBytes)) {
    const decoded = decodeGif(origBytes);
    const compressedBytes = await encodeGif({
      width: decoded.width,
      height: decoded.height,
      loopCount: decoded.loopCount,
      frames: decoded.frames,
      maxColors: level.gifMaxColors,
      onProgress(cur, total) {
        if (onProgress) onProgress(Math.round((cur / total) * 100));
      },
    });

    if (compressedBytes.length < origSize) {
      return {
        blob: new Blob([compressedBytes], { type: "image/gif" }),
        bytes: compressedBytes,
        origSize,
        newSize: compressedBytes.length,
        width: decoded.width,
        height: decoded.height,
        keptOriginal: false,
        method: `GIF delta + ${level.gifMaxColors} cores (${decoded.frames.length} quadros)`,
      };
    }

    return {
      blob: new Blob([origBytes], { type: "image/gif" }),
      bytes: origBytes,
      origSize,
      newSize: origSize,
      width: decoded.width,
      height: decoded.height,
      keptOriginal: true,
      method: "GIF já otimizado",
    };
  }

  // 2. Load static image (PNG, JPEG, WebP) onto canvas
  const objUrl = URL.createObjectURL(file);
  const img = new Image();
  try {
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("Não foi possível decodificar esta imagem."));
      img.src = objUrl;
    });
  } finally {
    URL.revokeObjectURL(objUrl);
  }

  const width = img.naturalWidth;
  const height = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, width, height);

  const isPng = file.type === "image/png" || /\.png$/i.test(file.name);
  const isJpeg = file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
  const isWebp = file.type === "image/webp" || /\.webp$/i.test(file.name);

  if (onProgress) onProgress(30);

  // 2A. PNG -> TinyPNG-style PNG-8 indexed palette + zlib
  if (isPng) {
    const rgba = ctx.getImageData(0, 0, width, height).data;
    const png8 = await encodePng8FromRgba(rgba, width, height, {
      maxColors: level.pngMaxColors,
      ditherStrength: level.pngDither,
    });
    if (onProgress) onProgress(95);

    if (png8.bytes.length < origSize) {
      return {
        blob: new Blob([png8.bytes], { type: "image/png" }),
        bytes: png8.bytes,
        origSize,
        newSize: png8.bytes.length,
        width,
        height,
        keptOriginal: false,
        method: png8.lossless
          ? `PNG-8 sem perda (${png8.colors} cores · ${png8.bitDepth}-bit)`
          : `PNG-8 inteligente (${png8.colors} cores · ${png8.bitDepth}-bit)`,
      };
    }

    return {
      blob: new Blob([origBytes], { type: "image/png" }),
      bytes: origBytes,
      origSize,
      newSize: origSize,
      width,
      height,
      keptOriginal: true,
      method: "PNG já otimizado",
    };
  }

  // 2B. JPEG -> Perceptual PSNR-guided quality sweep (strips EXIF/ICC metadata)
  if (isJpeg) {
    const origRgba = ctx.getImageData(0, 0, width, height).data;
    let bestBlob = null;
    let bestQuality = level.jpgQualities[0];

    for (let i = 0; i < level.jpgQualities.length; i++) {
      const q = level.jpgQualities[i];
      const candidate = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Falha ao comprimir JPEG."))),
          "image/jpeg",
          q
        );
      });

      if (onProgress) onProgress(40 + Math.round(((i + 1) / level.jpgQualities.length) * 55));

      const candRgba = await decodeBlobToRgba(candidate, width, height);
      const psnr = computeRgbaPsnr(origRgba, candRgba);

      if (psnr >= level.jpgMinPsnr || bestBlob === null) {
        if (!bestBlob || candidate.size < bestBlob.size) {
          bestBlob = candidate;
          bestQuality = q;
        }
      } else {
        // Further lowering quality would drop below perceptual PSNR floor
        break;
      }
    }

    if (bestBlob && bestBlob.size < origSize) {
      const outBytes = new Uint8Array(await bestBlob.arrayBuffer());
      return {
        blob: bestBlob,
        bytes: outBytes,
        origSize,
        newSize: outBytes.length,
        width,
        height,
        keptOriginal: false,
        method: `JPEG otimizado (${Math.round(bestQuality * 100)}%, sem metadados)`,
      };
    }

    return {
      blob: new Blob([origBytes], { type: "image/jpeg" }),
      bytes: origBytes,
      origSize,
      newSize: origSize,
      width,
      height,
      keptOriginal: true,
      method: "JPEG já otimizado",
    };
  }

  // 2C. WebP (or fallback image format)
  const mime = isWebp ? "image/webp" : "image/png";
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Falha ao comprimir imagem."))),
      mime,
      level.webpQuality
    );
  });

  if (blob.size < origSize) {
    const outBytes = new Uint8Array(await blob.arrayBuffer());
    return {
      blob,
      bytes: outBytes,
      origSize,
      newSize: outBytes.length,
      width,
      height,
      keptOriginal: false,
      method: isWebp
        ? `WebP otimizado (${Math.round(level.webpQuality * 100)}%)`
        : "Imagem reotimizada",
    };
  }

  return {
    blob: new Blob([origBytes], { type: file.type || mime }),
    bytes: origBytes,
    origSize,
    newSize: origSize,
    width,
    height,
    keptOriginal: true,
    method: "Arquivo já otimizado",
  };
}
