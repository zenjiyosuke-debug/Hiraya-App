import type {
  LiveRoom,
  LiveRoomSetupConfig,
  LiveRoomType,
} from '../../types/community';
import { STAGE_BACKDROP_IMAGES, STAGE_BACKDROP_THUMBS } from './liveThemeMedia';

export type CameraFacingMode = 'user' | 'environment';
export type LiveAccessMode = 'public' | 'private';

export type StudioToolSheet =
  | null
  | 'seats'
  | 'theme'
  | 'beauty'
  | 'magic'
  | 'settings'
  | 'mixer'
  | 'creator_center'
  | 'announcement'
  | 'events'
  | 'blocked_words'
  | 'games'
  | 'tutorial'
  | 'connector'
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
  'Dating',
  'Gaming',
  'Interests',
  'Emotional',
  'Music & Singing',
  'Talent',
  'Squad Hangout',
] as const;

export interface SetupCategoryChip {
  id: 'chat' | 'dating' | 'games' | 'interests' | 'emotional';
  label: string;
  categoryValue: string;
  defaultTitle: string;
}

export const SETUP_CATEGORY_CHIPS: ReadonlyArray<SetupCategoryChip> = [
  {
    id: 'chat',
    label: 'Chat',
    categoryValue: 'Just Chatting',
    defaultTitle: 'Zodiac Room — Real or Nah?',
  },
  {
    id: 'dating',
    label: 'Dating',
    categoryValue: 'Dating',
    defaultTitle: 'Gen Z Love Coach',
  },
  {
    id: 'games',
    label: 'Games',
    categoryValue: 'Gaming',
    defaultTitle: 'Camping Hack Challenge',
  },
  {
    id: 'interests',
    label: 'Interests',
    categoryValue: 'Interests',
    defaultTitle: 'Late Night Jam & Vibes',
  },
  {
    id: 'emotional',
    label: 'Emotional',
    categoryValue: 'Emotional',
    defaultTitle: 'Emotional Trap Decoder',
  },
];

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

