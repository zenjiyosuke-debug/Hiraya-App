import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  LocateFixed,
  MapPin,
  RefreshCw,
  X,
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
import {
  syncOwnMemberLocation,
  toggleFollowUser,
} from '../services/communityService';
import { getRecentlyEndedRoomIds } from '../services/liveRoomService';
import {
  buildLocalFallbackDiscoveryFeed,
  fetchDiscoveryFeed,
  syncLocationToServer,
} from '../services/discoveryService';
import {
  computeLocationProximityScore,
  detectDeviceLocationDefaults,
  doesHostMatchNearbyCity,
  inferCountryFromLocation,
  inferRegionFromLocation,
  isSoloLiveRoomType,
  normalizeCityKey,
  normalizeLocationText,
} from '../utils/rankingBadges';
import {
  queryBrowserGeolocationPermission,
  readCachedGpsLocation,
  requestBrowserGeolocation,
  subscribeGpsLocationChanges,
  type GpsLocationState,
} from '../utils/geolocation';
import {
  DiscoverHeroBanner,
  type HeroSlideItem,
} from './discovery/DiscoverHeroBanner';
import { LiveStreamCard } from './discovery/LiveStreamCard';
import { FeaturedSwipeFeed } from './discovery/FeaturedSwipeFeed';
import {
  ALL_EXPLORE_COUNTRIES,
  CountryFlagSvg,
  EXPLORE_COUNTRIES_PAGE_1,
  EXPLORE_COUNTRIES_PAGE_2,
  type CountryRegionItem,
} from './discovery/CountryFlags';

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
  activeTab?: DiscoveryTab;
  onChangeTab?: (tab: DiscoveryTab) => void;
  liveBannerEnabled?: boolean;
  liveBannerUrls?: string[];
  onNavigate: (target: DiscoveryTargetRoute) => void;
  onOpenSearch?: () => void;
  onOpenRoom: (roomId: string, preferredMode?: 'live' | 'voice' | 'video') => void;
  onOpenGoLive: (preferredMode?: 'standard_live' | 'voice' | 'video') => void;
  onOpenMemberProfile?: (member: MemberDirectoryProfile) => void;
}

export const DISCOVERY_TABS: ReadonlyArray<{
  id: DiscoveryTab;
  label: string;
}> = [
  { id: 'follow', label: 'Follow' },
  { id: 'popular', label: 'Popular' },
  { id: 'featured', label: 'Featured' },
  { id: 'explore', label: 'Explore' },
  { id: 'nearby', label: 'Nearby' },
];

const DISCOVERY_CATEGORIES: readonly DiscoveryCategory[] = [
  'All',
  'Music',
  'Chat',
  'Gaming',
  'PK',
];

const NEARBY_CITIES = [
  'Manila',
  'Quezon City',
  'Makati',
  'Cebu',
  'Davao',
  'Tokyo',
  'Seoul',
  'Riyadh',
  'Dubai',
  'Singapore',
  'Global',
] as const;

