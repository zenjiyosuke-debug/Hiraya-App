import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent as ReactTouchEvent,
  type UIEvent,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Gem,
  Gift,
  Globe,
  HelpCircle,
  History,
  Info,
  MapPin,
  RefreshCw,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import type {
  GiftTransaction,
  LiveRoom,
  MemberDirectoryProfile,
  RankingCategory,
  RankingEntryItem,
  RankingLeaderboardResponse,
  RankingPeriod,
  RankingRulesConfig,
  RankingSnapshotRecord,
  UserAccount,
} from '../../../types/community';
import {
  buildClientFallbackLeaderboard,
  buildFallbackHistoricalSnapshots,
  fetchRankingHistory,
  fetchRankingLeaderboard,
  subscribeRankingStream,
} from '../../../services/rankingService';
import {
  DEFAULT_RANKING_REGIONS,
  DEFAULT_RANKING_RULES_CONFIG,
  formatAuthoritativeCountdown,
  getCategoryDisplayTitle,
  getRegionDisplayLabel,
} from '../../../utils/rankingBadges';
import { BeanIcon, formatBeanCount } from './BeanBadge';

export type RankingMainTab = 'room' | 'region_room' | 'popularity' | 'rich';
export type RankingPeriodTab = RankingPeriod;

interface LiveRankingSheetProps {
  open: boolean;
  initialTab?: RankingMainTab;
  initialPeriod?: RankingPeriodTab;
  activeRoom: LiveRoom;
  rooms: LiveRoom[];
  members: MemberDirectoryProfile[];
  giftTransactions: GiftTransaction[];
  myAccount: UserAccount;
  onClose: () => void;
  onOpenGiftToHost: () => void;
  onSendHeartReaction?: () => void;
  onTapUserProfile?: (uid: string) => void;
  onJoinHostRoom?: (roomId: string) => void;
  onTabChange?: (tab: RankingCategory) => void;
  onPeriodChange?: (period: RankingPeriod) => void;
}

function normalizeMainTab(tab?: RankingMainTab): RankingCategory {
  if (tab === 'popularity') return 'popularity';
  if (tab === 'rich') return 'rich';
  return 'region_room';
}

function formatCompactScore(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 100_000) return `${Math.round(value / 1_000)}K`;
  return value.toLocaleString();
}

function formatRankLabel(rank: number | null): string {
  if (rank === null || rank > 100) return '100+';
  return String(rank);
}

/**
 * Compact diamond-level pill matching the metallic diamond/level badges in Screenshots 1 & 3.
 */
const DiamondLevelPill = memo(function DiamondLevelPill({
  level,
  vipLevel = 0,
}: {
  level: number;
  vipLevel?: number;
}) {
  const palette =
    level >= 50 || vipLevel >= 5
      ? 'from-[#F4EEFF] to-[#E9D5FF] text-[#6D28D9] border-[#D8B4FE]'
      : level >= 30 || vipLevel >= 3
        ? 'from-[#FEF3C7] to-[#FDE68A] text-[#B45309] border-[#FCD34D]'
        : level >= 15
          ? 'from-[#E0F2FE] to-[#BAE6FD] text-[#0369A1] border-[#7DD3FC]'
          : 'from-[#F1F5F9] to-[#E2E8F0] text-[#475569] border-[#CBD5E1]';

  const gemColor =
    level >= 50 || vipLevel >= 5
      ? 'text-[#7C3AED] fill-[#A855F7]'
      : level >= 30 || vipLevel >= 3
        ? 'text-[#D97706] fill-[#F59E0B]'
        : level >= 15
          ? 'text-[#0284C7] fill-[#38BDF8]'
          : 'text-[#64748B] fill-[#94A3B8]';

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-[1px] rounded-full bg-gradient-to-r border text-[10.5px] font-bold tabular-nums leading-tight ${palette}`}
    >
      <Gem size={10} className={gemColor} />
      <span>{level}</span>
    </span>
  );
});

/**
 * Winged metallic crown frame for Top 1 (Gold), Top 2 (Silver/Ice-Blue), Top 3 (Bronze/Rose).
 * Supports rounded-square room frames (Region Room Rank) & circular user frames (Popularity / Rich).
 */
const RankWingedAvatarFrame = memo(function RankWingedAvatarFrame({
  rank,
  src,
  alt,
  isSquare,
  isLive,
  inRoom,
}: {
  rank: 1 | 2 | 3;
  src: string;
  alt: string;
  isSquare: boolean;
  isLive?: boolean;
  inRoom?: boolean;
}) {
  const isFirst = rank === 1;
  const isSecond = rank === 2;

  const wingGradientStart = isFirst
    ? '#FDE68A'
    : isSecond
      ? '#BAE6FD'
      : '#FED7AA';
  const wingGradientEnd = isFirst
    ? '#F59E0B'
    : isSecond
      ? '#60A5FA'
      : '#E07A5F';
  const borderRingClass = isFirst
    ? 'border-[2.5px] border-[#F59E0B] shadow-[0_0_0_2px_rgba(253,230,138,0.65)]'
    : isSecond
      ? 'border-[2.5px] border-[#7DD3FC] shadow-[0_0_0_2px_rgba(224,242,254,0.75)]'
      : 'border-[2px] border-[#E79E85] shadow-[0_0_0_2px_rgba(254,226,226,0.7)]';
  const badgeBgClass = isFirst
    ? 'bg-gradient-to-b from-[#FCD34D] to-[#D97706] text-[#78350F] border-[#FEF3C7]'
    : isSecond
      ? 'bg-gradient-to-b from-[#BAE6FD] to-[#3B82F6] text-white border-[#E0F2FE]'
      : 'bg-gradient-to-b from-[#FDBA74] to-[#C2410C] text-white border-[#FFEDD5]';

  const sizeClass = isFirst ? 'w-[60px] h-[60px]' : 'w-[52px] h-[52px]';
  const shapeClass = isSquare ? 'rounded-xl' : 'rounded-full';

  return (
    <div className="relative inline-flex items-center justify-center pt-2.5 pb-1.5">
      {/* Winged Crown SVG Silhouette Behind Frame */}
      <svg
        viewBox="0 0 112 72"
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 ${
          isFirst ? 'w-[96px] h-[66px]' : 'w-[84px] h-[58px]'
        }`}
      >
        <defs>
          <linearGradient id={`wingGrad_${rank}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={wingGradientStart} />
            <stop offset="100%" stopColor={wingGradientEnd} />
          </linearGradient>
        </defs>
        {/* Left Wing */}
        <path
          d="M26 30 C16 20, 6 20, 4 27 C10 27, 15 30, 18 33 C10 32, 6 35, 8 40 C13 39, 19 39, 23 41 C17 42, 13 45, 16 49 C21 47, 26 46, 30 45 Z"
          fill={`url(#wingGrad_${rank})`}
          opacity="0.92"
        />
        {/* Right Wing */}
        <path
          d="M86 30 C96 20, 106 20, 108 27 C102 27, 97 30, 94 33 C102 32, 106 35, 104 40 C99 39, 93 39, 89 41 C95 42, 99 45, 96 49 C91 47, 86 46, 82 45 Z"
          fill={`url(#wingGrad_${rank})`}
          opacity="0.92"
        />
        {/* Top Crown / Tiara Arch */}
        <path
          d="M40 16 L46 6 L56 12 L66 6 L72 16 Z"
          fill={`url(#wingGrad_${rank})`}
        />
      </svg>

      {/* Rank Number Gem Badge at Top Center */}
      <span
        className={`absolute top-0.5 left-1/2 -translate-x-1/2 z-20 w-[18px] h-[18px] rounded-full border text-[10px] font-black flex items-center justify-center shadow-xs ${badgeBgClass}`}
      >
        {rank}
      </span>

      {/* Avatar Image */}
      <img
        src={src || '/hiraya-emblem.svg'}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        className={`relative z-10 ${sizeClass} ${shapeClass} ${borderRingClass} object-cover bg-[#191627]`}
      />

      {/* Overlapping Turquoise LIVE / In Room Pill */}
      {(isLive || inRoom) && (
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 z-20 px-2 py-[1px] rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] text-white text-[8.5px] font-bold tracking-tight whitespace-nowrap shadow-xs inline-flex items-center gap-0.5">
          {isLive ? (
            <>
              <span className="inline-flex items-end gap-[1px] h-[7px]">
                <span className="w-[1.5px] h-[4px] bg-white rounded-full" />
                <span className="w-[1.5px] h-[7px] bg-white rounded-full" />
                <span className="w-[1.5px] h-[5px] bg-white rounded-full" />
              </span>
              <span>LIVE</span>
            </>
          ) : (
            <span>In Room</span>
          )}
        </span>
      )}
    </div>
  );
});

