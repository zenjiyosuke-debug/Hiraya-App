import { memo } from 'react';
import { Gem, Heart } from 'lucide-react';
import type { LiveRoom } from '../../types/community';

interface LiveStreamCardProps {
  room: LiveRoom;
  isMe: boolean;
  isFollowing: boolean;
  isBusy: boolean;
  compactCountText: string;
  onOpenRoom: (roomId: string) => void;
  onToggleFollow: (hostUid: string) => void;
}

export const LiveStreamCard = memo(function LiveStreamCard({
  room,
  isMe,
  isFollowing,
  isBusy,
  compactCountText,
  onOpenRoom,
  onToggleFollow,
}: LiveStreamCardProps) {
  const badgeText =
    room.roomType === 'game_live'
      ? 'GAME'
      : room.roomType === 'multi_guest'
      ? 'MULTI'
      : 'LIVE';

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
      className="group relative snap-start min-w-[112px] w-[112px] sm:w-auto sm:min-w-0 aspect-[10/11.5] rounded-[14px] overflow-hidden bg-[#12042B] border border-[#C084FC]/70 hover:border-[#F4D06F]/85 shadow-[0_0_14px_rgba(168,85,247,0.3)] active:scale-[0.98] transition-transform duration-75 cursor-pointer shrink-0 font-sans [contain:layout_paint]"
    >
      <img
        src={room.coverUrl || room.hostAvatar || '/hiraya-emblem.svg'}
        alt={room.title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
      />
      <div className="absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-[#090218] via-[#0B031C]/72 to-transparent" />

      {/* Top badges: LIVE left, Diamond pill right */}
      <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1">
        <span className="px-1.5 py-[1px] rounded-[4px] bg-gradient-to-r from-[#FF2E63] to-[#EF4444] text-[8.5px] font-black text-white uppercase tracking-wide shadow">
          {badgeText}
        </span>
        <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full bg-black/70 border border-white/15 text-[8.5px] font-bold text-white tabular-nums">
          <Gem size={8.5} className="text-[#60A5FA]" aria-hidden="true" />
          {compactCountText}
        </span>
      </div>

      {/* Bottom creator name + live title + Follow pill */}
      <div className="absolute inset-x-0 bottom-0 p-1.5 space-y-0.5">
        <div className="flex items-center gap-1">
          <span className="text-[10.5px] font-bold text-white truncate drop-shadow">
            {room.hostName}
          </span>
          <Heart
            size={9}
            className="text-[#C084FC] fill-[#C084FC] shrink-0"
            aria-hidden="true"
          />
        </div>
        <div className="flex items-center justify-between gap-1">
          <p className="text-[8.5px] text-[#E9D5FF] truncate flex-1">
            {room.title}
          </p>
          {!isMe && (
            <button
              type="button"
              disabled={isBusy}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFollow(room.hostUid);
              }}
              className={`px-1.5 py-[2px] min-h-[18px] rounded-[5px] text-[8.5px] font-bold shrink-0 cursor-pointer active:scale-95 transition-transform duration-75 ${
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
