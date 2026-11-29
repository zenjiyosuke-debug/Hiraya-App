import {
  memo,
  useState,
  useMemo,
  useDeferredValue,
  useEffect,
  useCallback,
} from 'react';
import { NO_AUTOFILL_INPUT_PROPS } from '../utils/noAutofillInputProps';
import {
  Users,
  UserCheck,
  Search,
  X,
  Crown,
  ShieldCheck,
  Shield,
  Flame,
  Copy,
  Check,
  MessageSquare,
  Eye,
  Lock,
} from 'lucide-react';
import {
  FAMILY_MEMBERS_ROSTER,
  type FamilyRosterMember,
} from '../data/membersRoster';
import type { TranslationContent } from '../data/translations';
import type {
  CommunityRole,
  MemberDirectoryProfile,
  UserAccount,
} from '../types/community';
import type { LightboxImage } from '../utils/lightbox';
import { NeonCorners } from './NeonCorners';

interface IndexedRosterMember extends FamilyRosterMember {
  searchIndex: string;
  formattedPoints: string;
  paddedRank: string;
}

const INDEXED_ROSTER_MEMBERS: IndexedRosterMember[] = FAMILY_MEMBERS_ROSTER.map(
  (member) => ({
    ...member,
    searchIndex: [
      member.name,
      member.coreName,
      member.displayIgn,
      (member.roleOverline ?? '').replace(/\s+/g, ''),
      member.badge ?? '',
      String(member.combatPoints),
    ]
      .join('\n')
      .toLowerCase(),
    formattedPoints: member.combatPoints.toLocaleString(),
    paddedRank: `#${String(member.rankIndex).padStart(2, '0')}`,
  })
);

const COMMUNITY_ROLE_FILTERS: Array<'All' | CommunityRole> = [
  'All',
  'Owner',
  'Head Founder',
  'Founder',
  'Manager',
  'Member',
];

interface MemberRowCardProps {
  member: IndexedRosterMember;
  isHighlighted: boolean;
  ownerBadgeLabel: string;
  adminBadgeLabel: string;
  memberBadgeLabel: string;
  combatPointsLabel: string;
  clickToEnlargeLabel: string;
  onEnlarge: (image: LightboxImage) => void;
}

