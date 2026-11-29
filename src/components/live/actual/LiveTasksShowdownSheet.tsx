import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Gem,
  Gift,
  Heart,
  Loader2,
  Sparkles,
  Star,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  GiftTransaction,
  LiveRoom,
  LiveRoomSeat,
  MemberDirectoryProfile,
  RoomDailyTaskDoc,
  RoomHeatListEntry,
  UserAccount,
} from '../../../types/community';
import {
  computeRoomTaskStats,
  getManilaDailyResetCountdown,
  getManilaWeekdayIndex,
} from '../../../utils/missionTracking';
import {
  claimRoomDailyTaskReward,
  fetchLiveHeatList,
  fetchRoomDailyTaskState,
} from '../../../services/hirayaEconomyService';
import { BeanIcon } from './BeanBadge';

export type TasksShowdownTab = 'showdown' | 'daily_task' | 'heat_list';

interface LiveTasksShowdownSheetProps {
  open: boolean;
  initialTab?: TasksShowdownTab;
  room: LiveRoom;
  rooms?: LiveRoom[];
  members?: MemberDirectoryProfile[];
  seats: LiveRoomSeat[];
  giftTransactions: GiftTransaction[];
  heartCount: number;
  dailyTaskDoc?: RoomDailyTaskDoc | null;
  myAccount: UserAccount;
  isSeatedGuest: boolean;
  isHost: boolean;
  onClose: () => void;
  onOpenGiftDrawer: () => void;
  onSendHeartTap: () => void;
  onJoinOpenSeat: () => void;
  onTapUserProfile?: (uid: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const LiveTasksShowdownSheetContent = memo(function LiveTasksShowdownSheetContent({
  initialTab = 'daily_task',
  room,
  rooms = [],
  members = [],
  seats,
  giftTransactions,
  heartCount,
  dailyTaskDoc = null,
  myAccount,
  isSeatedGuest,
  isHost,
  onClose,
  onOpenGiftDrawer,
  onSendHeartTap,
  onJoinOpenSeat,
  onTapUserProfile,
}: Omit<LiveTasksShowdownSheetProps, 'open'>) {
  const [activeTab, setActiveTab] = useState<TasksShowdownTab>(initialTab);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(() =>
    getManilaWeekdayIndex()
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [serverTaskDoc, setServerTaskDoc] = useState<RoomDailyTaskDoc | null>(null);
  const [serverHeatRooms, setServerHeatRooms] = useState<RoomHeatListEntry[]>([]);
  const [claimingReward, setClaimingReward] = useState<'room' | 'participant' | null>(null);
  const [rewardFeedback, setRewardFeedback] = useState<string | null>(null);
  const [rewardError, setRewardError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchRoomDailyTaskState(room.id)
      .then((docState) => {
        if (!cancelled) {
          setServerTaskDoc(docState);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [room.id]);

  useEffect(() => {
    if (activeTab !== 'heat_list') return;
    let cancelled = false;
    void fetchLiveHeatList(50)
      .then((list) => {
        if (!cancelled) {
          setServerHeatRooms(list);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, room.id]);

  const effectiveDailyTask = useMemo<RoomDailyTaskDoc | null>(() => {
    if (!dailyTaskDoc && !serverTaskDoc) return null;
    if (!dailyTaskDoc) return serverTaskDoc;
    if (!serverTaskDoc || serverTaskDoc.dateKey !== dailyTaskDoc.dateKey) {
      return dailyTaskDoc;
    }
    return {
      ...serverTaskDoc,
      ...dailyTaskDoc,
      beansReceived: Math.max(dailyTaskDoc.beansReceived, serverTaskDoc.beansReceived),
      uniqueGiversCount: Math.max(
        dailyTaskDoc.uniqueGiversCount,
        serverTaskDoc.uniqueGiversCount
      ),
      uniqueGuestsCount: Math.max(
        dailyTaskDoc.uniqueGuestsCount,
        serverTaskDoc.uniqueGuestsCount
      ),
      heartCount: Math.max(dailyTaskDoc.heartCount, serverTaskDoc.heartCount),
      hostRewardClaimed: Boolean(
        dailyTaskDoc.hostRewardClaimed || serverTaskDoc.hostRewardClaimed
      ),
      viewerIsEligibleParticipant: Boolean(
        dailyTaskDoc.viewerIsEligibleParticipant ||
          serverTaskDoc.viewerIsEligibleParticipant
      ),
      participantRewardClaimedByViewer: Boolean(
        dailyTaskDoc.participantRewardClaimedByViewer ||
          serverTaskDoc.participantRewardClaimedByViewer
      ),
    };
  }, [dailyTaskDoc, serverTaskDoc]);

  const roomStats = useMemo(
    () =>
      computeRoomTaskStats(room, giftTransactions, seats.length, heartCount, {
        dailyTaskDoc: effectiveDailyTask,
        nowMs,
      }),
    [room, giftTransactions, seats.length, heartCount, effectiveDailyTask, nowMs]
  );

  const memberByUid = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) map.set(m.uid, m);
    return map;
  }, [members]);

  const handleClaimReward = useCallback(
    async (rewardType: 'room' | 'participant') => {
      if (claimingReward) return;
      setClaimingReward(rewardType);
      setRewardFeedback(null);
      setRewardError(null);
      try {
        const res = await claimRoomDailyTaskReward(room.id, rewardType);
        setServerTaskDoc((prev) =>
          prev
            ? {
                ...prev,
                hostRewardClaimed:
                  rewardType === 'room' ? true : prev.hostRewardClaimed,
                participantRewardClaimedByViewer:
                  rewardType === 'participant'
                    ? true
                    : prev.participantRewardClaimedByViewer,
              }
            : prev
        );
        void fetchRoomDailyTaskState(room.id)
          .then((fresh) => {
            if (fresh) setServerTaskDoc(fresh);
          })
          .catch(() => {});
        setRewardFeedback(
          rewardType === 'room'
            ? `Room Reward claimed! +${res.rewardDiamonds} 💎 added to host wallet.`
            : `Participant Reward claimed! +${res.rewardDiamonds} 💎 added to your wallet.`
        );
      } catch (err) {
        setRewardError(
          err instanceof Error ? err.message : 'Unable to claim daily task reward.'
        );
      } finally {
        setClaimingReward(null);
      }
    },
    [claimingReward, room.id]
  );

  // Real-time Heat List ranked strictly by server-authoritative active heat_score descending
  const heatRankedRooms = useMemo(() => {
    const serverById = new Map<string, RoomHeatListEntry>();
    for (const entry of serverHeatRooms) {
      serverById.set(entry.id, entry);
    }

    const activePool = rooms.filter((r) => r.isActive);
    const pool = activePool.some((r) => r.id === room.id)
      ? activePool
      : [room, ...activePool];

    const merged = pool.map((r) => {
      const hostM = memberByUid.get(r.hostUid);
      const serverItem = serverById.get(r.id);
      const localHeat = Math.max(0, Math.round(r.heatScore ?? 0));
      const serverHeat = Math.max(0, Math.round(serverItem?.heatScore ?? 0));
      const heatScore = Math.max(localHeat, serverHeat);
      return {
        id: r.id,
        hostUid: r.hostUid,
        hostName: hostM?.displayName || serverItem?.hostName || r.hostName,
        avatar:
          hostM?.profilePicture ||
          serverItem?.avatar ||
          r.hostAvatar ||
          r.coverUrl ||
          '/hiraya-emblem.svg',
        title: r.title || serverItem?.title || r.category || 'Live Room',
        heat: heatScore,
        diamondScore: Math.max(
          0,
          Math.round(r.diamondScore ?? serverItem?.diamondScore ?? 0)
        ),
        isCurrentRoom: r.id === room.id,
      };
    });

    for (const serverItem of serverHeatRooms) {
      if (merged.some((item) => item.id === serverItem.id)) continue;
      const hostM = memberByUid.get(serverItem.hostUid);
      merged.push({
        id: serverItem.id,
        hostUid: serverItem.hostUid,
        hostName: hostM?.displayName || serverItem.hostName,
        avatar:
          hostM?.profilePicture || serverItem.avatar || '/hiraya-emblem.svg',
        title: serverItem.title || 'Live Room',
        heat: Math.max(0, Math.round(serverItem.heatScore ?? 0)),
        diamondScore: Math.max(0, Math.round(serverItem.diamondScore ?? 0)),
        isCurrentRoom: serverItem.id === room.id,
      });
    }

    return merged.sort(
      (a, b) => b.heat - a.heat || b.diamondScore - a.diamondScore
    );
  }, [rooms, room, memberByUid, serverHeatRooms]);

  const myRoomHeatIndex = heatRankedRooms.findIndex((r) => r.isCurrentRoom);
  const myRoomHeat = myRoomHeatIndex >= 0 ? heatRankedRooms[myRoomHeatIndex] : null;
  const heatTopThree = heatRankedRooms.slice(0, 3);
  const heatRest = heatRankedRooms.slice(3, 20);
  const milestones = [10, 20, 30, 40, 50];

  const isEligibleParticipant = useMemo(() => {
    if (isHost) return false;
    if (effectiveDailyTask?.viewerIsEligibleParticipant) return true;
    if (isSeatedGuest) return true;
    const todayKey = roomStats.dateKey;
    return giftTransactions.some((tx) => {
      if (tx.roomId !== room.id || tx.senderUid !== myAccount.uid) return false;
      const txMs = Date.parse(tx.createdAtIso);
      if (!Number.isFinite(txMs)) return true;
      const d = new Date(txMs + 8 * 60 * 60 * 1000);
      const txDateKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(
        2,
        '0'
      )}-${String(d.getUTCDate()).padStart(2, '0')}`;
      return txDateKey === todayKey;
    });
  }, [
    isHost,
    effectiveDailyTask?.viewerIsEligibleParticipant,
    isSeatedGuest,
    roomStats.dateKey,
    giftTransactions,
    room.id,
    myAccount.uid,
  ]);

  const roomRewardClaimed = Boolean(effectiveDailyTask?.hostRewardClaimed);
  const participantRewardClaimed = Boolean(
    effectiveDailyTask?.participantRewardClaimedByViewer
  );
  const roomRewardUnlocked = roomStats.cappedPoints >= 50;
  const participantRewardUnlocked = roomStats.cappedPoints >= 30;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Showdown, Daily Task and Heat List"
      className="fixed inset-0 z-[80] bg-black/58 flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hiraya-sheet-in w-full max-w-[540px] rounded-t-3xl bg-[#221E32] text-[#F8FAFC] border-t border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.45)] flex flex-col max-h-[80vh] overflow-hidden"
      >
        {/* Top Header Tabs */}
        <div className="px-4 pt-3.5 pb-0 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#221E32]">
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'showdown', label: 'Showdown' },
                { id: 'daily_task', label: 'Daily Task' },
                { id: 'heat_list', label: 'Real-time Heat List' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative pb-3 text-[12.5px] whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'font-extrabold text-white'
                      : 'font-semibold text-[#9B95B0] hover:text-[#C084FC]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[3px] rounded-full bg-[#C084FC]" />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tasks sheet"
            className="w-8 h-8 mb-1 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* BODY: DAILY TASK */}
        {activeTab === 'daily_task' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5 bg-[#161423] pb-[max(1rem,env(safe-area-inset-bottom))]">
            {/* Purple Header Card + 5-Star Track */}
            <div className="rounded-2xl bg-gradient-to-br from-[#2B1B4D] via-[#221E32] to-[#191627] border border-[#7C3AED]/40 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Sparkles size={13} className="text-[#C084FC]" />
                    <span>Complete missions to get room rewards!</span>
                  </p>
                  <p className="text-[10.5px] font-semibold text-[#D8B4FE] mt-0.5 tabular-nums">
                    Progress: {roomStats.cappedPoints} / 50 Stars
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7C3AED] text-[11px] font-extrabold text-white tabular-nums shrink-0 shadow-xs">
                  <Star size={11} className="fill-[#FDE047] text-[#FDE047]" />
                  {roomStats.cappedPoints}/50
                </span>
              </div>

              {/* 5-Star Milestone Track */}
              <div className="relative pt-1 pb-0.5">
                <div className="h-2 rounded-full bg-[#161423] border border-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] transition-[width] duration-300"
                    style={{ width: `${(roomStats.cappedPoints / 50) * 100}%` }}
                  />
                </div>
                <div className="flex items-center justify-between mt-1.5">
                  {milestones.map((m) => {
                    const reached = roomStats.cappedPoints >= m;
                    return (
                      <div key={m} className="flex flex-col items-center gap-0.5">
                        <span
                          className={`w-5.5 h-5.5 rounded-full flex items-center justify-center border ${
                            reached
                              ? 'bg-[#7C3AED] border-[#C084FC] text-[#FDE047]'
                              : 'bg-[#191627] border-white/15 text-[#9B95B0]'
                          }`}
                        >
                          <Star size={10} className={reached ? 'fill-[#FDE047]' : ''} />
                        </span>
                        <span className="text-[9.5px] font-bold text-[#E2DFF0] tabular-nums">
                          {m}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mission Cards */}
            <div className="space-y-2">
              <div className="rounded-2xl border border-white/10 bg-[#221E32] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#7C3AED]/20 border border-[#C084FC]/30 text-[#C084FC] flex items-center justify-center shrink-0">
                    <BeanIcon size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">
                      Receiving Beans (+15★)
                    </p>
                    <p className="text-[10.5px] text-[#9B95B0] tabular-nums">
                      {Math.min(100, roomStats.totalBeans).toLocaleString()} / 100 Beans earned
                    </p>
                  </div>
                </div>
                {roomStats.totalBeans >= 100 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-bold shrink-0">
                    <CheckCircle2 size={12} /> Done
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenGiftDrawer();
                    }}
                    className="px-4 h-8 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[11px] font-extrabold text-white cursor-pointer shrink-0 active:scale-95 transition-transform"
                  >
                    Send
                  </button>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#221E32] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#7C3AED]/20 border border-[#C084FC]/30 text-[#C084FC] flex items-center justify-center shrink-0">
                    <Gift size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">
                      Number of gift-givers (+15★)
                    </p>
                    <p className="text-[10.5px] text-[#9B95B0] tabular-nums">
                      {Math.min(3, roomStats.giverCount)} / 3 Supporter{roomStats.giverCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                {roomStats.giverCount >= 3 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-bold shrink-0">
                    <CheckCircle2 size={12} /> Done
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenGiftDrawer();
                    }}
                    className="px-4 h-8 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[11px] font-extrabold text-white cursor-pointer shrink-0 active:scale-95 transition-transform"
                  >
                    Send
                  </button>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#221E32] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#7C3AED]/20 border border-[#C084FC]/30 text-[#C084FC] flex items-center justify-center shrink-0">
                    <Users size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">
                      Number of guests (+10★)
                    </p>
                    <p className="text-[10.5px] text-[#9B95B0] tabular-nums">
                      {Math.min(2, roomStats.guestCount)} / 2 Seated Guest(s)
                    </p>
                  </div>
                </div>
                {roomStats.guestCount >= 2 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-bold shrink-0">
                    <CheckCircle2 size={12} /> Done
                  </span>
                ) : isSeatedGuest || isHost ? (
                  <span className="px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#C084FC]/30 text-[#D8B4FE] text-[10.5px] font-bold shrink-0">
                    On Stage
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJoinOpenSeat();
                    }}
                    className="px-4 h-8 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[11px] font-extrabold text-white cursor-pointer shrink-0 active:scale-95 transition-transform"
                  >
                    Join
                  </button>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#221E32] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-400 flex items-center justify-center shrink-0">
                    <Heart size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">
                      Room Likes (+10★)
                    </p>
                    <p className="text-[10.5px] text-[#9B95B0] tabular-nums">
                      {Math.min(30, roomStats.heartCount)} / 30 Hearts sent
                    </p>
                  </div>
                </div>
                {roomStats.heartCount >= 30 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-bold shrink-0">
                    <CheckCircle2 size={12} /> Done
                  </span>
                ) : isHost ? (
                  <span className="px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#C084FC]/30 text-[#D8B4FE] text-[10.5px] font-bold shrink-0">
                    Viewers Only
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onSendHeartTap}
                    className="px-4 h-8 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-[11px] font-extrabold text-white cursor-pointer shrink-0 active:scale-95 transition-transform"
                  >
                    Like
                  </button>
                )}
              </div>
            </div>

            {/* Task Completion Reward */}
            <div className="pt-1 space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-extrabold text-white">
                  Task completion reward
                </span>
                <span className="inline-flex items-center gap-1 text-[#C084FC] font-bold tabular-nums">
                  <Clock size={11} />
                  Manila reset: {getManilaDailyResetCountdown(nowMs)}
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {WEEKDAYS.map((day, idx) => {
                  const selected = selectedDayIdx === idx;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDayIdx(idx)}
                      className={`py-1.5 rounded-xl text-[10.5px] font-bold cursor-pointer transition-colors border ${
                        selected
                          ? 'bg-[#7C3AED] border-[#7C3AED] text-white shadow-xs'
                          : 'bg-[#221E32] border-white/10 text-[#B8B2CC] hover:bg-[#2C2740]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              {(rewardFeedback || rewardError) && (
                <div
                  className={`rounded-xl px-3 py-2 text-[11px] font-semibold border ${
                    rewardError
                      ? 'bg-rose-500/15 border-rose-400/30 text-rose-200'
                      : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                  }`}
                >
                  {rewardError || rewardFeedback}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-white/10 bg-[#221E32] p-2.5 flex flex-col justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#C084FC]">
                      Room Rewards ({WEEKDAYS[selectedDayIdx]})
                    </p>
                    <p className="text-xs font-bold text-white flex items-center gap-1">
                      <Gem size={12} className="text-[#C084FC] shrink-0" />
                      <span>+25 Diamonds (Host)</span>
                    </p>
                    <p className="text-[10px] text-[#9B95B0]">
                      Unlocked at 50★ + Purple Spotlight
                    </p>
                  </div>
                  {roomRewardClaimed ? (
                    <span className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold">
                      <CheckCircle2 size={11} /> Claimed ✓
                    </span>
                  ) : !isHost ? (
                    <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#191627] border border-white/10 text-[#9B95B0] text-[10px] font-bold">
                      Host Only
                    </span>
                  ) : roomRewardUnlocked ? (
                    <button
                      type="button"
                      disabled={claimingReward !== null}
                      onClick={() => void handleClaimReward('room')}
                      className="w-full h-7 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[10.5px] font-extrabold cursor-pointer flex items-center justify-center gap-1 disabled:opacity-60"
                    >
                      {claimingReward === 'room' && (
                        <Loader2 size={11} className="animate-spin" />
                      )}
                      <span>Claim +25 💎</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#191627] border border-white/10 text-[#D8B4FE] text-[10px] font-bold">
                      Requires 50★ ({roomStats.cappedPoints}/50)
                    </span>
                  )}
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#221E32] p-2.5 flex flex-col justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#C084FC]">
                      Participant Rewards
                    </p>
                    <p className="text-xs font-bold text-white flex items-center gap-1">
                      <Gem size={12} className="text-[#C084FC] shrink-0" />
                      <span>+15 Diamonds (Once)</span>
                    </p>
                    <p className="text-[10px] text-[#9B95B0]">
                      Unlocked at 30★ for gifters &amp; seated guests
                    </p>
                  </div>
                  {participantRewardClaimed ? (
                    <span className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold">
                      <CheckCircle2 size={11} /> Claimed ✓
                    </span>
                  ) : isHost ? (
                    <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#191627] border border-white/10 text-[#9B95B0] text-[10px] font-bold">
                      Contributors Only
                    </span>
                  ) : !participantRewardUnlocked ? (
                    <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#191627] border border-white/10 text-[#D8B4FE] text-[10px] font-bold">
                      Requires 30★ ({roomStats.cappedPoints}/30)
                    </span>
                  ) : isEligibleParticipant ? (
                    <button
                      type="button"
                      disabled={claimingReward !== null}
                      onClick={() => void handleClaimReward('participant')}
                      className="w-full h-7 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[10.5px] font-extrabold cursor-pointer flex items-center justify-center gap-1 disabled:opacity-60"
                    >
                      {claimingReward === 'participant' && (
                        <Loader2 size={11} className="animate-spin" />
                      )}
                      <span>Claim +15 💎</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center justify-center px-2 py-1 rounded-full bg-[#191627] border border-white/10 text-[#9B95B0] text-[9.5px] font-bold text-center">
                      Join seat or send gift to qualify
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* BODY: SHOWDOWN (Cosmic Hiraya Purple Hero Card) */}
        {activeTab === 'showdown' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5 bg-[#161423] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="rounded-2xl bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#6D28D9] p-4 space-y-3 text-white shadow-[0_8px_24px_rgba(109,40,217,0.28)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={room.hostAvatar || '/hiraya-emblem.svg'}
                    alt={room.hostName}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border-2 border-[#F4D06F]"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white truncate">
                      {room.hostName}&apos;s Stage
                    </p>
                    <p className="text-[10.5px] text-[#E9D5FF] tabular-nums">
                      Showdown Power: {roomStats.totalBeans.toLocaleString()} Beans
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 border border-[#F4D06F]/60 text-[11px] font-black text-[#FEF08A] shrink-0">
                  <Crown size={11} />
                  LV.{roomStats.creatorLv}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-[#EDE9FE]">
                  <span>Earn more points to unlock next level</span>
                  <span className="font-bold text-[#FDE047] tabular-nums">
                    {roomStats.nextLvProgress}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FDE047] via-[#F472B6] to-[#C084FC]"
                    style={{ width: `${roomStats.nextLvProgress}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#C084FC] flex items-center gap-1.5">
                <Trophy size={12} className="text-[#C084FC]" />
                <span>Showdown Tier Unlocks</span>
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    lv: 1,
                    title: 'Royal Aura',
                    icon: '💜',
                    desc: 'Seat Badge',
                  },
                  {
                    lv: 5,
                    title: 'Hiraya Wings',
                    icon: '👑',
                    desc: 'Avatar Frame',
                  },
                  {
                    lv: 10,
                    title: 'VIP Ride',
                    icon: '🏎️',
                    desc: 'Room Entry',
                  },
                ].map((rw) => {
                  const unlocked = roomStats.creatorLv >= rw.lv;
                  return (
                    <div
                      key={rw.lv}
                      className={`rounded-2xl p-2.5 border text-center space-y-1 ${
                        unlocked
                          ? 'bg-[#2B1B4D] border-[#C084FC]/60'
                          : 'bg-[#221E32] border-white/10 opacity-85'
                      }`}
                    >
                      <span className="text-xl block">{rw.icon}</span>
                      <p className="text-[11px] font-bold text-white">
                        {rw.title}
                      </p>
                      <p className="text-[9.5px] text-[#9B95B0]">{rw.desc}</p>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                          unlocked
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                            : 'bg-[#191627] border border-white/10 text-[#9B95B0]'
                        }`}
                      >
                        {unlocked ? 'Unlocked' : `LV.${rw.lv}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-[#221E32] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Flame size={15} className="text-[#C084FC] shrink-0" />
                <span className="text-[11px] font-semibold text-[#E2DFF0] truncate">
                  Send gifts in this room to boost Showdown!
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGiftDrawer();
                }}
                className="px-4 h-8 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[11px] font-extrabold text-white cursor-pointer shrink-0 active:scale-95 transition-transform"
              >
                Boost
              </button>
            </div>
          </div>
        )}

        {/* BODY: REAL-TIME HEAT LIST */}
        {activeTab === 'heat_list' && (
          <div className="flex-1 min-h-0 flex flex-col bg-[#161423]">
            <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 space-y-3">
              {heatTopThree.length > 0 && (
                <div className="grid grid-cols-3 gap-2 items-end pt-3 pb-1">
                  {[1, 0, 2].map((podiumIdx) => {
                    const item = heatTopThree[podiumIdx];
                    if (!item) {
                      return (
                        <div
                          key={podiumIdx}
                          className="h-28 rounded-2xl bg-[#221E32] border border-white/10"
                        />
                      );
                    }
                    const rank = podiumIdx + 1;
                    const isFirst = rank === 1;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onTapUserProfile?.(item.hostUid)}
                        className={`rounded-2xl border px-2 flex flex-col items-center text-center cursor-pointer transition-transform active:scale-95 ${
                          isFirst
                            ? 'bg-gradient-to-b from-[#3B1E70] via-[#2B1B4D] to-[#221E32] border-[#C084FC] pb-3 pt-4 shadow-[0_6px_18px_rgba(124,58,237,0.28)]'
                            : 'bg-[#221E32] border-white/10 py-2.5'
                        }`}
                      >
                        <div className="relative mb-1.5">
                          {isFirst && (
                            <Crown
                              size={14}
                              className="text-[#F59E0B] fill-[#FDE047] mx-auto -mb-1"
                            />
                          )}
                          <img
                            src={item.avatar}
                            alt={item.hostName}
                            referrerPolicy="no-referrer"
                            className={`${
                              isFirst ? 'w-13 h-13' : 'w-10.5 h-10.5'
                            } rounded-full object-cover border-2 ${
                              isFirst ? 'border-[#C084FC]' : 'border-[#7C3AED]/60'
                            }`}
                          />
                          <span
                            className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0 rounded-full text-[8.5px] font-black leading-tight ${
                              isFirst
                                ? 'bg-[#7C3AED] text-white'
                                : 'bg-[#191627] border border-white/15 text-[#D8B4FE]'
                            }`}
                          >
                            #{rank}
                          </span>
                        </div>
                        <p className="text-[11px] font-bold text-white truncate w-full mt-1">
                          {item.hostName}
                        </p>
                        <p className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#C084FC] tabular-nums">
                          <Flame size={10} className="text-[#C084FC]" />
                          <span>{item.heat.toLocaleString()}</span>
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                {heatRest.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTapUserProfile?.(item.hostUid)}
                    className={`w-full px-3 py-2 rounded-2xl border flex items-center justify-between gap-2.5 text-left cursor-pointer ${
                      item.isCurrentRoom
                        ? 'bg-[#7C3AED]/20 border-[#C084FC]'
                        : 'bg-[#221E32] hover:bg-[#2C2740] border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="w-5 text-center text-xs font-extrabold text-[#9B95B0] tabular-nums">
                        {idx + 4}
                      </span>
                      <img
                        src={item.avatar}
                        alt={item.hostName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">
                          {item.hostName}
                        </p>
                        <p className="text-[10px] text-[#9B95B0] truncate">
                          {item.title}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C084FC] tabular-nums shrink-0">
                      <Flame size={11} className="text-[#C084FC]" />
                      {item.heat.toLocaleString()}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Sticky Current Room Heat Bar */}
            <div className="px-4 py-2.5 border-t border-white/10 bg-[#221E32] flex items-center justify-between gap-2 shrink-0 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 h-6 rounded-full bg-[#7C3AED]/25 text-[11px] font-extrabold text-[#D8B4FE] flex items-center justify-center tabular-nums shrink-0">
                  {myRoomHeatIndex >= 0 ? myRoomHeatIndex + 1 : '-'}
                </span>
                <img
                  src={myRoomHeat?.avatar || room.hostAvatar || '/hiraya-emblem.svg'}
                  alt={room.hostName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {room.hostName}
                  </p>
                  <p className="text-[10px] text-[#9B95B0] tabular-nums">
                    Heat: {(myRoomHeat?.heat ?? 0).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGiftDrawer();
                }}
                className="px-4 h-8 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-[11px] font-extrabold text-white cursor-pointer shrink-0"
              >
                Heat Up
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

export const LiveTasksShowdownSheet = memo(function LiveTasksShowdownSheet(
  props: LiveTasksShowdownSheetProps
) {
  if (!props.open) return null;
  return <LiveTasksShowdownSheetContent {...props} />;
});
