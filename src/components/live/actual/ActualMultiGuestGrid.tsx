import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Plus,
  ShieldCheck,
  SwitchCamera,
  Unlock,
  UserMinus,
  Video,
  VideoOff,
} from 'lucide-react';
import type { VideoTrack } from 'livekit-client';
import type { LiveRoom, LiveRoomSeat, MemberDirectoryProfile } from '../../../types/community';
import { getMultiGuestGridLayout } from '../MultiGuestStagePreview';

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
  onTapUserTile,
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
  const hostLevel = memberByUid.get(room.hostUid)?.userLevel;
  const hostHasVideo = Boolean(
    hostVideoTrack && !hostVideoTrack.isMuted && (!isHost || isLocalCameraOn)
  );
  const adminUidSet = useMemo(() => new Set(room.adminIds ?? []), [room.adminIds]);
  const hostNetStatus =
    networkStatusByUid[room.hostUid] ?? room.hostNetworkStatus ?? 'stable';
  const hostIsReconnecting =
    hostNetStatus === 'weak' || hostNetStatus === 'connecting';

  return (
    <div className="w-full flex-1 px-2 py-1 flex flex-col min-h-0">
      <div
        className={`relative w-full h-full min-h-0 rounded-2xl overflow-hidden grid ${layout.gridClass} gap-1 transition-all duration-200`}
      >
        {/* PERMANENT SEPARATE HOST VIDEO BOX (IDENTICAL TO LIVE SETUP) */}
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
          className={`${layout.hostClass} relative rounded-xl overflow-hidden bg-[#13052E]/85 border transition-all duration-200 min-w-0 min-h-0 cursor-pointer select-none ${
            isHostSpeaking
              ? 'border-[#34D399] ring-1 ring-inset ring-[#34D399]'
              : 'border-[#C084FC]/30'
          }`}
        >
          {/* Backdrop + Cover Fallback Layer */}
          <div className={`absolute inset-0 ${backdropGradient}`}>
            {room.coverUrl && (
              <img
                src={room.coverUrl}
                alt={room.title}
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
            )}
          </div>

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
            <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-2 text-center">
              <img
                src={room.hostAvatar || room.coverUrl || '/hiraya-emblem.svg'}
                alt={room.hostName}
                className={`w-12 h-12 sm:w-16 sm:h-16 rounded-full object-cover border transition-colors ${
                  isHostSpeaking
                    ? 'border-[#34D399] tno-voice-ring shadow-[0_0_18px_rgba(52,211,153,0.55)]'
                    : 'border-[#E879F9]/75 shadow-[0_0_16px_rgba(168,85,247,0.45)]'
                }`}
              />
              <span className="mt-1.5 text-[10px] font-semibold text-[#F5D0FE]">
                Camera Off
              </span>
              {isHost && onToggleHostCamera && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleHostCamera();
                  }}
                  className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7C3AED]/85 text-[9.5px] font-bold text-white cursor-pointer"
                >
                  <Video size={10} />
                  <span>Cam On</span>
                </button>
              )}
            </div>
          )}

          {hostIsReconnecting && (
            <div className="absolute inset-0 z-25 bg-black/65 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1 pointer-events-none">
              <Loader2 size={18} className="animate-spin text-[#F4D06F]" />
              <span className="px-2 py-0.5 rounded-full bg-black/70 border border-[#F4D06F]/40 text-[9px] font-extrabold text-[#FFF7D6] tracking-wide">
                Connecting
              </span>
            </div>
          )}

          {/* Top-Left HOST Badge + Level / Quick Camera Controls */}
          <div className="absolute top-1.5 left-1.5 right-1.5 z-30 flex items-center justify-between gap-1 pointer-events-none">
            <div className="flex items-center gap-1">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED]/90 to-[#A855F7]/90 border border-[#F4D06F]/55 text-[9px] font-extrabold text-[#FFF7D6] tracking-wide">
                <Crown size={9} className="text-[#F4D06F]" />
                <span>HOST</span>
              </span>
              {hostLevel !== undefined && (
                <span className="px-1.5 py-0.5 rounded-full bg-black/55 border border-white/10 text-[8.5px] font-bold text-[#F4D06F]">
                  Lv.{hostLevel}
                </span>
              )}
            </div>

            {isHost && onToggleHostCamera ? (
              <div className="flex items-center gap-1 pointer-events-auto">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleHostCamera();
                  }}
                  aria-label={hostHasVideo ? 'Turn Camera Off' : 'Turn Camera On'}
                  className="w-6 h-6 rounded-full bg-black/55 border border-white/20 text-white hover:border-[#F4D06F] flex items-center justify-center cursor-pointer"
                >
                  {hostHasVideo ? (
                    <Video size={11} />
                  ) : (
                    <VideoOff size={11} className="text-[#FDA4AF]" />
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
                    className="w-6 h-6 rounded-full bg-black/55 border border-white/20 text-white hover:border-[#F4D06F] disabled:opacity-50 flex items-center justify-center cursor-pointer"
                  >
                    <SwitchCamera size={11} />
                  </button>
                )}
              </div>
            ) : (
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center border border-white/15 ${
                  hostHasVideo
                    ? 'bg-[#07271A]/85 text-[#34D399]'
                    : 'bg-black/55 text-[#C4B5FD]'
                }`}
              >
                {hostHasVideo ? <Video size={10} /> : <VideoOff size={10} />}
              </span>
            )}
          </div>

          {/* Bottom Host Nameplate + Seat Mode Subtitle + Mic Indicator */}
          <div className="absolute bottom-0 inset-x-0 z-30 px-1.5 py-1.5 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-center justify-between gap-1">
            <div className="min-w-0 text-left">
              <p className="text-[10px] font-bold text-white truncate leading-tight">
                {room.hostName}
                {isHost ? ' (You)' : ''}
              </p>
              <p className="text-[8.5px] font-medium text-[#DDD6FE]/85 truncate leading-tight">
                {room.accessMode === 'private' ? 'Private Seats' : 'Public Seats'} ·{' '}
                {safeGuestCount}G
              </p>
            </div>

            <span
              aria-label={isHostMicOn ? 'Host Microphone Active' : 'Host Microphone Muted'}
              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                !isHostMicOn
                  ? 'bg-rose-500/75 text-white'
                  : isHostSpeaking
                    ? 'bg-[#10B981]/85 text-[#041D13]'
                    : 'bg-black/60 text-[#E9D5FF]'
              }`}
            >
              {isHostMicOn ? <Mic size={10} /> : <MicOff size={10} />}
            </span>
          </div>
        </div>

        {/* EXACT N GUEST SLOTS (HOST EXCLUDED, IDENTICAL APPEARANCE TO SETUP) */}
        {Array.from({ length: safeGuestCount }, (_, idx) => {
          const seat = seatByIndex.get(idx);
          const isEven = idx % 2 === 0;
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
          const isSeatAdmin = Boolean(seat && adminUidSet.has(seat.uid));
          const seatNetStatus = seat
            ? networkStatusByUid[seat.uid] ?? seat.networkStatus ?? 'stable'
            : 'stable';
          const seatIsReconnecting =
            seatNetStatus === 'weak' || seatNetStatus === 'connecting';

          if (seat) {
            return (
              <div
                key={`guest-slot-${idx}`}
                onClick={() => onTapUserTile(seat.uid)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onTapUserTile(seat.uid);
                  }
                }}
                className={`relative rounded-xl overflow-hidden border flex flex-col items-center justify-center p-1 cursor-pointer select-none min-w-0 min-h-0 transition-all duration-150 ${
                  isEven ? 'bg-[#1E0A47]/65' : 'bg-[#170738]/65'
                } ${
                  isSpeaking
                    ? 'border-[#34D399] ring-1 ring-inset ring-[#34D399]'
                    : isMe
                      ? 'border-[#F4D06F]/60'
                      : 'border-white/10'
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
                  <img
                    src={seat.avatarUrl || '/hiraya-emblem.svg'}
                    alt={seat.displayName}
                    className="absolute inset-0 w-full h-full object-cover opacity-85"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35 pointer-events-none" />

                {seatIsReconnecting && (
                  <div className="absolute inset-0 z-20 bg-black/65 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1 pointer-events-none">
                    <Loader2 size={16} className="animate-spin text-[#F4D06F]" />
                    <span className="px-1.5 py-0.5 rounded-full bg-black/75 border border-[#F4D06F]/40 text-[8.5px] font-extrabold text-[#FFF7D6]">
                      Connecting
                    </span>
                  </div>
                )}

                {/* Top Left G{n} / Admin / Level + Top Right Cam & Host Kick */}
                <div className="absolute top-1 left-1 right-1 z-25 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5 min-w-0">
                    <span className="px-1.5 py-0.5 rounded-full bg-black/55 text-[8px] font-bold text-[#F4D06F] shrink-0">
                      G{idx + 1}
                    </span>
                    {isSeatAdmin && (
                      <span
                        title="Room Admin"
                        className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded-full bg-[#7C3AED]/85 text-[7.5px] font-extrabold text-white shrink-0"
                      >
                        <ShieldCheck size={8} className="text-[#F4D06F]" />
                      </span>
                    )}
                    {memberLevel !== undefined && (
                      <span className="px-1 py-0.5 rounded-full bg-black/50 text-[7.5px] font-bold text-[#E9D5FF] shrink-0">
                        Lv.{memberLevel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center ${
                        isCamActive
                          ? 'bg-[#07271A]/85 text-[#34D399]'
                          : 'bg-black/55 text-[#E9D5FF]'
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
                        aria-label={`Remove ${seat.displayName}`}
                        title="Remove guest from seat"
                        className="w-4 h-4 rounded-full bg-black/70 text-[#FDA4AF] hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <UserMinus size={8} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Bottom Centered Nameplate Pill */}
                <span className="relative z-10 mt-auto w-full inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-full bg-black/65 text-[9.5px] font-semibold text-white truncate">
                  {seat.isMicOn ? (
                    <Mic
                      size={8}
                      className={`${
                        isSpeaking ? 'text-[#34D399]' : 'text-[#E879F9]'
                      } shrink-0`}
                    />
                  ) : (
                    <MicOff size={8} className="text-[#FDA4AF] shrink-0" />
                  )}
                  <span className="truncate">
                    {seat.displayName.split(' ')[0]}
                    {isMe ? ' (You)' : ''}
                  </span>
                </span>
              </div>
            );
          }

          // Empty Guest Seat (Matches MultiGuestStagePreview Empty Tile)
          const canHostInvite = isHost && !isLocked && Boolean(onHostInviteSlot);
          const canGuestJoin = !isHost && !isLocked && !isMutedAccount;
          const isInteractive = canHostInvite || canGuestJoin;

          return (
            <div
              key={`guest-slot-${idx}`}
              className={`relative rounded-xl overflow-hidden border border-white/10 flex flex-col items-center justify-center p-1 select-none min-w-0 min-h-0 transition-all duration-150 ${
                isEven
                  ? 'bg-[#1E0A47]/65 hover:bg-[#2A0E5E]/75'
                  : 'bg-[#170738]/65 hover:bg-[#240B52]/75'
              }`}
            >
              <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded-full bg-black/35 text-[8px] font-semibold text-[#C4B5FD]">
                {isLocked ? 'Locked' : `Guest ${idx + 1}`}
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
                    ? `Guest ${idx + 1}: Locked`
                    : canHostInvite
                      ? `Guest ${idx + 1}: Invite Guest`
                      : isHost
                        ? `Guest ${idx + 1}: Open`
                        : `Guest ${idx + 1}: ${
                            room.accessMode === 'private' ? 'Request Seat' : 'Open Seat'
                          }`
                }
                className="w-full h-full flex flex-col items-center justify-center cursor-pointer disabled:cursor-default active:scale-[0.98] transition-transform"
              >
                <div
                  className={`rounded-full flex items-center justify-center ${
                    isLocked
                      ? 'bg-[#311026]/80 border border-[#FDA4AF]/30 text-[#FDA4AF]'
                      : 'bg-[#3B147E]/65 border border-[#C084FC]/30 text-white/95'
                  } ${layout.compactTile ? 'w-6 h-6 mt-2' : 'w-8 h-8 mt-1'}`}
                >
                  {isLocked ? (
                    <Lock size={layout.compactTile ? 11 : 13} />
                  ) : (
                    <Plus size={layout.compactTile ? 13 : 16} />
                  )}
                </div>
                <span
                  className={`mt-1 font-semibold text-[#E9D5FF] leading-none truncate max-w-full ${
                    layout.compactTile ? 'text-[8.5px]' : 'text-[10px]'
                  }`}
                >
                  {isLocked
                    ? 'Locked'
                    : canHostInvite
                      ? 'Invite Guest'
                      : isHost
                        ? 'Open'
                        : room.accessMode === 'private'
                          ? 'Request'
                          : 'Open'}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});

