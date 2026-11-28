import { auth } from '../firebase';
import type {
  CurrentUserRankingProgress,
  GiftTransaction,
  LiveRoom,
  MemberDirectoryProfile,
  RankingBadgeSummary,
  RankingCategory,
  RankingEntryItem,
  RankingHistoryResponse,
  RankingLeaderboardResponse,
  RankingPeriod,
  RankingRulesConfig,
  RankingSnapshotRecord,
} from '../types/community';
import {
  buildBadgesForRankEntry,
  DEFAULT_RANKING_RULES_CONFIG,
  getAuthoritativeManilaWindow,
  getRankBadgeMeta,
  getRegionDisplayLabel,
  getSupporterTierLabel,
} from '../utils/rankingBadges';

const REJECTED_LOCAL_STATUSES = new Set([
  'failed',
  'canceled',
  'cancelled',
  'refunded',
  'reversed',
  'void',
  'pending',
]);

const REJECTED_LOCAL_TYPES = new Set([
  'recharge',
  'transfer',
  'wallet_transfer',
  'withdrawal',
  'refund',
]);

function inferLocalRegionId(city?: string, country?: string, roomCategory?: string): string {
  const hay = `${city ?? ''} ${country ?? ''} ${roomCategory ?? ''}`.toLowerCase();
  if (
    /\b(ncr|manila|makati|bgc|taguig|quezon city|pasig|mandaluyong|pasay|paranaque|las pinas|muntinlupa|caloocan|marikina|valenzuela)\b/.test(
      hay
    )
  ) {
    return 'ncr';
  }
  if (
    /\b(luzon|baguio|pampanga|bulacan|cavite|laguna|batangas|rizal|ilocos|pangasinan|bicol|naga|legazpi|subic|clark|tarlac)\b/.test(
      hay
    )
  ) {
    return 'luzon';
  }
  if (/\b(visayas|cebu|iloilo|bacolod|tacloban|bohol|boracay|dumaguete|ormoc)\b/.test(hay)) {
    return 'visayas';
  }
  if (
    /\b(mindanao|davao|cagayan de oro|zamboanga|general santos|gensan|butuan|iligan|cotabato)\b/.test(
      hay
    )
  ) {
    return 'mindanao';
  }
  return 'ph_all';
}

async function getBearerTokenOrThrow(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in required to access live rankings.');
  }
  return user.getIdToken();
}

export async function fetchRankingLeaderboard(params: {
  category: RankingCategory;
  period: RankingPeriod;
  roomId?: string;
  regionId?: string;
  limit?: number;
  signal?: AbortSignal;
}): Promise<RankingLeaderboardResponse> {
  const token = await getBearerTokenOrThrow();
  const qs = new URLSearchParams({
    category: params.category,
    period: params.period,
    limit: String(params.limit ?? 100),
  });
  if (params.roomId) qs.set('roomId', params.roomId);
  if (params.regionId) qs.set('regionId', params.regionId);

  const res = await fetch(`/api/rankings/leaderboard?${qs.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
    signal: params.signal,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Ranking fetch failed (${res.status}).`);
  }
  return (await res.json()) as RankingLeaderboardResponse;
}

export async function fetchRankingHistory(params: {
  category: RankingCategory;
  period: RankingPeriod;
  roomId?: string;
  regionId?: string;
  limit?: number;
  signal?: AbortSignal;
}): Promise<RankingHistoryResponse> {
  const token = await getBearerTokenOrThrow();
  const qs = new URLSearchParams({
    category: params.category,
    period: params.period,
    limit: String(params.limit ?? 15),
  });
  if (params.roomId) qs.set('roomId', params.roomId);
  if (params.regionId) qs.set('regionId', params.regionId);

  const res = await fetch(`/api/rankings/history?${qs.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
    signal: params.signal,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Ranking history fetch failed (${res.status}).`);
  }
  return (await res.json()) as RankingHistoryResponse;
}

