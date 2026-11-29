export type MicFramePresetId =
  | 'none'
  | 'hiraya_wings'
  | 'neon_violet'
  | 'imperial_gold'
  | 'emerald_pulse'
  | 'rose_crown'
  | 'cyber_cyan';

export interface MicFramePreset {
  id: MicFramePresetId;
  label: string;
  badgeText: string;
  previewGradient: string;
  ringClass: string;
  boxFrameClass: string;
  accentHex: string;
  secondaryHex: string;
}

export const MIC_FRAME_PRESETS: readonly MicFramePreset[] = [
  {
    id: 'none',
    label: 'None',
    badgeText: 'Default',
    previewGradient: 'from-slate-200 to-slate-300',
    ringClass: '',
    boxFrameClass: '',
    accentHex: '#94A3B8',
    secondaryHex: '#CBD5E1',
  },
  {
    id: 'hiraya_wings',
    label: 'Hiraya Wings',
    badgeText: 'Signature',
    previewGradient: 'from-[#7C3AED] via-[#C084FC] to-[#F4D06F]',
    ringClass:
      'ring-2 ring-[#C084FC] shadow-[0_0_18px_rgba(168,85,247,0.85)]',
    boxFrameClass:
      'ring-1 ring-inset ring-[#C084FC]/70 shadow-[inset_0_0_18px_rgba(168,85,247,0.3)]',
    accentHex: '#A855F7',
    secondaryHex: '#F4D06F',
  },
  {
    id: 'neon_violet',
    label: 'Amethyst Halo',
    badgeText: 'Free',
    previewGradient: 'from-[#A855F7] via-[#EC4899] to-[#7C3AED]',
    ringClass:
      'ring-2 ring-[#A855F7] shadow-[0_0_18px_rgba(168,85,247,0.85)]',
    boxFrameClass:
      'ring-1 ring-inset ring-[#A855F7]/65 shadow-[inset_0_0_16px_rgba(192,132,252,0.28)]',
    accentHex: '#9333EA',
    secondaryHex: '#EC4899',
  },
  {
    id: 'imperial_gold',
    label: 'Imperial Gold',
    badgeText: 'VIP',
    previewGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#D97706]',
    ringClass:
      'ring-2 ring-[#FACC15] shadow-[0_0_18px_rgba(250,204,21,0.85)]',
    boxFrameClass:
      'ring-1 ring-inset ring-[#FACC15]/70 shadow-[inset_0_0_18px_rgba(245,158,11,0.28)]',
    accentHex: '#F59E0B',
    secondaryHex: '#FEF08A',
  },
  {
    id: 'emerald_pulse',
    label: 'Jade Wave',
    badgeText: 'Host Pick',
    previewGradient: 'from-[#6EE7B7] via-[#10B981] to-[#059669]',
    ringClass:
      'ring-2 ring-[#34D399] shadow-[0_0_18px_rgba(52,211,153,0.85)]',
    boxFrameClass:
      'ring-1 ring-inset ring-[#34D399]/65 shadow-[inset_0_0_16px_rgba(16,185,129,0.26)]',
    accentHex: '#10B981',
    secondaryHex: '#6EE7B7',
  },
  {
    id: 'rose_crown',
    label: 'Rose Halo',
    badgeText: 'Sweet',
    previewGradient: 'from-[#FBCFE8] via-[#F43F5E] to-[#BE185D]',
    ringClass:
      'ring-2 ring-[#FB7185] shadow-[0_0_18px_rgba(244,63,94,0.8)]',
    boxFrameClass:
      'ring-1 ring-inset ring-[#FB7185]/65 shadow-[inset_0_0_16px_rgba(244,63,94,0.25)]',
    accentHex: '#EC4899',
    secondaryHex: '#FBCFE8',
  },
  {
    id: 'cyber_cyan',
    label: 'Cyber Sky',
    badgeText: 'Pro',
    previewGradient: 'from-[#BAE6FD] via-[#06B6D4] to-[#2563EB]',
    ringClass:
      'ring-2 ring-[#22D3EE] shadow-[0_0_18px_rgba(34,211,238,0.8)]',
    boxFrameClass:
      'ring-1 ring-inset ring-[#22D3EE]/65 shadow-[inset_0_0_16px_rgba(6,182,212,0.25)]',
    accentHex: '#06B6D4',
    secondaryHex: '#BAE6FD',
  },
] as const;

export function getMicFramePreset(frameId?: string | null): MicFramePreset | undefined {
  if (!frameId || frameId === 'none') return undefined;
  return MIC_FRAME_PRESETS.find((p) => p.id === frameId);
}

export function getMicFrameRingClass(_frameId?: string | null): string {
  return '';
}

export function getSeatBoxFrameClass(_frameId?: string | null): string {
  return '';
}

export interface LiveStickerItem {
  id: string;
  category: 'reactions' | 'cute' | 'party' | 'moods';
  emoji: string;
  label: string;
  bgClass: string;
}

