import { memo, useState, type RefObject } from 'react';
import {
  NO_AUTOFILL_INPUT_PROPS,
  NO_AUTOFILL_TEXT_INPUT_PROPS,
} from '../../utils/noAutofillInputProps';
import {
  AudioLines,
  Ban,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Columns2,
  Crown,
  ExternalLink,
  FlipHorizontal,
  Gamepad2,
  Globe,
  Heart,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Lock,
  Megaphone,
  Mic,
  Pause,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  Sofa,
  Sparkles,
  Sun,
  SwitchCamera,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  HirayaEvent,
  LiveRoomType,
  MemberDirectoryProfile,
  UserAccount,
  WalletAccount,
} from '../../types/community';
import type { BeforeAfterMode, LandmarkerStatus } from './beautyEngine';
import {
  CAMERA_BACKGROUND_PRESETS,
  COLOR_FILTER_PRESETS,
  THREE_D_STICKER_ID_SET,
} from './camera/presetRegistry';
import { MicWaveAvatarRing } from './MicWaveAvatarRing';
import {
  AUDIO_LIVE_SEAT_PRESETS,
  BEAUTY_CATEGORIES,
  BEAUTY_PRESETS,
  GAME_CATALOG,
  LIVE_STICKERS_CATALOG,
  MAKEUP_LOOK_PRESETS,
  MIC_DECOR_PRESETS,
  MULTI_GUEST_STAGE_PRESETS,
  NEUTRAL_BEAUTY_VALUES,
  ROOM_THEME_PRESETS,
  STAGE_BACKDROPS,
  STAGE_EFFECTS_CATALOG,
  VOICE_WAVE_PRESETS,
  createBeautyConfig,
  resolveBackdropThumbById,
  type AudioLayoutVariant,
  type BeautyCategoryId,
  type BeautyFilterConfig,
  type BeautyFilterValues,
  type BeautyPresetId,
  type CameraBackgroundConfig,
  type ColorFilterConfig,
  type EffectCategoryId,
  type LiveAccessMode,
  type LiveEffectConfig,
  type LiveStickerConfig,
  type MakeupSubTabId,
  type MicDecorId,
  type MultiGuestLayoutVariant,
  type StudioToolSheet,
  type VoiceWaveId,
} from './liveSetupTypes';

export const VOICE_MUSIC_TRACKS = [
  {
    id: 'royal_harp',
    label: 'Royal Ambient',
    freqs: [261.63, 329.63, 392.0, 493.88],
    wave: 'sine' as OscillatorType,
  },
  {
    id: 'lofi_chill',
    label: 'Lo-Fi Chill',
    freqs: [220.0, 261.63, 329.63, 392.0],
    wave: 'triangle' as OscillatorType,
  },
  {
    id: 'night_synth',
    label: 'Night Synth',
    freqs: [196.0, 246.94, 293.66, 369.99],
    wave: 'sine' as OscillatorType,
  },
] as const;

type ThemeSheetTab =
  | 'Theme'
  | 'Layout'
  | 'Background'
  | 'Mic Decor'
  | 'Voice Waves';
type BeautySheetTab = 'Presets' | 'Beauty' | 'Make up' | 'Filter';
type MagicSheetTab = 'Mask' | 'Background';
type FilterSubTab = 'Portrait' | 'Warm' | 'Male';
type MaskSubTab = 'Favorites' | 'Hot' | 'Accessory' | 'Love' | 'Simple';

const MAKEUP_SUBTABS: readonly MakeupSubTabId[] = [
  'Favorites',
  'New',
  'Basic',
  'IDOL',
  'Ins style',
];

const FILTER_SUBTABS: readonly FilterSubTab[] = ['Portrait', 'Warm', 'Male'];
const MASK_SUBTABS: readonly MaskSubTab[] = [
  'Favorites',
  'Hot',
  'Accessory',
  'Love',
  'Simple',
];

const VIDEO_FILTER_CARDS: ReadonlyArray<{
  presetId: string;
  label: string;
  subTab: FilterSubTab;
  swatch: string;
}> = [
  { presetId: 'glow', label: 'Classic', subTab: 'Portrait', swatch: 'linear-gradient(135deg,#F5D0FE,#C084FC)' },
  { presetId: 'rose', label: 'sweettea', subTab: 'Portrait', swatch: 'linear-gradient(135deg,#FDA4AF,#EC4899)' },
  { presetId: 'warm', label: 'Warm', subTab: 'Warm', swatch: 'linear-gradient(135deg,#FDE047,#F97316)' },
  { presetId: 'cool', label: 'Shine', subTab: 'Portrait', swatch: 'linear-gradient(135deg,#67E8F9,#3B82F6)' },
  { presetId: 'neon', label: 'CCD', subTab: 'Portrait', swatch: 'linear-gradient(135deg,#A855F7,#6366F1)' },
  { presetId: 'vintage', label: 'Warm Film', subTab: 'Warm', swatch: 'linear-gradient(135deg,#D97706,#78350F)' },
  { presetId: 'rose', label: 'Pink', subTab: 'Portrait', swatch: 'linear-gradient(135deg,#FBCFE8,#F472B6)' },
  { presetId: 'glow', label: 'Fair', subTab: 'Male', swatch: 'linear-gradient(135deg,#E2E8F0,#64748B)' },
  { presetId: 'mono', label: 'Contrast', subTab: 'Male', swatch: 'linear-gradient(135deg,#94A3B8,#0F172A)' },
];

const BEAUTY_TOOL_ICONS: ReadonlyArray<{
  id: 'reset' | 'skin' | 'touchup' | 'face' | 'eyes' | 'nose' | 'mouth' | 'sharpen' | 'lipstick' | 'contour' | 'eyebrow';
  label: string;
  controlKey?: keyof BeautyFilterValues;
  beautyCat?: BeautyCategoryId;
}> = [
  { id: 'reset', label: 'Reset all' },
  { id: 'skin', label: 'Skin', controlKey: 'skinSmoothing', beautyCat: 'beauty' },
  { id: 'touchup', label: 'Touch Up', controlKey: 'skinBrightness', beautyCat: 'beauty' },
  { id: 'face', label: 'Face', controlKey: 'faceSlimming', beautyCat: 'face_shape' },
  { id: 'eyes', label: 'Eyes', controlKey: 'eyeEnlargement', beautyCat: 'eyes' },
  { id: 'nose', label: 'Nose', controlKey: 'noseSlimming', beautyCat: 'nose_lips' },
  { id: 'mouth', label: 'Mouth', controlKey: 'lipSize', beautyCat: 'nose_lips' },
  { id: 'sharpen', label: 'Sharpen', controlKey: 'jawline', beautyCat: 'face_shape' },
  { id: 'lipstick', label: 'Lipstick', controlKey: 'lipstick', beautyCat: 'makeup' },
  { id: 'contour', label: 'Contour', controlKey: 'blush', beautyCat: 'makeup' },
  { id: 'eyebrow', label: 'Eyebrow', controlKey: 'eyebrowEnhancement', beautyCat: 'eyes' },
];

interface LiveSetupSheetsProps {
  activeSheet: Exclude<StudioToolSheet, null>;
  onCloseSheet: (savedToast?: string) => void;
  myAccount: UserAccount;
  wallet?: WalletAccount;
  isAdmin: boolean;
  normalizedTabType: LiveRoomType;
  activeSubtitle: string;

  // Theme / Layout / Background / Mic Decor / Voice Waves
  selectedThemeId: string;
  onSelectTheme: (themeId: string) => void;
  selectedBackgroundId: string;
  onSelectBackdrop: (backdropId: string) => void;
  onRestoreDefaultBackground: () => void;
  multiGuestLayout: MultiGuestLayoutVariant;
  onChangeMultiGuestLayout: (variant: MultiGuestLayoutVariant) => void;
  audioLayout: AudioLayoutVariant;
  onChangeAudioLayout: (variant: AudioLayoutVariant) => void;
  micDecorId: MicDecorId;
  onChangeMicDecor: (id: MicDecorId) => void;
  voiceWaveId: VoiceWaveId;
  onChangeVoiceWave: (id: VoiceWaveId) => void;
  roomCoverUrl: string;
  onRemoveCustomCover: () => void;
  coverInputRef: RefObject<HTMLInputElement | null>;
  uploadingCover: boolean;
  cameraBackground: CameraBackgroundConfig;
  onChangeCameraBackground: (next: CameraBackgroundConfig) => void;

