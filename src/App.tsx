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
import {
  Search,
  ArrowUpRight,
  X,
  AlertTriangle,
  Megaphone,
  Check,
  Code2,
  Users,
  BookOpen,
  Globe,
  ChevronDown,
  CalendarCheck,
  UserCheck,
  MessagesSquare,
  ShieldCheck,
  Download,
  Compass,
  Camera,
  Radio,
  Home,
  Mic,
  Video,
  Wallet,
  Award,
  Plus,
  Settings,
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
import { DiscoveryHomeSection } from './components/DiscoveryHomeSection';
import { HirayaLogo } from './components/HirayaLogo';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  OfflineIndicator,
  PWAInstallModal,
  PWAUpdateBanner,
} from './components/PWAControls';

const MemberModal = lazy(() =>
  import('./components/MemberModal').then((m) => ({ default: m.MemberModal }))
);
const DeveloperModal = lazy(() =>
  import('./components/DeveloperModal').then((m) => ({
    default: m.DeveloperModal,
  }))
);
const ImageLightbox = lazy(() =>
  import('./components/ImageLightbox').then((m) => ({
    default: m.ImageLightbox,
  }))
);
const RosterSection = lazy(() =>
  import('./components/RosterSection').then((m) => ({
    default: m.RosterSection,
  }))
);
const MembersSection = lazy(() =>
  import('./components/MembersSection').then((m) => ({
    default: m.MembersSection,
  }))
);
const AttendanceSection = lazy(() =>
  import('./components/PolicySections').then((m) => ({
    default: m.AttendanceSection,
  }))
);
const QuotaSection = lazy(() =>
  import('./components/PolicySections').then((m) => ({
    default: m.QuotaSection,
  }))
);
const RulesSection = lazy(() =>
  import('./components/PolicySections').then((m) => ({
    default: m.RulesSection,
  }))
);
const ViolationsSection = lazy(() =>
  import('./components/PolicySections').then((m) => ({
    default: m.ViolationsSection,
  }))
);
const CommunityHubSection = lazy(() =>
  import('./components/CommunityHubSection').then((m) => ({
    default: m.CommunityHubSection,
  }))
);
const UnifiedChatsSection = lazy(() =>
  import('./components/UnifiedChatsSection').then((m) => ({
    default: m.UnifiedChatsSection,
  }))
);
const MemberProfileModal = lazy(() =>
  import('./components/ProfilePages').then((m) => ({
    default: m.MemberProfileModal,
  }))
);
const MyProfileSection = lazy(() =>
  import('./components/ProfilePages').then((m) => ({
    default: m.MyProfileSection,
  }))
);
const AccountSettingsSection = lazy(() =>
  import('./components/AccountSettingsSection').then((m) => ({
    default: m.AccountSettingsSection,
  }))
);
const AdminDashboardSection = lazy(() =>
  import('./components/AdminDashboardSection').then((m) => ({
    default: m.AdminDashboardSection,
  }))
);
const MediaFeedSection = lazy(() =>
  import('./components/MediaFeedSection').then((m) => ({
    default: m.MediaFeedSection,
  }))
);
const LiveRoomsSection = lazy(() =>
  import('./components/LiveRoomsSection').then((m) => ({
    default: m.LiveRoomsSection,
  }))
);
const WalletSection = lazy(() =>
  import('./components/WalletSection').then((m) => ({
    default: m.WalletSection,
  }))
);
const EventsMissionsSection = lazy(() =>
  import('./components/EventsMissionsSection').then((m) => ({
    default: m.EventsMissionsSection,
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
  'live',
  'voice',
  'video',
  'messages',
  'community',
  'wallet',
  'events',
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
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem('tno_language');
    if (saved === 'en' || saved === 'tl') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

interface QuickJumpMatch {
  id: string;
  label: string;
  sublabel: string;
  section: PageSection;
  targetElementId?: string;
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
  const [language, setLanguage] = useState<Language>(getInitialLanguage);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isHeaderSearchOpen, setIsHeaderSearchOpen] = useState(false);
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<PageSection>(
    getSectionFromLocation
  );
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
  const langContainerRef = useRef<HTMLDivElement>(null);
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
      void import('./components/LiveRoomsSection');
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
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem('tno_language', language);
    } catch {
      // Ignore storage access errors
    }
  }, [language]);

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
    if (!isHeaderSearchOpen && !isLangOpen && !isMoreMenuOpen) return;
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
        isLangOpen &&
        langContainerRef.current &&
        !langContainerRef.current.contains(target)
      ) {
        setIsLangOpen(false);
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
  }, [isHeaderSearchOpen, isLangOpen, isMoreMenuOpen]);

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
        label: 'HIRAYA Discovery Home',
        sublabel: 'Trending Live Streams · Active Rooms · Creators · Events',
        section: 'home' as PageSection,
        targetElementId: 'hiraya-discovery',
      },
      {
        id: 'jump-section-live',
        label: 'HIRAYA Live Streaming & Multi-Guest',
        sublabel: 'Standard LIVE · Multi-Guest Panel · Game LIVE · PK Battles',
        section: 'live' as PageSection,
        targetElementId: 'live-rooms',
      },
      {
        id: 'jump-section-voice',
        label: 'HIRAYA Voice Rooms',
        sublabel: '1–12 Seat Audio Lounges & Squad Talks',
        section: 'voice' as PageSection,
        targetElementId: 'live-rooms',
      },
      {
        id: 'jump-section-video',
        label: 'HIRAYA Video Rooms',
        sublabel: 'Multi-Camera Party Rooms & Front/Back Cam Flip',
        section: 'video' as PageSection,
        targetElementId: 'live-rooms',
      },
      {
        id: 'jump-section-wallet',
        label: 'HIRAYA Diamond Wallet & GCash Recharge',
        sublabel: 'PayMongo GCash Checkout · Transactions · Creator Cashout',
        section: 'wallet' as PageSection,
        targetElementId: 'hiraya-wallet',
      },
      {
        id: 'jump-section-events',
        label: 'HIRAYA Events, Missions & Rankings',
        sublabel: 'Lucky Star · Daily Missions · VIP Levels · Top Creators',
        section: 'events' as PageSection,
        targetElementId: 'hiraya-events',
      },
      {
        id: 'jump-section-community',
        label: 'HIRAYA Community & Posts',
        sublabel: 'For You · Trending · Following · Announcements',
        section: 'community' as PageSection,
        targetElementId: 'media-feed',
      },
      {
        id: 'jump-section-messages',
        label: 'HIRAYA Messages (Group Chat & DMs)',
        sublabel: 'Real-time Group Chat & Private Direct Messages',
        section: 'messages' as PageSection,
        targetElementId: 'tno-messenger',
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
        sublabel: `${t.nav.members} · ${FAMILY_MEMBERS_ROSTER.length} Roster + HIRAYA Accounts`,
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

    const creators = communityMembers.slice(0, 60).map((m) => ({
      match: {
        id: `jump-creator-${m.uid}`,
        label: m.displayName,
        sublabel: `@${m.username} · ID: ${m.bigoId} · ${m.familyRole}`,
        section: 'members' as PageSection,
      },
      searchText: `${m.displayName}\n${m.username}\n${m.bigoId}\n${m.familyRole}`.toLowerCase(),
    }));

    return { people, sections, creators };
  }, [t, dynamicOwners, dynamicRoleHolders, communityMembers]);

  const quickJumpMatches = useMemo<QuickJumpMatch[]>(() => {
    if (!isHeaderSearchOpen && !deferredSearchQuery.trim()) return [];
    const q = deferredSearchQuery.trim().toLowerCase();
    const matches: QuickJumpMatch[] = [];

    for (const item of indexedQuickJumpPool.sections) {
      if (!q || item.searchText.includes(q)) {
        matches.push(item.match);
        if (matches.length >= 8) return matches;
      }
    }

    for (const item of indexedQuickJumpPool.creators) {
      if (q && item.searchText.includes(q)) {
        matches.push(item.match);
        if (matches.length >= 8) return matches;
      }
    }

    for (const item of indexedQuickJumpPool.people) {
      if (!q || item.searchText.includes(q)) {
        matches.push(item.match);
        if (matches.length >= 8) return matches;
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
          if (matches.length >= 8) return matches;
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
      if (!isLiveStageSection(section)) {
        lastExploreSectionRef.current = section;
        if (hasActiveLiveRoom) {
          setIsLiveMinimized(true);
        }
      } else {
        void import('./components/LiveRoomsSection');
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
      void import('./components/LiveRoomsSection');
      setPendingJoinRoomId(roomId);
      setIsLiveMinimized(false);
      switchSection(preferredMode);
    },
    [switchSection]
  );

  const handleOpenGoLiveFromAny = useCallback(
    (preferredMode: LiveRoomType = 'standard_live') => {
      void import('./components/LiveRoomsSection');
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

  const jumpToTarget = useCallback(
    (section: PageSection, elementId?: string) => {
      setIsHeaderSearchOpen(false);
      setActiveSection(section);
      syncSectionUrl(section);

      if (elementId) {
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
    [syncSectionUrl]
  );

  const scrollToRolesGrid = useCallback(() => {
    document.getElementById('roles-roster')?.scrollIntoView({
      behavior: 'auto',
      block: 'start',
    });
  }, []);

  const toggleHeaderSearch = useCallback(() => {
    setIsLangOpen(false);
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
        return <Home size={size} aria-hidden="true" />;
      case 'live':
        return <Radio size={size} aria-hidden="true" />;
      case 'voice':
        return <Mic size={size} aria-hidden="true" />;
      case 'video':
        return <Video size={size} aria-hidden="true" />;
      case 'messages':
      case 'chat':
        return <MessagesSquare size={size} aria-hidden="true" />;
      case 'community':
      case 'media':
        return <Camera size={size} aria-hidden="true" />;
      case 'wallet':
        return <Wallet size={size} aria-hidden="true" />;
      case 'events':
        return <Award size={size} aria-hidden="true" />;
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
        return 'Home';
      case 'live':
        return 'Live';
      case 'voice':
        return 'Voice';
      case 'video':
        return 'Video';
      case 'messages':
        return 'Messages';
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
      <div className="min-h-screen bg-[#070312] text-[#F7F2FF] flex flex-col items-center justify-center p-6">
        <PWAUpdateBanner
          visible={needRefresh || isUpdating}
          isUpdating={isUpdating}
          onUpdate={applyUpdate}
          onDismiss={dismissUpdate}
        />
        <div
          role="status"
          aria-label="HIRAYA"
          className="w-20 h-20 rounded-2xl bg-[#160931] border border-[#F4D06F]/60 flex items-center justify-center shadow-[0_0_32px_rgba(124,58,237,0.45)]"
        >
          <HirayaLogo size={46} showText={false} />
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
          onChangeLanguage={setLanguage}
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
  const liveFilterMode: 'all' | 'live' | 'voice' | 'video' =
    activeSection === 'voice'
      ? 'voice'
      : activeSection === 'video'
      ? 'video'
      : activeSection === 'live'
      ? 'live'
      : 'all';

  return (
    <div className="min-h-screen bg-[#070312] text-[#F7F2FF] flex flex-col relative overflow-x-clip">
      <OfflineIndicator isOnline={isOnline} />

      {/* Ambient Royal Purple & Champagne Gold Stage Glow + Home Page Stage Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden [contain:strict]"
      >
        {activeSection === 'home' && (
          <>
            <img
              src="/assets/optimized/hiraya-home-bg.webp"
              alt=""
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover object-center opacity-95 select-none transform-gpu"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#070312]/45 via-[#070312]/28 to-[#070312]/55" />
          </>
        )}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_85%_55%_at_50%_-5%,rgba(124,58,237,0.26),transparent_62%),radial-gradient(ellipse_60%_50%_at_50%_105%,rgba(91,33,182,0.18),transparent_65%)]" />
      </div>

      {/* Top Bar — Fixed Header (hidden on full-screen Live Setup & Live Stage) */}
      {!isFullScreenLive && (
      <header
        ref={headerSearchRef}
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-150 ${
          activeSection === 'home'
            ? isHeaderScrolled
              ? 'bg-[#0B021C]/96 shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
              : 'bg-gradient-to-b from-[#0A021B]/72 via-[#0A021B]/30 to-transparent'
            : 'bg-gradient-to-b from-[#170636]/[0.98] via-[#0B031C]/[0.98] to-[#080215]/[0.98]'
        }`}
      >
        <div className="max-w-[1320px] mx-auto px-2 sm:px-5 h-12 sm:h-14 flex items-center justify-between gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => switchSection('home')}
            className="inline-flex items-center whitespace-nowrap shrink-0 hover:opacity-95 active:scale-95 transition-transform duration-75 cursor-pointer min-h-[38px]"
          >
            <HirayaLogo size={28} compact showTagline />
          </button>

          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-0.5"
          >
            {visibleDesktopTabs.map((tabId) => {
              const isActive =
                activeSection === tabId ||
                (tabId === 'messages' && activeSection === 'chat') ||
                (tabId === 'community' && activeSection === 'media');
              const label = getTabLabel(tabId);
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => switchSection(tabId)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-full active:scale-95 transition-colors duration-75 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'tno-nav-active text-white font-semibold'
                      : 'text-[#DDD4F0] hover:text-[#F4D06F] hover:bg-[#190B36]'
                  }`}
                >
                  {renderTabIcon(tabId, 12)}
                  <span>{label}</span>
                  {tabId === 'messages' && unreadDmCount > 0 && (
                    <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums">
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
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-full whitespace-nowrap shrink-0 cursor-pointer ${
                  FAMILY_MORE_TABS.includes(activeSection)
                    ? 'tno-nav-active text-white font-semibold'
                    : 'text-[#DDD4F0] hover:text-[#F4D06F] hover:bg-[#190B36]'
                }`}
              >
                <Users size={12} />
                <span>Family</span>
                <ChevronDown
                  size={11}
                  className={`transition-transform ${isMoreMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isMoreMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl bg-[#110627] border border-[#F4D06F]/45 shadow-[0_16px_36px_rgba(0,0,0,0.95)] p-1.5 z-50 space-y-0.5">
                  {FAMILY_MORE_TABS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => switchSection(sec)}
                      className={`w-full px-3 py-2 rounded-lg text-left text-xs font-medium flex items-center gap-2 cursor-pointer ${
                        activeSection === sec
                          ? 'bg-[#7C3AED]/30 text-[#F4D06F]'
                          : 'text-[#DDD4F0] hover:bg-[#1D0C3F]'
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

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Compact Wallet Balance Pill with Gold + Button */}
            <button
              type="button"
              onClick={() => switchSection('wallet')}
              className="inline-flex items-center gap-1 sm:gap-1.5 pl-1.5 sm:pl-2 pr-1 py-0.5 min-h-[28px] sm:min-h-[34px] rounded-full bg-[#100426]/92 border border-[#7C3AED]/70 shadow-[0_0_12px_rgba(124,58,237,0.34)] text-[10.5px] sm:text-xs font-extrabold text-white hover:border-[#F4D06F] active:scale-95 transition-transform duration-75 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              title="HIRAYA Diamond Wallet"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="sm:w-4 sm:h-4 shrink-0 drop-shadow-[0_0_6px_rgba(56,189,248,0.75)]"
              >
                <polygon points="6,4 18,4 22,10 12,21 2,10" fill="#0EA5E9" />
                <polygon points="6,4 18,4 16,10 8,10" fill="#7DD3FC" />
                <polygon points="8,10 16,10 12,21" fill="#38BDF8" />
                <polygon points="2,10 8,10 12,21" fill="#0284C7" />
                <polygon points="16,10 22,10 12,21" fill="#0369A1" />
                <polygon points="6,4 8,10 2,10" fill="#BAE6FD" />
                <polygon points="18,4 22,10 16,10" fill="#38BDF8" />
              </svg>
              <span>{wallet.diamondBalance.toLocaleString()}</span>
              <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#1A0836] flex items-center justify-center shadow">
                <Plus size={10} strokeWidth={3} aria-hidden="true" />
              </span>
            </button>

            {(canInstallNatively || (isIOS && !isInstalled)) && (
              <button
                type="button"
                onClick={() => {
                  if (canInstallNatively) triggerInstall();
                  else setShowPromptModal(true);
                }}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-full bg-[#190B36] border border-[#F4D06F]/45 text-[11px] font-semibold text-[#F4D06F] hover:border-[#FFF7D6] cursor-pointer whitespace-nowrap shrink-0"
                title="Install HIRAYA App"
              >
                <Download size={13} />
                <span>Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleHeaderSearch}
              className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full border text-xs font-medium active:scale-95 transition-colors duration-75 cursor-pointer shrink-0 ${
                isHeaderSearchOpen
                  ? 'bg-[#2B1055] border-[#F4D06F]/80 text-[#F4D06F]'
                  : 'bg-[#120729] border-[#F4D06F]/35 hover:border-[#F4D06F]/70 text-[#DDD4F0] hover:text-[#F4D06F]'
              }`}
              aria-expanded={isHeaderSearchOpen}
              aria-label="Search HIRAYA"
              title="Search HIRAYA"
            >
              <Search size={14} aria-hidden="true" />
            </button>

            {authUser && (
              <NotificationCenter
                notifications={notifications}
                members={communityMembers}
                onNavigate={handleNotificationNavigate}
              />
            )}

            {/* Mobile Top-Right Profile Avatar with Green Online Dot */}
            <button
              type="button"
              onClick={() => switchSection('profile')}
              aria-label="My Profile"
              title="My Profile"
              className="relative inline-flex items-center justify-center w-7 h-7 sm:w-9 sm:h-9 rounded-full p-[1.5px] bg-gradient-to-tr from-[#EC4899] via-[#A855F7] to-[#F4D06F] shadow-[0_0_10px_rgba(168,85,247,0.4)] active:scale-95 transition-transform duration-75 shrink-0 cursor-pointer"
            >
              <img
                src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                alt={myAccount.displayName}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-cover bg-[#090318]"
              />
              <span className="absolute bottom-0 right-0 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#34D399] border-[1.5px] border-[#090318]" />
            </button>

            <div ref={langContainerRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setIsHeaderSearchOpen(false);
                  setIsLangOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 px-2 py-1.5 min-h-[36px] rounded-full bg-[#120729] border border-[#F4D06F]/35 hover:border-[#F4D06F]/70 text-[11px] font-medium text-[#F7F2FF] hover:text-[#F4D06F] active:scale-95 transition-colors duration-75 cursor-pointer whitespace-nowrap shrink-0"
                aria-haspopup="menu"
                aria-expanded={isLangOpen}
                aria-label={t.nav.languageLabel}
                title={t.nav.languageLabel}
              >
                <Globe size={13} className="text-[#F4D06F]" aria-hidden="true" />
                <span>{language === 'en' ? 'EN' : 'TL'}</span>
                <ChevronDown
                  size={10}
                  className={`text-[#B8A7D9] transition-transform duration-100 ${
                    isLangOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isLangOpen && (
                <div
                  role="menu"
                  aria-label={t.nav.languageLabel}
                  className="absolute right-0 mt-2 w-36 bg-[#110627] border border-[#F4D06F]/45 rounded-xl overflow-hidden shadow-[0_16px_36px_-8px_rgba(0,0,0,0.95)] z-50 p-1"
                >
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={language === 'en'}
                    onClick={() => {
                      setLanguage('en');
                      setIsLangOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between cursor-pointer ${
                      language === 'en'
                        ? 'bg-[#7C3AED]/30 text-[#F4D06F]'
                        : 'text-[#DDD4F0] hover:bg-[#1D0C3F]'
                    }`}
                  >
                    <span>English</span>
                    {language === 'en' && <Check size={13} className="text-[#F4D06F]" />}
                  </button>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={language === 'tl'}
                    onClick={() => {
                      setLanguage('tl');
                      setIsLangOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs font-medium rounded-lg flex items-center justify-between cursor-pointer ${
                      language === 'tl'
                        ? 'bg-[#7C3AED]/30 text-[#F4D06F]'
                        : 'text-[#DDD4F0] hover:bg-[#1D0C3F]'
                    }`}
                  >
                    <span>Tagalog</span>
                    {language === 'tl' && <Check size={13} className="text-[#F4D06F]" />}
                  </button>
                </div>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => switchSection('admin')}
                className={`lg:hidden inline-flex items-center justify-center w-7 h-7 sm:w-9 sm:h-9 rounded-full border active:scale-95 transition-transform duration-75 cursor-pointer shrink-0 ${
                  activeSection === 'admin'
                    ? 'tno-nav-active text-white border-[#F4D06F]'
                    : 'bg-[#120729] border-[#F4D06F]/40 text-[#F4D06F]'
                }`}
                aria-label="HIRAYA Admin Dashboard"
                title="Admin Dashboard"
              >
                <ShieldCheck size={13} className="sm:w-[14px] sm:h-[14px]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => switchSection('settings')}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#120729] border border-[#F4D06F]/35 text-[#DDD4F0] hover:text-[#F4D06F] cursor-pointer shrink-0"
              aria-label="Account Settings"
              title="Settings"
            >
              <Settings size={14} />
            </button>

            <button
              type="button"
              onClick={() => setIsDevModalOpen(true)}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#120729] border border-[#F4D06F]/35 text-[#F4D06F] hover:border-[#F4D06F]/75 cursor-pointer shrink-0"
              aria-label="HIRAYA Platform Engineering"
              title="Developer & Architecture"
            >
              <Code2 size={14} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Expandable Quick-Jump Search Overlay */}
        {isHeaderSearchOpen && (
          <div className="border-t border-[#3B1768] bg-[#0B041B] px-3 sm:px-5 py-2.5">
            <div className="max-w-[1140px] mx-auto relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F4D06F]"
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
                placeholder="Search creators, live rooms, events, wallet, or pages..."
                aria-label="Search HIRAYA"
                className="w-full pl-10 pr-10 py-2 text-xs sm:text-sm bg-[#120729] border border-[#F4D06F]/45 rounded-xl text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
              />
              <button
                type="button"
                onClick={() => {
                  if (searchQuery) setSearchQuery('');
                  else setIsHeaderSearchOpen(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9E8EC4] hover:text-[#F7F2FF] cursor-pointer"
                aria-label={t.search.clearLabel}
              >
                <X size={14} />
              </button>

              <div className="mt-2 bg-[#110627] border border-[#F4D06F]/45 rounded-xl overflow-hidden shadow-[0_20px_44px_-10px_rgba(0,0,0,0.95)]">
                {quickJumpMatches.length > 0 ? (
                  <ul className="divide-y divide-[#2B1052] max-h-64 overflow-y-auto">
                    {quickJumpMatches.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() =>
                            jumpToTarget(item.section, item.targetElementId)
                          }
                          className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-[#1D0C3F] transition-colors cursor-pointer group/jump"
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-medium text-[#F7F2FF] group-hover/jump:text-[#F4D06F] truncate">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[#B8A7D9] truncate">
                              {item.sublabel}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F4D06F] whitespace-nowrap shrink-0">
                            {t.search.openAction}
                            <ArrowUpRight size={12} aria-hidden="true" />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-4 py-4 text-xs text-[#9E8EC4] text-center">
                    {t.search.noMatches}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeSection !== 'home' && (
          <div aria-hidden="true" className="tno-crimson-beam" />
        )}
      </header>
      )}

      {/* Global Broadcast / Maintenance Banner or Verification Notice below Fixed Header */}
      {!isFullScreenLive && (platformSettings?.broadcastBannerText || verificationFeedback) && (
        <div className="pt-12 sm:pt-14 relative z-20">
          {platformSettings?.broadcastBannerText && (
            <div className="bg-gradient-to-r from-[#4C1D95]/90 via-[#7C3AED]/85 to-[#4C1D95]/90 border-b border-[#F4D06F]/45 px-4 py-1.5 text-center text-xs font-semibold text-[#FFF7D6]">
              ✨ {platformSettings.broadcastBannerText}
            </div>
          )}

          {verificationFeedback && (
            <div className="max-w-[1140px] mx-auto w-full px-4 pt-3">
              <div className="rounded-xl bg-[#0A2216] border border-[#34D399]/50 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#A7F3D0]">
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
          isFullScreenLive
            ? 'p-0'
            : `pb-20 lg:pb-6 ${
                activeSection === 'home' ||
                platformSettings?.broadcastBannerText ||
                verificationFeedback
                  ? 'pt-0'
                  : 'pt-12 sm:pt-14'
              }`
        }`}
      >
        {activeSection === 'home' && (
          <DiscoveryHomeSection
            myAccount={myAccount}
            liveRooms={liveRooms}
            members={communityMembers}
            follows={follows}
            onNavigate={switchSection}
            onOpenSearch={toggleHeaderSearch}
            onOpenRoom={handleOpenRoomFromAny}
            onOpenGoLive={handleOpenGoLiveFromAny}
            onOpenMemberProfile={setSelectedCommunityMember}
          />
        )}

        <Suspense fallback={null}>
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
                follows={follows}
                currentLimit={mediaPostsLimit}
                onLoadMore={() => setMediaPostsLimit((prev) => prev + 25)}
                onEnlargeImage={setEnlargedImage}
                onSelectMemberByUid={handleSelectMemberByUid}
                onMessageMemberByUid={handleMessageMemberByUid}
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

      {!isFullScreenLive && (
        <MobileBottomNav
          activeSection={activeSection}
          lastChatTab={lastChatTab}
          hasActiveLiveRoom={hasActiveLiveRoom}
          unreadDmCount={unreadDmCount}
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
