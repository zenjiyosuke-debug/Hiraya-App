import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ConnectionState,
  ParticipantEvent,
  Room,
  RoomEvent,
  Track,
  type LocalTrackPublication,
  type LocalVideoTrack,
  type Participant,
  type RemoteAudioTrack,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
  type TrackPublication,
  type VideoTrack,
} from 'livekit-client';
import {
  Check,
  Crown,
  Gamepad2,
  Gem,
  Gift,
  Hand,
  Loader2,
  Lock,
  LogOut,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Monitor,
  MonitorOff,
  PhoneOff,
  Plus,
  Power,
  Radio,
  Send,
  Sparkles,
  SwitchCamera,
  Swords,
  UserMinus,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type {
  HirayaEvent,
  LiveRoom,
  LiveRoomMessage,
  LiveRoomSeat,
  LiveRoomType,
  LiveSeatRequest,
  MemberDirectoryProfile,
  NotificationItem,
  PkBattle,
  UserAccount,
  VirtualGiftItem,
  WalletAccount,
} from '../types/community';
import {
  claimLiveRoomSeat,
  createLiveRoom,
  endLiveRoom,
  leaveLiveRoomSeat,
  requestLiveKitToken,
  requestLiveSeat,
  respondLiveSeatRequest,
  sendLiveRoomMessage,
  subscribeLiveRoomMessages,
  subscribeLiveRooms,
  subscribeLiveRoomSeats,
  subscribeLiveSeatRequests,
  updateLiveRoomMaxSeats,
  updateLiveRoomSeatState,
} from '../services/liveRoomService';
import {
  createPkBattleInvite,
  DEFAULT_VIRTUAL_GIFTS,
  endPkBattle,
  respondToPkBattle,
  sendVirtualGift,
} from '../services/hirayaEconomyService';
import { createNotificationRecord } from '../services/communityService';
import { uploadLiveCover } from '../services/storageService';
import { NeonCorners } from './NeonCorners';
import {
  LiveSetupStudio,
  STAGE_BACKDROPS,
  type StudioAppliedSettings,
} from './live/LiveSetupStudio';
import {
  RoseBouquetOverlay,
  type RoseBouquetGiftEvent,
} from './live/RoseBouquetOverlay';

const MAX_SEATS_LIMIT = 12;
const ROOM_CHAT_TOPIC = 'hiraya-room-chat';
const QUICK_REACTIONS = ['💜', '🔥', '👑', '👏', '✨'] as const;
const VOICE_EQ_BARS = [
  16, 28, 44, 34, 62, 78, 52, 86, 68, 42, 72, 92, 58, 82, 46, 74, 88, 54, 66,
  38, 56, 30, 18,
] as const;

type VoiceLevel = 0 | 1 | 2 | 3;
type CameraFacingMode = 'user' | 'environment';

function isRoseBouquetGift(giftId?: string, giftName?: string): boolean {
  if (giftId === 'gift_rose_bouquet') return true;
  return Boolean(giftName && giftName.toLowerCase().includes('rose bouquet'));
}

interface RoomChatPacket {
  id: string;
  type: 'chat' | 'reaction' | 'join' | 'gift' | 'room_ended';
  uid: string;
  name: string;
  avatar: string;
  role: string;
  text: string;
  giftId?: string;
  giftName?: string;
  giftIcon?: string;
  giftDiamonds?: number;
  giftTxId?: string;
  receiverName?: string;
  ts: number;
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
    description: 'Interactive camera & voice panel up to 12 guest slots.',
    defaultSeats: 6,
    maxAllowed: 12,
  },
  voice: {
    label: 'Voice Room',
    shortLabel: 'Voice Room',
    description: 'Audio lounge with dedicated Host + 1–12 guest mic seats.',
    defaultSeats: 8,
    maxAllowed: 12,
  },
  video: {
    label: 'Video Room',
    shortLabel: 'Video Room',
    description: 'Multi-cam party grid up to 12 guest seats + front/back cam.',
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

function quantizeLevel(level: number, wasSpeaking: boolean): VoiceLevel {
  const onset = wasSpeaking ? 0.075 : 0.125;
  if (level >= 0.42) return 3;
  if (level >= 0.22) return 2;
  if (level >= onset) return 1;
  return 0;
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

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
      el.load();
    };
  }, [track]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted={isLocal}
      style={filterCss && filterCss !== 'none' ? { filter: filterCss } : undefined}
      className={`w-full h-full ${fit === 'contain' ? 'object-contain bg-black' : 'object-cover'} ${
        mirror ? '-scale-x-100' : ''
      }`}
    />
  );
});