const VIRTUAL_ROW_HEIGHT = 64;
const VIRTUAL_OVERSCAN = 4;

const VirtualRankList = memo(function VirtualRankList({
  items,
  category,
  activeRoomId,
  myUid,
  scopeResetKey,
  containerHeight,
  onSelectEntry,
}: {
  items: RankingEntryItem[];
  category: RankingCategory;
  activeRoomId: string;
  myUid: string;
  scopeResetKey: string;
  containerHeight: number;
  onSelectEntry: (item: RankingEntryItem) => void;
}) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);

  // Preserve scroll position on realtime SSE updates; reset ONLY on category/period/region change.
  useEffect(() => {
    setScrollTop(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [scopeResetKey]);

  const handleScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const totalHeight = items.length * VIRTUAL_ROW_HEIGHT;
  const effectiveViewport = Math.max(196, containerHeight);
  const startIdx = Math.max(
    0,
    Math.floor(scrollTop / VIRTUAL_ROW_HEIGHT) - VIRTUAL_OVERSCAN
  );
  const visibleCount =
    Math.ceil(effectiveViewport / VIRTUAL_ROW_HEIGHT) + VIRTUAL_OVERSCAN * 2;
  const endIdx = Math.min(items.length, startIdx + visibleCount);
  const visibleSlice = items.slice(startIdx, endIdx);

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      style={{ maxHeight: `${effectiveViewport}px` }}
      className="overflow-y-auto overscroll-contain will-change-scroll pb-6"
    >
      <div style={{ height: `${totalHeight}px`, position: 'relative' }}>
        {visibleSlice.map((item, offsetIdx) => {
          const actualIdx = startIdx + offsetIdx;
          const topPx = actualIdx * VIRTUAL_ROW_HEIGHT;
          const isRoomEntry = category === 'region_room' || item.entryType === 'room';
          const isMe = isRoomEntry
            ? item.hostUid === myUid || item.uid === myUid
            : item.uid === myUid;
          const isInCurrentRoom = !isRoomEntry && !item.isLive && item.roomId === activeRoomId;
          const climbedRecently = item.movement === 'up' && item.rankDelta > 0;

          return (
            <div
              key={`${item.entryType || 'user'}_${item.uid}`}
              style={{
                position: 'absolute',
                top: `${topPx}px`,
                left: 0,
                right: 0,
                height: `${VIRTUAL_ROW_HEIGHT}px`,
              }}
            >
              <button
                type="button"
                onClick={() => onSelectEntry(item)}
                className={`w-full h-full px-4 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                  climbedRecently ? 'hiraya-rank-row-flash' : ''
                } ${isMe ? 'bg-[#7C3AED]/20' : 'bg-[#221E32] hover:bg-white/5'}`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-6 text-center text-[13px] font-medium text-[#B8B2CC] tabular-nums shrink-0">
                    {item.rank}
                  </span>

                  <div className="relative shrink-0">
                    <img
                      src={
                        (isRoomEntry ? item.roomThumbnail : undefined) ||
                        item.avatarUrl ||
                        '/hiraya-emblem.svg'
                      }
                      alt={item.roomName || item.displayName}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={`w-11 h-11 object-cover border border-white/10 bg-[#191627] ${
                        isRoomEntry ? 'rounded-xl' : 'rounded-full'
                      }`}
                    />
                    {(item.isLive || isInCurrentRoom) && (
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[0.5px] rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] text-[8px] font-bold text-white leading-tight whitespace-nowrap inline-flex items-center gap-0.5">
                        {item.isLive ? (
                          <>
                            <span className="inline-flex items-end gap-[1px] h-[6px]">
                              <span className="w-[1px] h-[3px] bg-white rounded-full" />
                              <span className="w-[1px] h-[6px] bg-white rounded-full" />
                              <span className="w-[1px] h-[4px] bg-white rounded-full" />
                            </span>
                            <span>LIVE</span>
                          </>
                        ) : (
                          <span>In Room</span>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[13.5px] font-medium text-white truncate">
                      {isRoomEntry
                        ? item.roomName || item.displayName
                        : item.displayName}
                    </p>
                    {isRoomEntry ? (
                      <div className="flex items-center gap-1 text-[11px] text-[#9B95B0] truncate">
                        <Shield size={11} className="text-[#C084FC] fill-[#7C3AED]/30 shrink-0" />
                        <span className="font-medium text-[#E2DFF0]">
                          Lv.{item.userLevel}
                        </span>
                        {(item.activeViewers ?? 0) > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.activeViewers} live</span>
                          </>
                        )}
                        {(item.pkWins ?? 0) > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-400 font-semibold">{item.pkWins} PK W</span>
                          </>
                        )}
                        {item.regionLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.regionLabel}</span>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[10.5px] text-[#9B95B0] truncate">
                        <DiamondLevelPill level={item.userLevel} vipLevel={item.vipLevel} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 tabular-nums">
                  {isRoomEntry || category === 'popularity' ? (
                    <BeanIcon size={12} />
                  ) : (
                    <Gem size={12} className="text-[#F59E0B] fill-[#FDE68A]" />
                  )}
                  <span className="text-[13px] font-semibold text-[#FACC15]">
                    {isRoomEntry || category === 'popularity'
                      ? formatBeanCount(item.score)
                      : formatCompactScore(item.score)}
                  </span>
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/**
 * Isolated countdown component updating every 1s using server clock offset
 * so parent leaderboard rows never re-render on timer ticks.
 */
const AuthoritativeCountdownTimer = memo(function AuthoritativeCountdownTimer({
  period,
  endsAtMs,
  serverNowMs,
  onExpired,
}: {
  period: RankingPeriod;
  endsAtMs: number;
  serverNowMs: number;
  onExpired: () => void;
}) {
  const offsetRef = useRef(serverNowMs - Date.now());
  const expiredForEndRef = useRef<number | null>(null);
  const [tickNow, setTickNow] = useState(() => serverNowMs);
  const isAllTime =
    period === 'all_time' || endsAtMs - serverNowMs > 365 * 86_400_000;

  useEffect(() => {
    offsetRef.current = serverNowMs - Date.now();
    setTickNow(serverNowMs);
  }, [serverNowMs, endsAtMs]);

  useEffect(() => {
    if (isAllTime) return;
    const id = window.setInterval(() => {
      const authoritativeNow = Date.now() + offsetRef.current;
      setTickNow(authoritativeNow);
      if (
        endsAtMs > 0 &&
        authoritativeNow >= endsAtMs &&
        expiredForEndRef.current !== endsAtMs
      ) {
        expiredForEndRef.current = endsAtMs;
        onExpired();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [endsAtMs, onExpired, isAllTime]);

  if (isAllTime) {
    return (
      <span className="text-[12px] font-medium text-[#9B95B0] whitespace-nowrap">
        All-Time Hall of Fame · Lifetime Diamonds Spent
      </span>
    );
  }

  const cd = formatAuthoritativeCountdown(endsAtMs, tickNow);

  return (
    <span className="text-[12px] font-normal text-[#9B95B0] tabular-nums whitespace-nowrap">
      Count Down: {String(cd.days).padStart(2, '0')} d {String(cd.hours).padStart(2, '0')} h{' '}
      {String(cd.mins).padStart(2, '0')} m
    </span>
  );
});

const LiveRankingSheetContent = memo(function LiveRankingSheetContent({
  initialTab = 'region_room',
  initialPeriod = 'hourly',
  activeRoom,
  rooms,
  members,
  giftTransactions,
  myAccount,
  onClose,
  onOpenGiftToHost,
  onSendHeartReaction,
  onTapUserProfile,
  onJoinHostRoom,
  onTabChange,
  onPeriodChange,
}: Omit<LiveRankingSheetProps, 'open'>) {
  const [category, setCategory] = useState<RankingCategory>(() =>
    normalizeMainTab(initialTab)
  );
  const [period, setPeriod] = useState<RankingPeriodTab>(initialPeriod);
  const [regionId, setRegionId] = useState<string>('room');
  const [viewMode, setViewMode] = useState<'live' | 'history'>('live');
  const [showRules, setShowRules] = useState(false);
  const [showGetRankedModal, setShowGetRankedModal] = useState(false);

  // Smooth fade-out / fade-in choreography on category, period, region, or history switch
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [contentTransitionKey, setContentTransitionKey] = useState(0);
  const [podiumRevealKey, setPodiumRevealKey] = useState(1);
  const transitionTimerRef = useRef<number | null>(null);

  const [leaderboard, setLeaderboard] = useState(() =>
    buildClientFallbackLeaderboard({
      category: normalizeMainTab(initialTab),
      period: initialPeriod,
      activeRoom,
      rooms,
      members,
      giftTransactions,
      viewerUid: myAccount.uid,
      regionId: 'room',
    })
  );
  const [historySnapshots, setHistorySnapshots] = useState<RankingSnapshotRecord[]>([]);
  const [loadingLive, setLoadingLive] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [streamConnected, setStreamConnected] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Stale-guard refs + realtime Top 3 promotion tracking
  const latestSeqRef = useRef<number>(-1);
  const lastServerScopeRef = useRef<string>('');
  const prevTopThreeIdsRef = useRef<string[]>([]);
  const prevTopThreeScopeRef = useRef<string>('');
  const [enteringTopThreeIds, setEnteringTopThreeIds] = useState<string[]>([]);

  // Pull-to-refresh gesture state
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const pullStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);

  const activeRegionParam = category === 'region_room' ? regionId : 'global';
  const scopeKey = `${category}__${period}__${activeRegionParam}__${viewMode}`;

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const runSmoothContentSwitch = useCallback((applyChange: () => void) => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    setIsFadingOut(true);
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      latestSeqRef.current = -1;
      applyChange();
      setContentTransitionKey((k) => k + 1);
      setPodiumRevealKey((k) => k + 1);
      setIsFadingOut(false);
    }, 105);
  }, []);

  const handleSelectCategory = useCallback(
    (nextCat: RankingCategory) => {
      if (nextCat === category && viewMode === 'live') return;
      const allowedPeriods: RankingPeriod[] =
        nextCat === 'region_room'
          ? ['hourly', 'daily', 'weekly']
          : nextCat === 'popularity'
            ? ['daily', 'weekly']
            : ['daily', 'weekly', 'all_time'];
      const nextPeriod = allowedPeriods.includes(period)
        ? period
        : allowedPeriods[0];

      onTabChange?.(nextCat);
      if (nextPeriod !== period) {
        onPeriodChange?.(nextPeriod);
      }
      runSmoothContentSwitch(() => {
        setCategory(nextCat);
        if (nextPeriod !== period) setPeriod(nextPeriod);
        if (viewMode !== 'live') setViewMode('live');
      });
    },
    [category, period, viewMode, onTabChange, onPeriodChange, runSmoothContentSwitch]
  );

  const handleSelectPeriod = useCallback(
    (nextPeriod: RankingPeriodTab) => {
      if (nextPeriod === period) return;
      onPeriodChange?.(nextPeriod);
      runSmoothContentSwitch(() => {
        setPeriod(nextPeriod);
      });
    },
    [period, onPeriodChange, runSmoothContentSwitch]
  );

  const handleSelectRegion = useCallback(
    (nextRegionId: string) => {
      if (nextRegionId === regionId) return;
      runSmoothContentSwitch(() => {
        setRegionId(nextRegionId);
      });
    },
    [regionId, runSmoothContentSwitch]
  );

  const handleToggleHistory = useCallback(() => {
    runSmoothContentSwitch(() => {
      setViewMode((v) => (v === 'live' ? 'history' : 'live'));
    });
  }, [runSmoothContentSwitch]);

  // Fetch initial leaderboard + subscribe SSE real-time stream
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setLoadingLive(true);
    setFetchError(null);
    latestSeqRef.current = -1;

    const currentLiveScope = `${category}__${period}__${activeRegionParam}`;
    const expectedRegion =
      category === 'region_room'
        ? activeRegionParam === 'room' && !activeRoom.id
          ? 'ph_all'
          : activeRegionParam
        : 'global';

    const applySafeLeaderboard = (incoming: RankingLeaderboardResponse) => {
      if (
        incoming.window?.category !== category ||
        incoming.window?.period !== period ||
        (incoming.window?.regionId && incoming.window.regionId !== expectedRegion)
      ) {
        return;
      }
      if (typeof incoming.sequence === 'number') {
        if (incoming.sequence < latestSeqRef.current) return;
        latestSeqRef.current = incoming.sequence;
      }
      lastServerScopeRef.current = currentLiveScope;
      setLeaderboard(incoming);
    };

    void fetchRankingLeaderboard({
      category,
      period,
      roomId: activeRoom.id,
      regionId: activeRegionParam,
      limit: 100,
      signal: controller.signal,
    })
      .then((data) => {
        if (!cancelled) {
          applySafeLeaderboard(data);
          setLoadingLive(false);
        }
      })
      .catch((err) => {
        if (cancelled || controller.signal.aborted) return;
        setLoadingLive(false);
        setFetchError(
          err instanceof Error ? err.message : 'Unable to sync server rankings.'
        );
        if (lastServerScopeRef.current !== currentLiveScope) {
          setLeaderboard(
            buildClientFallbackLeaderboard({
              category,
              period,
              activeRoom,
              rooms,
              members,
              giftTransactions,
              viewerUid: myAccount.uid,
              regionId: activeRegionParam,
            })
          );
        }
      });

    const unsubSse = subscribeRankingStream({
      category,
      period,
      roomId: activeRoom.id,
      regionId: activeRegionParam,
      onUpdate: (payload) => {
        if (!cancelled) {
          applySafeLeaderboard(payload);
          setLoadingLive(false);
          setFetchError(null);
        }
      },
      onConnectionChange: (connected) => {
        if (!cancelled) setStreamConnected(connected);
      },
    });

    return () => {
      cancelled = true;
      controller.abort();
      unsubSse();
    };
  }, [
    category,
    period,
    activeRoom.id,
    activeRegionParam,
    refreshNonce,
    myAccount.uid,
  ]);

  // Pre-warm Historical Ranking strip winners for Popularity / Rich / Region Room banner
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    if (viewMode === 'history') setLoadingHistory(true);

    void fetchRankingHistory({
      category,
      period,
      roomId: activeRoom.id,
      regionId: activeRegionParam,
      limit: 15,
      signal: controller.signal,
    })
      .then((res) => {
        if (!cancelled) {
          setHistorySnapshots(res.snapshots);
          setLoadingHistory(false);
        }
      })
      .catch(() => {
        if (cancelled || controller.signal.aborted) return;
        setLoadingHistory(false);
        setHistorySnapshots(
          buildFallbackHistoricalSnapshots({
            category,
            period,
            activeRoom,
            rooms,
            members,
            giftTransactions,
            regionId: activeRegionParam,
          })
        );
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    viewMode,
    category,
    period,
    activeRoom.id,
    activeRegionParam,
    refreshNonce,
  ]);

  // Refresh if local giftTransactions change while server fallback is displayed
  useEffect(() => {
    const currentLiveScope = `${category}__${period}__${activeRegionParam}`;
    if (!streamConnected && fetchError && lastServerScopeRef.current !== currentLiveScope) {
      setLeaderboard(
        buildClientFallbackLeaderboard({
          category,
          period,
          activeRoom,
          rooms,
          members,
          giftTransactions,
          viewerUid: myAccount.uid,
          regionId: activeRegionParam,
        })
      );
    }
  }, [
    giftTransactions.length,
    streamConnected,
    fetchError,
    category,
    period,
    activeRoom,
    rooms,
    members,
    myAccount.uid,
    activeRegionParam,
  ]);

  // Track Top 3 realtime enter highlights
  useEffect(() => {
    const currentScope = `${category}__${period}__${activeRegionParam}`;
    const currentTopThree = leaderboard.topThree ?? leaderboard.entries.slice(0, 3);
    const currentIds = currentTopThree.map((e) => e.uid);

    if (prevTopThreeScopeRef.current !== currentScope) {
      prevTopThreeScopeRef.current = currentScope;
      prevTopThreeIdsRef.current = currentIds;
      setEnteringTopThreeIds([]);
      return;
    }

    const prevIds = prevTopThreeIdsRef.current;
    if (prevIds.length > 0) {
      const entered = currentIds.filter((id) => !prevIds.includes(id));
      if (entered.length > 0) {
        setEnteringTopThreeIds(entered);
        const timer = window.setTimeout(() => setEnteringTopThreeIds([]), 520);
        prevTopThreeIdsRef.current = currentIds;
        return () => window.clearTimeout(timer);
      }
    }
    prevTopThreeIdsRef.current = currentIds;
  }, [leaderboard.topThree, leaderboard.entries, category, period, activeRegionParam]);

  const handlePeriodExpired = useCallback(() => {
    lastServerScopeRef.current = '';
    setRefreshNonce((n) => n + 1);
  }, []);

  const handleSelectEntry = useCallback(
    (item: RankingEntryItem) => {
      const isRoom = category === 'region_room' || item.entryType === 'room';
      if (isRoom) {
        const targetRoomId = item.activeRoomId || item.roomId;
        if (item.isLive && targetRoomId && onJoinHostRoom) {
          onJoinHostRoom(targetRoomId);
          return;
        }
        if (item.hostUid && onTapUserProfile) {
          onTapUserProfile(item.hostUid);
          return;
        }
      }
      onTapUserProfile?.(item.uid);
    },
    [category, onJoinHostRoom, onTapUserProfile]
  );

  // Pull-to-refresh handlers at scroll top
  const handleBodyTouchStart = useCallback((e: ReactTouchEvent<HTMLDivElement>) => {
    if ((bodyScrollRef.current?.scrollTop ?? 0) <= 0 && e.touches.length === 1) {
      pullStartYRef.current = e.touches[0].clientY;
    } else {
      pullStartYRef.current = null;
    }
  }, []);

  const handleBodyTouchMove = useCallback((e: ReactTouchEvent<HTMLDivElement>) => {
    if (pullStartYRef.current === null || e.touches.length !== 1) return;
    if ((bodyScrollRef.current?.scrollTop ?? 0) > 0) {
      pullStartYRef.current = null;
      setPullDistance(0);
      return;
    }
    const deltaY = e.touches[0].clientY - pullStartYRef.current;
    if (deltaY > 6) {
      setPullDistance(Math.min(54, deltaY * 0.45));
    }
  }, []);

  const handleBodyTouchEnd = useCallback(() => {
    if (pullDistance >= 36) {
      setRefreshNonce((n) => n + 1);
    }
    pullStartYRef.current = null;
    setPullDistance(0);
  }, [pullDistance]);

  const rules: RankingRulesConfig = leaderboard.rules ?? DEFAULT_RANKING_RULES_CONFIG;
  const regions = rules.regions?.length ? rules.regions : DEFAULT_RANKING_REGIONS;
  const topThree = leaderboard.topThree ?? leaderboard.entries.slice(0, 3);
  const restEntries = useMemo(
    () => leaderboard.entries.slice(3),
    [leaderboard.entries]
  );
  const currentUser = leaderboard.currentUser;
  const isRegionRoomCategory = category === 'region_room';
  const latestHistWinners = historySnapshots[0]?.winners ?? [];

  const scoreUnitLabel =
    category === 'rich' ? 'Diamonds' : 'Beans';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="HIRAYA Live Rankings"
      className="fixed inset-0 z-[80] bg-black/48 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] rounded-t-[20px] sm:rounded-[22px] bg-[#221E32] border border-white/10 text-[#F8FAFC] flex flex-col max-h-[82vh] sm:max-h-[86vh] overflow-hidden hiraya-sheet-in shadow-[0_-10px_40px_rgba(0,0,0,0.45)]"
      >
        {/* Top Category Tab Strip + Close X */}
        <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-2 shrink-0 bg-[#221E32]">
          {viewMode === 'history' ? (
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={handleToggleHistory}
                aria-label="Back to live leaderboard"
                className="w-8 h-8 -ml-1 rounded-full hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft size={18} />
              </button>
              <span className="text-[15.5px] font-bold text-white truncate">
                Historical Ranking · {getCategoryDisplayTitle(category)}
              </span>
            </div>
          ) : (
            <div
              role="tablist"
              aria-label="Ranking Categories"
              className="flex items-center gap-5 overflow-x-auto no-scrollbar"
            >
              {(
                [
                  { id: 'region_room', label: 'Room Rank' },
                  { id: 'popularity', label: 'Popularity Rank' },
                  { id: 'rich', label: 'Rich Rank' },
                ] as const
              ).map((tab) => {
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => handleSelectCategory(tab.id)}
                    className={`relative py-1.5 text-[15px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'font-bold text-white'
                        : 'font-medium text-[#9B95B0] hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span className="block w-3.5 h-[3px] rounded-full bg-[#C084FC] mx-auto mt-1" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ranking panel"
            className="w-9 h-9 -mr-1 rounded-full hover:bg-white/10 text-[#B8B2CC] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        {/* Category-Aware Period Selector Pills */}
        <div className="px-4 py-2 flex items-center justify-between gap-2 shrink-0 bg-[#221E32]">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(
              category === 'region_room'
                ? (['hourly', 'daily', 'weekly'] as const)
                : category === 'popularity'
                  ? (['daily', 'weekly'] as const)
                  : (['daily', 'weekly', 'all_time'] as const)
            ).map((p) => {
              const active = period === p;
              const label = p === 'all_time' ? 'All-Time' : p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSelectPeriod(p)}
                  className={`h-[30px] px-4 rounded-full text-[12px] capitalize whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    active
                      ? 'bg-[#7C3AED] text-white font-semibold'
                      : 'bg-[#191627] border border-white/10 text-[#B8B2CC] font-medium hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            aria-label="Scoring rules"
            title="View scoring rules"
            className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
              showRules
                ? 'bg-[#7C3AED] border-[#C084FC] text-white'
                : 'bg-[#191627] border-white/15 text-[#B8B2CC] hover:text-white'
            }`}
          >
            <HelpCircle size={14} strokeWidth={1.9} />
          </button>
        </div>

        {/* Region Filter Strip (for Region Room Rank: Room, Philippines, NCR, Luzon, Visayas, Mindanao) */}
        {isRegionRoomCategory && (
          <div className="px-4 pb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-[#221E32]">
            <MapPin size={12} className="text-[#9B95B0] shrink-0" />
            {regions.map((reg) => {
              const active = regionId === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => handleSelectRegion(reg.id)}
                  title={reg.description}
                  className={`h-[26px] px-2.5 rounded-full text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#7C3AED] text-white font-semibold'
                      : 'bg-[#191627] border border-white/10 text-[#B8B2CC] font-medium hover:text-white'
                  }`}
                >
                  {reg.id === 'ph_all' && <Globe size={10} className="inline mr-1" />}
                  {reg.shortLabel}
                </button>
              );
            })}
          </div>
        )}

        {/* Authoritative Count Down Line */}
        <div className="px-4 py-1 flex items-center justify-between gap-2 shrink-0 bg-[#221E32]">
          <AuthoritativeCountdownTimer
            period={period}
            endsAtMs={leaderboard.window.endsAtMs}
            serverNowMs={leaderboard.window.serverNowMs}
            onExpired={handlePeriodExpired}
          />
          <div className="flex items-center gap-2">
            {viewMode === 'live' && period !== 'all_time' && (
              <button
                type="button"
                onClick={handleToggleHistory}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B8B2CC] hover:text-white cursor-pointer"
              >
                <History size={11} />
                <span>History</span>
              </button>
            )}
            {!streamConnected && (
              <button
                type="button"
                onClick={() => setRefreshNonce((n) => n + 1)}
                title="Refresh rankings"
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#2CE5D0] hover:underline cursor-pointer"
              >
                <RefreshCw size={10} />
                Sync
              </button>
            )}
          </div>
        </div>

        {/* Transparent Scoring Rules Drawer */}
        {showRules && (
          <div className="mx-4 mt-1.5 mb-1 rounded-xl bg-[#191627] border border-white/10 p-3 text-[11.5px] text-[#E2DFF0] space-y-1.5 shrink-0 hiraya-rank-tab-content-in">
            <div className="flex items-center justify-between">
              <strong className="text-white">
                {getCategoryDisplayTitle(category)} Scoring Rules ({rules.timezone})
              </strong>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="text-[#9B95B0] hover:text-white font-semibold cursor-pointer"
              >
                Hide
              </button>
            </div>
            {category === 'region_room' && (
              <p>
                Ranks active live rooms in{' '}
                {regionId === 'room'
                  ? 'this view'
                  : `the ${regions.find((r) => r.id === regionId)?.label || regionId} region`}{' '}
                strictly by <strong className="text-white">verified Beans earned</strong> from virtual gifts.
              </p>
            )}
            {category === 'popularity' && (
              <p>
                Ranks broadcasters (Daily &amp; Weekly) strictly by total{' '}
                <strong className="text-white">verified Beans earned</strong> from virtual gifts received.
              </p>
            )}
            {category === 'rich' && (
              <p>
                Ranks supporters (Daily, Weekly &amp; All-Time) by total{' '}
                <strong className="text-white">diamonds spent</strong> on verified gifts. Top 1-3 supporters appear on
                room seats inside live streams.
              </p>
            )}
          </div>
        )}

        {/* Transient Sync Fallback Notice */}
        {fetchError && viewMode === 'live' && (
          <div className="mx-4 mt-1 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-[11px] text-amber-300 flex items-center justify-between gap-2 shrink-0">
            <span className="truncate">Syncing local verified cache · {fetchError}</span>
            <button
              type="button"
              onClick={() => setRefreshNonce((n) => n + 1)}
              className="font-semibold text-[#2CE5D0] shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Main Animated Content Region */}
        <div
          key={`${scopeKey}_${contentTransitionKey}`}
          className={`relative flex-1 min-h-0 flex flex-col transition-[opacity,transform] duration-150 ease-out ${
            isFadingOut
              ? 'opacity-0 translate-y-1.5 pointer-events-none'
              : 'opacity-100 translate-y-0 hiraya-rank-tab-content-in'
          }`}
        >
          {viewMode === 'history' ? (
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-2.5 space-y-2.5 bg-[#221E32] pb-7">
              {loadingHistory ? (
                <div className="py-12 text-center text-xs text-[#9B95B0]">
                  Loading historical ranking snapshots...
                </div>
              ) : historySnapshots.length === 0 ? (
                <div className="py-10 text-center space-y-1.5 rounded-2xl bg-[#191627] border border-white/10 px-4">
                  <Trophy size={24} className="text-[#F59E0B] mx-auto" />
                  <p className="text-xs font-bold text-white">
                    No completed {period} snapshots yet
                  </p>
                  <p className="text-[11px] text-[#9B95B0]">
                    When the current {period} countdown ends, the Top 3 winners will appear
                    here automatically.
                  </p>
                </div>
              ) : (
                historySnapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="rounded-2xl bg-[#191627] border border-white/10 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-white">
                        {snap.periodLabel}
                      </span>
                      <span className="text-[#9B95B0] tabular-nums">
                        {snap.totalParticipants} ranked ·{' '}
                        {formatCompactScore(snap.totalScore)} total
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {snap.winners.slice(0, 3).map((w) => {
                        const isRoomWinner =
                          snap.category === 'region_room' || w.entryType === 'room';
                        return (
                          <button
                            key={`${snap.id}_${w.rank}_${w.uid}`}
                            type="button"
                            onClick={() => {
                              if (isRoomWinner && w.isLiveNow && w.activeRoomId) {
                                onJoinHostRoom?.(w.activeRoomId);
                              } else {
                                onTapUserProfile?.(
                                  isRoomWinner && w.hostUid ? w.hostUid : w.uid
                                );
                              }
                            }}
                            className="rounded-xl bg-[#221E32] border border-white/10 p-2.5 flex items-center gap-2 text-left cursor-pointer hover:bg-white/10"
                          >
                            <div className="relative shrink-0">
                              <img
                                src={
                                  (isRoomWinner ? w.roomThumbnail : undefined) ||
                                  w.avatarUrl ||
                                  '/hiraya-emblem.svg'
                                }
                                alt={w.roomName || w.displayName}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className={`w-10 h-10 object-cover border border-white/15 bg-[#161423] ${
                                  isRoomWinner ? 'rounded-xl' : 'rounded-full'
                                }`}
                              />
                              <span
                                className={`absolute -top-1 -right-1 w-4 h-4 rounded-full text-white text-[9px] font-black flex items-center justify-center ${
                                  w.rank === 1
                                    ? 'bg-[#F59E0B]'
                                    : w.rank === 2
                                      ? 'bg-[#38BDF8]'
                                      : 'bg-[#E07A5F]'
                                }`}
                              >
                                {w.rank}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[11.5px] font-semibold text-white truncate">
                                {isRoomWinner
                                  ? w.roomName || w.displayName
                                  : w.displayName}
                              </p>
                              <p className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#FACC15] tabular-nums">
                                <BeanIcon size={10} />
                                <span>
                                  {isRoomWinner
                                    ? formatBeanCount(w.score)
                                    : formatCompactScore(w.score)}{' '}
                                  {scoreUnitLabel}
                                </span>
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div
              ref={bodyScrollRef}
              onTouchStart={handleBodyTouchStart}
              onTouchMove={handleBodyTouchMove}
              onTouchEnd={handleBodyTouchEnd}
              className="flex-1 min-h-0 overflow-y-auto bg-[#221E32]"
            >
              {pullDistance > 8 && (
                <div
                  style={{ height: `${Math.round(pullDistance * 0.55)}px` }}
                  className="flex items-center justify-center text-[10.5px] font-semibold text-[#2CE5D0]"
                >
                  {pullDistance >= 36 ? 'Release to refresh rankings' : 'Pull to refresh'}
                </div>
              )}

              {/* Historical Ranking Horizontal Preview Card */}
              {period !== 'all_time' && (
              <button
                type="button"
                onClick={handleToggleHistory}
                className="w-[calc(100%-2rem)] mx-4 mt-1 mb-2.5 px-3.5 py-2.5 rounded-xl bg-[#191627] border border-white/10 hover:bg-white/5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
              >
                <span className="text-[13.5px] font-medium text-white">
                  Historical Ranking
                </span>

                <div className="flex items-center gap-2 shrink-0">
                  {latestHistWinners.length > 0 ? (
                    latestHistWinners.slice(0, 3).map((w) => {
                      const medalTone =
                        w.rank === 1
                          ? 'bg-gradient-to-b from-[#FCD34D] to-[#D97706]'
                          : w.rank === 2
                            ? 'bg-gradient-to-b from-[#7DD3FC] to-[#2563EB]'
                            : 'bg-gradient-to-b from-[#FDBA74] to-[#C2410C]';
                      return (
                        <div key={`hist_prev_${w.rank}_${w.uid}`} className="relative">
                          <img
                            src={
                              (isRegionRoomCategory ? w.roomThumbnail : undefined) ||
                              w.avatarUrl ||
                              '/hiraya-emblem.svg'
                            }
                            alt={w.roomName || w.displayName}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className={`w-10 h-10 object-cover border border-white/25 bg-[#161423] ${
                              isRegionRoomCategory ? 'rounded-xl' : 'rounded-full'
                            }`}
                          />
                          <span
                            className={`absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-white text-[9px] font-black flex items-center justify-center border border-[#191627] ${medalTone}`}
                          >
                            {w.rank}
                          </span>
                          {w.isLiveNow && (
                            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[0.5px] rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] text-[7px] font-bold text-white whitespace-nowrap">
                              LIVE
                            </span>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-[11px] font-medium text-[#9B95B0]">
                      View Archive →
                    </span>
                  )}
                </div>
              </button>
              )}

              {/* TOP 3 PODIUM SECTION (Rank 2 Left | Rank 1 Center | Rank 3 Right) WITH BOTTOM FADE */}
              {topThree.length > 0 ? (
                <div className="relative px-4 pt-1 pb-2">
                  <div className="grid grid-cols-3 gap-2 items-end">
                    {[1, 0, 2].map((podiumIdx) => {
                      const item = topThree[podiumIdx];
                      const rank = (podiumIdx + 1) as 1 | 2 | 3;
                      if (!item) {
                        return (
                          <div
                            key={`empty_${rank}`}
                            style={{
                              background:
                                rank === 1
                                  ? 'linear-gradient(180deg, rgba(245,158,11,0.16) 0%, rgba(34,30,50,0) 100%)'
                                  : rank === 2
                                    ? 'linear-gradient(180deg, rgba(96,165,250,0.16) 0%, rgba(34,30,50,0) 100%)'
                                    : 'linear-gradient(180deg, rgba(249,115,22,0.14) 0%, rgba(34,30,50,0) 100%)',
                            }}
                            className={`rounded-t-2xl flex flex-col items-center justify-center text-[10.5px] text-[#9B95B0] ${
                              rank === 1 ? 'h-[164px]' : 'h-[146px]'
                            }`}
                          >
                            <span className="font-semibold">Top {rank}</span>
                            <span>Open</span>
                          </div>
                        );
                      }

                      const isFirst = rank === 1;
                      const isSecond = rank === 2;
                      const isRoomEntry =
                        isRegionRoomCategory || item.entryType === 'room';
                      const justEnteredTop3 = enteringTopThreeIds.includes(item.uid);

                      const entranceAnimClass = justEnteredTop3
                        ? 'hiraya-podium-enter-top3'
                        : isFirst
                          ? 'hiraya-podium-top1-in'
                          : isSecond
                            ? 'hiraya-podium-top2-in'
                            : 'hiraya-podium-top3-in';

                      const fadeGradientBg = isFirst
                        ? 'linear-gradient(180deg, rgba(245,158,11,0.24) 0%, rgba(245,158,11,0.08) 56%, rgba(34,30,50,0) 100%)'
                        : isSecond
                          ? 'linear-gradient(180deg, rgba(59,130,246,0.22) 0%, rgba(59,130,246,0.07) 56%, rgba(34,30,50,0) 100%)'
                          : 'linear-gradient(180deg, rgba(224,122,95,0.22) 0%, rgba(224,122,95,0.07) 56%, rgba(34,30,50,0) 100%)';

                      const isInCurrentRoom =
                        !isRoomEntry && !item.isLive && item.roomId === activeRoom.id;

                      return (
                        <button
                          key={`podium_${podiumRevealKey}_r${rank}_${item.uid}`}
                          type="button"
                          onClick={() => handleSelectEntry(item)}
                          style={{ background: fadeGradientBg }}
                          className={`relative rounded-t-2xl px-1.5 flex flex-col items-center justify-start text-center cursor-pointer transition-transform active:scale-[0.98] ${
                            isFirst
                              ? 'pt-2.5 pb-4 min-h-[168px]'
                              : 'pt-2 pb-3 min-h-[150px]'
                          } ${entranceAnimClass}`}
                        >
                          {/* Subtle Movement Arrow Top-Right */}
                          {item.movement === 'up' && (
                            <ArrowUp
                              size={11}
                              strokeWidth={2.5}
                              className="absolute top-2 right-2 text-[#2CE5D0]"
                            />
                          )}
                          {item.movement === 'down' && (
                            <ArrowDown
                              size={11}
                              strokeWidth={2.5}
                              className="absolute top-2 right-2 text-[#F43F5E]"
                            />
                          )}

                          {/* Winged Crown Frame + Avatar */}
                          <RankWingedAvatarFrame
                            rank={rank}
                            src={
                              (isRoomEntry ? item.roomThumbnail : undefined) ||
                              item.avatarUrl ||
                              '/hiraya-emblem.svg'
                            }
                            alt={item.roomName || item.displayName}
                            isSquare={isRoomEntry}
                            isLive={item.isLive}
                            inRoom={isInCurrentRoom}
                          />

                          {/* Room or User Title */}
                          <p className="mt-1 text-[13px] font-medium text-white truncate w-full px-1">
                            {isRoomEntry
                              ? item.roomName || item.displayName
                              : item.displayName}
                          </p>

                          {/* Diamond / Level Pill (Popularity & Rich) OR Region/Host Subtle Line (Region Room) */}
                          {isRoomEntry ? (
                            <p className="text-[10px] text-[#9B95B0] truncate w-full">
                              {item.hostName || 'Host'}
                            </p>
                          ) : (
                            <div className="mt-0.5 flex items-center justify-center">
                              <DiamondLevelPill
                                level={item.userLevel}
                                vipLevel={item.vipLevel}
                              />
                            </div>
                          )}

                          {/* Bottom Score with Amber Bean / Unit */}
                          <div className="mt-1 inline-flex items-center justify-center gap-1 tabular-nums">
                            {isRoomEntry || category === 'popularity' ? (
                              <BeanIcon size={11} />
                            ) : (
                              <Gem size={11} className="text-[#F59E0B] fill-[#FDE68A]" />
                            )}
                            <span className="text-[12.5px] font-semibold text-[#FACC15]">
                              {isRoomEntry || category === 'popularity'
                                ? formatBeanCount(item.score)
                                : formatCompactScore(item.score)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Soft Bottom Gradient Fade Under Top 3 Cards */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 bottom-0 h-5 bg-gradient-to-b from-transparent to-[#221E32]"
                  />
                </div>
              ) : loadingLive ? (
                <div className="py-12 text-center text-xs text-[#9B95B0]">
                  Loading {getCategoryDisplayTitle(category)} leaderboard...
                </div>
              ) : (
                <div className="mx-4 my-4 py-10 text-center space-y-1.5 rounded-2xl bg-[#191627] border border-white/10 px-4">
                  <Trophy size={24} className="text-[#F59E0B] mx-auto" />
                  <p className="text-xs font-bold text-white">
                    No qualifying {period} contributions yet
                  </p>
                  <p className="text-[11px] text-[#9B95B0]">
                    {category === 'rich'
                      ? 'Verified gifts sent during this period appear here automatically.'
                      : category === 'popularity'
                        ? 'Send verified gifts to hosts during this period to rank them by Beans received.'
                        : 'Support rooms with verified gifts to earn Beans and claim Top 1!'}
                  </p>
                </div>
              )}

              {/* Rank 4+ Virtualized Clean List */}
              {restEntries.length > 0 && (
                <VirtualRankList
                  items={restEntries}
                  category={category}
                  activeRoomId={activeRoom.id}
                  myUid={myAccount.uid}
                  scopeResetKey={`${category}__${period}__${activeRegionParam}`}
                  containerHeight={240}
                  onSelectEntry={handleSelectEntry}
                />
              )}
            </div>
          )}

          {/* Soft Bottom Fade Above Sticky User Footer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-b from-transparent to-[#221E32]"
          />
        </div>

        {/* Optional Get Ranked Info Modal */}
        {showGetRankedModal && (
          <div className="mx-4 mb-2 rounded-2xl bg-[#191627] border border-white/10 p-3 space-y-2 shrink-0 hiraya-rank-tab-content-in">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                <Info size={13} className="text-[#2CE5D0]" />
                How to Qualify for {getCategoryDisplayTitle(category)}
              </span>
              <button
                type="button"
                onClick={() => setShowGetRankedModal(false)}
                className="text-[11px] font-semibold text-[#9B95B0] hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
            <p className="text-[11px] text-[#B8B2CC] leading-relaxed">
              Your current {period} score is{' '}
              <strong className="text-white tabular-nums">
                {currentUser.score.toLocaleString()} {scoreUnitLabel}
              </strong>
              . Reach at least{' '}
              <strong className="text-white tabular-nums">
                {currentUser.minQualifyingScore}
              </strong>{' '}
              {scoreUnitLabel.toLowerCase()} via verified activity to appear on this
              leaderboard.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setShowGetRankedModal(false);
                  onClose();
                  onOpenGiftToHost();
                }}
                className="h-9 px-4 rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift size={12} />
                Open Gift Panel
              </button>
            </div>
          </div>
        )}

        {/* Sticky Bottom Current User / Room Bar */}
        <div className="px-4 pt-2 border-t border-white/10 bg-[#191627] shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {isRegionRoomCategory ? (
            <div className="space-y-2.5">
              {/* Top Row: Rank + Room Square Thumbnail + Room Title & Lv + Score */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-9 text-center text-[13px] font-medium text-[#B8B2CC] tabular-nums shrink-0">
                    {formatRankLabel(currentUser.rank)}
                  </span>
                  <img
                    src={
                      currentUser.entry?.roomThumbnail ||
                      activeRoom.hostAvatar ||
                      myAccount.profilePicture ||
                      '/hiraya-emblem.svg'
                    }
                    alt={activeRoom.title}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-cover border border-white/15 shrink-0 bg-[#161423]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-medium text-white truncate">
                      {currentUser.entry?.roomName || activeRoom.title}
                    </p>
                    <div className="flex items-center gap-1 text-[11px] text-[#9B95B0]">
                      <Shield size={11} className="text-[#F59E0B] fill-[#FDE68A] shrink-0" />
                      <span>Lv.{currentUser.entry?.userLevel ?? myAccount.userLevel ?? 1}</span>
                      {regionId !== 'room' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{getRegionDisplayLabel(regionId, regions)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 tabular-nums">
                  <BeanIcon size={12} />
                  <span className="text-[13px] font-semibold text-[#FACC15]">
                    {formatBeanCount(currentUser.score)}
                  </span>
                </div>
              </div>

              {/* Bottom Twin Turquoise CTA Pills */}
              {currentUser.rank === 1 && currentUser.score > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGiftToHost();
                  }}
                  className="w-full h-[40px] rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] hover:brightness-98 text-white text-[13px] font-semibold cursor-pointer active:scale-[0.99] transition-transform"
                >
                  Gift Now · #1 Leading
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenGiftToHost();
                    }}
                    className="h-[40px] px-3 rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] hover:brightness-98 text-white flex flex-col items-center justify-center leading-tight cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold tabular-nums">
                      <BeanIcon size={10} />
                      <span>
                        {formatBeanCount(
                          currentUser.pointsToTopOne ?? currentUser.minQualifyingScore
                        )}{' '}
                        Beans
                      </span>
                    </span>
                    <span className="text-[10px] font-medium opacity-95">
                      To Get Top 1
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenGiftToHost();
                    }}
                    className="h-[40px] px-3 rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] hover:brightness-98 text-white flex flex-col items-center justify-center leading-tight cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold tabular-nums">
                      <BeanIcon size={10} />
                      <span>
                        {formatBeanCount(
                          currentUser.pointsToTopHundred && currentUser.pointsToTopHundred > 0
                            ? currentUser.pointsToTopHundred
                            : currentUser.pointsToNextRank ?? currentUser.minQualifyingScore
                        )}{' '}
                        Beans
                      </span>
                    </span>
                    <span className="text-[10px] font-medium opacity-95">
                      {currentUser.rank === null || currentUser.rank > 100
                        ? 'To Get On The List'
                        : `To Get #${currentUser.nextRankNumber}`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Single Row Sticky Footer (Popularity Rank & Rich Rank) */
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="w-8 text-center text-[13px] font-medium text-[#B8B2CC] tabular-nums shrink-0">
                  {formatRankLabel(currentUser.rank)}
                </span>
                <img
                  src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                  alt={myAccount.displayName}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-[#FCD34D] shrink-0 bg-[#161423]"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[13.5px] font-medium text-white truncate">
                    {myAccount.displayName}
                  </p>
                  <div className="flex items-center gap-2 tabular-nums">
                    <DiamondLevelPill
                      level={myAccount.userLevel ?? 1}
                      vipLevel={myAccount.vipLevel}
                    />
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#FACC15]">
                      {category === 'rich' ? (
                        <Gem size={11} className="text-[#F59E0B] fill-[#FDE68A]" />
                      ) : (
                        <BeanIcon size={11} />
                      )}
                      <span>
                        {category === 'popularity'
                          ? formatBeanCount(currentUser.score)
                          : formatCompactScore(currentUser.score)}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {currentUser.rank !== null || currentUser.score > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGiftToHost();
                  }}
                  className="h-9 px-5 rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] hover:brightness-98 text-[12.5px] font-semibold text-white cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap shrink-0"
                >
                  Gift Now
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowGetRankedModal((v) => !v)}
                  className="h-9 px-5 rounded-full bg-gradient-to-r from-[#2CE5D0] to-[#14C9B8] hover:brightness-98 text-[12.5px] font-semibold text-white cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap shrink-0"
                >
                  Get Ranked
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export const LiveRankingSheet = memo(function LiveRankingSheet(
  props: LiveRankingSheetProps
) {
  if (!props.open) return null;
  return <LiveRankingSheetContent {...props} />;
});
