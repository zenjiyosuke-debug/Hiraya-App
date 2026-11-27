import type { LiveRoomType } from '../../types/community';

export type CameraFacingMode = 'user' | 'environment';
export type LiveAccessMode = 'public' | 'private';

export type StudioToolSheet =
  | null
  | 'background'
  | 'filter'
  | 'effects'
  | 'sticker'
  | 'music'
  | 'invite'
  | 'more'
  | 'help';

export const LIVE_CATEGORIES = [
  'Just Chatting',
  'Music & Singing',
  'Gaming',
  'Talent',
  'Squad Hangout',
] as const;

/** Guest slot presets: 3, 5, 8, 11 guests (4, 6, 9, 12 total stage boxes including Host). */
export const GUEST_SLOT_PRESETS = [3, 5, 8, 11] as const;
export type GuestSlotPreset = (typeof GUEST_SLOT_PRESETS)[number];
export const SEAT_COUNT_PRESETS = GUEST_SLOT_PRESETS;

/** Multi-Guest stage presets: exact total boxes (4, 6, 9, 12) = 1 Host + N Guest slots. */
export const MULTI_GUEST_STAGE_PRESETS = [
  { boxLabel: 4, guestSeats: 3, sublabel: '1 Host + 3' },
  { boxLabel: 6, guestSeats: 5, sublabel: '1 Host + 5' },
  { boxLabel: 9, guestSeats: 8, sublabel: '1 Host + 8' },
  { boxLabel: 12, guestSeats: 11, sublabel: '1 Host + 11' },
] as const;
export const MULTI_GUEST_STEP_SEATS = [3, 5, 8, 11] as const;

export const VIDEO_FILTERS = [
  { id: 'none', label: 'Normal', css: 'none' },
  {
    id: 'glow',
    label: 'Glow',
    css: 'brightness(1.08) contrast(1.03) saturate(1.12)',
  },
  {
    id: 'neon',
    label: 'Violet',
    css: 'contrast(1.08) saturate(1.25) hue-rotate(-8deg)',
  },
  {
    id: 'warm',
    label: 'Warm',
    css: 'brightness(1.05) sepia(0.14) saturate(1.2)',
  },
  {
    id: 'mono',
    label: 'Studio B&W',
    css: 'grayscale(1) contrast(1.15)',
  },
] as const;

export type BackgroundCategoryId =
  | 'default'
  | 'fantasy'
  | 'luxury'
  | 'nature'
  | 'romantic'
  | 'minimalist'
  | 'custom';

export interface StageBackdropOption {
  id: string;
  legacyId: 'royal' | 'magenta' | 'gold' | 'cyber';
  category: Exclude<BackgroundCategoryId, 'custom'>;
  label: string;
  gradient: string;
  previewSwatch: string;
}

export const BACKGROUND_CATEGORIES: ReadonlyArray<{
  id: BackgroundCategoryId;
  label: string;
}> = [
  { id: 'default', label: 'Default HIRAYA' },
  { id: 'fantasy', label: 'Fantasy' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'nature', label: 'Nature' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'minimalist', label: 'Minimalist' },
  { id: 'custom', label: 'Custom Image' },
];

