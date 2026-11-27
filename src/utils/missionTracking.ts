import type {
  GiftTransaction,
  LiveRoom,
  MissionItem,
  UserMissionProgress,
} from '../types/community';

const MISSION_PROGRESS_EVENT = 'hiraya:mission-progress';

export function getLocalDateKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPeriodStartMs(
  period: 'hourly' | 'daily' | 'weekly',
  nowMs = Date.now()
): number {
  const d = new Date(nowMs);
  if (period === 'hourly') {
    d.setMinutes(0, 0, 0);
    return d.getTime();
  }
  if (period === 'daily') {
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  // Monday 00:00:00.000 local time (aligned with weekly countdown)
  const jsDay = d.getDay();
  const daysSinceMonday = jsDay === 0 ? 6 : jsDay - 1;
  d.setDate(d.getDate() - daysSinceMonday);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function getLocalWeekKey(nowMs = Date.now()): string {
  const mondayMs = getPeriodStartMs('weekly', nowMs);
  const monday = new Date(mondayMs);
  const yearStart = new Date(monday.getFullYear(), 0, 1);
  const diffDays = Math.floor((mondayMs - yearStart.getTime()) / 86400_000);
  const weekNum = Math.max(1, Math.ceil((diffDays + yearStart.getDay() + 1) / 7));
  return `${monday.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

export function getMissionPeriodStartMs(
  category: MissionItem['category'],
  nowMs = Date.now()
): number {
  return category === 'weekly'
    ? getPeriodStartMs('weekly', nowMs)
    : getPeriodStartMs('daily', nowMs);
}

export function buildMissionEntryId(
  uid: string,
  mission: MissionItem,
  nowMs = Date.now()
): string {
  const suffix =
    mission.category === 'weekly'
      ? `w_${getLocalWeekKey(nowMs)}`
      : `d_${getLocalDateKey(nowMs)}`;
  return `${uid}_${mission.id}_${suffix}`;
}

export function isMissionClaimedInCurrentPeriod(
  userMissions: UserMissionProgress[],
  mission: MissionItem,
  uid?: string,
  nowMs = Date.now()
): boolean {
  const expectedId = uid ? buildMissionEntryId(uid, mission, nowMs) : null;
  const periodStartMs = getMissionPeriodStartMs(mission.category, nowMs);

  return userMissions.some((um) => {
    if (!um.claimed || um.missionId !== mission.id) return false;
    if (expectedId && um.id === expectedId) return true;
    const claimedMs = um.claimedAtIso ? Date.parse(um.claimedAtIso) || 0 : 0;
    return claimedMs >= periodStartMs;
  });
}

export function computeLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.round(Number(xp) || 0));
  return Math.max(1, Math.min(999, 1 + Math.floor(safeXp / 300)));
}

function dispatchMissionProgressUpdate(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(MISSION_PROGRESS_EVENT));
}

export function addLiveWatchSeconds(uid: string, deltaSec: number): void {
  if (!uid || deltaSec <= 0 || typeof window === 'undefined') return;
  const key = `hiraya_watch_${uid}_${getLocalDateKey()}`;
  try {
    const prev = Math.max(0, Number(window.localStorage.getItem(key) || '0') || 0);
    window.localStorage.setItem(key, String(prev + Math.round(deltaSec)));
    dispatchMissionProgressUpdate();
  } catch {
    // Ignore storage errors
  }
}

export function getLiveWatchSecondsToday(uid: string, nowMs = Date.now()): number {
  if (!uid || typeof window === 'undefined') return 0;
  const key = `hiraya_watch_${uid}_${getLocalDateKey(nowMs)}`;
  try {
    return Math.max(0, Number(window.localStorage.getItem(key) || '0') || 0);
  } catch {
    return 0;
  }
}

export function getLiveWatchMinutesToday(uid: string, nowMs = Date.now()): number {
  return Math.floor(getLiveWatchSecondsToday(uid, nowMs) / 60);
}

export function markHostedLiveToday(uid: string, nowMs = Date.now()): void {
  if (!uid || typeof window === 'undefined') return;
  const key = `hiraya_hosted_${uid}_${getLocalDateKey(nowMs)}`;
  try {
    const prev = Math.max(0, Number(window.localStorage.getItem(key) || '0') || 0);
    window.localStorage.setItem(key, String(prev + 1));
    dispatchMissionProgressUpdate();
  } catch {
    // Ignore storage errors
  }
}

export function getHostedLiveCountToday(uid: string, nowMs = Date.now()): number {
  if (!uid || typeof window === 'undefined') return 0;
  const key = `hiraya_hosted_${uid}_${getLocalDateKey(nowMs)}`;
  try {
    return Math.max(0, Number(window.localStorage.getItem(key) || '0') || 0);
  } catch {
    return 0;
  }
}

export function subscribeLocalMissionProgress(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => onChange();
  window.addEventListener(MISSION_PROGRESS_EVENT, handler);
  return () => window.removeEventListener(MISSION_PROGRESS_EVENT, handler);
}

export interface RoomTaskStats {
  totalDiamonds: number;
  totalBeans: number;
  giverCount: number;
  guestCount: number;
  cappedPoints: number;
  creatorLv: number;
  nextLvProgress: number;
}

export function computeRoomTaskStats(
  room: LiveRoom,
  giftTransactions: GiftTransaction[],
  guestCount: number,
  heartCount: number
): RoomTaskStats {
  let txDiamonds = 0;
  let txBeans = 0;
  const giverSet = new Set<string>();

  for (const tx of giftTransactions) {
    if (tx.roomId !== room.id) continue;
    txDiamonds += Math.max(0, Number(tx.diamondCost || 0));
    txBeans += Math.max(0, Number(tx.creatorShare || 0));
    if (tx.senderUid) giverSet.add(tx.senderUid);
  }

  // Never double-count room.diamondScore and giftTransactions for the same room
  const roomScoreDiamonds = Math.max(0, Number(room.diamondScore ?? 0));
  const totalDiamonds = Math.max(roomScoreDiamonds, txDiamonds);
  const totalBeans = Math.max(txBeans, Math.round(roomScoreDiamonds * 0.7));

  const starPoints =
    (totalBeans >= 100 ? 15 : Math.floor((totalBeans / 100) * 15)) +
    (giverSet.size >= 3 ? 15 : giverSet.size * 5) +
    (guestCount >= 2 ? 10 : guestCount * 5) +
    (heartCount >= 30 ? 10 : Math.floor((heartCount / 30) * 10));

  const cappedPoints = Math.min(50, Math.max(0, starPoints));
  const creatorLv = Math.max(1, Math.min(30, 1 + Math.floor(totalBeans / 250)));
  const nextLvProgress = Math.min(100, Math.round(((totalBeans % 250) / 250) * 100));

  return {
    totalDiamonds,
    totalBeans,
    giverCount: giverSet.size,
    guestCount,
    cappedPoints,
    creatorLv,
    nextLvProgress,
  };
}
