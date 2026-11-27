import type { CameraBackgroundConfig, ColorFilterConfig } from '../liveSetupTypes';

export interface ColorFilterPreset {
  id: string;
  label: string;
  swatch: string;
  brightness: number; // additive around 0 (-0.2 .. +0.2)
  contrast: number; // multiplier (0.8 .. 1.35)
  saturation: number; // multiplier (0.0 .. 1.6)
  warmth: number; // -0.25 (cool) .. +0.25 (warm)
  tintMagenta: number; // -0.15 (green) .. +0.15 (rose/magenta)
  vignette: number; // 0 .. 0.45
  cssPreview: string;
}

export const COLOR_FILTER_PRESETS: ReadonlyArray<ColorFilterPreset> = [
  {
    id: 'none',
    label: 'Normal',
    swatch: 'linear-gradient(135deg,#334155,#1E293B)',
    brightness: 0,
    contrast: 1,
    saturation: 1,
    warmth: 0,
    tintMagenta: 0,
    vignette: 0,
    cssPreview: 'none',
  },
  {
    id: 'glow',
    label: 'Porcelain Glow',
    swatch: 'linear-gradient(135deg,#F5D0FE,#C084FC)',
    brightness: 0.06,
    contrast: 1.04,
    saturation: 1.12,
    warmth: 0.03,
    tintMagenta: 0.04,
    vignette: 0.06,
    cssPreview: 'brightness(1.07) contrast(1.04) saturate(1.12)',
  },
  {
    id: 'rose',
    label: 'Sakura Rose',
    swatch: 'linear-gradient(135deg,#FDA4AF,#EC4899)',
    brightness: 0.04,
    contrast: 1.03,
    saturation: 1.15,
    warmth: 0.04,
    tintMagenta: 0.11,
    vignette: 0.1,
    cssPreview: 'brightness(1.05) saturate(1.16) hue-rotate(-6deg)',
  },
  {
    id: 'warm',
    label: 'Golden Hour',
    swatch: 'linear-gradient(135deg,#FDE047,#F97316)',
    brightness: 0.04,
    contrast: 1.07,
    saturation: 1.18,
    warmth: 0.16,
    tintMagenta: 0.02,
    vignette: 0.14,
    cssPreview: 'brightness(1.05) sepia(0.14) saturate(1.2)',
  },
  {
    id: 'cool',
    label: 'Ice Mint',
    swatch: 'linear-gradient(135deg,#67E8F9,#3B82F6)',
    brightness: 0.03,
    contrast: 1.06,
    saturation: 1.08,
    warmth: -0.15,
    tintMagenta: -0.02,
    vignette: 0.08,
    cssPreview: 'brightness(1.03) contrast(1.06) hue-rotate(8deg)',
  },
  {
    id: 'neon',
    label: 'Violet Aura',
    swatch: 'linear-gradient(135deg,#A855F7,#6366F1)',
    brightness: 0.01,
    contrast: 1.12,
    saturation: 1.24,
    warmth: -0.06,
    tintMagenta: 0.1,
    vignette: 0.18,
    cssPreview: 'contrast(1.1) saturate(1.24) hue-rotate(-8deg)',
  },
  {
    id: 'vintage',
    label: 'Film 1998',
    swatch: 'linear-gradient(135deg,#D97706,#78350F)',
    brightness: 0.02,
    contrast: 1.09,
    saturation: 0.86,
    warmth: 0.12,
    tintMagenta: -0.03,
    vignette: 0.24,
    cssPreview: 'contrast(1.08) sepia(0.22) saturate(0.9)',
  },
  {
    id: 'mono',
    label: 'Studio B&W',
    swatch: 'linear-gradient(135deg,#E2E8F0,#0F172A)',
    brightness: 0.02,
    contrast: 1.18,
    saturation: 0,
    warmth: 0,
    tintMagenta: 0,
    vignette: 0.2,
    cssPreview: 'grayscale(1) contrast(1.16)',
  },
];

export function resolveColorFilterPreset(
  cfg?: ColorFilterConfig | null,
  legacyFilterId?: string
): {
  preset: ColorFilterPreset;
  intensity: number; // 0..1
  active: boolean;
} {
  const id = cfg?.id || legacyFilterId || 'none';
  const preset =
    COLOR_FILTER_PRESETS.find((p) => p.id === id) ?? COLOR_FILTER_PRESETS[0];
  const rawIntensity =
    typeof cfg?.intensity === 'number' ? cfg.intensity : preset.id === 'none' ? 0 : 75;
  const intensity = Math.max(0, Math.min(1, rawIntensity / 100));
  return {
    preset,
    intensity,
    active: preset.id !== 'none' && intensity > 0.01,
  };
}