export const LIVE_STICKER_ITEMS: readonly LiveStickerItem[] = [
  // Reactions
  { id: 'stk_heart_eyes', category: 'reactions', emoji: '😍', label: 'In Love', bgClass: 'bg-[#221933]' },
  { id: 'stk_laugh', category: 'reactions', emoji: '😂', label: 'LOL', bgClass: 'bg-[#191627]' },
  { id: 'stk_fire', category: 'reactions', emoji: '🔥', label: 'Fire', bgClass: 'bg-[#221D2D]' },
  { id: 'stk_clap', category: 'reactions', emoji: '👏', label: 'Clap', bgClass: 'bg-[#191627]' },
  { id: 'stk_mindblown', category: 'reactions', emoji: '🤩', label: 'Starstruck', bgClass: 'bg-[#221D2D]' },
  { id: 'stk_kiss', category: 'reactions', emoji: '😘', label: 'Kiss', bgClass: 'bg-[#221933]' },
  { id: 'stk_cool', category: 'reactions', emoji: '😎', label: 'Chill', bgClass: 'bg-[#191627]' },
  { id: 'stk_sad', category: 'reactions', emoji: '😢', label: 'Sad', bgClass: 'bg-[#191627]' },
  { id: 'stk_cry', category: 'reactions', emoji: '🥹', label: 'Touched', bgClass: 'bg-[#191627]' },

  // Cute & Love
  { id: 'stk_heart_spark', category: 'cute', emoji: '💖', label: 'Spark Heart', bgClass: 'bg-[#221933]' },
  { id: 'stk_bunny', category: 'cute', emoji: '🐰', label: 'Bunny', bgClass: 'bg-[#191627]' },
  { id: 'stk_cat_love', category: 'cute', emoji: '😻', label: 'Purr', bgClass: 'bg-[#221933]' },
  { id: 'stk_bow', category: 'cute', emoji: '🎀', label: 'Ribbon', bgClass: 'bg-[#221933]' },
  { id: 'stk_rose', category: 'cute', emoji: '🌹', label: 'Rose', bgClass: 'bg-[#221933]' },
  { id: 'stk_boba', category: 'cute', emoji: '🧋', label: 'Boba', bgClass: 'bg-[#191627]' },
  { id: 'stk_butterfly', category: 'cute', emoji: '🦋', label: 'Hiraya', bgClass: 'bg-[#191627]' },
  { id: 'stk_angel', category: 'cute', emoji: '😇', label: 'Angel', bgClass: 'bg-[#191627]' },

  // Party & VIP
  { id: 'stk_crown', category: 'party', emoji: '👑', label: 'Royalty', bgClass: 'bg-[#221D2D]' },
  { id: 'stk_trophy', category: 'party', emoji: '🏆', label: 'Champ', bgClass: 'bg-[#221D2D]' },
  { id: 'stk_confetti', category: 'party', emoji: '🎉', label: 'Party', bgClass: 'bg-[#191627]' },
  { id: 'stk_mic', category: 'party', emoji: '🎤', label: 'Sing!', bgClass: 'bg-[#191627]' },
  { id: 'stk_music', category: 'party', emoji: '🎵', label: 'Vibe', bgClass: 'bg-[#191627]' },
  { id: 'stk_gem', category: 'party', emoji: '💎', label: 'Diamond', bgClass: 'bg-[#191627]' },
  { id: 'stk_rocket', category: 'party', emoji: '🚀', label: 'Boost', bgClass: 'bg-[#191627]' },
  { id: 'stk_lightning', category: 'party', emoji: '⚡', label: 'Hype', bgClass: 'bg-[#221D2D]' },

  // Moods
  { id: 'stk_hi', category: 'moods', emoji: '👋', label: 'Hello!', bgClass: 'bg-[#191627]' },
  { id: 'stk_100', category: 'moods', emoji: '💯', label: '100%', bgClass: 'bg-[#191627]' },
  { id: 'stk_salute', category: 'moods', emoji: '🫡', label: 'Respect', bgClass: 'bg-[#191627]' },
  { id: 'stk_hug', category: 'moods', emoji: '🫂', label: 'Hug', bgClass: 'bg-[#191627]' },
  { id: 'stk_sleepy', category: 'moods', emoji: '😴', label: 'Sleepy', bgClass: 'bg-[#191627]' },
  { id: 'stk_wink', category: 'moods', emoji: '😉', label: 'Wink', bgClass: 'bg-[#191627]' },
  { id: 'stk_peace', category: 'moods', emoji: '✌️', label: 'Peace', bgClass: 'bg-[#191627]' },
  { id: 'stk_star', category: 'moods', emoji: '🌟', label: 'Shine', bgClass: 'bg-[#221D2D]' },
] as const;

export interface LiveAnimationToolItem {
  id: string;
  label: string;
  emoji: string;
  costDiamonds: number;
  ringColorClass: string;
}

export const LIVE_ANIMATION_TOOLS: readonly LiveAnimationToolItem[] = [
  {
    id: 'anim_cool',
    label: 'Cool Aura',
    emoji: '😎',
    costDiamonds: 0,
    ringColorClass: 'from-[#8B5CF6] to-[#EC4899]',
  },
  {
    id: 'anim_necklace',
    label: 'Diamond Glow',
    emoji: '📿',
    costDiamonds: 0,
    ringColorClass: 'from-[#FDE68A] to-[#F59E0B]',
  },
  {
    id: 'anim_love_burst',
    label: 'Love Burst',
    emoji: '💘',
    costDiamonds: 0,
    ringColorClass: 'from-[#F472B6] to-[#EC4899]',
  },
  {
    id: 'anim_crown_halo',
    label: 'Crown Halo',
    emoji: '👑',
    costDiamonds: 0,
    ringColorClass: 'from-[#F4D06F] to-[#A855F7]',
  },
  {
    id: 'anim_star_shower',
    label: 'Star Shower',
    emoji: '✨',
    costDiamonds: 0,
    ringColorClass: 'from-[#C084FC] to-[#F4D06F]',
  },
] as const;

export interface SeatStickerOverlay {
  id: string;
  targetUid: string;
  emoji: string;
  label: string;
  senderName: string;
  expiresAtMs: number;
}

export interface StageFlyingSticker {
  id: string;
  senderUid?: string;
  senderName: string;
  senderAvatar?: string;
  targetUid: string;
  targetName: string;
  stickerId?: string;
  emoji: string;
  label: string;
  createdAtMs: number;
  expiresAtMs: number;
}
