import { memo, useEffect, useMemo, useState } from 'react';
import { NO_AUTOFILL_INPUT_PROPS } from '../../../utils/noAutofillInputProps';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Check,
  ChevronRight,
  Crown,
  Flag,
  Gem,
  Gift,
  Globe,
  Loader2,
  Lock,
  MessageCircle,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  FollowRelation,
  GiftTransaction,
  LiveRoom,
  LiveRoomSeat,
  LiveRoomViewer,
  MemberDirectoryProfile,
  RankingBadgeSummary,
  UserAccount,
} from '../../../types/community';
import { BeanIcon } from './BeanBadge';
import { toggleFollowUser } from '../../../services/communityService';
import { fetchUserRankingBadges } from '../../../services/rankingService';

import { getPeriodStartMs } from '../../../utils/missionTracking';
import {
  computeVerifiedBeans,
  isValidVerifiedGiftTx,
} from '../../../utils/rankingBadges';
import { MULTI_GUEST_STAGE_PRESETS, type LiveAccessMode } from '../liveSetupTypes';

export interface DisplayViewerEntry {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bigoId?: string;
  familyRole: string;
  familyName?: string;
  userLevel?: number;
  vipLevel?: number;
  isVerifiedBadge?: boolean;
  isHost: boolean;
  isRoomAdmin: boolean;
  isGuestSeated: boolean;
  seatIndex?: number;
  memberProfile?: MemberDirectoryProfile;
}

interface TopGifterEntry {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  totalDiamonds: number;
  giftCount: number;
  familyBadge: string;
  userLevel: number;
  vipLevel: number;
  rank: number;
}

interface ViewerListAndProfileModalProps {
  open: boolean;
  initialProfileUid: string | null;
  room: LiveRoom;
  myAccount: UserAccount;
  viewers: LiveRoomViewer[];
  viewersLoading: boolean;
  viewersError: string | null;
  seats: LiveRoomSeat[];
  members: MemberDirectoryProfile[];
  follows: FollowRelation[];
  giftTransactions?: GiftTransaction[];
  rankingBadgesByUid?: Record<string, RankingBadgeSummary[]>;
  livekitViewerUids: string[];
  onClose: () => void;
  onStartDirectMessage?: (member: MemberDirectoryProfile) => Promise<void> | void;
  onFollowNotification?: (targetName: string, nowFollowing: boolean) => void;
  onOpenGiftToUser?: (uid: string) => void;
  onOpenInviteModal?: () => void;
  onKickSeat?: (seatIndex: number) => void;
  onAdjustMaxSeats?: (nextSeats: number) => Promise<void>;
  onUpdateRoomDetails?: (updates: {
    title?: string;
    category?: string;
    accessMode?: LiveAccessMode;
  }) => Promise<void>;
}

const PAGE_SIZE = 24;

