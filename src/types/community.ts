import type { Timestamp } from 'firebase/firestore';

export type TnoTimestamp = Timestamp;

export type CommunityRole =
  | 'Owner'
  | 'Head Founder'
  | 'Founder'
  | 'Manager'
  | 'Member';

export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export const COMMUNITY_ROLE_PRIORITY: Record<CommunityRole, number> = {
  Owner: 0,
  'Head Founder': 1,
  Founder: 2,
  Manager: 3,
  Member: 4,
};

export interface SocialLinks {
  facebook?: string;
  tiktok?: string;
  instagram?: string;
  bigo?: string;
}

export interface NotificationPrefs {
  groupChat: boolean;
  directMessages: boolean;
  announcements: boolean;
  pushEnabled: boolean;
}

export interface PrivacyPrefs {
  showOnlineStatus: boolean;
  allowDmsFromEveryone: boolean;
  showGiftsReceived: boolean;
}

export interface UserAccount {
  uid: string;
  email: string;
  username: string;
  usernameLower: string;
  displayName: string;
  bigoId: string;
  bigoIdLower: string;
  profilePicture: string;
  coverPhoto: string;
  bio: string;
  familyRole: CommunityRole;
  accountStatus: AccountStatus;
  isMuted: boolean;
  socialLinks: SocialLinks;
  notificationPrefs: NotificationPrefs;
  fcmTokens: string[];
  blockedUids: string[];
  vipLevel?: number;
  userLevel?: number;
  xp?: number;
  isVerifiedBadge?: boolean;
  isCreatorBadge?: boolean;
  country?: string;
  city?: string;
  familyName?: string;
  gender?: string;
  age?: number;
  height?: string;
  weight?: string;
  hobbies?: string[];
  privacyPrefs?: PrivacyPrefs;
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
  lastActive: TnoTimestamp | null;
}

export interface MemberDirectoryProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  bigoId: string;
  bigoIdLower: string;
  profilePicture: string;
  coverPhoto: string;
  bio: string;
  familyRole: CommunityRole;
  accountStatus: AccountStatus;
  isMuted: boolean;
  socialLinks: SocialLinks;
  isOnline: boolean;
  vipLevel?: number;
  userLevel?: number;
  xp?: number;
  isVerifiedBadge?: boolean;
  isCreatorBadge?: boolean;
  country?: string;
  city?: string;
  familyName?: string;
  gender?: string;
  age?: number;
  height?: string;
  weight?: string;
  hobbies?: string[];
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
  lastActive: TnoTimestamp | null;
}

export interface GroupMessage {
  id: string;
  senderUid: string;
  senderUsername: string;
  senderDisplayName: string;
  senderAvatar: string;
  senderRole: string;
  text: string;
  imageUrl: string;
  videoUrl?: string;
  replyToId: string;
  replyToSender: string;
  replyToText: string;
  isDeleted: boolean;
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
}

export interface ConversationParticipantProfile {
  uid: string;
  username: string;
  displayName: string;
  profilePicture: string;
  bigoId: string;
  familyRole: CommunityRole;
}

export interface Conversation {
  id: string;
  participantUids: string[];
  participantProfiles: Record<string, ConversationParticipantProfile>;
  lastMessage: string;
  lastSenderUid: string;
  unreadCounts: Record<string, number>;
  blockedBy: string[];
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
}

export interface DirectMessage {
  id: string;
  participantUids: string[];
  senderUid: string;
  text: string;
  imageUrl: string;
  videoUrl?: string;
  isDeleted: boolean;
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
}

export type AnnouncementCategory = 'general' | 'urgent' | 'event' | 'policy';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  authorRole: string;
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
}

export type NotificationType =
  | 'approval'
  | 'rejection'
  | 'announcement'
  | 'group_chat'
  | 'direct_message'
  | 'admin_notice'
  | 'gift'
  | 'follow'
  | 'pk_battle'
  | 'wallet';

export interface NotificationItem {
  id: string;
  recipientUid: string;
  senderUid: string;
  type: NotificationType;
  title: string;
  body: string;
  linkSection: string;
  linkTargetId: string;
  read: boolean;
  createdAt: TnoTimestamp | null;
}

export type ReportTargetType =
  | 'member'
  | 'group_message'
  | 'direct_message'
  | 'media_post'
  | 'live_room';
export type ReportStatus = 'open' | 'reviewed' | 'resolved';

