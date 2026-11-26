import { memo, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Crown,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  FollowRelation,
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
  userLevel?: number;
  vipLevel?: number;
  isVerifiedBadge?: boolean;
  isHost: boolean;
  isGuestSeated: boolean;
  seatIndex?: number;
  memberProfile?: MemberDirectoryProfile;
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
  livekitViewerUids: string[];
  onClose: () => void;
  onStartDirectMessage?: (member: MemberDirectoryProfile) => Promise<void> | void;
  onFollowNotification?: (targetName: string, nowFollowing: boolean) => void;
}

const PAGE_SIZE = 24;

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
  livekitViewerUids,
  onClose,
  onStartDirectMessage,
  onFollowNotification,
}: ViewerListAndProfileModalProps) {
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

  // Merge real Firestore viewer presence + seated guests + active LiveKit participants + Host (zero fake entries)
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
        isGuestSeated: Boolean(seat),
        seatIndex: seat?.seatIndex,
        memberProfile: member ?? existing?.memberProfile,
      });
    };

    // Always include active Host first
    upsertEntry(room.hostUid, {
      displayName: room.hostName,
      avatarUrl: room.hostAvatar,
      bigoId: room.hostBigoId,
    });

    // Include Firestore viewers collection
    for (const v of viewers) {
      upsertEntry(v.uid, {
        username: v.username,
        displayName: v.displayName,
        avatarUrl: v.avatarUrl,
        bigoId: v.bigoId,
        familyRole: v.familyRole,
        userLevel: v.userLevel,
        vipLevel: v.vipLevel,
        isVerifiedBadge: v.isVerifiedBadge,
      });
    }

    // Include seated guests
    for (const s of seats) {
      upsertEntry(s.uid, {
        username: s.username,
        displayName: s.displayName,
        avatarUrl: s.avatarUrl,
        bigoId: s.bigoId,
        familyRole: s.familyRole,
      });
    }

    // Include currently connected LiveKit participants matching directory/self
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
          });
        } else if (uid === myAccount.uid) {
          upsertEntry(uid, {
            username: myAccount.username,
            displayName: myAccount.displayName,
            avatarUrl: myAccount.profilePicture,
            bigoId: myAccount.bigoId,
            familyRole: myAccount.familyRole,
            userLevel: myAccount.userLevel,
            vipLevel: myAccount.vipLevel,
            isVerifiedBadge: myAccount.isVerifiedBadge,
          });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      if (a.isGuestSeated !== b.isGuestSeated) return a.isGuestSeated ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [
    membersByUid,
    seatsByUid,
    room.hostUid,
    room.hostName,
    room.hostAvatar,
    room.hostBigoId,
    viewers,
    seats,
    livekitViewerUids,
    myAccount,
  ]);

  const filteredViewers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allViewers;
    return allViewers.filter(
      (v) =>
        v.displayName.toLowerCase().includes(q) ||
        v.username.toLowerCase().includes(q) ||
        (v.bigoId || '').toLowerCase().includes(q) ||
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
          userLevel: m.userLevel,
          vipLevel: m.vipLevel,
          isVerifiedBadge: m.isVerifiedBadge,
          isHost: m.uid === room.hostUid,
          isGuestSeated: seatsByUid.has(m.uid),
          seatIndex: seatsByUid.get(m.uid)?.seatIndex,
          memberProfile: m,
        };
      })()
    );
  }, [selectedUid, allViewers, membersByUid, room.hostUid, seatsByUid]);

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
        className="w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#1D0944] via-[#13062E] to-[#0B031C] border-t sm:border border-[#C084FC]/45 shadow-[0_-10px_44px_rgba(124,58,237,0.5)] overflow-hidden flex flex-col max-h-[78vh]"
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
              <span>Back to Viewers</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <Users size={15} className="text-[#E879F9]" />
              <h3 className="text-xs font-extrabold text-[#FFF7D6]">
                Viewers in Room ({allViewers.length})
              </h3>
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

                <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-[#F5D0FE] font-semibold">
                    {selectedEntry.familyRole}
                  </span>
                  {selectedEntry.userLevel !== undefined && (
                    <span className="px-2 py-0.5 rounded-full bg-[#2B1055] border border-[#C084FC]/40 text-[#F4D06F] font-bold">
                      Lv.{selectedEntry.userLevel}
                    </span>
                  )}
                  {(selectedEntry.vipLevel ?? 0) > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#F4D06F] text-[#1A0836] font-extrabold">
                      VIP {selectedEntry.vipLevel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {selectedEntry.memberProfile?.bio && (
              <p className="text-xs text-[#E9D5FF]/90 bg-[#0B0419]/80 border border-white/10 rounded-xl px-3 py-2 leading-relaxed">
                {selectedEntry.memberProfile.bio}
              </p>
            )}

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
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 min-w-0">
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
                            <p className="text-[10px] text-[#C4B5FD] truncate">
                              @{v.username} · {v.familyRole}
                            </p>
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