/** Audio LIVE stage presets: 9 or 12 total seats (1 Host + 8 or 11 guests). */
export const AUDIO_LIVE_SEAT_PRESETS = [
  { boxLabel: 9, guestSeats: 8, sublabel: '9 Seats' },
  { boxLabel: 12, guestSeats: 11, sublabel: '12 Seats' },
] as const;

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
  group: 'common' | 'style';
  label: string;
  gradient: string;
  previewSwatch: string;
  imageUrl: string;
  thumbUrl: string;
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
    group: 'common',
    label: 'Default',
    gradient:
      'bg-[radial-gradient(ellipse_120%_90%_at_50%_15%,rgba(125,211,252,0.22),transparent_72%),linear-gradient(180deg,#31418F_0%,#2A3478_48%,#1B144A_100%)]',
    previewSwatch: 'linear-gradient(145deg,#38BDF8,#4F46E5,#1E1854)',
    imageUrl: STAGE_BACKDROP_IMAGES.royal,
    thumbUrl: STAGE_BACKDROP_THUMBS.royal,
  },
  {
    id: 'world_cup',
    legacyId: 'cyber',
    category: 'nature',
    group: 'common',
    label: 'World Cup',
    gradient:
      'bg-[radial-gradient(ellipse_115%_85%_at_50%_15%,rgba(56,189,248,0.25),transparent_70%),linear-gradient(180deg,#081A3D_0%,#0B3B46_58%,#06261E_100%)]',
    previewSwatch: 'linear-gradient(145deg,#38BDF8,#0D6E48,#062B22)',
    imageUrl: STAGE_BACKDROP_IMAGES.world_cup,
    thumbUrl: STAGE_BACKDROP_THUMBS.world_cup,
  },
  {
    id: 'olympic_games',
    legacyId: 'cyber',
    category: 'fantasy',
    group: 'common',
    label: 'Olympic Games',
    gradient:
      'bg-[radial-gradient(ellipse_115%_85%_at_50%_20%,rgba(59,130,246,0.34),transparent_70%),linear-gradient(180deg,#0C1F56_0%,#1D4ED8_55%,#0B1940_100%)]',
    previewSwatch: 'linear-gradient(145deg,#38BDF8,#1D4ED8,#0F172A)',
    imageUrl: STAGE_BACKDROP_IMAGES.olympic_games,
    thumbUrl: STAGE_BACKDROP_THUMBS.olympic_games,
  },
  {
    id: 'mysterious',
    legacyId: 'royal',
    category: 'luxury',
    group: 'common',
    label: 'Mysterious',
    gradient:
      'bg-[radial-gradient(ellipse_100%_75%_at_50%_22%,rgba(168,85,247,0.35),transparent_65%),linear-gradient(180deg,#24084C_0%,#14042E_58%,#080116_100%)]',
    previewSwatch: 'linear-gradient(145deg,#9333EA,#24084C,#080116)',
    imageUrl: STAGE_BACKDROP_IMAGES.mysterious,
    thumbUrl: STAGE_BACKDROP_THUMBS.mysterious,
  },
  {
    id: 'harmony',
    legacyId: 'gold',
    category: 'nature',
    group: 'common',
    label: 'Harmony',
    gradient:
      'bg-[radial-gradient(ellipse_90%_70%_at_50%_30%,rgba(251,191,36,0.32),transparent_65%),linear-gradient(180deg,#3D2414_0%,#24150C_55%,#140B06_100%)]',
    previewSwatch: 'linear-gradient(145deg,#FBBF24,#78350F,#1C0E07)',
    imageUrl: STAGE_BACKDROP_IMAGES.harmony,
    thumbUrl: STAGE_BACKDROP_THUMBS.harmony,
  },
  {
    id: 'twilight',
    legacyId: 'cyber',
    category: 'minimalist',
    group: 'common',
    label: 'Twilight',
    gradient:
      'bg-[radial-gradient(ellipse_100%_75%_at_50%_22%,rgba(96,165,250,0.28),transparent_65%),linear-gradient(180deg,#0C1A3D_0%,#0B1230_55%,#07091D_100%)]',
    previewSwatch: 'linear-gradient(145deg,#60A5FA,#1E3A8A,#07091D)',
    imageUrl: STAGE_BACKDROP_IMAGES.twilight,
    thumbUrl: STAGE_BACKDROP_THUMBS.twilight,
  },
  {
    id: 'pub',
    legacyId: 'gold',
    category: 'luxury',
    group: 'common',
    label: 'Pub',
    gradient:
      'bg-[radial-gradient(ellipse_95%_70%_at_50%_55%,rgba(245,158,11,0.34),transparent_62%),linear-gradient(180deg,#1F0E06_0%,#3B1B09_55%,#170904_100%)]',
    previewSwatch: 'linear-gradient(145deg,#F59E0B,#7C2D12,#140905)',
    imageUrl: STAGE_BACKDROP_IMAGES.pub,
    thumbUrl: STAGE_BACKDROP_THUMBS.pub,
  },
  {
    id: 'sing',
    legacyId: 'magenta',
    category: 'fantasy',
    group: 'common',
    label: 'Sing',
    gradient:
      'bg-[radial-gradient(ellipse_100%_75%_at_50%_20%,rgba(192,132,252,0.35),transparent_66%),linear-gradient(180deg,#2D0B59_0%,#190538_55%,#0D0320_100%)]',
    previewSwatch: 'linear-gradient(145deg,#C084FC,#6B21A8,#0D0320)',
    imageUrl: STAGE_BACKDROP_IMAGES.sing,
    thumbUrl: STAGE_BACKDROP_THUMBS.sing,
  },
  {
    id: 'date',
    legacyId: 'magenta',
    category: 'romantic',
    group: 'common',
    label: 'Date',
    gradient:
      'bg-[radial-gradient(ellipse_95%_75%_at_50%_30%,rgba(244,114,182,0.42),transparent_65%),linear-gradient(180deg,#4A0C59_0%,#29063D_55%,#130322_100%)]',
    previewSwatch: 'linear-gradient(145deg,#F472B6,#9333EA,#1E032E)',
    imageUrl: STAGE_BACKDROP_IMAGES.date,
    thumbUrl: STAGE_BACKDROP_THUMBS.date,
  },
  {
    id: 'superman',
    legacyId: 'gold',
    category: 'fantasy',
    group: 'style',
    label: 'Superman',
    gradient:
      'bg-[radial-gradient(ellipse_90%_70%_at_65%_52%,rgba(251,146,60,0.38),transparent_62%),linear-gradient(180deg,#1E1B4B_0%,#7C2D12_58%,#27120B_100%)]',
    previewSwatch: 'linear-gradient(145deg,#F97316,#7C2D12,#1E1B4B)',
    imageUrl: STAGE_BACKDROP_IMAGES.superman,
    thumbUrl: STAGE_BACKDROP_THUMBS.superman,
  },
  {
    id: 'pianist',
    legacyId: 'magenta',
    category: 'romantic',
    group: 'style',
    label: 'Pianist',
    gradient:
      'bg-[radial-gradient(ellipse_90%_70%_at_50%_50%,rgba(251,191,36,0.34),transparent_64%),linear-gradient(180deg,#1A0B2E_0%,#6B21A8_55%,#1E0B24_100%)]',
    previewSwatch: 'linear-gradient(145deg,#FBBF24,#6B21A8,#1A0B2E)',
    imageUrl: STAGE_BACKDROP_IMAGES.pianist,
    thumbUrl: STAGE_BACKDROP_THUMBS.pianist,
  },
];