export interface ModerationReport {
  id: string;
  reporterUid: string;
  reporterUsername: string;
  targetUid: string;
  targetLabel: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: ReportStatus;
  adminNote: string;
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
}

export type MediaReactionKey = 'fire' | 'heart' | 'crown' | 'laugh' | 'clap';

export interface MediaPost {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatar: string;
  authorRole: string;
  caption: string;
  imageUrl: string;
  videoUrl?: string;
  reactions: Record<string, MediaReactionKey>;
  commentCount: number;
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
}

export interface MediaComment {
  id: string;
  postId: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatar: string;
  authorRole: string;
  text: string;
  createdAt: TnoTimestamp | null;
}

export type ShowcaseFamilyRole =
  | 'Owner'
  | 'Head Founder'
  | 'Founder'
  | 'Manager'
  | 'Head Admin'
  | 'Admin'
  | 'Editor'
  | 'Bigo Host';

export interface LeadershipRosterEntry {
  id: string;
  name: string;
  role: ShowcaseFamilyRole;
  specialty: string;
  bio: string;
  avatarUrl: string;
  bigoId: string;
  sortOrder: number;
  updatedAt: TnoTimestamp | null;
}

export type LiveRoomType =
  | 'standard_live'
  | 'multi_guest'
  | 'voice'
  | 'video'
  | 'game_live'
  | 'camera';

export type LiveAccessMode = 'public' | 'private';

export interface LiveRoomSetupConfig {
  themeId?: string;
  backgroundId?: string;
  multiGuestLayout?: 'asymmetric' | 'equal';
  audioLayout?:
    | 'audio_9_standard'
    | 'audio_9_pyramid'
    | 'audio_9_circle'
    | 'audio_12_classic';
  micDecorId?: 'plus' | 'sofa' | 'heart' | 'crown';
  voiceWaveId?:
    | 'none'
    | 'aqua_ring'
    | 'sky_equalizer'
    | 'violet_pulse'
    | 'amber_flame'
    | 'gold_halo'
    | 'sunset_crimson'
    | 'pink_neon'
    | 'cosmic_star'
    | 'ruby_velvet'
    | 'gold_crown_halo';
  announcement?: string;
  hashtags?: string[];
  selectedGame?: string;
}

export interface LiveRoom {
  id: string;
  title: string;
  roomType: LiveRoomType;
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  hostBigoId: string;
  maxSeats: number;
  lockedSeats?: number[];
  accessMode?: LiveAccessMode;
  isRestricted: boolean;
  isActive: boolean;
  coverUrl?: string;
  category?: string;
  activeEventTitle?: string;
  setupConfig?: LiveRoomSetupConfig | null;
  pkBattleId?: string;
  diamondScore?: number;
  heatScore?: number;
  heartCount?: number;
  peakViewers?: number;
  adminIds?: string[];
  kickedUids?: string[];
  hostNetworkStatus?: 'stable' | 'weak' | 'connecting';
  youtubeVideo?: LiveRoomYouTubeState | null;
  activeViewers?: number;
  recentGiftDiamonds?: number;
  chatAndLikes?: number;
  pkBonus?: number;
  newbieBoost?: number;
  pkWins?: number;
  startedAtMs?: number;
  createdAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
}

export interface LiveRoomYouTubeState {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  startedByUid: string;
  isPlaying: boolean;
  startedAtMs: number;
  positionSec?: number;
  updatedAtMs?: number;
}

export interface LiveRoomSeat {
  roomId: string;
  seatIndex: number;
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bigoId: string;
  familyRole: string;
  isCameraOn: boolean;
  isMicOn: boolean;
  networkStatus?: 'stable' | 'weak' | 'connecting';
  joinedAt: TnoTimestamp | null;
  updatedAt: TnoTimestamp | null;
}

export interface LiveRoomMessage {
  id: string;
  roomId: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  text: string;
  type: 'chat' | 'gift' | 'system';
  giftId?: string;
  giftName?: string;
  giftIcon?: string;
  giftDiamonds?: number;
  giftTxId?: string;
  receiverName?: string;
  createdAt: TnoTimestamp | null;
}

export interface LiveSeatRequest {
  uid: string;
  roomId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bigoId: string;
  familyRole: string;
  requestedSeatIndex: number;
  requestMode?: 'video' | 'voice';
  status: 'pending' | 'approved' | 'declined';
  createdAt: TnoTimestamp | null;
}

