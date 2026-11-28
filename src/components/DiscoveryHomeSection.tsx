import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Compass,
  Flame,
  MapPin,
  Mic,
  Sparkles,
  Star,
  Swords,
  Users,
  Video,
  Zap,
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
import { DiscoverSearchBar } from './discovery/DiscoverSearchBar';
import {
  DiscoverHeroBanner,
  type HeroSlideItem,
} from './discovery/DiscoverHeroBanner';
import { LiveStreamCard } from './discovery/LiveStreamCard';
import { VoiceRoomCard } from './discovery/VoiceRoomCard';
import { VideoRoomCard } from './discovery/VideoRoomCard';
import { CreatorAvatarItem } from './discovery/CreatorAvatarItem';

export type DiscoveryTargetRoute =
  | 'home'
  | 'live'
  | 'voice'
  | 'video'
  | 'messages'
  | 'community'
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
  onOpenSearch: () => void;
  onOpenRoom: (roomId: string, preferredMode?: 'live' | 'voice' | 'video') => void;
  onOpenGoLive: (preferredMode?: 'standard_live' | 'voice' | 'video') => void;
  onOpenMemberProfile: (member: MemberDirectoryProfile) => void;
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
  onOpenSearch,
  onOpenRoom,
  onOpenGoLive,
  onOpenMemberProfile,
}: DiscoveryHomeSectionProps) {
  const [filterQuery, setFilterQuery] = useState('');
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

  const followerCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of follows) {
      counts[f.targetUid] = (counts[f.targetUid] ?? 0) + 1;
    }
    return counts;
  }, [follows]);

  const activeHostUids = useMemo(() => {
    const set = new Set<string>();
    for (const r of liveRooms) {
      if (r.isActive) set.add(r.hostUid);
    }
    return set;
  }, [liveRooms]);

  const roomById = useMemo(() => {
    const map = new Map<string, LiveRoom>();
    for (const r of liveRooms) map.set(r.id, r);
    return map;
  }, [liveRooms]);

  const normalizedQuery = filterQuery.trim().toLowerCase();

  // Fetch authoritative discovery feed from server.ts with instant fallback
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!myAccount) return;
      try {
        const res = await fetchDiscoveryFeed({
          tab: discoveryTab,
          category: discoveryCategory,
          q: filterQuery.trim() || undefined,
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
  }, [
    myAccount,
    discoveryTab,
    discoveryCategory,
    filterQuery,
    liveRooms.length,
  ]);

  const fallbackFeed = useMemo(
    () =>
      buildLocalFallbackDiscoveryFeed({
        tab: discoveryTab,
        category: discoveryCategory,
        q: filterQuery,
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
      filterQuery,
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

    // Merge any newly created local rooms not yet synced so newly started streams show immediately
    const seen = new Set(serverFeed.rooms.map((c) => c.id));
    const missingLocal = fallbackFeed.rooms.filter((c) => !seen.has(c.id));
    if (missingLocal.length === 0) return serverFeed;
    return {
      ...serverFeed,
      rooms: [...serverFeed.rooms, ...missingLocal].sort(
        (a, b) => b.heatScore - a.heatScore
      ),
    };
  }, [serverFeed, fallbackFeed, discoveryTab, discoveryCategory]);

  const discoveryCards = effectiveFeed.rooms;

  const trendingLiveStreams = useMemo(() => {
    return liveRooms
      .filter(
        (r) =>
          r.isActive &&
          r.roomType !== 'voice' &&
          r.roomType !== 'video' &&
          (!normalizedQuery ||
            r.title.toLowerCase().includes(normalizedQuery) ||
            r.hostName.toLowerCase().includes(normalizedQuery) ||
            (r.category ?? '').toLowerCase().includes(normalizedQuery))
      )
      .sort((a, b) => {
        const heatDiff = (b.heatScore ?? 0) - (a.heatScore ?? 0);
        if (heatDiff !== 0) return heatDiff;
        return (b.diamondScore ?? 0) - (a.diamondScore ?? 0);
      });
  }, [liveRooms, normalizedQuery]);

  const activeVoiceRooms = useMemo(() => {
    return liveRooms.filter(
      (r) =>
        r.isActive &&
        r.roomType === 'voice' &&
        (!normalizedQuery ||
          r.title.toLowerCase().includes(normalizedQuery) ||
          r.hostName.toLowerCase().includes(normalizedQuery))
    );
  }, [liveRooms, normalizedQuery]);

  const activeVideoRooms = useMemo(() => {
    return liveRooms.filter(
      (r) =>
        r.isActive &&
        r.roomType === 'video' &&
        (!normalizedQuery ||
          r.title.toLowerCase().includes(normalizedQuery) ||
          r.hostName.toLowerCase().includes(normalizedQuery))
    );
  }, [liveRooms, normalizedQuery]);

  const recommendedCreators = useMemo(() => {
    return members
      .filter((m) => m.accountStatus === 'approved' && m.uid !== myAccount?.uid)
      .filter(
        (m) =>
          !normalizedQuery ||
          m.displayName.toLowerCase().includes(normalizedQuery) ||
          m.username.toLowerCase().includes(normalizedQuery) ||
          m.bigoId.toLowerCase().includes(normalizedQuery)
      )
      .sort((a, b) => {
        const scoreA =
          (activeHostUids.has(a.uid) ? 10 : 0) +
          (a.isOnline ? 4 : 0) +
          (a.isVerifiedBadge ? 3 : 0) +
          (a.isCreatorBadge ? 2 : 0) +
          (a.vipLevel ?? 0) * 0.2 +
          (followerCounts[a.uid] ?? 0) * 0.1;
        const scoreB =
          (activeHostUids.has(b.uid) ? 10 : 0) +
          (b.isOnline ? 4 : 0) +
          (b.isVerifiedBadge ? 3 : 0) +
          (b.isCreatorBadge ? 2 : 0) +
          (b.vipLevel ?? 0) * 0.2 +
          (followerCounts[b.uid] ?? 0) * 0.1;
        return scoreB - scoreA;
      })
      .slice(0, 10);
  }, [members, myAccount?.uid, normalizedQuery, activeHostUids, followerCounts]);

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
        cta: 'Discover Rooms',
        artworkWebp: '/assets/optimized/hiraya-hero-banner-slide2.webp',
        artworkFallback:
          '/assets/aistudio/file_00000000ce1882118be287d03a5918c4_aadda02a.png',
        artworkAlt: 'HIRAYA — Find Room & Make Friends · Discover Join Connect',
        artworkObjPosClass: 'object-[50%_20%]',
        artworkMaxWidthClass: 'sm:max-w-[460px] lg:max-w-[520px]',
        action: () => onNavigate('live'),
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
    recommendedCreators[0]?.profilePicture ||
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

  const handleOpenVoiceRoom = useCallback(
    (roomId: string) => onOpenRoom(roomId, 'voice'),
    [onOpenRoom]
  );
  const handleOpenVideoRoom = useCallback(
    (roomId: string) => onOpenRoom(roomId, 'video'),
    [onOpenRoom]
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
    <section id="discovery-home" className="pb-4 overflow-x-clip">
      {/* 1 & 2. Full-Width Sliding Hero Banner Extended Flush to Top with Search Bar Overlay */}
      <DiscoverHeroBanner
        slides={heroSlides}
        spotlightImageUrl={spotlightImageUrl}
        hasLiveStream={discoveryCards.length > 0 || trendingLiveStreams.length > 0}
        onOpenGoLive={handleBannerGoLive}
        searchOverlay={
          <DiscoverSearchBar
            value={filterQuery}
            onChange={setFilterQuery}
            onOpenGlobalSearch={onOpenSearch}
          />
        }
      />

      <div className="max-w-[1140px] mx-auto px-2.5 sm:px-5 pt-2.5 sm:pt-4 space-y-3 sm:space-y-4">
        {statusError && (
          <div className="rounded-xl bg-[#2A0A1E] border border-[#EF4444]/60 px-3 py-1.5 text-[11px] text-[#FECACA]">
            {statusError}
          </div>
        )}

        {/* 5-Tab Live Discovery Navigation Strip (Follow | Popular | Featured | Explore | Nearby) */}
        <div className="space-y-2">
          <div
            role="tablist"
            aria-label="Live Discovery Feed Tabs"
            className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar border-b border-white/10 pb-1.5"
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
                  className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] sm:text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-[0_4px_14px_rgba(168,85,247,0.4)]'
                      : 'bg-white/6 hover:bg-white/12 text-[#D8B4FE] hover:text-white border border-white/8'
                  }`}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Horizontal Category Filter Chips (All | Music | Chat | Gaming | PK) */}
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
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#F4D06F] text-[#1A0836] shadow-[0_2px_10px_rgba(244,208,111,0.35)]'
                        : 'bg-[#1A093A] border border-[#8B5CF6]/35 text-[#E9D5FF] hover:border-[#C084FC]/70'
                    }`}
                  >
                    {cat === 'PK' ? '⚔ PK' : cat}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('live')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-[#E9D5FF] hover:text-[#F4D06F] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>See All</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Featured "PK EVENTS" Banner */}
        <button
          type="button"
          onClick={() => {
            if (effectiveFeed.activePkRoomId) {
              handleOpenDiscoveryRoom(effectiveFeed.activePkRoomId);
            } else {
              setDiscoveryCategory((prev) => (prev === 'PK' ? 'All' : 'PK'));
            }
          }}
          className="w-full rounded-2xl overflow-hidden bg-gradient-to-r from-[#2E094F] via-[#581C87] to-[#9D174D] border border-[#F4D06F]/55 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left shadow-[0_6px_22px_rgba(168,85,247,0.3)] hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FACC15] to-[#EA580C] text-[#1A0836] flex items-center justify-center shrink-0 shadow">
              <Swords size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-[1px] rounded bg-[#F4D06F] text-[#1A0836] text-[9px] font-black uppercase tracking-wider shrink-0">
                  PK EVENTS
                </span>
                <span className="text-[11px] font-extrabold text-white truncate">
                  {effectiveFeed.pkEventCount > 0
                    ? `${effectiveFeed.pkEventCount} Live PK Showdown${effectiveFeed.pkEventCount > 1 ? 's' : ''} Active`
                    : 'Hourly & Random PK Arena'}
                </span>
              </div>
              <p className="text-[10.5px] text-[#F5D0FE] truncate mt-0.5">
                {effectiveFeed.activePkRoomId
                  ? 'Tap to enter the hottest live PK battle and support your host!'
                  : 'Go Live and tap Random PK to share viewers & climb Room Rank.'}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/40 border border-[#F4D06F]/60 text-[10px] font-extrabold text-[#FEF08A] whitespace-nowrap shrink-0">
            <Zap size={10} />
            <span>{effectiveFeed.activePkRoomId ? 'Watch PK' : 'Filter PK'}</span>
          </span>
        </button>

        {/* 3. Live Discovery 2-Column Room Grid */}
        <div className="space-y-2 font-sans">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Flame size={16} className="text-[#FB923C]" aria-hidden="true" />
              <h2 className="font-sans text-[13.5px] sm:text-base font-bold text-white tracking-tight">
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
              <span className="px-1.5 py-[1px] rounded-full bg-white/10 text-[10px] font-bold text-[#E9D5FF] tabular-nums">
                {discoveryCards.length}
              </span>
            </div>

            <button
              type="button"
              onClick={handleBannerGoLive}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-[10.5px] font-bold text-white whitespace-nowrap shrink-0 cursor-pointer shadow"
            >
              <Zap size={10} />
              <span>Go Live</span>
            </button>
          </div>

          {discoveryCards.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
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
            <div className="rounded-2xl bg-[#160736]/80 border border-white/10 py-6 px-4 text-center space-y-2">
              <p className="text-xs font-semibold text-[#E9D5FF]">
                {discoveryTab === 'follow'
                  ? 'None of your followed hosts are live right now.'
                  : discoveryCategory !== 'All'
                    ? `No active ${discoveryCategory} streams right now.`
                    : 'Walang available na naka-live sa ngayon.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                {discoveryCategory !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setDiscoveryCategory('All')}
                    className="px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold text-white cursor-pointer"
                  >
                    Show All Categories
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleBannerGoLive}
                  className="px-3.5 py-1 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-[11px] font-bold text-white cursor-pointer"
                >
                  Start Live Room (+New Boost)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4. Active Voice Rooms */}
        <div className="space-y-1.5 font-sans">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Mic size={16} className="text-[#E879F9]" aria-hidden="true" />
              <h2 className="font-sans text-[13.5px] sm:text-base font-bold text-white tracking-tight">
                Active Voice Rooms
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('voice')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-[#E9D5FF] hover:text-[#F4D06F] min-h-[26px] cursor-pointer"
            >
              <span>See All</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>

          {activeVoiceRooms.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto no-scrollbar snap-x pb-0.5 md:grid md:grid-cols-2 md:overflow-visible">
              {activeVoiceRooms.slice(0, 6).map((room, idx) => (
                <VoiceRoomCard
                  key={room.id}
                  room={room}
                  accentIndex={idx}
                  onOpenRoom={handleOpenVoiceRoom}
                />
              ))}
            </div>
          ) : (
            <p className="py-1 text-center text-[11px] sm:text-xs font-medium text-[#D8B4FE]/90">
              Walang available na Voice Room sa ngayon.
            </p>
          )}
        </div>

        {/* 5. Active Video Rooms */}
        <div className="hiraya-perf-section space-y-1.5 font-sans">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Video
                size={16}
                className="text-[#F472B6] fill-[#F472B6]/40"
                aria-hidden="true"
              />
              <h2 className="font-sans text-[13.5px] sm:text-base font-bold text-white tracking-tight">
                Active Video Rooms
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('video')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-[#E9D5FF] hover:text-[#F4D06F] min-h-[26px] cursor-pointer"
            >
              <span>See All</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>

          {activeVideoRooms.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto no-scrollbar snap-x pb-0.5 md:grid md:grid-cols-3 md:overflow-visible">
              {activeVideoRooms.slice(0, 6).map((room) => (
                <VideoRoomCard
                  key={room.id}
                  room={room}
                  onOpenRoom={handleOpenVideoRoom}
                />
              ))}
            </div>
          ) : (
            <p className="py-1 text-center text-[11px] sm:text-xs font-medium text-[#D8B4FE]/90">
              Walang available na Video Room sa ngayon.
            </p>
          )}
        </div>

        {/* 6. Recommended Creators */}
        <div className="hiraya-perf-section space-y-1.5 font-sans">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Star
                size={16}
                className="text-[#FACC15] fill-[#FACC15]"
                aria-hidden="true"
              />
              <h2 className="font-sans text-[13.5px] sm:text-base font-bold text-white tracking-tight">
                Recommended Creators
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-[#E9D5FF] hover:text-[#F4D06F] min-h-[26px] cursor-pointer"
            >
              <span>See All</span>
              <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>

          {recommendedCreators.length > 0 ? (
            <div className="flex gap-2 sm:gap-3 overflow-x-auto no-scrollbar pb-1">
              {recommendedCreators.map((member, idx) => (
                <CreatorAvatarItem
                  key={member.uid}
                  member={member}
                  isLive={activeHostUids.has(member.uid)}
                  showCrown={
                    idx < 3 ||
                    Boolean(member.isCreatorBadge) ||
                    (member.vipLevel ?? 0) >= 3
                  }
                  onSelect={onOpenMemberProfile}
                />
              ))}
            </div>
          ) : (
            <p className="py-1 text-center text-[11px] sm:text-xs font-medium text-[#D8B4FE]/90">
              Walang available na creator sa ngayon.
            </p>
          )}
        </div>
      </div>
    </section>
  );
});