export const STAGE_BACKDROPS: ReadonlyArray<StageBackdropOption> = [
  {
    id: 'royal',
    legacyId: 'royal',
    category: 'default',
    label: 'HIRAYA Nebula',
    gradient:
      'bg-[radial-gradient(ellipse_120%_90%_at_50%_15%,rgba(139,92,246,0.22),transparent_72%),linear-gradient(180deg,#230B52_0%,#19083E_48%,#10042A_100%)]',
    previewSwatch: 'linear-gradient(145deg,#4C1D95,#19083E,#10042A)',
  },
  {
    id: 'hiraya_crown',
    legacyId: 'royal',
    category: 'default',
    label: 'Violet Sanctum',
    gradient:
      'bg-[radial-gradient(ellipse_115%_85%_at_50%_18%,rgba(167,139,250,0.2),transparent_72%),linear-gradient(180deg,#280D5C_0%,#1C0944_50%,#12052E_100%)]',
    previewSwatch: 'linear-gradient(145deg,#6D28D9,#1C0944,#12052E)',
  },
  {
    id: 'fantasy_aurora',
    legacyId: 'cyber',
    category: 'fantasy',
    label: 'Cosmic Aurora',
    gradient:
      'bg-[radial-gradient(ellipse_115%_85%_at_50%_15%,rgba(56,189,248,0.18),transparent_70%),linear-gradient(180deg,#160B42_0%,#1A0844_52%,#0D0424_100%)]',
    previewSwatch: 'linear-gradient(145deg,#38BDF8,#581C87,#0B0320)',
  },
  {
    id: 'fantasy_astral',
    legacyId: 'magenta',
    category: 'fantasy',
    label: 'Astral Prism',
    gradient:
      'bg-[radial-gradient(ellipse_115%_85%_at_50%_18%,rgba(192,132,252,0.24),transparent_72%),linear-gradient(180deg,#2A0954_0%,#1B063B_52%,#110427_100%)]',
    previewSwatch: 'linear-gradient(145deg,#EC4899,#6D28D9,#13032B)',
  },
  {
    id: 'gold',
    legacyId: 'gold',
    category: 'luxury',
    label: 'Royal Gold',
    gradient:
      'bg-[radial-gradient(ellipse_75%_65%_at_50%_22%,rgba(244,208,111,0.36),transparent_62%),radial-gradient(ellipse_60%_50%_at_80%_82%,rgba(168,85,247,0.32),transparent_62%),linear-gradient(160deg,#230B3F_0%,#0B031B_62%,#2D1548_100%)]',
    previewSwatch: 'linear-gradient(145deg,#F4D06F,#4C1D95,#0F0424)',
  },
  {
    id: 'luxury_velvet',
    legacyId: 'gold',
    category: 'luxury',
    label: 'Velvet Noir',
    gradient:
      'bg-[radial-gradient(ellipse_70%_60%_at_30%_25%,rgba(250,204,21,0.25),transparent_60%),linear-gradient(165deg,#180828_0%,#070210_65%,#28103D_100%)]',
    previewSwatch: 'linear-gradient(145deg,#D97706,#1F0B38,#090214)',
  },
  {
    id: 'nature_moonlight',
    legacyId: 'cyber',
    category: 'nature',
    label: 'Moonlit Mist',
    gradient:
      'bg-[radial-gradient(ellipse_80%_65%_at_50%_20%,rgba(45,212,191,0.28),transparent_60%),radial-gradient(ellipse_65%_55%_at_75%_80%,rgba(139,92,246,0.32),transparent_65%),linear-gradient(160deg,#082032_0%,#0B132B_58%,#1B0B3B_100%)]',
    previewSwatch: 'linear-gradient(145deg,#2DD4BF,#1E1B4B,#090D1F)',
  },
  {
    id: 'nature_twilight',
    legacyId: 'royal',
    category: 'nature',
    label: 'Twilight Grove',
    gradient:
      'bg-[radial-gradient(ellipse_75%_65%_at_65%_25%,rgba(52,211,153,0.24),transparent_60%),linear-gradient(160deg,#0A1F2C_0%,#130A32_60%,#230B4B_100%)]',
    previewSwatch: 'linear-gradient(145deg,#34D399,#312E81,#0B081F)',
  },
  {
    id: 'magenta',
    legacyId: 'magenta',
    category: 'romantic',
    label: 'Rose Quartz',
    gradient:
      'bg-[radial-gradient(ellipse_80%_65%_at_50%_22%,rgba(244,114,182,0.42),transparent_64%),radial-gradient(ellipse_60%_55%_at_20%_82%,rgba(192,132,252,0.35),transparent_62%),linear-gradient(160deg,#330945_0%,#150428_60%,#430B52_100%)]',
    previewSwatch: 'linear-gradient(145deg,#F472B6,#9333EA,#1A0430)',
  },
  {
    id: 'romantic_blush',
    legacyId: 'magenta',
    category: 'romantic',
    label: 'Sakura Dusk',
    gradient:
      'bg-[radial-gradient(ellipse_75%_65%_at_30%_25%,rgba(251,113,133,0.36),transparent_62%),linear-gradient(160deg,#2D0B3C_0%,#140529_60%,#3B0E4E_100%)]',
    previewSwatch: 'linear-gradient(145deg,#FB7185,#7E22CE,#140529)',
  },
  {
    id: 'minimalist_obsidian',
    legacyId: 'royal',
    category: 'minimalist',
    label: 'Deep Obsidian',
    gradient:
      'bg-[radial-gradient(ellipse_70%_55%_at_50%_25%,rgba(139,92,246,0.18),transparent_68%),linear-gradient(180deg,#0D071D_0%,#060211_100%)]',
    previewSwatch: 'linear-gradient(145deg,#2E1065,#0D071D,#05010E)',
  },
  {
    id: 'minimalist_slate',
    legacyId: 'cyber',
    category: 'minimalist',
    label: 'Twilight Slate',
    gradient:
      'bg-[radial-gradient(ellipse_75%_55%_at_50%_20%,rgba(167,139,250,0.2),transparent_68%),linear-gradient(180deg,#150C2E_0%,#090517_100%)]',
    previewSwatch: 'linear-gradient(145deg,#4C1D95,#150C2E,#090517)',
  },
];

