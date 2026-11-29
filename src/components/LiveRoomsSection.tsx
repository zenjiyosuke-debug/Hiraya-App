import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  AudioPresets,
  ConnectionQuality,
  ConnectionState,
  DisconnectReason,
  LocalAudioTrack,
  LocalVideoTrack,
  LogLevel,
  LoggerNames,
  ParticipantEvent,
  Room,
  RoomEvent,
  Track,
  setLogLevel,
  type LocalTrackPublication,
  type Participant,
  type RemoteAudioTrack,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
  type TrackPublication,
  type VideoTrack,
} from 'livekit-client';

setLogLevel(LogLevel.silent, LoggerNames.Engine);
setLogLevel(LogLevel.silent, LoggerNames.Signal);
import {
  AudioLines,
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  Flame,
  Gamepad2,
  Gem,
  Gift,
  Heart,
  Loader2,
  Lock,
  Maximize2,
  Menu,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Monitor,
  MonitorOff,
  Music,
  PhoneOff,
  Plus,
  Radio,
  Send,
  ShieldCheck,
  Smile,
  Sofa,
  Sparkles,
  SwitchCamera,
  Swords,
  Trophy,
  Unlock,
  UserMinus,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  Wand2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import type {
  FollowRelation,
  GiftTransaction,
  HirayaEvent,
  LiveRoom,
  LiveRoomMessage,
  LiveRoomSeat,
  LiveRoomType,
  LiveRoomViewer,
  LiveRoomYouTubeState,
  LiveSeatRequest,
  MemberDirectoryProfile,
  NotificationItem,
  PkBattle,
  RankingBadgeSummary,
  RankingCategory,
  RankingPeriod,
  RoomDailyTaskDoc,
  RoomTopSupporterItem,
  UserAccount,
  VirtualGiftItem,
  WalletAccount,
} from '../types/community';
import {
  claimFirstAvailableSeat,
  claimLiveRoomSeat,
  createLiveRoom,
  decodeYouTubeSyncSystemMessage,
  encodeYouTubeSyncSystemText,
  endLiveRoom,
  fetchLiveRoomOccupiedSeats,
  incrementLiveRoomHearts,
  isYouTubeSyncSystemText,
  leaveLiveRoomSeat,
  removeLiveRoomViewer,
  requestLiveKitToken,
  requestLiveSeat,
  respondLiveSeatRequest,
  sendLiveRoomMessage,
  subscribeLiveRoomMessages,
  subscribeLiveRooms,
  subscribeLiveRoomSeats,
  subscribeLiveRoomViewers,
  subscribeLiveSeatRequests,
  updateLiveRoomAdmins,
  updateLiveRoomDetails,
  updateLiveRoomHostNetworkStatus,
  updateLiveRoomLockedSeats,
  updateLiveRoomMaxSeats,
  updateLiveRoomPeakViewers,
  updateLiveRoomSeatNetworkStatus,
  updateLiveRoomSeatState,
  updateLiveRoomSetup,
  updateLiveRoomYouTubeVideo,
  upsertLiveRoomViewer,
  type YouTubeSearchVideoItem,
} from '../services/liveRoomService';
import {
  addLiveWatchSeconds,
  computeRoomTaskStats,
  markHostedLiveToday,
} from '../utils/missionTracking';
import {
  createPkBattleInvite,
  DEFAULT_VIRTUAL_GIFTS,
  endPkBattle,
  recordRoomHeatEvent,
  respondToPkBattle,
  sendVirtualGift,
  subscribeRoomDailyTask,
} from '../services/hirayaEconomyService';
import {
  createNotificationRecord,
  toggleFollowUser,
} from '../services/communityService';
import { fetchUserRankingBadges } from '../services/rankingService';
import {
  fetchActivePkBattlesFromServer,
  fetchRoomTopSupporters,
  requestRandomPkMatchOnServer,
} from '../services/discoveryService';
import { auth } from '../firebase';
import { uploadLiveCover } from '../services/storageService';
import { NeonCorners } from './NeonCorners';
import {
  STAGE_EFFECTS,
  STAGE_STICKERS,
  VIDEO_FILTERS,
  createDefaultStudioSettings,
  extractRoomSetupConfig,
  MULTI_GUEST_STEP_SEATS,
  NEUTRAL_BEAUTY_VALUES,
  loadPersistedLiveSetup,
  resolveRoomVisualSetup,
  savePersistedLiveSetup,
  type LiveAccessMode,
  type MicDecorId,
  type StudioAppliedSettings,
  type VoiceWaveId,
} from './live/liveSetupTypes';
import {
  IsolatedMicWaveAvatarRing,
  MicWaveAvatarRing,
} from './live/MicWaveAvatarRing';
import { giftAnimationManager } from '../utils/giftAnimationManager';
import { performanceManager } from '../utils/performanceManager';
import { viewportStabilizer } from '../utils/viewportStabilizer';
import {
  liveRoomVolatileStore,
  useIsUserSpeaking,
  useSeatSpeakingLevel,
} from '../utils/liveRoomVolatileStore';
import { BoundedDedupeSet, createFrameBatcher } from '../utils/networkClient';
import { enterFullscreenSafe, exitFullscreenSafe } from '../utils/fullscreen';
import {
  COLOR_FILTER_PRESETS,
  resolveColorFilterPreset,
} from './live/camera/presetRegistry';
import type { BeforeAfterMode, FaceAnchors } from './live/beautyEngine';
import { LiveEffectStickerOverlay } from './live/LiveEffectStickerOverlay';
import type { LiveStreamMediaProcessor } from './live/actual/LiveStreamMediaProcessor';
import { acquireCameraVideoTrack } from './live/actual/cameraUtils';
import {
  ActualLiveHeader,
  type ViewerAvatarStackItem,
} from './live/actual/ActualLiveHeader';
import { LiveNetworkIndicator } from './live/actual/LiveNetworkIndicator';
import { ActualMultiGuestGrid } from './live/actual/ActualMultiGuestGrid';
import { PublicPrivateJoinModal } from './live/actual/PublicPrivateJoinModal';
import { BeanIcon, SeatBeansPill } from './live/actual/BeanBadge';
import {
  ActualLiveChatAndToolbar,
  EndLiveConfirmationDialog,
  LeaveLiveConfirmationDialog,
  PostLiveSummaryModal,
  type ActualLiveChatItem,
  type LiveComposerCommand,
  type LiveMusicDisplayState,
  type LiveTimerDisplayState,
  type PostLiveSummaryData,
} from './live/actual/ActualLiveChatAndToolbar';
import type { ThreeLineMenuTab } from './live/actual/ThreeLineMenuSheet';
import type {
  LiveAnimationToolItem,
  LiveStickerItem,
  MicFramePresetId,
  StageFlyingSticker,
} from './live/actual/liveOverlaysTypes';
import {
  LiveGuestActionSheet,
  type LiveGuestActionTarget,
} from './live/actual/LiveGuestActionSheet';
import { LiveSelfControlSheet } from './live/actual/LiveSelfControlSheet';
import { LiveStickersSheet } from './live/actual/LiveStickersSheet';
import { StageStickerEffectsLayer } from './live/actual/StageStickerEffectsLayer';
import type { GiftVideoEffectType } from './live/RoseBouquetOverlay';

const EMPTY_SPEAKING_LEVELS: Record<string, VoiceLevel> = {};

const LiveSetupStudio = lazy(() =>
  import('./live/LiveSetupStudio').then((m) => ({ default: m.LiveSetupStudio }))
);
const ViewerListAndProfileModal = lazy(() =>
  import('./live/actual/ViewerListAndProfileModal').then((m) => ({
    default: m.ViewerListAndProfileModal,
  }))
);
const YouTubeCleanPlayer = lazy(() =>
  import('./live/actual/YouTubeCleanPlayer').then((m) => ({
    default: m.YouTubeCleanPlayer,
  }))
);
const ThreeLineMenuSheet = lazy(() =>
  import('./live/actual/ThreeLineMenuSheet').then((m) => ({
    default: m.ThreeLineMenuSheet,
  }))
);
const LivePkBattleModal = lazy(() =>
  import('./live/actual/LivePkBattleModal').then((m) => ({
    default: m.LivePkBattleModal,
  }))
);
const LiveRankingSheet = lazy(() =>
  import('./live/actual/LiveRankingSheet').then((m) => ({
    default: m.LiveRankingSheet,
  }))
);
const LiveTasksShowdownSheet = lazy(() =>
  import('./live/actual/LiveTasksShowdownSheet').then((m) => ({
    default: m.LiveTasksShowdownSheet,
  }))
);
const LiveGiftAnimationLayer = lazy(() =>
  import('./live/RoseBouquetOverlay').then((m) => ({
    default: m.LiveGiftAnimationLayer,
  }))
);
import {
  LIVE_AMBIENT_TRACKS,
  addPhoneMusicFiles,
  getLivePlaybackAudioContext,
  getPhoneMusicBroadcastTrack,
  getPhoneMusicSnapshot,
  nextPhoneMusicTrack,
  playPhoneMusicTrack,
  playSeatJoinChime,
  prevPhoneMusicTrack,
  removePhoneMusicTrack,
  resumeLivePlaybackAudioContext,
  seekPhoneMusicTo,
  setLiveAmbientMusicMuted,
  setPhoneMusicLoop,
  setPhoneMusicMonitorMuted,
  setPhoneMusicMuted,
  setPhoneMusicVolume,
  startLiveAmbientMusic,
  stopLiveAmbientMusic,
  stopPhoneMusic,
  subscribePhoneMusicSnapshot,
  syncBrowserAudioSessionMode,
  togglePhoneMusicPlayPause,
  type LiveAmbientTrack,
  type LivePhoneMusicSnapshot,
} from '../utils/liveSound';

const MAX_SEATS_LIMIT = 12;
const ROOM_CHAT_TOPIC = 'hiraya-room-chat';
const QUICK_REACTIONS = ['💜', '🔥', '👑', '👏', '✨'] as const;
const VOICE_STAGE_DEFAULT_ANCHORS: FaceAnchors = {
  detected: false,
  confidence: 0,
  faceCenter: { x: 0.5, y: 0.44 },
  faceWidth: 0.34,
  faceHeight: 0.44,
  rollAngle: 0,
  forehead: { x: 0.5, y: 0.24 },
  leftEye: { x: 0.42, y: 0.4 },
  rightEye: { x: 0.58, y: 0.4 },
  eyeWidth: 0.08,
  leftBrow: { x: 0.42, y: 0.35 },
  rightBrow: { x: 0.58, y: 0.35 },
  noseTip: { x: 0.5, y: 0.48 },
  noseBridge: { x: 0.5, y: 0.4 },
  mouthCenter: { x: 0.5, y: 0.58 },
  mouthWidth: 0.14,
  mouthHeight: 0.04,
  leftCheek: { x: 0.38, y: 0.51 },
  rightCheek: { x: 0.62, y: 0.51 },
  jawLeft: { x: 0.35, y: 0.56 },
  jawRight: { x: 0.65, y: 0.56 },
  chin: { x: 0.5, y: 0.66 },
};

type VoiceLevel = 0 | 1 | 2 | 3;
type CameraFacingMode = 'user' | 'environment';

function getGiftOverlayEffect(
  giftId?: string,
  giftName?: string
): GiftVideoEffectType | null {
  const lower = (giftName || '').toLowerCase();
  if (giftId === 'gift_supercar' || lower.includes('super car') || lower.includes('supercar')) {
    return 'supercar';
  }
  if (giftId === 'gift_rose_bouquet' || lower.includes('rose bouquet')) {
    return 'rose_bouquet';
  }
  return null;
}

interface RoomChatPacket {
  id: string;
  type:
    | 'chat'
    | 'reaction'
    | 'join'
    | 'gift'
    | 'room_ended'
    | 'timer_sync'
    | 'music_sync'
    | 'youtube_sync'
    | 'seat_sticker'
    | 'mic_frame';
  uid: string;
  name: string;
  avatar: string;
  role: string;
  text: string;
  giftId?: string;
  giftName?: string;
  giftIcon?: string;
  giftDiamonds?: number;
  giftBeans?: number;
  giftTxId?: string;
  receiverUid?: string;
  receiverName?: string;
  targetUid?: string;
  targetName?: string;
  stickerId?: string;
  stickerEmoji?: string;
  stickerLabel?: string;
  micFrameId?: string;
  timerId?: string;
  timerAction?: 'set' | 'pause' | 'resume' | 'clear';
  timerDurationSec?: number;
  timerEndsAtMs?: number;
  timerPausedRemainingSec?: number | null;
  timerLabel?: string;
  musicAction?: 'update' | 'clear';
  musicTitle?: string;
  musicPlaying?: boolean;
  musicCurrentSec?: number;
  musicDurationSec?: number;
  musicSource?: 'phone' | 'ambient';
  youtubeVideo?: LiveRoomYouTubeState | null;
  ts: number;
}

interface LiveTimerSyncRecord {
  id: string;
  label: string;
  durationSec: number;
  endsAtMs: number | null;
  pausedRemainingSec: number | null;
  status: 'running' | 'paused' | 'finished';
}

const MODE_META: Record<
  LiveRoomType,
  { label: string; shortLabel: string; description: string; defaultSeats: number; maxAllowed: number }
> = {
  standard_live: {
    label: 'Standard LIVE',
    shortLabel: 'LIVE',
    description: 'Solo camera stage with optional co-hosts (0–4 guest slots).',
    defaultSeats: 2,
    maxAllowed: 4,
  },
  multi_guest: {
    label: 'Multi-guest LIVE',
    shortLabel: 'Multi-Guest',
    description: 'Interactive camera & voice grid (4, 6, 9, or 12 seats).',
    defaultSeats: 5,
    maxAllowed: 12,
  },
  voice: {
    label: 'Voice Room',
    shortLabel: 'Voice Room',
    description: 'Audio lounge with dedicated Host + 3–11 guest mic seats.',
    defaultSeats: 8,
    maxAllowed: 12,
  },
  video: {
    label: 'Video Room',
    shortLabel: 'Video Room',
    description: 'Multi-cam party grid up to 12 total seats + front/back cam.',
    defaultSeats: 8,
    maxAllowed: 12,
  },
  game_live: {
    label: 'Game LIVE',
    shortLabel: 'Game LIVE',
    description: 'Screen capture & squad voice commentary stage.',
    defaultSeats: 4,
    maxAllowed: 4,
  },
  camera: {
    label: 'Video Room',
    shortLabel: 'Video Room',
    description: 'Multi-cam stage with up to 12 guest seats.',
    defaultSeats: 8,
    maxAllowed: 12,
  },
};

function isCameraCapableRoom(rt: LiveRoomType): boolean {
  return rt !== 'voice';
}

function isMultiGuestStageRoom(rt: LiveRoomType): boolean {
  return rt === 'multi_guest' || rt === 'video' || rt === 'camera';
}

function quantizeLevel(level: number, wasSpeaking: boolean): VoiceLevel {
  const onset = wasSpeaking ? 0.075 : 0.125;
  if (level >= 0.42) return 3;
  if (level >= 0.22) return 2;
  if (level >= onset) return 1;
  return 0;
}

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.max(0, n));
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

const LivePkCountdownBadge = memo(function LivePkCountdownBadge({
  endsAtMs,
}: {
  endsAtMs?: number | null;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAtMs) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [endsAtMs]);

  const remainingSec = endsAtMs
    ? Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000))
    : 0;

  return (
    <span className="px-2 py-0.5 rounded bg-[#DC2626] text-white text-[10px] font-extrabold tabular-nums">
      {formatDuration(remainingSec)}
    </span>
  );
});

const LiveSeatVideo = memo(function LiveSeatVideo({
  track,
  isLocal,
  mirror,
  filterCss,
  fit = 'cover',
}: {
  track: VideoTrack;
  isLocal: boolean;
  mirror: boolean;
  filterCss?: string;
  fit?: 'cover' | 'contain';
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
      el.pause();
      el.srcObject = null;
    };
  }, [track]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={isLocal}
      style={filterCss && filterCss !== 'none' ? { filter: filterCss } : undefined}
      className={`w-full h-full transform-gpu ${
        fit === 'cover' ? 'object-cover object-center' : 'object-contain bg-transparent'
      } ${mirror ? '-scale-x-100' : ''}`}
    />
  );
});

const LiveRemoteAudioElement = memo(function LiveRemoteAudioElement({
  track,
  isMuted,
}: {
  track: RemoteAudioTrack;
  isMuted: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const webAudioCtx = getLivePlaybackAudioContext();
    const isMusicTrack = track.source === Track.Source.ScreenShareAudio;

    if (webAudioCtx && webAudioCtx.state !== 'closed') {
      try {
        const plugins: AudioNode[] = [];
        if (!isMusicTrack) {
          // Warm vocal fullness + presence for voice rooms over phone speakers
          const lowWarmth = webAudioCtx.createBiquadFilter();
          lowWarmth.type = 'lowshelf';
          lowWarmth.frequency.value = 135;
          lowWarmth.gain.value = 2.4;

          const presence = webAudioCtx.createBiquadFilter();
          presence.type = 'peaking';
          presence.frequency.value = 3200;
          presence.Q.value = 1.1;
          presence.gain.value = 1.6;
          plugins.push(lowWarmth, presence);
        }

        const speakerCompressor = webAudioCtx.createDynamicsCompressor();
        speakerCompressor.threshold.value = isMusicTrack ? -8 : -16;
        speakerCompressor.knee.value = 16;
        speakerCompressor.ratio.value = isMusicTrack ? 2.0 : 2.8;
        speakerCompressor.attack.value = 0.005;
        speakerCompressor.release.value = 0.14;
        plugins.push(speakerCompressor);

        track.setWebAudioPlugins(plugins);
      } catch {
        // Proceed with direct Web Audio mix without plugins
      }
    }

    track.attach(el);

    if (webAudioCtx) {
      // LiveKit webAudioMix plays through AudioContext.destination (STREAM_MUSIC);
      // keep the underlying <audio> element muted so there is zero double-playback or Call-mode routing.
      el.volume = 0;
      el.muted = true;
      track.setVolume(isMutedRef.current ? 0 : 1);
      if (!isMutedRef.current) {
        void resumeLivePlaybackAudioContext();
      }
      void el.play().catch(() => {});
    } else {
      el.volume = 1;
      el.muted = isMutedRef.current;
      if (!isMutedRef.current) {
        void el.play().catch(() => {});
      }
    }

    return () => {
      track.detach(el);
      if (webAudioCtx) {
        try {
          track.setWebAudioPlugins([]);
        } catch {
          // Ignore teardown errors
        }
      }
    };
  }, [track]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const webAudioCtx = getLivePlaybackAudioContext();
    if (webAudioCtx) {
      el.volume = 0;
      el.muted = true;
      track.setVolume(isMuted ? 0 : 1);
      if (!isMuted) {
        void resumeLivePlaybackAudioContext();
      }
    } else {
      el.muted = isMuted;
      if (!isMuted) {
        el.volume = 1;
        void el.play().catch(() => {});
      }
    }
  }, [track, isMuted]);

  return <audio ref={audioRef} autoPlay playsInline muted className="hidden" />;
});

const IsolatedVoiceBackdropRings = memo(function IsolatedVoiceBackdropRings({
  hostUid,
  isHostMicOn,
}: {
  hostUid?: string | null;
  isHostMicOn: boolean;
}) {
  const speaking = useIsUserSpeaking(hostUid) && isHostMicOn;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-[22%] -translate-y-1/2 flex items-center justify-center"
    >
      <div
        className={`relative w-56 h-56 rounded-full border border-[#C084FC]/18 transition-opacity duration-300 ${
          speaking ? 'opacity-85' : 'opacity-45'
        }`}
      >
        <span className="absolute inset-6 rounded-full border border-[#E879F9]/20" />
        <span className="absolute inset-12 rounded-full border border-[#C084FC]/24" />
      </div>
    </div>
  );
});

const IsolatedMicBorderBox = memo(function IsolatedMicBorderBox({
  uid,
  micOn,
  enabled,
  activeClass,
  idleClass,
  className = '',
  children,
}: {
  uid?: string | null;
  micOn: boolean;
  enabled: boolean;
  activeClass: string;
  idleClass: string;
  className?: string;
  children: ReactNode;
}) {
  const speaking = useSeatSpeakingLevel(uid) > 0 && micOn;
  return (
    <div className={`${className} ${enabled && speaking ? activeClass : idleClass}`}>
      {children}
    </div>
  );
});

const DirectCountdownStageVideo = memo(function DirectCountdownStageVideo({
  stream,
  mirror,
  filterCss,
}: {
  stream: MediaStream;
  mirror: boolean;
  filterCss?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    void el.play().catch(() => {});
    return () => {
      el.pause();
      el.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      style={filterCss && filterCss !== 'none' ? { filter: filterCss } : undefined}
      className={`pointer-events-none w-full h-full object-cover object-center transform-gpu ${
        mirror ? '-scale-x-100' : ''
      }`}
    />
  );
});

const IsolatedGamingSquadPill = memo(function IsolatedGamingSquadPill({
  seat,
  seatIndex,
  isMe,
  seatConnecting,
  isHost,
  onTapUser,
  onKickSeat,
}: {
  seat: LiveRoomSeat;
  seatIndex: number;
  isMe: boolean;
  seatConnecting: boolean;
  isHost: boolean;
  onTapUser: (uid: string) => void;
  onKickSeat: (seatIndex: number) => void;
}) {
  const isSpeaking = useSeatSpeakingLevel(seat.uid) > 0 && Boolean(seat.isMicOn);
  return (
    <div
      data-stage-uid={seat.uid}
      role="button"
      tabIndex={0}
      onClick={() => onTapUser(seat.uid)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTapUser(seat.uid);
        }
      }}
      title={`${seat.displayName}${isMe ? ' (You)' : ''}`}
      className={`relative inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/65 text-[9.5px] font-bold text-white tabular-nums cursor-pointer border ${
        isSpeaking ? 'border-[#34D399]' : 'border-white/20'
      }`}
    >
      <img
        src={seat.avatarUrl || '/hiraya-emblem.svg'}
        alt={`Seat ${seatIndex + 1}`}
        className="w-3.5 h-3.5 rounded-full object-cover"
      />
      <span>{seatIndex + 1}</span>
      {seatConnecting ? (
        <Loader2 size={8} className="text-[#FBBF24] animate-spin shrink-0" />
      ) : seat.isMicOn ? (
        <Mic size={8} className="text-[#34D399]" />
      ) : null}
      {isHost && !isMe && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onKickSeat(seatIndex);
          }}
          aria-label={`Remove ${seat.displayName}`}
          className="text-[#FDA4AF] hover:text-white cursor-pointer"
        >
          <X size={9} />
        </button>
      )}
    </div>
  );
});

interface LiveSeatTileProps {
  seatIndex: number;
  seat?: LiveRoomSeat;
  roomType: LiveRoomType;
  myUid: string;
  isLocalCameraOn: boolean;
  localFacingMode: CameraFacingMode;
  videoTrack?: VideoTrack;
  voiceLevel?: VoiceLevel;
  beansCount?: number;
  networkStatus?: 'stable' | 'weak' | 'connecting';
  isRoomAdmin?: boolean;
  canKick: boolean;
  canTakeEmptySeat: boolean;
  isLocked?: boolean;
  canToggleLock?: boolean;
  micFrameId?: string;
  micDecorId?: MicDecorId;
  voiceWaveId?: VoiceWaveId;
  variant?: 'card' | 'borderless' | 'multi_card' | 'voice_circle' | 'mini';
  onTakeSeat: (seatIndex: number) => void;
  onKickSeat: (seatIndex: number) => void;
  onToggleLock?: (seatIndex: number) => void;
  onTapUser?: (uid: string) => void;
}

const LiveSeatTile = memo(function LiveSeatTile({
  seatIndex,
  seat,
  roomType: _roomType,
  myUid,
  isLocalCameraOn,
  localFacingMode,
  videoTrack,
  voiceLevel: voiceLevelProp,
  beansCount = 0,
  networkStatus,
  isRoomAdmin = false,
  canKick,
  canTakeEmptySeat,
  isLocked = false,
  canToggleLock = false,
  micFrameId: _micFrameId,
  micDecorId = 'heart',
  voiceWaveId = 'none',
  variant = 'borderless',
  onTakeSeat,
  onKickSeat,
  onToggleLock,
  onTapUser,
}: LiveSeatTileProps) {
  const volatileLevel = useSeatSpeakingLevel(seat?.uid);
  const voiceLevel = voiceLevelProp ?? (volatileLevel as VoiceLevel);
  const isSpeaking = voiceLevel > 0 && Boolean(seat?.isMicOn);
  const isMe = seat?.uid === myUid;
  const seatDisplayNumber = seatIndex + 1;
  const effectiveNetStatus = networkStatus ?? seat?.networkStatus ?? 'stable';
  const isSeatConnecting = Boolean(
    seat && (effectiveNetStatus === 'connecting' || effectiveNetStatus === 'weak')
  );
  const isCamActive = Boolean(
    seat &&
      videoTrack &&
      !videoTrack.isMuted &&
      (isMe ? isLocalCameraOn : seat.isCameraOn)
  );

  if (variant === 'voice_circle') {
    return (
      <div
        data-seat-slot-box="true"
        className="relative flex flex-col items-center select-none"
      >
        {seat ? (
          <div className="relative flex flex-col items-center">
            <SeatBeansPill count={beansCount} compact className="mb-1 relative z-20" />
            <div className="relative" data-stage-uid={seat.uid}>
              <MicWaveAvatarRing
                voiceWaveId={voiceWaveId}
                speaking={isSpeaking}
                level={voiceLevel}
                compact
              >
                <button
                  type="button"
                  onClick={() => onTapUser?.(seat.uid)}
                  aria-label={`View ${seat.displayName} controls`}
                  className={`relative w-13 h-13 sm:w-15 sm:h-15 rounded-full overflow-hidden flex items-center justify-center cursor-pointer touch-manipulation ${
                    isMe
                      ? 'ring-1 ring-[#F4D06F]/80'
                      : 'ring-1 ring-white/25'
                  } bg-[#240B52]/85`}
                >
                  <img
                    src={seat.avatarUrl || '/hiraya-emblem.svg'}
                    alt={`Seat ${seatDisplayNumber}`}
                    className="w-full h-full object-cover"
                  />
                  {isSeatConnecting && (
                    <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                      <Loader2 size={14} className="text-[#FBBF24] animate-spin" />
                    </div>
                  )}
                </button>
              </MicWaveAvatarRing>

              {canKick && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onKickSeat(seatIndex);
                  }}
                  title="Remove from seat"
                  className="absolute -top-1 -right-1 w-4.5 h-4.5 rounded-full bg-black/80 text-[#FDA4AF] hover:text-white flex items-center justify-center cursor-pointer z-20"
                >
                  <UserMinus size={9} />
                </button>
              )}
            </div>

            <span className="-mt-1.5 relative z-20 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#1C073E]/90 text-[9px] font-extrabold text-[#F4D06F] tabular-nums shadow-[0_0_10px_rgba(124,58,237,0.45)]">
              {isRoomAdmin && (
                <ShieldCheck size={8} className="text-[#34D399] shrink-0" />
              )}
              <span>{seatDisplayNumber}</span>
              {seat.isMicOn && (
                <Mic size={8} className="text-[#34D399] shrink-0" />
              )}
            </span>
          </div>
        ) : (
          <div className="relative flex flex-col items-center">
            <button
              type="button"
              disabled={isLocked || !canTakeEmptySeat}
              onClick={() => onTakeSeat(seatIndex)}
              aria-label={isLocked ? `Seat ${seatDisplayNumber} locked` : `Seat ${seatDisplayNumber}`}
              className={`w-13 h-13 sm:w-15 sm:h-15 rounded-full flex items-center justify-center transition-transform duration-75 ${
                isLocked
                  ? 'bg-[#170632]/85 text-[#FDA4AF]/80 cursor-not-allowed'
                  : 'bg-[#21094A]/80 shadow-[0_0_16px_rgba(168,85,247,0.4)] text-white cursor-pointer disabled:opacity-50 disabled:cursor-default active:scale-95'
              }`}
            >
              {isLocked ? (
                <Lock size={15} />
              ) : micDecorId === 'sofa' ? (
                <Sofa size={16} />
              ) : micDecorId === 'heart' ? (
                <Heart size={16} className="text-rose-300" />
              ) : micDecorId === 'crown' ? (
                <Crown size={16} className="text-amber-300" />
              ) : (
                <Plus size={18} />
              )}
            </button>

            {canToggleLock && onToggleLock && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleLock(seatIndex);
                }}
                title={isLocked ? `Unlock seat ${seatDisplayNumber}` : `Lock seat ${seatDisplayNumber}`}
                aria-label={isLocked ? `Unlock seat ${seatDisplayNumber}` : `Lock seat ${seatDisplayNumber}`}
                className={`absolute -top-1 -right-1 w-4.5 h-4.5 rounded-full flex items-center justify-center cursor-pointer shadow ${
                  isLocked
                    ? 'bg-[#3A0C18] text-[#FDA4AF]'
                    : 'bg-[#12042B]/90 text-[#E9D5FF] hover:text-[#F4D06F]'
                }`}
              >
                {isLocked ? <Unlock size={9} /> : <Lock size={9} />}
              </button>
            )}

            <span className="-mt-1.5 relative z-10 min-w-[18px] h-4 px-1.5 rounded-full bg-[#190738]/90 text-[9px] font-bold text-[#C4B5FD] flex items-center justify-center tabular-nums">
              {seatDisplayNumber}
            </span>
          </div>
        )}
      </div>
    );
  }

  const containerClasses =
    variant === 'mini'
      ? `relative rounded-lg overflow-hidden w-[58px] h-[68px] shrink-0 flex flex-col justify-between select-none transition-colors duration-100 touch-manipulation ${
          isCamActive && isSpeaking
            ? 'ring-1 ring-inset ring-[#34D399]/85 bg-[#121C22]/85'
            : seat
            ? 'bg-[#1D0844]/75 border border-white/14'
            : 'bg-[#140530]/65 hover:bg-[#250954]/80 border border-white/10'
        }`
      : `relative rounded-lg overflow-hidden h-full min-h-[112px] flex flex-col justify-between select-none transition-colors duration-100 touch-manipulation ${
          isCamActive && isSpeaking
            ? 'ring-1 ring-inset ring-[#34D399]/85 bg-[#121C22]/80'
            : seat
            ? 'bg-[#1D0844]/70 border border-white/14'
            : 'bg-[#140530]/65 hover:bg-[#250954]/75 border border-white/10'
        }`;

  return (
    <div
      data-seat-slot-box="true"
      data-stage-uid={seat?.uid}
      onClick={seat && onTapUser ? () => onTapUser(seat.uid) : undefined}
      role={seat && onTapUser ? 'button' : undefined}
      tabIndex={seat && onTapUser ? 0 : undefined}
      onKeyDown={
        seat && onTapUser
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onTapUser(seat.uid);
              }
            }
          : undefined
      }
      className={`${containerClasses} ${seat && onTapUser ? 'cursor-pointer' : ''}`}
    >

      {/* Live Camera Video Surface — when off, falls back to faded self-avatar + centered circular avatar */}
      {isCamActive && videoTrack ? (
        <div className="absolute inset-0 z-0 bg-[#070312]">
          <LiveSeatVideo
            track={videoTrack}
            isLocal={isMe}
            mirror={isMe && localFacingMode === 'user'}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_112%_96%_at_50%_45%,transparent_52%,rgba(8,2,23,0.48)_86%,rgba(8,2,23,0.8)_100%)] pointer-events-none" />
        </div>
      ) : seat ? (
        <div className="absolute inset-0 z-0 bg-[#150633] overflow-hidden pointer-events-none">
          <img
            src={seat.avatarUrl || '/hiraya-emblem.svg'}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover opacity-25 scale-105"
          />
          <div className="absolute inset-0 bg-[#0D0322]/45" />
        </div>
      ) : null}

      {/* Top Overlay Row (Number + Beans Counter + Host Kick/Lock) */}
      <div className={`relative z-10 flex items-center justify-between gap-1 ${variant === 'mini' ? 'px-1 pt-1' : 'px-1.5 pt-1.5'}`}>
        <span className="min-w-[16px] h-4 px-1 rounded-full bg-black/50 text-[8.5px] font-extrabold text-[#F4D06F] flex items-center justify-center tabular-nums">
          {seatDisplayNumber}
        </span>

        {seat ? (
          <div className="flex items-center gap-0.5 shrink-0">
            <SeatBeansPill count={beansCount} compact />
            {canKick && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onKickSeat(seatIndex);
                }}
                title="Remove from seat"
                className="w-4 h-4 rounded-full bg-black/80 text-[#FDA4AF] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <UserMinus size={8} />
              </button>
            )}
          </div>
        ) : canToggleLock && onToggleLock ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLock(seatIndex);
            }}
            title={isLocked ? `Unlock seat ${seatDisplayNumber}` : `Lock seat ${seatDisplayNumber}`}
            aria-label={isLocked ? `Unlock seat ${seatDisplayNumber}` : `Lock seat ${seatDisplayNumber}`}
            className={`w-4.5 h-4.5 rounded-full flex items-center justify-center cursor-pointer ${
              isLocked
                ? 'bg-[#3A0C18]/90 text-[#FDA4AF]'
                : 'bg-black/65 text-[#E9D5FF] hover:text-[#F4D06F]'
            }`}
          >
            {isLocked ? <Unlock size={8.5} /> : <Lock size={8.5} />}
          </button>
        ) : null}
      </div>

      {/* Center Stage: Avatar OR Plus/Lock Icon */}
      {seat ? (
        !isCamActive ? (
          <div className="relative z-10 flex items-center justify-center flex-1 px-1">
            <MicWaveAvatarRing
              voiceWaveId={voiceWaveId}
              speaking={isSpeaking}
              level={voiceLevel}
              compact={variant === 'mini'}
            >
              <img
                src={seat.avatarUrl || '/hiraya-emblem.svg'}
                alt={`Seat ${seatDisplayNumber}`}
                className={`relative z-10 ${
                  variant === 'mini' ? 'w-8 h-8' : 'w-12 h-12 sm:w-14 sm:h-14'
                } rounded-full object-cover ${
                  isMe ? 'ring-1 ring-[#F4D06F]' : 'ring-1 ring-white/30'
                }`}
              />
            </MicWaveAvatarRing>
          </div>
        ) : (
          <div className="flex-1" />
        )
      ) : (
        <button
          type="button"
          disabled={isLocked || !canTakeEmptySeat}
          onClick={() => onTakeSeat(seatIndex)}
          aria-label={isLocked ? `Seat ${seatDisplayNumber} locked` : `Seat ${seatDisplayNumber}`}
          className="relative z-10 flex-1 flex items-center justify-center cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed group"
        >
          <span
            className={`${
              variant === 'mini' ? 'w-6 h-6' : 'w-9 h-9'
            } rounded-full flex items-center justify-center transition-colors ${
              isLocked
                ? 'bg-[#311026]/85 text-[#FDA4AF]'
                : 'bg-[#3B147E]/85 group-hover:bg-[#5B21B6] text-[#F5D0FE]'
            }`}
          >
            {isLocked ? (
              <Lock size={variant === 'mini' ? 10 : 14} />
            ) : micDecorId === 'sofa' ? (
              <Sofa size={variant === 'mini' ? 11 : 15} />
            ) : micDecorId === 'heart' ? (
              <Heart size={variant === 'mini' ? 11 : 15} className="text-rose-300" />
            ) : micDecorId === 'crown' ? (
              <Crown size={variant === 'mini' ? 11 : 15} className="text-amber-300" />
            ) : (
              <Plus size={variant === 'mini' ? 12 : 16} />
            )}
          </span>
        </button>
      )}

      {/* Bottom Mic (Shown Only When Mic Open) & Admin Icon */}
      {seat && (
        <div className="relative z-10 flex items-center justify-center gap-0.5 px-1 pb-1 min-h-[20px]">
          {isRoomAdmin && (
            <span className="w-4 h-4 rounded-full bg-[#7C3AED]/85 flex items-center justify-center">
              <ShieldCheck size={8} className="text-[#F4D06F]" />
            </span>
          )}
          {seat.isMicOn && (
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center ${
                isSpeaking
                  ? 'bg-[#10B981] text-[#03130B]'
                  : 'bg-[#082418]/90 text-[#34D399]'
              }`}
              title="Mic Active"
            >
              <Mic size={8} />
            </span>
          )}
        </div>
      )}

      {isSeatConnecting && (
        <div className="pointer-events-none absolute inset-0 z-20 bg-black/55 flex items-center justify-center">
          <Loader2
            size={variant === 'mini' ? 12 : 16}
            className="text-[#FBBF24] animate-spin"
          />
        </div>
      )}
    </div>
  );
});

interface LiveRoomsSectionProps {
  myAccount: UserAccount | null;
  isAdmin: boolean;
  isVisible: boolean;
  isMinimized: boolean;
  filterMode?: 'all' | 'live' | 'voice' | 'video';
  preloadedRooms?: LiveRoom[];
  initialJoinRoomId?: string | null;
  onConsumeInitialRoom?: () => void;
  openSetupTrigger?: { nonce: number; mode?: LiveRoomType } | null;
  wallet?: WalletAccount;
  events?: HirayaEvent[];
  pkBattles?: PkBattle[];
  members?: MemberDirectoryProfile[];
  follows?: FollowRelation[];
  giftTransactions?: GiftTransaction[];
  notifications?: NotificationItem[];
  onNavigateHome?: () => void;
  onNavigateWallet?: () => void;
  onNavigateProfile?: () => void;
  onNavigateNotification?: (section: string, targetId?: string) => void;
  onStartDirectMessage?: (member: MemberDirectoryProfile) => Promise<void> | void;
  onBackFromLiveSetup?: () => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onActiveRoomChange?: (hasRoom: boolean) => void;
  onOpenAuth: () => void;
}

export const LiveRoomsSection = memo(function LiveRoomsSection({
  myAccount,
  isAdmin,
  isVisible,
  isMinimized,
  filterMode = 'all',
  preloadedRooms,
  initialJoinRoomId,
  onConsumeInitialRoom,
  openSetupTrigger,
  wallet,
  events = [],
  pkBattles = [],
  members = [],
  follows = [],
  giftTransactions = [],
  notifications = [],
  onNavigateHome,
  onNavigateWallet,
  onNavigateProfile,
  onNavigateNotification,
  onStartDirectMessage,
  onBackFromLiveSetup,
  onMinimize,
  onMaximize,
  onActiveRoomChange,
  onOpenAuth,
}: LiveRoomsSectionProps) {
  const [rooms, setRooms] = useState<LiveRoom[]>(() => preloadedRooms ?? []);
  const [roomsLoading, setRoomsLoading] = useState(
    () => !(preloadedRooms && preloadedRooms.length > 0)
  );

  // Live Setup state (immediately rendered when Live tab is visible without activeRoom)
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomType, setNewRoomType] = useState<LiveRoomType>('multi_guest');
  const [newRoomMaxSeats, setNewRoomMaxSeats] = useState<number>(5);
  const [newRoomCategory, setNewRoomCategory] = useState<string>('Just Chatting');
  const [newRoomEventTitle, setNewRoomEventTitle] = useState<string>('');
  const [newRoomCoverUrl, setNewRoomCoverUrl] = useState<string>('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [liveAccessMode, setLiveAccessMode] = useState<LiveAccessMode>('public');
  const [newRoomRestricted, setNewRoomRestricted] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);

  const [studioSettings, setStudioSettings] = useState<StudioAppliedSettings>(
    () => createDefaultStudioSettings()
  );
  const [invitedGuestUids, setInvitedGuestUids] = useState<Array<string | null>>(
    () => Array<string | null>(12).fill(null)
  );
  const [setupHydratedUid, setSetupHydratedUid] = useState<string | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [sendingInvites, setSendingInvites] = useState(false);

  useEffect(() => {
    const uid = myAccount?.uid;
    if (!uid || setupHydratedUid === uid) return;
    const saved = loadPersistedLiveSetup(uid);
    if (saved) {
      if (saved.roomType) setNewRoomType(saved.roomType);
      if (typeof saved.roomTitle === 'string') setNewRoomTitle(saved.roomTitle);
      if (typeof saved.roomCategory === 'string') setNewRoomCategory(saved.roomCategory);
      if (typeof saved.roomEventTitle === 'string') {
        setNewRoomEventTitle(saved.roomEventTitle);
      }
      if (typeof saved.roomCoverUrl === 'string') {
        setNewRoomCoverUrl(saved.roomCoverUrl);
      }
      if (typeof saved.maxSeats === 'number') {
        const needsThreeMin =
          saved.roomType === 'multi_guest' ||
          saved.roomType === 'video' ||
          saved.roomType === 'camera' ||
          saved.roomType === 'voice';
        setNewRoomMaxSeats(
          needsThreeMin && saved.maxSeats < 3 ? 3 : saved.maxSeats
        );
      }
      if (saved.accessMode === 'public' || saved.accessMode === 'private') {
        setLiveAccessMode(saved.accessMode);
      }
      if (typeof saved.restricted === 'boolean') {
        setNewRoomRestricted(saved.restricted);
      }
      if (saved.studioSettings) {
        setStudioSettings((prev) => ({
          ...prev,
          ...saved.studioSettings,
        }));
      }
    }
    setSetupHydratedUid(uid);
  }, [myAccount?.uid, setupHydratedUid]);

  useEffect(() => {
    const uid = myAccount?.uid;
    if (!uid || setupHydratedUid !== uid) return;
    const timerId = window.setTimeout(() => {
      savePersistedLiveSetup(uid, {
        roomType: newRoomType,
        roomTitle: newRoomTitle,
        roomCategory: newRoomCategory,
        roomEventTitle: newRoomEventTitle,
        roomCoverUrl: newRoomCoverUrl,
        maxSeats: newRoomMaxSeats,
        accessMode: liveAccessMode,
        restricted: newRoomRestricted,
        studioSettings: {
          ...studioSettings,
          accessMode: liveAccessMode,
        },
      });
    }, 350);
    return () => window.clearTimeout(timerId);
  }, [
    myAccount?.uid,
    setupHydratedUid,
    newRoomType,
    newRoomTitle,
    newRoomCategory,
    newRoomEventTitle,
    newRoomCoverUrl,
    newRoomMaxSeats,
    liveAccessMode,
    newRoomRestricted,
    studioSettings,
  ]);

  // Setup Camera, Mic & Game Screen Preview
  const [previewFacingMode, setPreviewFacingMode] = useState<CameraFacingMode>('user');
  const [previewCamOn, setPreviewCamOn] = useState(true);
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewRetryNonce, setPreviewRetryNonce] = useState(0);
  const [gameScreenStream, setGameScreenStream] = useState<MediaStream | null>(null);
  const [gameScreenError, setGameScreenError] = useState<string | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const gameScreenStreamRef = useRef<MediaStream | null>(null);

  // Active room & LiveKit session state
  const [activeRoom, setActiveRoom] = useState<LiveRoom | null>(null);
  const [seats, setSeats] = useState<LiveRoomSeat[]>([]);
  const [seatRequests, setSeatRequests] = useState<LiveSeatRequest[]>([]);
  const [dbRoomMessages, setDbRoomMessages] = useState<LiveRoomMessage[]>([]);
  const [dailyTaskDoc, setDailyTaskDoc] = useState<RoomDailyTaskDoc | null>(null);
  const [connState, setConnState] = useState<ConnectionState>(
    ConnectionState.Disconnected
  );
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null);
  const [hasConnectedInSession, setHasConnectedInSession] = useState(false);
  const hasConnectedRoomRef = useRef<string | null>(null);
  const [updatingSeatCount, setUpdatingSeatCount] = useState(false);
  const [endingRoom, setEndingRoom] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);
  const [participantCount, setParticipantCount] = useState(0);
  const [participantAvatars, setParticipantAvatars] = useState<string[]>([]);
  const [sessionStartedAtMs, setSessionStartedAtMs] = useState(0);
  const sessionStartedAtMsRef = useRef(0);

  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [isCameraEnabled, setIsCameraEnabled] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<CameraFacingMode>('user');
  const [flippingCamera, setFlippingCamera] = useState(false);
  const [hostRemoteMicOn, setHostRemoteMicOn] = useState(false);
  const [canPublishMedia, setCanPublishMedia] = useState(false);
  const [videoTracksByUid, setVideoTracksByUid] = useState<Record<string, VideoTrack>>({});
  const [screenTracksByUid, setScreenTracksByUid] = useState<Record<string, VideoTrack>>({});
  const [remoteAudioTracks, setRemoteAudioTracks] = useState<
    Record<string, RemoteAudioTrack>
  >({});

  // Chat, Reactions, Gifts & PK Battle UI state
  const [packetMessages, setPacketMessages] = useState<RoomChatPacket[]>([]);
  const [floatingGiftBanner, setFloatingGiftBanner] = useState<{
    sender: string;
    giftIcon: string;
    giftName: string;
    receiver: string;
    diamonds: number;
  } | null>(null);
  const [recentGiftToasts, setRecentGiftToasts] = useState<
    Array<{
      key: string;
      sender: string;
      giftIcon: string;
      giftName: string;
      count: number;
    }>
  >([]);
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);
  const [giftReceiverUid, setGiftReceiverUid] = useState('');
  const [sendingGift, setSendingGift] = useState(false);
  const [pkModalOpen, setPkModalOpen] = useState(false);
  const [pkBusy, setPkBusy] = useState(false);
  const [serverPkBattles, setServerPkBattles] = useState<PkBattle[]>([]);
  const [roomTopSupporters, setRoomTopSupporters] = useState<
    RoomTopSupporterItem[]
  >([]);
  const [requestingSeat, setRequestingSeat] = useState(false);

  // Enhanced Live POV Controls: Signal, Speaker Mute, Join Prompt, Effects/Music/Guests/More/Ranking, Hearts, Follow, Draggable Mini-Player
  const [signalQuality, setSignalQuality] = useState<'stable' | 'weak'>(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'weak' : 'stable'
  );
  const [networkStatusByUid, setNetworkStatusByUid] = useState<
    Record<string, 'stable' | 'weak' | 'connecting'>
  >({});
  const [togglingAdminUid, setTogglingAdminUid] = useState<string | null>(null);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const isSpeakerMutedRef = useRef(false);
  isSpeakerMutedRef.current = isSpeakerMuted;
  const [giftCountBadge, setGiftCountBadge] = useState(0);
  const [activeSheet, setActiveSheet] = useState<
    null | 'music' | 'effects' | 'guests' | 'more' | 'ranking'
  >(null);
  const [activeMusicId, setActiveMusicId] = useState<LiveAmbientTrack['id'] | null>(null);
  const [phoneMusic, setPhoneMusic] = useState<LivePhoneMusicSnapshot>(() =>
    getPhoneMusicSnapshot()
  );
  const phoneMusicRef = useRef<LivePhoneMusicSnapshot>(phoneMusic);
  phoneMusicRef.current = phoneMusic;
  const [remoteLiveMusic, setRemoteLiveMusic] = useState<
    (LiveMusicDisplayState & { updatedAtMs: number }) | null
  >(null);
  const musicPubRef = useRef<LocalTrackPublication | null>(null);
  const musicLocalTrackRef = useRef<LocalAudioTrack | null>(null);
  const musicSyncInFlightRef = useRef(false);
  const displayedLiveMusicRef = useRef<LiveMusicDisplayState | null>(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [followingBusy, setFollowingBusy] = useState(false);
  const [joinPromptState, setJoinPromptState] = useState<{
    room: LiveRoom;
    openCount: number;
    mode: 'public_prompt' | 'private_request';
  } | null>(null);
  const [liveGiftBeansMap, setLiveGiftBeansMap] = useState<
    Record<string, { roomId: string; receiverUid: string; beans: number }>
  >({});
  const joinPromptTimerRef = useRef<number | null>(null);
  const clearJoinPromptTimer = useCallback(() => {
    if (joinPromptTimerRef.current !== null) {
      window.clearTimeout(joinPromptTimerRef.current);
      joinPromptTimerRef.current = null;
    }
  }, []);
  const [joiningFromPrompt, setJoiningFromPrompt] = useState(false);
  const [updatingLock, setUpdatingLock] = useState(false);

  // Actual Multi-Guest LIVE state: Three-Line Menu, Viewer List/Profile, Fullscreen, Summary, Real-time Video Pipeline
  const [threeLineMenuOpen, setThreeLineMenuOpen] = useState(false);
  const [threeLineMenuTab, setThreeLineMenuTab] =
    useState<ThreeLineMenuTab>('hub');
  const threeLineMenuOpenRef = useRef(threeLineMenuOpen);
  threeLineMenuOpenRef.current = threeLineMenuOpen;
  const threeLineMenuTabRef = useRef(threeLineMenuTab);
  threeLineMenuTabRef.current = threeLineMenuTab;
  const [syncedYouTubeVideo, setSyncedYouTubeVideo] =
    useState<LiveRoomYouTubeState | null>(null);
  const activeYouTubeVideoRef = useRef<LiveRoomYouTubeState | null>(null);
  const youtubePlaybackSnapshotRef = useRef<{
    isPlaying: boolean;
    positionSec: number;
  }>({ isPlaying: true, positionSec: 0 });
  const handleYouTubePlaybackProgress = useCallback(
    (snap: { isPlaying: boolean; positionSec: number }) => {
      youtubePlaybackSnapshotRef.current = snap;
    },
    []
  );
  const [beforeAfterMode, setBeforeAfterMode] = useState<BeforeAfterMode>('off');
  const [usingMediaPipeline, setUsingMediaPipeline] = useState(false);
  const [uploadingCustomBg, setUploadingCustomBg] = useState(false);
  const [roomViewers, setRoomViewers] = useState<LiveRoomViewer[]>([]);
  const [viewersLoading, setViewersLoading] = useState(false);
  const [viewersError, setViewersError] = useState<string | null>(null);
  const [livekitViewerUids, setLivekitViewerUids] = useState<string[]>([]);
  const [viewerModalOpen, setViewerModalOpen] = useState(false);
  const [viewerProfileUid, setViewerProfileUid] = useState<string | null>(null);
  const [rankingSheetOpen, setRankingSheetOpen] = useState(false);
  const [rankingSheetTab, setRankingSheetTab] =
    useState<RankingCategory>('region_room');
  const [rankingSheetPeriod, setRankingSheetPeriod] =
    useState<RankingPeriod>('hourly');
  const [rankingBadgesByUid, setRankingBadgesByUid] = useState<
    Record<string, RankingBadgeSummary[]>
  >({});
  const [tasksSheetOpen, setTasksSheetOpen] = useState(false);
  const [guestActionTargetUid, setGuestActionTargetUid] = useState<string | null>(null);
  const [selfControlOpen, setSelfControlOpen] = useState(false);
  const [stickersSheetOpen, setStickersSheetOpen] = useState(false);
  const [activeEventInfo, setActiveEventInfo] = useState<{
    event: HirayaEvent;
    slideIdx: number;
  } | null>(null);
  const [composerCommand, setComposerCommand] = useState<LiveComposerCommand | null>(null);
  const [flyingStickers, setFlyingStickers] = useState<StageFlyingSticker[]>([]);
  const flyingStickerTimersRef = useRef<Record<string, number>>({});
  const [micFrameByUid, setMicFrameByUid] = useState<Record<string, MicFramePresetId>>(
    {}
  );
  const myMicFrameRef = useRef<MicFramePresetId>('none');

  useEffect(() => {
    const timersRef = flyingStickerTimersRef;
    return () => {
      Object.values(timersRef.current).forEach((t) => window.clearTimeout(t));
      timersRef.current = {};
    };
  }, []);

  useEffect(() => {
    const uid = myAccount?.uid;
    if (!uid) return;
    try {
      const saved = window.localStorage.getItem('hiraya_my_mic_frame') as
        | MicFramePresetId
        | null;
      if (saved) {
        myMicFrameRef.current = saved;
        setMicFrameByUid((prev) =>
          prev[uid] === saved ? prev : { ...prev, [uid]: saved }
        );
      }
    } catch {
      // Ignore storage errors
    }
  }, [myAccount?.uid]);

  const triggerSeatStickerOverlay = useCallback(
    (
      targetUid: string,
      emoji: string,
      label: string,
      senderName?: string,
      senderUid?: string,
      targetName?: string,
      senderAvatar?: string,
      stickerId?: string
    ) => {
      if (!targetUid || !emoji) return;
      const now = Date.now();
      const id = `stk_${now}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: StageFlyingSticker = {
        id,
        senderUid,
        senderName: senderName || 'Guest',
        senderAvatar: senderAvatar || undefined,
        targetUid,
        targetName: targetName || '',
        stickerId: stickerId || undefined,
        emoji,
        label,
        createdAtMs: now,
        expiresAtMs: now + 3050,
      };
      setFlyingStickers((prev) => [...prev.slice(-5), entry]);
      flyingStickerTimersRef.current[id] = window.setTimeout(() => {
        delete flyingStickerTimersRef.current[id];
        setFlyingStickers((prev) => prev.filter((item) => item.id !== id));
      }, 3050);
    },
    []
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [goLiveCountdown, setGoLiveCountdown] = useState<3 | 2 | 1 | null>(null);
  const goLiveCountdownRef = useRef<3 | 2 | 1 | null>(null);
  goLiveCountdownRef.current = goLiveCountdown;
  const [countdownPreviewStream, setCountdownPreviewStream] = useState<MediaStream | null>(null);
  const countdownPreviewStreamRef = useRef<MediaStream | null>(null);
  const countdownTimersRef = useRef<number[]>([]);
  const countdownCancelRef = useRef(false);
  const [endLiveConfirmOpen, setEndLiveConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [leavingRoom, setLeavingRoom] = useState(false);
  const [postLiveSummary, setPostLiveSummary] =
    useState<PostLiveSummaryData | null>(null);
  const isChatFocusedRef = useRef(false);
  const isMinimizedRef = useRef(isMinimized);
  isMinimizedRef.current = isMinimized;
  const [roomTimerRecord, setRoomTimerRecord] =
    useState<LiveTimerSyncRecord | null>(null);
  const roomTimerRecordRef = useRef<LiveTimerSyncRecord | null>(null);
  roomTimerRecordRef.current = roomTimerRecord;
  const [swipeSwitchHint, setSwipeSwitchHint] = useState<string | null>(null);
  const baseStageHeightPx = useSyncExternalStore(
    viewportStabilizer.subscribe,
    () => viewportStabilizer.getSnapshot().stableHeightPx,
    () => 760
  );

  const stageRootRef = useRef<HTMLElement | null>(null);
  const stageShellRef = useRef<HTMLDivElement | null>(null);
  const stageDragTrackRef = useRef<HTMLDivElement | null>(null);
  const prevPreviewRef = useRef<HTMLDivElement | null>(null);
  const nextPreviewRef = useRef<HTMLDivElement | null>(null);
  const stageDragRafRef = useRef<number | null>(null);
  const stageSnapTimerRef = useRef<number | null>(null);
  const suppressNextStageClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const swipeHintTimerRef = useRef<number | null>(null);
  const stageSwipeRef = useRef<{
    mode: 'touch' | 'mouse';
    startX: number;
    startY: number;
    lastY: number;
    startTime: number;
    phase: 'pending' | 'dragging' | 'cancelled';
    scrollEl: HTMLElement | null;
    startScrollTop: number;
    candidateCount: number;
  } | null>(null);
  const wheelDragRef = useRef<{
    dy: number;
    startTime: number;
    candidateCount: number;
  } | null>(null);
  const wheelIdleTimerRef = useRef<number | null>(null);
  const isSwipeBlockedRef = useRef(false);
  const baseStageHeightRef = useRef<number>(baseStageHeightPx);
  baseStageHeightRef.current = baseStageHeightPx;
  const autoJoinTargetRef = useRef<string | null>(null);
  const mediaProcessorRef = useRef<LiveStreamMediaProcessor | null>(null);
  const pendingHeartBatchRef = useRef(0);
  const heartFlushTimerRef = useRef<number | null>(null);
  const peakViewersRef = useRef(1);
  const seenViewerUidsRef = useRef<Set<string>>(new Set());
  const sessionDiamondsRef = useRef(0);
  const sessionFollowersAtStartRef = useRef(0);
  const lastSeatSyncedKeyRef = useRef<string | null>(null);
  const pendingChatTsMapRef = useRef<Map<string, number>>(new Map());
  const lastSyncedNetStatusRef = useRef<string | null>(null);
  const studioSettingsRef = useRef(studioSettings);
  studioSettingsRef.current = studioSettings;
  const beforeAfterModeRef = useRef(beforeAfterMode);
  beforeAfterModeRef.current = beforeAfterMode;
  const voiceStageAnchorsRef = useRef<FaceAnchors>(VOICE_STAGE_DEFAULT_ANCHORS);

  // Draggable Minimized Player state (GPU-composited translate3d via rAF)
  const [miniPos, setMiniPos] = useState<{ x: number; y: number } | null>(null);
  const miniPlayerRef = useRef<HTMLDivElement | null>(null);
  const miniLiveCoordsRef = useRef<{ x: number; y: number } | null>(null);
  const miniRafRef = useRef<number | null>(null);
  const miniDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const livekitRoomRef = useRef<Room | null>(null);
  const connectAttemptIdRef = useRef(0);
  const isConnectingRef = useRef(false);
  const disconnectingPromiseRef = useRef<Promise<void> | null>(null);
  const reconnectRetryTimerRef = useRef<number | null>(null);
  const autoReconnectAttemptsRef = useRef(0);
  const connectToLiveKitRoomRef = useRef<
    | ((
        roomDoc: LiveRoom,
        wantPublish: boolean,
        initialMedia?: {
          enableCamera?: boolean;
          autoEnableMic?: boolean;
          enableScreenShare?: boolean;
          preCapturedScreenStream?: MediaStream | null;
          facingMode?: CameraFacingMode;
          preserveSeat?: boolean;
          suppressJoinPacket?: boolean;
        }
      ) => Promise<Room | null>)
    | null
  >(null);
  const activeSeatRef = useRef<{ roomId: string; seatIndex: number } | null>(null);
  const activeRoomRef = useRef<LiveRoom | null>(null);
  activeRoomRef.current = activeRoom;
  const roomsRef = useRef<LiveRoom[]>(rooms);
  roomsRef.current = rooms;
  const mySeatRef = useRef<LiveRoomSeat | null>(null);
  const seatsRef = useRef<LiveRoomSeat[]>(seats);
  seatsRef.current = seats;
  const hasActivePkRef = useRef(false);
  const seenActiveRoomInFeedRef = useRef(false);
  const myAccountRef = useRef<UserAccount | null>(myAccount);
  myAccountRef.current = myAccount;

  const localAnalyserRef = useRef<{
    ctx: AudioContext;
    analyser: AnalyserNode;
    timeData: Uint8Array<ArrayBuffer>;
    freqData: Uint8Array<ArrayBuffer>;
    source: MediaStreamAudioSourceNode;
  } | null>(null);
  const localNoiseFloorRef = useRef<number>(0.015);
  const activeSpeakersRef = useRef<Set<string>>(new Set());
  const holdUntilRef = useRef<Record<string, number>>({});
  const prevLevelsRef = useRef<Record<string, VoiceLevel>>({});
  const lastTriggerNonceRef = useRef<number>(0);
  const seenGiftKeysRef = useRef<BoundedDedupeSet<string>>(
    new BoundedDedupeSet<string>(500)
  );
  const roomJoinedAtMsRef = useRef<number>(Date.now());
  const giftBannerTimerRef = useRef<number | null>(null);
  const prevSeatRosterRef = useRef<{ roomId: string; uids: Set<string>; initialized: boolean }>({
    roomId: '',
    uids: new Set<string>(),
    initialized: false,
  });

  const isApproved = Boolean(
    myAccount && (myAccount.accountStatus === 'approved' || isAdmin)
  );
  const isHost = Boolean(
    activeRoom && myAccount && activeRoom.hostUid === myAccount.uid
  );
  const canControlYouTube = Boolean(
    activeRoom &&
      myAccount &&
      (activeRoom.hostUid === myAccount.uid ||
        activeRoom.adminIds?.includes(myAccount.uid) ||
        isAdmin)
  );
  const activeYouTubeVideo = syncedYouTubeVideo;
  activeYouTubeVideoRef.current = activeYouTubeVideo;

  const latestDbYouTubeSync = useMemo(() => {
    if (!activeRoom) return null;
    for (let i = dbRoomMessages.length - 1; i >= 0; i -= 1) {
      const m = dbRoomMessages[i];
      if (m.roomId !== activeRoom.id) continue;
      if (m.type !== 'system' || !isYouTubeSyncSystemText(m.text)) continue;
      const isAuthorizedSender =
        m.senderUid === activeRoom.hostUid ||
        Boolean(activeRoom.adminIds?.includes(m.senderUid));
      if (!isAuthorizedSender) continue;
      const decoded = decodeYouTubeSyncSystemMessage(m);
      if (decoded.found) {
        return { msgId: m.id, video: decoded.video };
      }
    }
    return null;
  }, [dbRoomMessages, activeRoom]);

  const roomDocYouTubeKey = activeRoom?.youtubeVideo
    ? `${activeRoom.id}:${activeRoom.youtubeVideo.videoId}:${activeRoom.youtubeVideo.isPlaying ? '1' : '0'}:${activeRoom.youtubeVideo.startedAtMs}`
    : `${activeRoom?.id ?? ''}:none`;
  const prevRoomIdForYtRef = useRef<string | null>(null);
  const prevRoomDocYtKeyRef = useRef<string>('');
  const prevMsgYtIdRef = useRef<string | null>(null);

  useEffect(() => {
    const currRoomId = activeRoom?.id ?? null;
    if (prevRoomIdForYtRef.current !== currRoomId) {
      prevRoomIdForYtRef.current = currRoomId;
      prevRoomDocYtKeyRef.current = roomDocYouTubeKey;
      prevMsgYtIdRef.current = latestDbYouTubeSync?.msgId ?? null;
      setSyncedYouTubeVideo(
        activeRoom?.youtubeVideo ?? latestDbYouTubeSync?.video ?? null
      );
      return;
    }

    if (prevRoomDocYtKeyRef.current !== roomDocYouTubeKey) {
      prevRoomDocYtKeyRef.current = roomDocYouTubeKey;
      setSyncedYouTubeVideo(activeRoom?.youtubeVideo ?? null);
    }
  }, [activeRoom?.id, activeRoom?.youtubeVideo, roomDocYouTubeKey, latestDbYouTubeSync]);

  useEffect(() => {
    const nextMsgId = latestDbYouTubeSync?.msgId ?? null;
    if (!nextMsgId || prevMsgYtIdRef.current === nextMsgId) return;
    prevMsgYtIdRef.current = nextMsgId;
    setSyncedYouTubeVideo(latestDbYouTubeSync?.video ?? null);
  }, [latestDbYouTubeSync]);

  const canCaptureScreen = useMemo(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return false;
    }
    const w = window as unknown as {
      HirayaAndroidBridge?: { startScreenCapture?: () => void };
      AndroidBridge?: { startScreenCapture?: () => void };
    };
    return Boolean(
      navigator.mediaDevices?.getDisplayMedia ||
        w.HirayaAndroidBridge?.startScreenCapture ||
        w.AndroidBridge?.startScreenCapture
    );
  }, []);

  const wasVisibleRef = useRef(false);

  // Sync setup mode from App route navigation (Default: Standard LIVE on Live tab entry)
  useEffect(() => {
    const justOpened = isVisible && !wasVisibleRef.current;
    wasVisibleRef.current = isVisible;

    if (openSetupTrigger && openSetupTrigger.nonce !== lastTriggerNonceRef.current) {
      lastTriggerNonceRef.current = openSetupTrigger.nonce;
      const requestedMode = openSetupTrigger.mode ?? 'standard_live';
      setNewRoomType(requestedMode);
      setNewRoomMaxSeats(MODE_META[requestedMode].defaultSeats);
      return;
    }

    if (justOpened || !openSetupTrigger) {
      const nextMode: LiveRoomType =
        filterMode === 'voice'
          ? 'voice'
          : filterMode === 'video'
          ? 'multi_guest'
          : 'standard_live';
      setNewRoomType(nextMode);
      setNewRoomMaxSeats(MODE_META[nextMode].defaultSeats);
    }
  }, [isVisible, filterMode, openSetupTrigger]);

  // Inform App.tsx whether user has an active live session
  useEffect(() => {
    onActiveRoomChange?.(Boolean(activeRoom));
  }, [activeRoom, onActiveRoomChange]);

  // Reuse App.tsx preloadedRooms stream when provided instead of opening a duplicate Firestore listener
  useEffect(() => {
    if (!isApproved) {
      setRoomsLoading(false);
      return;
    }
    if (preloadedRooms !== undefined) {
      setRooms(preloadedRooms);
      setRoomsLoading(false);
      setActiveRoom((prev) => {
        if (!prev) return null;
        const updated = preloadedRooms.find((r) => r.id === prev.id);
        if (updated) {
          seenActiveRoomInFeedRef.current = true;
          return updated;
        }
        return prev;
      });
      return;
    }
    setRoomsLoading(true);
    const unsub = subscribeLiveRooms(
      (list) => {
        setRooms(list);
        setRoomsLoading(false);
        setActiveRoom((prev) => {
          if (!prev) return null;
          const updated = list.find((r) => r.id === prev.id);
          if (updated) {
            seenActiveRoomInFeedRef.current = true;
            return updated;
          }
          return prev;
        });
      },
      () => {
        setRoomsLoading(false);
      }
    );
    return () => unsub();
  }, [isApproved, preloadedRooms]);

  useEffect(() => {
    seenGiftKeysRef.current.clear();
    roomJoinedAtMsRef.current = Date.now();
    giftAnimationManager.setRoom(activeRoom?.id ?? null);
    liveRoomVolatileStore.reset();
    setRecentGiftToasts([]);
    pendingHeartBatchRef.current = 0;
    if (heartFlushTimerRef.current) {
      window.clearTimeout(heartFlushTimerRef.current);
      heartFlushTimerRef.current = null;
    }
    setGiftCountBadge(0);
    setLiveGiftBeansMap({});
    setActiveSheet(null);
    setThreeLineMenuOpen(false);
    setThreeLineMenuTab('hub');
    setViewerModalOpen(false);
    setViewerProfileUid(null);
    setRankingSheetOpen(false);
    setTasksSheetOpen(false);
    setGuestActionTargetUid(null);
    setSelfControlOpen(false);
    setStickersSheetOpen(false);
    setActiveEventInfo(null);
    Object.values(flyingStickerTimersRef.current).forEach((tid) =>
      window.clearTimeout(tid)
    );
    flyingStickerTimersRef.current = {};
    setFlyingStickers([]);
    setEndLiveConfirmOpen(false);
    setEmojiPickerOpen(false);
    setRoomTimerRecord(null);
    lastSeatSyncedKeyRef.current = null;
    prevSeatRosterRef.current = {
      roomId: activeRoom?.id || '',
      uids: new Set<string>(),
      initialized: false,
    };

    if (!activeRoom || !isApproved) {
      setSeats([]);
      setSeatRequests([]);
      setDbRoomMessages([]);
      setRoomViewers([]);
      setViewersLoading(false);
      setViewersError(null);
      setLivekitViewerUids([]);
      stopLiveAmbientMusic();
      setActiveMusicId(null);
      return;
    }

    peakViewersRef.current = Math.max(1, activeRoom.peakViewers ?? 1);
    const initialSet = new Set<string>([activeRoom.hostUid]);
    if (myAccountRef.current?.uid) initialSet.add(myAccountRef.current.uid);
    seenViewerUidsRef.current = initialSet;
    sessionDiamondsRef.current = 0;
    sessionFollowersAtStartRef.current = follows.filter(
      (f) => f.targetUid === activeRoom.hostUid
    ).length;

    setViewersLoading(true);
    setViewersError(null);

    const unsubSeats = subscribeLiveRoomSeats(
      activeRoom.id,
      (incomingSeats) => {
        const tracker = prevSeatRosterRef.current;
        if (tracker.roomId !== activeRoom.id) {
          tracker.roomId = activeRoom.id;
          tracker.uids = new Set(incomingSeats.map((s) => s.uid));
          tracker.initialized = true;
        } else if (!tracker.initialized) {
          tracker.uids = new Set(incomingSeats.map((s) => s.uid));
          tracker.initialized = true;
        } else {
          let newJoinerDetected = false;
          for (const s of incomingSeats) {
            if (!tracker.uids.has(s.uid)) {
              newJoinerDetected = true;
              break;
            }
          }
          tracker.uids = new Set(incomingSeats.map((s) => s.uid));
          if (newJoinerDetected && !isSpeakerMutedRef.current) {
            playSeatJoinChime();
          }
        }
        setSeats(incomingSeats);
      },
      () => {}
    );
    const unsubReqs = subscribeLiveSeatRequests(activeRoom.id, setSeatRequests);
    const unsubMsgs = subscribeLiveRoomMessages(activeRoom.id, setDbRoomMessages);
    const unsubDailyTask = subscribeRoomDailyTask(activeRoom.id, setDailyTaskDoc);
    const unsubViewers = subscribeLiveRoomViewers(
      activeRoom.id,
      (list) => {
        setRoomViewers(list);
        setViewersLoading(false);
      },
      (err) => {
        setViewersLoading(false);
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('permission')) {
          setViewersError(null);
        } else {
          setViewersError(msg || 'Unable to load room viewers.');
        }
      }
    );

    const joinedRoomId = activeRoom.id;
    const me = myAccountRef.current;
    let heartbeatId = 0;
    if (me) {
      void upsertLiveRoomViewer(joinedRoomId, me);
      heartbeatId = window.setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        const currentMe = myAccountRef.current;
        if (currentMe) {
          void upsertLiveRoomViewer(joinedRoomId, currentMe);
        }
      }, 45000);
    }

    return () => {
      unsubSeats();
      unsubReqs();
      unsubMsgs();
      unsubDailyTask();
      unsubViewers();
      setDailyTaskDoc(null);
      if (heartbeatId) window.clearInterval(heartbeatId);
      if (me) {
        void removeLiveRoomViewer(joinedRoomId, me.uid);
      }
    };
  }, [activeRoom?.id, isApproved]);

  // Sync live Beauty Filter, Color Tone, Camera Background, Effects, Stickers & Before/After mode into active WebGL/Canvas broadcast processor
  useEffect(() => {
    const proc = mediaProcessorRef.current;
    if (!proc) return;
    const nextSettings = {
      beautyFilter: studioSettings.beautyFilter ?? {
        enabled: false,
        activePreset: null,
        values: { ...NEUTRAL_BEAUTY_VALUES },
      },
      effectConfig: studioSettings.effectConfig ?? {
        enabled: false,
        id: 'none' as const,
        intensity: 60,
      },
      stickerConfig: studioSettings.stickerConfig ?? {
        enabled: false,
        id: null,
      },
      filterCss: studioSettings.filterCss,
      beforeAfterMode,
      splitPosition: 0.5,
      cameraBackground: studioSettings.cameraBackground,
      colorFilter: studioSettings.colorFilter,
      legacyFilterId: studioSettings.filterId,
    };
    proc.updateSettings(nextSettings);

    // Upgrade or rebuild pipeline seamlessly if user toggles beauty/effects/stickers/background/color mid-stream
    const room = livekitRoomRef.current;
    if (
      room &&
      room.state === ConnectionState.Connected &&
      isCameraEnabled &&
      proc.needsPipelineRebuildFor(nextSettings)
    ) {
      void enableProcessedCamera(room, cameraFacingMode).catch(() => {});
    }
  }, [studioSettings, beforeAfterMode, isCameraEnabled, cameraFacingMode]);

  // Track Fullscreen API state changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      stopLiveAmbientMusic();
    };
  }, []);

  useEffect(() => {
    if (!activeRoom) {
      hasConnectedRoomRef.current = null;
      setHasConnectedInSession(false);
      return;
    }
    if (hasConnectedRoomRef.current !== activeRoom.id) {
      hasConnectedRoomRef.current = null;
      setHasConnectedInSession(false);
    }
  }, [activeRoom?.id]);

  // Network & WiFi signal indicator monitoring across all live modes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    const navConn = (
      navigator as unknown as {
        connection?: {
          effectiveType?: string;
          rtt?: number;
          downlink?: number;
          addEventListener?: (t: string, cb: () => void) => void;
          removeEventListener?: (t: string, cb: () => void) => void;
        };
      }
    ).connection;

    const evaluateNetwork = () => {
      if (navigator.onLine === false) {
        setSignalQuality('weak');
        return;
      }
      if (navConn) {
        const eff = navConn.effectiveType || '';
        const rtt = Number(navConn.rtt || 0);
        const dl = Number(navConn.downlink ?? 10);
        if (eff === '2g' || eff === 'slow-2g' || rtt > 650 || (dl > 0 && dl < 0.4)) {
          setSignalQuality('weak');
          return;
        }
      }
      const isInitialOrIntentionalConnect =
        !activeRoom ||
        !hasConnectedInSession ||
        isConnectingRef.current ||
        joiningRoomId === activeRoom.id;
      if (
        activeRoom &&
        (connState === ConnectionState.Reconnecting ||
          (connState === ConnectionState.Disconnected && !isInitialOrIntentionalConnect))
      ) {
        setSignalQuality('weak');
        return;
      }
      setSignalQuality('stable');
    };

    evaluateNetwork();
    window.addEventListener('online', evaluateNetwork);
    window.addEventListener('offline', evaluateNetwork);
    navConn?.addEventListener?.('change', evaluateNetwork);
    return () => {
      window.removeEventListener('online', evaluateNetwork);
      window.removeEventListener('offline', evaluateNetwork);
      navConn?.removeEventListener?.('change', evaluateNetwork);
    };
  }, [activeRoom, connState, hasConnectedInSession, joiningRoomId]);

  // Sync speaker mute with ambient music synthesizer
  useEffect(() => {
    setLiveAmbientMusicMuted(isSpeakerMuted);
  }, [isSpeakerMuted]);

  const resetStageScroll = useCallback(() => {
    if (typeof window !== 'undefined' && (window.scrollY !== 0 || window.scrollX !== 0)) {
      window.scrollTo(0, 0);
    }
    if (typeof document !== 'undefined') {
      if (document.documentElement.scrollTop !== 0) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body.scrollTop !== 0) {
        document.body.scrollTop = 0;
      }
    }
    if (stageRootRef.current && stageRootRef.current.scrollTop !== 0) {
      stageRootRef.current.scrollTop = 0;
    }
    if (stageShellRef.current && stageShellRef.current.scrollTop !== 0) {
      stageShellRef.current.scrollTop = 0;
    }
    if (stageDragTrackRef.current && stageDragTrackRef.current.scrollTop !== 0) {
      stageDragTrackRef.current.scrollTop = 0;
    }
  }, []);

  // Keep locked stage height fresh on room join / fullscreen toggles without re-rendering during keyboard animation
  useEffect(() => {
    if (!activeRoom || typeof window === 'undefined') return;
    viewportStabilizer.forceRefresh();

    const syncFullscreenState = () => {
      if (typeof document !== 'undefined') {
        const doc = document as Document & {
          webkitFullscreenElement?: Element | null;
        };
        setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
      }
      viewportStabilizer.forceRefresh();
      resetStageScroll();
    };

    document.addEventListener('fullscreenchange', syncFullscreenState);
    document.addEventListener('webkitfullscreenchange', syncFullscreenState);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      document.removeEventListener('webkitfullscreenchange', syncFullscreenState);
    };
  }, [activeRoom?.id, resetStageScroll]);

  // Clamp draggable mini-player position on viewport resize
  useEffect(() => {
    if (!miniPos || typeof window === 'undefined') return;
    const handleResize = () => {
      const el = miniPlayerRef.current;
      const w = el?.offsetWidth ?? 164;
      const h = el?.offsetHeight ?? 186;
      setMiniPos((curr) =>
        curr
          ? {
              x: Math.max(8, Math.min(window.innerWidth - w - 8, curr.x)),
              y: Math.max(8, Math.min(window.innerHeight - h - 8, curr.y)),
            }
          : null
      );
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [miniPos !== null]);

  const stopGameScreenPreview = useCallback(() => {
    const existing = gameScreenStreamRef.current;
    gameScreenStreamRef.current = null;
    if (existing) {
      existing.getTracks().forEach((t) => t.stop());
    }
    setGameScreenStream(null);
  }, []);

  const handleRequestGameScreen = useCallback(async () => {
    setGameScreenError(null);
    const w = window as unknown as {
      HirayaAndroidBridge?: { startScreenCapture?: () => void };
      AndroidBridge?: { startScreenCapture?: () => void };
    };
    if (w.HirayaAndroidBridge?.startScreenCapture) {
      w.HirayaAndroidBridge.startScreenCapture();
    } else if (w.AndroidBridge?.startScreenCapture) {
      w.AndroidBridge.startScreenCapture();
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setGameScreenError(
        'Screen capture is unavailable in this mobile browser. Use the HIRAYA Android app or stream with facecam + cover.'
      );
      return;
    }
    try {
      stopGameScreenPreview();
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      gameScreenStreamRef.current = stream;
      setGameScreenStream(stream);
      const vidTrack = stream.getVideoTracks()[0];
      if (vidTrack) {
        vidTrack.onended = () => {
          gameScreenStreamRef.current = null;
          setGameScreenStream(null);
        };
      }
    } catch (err) {
      setGameScreenError(
        err instanceof Error
          ? err.message
          : 'Screen capture was cancelled or denied.'
      );
    }
  }, [stopGameScreenPreview]);

  // Clean up game screen preview when leaving Gaming Live or leaving Setup
  useEffect(() => {
    if (!isVisible || activeRoom || newRoomType !== 'game_live') {
      if (gameScreenStreamRef.current) {
        stopGameScreenPreview();
      }
      setGameScreenError(null);
    }
  }, [isVisible, activeRoom, newRoomType, stopGameScreenPreview]);

  const wantPreviewVideo = previewCamOn && isCameraCapableRoom(newRoomType);

  // Cleanly manage Live Setup camera + mic preview without tearing down audio hardware across camera toggles
  useEffect(() => {
    const shouldPreview =
      isVisible &&
      !activeRoom &&
      !joiningRoomId &&
      !initialJoinRoomId &&
      isApproved &&
      typeof navigator !== 'undefined';

    if (!shouldPreview) {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
      setPreviewStream(null);
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = null;
      }
      return;
    }

    let cancelled = false;

    const startPreview = async () => {
      setPreviewError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setPreviewError('Camera & mic preview is unavailable in this browser.');
        return;
      }

      // Preserve live microphone audio tracks across Cam On/Off toggles so camera opens instantaneously
      const existingTracks = previewStreamRef.current?.getTracks() ?? [];
      const liveAudioTracks = existingTracks.filter(
        (t) => t.kind === 'audio' && t.readyState === 'live'
      );
      for (const t of existingTracks) {
        if (t.kind === 'video') {
          t.stop();
        } else if (t.readyState !== 'live') {
          t.stop();
        }
      }

      if (!wantPreviewVideo) {
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = null;
        }
        if (liveAudioTracks.length > 0) {
          const audioOnlyStream = new MediaStream(liveAudioTracks);
          previewStreamRef.current = audioOnlyStream;
          setPreviewStream(audioOnlyStream);
          return;
        }
      }

      try {
        const previewAudioConstraints: MediaTrackConstraints = {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 2,
          sampleRate: 48000,
        };
        const needAudio = liveAudioTracks.length === 0;
        let acquiredStream: MediaStream;
        if (wantPreviewVideo) {
          try {
            acquiredStream = await navigator.mediaDevices.getUserMedia({
              audio: needAudio ? previewAudioConstraints : false,
              video: {
                facingMode: previewFacingMode,
                width: { ideal: 640 },
                height: { ideal: 480 },
                frameRate: { ideal: 30 },
              },
            });
          } catch {
            acquiredStream = await navigator.mediaDevices.getUserMedia({
              audio: needAudio ? previewAudioConstraints : false,
              video: { facingMode: previewFacingMode },
            });
          }
        } else {
          acquiredStream = await navigator.mediaDevices.getUserMedia({
            audio: previewAudioConstraints,
            video: false,
          });
        }
        if (cancelled) {
          acquiredStream.getTracks().forEach((t) => t.stop());
          return;
        }
        const combinedTracks = [
          ...liveAudioTracks,
          ...acquiredStream.getTracks(),
        ];
        const combinedStream = new MediaStream(combinedTracks);
        previewStreamRef.current = combinedStream;
        setPreviewStream(combinedStream);
        if (previewVideoRef.current && wantPreviewVideo) {
          previewVideoRef.current.srcObject = combinedStream;
        } else if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = null;
        }
      } catch (err) {
        if (!cancelled) {
          setPreviewError(
            err instanceof Error
              ? err.message
              : 'Camera or microphone permission blocked.'
          );
        }
      }
    };

    void startPreview();

    return () => {
      cancelled = true;
    };
  }, [
    isVisible,
    activeRoom,
    joiningRoomId,
    initialJoinRoomId,
    isApproved,
    wantPreviewVideo,
    previewFacingMode,
    previewRetryNonce,
  ]);

  useEffect(() => {
    return () => {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!activeRoom || goLiveCountdown !== null) {
      sessionStartedAtMsRef.current = 0;
      setSessionStartedAtMs(0);
      if (!activeRoom) {
        seenActiveRoomInFeedRef.current = false;
      }
      return;
    }
    const startMs = Date.now();
    sessionStartedAtMsRef.current = startMs;
    setSessionStartedAtMs(startMs);
    const id = window.setInterval(() => {
      if (myAccountRef.current?.uid) {
        addLiveWatchSeconds(myAccountRef.current.uid, 5);
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [activeRoom?.id, goLiveCountdown]);

  const avatarLookupByUid = useMemo(() => {
    const map = new Map<string, string>();
    if (activeRoom?.hostUid && activeRoom.hostAvatar) {
      map.set(activeRoom.hostUid, activeRoom.hostAvatar);
    }
    for (const m of members) {
      if (m.profilePicture) map.set(m.uid, m.profilePicture);
    }
    for (const s of seats) {
      if (s.avatarUrl) map.set(s.uid, s.avatarUrl);
    }
    for (const v of roomViewers) {
      if (v.avatarUrl) map.set(v.uid, v.avatarUrl);
    }
    if (myAccount?.uid && myAccount.profilePicture) {
      map.set(myAccount.uid, myAccount.profilePicture);
    }
    return map;
  }, [activeRoom?.hostUid, activeRoom?.hostAvatar, members, seats, roomViewers, myAccount]);

  // Combined room chat (persisted Firestore + instant DataChannel packets; newest strictly at bottom)
  const mergedMessages = useMemo(() => {
    const map = new Map<string, ActualLiveChatItem>();
    for (const m of dbRoomMessages) {
      if (m.type === 'system' && isYouTubeSyncSystemText(m.text)) {
        continue;
      }
      const id = `db_${m.id}`;
      let ts = m.createdAt?.toMillis() ?? 0;
      if (!ts) {
        const cached = pendingChatTsMapRef.current.get(id);
        if (cached) {
          ts = cached;
        } else {
          ts = Date.now();
          pendingChatTsMapRef.current.set(id, ts);
        }
      } else {
        pendingChatTsMapRef.current.delete(id);
      }
      map.set(id, {
        id,
        type: m.type === 'gift' ? 'gift' : m.type === 'system' ? 'join' : 'chat',
        uid: m.senderUid,
        name: m.senderName,
        avatar: avatarLookupByUid.get(m.senderUid) || '',
        role: m.senderRole,
        text: m.text,
        ts,
      });
    }
    for (const p of packetMessages) {
      if (p.type === 'reaction' || p.type === 'join' || p.type === 'seat_sticker') {
        map.set(p.id, {
          id: p.id,
          type: p.type === 'seat_sticker' ? 'reaction' : p.type,
          uid: p.uid,
          name: p.name,
          avatar: p.avatar || avatarLookupByUid.get(p.uid) || '',
          role: p.role,
          text: p.text,
          stickerId: p.stickerId,
          stickerEmoji: p.stickerEmoji,
          targetName: p.targetName,
          ts: p.ts,
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => a.ts - b.ts)
      .slice(-60);
  }, [dbRoomMessages, packetMessages, avatarLookupByUid]);

  const memberByUid = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) map.set(m.uid, m);
    return map;
  }, [members]);

  const viewerByUid = useMemo(() => {
    const map = new Map<string, LiveRoomViewer>();
    for (const v of roomViewers) map.set(v.uid, v);
    return map;
  }, [roomViewers]);

  const mySeat = useMemo(() => {
    if (!myAccount) return null;
    return seats.find((s) => s.uid === myAccount.uid) ?? null;
  }, [seats, myAccount]);
  mySeatRef.current = mySeat;

  useEffect(() => {
    if (!activeRoom || mySeat) {
      clearJoinPromptTimer();
      if (mySeat) {
        setJoinPromptState(null);
      }
    }
  }, [activeRoom, mySeat, clearJoinPromptTimer]);

  // Broadcast host & seated guest connection state to room viewers so weak connections show "Connecting"
  useEffect(() => {
    if (!activeRoom || !myAccount) {
      lastSyncedNetStatusRef.current = null;
      return;
    }
    if (!hasConnectedInSession && connState !== ConnectionState.Connected) {
      return;
    }
    const isWeakOrReconnecting =
      connState === ConnectionState.Reconnecting ||
      (connState === ConnectionState.Connected && signalQuality === 'weak');
    const status: 'stable' | 'connecting' = isWeakOrReconnecting
      ? 'connecting'
      : 'stable';

    if (activeRoom.hostUid === myAccount.uid) {
      const key = `host:${activeRoom.id}:${status}`;
      if (lastSyncedNetStatusRef.current !== key) {
        lastSyncedNetStatusRef.current = key;
        void updateLiveRoomHostNetworkStatus(activeRoom.id, status);
      }
    } else if (mySeat) {
      const key = `seat:${activeRoom.id}:${mySeat.seatIndex}:${status}`;
      if (lastSyncedNetStatusRef.current !== key) {
        lastSyncedNetStatusRef.current = key;
        void updateLiveRoomSeatNetworkStatus(
          activeRoom.id,
          mySeat.seatIndex,
          status
        );
      }
    } else {
      lastSyncedNetStatusRef.current = null;
    }
  }, [
    activeRoom?.id,
    activeRoom?.hostUid,
    myAccount?.uid,
    mySeat?.seatIndex,
    signalQuality,
    connState,
    hasConnectedInSession,
  ]);

  const hasPendingSeatRequest = useMemo(() => {
    if (!myAccount) return false;
    return seatRequests.some((r) => r.uid === myAccount.uid);
  }, [seatRequests, myAccount]);

  const seatByIndex = useMemo(() => {
    const map = new Map<number, LiveRoomSeat>();
    for (const s of seats) {
      map.set(s.seatIndex, s);
    }
    return map;
  }, [seats]);

  useEffect(() => {
    if (activeRoom && mySeat) {
      activeSeatRef.current = {
        roomId: activeRoom.id,
        seatIndex: mySeat.seatIndex,
      };
    } else {
      activeSeatRef.current = null;
    }
  }, [activeRoom, mySeat]);

  const viewerAvatarStack = useMemo<ViewerAvatarStackItem[]>(() => {
    if (!activeRoom) return [];
    const items: ViewerAvatarStackItem[] = [];
    const seen = new Set<string>();
    const addUser = (uid: string, displayName: string, avatarUrl: string) => {
      if (!uid || seen.has(uid)) return;
      seen.add(uid);
      items.push({
        uid,
        displayName,
        avatarUrl: avatarUrl || avatarLookupByUid.get(uid) || '',
      });
    };

    for (const v of roomViewers) {
      addUser(v.uid, v.displayName, v.avatarUrl);
    }
    for (const s of seats) {
      addUser(s.uid, s.displayName, s.avatarUrl);
    }
    for (const uid of livekitViewerUids) {
      const m = memberByUid.get(uid);
      if (m) {
        addUser(m.uid, m.displayName, m.profilePicture);
      } else if (myAccount && uid === myAccount.uid) {
        addUser(myAccount.uid, myAccount.displayName, myAccount.profilePicture);
      }
    }
    addUser(activeRoom.hostUid, activeRoom.hostName, activeRoom.hostAvatar);
    return items;
  }, [activeRoom, roomViewers, seats, livekitViewerUids, memberByUid, myAccount, avatarLookupByUid]);

  const effectiveViewerCount = useMemo(() => {
    if (!activeRoom) return participantCount;
    const realUids = new Set<string>([activeRoom.hostUid]);
    if (myAccount?.uid) realUids.add(myAccount.uid);
    for (const v of roomViewers) realUids.add(v.uid);
    for (const s of seats) realUids.add(s.uid);
    for (const uid of livekitViewerUids) realUids.add(uid);
    return Math.max(1, participantCount, realUids.size);
  }, [activeRoom, participantCount, roomViewers, seats, livekitViewerUids, myAccount?.uid]);

  useEffect(() => {
    if (!activeRoom) return;
    for (const v of roomViewers) seenViewerUidsRef.current.add(v.uid);
    for (const s of seats) seenViewerUidsRef.current.add(s.uid);
    for (const uid of livekitViewerUids) seenViewerUidsRef.current.add(uid);

    if (effectiveViewerCount > peakViewersRef.current) {
      peakViewersRef.current = effectiveViewerCount;
      if (activeRoom.hostUid === myAccountRef.current?.uid) {
        void updateLiveRoomPeakViewers(activeRoom.id, effectiveViewerCount);
      }
    }
  }, [activeRoom?.id, roomViewers, seats, livekitViewerUids, effectiveViewerCount]);

  useEffect(() => {
    const avatars: string[] = [];
    for (const item of viewerAvatarStack) {
      if (item.avatarUrl && !avatars.includes(item.avatarUrl)) {
        avatars.push(item.avatarUrl);
        if (avatars.length >= 3) break;
      }
    }
    setParticipantAvatars((prev) =>
      prev.length === avatars.length && prev.every((u, idx) => u === avatars[idx])
        ? prev
        : avatars
    );
  }, [viewerAvatarStack]);

  const cleanupLocalAnalyser = useCallback(() => {
    const existing = localAnalyserRef.current;
    localAnalyserRef.current = null;
    if (existing) {
      try {
        existing.source.disconnect();
        existing.analyser.disconnect();
      } catch {
        // Ignore teardown issues
      }
    }
  }, []);

  const attachLocalAudioAnalyser = useCallback(
    (mediaTrack: MediaStreamTrack) => {
      cleanupLocalAnalyser();
      try {
        const ctx = getLivePlaybackAudioContext();
        if (!ctx) return;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const stream = new MediaStream([mediaTrack]);
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.45;
        source.connect(analyser);
        const timeBuffer = new ArrayBuffer(analyser.frequencyBinCount);
        const freqBuffer = new ArrayBuffer(analyser.frequencyBinCount);
        const timeData = new Uint8Array(timeBuffer);
        const freqData = new Uint8Array(freqBuffer);
        localNoiseFloorRef.current = 0.015;
        localAnalyserRef.current = {
          ctx,
          analyser,
          timeData,
          freqData,
          source,
        };
      } catch {
        // Fallback smoothly to LiveKit audioLevel
      }
    },
    [cleanupLocalAnalyser]
  );

  // Close-speech Voice Activity Detector isolated in liveRoomVolatileStore (skips ticks when hidden/minimized)
  useEffect(() => {
    if (!activeRoom || connState !== ConnectionState.Connected) {
      prevLevelsRef.current = {};
      liveRoomVolatileStore.setSpeakingLevels({});
      return;
    }

    const tick = window.setInterval(() => {
      if (
        (typeof document !== 'undefined' && document.hidden) ||
        isMinimizedRef.current
      ) {
        return;
      }
      const room = livekitRoomRef.current;
      if (!room) return;

      const now = performance.now();
      const prev = prevLevelsRef.current;
      const next: Record<string, VoiceLevel> = {};
      const myUid = myAccountRef.current?.uid;

      if (myUid && isMicEnabled) {
        const wasLocalSpeaking = (prev[myUid] ?? 0) > 0;
        let localSpeechScore = 0;
        const localProbe = localAnalyserRef.current;

        if (localProbe) {
          if (localProbe.ctx.state === 'suspended') {
            localProbe.ctx.resume().catch(() => {});
          }
          localProbe.analyser.getByteTimeDomainData(localProbe.timeData);
          localProbe.analyser.getByteFrequencyData(localProbe.freqData);

          let sumSq = 0;
          const timeLen = localProbe.timeData.length;
          for (let i = 0; i < timeLen; i += 1) {
            const v = (localProbe.timeData[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / timeLen);

          let bandSum = 0;
          const bandEnd = Math.min(19, localProbe.freqData.length);
          for (let b = 1; b < bandEnd; b += 1) {
            bandSum += localProbe.freqData[b];
          }
          const bandAvg = bandSum / (Math.max(1, bandEnd - 1) * 255);

          if (!wasLocalSpeaking && rms < 0.04) {
            localNoiseFloorRef.current =
              localNoiseFloorRef.current * 0.92 + rms * 0.08;
          }
          const floor = Math.max(
            0.012,
            Math.min(0.032, localNoiseFloorRef.current)
          );
          const onsetRms = floor * 2.5 + 0.016;
          const releaseRms = floor * 1.7 + 0.01;

          const passesRms = wasLocalSpeaking
            ? rms >= releaseRms
            : rms >= onsetRms;
          const passesVoiceBand = wasLocalSpeaking
            ? bandAvg >= 0.14
            : bandAvg >= 0.2;

          if (passesRms && passesVoiceBand) {
            localSpeechScore = Math.min(1, rms * 2.2 + bandAvg * 0.45);
          }
        }

        const lkLevel = room.localParticipant.audioLevel || 0;
        if (
          lkLevel >= (wasLocalSpeaking ? 0.1 : 0.18) &&
          lkLevel > localSpeechScore
        ) {
          localSpeechScore = lkLevel;
        }

        const q = quantizeLevel(localSpeechScore, wasLocalSpeaking);
        if (q > 0) {
          next[myUid] = q;
          holdUntilRef.current[myUid] = now + 420;
        } else if ((holdUntilRef.current[myUid] ?? 0) > now) {
          next[myUid] = 1;
        }
      }

      room.remoteParticipants.forEach((p) => {
        const uid = p.identity;
        const wasRemoteSpeaking = (prev[uid] ?? 0) > 0;
        const rawLevel = p.audioLevel || 0;
        const threshold = wasRemoteSpeaking ? 0.075 : 0.125;

        const isActiveRemote =
          rawLevel >= threshold || (p.isSpeaking && rawLevel >= 0.065);

        const q = isActiveRemote
          ? quantizeLevel(Math.max(rawLevel, 0.13), wasRemoteSpeaking)
          : 0;
        if (q > 0) {
          next[uid] = q;
          holdUntilRef.current[uid] = now + 420;
        } else if ((holdUntilRef.current[uid] ?? 0) > now) {
          next[uid] = 1;
        }
      });

      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      let changed = prevKeys.length !== nextKeys.length;
      if (!changed) {
        for (const k of nextKeys) {
          if (((prev[k] ?? 0) > 0) !== ((next[k] ?? 0) > 0)) {
            changed = true;
            break;
          }
        }
      }
      if (changed) {
        prevLevelsRef.current = next;
        liveRoomVolatileStore.setSpeakingLevels(next);
      }
    }, 140);

    return () => window.clearInterval(tick);
  }, [activeRoom, connState, isMicEnabled]);

  const syncParticipantCount = useCallback((room: Room) => {
    const uids: string[] = [];
    if (room.localParticipant.identity) {
      uids.push(room.localParticipant.identity);
    }
    room.remoteParticipants.forEach((p) => {
      if (p.identity) uids.push(p.identity);
    });
    setLivekitViewerUids(uids);
    setParticipantCount(room.remoteParticipants.size + 1);
  }, []);

  const syncHostRemoteAudioState = useCallback(
    (room: Room, hostUid: string) => {
      const remoteHost = room.remoteParticipants.get(hostUid);
      if (!remoteHost) {
        setHostRemoteMicOn(false);
        return;
      }
      setHostRemoteMicOn(remoteHost.isMicrophoneEnabled);
    },
    []
  );

  const triggerGiftEffects = useCallback(
    (payload: {
      key: string;
      roomId?: string;
      senderUid?: string;
      senderName: string;
      receiverName: string;
      giftId?: string;
      giftName: string;
      giftIcon: string;
      diamonds: number;
      beans?: number;
    }) => {
      if (seenGiftKeysRef.current.has(payload.key)) return;
      seenGiftKeysRef.current.add(payload.key);
      sessionDiamondsRef.current += Math.max(
        0,
        Number(payload.beans ?? payload.diamonds ?? 0)
      );

      setFloatingGiftBanner({
        sender: payload.senderName,
        giftIcon: payload.giftIcon,
        giftName: payload.giftName,
        receiver: payload.receiverName,
        diamonds: payload.diamonds,
      });
      setGiftCountBadge((c) => c + 1);
      setRecentGiftToasts((prev) => {
        const toastKey = `${payload.senderName}_${payload.giftName}`;
        const existingIdx = prev.findIndex((t) => t.key === toastKey);
        if (existingIdx >= 0) {
          const copy = [...prev];
          copy[existingIdx] = {
            ...copy[existingIdx],
            count: copy[existingIdx].count + 1,
          };
          return copy;
        }
        return [
          ...prev.slice(-1),
          {
            key: toastKey,
            sender: payload.senderName,
            giftIcon: payload.giftIcon,
            giftName: payload.giftName,
            count: 1,
          },
        ];
      });
      if (giftBannerTimerRef.current) {
        window.clearTimeout(giftBannerTimerRef.current);
      }
      giftBannerTimerRef.current = window.setTimeout(() => {
        setFloatingGiftBanner(null);
        setRecentGiftToasts([]);
      }, 3600);

      const giftEffect = getGiftOverlayEffect(payload.giftId, payload.giftName);
      if (giftEffect) {
        giftAnimationManager.enqueue({
          key: payload.key,
          roomId: payload.roomId ?? activeRoomRef.current?.id ?? '',
          senderUid: payload.senderUid,
          senderName: payload.senderName,
          receiverName: payload.receiverName,
          diamonds: payload.diamonds,
          giftEffect,
        });
      }
    },
    []
  );

  // Firestore backup trigger so ALL viewers & seated guests always receive Rose Bouquet / Supercar animations
  useEffect(() => {
    if (!activeRoom) return;
    for (const m of dbRoomMessages) {
      if (m.type !== 'gift') continue;
      const dedupeKey = m.giftTxId || m.id;
      if (seenGiftKeysRef.current.has(dedupeKey)) continue;

      const createdMs = m.createdAt?.toMillis() ?? 0;
      const isHistorical =
        createdMs > 0 && createdMs < roomJoinedAtMsRef.current - 4000;
      if (isHistorical) {
        seenGiftKeysRef.current.add(dedupeKey);
        continue;
      }

      triggerGiftEffects({
        key: dedupeKey,
        roomId: activeRoom.id,
        senderUid: m.senderUid,
        senderName: m.senderName,
        receiverName: m.receiverName || activeRoom.hostName,
        giftId: m.giftId,
        giftName: m.giftName || 'Gift',
        giftIcon: m.giftIcon || '🎁',
        diamonds: m.giftDiamonds ?? 0,
      });
    }
  }, [dbRoomMessages, activeRoom, triggerGiftEffects]);

  const pushRoomPacket = useCallback((packet: RoomChatPacket) => {
    setPacketMessages((prev) => {
      if (prev.some((m) => m.id === packet.id)) return prev;
      const sliced = prev.length >= 39 ? prev.slice(prev.length - 39) : prev;
      return [...sliced, packet];
    });
  }, []);

  const packetBatcherRef = useRef(
    createFrameBatcher<RoomChatPacket>((batch) => {
      setPacketMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const additions: RoomChatPacket[] = [];
        for (const pkt of batch) {
          if (!existingIds.has(pkt.id)) {
            existingIds.add(pkt.id);
            additions.push(pkt);
          }
        }
        if (additions.length === 0) return prev;
        const combined = [...prev, ...additions];
        return combined.length > 40 ? combined.slice(combined.length - 40) : combined;
      });
    }, 60)
  );

  const publishRoomPacket = useCallback(
    async (
      type: RoomChatPacket['type'],
      text: string,
      targetRoom?: Room,
      extra?: Partial<RoomChatPacket>
    ) => {
      const room = targetRoom ?? livekitRoomRef.current;
      const me = myAccountRef.current;
      if (!room || room.state !== ConnectionState.Connected || !me) return;

      const packet: RoomChatPacket = {
        id: `${me.uid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type,
        uid: me.uid,
        name: me.displayName || me.username,
        avatar: me.profilePicture || '',
        role: me.familyRole || 'Member',
        text,
        ts: Date.now(),
        ...extra,
      };
      if (
        type !== 'room_ended' &&
        type !== 'gift' &&
        type !== 'timer_sync' &&
        type !== 'music_sync' &&
        type !== 'youtube_sync'
      ) {
        pushRoomPacket(packet);
      }
      try {
        const bytes = new TextEncoder().encode(JSON.stringify(packet));
        await room.localParticipant.publishData(bytes, {
          reliable:
            type === 'chat' ||
            type === 'room_ended' ||
            type === 'gift' ||
            type === 'timer_sync' ||
            type === 'music_sync' ||
            type === 'youtube_sync',
          topic: ROOM_CHAT_TOPIC,
        });
      } catch {
        // Non-fatal
      }
    },
    [pushRoomPacket]
  );

  const upgradingPublishForRoomRef = useRef<string | null>(null);
  const takingSeatRef = useRef<boolean>(false);
  const reconnectRestoreMediaRef = useRef<{ cam: boolean; mic: boolean } | null>(null);
  const cameraToggleBusyRef = useRef(false);
  const cameraOpChainRef = useRef<Promise<unknown>>(Promise.resolve());
  const replacingCamTrackRef = useRef(false);

  const enqueueCameraOp = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const next = cameraOpChainRef.current.then(fn, fn);
    cameraOpChainRef.current = next.catch(() => undefined);
    return next;
  }, []);

  const waitForRoomConnected = useCallback(async (room: Room, timeoutMs = 3500): Promise<boolean> => {
    if (room.state === ConnectionState.Connected) return true;
    if (room.state === ConnectionState.Disconnected || livekitRoomRef.current !== room) {
      return false;
    }
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        room.off(RoomEvent.ConnectionStateChanged, onState);
        room.off(RoomEvent.Reconnected, onReconnected);
        resolve(ok);
      };
      const onReconnected = () => done(true);
      const onState = (st: ConnectionState) => {
        if (st === ConnectionState.Connected) done(true);
        else if (st === ConnectionState.Disconnected) done(false);
      };
      const timer = window.setTimeout(
        () => done(room.state === ConnectionState.Connected),
        timeoutMs
      );
      room.on(RoomEvent.ConnectionStateChanged, onState);
      room.on(RoomEvent.Reconnected, onReconnected);
    });
  }, []);

  const stopMediaProcessor = useCallback(() => {
    const proc = mediaProcessorRef.current;
    mediaProcessorRef.current = null;
    if (proc) {
      proc.dispose();
    }
    setUsingMediaPipeline(false);
  }, []);

  const enableProcessedCamera = useCallback(
    (
      room: Room,
      facing: CameraFacingMode,
      preAcquiredVideoTrack?: MediaStreamTrack | null
    ): Promise<VideoTrack | undefined> =>
      enqueueCameraOp(async () => {
        if (
          livekitRoomRef.current !== room ||
          room.state === ConnectionState.Disconnected
        ) {
          if (preAcquiredVideoTrack && preAcquiredVideoTrack.readyState === 'live') {
            preAcquiredVideoTrack.stop();
          }
          return undefined;
        }

        const prevProc = mediaProcessorRef.current;
        mediaProcessorRef.current = null;
        if (prevProc) {
          prevProc.dispose();
        }

        const st = studioSettingsRef.current;
        const processorSettings = {
          beautyFilter: st.beautyFilter ?? {
            enabled: false,
            activePreset: null,
            values: { ...NEUTRAL_BEAUTY_VALUES },
          },
          effectConfig: st.effectConfig ?? {
            enabled: false,
            id: 'none' as const,
            intensity: 60,
          },
          stickerConfig: st.stickerConfig ?? {
            enabled: false,
            id: null,
          },
          filterCss: st.filterCss,
          beforeAfterMode: beforeAfterModeRef.current,
          splitPosition: 0.5,
          cameraBackground: st.cameraBackground,
          colorFilter: st.colorFilter,
          legacyFilterId: st.filterId,
        };
        const { LiveStreamMediaProcessor: ProcessorCtor } = await import(
          './live/actual/LiveStreamMediaProcessor'
        );
        if (
          livekitRoomRef.current !== room ||
          (room.state as ConnectionState) === ConnectionState.Disconnected
        ) {
          if (preAcquiredVideoTrack && preAcquiredVideoTrack.readyState === 'live') {
            preAcquiredVideoTrack.stop();
          }
          return undefined;
        }
        const proc = new ProcessorCtor(processorSettings);
        mediaProcessorRef.current = proc;

        const rawTrack =
          preAcquiredVideoTrack && preAcquiredVideoTrack.readyState === 'live'
            ? preAcquiredVideoTrack
            : await acquireCameraVideoTrack(facing);

        if (
          livekitRoomRef.current !== room ||
          (room.state as ConnectionState) === ConnectionState.Disconnected
        ) {
          if (rawTrack.readyState === 'live') rawTrack.stop();
          proc.dispose();
          if (mediaProcessorRef.current === proc) {
            mediaProcessorRef.current = null;
          }
          return undefined;
        }

        const me = myAccountRef.current;
        const needsPipeline = proc.needsPipelineFor(processorSettings);

        const publishCameraTrackSafely = async (
          sourceMediaTrack: MediaStreamTrack
        ): Promise<VideoTrack | undefined> => {
          const connected = await waitForRoomConnected(room, 3500);
          if (
            !connected ||
            livekitRoomRef.current !== room ||
            room.localParticipant.permissions?.canPublish !== true
          ) {
            return undefined;
          }

          const publishOnce = async (mst: MediaStreamTrack) => {
            const existingCamPub = room.localParticipant.getTrackPublication(
              Track.Source.Camera
            );
            const existingLocalVideo = existingCamPub?.videoTrack as
              | LocalVideoTrack
              | undefined;

            // Seamless live track swap without SDP renegotiation or broadcast flicker
            if (
              existingLocalVideo &&
              typeof existingLocalVideo.replaceTrack === 'function'
            ) {
              try {
                await existingLocalVideo.replaceTrack(mst, true);
                if (me) {
                  setVideoTracksByUid((prev) =>
                    prev[me.uid] === existingLocalVideo
                      ? prev
                      : { ...prev, [me.uid]: existingLocalVideo as VideoTrack }
                  );
                }
                return existingLocalVideo as VideoTrack;
              } catch {
                // Fall back to unpublish + publish if replaceTrack is rejected
              }
            }

            if (existingCamPub?.track) {
              replacingCamTrackRef.current = true;
              try {
                await room.localParticipant
                  .unpublishTrack(existingCamPub.track, true)
                  .catch(() => {});
              } finally {
                replacingCamTrackRef.current = false;
              }
            }

            const lvt = new LocalVideoTrack(mst, undefined, true);
            if (me) {
              setVideoTracksByUid((prev) => ({
                ...prev,
                [me.uid]: lvt as VideoTrack,
              }));
            }

            const pub = await room.localParticipant.publishTrack(lvt, {
              source: Track.Source.Camera,
              simulcast: false,
              videoEncoding: {
                maxBitrate: 1_400_000,
                maxFramerate: 30,
              },
              degradationPreference: 'maintain-framerate',
            });

            const activeTrack = (pub?.videoTrack || lvt) as VideoTrack;
            if (me && activeTrack && activeTrack !== lvt) {
              setVideoTracksByUid((prev) => ({
                ...prev,
                [me.uid]: activeTrack,
              }));
            }
            return activeTrack;
          };

          try {
            return await publishOnce(sourceMediaTrack);
          } catch (pubErr) {
            const errMsg =
              pubErr instanceof Error ? pubErr.message.toLowerCase() : '';
            const errName = pubErr instanceof Error ? pubErr.name : '';
            const isRetryable =
              errName === 'NegotiationError' ||
              errMsg.includes('negotiat') ||
              errMsg.includes('add track') ||
              errMsg.includes('timeout') ||
              errMsg.includes('same id');
            if (!isRetryable || livekitRoomRef.current !== room) {
              throw pubErr;
            }

            const reconnected = await waitForRoomConnected(room, 4000);
            if (!reconnected || livekitRoomRef.current !== room) {
              throw pubErr;
            }

            // Clone track for a fresh MediaStreamTrack.id (cid) so pendingTrackResolvers never collides
            const retryMediaTrack =
              sourceMediaTrack.readyState === 'live'
                ? sourceMediaTrack.clone()
                : await acquireCameraVideoTrack(facing);
            if (retryMediaTrack !== sourceMediaTrack && sourceMediaTrack.readyState === 'live') {
              sourceMediaTrack.stop();
            }
            return await publishOnce(retryMediaTrack);
          }
        };

        if (!needsPipeline) {
          // Fast path: show local video track immediately before LiveKit publish renegotiation finishes
          const { track } = await proc.start(facing, rawTrack);
          setUsingMediaPipeline(false);
          const previewTrack = new LocalVideoTrack(track, undefined, true);
          setIsCameraEnabled(true);
          if (me) {
            setVideoTracksByUid((prev) => ({
              ...prev,
              [me.uid]: previewTrack as VideoTrack,
            }));
          }

          const activeTrack = await publishCameraTrackSafely(track);
          if (!activeTrack) {
            if (track.readyState === 'live') track.stop();
            setIsCameraEnabled(false);
            if (me) {
              setVideoTracksByUid((prev) => {
                if (!prev[me.uid]) return prev;
                const next = { ...prev };
                delete next[me.uid];
                return next;
              });
            }
          }
          return activeTrack;
        }

        // Pipeline path: display raw preview immediately while WebGL/2D compositor spins up
        const instantPreviewTrack = new LocalVideoTrack(rawTrack, undefined, true);
        setIsCameraEnabled(true);
        if (me) {
          setVideoTracksByUid((prev) => ({
            ...prev,
            [me.uid]: instantPreviewTrack as VideoTrack,
          }));
        }

        const { track, usesPipeline } = await proc.start(facing, rawTrack);
        setUsingMediaPipeline(usesPipeline);
        instantPreviewTrack.detach();

        const activeTrack = await publishCameraTrackSafely(track);
        if (!activeTrack) {
          if (track.readyState === 'live') track.stop();
          setIsCameraEnabled(false);
          if (me) {
            setVideoTracksByUid((prev) => {
              if (!prev[me.uid]) return prev;
              const next = { ...prev };
              delete next[me.uid];
              return next;
            });
          }
        }
        return activeTrack;
      }),
    [enqueueCameraOp, waitForRoomConnected]
  );

  const disableProcessedCamera = useCallback(
    (room: Room | null) =>
      enqueueCameraOp(async () => {
        setIsCameraEnabled(false);
        const me = myAccountRef.current;
        if (me) {
          setVideoTracksByUid((prev) => {
            if (!prev[me.uid]) return prev;
            const next = { ...prev };
            delete next[me.uid];
            return next;
          });
        }
        stopMediaProcessor();
        if (room && room.state === ConnectionState.Connected) {
          const camPub = room.localParticipant.getTrackPublication(
            Track.Source.Camera
          );
          if (camPub?.track) {
            await room.localParticipant
              .unpublishTrack(camPub.track, true)
              .catch(() => {});
          }
          await room.localParticipant.setCameraEnabled(false).catch(() => {});
        }
      }),
    [enqueueCameraOp, stopMediaProcessor]
  );

  const flushPendingHearts = useCallback(async (roomId?: string) => {
    const targetRoomId = roomId || activeRoomRef.current?.id;
    const count = pendingHeartBatchRef.current;
    if (!targetRoomId || count <= 0) return;
    pendingHeartBatchRef.current = 0;
    if (heartFlushTimerRef.current) {
      window.clearTimeout(heartFlushTimerRef.current);
      heartFlushTimerRef.current = null;
    }
    await incrementLiveRoomHearts(targetRoomId, count);
    liveRoomVolatileStore.setHeartState(
      liveRoomVolatileStore.getHeartTapCount(),
      Math.max(0, liveRoomVolatileStore.getUnflushedHearts() - count)
    );
  }, []);

  const disconnectLiveKit = useCallback(
    async (options?: {
      preserveSeat?: boolean;
      preserveMessages?: boolean;
      preserveAttempt?: boolean;
    }) => {
      if (reconnectRetryTimerRef.current) {
        window.clearTimeout(reconnectRetryTimerRef.current);
        reconnectRetryTimerRef.current = null;
      }
      cleanupLocalAnalyser();
      stopMediaProcessor();
      if (musicLocalTrackRef.current) {
        try {
          musicLocalTrackRef.current.stop();
        } catch {
          // Ignore
        }
        musicLocalTrackRef.current = null;
      }
      musicPubRef.current = null;
      if (!options?.preserveAttempt) {
        stopPhoneMusic(false);
        stopLiveAmbientMusic();
        setActiveMusicId(null);
        setRemoteLiveMusic(null);
      }
      activeSpeakersRef.current.clear();
      holdUntilRef.current = {};
      prevLevelsRef.current = {};

      if (!options?.preserveSeat) {
        autoJoinTargetRef.current = null;
        upgradingPublishForRoomRef.current = null;
        const existingSeat = activeSeatRef.current;
        activeSeatRef.current = null;

        if (existingSeat) {
          await leaveLiveRoomSeat(
            existingSeat.roomId,
            existingSeat.seatIndex
          ).catch(() => {});
        }
      }

      if (!options?.preserveAttempt) {
        clearJoinPromptTimer();
        setJoinPromptState(null);
        connectAttemptIdRef.current += 1;
        autoReconnectAttemptsRef.current = 0;
        isConnectingRef.current = false;
        hasConnectedRoomRef.current = null;
        setHasConnectedInSession(false);
      }
      const room = livekitRoomRef.current;
      livekitRoomRef.current = null;
      if (room) {
        const disconnectTask = room.disconnect().catch(() => {
          // Ignore cleanup failures
        });
        disconnectingPromiseRef.current = disconnectTask;
        try {
          await disconnectTask;
        } finally {
          if (disconnectingPromiseRef.current === disconnectTask) {
            disconnectingPromiseRef.current = null;
          }
        }
      }

      setConnState(
        options?.preserveAttempt
          ? ConnectionState.Connecting
          : ConnectionState.Disconnected
      );
      setIsMicEnabled(false);
      setIsCameraEnabled(false);
      setIsScreenSharing(false);
      setHostRemoteMicOn(false);
      setCanPublishMedia(false);
      liveRoomVolatileStore.reset();
      setVideoTracksByUid({});
      setScreenTracksByUid({});
      setRemoteAudioTracks({});
      setAudioPlaybackBlocked(false);
      setParticipantCount(0);
      setLivekitViewerUids([]);
      setNetworkStatusByUid({});
      lastSyncedNetStatusRef.current = null;
      if (!options?.preserveMessages) {
        packetBatcherRef.current.clear();
        setPacketMessages([]);
        setFloatingGiftBanner(null);
        giftAnimationManager.reset();
        setGiftDrawerOpen(false);
        setInviteModalOpen(false);
        setPkModalOpen(false);
        setThreeLineMenuOpen(false);
        setViewerModalOpen(false);
        setEndLiveConfirmOpen(false);
      }
    },
    [cleanupLocalAnalyser, stopMediaProcessor]
  );

  useEffect(() => {
    return () => {
      countdownCancelRef.current = true;
      for (const timerId of countdownTimersRef.current) {
        window.clearTimeout(timerId);
      }
      countdownTimersRef.current = [];
      if (countdownPreviewStreamRef.current) {
        countdownPreviewStreamRef.current.getTracks().forEach((t) => t.stop());
        countdownPreviewStreamRef.current = null;
      }
      clearJoinPromptTimer();
      cleanupLocalAnalyser();
      stopMediaProcessor();
      packetBatcherRef.current.clear();
      if (miniRafRef.current) {
        window.cancelAnimationFrame(miniRafRef.current);
        miniRafRef.current = null;
      }
      if (heartFlushTimerRef.current) {
        window.clearTimeout(heartFlushTimerRef.current);
        heartFlushTimerRef.current = null;
      }
      if (swipeHintTimerRef.current) {
        window.clearTimeout(swipeHintTimerRef.current);
        swipeHintTimerRef.current = null;
      }
      if (reconnectRetryTimerRef.current) {
        window.clearTimeout(reconnectRetryTimerRef.current);
        reconnectRetryTimerRef.current = null;
      }
      const seat = activeSeatRef.current;
      if (seat) {
        leaveLiveRoomSeat(seat.roomId, seat.seatIndex).catch(() => {});
      }
      if (gameScreenStreamRef.current) {
        gameScreenStreamRef.current.getTracks().forEach((t) => t.stop());
        gameScreenStreamRef.current = null;
      }
      if (livekitRoomRef.current) {
        livekitRoomRef.current.disconnect().catch(() => {});
        livekitRoomRef.current = null;
      }
    };
  }, [cleanupLocalAnalyser, stopMediaProcessor]);

  const buildSummarySnapshot = useCallback(
    (roomDoc: LiveRoom): PostLiveSummaryData => {
      const currentHostFollowers = follows.filter(
        (f) => f.targetUid === roomDoc.hostUid
      ).length;
      const elapsedDurationSec = sessionStartedAtMsRef.current > 0
        ? Math.max(0, Math.floor((Date.now() - sessionStartedAtMsRef.current) / 1000))
        : 0;
      return {
        roomTitle: roomDoc.title,
        durationSec: elapsedDurationSec,
        peakViewers: Math.max(peakViewersRef.current, effectiveViewerCount),
        totalViewers: Math.max(
          seenViewerUidsRef.current.size,
          effectiveViewerCount
        ),
        hearts: Math.max(
          (roomDoc.heartCount ?? 0) + liveRoomVolatileStore.getUnflushedHearts(),
          liveRoomVolatileStore.getHeartTapCount()
        ),
        diamondsEarned: sessionDiamondsRef.current,
        newFollowers: Math.max(
          0,
          currentHostFollowers - sessionFollowersAtStartRef.current
        ),
      };
    },
    [follows, effectiveViewerCount]
  );

  // Immediately exit room if host ended the room
  useEffect(() => {
    if (!activeRoom || roomsLoading || !seenActiveRoomInFeedRef.current) return;
    const stillActive = rooms.some((r) => r.id === activeRoom.id && r.isActive);
    if (!stillActive) {
      const snap = buildSummarySnapshot(activeRoom);
      disconnectLiveKit().then(() => {
        setActiveRoom(null);
        setPostLiveSummary(snap);
        setRoomError('This live room was ended by the host.');
      });
    }
  }, [rooms, activeRoom, roomsLoading, disconnectLiveKit, buildSummarySnapshot]);

  const connectToLiveKitRoom = useCallback(
    async (
      roomDoc: LiveRoom,
      wantPublish: boolean,
      initialMedia?: {
        enableCamera?: boolean;
        autoEnableMic?: boolean;
        enableScreenShare?: boolean;
        preCapturedScreenStream?: MediaStream | null;
        preAcquiredVideoTrack?: MediaStreamTrack | null;
        preFetchedTokenPromise?: ReturnType<typeof requestLiveKitToken> | null;
        facingMode?: CameraFacingMode;
        preserveSeat?: boolean;
        suppressJoinPacket?: boolean;
      }
    ): Promise<Room | null> => {
      let handedOffVideoTrack = false;
      const releaseUnusedPreAcquiredTrack = () => {
        if (
          !handedOffVideoTrack &&
          initialMedia?.preAcquiredVideoTrack &&
          initialMedia.preAcquiredVideoTrack.readyState === 'live'
        ) {
          initialMedia.preAcquiredVideoTrack.stop();
          handedOffVideoTrack = true;
        }
      };
      setRoomError(null);
      setPermissionError(null);
      setJoiningRoomId(roomDoc.id);
      seenActiveRoomInFeedRef.current = false;

      const isSelfHost =
        Boolean(myAccountRef.current) &&
        roomDoc.hostUid === myAccountRef.current?.uid;

      if (reconnectRetryTimerRef.current) {
        window.clearTimeout(reconnectRetryTimerRef.current);
        reconnectRetryTimerRef.current = null;
      }

      // Fast-path: reuse healthy connected Room if permissions already match
      const existingConnected = livekitRoomRef.current;
      if (
        existingConnected &&
        activeRoomRef.current?.id === roomDoc.id &&
        existingConnected.state === ConnectionState.Connected &&
        (!wantPublish ||
          existingConnected.localParticipant.permissions?.canPublish === true) &&
        !initialMedia?.enableCamera &&
        !initialMedia?.enableScreenShare
      ) {
        setJoiningRoomId(null);
        return existingConnected;
      }

      const chosenFacing = initialMedia?.facingMode ?? cameraFacingMode;
      setCameraFacingMode(chosenFacing);

      isConnectingRef.current = true;
      const attemptId = ++connectAttemptIdRef.current;
      const isStaleAttempt = () => attemptId !== connectAttemptIdRef.current;

      try {
        if (
          livekitRoomRef.current !== null ||
          (!initialMedia?.preserveSeat && activeSeatRef.current !== null) ||
          (activeRoomRef.current && activeRoomRef.current.id !== roomDoc.id)
        ) {
          await disconnectLiveKit({
            preserveSeat: initialMedia?.preserveSeat,
            preserveMessages: initialMedia?.preserveSeat,
            preserveAttempt: true,
          });
        }
        if (disconnectingPromiseRef.current) {
          await disconnectingPromiseRef.current.catch(() => {});
        }
        if (isStaleAttempt()) return null;

        // Enter Actual Live stage immediately while LiveKit handshake & tracks connect in parallel
        if (!activeRoomRef.current || activeRoomRef.current.id !== roomDoc.id) {
          setActiveRoom(roomDoc);
          setGiftReceiverUid(roomDoc.hostUid);
        }

        const wireRoomListeners = (room: Room) => {
          const isCurrentRoom = () => livekitRoomRef.current === room;
          const wireRemoteParticipant = (participant: RemoteParticipant) => {
          participant.on(
            ParticipantEvent.IsSpeakingChanged,
            (speaking: boolean) => {
              if (speaking) {
                activeSpeakersRef.current.add(participant.identity);
              } else {
                activeSpeakersRef.current.delete(participant.identity);
              }
            }
          );

          participant.videoTrackPublications.forEach((pub) => {
            if (pub.isSubscribed && pub.videoTrack && !pub.isMuted) {
              const vt = pub.videoTrack as VideoTrack;
              if (pub.source === Track.Source.ScreenShare) {
                setScreenTracksByUid((prev) =>
                  prev[participant.identity] === vt
                    ? prev
                    : { ...prev, [participant.identity]: vt }
                );
              } else {
                setVideoTracksByUid((prev) =>
                  prev[participant.identity] === vt
                    ? prev
                    : { ...prev, [participant.identity]: vt }
                );
              }
            }
          });

          participant.audioTrackPublications.forEach((pub) => {
            if (pub.isSubscribed && pub.audioTrack) {
              const at = pub.audioTrack as RemoteAudioTrack;
              const sid = at.sid || pub.trackSid || `${participant.identity}-audio`;
              setRemoteAudioTracks((prev) =>
                prev[sid] === at ? prev : { ...prev, [sid]: at }
              );
            }
          });

          if (participant.identity === roomDoc.hostUid) {
            participant.on(ParticipantEvent.TrackMuted, () =>
              syncHostRemoteAudioState(room, roomDoc.hostUid)
            );
            participant.on(ParticipantEvent.TrackUnmuted, () =>
              syncHostRemoteAudioState(room, roomDoc.hostUid)
            );
          }
        };

        room.on(RoomEvent.Reconnecting, () => {
          if (!isCurrentRoom()) return;
          const mySeatNow = mySeatRef.current;
          const camPubNow = room.localParticipant.getTrackPublication(
            Track.Source.Camera
          );
          const micPubNow = room.localParticipant.getTrackPublication(
            Track.Source.Microphone
          );
          const wasCamOn = Boolean(
            (camPubNow && !camPubNow.isMuted && camPubNow.track) ||
              (mySeatNow && mySeatNow.isCameraOn)
          );
          const wasMicOn = Boolean(
            (micPubNow && !micPubNow.isMuted && micPubNow.track) ||
              (mySeatNow && mySeatNow.isMicOn)
          );
          reconnectRestoreMediaRef.current = { cam: wasCamOn, mic: wasMicOn };

          // Remove ended or user-provided tracks before LiveKit's handleSignalRestarted runs republishAllTracks
          for (const pub of Array.from(room.localParticipant.trackPublications.values())) {
            const localTrack = pub.track;
            if (!localTrack) continue;
            const mst = localTrack.mediaStreamTrack;
            const isDeadTrack = !mst || mst.readyState === 'ended';
            const isBgmOrScreenAudio =
              pub.source === Track.Source.ScreenShareAudio ||
              pub.trackName === 'hiraya-bgm';
            if (isDeadTrack || isBgmOrScreenAudio || localTrack.isUserProvided) {
              if (pub === musicPubRef.current || pub.trackName === 'hiraya-bgm') {
                musicPubRef.current = null;
              }
              void room.localParticipant.unpublishTrack(localTrack, false).catch(() => {});
            }
          }
        });

        room.on(RoomEvent.Reconnected, () => {
          if (!isCurrentRoom()) return;
          syncParticipantCount(room);
          syncHostRemoteAudioState(room, roomDoc.hostUid);
          const restore = reconnectRestoreMediaRef.current;
          reconnectRestoreMediaRef.current = null;
          const meNow = myAccountRef.current;
          const stillBroadcaster = Boolean(
            meNow && (meNow.uid === roomDoc.hostUid || mySeatRef.current)
          );
          if (
            !restore ||
            !stillBroadcaster ||
            room.localParticipant.permissions?.canPublish !== true
          ) {
            return;
          }
          void (async () => {
            if (livekitRoomRef.current !== room || room.state !== ConnectionState.Connected) {
              return;
            }
            if (restore.mic) {
              const micPub = room.localParticipant.getTrackPublication(Track.Source.Microphone);
              const micMst = micPub?.track?.mediaStreamTrack;
              if (!micPub || !micMst || micMst.readyState === 'ended') {
                if (micPub?.track) {
                  await room.localParticipant.unpublishTrack(micPub.track, true).catch(() => {});
                }
                await room.localParticipant
                  .setMicrophoneEnabled(true)
                  .then(() => {
                    if (livekitRoomRef.current === room) setIsMicEnabled(true);
                  })
                  .catch(() => {});
              }
            }
            if (restore.cam && isCameraCapableRoom(roomDoc.roomType)) {
              const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
              const camMst = camPub?.track?.mediaStreamTrack;
              if (!camPub || !camMst || camMst.readyState === 'ended') {
                if (camPub?.track) {
                  await room.localParticipant.unpublishTrack(camPub.track, true).catch(() => {});
                }
                await enableProcessedCamera(room, chosenFacing).catch(() => {});
              }
            }
          })();
        });

        room.on(RoomEvent.ConnectionStateChanged, (state) => {
          if (!isCurrentRoom()) return;
          setConnState(state);
          const myUid = myAccountRef.current?.uid;
          if (state === ConnectionState.Connected) {
            hasConnectedRoomRef.current = roomDoc.id;
            setHasConnectedInSession(true);
            autoReconnectAttemptsRef.current = 0;
            syncParticipantCount(room);
            syncHostRemoteAudioState(room, roomDoc.hostUid);
            const online =
              typeof navigator === 'undefined' || navigator.onLine !== false;
            setSignalQuality(online ? 'stable' : 'weak');
            if (myUid) {
              const st: 'stable' | 'weak' = online ? 'stable' : 'weak';
              setNetworkStatusByUid((prev) =>
                prev[myUid] === st ? prev : { ...prev, [myUid]: st }
              );
            }
          } else if (state === ConnectionState.Reconnecting) {
            setSignalQuality('weak');
            if (myUid) {
              setNetworkStatusByUid((prev) =>
                prev[myUid] === 'connecting'
                  ? prev
                  : { ...prev, [myUid]: 'connecting' }
              );
            }
          }
        });

        room.on(
          RoomEvent.ConnectionQualityChanged,
          (quality: ConnectionQuality, participant: Participant) => {
            if (!isCurrentRoom()) return;
            const pUid = participant.identity;
            if (pUid) {
              const nextPStatus: 'stable' | 'weak' =
                quality === ConnectionQuality.Poor ||
                quality === ConnectionQuality.Lost
                  ? 'weak'
                  : 'stable';
              setNetworkStatusByUid((prev) =>
                prev[pUid] === nextPStatus ? prev : { ...prev, [pUid]: nextPStatus }
              );
            }
            if (!participant.isLocal) return;
            performanceManager.reportLiveKitQuality(
              quality === ConnectionQuality.Excellent
                ? 'excellent'
                : quality === ConnectionQuality.Good
                  ? 'good'
                  : quality === ConnectionQuality.Poor ||
                      quality === ConnectionQuality.Lost
                    ? 'poor'
                    : 'unknown'
            );
            if (
              quality === ConnectionQuality.Poor ||
              quality === ConnectionQuality.Lost
            ) {
              setSignalQuality('weak');
            } else if (
              quality === ConnectionQuality.Excellent ||
              quality === ConnectionQuality.Good
            ) {
              setSignalQuality(
                typeof navigator !== 'undefined' && navigator.onLine === false
                  ? 'weak'
                  : 'stable'
              );
            }
          }
        );

        room.on(RoomEvent.ParticipantConnected, (participant) => {
          if (!isCurrentRoom()) return;
          syncParticipantCount(room);
          wireRemoteParticipant(participant);
          if (participant.identity === roomDoc.hostUid) {
            syncHostRemoteAudioState(room, roomDoc.hostUid);
          }
          const currentTimer = roomTimerRecordRef.current;
          if (currentTimer && roomDoc.hostUid === myAccountRef.current?.uid) {
            void publishRoomPacket('timer_sync', '', room, {
              timerId: currentTimer.id,
              timerAction:
                currentTimer.status === 'paused' ? 'pause' : 'set',
              timerDurationSec: currentTimer.durationSec,
              timerEndsAtMs: currentTimer.endsAtMs ?? undefined,
              timerPausedRemainingSec: currentTimer.pausedRemainingSec,
              timerLabel: currentTimer.label,
            });
          }
          const currentMusic = displayedLiveMusicRef.current;
          if (currentMusic && roomDoc.hostUid === myAccountRef.current?.uid) {
            void publishRoomPacket('music_sync', '', room, {
              musicAction: 'update',
              musicTitle: currentMusic.title,
              musicPlaying: currentMusic.isPlaying,
              musicCurrentSec: currentMusic.currentTimeSec,
              musicDurationSec: currentMusic.durationSec,
              musicSource: currentMusic.source ?? 'phone',
            });
          }
          const currentYoutube = activeYouTubeVideoRef.current;
          if (currentYoutube && roomDoc.hostUid === myAccountRef.current?.uid) {
            const snap = youtubePlaybackSnapshotRef.current;
            const now = Date.now();
            const safePos = Math.max(0, Math.round(snap.positionSec * 10) / 10);
            const liveYoutube: LiveRoomYouTubeState = {
              ...currentYoutube,
              isPlaying: snap.isPlaying,
              positionSec: safePos,
              updatedAtMs: now,
              startedAtMs: snap.isPlaying
                ? Math.max(0, Math.round(now - safePos * 1000))
                : Math.max(0, Math.round(safePos * 1000)),
            };
            void publishRoomPacket('youtube_sync', '', room, {
              youtubeVideo: liveYoutube,
            });
          }
          if (myMicFrameRef.current && myMicFrameRef.current !== 'none') {
            void publishRoomPacket('mic_frame', '', room, {
              micFrameId: myMicFrameRef.current,
            });
          }
        });

        room.on(RoomEvent.ParticipantDisconnected, (participant) => {
          if (!isCurrentRoom()) return;
          syncParticipantCount(room);
          activeSpeakersRef.current.delete(participant.identity);
          setNetworkStatusByUid((prev) => {
            if (!prev[participant.identity]) return prev;
            const next = { ...prev };
            delete next[participant.identity];
            return next;
          });
          if (participant.identity === roomDoc.hostUid) {
            setHostRemoteMicOn(false);
          }
          setVideoTracksByUid((prev) => {
            if (!prev[participant.identity]) return prev;
            const next = { ...prev };
            delete next[participant.identity];
            return next;
          });
          setScreenTracksByUid((prev) => {
            if (!prev[participant.identity]) return prev;
            const next = { ...prev };
            delete next[participant.identity];
            return next;
          });
        });

        room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
          if (!isCurrentRoom()) return;
          activeSpeakersRef.current = new Set(speakers.map((s) => s.identity));
        });

        room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
          if (!isCurrentRoom()) return;
          setAudioPlaybackBlocked(!room.canPlaybackAudio);
        });

        room.on(
          RoomEvent.TrackMuted,
          (pub: TrackPublication, participant: Participant) => {
            if (!isCurrentRoom()) return;
            if (pub.kind === Track.Kind.Video) {
              if (pub.source === Track.Source.ScreenShare) {
                setScreenTracksByUid((prev) => {
                  if (!prev[participant.identity]) return prev;
                  const next = { ...prev };
                  delete next[participant.identity];
                  return next;
                });
                if (participant.isLocal) setIsScreenSharing(false);
              } else {
                setVideoTracksByUid((prev) => {
                  if (!prev[participant.identity]) return prev;
                  const next = { ...prev };
                  delete next[participant.identity];
                  return next;
                });
                if (participant.isLocal) setIsCameraEnabled(false);
              }
            } else if (
              pub.kind === Track.Kind.Audio &&
              pub.source === Track.Source.Microphone
            ) {
              if (participant.isLocal) {
                setIsMicEnabled(false);
              } else if (participant.identity === roomDoc.hostUid) {
                setHostRemoteMicOn(false);
              }
            }
          }
        );

        room.on(
          RoomEvent.TrackUnmuted,
          (pub: TrackPublication, participant: Participant) => {
            if (!isCurrentRoom()) return;
            if (pub.kind === Track.Kind.Video) {
              const videoTrack = (pub.track as VideoTrack | undefined) ?? undefined;
              if (pub.source === Track.Source.ScreenShare) {
                if (videoTrack && !videoTrack.isMuted) {
                  setScreenTracksByUid((prev) =>
                    prev[participant.identity] === videoTrack
                      ? prev
                      : { ...prev, [participant.identity]: videoTrack }
                  );
                }
                if (participant.isLocal) setIsScreenSharing(true);
              } else {
                if (videoTrack && !videoTrack.isMuted) {
                  setVideoTracksByUid((prev) =>
                    prev[participant.identity] === videoTrack
                      ? prev
                      : { ...prev, [participant.identity]: videoTrack }
                  );
                }
                if (participant.isLocal) setIsCameraEnabled(true);
              }
            } else if (
              pub.kind === Track.Kind.Audio &&
              pub.source === Track.Source.Microphone
            ) {
              if (participant.isLocal) {
                setIsMicEnabled(true);
              } else if (participant.identity === roomDoc.hostUid) {
                setHostRemoteMicOn(true);
              }
            }
          }
        );

        room.on(
          RoomEvent.DataReceived,
          (payload: Uint8Array, participant, _kind, topic) => {
            if (!isCurrentRoom()) return;
            if (topic && topic !== ROOM_CHAT_TOPIC) return;
            try {
              const raw = new TextDecoder().decode(payload);
              const parsed = JSON.parse(raw) as RoomChatPacket;
              if (!parsed || !parsed.id) return;

              if (
                parsed.type === 'room_ended' &&
                (!participant ||
                  participant.identity === roomDoc.hostUid ||
                  parsed.uid === roomDoc.hostUid)
              ) {
                disconnectLiveKit().then(() => {
                  setActiveRoom(null);
                  setRoomError('This live room was ended by the host.');
                });
                return;
              }

              if (parsed.type === 'gift') {
                const giftTxKey = parsed.giftTxId || parsed.id;
                const parsedDiamonds = Math.max(0, Number(parsed.giftDiamonds ?? 0));
                const parsedBeans = Math.max(
                  0,
                  Number(parsed.giftBeans ?? Math.round(parsedDiamonds * 0.7))
                );
                const resolvedReceiverUid =
                  parsed.receiverUid ||
                  (parsed.receiverName === roomDoc.hostName ? roomDoc.hostUid : '');
                if (resolvedReceiverUid && parsedBeans > 0) {
                  setLiveGiftBeansMap((prev) =>
                    prev[giftTxKey]
                      ? prev
                      : {
                          ...prev,
                          [giftTxKey]: {
                            roomId: roomDoc.id,
                            receiverUid: resolvedReceiverUid,
                            beans: parsedBeans,
                          },
                        }
                  );
                }
                triggerGiftEffects({
                  key: giftTxKey,
                  roomId: roomDoc.id,
                  senderUid: participant?.identity || parsed.uid,
                  senderName: parsed.name || 'Viewer',
                  receiverName: parsed.receiverName || roomDoc.hostName,
                  giftId: parsed.giftId,
                  giftName: parsed.giftName || 'Gift',
                  giftIcon: parsed.giftIcon || '🎁',
                  diamonds: parsedDiamonds,
                  beans: parsedBeans,
                });
                return;
              }

              if (parsed.type === 'timer_sync') {
                const senderUid = participant?.identity || parsed.uid;
                if (
                  senderUid !== roomDoc.hostUid ||
                  (participant && participant.identity !== roomDoc.hostUid)
                ) {
                  return;
                }
                if (parsed.timerAction === 'clear') {
                  setRoomTimerRecord(null);
                  return;
                }
                const nextId = parsed.timerId || parsed.id;
                const durationSec = Math.max(1, Number(parsed.timerDurationSec || 60));
                if (parsed.timerAction === 'pause') {
                  const pausedSec = Math.max(
                    0,
                    Number(parsed.timerPausedRemainingSec ?? durationSec)
                  );
                  setRoomTimerRecord({
                    id: nextId,
                    label: parsed.timerLabel || '',
                    durationSec,
                    endsAtMs: null,
                    pausedRemainingSec: pausedSec,
                    status: pausedSec <= 0 ? 'finished' : 'paused',
                  });
                } else {
                  const endsAtMs = Number(
                    parsed.timerEndsAtMs ?? Date.now() + durationSec * 1000
                  );
                  const remaining = Math.max(
                    0,
                    Math.ceil((endsAtMs - Date.now()) / 1000)
                  );
                  setRoomTimerRecord({
                    id: nextId,
                    label: parsed.timerLabel || '',
                    durationSec,
                    endsAtMs,
                    pausedRemainingSec: null,
                    status: remaining <= 0 ? 'finished' : 'running',
                  });
                }
                return;
              }

              if (parsed.type === 'music_sync') {
                const senderUid = participant?.identity || parsed.uid;
                if (senderUid === myAccountRef.current?.uid) return;
                if (
                  senderUid !== roomDoc.hostUid ||
                  (participant && participant.identity !== roomDoc.hostUid)
                ) {
                  return;
                }
                if (parsed.musicAction === 'clear' || !parsed.musicTitle) {
                  setRemoteLiveMusic(null);
                  return;
                }
                setRemoteLiveMusic({
                  title: parsed.musicTitle,
                  isPlaying: Boolean(parsed.musicPlaying),
                  currentTimeSec: Math.max(0, Number(parsed.musicCurrentSec ?? 0)),
                  durationSec: Math.max(0, Number(parsed.musicDurationSec ?? 0)),
                  source: parsed.musicSource ?? 'phone',
                  updatedAtMs: Date.now(),
                });
                return;
              }

              if (parsed.type === 'youtube_sync') {
                const senderUid = participant?.identity || parsed.uid;
                if (senderUid === myAccountRef.current?.uid) return;
                const liveRoomNow = activeRoomRef.current ?? roomDoc;
                const senderAllowed =
                  senderUid === liveRoomNow.hostUid ||
                  Boolean(liveRoomNow.adminIds?.includes(senderUid));
                if (!senderAllowed) {
                  return;
                }
                const incomingVideo = parsed.youtubeVideo;
                if (
                  !incomingVideo ||
                  typeof incomingVideo.videoId !== 'string' ||
                  !/^[a-zA-Z0-9_-]{11}$/.test(incomingVideo.videoId)
                ) {
                  setSyncedYouTubeVideo(null);
                  return;
                }
                const incomingIsPlaying = incomingVideo.isPlaying !== false;
                const rawPos = Number(incomingVideo.positionSec);
                const rawUpdated = Number(incomingVideo.updatedAtMs);
                const sanitized: LiveRoomYouTubeState = {
                  videoId: incomingVideo.videoId,
                  title: String(incomingVideo.title || 'YouTube Video').slice(0, 160),
                  channelTitle: String(incomingVideo.channelTitle || '').slice(0, 100),
                  thumbnailUrl:
                    typeof incomingVideo.thumbnailUrl === 'string' &&
                    incomingVideo.thumbnailUrl.startsWith('https://')
                      ? incomingVideo.thumbnailUrl.slice(0, 512)
                      : `https://i.ytimg.com/vi/${incomingVideo.videoId}/hqdefault.jpg`,
                  startedByUid: String(incomingVideo.startedByUid || senderUid).slice(0, 128),
                  isPlaying: incomingIsPlaying,
                  startedAtMs: Math.max(0, Number(incomingVideo.startedAtMs ?? Date.now())),
                  ...(Number.isFinite(rawPos) ? { positionSec: Math.max(0, rawPos) } : {}),
                  ...(Number.isFinite(rawUpdated) && rawUpdated > 0
                    ? { updatedAtMs: rawUpdated }
                    : {}),
                };
                setSyncedYouTubeVideo(sanitized);
                return;
              }

              if (parsed.type === 'seat_sticker') {
                const senderUid = participant?.identity || parsed.uid;
                const targetUid = parsed.targetUid || senderUid;
                if (targetUid && parsed.stickerEmoji) {
                  triggerSeatStickerOverlay(
                    targetUid,
                    parsed.stickerEmoji,
                    parsed.stickerLabel || '',
                    parsed.name || 'Guest',
                    senderUid,
                    parsed.targetName || '',
                    parsed.avatar || avatarLookupByUid.get(senderUid) || '',
                    parsed.stickerId
                  );
                }
                if (parsed.text) {
                  packetBatcherRef.current.push({ ...parsed, type: 'reaction' });
                }
                return;
              }

              if (parsed.type === 'mic_frame') {
                const senderUid = participant?.identity || parsed.uid;
                if (senderUid && parsed.micFrameId) {
                  setMicFrameByUid((prev) => ({
                    ...prev,
                    [senderUid]: parsed.micFrameId as MicFramePresetId,
                  }));
                }
                return;
              }

              if (parsed.text) {
                packetBatcherRef.current.push(parsed);
              }
            } catch {
              // Ignore malformed packets
            }
          }
        );

        room.on(
          RoomEvent.TrackSubscribed,
          (
            track: RemoteTrack,
            pub: RemoteTrackPublication,
            participant: RemoteParticipant
          ) => {
            if (!isCurrentRoom()) return;
            if (track.kind === Track.Kind.Video) {
              if (pub.source === Track.Source.ScreenShare) {
                if (pub.isMuted || track.isMuted) {
                  setScreenTracksByUid((prev) => {
                    if (!prev[participant.identity]) return prev;
                    const next = { ...prev };
                    delete next[participant.identity];
                    return next;
                  });
                  return;
                }
                setScreenTracksByUid((prev) =>
                  prev[participant.identity] === (track as VideoTrack)
                    ? prev
                    : { ...prev, [participant.identity]: track as VideoTrack }
                );
              } else {
                if (pub.isMuted || track.isMuted) {
                  setVideoTracksByUid((prev) => {
                    if (!prev[participant.identity]) return prev;
                    const next = { ...prev };
                    delete next[participant.identity];
                    return next;
                  });
                  return;
                }
                setVideoTracksByUid((prev) =>
                  prev[participant.identity] === (track as VideoTrack)
                    ? prev
                    : { ...prev, [participant.identity]: track as VideoTrack }
                );
              }
            } else if (track.kind === Track.Kind.Audio) {
              const sid = track.sid || `${participant.identity}-audio`;
              setRemoteAudioTracks((prev) =>
                prev[sid] === (track as RemoteAudioTrack)
                  ? prev
                  : { ...prev, [sid]: track as RemoteAudioTrack }
              );
              if (participant.identity === roomDoc.hostUid) {
                syncHostRemoteAudioState(room, roomDoc.hostUid);
              }
            }
          }
        );

        room.on(
          RoomEvent.TrackUnsubscribed,
          (
            track: RemoteTrack,
            pub: RemoteTrackPublication,
            participant: RemoteParticipant
          ) => {
            if (!isCurrentRoom()) return;
            if (track.kind === Track.Kind.Video) {
              if (pub.source === Track.Source.ScreenShare) {
                setScreenTracksByUid((prev) => {
                  if (!prev[participant.identity]) return prev;
                  const next = { ...prev };
                  delete next[participant.identity];
                  return next;
                });
              } else {
                setVideoTracksByUid((prev) => {
                  if (!prev[participant.identity]) return prev;
                  const next = { ...prev };
                  delete next[participant.identity];
                  return next;
                });
              }
            } else if (track.kind === Track.Kind.Audio) {
              const sid = track.sid || `${participant.identity}-audio`;
              setRemoteAudioTracks((prev) => {
                if (!prev[sid]) return prev;
                const next = { ...prev };
                delete next[sid];
                return next;
              });
              if (participant.identity === roomDoc.hostUid) {
                syncHostRemoteAudioState(room, roomDoc.hostUid);
              }
            }
          }
        );

        room.on(RoomEvent.LocalTrackPublished, (pub: LocalTrackPublication) => {
          if (!isCurrentRoom()) return;
          const me = myAccountRef.current;
          if (pub.kind === Track.Kind.Video && pub.track && me) {
            if (!pub.isMuted && !pub.track.isMuted) {
              if (pub.source === Track.Source.ScreenShare) {
                setScreenTracksByUid((prev) =>
                  prev[me.uid] === (pub.track as VideoTrack)
                    ? prev
                    : { ...prev, [me.uid]: pub.track as VideoTrack }
                );
                setIsScreenSharing(true);
              } else {
                setVideoTracksByUid((prev) =>
                  prev[me.uid] === (pub.track as VideoTrack)
                    ? prev
                    : { ...prev, [me.uid]: pub.track as VideoTrack }
                );
                setIsCameraEnabled(true);
              }
            }
          } else if (
            pub.kind === Track.Kind.Audio &&
            pub.source === Track.Source.Microphone
          ) {
            setIsMicEnabled(true);
            if (pub.track?.mediaStreamTrack) {
              attachLocalAudioAnalyser(pub.track.mediaStreamTrack);
            }
          }
        });

        room.on(RoomEvent.LocalTrackUnpublished, (pub: LocalTrackPublication) => {
          if (!isCurrentRoom()) return;
          const me = myAccountRef.current;
          if (pub.kind === Track.Kind.Video && me) {
            if (pub.source === Track.Source.ScreenShare) {
              setScreenTracksByUid((prev) => {
                if (!prev[me.uid]) return prev;
                const next = { ...prev };
                delete next[me.uid];
                return next;
              });
              setIsScreenSharing(false);
            } else if (!replacingCamTrackRef.current) {
              setVideoTracksByUid((prev) => {
                if (!prev[me.uid]) return prev;
                const next = { ...prev };
                delete next[me.uid];
                return next;
              });
              setIsCameraEnabled(false);
            }
          } else if (
            pub.kind === Track.Kind.Audio &&
            pub.source === Track.Source.Microphone
          ) {
            setIsMicEnabled(false);
            cleanupLocalAnalyser();
          }
        });

        room.on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
          if (!isCurrentRoom()) return;
          cleanupLocalAnalyser();
          setConnState(ConnectionState.Disconnected);
          setIsMicEnabled(false);
          setIsCameraEnabled(false);
          setIsScreenSharing(false);
          setVideoTracksByUid({});
          setScreenTracksByUid({});

          const currentRoom = activeRoomRef.current;
          const isTerminalDisconnect =
            reason === DisconnectReason.CLIENT_INITIATED ||
            reason === DisconnectReason.ROOM_DELETED ||
            reason === DisconnectReason.PARTICIPANT_REMOVED ||
            reason === DisconnectReason.DUPLICATE_IDENTITY ||
            reason === DisconnectReason.JOIN_FAILURE;

          if (
            !isTerminalDisconnect &&
            currentRoom &&
            currentRoom.id === roomDoc.id &&
            autoReconnectAttemptsRef.current < 3 &&
            connectToLiveKitRoomRef.current
          ) {
            autoReconnectAttemptsRef.current += 1;
            const retryDelay = 1000 * autoReconnectAttemptsRef.current;
            if (reconnectRetryTimerRef.current) {
              window.clearTimeout(reconnectRetryTimerRef.current);
            }
            reconnectRetryTimerRef.current = window.setTimeout(() => {
              reconnectRetryTimerRef.current = null;
              const target = activeRoomRef.current;
              const me = myAccountRef.current;
              const seat = mySeatRef.current;
              if (
                !target ||
                target.id !== roomDoc.id ||
                !me ||
                isConnectingRef.current ||
                livekitRoomRef.current !== room
              ) {
                return;
              }
              const selfHost = target.hostUid === me.uid;
              const shouldPublish = Boolean(seat) || selfHost;
              void connectToLiveKitRoomRef.current?.(target, shouldPublish, {
                preserveSeat: true,
                suppressJoinPacket: true,
                autoEnableMic: Boolean(seat?.isMicOn),
                enableCamera: Boolean(
                  seat?.isCameraOn && isCameraCapableRoom(target.roomType)
                ),
              });
            }, retryDelay);
          }
        });

          return wireRemoteParticipant;
        };

        const createRoomInstance = () => {
          const playbackAudioCtx = getLivePlaybackAudioContext();
          if (playbackAudioCtx && playbackAudioCtx.state === 'suspended') {
            void playbackAudioCtx.resume().catch(() => {});
          }
          const vp = performanceManager.getRecommendedVideoProfile(
            isMultiGuestStageRoom(roomDoc.roomType)
          );
          return new Room({
            adaptiveStream: true,
            dynacast: true,
            webAudioMix: playbackAudioCtx
              ? { audioContext: playbackAudioCtx }
              : true,
            audioCaptureDefaults: {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
              channelCount: 2,
              sampleRate: 48000,
            },
            videoCaptureDefaults: {
              facingMode: chosenFacing,
              resolution: {
                width: vp.width,
                height: vp.height,
                frameRate: vp.frameRate,
              },
            },
            publishDefaults: {
              audioPreset: AudioPresets.musicHighQuality,
              stopMicTrackOnMute: false,
              dtx: true,
              red: true,
              simulcast: vp.simulcast,
              videoEncoding: {
                maxBitrate: vp.maxBitrate,
                maxFramerate: vp.frameRate,
              },
              degradationPreference: 'maintain-framerate',
            },
          });
        };

        const connectOptions = {
          autoSubscribe: true,
          maxRetries: 2,
          websocketTimeout: 25000,
          peerConnectionTimeout: 25000,
        };

        const isRetryableLiveKitError = (err: unknown): boolean => {
          const msg = err instanceof Error ? err.message.toLowerCase() : '';
          return (
            msg.includes('timed out') ||
            msg.includes('timeout') ||
            msg.includes('leave request') ||
            msg.includes('state_mismatch') ||
            msg.includes('signal connection') ||
            msg.includes('unreachable') ||
            msg.includes('not reachable') ||
            msg.includes('websocket')
          );
        };

        let tokenInfo = await (
          initialMedia?.preFetchedTokenPromise ??
          requestLiveKitToken(roomDoc.id, wantPublish || isSelfHost)
        );
        if (isStaleAttempt()) {
          releaseUnusedPreAcquiredTrack();
          return null;
        }

        let room = createRoomInstance();
        livekitRoomRef.current = room;
        let wireRemoteParticipant = wireRoomListeners(room);

        try {
          await room.connect(tokenInfo.url, tokenInfo.token, connectOptions);
        } catch (firstErr) {
          if (livekitRoomRef.current === room) {
            livekitRoomRef.current = null;
          }
          await room.disconnect().catch(() => {});
          if (isStaleAttempt() || !isRetryableLiveKitError(firstErr)) {
            throw firstErr;
          }
          await new Promise((r) => window.setTimeout(r, 500));
          if (isStaleAttempt()) return null;

          tokenInfo = await requestLiveKitToken(
            roomDoc.id,
            wantPublish || isSelfHost
          );
          if (isStaleAttempt()) return null;

          room = createRoomInstance();
          livekitRoomRef.current = room;
          wireRemoteParticipant = wireRoomListeners(room);
          await room.connect(tokenInfo.url, tokenInfo.token, connectOptions);
        }

        if (isStaleAttempt()) {
          releaseUnusedPreAcquiredTrack();
          if (livekitRoomRef.current === room) {
            livekitRoomRef.current = null;
          }
          await room.disconnect().catch(() => {});
          return null;
        }
        room.remoteParticipants.forEach(wireRemoteParticipant);
        const effectiveCanPublish =
          Boolean(tokenInfo.canPublish) &&
          room.localParticipant.permissions?.canPublish !== false;
        hasConnectedRoomRef.current = roomDoc.id;
        setHasConnectedInSession(true);
        setActiveRoom(roomDoc);
        setGiftReceiverUid(roomDoc.hostUid);
        setCanPublishMedia(effectiveCanPublish);
        setConnState(room.state);
        setAudioPlaybackBlocked(!room.canPlaybackAudio);
        syncParticipantCount(room);
        syncHostRemoteAudioState(room, roomDoc.hostUid);

        const shouldActivateMic = isSelfHost || Boolean(initialMedia?.autoEnableMic);
        if (shouldActivateMic && tokenInfo.canPublish) {
          const wantInitCam =
            Boolean(initialMedia?.enableCamera) &&
            isCameraCapableRoom(roomDoc.roomType);
          const preAcquireCamPromise =
            wantInitCam &&
            !(
              initialMedia?.preAcquiredVideoTrack &&
              initialMedia.preAcquiredVideoTrack.readyState === 'live'
            )
              ? acquireCameraVideoTrack(chosenFacing).catch(() => null)
              : Promise.resolve(initialMedia?.preAcquiredVideoTrack ?? null);

          if (!wantInitCam) {
            releaseUnusedPreAcquiredTrack();
          }

          // Serialize LiveKit publish negotiations (mic -> screenShare -> camera) to avoid SDP NegotiationError collisions
          try {
            await room.localParticipant.setMicrophoneEnabled(true);
            if (!isStaleAttempt() && livekitRoomRef.current === room) {
              setIsMicEnabled(true);
            }
          } catch (mediaErr) {
            setPermissionError(
              mediaErr instanceof Error
                ? `Mic permission: ${mediaErr.message}`
                : 'Microphone access denied — tap Mic On to retry.'
            );
          }

          if (
            isSelfHost &&
            initialMedia?.enableScreenShare &&
            roomDoc.roomType === 'game_live' &&
            !isStaleAttempt() &&
            livekitRoomRef.current === room
          ) {
            try {
              const preStream = initialMedia.preCapturedScreenStream;
              if (preStream && preStream.getVideoTracks().length > 0) {
                const vidTrack = preStream.getVideoTracks()[0];
                const pub = await room.localParticipant.publishTrack(vidTrack, {
                  source: Track.Source.ScreenShare,
                });
                const audTrack = preStream.getAudioTracks()[0];
                if (audTrack) {
                  await room.localParticipant
                    .publishTrack(audTrack, {
                      source: Track.Source.ScreenShareAudio,
                    })
                    .catch(() => {});
                }
                setIsScreenSharing(true);
                if (pub?.videoTrack && myAccountRef.current) {
                  const uid = myAccountRef.current.uid;
                  setScreenTracksByUid((prev) => ({
                    ...prev,
                    [uid]: pub.videoTrack as VideoTrack,
                  }));
                }
              } else if (
                navigator.mediaDevices &&
                'getDisplayMedia' in navigator.mediaDevices
              ) {
                const pub = await room.localParticipant.setScreenShareEnabled(true);
                setIsScreenSharing(true);
                if (pub?.videoTrack && myAccountRef.current) {
                  const uid = myAccountRef.current.uid;
                  setScreenTracksByUid((prev) => ({
                    ...prev,
                    [uid]: pub.videoTrack as VideoTrack,
                  }));
                }
              } else {
                setPermissionError(
                  'Browser screen sharing is unavailable on this mobile browser — broadcasting facecam + voice commentary!'
                );
              }
            } catch (screenErr) {
              setPermissionError(
                screenErr instanceof Error
                  ? `Screen share notice: ${screenErr.message}`
                  : 'Screen sharing is not supported on this browser — facecam + voice active!'
              );
            }
          }

          if (wantInitCam) {
            const acquiredForInit = await preAcquireCamPromise;
            if (!isStaleAttempt() && livekitRoomRef.current === room) {
              handedOffVideoTrack = true;
              try {
                await enableProcessedCamera(
                  room,
                  chosenFacing,
                  acquiredForInit
                );
              } catch (camErr) {
                if (acquiredForInit && acquiredForInit.readyState === 'live') {
                  acquiredForInit.stop();
                }
                setPermissionError(
                  camErr instanceof Error
                    ? `Camera notice: ${camErr.message}`
                    : 'Tap Cam On when ready to enable video.'
                );
              }
            } else if (acquiredForInit && acquiredForInit.readyState === 'live') {
              acquiredForInit.stop();
            }
          }
        } else {
          releaseUnusedPreAcquiredTrack();
        }

        if (!initialMedia?.preserveSeat && !initialMedia?.suppressJoinPacket) {
          publishRoomPacket(
            'join',
            isSelfHost ? 'started hosting live' : 'joined the room',
            room
          );
        }
        return room;
      } catch (err) {
        releaseUnusedPreAcquiredTrack();
        const stale = livekitRoomRef.current;
        if (stale) {
          livekitRoomRef.current = null;
          await stale.disconnect().catch(() => {});
        }
        if (!isStaleAttempt()) {
          const errMsg = err instanceof Error ? err.message : '';
          if (!/client initiated disconnect|client_initiated/i.test(errMsg)) {
            setRoomError(
              errMsg || 'Unable to connect to live room.'
            );
          }
        }
        return null;
      } finally {
        releaseUnusedPreAcquiredTrack();
        if (!isStaleAttempt()) {
          isConnectingRef.current = false;
          setJoiningRoomId(null);
        }
      }
    },
    [
      attachLocalAudioAnalyser,
      cameraFacingMode,
      cleanupLocalAnalyser,
      disconnectLiveKit,
      enableProcessedCamera,
      publishRoomPacket,
      pushRoomPacket,
      syncHostRemoteAudioState,
      syncParticipantCount,
      triggerGiftEffects,
    ]
  );

  connectToLiveKitRoomRef.current = connectToLiveKitRoom;

  const ensurePublishableRoom = useCallback(
    async (roomDoc: LiveRoom): Promise<Room | null> => {
      const current = livekitRoomRef.current;
      if (
        current &&
        current.state === ConnectionState.Connected &&
        current.localParticipant.permissions?.canPublish === true
      ) {
        return current;
      }
      upgradingPublishForRoomRef.current = roomDoc.id;
      return connectToLiveKitRoom(roomDoc, true, { preserveSeat: true });
    },
    [connectToLiveKitRoom]
  );

  // Auto-upgrade LiveKit connection with publish grants when a user is seated (e.g. host approved request or rejoined while seated)
  useEffect(() => {
    if (!activeRoom || !isApproved || !myAccount) return;
    if (
      connState !== ConnectionState.Connected ||
      joiningRoomId ||
      isConnectingRef.current
    ) {
      return;
    }

    const isSelfHost = activeRoom.hostUid === myAccount.uid;
    const shouldPublish = Boolean(mySeat) || isSelfHost;
    if (!shouldPublish) {
      upgradingPublishForRoomRef.current = null;
      lastSeatSyncedKeyRef.current = null;
      return;
    }

    const room = livekitRoomRef.current;
    const hasPublishGrant =
      room?.localParticipant.permissions?.canPublish === true && canPublishMedia;
    if (hasPublishGrant) {
      upgradingPublishForRoomRef.current = null;
      if (!isSelfHost && mySeat && room && !cameraToggleBusyRef.current) {
        const seatKey = `${activeRoom.id}:${mySeat.seatIndex}`;
        if (lastSeatSyncedKeyRef.current !== seatKey) {
          lastSeatSyncedKeyRef.current = seatKey;
          const seatMic = Boolean(mySeat.isMicOn && !isMicEnabled);
          const seatCam = Boolean(
            mySeat.isCameraOn &&
              !isCameraEnabled &&
              isCameraCapableRoom(activeRoom.roomType)
          );
          if (seatMic || seatCam) {
            void (async () => {
              if (seatMic && livekitRoomRef.current === room) {
                await room.localParticipant
                  .setMicrophoneEnabled(true)
                  .then(() => setIsMicEnabled(true))
                  .catch(() => {});
              }
              if (seatCam && livekitRoomRef.current === room) {
                await enableProcessedCamera(room, cameraFacingMode).catch(() => {});
              }
            })();
          }
        }
      }
      return;
    }

    if (myAccount.isMuted && !isAdmin && !isSelfHost) return;
    if (upgradingPublishForRoomRef.current === activeRoom.id) return;

    upgradingPublishForRoomRef.current = activeRoom.id;
    const wantSeatCam = Boolean(
      mySeat?.isCameraOn && isCameraCapableRoom(activeRoom.roomType)
    );
    const wantSeatMic = Boolean(mySeat?.isMicOn);
    if (!isSelfHost && mySeat) {
      lastSeatSyncedKeyRef.current = `${activeRoom.id}:${mySeat.seatIndex}`;
    }
    void connectToLiveKitRoom(activeRoom, true, {
      preserveSeat: true,
      autoEnableMic: wantSeatMic,
      enableCamera: wantSeatCam,
    })
      .finally(() => {
        if (upgradingPublishForRoomRef.current === activeRoom.id) {
          upgradingPublishForRoomRef.current = null;
        }
      });
  }, [
    activeRoom,
    isApproved,
    myAccount,
    connState,
    joiningRoomId,
    mySeat,
    canPublishMedia,
    isAdmin,
    isMicEnabled,
    isCameraEnabled,
    cameraFacingMode,
    connectToLiveKitRoom,
    enableProcessedCamera,
  ]);

  const enterLiveRoom = useCallback(
    (found: LiveRoom) => {
      const me = myAccountRef.current;
      const isMine = me?.uid === found.hostUid;
      const supportsStagePopup =
        found.roomType === 'multi_guest' ||
        found.roomType === 'video' ||
        found.roomType === 'camera' ||
        found.roomType === 'voice';

      clearJoinPromptTimer();
      // Show stage immediately and pre-warm auth + connect LiveKit in parallel
      setActiveSheet(null);
      setThreeLineMenuOpen(false);
      setActiveRoom(found);
      setGiftReceiverUid(found.hostUid);
      setJoinPromptState(null);
      autoJoinTargetRef.current = found.id;
      void auth.currentUser?.getIdToken().catch(() => null);
      void connectToLiveKitRoom(found, isMine);

      // Only Open / Public rooms auto-prompt after 3 seconds; Invitation (private) rooms stay as viewers until request & host approval
      if (
        !isMine &&
        supportsStagePopup &&
        found.accessMode !== 'private' &&
        found.maxSeats > 0 &&
        !(me?.isMuted && !isAdmin)
      ) {
        joinPromptTimerRef.current = window.setTimeout(() => {
          joinPromptTimerRef.current = null;
          if (autoJoinTargetRef.current !== found.id) return;
          const liveRoomNow = activeRoomRef.current;
          if (!liveRoomNow || liveRoomNow.id !== found.id) return;
          if (liveRoomNow.accessMode === 'private') return;
          const meNow = myAccountRef.current;
          if (!meNow || meNow.uid === liveRoomNow.hostUid || mySeatRef.current) return;
          if (meNow.isMuted && !isAdmin) return;
          if (liveRoomNow.maxSeats <= 0) return;

          const lockedSet = new Set(liveRoomNow.lockedSeats ?? []);
          const occupiedSet = new Set(seatsRef.current.map((s) => s.seatIndex));
          let openCount = 0;
          for (let idx = 0; idx < liveRoomNow.maxSeats; idx += 1) {
            if (!occupiedSet.has(idx) && !lockedSet.has(idx)) {
              openCount += 1;
            }
          }
          if (openCount <= 0) return;

          setJoinPromptState({
            room: liveRoomNow,
            openCount,
            mode: 'public_prompt',
          });
        }, 3000);
      }
    },
    [isAdmin, connectToLiveKitRoom, clearJoinPromptTimer]
  );

  // Deep-link join requested from Discovery, Leaderboards, or Live Invites (sync before first paint)
  useLayoutEffect(() => {
    if (!initialJoinRoomId || !isApproved) return;
    const found =
      rooms.find((r) => r.id === initialJoinRoomId) ??
      preloadedRooms?.find((r) => r.id === initialJoinRoomId);
    if (!found) return;
    onConsumeInitialRoom?.();
    enterLiveRoom(found);
  }, [
    initialJoinRoomId,
    rooms,
    preloadedRooms,
    isApproved,
    onConsumeInitialRoom,
    enterLiveRoom,
  ]);

  const handleUploadCoverFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !myAccount) return;
    setUploadingCover(true);
    setRoomError(null);
    try {
      const url = await uploadLiveCover(myAccount.uid, file);
      setNewRoomCoverUrl(url);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to upload cover photo.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleAssignInvitedGuest = (slotIndex: number, memberUid: string | null) => {
    setInvitedGuestUids((prev) => {
      const next = [...prev];
      if (memberUid) {
        for (let i = 0; i < next.length; i += 1) {
          if (next[i] === memberUid) next[i] = null;
        }
      }
      next[slotIndex] = memberUid;
      return next;
    });
  };

  const handleSendGuestInviteNotification = async (
    targetUid: string,
    roomId: string,
    roomTitleText: string,
    roomTypeVal: LiveRoomType
  ) => {
    if (!myAccount || targetUid === myAccount.uid) return;
    await createNotificationRecord({
      recipientUid: targetUid,
      senderUid: myAccount.uid,
      type: 'direct_message',
      title: 'Live Guest Invite',
      body: `${myAccount.displayName || myAccount.username} invited you to join "${roomTitleText}" (${MODE_META[roomTypeVal].label}).`,
      linkSection: 'live',
      linkTargetId: roomId,
    });
  };

  const clearGoLiveCountdownTimers = useCallback(() => {
    for (const timerId of countdownTimersRef.current) {
      window.clearTimeout(timerId);
    }
    countdownTimersRef.current = [];
  }, []);

  const cancelGoLiveCountdown = useCallback(
    (exitStage = true) => {
      countdownCancelRef.current = true;
      clearGoLiveCountdownTimers();
      setGoLiveCountdown(null);
      if (countdownPreviewStreamRef.current) {
        countdownPreviewStreamRef.current.getTracks().forEach((t) => t.stop());
        countdownPreviewStreamRef.current = null;
      }
      setCountdownPreviewStream(null);
      if (exitStage) {
        setActiveRoom(null);
      }
    },
    [clearGoLiveCountdownTimers]
  );

  const handleCreateRoom = async () => {
    if (!myAccount || activeRoom || creatingRoom) return;
    const effectiveTitle =
      newRoomTitle.trim() ||
      `${myAccount.displayName || myAccount.username}'s ${MODE_META[newRoomType].shortLabel}`;
    setRoomError(null);
    setCreatingRoom(true);
    void enterFullscreenSafe(stageRootRef.current ?? document.documentElement);
    setIsFullscreen(true);

    const wantCam = previewCamOn && isCameraCapableRoom(newRoomType);

    // Hand off the live preview video track directly to LiveKit so Go Live never re-opens the camera sensor
    let handoffVideoTrack: MediaStreamTrack | null = null;
    if (previewStreamRef.current) {
      const existingTracks = previewStreamRef.current.getTracks();
      if (wantCam) {
        const liveVid = existingTracks.find(
          (t) => t.kind === 'video' && t.readyState === 'live'
        );
        handoffVideoTrack = liveVid ?? null;
      }
      for (const t of existingTracks) {
        if (t !== handoffVideoTrack) {
          t.stop();
        }
      }
      previewStreamRef.current = null;
    }
    setPreviewStream(null);
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }

    // Transfer pre-captured screen stream ownership if present
    const transferredScreenStream = gameScreenStreamRef.current;
    gameScreenStreamRef.current = null;
    setGameScreenStream(null);

    const modeLimit = MODE_META[newRoomType].maxAllowed;
    const minSeats =
      newRoomType === 'standard_live' || newRoomType === 'game_live' ? 0 : 1;
    const clampedSeats = Math.max(minSeats, Math.min(modeLimit, newRoomMaxSeats));
    const presetRoomId = `hry_${newRoomType}_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;

    const initialSetupConfig = extractRoomSetupConfig({
      ...studioSettings,
      hashtags: newRoomType === 'standard_live' ? studioSettings.hashtags : undefined,
    });

    const newRoomDoc: LiveRoom = {
      id: presetRoomId,
      title: effectiveTitle,
      roomType: newRoomType,
      hostUid: myAccount.uid,
      hostName: myAccount.displayName || myAccount.username,
      hostAvatar: myAccount.profilePicture,
      hostBigoId: myAccount.bigoId,
      maxSeats: clampedSeats,
      accessMode: liveAccessMode,
      isRestricted: isAdmin ? newRoomRestricted : false,
      isActive: true,
      coverUrl: newRoomCoverUrl,
      category: newRoomCategory,
      activeEventTitle: newRoomEventTitle,
      setupConfig: initialSetupConfig,
      heartCount: 0,
      peakViewers: 1,
      createdAt: null,
      updatedAt: null,
    };

    const guestsToInvite = invitedGuestUids
      .slice(0, clampedSeats)
      .filter((u): u is string => Boolean(u && u !== myAccount.uid));
    setInvitedGuestUids(Array<string | null>(12).fill(null));
    setActiveSheet(null);
    setThreeLineMenuOpen(false);

    // Keep live camera visible inside the actual live panel during the 3-second countdown
    const countdownStream = handoffVideoTrack ? new MediaStream([handoffVideoTrack]) : null;
    countdownPreviewStreamRef.current = countdownStream;
    setCountdownPreviewStream(countdownStream);

    // Enter the actual Live panel in automatic fullscreen immediately with a 3-second countdown
    countdownCancelRef.current = false;
    clearGoLiveCountdownTimers();
    setIsCameraEnabled(wantCam);
    setIsMicEnabled(newRoomType === 'voice' || isCameraCapableRoom(newRoomType));
    setCameraFacingMode(previewFacingMode);
    setActiveRoom(newRoomDoc);
    setGiftReceiverUid(newRoomDoc.hostUid);
    setCreatingRoom(false);
    setGoLiveCountdown(3);

    const countdownFinished = await new Promise<boolean>((resolve) => {
      const t2 = window.setTimeout(() => {
        if (countdownCancelRef.current) {
          resolve(false);
          return;
        }
        setGoLiveCountdown(2);
      }, 1000);
      const t1 = window.setTimeout(() => {
        if (countdownCancelRef.current) {
          resolve(false);
          return;
        }
        setGoLiveCountdown(1);
      }, 2000);
      const t0 = window.setTimeout(() => {
        setGoLiveCountdown(null);
        resolve(!countdownCancelRef.current);
      }, 3000);
      countdownTimersRef.current = [t2, t1, t0];
    });

    clearGoLiveCountdownTimers();
    countdownPreviewStreamRef.current = null;
    setCountdownPreviewStream(null);

    if (
      !countdownFinished ||
      countdownCancelRef.current ||
      !activeRoomRef.current ||
      activeRoomRef.current.id !== presetRoomId
    ) {
      if (handoffVideoTrack && handoffVideoTrack.readyState === 'live') {
        handoffVideoTrack.stop();
      }
      if (transferredScreenStream) {
        transferredScreenStream.getTracks().forEach((t) => t.stop());
      }
      return;
    }

    try {
      const [createdId] = await Promise.all([
        createLiveRoom(
          myAccount,
          effectiveTitle,
          newRoomType,
          isAdmin ? newRoomRestricted : false,
          clampedSeats,
          {
            roomId: presetRoomId,
            coverUrl: newRoomCoverUrl,
            category: newRoomCategory,
            activeEventTitle: newRoomEventTitle,
            accessMode: liveAccessMode,
            setupConfig: initialSetupConfig,
          }
        ),
        auth.currentUser?.getIdToken().catch(() => null) ?? Promise.resolve(null),
      ]);

      if (!activeRoomRef.current || activeRoomRef.current.id !== presetRoomId) {
        if (handoffVideoTrack && handoffVideoTrack.readyState === 'live') {
          handoffVideoTrack.stop();
        }
        if (transferredScreenStream) {
          transferredScreenStream.getTracks().forEach((t) => t.stop());
        }
        void endLiveRoom(createdId).catch(() => {});
        return;
      }

      markHostedLiveToday(myAccount.uid);

      if (guestsToInvite.length > 0) {
        Promise.all(
          guestsToInvite.map((uid) =>
            handleSendGuestInviteNotification(uid, createdId, effectiveTitle, newRoomType)
          )
        ).catch(() => {});
      }

      const passedVideoTrack = handoffVideoTrack;
      handoffVideoTrack = null;
      const connectedRoom = await connectToLiveKitRoom(newRoomDoc, true, {
        enableCamera: wantCam,
        enableScreenShare: newRoomType === 'game_live',
        preCapturedScreenStream: transferredScreenStream,
        preAcquiredVideoTrack: passedVideoTrack,
        facingMode: previewFacingMode,
      });
      if (!connectedRoom && activeRoomRef.current?.id === presetRoomId) {
        setActiveRoom(null);
        void endLiveRoom(createdId).catch(() => {});
      }
    } catch (err) {
      if (handoffVideoTrack && handoffVideoTrack.readyState === 'live') {
        handoffVideoTrack.stop();
      }
      if (transferredScreenStream) {
        transferredScreenStream.getTracks().forEach((t) => t.stop());
      }
      if (activeRoomRef.current?.id === presetRoomId) {
        setActiveRoom(null);
      }
      setRoomError(
        err instanceof Error ? err.message : 'Unable to create live room.'
      );
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleAdjustSeatCount = async (nextCount: number) => {
    if (!activeRoom || !isHost) return;
    const minSeats =
      activeRoom.roomType === 'standard_live' || activeRoom.roomType === 'game_live'
        ? 0
        : 3;
    const maxAllowed = MODE_META[activeRoom.roomType]?.maxAllowed ?? MAX_SEATS_LIMIT;
    const clamped = Math.max(minSeats, Math.min(maxAllowed, nextCount));
    if (clamped === activeRoom.maxSeats) return;
    setUpdatingSeatCount(true);
    try {
      await updateLiveRoomMaxSeats(activeRoom.id, clamped);
      setActiveRoom((prev) => (prev ? { ...prev, maxSeats: clamped } : null));
    } catch (err) {
      setPermissionError(
        err instanceof Error
          ? err.message
          : 'Unable to update guest seat count.'
      );
    } finally {
      setUpdatingSeatCount(false);
    }
  };

  const handleToggleLockSeat = useCallback(
    async (seatIndex: number) => {
      const currentRoom = activeRoomRef.current;
      if (!currentRoom || !isHost || updatingLock) return;
      if (seatIndex < 0 || seatIndex >= currentRoom.maxSeats) return;

      const currentLocked = new Set(currentRoom.lockedSeats ?? []);
      const locking = !currentLocked.has(seatIndex);
      if (locking) {
        currentLocked.add(seatIndex);
      } else {
        currentLocked.delete(seatIndex);
      }
      const nextLocked = Array.from(currentLocked).sort((a, b) => a - b);

      setUpdatingLock(true);
      setPermissionError(null);
      try {
        await updateLiveRoomLockedSeats(currentRoom.id, nextLocked);
        setActiveRoom((prev) =>
          prev && prev.id === currentRoom.id
            ? { ...prev, lockedSeats: nextLocked }
            : prev
        );
      } catch (err) {
        setPermissionError(
          err instanceof Error
            ? err.message
            : 'Unable to update seat lock state.'
        );
      } finally {
        setUpdatingLock(false);
      }
    },
    [isHost, updatingLock]
  );

  const openJoinPromptForRoom = useCallback(
    (targetRoom: LiveRoom, mode: 'public_prompt' | 'private_request') => {
      const lockedSet = new Set(targetRoom.lockedSeats ?? []);
      let openCount = 0;
      for (let i = 0; i < targetRoom.maxSeats; i += 1) {
        if (!seatByIndex.has(i) && !lockedSet.has(i)) {
          openCount += 1;
        }
      }
      setJoinPromptState({ room: targetRoom, openCount, mode });
    },
    [seatByIndex]
  );

  const handleTakeSeat = useCallback(
    async (seatIndex: number) => {
      const me = myAccountRef.current;
      const currentRoom = activeRoomRef.current;
      if (!currentRoom || !me || takingSeatRef.current) return;
      setPermissionError(null);

      if (currentRoom.hostUid === me.uid) {
        setPermissionError(
          'You are the Room Host — you already broadcast on the Host Stage above.'
        );
        return;
      }

      if (me.isMuted && !isAdmin) {
        setPermissionError('Muted accounts cannot take a voice or camera seat.');
        return;
      }

      const currentSeat = mySeatRef.current;
      if (currentRoom.accessMode === 'private' && !currentSeat) {
        openJoinPromptForRoom(currentRoom, 'private_request');
        return;
      }

      if (seatIndex < 0 || seatIndex >= currentRoom.maxSeats) return;
      if ((currentRoom.lockedSeats ?? []).includes(seatIndex)) {
        setPermissionError('This guest seat slot is locked by the host.');
        return;
      }

      const occupiedSeat = seatsRef.current.find((s) => s.seatIndex === seatIndex);
      if (occupiedSeat && occupiedSeat.uid !== me.uid) {
        setPermissionError('That seat is already occupied by another member.');
        return;
      }

      takingSeatRef.current = true;
      clearJoinPromptTimer();
      setJoinPromptState(null);

      try {
        const previousSeat = mySeatRef.current;
        const isSwitchingSlot = Boolean(
          previousSeat && previousSeat.seatIndex !== seatIndex
        );
        const currentLk = livekitRoomRef.current;
        const wasMicActiveBeforeSwitch = Boolean(
          isMicEnabled ||
            currentLk?.localParticipant.isMicrophoneEnabled ||
            previousSeat?.isMicOn
        );
        const targetMicOn = isSwitchingSlot ? wasMicActiveBeforeSwitch : true;
        const targetCamOn = isCameraCapableRoom(currentRoom.roomType)
          ? isCameraEnabled
          : false;

        const alreadyPublishable = Boolean(
          currentLk &&
            currentLk.state === ConnectionState.Connected &&
            currentLk.localParticipant.permissions?.canPublish === true
        );

        upgradingPublishForRoomRef.current = currentRoom.id;
        const prefetchedTokenPromise = alreadyPublishable
          ? null
          : requestLiveKitToken(currentRoom.id, true);
        if (prefetchedTokenPromise) {
          void prefetchedTokenPromise.catch(() => {});
        }

        lastSeatSyncedKeyRef.current = `${currentRoom.id}:${seatIndex}`;
        await claimLiveRoomSeat(
          currentRoom.id,
          seatIndex,
          me,
          targetCamOn,
          targetMicOn
        );

        if (!isSwitchingSlot && me.uid !== currentRoom.hostUid) {
          void recordRoomHeatEvent(currentRoom.id, 'guest_seat_join');
        }

        if (previousSeat && previousSeat.seatIndex !== seatIndex) {
          await leaveLiveRoomSeat(currentRoom.id, previousSeat.seatIndex).catch(
            () => {}
          );
        }

        const activeLk = alreadyPublishable
          ? currentLk
          : await connectToLiveKitRoom(currentRoom, true, {
              preserveSeat: true,
              preFetchedTokenPromise: prefetchedTokenPromise,
            });

        if (
          activeLk &&
          activeLk.state === ConnectionState.Connected &&
          activeLk.localParticipant.permissions?.canPublish === true
        ) {
          if (targetMicOn) {
            if (!activeLk.localParticipant.isMicrophoneEnabled) {
              try {
                await activeLk.localParticipant.setMicrophoneEnabled(true);
                setIsMicEnabled(true);
              } catch (mediaErr) {
                await updateLiveRoomSeatState(
                  currentRoom.id,
                  seatIndex,
                  targetCamOn,
                  false
                ).catch(() => {});
                setPermissionError(
                  mediaErr instanceof Error
                    ? `Microphone permission error: ${mediaErr.message}`
                    : 'Microphone access was denied by your browser.'
                );
              }
            } else {
              setIsMicEnabled(true);
            }
          } else {
            if (activeLk.localParticipant.isMicrophoneEnabled) {
              await activeLk.localParticipant
                .setMicrophoneEnabled(false)
                .catch(() => {});
            }
            setIsMicEnabled(false);
          }
        } else {
          await updateLiveRoomSeatState(
            currentRoom.id,
            seatIndex,
            targetCamOn,
            false
          ).catch(() => {});
          setPermissionError(
            'Unable to activate live audio permissions right now. Please try tapping Mic again.'
          );
        }
      } catch (err) {
        setPermissionError(
          err instanceof Error ? err.message : 'Unable to claim seat.'
        );
      } finally {
        takingSeatRef.current = false;
        if (upgradingPublishForRoomRef.current === currentRoom.id) {
          upgradingPublishForRoomRef.current = null;
        }
      }
    },
    [
      clearJoinPromptTimer,
      connectToLiveKitRoom,
      isAdmin,
      isCameraEnabled,
      isMicEnabled,
      openJoinPromptForRoom,
    ]
  );

  const handleRequestSeat = async (requestMode: 'video' | 'voice' = 'video') => {
    if (!activeRoom || !myAccount || isHost || mySeat) return;
    if (hasPendingSeatRequest) {
      setPermissionError('Your guest seat request is already pending Host approval.');
      return;
    }
    setRequestingSeat(true);
    setPermissionError(null);
    try {
      const lockedSet = new Set(activeRoom.lockedSeats ?? []);
      let openIdx = -1;
      for (let i = 0; i < Math.max(1, activeRoom.maxSeats); i += 1) {
        if (!seatByIndex.has(i) && !lockedSet.has(i)) {
          openIdx = i;
          break;
        }
      }
      if (openIdx < 0) {
        setPermissionError('All guest seats are currently full or locked by host.');
        return;
      }
      await requestLiveSeat(activeRoom.id, myAccount, openIdx, requestMode);
      setPermissionError('Guest seat request sent to Host!');
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to send seat request.'
      );
    } finally {
      setRequestingSeat(false);
    }
  };

  const handleApproveSeatRequest = async (req: LiveSeatRequest, approve: boolean) => {
    if (!activeRoom || !isHost) return;
    try {
      await respondLiveSeatRequest({
        roomId: activeRoom.id,
        request: req,
        approve,
        enableCamera: isCameraCapableRoom(activeRoom.roomType),
      });
      if (approve && req.uid !== activeRoom.hostUid) {
        void recordRoomHeatEvent(activeRoom.id, 'guest_seat_join', req.uid);
      }
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to process seat request.'
      );
    }
  };

  const handleKickSeat = useCallback(
    (seatIndex: number) => {
      const currentRoom = activeRoomRef.current;
      if (!currentRoom || !isHost) return;
      leaveLiveRoomSeat(currentRoom.id, seatIndex).catch(() => {});
    },
    [isHost]
  );

  const handleQuickTakeSeat = () => {
    if (!activeRoom || isHost) return;
    if (activeRoom.accessMode === 'private') {
      openJoinPromptForRoom(activeRoom, 'private_request');
      return;
    }
    const lockedSet = new Set(activeRoom.lockedSeats ?? []);
    for (let idx = 0; idx < activeRoom.maxSeats; idx += 1) {
      if (!seatByIndex.has(idx) && !lockedSet.has(idx)) {
        handleTakeSeat(idx);
        return;
      }
    }
    setPermissionError(
      `All ${activeRoom.maxSeats} guest seats are currently occupied or locked.`
    );
  };

  const handlePreJoinDecision = async (mode: 'voice' | 'video' | 'reject') => {
    if (!joinPromptState) return;
    const { room: targetRoom, mode: promptMode } = joinPromptState;
    const me = myAccountRef.current;
    setJoinPromptState(null);
    if (mode === 'reject' || !me) {
      if (!activeRoomRef.current || activeRoomRef.current.id !== targetRoom.id) {
        void connectToLiveKitRoom(targetRoom, false);
      }
      return;
    }

    setPermissionError(null);
    try {
      // Private Multi-Guest: close modal immediately and submit request in background
      if (promptMode === 'private_request' || targetRoom.accessMode === 'private') {
        if (seatRequests.some((r) => r.uid === me.uid)) {
          setPermissionError('Your guest seat request is already pending Host approval.');
          return;
        }
        if (!activeRoomRef.current || activeRoomRef.current.id !== targetRoom.id) {
          void connectToLiveKitRoom(targetRoom, false);
        }
        const occupied =
          activeRoomRef.current?.id === targetRoom.id
            ? new Set(seats.map((s) => s.seatIndex))
            : await fetchLiveRoomOccupiedSeats(targetRoom.id);
        const lockedSet = new Set(targetRoom.lockedSeats ?? []);
        let openIdx = -1;
        for (let i = 0; i < targetRoom.maxSeats; i += 1) {
          if (!occupied.has(i) && !lockedSet.has(i)) {
            openIdx = i;
            break;
          }
        }
        if (openIdx < 0) {
          setPermissionError('All guest seats are currently full or locked.');
          return;
        }
        await requestLiveSeat(targetRoom.id, me, openIdx, mode);
        setPermissionError(
          `Requested a ${mode === 'video' ? 'Video' : 'Voice'} seat — waiting for Host approval.`
        );
        return;
      }

      if (upgradingPublishForRoomRef.current === targetRoom.id) return;

      // Public Multi-Guest: close prompt immediately, claim seat & fetch LiveKit token in parallel
      const wantCam = mode === 'video' && isCameraCapableRoom(targetRoom.roomType);
      upgradingPublishForRoomRef.current = targetRoom.id;
      const prefetchedTokenPromise = requestLiveKitToken(targetRoom.id, true);
      void prefetchedTokenPromise.catch(() => {});
      const claimResult = await claimFirstAvailableSeat(
        targetRoom.id,
        me,
        wantCam ? 'video' : 'voice'
      );
      lastSeatSyncedKeyRef.current = `${targetRoom.id}:${claimResult.seatIndex}`;
      if (me.uid !== targetRoom.hostUid) {
        void recordRoomHeatEvent(targetRoom.id, 'guest_seat_join');
      }

      const lkRoom = await connectToLiveKitRoom(targetRoom, true, {
        preserveSeat: activeRoomRef.current?.id === targetRoom.id,
        autoEnableMic: true,
        enableCamera: wantCam,
        preFetchedTokenPromise: prefetchedTokenPromise,
      });
      if (!lkRoom) return;
      void publishRoomPacket('join', 'joined the stage', lkRoom);
    } catch (seatErr) {
      if (!activeRoomRef.current || activeRoomRef.current.id !== targetRoom.id) {
        void connectToLiveKitRoom(targetRoom, false);
      }
      setPermissionError(
        seatErr instanceof Error
          ? `${seatErr.message} Joined as viewer.`
          : 'Seat unavailable — joined as viewer.'
      );
    } finally {
      if (upgradingPublishForRoomRef.current === targetRoom.id) {
        upgradingPublishForRoomRef.current = null;
      }
    }
  };

  const handleStepDownSeat = useCallback(async () => {
    const currentRoom = activeRoomRef.current;
    const currentSeat = mySeatRef.current;
    if (!currentRoom || !currentSeat) return;
    cleanupLocalAnalyser();
    const room = livekitRoomRef.current;
    await disableProcessedCamera(room);
    if (room && room.state === ConnectionState.Connected) {
      await room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
    }
    setIsMicEnabled(false);
    await leaveLiveRoomSeat(currentRoom.id, currentSeat.seatIndex);
  }, [cleanupLocalAnalyser, disableProcessedCamera]);

  const handleToggleMic = async () => {
    const targetRoom = activeRoomRef.current;
    const me = myAccountRef.current;
    const initialSeat = mySeatRef.current;
    if (!targetRoom) return;
    const selfIsHost = Boolean(me && targetRoom.hostUid === me.uid);
    if (!selfIsHost && !initialSeat) return;
    if (me?.isMuted && !selfIsHost && !isAdmin) {
      setPermissionError('Muted accounts cannot enable microphone.');
      return;
    }
    setPermissionError(null);
    const nextMic = !isMicEnabled;
    try {
      const room = nextMic
        ? await ensurePublishableRoom(targetRoom)
        : livekitRoomRef.current;
      if (!room || room.state !== ConnectionState.Connected) {
        setPermissionError('Live room is still connecting. Please try again.');
        return;
      }
      if (nextMic && room.localParticipant.permissions?.canPublish !== true) {
        setPermissionError(
          'Live publish permission was not granted for your session. Please rejoin the room.'
        );
        return;
      }
      await room.localParticipant.setMicrophoneEnabled(nextMic);
      setIsMicEnabled(nextMic);
      if (!nextMic) {
        cleanupLocalAnalyser();
      }
      const latestSeat = mySeatRef.current;
      if (
        activeRoomRef.current?.id === targetRoom.id &&
        latestSeat &&
        latestSeat.uid === me?.uid
      ) {
        await updateLiveRoomSeatState(
          targetRoom.id,
          latestSeat.seatIndex,
          isCameraEnabled,
          nextMic
        ).catch(() => {});
      }
    } catch (err) {
      const latestSeat = mySeatRef.current;
      if (
        nextMic &&
        activeRoomRef.current?.id === targetRoom.id &&
        latestSeat &&
        latestSeat.uid === me?.uid
      ) {
        await updateLiveRoomSeatState(
          targetRoom.id,
          latestSeat.seatIndex,
          isCameraEnabled,
          false
        ).catch(() => {});
      }
      setPermissionError(
        err instanceof Error
          ? `Microphone error: ${err.message}`
          : 'Unable to access your microphone.'
      );
    }
  };

  const handleToggleCamera = useCallback(async () => {
    const currentRoom = activeRoomRef.current;
    const me = myAccountRef.current;
    const currentSeat = mySeatRef.current;
    const selfIsHost = Boolean(currentRoom && me && currentRoom.hostUid === me.uid);
    if (!currentRoom) return;
    if (!selfIsHost && !currentSeat) return;
    if (me?.isMuted && !selfIsHost && !isAdmin) {
      setPermissionError('Muted accounts cannot enable camera.');
      return;
    }
    if (cameraToggleBusyRef.current) return;
    cameraToggleBusyRef.current = true;
    setPermissionError(null);
    const nextCam = !isCameraEnabled;
    let acquiredTrack: MediaStreamTrack | null = null;
    try {
      if (nextCam) {
        // Acquire hardware camera track immediately in parallel with room check so camera opens with zero delay
        const trackPromise = acquireCameraVideoTrack(cameraFacingMode);
        const roomPromise = ensurePublishableRoom(currentRoom);

        acquiredTrack = await trackPromise;
        // Show instant local camera preview with userProvidedTrack=true so detaching never stops the handed-off track
        if (me && activeRoomRef.current?.id === currentRoom.id) {
          const previewTrack = new LocalVideoTrack(acquiredTrack, undefined, true);
          setIsCameraEnabled(true);
          setVideoTracksByUid((prev) => ({
            ...prev,
            [me.uid]: prev[me.uid] ?? (previewTrack as VideoTrack),
          }));
        }

        const room = await roomPromise;
        if (!room || room.state !== ConnectionState.Connected) {
          acquiredTrack.stop();
          setIsCameraEnabled(false);
          if (me) {
            setVideoTracksByUid((prev) => {
              if (!prev[me.uid]) return prev;
              const next = { ...prev };
              delete next[me.uid];
              return next;
            });
          }
          setPermissionError('Live room is still connecting. Please try again.');
          return;
        }
        if (room.localParticipant.permissions?.canPublish !== true) {
          acquiredTrack.stop();
          setIsCameraEnabled(false);
          if (me) {
            setVideoTracksByUid((prev) => {
              if (!prev[me.uid]) return prev;
              const next = { ...prev };
              delete next[me.uid];
              return next;
            });
          }
          setPermissionError(
            'Live publish permission was not granted for your session. Please rejoin the room.'
          );
          return;
        }
        const trackForPublish = acquiredTrack;
        acquiredTrack = null;
        await enableProcessedCamera(room, cameraFacingMode, trackForPublish);
      } else {
        await disableProcessedCamera(livekitRoomRef.current);
      }

      const latestSeat = mySeatRef.current;
      if (
        activeRoomRef.current?.id === currentRoom.id &&
        latestSeat &&
        latestSeat.uid === me?.uid
      ) {
        void updateLiveRoomSeatState(
          currentRoom.id,
          latestSeat.seatIndex,
          nextCam,
          isMicEnabled
        ).catch(() => {});
      }
    } catch (err) {
      if (acquiredTrack) {
        acquiredTrack.stop();
      }
      if (nextCam) {
        setIsCameraEnabled(false);
        if (me) {
          setVideoTracksByUid((prev) => {
            if (!prev[me.uid]) return prev;
            const next = { ...prev };
            delete next[me.uid];
            return next;
          });
        }
      }
      const latestSeat = mySeatRef.current;
      if (
        nextCam &&
        activeRoomRef.current?.id === currentRoom.id &&
        latestSeat &&
        latestSeat.uid === me?.uid
      ) {
        void updateLiveRoomSeatState(
          currentRoom.id,
          latestSeat.seatIndex,
          false,
          isMicEnabled
        ).catch(() => {});
      }
      setPermissionError(
        err instanceof Error
          ? `Camera error: ${err.message}`
          : 'Unable to access your camera.'
      );
    } finally {
      cameraToggleBusyRef.current = false;
    }
  }, [
    isAdmin,
    isCameraEnabled,
    isMicEnabled,
    cameraFacingMode,
    ensurePublishableRoom,
    enableProcessedCamera,
    disableProcessedCamera,
  ]);

  // Front / Back Camera Flip while LIVE
  const handleFlipCamera = useCallback(async () => {
    const currentRoom = activeRoomRef.current;
    const me = myAccountRef.current;
    const currentSeat = mySeatRef.current;
    const selfIsHost = Boolean(currentRoom && me && currentRoom.hostUid === me.uid);
    if (!currentRoom) return;
    if (!selfIsHost && !currentSeat) return;
    if (flippingCamera) return;

    const nextMode: CameraFacingMode =
      cameraFacingMode === 'user' ? 'environment' : 'user';
    setFlippingCamera(true);
    setPermissionError(null);

    try {
      const room = await ensurePublishableRoom(currentRoom);
      if (!room || room.state !== ConnectionState.Connected) {
        setPermissionError('Live room is still connecting. Please try again.');
        return;
      }

      if (mediaProcessorRef.current && isCameraEnabled) {
        const flippedTrack = await mediaProcessorRef.current.flipCamera(nextMode);
        setCameraFacingMode(nextMode);
        const camPub = room.localParticipant.getTrackPublication(
          Track.Source.Camera
        );
        if (
          !usingMediaPipeline &&
          camPub?.videoTrack &&
          flippedTrack !== camPub.videoTrack.mediaStreamTrack
        ) {
          const localVideo = camPub.videoTrack as LocalVideoTrack;
          let replaced = false;
          if (typeof localVideo.replaceTrack === 'function') {
            try {
              await localVideo.replaceTrack(flippedTrack, true);
              replaced = true;
            } catch {
              replaced = false;
            }
          }
          if (!replaced) {
            await enableProcessedCamera(room, nextMode, flippedTrack);
          }
        }
      } else {
        const camPub = room.localParticipant.getTrackPublication(
          Track.Source.Camera
        );
        const localVideo = camPub?.videoTrack as LocalVideoTrack | undefined;
        if (localVideo && isCameraEnabled) {
          await localVideo.restartTrack({
            facingMode: nextMode,
            resolution: {
              width: 640,
              height: 480,
              frameRate: 30,
            },
          });
          setCameraFacingMode(nextMode);
          if (me) {
            setVideoTracksByUid((prev) => ({
              ...prev,
              [me.uid]: localVideo as VideoTrack,
            }));
          }
        } else {
          setCameraFacingMode(nextMode);
          if (isCameraEnabled) {
            await enableProcessedCamera(room, nextMode);
          }
        }
      }
    } catch (err) {
      setPermissionError(
        err instanceof Error
          ? `Camera flip failed (${nextMode}): ${err.message}`
          : 'Only one camera sensor is available on this device.'
      );
    } finally {
      setFlippingCamera(false);
    }
  }, [
    flippingCamera,
    cameraFacingMode,
    isCameraEnabled,
    usingMediaPipeline,
    ensurePublishableRoom,
    enableProcessedCamera,
  ]);

  // Screen Share Toggle for Game LIVE
  const handleToggleScreenShare = async () => {
    const room = livekitRoomRef.current;
    if (!room || !activeRoom || !isHost) return;
    setPermissionError(null);
    const nextShare = !isScreenSharing;
    try {
      if (
        nextShare &&
        (!navigator.mediaDevices || !('getDisplayMedia' in navigator.mediaDevices))
      ) {
        setPermissionError(
          'Screen capture is not supported in this mobile browser. Switch to Standard/Multi-guest camera or voice commentary!'
        );
        return;
      }
      const pub = await room.localParticipant.setScreenShareEnabled(nextShare);
      setIsScreenSharing(nextShare);
      const me = myAccountRef.current;
      if (me) {
        if (!nextShare) {
          setScreenTracksByUid((prev) => {
            if (!prev[me.uid]) return prev;
            const next = { ...prev };
            delete next[me.uid];
            return next;
          });
        } else if (pub?.videoTrack) {
          setScreenTracksByUid((prev) => ({
            ...prev,
            [me.uid]: pub.videoTrack as VideoTrack,
          }));
        }
      }
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to toggle screen share.'
      );
    }
  };

  const handleLeaveRoom = () => {
    if (goLiveCountdownRef.current !== null) {
      cancelGoLiveCountdown(true);
      return;
    }
    const currentRoomId = activeRoomRef.current?.id;
    const existingSeat = activeSeatRef.current;
    activeSeatRef.current = null;
    autoJoinTargetRef.current = null;
    upgradingPublishForRoomRef.current = null;

    void exitFullscreenSafe();
    setIsFullscreen(false);
    clearJoinPromptTimer();
    cleanupLocalAnalyser();
    stopMediaProcessor();
    stopLiveAmbientMusic();
    stopPhoneMusic(false);
    setActiveMusicId(null);
    setRemoteLiveMusic(null);
    setLeaveConfirmOpen(false);
    setEndLiveConfirmOpen(false);
    setThreeLineMenuOpen(false);
    setActiveSheet(null);
    setJoinPromptState(null);
    setActiveRoom(null);
    setLeavingRoom(false);
    onActiveRoomChange?.(false);

    void Promise.allSettled([
      currentRoomId ? flushPendingHearts(currentRoomId) : Promise.resolve(),
      existingSeat
        ? leaveLiveRoomSeat(existingSeat.roomId, existingSeat.seatIndex)
        : Promise.resolve(),
      disconnectLiveKit({ preserveSeat: true }),
    ]);
  };

  const handleConfirmLeaveRoom = () => {
    handleLeaveRoom();
    if (onNavigateHome) {
      onNavigateHome();
    } else {
      onBackFromLiveSetup?.();
    }
  };

  const handleConfirmEndLive = () => {
    if (goLiveCountdownRef.current !== null) {
      cancelGoLiveCountdown(true);
      return;
    }
    const targetRoom = activeRoomRef.current;
    if (!targetRoom || targetRoom.hostUid !== myAccountRef.current?.uid) return;
    const summarySnapshot = buildSummarySnapshot(targetRoom);
    const room = livekitRoomRef.current;

    activeSeatRef.current = null;
    autoJoinTargetRef.current = null;
    upgradingPublishForRoomRef.current = null;

    void exitFullscreenSafe();
    setIsFullscreen(false);
    clearJoinPromptTimer();
    cleanupLocalAnalyser();
    stopMediaProcessor();
    stopLiveAmbientMusic();
    stopPhoneMusic(false);
    setActiveMusicId(null);
    setRemoteLiveMusic(null);
    setEndLiveConfirmOpen(false);
    setLeaveConfirmOpen(false);
    setThreeLineMenuOpen(false);
    setActiveSheet(null);
    setJoinPromptState(null);
    setActiveRoom(null);
    setPostLiveSummary(summarySnapshot);
    setEndingRoom(false);
    onActiveRoomChange?.(false);

    void (async () => {
      await Promise.allSettled([
        flushPendingHearts(targetRoom.id),
        room
          ? publishRoomPacket('room_ended', 'Live room ended by host.', room)
          : Promise.resolve(),
        endLiveRoom(targetRoom.id),
      ]);
      await disconnectLiveKit().catch(() => {});
    })();
  };

  const handleEndRoomForAll = async () => {
    if (!activeRoom || !isHost) return;
    await handleConfirmEndLive();
  };

  const handleSendHeartTap = useCallback(() => {
    const currentRoom = activeRoomRef.current;
    const me = myAccountRef.current;
    if (currentRoom && me && currentRoom.hostUid === me.uid) {
      return;
    }
    liveRoomVolatileStore.incrementHeartTap(1);
    pendingHeartBatchRef.current += 1;

    const currentRoomId = activeRoomRef.current?.id;
    if (currentRoomId) {
      if (pendingHeartBatchRef.current >= 20) {
        void flushPendingHearts(currentRoomId);
      } else {
        if (heartFlushTimerRef.current) {
          window.clearTimeout(heartFlushTimerRef.current);
        }
        heartFlushTimerRef.current = window.setTimeout(() => {
          void flushPendingHearts(currentRoomId);
        }, 1200);
      }
    }

    void publishRoomPacket('reaction', '💜');
  }, [flushPendingHearts, publishRoomPacket]);

  const handleToggleFollowHost = useCallback(async () => {
    const currentRoom = activeRoomRef.current;
    const me = myAccountRef.current;
    if (!currentRoom || !me || currentRoom.hostUid === me.uid || followingBusy) {
      return;
    }
    const isCurrentlyFollowing = follows.some(
      (f) => f.followerUid === me.uid && f.targetUid === currentRoom.hostUid
    );
    setFollowingBusy(true);
    try {
      await toggleFollowUser(me, currentRoom.hostUid, isCurrentlyFollowing);
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to update follow status.'
      );
    } finally {
      setFollowingBusy(false);
    }
  }, [follows, followingBusy]);

  const handleToggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = (stageRootRef.current ?? document.documentElement) as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        setIsFullscreen(false);
      } else if (root.requestFullscreen) {
        await root.requestFullscreen();
        setIsFullscreen(true);
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      // Gracefully ignore fullscreen denial on restricted WebViews
    }
  }, []);

  const showSwipeHint = useCallback((text: string) => {
    setSwipeSwitchHint(text);
    if (swipeHintTimerRef.current) {
      window.clearTimeout(swipeHintTimerRef.current);
    }
    swipeHintTimerRef.current = window.setTimeout(() => {
      setSwipeSwitchHint(null);
      swipeHintTimerRef.current = null;
    }, 1800);
  }, []);

  const adjacentSwipeRooms = useMemo(() => {
    if (!activeRoom || !myAccount) {
      return { prev: null as LiveRoom | null, next: null as LiveRoom | null, count: 0 };
    }
    if (activeRoom.hostUid === myAccount.uid || mySeat) {
      return { prev: null as LiveRoom | null, next: null as LiveRoom | null, count: 0 };
    }
    const candidates = rooms.filter((r) => r.isActive);
    if (candidates.length <= 1) {
      return { prev: null as LiveRoom | null, next: null as LiveRoom | null, count: candidates.length };
    }
    const currentIdx = candidates.findIndex((r) => r.id === activeRoom.id);
    if (currentIdx === -1) {
      return {
        prev: candidates[candidates.length - 1] ?? null,
        next: candidates[0] ?? null,
        count: candidates.length,
      };
    }
    return {
      prev: candidates[(currentIdx - 1 + candidates.length) % candidates.length] ?? null,
      next: candidates[(currentIdx + 1) % candidates.length] ?? null,
      count: candidates.length,
    };
  }, [activeRoom, myAccount, mySeat, rooms]);

  const stageHeightVarStyle = useMemo(
    () =>
      ({
        '--hiraya-stage-h': `${baseStageHeightPx}px`,
      }) as Record<string, string>,
    [baseStageHeightPx]
  );

  const clearDragTimers = useCallback(() => {
    if (stageDragRafRef.current !== null) {
      window.cancelAnimationFrame(stageDragRafRef.current);
      stageDragRafRef.current = null;
    }
    if (stageSnapTimerRef.current !== null) {
      window.clearTimeout(stageSnapTimerRef.current);
      stageSnapTimerRef.current = null;
    }
    if (wheelIdleTimerRef.current !== null) {
      window.clearTimeout(wheelIdleTimerRef.current);
      wheelIdleTimerRef.current = null;
    }
  }, []);

  const resetDragTrackVisuals = useCallback(() => {
    const track = stageDragTrackRef.current;
    if (track) {
      track.style.transition = '';
      track.style.transform = '';
      track.style.willChange = 'auto';
    }
    if (prevPreviewRef.current) prevPreviewRef.current.style.display = 'none';
    if (nextPreviewRef.current) nextPreviewRef.current.style.display = 'none';
  }, []);

  useLayoutEffect(() => {
    clearDragTimers();
    resetDragTrackVisuals();
    stageSwipeRef.current = null;
    wheelDragRef.current = null;
    return () => {
      clearDragTimers();
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
    };
  }, [activeRoom?.id, clearDragTimers, resetDragTrackVisuals]);

  const applyDragVisual = useCallback(
    (rawDy: number, candidateCount: number) => {
      const track = stageDragTrackRef.current;
      if (!track) return;
      const stageH =
        stageShellRef.current?.clientHeight ||
        baseStageHeightRef.current ||
        (typeof window !== 'undefined' ? window.innerHeight : 760);

      const appliedY =
        candidateCount <= 1
          ? Math.max(-72, Math.min(72, rawDy * 0.24))
          : Math.max(-stageH, Math.min(stageH, rawDy));

      if (prevPreviewRef.current) {
        prevPreviewRef.current.style.display =
          candidateCount > 1 && appliedY > 0 ? 'flex' : 'none';
      }
      if (nextPreviewRef.current) {
        nextPreviewRef.current.style.display =
          candidateCount > 1 && appliedY < 0 ? 'flex' : 'none';
      }

      track.style.transition = 'none';
      track.style.transform = `translate3d(0, ${appliedY.toFixed(1)}px, 0)`;
    },
    []
  );

  const handleSwitchLiveRoomBySwipe = useCallback(
    (direction: 1 | -1) => {
      const currentRoom = activeRoomRef.current;
      const me = myAccountRef.current;
      if (!currentRoom || !me) return;
      if (currentRoom.hostUid === me.uid || mySeatRef.current) return;
      if (isSwipeBlockedRef.current) return;

      const candidates = roomsRef.current.filter((r) => r.isActive);
      if (candidates.length <= 1) {
        showSwipeHint('No other live streams active right now');
        return;
      }

      const currentIdx = candidates.findIndex((r) => r.id === currentRoom.id);
      const nextIdx =
        currentIdx === -1
          ? 0
          : (currentIdx + direction + candidates.length) % candidates.length;
      const nextRoom = candidates[nextIdx];
      if (!nextRoom || nextRoom.id === currentRoom.id) return;

      void flushPendingHearts(currentRoom.id);
      enterLiveRoom(nextRoom);
      showSwipeHint(`Switched to ${nextRoom.hostName}`);
    },
    [enterLiveRoom, flushPendingHearts, showSwipeHint]
  );

  const finishStageDrag = useCallback(
    (rawDy: number, dt: number, candidateCount: number) => {
      clearDragTimers();
      const track = stageDragTrackRef.current;
      const stageH =
        stageShellRef.current?.clientHeight ||
        baseStageHeightRef.current ||
        (typeof window !== 'undefined' ? window.innerHeight : 760);

      const vy = rawDy / Math.max(16, dt);
      const canSwitch =
        candidateCount > 1 &&
        (Math.abs(rawDy) >= Math.min(110, stageH * 0.18) ||
          (Math.abs(rawDy) >= 36 && Math.abs(vy) >= 0.35));

      if (!track) {
        if (canSwitch) {
          handleSwitchLiveRoomBySwipe(rawDy < 0 ? 1 : -1);
        }
        return;
      }

      if (canSwitch) {
        const direction: 1 | -1 = rawDy < 0 ? 1 : -1;
        const targetY = direction === 1 ? -stageH : stageH;
        track.style.willChange = 'transform';
        track.style.transition =
          'transform 210ms cubic-bezier(0.22, 1, 0.36, 1)';
        track.style.transform = `translate3d(0, ${targetY}px, 0)`;

        stageSnapTimerRef.current = window.setTimeout(() => {
          stageSnapTimerRef.current = null;
          handleSwitchLiveRoomBySwipe(direction);
          stageSnapTimerRef.current = window.setTimeout(() => {
            stageSnapTimerRef.current = null;
            resetDragTrackVisuals();
          }, 80);
        }, 205);
      } else {
        if (candidateCount <= 1 && Math.abs(rawDy) > 54) {
          showSwipeHint('No other live streams active right now');
        }
        track.style.willChange = 'transform';
        track.style.transition =
          'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';
        track.style.transform = 'translate3d(0, 0, 0)';

        stageSnapTimerRef.current = window.setTimeout(() => {
          stageSnapTimerRef.current = null;
          resetDragTrackVisuals();
        }, 205);
      }
    },
    [clearDragTimers, handleSwitchLiveRoomBySwipe, resetDragTrackVisuals, showSwipeHint]
  );

  const canStartStageDragFromTarget = useCallback(
    (target: HTMLElement | null) => {
      const currentRoom = activeRoomRef.current;
      const me = myAccountRef.current;
      if (!currentRoom || !me) return false;
      if (currentRoom.hostUid === me.uid || mySeatRef.current) return false;
      if (isSwipeBlockedRef.current || viewportStabilizer.getSnapshot().isKeyboardOpen) {
        return false;
      }
      if (target?.closest('input, textarea, select, option, [role="slider"]')) {
        return false;
      }
      return true;
    },
    []
  );

  const shouldDeferToInnerScroll = useCallback(
    (el: HTMLElement | null, startScrollTop: number, dy: number): boolean => {
      if (!el) return false;
      const isScrollable = el.scrollHeight > el.clientHeight + 4;
      if (!isScrollable) return false;
      if (Math.abs(el.scrollTop - startScrollTop) >= 4) return true;
      if (dy < 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 4) {
        return true;
      }
      if (dy > 0 && el.scrollTop > 4) {
        return true;
      }
      return false;
    },
    []
  );

  const handleStageTouchStart = useCallback(
    (e: ReactTouchEvent<HTMLElement>) => {
      if (e.touches.length !== 1) {
        stageSwipeRef.current = null;
        return;
      }
      const target = e.target as HTMLElement | null;
      if (!canStartStageDragFromTarget(target)) {
        stageSwipeRef.current = null;
        return;
      }

      const scrollEl = (target?.closest(
        '[data-live-chat-scroll="true"], [data-voice-seat-scroll="true"]'
      ) ?? null) as HTMLElement | null;
      const t = e.touches[0];
      const candidateCount = roomsRef.current.filter((r) => r.isActive).length;

      stageSwipeRef.current = {
        mode: 'touch',
        startX: t.clientX,
        startY: t.clientY,
        lastY: t.clientY,
        startTime: Date.now(),
        phase: 'pending',
        scrollEl,
        startScrollTop: scrollEl ? scrollEl.scrollTop : 0,
        candidateCount,
      };
    },
    [canStartStageDragFromTarget]
  );

  const isSeatedGuest = Boolean(mySeat);

  useEffect(() => {
    const root = stageRootRef.current;
    if (!root || !activeRoom || !isVisible || isMinimized || isHost || isSeatedGuest) {
      return;
    }

    const handleNativeTouchMove = (e: TouchEvent) => {
      const swipe = stageSwipeRef.current;
      if (!swipe || swipe.mode !== 'touch' || swipe.phase === 'cancelled') return;
      if (
        e.touches.length !== 1 ||
        isSwipeBlockedRef.current ||
        viewportStabilizer.getSnapshot().isKeyboardOpen
      ) {
        if (swipe.phase === 'dragging') {
          resetDragTrackVisuals();
        }
        swipe.phase = 'cancelled';
        return;
      }

      const t = e.touches[0];
      const dx = t.clientX - swipe.startX;
      const dy = t.clientY - swipe.startY;

      if (swipe.phase === 'pending') {
        if (Math.hypot(dx, dy) < 9) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.1) {
          swipe.phase = 'cancelled';
          return;
        }
        if (shouldDeferToInnerScroll(swipe.scrollEl, swipe.startScrollTop, dy)) {
          swipe.phase = 'cancelled';
          return;
        }
        clearDragTimers();
        wheelDragRef.current = null;
        swipe.phase = 'dragging';
        suppressNextStageClickRef.current = true;
        if (stageDragTrackRef.current) {
          stageDragTrackRef.current.style.willChange = 'transform';
        }
      }

      if (swipe.phase === 'dragging') {
        if (e.cancelable) e.preventDefault();
        swipe.lastY = t.clientY;
        const count = swipe.candidateCount;
        if (stageDragRafRef.current !== null) {
          window.cancelAnimationFrame(stageDragRafRef.current);
        }
        stageDragRafRef.current = window.requestAnimationFrame(() => {
          stageDragRafRef.current = null;
          applyDragVisual(dy, count);
        });
      }
    };

    root.addEventListener('touchmove', handleNativeTouchMove, { passive: false });
    return () => {
      root.removeEventListener('touchmove', handleNativeTouchMove);
    };
  }, [
    activeRoom,
    isVisible,
    isMinimized,
    isHost,
    isSeatedGuest,
    applyDragVisual,
    clearDragTimers,
    resetDragTrackVisuals,
    shouldDeferToInnerScroll,
  ]);

  const handleStageTouchEnd = useCallback(
    (e: ReactTouchEvent<HTMLElement>) => {
      const swipe = stageSwipeRef.current;
      if (!swipe || swipe.mode !== 'touch') return;
      stageSwipeRef.current = null;

      if (swipe.phase === 'dragging') {
        if (suppressClickTimerRef.current !== null) {
          window.clearTimeout(suppressClickTimerRef.current);
        }
        suppressClickTimerRef.current = window.setTimeout(() => {
          suppressNextStageClickRef.current = false;
          suppressClickTimerRef.current = null;
        }, 90);

        const endY =
          e.changedTouches.length > 0 ? e.changedTouches[0].clientY : swipe.lastY;
        const dy = endY - swipe.startY;
        const dt = Date.now() - swipe.startTime;
        finishStageDrag(dy, dt, swipe.candidateCount);
      } else {
        suppressNextStageClickRef.current = false;
      }
    },
    [finishStageDrag]
  );

  const handleStageTouchCancel = useCallback(() => {
    const swipe = stageSwipeRef.current;
    stageSwipeRef.current = null;
    if (swipe?.phase === 'dragging') {
      finishStageDrag(0, 100, swipe.candidateCount);
    }
    suppressNextStageClickRef.current = false;
  }, [finishStageDrag]);

  const handleStageMouseDown = useCallback(
    (e: ReactMouseEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (!canStartStageDragFromTarget(target)) return;

      const scrollEl = (target?.closest(
        '[data-live-chat-scroll="true"], [data-voice-seat-scroll="true"]'
      ) ?? null) as HTMLElement | null;
      const candidateCount = roomsRef.current.filter((r) => r.isActive).length;
      stageSwipeRef.current = {
        mode: 'mouse',
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        startTime: Date.now(),
        phase: 'pending',
        scrollEl,
        startScrollTop: scrollEl ? scrollEl.scrollTop : 0,
        candidateCount,
      };

      const onMouseMove = (ev: MouseEvent) => {
        const cur = stageSwipeRef.current;
        if (!cur || cur.mode !== 'mouse' || cur.phase === 'cancelled') return;
        const dx = ev.clientX - cur.startX;
        const dy = ev.clientY - cur.startY;
        if (cur.phase === 'pending') {
          if (Math.hypot(dx, dy) < 9) return;
          if (Math.abs(dx) > Math.abs(dy) * 1.1) {
            cur.phase = 'cancelled';
            return;
          }
          if (shouldDeferToInnerScroll(cur.scrollEl, cur.startScrollTop, dy)) {
            cur.phase = 'cancelled';
            return;
          }
          clearDragTimers();
          wheelDragRef.current = null;
          cur.phase = 'dragging';
          suppressNextStageClickRef.current = true;
          if (stageDragTrackRef.current) {
            stageDragTrackRef.current.style.willChange = 'transform';
          }
        }
        if (cur.phase === 'dragging') {
          cur.lastY = ev.clientY;
          const count = cur.candidateCount;
          if (stageDragRafRef.current !== null) {
            window.cancelAnimationFrame(stageDragRafRef.current);
          }
          stageDragRafRef.current = window.requestAnimationFrame(() => {
            stageDragRafRef.current = null;
            applyDragVisual(dy, count);
          });
        }
      };

      const onMouseUp = (ev: MouseEvent) => {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        const cur = stageSwipeRef.current;
        if (!cur || cur.mode !== 'mouse') return;
        stageSwipeRef.current = null;

        if (cur.phase === 'dragging') {
          if (suppressClickTimerRef.current !== null) {
            window.clearTimeout(suppressClickTimerRef.current);
          }
          suppressClickTimerRef.current = window.setTimeout(() => {
            suppressNextStageClickRef.current = false;
            suppressClickTimerRef.current = null;
          }, 90);
          finishStageDrag(ev.clientY - cur.startY, Date.now() - cur.startTime, cur.candidateCount);
        } else {
          suppressNextStageClickRef.current = false;
        }
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    },
    [
      applyDragVisual,
      canStartStageDragFromTarget,
      clearDragTimers,
      finishStageDrag,
      shouldDeferToInnerScroll,
    ]
  );

  const handleStageWheel = useCallback(
    (e: ReactWheelEvent<HTMLElement>) => {
      if (Math.abs(e.deltaY) < 2 || Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15) {
        return;
      }
      if (stageSwipeRef.current?.phase === 'dragging') return;
      const target = e.target as HTMLElement | null;
      if (!canStartStageDragFromTarget(target)) return;

      const scrollEl = (target?.closest(
        '[data-live-chat-scroll="true"], [data-voice-seat-scroll="true"]'
      ) ?? null) as HTMLElement | null;
      if (scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 4) {
        if (e.deltaY > 0 && scrollEl.scrollTop + scrollEl.clientHeight < scrollEl.scrollHeight - 4) {
          return;
        }
        if (e.deltaY < 0 && scrollEl.scrollTop > 4) {
          return;
        }
      }

      if (stageSnapTimerRef.current !== null) {
        window.clearTimeout(stageSnapTimerRef.current);
        stageSnapTimerRef.current = null;
      }

      const stageH =
        stageShellRef.current?.clientHeight ||
        baseStageHeightRef.current ||
        (typeof window !== 'undefined' ? window.innerHeight : 760);
      const candidateCount = roomsRef.current.filter((r) => r.isActive).length;

      if (!wheelDragRef.current) {
        wheelDragRef.current = {
          dy: 0,
          startTime: Date.now(),
          candidateCount,
        };
      }

      const nextDy = Math.max(
        -stageH,
        Math.min(stageH, wheelDragRef.current.dy - e.deltaY * 0.85)
      );
      wheelDragRef.current.dy = nextDy;
      wheelDragRef.current.candidateCount = candidateCount;

      if (stageDragTrackRef.current) {
        stageDragTrackRef.current.style.willChange = 'transform';
      }
      if (stageDragRafRef.current !== null) {
        window.cancelAnimationFrame(stageDragRafRef.current);
      }
      stageDragRafRef.current = window.requestAnimationFrame(() => {
        stageDragRafRef.current = null;
        applyDragVisual(nextDy, candidateCount);
      });

      if (wheelIdleTimerRef.current !== null) {
        window.clearTimeout(wheelIdleTimerRef.current);
      }
      wheelIdleTimerRef.current = window.setTimeout(() => {
        wheelIdleTimerRef.current = null;
        const w = wheelDragRef.current;
        wheelDragRef.current = null;
        if (!w) return;
        finishStageDrag(w.dy, Date.now() - w.startTime, w.candidateCount);
      }, 155);
    },
    [applyDragVisual, canStartStageDragFromTarget, finishStageDrag]
  );

  const handleStageClickCapture = useCallback(
    (e: ReactMouseEvent<HTMLElement>) => {
      if (suppressNextStageClickRef.current) {
        e.stopPropagation();
        e.preventDefault();
        suppressNextStageClickRef.current = false;
      }
    },
    []
  );

  const handleUpdateRoomDetails = async (updates: {
    title?: string;
    category?: string;
    accessMode?: LiveAccessMode;
  }) => {
    if (!activeRoom || !isHost) return;
    await updateLiveRoomDetails(activeRoom.id, updates);
    setActiveRoom((prev) =>
      prev
        ? {
            ...prev,
            ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
            ...(updates.category !== undefined ? { category: updates.category } : {}),
            ...(updates.accessMode !== undefined
              ? { accessMode: updates.accessMode }
              : {}),
          }
        : null
    );
  };

  const handleUploadCustomBackground = async (file: File) => {
    if (!myAccount || !activeRoom) return;
    setUploadingCustomBg(true);
    setPermissionError(null);
    try {
      const url = await uploadLiveCover(myAccount.uid, file);
      if (isHost) {
        await updateLiveRoomDetails(activeRoom.id, { coverUrl: url });
        setActiveRoom((prev) => (prev ? { ...prev, coverUrl: url } : null));
      } else {
        setActiveRoom((prev) => (prev ? { ...prev, coverUrl: url } : null));
      }
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to upload background image.'
      );
    } finally {
      setUploadingCustomBg(false);
    }
  };

  const handleRemoveCustomBackground = async () => {
    if (!activeRoom) return;
    if (isHost) {
      await updateLiveRoomDetails(activeRoom.id, { coverUrl: '' });
    }
    setActiveRoom((prev) => (prev ? { ...prev, coverUrl: '' } : null));
  };

  const handleShareRoom = async () => {
    if (!activeRoom) return;
    let shareUrl = 'https://hiraya.live';
    if (typeof window !== 'undefined') {
      try {
        const u = new URL(window.location.href);
        u.searchParams.set('room', activeRoom.id);
        shareUrl = u.toString();
      } catch {
        shareUrl = window.location.href;
      }
    }
    const shareText = `Watch ${activeRoom.hostName} live in "${activeRoom.title}" on HIRAYA!`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: activeRoom.title,
          text: shareText,
          url: shareUrl,
        });
        void recordRoomHeatEvent(activeRoom.id, 'share');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        void recordRoomHeatEvent(activeRoom.id, 'share');
        setPermissionError('Live room invite copied to clipboard!');
        return;
      }
      setPermissionError(`Share link: ${shareUrl}`);
    } catch {
      // User dismissed system share sheet
    }
  };

  const handleToggleAmbientTrack = (trackId: LiveAmbientTrack['id']) => {
    if (!activeRoomRef.current || activeRoomRef.current.hostUid !== myAccountRef.current?.uid) {
      return;
    }
    if (activeMusicId === trackId) {
      stopLiveAmbientMusic();
      setActiveMusicId(null);
    } else {
      startLiveAmbientMusic(trackId, isSpeakerMuted);
      setActiveMusicId(trackId);
    }
  };

  // Subscribe to phone music metadata & only pass high-frequency seek updates when Music sheet is open
  useEffect(() => {
    return subscribePhoneMusicSnapshot((snap) => {
      const prev = phoneMusicRef.current;
      const musicSheetOpen =
        threeLineMenuOpenRef.current && threeLineMenuTabRef.current === 'music';
      const metaChanged =
        prev.activeTrackId !== snap.activeTrackId ||
        prev.activeTitle !== snap.activeTitle ||
        prev.isPlaying !== snap.isPlaying ||
        prev.durationSec !== snap.durationSec ||
        prev.tracks.length !== snap.tracks.length ||
        prev.volume !== snap.volume ||
        prev.loop !== snap.loop ||
        prev.localMonitorMuted !== snap.localMonitorMuted;
      if (musicSheetOpen || metaChanged) {
        setPhoneMusic(snap);
      } else {
        phoneMusicRef.current = snap;
      }
    });
  }, []);

  useEffect(() => {
    setPhoneMusicMuted(isSpeakerMuted);
    setLiveAmbientMusicMuted(isSpeakerMuted);
  }, [isSpeakerMuted]);

  // Publish/unpublish music stream (Phone Music or Built-in Ambient) into LiveKit room as 'hiraya-bgm'
  useEffect(() => {
    const room = livekitRoomRef.current;
    const active = Boolean(phoneMusic.activeTrackId || activeMusicId);
    const shouldBroadcast = Boolean(
      room &&
        connState === ConnectionState.Connected &&
        canPublishMedia &&
        (phoneMusic.isPlaying || Boolean(activeMusicId)) &&
        active
    );

    if (!room || connState !== ConnectionState.Connected || !active || !canPublishMedia) {
      if (musicPubRef.current && room && room.state === ConnectionState.Connected) {
        const pubToRemove = musicPubRef.current;
        musicPubRef.current = null;
        if (pubToRemove.track) {
          void room.localParticipant.unpublishTrack(pubToRemove.track).catch(() => {});
        }
      }
      if (musicLocalTrackRef.current && !active) {
        try {
          musicLocalTrackRef.current.stop();
        } catch {
          // Ignore
        }
        musicLocalTrackRef.current = null;
      }
      return;
    }

    if (musicSyncInFlightRef.current) return;

    if (shouldBroadcast) {
      const existingTrack = musicLocalTrackRef.current;
      if (
        musicPubRef.current &&
        existingTrack &&
        existingTrack.mediaStreamTrack.readyState !== 'ended'
      ) {
        if (existingTrack.isMuted) {
          void existingTrack.unmute().catch(() => {});
        }
        return;
      }

      if (musicPubRef.current && room.state === ConnectionState.Connected) {
        const stalePub = musicPubRef.current;
        musicPubRef.current = null;
        if (stalePub.track) {
          void room.localParticipant.unpublishTrack(stalePub.track).catch(() => {});
        }
      }
      musicLocalTrackRef.current = null;

      const rawTrack = getPhoneMusicBroadcastTrack();
      if (!rawTrack || rawTrack.readyState === 'ended') return;

      musicSyncInFlightRef.current = true;
      const lkTrack = new LocalAudioTrack(
        rawTrack,
        {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 2,
          sampleRate: 48000,
        },
        true
      );
      musicLocalTrackRef.current = lkTrack;
      void room.localParticipant
        .publishTrack(lkTrack, {
          name: 'hiraya-bgm',
          source: Track.Source.ScreenShareAudio,
          audioPreset: AudioPresets.musicHighQualityStereo,
          forceStereo: true,
          dtx: false,
          red: false,
        })
        .then((pub) => {
          musicPubRef.current = pub;
        })
        .catch(() => {
          try {
            lkTrack.stop();
          } catch {
            // Ignore
          }
          if (musicLocalTrackRef.current === lkTrack) {
            musicLocalTrackRef.current = null;
          }
        })
        .finally(() => {
          musicSyncInFlightRef.current = false;
        });
    } else if (musicLocalTrackRef.current && !musicLocalTrackRef.current.isMuted) {
      void musicLocalTrackRef.current.mute().catch(() => {});
    }
  }, [
    connState,
    canPublishMedia,
    phoneMusic.activeTrackId,
    phoneMusic.isPlaying,
    activeMusicId,
  ]);

  const localMusicDisplay = useMemo<LiveMusicDisplayState | null>(() => {
    if (phoneMusic.activeTrackId && (phoneMusic.isPlaying || !activeMusicId)) {
      return {
        title: phoneMusic.activeTitle || 'Phone Music',
        isPlaying: phoneMusic.isPlaying,
        currentTimeSec: phoneMusic.currentTimeSec,
        durationSec: phoneMusic.durationSec,
        source: 'phone',
      };
    }
    if (activeMusicId) {
      const tr = LIVE_AMBIENT_TRACKS.find((t) => t.id === activeMusicId);
      return {
        title: tr?.label || 'Ambient Music',
        isPlaying: true,
        currentTimeSec: 0,
        durationSec: 0,
        source: 'ambient',
      };
    }
    return null;
  }, [
    phoneMusic.activeTrackId,
    phoneMusic.activeTitle,
    phoneMusic.isPlaying,
    phoneMusic.currentTimeSec,
    phoneMusic.durationSec,
    activeMusicId,
  ]);

  const displayedLiveMusic = useMemo<LiveMusicDisplayState | null>(() => {
    if (localMusicDisplay) return localMusicDisplay;
    if (!remoteLiveMusic) return null;
    return remoteLiveMusic;
  }, [localMusicDisplay, remoteLiveMusic]);

  displayedLiveMusicRef.current = displayedLiveMusic;

  // Broadcast host music state changes & periodic sync packets so viewers see rotating disc + progress
  const lastBroadcastMusicKeyRef = useRef<string>('');
  useEffect(() => {
    if (!activeRoom || activeRoom.hostUid !== myAccount?.uid) return;
    if (connState !== ConnectionState.Connected) return;

    if (!localMusicDisplay) {
      if (lastBroadcastMusicKeyRef.current !== 'cleared') {
        lastBroadcastMusicKeyRef.current = 'cleared';
        void publishRoomPacket('music_sync', '', undefined, {
          musicAction: 'clear',
        });
      }
      return;
    }

    const syncKey = `${localMusicDisplay.title}|${localMusicDisplay.isPlaying}|${Math.floor(localMusicDisplay.durationSec)}`;
    if (lastBroadcastMusicKeyRef.current !== syncKey) {
      lastBroadcastMusicKeyRef.current = syncKey;
      const liveCurrentSec =
        localMusicDisplay.source === 'phone'
          ? getPhoneMusicSnapshot().currentTimeSec
          : localMusicDisplay.currentTimeSec;
      void publishRoomPacket('music_sync', '', undefined, {
        musicAction: 'update',
        musicTitle: localMusicDisplay.title,
        musicPlaying: localMusicDisplay.isPlaying,
        musicCurrentSec: liveCurrentSec,
        musicDurationSec: localMusicDisplay.durationSec,
        musicSource: localMusicDisplay.source ?? 'phone',
      });
    }
  }, [activeRoom, myAccount?.uid, connState, localMusicDisplay, publishRoomPacket]);

  useEffect(() => {
    if (!activeRoom || activeRoom.hostUid !== myAccount?.uid) return;
    if (connState !== ConnectionState.Connected) return;
    if (!localMusicDisplay || !localMusicDisplay.isPlaying) return;
    const id = window.setInterval(() => {
      const curr = displayedLiveMusicRef.current;
      if (!curr || !curr.isPlaying) return;
      const liveCurrentSec =
        curr.source === 'phone'
          ? getPhoneMusicSnapshot().currentTimeSec
          : curr.currentTimeSec;
      void publishRoomPacket('music_sync', '', undefined, {
        musicAction: 'update',
        musicTitle: curr.title,
        musicPlaying: true,
        musicCurrentSec: liveCurrentSec,
        musicDurationSec: curr.durationSec,
        musicSource: curr.source ?? 'phone',
      });
    }, 3000);
    return () => window.clearInterval(id);
  }, [
    activeRoom?.id,
    activeRoom?.hostUid,
    myAccount?.uid,
    connState,
    localMusicDisplay?.title,
    localMusicDisplay?.isPlaying,
    publishRoomPacket,
  ]);

  const handlePickPhoneMusicFiles = useCallback((files: FileList) => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    const added = addPhoneMusicFiles(files);
    if (added.length > 0) {
      setActiveMusicId(null);
      void playPhoneMusicTrack(added[0].id);
    }
  }, []);

  const handlePlayPhoneMusicTrack = useCallback((trackId: string) => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    setActiveMusicId(null);
    void playPhoneMusicTrack(trackId);
  }, []);

  const handleTogglePhoneMusicPlayPause = useCallback(() => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    setActiveMusicId(null);
    void togglePhoneMusicPlayPause();
  }, []);

  const handleNextPhoneMusicTrack = useCallback(() => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    setActiveMusicId(null);
    void nextPhoneMusicTrack();
  }, []);

  const handlePrevPhoneMusicTrack = useCallback(() => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    setActiveMusicId(null);
    void prevPhoneMusicTrack();
  }, []);

  const handleSeekPhoneMusic = useCallback((seconds: number) => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    seekPhoneMusicTo(seconds);
    const snap = getPhoneMusicSnapshot();
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid === myAccountRef.current?.uid &&
      snap.activeTrackId
    ) {
      void publishRoomPacket('music_sync', '', undefined, {
        musicAction: 'update',
        musicTitle: snap.activeTitle,
        musicPlaying: snap.isPlaying,
        musicCurrentSec: seconds,
        musicDurationSec: snap.durationSec,
        musicSource: 'phone',
      });
    }
  }, [publishRoomPacket]);

  const handleChangePhoneMusicVolume = useCallback((vol: number) => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    setPhoneMusicVolume(vol);
  }, []);

  const handleTogglePhoneMusicLoop = useCallback(() => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    const snap = getPhoneMusicSnapshot();
    setPhoneMusicLoop(!snap.loop);
  }, []);

  const handleRemovePhoneMusicTrack = useCallback((trackId: string) => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    removePhoneMusicTrack(trackId);
  }, []);

  const handleStopPhoneMusic = useCallback(() => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    stopPhoneMusic(false);
    const snap = getPhoneMusicSnapshot();
    if (!snap.activeTrackId) {
      if (
        activeRoomRef.current &&
        activeRoomRef.current.hostUid === myAccountRef.current?.uid
      ) {
        void publishRoomPacket('music_sync', '', undefined, {
          musicAction: 'clear',
        });
      }
    }
  }, [publishRoomPacket]);

  const handleTogglePhoneMusicMonitorMuted = useCallback(() => {
    if (
      activeRoomRef.current &&
      activeRoomRef.current.hostUid !== myAccountRef.current?.uid
    ) {
      return;
    }
    const snap = getPhoneMusicSnapshot();
    setPhoneMusicMonitorMuted(!snap.localMonitorMuted);
  }, []);

  const handleToggleRoomAdmin = async (targetUid: string) => {
    if (!activeRoom || !isHost || targetUid === activeRoom.hostUid || togglingAdminUid) {
      return;
    }
    setTogglingAdminUid(targetUid);
    const currentAdmins = activeRoom.adminIds ?? [];
    const exists = currentAdmins.includes(targetUid);
    const nextAdmins = exists
      ? currentAdmins.filter((id) => id !== targetUid)
      : [...currentAdmins, targetUid];
    try {
      await updateLiveRoomAdmins(activeRoom.id, nextAdmins);
      setActiveRoom((prev) => (prev ? { ...prev, adminIds: nextAdmins } : null));
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to update room admin role.'
      );
    } finally {
      setTogglingAdminUid(null);
    }
  };

  const handleMiniPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest('[data-mini-action="true"]')) return;
    const el = miniPlayerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    miniDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
    };
    miniLiveCoordsRef.current = { x: rect.left, y: rect.top };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Fallback safely
    }
  };

  const handleMiniPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = miniDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    const el = miniPlayerRef.current;
    const w = el?.offsetWidth ?? 290;
    const h = el?.offsetHeight ?? 64;
    const maxX = Math.max(8, window.innerWidth - w - 8);
    const maxY = Math.max(8, window.innerHeight - h - 8);
    const nextX = Math.max(8, Math.min(maxX, drag.originX + dx));
    const nextY = Math.max(8, Math.min(maxY, drag.originY + dy));
    miniLiveCoordsRef.current = { x: nextX, y: nextY };

    if (!miniRafRef.current) {
      miniRafRef.current = window.requestAnimationFrame(() => {
        miniRafRef.current = null;
        const target = miniPlayerRef.current;
        const coords = miniLiveCoordsRef.current;
        if (target && coords) {
          target.style.left = '0px';
          target.style.top = '0px';
          target.style.right = 'auto';
          target.style.bottom = 'auto';
          target.style.transform = `translate3d(${coords.x}px, ${coords.y}px, 0)`;
        }
      });
    }
  };

  const handleMiniPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = miniDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    miniDragRef.current = null;
    if (miniRafRef.current) {
      window.cancelAnimationFrame(miniRafRef.current);
      miniRafRef.current = null;
    }
    try {
      miniPlayerRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (drag.moved && miniLiveCoordsRef.current) {
      setMiniPos(miniLiveCoordsRef.current);
    } else if (!drag.moved) {
      onMaximize();
    }
  };

  const isFollowingHost = Boolean(
    activeRoom &&
      myAccount &&
      follows.some(
        (f) => f.followerUid === myAccount.uid && f.targetUid === activeRoom.hostUid
      )
  );
  const lockedSeatsSet = useMemo(
    () => new Set(activeRoom?.lockedSeats ?? []),
    [activeRoom?.lockedSeats]
  );

  const isMultiGuestStage = Boolean(
    activeRoom && isMultiGuestStageRoom(activeRoom.roomType)
  );
  const usesUnifiedLiveChrome = Boolean(activeRoom);
  const isHeaderConnecting = Boolean(
    activeRoom &&
      (typeof navigator === 'undefined' || navigator.onLine !== false) &&
      (joiningRoomId === activeRoom.id ||
        connState === ConnectionState.Connecting ||
        connState === ConnectionState.Reconnecting ||
        (!hasConnectedInSession && connState === ConnectionState.Disconnected))
  );

  const multiGuestGridHeightStyle = useMemo(() => {
    if (!activeRoom) return undefined;
    const ratio = activeRoom.youtubeVideo?.videoId
      ? 0.56
      : activeRoom.maxSeats <= 3
        ? 0.46
        : 0.48;
    const minPx = activeRoom.youtubeVideo?.videoId ? 310 : 210;
    const cappedPx = Math.max(
      minPx,
      Math.round(baseStageHeightPx * ratio)
    );
    return {
      '--hiraya-grid-h': `${cappedPx}px`,
    } as Record<string, string>;
  }, [activeRoom, baseStageHeightPx]);

  const voiceStageHeightStyle = useMemo(() => {
    if (!activeRoom) return undefined;
    const baseVoiceCap = Math.max(210, Math.round(baseStageHeightPx * 0.54));
    return {
      '--hiraya-voice-h': `${baseVoiceCap}px`,
    } as Record<string, string>;
  }, [activeRoom, baseStageHeightPx]);

  const openGuestSlotCount = useMemo(() => {
    if (!activeRoom) return 0;
    let open = 0;
    for (let i = 0; i < activeRoom.maxSeats; i += 1) {
      if (!seatByIndex.has(i) && !lockedSeatsSet.has(i)) {
        open += 1;
      }
    }
    return open;
  }, [activeRoom, seatByIndex, lockedSeatsSet]);

  const isHostVerified = Boolean(
    activeRoom &&
      (memberByUid.get(activeRoom.hostUid)?.isVerifiedBadge ||
        (isHost && myAccount?.isVerifiedBadge))
  );

  isSwipeBlockedRef.current = Boolean(
    threeLineMenuOpen ||
      viewerModalOpen ||
      giftDrawerOpen ||
      activeSheet ||
      rankingSheetOpen ||
      tasksSheetOpen ||
      guestActionTargetUid ||
      selfControlOpen ||
      stickersSheetOpen ||
      Boolean(activeEventInfo) ||
      pkModalOpen ||
      inviteModalOpen ||
      joinPromptState ||
      endLiveConfirmOpen ||
      leaveConfirmOpen
  );

  const handleChatInputFocus = useCallback(() => {
    isChatFocusedRef.current = true;
    window.requestAnimationFrame(() => {
      resetStageScroll();
      viewportStabilizer.forceRefresh();
    });
    window.setTimeout(() => {
      if (!isChatFocusedRef.current) return;
      resetStageScroll();
      viewportStabilizer.forceRefresh();
    }, 160);
  }, [resetStageScroll]);
  const handleChatInputBlur = useCallback(() => {
    isChatFocusedRef.current = false;
    window.requestAnimationFrame(() => {
      resetStageScroll();
      viewportStabilizer.forceRefresh();
    });
    window.setTimeout(() => {
      resetStageScroll();
      viewportStabilizer.forceRefresh();
    }, 180);
  }, [resetStageScroll]);
  const closeLiveOverlays = useCallback(
    (
      except?:
        | 'threeLine'
        | 'viewer'
        | 'gift'
        | 'pk'
        | 'invite'
        | 'sheet'
        | 'emoji'
        | 'ranking'
        | 'tasks'
        | 'guestAction'
        | 'selfControl'
        | 'stickers'
        | 'eventInfo'
    ) => {
      if (except !== 'threeLine') setThreeLineMenuOpen(false);
      if (except !== 'viewer') setViewerModalOpen(false);
      if (except !== 'gift') setGiftDrawerOpen(false);
      if (except !== 'pk') setPkModalOpen(false);
      if (except !== 'invite') setInviteModalOpen(false);
      if (except !== 'sheet') setActiveSheet(null);
      if (except !== 'emoji') setEmojiPickerOpen(false);
      if (except !== 'ranking') setRankingSheetOpen(false);
      if (except !== 'tasks') setTasksSheetOpen(false);
      if (except !== 'guestAction') setGuestActionTargetUid(null);
      if (except !== 'selfControl') setSelfControlOpen(false);
      if (except !== 'stickers') setStickersSheetOpen(false);
      if (except !== 'eventInfo') setActiveEventInfo(null);
    },
    []
  );

  const handleToggleEmojiPicker = useCallback(() => {
    closeLiveOverlays('stickers');
    setStickersSheetOpen((prev) => !prev);
  }, [closeLiveOverlays]);
  const handleTapEventBanner = useCallback(
    (event: HirayaEvent, slideIdx: number) => {
      closeLiveOverlays('eventInfo');
      setActiveEventInfo({ event, slideIdx });
    },
    [closeLiveOverlays]
  );
  const handleOpenThreeLineMenu = useCallback(() => {
    closeLiveOverlays('threeLine');
    setThreeLineMenuTab('hub');
    setThreeLineMenuOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenRoomSettingsSheet = useCallback(() => {
    closeLiveOverlays('threeLine');
    setThreeLineMenuTab('settings');
    setThreeLineMenuOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenSeatAdjustSheet = useCallback(() => {
    const room = activeRoomRef.current;
    const hostUid = room?.hostUid;
    const uid = myAccountRef.current?.uid;
    closeLiveOverlays('threeLine');
    setThreeLineMenuTab(hostUid && uid && hostUid === uid ? 'seats' : 'multi_guest');
    setThreeLineMenuOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenGuestsSheet = useCallback(() => {
    closeLiveOverlays('threeLine');
    setThreeLineMenuTab('guests');
    setThreeLineMenuOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenRankingSheet = useCallback(() => {
    closeLiveOverlays('ranking');
    setRankingSheetOpen(true);
  }, [closeLiveOverlays]);

  const refreshRoomRankingBadges = useCallback(async () => {
    const room = activeRoomRef.current;
    const me = myAccountRef.current;
    if (!room || !me) return;
    const candidateUids = Array.from(
      new Set(
        [
          room.hostUid,
          me.uid,
          ...seats.map((s) => s.uid),
          ...roomViewers.slice(0, 20).map((v) => v.uid),
        ].filter(Boolean)
      )
    );
    if (candidateUids.length === 0) return;
    const badges = await fetchUserRankingBadges(candidateUids);
    setRankingBadgesByUid(badges);
  }, [seats, roomViewers]);

  useEffect(() => {
    if (!activeRoom?.id || !myAccount?.uid) {
      setRankingBadgesByUid({});
      return;
    }
    const timer = window.setTimeout(() => {
      void refreshRoomRankingBadges();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [activeRoom?.id, myAccount?.uid, giftTransactions.length, refreshRoomRankingBadges]);

  const refreshServerRoomSignals = useCallback(async (roomId: string) => {
    const [battles, supporters] = await Promise.all([
      fetchActivePkBattlesFromServer(roomId),
      fetchRoomTopSupporters(roomId),
    ]);
    setServerPkBattles(battles);
    setRoomTopSupporters(supporters);
  }, []);

  useEffect(() => {
    if (!activeRoom?.id || !myAccount?.uid) {
      setServerPkBattles([]);
      setRoomTopSupporters([]);
      return;
    }
    const roomId = activeRoom.id;
    void refreshServerRoomSignals(roomId);
    const pkTimer = window.setInterval(() => {
      void fetchActivePkBattlesFromServer(roomId).then(setServerPkBattles);
    }, 5000);
    const supporterTimer = window.setInterval(() => {
      void fetchRoomTopSupporters(roomId).then(setRoomTopSupporters);
    }, 10000);
    return () => {
      window.clearInterval(pkTimer);
      window.clearInterval(supporterTimer);
    };
  }, [activeRoom?.id, myAccount?.uid, refreshServerRoomSignals]);
  const handleOpenTasksSheet = useCallback(() => {
    closeLiveOverlays('tasks');
    setTasksSheetOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenSelfControlSheet = useCallback(() => {
    closeLiveOverlays('selfControl');
    setSelfControlOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenUserActionSheet = useCallback(
    (uid: string) => {
      if (!uid) return;
      closeLiveOverlays('guestAction');
      setGuestActionTargetUid(uid);
    },
    [closeLiveOverlays]
  );
  const handleMentionInChat = useCallback(
    (displayName: string) => {
      closeLiveOverlays();
      setComposerCommand({
        nonce: Date.now(),
        mode: 'replace',
        text: `@${displayName} `,
        focus: true,
      });
    },
    [closeLiveOverlays]
  );
  const handleSelectMicFrame = useCallback(
    (frameId: MicFramePresetId) => {
      const uid = myAccountRef.current?.uid;
      if (!uid) return;
      myMicFrameRef.current = frameId;
      try {
        window.localStorage.setItem('hiraya_my_mic_frame', frameId);
      } catch {
        // Ignore
      }
      setMicFrameByUid((prev) => ({ ...prev, [uid]: frameId }));
      void publishRoomPacket('mic_frame', '', undefined, { micFrameId: frameId });
    },
    [publishRoomPacket]
  );
  const handleSendSeatSticker = useCallback(
    (targetUid: string, targetName: string, sticker: LiveStickerItem) => {
      const me = myAccountRef.current;
      triggerSeatStickerOverlay(
        targetUid,
        sticker.emoji,
        sticker.label,
        me?.displayName || 'Guest',
        me?.uid,
        targetName,
        me?.profilePicture,
        sticker.id
      );
      const chatText =
        me && targetUid !== me.uid
          ? `sent ${sticker.emoji} (${sticker.label}) to ${targetName}`
          : `${sticker.emoji} ${sticker.label}`;
      void publishRoomPacket('seat_sticker', chatText, undefined, {
        targetUid,
        targetName,
        stickerId: sticker.id,
        stickerEmoji: sticker.emoji,
        stickerLabel: sticker.label,
      });
    },
    [publishRoomPacket, triggerSeatStickerOverlay]
  );
  const handleOpenPkModalSheet = useCallback(() => {
    closeLiveOverlays('pk');
    setPkModalOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenMusicMenu = useCallback(() => {
    if (!activeRoomRef.current || activeRoomRef.current.hostUid !== myAccountRef.current?.uid) {
      return;
    }
    closeLiveOverlays('threeLine');
    setThreeLineMenuTab('music');
    setThreeLineMenuOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenTimerMenu = useCallback(() => {
    if (!activeRoomRef.current || activeRoomRef.current.hostUid !== myAccountRef.current?.uid) {
      return;
    }
    closeLiveOverlays('threeLine');
    setThreeLineMenuTab('timer');
    setThreeLineMenuOpen(true);
  }, [closeLiveOverlays]);

  const liveTimerDisplay = useMemo<LiveTimerDisplayState | null>(() => {
    if (!roomTimerRecord) return null;
    if (roomTimerRecord.status === 'finished') {
      return {
        id: roomTimerRecord.id,
        label: roomTimerRecord.label,
        durationSec: roomTimerRecord.durationSec,
        remainingSec: 0,
        endsAtMs: null,
        pausedRemainingSec: 0,
        status: 'finished',
      };
    }
    if (roomTimerRecord.status === 'paused') {
      return {
        id: roomTimerRecord.id,
        label: roomTimerRecord.label,
        durationSec: roomTimerRecord.durationSec,
        remainingSec: Math.max(0, roomTimerRecord.pausedRemainingSec ?? 0),
        endsAtMs: null,
        pausedRemainingSec: Math.max(0, roomTimerRecord.pausedRemainingSec ?? 0),
        status: 'paused',
      };
    }
    const rem = roomTimerRecord.endsAtMs
      ? Math.max(0, Math.ceil((roomTimerRecord.endsAtMs - Date.now()) / 1000))
      : 0;
    return {
      id: roomTimerRecord.id,
      label: roomTimerRecord.label,
      durationSec: roomTimerRecord.durationSec,
      remainingSec: rem,
      endsAtMs: roomTimerRecord.endsAtMs,
      pausedRemainingSec: null,
      status: rem <= 0 ? 'finished' : 'running',
    };
  }, [roomTimerRecord]);

  const handleAutoFinishLiveTimer = useCallback((timerId: string) => {
    setRoomTimerRecord((curr) =>
      curr && curr.id === timerId && curr.status === 'running'
        ? {
            ...curr,
            endsAtMs: null,
            pausedRemainingSec: 0,
            status: 'finished',
          }
        : curr
    );
  }, []);

  const handleStartLiveTimer = useCallback(
    (durationSec: number, label: string) => {
      if (!activeRoomRef.current || activeRoomRef.current.hostUid !== myAccountRef.current?.uid) {
        return;
      }
      const cleanSec = Math.max(1, Math.floor(durationSec));
      const cleanLabel = label.trim();
      const now = Date.now();
      const id = `tmr-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const endsAtMs = now + cleanSec * 1000;
      setRoomTimerRecord({
        id,
        label: cleanLabel,
        durationSec: cleanSec,
        endsAtMs,
        pausedRemainingSec: null,
        status: 'running',
      });
      void publishRoomPacket('timer_sync', '', undefined, {
        timerId: id,
        timerAction: 'set',
        timerDurationSec: cleanSec,
        timerEndsAtMs: endsAtMs,
        timerLabel: cleanLabel,
      });
    },
    [publishRoomPacket]
  );

  const handlePauseResumeLiveTimer = useCallback(() => {
    if (!activeRoomRef.current || activeRoomRef.current.hostUid !== myAccountRef.current?.uid) {
      return;
    }
    const curr = roomTimerRecordRef.current;
    if (!curr || curr.status === 'finished') return;
    const now = Date.now();
    if (curr.status === 'running') {
      const rem = curr.endsAtMs
        ? Math.max(0, Math.ceil((curr.endsAtMs - now) / 1000))
        : 0;
      const next: LiveTimerSyncRecord = {
        ...curr,
        endsAtMs: null,
        pausedRemainingSec: rem,
        status: rem <= 0 ? 'finished' : 'paused',
      };
      setRoomTimerRecord(next);
      void publishRoomPacket('timer_sync', '', undefined, {
        timerId: curr.id,
        timerAction: 'pause',
        timerDurationSec: curr.durationSec,
        timerPausedRemainingSec: rem,
        timerLabel: curr.label,
      });
    } else {
      const rem = Math.max(1, curr.pausedRemainingSec ?? curr.durationSec);
      const endsAtMs = now + rem * 1000;
      setRoomTimerRecord({
        ...curr,
        endsAtMs,
        pausedRemainingSec: null,
        status: 'running',
      });
      void publishRoomPacket('timer_sync', '', undefined, {
        timerId: curr.id,
        timerAction: 'resume',
        timerDurationSec: curr.durationSec,
        timerEndsAtMs: endsAtMs,
        timerLabel: curr.label,
      });
    }
  }, [publishRoomPacket]);

  const handleClearLiveTimer = useCallback(() => {
    if (!activeRoomRef.current || activeRoomRef.current.hostUid !== myAccountRef.current?.uid) {
      return;
    }
    setRoomTimerRecord(null);
    void publishRoomPacket('timer_sync', '', undefined, {
      timerAction: 'clear',
    });
  }, [publishRoomPacket]);

  const handleSelectYouTubeVideo = useCallback(
    async (item: YouTubeSearchVideoItem) => {
      const currRoom = activeRoomRef.current;
      const me = myAccountRef.current;
      if (!currRoom || !me) return;
      const allowed =
        currRoom.hostUid === me.uid ||
        Boolean(currRoom.adminIds?.includes(me.uid));
      if (!allowed) return;

      const now = Date.now();
      youtubePlaybackSnapshotRef.current = { isPlaying: true, positionSec: 0 };
      const nextVideo: LiveRoomYouTubeState = {
        videoId: item.videoId,
        title: item.title.trim().slice(0, 160) || 'YouTube Video',
        channelTitle: item.channelTitle.trim().slice(0, 100),
        thumbnailUrl:
          item.thumbnailUrl.startsWith('https://')
            ? item.thumbnailUrl.slice(0, 512)
            : `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
        startedByUid: me.uid,
        isPlaying: true,
        startedAtMs: now,
        positionSec: 0,
        updatedAtMs: now,
      };

      setSyncedYouTubeVideo(nextVideo);
      void publishRoomPacket('youtube_sync', '', undefined, {
        youtubeVideo: nextVideo,
      });

      const persistedOnRoom = await updateLiveRoomYouTubeVideo(currRoom.id, nextVideo);
      if (!persistedOnRoom) {
        await sendLiveRoomMessage({
          roomId: currRoom.id,
          senderUid: me.uid,
          senderName: me.displayName || me.username || 'Host',
          senderRole: me.familyRole || 'Host',
          type: 'system',
          text: encodeYouTubeSyncSystemText(nextVideo),
        }).catch(() => {});
      }
    },
    [publishRoomPacket]
  );

  const handleHostYouTubePlaybackChange = useCallback(
    async (next: { isPlaying: boolean; positionSec: number }) => {
      const currRoom = activeRoomRef.current;
      const me = myAccountRef.current;
      const currentVideo = activeYouTubeVideoRef.current;
      if (!currRoom || !me || !currentVideo || currRoom.hostUid !== me.uid) return;

      const now = Date.now();
      const safePos = Math.max(0, Math.round(next.positionSec * 10) / 10);
      youtubePlaybackSnapshotRef.current = {
        isPlaying: next.isPlaying,
        positionSec: safePos,
      };

      const updatedVideo: LiveRoomYouTubeState = {
        ...currentVideo,
        isPlaying: next.isPlaying,
        positionSec: safePos,
        updatedAtMs: now,
        startedAtMs: next.isPlaying
          ? Math.max(0, Math.round(now - safePos * 1000))
          : Math.max(0, Math.round(safePos * 1000)),
      };

      setSyncedYouTubeVideo(updatedVideo);
      void publishRoomPacket('youtube_sync', '', undefined, {
        youtubeVideo: updatedVideo,
      });

      const persistedOnRoom = await updateLiveRoomYouTubeVideo(
        currRoom.id,
        updatedVideo
      );
      if (!persistedOnRoom) {
        await sendLiveRoomMessage({
          roomId: currRoom.id,
          senderUid: me.uid,
          senderName: me.displayName || me.username || 'Host',
          senderRole: me.familyRole || 'Host',
          type: 'system',
          text: encodeYouTubeSyncSystemText(updatedVideo),
        }).catch(() => {});
      }
    },
    [publishRoomPacket]
  );

  useEffect(() => {
    if (!isHost || !activeYouTubeVideo?.videoId) return;
    const intervalId = window.setInterval(() => {
      const currVideo = activeYouTubeVideoRef.current;
      if (!currVideo || !livekitRoomRef.current) return;
      const snap = youtubePlaybackSnapshotRef.current;
      const now = Date.now();
      const safePos = Math.max(0, Math.round(snap.positionSec * 10) / 10);
      void publishRoomPacket('youtube_sync', '', undefined, {
        youtubeVideo: {
          ...currVideo,
          isPlaying: snap.isPlaying,
          positionSec: safePos,
          updatedAtMs: now,
          startedAtMs: snap.isPlaying
            ? Math.max(0, Math.round(now - safePos * 1000))
            : Math.max(0, Math.round(safePos * 1000)),
        },
      });
    }, 8000);
    return () => window.clearInterval(intervalId);
  }, [isHost, activeYouTubeVideo?.videoId, publishRoomPacket]);

  const handleStopYouTubeVideo = useCallback(async () => {
    const currRoom = activeRoomRef.current;
    const me = myAccountRef.current;
    if (!currRoom || !me) return;
    const allowed =
      currRoom.hostUid === me.uid ||
      Boolean(currRoom.adminIds?.includes(me.uid));
    if (!allowed) return;

    youtubePlaybackSnapshotRef.current = { isPlaying: false, positionSec: 0 };
    setSyncedYouTubeVideo(null);
    void publishRoomPacket('youtube_sync', '', undefined, {
      youtubeVideo: null,
    });

    const persistedOnRoom = await updateLiveRoomYouTubeVideo(currRoom.id, null);
    if (!persistedOnRoom) {
      await sendLiveRoomMessage({
        roomId: currRoom.id,
        senderUid: me.uid,
        senderName: me.displayName || me.username || 'Host',
        senderRole: me.familyRole || 'Host',
        type: 'system',
        text: encodeYouTubeSyncSystemText(null),
      }).catch(() => {});
    }
  }, [publishRoomPacket]);

  const handleHostYouTubePlaybackSync = useCallback(
    (next: { isPlaying: boolean; positionSec: number }) => {
      void handleHostYouTubePlaybackChange(next);
    },
    [handleHostYouTubePlaybackChange]
  );

  const handleCloseYouTubeSync = useCallback(() => {
    void handleStopYouTubeVideo();
  }, [handleStopYouTubeVideo]);

  const handleOpenYouTubeSearch = useCallback(() => {
    closeLiveOverlays('threeLine');
    setThreeLineMenuTab('youtube');
    setThreeLineMenuOpen(true);
  }, [closeLiveOverlays]);
  const handleToggleGiftDrawer = useCallback(() => {
    setGiftDrawerOpen((prev) => {
      const next = !prev;
      if (next) {
        closeLiveOverlays('gift');
      }
      return next;
    });
  }, [closeLiveOverlays]);
  const handleRequestPrivateSeatFromToolbar = useCallback(() => {
    if (activeRoomRef.current) {
      openJoinPromptForRoom(activeRoomRef.current, 'private_request');
    }
  }, [openJoinPromptForRoom]);
  const handleTapUserProfile = useCallback(
    (uid: string) => {
      closeLiveOverlays('viewer');
      setViewerProfileUid(uid);
      setViewerModalOpen(true);
    },
    [closeLiveOverlays]
  );
  const handleOpenHostProfile = useCallback(() => {
    if (!activeRoomRef.current) return;
    closeLiveOverlays('viewer');
    setViewerProfileUid(activeRoomRef.current.hostUid);
    setViewerModalOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenViewerList = useCallback(() => {
    closeLiveOverlays('viewer');
    setViewerProfileUid(null);
    setViewerModalOpen(true);
  }, [closeLiveOverlays]);
  const handleOpenEndLiveConfirm = useCallback(() => {
    if (goLiveCountdownRef.current !== null) {
      cancelGoLiveCountdown(true);
      return;
    }
    setEndLiveConfirmOpen(true);
  }, [cancelGoLiveCountdown]);
  const handleOpenLeaveConfirm = useCallback(() => setLeaveConfirmOpen(true), []);
  const handleOpenInviteModal = useCallback(() => {
    closeLiveOverlays('invite');
    setInviteModalOpen(true);
  }, [closeLiveOverlays]);

  const handleEnableAudioPlayback = async () => {
    const room = livekitRoomRef.current;
    if (!room) return;
    try {
      await resumeLivePlaybackAudioContext();
      await room.startAudio();
      setAudioPlaybackBlocked(false);
    } catch {
      setPermissionError('Tap anywhere in the room to enable audio playback.');
    }
  };

  useEffect(() => {
    if (!activeRoom) {
      syncBrowserAudioSessionMode('auto');
      return;
    }
    syncBrowserAudioSessionMode(isMicEnabled ? 'play-and-record' : 'playback');
    return () => {
      syncBrowserAudioSessionMode('auto');
    };
  }, [activeRoom?.id, isMicEnabled]);

  useEffect(() => {
    if (!activeRoom || !audioPlaybackBlocked) return;
    const unlock = () => {
      const room = livekitRoomRef.current;
      if (!room) return;
      void resumeLivePlaybackAudioContext();
      void room
        .startAudio()
        .then(() => {
          setAudioPlaybackBlocked(!room.canPlaybackAudio);
        })
        .catch(() => {});
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
    };
  }, [activeRoom?.id, audioPlaybackBlocked]);

  const handleSendRoomChatText = useCallback(
    (rawText: string) => {
      const currentRoom = activeRoomRef.current;
      const me = myAccountRef.current;
      const clean = rawText.trim();
      if (!clean || !currentRoom || !me) return;
      isChatFocusedRef.current = false;
      setEmojiPickerOpen(false);
      void publishRoomPacket('chat', clean);
      void sendLiveRoomMessage({
        roomId: currentRoom.id,
        senderUid: me.uid,
        senderName: me.displayName || me.username,
        senderRole: me.familyRole,
        text: clean,
        type: 'chat',
      }).catch(() => {});
      void recordRoomHeatEvent(currentRoom.id, 'chat');
    },
    [publishRoomPacket]
  );

  // Virtual Gift Sending & Merged Server/Client PK State
  const mergedPkBattles = useMemo(() => {
    const map = new Map<string, PkBattle>();
    for (const b of pkBattles) map.set(b.id, b);
    for (const sb of serverPkBattles) map.set(sb.id, sb);
    return Array.from(map.values());
  }, [pkBattles, serverPkBattles]);

  const activePkBattle = useMemo(() => {
    if (!activeRoom) return null;
    return (
      mergedPkBattles.find(
        (b) =>
          (b.status === 'active' || b.status === 'pending') &&
          (b.challengerRoomId === activeRoom.id ||
            b.opponentRoomId === activeRoom.id ||
            b.id === activeRoom.pkBattleId)
      ) ?? null
    );
  }, [mergedPkBattles, activeRoom]);
  hasActivePkRef.current = Boolean(
    activePkBattle && activePkBattle.status === 'active'
  );

  const giftRecipientCandidates = useMemo(() => {
    if (!activeRoom || !myAccount) return [];
    const list: Array<{ uid: string; name: string; label: string }> = [];
    if (activeRoom.hostUid !== myAccount.uid) {
      list.push({
        uid: activeRoom.hostUid,
        name: activeRoom.hostName,
        label: `${activeRoom.hostName} (Host)`,
      });
    }
    for (const s of seats) {
      if (s.uid !== myAccount.uid && !list.some((item) => item.uid === s.uid)) {
        list.push({
          uid: s.uid,
          name: s.displayName,
          label: `${s.displayName} (Seat ${s.seatIndex + 1})`,
        });
      }
    }
    for (const v of roomViewers) {
      if (v.uid !== myAccount.uid && !list.some((item) => item.uid === v.uid)) {
        list.push({
          uid: v.uid,
          name: v.displayName,
          label: `${v.displayName} (Viewer)`,
        });
      }
    }
    return list;
  }, [activeRoom, myAccount, seats, roomViewers]);

  const roomBeansByUid = useMemo(() => {
    if (!activeRoom) return {} as Record<string, number>;
    const totals: Record<string, number> = {};
    const seenIds = new Set<string>();
    for (const tx of giftTransactions) {
      if (tx.roomId !== activeRoom.id) continue;
      if (!tx.receiverUid || seenIds.has(tx.id)) continue;
      seenIds.add(tx.id);
      const beans = Math.max(0, Number(tx.creatorShare ?? 0));
      if (beans > 0) {
        totals[tx.receiverUid] = (totals[tx.receiverUid] ?? 0) + beans;
      }
    }
    for (const [key, entry] of Object.entries(liveGiftBeansMap)) {
      if (entry.roomId !== activeRoom.id || seenIds.has(key)) continue;
      seenIds.add(key);
      if (entry.receiverUid && entry.beans > 0) {
        totals[entry.receiverUid] = (totals[entry.receiverUid] ?? 0) + entry.beans;
      }
    }
    return totals;
  }, [activeRoom, giftTransactions, liveGiftBeansMap]);

  const guestActionTarget = useMemo<LiveGuestActionTarget | null>(() => {
    if (!guestActionTargetUid || !activeRoom) return null;
    const isTargetHost = guestActionTargetUid === activeRoom.hostUid;
    const seat = seats.find((s) => s.uid === guestActionTargetUid);
    const member = memberByUid.get(guestActionTargetUid);
    const viewer = viewerByUid.get(guestActionTargetUid);
    const displayName =
      (isTargetHost ? activeRoom.hostName : '') ||
      seat?.displayName ||
      member?.displayName ||
      viewer?.displayName ||
      'HIRAYA User';
    const avatarUrl =
      (isTargetHost ? activeRoom.hostAvatar : '') ||
      seat?.avatarUrl ||
      member?.profilePicture ||
      viewer?.avatarUrl ||
      '';
    return {
      uid: guestActionTargetUid,
      displayName,
      username: member?.username || viewer?.username || seat?.username,
      avatarUrl,
      isHost: isTargetHost,
      isRoomAdmin: Boolean(activeRoom.adminIds?.includes(guestActionTargetUid)),
      isVerifiedBadge: member?.isVerifiedBadge ?? viewer?.isVerifiedBadge,
      seatIndex: seat?.seatIndex,
      userLevel: member?.userLevel ?? viewer?.userLevel,
      vipLevel: member?.vipLevel ?? viewer?.vipLevel,
      micFrameId: micFrameByUid[guestActionTargetUid],
    };
  }, [guestActionTargetUid, activeRoom, seats, memberByUid, viewerByUid, micFrameByUid]);

  const headerTaskProgressLabel = useMemo(() => {
    if (!activeRoom) return '0/50';
    const { cappedPoints } = computeRoomTaskStats(
      activeRoom,
      giftTransactions,
      seats.length,
      dailyTaskDoc?.heartCount ?? 0,
      { dailyTaskDoc }
    );
    return `${cappedPoints}/50`;
  }, [activeRoom, giftTransactions, seats.length, dailyTaskDoc]);

  const handleSendGift = async (
    gift: VirtualGiftItem,
    targetUidOverride?: string,
    qty = 1
  ) => {
    if (!myAccount || !activeRoom || sendingGift) return;
    const rawChosenUid = targetUidOverride || giftReceiverUid;
    const chosenUid =
      rawChosenUid && rawChosenUid !== myAccount.uid ? rawChosenUid : '';
    const target =
      giftRecipientCandidates.find((c) => c.uid === chosenUid) ||
      (targetUidOverride && targetUidOverride !== myAccount.uid
        ? {
            uid: targetUidOverride,
            name:
              memberByUid.get(targetUidOverride)?.displayName ||
              viewerByUid.get(targetUidOverride)?.displayName ||
              seats.find((s) => s.uid === targetUidOverride)?.displayName ||
              activeRoom.hostName,
            label: '',
          }
        : undefined) ||
      giftRecipientCandidates[0];
    if (!target) {
      setPermissionError('No guest or viewer in the room to receive a gift yet.');
      return;
    }

    const safeQty = Math.max(1, Math.round(qty));
    const scaledGift: VirtualGiftItem =
      safeQty > 1
        ? {
            ...gift,
            name: `${gift.name} x${safeQty}`,
            diamonds: gift.diamonds * safeQty,
            creatorShare: gift.creatorShare * safeQty,
          }
        : gift;

    if (wallet && (wallet.diamondBalance ?? 0) < scaledGift.diamonds) {
      setPermissionError(
        `Insufficient diamonds for ${scaledGift.name}. You need ${scaledGift.diamonds} 💎.`
      );
      return;
    }

    const optimisticKey = `optimistic_gift_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;

    setSendingGift(true);
    setPermissionError(null);
    setGiftDrawerOpen(false);
    setGuestActionTargetUid(null);

    // Credit recipient seat beans & start gift banner + video overlay immediately on tap
    setLiveGiftBeansMap((prev) => ({
      ...prev,
      [optimisticKey]: {
        roomId: activeRoom.id,
        receiverUid: target.uid,
        beans: scaledGift.creatorShare,
      },
    }));
      triggerGiftEffects({
        key: optimisticKey,
        roomId: activeRoom.id,
        senderUid: myAccount.uid,
        senderName: myAccount.displayName,
        receiverName: target.name,
        giftId: scaledGift.id,
        giftName: scaledGift.name,
        giftIcon: scaledGift.icon,
        diamonds: scaledGift.diamonds,
        beans: scaledGift.creatorShare,
      });

    try {
      const tx = await sendVirtualGift({
        sender: myAccount,
        receiverUid: target.uid,
        receiverName: target.name,
        gift,
        quantity: safeQty,
        roomId: activeRoom.id,
        pkBattleId:
          activePkBattle?.status === 'active' ? activePkBattle.id : undefined,
      });

      // Deduplicate confirmed tx.id BEFORE broadcasting so sender never replays or double-counts beans
      seenGiftKeysRef.current.add(tx.id);
      void refreshRoomRankingBadges();
      void refreshServerRoomSignals(activeRoom.id);
      setLiveGiftBeansMap((prev) => {
        const next = { ...prev };
        delete next[optimisticKey];
        next[tx.id] = {
          roomId: activeRoom.id,
          receiverUid: target.uid,
          beans: tx.creatorShare,
        };
        return next;
      });

      void publishRoomPacket(
        'gift',
        `sent ${scaledGift.icon} ${scaledGift.name} (+${scaledGift.diamonds}💎 → +${tx.creatorShare} Beans) to ${target.name}!`,
        undefined,
        {
          giftId: scaledGift.id,
          giftName: scaledGift.name,
          giftIcon: scaledGift.icon,
          giftDiamonds: scaledGift.diamonds,
          giftBeans: tx.creatorShare,
          giftTxId: tx.id,
          receiverUid: target.uid,
          receiverName: target.name,
        }
      );
    } catch (err) {
      seenGiftKeysRef.current.delete(optimisticKey);
      setLiveGiftBeansMap((prev) => {
        const next = { ...prev };
        delete next[optimisticKey];
        return next;
      });
      giftAnimationManager.cancelKey(optimisticKey);
      setFloatingGiftBanner(null);
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to send virtual gift.'
      );
    } finally {
      setSendingGift(false);
    }
  };

  const handleSendSeatAnimation = async (
    targetUid: string,
    targetName: string,
    anim: LiveAnimationToolItem,
    qty: number
  ) => {
    const me = myAccountRef.current;
    if (anim.costDiamonds > 0) {
      await handleSendGift(
        {
          id: anim.id,
          name: anim.label,
          icon: anim.emoji,
          diamonds: anim.costDiamonds,
          creatorShare: Math.max(1, Math.round(anim.costDiamonds * 0.7)),
          tier: 'classic',
          animationType: 'burst',
        },
        targetUid,
        qty
      );
      triggerSeatStickerOverlay(
        targetUid,
        anim.emoji,
        anim.label,
        me?.displayName || 'Guest',
        me?.uid,
        targetName,
        me?.profilePicture,
        anim.id
      );
      return;
    }
    triggerSeatStickerOverlay(
      targetUid,
      anim.emoji,
      anim.label,
      me?.displayName || 'Guest',
      me?.uid,
      targetName,
      me?.profilePicture,
      anim.id
    );
    void publishRoomPacket(
      'seat_sticker',
      `sent ${anim.emoji} ${anim.label} to ${targetName}!`,
      undefined,
      {
        targetUid,
        targetName,
        stickerId: anim.id,
        stickerEmoji: anim.emoji,
        stickerLabel: anim.label,
      }
    );
  };

  const handleChallengePk = async (targetRoom: LiveRoom) => {
    if (!activeRoom || !myAccount || pkBusy) return;
    setPkBusy(true);
    setPermissionError(null);
    try {
      await createPkBattleInvite({
        challengerRoomId: activeRoom.id,
        challenger: myAccount,
        opponentRoomId: targetRoom.id,
        opponentUid: targetRoom.hostUid,
        opponentName: targetRoom.hostName,
        opponentAvatar: targetRoom.hostAvatar,
        durationSec: 180,
      });
      void fetchActivePkBattlesFromServer(activeRoom.id).then(setServerPkBattles);
      setPkModalOpen(false);
      setPermissionError(`PK Challenge sent to ${targetRoom.hostName}!`);
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to send PK challenge.'
      );
    } finally {
      setPkBusy(false);
    }
  };

  const handleRandomPkMatch = async () => {
    if (!activeRoom || !myAccount || pkBusy) return;
    setPkBusy(true);
    setPermissionError(null);
    try {
      const res = await requestRandomPkMatchOnServer(activeRoom.id);
      if (res.matched && res.battle) {
        const matchedBattle = res.battle;
        setServerPkBattles((prev) => [
          matchedBattle,
          ...prev.filter((b) => b.id !== matchedBattle.id),
        ]);
        setPkModalOpen(false);
        setPermissionError(
          `Random PK matched with ${res.opponentRoom?.hostName || matchedBattle.opponentName}!`
        );
      } else {
        setPermissionError(
          res.message || 'No other live room available for Random PK right now.'
        );
      }
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to match Random PK right now.'
      );
    } finally {
      setPkBusy(false);
    }
  };

  const rawHostVideoTrack = activeRoom
    ? videoTracksByUid[activeRoom.hostUid]
    : undefined;
  const hostVideoTrack =
    rawHostVideoTrack &&
    !rawHostVideoTrack.isMuted &&
    (!isHost || isCameraEnabled)
      ? rawHostVideoTrack
      : undefined;
  const rawHostScreenTrack = activeRoom
    ? screenTracksByUid[activeRoom.hostUid]
    : undefined;
  const hostScreenTrack =
    rawHostScreenTrack &&
    !rawHostScreenTrack.isMuted &&
    (!isHost || isScreenSharing)
      ? rawHostScreenTrack
      : undefined;
  const isHostMicOn = isHost ? isMicEnabled : hostRemoteMicOn;

  const effectiveRoomSetup = useMemo(
    () =>
      activeRoom
        ? resolveRoomVisualSetup(activeRoom, isHost ? studioSettings : undefined)
        : null,
    [activeRoom, isHost, studioSettings]
  );

  const hasCustomBackdropImage = Boolean(
    activeRoom?.coverUrl && activeRoom.coverUrl !== activeRoom.hostAvatar
  );
  const syncedBackdropImageUrl = hasCustomBackdropImage
    ? activeRoom?.coverUrl || ''
    : effectiveRoomSetup?.backdropImageUrl || '';

  const handleUpdateLiveStudioSettings = useCallback(
    (
      updater:
        | StudioAppliedSettings
        | ((prev: StudioAppliedSettings) => StudioAppliedSettings)
    ) => {
      setStudioSettings((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (isHost && activeRoomRef.current) {
          const prevCfg = extractRoomSetupConfig(prev);
          const nextCfg = extractRoomSetupConfig(next);
          if (JSON.stringify(prevCfg) !== JSON.stringify(nextCfg)) {
            const roomId = activeRoomRef.current.id;
            setActiveRoom((curr) =>
              curr && curr.id === roomId ? { ...curr, setupConfig: nextCfg } : curr
            );
            void updateLiveRoomSetup(roomId, nextCfg).catch(() => {});
          }
        }
        return next;
      });
    },
    [isHost]
  );

  const pkTotal =
    (activePkBattle?.challengerScore ?? 0) + (activePkBattle?.opponentScore ?? 0);
  const pkChallengerPct =
    pkTotal > 0
      ? Math.round(((activePkBattle?.challengerScore ?? 0) / pkTotal) * 100)
      : 50;

  const isStageVisible = Boolean(isVisible && !isMinimized);

  useEffect(() => {
    if (isStageVisible) {
      void enterFullscreenSafe(stageRootRef.current ?? document.documentElement);
      return;
    }
    setThreeLineMenuOpen(false);
    setViewerModalOpen(false);
    setGiftDrawerOpen(false);
    setRankingSheetOpen(false);
    setTasksSheetOpen(false);
    setGuestActionTargetUid(null);
    setSelfControlOpen(false);
    setStickersSheetOpen(false);
    setActiveEventInfo(null);
  }, [isStageVisible]);

  if (!myAccount || !isApproved) {
    if (!isVisible) return null;
    return (
      <section className="py-8 max-w-2xl mx-auto px-4">
        <div className="tno-card-role-frame p-6 text-center space-y-3">
          <NeonCorners tone="gold" />
          <Radio size={26} className="text-[#F4D06F] mx-auto relative z-10" />
          <h2 className="relative z-10 text-lg font-bold text-[#F7F2FF]">
            HIRAYA Live Streaming &amp; Party Rooms
          </h2>
          <p className="relative z-10 text-xs text-[#DDD6FE]">
            {!myAccount
              ? 'Sign in or create a free HIRAYA account to host or join Live, Voice & Video rooms.'
              : 'Your account access is currently restricted. Contact HIRAYA support.'}
          </p>
          {!myAccount && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="relative z-10 hiraya-btn-gold px-5 py-2.5 min-h-[44px] rounded-full text-xs font-bold cursor-pointer"
            >
              Sign In to HIRAYA
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!isVisible && !activeRoom) {
    return null;
  }

  const showFloatingMiniPlayer = Boolean(
    activeRoom && !isStageVisible
  );

  return (
    <>
      {Object.entries(remoteAudioTracks).map(([sid, audioTrack]) => (
        <LiveRemoteAudioElement
          key={sid}
          track={audioTrack}
          isMuted={isSpeakerMuted}
        />
      ))}

      {/* Public / Private Multi-Guest Pre-Join & Seat Request Modal */}
      <PublicPrivateJoinModal
        room={joinPromptState?.room ?? null}
        openSeatCount={joinPromptState?.openCount ?? 0}
        busy={joiningFromPrompt}
        isCameraCapable={
          joinPromptState ? isCameraCapableRoom(joinPromptState.room.roomType) : true
        }
        hasPendingRequest={Boolean(
          joinPromptState &&
            myAccount &&
            seatRequests.some((r) => r.uid === myAccount.uid)
        )}
        mode={joinPromptState?.mode ?? 'public_prompt'}
        onJoinVideo={() => void handlePreJoinDecision('video')}
        onJoinVoice={() => void handlePreJoinDecision('voice')}
        onStayAsViewer={() => void handlePreJoinDecision('reject')}
        onDismiss={() => setJoinPromptState(null)}
      />

      {/* Post-Live Session Summary Modal */}
      <PostLiveSummaryModal
        summary={postLiveSummary}
        onDone={() => {
          setPostLiveSummary(null);
          if (onNavigateHome) {
            onNavigateHome();
          } else {
            onBackFromLiveSetup?.();
          }
        }}
      />

      {/* Host End Live Confirmation & Viewer Leave Room Confirmation */}
      <EndLiveConfirmationDialog
        open={endLiveConfirmOpen}
        ending={endingRoom}
        onCancel={() => setEndLiveConfirmOpen(false)}
        onConfirm={() => void handleConfirmEndLive()}
      />
      <LeaveLiveConfirmationDialog
        open={leaveConfirmOpen}
        leaving={leavingRoom}
        onCancel={() => setLeaveConfirmOpen(false)}
        onConfirm={() => void handleConfirmLeaveRoom()}
      />

      {/* Compact Picture-in-Picture Floating Box showing live Guest / Voice / Stream Contents */}
      {showFloatingMiniPlayer && activeRoom && (
        <div
          ref={miniPlayerRef}
          role="region"
          aria-label="Minimized Live Room"
          onPointerDown={handleMiniPointerDown}
          onPointerMove={handleMiniPointerMove}
          onPointerUp={handleMiniPointerUp}
          onPointerCancel={handleMiniPointerUp}
          style={
            miniPos
              ? {
                  left: 0,
                  top: 0,
                  transform: `translate3d(${miniPos.x}px, ${miniPos.y}px, 0)`,
                  willChange: 'transform',
                }
              : { willChange: 'transform' }
          }
          className={`fixed ${
            miniPos ? '' : 'bottom-[78px] right-2.5 sm:right-5'
          } z-50 w-[158px] rounded-2xl bg-[#120729]/[0.97] border border-[#C084FC]/75 shadow-[0_14px_38px_rgba(0,0,0,0.92)] overflow-hidden touch-none cursor-grab active:cursor-grabbing select-none`}
        >
          {/* Mini Top Strip */}
          <div className="px-2 py-1 bg-black/60 flex items-center justify-between gap-1 border-b border-white/10">
            <div className="flex items-center gap-1 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EC4899] shrink-0" />
              <p className="text-[9.5px] font-bold text-[#FFF7D6] truncate">
                {activeRoom.title}
              </p>
            </div>
            <span className="text-[8.5px] font-bold text-[#C4B5FD] tabular-nums shrink-0">
              {participantCount}
            </span>
          </div>

          {/* Live Interior Preview Box */}
          <div
            onClick={onMaximize}
            role="button"
            tabIndex={0}
            aria-label="Tap to expand live room"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onMaximize();
              }
            }}
            className="relative w-full h-[112px] bg-[#090218] overflow-hidden cursor-pointer"
          >
            {isMultiGuestStage ? (
              <div className={`relative w-full h-full p-1 grid grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden ${effectiveRoomSetup?.backdropGradient || ''}`}>
                {syncedBackdropImageUrl && (
                  <img
                    src={syncedBackdropImageUrl}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-85"
                  />
                )}
                {/* Mini Host Tile */}
                <IsolatedMicBorderBox
                  uid={activeRoom.hostUid}
                  micOn={isHostMicOn}
                  enabled={Boolean(hostVideoTrack && !hostVideoTrack.isMuted)}
                  activeClass="border-[#34D399]"
                  idleClass="border-[#C084FC]/45"
                  className="relative rounded-lg overflow-hidden bg-black/30 border"
                >
                  {hostVideoTrack && !hostVideoTrack.isMuted ? (
                    <LiveSeatVideo
                      track={hostVideoTrack}
                      isLocal={isHost}
                      mirror={
                        isHost &&
                        !isScreenSharing &&
                        (studioSettings.mirrorCamera ?? true) &&
                        cameraFacingMode === 'user'
                      }
                    />
                  ) : (
                    <div className="relative w-full h-full flex items-center justify-center bg-black/25 overflow-hidden">
                      <IsolatedMicWaveAvatarRing
                        uid={activeRoom.hostUid}
                        micOn={isHostMicOn}
                        voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                        compact
                      >
                        <img
                          src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                          alt={activeRoom.hostName}
                          className="relative z-10 w-8 h-8 rounded-full object-cover ring-1 ring-[#F4D06F]/80"
                        />
                      </IsolatedMicWaveAvatarRing>
                    </div>
                  )}
                  <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/75 text-[7px] font-extrabold text-[#F4D06F]">
                    HOST
                  </span>
                </IsolatedMicBorderBox>

                {/* Mini Guest Slot Boxes */}
                {Array.from({ length: Math.min(3, Math.max(1, activeRoom.maxSeats)) }, (_, idx) => {
                  const seat = seatByIndex.get(idx);
                  const track = seat ? videoTracksByUid[seat.uid] : undefined;
                  const seatHasCam = Boolean(track && !track.isMuted);
                  return (
                    <IsolatedMicBorderBox
                      key={`mini-seat-${idx}`}
                      uid={seat?.uid}
                      micOn={Boolean(seat?.isMicOn)}
                      enabled={seatHasCam}
                      activeClass="border-[#34D399]"
                      idleClass="border-white/15"
                      className="relative rounded-lg overflow-hidden bg-black/25 border flex items-center justify-center"
                    >
                      {seat ? (
                        <>
                          {track && !track.isMuted ? (
                            <LiveSeatVideo
                              track={track}
                              isLocal={seat.uid === myAccount.uid}
                              mirror={
                                seat.uid === myAccount.uid &&
                                (studioSettings.mirrorCamera ?? true) &&
                                cameraFacingMode === 'user'
                              }
                            />
                          ) : (
                            <div className="relative w-full h-full flex items-center justify-center bg-black/20 overflow-hidden">
                              <IsolatedMicWaveAvatarRing
                                uid={seat.uid}
                                micOn={seat.isMicOn}
                                voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                                compact
                              >
                                <img
                                  src={seat.avatarUrl || '/hiraya-emblem.svg'}
                                  alt={seat.displayName}
                                  className="relative z-10 w-7 h-7 rounded-full object-cover ring-1 ring-[#C084FC]/70"
                                />
                              </IsolatedMicWaveAvatarRing>
                            </div>
                          )}
                          <span className="absolute bottom-0.5 inset-x-0.5 px-1 rounded bg-black/70 text-[7px] font-semibold text-white truncate text-center">
                            {seat.displayName.split(' ')[0]}
                          </span>
                        </>
                      ) : (
                        <span className="text-[8px] font-semibold text-[#C4B5FD]/60">
                          G{idx + 1}
                        </span>
                      )}
                    </IsolatedMicBorderBox>
                  );
                })}
              </div>
            ) : activeRoom.roomType === 'voice' ? (
              <div
                className={`relative w-full h-full p-1.5 overflow-hidden ${
                  effectiveRoomSetup?.backdropGradient ||
                  'bg-[radial-gradient(circle_at_50%_30%,rgba(168,85,247,0.35),transparent_70%),#0E0425]'
                } flex flex-col items-center justify-center gap-1.5`}
              >
                {syncedBackdropImageUrl && (
                  <img
                    src={syncedBackdropImageUrl}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-85"
                  />
                )}
                <IsolatedMicWaveAvatarRing
                  uid={activeRoom.hostUid}
                  micOn={isHostMicOn}
                  voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                  compact
                >
                  <img
                    src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                    alt={activeRoom.hostName}
                    className="w-9 h-9 rounded-full object-cover border border-[#12042B]"
                  />
                </IsolatedMicWaveAvatarRing>
                <div className="flex items-center justify-center gap-1 max-w-full">
                  {Array.from({ length: Math.min(4, Math.max(1, activeRoom.maxSeats)) }, (_, idx) => {
                    const seat = seatByIndex.get(idx);
                    return seat ? (
                      <IsolatedMicWaveAvatarRing
                        key={`mini-voice-${idx}`}
                        uid={seat.uid}
                        micOn={seat.isMicOn}
                        voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                        compact
                      >
                        <img
                          src={seat.avatarUrl || '/hiraya-emblem.svg'}
                          alt={seat.displayName}
                          className="w-6 h-6 rounded-full object-cover border border-white/25"
                        />
                      </IsolatedMicWaveAvatarRing>
                    ) : (
                      <div
                        key={`mini-voice-${idx}`}
                        className="w-6 h-6 rounded-full bg-white/8 border border-white/15 flex items-center justify-center text-[7px] text-[#C4B5FD]/70"
                      >
                        {idx + 1}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="relative w-full h-full">
                {hostScreenTrack || hostVideoTrack ? (
                  <LiveSeatVideo
                    track={(hostScreenTrack || hostVideoTrack)!}
                    isLocal={isHost}
                    mirror={isHost && !isScreenSharing && cameraFacingMode === 'user'}
                    fit={hostScreenTrack ? 'contain' : 'cover'}
                  />
                ) : (
                  <img
                    src={activeRoom.coverUrl || activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                    alt={activeRoom.title}
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 bg-gradient-to-t from-black/80 to-transparent">
                  <p className="text-[8.5px] font-semibold text-white truncate">
                    {activeRoom.hostName}
                  </p>
                </div>
              </div>
            )}

            {activeYouTubeVideo && (
              <div className="pointer-events-none absolute top-1 inset-x-1 z-20 flex items-center">
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/75 border border-[#C084FC]/60 max-w-full shadow-sm">
                  <Music
                    size={9}
                    className={`shrink-0 ${
                      activeYouTubeVideo.isPlaying
                        ? 'text-[#F4D06F]'
                        : 'text-[#C4B5FD]'
                    }`}
                  />
                  <span className="text-[8px] font-semibold text-[#FFF7D6] truncate">
                    {activeYouTubeVideo.title}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Mini Bottom Control Strip */}
          <div
            className="px-2 py-1 bg-black/75 flex items-center justify-between gap-1 border-t border-white/10"
            data-mini-action="true"
          >
            {(isHost || mySeat) ? (
              <button
                type="button"
                data-mini-action="true"
                onClick={handleToggleMic}
                aria-label={isMicEnabled ? 'Mute mic' : 'Unmute mic'}
                className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
                  isMicEnabled
                    ? 'bg-[#082418] text-[#34D399] border border-[#34D399]/60'
                    : 'bg-[#2C0B10] text-[#FCA5A5] border border-[#EF4444]/60'
                }`}
              >
                {isMicEnabled ? <Mic size={12} /> : <MicOff size={12} />}
              </button>
            ) : (
              <Wifi
                size={12}
                className={
                  isHeaderConnecting
                    ? 'text-[#FBBF24] ml-1 shrink-0'
                    : signalQuality === 'stable'
                    ? 'text-[#34D399] ml-1 shrink-0'
                    : 'text-[#F43F5E] ml-1 shrink-0'
                }
              />
            )}

            <button
              type="button"
              data-mini-action="true"
              onClick={onMaximize}
              aria-label="Maximize Live Room"
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#F4D06F] flex items-center justify-center cursor-pointer"
            >
              <Maximize2 size={12} />
            </button>

            <button
              type="button"
              data-mini-action="true"
              onClick={
                isHost
                  ? () => setEndLiveConfirmOpen(true)
                  : () => setLeaveConfirmOpen(true)
              }
              aria-label={isHost ? 'End Live Room' : 'Leave Live Room'}
              className="w-7 h-7 rounded-full bg-[#3A0C18] hover:bg-[#52121B] text-[#FCA5A5] flex items-center justify-center cursor-pointer"
            >
              <PhoneOff size={12} />
            </button>
          </div>
        </div>
      )}

      {/* Active Live Stage (kept mounted silently when minimized so YouTube background music continues playing) */}
      {activeRoom && (
        <section
          ref={stageRootRef}
          id="live-rooms"
          role="region"
          aria-label="HIRAYA Active Live Stage"
          aria-hidden={!isStageVisible}
          style={stageHeightVarStyle}
          onTouchStart={isStageVisible ? handleStageTouchStart : undefined}
          onTouchEnd={isStageVisible ? handleStageTouchEnd : undefined}
          onTouchCancel={isStageVisible ? handleStageTouchCancel : undefined}
          onMouseDown={isStageVisible ? handleStageMouseDown : undefined}
          onWheel={isStageVisible ? handleStageWheel : undefined}
          onClickCapture={isStageVisible ? handleStageClickCapture : undefined}
          className={`fixed inset-0 bg-[#12052E] text-[#F8F5FF] flex flex-col overflow-hidden overscroll-none select-none ${
            isStageVisible
              ? 'z-50 opacity-100 pointer-events-auto'
              : '-z-50 opacity-0 pointer-events-none'
          }`}
        >
          {/* Ambient Outer Synced Stage Backdrop (fixed stage height so keyboard never shifts background) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed inset-x-0 top-0 h-[var(--hiraya-stage-h)] z-0 overflow-hidden ${
              effectiveRoomSetup?.backdropGradient ||
              'bg-[radial-gradient(ellipse_115%_85%_at_50%_15%,rgba(139,92,246,0.22),transparent_72%),linear-gradient(180deg,#230B52_0%,#19083E_48%,#10042A_100%)]'
            }`}
          >
            {syncedBackdropImageUrl && activeRoom.roomType !== 'game_live' && (
              <img
                src={syncedBackdropImageUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                decoding="async"
                className="w-full h-full object-cover opacity-35"
              />
            )}
          </div>

          {/* Automatic Full-Screen Live Stage Viewport */}
          <div
            ref={stageShellRef}
            style={stageHeightVarStyle}
            className="relative z-10 w-full max-w-none mx-auto h-full flex flex-col justify-start overflow-hidden"
          >
            {/* Swipe Switch Feedback Pill */}
            {swipeSwitchHint && (
              <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-[60] px-3 py-1 rounded-full bg-black/80 border border-[#C084FC]/55 text-[11px] font-bold text-[#FFF7D6] shadow-lg whitespace-nowrap">
                {swipeSwitchHint}
              </div>
            )}

            {/* Synced Gift Video Overlay */}
            <Suspense fallback={null}>
              <LiveGiftAnimationLayer />
            </Suspense>

            {/* Unclipped Flying & Reacting Stage Sticker Overlay */}
            <StageStickerEffectsLayer
              stickers={flyingStickers}
              stageShellRef={stageShellRef}
            />

            {/* GPU-Composited Draggable Live Stage Track + Adjacent Room Previews */}
            <div
              ref={stageDragTrackRef}
              className="relative w-full h-full flex flex-col justify-start transform-gpu"
            >
              {/* Previous Live Room Preview (Slides down from top on downward drag) */}
              {adjacentSwipeRooms.prev && (
                <div
                  ref={prevPreviewRef}
                  aria-hidden="true"
                  style={{ display: 'none' }}
                  className="pointer-events-none absolute inset-x-0 bottom-full h-full flex-col items-center justify-center overflow-hidden bg-[#080217] px-6 text-center"
                >
                  <img
                    src={
                      adjacentSwipeRooms.prev.coverUrl ||
                      adjacentSwipeRooms.prev.hostAvatar ||
                      '/hiraya-emblem.svg'
                    }
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105"
                  />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(124,58,237,0.35),rgba(8,2,23,0.92)_75%)]" />
                  <div className="relative z-10 flex flex-col items-center gap-2.5 max-w-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E11D48] text-[10px] font-extrabold text-white shadow">
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      PREVIOUS LIVE
                    </span>
                    <img
                      src={adjacentSwipeRooms.prev.hostAvatar || '/hiraya-emblem.svg'}
                      alt={adjacentSwipeRooms.prev.hostName}
                      loading="lazy"
                      decoding="async"
                      className="w-20 h-20 rounded-full object-cover ring-2 ring-[#E879F9] shadow-[0_0_24px_rgba(168,85,247,0.6)]"
                    />
                    <p className="text-sm font-extrabold text-white truncate max-w-full">
                      {adjacentSwipeRooms.prev.hostName}
                    </p>
                    <p className="text-xs font-medium text-[#E9D5FF] line-clamp-2">
                      {adjacentSwipeRooms.prev.title}
                    </p>
                  </div>
                </div>
              )}

              {/* Next Live Room Preview (Slides up from bottom on upward drag) */}
              {adjacentSwipeRooms.next && (
                <div
                  ref={nextPreviewRef}
                  aria-hidden="true"
                  style={{ display: 'none' }}
                  className="pointer-events-none absolute inset-x-0 top-full h-full flex-col items-center justify-center overflow-hidden bg-[#080217] px-6 text-center"
                >
                  <img
                    src={
                      adjacentSwipeRooms.next.coverUrl ||
                      adjacentSwipeRooms.next.hostAvatar ||
                      '/hiraya-emblem.svg'
                    }
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105"
                  />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(124,58,237,0.35),rgba(8,2,23,0.92)_75%)]" />
                  <div className="relative z-10 flex flex-col items-center gap-2.5 max-w-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E11D48] text-[10px] font-extrabold text-white shadow">
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      NEXT LIVE
                    </span>
                    <img
                      src={adjacentSwipeRooms.next.hostAvatar || '/hiraya-emblem.svg'}
                      alt={adjacentSwipeRooms.next.hostName}
                      loading="lazy"
                      decoding="async"
                      className="w-20 h-20 rounded-full object-cover ring-2 ring-[#E879F9] shadow-[0_0_24px_rgba(168,85,247,0.6)]"
                    />
                    <p className="text-sm font-extrabold text-white truncate max-w-full">
                      {adjacentSwipeRooms.next.hostName}
                    </p>
                    <p className="text-xs font-medium text-[#E9D5FF] line-clamp-2">
                      {adjacentSwipeRooms.next.title}
                    </p>
                  </div>
                </div>
              )}

            {/* 1. BACKGROUND LAYERS BY ROOM MODE */}
            {activeRoom.roomType === 'standard_live' && (
              <div className="absolute inset-x-0 top-0 h-[var(--hiraya-stage-h)] z-0 bg-[#080217]">
                {hostVideoTrack ? (
                  <>
                    <LiveSeatVideo
                      track={hostVideoTrack}
                      isLocal={isHost}
                      mirror={
                        isHost &&
                        (studioSettings.mirrorCamera ?? true) &&
                        cameraFacingMode === 'user'
                      }
                      filterCss={
                        isHost && !usingMediaPipeline
                          ? studioSettings.filterCss
                          : undefined
                      }
                    />
                    <div
                      data-stage-uid={activeRoom.hostUid}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 top-[28%] w-24 h-24 -translate-x-1/2 -translate-y-1/2"
                    />
                  </>
                ) : isHost && isCameraEnabled && countdownPreviewStream ? (
                  <>
                    <DirectCountdownStageVideo
                      stream={countdownPreviewStream}
                      mirror={
                        (studioSettings.mirrorCamera ?? true) &&
                        cameraFacingMode === 'user'
                      }
                      filterCss={studioSettings.filterCss}
                    />
                    <div
                      data-stage-uid={activeRoom.hostUid}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 top-[28%] w-24 h-24 -translate-x-1/2 -translate-y-1/2"
                    />
                  </>
                ) : (
                  <div
                    className={`relative w-full h-full flex flex-col items-center justify-center pb-36 overflow-hidden ${
                      effectiveRoomSetup?.backdropGradient || 'bg-[#150633]'
                    }`}
                  >
                    {syncedBackdropImageUrl && (
                      <img
                        src={syncedBackdropImageUrl}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        decoding="async"
                        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-90 scale-[1.01]"
                        style={
                          studioSettings.filterCss && studioSettings.filterCss !== 'none'
                            ? { filter: studioSettings.filterCss }
                            : undefined
                        }
                      />
                    )}
                    <button
                      type="button"
                      data-stage-uid={activeRoom.hostUid}
                      onClick={() => handleOpenUserActionSheet(activeRoom.hostUid)}
                      aria-label={`Open actions for ${activeRoom.hostName}`}
                      className="relative z-10 flex flex-col items-center cursor-pointer active:scale-95 transition-transform"
                    >
                      <IsolatedMicWaveAvatarRing
                        uid={activeRoom.hostUid}
                        micOn={isHostMicOn}
                        voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                      >
                        <img
                          src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                          alt={activeRoom.hostName}
                          className="w-24 h-24 rounded-full object-cover border-2 border-white/60 shadow-2xl"
                        />
                      </IsolatedMicWaveAvatarRing>
                      <span className="mt-2.5 px-3 py-0.5 rounded-full bg-black/45 text-[11px] font-bold text-[#F5D0FE]">
                        {activeRoom.hostName}
                      </span>
                    </button>
                  </div>
                )}

                {isHost && (studioSettings.fillLight ?? 'off') !== 'off' && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 z-15 transition-opacity duration-200 ${
                      studioSettings.fillLight === 'warm'
                        ? 'shadow-[inset_0_0_85px_36px_rgba(253,224,71,0.5)] bg-amber-200/10'
                        : 'shadow-[inset_0_0_85px_36px_rgba(255,255,255,0.55)] bg-white/10'
                    }`}
                  />
                )}

                {!usingMediaPipeline && studioSettings.effectId === 'hearts' && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_36px_rgba(236,72,153,0.52)]"
                  />
                )}
                {!usingMediaPipeline && studioSettings.effectId === 'sparkle' && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_36px_rgba(244,208,111,0.45)]"
                  />
                )}
                {!usingMediaPipeline && studioSettings.stickerBadge && (
                  <span className="absolute top-28 left-3 z-20 px-2.5 py-0.5 rounded-full bg-black/65 border border-[#F4D06F]/65 text-[10px] font-bold text-[#FFF7D6]">
                    {studioSettings.stickerBadge}
                  </span>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_110%_85%_at_50%_40%,transparent_52%,rgba(8,2,23,0.45)_84%,rgba(8,2,23,0.88)_100%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#080217]/88 via-[#080217]/35 to-transparent z-10"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-[#080217] via-[#080217]/55 to-transparent z-10"
                />

                {(networkStatusByUid[activeRoom.hostUid] === 'weak' ||
                  networkStatusByUid[activeRoom.hostUid] === 'connecting' ||
                  activeRoom.hostNetworkStatus === 'connecting' ||
                  activeRoom.hostNetworkStatus === 'weak') && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                    <div className="px-4 py-2 rounded-2xl bg-black/82 border border-[#FBBF24]/60 flex items-center gap-2 text-xs font-extrabold text-[#FEF3C7] shadow-lg">
                      <Loader2 size={16} className="text-[#FBBF24] animate-spin" />
                      <span>Connecting...</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeRoom.roomType === 'voice' && (
              <div
                className={`absolute inset-x-0 top-0 h-[var(--hiraya-stage-h)] z-0 overflow-hidden ${
                  effectiveRoomSetup?.backdropGradient || studioSettings.backdropGradient
                }`}
              >
                {syncedBackdropImageUrl && (
                  <img
                    src={syncedBackdropImageUrl}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-95"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/65"
                />
                {(studioSettings.effectConfig?.enabled ||
                  studioSettings.stickerConfig?.enabled) && (
                  <LiveEffectStickerOverlay
                    effectConfig={
                      studioSettings.effectConfig ?? {
                        enabled: false,
                        id: 'none',
                        intensity: 60,
                      }
                    }
                    stickerConfig={
                      studioSettings.stickerConfig ?? {
                        enabled: false,
                        id: null,
                      }
                    }
                    anchorsRef={voiceStageAnchorsRef}
                    mirror={false}
                    videoAspect={9 / 16}
                    className="z-[5]"
                  />
                )}
                {studioSettings.stickerBadge && (
                  <span className="absolute top-24 left-3 z-20 px-2.5 py-0.5 rounded-full bg-black/65 border border-[#F4D06F]/65 text-[10px] font-bold text-[#FFF7D6]">
                    {studioSettings.stickerBadge}
                  </span>
                )}
                {/* Subtle ambient circular sound wave backdrop (zero spectrum bars) */}
                <IsolatedVoiceBackdropRings
                  hostUid={activeRoom.hostUid}
                  isHostMicOn={isHostMicOn}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#11052B]/24 z-10"
                />
              </div>
            )}

            {(activeRoom.roomType === 'game_live' ||
              activeRoom.roomType === 'multi_guest' ||
              activeRoom.roomType === 'video' ||
              activeRoom.roomType === 'camera') && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-[var(--hiraya-stage-h)] z-0 overflow-hidden ${
                  effectiveRoomSetup?.backdropGradient || studioSettings.backdropGradient
                }`}
              >
                {(activeRoom.roomType === 'game_live'
                  ? hasCustomBackdropImage
                  : Boolean(syncedBackdropImageUrl)) && (
                  <img
                    src={
                      activeRoom.roomType === 'game_live'
                        ? activeRoom.coverUrl
                        : syncedBackdropImageUrl
                    }
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    decoding="async"
                    className="w-full h-full object-cover opacity-95"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/65" />
                {isHost &&
                  activeRoom.roomType !== 'game_live' &&
                  (studioSettings.fillLight ?? 'off') !== 'off' && (
                    <div
                      className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-200 ${
                        studioSettings.fillLight === 'warm'
                          ? 'shadow-[inset_0_0_85px_36px_rgba(253,224,71,0.5)] bg-amber-200/10'
                          : 'shadow-[inset_0_0_85px_36px_rgba(255,255,255,0.55)] bg-white/10'
                      }`}
                    />
                  )}
              </div>
            )}

            {/* 2. TOP HEADER & SIGNAL / PK BARS (Unified Across All 6 Live Modes) */}
            <div className="relative z-40 shrink-0">
              <ActualLiveHeader
                room={activeRoom}
                isHost={isHost}
                isModerator={false}
                isHostMicOn={isHostMicOn}
                isHostVerified={isHostVerified}
                isFollowingHost={isFollowingHost}
                followingBusy={followingBusy}
                sessionStartedAtMs={sessionStartedAtMs}
                viewerCount={effectiveViewerCount}
                heartCount={activeRoom.heartCount ?? 0}
                occupiedSeatsCount={seats.length}
                viewerAvatars={viewerAvatarStack}
                topSupporters={roomTopSupporters}
                signalQuality={signalQuality}
                isConnecting={isHeaderConnecting}
                isFullscreen={isFullscreen}
                onToggleFollowHost={handleToggleFollowHost}
                onOpenHostProfile={handleOpenHostProfile}
                onOpenViewerList={handleOpenViewerList}
                onOpenRichRank={() => {
                  closeLiveOverlays('ranking');
                  setRankingSheetTab('rich');
                  setRankingSheetPeriod('daily');
                  setRankingSheetOpen(true);
                }}
                onToggleFullscreen={handleToggleFullscreen}
                onMinimize={onMinimize}
                onCloseOrExit={
                  isHost ? handleOpenEndLiveConfirm : handleOpenLeaveConfirm
                }
                onOpenRoomSettings={handleOpenRoomSettingsSheet}
                onOpenRankingSheet={handleOpenRankingSheet}
                activeRankBadgeLabel={
                  rankingBadgesByUid[activeRoom.hostUid]?.[0]
                    ? `Top ${rankingBadgesByUid[activeRoom.hostUid][0].rank} · ${rankingBadgesByUid[activeRoom.hostUid][0].label}`
                    : undefined
                }
                onOpenTasksSheet={handleOpenTasksSheet}
                taskProgressLabel={headerTaskProgressLabel}
                onOpenSeatAdjust={handleOpenSeatAdjustSheet}
              />

              {isHost && !activePkBattle && (
                <div className="mx-3 mt-0.5 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={pkBusy}
                    onClick={() => void handleRandomPkMatch()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#E11D48]/90 via-[#9333EA]/90 to-[#7C3AED]/90 border border-[#F4D06F]/60 text-[10px] font-extrabold text-white shadow cursor-pointer disabled:opacity-50 active:scale-95 transition-transform"
                  >
                    <Swords size={10.5} className="text-[#FDE047]" />
                    <span>{pkBusy ? 'Matching PK...' : 'Random PK'}</span>
                  </button>
                </div>
              )}

              {activePkBattle && (
                <div className="mx-3 mt-1 rounded-2xl bg-[#160836]/95 border border-[#F4D06F]/55 p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-extrabold text-[#FFF7D6] flex items-center gap-1">
                      <Swords size={12} className="text-[#F4D06F]" />
                      <span>
                        {activePkBattle.status === 'pending'
                          ? 'PK Battle Invite'
                          : 'PK BATTLE LIVE'}
                      </span>
                    </span>
                    {activePkBattle.status === 'active' && (
                      <LivePkCountdownBadge endsAtMs={activePkBattle.endsAtMs} />
                    )}
                    {activePkBattle.status === 'active' && isHost && (
                      <button
                        type="button"
                        onClick={() => {
                          void endPkBattle(activePkBattle).then(() => {
                            setServerPkBattles((prev) =>
                              prev.filter((b) => b.id !== activePkBattle.id)
                            );
                          });
                        }}
                        className="text-[10px] font-semibold text-[#FCA5A5] hover:underline cursor-pointer"
                      >
                        End PK
                      </button>
                    )}
                  </div>

                  {activePkBattle.status === 'pending' ? (
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-[11px] text-[#DDD6FE]">
                        {activePkBattle.challengerName} vs {activePkBattle.opponentName}
                      </p>
                      {activePkBattle.opponentUid === myAccount.uid ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              void respondToPkBattle(activePkBattle, true).then(() =>
                                fetchActivePkBattlesFromServer(activeRoom.id).then(
                                  setServerPkBattles
                                )
                              );
                            }}
                            className="hiraya-btn-gold px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                          >
                            Accept PK
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void respondToPkBattle(activePkBattle, false).then(() =>
                                setServerPkBattles((prev) =>
                                  prev.filter((b) => b.id !== activePkBattle.id)
                                )
                              );
                            }}
                            className="px-3 py-1 rounded-full bg-white/10 text-[11px] text-[#DDD6FE] cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-[#F4D06F]">
                          Waiting for response...
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] font-bold tabular-nums">
                        <span className="text-[#F4D06F] truncate max-w-[44%]">
                          {activePkBattle.challengerName}:{' '}
                          {activePkBattle.challengerScore.toLocaleString()} 💎
                        </span>
                        <span className="text-[#EC4899] font-extrabold">VS</span>
                        <span className="text-[#60A5FA] truncate max-w-[44%] text-right">
                          {activePkBattle.opponentScore.toLocaleString()} 💎 :
                          {activePkBattle.opponentName}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#1E3A8A] overflow-hidden flex">
                        <div
                          className="h-full bg-gradient-to-r from-[#EC4899] to-[#F4D06F] transition-[width] duration-150"
                          style={{ width: `${pkChallengerPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {audioPlaybackBlocked && (
                <div className="mx-3 mt-1 rounded-xl bg-[#271806]/95 border border-[#F4D06F]/60 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 text-[#FEF3C7]">
                    <Volume2 size={14} className="text-[#F4D06F] shrink-0" />
                    <span>Tap Enable Audio to hear speakers.</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnableAudioPlayback}
                    className="tno-nav-active px-2.5 py-1 rounded-full text-[10px] font-semibold text-white shrink-0 cursor-pointer"
                  >
                    Enable Audio
                  </button>
                </div>
              )}

              {(roomError || permissionError) && (
                <div className="mx-3 mt-1 rounded-xl bg-[#2A0918]/95 border border-[#F43F5E]/60 px-3 py-1.5 text-[11px] text-[#FECDD3] flex items-center justify-between gap-2">
                  <span className="truncate">{roomError || permissionError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoomError(null);
                      setPermissionError(null);
                    }}
                    className="font-semibold hover:text-white cursor-pointer shrink-0"
                  >
                    OK
                  </button>
                </div>
              )}

              {isHost && seatRequests.length > 0 && (
                <div className="mx-3 mt-1 rounded-xl bg-[#190A36]/95 border border-[#8B5CF6]/55 p-2 space-y-1">
                  <p className="text-[10.5px] font-bold text-[#F4D06F]">
                    Guest Mic / Stage Requests ({seatRequests.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {seatRequests.map((req) => (
                      <div
                        key={req.uid}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#0B0419] border border-[#7C3AED]/45 text-[11px]"
                      >
                        <img
                          src={req.avatarUrl || '/hiraya-emblem.svg'}
                          alt={req.displayName}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span className="font-semibold text-[#FFF7D6]">
                          {req.displayName}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleApproveSeatRequest(req, true)}
                          className="p-0.5 rounded-full bg-[#10B981]/25 text-[#34D399] cursor-pointer"
                          title="Approve guest"
                        >
                          <Check size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveSeatRequest(req, false)}
                          className="p-0.5 rounded-full bg-[#EF4444]/25 text-[#FCA5A5] cursor-pointer"
                          title="Decline"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 3. CENTER STAGE BY MODE */}
            <div
              style={
                isMultiGuestStage
                  ? multiGuestGridHeightStyle
                  : activeRoom.roomType === 'voice'
                    ? voiceStageHeightStyle
                    : undefined
              }
              className={`relative z-20 flex flex-col justify-start ${
                isMultiGuestStage
                  ? activeRoom.youtubeVideo?.videoId
                    ? 'w-full shrink-0 landscape:min-[560px]:h-full landscape:min-[560px]:flex-1 landscape:min-[560px]:min-h-0'
                    : 'w-full shrink-0 max-h-[var(--hiraya-grid-h)] landscape:min-[560px]:max-h-none landscape:min-[560px]:h-full landscape:min-[560px]:flex-1 landscape:min-[560px]:min-h-0'
                  : activeRoom.roomType === 'voice'
                    ? 'w-full shrink-0 max-h-[var(--hiraya-voice-h)] pt-1'
                    : 'flex-1 min-h-0 pt-1.5'
              }`}
            >
              {/* MODE 1: MULTI-GUEST / VIDEO LIVE (Borderless Adaptive Zero-Gap Stage Grid) */}
              {isMultiGuestStage && (
                <div className="relative w-full h-full min-h-0 flex flex-col">
                  <ActualMultiGuestGrid
                    room={activeRoom}
                    seats={seats}
                    members={members}
                    myUid={myAccount.uid}
                    isHost={isHost}
                    isMutedAccount={Boolean(myAccount.isMuted && !isAdmin)}
                    isHostMicOn={isHostMicOn}
                    hostVideoTrack={hostVideoTrack}
                    countdownPreviewStream={countdownPreviewStream}
                    isLocalCameraOn={isCameraEnabled}
                    localFacingMode={cameraFacingMode}
                    flippingCamera={flippingCamera}
                    localFilterCss={
                      usingMediaPipeline ? undefined : studioSettings.filterCss
                    }
                    backdropGradient={effectiveRoomSetup?.backdropGradient}
                    layoutVariant={effectiveRoomSetup?.multiGuestLayout}
                    micDecorId={effectiveRoomSetup?.micDecorId}
                    voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                    mirrorLocalCamera={studioSettings.mirrorCamera ?? true}
                    videoTracksByUid={videoTracksByUid}
                    speakingLevels={EMPTY_SPEAKING_LEVELS}
                    beansByUid={roomBeansByUid}
                    networkStatusByUid={networkStatusByUid}
                    lockedSeatsSet={lockedSeatsSet}
                    onTapEmptySeat={handleTakeSeat}
                    onKickSeat={handleKickSeat}
                    onToggleLock={handleToggleLockSeat}
                    onToggleHostCamera={handleToggleCamera}
                    onFlipHostCamera={handleFlipCamera}
                    onHostInviteSlot={handleOpenInviteModal}
                    onTapUserTile={handleOpenUserActionSheet}
                    micFrameByUid={micFrameByUid}
                    activeYouTubeVideo={activeYouTubeVideo}
                    canControlYouTube={canControlYouTube}
                    onHostYouTubePlaybackChange={handleHostYouTubePlaybackSync}
                    onYouTubePlaybackProgress={handleYouTubePlaybackProgress}
                    onOpenYouTubeSearch={handleOpenYouTubeSearch}
                    onCloseYouTube={handleCloseYouTubeSync}
                  />
                </div>
              )}

              {/* MODE 2: STANDARD LIVE (Full-Screen Video + Compact Upper-Right Mini Guest Column) */}
              {activeRoom.roomType === 'standard_live' && (
                <div className="relative w-full h-full">
                  {activeYouTubeVideo && (
                    <div className="mx-2.5 mt-1 relative aspect-video rounded-md overflow-hidden bg-black ring-1 ring-inset ring-[#C084FC]/80 shadow-[0_10px_28px_rgba(0,0,0,0.65)] z-20">
                      <Suspense fallback={null}>
                        <YouTubeCleanPlayer
                          key={activeYouTubeVideo.videoId}
                          videoId={activeYouTubeVideo.videoId}
                          title={activeYouTubeVideo.title}
                          canControl={canControlYouTube}
                          canPlaybackControl={isHost}
                          syncedIsPlaying={activeYouTubeVideo.isPlaying}
                          syncedPositionSec={activeYouTubeVideo.positionSec}
                          syncedUpdatedAtMs={activeYouTubeVideo.updatedAtMs}
                          syncedStartedAtMs={activeYouTubeVideo.startedAtMs}
                          onHostPlaybackChange={handleHostYouTubePlaybackSync}
                          onPlaybackProgress={handleYouTubePlaybackProgress}
                          onOpenSearch={handleOpenYouTubeSearch}
                          onClose={handleCloseYouTubeSync}
                        />
                      </Suspense>
                    </div>
                  )}
                  {activeRoom.maxSeats > 0 && (
                    <div
                      className={`absolute right-2.5 z-20 flex flex-col gap-1.5 max-h-[144px] overflow-y-auto no-scrollbar ${
                        activeYouTubeVideo ? 'bottom-3' : 'top-1'
                      }`}
                    >
                      {Array.from({ length: activeRoom.maxSeats }, (_, idx) => {
                        const seat = seatByIndex.get(idx);
                        const videoTrack = seat ? videoTracksByUid[seat.uid] : undefined;
                        const canKick =
                          Boolean(seat) &&
                          seat?.uid !== myAccount.uid &&
                          isHost;

                        return (
                          <LiveSeatTile
                            key={idx}
                            seatIndex={idx}
                            seat={seat}
                            roomType={activeRoom.roomType}
                            myUid={myAccount.uid}
                            isLocalCameraOn={isCameraEnabled}
                            localFacingMode={cameraFacingMode}
                            videoTrack={videoTrack}
                            beansCount={seat ? roomBeansByUid[seat.uid] ?? 0 : 0}
                            networkStatus={seat ? networkStatusByUid[seat.uid] : undefined}
                            isRoomAdmin={Boolean(
                              seat && activeRoom.adminIds?.includes(seat.uid)
                            )}
                            canKick={canKick}
                            canTakeEmptySeat={
                              !isHost && !(myAccount.isMuted && !isAdmin)
                            }
                            isLocked={lockedSeatsSet.has(idx)}
                            canToggleLock={isHost}
                            micFrameId={seat ? micFrameByUid[seat.uid] : undefined}
                            micDecorId={effectiveRoomSetup?.micDecorId}
                            voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                            variant="mini"
                            onTakeSeat={handleTakeSeat}
                            onKickSeat={handleKickSeat}
                            onToggleLock={handleToggleLockSeat}
                            onTapUser={handleOpenUserActionSheet}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* MODE 3: VOICE ROOM LIVE (Glowing Host Center + 4-Col Circular Guest Grid matching Image 2) */}
              {activeRoom.roomType === 'voice' && (
                <div
                  data-voice-seat-scroll="true"
                  className="relative w-full flex-1 min-h-0 flex flex-col items-center justify-start px-3 pt-1 overflow-y-auto no-scrollbar"
                >
                  {activeYouTubeVideo && (
                    <div className="w-full shrink-0 mb-2 relative aspect-video rounded-md overflow-hidden bg-black ring-1 ring-inset ring-[#C084FC]/80 shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
                      <Suspense fallback={null}>
                        <YouTubeCleanPlayer
                          key={activeYouTubeVideo.videoId}
                          videoId={activeYouTubeVideo.videoId}
                          title={activeYouTubeVideo.title}
                          canControl={canControlYouTube}
                          canPlaybackControl={isHost}
                          syncedIsPlaying={activeYouTubeVideo.isPlaying}
                          syncedPositionSec={activeYouTubeVideo.positionSec}
                          syncedUpdatedAtMs={activeYouTubeVideo.updatedAtMs}
                          syncedStartedAtMs={activeYouTubeVideo.startedAtMs}
                          onHostPlaybackChange={handleHostYouTubePlaybackSync}
                          onPlaybackProgress={handleYouTubePlaybackProgress}
                          onOpenSearch={handleOpenYouTubeSearch}
                          onClose={handleCloseYouTubeSync}
                        />
                      </Suspense>
                    </div>
                  )}
                  <div className="relative flex flex-col items-center justify-center shrink-0 mb-2">
                    <SeatBeansPill
                      count={roomBeansByUid[activeRoom.hostUid] ?? 0}
                      className="mb-1 relative z-20"
                    />
                    <IsolatedMicWaveAvatarRing
                      uid={activeRoom.hostUid}
                      micOn={isHostMicOn}
                      voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                    >
                      <button
                        type="button"
                        data-stage-uid={activeRoom.hostUid}
                        onClick={() => handleOpenUserActionSheet(activeRoom.hostUid)}
                        aria-label={`Open actions for ${activeRoom.hostName}`}
                        className="relative p-0.5 rounded-full transition-colors duration-75 cursor-pointer touch-manipulation ring-1 ring-white/45"
                      >
                        <div className="relative rounded-full overflow-hidden">
                          <img
                            src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                            alt={activeRoom.hostName}
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover bg-[#12042B]"
                          />
                          {(networkStatusByUid[activeRoom.hostUid] === 'weak' ||
                            networkStatusByUid[activeRoom.hostUid] === 'connecting' ||
                            activeRoom.hostNetworkStatus === 'connecting' ||
                            activeRoom.hostNetworkStatus === 'weak') && (
                            <div className="absolute inset-0 bg-black/65 flex items-center justify-center">
                              <Loader2 size={16} className="text-[#FBBF24] animate-spin" />
                            </div>
                          )}
                        </div>
                      </button>
                    </IsolatedMicWaveAvatarRing>
                    <span className="-mt-3 relative z-20 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] shadow-[0_0_14px_rgba(168,85,247,0.75)] text-[10px] font-extrabold text-white">
                      {isHostMicOn && <Mic size={10} className="text-[#34D399]" />}
                      <Crown size={10} className="text-[#F4D06F]" />
                    </span>
                    <div className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#190739]/85 text-[10.5px] font-bold text-[#F5D0FE] drop-shadow">
                      <span>{activeRoom.hostName}</span>
                      {(memberByUid.get(activeRoom.hostUid)?.userLevel ?? 0) > 0 && (
                        <span className="px-1.5 py-0 rounded-full bg-[#2B105C] border border-[#C084FC]/45 text-[8.5px] font-extrabold text-[#F4D06F] tabular-nums">
                          Lv.{memberByUid.get(activeRoom.hostUid)?.userLevel}
                        </span>
                      )}
                    </div>
                  </div>

                  {effectiveRoomSetup?.audioLayout === 'audio_9_pyramid' &&
                  activeRoom.maxSeats === 8 ? (
                    <div className="w-full flex flex-col items-center gap-3 px-1">
                      <div className="flex items-center justify-center gap-4">
                        {[0, 1, 2].map((idx) => {
                          const seat = seatByIndex.get(idx);
                          const canKick =
                            Boolean(seat) && seat?.uid !== myAccount.uid && isHost;
                          return (
                            <LiveSeatTile
                              key={idx}
                              seatIndex={idx}
                              seat={seat}
                              roomType={activeRoom.roomType}
                              myUid={myAccount.uid}
                              isLocalCameraOn={false}
                              localFacingMode={cameraFacingMode}
                              beansCount={seat ? roomBeansByUid[seat.uid] ?? 0 : 0}
                              networkStatus={seat ? networkStatusByUid[seat.uid] : undefined}
                              isRoomAdmin={Boolean(
                                seat && activeRoom.adminIds?.includes(seat.uid)
                              )}
                              canKick={canKick}
                              canTakeEmptySeat={
                                isHost
                                  ? !lockedSeatsSet.has(idx)
                                  : !(myAccount.isMuted && !isAdmin)
                              }
                              isLocked={lockedSeatsSet.has(idx)}
                              canToggleLock={isHost}
                              micFrameId={seat ? micFrameByUid[seat.uid] : undefined}
                              micDecorId={effectiveRoomSetup.micDecorId}
                              voiceWaveId={effectiveRoomSetup.voiceWaveId}
                              variant="voice_circle"
                              onTakeSeat={
                                isHost ? () => handleOpenInviteModal() : handleTakeSeat
                              }
                              onKickSeat={handleKickSeat}
                              onToggleLock={handleToggleLockSeat}
                              onTapUser={handleOpenUserActionSheet}
                            />
                          );
                        })}
                      </div>
                      <div className="w-full grid grid-cols-5 gap-1.5">
                        {[3, 4, 5, 6, 7].map((idx) => {
                          const seat = seatByIndex.get(idx);
                          const canKick =
                            Boolean(seat) && seat?.uid !== myAccount.uid && isHost;
                          return (
                            <LiveSeatTile
                              key={idx}
                              seatIndex={idx}
                              seat={seat}
                              roomType={activeRoom.roomType}
                              myUid={myAccount.uid}
                              isLocalCameraOn={false}
                              localFacingMode={cameraFacingMode}
                              beansCount={seat ? roomBeansByUid[seat.uid] ?? 0 : 0}
                              networkStatus={seat ? networkStatusByUid[seat.uid] : undefined}
                              isRoomAdmin={Boolean(
                                seat && activeRoom.adminIds?.includes(seat.uid)
                              )}
                              canKick={canKick}
                              canTakeEmptySeat={
                                isHost
                                  ? !lockedSeatsSet.has(idx)
                                  : !(myAccount.isMuted && !isAdmin)
                              }
                              isLocked={lockedSeatsSet.has(idx)}
                              canToggleLock={isHost}
                              micFrameId={seat ? micFrameByUid[seat.uid] : undefined}
                              micDecorId={effectiveRoomSetup.micDecorId}
                              voiceWaveId={effectiveRoomSetup.voiceWaveId}
                              variant="voice_circle"
                              onTakeSeat={
                                isHost ? () => handleOpenInviteModal() : handleTakeSeat
                              }
                              onKickSeat={handleKickSeat}
                              onToggleLock={handleToggleLockSeat}
                              onTapUser={handleOpenUserActionSheet}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="w-full grid grid-cols-4 gap-y-3 gap-x-2 px-1">
                      {Array.from({ length: activeRoom.maxSeats }, (_, idx) => {
                        const seat = seatByIndex.get(idx);
                        const canKick =
                          Boolean(seat) &&
                          seat?.uid !== myAccount.uid &&
                          isHost;
                        return (
                          <LiveSeatTile
                            key={idx}
                            seatIndex={idx}
                            seat={seat}
                            roomType={activeRoom.roomType}
                            myUid={myAccount.uid}
                            isLocalCameraOn={false}
                            localFacingMode={cameraFacingMode}
                            beansCount={seat ? roomBeansByUid[seat.uid] ?? 0 : 0}
                            networkStatus={seat ? networkStatusByUid[seat.uid] : undefined}
                            isRoomAdmin={Boolean(
                              seat && activeRoom.adminIds?.includes(seat.uid)
                            )}
                            canKick={canKick}
                            canTakeEmptySeat={
                              isHost
                                ? !lockedSeatsSet.has(idx)
                                : !(myAccount.isMuted && !isAdmin)
                            }
                            isLocked={lockedSeatsSet.has(idx)}
                            canToggleLock={isHost}
                            micFrameId={seat ? micFrameByUid[seat.uid] : undefined}
                            micDecorId={effectiveRoomSetup?.micDecorId}
                            voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                            variant="voice_circle"
                            onTakeSeat={
                              isHost ? () => handleOpenInviteModal() : handleTakeSeat
                            }
                            onKickSeat={handleKickSeat}
                            onToggleLock={handleToggleLockSeat}
                            onTapUser={handleOpenUserActionSheet}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* MODE 4: GAMING LIVE (Framed Upper Widescreen Game Screen + Host PiP + Lower Cosmic Chat Stage matching Image 3) */}
              {activeRoom.roomType === 'game_live' && (
                <div className="w-full px-2.5 pt-1 flex flex-col gap-2">
                  <div className="relative w-full aspect-[16/10] sm:aspect-video rounded-2xl overflow-hidden border border-[#C084FC]/70 shadow-[0_0_28px_rgba(168,85,247,0.48)] bg-[#0A051D]">
                    {hostScreenTrack ? (
                      <LiveSeatVideo
                        track={hostScreenTrack}
                        isLocal={isHost}
                        mirror={false}
                        fit="contain"
                      />
                    ) : hasCustomBackdropImage ? (
                      <img
                        src={activeRoom.coverUrl}
                        alt={activeRoom.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className={`w-full h-full ${
                          effectiveRoomSetup?.backdropGradient ||
                          'bg-[radial-gradient(circle_at_55%_40%,rgba(56,189,248,0.25),transparent_60%),radial-gradient(circle_at_30%_75%,rgba(168,85,247,0.38),transparent_62%),linear-gradient(155deg,#0B102E_0%,#140836_55%,#09031C_100%)]'
                        } flex flex-col items-center justify-center p-4 text-center`}
                      >
                        <div className="w-12 h-12 rounded-2xl bg-[#1C1042]/90 border border-[#C084FC]/45 flex items-center justify-center mb-2">
                          <Monitor size={22} className="text-[#E879F9]" />
                        </div>
                        <p className="text-xs font-bold text-white">
                          {isHost ? 'Game Screen Ready' : `${activeRoom.hostName}'s Game Stage`}
                        </p>
                        {isHost && (
                          <button
                            type="button"
                            onClick={handleToggleScreenShare}
                            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED] text-[10.5px] font-bold text-white cursor-pointer shadow-[0_0_16px_rgba(124,58,237,0.6)]"
                          >
                            <Monitor size={12} />
                            <span>Share Game Screen</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Top-Left LIVE + Eye Count + Game Title Badge inside Game Frame */}
                    <div className="absolute top-2 left-2 z-20 inline-flex items-center gap-1.5 max-w-[56%]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E11D48] text-[9.5px] font-extrabold text-white shadow shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        LIVE
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/60 text-[10px] font-bold text-white tabular-nums shrink-0">
                        <Eye size={10} />
                        {formatCompactCount(participantCount)}
                      </span>
                      {effectiveRoomSetup?.selectedGame && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1D0B44]/80 border border-[#C084FC]/45 text-[9.5px] font-bold text-[#E9D5FF] truncate">
                          <Gamepad2 size={10} className="text-[#67E8F9] shrink-0" />
                          <span className="truncate">{effectiveRoomSetup.selectedGame}</span>
                        </span>
                      )}
                    </div>

                    {/* Squad Guest Pills (Top-Right inside Game Frame) */}
                    {activeRoom.maxSeats > 0 && (
                      <div className="absolute top-2 right-2 z-20 flex flex-wrap justify-end gap-1 max-w-[56%]">
                        {Array.from({ length: activeRoom.maxSeats }, (_, idx) => {
                          const seat = seatByIndex.get(idx);
                          const isMe = seat?.uid === myAccount.uid;
                          const isLocked = lockedSeatsSet.has(idx);
                          const seatNet = seat
                            ? networkStatusByUid[seat.uid] ?? seat.networkStatus ?? 'stable'
                            : 'stable';
                          const seatConnecting =
                            Boolean(seat) &&
                            (seatNet === 'connecting' || seatNet === 'weak');
                          return seat ? (
                            <IsolatedGamingSquadPill
                              key={idx}
                              seat={seat}
                              seatIndex={idx}
                              isMe={isMe}
                              seatConnecting={seatConnecting}
                              isHost={isHost}
                              onTapUser={handleOpenUserActionSheet}
                              onKickSeat={handleKickSeat}
                            />
                          ) : isHost ? (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => void handleToggleLockSeat(idx)}
                              title={isLocked ? `Unlock Seat ${idx + 1}` : `Lock Seat ${idx + 1}`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold tabular-nums cursor-pointer ${
                                isLocked
                                  ? 'bg-[#3A0C18]/80 text-[#FDA4AF]'
                                  : 'bg-black/55 text-[#E9D5FF]'
                              }`}
                            >
                              {isLocked ? <Lock size={8} /> : <Unlock size={8} />}
                              <span>{idx + 1}</span>
                            </button>
                          ) : !isLocked ? (
                            <button
                              key={idx}
                              type="button"
                              disabled={myAccount.isMuted && !isAdmin}
                              onClick={() => handleTakeSeat(idx)}
                              title={`Join Seat ${idx + 1}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/60 text-[9.5px] font-bold text-[#E9D5FF] tabular-nums hover:text-[#F4D06F] cursor-pointer disabled:opacity-40"
                            >
                              <Plus size={9} />
                              <span>{idx + 1}</span>
                            </button>
                          ) : null;
                        })}
                      </div>
                    )}

                    {/* Floating Bottom-Left Host Webcam PiP */}
                    <div
                      data-stage-uid={activeRoom.hostUid}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenUserActionSheet(activeRoom.hostUid)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleOpenUserActionSheet(activeRoom.hostUid);
                        }
                      }}
                      aria-label={`Open actions for ${activeRoom.hostName}`}
                      className="absolute bottom-2 left-2 z-20 w-24 h-20 sm:w-28 sm:h-24 rounded-xl overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.88)] bg-[#14072C] cursor-pointer border border-white/20"
                    >
                      {hostVideoTrack ? (
                        <LiveSeatVideo
                          track={hostVideoTrack}
                          isLocal={isHost}
                          mirror={
                            isHost &&
                            (studioSettings.mirrorCamera ?? true) &&
                            cameraFacingMode === 'user'
                          }
                          filterCss={
                            isHost && !usingMediaPipeline
                              ? studioSettings.filterCss
                              : undefined
                          }
                        />
                      ) : isHost && isCameraEnabled && countdownPreviewStream ? (
                        <DirectCountdownStageVideo
                          stream={countdownPreviewStream}
                          mirror={
                            (studioSettings.mirrorCamera ?? true) &&
                            cameraFacingMode === 'user'
                          }
                          filterCss={studioSettings.filterCss}
                        />
                      ) : (
                        <div className="relative w-full h-full flex items-center justify-center bg-[#150633] overflow-hidden">
                          <img
                            src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                            alt=""
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 scale-105"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-[#0D0322]/45"
                          />
                          <IsolatedMicWaveAvatarRing
                            uid={activeRoom.hostUid}
                            micOn={isHostMicOn}
                            voiceWaveId={effectiveRoomSetup?.voiceWaveId}
                            compact
                          >
                            <img
                              src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                              alt={activeRoom.hostName}
                              className="relative z-10 w-12 h-12 rounded-full object-cover ring-1 ring-white/30"
                            />
                          </IsolatedMicWaveAvatarRing>
                        </div>
                      )}
                      {(networkStatusByUid[activeRoom.hostUid] === 'weak' ||
                        networkStatusByUid[activeRoom.hostUid] === 'connecting' ||
                        activeRoom.hostNetworkStatus === 'connecting' ||
                        activeRoom.hostNetworkStatus === 'weak') && (
                        <div className="pointer-events-none absolute inset-0 bg-black/65 flex items-center justify-center">
                          <Loader2 size={14} className="text-[#FBBF24] animate-spin" />
                        </div>
                      )}
                      {isHost && isCameraEnabled && (
                        <button
                          type="button"
                          disabled={flippingCamera}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleFlipCamera();
                          }}
                          aria-label="Flip PiP Camera"
                          className="absolute top-1 right-1 z-20 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                        >
                          <SwitchCamera size={10} />
                        </button>
                      )}
                      <div className="absolute bottom-1 left-1 right-1 px-1.5 py-0.5 rounded-full bg-black/75 flex items-center gap-1">
                        <Crown size={9} className="text-[#F4D06F] shrink-0" />
                        <span className="text-[9px] font-bold text-white truncate">
                          {activeRoom.hostName}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. EXPANDABLE ACTION DRAWERS */}
            {pkModalOpen && isHost && (
              <Suspense fallback={null}>
                <LivePkBattleModal
                  open={pkModalOpen && isHost}
                  activeRoom={activeRoom}
                  rooms={rooms}
                  pkBusy={pkBusy}
                  onClose={() => setPkModalOpen(false)}
                  onChallengePk={handleChallengePk}
                  onRandomPkMatch={handleRandomPkMatch}
                />
              </Suspense>
            )}

            {inviteModalOpen && isHost && (
              <div className="relative z-30 mx-3 mb-2 rounded-3xl bg-white text-[#1E103C] border border-[#EDE9FE] p-3.5 space-y-2.5 max-h-[42vh] overflow-y-auto shadow-[0_-10px_30px_rgba(30,16,60,0.2)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#1E103C] flex items-center gap-1.5">
                    <UserPlus size={14} className="text-[#7C3AED]" />
                    <span>Invite Member to Stage</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setInviteModalOpen(false)}
                    aria-label="Close invite modal"
                    className="w-7 h-7 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-slate-500 flex items-center justify-center cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto">
                  {members
                    .filter(
                      (m) =>
                        m.uid !== myAccount.uid &&
                        m.accountStatus === 'approved'
                    )
                    .slice(0, 16)
                    .map((m) => (
                      <button
                        key={m.uid}
                        type="button"
                        disabled={sendingInvites}
                        onClick={async () => {
                          setSendingInvites(true);
                          try {
                            await handleSendGuestInviteNotification(
                              m.uid,
                              activeRoom.id,
                              activeRoom.title,
                              activeRoom.roomType
                            );
                            setPermissionError(
                              `Live invite sent to ${m.displayName}!`
                            );
                            setInviteModalOpen(false);
                          } finally {
                            setSendingInvites(false);
                          }
                        }}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] hover:border-[#7C3AED] text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={m.profilePicture || '/hiraya-emblem.svg'}
                            alt={m.displayName}
                            className="w-7 h-7 rounded-full object-cover border border-[#DDD6FE] shrink-0"
                          />
                          <span className="text-xs font-bold text-[#1E103C] truncate">
                            {m.displayName}
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#EDE9FE] text-[10px] font-extrabold text-[#6D28D9] shrink-0">
                          Invite
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {activeSheet === 'music' && (
              <div className="relative z-30 mx-3 mb-2 rounded-3xl bg-white text-[#1E103C] border border-[#EDE9FE] p-3.5 space-y-2.5 shadow-[0_-10px_30px_rgba(30,16,60,0.2)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#1E103C] flex items-center gap-1.5">
                    <Music size={14} className="text-[#7C3AED]" />
                    <span>Room Ambient Music</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSheet(null)}
                    className="w-7 h-7 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-slate-500 flex items-center justify-center cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {LIVE_AMBIENT_TRACKS.map((track) => {
                    const playing = activeMusicId === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => handleToggleAmbientTrack(track.id)}
                        className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                          playing
                            ? 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA] border-[#7C3AED] text-white'
                            : 'bg-[#FAF8FE] border-[#EDE9FE] text-[#1E103C] hover:border-[#C084FC]'
                        }`}
                      >
                        {playing ? '❚❚ ' : '▶ '}
                        {track.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSheet === 'effects' && (
              <div className="relative z-30 mx-3 mb-2 rounded-3xl bg-white text-[#1E103C] border border-[#EDE9FE] p-3.5 space-y-2.5 max-h-[42vh] overflow-y-auto shadow-[0_-10px_30px_rgba(30,16,60,0.2)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#1E103C] flex items-center gap-1.5">
                    <Wand2 size={14} className="text-[#7C3AED]" />
                    <span>Stage Filters &amp; Effects</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSheet(null)}
                    className="w-7 h-7 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-slate-500 flex items-center justify-center cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_FILTER_PRESETS.map((flt) => {
                    const active =
                      (studioSettings.colorFilter?.id ?? studioSettings.filterId) ===
                      flt.id;
                    return (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => {
                          const intensity = flt.id === 'none' ? 0 : 75;
                          const resolved = resolveColorFilterPreset({
                            id: flt.id,
                            intensity,
                          });
                          setStudioSettings((prev) => ({
                            ...prev,
                            filterId: resolved.preset.id,
                            filterCss: resolved.preset.cssPreview,
                            colorFilter: { id: flt.id, intensity },
                          }));
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border cursor-pointer ${
                          active
                            ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                            : 'bg-[#FAF8FE] border-[#EDE9FE] text-slate-600'
                        }`}
                      >
                        {flt.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STAGE_EFFECTS.map((ef) => (
                    <button
                      key={ef.id}
                      type="button"
                      onClick={() => {
                        const mappedId =
                          ef.id === 'hearts'
                            ? 'floating_hearts'
                            : ef.id === 'sparkle'
                              ? 'sparkles'
                              : ef.id === 'crown'
                                ? 'magical_particles'
                                : 'none';
                        setStudioSettings((prev) => ({
                          ...prev,
                          effectId: ef.id,
                          effectConfig: {
                            enabled: ef.id !== 'none',
                            id: mappedId,
                            intensity: prev.effectConfig?.intensity ?? 60,
                          },
                        }));
                      }}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border cursor-pointer ${
                        studioSettings.effectId === ef.id
                          ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                          : 'bg-[#FAF8FE] border-[#EDE9FE] text-slate-600'
                      }`}
                    >
                      {ef.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STAGE_STICKERS.map((st) => {
                    const stickerMapId =
                      st.id === 'crown'
                        ? 'royal_crown'
                        : st.id === 'star'
                          ? 'halo_ring'
                          : st.id === 'love'
                            ? 'bunny_ears'
                            : st.id === 'fire'
                              ? 'fox_ears'
                              : null;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          setStudioSettings((prev) => ({
                            ...prev,
                            stickerBadge: st.badge,
                            stickerConfig: {
                              enabled: Boolean(stickerMapId),
                              id: stickerMapId,
                              intensity: prev.stickerConfig?.intensity ?? 85,
                            },
                          }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border cursor-pointer ${
                          studioSettings.stickerBadge === st.badge
                            ? 'bg-[#F3EEFF] border-[#7C3AED] text-[#6D28D9]'
                            : 'bg-[#FAF8FE] border-[#EDE9FE] text-slate-600'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSheet === 'guests' && (
              <div className="relative z-30 mx-3 mb-2 rounded-3xl bg-white text-[#1E103C] border border-[#EDE9FE] p-3.5 space-y-2.5 max-h-[44vh] overflow-y-auto shadow-[0_-10px_30px_rgba(30,16,60,0.2)]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[#1E103C] flex items-center gap-1.5">
                    <Users size={14} className="text-[#7C3AED]" />
                    <span>Stage Slots ({seats.length}/{activeRoom.maxSeats} occupied)</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSheet(null)}
                    className="w-7 h-7 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-slate-500 flex items-center justify-center cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>

                {isHost && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F3EEFF] border border-[#DDD6FE]">
                    <span className="text-[11px] font-bold text-[#1E103C]">
                      Guest Slot Capacity
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={
                          updatingSeatCount ||
                          (usesUnifiedLiveChrome
                            ? activeRoom.maxSeats <= MULTI_GUEST_STEP_SEATS[0]
                            : activeRoom.maxSeats <=
                              (activeRoom.roomType === 'standard_live' ||
                              activeRoom.roomType === 'game_live'
                                ? 0
                                : 3))
                        }
                        onClick={() => {
                          if (usesUnifiedLiveChrome) {
                            const prev = [...MULTI_GUEST_STEP_SEATS]
                              .reverse()
                              .find((s) => s < activeRoom.maxSeats);
                            handleAdjustSeatCount(
                              prev ?? MULTI_GUEST_STEP_SEATS[0]
                            );
                          } else {
                            handleAdjustSeatCount(activeRoom.maxSeats - 1);
                          }
                        }}
                        className="w-6 h-6 rounded-full bg-white border border-[#DDD6FE] text-[#6D28D9] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <Minus size={11} />
                      </button>
                      <span className="text-xs font-extrabold text-[#6D28D9] tabular-nums">
                        {activeRoom.maxSeats}
                      </span>
                      <button
                        type="button"
                        disabled={
                          updatingSeatCount ||
                          (usesUnifiedLiveChrome
                            ? activeRoom.maxSeats >=
                              MULTI_GUEST_STEP_SEATS[
                                MULTI_GUEST_STEP_SEATS.length - 1
                              ]
                            : activeRoom.maxSeats >=
                              (MODE_META[activeRoom.roomType]?.maxAllowed ??
                                MAX_SEATS_LIMIT))
                        }
                        onClick={() => {
                          if (usesUnifiedLiveChrome) {
                            const next = MULTI_GUEST_STEP_SEATS.find(
                              (s) => s > activeRoom.maxSeats
                            );
                            handleAdjustSeatCount(
                              next ??
                                MULTI_GUEST_STEP_SEATS[
                                  MULTI_GUEST_STEP_SEATS.length - 1
                                ]
                            );
                          } else {
                            handleAdjustSeatCount(activeRoom.maxSeats + 1);
                          }
                        }}
                        className="w-6 h-6 rounded-full bg-[#7C3AED] text-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  {Array.from({ length: activeRoom.maxSeats }, (_, idx) => {
                    const seat = seatByIndex.get(idx);
                    const locked = lockedSeatsSet.has(idx);
                    return (
                      <div
                        key={idx}
                        className="px-2.5 py-2 rounded-xl bg-[#FAF8FE] border border-[#EDE9FE] flex items-center justify-between gap-1.5"
                      >
                        <span className="text-[11px] font-semibold text-[#1E103C] truncate">
                          {seat
                            ? `${idx + 1}. ${seat.displayName}`
                            : locked
                            ? `${idx + 1}. Locked`
                            : `${idx + 1}. Open`}
                        </span>
                        {isHost ? (
                          seat ? (
                            <button
                              type="button"
                              onClick={() => handleKickSeat(idx)}
                              className="text-[10px] font-bold text-rose-600 cursor-pointer"
                            >
                              Remove
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={updatingLock}
                              onClick={() => void handleToggleLockSeat(idx)}
                              className={`text-[10px] font-bold cursor-pointer ${
                                locked ? 'text-emerald-600' : 'text-[#6D28D9]'
                              }`}
                            >
                              {locked ? 'Unlock' : 'Lock'}
                            </button>
                          )
                        ) : !seat && !locked ? (
                          <button
                            type="button"
                            disabled={myAccount.isMuted && !isAdmin}
                            onClick={() => {
                              setActiveSheet(null);
                              void handleTakeSeat(idx);
                            }}
                            className="text-[10px] font-bold text-[#6D28D9] cursor-pointer"
                          >
                            Join
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSheet === 'more' && (
              <div className="relative z-30 mx-3 mb-2 rounded-3xl bg-white text-[#1E103C] border border-[#EDE9FE] p-3.5 space-y-2.5 shadow-[0_-10px_30px_rgba(30,16,60,0.2)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#1E103C]">
                    Live Tools &amp; Controls
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSheet(null)}
                    className="w-7 h-7 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-slate-500 flex items-center justify-center cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  {(isHost || mySeat) && isCameraCapableRoom(activeRoom.roomType) && (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleCamera}
                        className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                      >
                        {isCameraEnabled ? <Video size={16} className="text-[#7C3AED]" /> : <VideoOff size={16} className="text-rose-500" />}
                        <span>{isCameraEnabled ? 'Cam On' : 'Cam Off'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={flippingCamera}
                        onClick={handleFlipCamera}
                        className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <SwitchCamera size={16} className="text-[#6D28D9]" />
                        <span>Flip Cam</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveSheet('effects')}
                    className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Wand2 size={16} className="text-[#6D28D9]" />
                    <span>Effects</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSheet('music')}
                    className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Music size={16} className="text-[#6D28D9]" />
                    <span>Music</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSheet('guests')}
                    className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Users size={16} className="text-[#6D28D9]" />
                    <span>Guests</span>
                  </button>

                  {isHost && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSheet(null);
                          setInviteModalOpen(true);
                        }}
                        className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <UserPlus size={16} className="text-[#6D28D9]" />
                        <span>Invite</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSheet(null);
                          setPkModalOpen(true);
                        }}
                        className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <Swords size={16} className="text-[#6D28D9]" />
                        <span>PK Battle</span>
                      </button>
                    </>
                  )}

                  {activeRoom.roomType === 'game_live' && isHost && (
                    <button
                      type="button"
                      onClick={() => void handleToggleScreenShare()}
                      className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                    >
                      {isScreenSharing ? <MonitorOff size={16} className="text-rose-500" /> : <Monitor size={16} className="text-[#6D28D9]" />}
                      <span>{isScreenSharing ? 'Stop Share' : 'Share Screen'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      onMinimize();
                    }}
                    className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] text-[#1E103C] font-semibold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Minimize2 size={16} className="text-[#6D28D9]" />
                    <span>Minimize</span>
                  </button>
                </div>
              </div>
            )}

            {activeSheet === 'ranking' && (
              <div className="relative z-30 mx-3 mb-2 rounded-3xl bg-white text-[#1E103C] border border-[#EDE9FE] p-3.5 space-y-2.5 max-h-[42vh] overflow-y-auto shadow-[0_-10px_30px_rgba(30,16,60,0.2)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#1E103C] flex items-center gap-1.5">
                    <Flame size={14} className="text-[#7C3AED]" />
                    <span>HIRAYA Hourly Ranking</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSheet(null)}
                    className="w-7 h-7 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-slate-500 flex items-center justify-center cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="space-y-1.5">
                  {[...rooms]
                    .sort((a, b) => (b.diamondScore ?? 0) - (a.diamondScore ?? 0))
                    .slice(0, 5)
                    .map((r, rankIdx) => (
                      <div
                        key={r.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border ${
                          r.id === activeRoom.id
                            ? 'bg-[#F3EEFF] border-[#7C3AED]'
                            : 'bg-[#FAF8FE] border-[#EDE9FE]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-extrabold text-[#6D28D9] w-4">
                            #{rankIdx + 1}
                          </span>
                          <img
                            src={r.hostAvatar || '/hiraya-emblem.svg'}
                            alt={r.hostName}
                            className="w-7 h-7 rounded-full object-cover border border-[#DDD6FE]"
                          />
                          <span className="text-xs font-bold text-[#1E103C] truncate">
                            {r.hostName}
                          </span>
                        </div>
                        <span className="text-[11px] font-extrabold text-[#6D28D9] tabular-nums">
                          {(r.diamondScore ?? 0).toLocaleString()} 💎
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {giftDrawerOpen && (
              <div className="relative z-30 mx-3 mb-2 rounded-3xl bg-white text-[#1E103C] border border-[#EDE9FE] p-3.5 space-y-2.5 max-h-[46vh] overflow-y-auto shadow-[0_-10px_30px_rgba(30,16,60,0.2)]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Gift size={15} className="text-[#7C3AED]" />
                    <span className="text-xs font-extrabold text-[#1E103C]">
                      Send Virtual Gift
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F3EEFF] text-[10.5px] font-extrabold text-[#6D28D9] tabular-nums">
                      {(wallet?.diamondBalance ?? 0).toLocaleString()} 💎
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {onNavigateWallet && (
                      <button
                        type="button"
                        onClick={onNavigateWallet}
                        className="px-2.5 py-1 rounded-full bg-[#7C3AED] text-[10.5px] font-extrabold text-white cursor-pointer"
                      >
                        Recharge
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setGiftDrawerOpen(false)}
                      aria-label="Close gift drawer"
                      className="w-7 h-7 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-slate-500 flex items-center justify-center cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>

                {giftRecipientCandidates.length > 0 ? (
                  <>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-semibold text-slate-500">Send to:</span>
                      <select
                        value={
                          giftRecipientCandidates.some((c) => c.uid === giftReceiverUid)
                            ? giftReceiverUid
                            : giftRecipientCandidates[0]?.uid
                        }
                        onChange={(e) => setGiftReceiverUid(e.target.value)}
                        className="px-2.5 py-1 rounded-xl bg-[#FAF8FE] border border-[#DDD6FE] text-xs font-bold text-[#1E103C]"
                      >
                        {giftRecipientCandidates.map((c) => (
                          <option key={c.uid} value={c.uid}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {DEFAULT_VIRTUAL_GIFTS.map((gift) => (
                        <button
                          key={gift.id}
                          type="button"
                          disabled={sendingGift}
                          onClick={() => void handleSendGift(gift)}
                          className="p-2.5 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE] hover:border-[#7C3AED] hover:bg-[#F3EEFF] flex flex-col items-center gap-1 text-center cursor-pointer disabled:opacity-50 transition-colors touch-manipulation"
                        >
                          <span className="text-xl">{gift.icon}</span>
                          <span className="text-[10.5px] font-bold text-[#1E103C] truncate w-full">
                            {gift.name}
                          </span>
                          <span className="text-[10px] font-extrabold text-[#6D28D9] tabular-nums">
                            {gift.diamonds} 💎
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-600 tabular-nums">
                            +{gift.creatorShare} <BeanIcon size={9} />
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Invite a guest or wait for viewers to join to send gifts.
                  </p>
                )}
              </div>
            )}

            {/* 5. LOWER OVERLAY: UNIFIED LIVE TOOLBAR ACROSS ALL 6 MODES */}
            <ActualLiveChatAndToolbar
              room={activeRoom}
              isHost={isHost}
              isSeatedGuest={Boolean(mySeat)}
              canRequestPrivate={Boolean(
                activeRoom.accessMode === 'private' &&
                  activeRoom.maxSeats > 0 &&
                  !(myAccount.isMuted && !isAdmin)
              )}
              hasPendingSeatRequest={hasPendingSeatRequest}
              isSpeakerMuted={isSpeakerMuted}
              messages={mergedMessages}
              members={members}
              viewers={roomViewers}
              rankingBadgesByUid={rankingBadgesByUid}
              recentGiftToasts={recentGiftToasts}
              floatingGiftBanner={floatingGiftBanner}
              giftCountBadge={giftCountBadge}
              liveTimer={liveTimerDisplay}
              liveMusic={displayedLiveMusic}
              composerCommand={composerCommand}
              isMicEnabled={isMicEnabled}
              emojiPickerOpen={emojiPickerOpen}
              quickReactions={QUICK_REACTIONS}
              events={events}
              onTapEventBanner={handleTapEventBanner}
              onChatInputFocus={handleChatInputFocus}
              onChatInputBlur={handleChatInputBlur}
              onToggleEmojiPicker={handleToggleEmojiPicker}
              onSendChatText={handleSendRoomChatText}
              onOpenThreeLineMenu={handleOpenThreeLineMenu}
              onOpenSelfControl={handleOpenSelfControlSheet}
              onOpenGuestsSheet={handleOpenGuestsSheet}
              onOpenSeatAdjust={isHost ? handleOpenSeatAdjustSheet : undefined}
              onOpenPkModal={isHost ? handleOpenPkModalSheet : undefined}
              onJoinOpenSeat={handleQuickTakeSeat}
              onOpenTimerMenu={isHost ? handleOpenTimerMenu : undefined}
              onDismissFinishedTimer={isHost ? handleClearLiveTimer : undefined}
              onAutoFinishTimer={handleAutoFinishLiveTimer}
              onTapMusic={isHost ? handleOpenMusicMenu : undefined}
              onOpenGiftDrawer={handleToggleGiftDrawer}
              onTapHeart={handleSendHeartTap}
              onRequestPrivateSeat={handleRequestPrivateSeatFromToolbar}
              onStepDownSeat={handleStepDownSeat}
              onTapChatUser={handleOpenUserActionSheet}
            />
            </div>

            {/* 6. ACTUAL LIVE SHEETS & DIALOGS */}
            {threeLineMenuOpen && (
              <Suspense fallback={null}>
                <ThreeLineMenuSheet
                  open={threeLineMenuOpen}
                  initialTab={threeLineMenuTab}
                  room={activeRoom}
                  myAccount={myAccount}
                  isHost={isHost}
                  isSeatedGuest={Boolean(mySeat)}
                  isMutedAccount={Boolean(myAccount.isMuted && !isAdmin)}
                  isCameraCapable={isCameraCapableRoom(activeRoom.roomType)}
                  isMicEnabled={isMicEnabled}
                  isCameraEnabled={isCameraEnabled}
                  flippingCamera={flippingCamera}
                  isSpeakerMuted={isSpeakerMuted}
                  audioPlaybackBlocked={audioPlaybackBlocked}
                  seats={seats}
                  seatRequests={seatRequests}
                  viewers={roomViewers}
                  members={members}
                  togglingAdminUid={togglingAdminUid}
                  lockedSeatsSet={lockedSeatsSet}
                  updatingSeatCount={updatingSeatCount}
                  updatingLock={updatingLock}
                  viewerCount={effectiveViewerCount}
                  heartCount={Math.max(
                    (activeRoom.heartCount ?? 0) + liveRoomVolatileStore.getUnflushedHearts(),
                    liveRoomVolatileStore.getHeartTapCount()
                  )}
                  studioSettings={studioSettings}
                  beforeAfterMode={beforeAfterMode}
                  activeMusicId={activeMusicId}
                  uploadingCustomBg={uploadingCustomBg}
                  onClose={() => {
                    setThreeLineMenuOpen(false);
                    setThreeLineMenuTab('hub');
                  }}
                  onToggleMic={handleToggleMic}
                  onToggleCamera={handleToggleCamera}
                  onFlipCamera={handleFlipCamera}
                  onToggleSpeaker={() => setIsSpeakerMuted((m) => !m)}
                  onEnableAudioPlayback={handleEnableAudioPlayback}
                  onShareRoom={() => void handleShareRoom()}
                  onChangeStudioSettings={handleUpdateLiveStudioSettings}
                  onChangeBeforeAfterMode={setBeforeAfterMode}
                  onUploadCustomBackground={handleUploadCustomBackground}
                  onRemoveCustomBackground={handleRemoveCustomBackground}
                  onAdjustMaxSeats={handleAdjustSeatCount}
                  onApproveSeatRequest={handleApproveSeatRequest}
                  onKickSeat={handleKickSeat}
                  onToggleLockSeat={handleToggleLockSeat}
                  onTakeEmptySeat={handleTakeSeat}
                  onRequestPrivateSeat={() =>
                    openJoinPromptForRoom(activeRoom, 'private_request')
                  }
                  onToggleRoomAdmin={handleToggleRoomAdmin}
                  onUpdateRoomDetails={handleUpdateRoomDetails}
                  onToggleAmbientTrack={handleToggleAmbientTrack}
                  onOpenInviteModal={handleOpenInviteModal}
                  onOpenPkModal={handleOpenPkModalSheet}
                  onMinimize={onMinimize}
                  liveTimer={liveTimerDisplay}
                  onStartTimer={handleStartLiveTimer}
                  onPauseResumeTimer={handlePauseResumeLiveTimer}
                  onClearTimer={handleClearLiveTimer}
                  phoneMusic={phoneMusic}
                  onPickPhoneMusicFiles={handlePickPhoneMusicFiles}
                  onPlayPhoneMusicTrack={handlePlayPhoneMusicTrack}
                  onTogglePhoneMusicPlayPause={handleTogglePhoneMusicPlayPause}
                  onNextPhoneMusicTrack={handleNextPhoneMusicTrack}
                  onPrevPhoneMusicTrack={handlePrevPhoneMusicTrack}
                  onSeekPhoneMusic={handleSeekPhoneMusic}
                  onChangePhoneMusicVolume={handleChangePhoneMusicVolume}
                  onTogglePhoneMusicLoop={handleTogglePhoneMusicLoop}
                  onRemovePhoneMusicTrack={handleRemovePhoneMusicTrack}
                  onStopPhoneMusic={handleStopPhoneMusic}
                  onTogglePhoneMusicMonitor={handleTogglePhoneMusicMonitorMuted}
                  canControlYouTube={canControlYouTube}
                  activeYouTubeVideo={activeYouTubeVideo}
                  onSelectYouTubeVideo={handleSelectYouTubeVideo}
                  onStopYouTubeVideo={handleStopYouTubeVideo}
                  onOpenSelfControl={handleOpenSelfControlSheet}
                />
              </Suspense>
            )}

            {viewerModalOpen && (
              <Suspense fallback={null}>
                <ViewerListAndProfileModal
                  open={viewerModalOpen}
                  initialProfileUid={viewerProfileUid}
                  room={activeRoom}
                  myAccount={myAccount}
                  viewers={roomViewers}
                  viewersLoading={viewersLoading}
                  viewersError={viewersError}
                  seats={seats}
                  members={members}
                  follows={follows}
                  giftTransactions={giftTransactions}
                  rankingBadgesByUid={rankingBadgesByUid}
                  livekitViewerUids={livekitViewerUids}
                  onClose={() => {
                    setViewerModalOpen(false);
                    setViewerProfileUid(null);
                  }}
                  onStartDirectMessage={onStartDirectMessage}
                  onOpenGiftToUser={(uid) => {
                    setGiftReceiverUid(uid);
                    closeLiveOverlays('gift');
                    setGiftDrawerOpen(true);
                  }}
                  onFollowNotification={(name, nowFollowing) =>
                    setPermissionError(
                      nowFollowing ? `Following ${name}!` : `Unfollowed ${name}.`
                    )
                  }
                  onOpenInviteModal={() => {
                    setViewerModalOpen(false);
                    handleOpenInviteModal();
                  }}
                  onKickSeat={handleKickSeat}
                  onAdjustMaxSeats={handleAdjustSeatCount}
                  onUpdateRoomDetails={handleUpdateRoomDetails}
                />
              </Suspense>
            )}

            {rankingSheetOpen && (
              <Suspense fallback={null}>
                <LiveRankingSheet
                  open={rankingSheetOpen}
                  initialTab={rankingSheetTab}
                  initialPeriod={rankingSheetPeriod}
                  activeRoom={activeRoom}
                  rooms={rooms}
                  members={members}
                  giftTransactions={giftTransactions}
                  myAccount={myAccount}
                  onClose={() => setRankingSheetOpen(false)}
                  onTabChange={setRankingSheetTab}
                  onPeriodChange={setRankingSheetPeriod}
                  onOpenGiftToHost={() => {
                    setRankingSheetOpen(false);
                    setGiftReceiverUid(activeRoom.hostUid);
                    closeLiveOverlays('gift');
                    setGiftDrawerOpen(true);
                  }}
                  onSendHeartReaction={handleSendHeartTap}
                  onTapUserProfile={(uid) => {
                    setRankingSheetOpen(false);
                    handleTapUserProfile(uid);
                  }}
                  onJoinHostRoom={(roomId) => {
                    const target = rooms.find((r) => r.id === roomId);
                    if (target) {
                      setRankingSheetOpen(false);
                      void enterLiveRoom(target);
                    }
                  }}
                />
              </Suspense>
            )}

            {tasksSheetOpen && (
              <Suspense fallback={null}>
                <LiveTasksShowdownSheet
                  open={tasksSheetOpen}
                  room={activeRoom}
                  rooms={rooms}
                  members={members}
                  seats={seats}
                  giftTransactions={giftTransactions}
                  heartCount={
                    (dailyTaskDoc?.heartCount ?? 0) +
                    liveRoomVolatileStore.getUnflushedHearts()
                  }
                  dailyTaskDoc={dailyTaskDoc}
                  myAccount={myAccount}
                  isSeatedGuest={Boolean(mySeat)}
                  isHost={isHost}
                  onClose={() => setTasksSheetOpen(false)}
                  onOpenGiftDrawer={() => {
                    setTasksSheetOpen(false);
                    closeLiveOverlays('gift');
                    setGiftDrawerOpen(true);
                  }}
                  onSendHeartTap={handleSendHeartTap}
                  onJoinOpenSeat={() => {
                    setTasksSheetOpen(false);
                    handleQuickTakeSeat();
                  }}
                  onTapUserProfile={(uid) => {
                    setTasksSheetOpen(false);
                    handleTapUserProfile(uid);
                  }}
                />
              </Suspense>
            )}

            <LiveGuestActionSheet
              open={Boolean(guestActionTarget)}
              target={guestActionTarget}
              myAccount={myAccount}
              wallet={wallet}
              isHostViewer={isHost}
              isFollowingTarget={Boolean(
                guestActionTarget &&
                  follows.some(
                    (f) =>
                      f.followerUid === myAccount.uid &&
                      f.targetUid === guestActionTarget.uid
                  )
              )}
              followBusy={followingBusy}
              sendingGift={sendingGift}
              onClose={() => setGuestActionTargetUid(null)}
              onOpenInfoProfile={(uid) => {
                setGuestActionTargetUid(null);
                handleTapUserProfile(uid);
              }}
              onMentionInChat={handleMentionInChat}
              onToggleFollow={(uid, name, currentlyFollowing) => {
                if (followingBusy) return;
                setFollowingBusy(true);
                void toggleFollowUser(myAccount, uid, currentlyFollowing)
                  .then(() => {
                    setPermissionError(
                      !currentlyFollowing
                        ? `Following ${name}!`
                        : `Unfollowed ${name}.`
                    );
                  })
                  .catch((err) => {
                    setPermissionError(
                      err instanceof Error ? err.message : 'Unable to update follow.'
                    );
                  })
                  .finally(() => setFollowingBusy(false));
              }}
              onSendLikeBurst={() => handleSendHeartTap()}
              onSendGiftToTarget={(targetUid, _name, gift, qty) =>
                void handleSendGift(gift, targetUid, qty)
              }
              onSendSeatSticker={handleSendSeatSticker}
              onSendSeatAnimation={(targetUid, targetName, anim, qty) =>
                void handleSendSeatAnimation(targetUid, targetName, anim, qty)
              }
              onKickSeat={isHost ? handleKickSeat : undefined}
              onToggleRoomAdmin={
                isHost ? (uid) => void handleToggleRoomAdmin(uid) : undefined
              }
              onNavigateWallet={onNavigateWallet}
            />

            <LiveSelfControlSheet
              open={selfControlOpen}
              isHost={isHost}
              isSeatedGuest={Boolean(mySeat)}
              isCameraCapable={isCameraCapableRoom(activeRoom.roomType)}
              isMicEnabled={isMicEnabled}
              isCameraEnabled={isCameraEnabled}
              occupiedCount={seats.length}
              maxSeats={activeRoom.maxSeats}
              sessionStartedAtMs={sessionStartedAtMs}
              selectedFrameId={micFrameByUid[myAccount.uid] ?? (isHost ? 'hiraya_wings' : 'none')}
              onClose={() => setSelfControlOpen(false)}
              onToggleMic={() => void handleToggleMic()}
              onOpenMixer={() => {
                setSelfControlOpen(false);
                closeLiveOverlays('threeLine');
                setThreeLineMenuTab('music');
                setThreeLineMenuOpen(true);
              }}
              onToggleCamera={() => void handleToggleCamera()}
              onDisconnectSeatOrLive={() => {
                setSelfControlOpen(false);
                if (isHost) {
                  setEndLiveConfirmOpen(true);
                } else {
                  handleStepDownSeat();
                }
              }}
              onSelectMicFrame={handleSelectMicFrame}
              onOpenSeatAdjust={isHost ? handleOpenSeatAdjustSheet : undefined}
            />

            <LiveStickersSheet
              open={stickersSheetOpen}
              onClose={() => setStickersSheetOpen(false)}
              onPickSticker={(sticker) => {
                const targetUid =
                  isHost || mySeat ? myAccount.uid : activeRoom.hostUid;
                const targetName =
                  isHost || mySeat ? myAccount.displayName : activeRoom.hostName;
                handleSendSeatSticker(targetUid, targetName, sticker);
              }}
            />

            {activeEventInfo && (() => {
              const ev = activeEventInfo.event;
              const imgs = Array.from(
                new Set(
                  [...(ev.bannerUrls ?? []), ...(ev.bannerUrl ? [ev.bannerUrl] : [])]
                    .map((u) => u.trim())
                    .filter(Boolean)
                )
              );
              const safeSlide =
                imgs.length > 0
                  ? ((activeEventInfo.slideIdx % imgs.length) + imgs.length) % imgs.length
                  : 0;
              const activeEventsList = events.filter((item) => item.active !== false);

              return (
                <div
                  className="fixed inset-0 z-[72] bg-black/68 flex items-end sm:items-center justify-center p-0 sm:p-4"
                  onClick={() => setActiveEventInfo(null)}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${ev.title} event info`}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#140730] text-[#F7F2FF] border border-[#6D28D9]/55 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
                  >
                    {imgs.length > 0 && (
                      <div className="relative w-full aspect-[16/9] bg-[#0B021C] overflow-hidden">
                        <img
                          src={imgs[safeSlide]}
                          alt={ev.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#140730] to-transparent" />
                        {imgs.length > 1 && (
                          <>
                            <button
                              type="button"
                              aria-label="Previous banner"
                              onClick={() =>
                                setActiveEventInfo({
                                  event: ev,
                                  slideIdx:
                                    (safeSlide - 1 + imgs.length) % imgs.length,
                                })
                              }
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                            >
                              <ChevronLeft size={16} />
                            </button>
                            <button
                              type="button"
                              aria-label="Next banner"
                              onClick={() =>
                                setActiveEventInfo({
                                  event: ev,
                                  slideIdx: (safeSlide + 1) % imgs.length,
                                })
                              }
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                            >
                              <ChevronRight size={16} />
                            </button>
                            <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5">
                              {imgs.map((_, dotIdx) => (
                                <button
                                  key={dotIdx}
                                  type="button"
                                  aria-label={`Banner slide ${dotIdx + 1}`}
                                  onClick={() =>
                                    setActiveEventInfo({
                                      event: ev,
                                      slideIdx: dotIdx,
                                    })
                                  }
                                  className={`h-1.5 rounded-full transition-[width,background-color] cursor-pointer ${
                                    dotIdx === safeSlide
                                      ? 'w-5 bg-[#F4D06F]'
                                      : 'w-1.5 bg-white/45'
                                  }`}
                                />
                              ))}
                            </div>
                          </>
                        )}
                        <button
                          type="button"
                          aria-label="Close event info"
                          onClick={() => setActiveEventInfo(null)}
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    )}

                    <div className="p-4 sm:p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-full bg-[#3A1772] text-[10px] font-extrabold uppercase tracking-wider text-[#F4D06F]">
                              {ev.badge || 'Event'}
                            </span>
                            {ev.endsAtLabel && (
                              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-[#E9D5FF]">
                                Ends in {ev.endsAtLabel}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-extrabold text-white leading-snug">
                            {ev.title}
                          </h3>
                        </div>
                        {imgs.length === 0 && (
                          <button
                            type="button"
                            aria-label="Close event info"
                            onClick={() => setActiveEventInfo(null)}
                            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <X size={15} />
                          </button>
                        )}
                      </div>

                      {ev.subtitle && (
                        <p className="text-xs text-[#DDD4F0] leading-relaxed">
                          {ev.subtitle}
                        </p>
                      )}

                      {ev.rewardHighlight && (
                        <div className="rounded-2xl bg-[#1E0C45] border border-[#F4D06F]/30 px-3 py-2.5 flex items-center gap-2">
                          <Sparkles size={15} className="text-[#F4D06F] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#F4D06F]">
                              Event Reward
                            </p>
                            <p className="text-xs font-bold text-[#6EE7B7]">
                              {ev.rewardHighlight}
                            </p>
                          </div>
                        </div>
                      )}

                      {activeEventsList.length > 1 && (
                        <div className="pt-1 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          {activeEventsList.map((other) => (
                            <button
                              key={other.id}
                              type="button"
                              onClick={() =>
                                setActiveEventInfo({ event: other, slideIdx: 0 })
                              }
                              className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer transition-colors ${
                                other.id === ev.id
                                  ? 'bg-[#F4D06F] text-[#1A0836]'
                                  : 'bg-white/10 text-[#E9D5FF] hover:bg-white/20'
                              }`}
                            >
                              {other.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {goLiveCountdown !== null && (
              <div
                role="status"
                aria-live="assertive"
                aria-label={`Starting live in ${goLiveCountdown}`}
                className="pointer-events-none absolute inset-0 z-[95] flex flex-col items-center justify-center bg-black/35 backdrop-blur-[2px]"
              >
                <div
                  key={goLiveCountdown}
                  className="hiraya-countdown-pop flex flex-col items-center justify-center text-center select-none"
                >
                  <span className="font-display text-[136px] sm:text-[180px] leading-none font-black tabular-nums text-white drop-shadow-[0_12px_42px_rgba(124,58,237,0.92)]">
                    {goLiveCountdown}
                  </span>
                  <span className="mt-2 px-4 py-1 rounded-full bg-black/55 text-xs sm:text-sm font-bold tracking-wider uppercase text-[#FDE68A]">
                    Starting Live
                  </span>
                </div>
              </div>
            )}

          </div>
        </section>
      )}

      {/* Setup / Connecting Screen when no activeRoom is open */}
      {isStageVisible && !activeRoom && (
        (joiningRoomId || initialJoinRoomId) ? (
          <section className="fixed inset-0 z-50 bg-[#080217]/88 flex items-center justify-center px-6">
            <div className="rounded-3xl bg-white border border-[#EDE9FE] px-6 py-5 flex items-center gap-3 text-sm font-extrabold text-[#1E103C] shadow-[0_18px_40px_rgba(30,16,60,0.22)]">
              <Loader2 size={18} className="animate-spin text-[#7C3AED]" />
              <span>Connecting to Live Stage...</span>
            </div>
          </section>
        ) : (
          <Suspense
            fallback={
              <section className="fixed inset-0 z-50 bg-[#0A031C] flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-cyan-400" />
              </section>
            }
          >
            <LiveSetupStudio
              myAccount={myAccount}
              wallet={wallet}
              events={events}
              members={members}
              notifications={notifications}
              isAdmin={isAdmin}
              roomType={newRoomType}
              onChangeRoomType={(nextType) => {
                setNewRoomType(nextType);
                if (nextType === 'multi_guest' || nextType === 'voice') {
                  setNewRoomMaxSeats((cur) =>
                    (MULTI_GUEST_STEP_SEATS as readonly number[]).includes(cur)
                      ? cur
                      : MODE_META[nextType].defaultSeats
                  );
                } else {
                  setNewRoomMaxSeats(MODE_META[nextType].defaultSeats);
                }
              }}
              roomTitle={newRoomTitle}
              onChangeRoomTitle={setNewRoomTitle}
              roomCategory={newRoomCategory}
              onChangeRoomCategory={setNewRoomCategory}
              roomEventTitle={newRoomEventTitle}
              onChangeRoomEventTitle={setNewRoomEventTitle}
              roomCoverUrl={newRoomCoverUrl}
              onChangeRoomCoverUrl={setNewRoomCoverUrl}
              onUploadCoverFile={handleUploadCoverFile}
              uploadingCover={uploadingCover}
              maxSeats={newRoomMaxSeats}
              maxAllowedSeats={MODE_META[newRoomType].maxAllowed}
              onChangeMaxSeats={setNewRoomMaxSeats}
              accessMode={liveAccessMode}
              onChangeAccessMode={(mode) => {
                setLiveAccessMode(mode);
                setStudioSettings((prev) => ({ ...prev, accessMode: mode }));
              }}
              restricted={newRoomRestricted}
              onChangeRestricted={setNewRoomRestricted}
              previewVideoRef={previewVideoRef}
              previewStream={previewStream}
              previewCamOn={previewCamOn}
              onTogglePreviewCam={() => setPreviewCamOn((v) => !v)}
              previewFacingMode={previewFacingMode}
              onFlipPreviewCamera={() =>
                setPreviewFacingMode((m) => (m === 'user' ? 'environment' : 'user'))
              }
              previewMicLevel={0}
              previewError={previewError}
              onRetryPreview={() => setPreviewRetryNonce((n) => n + 1)}
              gameScreenStream={gameScreenStream}
              gameScreenError={gameScreenError}
              canCaptureScreen={canCaptureScreen}
              onRequestGameScreen={handleRequestGameScreen}
              onStopGameScreen={stopGameScreenPreview}
              invitedGuestUids={invitedGuestUids}
              onAssignInvitedGuest={handleAssignInvitedGuest}
              studioSettings={studioSettings}
              onChangeStudioSettings={setStudioSettings}
              creatingRoom={creatingRoom}
              roomError={roomError}
              onStartLive={handleCreateRoom}
              onClose={() => {
                void exitFullscreenSafe();
                if (onBackFromLiveSetup) {
                  onBackFromLiveSetup();
                } else {
                  onMinimize();
                }
              }}
              onNavigateWallet={onNavigateWallet}
              onNavigateProfile={onNavigateProfile}
              onNavigateNotification={onNavigateNotification}
            />
          </Suspense>
        )
      )}
    </>
  );
});