export interface LiveRoomViewer {
  uid: string;
  roomId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bigoId?: string;
  familyRole: string;
  familyName?: string;
  userLevel?: number;
  vipLevel?: number;
  isVerifiedBadge?: boolean;
  joinedAt: TnoTimestamp | null;
  lastSeenAt: TnoTimestamp | null;
}

export interface FollowRelation {
  id: string;
  followerUid: string;
  targetUid: string;
  createdAt: TnoTimestamp | null;
}

export interface DiamondPackage {
  id: string;
  label: string;
  diamonds: number;
  bonusDiamonds: number;
  amountPhp: number;
  amountCentavos: number;
  badge?: string;
}

export interface WalletAccount {
  uid: string;
  diamondBalance: number;
  earningsDiamonds: number;
  totalRecharged: number;
  totalSpent: number;
  lastTxId?: string;
  updatedAtIso?: string;
}

export interface WalletTransaction {
  id: string;
  uid: string;
  type: 'recharge' | 'gift_sent' | 'gift_received' | 'mission_reward' | 'admin_adjust' | 'withdrawal';
  amountDiamonds: number;
  amountPhp?: number;
  title: string;
  referenceId: string;
  createdAtIso: string;
}

export interface RechargeOrder {
  id: string;
  uid: string;
  username?: string;
  displayName?: string;
  packageId: string;
  diamonds: number;
  amountPhp: number;
  amountCentavos: number;
  paymongoSessionId: string;
  paymongoPaymentId: string;
  paymentMethod: string;
  status: 'pending' | 'paid' | 'failed';
  createdAtIso: string;
  paidAtIso?: string;
  updatedAtIso: string;
}

export interface VirtualGiftItem {
  id: string;
  name: string;
  icon: string;
  diamonds: number;
  creatorShare: number;
  tier: 'classic' | 'premium' | 'royal';
  animationType: 'sparkle' | 'burst' | 'crown';
}

export interface GiftTransaction {
  id: string;
  senderUid: string;
  senderName: string;
  receiverUid: string;
  receiverName: string;
  roomId: string;
  giftId: string;
  giftName: string;
  giftIcon: string;
  diamondCost: number;
  creatorShare: number;
  status?: string;
  txType?: string;
  createdAtIso: string;
}