export async function fetchRankingRules(): Promise<{
  rules: RankingRulesConfig;
  serverNowMs: number;
}> {
  const token = await getBearerTokenOrThrow();
  const res = await fetch('/api/rankings/rules', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    return {
      rules: DEFAULT_RANKING_RULES_CONFIG,
      serverNowMs: Date.now(),
    };
  }
  return (await res.json()) as { rules: RankingRulesConfig; serverNowMs: number };
}

export async function fetchUserRankingBadges(
  uids: string[]
): Promise<Record<string, RankingBadgeSummary[]>> {
  const cleanUids = Array.from(
    new Set(uids.map((u) => u.trim()).filter(Boolean))
  ).slice(0, 60);
  if (cleanUids.length === 0) return {};

  try {
    const token = await getBearerTokenOrThrow();
    const res = await fetch('/api/rankings/badges', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ uids: cleanUids }),
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      badgesByUid?: Record<string, RankingBadgeSummary[]>;
    };
    return data.badgesByUid ?? {};
  } catch {
    return {};
  }
}

export async function reportVerifiedGiftToRankings(txId: string): Promise<{
  ok: boolean;
  alreadyProcessed?: boolean;
}> {
  if (!txId || !auth.currentUser) return { ok: false };
  const attempt = async () => {
    const token = await getBearerTokenOrThrow();
    const res = await fetch('/api/rankings/record-gift', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ txId }),
    });
    if (!res.ok) {
      throw new Error(`Ranking record-gift failed (${res.status})`);
    }
    return (await res.json()) as { ok: boolean; alreadyProcessed?: boolean };
  };

  try {
    return await attempt();
  } catch {
    await new Promise((r) => window.setTimeout(r, 400));
    try {
      return await attempt();
    } catch {
      return { ok: false };
    }
  }
}

export async function reportEngagementToRankings(params: {
  roomId: string;
  eventType: 'heart' | 'chat_engagement' | 'unique_viewer';
  count?: number;
  eventId?: string;
}): Promise<void> {
  if (!params.roomId || !auth.currentUser) return;
  try {
    const token = await getBearerTokenOrThrow();
    await fetch('/api/rankings/record-engagement', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        roomId: params.roomId,
        eventType: params.eventType,
        count: params.count ?? 1,
        eventId: params.eventId,
      }),
    });
  } catch {
    // Non-blocking background sync
  }
}