// ============================================================================
// BEAUTY FILTER SYSTEM (MediaPipe + WebGL2)
// ============================================================================

export type BeautyCategoryId =
  | 'presets'
  | 'beauty'
  | 'face_shape'
  | 'eyes'
  | 'nose_lips'
  | 'makeup';

export type BeautyPresetId =
  | 'natural'
  | 'korean_beauty'
  | 'soft_glow'
  | 'fresh'
  | 'glamour'
  | 'sweet'
  | 'elegant';

export interface BeautyFilterValues {
  // Beauty
  skinSmoothing: number; // 0..100
  skinBrightness: number; // 0..100
  skinTone: number; // 0..100 (50 = neutral, <50 cool, >50 warm/rosy)
  blemishRemoval: number; // 0..100
  softGlow: number; // 0..100

  // Face Shape (MediaPipe landmark warp)
  faceSlimming: number; // 0..100
  faceWidth: number; // 0..100 (50 = neutral)
  jawline: number; // 0..100
  chinShape: number; // 0..100 (50 = neutral)
  cheekAdjustment: number; // 0..100

  // Eyes
  eyeEnlargement: number; // 0..100
  eyeShape: number; // 0..100 (50 = neutral)
  eyeBrightness: number; // 0..100
  eyebrowEnhancement: number; // 0..100

  // Nose and Lips
  noseSlimming: number; // 0..100
  noseShape: number; // 0..100 (50 = neutral)
  lipSize: number; // 0..100 (50 = neutral)
  lipShape: number; // 0..100 (50 = neutral)

  // Makeup
  foundation: number; // 0..100
  blush: number; // 0..100
  eyeliner: number; // 0..100
  eyeshadow: number; // 0..100
  lipstick: number; // 0..100
  naturalMakeup: number; // 0..100
  glamourMakeup: number; // 0..100
}

export interface BeautyFilterConfig {
  enabled: boolean;
  activePreset: BeautyPresetId | null;
  values: BeautyFilterValues;
}

export const DEFAULT_BEAUTY_VALUES: BeautyFilterValues = {
  skinSmoothing: 36,
  skinBrightness: 22,
  skinTone: 52,
  blemishRemoval: 30,
  softGlow: 20,

  faceSlimming: 18,
  faceWidth: 50,
  jawline: 16,
  chinShape: 50,
  cheekAdjustment: 14,

  eyeEnlargement: 16,
  eyeShape: 50,
  eyeBrightness: 24,
  eyebrowEnhancement: 15,

  noseSlimming: 15,
  noseShape: 50,
  lipSize: 50,
  lipShape: 50,

  foundation: 18,
  blush: 16,
  eyeliner: 10,
  eyeshadow: 10,
  lipstick: 18,
  naturalMakeup: 22,
  glamourMakeup: 0,
};

export const NEUTRAL_BEAUTY_VALUES: BeautyFilterValues = {
  skinSmoothing: 0,
  skinBrightness: 0,
  skinTone: 50,
  blemishRemoval: 0,
  softGlow: 0,

  faceSlimming: 0,
  faceWidth: 50,
  jawline: 0,
  chinShape: 50,
  cheekAdjustment: 0,

  eyeEnlargement: 0,
  eyeShape: 50,
  eyeBrightness: 0,
  eyebrowEnhancement: 0,

  noseSlimming: 0,
  noseShape: 50,
  lipSize: 50,
  lipShape: 50,

  foundation: 0,
  blush: 0,
  eyeliner: 0,
  eyeshadow: 0,
  lipstick: 0,
  naturalMakeup: 0,
  glamourMakeup: 0,
};