const LEGACY_BACKDROP_ALIAS: Record<string, string> = {
  hiraya_crown: 'mysterious',
  fantasy_aurora: 'twilight',
  fantasy_astral: 'sing',
  gold: 'pub',
  luxury_velvet: 'mysterious',
  nature_moonlight: 'twilight',
  nature_twilight: 'harmony',
  magenta: 'date',
  romantic_blush: 'date',
  minimalist_obsidian: 'mysterious',
  minimalist_slate: 'royal',
};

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
// THEME, LAYOUT, MIC DECOR, VOICE WAVE, MAKEUP & GAME CATALOGS
// ============================================================================

export type MultiGuestLayoutVariant = 'asymmetric' | 'equal';
export type AudioLayoutVariant =
  | 'audio_9_standard'
  | 'audio_9_pyramid'
  | 'audio_9_circle'
  | 'audio_12_classic';
export type MicDecorId = 'plus' | 'sofa' | 'heart' | 'crown';
export type VoiceWaveId =
  | 'none'
  | 'aqua_ring'
  | 'sky_equalizer'
  | 'violet_pulse'
  | 'amber_flame'
  | 'gold_halo'
  | 'sunset_crimson'
  | 'pink_neon'
  | 'cosmic_star'
  | 'ruby_velvet'
  | 'gold_crown_halo';

export interface RoomThemeOption {
  id: string;
  label: string;
  backdropId: string;
  micDecorId: MicDecorId;
  voiceWaveId: VoiceWaveId;
  previewBg: string;
  imageUrl: string;
  thumbUrl: string;
  accentColor: string;
  badge?: string;
}

