import crypto from 'node:crypto';
import {
  fetchFirestoreDocument,
  getFirestoreAuthToken,
  HttpError,
  runFirestoreCollectionQuery,
  upsertFirestoreDocumentWithServiceAccount,
  verifyApprovedMemberProfile,
  type VerifiedMemberIdentity,
} from './authAndConfig.ts';
import { rankingEngine } from './rankingService.ts';
import {
  computeDistanceKm,
  computeLocationProximityScore,
  doesHostMatchNearbyCity,
  getRegionDisplayLabel,
  inferCountryFromLocation,
  inferRegionFromLocation,
  isSoloLiveRoomType,
  normalizeCityKey,
} from '../src/utils/rankingBadges.ts';
import type {
  DiscoveryBadgeType,
  DiscoveryCategory,
  DiscoveryFeedResponse,
  DiscoveryRoomCardItem,
  DiscoveryTab,
  LiveRoomType,
  PkBattle,
  RoomTopSupporterItem,
} from '../src/types/community.ts';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{2,128}$/;
const VIEWER_TTL_MS = 45_000;
const NEWBIE_BOOST_DURATION_MS = 30 * 60_000;
const NEWBIE_BOOST_POINTS = 2500;
const PK_BONUS_POINTS = 600;
const DEFAULT_PK_DURATION_SEC = 180;

interface ServerLiveRoomRecord {
  id: string;
  title: string;
  roomType: LiveRoomType;
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  hostBigoId: string;
  coverUrl: string;
  category: string;
  activeEventTitle: string;
  maxSeats: number;
  accessMode: 'public' | 'private';
  isRestricted: boolean;
  isActive: boolean;
  startedAtMs: number;
  pkBattleId: string;
  pkWins: number;
  recentGiftDiamonds: number;
  diamondScore: number;
  heartCount: number;
  chatAndLikes: number;
  peakViewers: number;
  regionId: string;
  city: string;
  country: string;
  lat?: number;
  lng?: number;
  updatedAtMs: number;
}

interface ActiveViewerRecord {
  uid: string;
  displayName: string;
  avatarUrl: string;
  lastSeenMs: number;
}

interface MemberLite {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  userLevel: number;
  vipLevel: number;
  city: string;
  country: string;
  lat?: number;
  lng?: number;
}

interface PkBattleRecord extends PkBattle {
  mode?: 'invite' | 'random';
}

function parseTimestampMs(raw: unknown, fallbackMs: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return fallbackMs;
}

function parseValidCoords(
  rawLat: unknown,
  rawLng: unknown
): { lat: number; lng: number } | null {
  const lat = typeof rawLat === 'number' ? rawLat : Number(rawLat);
  const lng = typeof rawLng === 'number' ? rawLng : Number(rawLng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return { lat, lng };
}

function normalizeRoomType(raw: unknown): LiveRoomType {
  if (
    raw === 'standard_live' ||
    raw === 'camera' ||
    raw === 'multi_guest' ||
    raw === 'voice' ||
    raw === 'game_live' ||
    raw === 'video'
  ) {
    return raw;
  }
  if (raw === 'video_room') return 'video';
  return 'standard_live';
}

function normalizeDiscoveryTab(raw: unknown): DiscoveryTab {
  if (
    raw === 'follow' ||
    raw === 'popular' ||
    raw === 'featured' ||
    raw === 'explore' ||
    raw === 'nearby'
  ) {
    return raw;
  }
  return 'popular';
}

function normalizeDiscoveryCategory(raw: unknown): DiscoveryCategory {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'music') return 'Music';
  if (s === 'chat') return 'Chat';
  if (s === 'gaming') return 'Gaming';
  if (s === 'pk') return 'PK';
  return 'All';
}

function formatRoomTypeLabel(roomType: LiveRoomType): string {
  switch (roomType) {
    case 'voice':
      return 'Voice Room';
    case 'game_live':
      return 'Game LIVE';
    case 'camera':
    case 'multi_guest':
      return 'Multi-Guest';
    case 'video':
      return 'Video Room';
    case 'standard_live':
    default:
      return 'LIVE';
  }
}

function matchesDiscoveryCategory(
  room: ServerLiveRoomRecord,
  isInPk: boolean,
  category: DiscoveryCategory
): boolean {
  if (category === 'All') return true;
  const catLower = `${room.category} ${room.title}`.toLowerCase();
  if (category === 'PK') {
    return isInPk || catLower.includes('pk');
  }
  if (category === 'Music') {
    return (
      catLower.includes('music') ||
      catLower.includes('sing') ||
      catLower.includes('karaoke') ||
      catLower.includes('jam') ||
      catLower.includes('acoustic') ||
      room.roomType === 'voice'
    );
  }
  if (category === 'Gaming') {
    return (
      room.roomType === 'game_live' ||
      catLower.includes('game') ||
      catLower.includes('gaming') ||
      catLower.includes('mlbb') ||
      catLower.includes('valorant')
    );
  }
  if (category === 'Chat') {
    return (
      catLower.includes('chat') ||
      catLower.includes('chill') ||
      catLower.includes('kwentuhan') ||
      catLower.includes('tambay') ||
      catLower.includes('talk') ||
      room.roomType === 'multi_guest' ||
      room.roomType === 'video'
    );
  }
  return true;
}

