import { memo } from 'react';
import {
  BadgeCheck,
  Crown,
  Heart,
  Home,
  Maximize2,
  Minimize2,
  X,
  Zap,
} from 'lucide-react';
import type { LiveRoom } from '../../../types/community';
import { LiveNetworkIndicator } from './LiveNetworkIndicator';

export interface ViewerAvatarStackItem {
  uid: string;
  displayName: string;
  avatarUrl: string;
}

interface ActualLiveHeaderProps {
  room: LiveRoom;
  isHost: boolean;
  isModerator?: boolean;
  isHostSpeaking: boolean;
  isHostVerified: boolean;
  isFollowingHost: boolean;
  followingBusy: boolean;
  sessionSeconds: number;
  viewerCount: number;
  heartCount?: number;
  occupiedSeatsCount?: number;
  viewerAvatars: ViewerAvatarStackItem[];
  signalQuality: 'stable' | 'weak';
  isConnecting?: boolean;
  isFullscreen: boolean;
  onToggleFollowHost: () => void;
  onOpenHostProfile: () => void;
  onOpenViewerList: () => void;
  onToggleFullscreen: () => void;
  onMinimize: () => void;
  onCloseOrExit: () => void;
  onOpenRoomSettings?: () => void;
  onOpenRankingSheet?: () => void;
  onOpenSeatAdjust?: () => void;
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

export const ActualLiveHeader = memo(function ActualLiveHeader({
  room,
  isHost,
  isHostSpeaking,
  isHostVerified,
  isFollowingHost,
  followingBusy,
  sessionSeconds,
  viewerCount,
  heartCount = 0,
  occupiedSeatsCount = 0,
  viewerAvatars,
  signalQuality,
  isConnecting = false,
  isFullscreen,
  onToggleFollowHost,
  onOpenHostProfile,
  onOpenViewerList,
  onToggleFullscreen,
  onMinimize,
  onCloseOrExit,
  onOpenRoomSettings,
  onOpenRankingSheet,
  onOpenSeatAdjust,
}: ActualLiveHeaderProps) {
  const topThreeAvatars = viewerAvatars.slice(0, 3);
  const totalBoxes =
    room.roomType === 'multi_guest' || room.roomType === 'video' || room.roomType === 'camera'
      ? 1 + Math.max(1, room.maxSeats)
      : room.maxSeats;

  return (
    <header className="relative z-40 shrink-0 px-2.5 pt-[max(0.45rem,env(safe-area-inset-top))] pb-1.5 flex flex-col gap-1.5 bg-gradient-to-b from-[#080217]/75 via-[#080217]/38 to-transparent">
      {/* Row 1: Host Capsule (Left) + Network / Fullscreen / Minimize / Close (Right) */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0 max-w-[65%] bg-black/32 backdrop-blur-sm border border-white/10 rounded-full pl-1 pr-1.5 py-0.5">
          <button
            type="button"
            onClick={onOpenHostProfile}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
            title={`${room.hostName} profile`}
          >
            <div className="relative shrink-0">
              <img
                src={room.hostAvatar || '/hiraya-emblem.svg'}
                alt={room.hostName}
                className={`w-7.5 h-7.5 rounded-xl object-cover border transition-colors ${
                  isHostSpeaking ? 'border-[#34D399]' : 'border-white/30'
                }`}
              />
              {isHostVerified && (
                <BadgeCheck
                  size={11}
                  aria-label="Verified Host"
                  className="absolute -bottom-0.5 -right-0.5 text-[#34D399] fill-[#09241B]"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-bold text-white truncate leading-tight">
                {room.title || room.hostName}
              </p>
              <div className="flex items-center gap-1.5 text-[9.5px] text-white/75 tabular-nums leading-none mt-0.5">
                <span className="inline-flex items-center gap-0.5">
                  <Heart size={8.5} className="fill-white/80 text-white/80" />
                  <span>{formatCompactCount(heartCount)}</span>
                </span>
                <span className="text-white/40">·</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isConnecting ? 'bg-[#FACC15] animate-pulse' : 'bg-[#34D399]'
                    }`}
                  />
                  <span>{isConnecting ? 'Syncing' : formatDuration(sessionSeconds)}</span>
                </span>
              </div>
            </div>
          </button>

          {!isHost ? (
            <button
              type="button"
              disabled={followingBusy}
              onClick={onToggleFollowHost}
              className={`px-2 h-6 rounded-full text-[9.5px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                isFollowingHost
                  ? 'bg-white/15 border border-white/20 text-[#E9D5FF]'
                  : 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
              }`}
            >
              {isFollowingHost ? 'Following' : '+ Follow'}
            </button>
          ) : (
            onOpenRoomSettings && (
              <button
                type="button"
                onClick={onOpenRoomSettings}
                aria-label="Room Settings & Tools"
                title="Room Settings"
                className="w-6.5 h-6.5 rounded-full bg-gradient-to-br from-[#FBBF24] to-[#F59E0B] text-[#1A0836] flex items-center justify-center cursor-pointer shrink-0 shadow-sm active:scale-95 transition-transform"
              >
                <Zap size={13} className="fill-current" />
              </button>
            )
          )}
        </div>

        {/* Top-Right Circular Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <LiveNetworkIndicator
            signalQuality={signalQuality}
            isConnecting={isConnecting}
          />

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="w-7 h-7 rounded-full bg-black/32 hover:bg-black/55 border border-white/12 text-white/95 flex items-center justify-center cursor-pointer transition-colors"
          >
            {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>

          <button
            type="button"
            onClick={onMinimize}
            title="Minimize live player"
            aria-label="Minimize live room"
            className="w-7 h-7 rounded-full bg-black/32 hover:bg-black/55 border border-white/12 text-white/95 flex items-center justify-center cursor-pointer text-[11px] font-bold transition-colors"
          >
            —
          </button>

          <button
            type="button"
            onClick={onCloseOrExit}
            aria-label={isHost ? 'End Live' : 'Leave Live'}
            title={isHost ? 'End Live' : 'Leave Live'}
            className={`w-7 h-7 rounded-full border border-white/12 flex items-center justify-center cursor-pointer transition-colors ${
              isHost
                ? 'bg-black/35 hover:bg-[#BE123C]/85 text-white'
                : 'bg-black/35 hover:bg-black/60 text-white'
            }`}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Row 2: Room Category/Rank & Seat Pills (Left) + Viewer Avatars & Count Circle (Right) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onOpenRankingSheet ?? onOpenRoomSettings}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/30 hover:bg-black/45 border border-white/10 text-[10.5px] font-medium text-white/95 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Home size={11} className="text-[#FBBF24] shrink-0" />
            <span className="truncate max-w-[100px]">
              {room.category || 'Live Room'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSeatAdjust ?? onOpenRoomSettings}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/30 hover:bg-black/45 border border-white/10 text-[10.5px] font-medium text-white/95 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Crown size={11} className="text-[#FBBF24] shrink-0" />
            <span className="tabular-nums">
              {room.roomType === 'voice'
                ? `${occupiedSeatsCount}/${room.maxSeats} Mic`
                : `${totalBoxes} Seats`}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenViewerList}
          aria-label={`View ${viewerCount} viewers`}
          title="View active viewers"
          className="inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          {topThreeAvatars.length > 0 && (
            <div className="flex items-center -space-x-1.5">
              {topThreeAvatars.map((v, idx) => (
                <img
                  key={v.uid}
                  src={v.avatarUrl || '/hiraya-emblem.svg'}
                  alt={v.displayName}
                  style={{ zIndex: 3 - idx }}
                  className="w-6 h-6 rounded-full object-cover border border-white/75 bg-[#1C0842]"
                />
              ))}
            </div>
          )}

          <span className="min-w-[24px] h-6 px-1.5 rounded-full bg-black/38 border border-white/15 text-[10.5px] font-bold text-white flex items-center justify-center tabular-nums whitespace-nowrap">
            {formatCompactCount(viewerCount)}
          </span>
        </button>
      </div>
    </header>
  );
});
