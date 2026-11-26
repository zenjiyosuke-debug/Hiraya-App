import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Minimize2,
  Plus,
  ShieldCheck,
  SwitchCamera,
  Unlock,
  UserMinus,
  Video,
  VideoOff,
} from 'lucide-react';
import type { VideoTrack } from 'livekit-client';
import type {
  LiveRoom,
  LiveRoomSeat,
  LiveRoomYouTubeState,
  MemberDirectoryProfile,
} from '../../../types/community';
import {
  computeGridRowSlices,
  getMultiGuestGridLayout,
} from '../MultiGuestStagePreview';
import { YouTubeCleanPlayer } from './YouTubeCleanPlayer';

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

function getSpotlightOtherRowCounts(otherCount: number): readonly number[] {
  switch (Math.max(1, Math.min(13, otherCount))) {
    case 1:
      return [1];
    case 2:
      return [2];
    case 3:
      return [3];
    case 4:
      return [4];
    case 5:
      return [2, 3];
    case 6:
      return [3, 3];
    case 7:
      return [3, 4];
    case 8:
      return [4, 4];
    case 9:
      return [4, 5];
    case 10:
      return [5, 5];
    case 11:
      return [5, 6];
    case 12:
      return [6, 6];
    case 13:
    default:
      return [6, 7];
  }
}

function getSpotlightHeightPct(otherCount: number): number {
  if (otherCount <= 4) return 72;
  if (otherCount <= 8) return 64;
  return 58;
}

export const computeMultiGuestGridLayout = getMultiGuestGridLayout;

interface ActualMultiGuestGridProps {
  room: LiveRoom;
  seats: LiveRoomSeat[];
  members: MemberDirectoryProfile[];
  myUid: string;
  isHost: boolean;
  isMutedAccount: boolean;
  isHostMicOn: boolean;
  isHostSpeaking: boolean;
  hostVideoTrack?: VideoTrack;
  isLocalCameraOn: boolean;
  localFacingMode: 'user' | 'environment';
  flippingCamera?: boolean;
  localFilterCss?: string;
  backdropGradient?: string;
  videoTracksByUid: Record<string, VideoTrack>;
  speakingLevels: Record<string, VoiceLevel>;
  networkStatusByUid?: Record<string, 'stable' | 'weak' | 'connecting'>;
  lockedSeatsSet: Set<number>;
  onTapEmptySeat: (seatIndex: number) => void;
  onKickSeat: (seatIndex: number) => void;
  onToggleLock: (seatIndex: number) => void;
  onToggleHostCamera?: () => void;
  onFlipHostCamera?: () => void;
  onHostInviteSlot?: (seatIndex: number) => void;
  onTapUserTile?: (uid: string) => void;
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
  isHostSpeaking,
  hostVideoTrack,
  isLocalCameraOn,
  localFacingMode,
  flippingCamera = false,
  localFilterCss,
  backdropGradient = '',
  videoTracksByUid,
  speakingLevels,
  networkStatusByUid = {},
  lockedSeatsSet,
  onTapEmptySeat,
  onKickSeat,
  onToggleLock,
  onToggleHostCamera,
  onFlipHostCamera,
  onHostInviteSlot,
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
  const layout = getMultiGuestGridLayout(safeGuestCount, isLandscape);
  const rowSlices = useMemo(
    () => computeGridRowSlices(layout.rowCounts),
    [layout.rowCounts]
  );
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
  const denseTile = layout.cols >= 5;
  const isThreeSlot = safeGuestCount === 2;
  const [zoomedUid, setZoomedUid] = useState<string | null>(null);
  const tapTrackerRef = useRef<{ uid: string; at: number } | null>(null);
  const lastDoubleToggleAtRef = useRef<number>(0);

