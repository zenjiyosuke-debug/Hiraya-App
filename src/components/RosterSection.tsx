import { memo, type MouseEvent as ReactMouseEvent } from 'react';
import {
  Crown,
  ShieldCheck,
  Sparkles,
  ZoomIn,
  ArrowRight,
  Copy,
  Check,
  BookOpen,
  Eye,
  Handshake,
  Ban,
  Heart,
  Users,
  Palette,
} from 'lucide-react';
import type { Language, TranslationContent } from '../data/translations';
import type { FamilyMember } from '../types/family';
import { MemberAvatar } from './MemberAvatar';
import { NeonCorners } from './NeonCorners';
import { type LightboxImage, memberToLightbox } from '../utils/lightbox';

const PILLAR_ICONS = [Handshake, Ban, Crown, Heart, Users];

interface RosterSectionProps {
  t: TranslationContent;
  language: Language;
  region: string;
  visitCount: number | null;
  ownerMembers: FamilyMember[];
  sortedRoleHolders: FamilyMember[];
  totalAllCount: number;
  highlightedId: string | null;
  copiedMemberId: string | null;
  onCopyId: (
    e: ReactMouseEvent<HTMLButtonElement>,
    memberId: string,
    bigoId: string
  ) => void;
  onSelectMember: (member: FamilyMember) => void;
  onEnlargeImage: (image: LightboxImage) => void;
  onSwitchSection: (section: 'rules' | 'hub') => void;
  onExploreClick: () => void;
}

