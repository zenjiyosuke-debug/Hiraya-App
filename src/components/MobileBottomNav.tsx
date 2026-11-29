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

  const activePillClass = 'bg-[#F5F0FF] text-[#6D28D9]';
  const inactivePillClass =
    'bg-transparent text-[#645880] hover:text-[#4C1D95]';

  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#F1EEF6]/96 backdrop-blur-md border-0 shadow-[0_-4px_20px_rgba(30,16,56,0.08)] pb-[env(safe-area-inset-bottom)] [contain:layout_paint]">
      <nav
        aria-label="HIRAYA Bottom Navigation"
        className="max-w-md mx-auto px-1.5 py-1"
      >
        <div className="grid grid-cols-5 gap-1 items-center">
          {/* 1. Live (Discover Live Streams) */}
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            aria-current={isLiveActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] py-1 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95 ${
              isLiveActive ? activePillClass : inactivePillClass
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <svg
                width="21"
                height="20"
                viewBox="0 0 28 26"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="navLiveActiveGrad"
                    x1="2"
                    y1="2"
                    x2="26"
                    y2="24"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#7C3AED" />
                    <stop offset="60%" stopColor="#DB2777" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
                <path
                  d="M9.5 3.5L14 7.5L18.5 3.5"
                  stroke={isLiveActive ? 'url(#navLiveActiveGrad)' : '#645880'}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x="3"
                  y="7.5"
                  width="22"
                  height="15"
                  rx="4.5"
                  fill={isLiveActive ? 'url(#navLiveActiveGrad)' : 'none'}
                  stroke={isLiveActive ? 'url(#navLiveActiveGrad)' : '#645880'}
                  strokeWidth="2"
                />
                <path
                  d="M11.5 11.7L17.8 15L11.5 18.3V11.7Z"
                  fill={isLiveActive ? '#FFFFFF' : '#645880'}
                />
              </svg>
              {hasActiveLiveRoom && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#10B981] border border-white"
                />
              )}
            </span>
            <span
              className={`text-[10px] font-bold leading-none whitespace-nowrap ${
                isLiveActive ? 'text-[#6D28D9]' : 'text-[#645880]'
              }`}
            >
              Live
            </span>
          </button>

          {/* 2. Party (Multi-Guest & Voice Rooms) */}
          <button
            type="button"
            onClick={() => onSelectSection('party')}
            aria-current={isPartyActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] py-1 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95 ${
              isPartyActive ? activePillClass : inactivePillClass
            }`}
          >
            <svg
              width="21"
              height="20"
              viewBox="0 0 28 26"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="navPartyActiveGrad"
                  x1="2"
                  y1="3"
                  x2="26"
                  y2="24"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="55%" stopColor="#EC4899" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
              </defs>
              <circle
                cx="10"
                cy="9.5"
                r="3.2"
                fill={isPartyActive ? 'url(#navPartyActiveGrad)' : 'none'}
                stroke={isPartyActive ? 'url(#navPartyActiveGrad)' : '#645880'}
                strokeWidth="2"
              />
              <circle
                cx="19"
                cy="10.5"
                r="2.6"
                fill={isPartyActive ? '#F59E0B' : 'none'}
                stroke={isPartyActive ? '#F59E0B' : '#645880'}
                strokeWidth="1.9"
              />
              <path
                d="M4.2 21.5C4.2 18.2 6.8 16 10 16C13.2 16 15.8 18.2 15.8 21.5"
                stroke={isPartyActive ? 'url(#navPartyActiveGrad)' : '#645880'}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M15.8 21.5C16.2 19 17.7 17.4 19.6 17.4C21.8 17.4 23.5 19 23.8 21.5"
                stroke={isPartyActive ? '#EC4899' : '#645880'}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M22.5 3.2L23.2 5.1L25.1 5.8L23.2 6.5L22.5 8.4L21.8 6.5L19.9 5.8L21.8 5.1L22.5 3.2Z"
                fill={isPartyActive ? '#F59E0B' : '#A78BFA'}
              />
            </svg>
            <span
              className={`text-[10px] font-bold leading-none whitespace-nowrap ${
                isPartyActive ? 'text-[#6D28D9]' : 'text-[#645880]'
              }`}
            >
              Party
            </span>
          </button>

          {/* 3. Center Globe Logo -> Media (Community Feed where everyone posts) */}
          <button
            type="button"
            onClick={() => onSelectSection('media')}
            aria-label="Media Feed"
            aria-current={isMediaActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] py-0.5 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95"
          >
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center shadow-[0_4px_14px_rgba(124,58,237,0.34)] transition-transform ${
                isMediaActive
                  ? 'bg-gradient-to-tr from-[#5B21B6] via-[#DB2777] to-[#F59E0B] ring-2 ring-[#DDD6FE] scale-105'
                  : 'bg-gradient-to-tr from-[#7C3AED] via-[#EC4899] to-[#F59E0B] opacity-95'
              }`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <ellipse
                  cx="12"
                  cy="12"
                  rx="4.2"
                  ry="9"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
                <path
                  d="M3.6 9.2H20.4M3.6 14.8H20.4"
                  stroke="#FFFFFF"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </button>

          {/* 4. Messages */}
          <button
            type="button"
            onClick={() => onSelectSection(lastChatTab)}
            aria-label="Messages (Group Chat & Direct Messages)"
            title="Messages"
            aria-current={isMessagesActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] py-1 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95 ${
              isMessagesActive ? activePillClass : inactivePillClass
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <svg
                width="21"
                height="20"
                viewBox="0 0 28 26"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="navMsgActiveGrad"
                    x1="3"
                    y1="4"
                    x2="25"
                    y2="23"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#7C3AED" />
                    <stop offset="65%" stopColor="#DB2777" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
                <path
                  d="M5.5 5H22.5C24 5 25.2 6.2 25.2 7.7V16.8C25.2 18.3 24 19.5 22.5 19.5H12.5L7.4 23.3C6.9 23.7 6.2 23.3 6.2 22.7V19.5H5.5C4 19.5 2.8 18.3 2.8 16.8V7.7C2.8 6.2 4 5 5.5 5Z"
                  fill={isMessagesActive ? 'url(#navMsgActiveGrad)' : 'none'}
                  stroke={isMessagesActive ? 'url(#navMsgActiveGrad)' : '#645880'}
                  strokeWidth="2"
                />
                <circle
                  cx="9.5"
                  cy="12.3"
                  r="1.4"
                  fill={isMessagesActive ? '#FFFFFF' : '#645880'}
                />
                <circle
                  cx="14"
                  cy="12.3"
                  r="1.4"
                  fill={isMessagesActive ? '#FFFFFF' : '#645880'}
                />
                <circle
                  cx="18.5"
                  cy="12.3"
                  r="1.4"
                  fill={isMessagesActive ? '#FFFFFF' : '#645880'}
                />
              </svg>
              {unreadDmCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-gradient-to-br from-[#EC4899] to-[#DB2777] border border-white text-[8.5px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
                  {unreadDmCount > 99 ? '99+' : unreadDmCount}
                </span>
              )}
            </span>
            <span
              className={`text-[10px] font-bold leading-none whitespace-nowrap ${
                isMessagesActive ? 'text-[#6D28D9]' : 'text-[#645880]'
              }`}
            >
              Messages
            </span>
          </button>

          {/* 5. Profile */}
          <button
            type="button"
            onClick={() => onSelectSection('profile')}
            aria-current={isProfileActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] py-1 px-0.5 rounded-xl transition-transform duration-75 cursor-pointer active:scale-95 ${
              isProfileActive ? activePillClass : inactivePillClass
            }`}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 28 26"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="navProfileActiveGrad"
                  x1="5"
                  y1="4"
                  x2="23"
                  y2="24"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="65%" stopColor="#DB2777" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
              </defs>
              <circle
                cx="14"
                cy="9.5"
                r="4.2"
                fill={isProfileActive ? 'url(#navProfileActiveGrad)' : 'none'}
                stroke={isProfileActive ? 'url(#navProfileActiveGrad)' : '#645880'}
                strokeWidth="2"
              />
              <path
                d="M5.8 22.8C5.8 18.8 9.4 16.2 14 16.2C18.6 16.2 22.2 18.8 22.2 22.8"
                stroke={isProfileActive ? 'url(#navProfileActiveGrad)' : '#645880'}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </svg>
            <span
              className={`text-[10px] font-bold leading-none whitespace-nowrap ${
                isProfileActive ? 'text-[#6D28D9]' : 'text-[#645880]'
              }`}
            >
              Profile
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
});