const MemberRowCard = memo(function MemberRowCard({
  member,
  isHighlighted,
  ownerBadgeLabel,
  adminBadgeLabel,
  memberBadgeLabel,
  combatPointsLabel,
  clickToEnlargeLabel,
  onEnlarge,
}: MemberRowCardProps) {
  const cardDomId = `card-${member.id}`;
  const isOwner = member.badge === 'Owner';
  const isAdmin = member.badge === 'Admin';
  const subtitleLine = isOwner
    ? `${ownerBadgeLabel} · ${combatPointsLabel} ${member.formattedPoints}`
    : isAdmin
    ? `${adminBadgeLabel} · ${combatPointsLabel} ${member.formattedPoints}`
    : `${memberBadgeLabel} · ${combatPointsLabel} ${member.formattedPoints}`;

  const crestColorClass =
    member.crestLevel >= 7
      ? 'bg-gradient-to-b from-[#6366F1] to-[#4338CA] border-[#FCD34D] text-[#FFFBEB]'
      : member.crestLevel >= 4
      ? 'bg-gradient-to-b from-[#7C3AED] to-[#4C1D95] border-[#F59E0B] text-[#FEF3C7]'
      : 'bg-gradient-to-b from-[#4F46E5]/85 to-[#312E81] border-[#D4AF37]/80 text-[#FDE68A]';

  return (
    <div
      id={cardDomId}
      className={`tno-member-row-card hiraya-feed-card hiraya-cv-auto ${
        isOwner ? 'tno-member-row-owner' : ''
      } px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 ${
        isHighlighted ? 'tno-target-flash' : ''
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() =>
            onEnlarge({
              src: member.avatarUrl,
              title: member.displayIgn,
              subtitle: subtitleLine,
            })
          }
          className={`group/pic relative shrink-0 w-13 h-13 sm:w-14 sm:h-14 rounded-full p-[1.5px] cursor-zoom-in active:scale-95 transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-[#FCD34D] ${
            isOwner
              ? 'bg-gradient-to-b from-[#FCD34D] via-[#D97706] to-[#991B1B]'
              : isAdmin
              ? 'bg-gradient-to-b from-[#FCD34D]/80 via-[#DC2626] to-[#7F1D1D]'
              : 'bg-gradient-to-b from-[#DC2626]/65 to-[#D4AF37]/40'
          }`}
          aria-label={member.displayIgn}
          title={clickToEnlargeLabel}
        >
          <div className="relative w-full h-full rounded-full overflow-hidden bg-[#1A191B]">
            <img
              src={member.avatarUrl}
              alt={member.displayIgn}
              width={56}
              height={56}
              loading={member.rankIndex <= 14 ? 'eager' : 'lazy'}
              decoding="async"
              className="w-full h-full object-cover scale-[1.03] group-hover/pic:scale-[1.08] transition-transform duration-100 select-none"
            />
          </div>

          {(isOwner || isAdmin) && (
            <span
              title={isOwner ? ownerBadgeLabel : adminBadgeLabel}
              className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border border-[#090406] flex items-center justify-center ${
                isOwner ? 'bg-[#38BDF8] text-white' : 'bg-[#60A5FA] text-white'
              }`}
            >
              {isOwner ? (
                <Crown size={9} aria-hidden="true" />
              ) : (
                <ShieldCheck size={9} aria-hidden="true" />
              )}
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap leading-none">
            <span className="inline-flex items-baseline gap-0.5 text-[13px] sm:text-[15px] font-semibold text-[#F7EFE6] tracking-tight break-all">
              {member.prefixIcon && (
                <span className="shrink-0 mr-0.5">{member.prefixIcon}</span>
              )}
              {member.clanPrefix && (
                <span className="text-[11px] sm:text-xs font-bold tracking-wide text-[#F3EAE0] align-top -translate-y-0.5">
                  {member.clanPrefix}
                </span>
              )}
              {member.roleOverline ? (
                <span className="inline-flex flex-col leading-none">
                  <span className="text-[8px] sm:text-[9px] font-semibold tracking-[0.06em] text-[#DFD2C8] -mb-0.5">
                    {member.roleOverline}
                  </span>
                  <span className="font-bold text-[#F7EFE6]">
                    {member.coreName}
                  </span>
                </span>
              ) : (
                <span className="font-bold text-[#F7EFE6]">
                  {member.coreName}
                </span>
              )}
              {member.nameSup && (
                <sup className="text-[9px] sm:text-[10px] font-semibold text-[#E5DBD2] ml-0.5">
                  {member.nameSup}
                </sup>
              )}
              {member.suffixIcon && (
                <span className="shrink-0 ml-0.5">{member.suffixIcon}</span>
              )}
            </span>

            <span
              className={`inline-flex items-center justify-center gap-0.5 px-1.5 py-[1px] rounded-md border text-[10px] font-extrabold leading-tight shrink-0 ${crestColorClass}`}
              aria-label={`Rank crest ${member.crestLevel}`}
            >
              <Shield size={9} className="opacity-85" aria-hidden="true" />
              <span>{member.crestLevel}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#A38E87] tabular-nums">
            <span>{combatPointsLabel}</span>
            <Flame
              size={12}
              className="text-[#F59E0B] shrink-0"
              aria-hidden="true"
            />
            <span className="font-semibold text-[#E5DBD2]">
              {member.combatPoints}
            </span>
          </div>
        </div>
      </div>

      <div className="shrink-0 flex flex-col items-end gap-1">
        <span className="font-mono text-[10px] text-[#8E7A73]">
          {member.paddedRank}
        </span>
        {isOwner && (
          <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[9px] font-bold uppercase tracking-wider text-[#FCD34D]">
            {ownerBadgeLabel}
          </span>
        )}
        {isAdmin && (
          <span className="px-2 py-0.5 rounded-full bg-[#DC2626]/20 border border-[#EF4444]/45 text-[9px] font-bold uppercase tracking-wider text-[#FCA5A5]">
            {adminBadgeLabel}
          </span>
        )}
      </div>
    </div>
  );
});

interface MembersSectionProps {
  t: TranslationContent;
  highlightedId: string | null;
  onEnlargeImage: (image: LightboxImage) => void;
  communityMembers: MemberDirectoryProfile[];
  myAccount: UserAccount | null;
  isApprovedCommunityUser: boolean;
  onOpenAuth: () => void;
  onOpenMemberProfile: (member: MemberDirectoryProfile) => void;
  onStartDirectMessage: (member: MemberDirectoryProfile) => Promise<void>;
}

const ROSTER_RENDER_STEP = 36;
const COMMUNITY_RENDER_STEP = 36;

export const MembersSection = memo(function MembersSection({
  t,
  highlightedId,
  onEnlargeImage,
  communityMembers,
  myAccount,
  isApprovedCommunityUser,
  onOpenAuth,
  onOpenMemberProfile,
  onStartDirectMessage,
}: MembersSectionProps) {
  const [directoryTab, setDirectoryTab] = useState<'roster' | 'community'>(
    'roster'
  );
  const [membersFilter, setMembersFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | CommunityRole>('All');
  const [copiedBigoUid, setCopiedBigoUid] = useState<string | null>(null);
  const deferredFilter = useDeferredValue(membersFilter);

  const filteredMembers = useMemo(() => {
    const q = deferredFilter.trim().toLowerCase();
    if (!q) return INDEXED_ROSTER_MEMBERS;
    return INDEXED_ROSTER_MEMBERS.filter((m) => m.searchIndex.includes(q));
  }, [deferredFilter]);

  const filteredCommunity = useMemo(() => {
    const q = deferredFilter.trim().toLowerCase();
    return communityMembers
      .filter((m) => roleFilter === 'All' || m.familyRole === roleFilter)
      .filter(
        (m) =>
          !q ||
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          m.bigoId.toLowerCase().includes(q) ||
          m.familyRole.toLowerCase().includes(q)
      );
  }, [communityMembers, roleFilter, deferredFilter]);

  const [renderLimit, setRenderLimit] = useState(ROSTER_RENDER_STEP);
  const [communityRenderLimit, setCommunityRenderLimit] = useState(
    COMMUNITY_RENDER_STEP
  );

  useEffect(() => {
    setRenderLimit(ROSTER_RENDER_STEP);
    setCommunityRenderLimit(COMMUNITY_RENDER_STEP);
  }, [deferredFilter, roleFilter, directoryTab]);

  useEffect(() => {
    if (!highlightedId) return;
    const idx = filteredMembers.findIndex(
      (m) => `card-${m.id}` === highlightedId
    );
    if (idx >= renderLimit) {
      setRenderLimit(idx + 12);
    }
  }, [highlightedId, filteredMembers, renderLimit]);

  const visibleMembers = useMemo(
    () =>
      renderLimit >= filteredMembers.length
        ? filteredMembers
        : filteredMembers.slice(0, renderLimit),
    [filteredMembers, renderLimit]
  );

  const visibleCommunity = useMemo(
    () =>
      communityRenderLimit >= filteredCommunity.length
        ? filteredCommunity
        : filteredCommunity.slice(0, communityRenderLimit),
    [filteredCommunity, communityRenderLimit]
  );

  const handleClear = useCallback(() => {
    setMembersFilter('');
    setRoleFilter('All');
  }, []);

  const handleCopyCommunityBigo = useCallback((uid: string, bigoId: string) => {
    navigator.clipboard?.writeText(bigoId).catch(() => {});
    setCopiedBigoUid(uid);
    setTimeout(() => {
      setCopiedBigoUid((prev) => (prev === uid ? null : prev));
    }, 1500);
  }, []);

  return (
    <section id="members-directory" className="py-6 sm:py-9 lg:py-11">
      <div className="max-w-[1040px] mx-auto px-3 sm:px-5 space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#C4B5FD]">
              <UserCheck size={13} aria-hidden="true" />
              <span>{t.membersPage.eyebrow}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight hiraya-brand-gradient-text">
              {t.membersPage.heading}
            </h1>
            <p className="text-xs sm:text-sm text-[#B8B2CC] leading-relaxed">
              {t.membersPage.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setDirectoryTab('roster')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
                directoryTab === 'roster'
                  ? 'tno-nav-active text-white'
                  : 'bg-[#221E32] border border-white/10 text-[#C4B5FD] hover:border-[#8B5CF6] hover:text-white'
              }`}
            >
              <Users size={13} />
              <span>Official Roster ({FAMILY_MEMBERS_ROSTER.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setDirectoryTab('community')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
                directoryTab === 'community'
                  ? 'tno-nav-active text-white'
                  : 'bg-[#221E32] border border-white/10 text-[#C4B5FD] hover:border-[#8B5CF6] hover:text-white'
              }`}
            >
              <ShieldCheck size={13} />
              <span>
                HIRAYA Accounts ({communityMembers.length})
              </span>
            </button>
          </div>
        </div>

        {/* Search & Filter Banner */}
        <div className="tno-rules-banner-frame p-3 sm:p-4 space-y-3">
          <NeonCorners tone="crimson" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FCD34D]"
                aria-hidden="true"
              />
              <input
                type="search"
                inputMode="text"
                enterKeyHint="search"
                name="hiraya_members_search"
                {...NO_AUTOFILL_INPUT_PROPS}
                value={membersFilter}
                onChange={(e) => setMembersFilter(e.target.value)}
                placeholder={
                  directoryTab === 'community'
                    ? 'Search name, @username, User ID, or role...'
                    : t.membersPage.filterPlaceholder
                }
                aria-label={t.membersPage.filterPlaceholder}
                className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm bg-[#161423] border border-white/15 rounded-full text-[#F8FAFC] placeholder-[#9B95B0] focus:outline-none focus:border-[#FCD34D]"
              />
              {membersFilter && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label={t.membersPage.clearFilter}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B8B2CC] hover:text-[#FCD34D] cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <p className="text-[11px] sm:text-xs font-medium text-[#E2DFF0] tabular-nums">
              {directoryTab === 'community'
                ? `Showing ${filteredCommunity.length} of ${communityMembers.length} approved accounts`
                : t.membersPage.showingCount(
                    filteredMembers.length,
                    FAMILY_MEMBERS_ROSTER.length
                  )}
            </p>
          </div>

          {directoryTab === 'community' && (
            <div className="relative z-10 flex flex-wrap gap-1.5">
              {COMMUNITY_ROLE_FILTERS.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    roleFilter === role
                      ? 'tno-nav-active text-white'
                      : 'bg-[#161423] border border-white/10 text-[#E2DFF0] hover:border-[#D4AF37]/50'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* TAB A: OFFICIAL 106-MEMBER ROSTER (Preserved Intact) */}
        {directoryTab === 'roster' && (
          <>
            {filteredMembers.length > 0 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 sm:gap-3">
                  {visibleMembers.map((member) => (
                    <MemberRowCard
                      key={member.id}
                      member={member}
                      isHighlighted={highlightedId === `card-${member.id}`}
                      ownerBadgeLabel={t.membersPage.ownerBadge}
                      adminBadgeLabel={t.membersPage.adminBadge}
                      memberBadgeLabel={t.membersPage.memberBadge}
                      combatPointsLabel={t.membersPage.combatPointsLabel}
                      clickToEnlargeLabel={t.modals.clickToEnlarge}
                      onEnlarge={onEnlargeImage}
                    />
                  ))}
                </div>
                {filteredMembers.length > renderLimit && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setRenderLimit((prev) => prev + ROSTER_RENDER_STEP)}
                      className="tno-btn-gold-outline px-5 py-2 rounded-full text-xs font-bold text-[#FCD34D] cursor-pointer"
                    >
                      Show More ({filteredMembers.length - renderLimit} remaining)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="tno-card-role-frame p-8 text-center space-y-3">
                <NeonCorners tone="crimson" />
                <p className="relative z-10 text-sm text-[#CFC2BA]">
                  {t.membersPage.noMatches}
                </p>
                <button
                  type="button"
                  onClick={handleClear}
                  className="relative z-10 tno-btn-gold-outline inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-[#FCD34D] active:scale-95 cursor-pointer"
                >
                  <span>{t.membersPage.clearFilter}</span>
                </button>
              </div>
            )}
          </>
        )}

        {/* TAB B: LIVE REGISTERED COMMUNITY ACCOUNTS DIRECTORY */}
        {directoryTab === 'community' && (
          <>
            {!isApprovedCommunityUser ? (
              <div className="tno-card-role-frame p-7 text-center space-y-3">
                <NeonCorners tone="crimson" />
                <Lock
                  size={24}
                  className="text-[#FCD34D] mx-auto relative z-10"
                />
                <h2 className="relative z-10 text-base font-bold text-[#FCD34D]">
                  Member Directory Access
                </h2>
                <p className="relative z-10 text-xs sm:text-sm text-[#DDD4F0] max-w-md mx-auto">
                  {!myAccount
                    ? 'Sign in or register a HIRAYA account to browse live creator profiles, view online status, and send direct messages.'
                    : 'Your account currently has restricted community access. Contact HIRAYA leadership for assistance.'}
                </p>
                {!myAccount && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="relative z-10 tno-nav-active px-5 py-2 rounded-full text-xs font-semibold text-white cursor-pointer"
                  >
                    Sign In / Register
                  </button>
                )}
              </div>
            ) : filteredCommunity.length > 0 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {visibleCommunity.map((m) => {
                    const avatar =
                      m.profilePicture ||
                      '/hiraya-emblem.svg';
                    const isMe = myAccount?.uid === m.uid;
                    return (
                      <div
                        key={m.uid}
                        className="tno-card-role-frame hiraya-feed-card hiraya-cv-auto p-4 flex flex-col justify-between gap-3"
                      >
                        <NeonCorners
                          tone={m.familyRole === 'Owner' ? 'gold' : 'crimson'}
                        />
                        <div className="relative z-10 flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              onEnlargeImage({
                                src: avatar,
                                title: m.displayName,
                                subtitle: `@${m.username} · User ID: ${m.bigoId}`,
                              })
                            }
                            className="relative shrink-0 w-14 h-14 rounded-full p-[1.5px] bg-gradient-to-b from-[#FCD34D]/80 to-[#991B1B]/80 cursor-zoom-in"
                          >
                            <img
                              src={avatar}
                              alt={m.displayName}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full rounded-full object-cover bg-[#090406]"
                            />
                            <span
                              title={m.isOnline ? 'Online' : 'Offline'}
                              className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-[#090406] ${
                                m.isOnline ? 'bg-[#34D399]' : 'bg-[#6B7280]'
                              }`}
                            />
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-bold text-[#F7EFE6] truncate">
                                {m.displayName}
                              </p>
                              <span className="px-2 py-0.5 rounded-full bg-[#240A0E] border border-[#D4AF37]/45 text-[10px] font-bold text-[#FCD34D] shrink-0">
                                {m.familyRole}
                              </span>
                            </div>
                            <p className="text-xs text-[#A38E87] truncate">
                              @{m.username} ·{' '}
                              <span
                                className={
                                  m.isOnline ? 'text-[#34D399]' : 'text-[#9CA3AF]'
                                }
                              >
                                {m.isOnline ? 'Online' : 'Offline'}
                              </span>
                            </p>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-[#B8A9A3]">
                                User ID:
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyCommunityBigo(m.uid, m.bigoId)
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0E0507] border border-[#D4AF37]/30 font-mono text-[11px] font-semibold text-[#FCD34D] cursor-pointer"
                              >
                                <span>{m.bigoId}</span>
                                {copiedBigoUid === m.uid ? (
                                  <Check size={10} className="text-[#34D399]" />
                                ) : (
                                  <Copy size={10} className="text-[#A38E87]" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="relative z-10 flex items-center gap-2 pt-1 border-t border-[#2B1216]">
                          <button
                            type="button"
                            onClick={() => onOpenMemberProfile(m)}
                            className="flex-1 tno-btn-gold-outline inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full text-xs font-semibold text-[#FCD34D] cursor-pointer"
                          >
                            <Eye size={12} />
                            <span>View Profile</span>
                          </button>

                          {!isMe && (
                            <button
                              type="button"
                              onClick={() => onStartDirectMessage(m)}
                              className="flex-1 tno-nav-active inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full text-xs font-semibold text-white cursor-pointer"
                            >
                              <MessageSquare size={12} />
                              <span>Send Message</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {filteredCommunity.length > communityRenderLimit && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCommunityRenderLimit((prev) => prev + COMMUNITY_RENDER_STEP)
                      }
                      className="tno-btn-gold-outline px-5 py-2 rounded-full text-xs font-bold text-[#FCD34D] cursor-pointer"
                    >
                      Show More ({filteredCommunity.length - communityRenderLimit} remaining)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="tno-card-role-frame p-8 text-center space-y-2">
                <NeonCorners tone="crimson" />
                <p className="relative z-10 text-sm text-[#CFC2BA]">
                  No community member accounts matched your filter.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
});
