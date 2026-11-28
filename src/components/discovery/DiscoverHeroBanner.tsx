import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Crown, Play, Radio } from 'lucide-react';

export interface HeroSlideItem {
  id: string;
  eyebrow: string;
  headlinePrimary: string;
  headlineSecondary: string;
  cta: string;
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
  spotlightImageUrl: string;
  hasLiveStream: boolean;
  onOpenGoLive: () => void;
  searchOverlay?: ReactNode;
}

export const DiscoverHeroBanner = memo(function DiscoverHeroBanner({
  slides,
  spotlightImageUrl,
  hasLiveStream,
  onOpenGoLive,
  searchOverlay,
}: DiscoverHeroBannerProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const slideCount = slides.length;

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
      }, 5200);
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

  const safeIndex = activeSlide % Math.max(1, slideCount);

  return (
    <div
      className="relative w-full overflow-hidden border-0 bg-[#140530] select-none touch-pan-y [contain:layout_paint]"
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
          if (Math.abs(delta) > 32) {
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
      {/* Floating Search Bar Overlaid Above Banner Visuals, Directly Below Header Logo & Icons */}
      {searchOverlay && (
        <div className="absolute top-[48px] sm:top-[58px] inset-x-0 z-20 px-2.5 sm:px-5 pointer-events-none">
          <div className="max-w-[1140px] mx-auto pointer-events-auto">
            {searchOverlay}
          </div>
        </div>
      )}

      {/* GPU-Accelerated Full-Height Edge-to-Edge Auto-Sliding Track (Reaches Top y=0) */}
      <div
        className="flex will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translate3d(-${safeIndex * 100}%, 0, 0)` }}
      >
        {slides.map((slide) => (
          <div key={slide.id} className="relative w-full shrink-0 overflow-hidden">
            {slide.artworkFallback || slide.artworkWebp ? (
              <div
                role="button"
                tabIndex={0}
                onClick={slide.action}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    slide.action();
                  }
                }}
                aria-label={`${slide.eyebrow} — ${slide.cta}`}
                className="relative w-full pt-[88px] sm:pt-[102px] cursor-pointer overflow-hidden bg-gradient-to-b from-[#150436] via-[#260755] to-[#1D0543]"
              >
                {/* Upper Stage Backdrop Behind Top Logo, Icons & Search Bar */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[116px] sm:h-[136px] bg-[radial-gradient(ellipse_75%_100%_at_22%_85%,rgba(236,72,153,0.32),transparent_68%),radial-gradient(ellipse_70%_100%_at_78%_80%,rgba(168,85,247,0.36),transparent_68%),linear-gradient(180deg,#0E0324_0%,#1A053D_58%,#250753_100%)]"
                />

                {/* Compact Lower Banner Visual (Gentle 8% Top Feather so Crown & Title Stay Crisp) */}
                <div className="relative -mt-1.5 sm:-mt-2 w-full h-[154px] min-[400px]:h-[164px] sm:h-[205px] lg:h-[228px] overflow-hidden flex items-center justify-center [mask-image:linear-gradient(to_bottom,transparent_0%,black_8%,black_100%)]">
                  <div
                    className={`relative w-full h-full overflow-hidden sm:[mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)] ${
                      slide.artworkMaxWidthClass || 'sm:max-w-[780px] lg:max-w-[880px]'
                    }`}
                  >
                    <picture className="block w-full h-full">
                      {slide.artworkWebp && (
                        <source srcSet={slide.artworkWebp} type="image/webp" />
                      )}
                      <img
                        src={slide.artworkFallback || slide.artworkWebp}
                        alt={
                          slide.artworkAlt ||
                          `${slide.eyebrow} — ${slide.headlinePrimary}`
                        }
                        loading={slide.isPrimaryArtwork ? 'eager' : 'lazy'}
                        decoding="async"
                        fetchPriority={slide.isPrimaryArtwork ? 'high' : 'auto'}
                        className={`w-full h-full object-cover pointer-events-none select-none ${
                          slide.artworkObjPosClass || 'object-[50%_10%]'
                        }`}
                      />
                    </picture>
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#090218]/85 to-transparent"
                  />
                </div>
              </div>
            ) : (
              <div className="relative w-full pt-[88px] sm:pt-[102px] overflow-hidden bg-[#18053B]">
                {/* Full-Bleed Ambient Stage Backdrop Stretching All the Way to y=0 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_80%_at_22%_58%,rgba(236,72,153,0.45),transparent_62%),radial-gradient(ellipse_55%_75%_at_76%_45%,rgba(168,85,247,0.42),transparent_60%),radial-gradient(ellipse_48%_60%_at_90%_85%,rgba(244,208,111,0.28),transparent_62%),linear-gradient(115deg,#18043C_0%,#3D0A75_46%,#180438_100%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#0E0324]/70 to-transparent"
                />

                {/* Compact Lower Stage Visual Region Below Search Bar */}
                <div className="relative -mt-1.5 sm:-mt-2 w-full h-[154px] min-[400px]:h-[164px] sm:h-[205px] lg:h-[228px] overflow-hidden pt-1.5 sm:pt-2">
                  {/* Soft glowing neon hearts & starlight */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 400 180"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
                  >
                    <path
                      d="M22 46 C22 39 12 39 12 46 C12 53 22 58 22 58 C22 58 32 53 32 46 C32 39 22 39 22 46 Z"
                      fill="none"
                      stroke="#FF5CC8"
                      strokeWidth="2"
                    />
                    <path
                      d="M164 34 C164 27 154 27 154 34 C154 41 164 46 164 46 C164 46 174 41 174 34 C174 27 164 27 164 34 Z"
                      fill="none"
                      stroke="#FF7AE0"
                      strokeWidth="2"
                    />
                    <path
                      d="M366 44 C366 38 358 38 358 44 C358 50 366 54 366 54 C366 54 374 50 374 44 C374 38 366 38 366 44 Z"
                      fill="none"
                      stroke="#EC4899"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M132 76 L134 83 L141 85 L134 87 L132 94 L130 87 L123 85 L130 83 Z"
                      fill="#FDE047"
                    />
                    <path
                      d="M276 64 L278 70 L284 72 L278 74 L276 80 L274 74 L268 72 L274 70 Z"
                      fill="#FFF7D6"
                    />
                  </svg>

                  <div className="relative z-10 max-w-[1140px] mx-auto h-full px-3.5 sm:px-8 flex items-center justify-between gap-2.5 sm:gap-6 pb-3">
                    {/* Left Radiant Stage Spotlight */}
                    <div className="relative shrink-0 w-[74px] h-[84px] sm:w-32 sm:h-32 flex items-center justify-center">
                      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(236,72,153,0.58),rgba(139,92,246,0.22)_62%,transparent_76%)]" />
                      <div className="relative p-[2px] rounded-full bg-gradient-to-tr from-[#EC4899] via-[#F4D06F] to-[#A855F7] shadow-[0_0_16px_rgba(236,72,153,0.45)]">
                        <img
                          src={spotlightImageUrl}
                          alt="HIRAYA Stage Spotlight"
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-[#1E083E] bg-[#160931]"
                        />
                      </div>
                      <span className="absolute top-0 left-1/2 -translate-x-1/2 z-20 w-4 h-4 sm:w-6 sm:h-6 rounded-full bg-gradient-to-br from-[#FFF7D6] to-[#D97706] border border-[#FFF7D6] flex items-center justify-center">
                        <Crown
                          size={10}
                          className="text-[#1A0836]"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#FF2E63] to-[#C026D3] border border-white/60 text-[7px] sm:text-[8.5px] font-black text-white uppercase tracking-wider">
                        {hasLiveStream ? 'ON AIR' : 'STAGE'}
                      </span>
                    </div>

                    {/* Right Gold Headlines & Gold CTA Pill */}
                    <div className="flex-1 min-w-0 pr-8 sm:pr-24 text-center sm:text-left space-y-0.5">
                      <p
                        style={{ fontFamily: 'var(--font-hiraya-serif)' }}
                        className="italic font-black text-[16px] sm:text-2xl tracking-[0.04em] tno-gold-shimmer leading-none truncate"
                      >
                        {slide.eyebrow}
                      </p>
                      <div
                        style={{ fontFamily: 'var(--font-hiraya-script)' }}
                        className="leading-[0.94] text-[#FFF4CC]"
                      >
                        <p className="text-[18px] sm:text-3xl font-bold truncate">
                          {slide.headlinePrimary}
                        </p>
                        {slide.headlineSecondary && (
                          <p className="text-[16px] sm:text-2xl font-bold text-[#FDE68A] truncate">
                            {slide.headlineSecondary}
                          </p>
                        )}
                      </div>

                      <div className="pt-0.5 flex items-center justify-center sm:justify-start gap-2">
                        <button
                          type="button"
                          onClick={slide.action}
                          className="hiraya-btn-gold inline-flex items-center gap-1 px-3 py-0.5 min-h-[26px] sm:min-h-[34px] rounded-full text-[10px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer active:scale-95 transition-transform duration-75 -rotate-1"
                        >
                          <span>{slide.cta}</span>
                          <Play
                            size={9}
                            className="fill-current"
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={onOpenGoLive}
                          className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1 min-h-[34px] rounded-full bg-black/35 border border-[#F4D06F]/55 text-xs font-bold text-[#FFF7D6] hover:border-[#F4D06F] whitespace-nowrap cursor-pointer"
                        >
                          <Radio
                            size={13}
                            className="text-[#F4D06F]"
                            aria-hidden="true"
                          />
                          <span>Go LIVE</span>
                        </button>
                      </div>
                    </div>

                    {/* Glossy 3D-shaded Luxury Gold Gift Box on Right */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 110 110"
                      className="pointer-events-none absolute -bottom-2 right-1 sm:right-6 w-20 h-20 sm:w-28 sm:h-28 drop-shadow-[0_0_16px_rgba(236,72,153,0.45)]"
                    >
                      <defs>
                        <linearGradient
                          id={`giftSideA-${slide.id}`}
                          x1="0"
                          y1="0"
                          x2="1"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#FFF7CC" />
                          <stop offset="50%" stopColor="#F4D06F" />
                          <stop offset="100%" stopColor="#D97706" />
                        </linearGradient>
                        <linearGradient
                          id={`giftSideB-${slide.id}`}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#F59E0B" />
                          <stop offset="100%" stopColor="#92400E" />
                        </linearGradient>
                        <linearGradient
                          id={`giftRib-${slide.id}`}
                          x1="0"
                          y1="0"
                          x2="1"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#F472B6" />
                          <stop offset="55%" stopColor="#C026D3" />
                          <stop offset="100%" stopColor="#6B21A8" />
                        </linearGradient>
                      </defs>
                      <polygon
                        points="18,46 56,34 94,46 56,58"
                        fill={`url(#giftSideA-${slide.id})`}
                      />
                      <polygon
                        points="18,46 56,58 56,96 18,84"
                        fill={`url(#giftSideA-${slide.id})`}
                      />
                      <polygon
                        points="56,58 94,46 94,84 56,96"
                        fill={`url(#giftSideB-${slide.id})`}
                      />
                      <polygon
                        points="33,51 41,53.5 41,91.5 33,89"
                        fill={`url(#giftRib-${slide.id})`}
                      />
                      <polygon
                        points="71,53.5 79,51 79,89 71,91.5"
                        fill={`url(#giftRib-${slide.id})`}
                      />
                      <path
                        d="M56 38 C40 16 20 28 38 40 Z"
                        fill={`url(#giftRib-${slide.id})`}
                        stroke="#FBCFE8"
                        strokeWidth="1"
                      />
                      <path
                        d="M56 38 C72 16 92 28 74 40 Z"
                        fill={`url(#giftRib-${slide.id})`}
                        stroke="#FBCFE8"
                        strokeWidth="1"
                      />
                      <circle
                        cx="56"
                        cy="39"
                        r="5.5"
                        fill="#F472B6"
                        stroke="#FDF2F8"
                        strokeWidth="1"
                      />
                    </svg>
                  </div>

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#090218]/85 to-transparent"
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Bottom Center Small Circular Dots */}
      <div className="absolute bottom-1.5 sm:bottom-2 inset-x-0 z-20 flex items-center justify-center gap-1.5">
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
            className={`w-2 h-2 rounded-full transition-transform duration-150 cursor-pointer border ${
              safeIndex === idx
                ? 'bg-white border-white scale-110'
                : 'bg-black/45 border-white/65 hover:bg-white/75'
            }`}
          />
        ))}
      </div>
    </div>
  );
});