  // Beauty & Color Filter
  beautyDraft: BeautyFilterConfig;
  onChangeBeautyDraft: (next: BeautyFilterConfig, commitImmediately?: boolean) => void;
  onApplyBeauty: () => void;
  onCancelBeauty: () => void;
  onResetBeauty: () => void;
  colorFilter: ColorFilterConfig;
  onChangeColorFilter: (next: ColorFilterConfig) => void;
  beforeAfterMode: BeforeAfterMode;
  onChangeBeforeAfterMode: (mode: BeforeAfterMode) => void;
  landmarkerStatus: LandmarkerStatus;

  // Effects & Stickers (Magic)
  effectConfig: LiveEffectConfig;
  onChangeEffectConfig: (next: LiveEffectConfig) => void;
  onResetEffect: () => void;
  stickerConfig: LiveStickerConfig;
  onChangeStickerConfig: (next: LiveStickerConfig) => void;
  onResetSticker: () => void;

  // Music / Mixer
  musicOn: boolean;
  onToggleMusic: () => void;
  musicTrackId: (typeof VOICE_MUSIC_TRACKS)[number]['id'];
  onSelectMusicTrack: (id: (typeof VOICE_MUSIC_TRACKS)[number]['id']) => void;
  musicVolume: number;
  onChangeMusicVolume: (val: number) => void;

  // Seats & Invite
  maxSeats: number;
  maxAllowedSeats: number;
  onChangeMaxSeats: (seats: number) => void;
  activeInviteSlot: number;
  onChangeInviteSlot: (slotIdx: number) => void;
  inviteSearch: string;
  onChangeInviteSearch: (val: string) => void;
  invitedGuestUids: Array<string | null>;
  invitableMembers: MemberDirectoryProfile[];
  onAssignInvitedGuest: (slotIndex: number, memberUid: string | null) => void;

  // Settings / Announcement / Events / Blocked Words / Game LIVE
  roomTitle: string;
  onChangeRoomTitle: (val: string) => void;
  announcement: string;
  onChangeAnnouncement: (val: string) => void;
  roomCategory: string;
  onChangeRoomCategory: (val: string) => void;
  roomEventTitle: string;
  onChangeRoomEventTitle: (val: string) => void;
  events: HirayaEvent[];
  accessMode: LiveAccessMode;
  onChangeAccessMode: (mode: LiveAccessMode) => void;
  restricted: boolean;
  onChangeRestricted: (val: boolean) => void;
  previewMicLevel: number;
  onRetryPreview?: () => void;
  onFlipCamera: () => void;
  mirrorCamera: boolean;
  onToggleMirrorCamera: () => void;
  fillLight: 'off' | 'soft' | 'warm';
  onChangeFillLight: (val: 'off' | 'soft' | 'warm') => void;
  blockedWords: string[];
  onChangeBlockedWords: (words: string[]) => void;
  onShareSetup: () => void;
  selectedGame: string;
  onSelectGame: (gameName: string) => void;
  onOpenSheet: (sheet: Exclude<StudioToolSheet, null>) => void;
  onDismissGameTutorial: (neverShowAgain: boolean) => void;
  onShowToast?: (msg: string) => void;
}