export const RosterSection = memo(function RosterSection({
  t,
  language,
  region,
  visitCount,
  ownerMembers,
  sortedRoleHolders,
  totalAllCount,
  highlightedId,
  copiedMemberId,
  onCopyId,
  onSelectMember,
  onEnlargeImage,
  onSwitchSection,
  onExploreClick,
}: RosterSectionProps) {
  return (
    <div>
      {/* Compact Cinematic Hero Banner Directly Below Top Bar */}
      <section className="relative overflow-hidden tno-hero-canvas">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(122deg,transparent_36%,rgba(124,58,237,0.22)_48%,transparent_54%),linear-gradient(58deg,transparent_44%,rgba(212,175,55,0.1)_52%,transparent_58%)]"
        />

        {/* Right-Side Forged Violet-Gold HIRAYA Emblem Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 sm:right-4 lg:right-[7%] top-1/2 -translate-y-1/2 w-40 h-40 sm:w-52 sm:h-52 lg:w-60 lg:h-60 flex items-center justify-center"
        >
          <div className="absolute inset-1 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.42)_0%,rgba(76,29,149,0.18)_52%,transparent_72%)]" />
          <img
            src="/hiraya-emblem.svg"
            alt=""
            width={240}
            height={240}
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="relative z-10 w-full h-full object-contain rounded-full opacity-45 sm:opacity-75 lg:opacity-90 select-none"
          />
          <div className="absolute inset-0 z-20 rounded-full bg-[radial-gradient(circle_at_center,transparent_46%,#0e0524_78%)]" />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070312]/95 via-[#070312]/70 to-transparent lg:via-[#070312]/30"
        />

        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-5 sm:py-7 lg:py-8 relative z-10">
          <div className="max-w-md lg:max-w-lg space-y-2 text-left">
            <p className="text-[10px] sm:text-xs font-semibold tracking-[0.16em] uppercase text-[#C4B5FD]">
              {t.roster.kicker} <span aria-hidden="true">·</span> {region}
            </p>

            <div>
              <Crown
                size={24}
                className="sm:w-7 sm:h-7 text-[#F4D06F] mb-0.5 ml-4 sm:ml-6"
                aria-hidden="true"
              />
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[0.06em] tno-gold-shimmer leading-none">
                HIRAYA
              </h1>
              <p className="font-display text-sm sm:text-lg font-bold tracking-[0.16em] text-[#DDD3F3] mt-1">
                LIVE · CONNECT · SHINE
              </p>
            </div>

            <p className="text-xs sm:text-sm text-[#EFE5DC] max-w-[260px] sm:max-w-md leading-relaxed">
              {t.roster.description}
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={onExploreClick}
                className="tno-btn-gold-outline inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold text-[#FFF7D6] active:scale-95 cursor-pointer group"
              >
                <Crown size={13} className="text-[#F4D06F]" aria-hidden="true" />
                <span>{t.roster.heroCta}</span>
                <ArrowRight
                  size={13}
                  className="text-[#F4D06F] transition-transform duration-100 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="tno-crimson-beam" />
      </section>

      {/* Separated Owner Spotlight + Balanced Neon-Framed Roles Grid */}
      <section id="roles-roster" className="py-4 sm:py-6 lg:py-8">
        <div className="max-w-[1100px] mx-auto px-3 sm:px-5 space-y-5 sm:space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 rounded-full bg-[#0E0407]/90 border border-[#DC2626]/30 text-[11px] sm:text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#DFD2C8] tabular-nums">
              <Eye size={13} className="text-[#EF4444]" aria-hidden="true" />
              <span>{t.footer.visitsLabel}:</span>
              <strong className="font-mono font-semibold text-[#FCD34D]">
                {visitCount !== null
                  ? visitCount.toLocaleString()
                  : t.footer.visitsLoading}
              </strong>
            </span>
            <p className="text-[#CBBBA8] tabular-nums">
              {t.roster.showingCount(totalAllCount, totalAllCount)}
            </p>
          </div>

          {/* SEPARATE OWNER SPOTLIGHT SECTION */}
          {ownerMembers.length > 0 && (
            <div id="owner" className="space-y-3">
              <div className="flex items-center justify-center gap-3 sm:gap-4">
                <div
                  aria-hidden="true"
                  className="flex-1 max-w-[180px] tno-laser-line"
                />
                <h2 className="inline-flex items-center justify-center gap-1.5 text-sm sm:text-lg lg:text-xl font-bold tracking-wide whitespace-nowrap">
                  <Crown
                    size={16}
                    className="sm:w-[18px] sm:h-[18px] text-[#FCD34D] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="tno-gold-shimmer">{t.roster.ownerHeading}</span>
                </h2>
                <div
                  aria-hidden="true"
                  className="flex-1 max-w-[180px] tno-laser-line"
                />
              </div>

              <div className="space-y-3">
                {ownerMembers.map((owner, index) => {
                  const ownerCardId = index === 0 ? 'owner-card' : `card-${owner.id}`;
                  const specialtyText =
                    owner.specialty || t.memberText[owner.id]?.specialty || owner.role;
                  const bioText =
                    owner.bio || t.memberText[owner.id]?.bio || '';
                  return (
                    <div
                      key={owner.id}
                      id={ownerCardId}
                      onClick={() => onSelectMember(owner)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectMember(owner);
                        }
                      }}
                      className={`group tno-card-owner-glow overflow-hidden cursor-pointer hover:-translate-y-0.5 active:scale-[0.992] focus-visible:outline-2 focus-visible:outline-[#FCD34D] ${
                        highlightedId === ownerCardId ? 'tno-target-flash' : ''
                      }`}
                    >
                      <NeonCorners tone="gold" />
                      <div aria-hidden="true" className="tno-crimson-beam" />
                      <div className="relative z-10 p-3.5 sm:p-5 flex flex-col sm:flex-row items-center gap-3.5 sm:gap-5 text-center sm:text-left">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEnlargeImage(memberToLightbox(owner, language));
                          }}
                          className="group/pic tno-portrait-neon-gold relative shrink-0 w-24 h-24 sm:w-28 sm:h-28 rounded-xl p-[2px] bg-gradient-to-b from-[#D4AF37]/80 via-[#B45309]/70 to-[#991B1B]/75 cursor-zoom-in active:scale-95 transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-[#FCD34D]"
                          aria-label={owner.name}
                          title={t.modals.clickToEnlarge}
                        >
                          <div className="relative w-full h-full rounded-[10px] overflow-hidden bg-[#080305]">
                            <MemberAvatar
                              src={owner.avatarUrl}
                              name={owner.name}
                              eager
                              className="w-full h-full rounded-[10px] group-hover/pic:scale-[1.04] transition-transform duration-100"
                            />
                            <span className="absolute inset-0 bg-black/45 opacity-0 group-hover/pic:opacity-100 transition-opacity duration-100 flex items-center justify-center text-[#FCD34D]">
                              <ZoomIn size={18} aria-hidden="true" />
                            </span>
                          </div>
                        </button>

                        <div className="min-w-0 flex-1 space-y-1.5 w-full">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                            <span className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-[11px] font-semibold tracking-wide text-[#FCD34D]">
                              <Crown
                                size={13}
                                className="text-[#FCD34D]"
                                aria-hidden="true"
                              />
                              <span>{t.roleLabels[owner.role]}</span>
                              <span className="text-[#D4AF37]/50" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-[#F87171]">{specialtyText}</span>
                            </span>

                            {owner.bigoId && (
                              <button
                                type="button"
                                onClick={(e) =>
                                  onCopyId(e, owner.id, owner.bigoId!)
                                }
                                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#12070A] border border-[#D4AF37]/38 hover:border-[#FCD34D]/75 text-[11px] tracking-wide transition-colors duration-100 cursor-pointer self-center sm:self-auto active:scale-95"
                                title={t.roster.copyTitle}
                              >
                                <span className="text-[#B8A9A3] font-medium">
                                  {t.roster.bigoIdLabel}
                                </span>
                                <span className="font-mono font-semibold text-[#FCD34D]">
                                  {copiedMemberId === owner.id
                                    ? t.roster.copiedLabel
                                    : owner.bigoId}
                                </span>
                                {copiedMemberId === owner.id ? (
                                  <Check
                                    size={11}
                                    className="text-[#34D399]"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Copy
                                    size={11}
                                    className="text-[#B8A9A3]"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            )}
                          </div>

                          <h3 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wider tno-gold-shimmer leading-tight">
                            {owner.name}
                          </h3>

                          <p className="text-xs text-[#DFD2C8] leading-relaxed max-w-2xl mx-auto sm:mx-0">
                            {bioText}
                          </p>

                          <div className="pt-0.5 flex justify-center sm:justify-end">
                            <span className="tno-btn-gold-outline inline-flex items-center justify-center gap-1.5 px-4 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold text-[#FFF6D6]">
                              <span>{t.roster.viewProfile}</span>
                              <ArrowRight
                                size={12}
                                className="text-[#FCD34D] transition-transform duration-100 group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SEPARATE OFFICIAL FAMILY ROLES GRID (2-Col CP / 4-Col Desktop) */}
          <div className="space-y-3.5 sm:space-y-4">
            <div className="space-y-1 text-center">
              <div className="flex items-center justify-center gap-3 sm:gap-4">
                <div
                  aria-hidden="true"
                  className="flex-1 max-w-[180px] tno-laser-line"
                />
                <h2 className="inline-flex items-center justify-center gap-1.5 text-sm sm:text-lg lg:text-xl font-bold tracking-wide whitespace-nowrap">
                  <Crown
                    size={16}
                    className="sm:w-[18px] sm:h-[18px] text-[#FCD34D] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="tno-gold-shimmer">
                    {t.roster.rolesHeading}
                  </span>
                </h2>
                <div
                  aria-hidden="true"
                  className="flex-1 max-w-[180px] tno-laser-line"
                />
              </div>
              <p className="text-[11px] sm:text-xs text-[#CBBBA8] max-w-lg mx-auto px-2">
                {t.roster.rolesSubheading}
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
              {sortedRoleHolders.map((member) => {
                const isFounder =
                  member.role === 'Head Founder' || member.role === 'Founder';
                const isAdminOrManager =
                  member.role === 'Manager' ||
                  member.role === 'Head Admin' ||
                  member.role === 'Admin';
                const cardDomId = `card-${member.id}`;
                const locBio = member.bio || t.memberText[member.id]?.bio || '';

                return (
                  <div
                    key={member.id}
                    id={cardDomId}
                    onClick={() => onSelectMember(member)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectMember(member);
                      }
                    }}
                    className={`group tno-card-role-frame p-2.5 sm:p-3.5 flex flex-col items-center text-center justify-between gap-2 sm:gap-2.5 cursor-pointer hover:-translate-y-0.5 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-[#FCD34D] ${
                      highlightedId === cardDomId ? 'tno-target-flash' : ''
                    }`}
                  >
                    <NeonCorners tone="crimson" />

                    <div className="relative z-10 w-full space-y-1.5 sm:space-y-2 flex flex-col items-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEnlargeImage(memberToLightbox(member, language));
                        }}
                        className="group/pic tno-portrait-neon-crimson relative w-full max-w-[132px] aspect-square rounded-lg p-[1.5px] bg-gradient-to-b from-[#DC2626]/65 via-[#991B1B]/60 to-[#D4AF37]/45 cursor-zoom-in active:scale-95 transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-[#FCD34D]"
                        aria-label={member.name}
                        title={t.modals.clickToEnlarge}
                      >
                        <div className="relative w-full h-full rounded-[6px] overflow-hidden bg-[#080305]">
                          <MemberAvatar
                            src={member.avatarUrl}
                            name={member.name}
                            eager
                            className="w-full h-full rounded-[6px] group-hover/pic:scale-[1.04] transition-transform duration-100"
                          />
                          <span className="absolute inset-0 bg-black/45 opacity-0 group-hover/pic:opacity-100 transition-opacity duration-100 flex items-center justify-center text-[#FCD34D]">
                            <ZoomIn size={16} aria-hidden="true" />
                          </span>
                        </div>
                      </button>

                      <div className="inline-flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-semibold tracking-wide text-[#FCD34D] max-w-full">
                        {isFounder ? (
                          <Crown
                            size={11}
                            className="shrink-0 text-[#F59E0B]"
                            aria-hidden="true"
                          />
                        ) : isAdminOrManager ? (
                          <ShieldCheck
                            size={11}
                            className="text-[#EF4444] shrink-0"
                            aria-hidden="true"
                          />
                        ) : member.role === 'Editor' ? (
                          <Palette
                            size={11}
                            className="text-[#FCD34D] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Sparkles
                            size={11}
                            className="text-[#F87171] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">
                          {t.roleLabels[member.role]}
                        </span>
                      </div>

                      <h3 className="text-xs sm:text-base font-bold uppercase tracking-wider truncate max-w-full text-[#F7EFE6] group-hover:text-[#FCD34D] transition-colors duration-100">
                        {member.name}
                      </h3>

                      <p className="text-[10px] sm:text-[11px] text-[#CFC2BA] leading-snug line-clamp-2 min-h-[1.8rem] sm:min-h-[2rem]">
                        {locBio}
                      </p>
                    </div>

                    <div className="relative z-10 w-full space-y-1.5 pt-0.5">
                      {member.bigoId && (
                        <button
                          type="button"
                          onClick={(e) =>
                            onCopyId(e, member.id, member.bigoId!)
                          }
                          className="w-full inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-md bg-[#12070A] border border-[#D4AF37]/30 hover:border-[#FCD34D]/65 text-[9px] sm:text-[10px] tracking-wide transition-colors duration-100 active:scale-95 cursor-pointer"
                          title={t.roster.copyTitle}
                        >
                          <span className="hidden sm:inline text-[#B8A9A3] font-medium shrink-0">
                            {t.roster.bigoIdLabel}
                          </span>
                          <span className="font-mono font-semibold text-[#FCD34D] truncate">
                            {copiedMemberId === member.id
                              ? t.roster.copiedLabel
                              : member.bigoId}
                          </span>
                          {copiedMemberId === member.id ? (
                            <Check
                              size={10}
                              className="text-[#34D399] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Copy
                              size={10}
                              className="text-[#B8A9A3] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      )}

                      <span className="tno-btn-gold-outline w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded-full text-[10px] sm:text-[11px] font-semibold text-[#FFF6D6] whitespace-nowrap">
                        <span>{t.roster.viewDetails}</span>
                        <ArrowRight
                          size={11}
                          className="text-[#FCD34D] transition-transform duration-100 group-hover:translate-x-0.5 shrink-0"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Family Rules Preview Panel */}
          <div className="pt-1 sm:pt-2">
            <div className="tno-rules-banner-frame p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
              <NeonCorners tone="gold" />
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#1A090C] border border-[#D4AF37]/45 flex items-center justify-center shrink-0">
                    <BookOpen
                      size={18}
                      className="text-[#FCD34D]"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <h2 className="text-base sm:text-lg font-bold tracking-wide text-[#F7EFE6]">
                      {t.rulesPreview.heading}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-[#CFC2BA]">
                      {t.rulesPreview.subtitle}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSwitchSection('rules')}
                  className="tno-btn-gold-outline inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold text-[#FFF6D6] whitespace-nowrap shrink-0 self-start sm:self-auto active:scale-95 cursor-pointer group"
                >
                  <span>{t.rulesPreview.viewAllCta}</span>
                  <ArrowRight
                    size={12}
                    className="text-[#FCD34D] transition-transform duration-100 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div aria-hidden="true" className="tno-section-divider" />

              <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-0 sm:divide-x divide-[#EF4444]/20">
                {t.rulesPreview.pillars.map((pillar, idx) => {
                  const PillarIcon = PILLAR_ICONS[idx] ?? ShieldCheck;
                  const isBan = idx === 1;
                  const isLastMobile =
                    idx === t.rulesPreview.pillars.length - 1;
                  return (
                    <button
                      key={pillar.title}
                      type="button"
                      onClick={() => onSwitchSection(pillar.target)}
                      className={`flex flex-col items-center justify-center text-center gap-1.5 px-2 py-2.5 sm:py-3 rounded-xl sm:rounded-none bg-[#120609]/70 sm:bg-transparent border border-[#DC2626]/25 sm:border-0 hover:bg-[#1E090E]/85 active:scale-[0.97] transition-colors duration-100 cursor-pointer group ${
                        isLastMobile ? 'col-span-2 sm:col-span-1' : ''
                      }`}
                    >
                      <PillarIcon
                        size={20}
                        className={`transition-transform duration-100 group-hover:scale-105 ${
                          isBan ? 'text-[#EF4444]' : 'text-[#EAB308]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-semibold text-[#EFE5DC] group-hover:text-[#FCD34D] transition-colors duration-100">
                        {pillar.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
});