export const ROOM_THEME_PRESETS: ReadonlyArray<RoomThemeOption> = [
  {
    id: 'default',
    label: 'Default',
    backdropId: 'royal',
    micDecorId: 'plus',
    voiceWaveId: 'aqua_ring',
    previewBg:
      'radial-gradient(circle at 50% 25%, rgba(56,189,248,0.28), transparent 60%), linear-gradient(170deg, #31418F 0%, #2A3478 55%, #1B144A 100%)',
    imageUrl: STAGE_BACKDROP_IMAGES.royal,
    thumbUrl: STAGE_BACKDROP_THUMBS.royal,
    accentColor: '#22D3EE',
  },
  {
    id: 'olympic',
    label: 'Olympic Games',
    backdropId: 'olympic_games',
    micDecorId: 'heart',
    voiceWaveId: 'sky_equalizer',
    previewBg:
      'radial-gradient(circle at 50% 25%, rgba(59,130,246,0.34), transparent 62%), linear-gradient(165deg, #0C1F56 0%, #1D4ED8 55%, #0B1940 100%)',
    imageUrl: STAGE_BACKDROP_IMAGES.olympic_games,
    thumbUrl: STAGE_BACKDROP_THUMBS.olympic_games,
    accentColor: '#38BDF8',
  },
  {
    id: 'mysterious',
    label: 'Mysterious',
    backdropId: 'mysterious',
    micDecorId: 'sofa',
    voiceWaveId: 'violet_pulse',
    previewBg:
      'radial-gradient(circle at 50% 22%, rgba(168,85,247,0.38), transparent 60%), linear-gradient(170deg, #24084C 0%, #14042E 62%, #080116 100%)',
    imageUrl: STAGE_BACKDROP_IMAGES.mysterious,
    thumbUrl: STAGE_BACKDROP_THUMBS.mysterious,
    accentColor: '#C084FC',
  },
  {
    id: 'harmony',
    label: 'Harmony',
    backdropId: 'harmony',
    micDecorId: 'heart',
    voiceWaveId: 'amber_flame',
    previewBg:
      'radial-gradient(circle at 48% 25%, rgba(251,191,36,0.35), transparent 62%), linear-gradient(170deg, #3D2414 0%, #24150C 58%, #140B06 100%)',
    imageUrl: STAGE_BACKDROP_IMAGES.harmony,
    thumbUrl: STAGE_BACKDROP_THUMBS.harmony,
    accentColor: '#FBBF24',
  },
  {
    id: 'twilight',
    label: 'Twilight',
    backdropId: 'twilight',
    micDecorId: 'heart',
    voiceWaveId: 'sunset_crimson',
    previewBg:
      'radial-gradient(circle at 50% 24%, rgba(96,165,250,0.35), transparent 60%), linear-gradient(170deg, #0C1A3D 0%, #0B1230 55%, #07091D 100%)',
    imageUrl: STAGE_BACKDROP_IMAGES.twilight,
    thumbUrl: STAGE_BACKDROP_THUMBS.twilight,
    accentColor: '#60A5FA',
  },
  {
    id: 'pub',
    label: 'Pub',
    backdropId: 'pub',
    micDecorId: 'heart',
    voiceWaveId: 'gold_halo',
    previewBg:
      'radial-gradient(circle at 50% 45%, rgba(245,158,11,0.38), transparent 62%), linear-gradient(170deg, #1F0E06 0%, #3B1B09 55%, #170904 100%)',
    imageUrl: STAGE_BACKDROP_IMAGES.pub,
    thumbUrl: STAGE_BACKDROP_THUMBS.pub,
    accentColor: '#F59E0B',
  },
  {
    id: 'sing',
    label: 'Sing',
    backdropId: 'sing',
    micDecorId: 'heart',
    voiceWaveId: 'cosmic_star',
    previewBg:
      'radial-gradient(circle at 50% 24%, rgba(192,132,252,0.36), transparent 60%), linear-gradient(170deg, #2D0B59 0%, #190538 55%, #0D0320 100%)',
    imageUrl: STAGE_BACKDROP_IMAGES.sing,
    thumbUrl: STAGE_BACKDROP_THUMBS.sing,
    accentColor: '#D8B4FE',
  },
  {
    id: 'date',
    label: 'Date',
    backdropId: 'date',
    micDecorId: 'heart',
    voiceWaveId: 'pink_neon',
    previewBg:
      'radial-gradient(circle at 50% 26%, rgba(244,114,182,0.42), transparent 60%), linear-gradient(170deg, #4A0C59 0%, #29063D 55%, #130322 100%)',
    imageUrl: STAGE_BACKDROP_IMAGES.date,
    thumbUrl: STAGE_BACKDROP_THUMBS.date,
    accentColor: '#F472B6',
  },
];

export const MIC_DECOR_PRESETS: ReadonlyArray<{
  id: MicDecorId;
  label: string;
  subtitle: string;
  previewBgId: string;
}> = [
  { id: 'plus', label: 'Classic Plus', subtitle: 'Clean glass seat', previewBgId: 'royal' },
  { id: 'sofa', label: 'Lounge Sofa', subtitle: 'Cozy hangout pod', previewBgId: 'mysterious' },
  { id: 'heart', label: 'Love Seat', subtitle: 'Glowing heart mic', previewBgId: 'olympic_games' },
  { id: 'crown', label: 'Royal Throne', subtitle: 'VIP host pod', previewBgId: 'sing' },
];

export interface VoiceWavePresetOption {
  id: VoiceWaveId;
  label: string;
  ringStyle: string;
  glowColor: string;
  previewBgId: string;
}

