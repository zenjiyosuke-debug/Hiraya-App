import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Users } from 'lucide-react';
import type {
  DiscoveryCategory,
  DiscoveryRoomCardItem,
} from '../../types/community';

interface FeaturedSwipeFeedProps {
  cards: DiscoveryRoomCardItem[];
  activeCategory: DiscoveryCategory;
  categories: readonly DiscoveryCategory[];
  myUid?: string;
  followingSet: Set<string>;
  followBusyUid: string | null;
  onSelectCategory: (category: DiscoveryCategory) => void;
  onOpenRoom: (roomId: string) => void;
  onToggleFollow: (hostUid: string) => void;
  onOpenGoLive: () => void;
}

function formatCompactCount(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(Math.max(1, num));
}

export const FeaturedSwipeFeed = memo(function FeaturedSwipeFeed({
  cards,
  activeCategory,
  categories,
  myUid,
  followingSet,
  followBusyUid,
  onSelectCategory,
  onOpenRoom,
  onToggleFollow,
  onOpenGoLive,
}: FeaturedSwipeFeedProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActiveIndex(0);
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeCategory, cards.length]);

  const handleScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || el.clientHeight <= 0) return;
    const nextIdx = Math.round(el.scrollTop / el.clientHeight);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < cards.length) {
      setActiveIndex(nextIdx);
    }
  }, [activeIndex, cards.length]);

  const scrollToSlide = useCallback(
    (targetIdx: number) => {
      const el = scrollerRef.current;
      if (!el || cards.length === 0) return;
      const clamped = Math.max(0, Math.min(cards.length - 1, targetIdx));
      el.scrollTo({
        top: clamped * el.clientHeight,
        behavior: 'smooth',
      });
      setActiveIndex(clamped);
    },
    [cards.length]
  );

  return (
    <div className="relative w-full h-[calc(100dvh-58px-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-52px)] bg-[#0E0D16] overflow-hidden select-none">
      {/* Top Floating Category Pills (mirrors video 00:06 & 00:50) */}
      <div
        data-no-tab-swipe="true"
        className="absolute top-[50px] lg:top-11 inset-x-0 z-20 px-3 sm:px-5 pointer-events-none"
      >
        <div
          role="group"
          aria-label="Featured Live Category Filters"
          className="max-w-[540px] mx-auto lg:mx-0 flex items-center gap-2 overflow-x-auto no-scrollbar pointer-events-auto"
        >
          {categories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`px-4 py-1.5 min-h-[30px] rounded-full text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ${
                  active
                    ? 'bg-white text-[#14111F] font-bold shadow-[0_2px_10px_rgba(0,0,0,0.35)]'
                    : 'bg-black/38 backdrop-blur-md text-white/90 hover:bg-black/55 font-medium border border-white/12'
                }`}
              >
                {cat === 'PK' ? '⚔ PK' : cat}
              </button>
            );
          })}
        </div>
      </div>

      {cards.length > 0 ? (
        <>
          {/* Vertical Snap-Sliding Fullscreen Live Cards */}
          <div
            ref={scrollerRef}
            onScroll={handleScroll}
            className="w-full h-full overflow-y-auto snap-y snap-mandatory no-scrollbar overscroll-y-contain"
          >
            {cards.slice(0, 20).map((card, idx) => {
              const coverSrc = card.coverUrl || card.hostAvatar || '/hiraya-emblem.svg';
              const showImage = !failedImages[card.id];
              const isFollowing = card.isFollowingHost || followingSet.has(card.hostUid);
              const isMe = myUid === card.hostUid;
              const viewerLabel = formatCompactCount(card.activeViewers ?? 1);

              return (
                <article
                  key={card.id}
                  className="relative w-full h-full snap-start snap-always overflow-hidden bg-[#14111F] flex items-center justify-center"
                >
                  {/* Ambient Warm/Blurred Backdrop */}
                  {showImage ? (
                    <img
                      src={coverSrc}
                      alt=""
                      aria-hidden="true"
                      loading={idx <= 1 ? 'eager' : 'lazy'}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-55 pointer-events-none"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-b from-[#6B4A2B] via-[#3A2721] to-[#12101A]"
                    />
                  )}

                  {/* Full-Bleed Live Preview Image (centered max-w-md on wide desktop, full width on mobile) */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenRoom(card.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenRoom(card.id);
                      }
                    }}
                    aria-label={`Watch ${card.hostName} LIVE`}
                    className="relative w-full lg:max-w-[460px] h-full overflow-hidden cursor-pointer lg:shadow-[0_0_60px_rgba(0,0,0,0.65)]"
                  >
                    {showImage ? (
                      <img
                        src={coverSrc}
                        alt={card.title || card.hostName}
                        loading={idx <= 1 ? 'eager' : 'lazy'}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [card.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-b from-[#785333] via-[#3D2922] to-[#14111F] flex items-center justify-center">
                        <span className="text-4xl font-bold text-white/30">
                          {card.hostName.slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                    )}

                    {/* Top & Bottom Contrast Scrims */}
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/65 via-black/25 to-transparent" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

                    {/* Center-Lower Glass CTA Pill: "Tap to watch LIVE" */}
                    <div className="absolute inset-x-0 bottom-[106px] sm:bottom-[118px] z-10 flex justify-center px-4">
                      <span className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-black/48 backdrop-blur-md border border-white/18 text-white text-[14px] font-semibold shadow-[0_8px_24px_rgba(0,0,0,0.4)] hover:bg-black/65 active:scale-95 transition-all">
                        <span
                          aria-hidden="true"
                          className="inline-flex items-end gap-[2.5px] h-3.5"
                        >
                          <span className="w-[2.5px] h-2 rounded-full bg-white animate-pulse" />
                          <span className="w-[2.5px] h-3.5 rounded-full bg-white animate-pulse [animation-delay:150ms]" />
                          <span className="w-[2.5px] h-2.5 rounded-full bg-white animate-pulse [animation-delay:300ms]" />
                        </span>
                        <span>Tap to watch LIVE</span>
                      </span>
                    </div>

                    {/* Bottom-Left Host Badge, Name, Viewer Count & Room Title */}
                    <div className="absolute inset-x-0 bottom-4 z-10 px-3.5 sm:px-5 space-y-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center px-1.5 py-[1px] rounded bg-[#F59E0B] text-[10px] font-extrabold text-[#14111F] leading-tight">
                          {card.isInPk
                            ? 'PK'
                            : card.roomType === 'game_live'
                              ? 'Game LIVE'
                              : 'LIVE'}
                        </span>
                        <span className="text-[14px] sm:text-[15px] font-bold text-white truncate max-w-[55vw] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                          {card.hostName}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-white/95 tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                          <Users size={13} aria-hidden="true" />
                          <span>{viewerLabel}</span>
                        </span>
                        {!isMe && (
                          <button
                            type="button"
                            disabled={followBusyUid === card.hostUid}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFollow(card.hostUid);
                            }}
                            className={`ml-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                              isFollowing
                                ? 'bg-white/20 text-white/90'
                                : 'bg-gradient-to-r from-[#EC4899] to-[#F59E0B] text-white'
                            }`}
                          >
                            {isFollowing ? 'Following' : '+ Follow'}
                          </button>
                        )}
                      </div>
                      <p className="text-[13px] font-medium text-white/92 truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                        {card.title || `${card.hostName}'s LIVE`}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Slide Position & Desktop Up/Down Controls */}
          {cards.length > 1 && (
            <div className="hidden sm:flex flex-col items-center gap-2 absolute right-4 top-1/2 -translate-y-1/2 z-20">
              <button
                type="button"
                aria-label="Previous Featured Live"
                disabled={activeIndex === 0}
                onClick={() => scrollToSlide(activeIndex - 1)}
                className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white flex items-center justify-center disabled:opacity-35 hover:bg-black/75 cursor-pointer"
              >
                <ChevronUp size={18} />
              </button>
              <span className="text-[11px] font-semibold text-white/80 tabular-nums bg-black/45 px-2 py-0.5 rounded-full">
                {activeIndex + 1}/{Math.min(cards.length, 20)}
              </span>
              <button
                type="button"
                aria-label="Next Featured Live"
                disabled={activeIndex >= Math.min(cards.length, 20) - 1}
                onClick={() => scrollToSlide(activeIndex + 1)}
                className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white flex items-center justify-center disabled:opacity-35 hover:bg-black/75 cursor-pointer"
              >
                <ChevronDown size={18} />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center bg-gradient-to-b from-[#2A1C3D] via-[#1B1329] to-[#110E1B] space-y-4">
          <p className="text-sm font-semibold text-white/90">
            {activeCategory !== 'All'
              ? `No featured ${activeCategory} streams live right now.`
              : 'No featured live streams active right now.'}
          </p>
          <div className="flex items-center gap-2.5 flex-wrap justify-center">
            {activeCategory !== 'All' && (
              <button
                type="button"
                onClick={() => onSelectCategory('All')}
                className="px-4 py-2 min-h-[40px] rounded-full bg-white/15 text-xs font-bold text-white cursor-pointer hover:bg-white/25"
              >
                Show All
              </button>
            )}
            <button
              type="button"
              onClick={onOpenGoLive}
              className="px-5 py-2 min-h-[40px] rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#FB923C] text-xs font-extrabold text-white cursor-pointer shadow-lg"
            >
              Go Live Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
