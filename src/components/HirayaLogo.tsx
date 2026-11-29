import { memo } from 'react';

interface HirayaLogoProps {
  size?: number;
  showText?: boolean;
  showCrown?: boolean;
  compact?: boolean;
  showTagline?: boolean;
  variant?: 'dark' | 'light' | 'vibrant';
}

export const HirayaLogo = memo(function HirayaLogo({
  size = 34,
  showText = true,
  showCrown = true,
  compact = false,
  showTagline = false,
  variant = 'dark',
}: HirayaLogoProps) {
  const isLight = variant === 'light';
  const isVibrant = variant === 'vibrant';
  return (
    <span className="inline-flex items-center gap-1.5 sm:gap-2 select-none">
      {showCrown && (
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0 drop-shadow-[0_0_12px_rgba(244,208,111,0.58)]"
        >
          <defs>
            <linearGradient id="hirayaCrownGold" x1="10" y1="8" x2="54" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF8DC" />
              <stop offset="32%" stopColor="#FDE047" />
              <stop offset="72%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id="hirayaCrownShade" x1="32" y1="12" x2="32" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          <path
            d="M9 21L21 31L32 14L43 31L55 21L49 45C49 45 41 43 32 43C23 43 15 45 15 45L9 21Z"
            fill="url(#hirayaCrownGold)"
            stroke="#FFF7D6"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M21 31L32 14L32 43C25 43 17 44.5 15 45L21 31Z"
            fill="url(#hirayaCrownShade)"
            opacity="0.35"
          />
          <path
            d="M32 5L34.2 10.5L39.5 12L34.2 13.8L32 19L29.8 13.8L24.5 12L29.8 10.5L32 5Z"
            fill="#FFF7D6"
          />
          <circle cx="9" cy="19" r="2.7" fill="#FFF7D6" />
          <circle cx="55" cy="19" r="2.7" fill="#FFF7D6" />
          <path
            d="M14 48.5C20 46.5 44 46.5 50 48.5L48.5 53C42.5 51.2 21.5 51.2 15.5 53L14 48.5Z"
            fill="url(#hirayaCrownGold)"
            stroke="#FFF7D6"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {showText && (
        <span className="flex flex-col items-start leading-none">
          <span
            style={{
              fontFamily: isVibrant
                ? 'var(--font-hiraya-serif)'
                : 'var(--font-hiraya-serif)',
            }}
            className={`italic font-black tracking-[0.01em] ${
              isVibrant
                ? 'bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#FB7185] bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(236,72,153,0.38)]'
                : isLight
                  ? 'hiraya-brand-gradient-text'
                  : 'tno-gold-shimmer drop-shadow-[0_0_12px_rgba(244,208,111,0.45)]'
            } ${
              compact
                ? isVibrant
                  ? 'text-[26px] sm:text-[29px] pr-1'
                  : 'text-[22px] sm:text-[25px]'
                : 'text-2xl sm:text-3xl'
            }`}
          >
            {isLight || isVibrant ? 'Hiraya' : 'HIRAYA'}
          </span>
          {(!compact || showTagline) && (
            <span
              className={`mt-0.5 text-[6.5px] sm:text-[8.5px] font-bold tracking-[0.12em] uppercase whitespace-nowrap ${
                isVibrant
                  ? 'text-white/80'
                  : isLight
                    ? 'text-[#6D28D9]/80'
                    : 'text-[#FFF3C4]/95'
              }`}
            >
              LIVE · CONNECT · SHINE
            </span>
          )}
        </span>
      )}
    </span>
  );
});
