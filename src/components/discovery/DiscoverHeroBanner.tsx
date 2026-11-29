import { memo, useEffect, useRef, useState } from 'react';

export interface HeroSlideItem {
  id: string;
  eyebrow: string;
  headlinePrimary: string;
  headlineSecondary: string;
  cta: string;
  theme?: 'events' | 'party' | 'gifts' | 'recharge';
  artworkWebp?: string;
  artworkFallback?: string;
  artworkAlt?: string;
  artworkObjPosClass?: string;
  artworkMaxWidthClass?: string;
  isPrimaryArtwork?: boolean;
  action: () => void;
}

interface DiscoverHeroBannerProps {
  slides: HeroSlideItem[];
  spotlightImageUrl?: string;
  hasLiveStream?: boolean;
  onOpenGoLive?: () => void;
}

function BannerLeftGraphic({ theme }: { theme: HeroSlideItem['theme'] }) {
  if (theme === 'party') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 96 96"
        className="w-[62px] h-[62px] sm:w-[82px] sm:h-[82px] shrink-0 drop-shadow-[0_6px_14px_rgba(244,208,111,0.45)]"
      >
        <defs>
          <linearGradient id="partyCrownG" x1="10" y1="10" x2="86" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF7D6" />
            <stop offset="45%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
        <path
          d="M14 34L30 48L48 20L66 48L82 34L73 72C60 69 36 69 23 72L14 34Z"
          fill="url(#partyCrownG)"
          stroke="#FFFBEB"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="30" r="4.5" fill="#FDE68A" />
        <circle cx="48" cy="16" r="5.5" fill="#FDE68A" />
        <circle cx="82" cy="30" r="4.5" fill="#FDE68A" />
        <circle cx="48" cy="52" r="6" fill="#EC4899" stroke="#FBCFE8" strokeWidth="1.5" />
      </svg>
    );
  }

  if (theme === 'gifts') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 96 96"
        className="w-[62px] h-[62px] sm:w-[82px] sm:h-[82px] shrink-0 drop-shadow-[0_6px_14px_rgba(236,72,153,0.45)]"
      >
        <defs>
          <linearGradient id="heartBannerG" x1="16" y1="16" x2="80" y2="84" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F9A8D4" />
            <stop offset="50%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#9D174D" />
          </linearGradient>
        </defs>
        <path
          d="M48 80C48 80 14 58 14 34C14 22 23 14 33 14C40 14 45 18 48 23C51 18 56 14 63 14C73 14 82 22 82 34C82 58 48 80 48 80Z"
          fill="url(#heartBannerG)"
          stroke="#FCE7F3"
          strokeWidth="2"
        />
        <path d="M29 25C24 27 22 33 24 38" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" opacity="0.65" />
      </svg>
    );
  }

  if (theme === 'recharge') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 96 96"
        className="w-[62px] h-[62px] sm:w-[82px] sm:h-[82px] shrink-0 drop-shadow-[0_6px_14px_rgba(56,189,248,0.45)]"
      >
        <defs>
          <linearGradient id="gemBannerG" x1="12" y1="12" x2="84" y2="84" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="45%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>
        <polygon points="28,18 68,18 84,38 48,80 12,38" fill="url(#gemBannerG)" stroke="#E0F2FE" strokeWidth="2" />
        <polygon points="28,18 48,38 12,38" fill="#BAE6FD" opacity="0.55" />
        <polygon points="68,18 84,38 48,38" fill="#818CF8" opacity="0.45" />
        <polygon points="28,18 68,18 48,38" fill="#FFFFFF" opacity="0.4" />
        <polygon points="48,38 84,38 48,80" fill="#4F46E5" opacity="0.35" />
      </svg>
    );
  }

  // Default: Golden Winged Trophy matching "HOST EVENTS" banner
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 112 96"
      className="w-[74px] h-[64px] sm:w-[96px] sm:h-[82px] shrink-0 drop-shadow-[0_5px_14px_rgba(245,158,11,0.5)]"
    >
      <defs>
        <linearGradient id="trophyGoldMain" x1="20" y1="8" x2="92" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="35%" stopColor="#FDE047" />
          <stop offset="72%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id="trophyWingG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="55%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      {/* Left Wing */}
      <path
        d="M36 32C22 24 10 18 6 24C10 29 18 33 28 36C18 35 10 34 8 39C14 43 24 44 33 44C24 46 16 48 16 52C22 54 31 53 38 50Z"
        fill="url(#trophyWingG)"
        stroke="#FFFBEB"
        strokeWidth="1"
      />
      {/* Right Wing */}
      <path
        d="M76 32C90 24 102 18 106 24C102 29 94 33 84 36C94 35 102 34 104 39C98 43 88 44 79 44C88 46 96 48 96 52C90 54 81 53 74 50Z"
        fill="url(#trophyWingG)"
        stroke="#FFFBEB"
        strokeWidth="1"
      />
      {/* Crown on top of Cup */}
      <path
        d="M40 20L46 25L56 14L66 25L72 20L69 30H43L40 20Z"
        fill="url(#trophyGoldMain)"
        stroke="#FFFBEB"
        strokeWidth="1"
      />
      {/* Cup Body */}
      <path
        d="M37 29H75L71 54C70 62 63 67 56 67C49 67 42 62 41 54L37 29Z"
        fill="url(#trophyGoldMain)"
        stroke="#FEF3C7"
        strokeWidth="1.2"
      />
      {/* Highlight */}
      <path d="M44 33L46 53" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      {/* Stem & Pedestal */}
      <rect x="52" y="66" width="8" height="10" fill="url(#trophyGoldMain)" />
      <path d="M41 76H71L74 84H38L41 76Z" fill="url(#trophyGoldMain)" stroke="#FEF3C7" strokeWidth="1" />
      <rect x="35" y="84" width="42" height="6" rx="2" fill="#92400E" stroke="#FCD34D" strokeWidth="0.9" />
    </svg>
  );
}

