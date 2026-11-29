import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import type {
  DiscoveryCategory,
  DiscoveryFeedResponse,
  DiscoveryRoomCardItem,
  DiscoveryTab,
  FollowRelation,
  LiveRoom,
  MemberDirectoryProfile,
  UserAccount,
} from '../types/community';
import { toggleFollowUser } from '../services/communityService';
import { getRecentlyEndedRoomIds } from '../services/liveRoomService';
import {
  buildLocalFallbackDiscoveryFeed,
  fetchDiscoveryFeed,
} from '../services/discoveryService';
import {
  DiscoverHeroBanner,
  type HeroSlideItem,
} from './discovery/DiscoverHeroBanner';
import { LiveStreamCard } from './discovery/LiveStreamCard';

export type DiscoveryTargetRoute =
  | 'home'
  | 'party'
  | 'live'
  | 'voice'
  | 'video'
  | 'messages'
  | 'community'
  | 'media'
  | 'wallet'
  | 'events'
  | 'profile'
  | 'settings';

interface DiscoveryHomeSectionProps {
  myAccount: UserAccount | null;
  liveRooms: LiveRoom[];
  members: MemberDirectoryProfile[];
  follows: FollowRelation[];
  liveBannerEnabled?: boolean;
  liveBannerUrls?: string[];
  onNavigate: (target: DiscoveryTargetRoute) => void;
  onOpenSearch?: () => void;
  onOpenRoom: (roomId: string, preferredMode?: 'live' | 'voice' | 'video') => void;
  onOpenGoLive: (preferredMode?: 'standard_live' | 'voice' | 'video') => void;
  onOpenMemberProfile?: (member: MemberDirectoryProfile) => void;
}

const DISCOVERY_TABS: ReadonlyArray<{
  id: DiscoveryTab;
  label: string;
}> = [
  { id: 'follow', label: 'Follow' },
  { id: 'popular', label: 'Popular' },
  { id: 'featured', label: 'Featured' },
  { id: 'explore', label: 'Explore' },
  { id: 'nearby', label: 'Near' },
];

const DISCOVERY_CATEGORIES: readonly DiscoveryCategory[] = [
  'All',
  'Music',
  'Chat',
  'Gaming',
  'PK',
];

function formatCompactCount(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return String(num);
}

function discoveryCardToLiveRoom(card: DiscoveryRoomCardItem): LiveRoom {
  return {
    id: card.id,
    title: card.title,
    roomType: card.roomType,
    hostUid: card.hostUid,
    hostName: card.hostName,
    hostAvatar: card.hostAvatar,
    hostBigoId: '',
    maxSeats: card.roomType === 'voice' ? 9 : 6,
    isRestricted: false,
    isActive: true,
    coverUrl: card.coverUrl,
    category: card.category,
    pkBattleId: card.pkBattleId,
    diamondScore: card.diamondScore,
    heatScore: card.heatScore,
    heartCount: card.heartCount,
    peakViewers: card.peakViewers,
    activeViewers: card.activeViewers,
    recentGiftDiamonds: card.recentGiftDiamonds,
    chatAndLikes: card.chatAndLikes,
    pkBonus: card.pkBonus,
    newbieBoost: card.newbieBoost,
    pkWins: card.pkWins,
    startedAtMs: card.startedAtMs,
    createdAt: null,
    updatedAt: null,
  };
}

