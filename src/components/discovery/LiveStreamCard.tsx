import { memo } from 'react';
import { Gamepad2, Music2, Swords, User } from 'lucide-react';
import type {
  DiscoveryRoomCardItem,
  LiveRoom,
} from '../../types/community';

interface LiveStreamCardProps {
  room: LiveRoom;
  discoveryItem?: DiscoveryRoomCardItem;
  isMe?: boolean;
  isFollowing?: boolean;
  isBusy?: boolean;
  compactCountText?: string;
  viewerCountText?: string;
  gridMode?: boolean;
  onOpenRoom: (roomId: string) => void;
  onToggleFollow?: (hostUid: string) => void;
}

export const LiveStreamCard = memo(function LiveStreamCard({
  room,
  discoveryItem,
  viewerCountText,
  gridMode = false,
  onOpenRoom,
}: LiveStreamCardProps) {
  const roomTypeLabel =
    discoveryItem?.roomTypeLabel ??
    (room.roomType === 'voice'
      ? 'Audio Room'
      : room.roomType === 'game_live'
        ? 'Game Live'
        : room.roomType === 'multi_guest'
          ? 'Multi-Guest'
          : room.pkBattleId
            ? 'Room PK'
            : 'Video Room');

  const displayRoomLabel =
    roomTypeLabel === 'Voice Room' ? 'Audio Room' : roomTypeLabel;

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

  const rawCategory = (discoveryItem?.category || room.category || '').trim();
  const normalizedCategory = rawCategory.toLowerCase();
  const showCategoryPill =
    Boolean(rawCategory) &&
    normalizedCategory !== 'all' &&
    normalizedCategory !== 'chat' &&
    normalizedCategory !== 'talk';

  const CategoryIcon =
    normalizedCategory === 'gaming'
      ? Gamepad2
      : normalizedCategory === 'pk'
        ? Swords
        : Music2;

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
      className={`group relative snap-start rounded-xl overflow-hidden bg-[#221F30] shadow-[0_6px_18px_rgba(0,0,0,0.35)] active:scale-[0.98] transition-transform duration-100 cursor-pointer font-sans [contain:layout_paint] ${
        gridMode
          ? 'w-full aspect-[1/1.06]'
          : 'min-w-[144px] w-[144px] sm:w-auto sm:min-w-0 aspect-[1/1.06] shrink-0'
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
        alt={discoveryItem?.title || room.title || room.hostName}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
      />

      {/* Top & Bottom Scrims for High-Contrast Readability */}
      <div className="absolute inset-x-0 top-0 h-11 bg-gradient-to-b from-black/60 via-black/20 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-black/82 via-black/35 to-transparent pointer-events-none" />

      {/* Top Row: Equalizer Icon + Room Type (Left) | User Icon + Viewer Count (Right) */}
      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-[18px] h-[18px] rounded-full bg-black/35 backdrop-blur-[2px] flex items-end justify-center gap-[2px] pb-[4px] shrink-0"
          >
            <span className="w-[2px] h-[6px] rounded-full bg-[#38BDF8]" />
            <span className="w-[2px] h-[10px] rounded-full bg-[#2DD4BF]" />
            <span className="w-[2px] h-[5px] rounded-full bg-[#38BDF8]" />
          </span>
          <span className="text-[11px] sm:text-xs font-medium text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
            {displayRoomLabel}
          </span>
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-white tabular-nums shrink-0 whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
          <User size={12} className="text-white/95 shrink-0" aria-hidden="true" />
          <span>{displayViewers}</span>
        </span>
      </div>

      {/* Bottom Left: Optional Category Tag + Crisp 1-Line Room Title */}
      <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 pt-4 space-y-1">
        {showCategoryPill && (
          <span className="inline-flex items-center gap-1 px-2 py-[2px] rounded-full bg-gradient-to-r from-[#EC4899] to-[#E11D48] text-[10px] font-bold text-white shadow-sm">
            <CategoryIcon size={10} aria-hidden="true" />
            <span>{rawCategory === 'Music' ? 'Singing' : rawCategory}</span>
          </span>
        )}
        <p className="text-[12.5px] sm:text-[13px] font-semibold text-white truncate leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          {discoveryItem?.title || room.title || `${room.hostName}'s Room`}
        </p>
      </div>
    </div>
  );
});