export const VOICE_WAVE_PRESETS: ReadonlyArray<VoiceWavePresetOption> = [
  {
    id: 'aqua_ring',
    label: 'Aqua Spectrum',
    ringStyle: 'border-[#22D3EE]',
    glowColor: 'rgba(34,211,238,0.68)',
    previewBgId: 'royal',
  },
  {
    id: 'sky_equalizer',
    label: 'Sky Wave',
    ringStyle: 'border-[#38BDF8]',
    glowColor: 'rgba(56,189,248,0.72)',
    previewBgId: 'olympic_games',
  },
  {
    id: 'violet_pulse',
    label: 'Mystic Pulse',
    ringStyle: 'border-[#C084FC]',
    glowColor: 'rgba(192,132,252,0.7)',
    previewBgId: 'mysterious',
  },
  {
    id: 'amber_flame',
    label: 'Warm Amber',
    ringStyle: 'border-[#FBBF24]',
    glowColor: 'rgba(251,191,36,0.7)',
    previewBgId: 'harmony',
  },
  {
    id: 'gold_halo',
    label: 'Solar Flare',
    ringStyle: 'border-[#FACC15]',
    glowColor: 'rgba(250,204,21,0.72)',
    previewBgId: 'pub',
  },
  {
    id: 'sunset_crimson',
    label: 'Twilight Ray',
    ringStyle: 'border-[#FB7185]',
    glowColor: 'rgba(251,113,133,0.7)',
    previewBgId: 'twilight',
  },
  {
    id: 'pink_neon',
    label: 'Sakura Aura',
    ringStyle: 'border-[#F472B6]',
    glowColor: 'rgba(244,114,182,0.72)',
    previewBgId: 'date',
  },
  {
    id: 'cosmic_star',
    label: 'Starburst',
    ringStyle: 'border-[#A78BFA]',
    glowColor: 'rgba(167,139,250,0.72)',
    previewBgId: 'sing',
  },
  {
    id: 'ruby_velvet',
    label: 'Ruby Pulse',
    ringStyle: 'border-[#E879F9]',
    glowColor: 'rgba(232,121,249,0.7)',
    previewBgId: 'date',
  },
  {
    id: 'gold_crown_halo',
    label: 'Crown Spectrum',
    ringStyle: 'border-[#FDE047]',
    glowColor: 'rgba(253,224,71,0.74)',
    previewBgId: 'mysterious',
  },
  {
    id: 'none',
    label: 'Clean',
    ringStyle: 'border-white/35',
    glowColor: 'rgba(255,255,255,0.2)',
    previewBgId: 'royal',
  },
];

export type MakeupSubTabId = 'Favorites' | 'New' | 'Basic' | 'IDOL' | 'Ins style';

export interface MakeupLookPreset {
  id: string;
  label: string;
  subTab: MakeupSubTabId;
  swatch: string;
  values: Partial<BeautyFilterValues>;
}

export const MAKEUP_LOOK_PRESETS: ReadonlyArray<MakeupLookPreset> = [
  {
    id: 'cold_brew',
    label: 'Cold Brew Olive',
    subTab: 'Favorites',
    swatch: 'linear-gradient(135deg,#D6B89C,#78350F)',
    values: { foundation: 36, blush: 26, eyeliner: 32, eyeshadow: 30, lipstick: 42, naturalMakeup: 38 },
  },
  {
    id: 'pumpkin_coco',
    label: 'Pumpkin Coco',
    subTab: 'Favorites',
    swatch: 'linear-gradient(135deg,#FDBA74,#C2410C)',
    values: { foundation: 34, blush: 48, eyeliner: 24, eyeshadow: 38, lipstick: 54, naturalMakeup: 32 },
  },
  {
    id: 'maple_syrup',
    label: 'Maple syrup',
    subTab: 'New',
    swatch: 'linear-gradient(135deg,#FCA5A5,#B91C1C)',
    values: { foundation: 38, blush: 44, eyeliner: 30, eyeshadow: 34, lipstick: 62, glamourMakeup: 26 },
  },
  {
    id: 'silk_satin',
    label: 'Silk Satin',
    subTab: 'Basic',
    swatch: 'linear-gradient(135deg,#FBCFE8,#DB2777)',
    values: { foundation: 42, blush: 34, eyeliner: 22, eyeshadow: 24, lipstick: 46, naturalMakeup: 48 },
  },
  {
    id: 'classic_oil',
    label: 'Classic Oil',
    subTab: 'IDOL',
    swatch: 'linear-gradient(135deg,#FDE68A,#9333EA)',
    values: { foundation: 46, blush: 40, eyeliner: 58, eyeshadow: 52, lipstick: 64, glamourMakeup: 62 },
  },
  {
    id: 'clean_girl',
    label: 'Clean Girl',
    subTab: 'Ins style',
    swatch: 'linear-gradient(135deg,#FED7AA,#FB7185)',
    values: { foundation: 28, blush: 36, eyeliner: 14, eyeshadow: 12, lipstick: 34, naturalMakeup: 52 },
  },
];

