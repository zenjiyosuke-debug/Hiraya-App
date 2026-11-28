import { memo } from 'react';
import { Eye, Flame, Gem, Heart, Sparkles, Swords, Trophy } from 'lucide-react';
import type {
  DiscoveryBadgeType,
  DiscoveryRoomCardItem,
  LiveRoom,
} from '../../types/community';

interface LiveStreamCardProps {
  room: LiveRoom;
  discoveryItem?: DiscoveryRoomCardItem;
  isMe: boolean;
  isFollowing: boolean;
  isBusy: boolean;
  compactCountText: string;
  viewerCountText?: string;
  gridMode?: boolean;
  onOpenRoom: (roomId: string) => void;
  onToggleFollow: (hostUid: string) => void;
}

function getBadgeStyle(badge: DiscoveryBadgeType): {
  cls: string;
  Icon: typeof Trophy;
} {
  switch (badge) {
    case 'Hour Top 1':
      return {
        cls: 'bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] text-[#1A0836] border-[#FEF08A]/80',
        Icon: Trophy,
      };
    case 'Room PK':
      return {
        cls: 'bg-gradient-to-r from-[#E11D48] to-[#9333EA] text-white border-[#F472B6]/60',
        Icon: Swords,
      };
    case 'Trending':
      return {
        cls: 'bg-gradient-to-r from-[#EA580C] to-[#EC4899] text-white border-[#FDBA74]/50',
        Icon: Flame,
      };
    case 'New':
    default:
      return {
        cls: 'bg-gradient-to-r from-[#10B981] to-[#06B6D4] text-[#042F2E] border-[#A7F3D0]/70',
        Icon: Sparkles,
      };
  }
}

export const LiveStreamCard = memo(function LiveStreamCard({
  room,
  discoveryItem,
  isMe,
  isFollowing,
  isBusy,
  compactCountText,
  viewerCountText,
  gridMode = false,
  onOpenRoom,
  onToggleFollow,
}: LiveStreamCardProps) {
  const roomTypeLabel =
    discoveryItem?.roomTypeLabel ??
    (room.roomType === 'game_live'
      ? 'Game Live'
      : room.roomType === 'multi_guest'
        ? 'Multi-Guest'
        : room.roomType === 'voice'
          ? 'Voice Room'
          : room.pkBattleId
            ? 'Room PK'
            : 'Video Room');

  const badges: DiscoveryBadgeType[] = discoveryItem?.badges ?? [];
  const primaryBadges = badges.slice(0, 2);
  const displayViewers =
    viewerCountText ??
    String(
      Math.max(
        1,
        discoveryItem?.activeViewers ??
          room.activeViewers ??
          room.peakViewers ??
          1
      )
    );

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpenRoom(room.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenRoom(room.id);
        }
      }}
      className={`group relative snap-start rounded-[15px] overflow-hidden bg-[#12042B] border border-[#C084FC]/65 hover:border-[#F4D06F]/85 shadow-[0_0_14px_rgba(168,85,247,0.28)] active:scale-[0.98] transition-transform duration-75 cursor-pointer font-sans [contain:layout_paint] ${
        gridMode
          ? 'w-full aspect-[4/4.7]'
          : 'min-w-[132px] w-[132px] sm:w-auto sm:min-w-0 aspect-[10/11.5] shrink-0'
      }`}
    >
      <img
        src={
          discoveryItem?.coverUrl ||
          room.coverUrl ||
          discoveryItem?.hostAvatar ||
          room.hostAvatar ||
          '/hiraya-emblem.svg'
        }
        alt={discoveryItem?.title || room.title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
      />
      <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/65 via-black/25 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#090218] via-[#0B031C]/80 to-transparent pointer-events-none" />

      {/* Top row: Dynamic status badges left, Live Viewer Count pill right */}
      <div className="absolute top-2 left-2 right-2 flex items-start justify-between gap-1">
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {primaryBadges.length > 0 ? (
            primaryBadges.map((badge) => {
              const { cls, Icon } = getBadgeStyle(badge);
              return (
                <span
                  key={badge}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-[5px] border text-[8.5px] font-black uppercase tracking-wide shadow whitespace-nowrap ${cls}`}
                >
                  <Icon size={8.5} aria-hidden="true" />
                  <span>{badge}</span>
                </span>
              );
            })
          ) : (
            <span className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[5px] bg-gradient-to-r from-[#FF2E63] to-[#EF4444] text-[8.5px] font-black text-white uppercase tracking-wide shadow whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              LIVE
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full bg-black/72 border border-white/15 text-[9px] font-bold text-white tabular-nums shrink-0 whitespace-nowrap">
          <Eye size={9} className="text-[#34D399]" aria-hidden="true" />
          {displayViewers}
        </span>
      </div>

      {/* Bottom room type, title, host info & Follow button */}
      <div className="absolute inset-x-0 bottom-0 p-2 space-y-1">
        <div className="flex items-center justify-between gap-1">
          <span className="inline-flex items-center px-1.5 py-[1px] rounded-[5px] bg-white/14 backdrop-blur-[2px] border border-white/15 text-[8.5px] font-bold text-[#F3E8FF] whitespace-nowrap">
            {roomTypeLabel}
          </span>
          <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full bg-black/55 border border-white/12 text-[8.5px] font-bold text-[#BAE6FD] tabular-nums shrink-0 whitespace-nowrap">
            <Gem size={8.5} className="text-[#60A5FA]" aria-hidden="true" />
            {compactCountText}
          </span>
        </div>

        <p className="text-[11.5px] font-bold text-white truncate leading-tight drop-shadow">
          {discoveryItem?.title || room.title || `${room.hostName}'s Live`}
        </p>

        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <div className="flex items-center gap-1 min-w-0 flex-1">
            <img
              src={discoveryItem?.hostAvatar || room.hostAvatar || '/hiraya-emblem.svg'}
              alt={room.hostName}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-4 h-4 rounded-full object-cover border border-white/50 shrink-0"
            />
            <span className="text-[10px] font-semibold text-[#E9D5FF] truncate">
              {discoveryItem?.hostName || room.hostName}
            </span>
            <Heart
              size={8.5}
              className="text-[#C084FC] fill-[#C084FC] shrink-0"
              aria-hidden="true"
            />
          </div>

          {!isMe && (
            <button
              type="button"
              disabled={isBusy}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFollow(room.hostUid);
              }}
              className={`px-2 py-[2px] min-h-[20px] rounded-[6px] text-[8.5px] font-bold shrink-0 whitespace-nowrap cursor-pointer active:scale-95 transition-transform duration-75 ${
                isFollowing
                  ? 'bg-white/20 text-white'
                  : 'bg-gradient-to-r from-[#9333EA] to-[#6D28D9] text-white hover:brightness-110 shadow-[0_2px_8px_rgba(147,51,234,0.5)]'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
