import {
  lazy,
  Suspense,
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
  useDeferredValue,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { NO_AUTOFILL_INPUT_PROPS } from './utils/noAutofillInputProps';
import { enterFullscreenSafe, exitFullscreenSafe } from './utils/fullscreen';
import {
  Search,
  ArrowUpRight,
  X,
  AlertTriangle,
  Megaphone,
  Users,
  BookOpen,
  Globe,
  ChevronDown,
  CalendarCheck,
  UserCheck,
  MessagesSquare,
  ShieldCheck,
  Compass,
  Radio,
  Mic,
  Video,
  Wallet,
  Award,
  Sparkles,
  User,
} from 'lucide-react';
import type { TnoAuthUser } from './services/authService';
import {
  DEFAULT_FAMILY_INFO,
  OWNER_MEMBER,
  ROLE_HOLDERS,
  ROLE_ORDER,
} from './data/defaultFamily';
import { FAMILY_MEMBERS_ROSTER } from './data/membersRoster';
import { TRANSLATIONS, Language } from './data/translations';
import { FamilyMember } from './types/family';
import type {
  AdminAuditLog,
  Announcement,
  Conversation,
  DiscoveryTab,
  FollowRelation,
  GiftTransaction,
  GroupMessage,
  HirayaEvent,
  IntegrationStatus,
  LeadershipRosterEntry,
  LiveRoom,
  LiveRoomType,
  MediaPost,
  MemberDirectoryProfile,
  ModerationQueueItem,
  ModerationReport,
  NotificationItem,
  PkBattle,
  PlatformSettings,
  RechargeOrder,
  ReportAppeal,
  ShowcaseFamilyRole,
  UserAccount,
  UserMissionProgress,
  WalletAccount,
  WalletTransaction,
  WithdrawalRequest,
} from './types/community';
import { AuthModal, type AuthModalTab } from './components/AuthModal';
import {
  AuthGateScreen,
  CompleteProfileGateScreen,
} from './components/AuthGateScreen';
import { NotificationCenter } from './components/NotificationCenter';
import {
  DISCOVERY_TABS,
  DiscoveryHomeSection,
} from './components/DiscoveryHomeSection';
import { requestBrowserGeolocation } from './utils/geolocation';
import { HirayaLogo } from './components/HirayaLogo';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  OfflineIndicator,
  PWAInstallModal,
  PWAUpdateBanner,
} from './components/PWAControls';

import { lazyWithRetry, preloadModule } from './utils/lazyWithRetry';

const MemberModal = lazyWithRetry(() =>
  import('./components/MemberModal').then((m) => ({ default: m.MemberModal }))
);
const DeveloperModal = lazyWithRetry(() =>
  import('./components/DeveloperModal').then((m) => ({
    default: m.DeveloperModal,
  }))
);
const ImageLightbox = lazyWithRetry(() =>
  import('./components/ImageLightbox').then((m) => ({
    default: m.ImageLightbox,
  }))
);
const RosterSection = lazyWithRetry(() =>
  import('./components/RosterSection').then((m) => ({
    default: m.RosterSection,
  }))
);
const MembersSection = lazyWithRetry(() =>
  import('./components/MembersSection').then((m) => ({
    default: m.MembersSection,
  }))
);
const AttendanceSection = lazyWithRetry(() =>
  import('./components/PolicySections').then((m) => ({
    default: m.AttendanceSection,
  }))
);
const QuotaSection = lazyWithRetry(() =>
  import('./components/PolicySections').then((m) => ({
    default: m.QuotaSection,
  }))
);
const RulesSection = lazyWithRetry(() =>
  import('./components/PolicySections').then((m) => ({
    default: m.RulesSection,
  }))
);
const ViolationsSection = lazyWithRetry(() =>
  import('./components/PolicySections').then((m) => ({
    default: m.ViolationsSection,
  }))
);
const CommunityHubSection = lazyWithRetry(() =>
  import('./components/CommunityHubSection').then((m) => ({
    default: m.CommunityHubSection,
  }))
);
const UnifiedChatsSection = lazyWithRetry(() =>
  import('./components/UnifiedChatsSection').then((m) => ({
    default: m.UnifiedChatsSection,
  }))
);
const MemberProfileModal = lazyWithRetry(() =>
  import('./components/ProfilePages').then((m) => ({
    default: m.MemberProfileModal,
  }))
);
const MyProfileSection = lazyWithRetry(() =>
  import('./components/ProfilePages').then((m) => ({
    default: m.MyProfileSection,
  }))
);
const AccountSettingsSection = lazyWithRetry(() =>
  import('./components/AccountSettingsSection').then((m) => ({
    default: m.AccountSettingsSection,
  }))
);
const AdminDashboardSection = lazyWithRetry(() =>
  import('./components/AdminDashboardSection').then((m) => ({
    default: m.AdminDashboardSection,
  }))
);
const MediaFeedSection = lazyWithRetry(() =>
  import('./components/MediaFeedSection').then((m) => ({
    default: m.MediaFeedSection,
  }))
);
const LiveRoomsSection = lazyWithRetry(() =>
  import('./components/LiveRoomsSection').then((m) => ({
    default: m.LiveRoomsSection,
  }))
);
const WalletSection = lazyWithRetry(() =>
  import('./components/WalletSection').then((m) => ({
    default: m.WalletSection,
  }))
);
const EventsMissionsSection = lazyWithRetry(() =>
  import('./components/EventsMissionsSection').then((m) => ({
    default: m.EventsMissionsSection,
  }))
);
const PartyRoomsSection = lazyWithRetry(() =>
  import('./components/PartyRoomsSection').then((m) => ({
    default: m.PartyRoomsSection,
  }))
);
import {
  useOnlineStatus,
  usePWAInstall,
  usePWAUpdate,
} from './hooks/usePWA';
import {
  logoutMemberAccount,
  refreshAuthVerificationState,
  resendVerificationEmail,
  subscribeAuthUser,
  subscribeMyAccount,
  syncBootstrappedAdminIfEligible,
  updatePresenceStatus,
} from './services/authService';
import {
  ensureConversationExists,
  isAdminAccount,
  markAllNotificationsRead,
  subscribeAllUsersForAdmin,
  subscribeAnnouncements,
  subscribeApprovedMembers,
  subscribeFollows,
  subscribeGroupMessages,
  subscribeLeadershipRoster,
  subscribeMediaPosts,
  subscribeMyConversations,
  subscribeMyNotifications,
  subscribeReportsForAdmin,
} from './services/communityService';
import { subscribeLiveRooms } from './services/liveRoomService';
import {
  DEFAULT_EVENTS,
  subscribeAuditLogs,
  subscribeEvents,
  subscribeModerationQueue,
  subscribeMyMissions,
  subscribeMyWallet,
  subscribePkBattles,
  subscribePlatformSettings,
  subscribeRecentGiftTransactions,
  subscribeRechargeOrders,
  subscribeReportAppeals,
  subscribeWalletTransactions,
  subscribeWithdrawalRequests,
} from './services/hirayaEconomyService';
import { fetchIntegrationsStatus } from './services/storageService';
import { type LightboxImage, memberToLightbox } from './utils/lightbox';
import { performanceManager } from './utils/performanceManager';

export type PageSection =
  | 'home'
  | 'party'
  | 'live'
  | 'voice'
  | 'video'
  | 'messages'
  | 'chat'
  | 'community'
  | 'media'
  | 'hub'
  | 'wallet'
  | 'events'
  | 'profile'
  | 'settings'
  | 'admin'
  | 'roster'
  | 'members'
  | 'attendance'
  | 'quota'
  | 'rules'
  | 'violations';

const PRIMARY_DESKTOP_TABS: PageSection[] = [
  'home',
  'party',
  'media',
  'messages',
  'wallet',
  'events',
  'profile',
];

const FAMILY_MORE_TABS: PageSection[] = [
  'roster',
  'members',
  'hub',
  'attendance',
  'quota',
  'rules',
  'violations',
];

const SECTION_PATHS: Record<PageSection, string> = {
  home: '/',
  party: '/party',
  live: '/live',
  voice: '/voice',
  video: '/video',
  messages: '/messages',
  chat: '/chat',
  community: '/community',
  media: '/media',
  hub: '/hub',
  wallet: '/wallet',
  events: '/events',
  profile: '/profile',
  settings: '/settings',
  admin: '/admin',
  roster: '/roster',
  members: '/members',
  attendance: '/attendance',
  quota: '/quota',
  rules: '/rules',
  violations: '/violations',
};

