import { memo, useEffect, useState } from 'react';
import {
  BadgeCheck,
  ChevronRight,
  Crown,
  Flame,
  Heart,
  Home,
  Maximize2,
  Minimize2,
  Star,
  X,
  Zap,
} from 'lucide-react';
import type { LiveRoom, RoomTopSupporterItem } from '../../../types/community';
import { LiveNetworkIndicator } from './LiveNetworkIndicator';
import {
  liveRoomVolatileStore,
  useIsUserSpeaking,
  useLiveHeartTapCount,
} from '../../../utils/liveRoomVolatileStore';
import { useSyncExternalStore } from 'react';

export interface ViewerAvatarStackItem {
  uid: string;
  displayName: string;
  avatarUrl: string;
}

interface ActualLiveHeaderProps {
  room: LiveRoom;
  isHost: boolean;
  isModerator?: boolean;
  isHostSpeaking?: boolean;
  isHostMicOn?: boolean;
  isHostVerified: boolean;
  isFollowingHost: boolean;
  followingBusy: boolean;
  sessionSeconds?: number;
  sessionStartedAtMs?: number;
  viewerCount: number;
  heartCount?: number;
  occupiedSeatsCount?: number;
  viewerAvatars: ViewerAvatarStackItem[];
  topSupporters?: RoomTopSupporterItem[];
  signalQuality: 'stable' | 'weak';
  isConnecting?: boolean;
  isFullscreen: boolean;
  onToggleFollowHost: () => void;
  onOpenHostProfile: () => void;
  onOpenViewerList: () => void;
  onOpenRichRank?: () => void;
  onToggleFullscreen: () => void;
  onMinimize: () => void;
  onCloseOrExit: () => void;
  onOpenRoomSettings?: () => void;
  onOpenRankingSheet?: () => void;
  activeRankBadgeLabel?: string;
  onOpenTasksSheet?: () => void;
  taskProgressLabel?: string;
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

const LiveSessionClock = memo(function LiveSessionClock({
  startedAtMs,
  fallbackSeconds = 0,
  isConnecting = false,
}: {
  startedAtMs?: number;
  fallbackSeconds?: number;
  isConnecting?: boolean;
}) {
  const [elapsedSec, setElapsedSec] = useState(() =>
    startedAtMs && startedAtMs > 0
      ? Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000))
      : fallbackSeconds
  );

  useEffect(() => {
    if (!startedAtMs || startedAtMs <= 0) {
      setElapsedSec(fallbackSeconds);
      return;
    }
    const update = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000)));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [startedAtMs, fallbackSeconds]);

  return <span>{isConnecting ? 'Syncing' : formatDuration(elapsedSec)}</span>;
});

