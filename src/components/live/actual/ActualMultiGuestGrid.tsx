import { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2,
  Lock,
  Mic,
  Minimize2,
  ShieldCheck,
  Unlock,
  UserMinus,
} from 'lucide-react';
import type { VideoTrack } from 'livekit-client';
import type {
  LiveRoom,
  LiveRoomSeat,
  LiveRoomYouTubeState,
  MemberDirectoryProfile,
} from '../../../types/community';
import {
  GlassHeartPlusIcon,
  getMultiGuestGridLayout,
} from '../MultiGuestStagePreview';
import {
  IsolatedMicWaveAvatarRing,
} from '../MicWaveAvatarRing';
import { useSeatSpeakingLevel } from '../../../utils/liveRoomVolatileStore';
import type {
  MicDecorId,
  MultiGuestLayoutVariant,
  VoiceWaveId,
} from '../liveSetupTypes';
import { SeatBeansPill } from './BeanBadge';
import { AvatarFrameOrnament, SeatBoxFrameCorners } from './AvatarFrameOrnament';

const YouTubeCleanPlayer = lazy(() =>
  import('./YouTubeCleanPlayer').then((m) => ({
    default: m.YouTubeCleanPlayer,
  }))
);

type VoiceLevel = 0 | 1 | 2 | 3;

export const LiveTrackVideoSurface = memo(function LiveTrackVideoSurface({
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
      className={`pointer-events-none w-full h-full transform-gpu ${
        fit === 'cover' ? 'object-cover object-center' : 'object-contain bg-transparent'
      } ${mirror ? '-scale-x-100' : ''}`}
    />
  );
});