export const DiscoveryHomeSection = memo(function DiscoveryHomeSection({
  myAccount,
  liveRooms,
  members,
  follows,
  liveBannerEnabled = true,
  liveBannerUrls = [],
  onNavigate,
  onOpenRoom,
  onOpenGoLive,
}: DiscoveryHomeSectionProps) {
  const [discoveryTab, setDiscoveryTab] = useState<DiscoveryTab>('popular');
  const [discoveryCategory, setDiscoveryCategory] =
    useState<DiscoveryCategory>('All');
  const [serverFeed, setServerFeed] = useState<DiscoveryFeedResponse | null>(
    null
  );
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [endedRoomIds, setEndedRoomIds] = useState<Set<string>>(() =>
    getRecentlyEndedRoomIds()
  );
  const seenActiveIdsRef = useRef<Set<string>>(new Set());

  const followingSet = useMemo(() => {
    const set = new Set<string>();
    if (!myAccount) return set;
    for (const f of follows) {
      if (f.followerUid === myAccount.uid) {
        set.add(f.targetUid);
      }
    }
    return set;
  }, [follows, myAccount]);

  const roomById = useMemo(() => {
    const map = new Map<string, LiveRoom>();
    for (const r of liveRooms) map.set(r.id, r);
    return map;
  }, [liveRooms]);

  // Immediately hide any room whose Firestore liveRooms entry disappears or is flagged locally ended
  useEffect(() => {
    const currentActiveIds = new Set<string>();
    for (const r of liveRooms) {
      if (r.isActive) currentActiveIds.add(r.id);
    }

    const removedIds: string[] = [];
    for (const prevId of seenActiveIdsRef.current) {
      if (!currentActiveIds.has(prevId)) {
        removedIds.push(prevId);
      }
    }
    seenActiveIdsRef.current = currentActiveIds;

    if (removedIds.length > 0 || currentActiveIds.size > 0) {
      setEndedRoomIds((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const activeId of currentActiveIds) {
          if (next.delete(activeId)) changed = true;
        }
        for (const remId of removedIds) {
          if (!next.has(remId)) {
            next.add(remId);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, [liveRooms]);

  useEffect(() => {
    const onRoomEnded = (ev: Event) => {
      const roomId = (ev as CustomEvent<{ roomId?: string }>).detail?.roomId;
      if (!roomId) return;
      setEndedRoomIds((prev) => {
        if (prev.has(roomId)) return prev;
        const next = new Set(prev);
        next.add(roomId);
        return next;
      });
      setServerFeed((prev) =>
        prev
          ? {
              ...prev,
              rooms: prev.rooms.filter((c) => c.id !== roomId),
            }
          : prev
      );
    };
    window.addEventListener('hiraya:room-ended', onRoomEnded);
    return () => window.removeEventListener('hiraya:room-ended', onRoomEnded);
  }, []);

  // Fetch authoritative discovery feed from server.ts with instant fallback
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!myAccount) return;
      try {
        const res = await fetchDiscoveryFeed({
          tab: discoveryTab,
          category: discoveryCategory,
          city: myAccount.city || undefined,
        });
        if (!cancelled) {
          setServerFeed(res);
        }
      } catch {
        // Fallback computed below seamlessly handles brief network/auth transitions
      }
    };
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [myAccount, discoveryTab, discoveryCategory, liveRooms.length]);

  const fallbackFeed = useMemo(
    () =>
      buildLocalFallbackDiscoveryFeed({
        tab: discoveryTab,
        category: discoveryCategory,
        q: '',
        viewerUid: myAccount?.uid ?? '',
        viewerCity: myAccount?.city,
        rooms: liveRooms.filter((r) => !endedRoomIds.has(r.id)),
        members,
        followingUids: followingSet,
        pkBattles: [],
      }),
    [
      discoveryTab,
      discoveryCategory,
      myAccount?.uid,
      myAccount?.city,
      liveRooms,
      endedRoomIds,
      members,
      followingSet,
    ]
  );

  const effectiveFeed = useMemo(() => {
    const matchesCurrentScope =
      serverFeed &&
      serverFeed.tab === discoveryTab &&
      serverFeed.category === discoveryCategory;
    if (!matchesCurrentScope) return fallbackFeed;

    const liveServerRooms = serverFeed.rooms.filter((c) => {
      if (endedRoomIds.has(c.id)) return false;
      const localRoom = roomById.get(c.id);
      return !localRoom || localRoom.isActive;
    });

    const seen = new Set(liveServerRooms.map((c) => c.id));
    const missingLocal = fallbackFeed.rooms.filter((c) => !seen.has(c.id));
    const merged = [...liveServerRooms, ...missingLocal];
    if (missingLocal.length === 0 && liveServerRooms.length === serverFeed.rooms.length) {
      return serverFeed;
    }

    if (discoveryTab === 'explore') {
      merged.sort((a, b) => {
        if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
        if (b.startedAtMs !== a.startedAtMs) return b.startedAtMs - a.startedAtMs;
        return b.heatScore - a.heatScore;
      });
    } else if (discoveryTab !== 'nearby') {
      merged.sort((a, b) => {
        if (b.heatScore !== a.heatScore) return b.heatScore - a.heatScore;
        if (b.activeViewers !== a.activeViewers) return b.activeViewers - a.activeViewers;
        return b.startedAtMs - a.startedAtMs;
      });
    }

    return {
      ...serverFeed,
      rooms: merged,
    };
  }, [serverFeed, fallbackFeed, discoveryTab, discoveryCategory, roomById, endedRoomIds]);

  const discoveryCards = effectiveFeed.rooms;

  const trendingLiveStreams = useMemo(() => {
    return liveRooms
      .filter((r) => r.isActive && r.roomType !== 'voice' && r.roomType !== 'video')
      .sort((a, b) => {
        const heatDiff = (b.heatScore ?? 0) - (a.heatScore ?? 0);
        if (heatDiff !== 0) return heatDiff;
        return (b.diamondScore ?? 0) - (a.diamondScore ?? 0);
      });
  }, [liveRooms]);

  const heroSlides = useMemo<HeroSlideItem[]>(() => {
    const cleanCustomUrls = Array.from(
      new Set((liveBannerUrls ?? []).map((u) => u.trim()).filter(Boolean))
    ).slice(0, 8);
    if (cleanCustomUrls.length > 0) {
      const themes: Array<HeroSlideItem['theme']> = [
        'events',
        'party',
        'gifts',
        'recharge',
      ];
      return cleanCustomUrls.map((url, idx) => ({
        id: `hiraya-custom-banner-${idx}`,
        eyebrow: 'HIRAYA',
        headlinePrimary: 'HIRAYA LIVE EVENT',
        headlineSecondary: 'Tap to Explore ·',
        cta: 'Join Now',
        theme: themes[idx % themes.length],
        artworkFallback: url,
        artworkAlt: `HIRAYA Live Banner ${idx + 1}`,
        action: () => onNavigate('events'),
      }));
    }

    return [
      {
        id: 'hiraya-host-events',
        eyebrow: 'HIRAYA',
        headlinePrimary: 'HOST EVENTS',
        headlineSecondary: 'Join Now &',
        cta: 'Win Big',
        theme: 'events',
        isPrimaryArtwork: true,
        action: () => onNavigate('events'),
      },
      {
        id: 'hiraya-live-party',
        eyebrow: 'HIRAYA',
        headlinePrimary: 'LIVE PARTY',
        headlineSecondary: 'Dream Big ·',
        cta: 'Join Stage',
        theme: 'party',
        action: () => {
          const topCard = discoveryCards[0];
          if (topCard) {
            onOpenRoom(
              topCard.id,
              topCard.roomType === 'voice'
                ? 'voice'
                : topCard.roomType === 'video'
                  ? 'video'
                  : 'live'
            );
          } else {
            onOpenGoLive('standard_live');
          }
        },
      },
      {
        id: 'hiraya-vip-gifts',
        eyebrow: 'GIFTS',
        headlinePrimary: 'SHOW YOUR LOVE',
        headlineSecondary: 'Send Gifts &',
        cta: 'Shine Top 1',
        theme: 'gifts',
        action: () => onNavigate('party'),
      },
      {
        id: 'hiraya-recharge',
        eyebrow: 'WALLET',
        headlinePrimary: 'DIAMOND TOP UP',
        headlineSecondary: 'Fast GCash ·',
        cta: 'Recharge Now',
        theme: 'recharge',
        action: () => onNavigate('wallet'),
      },
    ];
  }, [liveBannerUrls, discoveryCards, onOpenRoom, onOpenGoLive, onNavigate]);

  const spotlightImageUrl =
    discoveryCards[0]?.hostAvatar ||
    trendingLiveStreams[0]?.hostAvatar ||
    myAccount?.profilePicture ||
    '/hiraya-emblem.svg';

  const handleOpenDiscoveryRoom = useCallback(
    (roomId: string) => {
      const card = discoveryCards.find((c) => c.id === roomId);
      const room = roomById.get(roomId);
      const rType = card?.roomType ?? room?.roomType;
      const mode: 'live' | 'voice' | 'video' =
        rType === 'voice' ? 'voice' : rType === 'video' ? 'video' : 'live';
      onOpenRoom(roomId, mode);
    },
    [discoveryCards, roomById, onOpenRoom]
  );

  const handleBannerGoLive = useCallback(
    () => onOpenGoLive('standard_live'),
    [onOpenGoLive]
  );

  const handleToggleFollow = useCallback(
    async (targetUid: string) => {
      if (!myAccount) {
        setStatusError('Sign in to follow HIRAYA creators.');
        return;
      }
      if (targetUid === myAccount.uid) return;
      setStatusError(null);
      setFollowBusyUid(targetUid);
      try {
        await toggleFollowUser(
          myAccount,
          targetUid,
          followingSet.has(targetUid)
        );
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : 'Unable to update follow status.'
        );
      } finally {
        setFollowBusyUid(null);
      }
    },
    [myAccount, followingSet]
  );

  return (
    <section
      id="discovery-home"
      className="bg-[#161423] text-white min-h-[calc(100dvh-5.5rem)] pb-2 lg:pb-4 overflow-x-clip"
    >
      <div className="max-w-[1140px] mx-auto px-2 sm:px-5 pt-0 space-y-0.5 sm:space-y-1">
        {statusError && (
          <div className="rounded-xl bg-[#3B0F26] border border-[#F43F5E]/40 px-3 py-1.5 text-[11px] font-medium text-[#FECDD3]">
            {statusError}
          </div>
        )}

        {/* 1. Clean Text Tabs (Follow | Popular | Featured | Explore | Near) */}
        <div className="space-y-0.5">
          <div
            role="tablist"
            aria-label="Live Discovery Feed Tabs"
            className="flex items-center justify-between sm:justify-start sm:gap-7 px-1 sm:px-0 overflow-x-auto no-scrollbar"
          >
            {DISCOVERY_TABS.map(({ id, label }) => {
              const active = discoveryTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setDiscoveryTab(id)}
                  className={`relative flex flex-col items-center justify-center py-0 min-h-[28px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-white text-[15.5px] sm:text-[17px] font-bold'
                      : 'text-[#9B95B0] hover:text-white/90 text-[14.5px] sm:text-[15.5px] font-medium'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    aria-hidden="true"
                    className={`mt-0 h-[3px] rounded-full transition-all duration-150 ${
                      active
                        ? 'w-5 bg-gradient-to-r from-[#A855F7] to-[#EC4899] opacity-100'
                        : 'w-0 opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* 2. Category Filter Chips (All + Categories) */}
          <div
            role="group"
            aria-label="Live Category Filters"
            className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar"
          >
            {DISCOVERY_CATEGORIES.map((cat) => {
              const active = discoveryCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDiscoveryCategory(cat)}
                  className={`px-3.5 py-0.5 min-h-[26px] rounded-full text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#FB923C] text-white font-bold shadow-[0_3px_12px_rgba(236,72,153,0.34)]'
                      : 'bg-[#322F42] text-[#D8D4EA] hover:bg-[#3F3B54] font-medium'
                  }`}
                >
                  {cat === 'PK' ? '⚔ PK' : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Compact Slim Sliding Banner (admin ON/OFF toggleable) */}
        {liveBannerEnabled !== false && (
          <DiscoverHeroBanner
            slides={heroSlides}
            spotlightImageUrl={spotlightImageUrl}
            hasLiveStream={discoveryCards.length > 0 || trendingLiveStreams.length > 0}
            onOpenGoLive={handleBannerGoLive}
          />
        )}

        {/* 4. Live Discovery 2-Column Room Grid */}
        <div className="font-sans">
          {discoveryCards.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-2">
              {discoveryCards.slice(0, 20).map((card) => {
                const room =
                  roomById.get(card.id) ?? discoveryCardToLiveRoom(card);
                return (
                  <LiveStreamCard
                    key={card.id}
                    room={room}
                    discoveryItem={card}
                    gridMode
                    isMe={myAccount?.uid === card.hostUid}
                    isFollowing={
                      card.isFollowingHost || followingSet.has(card.hostUid)
                    }
                    isBusy={followBusyUid === card.hostUid}
                    compactCountText={formatCompactCount(card.diamondScore ?? 0)}
                    viewerCountText={formatCompactCount(card.activeViewers ?? 1)}
                    onOpenRoom={handleOpenDiscoveryRoom}
                    onToggleFollow={handleToggleFollow}
                  />
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#221E32] border border-white/10 py-10 px-4 text-center space-y-3">
              <p className="text-xs sm:text-sm font-semibold text-[#E2DFF0]">
                {discoveryTab === 'follow'
                  ? 'None of your followed hosts are live right now.'
                  : discoveryCategory !== 'All'
                    ? `No active ${discoveryCategory} streams right now.`
                    : 'No live streams available right now.'}
              </p>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                {discoveryCategory !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setDiscoveryCategory('All')}
                    className="px-4 py-2 min-h-[40px] rounded-full bg-[#322F42] text-[11px] font-bold text-white cursor-pointer hover:bg-[#3F3B54]"
                  >
                    Show All Categories
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleBannerGoLive}
                  className="inline-flex items-center justify-center px-5 py-2 min-h-[40px] rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#FB923C] text-[11px] font-extrabold text-white cursor-pointer shadow-[0_4px_14px_rgba(236,72,153,0.34)]"
                >
                  <span>Start Live Room</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single Floating Animated Go Live Camera CTA */}
      <button
        type="button"
        onClick={handleBannerGoLive}
        aria-label="Go Live with Camera"
        className="fixed bottom-[78px] right-3.5 lg:bottom-6 lg:right-6 z-30 inline-flex items-center gap-2 pl-3 pr-4 py-2.5 min-h-[46px] rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#F59E0B] text-white font-extrabold text-xs shadow-[0_10px_28px_rgba(236,72,153,0.42)] border border-white/60 active:scale-95 transition-transform cursor-pointer"
      >
        <span className="relative inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/20">
          <span
            aria-hidden="true"
            className="hiraya-camera-ring absolute inset-0 rounded-full border-2 border-white/80 pointer-events-none"
          />
          <Camera
            size={16}
            className="hiraya-camera-attention relative z-10 text-white"
            aria-hidden="true"
          />
        </span>
        <span className="tracking-tight whitespace-nowrap">Go Live</span>
      </button>
    </section>
  );
});
