import { memo, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Gift,
  Loader2,
  Radio,
  ShieldAlert,
  Star,
  Trophy,
} from 'lucide-react';
import type {
  FollowRelation,
  GiftTransaction,
  HirayaEvent,
  LiveRoom,
  MemberDirectoryProfile,
  MissionItem,
  UserAccount,
  UserMissionProgress,
} from '../types/community';
import {
  claimMissionReward,
  DEFAULT_MISSIONS,
} from '../services/hirayaEconomyService';
import {
  computeLevelFromXp,
  getHostedLiveCountToday,
  getLiveWatchMinutesToday,
  getMissionPeriodStartMs,
  isMissionClaimedInCurrentPeriod,
  subscribeLocalMissionProgress,
} from '../utils/missionTracking';
import { NeonCorners } from './NeonCorners';

interface EventsMissionsSectionProps {
  myAccount: UserAccount | null;
  events: HirayaEvent[];
  userMissions: UserMissionProgress[];
  giftTransactions: GiftTransaction[];
  members: MemberDirectoryProfile[];
  liveRooms: LiveRoom[];
  follows?: FollowRelation[];
  onOpenAuth: () => void;
  onOpenRoom: (roomId: string) => void;
  onOpenMemberProfile: (member: MemberDirectoryProfile) => void;
}

type EventsTab = 'missions' | 'vip' | 'leaderboard';
type LeaderboardKind = 'creators' | 'senders' | 'receivers' | 'rooms';

