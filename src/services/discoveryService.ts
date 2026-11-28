import { auth } from '../firebase';
import { getRegionDisplayLabel, inferRegionFromLocation } from '../utils/rankingBadges';
import type {
  DiscoveryBadgeType,
  DiscoveryCategory,
  DiscoveryFeedResponse,
  DiscoveryRoomCardItem,
  DiscoveryTab,
  LiveRoom,
  MemberDirectoryProfile,
  PkBattle,
  RoomTopSupporterItem,
} from '../types/community';

const NEWBIE_BOOST_DURATION_MS = 30 * 60_000;
const NEWBIE_BOOST_POINTS = 2500;
const PK_BONUS_POINTS = 600;

async function getBearerHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchDiscoveryFeed(params: {
  tab: DiscoveryTab;
  category: DiscoveryCategory;
  q?: string;
  city?: string;
}): Promise<DiscoveryFeedResponse> {
  const headers = await getBearerHeaders();
  const qs = new URLSearchParams({
    tab: params.tab,
    category: params.category,
    ...(params.q ? { q: params.q } : {}),
    ...(params.city ? { city: params.city } : {}),
  });
  const res = await fetch(`/api/discovery/feed?${qs.toString()}`, {
    headers: { Authorization: headers.Authorization },
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => ({}))) as DiscoveryFeedResponse & { error?: string };
  if (!res.ok) {
    throw new Error(body.error || 'Unable to load discovery feed.');
  }
  return body;
}

export async function registerLiveRoomOnServer(payload: {
  roomId: string;
  title: string;
  roomType: LiveRoom['roomType'];
  hostAvatar?: string;
  coverUrl?: string;
  category?: string;
  activeEventTitle?: string;
  maxSeats?: number;
  accessMode?: 'public' | 'private';
  isRestricted?: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const token = await user.getIdToken();
    await fetch('/api/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-fatal background sync
  }
}

export async function sendViewerHeartbeatToServer(
  roomId: string
): Promise<{ activeViewers: number; heatScore: number } | null> {
  const user = auth.currentUser;
  if (!user || !roomId) return null;
  try {
    const token = await user.getIdToken();
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/viewer-heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    });
    if (!res.ok) return null;
    return (await res.json()) as { activeViewers: number; heatScore: number };
  } catch {
    return null;
  }
}

export async function leaveViewerOnServer(roomId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !roomId) return;
  try {
    const token = await user.getIdToken();
    await fetch(`/api/rooms/${encodeURIComponent(roomId)}/viewer-leave`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
      keepalive: true,
    });
  } catch {
    // Non-fatal cleanup
  }
}

export async function fetchRoomTopSupporters(
  roomId: string
): Promise<RoomTopSupporterItem[]> {
  const user = auth.currentUser;
  if (!user || !roomId) return [];
  try {
    const token = await user.getIdToken();
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/top-supporters`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { supporters?: RoomTopSupporterItem[] };
    return Array.isArray(data.supporters) ? data.supporters : [];
  } catch {
    return [];
  }
}

export async function fetchActivePkBattlesFromServer(
  roomId?: string
): Promise<PkBattle[]> {
  const user = auth.currentUser;
  if (!user) return [];
  try {
    const token = await user.getIdToken();
    const qs = roomId ? `?roomId=${encodeURIComponent(roomId)}` : '';
    const res = await fetch(`/api/pk/active${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { battles?: PkBattle[] };
    return Array.isArray(data.battles) ? data.battles : [];
  } catch {
    return [];
  }
}

export async function requestRandomPkMatchOnServer(roomId: string): Promise<{
  matched: boolean;
  battle?: PkBattle;
  opponentRoom?: DiscoveryRoomCardItem;
  message?: string;
}> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/pk/random-match', {
    method: 'POST',
    headers,
    body: JSON.stringify({ roomId }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    matched?: boolean;
    battle?: PkBattle;
    opponentRoom?: DiscoveryRoomCardItem;
    message?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(body.error || 'Unable to start Random PK match.');
  }
  return {
    matched: Boolean(body.matched),
    battle: body.battle,
    opponentRoom: body.opponentRoom,
    message: body.message,
  };
}

export async function createPkInviteOnServer(payload: {
  battleId?: string;
  challengerRoomId: string;
  opponentRoomId: string;
  opponentUid: string;
  opponentName: string;
  opponentAvatar: string;
  durationSec?: number;
}): Promise<PkBattle | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/pk/invite', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { battle?: PkBattle };
    return data.battle ?? null;
  } catch {
    return null;
  }
}

