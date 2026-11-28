import type {
  GiftTransaction,
  LiveRoom,
  MissionItem,
  RoomDailyTaskDoc,
  UserMissionProgress,
} from '../types/community';
import {
  formatAuthoritativeCountdown,
  getAuthoritativeManilaWindow,
  RANKING_TIMEZONE_OFFSET_MINUTES,
} from './rankingBadges';

const MISSION_PROGRESS_EVENT = 'hiraya:mission-progress';
const MANILA_OFFSET_MS = RANKING_TIMEZONE_OFFSET_MINUTES * 60_000;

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

export function getManilaDateKey(nowMs = Date.now()): string {
  return getAuthoritativeManilaWindow('daily', nowMs).periodKey;
}

export function getLocalDateKey(nowMs = Date.now()): string {
  return getManilaDateKey(nowMs);
}

export function getPeriodStartMs(
  period: 'hourly' | 'daily' | 'weekly',
  nowMs = Date.now()
): number {
  return getAuthoritativeManilaWindow(period, nowMs).startsAtMs;
}

export function getManilaWeekKey(nowMs = Date.now()): string {
  return getAuthoritativeManilaWindow('weekly', nowMs).periodKey;
}

export function getLocalWeekKey(nowMs = Date.now()): string {
  return getManilaWeekKey(nowMs);
}

export function getManilaWeekdayIndex(nowMs = Date.now()): number {
  const shifted = new Date(nowMs + MANILA_OFFSET_MS);
  const jsDay = shifted.getUTCDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function getManilaDailyResetCountdown(nowMs = Date.now()): string {
  const win = getAuthoritativeManilaWindow('daily', nowMs);
  const cd = formatAuthoritativeCountdown(win.endsAtMs, nowMs);
  return `${String(cd.hours).padStart(2, '0')}:${String(cd.mins).padStart(2, '0')}:${String(cd.secs).padStart(2, '0')}`;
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
      ? `w_${getManilaWeekKey(nowMs)}`
      : `d_${getManilaDateKey(nowMs)}`;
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
  const key = `hiraya_watch_${uid}_${getManilaDateKey()}`;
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
  const key = `hiraya_watch_${uid}_${getManilaDateKey(nowMs)}`;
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
  const key = `hiraya_hosted_${uid}_${getManilaDateKey(nowMs)}`;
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
  const key = `hiraya_hosted_${uid}_${getManilaDateKey(nowMs)}`;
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
  dateKey: string;
  totalDiamonds: number;
  totalBeans: number;
  giverCount: number;
  guestCount: number;
  heartCount: number;
  cappedPoints: number;
  creatorLv: number;
  nextLvProgress: number;
}

export function computeRoomTaskStats(
  room: LiveRoom,
  giftTransactions: GiftTransaction[],
  fallbackGuestCount: number,
  heartCount: number,
  options?: {
    dailyTaskDoc?: RoomDailyTaskDoc | null;
    nowMs?: number;
  }
): RoomTaskStats {
  const refNow = options?.nowMs ?? Date.now();
  const dailyWin = getAuthoritativeManilaWindow('daily', refNow);

  let todayDiamonds = 0;
  let todayBeans = 0;
  const todayGiverSet = new Set<string>();

  for (const tx of giftTransactions) {
    if (tx.roomId !== room.id) continue;
    const raw = tx as unknown as Record<string, unknown>;
    const status = typeof raw.status === 'string' ? raw.status.toLowerCase() : '';
    const txType = typeof raw.txType === 'string' ? raw.txType.toLowerCase() : '';
    if (status && REJECTED_TX_STATUSES.has(status)) continue;
    if (txType && REJECTED_TX_TYPES.has(txType)) continue;
    if (!tx.senderUid || tx.senderUid === tx.receiverUid) continue;

    const txMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
    if (txMs < dailyWin.startsAtMs || txMs >= dailyWin.endsAtMs) continue;

    const cost = Math.max(0, Math.round(Number(tx.diamondCost || 0)));
    if (cost <= 0) continue;
    const share = Math.max(0, Math.round(Number(tx.creatorShare ?? 0)));
    todayDiamonds += cost;
    todayBeans += share > 0 ? Math.min(cost, share) : Math.max(1, Math.round(cost * 0.7));
    todayGiverSet.add(tx.senderUid);
  }

  const persistedToday =
    options?.dailyTaskDoc && options.dailyTaskDoc.dateKey === dailyWin.periodKey
      ? options.dailyTaskDoc
      : null;

  const totalBeans = persistedToday
    ? Math.max(persistedToday.beansReceived, todayBeans)
    : todayBeans;
  const giverCount = persistedToday
    ? Math.max(persistedToday.uniqueGiversCount, todayGiverSet.size)
    : todayGiverSet.size;
  const guestCount = persistedToday
    ? Math.max(persistedToday.uniqueGuestsCount, Math.max(0, fallbackGuestCount))
    : Math.max(0, fallbackGuestCount);
  const effectiveHearts = persistedToday
    ? Math.max(persistedToday.heartCount, Math.max(0, heartCount))
    : Math.max(0, heartCount);

  const starPoints =
    (totalBeans >= 100 ? 15 : Math.floor((totalBeans / 100) * 15)) +
    (giverCount >= 3 ? 15 : giverCount * 5) +
    (guestCount >= 2 ? 10 : guestCount * 5) +
    (effectiveHearts >= 30 ? 10 : Math.floor((effectiveHearts / 30) * 10));

  const cappedPoints = Math.min(50, Math.max(0, starPoints));
  // Showdown power uses room lifetime beans/diamonds or daily beans fallback
  const roomLifetimeBeans = Math.max(
    totalBeans,
    Math.round(Math.max(0, Number(room.diamondScore ?? 0)) * 0.7)
  );
  const creatorLv = Math.max(1, Math.min(30, 1 + Math.floor(roomLifetimeBeans / 250)));
  const nextLvProgress = Math.min(
    100,
    Math.round(((roomLifetimeBeans % 250) / 250) * 100)
  );

  return {
    dateKey: dailyWin.periodKey,
    totalDiamonds: todayDiamonds,
    totalBeans,
    giverCount,
    guestCount,
    heartCount: effectiveHearts,
    cappedPoints,
    creatorLv,
    nextLvProgress,
  };
}