export interface BeautySliderControl {
  key: keyof BeautyFilterValues;
  label: string;
  neutral: number;
}

export const BEAUTY_CATEGORIES: ReadonlyArray<{
  id: BeautyCategoryId;
  label: string;
  controls: ReadonlyArray<BeautySliderControl>;
}> = [
  {
    id: 'presets',
    label: 'Presets',
    controls: [],
  },
  {
    id: 'beauty',
    label: 'Beauty',
    controls: [
      { key: 'skinSmoothing', label: 'Skin Smoothing', neutral: 0 },
      { key: 'skinBrightness', label: 'Skin Brightness', neutral: 0 },
      { key: 'skinTone', label: 'Skin Tone', neutral: 50 },
      { key: 'blemishRemoval', label: 'Blemish Removal', neutral: 0 },
      { key: 'softGlow', label: 'Soft Glow', neutral: 0 },
    ],
  },
  {
    id: 'face_shape',
    label: 'Face Shape',
    controls: [
      { key: 'faceSlimming', label: 'Face Slimming', neutral: 0 },
      { key: 'faceWidth', label: 'Face Width', neutral: 50 },
      { key: 'jawline', label: 'Jawline', neutral: 0 },
      { key: 'chinShape', label: 'Chin Shape', neutral: 50 },
      { key: 'cheekAdjustment', label: 'Cheek Adjustment', neutral: 0 },
    ],
  },
  {
    id: 'eyes',
    label: 'Eyes',
    controls: [
      { key: 'eyeEnlargement', label: 'Eye Enlargement', neutral: 0 },
      { key: 'eyeShape', label: 'Eye Shape', neutral: 50 },
      { key: 'eyeBrightness', label: 'Eye Brightness', neutral: 0 },
      { key: 'eyebrowEnhancement', label: 'Eyebrow Enhancement', neutral: 0 },
    ],
  },
  {
    id: 'nose_lips',
    label: 'Nose & Lips',
    controls: [
      { key: 'noseSlimming', label: 'Nose Slimming', neutral: 0 },
      { key: 'noseShape', label: 'Nose Shape', neutral: 50 },
      { key: 'lipSize', label: 'Lip Size', neutral: 50 },
      { key: 'lipShape', label: 'Lip Shape', neutral: 50 },
      { key: 'lipstick', label: 'Lipstick Tint', neutral: 0 },
    ],
  },
  {
    id: 'makeup',
    label: 'Makeup',
    controls: [
      { key: 'foundation', label: 'Foundation', neutral: 0 },
      { key: 'blush', label: 'Blush', neutral: 0 },
      { key: 'eyeliner', label: 'Eyeliner', neutral: 0 },
      { key: 'eyeshadow', label: 'Eyeshadow', neutral: 0 },
      { key: 'lipstick', label: 'Lipstick', neutral: 0 },
      { key: 'naturalMakeup', label: 'Natural Makeup', neutral: 0 },
      { key: 'glamourMakeup', label: 'Glamour Makeup', neutral: 0 },
    ],
  },
];