export const DEFAULT_LIVE_HASHTAGS = [
  '# Single',
  '# LFTop1',
  '# LateNight',
  '# MusicJam',
  '# Philippines',
  '# ChillVibes',
  '# Friends',
  '# Squad',
] as const;

export const GAME_CATALOG: ReadonlyArray<{
  id: string;
  name: string;
  genre: string;
  accent: string;
}> = [
  { id: 'mlbb', name: 'Mobile Legends: Bang Bang', genre: 'MOBA', accent: '#38BDF8' },
  { id: 'pubgm', name: 'PUBG MOBILE', genre: 'Battle Royale', accent: '#FACC15' },
  { id: 'codm', name: 'Call of Duty: Mobile', genre: 'FPS', accent: '#FB923C' },
  { id: 'valorant', name: 'VALORANT', genre: 'Tactical FPS', accent: '#F43F5E' },
  { id: 'genshin', name: 'Genshin Impact', genre: 'Action RPG', accent: '#C084FC' },
  { id: 'roblox', name: 'Roblox', genre: 'Sandbox', accent: '#60A5FA' },
  { id: 'wildrift', name: 'LoL: Wild Rift', genre: 'MOBA', accent: '#2DD4BF' },
  { id: 'hok', name: 'Honor of Kings', genre: 'MOBA', accent: '#F59E0B' },
];

export function isBeautyConfigNeutral(beauty?: BeautyFilterConfig): boolean {
  if (!beauty || !beauty.enabled) return true;
  const v = beauty.values;
  return (
    v.skinSmoothing <= 0.5 &&
    v.skinBrightness <= 0.5 &&
    Math.abs(v.skinTone - 50) <= 0.5 &&
    v.blemishRemoval <= 0.5 &&
    v.softGlow <= 0.5 &&
    !hasBeautyFaceFeatures(beauty)
  );
}