export function createDiscoveryAndPkEngine() {
  const roomsById = new Map<string, ServerLiveRoomRecord>();
  const viewersByRoomId = new Map<string, Map<string, ActiveViewerRecord>>();
  const pkBattlesById = new Map<string, PkBattleRecord>();
  const followsByFollower = new Map<string, Set<string>>();
  const memberCache = new Map<string, MemberLite>();
  const endedAtByRoomId = new Map<string, number>();

  let hydratedAtMs = 0;
  let hydrationInFlight: Promise<void> | null = null;

  async function hydrateFromFirestoreIfNeeded(fallbackBearer?: string): Promise<void> {
    const now = Date.now();
    if (hydratedAtMs > 0 && now - hydratedAtMs < 30_000) {
      return;
    }
    if (hydrationInFlight) {
      return hydrationInFlight;
    }

    hydrationInFlight = (async () => {
      try {
        const token = (await getFirestoreAuthToken(fallbackBearer)) || fallbackBearer || '';
        if (!token) return;

        const [roomRows, pkRows, followRows, memberRows] = await Promise.all([
          runFirestoreCollectionQuery('liveRooms', token, { limit: 150 }).catch(() => []),
          runFirestoreCollectionQuery('pkBattles', token, { limit: 80 }).catch(() => []),
          runFirestoreCollectionQuery('follows', token, { limit: 400 }).catch(() => []),
          runFirestoreCollectionQuery('memberDirectory', token, {
            limit: 300,
            whereEqual: { fieldPath: 'accountStatus', value: 'approved' },
          }).catch(() => []),
        ]);

        for (const row of memberRows) {
          const d = row.data;
          const uid = String(d.uid || row.id);
          if (!uid) continue;
          memberCache.set(uid, {
            uid,
            username: String(d.username || 'member'),
            displayName: String(d.displayName || d.username || 'HIRAYA Member'),
            avatarUrl: String(d.profilePicture || '/hiraya-emblem.svg'),
            userLevel: Math.max(1, Number(d.userLevel ?? 1) || 1),
            vipLevel: Math.max(0, Number(d.vipLevel ?? 0) || 0),
            city: String(d.city || ''),
            country: String(d.country || 'Philippines'),
          });
        }

        for (const row of followRows) {
          const d = row.data;
          const followerUid = String(d.followerUid || '');
          const followingUid = String(d.targetUid || d.followingUid || '');
          if (!followerUid || !followingUid) continue;
          let set = followsByFollower.get(followerUid);
          if (!set) {
            set = new Set<string>();
            followsByFollower.set(followerUid, set);
          }
          set.add(followingUid);
        }

        for (const row of roomRows) {
          const d = row.data;
          const id = String(d.id || row.id);
          if (!id) continue;
          const existing = roomsById.get(id);
          const isActive = Boolean(d.isActive);
          const docUpdatedMs = parseTimestampMs(d.updatedAt ?? d.updatedAtIso, 0);
          const endedAtMs = endedAtByRoomId.get(id) ?? 0;
          if (endedAtMs > 0) {
            if (now - endedAtMs < 90_000 && isActive && docUpdatedMs <= endedAtMs) {
              continue;
            }
            if (now - endedAtMs >= 90_000 || !isActive) {
              endedAtByRoomId.delete(id);
            }
          }
          // Do not overwrite fresher in-memory updates or revive locally ended rooms,
          // unless Firestore explicitly reports the room has ended after initial hydration.
          if (
            existing &&
            existing.updatedAtMs > docUpdatedMs &&
            !(existing.isActive && !isActive && now - existing.updatedAtMs > 10_000)
          ) {
            continue;
          }
          const hostUid = String(d.hostUid || '');
          const hostProf = memberCache.get(hostUid);
          const city = hostProf?.city || '';
          const country = hostProf?.country || 'Philippines';
          const regionId = inferRegionFromLocation(city, country, String(d.category || ''));
          const startedAtMs = parseTimestampMs(d.createdAt ?? d.startedAtMs, now - 60_000);
          const updatedAtMs = parseTimestampMs(d.updatedAt ?? d.updatedAtIso, startedAtMs);

          const rec: ServerLiveRoomRecord = {
            id,
            title: String(d.title || 'Live Room'),
            roomType: normalizeRoomType(d.roomType),
            hostUid,
            hostName: String(d.hostName || hostProf?.displayName || 'HIRAYA Host'),
            hostAvatar: String(d.hostAvatar || hostProf?.avatarUrl || '/hiraya-emblem.svg'),
            hostBigoId: String(d.hostBigoId || ''),
            coverUrl: String(d.coverUrl || d.hostAvatar || '/hiraya-emblem.svg'),
            category: String(d.category || 'Chat'),
            activeEventTitle: String(d.activeEventTitle || ''),
            maxSeats: Math.max(0, Math.min(12, Number(d.maxSeats ?? 0))),
            accessMode: d.accessMode === 'private' ? 'private' : 'public',
            isRestricted: Boolean(d.isRestricted),
            isActive,
            startedAtMs,
            pkBattleId: String(d.pkBattleId || ''),
            pkWins: existing?.pkWins ?? 0,
            recentGiftDiamonds: Math.max(
              existing?.recentGiftDiamonds ?? 0,
              Number(d.diamondScore ?? 0)
            ),
            diamondScore: Math.max(existing?.diamondScore ?? 0, Number(d.diamondScore ?? 0)),
            heartCount: Math.max(existing?.heartCount ?? 0, Number(d.heartCount ?? 0)),
            chatAndLikes: existing?.chatAndLikes ?? Math.max(0, Number(d.heartCount ?? 0)),
            peakViewers: Math.max(existing?.peakViewers ?? 0, Number(d.peakViewers ?? 0)),
            regionId,
            city,
            country,
            updatedAtMs,
          };
          roomsById.set(id, rec);

          if (rec.isActive) {
            rankingEngine.upsertLiveRoomSummary(
              {
                id: rec.id,
                title: rec.title,
                hostUid: rec.hostUid,
                hostName: rec.hostName,
                hostAvatar: rec.hostAvatar,
                category: rec.category,
                regionId: rec.regionId,
                isActive: true,
                activeEventTitle: rec.activeEventTitle,
              },
              getSingleRoomOwnViewerCount(rec.id, now),
              rec.pkWins
            );
          }
        }

        for (const row of pkRows) {
          const d = row.data;
          const id = String(d.id || row.id);
          if (!id || pkBattlesById.has(id)) continue;
          const status = (
            d.status === 'active' ||
            d.status === 'ended' ||
            d.status === 'declined'
              ? d.status
              : 'pending'
          ) as PkBattle['status'];
          pkBattlesById.set(id, {
            id,
            challengerRoomId: String(d.challengerRoomId || ''),
            challengerUid: String(d.challengerUid || ''),
            challengerName: String(d.challengerName || ''),
            challengerAvatar: String(d.challengerAvatar || ''),
            challengerScore: Math.max(0, Number(d.challengerScore ?? 0)),
            opponentRoomId: String(d.opponentRoomId || ''),
            opponentUid: String(d.opponentUid || ''),
            opponentName: String(d.opponentName || ''),
            opponentAvatar: String(d.opponentAvatar || ''),
            opponentScore: Math.max(0, Number(d.opponentScore ?? 0)),
            status,
            durationSec: Math.max(30, Number(d.durationSec ?? DEFAULT_PK_DURATION_SEC)),
            startedAtMs: Number(d.startedAtMs ?? 0),
            endsAtMs: Number(d.endsAtMs ?? 0),
            winnerUid: String(d.winnerUid || ''),
            createdAtIso: String(d.createdAtIso || ''),
          });
        }

        hydratedAtMs = Date.now();
      } finally {
        hydrationInFlight = null;
      }
    })();

    return hydrationInFlight;
  }

  function sweepExpiredViewersAndPk(nowMs: number): void {
    for (const [roomId, viewerMap] of viewersByRoomId.entries()) {
      for (const [uid, v] of viewerMap.entries()) {
        if (nowMs - v.lastSeenMs > VIEWER_TTL_MS) {
          viewerMap.delete(uid);
        }
      }
      if (viewerMap.size === 0) {
        viewersByRoomId.delete(roomId);
      }
    }

    for (const battle of pkBattlesById.values()) {
      if (
        battle.status === 'active' &&
        battle.endsAtMs > 0 &&
        nowMs >= battle.endsAtMs
      ) {
        finalizePkBattleInternal(battle, nowMs);
      }
    }
  }

  function finalizePkBattleInternal(battle: PkBattleRecord, nowMs: number): void {
    if (battle.status === 'ended') return;
    const winnerUid =
      battle.challengerScore > battle.opponentScore
        ? battle.challengerUid
        : battle.opponentScore > battle.challengerScore
          ? battle.opponentUid
          : 'draw';
    battle.status = 'ended';
    battle.winnerUid = winnerUid;

    const cRoom = roomsById.get(battle.challengerRoomId);
    const oRoom = roomsById.get(battle.opponentRoomId);
    if (cRoom && cRoom.pkBattleId === battle.id) {
      cRoom.pkBattleId = '';
      if (winnerUid === battle.challengerUid) cRoom.pkWins += 1;
      cRoom.updatedAtMs = nowMs;
    }
    if (oRoom && oRoom.pkBattleId === battle.id) {
      oRoom.pkBattleId = '';
      if (winnerUid === battle.opponentUid) oRoom.pkWins += 1;
      oRoom.updatedAtMs = nowMs;
    }

    rankingEngine.recordPkOutcome({
      battleId: battle.id,
      challengerUid: battle.challengerUid,
      challengerRoomId: battle.challengerRoomId,
      opponentUid: battle.opponentUid,
      opponentRoomId: battle.opponentRoomId,
      winnerUid,
    });

    void upsertFirestoreDocumentWithServiceAccount(
      `pkBattles/${battle.id}`,
      { status: 'ended', winnerUid },
      ['status', 'winnerUid']
    ).catch(() => {});
  }

  function getActivePkForRoom(roomId: string): PkBattleRecord | null {
    const room = roomsById.get(roomId);
    if (room?.pkBattleId) {
      const linked = pkBattlesById.get(room.pkBattleId);
      if (linked && linked.status === 'active') return linked;
    }
    for (const battle of pkBattlesById.values()) {
      if (
        battle.status === 'active' &&
        (battle.challengerRoomId === roomId || battle.opponentRoomId === roomId)
      ) {
        return battle;
      }
    }
    return null;
  }

  function getSingleRoomOwnViewerCount(roomId: string, nowMs: number): number {
    const room = roomsById.get(roomId);
    if (!room || !room.isActive) return 0;
    const map = viewersByRoomId.get(roomId);
    let activeCount = 0;
    if (map) {
      for (const v of map.values()) {
        if (nowMs - v.lastSeenMs <= VIEWER_TTL_MS) {
          activeCount += 1;
        }
      }
    }
    return Math.max(1, activeCount);
  }

  function getEffectiveActiveViewers(roomId: string, nowMs: number): number {
    const ownRoom = roomsById.get(roomId);
    if (!ownRoom || !ownRoom.isActive) return 0;

    const uids = new Set<string>();
    uids.add(ownRoom.hostUid);
    const ownMap = viewersByRoomId.get(roomId);
    if (ownMap) {
      for (const v of ownMap.values()) {
        if (nowMs - v.lastSeenMs <= VIEWER_TTL_MS) {
          uids.add(v.uid);
        }
      }
    }

    // If inside an active PK battle, hosts & viewers share combined audience across both rooms
    const activePk = getActivePkForRoom(roomId);
    if (activePk) {
      const partnerRoomId =
        activePk.challengerRoomId === roomId
          ? activePk.opponentRoomId
          : activePk.challengerRoomId;
      const partnerRoom = roomsById.get(partnerRoomId);
      if (partnerRoom && partnerRoom.isActive) {
        uids.add(partnerRoom.hostUid);
        const partnerMap = viewersByRoomId.get(partnerRoomId);
        if (partnerMap) {
          for (const v of partnerMap.values()) {
            if (nowMs - v.lastSeenMs <= VIEWER_TTL_MS) {
              uids.add(v.uid);
            }
          }
        }
      }
    }

    return Math.max(1, uids.size);
  }

  function computeRoomHeatMetrics(room: ServerLiveRoomRecord, nowMs: number) {
    const activePk = getActivePkForRoom(room.id);
    const isInPk = Boolean(activePk);
    const activeViewers = getEffectiveActiveViewers(room.id, nowMs);
    const elapsedMs = Math.max(0, nowMs - room.startedAtMs);
    const isNew = room.isActive && elapsedMs <= NEWBIE_BOOST_DURATION_MS;
    const newbieBoostRemainingMs = isNew
      ? Math.max(0, NEWBIE_BOOST_DURATION_MS - elapsedMs)
      : 0;
    const newbieBoost = isNew ? NEWBIE_BOOST_POINTS : 0;
    const pkBonus = isInPk ? PK_BONUS_POINTS : 0;

    // Exact requested Heat Formula:
    // heatScore = (recentGiftDiamonds * 10) + (activeViewers * 2) + chatAndLikes + pkBonus + newbieBoost
    const heatScore =
      Math.max(0, Math.round(room.recentGiftDiamonds)) * 10 +
      Math.max(0, Math.round(activeViewers)) * 2 +
      Math.max(0, Math.round(room.chatAndLikes)) +
      pkBonus +
      newbieBoost;

    return {
      isInPk,
      activeViewers,
      isNew,
      newbieBoostRemainingMs,
      newbieBoost,
      pkBonus,
      heatScore,
    };
  }

  async function ensureRoomLoaded(
    roomId: string,
    bearerToken: string
  ): Promise<ServerLiveRoomRecord | null> {
    const existing = roomsById.get(roomId);
    if (existing) return existing;

    const doc = await fetchFirestoreDocument(`liveRooms/${roomId}`, bearerToken).catch(
      () => null
    );
    if (!doc) return null;

    const now = Date.now();
    const hostUid = String(doc.hostUid || '');
    const hostProf = memberCache.get(hostUid);
    const city = hostProf?.city || '';
    const country = hostProf?.country || 'Philippines';
    const regionId = inferRegionFromLocation(city, country, String(doc.category || ''));
    const startedAtMs = parseTimestampMs(doc.createdAt ?? doc.startedAtMs, now - 60_000);

    const rec: ServerLiveRoomRecord = {
      id: roomId,
      title: String(doc.title || 'Live Room'),
      roomType: normalizeRoomType(doc.roomType),
      hostUid,
      hostName: String(doc.hostName || hostProf?.displayName || 'HIRAYA Host'),
      hostAvatar: String(doc.hostAvatar || hostProf?.avatarUrl || '/hiraya-emblem.svg'),
      hostBigoId: String(doc.hostBigoId || ''),
      coverUrl: String(doc.coverUrl || doc.hostAvatar || '/hiraya-emblem.svg'),
      category: String(doc.category || 'Chat'),
      activeEventTitle: String(doc.activeEventTitle || ''),
      maxSeats: Math.max(0, Math.min(12, Number(doc.maxSeats ?? 0))),
      accessMode: doc.accessMode === 'private' ? 'private' : 'public',
      isRestricted: Boolean(doc.isRestricted),
      isActive: Boolean(doc.isActive),
      startedAtMs,
      pkBattleId: String(doc.pkBattleId || ''),
      pkWins: 0,
      recentGiftDiamonds: Math.max(0, Number(doc.diamondScore ?? 0)),
      diamondScore: Math.max(0, Number(doc.diamondScore ?? 0)),
      heartCount: Math.max(0, Number(doc.heartCount ?? 0)),
      chatAndLikes: Math.max(0, Number(doc.heartCount ?? 0)),
      peakViewers: Math.max(0, Number(doc.peakViewers ?? 0)),
      regionId,
      city,
      country,
      updatedAtMs: now,
    };
    roomsById.set(roomId, rec);
    return rec;
  }

  async function createOrRegisterRoom(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{ ok: true; room: DiscoveryRoomCardItem }> {
    const member = await verifyApprovedMemberProfile(identity);
    const now = Date.now();
    await hydrateFromFirestoreIfNeeded(identity.rawToken);

    const roomType = normalizeRoomType(body.roomType);
    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const title = rawTitle.length >= 2 ? rawTitle.slice(0, 100) : `${member.displayName}'s Live`;
    const requestedId =
      typeof body.roomId === 'string' && VALID_ID_RE.test(body.roomId.trim())
        ? body.roomId.trim()
        : `hry_${roomType}_${now.toString(36)}_${crypto.randomBytes(2).toString('hex')}`;

    const maxSeats = Math.max(0, Math.min(12, Math.round(Number(body.maxSeats ?? 0))));
    const category =
      typeof body.category === 'string' && body.category.trim()
        ? body.category.trim().slice(0, 64)
        : roomType === 'game_live'
          ? 'Gaming'
          : roomType === 'voice'
            ? 'Music'
            : 'Chat';

    const userDoc = await fetchFirestoreDocument(`users/${identity.uid}`, identity.rawToken).catch(
      () => null
    );
    const cachedMember = memberCache.get(identity.uid);
    const bodyCoords = parseValidCoords(body.lat, body.lng);
    const city = String(
      (typeof body.city === 'string' && body.city.trim()) ||
        userDoc?.city ||
        cachedMember?.city ||
        ''
    ).trim();
    const country = String(
      (typeof body.country === 'string' && body.country.trim()) ||
        userDoc?.country ||
        cachedMember?.country ||
        'Philippines'
    ).trim();
    const hostAvatar = String(
      body.hostAvatar ||
        userDoc?.profilePicture ||
        cachedMember?.avatarUrl ||
        '/hiraya-emblem.svg'
    );
    const coverUrl = String(body.coverUrl || hostAvatar || '/hiraya-emblem.svg');
    const regionId = inferRegionFromLocation(city, country, category);
    const lat = bodyCoords?.lat ?? cachedMember?.lat;
    const lng = bodyCoords?.lng ?? cachedMember?.lng;

    memberCache.set(identity.uid, {
      uid: identity.uid,
      username: member.username,
      displayName: member.displayName,
      avatarUrl: hostAvatar,
      userLevel: Math.max(1, Number(userDoc?.userLevel ?? 1) || 1),
      vipLevel: Math.max(0, Number(userDoc?.vipLevel ?? 0) || 0),
      city,
      country,
      lat,
      lng,
    });

    // Mark stale prior rooms hosted by this member inactive so host only has one live entry
    for (const prev of roomsById.values()) {
      if (prev.hostUid === identity.uid && prev.id !== requestedId && prev.isActive) {
        endRoom(prev.id);
      }
    }

    const existing = roomsById.get(requestedId);
    const rec: ServerLiveRoomRecord = {
      id: requestedId,
      title,
      roomType,
      hostUid: identity.uid,
      hostName: member.displayName,
      hostAvatar,
      hostBigoId: member.bigoId,
      coverUrl,
      category,
      activeEventTitle:
        typeof body.activeEventTitle === 'string'
          ? body.activeEventTitle.trim().slice(0, 120)
          : '',
      maxSeats,
      accessMode: body.accessMode === 'private' ? 'private' : 'public',
      isRestricted: Boolean(body.isRestricted),
      isActive: true,
      startedAtMs: existing?.startedAtMs ?? now,
      pkBattleId: existing?.pkBattleId ?? '',
      pkWins: existing?.pkWins ?? 0,
      recentGiftDiamonds: existing?.recentGiftDiamonds ?? 0,
      diamondScore: existing?.diamondScore ?? 0,
      heartCount: existing?.heartCount ?? 0,
      chatAndLikes: existing?.chatAndLikes ?? 0,
      peakViewers: Math.max(1, existing?.peakViewers ?? 1),
      regionId,
      city,
      country,
      lat,
      lng,
      updatedAtMs: now,
    };
    endedAtByRoomId.delete(requestedId);
    roomsById.set(requestedId, rec);

    // Seed host as active viewer so room starts with live count >= 1
    let viewerMap = viewersByRoomId.get(requestedId);
    if (!viewerMap) {
      viewerMap = new Map();
      viewersByRoomId.set(requestedId, viewerMap);
    }
    viewerMap.set(identity.uid, {
      uid: identity.uid,
      displayName: member.displayName,
      avatarUrl: hostAvatar,
      lastSeenMs: now,
    });

    rankingEngine.upsertLiveRoomSummary(
      {
        id: rec.id,
        title: rec.title,
        hostUid: rec.hostUid,
        hostName: rec.hostName,
        hostAvatar: rec.hostAvatar,
        category: rec.category,
        regionId: rec.regionId,
        isActive: true,
        activeEventTitle: rec.activeEventTitle,
      },
      1,
      rec.pkWins
    );

    // Best-effort SA sync (skipped cleanly if SA env is not configured)
    void upsertFirestoreDocumentWithServiceAccount(
      `liveRooms/${requestedId}`,
      {
        id: rec.id,
        title: rec.title,
        roomType: rec.roomType,
        hostUid: rec.hostUid,
        hostName: rec.hostName,
        hostAvatar: rec.hostAvatar,
        hostBigoId: rec.hostBigoId,
        coverUrl: rec.coverUrl,
        category: rec.category,
        activeEventTitle: rec.activeEventTitle,
        maxSeats: rec.maxSeats,
        accessMode: rec.accessMode,
        isRestricted: rec.isRestricted,
        isActive: true,
        pkBattleId: rec.pkBattleId,
        diamondScore: rec.diamondScore,
        heartCount: rec.heartCount,
        peakViewers: rec.peakViewers,
        updatedAtIso: new Date(now).toISOString(),
      },
      [
        'id',
        'title',
        'roomType',
        'hostUid',
        'hostName',
        'hostAvatar',
        'coverUrl',
        'category',
        'isActive',
        'updatedAtIso',
      ]
    ).catch(() => {});

    return {
      ok: true,
      room: toDiscoveryCard(rec, now, new Set(), null),
    };
  }

  function touchRoom(roomId: string, hostUid?: string): void {
    const rec = roomsById.get(roomId);
    const now = Date.now();
    if (rec) {
      rec.isActive = true;
      rec.updatedAtMs = now;
      if (hostUid) {
        let vMap = viewersByRoomId.get(roomId);
        if (!vMap) {
          vMap = new Map();
          viewersByRoomId.set(roomId, vMap);
        }
        vMap.set(hostUid, {
          uid: hostUid,
          displayName: rec.hostName,
          avatarUrl: rec.hostAvatar,
          lastSeenMs: now,
        });
      }
    }
  }

  function endRoom(roomId: string): void {
    const now = Date.now();
    endedAtByRoomId.set(roomId, now);
    for (const [id, ts] of endedAtByRoomId.entries()) {
      if (now - ts > 120_000) endedAtByRoomId.delete(id);
    }
    const rec = roomsById.get(roomId);
    if (rec) {
      rec.isActive = false;
      rec.pkBattleId = '';
      rec.updatedAtMs = now;
      rankingEngine.upsertLiveRoomSummary(
        {
          id: rec.id,
          title: rec.title,
          hostUid: rec.hostUid,
          hostName: rec.hostName,
          hostAvatar: rec.hostAvatar,
          category: rec.category,
          regionId: rec.regionId,
          isActive: false,
          activeEventTitle: rec.activeEventTitle,
        },
        0,
        rec.pkWins
      );
    }
    viewersByRoomId.delete(roomId);

    for (const battle of pkBattlesById.values()) {
      if (
        (battle.status === 'active' || battle.status === 'pending') &&
        (battle.challengerRoomId === roomId || battle.opponentRoomId === roomId)
      ) {
        if (battle.status === 'active') {
          finalizePkBattleInternal(battle, now);
        } else {
          battle.status = 'declined';
        }
      }
    }
  }

  async function recordViewerHeartbeat(
    identity: VerifiedMemberIdentity,
    roomId: string
  ): Promise<{ ok: true; activeViewers: number; heatScore: number }> {
    const member = await verifyApprovedMemberProfile(identity);
    const cleanRoomId = roomId.trim();
    if (!VALID_ID_RE.test(cleanRoomId)) {
      throw new HttpError(400, 'Valid roomId is required.');
    }

    const now = Date.now();
    sweepExpiredViewersAndPk(now);
    const room = await ensureRoomLoaded(cleanRoomId, identity.rawToken);
    if (!room || !room.isActive) {
      return { ok: true, activeViewers: 0, heatScore: 0 };
    }

    let vMap = viewersByRoomId.get(cleanRoomId);
    if (!vMap) {
      vMap = new Map();
      viewersByRoomId.set(cleanRoomId, vMap);
    }
    const avatarUrl = memberCache.get(identity.uid)?.avatarUrl || '/hiraya-emblem.svg';
    vMap.set(identity.uid, {
      uid: identity.uid,
      displayName: member.displayName,
      avatarUrl,
      lastSeenMs: now,
    });

    const metrics = computeRoomHeatMetrics(room, now);
    room.peakViewers = Math.max(room.peakViewers, metrics.activeViewers);
    room.updatedAtMs = now;

    rankingEngine.upsertLiveRoomSummary(
      {
        id: room.id,
        title: room.title,
        hostUid: room.hostUid,
        hostName: room.hostName,
        hostAvatar: room.hostAvatar,
        category: room.category,
        regionId: room.regionId,
        isActive: true,
        activeEventTitle: room.activeEventTitle,
      },
      metrics.activeViewers,
      room.pkWins
    );

    return {
      ok: true,
      activeViewers: metrics.activeViewers,
      heatScore: metrics.heatScore,
    };
  }

  async function removeViewer(
    identity: VerifiedMemberIdentity,
    roomId: string
  ): Promise<{ ok: true }> {
    const cleanRoomId = roomId.trim();
    if (!VALID_ID_RE.test(cleanRoomId)) return { ok: true };
    const vMap = viewersByRoomId.get(cleanRoomId);
    if (vMap) {
      vMap.delete(identity.uid);
      if (vMap.size === 0) viewersByRoomId.delete(cleanRoomId);
    }
    const room = roomsById.get(cleanRoomId);
    if (room && room.isActive) {
      const activeViewers = getEffectiveActiveViewers(cleanRoomId, Date.now());
      rankingEngine.upsertLiveRoomSummary(
        {
          id: room.id,
          title: room.title,
          hostUid: room.hostUid,
          hostName: room.hostName,
          hostAvatar: room.hostAvatar,
          category: room.category,
          regionId: room.regionId,
          isActive: true,
          activeEventTitle: room.activeEventTitle,
        },
        activeViewers,
        room.pkWins
      );
    }
    return { ok: true };
  }

  function recordEngagementEvent(params: {
    roomId: string;
    delta: number;
  }): void {
    const rec = roomsById.get(params.roomId);
    if (!rec || !rec.isActive) return;
    rec.chatAndLikes += Math.max(0, Math.round(params.delta));
    rec.updatedAtMs = Date.now();
  }

  function recordGiftEvent(params: {
    roomId: string;
    receiverUid: string;
    diamondCost: number;
    pkBattleId?: string;
  }): void {
    const now = Date.now();
    if (params.roomId) {
      const rec = roomsById.get(params.roomId);
      if (rec) {
        rec.recentGiftDiamonds += Math.max(0, Math.round(params.diamondCost));
        rec.diamondScore += Math.max(0, Math.round(params.diamondCost));
        rec.updatedAtMs = now;
      }
    }

    const battle =
      (params.pkBattleId ? pkBattlesById.get(params.pkBattleId) : undefined) ||
      (params.roomId ? getActivePkForRoom(params.roomId) : undefined);

    if (battle && battle.status === 'active') {
      if (battle.challengerUid === params.receiverUid) {
        battle.challengerScore += Math.max(0, Math.round(params.diamondCost));
      } else if (battle.opponentUid === params.receiverUid) {
        battle.opponentScore += Math.max(0, Math.round(params.diamondCost));
      }
    }
  }

  async function recordFollowAction(
    identity: VerifiedMemberIdentity,
    targetUid: string,
    action: 'follow' | 'unfollow'
  ): Promise<{ ok: true; following: boolean }> {
    await verifyApprovedMemberProfile(identity);
    const cleanTarget = targetUid.trim();
    if (!VALID_ID_RE.test(cleanTarget) || cleanTarget === identity.uid) {
      throw new HttpError(400, 'Valid targetUid is required.');
    }

    let set = followsByFollower.get(identity.uid);
    if (!set) {
      set = new Set<string>();
      followsByFollower.set(identity.uid, set);
    }

    if (action === 'unfollow') {
      set.delete(cleanTarget);
      return { ok: true, following: false };
    }

    set.add(cleanTarget);
    const token = (await getFirestoreAuthToken(identity.rawToken)) || identity.rawToken;
    let targetProf = memberCache.get(cleanTarget);
    if (!targetProf && token) {
      const doc = await fetchFirestoreDocument(`memberDirectory/${cleanTarget}`, token).catch(
        () => null
      );
      if (doc) {
        targetProf = {
          uid: cleanTarget,
          username: String(doc.username || 'host'),
          displayName: String(doc.displayName || 'HIRAYA Host'),
          avatarUrl: String(doc.profilePicture || '/hiraya-emblem.svg'),
          userLevel: Math.max(1, Number(doc.userLevel ?? 1) || 1),
          vipLevel: Math.max(0, Number(doc.vipLevel ?? 0) || 0),
          city: String(doc.city || ''),
          country: String(doc.country || 'Philippines'),
        };
        memberCache.set(cleanTarget, targetProf);
      }
    }

    rankingEngine.recordNewFollower({
      followerUid: identity.uid,
      targetHostUid: cleanTarget,
      targetProfile: targetProf
        ? {
            uid: targetProf.uid,
            username: targetProf.username,
            displayName: targetProf.displayName,
            avatarUrl: targetProf.avatarUrl,
            userLevel: targetProf.userLevel,
            vipLevel: targetProf.vipLevel,
            city: targetProf.city,
            country: targetProf.country,
          }
        : undefined,
    });

    return { ok: true, following: true };
  }

  function toDiscoveryCard(
    room: ServerLiveRoomRecord,
    nowMs: number,
    followingSet: Set<string>,
    hourTopRoomId: string | null,
    trendingIds?: Set<string>,
    rankPosition?: number,
    viewerCoords?: { lat?: number; lng?: number }
  ): DiscoveryRoomCardItem {
    const metrics = computeRoomHeatMetrics(room, nowMs);
    const badges: DiscoveryBadgeType[] = [];
    if (hourTopRoomId && room.id === hourTopRoomId) {
      badges.push('Hour Top 1');
    }
    if (
      (trendingIds && trendingIds.has(room.id) && room.recentGiftDiamonds > 0) ||
      (metrics.heatScore >= 120 && room.recentGiftDiamonds >= 10)
    ) {
      badges.push('Trending');
    }
    if (metrics.isInPk) {
      badges.push('Room PK');
    }
    if (metrics.isNew) {
      badges.push('New');
    }

    const activePk = getActivePkForRoom(room.id);
    const countryInfo = inferCountryFromLocation(
      room.city,
      room.country,
      room.category
    );
    const distanceKm = computeDistanceKm(
      viewerCoords?.lat,
      viewerCoords?.lng,
      room.lat,
      room.lng
    );

    return {
      id: room.id,
      title: room.title,
      roomType: room.roomType,
      roomTypeLabel: formatRoomTypeLabel(room.roomType),
      hostUid: room.hostUid,
      hostName: room.hostName,
      hostAvatar: room.hostAvatar,
      coverUrl: room.coverUrl || room.hostAvatar || '/hiraya-emblem.svg',
      category: room.category,
      regionId: room.regionId,
      regionLabel: getRegionDisplayLabel(room.regionId),
      hostCity: room.city || '',
      hostCountry: countryInfo.label,
      countryCode: countryInfo.code,
      hostLat: room.lat,
      hostLng: room.lng,
      distanceKm,
      rank: rankPosition,
      activeViewers: metrics.activeViewers,
      peakViewers: Math.max(room.peakViewers, metrics.activeViewers),
      recentGiftDiamonds: room.recentGiftDiamonds,
      diamondScore: room.diamondScore,
      heartCount: room.heartCount,
      chatAndLikes: room.chatAndLikes,
      pkBonus: metrics.pkBonus,
      newbieBoost: metrics.newbieBoost,
      newbieBoostRemainingMs: metrics.newbieBoostRemainingMs,
      isNew: metrics.isNew,
      pkBattleId: activePk?.id || '',
      isInPk: metrics.isInPk,
      pkWins: room.pkWins,
      heatScore: metrics.heatScore,
      badges,
      startedAtMs: room.startedAtMs,
      isFollowingHost: followingSet.has(room.hostUid),
    };
  }

  function updateMemberLocation(
    uid: string,
    location: { city?: string; country?: string; lat?: number; lng?: number }
  ): void {
    const coords = parseValidCoords(location.lat, location.lng);
    const cleanCity = typeof location.city === 'string' ? location.city.trim().slice(0, 80) : '';
    const cleanCountry = typeof location.country === 'string' ? location.country.trim().slice(0, 80) : '';
    const prev = memberCache.get(uid);
    if (prev) {
      if (cleanCity) prev.city = cleanCity;
      if (cleanCountry) prev.country = cleanCountry;
      if (coords) {
        prev.lat = coords.lat;
        prev.lng = coords.lng;
      }
    } else if (cleanCity || cleanCountry || coords) {
      memberCache.set(uid, {
        uid,
        username: 'member',
        displayName: 'HIRAYA Member',
        avatarUrl: '/hiraya-emblem.svg',
        userLevel: 1,
        vipLevel: 0,
        city: cleanCity,
        country: cleanCountry || 'Philippines',
        lat: coords?.lat,
        lng: coords?.lng,
      });
    }

    for (const room of roomsById.values()) {
      if (room.hostUid === uid && room.isActive) {
        if (cleanCity) room.city = cleanCity;
        if (cleanCountry) room.country = cleanCountry;
        if (coords) {
          room.lat = coords.lat;
          room.lng = coords.lng;
        }
        room.regionId = inferRegionFromLocation(room.city, room.country, room.category);
      }
    }
  }

  async function getDiscoveryFeed(
    identity: VerifiedMemberIdentity,
    params: {
      tab?: unknown;
      category?: unknown;
      q?: unknown;
      city?: unknown;
      country?: unknown;
      lat?: unknown;
      lng?: unknown;
    }
  ): Promise<DiscoveryFeedResponse> {
    await verifyApprovedMemberProfile(identity);
    await hydrateFromFirestoreIfNeeded(identity.rawToken);

    const now = Date.now();
    sweepExpiredViewersAndPk(now);

    const tab = normalizeDiscoveryTab(params.tab);
    const category = normalizeDiscoveryCategory(params.category);
    const searchQuery = String(params.q || '').trim().toLowerCase();
    const callerCoords = parseValidCoords(params.lat, params.lng);
    const callerProfile = memberCache.get(identity.uid);
    const callerCity = String(params.city || callerProfile?.city || '').trim();
    const callerCountry = String(
      params.country || callerProfile?.country || 'Philippines'
    ).trim();

    const isBrowsingOwnCity =
      !callerCity ||
      !callerProfile?.city ||
      normalizeCityKey(callerCity) === normalizeCityKey(callerProfile.city);
    const viewerLat = isBrowsingOwnCity
      ? (callerCoords?.lat ?? callerProfile?.lat)
      : undefined;
    const viewerLng = isBrowsingOwnCity
      ? (callerCoords?.lng ?? callerProfile?.lng)
      : undefined;
    const callerRegion = inferRegionFromLocation(callerCity, callerCountry, '');
    const callerCountryInfo = inferCountryFromLocation(callerCity, callerCountry, '');

    const followingSet = followsByFollower.get(identity.uid) ?? new Set<string>();
    const hourTopRoomId = rankingEngine.getHourTopRoomId();

    const activeRooms = Array.from(roomsById.values()).filter((r) => r.isActive);

    // Pre-rank active rooms strictly by heat/diamond rank score; only rooms with verified gifts/diamonds qualify for Top 1-3 rank badges
    const preHeatRanked = activeRooms
      .map((r) => ({
        id: r.id,
        heat: computeRoomHeatMetrics(r, now).heatScore,
        diamonds: Math.max(r.diamondScore, r.recentGiftDiamonds),
        viewers: getEffectiveActiveViewers(r.id, now),
        startedAtMs: r.startedAtMs,
      }))
      .sort((a, b) => {
        if (b.heat !== a.heat) return b.heat - a.heat;
        if (b.diamonds !== a.diamonds) return b.diamonds - a.diamonds;
        if (b.viewers !== a.viewers) return b.viewers - a.viewers;
        return b.startedAtMs - a.startedAtMs;
      });
    const rankByRoomId = new Map<string, number>();
    let qualifiedRank = 0;
    for (const item of preHeatRanked) {
      if (item.diamonds > 0) {
        qualifiedRank += 1;
        rankByRoomId.set(item.id, qualifiedRank);
      }
    }
    const trendingIds = new Set(
      preHeatRanked
        .filter((x) => x.diamonds > 0)
        .slice(0, 3)
        .map((x) => x.id)
    );

    let filtered = activeRooms.filter((r) => {
      // Featured and Explore must ONLY show solo live streams (exclude Multi-Guest, Video Room, Voice Room, camera)
      if ((tab === 'featured' || tab === 'explore') && !isSoloLiveRoomType(r.roomType)) {
        return false;
      }
      const isInPk = Boolean(getActivePkForRoom(r.id));
      if (!matchesDiscoveryCategory(r, isInPk, category)) return false;
      if (searchQuery) {
        const hay = `${r.title} ${r.hostName} ${r.category} ${r.hostBigoId}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      if (tab === 'follow') {
        return followingSet.has(r.hostUid);
      }
      if (tab === 'nearby') {
        const dist = isBrowsingOwnCity
          ? computeDistanceKm(viewerLat, viewerLng, r.lat, r.lng)
          : undefined;
        return doesHostMatchNearbyCity({
          selectedCity: callerCity,
          hostCity: r.city,
          distanceKm: dist,
          allowRadiusMatch: isBrowsingOwnCity,
        });
      }
      return true;
    });

    if (tab === 'featured') {
      const featuredOnly = filtered.filter((r) => {
        const isInPk = Boolean(getActivePkForRoom(r.id));
        return (
          isInPk ||
          Boolean(r.activeEventTitle) ||
          r.id === hourTopRoomId ||
          r.diamondScore > 0 ||
          trendingIds.has(r.id)
        );
      });
      if (featuredOnly.length > 0) {
        filtered = featuredOnly;
      }
    }

    const cards = filtered.map((r) =>
      toDiscoveryCard(
        r,
        now,
        followingSet,
        hourTopRoomId,
        trendingIds,
        rankByRoomId.get(r.id),
        { lat: viewerLat, lng: viewerLng }
      )
    );

    if (tab === 'popular' || tab === 'featured' || tab === 'follow') {
      cards.sort((a, b) => {
        if (b.heatScore !== a.heatScore) return b.heatScore - a.heatScore;
        if (b.diamondScore !== a.diamondScore) return b.diamondScore - a.diamondScore;
        if (b.activeViewers !== a.activeViewers) return b.activeViewers - a.activeViewers;
        return b.startedAtMs - a.startedAtMs;
      });
    } else if (tab === 'explore' || tab === 'nearby') {
      cards.sort((a, b) => {
        const aProx = computeLocationProximityScore(
          {
            city: callerCity,
            regionId: callerRegion,
            countryCode: callerCountryInfo.code,
            lat: viewerLat,
            lng: viewerLng,
          },
          {
            city: a.hostCity,
            regionId: a.regionId,
            countryCode: a.countryCode,
            lat: a.hostLat,
            lng: a.hostLng,
          }
        );
        const bProx = computeLocationProximityScore(
          {
            city: callerCity,
            regionId: callerRegion,
            countryCode: callerCountryInfo.code,
            lat: viewerLat,
            lng: viewerLng,
          },
          {
            city: b.hostCity,
            regionId: b.regionId,
            countryCode: b.countryCode,
            lat: b.hostLat,
            lng: b.hostLng,
          }
        );
        if (bProx !== aProx) return bProx - aProx;
        if (a.distanceKm !== undefined && b.distanceKm !== undefined && a.distanceKm !== b.distanceKm) {
          return a.distanceKm - b.distanceKm;
        }
        if (b.heatScore !== a.heatScore) return b.heatScore - a.heatScore;
        return tab === 'nearby'
          ? b.activeViewers - a.activeViewers
          : b.startedAtMs - a.startedAtMs;
      });
    }

    const pkRooms = activeRooms.filter((r) => Boolean(getActivePkForRoom(r.id)));

    return {
      tab,
      category,
      rooms: cards,
      pkEventCount: pkRooms.length,
      activePkRoomId: pkRooms[0]?.id,
      totalActiveRooms: activeRooms.length,
      viewerCity: callerCity || undefined,
      viewerCountry: callerCountryInfo.label,
      viewerCountryCode: callerCountryInfo.code,
      viewerLat,
      viewerLng,
      serverNowMs: now,
    };
  }

  async function requestRandomPkMatch(
    identity: VerifiedMemberIdentity,
    roomId: string
  ): Promise<{
    matched: boolean;
    battle?: PkBattle;
    opponentRoom?: DiscoveryRoomCardItem;
    message?: string;
  }> {
    const member = await verifyApprovedMemberProfile(identity);
    await hydrateFromFirestoreIfNeeded(identity.rawToken);

    const cleanRoomId = roomId.trim();
    if (!VALID_ID_RE.test(cleanRoomId)) {
      throw new HttpError(400, 'Valid roomId is required.');
    }

    const now = Date.now();
    sweepExpiredViewersAndPk(now);

    const myRoom = await ensureRoomLoaded(cleanRoomId, identity.rawToken);
    if (!myRoom || !myRoom.isActive) {
      throw new HttpError(404, 'Your live room must be active to start a Random PK.');
    }
    if (myRoom.hostUid !== identity.uid && !member.isAdmin) {
      throw new HttpError(403, 'Only the room host can start a Random PK match.');
    }

    const existingBattle = getActivePkForRoom(cleanRoomId);
    if (existingBattle) {
      return {
        matched: true,
        battle: existingBattle,
        message: 'Your room is already in an active PK Battle.',
      };
    }

    // Find ANY active live room not currently in a PK battle (unranked/new hosts allowed!)
    const candidates = Array.from(roomsById.values()).filter(
      (r) =>
        r.isActive &&
        r.id !== cleanRoomId &&
        r.hostUid !== myRoom.hostUid &&
        r.accessMode !== 'private' &&
        !getActivePkForRoom(r.id)
    );

    if (candidates.length === 0) {
      return {
        matched: false,
        message:
          'No other open live rooms are free for Random PK right now. Ask another host to go live or try again in a moment!',
      };
    }

    const picked = candidates[crypto.randomInt(0, candidates.length)];
    const battleId = `pk_${now.toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
    const durationSec = DEFAULT_PK_DURATION_SEC;

    const battle: PkBattleRecord = {
      id: battleId,
      challengerRoomId: myRoom.id,
      challengerUid: myRoom.hostUid,
      challengerName: myRoom.hostName,
      challengerAvatar: myRoom.hostAvatar,
      challengerScore: 0,
      opponentRoomId: picked.id,
      opponentUid: picked.hostUid,
      opponentName: picked.hostName,
      opponentAvatar: picked.hostAvatar,
      opponentScore: 0,
      status: 'active',
      durationSec,
      startedAtMs: now,
      endsAtMs: now + durationSec * 1000,
      winnerUid: '',
      createdAtIso: new Date(now).toISOString(),
      mode: 'random',
    };

    pkBattlesById.set(battleId, battle);
    myRoom.pkBattleId = battleId;
    picked.pkBattleId = battleId;
    myRoom.updatedAtMs = now;
    picked.updatedAtMs = now;

    // Update active viewer counts across both rooms (shared PK audience!)
    const myViewers = getEffectiveActiveViewers(myRoom.id, now);
    const pickedViewers = getEffectiveActiveViewers(picked.id, now);
    rankingEngine.upsertLiveRoomSummary(
      {
        id: myRoom.id,
        title: myRoom.title,
        hostUid: myRoom.hostUid,
        hostName: myRoom.hostName,
        hostAvatar: myRoom.hostAvatar,
        category: myRoom.category,
        regionId: myRoom.regionId,
        isActive: true,
        activeEventTitle: myRoom.activeEventTitle,
      },
      myViewers,
      myRoom.pkWins
    );
    rankingEngine.upsertLiveRoomSummary(
      {
        id: picked.id,
        title: picked.title,
        hostUid: picked.hostUid,
        hostName: picked.hostName,
        hostAvatar: picked.hostAvatar,
        category: picked.category,
        regionId: picked.regionId,
        isActive: true,
        activeEventTitle: picked.activeEventTitle,
      },
      pickedViewers,
      picked.pkWins
    );

    void upsertFirestoreDocumentWithServiceAccount(`pkBattles/${battleId}`, {
      ...battle,
    }).catch(() => {});
    void upsertFirestoreDocumentWithServiceAccount(
      `liveRooms/${myRoom.id}`,
      { pkBattleId: battleId },
      ['pkBattleId']
    ).catch(() => {});
    void upsertFirestoreDocumentWithServiceAccount(
      `liveRooms/${picked.id}`,
      { pkBattleId: battleId },
      ['pkBattleId']
    ).catch(() => {});

    return {
      matched: true,
      battle,
      opponentRoom: toDiscoveryCard(picked, now, new Set(), rankingEngine.getHourTopRoomId()),
    };
  }

  async function createPkInvite(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{ battle: PkBattle }> {
    const member = await verifyApprovedMemberProfile(identity);
    await hydrateFromFirestoreIfNeeded(identity.rawToken);

    const challengerRoomId = String(body.challengerRoomId || '').trim();
    const opponentRoomId = String(body.opponentRoomId || '').trim();
    const opponentUid = String(body.opponentUid || '').trim();
    if (!VALID_ID_RE.test(challengerRoomId) || !VALID_ID_RE.test(opponentRoomId) || !VALID_ID_RE.test(opponentUid)) {
      throw new HttpError(400, 'Valid challengerRoomId, opponentRoomId, and opponentUid are required.');
    }

    const myRoom = await ensureRoomLoaded(challengerRoomId, identity.rawToken);
    if (!myRoom || !myRoom.isActive) {
      throw new HttpError(404, 'Challenger live room must be active.');
    }
    if (myRoom.hostUid !== identity.uid && !member.isAdmin) {
      throw new HttpError(403, 'Only the host can send a PK invite.');
    }

    const now = Date.now();
    const battleId =
      typeof body.battleId === 'string' && VALID_ID_RE.test(body.battleId.trim())
        ? body.battleId.trim()
        : `pk_${now.toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
    const oppRoom = await ensureRoomLoaded(opponentRoomId, identity.rawToken);
    const durationSec = Math.max(60, Math.min(600, Math.round(Number(body.durationSec ?? DEFAULT_PK_DURATION_SEC))));

    const battle: PkBattleRecord = {
      id: battleId,
      challengerRoomId,
      challengerUid: myRoom.hostUid,
      challengerName: myRoom.hostName,
      challengerAvatar: myRoom.hostAvatar,
      challengerScore: 0,
      opponentRoomId,
      opponentUid,
      opponentName: String(body.opponentName || oppRoom?.hostName || 'Host').slice(0, 60),
      opponentAvatar: String(body.opponentAvatar || oppRoom?.hostAvatar || '/hiraya-emblem.svg'),
      opponentScore: 0,
      status: 'pending',
      durationSec,
      startedAtMs: 0,
      endsAtMs: 0,
      winnerUid: '',
      createdAtIso: new Date(now).toISOString(),
      mode: 'invite',
    };
    pkBattlesById.set(battleId, battle);

    void upsertFirestoreDocumentWithServiceAccount(`pkBattles/${battleId}`, { ...battle }).catch(
      () => {}
    );

    return { battle };
  }

  async function updatePkStatus(
    identity: VerifiedMemberIdentity,
    battleId: string,
    action: unknown
  ): Promise<{ ok: true; battle: PkBattle }> {
    const member = await verifyApprovedMemberProfile(identity);
    await hydrateFromFirestoreIfNeeded(identity.rawToken);

    const cleanId = battleId.trim();
    if (!VALID_ID_RE.test(cleanId)) {
      throw new HttpError(400, 'Valid battleId is required.');
    }

    let battle = pkBattlesById.get(cleanId);
    if (!battle) {
      const doc = await fetchFirestoreDocument(`pkBattles/${cleanId}`, identity.rawToken).catch(
        () => null
      );
      if (doc) {
        battle = {
          id: cleanId,
          challengerRoomId: String(doc.challengerRoomId || ''),
          challengerUid: String(doc.challengerUid || ''),
          challengerName: String(doc.challengerName || ''),
          challengerAvatar: String(doc.challengerAvatar || ''),
          challengerScore: Math.max(0, Number(doc.challengerScore ?? 0)),
          opponentRoomId: String(doc.opponentRoomId || ''),
          opponentUid: String(doc.opponentUid || ''),
          opponentName: String(doc.opponentName || ''),
          opponentAvatar: String(doc.opponentAvatar || ''),
          opponentScore: Math.max(0, Number(doc.opponentScore ?? 0)),
          status: (doc.status || 'pending') as PkBattle['status'],
          durationSec: Math.max(30, Number(doc.durationSec ?? DEFAULT_PK_DURATION_SEC)),
          startedAtMs: Number(doc.startedAtMs ?? 0),
          endsAtMs: Number(doc.endsAtMs ?? 0),
          winnerUid: String(doc.winnerUid || ''),
          createdAtIso: String(doc.createdAtIso || ''),
        };
        pkBattlesById.set(cleanId, battle);
      }
    }

    if (!battle) {
      throw new HttpError(404, 'PK battle not found.');
    }

    const isParticipant =
      battle.challengerUid === identity.uid ||
      battle.opponentUid === identity.uid ||
      member.isAdmin;
    if (!isParticipant) {
      throw new HttpError(403, 'Only participating hosts can update this PK battle.');
    }

    const now = Date.now();
    if (action === 'accept') {
      if (battle.status === 'pending') {
        battle.status = 'active';
        battle.startedAtMs = now;
        battle.endsAtMs = now + battle.durationSec * 1000;
        const cRoom = roomsById.get(battle.challengerRoomId);
        const oRoom = roomsById.get(battle.opponentRoomId);
        if (cRoom) cRoom.pkBattleId = battle.id;
        if (oRoom) oRoom.pkBattleId = battle.id;
        void upsertFirestoreDocumentWithServiceAccount(
          `pkBattles/${battle.id}`,
          {
            status: 'active',
            startedAtMs: battle.startedAtMs,
            endsAtMs: battle.endsAtMs,
          },
          ['status', 'startedAtMs', 'endsAtMs']
        ).catch(() => {});
      }
    } else if (action === 'decline') {
      battle.status = 'declined';
      void upsertFirestoreDocumentWithServiceAccount(
        `pkBattles/${battle.id}`,
        { status: 'declined' },
        ['status']
      ).catch(() => {});
    } else if (action === 'end') {
      finalizePkBattleInternal(battle, now);
    } else {
      throw new HttpError(400, 'Unsupported PK action.');
    }

    return { ok: true, battle };
  }

  async function getActivePkBattles(
    identity: VerifiedMemberIdentity,
    roomId?: unknown
  ): Promise<{ battles: PkBattle[]; serverNowMs: number }> {
    await verifyApprovedMemberProfile(identity);
    await hydrateFromFirestoreIfNeeded(identity.rawToken);

    const now = Date.now();
    sweepExpiredViewersAndPk(now);

    const filterRoomId = typeof roomId === 'string' ? roomId.trim() : '';
    const battles = Array.from(pkBattlesById.values())
      .filter((b) => {
        if (b.status !== 'active' && b.status !== 'pending') return false;
        if (!filterRoomId) return true;
        return b.challengerRoomId === filterRoomId || b.opponentRoomId === filterRoomId;
      })
      .sort((a, b) => b.startedAtMs - a.startedAtMs || b.createdAtIso.localeCompare(a.createdAtIso));

    return { battles, serverNowMs: now };
  }

  async function getRoomTopSupporters(
    identity: VerifiedMemberIdentity,
    roomId: string
  ): Promise<{ roomId: string; supporters: RoomTopSupporterItem[]; serverNowMs: number }> {
    await verifyApprovedMemberProfile(identity);
    const cleanRoomId = roomId.trim();
    if (!VALID_ID_RE.test(cleanRoomId)) {
      throw new HttpError(400, 'Valid roomId is required.');
    }
    const supporters = rankingEngine.getRoomTopSupporters(cleanRoomId, 3);
    return {
      roomId: cleanRoomId,
      supporters,
      serverNowMs: Date.now(),
    };
  }

  return {
    createOrRegisterRoom,
    touchRoom,
    endRoom,
    recordViewerHeartbeat,
    removeViewer,
    recordEngagementEvent,
    recordGiftEvent,
    recordFollowAction,
    updateMemberLocation,
    getDiscoveryFeed,
    requestRandomPkMatch,
    createPkInvite,
    updatePkStatus,
    getActivePkBattles,
    getRoomTopSupporters,
    getEffectiveActiveViewers,
  };
}

export const discoveryAndPkEngine = createDiscoveryAndPkEngine();
