import type {
  RankingBadgeSummary,
  RankingCategory,
  RankingPeriod,
  RankingRegionConfig,
  RankingRulesConfig,
} from '../types/community';

export const RANKING_TIMEZONE = 'Asia/Manila';
export const RANKING_TIMEZONE_OFFSET_MINUTES = 480; // UTC+8
const MANILA_OFFSET_MS = RANKING_TIMEZONE_OFFSET_MINUTES * 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export const DEFAULT_RANKING_REGIONS: RankingRegionConfig[] = [
  {
    id: 'room',
    label: 'This Room',
    shortLabel: 'Room',
    description:
      'Isolated to qualifying Beans earned inside this specific livestream room.',
    isRoomScoped: true,
  },
  {
    id: 'ph_all',
    label: 'Philippines',
    shortLabel: 'Philippines',
    description: 'Nationwide leaderboard ranking Philippines HIRAYA rooms by Beans earned.',
    isRoomScoped: false,
  },
  {
    id: 'ncr',
    label: 'NCR / Metro Manila',
    shortLabel: 'NCR',
    description: 'Metro Manila & NCR regional livestream rooms ranked by Beans earned.',
    isRoomScoped: false,
  },
  {
    id: 'luzon',
    label: 'Luzon',
    shortLabel: 'Luzon',
    description: 'North & South Luzon regional livestream rooms ranked by Beans earned.',
    isRoomScoped: false,
  },
  {
    id: 'visayas',
    label: 'Visayas',
    shortLabel: 'Visayas',
    description: 'Visayas regional livestream rooms ranked by Beans earned.',
    isRoomScoped: false,
  },
  {
    id: 'mindanao',
    label: 'Mindanao',
    shortLabel: 'Mindanao',
    description: 'Mindanao regional livestream rooms ranked by Beans earned.',
    isRoomScoped: false,
  },
];

export const DEFAULT_RANKING_RULES_CONFIG: RankingRulesConfig = {
  id: 'default',
  timezone: RANKING_TIMEZONE,
  timezoneOffsetMinutes: RANKING_TIMEZONE_OFFSET_MINUTES,
  minQualifyingScore: {
    region_room: 1,
    popularity: 1,
    rich: 1,
  },
  regionRoomWeights: {
    giftDiamondMultiplier: 0,
    creatorShareMultiplier: 1,
    engagementHeartPoints: 0,
    maxEngagementHeartsPerPeriod: 0,
    allowRegionalAggregation: true,
  },
  popularityWeights: {
    giftDiamondWeight: 1,
    heartTapPoints: 0,
    chatEngagementPoints: 0,
    uniqueViewerPoints: 0,
    maxUniqueViewersPerPeriod: 0,
    eventBonusMultiplier: 1,
    promoBonusMultiplier: 1,
    activePromoLabel: 'Host Rank by Total Beans Received',
    maxEngagementPointsPerPeriod: 0,
  },
  richWeights: {
    verifiedGiftDiamondWeight: 1,
  },
  regions: DEFAULT_RANKING_REGIONS,
  updatedAtIso: '2026-01-01T00:00:00.000Z',
};

export interface ManilaWindowDescriptor {
  period: RankingPeriod;
  periodKey: string;
  periodLabel: string;
  startsAtMs: number;
  endsAtMs: number;
  timezone: string;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function computeIsoWeekKeyAndLabel(manilaDateMs: number): {
  periodKey: string;
  startsAtMs: number;
  endsAtMs: number;
  periodLabel: string;
} {
  const shifted = new Date(manilaDateMs + MANILA_OFFSET_MS);
  const jsDay = shifted.getUTCDay(); // 0=Sun..6=Sat
  const daysSinceMonday = jsDay === 0 ? 6 : jsDay - 1;

  const mondayUtcMs = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate() - daysSinceMonday,
    0,
    0,
    0,
    0
  );
  const sundayEndUtcMs = mondayUtcMs + 7 * DAY_MS;

  // ISO week number using Thursday of the week
  const thursday = new Date(mondayUtcMs + 3 * DAY_MS);
  const isoYear = thursday.getUTCFullYear();
  const jan1 = Date.UTC(isoYear, 0, 1);
  const dayOfYear = Math.floor((thursday.getTime() - jan1) / DAY_MS) + 1;
  const weekNum = Math.max(1, Math.ceil(dayOfYear / 7));

