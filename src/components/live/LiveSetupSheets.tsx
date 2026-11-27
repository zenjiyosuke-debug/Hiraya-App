import { useState, type RefObject } from 'react';
import {
  Check,
  Columns2,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mic,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import type {
  HirayaEvent,
  LiveRoomType,
  MemberDirectoryProfile,
  UserAccount,
} from '../../types/community';
import type { BeforeAfterMode, LandmarkerStatus } from './beautyEngine';
import {
  CAMERA_BACKGROUND_PRESETS,
  COLOR_FILTER_PRESETS,
  THREE_D_STICKER_ID_SET,
} from './camera/presetRegistry';
import {
  BACKGROUND_CATEGORIES,
  BEAUTY_CATEGORIES,
  BEAUTY_PRESETS,
  GUEST_SLOT_PRESETS,
  LIVE_CATEGORIES,
  LIVE_STICKERS_CATALOG,
  MULTI_GUEST_STAGE_PRESETS,
  MULTI_GUEST_STEP_SEATS,
  NEUTRAL_BEAUTY_VALUES,
  STAGE_BACKDROPS,
  STAGE_EFFECTS_CATALOG,
  STICKER_CATEGORIES,
  createBeautyConfig,
  type BackgroundCategoryId,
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
  type StickerCategoryId,
  type StudioToolSheet,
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

interface LiveSetupSheetsProps {
  activeSheet: Exclude<StudioToolSheet, null>;
  onCloseSheet: () => void;
  myAccount: UserAccount;
  isAdmin: boolean;
  normalizedTabType: LiveRoomType;
  activeSubtitle: string;

  // Background & Camera Segmentation
  selectedBackgroundId: string;
  onSelectBackdrop: (backdropId: string) => void;
  onRestoreDefaultBackground: () => void;
  roomCoverUrl: string;
  onRemoveCustomCover: () => void;
  coverInputRef: RefObject<HTMLInputElement | null>;
  uploadingCover: boolean;
  cameraBackground: CameraBackgroundConfig;
  onChangeCameraBackground: (next: CameraBackgroundConfig) => void;

  // Beauty & Color Filter
  beautyDraft: BeautyFilterConfig;
  onChangeBeautyDraft: (next: BeautyFilterConfig) => void;
  onApplyBeauty: () => void;
  onCancelBeauty: () => void;
  onResetBeauty: () => void;
  colorFilter: ColorFilterConfig;
  onChangeColorFilter: (next: ColorFilterConfig) => void;
  beforeAfterMode: BeforeAfterMode;
  onChangeBeforeAfterMode: (mode: BeforeAfterMode) => void;
  landmarkerStatus: LandmarkerStatus;

  // Effects
  effectConfig: LiveEffectConfig;
  onChangeEffectConfig: (next: LiveEffectConfig) => void;
  onResetEffect: () => void;

  // Stickers
  stickerConfig: LiveStickerConfig;
  onChangeStickerConfig: (next: LiveStickerConfig) => void;
  onResetSticker: () => void;

  // Music
  musicOn: boolean;
  onToggleMusic: () => void;
  musicTrackId: (typeof VOICE_MUSIC_TRACKS)[number]['id'];
  onSelectMusicTrack: (id: (typeof VOICE_MUSIC_TRACKS)[number]['id']) => void;
  musicVolume: number;
  onChangeMusicVolume: (val: number) => void;

  // Invite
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

  // More / Room settings
  roomTitle: string;
  onChangeRoomTitle: (val: string) => void;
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
}

export function LiveSetupSheets({
  activeSheet,
  onCloseSheet,
  myAccount,
  isAdmin,
  normalizedTabType,
  activeSubtitle,
  selectedBackgroundId,
  onSelectBackdrop,
  onRestoreDefaultBackground,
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
  onResetEffect,
  stickerConfig,
  onChangeStickerConfig,
  onResetSticker,
  musicOn,
  onToggleMusic,
  musicTrackId,
  onSelectMusicTrack,
  musicVolume,
  onChangeMusicVolume,
  maxSeats,
  maxAllowedSeats,
  onChangeMaxSeats,
  activeInviteSlot,
  onChangeInviteSlot,
  inviteSearch,
  onChangeInviteSearch,
  invitedGuestUids,
  invitableMembers,
  onAssignInvitedGuest,
  roomTitle,
  onChangeRoomTitle,
  roomCategory,
  onChangeRoomCategory,
  roomEventTitle,
  onChangeRoomEventTitle,
  events,
  accessMode,
  onChangeAccessMode,
  restricted,
  onChangeRestricted,
  previewMicLevel,
  onRetryPreview,
}: LiveSetupSheetsProps) {
  const [bgCategory, setBgCategory] = useState<BackgroundCategoryId>(
    roomCoverUrl ? 'custom' : 'default'
  );
  const [beautyCategory, setBeautyCategory] =
    useState<BeautyCategoryId>('presets');
  const [stickerCategory, setStickerCategory] =
    useState<StickerCategoryId>('cute');

  const invitedCount = invitedGuestUids
    .slice(0, maxSeats)
    .filter(Boolean).length;

  const activeBeautyGroup =
    BEAUTY_CATEGORIES.find((c) => c.id === beautyCategory) ??
    BEAUTY_CATEGORIES[0];

  const handleSliderChange = (key: keyof BeautyFilterValues, val: number) => {
    onChangeBeautyDraft({
      ...beautyDraft,
      enabled: true,
      activePreset: null,
      values: {
        ...beautyDraft.values,
        [key]: val,
      },
    });
  };

  const handleSelectPreset = (presetId: BeautyPresetId) => {
    const presetConfig = createBeautyConfig(presetId);
    onChangeBeautyDraft(presetConfig);
  };

  const handleHeaderClose = () => {
    if (activeSheet === 'filter') {
      onCancelBeauty();
    } else {
      onCloseSheet();
    }
  };

  return (
    <div className="relative z-40 mx-2.5 mb-2 rounded-2xl bg-[#13062E]/96 border border-[#A855F7]/65 p-3 shadow-[0_8px_32px_rgba(10,2,28,0.85)] max-h-[46vh] overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-extrabold text-[#F4D06F] uppercase tracking-wider truncate">
            {activeSheet === 'background' && 'Background Selector'}
            {activeSheet === 'filter' && 'Beauty & Reshape Studio'}
            {activeSheet === 'effects' && 'Real-Time Effects'}
            {activeSheet === 'sticker' && 'Live Stickers'}
            {activeSheet === 'music' && 'Voice Room Music Player'}
            {activeSheet === 'invite' &&
              `Invite Guest · Seat ${activeInviteSlot + 1}`}
            {activeSheet === 'more' && 'Room & Guest Setup'}
            {activeSheet === 'help' && 'Live Setup Guide'}
          </span>
          {activeSheet === 'filter' && (
            <span className="px-1.5 py-0.5 rounded-full bg-white/10 text-[9px] font-semibold text-[#DDD6FE] shrink-0">
              {landmarkerStatus === 'ready'
                ? 'Face AI Active'
                : landmarkerStatus === 'loading'
                  ? 'Loading AI...'
                  : 'Shader Mode'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleHeaderClose}
          aria-label="Close panel"
          className="w-7 h-7 rounded-full bg-[#240D54] text-[#DDD6FE] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
        >
          <X size={13} />
        </button>
      </div>

      {/* 1. BACKGROUND SELECTOR (CAMERA SEGMENTATION + STAGE BACKDROP) */}
      {activeSheet === 'background' && (
        <div className="space-y-2.5">
          {normalizedTabType !== 'voice' && (
            <div className="rounded-xl bg-[#0B031D]/90 border border-[#5B21B6]/60 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold text-[#F4D06F] uppercase tracking-wider">
                  Camera Background AI
                </span>
                <div className="inline-flex items-center gap-1 rounded-lg bg-[#160738] p-0.5 border border-white/10">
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
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                        cameraBackground.mode === m
                          ? 'bg-[#7C3AED] text-white'
                          : 'text-[#C4B5FD]'
                      }`}
                    >
                      {m === 'none' ? 'Off' : m === 'blur' ? 'Blur' : 'Scene'}
                    </button>
                  ))}
                </div>
              </div>

              {cameraBackground.mode === 'blur' && (
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[10px] font-semibold text-[#DDD6FE] shrink-0">
                    Bokeh Blur
                  </span>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={cameraBackground.blurIntensity}
                    aria-label="Camera Background Blur Intensity"
                    onChange={(e) =>
                      onChangeCameraBackground({
                        ...cameraBackground,
                        blurIntensity: Number(e.target.value),
                      })
                    }
                    className="flex-1 h-1.5 accent-[#E879F9] cursor-pointer"
                  />
                  <span className="text-[10px] font-bold text-[#F4D06F] tabular-nums w-8 text-right">
                    {cameraBackground.blurIntensity}%
                  </span>
                </div>
              )}

              {cameraBackground.mode === 'image' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  {CAMERA_BACKGROUND_PRESETS.map((scene) => {
                    const selected =
                      !cameraBackground.customImageUrl &&
                      (cameraBackground.presetId || CAMERA_BACKGROUND_PRESETS[0].id) === scene.id;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() =>
                          onChangeCameraBackground({
                            ...cameraBackground,
                            mode: 'image',
                            presetId: scene.id,
                            customImageUrl: '',
                          })
                        }
                        className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                          selected
                            ? 'border-[#F4D06F] text-white shadow-[0_0_10px_rgba(244,208,111,0.3)]'
                            : 'border-[#4C1D95]/60 text-[#EDE9FE]'
                        }`}
                        style={{ background: scene.swatch }}
                      >
                        {scene.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {BACKGROUND_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setBgCategory(cat.id)}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                  bgCategory === cat.id
                    ? 'bg-[#7C3AED] border-[#F4D06F] text-white'
                    : 'bg-[#0B031D] border-[#4C1D95]/60 text-[#DDD6FE]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {bgCategory === 'custom' ? (
            <div className="rounded-xl bg-[#0B031D]/90 border border-[#5B21B6]/60 p-3 space-y-2.5">
              {roomCoverUrl ? (
                <div className="flex items-center gap-3">
                  <img
                    src={roomCoverUrl}
                    alt="Custom Stage Background"
                    className="w-16 h-16 rounded-xl object-cover border border-[#F4D06F]/60 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-[11px] font-bold text-white truncate">
                      Custom Image Applied
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingCover}
                        onClick={() => coverInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#270D59] border border-[#A855F7]/60 text-[10.5px] font-semibold text-white cursor-pointer"
                      >
                        {uploadingCover ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <ImageIcon size={11} />
                        )}
                        <span>Replace</span>
                      </button>
                      <button
                        type="button"
                        onClick={onRemoveCustomCover}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/40 text-[10.5px] font-semibold text-[#FDA4AF] cursor-pointer"
                      >
                        <Trash2 size={11} />
                        <span>Remove Image</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-2 text-center">
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7C3AED] border border-[#F4D06F]/60 text-xs font-bold text-white cursor-pointer"
                  >
                    {uploadingCover ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <ImageIcon size={13} />
                    )}
                    <span>Upload Custom Image</span>
                  </button>
                  <p className="mt-1.5 text-[10px] text-[#C4B5FD]">
                    Saved across Live Setup and carried into your livestream.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STAGE_BACKDROPS.filter((b) => b.category === bgCategory).map(
                (bg) => {
                  const isSelected =
                    selectedBackgroundId === bg.id && !roomCoverUrl;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => onSelectBackdrop(bg.id)}
                      className={`group relative overflow-hidden rounded-xl p-2 text-left border cursor-pointer transition-colors duration-75 ${
                        isSelected
                          ? 'border-[#F4D06F] shadow-[0_0_12px_rgba(244,208,111,0.35)]'
                          : 'border-[#4C1D95]/60 hover:border-[#A855F7]'
                      }`}
                      style={{ background: bg.previewSwatch }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-white drop-shadow">
                          {bg.label}
                        </span>
                        {isSelected && (
                          <span className="w-4 h-4 rounded-full bg-[#F4D06F] text-[#1A0836] flex items-center justify-center shrink-0">
                            <Check size={10} strokeWidth={3} />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => coverInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#220B4A] border border-[#A855F7]/50 text-[10.5px] font-semibold text-[#F5D0FE] cursor-pointer"
            >
              {uploadingCover ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <ImageIcon size={11} />
              )}
              <span>{roomCoverUrl ? 'Change Image' : 'Upload Image'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBgCategory('default');
                onRestoreDefaultBackground();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1A073A] border border-white/15 text-[10.5px] font-semibold text-[#DDD6FE] hover:text-white cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Restore Default</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. ADVANCED BEAUTY & COLOR FILTER STUDIO */}
      {activeSheet === 'filter' && (
        <div className="space-y-2.5">
          {/* GPU Color Filter Presets + Intensity Slider */}
          <div className="rounded-xl bg-[#0B031D]/90 border border-[#5B21B6]/55 p-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold text-[#F4D06F] uppercase tracking-wider">
                Color Tone Filter
              </span>
              {colorFilter.id !== 'none' && (
                <span className="text-[10px] font-bold text-[#DDD6FE] tabular-nums">
                  {colorFilter.intensity}%
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {COLOR_FILTER_PRESETS.map((cf) => {
                const active = colorFilter.id === cf.id;
                return (
                  <button
                    key={cf.id}
                    type="button"
                    onClick={() =>
                      onChangeColorFilter({
                        id: cf.id,
                        intensity: cf.id === 'none' ? 0 : colorFilter.intensity || 75,
                      })
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
                      active
                        ? 'bg-[#4C1D95] border-[#F4D06F] text-white'
                        : 'bg-[#14062F] border-[#4C1D95]/60 text-[#DDD6FE]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: cf.swatch }}
                    />
                    <span>{cf.label}</span>
                  </button>
                );
              })}
            </div>
            {colorFilter.id !== 'none' && (
              <input
                type="range"
                min={10}
                max={100}
                value={colorFilter.intensity}
                aria-label="Color Filter Intensity"
                onChange={(e) =>
                  onChangeColorFilter({
                    ...colorFilter,
                    intensity: Number(e.target.value),
                  })
                }
                className="w-full h-1.5 accent-[#F4D06F] cursor-pointer"
              />
            )}
          </div>

          {/* Beauty Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {BEAUTY_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setBeautyCategory(cat.id)}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                  beautyCategory === cat.id
                    ? 'bg-[#7C3AED] border-[#F4D06F] text-white'
                    : 'bg-[#0B031D] border-[#4C1D95]/60 text-[#DDD6FE]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Presets or Sliders */}
          {beautyCategory === 'presets' ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {BEAUTY_PRESETS.map((preset) => {
                const isSelected =
                  beautyDraft.enabled && beautyDraft.activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`rounded-xl px-2 py-2 text-center border cursor-pointer transition-colors duration-75 bg-gradient-to-br ${preset.accent} ${
                      isSelected
                        ? 'border-[#F4D06F] text-[#FFF7D6] shadow-[0_0_12px_rgba(244,208,111,0.3)]'
                        : 'border-[#4C1D95]/65 text-[#EDE9FE]'
                    }`}
                  >
                    <span className="block text-[11px] font-bold truncate">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {activeBeautyGroup.controls.map((ctrl) => {
                const val = beautyDraft.values[ctrl.key];
                return (
                  <div key={ctrl.key} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-semibold text-[#EDE9FE]">
                        {ctrl.label}
                      </span>
                      <span className="font-bold tabular-nums text-[#F4D06F]">
                        {val}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={val}
                      aria-label={ctrl.label}
                      onChange={(e) =>
                        handleSliderChange(ctrl.key, Number(e.target.value))
                      }
                      className="w-full h-1.5 accent-[#E879F9] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Comparison + Preview + Apply / Cancel / Reset Row */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-white/10">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onChangeBeautyDraft({
                    ...beautyDraft,
                    enabled: !beautyDraft.enabled,
                  })
                }
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                  beautyDraft.enabled
                    ? 'bg-[#2B0C5E] border-[#A855F7]/70 text-[#F5D0FE]'
                    : 'bg-[#0B031D] border-white/15 text-[#94A3B8]'
                }`}
              >
                {beautyDraft.enabled ? <Eye size={11} /> : <EyeOff size={11} />}
                <span>{beautyDraft.enabled ? 'Preview On' : 'Preview Off'}</span>
              </button>

              <button
                type="button"
                onPointerDown={() => onChangeBeforeAfterMode('original')}
                onPointerUp={() =>
                  onChangeBeforeAfterMode(
                    beforeAfterMode === 'original' ? 'off' : beforeAfterMode
                  )
                }
                onPointerLeave={() => {
                  if (beforeAfterMode === 'original') {
                    onChangeBeforeAfterMode('off');
                  }
                }}
                onClick={() =>
                  onChangeBeforeAfterMode(
                    beforeAfterMode === 'split' ? 'off' : 'split'
                  )
                }
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                  beforeAfterMode !== 'off'
                    ? 'bg-[#581C87] border-[#F4D06F] text-[#FFF7D6]'
                    : 'bg-[#0B031D] border-[#4C1D95]/60 text-[#DDD6FE]'
                }`}
                title="Tap for Split Before/After, or Hold for Original"
              >
                <Columns2 size={11} />
                <span>
                  {beforeAfterMode === 'split' ? 'Split On' : 'Before / After'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onChangeBeautyDraft({
                    enabled: true,
                    activePreset: null,
                    values: { ...NEUTRAL_BEAUTY_VALUES },
                  });
                  onResetBeauty();
                }}
                className="px-2 py-1 rounded-lg bg-[#1A073A] border border-white/15 text-[10px] font-semibold text-[#DDD6FE] cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={onCancelBeauty}
                className="px-2.5 py-1 rounded-lg bg-[#0B031D] border border-white/20 text-[10.5px] font-semibold text-[#E2E8F0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onApplyBeauty}
                className="px-3 py-1 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#A855F7] border border-[#F4D06F]/70 text-[10.5px] font-extrabold text-white cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. REAL-TIME EFFECTS SELECTOR */}
      {activeSheet === 'effects' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {STAGE_EFFECTS_CATALOG.map((ef) => {
              const selected =
                effectConfig.id === ef.id &&
                (ef.id === 'none' ? !effectConfig.enabled : effectConfig.enabled);
              return (
                <button
                  key={ef.id}
                  type="button"
                  onClick={() =>
                    onChangeEffectConfig({
                      ...effectConfig,
                      id: ef.id as EffectCategoryId,
                      enabled: ef.id !== 'none',
                    })
                  }
                  className={`flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-xl text-[10.5px] font-semibold border cursor-pointer ${
                    selected
                      ? 'border-[#F4D06F] bg-[#4C1D95] text-[#FFF7D6]'
                      : 'border-[#4C1D95]/60 bg-[#0B031D] text-[#DDD6FE]'
                  }`}
                >
                  <span className="truncate">{ef.label}</span>
                  {ef.faceTracked && (
                    <span className="px-1 py-0.5 rounded bg-black/45 text-[8px] font-bold text-[#F9A8D4] shrink-0">
                      AR
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-[#0B031D] border border-[#4C1D95]/60 px-2.5 py-2">
            <button
              type="button"
              onClick={() =>
                onChangeEffectConfig({
                  ...effectConfig,
                  enabled: !effectConfig.enabled,
                })
              }
              className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer shrink-0 ${
                effectConfig.enabled && effectConfig.id !== 'none'
                  ? 'bg-[#7C3AED] border-[#F4D06F]/70 text-white'
                  : 'bg-[#1B093F] border-white/15 text-[#94A3B8]'
              }`}
            >
              {effectConfig.enabled && effectConfig.id !== 'none' ? 'ON' : 'OFF'}
            </button>
            <Sparkles size={13} className="text-[#F4D06F] shrink-0" />
            <input
              type="range"
              min={10}
              max={100}
              value={effectConfig.intensity}
              aria-label="Effect Intensity"
              onChange={(e) =>
                onChangeEffectConfig({
                  ...effectConfig,
                  intensity: Number(e.target.value),
                })
              }
              className="flex-1 h-1.5 accent-[#F4D06F] cursor-pointer"
            />
            <span className="text-[10px] font-bold tabular-nums text-[#DDD6FE] w-8 text-right">
              {effectConfig.intensity}%
            </span>
            <button
              type="button"
              onClick={onResetEffect}
              className="px-2 py-1 rounded-lg bg-[#1A073A] text-[10px] font-semibold text-[#FDA4AF] cursor-pointer shrink-0"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {/* 4. STICKER SYSTEM (SEPARATE FROM VIRTUAL GIFTS) */}
      {activeSheet === 'sticker' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {STICKER_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setStickerCategory(cat.id)}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                  stickerCategory === cat.id
                    ? 'bg-[#7C3AED] border-[#F4D06F] text-white'
                    : 'bg-[#0B031D] border-[#4C1D95]/60 text-[#DDD6FE]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {LIVE_STICKERS_CATALOG.filter(
              (s) => s.category === stickerCategory
            ).map((st) => {
              const selected =
                stickerConfig.enabled && stickerConfig.id === st.id;
              const is3D = THREE_D_STICKER_ID_SET.has(st.id);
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
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left cursor-pointer ${
                    selected
                      ? 'border-[#F4D06F] bg-[#4C1D95] text-[#FFF7D6]'
                      : 'border-[#4C1D95]/60 bg-[#0B031D] text-[#DDD6FE]'
                  }`}
                >
                  <span className="text-xl leading-none shrink-0">
                    {st.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold truncate">{st.label}</p>
                    <p className="text-[9px] text-[#C4B5FD] truncate">
                      {is3D ? '3D Face AR' : st.faceTracked ? 'Face Tracked' : 'Animated'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {stickerConfig.enabled && stickerConfig.id && (
            <div className="flex items-center gap-2 rounded-xl bg-[#0B031D] border border-[#4C1D95]/60 px-2.5 py-1.5">
              <span className="text-[10px] font-semibold text-[#DDD6FE] shrink-0">
                3D Scale
              </span>
              <input
                type="range"
                min={35}
                max={125}
                value={stickerConfig.intensity ?? 85}
                aria-label="Sticker Scale"
                onChange={(e) =>
                  onChangeStickerConfig({
                    ...stickerConfig,
                    intensity: Number(e.target.value),
                  })
                }
                className="flex-1 h-1.5 accent-[#E879F9] cursor-pointer"
              />
              <span className="text-[10px] font-bold text-[#F4D06F] tabular-nums w-8 text-right">
                {stickerConfig.intensity ?? 85}%
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[10px] text-[#C4B5FD]">
              Live 3D AR stickers · separate from Gifts
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onChangeStickerConfig({ enabled: false, id: null, intensity: stickerConfig.intensity ?? 85 })
                }
                className="px-2.5 py-1 rounded-lg bg-[#1A073A] border border-white/15 text-[10px] font-semibold text-[#FDA4AF] cursor-pointer"
              >
                Remove Sticker
              </button>
              <button
                type="button"
                onClick={onResetSticker}
                className="px-2.5 py-1 rounded-lg bg-[#0B031D] border border-white/15 text-[10px] font-semibold text-[#DDD6FE] cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. VOICE ROOM MUSIC PLAYER */}
      {activeSheet === 'music' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {VOICE_MUSIC_TRACKS.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => {
                  onSelectMusicTrack(tr.id);
                  if (!musicOn) onToggleMusic();
                }}
                className={`px-2 py-2 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                  musicTrackId === tr.id && musicOn
                    ? 'border-[#F4D06F] bg-[#581C87] text-[#FFF7D6]'
                    : 'border-[#4C1D95]/60 bg-[#0E0424] text-[#DDD6FE]'
                }`}
              >
                {tr.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 bg-[#0A031A] border border-[#5B21B6]/60 rounded-xl px-3 py-2">
            <button
              type="button"
              onClick={onToggleMusic}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED] text-[11px] font-bold text-white cursor-pointer shrink-0"
            >
              {musicOn ? <Pause size={12} /> : <Play size={12} />}
              <span>{musicOn ? 'Pause' : 'Play'}</span>
            </button>
            <Volume2 size={14} className="text-[#F4D06F] shrink-0" />
            <input
              type="range"
              min={5}
              max={100}
              value={musicVolume}
              onChange={(e) => onChangeMusicVolume(Number(e.target.value))}
              aria-label="Music Volume"
              className="flex-1 accent-[#F4D06F]"
            />
            <span className="text-[10.5px] font-bold text-[#DDD6FE] tabular-nums w-8 text-right">
              {musicVolume}%
            </span>
          </div>
        </div>
      )}

      {/* 6. INVITE GUEST (UP TO 12 GUEST SLOTS) */}
      {activeSheet === 'invite' && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {Array.from({ length: Math.max(1, maxSeats) }, (_, slotIdx) => {
              const assigned = invitedGuestUids[slotIdx];
              return (
                <button
                  key={slotIdx}
                  type="button"
                  onClick={() => onChangeInviteSlot(slotIdx)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                    activeInviteSlot === slotIdx
                      ? 'border-[#F4D06F] bg-[#581C87] text-[#FFF7D6]'
                      : 'border-[#4C1D95]/60 bg-[#0A031A] text-[#C4B5FD]'
                  }`}
                >
                  Guest {slotIdx + 1} {assigned ? '✓' : ''}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#C4B5FD]"
            />
            <input
              type="text"
              value={inviteSearch}
              onChange={(e) => onChangeInviteSearch(e.target.value)}
              placeholder="Search HIRAYA member to invite..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#0A031A] border border-[#5B21B6]/70 text-xs text-white focus:outline-none focus:border-[#F4D06F]"
            />
          </div>

          {invitedCount > 0 && (
            <p className="text-[10.5px] text-[#34D399] font-semibold">
              {invitedCount} guest invite{invitedCount > 1 ? 's' : ''} queued for Start Live.
            </p>
          )}

          <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
            {invitableMembers.length === 0 ? (
              <p className="text-[11px] text-[#C4B5FD] py-2 text-center">
                No matching approved members found.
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
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left cursor-pointer ${
                      isThisSlot
                        ? 'bg-[#3B0764] border-[#F4D06F]'
                        : 'bg-[#0A031A] border-[#4C1D95]/50 hover:border-[#A855F7]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={m.profilePicture || '/hiraya-emblem.svg'}
                        alt={m.displayName}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {m.displayName}
                        </p>
                        <p className="text-[10px] text-[#C4B5FD] truncate">
                          @{m.username} · {m.familyRole}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#240B52] text-[10px] font-bold text-[#F4D06F] shrink-0">
                      {isThisSlot ? (
                        <>
                          <Check size={10} />
                          <span>Guest {activeInviteSlot + 1}</span>
                        </>
                      ) : assignedSlot >= 0 ? (
                        <span>Guest {assignedSlot + 1}</span>
                      ) : (
                        <>
                          <UserPlus size={10} />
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

      {/* 7. MORE / MULTI-GUEST CONFIGURATION */}
      {activeSheet === 'more' && (
        <div className="space-y-2.5 text-xs">
          <div>
            <label className="block text-[10.5px] font-semibold text-[#F4D06F] mb-1">
              Room Title
            </label>
            <input
              type="text"
              maxLength={100}
              value={roomTitle}
              onChange={(e) => onChangeRoomTitle(e.target.value)}
              placeholder={`${myAccount.displayName}'s ${activeSubtitle}`}
              className="w-full px-3 py-2 rounded-xl bg-[#0A031A] border border-[#5B21B6]/70 text-xs text-white focus:outline-none focus:border-[#F4D06F]"
            />
          </div>

          {/* Public vs Private Live Mode */}
          <div className="rounded-xl bg-[#0A031A] border border-[#5B21B6]/60 p-2 space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeAccessMode('public')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  accessMode === 'public'
                    ? 'bg-[#7C3AED] border-[#F4D06F] text-white'
                    : 'bg-[#14062E] border-white/10 text-[#C4B5FD]'
                }`}
              >
                <Globe size={12} />
                <span>PUBLIC LIVE</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeAccessMode('private')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  accessMode === 'private'
                    ? 'bg-[#7C3AED] border-[#F4D06F] text-white'
                    : 'bg-[#14062E] border-white/10 text-[#C4B5FD]'
                }`}
              >
                <Lock size={12} />
                <span>PRIVATE LIVE</span>
              </button>
            </div>
            <p className="text-[10px] text-[#DDD6FE]">
              {accessMode === 'public'
                ? 'Viewers can choose to join an available Guest seat.'
                : 'Viewers must request permission before joining a Guest seat.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-semibold text-[#F4D06F] mb-1">
                Category
              </label>
              <select
                value={roomCategory}
                onChange={(e) => onChangeRoomCategory(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0A031A] border border-[#5B21B6]/70 text-[11px] text-[#FFF7D6]"
              >
                {LIVE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold text-[#F4D06F] mb-1">
                Event Tag
              </label>
              <select
                value={roomEventTitle}
                onChange={(e) => onChangeRoomEventTitle(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0A031A] border border-[#5B21B6]/70 text-[11px] text-[#FFF7D6]"
              >
                <option value="">None</option>
                {events
                  .filter((ev) => ev.active)
                  .map((ev) => (
                    <option key={ev.id} value={ev.title}>
                      {ev.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5 rounded-xl bg-[#0A031A] border border-[#5B21B6]/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#F4D06F]">
                Guest Slots (Host Excluded)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={
                    normalizedTabType === 'multi_guest'
                      ? maxSeats <= MULTI_GUEST_STEP_SEATS[0]
                      : maxSeats <=
                        (normalizedTabType === 'standard_live' ||
                        normalizedTabType === 'game_live'
                          ? 0
                          : 4)
                  }
                  onClick={() => {
                    if (normalizedTabType === 'multi_guest') {
                      const prev = [...MULTI_GUEST_STEP_SEATS]
                        .reverse()
                        .find((s) => s < maxSeats);
                      onChangeMaxSeats(prev ?? MULTI_GUEST_STEP_SEATS[0]);
                    } else {
                      onChangeMaxSeats(Math.max(0, maxSeats - 1));
                    }
                  }}
                  className="w-6 h-6 rounded-lg bg-[#220B4A] text-[#F4D06F] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                >
                  <Minus size={11} />
                </button>
                <span className="text-[11px] font-bold tabular-nums min-w-[78px] text-center">
                  1 Host + {maxSeats}G
                </span>
                <button
                  type="button"
                  disabled={
                    normalizedTabType === 'multi_guest'
                      ? maxSeats >=
                        MULTI_GUEST_STEP_SEATS[
                          MULTI_GUEST_STEP_SEATS.length - 1
                        ]
                      : maxSeats >= maxAllowedSeats
                  }
                  onClick={() => {
                    if (normalizedTabType === 'multi_guest') {
                      const next = MULTI_GUEST_STEP_SEATS.find(
                        (s) => s > maxSeats
                      );
                      onChangeMaxSeats(
                        next ??
                          MULTI_GUEST_STEP_SEATS[
                            MULTI_GUEST_STEP_SEATS.length - 1
                          ]
                      );
                    } else {
                      onChangeMaxSeats(Math.min(maxAllowedSeats, maxSeats + 1));
                    }
                  }}
                  className="w-6 h-6 rounded-lg bg-[#220B4A] text-[#F4D06F] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                >
                  <Plus size={11} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1">
              {normalizedTabType === 'multi_guest'
                ? MULTI_GUEST_STAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.boxLabel}
                      type="button"
                      onClick={() => onChangeMaxSeats(preset.guestSeats)}
                      className={`py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer ${
                        maxSeats === preset.guestSeats
                          ? 'bg-[#7C3AED] border-[#F4D06F] text-white'
                          : 'bg-[#14062E] border-[#4C1D95]/60 text-[#DDD6FE]'
                      }`}
                    >
                      {preset.boxLabel}
                    </button>
                  ))
                : GUEST_SLOT_PRESETS.filter((p) => p <= maxAllowedSeats).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onChangeMaxSeats(preset)}
                        className={`py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer ${
                          maxSeats === preset
                            ? 'bg-[#7C3AED] border-[#F4D06F] text-white'
                            : 'bg-[#14062E] border-[#4C1D95]/60 text-[#DDD6FE]'
                        }`}
                      >
                        {preset}
                      </button>
                    )
                  )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2 flex-1">
              <Mic size={12} className="text-[#34D399] shrink-0" />
              <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#10B981] to-[#F4D06F] transition-[width] duration-75"
                  style={{ width: `${Math.max(8, previewMicLevel)}%` }}
                />
              </div>
            </div>

            {onRetryPreview && (
              <button
                type="button"
                onClick={onRetryPreview}
                className="px-2 py-1 rounded-lg bg-[#240B52] text-[10px] font-semibold text-[#F4D06F] cursor-pointer"
              >
                Refresh Mic/Cam
              </button>
            )}

            {isAdmin && (
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#DDD6FE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={restricted}
                  onChange={(e) => onChangeRestricted(e.target.checked)}
                  className="accent-[#7C3AED]"
                />
                <span>Leadership Only</span>
              </label>
            )}
          </div>
        </div>
      )}

      {/* 8. HELP GUIDE */}
      {activeSheet === 'help' && (
        <div className="space-y-1.5 text-[11px] text-[#DDD6FE] leading-relaxed">
          <p>
            <strong className="text-[#F4D06F]">Multi-guest LIVE:</strong>{' '}
            Permanent Host camera + 2, 4, 6, 8, 10, or 12 separate Guest boxes. Preview adapts automatically in real time.
          </p>
          <p>
            <strong className="text-[#F4D06F]">Public / Private LIVE:</strong>{' '}
            Public lets viewers join any open Guest seat; Private requires Host permission before joining.
          </p>
          <p>
            <strong className="text-[#F4D06F]">Beauty &amp; Effects:</strong>{' '}
            Real-time facial mesh reshaping, smoothing, makeup, face-tracked Bunny/Cat/Fantasy effects &amp; animated Stickers.
          </p>
          <p>
            <strong className="text-[#F4D06F]">Voice &amp; Gaming LIVE:</strong>{' '}
            Audio lounge with ambient music or game screen capture with PiP facecam.
          </p>
        </div>
      )}
    </div>
  );
}