function getSectionFromLocation(): PageSection {
  if (typeof window === 'undefined') return 'home';
  const rawPath =
    window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const rawHash = window.location.hash.toLowerCase().replace(/^#\/?/, '');
  const candidate = rawPath !== '/' ? rawPath.slice(1) : rawHash;
  if (candidate === 'party') return 'party';
  if (candidate === 'live' || candidate === 'camera') return 'live';
  if (candidate === 'voice') return 'voice';
  if (candidate === 'video') return 'video';
  if (candidate === 'messages' || candidate === 'dm') return 'messages';
  if (candidate === 'chat' || candidate === 'group-chat') return 'chat';
  if (candidate === 'community') return 'community';
  if (candidate === 'media' || candidate === 'feed' || candidate === 'posts')
    return 'media';
  if (candidate === 'hub' || candidate === 'panel') return 'hub';
  if (candidate === 'wallet' || candidate === 'diamonds' || candidate === 'recharge')
    return 'wallet';
  if (candidate === 'events' || candidate === 'missions' || candidate === 'rankings')
    return 'events';
  if (candidate === 'profile' || candidate === 'my-profile') return 'profile';
  if (candidate === 'settings' || candidate === 'account-settings')
    return 'settings';
  if (candidate === 'admin' || candidate === 'admin-dashboard') return 'admin';
  if (candidate === 'roster') return 'roster';
  if (candidate === 'members' || candidate === 'family-members') return 'members';
  if (candidate === 'attendance' || candidate === 'daily-attendance')
    return 'attendance';
  if (candidate === 'quota' || candidate === 'quota-policy') return 'quota';
  if (candidate === 'rules' || candidate === 'official-rules') return 'rules';
  if (candidate === 'violations' || candidate === 'violations-policy')
    return 'violations';
  return 'home';
}

function getInitialLanguage(): Language {
  return 'en';
}

interface QuickJumpMatch {
  id: string;
  label: string;
  sublabel: string;
  section: PageSection;
  targetElementId?: string;
  memberProfile?: MemberDirectoryProfile;
  openRoom?: { roomId: string; mode: 'live' | 'voice' | 'video' };
}

interface IndexedQuickMember {
  id: string;
  displayIgn: string;
  roleNote: string;
  combatPointsFormatted: string;
  searchText: string;
}

const INDEXED_QUICK_MEMBERS: IndexedQuickMember[] = FAMILY_MEMBERS_ROSTER.map(
  (member) => ({
    id: member.id,
    displayIgn: member.displayIgn,
    roleNote: member.badge
      ? member.badge
      : member.roleOverline
      ? member.roleOverline.replace(/\s+/g, '').toUpperCase()
      : '',
    combatPointsFormatted: member.combatPoints.toLocaleString(),
    searchText: [
      member.name,
      member.coreName,
      member.displayIgn,
      (member.roleOverline ?? '').replace(/\s+/g, ''),
      member.badge ?? '',
      String(member.combatPoints),
    ]
      .join('\n')
      .toLowerCase(),
  })
);

const SORTED_ROLE_HOLDERS: FamilyMember[] = [...ROLE_HOLDERS].sort((a, b) => {
  const orderDiff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
  if (orderDiff !== 0) return orderDiff;
  return a.name.localeCompare(b.name);
});

const ALL_PEOPLE: FamilyMember[] = [OWNER_MEMBER, ...SORTED_ROLE_HOLDERS];

const EMPTY_WALLET: WalletAccount = {
  uid: '',
  diamondBalance: 0,
  earningsDiamonds: 0,
  totalRecharged: 0,
  totalSpent: 0,
};

export default function App() {
  const familyInfo = DEFAULT_FAMILY_INFO;
  const language = getInitialLanguage();
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isHeaderSearchOpen, setIsHeaderSearchOpen] = useState(false);
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<PageSection>(
    getSectionFromLocation
  );
  const [discoveryTab, setDiscoveryTab] = useState<DiscoveryTab>('popular');
  const [communityViewMode, setCommunityViewMode] = useState<'feed' | 'hub'>('feed');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(
    null
  );
  const [selectedCommunityMember, setSelectedCommunityMember] =
    useState<MemberDirectoryProfile | null>(null);
  const [enlargedImage, setEnlargedImage] = useState<LightboxImage | null>(
    null
  );
  const [copiedMemberId, setCopiedMemberId] = useState<string | null>(null);
  const [isDevModalOpen, setIsDevModalOpen] = useState(false);
  const [visitCount, setVisitCount] = useState<number | null>(null);

  // Auth & Community State
  const [authUser, setAuthUser] = useState<TnoAuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [myAccount, setMyAccount] = useState<UserAccount | null>(null);
  const [myAccountLoaded, setMyAccountLoaded] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('login');
  const [verificationFeedback, setVerificationFeedback] = useState<
    string | null
  >(null);

  const [communityMembers, setCommunityMembers] = useState<
    MemberDirectoryProfile[]
  >([]);
  const [groupMessages, setGroupMessages] = useState<GroupMessage[]>([]);
  const [groupChatLimit, setGroupChatLimit] = useState(60);
  const [mediaPosts, setMediaPosts] = useState<MediaPost[]>([]);
  const [mediaPostsLimit, setMediaPostsLimit] = useState(25);
  const [leadershipDocs, setLeadershipDocs] = useState<LeadershipRosterEntry[]>(
    []
  );
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // HIRAYA Platform Economy & Live State
  const [wallet, setWallet] = useState<WalletAccount>(EMPTY_WALLET);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [rechargeOrders, setRechargeOrders] = useState<RechargeOrder[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [giftTransactions, setGiftTransactions] = useState<GiftTransaction[]>([]);
  const [liveRooms, setLiveRooms] = useState<LiveRoom[]>([]);
  const [follows, setFollows] = useState<FollowRelation[]>([]);
  const [pkBattles, setPkBattles] = useState<PkBattle[]>([]);
  const [userMissions, setUserMissions] = useState<UserMissionProgress[]>([]);
  const [events, setEvents] = useState<HirayaEvent[]>(DEFAULT_EVENTS);
  const [integrationStatus, setIntegrationStatus] =
    useState<IntegrationStatus | null>(null);
  const [platformSettings, setPlatformSettings] = useState<
    PlatformSettings | undefined
  >(undefined);

  // Admin State
  const [adminAllUsers, setAdminAllUsers] = useState<UserAccount[]>([]);
  const [adminReports, setAdminReports] = useState<ModerationReport[]>([]);
  const [moderationQueue, setModerationQueue] = useState<ModerationQueueItem[]>([]);
  const [appeals, setAppeals] = useState<ReportAppeal[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  // Live Stage Control State
  const [initialRoomParam] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const val = new URLSearchParams(window.location.search).get('room');
      return val && val.trim() ? val.trim() : null;
    } catch {
      return null;
    }
  });
  const [isLiveMinimized, setIsLiveMinimized] = useState(false);
  const [hasActiveLiveRoom, setHasActiveLiveRoom] = useState(false);
  const [pendingJoinRoomId, setPendingJoinRoomId] = useState<string | null>(
    () => initialRoomParam
  );
  const [liveSetupTrigger, setLiveSetupTrigger] = useState<{
    nonce: number;
    mode?: LiveRoomType;
  } | null>(null);
  const [lastChatTab, setLastChatTab] = useState<'chat' | 'messages'>(() =>
    getSectionFromLocation() === 'chat' ? 'chat' : 'messages'
  );

  const headerSearchRef = useRef<HTMLDivElement>(null);
  const headerSearchInputRef = useRef<HTMLInputElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const lastExploreSectionRef = useRef<PageSection>('home');

  // PWA Hooks
  const isOnline = useOnlineStatus();
  const {
    canInstallNatively,
    isIOS,
    isInstalled,
    showPromptModal,
    setShowPromptModal,
    dismissPrompt,
    triggerInstall,
  } = usePWAInstall();
  const { needRefresh, isUpdating, applyUpdate, dismissUpdate } = usePWAUpdate();

  const t = TRANSLATIONS[language];

  const isAdmin = useMemo(() => {
    if (!authReady || !authUser) return false;
    return (
      isAdminAccount(myAccount) ||
      Boolean(
        authUser.emailVerified &&
          authUser.email?.toLowerCase() === 'markanthonydelmundo20@gmail.com'
      )
    );
  }, [authReady, authUser, myAccount]);

  const isApprovedCommunityUser = Boolean(
    authReady &&
      authUser &&
      myAccount &&
      (myAccount.accountStatus === 'approved' || isAdmin)
  );

  const unreadDmCount = useMemo(() => {
    if (!myAccount) return 0;
    return conversations.reduce(
      (sum, c) => sum + (c.unreadCounts?.[myAccount.uid] ?? 0),
      0
    );
  }, [conversations, myAccount]);

  useEffect(() => {
    let lastScrolled = window.scrollY > 14;
    setIsHeaderScrolled(lastScrolled);
    const onScroll = () => {
      const scrolled = window.scrollY > 14;
      if (scrolled !== lastScrolled) {
        lastScrolled = scrolled;
        setIsHeaderScrolled(scrolled);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Unique-IP Visit Counter
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    import('./services/visitCounter')
      .then(({ recordWebsiteVisit, subscribeWebsiteVisits }) => {
        if (!active) return;
        unsubscribe = subscribeWebsiteVisits(
          (count) => {
            if (active) setVisitCount(count);
          },
          () => {}
        );

        recordWebsiteVisit()
          .then((count) => {
            if (active) setVisitCount(count);
          })
          .catch(() => {});
      })
      .catch(() => {});

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  // Global Adaptive Performance Manager
  useEffect(() => {
    performanceManager.start();
    return () => {
      performanceManager.dispose();
    };
  }, []);

  // Integration Capabilities Check
  useEffect(() => {
    fetchIntegrationsStatus().then(setIntegrationStatus).catch(() => {});
  }, []);

  // Firebase Auth Subscription
  useEffect(() => {
    const unsub = subscribeAuthUser((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        setMyAccountLoaded(false);
        syncBootstrappedAdminIfEligible(user).catch(() => {});
      } else {
        setMyAccount(null);
        setMyAccountLoaded(false);
        setCommunityMembers([]);
        setGroupMessages([]);
        setMediaPosts([]);
        setLeadershipDocs([]);
        setConversations([]);
        setAnnouncements([]);
        setNotifications([]);
        setWallet(EMPTY_WALLET);
        setWalletTransactions([]);
        setRechargeOrders([]);
        setWithdrawals([]);
        setGiftTransactions([]);
        setLiveRooms([]);
        setFollows([]);
        setPkBattles([]);
        setUserMissions([]);
        setAdminAllUsers([]);
        setAdminReports([]);
        setModerationQueue([]);
        setAppeals([]);
        setAuditLogs([]);
      }
    });
    return () => unsub();
  }, []);

  // Own Account, Wallet, Missions, Settings & Notifications Subscriptions
  useEffect(() => {
    if (!authReady || !authUser) return;
    const unsubAccount = subscribeMyAccount(
      authUser.uid,
      (acc) => {
        setMyAccount(acc);
        setMyAccountLoaded(true);
      },
      () => {
        setMyAccountLoaded(true);
      }
    );
    const unsubNotifs = subscribeMyNotifications(
      authUser.uid,
      (items) => setNotifications(items),
      () => {}
    );
    const unsubWallet = subscribeMyWallet(authUser.uid, setWallet);
    const unsubWalletTxs = subscribeWalletTransactions(
      authUser.uid,
      setWalletTransactions
    );
    const unsubMissions = subscribeMyMissions(authUser.uid, setUserMissions);
    const unsubSettings = subscribePlatformSettings(setPlatformSettings);
    return () => {
      unsubAccount();
      unsubNotifs();
      unsubWallet();
      unsubWalletTxs();
      unsubMissions();
      unsubSettings();
    };
  }, [authReady, authUser]);

  // Presence Heartbeat
  const myAccountUid = myAccount?.uid ?? null;
  useEffect(() => {
    if (!authReady || !authUser || !myAccountUid) return;
    const uid = authUser.uid;
    updatePresenceStatus(uid, true).catch(() => {});

    const onVisibility = () => {
      updatePresenceStatus(uid, document.visibilityState === 'visible').catch(
        () => {}
      );
    };
    const onBeforeUnload = () => {
      updatePresenceStatus(uid, false).catch(() => {});
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [authReady, authUser, myAccountUid]);

  // Approved Community Subscriptions (core listeners independent of pagination limits)
  useEffect(() => {
    if (!isApprovedCommunityUser || !authUser) return;
    const unsubMembers = subscribeApprovedMembers(setCommunityMembers, () => {});
    const unsubConvs = subscribeMyConversations(
      authUser.uid,
      setConversations,
      () => {}
    );
    const unsubRooms = subscribeLiveRooms(setLiveRooms, () => {});
    const unsubFollows = subscribeFollows(setFollows);
    const unsubEvents = subscribeEvents(setEvents);

    let secondaryUnsubs: Array<() => void> = [];
    const deferredTimer = window.setTimeout(() => {
      secondaryUnsubs = [
        subscribeLeadershipRoster(setLeadershipDocs, () => {}),
        subscribeAnnouncements(setAnnouncements, () => {}),
        subscribePkBattles(setPkBattles),
        subscribeRecentGiftTransactions(setGiftTransactions),
        subscribeRechargeOrders(authUser.uid, isAdmin, setRechargeOrders),
        subscribeWithdrawalRequests(authUser.uid, isAdmin, setWithdrawals),
      ];
    }, 220);

    const preloadTimer = window.setTimeout(() => {
      preloadModule(() => import('./components/LiveRoomsSection'));
    }, 1200);

    return () => {
      window.clearTimeout(deferredTimer);
      window.clearTimeout(preloadTimer);
      unsubMembers();
      unsubConvs();
      unsubRooms();
      unsubFollows();
      unsubEvents();
      for (const unsub of secondaryUnsubs) {
        unsub();
      }
    };
  }, [isApprovedCommunityUser, authUser, isAdmin]);

  const shouldSubscribeMediaFeed =
    activeSection === 'community' ||
    activeSection === 'media' ||
    activeSection === 'profile' ||
    Boolean(selectedCommunityMember);

  const shouldSubscribeGroupChat =
    activeSection === 'chat' ||
    activeSection === 'messages' ||
    activeSection === 'hub' ||
    activeSection === 'admin' ||
    (activeSection === 'community' && communityViewMode === 'hub');

  const shouldSubscribeAdmin = isAdmin && activeSection === 'admin';

  // Paginated Media Feed Subscription (isolated & active-view scoped so background churn doesn't re-render live rooms)
  useEffect(() => {
    if (!isApprovedCommunityUser || !authUser || !shouldSubscribeMediaFeed) return;
    const unsubMedia = subscribeMediaPosts(
      mediaPostsLimit,
      setMediaPosts,
      () => {}
    );
    return () => unsubMedia();
  }, [isApprovedCommunityUser, authUser, mediaPostsLimit, shouldSubscribeMediaFeed]);

  // Paginated Community Group Chat Subscription (isolated & active-view scoped)
  useEffect(() => {
    if (!isApprovedCommunityUser || !authUser || !shouldSubscribeGroupChat) return;
    let cancelled = false;
    let unsubGroup: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      unsubGroup = subscribeGroupMessages(
        groupChatLimit,
        setGroupMessages,
        () => {}
      );
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unsubGroup?.();
    };
  }, [isApprovedCommunityUser, authUser, groupChatLimit, shouldSubscribeGroupChat]);

  // Admin Subscriptions (active only when Admin Dashboard is open)
  useEffect(() => {
    if (!authReady || !shouldSubscribeAdmin) return;
    const unsubUsers = subscribeAllUsersForAdmin(setAdminAllUsers, () => {});
    const unsubReports = subscribeReportsForAdmin(setAdminReports, () => {});
    const unsubModQ = subscribeModerationQueue(setModerationQueue);
    const unsubAppeals = subscribeReportAppeals(null, true, setAppeals);
    const unsubAudit = subscribeAuditLogs(setAuditLogs);
    return () => {
      unsubUsers();
      unsubReports();
      unsubModQ();
      unsubAppeals();
      unsubAudit();
    };
  }, [authReady, shouldSubscribeAdmin]);

  useEffect(() => {
    document.documentElement.lang = 'en';
    try {
      window.localStorage.setItem('tno_language', 'en');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setActiveSection(getSectionFromLocation());
      setIsHeaderSearchOpen(false);
      setIsMoreMenuOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Auto-clear DM notifications when opening that conversation
  useEffect(() => {
    if (activeSection !== 'messages' || !activeConversationId) return;
    const matchingUnread = notifications.filter(
      (n) =>
        !n.read &&
        n.linkSection === 'messages' &&
        n.linkTargetId === activeConversationId
    );
    if (matchingUnread.length > 0) {
      markAllNotificationsRead(matchingUnread).catch(() => {});
    }
  }, [activeSection, activeConversationId, notifications]);

  useEffect(() => {
    if (!isHeaderSearchOpen && !isMoreMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        isHeaderSearchOpen &&
        headerSearchRef.current &&
        !headerSearchRef.current.contains(target)
      ) {
        setIsHeaderSearchOpen(false);
      }
      if (
        isMoreMenuOpen &&
        moreMenuRef.current &&
        !moreMenuRef.current.contains(target)
      ) {
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isHeaderSearchOpen, isMoreMenuOpen]);

  const handleCopyId = useCallback(
    (
      e: ReactMouseEvent<HTMLButtonElement>,
      memberId: string,
      bigoId: string
    ) => {
      e.stopPropagation();
      navigator.clipboard?.writeText(bigoId).catch(() => {});
      setCopiedMemberId(memberId);
      setTimeout(() => {
        setCopiedMemberId((prev) => (prev === memberId ? null : prev));
      }, 1600);
    },
    []
  );

  const effectiveLeadershipEntries = useMemo<LeadershipRosterEntry[]>(() => {
    if (leadershipDocs.length > 0) {
      return [...leadershipDocs].sort((a, b) => {
        const roleDiff =
          (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99);
        if (roleDiff !== 0) return roleDiff;
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.name.localeCompare(b.name);
      });
    }
    return ALL_PEOPLE.map((m, idx) => ({
      id: m.id,
      name: m.name,
      role: m.role as ShowcaseFamilyRole,
      specialty: m.specialty,
      bio: m.bio,
      avatarUrl: m.avatarUrl,
      bigoId: m.bigoId ?? '',
      sortOrder: idx,
      updatedAt: null,
    }));
  }, [leadershipDocs]);

  const { dynamicOwners, dynamicRoleHolders } = useMemo(() => {
    const asFamilyMembers: FamilyMember[] = effectiveLeadershipEntries.map(
      (entry) => {
        const defaultMatch = ALL_PEOPLE.find((d) => d.id === entry.id);
        return {
          id: entry.id,
          name: entry.name,
          role: entry.role,
          secondaryRoles: defaultMatch?.secondaryRoles,
          avatarUrl: entry.avatarUrl,
          fullAvatarUrl:
            entry.avatarUrl === defaultMatch?.avatarUrl
              ? defaultMatch?.fullAvatarUrl
              : entry.avatarUrl,
          bio: entry.bio,
          specialty: entry.specialty,
          bigoId: entry.bigoId || undefined,
        };
      }
    );
    const owners = asFamilyMembers.filter((m) => m.role === 'Owner');
    const others = asFamilyMembers.filter((m) => m.role !== 'Owner');
    return { dynamicOwners: owners, dynamicRoleHolders: others };
  }, [effectiveLeadershipEntries]);

  const indexedQuickJumpPool = useMemo(() => {
    const combinedLeaders = [...dynamicOwners, ...dynamicRoleHolders];
    const people = combinedLeaders.map((person) => {
      const roleLabel = t.roleLabels[person.role];
      const specialty = person.specialty || t.memberText[person.id]?.specialty || '';
      return {
        match: {
          id: `jump-${person.id}`,
          label: person.name,
          sublabel: person.bigoId
            ? `${roleLabel} · ${specialty} · ID: ${person.bigoId}`
            : `${roleLabel} · ${specialty}`,
          section: 'roster' as PageSection,
          targetElementId:
            person.id === dynamicOwners[0]?.id ? 'owner-card' : `card-${person.id}`,
        },
        searchText: [
          person.name,
          roleLabel,
          specialty,
          person.specialty,
          person.bigoId ?? '',
        ]
          .join('\n')
          .toLowerCase(),
      };
    });

    const sections: Array<{ match: QuickJumpMatch; searchText: string }> = [
      {
        id: 'jump-section-home',
        label: 'Hiraya Live Discovery',
        sublabel: 'Follow · Popular · Featured · Explore · Nearby Live Streams',
        section: 'home' as PageSection,
        targetElementId: 'discovery-home',
      },
      {
        id: 'jump-section-party',
        label: 'Hiraya Party Rooms',
        sublabel: 'Multi-Guest Panels & Voice Room Lounges',
        section: 'party' as PageSection,
        targetElementId: 'party-rooms',
      },
      {
        id: 'jump-section-media',
        label: 'Hiraya Media Feed',
        sublabel: 'Community Posts, Photos, Videos & Updates',
        section: 'media' as PageSection,
        targetElementId: 'media-feed',
      },
      {
        id: 'jump-section-messages',
        label: 'Hiraya Messages (Group Chat & DMs)',
        sublabel: 'Real-time Group Chat & Private Direct Messages',
        section: 'messages' as PageSection,
        targetElementId: 'tno-messenger',
      },
      {
        id: 'jump-section-wallet',
        label: 'Hiraya Diamond Wallet & GCash Recharge',
        sublabel: 'PayMongo GCash Checkout · Transactions · Creator Cashout',
        section: 'wallet' as PageSection,
        targetElementId: 'hiraya-wallet',
      },
      {
        id: 'jump-section-events',
        label: 'Hiraya Events, Missions & Rankings',
        sublabel: 'Lucky Star · Daily Missions · VIP Levels · Top Creators',
        section: 'events' as PageSection,
        targetElementId: 'hiraya-events',
      },
      {
        id: 'jump-section-profile',
        label: 'My Profile & Settings',
        sublabel: 'User ID · Wallet · Edit Profile · Account Settings',
        section: 'profile' as PageSection,
        targetElementId: 'my-profile',
      },
      {
        id: 'jump-section-roster',
        label: 'Official Family Owner & Roles',
        sublabel: `${t.nav.roster} · ${dynamicOwners[0]?.name ?? 'Owner'}`,
        section: 'roster' as PageSection,
        targetElementId: 'owner-card',
      },
      {
        id: 'jump-section-members',
        label: t.membersPage.heading,
        sublabel: `${t.nav.members} · ${FAMILY_MEMBERS_ROSTER.length} Roster + Hiraya Accounts`,
        section: 'members' as PageSection,
        targetElementId: 'members-directory',
      },
      {
        id: 'jump-section-rules',
        label: t.rules.heading,
        sublabel: t.rules.eyebrow,
        section: 'rules' as PageSection,
        targetElementId: 'official-rules',
      },
    ].map((sec) => ({
      match: sec,
      searchText: `${sec.label}\n${sec.sublabel}`.toLowerCase(),
    }));

    const creators = communityMembers.map((m) => ({
      match: {
        id: `jump-creator-${m.uid}`,
        label: `${m.displayName} (@${m.username})`,
        sublabel: `User ID: ${m.bigoId} · ${m.familyRole}`,
        section: 'members' as PageSection,
        memberProfile: m,
      },
      searchText: `${m.displayName}\n${m.username}\n@${m.username}\n${m.bigoId}\n${m.familyRole}`.toLowerCase(),
    }));

    const activeRooms = liveRooms
      .filter((r) => r.isActive)
      .map((r) => ({
        match: {
          id: `jump-room-${r.id}`,
          label: `${r.title} · LIVE`,
          sublabel: `@${r.hostName}${r.hostBigoId ? ` · User ID: ${r.hostBigoId}` : ''} · ${r.activeViewers ?? 1} watching`,
          section: (r.roomType === 'voice'
            ? 'voice'
            : r.roomType === 'video'
              ? 'video'
              : 'live') as PageSection,
          openRoom: {
            roomId: r.id,
            mode: (r.roomType === 'voice'
              ? 'voice'
              : r.roomType === 'video'
                ? 'video'
                : 'live') as 'live' | 'voice' | 'video',
          },
        },
        searchText: `${r.title}\n${r.hostName}\n${r.hostBigoId ?? ''}\n${r.category ?? ''}`.toLowerCase(),
      }));

    return { people, sections, creators, activeRooms };
  }, [t, dynamicOwners, dynamicRoleHolders, communityMembers, liveRooms]);

  const quickJumpMatches = useMemo<QuickJumpMatch[]>(() => {
    if (!isHeaderSearchOpen && !deferredSearchQuery.trim()) return [];
    const rawQ = deferredSearchQuery.trim().toLowerCase();
    const q = rawQ.startsWith('@') ? rawQ.slice(1) : rawQ;
    const matches: QuickJumpMatch[] = [];

    if (q) {
      for (const item of indexedQuickJumpPool.creators) {
        if (item.searchText.includes(q)) {
          matches.push(item.match);
          if (matches.length >= 10) return matches;
        }
      }

      for (const item of indexedQuickJumpPool.activeRooms) {
        if (item.searchText.includes(q)) {
          matches.push(item.match);
          if (matches.length >= 10) return matches;
        }
      }
    }

    for (const item of indexedQuickJumpPool.sections) {
      if (!q || item.searchText.includes(q)) {
        matches.push(item.match);
        if (matches.length >= 10) return matches;
      }
    }

    for (const item of indexedQuickJumpPool.people) {
      if (!q || item.searchText.includes(q)) {
        matches.push(item.match);
        if (matches.length >= 10) return matches;
      }
    }

    if (q) {
      for (const member of INDEXED_QUICK_MEMBERS) {
        if (member.searchText.includes(q)) {
          const roleNote = member.roleNote || t.membersPage.memberBadge;
          matches.push({
            id: `jump-${member.id}`,
            label: member.displayIgn,
            sublabel: `${t.nav.members} · ${roleNote} · ${member.combatPointsFormatted}`,
            section: 'members',
            targetElementId: `card-${member.id}`,
          });
          if (matches.length >= 10) return matches;
        }
      }
    }

    return matches;
  }, [indexedQuickJumpPool, isHeaderSearchOpen, deferredSearchQuery, t]);

  const syncSectionUrl = useCallback((section: PageSection) => {
    try {
      const nextPath = SECTION_PATHS[section];
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ section }, '', nextPath);
      }
    } catch {
      // Ignore history API restrictions
    }
  }, []);

  const isLiveStageSection = (sec: PageSection) =>
    sec === 'live' || sec === 'voice' || sec === 'video';

  const switchSection = useCallback(
    (section: PageSection) => {
      if (section === 'chat' || section === 'messages') {
        setLastChatTab(section);
      }
      if (section === 'media' || section === 'community') {
        void enterFullscreenSafe();
      } else if (!isLiveStageSection(section)) {
        void exitFullscreenSafe();
      }
      if (!isLiveStageSection(section)) {
        lastExploreSectionRef.current = section;
        if (hasActiveLiveRoom) {
          setIsLiveMinimized(true);
        }
      } else {
        preloadModule(() => import('./components/LiveRoomsSection'));
        setIsLiveMinimized(false);
      }
      setActiveSection((prev) => (prev === section ? prev : section));
      setIsHeaderSearchOpen(false);
      setIsMoreMenuOpen(false);
      syncSectionUrl(section);
      if (window.scrollY > 4) {
        requestAnimationFrame(() => window.scrollTo(0, 0));
      }
    },
    [syncSectionUrl, hasActiveLiveRoom]
  );

  const handleOpenRoomFromAny = useCallback(
    (roomId: string, preferredMode: 'live' | 'voice' | 'video' = 'live') => {
      preloadModule(() => import('./components/LiveRoomsSection'));
      setPendingJoinRoomId(roomId);
      setIsLiveMinimized(false);
      switchSection(preferredMode);
    },
    [switchSection]
  );

  const handleOpenGoLiveFromAny = useCallback(
    (preferredMode: LiveRoomType = 'standard_live') => {
      preloadModule(() => import('./components/LiveRoomsSection'));
      setLiveSetupTrigger({ nonce: Date.now(), mode: preferredMode });
      const targetTab: PageSection =
        preferredMode === 'voice'
          ? 'voice'
          : preferredMode === 'video'
          ? 'video'
          : 'live';
      switchSection(targetTab);
    },
    [switchSection]
  );

  const handleMinimizeLiveRoom = useCallback(() => {
    void exitFullscreenSafe();
    setIsLiveMinimized(true);
    const fallbackTarget =
      lastExploreSectionRef.current &&
      !isLiveStageSection(lastExploreSectionRef.current)
        ? lastExploreSectionRef.current
        : 'home';
    setActiveSection(fallbackTarget);
    setIsHeaderSearchOpen(false);
    syncSectionUrl(fallbackTarget);
  }, [syncSectionUrl]);

  const handleMaximizeLiveRoom = useCallback(() => {
    setIsLiveMinimized(false);
    setActiveSection('live');
    setIsHeaderSearchOpen(false);
    syncSectionUrl('live');
  }, [syncSectionUrl]);

  const openAuthModal = useCallback((tab: AuthModalTab = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const handleStartDirectMessage = useCallback(
    async (member: MemberDirectoryProfile) => {
      if (!myAccount) {
        openAuthModal('login');
        return;
      }
      const existing = conversations.find((c) =>
        c.participantUids.includes(member.uid)
      );
      if (existing) {
        setActiveConversationId(existing.id);
      } else {
        setActiveConversationId(null);
      }
      switchSection('messages');
      try {
        const convId = await ensureConversationExists(myAccount, member);
        setActiveConversationId(convId);
      } catch (err) {
        console.error('Unable to initialize direct message conversation:', err);
      }
    },
    [myAccount, conversations, openAuthModal, switchSection]
  );

  const communityMemberByUid = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of communityMembers) {
      map.set(m.uid, m);
    }
    return map;
  }, [communityMembers]);

  const handleSelectMemberByUid = useCallback(
    (uid: string) => {
      const found = communityMemberByUid.get(uid);
      if (found) setSelectedCommunityMember(found);
    },
    [communityMemberByUid]
  );

  const handleMessageMemberByUid = useCallback(
    (uid: string) => {
      const found = communityMemberByUid.get(uid);
      if (found) {
        handleStartDirectMessage(found);
      } else {
        switchSection('messages');
      }
    },
    [communityMemberByUid, handleStartDirectMessage, switchSection]
  );

  const handleNavigateHome = useCallback(
    () => switchSection('home'),
    [switchSection]
  );
  const handleActiveLiveRoomChange = useCallback((active: boolean) => {
    setHasActiveLiveRoom(active);
    if (!active) {
      setIsLiveMinimized(false);
    }
  }, []);
  const handleNavigateWallet = useCallback(
    () => switchSection('wallet'),
    [switchSection]
  );
  const handleNavigateProfile = useCallback(
    () => switchSection('profile'),
    [switchSection]
  );
  const handleConsumeInitialRoom = useCallback(
    () => setPendingJoinRoomId(null),
    []
  );
  const handleOpenAuthLogin = useCallback(
    () => openAuthModal('login'),
    [openAuthModal]
  );

  const handleNotificationNavigate = useCallback(
    (section: string, targetId?: string) => {
      const validSections: PageSection[] = [
        'home',
        'party',
        'live',
        'voice',
        'video',
        'messages',
        'chat',
        'community',
        'media',
        'hub',
        'wallet',
        'events',
        'profile',
        'settings',
        'admin',
        'roster',
        'members',
        'attendance',
        'quota',
        'rules',
        'violations',
      ];
      const targetSec = validSections.includes(section as PageSection)
        ? (section as PageSection)
        : 'home';
      if (targetSec === 'messages' && targetId) {
        setActiveConversationId(targetId);
      }
      if (targetSec === 'live' && targetId) {
        setPendingJoinRoomId(targetId);
      }
      switchSection(targetSec);
    },
    [switchSection]
  );

  const jumpToMatch = useCallback(
    (item: QuickJumpMatch) => {
      setIsHeaderSearchOpen(false);
      if (item.openRoom) {
        handleOpenRoomFromAny(item.openRoom.roomId, item.openRoom.mode);
        return;
      }
      if (item.memberProfile) {
        setSelectedCommunityMember(item.memberProfile);
        return;
      }
      setActiveSection(item.section);
      syncSectionUrl(item.section);

      if (item.targetElementId) {
        const elementId = item.targetElementId;
        setHighlightedId(elementId);
        requestAnimationFrame(() => {
          const el = document.getElementById(elementId);
          if (el) {
            el.scrollIntoView({ behavior: 'auto', block: 'center' });
          } else if (window.scrollY > 4) {
            window.scrollTo(0, 0);
          }
        });
        setTimeout(() => {
          setHighlightedId((prev) => (prev === elementId ? null : prev));
        }, 1200);
      }
    },
    [syncSectionUrl, handleOpenRoomFromAny]
  );

  const scrollToRolesGrid = useCallback(() => {
    document.getElementById('roles-roster')?.scrollIntoView({
      behavior: 'auto',
      block: 'start',
    });
  }, []);

  const toggleHeaderSearch = useCallback(() => {
    setIsMoreMenuOpen(false);
    setIsHeaderSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        requestAnimationFrame(() => headerSearchInputRef.current?.focus());
      }
      return next;
    });
  }, []);

  const handleCloseMemberModal = useCallback(() => setSelectedMember(null), []);
  const handleEnlargeFromMemberModal = useCallback(
    (member: FamilyMember) => {
      setSelectedMember(null);
      setEnlargedImage(memberToLightbox(member, language));
    },
    [language]
  );

  const handleCloseDevModal = useCallback(() => setIsDevModalOpen(false), []);
  const handleEnlargeFromDevModal = useCallback((img: LightboxImage) => {
    setIsDevModalOpen(false);
    setEnlargedImage(img);
  }, []);

  const handleCloseLightbox = useCallback(() => setEnlargedImage(null), []);

  const totalAllCount = dynamicOwners.length + dynamicRoleHolders.length;
  const visibleDesktopTabs = isAdmin
    ? ([...PRIMARY_DESKTOP_TABS, 'admin'] as PageSection[])
    : PRIMARY_DESKTOP_TABS;

  const renderTabIcon = (tabId: PageSection, size: number) => {
    switch (tabId) {
      case 'home':
      case 'live':
        return <Radio size={size} aria-hidden="true" />;
      case 'party':
        return <Sparkles size={size} aria-hidden="true" />;
      case 'voice':
        return <Mic size={size} aria-hidden="true" />;
      case 'video':
        return <Video size={size} aria-hidden="true" />;
      case 'messages':
      case 'chat':
        return <MessagesSquare size={size} aria-hidden="true" />;
      case 'community':
      case 'media':
        return <Globe size={size} aria-hidden="true" />;
      case 'wallet':
        return <Wallet size={size} aria-hidden="true" />;
      case 'events':
        return <Award size={size} aria-hidden="true" />;
      case 'profile':
        return <User size={size} aria-hidden="true" />;
      case 'roster':
        return <Users size={size} aria-hidden="true" />;
      case 'hub':
        return <Compass size={size} aria-hidden="true" />;
      case 'members':
        return <UserCheck size={size} aria-hidden="true" />;
      case 'attendance':
        return <CalendarCheck size={size} aria-hidden="true" />;
      case 'quota':
        return <Megaphone size={size} aria-hidden="true" />;
      case 'rules':
        return <BookOpen size={size} aria-hidden="true" />;
      case 'violations':
        return <AlertTriangle size={size} aria-hidden="true" />;
      case 'admin':
        return <ShieldCheck size={size} aria-hidden="true" />;
      default:
        return null;
    }
  };

  const getTabLabel = (tabId: PageSection): string => {
    switch (tabId) {
      case 'home':
      case 'live':
        return 'Live';
      case 'party':
        return 'Party';
      case 'voice':
        return 'Voice';
      case 'video':
        return 'Video';
      case 'messages':
        return 'Messages';
      case 'media':
        return 'Media';
      case 'community':
        return 'Community';
      case 'wallet':
        return 'Wallet';
      case 'events':
        return 'Events';
      case 'admin':
        return 'Admin';
      case 'profile':
        return 'Profile';
      case 'settings':
        return 'Settings';
      default:
        return t.nav[tabId];
    }
  };

  // Gate 1: Wait briefly while Firebase Auth resolves existing local session
  if (!authReady || (authUser && !myAccountLoaded)) {
    return (
      <div className="min-h-screen bg-[#161423] text-white flex flex-col items-center justify-center p-6">
        <PWAUpdateBanner
          visible={needRefresh || isUpdating}
          isUpdating={isUpdating}
          onUpdate={applyUpdate}
          onDismiss={dismissUpdate}
        />
        <div
          role="status"
          aria-label="HIRAYA"
          className="px-6 py-4 rounded-2xl bg-[#221E32] border border-white/10 flex items-center justify-center shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          <HirayaLogo size={36} showCrown={false} showTagline={false} variant="vibrant" />
        </div>
      </div>
    );
  }

  // Gate 2: Sign In / Sign Up whenever no account is signed in
  if (!authUser) {
    return (
      <>
        <OfflineIndicator isOnline={isOnline} />
        <AuthGateScreen
          language={language}
          onChangeLanguage={() => {}}
          visitCount={visitCount}
          canInstall={canInstallNatively || (isIOS && !isInstalled)}
          onInstallClick={() => {
            if (canInstallNatively) triggerInstall();
            else setShowPromptModal(true);
          }}
        />
        <PWAInstallModal
          isOpen={showPromptModal}
          canInstallNatively={canInstallNatively}
          isIOS={isIOS}
          onInstall={triggerInstall}
          onDismiss={dismissPrompt}
        />
        <PWAUpdateBanner
          visible={needRefresh || isUpdating}
          isUpdating={isUpdating}
          onUpdate={applyUpdate}
          onDismiss={dismissUpdate}
        />
      </>
    );
  }

  // Gate 3: Edge case for sessions lacking a Firestore profile doc
  if (!myAccount) {
    return (
      <>
        <OfflineIndicator isOnline={isOnline} />
        <CompleteProfileGateScreen
          email={authUser.email ?? ''}
          initialDisplayName={authUser.displayName ?? ''}
          initialPhotoUrl={authUser.photoURL ?? ''}
          onSignOut={() => logoutMemberAccount(authUser.uid)}
        />
        <PWAUpdateBanner
          visible={needRefresh || isUpdating}
          isUpdating={isUpdating}
          onUpdate={applyUpdate}
          onDismiss={dismissUpdate}
        />
      </>
    );
  }

  const isLiveVisible = isLiveStageSection(activeSection);
  const isFullScreenLive =
    isLiveVisible &&
    !isLiveMinimized &&
    Boolean(myAccount && isApprovedCommunityUser);
  const isFullScreenMedia =
    (activeSection === 'media' || activeSection === 'community') &&
    communityViewMode !== 'hub' &&
    Boolean(myAccount && isApprovedCommunityUser);
  const isChromeHidden = isFullScreenLive || isFullScreenMedia;
  const liveFilterMode: 'all' | 'live' | 'voice' | 'video' =
    activeSection === 'voice'
      ? 'voice'
      : activeSection === 'video'
      ? 'video'
      : activeSection === 'live'
      ? 'live'
      : 'all';

  const isLiveDiscoveryTheme = activeSection === 'home';
  const isFeaturedDiscoveryMode =
    isLiveDiscoveryTheme && discoveryTab === 'featured';

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-clip bg-[#161423] text-white">
      <OfflineIndicator isOnline={isOnline} />

      {/* Top Bar */}
      {!isChromeHidden && (
      <header
        ref={headerSearchRef}
        className={`fixed top-0 inset-x-0 z-40 border-0 transition-shadow duration-150 ${
          isFeaturedDiscoveryMode
            ? 'bg-gradient-to-b from-black/75 via-black/35 to-transparent lg:bg-[#221D35] overflow-visible'
            : 'bg-[#161423] lg:bg-[#221D35] border-b border-white/8 overflow-visible'
        } ${
          isHeaderScrolled && !isFeaturedDiscoveryMode
            ? 'shadow-[0_6px_24px_rgba(0,0,0,0.45)]'
            : ''
        }`}
      >
        {!isFeaturedDiscoveryMode && (
          <div
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-[#6B6680]/55 via-[#433A5C]/75 to-[#1E1932]" />
            <svg
              viewBox="0 0 420 64"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="headerSilkWave" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
                  <stop offset="48%" stopColor="#E9D5FF" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#A855F7" stopOpacity="0.14" />
                </linearGradient>
              </defs>
              <path
                d="M0 0 H420 V44 Q285 68 175 40 Q85 18 0 48 Z"
                fill="url(#headerSilkWave)"
              />
              <path
                d="M0 54 Q130 22 250 48 T420 34 L420 64 L0 64 Z"
                fill="#161423"
                opacity="0.92"
              />
            </svg>
          </div>
        )}
        <div className="relative z-10 max-w-[1320px] mx-auto px-3 sm:px-5 h-11 sm:h-13 flex items-center justify-between gap-2">
          {/* Mobile Discovery Single-Row Tabs (matches video 00:00, 00:05, 00:54, 01:01) */}
          {isLiveDiscoveryTheme && (
            <div
              role="tablist"
              aria-label="Mobile Discovery Feed Tabs"
              className="flex lg:hidden items-center gap-4 flex-1 min-w-0 overflow-x-auto no-scrollbar pr-1"
            >
              {DISCOVERY_TABS.map(({ id, label }) => {
                const active = discoveryTab === id;
                return (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => {
                      setDiscoveryTab(id);
                      if (id === 'nearby' || id === 'explore') {
                        void requestBrowserGeolocation();
                      }
                    }}
                    className={`relative inline-flex items-center gap-0.5 py-1.5 min-h-[38px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? id === 'featured'
                          ? 'text-white text-[16px] font-bold'
                          : 'text-[#FBBF24] text-[16px] font-bold'
                        : 'text-white/70 hover:text-white text-[15px] font-medium'
                    }`}
                  >
                    <span>{label}</span>
                    {active && id === 'featured' && (
                      <ChevronDown
                        size={13}
                        className="rotate-180 opacity-90"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Brand Logo (always shown on Desktop, and on Mobile non-home sections) */}
          <button
            type="button"
            onClick={() => switchSection('home')}
            className={`${
              isLiveDiscoveryTheme ? 'hidden lg:inline-flex' : 'inline-flex'
            } items-center whitespace-nowrap shrink-0 hover:opacity-90 active:scale-95 transition-transform duration-75 cursor-pointer min-h-[40px]`}
          >
            <HirayaLogo
              size={26}
              showCrown={false}
              compact
              showTagline={false}
              variant="vibrant"
            />
          </button>

          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-1"
          >
            {visibleDesktopTabs.map((tabId) => {
              const isActive =
                activeSection === tabId ||
                (tabId === 'messages' && activeSection === 'chat') ||
                (tabId === 'media' && activeSection === 'community');
              const label = getTabLabel(tabId);
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => switchSection(tabId)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-semibold rounded-full active:scale-95 transition-colors duration-75 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'tno-nav-active text-white'
                      : 'text-white/80 hover:text-white hover:bg-white/12'
                  }`}
                >
                  {renderTabIcon(tabId, 13)}
                  <span>{label}</span>
                  {tabId === 'messages' && unreadDmCount > 0 && (
                    <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#EC4899] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums">
                      {unreadDmCount > 99 ? '99+' : unreadDmCount}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Family & Governance Legacy Pages Dropdown */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsMoreMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11.5px] font-semibold rounded-full whitespace-nowrap shrink-0 cursor-pointer ${
                  FAMILY_MORE_TABS.includes(activeSection)
                    ? 'tno-nav-active text-white'
                    : 'text-white/80 hover:text-white hover:bg-white/12'
                }`}
              >
                <Users size={13} />
                <span>Family</span>
                <ChevronDown
                  size={11}
                  className={`transition-transform ${isMoreMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isMoreMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl bg-[#221E32] border border-white/12 shadow-[0_16px_36px_rgba(0,0,0,0.55)] p-1.5 z-50 space-y-0.5">
                  {FAMILY_MORE_TABS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => switchSection(sec)}
                      className={`w-full px-3 py-2 rounded-lg text-left text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                        activeSection === sec
                          ? 'bg-[#7C3AED]/30 text-[#FDE047]'
                          : 'text-[#E2DFF0] hover:bg-white/8'
                      }`}
                    >
                      {renderTabIcon(sec, 13)}
                      <span>{getTabLabel(sec)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* Top-Right: Search Icon & Notification Icon */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleHeaderSearch}
              className={`inline-flex items-center justify-center w-8 h-8 text-xs font-medium active:scale-95 transition-opacity duration-75 cursor-pointer shrink-0 ${
                isHeaderSearchOpen
                  ? 'text-[#EC4899]'
                  : 'text-white hover:opacity-80'
              }`}
              aria-expanded={isHeaderSearchOpen}
              aria-label="Search username or User ID"
              title="Search username or User ID"
            >
              <Search size={20} strokeWidth={2} aria-hidden="true" />
            </button>

            {authUser && (
              <NotificationCenter
                notifications={notifications}
                members={communityMembers}
                onNavigate={handleNotificationNavigate}
                variant="glass"
              />
            )}
          </div>
        </div>

        {/* Expandable Search Overlay (Username & User ID + Live Rooms + Pages) */}
        {isHeaderSearchOpen && (
          <div className="bg-[#1B1829] border-b border-white/10 px-3 sm:px-5 py-3 shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
            <div className="max-w-[1140px] mx-auto relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C4B5FD]"
                aria-hidden="true"
              />
              <input
                ref={headerSearchInputRef}
                type="search"
                inputMode="text"
                enterKeyHint="search"
                name="hiraya_header_search"
                {...NO_AUTOFILL_INPUT_PROPS}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search username, User ID, or live rooms..."
                aria-label="Search username or User ID"
                className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm bg-[#282438] border border-white/10 rounded-xl text-white placeholder-[#9B95B0] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/60"
              />
              <button
                type="button"
                onClick={() => {
                  if (searchQuery) setSearchQuery('');
                  else setIsHeaderSearchOpen(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9B95B0] hover:text-white cursor-pointer"
                aria-label={t.search.clearLabel}
              >
                <X size={14} />
              </button>

              <div className="mt-2 bg-[#221E32] border border-white/10 rounded-xl overflow-hidden shadow-[0_14px_32px_rgba(0,0,0,0.45)]">
                {quickJumpMatches.length > 0 ? (
                  <ul className="divide-y divide-white/8 max-h-72 overflow-y-auto">
                    {quickJumpMatches.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => jumpToMatch(item)}
                          className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-white/6 transition-colors cursor-pointer group/jump"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.memberProfile && (
                              <img
                                src={item.memberProfile.profilePicture || '/hiraya-emblem.svg'}
                                alt={item.memberProfile.displayName}
                                className="w-8 h-8 rounded-full object-cover border border-white/15 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-white group-hover/jump:text-[#FBBF24] truncate">
                                {item.label}
                              </p>
                              <p className="text-[11px] text-[#B8B2CC] truncate">
                                {item.sublabel}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FBBF24] whitespace-nowrap shrink-0">
                            {item.openRoom
                              ? 'Watch'
                              : item.memberProfile
                                ? 'View Profile'
                                : t.search.openAction}
                            <ArrowUpRight size={12} aria-hidden="true" />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-4 py-4 text-xs text-[#9B95B0] text-center">
                    {t.search.noMatches}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
      )}

      {/* Global Broadcast / Maintenance Banner or Verification Notice below Fixed Header */}
      {!isChromeHidden && (platformSettings?.broadcastBannerText || verificationFeedback) && (
        <div className="pt-12 sm:pt-14 relative z-20">
          {platformSettings?.broadcastBannerText && (
            <div className="bg-gradient-to-r from-[#6D28D9] via-[#DB2777] to-[#D97706] px-4 py-1.5 text-center text-xs font-semibold text-white">
              ✨ {platformSettings.broadcastBannerText}
            </div>
          )}

          {verificationFeedback && (
            <div className="max-w-[1140px] mx-auto w-full px-4 pt-3">
              <div className="rounded-xl bg-[#0F2920] border border-[#34D399]/40 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#A7F3D0]">
                <span>{verificationFeedback}</span>
                <button
                  type="button"
                  onClick={() => setVerificationFeedback(null)}
                  className="text-[#A7F3D0] hover:text-white cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <main
        className={`flex-1 relative ${
          isChromeHidden
            ? 'p-0'
            : `${
                isFeaturedDiscoveryMode
                  ? 'pb-[58px] lg:pb-0'
                  : isLiveDiscoveryTheme
                    ? 'pb-14 lg:pb-4'
                    : 'pb-20 lg:pb-6'
              } ${
                platformSettings?.broadcastBannerText || verificationFeedback
                  ? 'pt-0'
                  : isFeaturedDiscoveryMode
                    ? 'pt-0 lg:pt-13'
                    : 'pt-11 sm:pt-13'
              }`
        }`}
      >
        {activeSection === 'home' && (
          <DiscoveryHomeSection
            myAccount={myAccount}
            liveRooms={liveRooms}
            members={communityMembers}
            follows={follows}
            activeTab={discoveryTab}
            onChangeTab={setDiscoveryTab}
            liveBannerEnabled={platformSettings?.liveBannerEnabled !== false}
            liveBannerUrls={platformSettings?.liveBannerUrls ?? []}
            onNavigate={switchSection}
            onOpenSearch={toggleHeaderSearch}
            onOpenRoom={handleOpenRoomFromAny}
            onOpenGoLive={handleOpenGoLiveFromAny}
            onOpenMemberProfile={setSelectedCommunityMember}
          />
        )}

        <Suspense fallback={null}>
        {activeSection === 'party' && (
          <PartyRoomsSection
            myUid={myAccount?.uid}
            liveRooms={liveRooms}
            onOpenRoom={handleOpenRoomFromAny}
            onOpenGoLive={handleOpenGoLiveFromAny}
          />
        )}
        {(isLiveVisible || hasActiveLiveRoom || Boolean(pendingJoinRoomId)) && (
          <LiveRoomsSection
            myAccount={myAccount}
            isAdmin={isAdmin}
            isVisible={isLiveVisible}
            isMinimized={isLiveMinimized}
            filterMode={liveFilterMode}
            preloadedRooms={liveRooms}
            initialJoinRoomId={pendingJoinRoomId}
            onConsumeInitialRoom={handleConsumeInitialRoom}
            openSetupTrigger={liveSetupTrigger}
            wallet={wallet}
            events={events}
            pkBattles={pkBattles}
            members={communityMembers}
            follows={follows}
            giftTransactions={giftTransactions}
            notifications={notifications}
            onNavigateHome={handleNavigateHome}
            onNavigateWallet={handleNavigateWallet}
            onNavigateProfile={handleNavigateProfile}
            onNavigateNotification={handleNotificationNavigate}
            onStartDirectMessage={handleStartDirectMessage}
            onBackFromLiveSetup={handleMinimizeLiveRoom}
            onMinimize={handleMinimizeLiveRoom}
            onMaximize={handleMaximizeLiveRoom}
            onActiveRoomChange={handleActiveLiveRoomChange}
            onOpenAuth={handleOpenAuthLogin}
          />
        )}

        {(activeSection === 'community' || activeSection === 'media') && myAccount && (
          <div className="space-y-3">
            {activeSection === 'community' && (
              <div className="max-w-[600px] mx-auto px-2.5 sm:px-4 pt-3">
                <div className="inline-flex p-1 rounded-full bg-[#100626] border border-[#3B1768] gap-1">
                  <button
                    type="button"
                    onClick={() => setCommunityViewMode('feed')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      communityViewMode === 'feed'
                        ? 'tno-nav-active text-white'
                        : 'text-[#DDD4F0]'
                    }`}
                  >
                    Community Feed
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommunityViewMode('hub')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      communityViewMode === 'hub'
                        ? 'tno-nav-active text-white'
                        : 'text-[#DDD4F0]'
                    }`}
                  >
                    Announcements &amp; Hub ({announcements.length})
                  </button>
                </div>
              </div>
            )}

            {activeSection === 'community' && communityViewMode === 'hub' ? (
              <CommunityHubSection
                myAccount={myAccount}
                emailVerified={Boolean(authUser?.emailVerified)}
                isAdmin={isAdmin}
                members={communityMembers}
                announcements={announcements}
                groupMessages={groupMessages}
                conversations={conversations}
                notifications={notifications}
                onOpenAuth={openAuthModal}
                onResendVerification={async () => {
                  await resendVerificationEmail();
                  setVerificationFeedback(
                    'Verification email resent! Check your inbox and spam folder.'
                  );
                }}
                onRefreshVerification={async () => {
                  const verified = await refreshAuthVerificationState();
                  setVerificationFeedback(
                    verified
                      ? 'Email verified! Your HIRAYA verification status is now active.'
                      : 'Email is not verified yet. Please click the link inside your verification email.'
                  );
                }}
                onNavigate={(sec) => switchSection(sec)}
                onOpenConversation={(convId) => {
                  setActiveConversationId(convId);
                  switchSection('messages');
                }}
                onOpenMemberProfile={setSelectedCommunityMember}
              />
            ) : (
              <MediaFeedSection
                myAccount={myAccount}
                isAdmin={isAdmin}
                posts={mediaPosts}
                wallet={wallet}
                currentLimit={mediaPostsLimit}
                onLoadMore={() => setMediaPostsLimit((prev) => prev + 25)}
                onEnlargeImage={setEnlargedImage}
                onSelectMemberByUid={handleSelectMemberByUid}
                onMessageMemberByUid={handleMessageMemberByUid}
                onNavigateWallet={handleNavigateWallet}
                onLeaveMedia={() => {
                  void exitFullscreenSafe();
                  switchSection('home');
                }}
              />
            )}
          </div>
        )}

        {activeSection === 'hub' && (
          <CommunityHubSection
            myAccount={myAccount}
            emailVerified={Boolean(authUser?.emailVerified)}
            isAdmin={isAdmin}
            members={communityMembers}
            announcements={announcements}
            groupMessages={groupMessages}
            conversations={conversations}
            notifications={notifications}
            onOpenAuth={openAuthModal}
            onResendVerification={async () => {
              await resendVerificationEmail();
              setVerificationFeedback(
                'Verification email resent! Check your inbox and spam folder.'
              );
            }}
            onRefreshVerification={async () => {
              const verified = await refreshAuthVerificationState();
              setVerificationFeedback(
                verified
                  ? 'Email verified! Your HIRAYA verification status is now active.'
                  : 'Email is not verified yet. Please click the link inside your verification email.'
              );
            }}
            onNavigate={(sec) => switchSection(sec)}
            onOpenConversation={(convId) => {
              setActiveConversationId(convId);
              switchSection('messages');
            }}
            onOpenMemberProfile={setSelectedCommunityMember}
          />
        )}

        {(activeSection === 'chat' || activeSection === 'messages') && (
          <UnifiedChatsSection
            activeTab={activeSection === 'chat' ? 'chat' : 'messages'}
            onChangeTab={(tab) => switchSection(tab)}
            myAccount={myAccount}
            isAdmin={isAdmin}
            groupMessages={groupMessages}
            members={communityMembers}
            groupChatLimit={groupChatLimit}
            onLoadOlderGroup={() => setGroupChatLimit((prev) => prev + 60)}
            conversations={conversations}
            activeConversationId={activeConversationId}
            onSelectConversation={setActiveConversationId}
            onStartChatWithMember={handleStartDirectMessage}
            onOpenAuth={() => openAuthModal('login')}
            onEnlargeImage={setEnlargedImage}
            onSelectMemberByUid={handleSelectMemberByUid}
          />
        )}

        {activeSection === 'wallet' && (
          <WalletSection
            myAccount={myAccount}
            wallet={wallet}
            transactions={walletTransactions}
            rechargeOrders={rechargeOrders}
            withdrawals={withdrawals}
            integrationStatus={integrationStatus}
            onOpenAuth={() => openAuthModal('login')}
          />
        )}

        {activeSection === 'events' && (
          <EventsMissionsSection
            myAccount={myAccount}
            events={events}
            userMissions={userMissions}
            giftTransactions={giftTransactions}
            members={communityMembers}
            liveRooms={liveRooms}
            follows={follows}
            onOpenAuth={() => openAuthModal('login')}
            onOpenRoom={(roomId) => handleOpenRoomFromAny(roomId, 'live')}
            onOpenMemberProfile={setSelectedCommunityMember}
          />
        )}

        {activeSection === 'roster' && (
          <RosterSection
            t={t}
            language={language}
            region={familyInfo.region}
            visitCount={visitCount}
            ownerMembers={dynamicOwners}
            sortedRoleHolders={dynamicRoleHolders}
            totalAllCount={totalAllCount}
            highlightedId={highlightedId}
            copiedMemberId={copiedMemberId}
            onCopyId={handleCopyId}
            onSelectMember={setSelectedMember}
            onEnlargeImage={setEnlargedImage}
            onSwitchSection={switchSection}
            onExploreClick={scrollToRolesGrid}
          />
        )}

        {activeSection === 'members' && (
          <MembersSection
            t={t}
            highlightedId={highlightedId}
            onEnlargeImage={setEnlargedImage}
            communityMembers={communityMembers}
            myAccount={myAccount}
            isApprovedCommunityUser={isApprovedCommunityUser}
            onOpenAuth={() => openAuthModal('login')}
            onOpenMemberProfile={setSelectedCommunityMember}
            onStartDirectMessage={handleStartDirectMessage}
          />
        )}

        {activeSection === 'attendance' && (
          <AttendanceSection
            t={t}
            highlightedId={highlightedId}
            onSwitchSection={switchSection}
          />
        )}

        {activeSection === 'quota' && (
          <QuotaSection
            t={t}
            highlightedId={highlightedId}
            onEnlargeImage={setEnlargedImage}
          />
        )}

        {activeSection === 'rules' && (
          <RulesSection
            t={t}
            highlightedId={highlightedId}
            onSwitchSection={switchSection}
            onEnlargeImage={setEnlargedImage}
          />
        )}

        {activeSection === 'violations' && (
          <ViolationsSection
            t={t}
            highlightedId={highlightedId}
            onSwitchSection={switchSection}
            onEnlargeImage={setEnlargedImage}
          />
        )}

        {activeSection === 'profile' && (
          <MyProfileSection
            myAccount={myAccount}
            isAdmin={isAdmin}
            follows={follows}
            mediaPosts={mediaPosts}
            liveRooms={liveRooms}
            giftTransactions={giftTransactions}
            wallet={wallet}
            language={language}
            canInstall={canInstallNatively || (isIOS && !isInstalled)}
            onInstallClick={() => {
              if (canInstallNatively) triggerInstall();
              else setShowPromptModal(true);
            }}
            onOpenSettings={() => switchSection('settings')}
            onOpenChat={() => switchSection('messages')}
            onOpenAdmin={() => switchSection('admin')}
            onNavigateWallet={() => switchSection('wallet')}
            onNavigateEvents={() => switchSection('events')}
            onOpenRoom={(roomId) => handleOpenRoomFromAny(roomId, 'live')}
            onSignOut={async () => {
              if (myAccount) await logoutMemberAccount(myAccount.uid);
              switchSection('home');
            }}
            onEnlargeImage={setEnlargedImage}
          />
        )}

        {activeSection === 'settings' && (
          <AccountSettingsSection
            myAccount={myAccount}
            onSignedOut={() => switchSection('home')}
          />
        )}

        {activeSection === 'admin' && (
          <AdminDashboardSection
            myAccount={myAccount}
            isAdmin={isAdmin}
            allUsers={adminAllUsers}
            leadershipRoster={effectiveLeadershipEntries}
            announcements={announcements}
            groupMessages={groupMessages}
            reports={adminReports}
            liveRooms={liveRooms}
            withdrawals={withdrawals}
            rechargeOrders={rechargeOrders}
            moderationQueue={moderationQueue}
            appeals={appeals}
            events={events}
            auditLogs={auditLogs}
            platformSettings={platformSettings}
          />
        )}
        </Suspense>
      </main>

      {!isChromeHidden && (
        <MobileBottomNav
          activeSection={activeSection}
          lastChatTab={lastChatTab}
          hasActiveLiveRoom={hasActiveLiveRoom}
          unreadDmCount={unreadDmCount}
          isFeaturedView={isFeaturedDiscoveryMode}
          onSelectSection={switchSection}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => switchSection('home')}
      />

      <Suspense fallback={null}>
        {selectedCommunityMember && (
          <MemberProfileModal
            key={selectedCommunityMember.uid}
            member={selectedCommunityMember}
            myAccount={myAccount}
            follows={follows}
            mediaPosts={mediaPosts}
            giftTransactions={giftTransactions}
            wallet={wallet}
            onClose={() => setSelectedCommunityMember(null)}
            onStartDirectMessage={handleStartDirectMessage}
            onEnlargeImage={setEnlargedImage}
            onNavigateWallet={() => {
              setSelectedCommunityMember(null);
              switchSection('wallet');
            }}
          />
        )}

        {selectedMember && (
          <MemberModal
            member={selectedMember}
            language={language}
            onClose={handleCloseMemberModal}
            onEnlargePhoto={handleEnlargeFromMemberModal}
          />
        )}

        {isDevModalOpen && (
          <DeveloperModal
            isOpen={isDevModalOpen}
            language={language}
            onClose={handleCloseDevModal}
            onEnlargePhoto={handleEnlargeFromDevModal}
          />
        )}

        {enlargedImage && (
          <ImageLightbox image={enlargedImage} onClose={handleCloseLightbox} />
        )}
      </Suspense>

      <PWAInstallModal
        isOpen={showPromptModal}
        canInstallNatively={canInstallNatively}
        isIOS={isIOS}
        onInstall={triggerInstall}
        onDismiss={dismissPrompt}
      />

      <PWAUpdateBanner
        visible={needRefresh || isUpdating}
        isUpdating={isUpdating}
        onUpdate={applyUpdate}
        onDismiss={dismissUpdate}
      />
    </div>
  );
}