export const BEAUTY_PRESETS: ReadonlyArray<{
  id: BeautyPresetId;
  label: string;
  accent: string;
  values: Partial<BeautyFilterValues>;
}> = [
  {
    id: 'natural',
    label: 'Natural',
    accent: 'from-emerald-400/30 to-purple-500/30',
    values: { ...DEFAULT_BEAUTY_VALUES },
  },
  {
    id: 'korean_beauty',
    label: 'Korean Beauty',
    accent: 'from-pink-400/35 to-violet-500/35',
    values: {
      skinSmoothing: 64,
      skinBrightness: 48,
      skinTone: 46,
      blemishRemoval: 58,
      softGlow: 42,
      faceSlimming: 45,
      faceWidth: 44,
      jawline: 38,
      chinShape: 54,
      cheekAdjustment: 32,
      eyeEnlargement: 40,
      eyeShape: 56,
      eyeBrightness: 46,
      eyebrowEnhancement: 30,
      noseSlimming: 34,
      noseShape: 52,
      lipSize: 54,
      lipShape: 56,
      foundation: 40,
      blush: 42,
      eyeliner: 24,
      eyeshadow: 28,
      lipstick: 44,
      naturalMakeup: 55,
      glamourMakeup: 12,
    },
  },
  {
    id: 'soft_glow',
    label: 'Soft Glow',
    accent: 'from-amber-300/35 to-fuchsia-500/35',
    values: {
      skinSmoothing: 54,
      skinBrightness: 40,
      skinTone: 56,
      blemishRemoval: 45,
      softGlow: 72,
      faceSlimming: 24,
      jawline: 22,
      eyeEnlargement: 24,
      eyeBrightness: 38,
      foundation: 28,
      blush: 32,
      lipstick: 26,
      naturalMakeup: 38,
    },
  },
  {
    id: 'fresh',
    label: 'Fresh',
    accent: 'from-cyan-400/35 to-indigo-500/35',
    values: {
      skinSmoothing: 42,
      skinBrightness: 38,
      skinTone: 48,
      blemishRemoval: 40,
      softGlow: 28,
      faceSlimming: 18,
      eyeEnlargement: 22,
      eyeBrightness: 52,
      eyebrowEnhancement: 24,
      blush: 22,
      lipstick: 22,
      naturalMakeup: 42,
    },
  },
  {
    id: 'glamour',
    label: 'Glamour',
    accent: 'from-fuchsia-500/40 to-amber-400/40',
    values: {
      skinSmoothing: 68,
      skinBrightness: 44,
      skinTone: 58,
      blemishRemoval: 64,
      softGlow: 46,
      faceSlimming: 48,
      faceWidth: 42,
      jawline: 50,
      cheekAdjustment: 38,
      eyeEnlargement: 42,
      eyeShape: 60,
      eyeBrightness: 56,
      eyebrowEnhancement: 46,
      noseSlimming: 38,
      lipSize: 60,
      lipShape: 62,
      foundation: 46,
      blush: 46,
      eyeliner: 62,
      eyeshadow: 58,
      lipstick: 66,
      naturalMakeup: 24,
      glamourMakeup: 76,
    },
  },
  {
    id: 'sweet',
    label: 'Sweet',
    accent: 'from-rose-400/40 to-purple-500/35',
    values: {
      skinSmoothing: 52,
      skinBrightness: 36,
      skinTone: 60,
      blemishRemoval: 44,
      softGlow: 48,
      faceSlimming: 28,
      cheekAdjustment: 30,
      eyeEnlargement: 46,
      eyeBrightness: 44,
      lipSize: 56,
      blush: 58,
      eyeshadow: 30,
      lipstick: 48,
      naturalMakeup: 46,
      glamourMakeup: 18,
    },
  },
  {
    id: 'elegant',
    label: 'Elegant',
    accent: 'from-yellow-300/35 to-purple-600/40',
    values: {
      skinSmoothing: 50,
      skinBrightness: 30,
      skinTone: 54,
      blemishRemoval: 52,
      softGlow: 32,
      faceSlimming: 34,
      jawline: 44,
      eyeEnlargement: 26,
      eyeShape: 58,
      eyeBrightness: 42,
      eyebrowEnhancement: 42,
      noseSlimming: 30,
      foundation: 36,
      blush: 28,
      eyeliner: 44,
      eyeshadow: 40,
      lipstick: 52,
      naturalMakeup: 34,
      glamourMakeup: 46,
    },
  },
];

export function createBeautyConfig(
  preset: BeautyPresetId = 'natural'
): BeautyFilterConfig {
  const found =
    BEAUTY_PRESETS.find((p) => p.id === preset) ?? BEAUTY_PRESETS[0];
  return {
    enabled: true,
    activePreset: found.id,
    values: {
      ...NEUTRAL_BEAUTY_VALUES,
      ...found.values,
    },
  };
}

// ============================================================================
// REAL-TIME EFFECTS SYSTEM
// ============================================================================

export type EffectCategoryId =
  | 'none'
  | 'soft_lighting'
  | 'golden_glow'
  | 'pink_glow'
  | 'sparkles'
  | 'floating_hearts'
  | 'stars'
  | 'snow'
  | 'magical_particles'
  | 'bunny_effects'
  | 'cat_effects'
  | 'fantasy_effects';

export interface EffectOption {
  id: EffectCategoryId;
  legacyId: 'none' | 'crown' | 'hearts' | 'sparkle';
  label: string;
  faceTracked: boolean;
  accentColor: string;
}

