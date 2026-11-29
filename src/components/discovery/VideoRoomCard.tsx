import { memo } from 'react';
import { Play, Users, Video } from 'lucide-react';
import type { LiveRoom } from '../../types/community';

interface VideoRoomCardProps {
  room: LiveRoom;
  onOpenRoom: (roomId: string) => void;
}

export const VideoRoomCard = memo(function VideoRoomCard({
  room,
  onOpenRoom,
}: VideoRoomCardProps) {
  return (
    <button
      type="button"
      onClick={() => onOpenRoom(room.id)}
      className="snap-start min-w-[132px] w-full rounded-2xl border border-white/10 bg-[#221E32] hover:bg-[#2A253D] shadow-[0_8px_22px_rgba(0,0,0,0.35)] overflow-hidden text-left active:scale-[0.98] transition-all duration-100 cursor-pointer shrink-0 flex flex-col font-sans [contain:layout_paint]"
    >
      <div className="relative aspect-[16/11] w-full bg-[#191627]">
        <img
          src={room.coverUrl || room.hostAvatar || '/hiraya-emblem.svg'}
          alt={room.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full bg-black/70 text-[9px] font-bold text-white tabular-nums">
          <Video size={9} className="text-[#FDE047]" aria-hidden="true" />
          {room.maxSeats}
        </span>
      </div>

      <div className="p-2.5 space-y-1.5 flex-1 flex flex-col justify-between">
        <div className="flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-md bg-gradient-to-br from-[#7C3AED] to-[#EC4899] flex items-center justify-center shrink-0">
            <Video size={10} className="text-white" aria-hidden="true" />
          </span>
          <p className="text-xs font-bold text-white truncate">
            {room.title}
          </p>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#B8B2CC] truncate tabular-nums">
            <Users size={10} aria-hidden="true" />
            {room.maxSeats}
          </span>
          <span className="inline-flex items-center gap-0.5 px-2.5 py-[3px] rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-[9.5px] font-bold text-white whitespace-nowrap shrink-0">
            Join
            <Play size={7} className="fill-current" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  );
});
