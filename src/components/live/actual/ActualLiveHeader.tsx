import { memo } from 'react';
import {
  BadgeCheck,
  Clock,
  Maximize2,
  Minimize2,
  X,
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
  isModerator = false,
  isHostSpeaking,
  isHostVerified,
  isFollowingHost,
  followingBusy,
  sessionSeconds,
  viewerCount,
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
}: ActualLiveHeaderProps) {
  const topThreeAvatars = viewerAvatars.slice(0, 3);
  const overflowCount = Math.max(0, viewerCount - topThreeAvatars.length);

  return (
    <header className="relative z-20 shrink-0 px-2.5 pt-[max(0.45rem,env(safe-area-inset-top))] pb-1.5 flex items-center justify-between gap-1.5 bg-gradient-to-b from-[#090218]/90 via-[#12052E]/65 to-transparent">
      {/* Left: Compact Host Profile Capsule (Pic + Name + Verified + Duration + Follow) */}
      <div className="flex items-center gap-1.5 min-w-0 max-w-[54%] bg-[#13052E]/78 backdrop-blur-md border border-[#C084FC]/30 rounded-full pl-1 pr-1.5 py-0.5">
        <button
          type="button"
          onClick={onOpenHostProfile}
          className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
          title={`${room.hostName} profile`}
        >
          <img
            src={room.hostAvatar || '/hiraya-emblem.svg'}
            alt={room.hostName}
            className={`w-7 h-7 rounded-full object-cover border shrink-0 transition-colors ${
              isHostSpeaking ? 'border-[#34D399]' : 'border-[#F4D06F]/75'
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-0.5 min-w-0">
              <span className="text-[11px] font-bold text-white truncate">
                {room.hostName}
              </span>
              {isHostVerified && (
                <BadgeCheck
                  size={11}
                  aria-label="Verified Host"
                  className="text-[#F4D06F] fill-[#7C3AED]/45 shrink-0"
                />
              )}
            </div>
            <div className="flex items-center gap-1 text-[9px] text-[#E9D5FF]/85 tabular-nums leading-none mt-0.5">
              <span className="inline-flex items-center gap-0.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isConnecting ? 'bg-[#FACC15] animate-pulse' : 'bg-[#34D399]'
                  }`}
                />
                <Clock size={8} className="text-[#F4D06F]" />
                <span>{isConnecting ? 'Syncing' : formatDuration(sessionSeconds)}</span>
              </span>
            </div>
          </div>
        </button>

        {!isHost && (
          <button
            type="button"
            disabled={followingBusy}
            onClick={onToggleFollowHost}
            className={`px-2 h-5.5 rounded-full text-[9.5px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              isFollowingHost
                ? 'bg-white/15 border border-white/20 text-[#E9D5FF]'
                : 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
            }`}
          >
            {isFollowingHost ? 'Following' : '+ Follow'}
          </button>
        )}
      </div>

      {/* Right: Clickable Viewer Avatar Stack + [+N] + Count + Network + Fullscreen + Minimize + Close */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenViewerList}
          aria-label={`View ${viewerCount} viewers`}
          title="View active viewers"
          className="inline-flex items-center gap-1 pl-1 pr-1.5 h-7 rounded-full bg-[#13052E]/78 backdrop-blur-md border border-[#C084FC]/30 hover:border-[#F4D06F]/70 cursor-pointer transition-colors"
        >
          {topThreeAvatars.length > 0 && (
            <div className="flex items-center -space-x-1.5">
              {topThreeAvatars.map((v, idx) => (
                <img
                  key={v.uid}
                  src={v.avatarUrl || '/hiraya-emblem.svg'}
                  alt={v.displayName}
                  style={{ zIndex: 3 - idx }}
                  className="w-4.5 h-4.5 rounded-full object-cover border border-[#14052E] bg-[#1C0842]"
                />
              ))}
            </div>
          )}

          {overflowCount > 0 && (
            <span className="px-1 py-0 rounded-full bg-[#7C3AED]/85 text-[8.5px] font-extrabold text-[#FFF7D6] tabular-nums leading-tight">
              +{formatCompactCount(overflowCount)}
            </span>
          )}

          <span className="text-[10px] font-bold text-white tabular-nums whitespace-nowrap">
            {formatCompactCount(viewerCount)}
          </span>
        </button>

        {/* Animated Network Signal & Clickable Network Info */}
        <LiveNetworkIndicator
          signalQuality={signalQuality}
          isConnecting={isConnecting}
        />

        {/* Fullscreen Control */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="w-6 h-6 rounded-full bg-black/45 hover:bg-black/70 text-white/90 flex items-center justify-center cursor-pointer"
        >
          {isFullscreen ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
        </button>

        {/* Minimize to Floating Player */}
        <button
          type="button"
          onClick={onMinimize}
          title="Minimize live player"
          aria-label="Minimize live room"
          className="w-6 h-6 rounded-full bg-black/45 hover:bg-black/70 text-[#F4D06F] flex items-center justify-center cursor-pointer text-[11px] font-bold"
        >
          —
        </button>

        {/* Top X = End Live (Host/Mod) or Leave Live (Viewer) */}
        <button
          type="button"
          onClick={onCloseOrExit}
          aria-label={isHost || isModerator ? 'End Live' : 'Leave Live'}
          title={isHost || isModerator ? 'End Live' : 'Leave Live'}
          className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ${
            isHost || isModerator
              ? 'bg-[#BE123C]/80 hover:bg-[#E11D48] text-white'
              : 'bg-black/45 hover:bg-black/70 text-white/90 hover:text-white'
          }`}
        >
          <X size={13} />
        </button>
      </div>
    </header>
  );
});