export function subscribeRankingStream(params: {
  category: RankingCategory;
  period: RankingPeriod;
  roomId?: string;
  regionId?: string;
  onUpdate: (payload: RankingLeaderboardResponse) => void;
  onConnectionChange?: (connected: boolean) => void;
}): () => void {
  let closed = false;
  let controller: AbortController | null = null;
  let retryTimer: number | null = null;
  let retryAttempt = 0;
  let lastSeq = -1;
  let lastUpdatedIso = '';

  const connect = async () => {
    if (closed) return;
    if (!auth.currentUser) return;

    controller = new AbortController();
    const qs = new URLSearchParams({
      category: params.category,
      period: params.period,
    });
    if (params.roomId) qs.set('roomId', params.roomId);
    if (params.regionId) qs.set('regionId', params.regionId);

    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`/api/rankings/stream?${qs.toString()}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
        cache: 'no-store',
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`SSE status ${res.status}`);
      }

      retryAttempt = 0;
      params.onConnectionChange?.(true);

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let currentEvent = 'message';

      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (line.startsWith(':')) {
            continue;
          }
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (line.startsWith('data:')) {
            const rawJson = line.slice(5).trim();
            if (currentEvent === 'leaderboard_update' && rawJson) {
              try {
                const parsed = JSON.parse(rawJson) as RankingLeaderboardResponse;
                if (
                  parsed.window?.category !== params.category ||
                  parsed.window?.period !== params.period
                ) {
                  continue;
                }
                if (typeof parsed.sequence === 'number') {
                  if (parsed.sequence < lastSeq) {
                    continue;
                  }
                  lastSeq = parsed.sequence;
                } else if (
                  parsed.lastUpdatedIso &&
                  lastUpdatedIso &&
                  parsed.lastUpdatedIso < lastUpdatedIso
                ) {
                  continue;
                }
                if (parsed.lastUpdatedIso) {
                  lastUpdatedIso = parsed.lastUpdatedIso;
                }
                params.onUpdate(parsed);
              } catch {
                // Ignore partial JSON frame
              }
            }
            continue;
          }
          if (line === '') {
            currentEvent = 'message';
          }
        }
      }
    } catch {
      params.onConnectionChange?.(false);
    }

    if (!closed) {
      retryAttempt = Math.min(5, retryAttempt + 1);
      const delayMs = Math.min(12_000, 1200 * Math.pow(1.6, retryAttempt));
      retryTimer = window.setTimeout(() => {
        void connect();
      }, delayMs);
    }
  };

  void connect();

  return () => {
    closed = true;
    params.onConnectionChange?.(false);
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    controller?.abort();
  };
}

/**
 * Deterministic fallback computed strictly from verified local giftTransactions
 * if the backend SSE/REST connection is momentarily offline. Zero mock data.
 */
export function buildClientFallbackLeaderboard(params: {
  category: RankingCategory;
  period: RankingPeriod;
  activeRoom: LiveRoom;
  rooms: LiveRoom[];
  members: MemberDirectoryProfile[];
  giftTransactions: GiftTransaction[];
  viewerUid: string;
  regionId?: string;
  nowMs?: number;
}): RankingLeaderboardResponse {
  const refNow = params.nowMs ?? Date.now();
  const win = getAuthoritativeManilaWindow(params.period, refNow);
  const memberMap = new Map<string, MemberDirectoryProfile>();
  for (const m of params.members) memberMap.set(m.uid, m);

  const roomById = new Map<string, LiveRoom>();
  const liveRoomByHost = new Map<string, LiveRoom>();
  for (const r of params.rooms) {
    roomById.set(r.id, r);
    if (r.isActive) liveRoomByHost.set(r.hostUid, r);
  }
  roomById.set(params.activeRoom.id, params.activeRoom);
  if (params.activeRoom.isActive) {
    liveRoomByHost.set(params.activeRoom.hostUid, params.activeRoom);
  }

  const regionId =
    params.category === 'region_room' ? params.regionId || 'room' : 'global';
  const scopeId =
    params.category === 'region_room'
      ? regionId === 'room'
        ? `room_${params.activeRoom.id}`
        : `region_${regionId}`
      : 'global';

  const accum = new Map<
    string,
    {
      key: string;
      entryType: 'room' | 'user';
      name: string;
      roomId: string;
      roomName: string;
      roomThumbnail: string;
      hostUid: string;
      hostName: string;
      derivedRegion: string;
      score: number;
      beansEarned: number;
      diamonds: number;
      gifts: number;
      updatedAtIso: string;
    }
  >();

  for (const tx of params.giftTransactions) {
    const rawRecord = tx as unknown as Record<string, unknown>;
    const status = typeof rawRecord.status === 'string' ? rawRecord.status.toLowerCase() : '';
    const txType = typeof rawRecord.txType === 'string' ? rawRecord.txType.toLowerCase() : '';
    if (status && REJECTED_LOCAL_STATUSES.has(status)) continue;
    if (txType && REJECTED_LOCAL_TYPES.has(txType)) continue;

    const txMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
    if (txMs < win.startsAtMs || txMs >= win.endsAtMs) continue;
    if (!tx.senderUid || tx.senderUid === tx.receiverUid) continue;
    const diamondCost = Math.max(0, Math.round(Number(tx.diamondCost || 0)));
    if (diamondCost <= 0) continue;

    if (params.category === 'region_room') {
      if (!tx.roomId) continue;
      const roomMeta = roomById.get(tx.roomId);
      const hostUid = roomMeta?.hostUid || tx.receiverUid;
      const hostMember = memberMap.get(hostUid);
      const derivedRegion = inferLocalRegionId(
        hostMember?.city,
        hostMember?.country,
        roomMeta?.category
      );

      if (regionId === 'room') {
        if (tx.roomId !== params.activeRoom.id) continue;
      } else if (regionId !== 'ph_all') {
        if (derivedRegion !== regionId) continue;
      }

      const rawShare = Math.round(Number(tx.creatorShare ?? 0));
      const beans =
        rawShare > 0
          ? Math.min(diamondCost, rawShare)
          : Math.max(1, Math.round(diamondCost * 0.7));

      const roomTitle = roomMeta?.title || `${tx.receiverName}'s Room`;
      const resolvedHostName =
        roomMeta?.hostName || hostMember?.displayName || tx.receiverName || 'HIRAYA Host';
      const thumb =
        roomMeta?.hostAvatar || hostMember?.profilePicture || '/hiraya-emblem.svg';

      const cur = accum.get(tx.roomId) ?? {
        key: tx.roomId,
        entryType: 'room',
        name: roomTitle,
        roomId: tx.roomId,
        roomName: roomTitle,
        roomThumbnail: thumb,
        hostUid,
        hostName: resolvedHostName,
        derivedRegion,
        score: 0,
        beansEarned: 0,
        diamonds: 0,
        gifts: 0,
        updatedAtIso: tx.createdAtIso,
      };
      cur.score += beans;
      cur.beansEarned += beans;
      cur.diamonds += diamondCost;
      cur.gifts += 1;
      if (tx.createdAtIso > cur.updatedAtIso) cur.updatedAtIso = tx.createdAtIso;
      accum.set(tx.roomId, cur);
      continue;
    }

    const rawShare = Math.round(Number(tx.creatorShare ?? 0));
    const beans =
      rawShare > 0
        ? Math.min(diamondCost, rawShare)
        : Math.max(1, Math.round(diamondCost * 0.7));

    if (params.category === 'popularity') {
      const hostMember = memberMap.get(tx.receiverUid);
      const cur = accum.get(tx.receiverUid) ?? {
        key: tx.receiverUid,
        entryType: 'user',
        name: hostMember?.displayName || tx.receiverName || 'HIRAYA Host',
        roomId: tx.roomId || params.activeRoom.id,
        roomName: '',
        roomThumbnail: '',
        hostUid: tx.receiverUid,
        hostName: '',
        derivedRegion: 'global',
        score: 0,
        beansEarned: 0,
        diamonds: 0,
        gifts: 0,
        updatedAtIso: tx.createdAtIso,
      };
      cur.score += beans;
      cur.beansEarned += beans;
      cur.diamonds += diamondCost;
      cur.gifts += 1;
      if (tx.createdAtIso > cur.updatedAtIso) cur.updatedAtIso = tx.createdAtIso;
      accum.set(tx.receiverUid, cur);
      continue;
    }

    const cur = accum.get(tx.senderUid) ?? {
      key: tx.senderUid,
      entryType: 'user',
      name: tx.senderName || 'Supporter',
      roomId: tx.roomId || params.activeRoom.id,
      roomName: '',
      roomThumbnail: '',
      hostUid: '',
      hostName: '',
      derivedRegion: 'global',
      score: 0,
      beansEarned: 0,
      diamonds: 0,
      gifts: 0,
      updatedAtIso: tx.createdAtIso,
    };
    cur.score += diamondCost;
    cur.diamonds += diamondCost;
    cur.gifts += 1;
    if (tx.createdAtIso > cur.updatedAtIso) cur.updatedAtIso = tx.createdAtIso;
    accum.set(tx.senderUid, cur);
  }

  const sorted = Array.from(accum.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.diamonds !== a.diamonds) return b.diamonds - a.diamonds;
    return a.key.localeCompare(b.key);
  });

  const periodDocId = `${params.category}__${params.period}__${scopeId}__${win.periodKey}`;
  const entries: RankingEntryItem[] = sorted.slice(0, 100).map((item, idx) => {
    const rank = idx + 1;
    if (item.entryType === 'room') {
      const room = roomById.get(item.roomId);
      const hostMember = memberMap.get(item.hostUid);
      const userLevel = hostMember?.userLevel ?? 1;
      const vipLevel = hostMember?.vipLevel ?? 0;
      const isRoomLive = Boolean(room?.isActive);
      return {
        id: `${periodDocId}_${item.key}`,
        periodDocId,
        category: params.category,
        period: params.period,
        periodKey: win.periodKey,
        scopeId,
        regionId: item.derivedRegion,
        regionLabel: getRegionDisplayLabel(item.derivedRegion),
        entryType: 'room',
        roomId: item.roomId,
        roomName: item.roomName,
        roomThumbnail: item.roomThumbnail,
        hostUid: item.hostUid,
        hostName: item.hostName,
        beansEarned: item.beansEarned,
        uid: item.key,
        username: hostMember?.username || 'host',
        displayName: item.roomName,
        avatarUrl: item.roomThumbnail,
        userLevel,
        vipLevel,
        supporterTier: getRegionDisplayLabel(item.derivedRegion),
        score: item.score,
        giftContributionDiamonds: item.diamonds,
        giftCount: item.gifts,
        engagementScore: 0,
        eventBonusScore: 0,
        rank,
        previousRank: null,
        movement: 'new',
        rankDelta: 0,
        isLive: isRoomLive,
        activeRoomId: isRoomLive ? item.roomId : '',
        badges: buildBadgesForRankEntry({
          rank,
          score: item.score,
          category: params.category,
          period: params.period,
          periodKey: win.periodKey,
          scopeId,
          endsAtMs: win.endsAtMs,
          awardedAtIso: item.updatedAtIso,
        }),
        updatedAtIso: item.updatedAtIso,
      };
    }

    const m = memberMap.get(item.key);
    const live = liveRoomByHost.get(item.key);
    const userLevel = m?.userLevel ?? 1;
    const vipLevel = m?.vipLevel ?? 0;
    return {
      id: `${periodDocId}_${item.key}`,
      periodDocId,
      category: params.category,
      period: params.period,
      periodKey: win.periodKey,
      scopeId,
      regionId,
      entryType: 'user',
      roomId: params.activeRoom.id,
      uid: item.key,
      username: m?.username || 'member',
      displayName: m?.displayName || item.name,
      avatarUrl: m?.profilePicture || '/hiraya-emblem.svg',
      userLevel,
      vipLevel,
      supporterTier: getSupporterTierLabel(item.diamonds, userLevel, vipLevel),
      score: item.score,
      giftContributionDiamonds: item.diamonds,
      giftCount: item.gifts,
      engagementScore: 0,
      eventBonusScore: 0,
      rank,
      previousRank: null,
      movement: 'new',
      rankDelta: 0,
      isLive: Boolean(live),
      activeRoomId: live?.id || '',
      badges: buildBadgesForRankEntry({
        rank,
        score: item.score,
        category: params.category,
        period: params.period,
        periodKey: win.periodKey,
        scopeId,
        endsAtMs: win.endsAtMs,
        awardedAtIso: item.updatedAtIso,
      }),
      updatedAtIso: item.updatedAtIso,
    };
  });

  const myFullIdx = sorted.findIndex((a) =>
    params.category === 'region_room'
      ? a.key === params.activeRoom.id ||
        a.hostUid === params.viewerUid ||
        a.key === params.viewerUid
      : a.key === params.viewerUid
  );
  const myRank = myFullIdx >= 0 ? myFullIdx + 1 : null;
  const myEntry = myFullIdx >= 0 && myFullIdx < entries.length ? entries[myFullIdx] : null;
  const myScore = myFullIdx >= 0 ? sorted[myFullIdx].score : 0;
  const minQualifyingScore =
    DEFAULT_RANKING_RULES_CONFIG.minQualifyingScore[params.category];
  const above = myFullIdx > 0 ? sorted[myFullIdx - 1] : null;
  const hundredth = sorted[99] ?? null;
  const tenth = sorted[9] ?? null;
  const first = sorted[0] ?? null;

  const pointsToTopHundred =
    myRank !== null && myRank <= 100
      ? 0
      : sorted.length >= 100 && hundredth
        ? Math.max(1, hundredth.score - myScore + 1)
        : Math.max(0, minQualifyingScore - myScore);

  const pointsToNextRank =
    myRank === null
      ? sorted.length >= 100 && hundredth
        ? Math.max(1, hundredth.score - myScore + 1)
        : Math.max(1, minQualifyingScore - myScore)
      : myRank > 100 && hundredth
        ? Math.max(1, hundredth.score - myScore + 1)
        : above
          ? Math.max(1, above.score - myScore + 1)
          : null;

  const nextRankNumber =
    myRank === null
      ? sorted.length >= 100
        ? 100
        : sorted.length + 1
      : myRank > 100
        ? 100
        : above
          ? myRank - 1
          : null;

  const currentUser: CurrentUserRankingProgress = {
    uid: params.viewerUid,
    qualified: Boolean(myRank !== null && myScore >= minQualifyingScore),
    minQualifyingScore,
    rank: myRank,
    score: myScore,
    giftContributionDiamonds: myFullIdx >= 0 ? sorted[myFullIdx].diamonds : 0,
    engagementScore: 0,
    movement: myEntry?.movement ?? 'same',
    rankDelta: 0,
    pointsToNextRank,
    nextRankNumber,
    pointsToTopTen:
      myRank !== null && myRank <= 10
        ? 0
        : tenth
          ? Math.max(1, tenth.score - myScore + 1)
          : Math.max(0, minQualifyingScore - myScore),
    pointsToTopHundred,
    pointsToTopOne:
      myRank === 1
        ? 0
        : first
          ? Math.max(1, first.score - myScore + 1)
          : Math.max(0, minQualifyingScore - myScore),
    badges: myEntry?.badges ?? [],
    entry: myEntry,
  };

  return {
    window: {
      category: params.category,
      period: params.period,
      periodKey: win.periodKey,
      periodLabel: win.periodLabel,
      scopeId,
      regionId,
      startsAtMs: win.startsAtMs,
      endsAtMs: win.endsAtMs,
      serverNowMs: refNow,
      status: 'active',
      timezone: win.timezone,
    },
    rules: DEFAULT_RANKING_RULES_CONFIG,
    topThree: entries.slice(0, 3),
    entries,
    totalParticipants: entries.length,
    currentUser,
    isSyncing: true,
    lastUpdatedIso: new Date(refNow).toISOString(),
  };
}