export async function updatePkStatusOnServer(
  battleId: string,
  action: 'accept' | 'decline' | 'end'
): Promise<PkBattle | null> {
  const user = auth.currentUser;
  if (!user || !battleId) return null;
  try {
    const token = await user.getIdToken();
    const res = await fetch(`/api/pk/${encodeURIComponent(battleId)}/status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { battle?: PkBattle };
    return data.battle ?? null;
  } catch {
    return null;
  }
}

export async function syncFollowToServer(
  targetUid: string,
  action: 'follow' | 'unfollow'
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !targetUid) return;
  try {
    const token = await user.getIdToken();
    await fetch('/api/social/follow', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ targetUid, action }),
    });
  } catch {
    // Non-fatal follow ranking sync
  }
}

function formatFallbackRoomTypeLabel(
  roomType: LiveRoom['roomType'],
  isInPk: boolean
): string {
  if (isInPk) return 'Room PK';
  switch (roomType) {
    case 'voice':
      return 'Voice Room';
    case 'game_live':
      return 'Game Live';
    case 'multi_guest':
      return 'Multi-Guest';
    case 'video':
    case 'camera':
    default:
      return 'Video Room';
  }
}

/**
 * Deterministic instant-render fallback using the exact backend heat formula
 * while the Express feed fetches or during brief network interruptions.
 */
export function buildLocalFallbackDiscoveryFeed(params: {
  tab: DiscoveryTab;
  category: DiscoveryCategory;
  q?: string;
  viewerUid: string;
  viewerCity?: string;
  rooms: LiveRoom[];
  members: MemberDirectoryProfile[];
  followingUids: Set<string>;
  pkBattles: PkBattle[];
  nowMs?: number;
}): DiscoveryFeedResponse {
  const now = params.nowMs ?? Date.now();
  const memberByUid = new Map<string, MemberDirectoryProfile>();
  for (const m of params.members) memberByUid.set(m.uid, m);

  const activePkByRoom = new Map<string, PkBattle>();
  for (const b of params.pkBattles) {
    if (b.status !== 'active') continue;
    if (b.challengerRoomId) activePkByRoom.set(b.challengerRoomId, b);
    if (b.opponentRoomId) activePkByRoom.set(b.opponentRoomId, b);
  }

  const callerRegion = inferRegionFromLocation(params.viewerCity || '', 'Philippines', '');
  const search = (params.q || '').trim().toLowerCase();

  const activeRooms = params.rooms.filter((r) => r.isActive);
  let topHourRoomId: string | null = null;
  let bestDiamonds = 0;
  for (const r of activeRooms) {
    const d = Math.max(0, Number(r.diamondScore ?? 0));
    if (d > bestDiamonds) {
      bestDiamonds = d;
      topHourRoomId = r.id;
    }
  }

  const cards: DiscoveryRoomCardItem[] = [];
  for (const r of activeRooms) {
    const activePk = activePkByRoom.get(r.id) || (r.pkBattleId ? activePkByRoom.get(r.id) : undefined);
    const isInPk = Boolean(activePk);
    const catLower = `${r.category || ''} ${r.title || ''}`.toLowerCase();

    if (params.category === 'PK' && !isInPk && !catLower.includes('pk')) continue;
    if (
      params.category === 'Music' &&
      !catLower.includes('music') &&
      !catLower.includes('sing') &&
      !catLower.includes('karaoke') &&
      r.roomType !== 'voice'
    ) {
      continue;
    }
    if (
      params.category === 'Gaming' &&
      r.roomType !== 'game_live' &&
      !catLower.includes('game') &&
      !catLower.includes('gaming')
    ) {
      continue;
    }
    if (
      params.category === 'Chat' &&
      !catLower.includes('chat') &&
      !catLower.includes('chill') &&
      !catLower.includes('tambay') &&
      r.roomType !== 'multi_guest' &&
      r.roomType !== 'video'
    ) {
      continue;
    }

    if (search) {
      const hay = `${r.title} ${r.hostName} ${r.category || ''} ${r.hostBigoId || ''}`.toLowerCase();
      if (!hay.includes(search)) continue;
    }

    if (
      params.tab === 'follow' &&
      !params.followingUids.has(r.hostUid) &&
      r.hostUid !== params.viewerUid
    ) {
      continue;
    }

    const hostMember = memberByUid.get(r.hostUid);
    const regionId = inferRegionFromLocation(
      hostMember?.city || '',
      hostMember?.country || 'Philippines',
      r.category || ''
    );
    const startedAtMs = r.startedAtMs ?? (r.createdAt ? r.createdAt.toMillis() : now - 60_000);
    const elapsedMs = Math.max(0, now - startedAtMs);
    const isNew = elapsedMs <= NEWBIE_BOOST_DURATION_MS;
    const newbieBoost = isNew ? NEWBIE_BOOST_POINTS : 0;
    const newbieBoostRemainingMs = isNew ? Math.max(0, NEWBIE_BOOST_DURATION_MS - elapsedMs) : 0;
    const recentGiftDiamonds = Math.max(0, Number(r.recentGiftDiamonds ?? r.diamondScore ?? 0));
    const activeViewers = Math.max(1, Number(r.activeViewers ?? r.peakViewers ?? 1));
    const chatAndLikes = Math.max(0, Number(r.chatAndLikes ?? r.heartCount ?? 0));
    const pkBonus = isInPk ? PK_BONUS_POINTS : 0;
    const heatScore =
      recentGiftDiamonds * 10 + activeViewers * 2 + chatAndLikes + pkBonus + newbieBoost;

    const badges: DiscoveryBadgeType[] = [];
    if (topHourRoomId && r.id === topHourRoomId) badges.push('Hour Top 1');
    if (heatScore >= 120 && recentGiftDiamonds >= 10) badges.push('Trending');
    if (isInPk) badges.push('Room PK');
    if (isNew) badges.push('New');

    cards.push({
      id: r.id,
      title: r.title,
      roomType: r.roomType,
      roomTypeLabel: formatFallbackRoomTypeLabel(r.roomType, isInPk),
      hostUid: r.hostUid,
      hostName: r.hostName,
      hostAvatar: r.hostAvatar || '/hiraya-emblem.svg',
      coverUrl: r.coverUrl || r.hostAvatar || '/hiraya-emblem.svg',
      category: r.category || 'Chat',
      regionId,
      regionLabel: getRegionDisplayLabel(regionId),
      activeViewers,
      peakViewers: Math.max(activeViewers, Number(r.peakViewers ?? 1)),
      recentGiftDiamonds,
      diamondScore: Math.max(0, Number(r.diamondScore ?? 0)),
      heartCount: Math.max(0, Number(r.heartCount ?? 0)),
      chatAndLikes,
      pkBonus,
      newbieBoost,
      newbieBoostRemainingMs,
      isNew,
      pkBattleId: activePk?.id || '',
      isInPk,
      pkWins: Number(r.pkWins ?? 0),
      heatScore,
      badges,
      startedAtMs,
      isFollowingHost: params.followingUids.has(r.hostUid),
    });
  }

  let output = cards;
  if (params.tab === 'featured') {
    const feat = cards.filter(
      (c) => c.isInPk || c.badges.includes('Hour Top 1') || c.badges.includes('Trending') || c.diamondScore > 0
    );
    if (feat.length > 0) output = feat;
  }

  if (params.tab === 'explore') {
    output.sort((a, b) => {
      if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
      if (b.startedAtMs !== a.startedAtMs) return b.startedAtMs - a.startedAtMs;
      return b.heatScore - a.heatScore;
    });
  } else if (params.tab === 'nearby') {
    output.sort((a, b) => {
      const aMatch = a.regionId === callerRegion ? 1 : 0;
      const bMatch = b.regionId === callerRegion ? 1 : 0;
      if (bMatch !== aMatch) return bMatch - aMatch;
      return b.heatScore - a.heatScore;
    });
  } else {
    output.sort((a, b) => {
      if (b.heatScore !== a.heatScore) return b.heatScore - a.heatScore;
      if (b.activeViewers !== a.activeViewers) return b.activeViewers - a.activeViewers;
      return b.startedAtMs - a.startedAtMs;
    });
  }

  const pkRooms = activeRooms.filter((r) => activePkByRoom.has(r.id));

  return {
    tab: params.tab,
    category: params.category,
    rooms: output,
    pkEventCount: pkRooms.length,
    activePkRoomId: pkRooms[0]?.id,
    totalActiveRooms: activeRooms.length,
    serverNowMs: now,
  };
}