  useEffect(() => {
    setZoomedUid(null);
    tapTrackerRef.current = null;
    lastDoubleToggleAtRef.current = 0;
  }, [room.id]);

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
  const otherCount = hasYouTubeSpotlight ? totalBoxes : Math.max(1, totalBoxes - 1);
  const spotlightHeightPct = getSpotlightHeightPct(otherCount);
  const spotlightHeightCss =
    hasYouTubeSpotlight && !isLandscape
      ? 'min(calc(100cqw * 9 / 16), 72%)'
      : `${spotlightHeightPct}%`;
  const otherRowSlices = useMemo(
    () => computeGridRowSlices(getSpotlightOtherRowCounts(otherCount)),
    [otherCount]
  );

  const getSlotWrapperStyle = useCallback(
    (globalIdx: number) => {
      if (isSpotlightActive) {
        if (isTileZoomActive && globalIdx === zoomedGlobalIdx) {
          return {
            order: -1,
            width: '100%',
            height: spotlightHeightCss,
          } as const;
        }
        const compactIdx = hasYouTubeSpotlight
          ? globalIdx
          : globalIdx < zoomedGlobalIdx
            ? globalIdx
            : globalIdx - 1;
        const slice =
          otherRowSlices.find(
            (s) => compactIdx >= s.startItemIndex && compactIdx < s.startItemIndex + s.cols
          ) ?? otherRowSlices[0];
        const rowCols = slice?.cols ?? 1;
        return {
          order: compactIdx,
          width: rowCols === 1 ? '100%' : `calc((100% - 0.5px) / ${rowCols})`,
          height: `calc((100% - ${spotlightHeightCss} - 0.5px) / ${otherRowSlices.length})`,
        } as const;
      }

      const slice =
        rowSlices.find(
          (s) => globalIdx >= s.startItemIndex && globalIdx < s.startItemIndex + s.cols
        ) ?? rowSlices[0];
      const rowCols = slice?.cols ?? 1;
      const totalRows = rowSlices.length;
      return {
        order: globalIdx,
        width: rowCols === 1 ? '100%' : `calc((100% - 0.5px) / ${rowCols})`,
        height: totalRows === 1 ? '100%' : `calc((100% - 0.5px) / ${totalRows})`,
      } as const;
    },
    [
      isSpotlightActive,
      isTileZoomActive,
      hasYouTubeSpotlight,
      zoomedGlobalIdx,
      spotlightHeightCss,
      otherRowSlices,
      rowSlices,
    ]
  );

  const handleUserTileDoubleTap = useCallback(
    (uid: string, hasOpenCamera: boolean, fromNativeDblClick = false) => {
      const now = Date.now();
      if (!hasOpenCamera) {
        tapTrackerRef.current = null;
        if (zoomedUid === uid) {
          setZoomedUid(null);
        }
        return;
      }

      if (fromNativeDblClick) {
        if (now - lastDoubleToggleAtRef.current < 180) return;
        lastDoubleToggleAtRef.current = now;
        tapTrackerRef.current = null;
        setZoomedUid((curr) => (curr === uid ? null : uid));
        return;
      }

      const prev = tapTrackerRef.current;
      if (prev && prev.uid === uid && now - prev.at <= 420) {
        tapTrackerRef.current = null;
        if (now - lastDoubleToggleAtRef.current < 180) return;
        lastDoubleToggleAtRef.current = now;
        setZoomedUid((curr) => (curr === uid ? null : uid));
        return;
      }

      tapTrackerRef.current = { uid, at: now };
    },
    [zoomedUid]
  );

  const gridStyle = useMemo(
    () =>
      isSpotlightActive
        ? isLandscape
          ? {
              width: '100%',
              height: '100%',
            }
          : {
              width: '100%',
              height: 'var(--hiraya-grid-h, 48vh)',
              maxHeight: 'var(--hiraya-grid-h, 48vh)',
            }
        : isThreeSlot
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
    [isSpotlightActive, isLandscape, isThreeSlot, layout.visualRatio]
  );

