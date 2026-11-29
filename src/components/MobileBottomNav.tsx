import { memo } from 'react';
import type { PageSection } from '../App';

interface MobileBottomNavProps {
  activeSection: PageSection;
  lastChatTab: 'messages' | 'chat';
  hasActiveLiveRoom: boolean;
  unreadDmCount: number;
  isFeaturedView?: boolean;
  onSelectSection: (section: PageSection) => void;
}

export const MobileBottomNav = memo(function MobileBottomNav({
  activeSection,
  lastChatTab,
  hasActiveLiveRoom,
  unreadDmCount,
  isFeaturedView = false,
  onSelectSection,
}: MobileBottomNavProps) {
  const isLiveActive =
    activeSection === 'home' ||
    activeSection === 'live' ||
    activeSection === 'voice' ||
    activeSection === 'video';
  const isPartyActive = activeSection === 'party';
  const isMediaActive =
    activeSection === 'media' ||
    activeSection === 'community' ||
    activeSection === 'hub';
  const isMessagesActive =
    activeSection === 'chat' || activeSection === 'messages';
  const isProfileActive =
    activeSection === 'profile' ||
    activeSection === 'settings' ||
    activeSection === 'wallet' ||
    activeSection === 'events' ||
    activeSection === 'admin';

  return (
    <div
      className={`lg:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur-md border-t pb-[env(safe-area-inset-bottom)] [contain:layout_paint] ${
        isFeaturedView
          ? 'bg-[#0C0B12]/92 border-white/8 shadow-[0_-6px_24px_rgba(0,0,0,0.65)]'
          : 'bg-[#14111F]/96 border-white/10 shadow-[0_-6px_24px_rgba(0,0,0,0.45)]'
      }`}
    >
      <nav
        aria-label="HIRAYA Bottom Navigation"
        className="max-w-md mx-auto px-2 py-1"
      >
        <div className="grid grid-cols-5 gap-1 items-center">
          {/* 1. Live */}
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            aria-current={isLiveActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] py-1 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="navLiveHouseGrad" x1="3" y1="3" x2="25" y2="25" gradientUnits="userSpaceOnUse">
                  <stop
                    offset="0%"
                    stopColor={
                      isLiveActive
                        ? isFeaturedView
                          ? '#FFFFFF'
                          : '#FEF08A'
                        : '#9B95B0'
                    }
                  />
                  <stop
                    offset="55%"
                    stopColor={
                      isLiveActive
                        ? isFeaturedView
                          ? '#E2E8F0'
                          : '#FBBF24'
                        : '#7E7894'
                    }
                  />
                  <stop
                    offset="100%"
                    stopColor={
                      isLiveActive
                        ? isFeaturedView
                          ? '#CBD5E1'
                          : '#D97706'
                        : '#65607A'
                    }
                  />
                </linearGradient>
              </defs>
              <path
                d="M14 3.2L3.5 12C3 12.4 3.3 13.2 4 13.2H6V22.5C6 23.6 6.9 24.5 8 24.5H20C21.1 24.5 22 23.6 22 22.5V13.2H24C24.7 13.2 25 12.4 24.5 12L14 3.2Z"
                fill="url(#navLiveHouseGrad)"
              />
              <rect
                x="11"
                y="15"
                width="6"
                height="9.5"
                rx="2.5"
                fill={isLiveActive ? (isFeaturedView ? '#0C0B12' : '#78350F') : '#14111F'}
              />
            </svg>
            <span
              className={`text-[10.5px] font-bold leading-none whitespace-nowrap ${
                isLiveActive
                  ? isFeaturedView
                    ? 'text-white'
                    : 'text-[#FBBF24]'
                  : 'text-[#9B95B0]'
              }`}
            >
              Live
            </span>
          </button>

          {/* 2. Party */}
          <button
            type="button"
            onClick={() => onSelectSection('party')}
            aria-current={isPartyActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] py-1 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95"
          >
            <span className="relative inline-flex items-center justify-center">
              <svg
                width="24"
                height="24"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="navPartyGold" x1="4" y1="22" x2="20" y2="8" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={isPartyActive ? '#F59E0B' : '#B49A67'} />
                    <stop offset="100%" stopColor={isPartyActive ? '#FDE047' : '#E2D2A8'} />
                  </linearGradient>
                </defs>
                <path
                  d="M5 23L9.5 10L18 18.5L5 23Z"
                  fill="url(#navPartyGold)"
                />
                <path
                  d="M14 7.5C15.5 6 17.5 6 19 7.5"
                  stroke="#EC4899"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M19.5 11.5C21.5 11 23 12 23.5 14"
                  stroke="#FDE047"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle cx="21" cy="7" r="1.5" fill="#C084FC" />
              </svg>
              {hasActiveLiveRoom && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#EC4899]"
                />
              )}
            </span>
            <span
              className={`text-[10.5px] font-bold leading-none whitespace-nowrap ${
                isPartyActive ? 'text-white' : 'text-[#9B95B0]'
              }`}
            >
              Party
            </span>
          </button>

          {/* 3. Center Emblem -> Media Feed (cyan stage ring on Featured, gold emblem on Popular/Explore) */}
          <button
            type="button"
            onClick={() => onSelectSection('media')}
            aria-label="Media Feed"
            aria-current={isMediaActive ? 'page' : undefined}
            className="relative flex items-center justify-center min-h-[48px] -mt-1.5 cursor-pointer active:scale-95 transition-transform duration-75"
          >
            {isFeaturedView ? (
              <span
                className={`w-[44px] h-[44px] rounded-full p-[3px] bg-gradient-to-b from-[#38BDF8] via-[#06B6D4] to-[#0284C7] shadow-[0_0_16px_rgba(56,189,248,0.45)] flex items-center justify-center ${
                  isMediaActive ? 'scale-105' : ''
                }`}
              >
                <span className="w-full h-full rounded-full bg-white flex items-center justify-center">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M8 6.5C8 5.6 9 5.1 9.8 5.6L18.2 11.1C18.9 11.5 18.9 12.5 18.2 12.9L9.8 18.4C9 18.9 8 18.4 8 17.5V6.5Z"
                      fill="#0EA5E9"
                    />
                  </svg>
                </span>
              </span>
            ) : (
              <span
                className={`w-[46px] h-[46px] rounded-full p-[2.5px] bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#92400E] shadow-[0_0_18px_rgba(245,158,11,0.45)] flex items-center justify-center ${
                  isMediaActive ? 'scale-105' : ''
                }`}
              >
                <span className="w-full h-full rounded-full bg-gradient-to-b from-[#3B2667] via-[#27184A] to-[#170D30] flex items-center justify-center">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="navCenterGift" x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#F5D0FE" />
                        <stop offset="55%" stopColor="#C084FC" />
                        <stop offset="100%" stopColor="#7C3AED" />
                      </linearGradient>
                    </defs>
                    <rect x="4" y="10" width="16" height="10" rx="2" fill="url(#navCenterGift)" />
                    <rect x="3" y="7" width="18" height="3.5" rx="1.2" fill="#E879F9" />
                    <rect x="10.8" y="7" width="2.4" height="13" fill="#FDE047" />
                    <path
                      d="M12 7C10 4.5 7 5 8.2 7H12ZM12 7C14 4.5 17 5 15.8 7H12Z"
                      fill="#FDE047"
                    />
                  </svg>
                </span>
              </span>
            )}
          </button>

          {/* 4. Chats */}
          <button
            type="button"
            onClick={() => onSelectSection(lastChatTab)}
            aria-label="Messages (Group Chat & Direct Messages)"
            title="Chats"
            aria-current={isMessagesActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] py-1 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95"
          >
            <span className="relative inline-flex items-center justify-center">
              <svg
                width="24"
                height="24"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="navChatsGold" x1="4" y1="4" x2="24" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={isMessagesActive ? '#FEF08A' : '#E5D3A3'} />
                    <stop offset="100%" stopColor={isMessagesActive ? '#F59E0B' : '#A99260'} />
                  </linearGradient>
                </defs>
                <path
                  d="M5 6.5C5 5.1 6.1 4 7.5 4H20.5C21.9 4 23 5.1 23 6.5V16.5C23 17.9 21.9 19 20.5 19H12.2L7.5 23C6.8 23.6 5.8 23.1 5.8 22.2V19C5.3 18.6 5 17.6 5 16.5V6.5Z"
                  fill="url(#navChatsGold)"
                />
                <circle cx="10" cy="11.5" r="1.4" fill="#14111F" />
                <circle cx="14" cy="11.5" r="1.4" fill="#14111F" />
                <circle cx="18" cy="11.5" r="1.4" fill="#14111F" />
              </svg>
              {unreadDmCount > 0 && (
                <span className="absolute -top-1 -right-2.5 min-w-[18px] h-[15px] px-1 rounded-full bg-gradient-to-r from-[#EC4899] to-[#F43F5E] text-[9px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
                  {unreadDmCount > 99 ? '99+' : unreadDmCount}
                </span>
              )}
            </span>
            <span
              className={`text-[10.5px] font-bold leading-none whitespace-nowrap ${
                isMessagesActive ? 'text-white' : 'text-[#9B95B0]'
              }`}
            >
              Chats
            </span>
          </button>

          {/* 5. Me */}
          <button
            type="button"
            onClick={() => onSelectSection('profile')}
            aria-current={isProfileActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] py-1 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95"
          >
            <span className="relative inline-flex items-center justify-center">
              <svg
                width="24"
                height="24"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="navCrownMe" x1="4" y1="6" x2="24" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={isProfileActive ? '#FFF7D6' : '#E5D3A3'} />
                    <stop offset="100%" stopColor={isProfileActive ? '#F59E0B' : '#A99260'} />
                  </linearGradient>
                </defs>
                <path
                  d="M4 9.5L9.5 14L14 7L18.5 14L24 9.5L21.5 21H6.5L4 9.5Z"
                  fill="url(#navCrownMe)"
                  stroke={isProfileActive ? '#FDE047' : '#CBB684'}
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
                <rect x="6.5" y="21.5" width="15" height="2.2" rx="1.1" fill="url(#navCrownMe)" />
              </svg>
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#EC4899]"
              />
            </span>
            <span
              className={`text-[10.5px] font-bold leading-none whitespace-nowrap ${
                isProfileActive ? 'text-white' : 'text-[#9B95B0]'
              }`}
            >
              Me
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
});