  const monDate = new Date(mondayUtcMs);
  const sunDate = new Date(mondayUtcMs + 6 * DAY_MS);
  const monLabel = `${SHORT_MONTHS[monDate.getUTCMonth()]} ${monDate.getUTCDate()}`;
  const sunLabel = `${SHORT_MONTHS[sunDate.getUTCMonth()]} ${sunDate.getUTCDate()}`;

  return {
    periodKey: `${isoYear}-W${String(weekNum).padStart(2, '0')}`,
    startsAtMs: mondayUtcMs - MANILA_OFFSET_MS,
    endsAtMs: sundayEndUtcMs - MANILA_OFFSET_MS,
    periodLabel: `Week ${String(weekNum).padStart(2, '0')} (${monLabel}–${sunLabel} PHT)`,
  };
}

export function getAuthoritativeManilaWindow(
  period: RankingPeriod,
  nowMs = Date.now()
): ManilaWindowDescriptor {
  const shifted = new Date(nowMs + MANILA_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const d = shifted.getUTCDate();
  const h = shifted.getUTCHours();

  if (period === 'hourly') {
    const startUtc = Date.UTC(y, m, d, h, 0, 0, 0);
    const endUtc = startUtc + HOUR_MS;
    const mm = String(m + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    const hh = String(h).padStart(2, '0');
    const nextHh = String((h + 1) % 24).padStart(2, '0');
    return {
      period,
      periodKey: `${y}-${mm}-${dd}-${hh}`,
      periodLabel: `${SHORT_MONTHS[m]} ${d} · ${hh}:00–${nextHh}:00 PHT`,
      startsAtMs: startUtc - MANILA_OFFSET_MS,
      endsAtMs: endUtc - MANILA_OFFSET_MS,
      timezone: RANKING_TIMEZONE,
    };
  }

  if (period === 'daily') {
    const startUtc = Date.UTC(y, m, d, 0, 0, 0, 0);
    const endUtc = startUtc + DAY_MS;
    const mm = String(m + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    return {
      period,
      periodKey: `${y}-${mm}-${dd}`,
      periodLabel: `${SHORT_MONTHS[m]} ${d}, ${y} (PHT)`,
      startsAtMs: startUtc - MANILA_OFFSET_MS,
      endsAtMs: endUtc - MANILA_OFFSET_MS,
      timezone: RANKING_TIMEZONE,
    };
  }

  if (period === 'all_time') {
    return {
      period: 'all_time',
      periodKey: 'all_time',
      periodLabel: 'All-Time Hall of Fame',
      startsAtMs: 0,
      endsAtMs: Date.UTC(2099, 0, 1),
      timezone: RANKING_TIMEZONE,
    };
  }

  const week = computeIsoWeekKeyAndLabel(nowMs);
  return {
    period: 'weekly',
    periodKey: week.periodKey,
    periodLabel: week.periodLabel,
    startsAtMs: week.startsAtMs,
    endsAtMs: week.endsAtMs,
    timezone: RANKING_TIMEZONE,
  };
}

export function getPreviousManilaWindows(
  period: RankingPeriod,
  nowMs: number,
  count = 5
): ManilaWindowDescriptor[] {
  if (period === 'all_time') {
    return [];
  }
  const current = getAuthoritativeManilaWindow(period, nowMs);
  const windows: ManilaWindowDescriptor[] = [];
  let cursorMs = current.startsAtMs - 1000;
  for (let i = 0; i < count; i += 1) {
    const w = getAuthoritativeManilaWindow(period, cursorMs);
    windows.push(w);
    cursorMs = w.startsAtMs - 1000;
  }
  return windows;
}

export function formatAuthoritativeCountdown(
  endsAtMs: number,
  serverNowMs: number
): {
  days: number;
  hours: number;
  mins: number;
  secs: number;
  remainingMs: number;
  formatted: string;
  formattedWithSec: string;
} {
  const remainingMs = Math.max(0, endsAtMs - serverNowMs);
  const diffSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const dd = String(days).padStart(2, '0');
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return {
    days,
    hours,
    mins,
    secs,
    remainingMs,
    formatted: `${dd}d ${hh}h ${mm}m`,
    formattedWithSec: `${dd}d ${hh}h ${mm}m ${ss}s`,
  };
}

const REJECTED_GIFT_STATUSES = new Set([
  'failed',
  'canceled',
  'cancelled',
  'refunded',
  'reversed',
  'void',
  'pending',
]);

const REJECTED_GIFT_TYPES = new Set([
  'recharge',
  'transfer',
  'wallet_transfer',
  'withdrawal',
  'refund',
]);

export function isValidVerifiedGiftTx(tx: {
  senderUid?: string;
  receiverUid?: string;
  diamondCost?: number;
  status?: unknown;
  txType?: unknown;
}): boolean {
  if (!tx.senderUid || !tx.receiverUid || tx.senderUid === tx.receiverUid) {
    return false;
  }
  const status = typeof tx.status === 'string' ? tx.status.trim().toLowerCase() : '';
  const txType = typeof tx.txType === 'string' ? tx.txType.trim().toLowerCase() : '';
  if (status && REJECTED_GIFT_STATUSES.has(status)) return false;
  if (txType && REJECTED_GIFT_TYPES.has(txType)) return false;
  const cost = Math.max(0, Math.round(Number(tx.diamondCost ?? 0)));
  return cost > 0;
}

export function computeVerifiedBeans(tx: {
  diamondCost?: number;
  creatorShare?: number;
}): number {
  const diamondCost = Math.max(0, Math.round(Number(tx.diamondCost ?? 0)));
  if (diamondCost <= 0) return 0;
  const rawShare = Math.round(Number(tx.creatorShare ?? 0));
  return rawShare > 0
    ? Math.min(diamondCost, rawShare)
    : Math.max(1, Math.round(diamondCost * 0.7));
}

export function normalizeLocationText(raw?: string | null): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeCityKey(raw?: string | null): string {
  return normalizeLocationText(raw)
    .replace(/\bcity\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function inferCountryFromLocation(
  city?: string,
  country?: string,
  roomCategory?: string
): { code: string; label: string } {
  const text = normalizeLocationText(`${city || ''} ${country || ''} ${roomCategory || ''}`);

  if (/\b(saudi|riyadh|jeddah|dammam|mecca|medina|ksa)\b|\bsa\b/.test(text)) {
    return { code: 'SA', label: 'Saudi Arabia' };
  }
  if (/\b(japan|tokyo|osaka|kyoto|yokohama|sapporo|fukuoka)\b|\bjp\b/.test(text)) {
    return { code: 'JP', label: 'Japan' };
  }
  if (/\b(new zealand|auckland|wellington|christchurch)\b|\bnz\b/.test(text)) {
    return { code: 'NZ', label: 'New Zealand' };
  }
  if (/\b(thailand|bangkok|chiang mai|phuket|pattaya)\b|\bth\b/.test(text)) {
    return { code: 'TH', label: 'Thailand' };
  }
  if (/\b(laos|vientiane|luang prabang)\b|\bla\b/.test(text)) {
    return { code: 'LA', label: 'Laos' };
  }
  if (/\b(korea|south korea|seoul|busan|incheon|daegu)\b|\bkr\b/.test(text)) {
    return { code: 'KR', label: 'Korea' };
  }
  if (/\b(cambodia|phnom penh|siem reap)\b|\bkh\b/.test(text)) {
    return { code: 'KH', label: 'Cambodia' };
  }
  if (/\b(usa|united states|america|new york|los angeles|california|chicago|texas|miami|seattle|nevada)\b|\bus\b/.test(text)) {
    return { code: 'US', label: 'USA' };
  }
  if (/\b(singapore)\b|\bsg\b/.test(text)) {
    return { code: 'SG', label: 'Singapore' };
  }
  if (/\b(uae|united arab emirates|dubai|abu dhabi|sharjah)\b|\bae\b/.test(text)) {
    return { code: 'AE', label: 'UAE' };
  }
  if (/\b(australia|sydney|melbourne|brisbane|perth|adelaide)\b|\bau\b/.test(text)) {
    return { code: 'AU', label: 'Australia' };
  }
  if (/\b(malaysia|kuala lumpur|penang|johor)\b|\bmy\b/.test(text)) {
    return { code: 'MY', label: 'Malaysia' };
  }
  if (/\b(canada|toronto|vancouver|montreal|calgary|ottawa)\b|\bca\b/.test(text)) {
    return { code: 'CA', label: 'Canada' };
  }
  if (/\b(uk|united kingdom|england|britain|london|manchester|birmingham)\b|\bgb\b/.test(text)) {
    return { code: 'GB', label: 'UK' };
  }
  if (
    /\b(philippines|pilipinas|manila|ncr|metro manila|quezon|makati|taguig|bgc|pasig|pasay|caloocan|mandaluyong|paranaque|las pinas|muntinlupa|marikina|valenzuela|navotas|malabon|san juan|pateros|cebu|iloilo|bacolod|bohol|tacloban|dumaguete|boracay|davao|cagayan de oro|zamboanga|gensan|general santos|butuan|iligan|cotabato|luzon|visayas|mindanao|baguio|cavite|dasmarinas|dasma|imus|bacoor|general trias|trece martires|tagaytay|silang|tanza|laguna|calamba|santa rosa|sta rosa|binan|san pedro|cabuyao|los banos|bulacan|malolos|meycauayan|san jose del monte|pampanga|angeles|batangas|lipa|rizal|antipolo|cainta|taytay|pangasinan|bicol|ilocos|naga|legazpi|subic|clark|olongapo|tarlac)\b|\bph\b/.test(
      text
    )
  ) {
    return { code: 'PH', label: 'Philippines' };
  }
  if (!(country || '').trim()) {
    return { code: 'PH', label: 'Philippines' };
  }
  return { code: 'GLOBAL', label: country?.trim() || 'Global' };
}

export function detectDeviceLocationDefaults(): {
  city: string;
  country: string;
  countryCode: string;
  regionId: string;
} {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    tz = '';
  }
  const lowerTz = tz.toLowerCase();
  if (lowerTz.includes('manila')) {
    return { city: 'Manila', country: 'Philippines', countryCode: 'PH', regionId: 'ncr' };
  }
  if (lowerTz.includes('tokyo')) {
    return { city: 'Tokyo', country: 'Japan', countryCode: 'JP', regionId: 'jp' };
  }
  if (lowerTz.includes('seoul')) {
    return { city: 'Seoul', country: 'Korea', countryCode: 'KR', regionId: 'kr' };
  }
  if (lowerTz.includes('riyadh')) {
    return { city: 'Riyadh', country: 'Saudi Arabia', countryCode: 'SA', regionId: 'sa' };
  }
  if (lowerTz.includes('dubai')) {
    return { city: 'Dubai', country: 'UAE', countryCode: 'AE', regionId: 'ae' };
  }
  if (lowerTz.includes('singapore')) {
    return { city: 'Singapore', country: 'Singapore', countryCode: 'SG', regionId: 'sg' };
  }
  if (lowerTz.includes('bangkok')) {
    return { city: 'Bangkok', country: 'Thailand', countryCode: 'TH', regionId: 'th' };
  }
  if (lowerTz.includes('kuala_lumpur')) {
    return { city: 'Kuala Lumpur', country: 'Malaysia', countryCode: 'MY', regionId: 'my' };
  }
  if (lowerTz.includes('vientiane')) {
    return { city: 'Vientiane', country: 'Laos', countryCode: 'LA', regionId: 'la' };
  }
  if (lowerTz.includes('phnom_penh')) {
    return { city: 'Phnom Penh', country: 'Cambodia', countryCode: 'KH', regionId: 'kh' };
  }
  if (lowerTz.includes('auckland')) {
    return { city: 'Auckland', country: 'New Zealand', countryCode: 'NZ', regionId: 'nz' };
  }
  if (lowerTz.includes('sydney') || lowerTz.includes('melbourne') || lowerTz.includes('brisbane') || lowerTz.includes('perth')) {
    return { city: 'Sydney', country: 'Australia', countryCode: 'AU', regionId: 'au' };
  }
  if (lowerTz.includes('london')) {
    return { city: 'London', country: 'UK', countryCode: 'GB', regionId: 'gb' };
  }
  if (lowerTz.includes('toronto') || lowerTz.includes('vancouver') || lowerTz.includes('montreal')) {
    return { city: 'Toronto', country: 'Canada', countryCode: 'CA', regionId: 'ca' };
  }
  if (lowerTz.startsWith('america/')) {
    const cityGuess = tz.split('/').pop()?.replace(/_/g, ' ') || 'New York';
    return { city: cityGuess, country: 'USA', countryCode: 'US', regionId: 'us' };
  }
  return { city: 'Manila', country: 'Philippines', countryCode: 'PH', regionId: 'ncr' };
}

export function inferRegionFromLocation(
  city?: string,
  country?: string,
  roomCategory?: string
): string {
  const text = normalizeLocationText(`${city || ''} ${roomCategory || ''}`);
  const c = normalizeLocationText(country);

  if (
    /\b(ncr|metro manila|manila|quezon|makati|taguig|bgc|pasig|pasay|caloocan|mandaluyong|paranaque|las pinas|muntinlupa|marikina|valenzuela|navotas|malabon|san juan|pateros)\b/.test(
      text
    )
  ) {
    return 'ncr';
  }
  if (
    /\b(visayas|cebu|iloilo|bacolod|bohol|tacloban|dumaguete|boracay|aklan|capiz|antique|negros|leyte|samar|ormoc|tagbilaran|roxas)\b/.test(
      text
    )
  ) {
    return 'visayas';
  }
  if (
    /\b(mindanao|davao|cagayan de oro|zamboanga|general santos|gensan|butuan|iligan|cotabato|bukidnon|surigao|agusan|koronadal|dipolog|pagadian|tagum)\b/.test(
      text
    )
  ) {
    return 'mindanao';
  }
  if (
    /\b(luzon|baguio|cavite|dasmarinas|dasma|imus|bacoor|general trias|trece martires|tagaytay|silang|tanza|laguna|bulacan|malolos|meycauayan|san jose del monte|pampanga|angeles|batangas|lipa|rizal|cainta|taytay|pangasinan|bicol|ilocos|naga|legazpi|subic|clark|olongapo|tarlac|zambales|bataan|nueva ecija|isabela|cagayan|la union|benguet|palawan|lucena|antipolo|santa rosa|sta rosa|calamba|binan|san pedro|cabuyao|los banos)\b/.test(
      text
    )
  ) {
    return 'luzon';
  }
  if (!c || c.includes('philippines') || c === 'ph') {
    return 'ph_all';
  }
  const countryMatch = inferCountryFromLocation(city, country, roomCategory);
  if (countryMatch.code !== 'GLOBAL') {
    return countryMatch.code.toLowerCase();
  }
  return 'global';
}

export function isSoloLiveRoomType(roomType?: string | null): boolean {
  return roomType === 'standard_live' || roomType === 'game_live';
}

export function computeDistanceKm(
  lat1?: number,
  lng1?: number,
  lat2?: number,
  lng2?: number
): number | undefined {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return undefined;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

export function doesHostMatchNearbyCity(params: {
  selectedCity?: string;
  hostCity?: string;
  distanceKm?: number;
  allowRadiusMatch?: boolean;
}): boolean {
  const filterKey = normalizeCityKey(params.selectedCity);
  if (!filterKey || filterKey === 'all' || filterKey === 'global' || filterKey === 'all nearby') {
    return true;
  }
  const hostKey = normalizeCityKey(params.hostCity);
  if (
    hostKey &&
    (hostKey === filterKey ||
      hostKey.includes(filterKey) ||
      filterKey.includes(hostKey))
  ) {
    return true;
  }
  if (
    params.allowRadiusMatch &&
    typeof params.distanceKm === 'number' &&
    Number.isFinite(params.distanceKm) &&
    params.distanceKm <= 25
  ) {
    return true;
  }
  return false;
}

export function computeLocationProximityScore(
  viewer: {
    city?: string;
    countryCode?: string;
    regionId?: string;
    lat?: number;
    lng?: number;
  },
  host: {
    city?: string;
    countryCode?: string;
    regionId?: string;
    lat?: number;
    lng?: number;
  }
): number {
  const distanceKm = computeDistanceKm(viewer.lat, viewer.lng, host.lat, host.lng);
  if (distanceKm !== undefined) {
    if (distanceKm <= 25) return 3;
    if (distanceKm <= 150) return 2;
  }
  const vCity = normalizeCityKey(viewer.city);
  const hCity = normalizeCityKey(host.city);
  if (vCity && hCity && (hCity === vCity || hCity.includes(vCity) || vCity.includes(hCity))) {
    return 3;
  }
  if (viewer.regionId && host.regionId && viewer.regionId === host.regionId && viewer.regionId !== 'global') {
    return 2;
  }
  if (
    viewer.countryCode &&
    host.countryCode &&
    viewer.countryCode === host.countryCode &&
    viewer.countryCode !== 'GLOBAL'
  ) {
    return 1;
  }
  return 0;
}

export function getSupporterTierLabel(
  diamondsOrScore: number,
  userLevel = 1,
  vipLevel = 0
): string {
  if (vipLevel >= 7 || diamondsOrScore >= 25000) return 'Diamond Legend';
  if (vipLevel >= 5 || diamondsOrScore >= 10000) return 'Royal Patron';
  if (vipLevel >= 3 || diamondsOrScore >= 2500) return 'Gold Patron';
  if (vipLevel >= 1 || diamondsOrScore >= 500 || userLevel >= 10)
    return 'Silver Patron';
  if (diamondsOrScore >= 50 || userLevel >= 4) return 'Rising Patron';
  return 'Supporter';
}

export function getRankBadgeMeta(
  rank: number,
  period: RankingPeriod
): {
  rankBadgeKey: string;
  rankBadgeLabel: string;
  periodBadgeKey?: string;
  periodBadgeLabel?: string;
} | null {
  if (rank === 1) {
    const periodLabel =
      period === 'hourly'
        ? 'Hourly Champion'
        : period === 'daily'
          ? 'Daily Champion'
          : period === 'all_time'
            ? 'All-Time Legend'
            : 'Weekly Champion';
    const periodKey =
      period === 'hourly'
        ? 'hourly_champion'
        : period === 'daily'
          ? 'daily_champion'
          : period === 'all_time'
            ? 'all_time_champion'
            : 'weekly_champion';
    return {
      rankBadgeKey: 'rank_1_champion',
      rankBadgeLabel: 'Rank 1 Champion',
      periodBadgeKey: periodKey,
      periodBadgeLabel: periodLabel,
    };
  }
  if (rank === 2) {
    return {
      rankBadgeKey: 'rank_2_elite_supporter',
      rankBadgeLabel: 'Rank 2 Elite Supporter',
    };
  }
  if (rank === 3) {
    return {
      rankBadgeKey: 'rank_3_top_supporter',
      rankBadgeLabel: 'Rank 3 Top Supporter',
    };
  }
  return null;
}

export function buildBadgesForRankEntry(params: {
  rank: number;
  score: number;
  category: RankingCategory;
  period: RankingPeriod;
  periodKey: string;
  scopeId: string;
  endsAtMs: number;
  awardedAtIso: string;
  isPermanent?: boolean;
}): RankingBadgeSummary[] {
  if (params.score <= 0 || params.rank < 1 || params.rank > 3) return [];
  const meta = getRankBadgeMeta(params.rank, params.period);
  if (!meta) return [];

  const list: RankingBadgeSummary[] = [
    {
      badgeKey: meta.rankBadgeKey,
      label: meta.rankBadgeLabel,
      category: params.category,
      period: params.period,
      periodKey: params.periodKey,
      scopeId: params.scopeId,
      rank: params.rank,
      isPermanent: Boolean(params.isPermanent),
      expiresAtMs: params.endsAtMs,
      awardedAtIso: params.awardedAtIso,
    },
  ];

  if (meta.periodBadgeKey && meta.periodBadgeLabel) {
    list.push({
      badgeKey: meta.periodBadgeKey,
      label: meta.periodBadgeLabel,
      category: params.category,
      period: params.period,
      periodKey: params.periodKey,
      scopeId: params.scopeId,
      rank: params.rank,
      isPermanent: Boolean(params.isPermanent),
      expiresAtMs: params.endsAtMs,
      awardedAtIso: params.awardedAtIso,
    });
  }

  return list;
}

export function getCategoryDisplayTitle(category: RankingCategory): string {
  if (category === 'region_room') return 'Room Rank';
  if (category === 'popularity') return 'Popularity Rank';
  return 'Rich Rank';
}

export function getRegionDisplayLabel(
  regionId?: string,
  regions: RankingRegionConfig[] = DEFAULT_RANKING_REGIONS
): string {
  const clean = String(regionId || '').trim().toLowerCase();
  if (!clean || clean === 'room') return 'Room';
  const match = regions.find((r) => r.id.toLowerCase() === clean);
  if (match) return match.shortLabel;
  if (clean === 'ph_all') return 'Philippines';
  if (clean === 'ncr') return 'NCR';
  if (clean === 'luzon') return 'Luzon';
  if (clean === 'visayas') return 'Visayas';
  if (clean === 'mindanao') return 'Mindanao';
  return 'Philippines';
}

export function sanitizeScopeSegment(raw: string, fallback = 'default'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  return (cleaned || fallback).slice(0, 96);
}
