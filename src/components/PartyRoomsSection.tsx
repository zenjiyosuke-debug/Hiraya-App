import { memo, useMemo, useState } from 'react';
import { Mic, Users, Video } from 'lucide-react';
import type { LiveRoom } from '../types/community';
import { LiveStreamCard } from './discovery/LiveStreamCard';
import { VoiceRoomCard } from './discovery/VoiceRoomCard';

type PartyFilter = 'all' | 'multi_guest' | 'voice';

interface PartyRoomsSectionProps {
  myUid?: string;
  liveRooms: LiveRoom[];
  onOpenRoom: (roomId: string, preferredMode?: 'live' | 'voice' | 'video') => void;
  onOpenGoLive: (preferredMode?: 'standard_live' | 'voice' | 'video') => void;
}

function formatCompactCount(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return String(num);
}

export const PartyRoomsSection = memo(function PartyRoomsSection({
  myUid,
  liveRooms,
  onOpenRoom,
  onOpenGoLive,
}: PartyRoomsSectionProps) {
  const [filter, setFilter] = useState<PartyFilter>('all');

  const multiGuestRooms = useMemo(
    () =>
      liveRooms
        .filter(
          (r) =>
            r.isActive &&
            (r.roomType === 'multi_guest' ||
              r.roomType === 'video' ||
              r.roomType === 'camera')
        )
        .sort((a, b) => (b.heatScore ?? 0) - (a.heatScore ?? 0)),
    [liveRooms]
  );

  const voiceRooms = useMemo(
    () =>
      liveRooms
        .filter((r) => r.isActive && r.roomType === 'voice')
        .sort((a, b) => (b.heatScore ?? 0) - (a.heatScore ?? 0)),
    [liveRooms]
  );

  const showMultiGuest = filter === 'all' || filter === 'multi_guest';
  const showVoice = filter === 'all' || filter === 'voice';

  return (
    <section
      id="party-rooms"
      className="bg-[#161423] text-white min-h-[calc(100dvh-6.5rem)] py-4 sm:py-6 pb-20 lg:pb-8"
    >
      <div className="max-w-[1140px] mx-auto px-2.5 sm:px-5 space-y-4">
        {/* Minimal Header: Hiraya Party Only */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <h1 className="text-lg sm:text-xl font-extrabold bg-gradient-to-r from-[#FFF7D6] via-[#FDE047] to-[#EC4899] bg-clip-text text-transparent tracking-tight">
            Hiraya Party
          </h1>
          <div
            role="tablist"
            aria-label="Party Room Type Filters"
            className="inline-flex items-center p-0.5 rounded-full bg-[#221E32] border border-white/10 gap-1"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'multi_guest', label: 'Multi-Guest' },
                { id: 'voice', label: 'Voice' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-sm'
                      : 'text-[#B8B2CC] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Multi-Guest Rooms */}
        {showMultiGuest && (
          <div className="space-y-2.5">
            {multiGuestRooms.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {multiGuestRooms.map((room) => (
                  <LiveStreamCard
                    key={room.id}
                    room={room}
                    gridMode
                    isMe={myUid === room.hostUid}
                    isFollowing={false}
                    isBusy={false}
                    compactCountText={formatCompactCount(room.diamondScore ?? 0)}
                    viewerCountText={formatCompactCount(room.activeViewers ?? 1)}
                    onOpenRoom={(id) =>
                      onOpenRoom(
                        id,
                        room.roomType === 'video' ? 'video' : 'live'
                      )
                    }
                    onToggleFollow={() => {}}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#221E32] border border-white/10 py-6 px-4 text-center space-y-2">
                <p className="text-xs font-semibold text-[#B8B2CC]">
                  No active Multi-Guest rooms.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenGoLive('video')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-xs font-bold text-white cursor-pointer"
                >
                  <Video size={13} aria-hidden="true" />
                  <span>Go Multi-Guest</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Voice Rooms */}
        {showVoice && (
          <div className="space-y-2.5">
            {voiceRooms.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                {voiceRooms.map((room, idx) => (
                  <VoiceRoomCard
                    key={room.id}
                    room={room}
                    accentIndex={idx}
                    onOpenRoom={(id) => onOpenRoom(id, 'voice')}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#221E32] border border-white/10 py-6 px-4 text-center space-y-2">
                <p className="text-xs font-semibold text-[#B8B2CC]">
                  No active Voice rooms.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenGoLive('voice')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full bg-gradient-to-r from-[#FDE047] via-[#F59E0B] to-[#D97706] text-xs font-extrabold text-[#161423] cursor-pointer"
                >
                  <Mic size={13} aria-hidden="true" />
                  <span>Open Voice Room</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
});
