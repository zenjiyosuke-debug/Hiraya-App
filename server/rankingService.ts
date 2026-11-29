import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CurrentUserRankingProgress,
  RankingAuditRecord,
  RankingBadgeSummary,
  RankingCategory,
  RankingEntryItem,
  RankingHistoryResponse,
  RankingLeaderboardResponse,
  RankingMovement,
  RankingPeriod,
  RankingPeriodWindow,
  RankingRulesConfig,
  RankingSnapshotRecord,
  RankingSnapshotWinner,
} from '../src/types/community.ts';
import {
  buildBadgesForRankEntry,
  DEFAULT_RANKING_RULES_CONFIG,
  getAuthoritativeManilaWindow,
  getRankBadgeMeta,
  getRegionDisplayLabel,
  getSupporterTierLabel,
  inferRegionFromLocation,
  sanitizeScopeSegment,
} from '../src/utils/rankingBadges.ts';
import {
  fetchFirestoreDocument,
  getFirestoreAuthToken,
  HttpError,
  runFirestoreCollectionQuery,
  upsertFirestoreDocumentWithServiceAccount,
  verifyApprovedMemberProfile,
  type AuthorizedMemberProfile,
  type VerifiedMemberIdentity,
} from './authAndConfig.ts';

export interface MemberDirectorySummary {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  userLevel: number;
  vipLevel: number;
  city: string;
  country: string;
}

export interface LiveRoomSummary {
  id: string;
  title: string;
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  category: string;
  regionId: string;
  isActive: boolean;
  activeEventTitle: string;
}

export interface VerifiedGiftDoc {
  id: string;
  senderUid: string;
  senderName: string;
  receiverUid: string;
  receiverName: string;
  roomId: string;
  giftId: string;
  giftName: string;
  diamondCost: number;
  creatorShare: number;
  txType?: string;
  status?: string;
  createdAtIso: string;
}

interface InternalEntryAccumulator {
  entryType: 'room' | 'user';
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  roomId: string;
  roomName: string;
  roomThumbnail: string;
  hostUid: string;
  hostName: string;
  regionId: string;
  regionLabel: string;
  userLevel: number;
  vipLevel: number;
  score: number;
  beansEarned: number;
  uniqueViewers: number;
  activeViewers: number;
  viewerBonusScore: number;
  pkWins: number;
  followersGained: number;
  pkPoints: number;
  giftContributionDiamonds: number;
  giftCount: number;
  engagementScore: number;
  eventBonusScore: number;
  previousRank: number | null;
  rank: number;
  movement: RankingMovement;
  rankDelta: number;
  updatedAtIso: string;
}

interface InternalBucketState {
  category: RankingCategory;
  period: RankingPeriod;
  scopeId: string;
  regionId: string;
  roomId: string;
  periodDocId: string;
  periodKey: string;
  periodLabel: string;
  startsAtMs: number;
  endsAtMs: number;
  status: 'active' | 'finalized';
  entries: Map<string, InternalEntryAccumulator>;
  updatedAtIso: string;
}

interface AppliedGiftLedgerItem {
  category: RankingCategory;
  period: RankingPeriod;
  scopeId: string;
  regionId: string;
  roomId: string;
  periodKey: string;
  periodDocId: string;
  isActiveBucket: boolean;
  activeBucketKey: string;
  entryKey: string;
  points: number;
  diamonds: number;
  beans: number;
  eventBonus: number;
}

export interface RankingEngineDeps {
  fetchDoc: (
    docPath: string,
    bearerToken: string
  ) => Promise<Record<string, unknown> | null>;
  queryCollection: (
    collectionId: string,
    bearerToken: string,
    options?: {
      orderByField?: string;
      direction?: 'ASCENDING' | 'DESCENDING';
      limit?: number;
      whereEqual?: {
        fieldPath: string;
        value: string | boolean | number;
      };
    }
  ) => Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  upsertDoc: (
    docPath: string,
    data: Record<string, unknown>,
    mergeFields?: string[]
  ) => Promise<boolean>;
  getAuthToken: (fallbackBearerToken?: string) => Promise<string | null>;
  verifyMember: (
    identity: VerifiedMemberIdentity
  ) => Promise<AuthorizedMemberProfile>;
  nowFn?: () => number;
  enableDiskPersistence?: boolean;
}

export interface SseSubscriber {
  id: string;
  uid: string;
  category: RankingCategory;
  period: RankingPeriod;
  scopeId: string;
  regionId: string;
  roomId: string;
  send: (eventName: string, data: unknown) => void;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const PERIODS: RankingPeriod[] = ['hourly', 'daily', 'weekly', 'all_time'];
const REJECTED_TX_STATUSES = new Set([
  'failed',
  'canceled',
  'cancelled',
  'refunded',
  'reversed',
  'void',
  'pending',
]);
const REJECTED_TX_TYPES = new Set([
  'recharge',
  'transfer',
  'wallet_transfer',
  'withdrawal',
  'refund',
]);

export function createRankingEngine(customDeps?: Partial<RankingEngineDeps>) {
  const deps: RankingEngineDeps = {
    fetchDoc: customDeps?.fetchDoc ?? fetchFirestoreDocument,
    queryCollection: customDeps?.queryCollection ?? runFirestoreCollectionQuery,
    upsertDoc: customDeps?.upsertDoc ?? upsertFirestoreDocumentWithServiceAccount,
    getAuthToken: customDeps?.getAuthToken ?? getFirestoreAuthToken,
    verifyMember: customDeps?.verifyMember ?? verifyApprovedMemberProfile,
    nowFn: customDeps?.nowFn ?? (() => Date.now()),
  };

  let rulesConfig: RankingRulesConfig = {
    ...DEFAULT_RANKING_RULES_CONFIG,
    minQualifyingScore: { ...DEFAULT_RANKING_RULES_CONFIG.minQualifyingScore },
    regionRoomWeights: { ...DEFAULT_RANKING_RULES_CONFIG.regionRoomWeights },
    popularityWeights: { ...DEFAULT_RANKING_RULES_CONFIG.popularityWeights },
    richWeights: { ...DEFAULT_RANKING_RULES_CONFIG.richWeights },
    regions: DEFAULT_RANKING_RULES_CONFIG.regions.map((r) => ({ ...r })),
  };

  const activeBuckets = new Map<string, InternalBucketState>();
  const historicalBuckets = new Map<string, InternalBucketState>();
  const snapshotsById = new Map<string, RankingSnapshotRecord>();
  const processedContribKeys = new Set<string>();
  const reversedTxIds = new Set<string>();
  const appliedGiftLedgerByTxId = new Map<string, AppliedGiftLedgerItem[]>();
  const auditLogs: RankingAuditRecord[] = [];
  const memberByUid = new Map<string, MemberDirectorySummary>();
  const roomById = new Map<string, LiveRoomSummary>();
  const activeRoomByHostUid = new Map<string, LiveRoomSummary>();
  const userBadgesByUid = new Map<string, Map<string, RankingBadgeSummary>>();
  const liveBadgeKeysByBucket = new Map<
    string,
    Array<{ uid: string; badgeId: string }>
  >();
  const engagementUsageByKey = new Map<string, { points: number; lastAtMs: number }>();
  const uniqueViewerPeriods = new Set<string>();
  const roomSupportersByRoomId = new Map<string, Map<string, number>>();
  const processedFollowKeys = new Set<string>();
  const processedPkOutcomeIds = new Set<string>();
  let hasActivePlatformEvent = false;
  let lastHydratedMs = 0;
  let leaderboardSequence = 0;

  const sseSubscribers = new Map<string, SseSubscriber>();
  const pendingBroadcastScopes = new Map<
    string,
    {
      category: RankingCategory;
      period: RankingPeriod;
      scopeId: string;
      roomId: string;
      regionId: string;
    }
  >();
  let broadcastTimer: ReturnType<typeof setTimeout> | null = null;

  const enableDiskPersistence = customDeps?.enableDiskPersistence ?? !customDeps;
  const diskStateFilePath = path.resolve(process.cwd(), '.hiraya-data', 'ranking-state.json');

  // Write queue mutex to guarantee deterministic concurrent gift & reversal processing
  let writeQueue: Promise<unknown> = Promise.resolve();
  function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const next = writeQueue.then(task, task);
    writeQueue = next.catch(() => {});
    return next;
  }

  function serializeBucketForDisk(bucket: InternalBucketState) {
    return {
      category: bucket.category,
      period: bucket.period,
      scopeId: bucket.scopeId,
      regionId: bucket.regionId,
      roomId: bucket.roomId,
      periodDocId: bucket.periodDocId,
      periodKey: bucket.periodKey,
      periodLabel: bucket.periodLabel,
      startsAtMs: bucket.startsAtMs,
      endsAtMs: bucket.endsAtMs,
      status: bucket.status,
      updatedAtIso: bucket.updatedAtIso,
      entries: Array.from(bucket.entries.entries()),
    };
  }