export const STAGE_EFFECTS_CATALOG: ReadonlyArray<EffectOption> = [
  {
    id: 'none',
    legacyId: 'none',
    label: 'Clean',
    faceTracked: false,
    accentColor: '#94A3B8',
  },
  {
    id: 'soft_lighting',
    legacyId: 'sparkle',
    label: 'Soft Lighting',
    faceTracked: false,
    accentColor: '#E9D5FF',
  },
  {
    id: 'golden_glow',
    legacyId: 'sparkle',
    label: 'Golden Glow',
    faceTracked: false,
    accentColor: '#F4D06F',
  },
  {
    id: 'pink_glow',
    legacyId: 'hearts',
    label: 'Pink Glow',
    faceTracked: false,
    accentColor: '#F472B6',
  },
  {
    id: 'sparkles',
    legacyId: 'sparkle',
    label: 'Sparkles',
    faceTracked: false,
    accentColor: '#FDE047',
  },
  {
    id: 'floating_hearts',
    legacyId: 'hearts',
    label: 'Floating Hearts',
    faceTracked: false,
    accentColor: '#EC4899',
  },
  {
    id: 'stars',
    legacyId: 'sparkle',
    label: 'Stars',
    faceTracked: false,
    accentColor: '#C4B5FD',
  },
  {
    id: 'snow',
    legacyId: 'sparkle',
    label: 'Snow',
    faceTracked: false,
    accentColor: '#E0F2FE',
  },
  {
    id: 'magical_particles',
    legacyId: 'crown',
    label: 'Magical Particles',
    faceTracked: false,
    accentColor: '#C084FC',
  },
  {
    id: 'bunny_effects',
    legacyId: 'crown',
    label: 'Bunny Effects',
    faceTracked: true,
    accentColor: '#F9A8D4',
  },
  {
    id: 'cat_effects',
    legacyId: 'crown',
    label: 'Cat Effects',
    faceTracked: true,
    accentColor: '#A78BFA',
  },
  {
    id: 'fantasy_effects',
    legacyId: 'crown',
    label: 'Fantasy Effects',
    faceTracked: true,
    accentColor: '#E879F9',
  },
];

// Legacy export preserved for Actual Live compatibility
export const STAGE_EFFECTS = [
  { id: 'crown', label: 'Crown Neon' },
  { id: 'hearts', label: 'Love Aura' },
  { id: 'sparkle', label: 'Gold Sparkle' },
  { id: 'none', label: 'Clean' },
] as const;

export interface LiveEffectConfig {
  enabled: boolean;
  id: EffectCategoryId;
  intensity: number; // 0..100
}

// ============================================================================
// STICKER SYSTEM (COMPLETELY SEPARATE FROM HIRAYA VIRTUAL GIFTS)
// ============================================================================

export type StickerCategoryId =
  | 'cute'
  | 'love'
  | 'hearts'
  | 'animals'
  | 'bunny'
  | 'cat'
  | 'crown'
  | 'flowers'
  | 'funny'
  | 'celebration'
  | 'premium';

export interface LiveStickerItem {
  id: string;
  category: StickerCategoryId;
  label: string;
  badge: string;
  emoji: string;
  animated: boolean;
  faceTracked: boolean;
  placement: 'forehead' | 'cheeks' | 'frame_top' | 'floating';
  accent: string;
}

export const STICKER_CATEGORIES: ReadonlyArray<{
  id: StickerCategoryId;
  label: string;
}> = [
  { id: 'cute', label: 'Cute' },
  { id: 'love', label: 'Love' },
  { id: 'hearts', label: 'Hearts' },
  { id: 'animals', label: 'Animals' },
  { id: 'bunny', label: 'Bunny' },
  { id: 'cat', label: 'Cat' },
  { id: 'crown', label: 'Crown' },
  { id: 'flowers', label: 'Flowers' },
  { id: 'funny', label: 'Funny' },
  { id: 'celebration', label: 'Celebration' },
  { id: 'premium', label: 'Premium' },
];

