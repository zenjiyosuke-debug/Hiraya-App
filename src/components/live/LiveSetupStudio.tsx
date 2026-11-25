import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type RefObject,
} from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Crown,
  Gamepad2,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  Mic,
  Minus,
  Monitor,
  MonitorOff,
  MoreHorizontal,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Smile,
  Sparkles,
  SwitchCamera,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  HirayaEvent,
  LiveRoomType,
  MemberDirectoryProfile,
  NotificationItem,
  UserAccount,
  WalletAccount,
} from '../../types/community';
import { HirayaLogo } from '../HirayaLogo';
import { NotificationCenter } from '../NotificationCenter';

export type CameraFacingMode = 'user' | 'environment';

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

export const SEAT_COUNT_PRESETS = [2, 4, 6, 8, 12] as const;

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

export const STAGE_BACKDROPS = [
  {
    id: 'royal',
    label: 'Royal Crown',
    gradient:
      'bg-[radial-gradient(ellipse_80%_75%_at_50%_30%,rgba(168,85,247,0.42),transparent_68%),linear-gradient(160deg,#1F0747_0%,#0E0324_55%,#2A085C_100%)]',
  },
  {
    id: 'magenta',
    label: 'Neon Party',
    gradient:
      'bg-[radial-gradient(ellipse_75%_70%_at_70%_25%,rgba(236,72,153,0.45),transparent_65%),linear-gradient(160deg,#2B0648_0%,#110324_60%,#3B0764_100%)]',
  },
  {
    id: 'gold',
    label: 'Gold Stage',
    gradient:
      'bg-[radial-gradient(ellipse_70%_70%_at_50%_28%,rgba(244,208,111,0.32),transparent_65%),linear-gradient(160deg,#210A40_0%,#0B031B_62%,#2D124B_100%)]',
  },
  {
    id: 'cyber',
    label: 'Cyber Arena',
    gradient:
      'bg-[radial-gradient(ellipse_75%_65%_at_30%_35%,rgba(59,130,246,0.38),transparent_65%),radial-gradient(ellipse_65%_65%_at_80%_70%,rgba(168,85,247,0.42),transparent_65%),linear-gradient(160deg,#0A0828_0%,#180638_100%)]',
  },
] as const;

export const STAGE_EFFECTS = [
  { id: 'crown', label: 'Crown Neon' },
  { id: 'hearts', label: 'Love Aura' },
  { id: 'sparkle', label: 'Gold Sparkle' },
  { id: 'none', label: 'Clean' },
] as const;

export const STAGE_STICKERS = [
  { id: 'none', label: 'None', badge: '' },
  { id: 'crown', label: 'Royal Crown', badge: '👑 LIVE' },
  { id: 'love', label: 'Purple Heart', badge: '💜 HIRAYA' },
  { id: 'fire', label: 'On Fire', badge: '🔥 HOT' },
  { id: 'star', label: 'Rising Star', badge: '✨ STAR' },
] as const;