  function persistStateToDiskSync(): void {
    if (!enableDiskPersistence) return;
    try {
      const dir = path.dirname(diskStateFilePath);
      fs.mkdirSync(dir, { recursive: true });
      const payload = {
        version: 2,
        savedAtIso: new Date().toISOString(),
        leaderboardSequence,
        rulesConfig,
        processedContribKeys: Array.from(processedContribKeys).slice(-15000),
        reversedTxIds: Array.from(reversedTxIds),
        appliedGiftLedgerByTxId: Array.from(appliedGiftLedgerByTxId.entries()).slice(-5000),
        auditLogs: auditLogs.slice(0, 500),
        snapshotsById: Array.from(snapshotsById.entries()),
        userBadgesByUid: Array.from(userBadgesByUid.entries()).map(([u, m]) => [
          u,
          Array.from(m.entries()),
        ]),
        liveBadgeKeysByBucket: Array.from(liveBadgeKeysByBucket.entries()),
        roomSupportersByRoomId: Array.from(roomSupportersByRoomId.entries()).map(([r, m]) => [
          r,
          Array.from(m.entries()),
        ]),
        memberByUid: Array.from(memberByUid.entries()),
        roomById: Array.from(roomById.entries()),
        activeBuckets: Array.from(activeBuckets.entries()).map(([k, b]) => [
          k,
          serializeBucketForDisk(b),
        ]),
        historicalBuckets: Array.from(historicalBuckets.entries())
          .slice(-300)
          .map(([k, b]) => [k, serializeBucketForDisk(b)]),
      };
      const tmpPath = `${diskStateFilePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf8');
      fs.renameSync(tmpPath, diskStateFilePath);
    } catch {
      // Non-fatal fallback if filesystem is read-only
    }
  }

  function nowMs(): number {
    return deps.nowFn ? deps.nowFn() : Date.now();
  }

  function bumpSequence(): number {
    leaderboardSequence += 1;
    return leaderboardSequence;
  }

  function makeBucketKey(
    category: RankingCategory,
    period: RankingPeriod,
    scopeId: string
  ): string {
    return `${category}__${period}__${scopeId}`;
  }

  function makePeriodDocId(
    category: RankingCategory,
    period: RankingPeriod,
    scopeId: string,
    periodKey: string
  ): string {
    return sanitizeScopeSegment(
      `${category}__${period}__${scopeId}__${periodKey}`,
      'period'
    );
  }

  function makeSnapshotId(
    category: RankingCategory,
    period: RankingPeriod,
    scopeId: string,
    periodKey: string
  ): string {
    return sanitizeScopeSegment(
      `snap__${category}__${period}__${scopeId}__${periodKey}`,
      'snap'
    );
  }

  function resolveRoomRegion(
    roomMeta?: LiveRoomSummary,
    hostProfile?: MemberDirectorySummary
  ): string {
    const raw =
      roomMeta?.regionId ||
      inferRegionFromLocation(
        hostProfile?.city,
        hostProfile?.country,
        roomMeta?.category
      );
    const clean = String(raw || '').toLowerCase();
    if (['ncr', 'luzon', 'visayas', 'mindanao', 'ph_all'].includes(clean)) {
      return clean;
    }
    return 'ph_all';
  }

  function resolveScopeForQuery(
    category: RankingCategory,
    roomId?: string,
    regionId?: string
  ): { scopeId: string; regionId: string; roomId: string } {
    if (category !== 'region_room') {
      return { scopeId: 'global', regionId: 'global', roomId: '' };
    }
    const rawRegion = String(regionId || 'room').trim().toLowerCase();
    const cleanRegion = sanitizeScopeSegment(
      rawRegion === 'global' ? 'ph_all' : rawRegion,
      'room'
    ).toLowerCase();
    const cleanRoom = roomId ? sanitizeScopeSegment(roomId, '') : '';
    if (
      cleanRegion === 'room' ||
      !rulesConfig.regionRoomWeights.allowRegionalAggregation
    ) {
      return {
        scopeId: cleanRoom ? `room_${cleanRoom}` : 'region_ph_all',
        regionId: cleanRoom ? 'room' : 'ph_all',
        roomId: cleanRoom,
      };
    }
    return {
      scopeId: `region_${cleanRegion}`,
      regionId: cleanRegion,
      roomId: cleanRoom,
    };
  }

  function sortBucketEntries(bucket: InternalBucketState): InternalEntryAccumulator[] {
    const list = Array.from(bucket.entries.values()).filter((e) => e.score > 0);
    list.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.beansEarned !== a.beansEarned) return b.beansEarned - a.beansEarned;
      if (b.giftContributionDiamonds !== a.giftContributionDiamonds) {
        return b.giftContributionDiamonds - a.giftContributionDiamonds;
      }
      if (a.updatedAtIso !== b.updatedAtIso) {
        return a.updatedAtIso.localeCompare(b.updatedAtIso);
      }
      return a.uid.localeCompare(b.uid);
    });
    return list;
  }

  function recomputeRanksAndMovement(
    bucket: InternalBucketState,
    preservePrevious: boolean
  ): InternalEntryAccumulator[] {
    const previousRankByUid = new Map<string, number>();
    if (preservePrevious) {
      for (const entry of bucket.entries.values()) {
        if (entry.rank > 0) {
          previousRankByUid.set(entry.uid, entry.rank);
        }
      }
    }

    const sorted = sortBucketEntries(bucket);
    sorted.forEach((entry, index) => {
      const nextRank = index + 1;
      const prevRank = preservePrevious
        ? (previousRankByUid.get(entry.uid) ?? null)
        : null;
      entry.previousRank = prevRank;
      entry.rank = nextRank;
      if (prevRank === null) {
        entry.movement = 'new';
        entry.rankDelta = 0;
      } else if (nextRank < prevRank) {
        entry.movement = 'up';
        entry.rankDelta = prevRank - nextRank;
      } else if (nextRank > prevRank) {
        entry.movement = 'down';
        entry.rankDelta = prevRank - nextRank;
      } else {
        entry.movement = 'same';
        entry.rankDelta = 0;
      }
    });

    // Evict previous live (non-permanent) badges for this bucket before assigning current Top 3
    const prevLiveEntries = liveBadgeKeysByBucket.get(bucket.periodDocId);
    if (prevLiveEntries) {
      for (const prev of prevLiveEntries) {
        const badgeMap = userBadgesByUid.get(prev.uid);
        if (!badgeMap) continue;
        const existingBadge = badgeMap.get(prev.badgeId);
        if (existingBadge && !existingBadge.isPermanent) {
          badgeMap.delete(prev.badgeId);
          if (badgeMap.size === 0) {
            userBadgesByUid.delete(prev.uid);
          }
        }
      }
      liveBadgeKeysByBucket.delete(bucket.periodDocId);
    }

    // Update live Top 3 badges only for active competitive scopes (never isolated single-room scopes)
    if (bucket.status === 'active' && !bucket.scopeId.startsWith('room_')) {
      const nextLiveEntries: Array<{ uid: string; badgeId: string }> = [];
      for (const entry of sorted.slice(0, 3)) {
        const badgeOwnerUid =
          entry.entryType === 'room' ? entry.hostUid || entry.uid : entry.uid;
        if (!badgeOwnerUid) continue;
        const badges = buildBadgesForRankEntry({
          rank: entry.rank,
          score: entry.score,
          category: bucket.category,
          period: bucket.period,
          periodKey: bucket.periodKey,
          scopeId: bucket.scopeId,
          endsAtMs: bucket.endsAtMs,
          awardedAtIso: entry.updatedAtIso,
          isPermanent: false,
        });
        if (badges.length > 0) {
          let map = userBadgesByUid.get(badgeOwnerUid);
          if (!map) {
            map = new Map<string, RankingBadgeSummary>();
            userBadgesByUid.set(badgeOwnerUid, map);
          }
          for (const badge of badges) {
            const id = `${bucket.category}_${bucket.period}_${bucket.scopeId}_${bucket.periodKey}_${badge.badgeKey}`;
            const existing = map.get(id);
            if (!existing || !existing.isPermanent) {
              map.set(id, badge);
              nextLiveEntries.push({ uid: badgeOwnerUid, badgeId: id });
            }
          }
        }
      }
      if (nextLiveEntries.length > 0) {
        liveBadgeKeysByBucket.set(bucket.periodDocId, nextLiveEntries);
      }
    }

    return sorted;
  }

  function toPublicEntry(
    bucket: InternalBucketState,
    acc: InternalEntryAccumulator,
    referenceNowMs: number
  ): RankingEntryItem {
    const isRoom = bucket.category === 'region_room' || acc.entryType === 'room';
    const roomMeta = isRoom ? roomById.get(acc.roomId || acc.uid) : undefined;
    const hostUid = isRoom ? roomMeta?.hostUid || acc.hostUid : acc.uid;
    const profile = memberByUid.get(hostUid || acc.uid);
    const liveRoom = isRoom
      ? roomMeta
      : activeRoomByHostUid.get(acc.uid);
    const fallbackRoom = isRoom
      ? roomMeta
      : liveRoom || (acc.roomId ? roomById.get(acc.roomId) : undefined);

    const hostName =
      roomMeta?.hostName || profile?.displayName || acc.hostName || 'HIRAYA Host';
    const roomName =
      roomMeta?.title || acc.roomName || `${hostName}'s Room`;
    const roomThumbnail =
      roomMeta?.hostAvatar ||
      profile?.avatarUrl ||
      acc.roomThumbnail ||
      acc.avatarUrl ||
      '/hiraya-emblem.svg';

    const cachedName =
      acc.displayName &&
      acc.displayName !== 'HIRAYA Host' &&
      acc.displayName !== 'HIRAYA Supporter'
        ? acc.displayName
        : '';
    const cachedAvatar =
      acc.avatarUrl && acc.avatarUrl !== '/hiraya-emblem.svg' ? acc.avatarUrl : '';

    const displayName = isRoom
      ? roomName
      : profile?.displayName ||
        fallbackRoom?.hostName ||
        cachedName ||
        (bucket.category === 'popularity' ? 'HIRAYA Host' : 'HIRAYA Supporter');
    const username = profile?.username || acc.username || 'member';
    const avatarUrl = isRoom
      ? roomThumbnail
      : profile?.avatarUrl ||
        fallbackRoom?.hostAvatar ||
        cachedAvatar ||
        '/hiraya-emblem.svg';
    const userLevel = profile?.userLevel ?? acc.userLevel ?? 1;
    const vipLevel = profile?.vipLevel ?? acc.vipLevel ?? 0;

    const badgeTargetUid = isRoom ? hostUid || acc.uid : acc.uid;
    const badges = getActiveBadgesForUidInternal(badgeTargetUid, referenceNowMs).filter(
      (b) =>
        b.category === bucket.category &&
        b.period === bucket.period &&
        b.periodKey === bucket.periodKey
    );

    const periodBadges =
      badges.length > 0
        ? badges
        : bucket.scopeId.startsWith('room_')
          ? []
          : buildBadgesForRankEntry({
              rank: acc.rank,
              score: acc.score,
              category: bucket.category,
              period: bucket.period,
              periodKey: bucket.periodKey,
              scopeId: bucket.scopeId,
              endsAtMs: bucket.endsAtMs,
              awardedAtIso: acc.updatedAtIso,
              isPermanent: false,
            });

    const effectiveRegionId = isRoom
      ? resolveRoomRegion(roomMeta, profile) || acc.regionId
      : bucket.regionId;
    const regionLabel = isRoom
      ? getRegionDisplayLabel(effectiveRegionId, rulesConfig.regions)
      : undefined;

    return {
      id: `${bucket.periodDocId}_${acc.uid}`,
      periodDocId: bucket.periodDocId,
      category: bucket.category,
      period: bucket.period,
      periodKey: bucket.periodKey,
      scopeId: bucket.scopeId,
      regionId: isRoom ? effectiveRegionId : bucket.regionId,
      roomId: acc.roomId || bucket.roomId,
      entryType: isRoom ? 'room' : 'user',
      uid: acc.uid,
      username,
      displayName,
      avatarUrl,
      ...(isRoom
        ? {
            roomName,
            roomThumbnail,
            hostUid,
            hostName,
            regionLabel,
            beansEarned: acc.beansEarned,
            activeViewers: acc.activeViewers,
            pkWins: acc.pkWins,
          }
        : bucket.category === 'popularity'
          ? {
              beansEarned: acc.beansEarned,
              followersGained: acc.followersGained,
              pkPoints: acc.pkPoints,
            }
          : {}),
      ...(acc.uniqueViewers > 0 ? { uniqueViewers: acc.uniqueViewers } : {}),
      userLevel,
      vipLevel,
      supporterTier: getSupporterTierLabel(
        Math.max(acc.giftContributionDiamonds, acc.score),
        userLevel,
        vipLevel
      ),
      score: acc.score,
      giftContributionDiamonds: acc.giftContributionDiamonds,
      giftCount: acc.giftCount,
      engagementScore: acc.engagementScore,
      eventBonusScore: acc.eventBonusScore,
      rank: acc.rank,
      previousRank: acc.previousRank,
      movement: acc.movement,
      rankDelta: acc.rankDelta,
      isLive: Boolean(liveRoom && liveRoom.isActive),
      activeRoomId: liveRoom && liveRoom.isActive ? liveRoom.id : '',
      badges: periodBadges,
      updatedAtIso: acc.updatedAtIso,
    };
  }

  function getActiveBadgesForUidInternal(
    uid: string,
    referenceNowMs: number
  ): RankingBadgeSummary[] {
    const map = userBadgesByUid.get(uid);
    if (!map) return [];
    const active: RankingBadgeSummary[] = [];
    for (const [key, badge] of map.entries()) {
      if (
        !badge.isPermanent &&
        badge.expiresAtMs > 0 &&
        referenceNowMs > badge.expiresAtMs
      ) {
        map.delete(key);
        continue;
      }
      active.push(badge);
    }
    return active.sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return b.awardedAtIso.localeCompare(a.awardedAtIso);
    });
  }

  function buildSnapshotFromBucket(
    bucket: InternalBucketState,
    finalizedIso: string,
    awardBadges: boolean
  ): RankingSnapshotRecord {
    const sorted = recomputeRanksAndMovement(bucket, true);
    const snapshotId = makeSnapshotId(
      bucket.category,
      bucket.period,
      bucket.scopeId,
      bucket.periodKey
    );
    const totalScore = sorted.reduce((sum, item) => sum + item.score, 0);
    const isRoomBucket = bucket.category === 'region_room';

    const winners: RankingSnapshotWinner[] = sorted.slice(0, 3).map((item) => {
      const roomMeta = isRoomBucket ? roomById.get(item.roomId || item.uid) : undefined;
      const hostUid = isRoomBucket ? roomMeta?.hostUid || item.hostUid : item.uid;
      const profile = memberByUid.get(hostUid || item.uid);
      const liveRoom = isRoomBucket ? roomMeta : activeRoomByHostUid.get(item.uid);
      const badgeMeta = getRankBadgeMeta(item.rank, bucket.period);
      const userLevel = profile?.userLevel ?? item.userLevel ?? 1;
      const vipLevel = profile?.vipLevel ?? item.vipLevel ?? 0;

      if (
        awardBadges &&
        !bucket.scopeId.startsWith('room_') &&
        item.rank <= 3 &&
        item.score > 0 &&
        hostUid
      ) {
        const histBadges = buildBadgesForRankEntry({
          rank: item.rank,
          score: item.score,
          category: bucket.category,
          period: bucket.period,
          periodKey: bucket.periodKey,
          scopeId: bucket.scopeId,
          endsAtMs: bucket.endsAtMs + 30 * 86_400_000,
          awardedAtIso: finalizedIso,
          isPermanent: item.rank === 1,
        });
        let badgeMap = userBadgesByUid.get(hostUid);
        if (!badgeMap) {
          badgeMap = new Map<string, RankingBadgeSummary>();
          userBadgesByUid.set(hostUid, badgeMap);
        }
        for (const b of histBadges) {
          const badgeDocId = sanitizeScopeSegment(
            `hist_${bucket.category}_${bucket.period}_${bucket.periodKey}_${hostUid}_${b.badgeKey}`,
            'badge'
          );
          badgeMap.set(badgeDocId, b);
          void deps
            .upsertDoc(`rankingBadges/${badgeDocId}`, {
              id: badgeDocId,
              uid: hostUid,
              badgeKey: b.badgeKey,
              label: b.label,
              category: b.category,
              period: b.period,
              periodKey: b.periodKey,
              scopeId: b.scopeId,
              rank: b.rank,
              isPermanent: b.isPermanent,
              expiresAtMs: b.expiresAtMs,
              awardedAtIso: b.awardedAtIso,
            })
            .catch(() => {});
        }
      }

      const fallbackRoom = isRoomBucket
        ? roomMeta
        : liveRoom || (item.roomId ? roomById.get(item.roomId) : undefined);
      const cachedSnapName =
        item.displayName &&
        item.displayName !== 'HIRAYA Host' &&
        item.displayName !== 'HIRAYA Supporter'
          ? item.displayName
          : '';
      const cachedSnapAvatar =
        item.avatarUrl && item.avatarUrl !== '/hiraya-emblem.svg'
          ? item.avatarUrl
          : '';
      const displayName = isRoomBucket
        ? roomMeta?.title || item.roomName || item.displayName
        : profile?.displayName ||
          fallbackRoom?.hostName ||
          cachedSnapName ||
          'HIRAYA Supporter';
      const avatarUrl = isRoomBucket
        ? roomMeta?.hostAvatar || profile?.avatarUrl || item.avatarUrl || '/hiraya-emblem.svg'
        : profile?.avatarUrl ||
          fallbackRoom?.hostAvatar ||
          cachedSnapAvatar ||
          '/hiraya-emblem.svg';

      return {
        rank: item.rank,
        entryType: isRoomBucket ? 'room' : 'user',
        uid: item.uid,
        ...(isRoomBucket
          ? {
              roomId: item.roomId || item.uid,
              roomName: roomMeta?.title || item.roomName,
              hostName: roomMeta?.hostName || profile?.displayName || item.hostName,
              regionLabel:
                item.regionLabel ||
                getRegionDisplayLabel(
                  resolveRoomRegion(roomMeta, profile),
                  rulesConfig.regions
                ),
              beansEarned: item.beansEarned,
            }
          : {}),
        username: profile?.username || item.username || 'member',
        displayName,
        avatarUrl,
        userLevel,
        vipLevel,
        supporterTier: getSupporterTierLabel(
          Math.max(item.giftContributionDiamonds, item.score),
          userLevel,
          vipLevel
        ),
        score: item.score,
        giftContributionDiamonds: item.giftContributionDiamonds,
        winnerBadgeKey:
          badgeMeta?.periodBadgeKey || badgeMeta?.rankBadgeKey || `top_${item.rank}`,
        winnerBadgeLabel:
          badgeMeta?.periodBadgeLabel || badgeMeta?.rankBadgeLabel || `Rank ${item.rank}`,
        isLiveNow: Boolean(liveRoom && liveRoom.isActive),
        activeRoomId: liveRoom && liveRoom.isActive ? liveRoom.id : '',
      };
    });

    return {
      id: snapshotId,
      periodDocId: bucket.periodDocId,
      category: bucket.category,
      period: bucket.period,
      periodKey: bucket.periodKey,
      periodLabel: bucket.periodLabel,
      scopeId: bucket.scopeId,
      regionId: bucket.regionId,
      startsAtMs: bucket.startsAtMs,
      endsAtMs: bucket.endsAtMs,
      winners,
      totalParticipants: sorted.length,
      totalScore,
      finalizedAtIso: finalizedIso,
    };
  }

  async function persistBucketSnapshotToFirestore(
    snapshot: RankingSnapshotRecord,
    periodDoc: InternalBucketState
  ): Promise<void> {
    await Promise.allSettled([
      deps.upsertDoc(`rankingPeriods/${periodDoc.periodDocId}`, {
        id: periodDoc.periodDocId,
        category: periodDoc.category,
        period: periodDoc.period,
        periodKey: periodDoc.periodKey,
        scopeId: periodDoc.scopeId,
        regionId: periodDoc.regionId,
        startsAtMs: periodDoc.startsAtMs,
        endsAtMs: periodDoc.endsAtMs,
        status: 'finalized',
        finalizedAtIso: snapshot.finalizedAtIso,
        updatedAtIso: snapshot.finalizedAtIso,
      }),
      deps.upsertDoc(`rankingSnapshots/${snapshot.id}`, { ...snapshot }),
    ]);
  }

  async function finalizeBucketIfNeeded(
    bucket: InternalBucketState,
    referenceNowMs: number
  ): Promise<RankingSnapshotRecord | null> {
    if (bucket.status === 'finalized' || referenceNowMs < bucket.endsAtMs) {
      return null;
    }

    const finalizedIso = new Date(referenceNowMs).toISOString();
    bucket.status = 'finalized';
    bucket.updatedAtIso = finalizedIso;
    historicalBuckets.set(bucket.periodDocId, bucket);

    const snapshotId = makeSnapshotId(
      bucket.category,
      bucket.period,
      bucket.scopeId,
      bucket.periodKey
    );

    // Immutability guarantee: NEVER overwrite an existing historical snapshot on normal finalization
    if (snapshotsById.has(snapshotId)) {
      return snapshotsById.get(snapshotId) || null;
    }

    const snapshot = buildSnapshotFromBucket(bucket, finalizedIso, true);
    if (snapshot.winners.length > 0) {
      snapshotsById.set(snapshotId, snapshot);
      await persistBucketSnapshotToFirestore(snapshot, bucket).catch(() => {});
    }
    persistStateToDiskSync();

    return snapshot;
  }

  function getOrCreateBucketForTimestamp(
    category: RankingCategory,
    period: RankingPeriod,
    scopeId: string,
    regionId: string,
    roomId: string,
    eventTimestampMs: number,
    referenceNowMs: number
  ): InternalBucketState {
    const window = getAuthoritativeManilaWindow(period, eventTimestampMs);
    const activeKey = makeBucketKey(category, period, scopeId);
    const isCurrentWindow =
      referenceNowMs >= window.startsAtMs && referenceNowMs < window.endsAtMs;

    if (isCurrentWindow) {
      const existing = activeBuckets.get(activeKey);
      if (existing && existing.periodKey === window.periodKey) {
        return existing;
      }
      if (existing && existing.endsAtMs <= referenceNowMs) {
        void finalizeBucketIfNeeded(existing, referenceNowMs);
      }
      const created: InternalBucketState = {
        category,
        period,
        scopeId,
        regionId,
        roomId,
        periodDocId: makePeriodDocId(category, period, scopeId, window.periodKey),
        periodKey: window.periodKey,
        periodLabel: window.periodLabel,
        startsAtMs: window.startsAtMs,
        endsAtMs: window.endsAtMs,
        status: 'active',
        entries: new Map(),
        updatedAtIso: new Date(referenceNowMs).toISOString(),
      };
      activeBuckets.set(activeKey, created);
      return created;
    }

    const histKey = makePeriodDocId(category, period, scopeId, window.periodKey);
    let hist = historicalBuckets.get(histKey);
    if (!hist) {
      hist = {
        category,
        period,
        scopeId,
        regionId,
        roomId,
        periodDocId: histKey,
        periodKey: window.periodKey,
        periodLabel: window.periodLabel,
        startsAtMs: window.startsAtMs,
        endsAtMs: window.endsAtMs,
        status: 'active',
        entries: new Map(),
        updatedAtIso: new Date(eventTimestampMs).toISOString(),
      };
      historicalBuckets.set(histKey, hist);
    }
    return hist;
  }

  async function finalizeExpiredPeriodsInternal(
    referenceNowMs = nowMs()
  ): Promise<number> {
    let finalizedCount = 0;

    for (const [activeKey, bucket] of Array.from(activeBuckets.entries())) {
      if (referenceNowMs >= bucket.endsAtMs) {
        const snap = await finalizeBucketIfNeeded(bucket, referenceNowMs);
        if (snap) finalizedCount += 1;

        const nextWindow = getAuthoritativeManilaWindow(bucket.period, referenceNowMs);
        const freshBucket: InternalBucketState = {
          category: bucket.category,
          period: bucket.period,
          scopeId: bucket.scopeId,
          regionId: bucket.regionId,
          roomId: bucket.roomId,
          periodDocId: makePeriodDocId(
            bucket.category,
            bucket.period,
            bucket.scopeId,
            nextWindow.periodKey
          ),
          periodKey: nextWindow.periodKey,
          periodLabel: nextWindow.periodLabel,
          startsAtMs: nextWindow.startsAtMs,
          endsAtMs: nextWindow.endsAtMs,
          status: 'active',
          entries: new Map(),
          updatedAtIso: new Date(referenceNowMs).toISOString(),
        };
        activeBuckets.set(activeKey, freshBucket);
        bumpSequence();
        scheduleBroadcast({
          category: bucket.category,
          period: bucket.period,
          scopeId: bucket.scopeId,
          roomId: bucket.roomId,
          regionId: bucket.regionId,
        });
      }
    }

    for (const bucket of historicalBuckets.values()) {
      if (bucket.status !== 'finalized' && referenceNowMs >= bucket.endsAtMs) {
        const snap = await finalizeBucketIfNeeded(bucket, referenceNowMs);
        if (snap) finalizedCount += 1;
      }
    }

    return finalizedCount;
  }

  function scheduleBroadcast(scope: {
    category: RankingCategory;
    period: RankingPeriod;
    scopeId: string;
    roomId: string;
    regionId: string;
  }) {
    if (sseSubscribers.size === 0) return;
    const key = makeBucketKey(scope.category, scope.period, scope.scopeId);
    pendingBroadcastScopes.set(key, scope);
    if (broadcastTimer) return;
    broadcastTimer = setTimeout(() => {
      broadcastTimer = null;
      const scopes = Array.from(pendingBroadcastScopes.values());
      pendingBroadcastScopes.clear();
      for (const s of scopes) {
        for (const sub of sseSubscribers.values()) {
          if (
            sub.category === s.category &&
            sub.period === s.period &&
            sub.scopeId === s.scopeId
          ) {
            try {
              const payload = buildLeaderboardResponseSync({
                category: sub.category,
                period: sub.period,
                roomId: sub.roomId,
                regionId: sub.regionId,
                viewerUid: sub.uid,
              });
              sub.send('leaderboard_update', payload);
            } catch {
              // Ignore disconnected SSE stream
            }
          }
        }
      }
    }, 180);
    if (typeof broadcastTimer.unref === 'function') {
      broadcastTimer.unref();
    }
  }

  function applyVerifiedGiftToBuckets(
    tx: VerifiedGiftDoc,
    referenceNowMs: number
  ): { appliedCount: number; alreadyProcessed: boolean } {
    if (!tx.id || !tx.senderUid || !tx.receiverUid) {
      return { appliedCount: 0, alreadyProcessed: false };
    }
    if (reversedTxIds.has(tx.id)) {
      return { appliedCount: 0, alreadyProcessed: true };
    }
    if (tx.senderUid === tx.receiverUid) {
      return { appliedCount: 0, alreadyProcessed: false };
    }
    if (tx.status && REJECTED_TX_STATUSES.has(tx.status.toLowerCase())) {
      return { appliedCount: 0, alreadyProcessed: false };
    }
    if (tx.txType && REJECTED_TX_TYPES.has(tx.txType.toLowerCase())) {
      return { appliedCount: 0, alreadyProcessed: false };
    }

    const diamondCost = Math.max(0, Math.round(Number(tx.diamondCost || 0)));
    if (diamondCost <= 0) {
      return { appliedCount: 0, alreadyProcessed: false };
    }

    const rawShare = Math.round(Number(tx.creatorShare ?? 0));
    const beansEarned =
      rawShare > 0
        ? Math.min(diamondCost, rawShare)
        : Math.max(1, Math.round(diamondCost * 0.7));

    const txMs = Date.parse(tx.createdAtIso || '') || referenceNowMs;
    const senderProfile = memberByUid.get(tx.senderUid);
    const roomMeta = tx.roomId ? roomById.get(tx.roomId) : undefined;
    const hostUid = roomMeta?.hostUid || tx.receiverUid;
    const hostProfile = memberByUid.get(hostUid);
    const derivedRegion = resolveRoomRegion(roomMeta, hostProfile);

    let appliedCount = 0;
    let duplicateHits = 0;
    const ledgerItems: AppliedGiftLedgerItem[] = [];

    const targets: Array<{
      category: RankingCategory;
      entryType: 'room' | 'user';
      entryKey: string;
      scopeId: string;
      regionId: string;
      roomId: string;
      points: number;
      beans: number;
      eventBonus: number;
    }> = [];

    // 1. Region Room Rank — ranks livestream rooms by qualifying Beans earned
    if (tx.roomId) {
      const cleanRoom = sanitizeScopeSegment(tx.roomId, 'room');
      const roomPoints = Math.max(
        1,
        Math.round(
          beansEarned * (rulesConfig.regionRoomWeights.creatorShareMultiplier ?? 1) +
            diamondCost * (rulesConfig.regionRoomWeights.giftDiamondMultiplier ?? 0)
        )
      );

      targets.push({
        category: 'region_room',
        entryType: 'room',
        entryKey: cleanRoom,
        scopeId: `room_${cleanRoom}`,
        regionId: 'room',
        roomId: cleanRoom,
        points: roomPoints,
        beans: beansEarned,
        eventBonus: 0,
      });

      if (rulesConfig.regionRoomWeights.allowRegionalAggregation) {
        const regList = new Set<string>(['ph_all']);
        if (['ncr', 'luzon', 'visayas', 'mindanao'].includes(derivedRegion)) {
          regList.add(derivedRegion);
        }
        for (const reg of regList) {
          targets.push({
            category: 'region_room',
            entryType: 'room',
            entryKey: cleanRoom,
            scopeId: `region_${reg}`,
            regionId: reg,
            roomId: cleanRoom,
            points: roomPoints,
            beans: beansEarned,
            eventBonus: 0,
          });
        }
      }
    }

    // 2. Popularity Rank — ranks hosts/creators strictly by total Beans received in active bucket
    targets.push({
      category: 'popularity',
      entryType: 'user',
      entryKey: tx.receiverUid,
      scopeId: 'global',
      regionId: 'global',
      roomId: tx.roomId || '',
      points: beansEarned,
      beans: beansEarned,
      eventBonus: 0,
    });

    // 3. Rich Rank — ranks viewers strictly by verified Coins/Diamonds spent
    targets.push({
      category: 'rich',
      entryType: 'user',
      entryKey: tx.senderUid,
      scopeId: 'global',
      regionId: 'global',
      roomId: tx.roomId || '',
      points: Math.max(
        1,
        Math.round(diamondCost * rulesConfig.richWeights.verifiedGiftDiamondWeight)
      ),
      beans: 0,
      eventBonus: 0,
    });

    // Track per-room Top Supporters (verified gift diamonds spent per sender in room)
    if (tx.roomId && !processedContribKeys.has(`room_supporters__${tx.id}`)) {
      processedContribKeys.add(`room_supporters__${tx.id}`);
      let supMap = roomSupportersByRoomId.get(tx.roomId);
      if (!supMap) {
        supMap = new Map<string, number>();
        roomSupportersByRoomId.set(tx.roomId, supMap);
      }
      supMap.set(tx.senderUid, (supMap.get(tx.senderUid) ?? 0) + diamondCost);
    }

    for (const target of targets) {
      const targetPeriods: RankingPeriod[] =
        target.category === 'rich'
          ? ['daily', 'weekly', 'all_time']
          : ['hourly', 'daily', 'weekly'];
      for (const period of targetPeriods) {
        const window = getAuthoritativeManilaWindow(period, txMs);
        const contribKey = `${target.category}__${period}__${target.scopeId}__${window.periodKey}__gift__${tx.id}`;
        if (processedContribKeys.has(contribKey)) {
          duplicateHits += 1;
          continue;
        }
        processedContribKeys.add(contribKey);
        appliedCount += 1;

        const bucket = getOrCreateBucketForTimestamp(
          target.category,
          period,
          target.scopeId,
          target.regionId,
          target.roomId,
          txMs,
          referenceNowMs
        );

        const isCurrentBucket =
          bucket.startsAtMs <= referenceNowMs && referenceNowMs < bucket.endsAtMs;
        const existing = bucket.entries.get(target.entryKey);
        const txIso = tx.createdAtIso || new Date(txMs).toISOString();

        if (existing) {
          existing.score += target.points;
          existing.beansEarned += target.beans;
          existing.giftContributionDiamonds += diamondCost;
          existing.giftCount += 1;
          existing.eventBonusScore += target.eventBonus;
          existing.updatedAtIso = txIso;

          if (target.entryType === 'room') {
            existing.roomName =
              roomMeta?.title || existing.roomName || `${tx.receiverName}'s Room`;
            existing.hostName =
              roomMeta?.hostName || hostProfile?.displayName || existing.hostName || tx.receiverName;
            existing.roomThumbnail =
              roomMeta?.hostAvatar || hostProfile?.avatarUrl || existing.roomThumbnail;
            existing.avatarUrl = existing.roomThumbnail;
            existing.displayName = existing.roomName;
            existing.regionId = derivedRegion;
            existing.regionLabel = getRegionDisplayLabel(
              derivedRegion,
              rulesConfig.regions
            );
          } else {
            const targetProfile =
              target.category === 'popularity'
                ? memberByUid.get(tx.receiverUid)
                : senderProfile;
            if (targetProfile) {
              existing.displayName = targetProfile.displayName;
              existing.username = targetProfile.username;
              existing.avatarUrl = targetProfile.avatarUrl;
              existing.userLevel = targetProfile.userLevel;
              existing.vipLevel = targetProfile.vipLevel;
            }
          }
        } else if (target.entryType === 'room') {
          const roomTitle = roomMeta?.title || `${tx.receiverName}'s Room`;
          const resolvedHostName =
            roomMeta?.hostName || hostProfile?.displayName || tx.receiverName || 'HIRAYA Host';
          const thumb =
            roomMeta?.hostAvatar || hostProfile?.avatarUrl || '/hiraya-emblem.svg';
          bucket.entries.set(target.entryKey, {
            entryType: 'room',
            uid: target.entryKey,
            username: hostProfile?.username || 'host',
            displayName: roomTitle,
            avatarUrl: thumb,
            roomId: target.roomId,
            roomName: roomTitle,
            roomThumbnail: thumb,
            hostUid,
            hostName: resolvedHostName,
            regionId: derivedRegion,
            regionLabel: getRegionDisplayLabel(derivedRegion, rulesConfig.regions),
            userLevel: hostProfile?.userLevel ?? 1,
            vipLevel: hostProfile?.vipLevel ?? 0,
            score: target.points,
            beansEarned: target.beans,
            uniqueViewers: 0,
            activeViewers: 0,
            viewerBonusScore: 0,
            pkWins: 0,
            followersGained: 0,
            pkPoints: 0,
            giftContributionDiamonds: diamondCost,
            giftCount: 1,
            engagementScore: 0,
            eventBonusScore: 0,
            previousRank: null,
            rank: 0,
            movement: 'new',
            rankDelta: 0,
            updatedAtIso: txIso,
          });
        } else {
          const isHostPop = target.category === 'popularity';
          const userProfile = isHostPop
            ? memberByUid.get(tx.receiverUid)
            : senderProfile;
          const fallbackName = isHostPop
            ? tx.receiverName || 'HIRAYA Host'
            : tx.senderName || 'HIRAYA Supporter';
          bucket.entries.set(target.entryKey, {
            entryType: 'user',
            uid: target.entryKey,
            username: userProfile?.username || (isHostPop ? 'host' : 'member'),
            displayName: userProfile?.displayName || fallbackName,
            avatarUrl: userProfile?.avatarUrl || '/hiraya-emblem.svg',
            roomId: target.roomId,
            roomName: '',
            roomThumbnail: '',
            hostUid: '',
            hostName: '',
            regionId: target.regionId,
            regionLabel: '',
            userLevel: userProfile?.userLevel ?? 1,
            vipLevel: userProfile?.vipLevel ?? 0,
            score: target.points,
            beansEarned: target.beans,
            uniqueViewers: 0,
            activeViewers: 0,
            viewerBonusScore: 0,
            pkWins: 0,
            followersGained: 0,
            pkPoints: 0,
            giftContributionDiamonds: diamondCost,
            giftCount: 1,
            engagementScore: 0,
            eventBonusScore: target.eventBonus,
            previousRank: null,
            rank: 0,
            movement: 'new',
            rankDelta: 0,
            updatedAtIso: txIso,
          });
        }

        ledgerItems.push({
          category: target.category,
          period,
          scopeId: target.scopeId,
          regionId: target.regionId,
          roomId: target.roomId,
          periodKey: bucket.periodKey,
          periodDocId: bucket.periodDocId,
          isActiveBucket: isCurrentBucket,
          activeBucketKey: makeBucketKey(target.category, period, target.scopeId),
          entryKey: target.entryKey,
          points: target.points,
          diamonds: diamondCost,
          beans: target.beans,
          eventBonus: target.eventBonus,
        });

        bucket.updatedAtIso = new Date(referenceNowMs).toISOString();
        recomputeRanksAndMovement(bucket, isCurrentBucket);

        if (isCurrentBucket) {
          scheduleBroadcast({
            category: target.category,
            period,
            scopeId: target.scopeId,
            roomId: target.roomId,
            regionId: target.regionId,
          });
        }

        const contribDocId = sanitizeScopeSegment(contribKey, 'contrib');
        const persistedAcc = bucket.entries.get(target.entryKey);
        const entryDocId = sanitizeScopeSegment(
          `${bucket.periodDocId}__${target.entryKey}`,
          'entry'
        );
        void Promise.allSettled([
          deps.upsertDoc(`rankingContributions/${contribDocId}`, {
            id: contribDocId,
            category: target.category,
            period,
            periodKey: bucket.periodKey,
            scopeId: target.scopeId,
            regionId: target.regionId,
            sourceType: 'gift',
            txId: tx.id,
            uid: target.entryKey,
            targetUid: tx.receiverUid,
            roomId: target.roomId,
            points: target.points,
            diamondValue: diamondCost,
            beansValue: target.beans,
            verified: true,
            createdAtIso: txIso,
          }),
          deps.upsertDoc(`rankingPeriods/${bucket.periodDocId}`, {
            id: bucket.periodDocId,
            category: bucket.category,
            period: bucket.period,
            periodKey: bucket.periodKey,
            periodLabel: bucket.periodLabel,
            scopeId: bucket.scopeId,
            regionId: bucket.regionId,
            startsAtMs: bucket.startsAtMs,
            endsAtMs: bucket.endsAtMs,
            status: bucket.status,
            updatedAtIso: bucket.updatedAtIso,
          }),
          persistedAcc
            ? deps.upsertDoc(`rankingEntries/${entryDocId}`, {
                id: entryDocId,
                periodDocId: bucket.periodDocId,
                category: bucket.category,
                period: bucket.period,
                periodKey: bucket.periodKey,
                scopeId: bucket.scopeId,
                regionId: persistedAcc.regionId || bucket.regionId,
                entryType: persistedAcc.entryType,
                uid: persistedAcc.uid,
                username: persistedAcc.username,
                displayName: persistedAcc.displayName,
                avatarUrl: persistedAcc.avatarUrl,
                roomId: persistedAcc.roomId,
                roomName: persistedAcc.roomName,
                roomThumbnail: persistedAcc.roomThumbnail,
                hostUid: persistedAcc.hostUid,
                hostName: persistedAcc.hostName,
                regionLabel: persistedAcc.regionLabel,
                userLevel: persistedAcc.userLevel,
                vipLevel: persistedAcc.vipLevel,
                score: persistedAcc.score,
                beansEarned: persistedAcc.beansEarned,
                giftContributionDiamonds: persistedAcc.giftContributionDiamonds,
                giftCount: persistedAcc.giftCount,
                rank: persistedAcc.rank,
                updatedAtIso: persistedAcc.updatedAtIso,
              })
            : Promise.resolve(false),
        ]);
      }
    }

    if (ledgerItems.length > 0) {
      appliedGiftLedgerByTxId.set(tx.id, ledgerItems);
      bumpSequence();
      persistStateToDiskSync();
    }

    return {
      appliedCount,
      alreadyProcessed: appliedCount === 0 && duplicateHits > 0,
    };
  }

  async function hydrateFromFirestoreInternal(
    bearerToken?: string,
    force = false
  ): Promise<void> {
    const currentNow = nowMs();
    if (!force && lastHydratedMs > 0 && currentNow - lastHydratedMs < 20_000) {
      return;
    }

    const token = await deps.getAuthToken(bearerToken);
    if (!token) return;

    lastHydratedMs = currentNow;

    const [
      memberDocs,
      roomDocs,
      giftDocs,
      eventDocs,
      snapshotDocs,
      persistedEntryDocs,
      persistedHourlyEntryDocs,
      savedRulesDoc,
      auditLogDocs,
      savedBadgeDocs,
    ] = await Promise.all([
      deps
        .queryCollection('memberDirectory', token, {
          limit: 500,
          whereEqual: { fieldPath: 'accountStatus', value: 'approved' },
        })
        .catch(() => []),
      deps.queryCollection('liveRooms', token, { limit: 150 }).catch(() => []),
      deps
        .queryCollection('giftTransactions', token, {
          orderByField: 'createdAtIso',
          direction: 'DESCENDING',
          limit: 1500,
        })
        .catch(() => []),
      deps.queryCollection('events', token, { limit: 50 }).catch(() => []),
      deps
        .queryCollection('rankingSnapshots', token, {
          orderByField: 'endsAtMs',
          direction: 'DESCENDING',
          limit: 120,
        })
        .catch(() => []),
      deps
        .queryCollection('rankingEntries', token, {
          orderByField: 'score',
          direction: 'DESCENDING',
          limit: 600,
        })
        .catch(() => []),
      deps
        .queryCollection('rankingEntries', token, {
          whereEqual: { fieldPath: 'period', value: 'hourly' },
          limit: 400,
        })
        .catch(() => []),
      deps.fetchDoc('rankingRulesConfig/default', token).catch(() => null),
      deps
        .queryCollection('rankingAuditLogs', token, {
          orderByField: 'createdAtIso',
          direction: 'DESCENDING',
          limit: 200,
        })
        .catch(() => []),
      deps
        .queryCollection('rankingBadges', token, {
          orderByField: 'awardedAtIso',
          direction: 'DESCENDING',
          limit: 300,
        })
        .catch(() => []),
    ]);

    if (savedRulesDoc) {
      const cfg = savedRulesDoc as Partial<RankingRulesConfig>;
      rulesConfig = {
        ...rulesConfig,
        ...(cfg.minQualifyingScore
          ? {
              minQualifyingScore: {
                ...rulesConfig.minQualifyingScore,
                ...cfg.minQualifyingScore,
              },
            }
          : {}),
        ...(cfg.regionRoomWeights
          ? {
              regionRoomWeights: {
                ...rulesConfig.regionRoomWeights,
                ...cfg.regionRoomWeights,
              },
            }
          : {}),
        ...(cfg.popularityWeights
          ? {
              popularityWeights: {
                ...rulesConfig.popularityWeights,
                ...cfg.popularityWeights,
              },
            }
          : {}),
        ...(cfg.richWeights
          ? { richWeights: { ...rulesConfig.richWeights, ...cfg.richWeights } }
          : {}),
        ...(Array.isArray(cfg.regions) && cfg.regions.length > 0
          ? { regions: cfg.regions }
          : {}),
        updatedAtIso:
          typeof cfg.updatedAtIso === 'string'
            ? cfg.updatedAtIso
            : rulesConfig.updatedAtIso,
      };
    }

    // Hydrate audit logs & reversed transaction IDs BEFORE replaying gift transactions
    const existingAuditIds = new Set(auditLogs.map((a) => a.id));
    for (const row of auditLogDocs) {
      const d = row.data;
      const logId = String(d.id || row.id);
      const txId = typeof d.txId === 'string' ? d.txId.trim() : '';
      const action = String(d.action || '');
      if (action === 'gift_reverse' && txId) {
        reversedTxIds.add(txId);
      }
      if (!existingAuditIds.has(logId)) {
        existingAuditIds.add(logId);
        auditLogs.push({
          id: logId,
          action:
            action === 'gift_reverse'
              ? 'gift_reverse'
              : 'score_adjust',
          category: parseCategory(d.category),
          period: parsePeriod(d.period),
          periodKey: String(d.periodKey || ''),
          scopeId: String(d.scopeId || 'global'),
          targetId: String(d.targetId || ''),
          ...(txId ? { txId } : {}),
          deltaScore: Number(d.deltaScore ?? 0),
          reason: String(d.reason || ''),
          actorUid: String(d.actorUid || ''),
          actorName: String(d.actorName || 'Admin'),
          createdAtIso: String(d.createdAtIso || ''),
        });
      }
    }
    auditLogs.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

    // Hydrate non-expired persisted historical badges (filtering out legacy single-room room_* badges)
    for (const row of savedBadgeDocs) {
      const d = row.data;
      const uid = String(d.uid || '').trim();
      const scopeId = String(d.scopeId || '').trim();
      const badgeId = String(d.id || row.id);
      if (!uid || !scopeId || scopeId.startsWith('room_')) continue;
      const isPermanent = Boolean(d.isPermanent);
      const expiresAtMs = Number(d.expiresAtMs ?? 0);
      if (!isPermanent && expiresAtMs > 0 && currentNow > expiresAtMs) continue;
      let badgeMap = userBadgesByUid.get(uid);
      if (!badgeMap) {
        badgeMap = new Map<string, RankingBadgeSummary>();
        userBadgesByUid.set(uid, badgeMap);
      }
      if (!badgeMap.has(badgeId)) {
        badgeMap.set(badgeId, {
          badgeKey: String(d.badgeKey || ''),
          label: String(d.label || ''),
          category: parseCategory(d.category),
          period: parsePeriod(d.period),
          periodKey: String(d.periodKey || ''),
          scopeId,
          rank: Math.max(1, Number(d.rank ?? 1) || 1),
          isPermanent,
          expiresAtMs,
          awardedAtIso: String(d.awardedAtIso || ''),
        });
      }
    }

    for (const row of memberDocs) {
      const d = row.data;
      const uid = String(d.uid || row.id);
      memberByUid.set(uid, {
        uid,
        username: String(d.username || 'member'),
        displayName: String(d.displayName || 'HIRAYA Member'),
        avatarUrl: String(d.profilePicture || '/hiraya-emblem.svg'),
        userLevel: Math.max(1, Number(d.userLevel ?? 1) || 1),
        vipLevel: Math.max(0, Number(d.vipLevel ?? 0) || 0),
        city: String(d.city || ''),
        country: String(d.country || 'Philippines'),
      });
    }

    for (const row of roomDocs) {
      const d = row.data;
      const id = String(d.id || row.id);
      const hostUid = String(d.hostUid || '');
      const category = String(d.category || '');
      const hostMember = memberByUid.get(hostUid);
      const summary: LiveRoomSummary = {
        id,
        title: String(d.title || 'Live Room'),
        hostUid,
        hostName: String(d.hostName || hostMember?.displayName || 'Host'),
        hostAvatar: String(d.hostAvatar || hostMember?.avatarUrl || '/hiraya-emblem.svg'),
        category,
        regionId: inferRegionFromLocation(
          hostMember?.city,
          hostMember?.country,
          category
        ),
        isActive: Boolean(d.isActive),
        activeEventTitle: String(d.activeEventTitle || ''),
      };
      roomById.set(id, summary);
    }
    activeRoomByHostUid.clear();
    for (const summary of roomById.values()) {
      if (summary.isActive && summary.hostUid) {
        activeRoomByHostUid.set(summary.hostUid, summary);
      }
    }

    hasActivePlatformEvent = eventDocs.some((row) => Boolean(row.data.active));

    for (const row of snapshotDocs) {
      const d = row.data;
      const snapId = String(d.id || row.id);
      if (!snapshotsById.has(snapId) && Array.isArray(d.winners)) {
        snapshotsById.set(snapId, {
          id: snapId,
          periodDocId: String(d.periodDocId || ''),
          category: (d.category as RankingCategory) || 'rich',
          period: (d.period as RankingPeriod) || 'hourly',
          periodKey: String(d.periodKey || ''),
          periodLabel: String(d.periodLabel || ''),
          scopeId: String(d.scopeId || 'global'),
          regionId: String(d.regionId || 'ph_all'),
          startsAtMs: Number(d.startsAtMs ?? 0),
          endsAtMs: Number(d.endsAtMs ?? 0),
          winners: d.winners as RankingSnapshotWinner[],
          totalParticipants: Number(d.totalParticipants ?? 0),
          totalScore: Number(d.totalScore ?? 0),
          finalizedAtIso: String(d.finalizedAtIso || ''),
        });
      }
    }

    const sortedGifts = giftDocs
      .map((row): VerifiedGiftDoc => {
        const d = row.data;
        return {
          id: String(d.id || row.id),
          senderUid: String(d.senderUid || ''),
          senderName: String(d.senderName || 'Supporter'),
          receiverUid: String(d.receiverUid || ''),
          receiverName: String(d.receiverName || 'Creator'),
          roomId: String(d.roomId || ''),
          giftId: String(d.giftId || ''),
          giftName: String(d.giftName || ''),
          diamondCost: Number(d.diamondCost ?? 0),
          creatorShare: Number(d.creatorShare ?? 0),
          txType: typeof d.txType === 'string' ? d.txType : undefined,
          status: typeof d.status === 'string' ? d.status : undefined,
          createdAtIso: String(d.createdAtIso || ''),
        };
      })
      .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));

    for (const gift of sortedGifts) {
      applyVerifiedGiftToBuckets(gift, currentNow);
    }

    // Backfill active bucket entries from persisted rankingEntries (including dedicated hourly docs)
    const mergedEntryDocsById = new Map<string, { id: string; data: Record<string, unknown> }>();
    for (const row of persistedEntryDocs) {
      mergedEntryDocsById.set(row.id, row);
    }
    for (const row of persistedHourlyEntryDocs) {
      if (!mergedEntryDocsById.has(row.id)) {
        mergedEntryDocsById.set(row.id, row);
      }
    }
    for (const row of mergedEntryDocsById.values()) {
      const d = row.data;
      const cat = parseCategory(d.category);
      const per = parsePeriod(d.period);
      const scopeId = String(d.scopeId || '');
      const periodKey = String(d.periodKey || '');
      const uid = String(d.uid || '');
      const rawScore = Math.max(0, Math.round(Number(d.score ?? 0)));
      const beansEarned = Math.max(0, Math.round(Number(d.beansEarned ?? 0)));
      // Region Room & Popularity ranks are strictly Beans earned from verified gifts
      const effectiveScore =
        cat === 'region_room' || cat === 'popularity' ? beansEarned : rawScore;
      if (!scopeId || !periodKey || !uid || effectiveScore <= 0) continue;
      const win = getAuthoritativeManilaWindow(per, currentNow);
      if (periodKey !== win.periodKey) continue;

      const bucket = getOrCreateBucketForTimestamp(
        cat,
        per,
        scopeId,
        String(d.regionId || (cat === 'region_room' ? 'ph_all' : 'global')),
        String(d.roomId || ''),
        currentNow,
        currentNow
      );
      const existing = bucket.entries.get(uid);
      if (!existing) {
        bucket.entries.set(uid, {
          entryType: d.entryType === 'room' ? 'room' : 'user',
          uid,
          username: String(d.username || 'member'),
          displayName: String(d.displayName || 'HIRAYA Member'),
          avatarUrl: String(d.avatarUrl || '/hiraya-emblem.svg'),
          roomId: String(d.roomId || ''),
          roomName: String(d.roomName || ''),
          roomThumbnail: String(d.roomThumbnail || ''),
          hostUid: String(d.hostUid || ''),
          hostName: String(d.hostName || ''),
          regionId: String(d.regionId || ''),
          regionLabel: String(d.regionLabel || ''),
          userLevel: Math.max(1, Number(d.userLevel ?? 1) || 1),
          vipLevel: Math.max(0, Number(d.vipLevel ?? 0) || 0),
          score: effectiveScore,
          beansEarned,
          uniqueViewers: 0,
          activeViewers: Math.max(0, Math.round(Number(d.activeViewers ?? 0))),
          viewerBonusScore: 0,
          pkWins: Math.max(0, Math.round(Number(d.pkWins ?? 0))),
          followersGained: Math.max(0, Math.round(Number(d.followersGained ?? 0))),
          pkPoints: 0,
          giftContributionDiamonds: Math.max(
            0,
            Math.round(Number(d.giftContributionDiamonds ?? 0))
          ),
          giftCount: Math.max(0, Math.round(Number(d.giftCount ?? 0))),
          engagementScore: 0,
          eventBonusScore: 0,
          previousRank: null,
          rank: Math.max(1, Number(d.rank ?? 1) || 1),
          movement: 'same',
          rankDelta: 0,
          updatedAtIso: String(d.updatedAtIso || new Date(currentNow).toISOString()),
        });
        recomputeRanksAndMovement(bucket, false);
      } else if (effectiveScore > existing.score) {
        existing.score = Math.max(existing.score, effectiveScore);
        existing.beansEarned = Math.max(existing.beansEarned, beansEarned);
        existing.pkWins = Math.max(
          existing.pkWins,
          Math.round(Number(d.pkWins ?? 0))
        );
        existing.giftContributionDiamonds = Math.max(
          existing.giftContributionDiamonds,
          Math.round(Number(d.giftContributionDiamonds ?? 0))
        );
        existing.giftCount = Math.max(
          existing.giftCount,
          Math.round(Number(d.giftCount ?? 0))
        );
        recomputeRanksAndMovement(bucket, true);
      }
    }

    await finalizeExpiredPeriodsInternal(currentNow);
  }

  function buildLeaderboardResponseSync(params: {
    category: RankingCategory;
    period: RankingPeriod;
    roomId?: string;
    regionId?: string;
    viewerUid: string;
    limit?: number;
    referenceNowMs?: number;
  }): RankingLeaderboardResponse {
    const refNow = params.referenceNowMs ?? nowMs();
    const resolved = resolveScopeForQuery(
      params.category,
      params.roomId,
      params.regionId
    );
    const windowDesc = getAuthoritativeManilaWindow(params.period, refNow);
    const activeKey = makeBucketKey(params.category, params.period, resolved.scopeId);
    const bucket = activeBuckets.get(activeKey);

    const sortedAccumulators =
      bucket && bucket.periodKey === windowDesc.periodKey
        ? sortBucketEntries(bucket)
        : [];

    const maxRows = Math.min(200, Math.max(10, params.limit ?? 100));
    const entries: RankingEntryItem[] =
      bucket && bucket.periodKey === windowDesc.periodKey
        ? sortedAccumulators
            .slice(0, maxRows)
            .map((acc) => toPublicEntry(bucket, acc, refNow))
        : [];

    const topThree = entries.slice(0, 3);

    // For region_room, prioritize the active room being viewed (so viewers & host both see that room's live rank and gaps)
    const viewerAccIdx = sortedAccumulators.findIndex((a) =>
      params.category === 'region_room'
        ? params.roomId
          ? a.roomId === params.roomId || a.uid === params.roomId
          : a.hostUid === params.viewerUid || a.uid === params.viewerUid
        : a.uid === params.viewerUid
    );
    const viewerAcc = viewerAccIdx >= 0 ? sortedAccumulators[viewerAccIdx] : null;
    const viewerEntry =
      viewerAcc && bucket ? toPublicEntry(bucket, viewerAcc, refNow) : null;

    const minQualifying = rulesConfig.minQualifyingScore[params.category] ?? 1;
    const qualified = Boolean(viewerAcc && viewerAcc.score >= minQualifying);
    const rank = viewerAcc ? viewerAcc.rank : null;
    const score = viewerAcc ? viewerAcc.score : 0;

    let pointsToNextRank: number | null = null;
    let nextRankNumber: number | null = null;
    const hundredth = sortedAccumulators[99];

    if (rank === null) {
      if (sortedAccumulators.length >= 100 && hundredth) {
        pointsToNextRank = Math.max(1, hundredth.score - score + 1);
        nextRankNumber = 100;
      } else {
        pointsToNextRank = Math.max(1, minQualifying - score);
        nextRankNumber = sortedAccumulators.length + 1;
      }
    } else if (rank > 100 && hundredth) {
      pointsToNextRank = Math.max(1, hundredth.score - score + 1);
      nextRankNumber = 100;
    } else if (rank > 1) {
      const above = sortedAccumulators[rank - 2];
      if (above) {
        pointsToNextRank = Math.max(1, above.score - score + 1);
        nextRankNumber = above.rank;
      }
    }

    const pointsToTopHundred =
      rank !== null && rank <= 100
        ? 0
        : sortedAccumulators.length >= 100 && hundredth
          ? Math.max(1, hundredth.score - score + 1)
          : Math.max(0, minQualifying - score);

    const tenth = sortedAccumulators[9];
    const pointsToTopTen =
      rank !== null && rank <= 10
        ? 0
        : tenth
          ? Math.max(1, tenth.score - score + 1)
          : sortedAccumulators.length < 10
            ? Math.max(0, minQualifying - score)
            : null;

    const first = sortedAccumulators[0];
    const pointsToTopOne =
      rank === 1
        ? 0
        : first
          ? Math.max(1, first.score - score + 1)
          : Math.max(0, minQualifying - score);

    const currentUser: CurrentUserRankingProgress = {
      uid: params.viewerUid,
      qualified,
      minQualifyingScore: minQualifying,
      rank,
      score,
      giftContributionDiamonds: viewerAcc?.giftContributionDiamonds ?? 0,
      engagementScore: viewerAcc?.engagementScore ?? 0,
      movement: viewerAcc?.movement ?? 'same',
      rankDelta: viewerAcc?.rankDelta ?? 0,
      pointsToNextRank,
      nextRankNumber,
      pointsToTopTen,
      pointsToTopHundred,
      pointsToTopOne,
      badges: getActiveBadgesForUidInternal(params.viewerUid, refNow),
      entry: viewerEntry,
    };

    const windowPayload: RankingPeriodWindow = {
      category: params.category,
      period: params.period,
      periodKey: windowDesc.periodKey,
      periodLabel: windowDesc.periodLabel,
      scopeId: resolved.scopeId,
      regionId: resolved.regionId,
      startsAtMs: windowDesc.startsAtMs,
      endsAtMs: windowDesc.endsAtMs,
      serverNowMs: refNow,
      status: 'active',
      timezone: windowDesc.timezone,
    };

    return {
      window: windowPayload,
      rules: rulesConfig,
      topThree,
      entries,
      totalParticipants: sortedAccumulators.length,
      currentUser,
      sequence: leaderboardSequence,
      lastUpdatedIso: bucket?.updatedAtIso || new Date(refNow).toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // Public Engine API
  // ---------------------------------------------------------------------------

  async function getLeaderboard(
    identity: VerifiedMemberIdentity,
    params: {
      category?: unknown;
      period?: unknown;
      roomId?: unknown;
      regionId?: unknown;
      limit?: unknown;
    }
  ): Promise<RankingLeaderboardResponse> {
    await deps.verifyMember(identity);
    const category = parseCategory(params.category);
    const period = parsePeriod(params.period);
    const roomId = typeof params.roomId === 'string' ? params.roomId.trim() : '';
    const regionId =
      typeof params.regionId === 'string' ? params.regionId.trim() : 'room';
    const limit =
      typeof params.limit === 'number'
        ? params.limit
        : Number(params.limit || 100) || 100;

    return enqueueWrite(async () => {
      await hydrateFromFirestoreInternal(identity.rawToken, false);
      await finalizeExpiredPeriodsInternal(nowMs());
      return buildLeaderboardResponseSync({
        category,
        period,
        roomId,
        regionId,
        viewerUid: identity.uid,
        limit,
      });
    });
  }

  async function getHistory(
    identity: VerifiedMemberIdentity,
    params: {
      category?: unknown;
      period?: unknown;
      roomId?: unknown;
      regionId?: unknown;
      limit?: unknown;
    }
  ): Promise<RankingHistoryResponse> {
    await deps.verifyMember(identity);
    const category = parseCategory(params.category);
    const period = parsePeriod(params.period);
    const roomId = typeof params.roomId === 'string' ? params.roomId.trim() : '';
    const regionId =
      typeof params.regionId === 'string' ? params.regionId.trim() : 'room';
    const limit = Math.min(30, Math.max(1, Number(params.limit || 15) || 15));

    return enqueueWrite(async () => {
      await hydrateFromFirestoreInternal(identity.rawToken, false);
      const refNow = nowMs();
      await finalizeExpiredPeriodsInternal(refNow);

      const resolved = resolveScopeForQuery(category, roomId, regionId);
      const matching = Array.from(snapshotsById.values())
        .filter((s) => {
          if (s.category !== category || s.period !== period) return false;
          if (category === 'region_room') {
            return s.scopeId === resolved.scopeId;
          }
          return true;
        })
        .sort((a, b) => b.endsAtMs - a.endsAtMs)
        .slice(0, limit)
        .map((snap) => ({
          ...snap,
          winners: snap.winners.map((w) => {
            const live =
              snap.category === 'region_room'
                ? roomById.get(w.roomId || w.uid)
                : activeRoomByHostUid.get(w.uid);
            return {
              ...w,
              isLiveNow: Boolean(live && live.isActive),
              activeRoomId: live && live.isActive ? live.id : '',
            };
          }),
        }));

      return {
        category,
        period,
        scopeId: resolved.scopeId,
        snapshots: matching,
        serverNowMs: refNow,
      };
    });
  }

  async function recordVerifiedGift(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    txId: string;
    alreadyProcessed: boolean;
    appliedBuckets: number;
    serverNowMs: number;
  }> {
    const member = await deps.verifyMember(identity);
    const txId = typeof body.txId === 'string' ? body.txId.trim() : '';
    if (!VALID_ID_RE.test(txId)) {
      throw new HttpError(400, 'Invalid gift transaction ID.');
    }

    // Reject client-supplied ranking score or location overrides
    if (
      body.score !== undefined ||
      body.points !== undefined ||
      body.rank !== undefined ||
      body.beans !== undefined ||
      body.beansEarned !== undefined ||
      body.regionId !== undefined ||
      body.overrideDiamonds !== undefined
    ) {
      throw new HttpError(
        403,
        'Client-supplied ranking scores are forbidden. Scores are derived strictly from verified transactions.'
      );
    }

    return enqueueWrite(async () => {
      const refNow = nowMs();
      await finalizeExpiredPeriodsInternal(refNow);

      if (reversedTxIds.has(txId)) {
        throw new HttpError(400, 'Refunded or reversed transactions cannot contribute to rankings.');
      }

      const authToken = (await deps.getAuthToken(identity.rawToken)) || identity.rawToken;
      const txDoc = await deps.fetchDoc(`giftTransactions/${txId}`, authToken);
      if (!txDoc) {
        throw new HttpError(404, 'Verified gift transaction was not found.');
      }

      const senderUid = String(txDoc.senderUid || '');
      const receiverUid = String(txDoc.receiverUid || '');
      const diamondCost = Math.round(Number(txDoc.diamondCost ?? 0));
      const creatorShare = Math.round(Number(txDoc.creatorShare ?? 0));
      const status = typeof txDoc.status === 'string' ? txDoc.status : 'completed';
      const txType = typeof txDoc.txType === 'string' ? txDoc.txType : 'gift';

      if (senderUid !== identity.uid && !member.isAdmin) {
        throw new HttpError(403, 'You can only record your own gift transactions.');
      }
      if (REJECTED_TX_STATUSES.has(status.toLowerCase())) {
        throw new HttpError(
          400,
          'Failed, canceled, or refunded transactions cannot contribute to rankings.'
        );
      }
      if (REJECTED_TX_TYPES.has(txType.toLowerCase())) {
        throw new HttpError(
          400,
          'Recharge or wallet transfer transactions cannot contribute to rankings.'
        );
      }
      if (!senderUid || !receiverUid || senderUid === receiverUid || diamondCost <= 0) {
        throw new HttpError(400, 'Invalid gift transaction payload.');
      }

      if (!memberByUid.has(senderUid)) {
        const senderProfileDoc = await deps
          .fetchDoc(`memberDirectory/${senderUid}`, authToken)
          .catch(() => null);
        if (senderProfileDoc) {
          memberByUid.set(senderUid, {
            uid: senderUid,
            username: String(senderProfileDoc.username || member.username),
            displayName: String(senderProfileDoc.displayName || member.displayName),
            avatarUrl: String(senderProfileDoc.profilePicture || '/hiraya-emblem.svg'),
            userLevel: Math.max(1, Number(senderProfileDoc.userLevel ?? 1) || 1),
            vipLevel: Math.max(0, Number(senderProfileDoc.vipLevel ?? 0) || 0),
            city: String(senderProfileDoc.city || ''),
            country: String(senderProfileDoc.country || 'Philippines'),
          });
        } else {
          memberByUid.set(senderUid, {
            uid: senderUid,
            username: member.username,
            displayName: member.displayName,
            avatarUrl: '/hiraya-emblem.svg',
            userLevel: 1,
            vipLevel: 0,
            city: '',
            country: 'Philippines',
          });
        }
      }

      const roomId = String(txDoc.roomId || '');
      if (roomId && !roomById.has(roomId)) {
        const roomDoc = await deps.fetchDoc(`liveRooms/${roomId}`, authToken).catch(() => null);
        if (roomDoc) {
          const hostUid = String(roomDoc.hostUid || '');
          let hostProfile = memberByUid.get(hostUid);
          if (!hostProfile && hostUid) {
            const hostDoc = await deps
              .fetchDoc(`memberDirectory/${hostUid}`, authToken)
              .catch(() => null);
            if (hostDoc) {
              hostProfile = {
                uid: hostUid,
                username: String(hostDoc.username || 'host'),
                displayName: String(hostDoc.displayName || 'Host'),
                avatarUrl: String(hostDoc.profilePicture || '/hiraya-emblem.svg'),
                userLevel: Math.max(1, Number(hostDoc.userLevel ?? 1) || 1),
                vipLevel: Math.max(0, Number(hostDoc.vipLevel ?? 0) || 0),
                city: String(hostDoc.city || ''),
                country: String(hostDoc.country || 'Philippines'),
              };
              memberByUid.set(hostUid, hostProfile);
            }
          }
          const category = String(roomDoc.category || '');
          const summary: LiveRoomSummary = {
            id: roomId,
            title: String(roomDoc.title || 'Live Room'),
            hostUid,
            hostName: String(roomDoc.hostName || hostProfile?.displayName || 'Host'),
            hostAvatar: String(
              roomDoc.hostAvatar || hostProfile?.avatarUrl || '/hiraya-emblem.svg'
            ),
            category,
            regionId: inferRegionFromLocation(
              hostProfile?.city,
              hostProfile?.country,
              category
            ),
            isActive: Boolean(roomDoc.isActive),
            activeEventTitle: String(roomDoc.activeEventTitle || ''),
          };
          roomById.set(roomId, summary);
          if (summary.isActive && hostUid) {
            activeRoomByHostUid.set(hostUid, summary);
          }
        }
      }

      const verifiedTx: VerifiedGiftDoc = {
        id: txId,
        senderUid,
        senderName: String(txDoc.senderName || member.displayName),
        receiverUid,
        receiverName: String(txDoc.receiverName || 'Creator'),
        roomId,
        giftId: String(txDoc.giftId || ''),
        giftName: String(txDoc.giftName || ''),
        diamondCost,
        creatorShare,
        txType,
        status,
        createdAtIso: String(txDoc.createdAtIso || new Date(refNow).toISOString()),
      };

      const res = applyVerifiedGiftToBuckets(verifiedTx, refNow);
      return {
        ok: true,
        txId,
        alreadyProcessed: res.alreadyProcessed,
        appliedBuckets: res.appliedCount,
        serverNowMs: refNow,
      };
    });
  }

  async function recordEngagement(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    awardedPopularityPoints: number;
    awardedRoomPoints: number;
    capped: boolean;
    deduplicated?: boolean;
  }> {
    await deps.verifyMember(identity);
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    if (!VALID_ID_RE.test(roomId)) {
      throw new HttpError(400, 'Valid roomId is required for engagement tracking.');
    }
    // Engagement events now accrue strictly to Real-time Heat Score (heat_score);
    // Popularity Rank is isolated to Hosts ranked by total Beans received.
    return {
      ok: true,
      awardedPopularityPoints: 0,
      awardedRoomPoints: 0,
      capped: false,
      deduplicated: false,
    };
  }

  async function reverseGiftTransaction(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    txId: string;
    alreadyReversed: boolean;
    adjustedBuckets: number;
    auditIds: string[];
  }> {
    const member = await deps.verifyMember(identity);
    if (!member.isAdmin) {
      throw new HttpError(403, 'Only administrators can reverse or refund ranking transactions.');
    }

    const txId = typeof body.txId === 'string' ? body.txId.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 400) : '';
    if (!VALID_ID_RE.test(txId)) {
      throw new HttpError(400, 'Valid txId is required for transaction reversal.');
    }
    if (reason.length < 3) {
      throw new HttpError(400, 'An audit reason (minimum 3 characters) is required for reversals.');
    }

    return enqueueWrite(async () => {
      const refNow = nowMs();
      const nowIso = new Date(refNow).toISOString();

      if (reversedTxIds.has(txId)) {
        return {
          ok: true,
          txId,
          alreadyReversed: true,
          adjustedBuckets: 0,
          auditIds: [],
        };
      }

      reversedTxIds.add(txId);
      const ledger = appliedGiftLedgerByTxId.get(txId) || [];
      let adjustedBuckets = 0;
      const auditIds: string[] = [];

      for (const item of ledger) {
        const bucket = item.isActiveBucket
          ? activeBuckets.get(item.activeBucketKey)
          : historicalBuckets.get(item.periodDocId);

        const targetBucket =
          bucket && bucket.periodKey === item.periodKey
            ? bucket
            : historicalBuckets.get(item.periodDocId);

        if (targetBucket) {
          const entry = targetBucket.entries.get(item.entryKey);
          if (entry) {
            entry.score = Math.max(0, entry.score - item.points);
            entry.beansEarned = Math.max(0, entry.beansEarned - item.beans);
            entry.giftContributionDiamonds = Math.max(
              0,
              entry.giftContributionDiamonds - item.diamonds
            );
            entry.giftCount = Math.max(0, entry.giftCount - 1);
            entry.eventBonusScore = Math.max(0, entry.eventBonusScore - item.eventBonus);
            entry.updatedAtIso = nowIso;
            if (entry.score <= 0) {
              targetBucket.entries.delete(item.entryKey);
            }
            const entryDocId = sanitizeScopeSegment(
              `${targetBucket.periodDocId}__${item.entryKey}`,
              'entry'
            );
            void deps
              .upsertDoc(
                `rankingEntries/${entryDocId}`,
                {
                  id: entryDocId,
                  periodDocId: targetBucket.periodDocId,
                  category: targetBucket.category,
                  period: targetBucket.period,
                  periodKey: targetBucket.periodKey,
                  scopeId: targetBucket.scopeId,
                  regionId: targetBucket.regionId,
                  entryType: entry.entryType,
                  uid: item.entryKey,
                  score: entry.score,
                  beansEarned: entry.beansEarned,
                  giftContributionDiamonds: entry.giftContributionDiamonds,
                  giftCount: entry.giftCount,
                  updatedAtIso: nowIso,
                },
                [
                  'score',
                  'beansEarned',
                  'giftContributionDiamonds',
                  'giftCount',
                  'updatedAtIso',
                ]
              )
              .catch(() => {});
          }
          targetBucket.updatedAtIso = nowIso;
          recomputeRanksAndMovement(targetBucket, true);
          adjustedBuckets += 1;

          // Update finalized snapshot only for verified refund/reversal audit correction
          const snapId = makeSnapshotId(
            targetBucket.category,
            targetBucket.period,
            targetBucket.scopeId,
            targetBucket.periodKey
          );
          if (snapshotsById.has(snapId)) {
            const updatedSnap = buildSnapshotFromBucket(targetBucket, nowIso, false);
            snapshotsById.set(snapId, updatedSnap);
            void deps.upsertDoc(`rankingSnapshots/${snapId}`, { ...updatedSnap }).catch(() => {});
          }

          if (targetBucket.status === 'active') {
            scheduleBroadcast({
              category: item.category,
              period: item.period,
              scopeId: item.scopeId,
              roomId: item.roomId,
              regionId: item.regionId,
            });
          }
        }

        const logId = sanitizeScopeSegment(
          `audit_rev_${txId}_${item.category}_${item.period}_${item.scopeId}`,
          'audit'
        );
        const auditRecord: RankingAuditRecord = {
          id: logId,
          action: 'gift_reverse',
          category: item.category,
          period: item.period,
          periodKey: item.periodKey,
          scopeId: item.scopeId,
          targetId: item.entryKey,
          txId,
          deltaScore: -item.points,
          reason,
          actorUid: identity.uid,
          actorName: member.displayName,
          createdAtIso: nowIso,
        };
        auditLogs.unshift(auditRecord);
        auditIds.push(logId);
        void deps.upsertDoc(`rankingAuditLogs/${logId}`, { ...auditRecord }).catch(() => {});
      }

      if (adjustedBuckets > 0) {
        bumpSequence();
      }
      persistStateToDiskSync();

      return {
        ok: true,
        txId,
        alreadyReversed: false,
        adjustedBuckets,
        auditIds,
      };
    });
  }

  async function applyAdminScoreAdjustment(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    auditRecord: RankingAuditRecord;
    newScore: number;
  }> {
    const member = await deps.verifyMember(identity);
    if (!member.isAdmin) {
      throw new HttpError(403, 'Only administrators can apply ranking score adjustments.');
    }

    const category = parseCategory(body.category);
    const period = parsePeriod(body.period);
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const regionId =
      typeof body.regionId === 'string' ? body.regionId.trim() : 'room';
    const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : '';
    const deltaScore = Math.round(Number(body.deltaScore ?? 0));
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 400) : '';

    if (!VALID_ID_RE.test(targetId)) {
      throw new HttpError(400, 'Valid targetId (UID or roomId) is required.');
    }
    if (!Number.isFinite(deltaScore) || deltaScore === 0 || Math.abs(deltaScore) > 10_000_000) {
      throw new HttpError(400, 'deltaScore must be a valid non-zero integer.');
    }
    if (reason.length < 3) {
      throw new HttpError(400, 'Audit reason (minimum 3 characters) is required.');
    }

    return enqueueWrite(async () => {
      const refNow = nowMs();
      const nowIso = new Date(refNow).toISOString();
      await finalizeExpiredPeriodsInternal(refNow);

      const resolved = resolveScopeForQuery(category, roomId, regionId);
      const bucket = getOrCreateBucketForTimestamp(
        category,
        period,
        resolved.scopeId,
        resolved.regionId,
        resolved.roomId,
        refNow,
        refNow
      );

      const isRoom = category === 'region_room';
      const roomMeta = isRoom ? roomById.get(targetId) : undefined;
      const profile = memberByUid.get(roomMeta?.hostUid || targetId);

      const existing = bucket.entries.get(targetId);
      let newScore = 0;
      if (existing) {
        newScore = Math.max(0, existing.score + deltaScore);
        existing.score = newScore;
        if (isRoom || category === 'popularity') {
          existing.beansEarned = Math.max(0, existing.beansEarned + deltaScore);
        }
        existing.updatedAtIso = nowIso;
        if (newScore <= 0) {
          bucket.entries.delete(targetId);
        }
      } else if (deltaScore > 0) {
        newScore = deltaScore;
        const derivedRegion = isRoom
          ? resolveRoomRegion(roomMeta, profile)
          : resolved.regionId;
        bucket.entries.set(targetId, {
          entryType: isRoom ? 'room' : 'user',
          uid: targetId,
          username: profile?.username || 'member',
          displayName: isRoom
            ? roomMeta?.title || 'Live Room'
            : profile?.displayName || 'HIRAYA Member',
          avatarUrl: isRoom
            ? roomMeta?.hostAvatar || profile?.avatarUrl || '/hiraya-emblem.svg'
            : profile?.avatarUrl || '/hiraya-emblem.svg',
          roomId: isRoom ? targetId : '',
          roomName: isRoom ? roomMeta?.title || 'Live Room' : '',
          roomThumbnail: isRoom
            ? roomMeta?.hostAvatar || profile?.avatarUrl || '/hiraya-emblem.svg'
            : '',
          hostUid: isRoom ? roomMeta?.hostUid || '' : '',
          hostName: isRoom ? roomMeta?.hostName || profile?.displayName || 'Host' : '',
          regionId: derivedRegion,
          regionLabel: isRoom
            ? getRegionDisplayLabel(derivedRegion, rulesConfig.regions)
            : '',
          userLevel: profile?.userLevel ?? 1,
          vipLevel: profile?.vipLevel ?? 0,
          score: newScore,
          beansEarned: isRoom ? newScore : 0,
          uniqueViewers: 0,
          activeViewers: 0,
          viewerBonusScore: 0,
          pkWins: 0,
          followersGained: 0,
          pkPoints: 0,
          giftContributionDiamonds: 0,
          giftCount: 0,
          engagementScore: 0,
          eventBonusScore: 0,
          previousRank: null,
          rank: 0,
          movement: 'new',
          rankDelta: 0,
          updatedAtIso: nowIso,
        });
      }

      bucket.updatedAtIso = nowIso;
      recomputeRanksAndMovement(bucket, true);
      bumpSequence();
      scheduleBroadcast({
        category,
        period,
        scopeId: resolved.scopeId,
        roomId: resolved.roomId,
        regionId: resolved.regionId,
      });

      const logId = sanitizeScopeSegment(
        `audit_adj_${refNow.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        'audit'
      );
      const auditRecord: RankingAuditRecord = {
        id: logId,
        action: 'score_adjust',
        category,
        period,
        periodKey: bucket.periodKey,
        scopeId: resolved.scopeId,
        targetId,
        deltaScore,
        reason,
        actorUid: identity.uid,
        actorName: member.displayName,
        createdAtIso: nowIso,
      };
      auditLogs.unshift(auditRecord);
      void deps.upsertDoc(`rankingAuditLogs/${logId}`, { ...auditRecord }).catch(() => {});
      persistStateToDiskSync();

      return {
        ok: true,
        auditRecord,
        newScore,
      };
    });
  }

  async function getAuditLogs(
    identity: VerifiedMemberIdentity,
    limit = 30
  ): Promise<{ logs: RankingAuditRecord[]; serverNowMs: number }> {
    const member = await deps.verifyMember(identity);
    if (!member.isAdmin) {
      throw new HttpError(403, 'Only administrators can inspect ranking audit logs.');
    }
    const max = Math.min(100, Math.max(1, Number(limit) || 30));
    return {
      logs: auditLogs.slice(0, max),
      serverNowMs: nowMs(),
    };
  }

  async function getBadgesForUsers(
    identity: VerifiedMemberIdentity,
    uids: string[]
  ): Promise<{ badgesByUid: Record<string, RankingBadgeSummary[]>; serverNowMs: number }> {
    await deps.verifyMember(identity);
    await enqueueWrite(async () => {
      await hydrateFromFirestoreInternal(identity.rawToken, false);
      await finalizeExpiredPeriodsInternal(nowMs());
    });
    const refNow = nowMs();
    const cleanUids = uids
      .map((u) => String(u || '').trim())
      .filter((u) => VALID_ID_RE.test(u))
      .slice(0, 60);

    const out: Record<string, RankingBadgeSummary[]> = {};
    for (const uid of cleanUids) {
      const list = getActiveBadgesForUidInternal(uid, refNow);
      if (list.length > 0) {
        out[uid] = list;
      }
    }
    return { badgesByUid: out, serverNowMs: refNow };
  }

  function getRulesPayload(): { rules: RankingRulesConfig; serverNowMs: number } {
    return {
      rules: rulesConfig,
      serverNowMs: nowMs(),
    };
  }

  async function updateRulesConfig(
    identity: VerifiedMemberIdentity,
    patch: Partial<RankingRulesConfig>
  ): Promise<RankingRulesConfig> {
    const member = await deps.verifyMember(identity);
    if (!member.isAdmin) {
      throw new HttpError(403, 'Only administrators can modify ranking rules.');
    }
    return enqueueWrite(async () => {
      const refNow = nowMs();
      rulesConfig = {
        ...rulesConfig,
        ...(patch.minQualifyingScore
          ? {
              minQualifyingScore: {
                ...rulesConfig.minQualifyingScore,
                ...patch.minQualifyingScore,
              },
            }
          : {}),
        ...(patch.regionRoomWeights
          ? {
              regionRoomWeights: {
                ...rulesConfig.regionRoomWeights,
                ...patch.regionRoomWeights,
              },
            }
          : {}),
        ...(patch.popularityWeights
          ? {
              popularityWeights: {
                ...rulesConfig.popularityWeights,
                ...patch.popularityWeights,
              },
            }
          : {}),
        ...(patch.richWeights
          ? { richWeights: { ...rulesConfig.richWeights, ...patch.richWeights } }
          : {}),
        ...(Array.isArray(patch.regions) && patch.regions.length > 0
          ? { regions: patch.regions }
          : {}),
        updatedAtIso: new Date(refNow).toISOString(),
      };
      void deps
        .upsertDoc('rankingRulesConfig/default', { ...rulesConfig })
        .catch(() => {});
      persistStateToDiskSync();
      return rulesConfig;
    });
  }

  function registerSseSubscriber(
    uid: string,
    params: {
      category: RankingCategory;
      period: RankingPeriod;
      roomId?: string;
      regionId?: string;
    },
    send: (eventName: string, data: unknown) => void
  ): () => void {
    const resolved = resolveScopeForQuery(
      params.category,
      params.roomId,
      params.regionId
    );
    const id = crypto.randomUUID();
    const sub: SseSubscriber = {
      id,
      uid,
      category: params.category,
      period: params.period,
      scopeId: resolved.scopeId,
      regionId: resolved.regionId,
      roomId: resolved.roomId,
      send,
    };
    sseSubscribers.set(id, sub);
    return () => {
      sseSubscribers.delete(id);
    };
  }

  function startBackgroundRolloverLoop(): () => void {
    const interval = setInterval(() => {
      void enqueueWrite(() => finalizeExpiredPeriodsInternal(nowMs()));
    }, 30_000);
    if (typeof interval.unref === 'function') {
      interval.unref();
    }
    return () => clearInterval(interval);
  }

  function seedTestState(params: {
    members?: MemberDirectorySummary[];
    rooms?: LiveRoomSummary[];
    hasPlatformEvent?: boolean;
  }) {
    if (params.members) {
      for (const m of params.members) memberByUid.set(m.uid, m);
    }
    if (params.rooms) {
      for (const r of params.rooms) {
        roomById.set(r.id, r);
        if (r.isActive && r.hostUid) {
          activeRoomByHostUid.set(r.hostUid, r);
        }
      }
    }
    if (params.hasPlatformEvent !== undefined) {
      hasActivePlatformEvent = params.hasPlatformEvent;
    }
  }

  async function applyVerifiedGiftDirect(
    verifiedTx: VerifiedGiftDoc,
    metadata?: {
      senderProfile?: MemberDirectorySummary;
      receiverProfile?: MemberDirectorySummary;
      roomSummary?: LiveRoomSummary;
    }
  ): Promise<{ appliedCount: number; alreadyProcessed: boolean }> {
    return enqueueWrite(async () => {
      const refNow = nowMs();
      await finalizeExpiredPeriodsInternal(refNow);
      if (metadata?.senderProfile) {
        memberByUid.set(metadata.senderProfile.uid, metadata.senderProfile);
      }
      if (metadata?.receiverProfile) {
        memberByUid.set(metadata.receiverProfile.uid, metadata.receiverProfile);
      }
      if (metadata?.roomSummary) {
        roomById.set(metadata.roomSummary.id, metadata.roomSummary);
        if (metadata.roomSummary.isActive && metadata.roomSummary.hostUid) {
          activeRoomByHostUid.set(metadata.roomSummary.hostUid, metadata.roomSummary);
        }
      }
      return applyVerifiedGiftToBuckets(verifiedTx, refNow);
    });
  }

  function upsertLiveRoomSummary(
    summary: LiveRoomSummary,
    activeViewers = 0,
    pkWins = 0
  ): void {
    roomById.set(summary.id, summary);
    if (summary.isActive && summary.hostUid) {
      activeRoomByHostUid.set(summary.hostUid, summary);
    } else if (!summary.isActive && summary.hostUid) {
      const curr = activeRoomByHostUid.get(summary.hostUid);
      if (curr && curr.id === summary.id) {
        activeRoomByHostUid.delete(summary.hostUid);
      }
    }

    if (!summary.isActive) return;

    const refNow = nowMs();
    const hostProfile = memberByUid.get(summary.hostUid);
    const derivedRegion = resolveRoomRegion(summary, hostProfile);
    const cleanRoom = sanitizeScopeSegment(summary.id, 'room');
    const scopes = new Set<{ scopeId: string; regionId: string }>([
      { scopeId: `room_${cleanRoom}`, regionId: 'room' },
      { scopeId: 'region_ph_all', regionId: 'ph_all' },
    ]);
    if (['ncr', 'luzon', 'visayas', 'mindanao'].includes(derivedRegion)) {
      scopes.add({ scopeId: `region_${derivedRegion}`, regionId: derivedRegion });
    }

    const nextViewerCount = Math.max(0, Math.round(activeViewers));

    // Only update metadata on rooms that already earned verified gift Beans (zero fake viewer/PK Beans)
    for (const s of scopes) {
      for (const p of ['hourly', 'daily', 'weekly'] as const) {
        const bucket = activeBuckets.get(makeBucketKey('region_room', p, s.scopeId));
        if (!bucket) continue;
        const existing = bucket.entries.get(cleanRoom);
        if (!existing) continue;
        existing.activeViewers = nextViewerCount;
        existing.uniqueViewers = Math.max(existing.uniqueViewers, nextViewerCount);
        if (pkWins > existing.pkWins) {
          existing.pkWins = pkWins;
        }
        existing.roomName = summary.title || existing.roomName;
        existing.displayName = summary.title || existing.displayName;
        existing.hostName = summary.hostName || existing.hostName;
        existing.roomThumbnail = summary.hostAvatar || existing.roomThumbnail;
        existing.avatarUrl = summary.hostAvatar || existing.avatarUrl;
      }
    }
  }

  function recordNewFollower(params: {
    followerUid: string;
    targetHostUid: string;
    targetProfile?: MemberDirectorySummary;
  }): void {
    const { followerUid, targetHostUid, targetProfile } = params;
    if (!followerUid || !targetHostUid || followerUid === targetHostUid) return;
    const dedupKey = `${followerUid}__${targetHostUid}`;
    if (processedFollowKeys.has(dedupKey)) return;
    processedFollowKeys.add(dedupKey);

    if (targetProfile) {
      memberByUid.set(targetProfile.uid, targetProfile);
    }
    const profile = targetProfile || memberByUid.get(targetHostUid);
    const liveRoom = activeRoomByHostUid.get(targetHostUid);

    // Popularity Rank is strictly Beans earned from verified gifts (followers update metadata only)
    for (const p of ['daily', 'weekly'] as const) {
      const bucket = activeBuckets.get(makeBucketKey('popularity', p, 'global'));
      if (!bucket) continue;
      const existing = bucket.entries.get(targetHostUid);
      if (!existing) continue;
      existing.followersGained += 1;
      if (profile?.displayName || liveRoom?.hostName) {
        existing.displayName =
          profile?.displayName || liveRoom?.hostName || existing.displayName;
      }
      if (profile?.avatarUrl || liveRoom?.hostAvatar) {
        existing.avatarUrl =
          profile?.avatarUrl || liveRoom?.hostAvatar || existing.avatarUrl;
      }
    }
  }

  function recordPkOutcome(params: {
    battleId: string;
    challengerUid: string;
    challengerRoomId: string;
    opponentUid: string;
    opponentRoomId: string;
    winnerUid: string; // uid or 'draw'
  }): void {
    if (!params.battleId || processedPkOutcomeIds.has(params.battleId)) return;
    processedPkOutcomeIds.add(params.battleId);

    const isDraw = params.winnerUid === 'draw' || !params.winnerUid;
    if (isDraw) return;

    const winnerRoomId =
      params.winnerUid === params.challengerUid
        ? params.challengerRoomId
        : params.winnerUid === params.opponentUid
          ? params.opponentRoomId
          : '';
    if (!winnerRoomId) return;

    const roomMeta = roomById.get(winnerRoomId);
    const hostProfile = memberByUid.get(params.winnerUid);
    const derivedRegion = resolveRoomRegion(roomMeta, hostProfile);
    const cleanRoom = sanitizeScopeSegment(winnerRoomId, 'room');
    const scopes = [
      { scopeId: `room_${cleanRoom}`, regionId: 'room' },
      { scopeId: 'region_ph_all', regionId: 'ph_all' },
    ];
    if (['ncr', 'luzon', 'visayas', 'mindanao'].includes(derivedRegion)) {
      scopes.push({ scopeId: `region_${derivedRegion}`, regionId: derivedRegion });
    }
    // Update pkWins count on existing gift-earning room entries without awarding fake Beans
    for (const s of scopes) {
      for (const p of ['hourly', 'daily', 'weekly'] as const) {
        const bucket = activeBuckets.get(makeBucketKey('region_room', p, s.scopeId));
        const existing = bucket?.entries.get(cleanRoom);
        if (existing) {
          existing.pkWins += 1;
        }
      }
    }
  }

  function getRoomTopSupporters(
    roomId: string,
    limit = 3
  ): Array<{
    rank: 1 | 2 | 3;
    uid: string;
    displayName: string;
    username: string;
    avatarUrl: string;
    totalDiamonds: number;
    userLevel: number;
    vipLevel: number;
    supporterTier: string;
  }> {
    const supMap = roomSupportersByRoomId.get(roomId);
    if (!supMap || supMap.size === 0) return [];
    const sorted = Array.from(supMap.entries())
      .filter(([, diamonds]) => diamonds > 0)
      .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1];
        return a[0].localeCompare(b[0]);
      })
      .slice(0, Math.min(3, Math.max(1, limit)));

    return sorted.map(([uid, totalDiamonds], idx) => {
      const prof = memberByUid.get(uid);
      const userLevel = prof?.userLevel ?? 1;
      const vipLevel = prof?.vipLevel ?? 0;
      return {
        rank: (idx + 1) as 1 | 2 | 3,
        uid,
        displayName: prof?.displayName || 'HIRAYA Supporter',
        username: prof?.username || 'member',
        avatarUrl: prof?.avatarUrl || '/hiraya-emblem.svg',
        totalDiamonds,
        userLevel,
        vipLevel,
        supporterTier: getSupporterTierLabel(totalDiamonds, userLevel, vipLevel),
      };
    });
  }

  function getHourTopRoomId(): string | null {
    const refNow = nowMs();
    const win = getAuthoritativeManilaWindow('hourly', refNow);
    const bucket = activeBuckets.get(makeBucketKey('region_room', 'hourly', 'region_ph_all'));
    if (!bucket || bucket.periodKey !== win.periodKey) return null;
    const sorted = sortBucketEntries(bucket);
    for (const acc of sorted) {
      const room = roomById.get(acc.roomId || acc.uid);
      if (room && room.isActive && acc.score > 0) {
        return room.id;
      }
    }
    return null;
  }

  function restoreStateFromDiskSync(): void {
    if (!enableDiskPersistence) return;
    try {
      if (!fs.existsSync(diskStateFilePath)) return;
      const raw = fs.readFileSync(diskStateFilePath, 'utf8');
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (typeof parsed.leaderboardSequence === 'number') {
        leaderboardSequence = Math.max(leaderboardSequence, parsed.leaderboardSequence);
      }
      if (parsed.rulesConfig && typeof parsed.rulesConfig === 'object') {
        const cfg = parsed.rulesConfig as Partial<RankingRulesConfig>;
        rulesConfig = {
          ...rulesConfig,
          ...(cfg.minQualifyingScore
            ? {
                minQualifyingScore: {
                  ...rulesConfig.minQualifyingScore,
                  ...cfg.minQualifyingScore,
                },
              }
            : {}),
          ...(cfg.regionRoomWeights
            ? {
                regionRoomWeights: {
                  ...rulesConfig.regionRoomWeights,
                  ...cfg.regionRoomWeights,
                },
              }
            : {}),
          ...(cfg.popularityWeights
            ? {
                popularityWeights: {
                  ...rulesConfig.popularityWeights,
                  ...cfg.popularityWeights,
                },
              }
            : {}),
          ...(cfg.richWeights
            ? { richWeights: { ...rulesConfig.richWeights, ...cfg.richWeights } }
            : {}),
          ...(Array.isArray(cfg.regions) && cfg.regions.length > 0
            ? { regions: cfg.regions }
            : {}),
          updatedAtIso:
            typeof cfg.updatedAtIso === 'string'
              ? cfg.updatedAtIso
              : rulesConfig.updatedAtIso,
        };
      }
      if (Array.isArray(parsed.processedContribKeys)) {
        for (const k of parsed.processedContribKeys) {
          if (typeof k === 'string') processedContribKeys.add(k);
        }
      }
      if (Array.isArray(parsed.reversedTxIds)) {
        for (const id of parsed.reversedTxIds) {
          if (typeof id === 'string') reversedTxIds.add(id);
        }
      }
      if (Array.isArray(parsed.appliedGiftLedgerByTxId)) {
        for (const pair of parsed.appliedGiftLedgerByTxId) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
            appliedGiftLedgerByTxId.set(pair[0], pair[1] as AppliedGiftLedgerItem[]);
          }
        }
      }
      if (Array.isArray(parsed.auditLogs)) {
        for (const log of parsed.auditLogs) {
          if (log && typeof log === 'object') {
            auditLogs.push(log as RankingAuditRecord);
          }
        }
      }
      if (Array.isArray(parsed.snapshotsById)) {
        for (const pair of parsed.snapshotsById) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1]) {
            snapshotsById.set(pair[0], pair[1] as RankingSnapshotRecord);
          }
        }
      }
      if (Array.isArray(parsed.userBadgesByUid)) {
        for (const pair of parsed.userBadgesByUid) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
            const inner = new Map<string, RankingBadgeSummary>();
            for (const item of pair[1] as Array<[string, RankingBadgeSummary]>) {
              if (Array.isArray(item) && typeof item[0] === 'string' && item[1]) {
                inner.set(item[0], item[1]);
              }
            }
            userBadgesByUid.set(pair[0], inner);
          }
        }
      }
      if (Array.isArray(parsed.liveBadgeKeysByBucket)) {
        for (const pair of parsed.liveBadgeKeysByBucket) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
            liveBadgeKeysByBucket.set(
              pair[0],
              pair[1] as Array<{ uid: string; badgeId: string }>
            );
          }
        }
      }
      if (Array.isArray(parsed.roomSupportersByRoomId)) {
        for (const pair of parsed.roomSupportersByRoomId) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
            const inner = new Map<string, number>();
            for (const item of pair[1] as Array<[string, number]>) {
              if (Array.isArray(item) && typeof item[0] === 'string') {
                inner.set(item[0], Number(item[1] ?? 0));
              }
            }
            roomSupportersByRoomId.set(pair[0], inner);
          }
        }
      }
      if (Array.isArray(parsed.memberByUid)) {
        for (const pair of parsed.memberByUid) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1]) {
            memberByUid.set(pair[0], pair[1] as MemberDirectorySummary);
          }
        }
      }
      if (Array.isArray(parsed.roomById)) {
        for (const pair of parsed.roomById) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1]) {
            const r = pair[1] as LiveRoomSummary;
            roomById.set(pair[0], r);
            if (r.isActive && r.hostUid) {
              activeRoomByHostUid.set(r.hostUid, r);
            }
          }
        }
      }
      const restoreBucketList = (
        rawList: unknown,
        targetMap: Map<string, InternalBucketState>
      ) => {
        if (!Array.isArray(rawList)) return;
        for (const pair of rawList) {
          if (!Array.isArray(pair) || typeof pair[0] !== 'string' || !pair[1]) continue;
          const b = pair[1] as {
            category: RankingCategory;
            period: RankingPeriod;
            scopeId: string;
            regionId: string;
            roomId: string;
            periodDocId: string;
            periodKey: string;
            periodLabel: string;
            startsAtMs: number;
            endsAtMs: number;
            status: 'active' | 'finalized';
            updatedAtIso: string;
            entries: Array<[string, InternalEntryAccumulator]>;
          };
          const entriesMap = new Map<string, InternalEntryAccumulator>();
          if (Array.isArray(b.entries)) {
            for (const ePair of b.entries) {
              if (!Array.isArray(ePair) || typeof ePair[0] !== 'string' || !ePair[1]) continue;
              const acc = { ...ePair[1] };
              if (b.category === 'region_room' || b.category === 'popularity') {
                acc.beansEarned = Math.max(0, Math.round(Number(acc.beansEarned ?? 0)));
                acc.score = acc.beansEarned;
                acc.viewerBonusScore = 0;
                acc.pkPoints = 0;
                if (acc.score <= 0) continue;
              }
              entriesMap.set(ePair[0], acc);
            }
          }
          const restored: InternalBucketState = {
            category: b.category,
            period: b.period,
            scopeId: b.scopeId,
            regionId: b.regionId,
            roomId: b.roomId,
            periodDocId: b.periodDocId,
            periodKey: b.periodKey,
            periodLabel: b.periodLabel,
            startsAtMs: b.startsAtMs,
            endsAtMs: b.endsAtMs,
            status: b.status,
            entries: entriesMap,
            updatedAtIso: b.updatedAtIso,
          };
          recomputeRanksAndMovement(restored, false);
          targetMap.set(pair[0], restored);
        }
      };
      restoreBucketList(parsed.activeBuckets, activeBuckets);
      restoreBucketList(parsed.historicalBuckets, historicalBuckets);
    } catch {
      // Ignore corrupt or missing disk snapshot
    }
  }

  restoreStateFromDiskSync();

  return {
    getLeaderboard,
    getHistory,
    recordVerifiedGift,
    applyVerifiedGiftDirect,
    recordEngagement,
    reverseGiftTransaction,
    applyAdminScoreAdjustment,
    getAuditLogs,
    getBadgesForUsers,
    getRulesPayload,
    updateRulesConfig,
    registerSseSubscriber,
    startBackgroundRolloverLoop,
    finalizeExpiredPeriods: (ts?: number) =>
      enqueueWrite(() => finalizeExpiredPeriodsInternal(ts ?? nowMs())),
    seedTestState,
    upsertLiveRoomSummary,
    recordNewFollower,
    recordPkOutcome,
    getRoomTopSupporters,
    getHourTopRoomId,
  };
}

function parseCategory(raw: unknown): RankingCategory {
  if (raw === 'room' || raw === 'region_room') return 'region_room';
  if (raw === 'popularity') return 'popularity';
  if (raw === 'rich') return 'rich';
  return 'region_room';
}

function parsePeriod(raw: unknown): RankingPeriod {
  if (raw === 'daily') return 'daily';
  if (raw === 'weekly') return 'weekly';
  if (raw === 'all_time') return 'all_time';
  return 'hourly';
}

export const rankingEngine = createRankingEngine();
export { parseCategory as parseRankingCategory, parsePeriod as parseRankingPeriod };