export const LIVE_STICKERS_CATALOG: ReadonlyArray<LiveStickerItem> = [
  {
    id: 'cute_sparkle_bow',
    category: 'cute',
    label: 'Ribbon Bow',
    badge: '🎀 CUTE',
    emoji: '🎀',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#F472B6',
  },
  {
    id: 'cute_star_wink',
    category: 'cute',
    label: 'Star Wink',
    badge: '🌟 WINK',
    emoji: '🌟',
    animated: true,
    faceTracked: true,
    placement: 'cheeks',
    accent: '#FACC15',
  },
  {
    id: 'love_cupid',
    category: 'love',
    label: 'Love Aura',
    badge: '💘 LOVE',
    emoji: '💘',
    animated: true,
    faceTracked: true,
    placement: 'floating',
    accent: '#FB7185',
  },
  {
    id: 'love_hiraya',
    category: 'love',
    label: 'HIRAYA Kiss',
    badge: '💋 HIRAYA',
    emoji: '💋',
    animated: true,
    faceTracked: true,
    placement: 'cheeks',
    accent: '#EC4899',
  },
  {
    id: 'hearts_purple',
    category: 'hearts',
    label: 'Violet Hearts',
    badge: '💜 HIRAYA',
    emoji: '💜',
    animated: true,
    faceTracked: true,
    placement: 'floating',
    accent: '#C084FC',
  },
  {
    id: 'hearts_halo',
    category: 'hearts',
    label: 'Heart Halo',
    badge: '💕 HALO',
    emoji: '💕',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#F472B6',
  },
  {
    id: 'animals_fox',
    category: 'animals',
    label: 'Foxy Ears',
    badge: '🦊 FOXY',
    emoji: '🦊',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#FB923C',
  },
  {
    id: 'animals_bear',
    category: 'animals',
    label: 'Teddy Ears',
    badge: '🧸 BEAR',
    emoji: '🧸',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#FBBF24',
  },
  {
    id: 'bunny_ears',
    category: 'bunny',
    label: 'Crystal Bunny',
    badge: '🐰 BUNNY',
    emoji: '🐰',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#F9A8D4',
  },
  {
    id: 'cat_whiskers',
    category: 'cat',
    label: 'Neon Kitty',
    badge: '🐱 KITTY',
    emoji: '🐱',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#A78BFA',
  },
  {
    id: 'crown_royal',
    category: 'crown',
    label: 'Royal Crown',
    badge: '👑 LIVE',
    emoji: '👑',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#F4D06F',
  },
  {
    id: 'flowers_sakura',
    category: 'flowers',
    label: 'Sakura Crown',
    badge: '🌸 BLOOM',
    emoji: '🌸',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#F9A8D4',
  },
  {
    id: 'funny_sunglasses',
    category: 'funny',
    label: 'Vibe Shades',
    badge: '😎 VIBE',
    emoji: '😎',
    animated: true,
    faceTracked: true,
    placement: 'cheeks',
    accent: '#38BDF8',
  },
  {
    id: 'celebration_party',
    category: 'celebration',
    label: 'Party Time',
    badge: '🎉 PARTY',
    emoji: '🎉',
    animated: true,
    faceTracked: false,
    placement: 'frame_top',
    accent: '#FDE047',
  },
  {
    id: 'premium_cosmic',
    category: 'premium',
    label: 'HIRAYA Celestial',
    badge: '✨ ROYAL',
    emoji: '✨',
    animated: true,
    faceTracked: true,
    placement: 'forehead',
    accent: '#F4D06F',
  },
];

// Legacy export preserved for Actual Live compatibility
export const STAGE_STICKERS = [
  { id: 'none', label: 'None', badge: '' },
  { id: 'crown', label: 'Royal Crown', badge: '👑 LIVE' },
  { id: 'love', label: 'Purple Heart', badge: '💜 HIRAYA' },
  { id: 'fire', label: 'On Fire', badge: '🔥 HOT' },
  { id: 'star', label: 'Rising Star', badge: '✨ STAR' },
] as const;

export interface LiveStickerConfig {
  enabled: boolean;
  id: string | null;
  intensity?: number; // 0..100 (scales 3D accessory scale/presence)
}

export type CameraBackgroundMode = 'none' | 'blur' | 'image';

export interface CameraBackgroundConfig {
  mode: CameraBackgroundMode;
  blurIntensity: number; // 0..100
  presetId: string | null;
  customImageUrl?: string;
}

export interface ColorFilterConfig {
  id: string;
  intensity: number; // 0..100
}

// ============================================================================
// APPLIED STUDIO SETTINGS (BACKWARDS-COMPATIBLE WITH ACTUAL LIVE)
// ============================================================================