const DirectCountdownVideo = memo(function DirectCountdownVideo({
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

export const computeMultiGuestGridLayout = getMultiGuestGridLayout;

interface ActualMultiGuestGridProps {
  room: LiveRoom;
  seats: LiveRoomSeat[];
  members: MemberDirectoryProfile[];
  myUid: string;
  isHost: boolean;
  isMutedAccount: boolean;
  isHostMicOn: boolean;
  isHostSpeaking?: boolean;
  hostVideoTrack?: VideoTrack;
  countdownPreviewStream?: MediaStream | null;
  isLocalCameraOn: boolean;
  localFacingMode: 'user' | 'environment';
  flippingCamera?: boolean;
  localFilterCss?: string;
  backdropGradient?: string;
  layoutVariant?: MultiGuestLayoutVariant;
  micDecorId?: MicDecorId;
  voiceWaveId?: VoiceWaveId;
  mirrorLocalCamera?: boolean;
  videoTracksByUid: Record<string, VideoTrack>;
  speakingLevels?: Record<string, VoiceLevel>;
  networkStatusByUid?: Record<string, 'stable' | 'weak' | 'connecting'>;
  beansByUid?: Record<string, number>;
  lockedSeatsSet: Set<number>;
  onTapEmptySeat: (seatIndex: number) => void;
  onKickSeat: (seatIndex: number) => void;
  onToggleLock: (seatIndex: number) => void;
  onToggleHostCamera?: () => void;
  onFlipHostCamera?: () => void;
  onHostInviteSlot?: (seatIndex: number) => void;
  onTapUserTile?: (uid: string) => void;
  micFrameByUid?: Record<string, string>;
  activeYouTubeVideo?: LiveRoomYouTubeState | null;
  canControlYouTube?: boolean;
  onHostYouTubePlaybackChange?: (next: { isPlaying: boolean; positionSec: number }) => void;
  onYouTubePlaybackProgress?: (snap: { isPlaying: boolean; positionSec: number }) => void;
  onOpenYouTubeSearch?: () => void;
  onCloseYouTube?: () => void;
}

export const ActualMultiGuestGrid = memo(function ActualMultiGuestGrid({
  room,
  seats,
  members,
  myUid,
  isHost,
  isMutedAccount,
  isHostMicOn,
  isHostSpeaking = false,
  hostVideoTrack,
  countdownPreviewStream = null,
  isLocalCameraOn,
  localFacingMode,
  localFilterCss,
  backdropGradient: _backdropGradient = '',
  layoutVariant = 'asymmetric',
  micDecorId = 'heart',
  voiceWaveId = 'none',
  mirrorLocalCamera = true,
  videoTracksByUid,
  speakingLevels = {},
  networkStatusByUid = {},
  beansByUid = {},
  lockedSeatsSet,
  onTapEmptySeat,
  onKickSeat,
  onToggleLock,
  onHostInviteSlot,
  onTapUserTile,
  micFrameByUid = {},
  activeYouTubeVideo = null,
  canControlYouTube = false,
  onHostYouTubePlaybackChange,
  onYouTubePlaybackProgress,
  onOpenYouTubeSearch,
  onCloseYouTube,
}: ActualMultiGuestGridProps) {
  const [isLandscape, setIsLandscape] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth > window.innerHeight && window.innerWidth >= 560
      : false
  );

  useEffect(() => {
    const onResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight && window.innerWidth >= 560);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const seatByIndex = useMemo(() => {
    const map = new Map<number, LiveRoomSeat>();
    for (const s of seats) {
      map.set(s.seatIndex, s);
    }
    return map;
  }, [seats]);

  const memberByUid = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) {
      map.set(m.uid, m);
    }
    return map;
  }, [members]);

  const safeGuestCount = Math.max(1, Math.min(12, room.maxSeats));
  const layout = getMultiGuestGridLayout(safeGuestCount, isLandscape, layoutVariant);
  const hostLevel = memberByUid.get(room.hostUid)?.userLevel;
  const hostHasVideo = Boolean(
    hostVideoTrack && !hostVideoTrack.isMuted && (!isHost || isLocalCameraOn)
  );
  const adminUidSet = useMemo(() => new Set(room.adminIds ?? []), [room.adminIds]);
  const hostNetStatus =
    networkStatusByUid[room.hostUid] ?? room.hostNetworkStatus ?? 'stable';
  const hostIsReconnecting =
    hostNetStatus === 'weak' || hostNetStatus === 'connecting';
  const hostAvatar =
    room.hostAvatar || room.coverUrl || '/hiraya-emblem.svg';
  const denseTile = layout.cols >= 4 && safeGuestCount !== 3;
  const isThreeSlot = safeGuestCount === 2;
  const isSixBoxHero = safeGuestCount === 5 && layoutVariant !== 'equal';
  const [zoomedUid, setZoomedUid] = useState<string | null>(null);
  const tapTrackerRef = useRef<{ uid: string; at: number } | null>(null);
  const lastDoubleToggleAtRef = useRef<number>(0);

  const singleTapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setZoomedUid(null);
    tapTrackerRef.current = null;
    lastDoubleToggleAtRef.current = 0;
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }
  }, [room.id]);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
    };
  }, []);

  const effectiveZoomedState = useMemo(() => {
    if (!zoomedUid) return null;
    if (zoomedUid === room.hostUid) {
      return hostHasVideo && hostVideoTrack
        ? { uid: room.hostUid, globalIdx: 0 }
        : null;
    }
    const targetSeat = seats.find((s) => s.uid === zoomedUid);
    if (!targetSeat || targetSeat.seatIndex < 0 || targetSeat.seatIndex >= safeGuestCount) {
      return null;
    }
    const targetTrack = videoTracksByUid[targetSeat.uid];
    const targetCamActive = Boolean(
      targetTrack &&
        !targetTrack.isMuted &&
        (targetSeat.uid === myUid ? isLocalCameraOn : targetSeat.isCameraOn !== false)
    );
    if (!targetCamActive) return null;
    return { uid: targetSeat.uid, globalIdx: targetSeat.seatIndex + 1 };
  }, [
    zoomedUid,
    room.hostUid,
    hostHasVideo,
    hostVideoTrack,
    seats,
    safeGuestCount,
    videoTracksByUid,
    myUid,
    isLocalCameraOn,
  ]);

  useEffect(() => {
    if (zoomedUid && !effectiveZoomedState) {
      setZoomedUid(null);
    }
  }, [zoomedUid, effectiveZoomedState]);

  const hasYouTubeSpotlight = Boolean(
    activeYouTubeVideo?.videoId && /^[a-zA-Z0-9_-]{11}$/.test(activeYouTubeVideo.videoId)
  );
  const isTileZoomActive = !hasYouTubeSpotlight && Boolean(effectiveZoomedState);
  const isSpotlightActive = hasYouTubeSpotlight || isTileZoomActive;
  const zoomedGlobalIdx = isTileZoomActive ? (effectiveZoomedState?.globalIdx ?? -1) : -1;
  const totalBoxes = 1 + safeGuestCount;
  const stripItemsCount = hasYouTubeSpotlight ? totalBoxes : Math.max(1, totalBoxes - 1);
  const isNineBoxYouTube = hasYouTubeSpotlight && totalBoxes === 9;
  const isFourBoxYouTube = hasYouTubeSpotlight && totalBoxes === 4;
  const stripCols = isNineBoxYouTube
    ? 10
    : hasYouTubeSpotlight
      ? totalBoxes <= 6
        ? totalBoxes
        : 6
      : Math.min(6, stripItemsCount);

  const handleUserTileDoubleTap = useCallback(
    (uid: string, hasOpenCamera: boolean, fromNativeDblClick = false) => {
      const now = Date.now();
      if (!hasOpenCamera) {
        tapTrackerRef.current = null;
        if (singleTapTimerRef.current !== null) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        if (zoomedUid === uid) {
          setZoomedUid(null);
        }
        onTapUserTile?.(uid);
        return;
      }

      if (fromNativeDblClick) {
        if (singleTapTimerRef.current !== null) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        if (now - lastDoubleToggleAtRef.current < 180) return;
        lastDoubleToggleAtRef.current = now;
        tapTrackerRef.current = null;
        setZoomedUid((curr) => (curr === uid ? null : uid));
        return;
      }

      const prev = tapTrackerRef.current;
      if (prev && prev.uid === uid && now - prev.at <= 240) {
        tapTrackerRef.current = null;
        if (singleTapTimerRef.current !== null) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        if (now - lastDoubleToggleAtRef.current < 180) return;
        lastDoubleToggleAtRef.current = now;
        setZoomedUid((curr) => (curr === uid ? null : uid));
        return;
      }

      tapTrackerRef.current = { uid, at: now };
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
      }
      singleTapTimerRef.current = window.setTimeout(() => {
        singleTapTimerRef.current = null;
        if (tapTrackerRef.current?.uid === uid) {
          tapTrackerRef.current = null;
          onTapUserTile?.(uid);
        }
      }, 130);
    },
    [zoomedUid, onTapUserTile]
  );

  const normalGridStyle = useMemo(
    () =>
      isThreeSlot
        ? isLandscape
          ? {
              width: 'min(76cqw, calc(48cqh * 2.7))',
              height: 'min(48cqh, calc(76cqw / 2.7))',
            }
          : {
              width: 'min(88cqw, calc(min(var(--hiraya-grid-h, 48vh), calc(var(--hiraya-stage-h, 100dvh) * 0.21)) * 2.7))',
              height: 'min(var(--hiraya-grid-h, 48vh), calc(var(--hiraya-stage-h, 100dvh) * 0.21), calc(88cqw / 2.7))',
            }
        : isLandscape
          ? {
              width: `min(100cqw, calc(100cqh * (${layout.visualRatio})))`,
              height: `min(100cqh, calc(100cqw / (${layout.visualRatio})))`,
            }
          : {
              width: `min(100cqw, calc(var(--hiraya-grid-h, 48vh) * (${layout.visualRatio})))`,
              height: `min(var(--hiraya-grid-h, 48vh), calc(100cqw / (${layout.visualRatio})))`,
            },
    [isLandscape, isThreeSlot, layout.visualRatio]
  );

  const renderHostTile = (isZoomedSelf: boolean, isStripCompact: boolean) => {
    const hostFrameId = micFrameByUid[room.hostUid] ?? 'hiraya_wings';
    return (
    <div
      key="host-box"
      data-seat-slot-box="true"
      data-stage-uid={room.hostUid}
      onClick={() =>
        handleUserTileDoubleTap(
          room.hostUid,
          Boolean(hostHasVideo && hostVideoTrack),
          false
        )
      }
      onDoubleClick={(e) => {
        e.stopPropagation();
        handleUserTileDoubleTap(
          room.hostUid,
          Boolean(hostHasVideo && hostVideoTrack),
          true
        );
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleUserTileDoubleTap(
            room.hostUid,
            Boolean(hostHasVideo && hostVideoTrack),
            true
          );
        }
      }}
      className={`${
        !isSpotlightActive ? layout.hostClass : ''
      } relative overflow-hidden ${
        hostHasVideo && hostVideoTrack ? 'bg-black/30' : 'bg-white/[0.06]'
      } border-r border-b min-w-0 min-h-0 w-full h-full cursor-pointer select-none touch-manipulation [contain:layout_paint] ${
        hostHasVideo && isHostSpeaking
          ? 'border border-[#34D399]'
          : isZoomedSelf
            ? 'border border-[#C084FC]'
            : 'border-white/14'
      }`}
    >
      <SeatBoxFrameCorners frameId={hostFrameId} compact={isStripCompact} />

      {hostHasVideo && hostVideoTrack ? (
        <div className="relative z-10 w-full h-full">
          <LiveTrackVideoSurface
            track={hostVideoTrack}
            isLocal={isHost}
            mirror={isHost && mirrorLocalCamera && localFacingMode === 'user'}
            filterCss={isHost ? localFilterCss : undefined}
          />
        </div>
      ) : isHost && isLocalCameraOn && countdownPreviewStream ? (
        <div className="relative z-10 w-full h-full">
          <DirectCountdownVideo
            stream={countdownPreviewStream}
            mirror={mirrorLocalCamera && localFacingMode === 'user'}
            filterCss={localFilterCss}
          />
        </div>
      ) : (
        <div className="relative z-10 w-full h-full flex items-center justify-center p-1">
          <AvatarFrameOrnament frameId={hostFrameId} compact={isStripCompact}>
            <IsolatedMicWaveAvatarRing
              uid={room.hostUid}
              micOn={isHostMicOn}
              voiceWaveId={voiceWaveId}
              compact={isStripCompact || (isThreeSlot && !isZoomedSelf) || (denseTile && !isSixBoxHero)}
            >
              <img
                src={hostAvatar}
                alt={room.hostName}
                decoding="async"
                className={`${
                  isStripCompact
                    ? 'w-7 h-7 sm:w-8 sm:h-8'
                    : (isThreeSlot && !isZoomedSelf) || (denseTile && !isSixBoxHero)
                      ? 'w-9 h-9 sm:w-11 sm:h-11'
                      : isSixBoxHero || !layout.compactTile
                        ? 'w-14 h-14 sm:w-18 sm:h-18'
                        : 'w-11 h-11 sm:w-13 sm:h-13'
                } rounded-full object-cover ring-1 ring-white/35`}
              />
            </IsolatedMicWaveAvatarRing>
          </AvatarFrameOrnament>
        </div>
      )}

      {hostIsReconnecting && (
        <div className="absolute inset-0 z-25 bg-black/55 flex items-center justify-center pointer-events-none">
          <Loader2 size={18} className="animate-spin text-[#F4D06F]" />
        </div>
      )}

      {/* Top Row: Beans Counter (Left) + Level / Restore Zoom (Right) */}
      <div
        className={`absolute ${
          isStripCompact ? 'top-0.5 left-0.5 right-0.5' : 'top-1 left-1 right-1'
        } z-30 flex items-center justify-between gap-1 pointer-events-none`}
      >
        <div className="pointer-events-auto">
          <SeatBeansPill
            count={beansByUid[room.hostUid] ?? 0}
            compact={isStripCompact || denseTile}
          />
        </div>

        <div className="flex items-center gap-1 shrink-0 pointer-events-auto">
          {hostLevel !== undefined && hostLevel > 0 && !isStripCompact && (
            <span className="px-1.5 py-0.5 rounded-full bg-black/50 border border-white/15 text-[8.5px] font-extrabold text-[#FDE68A] tabular-nums">
              Lv.{hostLevel}
            </span>
          )}

          {isZoomedSelf && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomedUid(null);
              }}
              aria-label="Restore grid view"
              title="Restore grid"
              className="w-6 h-6 rounded-full bg-black/65 text-[#F4D06F] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <Minimize2 size={11} />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Row: Host Badge + Name (Left) & Open Mic Icon ONLY when unmuted */}
      <div
        className={`absolute ${
          isStripCompact ? 'bottom-0.5 left-0.5 right-0.5' : 'bottom-1 left-1 right-1'
        } z-30 flex items-center justify-between gap-1 pointer-events-none`}
      >
        <div className="inline-flex items-center gap-1 min-w-0 max-w-[82%]">
          <span
            className={`${
              isStripCompact && !isFourBoxYouTube ? 'px-1 text-[7px]' : 'px-1.5 text-[8.5px]'
            } py-0 rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#0D9488] font-extrabold text-white shrink-0 leading-tight`}
          >
            Host
          </span>
          {(!isStripCompact || isFourBoxYouTube) && (
            <span className="text-[9.5px] font-semibold text-white truncate drop-shadow">
              {room.hostName}
            </span>
          )}
        </div>

        {isHostMicOn && (
          <span
            aria-label="Host Microphone Active"
            className={`${
              isStripCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'
            } rounded-full flex items-center justify-center shrink-0 transition-colors ${
              isHostSpeaking
                ? 'bg-[#10B981]/90 text-[#041D13]'
                : 'bg-black/60 text-[#34D399]'
            }`}
          >
            <Mic size={isStripCompact ? 7.5 : 8.5} />
          </span>
        )}
      </div>
    </div>
    );
  };

  const renderGuestTile = (idx: number, isZoomedSelf: boolean, isStripCompact: boolean) => {
    const seat = seatByIndex.get(idx);
    const isMe = seat?.uid === myUid;
    const videoTrack = seat ? videoTracksByUid[seat.uid] : undefined;
    const isCamActive = Boolean(
      seat &&
        videoTrack &&
        !videoTrack.isMuted &&
        (isMe ? isLocalCameraOn : seat.isCameraOn !== false)
    );
    const voiceLevel = seat ? speakingLevels[seat.uid] ?? 0 : 0;
    const isSpeaking = voiceLevel > 0 && Boolean(seat?.isMicOn);
    const isLocked = lockedSeatsSet.has(idx);
    const memberLevel = seat ? memberByUid.get(seat.uid)?.userLevel : undefined;
    const isSeatAdmin = Boolean(seat && adminUidSet.has(seat.uid));
    const seatNetStatus = seat
      ? networkStatusByUid[seat.uid] ?? seat.networkStatus ?? 'stable'
      : 'stable';
    const seatIsReconnecting =
      seatNetStatus === 'weak' || seatNetStatus === 'connecting';

    if (seat) {
      const seatAvatar = seat.avatarUrl || '/hiraya-emblem.svg';
      const guestFrameId = micFrameByUid[seat.uid] ?? 'none';
      return (
        <div
          key={`guest-slot-${idx}`}
          data-seat-slot-box="true"
          data-stage-uid={seat.uid}
          onClick={() =>
            handleUserTileDoubleTap(
              seat.uid,
              Boolean(isCamActive && videoTrack),
              false
            )
          }
          onDoubleClick={(e) => {
            e.stopPropagation();
            handleUserTileDoubleTap(
              seat.uid,
              Boolean(isCamActive && videoTrack),
              true
            );
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleUserTileDoubleTap(
                seat.uid,
                Boolean(isCamActive && videoTrack),
                true
              );
            }
          }}
          className={`relative overflow-hidden flex flex-col items-center justify-center p-1 cursor-pointer select-none touch-manipulation min-w-0 min-h-0 w-full h-full bg-white/[0.06] border-r border-b border-white/14 [contain:layout_paint] ${
            isCamActive && isSpeaking
              ? 'ring-1 ring-inset ring-[#34D399]/80'
              : isZoomedSelf
                ? 'ring-1 ring-inset ring-[#C084FC]/80'
                : ''
          }`}
        >
          <SeatBoxFrameCorners frameId={guestFrameId} compact={isStripCompact} />
          {isCamActive && videoTrack ? (
            <div className="absolute inset-0 z-0">
              <LiveTrackVideoSurface
                track={videoTrack}
                isLocal={isMe}
                mirror={isMe && mirrorLocalCamera && localFacingMode === 'user'}
                filterCss={isMe ? localFilterCss : undefined}
              />
            </div>
          ) : (
            <AvatarFrameOrnament frameId={guestFrameId} compact={isStripCompact}>
              <IsolatedMicWaveAvatarRing
                uid={seat.uid}
                micOn={seat.isMicOn}
                voiceWaveId={voiceWaveId}
                compact={isStripCompact || (isThreeSlot && !isZoomedSelf) || denseTile}
              >
                <img
                  src={seatAvatar}
                  alt={seat.displayName}
                  decoding="async"
                  className={`relative z-10 rounded-full object-cover ${
                    isStripCompact
                      ? 'w-7 h-7 sm:w-8 sm:h-8'
                      : (isThreeSlot && !isZoomedSelf) || denseTile
                        ? 'w-8 h-8 sm:w-9 sm:h-9'
                        : layout.compactTile
                          ? 'w-10 h-10 sm:w-12 sm:h-12'
                          : 'w-12 h-12 sm:w-14 sm:h-14'
                  } ring-1 ring-white/35`}
                />
              </IsolatedMicWaveAvatarRing>
            </AvatarFrameOrnament>
          )}

          {seatIsReconnecting && (
            <div className="absolute inset-0 z-20 bg-black/55 flex items-center justify-center pointer-events-none">
              <Loader2 size={15} className="animate-spin text-[#F4D06F]" />
            </div>
          )}

          {/* Top Left Seat Number + Admin + Level / Top Right Beans Counter & Host Kick */}
          <div
            className={`absolute ${
              isStripCompact ? 'top-0.5 left-0.5 right-0.5' : 'top-1 left-1 right-1'
            } z-25 flex items-center justify-between gap-0.5`}
          >
            <div className="flex items-center gap-0.5 min-w-0">
              <span className="text-[9.5px] font-semibold text-white/75 tabular-nums shrink-0 drop-shadow">
                {idx + 1}
              </span>
              {isSeatAdmin && (
                <span
                  title="Room Admin"
                  className="w-3.5 h-3.5 rounded-full bg-[#7C3AED]/85 flex items-center justify-center shrink-0"
                >
                  <ShieldCheck size={7.5} className="text-[#F4D06F]" />
                </span>
              )}
              {memberLevel !== undefined && !isStripCompact && (
                <span className="px-1 py-0 rounded-full bg-black/50 text-[7.5px] font-bold text-[#E9D5FF] flex items-center justify-center tabular-nums shrink-0">
                  {memberLevel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <SeatBeansPill
                count={beansByUid[seat.uid] ?? 0}
                compact={isStripCompact || denseTile || (isThreeSlot && !isZoomedSelf)}
              />

              {isHost && seat.uid !== myUid && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onKickSeat(idx);
                  }}
                  aria-label={`Remove guest ${idx + 1}`}
                  title="Remove guest from seat"
                  className="w-4 h-4 rounded-full bg-black/65 text-[#FDA4AF] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <UserMinus size={8} />
                </button>
              )}

              {isZoomedSelf && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoomedUid(null);
                  }}
                  aria-label="Restore grid view"
                  title="Restore grid"
                  className="w-5.5 h-5.5 rounded-full bg-black/65 text-[#F4D06F] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <Minimize2 size={10} />
                </button>
              )}
            </div>
          </div>

          {/* Bottom Row: Guest Name (Left) & Open Mic Icon ONLY when Mic is Unmuted */}
          <div
            className={`absolute ${
              isStripCompact ? 'bottom-0.5 left-0.5 right-0.5' : 'bottom-1 left-1 right-1'
            } z-25 flex items-center justify-between gap-1 pointer-events-none`}
          >
            {!isStripCompact || isFourBoxYouTube ? (
              <span className="text-[9px] font-semibold text-white/95 truncate drop-shadow max-w-[76%]">
                {seat.displayName}
              </span>
            ) : (
              <span />
            )}

            {seat.isMicOn && (
              <span
                aria-label="Mic active"
                className={`${
                  isStripCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'
                } rounded-full flex items-center justify-center shrink-0 ${
                  isSpeaking
                    ? 'bg-[#10B981]/90 text-[#041D13]'
                    : 'bg-black/60 text-[#34D399]'
                }`}
              >
                <Mic size={isStripCompact ? 7.5 : 8.5} />
              </span>
            )}
          </div>
        </div>
      );
    }

    // Empty Guest Seat: Translucent dark-glass tile + top-left subtle index + centered Glass Heart (+)
    const canHostInvite = isHost && !isLocked && Boolean(onHostInviteSlot);
    const canGuestJoin = !isHost && !isLocked && !isMutedAccount;
    const isInteractive = canHostInvite || canGuestJoin;

    return (
      <div
        key={`guest-slot-${idx}`}
        data-seat-slot-box="true"
        className="relative overflow-hidden flex flex-col items-center justify-center p-1 select-none min-w-0 min-h-0 w-full h-full bg-white/[0.06] hover:bg-white/[0.12] border-r border-b border-white/14"
      >
        <span
          className={`absolute ${
            isStripCompact ? 'top-0.5 left-1 text-[8.5px]' : 'top-1 left-1.5 text-[10px]'
          } z-10 font-medium text-white/60 tabular-nums pointer-events-none`}
        >
          {idx + 1}
        </span>

        {isHost && (
          <button
            type="button"
            onClick={() => onToggleLock(idx)}
            aria-label={isLocked ? `Unlock seat ${idx + 1}` : `Lock seat ${idx + 1}`}
            title={isLocked ? 'Unlock seat' : 'Lock seat'}
            className={`absolute ${
              isStripCompact ? 'top-0.5 right-0.5 w-4 h-4' : 'top-1 right-1 w-4.5 h-4.5'
            } z-20 rounded-full flex items-center justify-center cursor-pointer ${
              isLocked
                ? 'bg-[#3A0C18]/85 text-[#FDA4AF]'
                : 'bg-black/30 text-white/55 hover:text-[#F4D06F]'
            }`}
          >
            {isLocked ? <Unlock size={isStripCompact ? 7 : 8.5} /> : <Lock size={isStripCompact ? 7 : 8.5} />}
          </button>
        )}

        <button
          type="button"
          disabled={!isInteractive}
          onClick={() => {
            if (canHostInvite && onHostInviteSlot) {
              onHostInviteSlot(idx);
            } else if (canGuestJoin) {
              onTapEmptySeat(idx);
            }
          }}
          aria-label={
            isLocked
              ? `Seat ${idx + 1} locked`
              : canHostInvite
                ? `Invite to seat ${idx + 1}`
                : `Seat ${idx + 1}`
          }
          className="w-full h-full flex items-center justify-center cursor-pointer disabled:cursor-default active:scale-[0.97] transition-transform duration-75"
        >
          <GlassHeartPlusIcon
            decorId={micDecorId}
            locked={isLocked}
            size={
              isStripCompact
                ? 28
                : isThreeSlot
                  ? 32
                  : denseTile
                    ? 36
                    : layout.compactTile
                      ? 40
                      : 48
            }
          />
        </button>
      </div>
    );
  };

  // SPOTLIGHT / YOUTUBE ACTIVE MODE: Full-width 16:9 YouTube (or zoomed cam) + crisp 6-column compact seat grid directly beneath
  if (isSpotlightActive) {
    return (
      <div className="w-full flex flex-col">
        {hasYouTubeSpotlight && activeYouTubeVideo && (
          <div
            data-seat-slot-box="true"
            data-youtube-spotlight-box="true"
            className="relative w-full aspect-video bg-black overflow-hidden shrink-0"
          >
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
                onHostPlaybackChange={onHostYouTubePlaybackChange}
                onPlaybackProgress={onYouTubePlaybackProgress}
                onOpenSearch={onOpenYouTubeSearch}
                onClose={onCloseYouTube}
              />
            </Suspense>
          </div>
        )}

        {isTileZoomActive && zoomedGlobalIdx === 0 && (
          <div className="w-full aspect-video max-h-[34vh] overflow-hidden shrink-0">
            {renderHostTile(true, false)}
          </div>
        )}

        {isTileZoomActive && zoomedGlobalIdx > 0 && (
          <div className="w-full aspect-video max-h-[34vh] overflow-hidden shrink-0">
            {renderGuestTile(zoomedGlobalIdx - 1, true, false)}
          </div>
        )}

        {/* Seat Grid Below YouTube / Zoomed Tile: 4x1, 6x1, 9 (5 top + 4 centered bottom), 12 (6x2) */}
        <div
          style={{
            gridTemplateColumns: `repeat(${stripCols}, minmax(0, 1fr))`,
          }}
          className={`w-full grid border-t border-white/14 bg-transparent ${
            isNineBoxYouTube ? '' : 'border-l'
          }`}
        >
          {(hasYouTubeSpotlight || zoomedGlobalIdx !== 0) && (
            <div
              className={`aspect-square ${
                isNineBoxYouTube ? 'col-span-2 border-l border-white/14' : ''
              }`}
            >
              {renderHostTile(false, true)}
            </div>
          )}

          {Array.from({ length: safeGuestCount }, (_, slotIdx) => {
            const globalIdx = slotIdx + 1;
            if (isTileZoomActive && globalIdx === zoomedGlobalIdx) return null;
            const nineSeatClass = isNineBoxYouTube
              ? slotIdx === 4
                ? 'col-start-2 col-span-2 border-l border-white/14'
                : 'col-span-2'
              : '';
            return (
              <div
                key={`strip-slot-${slotIdx}`}
                className={`aspect-square ${nineSeatClass}`}
              >
                {renderGuestTile(slotIdx, false, true)}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // STANDARD MULTI-GUEST GRID (4, 6, 9, 12 Seats)
  return (
    <div
      style={{ containerType: isLandscape ? 'size' : 'inline-size' }}
      className={
        isLandscape
          ? 'w-full flex-1 px-0 py-0 flex items-center justify-center min-h-0'
          : 'w-full px-0 py-0 flex flex-col items-center'
      }
    >
      <div
        style={normalGridStyle}
        className={`relative overflow-hidden bg-transparent border-t border-l border-white/14 grid ${layout.gridClass} mx-auto ${
          isThreeSlot ? 'rounded-xl' : ''
        }`}
      >
        {renderHostTile(false, false)}
        {Array.from({ length: safeGuestCount }, (_, slotIdx) =>
          renderGuestTile(slotIdx, false, false)
        )}
      </div>
    </div>
  );
});