const LiveRemoteAudioElement = memo(function LiveRemoteAudioElement({
  track,
}: {
  track: RemoteAudioTrack;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
});

interface LiveSeatTileProps {
  seatIndex: number;
  seat?: LiveRoomSeat;
  roomType: LiveRoomType;
  myUid: string;
  isLocalCameraOn: boolean;
  localFacingMode: CameraFacingMode;
  videoTrack?: VideoTrack;
  voiceLevel: VoiceLevel;
  canKick: boolean;
  canTakeEmptySeat: boolean;
  variant?: 'card' | 'borderless' | 'voice_circle' | 'mini';
  onTakeSeat: (seatIndex: number) => void;
  onKickSeat: (seatIndex: number) => void;
}

const LiveSeatTile = memo(function LiveSeatTile({
  seatIndex,
  seat,
  roomType,
  myUid,
  isLocalCameraOn,
  localFacingMode,
  videoTrack,
  voiceLevel,
  canKick,
  canTakeEmptySeat,
  variant = 'borderless',
  onTakeSeat,
  onKickSeat,
}: LiveSeatTileProps) {
  const isSpeaking = voiceLevel > 0 && Boolean(seat?.isMicOn);
  const isMe = seat?.uid === myUid;
  const seatDisplayNumber = seatIndex + 1;
  const isCamCapable = isCameraCapableRoom(roomType);
  const isCamActive = Boolean(
    seat &&
      videoTrack &&
      !videoTrack.isMuted &&
      (isMe ? isLocalCameraOn : seat.isCameraOn)
  );

  if (variant === 'voice_circle') {
    return (
      <div className="relative flex flex-col items-center gap-1 select-none">
        {seat ? (
          <div className="relative">
            <div
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden flex items-center justify-center transition-all duration-150 ${
                isSpeaking
                  ? 'ring-2 ring-[#34D399] shadow-[0_0_24px_rgba(52,211,153,0.75)] tno-voice-ring'
                  : isMe
                  ? 'ring-2 ring-[#F4D06F] shadow-[0_0_20px_rgba(244,208,111,0.55)]'
                  : 'ring-1 ring-[#C084FC]/65 shadow-[0_0_20px_rgba(168,85,247,0.55)]'
              } bg-[#240B52]/80`}
            >
              <img
                src={seat.avatarUrl || '/hiraya-emblem.svg'}
                alt={seat.displayName}
                className="w-full h-full object-cover"
              />
            </div>

            <span
              className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center border border-[#080217] ${
                seat.isMicOn
                  ? isSpeaking
                    ? 'bg-[#10B981] text-[#03130B]'
                    : 'bg-[#082418] text-[#34D399]'
                  : 'bg-[#311026] text-[#FDA4AF]'
              }`}
              title={seat.isMicOn ? 'Mic Active' : 'Muted'}
            >
              {seat.isMicOn ? <Mic size={10} /> : <MicOff size={10} />}
            </span>

            {canKick && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onKickSeat(seatIndex);
                }}
                title="Remove from seat"
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-black/80 text-[#FDA4AF] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <UserMinus size={10} />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={!canTakeEmptySeat}
            onClick={() => onTakeSeat(seatIndex)}
            title={
              canTakeEmptySeat
                ? `Take Guest Seat ${seatDisplayNumber}`
                : `Guest ${seatDisplayNumber}`
            }
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#240B52]/75 border border-[#C084FC]/60 hover:border-[#F4D06F] shadow-[0_0_20px_rgba(168,85,247,0.55)] flex items-center justify-center text-white cursor-pointer disabled:opacity-45 disabled:cursor-default active:scale-95 transition-transform duration-75"
          >
            <Plus size={20} />
          </button>
        )}

        <span className="text-[11px] font-semibold text-[#F3E8FF] max-w-[74px] truncate drop-shadow">
          {seat
            ? `${seat.displayName.split(' ')[0]}${isMe ? ' (You)' : ''}`
            : canTakeEmptySeat
            ? `Guest ${seatDisplayNumber}`
            : `Seat ${seatDisplayNumber}`}
        </span>
      </div>
    );
  }

  const containerClasses =
    variant === 'mini'
      ? `relative rounded-2xl overflow-hidden w-16 h-20 sm:w-20 sm:h-24 flex flex-col justify-between select-none transition-all duration-150 ${
          isSpeaking
            ? 'ring-2 ring-[#34D399] bg-[#121C22]/85'
            : seat
            ? 'bg-[#1D0844]/75'
            : 'bg-[#140530]/65 hover:bg-[#250954]/80'
        }`
      : `relative rounded-2xl overflow-hidden h-full min-h-[108px] flex flex-col justify-between select-none transition-colors duration-100 ${
          isSpeaking
            ? 'ring-2 ring-[#34D399] bg-[#121C22]/80'
            : seat
            ? 'bg-[#1D0844]/65'
            : 'bg-[#140530]/60 hover:bg-[#250954]/75'
        }`;

  return (
    <div className={containerClasses}>
      {/* Live Camera Video Surface — when off, falls back to avatar cleanly */}
      {isCamActive && videoTrack ? (
        <div className="absolute inset-0 z-0 bg-[#070312]">
          <LiveSeatVideo
            track={videoTrack}
            isLocal={isMe}
            mirror={isMe && localFacingMode === 'user'}
          />
          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/85 to-transparent pointer-events-none" />
        </div>
      ) : null}

      {/* Top Overlay Row */}
      <div className="relative z-10 px-1.5 pt-1.5 flex items-center justify-end gap-1">
        {seat ? (
          <div className="flex items-center gap-1 shrink-0">
            {isCamCapable && variant !== 'mini' && (
              <span
                className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center ${
                  isCamActive
                    ? 'bg-[#07271A]/90 text-[#34D399]'
                    : 'bg-black/65 text-[#A78BFA]'
                }`}
                title={isCamActive ? 'Camera On' : 'Camera Off'}
              >
                {isCamActive ? <Video size={10} /> : <VideoOff size={10} />}
              </span>
            )}

            <span
              className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center transition-colors duration-150 ${
                seat.isMicOn
                  ? isSpeaking
                    ? 'bg-[#10B981] text-[#03130B] shadow-[0_0_8px_rgba(16,185,129,0.65)]'
                    : 'bg-[#082418]/90 text-[#34D399]'
                  : 'bg-[#311026]/90 text-[#FDA4AF]'
              }`}
              title={seat.isMicOn ? 'Mic Active' : 'Muted'}
            >
              {seat.isMicOn ? <Mic size={10} /> : <MicOff size={10} />}
            </span>

            {canKick && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onKickSeat(seatIndex);
                }}
                title="Remove from seat"
                className="w-5 h-5 rounded-full bg-black/75 text-[#FDA4AF] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <UserMinus size={10} />
              </button>
            )}
          </div>
        ) : null}
      </div>

      {/* Center Stage: Speaking Halo Avatar OR Tap-to-Take-Seat */}
      {seat ? (
        !isCamActive ? (
          <div className="relative z-10 flex items-center justify-center flex-1 px-1">
            <img
              src={seat.avatarUrl || '/hiraya-emblem.svg'}
              alt={seat.displayName}
              className={`relative z-10 ${
                variant === 'mini' ? 'w-9 h-9' : 'w-12 h-12 sm:w-14 sm:h-14'
              } rounded-full object-cover border-2 transition-colors duration-150 ${
                isSpeaking
                  ? 'border-[#34D399] tno-voice-ring'
                  : isMe
                  ? 'border-[#F4D06F]'
                  : 'border-[#A78BFA]/65'
              }`}
            />
          </div>
        ) : (
          <div className="flex-1" />
        )
      ) : (
        <button
          type="button"
          disabled={!canTakeEmptySeat}
          onClick={() => onTakeSeat(seatIndex)}
          title={
            canTakeEmptySeat
              ? `Take Guest Seat ${seatDisplayNumber}`
              : `Seat ${seatDisplayNumber}`
          }
          className="relative z-10 flex-1 flex flex-col items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-default group"
        >
          <span
            className={`${
              variant === 'mini' ? 'w-7 h-7' : 'w-10 h-10'
            } rounded-full bg-[#3B147E]/80 group-hover:bg-[#5B21B6] text-[#F5D0FE] flex items-center justify-center transition-colors`}
          >
            <Plus size={variant === 'mini' ? 14 : 18} />
          </span>
        </button>
      )}

      {/* Bottom Nameplate */}
      <div className="relative z-10 px-1.5 pb-1.5 pt-0.5 flex items-center justify-center gap-1 bg-gradient-to-t from-black/75 via-black/35 to-transparent min-w-0">
        {seat ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/55 text-[9.5px] sm:text-[10.5px] font-semibold text-[#F7F2FF] truncate max-w-full">
            <Mic
              size={9}
              className={seat.isMicOn ? 'text-[#E879F9] shrink-0' : 'text-[#FDA4AF] shrink-0'}
            />
            <span className="truncate">
              {seat.displayName.split(' ')[0]}
              {isMe ? ' (You)' : ''}
            </span>
          </span>
        ) : (
          <span className="text-[9.5px] sm:text-[10px] font-semibold text-[#E9D5FF] truncate">
            {canTakeEmptySeat ? `Guest ${seatDisplayNumber}` : `Slot ${seatDisplayNumber}`}
          </span>
        )}
      </div>
    </div>
  );
});

interface LiveRoomsSectionProps {
  myAccount: UserAccount | null;
  isAdmin: boolean;
  isVisible: boolean;
  isMinimized: boolean;
  filterMode?: 'all' | 'live' | 'voice' | 'video';
  initialJoinRoomId?: string | null;
  onConsumeInitialRoom?: () => void;
  openSetupTrigger?: { nonce: number; mode?: LiveRoomType } | null;
  wallet?: WalletAccount;
  events?: HirayaEvent[];
  pkBattles?: PkBattle[];
  members?: MemberDirectoryProfile[];
  notifications?: NotificationItem[];
  onNavigateWallet?: () => void;
  onNavigateProfile?: () => void;
  onNavigateNotification?: (section: string, targetId?: string) => void;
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
  initialJoinRoomId,
  onConsumeInitialRoom,
  openSetupTrigger,
  wallet,
  events = [],
  pkBattles = [],
  members = [],
  notifications = [],
  onNavigateWallet,
  onNavigateProfile,
  onNavigateNotification,
  onBackFromLiveSetup,
  onMinimize,
  onMaximize,
  onActiveRoomChange,
  onOpenAuth,
}: LiveRoomsSectionProps) {
  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);

  // Live Setup state (immediately rendered when Live tab is visible without activeRoom)
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomType, setNewRoomType] = useState<LiveRoomType>('standard_live');
  const [newRoomMaxSeats, setNewRoomMaxSeats] = useState<number>(2);
  const [newRoomCategory, setNewRoomCategory] = useState<string>('Just Chatting');
  const [newRoomEventTitle, setNewRoomEventTitle] = useState<string>('');
  const [newRoomCoverUrl, setNewRoomCoverUrl] = useState<string>('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [newRoomRestricted, setNewRoomRestricted] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);

  const [studioSettings, setStudioSettings] = useState<StudioAppliedSettings>({
    filterId: 'none',
    filterCss: 'none',
    backdropId: 'royal',
    backdropGradient: STAGE_BACKDROPS[0].gradient,
    effectId: 'crown',
    stickerBadge: '',
  });
  const [invitedGuestUids, setInvitedGuestUids] = useState<Array<string | null>>([
    null,
    null,
    null,
    null,
  ]);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [sendingInvites, setSendingInvites] = useState(false);

  // Setup Camera, Mic & Game Screen Preview
  const [previewFacingMode, setPreviewFacingMode] = useState<CameraFacingMode>('user');
  const [previewCamOn, setPreviewCamOn] = useState(true);
  const [previewMicLevel, setPreviewMicLevel] = useState(0);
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
  const [connState, setConnState] = useState<ConnectionState>(
    ConnectionState.Disconnected
  );
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null);
  const [updatingSeatCount, setUpdatingSeatCount] = useState(false);
  const [endingRoom, setEndingRoom] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);
  const [participantCount, setParticipantCount] = useState(0);
  const [participantAvatars, setParticipantAvatars] = useState<string[]>([]);
  const [sessionSeconds, setSessionSeconds] = useState(0);

  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [isCameraEnabled, setIsCameraEnabled] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<CameraFacingMode>('user');
  const [flippingCamera, setFlippingCamera] = useState(false);
  const [hostRemoteMicOn, setHostRemoteMicOn] = useState(false);
  const [canPublishMedia, setCanPublishMedia] = useState(false);
  const [speakingLevels, setSpeakingLevels] = useState<Record<string, VoiceLevel>>({});
  const [videoTracksByUid, setVideoTracksByUid] = useState<Record<string, VideoTrack>>({});
  const [screenTracksByUid, setScreenTracksByUid] = useState<Record<string, VideoTrack>>({});
  const [remoteAudioTracks, setRemoteAudioTracks] = useState<
    Record<string, RemoteAudioTrack>
  >({});

  // Chat, Reactions, Gifts & PK Battle UI state
  const [packetMessages, setPacketMessages] = useState<RoomChatPacket[]>([]);
  const [roomChatInput, setRoomChatInput] = useState('');
  const [floatingReaction, setFloatingReaction] = useState<string | null>(null);
  const [floatingGiftBanner, setFloatingGiftBanner] = useState<{
    sender: string;
    giftIcon: string;
    giftName: string;
    receiver: string;
    diamonds: number;
  } | null>(null);
  const [giftAnimQueue, setGiftAnimQueue] = useState<RoseBouquetGiftEvent[]>([]);
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);
  const [giftReceiverUid, setGiftReceiverUid] = useState('');
  const [sendingGift, setSendingGift] = useState(false);
  const [pkModalOpen, setPkModalOpen] = useState(false);
  const [pkBusy, setPkBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [requestingSeat, setRequestingSeat] = useState(false);

  const livekitRoomRef = useRef<Room | null>(null);
  const activeSeatRef = useRef<{ roomId: string; seatIndex: number } | null>(null);
  const activeRoomRef = useRef<LiveRoom | null>(null);
  activeRoomRef.current = activeRoom;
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
  const roomChatEndRef = useRef<HTMLDivElement | null>(null);
  const lastTriggerNonceRef = useRef<number>(0);
  const seenGiftKeysRef = useRef<Set<string>>(new Set());
  const roomJoinedAtMsRef = useRef<number>(Date.now());
  const giftBannerTimerRef = useRef<number | null>(null);

  const isApproved = Boolean(
    myAccount && (myAccount.accountStatus === 'approved' || isAdmin)
  );
  const isHost = Boolean(
    activeRoom && myAccount && activeRoom.hostUid === myAccount.uid
  );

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

  useEffect(() => {
    if (!isApproved) {
      setRoomsLoading(false);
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
  }, [isApproved]);

  useEffect(() => {
    seenGiftKeysRef.current.clear();
    roomJoinedAtMsRef.current = Date.now();
    setGiftAnimQueue([]);
    if (!activeRoom || !isApproved) {
      setSeats([]);
      setSeatRequests([]);
      setDbRoomMessages([]);
      return;
    }
    const unsubSeats = subscribeLiveRoomSeats(activeRoom.id, setSeats, () => {});
    const unsubReqs = subscribeLiveSeatRequests(activeRoom.id, setSeatRequests);
    const unsubMsgs = subscribeLiveRoomMessages(activeRoom.id, setDbRoomMessages);
    return () => {
      unsubSeats();
      unsubReqs();
      unsubMsgs();
    };
  }, [activeRoom?.id, isApproved]);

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

  // Cleanly manage Live Setup camera + mic preview
  useEffect(() => {
    const shouldPreview =
      isVisible &&
      !activeRoom &&
      !joiningRoomId &&
      isApproved &&
      typeof navigator !== 'undefined';

    if (!shouldPreview) {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = null;
      }
      setPreviewMicLevel(0);
      return;
    }

    let cancelled = false;
    let levelInterval = 0;
    let audioCtx: AudioContext | null = null;

    const wantVideo =
      previewCamOn &&
      (newRoomType === 'standard_live' ||
        newRoomType === 'multi_guest' ||
        newRoomType === 'video' ||
        newRoomType === 'camera' ||
        newRoomType === 'game_live');

    const startPreview = async () => {
      setPreviewError(null);
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setPreviewError('Camera & mic preview is unavailable in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: wantVideo ? { facingMode: previewFacingMode } : false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewStreamRef.current = stream;
        if (previewVideoRef.current && wantVideo) {
          previewVideoRef.current.srcObject = stream;
        } else if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = null;
        }

        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext })
              .webkitAudioContext;
          if (AudioCtx) {
            audioCtx = new AudioCtx();
            const src = audioCtx.createMediaStreamSource(new MediaStream([audioTrack]));
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 128;
            src.connect(analyser);
            const buf = new Uint8Array(analyser.frequencyBinCount);
            levelInterval = window.setInterval(() => {
              analyser.getByteTimeDomainData(buf);
              let sum = 0;
              for (let i = 0; i < buf.length; i += 1) {
                const v = (buf[i] - 128) / 128;
                sum += v * v;
              }
              setPreviewMicLevel(Math.min(100, Math.round(Math.sqrt(sum / buf.length) * 320)));
            }, 90);
          }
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
      if (levelInterval) window.clearInterval(levelInterval);
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = null;
      }
    };
  }, [
    isVisible,
    activeRoom,
    joiningRoomId,
    isApproved,
    newRoomType,
    previewFacingMode,
    previewCamOn,
    previewRetryNonce,
  ]);

  useEffect(() => {
    if (!activeRoom) {
      setSessionSeconds(0);
      seenActiveRoomInFeedRef.current = false;
      return;
    }
    setSessionSeconds(0);
    const id = window.setInterval(() => {
      setSessionSeconds((s) => s + 1);
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeRoom?.id]);

  // Combined room chat (persisted Firestore + instant DataChannel packets)
  const mergedMessages = useMemo(() => {
    const map = new Map<string, RoomChatPacket>();
    for (const m of dbRoomMessages) {
      map.set(`db_${m.id}`, {
        id: `db_${m.id}`,
        type: m.type === 'gift' ? 'gift' : m.type === 'system' ? 'join' : 'chat',
        uid: m.senderUid,
        name: m.senderName,
        avatar: '',
        role: m.senderRole,
        text: m.text,
        giftIcon: m.giftIcon,
        giftDiamonds: m.giftDiamonds,
        ts: m.createdAt?.toMillis() ?? 0,
      });
    }
    for (const p of packetMessages) {
      if (p.type === 'reaction' || p.type === 'join') {
        map.set(p.id, p);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => a.ts - b.ts)
      .slice(-60);
  }, [dbRoomMessages, packetMessages]);

  useEffect(() => {
    roomChatEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [mergedMessages.length]);

  const mySeat = useMemo(() => {
    if (!myAccount) return null;
    return seats.find((s) => s.uid === myAccount.uid) ?? null;
  }, [seats, myAccount]);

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

  useEffect(() => {
    const avatars: string[] = [];
    for (const s of seats) {
      if (s.avatarUrl && !avatars.includes(s.avatarUrl)) {
        avatars.push(s.avatarUrl);
        if (avatars.length >= 3) break;
      }
    }
    if (
      avatars.length < 3 &&
      myAccount?.profilePicture &&
      !avatars.includes(myAccount.profilePicture)
    ) {
      avatars.push(myAccount.profilePicture);
    }
    setParticipantAvatars(avatars);
  }, [seats, myAccount?.profilePicture]);

  const cleanupLocalAnalyser = useCallback(() => {
    const existing = localAnalyserRef.current;
    localAnalyserRef.current = null;
    if (existing) {
      try {
        existing.source.disconnect();
        existing.analyser.disconnect();
        if (existing.ctx.state !== 'closed') {
          existing.ctx.close().catch(() => {});
        }
      } catch {
        // Ignore teardown issues
      }
    }
  }, []);

  const attachLocalAudioAnalyser = useCallback(
    (mediaTrack: MediaStreamTrack) => {
      cleanupLocalAnalyser();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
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

  // Close-speech 50ms Voice Activity Detector
  useEffect(() => {
    if (!activeRoom || connState !== ConnectionState.Connected) {
      prevLevelsRef.current = {};
      setSpeakingLevels({});
      return;
    }

    const tick = window.setInterval(() => {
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
        setSpeakingLevels(next);
      }
    }, 50);

    return () => window.clearInterval(tick);
  }, [activeRoom, connState, isMicEnabled]);

  const syncParticipantCount = useCallback((room: Room) => {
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
      senderName: string;
      receiverName: string;
      giftId?: string;
      giftName: string;
      giftIcon: string;
      diamonds: number;
    }) => {
      if (seenGiftKeysRef.current.has(payload.key)) return;
      seenGiftKeysRef.current.add(payload.key);

      setFloatingGiftBanner({
        sender: payload.senderName,
        giftIcon: payload.giftIcon,
        giftName: payload.giftName,
        receiver: payload.receiverName,
        diamonds: payload.diamonds,
      });
      if (giftBannerTimerRef.current) {
        window.clearTimeout(giftBannerTimerRef.current);
      }
      giftBannerTimerRef.current = window.setTimeout(() => {
        setFloatingGiftBanner(null);
      }, 3200);

      if (isRoseBouquetGift(payload.giftId, payload.giftName)) {
        setGiftAnimQueue((prev) => {
          if (prev.some((item) => item.key === payload.key)) return prev;
          return [
            ...prev,
            {
              key: payload.key,
              senderName: payload.senderName,
              receiverName: payload.receiverName,
              diamonds: payload.diamonds,
            },
          ];
        });
      }
    },
    []
  );

  const handleGiftAnimComplete = useCallback((completedKey: string) => {
    setGiftAnimQueue((prev) => prev.filter((item) => item.key !== completedKey));
  }, []);

  // Firestore backup trigger so ALL viewers & seated guests always receive Rose Bouquet animations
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
    if (packet.type === 'reaction') {
      setFloatingReaction(packet.text);
      window.setTimeout(() => {
        setFloatingReaction((curr) => (curr === packet.text ? null : curr));
      }, 1500);
    }
  }, []);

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
      if (type !== 'room_ended' && type !== 'gift') {
        pushRoomPacket(packet);
      }
      try {
        const bytes = new TextEncoder().encode(JSON.stringify(packet));
        await room.localParticipant.publishData(bytes, {
          reliable: type === 'chat' || type === 'room_ended' || type === 'gift',
          topic: ROOM_CHAT_TOPIC,
        });
      } catch {
        // Non-fatal
      }
    },
    [pushRoomPacket]
  );

  const disconnectLiveKit = useCallback(async () => {
    cleanupLocalAnalyser();
    activeSpeakersRef.current.clear();
    holdUntilRef.current = {};
    prevLevelsRef.current = {};

    const existingSeat = activeSeatRef.current;
    activeSeatRef.current = null;

    if (existingSeat) {
      await leaveLiveRoomSeat(existingSeat.roomId, existingSeat.seatIndex).catch(
        () => {}
      );
    }

    const room = livekitRoomRef.current;
    livekitRoomRef.current = null;
    if (room) {
      try {
        await room.disconnect();
      } catch {
        // Ignore cleanup failures
      }
    }

    setConnState(ConnectionState.Disconnected);
    setIsMicEnabled(false);
    setIsCameraEnabled(false);
    setIsScreenSharing(false);
    setHostRemoteMicOn(false);
    setCanPublishMedia(false);
    setSpeakingLevels({});
    setVideoTracksByUid({});
    setScreenTracksByUid({});
    setRemoteAudioTracks({});
    setAudioPlaybackBlocked(false);
    setParticipantCount(0);
    setPacketMessages([]);
    setFloatingReaction(null);
    setFloatingGiftBanner(null);
    setGiftAnimQueue([]);
    setGiftDrawerOpen(false);
    setInviteModalOpen(false);
  }, [cleanupLocalAnalyser]);

  useEffect(() => {
    return () => {
      cleanupLocalAnalyser();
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
  }, [cleanupLocalAnalyser]);

  // Immediately exit room if host ended the room
  useEffect(() => {
    if (!activeRoom || roomsLoading || !seenActiveRoomInFeedRef.current) return;
    const stillActive = rooms.some((r) => r.id === activeRoom.id && r.isActive);
    if (!stillActive) {
      disconnectLiveKit().then(() => {
        setActiveRoom(null);
        setRoomError('This live room was ended by the host.');
      });
    }
  }, [rooms, activeRoom, roomsLoading, disconnectLiveKit]);

  const connectToLiveKitRoom = useCallback(
    async (
      roomDoc: LiveRoom,
      wantPublish: boolean,
      initialMedia?: {
        enableCamera?: boolean;
        enableScreenShare?: boolean;
        preCapturedScreenStream?: MediaStream | null;
        facingMode?: CameraFacingMode;
      }
    ) => {
      setRoomError(null);
      setPermissionError(null);
      setJoiningRoomId(roomDoc.id);
      seenActiveRoomInFeedRef.current = false;

      const isSelfHost =
        Boolean(myAccountRef.current) &&
        roomDoc.hostUid === myAccountRef.current?.uid;

      const chosenFacing = initialMedia?.facingMode ?? cameraFacingMode;
      setCameraFacingMode(chosenFacing);

      try {
        await disconnectLiveKit();

        const tokenInfo = await requestLiveKitToken(
          roomDoc.id,
          wantPublish || isSelfHost
        );

        const room = new Room({
          adaptiveStream: true,
          dynacast: true,
          audioCaptureDefaults: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          publishDefaults: {
            dtx: true,
            red: true,
          },
        });
        livekitRoomRef.current = room;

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
              if (pub.source === Track.Source.ScreenShare) {
                setScreenTracksByUid((prev) => ({
                  ...prev,
                  [participant.identity]: pub.videoTrack as VideoTrack,
                }));
              } else {
                setVideoTracksByUid((prev) => ({
                  ...prev,
                  [participant.identity]: pub.videoTrack as VideoTrack,
                }));
              }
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

        room.on(RoomEvent.ConnectionStateChanged, (state) => {
          setConnState(state);
          if (state === ConnectionState.Connected) {
            syncParticipantCount(room);
            syncHostRemoteAudioState(room, roomDoc.hostUid);
          }
        });

        room.on(RoomEvent.ParticipantConnected, (participant) => {
          syncParticipantCount(room);
          wireRemoteParticipant(participant);
          if (participant.identity === roomDoc.hostUid) {
            syncHostRemoteAudioState(room, roomDoc.hostUid);
          }
        });

        room.on(RoomEvent.ParticipantDisconnected, (participant) => {
          syncParticipantCount(room);
          activeSpeakersRef.current.delete(participant.identity);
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
          activeSpeakersRef.current = new Set(speakers.map((s) => s.identity));
        });

        room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
          setAudioPlaybackBlocked(!room.canPlaybackAudio);
        });

        room.on(
          RoomEvent.TrackMuted,
          (pub: TrackPublication, participant: Participant) => {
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
            } else if (pub.kind === Track.Kind.Audio) {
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
            if (pub.kind === Track.Kind.Video) {
              const videoTrack = (pub.track as VideoTrack | undefined) ?? undefined;
              if (pub.source === Track.Source.ScreenShare) {
                if (videoTrack && !videoTrack.isMuted) {
                  setScreenTracksByUid((prev) => ({
                    ...prev,
                    [participant.identity]: videoTrack,
                  }));
                }
                if (participant.isLocal) setIsScreenSharing(true);
              } else {
                if (videoTrack && !videoTrack.isMuted) {
                  setVideoTracksByUid((prev) => ({
                    ...prev,
                    [participant.identity]: videoTrack,
                  }));
                }
                if (participant.isLocal) setIsCameraEnabled(true);
              }
            } else if (pub.kind === Track.Kind.Audio) {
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
                triggerGiftEffects({
                  key: parsed.giftTxId || parsed.id,
                  senderName: parsed.name || 'Viewer',
                  receiverName: parsed.receiverName || roomDoc.hostName,
                  giftId: parsed.giftId,
                  giftName: parsed.giftName || 'Gift',
                  giftIcon: parsed.giftIcon || '🎁',
                  diamonds: parsed.giftDiamonds ?? 0,
                });
                return;
              }

              if (parsed.text) {
                pushRoomPacket(parsed);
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
                setScreenTracksByUid((prev) => ({
                  ...prev,
                  [participant.identity]: track as VideoTrack,
                }));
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
                setVideoTracksByUid((prev) => ({
                  ...prev,
                  [participant.identity]: track as VideoTrack,
                }));
              }
            } else if (track.kind === Track.Kind.Audio) {
              const sid = track.sid || `${participant.identity}-audio`;
              setRemoteAudioTracks((prev) => ({
                ...prev,
                [sid]: track as RemoteAudioTrack,
              }));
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
            if (track.kind === Track.Kind.Video) {
              if (pub.source === Track.Source.ScreenShare) {
                setScreenTracksByUid((prev) => {
                  const next = { ...prev };
                  delete next[participant.identity];
                  return next;
                });
              } else {
                setVideoTracksByUid((prev) => {
                  const next = { ...prev };
                  delete next[participant.identity];
                  return next;
                });
              }
            } else if (track.kind === Track.Kind.Audio) {
              const sid = track.sid || `${participant.identity}-audio`;
              setRemoteAudioTracks((prev) => {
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
          const me = myAccountRef.current;
          if (pub.kind === Track.Kind.Video && pub.track && me) {
            if (!pub.isMuted && !pub.track.isMuted) {
              if (pub.source === Track.Source.ScreenShare) {
                setScreenTracksByUid((prev) => ({
                  ...prev,
                  [me.uid]: pub.track as VideoTrack,
                }));
                setIsScreenSharing(true);
              } else {
                setVideoTracksByUid((prev) => ({
                  ...prev,
                  [me.uid]: pub.track as VideoTrack,
                }));
                setIsCameraEnabled(true);
              }
            }
          } else if (pub.kind === Track.Kind.Audio) {
            setIsMicEnabled(true);
            if (pub.track?.mediaStreamTrack) {
              attachLocalAudioAnalyser(pub.track.mediaStreamTrack);
            }
          }
        });

        room.on(RoomEvent.LocalTrackUnpublished, (pub: LocalTrackPublication) => {
          const me = myAccountRef.current;
          if (pub.kind === Track.Kind.Video && me) {
            if (pub.source === Track.Source.ScreenShare) {
              setScreenTracksByUid((prev) => {
                const next = { ...prev };
                delete next[me.uid];
                return next;
              });
              setIsScreenSharing(false);
            } else {
              setVideoTracksByUid((prev) => {
                const next = { ...prev };
                delete next[me.uid];
                return next;
              });
              setIsCameraEnabled(false);
            }
          } else if (pub.kind === Track.Kind.Audio) {
            setIsMicEnabled(false);
            cleanupLocalAnalyser();
          }
        });

        room.on(RoomEvent.Disconnected, () => {
          cleanupLocalAnalyser();
          setConnState(ConnectionState.Disconnected);
          setIsMicEnabled(false);
          setIsCameraEnabled(false);
          setIsScreenSharing(false);
          setVideoTracksByUid({});
          setScreenTracksByUid({});
        });

        await room.connect(tokenInfo.url, tokenInfo.token);
        room.remoteParticipants.forEach(wireRemoteParticipant);
        setActiveRoom(roomDoc);
        setGiftReceiverUid(roomDoc.hostUid);
        setCanPublishMedia(tokenInfo.canPublish);
        setConnState(room.state);
        setAudioPlaybackBlocked(!room.canPlaybackAudio);
        syncParticipantCount(room);
        syncHostRemoteAudioState(room, roomDoc.hostUid);

        if (isSelfHost && tokenInfo.canPublish) {
          try {
            await room.localParticipant.setMicrophoneEnabled(true);
            setIsMicEnabled(true);
          } catch (mediaErr) {
            setPermissionError(
              mediaErr instanceof Error
                ? `Host mic permission: ${mediaErr.message}`
                : 'Microphone access denied — tap Mic On to retry.'
            );
          }

          if (initialMedia?.enableScreenShare && roomDoc.roomType === 'game_live') {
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
              } else if (navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices) {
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

          if (initialMedia?.enableCamera && isCameraCapableRoom(roomDoc.roomType)) {
            try {
              const pub = await room.localParticipant.setCameraEnabled(true, {
                facingMode: chosenFacing,
              });
              setIsCameraEnabled(true);
              if (pub?.videoTrack && myAccountRef.current) {
                const uid = myAccountRef.current.uid;
                setVideoTracksByUid((prev) => ({
                  ...prev,
                  [uid]: pub.videoTrack as VideoTrack,
                }));
              }
            } catch (camErr) {
              setPermissionError(
                camErr instanceof Error
                  ? `Camera notice: ${camErr.message}`
                  : 'Tap Cam On when ready to enable video.'
              );
            }
          }
        }

        publishRoomPacket(
          'join',
          isSelfHost ? 'started hosting live' : 'joined the room',
          room
        );
      } catch (err) {
        setRoomError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to live room.'
        );
      } finally {
        setJoiningRoomId(null);
      }
    },
    [
      attachLocalAudioAnalyser,
      cameraFacingMode,
      cleanupLocalAnalyser,
      disconnectLiveKit,
      publishRoomPacket,
      pushRoomPacket,
      syncHostRemoteAudioState,
      syncParticipantCount,
      triggerGiftEffects,
    ]
  );

  // Deep-link join requested from Discovery, Leaderboards, or Live Invites
  useEffect(() => {
    if (!initialJoinRoomId || !isApproved) return;
    const found = rooms.find((r) => r.id === initialJoinRoomId);
    if (found) {
      onConsumeInitialRoom?.();
      const isMine = myAccount?.uid === found.hostUid;
      void connectToLiveKitRoom(found, isMine);
    }
  }, [initialJoinRoomId, rooms, isApproved, myAccount?.uid, onConsumeInitialRoom, connectToLiveKitRoom]);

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

  const handleCreateRoom = async () => {
    if (!myAccount) return;
    const effectiveTitle =
      newRoomTitle.trim() ||
      `${myAccount.displayName || myAccount.username}'s ${MODE_META[newRoomType].shortLabel}`;
    setRoomError(null);
    setCreatingRoom(true);

    // Release preview camera cleanly before LiveKit claims hardware
    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach((t) => t.stop());
      previewStreamRef.current = null;
    }

    // Transfer pre-captured screen stream ownership if present
    const transferredScreenStream = gameScreenStreamRef.current;
    gameScreenStreamRef.current = null;
    setGameScreenStream(null);

    try {
      const modeLimit = MODE_META[newRoomType].maxAllowed;
      const minSeats =
        newRoomType === 'standard_live' || newRoomType === 'game_live' ? 0 : 1;
      const clampedSeats = Math.max(minSeats, Math.min(modeLimit, newRoomMaxSeats));

      const createdId = await createLiveRoom(
        myAccount,
        effectiveTitle,
        newRoomType,
        isAdmin ? newRoomRestricted : false,
        clampedSeats,
        {
          coverUrl: newRoomCoverUrl || myAccount.profilePicture,
          category: newRoomCategory,
          activeEventTitle: newRoomEventTitle,
        }
      );

      // Dispatch guest invitations via Firestore notifications
      const guestsToInvite = invitedGuestUids.filter(
        (u): u is string => Boolean(u && u !== myAccount.uid)
      );
      if (guestsToInvite.length > 0) {
        Promise.all(
          guestsToInvite.map((uid) =>
            handleSendGuestInviteNotification(uid, createdId, effectiveTitle, newRoomType)
          )
        ).catch(() => {});
      }

      setNewRoomTitle('');
      setNewRoomCoverUrl('');
      setInvitedGuestUids([null, null, null, null]);

      const newRoomDoc: LiveRoom = {
        id: createdId,
        title: effectiveTitle,
        roomType: newRoomType,
        hostUid: myAccount.uid,
        hostName: myAccount.displayName || myAccount.username,
        hostAvatar: myAccount.profilePicture,
        hostBigoId: myAccount.bigoId,
        maxSeats: clampedSeats,
        isRestricted: isAdmin ? newRoomRestricted : false,
        isActive: true,
        coverUrl: newRoomCoverUrl || myAccount.profilePicture,
        category: newRoomCategory,
        activeEventTitle: newRoomEventTitle,
        createdAt: null,
        updatedAt: null,
      };

      const wantCam =
        previewCamOn &&
        (newRoomType === 'standard_live' ||
          newRoomType === 'multi_guest' ||
          newRoomType === 'video' ||
          newRoomType === 'camera' ||
          newRoomType === 'game_live');

      await connectToLiveKitRoom(newRoomDoc, true, {
        enableCamera: wantCam,
        enableScreenShare: newRoomType === 'game_live',
        preCapturedScreenStream: transferredScreenStream,
        facingMode: previewFacingMode,
      });
    } catch (err) {
      if (transferredScreenStream) {
        transferredScreenStream.getTracks().forEach((t) => t.stop());
      }
      setRoomError(
        err instanceof Error ? err.message : 'Unable to create live room.'
      );
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleAdjustSeatCount = async (nextCount: number) => {
    if (!activeRoom || (!isHost && !isAdmin)) return;
    const minSeats =
      activeRoom.roomType === 'standard_live' || activeRoom.roomType === 'game_live'
        ? 0
        : 1;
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

  const handleTakeSeat = useCallback(
    async (seatIndex: number) => {
      const me = myAccountRef.current;
      const currentRoom = activeRoomRef.current;
      if (!currentRoom || !me) return;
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

      if (seatIndex >= currentRoom.maxSeats) return;

      try {
        if (mySeat && mySeat.seatIndex !== seatIndex) {
          await leaveLiveRoomSeat(currentRoom.id, mySeat.seatIndex);
        }

        const room = livekitRoomRef.current;
        if (!room || !canPublishMedia) {
          await connectToLiveKitRoom(currentRoom, true);
        }

        await claimLiveRoomSeat(
          currentRoom.id,
          seatIndex,
          me,
          isCameraEnabled,
          true
        );

        const activeLk = livekitRoomRef.current;
        if (activeLk && activeLk.state === ConnectionState.Connected) {
          try {
            await activeLk.localParticipant.setMicrophoneEnabled(true);
            setIsMicEnabled(true);
          } catch (mediaErr) {
            await updateLiveRoomSeatState(
              currentRoom.id,
              seatIndex,
              isCameraEnabled,
              false
            ).catch(() => {});
            setPermissionError(
              mediaErr instanceof Error
                ? `Microphone permission error: ${mediaErr.message}`
                : 'Microphone access was denied by your browser.'
            );
          }
        }
      } catch (err) {
        setPermissionError(
          err instanceof Error ? err.message : 'Unable to claim seat.'
        );
      }
    },
    [
      canPublishMedia,
      connectToLiveKitRoom,
      isAdmin,
      isCameraEnabled,
      mySeat,
    ]
  );

  const handleRequestSeat = async () => {
    if (!activeRoom || !myAccount || isHost || mySeat) return;
    setRequestingSeat(true);
    setPermissionError(null);
    try {
      let openIdx = 0;
      for (let i = 0; i < Math.max(1, activeRoom.maxSeats); i += 1) {
        if (!seatByIndex.has(i)) {
          openIdx = i;
          break;
        }
      }
      await requestLiveSeat(activeRoom.id, myAccount, openIdx);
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
    if (!activeRoom) return;
    try {
      await respondLiveSeatRequest({
        roomId: activeRoom.id,
        request: req,
        approve,
        enableCamera: isCameraCapableRoom(activeRoom.roomType),
      });
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to process seat request.'
      );
    }
  };

  const handleKickSeat = useCallback((seatIndex: number) => {
    const currentRoom = activeRoomRef.current;
    if (!currentRoom) return;
    leaveLiveRoomSeat(currentRoom.id, seatIndex).catch(() => {});
  }, []);

  const handleQuickTakeSeat = () => {
    if (!activeRoom || isHost) return;
    for (let idx = 0; idx < activeRoom.maxSeats; idx += 1) {
      if (!seatByIndex.has(idx)) {
        handleTakeSeat(idx);
        return;
      }
    }
    setPermissionError(
      `All ${activeRoom.maxSeats} guest seats are currently occupied.`
    );
  };

  const handleStepDownSeat = async () => {
    if (!activeRoom || !mySeat) return;
    cleanupLocalAnalyser();
    const room = livekitRoomRef.current;
    if (room && room.state === ConnectionState.Connected) {
      await room.localParticipant.setCameraEnabled(false).catch(() => {});
      await room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
    }
    const me = myAccountRef.current;
    if (me) {
      setVideoTracksByUid((prev) => {
        if (!prev[me.uid]) return prev;
        const next = { ...prev };
        delete next[me.uid];
        return next;
      });
    }
    setIsCameraEnabled(false);
    setIsMicEnabled(false);
    await leaveLiveRoomSeat(activeRoom.id, mySeat.seatIndex);
  };

  const handleToggleMic = async () => {
    const room = livekitRoomRef.current;
    if (!room || !activeRoom) return;
    if (!isHost && !mySeat) return;
    setPermissionError(null);
    const nextMic = !isMicEnabled;
    try {
      await room.localParticipant.setMicrophoneEnabled(nextMic);
      setIsMicEnabled(nextMic);
      if (!nextMic) {
        cleanupLocalAnalyser();
      }
      if (mySeat) {
        await updateLiveRoomSeatState(
          activeRoom.id,
          mySeat.seatIndex,
          isCameraEnabled,
          nextMic
        );
      }
    } catch (err) {
      setPermissionError(
        err instanceof Error
          ? `Microphone error: ${err.message}`
          : 'Unable to access your microphone.'
      );
    }
  };

  const handleToggleCamera = async () => {
    const room = livekitRoomRef.current;
    if (!room || !activeRoom) return;
    if (!isHost && !mySeat) return;
    setPermissionError(null);
    const nextCam = !isCameraEnabled;
    try {
      const pub = await room.localParticipant.setCameraEnabled(nextCam, {
        facingMode: cameraFacingMode,
      });
      setIsCameraEnabled(nextCam);
      const me = myAccountRef.current;
      if (me) {
        if (!nextCam) {
          setVideoTracksByUid((prev) => {
            if (!prev[me.uid]) return prev;
            const next = { ...prev };
            delete next[me.uid];
            return next;
          });
        } else if (pub?.videoTrack && !pub.isMuted) {
          setVideoTracksByUid((prev) => ({
            ...prev,
            [me.uid]: pub.videoTrack as VideoTrack,
          }));
        }
      }
      if (mySeat) {
        await updateLiveRoomSeatState(
          activeRoom.id,
          mySeat.seatIndex,
          nextCam,
          isMicEnabled
        );
      }
    } catch (err) {
      setPermissionError(
        err instanceof Error
          ? `Camera error: ${err.message}`
          : 'Unable to access your camera.'
      );
    }
  };

  // Front / Back Camera Flip while LIVE
  const handleFlipCamera = async () => {
    const room = livekitRoomRef.current;
    if (!room || !activeRoom) return;
    if (!isHost && !mySeat) return;
    if (flippingCamera) return;

    const nextMode: CameraFacingMode =
      cameraFacingMode === 'user' ? 'environment' : 'user';
    setFlippingCamera(true);
    setPermissionError(null);

    try {
      const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      const localVideo = camPub?.videoTrack as LocalVideoTrack | undefined;

      if (localVideo && isCameraEnabled) {
        await localVideo.restartTrack({ facingMode: nextMode });
        setCameraFacingMode(nextMode);
        const me = myAccountRef.current;
        if (me) {
          setVideoTracksByUid((prev) => ({
            ...prev,
            [me.uid]: localVideo as VideoTrack,
          }));
        }
      } else {
        setCameraFacingMode(nextMode);
        if (isCameraEnabled) {
          await room.localParticipant.setCameraEnabled(false);
          const pub = await room.localParticipant.setCameraEnabled(true, {
            facingMode: nextMode,
          });
          if (pub?.videoTrack && myAccountRef.current) {
            const uid = myAccountRef.current.uid;
            setVideoTracksByUid((prev) => ({
              ...prev,
              [uid]: pub.videoTrack as VideoTrack,
            }));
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
  };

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

  const handleLeaveRoom = async () => {
    await disconnectLiveKit();
    setActiveRoom(null);
  };

  const handleEndRoomForAll = async () => {
    if (!activeRoom) return;
    setEndingRoom(true);
    const id = activeRoom.id;
    try {
      await publishRoomPacket('room_ended', 'Live room ended by host.');
      await endLiveRoom(id).catch(() => {});
      await disconnectLiveKit();
      setActiveRoom(null);
    } finally {
      setEndingRoom(false);
    }
  };

  const handleEnableAudioPlayback = async () => {
    const room = livekitRoomRef.current;
    if (!room) return;
    try {
      await room.startAudio();
      setAudioPlaybackBlocked(false);
    } catch {
      setPermissionError('Tap anywhere in the room to enable audio playback.');
    }
  };

  const handleSendRoomChat = async (e: FormEvent) => {
    e.preventDefault();
    const clean = roomChatInput.trim();
    if (!clean || !activeRoom || !myAccount) return;
    setRoomChatInput('');
    await publishRoomPacket('chat', clean);
    await sendLiveRoomMessage({
      roomId: activeRoom.id,
      senderUid: myAccount.uid,
      senderName: myAccount.displayName || myAccount.username,
      senderRole: myAccount.familyRole,
      text: clean,
      type: 'chat',
    }).catch(() => {});
  };

  // Virtual Gift Sending
  const activePkBattle = useMemo(() => {
    if (!activeRoom) return null;
    return (
      pkBattles.find(
        (b) =>
          (b.status === 'active' || b.status === 'pending') &&
          (b.challengerRoomId === activeRoom.id ||
            b.opponentRoomId === activeRoom.id ||
            b.id === activeRoom.pkBattleId)
      ) ?? null
    );
  }, [pkBattles, activeRoom]);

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
    return list;
  }, [activeRoom, myAccount, seats]);

  const handleSendGift = async (gift: VirtualGiftItem) => {
    if (!myAccount || !activeRoom || sendingGift) return;
    const target =
      giftRecipientCandidates.find((c) => c.uid === giftReceiverUid) ||
      giftRecipientCandidates[0];
    if (!target) {
      setPermissionError('No other creator on stage to receive a gift yet.');
      return;
    }

    setSendingGift(true);
    setPermissionError(null);
    try {
      const tx = await sendVirtualGift({
        sender: myAccount,
        receiverUid: target.uid,
        receiverName: target.name,
        gift,
        roomId: activeRoom.id,
        pkBattleId:
          activePkBattle?.status === 'active' ? activePkBattle.id : undefined,
      });

      triggerGiftEffects({
        key: tx.id,
        senderName: myAccount.displayName,
        receiverName: target.name,
        giftId: gift.id,
        giftName: gift.name,
        giftIcon: gift.icon,
        diamonds: gift.diamonds,
      });

      await publishRoomPacket(
        'gift',
        `sent ${gift.icon} ${gift.name} (+${gift.diamonds}💎) to ${target.name}!`,
        undefined,
        {
          giftId: gift.id,
          giftName: gift.name,
          giftIcon: gift.icon,
          giftDiamonds: gift.diamonds,
          giftTxId: tx.id,
          receiverName: target.name,
        }
      );

      setGiftDrawerOpen(false);
    } catch (err) {
      setPermissionError(
        err instanceof Error ? err.message : 'Unable to send virtual gift.'
      );
    } finally {
      setSendingGift(false);
    }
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

  const seatGridColsClass = useMemo(() => {
    const count = activeRoom?.maxSeats ?? 8;
    if (count <= 2) return 'grid-cols-2';
    if (count === 3 || count === 6) return 'grid-cols-3';
    return 'grid-cols-4';
  }, [activeRoom?.maxSeats]);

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
  const hostVoiceLevel: VoiceLevel = activeRoom
    ? speakingLevels[activeRoom.hostUid] ?? 0
    : 0;
  const isHostMicOn = isHost ? isMicEnabled : hostRemoteMicOn;
  const isHostSpeaking = hostVoiceLevel > 0 && isHostMicOn;

  const anyoneSpeaking = Object.values(speakingLevels).some((lvl) => lvl > 0);
  const myRoomCanFlipCam = Boolean(
    activeRoom &&
      isCameraCapableRoom(activeRoom.roomType) &&
      (isHost || mySeat)
  );
  const pkTotal =
    (activePkBattle?.challengerScore ?? 0) + (activePkBattle?.opponentScore ?? 0);
  const pkChallengerPct =
    pkTotal > 0
      ? Math.round(((activePkBattle?.challengerScore ?? 0) / pkTotal) * 100)
      : 50;
  const pkRemainingSec = activePkBattle?.endsAtMs
    ? Math.max(0, Math.ceil((activePkBattle.endsAtMs - nowMs) / 1000))
    : 0;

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
    activeRoom && (!isVisible || isMinimized)
  );

  return (
    <>
      {Object.entries(remoteAudioTracks).map(([sid, audioTrack]) => (
        <LiveRemoteAudioElement key={sid} track={audioTrack} />
      ))}

      {/* Floating Minimized Live Room Pill */}
      {showFloatingMiniPlayer && activeRoom && (
        <div
          role="region"
          aria-label="Minimized Live Room"
          className="fixed bottom-[76px] right-2.5 sm:right-5 z-50 w-[272px] sm:w-[310px] rounded-2xl bg-[#120729]/[0.97] border border-[#F4D06F]/60 shadow-[0_14px_38px_rgba(0,0,0,0.9)] p-2 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={onMaximize}
            className="relative shrink-0 cursor-pointer"
            title="Return to Live Room"
          >
            {hostVideoTrack ? (
              <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#34D399]/70 bg-[#070312]">
                <LiveSeatVideo
                  track={hostVideoTrack}
                  isLocal={isHost}
                  mirror={
                    isHost &&
                    !isScreenSharing &&
                    cameraFacingMode === 'user'
                  }
                />
              </div>
            ) : (
              <img
                src={
                  activeRoom.hostAvatar ||
                  '/hiraya-emblem.svg'
                }
                alt={activeRoom.hostName}
                className={`w-11 h-11 rounded-xl object-cover border-2 ${
                  anyoneSpeaking
                    ? 'border-[#34D399] tno-voice-ring'
                    : 'border-[#F4D06F]/65'
                }`}
              />
            )}
            <span className="absolute -bottom-1 -right-1 px-1 py-[1px] rounded bg-[#EC4899] text-[8px] font-extrabold text-white uppercase">
              LIVE
            </span>
          </button>

          <button
            type="button"
            onClick={onMaximize}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <p className="text-xs font-bold text-[#FFF7D6] truncate">
              {activeRoom.title}
            </p>
            <p className="text-[10px] text-[#C4B5FD] truncate tabular-nums">
              {isHost ? 'Hosting' : activeRoom.hostName} ·{' '}
              {formatDuration(sessionSeconds)} · {participantCount} online
            </p>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {(isHost || mySeat) && (
              <button
                type="button"
                onClick={handleToggleMic}
                aria-label={isMicEnabled ? 'Mute mic' : 'Unmute mic'}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                  isMicEnabled
                    ? 'bg-[#082418] text-[#34D399] border border-[#34D399]/60'
                    : 'bg-[#2C0B10] text-[#FCA5A5] border border-[#EF4444]/60'
                }`}
              >
                {isMicEnabled ? <Mic size={14} /> : <MicOff size={14} />}
              </button>
            )}

            <button
              type="button"
              onClick={onMaximize}
              aria-label="Maximize Live Room"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#F4D06F] flex items-center justify-center cursor-pointer"
            >
              <Maximize2 size={14} />
            </button>

            <button
              type="button"
              onClick={isHost ? handleEndRoomForAll : handleLeaveRoom}
              aria-label={isHost ? 'End Live Room' : 'Leave Live Room'}
              className="w-8 h-8 rounded-full bg-[#3A0C18] hover:bg-[#52121B] text-[#FCA5A5] flex items-center justify-center cursor-pointer"
            >
              <PhoneOff size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Full Live Rooms Section (or Immediate Live Setup Screen) */}
      {isVisible && !isMinimized && (
        activeRoom ? (
        <section
          id="live-rooms"
          role="region"
          aria-label="HIRAYA Active Live Stage"
          className="fixed inset-0 z-50 bg-[#080217] text-[#F8F5FF] flex flex-col overflow-hidden select-none"
        >
          {/* Ambient Outer Cosmic Backdrop (Desktop framing around portrait stage) */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_85%_45%_at_18%_22%,rgba(168,85,247,0.34),transparent_62%),radial-gradient(ellipse_80%_45%_at_84%_28%,rgba(236,72,153,0.3),transparent_62%),radial-gradient(ellipse_90%_50%_at_50%_92%,rgba(147,51,234,0.38),transparent_65%),linear-gradient(180deg,#090218_0%,#150535_48%,#090218_100%)]"
          />

          {/* Full-Screen Borderless Live Viewport */}
          <div className="relative z-10 w-full max-w-[540px] mx-auto h-full flex flex-col justify-between overflow-hidden">
            {/* Synced Transparent 3D Rose Bouquet Gift Overlay (Visible across all 4 live modes for host, seated guests & viewers) */}
            <RoseBouquetOverlay
              activeGift={giftAnimQueue[0] ?? null}
              onComplete={handleGiftAnimComplete}
            />

            {/* 1. FULL-BLEED BORDERLESS BACKGROUND STAGE MATCHING LIVE SETUP MODE */}
            {activeRoom.roomType === 'standard_live' && (
              <div className="absolute inset-0 z-0 bg-[#080217]">
                {hostVideoTrack ? (
                  <LiveSeatVideo
                    track={hostVideoTrack}
                    isLocal={isHost}
                    mirror={isHost && cameraFacingMode === 'user'}
                    filterCss={studioSettings.filterCss}
                  />
                ) : activeRoom.coverUrl ? (
                  <img
                    src={activeRoom.coverUrl}
                    alt={activeRoom.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className={`w-full h-full flex flex-col items-center justify-center ${studioSettings.backdropGradient}`}>
                    <img
                      src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                      alt={activeRoom.hostName}
                      className={`w-28 h-28 rounded-full object-cover border-2 transition-all duration-150 ${
                        isHostSpeaking
                          ? 'border-[#34D399] tno-voice-ring shadow-[0_0_36px_rgba(52,211,153,0.75)]'
                          : 'border-[#E879F9] shadow-[0_0_30px_rgba(168,85,247,0.7)]'
                      }`}
                    />
                    <span className="mt-2.5 text-xs font-bold text-[#F5D0FE]">
                      {activeRoom.hostName}
                    </span>
                  </div>
                )}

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
                  <span className="absolute top-24 left-3 z-20 px-2.5 py-0.5 rounded-full bg-black/65 border border-[#F4D06F]/65 text-[10px] font-bold text-[#FFF7D6]">
                    {studioSettings.stickerBadge}
                  </span>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#080217]/85 via-[#080217]/35 to-transparent z-10"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#080217]/95 via-[#080217]/60 to-transparent z-10"
                />
              </div>
            )}

            {activeRoom.roomType === 'voice' && (
              <div className={`absolute inset-0 z-0 ${studioSettings.backdropGradient}`}>
                {activeRoom.coverUrl && (
                  <img
                    src={activeRoom.coverUrl}
                    alt="Voice Room Backdrop"
                    className="absolute inset-0 w-full h-full object-cover opacity-30"
                  />
                )}
                {/* Horizontal Purple/Pink Equalizer Soundwaves */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-3 top-[43%] -translate-y-1/2 flex items-center justify-between gap-1 opacity-60"
                >
                  {VOICE_EQ_BARS.map((baseH, idx) => (
                    <span
                      key={idx}
                      className="w-1.5 sm:w-2 rounded-full bg-gradient-to-t from-[#9333EA] via-[#E879F9] to-[#F5D0FE] transition-[height] duration-100"
                      style={{
                        height: `${Math.min(
                          125,
                          Math.round(baseH * (anyoneSpeaking || isHostSpeaking ? 1.15 : 0.72))
                        )}px`,
                      }}
                    />
                  ))}
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#080217]/80 via-[#080217]/25 to-transparent z-10"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#080217]/95 via-[#080217]/55 to-transparent z-10"
                />
              </div>
            )}

            {activeRoom.roomType === 'game_live' && (
              <div className="absolute inset-0 z-0 bg-[#0A051D]">
                {hostScreenTrack ? (
                  <LiveSeatVideo
                    track={hostScreenTrack}
                    isLocal={isHost}
                    mirror={false}
                    fit="contain"
                  />
                ) : activeRoom.coverUrl ? (
                  <img
                    src={activeRoom.coverUrl}
                    alt={activeRoom.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[radial-gradient(circle_at_55%_40%,rgba(56,189,248,0.22),transparent_60%),radial-gradient(circle_at_30%_75%,rgba(168,85,247,0.34),transparent_62%),linear-gradient(155deg,#0B102E_0%,#140836_55%,#09031C_100%)] flex flex-col items-center justify-center p-5 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-[#1C1042]/85 shadow-[0_0_28px_rgba(168,85,247,0.45)] flex items-center justify-center mb-2.5">
                      <Monitor size={26} className="text-[#E879F9]" />
                    </div>
                    <p className="text-sm font-bold text-white">
                      {isHost ? 'Game Screen Ready' : `${activeRoom.hostName}'s Game Stage`}
                    </p>
                    {isHost && (
                      <button
                        type="button"
                        onClick={handleToggleScreenShare}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#7C3AED] text-[11px] font-bold text-white cursor-pointer shadow-[0_0_18px_rgba(124,58,237,0.6)]"
                      >
                        <Monitor size={13} />
                        <span>Share Game Screen</span>
                      </button>
                    )}
                  </div>
                )}
                {studioSettings.stickerBadge && (
                  <span className="absolute top-24 left-3 z-20 px-2.5 py-0.5 rounded-full bg-black/65 border border-[#F4D06F]/65 text-[10px] font-bold text-[#FFF7D6]">
                    {studioSettings.stickerBadge}
                  </span>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#080217]/80 via-[#080217]/25 to-transparent z-10"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#080217]/95 via-[#080217]/55 to-transparent z-10"
                />
              </div>
            )}

            {(activeRoom.roomType === 'multi_guest' ||
              activeRoom.roomType === 'video' ||
              activeRoom.roomType === 'camera') && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 z-0 ${studioSettings.backdropGradient}`}
              >
                {activeRoom.coverUrl && (
                  <img
                    src={activeRoom.coverUrl}
                    alt=""
                    className="w-full h-full object-cover opacity-20"
                  />
                )}
              </div>
            )}

            {/* 2. FLOATING TOP HEADER & STATUS OVERLAYS */}
            <div className="relative z-20 shrink-0">
              <header className="px-3 pt-[max(0.55rem,env(safe-area-inset-top))] pb-1.5 flex items-center justify-between gap-2 bg-[#080217]/40 backdrop-blur-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                      alt={activeRoom.hostName}
                      className={`w-9 h-9 rounded-full object-cover border ${
                        isHostSpeaking ? 'border-[#34D399]' : 'border-[#F4D06F]/80'
                      }`}
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#7C3AED] border border-[#080217] flex items-center justify-center">
                      <Crown size={8} className="text-[#FFF7D6]" />
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-xs sm:text-sm font-extrabold text-white truncate max-w-[130px] sm:max-w-[200px] drop-shadow">
                        {activeRoom.title}
                      </h2>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#EC4899]/85 text-[9.5px] font-bold text-white tabular-nums shrink-0">
                        <Zap size={8} />
                        {formatDuration(sessionSeconds)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-[#E9D5FF] tabular-nums">
                      <span className="truncate max-w-[90px]">
                        {MODE_META[activeRoom.roomType]?.shortLabel || 'LIVE'}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5 text-white font-semibold">
                        <Users size={9} className="text-[#F4D06F]" />
                        {participantCount}
                      </span>
                      {(activeRoom.diamondScore ?? 0) > 0 && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5 text-[#F4D06F] font-bold">
                            <Gem size={9} />
                            {(activeRoom.diamondScore ?? 0).toLocaleString()}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isHost && activeRoom.maxSeats > 0 && (
                    <button
                      type="button"
                      onClick={() => setInviteModalOpen((v) => !v)}
                      className="w-8 h-8 rounded-full bg-black/50 border border-[#A855F7]/65 text-[#F5D0FE] hover:border-[#F4D06F] flex items-center justify-center cursor-pointer"
                      title="Invite Guest"
                      aria-label="Invite Guest"
                    >
                      <UserPlus size={14} />
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => setPkModalOpen((v) => !v)}
                      className="w-8 h-8 rounded-full bg-black/50 border border-[#F4D06F]/55 text-[#F4D06F] hover:border-white flex items-center justify-center cursor-pointer"
                      title="PK Battle"
                      aria-label="PK Battle"
                    >
                      <Swords size={14} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onMinimize}
                    title="Minimize & explore HIRAYA"
                    aria-label="Minimize room"
                    className="w-8 h-8 rounded-full bg-black/50 border border-white/25 text-[#F4D06F] flex items-center justify-center cursor-pointer"
                  >
                    <Minimize2 size={14} />
                  </button>

                  {isHost || isAdmin ? (
                    <button
                      type="button"
                      disabled={endingRoom}
                      onClick={handleEndRoomForAll}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-[10px] font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Power size={11} />
                      <span>{endingRoom ? 'Ending' : 'End'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleLeaveRoom}
                      aria-label="Leave Room"
                      className="w-8 h-8 rounded-full bg-black/55 border border-white/25 text-white hover:bg-[#3A0C18] flex items-center justify-center cursor-pointer"
                    >
                      <LogOut size={13} />
                    </button>
                  )}
                </div>
              </header>

              {/* Compact Sub-header Strip (Status + Host Slots +/-) */}
              <div className="px-3 py-1 flex items-center justify-between gap-2 text-[10px]">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-full bg-black/45 font-semibold ${
                      connState === ConnectionState.Connected
                        ? 'text-[#34D399]'
                        : 'text-[#F4D06F]'
                    }`}
                  >
                    {connState === ConnectionState.Connected
                      ? '● Live'
                      : connState === ConnectionState.Reconnecting
                      ? 'Reconnecting...'
                      : 'Connecting...'}
                  </span>
                  {activeRoom.activeEventTitle && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7C3AED]/90 text-white font-bold">
                      <Sparkles size={9} />
                      {activeRoom.activeEventTitle}
                    </span>
                  )}
                  {activeRoom.isRestricted && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 text-[#F4D06F] font-semibold">
                      <Lock size={9} /> Leadership
                    </span>
                  )}
                </div>

                {(isHost || isAdmin) && (
                  <div
                    className="inline-flex items-center gap-1 bg-black/50 rounded-full px-1.5 py-0.5 shrink-0"
                    title="Adjust Guest Seat Slots"
                  >
                    <span className="text-[9px] font-semibold text-[#F4D06F] px-1">
                      Slots
                    </span>
                    <button
                      type="button"
                      disabled={
                        updatingSeatCount ||
                        activeRoom.maxSeats <=
                          (activeRoom.roomType === 'standard_live' ||
                          activeRoom.roomType === 'game_live'
                            ? 0
                            : 1)
                      }
                      onClick={() => handleAdjustSeatCount(activeRoom.maxSeats - 1)}
                      aria-label="Decrease guest seats"
                      className="w-4 h-4 rounded-full bg-white/15 text-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <Minus size={9} />
                    </button>
                    <span className="min-w-[14px] text-center font-bold text-white tabular-nums">
                      {activeRoom.maxSeats}
                    </span>
                    <button
                      type="button"
                      disabled={
                        updatingSeatCount ||
                        activeRoom.maxSeats >=
                          (MODE_META[activeRoom.roomType]?.maxAllowed ?? MAX_SEATS_LIMIT)
                      }
                      onClick={() => handleAdjustSeatCount(activeRoom.maxSeats + 1)}
                      aria-label="Increase guest seats"
                      className="w-4 h-4 rounded-full bg-white/15 text-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <Plus size={9} />
                    </button>
                  </div>
                )}
              </div>

              {/* Floating Virtual Gift Banner */}
              {floatingGiftBanner && (
                <div className="mx-3 mt-1 rounded-2xl bg-gradient-to-r from-[#5B21B6]/95 via-[#7C3AED]/95 to-[#D97706]/90 border border-[#FFF7D6]/60 px-3 py-1.5 flex items-center justify-between gap-2 shadow-[0_8px_24px_rgba(124,58,237,0.55)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg shrink-0">{floatingGiftBanner.giftIcon}</span>
                    <p className="text-xs font-bold text-white truncate">
                      {floatingGiftBanner.sender} sent {floatingGiftBanner.giftName} to{' '}
                      <span className="text-[#FFF7D6]">{floatingGiftBanner.receiver}</span>
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-[#FFF7D6] shrink-0 tabular-nums">
                    +{floatingGiftBanner.diamonds} 💎
                  </span>
                </div>
              )}

              {/* Active or Pending PK Battle Scoreboard */}
              {activePkBattle && (
                <div className="mx-3 mt-1 rounded-2xl bg-[#160836]/90 border border-[#F4D06F]/55 p-2 space-y-1.5 backdrop-blur-sm">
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
                      <span className="px-2 py-0.5 rounded bg-[#DC2626] text-white text-[10px] font-extrabold tabular-nums">
                        {formatDuration(pkRemainingSec)}
                      </span>
                    )}
                    {activePkBattle.status === 'active' && isHost && (
                      <button
                        type="button"
                        onClick={() => void endPkBattle(activePkBattle)}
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
                            onClick={() => void respondToPkBattle(activePkBattle, true)}
                            className="hiraya-btn-gold px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                          >
                            Accept PK
                          </button>
                          <button
                            type="button"
                            onClick={() => void respondToPkBattle(activePkBattle, false)}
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

            {/* 3. CENTER BORDERLESS MODE STAGE (1:1 PARITY WITH LIVE SETUP) */}
            <div className="relative z-20 flex-1 min-h-0 flex flex-col justify-center">
              {/* MODE 1: MULTI-GUEST / VIDEO LIVE (Left Borderless Host Cam + Right Guest Grid) */}
              {(activeRoom.roomType === 'multi_guest' ||
                activeRoom.roomType === 'video' ||
                activeRoom.roomType === 'camera') && (
                <div className="w-full h-full px-1.5 py-1 grid grid-cols-12 gap-1.5">
                  {/* Left Large Host Camera Tile */}
                  <div
                    className={`${
                      activeRoom.maxSeats > 0 ? 'col-span-6' : 'col-span-12'
                    } relative rounded-2xl overflow-hidden bg-black/35 ${
                      isHostSpeaking ? 'ring-2 ring-[#34D399]' : ''
                    }`}
                  >
                    {hostVideoTrack ? (
                      <LiveSeatVideo
                        track={hostVideoTrack}
                        isLocal={isHost}
                        mirror={isHost && cameraFacingMode === 'user'}
                        filterCss={studioSettings.filterCss}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center">
                        <img
                          src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                          alt={activeRoom.hostName}
                          className={`w-20 h-20 rounded-full object-cover border-2 transition-all duration-150 ${
                            isHostSpeaking
                              ? 'border-[#34D399] tno-voice-ring'
                              : 'border-[#E879F9] shadow-[0_0_24px_rgba(168,85,247,0.65)]'
                          }`}
                        />
                        <span className="mt-2 text-[11px] font-semibold text-[#F5D0FE]">
                          {activeRoom.hostName}
                        </span>
                      </div>
                    )}

                    {/* Top-Left Switch Camera Button for Host */}
                    {isHost && isCameraEnabled && (
                      <button
                        type="button"
                        disabled={flippingCamera}
                        onClick={handleFlipCamera}
                        aria-label="Switch Camera"
                        className="absolute top-2.5 left-2.5 z-20 w-8 h-8 rounded-full bg-black/55 border border-white/35 text-white hover:border-[#F4D06F] flex items-center justify-center cursor-pointer"
                      >
                        <SwitchCamera size={14} />
                      </button>
                    )}

                    {/* Bottom Host Nameplate */}
                    <div className="absolute bottom-2 left-2 right-2 z-20 px-2.5 py-1 rounded-full bg-black/55 flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-white truncate">
                        <Crown size={10} className="text-[#F4D06F] shrink-0" />
                        <span className="truncate">
                          {activeRoom.hostName}
                          {isHost ? ' (You)' : ''}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 w-4 h-4 rounded-full flex items-center justify-center ${
                          isHostMicOn
                            ? 'bg-[#082418] text-[#34D399]'
                            : 'bg-[#311026] text-[#FDA4AF]'
                        }`}
                      >
                        {isHostMicOn ? <Mic size={9} /> : <MicOff size={9} />}
                      </span>
                    </div>
                  </div>

                  {/* Right Frosted Borderless Guest Slot Grid */}
                  {activeRoom.maxSeats > 0 && (
                    <div
                      className={`col-span-6 grid grid-cols-2 ${
                        activeRoom.maxSeats <= 4 ? 'grid-rows-2' : 'auto-rows-fr overflow-y-auto no-scrollbar'
                      } gap-1.5`}
                    >
                      {Array.from({ length: activeRoom.maxSeats }, (_, idx) => {
                        const seat = seatByIndex.get(idx);
                        const videoTrack = seat ? videoTracksByUid[seat.uid] : undefined;
                        const voiceLevel: VoiceLevel = seat
                          ? speakingLevels[seat.uid] ?? 0
                          : 0;
                        const canKick =
                          Boolean(seat) &&
                          seat?.uid !== myAccount.uid &&
                          (isAdmin || isHost);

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
                            voiceLevel={voiceLevel}
                            canKick={canKick}
                            canTakeEmptySeat={
                              !isHost && !(myAccount.isMuted && !isAdmin)
                            }
                            variant="borderless"
                            onTakeSeat={handleTakeSeat}
                            onKickSeat={handleKickSeat}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* MODE 2: STANDARD LIVE (Full-Screen Borderless + Floating Optional Guest Column) */}
              {activeRoom.roomType === 'standard_live' && (
                <div className="relative w-full h-full">
                  {activeRoom.maxSeats > 0 && (
                    <div className="absolute top-2 right-2.5 z-20 flex flex-col gap-1.5">
                      {Array.from({ length: activeRoom.maxSeats }, (_, idx) => {
                        const seat = seatByIndex.get(idx);
                        const videoTrack = seat ? videoTracksByUid[seat.uid] : undefined;
                        const voiceLevel: VoiceLevel = seat
                          ? speakingLevels[seat.uid] ?? 0
                          : 0;
                        const canKick =
                          Boolean(seat) &&
                          seat?.uid !== myAccount.uid &&
                          (isAdmin || isHost);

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
                            voiceLevel={voiceLevel}
                            canKick={canKick}
                            canTakeEmptySeat={
                              !isHost && !(myAccount.isMuted && !isAdmin)
                            }
                            variant="mini"
                            onTakeSeat={handleTakeSeat}
                            onKickSeat={handleKickSeat}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* MODE 3: VOICE ROOM LIVE (Glowing Host Center + Surrounding Circular Guest Nodes) */}
              {activeRoom.roomType === 'voice' && (
                <div className="relative w-full h-full flex flex-col items-center justify-center px-3 py-1">
                  {activeRoom.maxSeats <= 4 ? (
                    <div className="relative z-10 w-full flex items-center justify-between gap-2 max-w-[360px]">
                      {/* Left 2 Guest Circles */}
                      <div className="flex flex-col gap-5 sm:gap-6">
                        {Array.from(
                          { length: Math.min(2, activeRoom.maxSeats) },
                          (_, idx) => {
                            const seat = seatByIndex.get(idx);
                            const voiceLevel: VoiceLevel = seat
                              ? speakingLevels[seat.uid] ?? 0
                              : 0;
                            const canKick =
                              Boolean(seat) &&
                              seat?.uid !== myAccount.uid &&
                              (isAdmin || isHost);
                            return (
                              <LiveSeatTile
                                key={idx}
                                seatIndex={idx}
                                seat={seat}
                                roomType={activeRoom.roomType}
                                myUid={myAccount.uid}
                                isLocalCameraOn={false}
                                localFacingMode={cameraFacingMode}
                                voiceLevel={voiceLevel}
                                canKick={canKick}
                                canTakeEmptySeat={
                                  !isHost && !(myAccount.isMuted && !isAdmin)
                                }
                                variant="voice_circle"
                                onTakeSeat={handleTakeSeat}
                                onKickSeat={handleKickSeat}
                              />
                            );
                          }
                        )}
                      </div>

                      {/* Center Large Glowing Host Avatar + Overlapping "🎤 Host" Pill */}
                      <div className="relative flex flex-col items-center justify-center">
                        <div
                          className={`relative p-1 rounded-full transition-all duration-150 ${
                            isHostSpeaking
                              ? 'bg-gradient-to-b from-[#6EE7B7] via-[#34D399] to-[#059669] shadow-[0_0_38px_rgba(52,211,153,0.85)]'
                              : 'bg-gradient-to-b from-[#F5D0FE] via-[#C084FC] to-[#7C3AED] shadow-[0_0_36px_rgba(217,70,239,0.8)]'
                          }`}
                        >
                          <img
                            src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                            alt={activeRoom.hostName}
                            className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-2 border-[#160535] bg-[#12042B]"
                          />
                        </div>
                        <span className="-mt-3.5 relative z-20 inline-flex items-center gap-1 px-4 py-1 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] border border-[#F5D0FE]/85 shadow-[0_0_16px_rgba(168,85,247,0.8)] text-xs font-bold text-white">
                          {isHostMicOn ? <Mic size={12} /> : <MicOff size={12} />}
                          <span>Host</span>
                        </span>
                        <span className="mt-1.5 text-[11px] font-bold text-[#F5D0FE] drop-shadow">
                          {activeRoom.hostName}
                          {isHost ? ' (You)' : ''}
                        </span>
                      </div>

                      {/* Right 2 Guest Circles */}
                      <div className="flex flex-col gap-5 sm:gap-6">
                        {Array.from(
                          { length: Math.max(0, activeRoom.maxSeats - 2) },
                          (_, i) => {
                            const idx = i + 2;
                            const seat = seatByIndex.get(idx);
                            const voiceLevel: VoiceLevel = seat
                              ? speakingLevels[seat.uid] ?? 0
                              : 0;
                            const canKick =
                              Boolean(seat) &&
                              seat?.uid !== myAccount.uid &&
                              (isAdmin || isHost);
                            return (
                              <LiveSeatTile
                                key={idx}
                                seatIndex={idx}
                                seat={seat}
                                roomType={activeRoom.roomType}
                                myUid={myAccount.uid}
                                isLocalCameraOn={false}
                                localFacingMode={cameraFacingMode}
                                voiceLevel={voiceLevel}
                                canKick={canKick}
                                canTakeEmptySeat={
                                  !isHost && !(myAccount.isMuted && !isAdmin)
                                }
                                variant="voice_circle"
                                onTakeSeat={handleTakeSeat}
                                onKickSeat={handleKickSeat}
                              />
                            );
                          }
                        )}
                      </div>
                    </div>
                  ) : (
                    /* Voice Room >4 Guest Seats: Glowing Host Spotlight + 4-Col Circular Guest Grid */
                    <div className="relative z-10 w-full flex flex-col items-center gap-3 overflow-y-auto no-scrollbar py-1">
                      <div className="relative flex flex-col items-center justify-center shrink-0">
                        <div
                          className={`relative p-1 rounded-full transition-all duration-150 ${
                            isHostSpeaking
                              ? 'bg-gradient-to-b from-[#6EE7B7] via-[#34D399] to-[#059669] shadow-[0_0_36px_rgba(52,211,153,0.85)]'
                              : 'bg-gradient-to-b from-[#F5D0FE] via-[#C084FC] to-[#7C3AED] shadow-[0_0_32px_rgba(217,70,239,0.75)]'
                          }`}
                        >
                          <img
                            src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                            alt={activeRoom.hostName}
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-[#160535] bg-[#12042B]"
                          />
                        </div>
                        <span className="-mt-3 relative z-20 inline-flex items-center gap-1 px-3.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] border border-[#F5D0FE]/85 text-[11px] font-bold text-white">
                          {isHostMicOn ? <Mic size={11} /> : <MicOff size={11} />}
                          <span>Host</span>
                        </span>
                      </div>

                      <div className="w-full grid grid-cols-4 gap-2 px-1">
                        {Array.from({ length: activeRoom.maxSeats }, (_, idx) => {
                          const seat = seatByIndex.get(idx);
                          const voiceLevel: VoiceLevel = seat
                            ? speakingLevels[seat.uid] ?? 0
                            : 0;
                          const canKick =
                            Boolean(seat) &&
                            seat?.uid !== myAccount.uid &&
                            (isAdmin || isHost);
                          return (
                            <LiveSeatTile
                              key={idx}
                              seatIndex={idx}
                              seat={seat}
                              roomType={activeRoom.roomType}
                              myUid={myAccount.uid}
                              isLocalCameraOn={false}
                              localFacingMode={cameraFacingMode}
                              voiceLevel={voiceLevel}
                              canKick={canKick}
                              canTakeEmptySeat={
                                !isHost && !(myAccount.isMuted && !isAdmin)
                              }
                              variant="voice_circle"
                              onTakeSeat={handleTakeSeat}
                              onKickSeat={handleKickSeat}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MODE 4: GAMING LIVE (Full-Bleed Game Canvas + Floating Bottom-Left PiP Host Cam + Optional Co-Player Pills) */}
              {activeRoom.roomType === 'game_live' && (
                <div className="relative w-full h-full">
                  <div className="absolute top-2 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 text-[10.5px] font-bold text-[#FFF7D6]">
                    <Gamepad2 size={12} className="text-[#F4D06F]" />
                    <span className="truncate max-w-[140px]">
                      {activeRoom.title}
                    </span>
                  </div>

                  {activeRoom.maxSeats > 0 && (
                    <div className="absolute top-2 left-3 z-20 flex flex-wrap gap-1.5 max-w-[55%]">
                      {Array.from({ length: activeRoom.maxSeats }, (_, idx) => {
                        const seat = seatByIndex.get(idx);
                        const voiceLevel: VoiceLevel = seat
                          ? speakingLevels[seat.uid] ?? 0
                          : 0;
                        const isSpeaking = voiceLevel > 0 && Boolean(seat?.isMicOn);
                        const isMe = seat?.uid === myAccount.uid;
                        return seat ? (
                          <span
                            key={idx}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-[10px] font-semibold text-white border ${
                              isSpeaking ? 'border-[#34D399]' : 'border-white/20'
                            }`}
                          >
                            <img
                              src={seat.avatarUrl || '/hiraya-emblem.svg'}
                              alt={seat.displayName}
                              className="w-4 h-4 rounded-full object-cover"
                            />
                            <span className="truncate max-w-[60px]">
                              {seat.displayName.split(' ')[0]}
                              {isMe ? ' (You)' : ''}
                            </span>
                            {seat.isMicOn ? (
                              <Mic size={9} className="text-[#34D399]" />
                            ) : (
                              <MicOff size={9} className="text-[#FDA4AF]" />
                            )}
                          </span>
                        ) : !isHost ? (
                          <button
                            key={idx}
                            type="button"
                            disabled={myAccount.isMuted && !isAdmin}
                            onClick={() => handleTakeSeat(idx)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 border border-[#A855F7]/55 text-[10px] font-semibold text-[#E9D5FF] hover:border-[#F4D06F] cursor-pointer disabled:opacity-40"
                          >
                            <Plus size={10} />
                            <span>Squad {idx + 1}</span>
                          </button>
                        ) : null;
                      })}
                    </div>
                  )}

                  {/* Floating Bottom-Left PiP Host Webcam Window */}
                  <div
                    className={`absolute bottom-2 left-3 z-20 w-26 h-20 sm:w-32 sm:h-24 rounded-xl overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.88)] bg-[#14072C] ${
                      isHostSpeaking ? 'ring-2 ring-[#34D399]' : ''
                    }`}
                  >
                    {hostVideoTrack ? (
                      <LiveSeatVideo
                        track={hostVideoTrack}
                        isLocal={isHost}
                        mirror={isHost && cameraFacingMode === 'user'}
                        filterCss={studioSettings.filterCss}
                      />
                    ) : (
                      <img
                        src={activeRoom.hostAvatar || '/hiraya-emblem.svg'}
                        alt={activeRoom.hostName}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {isHost && isCameraEnabled && (
                      <button
                        type="button"
                        disabled={flippingCamera}
                        onClick={handleFlipCamera}
                        aria-label="Flip PiP Camera"
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                      >
                        <SwitchCamera size={10} />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 4. EXPANDABLE HOST / GIFT DRAWERS OVER STAGE */}
            {pkModalOpen && isHost && (
              <div className="relative z-30 mx-3 mb-2 rounded-2xl bg-[#13072B]/96 border border-[#F4D06F]/55 p-3 space-y-2 max-h-[38vh] overflow-y-auto shadow-[0_0_28px_rgba(124,58,237,0.55)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#FFF7D6] flex items-center gap-1.5">
                    <Swords size={13} className="text-[#F4D06F]" />
                    <span>Challenge Active Live Room (3-Min PK)</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setPkModalOpen(false)}
                    className="text-[#C4B5FD] hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                {rooms.filter((r) => r.id !== activeRoom.id).length === 0 ? (
                  <p className="text-[11px] text-[#C4B5FD]">
                    No other live rooms are currently active to challenge right now.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-1.5">
                    {rooms
                      .filter((r) => r.id !== activeRoom.id)
                      .slice(0, 6)
                      .map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          disabled={pkBusy}
                          onClick={() => handleChallengePk(r)}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0419] border border-[#7C3AED]/45 hover:border-[#F4D06F] text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={r.hostAvatar || '/hiraya-emblem.svg'}
                              alt={r.hostName}
                              className="w-7 h-7 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#FFF7D6] truncate">
                                {r.hostName}
                              </p>
                              <p className="text-[10px] text-[#C4B5FD] truncate">
                                {r.title}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-[#F4D06F] shrink-0">
                            Challenge
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}

            {inviteModalOpen && isHost && (
              <div className="relative z-30 mx-3 mb-2 rounded-2xl bg-[#13072B]/96 border border-[#A855F7]/65 p-3 space-y-2 max-h-[38vh] overflow-y-auto shadow-[0_0_28px_rgba(124,58,237,0.55)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#FFF7D6] flex items-center gap-1.5">
                    <UserPlus size={13} className="text-[#F4D06F]" />
                    <span>Invite Member to Stage</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setInviteModalOpen(false)}
                    className="text-[#C4B5FD] hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto">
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
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#0B0419] border border-[#7C3AED]/45 hover:border-[#F4D06F] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={m.profilePicture || '/hiraya-emblem.svg'}
                            alt={m.displayName}
                            className="w-6 h-6 rounded-full object-cover shrink-0"
                          />
                          <span className="text-xs font-semibold text-white truncate">
                            {m.displayName}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-[#F4D06F] shrink-0">
                          Invite
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {giftDrawerOpen && (
              <div className="relative z-30 mx-3 mb-2 rounded-2xl bg-[#13072B]/96 border border-[#F4D06F]/55 p-3 space-y-2.5 max-h-[42vh] overflow-y-auto shadow-[0_0_28px_rgba(124,58,237,0.55)]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Gift size={14} className="text-[#F4D06F]" />
                    <span className="text-xs font-bold text-[#FFF7D6]">
                      Send Virtual Gift
                    </span>
                    <span className="text-[11px] font-bold text-[#F4D06F] tabular-nums">
                      ({(wallet?.diamondBalance ?? 0).toLocaleString()} 💎)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {onNavigateWallet && (
                      <button
                        type="button"
                        onClick={onNavigateWallet}
                        className="text-[11px] font-bold text-[#F4D06F] underline cursor-pointer"
                      >
                        Recharge
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setGiftDrawerOpen(false)}
                      className="text-[#C4B5FD] hover:text-white cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>

                {giftRecipientCandidates.length > 0 ? (
                  <>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-[#C4B5FD]">Send to:</span>
                      <select
                        value={giftReceiverUid || giftRecipientCandidates[0]?.uid}
                        onChange={(e) => setGiftReceiverUid(e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-[#090318] border border-[#7C3AED]/45 text-xs text-[#FFF7D6]"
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
                          className="p-2 rounded-xl bg-[#0B0419] border border-[#7C3AED]/40 hover:border-[#F4D06F] flex flex-col items-center gap-1 text-center cursor-pointer disabled:opacity-50"
                        >
                          <span className="text-xl">{gift.icon}</span>
                          <span className="text-[10px] font-bold text-[#FFF7D6] truncate w-full">
                            {gift.name}
                          </span>
                          <span className="text-[10px] font-extrabold text-[#F4D06F] tabular-nums">
                            {gift.diamonds} 💎
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-[#C4B5FD]">
                    Invite a guest onto a stage slot to send gifts when you are the Host.
                  </p>
                )}
              </div>
            )}

            {/* 5. BOTTOM TRANSLUCENT CHAT, REACTIONS & MEDIA CONTROLS */}
            <div className="relative z-20 shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 bg-gradient-to-t from-[#080217]/95 via-[#080217]/75 to-transparent space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#F4D06F]">
                  <Radio size={10} className="text-[#EC4899]" />
                  <span>
                    {isHost
                      ? `Hosting LIVE · ${activeRoom.maxSeats} guest slots`
                      : `Host: ${activeRoom.hostName}${
                          activeRoom.maxSeats > 0 ? ' · Tap + to join' : ''
                        }`}
                  </span>
                </span>

                {floatingReaction && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED]/55 border border-[#F4D06F]/50 text-sm">
                    {floatingReaction}
                  </span>
                )}
              </div>

              {/* Translucent Room Chat Feed */}
              <div className="max-h-28 sm:max-h-36 overflow-y-auto space-y-1 pr-1 no-scrollbar">
                {mergedMessages.length === 0 ? (
                  <div className="px-2.5 py-1 rounded-xl bg-black/40 text-[11px] text-[#E9D5FF] inline-block">
                    Welcome to{' '}
                    <strong className="text-[#F4D06F]">{activeRoom.title}</strong>!
                  </div>
                ) : (
                  mergedMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="flex items-start gap-1.5 text-[11px] leading-snug"
                    >
                      <div
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl max-w-[94%] ${
                          msg.type === 'gift'
                            ? 'bg-[#3B0764]/85 border border-[#F4D06F]/60'
                            : 'bg-black/45'
                        }`}
                      >
                        {msg.avatar && (
                          <img
                            src={msg.avatar}
                            alt={msg.name}
                            className="w-4 h-4 rounded-full object-cover shrink-0"
                          />
                        )}
                        <span className="font-semibold text-[#F4D06F] shrink-0">
                          {msg.name}:
                        </span>
                        <span
                          className={
                            msg.type === 'reaction'
                              ? 'text-base leading-none'
                              : msg.type === 'join'
                              ? 'text-[#34D399]'
                              : msg.type === 'gift'
                              ? 'text-[#FFF7D6] font-bold'
                              : 'text-[#F7F2FF] break-words'
                          }
                        >
                          {msg.text}
                        </span>
                      </div>
                    </div>
                  ))
                )}
                <div ref={roomChatEndRef} />
              </div>

              {/* Composer + Quick Reactions + Gift */}
              <div className="flex items-center gap-1.5">
                <form
                  onSubmit={handleSendRoomChat}
                  className="flex-1 min-w-0 flex items-center gap-1 bg-black/55 border border-white/15 rounded-full pl-3 pr-1 py-1"
                >
                  <input
                    type="text"
                    value={roomChatInput}
                    onChange={(e) => setRoomChatInput(e.target.value)}
                    maxLength={160}
                    placeholder="Say something..."
                    className="flex-1 bg-transparent text-xs text-[#F7F2FF] placeholder-[#9D8CC7] focus:outline-none min-w-0"
                  />
                  <button
                    type="submit"
                    disabled={!roomChatInput.trim()}
                    aria-label="Send room message"
                    className="w-7 h-7 rounded-full tno-nav-active text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <Send size={12} />
                  </button>
                </form>

                <div className="flex items-center gap-1 shrink-0">
                  {QUICK_REACTIONS.slice(0, 3).map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => publishRoomPacket('reaction', emoji)}
                      className="w-8 h-8 rounded-full bg-black/55 border border-white/15 hover:border-[#F4D06F]/60 text-sm flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setGiftDrawerOpen((v) => !v)}
                  className="hiraya-btn-gold inline-flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-extrabold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Gift size={13} />
                  <span>Gift</span>
                </button>
              </div>

              {/* Bottom Media / Seat Controls Row */}
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                {isHost ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleToggleMic}
                      className={`inline-flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                        isMicEnabled
                          ? 'bg-[#082418]/90 border border-[#34D399]/60 text-[#34D399]'
                          : 'bg-[#2C0B10]/90 border border-[#EF4444]/60 text-[#FCA5A5]'
                      }`}
                    >
                      {isMicEnabled ? <Mic size={13} /> : <MicOff size={13} />}
                      <span>{isMicEnabled ? 'Mic On' : 'Muted'}</span>
                    </button>

                    {isCameraCapableRoom(activeRoom.roomType) && (
                      <>
                        <button
                          type="button"
                          onClick={handleToggleCamera}
                          className={`inline-flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                            isCameraEnabled
                              ? 'tno-nav-active text-white'
                              : 'bg-[#1B0C3A] border border-[#F4D06F]/45 text-[#F4D06F]'
                          }`}
                        >
                          {isCameraEnabled ? (
                            <Video size={13} />
                          ) : (
                            <VideoOff size={13} />
                          )}
                          <span>{isCameraEnabled ? 'Cam On' : 'Cam Off'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={flippingCamera}
                          onClick={handleFlipCamera}
                          title={`Switch Camera (Currently ${
                            cameraFacingMode === 'user' ? 'Front' : 'Back'
                          })`}
                          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-full bg-[#1B0C3A] border border-[#F4D06F]/45 text-[11px] font-semibold text-[#FFF7D6] hover:border-[#F4D06F] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <SwitchCamera size={13} className="text-[#F4D06F]" />
                          <span>
                            {cameraFacingMode === 'user' ? 'Front' : 'Back'}
                          </span>
                        </button>
                      </>
                    )}

                    {activeRoom.roomType === 'game_live' && (
                      <button
                        type="button"
                        onClick={handleToggleScreenShare}
                        className={`inline-flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          isScreenSharing
                            ? 'hiraya-btn-gold font-bold'
                            : 'bg-[#1B0C3A] border border-[#8B5CF6]/55 text-[#DDD6FE]'
                        }`}
                      >
                        {isScreenSharing ? (
                          <MonitorOff size={13} />
                        ) : (
                          <Monitor size={13} />
                        )}
                        <span>{isScreenSharing ? 'Stop Share' : 'Screen'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {mySeat ? (
                      <>
                        <button
                          type="button"
                          onClick={handleToggleMic}
                          className={`inline-flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                            isMicEnabled
                              ? 'bg-[#082418]/90 border border-[#34D399]/60 text-[#34D399]'
                              : 'bg-[#2C0B10]/90 border border-[#EF4444]/60 text-[#FCA5A5]'
                          }`}
                        >
                          {isMicEnabled ? <Mic size={13} /> : <MicOff size={13} />}
                          <span>{isMicEnabled ? 'Mic On' : 'Muted'}</span>
                        </button>

                        {isCameraCapableRoom(activeRoom.roomType) && (
                          <>
                            <button
                              type="button"
                              onClick={handleToggleCamera}
                              className={`inline-flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                isCameraEnabled
                                  ? 'tno-nav-active text-white'
                                  : 'bg-[#1B0C3A] border border-[#F4D06F]/45 text-[#F4D06F]'
                              }`}
                            >
                              {isCameraEnabled ? (
                                <Video size={13} />
                              ) : (
                                <VideoOff size={13} />
                              )}
                              <span>{isCameraEnabled ? 'Cam On' : 'Cam Off'}</span>
                            </button>

                            {myRoomCanFlipCam && (
                              <button
                                type="button"
                                disabled={flippingCamera}
                                onClick={handleFlipCamera}
                                title="Flip Front / Back Camera"
                                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-full bg-[#1B0C3A] border border-[#F4D06F]/45 text-[11px] font-semibold text-[#FFF7D6] cursor-pointer whitespace-nowrap"
                              >
                                <SwitchCamera size={13} className="text-[#F4D06F]" />
                                <span>
                                  {cameraFacingMode === 'user' ? 'Front' : 'Back'}
                                </span>
                              </button>
                            )}
                          </>
                        )}

                        <button
                          type="button"
                          onClick={handleStepDownSeat}
                          className="px-3 h-8 rounded-full bg-black/55 border border-white/20 text-[11px] font-medium text-[#DDD6FE] hover:text-[#F4D06F] cursor-pointer whitespace-nowrap"
                        >
                          Step Down
                        </button>
                      </>
                    ) : (
                      <>
                        {activeRoom.maxSeats > 0 && (
                          <button
                            type="button"
                            disabled={myAccount.isMuted && !isAdmin}
                            onClick={handleQuickTakeSeat}
                            className="tno-nav-active inline-flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-semibold text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
                          >
                            <Mic size={13} />
                            <span>Take Seat</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={requestingSeat || (myAccount.isMuted && !isAdmin)}
                          onClick={handleRequestSeat}
                          className="inline-flex items-center gap-1 px-3 h-8 rounded-full bg-[#1B0C3A] border border-[#F4D06F]/45 text-[11px] font-semibold text-[#F4D06F] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                        >
                          <Hand size={13} />
                          <span>{requestingSeat ? 'Sent' : 'Request'}</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
        ) : joiningRoomId ? (
          <section className="fixed inset-0 z-50 bg-[#080217] flex items-center justify-center px-6">
            <div className="rounded-2xl bg-[#160736] border border-[#A855F7]/70 px-6 py-5 flex items-center gap-3 text-sm font-bold text-[#FFF7D6] shadow-[0_0_28px_rgba(168,85,247,0.45)]">
              <Loader2 size={18} className="animate-spin text-[#F4D06F]" />
              <span>Connecting to Live Stage...</span>
            </div>
          </section>
        ) : (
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
              setNewRoomMaxSeats(MODE_META[nextType].defaultSeats);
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
            restricted={newRoomRestricted}
            onChangeRestricted={setNewRoomRestricted}
            previewVideoRef={previewVideoRef}
            previewCamOn={previewCamOn}
            onTogglePreviewCam={() => setPreviewCamOn((v) => !v)}
            previewFacingMode={previewFacingMode}
            onFlipPreviewCamera={() =>
              setPreviewFacingMode((m) => (m === 'user' ? 'environment' : 'user'))
            }
            previewMicLevel={previewMicLevel}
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
        )
      )}
    </>
  );
});