function formatCompactCount(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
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
  activeTab: controlledTab,
  onChangeTab,
  liveBannerEnabled = true,
  liveBannerUrls = [],
  onNavigate,
  onOpenRoom,
  onOpenGoLive,
}: DiscoveryHomeSectionProps) {
  const [internalTab, setInternalTab] = useState<DiscoveryTab>('popular');
  const deviceLocation = useMemo(() => detectDeviceLocationDefaults(), []);
  const [gpsState, setGpsState] = useState<GpsLocationState>(() => {
    const cached = readCachedGpsLocation();
    if (cached) return cached;
    return {
      status: 'idle',
      city: deviceLocation.city,
      region: deviceLocation.regionId,
      country: deviceLocation.country,
      countryCode: deviceLocation.countryCode,
    };
  });
  const [isLocating, setIsLocating] = useState(false);
  const autoLocationAttemptedRef = useRef(false);

  const [selectedNearbyCity, setSelectedNearbyCity] = useState<string>(
    () =>
      readCachedGpsLocation()?.city ||
      (myAccount?.city || '').trim() ||
      deviceLocation.city
  );
  const [hasPickedCity, setHasPickedCity] = useState(false);
  const [isCityPickerOpen, setIsCityPickerOpen] = useState(false);

  const lastSyncedGpsTsRef = useRef<number>(0);

  const applyResolvedGps = useCallback(
    (resolved: GpsLocationState) => {
      setGpsState(resolved);
      if (resolved.status === 'granted') {
        if (resolved.city) {
          setSelectedNearbyCity(resolved.city);
          setHasPickedCity(false);
        }
        const stamp = resolved.updatedAtMs ?? 0;
        if (stamp > lastSyncedGpsTsRef.current) {
          lastSyncedGpsTsRef.current = stamp;
          void syncLocationToServer({
            city: resolved.city,
            country: resolved.country,
            lat: resolved.lat,
            lng: resolved.lng,
          });
          if (myAccount?.uid) {
            void syncOwnMemberLocation(
              myAccount.uid,
              resolved.city,
              resolved.country
            );
          }
        }
      }
    },
    [myAccount?.uid]
  );

  const handleRequestLocation = useCallback(
    (forceRefresh = false) => {
      setIsLocating(true);
      void requestBrowserGeolocation({ forceRefresh })
        .then((resolved) => {
          applyResolvedGps(resolved);
        })
        .finally(() => {
          setIsLocating(false);
        });
    },
    [applyResolvedGps]
  );

  const discoveryTab = controlledTab ?? internalTab;
  const setDiscoveryTab = useCallback(
    (next: DiscoveryTab) => {
      if (onChangeTab) onChangeTab(next);
      else setInternalTab(next);
      if (next === 'nearby' || next === 'explore') {
        handleRequestLocation(false);
      }
    },
    [onChangeTab, handleRequestLocation]
  );

  useEffect(() => {
    return subscribeGpsLocationChanges((next) => {
      applyResolvedGps(next);
    });
  }, [applyResolvedGps]);

  useEffect(() => {
    if (autoLocationAttemptedRef.current) return;
    autoLocationAttemptedRef.current = true;
    void queryBrowserGeolocationPermission().then((perm) => {
      if (perm === 'granted' || perm === 'prompt') {
        handleRequestLocation(false);
      } else if (perm === 'denied') {
        setGpsState((prev) => ({
          ...prev,
          status: 'denied',
          errorMessage:
            'Location permission is blocked. Allow location access in your browser settings for accurate Nearby & Explore.',
        }));
      }
    });
  }, [handleRequestLocation]);

  const [discoveryCategory, setDiscoveryCategory] =
    useState<DiscoveryCategory>('All');
  const [selectedCountry, setSelectedCountry] =
    useState<CountryRegionItem | null>(null);
  const [showAllCountries, setShowAllCountries] = useState(false);
  const [countryPage, setCountryPage] = useState<0 | 1>(0);
  const countryCarouselRef = useRef<HTMLDivElement | null>(null);

  const activeGpsCity =
    gpsState.status === 'granted' ? gpsState.city.trim() : '';
  const activeGpsCountry =
    gpsState.status === 'granted' ? gpsState.country.trim() : '';

  const viewerCountry = useMemo(
    () =>
      activeGpsCountry ||
      (myAccount?.country || '').trim() ||
      deviceLocation.country,
    [activeGpsCountry, myAccount?.country, deviceLocation.country]
  );

  const defaultCity = useMemo(
    () =>
      activeGpsCity ||
      (myAccount?.city || '').trim() ||
      deviceLocation.city,
    [activeGpsCity, myAccount?.city, deviceLocation.city]
  );

  useEffect(() => {
    const preferredCity = activeGpsCity || (myAccount?.city || '').trim();
    if (!hasPickedCity && preferredCity && preferredCity !== selectedNearbyCity) {
      setSelectedNearbyCity(preferredCity);
    }
  }, [activeGpsCity, myAccount?.city, hasPickedCity, selectedNearbyCity]);

  const [serverFeed, setServerFeed] = useState<DiscoveryFeedResponse | null>(
    null
  );
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [endedRoomIds, setEndedRoomIds] = useState<Set<string>>(() =>
    getRecentlyEndedRoomIds()
  );
  const seenActiveIdsRef = useRef<Set<string>>(new Set());

  // Horizontal swipe gesture tracking for tab switching
  const tabSwipeStartRef = useRef<{
    x: number;
    y: number;
    blocked: boolean;
  } | null>(null);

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

  const effectiveCategory: DiscoveryCategory =
    discoveryTab === 'featured' ? discoveryCategory : 'All';

  const isBrowsingOtherNearbyCity = useMemo(
    () =>
      discoveryTab === 'nearby' &&
      hasPickedCity &&
      normalizeCityKey(selectedNearbyCity) !==
        normalizeCityKey(activeGpsCity || defaultCity),
    [discoveryTab, hasPickedCity, selectedNearbyCity, activeGpsCity, defaultCity]
  );

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!myAccount) return;
      try {
        const res = await fetchDiscoveryFeed({
          tab: discoveryTab,
          category: effectiveCategory,
          city: discoveryTab === 'nearby' ? selectedNearbyCity : defaultCity,
          country: viewerCountry,
          lat: isBrowsingOtherNearbyCity ? undefined : gpsState.lat,
          lng: isBrowsingOtherNearbyCity ? undefined : gpsState.lng,
        });
        if (!cancelled) {
          setServerFeed(res);
        }
      } catch {
        // Fallback handles brief network/auth transitions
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
    effectiveCategory,
    selectedNearbyCity,
    defaultCity,
    viewerCountry,
    isBrowsingOtherNearbyCity,
    gpsState.lat,
    gpsState.lng,
    liveRooms.length,
  ]);

  const fallbackFeed = useMemo(
    () =>
      buildLocalFallbackDiscoveryFeed({
        tab: discoveryTab,
        category: effectiveCategory,
        q: '',
        viewerUid: myAccount?.uid ?? '',
        viewerCity: discoveryTab === 'nearby' ? selectedNearbyCity : defaultCity,
        viewerCountry,
        rooms: liveRooms.filter((r) => !endedRoomIds.has(r.id)),
        members,
        followingUids: followingSet,
        pkBattles: [],
      }),
    [
      discoveryTab,
      effectiveCategory,
      myAccount?.uid,
      selectedNearbyCity,
      defaultCity,
      viewerCountry,
      liveRooms,
      endedRoomIds,
      members,
      followingSet,
    ]
  );

  const viewerLocContext = useMemo(() => {
    const city = discoveryTab === 'nearby' ? selectedNearbyCity : defaultCity;
    return {
      city,
      regionId: inferRegionFromLocation(city, viewerCountry, ''),
      countryCode: inferCountryFromLocation(city, viewerCountry, '').code,
      lat: !isBrowsingOtherNearbyCity ? gpsState.lat : undefined,
      lng: !isBrowsingOtherNearbyCity ? gpsState.lng : undefined,
    };
  }, [
    discoveryTab,
    selectedNearbyCity,
    defaultCity,
    viewerCountry,
    isBrowsingOtherNearbyCity,
    gpsState.lat,
    gpsState.lng,
  ]);

  const effectiveFeed = useMemo(() => {
    const matchesCurrentScope =
      serverFeed &&
      serverFeed.tab === discoveryTab &&
      serverFeed.category === effectiveCategory;
    if (!matchesCurrentScope) return fallbackFeed;

    const liveServerRooms = serverFeed.rooms.filter((c) => {
      if (endedRoomIds.has(c.id)) return false;
      if (
        (discoveryTab === 'featured' || discoveryTab === 'explore') &&
        !isSoloLiveRoomType(c.roomType)
      ) {
        return false;
      }
      if (discoveryTab === 'follow' && !followingSet.has(c.hostUid)) {
        return false;
      }
      const localRoom = roomById.get(c.id);
      return !localRoom || localRoom.isActive;
    });

    const seen = new Set(liveServerRooms.map((c) => c.id));
    const missingLocal = fallbackFeed.rooms.filter((c) => !seen.has(c.id));
    const mergedRaw = [...liveServerRooms, ...missingLocal];

    const qualifiedByHeat = [...mergedRaw]
      .filter((c) => (c.diamondScore ?? 0) > 0 || (c.recentGiftDiamonds ?? 0) > 0)
      .sort((a, b) => {
        if (b.heatScore !== a.heatScore) return b.heatScore - a.heatScore;
        if (b.diamondScore !== a.diamondScore) return b.diamondScore - a.diamondScore;
        if (b.activeViewers !== a.activeViewers) {
          return b.activeViewers - a.activeViewers;
        }
        return b.startedAtMs - a.startedAtMs;
      });
    const mergedRankById = new Map<string, number>();
    qualifiedByHeat.forEach((c, idx) => {
      mergedRankById.set(c.id, idx + 1);
    });
    const merged = mergedRaw.map((c) => ({
      ...c,
      rank: mergedRankById.get(c.id),
    }));

    if (discoveryTab === 'explore' || discoveryTab === 'nearby') {
      merged.sort((a, b) => {
        const aProx = computeLocationProximityScore(viewerLocContext, {
          city: a.hostCity,
          regionId: a.regionId,
          countryCode: a.countryCode,
          lat: a.hostLat,
          lng: a.hostLng,
        });
        const bProx = computeLocationProximityScore(viewerLocContext, {
          city: b.hostCity,
          regionId: b.regionId,
          countryCode: b.countryCode,
          lat: b.hostLat,
          lng: b.hostLng,
        });
        if (bProx !== aProx) return bProx - aProx;
        if (
          typeof a.distanceKm === 'number' &&
          typeof b.distanceKm === 'number' &&
          a.distanceKm !== b.distanceKm
        ) {
          return a.distanceKm - b.distanceKm;
        }
        if (b.heatScore !== a.heatScore) return b.heatScore - a.heatScore;
        return b.activeViewers - a.activeViewers;
      });
    } else {
      merged.sort((a, b) => {
        if (b.heatScore !== a.heatScore) return b.heatScore - a.heatScore;
        if (b.diamondScore !== a.diamondScore) return b.diamondScore - a.diamondScore;
        if (b.activeViewers !== a.activeViewers) {
          return b.activeViewers - a.activeViewers;
        }
        return b.startedAtMs - a.startedAtMs;
      });
    }

    return {
      ...serverFeed,
      rooms: merged,
    };
  }, [
    serverFeed,
    fallbackFeed,
    discoveryTab,
    effectiveCategory,
    roomById,
    endedRoomIds,
    followingSet,
    viewerLocContext,
  ]);

  const discoveryCards = useMemo(() => {
    const baseRooms = effectiveFeed.rooms.filter((c) => {
      if (
        (discoveryTab === 'featured' || discoveryTab === 'explore') &&
        (!isSoloLiveRoomType(c.roomType) ||
          c.roomTypeLabel === 'Multi-Guest' ||
          c.roomTypeLabel === 'Voice Room' ||
          c.roomTypeLabel === 'Video Room')
      ) {
        return false;
      }
      if (discoveryTab === 'follow' && !followingSet.has(c.hostUid)) {
        return false;
      }
      return true;
    });

    if (discoveryTab === 'nearby') {
      const allowRadius =
        !isBrowsingOtherNearbyCity &&
        normalizeCityKey(selectedNearbyCity) ===
          normalizeCityKey(activeGpsCity || defaultCity);
      return baseRooms.filter((c) =>
        doesHostMatchNearbyCity({
          selectedCity: selectedNearbyCity,
          hostCity: c.hostCity,
          distanceKm: c.distanceKm,
          allowRadiusMatch: allowRadius,
        })
      );
    }

    if (discoveryTab !== 'explore' || !selectedCountry) {
      return baseRooms;
    }
    if (selectedCountry.id === 'GLOBAL') return baseRooms;
    return baseRooms.filter((c) => {
      if (c.countryCode && c.countryCode.toUpperCase() === selectedCountry.id) {
        return true;
      }
      const hay = normalizeLocationText(
        `${c.regionId} ${c.regionLabel} ${c.hostCity || ''} ${c.hostCountry || ''} ${c.category} ${c.title}`
      );
      return selectedCountry.regionKeywords.some((kw) =>
        new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(hay)
      );
    });
  }, [
    effectiveFeed.rooms,
    discoveryTab,
    selectedCountry,
    followingSet,
    selectedNearbyCity,
    activeGpsCity,
    defaultCity,
    isBrowsingOtherNearbyCity,
  ]);

  const trendingLiveStreams = useMemo(() => {
    return liveRooms
      .filter((r) => r.isActive && isSoloLiveRoomType(r.roomType))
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
        id: 'hiraya-agency-events',
        eyebrow: 'HIRAYA',
        headlinePrimary: 'AGENCY EVENTS',
        headlineSecondary: 'Join Now &',
        cta: 'Win Big',
        theme: 'events',
        isPrimaryArtwork: true,
        action: () => onNavigate('events'),
      },
      {
        id: 'hiraya-pk-events',
        eyebrow: 'HIRAYA',
        headlinePrimary: 'PK EVENTS',
        headlineSecondary: 'Battle Live ·',
        cta: 'Join Arena',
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

  const handleSectionTouchStart = useCallback(
    (e: ReactTouchEvent<HTMLElement>) => {
      if (e.touches.length !== 1) {
        tabSwipeStartRef.current = null;
        return;
      }
      const target = e.target as HTMLElement | null;
      const blocked = Boolean(target?.closest('[data-no-tab-swipe="true"]'));
      tabSwipeStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        blocked,
      };
    },
    []
  );

  const handleSectionTouchEnd = useCallback(
    (e: ReactTouchEvent<HTMLElement>) => {
      const start = tabSwipeStartRef.current;
      tabSwipeStartRef.current = null;
      if (!start || start.blocked || e.changedTouches.length === 0) return;

      const dx = e.changedTouches[0].clientX - start.x;
      const dy = e.changedTouches[0].clientY - start.y;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.45) return;

      const currIdx = DISCOVERY_TABS.findIndex((t) => t.id === discoveryTab);
      if (currIdx === -1) return;
      const nextIdx = dx < 0 ? currIdx + 1 : currIdx - 1;
      if (nextIdx >= 0 && nextIdx < DISCOVERY_TABS.length) {
        setDiscoveryTab(DISCOVERY_TABS[nextIdx].id);
      }
    },
    [discoveryTab, setDiscoveryTab]
  );

  const handleCountryCarouselScroll = useCallback(() => {
    const el = countryCarouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const page = el.scrollLeft >= el.clientWidth * 0.45 ? 1 : 0;
    if (page !== countryPage) setCountryPage(page);
  }, [countryPage]);

  const scrollCountryPage = useCallback((page: 0 | 1) => {
    const el = countryCarouselRef.current;
    if (!el) return;
    el.scrollTo({ left: page * el.clientWidth, behavior: 'smooth' });
    setCountryPage(page);
  }, []);

  const isFeaturedTab = discoveryTab === 'featured';

  return (
    <section
      id="discovery-home"
      onTouchStart={handleSectionTouchStart}
      onTouchEnd={handleSectionTouchEnd}
      className={`bg-[#161423] text-white overflow-x-clip ${
        isFeaturedTab
          ? 'min-h-[calc(100dvh-58px-env(safe-area-inset-bottom))] lg:min-h-[calc(100dvh-52px)]'
          : 'min-h-[calc(100dvh-5.5rem)] pb-4 lg:pb-6'
      }`}
    >
      {/* Desktop Discovery Tabs Bar (hidden on mobile because mobile renders them inside the single-row top header bar) */}
      <div
        className={`hidden lg:block ${
          isFeaturedTab
            ? 'fixed top-13 inset-x-0 z-30 bg-gradient-to-b from-black/70 to-transparent pointer-events-none'
            : 'border-b border-white/8 bg-[#161423]'
        }`}
      >
        <div className="max-w-[1140px] mx-auto px-5 h-10 flex items-center gap-7 pointer-events-auto">
          <div
            role="tablist"
            aria-label="Live Discovery Feed Tabs"
            className="flex items-center gap-7 overflow-x-auto no-scrollbar"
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
                  className={`relative flex items-center gap-1 py-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? id === 'featured'
                        ? 'text-white text-[16px] font-bold'
                        : 'text-[#FBBF24] text-[16px] font-bold'
                      : 'text-[#9B95B0] hover:text-white text-[15px] font-medium'
                  }`}
                >
                  <span>{label}</span>
                  {active && id === 'featured' && (
                    <ChevronDown size={13} className="rotate-180 opacity-90" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* FEATURED TAB: Full-Screen Vertical Swipeable Live Deck */}
      {isFeaturedTab ? (
        <FeaturedSwipeFeed
          cards={discoveryCards}
          activeCategory={discoveryCategory}
          categories={DISCOVERY_CATEGORIES}
          myUid={myAccount?.uid}
          followingSet={followingSet}
          followBusyUid={followBusyUid}
          onSelectCategory={setDiscoveryCategory}
          onOpenRoom={handleOpenDiscoveryRoom}
          onToggleFollow={handleToggleFollow}
          onOpenGoLive={handleBannerGoLive}
        />
      ) : (
        <div className="max-w-[1140px] mx-auto px-2 sm:px-5 pt-1.5 sm:pt-2 space-y-2.5">
          {statusError && (
            <div className="rounded-xl bg-[#3B0F26] border border-[#F43F5E]/40 px-3 py-1.5 text-[11px] font-medium text-[#FECDD3]">
              {statusError}
            </div>
          )}

          {/* POPULAR TAB: Slim Auto-Sliding Banner + 2-Column Live Grid (matches video 00:00-00:04) */}
          {discoveryTab === 'popular' && liveBannerEnabled !== false && (
            <DiscoverHeroBanner
              slides={heroSlides}
              spotlightImageUrl={spotlightImageUrl}
              hasLiveStream={
                discoveryCards.length > 0 || trendingLiveStreams.length > 0
              }
              onOpenGoLive={handleBannerGoLive}
            />
          )}

          {/* EXPLORE TAB: Countries & Regions Sliding Carousel + 3-Col Trending Grid (matches video 00:54-01:00) */}
          {discoveryTab === 'explore' && (
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <h2 className="text-[15px] sm:text-base font-bold text-white tracking-tight">
                    Countries &amp; regions
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowAllCountries((prev) => !prev)}
                    className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-white/75 hover:text-white cursor-pointer"
                  >
                    <span>{showAllCountries ? 'LESS' : 'MORE'}</span>
                    <ChevronRight
                      size={13}
                      className={`transition-transform ${showAllCountries ? 'rotate-90' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {showAllCountries ? (
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-y-2.5 gap-x-2 py-1">
                    {ALL_EXPLORE_COUNTRIES.map((country) => {
                      const isSelected = selectedCountry?.id === country.id;
                      return (
                        <button
                          key={country.id}
                          type="button"
                          onClick={() =>
                            setSelectedCountry((prev) =>
                              prev?.id === country.id ? null : country
                            )
                          }
                          className="flex flex-col items-center gap-1 cursor-pointer group"
                        >
                          <span
                            className={`rounded-[6px] overflow-hidden shadow transition-transform group-active:scale-95 ${
                              isSelected
                                ? 'ring-2 ring-[#FBBF24] ring-offset-2 ring-offset-[#161423]'
                                : 'opacity-95 group-hover:opacity-100'
                            }`}
                          >
                            <CountryFlagSvg
                              code={country.code}
                              className="w-12 h-8 sm:w-14 sm:h-9"
                            />
                          </span>
                          <span
                            className={`text-[11px] truncate max-w-full ${
                              isSelected
                                ? 'text-[#FBBF24] font-bold'
                                : 'text-white/85 font-medium'
                            }`}
                          >
                            {country.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div data-no-tab-swipe="true" className="space-y-2">
                    <div
                      ref={countryCarouselRef}
                      onScroll={handleCountryCarouselScroll}
                      className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
                    >
                      {[EXPLORE_COUNTRIES_PAGE_1, EXPLORE_COUNTRIES_PAGE_2].map(
                        (pageItems, pageIdx) => (
                          <div
                            key={pageIdx}
                            className="w-full shrink-0 snap-start grid grid-cols-4 sm:grid-cols-8 gap-y-2.5 gap-x-2 py-0.5"
                          >
                            {pageItems.map((country) => {
                              const isSelected =
                                selectedCountry?.id === country.id;
                              return (
                                <button
                                  key={country.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedCountry((prev) =>
                                      prev?.id === country.id ? null : country
                                    )
                                  }
                                  className="flex flex-col items-center gap-1 cursor-pointer group"
                                >
                                  <span
                                    className={`rounded-[6px] overflow-hidden shadow transition-transform group-active:scale-95 ${
                                      isSelected
                                        ? 'ring-2 ring-[#FBBF24] ring-offset-2 ring-offset-[#161423]'
                                        : 'opacity-95 group-hover:opacity-100'
                                    }`}
                                  >
                                    <CountryFlagSvg
                                      code={country.code}
                                      className="w-12 h-8 sm:w-14 sm:h-9"
                                    />
                                  </span>
                                  <span
                                    className={`text-[11px] truncate max-w-full ${
                                      isSelected
                                        ? 'text-[#FBBF24] font-bold'
                                        : 'text-white/85 font-medium'
                                    }`}
                                  >
                                    {country.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )
                      )}
                    </div>

                    {/* Pagination Pill + Dot matching video 00:55 */}
                    <div className="flex items-center justify-center gap-1.5 sm:hidden">
                      <button
                        type="button"
                        aria-label="Countries page 1"
                        onClick={() => scrollCountryPage(0)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          countryPage === 0
                            ? 'w-4 bg-[#38BDF8]'
                            : 'w-1.5 bg-white/30'
                        }`}
                      />
                      <button
                        type="button"
                        aria-label="Countries page 2"
                        onClick={() => scrollCountryPage(1)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          countryPage === 1
                            ? 'w-4 bg-[#38BDF8]'
                            : 'w-1.5 bg-white/30'
                        }`}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 px-0.5 pt-1 flex-wrap">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] sm:text-base font-bold text-white tracking-tight">
                    Trending
                  </h2>
                  {gpsState.status === 'granted' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#221E32] border border-white/10 text-[10.5px] font-medium text-[#C4B5FD]">
                      <MapPin size={10} className="text-[#38BDF8]" aria-hidden="true" />
                      <span>{gpsState.city}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRequestLocation(true)}
                      disabled={isLocating}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7C3AED]/25 hover:bg-[#7C3AED]/40 border border-[#8B5CF6]/40 text-[10.5px] font-semibold text-[#E9D5FF] cursor-pointer disabled:opacity-60"
                    >
                      <LocateFixed size={11} aria-hidden="true" />
                      <span>
                        {isLocating ? 'Locating...' : 'Allow Location'}
                      </span>
                    </button>
                  )}
                </div>
                {selectedCountry && (
                  <button
                    type="button"
                    onClick={() => setSelectedCountry(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold text-[#FBBF24] hover:bg-white/15 cursor-pointer"
                  >
                    <span>{selectedCountry.label}</span>
                    <X size={11} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* NEARBY TAB: Location Selector + GPS Permission Control */}
          {discoveryTab === 'nearby' && (
            <div className="space-y-2 px-0.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsCityPickerOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-white/90 hover:text-white cursor-pointer"
                >
                  <MapPin size={14} className="text-[#38BDF8]" aria-hidden="true" />
                  <span>{selectedNearbyCity}</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${isCityPickerOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => handleRequestLocation(true)}
                  disabled={isLocating}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                    gpsState.status === 'granted'
                      ? 'bg-[#221E32] border border-white/12 text-[#38BDF8] hover:bg-[#2C2740]'
                      : gpsState.status === 'denied'
                        ? 'bg-[#3B1829] border border-[#FB7185]/40 text-[#FECDD3] hover:bg-[#4B1D33]'
                        : 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                  }`}
                >
                  {isLocating ? (
                    <RefreshCw size={12} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed size={12} aria-hidden="true" />
                  )}
                  <span>
                    {isLocating
                      ? 'Detecting GPS...'
                      : gpsState.status === 'granted'
                        ? `GPS: ${gpsState.city}`
                        : gpsState.status === 'denied'
                          ? 'Location Blocked · Retry'
                          : 'Use My Location'}
                  </span>
                </button>
              </div>

              {gpsState.status === 'denied' && gpsState.errorMessage && (
                <div className="rounded-xl bg-[#2A1724] border border-[#F43F5E]/35 px-3 py-1.5 text-[11px] text-[#FECDD3] flex items-center justify-between gap-2">
                  <span>{gpsState.errorMessage}</span>
                </div>
              )}

              {isCityPickerOpen && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {Array.from(
                    new Set(
                      [
                        activeGpsCity,
                        (myAccount?.city || '').trim(),
                        deviceLocation.city,
                        ...NEARBY_CITIES,
                        'All Nearby',
                      ].filter(Boolean)
                    )
                  ).map((city) => {
                    const active = selectedNearbyCity === city;
                    return (
                      <button
                        key={city}
                        type="button"
                        onClick={() => {
                          setSelectedNearbyCity(city);
                          setHasPickedCity(
                            normalizeCityKey(city) !==
                              normalizeCityKey(activeGpsCity || defaultCity)
                          );
                          setIsCityPickerOpen(false);
                        }}
                        className={`px-3 py-1 rounded-full text-[11.5px] whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#FBBF24] text-[#14111F] font-bold'
                            : 'bg-[#282438] text-white/85 hover:bg-[#35304A]'
                        }`}
                      >
                        {city}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* LIVE CARDS GRID */}
          <div className="font-sans">
            {discoveryCards.length > 0 ? (
              <div
                className={
                  discoveryTab === 'explore'
                    ? 'grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-1.5 sm:gap-2'
                    : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-2'
                }
              >
                {discoveryCards.slice(0, 24).map((card) => {
                  const room =
                    roomById.get(card.id) ?? discoveryCardToLiveRoom(card);
                  return (
                    <LiveStreamCard
                      key={card.id}
                      room={room}
                      discoveryItem={card}
                      variant={
                        discoveryTab === 'explore'
                          ? 'explore'
                          : discoveryTab === 'nearby'
                            ? 'nearby'
                            : 'popular'
                      }
                      gridMode
                      isMe={myAccount?.uid === card.hostUid}
                      isFollowing={
                        card.isFollowingHost || followingSet.has(card.hostUid)
                      }
                      isBusy={followBusyUid === card.hostUid}
                      compactCountText={formatCompactCount(
                        card.diamondScore ?? 0
                      )}
                      viewerCountText={formatCompactCount(
                        card.activeViewers ?? 1
                      )}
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
                    : discoveryTab === 'nearby'
                      ? `No live streams in ${selectedNearbyCity} right now.`
                      : discoveryTab === 'explore' && selectedCountry
                        ? `No solo LIVE streams in ${selectedCountry.label} right now.`
                        : discoveryTab === 'explore'
                          ? 'No solo LIVE streams available right now.'
                          : 'No live streams available right now.'}
                </p>
                {discoveryTab === 'explore' &&
                  liveRooms.some(
                    (r) => r.isActive && !isSoloLiveRoomType(r.roomType)
                  ) && (
                    <p className="text-[11px] text-[#9B95B0] max-w-md mx-auto">
                      Explore shows solo LIVE rooms only. Multi-Guest, Voice, and
                      Video rooms appear in Popular, Nearby, and Party.
                    </p>
                  )}
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {discoveryTab === 'nearby' && isBrowsingOtherNearbyCity && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNearbyCity(activeGpsCity || defaultCity);
                        setHasPickedCity(false);
                      }}
                      className="px-4 py-2 min-h-[40px] rounded-full bg-[#322F42] text-[11px] font-bold text-white cursor-pointer hover:bg-[#3F3B54]"
                    >
                      Back to {activeGpsCity || defaultCity}
                    </button>
                  )}
                  {discoveryTab === 'explore' && selectedCountry && (
                    <button
                      type="button"
                      onClick={() => setSelectedCountry(null)}
                      className="px-4 py-2 min-h-[40px] rounded-full bg-[#322F42] text-[11px] font-bold text-white cursor-pointer hover:bg-[#3F3B54]"
                    >
                      Show All Regions
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleBannerGoLive}
                    className="inline-flex items-center justify-center px-5 py-2 min-h-[40px] rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#FB923C] text-[11px] font-extrabold text-white cursor-pointer shadow-[0_4px_14px_rgba(236,72,153,0.34)]"
                  >
                    <span>Start Solo LIVE</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Single Floating Animated Go Live Camera CTA (hidden during immersive Featured swipe view) */}
      {!isFeaturedTab && (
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
      )}
    </section>
  );
});
