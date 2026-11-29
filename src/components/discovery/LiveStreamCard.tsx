import { memo } from 'react';
import { Gamepad2, MapPin, Music2, Swords, User } from 'lucide-react';
import type {
  DiscoveryRoomCardItem,
  LiveRoom,
} from '../../types/community';
import { CountryFlagSvg, inferCountryCodeForCard } from './CountryFlags';

interface LiveStreamCardProps {
  room: LiveRoom;
  discoveryItem?: DiscoveryRoomCardItem;
  variant?: 'popular' | 'explore' | 'nearby';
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
  variant = 'popular',
  viewerCountText,
  gridMode = false,
  onOpenRoom,
}: LiveStreamCardProps) {
  const displayRoomLabel =
    discoveryItem?.roomTypeLabel ??
    (room.roomType === 'voice'
      ? 'Voice Room'
      : room.roomType === 'game_live'
        ? 'Game LIVE'
        : room.roomType === 'multi_guest' || room.roomType === 'camera'
          ? 'Multi-Guest'
          : room.roomType === 'video'
            ? 'Video Room'
            : 'LIVE');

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
    variant === 'popular' &&
    Boolean(rawCategory) &&
    normalizedCategory !== 'all' &&
    normalizedCategory !== 'chat' &&
    normalizedCategory !== 'talk';

  const isChannelCard =
    Boolean(room.activeEventTitle?.trim()) || normalizedCategory === 'channel';

  const hasQualifyingRankScore =
    (discoveryItem?.recentGiftDiamonds ?? 0) > 0 ||
    (discoveryItem?.diamondScore ?? 0) > 0 ||
    (room.diamondScore ?? 0) > 0;
  const rankNum = discoveryItem?.rank;
  const showRankBadge =
    variant === 'popular' &&
    hasQualifyingRankScore &&
    typeof rankNum === 'number' &&
    rankNum >= 1 &&
    rankNum <= 3;

  const CategoryIcon =
    normalizedCategory === 'gaming'
      ? Gamepad2
      : normalizedCategory === 'pk' || discoveryItem?.isInPk
        ? Swords
        : Music2;

  const fallbackCountry = inferCountryCodeForCard(
    discoveryItem?.regionId,
    discoveryItem?.hostCountry || discoveryItem?.regionLabel || room.category
  );
  const countryInfo = {
    code: discoveryItem?.countryCode || fallbackCountry.code,
    label: discoveryItem?.hostCountry || fallbackCountry.label,
  };

  const baseLocationLabel =
    discoveryItem?.hostCity?.trim() ||
    (discoveryItem?.regionLabel && discoveryItem.regionLabel !== 'Global'
      ? discoveryItem.regionLabel
      : countryInfo.label || 'Near You');
  const locationLabel =
    typeof discoveryItem?.distanceKm === 'number' &&
    Number.isFinite(discoveryItem.distanceKm)
      ? `${baseLocationLabel} · ${discoveryItem.distanceKm} km`
      : baseLocationLabel;

  const coverSrc =
    discoveryItem?.coverUrl ||
    room.coverUrl ||
    discoveryItem?.hostAvatar ||
    room.hostAvatar ||
    '/hiraya-emblem.svg';

  if (variant === 'explore') {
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
        className="group relative w-full aspect-[1/1.05] rounded-lg overflow-hidden bg-[#221E32] shadow-[0_4px_14px_rgba(0,0,0,0.32)] active:scale-[0.98] transition-transform duration-100 cursor-pointer font-sans [contain:layout_paint]"
      >
        <img
          src={coverSrc}
          alt={discoveryItem?.title || room.title || room.hostName}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
        />

        {/* Bottom Scrim */}
        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />

        {/* Optional Top-Left "Channel" Blue Badge (matches video 00:56) */}
        {isChannelCard && (
          <span className="absolute top-1.5 left-1.5 px-1.5 py-[2px] rounded bg-[#2563EB]/90 text-[10px] font-bold text-white leading-none shadow-sm">
            Channel
          </span>
        )}

        {/* Bottom-Left Flag + Country/Region Name */}
        <div className="absolute inset-x-0 bottom-1.5 px-1.5 flex items-center gap-1 min-w-0">
          <CountryFlagSvg
            code={countryInfo.code}
            className="w-3.5 h-2.5 rounded-[2px] shrink-0 shadow-sm"
          />
          <span className="text-[10.5px] sm:text-[11px] font-medium text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            {discoveryItem?.hostCity?.trim() || countryInfo.label}
          </span>
        </div>
      </div>
    );
  }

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
      className={`group relative snap-start rounded-xl overflow-hidden bg-[#221E32] shadow-[0_6px_18px_rgba(0,0,0,0.35)] active:scale-[0.98] transition-transform duration-100 cursor-pointer font-sans [contain:layout_paint] ${
        gridMode
          ? 'w-full aspect-[1/1.06]'
          : 'min-w-[144px] w-[144px] sm:w-auto sm:min-w-0 aspect-[1/1.06] shrink-0'
      }`}
    >
      <img
        src={coverSrc}
        alt={discoveryItem?.title || room.title || room.hostName}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
      />

      {/* Top & Bottom Scrims for High-Contrast Readability */}
      <div className="absolute inset-x-0 top-0 h-11 bg-gradient-to-b from-black/62 via-black/22 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-black/85 via-black/38 to-transparent pointer-events-none" />

      {/* Top Row: Equalizer Icon + Room Type (Left) | User Icon + Viewer Count (Right) */}
      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5">
        {isChannelCard && variant === 'popular' ? (
          <span className="px-1.5 py-[2px] rounded bg-[#2563EB]/90 text-[10px] font-bold text-white leading-none shadow-sm">
            Channel
          </span>
        ) : (
          <div className="inline-flex items-center gap-1.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-[18px] h-[18px] rounded-full bg-black/38 backdrop-blur-[2px] flex items-end justify-center gap-[2px] pb-[4px] shrink-0"
            >
              <span className="w-[2px] h-[6px] rounded-full bg-[#38BDF8]" />
              <span className="w-[2px] h-[10px] rounded-full bg-[#2DD4BF]" />
              <span className="w-[2px] h-[5px] rounded-full bg-[#38BDF8]" />
            </span>
            <span className="text-[11px] sm:text-xs font-medium text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
              {displayRoomLabel}
            </span>
          </div>
        )}

        <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-white tabular-nums shrink-0 whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
          <User size={12} className="text-white/95 shrink-0" aria-hidden="true" />
          <span>{displayViewers}</span>
        </span>
      </div>

      {/* Bottom Row: Nearby Location+Host OR Popular Rank/Category+Title */}
      {variant === 'nearby' ? (
        <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 pt-4 flex items-end justify-between gap-1.5">
          <div className="min-w-0 space-y-0.5">
            <p className="inline-flex items-center gap-1 text-[10.5px] font-medium text-white/85 truncate max-w-full drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
              <MapPin size={10} className="shrink-0 text-white/85" aria-hidden="true" />
              <span className="truncate">{locationLabel}</span>
            </p>
            <p className="text-[12.5px] sm:text-[13px] font-semibold text-white truncate leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              {room.hostName || discoveryItem?.title}
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#0EA5E9] text-[10px] font-bold text-white shrink-0 shadow">
            Hi
          </span>
        </div>
      ) : (
        <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 pt-4 space-y-1">
          <div className="flex items-center gap-1 flex-wrap">
            {showRankBadge && (
              <span className="inline-flex items-center px-1.5 py-[2px] rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[9.5px] font-extrabold text-[#161423] shadow-sm tabular-nums">
                Top {rankNum}
              </span>
            )}
            {discoveryItem?.isInPk && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full bg-[#7C3AED] text-[9.5px] font-bold text-white shadow-sm">
                <Swords size={9} aria-hidden="true" />
                <span>PK</span>
              </span>
            )}
            {showCategoryPill && !discoveryItem?.isInPk && (
              <span className="inline-flex items-center gap-1 px-2 py-[2px] rounded-full bg-gradient-to-r from-[#EC4899] to-[#E11D48] text-[10px] font-bold text-white shadow-sm">
                <CategoryIcon size={10} aria-hidden="true" />
                <span>{rawCategory === 'Music' ? 'Singing' : rawCategory}</span>
              </span>
            )}
          </div>
          <p className="text-[12.5px] sm:text-[13px] font-semibold text-white truncate leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            {discoveryItem?.title || room.title || `${room.hostName}'s Room`}
          </p>
        </div>
      )}
    </div>
  );
});
