/**
 * Interactive Visual Static Banner Creator (100% client-side, HTML5 Canvas).
 *
 * Supports Kenivete Display Ad presets:
 *  - Billboard:       970 × 250 px (<= 250 KB JPG)
 *  - Retângulo Médio: 300 × 250 px (<= 150 KB JPG)
 *  - Mobile:          320 × 100 px (<= 150 KB JPG)
 *
 * Composition Order (bottom to top):
 *  1. Solid backdrop + Main Image (cover, zoom, pan)
 *  2. Optional Reading Scrim / Gradient
 *  3. Overlay (Preset colorable SVG vector shape per format OR custom uploaded PNG)
 *  4. Top elements: Headline Text, CTA Button, Client Logo, Merchan Badge
 *  5. Optional 1px inner border
 */

import {
  DISPLAY_AD_PRESETS,
  getPresetById,
  optimizeStaticJpg,
} from "./display-ads.js";
import { analyzeBorderNeedFromRgba } from "./border-analyzer.js";
import {
  extractLogoPalette,
  generateBannerHarmonies,
  buildColorWheelSvg,
  hexToHsl,
  hslToHex,
} from "./color-harmony.js";

// ---------------------------------------------------------------------------
// Constants & Specs
// ---------------------------------------------------------------------------

const MERCHAN_FALLBACK_DATA_URI = "data:image/png;base64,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";

const MERCHAN_SPECS = {
  billboard: { w: 68, h: 68, right: 8, bottom: 8 },
  mrec: { w: 68, h: 68, right: 8, bottom: 8 },
  mobile: { w: 52, h: 52, right: 8, bottom: 25 },
};

const LOGO_SPECS = {
  billboard: { maxW: 340, maxH: 160, marginLeft: 50, vAlign: "center", marginTop: 0 },
  mrec: { maxW: 100, maxH: 100, marginLeft: 15, vAlign: "top", marginTop: 20 },
  mobile: { maxW: 70, maxH: 76, marginLeft: 10, vAlign: "center", marginTop: 0 },
};

// Exact vector curve definitions fitted to bill.svg, retangulo.svg, and mobile.svg
const OVERLAY_SHAPES = {
  billboard: { kind: "concave-arc", cx: 892.0, cy: 125.0, r: 236.5 },
  mrec: { kind: "concave-arc", cx: 402.0, cy: 125.0, r: 247.0 },
  mobile: { kind: "full-rect" },
};

const BUILTIN_FONTS = [
  { id: "Inter", label: "Inter (Sans moderna)", stack: '"Inter", sans-serif' },
  { id: "Montserrat", label: "Montserrat (Geométrica)", stack: '"Montserrat", sans-serif' },
  { id: "Poppins", label: "Poppins (Arredondada)", stack: '"Poppins", sans-serif' },
  { id: "Roboto", label: "Roboto (Clássica)", stack: '"Roboto", sans-serif' },
  { id: "Oswald", label: "Oswald (Condensada / Impacto)", stack: '"Oswald", sans-serif' },
  { id: "Playfair Display", label: "Playfair Display (Editorial)", stack: '"Playfair Display", serif' },
  { id: "Arial", label: "Arial (Sistema)", stack: "Arial, Helvetica, sans-serif" },
];

const CTA_PADDING_PRESETS = {
  compact: { padX: 12, padY: 7 },
  medium: { padX: 20, padY: 10 },
  large: { padX: 28, padY: 13 },
};

const HANDLE_SIZE = 9;
const HANDLE_HIT_RADIUS = 13;
const SNAP_THRESHOLD = 6;

function createDefaultLayoutForPreset(presetId) {
  if (presetId === "mrec") {
    return {
      bgOffsetX: 0,
      bgOffsetY: 0,
      bgZoom: 1,
      overlayX: 140,
      overlayY: 60,
      overlayW: 120,
      overlayH: 120,
      logoX: 15,
      logoY: 20,
      logoW: 100,
      logoH: 50,
      logoScalePct: 100,
      textX: 15,
      textY: 92,
      textMaxWidth: 142,
      textFontSize: 17,
      ctaX: 15,
      ctaY: 196,
      ctaFontSize: 11,
      ctaSize: "compact",
      scrimType: "none",
    };
  }
  if (presetId === "mobile") {
    return {
      bgOffsetX: 0,
      bgOffsetY: 0,
      bgZoom: 1,
      overlayX: 186,
      overlayY: 14,
      overlayW: 72,
      overlayH: 72,
      logoX: 10,
      logoY: 22,
      logoW: 70,
      logoH: 56,
      logoScalePct: 100,
      textX: 90,
      textY: 14,
      textMaxWidth: 160,
      textFontSize: 13,
      ctaX: 90,
      ctaY: 62,
      ctaFontSize: 10,
      ctaSize: "compact",
      scrimType: "none",
    };
  }
  // Default: billboard (970 x 250)
  return {
    bgOffsetX: 0,
    bgOffsetY: 0,
    bgZoom: 1,
    overlayX: 670,
    overlayY: 35,
    overlayW: 240,
    overlayH: 180,
    logoX: 50,
    logoY: 45,
    logoW: 160,
    logoH: 160,
    logoScalePct: 100,
    textX: 250,
    textY: 42,
    textMaxWidth: 385,
    textFontSize: 26,
    ctaX: 250,
    ctaY: 176,
    ctaFontSize: 14,
    ctaSize: "medium",
    scrimType: "none",
  };
}

// ---------------------------------------------------------------------------
// Utility Helpers
// ---------------------------------------------------------------------------

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function hexToRgba(hex, alpha) {
  const clean = (hex || "#000000").replace("#", "");
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, "0").slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function normalizeHex(raw, fallback = "#000000") {
  if (!raw) return fallback;
  let s = raw.trim();
  if (!s.startsWith("#")) s = "#" + s;
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return ("#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toLowerCase();
  }
  return fallback;
}

