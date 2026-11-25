import { memo } from 'react';
import {
  Bell,
  Camera,
  Clock,
  Crown,
  Lock,
  LogIn,
  MailCheck,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Pin,
  Radio,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Announcement,
  Conversation,
  GroupMessage,
  MemberDirectoryProfile,
  NotificationItem,
  UserAccount,
} from '../types/community';
import type { AuthModalTab } from './AuthModal';
import { NeonCorners } from './NeonCorners';

export type HubTargetSection =
  | 'hub'
  | 'live'
  | 'media'
  | 'chat'
  | 'messages'
  | 'members'
  | 'profile'
  | 'settings'
  | 'admin';

interface CommunityHubSectionProps {
  myAccount: UserAccount | null;
  emailVerified: boolean;
  isAdmin: boolean;
  members: MemberDirectoryProfile[];
  announcements: Announcement[];
  groupMessages: GroupMessage[];
  conversations: Conversation[];
  notifications: NotificationItem[];
  onOpenAuth: (tab: AuthModalTab) => void;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onNavigate: (section: HubTargetSection) => void;
  onOpenConversation: (conversationId: string) => void;
  onOpenMemberProfile: (member: MemberDirectoryProfile) => void;
}

export const CommunityHubSection = memo(function CommunityHubSection({
  myAccount,
  emailVerified,
  isAdmin,
  members,
  announcements,
  groupMessages,
  conversations,
  notifications,
  onOpenAuth,
  onResendVerification,
  onRefreshVerification,
  onNavigate,
  onOpenConversation,
  onOpenMemberProfile,
}: CommunityHubSectionProps) {
  const isApproved = Boolean(
    myAccount && (myAccount.accountStatus === 'approved' || isAdmin)
  );
  const onlineMembers = members.filter((m) => m.isOnline);
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const unreadDmCount = conversations.reduce(
    (sum, c) => sum + (myAccount ? c.unreadCounts?.[myAccount.uid] ?? 0 : 0),
    0
  );
  const latestChat = groupMessages.slice(-4).reverse();

  return (
    <section id="community-hub" className="py-4 sm:py-6">
      <div className="max-w-[1100px] mx-auto px-3 sm:px-5 space-y-4">
        {/* Welcome / Status Header */}
        <div className="tno-card-owner-glow p-4 sm:p-5">
          <NeonCorners tone="gold" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div className="space-y-1.5 max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C4B5FD]">
                <Crown size={12} className="text-[#F4D06F]" aria-hidden="true" />
                <span>HIRAYA Community Hub</span>
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight tno-gold-shimmer">
                {myAccount
                  ? `Welcome back, ${myAccount.displayName}`
                  : 'HIRAYA Social & Livestreaming Hub'}
              </h1>
              <p className="text-xs text-[#DDD3F3] leading-relaxed">
                {myAccount
                  ? `@${myAccount.username} · ID: ${myAccount.bigoId} · Role: ${myAccount.familyRole}`
                  : 'Connect with verified HIRAYA creators and members, join Live & Voice rooms, message friends, and explore community highlights.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {isApproved ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('live')}
                    className="tno-nav-active inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold text-white cursor-pointer"
                  >
                    <Radio size={13} />
                    <span>Live Rooms</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('media')}
                    className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold text-[#FCD34D] cursor-pointer"
                  >
                    <Camera size={13} />
                    <span>Media Feed</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('chat')}
                    className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold text-[#FCD34D] cursor-pointer"
                  >
                    <MessageCircle size={13} />
                    <span>Group Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('messages')}
                    className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold text-[#FCD34D] cursor-pointer"
                  >
                    <MessageSquare size={13} />
                    <span>
                      Direct Messages{unreadDmCount > 0 ? ` (${unreadDmCount})` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('profile')}
                    className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold text-[#FFF6D6] cursor-pointer"
                  >
                    <UserCheck size={13} />
                    <span>My Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('settings')}
                    className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold text-[#DFD2C8] cursor-pointer"
                  >
                    <Settings size={13} />
                    <span>Settings</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full bg-[#240A0E] border border-[#FCD34D]/60 text-[11px] font-semibold text-[#FCD34D] hover:bg-[#340E14] cursor-pointer"
                    >
                      <ShieldCheck size={13} />
                      <span>Admin Dashboard</span>
                    </button>
                  )}
                </>
              ) : !myAccount ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="tno-nav-active inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white cursor-pointer"
                  >
                    <LogIn size={13} />
                    <span>Member Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-[#FCD34D] cursor-pointer"
                  >
                    <UserPlus size={13} />
                    <span>Create HIRAYA Account</span>
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Account Verification / Pending / Rejected / Suspended Gate Banner */}
        {myAccount && !emailVerified && (
          <div className="tno-rules-banner-frame p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <NeonCorners tone="gold" />
            <div className="relative z-10 flex items-start gap-2.5">
              <MailCheck size={16} className="text-[#FCD34D] shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-xs">
                <p className="font-bold text-[#FCD34D]">
                  Email Verification Recommended
                </p>
                <p className="text-[#DDD3F3]">
                  We sent a verification link to <strong>{myAccount.email}</strong>.
                  Verify your email to keep your HIRAYA account secure and recoverable.
                </p>
              </div>
            </div>
            <div className="relative z-10 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onResendVerification}
                className="tno-btn-gold-outline px-3 py-1.5 min-h-[36px] rounded-full text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
              >
                Resend Link
              </button>
              <button
                type="button"
                onClick={onRefreshVerification}
                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-full bg-[#180A36] border border-[#D4AF37]/40 text-[11px] font-semibold text-[#F8F5FF] cursor-pointer"
              >
                <RefreshCw size={11} />
                <span>Refresh Status</span>
              </button>
            </div>
          </div>
        )}

        {myAccount && !isApproved && (
          <div className="tno-card-role-frame p-4 space-y-2.5">
            <NeonCorners tone="crimson" />
            <div className="relative z-10 flex items-start gap-3">
              {myAccount.accountStatus === 'pending' ? (
                <Clock size={20} className="text-[#F4D06F] shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert
                  size={20}
                  className="text-[#EF4444] shrink-0 mt-0.5"
                />
              )}
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-[#F4D06F]">
                  {myAccount.accountStatus === 'pending'
                    ? 'Account Pending Administrator Approval'
                    : myAccount.accountStatus === 'rejected'
                    ? 'Registration Not Approved'
                    : 'Account Temporarily Suspended'}
                </h2>
                <p className="text-xs text-[#C4B5FD] leading-relaxed">
                  {myAccount.accountStatus === 'pending'
                    ? `Your account (@${myAccount.username}, ID: ${myAccount.bigoId}) is saved in HIRAYA records and awaiting review by an Administrator.`
                    : myAccount.accountStatus === 'rejected'
                    ? 'Your registration was declined by an administrator. Please reach out directly to HIRAYA leadership if you believe this was an error.'
                    : 'Your community access is currently suspended. Contact HIRAYA leadership or submit an appeal in Settings.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {!myAccount && (
          <div className="tno-card-role-frame p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <NeonCorners tone="crimson" />
            <div className="relative z-10 flex items-start gap-2.5">
              <Lock size={18} className="text-[#F4D06F] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-[#F8F5FF]">
                  Protected Community Features
                </h2>
                <p className="text-xs text-[#C4B5FD]">
                  Sign in or create a HIRAYA account to access Group Chat, Private Messages, Live Rooms, Virtual Gifts, and Full Profiles.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="relative z-10 tno-btn-gold-outline px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold text-[#F4D06F] shrink-0 cursor-pointer"
            >
              Join HIRAYA
            </button>
          </div>
        )}

        {/* Approved Community Dashboard Content */}
        {isApproved && (
          <>
            {/* KPI Summary Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onNavigate('members')}
                className="tno-card-role-frame p-3 text-left space-y-1 hover:-translate-y-0.5 cursor-pointer"
              >
                <NeonCorners tone="gold" />
                <div className="relative z-10 flex items-center justify-between text-[#FCD34D]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider">
                    Registered Members
                  </span>
                  <Users size={14} />
                </div>
                <p className="relative z-10 text-xl font-extrabold text-[#F8F5FF] tabular-nums">
                  {members.length}
                </p>
                <p className="relative z-10 text-[10px] text-[#B9A9DA]">
                  Active HIRAYA accounts
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('members')}
                className="tno-card-role-frame p-3 text-left space-y-1 hover:-translate-y-0.5 cursor-pointer"
              >
                <NeonCorners tone="crimson" />
                <div className="relative z-10 flex items-center justify-between text-[#34D399]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider">
                    Online Now
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                </div>
                <p className="relative z-10 text-xl font-extrabold text-[#F7EFE6] tabular-nums">
                  {onlineMembers.length}
                </p>
                <p className="relative z-10 text-[10px] text-[#B8A9A3]">
                  Active members online right now
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="tno-card-role-frame p-3 text-left space-y-1 hover:-translate-y-0.5 cursor-pointer"
              >
                <NeonCorners tone="crimson" />
                <div className="relative z-10 flex items-center justify-between text-[#EF4444]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider">
                    Group Chat
                  </span>
                  <MessageCircle size={14} />
                </div>
                <p className="relative z-10 text-xl font-extrabold text-[#F7EFE6] tabular-nums">
                  {groupMessages.length}
                </p>
                <p className="relative z-10 text-[10px] text-[#B8A9A3]">
                  Recent messages loaded
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('messages')}
                className="tno-card-role-frame p-3 text-left space-y-1 hover:-translate-y-0.5 cursor-pointer"
              >
                <NeonCorners tone="gold" />
                <div className="relative z-10 flex items-center justify-between text-[#FCD34D]">
                  <span className="text-[10px] font-semibold uppercase tracking-wider">
                    Unread Alerts &amp; DMs
                  </span>
                  <Bell size={14} />
                </div>
                <p className="relative z-10 text-xl font-extrabold text-[#F7EFE6] tabular-nums">
                  {unreadDmCount + unreadNotifCount}
                </p>
                <p className="relative z-10 text-[10px] text-[#B8A9A3]">
                  {unreadDmCount} DMs · {unreadNotifCount} notifications
                </p>
              </button>
            </div>

            {/* 3-Column Hub Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
              {/* Official Announcements */}
              <div className="lg:col-span-5 tno-card-role-frame p-3.5 sm:p-4 space-y-3">
                <NeonCorners tone="gold" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Megaphone size={16} className="text-[#FCD34D]" />
                    <h2 className="text-sm sm:text-base font-bold text-[#FCD34D]">
                      Recent Announcements
                    </h2>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="text-[11px] font-semibold text-[#F87171] hover:underline cursor-pointer"
                    >
                      Post New
                    </button>
                  )}
                </div>

                <div className="relative z-10 space-y-2.5">
                  {announcements.length > 0 ? (
                    announcements.slice(0, 4).map((ann) => (
                      <div
                        key={ann.id}
                        className="p-3 rounded-xl bg-[#0D0507] border border-[#3B191E] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#FCD34D]">
                            {ann.pinned && <Pin size={10} />}
                            {ann.category}
                          </span>
                          {ann.createdAt && (
                            <span className="text-[10px] text-[#8E7A73]">
                              {ann.createdAt.toDate().toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-[#F7EFE6]">
                          {ann.title}
                        </p>
                        <p className="text-[11px] text-[#CFC2BA] line-clamp-2 leading-relaxed">
                          {ann.body}
                        </p>
                        <p className="text-[10px] text-[#A38E87]">
                          By {ann.authorName} ({ann.authorRole})
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[#98827B] py-4 text-center">
                      No family announcements posted yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Latest Group Chat Activity */}
              <div className="lg:col-span-4 tno-card-role-frame p-4 sm:p-5 space-y-3.5">
                <NeonCorners tone="crimson" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageCircle size={16} className="text-[#EF4444]" />
                    <h2 className="text-sm sm:text-base font-bold text-[#F7EFE6]">
                      Latest Group Chat
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('chat')}
                    className="text-[11px] font-semibold text-[#FCD34D] hover:underline cursor-pointer"
                  >
                    Join Chat
                  </button>
                </div>

                <div className="relative z-10 space-y-2.5">
                  {latestChat.length > 0 ? (
                    latestChat.map((msg) => (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => onNavigate('chat')}
                        className="w-full text-left p-2.5 rounded-xl bg-[#0D0507] border border-[#3B191E] hover:border-[#D4AF37]/45 space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#FCD34D] truncate">
                            {msg.senderDisplayName}
                          </span>
                          <span className="text-[10px] text-[#8E7A73] shrink-0">
                            {msg.senderRole}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#DFD2C8] line-clamp-2">
                          {msg.isDeleted
                            ? '[Message removed]'
                            : msg.text ||
                              (msg.videoUrl
                                ? '[Video attachment]'
                                : '[Photo attachment]')}
                        </p>
                      </button>
                    ))
                  ) : (
                    <p className="text-xs text-[#9E8EC4] py-4 text-center">
                      Group chat is ready. Say hello to HIRAYA!
                    </p>
                  )}
                </div>
              </div>

              {/* Recent DMs & Online Members */}
              <div className="lg:col-span-3 space-y-4">
                <div className="tno-card-role-frame p-4 space-y-3">
                  <NeonCorners tone="gold" />
                  <div className="relative z-10 flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#FCD34D]">
                      Recent DMs
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('messages')}
                      className="text-[11px] text-[#F87171] hover:underline cursor-pointer"
                    >
                      Inbox
                    </button>
                  </div>
                  <div className="relative z-10 space-y-2">
                    {conversations.length > 0 ? (
                      conversations.slice(0, 3).map((conv) => {
                        const otherUid =
                          conv.participantUids.find(
                            (u) => u !== myAccount?.uid
                          ) ?? '';
                        const other = conv.participantProfiles?.[otherUid];
                        const unread = myAccount
                          ? conv.unreadCounts?.[myAccount.uid] ?? 0
                          : 0;
                        return (
                          <button
                            key={conv.id}
                            type="button"
                            onClick={() => onOpenConversation(conv.id)}
                            className="w-full text-left p-2 rounded-xl bg-[#0D0507] border border-[#3B191E] hover:border-[#D4AF37]/45 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F8F5FF] truncate">
                                {other?.displayName ?? 'HIRAYA Member'}
                              </p>
                              <p className="text-[10px] text-[#A393C8] truncate">
                                {conv.lastMessage || 'Open conversation'}
                              </p>
                            </div>
                            {unread > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-[#DC2626] text-[10px] font-bold text-white shrink-0">
                                {unread}
                              </span>
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <p className="text-[11px] text-[#98827B]">
                        No private conversations yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="tno-card-role-frame p-4 space-y-3">
                  <NeonCorners tone="crimson" />
                  <div className="relative z-10 flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#FCD34D]">
                      Online Members
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('members')}
                      className="text-[11px] text-[#F87171] hover:underline cursor-pointer"
                    >
                      Directory
                    </button>
                  </div>
                  <div className="relative z-10 space-y-2">
                    {onlineMembers.length > 0 ? (
                      onlineMembers.slice(0, 4).map((m) => (
                        <button
                          key={m.uid}
                          type="button"
                          onClick={() => onOpenMemberProfile(m)}
                          className="w-full text-left flex items-center gap-2 p-1.5 rounded-lg hover:bg-[#19080C] cursor-pointer"
                        >
                          <div className="relative shrink-0">
                            <img
                              src={
                                m.profilePicture ||
                                '/hiraya-emblem.svg'
                              }
                              alt={m.displayName}
                              className="w-7 h-7 rounded-full object-cover border border-[#D4AF37]/40"
                            />
                            <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#34D399] border border-[#090406]" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F7EFE6] truncate">
                              {m.displayName}
                            </p>
                            <p className="text-[10px] text-[#A38E87] truncate">
                              {m.familyRole}
                            </p>
                          </div>
                        </button>
                      ))
                    ) : (
                      <p className="text-[11px] text-[#98827B]">
                        Members appear here when active.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
});