  const renderHostTile = (isZoomedSelf: boolean, isStripCompact: boolean) => (
        <div
          key="host-box"
          data-seat-slot-box="true"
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
          className={`relative rounded-md overflow-hidden bg-[#150633]/42 min-w-0 min-h-0 w-full h-full cursor-pointer select-none touch-manipulation [contain:layout_paint] ${
            isHostSpeaking
              ? 'ring-1 ring-inset ring-[#34D399]/75'
              : isZoomedSelf
                ? 'ring-1 ring-inset ring-[#C084FC]/80'
                : 'ring-1 ring-inset ring-white/10'
          }`}
        >
          {/* Soft Translucent Backdrop When Host Camera Is Off */}
          {(!hostHasVideo || !hostVideoTrack) && (
            <div className={`absolute inset-0 opacity-40 ${backdropGradient}`}>
              <div className="absolute inset-0 bg-[#0D0322]/25 pointer-events-none" />
            </div>
          )}

          {hostHasVideo && hostVideoTrack ? (
            <div className="relative z-10 w-full h-full">
              <LiveTrackVideoSurface
                track={hostVideoTrack}
                isLocal={isHost}
                mirror={isHost && localFacingMode === 'user'}
                filterCss={isHost ? localFilterCss : undefined}
              />
            </div>
          ) : (
            <div className="relative z-10 w-full h-full flex items-center justify-center p-1">
              <img
                src={hostAvatar}
                alt={room.hostName}
                decoding="async"
                className={`${
                  isStripCompact
                    ? 'w-7 h-7 sm:w-9 sm:h-9'
                    : (isThreeSlot && !isZoomedSelf) || denseTile
                      ? 'w-8 h-8 sm:w-10 sm:h-10'
                      : layout.compactTile
                        ? 'w-11 h-11 sm:w-13 sm:h-13'
                        : 'w-13 h-13 sm:w-16 sm:h-16'
                } rounded-full object-cover ${
                  isHostSpeaking
                    ? 'ring-2 ring-[#34D399]'
                    : 'ring-1 ring-[#E879F9]/75'
                }`}
              />
            </div>
          )}

          {/* Subtle Uniform Edge Vignette (skipped on compact 3-slot for crispness) */}
          {!isThreeSlot && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-15 bg-[radial-gradient(ellipse_112%_96%_at_50%_45%,transparent_64%,rgba(9,2,26,0.28)_100%)]"
            />
          )}

          {hostIsReconnecting && (
            <div className="absolute inset-0 z-25 bg-black/55 flex items-center justify-center pointer-events-none">
              <Loader2 size={18} className="animate-spin text-[#F4D06F]" />
            </div>
          )}