function RankFramedAvatar({
  rank,
  avatarUrl,
  displayName,
}: {
  rank: number;
  avatarUrl: string;
  displayName: string;
}) {
  const src = avatarUrl || '/hiraya-emblem.svg';

  if (rank === 1) {
    return (
      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
        {/* Top 1 Imperial Gold Crown Frame */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#B45309] via-[#FDE047] to-[#F59E0B] p-[2.5px] shadow-[0_0_16px_rgba(250,204,21,0.75)]">
          <div className="w-full h-full rounded-full bg-[#13052E] p-[1.5px]">
            <img
              src={src}
              alt={displayName}
              className="w-full h-full rounded-full object-cover"
            />
          </div>
        </div>
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#D97706] border border-[#FFFBEB] flex items-center justify-center shadow">
          <Crown size={10} className="text-[#451A03]" />
        </span>
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FDE047] text-[#3B0764] text-[8px] font-black leading-tight shadow">
          TOP 1
        </span>
      </div>
    );
  }

  if (rank === 2) {
    return (
      <div className="relative w-11.5 h-11.5 shrink-0 flex items-center justify-center">
        {/* Top 2 Celestial Silver Frame */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#64748B] via-[#F8FAFC] to-[#94A3B8] p-[2.5px] shadow-[0_0_12px_rgba(226,232,240,0.6)]">
          <div className="w-full h-full rounded-full bg-[#13052E] p-[1.5px]">
            <img
              src={src}
              alt={displayName}
              className="w-full h-full rounded-full object-cover"
            />
          </div>
        </div>
        <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-4.5 h-4.5 rounded-full bg-gradient-to-b from-[#F8FAFC] to-[#94A3B8] border border-white flex items-center justify-center shadow">
          <Award size={9} className="text-[#0F172A]" />
        </span>
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0 rounded-full bg-gradient-to-r from-[#CBD5E1] to-[#F8FAFC] text-[#0F172A] text-[8px] font-black leading-tight shadow">
          TOP 2
        </span>
      </div>
    );
  }

  if (rank === 3) {
    return (
      <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
        {/* Top 3 Royal Bronze-Rose Frame */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#7C2D12] via-[#FDBA74] to-[#FB7185] p-[2.5px] shadow-[0_0_12px_rgba(251,146,60,0.55)]">
          <div className="w-full h-full rounded-full bg-[#13052E] p-[1.5px]">
            <img
              src={src}
              alt={displayName}
              className="w-full h-full rounded-full object-cover"
            />
          </div>
        </div>
        <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-4.5 h-4.5 rounded-full bg-gradient-to-b from-[#FED7AA] to-[#C2410C] border border-[#FFF7ED] flex items-center justify-center shadow">
          <Trophy size={8.5} className="text-[#431407]" />
        </span>
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0 rounded-full bg-gradient-to-r from-[#FB923C] to-[#FDBA74] text-[#431407] text-[8px] font-black leading-tight shadow">
          TOP 3
        </span>
      </div>
    );
  }

  return (
    <div className="relative w-10 h-10 shrink-0">
      <img
        src={src}
        alt={displayName}
        className="w-full h-full rounded-full object-cover border border-[#C084FC]/50 bg-[#1B083C]"
      />
      <span className="absolute -bottom-1 -right-1 px-1 py-0 rounded-full bg-[#24104A] border border-white/20 text-[8px] font-extrabold text-[#E9D5FF]">
        #{rank}
      </span>
    </div>
  );
}

export const ViewerListAndProfileModal = memo(function ViewerListAndProfileModal(
  props: ViewerListAndProfileModalProps
) {
  if (!props.open) return null;
  return <ViewerListAndProfileModalContent {...props} />;
});

function ViewerListAndProfileModalContent({
  open: _open,
  initialProfileUid,
  room,
  myAccount,
  viewers,
  viewersLoading,
  viewersError,
  seats,
  members,
  follows,
  giftTransactions = [],
  rankingBadgesByUid,
  livekitViewerUids,
  onClose,
  onStartDirectMessage,
  onFollowNotification,
  onOpenGiftToUser,
  onOpenInviteModal,
  onKickSeat,
  onAdjustMaxSeats,
  onUpdateRoomDetails,
}: ViewerListAndProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'viewers' | 'guests' | 'top_gifters' | 'settings'>('viewers');
  const [giftsPeriod, setGiftsPeriod] = useState<'live' | 'daily' | 'weekly' | 'monthly'>('live');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [selectedUid, setSelectedUid] = useState<string | null>(initialProfileUid);
  const [prevInitialProfileUid, setPrevInitialProfileUid] = useState<string | null>(
    initialProfileUid
  );
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const [dmBusy, setDmBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reportSubmittedUid, setReportSubmittedUid] = useState<string | null>(null);
  const [savingSetting, setSavingSetting] = useState(false);
  const [roomLayoutChoice, setRoomLayoutChoice] = useState<'square' | 'floating'>('square');
  const [freeSpeakingMode, setFreeSpeakingMode] = useState(true);
  const [fetchedBadgesByUid, setFetchedBadgesByUid] = useState<
    Record<string, RankingBadgeSummary[]>
  >({});

  useEffect(() => {
    if (!selectedUid) return;
    let cancelled = false;
    void fetchUserRankingBadges([selectedUid]).then((res) => {
      if (cancelled) return;
      setFetchedBadgesByUid((prev) => ({
        ...prev,
        [selectedUid]: res[selectedUid] ?? [],
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [selectedUid]);

  const isHost = myAccount.uid === room.hostUid;

  if (prevInitialProfileUid !== initialProfileUid) {
    setPrevInitialProfileUid(initialProfileUid);
    setSelectedUid(initialProfileUid);
    setVisibleLimit(PAGE_SIZE);
    setActionError(null);
    if (!initialProfileUid) {
      setActiveTab('viewers');
    }
  }

  const membersByUid = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) {
      map.set(m.uid, m);
    }
    return map;
  }, [members]);

  const seatsByUid = useMemo(() => {
    const map = new Map<string, LiveRoomSeat>();
    for (const s of seats) {
      map.set(s.uid, s);
    }
    return map;
  }, [seats]);

  const adminUidSet = useMemo(() => new Set(room.adminIds ?? []), [room.adminIds]);

  const allViewers = useMemo<DisplayViewerEntry[]>(() => {
    const map = new Map<string, DisplayViewerEntry>();

    const upsertEntry = (uid: string, partial: Partial<DisplayViewerEntry>) => {
      const member = membersByUid.get(uid);
      const seat = seatsByUid.get(uid);
      const existing = map.get(uid);
      const isHost = uid === room.hostUid;
      map.set(uid, {
        uid,
        username:
          partial.username ||
          member?.username ||
          seat?.username ||
          existing?.username ||
          'member',
        displayName:
          partial.displayName ||
          member?.displayName ||
          seat?.displayName ||
          existing?.displayName ||
          (isHost ? room.hostName : 'HIRAYA Viewer'),
        avatarUrl:
          partial.avatarUrl ||
          member?.profilePicture ||
          seat?.avatarUrl ||
          existing?.avatarUrl ||
          (isHost ? room.hostAvatar : ''),
        bigoId:
          partial.bigoId ||
          member?.bigoId ||
          seat?.bigoId ||
          existing?.bigoId ||
          (isHost ? room.hostBigoId : ''),
        familyRole:
          partial.familyRole ||
          member?.familyRole ||
          seat?.familyRole ||
          existing?.familyRole ||
          'Member',
        familyName:
          partial.familyName ??
          member?.familyName ??
          existing?.familyName ??
          '',
        userLevel:
          partial.userLevel ?? member?.userLevel ?? existing?.userLevel ?? 1,
        vipLevel:
          partial.vipLevel ?? member?.vipLevel ?? existing?.vipLevel ?? 0,
        isVerifiedBadge:
          partial.isVerifiedBadge ??
          member?.isVerifiedBadge ??
          existing?.isVerifiedBadge ??
          false,
        isHost,
        isRoomAdmin: adminUidSet.has(uid),
        isGuestSeated: Boolean(seat),
        seatIndex: seat?.seatIndex,
        memberProfile: member ?? existing?.memberProfile,
      });
    };

    upsertEntry(room.hostUid, {
      displayName: room.hostName,
      avatarUrl: room.hostAvatar,
      bigoId: room.hostBigoId,
    });

    for (const v of viewers) {
      upsertEntry(v.uid, {
        username: v.username,
        displayName: v.displayName,
        avatarUrl: v.avatarUrl,
        bigoId: v.bigoId,
        familyRole: v.familyRole,
        familyName: v.familyName,
        userLevel: v.userLevel,
        vipLevel: v.vipLevel,
        isVerifiedBadge: v.isVerifiedBadge,
      });
    }

    for (const s of seats) {
      upsertEntry(s.uid, {
        username: s.username,
        displayName: s.displayName,
        avatarUrl: s.avatarUrl,
        bigoId: s.bigoId,
        familyRole: s.familyRole,
      });
    }

    for (const uid of livekitViewerUids) {
      if (!map.has(uid)) {
        const dir = membersByUid.get(uid);
        if (dir) {
          upsertEntry(uid, {
            username: dir.username,
            displayName: dir.displayName,
            avatarUrl: dir.profilePicture,
            bigoId: dir.bigoId,
            familyRole: dir.familyRole,
            familyName: dir.familyName,
          });
        } else if (uid === myAccount.uid) {
          upsertEntry(uid, {
            username: myAccount.username,
            displayName: myAccount.displayName,
            avatarUrl: myAccount.profilePicture,
            bigoId: myAccount.bigoId,
            familyRole: myAccount.familyRole,
            familyName: myAccount.familyName,
            userLevel: myAccount.userLevel,
            vipLevel: myAccount.vipLevel,
            isVerifiedBadge: myAccount.isVerifiedBadge,
          });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      if (a.isRoomAdmin !== b.isRoomAdmin) return a.isRoomAdmin ? -1 : 1;
      if (a.isGuestSeated !== b.isGuestSeated) return a.isGuestSeated ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [
    membersByUid,
    seatsByUid,
    adminUidSet,
    room.hostUid,
    room.hostName,
    room.hostAvatar,
    room.hostBigoId,
    viewers,
    seats,
    livekitViewerUids,
    myAccount,
  ]);

  // Top 1–10 Gifters ranking (filtered by live / daily / weekly / monthly window)
  const topGifters = useMemo<TopGifterEntry[]>(() => {
    const now = Date.now();
    const minMs =
      giftsPeriod === 'live'
        ? room.createdAt
          ? room.createdAt.toMillis()
          : 0
        : giftsPeriod === 'monthly'
          ? now - 30 * 86400 * 1000
          : getPeriodStartMs(giftsPeriod === 'daily' ? 'daily' : 'weekly', now);

    const totals = new Map<
      string,
      { uid: string; displayName: string; totalDiamonds: number; giftCount: number }
    >();
    for (const tx of giftTransactions) {
      if (!isValidVerifiedGiftTx(tx)) continue;
      if (tx.receiverUid !== room.hostUid && tx.roomId !== room.id) continue;
      const createdMs = tx.createdAtIso ? Date.parse(tx.createdAtIso) || 0 : 0;
      if (giftsPeriod !== 'live' && createdMs < minMs) continue;
      if (giftsPeriod === 'live' && tx.roomId && tx.roomId !== room.id) continue;
      const cur = totals.get(tx.senderUid) ?? {
        uid: tx.senderUid,
        displayName: tx.senderName || 'HIRAYA Supporter',
        totalDiamonds: 0,
        giftCount: 0,
      };
      cur.totalDiamonds += Math.max(0, Math.round(Number(tx.diamondCost || 0)));
      cur.giftCount += 1;
      if (tx.senderName) cur.displayName = tx.senderName;
      totals.set(tx.senderUid, cur);
    }

    return Array.from(totals.values())
      .sort((a, b) => {
        if (b.totalDiamonds !== a.totalDiamonds) {
          return b.totalDiamonds - a.totalDiamonds;
        }
        return b.giftCount - a.giftCount;
      })
      .slice(0, 10)
      .map((item, idx) => {
        const m = membersByUid.get(item.uid);
        const famName = (m?.familyName || '').trim();
        const role = m?.familyRole || '';
        const familyBadge =
          famName || (role && role !== 'Member' ? role : '');
        return {
          uid: item.uid,
          displayName: m?.displayName || item.displayName,
          username: m?.username || 'member',
          avatarUrl: m?.profilePicture || '',
          totalDiamonds: item.totalDiamonds,
          giftCount: item.giftCount,
          familyBadge,
          userLevel: m?.userLevel ?? 1,
          vipLevel: m?.vipLevel ?? 0,
          rank: idx + 1,
        };
      });
  }, [giftTransactions, room.hostUid, room.id, room.createdAt, membersByUid, giftsPeriod]);

  const filteredViewers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allViewers;
    return allViewers.filter(
      (v) =>
        v.displayName.toLowerCase().includes(q) ||
        v.username.toLowerCase().includes(q) ||
        (v.bigoId || '').toLowerCase().includes(q) ||
        (v.familyName || '').toLowerCase().includes(q) ||
        v.familyRole.toLowerCase().includes(q)
    );
  }, [allViewers, searchQuery]);

  const paginatedViewers = useMemo(
    () => filteredViewers.slice(0, visibleLimit),
    [filteredViewers, visibleLimit]
  );

  const selectedEntry = useMemo(() => {
    if (!selectedUid) return null;
    return (
      allViewers.find((v) => v.uid === selectedUid) ||
      (() => {
        const m = membersByUid.get(selectedUid);
        if (!m) return null;
        return {
          uid: m.uid,
          username: m.username,
          displayName: m.displayName,
          avatarUrl: m.profilePicture,
          bigoId: m.bigoId,
          familyRole: m.familyRole,
          familyName: m.familyName,
          userLevel: m.userLevel,
          vipLevel: m.vipLevel,
          isVerifiedBadge: m.isVerifiedBadge,
          isHost: m.uid === room.hostUid,
          isRoomAdmin: adminUidSet.has(m.uid),
          isGuestSeated: seatsByUid.has(m.uid),
          seatIndex: seatsByUid.get(m.uid)?.seatIndex,
          memberProfile: m,
        };
      })()
    );
  }, [selectedUid, allViewers, membersByUid, room.hostUid, adminUidSet, seatsByUid]);

  const isFollowingTarget = Boolean(
    selectedEntry &&
      follows.some(
        (f) => f.followerUid === myAccount.uid && f.targetUid === selectedEntry.uid
      )
  );

  const followersCount = selectedEntry
    ? follows.filter((f) => f.targetUid === selectedEntry.uid).length
    : 0;
  const followingCount = selectedEntry
    ? follows.filter((f) => f.followerUid === selectedEntry.uid).length
    : 0;

  const getFamBadge = (entry: { familyName?: string; familyRole?: string }) => {
    const f = (entry.familyName || '').trim();
    if (f) return f;
    if (entry.familyRole && entry.familyRole !== 'Member') return entry.familyRole;
    return '';
  };

  const handleToggleFollow = async (target: DisplayViewerEntry) => {
    if (target.uid === myAccount.uid || followBusyUid) return;
    setFollowBusyUid(target.uid);
    setActionError(null);
    const currentlyFollowing = follows.some(
      (f) => f.followerUid === myAccount.uid && f.targetUid === target.uid
    );
    try {
      await toggleFollowUser(myAccount, target.uid, currentlyFollowing);
      onFollowNotification?.(target.displayName, !currentlyFollowing);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update follow status.'
      );
    } finally {
      setFollowBusyUid(null);
    }
  };

  const handleMessageUser = async (target: DisplayViewerEntry) => {
    if (!onStartDirectMessage || target.uid === myAccount.uid || dmBusy) return;
    setDmBusy(true);
    setActionError(null);
    try {
      const sanitizedProfile: MemberDirectoryProfile = target.memberProfile ?? {
        uid: target.uid,
        username: target.username,
        usernameLower: target.username.toLowerCase(),
        displayName: target.displayName,
        bigoId: target.bigoId || '',
        bigoIdLower: (target.bigoId || '').toLowerCase(),
        bio: '',
        profilePicture: target.avatarUrl || '',
        coverPhoto: '',
        familyRole: (target.familyRole as MemberDirectoryProfile['familyRole']) || 'Member',
        familyName: target.familyName || '',
        accountStatus: 'approved',
        isMuted: false,
        socialLinks: {},
        userLevel: target.userLevel,
        vipLevel: target.vipLevel,
        isVerifiedBadge: target.isVerifiedBadge,
        isOnline: true,
        createdAt: null,
        updatedAt: null,
        lastActive: null,
      };
      onClose();
      await onStartDirectMessage(sanitizedProfile);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to open direct message.'
      );
    } finally {
      setDmBusy(false);
    }
  };

  const selectedProfile =
    selectedEntry?.memberProfile ??
    (selectedEntry?.uid === myAccount.uid
      ? {
          gender: myAccount.gender,
          age: myAccount.age,
          height: myAccount.height,
          weight: myAccount.weight,
          hobbies: myAccount.hobbies,
          bio: myAccount.bio,
        }
      : undefined);

  const selectedFamBadge = selectedEntry ? getFamBadge(selectedEntry) : '';

  const selectedBeansCount = useMemo(() => {
    if (!selectedEntry) return 0;
    return giftTransactions.reduce((sum, tx) => {
      if (tx.receiverUid !== selectedEntry.uid || !isValidVerifiedGiftTx(tx)) return sum;
      return sum + computeVerifiedBeans(tx);
    }, 0);
  }, [giftTransactions, selectedEntry]);

  const selectedDiamondsSent = useMemo(() => {
    if (!selectedEntry) return 0;
    return giftTransactions.reduce((sum, tx) => {
      if (tx.senderUid !== selectedEntry.uid || !isValidVerifiedGiftTx(tx)) return sum;
      return sum + Math.max(0, Math.round(Number(tx.diamondCost || 0)));
    }, 0);
  }, [giftTransactions, selectedEntry]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={selectedEntry ? 'HIRAYA Viewer Profile' : 'Active Live Viewers'}
      className="fixed inset-0 z-[75] bg-black/62 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hiraya-sheet-in w-full max-w-[460px] rounded-t-[26px] sm:rounded-[26px] bg-[#221E32] text-[#F8FAFC] border-t sm:border border-white/10 shadow-[0_-14px_48px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Top Sheet Header */}
        <div className="px-4 pt-3 pb-0 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#221E32]">
          {selectedEntry ? (
            <div className="flex items-center justify-between gap-2 w-full pb-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedUid(null);
                  setActionError(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#E2DFF0] hover:text-white cursor-pointer"
              >
                <ArrowLeft size={15} />
                <span>
                  {activeTab === 'top_gifters'
                    ? 'Back to Gifts sent'
                    : activeTab === 'guests'
                      ? 'Back to Guests'
                      : 'Back'}
                </span>
              </button>

              <div className="flex items-center gap-1.5">
                {selectedEntry.uid !== myAccount.uid && (
                  <button
                    type="button"
                    onClick={() => setReportSubmittedUid(selectedEntry.uid)}
                    className={`h-7 px-2.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      reportSubmittedUid === selectedEntry.uid
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                        : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30'
                    }`}
                  >
                    <Flag size={10} />
                    <span>
                      {reportSubmittedUid === selectedEntry.uid ? 'Reported' : 'REPORT'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close profile sheet"
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'viewers', label: `Viewers ${allViewers.length}` },
                    { id: 'guests', label: `Guest` },
                    { id: 'top_gifters', label: `Gifts sent` },
                  ] as const
                ).map((t) => {
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`relative pb-3 text-[12.5px] whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'font-extrabold text-white'
                          : 'font-semibold text-[#9B95B0] hover:text-[#C084FC]'
                      }`}
                    >
                      {t.label}
                      {active && (
                        <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[3px] rounded-full bg-[#C084FC]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 mb-2 shrink-0">
                {isHost && (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveTab((prev) =>
                        prev === 'settings' ? 'viewers' : 'settings'
                      )
                    }
                    aria-label="Room settings"
                    title="Room Settings"
                    className={`w-7.5 h-7.5 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                      activeTab === 'settings'
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-white/10 hover:bg-white/20 text-[#E2DFF0]'
                    }`}
                  >
                    <Settings size={14} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close viewers sheet"
                  className="w-7.5 h-7.5 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Body */}
        {selectedEntry ? (
          <div className="flex-1 min-h-0 flex flex-col bg-[#161423]">
            <div className="flex-1 min-h-0 overflow-y-auto pb-4">
              {/* Top Gradient Banner */}
              <div className="relative h-20 bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899]">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.28),transparent_55%)]" />
                {selectedEntry.isHost && (
                  <span className="absolute top-3 left-4 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/50 text-[10px] font-extrabold text-amber-200">
                    <Crown size={10} className="text-amber-300" />
                    Room Host
                  </span>
                )}
              </div>

              <div className="px-4 -mt-9 space-y-3.5 relative">
                {actionError && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-[11px] font-semibold text-rose-200">
                    {actionError}
                  </div>
                )}

                {/* Avatar + Name + Badges */}
                <div className="flex items-end gap-3">
                  <div className="relative shrink-0">
                    <img
                      src={selectedEntry.avatarUrl || '/hiraya-emblem.svg'}
                      alt={selectedEntry.displayName}
                      referrerPolicy="no-referrer"
                      className="w-[72px] h-[72px] rounded-full object-cover border-[3px] border-[#161423] shadow-[0_6px_18px_rgba(124,58,237,0.35)] bg-[#221E32]"
                    />
                    {selectedEntry.isVerifiedBadge && (
                      <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-[#221E32] border border-white/20 flex items-center justify-center shadow">
                        <BadgeCheck size={14} className="text-[#C084FC]" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 pb-0.5 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="text-base font-extrabold text-white truncate">
                        {selectedEntry.displayName}
                      </h4>
                      {!selectedEntry.isHost && selectedEntry.isRoomAdmin && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#C084FC]/40 text-[9.5px] font-extrabold text-[#E9D5FF]">
                          <ShieldCheck size={9} />
                          Admin
                        </span>
                      )}
                      {!selectedEntry.isHost && selectedEntry.isGuestSeated && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[9.5px] font-extrabold text-emerald-300">
                          Seat {(selectedEntry.seatIndex ?? 0) + 1}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] font-semibold text-[#9B95B0] truncate">
                      @{selectedEntry.username}
                      {selectedEntry.bigoId ? ` · ID: ${selectedEntry.bigoId}` : ''}
                    </p>
                  </div>
                </div>

                {/* Badges Row */}
                <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                  {selectedFamBadge && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-extrabold">
                      {selectedFamBadge}
                    </span>
                  )}
                  {selectedEntry.userLevel !== undefined && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#C084FC]/40 text-[#E9D5FF] font-extrabold tabular-nums">
                      Lv.{selectedEntry.userLevel}
                    </span>
                  )}
                  {(selectedEntry.vipLevel ?? 0) > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 font-extrabold tabular-nums">
                      VIP {selectedEntry.vipLevel}
                    </span>
                  )}
                  {(
                    fetchedBadgesByUid[selectedEntry.uid] ??
                    rankingBadgesByUid?.[selectedEntry.uid] ??
                    []
                  )
                    .slice(0, 3)
                    .map((badge) => (
                      <span
                        key={`${badge.category}_${badge.period}_${badge.periodKey}_${badge.badgeKey}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-extrabold border ${
                          badge.rank === 1
                            ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                            : badge.rank === 2
                              ? 'bg-white/10 border-white/25 text-white'
                              : 'bg-orange-500/20 border-orange-400/40 text-orange-200'
                        }`}
                      >
                        <Trophy size={10} />
                        {badge.label}
                      </span>
                    ))}
                </div>

                {/* 4-Column Stats Row: Followers | Following | Beans | Diamonds */}
                <div className="grid grid-cols-4 gap-2 rounded-2xl bg-[#221E32] border border-white/10 py-2.5 px-2 text-center">
                  <div>
                    <p className="text-sm font-extrabold text-white tabular-nums">
                      {followersCount}
                    </p>
                    <p className="text-[10px] font-semibold text-[#9B95B0]">Followers</p>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-white tabular-nums">
                      {followingCount}
                    </p>
                    <p className="text-[10px] font-semibold text-[#9B95B0]">Following</p>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-amber-400 tabular-nums inline-flex items-center justify-center gap-0.5">
                      <BeanIcon size={12} />
                      <span>{selectedBeansCount.toLocaleString()}</span>
                    </p>
                    <p className="text-[10px] font-semibold text-[#9B95B0]">Beans</p>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-sky-400 tabular-nums inline-flex items-center justify-center gap-0.5">
                      <Gem size={11} className="text-sky-400" />
                      <span>{selectedDiamondsSent.toLocaleString()}</span>
                    </p>
                    <p className="text-[10px] font-semibold text-[#9B95B0]">Diamonds</p>
                  </div>
                </div>

                {/* Personal Details & Bio */}
                <div className="rounded-2xl bg-[#221E32] border border-white/10 p-3 space-y-2.5">
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-xl bg-[#191627] border border-white/10 px-1.5 py-1.5">
                      <p className="text-[9px] uppercase tracking-wider text-[#9B95B0] font-bold">
                        Gender
                      </p>
                      <p className="text-[11px] font-bold text-[#F8FAFC] truncate">
                        {selectedProfile?.gender || 'Not set'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#191627] border border-white/10 px-1.5 py-1.5">
                      <p className="text-[9px] uppercase tracking-wider text-[#9B95B0] font-bold">
                        Age
                      </p>
                      <p className="text-[11px] font-bold text-[#F8FAFC] tabular-nums">
                        {typeof selectedProfile?.age === 'number' && selectedProfile.age > 0
                          ? `${selectedProfile.age} yrs`
                          : 'Not set'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#191627] border border-white/10 px-1.5 py-1.5">
                      <p className="text-[9px] uppercase tracking-wider text-[#9B95B0] font-bold">
                        Height
                      </p>
                      <p className="text-[11px] font-bold text-[#F8FAFC] truncate">
                        {selectedProfile?.height || 'Not set'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#191627] border border-white/10 px-1.5 py-1.5">
                      <p className="text-[9px] uppercase tracking-wider text-[#9B95B0] font-bold">
                        Weight
                      </p>
                      <p className="text-[11px] font-bold text-[#F8FAFC] truncate">
                        {selectedProfile?.weight || 'Not set'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[9.5px] uppercase tracking-wider text-[#9B95B0] font-bold">
                      Hobbies
                    </p>
                    {selectedProfile?.hobbies && selectedProfile.hobbies.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedProfile.hobbies.map((hobby) => (
                          <span
                            key={hobby}
                            className="px-2 py-0.5 rounded-full bg-[#7C3AED]/20 border border-[#C084FC]/35 text-[10px] font-bold text-[#E9D5FF]"
                          >
                            {hobby}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#9B95B0]">No hobbies added yet.</p>
                    )}
                  </div>

                  {selectedProfile?.bio && (
                    <p className="text-xs text-[#E2DFF0] pt-2 border-t border-white/10 leading-relaxed">
                      {selectedProfile.bio}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Bottom Bar: Follow | Gift | Chat */}
            {selectedEntry.uid !== myAccount.uid ? (
              <div className="px-4 py-3 border-t border-white/10 bg-[#221E32] flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={followBusyUid === selectedEntry.uid}
                  onClick={() => void handleToggleFollow(selectedEntry)}
                  className={`flex-1 h-10 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
                    isFollowingTarget
                      ? 'bg-[#191627] border border-white/15 text-[#E2DFF0] hover:bg-white/10'
                      : 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-[0_6px_16px_rgba(124,58,237,0.3)]'
                  }`}
                >
                  {isFollowingTarget ? (
                    <>
                      <UserCheck size={14} />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={14} />
                      <span>Follow</span>
                    </>
                  )}
                </button>

                {onOpenGiftToUser && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetUid = selectedEntry.uid;
                      onClose();
                      onOpenGiftToUser(targetUid);
                    }}
                    className="flex-1 h-10 rounded-full bg-gradient-to-r from-[#06B6D4] to-[#0891B2] hover:brightness-105 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_6px_16px_rgba(6,182,212,0.28)]"
                  >
                    <Gift size={14} />
                    <span>Gift</span>
                  </button>
                )}

                {onStartDirectMessage && (
                  <button
                    type="button"
                    disabled={dmBusy}
                    onClick={() => void handleMessageUser(selectedEntry)}
                    className="flex-1 h-10 rounded-full bg-[#191627] hover:bg-white/10 border border-white/15 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <MessageCircle size={14} className="text-[#C084FC]" />
                    <span>{dmBusy ? 'Opening...' : 'Chat'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="px-4 py-3 border-t border-white/10 bg-[#221E32] text-center shrink-0">
                <p className="text-[11px] font-semibold text-[#9B95B0]">
                  This is your active HIRAYA profile in this live room.
                </p>
              </div>
            )}
          </div>
        ) : activeTab === 'settings' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 bg-[#161423]">
            {/* Room Mode */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-white">Room mode</p>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    id: 'public' as const,
                    label: 'Open mode',
                    desc: 'Anyone can join open seats',
                    icon: Globe,
                  },
                  {
                    id: 'private' as const,
                    label: 'Invitation mode',
                    desc: 'Host approves seat requests',
                    icon: Lock,
                  },
                ].map((opt) => {
                  const active = (room.accessMode ?? 'public') === opt.id;
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={savingSetting || !onUpdateRoomDetails}
                      onClick={async () => {
                        if (!onUpdateRoomDetails || savingSetting) return;
                        setSavingSetting(true);
                        try {
                          await onUpdateRoomDetails({ accessMode: opt.id });
                        } finally {
                          setSavingSetting(false);
                        }
                      }}
                      className={`p-3 rounded-2xl border text-left relative cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#7C3AED]/20 border-[#C084FC]'
                          : 'bg-[#221E32] border-white/10 hover:bg-[#2C2740]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Icon
                          size={14}
                          className={active ? 'text-[#C084FC]' : 'text-[#9B95B0]'}
                        />
                        <span className="text-xs font-extrabold text-white">
                          {opt.label}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#9B95B0] mt-1">{opt.desc}</p>
                      {active && (
                        <span className="absolute top-2 right-2 w-4.5 h-4.5 rounded-full bg-[#7C3AED] text-white flex items-center justify-center">
                          <Check size={10} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Room Seat */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-white">Room seat</p>
              <div className="grid grid-cols-4 gap-2">
                {MULTI_GUEST_STAGE_PRESETS.map((preset) => {
                  const active = room.maxSeats === preset.guestSeats;
                  return (
                    <button
                      key={preset.boxLabel}
                      type="button"
                      disabled={savingSetting || !onAdjustMaxSeats}
                      onClick={async () => {
                        if (!onAdjustMaxSeats || savingSetting) return;
                        setSavingSetting(true);
                        try {
                          await onAdjustMaxSeats(preset.guestSeats);
                        } finally {
                          setSavingSetting(false);
                        }
                      }}
                      className={`py-2.5 px-2 rounded-2xl border text-center relative cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#7C3AED]/20 border-[#C084FC] text-[#E9D5FF]'
                          : 'bg-[#221E32] border-white/10 text-white hover:bg-[#2C2740]'
                      }`}
                    >
                      <p className="text-sm font-extrabold tabular-nums">
                        {preset.boxLabel}
                      </p>
                      <p className="text-[9.5px] text-[#9B95B0]">Seats</p>
                      {active && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#7C3AED] text-white flex items-center justify-center">
                          <Check size={9} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Room Layout */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-white">Room Layout</p>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: 'square', label: 'Square Grid' },
                    { id: 'floating', label: 'Floating Window' },
                  ] as const
                ).map((lay) => {
                  const active = roomLayoutChoice === lay.id;
                  return (
                    <button
                      key={lay.id}
                      type="button"
                      onClick={() => setRoomLayoutChoice(lay.id)}
                      className={`py-2.5 px-3 rounded-2xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[#7C3AED]/20 border-[#C084FC] text-[#E9D5FF]'
                          : 'bg-[#221E32] border-white/10 text-[#B8B2CC]'
                      }`}
                    >
                      <span>{lay.label}</span>
                      {active && <Check size={13} className="text-[#C084FC]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Speaking Mode */}
            <div className="rounded-2xl bg-[#221E32] border border-white/10 px-3.5 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-white">
                  Speaking mode
                </p>
                <p className="text-[10.5px] text-[#9B95B0]">
                  Guests can speak freely
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={freeSpeakingMode}
                onClick={() => setFreeSpeakingMode((v) => !v)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                  freeSpeakingMode ? 'bg-[#7C3AED]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    freeSpeakingMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        ) : activeTab === 'guests' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5 bg-[#161423]">
            {seats.length === 0 ? (
              <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-[#7C3AED]/20 border border-[#C084FC]/30 text-[#C084FC] flex items-center justify-center">
                  <Users size={24} />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-white">
                    No guests on mic yet
                  </p>
                  <p className="text-[11px] text-[#9B95B0]">
                    Invite friends to join the stage and chat together!
                  </p>
                </div>
                {onOpenInviteModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenInviteModal();
                    }}
                    className="px-6 h-10 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(124,58,237,0.28)] cursor-pointer active:scale-95 transition-transform"
                  >
                    Invite Friends
                  </button>
                )}
              </div>
            ) : (
              seats.map((s) => (
                <div
                  key={s.uid}
                  className="px-3 py-2.5 rounded-2xl bg-[#221E32] border border-white/10 flex items-center justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedUid(s.uid)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <img
                      src={s.avatarUrl || '/hiraya-emblem.svg'}
                      alt={s.displayName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-[#C084FC]/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">
                        {s.displayName}
                      </p>
                      <p className="text-[10px] font-semibold text-[#C084FC]">
                        Seat {s.seatIndex + 1} · {s.isMicOn ? 'Mic On' : 'Muted'}
                      </p>
                    </div>
                  </button>
                  {isHost && onKickSeat && (
                    <button
                      type="button"
                      onClick={() => onKickSeat(s.seatIndex)}
                      className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-rose-500/15 border border-rose-400/30 text-[10px] font-bold text-rose-300 cursor-pointer shrink-0"
                    >
                      <UserMinus size={10} />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        ) : activeTab === 'top_gifters' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5 bg-[#161423]">
            {/* Period Filter Pills: Live · Daily · Weekly · Monthly */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['live', 'daily', 'weekly', 'monthly'] as const).map((p) => {
                const active = giftsPeriod === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setGiftsPeriod(p)}
                    className={`px-3.5 py-1 min-h-[32px] rounded-full text-[11px] font-bold capitalize whitespace-nowrap cursor-pointer transition-colors border ${
                      active
                        ? 'bg-[#7C3AED]/25 border-[#C084FC] text-white'
                        : 'bg-[#221E32] border-white/10 text-[#B8B2CC] hover:bg-[#2C2740]'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>

            {topGifters.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <Gem size={24} className="text-[#C084FC] mx-auto opacity-80" />
                <p className="text-xs font-bold text-white">No gifts received yet</p>
                <p className="text-[11px] text-[#9B95B0]">
                  Send the first gift to claim the Top 1 Imperial Gold Frame!
                </p>
              </div>
            ) : (
              topGifters.map((g) => (
                <button
                  key={g.uid}
                  type="button"
                  onClick={() => setSelectedUid(g.uid)}
                  className={`w-full px-3 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                    g.rank === 1
                      ? 'bg-[#2B1B4D] border-[#C084FC]/70'
                      : g.rank === 2
                        ? 'bg-[#251E38] border-[#A855F7]/40'
                        : g.rank === 3
                          ? 'bg-[#251B33] border-[#E879F9]/30'
                          : 'bg-[#221E32] hover:bg-[#2C2740] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <RankFramedAvatar
                      rank={g.rank}
                      avatarUrl={g.avatarUrl}
                      displayName={g.displayName}
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-extrabold text-white truncate">
                        {g.displayName}
                      </p>
                      <div className="flex items-center gap-1 flex-wrap">
                        {g.familyBadge && (
                          <span className="px-1.5 py-0 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[8.5px] font-bold text-emerald-300">
                            {g.familyBadge}
                          </span>
                        )}
                        <span className="px-1.5 py-0 rounded-full bg-[#7C3AED]/25 border border-[#C084FC]/35 text-[8.5px] font-bold text-[#E9D5FF] tabular-nums">
                          Lv.{g.userLevel}
                        </span>
                        {g.vipLevel > 0 && (
                          <span className="px-1.5 py-0 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-[8.5px] font-extrabold text-slate-950 tabular-nums">
                            VIP {g.vipLevel}
                          </span>
                        )}
                        {rankingBadgesByUid?.[g.uid]?.[0] && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full bg-amber-500/15 border border-amber-400/30 text-[8.5px] font-extrabold text-amber-200">
                            <Trophy size={8} />
                            {rankingBadgesByUid[g.uid][0].label}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C084FC] tabular-nums">
                        <Gem size={11} className="text-[#C084FC]" />
                        <span>{g.totalDiamonds.toLocaleString()}</span>
                      </p>
                      <p className="text-[9.5px] text-[#9B95B0] tabular-nums">
                        {g.giftCount} gift{g.giftCount > 1 ? 's' : ''}
                      </p>
                    </div>
                    <ChevronRight size={14} className="text-[#9B95B0]" />
                  </div>
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col bg-[#161423]">
            {/* Search Input */}
            <div className="px-4 pt-3 pb-2 shrink-0">
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B95B0]"
                />
                <input
                  type="search"
                  inputMode="text"
                  enterKeyHint="search"
                  name="hiraya_viewer_search"
                  {...NO_AUTOFILL_INPUT_PROPS}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search active viewers..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#191627] border border-white/15 text-xs text-white placeholder-[#6F6887] focus:outline-none focus:border-[#C084FC]"
                />
              </div>
            </div>

            {viewersError && (
              <div className="mx-4 mb-2 rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-1.5 text-[11px] font-semibold text-rose-200">
                {viewersError}
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 space-y-1.5">
              {viewersLoading && allViewers.length === 0 ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#9B95B0]">
                  <Loader2 size={15} className="animate-spin text-[#C084FC]" />
                  <span>Loading viewers...</span>
                </div>
              ) : paginatedViewers.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#9B95B0]">
                  {searchQuery.trim()
                    ? 'No viewers matched your search.'
                    : 'No active viewers in the list yet.'}
                </div>
              ) : (
                <>
                  {paginatedViewers.map((v) => {
                    const isMe = v.uid === myAccount.uid;
                    const isFollowing = follows.some(
                      (f) => f.followerUid === myAccount.uid && f.targetUid === v.uid
                    );
                    const famBadge = getFamBadge(v);
                    return (
                      <div
                        key={v.uid}
                        onClick={() => setSelectedUid(v.uid)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedUid(v.uid);
                          }
                        }}
                        className="w-full px-2.5 py-2 rounded-2xl bg-[#221E32] hover:bg-[#2C2740] border border-white/10 hover:border-[#C084FC]/40 flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={v.avatarUrl || '/hiraya-emblem.svg'}
                            alt={v.displayName}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0 bg-[#191627]"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1 min-w-0 flex-wrap">
                              <span className="text-xs font-bold text-white truncate">
                                {v.displayName}
                              </span>
                              {v.isVerifiedBadge && (
                                <BadgeCheck
                                  size={11}
                                  className="text-[#C084FC] shrink-0"
                                />
                              )}
                              {v.isHost && (
                                <span className="px-1.5 py-0 rounded-full bg-[#7C3AED] text-[9px] font-bold text-white shrink-0">
                                  Host
                                </span>
                              )}
                              {!v.isHost && v.isRoomAdmin && (
                                <span className="px-1.5 py-0 rounded-full bg-[#7C3AED]/25 border border-[#C084FC]/35 text-[8.5px] font-extrabold text-[#E9D5FF] shrink-0">
                                  Admin
                                </span>
                              )}
                              {!v.isHost && v.isGuestSeated && (
                                <span className="px-1.5 py-0 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[9px] font-bold text-emerald-300 shrink-0">
                                  Guest
                                </span>
                              )}
                              {isMe && (
                                <span className="text-[9.5px] text-[#C084FC] font-bold shrink-0">
                                  (You)
                                </span>
                              )}
                            </div>

                            {/* Badges: Fam Badge (only if user has one) + Level + VIP (only if > 0) */}
                            <div className="flex items-center gap-1 flex-wrap">
                              {famBadge && (
                                <span className="px-1.5 py-0 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[8.5px] font-bold text-emerald-300">
                                  {famBadge}
                                </span>
                              )}
                              {v.userLevel !== undefined && (
                                <span className="px-1.5 py-0 rounded-full bg-[#7C3AED]/25 border border-[#C084FC]/35 text-[8.5px] font-bold text-[#E9D5FF] tabular-nums">
                                  Lv.{v.userLevel}
                                </span>
                              )}
                              {(v.vipLevel ?? 0) > 0 && (
                                <span className="px-1.5 py-0 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-[8.5px] font-extrabold text-slate-950 tabular-nums">
                                  VIP {v.vipLevel}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {!isMe && (
                          <button
                            type="button"
                            disabled={followBusyUid === v.uid}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleFollow(v);
                            }}
                            className={`px-2.5 h-7 rounded-full text-[10px] font-bold shrink-0 cursor-pointer ${
                              isFollowing
                                ? 'bg-[#191627] border border-white/15 text-[#E2DFF0]'
                                : 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                            }`}
                          >
                            {isFollowing ? 'Following' : '+ Follow'}
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {filteredViewers.length > visibleLimit && (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                      className="w-full h-9 rounded-xl bg-[#221E32] hover:bg-[#2C2740] border border-white/10 text-xs font-bold text-[#C084FC] flex items-center justify-center gap-1.5 cursor-pointer mt-2"
                    >
                      <Sparkles size={12} className="text-[#C084FC]" />
                      <span>
                        Load More ({filteredViewers.length - visibleLimit} more)
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