export const EventsMissionsSection = memo(function EventsMissionsSection({
  myAccount,
  events,
  userMissions,
  giftTransactions,
  members,
  liveRooms,
  follows = [],
  onOpenAuth,
  onOpenRoom,
  onOpenMemberProfile,
}: EventsMissionsSectionProps) {
  const [tab, setTab] = useState<EventsTab>('missions');
  const [lbKind, setLbKind] = useState<LeaderboardKind>('creators');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progressTick, setProgressTick] = useState(0);

  useEffect(() => {
    return subscribeLocalMissionProgress(() => {
      setProgressTick((t) => t + 1);
    });
  }, []);

  const memberMap = useMemo(() => {
    const m = new Map<string, MemberDirectoryProfile>();
    for (const mem of members) m.set(mem.uid, mem);
    return m;
  }, [members]);

  const missionProgressMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!myAccount) return map;
    const uid = myAccount.uid;
    const dailyStartMs = getMissionPeriodStartMs('daily');
    const weeklyStartMs = getMissionPeriodStartMs('weekly');

    // 1. Daily Watch 30m
    map.set('daily_live_watch', getLiveWatchMinutesToday(uid));

    // 2. Daily Send 3 Virtual Gifts
    let dailyGiftsSent = 0;
    for (const tx of giftTransactions) {
      if (tx.senderUid !== uid) continue;
      const ms = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
      if (ms >= dailyStartMs) dailyGiftsSent += 1;
    }
    map.set('daily_send_gifts', dailyGiftsSent);

    // 3. Weekly Follow 5 Creators
    let weeklyFollows = 0;
    for (const f of follows) {
      if (f.followerUid !== uid) continue;
      const ms = f.createdAt ? f.createdAt.toMillis() : 0;
      if (!f.createdAt || ms >= weeklyStartMs) weeklyFollows += 1;
    }
    map.set('weekly_follow_creators', weeklyFollows);

    // 4. Daily Host a Live Room
    const localHostedCount = getHostedLiveCountToday(uid);
    const firestoreHostedToday = liveRooms.filter((r) => {
      if (r.hostUid !== uid) return false;
      const ms = r.createdAt ? r.createdAt.toMillis() : 0;
      return ms >= dailyStartMs;
    }).length;
    map.set('creator_go_live', Math.max(localHostedCount, firestoreHostedToday));

    return map;
  }, [myAccount, giftTransactions, follows, liveRooms, progressTick]);

  const claimedMissionXpTotal = useMemo(() => {
    let xp = 0;
    for (const um of userMissions) {
      if (!um.claimed) continue;
      const def = DEFAULT_MISSIONS.find((m) => m.id === um.missionId);
      xp += Math.max(0, Number(um.rewardXp ?? def?.rewardXp ?? 0));
    }
    return xp;
  }, [userMissions]);

  const effectiveXp = useMemo(
    () => Math.max(myAccount?.xp ?? 0, claimedMissionXpTotal),
    [myAccount?.xp, claimedMissionXpTotal]
  );

  const effectiveUserLevel = useMemo(
    () => Math.max(myAccount?.userLevel ?? 1, computeLevelFromXp(effectiveXp)),
    [myAccount?.userLevel, effectiveXp]
  );

  const topSenders = useMemo(() => {
    const sums = new Map<string, { uid: string; name: string; total: number }>();
    for (const tx of giftTransactions) {
      if (!tx.senderUid) continue;
      const prev = sums.get(tx.senderUid) ?? {
        uid: tx.senderUid,
        name: tx.senderName || 'Supporter',
        total: 0,
      };
      prev.total += Math.max(0, Number(tx.diamondCost || 0));
      sums.set(tx.senderUid, prev);
    }
    return Array.from(sums.values())
      .map((item) => {
        const m = memberMap.get(item.uid);
        return {
          ...item,
          name: m?.displayName || item.name,
          avatar: m?.profilePicture || '/hiraya-emblem.svg',
          member: m,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 15);
  }, [giftTransactions, memberMap]);

  const topReceivers = useMemo(() => {
    const sums = new Map<string, { uid: string; name: string; total: number }>();
    for (const tx of giftTransactions) {
      if (!tx.receiverUid) continue;
      const prev = sums.get(tx.receiverUid) ?? {
        uid: tx.receiverUid,
        name: tx.receiverName || 'Creator',
        total: 0,
      };
      prev.total += Math.max(0, Number(tx.creatorShare ?? tx.diamondCost ?? 0));
      sums.set(tx.receiverUid, prev);
    }
    return Array.from(sums.values())
      .map((item) => {
        const m = memberMap.get(item.uid);
        return {
          ...item,
          name: m?.displayName || item.name,
          avatar: m?.profilePicture || '/hiraya-emblem.svg',
          member: m,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 15);
  }, [giftTransactions, memberMap]);

  const topCreators = useMemo(() => {
    const earnedBeansByUid = new Map<string, number>();
    for (const tx of giftTransactions) {
      if (!tx.receiverUid) continue;
      earnedBeansByUid.set(
        tx.receiverUid,
        (earnedBeansByUid.get(tx.receiverUid) ?? 0) +
          Math.max(0, Number(tx.creatorShare ?? tx.diamondCost ?? 0))
      );
    }

    const activeHostDiamondsByUid = new Map<string, number>();
    for (const r of liveRooms) {
      if (!r.hostUid) continue;
      const roomScore = Math.max(0, Number(r.diamondScore ?? 0));
      activeHostDiamondsByUid.set(
        r.hostUid,
        Math.max(activeHostDiamondsByUid.get(r.hostUid) ?? 0, roomScore)
      );
    }

    return [...members]
      .filter((m) => m.accountStatus === 'approved')
      .map((m) => {
        const txBeans = earnedBeansByUid.get(m.uid) ?? 0;
        const roomDiamonds = activeHostDiamondsByUid.get(m.uid) ?? 0;
        const effectiveBeans = Math.max(txBeans, Math.round(roomDiamonds * 0.7));
        const compositeScore =
          effectiveBeans * 10 +
          (m.xp ?? 0) +
          (m.userLevel ?? 1) * 150 +
          (m.vipLevel ?? 0) * 300;
        return {
          member: m,
          earnedBeans: effectiveBeans,
          compositeScore,
        };
      })
      .sort((a, b) => b.compositeScore - a.compositeScore)
      .slice(0, 15);
  }, [members, giftTransactions, liveRooms]);

  const popularRooms = useMemo(() => {
    const txBeansByRoom = new Map<string, number>();
    for (const tx of giftTransactions) {
      if (!tx.roomId) continue;
      txBeansByRoom.set(
        tx.roomId,
        (txBeansByRoom.get(tx.roomId) ?? 0) +
          Math.max(0, Number(tx.diamondCost ?? 0))
      );
    }
    return [...liveRooms]
      .filter((r) => r.isActive)
      .map((r) => ({
        room: r,
        score: Math.max(r.diamondScore ?? 0, txBeansByRoom.get(r.id) ?? 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);
  }, [liveRooms, giftTransactions]);

  const handleClaimMission = async (mission: MissionItem) => {
    if (!myAccount) {
      onOpenAuth();
      return;
    }
    const progress = missionProgressMap.get(mission.id) ?? 0;
    if (progress < mission.targetCount) {
      setErrorMsg(
        `Complete ${mission.targetCount} (${progress}/${mission.targetCount}) before claiming "${mission.title}".`
      );
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setClaimingId(mission.id);
    try {
      await claimMissionReward(myAccount.uid, mission);
      setStatusMsg(
        `Claimed "${mission.title}" (+${Math.min(100, mission.rewardDiamonds)} 💎 & +${mission.rewardXp} XP)!`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to claim mission reward.'
      );
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <section id="events-missions" className="py-4 sm:py-6">
      <div className="max-w-[1100px] mx-auto px-3 sm:px-5 space-y-5">
        {/* Featured Events Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {events.map((evt) => {
            const heroBanner = evt.bannerUrls?.[0] || evt.bannerUrl;
            return (
              <div key={evt.id} className="tno-card-owner-glow p-5 space-y-2.5 overflow-hidden">
                <NeonCorners tone="gold" />
                {heroBanner && (
                  <div className="relative z-10 -mx-5 -mt-5 mb-2 h-28 sm:h-32 overflow-hidden">
                    <img
                      src={heroBanner}
                      alt={evt.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#12052B] via-transparent to-transparent" />
                  </div>
                )}
                <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold uppercase tracking-wider text-[#F4D06F]">
                    {evt.badge}
                  </span>
                  <span className="text-[#C4B5FD]">Ends in {evt.endsAtLabel}</span>
                </div>
                <h1 className="relative z-10 text-xl sm:text-2xl font-extrabold tno-gold-shimmer">
                  {evt.title}
                </h1>
                <p className="relative z-10 text-xs text-[#DDD3F3]">{evt.subtitle}</p>
                <p className="relative z-10 text-xs font-semibold text-[#C084FC]">
                  Reward: {evt.rewardHighlight}
                </p>
              </div>
            );
          })}
        </div>

        {/* Sub-Nav Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'missions' as const, label: 'Missions & Rewards', icon: Gift },
            { id: 'vip' as const, label: 'VIP & Levels', icon: Crown },
            { id: 'leaderboard' as const, label: 'Rankings & Leaderboards', icon: Trophy },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-full text-xs font-semibold cursor-pointer ${
                  active
                    ? 'tno-nav-active text-white'
                    : 'bg-[#160931] border border-[#3D1F6E] text-[#DDD3F3] hover:border-[#F4D06F]'
                }`}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#2A0A1E] border border-[#EF4444]/60 p-3 flex items-start gap-2 text-xs text-[#FECACA]">
            <ShieldAlert size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl bg-[#0B261C] border border-[#34D399]/50 p-3 flex items-start gap-2 text-xs text-[#A7F3D0]">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* MISSIONS TAB */}
        {tab === 'missions' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DEFAULT_MISSIONS.map((m) => {
              const claimed = isMissionClaimedInCurrentPeriod(
                userMissions,
                m,
                myAccount?.uid
              );
              const rawProgress = missionProgressMap.get(m.id) ?? 0;
              const cappedProgress = Math.min(m.targetCount, rawProgress);
              const pct = Math.min(
                100,
                Math.round((cappedProgress / Math.max(1, m.targetCount)) * 100)
              );
              const isCompleted = cappedProgress >= m.targetCount;
              const busy = claimingId === m.id;
              const unit = m.id === 'daily_live_watch' ? 'm' : '';

              return (
                <div
                  key={m.id}
                  className="tno-card-role-frame p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#C084FC]">
                      {m.category} mission · +{m.rewardXp} XP
                    </p>
                    <h3 className="text-sm sm:text-base font-bold text-[#F8F5FF]">
                      {m.title}
                    </h3>
                    <p className="text-xs text-[#B9A9DA]">{m.description}</p>
                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                        <span className="text-[#F4D06F]">
                          Reward: +{m.rewardDiamonds} 💎
                        </span>
                        <span
                          className={
                            isCompleted ? 'text-[#34D399]' : 'text-[#C4B5FD]'
                          }
                        >
                          {cappedProgress}
                          {unit} / {m.targetCount}
                          {unit}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            claimed || isCompleted
                              ? 'bg-gradient-to-r from-[#34D399] to-[#10B981]'
                              : 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899]'
                          }`}
                          style={{ width: `${claimed ? 100 : pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={claimed || busy || (Boolean(myAccount) && !isCompleted)}
                    onClick={() => handleClaimMission(m)}
                    className={`px-4 py-2 min-h-[44px] rounded-full text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                      claimed
                        ? 'bg-[#0B261C] border border-[#34D399]/50 text-[#34D399]'
                        : !myAccount || isCompleted
                          ? 'hiraya-btn-gold'
                          : 'bg-[#1D0B42] border border-[#7C3AED]/40 text-[#9E8EC4] opacity-75'
                    }`}
                  >
                    {busy ? (
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    ) : claimed ? (
                      'Claimed'
                    ) : !myAccount ? (
                      'Sign In'
                    ) : isCompleted ? (
                      'Claim'
                    ) : (
                      'In Progress'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* VIP & LEVELS TAB */}
        {tab === 'vip' && (
          <div className="space-y-4">
            <div className="tno-card-role-frame p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#F4D06F]">
                  Your HIRAYA Standing
                </h2>
                <p className="text-xs text-[#DDD3F3] tabular-nums">
                  User Level {effectiveUserLevel} · VIP {myAccount?.vipLevel ?? 0} ·{' '}
                  {effectiveXp.toLocaleString()} XP
                </p>
              </div>
              <span className="text-xs text-[#C4B5FD]">
                Earn XP by hosting Live/Voice/Video rooms, gifting creators, and completing missions.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  tier: 'VIP 1 – VIP 3',
                  title: 'Royal Supporter',
                  perks: 'Champagne Gold profile trim, custom room entry banner, and supporter crown.',
                },
                {
                  tier: 'VIP 4 – VIP 6',
                  title: 'Stage Luminance',
                  perks: 'Priority seat spotlight, animated gift entrance burst, and verified creator eligibility.',
                },
                {
                  tier: 'VIP 7 – VIP 10',
                  title: 'HIRAYA Majesty',
                  perks: 'Exclusive gold-violet avatar aura, top leaderboard crest, and priority support.',
                },
              ].map((vip) => (
                <div key={vip.tier} className="tno-card-role-frame p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#F4D06F]">
                    <Star size={14} aria-hidden="true" />
                    <span>{vip.tier}</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#F8F5FF]">{vip.title}</h3>
                  <p className="text-xs text-[#C4B5FD] leading-relaxed">{vip.perks}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LEADERBOARD TAB */}
        {tab === 'leaderboard' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'creators' as const, label: 'Top Creators' },
                { id: 'senders' as const, label: 'Top Gift Senders' },
                { id: 'receivers' as const, label: 'Top Gift Receivers' },
                { id: 'rooms' as const, label: 'Active Live Rooms' },
              ].map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setLbKind(k.id)}
                  className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${
                    lbKind === k.id
                      ? 'bg-[#7C3AED] text-white'
                      : 'bg-[#120729] border border-[#3D1F6E] text-[#C4B5FD]'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <div className="tno-card-role-frame p-4 space-y-2.5">
              {lbKind === 'creators' &&
                (topCreators.length > 0 ? (
                  topCreators.map(({ member: m, earnedBeans }, idx) => (
                    <button
                      key={m.uid}
                      type="button"
                      onClick={() => onOpenMemberProfile(m)}
                      className="w-full p-2.5 rounded-xl bg-[#0D0521] border border-[#3D1F6E] hover:border-[#F4D06F]/60 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-extrabold text-[#F4D06F] tabular-nums">
                          #{idx + 1}
                        </span>
                        <img
                          src={m.profilePicture || '/hiraya-emblem.svg'}
                          alt={m.displayName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-[#D4AF37]/40 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#F8F5FF] truncate">
                            {m.displayName}
                          </p>
                          <p className="text-[11px] text-[#9E8EC4] truncate">
                            @{m.username} · {m.familyRole}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#C084FC] tabular-nums shrink-0 text-right">
                        {earnedBeans > 0
                          ? `${earnedBeans.toLocaleString()} Beans · `
                          : ''}
                        Lv.{m.userLevel ?? 1} · VIP {m.vipLevel ?? 0}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[#9E8EC4] py-6 text-center">
                    No approved creators listed yet.
                  </p>
                ))}

              {lbKind === 'senders' &&
                (topSenders.length > 0 ? (
                  topSenders.map((item, idx) => (
                    <button
                      key={item.uid}
                      type="button"
                      onClick={() => item.member && onOpenMemberProfile(item.member)}
                      className="w-full p-2.5 rounded-xl bg-[#0D0521] border border-[#3D1F6E] hover:border-[#F4D06F]/60 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-extrabold text-[#F4D06F] tabular-nums">
                          #{idx + 1}
                        </span>
                        <img
                          src={item.avatar}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-[#C084FC]/50 shrink-0"
                        />
                        <span className="text-xs sm:text-sm font-bold text-[#F8F5FF] truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#F4D06F] tabular-nums shrink-0">
                        {item.total.toLocaleString()} 💎 gifted
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[#9E8EC4] py-6 text-center">
                    Gift sender rankings update in real time once gifts are sent.
                  </p>
                ))}

              {lbKind === 'receivers' &&
                (topReceivers.length > 0 ? (
                  topReceivers.map((item, idx) => (
                    <button
                      key={item.uid}
                      type="button"
                      onClick={() => item.member && onOpenMemberProfile(item.member)}
                      className="w-full p-2.5 rounded-xl bg-[#0D0521] border border-[#3D1F6E] hover:border-[#F4D06F]/60 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-extrabold text-[#F4D06F] tabular-nums">
                          #{idx + 1}
                        </span>
                        <img
                          src={item.avatar}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-[#F4D06F]/50 shrink-0"
                        />
                        <span className="text-xs sm:text-sm font-bold text-[#F8F5FF] truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#34D399] tabular-nums shrink-0">
                        +{item.total.toLocaleString()} Beans
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[#9E8EC4] py-6 text-center">
                    Gift receiver rankings update in real time once creators receive gifts.
                  </p>
                ))}

              {lbKind === 'rooms' &&
                (popularRooms.length > 0 ? (
                  popularRooms.map(({ room, score }, idx) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => onOpenRoom(room.id)}
                      className="w-full p-2.5 rounded-xl bg-[#0D0521] border border-[#3D1F6E] hover:border-[#F4D06F]/60 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-extrabold text-[#F4D06F] tabular-nums">
                          #{idx + 1}
                        </span>
                        <Radio size={15} className="text-[#EF4444] shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#F8F5FF] truncate">
                            {room.title}
                          </p>
                          <p className="text-[11px] text-[#9E8EC4] truncate">
                            Host: {room.hostName} · {room.roomType}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#F4D06F] tabular-nums shrink-0">
                        {score.toLocaleString()} 💎
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[#9E8EC4] py-6 text-center">
                    No live rooms are active right now.
                  </p>
                ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