export interface VirtualBackgroundPreset {
  id: string;
  label: string;
  swatch: string;
  topColor: string;
  midColor: string;
  bottomColor: string;
  glowColorA: string;
  glowColorB: string;
  accentStyle: 'bokeh' | 'aurora' | 'studio_grid' | 'sunset_rays' | 'minimal';
}

export const CAMERA_BACKGROUND_PRESETS: ReadonlyArray<VirtualBackgroundPreset> = [
  {
    id: 'studio_nebula',
    label: 'HIRAYA Studio',
    swatch: 'linear-gradient(145deg,#7C3AED,#1E0B4B,#09031C)',
    topColor: '#2E1065',
    midColor: '#19083E',
    bottomColor: '#0A031D',
    glowColorA: 'rgba(232,121,249,0.42)',
    glowColorB: 'rgba(139,92,246,0.36)',
    accentStyle: 'bokeh',
  },
  {
    id: 'neon_booth',
    label: 'Neon Lounge',
    swatch: 'linear-gradient(145deg,#0EA5E9,#7E22CE,#09031A)',
    topColor: '#0F172A',
    midColor: '#2E1065',
    bottomColor: '#09031C',
    glowColorA: 'rgba(56,189,248,0.42)',
    glowColorB: 'rgba(236,72,153,0.36)',
    accentStyle: 'studio_grid',
  },
  {
    id: 'aurora_sky',
    label: 'Aurora Sky',
    swatch: 'linear-gradient(145deg,#2DD4BF,#4338CA,#0F172A)',
    topColor: '#042F2E',
    midColor: '#1E1B4B',
    bottomColor: '#090D1F',
    glowColorA: 'rgba(45,212,191,0.38)',
    glowColorB: 'rgba(129,140,248,0.34)',
    accentStyle: 'aurora',
  },
  {
    id: 'sunset_terrace',
    label: 'Golden Terrace',
    swatch: 'linear-gradient(145deg,#F59E0B,#BE185D,#1E052B)',
    topColor: '#451A03',
    midColor: '#500724',
    bottomColor: '#14031F',
    glowColorA: 'rgba(251,191,36,0.4)',
    glowColorB: 'rgba(244,114,182,0.36)',
    accentStyle: 'sunset_rays',
  },
  {
    id: 'minimal_slate',
    label: 'Clean Dark',
    swatch: 'linear-gradient(145deg,#334155,#0F172A,#020617)',
    topColor: '#1E293B',
    midColor: '#0F172A',
    bottomColor: '#020617',
    glowColorA: 'rgba(148,163,184,0.2)',
    glowColorB: 'rgba(99,102,241,0.16)',
    accentStyle: 'minimal',
  },
];

const cachedPresetBgCanvases = new Map<string, HTMLCanvasElement>();

/**
 * Generates an offscreen Canvas texture for built-in virtual camera backgrounds.
 * Using procedural canvases guarantees zero external network latency and zero CORS taint
 * on canvas.captureStream().
 */