export const LiveSetupSheets = memo(function LiveSetupSheets({
  activeSheet,
  onCloseSheet,
  myAccount,
  onShowToast,
  wallet,
  isAdmin,
  normalizedTabType,
  selectedThemeId,
  onSelectTheme,
  selectedBackgroundId,
  onSelectBackdrop,
  multiGuestLayout,
  onChangeMultiGuestLayout,
  audioLayout,
  onChangeAudioLayout,
  micDecorId,
  onChangeMicDecor,
  voiceWaveId,
  onChangeVoiceWave,
  roomCoverUrl,
  onRemoveCustomCover,
  coverInputRef,
  uploadingCover,
  cameraBackground,
  onChangeCameraBackground,
  beautyDraft,
  onChangeBeautyDraft,
  onApplyBeauty,
  onCancelBeauty,
  onResetBeauty,
  colorFilter,
  onChangeColorFilter,
  beforeAfterMode,
  onChangeBeforeAfterMode,
  landmarkerStatus,
  effectConfig,
  onChangeEffectConfig,
  stickerConfig,
  onChangeStickerConfig,
  musicOn,
  onToggleMusic,
  musicTrackId,
  onSelectMusicTrack,
  musicVolume,
  onChangeMusicVolume,
  maxSeats,
  onChangeMaxSeats,
  activeInviteSlot,
  onChangeInviteSlot,
  inviteSearch,
  onChangeInviteSearch,
  invitedGuestUids,
  invitableMembers,
  onAssignInvitedGuest,
  announcement,
  onChangeAnnouncement,
  roomEventTitle,
  onChangeRoomEventTitle,
  events,
  accessMode,
  onChangeAccessMode,
  restricted,
  onChangeRestricted,
  previewMicLevel,
  onRetryPreview,
  onFlipCamera,
  mirrorCamera,
  onToggleMirrorCamera,
  fillLight,
  onChangeFillLight,
  blockedWords,
  onChangeBlockedWords,
  onShareSetup,
  selectedGame,
  onSelectGame,
  onOpenSheet,
  onDismissGameTutorial,
}: LiveSetupSheetsProps) {
  const [themeTab, setThemeTab] = useState<ThemeSheetTab>('Theme');
  const [themeDirty, setThemeDirty] = useState(false);

  const [beautyTab, setBeautyTab] = useState<BeautySheetTab>('Make up');
  const [makeupSubTab, setMakeupSubTab] = useState<MakeupSubTabId>('Favorites');
  const [selectedMakeupId, setSelectedMakeupId] = useState<string>('none');
  const [activeBeautyTool, setActiveBeautyTool] =
    useState<keyof BeautyFilterValues>('skinSmoothing');
  const [filterSubTab, setFilterSubTab] = useState<FilterSubTab>('Portrait');

  const [magicTab, setMagicTab] = useState<MagicSheetTab>('Mask');
  const [maskSubTab, setMaskSubTab] = useState<MaskSubTab>('Favorites');

  const [announcementDraft, setAnnouncementDraft] = useState(announcement);
  const [newBlockedWord, setNewBlockedWord] = useState('');
  const [dontRemindTutorial, setDontRemindTutorial] = useState(false);

  const handleClose = () => {
    if (activeSheet === 'filter' || activeSheet === 'beauty') {
      onApplyBeauty();
      return;
    }
    if (activeSheet === 'theme' && themeDirty) {
      onCloseSheet('Save successful.');
      return;
    }
    onCloseSheet();
  };

  // Centered Alert Modals: Announcement, Tutorial, Connector
  if (activeSheet === 'tutorial') {
    return (
      <div
        className="fixed inset-0 z-[70] bg-black/72 flex items-center justify-center p-5"
        onClick={() => onDismissGameTutorial(false)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[330px] rounded-2xl bg-[#221E32] border border-white/15 text-[#F8FAFC] p-5 shadow-2xl space-y-4"
        >
          <div className="flex items-start gap-2.5">
            <span className="w-8 h-8 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shrink-0">
              <Lightbulb size={17} />
            </span>
            <p className="text-[13.5px] leading-relaxed font-medium text-[#E2DFF0]">
              Now we have made a setting instruction for you to have a better Game LIVE streaming experience. Allow screen recording &amp; floating mic permissions when prompted.
            </p>
          </div>
          <label className="flex items-center justify-center gap-2 text-xs text-[#9B95B0] cursor-pointer">
            <input
              type="checkbox"
              checked={dontRemindTutorial}
              onChange={(e) => setDontRemindTutorial(e.target.checked)}
              className="w-4 h-4 rounded-full accent-cyan-400"
            />
            <span>Don&apos;t remind again</span>
          </label>
          <button
            type="button"
            onClick={() => onDismissGameTutorial(dontRemindTutorial)}
            className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#22D3EE] to-[#06B6D4] text-[#05131A] text-sm font-extrabold cursor-pointer active:scale-[0.98]"
          >
            Go setting now
          </button>
        </div>
      </div>
    );
  }

  if (activeSheet === 'announcement') {
    return (
      <div
        className="fixed inset-0 z-[70] bg-black/72 flex items-center justify-center p-4"
        onClick={() => onCloseSheet()}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[360px] rounded-2xl bg-[#221E32] border border-white/15 text-white p-4 shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold flex items-center gap-1.5">
              <Megaphone size={15} className="text-[#22D3EE]" />
              <span>Room Announcement</span>
            </span>
            <button
              type="button"
              onClick={() => onCloseSheet()}
              aria-label="Close"
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          <textarea
            {...NO_AUTOFILL_INPUT_PROPS}
            rows={3}
            maxLength={140}
            value={announcementDraft}
            onChange={(e) => setAnnouncementDraft(e.target.value)}
            placeholder="Welcome viewers! Share your room rules or topic here..."
            className="w-full rounded-xl bg-[#191627] border border-white/15 p-3 text-xs text-white placeholder:text-[#6F6887] focus:outline-none focus:border-[#22D3EE]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-[#9B95B0] tabular-nums">
              {announcementDraft.length}/140
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onCloseSheet()}
                className="px-3.5 py-1.5 rounded-full bg-white/10 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeAnnouncement(announcementDraft.trim());
                  onCloseSheet('Announcement saved.');
                }}
                className="px-4 py-1.5 rounded-full bg-[#22D3EE] text-[#05131A] text-xs font-extrabold cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeSheet === 'connector') {
    return (
      <div
        className="fixed inset-0 z-[70] bg-black/72 flex items-center justify-center p-4"
        onClick={() => onCloseSheet()}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[350px] rounded-2xl bg-[#221E32] border border-white/15 text-[#F8FAFC] p-5 shadow-2xl space-y-3 text-center"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold text-white">HIRAYA LIVE Connector</span>
            <button
              type="button"
              onClick={() => onCloseSheet()}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          <div className="mx-auto w-36 h-36 rounded-2xl bg-[#191627] border border-white/15 flex flex-col items-center justify-center gap-1.5">
            <QrCode size={68} className="text-[#22D3EE]" />
            <span className="text-[10px] font-bold text-[#9B95B0]">
              ID: {myAccount.bigoId || myAccount.username}
            </span>
          </div>
          <p className="text-xs text-[#B8B2CC] leading-relaxed">
            Open HIRAYA LIVE Connector on your PC or capture card, scan this code, or capture directly from this browser when you tap OK.
          </p>
          <button
            type="button"
            onClick={() => onCloseSheet()}
            className="w-full py-2.5 rounded-full bg-[#06B6D4] text-white text-xs font-extrabold cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[65] flex flex-col justify-end bg-black/55"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] mx-auto rounded-t-3xl bg-[#221E32] text-[#F8FAFC] border-t border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.55)] overflow-hidden pb-[max(0.9rem,env(safe-area-inset-bottom))]"
      >
        {/* 1. SEATS SHEET (Number of Seats) */}
        {activeSheet === 'seats' && (
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-7" />
              <h3 className="text-[15px] font-bold text-white">
                Number of Seats
              </h3>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div
              className={`grid gap-2.5 ${
                normalizedTabType === 'voice'
                  ? 'grid-cols-2 max-w-[260px] mx-auto'
                  : 'grid-cols-4'
              }`}
            >
              {(normalizedTabType === 'voice'
                ? AUDIO_LIVE_SEAT_PRESETS
                : MULTI_GUEST_STAGE_PRESETS
              ).map((preset) => {
                const selected = maxSeats === preset.guestSeats;
                return (
                  <button
                    key={preset.boxLabel}
                    type="button"
                    onClick={() => {
                      onChangeMaxSeats(preset.guestSeats);
                      if (
                        normalizedTabType === 'voice' &&
                        preset.boxLabel === 12
                      ) {
                        onChangeAudioLayout('audio_12_classic');
                      } else if (
                        normalizedTabType === 'voice' &&
                        preset.boxLabel === 9 &&
                        audioLayout === 'audio_12_classic'
                      ) {
                        onChangeAudioLayout('audio_9_standard');
                      }
                      onCloseSheet();
                    }}
                    className={`rounded-2xl border py-3 px-2 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#22D3EE] bg-[#22D3EE]/15 text-[#22D3EE]'
                        : 'border-white/10 bg-[#191627] text-[#E2DFF0] hover:border-white/25'
                    }`}
                  >
                    <Users
                      size={20}
                      className={selected ? 'text-[#22D3EE]' : 'text-[#9B95B0]'}
                    />
                    <span className="text-sm font-extrabold tabular-nums">
                      {preset.boxLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. ROOM THEME SHEET (5 TABS: Theme | Layout | Background | Mic Decor | Voice Waves) */}
        {activeSheet === 'theme' && (
          <div className="flex flex-col max-h-[62vh]">
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2 border-b border-white/10">
              <div className="w-7" />
              <h3 className="text-[15px] font-bold text-white">
                Room theme
              </h3>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* 5 Tabs */}
            <div className="flex items-center gap-1 px-3 border-b border-white/10 overflow-x-auto no-scrollbar">
              {(
                ['Theme', 'Layout', 'Background', 'Mic Decor', 'Voice Waves'] as const
              ).map((tab) => {
                const active = themeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setThemeTab(tab)}
                    className={`relative px-2.5 py-2.5 text-[12.5px] font-bold whitespace-nowrap cursor-pointer ${
                      active ? 'text-white' : 'text-[#9B95B0] hover:text-[#E2DFF0]'
                    }`}
                  >
                    {tab}
                    {active && (
                      <span className="absolute bottom-0 inset-x-3 h-[2.5px] rounded-full bg-[#C084FC]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-3.5 overflow-y-auto space-y-4">
              {themeTab === 'Theme' && (
                <div className="grid grid-cols-2 gap-3">
                  {ROOM_THEME_PRESETS.map((theme) => {
                    const selected = selectedThemeId === theme.id;
                    const hostAvatar =
                      myAccount.profilePicture || '/hiraya-emblem.svg';
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          onSelectTheme(theme.id);
                          setThemeDirty(true);
                          onShowToast?.('Save successful.');
                        }}
                        className="group text-left flex flex-col gap-1.5 cursor-pointer [contain:layout_style]"
                      >
                        <div
                          className={`relative h-28 w-full rounded-xl overflow-hidden border-2 bg-[#12062C] [contain:layout_paint] ${
                            selected
                              ? 'border-[#22D3EE]'
                              : 'border-white/15 group-hover:border-white/30'
                          }`}
                        >
                          <img
                            src={theme.thumbUrl}
                            alt={theme.label}
                            referrerPolicy="no-referrer"
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/20" />
                          {theme.badge && (
                            <span className="absolute top-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded bg-rose-500 text-[9px] font-extrabold text-white">
                              {theme.badge}
                            </span>
                          )}
                          {/* Dual split preview: Left = Mic Decor on scene | Right = Avatar + Spectrum Wave on scene */}
                          <div className="relative z-10 w-full h-full grid grid-cols-2">
                            <div className="h-full border-r border-white/25 bg-white/[0.06] flex items-center justify-center">
                              {theme.micDecorId === 'sofa' ? (
                                <Sofa size={20} className="text-white/90 drop-shadow" />
                              ) : theme.micDecorId === 'heart' ? (
                                <span className="relative inline-flex items-center justify-center">
                                  <Heart
                                    size={22}
                                    className="text-[#F472B6] fill-[#F472B6]/35 drop-shadow"
                                  />
                                  <Plus
                                    size={10}
                                    strokeWidth={2.5}
                                    className="absolute text-white"
                                  />
                                </span>
                              ) : theme.micDecorId === 'crown' ? (
                                <Crown size={20} className="text-[#FDE047] drop-shadow" />
                              ) : (
                                <span className="w-7 h-7 rounded-full bg-white/15 border border-white/25 flex items-center justify-center">
                                  <Plus size={15} className="text-white" />
                                </span>
                              )}
                            </div>
                            <div className="h-full bg-white/[0.04] flex items-center justify-center p-1">
                              <MicWaveAvatarRing
                                voiceWaveId={theme.voiceWaveId}
                                preview={false}
                                compact
                                staticPreview
                              >
                                <img
                                  src={hostAvatar}
                                  alt={theme.label}
                                  decoding="async"
                                  className="w-9 h-9 rounded-full object-cover"
                                />
                              </MicWaveAvatarRing>
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[12px] font-bold text-center truncate ${
                            selected ? 'text-[#22D3EE]' : 'text-[#E2DFF0]'
                          }`}
                        >
                          {theme.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {themeTab === 'Layout' && (
                <div className="space-y-3">
                  {normalizedTabType === 'voice' ? (
                    <div className="grid grid-cols-3 gap-2.5">
                      {(
                        [
                          { id: 'audio_9_standard', label: 'Classic 4+5', seats: 8 },
                          { id: 'audio_9_pyramid', label: 'Pyramid', seats: 8 },
                          { id: 'audio_9_circle', label: 'Stage Circle', seats: 8 },
                          { id: 'audio_12_classic', label: '12-Seat 6+6', seats: 11 },
                        ] as const
                      ).map((opt) => {
                        const selected = audioLayout === opt.id;
                        const activeBgImg = resolveBackdropThumbById(
                          selectedBackgroundId,
                          selectedThemeId
                        );
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onChangeAudioLayout(opt.id);
                              onChangeMaxSeats(opt.seats);
                              setThemeDirty(true);
                              onShowToast?.('Save successful.');
                            }}
                            className="flex flex-col items-center gap-1.5 cursor-pointer"
                          >
                            <div
                              className={`relative w-full h-28 rounded-xl overflow-hidden border-2 bg-[#0F172A] ${
                                selected ? 'border-[#22D3EE]' : 'border-white/15'
                              }`}
                            >
                              <img
                                src={activeBgImg}
                                alt={opt.label}
                                referrerPolicy="no-referrer"
                                decoding="async"
                                className="absolute inset-0 w-full h-full object-cover opacity-85"
                              />
                              <div className="relative z-10 w-full h-full bg-black/25 flex flex-col items-center justify-center gap-1.5 p-2">
                                <span className="w-6 h-6 rounded-full bg-[#22D3EE]/35 border border-[#22D3EE]" />
                                <div className="grid grid-cols-4 gap-1">
                                  {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                                    <span
                                      key={i}
                                      className="w-2.5 h-2.5 rounded-full bg-white/45"
                                    />
                                  ))}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-bold ${
                                selected ? 'text-[#22D3EE]' : 'text-[#E2DFF0]'
                              }`}
                            >
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 max-w-[300px]">
                      {(
                        [
                          { id: 'asymmetric', label: '1 + 3 Stage Split' },
                          { id: 'equal', label: '2 × 2 Equal Grid' },
                        ] as const
                      ).map((opt) => {
                        const selected = multiGuestLayout === opt.id;
                        const activeBgImg = resolveBackdropThumbById(
                          selectedBackgroundId,
                          selectedThemeId
                        );
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onChangeMultiGuestLayout(opt.id);
                              setThemeDirty(true);
                              onShowToast?.('Save successful.');
                            }}
                            className="flex flex-col items-center gap-1.5 cursor-pointer"
                          >
                            <div
                              className={`relative w-full h-32 rounded-xl overflow-hidden border-2 bg-[#110C22] ${
                                selected ? 'border-[#22D3EE]' : 'border-white/15'
                              }`}
                            >
                              <img
                                src={activeBgImg}
                                alt={opt.label}
                                referrerPolicy="no-referrer"
                                decoding="async"
                                className="absolute inset-0 w-full h-full object-cover opacity-85"
                              />
                              {opt.id === 'asymmetric' ? (
                                <div className="relative z-10 w-full h-full grid grid-cols-4 grid-rows-3">
                                  <div className="col-span-3 row-span-3 bg-white/15 border-r border-white/25 flex items-center justify-center text-[10px] font-bold text-white">
                                    Host
                                  </div>
                                  <div className="bg-white/10 border-b border-white/20 flex items-center justify-center text-[9px] text-white">
                                    +
                                  </div>
                                  <div className="bg-white/10 border-b border-white/20 flex items-center justify-center text-[9px] text-white">
                                    +
                                  </div>
                                  <div className="bg-white/10 flex items-center justify-center text-[9px] text-white">
                                    +
                                  </div>
                                </div>
                              ) : (
                                <div className="relative z-10 w-full h-full grid grid-cols-2 grid-rows-2">
                                  <div className="bg-white/15 border-r border-b border-white/25 flex items-center justify-center text-[10px] font-bold text-white">
                                    Host
                                  </div>
                                  <div className="bg-white/10 border-b border-white/25 flex items-center justify-center text-[9px] text-white">
                                    +
                                  </div>
                                  <div className="bg-white/10 border-r border-white/25 flex items-center justify-center text-[9px] text-white">
                                    +
                                  </div>
                                  <div className="bg-white/10 flex items-center justify-center text-[9px] text-white">
                                    +
                                  </div>
                                </div>
                              )}
                            </div>
                            <span
                              className={`text-xs font-bold ${
                                selected ? 'text-[#22D3EE]' : 'text-[#E2DFF0]'
                              }`}
                            >
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {themeTab === 'Background' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#9B95B0]">
                        Common
                      </span>
                      {roomCoverUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveCustomCover();
                            setThemeDirty(true);
                            onShowToast?.('Save successful.');
                          }}
                          className="text-[11px] font-semibold text-rose-400 flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={11} />
                          <span>Remove custom</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <button
                        type="button"
                        disabled={uploadingCover}
                        onClick={() => coverInputRef.current?.click()}
                        className="flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <div className="relative w-full aspect-[3/4] rounded-xl border border-white/15 bg-[#191627] hover:border-[#22D3EE] flex flex-col items-center justify-center text-[#E2DFF0]">
                          <span className="absolute top-1.5 left-1.5 text-amber-400">
                            <Sparkles size={12} />
                          </span>
                          {uploadingCover ? (
                            <Loader2 size={18} className="animate-spin text-[#22D3EE]" />
                          ) : (
                            <Plus size={20} className="text-[#9B95B0]" />
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-[#E2DFF0] truncate max-w-full">
                          customize
                        </span>
                      </button>

                      {STAGE_BACKDROPS.filter((b) => b.group === 'common').map(
                        (bg) => {
                          const selected =
                            selectedBackgroundId === bg.id && !roomCoverUrl;
                          return (
                            <button
                              key={bg.id}
                              type="button"
                              onClick={() => {
                                onSelectBackdrop(bg.id);
                                setThemeDirty(true);
                                onShowToast?.('Save successful.');
                              }}
                              className="flex flex-col items-center gap-1 cursor-pointer text-center"
                            >
                              <div
                                style={{ background: bg.previewSwatch }}
                                className={`relative w-full aspect-[3/4] rounded-xl overflow-hidden border-2 transition-colors [contain:layout_paint] ${
                                  selected
                                    ? 'border-[#22D3EE] shadow-[0_0_0_2px_rgba(34,211,238,0.2)]'
                                    : 'border-transparent hover:border-white/30'
                                }`}
                              >
                                <img
                                  src={bg.thumbUrl}
                                  alt={bg.label}
                                  referrerPolicy="no-referrer"
                                  decoding="async"
                                  className="w-full h-full object-cover"
                                />
                                {selected && (
                                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#22D3EE] text-[#05131A] flex items-center justify-center shadow">
                                    <Check size={10} />
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[11px] font-bold truncate max-w-full ${
                                  selected ? 'text-[#22D3EE]' : 'text-[#E2DFF0]'
                                }`}
                              >
                                {bg.label}
                              </span>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[#9B95B0] block">
                      Style
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {STAGE_BACKDROPS.filter((b) => b.group === 'style').map(
                        (bg) => {
                          const selected =
                            selectedBackgroundId === bg.id && !roomCoverUrl;
                          return (
                            <button
                              key={bg.id}
                              type="button"
                              onClick={() => {
                                onSelectBackdrop(bg.id);
                                setThemeDirty(true);
                                onShowToast?.('Save successful.');
                              }}
                              className="flex flex-col items-center gap-1 cursor-pointer text-center"
                            >
                              <div
                                style={{ background: bg.previewSwatch }}
                                className={`relative w-full aspect-[3/4] rounded-xl overflow-hidden border-2 transition-colors [contain:layout_paint] ${
                                  selected
                                    ? 'border-[#22D3EE] shadow-[0_0_0_2px_rgba(34,211,238,0.2)]'
                                    : 'border-transparent hover:border-white/30'
                                }`}
                              >
                                <img
                                  src={bg.thumbUrl}
                                  alt={bg.label}
                                  referrerPolicy="no-referrer"
                                  decoding="async"
                                  className="w-full h-full object-cover"
                                />
                                {selected && (
                                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#22D3EE] text-[#05131A] flex items-center justify-center shadow">
                                    <Check size={10} />
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[11px] font-bold truncate max-w-full ${
                                  selected ? 'text-[#22D3EE]' : 'text-[#E2DFF0]'
                                }`}
                              >
                                {bg.label}
                              </span>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>
              )}

              {themeTab === 'Mic Decor' && (
                <div className="grid grid-cols-3 gap-2.5">
                  {MIC_DECOR_PRESETS.map((dec) => {
                    const selected = micDecorId === dec.id;
                    const bgImg = resolveBackdropThumbById(dec.previewBgId);
                    return (
                      <button
                        key={dec.id}
                        type="button"
                        onClick={() => {
                          onChangeMicDecor(dec.id);
                          setThemeDirty(true);
                          onShowToast?.('Save successful.');
                        }}
                        className="flex flex-col items-center gap-1.5 cursor-pointer [contain:layout_style]"
                      >
                        <div
                          className={`relative w-full aspect-[3/4] rounded-xl overflow-hidden border-2 bg-[#150E2C] flex items-center justify-center [contain:layout_paint] ${
                            selected ? 'border-[#22D3EE]' : 'border-white/15'
                          }`}
                        >
                          <img
                            src={bgImg}
                            alt={dec.label}
                            referrerPolicy="no-referrer"
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-cover opacity-90"
                          />
                          <div className="relative z-10 w-14 h-16 rounded-xl bg-black/35 border border-white/25 flex items-center justify-center">
                            {dec.id === 'plus' && (
                              <span className="w-8 h-8 rounded-full bg-white/15 border border-white/25 flex items-center justify-center">
                                <Plus size={18} className="text-white" />
                              </span>
                            )}
                            {dec.id === 'sofa' && (
                              <Sofa size={22} className="text-white drop-shadow" />
                            )}
                            {dec.id === 'heart' && (
                              <span className="relative inline-flex items-center justify-center">
                                <Heart
                                  size={24}
                                  className="text-[#F472B6] fill-[#F472B6]/35 drop-shadow"
                                />
                                <Plus
                                  size={10}
                                  strokeWidth={2.5}
                                  className="absolute text-white"
                                />
                              </span>
                            )}
                            {dec.id === 'crown' && (
                              <Crown size={22} className="text-[#FACC15] drop-shadow" />
                            )}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-bold text-center ${
                            selected ? 'text-[#22D3EE]' : 'text-[#E2DFF0]'
                          }`}
                        >
                          {dec.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {themeTab === 'Voice Waves' && (
                <div className="grid grid-cols-4 gap-2">
                  {VOICE_WAVE_PRESETS.map((wave) => {
                    const selected = voiceWaveId === wave.id;
                    const bgImg = resolveBackdropThumbById(wave.previewBgId);
                    const hostAvatar =
                      myAccount.profilePicture || '/hiraya-emblem.svg';
                    return (
                      <button
                        key={wave.id}
                        type="button"
                        onClick={() => {
                          onChangeVoiceWave(wave.id);
                          setThemeDirty(true);
                          onShowToast?.('Save successful.');
                        }}
                        className="flex flex-col items-center gap-1 cursor-pointer [contain:layout_style]"
                      >
                        <div
                          className={`relative w-full aspect-[3/4] rounded-xl overflow-hidden border-2 bg-[#110C22] flex items-center justify-center [contain:layout_paint] ${
                            selected
                              ? 'border-[#22D3EE] shadow-[0_0_0_2px_rgba(34,211,238,0.2)]'
                              : 'border-white/15 hover:border-white/30'
                          }`}
                        >
                          <img
                            src={bgImg}
                            alt={wave.label}
                            referrerPolicy="no-referrer"
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-cover opacity-90"
                          />
                          <div className="relative z-10 flex items-center justify-center">
                            {wave.id === 'none' ? (
                              <div className="w-10 h-10 rounded-full bg-black/35 border border-white/30 flex items-center justify-center">
                                <AudioLines size={16} className="text-white/80" />
                              </div>
                            ) : (
                              <MicWaveAvatarRing
                                voiceWaveId={wave.id}
                                speaking={selected}
                                preview={selected}
                                level={selected ? 2 : 0}
                                compact
                                staticPreview={!selected}
                              >
                                <img
                                  src={hostAvatar}
                                  alt={wave.label}
                                  decoding="async"
                                  className="w-9 h-9 rounded-full object-cover"
                                />
                              </MicWaveAvatarRing>
                            )}
                          </div>
                        </div>
                        <span
                          className={`text-[10.5px] font-bold truncate max-w-full ${
                            selected ? 'text-[#22D3EE]' : 'text-[#E2DFF0]'
                          }`}
                        >
                          {wave.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. BEAUTY SHEET (Presets | Beauty | Make up | Filter) */}
        {(activeSheet === 'beauty' || activeSheet === 'filter') && (
          <div className="p-3.5 space-y-3">
            {/* Top Slider Bar */}
            <div className="flex items-center gap-2.5 px-1">
              <button
                type="button"
                onClick={() => {
                  onResetBeauty();
                  setSelectedMakeupId('none');
                  onChangeColorFilter({ id: 'none', intensity: 0 });
                }}
                aria-label="Reset beauty"
                className="w-7 h-7 rounded-full bg-white/10 text-white/80 flex items-center justify-center cursor-pointer shrink-0"
              >
                <RotateCcw size={13} />
              </button>

              {beautyTab === 'Filter' ? (
                <>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={colorFilter.intensity}
                    aria-label="Filter intensity"
                    onChange={(e) =>
                      onChangeColorFilter({
                        id: colorFilter.id === 'none' ? 'glow' : colorFilter.id,
                        intensity: Number(e.target.value),
                      })
                    }
                    className="flex-1 h-1 accent-[#22D3EE] cursor-pointer"
                  />
                  <span className="w-9 text-right text-xs font-bold tabular-nums text-[#22D3EE]">
                    {colorFilter.intensity}
                  </span>
                </>
              ) : (
                <>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={beautyDraft.values[activeBeautyTool]}
                    aria-label="Beauty adjustment"
                    onChange={(e) =>
                      onChangeBeautyDraft(
                        {
                          ...beautyDraft,
                          enabled: true,
                          activePreset: null,
                          values: {
                            ...beautyDraft.values,
                            [activeBeautyTool]: Number(e.target.value),
                          },
                        },
                        true
                      )
                    }
                    className="flex-1 h-1 accent-[#22D3EE] cursor-pointer"
                  />
                  <span className="w-9 text-right text-xs font-bold tabular-nums text-[#22D3EE]">
                    {beautyDraft.values[activeBeautyTool]}
                  </span>
                </>
              )}

              <button
                type="button"
                onClick={() =>
                  onChangeBeforeAfterMode(
                    beforeAfterMode === 'split' ? 'off' : 'split'
                  )
                }
                aria-label="Compare Before and After"
                className={`px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                  beforeAfterMode === 'split'
                    ? 'bg-[#22D3EE] text-[#05131A]'
                    : 'bg-white/10 text-white/80'
                }`}
              >
                <Columns2 size={11} />
                <span>{landmarkerStatus === 'ready' ? 'AI' : 'Split'}</span>
              </button>
            </div>

            {/* Active Beauty Sub-panel */}
            {beautyTab === 'Presets' && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {BEAUTY_PRESETS.map((preset) => {
                  const active =
                    beautyDraft.enabled && beautyDraft.activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        const cfg = createBeautyConfig(preset.id);
                        onChangeBeautyDraft(cfg, true);
                      }}
                      className={`shrink-0 w-20 rounded-xl p-2 border text-center cursor-pointer bg-gradient-to-br ${preset.accent} ${
                        active ? 'border-[#22D3EE]' : 'border-white/15'
                      }`}
                    >
                      <div className="w-10 h-10 mx-auto rounded-full bg-white/15 flex items-center justify-center mb-1">
                        <Sparkles size={15} className="text-white" />
                      </div>
                      <span className="text-[10.5px] font-semibold block truncate">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {beautyTab === 'Beauty' && (
              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {/* On/Off toggle switch on left matching video */}
                <button
                  type="button"
                  onClick={() =>
                    onChangeBeautyDraft(
                      { ...beautyDraft, enabled: !beautyDraft.enabled },
                      true
                    )
                  }
                  className="shrink-0 flex flex-col items-center gap-1.5 px-2 py-1 cursor-pointer"
                >
                  <span
                    className={`w-10 h-5.5 rounded-full p-0.5 flex items-center transition-colors ${
                      beautyDraft.enabled ? 'bg-[#22D3EE] justify-end' : 'bg-white/25 justify-start'
                    }`}
                  >
                    <span className="w-4.5 h-4.5 rounded-full bg-white shadow" />
                  </span>
                  <span className="text-[10px] font-semibold text-white/80">
                    {beautyDraft.enabled ? 'On' : 'Off'}
                  </span>
                </button>

                {BEAUTY_TOOL_ICONS.map((tool) => {
                  const selected = tool.controlKey === activeBeautyTool;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        if (tool.id === 'reset') {
                          onResetBeauty();
                        } else if (tool.controlKey) {
                          setActiveBeautyTool(tool.controlKey);
                          if (!beautyDraft.enabled) {
                            onChangeBeautyDraft({ ...beautyDraft, enabled: true }, true);
                          }
                        }
                      }}
                      className="shrink-0 flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center border ${
                          selected
                            ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-[#22D3EE]'
                            : 'bg-white/10 border-white/10 text-white/80'
                        }`}
                      >
                        <Wand2 size={16} />
                      </span>
                      <span className="text-[10px] font-medium text-white/75 whitespace-nowrap">
                        {tool.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {beautyTab === 'Make up' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar px-1">
                  {MAKEUP_SUBTABS.map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setMakeupSubTab(sub)}
                      className={`text-[11.5px] font-semibold whitespace-nowrap cursor-pointer ${
                        makeupSubTab === sub ? 'text-white' : 'text-white/45'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMakeupId('none');
                      onChangeBeautyDraft(
                        {
                          ...beautyDraft,
                          values: {
                            ...beautyDraft.values,
                            foundation: 0,
                            blush: 0,
                            eyeliner: 0,
                            eyeshadow: 0,
                            lipstick: 0,
                            naturalMakeup: 0,
                            glamourMakeup: 0,
                          },
                        },
                        true
                      );
                    }}
                    className={`shrink-0 w-16 flex flex-col items-center gap-1 cursor-pointer ${
                      selectedMakeupId === 'none' ? 'text-[#22D3EE]' : 'text-white/75'
                    }`}
                  >
                    <span className="w-14 h-16 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-lg">
                      Ø
                    </span>
                    <span className="text-[10px] truncate w-full text-center">
                      Reset
                    </span>
                  </button>

                  {MAKEUP_LOOK_PRESETS.filter(
                    (m) => makeupSubTab === 'Favorites' || m.subTab === makeupSubTab
                  ).map((look) => {
                    const selected = selectedMakeupId === look.id;
                    return (
                      <button
                        key={look.id}
                        type="button"
                        onClick={() => {
                          setSelectedMakeupId(look.id);
                          onChangeBeautyDraft(
                            {
                              enabled: true,
                              activePreset: null,
                              values: {
                                ...beautyDraft.values,
                                ...look.values,
                              },
                            },
                            true
                          );
                        }}
                        className="shrink-0 w-16 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <div
                          style={{ background: look.swatch }}
                          className={`w-14 h-16 rounded-xl border-2 flex items-end justify-center p-1 ${
                            selected ? 'border-[#22D3EE]' : 'border-transparent'
                          }`}
                        >
                          <img
                            src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                            alt=""
                            className="w-9 h-9 rounded-full object-cover border border-white/50"
                          />
                        </div>
                        <span
                          className={`text-[10px] truncate w-full text-center ${
                            selected ? 'text-[#22D3EE] font-bold' : 'text-white/75'
                          }`}
                        >
                          {look.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {beautyTab === 'Filter' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-4 px-1">
                  {FILTER_SUBTABS.map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setFilterSubTab(sub)}
                      className={`text-[11.5px] font-semibold cursor-pointer ${
                        filterSubTab === sub ? 'text-white' : 'text-white/45'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  <button
                    type="button"
                    onClick={() => onChangeColorFilter({ id: 'none', intensity: 0 })}
                    className="shrink-0 w-16 flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span
                      className={`w-14 h-16 rounded-xl bg-white/10 border-2 flex items-center justify-center text-lg ${
                        colorFilter.id === 'none'
                          ? 'border-[#22D3EE] text-[#22D3EE]'
                          : 'border-white/15 text-white/70'
                      }`}
                    >
                      Ø
                    </span>
                    <span className="text-[10px] text-white/75">Off</span>
                  </button>

                  {VIDEO_FILTER_CARDS.filter(
                    (c) => filterSubTab === 'Portrait' || c.subTab === filterSubTab
                  ).map((card, idx) => {
                    const selected = colorFilter.id === card.presetId;
                    return (
                      <button
                        key={`${card.presetId}-${idx}`}
                        type="button"
                        onClick={() =>
                          onChangeColorFilter({
                            id: card.presetId,
                            intensity: colorFilter.intensity || 75,
                          })
                        }
                        className="shrink-0 w-16 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <div
                          style={{ background: card.swatch }}
                          className={`w-14 h-16 rounded-xl border-2 overflow-hidden relative ${
                            selected ? 'border-[#22D3EE]' : 'border-transparent'
                          }`}
                        >
                          <img
                            src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                            alt=""
                            className="w-full h-full object-cover opacity-80 mix-blend-luminosity"
                          />
                        </div>
                        <span
                          className={`text-[10px] truncate w-full text-center ${
                            selected ? 'text-[#22D3EE] font-bold' : 'text-white/75'
                          }`}
                        >
                          {card.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bottom 4 Beauty Tabs matching video */}
            <div className="flex items-center justify-around pt-2 border-t border-white/10">
              {(['Presets', 'Beauty', 'Make up', 'Filter'] as const).map((tab) => {
                const active = beautyTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setBeautyTab(tab)}
                    className={`relative pb-1.5 text-xs font-bold cursor-pointer ${
                      active ? 'text-white' : 'text-white/50'
                    }`}
                  >
                    {tab}
                    {active && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full bg-[#22D3EE]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. MAGIC SHEET (Mask | Background) */}
        {(activeSheet === 'magic' || activeSheet === 'effects' || activeSheet === 'sticker') && (
          <div className="p-3.5 space-y-3">
            {/* Top Tabs: Mask | Background */}
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-5">
                {(['Mask', 'Background'] as const).map((tab) => {
                  const active = magicTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setMagicTab(tab)}
                      className={`relative pb-1 text-xs font-bold cursor-pointer ${
                        active ? 'text-white' : 'text-white/50'
                      }`}
                    >
                      {tab}
                      {active && (
                        <span className="absolute -bottom-2 inset-x-0 h-0.5 rounded-full bg-[#22D3EE]" />
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 text-white/80 flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {magicTab === 'Mask' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
                  {MASK_SUBTABS.map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setMaskSubTab(sub)}
                      className={`text-[11.5px] font-semibold whitespace-nowrap cursor-pointer ${
                        maskSubTab === sub ? 'text-white' : 'text-white/45'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-5 gap-2 max-h-40 overflow-y-auto pr-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeStickerConfig({ enabled: false, id: null, intensity: 85 });
                      onChangeEffectConfig({ enabled: false, id: 'none', intensity: 60 });
                    }}
                    className={`aspect-square rounded-xl bg-white/10 border flex items-center justify-center text-base cursor-pointer ${
                      !stickerConfig.enabled && !effectConfig.enabled
                        ? 'border-[#22D3EE] text-[#22D3EE]'
                        : 'border-white/10 text-white/70'
                    }`}
                  >
                    Ø
                  </button>

                  {LIVE_STICKERS_CATALOG.filter((st) => {
                    if (maskSubTab === 'Favorites') return true;
                    if (maskSubTab === 'Hot') return THREE_D_STICKER_ID_SET.has(st.id);
                    if (maskSubTab === 'Accessory') return st.placement === 'forehead' || st.category === 'funny';
                    if (maskSubTab === 'Love') return st.category === 'love' || st.category === 'hearts';
                    return !st.faceTracked || st.category === 'cute';
                  }).map((st) => {
                    const selected = stickerConfig.enabled && stickerConfig.id === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          onChangeStickerConfig({
                            enabled: true,
                            id: st.id,
                            intensity: stickerConfig.intensity ?? 85,
                          })
                        }
                        title={st.label}
                        className={`aspect-square rounded-xl bg-white/10 border flex flex-col items-center justify-center gap-0.5 p-1 cursor-pointer ${
                          selected
                            ? 'border-[#22D3EE] bg-[#22D3EE]/15'
                            : 'border-white/10 hover:border-white/25'
                        }`}
                      >
                        <span className="text-xl leading-none">{st.emoji}</span>
                        <span className="text-[8.5px] text-white/75 truncate w-full text-center">
                          {st.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}

                  {STAGE_EFFECTS_CATALOG.filter((ef) => ef.id !== 'none').slice(0, 6).map((ef) => {
                    const selected = effectConfig.enabled && effectConfig.id === ef.id;
                    return (
                      <button
                        key={ef.id}
                        type="button"
                        onClick={() =>
                          onChangeEffectConfig({
                            enabled: true,
                            id: ef.id as EffectCategoryId,
                            intensity: effectConfig.intensity || 65,
                          })
                        }
                        title={ef.label}
                        className={`aspect-square rounded-xl bg-white/10 border flex flex-col items-center justify-center gap-0.5 p-1 cursor-pointer ${
                          selected
                            ? 'border-[#22D3EE] bg-[#22D3EE]/15'
                            : 'border-white/10 hover:border-white/25'
                        }`}
                      >
                        <Sparkles size={17} style={{ color: ef.accentColor }} />
                        <span className="text-[8.5px] text-white/75 truncate w-full text-center">
                          {ef.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(['none', 'blur', 'image'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        onChangeCameraBackground({
                          ...cameraBackground,
                          mode: m,
                          presetId:
                            m === 'image'
                              ? cameraBackground.presetId || CAMERA_BACKGROUND_PRESETS[0].id
                              : cameraBackground.presetId,
                        })
                      }
                      className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        cameraBackground.mode === m
                          ? 'border-[#22D3EE] bg-[#22D3EE]/15 text-[#22D3EE]'
                          : 'border-white/15 bg-white/5 text-white/75'
                      }`}
                    >
                      {m === 'none' ? 'Off' : m === 'blur' ? 'Bokeh Blur' : 'AI Scene'}
                    </button>
                  ))}
                </div>

                {cameraBackground.mode === 'blur' && (
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-white/70">Blur</span>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={cameraBackground.blurIntensity}
                      onChange={(e) =>
                        onChangeCameraBackground({
                          ...cameraBackground,
                          blurIntensity: Number(e.target.value),
                        })
                      }
                      className="flex-1 accent-[#22D3EE]"
                    />
                    <span className="text-xs font-bold tabular-nums text-[#22D3EE]">
                      {cameraBackground.blurIntensity}%
                    </span>
                  </div>
                )}

                {cameraBackground.mode === 'image' && (
                  <div className="grid grid-cols-3 gap-2">
                    {CAMERA_BACKGROUND_PRESETS.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() =>
                          onChangeCameraBackground({
                            ...cameraBackground,
                            mode: 'image',
                            presetId: sc.id,
                            customImageUrl: '',
                          })
                        }
                        style={{ background: sc.swatch }}
                        className={`h-16 rounded-xl p-2 flex items-end text-[10px] font-bold text-white border-2 cursor-pointer ${
                          cameraBackground.presetId === sc.id
                            ? 'border-[#22D3EE]'
                            : 'border-transparent'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 5. SETTINGS SHEET (Flip, Mirror, Fill Light, Mixer, Share, Blocked Words, Events, Creator Center, Access) */}
        {activeSheet === 'settings' && (
          <div className="p-4 space-y-1 max-h-[65vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-[15px] font-bold text-white">Settings</h3>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {normalizedTabType !== 'voice' && (
              <>
                <div className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3 text-sm font-medium text-[#E2DFF0]">
                    <SwitchCamera size={18} className="text-[#9B95B0]" />
                    <span>Flip</span>
                  </div>
                  <button
                    type="button"
                    onClick={onFlipCamera}
                    className="w-11 h-6 rounded-full bg-white/20 p-0.5 flex items-center justify-start cursor-pointer"
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow" />
                  </button>
                </div>

                <div className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3 text-sm font-medium text-[#E2DFF0]">
                    <FlipHorizontal size={18} className="text-[#9B95B0]" />
                    <span>Mirror</span>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleMirrorCamera}
                    aria-label="Toggle Mirror"
                    className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                      mirrorCamera
                        ? 'bg-[#06B6D4] justify-end'
                        : 'bg-white/20 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onChangeFillLight(
                      fillLight === 'off'
                        ? 'soft'
                        : fillLight === 'soft'
                          ? 'warm'
                          : 'off'
                    )
                  }
                  className="w-full flex items-center justify-between py-2.5 cursor-pointer"
                >
                  <div className="flex items-center gap-3 text-sm font-medium text-[#E2DFF0]">
                    <Sun size={18} className="text-[#9B95B0]" />
                    <span>Fill Light</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#9B95B0]">
                    <span className="capitalize">{fillLight}</span>
                    <ChevronRight size={15} />
                  </div>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onOpenSheet('mixer')}
              className="w-full flex items-center justify-between py-2.5 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-sm font-medium text-[#E2DFF0]">
                <SlidersHorizontal size={18} className="text-[#9B95B0]" />
                <span>Mixer</span>
              </div>
              <ChevronRight size={15} className="text-[#9B95B0]" />
            </button>

            <button
              type="button"
              onClick={onShareSetup}
              className="w-full flex items-center justify-between py-2.5 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-sm font-medium text-[#E2DFF0]">
                <Share2 size={18} className="text-[#9B95B0]" />
                <span>Share</span>
              </div>
              <ChevronRight size={15} className="text-[#9B95B0]" />
            </button>

            <button
              type="button"
              onClick={() => onOpenSheet('blocked_words')}
              className="w-full flex items-center justify-between py-2.5 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-sm font-medium text-[#E2DFF0]">
                <Ban size={18} className="text-[#9B95B0]" />
                <span>Blocked Words</span>
              </div>
              <div className="flex items-center gap-1 text-xs font-semibold text-[#9B95B0]">
                <span>{blockedWords.length}</span>
                <ChevronRight size={15} />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenSheet('events')}
              className="w-full flex items-center justify-between py-2.5 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-sm font-medium text-[#E2DFF0]">
                <CalendarDays size={18} className="text-[#9B95B0]" />
                <span>Events</span>
              </div>
              <ChevronRight size={15} className="text-[#9B95B0]" />
            </button>

            <button
              type="button"
              onClick={() => onOpenSheet('creator_center')}
              className="w-full flex items-center justify-between py-2.5 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-sm font-medium text-[#E2DFF0]">
                <Trophy size={18} className="text-[#9B95B0]" />
                <span>Creator Center</span>
              </div>
              <ChevronRight size={15} className="text-[#9B95B0]" />
            </button>

            {/* HIRAYA Room Privacy & Leadership Only Controls */}
            <div className="pt-2 mt-2 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#9B95B0]">
                  Seat Access
                </span>
                <div className="inline-flex rounded-full bg-[#191627] border border-white/10 p-0.5">
                  {(['public', 'private'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeAccessMode(m)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                        accessMode === m
                          ? 'bg-[#06B6D4] text-white'
                          : 'text-[#B8B2CC]'
                      }`}
                    >
                      {m === 'public' ? <Globe size={11} /> : <Lock size={11} />}
                      <span className="capitalize">{m}</span>
                    </button>
                  ))}
                </div>
              </div>

              {isAdmin && (
                <label className="flex items-center justify-between py-1 text-xs font-semibold text-[#E2DFF0] cursor-pointer">
                  <span>Leadership Only Room</span>
                  <input
                    type="checkbox"
                    checked={restricted}
                    onChange={(e) => onChangeRestricted(e.target.checked)}
                    className="accent-[#06B6D4]"
                  />
                </label>
              )}
            </div>
          </div>
        )}

        {/* 6. MIXER / MUSIC */}
        {(activeSheet === 'mixer' || activeSheet === 'music') && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-white">Audio Mixer</h3>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {VOICE_MUSIC_TRACKS.map((tr) => {
                const active = musicTrackId === tr.id && musicOn;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => {
                      onSelectMusicTrack(tr.id);
                      if (!musicOn) onToggleMusic();
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      active
                        ? 'bg-[#06B6D4] border-[#06B6D4] text-white'
                        : 'bg-[#191627] border-white/10 text-[#E2DFF0]'
                    }`}
                  >
                    {tr.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-[#191627] border border-white/10 px-3 py-2.5">
              <button
                type="button"
                onClick={onToggleMusic}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#06B6D4] text-xs font-bold text-white cursor-pointer"
              >
                {musicOn ? <Pause size={12} /> : <Play size={12} />}
                <span>{musicOn ? 'Pause' : 'Play'}</span>
              </button>
              <Volume2 size={15} className="text-[#9B95B0]" />
              <input
                type="range"
                min={5}
                max={100}
                value={musicVolume}
                onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
                className="flex-1 accent-[#06B6D4]"
              />
              <span className="text-xs font-bold tabular-nums text-[#E2DFF0] w-9 text-right">
                {musicVolume}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#B8B2CC] pt-1">
              <div className="flex items-center gap-2 flex-1">
                <Mic size={14} className="text-emerald-400" />
                <span>Mic Input</span>
                <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-[width] duration-75"
                    style={{ width: `${Math.max(8, previewMicLevel)}%` }}
                  />
                </div>
              </div>
              {onRetryPreview && (
                <button
                  type="button"
                  onClick={onRetryPreview}
                  className="text-xs font-bold text-[#22D3EE] cursor-pointer"
                >
                  Refresh Mic
                </button>
              )}
            </div>
          </div>
        )}

        {/* 7. BLOCKED WORDS */}
        {activeSheet === 'blocked_words' && (
          <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-white">
                Blocked Words ({blockedWords.length})
              </h3>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_blocked_word"
                maxLength={32}
                value={newBlockedWord}
                onChange={(e) => setNewBlockedWord(e.target.value)}
                placeholder="Add keyword to block in room chat..."
                className="flex-1 px-3 py-2 rounded-xl bg-[#191627] border border-white/15 text-xs text-white placeholder-[#6F6887] focus:outline-none focus:border-[#22D3EE]"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = newBlockedWord.trim().toLowerCase();
                  if (!clean || blockedWords.includes(clean)) return;
                  onChangeBlockedWords([...blockedWords, clean]);
                  setNewBlockedWord('');
                }}
                className="px-4 py-2 rounded-xl bg-[#06B6D4] text-white text-xs font-bold cursor-pointer"
              >
                Add
              </button>
            </div>
            {blockedWords.length === 0 ? (
              <p className="text-xs text-[#9B95B0] text-center py-4">
                No blocked words added yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {blockedWords.map((w) => (
                  <span
                    key={w}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#191627] border border-white/10 text-xs font-semibold text-[#E2DFF0]"
                  >
                    <span>{w}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeBlockedWords(blockedWords.filter((x) => x !== w))
                      }
                      className="text-[#9B95B0] hover:text-rose-400 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 8. EVENTS PICKER */}
        {activeSheet === 'events' && (
          <div className="p-4 space-y-2.5 max-h-[60vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-white">
                Live Events
              </h3>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onChangeRoomEventTitle('');
                onCloseSheet();
              }}
              className={`w-full flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer ${
                !roomEventTitle
                  ? 'border-[#22D3EE] bg-[#22D3EE]/15'
                  : 'border-white/10 bg-[#191627]'
              }`}
            >
              <span className="text-xs font-bold text-white">
                Default Showcase (No specific event)
              </span>
              {!roomEventTitle && <Check size={14} className="text-[#22D3EE]" />}
            </button>
            {events
              .filter((ev) => ev.active)
              .map((ev) => {
                const selected = roomEventTitle === ev.title;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      onChangeRoomEventTitle(ev.title);
                      onCloseSheet();
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer ${
                      selected
                        ? 'border-[#22D3EE] bg-[#22D3EE]/15'
                        : 'border-white/10 bg-[#191627]'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-white truncate">
                        {ev.title}
                      </p>
                      <p className="text-[11px] text-[#9B95B0] truncate">
                        {ev.rewardHighlight || ev.subtitle}
                      </p>
                    </div>
                    {selected && (
                      <Check size={14} className="text-[#22D3EE] shrink-0" />
                    )}
                  </button>
                );
              })}
          </div>
        )}

        {/* 9. CREATOR CENTER */}
        {activeSheet === 'creator_center' && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-white">
                Creator Center
              </h3>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#191627] border border-white/10 p-2.5 text-center">
                <p className="text-[10px] font-semibold text-[#9B95B0]">Diamonds</p>
                <p className="text-sm font-extrabold text-white tabular-nums mt-0.5">
                  {(wallet?.diamondBalance ?? 0).toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-[#191627] border border-white/10 p-2.5 text-center">
                <p className="text-[10px] font-semibold text-[#9B95B0]">Earnings</p>
                <p className="text-sm font-extrabold text-emerald-400 tabular-nums mt-0.5">
                  {(wallet?.earningsDiamonds ?? 0).toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-[#191627] border border-white/10 p-2.5 text-center">
                <p className="text-[10px] font-semibold text-[#9B95B0]">Level</p>
                <p className="text-sm font-extrabold text-[#C084FC] tabular-nums mt-0.5">
                  Lv.{myAccount.userLevel ?? 1}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-cyan-500/15 border border-cyan-400/25 p-3 flex items-start gap-2.5 text-xs text-[#E2DFF0]">
              <BookOpen size={15} className="text-cyan-300 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Keep titles descriptive, turn on Fill Light in low light, and invite regular viewers into guest seats to boost room activity &amp; gift missions.
              </p>
            </div>
          </div>
        )}

        {/* 10. CHOOSE GAMES PICKER */}
        {activeSheet === 'games' && (
          <div className="p-4 space-y-3 max-h-[62vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-white">
                Choose Game
              </h3>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {GAME_CATALOG.map((g) => {
                const selected = selectedGame === g.name;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onSelectGame(g.name);
                      onCloseSheet();
                    }}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer ${
                      selected
                        ? 'border-[#22D3EE] bg-[#22D3EE]/15'
                        : 'border-white/10 bg-[#191627] hover:border-white/25'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: g.accent }}
                      className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
                    >
                      <Gamepad2 size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {g.name}
                      </p>
                      <p className="text-[10px] text-[#9B95B0]">{g.genre}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 11. INVITE GUEST TO SEAT */}
        {activeSheet === 'invite' && (
          <div className="p-4 space-y-2.5 max-h-[60vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                Invite Guest · Seat {activeInviteSlot + 1}
              </h3>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {Array.from({ length: Math.max(1, maxSeats) }, (_, slotIdx) => {
                const assigned = invitedGuestUids[slotIdx];
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    onClick={() => onChangeInviteSlot(slotIdx)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                      activeInviteSlot === slotIdx
                        ? 'border-[#22D3EE] bg-[#22D3EE]/20 text-[#22D3EE]'
                        : 'border-white/15 bg-white/5 text-white/70'
                    }`}
                  >
                    Seat {slotIdx + 1} {assigned ? '✓' : ''}
                  </button>
                );
              })}
            </div>
            <div className="relative">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/45"
              />
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                enterKeyHint="search"
                name="hiraya_invite_search"
                value={inviteSearch}
                onChange={(e) => onChangeInviteSearch(e.target.value)}
                placeholder="Search HIRAYA member to invite..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs text-white focus:outline-none focus:border-[#22D3EE]"
              />
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {invitableMembers.length === 0 ? (
                <p className="text-xs text-white/50 text-center py-4">
                  No matching members found.
                </p>
              ) : (
                invitableMembers.map((m) => {
                  const assignedSlot = invitedGuestUids
                    .slice(0, maxSeats)
                    .findIndex((u) => u === m.uid);
                  const isThisSlot = assignedSlot === activeInviteSlot;
                  return (
                    <button
                      key={m.uid}
                      type="button"
                      onClick={() =>
                        onAssignInvitedGuest(
                          activeInviteSlot,
                          isThisSlot ? null : m.uid
                        )
                      }
                      className={`w-full flex items-center justify-between p-2 rounded-xl border text-left cursor-pointer ${
                        isThisSlot
                          ? 'bg-[#22D3EE]/15 border-[#22D3EE]'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={m.profilePicture || '/hiraya-emblem.svg'}
                          alt={m.displayName}
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">
                            {m.displayName}
                          </p>
                          <p className="text-[10px] text-white/55 truncate">
                            @{m.username}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-[10.5px] font-bold text-[#22D3EE]">
                        {isThisSlot ? (
                          <>
                            <Check size={11} />
                            <span>Seat {activeInviteSlot + 1}</span>
                          </>
                        ) : (
                          <>
                            <UserPlus size={11} />
                            <span>Invite</span>
                          </>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
