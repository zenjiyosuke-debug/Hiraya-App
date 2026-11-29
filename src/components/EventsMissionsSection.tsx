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
  RankingEntryItem,
  RankingPeriod,
  UserAccount,
  UserMissionProgress,
} from '../types/community';
import {
  claimMissionReward,
  DEFAULT_MISSIONS,
} from '../services/hirayaEconomyService';
import { fetchRankingLeaderboard } from '../services/rankingService';
import {
  computeVerifiedBeans,
  getAuthoritativeManilaWindow,
  isValidVerifiedGiftTx,
} from '../utils/rankingBadges';
import {
  computeLevelFromXp,
  getHostedLiveCountToday,
  getLiveWatchMinutesToday,
  getMissionPeriodStartMs,
  isMissionClaimedInCurrentPeriod,
  subscribeLocalMissionProgress,
} from '../utils/missionTracking';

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
  const [lbPeriod, setLbPeriod] = useState<RankingPeriod>('daily');
  const [serverLbEntries, setServerLbEntries] = useState<RankingEntryItem[] | null>(
    null
  );
  const [serverLbLoading, setServerLbLoading] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progressTick, setProgressTick] = useState(0);

  useEffect(() => {
    return subscribeLocalMissionProgress(() => {
      setProgressTick((t) => t + 1);
    });
  }, []);

  useEffect(() => {
    if (tab !== 'leaderboard' || !myAccount?.uid) {
      setServerLbEntries(null);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    setServerLbLoading(true);
    const category =
      lbKind === 'senders'
        ? 'rich'
        : lbKind === 'rooms'
          ? 'region_room'
          : 'popularity';

    void fetchRankingLeaderboard({
      category,
      period: lbPeriod,
      regionId: lbKind === 'rooms' ? 'ph_all' : undefined,
      limit: 50,
      signal: controller.signal,
    })
      .then((res) => {
        if (!cancelled) {
          setServerLbEntries(res.entries);
          setServerLbLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled && !controller.signal.aborted) {
          setServerLbEntries(null);
          setServerLbLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [tab, lbKind, lbPeriod, myAccount?.uid]);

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
      if (tx.senderUid !== uid || !isValidVerifiedGiftTx(tx)) continue;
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

  const activeLbWindow = useMemo(
    () => getAuthoritativeManilaWindow(lbPeriod),
    [lbPeriod]
  );

  const liveRoomById = useMemo(() => {
    const map = new Map<string, LiveRoom>();
    for (const r of liveRooms) map.set(r.id, r);
    return map;
  }, [liveRooms]);

  const topSenders = useMemo(() => {
    if (lbKind === 'senders' && serverLbEntries) {
      return serverLbEntries.slice(0, 15).map((e) => {
        const m = memberMap.get(e.uid);
        return {
          uid: e.uid,
          name: m?.displayName || e.displayName || 'Supporter',
          avatar: m?.profilePicture || e.avatarUrl || '/hiraya-emblem.svg',
          total: e.score,
          member: m,
        };
      });
    }
    const sums = new Map<string, { uid: string; name: string; total: number }>();
    for (const tx of giftTransactions) {
      if (!isValidVerifiedGiftTx(tx)) continue;
      const txMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
      if (txMs < activeLbWindow.startsAtMs || txMs >= activeLbWindow.endsAtMs) continue;
      const prev = sums.get(tx.senderUid) ?? {
        uid: tx.senderUid,
        name: tx.senderName || 'Supporter',
        total: 0,
      };
      prev.total += Math.max(0, Math.round(Number(tx.diamondCost || 0)));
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
  }, [lbKind, serverLbEntries, giftTransactions, memberMap, activeLbWindow]);

  const topReceivers = useMemo(() => {
    if ((lbKind === 'receivers' || lbKind === 'creators') && serverLbEntries) {
      return serverLbEntries.slice(0, 15).map((e) => {
        const m = memberMap.get(e.uid);
        return {
          uid: e.uid,
          name: m?.displayName || e.displayName || 'Creator',
          avatar: m?.profilePicture || e.avatarUrl || '/hiraya-emblem.svg',
          total: e.beansEarned ?? e.score,
          member: m,
        };
      });
    }
    const sums = new Map<string, { uid: string; name: string; total: number }>();
    for (const tx of giftTransactions) {
      if (!isValidVerifiedGiftTx(tx)) continue;
      const txMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
      if (txMs < activeLbWindow.startsAtMs || txMs >= activeLbWindow.endsAtMs) continue;
      const beans = computeVerifiedBeans(tx);
      if (beans <= 0) continue;
      const prev = sums.get(tx.receiverUid) ?? {
        uid: tx.receiverUid,
        name: tx.receiverName || 'Creator',
        total: 0,
      };
      prev.total += beans;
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
  }, [lbKind, serverLbEntries, giftTransactions, memberMap, activeLbWindow]);

  const topCreators = useMemo(() => {
    if (lbKind === 'creators' && serverLbEntries) {
      const fromServer = serverLbEntries
        .slice(0, 15)
        .map((e) => {
          const m = memberMap.get(e.uid);
          if (!m) return null;
          return {
            member: m,
            earnedBeans: e.beansEarned ?? e.score,
          };
        })
        .filter((x): x is { member: MemberDirectoryProfile; earnedBeans: number } =>
          Boolean(x)
        );
      if (fromServer.length > 0) return fromServer;
    }

    const earnedBeansByUid = new Map<string, number>();
    for (const tx of giftTransactions) {
      if (!isValidVerifiedGiftTx(tx)) continue;
      const txMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
      if (txMs < activeLbWindow.startsAtMs || txMs >= activeLbWindow.endsAtMs) continue;
      const beans = computeVerifiedBeans(tx);
      if (beans <= 0) continue;
      earnedBeansByUid.set(
        tx.receiverUid,
        (earnedBeansByUid.get(tx.receiverUid) ?? 0) + beans
      );
    }

    return [...members]
      .filter((m) => m.accountStatus === 'approved' && (earnedBeansByUid.get(m.uid) ?? 0) > 0)
      .map((m) => ({
        member: m,
        earnedBeans: earnedBeansByUid.get(m.uid) ?? 0,
      }))
      .sort((a, b) => {
        if (b.earnedBeans !== a.earnedBeans) return b.earnedBeans - a.earnedBeans;
        if ((b.member.userLevel ?? 1) !== (a.member.userLevel ?? 1)) {
          return (b.member.userLevel ?? 1) - (a.member.userLevel ?? 1);
        }
        return (b.member.vipLevel ?? 0) - (a.member.vipLevel ?? 0);
      })
      .slice(0, 15);
  }, [lbKind, serverLbEntries, members, memberMap, giftTransactions, activeLbWindow]);

  const popularRooms = useMemo(() => {
    if (lbKind === 'rooms' && serverLbEntries) {
      return serverLbEntries
        .slice(0, 15)
        .map((e) => {
          const room = liveRoomById.get(e.roomId || e.uid);
          return {
            roomId: e.roomId || e.uid,
            title: room?.title || e.roomName || e.displayName || 'Live Room',
            hostName: room?.hostName || e.hostName || 'HIRAYA Host',
            roomType: room?.roomType || 'live',
            isLive: Boolean(room?.isActive ?? e.isLive),
            score: e.beansEarned ?? e.score,
          };
        })
        .filter((r) => r.score > 0);
    }
    const txBeansByRoom = new Map<string, number>();
    for (const tx of giftTransactions) {
      if (!tx.roomId || !isValidVerifiedGiftTx(tx)) continue;
      const txMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
      if (txMs < activeLbWindow.startsAtMs || txMs >= activeLbWindow.endsAtMs) continue;
      const beans = computeVerifiedBeans(tx);
      if (beans <= 0) continue;
      txBeansByRoom.set(tx.roomId, (txBeansByRoom.get(tx.roomId) ?? 0) + beans);
    }
    return Array.from(txBeansByRoom.entries())
      .map(([roomId, score]) => {
        const r = liveRoomById.get(roomId);
        return {
          roomId,
          title: r?.title || 'Live Room',
          hostName: r?.hostName || 'HIRAYA Host',
          roomType: r?.roomType || 'live',
          isLive: Boolean(r?.isActive),
          score,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);
  }, [lbKind, serverLbEntries, liveRoomById, giftTransactions, activeLbWindow]);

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
              <div
                key={evt.id}
                className="rounded-2xl bg-[#221E32] border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.35)] p-5 space-y-2.5 overflow-hidden"
              >
                {heroBanner && (
                  <div className="relative -mx-5 -mt-5 mb-2 h-28 sm:h-32 overflow-hidden">
                    <img
                      src={heroBanner}
                      alt={evt.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#221E32] via-black/30 to-transparent" />
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold uppercase tracking-wider text-[#FBBF24]">
                    {evt.badge}
                  </span>
                  <span className="text-[#9B95B0]">Ends in {evt.endsAtLabel}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold hiraya-brand-gradient-text">
                  {evt.title}
                </h1>
                <p className="text-xs text-[#B8B2CC]">{evt.subtitle}</p>
                <p className="text-xs font-semibold text-[#C4B5FD]">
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
                className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  active
                    ? 'tno-nav-active text-white'
                    : 'bg-[#221E32] border border-white/10 text-[#B8B2CC] hover:border-[#A78BFA] hover:text-white'
                }`}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 p-3 flex items-start gap-2 text-xs text-[#FCA5A5]">
            <ShieldAlert size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 p-3 flex items-start gap-2 text-xs text-[#6EE7B7]">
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
                  className="rounded-2xl bg-[#221E32] border border-white/10 shadow-sm p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#C4B5FD]">
                      {m.category} mission · +{m.rewardXp} XP
                    </p>
                    <h3 className="text-sm sm:text-base font-bold text-white">
                      {m.title}
                    </h3>
                    <p className="text-xs text-[#B8B2CC]">{m.description}</p>
                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                        <span className="text-[#FBBF24]">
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
                        ? 'bg-[#10B981]/20 border border-[#10B981]/40 text-[#34D399]'
                        : !myAccount || isCompleted
                          ? 'hiraya-btn-gold'
                          : 'bg-[#191627] border border-white/15 text-[#9B95B0] opacity-80'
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
            <div className="rounded-2xl bg-gradient-to-r from-[#221E32] via-[#1C182B] to-[#281F36] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#C4B5FD]">
                  Your HIRAYA Standing
                </h2>
                <p className="text-xs text-white font-medium tabular-nums">
                  User Level {effectiveUserLevel} · VIP {myAccount?.vipLevel ?? 0} ·{' '}
                  {effectiveXp.toLocaleString()} XP
                </p>
              </div>
              <span className="text-xs text-[#B8B2CC]">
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
                <div
                  key={vip.tier}
                  className="rounded-2xl bg-[#221E32] border border-white/10 shadow-sm p-4 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FBBF24]">
                    <Star size={14} aria-hidden="true" />
                    <span>{vip.tier}</span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{vip.title}</h3>
                  <p className="text-xs text-[#B8B2CC] leading-relaxed">{vip.perks}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LEADERBOARD TAB */}
        {tab === 'leaderboard' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'creators' as const, label: 'Top Creators' },
                  { id: 'senders' as const, label: 'Top Gift Senders' },
                  { id: 'receivers' as const, label: 'Top Gift Receivers' },
                  { id: 'rooms' as const, label: 'Top Rooms (PH)' },
                ].map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setLbKind(k.id)}
                    className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      lbKind === k.id
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#221E32] border border-white/10 text-[#B8B2CC] hover:border-[#A78BFA] hover:text-white'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {(['hourly', 'daily', 'weekly'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setLbPeriod(p)}
                    className={`px-3 py-1.5 min-h-[34px] rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                      lbPeriod === p
                        ? 'bg-[#F59E0B] text-white'
                        : 'bg-[#221E32] border border-white/10 text-[#B8B2CC] hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#9B95B0] px-1">
              <span>Window: {activeLbWindow.periodLabel}</span>
              {serverLbLoading && (
                <span className="inline-flex items-center gap-1 text-[#C4B5FD]">
                  <Loader2 size={11} className="animate-spin" />
                  Syncing
                </span>
              )}
            </div>

            <div className="rounded-2xl bg-[#221E32] border border-white/10 shadow-sm p-4 space-y-2.5">
              {lbKind === 'creators' &&
                (topCreators.length > 0 ? (
                  topCreators.map(({ member: m, earnedBeans }, idx) => (
                    <button
                      key={m.uid}
                      type="button"
                      onClick={() => onOpenMemberProfile(m)}
                      className="w-full p-2.5 rounded-xl bg-[#191627] border border-white/10 hover:border-[#8B5CF6] flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-extrabold text-[#FBBF24] tabular-nums">
                          #{idx + 1}
                        </span>
                        <img
                          src={m.profilePicture || '/hiraya-emblem.svg'}
                          alt={m.displayName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-white truncate">
                            {m.displayName}
                          </p>
                          <p className="text-[11px] text-[#9B95B0] truncate">
                            @{m.username} · Lv.{m.userLevel ?? 1} · VIP {m.vipLevel ?? 0}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#34D399] tabular-nums shrink-0 text-right">
                        +{earnedBeans.toLocaleString()} Beans
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[#9B95B0] py-6 text-center">
                    No qualifying creator Beans recorded in this {lbPeriod} window yet.
                  </p>
                ))}

              {lbKind === 'senders' &&
                (topSenders.length > 0 ? (
                  topSenders.map((item, idx) => (
                    <button
                      key={item.uid}
                      type="button"
                      onClick={() => item.member && onOpenMemberProfile(item.member)}
                      className="w-full p-2.5 rounded-xl bg-[#191627] border border-white/10 hover:border-[#8B5CF6] flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-extrabold text-[#FBBF24] tabular-nums">
                          #{idx + 1}
                        </span>
                        <img
                          src={item.avatar}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                        />
                        <span className="text-xs sm:text-sm font-bold text-white truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#FBBF24] tabular-nums shrink-0">
                        {item.total.toLocaleString()} 💎 gifted
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[#9B95B0] py-6 text-center">
                    Gift sender rankings update in real time once verified gifts are sent.
                  </p>
                ))}

              {lbKind === 'receivers' &&
                (topReceivers.length > 0 ? (
                  topReceivers.map((item, idx) => (
                    <button
                      key={item.uid}
                      type="button"
                      onClick={() => item.member && onOpenMemberProfile(item.member)}
                      className="w-full p-2.5 rounded-xl bg-[#191627] border border-white/10 hover:border-[#8B5CF6] flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-extrabold text-[#FBBF24] tabular-nums">
                          #{idx + 1}
                        </span>
                        <img
                          src={item.avatar}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                        />
                        <span className="text-xs sm:text-sm font-bold text-white truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#34D399] tabular-nums shrink-0">
                        +{item.total.toLocaleString()} Beans
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[#9B95B0] py-6 text-center">
                    Gift receiver rankings update in real time once creators receive gifts.
                  </p>
                ))}

              {lbKind === 'rooms' &&
                (popularRooms.length > 0 ? (
                  popularRooms.map((item, idx) => (
                    <button
                      key={item.roomId}
                      type="button"
                      onClick={() => onOpenRoom(item.roomId)}
                      className="w-full p-2.5 rounded-xl bg-[#191627] border border-white/10 hover:border-[#8B5CF6] flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-extrabold text-[#FBBF24] tabular-nums">
                          #{idx + 1}
                        </span>
                        <Radio
                          size={15}
                          className={item.isLive ? 'text-[#EC4899] shrink-0' : 'text-[#9B95B0] shrink-0'}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-white truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#9B95B0] truncate">
                            Host: {item.hostName} · {item.isLive ? 'LIVE' : item.roomType}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#34D399] tabular-nums shrink-0">
                        +{item.score.toLocaleString()} Beans
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-[#9B95B0] py-6 text-center">
                    No qualifying room Beans recorded in this {lbPeriod} window yet.
                  </p>
                ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
