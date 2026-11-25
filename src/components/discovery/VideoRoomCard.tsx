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
      className="snap-start min-w-[118px] w-[118px] sm:w-auto sm:min-w-0 rounded-[14px] bg-[#140530]/92 border border-[#A855F7]/65 hover:border-[#F4D06F]/80 shadow-[0_0_14px_rgba(147,51,234,0.26)] overflow-hidden text-left active:scale-[0.98] transition-transform duration-75 cursor-pointer shrink-0 flex flex-col font-sans [contain:layout_paint]"
    >
      <div className="relative aspect-[16/11] w-full bg-[#1F0B42]">
        <img
          src={room.coverUrl || room.hostAvatar || '/hiraya-emblem.svg'}
          alt={room.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0520]/80 via-transparent to-transparent" />
        <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded bg-black/75 border border-white/15 text-[8.5px] font-bold text-white tabular-nums">
          <Video size={8.5} className="text-[#E9D5FF]" aria-hidden="true" />
          {room.maxSeats}
        </span>
      </div>

      <div className="p-1.5 space-y-1 flex-1 flex flex-col justify-between">
        <div className="flex items-center gap-1">
          <span className="w-4 h-4 rounded bg-[#7C3AED] flex items-center justify-center shrink-0">
            <Video size={9.5} className="text-white" aria-hidden="true" />
          </span>
          <p className="text-[10px] sm:text-xs font-bold text-white truncate">
            {room.title}
          </p>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-0.5 text-[8.5px] font-semibold text-[#DDD6FE] truncate tabular-nums">
            <Users size={8.5} aria-hidden="true" />
            {room.maxSeats}
          </span>
          <span className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full bg-gradient-to-r from-[#9333EA] to-[#6D28D9] text-[8px] font-bold text-white whitespace-nowrap shrink-0">
            Join Room
            <Play size={6.5} className="fill-current" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  );
});