export function hasBeautyFaceFeatures(beauty?: BeautyFilterConfig): boolean {
  if (!beauty || !beauty.enabled) return false;
  const v = beauty.values;
  return (
    v.faceSlimming > 0.5 ||
    Math.abs(v.faceWidth - 50) > 0.5 ||
    v.jawline > 0.5 ||
    Math.abs(v.chinShape - 50) > 0.5 ||
    v.cheekAdjustment > 0.5 ||
    v.eyeEnlargement > 0.5 ||
    Math.abs(v.eyeShape - 50) > 0.5 ||
    v.eyeBrightness > 0.5 ||
    v.eyebrowEnhancement > 0.5 ||
    v.noseSlimming > 0.5 ||
    Math.abs(v.noseShape - 50) > 0.5 ||
    Math.abs(v.lipSize - 50) > 0.5 ||
    Math.abs(v.lipShape - 50) > 0.5 ||
    v.foundation > 0.5 ||
    v.blush > 0.5 ||
    v.eyeliner > 0.5 ||
    v.eyeshadow > 0.5 ||
    v.lipstick > 0.5 ||
    v.naturalMakeup > 0.5 ||
    v.glamourMakeup > 0.5
  );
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

  // Video-faithful Live Setup controls
  themeId?: string;
  announcement?: string;
  hashtags?: string[];
  multiGuestLayout?: MultiGuestLayoutVariant;
  audioLayout?: AudioLayoutVariant;
  micDecorId?: MicDecorId;
  voiceWaveId?: VoiceWaveId;
  mirrorCamera?: boolean;
  fillLight?: 'off' | 'soft' | 'warm';
  blockedWords?: string[];
  selectedGame?: string;
  gameSource?: 'mobile' | 'pc';
  gameTutorialDismissed?: boolean;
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
    themeId: 'default',
    announcement: '',
    hashtags: ['# Single', '# LFTop1'],
    multiGuestLayout: 'asymmetric',
    audioLayout: 'audio_9_standard',
    micDecorId: 'plus',
    voiceWaveId: 'aqua_ring',
    mirrorCamera: true,
    fillLight: 'off',
    blockedWords: [],
    selectedGame: 'Mobile Legends: Bang Bang',
    gameSource: 'mobile',
    gameTutorialDismissed: false,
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

export interface ResolvedRoomVisualSetup {
  themeId: string;
  backgroundId: string;
  backdropGradient: string;
  backdropImageUrl: string;
  multiGuestLayout: MultiGuestLayoutVariant;
  audioLayout: AudioLayoutVariant;
  micDecorId: MicDecorId;
  voiceWaveId: VoiceWaveId;
  announcement: string;
  hashtags: string[];
  selectedGame: string;
}

const VALID_MULTI_GUEST_LAYOUTS = new Set<MultiGuestLayoutVariant>([
  'asymmetric',
  'equal',
]);
const VALID_AUDIO_LAYOUTS = new Set<AudioLayoutVariant>([
  'audio_9_standard',
  'audio_9_pyramid',
  'audio_9_circle',
  'audio_12_classic',
]);
const VALID_MIC_DECORS = new Set<MicDecorId>([
  'plus',
  'sofa',
  'heart',
  'crown',
]);
const VALID_VOICE_WAVES = new Set<VoiceWaveId>([
  'none',
  'aqua_ring',
  'sky_equalizer',
  'violet_pulse',
  'amber_flame',
  'gold_halo',
  'sunset_crimson',
  'pink_neon',
  'cosmic_star',
  'ruby_velvet',
  'gold_crown_halo',
]);

export function extractRoomSetupConfig(
  settings: StudioAppliedSettings
): LiveRoomSetupConfig {
  const cleanTags = Array.isArray(settings.hashtags)
    ? settings.hashtags
        .map((t) => String(t).trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, 8)
    : [];

  return {
    themeId: (settings.themeId || 'default').slice(0, 40),
    backgroundId: (settings.backgroundId || 'royal').slice(0, 48),
    multiGuestLayout: VALID_MULTI_GUEST_LAYOUTS.has(
      settings.multiGuestLayout as MultiGuestLayoutVariant
    )
      ? (settings.multiGuestLayout as MultiGuestLayoutVariant)
      : 'asymmetric',
    audioLayout: VALID_AUDIO_LAYOUTS.has(
      settings.audioLayout as AudioLayoutVariant
    )
      ? (settings.audioLayout as AudioLayoutVariant)
      : 'audio_9_standard',
    micDecorId: VALID_MIC_DECORS.has(settings.micDecorId as MicDecorId)
      ? (settings.micDecorId as MicDecorId)
      : 'plus',
    voiceWaveId: VALID_VOICE_WAVES.has(settings.voiceWaveId as VoiceWaveId)
      ? (settings.voiceWaveId as VoiceWaveId)
      : 'aqua_ring',
    announcement: (settings.announcement || '').trim().slice(0, 280),
    hashtags: cleanTags,
    selectedGame: (settings.selectedGame || '').trim().slice(0, 80),
  };
}

export function resolveBackdropOptionById(
  backgroundId?: string,
  themeId?: string
): StageBackdropOption {
  if (backgroundId) {
    const normalizedId = LEGACY_BACKDROP_ALIAS[backgroundId] || backgroundId;
    const matched = STAGE_BACKDROPS.find((b) => b.id === normalizedId);
    if (matched) return matched;
  }
  if (themeId) {
    const normalizedThemeId = themeId === 'starry' ? 'twilight' : themeId;
    const theme = ROOM_THEME_PRESETS.find((t) => t.id === normalizedThemeId);
    if (theme) {
      const matched = STAGE_BACKDROPS.find((b) => b.id === theme.backdropId);
      if (matched) return matched;
    }
  }
  return STAGE_BACKDROPS[0];
}

export function resolveBackdropGradientById(
  backgroundId?: string,
  themeId?: string,
  fallbackGradient?: string
): string {
  const matched = resolveBackdropOptionById(backgroundId, themeId);
  return matched?.gradient || fallbackGradient || STAGE_BACKDROPS[0].gradient;
}

export function resolveBackdropImageById(
  backgroundId?: string,
  themeId?: string
): string {
  const matched = resolveBackdropOptionById(backgroundId, themeId);
  return matched?.imageUrl || STAGE_BACKDROPS[0].imageUrl;
}

export function resolveBackdropThumbById(
  backgroundId?: string,
  themeId?: string
): string {
  const matched = resolveBackdropOptionById(backgroundId, themeId);
  return matched?.thumbUrl || matched?.imageUrl || STAGE_BACKDROPS[0].thumbUrl;
}

export function resolveRoomVisualSetup(
  room?: LiveRoom | null,
  hostLocalSettings?: StudioAppliedSettings
): ResolvedRoomVisualSetup {
  const synced = room?.setupConfig ?? undefined;
  const rawThemeId =
    (typeof synced?.themeId === 'string' && synced.themeId) ||
    hostLocalSettings?.themeId ||
    'default';
  const themeId = rawThemeId === 'starry' ? 'twilight' : rawThemeId;
  const themePreset = ROOM_THEME_PRESETS.find((t) => t.id === themeId);

  const rawBackgroundId =
    (typeof synced?.backgroundId === 'string' && synced.backgroundId) ||
    hostLocalSettings?.backgroundId ||
    themePreset?.backdropId ||
    STAGE_BACKDROPS[0].id;
  const backgroundId = LEGACY_BACKDROP_ALIAS[rawBackgroundId] || rawBackgroundId;

  const backdropOption = resolveBackdropOptionById(backgroundId, themeId);
  const backdropGradient =
    backdropOption?.gradient ||
    hostLocalSettings?.backdropGradient ||
    STAGE_BACKDROPS[0].gradient;
  const backdropImageUrl = backdropOption?.imageUrl || STAGE_BACKDROPS[0].imageUrl;

  const rawMultiLayout =
    synced?.multiGuestLayout ?? hostLocalSettings?.multiGuestLayout;
  const multiGuestLayout: MultiGuestLayoutVariant =
    rawMultiLayout && VALID_MULTI_GUEST_LAYOUTS.has(rawMultiLayout)
      ? rawMultiLayout
      : 'asymmetric';

  const rawAudioLayout = synced?.audioLayout ?? hostLocalSettings?.audioLayout;
  const audioLayout: AudioLayoutVariant =
    rawAudioLayout && VALID_AUDIO_LAYOUTS.has(rawAudioLayout)
      ? rawAudioLayout
      : (room?.maxSeats ?? 8) >= 11
        ? 'audio_12_classic'
        : 'audio_9_standard';

  const rawMicDecor = synced?.micDecorId ?? hostLocalSettings?.micDecorId;
  const micDecorId: MicDecorId =
    rawMicDecor && VALID_MIC_DECORS.has(rawMicDecor)
      ? rawMicDecor
      : themePreset?.micDecorId ?? 'plus';

  const rawVoiceWave = synced?.voiceWaveId ?? hostLocalSettings?.voiceWaveId;
  const voiceWaveId: VoiceWaveId =
    rawVoiceWave && VALID_VOICE_WAVES.has(rawVoiceWave)
      ? rawVoiceWave
      : themePreset?.voiceWaveId ?? 'aqua_ring';

  const announcement =
    typeof synced?.announcement === 'string'
      ? synced.announcement.trim()
      : (hostLocalSettings?.announcement || '').trim();

  const hashtags = Array.isArray(synced?.hashtags)
    ? synced.hashtags.filter(Boolean)
    : hostLocalSettings?.hashtags ?? [];

  const selectedGame =
    typeof synced?.selectedGame === 'string'
      ? synced.selectedGame
      : hostLocalSettings?.selectedGame ?? '';

  return {
    themeId,
    backgroundId,
    backdropGradient,
    backdropImageUrl,
    multiGuestLayout,
    audioLayout,
    micDecorId,
    voiceWaveId,
    announcement,
    hashtags,
    selectedGame,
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
