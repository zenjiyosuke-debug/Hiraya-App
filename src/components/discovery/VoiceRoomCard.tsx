import { memo } from 'react';
import { AudioWaveform, Crown, Play, Users } from 'lucide-react';
import type { LiveRoom } from '../../types/community';

interface VoiceRoomCardProps {
  room: LiveRoom;
  accentIndex: number;
  onOpenRoom: (roomId: string) => void;
}

export const VoiceRoomCard = memo(function VoiceRoomCard({
  room,
  accentIndex,
  onOpenRoom,
}: VoiceRoomCardProps) {
  const isGoldVariant = accentIndex % 2 === 0;

  return (
    <button
      type="button"
      onClick={() => onOpenRoom(room.id)}
      className="snap-start min-w-[196px] w-[198px] sm:w-auto sm:min-w-0 rounded-[14px] bg-gradient-to-r from-[#2A0B5B]/92 via-[#190639]/94 to-[#120429]/95 border border-[#A855F7]/65 hover:border-[#F4D06F]/80 shadow-[0_0_16px_rgba(147,51,234,0.26)] p-2 flex items-center gap-2 text-left active:scale-[0.98] transition-transform duration-75 cursor-pointer shrink-0 font-sans [contain:layout_paint]"
    >
      {/* Left Circular Avatar + Top Gold Crown + Seat Count Circle */}
      <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(192,132,252,0.52),transparent_72%)]" />
        <img
          src={room.hostAvatar || '/hiraya-emblem.svg'}
          alt={room.hostName}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="relative z-10 w-12 h-12 rounded-full object-cover border-[1.5px] border-[#F4D06F] shadow-[0_0_10px_rgba(244,208,111,0.3)]"
        />
        <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20 text-[#FACC15] drop-shadow">
          <Crown size={12} className="fill-[#FACC15]" aria-hidden="true" />
        </span>
        <span className="absolute bottom-0 right-0 z-20 w-5 h-5 rounded-full bg-gradient-to-br from-[#A855F7] to-[#6D28D9] border-[1.5px] border-[#160634] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
          {room.maxSeats}
        </span>
      </div>

      {/* Right Details matching Chill Zone / Team HIRAYA screenshot */}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1">
          <p className="text-[11.5px] sm:text-sm font-bold text-white truncate">
            {room.title}
          </p>
          {isGoldVariant ? (
            <AudioWaveform
              size={12}
              className="text-[#C084FC] shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Crown
              size={11}
              className="text-[#FACC15] fill-[#FACC15] shrink-0"
              aria-hidden="true"
            />
          )}
        </div>
        <p className="text-[9.5px] text-[#E2D9F3] truncate">
          {room.category || `Host: ${room.hostName}`}
        </p>
        <div className="flex items-center gap-1 text-[9.5px] font-semibold text-[#DDD6FE] tabular-nums">
          <Users size={10} aria-hidden="true" />
          <span>{room.maxSeats}</span>
        </div>
        <div className="pt-0.5">
          <span
            className={`inline-flex items-center justify-center gap-1 px-2.5 py-[3px] rounded-full text-[9.5px] font-extrabold whitespace-nowrap shadow ${
              isGoldVariant
                ? 'hiraya-btn-gold'
                : 'bg-gradient-to-r from-[#A855F7] to-[#6D28D9] text-white'
            }`}
          >
            Join Room
            <Play size={7.5} className="fill-current" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  );
});
