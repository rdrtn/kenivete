/**
 * Brand Color Extractor & Color Wheel Harmony Engine (100% client-side).
 *
 * Extracts dominant brand colors from an uploaded client logo image,
 * computes WCAG-readable banner color schemes (Shape, Headline Text, CTA Button)
 * using classic color-wheel harmonies (Brand, Monochromatic, Complementary,
 * Analogous, Triadic, Split-Complementary), and renders an interactive SVG Color Wheel.
 */

// ---------------------------------------------------------------------------
// Color Space & WCAG Contrast Utilities
// ---------------------------------------------------------------------------

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function wrapHue(h) {
  return ((h % 360) + 360) % 360;
}

export function hexToRgb(hex) {
  const clean = String(hex || "#000000").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, "0").slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0,
  };
}

export function rgbToHex(r, g, b) {
  const toHex = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return { h: wrapHue(h), s, l };
}

export function hslToRgb(h, s, l) {
  const hn = wrapHue(h) / 360;
  const sn = clamp(s, 0, 1);
  const ln = clamp(l, 0, 1);

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  return {
    r: Math.round(hue2rgb(hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn) * 255),
    b: Math.round(hue2rgb(hn - 1 / 3) * 255),
  };
}

export function hslToHex(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

export function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHsl(r, g, b);
}