export interface StudioAppliedSettings {
  // Legacy fields consumed by Actual Live in LiveRoomsSection.tsx
  filterId: (typeof VIDEO_FILTERS)[number]['id'] | string;
  filterCss: string;
  backdropId: (typeof STAGE_BACKDROPS)[number]['legacyId'];
  backdropGradient: string;
  effectId: (typeof STAGE_EFFECTS)[number]['id'];
  stickerBadge: string;

  // Extended Multi-Guest Live Setup configuration
  backgroundId?: string;
  accessMode?: LiveAccessMode;
  beautyFilter?: BeautyFilterConfig;
  effectConfig?: LiveEffectConfig;
  stickerConfig?: LiveStickerConfig;
  cameraBackground?: CameraBackgroundConfig;
  colorFilter?: ColorFilterConfig;
}

export function buildLegacyFilterCss(beauty?: BeautyFilterConfig): string {
  if (!beauty || !beauty.enabled) return 'none';
  const v = beauty.values;
  const bright = 1 + (v.skinBrightness / 100) * 0.14;
  const sat = 1 + ((v.blush + v.lipstick) / 200) * 0.18;
  const contrast = 1 + (v.glamourMakeup / 100) * 0.08 - (v.softGlow / 100) * 0.04;
  if (
    Math.abs(bright - 1) < 0.01 &&
    Math.abs(sat - 1) < 0.01 &&
    Math.abs(contrast - 1) < 0.01
  ) {
    return 'none';
  }
  return `brightness(${bright.toFixed(2)}) contrast(${contrast.toFixed(2)}) saturate(${sat.toFixed(2)})`;
}

export function createDefaultStudioSettings(): StudioAppliedSettings {
  const defaultBackdrop = STAGE_BACKDROPS[0];
  return {
    filterId: 'none',
    filterCss: 'none',
    backdropId: defaultBackdrop.legacyId,
    backdropGradient: defaultBackdrop.gradient,
    effectId: 'none',
    stickerBadge: '',
    backgroundId: defaultBackdrop.id,
    accessMode: 'public',
    beautyFilter: {
      enabled: false,
      activePreset: null,
      values: { ...NEUTRAL_BEAUTY_VALUES },
    },
    effectConfig: {
      enabled: false,
      id: 'none',
      intensity: 60,
    },
    stickerConfig: {
      enabled: false,
      id: null,
      intensity: 85,
    },
    cameraBackground: {
      mode: 'none',
      blurIntensity: 68,
      presetId: null,
      customImageUrl: '',
    },
    colorFilter: {
      id: 'none',
      intensity: 75,
    },
  };
}

export interface PersistedLiveSetupConfig {
  roomType: LiveRoomType;
  roomTitle: string;
  roomCategory: string;
  roomEventTitle: string;
  roomCoverUrl: string;
  maxSeats: number;
  accessMode: LiveAccessMode;
  restricted: boolean;
  studioSettings: StudioAppliedSettings;
}

const STORAGE_KEY_PREFIX = 'hiraya_live_setup_v3_';
const LEGACY_STORAGE_KEY_PREFIX = 'hiraya_live_setup_v2_';

export function loadPersistedLiveSetup(
  uid: string | undefined
): Partial<PersistedLiveSetupConfig> | null {
  if (!uid || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedLiveSetupConfig>;
      return parsed && typeof parsed === 'object' ? parsed : null;
    }
    const legacyRaw = window.localStorage.getItem(
      `${LEGACY_STORAGE_KEY_PREFIX}${uid}`
    );
    if (!legacyRaw) return null;
    const legacyParsed = JSON.parse(
      legacyRaw
    ) as Partial<PersistedLiveSetupConfig>;
    if (!legacyParsed || typeof legacyParsed !== 'object') return null;
    return {
      roomType: legacyParsed.roomType,
      roomTitle: legacyParsed.roomTitle,
      roomCategory: legacyParsed.roomCategory,
      roomEventTitle: legacyParsed.roomEventTitle,
      roomCoverUrl: legacyParsed.roomCoverUrl,
      maxSeats: legacyParsed.maxSeats,
      accessMode: legacyParsed.accessMode,
      restricted: legacyParsed.restricted,
    };
  } catch {
    return null;
  }
}

export function savePersistedLiveSetup(
  uid: string | undefined,
  config: PersistedLiveSetupConfig
): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${uid}`,
      JSON.stringify(config)
    );
  } catch {
    // ignore quota errors cleanly
  }
}
