import { memo, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Crown,
  Gem,
  Loader2,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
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
  UserAccount,
} from '../../../types/community';
import { toggleFollowUser } from '../../../services/communityService';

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
  livekitViewerUids: string[];
  onClose: () => void;
  onStartDirectMessage?: (member: MemberDirectoryProfile) => Promise<void> | void;
  onFollowNotification?: (targetName: string, nowFollowing: boolean) => void;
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

export const ViewerListAndProfileModal = memo(function ViewerListAndProfileModal({
  open,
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
  livekitViewerUids,
  onClose,
  onStartDirectMessage,
  onFollowNotification,
}: ViewerListAndProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'viewers' | 'top_gifters'>('viewers');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [selectedUid, setSelectedUid] = useState<string | null>(initialProfileUid);
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const [dmBusy, setDmBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedUid(initialProfileUid);
      setVisibleLimit(PAGE_SIZE);
      setActionError(null);
      if (!initialProfileUid) {
        setActiveTab('viewers');
      }
    } else {
      setSearchQuery('');
      setSelectedUid(null);
    }
  }, [open, initialProfileUid]);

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

  // Top 1–10 Gifters ranking (gifts sent to this host or inside this live room)
  const topGifters = useMemo<TopGifterEntry[]>(() => {
    const totals = new Map<
      string,
      { uid: string; displayName: string; totalDiamonds: number; giftCount: number }
    >();
    for (const tx of giftTransactions) {
      if (tx.receiverUid !== room.hostUid && tx.roomId !== room.id) continue;
      if (!tx.senderUid) continue;
      const cur = totals.get(tx.senderUid) ?? {
        uid: tx.senderUid,
        displayName: tx.senderName || 'HIRAYA Supporter',
        totalDiamonds: 0,
        giftCount: 0,
      };
      cur.totalDiamonds += Math.max(0, Number(tx.diamondCost || 0));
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
  }, [giftTransactions, room.hostUid, room.id, membersByUid]);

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

  if (!open) return null;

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={selectedEntry ? 'HIRAYA Viewer Profile' : 'Active Live Viewers'}
      className="fixed inset-0 z-[75] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#1D0944] via-[#13062E] to-[#0B031C] border-t sm:border border-[#C084FC]/45 shadow-[0_-10px_44px_rgba(124,58,237,0.5)] overflow-hidden flex flex-col max-h-[82vh]"
      >
        {/* Sheet Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          {selectedEntry ? (
            <button
              type="button"
              onClick={() => {
                setSelectedUid(null);
                setActionError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5D0FE] hover:text-white cursor-pointer"
            >
              <ArrowLeft size={15} />
              <span>
                {activeTab === 'top_gifters' ? 'Back to Top Gifters' : 'Back to Viewers'}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 p-0.5 rounded-full bg-[#0B0419] border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('viewers')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                  activeTab === 'viewers'
                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
                    : 'text-[#DDD6FE] hover:text-white'
                }`}
              >
                <Users size={12} />
                <span>Viewers ({allViewers.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('top_gifters')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                  activeTab === 'top_gifters'
                    ? 'bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#1A0836]'
                    : 'text-[#FDE68A] hover:text-white'
                }`}
              >
                <Trophy size={12} />
                <span>Top Gifters ({topGifters.length})</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewers sheet"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        {selectedEntry ? (
          <div className="p-4 space-y-4 overflow-y-auto">
            {actionError && (
              <div className="rounded-xl bg-[#2A0918] border border-[#F43F5E]/55 px-3 py-2 text-[11px] text-[#FECDD3]">
                {actionError}
              </div>
            )}

            <div className="flex items-center gap-3.5">
              <img
                src={selectedEntry.avatarUrl || '/hiraya-emblem.svg'}
                alt={selectedEntry.displayName}
                className="w-16 h-16 rounded-full object-cover border-2 border-[#C084FC] shadow-[0_0_20px_rgba(168,85,247,0.5)] shrink-0 bg-[#1B083C]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h4 className="text-sm font-extrabold text-white truncate">
                    {selectedEntry.displayName}
                  </h4>
                  {selectedEntry.isVerifiedBadge && (
                    <BadgeCheck
                      size={14}
                      className="text-[#F4D06F] fill-[#7C3AED]/40 shrink-0"
                    />
                  )}
                  {selectedEntry.isHost && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#7C3AED] text-[9.5px] font-bold text-white">
                      <Crown size={9} className="text-[#F4D06F]" />
                      Host
                    </span>
                  )}
                  {!selectedEntry.isHost && selectedEntry.isRoomAdmin && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#7C3AED]/85 border border-[#F4D06F]/55 text-[9.5px] font-bold text-[#FFF7D6]">
                      <ShieldCheck size={9} className="text-[#F4D06F]" />
                      Admin
                    </span>
                  )}
                  {!selectedEntry.isHost && selectedEntry.isGuestSeated && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#10B981]/20 border border-[#34D399]/50 text-[9.5px] font-bold text-[#6EE7B7]">
                      Seat {(selectedEntry.seatIndex ?? 0) + 1}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-[#DDD6FE] truncate">
                  @{selectedEntry.username}
                  {selectedEntry.bigoId ? ` · ID: ${selectedEntry.bigoId}` : ''}
                </p>

                {/* Conditional Badges Only */}
                <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                  {selectedFamBadge && (
                    <span className="px-2 py-0.5 rounded-full bg-[#1B123A] border border-[#34D399]/50 text-[#6EE7B7] font-bold">
                      {selectedFamBadge}
                    </span>
                  )}
                  {selectedEntry.userLevel !== undefined && (
                    <span className="px-2 py-0.5 rounded-full bg-[#2B1055] border border-[#C084FC]/40 text-[#F4D06F] font-bold tabular-nums">
                      Lv.{selectedEntry.userLevel}
                    </span>
                  )}
                  {(selectedEntry.vipLevel ?? 0) > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#F4D06F] text-[#1A0836] font-extrabold tabular-nums">
                      VIP {selectedEntry.vipLevel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Main Profile Personal Details: Gender, Age, Height, Weight, Hobbies */}
            <div className="rounded-2xl bg-[#0B0419]/85 border border-white/10 p-3 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="rounded-xl bg-[#160832] border border-white/10 px-2 py-1.5">
                  <p className="text-[9px] uppercase tracking-wider text-[#B8A7D9]">
                    Gender
                  </p>
                  <p className="text-xs font-bold text-white truncate">
                    {selectedProfile?.gender || 'Not set'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#160832] border border-white/10 px-2 py-1.5">
                  <p className="text-[9px] uppercase tracking-wider text-[#B8A7D9]">
                    Age
                  </p>
                  <p className="text-xs font-bold text-white tabular-nums">
                    {typeof selectedProfile?.age === 'number' && selectedProfile.age > 0
                      ? `${selectedProfile.age} yrs`
                      : 'Not set'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#160832] border border-white/10 px-2 py-1.5">
                  <p className="text-[9px] uppercase tracking-wider text-[#B8A7D9]">
                    Height
                  </p>
                  <p className="text-xs font-bold text-white truncate">
                    {selectedProfile?.height || 'Not set'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#160832] border border-white/10 px-2 py-1.5">
                  <p className="text-[9px] uppercase tracking-wider text-[#B8A7D9]">
                    Weight
                  </p>
                  <p className="text-xs font-bold text-white truncate">
                    {selectedProfile?.weight || 'Not set'}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[9.5px] uppercase tracking-wider text-[#B8A7D9] font-bold">
                  Hobbies
                </p>
                {selectedProfile?.hobbies && selectedProfile.hobbies.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedProfile.hobbies.map((hobby) => (
                      <span
                        key={hobby}
                        className="px-2 py-0.5 rounded-full bg-[#24104A] border border-[#F4D06F]/35 text-[10px] font-semibold text-[#FDE68A]"
                      >
                        {hobby}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#9E8EC4]">No hobbies added yet.</p>
                )}
              </div>

              {selectedProfile?.bio && (
                <p className="text-xs text-[#E9D5FF]/90 pt-2 border-t border-white/10 leading-relaxed">
                  {selectedProfile.bio}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-[#0B0419]/80 border border-white/10 py-2">
                <p className="text-xs font-extrabold text-[#FFF7D6] tabular-nums">
                  {followersCount}
                </p>
                <p className="text-[10px] text-[#C4B5FD]">Followers</p>
              </div>
              <div className="rounded-xl bg-[#0B0419]/80 border border-white/10 py-2">
                <p className="text-xs font-extrabold text-[#FFF7D6] tabular-nums">
                  {followingCount}
                </p>
                <p className="text-[10px] text-[#C4B5FD]">Following</p>
              </div>
            </div>

            {selectedEntry.uid !== myAccount.uid ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={followBusyUid === selectedEntry.uid}
                  onClick={() => void handleToggleFollow(selectedEntry)}
                  className={`flex-1 h-10 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
                    isFollowingTarget
                      ? 'bg-white/12 border border-white/25 text-[#E9D5FF] hover:bg-white/18'
                      : 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-[0_6px_18px_rgba(168,85,247,0.45)]'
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

                {onStartDirectMessage && (
                  <button
                    type="button"
                    disabled={dmBusy}
                    onClick={() => void handleMessageUser(selectedEntry)}
                    className="flex-1 h-10 rounded-2xl bg-[#271055] hover:bg-[#351773] border border-[#C084FC]/55 text-[#FFF7D6] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <MessageCircle size={14} className="text-[#F4D06F]" />
                    <span>{dmBusy ? 'Opening...' : 'Message'}</span>
                  </button>
                )}
              </div>
            ) : (
              <p className="text-center text-[11px] text-[#C4B5FD]">
                This is your active HIRAYA profile in this live room.
              </p>
            )}
          </div>
        ) : activeTab === 'top_gifters' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2">
            <div className="rounded-2xl bg-[#1A083E]/85 border border-[#F4D06F]/35 px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Trophy size={14} className="text-[#FDE047]" />
                <span className="text-[11px] font-extrabold text-[#FFF7D6]">
                  Top 1 – 10 Gifters to {room.hostName}
                </span>
              </div>
              <span className="text-[10px] text-[#F4D06F] font-semibold">
                Tap user for profile
              </span>
            </div>

            {topGifters.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <Gem size={24} className="text-[#C084FC] mx-auto opacity-75" />
                <p className="text-xs font-bold text-white">No gifts received yet</p>
                <p className="text-[11px] text-[#C4B5FD]">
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
                      ? 'bg-gradient-to-r from-[#2E1605]/80 via-[#220B4E]/80 to-[#14052E] border-[#FDE047]/65'
                      : g.rank === 2
                        ? 'bg-gradient-to-r from-[#1E293B]/65 via-[#1C0A42]/80 to-[#12052B] border-[#CBD5E1]/55'
                        : g.rank === 3
                          ? 'bg-gradient-to-r from-[#2D140A]/70 via-[#1A083D]/80 to-[#12052B] border-[#FB923C]/55'
                          : 'bg-[#0E0522]/85 hover:bg-[#1E0A44] border-white/10'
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
                          <span className="px-1.5 py-0 rounded-full bg-[#1B123A] border border-[#34D399]/50 text-[8.5px] font-bold text-[#6EE7B7]">
                            {g.familyBadge}
                          </span>
                        )}
                        <span className="px-1.5 py-0 rounded-full bg-[#24104A] border border-[#C084FC]/40 text-[8.5px] font-bold text-[#E9D5FF] tabular-nums">
                          Lv.{g.userLevel}
                        </span>
                        {g.vipLevel > 0 && (
                          <span className="px-1.5 py-0 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#F4D06F] text-[8.5px] font-extrabold text-[#1A0836] tabular-nums">
                            VIP {g.vipLevel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="inline-flex items-center gap-1 text-xs font-extrabold text-[#F4D06F] tabular-nums">
                      <Gem size={11} className="text-[#38BDF8]" />
                      <span>{g.totalDiamonds.toLocaleString()}</span>
                    </p>
                    <p className="text-[9.5px] text-[#C4B5FD] tabular-nums">
                      {g.giftCount} gift{g.giftCount > 1 ? 's' : ''}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Search Input */}
            <div className="px-4 pt-3 pb-2 shrink-0">
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#C4B5FD]"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search active viewers..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#0B0419]/90 border border-[#7C3AED]/45 text-xs text-white placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
                />
              </div>
            </div>

            {viewersError && (
              <div className="mx-4 mb-2 rounded-xl bg-[#2A0918] border border-[#F43F5E]/55 px-3 py-1.5 text-[11px] text-[#FECDD3]">
                {viewersError}
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 space-y-1.5">
              {viewersLoading && allViewers.length === 0 ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#DDD6FE]">
                  <Loader2 size={15} className="animate-spin text-[#F4D06F]" />
                  <span>Loading viewers...</span>
                </div>
              ) : paginatedViewers.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#C4B5FD]">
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
                        className="w-full px-2.5 py-2 rounded-2xl bg-[#0E0522]/85 hover:bg-[#1E0A44] border border-white/10 hover:border-[#C084FC]/55 flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={v.avatarUrl || '/hiraya-emblem.svg'}
                            alt={v.displayName}
                            className="w-9 h-9 rounded-full object-cover border border-[#C084FC]/60 shrink-0 bg-[#1B083C]"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1 min-w-0 flex-wrap">
                              <span className="text-xs font-bold text-white truncate">
                                {v.displayName}
                              </span>
                              {v.isVerifiedBadge && (
                                <BadgeCheck
                                  size={11}
                                  className="text-[#F4D06F] shrink-0"
                                />
                              )}
                              {v.isHost && (
                                <span className="px-1.5 py-0 rounded-full bg-[#7C3AED] text-[9px] font-bold text-white shrink-0">
                                  Host
                                </span>
                              )}
                              {!v.isHost && v.isRoomAdmin && (
                                <span className="px-1.5 py-0 rounded-full bg-[#7C3AED]/85 border border-[#F4D06F]/50 text-[8.5px] font-extrabold text-[#FFF7D6] shrink-0">
                                  Admin
                                </span>
                              )}
                              {!v.isHost && v.isGuestSeated && (
                                <span className="px-1.5 py-0 rounded-full bg-[#10B981]/25 text-[9px] font-bold text-[#6EE7B7] shrink-0">
                                  Guest
                                </span>
                              )}
                              {isMe && (
                                <span className="text-[9.5px] text-[#F4D06F] font-semibold shrink-0">
                                  (You)
                                </span>
                              )}
                            </div>

                            {/* Badges: Fam Badge (only if user has one) + Level + VIP (only if > 0) */}
                            <div className="flex items-center gap-1 flex-wrap">
                              {famBadge && (
                                <span className="px-1.5 py-0 rounded-full bg-[#1B123A] border border-[#34D399]/50 text-[8.5px] font-bold text-[#6EE7B7]">
                                  {famBadge}
                                </span>
                              )}
                              {v.userLevel !== undefined && (
                                <span className="px-1.5 py-0 rounded-full bg-[#24104A] border border-[#C084FC]/45 text-[8.5px] font-bold text-[#E9D5FF] tabular-nums">
                                  Lv.{v.userLevel}
                                </span>
                              )}
                              {(v.vipLevel ?? 0) > 0 && (
                                <span className="px-1.5 py-0 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#F4D06F] text-[8.5px] font-extrabold text-[#1A0836] tabular-nums">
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
                                ? 'bg-white/10 text-[#E9D5FF] border border-white/20'
                                : 'bg-[#7C3AED] text-white hover:bg-[#8B5CF6]'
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
                      className="w-full h-9 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-[#F5D0FE] flex items-center justify-center gap-1.5 cursor-pointer mt-2"
                    >
                      <Sparkles size={12} className="text-[#F4D06F]" />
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
});