const IsolatedHostHeaderAvatar = memo(function IsolatedHostHeaderAvatar({
  hostUid,
  hostName,
  hostAvatar,
  isHostMicOn = false,
  fallbackSpeaking = false,
  isHostVerified,
}: {
  hostUid: string;
  hostName: string;
  hostAvatar?: string;
  isHostMicOn?: boolean;
  fallbackSpeaking?: boolean;
  isHostVerified: boolean;
}) {
  const volatileSpeaking = useIsUserSpeaking(hostUid);
  const speaking = fallbackSpeaking || (isHostMicOn && volatileSpeaking);

  return (
    <div className="relative shrink-0">
      <img
        src={hostAvatar || '/hiraya-emblem.svg'}
        alt={hostName}
        data-avatar-uid={hostUid}
        className={`w-7.5 h-7.5 rounded-xl object-cover border transition-colors ${
          speaking ? 'border-[#34D399]' : 'border-white/30'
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
  );
});

const IsolatedHeaderHeartCount = memo(function IsolatedHeaderHeartCount({
  baseRoomHeartCount = 0,
}: {
  baseRoomHeartCount?: number;
}) {
  const tapCount = useLiveHeartTapCount();
  const unflushed = useSyncExternalStore(
    liveRoomVolatileStore.subscribeHearts,
    liveRoomVolatileStore.getUnflushedHearts,
    () => 0
  );
  const displayed = Math.max(baseRoomHeartCount + unflushed, tapCount);
  return <span>{formatCompactCount(displayed)}</span>;
});

export const ActualLiveHeader = memo(function ActualLiveHeader({
  room,
  isHost,
  isHostSpeaking = false,
  isHostMicOn = false,
  isHostVerified,
  isFollowingHost,
  followingBusy,
  sessionSeconds = 0,
  sessionStartedAtMs = 0,
  viewerCount,
  heartCount = 0,
  viewerAvatars,
  topSupporters = [],
  signalQuality,
  isConnecting = false,
  isFullscreen,
  onToggleFollowHost,
  onOpenHostProfile,
  onOpenViewerList,
  onOpenRichRank,
  onToggleFullscreen,
  onMinimize,
  onCloseOrExit,
  onOpenRoomSettings,
  onOpenRankingSheet,
  activeRankBadgeLabel,
  onOpenTasksSheet,
  taskProgressLabel = '0/50',
}: ActualLiveHeaderProps) {
  const topThreeAvatars = viewerAvatars.slice(0, 3);
  const topThreeSupporters = topSupporters.slice(0, 3);

  return (
    <header className="relative z-40 shrink-0 px-2.5 pt-[max(0.45rem,env(safe-area-inset-top))] pb-1.5 flex flex-col gap-1.5 bg-gradient-to-b from-[#160738]/28 via-[#160738]/8 to-transparent">
      {/* Row 1: Host Capsule (Left) + Network / Fullscreen / Minimize / Close (Right) */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0 max-w-[65%] bg-[#12052E]/62 border border-white/12 rounded-full pl-1 pr-1.5 py-0.5">
          <button
            type="button"
            onClick={onOpenHostProfile}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
            title={`${room.hostName} profile`}
          >
            <IsolatedHostHeaderAvatar
              hostUid={room.hostUid}
              hostName={room.hostName}
              hostAvatar={room.hostAvatar}
              isHostMicOn={isHostMicOn}
              fallbackSpeaking={isHostSpeaking}
              isHostVerified={isHostVerified}
            />

            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-bold text-white truncate leading-tight">
                {room.title || room.hostName}
              </p>
              <div className="flex items-center gap-1.5 text-[9.5px] text-white/75 tabular-nums leading-none mt-0.5">
                <span className="inline-flex items-center gap-0.5">
                  <Heart size={8.5} className="fill-white/80 text-white/80" />
                  <IsolatedHeaderHeartCount baseRoomHeartCount={heartCount} />
                </span>
                <span className="text-white/40">·</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isConnecting ? 'bg-[#FACC15]' : 'bg-[#34D399]'
                    }`}
                  />
                  <LiveSessionClock
                    startedAtMs={sessionStartedAtMs}
                    fallbackSeconds={sessionSeconds}
                    isConnecting={isConnecting}
                  />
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

      {/* Row 2: Ranking Pill, Daily Task Star Pill, Category Pill (Left) + Viewer Avatars & Count Circle (Right) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onOpenRankingSheet ?? onOpenRoomSettings}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/32 hover:bg-black/48 border border-white/12 text-[10.5px] font-semibold text-white/95 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Flame size={11} className="text-[#F59E0B] shrink-0" />
            <span>{activeRankBadgeLabel || 'Live Rank'}</span>
            <ChevronRight size={10} className="text-white/60 shrink-0" />
          </button>

          {onOpenTasksSheet && (
            <button
              type="button"
              onClick={onOpenTasksSheet}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/32 hover:bg-black/48 border border-white/12 text-[10.5px] font-semibold text-[#FEF3C7] whitespace-nowrap cursor-pointer shrink-0 tabular-nums"
            >
              <Star size={10.5} className="fill-[#FBBF24] text-[#FBBF24] shrink-0" />
              <span>{taskProgressLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenRoomSettings ?? onOpenRankingSheet}
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/26 hover:bg-black/42 border border-white/10 text-[10px] font-medium text-white/85 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Home size={10} className="text-[#FBBF24] shrink-0" />
            <span className="truncate max-w-[90px]">
              {room.category || 'Live Room'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {topThreeSupporters.length > 0 ? (
            <button
              type="button"
              onClick={onOpenRichRank ?? onOpenViewerList}
              title="Top 1-3 Room Supporters · Open Rich Rank"
              aria-label="Top Supporters"
              className="flex items-center gap-1 cursor-pointer shrink-0"
            >
              {topThreeSupporters.map((supporter) => {
                const ringCls =
                  supporter.rank === 1
                    ? 'border-[#FACC15] shadow-[0_0_8px_rgba(250,204,21,0.55)]'
                    : supporter.rank === 2
                      ? 'border-[#93C5FD] shadow-[0_0_6px_rgba(147,197,253,0.4)]'
                      : 'border-[#FDBA74] shadow-[0_0_6px_rgba(253,186,116,0.4)]';
                const badgeCls =
                  supporter.rank === 1
                    ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1A0836]'
                    : supporter.rank === 2
                      ? 'bg-gradient-to-b from-[#BFDBFE] to-[#2563EB] text-white'
                      : 'bg-gradient-to-b from-[#FED7AA] to-[#C2410C] text-white';

                return (
                  <div
                    key={supporter.uid}
                    title={`#${supporter.rank} ${supporter.displayName} (${formatCompactCount(supporter.totalDiamonds)} 💎)`}
                    className="relative shrink-0"
                  >
                    {supporter.rank === 1 && (
                      <Crown
                        size={9}
                        className="absolute -top-1.5 left-1/2 -translate-x-1/2 text-[#FACC15] fill-[#FACC15] drop-shadow"
                        aria-hidden="true"
                      />
                    )}
                    <img
                      src={supporter.avatarUrl || '/hiraya-emblem.svg'}
                      alt={`Top ${supporter.rank} ${supporter.displayName}`}
                      referrerPolicy="no-referrer"
                      className={`w-6 h-6 rounded-full object-cover border-[1.5px] bg-[#1C0842] ${ringCls}`}
                    />
                    <span
                      className={`absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[12px] h-[12px] px-[2px] rounded-full text-[7.5px] font-black leading-none flex items-center justify-center border border-[#12052E] tabular-nums ${badgeCls}`}
                    >
                      {supporter.rank}
                    </span>
                  </div>
                );
              })}
            </button>
          ) : (
            topThreeAvatars.length > 0 && (
              <button
                type="button"
                onClick={onOpenViewerList}
                aria-label={`View ${viewerCount} viewers`}
                className="flex items-center -space-x-1.5 cursor-pointer shrink-0"
              >
                {topThreeAvatars.map((v, idx) => (
                  <img
                    key={v.uid}
                    src={v.avatarUrl || '/hiraya-emblem.svg'}
                    alt={v.displayName}
                    data-avatar-uid={v.uid}
                    referrerPolicy="no-referrer"
                    style={{ zIndex: 3 - idx }}
                    className="w-6 h-6 rounded-full object-cover border border-white/75 bg-[#1C0842]"
                  />
                ))}
              </button>
            )
          )}

          <button
            type="button"
            onClick={onOpenViewerList}
            aria-label={`View ${viewerCount} viewers`}
            title="View active viewers"
            className="min-w-[24px] h-6 px-1.5 rounded-full bg-black/38 border border-white/15 text-[10.5px] font-bold text-white flex items-center justify-center tabular-nums whitespace-nowrap cursor-pointer shrink-0"
          >
            {formatCompactCount(viewerCount)}
          </button>
        </div>
      </div>
    </header>
  );
});