function formatBytesKB(bytes) {
  if (!bytes || bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(Math.max(0, r), w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url, name: file.name });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Não foi possível abrir "${file.name}".`));
    };
    img.src = url;
  });
}

function loadMerchanImage() {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      const fallback = new Image();
      fallback.onload = () => resolve(fallback);
      fallback.onerror = () => resolve(null);
      fallback.src = MERCHAN_FALLBACK_DATA_URI;
    };
    img.src = "merchan.png";
  });
}

function wrapTextLines(ctx, text, maxWidth) {
  const paragraphs = String(text || "").split(/\r?\n/);
  const lines = [];
  const safeMaxW = Math.max(40, maxWidth);

  for (const para of paragraphs) {
    if (para.trim() === "") {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= safeMaxW) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= safeMaxW || !chunk) {
              chunk += ch;
            } else {
              lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
}

/**
 * Computes the automatic logo dimensions and position according to each format's rules:
 *  - Billboard: max height 160px, vertically centered, 50px from left edge
 *  - Retângulo Médio: max width 100px, top-left (15px left, 20px top)
 *  - Mobile: max width 70px, vertically centered, 10px from left edge
 */
function computeLogoDefaultGeometry(img, presetId, scalePct = 100) {
  const preset = getPresetById(presetId);
  const spec = LOGO_SPECS[presetId] || LOGO_SPECS.billboard;
  const natW = Math.max(1, img.naturalWidth || img.width || 100);
  const natH = Math.max(1, img.naturalHeight || img.height || 100);
  const aspect = natW / natH;
  const factor = clamp(scalePct, 20, 100) / 100;

  let w;
  let h;
  if (presetId === "billboard") {
    // Billboard rule: driven by max height 160px
    h = spec.maxH * factor;
    w = h * aspect;
    if (w > spec.maxW * factor) {
      w = spec.maxW * factor;
      h = w / aspect;
    }
  } else {
    // Retângulo Médio (maxW 100) & Mobile (maxW 70): driven by max width
    w = spec.maxW * factor;
    h = w / aspect;
    if (h > spec.maxH * factor) {
      h = spec.maxH * factor;
      w = h * aspect;
    }
  }

  const rw = Math.max(12, Math.round(w));
  const rh = Math.max(12, Math.round(h));
  const x = spec.marginLeft;
  const y =
    spec.vAlign === "center"
      ? Math.round((preset.height - rh) / 2)
      : spec.marginTop;

  return { x, y, w: rw, h: rh };
}

// ---------------------------------------------------------------------------
// Main Controller Factory
// ---------------------------------------------------------------------------

/**
 * Initializes the Visual Static Banner Creator (Tab 6).
 *
 * @param {object} opts
 * @param {(blob: Blob, filename: string) => void} opts.triggerDownload
 */
export function initBannerCreator({ triggerDownload }) {
  const presetGridEl = document.getElementById("creator-preset-grid");
  const stageCanvas = document.getElementById("creator-canvas");
  const layerPills = Array.from(document.querySelectorAll("#creator-layer-pills .anchor-pill"));
  const subtabBtns = Array.from(document.querySelectorAll("#creator-subtabs .creator-subtab"));
  const subtabPanels = {
    media: document.getElementById("creator-pane-media"),
    text: document.getElementById("creator-pane-text"),
    cta: document.getElementById("creator-pane-cta"),
  };

  const merchanCheckbox = document.getElementById("creator-merchan-enabled");
  const resetLayoutBtn = document.getElementById("creator-reset-layout-btn");
  const showGuidesCheckbox = document.getElementById("creator-show-guides");
  const canvasMetaEl = document.getElementById("creator-canvas-meta");

  // 1. Main Image & Background controls
  const bgFileInput = document.getElementById("creator-bg-input");
  const bgUploadBtn = document.getElementById("creator-bg-upload-btn");
  const bgRemoveBtn = document.getElementById("creator-bg-remove-btn");
  const bgFileLabel = document.getElementById("creator-bg-file-label");
  const bgZoomRange = document.getElementById("creator-bg-zoom");
  const bgZoomValue = document.getElementById("creator-bg-zoom-val");
  const bgCenterBtn = document.getElementById("creator-bg-center-btn");
  const bgColorPicker = document.getElementById("creator-bg-color");

  // 2. Overlay controls (None / Preset Shape / Uploaded PNG)
  const overlayKindPills = Array.from(document.querySelectorAll("#creator-overlay-kind-pills .anchor-pill"));
  const overlayShapeBox = document.getElementById("creator-overlay-shape-box");
  const overlayShapeColorPicker = document.getElementById("creator-overlay-shape-color");
  const overlayShapeColorHex = document.getElementById("creator-overlay-shape-hex");
  const overlayShapeOpacityRange = document.getElementById("creator-overlay-shape-opacity");
  const overlayShapeOpacityVal = document.getElementById("creator-overlay-shape-opacity-val");
  const overlayImageBox = document.getElementById("creator-overlay-image-box");
  const overlayFileInput = document.getElementById("creator-overlay-input");
  const overlayUploadBtn = document.getElementById("creator-overlay-upload-btn");
  const overlayRemoveBtn = document.getElementById("creator-overlay-remove-btn");
  const overlayFileLabel = document.getElementById("creator-overlay-file-label");
  const overlaySettingsEl = document.getElementById("creator-overlay-settings");
  const overlayModePills = Array.from(document.querySelectorAll("#creator-overlay-mode-pills .anchor-pill"));
  const overlayScaleWrap = document.getElementById("creator-overlay-scale-wrap");
  const overlayScaleRange = document.getElementById("creator-overlay-scale");
  const overlayScaleVal = document.getElementById("creator-overlay-scale-val");
  const overlayOpacityRange = document.getElementById("creator-overlay-opacity");
  const overlayOpacityVal = document.getElementById("creator-overlay-opacity-val");
  const overlayCenterBtn = document.getElementById("creator-overlay-center-btn");

  // 3. Client Logo controls
  const logoFileInput = document.getElementById("creator-logo-input");
  const logoUploadBtn = document.getElementById("creator-logo-upload-btn");
  const logoRemoveBtn = document.getElementById("creator-logo-remove-btn");
  const logoFileLabel = document.getElementById("creator-logo-file-label");
  const logoSettingsEl = document.getElementById("creator-logo-settings");
  const logoScaleRange = document.getElementById("creator-logo-scale");
  const logoScaleVal = document.getElementById("creator-logo-scale-val");
  const logoRuleHintEl = document.getElementById("creator-logo-rule-hint");
  const logoResetBtn = document.getElementById("creator-logo-reset-btn");

  // 3b. Brand Color Wheel & Harmonies controls
  const harmonyCardEl = document.getElementById("creator-harmony-card");
  const colorWheelWrapEl = document.getElementById("creator-color-wheel-wrap");
  const logoSwatchesEl = document.getElementById("creator-logo-swatches");
  const harmonySurfacePills = Array.from(document.querySelectorAll("#creator-harmony-surface-pills .anchor-pill"));
  const harmonyHintEl = document.getElementById("creator-harmony-hint");
  const harmonyGridEl = document.getElementById("creator-harmony-grid");

  // 4. Optional Reading Scrim / Gradient controls
  const scrimSelect = document.getElementById("creator-scrim-type");
  const scrimColorPicker = document.getElementById("creator-scrim-color");
  const scrimOpacityRange = document.getElementById("creator-scrim-opacity");
  const scrimOpacityVal = document.getElementById("creator-scrim-opacity-val");

  // Text controls
  const textContentEl = document.getElementById("creator-text-content");
  const textFontSelect = document.getElementById("creator-text-font");
  const fontFileInput = document.getElementById("creator-font-input");
  const fontUploadBtn = document.getElementById("creator-font-upload-btn");
  const fontUploadStatus = document.getElementById("creator-font-status");
  const textWeightSelect = document.getElementById("creator-text-weight");
  const textSizeRange = document.getElementById("creator-text-size");
  const textSizeVal = document.getElementById("creator-text-size-val");
  const textLineHeightRange = document.getElementById("creator-text-lineheight");
  const textLineHeightVal = document.getElementById("creator-text-lineheight-val");
  const textWidthRange = document.getElementById("creator-text-width");
  const textWidthVal = document.getElementById("creator-text-width-val");
  const textColorPicker = document.getElementById("creator-text-color");
  const textColorHex = document.getElementById("creator-text-color-hex");
  const textAlignPills = Array.from(document.querySelectorAll("#creator-text-align-pills .anchor-pill"));
  const textShadowCheckbox = document.getElementById("creator-text-shadow");

  // CTA controls
  const ctaVisibleCheckbox = document.getElementById("creator-cta-visible");
  const ctaFieldsWrap = document.getElementById("creator-cta-fields");
  const ctaTextEl = document.getElementById("creator-cta-text");
  const ctaBgPicker = document.getElementById("creator-cta-bg");
  const ctaBgHex = document.getElementById("creator-cta-bg-hex");
  const ctaColorPicker = document.getElementById("creator-cta-color");
  const ctaColorHex = document.getElementById("creator-cta-color-hex");
  const ctaSizeRange = document.getElementById("creator-cta-fontsize");
  const ctaSizeVal = document.getElementById("creator-cta-fontsize-val");
  const ctaPaddingPills = Array.from(document.querySelectorAll("#creator-cta-padding-pills .anchor-pill"));
  const ctaRadiusRange = document.getElementById("creator-cta-radius");
  const ctaRadiusVal = document.getElementById("creator-cta-radius-val");
  const ctaWeightSelect = document.getElementById("creator-cta-weight");

  // Border & Export controls
  const borderCheckbox = document.getElementById("creator-border-enabled");
  const borderColorSelect = document.getElementById("creator-border-color");
  const borderCustomPicker = document.getElementById("creator-border-custom");
  const borderBadgeEl = document.getElementById("creator-border-badge");
  const checklistEl = document.getElementById("creator-checklist");
  const exportBtn = document.getElementById("creator-export-btn");
  const statusBarEl = document.getElementById("creator-status-bar");
  const statusTextEl = document.getElementById("creator-status-text");

  if (!stageCanvas || !presetGridEl) {
    return { handleDroppedFiles: () => {}, refresh: () => {} };
  }

  // Offscreen clean export canvas (never contains selection UI/guides)
  const exportCanvas = document.createElement("canvas");
  const exportCtx = exportCanvas.getContext("2d", { willReadFrequently: true });
  const stageCtx = stageCanvas.getContext("2d");

  const layoutsByPreset = {
    billboard: createDefaultLayoutForPreset("billboard"),
    mrec: createDefaultLayoutForPreset("mrec"),
    mobile: createDefaultLayoutForPreset("mobile"),
  };

  const state = {
    presetId: "billboard",
    selectedLayer: "text", // 'bg' | 'overlay' | 'logo' | 'text' | 'cta' | null
    hoveredLayer: null,
    activeSubtab: "media",
    showGuides: true,

    merchanEnabled: false,
    merchanImg: null,

    bgColor: "#162629",
    bgImage: null, // { img, url, name }

    overlayKind: "shape", // 'none' | 'shape' | 'image'
    overlayShapeColor: "#7f0003",
    overlayShapeOpacity: 1.0,
    overlayImage: null, // { img, url, name }
    overlayMode: "fullscreen", // 'fullscreen' | 'free'
    overlayOpacity: 1.0,

    logoImage: null, // { img, url, name }
    brandPalette: null,
    harmonyBaseHex: "#7f0003",
    harmonySurfaceMode: "brand", // 'brand' | 'light'
    activeHarmonyId: null,

    scrimColor: "#0b1416",
    scrimOpacity: 0.45,

    text: "Destaque sua campanha\ncom clareza e impacto",
    fontFamily: "Inter",
    fontWeight: "700",
    lineHeight: 1.16,
    textColor: "#ffffff",
    textAlign: "left",
    textShadow: false,
    customFonts: [],

    ctaVisible: true,
    ctaText: "CLIQUE AQUI",
    ctaBg: "#ffffff",
    ctaColor: "#111c1e",
    ctaRadius: 6,
    ctaWeight: "700",

    borderEnabled: false,
    borderColorMode: "gray",
    borderCustomHex: "#808080",

    lastEstimate: null,
    lastBorderAnalysis: null,
    exporting: false,
  };

  let activeSnapLines = [];
  let dragState = null;
  let estimateTimer = null;
  let estimateSeq = 0;

  // Preload merchan.png immediately
  loadMerchanImage().then((img) => {
    state.merchanImg = img;
    if (state.merchanEnabled) renderStage();
  });

  function getPreset() {
    return getPresetById(state.presetId);
  }

  function getLayout() {
    return layoutsByPreset[state.presetId];
  }

  function getFontStack(fontId) {
    const custom = state.customFonts.find((f) => f.id === fontId);
    if (custom) return custom.stack;
    const builtin = BUILTIN_FONTS.find((f) => f.id === fontId);
    return builtin ? builtin.stack : '"Inter", sans-serif';
  }

  function getActiveBorderColor() {
    if (state.borderColorMode === "black") return "#000000";
    if (state.borderColorMode === "custom") return normalizeHex(state.borderCustomHex, "#808080");
    return "#808080";
  }

  // -------------------------------------------------------------------------
  // Geometry Computations
  // -------------------------------------------------------------------------

  function computeBgRect(preset, layout) {
    if (!state.bgImage) return null;
    const img = state.bgImage.img;
    const coverScale = Math.max(preset.width / img.naturalWidth, preset.height / img.naturalHeight);
    const scale = coverScale * layout.bgZoom;
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (preset.width - dw) / 2 + layout.bgOffsetX;
    const dy = (preset.height - dh) / 2 + layout.bgOffsetY;
    return { x: dx, y: dy, w: dw, h: dh };
  }

  function computeOverlayImageRect(preset, layout) {
    if (state.overlayKind !== "image" || !state.overlayImage) return null;
    if (state.overlayMode === "fullscreen") {
      return { x: 0, y: 0, w: preset.width, h: preset.height };
    }
    return {
      x: layout.overlayX,
      y: layout.overlayY,
      w: Math.max(16, layout.overlayW),
      h: Math.max(16, layout.overlayH),
    };
  }

  function computeLogoRect(layout) {
    if (!state.logoImage) return null;
    return {
      x: layout.logoX,
      y: layout.logoY,
      w: Math.max(12, layout.logoW),
      h: Math.max(12, layout.logoH),
    };
  }

  function computeMerchanRect(preset) {
    if (!state.merchanEnabled) return null;
    const spec = MERCHAN_SPECS[preset.id] || MERCHAN_SPECS.billboard;
    return {
      x: preset.width - spec.w - spec.right,
      y: preset.height - spec.h - spec.bottom,
      w: spec.w,
      h: spec.h,
    };
  }

  function computeTextMetrics(ctx, layout) {
    const fontStack = getFontStack(state.fontFamily);
    ctx.font = `${state.fontWeight} ${layout.textFontSize}px ${fontStack}`;
    const lines = wrapTextLines(ctx, state.text, layout.textMaxWidth);
    const linePx = layout.textFontSize * state.lineHeight;
    let maxLineW = 0;
    for (const line of lines) {
      const m = ctx.measureText(line);
      if (m.width > maxLineW) maxLineW = m.width;
    }
    const boxW = Math.max(40, layout.textMaxWidth);
    const boxH = Math.max(layout.textFontSize, lines.length * linePx);
    return {
      lines,
      linePx,
      maxLineW,
      rect: { x: layout.textX, y: layout.textY, w: boxW, h: boxH },
    };
  }

  function computeCtaMetrics(ctx, layout) {
    if (!state.ctaVisible) return null;
    const fontStack = getFontStack(state.fontFamily);
    const label = (state.ctaText || "CLIQUE AQUI").trim() || "CLIQUE AQUI";
    ctx.font = `${state.ctaWeight} ${layout.ctaFontSize}px ${fontStack}`;
    const textW = ctx.measureText(label).width;
    const padPreset = CTA_PADDING_PRESETS[layout.ctaSize] || CTA_PADDING_PRESETS.medium;
    const scaleRatio = layout.ctaFontSize / 14;
    const padX = Math.round(padPreset.padX * clamp(scaleRatio, 0.72, 1.55));
    const padY = Math.round(padPreset.padY * clamp(scaleRatio, 0.72, 1.55));
    const w = Math.max(54, Math.round(textW + padX * 2));
    const h = Math.max(22, Math.round(layout.ctaFontSize * 1.2 + padY * 2));
    return {
      label,
      padX,
      padY,
      rect: { x: layout.ctaX, y: layout.ctaY, w, h },
    };
  }

  function getHandlePositions(rect, layer) {
    if (!rect) return [];
    if (
      (layer === "overlay" && state.overlayKind === "image" && state.overlayMode === "free") ||
      layer === "logo"
    ) {
      return [
        { id: "nw", x: rect.x, y: rect.y, cursor: "nwse-resize" },
        { id: "ne", x: rect.x + rect.w, y: rect.y, cursor: "nesw-resize" },
        { id: "sw", x: rect.x, y: rect.y + rect.h, cursor: "nesw-resize" },
        { id: "se", x: rect.x + rect.w, y: rect.y + rect.h, cursor: "nwse-resize" },
      ];
    }
    if (layer === "text") {
      return [
        { id: "w", x: rect.x, y: rect.y + rect.h / 2, cursor: "ew-resize" },
        { id: "e", x: rect.x + rect.w, y: rect.y + rect.h / 2, cursor: "ew-resize" },
        { id: "se", x: rect.x + rect.w, y: rect.y + rect.h, cursor: "nwse-resize" },
      ];
    }
    if (layer === "cta") {
      return [{ id: "se", x: rect.x + rect.w, y: rect.y + rect.h, cursor: "nwse-resize" }];
    }
    return [];
  }

  // -------------------------------------------------------------------------
  // Rendering Pipeline (Exact Layer Order)
  // -------------------------------------------------------------------------

  function drawScrim(ctx, preset, layout) {
    const type = layout.scrimType;
    if (!type || type === "none" || state.scrimOpacity <= 0.005) return;
    const { width: W, height: H } = preset;
    const alpha = clamp(state.scrimOpacity, 0, 0.92);

    if (type === "uniform") {
      ctx.fillStyle = hexToRgba(state.scrimColor, alpha);
      ctx.fillRect(0, 0, W, H);
      return;
    }

    let grad;
    if (type === "left") {
      grad = ctx.createLinearGradient(0, 0, W * 0.78, 0);
      grad.addColorStop(0, hexToRgba(state.scrimColor, alpha));
      grad.addColorStop(0.55, hexToRgba(state.scrimColor, alpha * 0.65));
      grad.addColorStop(1, hexToRgba(state.scrimColor, 0));
    } else if (type === "right") {
      grad = ctx.createLinearGradient(W, 0, W * 0.22, 0);
      grad.addColorStop(0, hexToRgba(state.scrimColor, alpha));
      grad.addColorStop(0.55, hexToRgba(state.scrimColor, alpha * 0.65));
      grad.addColorStop(1, hexToRgba(state.scrimColor, 0));
    } else if (type === "bottom") {
      grad = ctx.createLinearGradient(0, H, 0, H * 0.12);
      grad.addColorStop(0, hexToRgba(state.scrimColor, alpha));
      grad.addColorStop(0.55, hexToRgba(state.scrimColor, alpha * 0.55));
      grad.addColorStop(1, hexToRgba(state.scrimColor, 0));
    } else {
      return;
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function drawPresetOverlayShape(ctx, preset) {
    const shape = OVERLAY_SHAPES[preset.id] || OVERLAY_SHAPES.billboard;
    ctx.save();
    ctx.globalAlpha = clamp(state.overlayShapeOpacity, 0.05, 1);
    ctx.fillStyle = state.overlayShapeColor;

    if (shape.kind === "full-rect") {
      ctx.fillRect(0, 0, preset.width, preset.height);
    } else if (shape.kind === "concave-arc") {
      const { cx, cy, r } = shape;
      const halfH = preset.height / 2;
      const theta = Math.asin(clamp(halfH / r, -1, 1));
      const xTop = cx - Math.sqrt(Math.max(0, r * r - halfH * halfH));

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(xTop, 0);
      // Trace concave arc on right edge from top (PI + theta) through middle (PI) to bottom (PI - theta)
      ctx.arc(cx, cy, r, Math.PI + theta, Math.PI - theta, true);
      ctx.lineTo(0, preset.height);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawOverlayLayer(ctx, preset, layout) {
    if (state.overlayKind === "none") return;

    if (state.overlayKind === "shape") {
      drawPresetOverlayShape(ctx, preset);
      return;
    }

    if (state.overlayKind === "image" && state.overlayImage) {
      const r = computeOverlayImageRect(preset, layout);
      if (!r) return;
      ctx.save();
      ctx.globalAlpha = clamp(state.overlayOpacity, 0.05, 1);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(state.overlayImage.img, r.x, r.y, r.w, r.h);
      ctx.restore();
    }
  }

  function drawLogoLayer(ctx, layout) {
    if (!state.logoImage) return;
    const r = computeLogoRect(layout);
    if (!r) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(state.logoImage.img, r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  function drawMerchanLayer(ctx, preset) {
    if (!state.merchanEnabled || !state.merchanImg) return;
    const r = computeMerchanRect(preset);
    if (!r) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(state.merchanImg, r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  function drawTextAndCta(ctx, layout) {
    // 1. Headline Text
    const tm = computeTextMetrics(ctx, layout);
    const fontStack = getFontStack(state.fontFamily);
    ctx.save();
    ctx.font = `${state.fontWeight} ${layout.textFontSize}px ${fontStack}`;
    ctx.fillStyle = state.textColor;
    ctx.textBaseline = "top";
    ctx.textAlign = state.textAlign;

    if (state.textShadow) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = Math.max(4, Math.round(layout.textFontSize * 0.28));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(1, Math.round(layout.textFontSize * 0.06));
    }

    let anchorX = tm.rect.x;
    if (state.textAlign === "center") anchorX = tm.rect.x + tm.rect.w / 2;
    else if (state.textAlign === "right") anchorX = tm.rect.x + tm.rect.w;

    for (let i = 0; i < tm.lines.length; i++) {
      const lineY = tm.rect.y + i * tm.linePx;
      ctx.fillText(tm.lines[i], anchorX, lineY);
    }
    ctx.restore();

    // 2. CTA Button
    const cm = computeCtaMetrics(ctx, layout);
    if (cm) {
      const { rect, label } = cm;
      ctx.save();
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, state.ctaRadius);
      ctx.fillStyle = state.ctaBg;
      ctx.fill();

      ctx.font = `${state.ctaWeight} ${layout.ctaFontSize}px ${fontStack}`;
      ctx.fillStyle = state.ctaColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5);
      ctx.restore();
    }

    return { textMetrics: tm, ctaMetrics: cm };
  }

  /**
   * Renders clean composition to exportCanvas (exact 1:1 preset pixels):
   *  Bottom: Imagem principal (+ optional scrim)
   *  Middle: Overlay (Shape pré-definido OR PNG)
   *  Top:    Texto de chamada, Botão CTA, Logotipo do cliente, Merchan
   */
  function renderCleanBanner(includeBorder = state.borderEnabled) {
    const preset = getPreset();
    const layout = getLayout();

    if (exportCanvas.width !== preset.width || exportCanvas.height !== preset.height) {
      exportCanvas.width = preset.width;
      exportCanvas.height = preset.height;
    }

    const ctx = exportCtx;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // 1. Opaque backdrop + Main Image
    ctx.fillStyle = state.bgColor;
    ctx.fillRect(0, 0, preset.width, preset.height);

    if (!state.bgImage) {
      const grad = ctx.createLinearGradient(0, 0, preset.width, preset.height);
      grad.addColorStop(0, state.bgColor);
      grad.addColorStop(1, hexToRgba("#000000", 0.25));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, preset.width, preset.height);
    } else {
      const bgRect = computeBgRect(preset, layout);
      ctx.drawImage(state.bgImage.img, bgRect.x, bgRect.y, bgRect.w, bgRect.h);
    }

    // Optional reading scrim over main image
    drawScrim(ctx, preset, layout);

    // 2. Overlay (Shape pré-definido OR Uploaded PNG)
    drawOverlayLayer(ctx, preset, layout);

    // 3. Top group: Text, CTA Button, Client Logo, Merchan Badge
    const { textMetrics, ctaMetrics } = drawTextAndCta(ctx, layout);
    drawLogoLayer(ctx, layout);
    drawMerchanLayer(ctx, preset);

    // 4. Optional 1px inner border
    if (includeBorder) {
      ctx.fillStyle = getActiveBorderColor();
      ctx.fillRect(0, 0, preset.width, 1);
      ctx.fillRect(0, preset.height - 1, preset.width, 1);
      ctx.fillRect(0, 1, 1, preset.height - 2);
      ctx.fillRect(preset.width - 1, 1, 1, preset.height - 2);
    }

    ctx.restore();
    return { textMetrics, ctaMetrics };
  }

  function drawSelectionBox(ctx, rect, layer, isHoverOnly) {
    if (!rect) return;
    ctx.save();
    if (isHoverOnly) {
      ctx.strokeStyle = "rgba(14, 165, 233, 0.55)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
      ctx.restore();
      return;
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);

    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);

    const handles = getHandlePositions(rect, layer);
    for (const h of handles) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#0284c7";
      ctx.lineWidth = 1.75;
      ctx.fillRect(h.x - HANDLE_SIZE / 2, h.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
      ctx.strokeRect(h.x - HANDLE_SIZE / 2, h.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
    }
    ctx.restore();
  }

  function renderStage() {
    const preset = getPreset();
    const layout = getLayout();

    if (stageCanvas.width !== preset.width || stageCanvas.height !== preset.height) {
      stageCanvas.width = preset.width;
      stageCanvas.height = preset.height;
    }

    const { textMetrics, ctaMetrics } = renderCleanBanner(state.borderEnabled);

    stageCtx.clearRect(0, 0, preset.width, preset.height);
    stageCtx.drawImage(exportCanvas, 0, 0);

    if (state.showGuides) {
      const m = preset.id === "mobile" ? 10 : 14;
      stageCtx.save();
      stageCtx.strokeStyle = "rgba(14, 165, 233, 0.25)";
      stageCtx.lineWidth = 1;
      stageCtx.setLineDash([4, 4]);
      stageCtx.strokeRect(m + 0.5, m + 0.5, preset.width - m * 2 - 1, preset.height - m * 2 - 1);
      stageCtx.restore();
    }

    if (activeSnapLines.length > 0) {
      stageCtx.save();
      stageCtx.strokeStyle = "#0ea5e9";
      stageCtx.lineWidth = 1;
      stageCtx.setLineDash([4, 3]);
      for (const line of activeSnapLines) {
        stageCtx.beginPath();
        if (line.type === "v") {
          stageCtx.moveTo(Math.round(line.pos) + 0.5, 0);
          stageCtx.lineTo(Math.round(line.pos) + 0.5, preset.height);
        } else {
          stageCtx.moveTo(0, Math.round(line.pos) + 0.5);
          stageCtx.lineTo(preset.width, Math.round(line.pos) + 0.5);
        }
        stageCtx.stroke();
      }
      stageCtx.restore();
    }

    const rects = {
      overlay: computeOverlayImageRect(preset, layout),
      logo: computeLogoRect(layout),
      text: textMetrics.rect,
      cta: ctaMetrics ? ctaMetrics.rect : null,
      bg: { x: 0, y: 0, w: preset.width, h: preset.height },
    };

    if (state.hoveredLayer && state.hoveredLayer !== state.selectedLayer && state.hoveredLayer !== "bg") {
      drawSelectionBox(stageCtx, rects[state.hoveredLayer], state.hoveredLayer, true);
    }

    if (state.selectedLayer && state.selectedLayer !== "bg" && rects[state.selectedLayer]) {
      drawSelectionBox(stageCtx, rects[state.selectedLayer], state.selectedLayer, false);
    } else if (state.selectedLayer === "bg" && state.bgImage) {
      stageCtx.save();
      stageCtx.strokeStyle = "#0284c7";
      stageCtx.lineWidth = 2;
      stageCtx.setLineDash([6, 4]);
      stageCtx.strokeRect(2, 2, preset.width - 4, preset.height - 4);
      stageCtx.restore();
    }

    canvasMetaEl.textContent = `${preset.label} · ${preset.width} × ${preset.height} px · máx ${preset.maxKB} KB`;
    scheduleEstimate();
  }

  // -------------------------------------------------------------------------
  // Live JPG Weight & Border Contrast Estimation
  // -------------------------------------------------------------------------

  function scheduleEstimate() {
    clearTimeout(estimateTimer);
    estimateTimer = setTimeout(runLiveEstimate, 260);
  }

  async function runLiveEstimate() {
    const seq = ++estimateSeq;
    const preset = getPreset();
    try {
      renderCleanBanner(false);
      const imgData = exportCtx.getImageData(0, 0, preset.width, preset.height);
      const borderAnalysis = analyzeBorderNeedFromRgba(imgData.data, preset.width, preset.height);

      renderCleanBanner(state.borderEnabled);
      const res = await optimizeStaticJpg(exportCanvas, preset.safeTargetBytes, preset.maxBytes);
      if (seq !== estimateSeq) return;

      state.lastBorderAnalysis = borderAnalysis;
      state.lastEstimate = res;
      renderChecklist();
    } catch {
      // Ignore transient canvas errors
    }
  }

  function renderChecklist() {
    const preset = getPreset();
    const est = state.lastEstimate;
    const ba = state.lastBorderAnalysis;

    if (borderBadgeEl && ba) {
      borderBadgeEl.hidden = false;
      if (ba.needsBorder) {
        borderBadgeEl.textContent = "Fundo claro nas bordas — recomendada";
        borderBadgeEl.className = "diag-pill is-needed";
      } else {
        borderBadgeEl.textContent = "Contraste OK nas bordas";
        borderBadgeEl.className = "diag-pill is-ok";
      }
    }

    const weightLabel = est
      ? `${formatBytesKB(est.blob.size)} / ${preset.maxKB} KB (q=${Math.round(est.quality * 100)}%)`
      : `calculando… (máx ${preset.maxKB} KB)`;
    const weightClass = est ? (est.withinLimit ? "is-pass" : "is-warn") : "";

    const borderChipVal = state.borderEnabled
      ? `1px ${getActiveBorderColor().toUpperCase()}`
      : ba?.needsBorder
        ? "Sem borda (recomendada)"
        : "Sem borda";
    const borderChipClass = state.borderEnabled ? "is-pass" : ba?.needsBorder ? "is-warn" : "is-pass";

    checklistEl.innerHTML = `
      <div class="check-chip is-pass">
        <span class="check-chip-label">Dimensões</span>
        <span class="check-chip-val">${preset.width} × ${preset.height} px ✓</span>
      </div>
      <div class="check-chip is-pass">
        <span class="check-chip-label">Formato</span>
        <span class="check-chip-val">JPG (sem transparência) ✓</span>
      </div>
      <div class="check-chip ${weightClass}">
        <span class="check-chip-label">Peso estimado</span>
        <span class="check-chip-val">${weightLabel}</span>
      </div>
      <div class="check-chip ${borderChipClass}">
        <span class="check-chip-label">Borda interna</span>
        <span class="check-chip-val">${borderChipVal}</span>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // Hit-testing & Magnetic Snap
  // -------------------------------------------------------------------------

  function getCanvasCoords(e) {
    const rect = stageCanvas.getBoundingClientRect();
    const scaleX = stageCanvas.width / Math.max(1, rect.width);
    const scaleY = stageCanvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function pointInRect(px, py, r) {
    if (!r) return false;
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function hitTestCanvas(px, py) {
    const preset = getPreset();
    const layout = getLayout();
    const tm = computeTextMetrics(exportCtx, layout);
    const cm = computeCtaMetrics(exportCtx, layout);
    const ovRect = computeOverlayImageRect(preset, layout);
    const logoRect = computeLogoRect(layout);

    const rects = {
      logo: logoRect,
      cta: cm ? cm.rect : null,
      text: tm.rect,
      overlay: ovRect,
    };

    // 1. Check resize handles of currently selected layer first
    if (state.selectedLayer && rects[state.selectedLayer]) {
      const handles = getHandlePositions(rects[state.selectedLayer], state.selectedLayer);
      for (const h of handles) {
        if (Math.hypot(px - h.x, py - h.y) <= HANDLE_HIT_RADIUS) {
          return { layer: state.selectedLayer, handle: h.id, cursor: h.cursor };
        }
      }
    }

    // 2. Hit-test bodies in visual top-to-bottom order
    const zOrder = ["logo", "cta", "text", "overlay"];
    for (const layer of zOrder) {
      if (layer === "overlay" && (state.overlayKind !== "image" || !state.overlayImage || state.overlayMode === "fullscreen")) {
        continue;
      }
      if (layer === "logo" && !state.logoImage) continue;
      if (pointInRect(px, py, rects[layer])) {
        return { layer, handle: null, cursor: "move" };
      }
    }

    if (state.bgImage) {
      return { layer: "bg", handle: null, cursor: "grab" };
    }

    return { layer: null, handle: null, cursor: "default" };
  }

  function applyMagneticSnap(x, y, w, h, layer) {
    const preset = getPreset();
    const layout = getLayout();
    const margin = preset.id === "mobile" ? 10 : 14;
    const guides = [];

    const vTargets = [
      { pos: preset.width / 2, mode: "center" },
      { pos: margin, mode: "start" },
      { pos: preset.width - margin, mode: "end" },
    ];
    const hTargets = [
      { pos: preset.height / 2, mode: "center" },
      { pos: margin, mode: "start" },
      { pos: preset.height - margin, mode: "end" },
    ];

    if (layer === "logo") {
      const spec = LOGO_SPECS[preset.id] || LOGO_SPECS.billboard;
      vTargets.unshift({ pos: spec.marginLeft, mode: "start" });
      if (spec.vAlign === "top") hTargets.unshift({ pos: spec.marginTop, mode: "start" });
    } else if (layer === "cta") {
      vTargets.push({ pos: layout.textX, mode: "start" });
      vTargets.push({ pos: layout.textX + layout.textMaxWidth / 2, mode: "center" });
    } else if (layer === "text" && state.ctaVisible) {
      vTargets.push({ pos: layout.ctaX, mode: "start" });
    }

    let snappedX = x;
    let snappedY = y;

    for (const t of vTargets) {
      if (t.mode === "start" && Math.abs(x - t.pos) <= SNAP_THRESHOLD) {
        snappedX = t.pos;
        guides.push({ type: "v", pos: t.pos });
        break;
      }
      if (t.mode === "center" && Math.abs(x + w / 2 - t.pos) <= SNAP_THRESHOLD) {
        snappedX = t.pos - w / 2;
        guides.push({ type: "v", pos: t.pos });
        break;
      }
      if (t.mode === "end" && Math.abs(x + w - t.pos) <= SNAP_THRESHOLD) {
        snappedX = t.pos - w;
        guides.push({ type: "v", pos: t.pos });
        break;
      }
    }

    for (const t of hTargets) {
      if (t.mode === "start" && Math.abs(y - t.pos) <= SNAP_THRESHOLD) {
        snappedY = t.pos;
        guides.push({ type: "h", pos: t.pos });
        break;
      }
      if (t.mode === "center" && Math.abs(y + h / 2 - t.pos) <= SNAP_THRESHOLD) {
        snappedY = t.pos - h / 2;
        guides.push({ type: "h", pos: t.pos });
        break;
      }
      if (t.mode === "end" && Math.abs(y + h - t.pos) <= SNAP_THRESHOLD) {
        snappedY = t.pos - h;
        guides.push({ type: "h", pos: t.pos });
        break;
      }
    }

    return { x: Math.round(snappedX), y: Math.round(snappedY), guides };
  }

  // -------------------------------------------------------------------------
  // UI Sync Helpers
  // -------------------------------------------------------------------------

  function selectLayer(layer, syncSubtab = true) {
    state.selectedLayer = layer;
    for (const pill of layerPills) {
      pill.classList.toggle("is-active", pill.dataset.layer === layer);
    }
    if (syncSubtab && layer) {
      if (layer === "text") switchSubtab("text");
      else if (layer === "cta") switchSubtab("cta");
      else switchSubtab("media");
    }
    renderStage();
  }

  function switchSubtab(tabId) {
    state.activeSubtab = tabId;
    for (const btn of subtabBtns) {
      const active = btn.dataset.subtab === tabId;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    }
    for (const [key, panel] of Object.entries(subtabPanels)) {
      if (panel) panel.hidden = key !== tabId;
    }
  }

  function renderPresetButtons() {
    presetGridEl.innerHTML = DISPLAY_AD_PRESETS.map((p) => {
      const isActive = p.id === state.presetId;
      return `
        <button type="button" class="option-card ${isActive ? "is-active" : ""}" data-preset="${p.id}">
          <div class="option-card-head">
            <span class="option-card-title">${p.label}</span>
            <span class="mini-tag is-info">≤ ${p.maxKB} KB</span>
          </div>
          <span class="option-card-meta">${p.width} × ${p.height} px · JPG</span>
        </button>
      `;
    }).join("");

    for (const btn of presetGridEl.querySelectorAll("[data-preset]")) {
      btn.addEventListener("click", () => {
        const nextId = btn.dataset.preset;
        if (nextId === state.presetId) return;
        state.presetId = nextId;
        if (state.overlayKind === "image" && state.overlayImage && state.overlayMode === "free") {
          fitOverlayInPresetIfNeeded(nextId);
        }
        renderPresetButtons();
        syncControlsFromState();
        renderStage();
      });
    }
  }

  function fitOverlayInPresetIfNeeded(presetId) {
    if (!state.overlayImage) return;
    const preset = getPresetById(presetId);
    const layout = layoutsByPreset[presetId];
    const img = state.overlayImage.img;
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    if (layout.overlayW > preset.width * 0.9 || layout.overlayH > preset.height * 0.9) {
      const maxH = preset.height * 0.72;
      const maxW = preset.width * 0.42;
      let w = maxW;
      let h = w / aspect;
      if (h > maxH) {
        h = maxH;
        w = h * aspect;
      }
      layout.overlayW = Math.round(w);
      layout.overlayH = Math.round(h);
      layout.overlayX = Math.round(preset.width - w - (preset.id === "mobile" ? 12 : 24));
      layout.overlayY = Math.round((preset.height - h) / 2);
    }
  }

  function applyDefaultLogoAcrossPresets(img) {
    for (const p of DISPLAY_AD_PRESETS) {
      const lay = layoutsByPreset[p.id];
      const g = computeLogoDefaultGeometry(img, p.id, 100);
      lay.logoX = g.x;
      lay.logoY = g.y;
      lay.logoW = g.w;
      lay.logoH = g.h;
      lay.logoScalePct = 100;

      // Avoid overlapping wide Billboard logos with default Text/CTA
      if (p.id === "billboard") {
        const minTextX = g.x + g.w + 28;
        if (lay.textX < minTextX && minTextX < 520) {
          lay.textX = minTextX;
          lay.ctaX = minTextX;
          lay.textMaxWidth = Math.max(200, Math.min(lay.textMaxWidth, 642 - minTextX));
        }
      } else if (p.id === "mrec") {
        const minTextY = g.y + g.h + 12;
        if (lay.textY < minTextY && minTextY < 145) {
          lay.textY = minTextY;
        }
      }
    }
  }

  function getLogoRuleDescription(presetId) {
    if (presetId === "mrec") {
      return "Padrão Retângulo Médio: máx. 100px de largura · canto superior esquerdo (15px esq., 20px topo).";
    }
    if (presetId === "mobile") {
      return "Padrão Mobile: máx. 70px de largura · centralizado verticalmente (10px da esquerda).";
    }
    return "Padrão Billboard: máx. 160px de altura · centralizado verticalmente (50px da esquerda).";
  }

  function populateFontSelect() {
    const allFonts = [...state.customFonts, ...BUILTIN_FONTS];
    textFontSelect.innerHTML = allFonts
      .map((f) => `<option value="${f.id}">${f.label}</option>`)
      .join("");
    textFontSelect.value = state.fontFamily;
  }

  function syncControlsFromState() {
    const preset = getPreset();
    const layout = getLayout();

    // Merchan & Guides
    if (merchanCheckbox) merchanCheckbox.checked = state.merchanEnabled;
    showGuidesCheckbox.checked = state.showGuides;

    // 1. Main Image
    bgFileLabel.textContent = state.bgImage
      ? `${state.bgImage.name} (${state.bgImage.img.naturalWidth}×${state.bgImage.img.naturalHeight})`
      : "Nenhuma imagem enviada";
    bgRemoveBtn.hidden = !state.bgImage;
    bgZoomRange.value = String(Math.round(layout.bgZoom * 100));
    bgZoomValue.textContent = `${Math.round(layout.bgZoom * 100)}%`;
    bgZoomRange.disabled = !state.bgImage;
    bgCenterBtn.disabled = !state.bgImage;
    bgColorPicker.value = state.bgColor;

    // 2. Overlay (None / Preset Shape / PNG Image)
    for (const p of overlayKindPills) {
      p.classList.toggle("is-active", p.dataset.kind === state.overlayKind);
    }
    overlayShapeBox.hidden = state.overlayKind !== "shape";
    overlayImageBox.hidden = state.overlayKind !== "image";

    overlayShapeColorPicker.value = state.overlayShapeColor;
    overlayShapeColorHex.value = state.overlayShapeColor.toUpperCase();
    overlayShapeOpacityRange.value = String(Math.round(state.overlayShapeOpacity * 100));
    overlayShapeOpacityVal.textContent = `${Math.round(state.overlayShapeOpacity * 100)}%`;

    overlayFileLabel.textContent = state.overlayImage
      ? `${state.overlayImage.name} (${state.overlayImage.img.naturalWidth}×${state.overlayImage.img.naturalHeight})`
      : "Nenhum PNG enviado";
    overlayRemoveBtn.hidden = !state.overlayImage;
    overlaySettingsEl.hidden = !state.overlayImage;
    for (const p of overlayModePills) {
      p.classList.toggle("is-active", p.dataset.mode === state.overlayMode);
    }
    overlayScaleWrap.hidden = state.overlayMode !== "free";
    if (state.overlayImage && state.overlayMode === "free") {
      const pct = Math.round((layout.overlayW / preset.width) * 100);
      overlayScaleRange.value = String(clamp(pct, 8, 100));
      overlayScaleVal.textContent = `${clamp(pct, 8, 100)}%`;
    }
    overlayOpacityRange.value = String(Math.round(state.overlayOpacity * 100));
    overlayOpacityVal.textContent = `${Math.round(state.overlayOpacity * 100)}%`;

    // 3. Client Logo
    logoFileLabel.textContent = state.logoImage
      ? `${state.logoImage.name} (${layout.logoW}×${layout.logoH} px)`
      : "Nenhum logotipo enviado (opcional)";
    logoRemoveBtn.hidden = !state.logoImage;
    logoSettingsEl.hidden = !state.logoImage;
    logoScaleRange.value = String(clamp(Math.round(layout.logoScalePct), 20, 100));
    logoScaleVal.textContent = `${layout.logoW}×${layout.logoH}px`;
    if (logoRuleHintEl) logoRuleHintEl.textContent = getLogoRuleDescription(preset.id);

    // 4. Scrim
    scrimSelect.value = layout.scrimType;
    scrimColorPicker.value = state.scrimColor;
    scrimOpacityRange.value = String(Math.round(state.scrimOpacity * 100));
    scrimOpacityVal.textContent = `${Math.round(state.scrimOpacity * 100)}%`;

    // Text
    textContentEl.value = state.text;
    textFontSelect.value = state.fontFamily;
    textWeightSelect.value = state.fontWeight;
    textSizeRange.min = "10";
    textSizeRange.max = preset.id === "mobile" ? "36" : "72";
    textSizeRange.value = String(layout.textFontSize);
    textSizeVal.textContent = `${layout.textFontSize}px`;

    textLineHeightRange.value = String(Math.round(state.lineHeight * 100));
    textLineHeightVal.textContent = state.lineHeight.toFixed(2);

    textWidthRange.min = "80";
    textWidthRange.max = String(preset.width - 16);
    textWidthRange.value = String(clamp(Math.round(layout.textMaxWidth), 80, preset.width - 16));
    textWidthVal.textContent = `${Math.round(layout.textMaxWidth)}px`;

    textColorPicker.value = state.textColor;
    textColorHex.value = state.textColor.toUpperCase();
    for (const p of textAlignPills) {
      p.classList.toggle("is-active", p.dataset.align === state.textAlign);
    }
    textShadowCheckbox.checked = state.textShadow;

    // CTA
    ctaVisibleCheckbox.checked = state.ctaVisible;
    ctaFieldsWrap.hidden = !state.ctaVisible;
    ctaTextEl.value = state.ctaText;
    ctaBgPicker.value = state.ctaBg;
    ctaBgHex.value = state.ctaBg.toUpperCase();
    ctaColorPicker.value = state.ctaColor;
    ctaColorHex.value = state.ctaColor.toUpperCase();
    ctaSizeRange.value = String(layout.ctaFontSize);
    ctaSizeVal.textContent = `${layout.ctaFontSize}px`;
    for (const p of ctaPaddingPills) {
      p.classList.toggle("is-active", p.dataset.size === layout.ctaSize);
    }
    ctaRadiusRange.value = String(state.ctaRadius);
    ctaRadiusVal.textContent = state.ctaRadius >= 30 ? "Pílula" : `${state.ctaRadius}px`;
    ctaWeightSelect.value = state.ctaWeight;

    // Border
    borderCheckbox.checked = state.borderEnabled;
    borderColorSelect.value = state.borderColorMode;
    borderColorSelect.disabled = !state.borderEnabled;
    borderCustomPicker.hidden = state.borderColorMode !== "custom";
    borderCustomPicker.value = state.borderCustomHex;
    borderCustomPicker.disabled = !state.borderEnabled;

    // Layer pills
    for (const pill of layerPills) {
      const l = pill.dataset.layer;
      if (l === "overlay") {
        pill.disabled = !(state.overlayKind === "image" && state.overlayImage && state.overlayMode === "free");
      }
      if (l === "logo") pill.disabled = !state.logoImage;
      if (l === "cta") pill.disabled = !state.ctaVisible;
      pill.classList.toggle("is-active", l === state.selectedLayer);
    }
  }

  // -------------------------------------------------------------------------
  // File Loaders (Main Image, Overlay PNG, Client Logo, Custom Font)
  // -------------------------------------------------------------------------

  async function loadBgFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const loaded = await loadImageFromFile(file);
      if (state.bgImage?.url) URL.revokeObjectURL(state.bgImage.url);
      state.bgImage = loaded;
      for (const presetId of Object.keys(layoutsByPreset)) {
        layoutsByPreset[presetId].bgOffsetX = 0;
        layoutsByPreset[presetId].bgOffsetY = 0;
        layoutsByPreset[presetId].bgZoom = 1;
      }
      syncControlsFromState();
      renderStage();
      showStatus(`Foto principal carregada: ${file.name}`);
    } catch (err) {
      showStatus(err.message, true);
    }
  }

  async function loadOverlayFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const loaded = await loadImageFromFile(file);
      if (state.overlayImage?.url) URL.revokeObjectURL(state.overlayImage.url);
      state.overlayImage = loaded;
      state.overlayKind = "image";

      const preset = getPreset();
      const imgRatio = loaded.img.naturalWidth / Math.max(1, loaded.img.naturalHeight);
      const presetRatio = preset.width / preset.height;
      const ratioDiff = Math.max(imgRatio / presetRatio, presetRatio / imgRatio);

      if (ratioDiff <= 1.08 && loaded.img.naturalWidth >= preset.width * 0.75) {
        state.overlayMode = "fullscreen";
      } else {
        state.overlayMode = "free";
        for (const p of DISPLAY_AD_PRESETS) {
          const lay = layoutsByPreset[p.id];
          const maxH = p.height * 0.75;
          const maxW = p.width * 0.55;
          let w = maxW;
          let h = w / imgRatio;
          if (h > maxH) {
            h = maxH;
            w = h * imgRatio;
          }
          lay.overlayW = Math.round(w);
          lay.overlayH = Math.round(h);
          lay.overlayX = 0;
          lay.overlayY = Math.round((p.height - h) / 2);
        }
      }

      if (state.overlayMode === "free") selectLayer("overlay", false);
      syncControlsFromState();
      renderStage();
      showStatus(
        `Overlay PNG carregado (${state.overlayMode === "fullscreen" ? "tela cheia" : "elemento livre"}): ${file.name}`
      );
    } catch (err) {
      showStatus(err.message, true);
    }
  }

  // -------------------------------------------------------------------------
  // Brand Color Wheel & 1-Click Harmony Application
  // -------------------------------------------------------------------------

  function applyHarmonyScheme(scheme, announce = true) {
    if (!scheme) return;
    state.activeHarmonyId = scheme.id;
    // Switch to preset shape automatically if overlay was disabled so user sees the shape color right away
    if (state.overlayKind === "none") {
      state.overlayKind = "shape";
    }
    state.overlayShapeColor = scheme.shapeColor;
    state.textColor = scheme.textColor;
    state.ctaBg = scheme.ctaBg;
    state.ctaColor = scheme.ctaColor;

    syncControlsFromState();
    renderHarmonyPanel();
    renderStage();
    if (announce) {
      showStatus(
        `Paleta "${scheme.name}" aplicada no Shape (${scheme.shapeColor.toUpperCase()}), Texto e Botão CTA.`,
        false,
        true
      );
    }
  }

  function renderHarmonyPanel() {
    if (!harmonyCardEl) return;
    if (!state.logoImage || !state.brandPalette) {
      harmonyCardEl.hidden = true;
      return;
    }

    harmonyCardEl.hidden = false;
    const palette = state.brandPalette;
    const secondaryHex =
      palette.swatches.find((s) => s.hex.toLowerCase() !== state.harmonyBaseHex.toLowerCase())?.hex ||
      palette.secondaryHex;

    const harmonies = generateBannerHarmonies(state.harmonyBaseHex, {
      secondaryHex,
      surfaceMode: state.harmonySurfaceMode,
    });

    const activeScheme = harmonies.find((h) => h.id === state.activeHarmonyId) || harmonies[1];
    const baseHsl = hexToHsl(state.harmonyBaseHex);

    // 1. Interactive SVG Color Wheel
    if (colorWheelWrapEl) {
      colorWheelWrapEl.innerHTML = buildColorWheelSvg(baseHsl.h, activeScheme.wheelHues);
    }

    // 2. Extracted Logo Swatches (user can pick which brand color drives the wheel)
    if (logoSwatchesEl) {
      logoSwatchesEl.innerHTML = palette.swatches
        .map((sw) => {
          const isActive = sw.hex.toLowerCase() === state.harmonyBaseHex.toLowerCase();
          return `
            <button
              type="button"
              class="logo-swatch-btn ${isActive ? "is-active" : ""}"
              data-swatch="${sw.hex}"
              title="Usar ${sw.hex.toUpperCase()} como cor base"
              aria-label="Usar cor ${sw.hex.toUpperCase()}"
            >
              <span class="logo-swatch-dot" style="background:${sw.hex}"></span>
              <span class="mono">${sw.hex.toUpperCase()}</span>
            </button>
          `;
        })
        .join("");

      for (const btn of logoSwatchesEl.querySelectorAll("[data-swatch]")) {
        btn.addEventListener("click", () => {
          state.harmonyBaseHex = btn.dataset.swatch;
          const nextHarmonies = generateBannerHarmonies(state.harmonyBaseHex, {
            secondaryHex:
              palette.swatches.find((s) => s.hex.toLowerCase() !== state.harmonyBaseHex.toLowerCase())?.hex ||
              null,
            surfaceMode: state.harmonySurfaceMode,
          });
          if (state.activeHarmonyId) {
            const matching = nextHarmonies.find((h) => h.id === state.activeHarmonyId) || nextHarmonies[0];
            applyHarmonyScheme(matching, true);
          } else {
            renderHarmonyPanel();
          }
        });
      }
    }

    // 3. Surface mode pills (Shape colorido vs Shape claro)
    for (const pill of harmonySurfacePills) {
      pill.classList.toggle("is-active", pill.dataset.surface === state.harmonySurfaceMode);
    }

    if (harmonyHintEl) {
      if (palette.isAchromatic) {
        harmonyHintEl.textContent =
          "Logotipo neutro detectado — clique no círculo cromático para escolher um matiz ou aplique uma paleta abaixo.";
      } else if (palette.recommendedSurface === "light") {
        harmonyHintEl.textContent =
          "Logotipo escuro detectado: o modo \"Shape claro\" dá mais destaque à marca. Clique em qualquer harmonia para aplicar.";
      } else {
        harmonyHintEl.textContent =
          "Clique em uma harmonia abaixo para aplicar automaticamente no Shape, Texto e Botão CTA (contraste WCAG garantido).";
      }
    }

    // 4. 6 Clickable Harmony Cards
    if (harmonyGridEl) {
      harmonyGridEl.innerHTML = harmonies
        .map((h) => {
          const isActive = h.id === state.activeHarmonyId;
          return `
            <button type="button" class="harmony-option ${isActive ? "is-active" : ""}" data-harmony="${h.id}">
              <div class="harmony-option-head">
                <span class="harmony-option-title">${h.name}</span>
                <span class="harmony-angle-tag">${h.angleLabel}</span>
              </div>
              <div class="harmony-preview-row" aria-hidden="true">
                <span class="harmony-chip" title="Shape: ${h.shapeColor.toUpperCase()}">
                  <i class="harmony-dot" style="background:${h.shapeColor}"></i>
                  <span>Shape</span>
                </span>
                <span class="harmony-chip" title="Texto: ${h.textColor.toUpperCase()}">
                  <i class="harmony-dot" style="background:${h.textColor}"></i>
                  <span>Texto</span>
                </span>
                <span class="harmony-chip" title="CTA: ${h.ctaBg.toUpperCase()}">
                  <i class="harmony-dot" style="background:${h.ctaBg}"></i>
                  <span>CTA</span>
                </span>
              </div>
            </button>
          `;
        })
        .join("");

      for (const btn of harmonyGridEl.querySelectorAll("[data-harmony]")) {
        btn.addEventListener("click", () => {
          const picked = harmonies.find((h) => h.id === btn.dataset.harmony);
          if (picked) applyHarmonyScheme(picked, true);
        });
      }
    }
  }

  async function loadLogoFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const loaded = await loadImageFromFile(file);
      if (state.logoImage?.url) URL.revokeObjectURL(state.logoImage.url);
      state.logoImage = loaded;
      applyDefaultLogoAcrossPresets(loaded.img);

      // Extract brand colors from uploaded logo for Color Wheel suggestions
      const palette = extractLogoPalette(loaded.img, 5);
      state.brandPalette = palette;
      state.harmonyBaseHex = palette.primaryHex;
      state.harmonySurfaceMode = palette.recommendedSurface;
      state.activeHarmonyId = null;

      selectLayer("logo", false);
      syncControlsFromState();
      renderHarmonyPanel();
      renderStage();
      showStatus(
        `Logotipo carregado (${palette.swatches.length} cor(es) da marca detectadas) — escolha uma harmonia no Círculo Cromático!`,
        false,
        true
      );
    } catch (err) {
      showStatus(err.message, true);
    }
  }

  async function loadCustomFontFile(file) {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const baseName =
        file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9 _-]/g, "").trim() || "FonteCustom";
      const familyId = `CustomFont_${Date.now()}`;
      const face = new FontFace(familyId, buf);
      await face.load();
      document.fonts.add(face);

      state.customFonts.unshift({
        id: familyId,
        label: `${baseName} (Enviada)`,
        stack: `"${familyId}", sans-serif`,
      });
      state.fontFamily = familyId;
      populateFontSelect();
      syncControlsFromState();
      renderStage();
      if (fontUploadStatus) {
        fontUploadStatus.textContent = `Fonte "${baseName}" carregada!`;
        fontUploadStatus.hidden = false;
      }
    } catch {
      showStatus("Não foi possível carregar o arquivo de fonte. Use .ttf, .otf ou .woff2.", true);
    }
  }

  function showStatus(msg, isError = false, isSuccess = false) {
    if (!statusBarEl || !statusTextEl) return;
    statusBarEl.hidden = false;
    statusTextEl.textContent = msg;
    statusTextEl.className = "status-text";
    if (isError) statusTextEl.classList.add("is-error");
    if (isSuccess) statusTextEl.classList.add("is-success");
  }

  // -------------------------------------------------------------------------
  // Canvas Pointer Events
  // -------------------------------------------------------------------------

  stageCanvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const pt = getCanvasCoords(e);
    const hit = hitTestCanvas(pt.x, pt.y);

    if (!hit.layer) {
      state.selectedLayer = null;
      syncControlsFromState();
      renderStage();
      return;
    }

    selectLayer(hit.layer, true);
    const layout = getLayout();
    const preset = getPreset();
    const tm = computeTextMetrics(exportCtx, layout);
    const cm = computeCtaMetrics(exportCtx, layout);

    dragState = {
      pointerId: e.pointerId,
      layer: hit.layer,
      handle: hit.handle,
      startX: pt.x,
      startY: pt.y,
      initLayout: { ...layout },
      initTextRect: { ...tm.rect },
      initCtaRect: cm ? { ...cm.rect } : null,
      overlayAspect: state.overlayImage
        ? state.overlayImage.img.naturalWidth / Math.max(1, state.overlayImage.img.naturalHeight)
        : 1,
      logoAspect: state.logoImage
        ? state.logoImage.img.naturalWidth / Math.max(1, state.logoImage.img.naturalHeight)
        : 1,
      preset,
    };

    stageCanvas.setPointerCapture(e.pointerId);
    stageCanvas.style.cursor = hit.handle ? hit.cursor : hit.layer === "bg" ? "grabbing" : "move";
  });

  stageCanvas.addEventListener("pointermove", (e) => {
    const pt = getCanvasCoords(e);

    if (!dragState) {
      const hit = hitTestCanvas(pt.x, pt.y);
      stageCanvas.style.cursor = hit.cursor;
      const nextHover = hit.layer && hit.layer !== "bg" ? hit.layer : null;
      if (nextHover !== state.hoveredLayer) {
        state.hoveredLayer = nextHover;
        renderStage();
      }
      return;
    }

    const dx = pt.x - dragState.startX;
    const dy = pt.y - dragState.startY;
    const layout = getLayout();
    const init = dragState.initLayout;
    const preset = dragState.preset;
    activeSnapLines = [];

    // 1. Background pan
    if (dragState.layer === "bg") {
      layout.bgOffsetX = Math.round(init.bgOffsetX + dx);
      layout.bgOffsetY = Math.round(init.bgOffsetY + dy);
      renderStage();
      return;
    }

    // 2. Resize handles
    if (dragState.handle) {
      if (dragState.layer === "logo" && state.logoImage) {
        const aspect = dragState.logoAspect;
        const spec = LOGO_SPECS[preset.id] || LOGO_SPECS.billboard;
        let newW =
          dragState.handle === "se" || dragState.handle === "ne"
            ? Math.max(16, init.logoW + dx)
            : Math.max(16, init.logoW - dx);
        let newH = newW / aspect;

        // Enforce per-format maximum size limits cleanly while resizing
        if (preset.id === "billboard" && newH > spec.maxH) {
          newH = spec.maxH;
          newW = newH * aspect;
        }
        if (preset.id !== "billboard" && newW > spec.maxW) {
          newW = spec.maxW;
          newH = newW / aspect;
        }
        if (newH > spec.maxH) {
          newH = spec.maxH;
          newW = newH * aspect;
        }
        if (newW > spec.maxW) {
          newW = spec.maxW;
          newH = newW / aspect;
        }

        if (dragState.handle === "nw") {
          layout.logoX = Math.round(init.logoX + (init.logoW - newW));
          layout.logoY = Math.round(init.logoY + (init.logoH - newH));
        } else if (dragState.handle === "ne") {
          layout.logoY = Math.round(init.logoY + (init.logoH - newH));
        } else if (dragState.handle === "sw") {
          layout.logoX = Math.round(init.logoX + (init.logoW - newW));
        }

        layout.logoW = Math.round(newW);
        layout.logoH = Math.round(newH);
        const maxGeom = computeLogoDefaultGeometry(state.logoImage.img, preset.id, 100);
        layout.logoScalePct = clamp(Math.round((layout.logoW / Math.max(1, maxGeom.w)) * 100), 20, 100);
        syncControlsFromState();
        renderStage();
        return;
      }

      if (dragState.layer === "overlay") {
        const aspect = dragState.overlayAspect;
        let newW =
          dragState.handle === "se" || dragState.handle === "ne"
            ? Math.max(24, init.overlayW + dx)
            : Math.max(24, init.overlayW - dx);
        newW = Math.min(preset.width * 1.4, newW);
        const newH = newW / aspect;

        if (dragState.handle === "nw") {
          layout.overlayX = Math.round(init.overlayX + (init.overlayW - newW));
          layout.overlayY = Math.round(init.overlayY + (init.overlayH - newH));
        } else if (dragState.handle === "ne") {
          layout.overlayY = Math.round(init.overlayY + (init.overlayH - newH));
        } else if (dragState.handle === "sw") {
          layout.overlayX = Math.round(init.overlayX + (init.overlayW - newW));
        }
        layout.overlayW = Math.round(newW);
        layout.overlayH = Math.round(newH);
        syncControlsFromState();
        renderStage();
        return;
      }

      if (dragState.layer === "text") {
        if (dragState.handle === "e") {
          layout.textMaxWidth = clamp(Math.round(init.textMaxWidth + dx), 80, preset.width - 16);
        } else if (dragState.handle === "w") {
          const newW = clamp(Math.round(init.textMaxWidth - dx), 80, preset.width - 16);
          layout.textX = Math.round(init.textX + (init.textMaxWidth - newW));
          layout.textMaxWidth = newW;
        } else if (dragState.handle === "se") {
          const scale = clamp((init.textMaxWidth + dx) / Math.max(40, init.textMaxWidth), 0.5, 2.2);
          layout.textFontSize = clamp(
            Math.round(init.textFontSize * scale),
            10,
            preset.id === "mobile" ? 36 : 72
          );
          layout.textMaxWidth = clamp(Math.round(init.textMaxWidth + dx), 80, preset.width - 16);
        }
        syncControlsFromState();
        renderStage();
        return;
      }

      if (dragState.layer === "cta") {
        const initW = dragState.initCtaRect ? dragState.initCtaRect.w : 110;
        const scale = clamp((initW + dx) / Math.max(40, initW), 0.65, 2.0);
        layout.ctaFontSize = clamp(Math.round(init.ctaFontSize * scale), 9, 24);
        syncControlsFromState();
        renderStage();
        return;
      }
    }

    // 3. Move elements with magnetic snap
    if (dragState.layer === "logo") {
      const snapped = applyMagneticSnap(
        init.logoX + dx,
        init.logoY + dy,
        layout.logoW,
        layout.logoH,
        "logo"
      );
      layout.logoX = snapped.x;
      layout.logoY = snapped.y;
      activeSnapLines = snapped.guides;
    } else if (dragState.layer === "overlay") {
      const snapped = applyMagneticSnap(
        init.overlayX + dx,
        init.overlayY + dy,
        layout.overlayW,
        layout.overlayH,
        "overlay"
      );
      layout.overlayX = snapped.x;
      layout.overlayY = snapped.y;
      activeSnapLines = snapped.guides;
    } else if (dragState.layer === "text") {
      const tr = dragState.initTextRect;
      const snapped = applyMagneticSnap(init.textX + dx, init.textY + dy, tr.w, tr.h, "text");
      layout.textX = snapped.x;
      layout.textY = snapped.y;
      activeSnapLines = snapped.guides;
    } else if (dragState.layer === "cta") {
      const cr = dragState.initCtaRect || { w: 100, h: 34 };
      const snapped = applyMagneticSnap(init.ctaX + dx, init.ctaY + dy, cr.w, cr.h, "cta");
      layout.ctaX = snapped.x;
      layout.ctaY = snapped.y;
      activeSnapLines = snapped.guides;
    }

    renderStage();
  });

  function endDrag() {
    if (!dragState) return;
    dragState = null;
    activeSnapLines = [];
    stageCanvas.style.cursor = "default";
    renderStage();
  }

  stageCanvas.addEventListener("pointerup", endDrag);
  stageCanvas.addEventListener("pointercancel", endDrag);
  stageCanvas.addEventListener("pointerleave", () => {
    if (!dragState && state.hoveredLayer) {
      state.hoveredLayer = null;
      renderStage();
    }
  });

  window.addEventListener("keydown", (e) => {
    const panel = document.getElementById("panel-creator");
    if (!panel || panel.hidden) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (e.key === "Escape") {
      state.selectedLayer = null;
      syncControlsFromState();
      renderStage();
      return;
    }

    if (!state.selectedLayer) return;
    const step = e.shiftKey ? 10 : 1;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowLeft") dx = -step;
    else if (e.key === "ArrowRight") dx = step;
    else if (e.key === "ArrowUp") dy = -step;
    else if (e.key === "ArrowDown") dy = step;
    else return;

    e.preventDefault();
    const layout = getLayout();
    if (state.selectedLayer === "text") {
      layout.textX += dx;
      layout.textY += dy;
    } else if (state.selectedLayer === "cta") {
      layout.ctaX += dx;
      layout.ctaY += dy;
    } else if (state.selectedLayer === "logo" && state.logoImage) {
      layout.logoX += dx;
      layout.logoY += dy;
    } else if (state.selectedLayer === "overlay" && state.overlayKind === "image" && state.overlayMode === "free") {
      layout.overlayX += dx;
      layout.overlayY += dy;
    } else if (state.selectedLayer === "bg" && state.bgImage) {
      layout.bgOffsetX += dx;
      layout.bgOffsetY += dy;
    }
    renderStage();
  });

  // -------------------------------------------------------------------------
  // Export JPG Handler
  // -------------------------------------------------------------------------

  async function handleExportJpg() {
    if (state.exporting) return;
    state.exporting = true;
    exportBtn.disabled = true;
    const origBtnText = exportBtn.textContent;
    exportBtn.textContent = "Gerando JPG…";

    try {
      const preset = getPreset();
      try {
        await document.fonts.load(`${state.fontWeight} 24px ${getFontStack(state.fontFamily)}`);
      } catch {
        // Proceed with fallback
      }

      renderCleanBanner(state.borderEnabled);
      const result = await optimizeStaticJpg(exportCanvas, preset.safeTargetBytes, preset.maxBytes);
      const filename = `banner-${preset.id}-${preset.width}x${preset.height}.jpg`;
      triggerDownload(result.blob, filename);

      state.lastEstimate = result;
      renderChecklist();

      const msg = result.withinLimit
        ? `Pronto! ${filename} baixado com ${formatBytesKB(result.blob.size)} (limite ${preset.maxKB} KB · qualidade ${Math.round(result.quality * 100)}%).`
        : `${filename} baixado com ${formatBytesKB(result.blob.size)} (acima do teto de ${preset.maxKB} KB — tente simplificar a imagem).`;
      showStatus(msg, !result.withinLimit, result.withinLimit);
    } catch (err) {
      showStatus(err.message || "Falha ao exportar o banner JPG.", true);
    } finally {
      state.exporting = false;
      exportBtn.disabled = false;
      exportBtn.textContent = origBtnText;
    }
  }

  // -------------------------------------------------------------------------
  // Event Wiring
  // -------------------------------------------------------------------------

  for (const pill of layerPills) {
    pill.addEventListener("click", () => {
      if (pill.disabled) return;
      selectLayer(pill.dataset.layer, true);
    });
  }

  for (const btn of subtabBtns) {
    btn.addEventListener("click", () => switchSubtab(btn.dataset.subtab));
  }

  if (merchanCheckbox) {
    merchanCheckbox.addEventListener("change", () => {
      state.merchanEnabled = merchanCheckbox.checked;
      renderStage();
    });
  }

  resetLayoutBtn.addEventListener("click", () => {
    const def = createDefaultLayoutForPreset(state.presetId);
    layoutsByPreset[state.presetId] = def;
    if (state.logoImage) {
      const g = computeLogoDefaultGeometry(state.logoImage.img, state.presetId, 100);
      def.logoX = g.x;
      def.logoY = g.y;
      def.logoW = g.w;
      def.logoH = g.h;
      def.logoScalePct = 100;
    }
    if (state.overlayKind === "image" && state.overlayImage && state.overlayMode === "free") {
      fitOverlayInPresetIfNeeded(state.presetId);
    }
    syncControlsFromState();
    renderStage();
    showStatus(`Posições restauradas para o layout padrão (${getPreset().label}).`);
  });

  showGuidesCheckbox.addEventListener("change", () => {
    state.showGuides = showGuidesCheckbox.checked;
    renderStage();
  });

  // 1. Main Image events
  bgUploadBtn.addEventListener("click", () => bgFileInput.click());
  bgFileInput.addEventListener("change", () => {
    if (bgFileInput.files?.[0]) {
      loadBgFile(bgFileInput.files[0]);
      bgFileInput.value = "";
    }
  });
  bgRemoveBtn.addEventListener("click", () => {
    if (state.bgImage?.url) URL.revokeObjectURL(state.bgImage.url);
    state.bgImage = null;
    syncControlsFromState();
    renderStage();
  });
  bgZoomRange.addEventListener("input", () => {
    const val = Number(bgZoomRange.value) / 100;
    getLayout().bgZoom = clamp(val, 1, 2.5);
    bgZoomValue.textContent = `${bgZoomRange.value}%`;
    renderStage();
  });
  bgCenterBtn.addEventListener("click", () => {
    const lay = getLayout();
    lay.bgOffsetX = 0;
    lay.bgOffsetY = 0;
    lay.bgZoom = 1;
    syncControlsFromState();
    renderStage();
  });
  bgColorPicker.addEventListener("input", () => {
    state.bgColor = bgColorPicker.value;
    renderStage();
  });

  // 2. Overlay events (None / Shape / PNG Image)
  for (const pill of overlayKindPills) {
    pill.addEventListener("click", () => {
      state.overlayKind = pill.dataset.kind;
      if (state.overlayKind !== "image" && state.selectedLayer === "overlay") {
        state.selectedLayer = "text";
      }
      syncControlsFromState();
      renderStage();
    });
  }
  overlayShapeColorPicker.addEventListener("input", () => {
    state.overlayShapeColor = overlayShapeColorPicker.value;
    overlayShapeColorHex.value = state.overlayShapeColor.toUpperCase();
    renderStage();
  });
  overlayShapeColorHex.addEventListener("input", () => {
    const hex = normalizeHex(overlayShapeColorHex.value, null);
    if (hex) {
      state.overlayShapeColor = hex;
      overlayShapeColorPicker.value = hex;
      renderStage();
    }
  });
  overlayShapeOpacityRange.addEventListener("input", () => {
    state.overlayShapeOpacity = clamp(Number(overlayShapeOpacityRange.value) / 100, 0.05, 1);
    overlayShapeOpacityVal.textContent = `${overlayShapeOpacityRange.value}%`;
    renderStage();
  });

  overlayUploadBtn.addEventListener("click", () => overlayFileInput.click());
  overlayFileInput.addEventListener("change", () => {
    if (overlayFileInput.files?.[0]) {
      loadOverlayFile(overlayFileInput.files[0]);
      overlayFileInput.value = "";
    }
  });
  overlayRemoveBtn.addEventListener("click", () => {
    if (state.overlayImage?.url) URL.revokeObjectURL(state.overlayImage.url);
    state.overlayImage = null;
    if (state.selectedLayer === "overlay") state.selectedLayer = "text";
    syncControlsFromState();
    renderStage();
  });
  for (const pill of overlayModePills) {
    pill.addEventListener("click", () => {
      state.overlayMode = pill.dataset.mode;
      if (state.overlayMode === "free") {
        fitOverlayInPresetIfNeeded(state.presetId);
      } else if (state.selectedLayer === "overlay") {
        state.selectedLayer = "text";
      }
      syncControlsFromState();
      renderStage();
    });
  }
  overlayScaleRange.addEventListener("input", () => {
    if (!state.overlayImage) return;
    const preset = getPreset();
    const lay = getLayout();
    const pct = Number(overlayScaleRange.value) / 100;
    const aspect = state.overlayImage.img.naturalWidth / Math.max(1, state.overlayImage.img.naturalHeight);
    const cx = lay.overlayX + lay.overlayW / 2;
    const cy = lay.overlayY + lay.overlayH / 2;
    const newW = Math.round(preset.width * pct);
    const newH = Math.round(newW / aspect);
    lay.overlayW = newW;
    lay.overlayH = newH;
    lay.overlayX = Math.round(cx - newW / 2);
    lay.overlayY = Math.round(cy - newH / 2);
    overlayScaleVal.textContent = `${overlayScaleRange.value}%`;
    renderStage();
  });
  overlayOpacityRange.addEventListener("input", () => {
    state.overlayOpacity = clamp(Number(overlayOpacityRange.value) / 100, 0.05, 1);
    overlayOpacityVal.textContent = `${overlayOpacityRange.value}%`;
    renderStage();
  });
  overlayCenterBtn.addEventListener("click", () => {
    if (!state.overlayImage) return;
    const preset = getPreset();
    const lay = getLayout();
    lay.overlayX = Math.round((preset.width - lay.overlayW) / 2);
    lay.overlayY = Math.round((preset.height - lay.overlayH) / 2);
    renderStage();
  });

  // 3. Client Logo events
  logoUploadBtn.addEventListener("click", () => logoFileInput.click());
  logoFileInput.addEventListener("change", () => {
    if (logoFileInput.files?.[0]) {
      loadLogoFile(logoFileInput.files[0]);
      logoFileInput.value = "";
    }
  });
  logoRemoveBtn.addEventListener("click", () => {
    if (state.logoImage?.url) URL.revokeObjectURL(state.logoImage.url);
    state.logoImage = null;
    state.brandPalette = null;
    state.activeHarmonyId = null;
    if (state.selectedLayer === "logo") state.selectedLayer = "text";
    syncControlsFromState();
    renderHarmonyPanel();
    renderStage();
  });

  // 3b. Brand Color Wheel & Harmonies events
  for (const pill of harmonySurfacePills) {
    pill.addEventListener("click", () => {
      const nextMode = pill.dataset.surface;
      if (nextMode === state.harmonySurfaceMode) return;
      state.harmonySurfaceMode = nextMode;
      if (state.activeHarmonyId && state.brandPalette) {
        const secondaryHex =
          state.brandPalette.swatches.find(
            (s) => s.hex.toLowerCase() !== state.harmonyBaseHex.toLowerCase()
          )?.hex || state.brandPalette.secondaryHex;
        const nextHarmonies = generateBannerHarmonies(state.harmonyBaseHex, {
          secondaryHex,
          surfaceMode: state.harmonySurfaceMode,
        });
        const match = nextHarmonies.find((h) => h.id === state.activeHarmonyId) || nextHarmonies[0];
        applyHarmonyScheme(match, true);
      } else {
        renderHarmonyPanel();
      }
    });
  }

  if (colorWheelWrapEl) {
    colorWheelWrapEl.addEventListener("click", (e) => {
      if (!state.brandPalette) return;
      const svg = colorWheelWrapEl.querySelector("svg");
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      // Respond to clicks on the color wheel ring
      if (dist < rect.width * 0.2 || dist > rect.width * 0.52) return;
      const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
      const curHsl = hexToHsl(state.harmonyBaseHex);
      state.harmonyBaseHex = hslToHex(deg, Math.max(curHsl.s, 0.72), clamp(curHsl.l, 0.36, 0.52));
      if (state.activeHarmonyId) {
        const nextHarmonies = generateBannerHarmonies(state.harmonyBaseHex, {
          secondaryHex: state.brandPalette.secondaryHex,
          surfaceMode: state.harmonySurfaceMode,
        });
        const match = nextHarmonies.find((h) => h.id === state.activeHarmonyId) || nextHarmonies[0];
        applyHarmonyScheme(match, true);
      } else {
        renderHarmonyPanel();
      }
    });
  }
  logoScaleRange.addEventListener("input", () => {
    if (!state.logoImage) return;
    const pct = clamp(Number(logoScaleRange.value), 20, 100);
    const lay = getLayout();
    const g = computeLogoDefaultGeometry(state.logoImage.img, state.presetId, pct);
    lay.logoScalePct = pct;
    lay.logoW = g.w;
    lay.logoH = g.h;
    // Keep exact alignment rules (vertical center on Billboard/Mobile, top-left on Retângulo Médio)
    lay.logoX = g.x;
    lay.logoY = g.y;
    logoScaleVal.textContent = `${g.w}×${g.h}px`;
    logoFileLabel.textContent = `${state.logoImage.name} (${g.w}×${g.h} px)`;
    renderStage();
  });
  logoResetBtn.addEventListener("click", () => {
    if (!state.logoImage) return;
    const lay = getLayout();
    const g = computeLogoDefaultGeometry(state.logoImage.img, state.presetId, 100);
    lay.logoX = g.x;
    lay.logoY = g.y;
    lay.logoW = g.w;
    lay.logoH = g.h;
    lay.logoScalePct = 100;
    syncControlsFromState();
    renderStage();
  });

  // 4. Scrim events
  scrimSelect.addEventListener("change", () => {
    getLayout().scrimType = scrimSelect.value;
    renderStage();
  });
  scrimColorPicker.addEventListener("input", () => {
    state.scrimColor = scrimColorPicker.value;
    renderStage();
  });
  scrimOpacityRange.addEventListener("input", () => {
    state.scrimOpacity = clamp(Number(scrimOpacityRange.value) / 100, 0, 0.9);
    scrimOpacityVal.textContent = `${scrimOpacityRange.value}%`;
    renderStage();
  });

  // Text events
  textContentEl.addEventListener("input", () => {
    state.text = textContentEl.value;
    renderStage();
  });
  textFontSelect.addEventListener("change", async () => {
    state.fontFamily = textFontSelect.value;
    try {
      await document.fonts.load(`${state.fontWeight} 24px ${getFontStack(state.fontFamily)}`);
    } catch {
      // Fallback already handled
    }
    renderStage();
  });
  fontUploadBtn.addEventListener("click", () => fontFileInput.click());
  fontFileInput.addEventListener("change", () => {
    if (fontFileInput.files?.[0]) {
      loadCustomFontFile(fontFileInput.files[0]);
      fontFileInput.value = "";
    }
  });
  textWeightSelect.addEventListener("change", async () => {
    state.fontWeight = textWeightSelect.value;
    try {
      await document.fonts.load(`${state.fontWeight} 24px ${getFontStack(state.fontFamily)}`);
    } catch {
      // ignore
    }
    renderStage();
  });
  textSizeRange.addEventListener("input", () => {
    const sz = Number(textSizeRange.value);
    getLayout().textFontSize = sz;
    textSizeVal.textContent = `${sz}px`;
    renderStage();
  });
  textLineHeightRange.addEventListener("input", () => {
    const lh = Number(textLineHeightRange.value) / 100;
    state.lineHeight = clamp(lh, 0.9, 1.8);
    textLineHeightVal.textContent = state.lineHeight.toFixed(2);
    renderStage();
  });
  textWidthRange.addEventListener("input", () => {
    const w = Number(textWidthRange.value);
    getLayout().textMaxWidth = w;
    textWidthVal.textContent = `${w}px`;
    renderStage();
  });
  textColorPicker.addEventListener("input", () => {
    state.textColor = textColorPicker.value;
    textColorHex.value = state.textColor.toUpperCase();
    renderStage();
  });
  textColorHex.addEventListener("input", () => {
    const hex = normalizeHex(textColorHex.value, null);
    if (hex) {
      state.textColor = hex;
      textColorPicker.value = hex;
      renderStage();
    }
  });
  for (const pill of textAlignPills) {
    pill.addEventListener("click", () => {
      state.textAlign = pill.dataset.align;
      syncControlsFromState();
      renderStage();
    });
  }
  textShadowCheckbox.addEventListener("change", () => {
    state.textShadow = textShadowCheckbox.checked;
    renderStage();
  });

  // CTA events
  ctaVisibleCheckbox.addEventListener("change", () => {
    state.ctaVisible = ctaVisibleCheckbox.checked;
    if (!state.ctaVisible && state.selectedLayer === "cta") {
      state.selectedLayer = "text";
    }
    syncControlsFromState();
    renderStage();
  });
  ctaTextEl.addEventListener("input", () => {
    state.ctaText = ctaTextEl.value;
    renderStage();
  });
  ctaBgPicker.addEventListener("input", () => {
    state.ctaBg = ctaBgPicker.value;
    ctaBgHex.value = state.ctaBg.toUpperCase();
    renderStage();
  });
  ctaBgHex.addEventListener("input", () => {
    const hex = normalizeHex(ctaBgHex.value, null);
    if (hex) {
      state.ctaBg = hex;
      ctaBgPicker.value = hex;
      renderStage();
    }
  });
  ctaColorPicker.addEventListener("input", () => {
    state.ctaColor = ctaColorPicker.value;
    ctaColorHex.value = state.ctaColor.toUpperCase();
    renderStage();
  });
  ctaColorHex.addEventListener("input", () => {
    const hex = normalizeHex(ctaColorHex.value, null);
    if (hex) {
      state.ctaColor = hex;
      ctaColorPicker.value = hex;
      renderStage();
    }
  });
  ctaSizeRange.addEventListener("input", () => {
    const sz = Number(ctaSizeRange.value);
    getLayout().ctaFontSize = sz;
    ctaSizeVal.textContent = `${sz}px`;
    renderStage();
  });
  for (const pill of ctaPaddingPills) {
    pill.addEventListener("click", () => {
      getLayout().ctaSize = pill.dataset.size;
      syncControlsFromState();
      renderStage();
    });
  }
  ctaRadiusRange.addEventListener("input", () => {
    const r = Number(ctaRadiusRange.value);
    state.ctaRadius = r;
    ctaRadiusVal.textContent = r >= 30 ? "Pílula" : `${r}px`;
    renderStage();
  });
  ctaWeightSelect.addEventListener("change", () => {
    state.ctaWeight = ctaWeightSelect.value;
    renderStage();
  });

  // Border & Export events
  borderCheckbox.addEventListener("change", () => {
    state.borderEnabled = borderCheckbox.checked;
    syncControlsFromState();
    renderStage();
  });
  borderColorSelect.addEventListener("change", () => {
    state.borderColorMode = borderColorSelect.value;
    syncControlsFromState();
    renderStage();
  });
  borderCustomPicker.addEventListener("input", () => {
    state.borderCustomHex = borderCustomPicker.value;
    renderStage();
  });
  exportBtn.addEventListener("click", handleExportJpg);

  // Initial bootstrap
  populateFontSelect();
  renderPresetButtons();
  switchSubtab("media");
  syncControlsFromState();
  renderStage();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => renderStage());
  }

  return {
    handleDroppedFiles(fileList) {
      const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
      if (files.length === 0) return;
      if (!state.bgImage || state.selectedLayer === "bg") {
        loadBgFile(files[0]);
        if (files[1]) loadLogoFile(files[1]);
      } else if (state.selectedLayer === "logo" || !state.logoImage) {
        loadLogoFile(files[0]);
      } else {
        loadOverlayFile(files[0]);
      }
    },
    refresh() {
      renderStage();
    },
  };
}
