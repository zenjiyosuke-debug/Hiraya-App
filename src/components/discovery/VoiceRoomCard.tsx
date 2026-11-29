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
      className="snap-start min-w-[205px] w-full rounded-2xl border border-white/10 bg-[#221E32] hover:bg-[#2A253D] shadow-[0_8px_22px_rgba(0,0,0,0.35)] p-3 flex items-center gap-3 text-left active:scale-[0.98] transition-all duration-100 cursor-pointer shrink-0 font-sans [contain:layout_paint]"
    >
      {/* Left Circular Avatar + Top Gold Crown + Seat Count Circle */}
      <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.32),transparent_72%)]" />
        <img
          src={room.hostAvatar || '/hiraya-emblem.svg'}
          alt={room.hostName}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="relative z-10 w-12 h-12 rounded-full object-cover border-2 border-[#F59E0B] shadow-[0_4px_12px_rgba(245,158,11,0.25)]"
        />
        <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20 text-[#F59E0B] drop-shadow">
          <Crown size={12} className="fill-[#F59E0B]" aria-hidden="true" />
        </span>
        <span className="absolute bottom-0 right-0 z-20 w-5 h-5 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#EC4899] border-2 border-[#221E32] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
          {room.maxSeats}
        </span>
      </div>

      {/* Right Details */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1">
          <p className="text-xs sm:text-sm font-bold text-white truncate">
            {room.title}
          </p>
          {isGoldVariant ? (
            <AudioWaveform
              size={12}
              className="text-[#C4B5FD] shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Crown
              size={11}
              className="text-[#FBBF24] fill-[#F59E0B] shrink-0"
              aria-hidden="true"
            />
          )}
        </div>
        <p className="text-[11px] text-[#B8B2CC] truncate">
          {room.category || `Host: ${room.hostName}`}
        </p>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#C4B5FD] tabular-nums">
            <Users size={11} aria-hidden="true" />
            <span>{room.maxSeats} seats</span>
          </span>
          <span
            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold whitespace-nowrap shadow-sm ${
              isGoldVariant
                ? 'bg-gradient-to-r from-[#FDE047] via-[#F59E0B] to-[#D97706] text-[#161423]'
                : 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
            }`}
          >
            Join Room
            <Play size={8} className="fill-current" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  );
});