          {/* Top-Left Crown Icon + Level Number / Top-Right Camera Icons */}
          <div
            className={`absolute ${
              isThreeSlot && !isZoomedSelf ? 'top-1 left-1 right-1' : 'top-1.5 left-1.5 right-1.5'
            } z-30 flex items-center justify-between gap-1 pointer-events-none`}
          >
            <div className="flex items-center gap-1">
              <span
                aria-label="Host"
                className={`${
                  isThreeSlot && !isZoomedSelf ? 'w-4 h-4' : 'w-5 h-5'
                } rounded-full bg-gradient-to-r from-[#7C3AED]/90 to-[#A855F7]/90 flex items-center justify-center text-[#F4D06F]`}
              >
                <Crown size={isThreeSlot && !isZoomedSelf ? 8 : 10} />
              </span>
              {hostLevel !== undefined && (
                <span className="px-1 py-0.5 rounded-full bg-black/55 text-[8px] font-extrabold text-[#F4D06F] tabular-nums">
                  {hostLevel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 pointer-events-auto">
              {isHost && onToggleHostCamera ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleHostCamera();
                    }}
                    aria-label={hostHasVideo ? 'Turn Camera Off' : 'Turn Camera On'}
                    className={`${
                      isThreeSlot && !isZoomedSelf ? 'w-4.5 h-4.5' : 'w-6 h-6'
                    } rounded-full bg-black/55 text-white hover:text-[#F4D06F] flex items-center justify-center cursor-pointer`}
                  >
                    {hostHasVideo ? (
                      <Video size={isThreeSlot && !isZoomedSelf ? 9 : 11} />
                    ) : (
                      <VideoOff size={isThreeSlot && !isZoomedSelf ? 9 : 11} className="text-[#FDA4AF]" />
                    )}
                  </button>
                  {onFlipHostCamera && (
                    <button
                      type="button"
                      disabled={flippingCamera}
                      onClick={(e) => {
                        e.stopPropagation();
                        onFlipHostCamera();
                      }}
                      aria-label="Flip Front or Back Camera"
                      className={`${
                        isThreeSlot && !isZoomedSelf ? 'w-4.5 h-4.5' : 'w-6 h-6'
                      } rounded-full bg-black/55 text-white hover:text-[#F4D06F] disabled:opacity-50 flex items-center justify-center cursor-pointer`}
                    >
                      <SwitchCamera size={isThreeSlot && !isZoomedSelf ? 9 : 11} />
                    </button>
                  )}
                </>
              ) : (
                <span
                  className={`${
                    isThreeSlot && !isZoomedSelf ? 'w-4 h-4' : 'w-5 h-5'
                  } rounded-full flex items-center justify-center ${
                    hostHasVideo
                      ? 'bg-[#07271A]/65 text-[#34D399]'
                      : 'bg-black/50 text-[#C4B5FD]'
                  }`}
                >
                  {hostHasVideo ? (
                    <Video size={isThreeSlot && !isZoomedSelf ? 8 : 10} />
                  ) : (
                    <VideoOff size={isThreeSlot && !isZoomedSelf ? 8 : 10} />
                  )}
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

          {isZoomedSelf && (
            <div className="absolute bottom-1.5 left-1.5 z-30 pointer-events-none max-w-[65%]">
              <span className="inline-block px-2 py-0.5 rounded-full bg-black/60 text-[10px] font-bold text-white truncate max-w-full">
                {room.hostName}
              </span>
            </div>
          )}

          {/* Bottom-Right Mic Icon Only */}
          <div className="absolute bottom-1.5 right-1.5 z-30 pointer-events-none">
            <span
              aria-label={isHostMicOn ? 'Host Microphone Active' : 'Host Microphone Muted'}
              className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                !isHostMicOn
                  ? 'bg-rose-500/80 text-white'
                  : isHostSpeaking
                    ? 'bg-[#10B981]/70 text-[#041D13]'
                    : 'bg-black/55 text-[#E9D5FF]'
              }`}
            >
              {isHostMicOn ? <Mic size={10} /> : <MicOff size={10} />}
            </span>
          </div>
        </div>
  );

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
            return (
              <div
                key={`guest-slot-${idx}`}
                data-seat-slot-box="true"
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
                className={`relative rounded-md overflow-hidden flex flex-col items-center justify-center p-1 cursor-pointer select-none touch-manipulation min-w-0 min-h-0 w-full h-full bg-[#150633]/42 [contain:layout_paint] ${
                  isSpeaking
                    ? 'ring-1 ring-inset ring-[#34D399]/75'
                    : isZoomedSelf
                      ? 'ring-1 ring-inset ring-[#C084FC]/80'
                      : isMe
                        ? 'ring-1 ring-inset ring-[#F4D06F]/55'
                        : 'ring-1 ring-inset ring-white/10'
                }`}
              >
                {isCamActive && videoTrack ? (
                  <div className="absolute inset-0 z-0">
                    <LiveTrackVideoSurface
                      track={videoTrack}
                      isLocal={isMe}
                      mirror={isMe && localFacingMode === 'user'}
                      filterCss={isMe ? localFilterCss : undefined}
                    />
                  </div>
                ) : (
                  <>
                    <div className="absolute inset-0 bg-[#150633]/35 pointer-events-none" />
                    <img
                      src={seatAvatar}
                      alt={seat.displayName}
                      decoding="async"
                      className={`relative z-10 rounded-full object-cover ${
                        isStripCompact
                          ? 'w-7 h-7 sm:w-9 sm:h-9'
                          : (isThreeSlot && !isZoomedSelf) || denseTile
                            ? 'w-8 h-8 sm:w-9 sm:h-9'
                            : layout.compactTile
                              ? 'w-10 h-10 sm:w-12 sm:h-12'
                              : 'w-12 h-12 sm:w-14 sm:h-14'
                      } ${
                        isSpeaking
                          ? 'ring-2 ring-[#34D399]/80'
                          : 'ring-1 ring-[#E879F9]/70'
                      }`}
                    />
                  </>
                )}
                {!isThreeSlot && (
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_112%_96%_at_50%_45%,transparent_64%,rgba(9,2,26,0.28)_100%)] pointer-events-none" />
                )}

                {seatIsReconnecting && (
                  <div className="absolute inset-0 z-20 bg-black/55 flex items-center justify-center pointer-events-none">
                    <Loader2 size={15} className="animate-spin text-[#F4D06F]" />
                  </div>
                )}

                {/* Top Left Seat Number + Admin Icon + Level Number / Top Right Cam & Host Kick */}
                <div className="absolute top-1 left-1 right-1 z-25 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5 min-w-0">
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-black/55 text-[8.5px] font-extrabold text-[#F4D06F] flex items-center justify-center tabular-nums shrink-0">
                      {idx + 1}
                    </span>
                    {isSeatAdmin && (
                      <span
                        title="Room Admin"
                        className="w-4 h-4 rounded-full bg-[#7C3AED]/85 flex items-center justify-center shrink-0"
                      >
                        <ShieldCheck size={8} className="text-[#F4D06F]" />
                      </span>
                    )}
                    {memberLevel !== undefined && (
                      <span className="px-1 h-4 rounded-full bg-black/50 text-[8px] font-bold text-[#E9D5FF] flex items-center justify-center tabular-nums shrink-0">
                        {memberLevel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center ${
                        isCamActive
                          ? 'bg-[#07271A]/65 text-[#34D399]'
                          : 'bg-black/50 text-[#E9D5FF]'
                      }`}
                      title={isCamActive ? 'Camera On' : 'Camera Off'}
                    >
                      {isCamActive ? <Video size={8} /> : <VideoOff size={8} />}
                    </span>

