import { memo, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Calendar,
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Film,
  Gem,
  Gift,
  Globe,
  Heart,
  Loader2,
  LogOut,
  MapPin,
  MessageSquare,
  Radio,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  FollowRelation,
  GiftTransaction,
  LiveRoom,
  MediaPost,
  MemberDirectoryProfile,
  RankingBadgeSummary,
  UserAccount,
  VirtualGiftItem,
  WalletAccount,
} from '../types/community';
import {
  submitModerationReport,
  toggleFollowUser,
} from '../services/communityService';
import {
  DEFAULT_VIRTUAL_GIFTS,
  sendVirtualGift,
} from '../services/hirayaEconomyService';
import {
  fetchUserRankingBadges,
  reportVerifiedGiftToRankings,
} from '../services/rankingService';
import type { LightboxImage } from '../utils/lightbox';
import { NeonCorners } from './NeonCorners';
import { BeanIcon } from './live/actual/BeanBadge';

type MyProfileTab = 'posts' | 'live' | 'rooms' | 'gifts';
type MemberModalTab = 'overview' | 'posts' | 'gifts';

export const MyProfileSection = memo(function MyProfileSection({
  myAccount,
  isAdmin = false,
  follows = [],
  mediaPosts = [],
  liveRooms = [],
  giftTransactions = [],
  wallet,
  language = 'en',
  onToggleLanguage,
  canInstall = false,
  onInstallClick,
  onOpenSettings,
  onOpenChat,
  onOpenAdmin,
  onNavigateWallet,
  onNavigateEvents,
  onOpenRoom,
  onSignOut,
  onEnlargeImage,
}: {
  myAccount: UserAccount | null;
  isAdmin?: boolean;
  follows?: FollowRelation[];
  mediaPosts?: MediaPost[];
  liveRooms?: LiveRoom[];
  giftTransactions?: GiftTransaction[];
  wallet?: WalletAccount;
  language?: 'en' | 'tl';
  onToggleLanguage?: () => void;
  canInstall?: boolean;
  onInstallClick?: () => void;
  onOpenSettings: () => void;
  onOpenChat: () => void;
  onOpenAdmin?: () => void;
  onNavigateWallet?: () => void;
  onNavigateEvents?: () => void;
  onOpenRoom?: (roomId: string) => void;
  onSignOut?: () => void;
  onEnlargeImage: (img: LightboxImage) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [activeTab, setActiveTab] = useState<MyProfileTab>('posts');
  const [myRankBadges, setMyRankBadges] = useState<RankingBadgeSummary[]>([]);

  useEffect(() => {
    const uid = myAccount?.uid;
    if (!uid) {
      setMyRankBadges([]);
      return;
    }
    let cancelled = false;
    const loadBadges = () => {
      void fetchUserRankingBadges([uid]).then((res) => {
        if (!cancelled) {
          setMyRankBadges(res[uid] ?? []);
        }
      });
    };
    loadBadges();
    const interval = window.setInterval(loadBadges, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [myAccount?.uid, giftTransactions.length]);

  const stats = useMemo(() => {
    if (!myAccount) {
      return { followers: 0, following: 0, likes: 0 };
    }
    let followers = 0;
    let following = 0;
    for (const f of follows) {
      if (f.targetUid === myAccount.uid) followers += 1;
      if (f.followerUid === myAccount.uid) following += 1;
    }
    const myPostsList = mediaPosts.filter((p) => p.authorUid === myAccount.uid);
    const likes = myPostsList.reduce(
      (sum, p) => sum + Object.keys(p.reactions ?? {}).length,
      0
    );
    return { followers, following, likes };
  }, [myAccount, follows, mediaPosts]);

  const myPosts = useMemo(
    () => (myAccount ? mediaPosts.filter((p) => p.authorUid === myAccount.uid) : []),
    [mediaPosts, myAccount]
  );

  const myRooms = useMemo(
    () => (myAccount ? liveRooms.filter((r) => r.hostUid === myAccount.uid) : []),
    [liveRooms, myAccount]
  );

  const myGiftsReceived = useMemo(
    () =>
      myAccount
        ? giftTransactions.filter((g) => g.receiverUid === myAccount.uid)
        : [],
    [giftTransactions, myAccount]
  );

  if (!myAccount) return null;

  const avatar =
    myAccount.profilePicture || '/hiraya-emblem.svg';
  const vipLevel = myAccount.vipLevel ?? 0;
  const userLevel = myAccount.userLevel ?? 1;

  const copyBigoId = () => {
    navigator.clipboard?.writeText(myAccount.bigoId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const copyUid = () => {
    navigator.clipboard?.writeText(myAccount.uid).catch(() => {});
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1500);
  };

  return (
    <section id="my-profile" className="bg-[#161423] py-4 sm:py-7">
      <div className="max-w-[960px] mx-auto px-3 sm:px-5 space-y-5">
        <div className="rounded-2xl bg-[#221E32] border border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.4)] overflow-hidden">
          {/* Cover Photo */}
          <div className="relative h-40 sm:h-52 bg-[#191627] border-b border-white/10 overflow-hidden">
            {myAccount.coverPhoto ? (
              <button
                type="button"
                onClick={() =>
                  onEnlargeImage({
                    src: myAccount.coverPhoto,
                    title: `${myAccount.displayName} · Cover Photo`,
                    subtitle: `@${myAccount.username}`,
                  })
                }
                className="w-full h-full cursor-zoom-in"
              >
                <img
                  src={myAccount.coverPhoto}
                  alt="Cover"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </button>
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-[#7C3AED] via-[#DB2777] to-[#F59E0B] opacity-85" />
            )}
          </div>

          <div className="relative z-10 px-4 sm:px-7 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14">
              <div className="flex items-end gap-3.5 sm:gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    onEnlargeImage({
                      src: avatar,
                      title: myAccount.displayName,
                      subtitle: `@${myAccount.username} · ID: ${myAccount.bigoId}`,
                    })
                  }
                  className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl p-[2.5px] bg-gradient-to-tr from-[#7C3AED] via-[#EC4899] to-[#F59E0B] shrink-0 cursor-zoom-in shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
                >
                  <img
                    src={avatar}
                    alt={myAccount.displayName}
                    decoding="async"
                    className="w-full h-full rounded-[13px] object-cover bg-[#161423]"
                  />
                  <span className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-[#10B981] border-2 border-[#221E32]" />
                </button>

                <div className="pb-1 space-y-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-extrabold hiraya-brand-gradient-text truncate">
                      {myAccount.displayName}
                    </h1>
                    {myAccount.isVerifiedBadge && (
                      <span
                        title="Verified HIRAYA Member"
                        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[10px] font-bold text-[#7DD3FC]"
                      >
                        <BadgeCheck size={11} /> Verified
                      </span>
                    )}
                    {myAccount.isCreatorBadge && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 text-[10px] font-bold text-[#DDD6FE]">
                        <Sparkles size={10} /> Creator
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                    <span className="font-semibold text-[#B8B2CC]">@{myAccount.username}</span>
                    {myAccount.familyName?.trim() ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 text-[10px] font-bold text-[#FCD34D]">
                        {myAccount.familyName.trim()}
                      </span>
                    ) : myAccount.familyRole !== 'Member' ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 text-[10px] font-bold text-[#FCD34D]">
                        {myAccount.familyRole}
                      </span>
                    ) : null}
                    {vipLevel > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#A78BFA]/35 text-[10px] font-bold text-[#DDD6FE] tabular-nums">
                        VIP {vipLevel}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-[#191627] border border-white/15 text-[10px] font-bold text-[#E2DFF0] tabular-nums">
                      Lv.{userLevel}
                    </span>
                    {myRankBadges.slice(0, 4).map((badge) => (
                      <span
                        key={`${badge.category}_${badge.period}_${badge.periodKey}_${badge.badgeKey}`}
                        title={badge.label}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          badge.rank === 1
                            ? 'bg-amber-400/20 border-amber-300/50 text-amber-200'
                            : badge.rank === 2
                              ? 'bg-slate-200/15 border-slate-300/40 text-slate-200'
                              : 'bg-orange-400/20 border-orange-300/45 text-orange-200'
                        }`}
                      >
                        <Trophy size={10} />
                        <span>{badge.label}</span>
                      </span>
                    ))}
                  </div>

                  {(myAccount.country || myAccount.city) && (
                    <p className="text-[11px] text-[#B8B2CC] flex items-center gap-1">
                      <MapPin size={11} className="text-[#F472B6]" />
                      <span>
                        {[myAccount.country || 'Philippines', myAccount.city]
                          .filter(Boolean)
                          .join(' | ')}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onNavigateWallet && (
                  <button
                    type="button"
                    onClick={onNavigateWallet}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-[#191627] border border-[#38BDF8]/40 text-xs font-bold text-[#7DD3FC] hover:border-[#38BDF8] whitespace-nowrap cursor-pointer tabular-nums"
                  >
                    <Gem size={13} className="text-[#38BDF8]" />
                    <span>{(wallet?.diamondBalance ?? 0).toLocaleString()}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenChat}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-[#191627] border border-white/15 text-xs font-semibold text-[#E2DFF0] hover:border-[#8B5CF6] whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare size={13} />
                  <span>Messages</span>
                </button>
                {onNavigateEvents && (
                  <button
                    type="button"
                    onClick={onNavigateEvents}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-[#191627] border border-white/15 text-xs font-semibold text-[#E2DFF0] hover:border-[#8B5CF6] whitespace-nowrap cursor-pointer"
                  >
                    <Award size={13} className="text-[#FBBF24]" />
                    <span>Events</span>
                  </button>
                )}
                {onToggleLanguage && (
                  <button
                    type="button"
                    onClick={onToggleLanguage}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-[#191627] border border-white/15 text-xs font-semibold text-[#E2DFF0] hover:border-[#8B5CF6] whitespace-nowrap cursor-pointer"
                  >
                    <Globe size={13} className="text-[#A78BFA]" />
                    <span>{language === 'en' ? 'EN' : 'TL'}</span>
                  </button>
                )}
                {canInstall && onInstallClick && (
                  <button
                    type="button"
                    onClick={onInstallClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 text-xs font-bold text-[#FCD34D] whitespace-nowrap cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Install</span>
                  </button>
                )}
                {isAdmin && onOpenAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-[#EC4899]/20 border border-[#EC4899]/40 text-xs font-bold text-[#F9A8D4] whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck size={13} />
                    <span>Admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="bg-gradient-to-r from-[#7C3AED] to-[#EC4899] inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full text-xs font-bold text-white whitespace-nowrap cursor-pointer shadow-sm"
                >
                  <Settings size={13} />
                  <span>Edit Profile</span>
                </button>
                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/25 whitespace-nowrap cursor-pointer"
                  >
                    <LogOut size={13} />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            </div>

            {/* Social Counters Row (Followers · Following · Likes) */}
            <div className="mt-5 grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-[#191627] border border-white/10">
              <div className="text-center">
                <p className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                  {stats.followers.toLocaleString()}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9B95B0]">
                  Followers
                </p>
              </div>
              <div className="text-center border-x border-white/10">
                <p className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                  {stats.following.toLocaleString()}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9B95B0]">
                  Following
                </p>
              </div>
              <div className="text-center">
                <p className="text-base sm:text-lg font-extrabold text-[#FBBF24] tabular-nums">
                  {stats.likes.toLocaleString()}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9B95B0]">
                  Likes
                </p>
              </div>
            </div>

            {/* IDs & Details */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#191627] border border-white/10 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9B95B0]">
                  User ID
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-[#C4B5FD] truncate">
                    {myAccount.bigoId}
                  </span>
                  <button
                    type="button"
                    onClick={copyBigoId}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#221E32] border border-white/15 text-[10px] font-bold text-[#DDD6FE] cursor-pointer"
                  >
                    {copied ? <Check size={10} /> : <Copy size={10} />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#191627] border border-white/10 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9B95B0]">
                  Account UID
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-white truncate">
                    {myAccount.uid}
                  </span>
                  <button
                    type="button"
                    onClick={copyUid}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#221E32] border border-white/15 text-[10px] font-bold text-[#DDD6FE] cursor-pointer"
                  >
                    {copiedUid ? <Check size={10} /> : <Copy size={10} />}
                    <span>{copiedUid ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#191627] border border-white/10 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9B95B0]">
                  Member Since
                </p>
                <p className="text-sm font-semibold text-white flex items-center gap-1.5">
                  <Calendar size={14} className="text-[#FBBF24]" />
                  <span>
                    {myAccount.createdAt
                      ? myAccount.createdAt.toDate().toLocaleDateString()
                      : 'Recently joined'}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-4 p-4 rounded-xl bg-[#191627] border border-white/10 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#C4B5FD]">
                Bio &amp; Creator Stage Intro
              </p>
              <p className="text-xs sm:text-sm text-[#E2DFF0] leading-relaxed whitespace-pre-wrap">
                {myAccount.bio ||
                  'No bio added yet. Open Edit Profile to introduce yourself to the HIRAYA community.'}
              </p>

              {(myAccount.gender ||
                (typeof myAccount.age === 'number' && myAccount.age > 0) ||
                myAccount.height ||
                myAccount.weight ||
                (myAccount.hobbies && myAccount.hobbies.length > 0)) && (
                <div className="pt-2.5 border-t border-white/10 space-y-2">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {myAccount.gender && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#221E32] border border-white/10">
                        <p className="text-[9.5px] uppercase text-[#9B95B0]">Gender</p>
                        <p className="font-bold text-white">{myAccount.gender}</p>
                      </div>
                    )}
                    {typeof myAccount.age === 'number' && myAccount.age > 0 && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#221E32] border border-white/10">
                        <p className="text-[9.5px] uppercase text-[#9B95B0]">Age</p>
                        <p className="font-bold text-white">{myAccount.age} yrs</p>
                      </div>
                    )}
                    {myAccount.height && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#221E32] border border-white/10">
                        <p className="text-[9.5px] uppercase text-[#9B95B0]">Height</p>
                        <p className="font-bold text-white">{myAccount.height}</p>
                      </div>
                    )}
                    {myAccount.weight && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#221E32] border border-white/10">
                        <p className="text-[9.5px] uppercase text-[#9B95B0]">Weight</p>
                        <p className="font-bold text-white">{myAccount.weight}</p>
                      </div>
                    )}
                  </div>
                  {myAccount.hobbies && myAccount.hobbies.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase text-[#9B95B0] mr-1">
                        Hobbies:
                      </span>
                      {myAccount.hobbies.map((hobby) => (
                        <span
                          key={hobby}
                          className="px-2.5 py-0.5 rounded-full bg-[#221E32] border border-white/15 text-[11px] font-semibold text-[#DDD6FE]"
                        >
                          {hobby}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Profile Sub-Tabs (Posts · Live History · Rooms · Gifts) */}
        <div className="rounded-2xl bg-[#221E32] border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.35)] p-4 sm:p-5 space-y-4">
          <div className="relative z-10 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                { id: 'posts', label: `Posts (${myPosts.length})`, icon: Film },
                { id: 'live', label: `Live Rooms (${myRooms.length})`, icon: Radio },
                { id: 'rooms', label: `Creator Stats`, icon: Users },
                { id: 'gifts', label: `Gifts (${myGiftsReceived.length})`, icon: Gift },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full text-xs font-bold whitespace-nowrap active:scale-95 transition-transform duration-75 cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-sm'
                      : 'bg-[#191627] border border-white/10 text-[#B8B2CC] hover:border-[#8B5CF6] hover:text-white'
                  }`}
                >
                  <Icon size={13} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative z-10">
            {activeTab === 'posts' &&
              (myPosts.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {myPosts.map((post) => (
                    <div
                      key={post.id}
                      className="rounded-xl overflow-hidden bg-[#191627] border border-white/10 flex flex-col"
                    >
                      {post.imageUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            onEnlargeImage({
                              src: post.imageUrl,
                              title: myAccount.displayName,
                              subtitle: post.caption || 'HIRAYA Post',
                            })
                          }
                          className="h-32 bg-[#161423] overflow-hidden cursor-zoom-in"
                        >
                          <img
                            src={post.imageUrl}
                            alt={post.caption || 'Post'}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="h-32 p-3 bg-gradient-to-br from-[#28213D] to-[#2B1B36] flex items-center justify-center text-center">
                          <p className="text-xs text-[#E2DFF0] line-clamp-4 font-medium">
                            {post.caption || 'HIRAYA update'}
                          </p>
                        </div>
                      )}
                      <div className="p-2 flex items-center justify-between text-[10px] text-[#B8B2CC] tabular-nums bg-[#221E32]">
                        <span className="truncate flex-1">{post.caption || 'Media'}</span>
                        <span className="inline-flex items-center gap-1 text-[#F472B6] font-bold ml-1.5">
                          <Heart size={10} />
                          {Object.keys(post.reactions ?? {}).length}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#9B95B0] text-center py-6">
                  You haven&apos;t posted in HIRAYA Media yet.
                </p>
              ))}

            {activeTab === 'live' &&
              (myRooms.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {myRooms.map((room) => (
                    <div
                      key={room.id}
                      className="p-3.5 rounded-xl bg-[#191627] border border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          {room.title}
                        </p>
                        <p className="text-[11px] text-[#B8B2CC]">
                          {room.roomType.replace('_', ' ')} ·{' '}
                          <span className="text-[#38BDF8] font-bold tabular-nums">
                            {(room.diamondScore ?? 0).toLocaleString()} 💎
                          </span>
                        </p>
                      </div>
                      {onOpenRoom && (
                        <button
                          type="button"
                          onClick={() => onOpenRoom(room.id)}
                          className="bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer shadow-sm"
                        >
                          Enter Room
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#9B95B0] text-center py-6">
                  No active live rooms under your account right now.
                </p>
              ))}

            {activeTab === 'rooms' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#191627] border border-white/10 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-[#9B95B0]">
                    Earned Beans
                  </p>
                  <p className="text-lg font-extrabold text-[#FBBF24] tabular-nums flex items-center gap-1.5">
                    <BeanIcon size={16} />
                    {(wallet?.earningsDiamonds ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#191627] border border-white/10 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-[#9B95B0]">
                    Wallet Balance
                  </p>
                  <p className="text-lg font-extrabold text-[#C4B5FD] tabular-nums flex items-center gap-1.5">
                    <Gem size={15} className="text-[#38BDF8]" />
                    {(wallet?.diamondBalance ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#191627] border border-white/10 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-[#9B95B0]">
                    Account Standing
                  </p>
                  <p className="text-sm font-bold text-[#34D399] capitalize flex items-center gap-1.5">
                    <ShieldCheck size={15} />
                    {myAccount.accountStatus}
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'gifts' &&
              (myGiftsReceived.length > 0 ? (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {myGiftsReceived.map((g) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-xl bg-[#191627] border border-white/10 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-lg">{g.giftIcon}</span>
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">
                            {g.giftName} from {g.senderName}
                          </p>
                          <p className="text-[10px] text-[#9B95B0]">
                            {g.createdAtIso
                              ? new Date(g.createdAtIso).toLocaleString()
                              : 'Recent'}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 font-bold text-[#FBBF24] tabular-nums shrink-0">
                        <BeanIcon size={12} />
                        +{g.creatorShare} Beans
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#9B95B0] text-center py-6">
                  No virtual gifts received yet. Go Live to shine on HIRAYA!
                </p>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
});

export const MemberProfileModal = memo(function MemberProfileModal({
  member,
  myAccount,
  follows = [],
  mediaPosts = [],
  giftTransactions = [],
  wallet,
  onClose,
  onStartDirectMessage,
  onEnlargeImage,
  onNavigateWallet,
}: {
  member: MemberDirectoryProfile | null;
  myAccount: UserAccount | null;
  follows?: FollowRelation[];
  mediaPosts?: MediaPost[];
  giftTransactions?: GiftTransaction[];
  wallet?: WalletAccount;
  onClose: () => void;
  onStartDirectMessage: (member: MemberDirectoryProfile) => Promise<void>;
  onEnlargeImage: (img: LightboxImage) => void;
  onNavigateWallet?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [giftPickerOpen, setGiftPickerOpen] = useState(false);
  const [sendingGift, setSendingGift] = useState(false);
  const [giftStatus, setGiftStatus] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<MemberModalTab>('overview');
  const [memberRankBadges, setMemberRankBadges] = useState<RankingBadgeSummary[]>([]);

  useEffect(() => {
    const uid = member?.uid;
    if (!uid) {
      setMemberRankBadges([]);
      return;
    }
    let cancelled = false;
    const loadBadges = () => {
      void fetchUserRankingBadges([uid]).then((res) => {
        if (!cancelled) {
          setMemberRankBadges(res[uid] ?? []);
        }
      });
    };
    loadBadges();
    const interval = window.setInterval(loadBadges, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [member?.uid, giftTransactions.length]);

  const stats = useMemo(() => {
    if (!member) {
      return { followers: 0, following: 0, likes: 0, isFollowing: false };
    }
    let followers = 0;
    let following = 0;
    let isFollowing = false;
    for (const f of follows) {
      if (f.targetUid === member.uid) {
        followers += 1;
        if (myAccount && f.followerUid === myAccount.uid) isFollowing = true;
      }
      if (f.followerUid === member.uid) following += 1;
    }
    const posts = mediaPosts.filter((p) => p.authorUid === member.uid);
    const likes = posts.reduce(
      (sum, p) => sum + Object.keys(p.reactions ?? {}).length,
      0
    );
    return { followers, following, likes, isFollowing };
  }, [member, follows, mediaPosts, myAccount]);

  const memberPosts = useMemo(
    () => (member ? mediaPosts.filter((p) => p.authorUid === member.uid) : []),
    [mediaPosts, member]
  );

  const memberGifts = useMemo(
    () =>
      member
        ? giftTransactions.filter((g) => g.receiverUid === member.uid).slice(0, 12)
        : [],
    [giftTransactions, member]
  );

  if (!member) return null;

  const avatar =
    member.profilePicture || '/hiraya-emblem.svg';
  const isMe = myAccount?.uid === member.uid;

  const copyBigo = () => {
    navigator.clipboard?.writeText(member.bigoId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleToggleFollow = async () => {
    if (!myAccount || isMe || followBusy) return;
    setFollowBusy(true);
    setReportNotice(null);
    try {
      await toggleFollowUser(myAccount, member.uid, stats.isFollowing);
    } catch (err) {
      setReportNotice(
        err instanceof Error ? err.message : 'Unable to update follow status.'
      );
    } finally {
      setFollowBusy(false);
    }
  };

  const handleSendGift = async (gift: VirtualGiftItem) => {
    if (!myAccount || isMe || sendingGift) return;
    setSendingGift(true);
    setGiftStatus(null);
    setReportNotice(null);
    try {
      const tx = await sendVirtualGift({
        sender: myAccount,
        receiverUid: member.uid,
        receiverName: member.displayName,
        gift,
      });
      void tx;
      setGiftStatus(`Sent ${gift.icon} ${gift.name} to ${member.displayName}!`);
      setGiftPickerOpen(false);
    } catch (err) {
      setReportNotice(
        err instanceof Error ? err.message : 'Unable to send virtual gift.'
      );
    } finally {
      setSendingGift(false);
    }
  };

  const handleReport = async () => {
    if (!myAccount) return;
    try {
      await submitModerationReport({
        reporter: myAccount,
        targetUid: member.uid,
        targetLabel: `${member.displayName} (@${member.username})`,
        targetType: 'member',
        targetId: member.uid,
        reason: 'Member profile reported for HIRAYA admin review.',
      });
      setReportNotice('Profile reported to HIRAYA Admins.');
    } catch (err) {
      setReportNotice(
        err instanceof Error ? err.message : 'Unable to submit report.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${member.displayName} Profile`}
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg tno-card-owner-glow overflow-hidden my-auto">
        <NeonCorners tone="gold" />

        <div className="relative h-32 sm:h-40 bg-[#120729] border-b border-[#F4D06F]/30">
          {member.coverPhoto ? (
            <img
              src={member.coverPhoto}
              alt={`${member.displayName} cover`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.45),#090318_75%)]" />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/70 border border-[#F4D06F]/45 text-[#F7F2FF] hover:text-[#F4D06F] flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="relative z-10 px-5 pb-5 space-y-4">
          <div className="flex items-end justify-between gap-3 -mt-10">
            <button
              type="button"
              onClick={() =>
                onEnlargeImage({
                  src: avatar,
                  title: member.displayName,
                  subtitle: `@${member.username} · ID: ${member.bigoId}`,
                })
              }
              className="relative w-20 h-20 rounded-2xl p-[2px] bg-gradient-to-b from-[#FFF7D6] via-[#F4D06F] to-[#7C3AED] shrink-0 cursor-zoom-in"
            >
              <img
                src={avatar}
                alt={member.displayName}
                className="w-full h-full rounded-[13px] object-cover bg-[#090318]"
              />
              <span
                className={`absolute bottom-1 right-1 w-3 h-3 rounded-full border-2 border-[#090318] ${
                  member.isOnline ? 'bg-[#34D399]' : 'bg-[#6B7280]'
                }`}
              />
            </button>

            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {(member.familyName?.trim() || member.familyRole !== 'Member') && (
                <span className="px-2.5 py-1 rounded-full bg-[#24104A] border border-[#F4D06F]/45 text-[10px] font-bold text-[#F4D06F] inline-flex items-center gap-1">
                  <Crown size={11} />
                  {member.familyName?.trim() || member.familyRole}
                </span>
              )}
              {(member.vipLevel ?? 0) > 0 && (
                <span className="px-2 py-1 rounded-full bg-[#31135E] border border-[#A855F7]/50 text-[10px] font-bold text-[#E9D5FF] tabular-nums">
                  VIP {member.vipLevel}
                </span>
              )}
              <span className="px-2 py-1 rounded-full bg-[#190B36] border border-[#F4D06F]/35 text-[10px] font-bold text-[#FDE68A] tabular-nums">
                Lv.{member.userLevel ?? 1}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-xl font-extrabold tno-gold-shimmer">
                {member.displayName}
              </h2>
              {member.isVerifiedBadge && (
                <BadgeCheck size={16} className="text-[#60A5FA]" />
              )}
              {member.isCreatorBadge && (
                <span className="px-2 py-0.5 rounded-full bg-[#2B1055] border border-[#F4D06F]/45 text-[9px] font-bold text-[#FFF7D6]">
                  Creator
                </span>
              )}
              {memberRankBadges.slice(0, 3).map((badge) => (
                <span
                  key={`${badge.category}_${badge.period}_${badge.periodKey}_${badge.badgeKey}`}
                  title={badge.label}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                    badge.rank === 1
                      ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                      : badge.rank === 2
                        ? 'bg-slate-200/15 border-slate-300/45 text-slate-200'
                        : 'bg-orange-400/20 border-orange-300/50 text-orange-200'
                  }`}
                >
                  <Trophy size={9} />
                  <span>{badge.label}</span>
                </span>
              ))}
            </div>
            <p className="text-xs text-[#C4B5FD] flex items-center gap-2 flex-wrap">
              <span>@{member.username}</span>
              <span>·</span>
              <span
                className={
                  member.isOnline ? 'text-[#34D399]' : 'text-[#9CA3AF]'
                }
              >
                {member.isOnline ? 'Online Now' : 'Offline'}
              </span>
              {(member.country || member.city) && (
                <>
                  <span>·</span>
                  <span>
                    {[member.country || 'Philippines', member.city]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Followers / Following / Likes */}
          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#100626] border border-[#3B1768] text-center">
            <div>
              <p className="text-sm font-extrabold text-[#FFF7D6] tabular-nums">
                {stats.followers}
              </p>
              <p className="text-[10px] text-[#B8A7D9]">Followers</p>
            </div>
            <div className="border-x border-[#3B1768]">
              <p className="text-sm font-extrabold text-[#FFF7D6] tabular-nums">
                {stats.following}
              </p>
              <p className="text-[10px] text-[#B8A7D9]">Following</p>
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#F4D06F] tabular-nums">
                {stats.likes}
              </p>
              <p className="text-[10px] text-[#B8A7D9]">Likes</p>
            </div>
          </div>

          {/* Modal Tabs */}
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'posts', label: `Posts (${memberPosts.length})` },
                { id: 'gifts', label: `Gifts (${memberGifts.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setModalTab(t.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                  modalTab === t.id
                    ? 'tno-nav-active text-white'
                    : 'bg-[#100626] border border-[#3B1768] text-[#DDD4F0]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {modalTab === 'overview' && (
            <>
              <div className="p-3 rounded-xl bg-[#100626] border border-[#3B1768] flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#B8A7D9] font-bold">
                    User ID
                  </p>
                  <p className="font-mono text-sm font-bold text-[#F4D06F]">
                    {member.bigoId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyBigo}
                  className="tno-btn-gold-outline inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-[#F4D06F] cursor-pointer"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copied ? 'Copied!' : 'Copy ID'}</span>
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#100626] border border-[#3B1768] space-y-2">
                <p className="text-[10px] uppercase tracking-wider text-[#B8A7D9] font-bold flex items-center gap-1">
                  <User size={11} /> Personal Introduction
                </p>
                <p className="text-xs text-[#DDD4F0] leading-relaxed whitespace-pre-wrap">
                  {member.bio || 'Official creator & member on HIRAYA.'}
                </p>

                {(member.gender ||
                  (typeof member.age === 'number' && member.age > 0) ||
                  member.height ||
                  member.weight ||
                  (member.hobbies && member.hobbies.length > 0)) && (
                  <div className="pt-2 border-t border-[#3B1768] space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                      {member.gender && (
                        <div className="px-2 py-1 rounded-lg bg-[#180A36] border border-[#3B1768]">
                          <p className="text-[9px] uppercase text-[#B8A7D9]">Gender</p>
                          <p className="font-bold text-[#FFF7D6]">{member.gender}</p>
                        </div>
                      )}
                      {typeof member.age === 'number' && member.age > 0 && (
                        <div className="px-2 py-1 rounded-lg bg-[#180A36] border border-[#3B1768]">
                          <p className="text-[9px] uppercase text-[#B8A7D9]">Age</p>
                          <p className="font-bold text-[#FFF7D6]">{member.age} yrs</p>
                        </div>
                      )}
                      {member.height && (
                        <div className="px-2 py-1 rounded-lg bg-[#180A36] border border-[#3B1768]">
                          <p className="text-[9px] uppercase text-[#B8A7D9]">Height</p>
                          <p className="font-bold text-[#FFF7D6]">{member.height}</p>
                        </div>
                      )}
                      {member.weight && (
                        <div className="px-2 py-1 rounded-lg bg-[#180A36] border border-[#3B1768]">
                          <p className="text-[9px] uppercase text-[#B8A7D9]">Weight</p>
                          <p className="font-bold text-[#FFF7D6]">{member.weight}</p>
                        </div>
                      )}
                    </div>
                    {member.hobbies && member.hobbies.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {member.hobbies.map((hobby) => (
                          <span
                            key={hobby}
                            className="px-2 py-0.5 rounded-full bg-[#24104A] border border-[#F4D06F]/35 text-[10px] font-semibold text-[#FDE68A]"
                          >
                            {hobby}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {member.socialLinks &&
                Object.values(member.socialLinks).some((v) => Boolean(v)) && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(member.socialLinks).map(([key, val]) =>
                      val ? (
                        <a
                          key={key}
                          href={val.startsWith('http') ? val : `https://${val}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#190B36] border border-[#F4D06F]/35 text-[11px] text-[#F4D06F] hover:border-[#F4D06F]"
                        >
                          <span className="capitalize">{key}</span>
                          <ExternalLink size={10} />
                        </a>
                      ) : null
                    )}
                  </div>
                )}
            </>
          )}

          {modalTab === 'posts' &&
            (memberPosts.length > 0 ? (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {memberPosts.map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-xl bg-[#100626] border border-[#3B1768] flex items-center gap-2.5"
                  >
                    {p.imageUrl && (
                      <img
                        src={p.imageUrl}
                        alt=""
                        className="w-12 h-12 rounded-lg object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#F7F2FF] line-clamp-2">
                        {p.caption || 'Shared media'}
                      </p>
                      <p className="text-[10px] text-[#B8A7D9] mt-0.5 tabular-nums">
                        {Object.keys(p.reactions ?? {}).length} reactions ·{' '}
                        {p.commentCount} comments
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#B8A7D9] text-center py-4">
                No public posts yet.
              </p>
            ))}

          {modalTab === 'gifts' &&
            (memberGifts.length > 0 ? (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {memberGifts.map((g) => (
                  <div
                    key={g.id}
                    className="p-2.5 rounded-xl bg-[#100626] border border-[#3B1768] flex items-center justify-between text-xs"
                  >
                    <span>
                      {g.giftIcon} <strong>{g.giftName}</strong> from {g.senderName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#FDE68A] font-bold tabular-nums">
                      <BeanIcon size={12} />
                      +{g.creatorShare} Beans
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#B8A7D9] text-center py-4">
                No gifts received yet. Send the first gift below!
              </p>
            ))}

          {/* Gift Picker Drawer */}
          {giftPickerOpen && myAccount && !isMe && (
            <div className="p-3 rounded-xl bg-[#15082E] border border-[#F4D06F]/45 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#FFF7D6]">
                  Send Virtual Gift to {member.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateWallet?.()}
                  className="text-[#F4D06F] font-bold tabular-nums cursor-pointer hover:underline"
                >
                  Balance: {(wallet?.diamondBalance ?? 0).toLocaleString()} 💎
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {DEFAULT_VIRTUAL_GIFTS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    disabled={sendingGift}
                    onClick={() => handleSendGift(g)}
                    className="p-2 rounded-xl bg-[#0E0522] border border-[#4C1D95] hover:border-[#F4D06F] flex flex-col items-center gap-0.5 text-center cursor-pointer disabled:opacity-50"
                  >
                    <span className="text-xl leading-none">{g.icon}</span>
                    <span className="text-[10px] font-semibold text-[#F7F2FF] truncate w-full">
                      {g.name}
                    </span>
                    <span className="text-[10px] font-bold text-[#F4D06F] tabular-nums">
                      {g.diamonds} 💎
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {giftStatus && <p className="text-xs text-[#34D399] font-semibold">{giftStatus}</p>}
          {reportNotice && <p className="text-xs text-[#A7F3D0]">{reportNotice}</p>}

          {myAccount && !isMe && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#3B1768]">
              <button
                type="button"
                onClick={handleReport}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-full border border-[#EF4444]/40 text-xs font-semibold text-[#FCA5A5] hover:bg-[#2B0E38] cursor-pointer"
              >
                <ShieldAlert size={13} />
                <span>Report</span>
              </button>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={followBusy}
                  onClick={handleToggleFollow}
                  className={`inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold cursor-pointer ${
                    stats.isFollowing
                      ? 'bg-[#190B36] border border-[#34D399]/50 text-[#34D399]'
                      : 'tno-btn-gold-outline text-[#F4D06F]'
                  }`}
                >
                  {followBusy ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : stats.isFollowing ? (
                    <UserCheck size={13} />
                  ) : (
                    <UserPlus size={13} />
                  )}
                  <span>{stats.isFollowing ? 'Following' : 'Follow'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setGiftPickerOpen((v) => !v)}
                  className="hiraya-btn-gold inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] rounded-full text-xs font-bold cursor-pointer"
                >
                  <Gift size={13} />
                  <span>Gift</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await onStartDirectMessage(member);
                    onClose();
                  }}
                  className="tno-nav-active inline-flex items-center gap-1 px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold text-white cursor-pointer"
                >
                  <MessageSquare size={13} />
                  <span>Chat</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