export function renderVirtualBackgroundCanvas(
  presetId: string,
  width = 480,
  height = 640
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const preset =
    CAMERA_BACKGROUND_PRESETS.find((p) => p.id === presetId) ??
    CAMERA_BACKGROUND_PRESETS[0];
  const key = `${preset.id}:${width}x${height}`;
  const existing = cachedPresetBgCanvases.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const base = ctx.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, preset.topColor);
  base.addColorStop(0.55, preset.midColor);
  base.addColorStop(1, preset.bottomColor);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  const glowA = ctx.createRadialGradient(
    width * 0.25,
    height * 0.22,
    width * 0.04,
    width * 0.25,
    height * 0.22,
    width * 0.72
  );
  glowA.addColorStop(0, preset.glowColorA);
  glowA.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, width, height);

  const glowB = ctx.createRadialGradient(
    width * 0.78,
    height * 0.74,
    width * 0.04,
    width * 0.78,
    height * 0.74,
    width * 0.78
  );
  glowB.addColorStop(0, preset.glowColorB);
  glowB.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, width, height);

  if (preset.accentStyle === 'bokeh' || preset.accentStyle === 'sunset_rays') {
    const orbs = [
      [0.18, 0.28, 0.09, 0.16],
      [0.82, 0.19, 0.07, 0.18],
      [0.14, 0.72, 0.11, 0.12],
      [0.85, 0.62, 0.13, 0.14],
      [0.5, 0.14, 0.06, 0.14],
      [0.64, 0.85, 0.08, 0.12],
    ];
    for (const [ox, oy, or, alpha] of orbs) {
      const r = Math.min(width, height) * or;
      const orbGrad = ctx.createRadialGradient(
        width * ox,
        height * oy,
        0,
        width * ox,
        height * oy,
        r
      );
      orbGrad.addColorStop(0, `rgba(255,255,255,${alpha})`);
      orbGrad.addColorStop(0.55, preset.glowColorA);
      orbGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(width * ox, height * oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (preset.accentStyle === 'studio_grid') {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    const step = Math.max(28, Math.round(width / 10));
    for (let x = 0; x <= width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (preset.accentStyle === 'aurora') {
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = Math.max(18, width * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-width * 0.1, height * 0.35);
    ctx.bezierCurveTo(
      width * 0.3,
      height * 0.12,
      width * 0.7,
      height * 0.48,
      width * 1.1,
      height * 0.22
    );
    ctx.stroke();
    ctx.restore();
  }

  cachedPresetBgCanvases.set(key, canvas);
  return canvas;
}

export function isCameraBackgroundActive(cfg?: CameraBackgroundConfig | null): boolean {
  if (!cfg || cfg.mode === 'none') return false;
  if (cfg.mode === 'blur') return (cfg.blurIntensity ?? 0) > 2;
  if (cfg.mode === 'image') return Boolean(cfg.customImageUrl || cfg.presetId);
  return false;
}

export type ThreeDRigType =
  | 'crown_royal'
  | 'celestial_tiara'
  | 'funny_sunglasses'
  | 'bunny_ears'
  | 'cat_ears'
  | 'fox_ears'
  | 'bear_ears'
  | 'heart_halo'
  | 'ribbon_bow'
  | 'sakura_crown';

export interface ThreeDStickerPreset {
  stickerId: string;
  rigType: ThreeDRigType;
  anchorTarget: 'head_top' | 'eye_bridge' | 'face_crown' | 'orbit';
  depthOcclusion: boolean;
  expressionReactive: boolean;
  baseScale: number;
}

export const THREE_D_STICKER_PRESETS: ReadonlyArray<ThreeDStickerPreset> = [
  {
    stickerId: 'crown_royal',
    rigType: 'crown_royal',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1,
  },
  {
    stickerId: 'premium_cosmic',
    rigType: 'celestial_tiara',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1.05,
  },
  {
    stickerId: 'funny_sunglasses',
    rigType: 'funny_sunglasses',
    anchorTarget: 'eye_bridge',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1,
  },
  {
    stickerId: 'bunny_ears',
    rigType: 'bunny_ears',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1.04,
  },
  {
    stickerId: 'cat_whiskers',
    rigType: 'cat_ears',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1,
  },
  {
    stickerId: 'animals_fox',
    rigType: 'fox_ears',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1.02,
  },
  {
    stickerId: 'animals_bear',
    rigType: 'bear_ears',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1,
  },
  {
    stickerId: 'hearts_halo',
    rigType: 'heart_halo',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1.02,
  },
  {
    stickerId: 'cute_sparkle_bow',
    rigType: 'ribbon_bow',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 0.96,
  },
  {
    stickerId: 'flowers_sakura',
    rigType: 'sakura_crown',
    anchorTarget: 'head_top',
    depthOcclusion: true,
    expressionReactive: true,
    baseScale: 1,
  },
];

export const THREE_D_STICKER_ID_SET = new Set(
  THREE_D_STICKER_PRESETS.map((p) => p.stickerId)
);

export function getThreeDStickerPreset(
  stickerId: string | null | undefined
): ThreeDStickerPreset | null {
  if (!stickerId) return null;
  return THREE_D_STICKER_PRESETS.find((p) => p.stickerId === stickerId) ?? null;
}

export function getThreeDStickerPresetForEffect(
  effectId: string | null | undefined
): ThreeDStickerPreset | null {
  if (effectId === 'bunny_effects') return getThreeDStickerPreset('bunny_ears');
  if (effectId === 'cat_effects') return getThreeDStickerPreset('cat_whiskers');
  if (effectId === 'fantasy_effects') return getThreeDStickerPreset('premium_cosmic');
  return null;
}
