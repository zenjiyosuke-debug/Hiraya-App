import { memo } from 'react';
import {
  CalendarCheck,
  Clock,
  ShieldCheck,
  Sparkles,
  BookOpen,
  Megaphone,
  Image as ImageIcon,
  Crown,
  AlertTriangle,
  ShieldAlert,
  Ban,
  ArrowUpRight,
} from 'lucide-react';
import { QUOTA_POSTER_URL, RULES_POSTER_URL } from '../data/defaultFamily';
import type { TranslationContent } from '../data/translations';
import type { LightboxImage } from '../utils/lightbox';
import { NeonCorners } from './NeonCorners';

export const AttendanceSection = memo(function AttendanceSection({
  t,
  highlightedId,
  onSwitchSection,
}: {
  t: TranslationContent;
  highlightedId: string | null;
  onSwitchSection: (section: 'rules' | 'quota') => void;
}) {
  return (
    <section id="daily-attendance" className="py-7 sm:py-10 lg:py-12">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-5 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#F87171]">
              <CalendarCheck size={13} aria-hidden="true" />
              <span>{t.attendance.eyebrow}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight hiraya-brand-gradient-text">
              {t.attendance.heading}
            </h1>
            <p className="text-xs sm:text-sm text-[#B8B2CC] leading-relaxed">
              {t.attendance.intro}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onSwitchSection('rules')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-[#C4B5FD] bg-[#221E32] border border-white/15 rounded-full hover:border-[#8B5CF6] hover:text-white active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen size={13} className="text-[#A78BFA]" aria-hidden="true" />
              <span>{t.attendance.ctaRules}</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchSection('quota')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-[#FCD34D] bg-[#221E32] border border-[#F59E0B]/40 rounded-full hover:border-[#FBBF24] active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Megaphone size={13} aria-hidden="true" />
              <span>{t.attendance.ctaQuota}</span>
            </button>
          </div>
        </div>

        <div
          className={`group tno-card-owner-glow p-5 sm:p-7 ${
            highlightedId === 'daily-attendance' ? 'tno-target-flash' : ''
          }`}
        >
          <NeonCorners tone="gold" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#1A090C] border border-[#D4AF37]/45 flex items-center justify-center shrink-0">
                <Clock size={24} className="text-[#FCD34D]" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F87171]">
                  {t.attendance.scheduleBadge}
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-wide tno-gold-shimmer">
                  {t.attendance.scheduleTime}
                </h2>
                <p className="text-xs sm:text-sm text-[#DFD2C8] leading-relaxed max-w-2xl">
                  {t.attendance.scheduleNote}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <div className="group tno-card-role-frame p-5 sm:p-6 space-y-3 hover:-translate-y-0.5">
            <NeonCorners tone="crimson" />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2">
                <div className="w-10 h-10 rounded-lg bg-[#1A090C] border border-[#DC2626]/45 flex items-center justify-center shrink-0">
                  <ShieldCheck
                    size={19}
                    className="text-[#EF4444]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F87171]">
                    {t.attendance.weekdayDays}
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-[#FCD34D]">
                    {t.attendance.weekdayTitle}
                  </h3>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#240A0E] border border-[#DC2626]/40 text-[10px] font-semibold text-[#FCA5A5] whitespace-nowrap shrink-0">
                {t.attendance.weekdayBadge}
              </span>
            </div>
            <p className="relative z-10 text-xs sm:text-sm text-[#CFC2BA] leading-relaxed">
              {t.attendance.weekdayDesc}
            </p>
          </div>

          <div className="group tno-card-role-frame p-5 sm:p-6 space-y-3 hover:-translate-y-0.5">
            <NeonCorners tone="gold" />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2">
                <div className="w-10 h-10 rounded-lg bg-[#1A090C] border border-[#D4AF37]/45 flex items-center justify-center shrink-0">
                  <Sparkles
                    size={19}
                    className="text-[#FCD34D]"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FCD34D]">
                    {t.attendance.weekendDays}
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-[#F7EFE6]">
                    {t.attendance.weekendTitle}
                  </h3>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#1C1108] border border-[#D4AF37]/40 text-[10px] font-semibold text-[#FCD34D] whitespace-nowrap shrink-0">
                {t.attendance.weekendBadge}
              </span>
            </div>
            <p className="relative z-10 text-xs sm:text-sm text-[#CFC2BA] leading-relaxed">
              {t.attendance.weekendDesc}
            </p>
          </div>
        </div>

        <div className="tno-rules-banner-frame p-4 sm:p-6 space-y-4">
          <NeonCorners tone="gold" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#FCD34D]">
              {t.attendance.weekStripHeading}
            </p>
            <span className="text-[11px] font-mono font-semibold text-[#F87171]">
              {t.attendance.scheduleTime}
            </span>
          </div>

          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {t.attendance.weekDays.map((day, idx) => {
              const isWeekend = day.mode === 'free';
              const isLastOnMobile = idx === t.attendance.weekDays.length - 1;
              return (
                <div
                  key={day.label}
                  className={`p-3 rounded-xl border text-center space-y-1.5 ${
                    isWeekend
                      ? 'bg-[#1A1008]/75 border-[#D4AF37]/40'
                      : 'bg-[#150609]/85 border-[#DC2626]/35'
                  } ${isLastOnMobile ? 'col-span-2 sm:col-span-1' : ''}`}
                >
                  <p className="font-mono text-[10px] font-bold tracking-wider text-[#A38E87]">
                    {day.short}
                  </p>
                  <p className="text-xs font-bold text-[#F7EFE6]">
                    {day.label}
                  </p>
                  <p
                    className={`text-[10px] font-semibold ${
                      isWeekend ? 'text-[#FCD34D]' : 'text-[#F87171]'
                    }`}
                  >
                    {isWeekend
                      ? t.attendance.freeBadgeShort
                      : t.attendance.familyBadgeShort}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
});

export const QuotaSection = memo(function QuotaSection({
  t,
  highlightedId,
  onEnlargeImage,
}: {
  t: TranslationContent;
  highlightedId: string | null;
  onEnlargeImage: (image: LightboxImage) => void;
}) {
  return (
    <section id="quota-policy" className="py-7 sm:py-10 lg:py-12">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-5 space-y-6 sm:space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#F87171]">
              <Megaphone size={13} aria-hidden="true" />
              <span>{t.quota.eyebrow}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight hiraya-brand-gradient-text">
              {t.quota.heading}
            </h1>
            <p className="text-xs sm:text-sm text-[#B8B2CC] leading-relaxed">
              {t.quota.intro}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onEnlargeImage({
                src: QUOTA_POSTER_URL,
                title: t.quota.posterTitle,
                subtitle: t.quota.posterSubtitle,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-[#C4B5FD] bg-[#221E32] border border-white/15 rounded-full hover:border-[#8B5CF6] hover:text-white active:scale-95 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <ImageIcon size={13} className="text-[#A78BFA]" aria-hidden="true" />
            <span>{t.quota.viewPoster}</span>
          </button>
        </div>

        <div
          className={`grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 ${
            highlightedId === 'quota-policy' ? 'tno-target-flash rounded-2xl' : ''
          }`}
        >
          <div className="lg:col-span-7 tno-card-owner-glow p-4 sm:p-6 space-y-4">
            <NeonCorners tone="gold" />
            <p className="relative z-10 text-xs font-semibold uppercase tracking-wider text-[#FCD34D]">
              {t.quota.requirementsTitle}
            </p>
            <ul className="relative z-10 space-y-3.5">
              {t.quota.points.map((point, idx) => (
                <li
                  key={point}
                  className="flex items-start gap-3 text-xs sm:text-sm text-[#EFE5DC] leading-relaxed"
                >
                  <span className="font-mono text-xs font-bold text-[#EF4444] tabular-nums pt-0.5 shrink-0">
                    0{idx + 1}.
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5 tno-card-role-frame p-4 sm:p-6 flex flex-col justify-between gap-4">
            <NeonCorners tone="crimson" />
            <div className="relative z-10 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F87171]">
                {t.quota.reminderTitle}
              </p>
              <div className="space-y-2.5 text-xs sm:text-[13px] text-[#CFC2BA] leading-relaxed">
                {t.quota.reminders.map((note) => (
                  <p key={note}>{note}</p>
                ))}
              </div>
            </div>
            <p className="relative z-10 pt-3 border-t border-[#3B191E] text-[11px] font-semibold text-[#FCD34D]">
              {t.quota.footerNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
});

export const RulesSection = memo(function RulesSection({
  t,
  highlightedId,
  onSwitchSection,
  onEnlargeImage,
}: {
  t: TranslationContent;
  highlightedId: string | null;
  onSwitchSection: (section: 'hub' | 'violations') => void;
  onEnlargeImage: (image: LightboxImage) => void;
}) {
  return (
    <section id="official-rules" className="py-7 sm:py-10 lg:py-12">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-5 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#FBBF24]">
              <BookOpen size={13} aria-hidden="true" />
              <span>{t.rules.eyebrow}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight hiraya-brand-gradient-text">
              {t.rules.heading}
            </h1>
            <p className="text-xs sm:text-sm text-[#B8B2CC]">{t.rules.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onSwitchSection('hub')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-[#C4B5FD] bg-[#221E32] border border-white/15 rounded-full hover:border-[#8B5CF6] hover:text-white active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crown size={13} className="text-[#FBBF24]" aria-hidden="true" />
              <span>{t.rules.viewHub}</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchSection('violations')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-[#FCA5A5] bg-[#EF4444]/15 border border-[#EF4444]/40 rounded-full hover:border-[#EF4444] active:scale-95 transition-colors duration-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AlertTriangle size={13} aria-hidden="true" />
              <span>{t.rules.viewViolations}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onEnlargeImage({
                  src: RULES_POSTER_URL,
                  title: t.rules.posterTitle,
                  subtitle: t.rules.posterSubtitle,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-[#FCD34D] bg-[#221E32] border border-[#F59E0B]/40 rounded-full hover:border-[#FBBF24] active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImageIcon size={13} aria-hidden="true" />
              <span>{t.rules.viewPoster}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {t.rules.items.map((rule) => {
            const ruleDomId = `rule-${rule.number}`;
            return (
              <div
                key={rule.number}
                id={ruleDomId}
                className={`group tno-card-role-frame p-4 sm:p-5 space-y-2.5 hover:-translate-y-0.5 ${
                  highlightedId === ruleDomId ? 'tno-target-flash' : ''
                }`}
              >
                <NeonCorners tone="crimson" />
                <div className="relative z-10 flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#EF4444] tabular-nums shrink-0">
                    {rule.number}
                  </span>
                  <h2 className="text-sm sm:text-[15px] font-bold text-[#FCD34D] tracking-tight">
                    {rule.title}
                  </h2>
                </div>
                <ul className="relative z-10 space-y-1.5 text-xs sm:text-[13px] text-[#CFC2BA] leading-relaxed">
                  {rule.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="text-[#EF4444] mt-0.5 shrink-0"
                      >
                        ·
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});


export const ViolationsSection = memo(function ViolationsSection({
  t,
  highlightedId,
  onSwitchSection,
  onEnlargeImage,
}: {
  t: TranslationContent;
  highlightedId: string | null;
  onSwitchSection: (section: 'rules' | 'roster') => void;
  onEnlargeImage: (image: LightboxImage) => void;
}) {
  return (
    <section id="violations-policy" className="py-7 sm:py-10 lg:py-12">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-5 space-y-6 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#F87171]">
              <AlertTriangle size={13} aria-hidden="true" />
              <span>{t.violations.eyebrow}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight hiraya-brand-gradient-text">
              {t.violations.heading}
            </h1>
            <p className="text-xs sm:text-sm text-[#B8B2CC] leading-relaxed">
              {t.violations.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onSwitchSection('rules')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-[#C4B5FD] bg-[#221E32] border border-white/15 rounded-full hover:border-[#8B5CF6] hover:text-white active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen size={13} className="text-[#A78BFA]" aria-hidden="true" />
              <span>{t.violations.readRules}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onEnlargeImage({
                  src: RULES_POSTER_URL,
                  title: t.violations.posterTitle,
                  subtitle: t.violations.posterSubtitle,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-[#FCD34D] bg-[#221E32] border border-[#F59E0B]/40 rounded-full hover:border-[#FBBF24] active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImageIcon size={13} aria-hidden="true" />
              <span>{t.violations.viewPoster}</span>
            </button>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 ${
            highlightedId === 'violations-policy'
              ? 'tno-target-flash rounded-2xl'
              : ''
          }`}
        >
          {t.violations.tiers.map((tier) => (
            <div
              key={tier.offense}
              className="group tno-card-role-frame p-4 sm:p-5 flex items-center gap-4 hover:-translate-y-0.5"
            >
              <NeonCorners tone={tier.tone === 'warning' ? 'gold' : 'crimson'} />
              <div
                className={`relative z-10 w-11 h-11 rounded-lg bg-[#1A090C] flex items-center justify-center shrink-0 border ${
                  tier.tone === 'warning'
                    ? 'border-[#D4AF37]/45'
                    : tier.tone === 'suspension'
                    ? 'border-[#FB923C]/45'
                    : 'border-[#DC2626]/50'
                }`}
              >
                {tier.tone === 'warning' ? (
                  <AlertTriangle
                    size={19}
                    className="text-[#FCD34D]"
                    aria-hidden="true"
                  />
                ) : tier.tone === 'suspension' ? (
                  <ShieldAlert
                    size={19}
                    className="text-[#FB923C]"
                    aria-hidden="true"
                  />
                ) : (
                  <Ban
                    size={19}
                    className="text-[#EF4444]"
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="relative z-10">
                <p className="text-xs font-medium text-[#A38E87]">
                  {tier.offense}
                </p>
                <p
                  className={`text-base font-bold mt-0.5 ${
                    tier.tone === 'warning'
                      ? 'text-[#FCD34D]'
                      : tier.tone === 'suspension'
                      ? 'text-[#FB923C]'
                      : 'text-[#EF4444]'
                  }`}
                >
                  {tier.penalty}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="tno-rules-banner-frame p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <NeonCorners tone="gold" />
          <div className="relative z-10 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#FCD34D]">
              {t.violations.calloutTitle}
            </p>
            <p className="text-xs sm:text-sm text-[#CFC2BA]">
              {t.violations.calloutBody}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSwitchSection('roster')}
            className="relative z-10 tno-nav-active inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] text-xs font-semibold text-white rounded-full active:scale-95 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <span>{t.violations.contactLeadership}</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
});
