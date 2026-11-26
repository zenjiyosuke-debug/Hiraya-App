import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Lock,
  Mic,
  MicOff,
  Plus,
  Unlock,
  UserMinus,
  Video,
  VideoOff,
} from 'lucide-react';
import type { VideoTrack } from 'livekit-client';
import type { LiveRoom, LiveRoomSeat, MemberDirectoryProfile } from '../../../types/community';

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
      className={`w-full h-full ${
        fit === 'contain' ? 'object-contain bg-[#090218]' : 'object-cover'
      } ${mirror ? '-scale-x-100' : ''}`}
    />
  );
});

export interface MultiGuestGridLayoutSpec {
  columns: number;
  rowsTemplate: string;
  hostSpanClass: string;
}

export function computeMultiGuestGridLayout(
  guestSlotCount: number,
  isLandscape: boolean
): MultiGuestGridLayoutSpec {
  const count = Math.max(1, Math.min(12, guestSlotCount));

  if (isLandscape) {
    if (count <= 2) {
      return {
        columns: 2,
        rowsTemplate: 'repeat(2, minmax(0, 1fr))',
        hostSpanClass: 'row-span-2',
      };
    }
    if (count <= 4) {
      return {
        columns: 4,
        rowsTemplate: 'repeat(2, minmax(0, 1fr))',
        hostSpanClass: 'col-span-2 row-span-2',
      };
    }
    if (count <= 6) {
      return {
        columns: 4,
        rowsTemplate: 'repeat(2, minmax(0, 1fr))',
        hostSpanClass: 'col-span-1 row-span-2',
      };
    }
    if (count <= 8) {
      return {
        columns: 3,
        rowsTemplate: 'repeat(3, minmax(0, 1fr))',
        hostSpanClass: 'col-span-1',
      };
    }
    if (count <= 10) {
      return {
        columns: 4,
        rowsTemplate: 'repeat(3, minmax(0, 1fr))',
        hostSpanClass: 'col-span-2',
      };
    }
    return {
      columns: 4,
      rowsTemplate: 'repeat(4, minmax(0, 1fr))',
      hostSpanClass: 'col-span-2 row-span-2',
    };
  }

  // Portrait borderless adaptive tessellations (0 gaps for 2, 4, 6, 8, 10, 12)
  if (count <= 2) {
    return {
      columns: 2,
      rowsTemplate: '1.32fr 1fr',
      hostSpanClass: 'col-span-2',
    };
  }
  if (count <= 4) {
    return {
      columns: 2,
      rowsTemplate: '1.25fr 1fr 1fr',
      hostSpanClass: 'col-span-2',
    };
  }
  if (count <= 6) {
    return {
      columns: 3,
      rowsTemplate: '1.22fr 1fr 1fr',
      hostSpanClass: 'col-span-3',
    };
  }
  if (count <= 8) {
    return {
      columns: 3,
      rowsTemplate: 'repeat(3, minmax(0, 1fr))',
      hostSpanClass: 'col-span-1',
    };
  }
  if (count <= 10) {
    return {
      columns: 3,
      rowsTemplate: 'repeat(4, minmax(0, 1fr))',
      hostSpanClass: 'col-span-2',
    };
  }
  return {
    columns: 3,
    rowsTemplate: '1.2fr repeat(4, minmax(0, 1fr))',
    hostSpanClass: 'col-span-3',
  };
}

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
  localFilterCss?: string;
  videoTracksByUid: Record<string, VideoTrack>;
  speakingLevels: Record<string, VoiceLevel>;
  lockedSeatsSet: Set<number>;
  onTapEmptySeat: (seatIndex: number) => void;
  onKickSeat: (seatIndex: number) => void;
  onToggleLock: (seatIndex: number) => void;
  onTapUserTile: (uid: string) => void;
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
  localFilterCss,
  videoTracksByUid,
  speakingLevels,
  lockedSeatsSet,
  onTapEmptySeat,
  onKickSeat,
  onToggleLock,
  onTapUserTile,
}: ActualMultiGuestGridProps) {
  const [isLandscape, setIsLandscape] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );

  useEffect(() => {
    const onResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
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

  const layout = computeMultiGuestGridLayout(room.maxSeats, isLandscape);
  const compact = room.maxSeats >= 8;
  const hostLevel = memberByUid.get(room.hostUid)?.userLevel;
  const hostHasVideo = Boolean(hostVideoTrack && !hostVideoTrack.isMuted);

  return (
    <div
      className="relative w-full flex-1 min-h-0 overflow-hidden"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
        gridTemplateRows: layout.rowsTemplate,
        gap: '2px',
      }}
    >
      {/* PERMANENT SEPARATE HOST BOX (NEVER COUNTED IN GUEST SLOTS) */}
      <div
        onClick={() => onTapUserTile(room.hostUid)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTapUserTile(room.hostUid);
          }
        }}
        className={`relative overflow-hidden bg-[#160535]/78 backdrop-blur-xs flex flex-col justify-between cursor-pointer select-none ${layout.hostSpanClass} ${
          isHostSpeaking ? 'ring-1 ring-inset ring-[#34D399]' : ''
        }`}
      >
        {hostHasVideo && hostVideoTrack ? (
          <div className="absolute inset-0 z-0">
            <LiveTrackVideoSurface
              track={hostVideoTrack}
              isLocal={isHost}
              mirror={isHost && localFacingMode === 'user'}
              filterCss={isHost ? localFilterCss : undefined}
            />
            <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
          </div>
        ) : (
          <div className="absolute inset-0 z-0 flex items-center justify-center p-2">
            <img
              src={room.hostAvatar || '/hiraya-emblem.svg'}
              alt={room.hostName}
              className={`${
                compact ? 'w-11 h-11 sm:w-12 sm:h-12' : 'w-14 h-14 sm:w-16 sm:h-16'
              } rounded-full object-cover border transition-colors ${
                isHostSpeaking
                  ? 'border-[#34D399] tno-voice-ring'
                  : 'border-[#F4D06F]/75'
              }`}
            />
          </div>
        )}

        {/* Top Badges */}
        <div className="relative z-10 px-1.5 pt-1.5 flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED]/90 to-[#A855F7]/90 text-[9px] font-extrabold text-white">
            <Crown size={8.5} className="text-[#F4D06F]" />
            <span>Host</span>
          </span>

          <div className="flex items-center gap-1">
            {hostLevel !== undefined && (
              <span className="px-1.5 py-0.5 rounded-full bg-black/50 text-[8.5px] font-bold text-[#F4D06F]">
                Lv.{hostLevel}
              </span>
            )}
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center ${
                hostHasVideo
                  ? 'bg-[#07271A]/85 text-[#34D399]'
                  : 'bg-black/55 text-[#C4B5FD]'
              }`}
            >
              {hostHasVideo ? <Video size={8.5} /> : <VideoOff size={8.5} />}
            </span>
          </div>
        </div>

        {/* Bottom Overlay */}
        <div className="relative z-10 px-1.5 pb-1 pt-2 flex items-center justify-between gap-1 bg-gradient-to-t from-black/75 to-transparent">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/45 backdrop-blur-xs text-[9.5px] font-bold text-white truncate max-w-full">
            {isHostMicOn ? (
              <Mic size={8.5} className="text-[#34D399] shrink-0" />
            ) : (
              <MicOff size={8.5} className="text-[#FDA4AF] shrink-0" />
            )}
            <span className="truncate">
              {room.hostName}
              {isHost ? ' (You)' : ''}
            </span>
          </span>
        </div>
      </div>

      {/* GUEST SEATS (2 | 4 | 6 | 8 | 10 | 12 — STRICTLY EXCLUDING HOST) */}
      {Array.from({ length: room.maxSeats }, (_, idx) => {
        const seat = seatByIndex.get(idx);
        const isMe = seat?.uid === myUid;
        const videoTrack = seat ? videoTracksByUid[seat.uid] : undefined;
        const isCamActive = Boolean(
          seat &&
            videoTrack &&
            !videoTrack.isMuted &&
            (isMe ? isLocalCameraOn : seat.isCameraOn)
        );
        const voiceLevel = seat ? speakingLevels[seat.uid] ?? 0 : 0;
        const isSpeaking = voiceLevel > 0 && Boolean(seat?.isMicOn);
        const isLocked = lockedSeatsSet.has(idx);
        const memberLevel = seat ? memberByUid.get(seat.uid)?.userLevel : undefined;

        if (seat) {
          return (
            <div
              key={idx}
              onClick={() => onTapUserTile(seat.uid)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onTapUserTile(seat.uid);
                }
              }}
              className={`relative overflow-hidden bg-[#14052F]/74 backdrop-blur-xs flex flex-col justify-between cursor-pointer select-none ${
                isSpeaking ? 'ring-1 ring-inset ring-[#34D399]' : ''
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
                  <div className="absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
                </div>
              ) : (
                <div className="absolute inset-0 z-0 flex items-center justify-center p-1.5">
                  <img
                    src={seat.avatarUrl || '/hiraya-emblem.svg'}
                    alt={seat.displayName}
                    className={`${
                      compact ? 'w-10 h-10 sm:w-11 sm:h-11' : 'w-12 h-12 sm:w-14 sm:h-14'
                    } rounded-full object-cover border transition-colors ${
                      isSpeaking
                        ? 'border-[#34D399] tno-voice-ring'
                        : isMe
                        ? 'border-[#F4D06F]'
                        : 'border-[#C084FC]/65'
                    }`}
                  />
                </div>
              )}

              {/* Top Mic / Cam / Host Remove Control */}
              <div className="relative z-10 px-1.5 pt-1 flex items-center justify-between gap-1">
                <span className="px-1.5 py-0.5 rounded-full bg-black/45 text-[8.5px] font-semibold text-[#E9D5FF]">
                  {memberLevel !== undefined ? `Lv.${memberLevel}` : `G${idx + 1}`}
                </span>

                <div className="flex items-center gap-0.5 shrink-0">
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center ${
                      isCamActive
                        ? 'bg-[#07271A]/85 text-[#34D399]'
                        : 'bg-black/55 text-[#C4B5FD]'
                    }`}
                    title={isCamActive ? 'Camera On' : 'Camera Off'}
                  >
                    {isCamActive ? <Video size={8.5} /> : <VideoOff size={8.5} />}
                  </span>

                  {isHost && seat.uid !== myUid && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onKickSeat(idx);
                      }}
                      aria-label={`Remove ${seat.displayName}`}
                      title="Remove guest from seat"
                      className="w-4 h-4 rounded-full bg-black/70 text-[#FDA4AF] hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <UserMinus size={8.5} />
                    </button>
                  )}
                </div>
              </div>

              {/* Bottom Nameplate */}
              <div className="relative z-10 px-1.5 pb-1 pt-1.5 flex items-center justify-between gap-1 bg-gradient-to-t from-black/75 to-transparent">
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/45 backdrop-blur-xs text-[9px] font-semibold text-white truncate max-w-full">
                  {seat.isMicOn ? (
                    <Mic size={8} className="text-[#34D399] shrink-0" />
                  ) : (
                    <MicOff size={8} className="text-[#FDA4AF] shrink-0" />
                  )}
                  <span className="truncate">
                    {seat.displayName.split(' ')[0]}
                    {isMe ? ' (You)' : ''}
                  </span>
                </span>
              </div>
            </div>
          );
        }

        // Empty Guest Seat
        return (
          <div
            key={idx}
            className="relative overflow-hidden bg-[#12042B]/58 backdrop-blur-xs flex flex-col justify-between select-none"
          >
            <div className="relative z-10 px-1.5 pt-1 flex items-center justify-between">
              <span className="text-[8.5px] font-semibold text-[#C4B5FD]/80">
                {isLocked ? 'Locked' : `Seat ${idx + 1}`}
              </span>
              {isHost && (
                <button
                  type="button"
                  onClick={() => onToggleLock(idx)}
                  aria-label={isLocked ? `Unlock seat ${idx + 1}` : `Lock seat ${idx + 1}`}
                  title={isLocked ? 'Unlock seat' : 'Lock seat'}
                  className={`w-4.5 h-4.5 rounded-full flex items-center justify-center cursor-pointer ${
                    isLocked
                      ? 'bg-[#3A0C18]/85 text-[#FDA4AF]'
                      : 'bg-black/45 text-[#E9D5FF] hover:text-[#F4D06F]'
                  }`}
                >
                  {isLocked ? <Unlock size={8.5} /> : <Lock size={8.5} />}
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={isLocked || isHost || isMutedAccount}
              onClick={() => onTapEmptySeat(idx)}
              aria-label={
                isLocked
                  ? `Seat ${idx + 1} locked`
                  : isHost
                  ? `Open seat ${idx + 1}`
                  : `Join guest seat ${idx + 1}`
              }
              className="relative z-10 flex-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:cursor-default group"
            >
              <span
                className={`${
                  compact ? 'w-7 h-7' : 'w-8.5 h-8.5'
                } rounded-full flex items-center justify-center transition-transform ${
                  isLocked
                    ? 'bg-[#311026]/80 text-[#FDA4AF]'
                    : 'bg-[#3B147E]/75 group-hover:bg-[#5B21B6] group-hover:scale-105 text-[#F5D0FE]'
                }`}
              >
                {isLocked ? (
                  <Lock size={compact ? 11 : 13} />
                ) : (
                  <Plus size={compact ? 13 : 16} />
                )}
              </span>
              <span className="text-[8.5px] font-semibold text-[#E9D5FF]/75">
                {isLocked
                  ? 'Locked'
                  : isHost
                  ? 'Open'
                  : room.accessMode === 'private'
                  ? 'Request'
                  : 'Join'}
              </span>
            </button>

            <div className="h-2" />
          </div>
        );
      })}
    </div>
  );
});
