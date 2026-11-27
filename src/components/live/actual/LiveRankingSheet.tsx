import { memo, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Clock,
  Crown,
  Flame,
  Gem,
  HelpCircle,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type {
  GiftTransaction,
  LiveRoom,
  MemberDirectoryProfile,
  UserAccount,
} from '../../../types/community';
import { getPeriodStartMs } from '../../../utils/missionTracking';
import { BeanIcon } from './BeanBadge';

export type RankingMainTab = 'room' | 'popularity' | 'rich';
export type RankingPeriodTab = 'hourly' | 'daily' | 'weekly';

interface LiveRankingSheetProps {
  open: boolean;
  initialTab?: RankingMainTab;
  activeRoom: LiveRoom;
  rooms: LiveRoom[];
  members: MemberDirectoryProfile[];
  giftTransactions: GiftTransaction[];
  myAccount: UserAccount;
  onClose: () => void;
  onOpenGiftToHost: () => void;
  onTapUserProfile?: (uid: string) => void;
}

interface RankRowItem {
  uid: string;
  name: string;
  avatar: string;
  score: number;
  subLabel: string;
  level?: number;
  isCurrentRoom?: boolean;
}

function formatCountdown(period: RankingPeriodTab, nowMs: number): string {
  const d = new Date(nowMs);
  let targetMs = nowMs;
  if (period === 'hourly') {
    const next = new Date(d);
    next.setMinutes(60, 0, 0);
    targetMs = next.getTime();
  } else if (period === 'daily') {
    const next = new Date(d);
    next.setHours(24, 0, 0, 0);
    targetMs = next.getTime();
  } else {
    const next = new Date(d);
    const day = next.getDay();
    const daysLeft = day === 0 ? 1 : 8 - day;
    next.setDate(next.getDate() + daysLeft);
    next.setHours(0, 0, 0, 0);
    targetMs = next.getTime();
  }

  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(days).padStart(2, '0')}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

const LiveRankingSheetContent = memo(function LiveRankingSheetContent({
  initialTab = 'room',
  activeRoom,
  rooms,
  members,
  giftTransactions,
  myAccount,
  onClose,
  onOpenGiftToHost,
  onTapUserProfile,
}: Omit<LiveRankingSheetProps, 'open'>) {
  const [mainTab, setMainTab] = useState<RankingMainTab>(initialTab);
  const [periodTab, setPeriodTab] = useState<RankingPeriodTab>('hourly');
  const [showRules, setShowRules] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const periodStartMs = getPeriodStartMs(periodTab, nowMs);

  const memberMap = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) map.set(m.uid, m);
    return map;
  }, [members]);

  const rankedItems = useMemo<RankRowItem[]>(() => {
    if (mainTab === 'room') {
      const txBeansByRoom = new Map<string, number>();
      for (const tx of giftTransactions) {
        const createdMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
        if (createdMs < periodStartMs) continue;
        if (!tx.roomId) continue;
        const share = Math.max(
          0,
          Number(tx.creatorShare ?? Math.round((tx.diamondCost ?? 0) * 0.7))
        );
        txBeansByRoom.set(tx.roomId, (txBeansByRoom.get(tx.roomId) ?? 0) + share);
      }

      const activePool = rooms.filter((r) => r.isActive);
      const uniqueRooms = activePool.some((r) => r.id === activeRoom.id)
        ? activePool
        : [activeRoom, ...activePool];

      return uniqueRooms
        .map((r) => {
          const periodTxScore = txBeansByRoom.get(r.id) ?? 0;
          const roomCreatedMs = r.createdAt ? r.createdAt.toMillis() : 0;
          const startedInsideWindow = roomCreatedMs >= periodStartMs;
          const fallbackRoomScore = startedInsideWindow
            ? Math.max(0, Math.round((r.diamondScore ?? 0) * 0.7)) +
              Math.max(0, r.heartCount ?? 0)
            : periodTab === 'daily' || periodTab === 'weekly'
              ? Math.max(0, r.heartCount ?? 0)
              : 0;
          const score = Math.max(
            periodTxScore + (startedInsideWindow ? Math.max(0, r.heartCount ?? 0) : 0),
            fallbackRoomScore
          );
          const hostMember = memberMap.get(r.hostUid);
          return {
            uid: r.hostUid,
            name: hostMember?.displayName || r.hostName,
            avatar:
              hostMember?.profilePicture ||
              r.hostAvatar ||
              r.coverUrl ||
              '/hiraya-emblem.svg',
            score,
            subLabel: r.title || r.category || 'Live Room',
            level: hostMember?.userLevel,
            isCurrentRoom: r.id === activeRoom.id,
          };
        })
        .sort((a, b) => b.score - a.score);
    }

    if (mainTab === 'popularity') {
      const totals = new Map<string, { score: number; name: string }>();
      for (const tx of giftTransactions) {
        const createdMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
        if (createdMs < periodStartMs) continue;
        if (!tx.receiverUid) continue;
        const curr = totals.get(tx.receiverUid) ?? {
          score: 0,
          name: tx.receiverName || 'Creator',
        };
        curr.score += Math.max(0, Number(tx.creatorShare ?? tx.diamondCost ?? 0));
        totals.set(tx.receiverUid, curr);
      }

      if (!totals.has(activeRoom.hostUid)) {
        totals.set(activeRoom.hostUid, {
          score: 0,
          name: activeRoom.hostName,
        });
      }

      return Array.from(totals.entries())
        .map(([uid, info]) => {
          const m = memberMap.get(uid);
          return {
            uid,
            name: m?.displayName || info.name,
            avatar: m?.profilePicture || '/hiraya-emblem.svg',
            score: info.score,
            subLabel: m?.familyName ? `${m.familyName}` : 'Creator',
            level: m?.userLevel,
            isCurrentRoom: uid === activeRoom.hostUid,
          };
        })
        .sort((a, b) => b.score - a.score);
    }

    // Rich Rank (Top Senders / Supporters strictly within period window)
    const senderTotals = new Map<string, { score: number; name: string }>();
    for (const tx of giftTransactions) {
      const createdMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
      if (createdMs < periodStartMs) continue;
      if (!tx.senderUid) continue;
      const curr = senderTotals.get(tx.senderUid) ?? {
        score: 0,
        name: tx.senderName || 'Supporter',
      };
      curr.score += Math.max(0, Number(tx.diamondCost ?? 0));
      senderTotals.set(tx.senderUid, curr);
    }
    if (!senderTotals.has(myAccount.uid)) {
      senderTotals.set(myAccount.uid, {
        score: 0,
        name: myAccount.displayName,
      });
    }

    return Array.from(senderTotals.entries())
      .map(([uid, info]) => {
        const m = memberMap.get(uid);
        return {
          uid,
          name: m?.displayName || info.name,
          avatar: m?.profilePicture || '/hiraya-emblem.svg',
          score: info.score,
          subLabel:
            (m?.vipLevel ?? 0) > 0
              ? `VIP ${m?.vipLevel}`
              : m?.familyRole || 'Supporter',
          level: m?.userLevel,
          isCurrentRoom: uid === myAccount.uid,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [
    mainTab,
    periodTab,
    periodStartMs,
    rooms,
    activeRoom,
    giftTransactions,
    memberMap,
    myAccount.uid,
    myAccount.displayName,
  ]);

  const topThree = rankedItems.slice(0, 3);
  const restItems = rankedItems.slice(3, 25);
  const myTargetIndex = rankedItems.findIndex((item) =>
    mainTab === 'rich'
      ? item.uid === myAccount.uid
      : item.uid === activeRoom.hostUid
  );
  const myRow = myTargetIndex >= 0 ? rankedItems[myTargetIndex] : null;
  const topOneScore = rankedItems[0]?.score ?? 0;
  const neededForTopOne = myRow
    ? Math.max(1, topOneScore - myRow.score + 1)
    : topOneScore + 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Rankings"
      className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hiraya-sheet-in w-full max-w-[540px] rounded-t-3xl bg-white text-[#1E103C] border-t border-[#EDE9FE] shadow-[0_-12px_40px_rgba(30,16,60,0.22)] flex flex-col max-h-[80vh] overflow-hidden"
      >
        {/* Top White Header Tabs */}
        <div className="px-4 pt-3.5 pb-0 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0 bg-white">
          <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'room', label: 'Room Rank' },
                { id: 'popularity', label: 'Popularity Rank' },
                { id: 'rich', label: 'Rich Rank' },
              ] as const
            ).map((tab) => {
              const active = mainTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMainTab(tab.id)}
                  className={`relative pb-3 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'font-extrabold text-[#1E103C]'
                      : 'font-semibold text-slate-400 hover:text-[#6D28D9]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[3px] rounded-full bg-[#7C3AED]" />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ranking sheet"
            className="w-8 h-8 mb-1 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Period Sub-Pills & Countdown */}
        <div className="px-4 py-2.5 bg-[#FAF8FE] border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            {(['hourly', 'daily', 'weekly'] as const).map((p) => {
              const active = periodTab === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriodTab(p)}
                  className={`px-3.5 py-1 min-h-[34px] rounded-full text-[11px] font-bold capitalize cursor-pointer transition-colors border ${
                    active
                      ? 'bg-[#EDE9FE] border-[#C4B5FD] text-[#6D28D9]'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-[#F5F2FA]'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#6D28D9] tabular-nums">
              <Clock size={11} className="text-[#7C3AED]" />
              <span>{formatCountdown(periodTab, nowMs)}</span>
            </span>
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              aria-label="Ranking rules"
              className="w-6 h-6 rounded-full bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#6D28D9] flex items-center justify-center cursor-pointer"
            >
              <HelpCircle size={12} />
            </button>
          </div>
        </div>

        {showRules && (
          <div className="mx-4 mt-2 rounded-2xl bg-[#F5F2FA] border border-[#DDD6FE] px-3 py-2 text-[11px] text-[#3B2667] leading-relaxed shrink-0">
            <strong className="text-[#6D28D9]">HIRAYA Ranking Rules:</strong>{' '}
            Rankings reset cleanly at the top of each hour, midnight (daily),
            and Monday (weekly). Room Rank counts verified beans &amp; hearts
            earned during the selected window; Popularity tracks creator beans
            received; Rich Rank tracks supporter diamonds gifted.
          </div>
        )}

        {/* Scrollable Podium & Ranked List */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 space-y-3 bg-white">
          {/* Top 3 Podium */}
          {topThree.length > 0 && (
            <div className="grid grid-cols-3 gap-2 items-end pt-3 pb-1">
              {[1, 0, 2].map((podiumIdx) => {
                const item = topThree[podiumIdx];
                if (!item) {
                  return (
                    <div
                      key={podiumIdx}
                      className="h-28 rounded-2xl bg-[#FAF8FE] border border-[#EDE9FE]"
                    />
                  );
                }
                const rank = podiumIdx + 1;
                const isFirst = rank === 1;
                const cardStyle = isFirst
                  ? 'bg-gradient-to-b from-[#FAF5FF] via-[#F3EEFF] to-white border-[#7C3AED] pb-3 pt-4 shadow-[0_6px_20px_rgba(124,58,237,0.16)]'
                  : rank === 2
                    ? 'bg-gradient-to-b from-[#F8FAFC] to-white border-[#C4B5FD] py-2.5'
                    : 'bg-gradient-to-b from-[#FDF4FF] to-white border-[#F0ABFC]/70 py-2';
                const badgeColor = isFirst
                  ? 'bg-[#7C3AED] text-white'
                  : rank === 2
                    ? 'bg-[#EDE9FE] text-[#6D28D9]'
                    : 'bg-fuchsia-100 text-fuchsia-800';

                return (
                  <button
                    key={`${item.uid}-${rank}`}
                    type="button"
                    onClick={() => onTapUserProfile?.(item.uid)}
                    className={`rounded-2xl border px-2 flex flex-col items-center text-center cursor-pointer transition-transform active:scale-95 ${cardStyle}`}
                  >
                    <div className="relative mb-1.5">
                      {isFirst && (
                        <Crown
                          size={15}
                          className="text-[#F59E0B] fill-[#FDE047] mx-auto -mb-1"
                        />
                      )}
                      <img
                        src={item.avatar}
                        alt={item.name}
                        className={`${
                          isFirst ? 'w-14 h-14' : 'w-11 h-11'
                        } rounded-full object-cover border-2 ${
                          isFirst
                            ? 'border-[#7C3AED]'
                            : rank === 2
                              ? 'border-[#C4B5FD]'
                              : 'border-[#E879F9]'
                        } bg-[#FAF8FE]`}
                      />
                      <span
                        className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0 rounded-full text-[9px] font-black leading-tight shadow-xs ${badgeColor}`}
                      >
                        Top {rank}
                      </span>
                    </div>

                    <p className="text-[11px] font-bold text-[#1E103C] truncate w-full mt-1">
                      {item.name}
                    </p>
                    <p className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#6D28D9] tabular-nums">
                      {mainTab === 'rich' ? (
                        <Gem size={9.5} className="text-[#7C3AED]" />
                      ) : (
                        <BeanIcon size={9.5} />
                      )}
                      <span>{item.score.toLocaleString()}</span>
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Champion Highlight Banner */}
          {(mainTab === 'popularity' || mainTab === 'rich') &&
            rankedItems[0] &&
            rankedItems[0].score > 0 && (
              <div className="rounded-2xl bg-gradient-to-r from-[#F3EEFF] via-[#FAF5FF] to-[#FDF4FF] border border-[#DDD6FE] px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Award size={15} className="text-[#7C3AED] shrink-0" />
                  <span className="text-[11px] font-bold text-[#4C1D95] truncate">
                    {periodTab.charAt(0).toUpperCase() + periodTab.slice(1)}{' '}
                    Leader: {rankedItems[0].name}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[10px] font-extrabold text-[#6D28D9] border border-[#DDD6FE] shrink-0">
                  <Sparkles size={10} />
                  Hall of Fame
                </span>
              </div>
            )}

          {/* Rank #4+ List */}
          {restItems.length > 0 ? (
            <div className="space-y-1.5">
              {restItems.map((item, idx) => {
                const rank = idx + 4;
                return (
                  <button
                    key={`${item.uid}-${rank}`}
                    type="button"
                    onClick={() => onTapUserProfile?.(item.uid)}
                    className={`w-full px-3 py-2 rounded-2xl border flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                      item.isCurrentRoom
                        ? 'bg-[#F3EEFF] border-[#7C3AED]'
                        : 'bg-white hover:bg-[#FAF8FE] border-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="w-5 text-center text-xs font-extrabold text-slate-400 tabular-nums shrink-0">
                        {rank}
                      </span>
                      <img
                        src={item.avatar}
                        alt={item.name}
                        className="w-9 h-9 rounded-full object-cover border border-[#EDE9FE] shrink-0 bg-[#FAF8FE]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-[#1E103C] truncate">
                            {item.name}
                          </p>
                          {typeof item.level === 'number' && item.level > 0 && (
                            <span className="px-1.5 py-0 rounded-full bg-[#F3EEFF] border border-[#DDD6FE] text-[9px] font-extrabold text-[#6D28D9] tabular-nums shrink-0">
                              Lv.{item.level}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 truncate">
                          {item.subLabel}
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1 text-xs font-extrabold text-[#6D28D9] tabular-nums shrink-0">
                      {mainTab === 'rich' ? (
                        <Gem size={11} className="text-[#7C3AED]" />
                      ) : (
                        <BeanIcon size={11} />
                      )}
                      <span>{item.score.toLocaleString()}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : rankedItems.length <= 3 ? (
            <div className="py-5 text-center space-y-1">
              <Trophy size={22} className="text-[#7C3AED] mx-auto" />
              <p className="text-xs font-bold text-slate-700">
                Send gifts &amp; likes to climb the {periodTab} podium!
              </p>
            </div>
          ) : null}
        </div>

        {/* Sticky Bottom Own Rank + CTA Bar */}
        <div className="px-4 py-2.5 border-t border-slate-100 bg-white flex items-center justify-between gap-2 shrink-0 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-6 h-6 rounded-full bg-[#F3EEFF] border border-[#DDD6FE] text-[11px] font-extrabold text-[#6D28D9] flex items-center justify-center tabular-nums shrink-0">
              {myTargetIndex >= 0 ? myTargetIndex + 1 : '-'}
            </span>
            <img
              src={myRow?.avatar || activeRoom.hostAvatar || '/hiraya-emblem.svg'}
              alt={myRow?.name || activeRoom.hostName}
              className="w-8 h-8 rounded-full object-cover border border-[#C4B5FD] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1E103C] truncate">
                {myRow?.name || activeRoom.hostName}
              </p>
              <p className="text-[10px] text-slate-500 tabular-nums">
                {myTargetIndex === 0 && (myRow?.score ?? 0) > 0 ? (
                  <span className="text-[#6D28D9] font-bold inline-flex items-center gap-0.5">
                    <Flame size={10} /> Currently #1!
                  </span>
                ) : topOneScore === 0 ? (
                  <span>Send a gift to claim #1!</span>
                ) : (
                  <span>Need {neededForTopOne.toLocaleString()} for Top 1</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGiftToHost();
              }}
              className="px-4 h-9 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:brightness-105 text-[11px] font-extrabold text-white shadow-[0_4px_14px_rgba(124,58,237,0.3)] cursor-pointer active:scale-95 transition-transform"
            >
              Gift Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export const LiveRankingSheet = memo(function LiveRankingSheet(
  props: LiveRankingSheetProps
) {
  if (!props.open) return null;
  return <LiveRankingSheetContent {...props} />;
});
