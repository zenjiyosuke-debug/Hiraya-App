import { useEffect, useState, useMemo, useRef, type FormEvent, type ChangeEvent } from 'react';
import {
  NO_AUTOFILL_INPUT_PROPS,
  NO_AUTOFILL_TEXT_INPUT_PROPS,
} from '../utils/noAutofillInputProps';
import {
  Activity,
  Award,
  BadgeCheck,
  Ban,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Edit3,
  Gem,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  MessageCircle,
  MicOff,
  Pin,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AccountStatus,
  AdminAuditLog,
  Announcement,
  AnnouncementCategory,
  CommunityRole,
  GroupMessage,
  HirayaEvent,
  LeadershipRosterEntry,
  LiveRoom,
  ModerationQueueItem,
  ModerationReport,
  PlatformSettings,
  RechargeOrder,
  ReportAppeal,
  ReportStatus,
  ShowcaseFamilyRole,
  UserAccount,
  WithdrawalRequest,
} from '../types/community';
import {
  adminDeleteLeadershipMember,
  adminDeleteMemberAccount,
  adminResetLeadershipRoster,
  adminSaveLeadershipMember,
  adminUpdateMemberAccount,
  adminUpdateMemberBadges,
  createAnnouncement,
  deleteAnnouncement,
  softDeleteGroupMessage,
  updateAnnouncement,
  updateReportStatus,
} from '../services/communityService';
import {
  adminAdjustUserWallet,
  adminDeleteEvent,
  adminIssueWarning,
  adminProcessWithdrawalRequest,
  adminResolveAppeal,
  adminResolveModerationItem,
  adminSaveEvent,
  adminSaveLiveSlidingBanner,
  adminSavePlatformSettings,
  DEFAULT_EVENTS,
  logAdminAction,
} from '../services/hirayaEconomyService';
import { endLiveRoom } from '../services/liveRoomService';
import {
  uploadEventBannerPhoto,
  uploadRosterPhoto,
} from '../services/storageService';
import { ROLE_ORDER } from '../data/defaultFamily';
import { NeonCorners } from './NeonCorners';

const ASSIGNABLE_ROLES: CommunityRole[] = [
  'Owner',
  'Head Founder',
  'Founder',
  'Manager',
  'Member',
];

const SHOWCASE_ROLES: ShowcaseFamilyRole[] = [
  'Owner',
  'Head Founder',
  'Founder',
  'Manager',
  'Head Admin',
  'Admin',
  'Editor',
  'Bigo Host',
];

type AdminTab =
  | 'overview'
  | 'members'
  | 'roles'
  | 'live'
  | 'moderation'
  | 'finance'
  | 'events'
  | 'announcements'
  | 'chat'
  | 'settings';

interface AdminDashboardSectionProps {
  myAccount: UserAccount | null;
  isAdmin: boolean;
  allUsers: UserAccount[];
  leadershipRoster: LeadershipRosterEntry[];
  announcements: Announcement[];
  groupMessages: GroupMessage[];
  reports: ModerationReport[];
  liveRooms?: LiveRoom[];
  withdrawals?: WithdrawalRequest[];
  rechargeOrders?: RechargeOrder[];
  moderationQueue?: ModerationQueueItem[];
  appeals?: ReportAppeal[];
  events?: HirayaEvent[];
  auditLogs?: AdminAuditLog[];
  platformSettings?: PlatformSettings;
}