export function buildFallbackHistoricalSnapshots(params: {
  category: RankingCategory;
  period: RankingPeriod;
  activeRoom: LiveRoom;
  rooms?: LiveRoom[];
  members: MemberDirectoryProfile[];
  giftTransactions: GiftTransaction[];
  regionId?: string;
  nowMs?: number;
}): RankingSnapshotRecord[] {
  const refNow = params.nowMs ?? Date.now();
  const currentWin = getAuthoritativeManilaWindow(params.period, refNow);
  const memberMap = new Map<string, MemberDirectoryProfile>();
  for (const m of params.members) memberMap.set(m.uid, m);

  const roomById = new Map<string, LiveRoom>();
  for (const r of params.rooms ?? []) roomById.set(r.id, r);
  roomById.set(params.activeRoom.id, params.activeRoom);

  const regionId =
    params.category === 'region_room' ? params.regionId || 'room' : 'global';
  const scopeId =
    params.category === 'region_room'
      ? regionId === 'room'
        ? `room_${params.activeRoom.id}`
        : `region_${regionId}`
      : 'global';

  const buckets = new Map<
    string,
    {
      periodKey: string;
      periodLabel: string;
      startsAtMs: number;
      endsAtMs: number;
      byKey: Map<
        string,
        {
          key: string;
          entryType: 'room' | 'user';
          name: string;
          roomId: string;
          roomName: string;
          roomThumbnail: string;
          hostUid: string;
          hostName: string;
          regionLabel: string;
          score: number;
          beans: number;
          diamonds: number;
        }
      >;
    }
  >();

  for (const tx of params.giftTransactions) {
    const rawRecord = tx as unknown as Record<string, unknown>;
    const status = typeof rawRecord.status === 'string' ? rawRecord.status.toLowerCase() : '';
    const txType = typeof rawRecord.txType === 'string' ? rawRecord.txType.toLowerCase() : '';
    if (status && REJECTED_LOCAL_STATUSES.has(status)) continue;
    if (txType && REJECTED_LOCAL_TYPES.has(txType)) continue;

    const txMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
    if (!txMs || txMs >= currentWin.startsAtMs) continue;
    if (!tx.senderUid || tx.senderUid === tx.receiverUid) continue;
    const diamondCost = Math.max(0, Math.round(Number(tx.diamondCost || 0)));
    if (diamondCost <= 0) continue;

    if (params.category === 'region_room') {
      if (!tx.roomId) continue;
      const roomMeta = roomById.get(tx.roomId);
      const hostUid = roomMeta?.hostUid || tx.receiverUid;
      const hostMember = memberMap.get(hostUid);
      const derivedRegion = inferLocalRegionId(
        hostMember?.city,
        hostMember?.country,
        roomMeta?.category
      );
      if (regionId === 'room') {
        if (tx.roomId !== params.activeRoom.id) continue;
      } else if (regionId !== 'ph_all') {
        if (derivedRegion !== regionId) continue;
      }

      const win = getAuthoritativeManilaWindow(params.period, txMs);
      let b = buckets.get(win.periodKey);
      if (!b) {
        b = {
          periodKey: win.periodKey,
          periodLabel: win.periodLabel,
          startsAtMs: win.startsAtMs,
          endsAtMs: win.endsAtMs,
          byKey: new Map(),
        };
        buckets.set(win.periodKey, b);
      }

      const rawShare = Math.round(Number(tx.creatorShare ?? 0));
      const beans =
        rawShare > 0
          ? Math.min(diamondCost, rawShare)
          : Math.max(1, Math.round(diamondCost * 0.7));
      const roomTitle = roomMeta?.title || `${tx.receiverName}'s Room`;
      const hostName =
        roomMeta?.hostName || hostMember?.displayName || tx.receiverName || 'Host';
      const thumb =
        roomMeta?.hostAvatar || hostMember?.profilePicture || '/hiraya-emblem.svg';
      const prev = b.byKey.get(tx.roomId) ?? {
        key: tx.roomId,
        entryType: 'room',
        name: roomTitle,
        roomId: tx.roomId,
        roomName: roomTitle,
        roomThumbnail: thumb,
        hostUid,
        hostName,
        regionLabel: getRegionDisplayLabel(derivedRegion),
        score: 0,
        beans: 0,
        diamonds: 0,
      };
      prev.score += beans;
      prev.beans += beans;
      prev.diamonds += diamondCost;
      b.byKey.set(tx.roomId, prev);
      continue;
    }

    const win = getAuthoritativeManilaWindow(params.period, txMs);
    let b = buckets.get(win.periodKey);
    if (!b) {
      b = {
        periodKey: win.periodKey,
        periodLabel: win.periodLabel,
        startsAtMs: win.startsAtMs,
        endsAtMs: win.endsAtMs,
        byKey: new Map(),
      };
      buckets.set(win.periodKey, b);
    }

    const rawShare = Math.round(Number(tx.creatorShare ?? 0));
    const beans =
      rawShare > 0
        ? Math.min(diamondCost, rawShare)
        : Math.max(1, Math.round(diamondCost * 0.7));

    if (params.category === 'popularity') {
      const hostMember = memberMap.get(tx.receiverUid);
      const prev = b.byKey.get(tx.receiverUid) ?? {
        key: tx.receiverUid,
        entryType: 'user',
        name: hostMember?.displayName || tx.receiverName || 'HIRAYA Host',
        roomId: '',
        roomName: '',
        roomThumbnail: '',
        hostUid: tx.receiverUid,
        hostName: '',
        regionLabel: '',
        score: 0,
        beans: 0,
        diamonds: 0,
      };
      prev.score += beans;
      prev.beans += beans;
      prev.diamonds += diamondCost;
      b.byKey.set(tx.receiverUid, prev);
      continue;
    }

    const prev = b.byKey.get(tx.senderUid) ?? {
      key: tx.senderUid,
      entryType: 'user',
      name: tx.senderName || 'Supporter',
      roomId: '',
      roomName: '',
      roomThumbnail: '',
      hostUid: '',
      hostName: '',
      regionLabel: '',
      score: 0,
      beans: 0,
      diamonds: 0,
    };
    prev.score += diamondCost;
    prev.diamonds += diamondCost;
    b.byKey.set(tx.senderUid, prev);
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.endsAtMs - a.endsAtMs)
    .slice(0, 10)
    .map((b) => {
      const sorted = Array.from(b.byKey.values()).sort((a, x) => x.score - a.score);
      const periodDocId = `${params.category}__${params.period}__${scopeId}__${b.periodKey}`;
      return {
        id: `snap__${periodDocId}`,
        periodDocId,
        category: params.category,
        period: params.period,
        periodKey: b.periodKey,
        periodLabel: b.periodLabel,
        scopeId,
        regionId,
        startsAtMs: b.startsAtMs,
        endsAtMs: b.endsAtMs,
        winners: sorted.slice(0, 3).map((u, idx) => {
          const rank = idx + 1;
          const m = memberMap.get(u.entryType === 'room' ? u.hostUid : u.key);
          const badge = getRankBadgeMeta(rank, params.period);
          return {
            rank,
            entryType: u.entryType,
            uid: u.key,
            username: m?.username || (u.entryType === 'room' ? 'host' : 'member'),
            displayName: u.entryType === 'room' ? u.roomName : m?.displayName || u.name,
            avatarUrl:
              u.entryType === 'room'
                ? u.roomThumbnail
                : m?.profilePicture || '/hiraya-emblem.svg',
            roomId: u.roomId || undefined,
            roomName: u.roomName || undefined,
            roomThumbnail: u.roomThumbnail || undefined,
            hostUid: u.hostUid || undefined,
            hostName: u.hostName || undefined,
            regionLabel: u.regionLabel || undefined,
            beansEarned: u.entryType === 'room' ? u.beans : undefined,
            userLevel: m?.userLevel ?? 1,
            vipLevel: m?.vipLevel ?? 0,
            supporterTier:
              u.entryType === 'room'
                ? u.regionLabel || 'Philippines'
                : getSupporterTierLabel(
                    u.diamonds,
                    m?.userLevel ?? 1,
                    m?.vipLevel ?? 0
                  ),
            score: u.score,
            giftContributionDiamonds: u.diamonds,
            winnerBadgeKey: badge?.periodBadgeKey || badge?.rankBadgeKey || `top_${rank}`,
            winnerBadgeLabel:
              badge?.periodBadgeLabel || badge?.rankBadgeLabel || `Rank ${rank}`,
          };
        }),
        totalParticipants: sorted.length,
        totalScore: sorted.reduce((s, u) => s + u.score, 0),
        finalizedAtIso: new Date(b.endsAtMs).toISOString(),
      };
    });
}
