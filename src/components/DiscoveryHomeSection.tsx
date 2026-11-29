import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronRight,
  Compass,
  Flame,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';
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
  onNavigate: (target: DiscoveryTargetRoute) => void;
  onOpenSearch?: () => void;
  onOpenRoom: (roomId: string, preferredMode?: 'live' | 'voice' | 'video') => void;
  onOpenGoLive: (preferredMode?: 'standard_live' | 'voice' | 'video') => void;
  onOpenMemberProfile?: (member: MemberDirectoryProfile) => void;
}

const DISCOVERY_TABS: ReadonlyArray<{
  id: DiscoveryTab;
  label: string;
  Icon: typeof Flame;
}> = [
  { id: 'follow', label: 'Follow', Icon: Users },
  { id: 'popular', label: 'Popular', Icon: Flame },
  { id: 'featured', label: 'Featured', Icon: Sparkles },
  { id: 'explore', label: 'Explore', Icon: Compass },
  { id: 'nearby', label: 'Nearby', Icon: MapPin },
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
        rooms: liveRooms,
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
  }, [serverFeed, fallbackFeed, discoveryTab, discoveryCategory, roomById]);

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

  const heroSlides = useMemo<HeroSlideItem[]>(
    () => [
      {
        id: 'hiraya-party',
        eyebrow: 'HIRAYA',
        headlinePrimary: 'Dream Big',
        headlineSecondary: 'Shine Brighter',
        cta: 'Join the Live Party',
        isPrimaryArtwork: true,
        artworkWebp: '/assets/optimized/hiraya-hero-banner-v2.webp',
        artworkFallback:
          '/assets/aistudio/file_0000000050648211bf3b861936179759_db05eb74.png',
        artworkAlt: 'HIRAYA — Live · Connect · Shine — Join the Live Party',
        artworkObjPosClass: 'object-[50%_10%]',
        artworkMaxWidthClass: 'sm:max-w-[780px] lg:max-w-[880px]',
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
        id: 'hiraya-find-room',
        eyebrow: 'HIRAYA',
        headlinePrimary: 'Find Room & Make Friends',
        headlineSecondary: 'Discover · Join · Connect',
        cta: 'Party Rooms',
        artworkWebp: '/assets/optimized/hiraya-hero-banner-slide2.webp',
        artworkFallback:
          '/assets/aistudio/file_00000000ce1882118be287d03a5918c4_aadda02a.png',
        artworkAlt: 'HIRAYA — Find Room & Make Friends · Discover Join Connect',
        artworkObjPosClass: 'object-[50%_20%]',
        artworkMaxWidthClass: 'sm:max-w-[460px] lg:max-w-[520px]',
        action: () => onNavigate('party'),
      },
      {
        id: 'hiraya-gifts',
        eyebrow: 'GIFTS',
        headlinePrimary: 'Show Your Love & Support',
        headlineSecondary: 'Crown · Love Heart · Bunny · Dream Castle',
        cta: 'Explore Gifts',
        artworkWebp: '/assets/optimized/hiraya-hero-banner-slide3.webp',
        artworkFallback:
          '/assets/aistudio/file_00000000826882118197566cea90a0fe_2152bb33.png',
        artworkAlt: 'HIRAYA Gifts — Show Your Love & Support',
        artworkObjPosClass: 'object-[50%_22%]',
        artworkMaxWidthClass: 'sm:max-w-[460px] lg:max-w-[520px]',
        action: () => onNavigate('events'),
      },
      {
        id: 'hiraya-recharge',
        eyebrow: 'HIRAYA DIAMOND RECHARGE',
        headlinePrimary: 'Top Up Your Diamonds and Enjoy More!',
        headlineSecondary: 'Fast & Secure · Easy Process',
        cta: 'Recharge Now',
        artworkWebp: '/assets/optimized/hiraya-hero-banner-slide4.webp',
        artworkFallback:
          '/assets/aistudio/file_0000000046c882118d0beb8224b91d8f_c0c2a2cb.png',
        artworkAlt: 'HIRAYA Diamond Recharge — Top Up Your Diamonds and Enjoy More!',
        artworkObjPosClass: 'object-[50%_24%]',
        artworkMaxWidthClass: 'sm:max-w-[460px] lg:max-w-[520px]',
        action: () => onNavigate('wallet'),
      },
    ],
    [discoveryCards, onOpenRoom, onOpenGoLive, onNavigate]
  );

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
      className="bg-[#EAE7F0] min-h-[calc(100dvh-6.5rem)] pb-20 lg:pb-8 overflow-x-clip"
    >
      <div className="max-w-[1140px] mx-auto px-2.5 sm:px-5 pt-2.5 sm:pt-4 space-y-3 sm:space-y-4">
        {statusError && (
          <div className="rounded-xl bg-[#FEF2F2] px-3 py-1.5 text-[11px] font-medium text-[#B91C1C]">
            {statusError}
          </div>
        )}

        {/* 1. Discover Navigation Tabs & Category Chips — Above the Sliding Banner */}
        <div className="space-y-2">
          <div
            role="tablist"
            aria-label="Live Discovery Feed Tabs"
            className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1"
          >
            {DISCOVERY_TABS.map(({ id, label, Icon }) => {
              const active = discoveryTab === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setDiscoveryTab(id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-full text-[12px] sm:text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] text-white shadow-[0_4px_14px_rgba(124,58,237,0.3)]'
                      : 'bg-[#F1EEF6] hover:bg-[#E4E0ED] text-[#4C1D95]'
                  }`}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Live Category Filters"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
            >
              {DISCOVERY_CATEGORIES.map((cat) => {
                const active = discoveryCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDiscoveryCategory(cat)}
                    className={`px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-[#FDE047] via-[#F59E0B] to-[#D97706] text-[#1E1038] shadow-[0_3px_10px_rgba(245,158,11,0.28)]'
                        : 'bg-[#F1EEF6] text-[#5B4B7A] hover:bg-[#E4E0ED] hover:text-[#4C1D95]'
                    }`}
                  >
                    {cat === 'PK' ? '⚔ PK' : cat}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('party')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-bold text-[#6D28D9] hover:text-[#DB2777] whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] px-1"
            >
              <span>Party Rooms</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 2. Sliding Hero Banner */}
        <DiscoverHeroBanner
          slides={heroSlides}
          spotlightImageUrl={spotlightImageUrl}
          hasLiveStream={discoveryCards.length > 0 || trendingLiveStreams.length > 0}
          onOpenGoLive={handleBannerGoLive}
        />

        {/* 3. Live Discovery 2-Column Room Grid */}
        <div className="space-y-2.5 font-sans pt-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Flame size={17} className="text-[#EA580C] shrink-0" aria-hidden="true" />
              <h2 className="font-sans text-[14px] sm:text-base font-extrabold text-[#1E1038] tracking-tight truncate">
                {discoveryTab === 'popular'
                  ? 'Popular Live Rooms'
                  : discoveryTab === 'follow'
                    ? 'Following Live'
                    : discoveryTab === 'featured'
                      ? 'Featured & Hot Rooms'
                      : discoveryTab === 'explore'
                        ? 'Explore Fresh Streams'
                        : 'Nearby Live Rooms'}
              </h2>
              <span className="px-2 py-[2px] rounded-full bg-[#E4E0ED] text-[10px] font-bold text-[#6D28D9] tabular-nums shrink-0">
                {discoveryCards.length}
              </span>
            </div>

            <button
              type="button"
              onClick={handleBannerGoLive}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-full bg-gradient-to-r from-[#7C3AED] via-[#DB2777] to-[#F59E0B] text-[11px] font-extrabold text-white whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_rgba(219,39,119,0.3)] active:scale-95 transition-transform"
            >
              <Camera
                size={14}
                className="hiraya-camera-attention shrink-0"
                aria-hidden="true"
              />
              <span>Go Live</span>
            </button>
          </div>

          {discoveryCards.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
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
            <div className="rounded-2xl bg-[#F1EEF6] py-8 px-4 text-center space-y-2.5 shadow-[0_6px_20px_rgba(30,16,56,0.05)]">
              <p className="text-xs sm:text-sm font-semibold text-[#4C1D95]">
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
                    className="px-3.5 py-2 min-h-[40px] rounded-full bg-[#E4E0ED] text-[11px] font-bold text-[#5B21B6] cursor-pointer"
                  >
                    Show All Categories
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleBannerGoLive}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full bg-gradient-to-r from-[#7C3AED] via-[#DB2777] to-[#F59E0B] text-[11px] font-extrabold text-white cursor-pointer shadow-[0_4px_14px_rgba(124,58,237,0.28)]"
                >
                  <Camera
                    size={14}
                    className="hiraya-camera-attention"
                    aria-hidden="true"
                  />
                  <span>Start Live Room</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Prominent Floating Animated Camera CTA inside Live */}
      <button
        type="button"
        onClick={handleBannerGoLive}
        aria-label="Go Live with Camera"
        className="fixed bottom-[76px] right-3.5 lg:bottom-6 lg:right-6 z-30 inline-flex items-center gap-2 pl-3 pr-4 py-2.5 min-h-[48px] rounded-full bg-gradient-to-r from-[#6D28D9] via-[#DB2777] to-[#F59E0B] text-white font-extrabold text-xs shadow-[0_10px_28px_rgba(124,58,237,0.42)] border-2 border-white active:scale-95 transition-transform cursor-pointer"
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