const VOICE_MUSIC_TRACKS = [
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

export interface StudioAppliedSettings {
  filterId: (typeof VIDEO_FILTERS)[number]['id'];
  filterCss: string;
  backdropId: (typeof STAGE_BACKDROPS)[number]['id'];
  backdropGradient: string;
  effectId: (typeof STAGE_EFFECTS)[number]['id'];
  stickerBadge: string;
}

const STUDIO_TABS = [
  {
    id: 'multi_guest' as LiveRoomType,
    label: 'Multi-guest LIVE',
    subtitle: 'Multi-Guest Live',
    icon: Users,
  },
  {
    id: 'standard_live' as LiveRoomType,
    label: 'LIVE',
    subtitle: 'Standard Live',
    icon: Video,
  },
  {
    id: 'voice' as LiveRoomType,
    label: 'Voice Room',
    subtitle: 'Voice Room Live',
    icon: Mic,
  },
  {
    id: 'game_live' as LiveRoomType,
    label: 'Gaming LIVE',
    subtitle: 'Gaming Live',
    icon: Gamepad2,
  },
] as const;

interface LiveSetupStudioProps {
  myAccount: UserAccount;
  wallet?: WalletAccount;
  events: HirayaEvent[];
  members?: MemberDirectoryProfile[];
  notifications?: NotificationItem[];
  isAdmin: boolean;
  roomType: LiveRoomType;
  onChangeRoomType: (nextType: LiveRoomType) => void;
  roomTitle: string;
  onChangeRoomTitle: (val: string) => void;
  roomCategory: string;
  onChangeRoomCategory: (val: string) => void;
  roomEventTitle: string;
  onChangeRoomEventTitle: (val: string) => void;
  roomCoverUrl: string;
  onChangeRoomCoverUrl: (val: string) => void;
  onUploadCoverFile: (e: ChangeEvent<HTMLInputElement>) => void;
  uploadingCover: boolean;
  maxSeats: number;
  maxAllowedSeats: number;
  onChangeMaxSeats: (seats: number) => void;
  restricted: boolean;
  onChangeRestricted: (val: boolean) => void;
  previewVideoRef: RefObject<HTMLVideoElement | null>;
  previewCamOn: boolean;
  onTogglePreviewCam: () => void;
  previewFacingMode: CameraFacingMode;
  onFlipPreviewCamera: () => void;
  previewMicLevel: number;
  previewError: string | null;
  onRetryPreview?: () => void;
  gameScreenStream: MediaStream | null;
  gameScreenError: string | null;
  canCaptureScreen: boolean;
  onRequestGameScreen: () => void;
  onStopGameScreen: () => void;
  invitedGuestUids: Array<string | null>;
  onAssignInvitedGuest: (slotIndex: number, memberUid: string | null) => void;
  studioSettings: StudioAppliedSettings;
  onChangeStudioSettings: (next: StudioAppliedSettings) => void;
  creatingRoom: boolean;
  roomError: string | null;
  onStartLive: () => void;
  onClose: () => void;
  onNavigateWallet?: () => void;
  onNavigateProfile?: () => void;
  onNavigateNotification?: (section: string, targetId?: string) => void;
}

export function LiveSetupStudio({
  myAccount,
  wallet,
  events,
  members = [],
  notifications = [],
  isAdmin,
  roomType,
  onChangeRoomType,
  roomTitle,
  onChangeRoomTitle,
  roomCategory,
  onChangeRoomCategory,
  roomEventTitle,
  onChangeRoomEventTitle,
  roomCoverUrl,
  onChangeRoomCoverUrl,
  onUploadCoverFile,
  uploadingCover,
  maxSeats,
  maxAllowedSeats,
  onChangeMaxSeats,
  restricted,
  onChangeRestricted,
  previewVideoRef,
  previewCamOn,
  onTogglePreviewCam,
  previewFacingMode,
  onFlipPreviewCamera,
  previewMicLevel,
  previewError,
  onRetryPreview,
  gameScreenStream,
  gameScreenError,
  canCaptureScreen,
  onRequestGameScreen,
  onStopGameScreen,
  invitedGuestUids,
  onAssignInvitedGuest,
  studioSettings,
  onChangeStudioSettings,
  creatingRoom,
  roomError,
  onStartLive,
  onClose,
  onNavigateWallet,
  onNavigateProfile,
  onNavigateNotification,
}: LiveSetupStudioProps) {
  const [activeSheet, setActiveSheet] = useState<StudioToolSheet>(null);
  const [activeInviteSlot, setActiveInviteSlot] = useState<number>(0);
  const [inviteSearch, setInviteSearch] = useState('');

  // Voice Room interactive ambient music player
  const [musicOn, setMusicOn] = useState(false);
  const [musicTrackId, setMusicTrackId] =
    useState<(typeof VOICE_MUSIC_TRACKS)[number]['id']>('royal_harp');
  const [musicVolume, setMusicVolume] = useState(35);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const gameScreenVideoRef = useRef<HTMLVideoElement | null>(null);
  const bgmAudioCtxRef = useRef<AudioContext | null>(null);
  const bgmGainRef = useRef<GainNode | null>(null);

  const normalizedTabType: LiveRoomType =
    roomType === 'video' || roomType === 'camera' ? 'multi_guest' : roomType;

  const activeMeta =
    STUDIO_TABS.find((t) => t.id === normalizedTabType) ?? STUDIO_TABS[1];
  const ActiveModeIcon = activeMeta.icon;

  const diamondBalance = wallet?.diamondBalance ?? 0;

  // Bind live screen capture stream to Gaming preview <video>
  useEffect(() => {
    const el = gameScreenVideoRef.current;
    if (!el) return;
    el.srcObject = gameScreenStream ?? null;
  }, [gameScreenStream, normalizedTabType]);

  // Ambient Web Audio synthesizer for Voice Room Music tool
  useEffect(() => {
    if (!musicOn) {
      if (bgmAudioCtxRef.current) {
        bgmAudioCtxRef.current.close().catch(() => {});
        bgmAudioCtxRef.current = null;
        bgmGainRef.current = null;
      }
      return;
    }

    const track =
      VOICE_MUSIC_TRACKS.find((t) => t.id === musicTrackId) ??
      VOICE_MUSIC_TRACKS[0];

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      bgmAudioCtxRef.current = ctx;
      const master = ctx.createGain();
      master.gain.value = (musicVolume / 100) * 0.08;
      master.connect(ctx.destination);
      bgmGainRef.current = master;

      const oscs = track.freqs.map((hz) => {
        const osc = ctx.createOscillator();
        osc.type = track.wave;
        osc.frequency.value = hz;
        osc.connect(master);
        osc.start();
        return osc;
      });

      return () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
        ctx.close().catch(() => {});
        bgmAudioCtxRef.current = null;
        bgmGainRef.current = null;
      };
    } catch {
      return;
    }
  }, [musicOn, musicTrackId]);

  useEffect(() => {
    if (bgmGainRef.current) {
      bgmGainRef.current.gain.value = (musicVolume / 100) * 0.08;
    }
  }, [musicVolume]);

  const toggleToolSheet = (sheet: Exclude<StudioToolSheet, null>) => {
    setActiveSheet((prev) => (prev === sheet ? null : sheet));
  };

  const openInviteForSlot = (slotIdx: number) => {
    setActiveInviteSlot(slotIdx);
    setActiveSheet('invite');
  };

  const memberByUid = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) {
      map.set(m.uid, m);
    }
    return map;
  }, [members]);

  const invitableMembers = useMemo(() => {
    const q = inviteSearch.trim().toLowerCase();
    return members
      .filter((m) => m.uid !== myAccount.uid && m.accountStatus === 'approved')
      .filter(
        (m) =>
          !q ||
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [members, myAccount.uid, inviteSearch]);

  const invitedCount = invitedGuestUids.filter(Boolean).length;

  // Equalizer heights for Voice Room Live center stage (reactive to mic or music)
  const eqBars = [
    18, 30, 48, 34, 62, 42, 74, 52, 82, 58, 70, 44, 60, 36, 50, 26,
  ];
  const micBoost = Math.max(
    musicOn ? 0.45 : 0.24,
    previewMicLevel / 52
  );

  const canRenderVideoPreview = previewCamOn && !previewError;
  const hostAvatarFallback =
    roomCoverUrl || myAccount.profilePicture || '/hiraya-emblem.svg';

  const handleSelectFilter = (filterId: (typeof VIDEO_FILTERS)[number]['id']) => {
    const found =
      VIDEO_FILTERS.find((f) => f.id === filterId) ?? VIDEO_FILTERS[0];
    onChangeStudioSettings({
      ...studioSettings,
      filterId: found.id,
      filterCss: found.css,
    });
  };

  const handleSelectBackdrop = (
    backdropId: (typeof STAGE_BACKDROPS)[number]['id']
  ) => {
    const found =
      STAGE_BACKDROPS.find((b) => b.id === backdropId) ?? STAGE_BACKDROPS[0];
    onChangeStudioSettings({
      ...studioSettings,
      backdropId: found.id,
      backdropGradient: found.gradient,
    });
  };

  const handleSelectEffect = (effectId: (typeof STAGE_EFFECTS)[number]['id']) => {
    onChangeStudioSettings({
      ...studioSettings,
      effectId,
    });
  };

  const handleSelectSticker = (
    stickerId: (typeof STAGE_STICKERS)[number]['id']
  ) => {
    const found =
      STAGE_STICKERS.find((s) => s.id === stickerId) ?? STAGE_STICKERS[0];
    onChangeStudioSettings({
      ...studioSettings,
      stickerBadge: found.badge,
    });
  };

  const renderHostCameraSurface = (showWatermarkCrown = true) => (
    <div
      className={`relative w-full h-full overflow-hidden ${studioSettings.backdropGradient}`}
    >
      {roomCoverUrl && (
        <img
          src={roomCoverUrl}
          alt="Stage Background"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
      )}

      {showWatermarkCrown && studioSettings.effectId !== 'none' && (
        <Crown
          size={62}
          aria-hidden="true"
          className={`pointer-events-none absolute top-24 right-5 z-10 transition-opacity ${
            studioSettings.effectId === 'sparkle'
              ? 'text-[#F4D06F]/65 drop-shadow-[0_0_16px_rgba(244,208,111,0.75)]'
              : 'text-[#E879F9]/75 drop-shadow-[0_0_20px_rgba(232,121,249,0.9)]'
          }`}
        />
      )}

      {canRenderVideoPreview ? (
        <video
          ref={previewVideoRef}
          autoPlay
          playsInline
          muted
          style={
            studioSettings.filterCss !== 'none'
              ? { filter: studioSettings.filterCss }
              : undefined
          }
          className={`relative z-0 w-full h-full object-cover ${
            previewFacingMode === 'user' ? '-scale-x-100' : ''
          }`}
        />
      ) : (
        <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-3 text-center">
          <img
            src={hostAvatarFallback}
            alt={myAccount.displayName}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-[#E879F9] shadow-[0_0_24px_rgba(168,85,247,0.65)]"
          />
          <span className="mt-2 text-[11px] font-semibold text-[#F5D0FE]">
            {previewError ? 'Camera Permission Needed' : 'Camera Off'}
          </span>
          {previewError && onRetryPreview ? (
            <button
              type="button"
              onClick={onRetryPreview}
              className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#7C3AED] border border-[#F4D06F]/60 text-[10.5px] font-bold text-white cursor-pointer"
            >
              <RefreshCw size={11} />
              <span>Retry Camera</span>
            </button>
          ) : (
            !previewCamOn && (
              <button
                type="button"
                onClick={onTogglePreviewCam}
                className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#7C3AED]/85 border border-white/30 text-[10.5px] font-bold text-white cursor-pointer"
              >
                <Video size={11} />
                <span>Turn Camera On</span>
              </button>
            )
          )}
        </div>
      )}

      {/* Subtle Aura Rim Overlay */}
      {studioSettings.effectId === 'hearts' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_34px_rgba(236,72,153,0.5)]"
        />
      )}
      {studioSettings.effectId === 'sparkle' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_34px_rgba(244,208,111,0.42)]"
        />
      )}

      {studioSettings.stickerBadge && (
        <span className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full bg-black/65 border border-[#F4D06F]/65 text-[10px] font-bold text-[#FFF7D6]">
          {studioSettings.stickerBadge}
        </span>
      )}
    </div>
  );

  return (
    <div
      role="region"
      aria-label="HIRAYA Live Setup"
      className="fixed inset-0 z-50 bg-[#080217] text-[#F8F5FF] flex flex-col overflow-hidden select-none"
    >
      {/* Ambient Outer Backdrop (Desktop framing around portrait mobile studio) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_85%_45%_at_18%_22%,rgba(168,85,247,0.34),transparent_62%),radial-gradient(ellipse_80%_45%_at_84%_28%,rgba(236,72,153,0.3),transparent_62%),radial-gradient(ellipse_90%_50%_at_50%_92%,rgba(147,51,234,0.38),transparent_65%),linear-gradient(180deg,#090218_0%,#150535_48%,#090218_100%)]"
      />

      {/* Full-Screen Borderless Studio Viewport */}
      <div className="relative z-10 w-full max-w-[540px] mx-auto h-full flex flex-col justify-between overflow-hidden">
        {/* BORDERLESS FULL-BLEED BACKGROUND STAGE PER MODE */}
        {normalizedTabType === 'standard_live' && (
          <div className="absolute inset-0 z-0">
            {renderHostCameraSurface(true)}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#080217]/80 via-[#080217]/30 to-transparent z-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#080217]/95 via-[#080217]/55 to-transparent z-10"
            />
          </div>
        )}

        {normalizedTabType === 'voice' && (
          <div
            className={`absolute inset-0 z-0 ${studioSettings.backdropGradient}`}
          >
            {roomCoverUrl && (
              <img
                src={roomCoverUrl}
                alt="Voice Room Backdrop"
                className="absolute inset-0 w-full h-full object-cover opacity-30"
              />
            )}
            {/* Glowing Purple Horizontal Audio Equalizer Soundwaves across Full Stage */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 flex items-center justify-between gap-1 opacity-60"
            >
              {eqBars.map((baseH, idx) => (
                <span
                  key={idx}
                  className="w-1.5 sm:w-2 rounded-full bg-gradient-to-t from-[#9333EA] via-[#E879F9] to-[#F5D0FE] transition-[height] duration-100"
                  style={{
                    height: `${Math.min(125, Math.round(baseH * micBoost))}px`,
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {normalizedTabType === 'game_live' && (
          <div className="absolute inset-0 z-0 bg-[#0A051D]">
            {gameScreenStream ? (
              <video
                ref={gameScreenVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain bg-black"
              />
            ) : roomCoverUrl ? (
              <img
                src={roomCoverUrl}
                alt="Gaming Stream Cover"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-[radial-gradient(circle_at_55%_40%,rgba(56,189,248,0.22),transparent_60%),radial-gradient(circle_at_30%_75%,rgba(168,85,247,0.34),transparent_62%),linear-gradient(155deg,#0B102E_0%,#140836_55%,#09031C_100%)]" />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#080217]/80 via-[#080217]/25 to-transparent z-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#080217]/95 via-[#080217]/55 to-transparent z-10"
            />
          </div>
        )}

        {normalizedTabType === 'multi_guest' && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-0 ${studioSettings.backdropGradient}`}
          />
        )}

        {/* TOP HEADER & TITLE */}
        <div className="relative z-20 shrink-0">
          <header className="px-3 pt-[max(0.55rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2 bg-[#080217]/35 backdrop-blur-sm">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back"
                className="w-8 h-8 rounded-full bg-black/45 border border-white/25 text-white hover:border-[#F4D06F] flex items-center justify-center active:scale-95 transition-transform duration-75 cursor-pointer shrink-0"
              >
                <ArrowLeft size={16} />
              </button>
              <HirayaLogo size={26} compact showText showTagline={false} />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateWallet?.()}
                className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 min-h-[30px] rounded-full bg-black/50 border border-[#A855F7]/70 text-[11px] font-extrabold text-white hover:border-[#F4D06F] cursor-pointer tabular-nums active:scale-95 transition-transform duration-75"
                title="Recharge Diamonds"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0 drop-shadow-[0_0_6px_rgba(56,189,248,0.75)]"
                >
                  <polygon points="6,4 18,4 22,10 12,21 2,10" fill="#0EA5E9" />
                  <polygon points="6,4 18,4 16,10 8,10" fill="#7DD3FC" />
                  <polygon points="8,10 16,10 12,21" fill="#38BDF8" />
                  <polygon points="2,10 8,10 12,21" fill="#0284C7" />
                  <polygon points="16,10 22,10 12,21" fill="#0369A1" />
                  <polygon points="6,4 8,10 2,10" fill="#BAE6FD" />
                  <polygon points="18,4 22,10 16,10" fill="#38BDF8" />
                </svg>
                <span>{diamondBalance.toLocaleString()}</span>
                <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#1A0836] flex items-center justify-center shadow">
                  <Plus size={10} strokeWidth={3} />
                </span>
              </button>

              <NotificationCenter
                notifications={notifications}
                members={members}
                onNavigate={(section, targetId) => {
                  onNavigateNotification?.(section, targetId);
                }}
              />

              <button
                type="button"
                onClick={() => onNavigateProfile?.()}
                aria-label="Open Profile"
                className="rounded-full active:scale-95 transition-transform duration-75 cursor-pointer shrink-0"
              >
                <img
                  src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                  alt={myAccount.displayName}
                  className="w-8 h-8 rounded-full object-cover border-[1.5px] border-[#F4D06F] bg-[#14072C]"
                />
              </button>
            </div>
          </header>

          {/* MODE TITLE BAR: Icon + Live Setup / Mode Subtitle + (?) Help */}
          <div className="px-4 pt-1.5 pb-1 flex items-center justify-between">
            <div className="w-8" aria-hidden="true" />
            <div className="text-center">
              <div className="inline-flex items-center justify-center gap-1.5">
                <ActiveModeIcon
                  size={17}
                  className="text-[#F5D0FE] drop-shadow-[0_0_8px_rgba(232,121,249,0.75)]"
                />
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white drop-shadow">
                  Live Setup
                </h1>
              </div>
              <p className="text-[11px] font-medium text-[#EDE9FE]/90 -mt-0.5 drop-shadow">
                {activeMeta.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => toggleToolSheet('help')}
              aria-label="Live Setup Guide"
              className="w-8 h-8 rounded-full bg-black/45 border border-white/40 text-white hover:border-[#F4D06F] flex items-center justify-center cursor-pointer active:scale-95 transition-transform duration-75"
            >
              <HelpCircle size={15} />
            </button>
          </div>
        </div>

        {/* CENTER INTERACTIVE BORDERLESS STAGE */}
        <div className="relative z-20 flex-1 min-h-0 flex flex-col justify-center">
          {/* PANEL 1: MULTI-GUEST LIVE (Borderless full-height split grid) */}
          {normalizedTabType === 'multi_guest' && (
            <div className="w-full h-full px-1.5 py-1 grid grid-cols-12 gap-1.5">
              {/* Left Large Host Camera Tile (Borderless edge-to-edge) */}
              <div className="col-span-6 relative rounded-2xl overflow-hidden bg-black/35">
                {renderHostCameraSurface(false)}

                {/* Top-Left Circular Camera Switch Button */}
                <button
                  type="button"
                  onClick={onFlipPreviewCamera}
                  aria-label="Flip Front / Back Camera"
                  title="Switch Camera"
                  className="absolute top-2.5 left-2.5 z-20 w-8 h-8 rounded-full bg-black/55 border border-white/35 text-white hover:border-[#F4D06F] flex items-center justify-center cursor-pointer active:scale-95 transition-transform duration-75"
                >
                  <SwitchCamera size={14} />
                </button>

                {/* Room Title Overlay */}
                <button
                  type="button"
                  onClick={() => toggleToolSheet('more')}
                  className="absolute bottom-2 left-2 right-2 z-20 px-2.5 py-1 rounded-full bg-black/55 text-[10px] font-semibold text-white/95 truncate text-left cursor-pointer"
                >
                  {roomTitle.trim() || `${myAccount.displayName}'s Multi-Guest`}
                </button>
              </div>

              {/* Right 2x2 Guest Slot Grid (Borderless frosted glass tiles) */}
              <div className="col-span-6 grid grid-cols-2 grid-rows-2 gap-1.5">
                {[0, 1].map((slotIdx) => {
                  const assignedUid = invitedGuestUids[slotIdx];
                  const guest = assignedUid ? memberByUid.get(assignedUid) : undefined;
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => openInviteForSlot(slotIdx)}
                      className="relative rounded-2xl overflow-hidden bg-[#1D0844]/60 hover:bg-[#2C0B63]/75 flex flex-col items-center justify-center p-2 cursor-pointer active:scale-95 transition-transform duration-75"
                    >
                      {guest ? (
                        <>
                          <img
                            src={guest.profilePicture || '/hiraya-emblem.svg'}
                            alt={guest.displayName}
                            className="w-full h-full absolute inset-0 object-cover opacity-85"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                          <span className="relative z-10 mt-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-[10px] font-semibold text-white max-w-full truncate">
                            <Mic size={9} className="text-[#E879F9] shrink-0" />
                            <span className="truncate">{guest.displayName.split(' ')[0]}</span>
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="w-11 h-11 rounded-full bg-[#3B147E]/80 flex items-center justify-center text-[#F5D0FE]">
                            <Users size={18} />
                          </div>
                          <span className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 text-[10px] font-semibold text-[#F8F5FF]">
                            <Mic size={10} className="text-[#E879F9]" />
                            Guest {slotIdx + 1}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}

                {[2, 3].map((slotIdx) => {
                  const assignedUid = invitedGuestUids[slotIdx];
                  const guest = assignedUid ? memberByUid.get(assignedUid) : undefined;
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => openInviteForSlot(slotIdx)}
                      className="relative rounded-2xl overflow-hidden bg-[#140530]/60 hover:bg-[#250954]/75 flex flex-col items-center justify-center gap-1.5 p-2 cursor-pointer active:scale-95 transition-transform duration-75"
                    >
                      {guest ? (
                        <>
                          <img
                            src={guest.profilePicture || '/hiraya-emblem.svg'}
                            alt={guest.displayName}
                            className="w-full h-full absolute inset-0 object-cover opacity-85"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                          <span className="relative z-10 mt-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-[10px] font-semibold text-white max-w-full truncate">
                            <Mic size={9} className="text-[#E879F9] shrink-0" />
                            <span className="truncate">{guest.displayName.split(' ')[0]}</span>
                          </span>
                        </>
                      ) : (
                        <>
                          <Plus size={22} className="text-white/95" />
                          <span className="text-[10.5px] font-semibold text-[#E9D5FF]">
                            Invite Guest
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PANEL 2: STANDARD LIVE (Full-Screen Borderless Camera Overlay Controls) */}
          {normalizedTabType === 'standard_live' && (
            <div className="relative w-full h-full">
              <button
                type="button"
                onClick={onTogglePreviewCam}
                aria-label={previewCamOn ? 'Turn Camera Off' : 'Turn Camera On'}
                className="absolute top-2 left-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 text-[10px] font-semibold text-white cursor-pointer"
              >
                {previewCamOn ? <Video size={12} /> : <VideoOff size={12} />}
                <span>{previewCamOn ? 'Cam On' : 'Cam Off'}</span>
              </button>

              {/* Floating "Switch Camera" Pill */}
              <button
                type="button"
                onClick={onFlipPreviewCamera}
                className="absolute bottom-2 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 border border-white/30 text-[11px] font-bold text-white hover:border-[#F4D06F] cursor-pointer active:scale-95 transition-transform duration-75"
              >
                <SwitchCamera size={13} />
                <span>Switch Camera</span>
              </button>
            </div>
          )}

          {/* PANEL 3: VOICE ROOM LIVE (Borderless Cosmic Stage) */}
          {normalizedTabType === 'voice' && (
            <div className="relative w-full h-full flex items-center justify-center px-3">
              {/* Center Host + Left/Right 4 + Guest Nodes */}
              <div className="relative z-10 w-full flex items-center justify-between gap-2 max-w-[360px]">
                {/* Left 2 + Guest Circles */}
                <div className="flex flex-col gap-5 sm:gap-6">
                  {[0, 1].map((slotIdx) => {
                    const uid = invitedGuestUids[slotIdx];
                    const guest = uid ? memberByUid.get(uid) : undefined;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => openInviteForSlot(slotIdx)}
                        className="flex flex-col items-center gap-1 cursor-pointer group active:scale-95 transition-transform duration-75"
                      >
                        <span className="w-14 h-14 sm:w-15 sm:h-15 rounded-full bg-[#240B52]/75 border border-[#C084FC]/60 group-hover:border-[#F4D06F] shadow-[0_0_20px_rgba(168,85,247,0.55)] flex items-center justify-center text-white overflow-hidden">
                          {guest ? (
                            <img
                              src={guest.profilePicture || '/hiraya-emblem.svg'}
                              alt={guest.displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Plus size={20} />
                          )}
                        </span>
                        <span className="text-[11px] font-semibold text-[#F3E8FF] max-w-[68px] truncate">
                          {guest ? guest.displayName.split(' ')[0] : 'Guest'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Center Large Glowing Host Avatar + Overlapping "🎤 Host" Pill */}
                <div className="relative flex flex-col items-center justify-center">
                  <div className="relative p-1 rounded-full bg-gradient-to-b from-[#F5D0FE] via-[#C084FC] to-[#7C3AED] shadow-[0_0_36px_rgba(217,70,239,0.8)]">
                    <img
                      src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                      alt={myAccount.displayName}
                      className="w-26 h-26 sm:w-30 sm:h-30 rounded-full object-cover border-2 border-[#160535] bg-[#12042B]"
                    />
                  </div>
                  <span className="-mt-3.5 relative z-20 inline-flex items-center gap-1 px-4 py-1 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] border border-[#F5D0FE]/85 shadow-[0_0_16px_rgba(168,85,247,0.8)] text-xs font-bold text-white">
                    <Mic size={12} />
                    <span>Host</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleToolSheet('more')}
                    className="mt-2 px-2.5 py-0.5 rounded-full bg-black/45 text-[10px] font-semibold text-[#E9D5FF] cursor-pointer"
                  >
                    {maxSeats} Guest Seats
                  </button>
                </div>

                {/* Right 2 + Guest Circles */}
                <div className="flex flex-col gap-5 sm:gap-6">
                  {[2, 3].map((slotIdx) => {
                    const uid = invitedGuestUids[slotIdx];
                    const guest = uid ? memberByUid.get(uid) : undefined;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => openInviteForSlot(slotIdx)}
                        className="flex flex-col items-center gap-1 cursor-pointer group active:scale-95 transition-transform duration-75"
                      >
                        <span className="w-14 h-14 sm:w-15 sm:h-15 rounded-full bg-[#240B52]/75 border border-[#C084FC]/60 group-hover:border-[#F4D06F] shadow-[0_0_20px_rgba(168,85,247,0.55)] flex items-center justify-center text-white overflow-hidden">
                          {guest ? (
                            <img
                              src={guest.profilePicture || '/hiraya-emblem.svg'}
                              alt={guest.displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Plus size={20} />
                          )}
                        </span>
                        <span className="text-[11px] font-semibold text-[#F3E8FF] max-w-[68px] truncate">
                          {guest ? guest.displayName.split(' ')[0] : 'Guest'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {studioSettings.stickerBadge && (
                <span className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-full bg-black/55 text-[10px] font-bold text-[#FFF7D6]">
                  {studioSettings.stickerBadge}
                </span>
              )}
            </div>
          )}

          {/* PANEL 4: GAMING LIVE (Full-Bleed Borderless Game Stage + Floating PiP Host Cam) */}
          {normalizedTabType === 'game_live' && (
            <div className="relative w-full h-full">
              {!gameScreenStream && !roomCoverUrl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-[#1C1042]/85 shadow-[0_0_28px_rgba(168,85,247,0.45)] flex items-center justify-center mb-2.5">
                    <Monitor size={26} className="text-[#E879F9]" />
                  </div>
                  {canCaptureScreen ? (
                    <>
                      <p className="text-sm font-bold text-white">
                        Game Screen Capture
                      </p>
                      <p className="text-[11px] text-[#C4B5FD] mt-1 max-w-[270px]">
                        Preview your game window or screen now, or share automatically on Start Live.
                      </p>
                      <button
                        type="button"
                        onClick={onRequestGameScreen}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#7C3AED] text-[11px] font-bold text-white cursor-pointer active:scale-95 transition-transform duration-75 shadow-[0_0_18px_rgba(124,58,237,0.6)]"
                      >
                        <Monitor size={13} />
                        <span>Capture Game Screen</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-bold text-white">
                        Mobile Screen Capture Notice
                      </p>
                      <p className="text-[10.5px] text-[#C4B5FD] mt-1 max-w-[265px] leading-snug">
                        This mobile browser blocks background game capture. Use the HIRAYA Android app for screen capture, or set a game cover &amp; stream facecam + voice.
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleToolSheet('background')}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#240B52]/90 text-[10.5px] font-bold text-[#F4D06F] cursor-pointer"
                      >
                        <ImageIcon size={12} />
                        <span>Set Game Cover</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Top-left Live Screen Status Pill */}
              {gameScreenStream && (
                <div className="absolute top-2 left-3 z-20 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#10B981]/90 text-[10px] font-extrabold text-[#04140D]">
                    <Monitor size={11} />
                    <span>Screen Ready</span>
                  </span>
                  <button
                    type="button"
                    onClick={onStopGameScreen}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/65 text-[10px] font-semibold text-white cursor-pointer"
                  >
                    <MonitorOff size={11} />
                    <span>Stop</span>
                  </button>
                </div>
              )}

              {/* Top-right Gaming Title Tag */}
              <button
                type="button"
                onClick={() => toggleToolSheet('more')}
                className="absolute top-2 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 text-[10.5px] font-bold text-[#FFF7D6] cursor-pointer"
              >
                <Gamepad2 size={12} className="text-[#F4D06F]" />
                <span className="truncate max-w-[140px]">
                  {roomTitle.trim() || 'Gaming Live'}
                </span>
              </button>

              {/* Bottom-Left PiP Host Camera Window */}
              <div className="absolute bottom-2 left-3 z-20 w-26 h-20 sm:w-32 sm:h-24 rounded-xl overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.88)] bg-[#14072C]">
                {canRenderVideoPreview ? (
                  <video
                    ref={previewVideoRef}
                    autoPlay
                    playsInline
                    muted
                    style={
                      studioSettings.filterCss !== 'none'
                        ? { filter: studioSettings.filterCss }
                        : undefined
                    }
                    className={`w-full h-full object-cover ${
                      previewFacingMode === 'user' ? '-scale-x-100' : ''
                    }`}
                  />
                ) : (
                  <img
                    src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                    alt={myAccount.displayName}
                    className="w-full h-full object-cover"
                  />
                )}
                {canRenderVideoPreview && (
                  <button
                    type="button"
                    onClick={onFlipPreviewCamera}
                    aria-label="Flip PiP Camera"
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SwitchCamera size={10} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Compact non-blocking notice */}
          {(gameScreenError || previewError || roomError) && (
            <div className="absolute bottom-1 inset-x-3 z-30 flex items-center justify-center gap-2 text-[10.5px] text-[#FDA4AF] bg-black/60 rounded-full py-1 px-3 text-center">
              <span className="truncate">
                {roomError || gameScreenError || previewError}
              </span>
              {previewError && onRetryPreview && (
                <button
                  type="button"
                  onClick={onRetryPreview}
                  className="shrink-0 underline font-bold text-[#F4D06F] cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </div>

        {/* EXPANDABLE TOOL DRAWER */}
        {activeSheet && (
          <div className="relative z-30 mx-3 mb-2 rounded-2xl bg-[#160736]/96 border border-[#A855F7]/75 p-3 shadow-[0_0_28px_rgba(124,58,237,0.55)] max-h-[42vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#F4D06F] uppercase tracking-wider">
                {activeSheet === 'background' && 'Stage Background & Cover'}
                {activeSheet === 'filter' && 'Camera Filters'}
                {activeSheet === 'effects' && 'Stage Effects'}
                {activeSheet === 'sticker' && 'Live Stickers'}
                {activeSheet === 'music' && 'Voice Room Music Player'}
                {activeSheet === 'invite' &&
                  `Invite Guest · Seat ${activeInviteSlot + 1}`}
                {activeSheet === 'more' && 'Room Title & Settings'}
                {activeSheet === 'help' && 'Live Setup Guide'}
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="Close panel"
                className="w-7 h-7 rounded-full bg-[#240D54] text-[#DDD6FE] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>

            {activeSheet === 'background' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {STAGE_BACKDROPS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => handleSelectBackdrop(bg.id)}
                      className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                        studioSettings.backdropId === bg.id
                          ? 'border-[#F4D06F] bg-[#3B0764] text-[#FFF7D6]'
                          : 'border-[#4C1D95]/60 bg-[#0E0424] text-[#DDD6FE]'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#270D59] border border-[#F4D06F]/55 text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                  >
                    {uploadingCover ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <ImageIcon size={12} />
                    )}
                    <span>
                      {roomCoverUrl ? 'Change Cover Photo' : 'Upload Cover Photo'}
                    </span>
                  </button>
                  {roomCoverUrl && (
                    <button
                      type="button"
                      onClick={() => onChangeRoomCoverUrl('')}
                      className="text-[11px] text-[#FDA4AF] underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeSheet === 'filter' && (
              <div className="flex flex-wrap gap-1.5">
                {VIDEO_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleSelectFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                      studioSettings.filterId === f.id
                        ? 'border-[#F4D06F] bg-[#581C87] text-[#FFF7D6]'
                        : 'border-[#4C1D95]/60 bg-[#0E0424] text-[#DDD6FE]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            {activeSheet === 'effects' && (
              <div className="flex flex-wrap gap-1.5">
                {STAGE_EFFECTS.map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    onClick={() => handleSelectEffect(ef.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                      studioSettings.effectId === ef.id
                        ? 'border-[#F4D06F] bg-[#581C87] text-[#FFF7D6]'
                        : 'border-[#4C1D95]/60 bg-[#0E0424] text-[#DDD6FE]'
                    }`}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            )}

            {activeSheet === 'sticker' && (
              <div className="flex flex-wrap gap-1.5">
                {STAGE_STICKERS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleSelectSticker(st.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                      studioSettings.stickerBadge === st.badge
                        ? 'border-[#F4D06F] bg-[#581C87] text-[#FFF7D6]'
                        : 'border-[#4C1D95]/60 bg-[#0E0424] text-[#DDD6FE]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}

            {activeSheet === 'music' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {VOICE_MUSIC_TRACKS.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => {
                        setMusicTrackId(tr.id);
                        setMusicOn(true);
                        onChangeRoomCategory('Music & Singing');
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
                    onClick={() => setMusicOn((v) => !v)}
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
                    onChange={(e) => setMusicVolume(Number(e.target.value))}
                    aria-label="Music Volume"
                    className="flex-1 accent-[#F4D06F]"
                  />
                  <span className="text-[10.5px] font-bold text-[#DDD6FE] tabular-nums w-8 text-right">
                    {musicVolume}%
                  </span>
                </div>
              </div>
            )}

            {activeSheet === 'invite' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const assigned = invitedGuestUids[slotIdx];
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => setActiveInviteSlot(slotIdx)}
                        className={`flex-1 py-1.5 rounded-xl text-[10.5px] font-bold border cursor-pointer ${
                          activeInviteSlot === slotIdx
                            ? 'border-[#F4D06F] bg-[#581C87] text-[#FFF7D6]'
                            : 'border-[#4C1D95]/60 bg-[#0A031A] text-[#C4B5FD]'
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
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#C4B5FD]"
                  />
                  <input
                    type="text"
                    value={inviteSearch}
                    onChange={(e) => setInviteSearch(e.target.value)}
                    placeholder="Search HIRAYA member to invite..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#0A031A] border border-[#5B21B6]/70 text-xs text-white focus:outline-none focus:border-[#F4D06F]"
                  />
                </div>

                {invitedCount > 0 && (
                  <p className="text-[10.5px] text-[#34D399] font-semibold">
                    {invitedCount} guest invite{invitedCount > 1 ? 's' : ''} will be sent when you tap Start Live.
                  </p>
                )}

                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {invitableMembers.length === 0 ? (
                    <p className="text-[11px] text-[#C4B5FD] py-2 text-center">
                      No matching approved members found.
                    </p>
                  ) : (
                    invitableMembers.map((m) => {
                      const assignedSlot = invitedGuestUids.findIndex(
                        (u) => u === m.uid
                      );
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
                                <span>Seat {activeInviteSlot + 1}</span>
                              </>
                            ) : assignedSlot >= 0 ? (
                              <span>Seat {assignedSlot + 1}</span>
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
                    placeholder={`${myAccount.displayName}'s ${activeMeta.subtitle}`}
                    className="w-full px-3 py-2 rounded-xl bg-[#0A031A] border border-[#5B21B6]/70 text-xs text-white focus:outline-none focus:border-[#F4D06F]"
                  />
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

                <div className="flex items-center justify-between gap-2 bg-[#0A031A] border border-[#5B21B6]/60 rounded-xl px-3 py-2">
                  <span className="text-[11px] font-semibold text-[#F4D06F]">
                    Guest Seats
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={
                        maxSeats <=
                        (normalizedTabType === 'standard_live' ||
                        normalizedTabType === 'game_live'
                          ? 0
                          : 1)
                      }
                      onClick={() => onChangeMaxSeats(Math.max(0, maxSeats - 1))}
                      className="w-7 h-7 rounded-lg bg-[#220B4A] text-[#F4D06F] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="text-xs font-bold tabular-nums min-w-[52px] text-center">
                      {maxSeats} Seats
                    </span>
                    <button
                      type="button"
                      disabled={maxSeats >= maxAllowedSeats}
                      onClick={() =>
                        onChangeMaxSeats(Math.min(maxAllowedSeats, maxSeats + 1))
                      }
                      className="w-7 h-7 rounded-lg bg-[#220B4A] text-[#F4D06F] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SEAT_COUNT_PRESETS.filter((p) => p <= maxAllowedSeats).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onChangeMaxSeats(preset)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border cursor-pointer ${
                          maxSeats === preset
                            ? 'bg-[#7C3AED] border-[#F4D06F]/70 text-white'
                            : 'bg-[#0A031A] border-[#4C1D95]/60 text-[#DDD6FE]'
                        }`}
                      >
                        {preset} Seats
                      </button>
                    )
                  )}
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

            {activeSheet === 'help' && (
              <div className="space-y-1.5 text-[11px] text-[#DDD6FE] leading-relaxed">
                <p>
                  <strong className="text-[#F4D06F]">Multi-guest LIVE:</strong>{' '}
                  Host camera + up to 12 interactive video/voice guest seats. Tap any guest slot to invite members.
                </p>
                <p>
                  <strong className="text-[#F4D06F]">Standard LIVE:</strong>{' '}
                  Full-screen solo stage with front/back camera switching, filters, effects &amp; stickers.
                </p>
                <p>
                  <strong className="text-[#F4D06F]">Voice Room:</strong>{' '}
                  Audio lounge with central Host mic ring, ambient Music player &amp; 4+ guest seats.
                </p>
                <p>
                  <strong className="text-[#F4D06F]">Gaming LIVE:</strong>{' '}
                  Screen capture preview (where supported) + movable Picture-in-Picture facecam.
                </p>
              </div>
            )}
          </div>
        )}

        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          onChange={onUploadCoverFile}
          className="hidden"
        />

        {/* BOTTOM CONTROLS: Tool Row + Start Live Button + 4-Tab Mode Dock */}
        <div className="relative z-20 shrink-0 space-y-2.5 pt-2 bg-gradient-to-t from-[#080217]/95 via-[#080217]/75 to-transparent">
          {/* Tool Row tailored per Mode */}
          <div className="px-3.5">
            {normalizedTabType === 'voice' ? (
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => toggleToolSheet('background')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'background'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <ImageIcon size={18} />
                  <span className="text-[10px] font-semibold">Background</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('effects')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'effects'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <Sparkles size={18} />
                  <span className="text-[10px] font-semibold">Effect</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('music')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    musicOn || activeSheet === 'music'
                      ? 'bg-[#581C87] border-[#F4D06F] text-[#FDE68A] shadow-[0_0_12px_rgba(244,208,111,0.35)]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <Music size={18} />
                  <span className="text-[10px] font-semibold">Music</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('more')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'more'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <MoreHorizontal size={18} />
                  <span className="text-[10px] font-semibold">More</span>
                </button>
              </div>
            ) : normalizedTabType === 'game_live' ? (
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={onTogglePreviewCam}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    previewCamOn
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <Camera size={18} />
                  <span className="text-[10px] font-semibold">Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('background')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'background'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <ImageIcon size={18} />
                  <span className="text-[10px] font-semibold">Background</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('filter')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'filter'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <Wand2 size={18} />
                  <span className="text-[10px] font-semibold">Filter</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('more')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'more'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <MoreHorizontal size={18} />
                  <span className="text-[10px] font-semibold">More</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleToolSheet('background')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'background'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <ImageIcon size={17} />
                  <span className="text-[9.5px] font-semibold">Background</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('filter')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'filter'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <Wand2 size={17} />
                  <span className="text-[9.5px] font-semibold">Filter</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('effects')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'effects'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <Sparkles size={17} />
                  <span className="text-[9.5px] font-semibold">Effects</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('sticker')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'sticker'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <Smile size={17} />
                  <span className="text-[9.5px] font-semibold">Sticker</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('more')}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-2xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'more'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/50 text-[#F3E8FF]'
                  }`}
                >
                  <MoreHorizontal size={17} />
                  <span className="text-[9.5px] font-semibold">More</span>
                </button>
              </div>
            )}
          </div>

          {/* Primary Wide Glowing "((•)) Start Live" Button */}
          <div className="px-5">
            <button
              type="button"
              disabled={creatingRoom || (myAccount.isMuted && !isAdmin)}
              onClick={onStartLive}
              className="w-full h-12 sm:h-[52px] rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#7E22CE] border-2 border-[#E9D5FF]/80 shadow-[0_0_26px_rgba(168,85,247,0.78)] hover:brightness-110 text-base font-extrabold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-transform duration-75"
            >
              {creatingRoom ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Starting Live...</span>
                </>
              ) : (
                <>
                  <Radio size={18} />
                  <span>Start Live</span>
                </>
              )}
            </button>
          </div>

          {/* Fixed Bottom 4-Tab Mode Dock matching mockup */}
          <nav
            aria-label="Live Mode Switcher"
            className="grid grid-cols-4 border-t border-[#A855F7]/45 bg-[#11042B]/96 pb-[env(safe-area-inset-bottom)]"
          >
            {STUDIO_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = normalizedTabType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeRoomType(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 border-t-2 cursor-pointer transition-colors duration-100 ${
                    isActive
                      ? 'border-[#FACC15] bg-gradient-to-b from-[#B45309]/65 via-[#6B21A8]/75 to-[#1E0542]/95 text-[#FEF08A] shadow-[inset_0_4px_14px_rgba(250,204,21,0.25)]'
                      : 'border-transparent text-[#DDD6FE]/85 hover:text-white'
                  }`}
                >
                  <Icon
                    size={18}
                    className={isActive ? 'text-[#FDE047]' : 'text-[#E9D5FF]'}
                  />
                  <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
