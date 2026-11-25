import { memo } from 'react';
import type { PageSection } from '../App';

interface MobileBottomNavProps {
  activeSection: PageSection;
  lastChatTab: 'messages' | 'chat';
  hasActiveLiveRoom: boolean;
  unreadDmCount: number;
  onSelectSection: (section: PageSection) => void;
}

export const MobileBottomNav = memo(function MobileBottomNav({
  activeSection,
  lastChatTab,
  hasActiveLiveRoom,
  unreadDmCount,
  onSelectSection,
}: MobileBottomNavProps) {
  const isHomeActive = activeSection === 'home';
  const isMediaActive =
    activeSection === 'media' ||
    activeSection === 'community' ||
    activeSection === 'hub';
  const isLiveActive =
    activeSection === 'live' ||
    activeSection === 'voice' ||
    activeSection === 'video';
  const isMessagesActive =
    activeSection === 'chat' || activeSection === 'messages';
  const isProfileActive =
    activeSection === 'profile' || activeSection === 'settings';

  const activePillClass =
    'bg-gradient-to-b from-[#9333EA]/80 via-[#6D28D9]/85 to-[#3B0764]/95 border border-[#F4D06F]/75 text-[#FFF7D6] shadow-[0_0_14px_rgba(168,85,247,0.6),inset_0_1px_0_rgba(255,255,255,0.35)]';
  const inactivePillClass =
    'border border-transparent bg-transparent text-white/90 hover:text-[#FFF7D6]';

  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-2 pb-[calc(0.3rem+env(safe-area-inset-bottom))] pointer-events-none">
      <nav
        aria-label="HIRAYA Bottom Navigation"
        className="pointer-events-auto max-w-[440px] mx-auto rounded-[20px] p-1 bg-gradient-to-b from-[#260A54]/96 via-[#140530]/98 to-[#0B021C]/98 border border-[#A855F7]/75 shadow-[0_6px_20px_rgba(7,3,18,0.9),0_0_16px_rgba(147,51,234,0.38),inset_0_1px_0_rgba(255,255,255,0.22)] [contain:layout_paint]"
      >
        <div className="grid grid-cols-5 gap-0.5 items-center">
          {/* 1. Home */}
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            aria-current={isHomeActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[40px] py-1 px-0.5 rounded-[15px] transition-transform duration-75 cursor-pointer active:scale-95 ${
              isHomeActive ? activePillClass : inactivePillClass
            }`}
          >
            <svg
              width="18"
              height="17"
              viewBox="0 0 32 30"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="navHomeGold" x1="4" y1="3" x2="28" y2="27" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFF7D6" />
                  <stop offset="50%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
                <linearGradient id="navHomeLavender" x1="4" y1="3" x2="28" y2="27" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#C4B5FD" />
                </linearGradient>
              </defs>
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M16 2.2L2.8 13.4C2.1 14 2.5 15.1 3.4 15.1H5.6V25.2C5.6 26.3 6.5 27.2 7.6 27.2H24.4C25.5 27.2 26.4 26.3 26.4 25.2V15.1H28.6C29.5 15.1 29.9 14 29.2 13.4L16 2.2ZM16 22.8C16 22.8 11.2 19.6 11.2 16.3C11.2 14.5 12.6 13.3 14.2 13.3C15.1 13.3 15.7 13.8 16 14.4C16.3 13.8 16.9 13.3 17.8 13.3C19.4 13.3 20.8 14.5 20.8 16.3C20.8 19.6 16 22.8 16 22.8Z"
                fill={isHomeActive ? 'url(#navHomeGold)' : 'url(#navHomeLavender)'}
              />
            </svg>
            <span
              className={`text-[9px] font-bold leading-none whitespace-nowrap ${
                isHomeActive ? 'text-[#FFF4B8]' : 'text-white/95'
              }`}
            >
              Home
            </span>
            {isHomeActive && (
              <span
                aria-hidden="true"
                className="w-4 h-[2px] rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B]"
              />
            )}
          </button>

          {/* 2. Media */}
          <button
            type="button"
            onClick={() => onSelectSection('media')}
            aria-current={isMediaActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[40px] py-1 px-0.5 rounded-[15px] transition-transform duration-75 cursor-pointer active:scale-95 ${
              isMediaActive ? activePillClass : inactivePillClass
            }`}
          >
            <svg
              width="20"
              height="17"
              viewBox="0 0 36 30"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="navMediaTri" x1="10" y1="5" x2="26" y2="24" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F5D0FE" />
                  <stop offset="55%" stopColor="#C084FC" />
                  <stop offset="100%" stopColor="#7C3AED" />
                </linearGradient>
                <linearGradient id="navMediaGold" x1="6" y1="22" x2="31" y2="9" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
              </defs>
              <path
                d="M11.5 7.5C11.5 6.2 12.9 5.4 14 6.1L25.2 13.1C26.3 13.8 26.3 15.4 25.2 16.1L14 23.1C12.9 23.8 11.5 23 11.5 21.7V7.5Z"
                fill="url(#navMediaTri)"
                stroke="#F5F3FF"
                strokeWidth="1.7"
              />
              <path d="M14.6 10.6L20.8 14.6L14.6 18.6V10.6Z" fill="#FAF5FF" opacity="0.85" />
              <path
                d="M6.8 19.6C8.8 25.4 22.8 25.6 29.2 16.8"
                stroke="url(#navMediaGold)"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M28.5 3.2L29.5 6.3L32.6 7.3L29.5 8.3L28.5 11.4L27.5 8.3L24.4 7.3L27.5 6.3L28.5 3.2Z"
                fill="#FDE047"
              />
            </svg>
            <span
              className={`text-[9px] font-bold leading-none whitespace-nowrap ${
                isMediaActive ? 'text-[#FFF4B8]' : 'text-white/95'
              }`}
            >
              Media
            </span>
            {isMediaActive && (
              <span
                aria-hidden="true"
                className="w-4 h-[2px] rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B]"
              />
            )}
          </button>

          {/* 3. Live (CENTERED) */}
          <button
            type="button"
            onClick={() => onSelectSection('live')}
            aria-current={isLiveActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[40px] py-1 px-0.5 rounded-[15px] transition-transform duration-75 cursor-pointer active:scale-95 ${
              isLiveActive ? activePillClass : inactivePillClass
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <svg
                width="19"
                height="17"
                viewBox="0 0 32 30"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="navLiveGlow" x1="4" y1="3" x2="28" y2="27" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={isLiveActive ? '#FFF7D6' : '#FFFFFF'} />
                    <stop offset="100%" stopColor={isLiveActive ? '#F4D06F' : '#C4B5FD'} />
                  </linearGradient>
                </defs>
                <path
                  d="M11.5 3.5L16 8.2L20.5 3.5"
                  stroke="url(#navLiveGlow)"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x="4"
                  y="8.2"
                  width="24"
                  height="17.5"
                  rx="5.2"
                  stroke="url(#navLiveGlow)"
                  strokeWidth="2.3"
                  fill="rgba(139,92,246,0.22)"
                />
                <path d="M13.5 13.1L20.2 17L13.5 20.9V13.1Z" fill="url(#navLiveGlow)" />
              </svg>
              {hasActiveLiveRoom && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#34D399] border border-[#140530]"
                />
              )}
            </span>
            <span
              className={`text-[9px] font-bold leading-none whitespace-nowrap ${
                isLiveActive ? 'text-[#FFF4B8]' : 'text-white/95'
              }`}
            >
              Live
            </span>
            {isLiveActive && (
              <span
                aria-hidden="true"
                className="w-4 h-[2px] rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B]"
              />
            )}
          </button>

          {/* 4. Messages */}
          <button
            type="button"
            onClick={() => onSelectSection(lastChatTab)}
            aria-label="Messages (Group Chat & Direct Messages)"
            title="Messages"
            aria-current={isMessagesActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[40px] py-1 px-0.5 rounded-[15px] transition-transform duration-75 cursor-pointer active:scale-95 ${
              isMessagesActive ? activePillClass : inactivePillClass
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <svg
                width="19"
                height="17"
                viewBox="0 0 32 30"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="navMsgStroke" x1="4" y1="4" x2="28" y2="26" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={isMessagesActive ? '#FFF7D6' : '#FFFFFF'} />
                    <stop offset="100%" stopColor={isMessagesActive ? '#F4D06F' : '#C4B5FD'} />
                  </linearGradient>
                </defs>
                <path
                  d="M6.5 6.5H25.5C27.2 6.5 28.5 7.8 28.5 9.5V19.2C28.5 20.9 27.2 22.2 25.5 22.2H14.2L8.4 26.6C7.9 27 7.2 26.6 7.2 26V22.2H6.5C4.8 22.2 3.5 20.9 3.5 19.2V9.5C3.5 7.8 4.8 6.5 6.5 6.5Z"
                  stroke="url(#navMsgStroke)"
                  strokeWidth="2.2"
                  fill="rgba(139,92,246,0.22)"
                />
                <circle cx="11" cy="14.4" r="1.7" fill="url(#navMsgStroke)" />
                <circle cx="16" cy="14.4" r="1.7" fill="url(#navMsgStroke)" />
                <circle cx="21" cy="14.4" r="1.7" fill="url(#navMsgStroke)" />
              </svg>
              {unreadDmCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-gradient-to-br from-[#FF2E93] to-[#DB2777] border border-[#140530] text-[8.5px] font-extrabold text-white flex items-center justify-center tabular-nums">
                  {unreadDmCount > 99 ? '99+' : unreadDmCount}
                </span>
              )}
            </span>
            <span
              className={`text-[9px] font-bold leading-none whitespace-nowrap ${
                isMessagesActive ? 'text-[#FFF4B8]' : 'text-white/95'
              }`}
            >
              Messages
            </span>
            {isMessagesActive && (
              <span
                aria-hidden="true"
                className="w-4 h-[2px] rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B]"
              />
            )}
          </button>

          {/* 5. Profile */}
          <button
            type="button"
            onClick={() => onSelectSection('profile')}
            aria-current={isProfileActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[40px] py-1 px-0.5 rounded-[15px] transition-transform duration-75 cursor-pointer active:scale-95 ${
              isProfileActive ? activePillClass : inactivePillClass
            }`}
          >
            <svg
              width="18"
              height="17"
              viewBox="0 0 32 30"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="navProfileBody" x1="8" y1="10" x2="24" y2="28" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#DDD6FE" />
                  <stop offset="100%" stopColor="#A78BFA" />
                </linearGradient>
                <linearGradient id="navProfileCrown" x1="9" y1="2" x2="23" y2="10" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFF7D6" />
                  <stop offset="50%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
              </defs>
              <path
                d="M10.2 5.2L13.2 7.8L16 3.5L18.8 7.8L21.8 5.2L20.5 10.2H11.5L10.2 5.2Z"
                fill="url(#navProfileCrown)"
                stroke="#FFF7D6"
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="14.2" r="4.3" fill="url(#navProfileBody)" />
              <path
                d="M7.5 26C7.5 21.8 11.3 19.2 16 19.2C20.7 19.2 24.5 21.8 24.5 26C24.5 26.8 23.8 27.4 23 27.4H9C8.2 27.4 7.5 26.8 7.5 26Z"
                fill="url(#navProfileBody)"
              />
            </svg>
            <span
              className={`text-[9px] font-bold leading-none whitespace-nowrap ${
                isProfileActive ? 'text-[#FFF4B8]' : 'text-white/95'
              }`}
            >
              Profile
            </span>
            {isProfileActive && (
              <span
                aria-hidden="true"
                className="w-4 h-[2px] rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B]"
              />
            )}
          </button>
        </div>
      </nav>
    </div>
  );
});