function relativeLuminance(r, g, b) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const la = relativeLuminance(a.r, a.g, a.b);
  const lb = relativeLuminance(b.r, b.g, b.b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Picks the highest-contrast readable text color on a given background hex,
 * preferring either pure white or a deep brand-tinted ink.
 */
export function pickReadableText(bgHex, baseHue) {
  const white = "#ffffff";
  const darkInk = hslToHex(baseHue, 0.32, 0.11);
  const cWhite = contrastRatio(bgHex, white);
  const cDark = contrastRatio(bgHex, darkInk);
  return cWhite >= cDark ? white : darkInk;
}

/**
 * Adjusts lightness of a color so that `textHex` has at least `minContrast` over it.
 */
function ensureContrastBg(h, s, l, textHex, minContrast = 4.6) {
  let candidate = hslToHex(h, s, l);
  if (contrastRatio(candidate, textHex) >= minContrast) return candidate;

  const textLum = (() => {
    const { r, g, b } = hexToRgb(textHex);
    return relativeLuminance(r, g, b);
  })();
  // If text is light, darken bg; if text is dark, lighten bg
  const step = textLum > 0.5 ? -0.04 : 0.04;
  let curL = l;
  for (let i = 0; i < 20; i++) {
    curL = clamp(curL + step, 0.08, 0.96);
    candidate = hslToHex(h, s, curL);
    if (contrastRatio(candidate, textHex) >= minContrast) return candidate;
  }
  return candidate;
}

// ---------------------------------------------------------------------------
// Logo Brand Color Extractor (Quantized Weighted Clustering)
// ---------------------------------------------------------------------------

function colorDistanceRgb(a, b) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Extracts up to `maxColors` representative brand colors from an HTMLImageElement,
 * prioritizing chromatic brand colors while also tracking logo brightness to suggest
 * whether a light or colored shape gives the best visibility for the logo.
 *
 * @param {HTMLImageElement} img
 * @param {number} maxColors
 * @returns {{
 *   swatches: Array<{ hex: string, h: number, s: number, l: number, weight: number }>,
 *   primaryHex: string,
 *   secondaryHex: string | null,
 *   recommendedSurface: "brand" | "light",
 *   isAchromatic: boolean
 * }}
 */
export function extractLogoPalette(img, maxColors = 5) {
  const sampleSize = 96;
  const canvas = document.createElement("canvas");
  const aspect = Math.max(1, img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1);
  if (aspect >= 1) {
    canvas.width = sampleSize;
    canvas.height = Math.max(12, Math.round(sampleSize / aspect));
  } else {
    canvas.height = sampleSize;
    canvas.width = Math.max(12, Math.round(sampleSize * aspect));
  }

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  // Quantize RGB into 5-bit buckets (32x32x32)
  const buckets = new Map();
  let opaqueCount = 0;
  let lumSum = 0;
  let darkPixelCount = 0;
  let lightPixelCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = relativeLuminance(r, g, b);
    opaqueCount++;
    lumSum += lum;
    if (lum < 0.28) darkPixelCount++;
    if (lum > 0.72) lightPixelCount++;

    const qr = r >> 3;
    const qg = g >> 3;
    const qb = b >> 3;
    const key = (qr << 10) | (qg << 5) | qb;
    let entry = buckets.get(key);
    if (!entry) {
      entry = { count: 0, rSum: 0, gSum: 0, bSum: 0 };
      buckets.set(key, entry);
    }
    entry.count++;
    entry.rSum += r;
    entry.gSum += g;
    entry.bSum += b;
  }

  if (opaqueCount === 0) {
    return {
      swatches: [{ hex: "#7f0003", h: 359, s: 1, l: 0.25, weight: 1 }],
      primaryHex: "#7f0003",
      secondaryHex: null,
      recommendedSurface: "brand",
      isAchromatic: false,
    };
  }

  // Convert buckets to averaged RGB/HSL candidates
  const candidates = [];
  for (const entry of buckets.values()) {
    const r = entry.rSum / entry.count;
    const g = entry.gSum / entry.count;
    const b = entry.bSum / entry.count;
    const hsl = rgbToHsl(r, g, b);
    const freq = entry.count / opaqueCount;

    // Ignore pure near-white background fills or extreme near-black outlines when scoring chroma
    const isNearWhite = hsl.l > 0.93 && hsl.s < 0.18;
    const isNearBlack = hsl.l < 0.07 && hsl.s < 0.2;

    // Chromatic brand score favors saturated, mid-luminance, prominent colors
    const chromaBoost = 0.25 + Math.pow(hsl.s, 1.35) * 3.2;
    const midLumFactor = 1 - Math.abs(hsl.l - 0.48) * 0.7;
    const penalty = isNearWhite ? 0.04 : isNearBlack ? 0.18 : 1;
    const score = freq * chromaBoost * clamp(midLumFactor, 0.25, 1) * penalty;

    candidates.push({
      r,
      g,
      b,
      h: hsl.h,
      s: hsl.s,
      l: hsl.l,
      freq,
      score,
      isNearWhite,
      isNearBlack,
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  // Deduplicate into perceptually distinct swatches (min Euclidean RGB distance >= 46)
  // Skip near-white background fills whenever chromatic or dark brand colors exist
  const hasNonWhite = candidates.some((c) => !c.isNearWhite && c.freq >= 0.008);
  const swatches = [];
  for (const c of candidates) {
    if (hasNonWhite && c.isNearWhite) continue;
    if (c.freq < 0.006 && swatches.length > 0) continue;
    if (swatches.every((s) => colorDistanceRgb(s, c) >= 48)) {
      swatches.push({
        r: c.r,
        g: c.g,
        b: c.b,
        hex: rgbToHex(c.r, c.g, c.b),
        h: Math.round(c.h),
        s: c.s,
        l: c.l,
        weight: c.freq,
      });
      if (swatches.length >= maxColors) break;
    }
  }

  if (swatches.length === 0) {
    const top = candidates[0];
    swatches.push({
      hex: rgbToHex(top.r, top.g, top.b),
      h: Math.round(top.h),
      s: top.s,
      l: top.l,
      weight: top.freq,
    });
  }

  // Determine whether logo is mostly achromatic (black/gray/white)
  const chromaticSwatches = swatches.filter((s) => s.s >= 0.16 && s.l > 0.08 && s.l < 0.92);
  const isAchromatic = chromaticSwatches.length === 0;
  const primary = chromaticSwatches[0] || swatches[0];
  const secondary = chromaticSwatches[1] || swatches.find((s) => s.hex !== primary.hex) || null;

  // Recommend "light" shape if logo is predominantly dark without a bright white container badge
  const avgLum = lumSum / opaqueCount;
  const darkRatio = darkPixelCount / opaqueCount;
  const lightRatio = lightPixelCount / opaqueCount;
  const recommendedSurface = darkRatio > 0.42 && lightRatio < 0.25 && avgLum < 0.35 ? "light" : "brand";

  return {
    swatches: swatches.map(({ hex, h, s, l, weight }) => ({ hex, h, s, l, weight })),
    primaryHex: primary.hex,
    secondaryHex: secondary ? secondary.hex : null,
    recommendedSurface,
    isAchromatic,
  };
}

// ---------------------------------------------------------------------------
// Color Wheel Harmonies Generator (WCAG Contrast Guaranteed)
// ---------------------------------------------------------------------------

/**
 * Generates 6 ready-to-apply banner palettes based on `baseHex` on the color wheel.
 *
 * @param {string} baseHex
 * @param {object} [opts]
 * @param {string | null} [opts.secondaryHex] Secondary extracted logo color (used in Brand palette)
 * @param {"brand" | "light"} [opts.surfaceMode] "brand" = rich colored shape + light text; "light" = soft tinted light shape + dark text (great for dark logos!)
 */
export function generateBannerHarmonies(
  baseHex,
  { secondaryHex = null, surfaceMode = "brand" } = {}
) {
  const base = hexToHsl(baseHex);
  const H = base.h;
  // Ensure even grayscale base produces tasteful slate-teal harmonies
  const effS = base.s < 0.12 ? 0.16 : clamp(base.s, 0.35, 0.92);
  const richS = base.s < 0.12 ? 0.18 : clamp(base.s, 0.48, 0.92);

  function buildScheme({ id, name, angleLabel, wheelHues, shapeH, shapeS, shapeL, ctaH, ctaS, ctaL, exactShapeHex = null, exactCtaHex = null }) {
    if (surfaceMode === "light") {
      // Soft light-tinted shape so dark logos pop cleanly, deep brand-tinted text, vivid harmony CTA
      const shapeColor = hslToHex(shapeH, clamp(effS * 0.45, 0.08, 0.28), 0.95);
      const textColor = hslToHex(shapeH, clamp(effS * 0.55, 0.12, 0.42), 0.14);
      const rawCta = exactCtaHex || hslToHex(ctaH, clamp(ctaS, 0.45, 0.92), clamp(ctaL, 0.34, 0.5));
      const ctaColor = pickReadableText(rawCta, ctaH);
      const ctaBg = ensureContrastBg(
        hexToHsl(rawCta).h,
        hexToHsl(rawCta).s,
        hexToHsl(rawCta).l,
        ctaColor,
        4.6
      );
      return { id, name, angleLabel, wheelHues, shapeColor, textColor, ctaBg, ctaColor };
    }

    // Rich colored shape (brand/harmony backdrop), crisp readable text, high-contrast CTA button
    const textColor = "#ffffff";
    let shapeColor;
    if (exactShapeHex && contrastRatio(exactShapeHex, textColor) >= 4.5) {
      shapeColor = exactShapeHex;
    } else {
      shapeColor = ensureContrastBg(shapeH, shapeS, clamp(shapeL, 0.18, 0.42), textColor, 4.8);
    }

    let ctaBg;
    if (exactCtaHex && contrastRatio(exactCtaHex, shapeColor) >= 2.2) {
      ctaBg = exactCtaHex;
    } else {
      ctaBg = hslToHex(ctaH, clamp(ctaS, 0.5, 0.95), clamp(ctaL, 0.46, 0.62));
      // Guarantee CTA button visibly stands out from the shape background
      if (contrastRatio(ctaBg, shapeColor) < 2.4) {
        ctaBg = hslToHex(ctaH, clamp(ctaS * 0.85, 0.2, 0.85), 0.88);
      }
    }
    const ctaColor = pickReadableText(ctaBg, ctaH);
    const finalCtaBg = ensureContrastBg(
      hexToHsl(ctaBg).h,
      hexToHsl(ctaBg).s,
      hexToHsl(ctaBg).l,
      ctaColor,
      4.6
    );

    return {
      id,
      name,
      angleLabel,
      wheelHues,
      shapeColor,
      textColor,
      ctaBg: finalCtaBg,
      ctaColor,
    };
  }

  const secHsl = secondaryHex ? hexToHsl(secondaryHex) : null;

  return [
    // 1. Original Brand
    buildScheme({
      id: "brand",
      name: "Da Marca",
      angleLabel: "Original",
      wheelHues: secHsl && secHsl.s >= 0.15 ? [H, secHsl.h] : [H],
      shapeH: H,
      shapeS: richS,
      shapeL: clamp(base.l, 0.2, 0.36),
      exactShapeHex: base.s >= 0.15 ? baseHex : null,
      ctaH: secHsl && secHsl.s >= 0.15 ? secHsl.h : H,
      ctaS: secHsl && secHsl.s >= 0.15 ? secHsl.s : richS,
      ctaL: surfaceMode === "light" ? clamp(base.l, 0.34, 0.48) : 0.96,
      exactCtaHex:
        surfaceMode === "light"
          ? baseHex
          : secHsl && contrastRatio(secondaryHex, baseHex) >= 2.6
            ? secondaryHex
            : "#ffffff",
    }),

    // 2. Complementary (180°)
    buildScheme({
      id: "complementary",
      name: "Complementar",
      angleLabel: "180°",
      wheelHues: [H, wrapHue(H + 180)],
      shapeH: H,
      shapeS: richS,
      shapeL: clamp(base.l, 0.2, 0.34),
      ctaH: wrapHue(H + 180),
      ctaS: clamp(richS * 1.05, 0.6, 0.92),
      ctaL: surfaceMode === "light" ? 0.4 : 0.56,
    }),

    // 3. Analogous (+30°)
    buildScheme({
      id: "analogous",
      name: "Análoga",
      angleLabel: "±30°",
      wheelHues: [wrapHue(H - 30), H, wrapHue(H + 30)],
      shapeH: H,
      shapeS: richS,
      shapeL: clamp(base.l, 0.2, 0.34),
      ctaH: wrapHue(H + 34),
      ctaS: clamp(richS * 1.05, 0.62, 0.94),
      ctaL: surfaceMode === "light" ? 0.42 : 0.58,
    }),

    // 4. Triadic (120° / 240°)
    buildScheme({
      id: "triadic",
      name: "Tríade",
      angleLabel: "120°",
      wheelHues: [H, wrapHue(H + 120), wrapHue(H + 240)],
      shapeH: H,
      shapeS: richS,
      shapeL: clamp(base.l, 0.2, 0.33),
      ctaH: wrapHue(H + 120),
      ctaS: clamp(richS * 1.02, 0.6, 0.92),
      ctaL: surfaceMode === "light" ? 0.4 : 0.56,
    }),

    // 5. Split-Complementary (±150°)
    buildScheme({
      id: "split",
      name: "Comp. Dividida",
      angleLabel: "±150°",
      wheelHues: [H, wrapHue(H + 150), wrapHue(H + 210)],
      shapeH: H,
      shapeS: richS,
      shapeL: clamp(base.l, 0.2, 0.34),
      ctaH: wrapHue(H + 150),
      ctaS: clamp(richS * 1.05, 0.6, 0.92),
      ctaL: surfaceMode === "light" ? 0.4 : 0.57,
    }),

    // 6. Monochromatic (same hue, tonal depth)
    buildScheme({
      id: "monochromatic",
      name: "Monocromática",
      angleLabel: "0°",
      wheelHues: [H],
      shapeH: H,
      shapeS: clamp(richS * 0.9, 0.25, 0.85),
      shapeL: 0.22,
      ctaH: H,
      ctaS: clamp(richS, 0.4, 0.9),
      ctaL: surfaceMode === "light" ? 0.42 : 0.86,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Interactive SVG Color Wheel Renderer
// ---------------------------------------------------------------------------

/**
 * Generates an inline SVG string of a crisp 36-segment HSL color wheel
 * with plotted harmony lines and dots for the active scheme.
 *
 * @param {number} baseHue Primary hue angle (0-360)
 * @param {number[]} wheelHues Harmony hue angles to highlight
 */
export function buildColorWheelSvg(baseHue, wheelHues = []) {
  const size = 124;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 54;
  const rInner = 35;
  const rMid = (rOuter + rInner) / 2;
  const segments = 36;

  const toXY = (deg, radius) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  let paths = "";
  for (let i = 0; i < segments; i++) {
    const a0 = (i * 360) / segments;
    const a1 = ((i + 1) * 360) / segments + 0.6; // slight overlap prevents hairlines
    const p0 = toXY(a0, rOuter);
    const p1 = toXY(a1, rOuter);
    const p2 = toXY(a1, rInner);
    const p3 = toXY(a0, rInner);
    const fill = hslToHex(a0 + 5, 0.82, 0.52);
    paths += `<path d="M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${rOuter} ${rOuter} 0 0 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} L ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} A ${rInner} ${rInner} 0 0 0 ${p3.x.toFixed(1)} ${p3.y.toFixed(1)} Z" fill="${fill}" />`;
  }

  const uniqueHues = wheelHues.length > 0 ? wheelHues : [baseHue];
  const pts = uniqueHues.map((h) => ({ h: wrapHue(h), ...toXY(h, rMid) }));

  // Connecting geometry inside the wheel
  let connectors = "";
  if (pts.length === 2) {
    connectors = `<line x1="${pts[0].x.toFixed(1)}" y1="${pts[0].y.toFixed(1)}" x2="${pts[1].x.toFixed(1)}" y2="${pts[1].y.toFixed(1)}" stroke="#111c1e" stroke-width="1.6" stroke-dasharray="3 2.5" opacity="0.7" />`;
  } else if (pts.length >= 3) {
    const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    connectors = `<polygon points="${poly}" fill="rgba(17,28,30,0.08)" stroke="#111c1e" stroke-width="1.5" stroke-dasharray="3 2.5" opacity="0.75" />`;
  }

  // Highlight dots on the ring
  let dots = "";
  pts.forEach((p, idx) => {
    const isPrimary = Math.abs(wrapHue(p.h - baseHue)) < 2 || idx === 0;
    const dotR = isPrimary ? 6.5 : 5;
    const fill = hslToHex(p.h, 0.85, 0.48);
    dots += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${dotR}" fill="${fill}" stroke="#ffffff" stroke-width="2.2" />`;
    dots += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${dotR + 1.2}" fill="none" stroke="#111c1e" stroke-width="1" opacity="0.45" />`;
  });

  // Center indicator showing active hue
  const centerFill = hslToHex(baseHue, 0.82, 0.48);

  return `
    <svg class="color-wheel-svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Círculo cromático da marca">
      ${paths}
      <circle cx="${cx}" cy="${cy}" r="${rInner - 1}" fill="#ffffff" />
      ${connectors}
      <circle cx="${cx}" cy="${cy}" r="11" fill="${centerFill}" stroke="#dbe5e6" stroke-width="1.5" />
      ${dots}
    </svg>
  `;
}