export function AdminDashboardSection({
  myAccount,
  isAdmin,
  allUsers,
  leadershipRoster,
  announcements,
  groupMessages,
  reports,
  liveRooms = [],
  withdrawals = [],
  rechargeOrders = [],
  moderationQueue = [],
  appeals = [],
  events = [],
  auditLogs = [],
  platformSettings,
}: AdminDashboardSectionProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingBigoUid, setEditingBigoUid] = useState<string | null>(null);
  const [editingBigoValue, setEditingBigoValue] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Member Diamond Adjust & Warning modals
  const [adjustTargetUser, setAdjustTargetUser] = useState<UserAccount | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('100');
  const [adjustReason, setAdjustReason] = useState('HIRAYA Admin Bonus');
  const [warnTargetUser, setWarnTargetUser] = useState<UserAccount | null>(null);
  const [warnReason, setWarnReason] = useState('');
  const [warnSeverity, setWarnSeverity] = useState<'notice' | 'strike' | 'final_warning'>('notice');

  // Leadership Roster Editor state
  const [leaderFormOpen, setLeaderFormOpen] = useState(false);
  const [editingLeaderId, setEditingLeaderId] = useState<string | undefined>(undefined);
  const [leaderName, setLeaderName] = useState('');
  const [leaderRole, setLeaderRole] = useState<ShowcaseFamilyRole>('Founder');
  const [leaderSpecialty, setLeaderSpecialty] = useState('');
  const [leaderBigoId, setLeaderBigoId] = useState('');
  const [leaderBio, setLeaderBio] = useState('');
  const [leaderAvatarUrl, setLeaderAvatarUrl] = useState(
    '/hiraya-emblem.svg'
  );
  const [leaderSortOrder, setLeaderSortOrder] = useState(9);
  const [savingLeader, setSavingLeader] = useState(false);
  const [uploadingLeaderPhoto, setUploadingLeaderPhoto] = useState(false);
  const leaderPhotoRef = useRef<HTMLInputElement>(null);

  // Announcement composer
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('general');
  const [annPinned, setAnnPinned] = useState(false);
  const [annNotifyAll, setAnnNotifyAll] = useState(true);
  const [postingAnn, setPostingAnn] = useState(false);

  // Events composer
  const [evtEditingId, setEvtEditingId] = useState<string | null>(null);
  const [evtTitle, setEvtTitle] = useState('');
  const [evtSubtitle, setEvtSubtitle] = useState('');
  const [evtBadge, setEvtBadge] = useState('Special Event');
  const [evtEndsLabel, setEvtEndsLabel] = useState('3d 12h');
  const [evtReward, setEvtReward] = useState('Bonus Diamonds + Creator Badge');
  const [evtBannerUrls, setEvtBannerUrls] = useState<string[]>([]);
  const [evtBannerUrlInput, setEvtBannerUrlInput] = useState('');
  const [uploadingEvtBanner, setUploadingEvtBanner] = useState(false);
  const evtFileRef = useRef<HTMLInputElement>(null);

  // Platform settings draft
  const [cfgMaintenance, setCfgMaintenance] = useState(
    platformSettings?.maintenanceMode ?? false
  );
  const [cfgRegistrations, setCfgRegistrations] = useState(
    platformSettings?.allowNewRegistrations ?? true
  );
  const [cfgStrictMod, setCfgStrictMod] = useState(
    platformSettings?.strictMediaModeration ?? true
  );
  const [cfgBanner, setCfgBanner] = useState(
    platformSettings?.broadcastBannerText ?? ''
  );
  const [cfgSharePercent, setCfgSharePercent] = useState(
    platformSettings?.creatorSharePercent ?? 70
  );

  // Live Page Sliding Banner controls (admin ON/OFF + custom pic slides)
  const [liveBannerEnabled, setLiveBannerEnabled] = useState(
    platformSettings?.liveBannerEnabled !== false
  );
  const [liveBannerUrls, setLiveBannerUrls] = useState<string[]>(
    platformSettings?.liveBannerUrls ?? []
  );
  const [liveBannerUrlInput, setLiveBannerUrlInput] = useState('');
  const [uploadingLiveBanner, setUploadingLiveBanner] = useState(false);
  const liveBannerFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!platformSettings) return;
    setCfgMaintenance(platformSettings.maintenanceMode);
    setCfgRegistrations(platformSettings.allowNewRegistrations);
    setCfgStrictMod(platformSettings.strictMediaModeration);
    setCfgBanner(platformSettings.broadcastBannerText);
    setCfgSharePercent(platformSettings.creatorSharePercent);
    setLiveBannerEnabled(platformSettings.liveBannerEnabled !== false);
    setLiveBannerUrls(platformSettings.liveBannerUrls ?? []);
  }, [platformSettings]);

  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [appealResponses, setAppealResponses] = useState<Record<string, string>>({});
  const [wdNotes, setWdNotes] = useState<Record<string, string>>({});

  const counts = useMemo(() => {
    let leadership = 0;
    let approved = 0;
    let suspended = 0;
    for (const u of allUsers) {
      if (
        u.familyRole === 'Owner' ||
        u.familyRole === 'Head Founder' ||
        u.familyRole === 'Founder' ||
        u.familyRole === 'Manager'
      ) {
        leadership += 1;
      }
      if (u.accountStatus === 'approved') approved += 1;
      else if (u.accountStatus === 'suspended') suspended += 1;
    }
    const paidRechargesPhp = rechargeOrders
      .filter((o) => o.status === 'paid')
      .reduce((sum, o) => sum + o.amountPhp, 0);
    return {
      total: allUsers.length,
      leadership,
      approved,
      suspended,
      openReports: reports.filter((r) => r.status === 'open').length,
      pendingAi: moderationQueue.filter((m) => m.status === 'pending_review').length,
      openAppeals: appeals.filter((a) => a.status === 'open').length,
      pendingWithdrawals: withdrawals.filter((w) => w.status === 'pending').length,
      paidRechargesPhp,
    };
  }, [allUsers, reports, moderationQueue, appeals, withdrawals, rechargeOrders]);

  const sortedLeadershipRoster = useMemo(() => {
    return [...leadershipRoster].sort((a, b) => {
      const roleDiff = (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99);
      if (roleDiff !== 0) return roleDiff;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.name.localeCompare(b.name);
    });
  }, [leadershipRoster]);

  const getSuggestedOrderForRole = (role: ShowcaseFamilyRole) => {
    const sameRole = leadershipRoster.filter((e) => e.role === role);
    if (sameRole.length > 0) {
      return Math.max(...sameRole.map((e) => e.sortOrder)) + 1;
    }
    return (ROLE_ORDER[role] ?? 7) * 10;
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUsers
      .filter((u) => statusFilter === 'all' || u.accountStatus === statusFilter)
      .filter(
        (u) =>
          !q ||
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.bigoId.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      );
  }, [allUsers, search, statusFilter]);

  if (!myAccount || !isAdmin) {
    return (
      <section className="py-12">
        <div className="max-w-lg mx-auto px-4">
          <div className="tno-card-role-frame p-6 text-center space-y-2">
            <NeonCorners tone="crimson" />
            <ShieldAlert size={26} className="text-[#EF4444] mx-auto" />
            <h1 className="text-lg font-bold text-[#F4D06F]">
              Administrator Access Only
            </h1>
            <p className="text-xs text-[#DDD4F0]">
              This console is restricted to verified HIRAYA Administrators (Owner,
              Head Founder, Founder, or Manager).
            </p>
          </div>
        </div>
      </section>
    );
  }

  const runAction = async (
    id: string,
    fn: () => Promise<void>,
    okMsg: string,
    auditAction?: string
  ) => {
    setBusyId(id);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await fn();
      setFeedback(okMsg);
      if (auditAction) {
        await logAdminAction({
          actorUid: myAccount.uid,
          actorName: myAccount.displayName,
          action: auditAction,
          targetId: id,
          details: okMsg,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Admin action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setPostingAnn(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const notifyUids = annNotifyAll
        ? allUsers
            .filter((u) => u.accountStatus === 'approved')
            .map((u) => u.uid)
        : [];
      await createAnnouncement({
        author: myAccount,
        title: annTitle,
        body: annBody,
        category: annCategory,
        pinned: annPinned,
        notifyUids,
      });
      await logAdminAction({
        actorUid: myAccount.uid,
        actorName: myAccount.displayName,
        action: 'create_announcement',
        targetId: annTitle,
        details: `Published announcement: ${annTitle}`,
      });
      setAnnTitle('');
      setAnnBody('');
      setAnnPinned(false);
      setFeedback('Official HIRAYA announcement published.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to publish announcement.'
      );
    } finally {
      setPostingAnn(false);
    }
  };

  return (
    <section id="admin-dashboard" className="py-4 sm:py-6">
      <div className="max-w-[1160px] mx-auto px-3 sm:px-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7C3AED]">
              <ShieldCheck size={13} />
              <span>HIRAYA Governance &amp; Creator Economy</span>
            </p>
            <h1 className="text-xl sm:text-2xl font-bold hiraya-brand-gradient-text">
              HIRAYA Admin Dashboard
            </h1>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="tno-card-role-frame p-3 space-y-0.5">
            <NeonCorners tone="gold" />
            <p className="relative z-10 text-[10px] font-bold uppercase tracking-wider text-[#B8A7D9]">
              Total Accounts
            </p>
            <p className="relative z-10 text-xl font-extrabold text-[#F7F2FF] tabular-nums">
              {counts.total}
            </p>
          </div>
          <div className="tno-card-role-frame p-3 space-y-0.5">
            <NeonCorners tone="crimson" />
            <p className="relative z-10 text-[10px] font-bold uppercase tracking-wider text-[#F4D06F]">
              Active Live Rooms
            </p>
            <p className="relative z-10 text-xl font-extrabold text-[#F4D06F] tabular-nums">
              {liveRooms.length}
            </p>
          </div>
          <div className="tno-card-role-frame p-3 space-y-0.5">
            <NeonCorners tone="gold" />
            <p className="relative z-10 text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
              GCash Recharges (PHP)
            </p>
            <p className="relative z-10 text-xl font-extrabold text-[#34D399] tabular-nums">
              ₱{counts.paidRechargesPhp.toLocaleString()}
            </p>
          </div>
          <div className="tno-card-role-frame p-3 space-y-0.5">
            <NeonCorners tone="crimson" />
            <p className="relative z-10 text-[10px] font-bold uppercase tracking-wider text-[#F87171]">
              Moderation / Cashouts
            </p>
            <p className="relative z-10 text-xl font-extrabold text-[#FCA5A5] tabular-nums">
              {counts.openReports + counts.pendingAi} / {counts.pendingWithdrawals}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'overview', label: 'Overview', icon: Activity },
              { id: 'members', label: `Users (${counts.total})`, icon: UserCheck },
              { id: 'live', label: `Live (${liveRooms.length})`, icon: Radio },
              {
                id: 'moderation',
                label: `Moderation (${counts.openReports + counts.pendingAi + counts.openAppeals})`,
                icon: ShieldAlert,
              },
              {
                id: 'finance',
                label: `Transactions (${withdrawals.length + rechargeOrders.length})`,
                icon: Coins,
              },
              { id: 'events', label: `Events (${events.length})`, icon: Award },
              { id: 'roles', label: `Roles (${leadershipRoster.length})`, icon: Crown },
              {
                id: 'announcements',
                label: `Notices (${announcements.length})`,
                icon: Megaphone,
              },
              { id: 'chat', label: `Chat (${groupMessages.length})`, icon: MessageCircle },
              { id: 'settings', label: 'Settings', icon: Settings },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                  tab === item.id
                    ? 'tno-nav-active text-white'
                    : 'bg-[#100626] border border-[#3B1768] text-[#DDD4F0] hover:border-[#F4D06F]/55'
                }`}
              >
                <Icon size={12} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#2A091E] border border-[#EF4444]/60 p-3 text-xs text-[#FECACA]">
            {errorMsg}
          </div>
        )}
        {feedback && (
          <div className="rounded-xl bg-[#0A2216] border border-[#34D399]/50 p-3 flex items-center gap-2 text-xs text-[#A7F3D0]">
            <CheckCircle2 size={14} />
            <span>{feedback}</span>
          </div>
        )}

        {/* TAB 0: OVERVIEW & AUDIT LOGS */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 tno-card-owner-glow p-5 space-y-3">
              <NeonCorners tone="gold" />
              <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F]">
                Platform Health Summary
              </h2>
              <div className="relative z-10 space-y-2 text-xs">
                <div className="flex justify-between p-2.5 rounded-xl bg-[#100626] border border-[#3B1768]">
                  <span className="text-[#B8A7D9]">Active Approved Users</span>
                  <strong className="text-[#34D399] tabular-nums">{counts.approved}</strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-[#100626] border border-[#3B1768]">
                  <span className="text-[#B8A7D9]">Suspended Accounts</span>
                  <strong className="text-[#FCA5A5] tabular-nums">{counts.suspended}</strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-[#100626] border border-[#3B1768]">
                  <span className="text-[#B8A7D9]">Pending AI Flags</span>
                  <strong className="text-[#F4D06F] tabular-nums">{counts.pendingAi}</strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-[#100626] border border-[#3B1768]">
                  <span className="text-[#B8A7D9]">Pending Cashout Requests</span>
                  <strong className="text-[#C084FC] tabular-nums">
                    {counts.pendingWithdrawals}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-[#100626] border border-[#3B1768]">
                  <span className="text-[#B8A7D9]">Open User Appeals</span>
                  <strong className="text-[#FDE68A] tabular-nums">{counts.openAppeals}</strong>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 tno-card-role-frame p-5 space-y-3">
              <NeonCorners tone="crimson" />
              <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F]">
                Recent Admin Audit Logs ({auditLogs.length})
              </h2>
              <div className="relative z-10 space-y-2 max-h-72 overflow-y-auto pr-1">
                {auditLogs.length > 0 ? (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl bg-[#100626] border border-[#3B1768] text-xs flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#FFF7D6]">
                          {log.actorName}{' '}
                          <span className="text-[#C084FC] font-normal">
                            · {log.action}
                          </span>
                        </p>
                        <p className="text-[#DDD4F0] truncate">{log.details}</p>
                      </div>
                      <span className="text-[10px] text-[#B8A7D9] shrink-0">
                        {new Date(log.createdAtIso).toLocaleTimeString()}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#B8A7D9] py-4 text-center">
                    No recent administrative actions logged.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: MEMBER MANAGEMENT */}
        {tab === 'members' && (
          <div className="space-y-4">
            {/* Optional Quick Balance / Warning Modal Inline */}
            {adjustTargetUser && (
              <div className="tno-card-owner-glow p-4 space-y-3">
                <NeonCorners tone="gold" />
                <div className="relative z-10 flex items-center justify-between">
                  <p className="text-xs font-bold text-[#F4D06F]">
                    Adjust Diamonds for {adjustTargetUser.displayName} (@
                    {adjustTargetUser.username})
                  </p>
                  <button
                    type="button"
                    onClick={() => setAdjustTargetUser(null)}
                    className="text-[#B8A7D9] hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="relative z-10 flex flex-col sm:flex-row gap-2">
                  <input
                    type="number"
                    value={adjustDelta}
                    onChange={(e) => setAdjustDelta(e.target.value)}
                    placeholder="Diamonds delta (+ or -)"
                    className="sm:w-36 px-3 py-1.5 text-xs rounded-xl bg-[#0D0520] border border-[#F4D06F]/45 text-[#F7F2FF]"
                  />
                  <input
                    {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                    name="hiraya_admin_adjust_reason"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    placeholder="Reason"
                    className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        adjustTargetUser.uid,
                        async () => {
                          await adminAdjustUserWallet({
                            targetUid: adjustTargetUser.uid,
                            deltaDiamonds: Number(adjustDelta) || 0,
                            reason: adjustReason,
                          });
                          setAdjustTargetUser(null);
                        },
                        `Adjusted ${adjustDelta} 💎 for ${adjustTargetUser.displayName}.`,
                        'adjust_wallet'
                      )
                    }
                    className="hiraya-btn-gold px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                  >
                    Apply Adjustment
                  </button>
                </div>
              </div>
            )}

            {warnTargetUser && (
              <div className="tno-card-role-frame p-4 space-y-3">
                <NeonCorners tone="crimson" />
                <div className="relative z-10 flex items-center justify-between">
                  <p className="text-xs font-bold text-[#FCA5A5]">
                    Issue Safety Warning to {warnTargetUser.displayName}
                  </p>
                  <button
                    type="button"
                    onClick={() => setWarnTargetUser(null)}
                    className="text-[#B8A7D9] hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="relative z-10 flex flex-col sm:flex-row gap-2">
                  <select
                    value={warnSeverity}
                    onChange={(e) =>
                      setWarnSeverity(
                        e.target.value as 'notice' | 'strike' | 'final_warning'
                      )
                    }
                    className="px-3 py-1.5 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F4D06F]"
                  >
                    <option value="notice">Notice</option>
                    <option value="strike">Strike</option>
                    <option value="final_warning">Final Warning</option>
                  </select>
                  <input
                    {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                    name="hiraya_admin_warn_reason"
                    value={warnReason}
                    onChange={(e) => setWarnReason(e.target.value)}
                    placeholder="Reason for warning..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        warnTargetUser.uid,
                        async () => {
                          await adminIssueWarning({
                            targetUid: warnTargetUser.uid,
                            targetUsername: warnTargetUser.username,
                            actorUid: myAccount.uid,
                            reason: warnReason,
                            severity: warnSeverity,
                          });
                          setWarnTargetUser(null);
                          setWarnReason('');
                        },
                        `Issued ${warnSeverity} to ${warnTargetUser.displayName}.`,
                        'issue_warning'
                      )
                    }
                    className="px-4 py-1.5 rounded-full bg-[#DC2626] text-xs font-bold text-white cursor-pointer"
                  >
                    Send Warning
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F4D06F]"
                />
                <input
                  type="search"
                  inputMode="text"
                  enterKeyHint="search"
                  name="hiraya_admin_member_search"
                  {...NO_AUTOFILL_INPUT_PROPS}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, @username, email, or User ID..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-full bg-[#100626] border border-[#F4D06F]/35 text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'approved', 'suspended', 'rejected'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold capitalize cursor-pointer ${
                      statusFilter === st
                        ? 'tno-nav-active text-white'
                        : 'bg-[#100626] border border-[#3B1768] text-[#DDD4F0]'
                    }`}
                  >
                    {st === 'approved' ? 'Active' : st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredUsers.map((u) => {
                const isBusy = busyId === u.uid;
                const isEditingBigo = editingBigoUid === u.uid;
                return (
                  <div
                    key={u.uid}
                    className="tno-card-role-frame p-3 sm:p-4 flex flex-col gap-3"
                  >
                    <NeonCorners
                      tone={u.accountStatus === 'pending' ? 'gold' : 'crimson'}
                    />
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={
                            u.profilePicture ||
                            '/hiraya-emblem.svg'
                          }
                          alt={u.displayName}
                          className="w-12 h-12 rounded-full object-cover border border-[#F4D06F]/50 shrink-0"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-[#F7F2FF]">
                              {u.displayName}
                            </span>
                            <span className="text-xs text-[#B8A7D9]">
                              @{u.username}
                            </span>
                            {u.isVerifiedBadge && (
                              <BadgeCheck size={14} className="text-[#60A5FA]" />
                            )}
                            {u.isCreatorBadge && (
                              <Sparkles size={13} className="text-[#F4D06F]" />
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                u.accountStatus === 'approved'
                                  ? 'bg-[#0A2216] text-[#34D399]'
                                  : u.accountStatus === 'pending'
                                  ? 'bg-[#281B06] text-[#F4D06F]'
                                  : 'bg-[#2A091E] text-[#FCA5A5]'
                              }`}
                            >
                              {u.accountStatus}
                            </span>
                            {u.isMuted && (
                              <span className="px-2 py-0.5 rounded-full bg-[#2A091E] text-[10px] text-[#FCA5A5]">
                                Muted
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-[#B8A7D9] truncate">
                            {u.email} · VIP {u.vipLevel ?? 0} · Lv.{u.userLevel ?? 1}
                          </p>

                          <div className="flex items-center gap-2 flex-wrap text-xs">
                            <span className="text-[#B8A7D9]">User ID:</span>
                            {isEditingBigo ? (
                              <div className="inline-flex items-center gap-1">
                                <input
                                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  maxLength={16}
                                  name="hiraya_admin_edit_bigo"
                                  value={editingBigoValue}
                                  onChange={(e) =>
                                    setEditingBigoValue(e.target.value.replace(/\D/g, ''))
                                  }
                                  className="px-2 py-0.5 text-xs rounded bg-[#090318] border border-[#F4D06F] text-[#F4D06F] font-mono w-36"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    runAction(
                                      u.uid,
                                      async () => {
                                        await adminUpdateMemberAccount({
                                          adminUid: myAccount.uid,
                                          targetUid: u.uid,
                                          bigoId: editingBigoValue,
                                        });
                                        setEditingBigoUid(null);
                                      },
                                      `Updated ID for ${u.displayName}.`,
                                      'update_bigo_id'
                                    )
                                  }
                                  className="p-1 text-[#34D399] cursor-pointer"
                                >
                                  <Check size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingBigoUid(null)}
                                  className="p-1 text-[#FCA5A5] cursor-pointer"
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#F4D06F]">
                                {u.bigoId}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingBigoUid(u.uid);
                                    setEditingBigoValue(u.bigoId);
                                  }}
                                  title="Edit ID"
                                  className="text-[#B8A7D9] hover:text-[#F4D06F] cursor-pointer"
                                >
                                  <Edit3 size={11} />
                                </button>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Admin Controls */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Role for ${u.displayName}`}
                          value={u.familyRole}
                          disabled={isBusy}
                          onChange={(e) =>
                            runAction(
                              u.uid,
                              () =>
                                adminUpdateMemberAccount({
                                  adminUid: myAccount.uid,
                                  targetUid: u.uid,
                                  familyRole: e.target.value as CommunityRole,
                                }),
                              `Updated ${u.displayName}'s role to ${e.target.value}.`,
                              'update_role'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#0D0520] border border-[#F4D06F]/40 text-xs text-[#F4D06F] cursor-pointer"
                        >
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(
                              u.uid,
                              () =>
                                adminUpdateMemberBadges(u.uid, {
                                  isVerifiedBadge: !u.isVerifiedBadge,
                                }),
                              `${u.isVerifiedBadge ? 'Removed' : 'Granted'} Verified badge for ${u.displayName}.`,
                              'toggle_verified_badge'
                            )
                          }
                          className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer border ${
                            u.isVerifiedBadge
                              ? 'bg-[#1D4ED8]/30 border-[#60A5FA]/60 text-[#93C5FD]'
                              : 'bg-[#100626] border-[#3B1768] text-[#B8A7D9]'
                          }`}
                        >
                          {u.isVerifiedBadge ? 'Verified ✓' : '+Verify'}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(
                              u.uid,
                              () =>
                                adminUpdateMemberBadges(u.uid, {
                                  isCreatorBadge: !u.isCreatorBadge,
                                }),
                              `${u.isCreatorBadge ? 'Removed' : 'Granted'} Creator badge for ${u.displayName}.`,
                              'toggle_creator_badge'
                            )
                          }
                          className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer border ${
                            u.isCreatorBadge
                              ? 'bg-[#4C1D95]/60 border-[#F4D06F]/60 text-[#FFF7D6]'
                              : 'bg-[#100626] border-[#3B1768] text-[#B8A7D9]'
                          }`}
                        >
                          {u.isCreatorBadge ? 'Creator ★' : '+Creator'}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(
                              u.uid,
                              () =>
                                adminUpdateMemberBadges(u.uid, {
                                  vipLevel: ((u.vipLevel ?? 0) + 1) % 10,
                                  userLevel: (u.userLevel ?? 1) + 1,
                                }),
                              `Upgraded ${u.displayName} to VIP ${((u.vipLevel ?? 0) + 1) % 10} / Lv.${(u.userLevel ?? 1) + 1}.`,
                              'upgrade_vip_level'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-full bg-[#190B36] border border-[#A855F7]/45 text-[11px] font-semibold text-[#E9D5FF] cursor-pointer"
                        >
                          VIP+
                        </button>

                        <button
                          type="button"
                          onClick={() => setAdjustTargetUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#1C0B3B] border border-[#F4D06F]/45 text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                        >
                          <Gem size={11} /> 💎
                        </button>

                        <button
                          type="button"
                          onClick={() => setWarnTargetUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#240B29] border border-[#EF4444]/40 text-[11px] font-semibold text-[#FCA5A5] cursor-pointer"
                        >
                          Warn
                        </button>

                        {u.accountStatus !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runAction(
                                u.uid,
                                () =>
                                  adminUpdateMemberAccount({
                                    adminUid: myAccount.uid,
                                    targetUid: u.uid,
                                    accountStatus: 'approved',
                                    notificationType: 'approval',
                                    notificationTitle: 'Welcome to HIRAYA!',
                                    notificationBody:
                                      'Your HIRAYA account is active and ready to connect & go live.',
                                  }),
                                `Approved ${u.displayName}.`,
                                'approve_user'
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0A2216] border border-[#34D399]/50 text-[11px] font-semibold text-[#34D399] cursor-pointer"
                          >
                            <Check size={12} /> Approve
                          </button>
                        )}

                        {u.accountStatus === 'pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runAction(
                                u.uid,
                                () =>
                                  adminUpdateMemberAccount({
                                    adminUid: myAccount.uid,
                                    targetUid: u.uid,
                                    accountStatus: 'rejected',
                                  }),
                                `Rejected ${u.displayName}.`,
                                'reject_user'
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#240B29] border border-[#EF4444]/50 text-[11px] font-semibold text-[#FCA5A5] cursor-pointer"
                          >
                            <UserX size={12} /> Reject
                          </button>
                        )}

                        {u.accountStatus === 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy || u.uid === myAccount.uid}
                            onClick={() =>
                              runAction(
                                u.uid,
                                () =>
                                  adminUpdateMemberAccount({
                                    adminUid: myAccount.uid,
                                    targetUid: u.uid,
                                    accountStatus: 'suspended',
                                  }),
                                `Suspended ${u.displayName}.`,
                                'suspend_user'
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#240B29] border border-[#EF4444]/40 text-[11px] font-semibold text-[#FCA5A5] disabled:opacity-40 cursor-pointer"
                          >
                            <Ban size={12} /> Suspend
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy || u.uid === myAccount.uid}
                          onClick={() =>
                            runAction(
                              u.uid,
                              () =>
                                adminUpdateMemberAccount({
                                  adminUid: myAccount.uid,
                                  targetUid: u.uid,
                                  isMuted: !u.isMuted,
                                }),
                              `${u.isMuted ? 'Unmuted' : 'Muted'} ${u.displayName}.`,
                              'toggle_mute'
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#190B36] border border-[#F4D06F]/35 text-[11px] font-semibold text-[#F4D06F] disabled:opacity-40 cursor-pointer"
                        >
                          {u.isMuted ? <Volume2 size={12} /> : <MicOff size={12} />}
                          <span>{u.isMuted ? 'Unmute' : 'Mute'}</span>
                        </button>

                        {u.uid !== myAccount.uid && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runAction(
                                u.uid,
                                () => adminDeleteMemberAccount(u),
                                `Removed ${u.displayName}'s profile.`,
                                'delete_user'
                              )
                            }
                            className="p-1.5 rounded-full bg-[#2A091E] border border-[#EF4444]/40 text-[#FCA5A5] cursor-pointer"
                            title="Delete member record"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: LIVE ROOMS MONITOR */}
        {tab === 'live' && (
          <div className="space-y-2.5">
            {liveRooms.length === 0 ? (
              <p className="text-xs text-[#B8A7D9] text-center py-6">
                No active Live, Voice, or Video rooms currently running.
              </p>
            ) : (
              liveRooms.map((room) => (
                <div
                  key={room.id}
                  className="tno-card-role-frame p-4 flex items-center justify-between gap-3"
                >
                  <NeonCorners tone="crimson" />
                  <div className="relative z-10 min-w-0">
                    <p className="text-sm font-bold text-[#FFF7D6] truncate">
                      {room.title}
                    </p>
                    <p className="text-xs text-[#C4B5FD]">
                      Host: {room.hostName} · Mode: {room.roomType.replace('_', ' ')} ·{' '}
                      <span className="text-[#F4D06F] tabular-nums">
                        {(room.diamondScore ?? 0).toLocaleString()} 💎
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === room.id}
                    onClick={() =>
                      runAction(
                        room.id,
                        () => endLiveRoom(room.id),
                        `Force-ended live room "${room.title}".`,
                        'force_end_room'
                      )
                    }
                    className="relative z-10 px-3.5 py-1.5 rounded-full bg-[#DC2626] text-xs font-bold text-white shrink-0 cursor-pointer"
                  >
                    Force End Room
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: MODERATION (AI FLAGS + REPORTS + APPEALS) */}
        {tab === 'moderation' && (
          <div className="space-y-5">
            {/* AI Moderation Queue */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#F4D06F]">
                AI Content Moderation Queue ({moderationQueue.length})
              </h2>
              {moderationQueue.length === 0 ? (
                <p className="text-xs text-[#B8A7D9]">No AI-flagged items.</p>
              ) : (
                moderationQueue.map((item) => (
                  <div
                    key={item.id}
                    className="tno-card-role-frame p-3.5 space-y-2"
                  >
                    <NeonCorners tone="crimson" />
                    <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#FFF7D6]">
                        @{item.targetUsername} · {item.contentType} ({item.aiDecision})
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#1C0B3B] text-[10px] font-bold uppercase text-[#F4D06F]">
                        {item.status}
                      </span>
                    </div>
                    <p className="relative z-10 text-xs text-[#DDD4F0]">
                      {item.excerpt || '(Media attachment)'} —{' '}
                      <span className="text-[#FCA5A5]">{item.aiReason}</span>
                    </p>
                    <div className="relative z-10 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            item.id,
                            () =>
                              adminResolveModerationItem(
                                item.id,
                                'approved',
                                myAccount.uid
                              ),
                            'Approved flagged content.',
                            'ai_mod_approve'
                          )
                        }
                        className="px-3 py-1 rounded-full bg-[#0A2216] border border-[#34D399]/50 text-[11px] font-semibold text-[#34D399] cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            item.id,
                            () =>
                              adminResolveModerationItem(
                                item.id,
                                'removed',
                                myAccount.uid
                              ),
                            'Confirmed removal.',
                            'ai_mod_remove'
                          )
                        }
                        className="px-3 py-1 rounded-full bg-[#240B29] border border-[#EF4444]/50 text-[11px] font-semibold text-[#FCA5A5] cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Member Reports */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#F4D06F]">
                User Moderation Reports ({reports.length})
              </h2>
              {reports.length === 0 ? (
                <p className="text-xs text-[#B8A7D9]">No moderation reports submitted yet.</p>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="tno-card-role-frame p-4 space-y-2.5"
                  >
                    <NeonCorners tone="crimson" />
                    <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#F4D06F]">
                        {rep.targetType} · {rep.targetLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#1C0B3B] border border-[#F4D06F]/35 text-[10px] font-bold uppercase text-[#F7F2FF]">
                        {rep.status}
                      </span>
                    </div>
                    <p className="relative z-10 text-xs text-[#DDD4F0]">
                      Reported by @{rep.reporterUsername}: {rep.reason}
                    </p>
                    <div className="relative z-10 flex flex-col sm:flex-row gap-2">
                      <input
                        {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                        name="hiraya_admin_report_note"
                        value={reportNotes[rep.id] ?? rep.adminNote}
                        onChange={(e) =>
                          setReportNotes((prev) => ({
                            ...prev,
                            [rep.id]: e.target.value,
                          }))
                        }
                        placeholder="Admin resolution note..."
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#0D0520] border border-[#3B1768] text-[#F7F2FF]"
                      />
                      <select
                        value={rep.status}
                        onChange={(e) =>
                          runAction(
                            rep.id,
                            () =>
                              updateReportStatus(
                                rep.id,
                                e.target.value as ReportStatus,
                                reportNotes[rep.id] ?? rep.adminNote
                              ),
                            'Updated moderation report.',
                            'update_report'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#0D0520] border border-[#F4D06F]/40 text-xs text-[#F4D06F] cursor-pointer"
                      >
                        <option value="open">Open</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Appeals & Deletion Requests */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#F4D06F]">
                User Appeals &amp; Account Requests ({appeals.length})
              </h2>
              {appeals.map((a) => (
                <div key={a.id} className="tno-card-role-frame p-4 space-y-2">
                  <NeonCorners tone="gold" />
                  <div className="relative z-10 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#FFF7D6]">
                      @{a.username}: {a.subject}
                    </span>
                    <span className="uppercase font-bold text-[#F4D06F]">
                      {a.status}
                    </span>
                  </div>
                  <p className="relative z-10 text-xs text-[#DDD4F0]">{a.message}</p>
                  <div className="relative z-10 flex flex-col sm:flex-row gap-2">
                    <input
                      {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                      name="hiraya_admin_appeal_resp"
                      value={appealResponses[a.id] ?? a.adminResponse}
                      onChange={(e) =>
                        setAppealResponses((prev) => ({
                          ...prev,
                          [a.id]: e.target.value,
                        }))
                      }
                      placeholder="Admin response..."
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#0D0520] border border-[#3B1768] text-[#F7F2FF]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          a.id,
                          () =>
                            adminResolveAppeal(
                              a.id,
                              'approved',
                              appealResponses[a.id] || 'Approved by Admin.'
                            ),
                          `Approved appeal from @${a.username}.`,
                          'approve_appeal'
                        )
                      }
                      className="px-3 py-1.5 rounded-full bg-[#0A2216] border border-[#34D399]/50 text-[11px] font-semibold text-[#34D399] cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          a.id,
                          () =>
                            adminResolveAppeal(
                              a.id,
                              'rejected',
                              appealResponses[a.id] || 'Declined by Admin.'
                            ),
                          `Declined appeal from @${a.username}.`,
                          'reject_appeal'
                        )
                      }
                      className="px-3 py-1.5 rounded-full bg-[#240B29] border border-[#EF4444]/50 text-[11px] font-semibold text-[#FCA5A5] cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: FINANCE (PAYMONGO ORDERS + CREATOR WITHDRAWALS) */}
        {tab === 'finance' && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#F4D06F]">
                Creator Withdrawal Requests ({withdrawals.length})
              </h2>
              {withdrawals.length === 0 ? (
                <p className="text-xs text-[#B8A7D9]">No withdrawal requests yet.</p>
              ) : (
                withdrawals.map((wd) => (
                  <div
                    key={wd.id}
                    className="tno-card-role-frame p-4 space-y-2.5"
                  >
                    <NeonCorners tone="gold" />
                    <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap text-xs">
                      <span className="font-bold text-[#FFF7D6]">
                        {wd.displayName} (@{wd.username}) · {wd.diamonds.toLocaleString()} 💎
                        (₱{wd.phpEstimate.toLocaleString()})
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#1C0B3B] text-[10px] font-bold uppercase text-[#F4D06F]">
                        {wd.status}
                      </span>
                    </div>
                    <p className="relative z-10 text-xs text-[#C4B5FD]">
                      GCash: {wd.gcashNumber} · Account: {wd.accountName}
                    </p>
                    <div className="relative z-10 flex flex-col sm:flex-row gap-2">
                      <input
                        {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                        name="hiraya_admin_wd_note"
                        value={wdNotes[wd.id] ?? wd.adminNote}
                        onChange={(e) =>
                          setWdNotes((prev) => ({
                            ...prev,
                            [wd.id]: e.target.value,
                          }))
                        }
                        placeholder="GCash reference / payout note..."
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#0D0520] border border-[#3B1768] text-[#F7F2FF]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            wd.id,
                            () =>
                              adminProcessWithdrawalRequest(
                                wd.id,
                                'paid',
                                wdNotes[wd.id] || 'Paid via GCash.',
                                wd.uid,
                                wd.diamonds
                              ),
                            `Marked cashout for @${wd.username} as Paid.`,
                            'pay_withdrawal'
                          )
                        }
                        className="px-3.5 py-1.5 rounded-full bg-[#0A2216] border border-[#34D399]/50 text-[11px] font-bold text-[#34D399] cursor-pointer"
                      >
                        Mark Paid &amp; Deduct
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            wd.id,
                            () =>
                              adminProcessWithdrawalRequest(
                                wd.id,
                                'rejected',
                                wdNotes[wd.id] || 'Rejected by admin.'
                              ),
                            `Rejected cashout for @${wd.username}.`,
                            'reject_withdrawal'
                          )
                        }
                        className="px-3 py-1.5 rounded-full bg-[#240B29] border border-[#EF4444]/50 text-[11px] font-semibold text-[#FCA5A5] cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#F4D06F]">
                PayMongo GCash Recharge Orders ({rechargeOrders.length})
              </h2>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {rechargeOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 rounded-xl bg-[#100626] border border-[#3B1768] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#F7F2FF] truncate">
                        {ord.displayName || ord.uid} · +{ord.diamonds.toLocaleString()} 💎 (₱
                        {ord.amountPhp.toLocaleString()})
                      </p>
                      <p className="text-[10px] text-[#B8A7D9] truncate">
                        Order: {ord.id} · {ord.paymentMethod.toUpperCase()}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        ord.status === 'paid'
                          ? 'bg-[#0A2216] text-[#34D399]'
                          : ord.status === 'failed'
                          ? 'bg-[#2A091E] text-[#FCA5A5]'
                          : 'bg-[#281B06] text-[#F4D06F]'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: EVENTS MANAGER & LIVE SLIDING BANNER */}
        {tab === 'events' && (
          <div className="space-y-4">
            {/* Live Page Sliding Banner Control Panel */}
            <div className="tno-card-owner-glow p-4 sm:p-5 space-y-3">
              <NeonCorners tone="gold" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#F4D06F] flex items-center gap-1.5">
                    <ImageIcon size={14} />
                    Live Page Sliding Banner ({liveBannerUrls.length}/8)
                  </h2>
                  <p className="text-[11px] text-[#C4B5FD]">
                    Mag-upload ng sariling pics para sa Live page sliding banner o i-OFF para magkadikit ang navigation at live cards.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === 'toggle_live_banner'}
                  onClick={() => {
                    const nextEnabled = !liveBannerEnabled;
                    setLiveBannerEnabled(nextEnabled);
                    void runAction(
                      'toggle_live_banner',
                      () =>
                        adminSaveLiveSlidingBanner({
                          enabled: nextEnabled,
                          bannerUrls: liveBannerUrls,
                        }),
                      nextEnabled
                        ? 'Turned ON Live Page Sliding Banner.'
                        : 'Turned OFF Live Page Sliding Banner (Navigation & Live Cards are now adjacent).',
                      'toggle_live_sliding_banner'
                    );
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer disabled:opacity-50 transition-colors ${
                    liveBannerEnabled
                      ? 'bg-[#064E3B]/75 border-[#34D399]/60 text-[#6EE7B7]'
                      : 'bg-[#1F1235] border-[#6D28D9]/55 text-[#C4B5FD]'
                  }`}
                >
                  {liveBannerEnabled ? 'Banner ON · Live' : 'Banner OFF · Hidden'}
                </button>
              </div>

              <div className="relative z-10 rounded-xl bg-[#0D0520]/85 border border-[#4C1D95]/75 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    ref={liveBannerFileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files ?? []);
                      e.target.value = '';
                      if (files.length === 0) return;
                      setUploadingLiveBanner(true);
                      setErrorMsg(null);
                      try {
                        const uploaded: string[] = [];
                        for (const file of files.slice(0, 8 - liveBannerUrls.length)) {
                          const url = await uploadEventBannerPhoto(file);
                          uploaded.push(url);
                        }
                        if (uploaded.length > 0) {
                          setLiveBannerUrls((prev) =>
                            Array.from(new Set([...prev, ...uploaded])).slice(0, 8)
                          );
                        }
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Failed to upload Live sliding banner image.'
                        );
                      } finally {
                        setUploadingLiveBanner(false);
                      }
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingLiveBanner || liveBannerUrls.length >= 8}
                      onClick={() => liveBannerFileRef.current?.click()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#3A1772] hover:bg-[#4C1D95] text-[10.5px] font-bold text-[#FFF7D6] cursor-pointer disabled:opacity-50"
                    >
                      {uploadingLiveBanner ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Camera size={12} />
                      )}
                      Upload Banner Pics
                    </button>
                    {liveBannerUrls.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setLiveBannerUrls([])}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#240B29] border border-[#EF4444]/40 text-[10.5px] font-semibold text-[#FCA5A5] hover:bg-[#3B0F2E] cursor-pointer"
                      >
                        <RotateCcw size={11} />
                        Reset to Default
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busyId === 'save_live_banner' || uploadingLiveBanner}
                    onClick={() =>
                      runAction(
                        'save_live_banner',
                        () =>
                          adminSaveLiveSlidingBanner({
                            enabled: liveBannerEnabled,
                            bannerUrls: liveBannerUrls,
                          }),
                        'Saved Live Page Sliding Banner settings.',
                        'save_live_sliding_banner'
                      )
                    }
                    className="hiraya-btn-gold px-4 py-1.5 rounded-full text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Save Live Banner
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="url"
                    {...NO_AUTOFILL_INPUT_PROPS}
                    name="hiraya_live_banner_url"
                    value={liveBannerUrlInput}
                    onChange={(e) => setLiveBannerUrlInput(e.target.value)}
                    placeholder="Or paste banner image URL for Live Page..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] rounded-lg bg-[#150833] border border-[#4C1D95]/75 text-[#F7F2FF]"
                  />
                  <button
                    type="button"
                    disabled={!liveBannerUrlInput.trim() || liveBannerUrls.length >= 8}
                    onClick={() => {
                      const next = liveBannerUrlInput.trim();
                      if (!next) return;
                      setLiveBannerUrls((prev) =>
                        Array.from(new Set([...prev, next])).slice(0, 8)
                      );
                      setLiveBannerUrlInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#4C1D95] text-[10.5px] font-bold text-white hover:bg-[#5B21B6] cursor-pointer disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>

                {/* Quick sample HIRAYA banners */}
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[9.5px] text-[#A78BFA] mr-1">Sample:</span>
                  {[
                    { label: 'Gala', url: '/assets/optimized/hiraya-hero-banner-v2.webp' },
                    { label: 'PK Arena', url: '/assets/optimized/hiraya-hero-banner-slide2.webp' },
                    { label: 'Crown', url: '/assets/optimized/hiraya-hero-banner-slide3.webp' },
                    { label: 'Rising', url: '/assets/optimized/hiraya-hero-banner-slide4.webp' },
                  ].map((sample) => {
                    const alreadyAdded = liveBannerUrls.includes(sample.url);
                    return (
                      <button
                        key={sample.url}
                        type="button"
                        disabled={alreadyAdded || liveBannerUrls.length >= 8}
                        onClick={() =>
                          setLiveBannerUrls((prev) =>
                            Array.from(new Set([...prev, sample.url])).slice(0, 8)
                          )
                        }
                        className="px-2 py-0.5 rounded-full bg-[#1C0A3D] border border-[#6D28D9]/50 text-[9.5px] font-semibold text-[#E9D5FF] hover:border-[#F4D06F] cursor-pointer disabled:opacity-40"
                      >
                        + {sample.label}
                      </button>
                    );
                  })}
                </div>

                {liveBannerUrls.length > 0 ? (
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-1">
                    {liveBannerUrls.map((url, idx) => (
                      <div
                        key={`live-banner-${url}-${idx}`}
                        className="relative group rounded-lg overflow-hidden aspect-[16/9] bg-[#160634] border border-[#6D28D9]/60"
                      >
                        <button
                          type="button"
                          title="Set as Slide 1"
                          onClick={() => {
                            if (idx === 0) return;
                            setLiveBannerUrls((prev) => [
                              prev[idx],
                              ...prev.filter((_, i) => i !== idx),
                            ]);
                          }}
                          className="w-full h-full block cursor-pointer"
                        >
                          <img
                            src={url}
                            alt={`Live Banner ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        {idx === 0 && (
                          <span className="pointer-events-none absolute bottom-0.5 left-0.5 px-1 rounded bg-black/75 text-[8px] font-bold text-[#F4D06F]">
                            Slide 1
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label="Remove live banner"
                          onClick={() =>
                            setLiveBannerUrls((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer hover:bg-[#EF4444]"
                        >
                          <X size={9} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-[#A78BFA] leading-snug">
                    No custom pics uploaded yet — default HIRAYA sliding ribbons are shown when Banner is ON.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                if (!evtTitle.trim()) return;
                const cleanBanners = Array.from(
                  new Set(evtBannerUrls.map((u) => u.trim()).filter(Boolean))
                ).slice(0, 8);
                const existingEvt = evtEditingId
                  ? events.find((item) => item.id === evtEditingId)
                  : undefined;
                const targetId = evtEditingId || `evt_${Date.now().toString(36)}`;
                runAction(
                  'save_event',
                  async () => {
                    await adminSaveEvent({
                      id: targetId,
                      title: evtTitle.trim(),
                      subtitle: evtSubtitle.trim(),
                      badge: evtBadge.trim() || 'Event',
                      endsAtLabel: evtEndsLabel.trim() || 'Limited Time',
                      rewardHighlight: evtReward.trim(),
                      active: existingEvt ? existingEvt.active : true,
                      bannerUrl: cleanBanners[0] || '',
                      bannerUrls: cleanBanners,
                    });
                    setEvtEditingId(null);
                    setEvtTitle('');
                    setEvtSubtitle('');
                    setEvtBadge('Special Event');
                    setEvtEndsLabel('3d 12h');
                    setEvtReward('Bonus Diamonds + Creator Badge');
                    setEvtBannerUrls([]);
                    setEvtBannerUrlInput('');
                  },
                  evtEditingId
                    ? `Updated HIRAYA Event "${evtTitle}".`
                    : `Created HIRAYA Event "${evtTitle}".`,
                  evtEditingId ? 'update_event' : 'create_event'
                );
              }}
              className="lg:col-span-5 tno-card-owner-glow p-5 space-y-3"
            >
              <NeonCorners tone="gold" />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#F4D06F]">
                  {evtEditingId ? 'Edit HIRAYA Event' : 'Create HIRAYA Event'}
                </h2>
                {evtEditingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEvtEditingId(null);
                      setEvtTitle('');
                      setEvtSubtitle('');
                      setEvtBadge('Special Event');
                      setEvtEndsLabel('3d 12h');
                      setEvtReward('Bonus Diamonds + Creator Badge');
                      setEvtBannerUrls([]);
                      setEvtBannerUrlInput('');
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#240B29] border border-[#4C1D95] text-[10px] font-bold text-[#DDD4F0] hover:text-white cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_evt_title"
                required
                value={evtTitle}
                onChange={(e) => setEvtTitle(e.target.value)}
                placeholder="Event Title (e.g., Lucky Star)"
                className="relative z-10 w-full px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
              />
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_evt_subtitle"
                value={evtSubtitle}
                onChange={(e) => setEvtSubtitle(e.target.value)}
                placeholder="Subtitle / Description"
                className="relative z-10 w-full px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
              />
              <div className="relative z-10 grid grid-cols-2 gap-2">
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_evt_badge"
                  value={evtBadge}
                  onChange={(e) => setEvtBadge(e.target.value)}
                  placeholder="Badge"
                  className="px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F4D06F]"
                />
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_evt_ends"
                  value={evtEndsLabel}
                  onChange={(e) => setEvtEndsLabel(e.target.value)}
                  placeholder="Ends in (e.g. 2d 12h)"
                  className="px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
                />
              </div>
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_evt_reward"
                value={evtReward}
                onChange={(e) => setEvtReward(e.target.value)}
                placeholder="Reward Highlight"
                className="relative z-10 w-full px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
              />

              {/* Multi-Banner Slideshow Uploader */}
              <div className="relative z-10 rounded-xl bg-[#0D0520]/85 border border-[#4C1D95]/75 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F4D06F]">
                    <ImageIcon size={13} />
                    Live Mini-Banner Slideshow ({evtBannerUrls.length}/8)
                  </span>
                  <input
                    ref={evtFileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files ?? []);
                      e.target.value = '';
                      if (files.length === 0) return;
                      setUploadingEvtBanner(true);
                      setErrorMsg(null);
                      try {
                        const uploaded: string[] = [];
                        for (const file of files.slice(0, 8 - evtBannerUrls.length)) {
                          const url = await uploadEventBannerPhoto(file);
                          uploaded.push(url);
                        }
                        if (uploaded.length > 0) {
                          setEvtBannerUrls((prev) =>
                            Array.from(new Set([...prev, ...uploaded])).slice(0, 8)
                          );
                        }
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Failed to upload banner image.'
                        );
                      } finally {
                        setUploadingEvtBanner(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingEvtBanner || evtBannerUrls.length >= 8}
                    onClick={() => evtFileRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#3A1772] hover:bg-[#4C1D95] text-[10px] font-bold text-[#FFF7D6] cursor-pointer disabled:opacity-50"
                  >
                    {uploadingEvtBanner ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Camera size={11} />
                    )}
                    Upload Images
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="url"
                    {...NO_AUTOFILL_INPUT_PROPS}
                    name="hiraya_evt_banner_url"
                    value={evtBannerUrlInput}
                    onChange={(e) => setEvtBannerUrlInput(e.target.value)}
                    placeholder="Or paste banner image URL..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] rounded-lg bg-[#150833] border border-[#4C1D95]/75 text-[#F7F2FF]"
                  />
                  <button
                    type="button"
                    disabled={!evtBannerUrlInput.trim() || evtBannerUrls.length >= 8}
                    onClick={() => {
                      const next = evtBannerUrlInput.trim();
                      if (!next) return;
                      setEvtBannerUrls((prev) =>
                        Array.from(new Set([...prev, next])).slice(0, 8)
                      );
                      setEvtBannerUrlInput('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#4C1D95] text-[10px] font-bold text-white hover:bg-[#5B21B6] cursor-pointer disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>

                {/* Quick sample HIRAYA banners */}
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[9.5px] text-[#A78BFA] mr-1">Sample:</span>
                  {[
                    { label: 'Gala', url: '/assets/optimized/hiraya-hero-banner-v2.webp' },
                    { label: 'PK Arena', url: '/assets/optimized/hiraya-hero-banner-slide2.webp' },
                    { label: 'Crown', url: '/assets/optimized/hiraya-hero-banner-slide3.webp' },
                    { label: 'Rising', url: '/assets/optimized/hiraya-hero-banner-slide4.webp' },
                  ].map((sample) => {
                    const alreadyAdded = evtBannerUrls.includes(sample.url);
                    return (
                      <button
                        key={sample.url}
                        type="button"
                        disabled={alreadyAdded || evtBannerUrls.length >= 8}
                        onClick={() =>
                          setEvtBannerUrls((prev) =>
                            Array.from(new Set([...prev, sample.url])).slice(0, 8)
                          )
                        }
                        className="px-2 py-0.5 rounded-full bg-[#1C0A3D] border border-[#6D28D9]/50 text-[9.5px] font-semibold text-[#E9D5FF] hover:border-[#F4D06F] cursor-pointer disabled:opacity-40"
                      >
                        + {sample.label}
                      </button>
                    );
                  })}
                </div>

                {evtBannerUrls.length > 0 && (
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    {evtBannerUrls.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative group rounded-lg overflow-hidden aspect-[16/10] bg-[#160634] border border-[#6D28D9]/60"
                      >
                        <button
                          type="button"
                          title="Set as primary cover"
                          onClick={() => {
                            if (idx === 0) return;
                            setEvtBannerUrls((prev) => [
                              prev[idx],
                              ...prev.filter((_, i) => i !== idx),
                            ]);
                          }}
                          className="w-full h-full block cursor-pointer"
                        >
                          <img
                            src={url}
                            alt={`Banner ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                        {idx === 0 && (
                          <span className="pointer-events-none absolute bottom-0.5 left-0.5 px-1 rounded bg-black/75 text-[8px] font-bold text-[#F4D06F]">
                            Cover
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label="Remove banner"
                          onClick={() =>
                            setEvtBannerUrls((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer hover:bg-[#EF4444]"
                        >
                          <X size={9} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[10px] text-[#A78BFA] leading-snug">
                  Added banners appear as a borderless mini-slideshow above the Gift button in all active Live Rooms.
                </p>
              </div>

              <button
                type="submit"
                disabled={busyId === 'save_event' || uploadingEvtBanner}
                className="relative z-10 w-full hiraya-btn-gold py-2.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {evtEditingId ? 'Update Event' : 'Publish Event'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-xs font-bold text-[#DDD4F0]">
                  Active &amp; Scheduled Events ({events.length})
                </span>
                <button
                  type="button"
                  disabled={busyId === 'seed_events'}
                  onClick={() =>
                    runAction(
                      'seed_events',
                      async () => {
                        for (const sample of DEFAULT_EVENTS) {
                          await adminSaveEvent(sample);
                        }
                      },
                      'Loaded HIRAYA sample events with slideshow banners.',
                      'seed_sample_events'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2B105C] border border-[#A855F7]/50 text-[11px] font-bold text-[#F4D06F] hover:bg-[#3B177C] cursor-pointer disabled:opacity-50"
                >
                  <Sparkles size={12} />
                  Load Sample Events
                </button>
              </div>

              {events.map((ev) => {
                const evBanners = Array.from(
                  new Set([
                    ...(ev.bannerUrls ?? []),
                    ...(ev.bannerUrl ? [ev.bannerUrl] : []),
                  ].filter(Boolean))
                );
                return (
                  <div
                    key={ev.id}
                    className="tno-card-role-frame p-3.5 flex items-center justify-between gap-3"
                  >
                    <NeonCorners tone="crimson" />
                    <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-20 h-12 rounded-lg overflow-hidden bg-[#13052E] border border-[#4C1D95]/60 shrink-0 flex items-center justify-center relative">
                        {evBanners[0] ? (
                          <img
                            src={evBanners[0]}
                            alt={ev.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon size={16} className="text-[#7C3AED]" />
                        )}
                        {evBanners.length > 1 && (
                          <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-[8.5px] font-extrabold text-[#F4D06F] tabular-nums">
                            {evBanners.length}x
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#FFF7D6] truncate">
                          {ev.title}{' '}
                          <span className="text-[10px] text-[#F4D06F]">
                            · {ev.badge} ({ev.endsAtLabel})
                          </span>
                        </p>
                        <p className="text-xs text-[#C4B5FD] truncate">{ev.subtitle}</p>
                        <p className="text-[11px] text-[#34D399] truncate">
                          {ev.rewardHighlight}
                        </p>
                      </div>
                    </div>
                    <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `toggle_${ev.id}`,
                            () => adminSaveEvent({ ...ev, active: !ev.active }),
                            `${ev.active ? 'Paused' : 'Activated'} event "${ev.title}".`,
                            'toggle_event'
                          )
                        }
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer ${
                          ev.active
                            ? 'bg-[#064E3B]/70 border-[#34D399]/50 text-[#6EE7B7]'
                            : 'bg-[#1F1235] border-[#6D28D9]/50 text-[#A78BFA]'
                        }`}
                      >
                        {ev.active ? 'Live' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        title="Edit event"
                        onClick={() => {
                          setEvtEditingId(ev.id);
                          setEvtTitle(ev.title);
                          setEvtSubtitle(ev.subtitle);
                          setEvtBadge(ev.badge);
                          setEvtEndsLabel(ev.endsAtLabel);
                          setEvtReward(ev.rewardHighlight);
                          setEvtBannerUrls(evBanners);
                        }}
                        className="p-2 rounded-full bg-[#240B52] border border-[#7C3AED]/45 text-[#DDD4F0] hover:text-[#F4D06F] cursor-pointer"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        title="Delete event"
                        onClick={() =>
                          runAction(
                            ev.id,
                            () => adminDeleteEvent(ev.id),
                            `Deleted event "${ev.title}".`,
                            'delete_event'
                          )
                        }
                        className="p-2 rounded-full bg-[#240B29] border border-[#EF4444]/40 text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          </div>
        )}

        {/* TAB 6: EDITABLE OWNER & FAMILY ROLES (Preserved) */}
        {tab === 'roles' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#DDD4F0]">
                Manage HIRAYA Leadership &amp; Official Family Roles showcase cards.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const defaultRole: ShowcaseFamilyRole = 'Bigo Host';
                    setEditingLeaderId(undefined);
                    setLeaderName('');
                    setLeaderRole(defaultRole);
                    setLeaderSpecialty('');
                    setLeaderBigoId('');
                    setLeaderBio('');
                    setLeaderAvatarUrl('/hiraya-emblem.svg');
                    setLeaderSortOrder(getSuggestedOrderForRole(defaultRole));
                    setLeaderFormOpen(true);
                    setErrorMsg(null);
                  }}
                  className="tno-nav-active inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold text-white cursor-pointer"
                >
                  <Plus size={12} />
                  <span>Add Leader / Host</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      'reset-roster',
                      () => adminResetLeadershipRoster(),
                      'Restored default leadership roster.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#190B36] border border-[#F4D06F]/40 text-xs font-semibold text-[#F4D06F] cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>Reset Defaults</span>
                </button>
              </div>
            </div>

            {leaderFormOpen && (
              <form
                autoComplete="off"
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  setSavingLeader(true);
                  setErrorMsg(null);
                  setFeedback(null);
                  try {
                    await adminSaveLeadershipMember({
                      id: editingLeaderId,
                      name: leaderName,
                      role: leaderRole,
                      specialty: leaderSpecialty,
                      bigoId: leaderBigoId,
                      bio: leaderBio,
                      avatarUrl: leaderAvatarUrl,
                      sortOrder: leaderSortOrder,
                    });
                    setFeedback(
                      editingLeaderId
                        ? `Updated "${leaderName}".`
                        : `Added "${leaderName}".`
                    );
                    setLeaderFormOpen(false);
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error
                        ? err.message
                        : 'Failed to save role card.'
                    );
                  } finally {
                    setSavingLeader(false);
                  }
                }}
                className="tno-card-owner-glow p-5 space-y-4"
              >
                <NeonCorners tone="gold" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#F4D06F]">
                    {editingLeaderId ? `Edit: ${leaderName}` : 'Add Role Card'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setLeaderFormOpen(false)}
                    className="p-1 text-[#B8A7D9] hover:text-white cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="relative z-10 flex flex-col sm:flex-row items-center gap-4">
                  <div className="flex flex-col items-center gap-2 shrink-0">
                    <img
                      src={
                        leaderAvatarUrl ||
                        '/hiraya-emblem.svg'
                      }
                      alt={leaderName || 'Preview'}
                      className="w-24 h-24 rounded-2xl object-cover border border-[#F4D06F]/60 bg-[#090318]"
                    />
                    <button
                      type="button"
                      disabled={uploadingLeaderPhoto}
                      onClick={() => leaderPhotoRef.current?.click()}
                      className="tno-btn-gold-outline inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                    >
                      {uploadingLeaderPhoto ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <Camera size={11} />
                      )}
                      <span>Upload Photo</span>
                    </button>
                    <input
                      ref={leaderPhotoRef}
                      type="file"
                      accept="image/*"
                      onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingLeaderPhoto(true);
                        setErrorMsg(null);
                        try {
                          const dataUrl = await uploadRosterPhoto(file);
                          setLeaderAvatarUrl(dataUrl);
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error
                              ? err.message
                              : 'Unable to process photo.'
                          );
                        } finally {
                          setUploadingLeaderPhoto(false);
                        }
                      }}
                      className="hidden"
                    />
                  </div>

                  <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#DDD4F0] mb-1">
                        Display Name *
                      </label>
                      <input
                        {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                        name="hiraya_leader_name"
                        required
                        maxLength={80}
                        value={leaderName}
                        onChange={(e) => setLeaderName(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#F4D06F]/40 text-[#F7F2FF]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#DDD4F0] mb-1">
                        Role *
                      </label>
                      <select
                        value={leaderRole}
                        onChange={(e) => {
                          const nextRole = e.target.value as ShowcaseFamilyRole;
                          setLeaderRole(nextRole);
                          if (!editingLeaderId) {
                            setLeaderSortOrder(getSuggestedOrderForRole(nextRole));
                          }
                        }}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#F4D06F]/40 text-[#F4D06F]"
                      >
                        {SHOWCASE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#DDD4F0] mb-1">
                        Specialty / Title
                      </label>
                      <input
                        {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                        name="hiraya_leader_specialty"
                        maxLength={120}
                        value={leaderSpecialty}
                        onChange={(e) => setLeaderSpecialty(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#F4D06F]/40 text-[#F7F2FF]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-bold uppercase text-[#DDD4F0] mb-1">
                          User ID (Numeric)
                        </label>
                        <input
                          {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          name="hiraya_leader_bigo"
                          maxLength={16}
                          value={leaderBigoId}
                          onChange={(e) =>
                            setLeaderBigoId(e.target.value.replace(/\D/g, ''))
                          }
                          className="w-full px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#F4D06F]/40 text-[#F4D06F] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#DDD4F0] mb-1">
                          Order
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={leaderSortOrder}
                          onChange={(e) =>
                            setLeaderSortOrder(Number(e.target.value) || 0)
                          }
                          className="w-full px-2.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#F4D06F]/40 text-[#F7F2FF]"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-[#DDD4F0] mb-1">
                        Short Bio
                      </label>
                      <textarea
                        {...NO_AUTOFILL_INPUT_PROPS}
                        rows={2}
                        maxLength={600}
                        value={leaderBio}
                        onChange={(e) => setLeaderBio(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#F4D06F]/40 text-[#F7F2FF]"
                      />
                    </div>
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setLeaderFormOpen(false)}
                    className="px-4 py-2 rounded-full bg-[#190B36] text-xs text-[#DDD4F0] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingLeader || uploadingLeaderPhoto}
                    className="hiraya-btn-gold inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {savingLeader ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Check size={13} />
                    )}
                    <span>{editingLeaderId ? 'Save Changes' : 'Add to Showcase'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {sortedLeadershipRoster.map((entry) => (
                <div
                  key={entry.id}
                  className="tno-card-role-frame p-3 flex items-center justify-between gap-2.5"
                >
                  <NeonCorners
                    tone={entry.role === 'Owner' ? 'gold' : 'crimson'}
                  />
                  <div className="relative z-10 flex items-center gap-3 min-w-0">
                    <img
                      src={
                        entry.avatarUrl ||
                        '/hiraya-emblem.svg'
                      }
                      alt={entry.name}
                      className="w-12 h-12 rounded-xl object-cover border border-[#F4D06F]/50 shrink-0"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#F7F2FF] truncate">
                          {entry.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#24104A] border border-[#F4D06F]/40 text-[10px] font-bold text-[#F4D06F]">
                          {entry.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#B8A7D9] truncate">
                        {entry.specialty || entry.bio}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLeaderId(entry.id);
                        setLeaderName(entry.name);
                        setLeaderRole(entry.role);
                        setLeaderSpecialty(entry.specialty);
                        setLeaderBigoId(entry.bigoId);
                        setLeaderBio(entry.bio);
                        setLeaderAvatarUrl(entry.avatarUrl);
                        setLeaderSortOrder(entry.sortOrder);
                        setLeaderFormOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#190B36] border border-[#F4D06F]/40 text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                    >
                      <Edit3 size={11} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() =>
                        runAction(
                          entry.id,
                          () => adminDeleteLeadershipMember(entry.id),
                          `Removed "${entry.name}".`
                        )
                      }
                      className="p-1.5 rounded-full bg-[#240B29] border border-[#EF4444]/40 text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 7: ANNOUNCEMENTS */}
        {tab === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreateAnnouncement}
              autoComplete="off"
              className="lg:col-span-5 tno-card-owner-glow p-5 space-y-3.5"
            >
              <NeonCorners tone="gold" />
              <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F]">
                Publish HIRAYA Announcement
              </h2>

              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_ann_title"
                required
                maxLength={140}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement Title"
                className="relative z-10 w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#F4D06F]/35 text-[#F7F2FF]"
              />

              <select
                value={annCategory}
                onChange={(e) =>
                  setAnnCategory(e.target.value as AnnouncementCategory)
                }
                className="relative z-10 w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#F4D06F]/35 text-[#F4D06F]"
              >
                <option value="general">General</option>
                <option value="urgent">Urgent</option>
                <option value="event">Event</option>
                <option value="policy">Policy</option>
              </select>

              <textarea
                {...NO_AUTOFILL_INPUT_PROPS}
                required
                rows={4}
                maxLength={4000}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Write the official HIRAYA community notice..."
                className="relative z-10 w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#F4D06F]/35 text-[#F7F2FF]"
              />

              <div className="relative z-10 flex flex-wrap gap-3 text-xs text-[#DDD4F0]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                  />
                  <span>Pin to top</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annNotifyAll}
                    onChange={(e) => setAnnNotifyAll(e.target.checked)}
                  />
                  <span>Notify approved members</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={postingAnn}
                className="relative z-10 w-full hiraya-btn-gold py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {postingAnn && <Loader2 size={13} className="animate-spin" />}
                <span>Publish Announcement</span>
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {announcements.map((ann) => (
                <div key={ann.id} className="tno-card-role-frame p-4 space-y-2">
                  <NeonCorners tone="crimson" />
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#1C0B3B] border border-[#F4D06F]/35 text-[10px] font-bold uppercase text-[#F4D06F]">
                        {ann.category}
                      </span>
                      {ann.pinned && (
                        <span className="text-[10px] font-bold text-[#F4D06F] flex items-center gap-1">
                          <Pin size={10} /> Pinned
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            ann.id,
                            () =>
                              updateAnnouncement(ann.id, {
                                title: ann.title,
                                body: ann.body,
                                category: ann.category,
                                pinned: !ann.pinned,
                              }),
                            ann.pinned
                              ? 'Unpinned announcement.'
                              : 'Pinned announcement.'
                          )
                        }
                        className="text-xs text-[#F4D06F] hover:underline cursor-pointer"
                      >
                        {ann.pinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            ann.id,
                            () => deleteAnnouncement(ann.id),
                            'Announcement deleted.'
                          )
                        }
                        className="text-[#FCA5A5] hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <h3 className="relative z-10 text-sm font-bold text-[#F7F2FF]">
                    {ann.title}
                  </h3>
                  <p className="relative z-10 text-xs text-[#DDD4F0] whitespace-pre-wrap">
                    {ann.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 8: GROUP CHAT MODERATION */}
        {tab === 'chat' && (
          <div className="space-y-2.5">
            {groupMessages
              .slice()
              .reverse()
              .map((msg) => (
                <div
                  key={msg.id}
                  className="tno-card-role-frame p-3.5 flex items-center justify-between gap-3"
                >
                  <NeonCorners tone="crimson" />
                  <div className="relative z-10 min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-[#F4D06F]">
                      {msg.senderDisplayName}{' '}
                      <span className="font-normal text-[#B8A7D9]">
                        (@{msg.senderUsername} · {msg.senderRole})
                      </span>
                    </p>
                    <p className="text-xs text-[#DDD4F0] break-words">
                      {msg.isDeleted ? '[Message removed]' : msg.text || '[Photo/Video]'}
                    </p>
                  </div>
                  {!msg.isDeleted && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          msg.id,
                          () => softDeleteGroupMessage(msg.id),
                          'Removed group chat message.',
                          'delete_group_msg'
                        )
                      }
                      className="relative z-10 px-3 py-1.5 rounded-full bg-[#240B29] border border-[#EF4444]/40 text-[11px] font-semibold text-[#FCA5A5] shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
          </div>
        )}

        {/* TAB 9: PLATFORM SETTINGS */}
        {tab === 'settings' && (
          <div className="tno-card-owner-glow p-5 space-y-4">
            <NeonCorners tone="gold" />
            <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F]">
              Global HIRAYA Platform Configuration
            </h2>
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={liveBannerEnabled}
                  onChange={(e) => setLiveBannerEnabled(e.target.checked)}
                />
                <span>Show Live Sliding Banner</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfgMaintenance}
                  onChange={(e) => setCfgMaintenance(e.target.checked)}
                />
                <span>Maintenance Notice Banner</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfgRegistrations}
                  onChange={(e) => setCfgRegistrations(e.target.checked)}
                />
                <span>Allow New Registrations</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfgStrictMod}
                  onChange={(e) => setCfgStrictMod(e.target.checked)}
                />
                <span>Gemini Explicit Filter Active</span>
              </label>
            </div>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                  Global Broadcast Banner Text
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_cfg_banner"
                  maxLength={180}
                  value={cfgBanner}
                  onChange={(e) => setCfgBanner(e.target.value)}
                  placeholder="Optional HIRAYA live broadcast banner..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                  Creator Gift Share (%)
                </label>
                <input
                  type="number"
                  min={50}
                  max={90}
                  value={cfgSharePercent}
                  onChange={(e) => setCfgSharePercent(Number(e.target.value) || 70)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F4D06F]"
                />
              </div>
            </div>

            <div className="relative z-10 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  runAction(
                    'platform_settings',
                    () =>
                      adminSavePlatformSettings({
                        maintenanceMode: cfgMaintenance,
                        allowNewRegistrations: cfgRegistrations,
                        strictMediaModeration: cfgStrictMod,
                        broadcastBannerText: cfgBanner.trim(),
                        creatorSharePercent: cfgSharePercent,
                        liveBannerEnabled,
                        liveBannerUrls,
                      }),
                    'Saved HIRAYA platform settings.',
                    'save_platform_settings'
                  )
                }
                className="hiraya-btn-gold px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
              >
                Save Platform Settings
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