export interface WithdrawalRequest {
  id: string;
  uid: string;
  username: string;
  displayName: string;
  diamonds: number;
  phpEstimate: number;
  gcashNumber: string;
  accountName: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  adminNote: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface PkBattle {
  id: string;
  challengerRoomId: string;
  challengerUid: string;
  challengerName: string;
  challengerAvatar: string;
  challengerScore: number;
  opponentRoomId: string;
  opponentUid: string;
  opponentName: string;
  opponentAvatar: string;
  opponentScore: number;
  status: 'pending' | 'active' | 'ended' | 'declined';
  durationSec: number;
  startedAtMs: number;
  endsAtMs: number;
  winnerUid: string;
  createdAtIso: string;
}

export interface MissionItem {
  id: string;
  title: string;
  description: string;
  rewardDiamonds: number;
  rewardXp: number;
  targetCount: number;
  category: 'daily' | 'weekly' | 'creator';
}

export interface UserMissionProgress {
  id: string;
  uid: string;
  missionId: string;
  progress: number;
  rewardXp?: number;
  claimed: boolean;
  claimedAtIso?: string;
}

export interface HirayaEvent {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  endsAtLabel: string;
  rewardHighlight: string;
  active: boolean;
  bannerUrl?: string;
  bannerUrls?: string[];
}

export interface ModerationQueueItem {
  id: string;
  targetUid: string;
  targetUsername: string;
  contentType: 'media_post' | 'group_message' | 'live_cover' | 'profile';
  contentId: string;
  excerpt: string;
  mediaUrl: string;
  aiDecision: 'allow' | 'review' | 'block';
  aiReason: string;
  aiConfidence: number;
  status: 'pending_review' | 'approved' | 'removed' | 'dismissed';
  reviewedByUid: string;
  createdAtIso: string;
}

export interface UserWarning {
  id: string;
  targetUid: string;
  targetUsername: string;
  issuedByUid: string;
  reason: string;
  severity: 'notice' | 'strike' | 'final_warning';
  createdAtIso: string;
}

export interface ReportAppeal {
  id: string;
  uid: string;
  username: string;
  subject: string;
  message: string;
  status: 'open' | 'approved' | 'rejected';
  adminResponse: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetId: string;
  details: string;
  createdAtIso: string;
}

export interface PlatformSettings {
  id: string;
  maintenanceMode: boolean;
  allowNewRegistrations: boolean;
  strictMediaModeration: boolean;
  broadcastBannerText: string;
  creatorSharePercent: number;
  liveBannerEnabled?: boolean;
  liveBannerUrls?: string[];
  updatedAtIso: string;
}

export interface IntegrationStatus {
  cloudinaryConfigured: boolean;
  livekitConfigured: boolean;
  firebaseConfigured: boolean;
  rtdbConfigured?: boolean;
  paymongoConfigured?: boolean;
  paymongoWebhookConfigured?: boolean;
  geminiModerationConfigured?: boolean;
  firestoreServiceAccountConfigured?: boolean;
  missingEnv: {
    cloudinary: string[];
    livekit: string[];
    firebase: string[];
    paymongo?: string[];
    gemini?: string[];
  };
}

export type RankingCategory = 'region_room' | 'popularity' | 'rich';
export type RankingPeriod = 'hourly' | 'daily' | 'weekly' | 'all_time';
export type RankingMovement = 'up' | 'down' | 'new' | 'same';

export type DiscoveryTab = 'follow' | 'popular' | 'featured' | 'explore' | 'nearby';
export type DiscoveryCategory = 'All' | 'Music' | 'Chat' | 'Gaming' | 'PK';
export type DiscoveryBadgeType = 'Hour Top 1' | 'Trending' | 'Room PK' | 'New';

export interface DiscoveryRoomCardItem {
  id: string;
  title: string;
  roomType: LiveRoomType;
  roomTypeLabel: string;
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  coverUrl: string;
  category: string;
  regionId: string;
  regionLabel: string;
  hostCity?: string;
  hostCountry?: string;
  countryCode?: string;
  hostLat?: number;
  hostLng?: number;
  distanceKm?: number;
  rank?: number;
  activeViewers: number;
  peakViewers: number;
  recentGiftDiamonds: number;
  diamondScore: number;
  heartCount: number;
  chatAndLikes: number;
  pkBonus: number;
  newbieBoost: number;
  newbieBoostRemainingMs: number;
  isNew: boolean;
  pkBattleId: string;
  isInPk: boolean;
  pkWins: number;
  heatScore: number;
  badges: DiscoveryBadgeType[];
  startedAtMs: number;
  isFollowingHost: boolean;
}

export interface RoomTopSupporterItem {
  rank: 1 | 2 | 3;
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  totalDiamonds: number;
  userLevel: number;
  vipLevel: number;
  supporterTier: string;
}

export interface DiscoveryFeedResponse {
  tab: DiscoveryTab;
  category: DiscoveryCategory;
  rooms: DiscoveryRoomCardItem[];
  pkEventCount: number;
  activePkRoomId?: string;
  totalActiveRooms: number;
  viewerCity?: string;
  viewerCountry?: string;
  viewerCountryCode?: string;
  viewerLat?: number;
  viewerLng?: number;
  serverNowMs: number;
}

export interface RankingRegionConfig {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  isRoomScoped?: boolean;
  isGlobal?: boolean;
}

export interface RankingRulesConfig {
  id: string;
  timezone: string;
  timezoneOffsetMinutes: number;
  minQualifyingScore: Record<RankingCategory, number>;
  regionRoomWeights: {
    giftDiamondMultiplier: number;
    creatorShareMultiplier: number;
    engagementHeartPoints: number;
    maxEngagementHeartsPerPeriod: number;
    allowRegionalAggregation: boolean;
  };
  popularityWeights: {
    giftDiamondWeight: number;
    heartTapPoints: number;
    chatEngagementPoints: number;
    uniqueViewerPoints?: number;
    maxUniqueViewersPerPeriod?: number;
    eventBonusMultiplier: number;
    promoBonusMultiplier: number;
    activePromoLabel: string;
    maxEngagementPointsPerPeriod: number;
  };
  richWeights: {
    verifiedGiftDiamondWeight: number;
  };
  regions: RankingRegionConfig[];
  updatedAtIso: string;
}

export interface RankingBadgeSummary {
  badgeKey: string;
  label: string;
  category: RankingCategory;
  period: RankingPeriod;
  periodKey: string;
  scopeId: string;
  rank: number;
  isPermanent: boolean;
  expiresAtMs: number;
  awardedAtIso: string;
}

export interface RankingPeriodWindow {
  category: RankingCategory;
  period: RankingPeriod;
  periodKey: string;
  periodLabel: string;
  scopeId: string;
  regionId: string;
  startsAtMs: number;
  endsAtMs: number;
  serverNowMs: number;
  status: 'active' | 'finalized';
  timezone: string;
}

export interface RankingEntryItem {
  id: string;
  periodDocId: string;
  category: RankingCategory;
  period: RankingPeriod;
  periodKey: string;
  scopeId: string;
  regionId: string;
  roomId: string;
  entryType?: 'room' | 'user';
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  roomName?: string;
  roomThumbnail?: string;
  hostUid?: string;
  hostName?: string;
  regionLabel?: string;
  beansEarned?: number;
  uniqueViewers?: number;
  activeViewers?: number;
  pkWins?: number;
  followersGained?: number;
  pkPoints?: number;
  userLevel: number;
  vipLevel: number;
  supporterTier: string;
  score: number;
  giftContributionDiamonds: number;
  giftCount: number;
  engagementScore: number;
  eventBonusScore: number;
  rank: number;
  previousRank: number | null;
  movement: RankingMovement;
  rankDelta: number;
  isLive: boolean;
  activeRoomId: string;
  badges: RankingBadgeSummary[];
  updatedAtIso: string;
}

export interface CurrentUserRankingProgress {
  uid: string;
  qualified: boolean;
  minQualifyingScore: number;
  rank: number | null;
  score: number;
  giftContributionDiamonds: number;
  engagementScore: number;
  movement: RankingMovement;
  rankDelta: number;
  pointsToNextRank: number | null;
  nextRankNumber: number | null;
  pointsToTopTen: number | null;
  pointsToTopHundred?: number | null;
  pointsToTopOne: number | null;
  badges: RankingBadgeSummary[];
  entry: RankingEntryItem | null;
}

export interface RankingLeaderboardResponse {
  window: RankingPeriodWindow;
  rules: RankingRulesConfig;
  topThree: RankingEntryItem[];
  entries: RankingEntryItem[];
  totalParticipants: number;
  currentUser: CurrentUserRankingProgress;
  isSyncing?: boolean;
  sequence?: number;
  lastUpdatedIso: string;
}

export interface RankingSnapshotWinner {
  rank: number;
  entryType?: 'room' | 'user';
  uid: string;
  roomId?: string;
  roomName?: string;
  roomThumbnail?: string;
  hostUid?: string;
  hostName?: string;
  regionLabel?: string;
  beansEarned?: number;
  username: string;
  displayName: string;
  avatarUrl: string;
  userLevel: number;
  vipLevel: number;
  supporterTier: string;
  score: number;
  giftContributionDiamonds: number;
  winnerBadgeKey: string;
  winnerBadgeLabel: string;
  isLiveNow?: boolean;
  activeRoomId?: string;
}

export interface RankingSnapshotRecord {
  id: string;
  periodDocId: string;
  category: RankingCategory;
  period: RankingPeriod;
  periodKey: string;
  periodLabel: string;
  scopeId: string;
  regionId: string;
  startsAtMs: number;
  endsAtMs: number;
  winners: RankingSnapshotWinner[];
  totalParticipants: number;
  totalScore: number;
  finalizedAtIso: string;
}

export interface RankingHistoryResponse {
  category: RankingCategory;
  period: RankingPeriod;
  scopeId: string;
  snapshots: RankingSnapshotRecord[];
  serverNowMs: number;
}

export interface RankingAuditRecord {
  id: string;
  action: 'gift_reverse' | 'score_adjust';
  category: RankingCategory;
  period: RankingPeriod;
  periodKey: string;
  scopeId: string;
  targetId: string;
  txId?: string;
  deltaScore: number;
  reason: string;
  actorUid: string;
  actorName: string;
  createdAtIso: string;
}

export interface RoomDailyTaskDoc {
  dateKey: string;
  roomId: string;
  hostUid: string;
  beansReceived: number;
  uniqueGiversCount: number;
  uniqueGuestsCount: number;
  heartCount: number;
  hostRewardClaimed: boolean;
  hostRewardClaimedAtIso?: string;
  participantClaimsCount: number;
  participantRewardClaimedByViewer?: boolean;
  viewerIsEligibleParticipant?: boolean;
  updatedAtIso?: string;
}

export interface RoomHeatListEntry {
  id: string;
  hostUid: string;
  hostName: string;
  avatar: string;
  title: string;
  heatScore: number;
  diamondScore: number;
  heartCount: number;
  peakViewers: number;
  isCurrentRoom?: boolean;
}