function BannerRightGiftBox({ theme }: { theme: HeroSlideItem['theme'] }) {
  const isWarm = theme === 'party';
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 112 96"
      className="w-[70px] h-[62px] sm:w-[90px] sm:h-[80px] shrink-0 drop-shadow-[0_6px_16px_rgba(168,85,247,0.55)]"
    >
      <defs>
        <linearGradient id={`boxFront-${theme || 'events'}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isWarm ? '#F472B6' : '#A78BFA'} />
          <stop offset="100%" stopColor={isWarm ? '#9D174D' : '#6D28D9'} />
        </linearGradient>
        <linearGradient id={`boxSide-${theme || 'events'}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isWarm ? '#BE185D' : '#7C3AED'} />
          <stop offset="100%" stopColor={isWarm ? '#500724' : '#4C1D95'} />
        </linearGradient>
        <linearGradient id={`ribGold-${theme || 'events'}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      {/* Floating faceted gems */}
      <polygon points="88,12 96,18 90,28 80,22" fill="#C4B5FD" opacity="0.9" />
      <polygon points="22,48 28,53 24,61 17,56" fill="#DDD6FE" opacity="0.85" />
      <polygon points="94,58 100,63 96,70 90,66" fill="#A78BFA" opacity="0.9" />
      {/* Box body */}
      <polygon points="26,38 56,50 56,86 26,74" fill={`url(#boxFront-${theme || 'events'})`} />
      <polygon points="56,50 86,38 86,74 56,86" fill={`url(#boxSide-${theme || 'events'})`} />
      {/* Lid */}
      <polygon points="22,34 56,22 90,34 56,46" fill="#C4B5FD" opacity="0.95" />
      <polygon points="22,34 56,46 56,52 22,40" fill={`url(#boxFront-${theme || 'events'})`} />
      <polygon points="56,46 90,34 90,40 56,52" fill={`url(#boxSide-${theme || 'events'})`} />
      {/* Ribbon */}
      <polygon points="38,43 45,45.5 45,81.5 38,79" fill={`url(#ribGold-${theme || 'events'})`} />
      <polygon points="67,45.5 74,43 74,79 67,81.5" fill={`url(#ribGold-${theme || 'events'})`} />
      <path d="M56 32C42 16 27 24 41 34Z" fill={`url(#ribGold-${theme || 'events'})`} />
      <path d="M56 32C70 16 85 24 71 34Z" fill={`url(#ribGold-${theme || 'events'})`} />
      <circle cx="56" cy="33" r="4.5" fill="#FDE047" />
    </svg>
  );
}

export const DiscoverHeroBanner = memo(function DiscoverHeroBanner({
  slides,
}: DiscoverHeroBannerProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);
  const slideCount = slides.length;

  useEffect(() => {
    if (slideCount > 0 && activeSlide >= slideCount) {
      setActiveSlide(0);
    }
  }, [activeSlide, slideCount]);

  useEffect(() => {
    if (isPaused || slideCount <= 1) return;
    let timer: number | null = null;
    const startTimer = () => {
      if (timer !== null) window.clearInterval(timer);
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        timer = null;
        return;
      }
      timer = window.setInterval(() => {
        setActiveSlide((prev) => (prev + 1) % slideCount);
      }, 4800);
    };
    const onVisibility = () => {
      startTimer();
    };
    startTimer();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (timer !== null) window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isPaused, slideCount]);

  if (slideCount === 0) return null;

  const safeIndex = activeSlide % Math.max(1, slideCount);

  return (
    <div
      className="relative -mx-2 sm:mx-0 w-[calc(100%+1rem)] sm:w-full overflow-hidden rounded-none sm:rounded-xl select-none touch-pan-y [contain:layout_paint] shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={(e) => {
        setIsPaused(true);
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const startX = touchStartXRef.current;
        const endX = e.changedTouches[0]?.clientX ?? null;
        if (startX !== null && endX !== null) {
          const delta = endX - startX;
          if (Math.abs(delta) > 30) {
            if (delta < 0) {
              setActiveSlide((prev) => (prev + 1) % slideCount);
            } else {
              setActiveSlide((prev) => (prev - 1 + slideCount) % slideCount);
            }
          }
        }
        touchStartXRef.current = null;
        setIsPaused(false);
      }}
    >
      {/* Compact Slim Auto-Sliding Ribbon Track */}
      <div
        className="flex will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translate3d(-${safeIndex * 100}%, 0, 0)` }}
      >
        {slides.map((slide) => {
          const theme = slide.theme ?? 'events';
          const customImageSrc = slide.artworkFallback || slide.artworkWebp;
          const showCustomImage = Boolean(customImageSrc && !failedSrcs[customImageSrc]);
          const bgGradient =
            theme === 'party'
              ? 'bg-[radial-gradient(ellipse_75%_90%_at_50%_50%,rgba(236,72,153,0.42),transparent_68%),linear-gradient(100deg,#2B0B4E_0%,#6B1D7A_48%,#311058_100%)]'
              : theme === 'gifts'
                ? 'bg-[radial-gradient(ellipse_75%_90%_at_50%_50%,rgba(217,70,239,0.45),transparent_68%),linear-gradient(100deg,#250845_0%,#701A75_52%,#2A0B52_100%)]'
                : theme === 'recharge'
                  ? 'bg-[radial-gradient(ellipse_75%_90%_at_50%_50%,rgba(59,130,246,0.38),transparent_68%),linear-gradient(100deg,#1A0B46_0%,#4338CA_50%,#260A54_100%)]'
                  : 'bg-[radial-gradient(ellipse_72%_95%_at_50%_48%,rgba(192,132,252,0.5),transparent_68%),linear-gradient(102deg,#2D0B5E_0%,#6D28D9_46%,#581C87_78%,#24094A_100%)]';

          return (
            <div
              key={slide.id}
              role="button"
              tabIndex={0}
              onClick={slide.action}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  slide.action();
                }
              }}
              aria-label={
                slide.artworkAlt || `${slide.headlinePrimary} — ${slide.headlineSecondary}`
              }
              className={`relative w-full shrink-0 h-[82px] min-[400px]:h-[88px] sm:h-[108px] lg:h-[118px] overflow-hidden cursor-pointer ${bgGradient}`}
            >
              {showCustomImage && customImageSrc ? (
                <img
                  src={customImageSrc}
                  alt={slide.artworkAlt || slide.headlinePrimary}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedSrcs((prev) => ({ ...prev, [customImageSrc]: true }))
                  }
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <>
                  {/* Luminous Silk Ribbon Wave Overlays */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 600 120"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-65"
                  >
                    <defs>
                      <linearGradient id={`silkWave-${slide.id}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#F5D0FE" stopOpacity="0.1" />
                        <stop offset="50%" stopColor="#E879F9" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#A855F7" stopOpacity="0.08" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0 95 Q160 35 330 78 T600 45 L600 120 L0 120 Z"
                      fill={`url(#silkWave-${slide.id})`}
                    />
                    <path
                      d="M0 78 Q210 112 390 54 T600 84"
                      fill="none"
                      stroke="#F5D0FE"
                      strokeOpacity="0.45"
                      strokeWidth="2"
                    />
                    <circle cx="155" cy="24" r="1.5" fill="#FFFFFF" opacity="0.8" />
                    <circle cx="430" cy="20" r="1.5" fill="#FDE047" opacity="0.85" />
                    <circle cx="290" cy="18" r="1" fill="#F5D0FE" opacity="0.7" />
                  </svg>

                  {/* Content Row: Left Trophy/Icon + Center Headline/Subline + Right Gift Box */}
                  <div className="relative z-10 max-w-[960px] mx-auto h-full px-2 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-4 pb-1">
                    <BannerLeftGraphic theme={theme} />

                    <div className="flex-1 min-w-0 text-center px-1">
                      <p
                        className="font-sans font-black uppercase tracking-[0.04em] text-[18px] min-[400px]:text-[20px] sm:text-[26px] lg:text-[28px] leading-none truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
                        style={{
                          background:
                            'linear-gradient(180deg, #FFFBEB 0%, #FDE047 45%, #F59E0B 82%, #B45309 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }}
                      >
                        {slide.headlinePrimary}
                      </p>
                      <p className="mt-1 sm:mt-1.5 text-[11.5px] sm:text-[14px] font-bold italic text-white leading-tight truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
                        <span>{slide.headlineSecondary} </span>
                        <span className="bg-gradient-to-r from-[#F472B6] via-[#E879F9] to-[#FB7185] bg-clip-text text-transparent font-extrabold">
                          {slide.cta}
                        </span>
                      </p>
                    </div>

                    <BannerRightGiftBox theme={theme} />
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Tiny Center Bottom Slide Indicator Dots */}
      {slideCount > 1 && (
        <div className="absolute bottom-1 inset-x-0 z-20 flex items-center justify-center gap-1.5">
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Banner slide ${idx + 1}`}
              aria-current={safeIndex === idx ? 'true' : undefined}
              onClick={(e) => {
                e.stopPropagation();
                setActiveSlide(idx);
              }}
              className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                safeIndex === idx
                  ? 'w-3.5 bg-white shadow-sm'
                  : 'w-1.5 bg-white/45 hover:bg-white/75'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
});