                    {isHost && seat.uid !== myUid && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onKickSeat(idx);
                        }}
                        aria-label={`Remove guest ${idx + 1}`}
                        title="Remove guest from seat"
                        className="w-4 h-4 rounded-full bg-black/70 text-[#FDA4AF] hover:text-white flex items-center justify-center cursor-pointer"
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

                {isZoomedSelf && (
                  <div className="absolute bottom-1.5 left-1.5 z-25 pointer-events-none max-w-[65%]">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-black/60 text-[10px] font-bold text-white truncate max-w-full">
                      {seat.displayName}
                    </span>
                  </div>
                )}

                {/* Bottom-Right Mic Icon Only */}
                <span
                  aria-label={seat.isMicOn ? 'Mic active' : 'Mic muted'}
                  className={`absolute bottom-1 right-1 z-10 w-4.5 h-4.5 rounded-full flex items-center justify-center ${
                    !seat.isMicOn
                      ? 'bg-rose-500/80 text-white'
                      : isSpeaking
                        ? 'bg-[#10B981]/70 text-[#041D13]'
                        : 'bg-black/55 text-[#E879F9]'
                  }`}
                >
                  {seat.isMicOn ? <Mic size={9} /> : <MicOff size={9} />}
                </span>
              </div>
            );
          }

          // Empty Guest Seat (Borderless, Number + Icons Only)
          const canHostInvite = isHost && !isLocked && Boolean(onHostInviteSlot);
          const canGuestJoin = !isHost && !isLocked && !isMutedAccount;
          const isInteractive = canHostInvite || canGuestJoin;

          return (
            <div
              key={`guest-slot-${idx}`}
              data-seat-slot-box="true"
              className="relative rounded-md overflow-hidden flex flex-col items-center justify-center p-1 select-none min-w-0 min-h-0 w-full h-full bg-[#150633]/42 hover:bg-[#1D0944]/55 ring-1 ring-inset ring-white/10"
            >
              <span className="absolute top-1 left-1 z-10 min-w-[16px] h-4 px-1 rounded-full bg-black/38 text-[8.5px] font-bold text-[#C4B5FD] flex items-center justify-center tabular-nums">
                {idx + 1}
              </span>

              {isHost ? (
                <button
                  type="button"
                  onClick={() => onToggleLock(idx)}
                  aria-label={isLocked ? `Unlock seat ${idx + 1}` : `Lock seat ${idx + 1}`}
                  title={isLocked ? 'Unlock seat' : 'Lock seat'}
                  className={`absolute top-1 right-1 z-20 w-4.5 h-4.5 rounded-full flex items-center justify-center cursor-pointer ${
                    isLocked
                      ? 'bg-[#3A0C18]/85 text-[#FDA4AF]'
                      : 'bg-black/45 text-[#E9D5FF] hover:text-[#F4D06F]'
                  }`}
                >
                  {isLocked ? <Unlock size={8.5} /> : <Lock size={8.5} />}
                </button>
              ) : (
                <span className="absolute top-1 right-1 z-10 w-4 h-4 rounded-full bg-black/35 text-[#A78BFA]/80 flex items-center justify-center">
                  <MicOff size={8} />
                </span>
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
                className="w-full h-full flex items-center justify-center cursor-pointer disabled:cursor-default active:scale-[0.98] transition-transform"
              >
                <div
                  className={`rounded-full flex items-center justify-center ${
                    isLocked
                      ? 'bg-[#311026]/80 text-[#FDA4AF]'
                      : 'bg-[#3B147E]/70 text-white/95'
                  } ${
                    isStripCompact
                      ? 'w-5.5 h-5.5'
                      : isThreeSlot
                        ? 'w-6 h-6'
                        : layout.compactTile
                          ? 'w-7 h-7'
                          : 'w-9 h-9'
                  }`}
                >
                  {isLocked ? (
                    <Lock size={isStripCompact || isThreeSlot ? 10 : layout.compactTile ? 12 : 14} />
                  ) : (
                    <Plus size={isStripCompact || isThreeSlot ? 12 : layout.compactTile ? 14 : 18} />
                  )}
                </div>
              </button>
            </div>
          );
  };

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
        style={gridStyle}
        className={`relative overflow-hidden bg-[#09021A]/25 flex flex-wrap content-start mx-auto ${
          isThreeSlot && !isSpotlightActive ? 'rounded-xl border border-white/10' : ''
        }`}
      >
        {hasYouTubeSpotlight && activeYouTubeVideo && (
          <div
            key="youtube-spotlight-wrap"
            style={{
              order: -1,
              width: '100%',
              height: spotlightHeightCss,
            }}
            className="box-border p-[1px] min-w-0 min-h-0 shrink-0 grow-0"
          >
            <div
              data-seat-slot-box="true"
              data-youtube-spotlight-box="true"
              className="relative rounded-md overflow-hidden bg-black min-w-0 min-h-0 w-full h-full ring-1 ring-inset ring-[#C084FC]/80"
            >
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
            </div>
          </div>
        )}

        <div
          key="host-slot-wrap"
          style={getSlotWrapperStyle(0)}
          className="box-border p-[1px] min-w-0 min-h-0 shrink-0 grow-0"
        >
          {renderHostTile(
            isTileZoomActive && zoomedGlobalIdx === 0,
            isSpotlightActive && (!isTileZoomActive || zoomedGlobalIdx !== 0) && otherCount >= 5
          )}
        </div>

        {Array.from({ length: safeGuestCount }, (_, slotIdx) => {
          const globalIdx = slotIdx + 1;
          const isZoomedSelf = isTileZoomActive && globalIdx === zoomedGlobalIdx;
          const isStripCompact = isSpotlightActive && !isZoomedSelf && otherCount >= 5;
          return (
            <div
              key={`guest-slot-wrap-${slotIdx}`}
              style={getSlotWrapperStyle(globalIdx)}
              className="box-border p-[1px] min-w-0 min-h-0 shrink-0 grow-0"
            >
              {renderGuestTile(slotIdx, isZoomedSelf, isStripCompact)}
            </div>
          );
        })}
      </div>
    </div>
  );
});

