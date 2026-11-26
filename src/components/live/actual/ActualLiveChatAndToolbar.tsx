import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import {
  Armchair,
  ArrowDown,
  Briefcase,
  Crown,
  Disc3,
  Gem,
  Gift,
  Heart,
  Menu,
  MessageSquareText,
  Send,
  ShieldCheck,
  Smile,
  Sparkles,
  Timer,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  LiveRoom,
  LiveRoomViewer,
  MemberDirectoryProfile,
} from '../../../types/community';

export interface ActualLiveChatItem {
  id: string;
  type: 'chat' | 'reaction' | 'join' | 'gift' | 'room_ended';
  uid: string;
  name: string;
  avatar: string;
  role: string;
  text: string;
  ts: number;
}

export interface PostLiveSummaryData {
  roomTitle: string;
  durationSec: number;
  peakViewers: number;
  totalViewers: number;
  hearts: number;
  diamondsEarned: number;
  newFollowers: number;
}

export interface LiveTimerDisplayState {
  id: string;
  label: string;
  durationSec: number;
  remainingSec: number;
  status: 'running' | 'paused' | 'finished';
}

export const LiveCountdownTimerPill = memo(function LiveCountdownTimerPill({
  timer,
  canEdit = false,
  compact = false,
  onTapTimer,
  onDismiss,
}: {
  timer: LiveTimerDisplayState;
  canEdit?: boolean;
  compact?: boolean;
  onTapTimer?: () => void;
  onDismiss?: () => void;
}) {
  const isCritical =
    timer.status === 'running' && timer.remainingSec > 0 && timer.remainingSec <= 10;
  const isFinished = timer.status === 'finished' || timer.remainingSec <= 0;
  const isPaused = timer.status === 'paused';

  return (
    <div
      data-live-timer-pill="true"
      className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-2xl border transition-colors select-none ${
        compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
      } ${
        isFinished
          ? 'bg-[#3D0920]/92 border-[#F4D06F]/85 text-[#FFF7D6] shadow-[0_0_18px_rgba(244,208,111,0.45)] animate-pulse'
          : isCritical
            ? 'bg-[#3E0819]/92 border-[#F43F5E] text-[#FFE4E6] shadow-[0_0_18px_rgba(244,63,94,0.6)] animate-pulse'
            : isPaused
              ? 'bg-[#1D0B3F]/88 border-[#F59E0B]/65 text-[#FDE68A]'
              : 'bg-[#13052E]/85 border-[#C084FC]/55 text-[#FFF7D6] shadow-[0_6px_18px_rgba(124,58,237,0.35)]'
      }`}
    >
      <button
        type="button"
        disabled={!canEdit || !onTapTimer}
        onClick={(e) => {
          if (!canEdit || !onTapTimer) return;
          e.stopPropagation();
          onTapTimer();
        }}
        aria-label={canEdit ? 'Open live countdown timer' : 'Live countdown timer'}
        className={`flex items-center gap-1.5 text-left ${
          canEdit && onTapTimer ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <Timer
          size={compact ? 11 : 13}
          className={
            isCritical || isFinished
              ? 'text-[#FB7185] shrink-0'
              : isPaused
                ? 'text-[#FBBF24] shrink-0'
                : 'text-[#E879F9] shrink-0'
          }
        />
        <div className="flex flex-col leading-none">
          {timer.label && !compact && (
            <span className="text-[8px] font-bold uppercase tracking-wider text-[#E9D5FF]/80 max-w-[68px] truncate mb-0.5">
              {timer.label}
            </span>
          )}
          <span
            className={`${
              compact ? 'text-[11px]' : 'text-[12.5px]'
            } font-extrabold tabular-nums tracking-tight`}
          >
            {isFinished ? 'TIME UP' : formatDuration(timer.remainingSec)}
          </span>
        </div>
        {isPaused && (
          <span className="text-[8px] font-extrabold uppercase px-1 py-0.5 rounded bg-[#F59E0B]/25 text-[#FDE68A]">
            Pause
          </span>
        )}
      </button>

      {canEdit && isFinished && onDismiss && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          aria-label="Dismiss finished timer"
          className="w-4 h-4 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
        >
          <X size={9} />
        </button>
      )}
    </div>
  );
});

export interface LiveMusicDisplayState {
  title: string;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  source?: 'phone' | 'ambient';
}

export const LiveMusicDiscPill = memo(function LiveMusicDiscPill({
  music,
  canEdit = false,
  compact = false,
  onTapMusic,
}: {
  music: LiveMusicDisplayState;
  canEdit?: boolean;
  compact?: boolean;
  onTapMusic?: () => void;
}) {
  const safeDuration = Math.max(0, Number(music.durationSec || 0));
  const safeCurrent = Math.max(0, Number(music.currentTimeSec || 0));
  const progress =
    safeDuration > 0
      ? Math.max(0, Math.min(1, safeCurrent / safeDuration))
      : music.isPlaying
        ? 0.35
        : 0;

  const ringSize = compact ? 30 : 36;
  const radius = (ringSize - 3) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const canHostTap = Boolean(canEdit && onTapMusic);

  const innerContent = (
    <>
      {/* Spinning Vinyl Disc with Circular Progress Ring Around the Edge */}
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: ringSize, height: ringSize }}
      >
        <svg
          width={ringSize}
          height={ringSize}
          viewBox={`0 0 ${ringSize} ${ringSize}`}
          className="absolute inset-0 -rotate-90 pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={2.2}
          />
          <circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={radius}
            fill="none"
            stroke="url(#hirayaMusicProgressGrad)"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.35s linear' }}
          />
          <defs>
            <linearGradient
              id="hirayaMusicProgressGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#F4D06F" />
              <stop offset="50%" stopColor="#E879F9" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
          </defs>
        </svg>

        <div
          className={`rounded-full bg-gradient-to-br from-[#2B0E61]/90 via-[#12042B]/90 to-[#080217]/95 border border-[#F4D06F]/65 flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
            compact ? 'w-[22px] h-[22px]' : 'w-[27px] h-[27px]'
          } ${music.isPlaying ? 'animate-[spin_3.2s_linear_infinite]' : ''}`}
        >
          <Disc3
            size={compact ? 14 : 17}
            className={music.isPlaying ? 'text-[#F4D06F]' : 'text-[#C4B5FD]'}
          />
        </div>
      </div>

      {/* Tiny Transparent Song Title Moving Toward the Right Below the Disc */}
      <div
        className={`mt-0.5 overflow-hidden pointer-events-none text-center ${
          compact ? 'w-12' : 'w-14'
        }`}
      >
        <span
          className={`text-[8.5px] font-semibold leading-tight whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.92)] ${
            music.isPlaying
              ? 'inline-block text-white/75 animate-[hiraya-marquee-right_5.5s_linear_infinite]'
              : 'block truncate text-white/55'
          }`}
        >
          {music.title || 'Live Music'}
        </span>
      </div>
    </>
  );

  if (canHostTap) {
    return (
      <button
        type="button"
        data-live-music-pill="true"
        onClick={(e) => {
          e.stopPropagation();
          onTapMusic?.();
        }}
        aria-label="Open live music player"
        className="pointer-events-auto flex flex-col items-center bg-transparent border-0 p-0 select-none cursor-pointer active:scale-95 transition-transform focus:outline-none"
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div
      data-live-music-pill="true"
      aria-label="Now playing music"
      className="pointer-events-none flex flex-col items-center bg-transparent border-0 p-0 select-none"
    >
      {innerContent}
    </div>
  );
});

interface ActualLiveChatAndToolbarProps {
  room: LiveRoom;
  isHost: boolean;
  isSeatedGuest: boolean;
  canRequestPrivate: boolean;
  hasPendingSeatRequest: boolean;
  vvKeyboardInsetPx?: number;
  vvHeightPx?: number;
  isKeyboardOpen?: boolean;
  messages: ActualLiveChatItem[];
  members?: MemberDirectoryProfile[];
  viewers?: LiveRoomViewer[];
  recentGiftToasts: Array<{
    key: string;
    sender: string;
    giftIcon: string;
    giftName: string;
    count: number;
  }>;
  floatingGiftBanner: {
    sender: string;
    giftIcon: string;
    giftName: string;
    receiver: string;
    diamonds: number;
  } | null;
  floatingHearts: Array<{ id: string; drift: number; size: number }>;
  giftCountBadge: number;
  liveTimer?: LiveTimerDisplayState | null;
  liveMusic?: LiveMusicDisplayState | null;
  chatInput: string;
  emojiPickerOpen: boolean;
  quickReactions: readonly string[];
  onChangeChatInput: (val: string) => void;
  onChatInputFocus?: () => void;
  onChatInputBlur?: () => void;
  onToggleEmojiPicker: () => void;
  onPickQuickEmoji: (emoji: string) => void;
  onSendChat: (e: FormEvent) => void;
  onOpenThreeLineMenu: () => void;
  onOpenGuestsSheet?: () => void;
  onOpenToolsSheet?: () => void;
  onOpenPkModal?: () => void;
  onJoinOpenSeat?: () => void;
  onOpenTimerMenu?: () => void;
  onDismissFinishedTimer?: () => void;
  onTapMusic?: () => void;
  onOpenGiftDrawer: () => void;
  onTapHeart: () => void;
  onRequestPrivateSeat: () => void;
  onStepDownSeat: () => void;
  onTapChatUser: (uid: string) => void;
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const hh = String(hrs).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const ActualLiveChatAndToolbar = memo(function ActualLiveChatAndToolbar({
  room,
  isHost,
  isSeatedGuest,
  canRequestPrivate,
  hasPendingSeatRequest,
  vvKeyboardInsetPx: _vvKeyboardInsetPx = 0,
  vvHeightPx = 0,
  isKeyboardOpen = false,
  messages,
  members = [],
  viewers = [],
  recentGiftToasts,
  floatingGiftBanner,
  floatingHearts,
  giftCountBadge,
  liveTimer = null,
  liveMusic = null,
  chatInput,
  emojiPickerOpen,
  quickReactions,
  onChangeChatInput,
  onChatInputFocus,
  onChatInputBlur,
  onToggleEmojiPicker,
  onPickQuickEmoji,
  onSendChat,
  onOpenThreeLineMenu,
  onOpenGuestsSheet,
  onOpenToolsSheet,
  onOpenPkModal,
  onJoinOpenSeat,
  onOpenTimerMenu,
  onDismissFinishedTimer,
  onTapMusic,
  onOpenGiftDrawer,
  onTapHeart,
  onRequestPrivateSeat,
  onStepDownSeat,
  onTapChatUser,
}: ActualLiveChatAndToolbarProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const justSentRef = useRef(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const prevLenRef = useRef(messages.length);
  const prevKeyboardOpenRef = useRef(isKeyboardOpen);

  const memberByUid = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) map.set(m.uid, m);
    return map;
  }, [members]);

  const viewerByUid = useMemo(() => {
    const map = new Map<string, LiveRoomViewer>();
    for (const v of viewers) map.set(v.uid, v);
    return map;
  }, [viewers]);

  const adminUidSet = useMemo(() => new Set(room.adminIds ?? []), [room.adminIds]);

  const scrollToLatest = (smooth = false) => {
    const el = scrollRef.current;
    if (el) {
      if (smooth) {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    } else {
      endRef.current?.scrollIntoView({
        behavior: smooth ? 'smooth' : 'auto',
        block: 'end',
      });
    }
    setIsScrolledUp(false);
    setUnreadCount(0);
  };

  useEffect(() => {
    const prevLen = prevLenRef.current;
    prevLenRef.current = messages.length;
    if (messages.length <= prevLen) return;
    if (justSentRef.current || !isScrolledUp) {
      justSentRef.current = false;
      scrollToLatest(false);
      const rafId = window.requestAnimationFrame(() => scrollToLatest(false));
      const t1 = window.setTimeout(() => scrollToLatest(false), 160);
      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(t1);
      };
    }
    setUnreadCount((c) => c + (messages.length - prevLen));
  }, [messages.length, isScrolledUp]);

  useEffect(() => {
    const wasOpen = prevKeyboardOpenRef.current;
    prevKeyboardOpenRef.current = isKeyboardOpen;
    if (wasOpen === isKeyboardOpen) return;
    if (justSentRef.current || !isScrolledUp) {
      scrollToLatest(false);
      const rafId = window.requestAnimationFrame(() => scrollToLatest(false));
      const t1 = window.setTimeout(() => scrollToLatest(false), 140);
      const t2 = window.setTimeout(() => {
        justSentRef.current = false;
        scrollToLatest(false);
      }, 280);
      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
  }, [isKeyboardOpen, isScrolledUp]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const away = distanceFromBottom > 28;
    setIsScrolledUp(away);
    if (!away) {
      setUnreadCount(0);
    }
  };

  const showExpandedComposer =
    composeOpen || isKeyboardOpen || chatInput.trim().length > 0;

  const handleOpenComposer = () => {
    flushSync(() => {
      setComposeOpen(true);
    });
    inputRef.current?.focus();
  };

  const handleSeatAction = () => {
    if (isHost) {
      (onOpenGuestsSheet ?? onOpenThreeLineMenu)();
      return;
    }
    if (isSeatedGuest) {
      onStepDownSeat();
      return;
    }
    if (canRequestPrivate) {
      if (!hasPendingSeatRequest) onRequestPrivateSeat();
      return;
    }
    (onJoinOpenSeat ?? onOpenThreeLineMenu)();
  };

  const toolbarRowNode = (
    <div className="space-y-1.5 shrink-0">
      {/* Quick Emoji Strip */}
      {emojiPickerOpen && (
        <div className="flex items-center gap-1 bg-black/75 backdrop-blur-sm border border-white/15 rounded-full px-2.5 py-1 w-fit">
          {quickReactions.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPickQuickEmoji(emoji)}
              className="w-7 h-7 rounded-full hover:bg-white/15 text-base flex items-center justify-center cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {showExpandedComposer ? (
        <div className="flex items-center gap-1.5">
          <form
            onSubmit={(e) => {
              justSentRef.current = true;
              setIsScrolledUp(false);
              setUnreadCount(0);
              onSendChat(e);
              setComposeOpen(false);
              inputRef.current?.blur();
              window.requestAnimationFrame(() => scrollToLatest(false));
            }}
            className="flex-1 min-w-0 flex items-center gap-1.5 bg-black/55 backdrop-blur-sm border border-white/20 rounded-full pl-3.5 pr-1.5 h-9.5"
          >
            <input
              ref={inputRef}
              type="text"
              enterKeyHint="send"
              value={chatInput}
              onChange={(e) => onChangeChatInput(e.target.value)}
              onFocus={onChatInputFocus}
              onBlur={() => {
                onChatInputBlur?.();
                if (!chatInput.trim()) {
                  setComposeOpen(false);
                }
              }}
              maxLength={160}
              placeholder="Say something nice..."
              className="flex-1 bg-transparent text-xs text-white placeholder-white/60 focus:outline-none min-w-0"
            />

            {chatInput.trim() && (
              <button
                type="submit"
                onMouseDown={(e) => e.preventDefault()}
                aria-label="Send comment"
                className="w-7 h-7 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Send size={12} />
              </button>
            )}
          </form>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleEmojiPicker}
            aria-label="Emoji comments"
            className="w-9.5 h-9.5 rounded-full bg-black/45 border border-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 active:scale-95 transition-transform"
          >
            <Smile size={17} />
          </button>

          <button
            type="button"
            onClick={() => {
              setComposeOpen(false);
              inputRef.current?.blur();
            }}
            aria-label="Close comment input"
            className="w-9.5 h-9.5 rounded-full bg-black/45 border border-white/15 text-white/85 flex items-center justify-center cursor-pointer shrink-0 active:scale-95 transition-transform"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        /* Flush Bottom Circular Icon Bar Matching Reference Layout */
        <div className="flex items-center justify-between gap-2">
          {/* Left 3 Circular Controls: Comment, Emoji, 3-Line Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenComposer}
              aria-label="Write comment"
              className="w-9.5 h-9.5 rounded-full bg-black/35 hover:bg-black/55 border border-white/12 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <MessageSquareText size={17} />
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onToggleEmojiPicker}
              aria-label="Emoji comments"
              className="w-9.5 h-9.5 rounded-full bg-black/35 hover:bg-black/55 border border-white/12 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <Smile size={18} />
            </button>

            <button
              type="button"
              onClick={onOpenThreeLineMenu}
              aria-label="Open live menu"
              className="w-9.5 h-9.5 rounded-full bg-black/35 hover:bg-black/55 border border-white/12 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <Menu size={18} />
            </button>
          </div>

          {/* Right Circular Controls: Seat/Couch, PK (Host), Tools/YT Bag, Gift Box */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!isHost && canRequestPrivate && hasPendingSeatRequest && !isSeatedGuest}
              onClick={handleSeatAction}
              aria-label={
                isHost
                  ? 'Manage Guest Seats'
                  : isSeatedGuest
                    ? 'Step Down from Seat'
                    : canRequestPrivate
                      ? hasPendingSeatRequest
                        ? 'Seat Request Pending'
                        : 'Request Seat'
                      : 'Take Open Seat'
              }
              title={
                isHost
                  ? 'Manage Guest Seats'
                  : isSeatedGuest
                    ? 'Step Down'
                    : canRequestPrivate
                      ? hasPendingSeatRequest
                        ? 'Request Pending'
                        : 'Request Seat'
                      : 'Join Seat'
              }
              className={`relative w-9.5 h-9.5 rounded-full bg-black/35 hover:bg-black/55 border flex items-center justify-center cursor-pointer disabled:opacity-60 active:scale-95 transition-transform ${
                isSeatedGuest
                  ? 'border-[#34D399]/70 text-[#34D399]'
                  : 'border-white/12 text-[#4ADE80]'
              }`}
            >
              <Armchair size={17} />
              {!isHost && isSeatedGuest && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#34D399] border border-[#080217]" />
              )}
            </button>

            {isHost && onOpenPkModal && (
              <button
                type="button"
                onClick={onOpenPkModal}
                aria-label="Start PK Battle"
                title="PK Battle"
                className="w-9.5 h-9.5 rounded-full bg-black/35 hover:bg-black/55 border border-white/12 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                <span className="text-[13px] font-black italic tracking-tight bg-gradient-to-r from-[#FACC15] via-[#FDE047] to-[#38BDF8] bg-clip-text text-transparent">
                  PK
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenToolsSheet ?? onOpenThreeLineMenu}
              aria-label="Room Tools & YouTube"
              title="Tools & Media"
              className="w-9.5 h-9.5 rounded-full bg-black/35 hover:bg-black/55 border border-white/12 text-[#F59E0B] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <Briefcase size={16} />
            </button>

            <button
              type="button"
              onClick={onOpenGiftDrawer}
              aria-label="Send Gift"
              className="relative w-9.5 h-9.5 rounded-full bg-gradient-to-br from-[#F472B6] via-[#EC4899] to-[#A855F7] border border-white/35 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform shadow-[0_4px_14px_rgba(236,72,153,0.45)]"
            >
              <Gift size={18} />
              {giftCountBadge > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[#14052B] border border-[#F4D06F] text-[8.5px] font-extrabold text-[#F4D06F] flex items-center justify-center tabular-nums">
                  {giftCountBadge}
                </span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const availableBelowHeaderPx =
    vvHeightPx > 0 ? Math.max(108, vvHeightPx - 64) : 180;
  const dockedChatHeightPx =
    vvHeightPx > 0
      ? Math.max(
          64,
          Math.min(
            90,
            Math.round(vvHeightPx * 0.25),
            availableBelowHeaderPx - 48
          )
        )
      : 78;

  return (
    <div
      style={
        isKeyboardOpen
          ? { maxHeight: `${availableBelowHeaderPx}px` }
          : undefined
      }
      className={
        isKeyboardOpen
          ? 'absolute inset-x-0 bottom-0 z-[35] flex flex-col justify-end px-2 pb-1.5 pt-2 rounded-t-2xl bg-gradient-to-t from-[#080217]/95 via-[#09021A]/82 to-transparent gap-1 transition-[padding,gap,background-color] duration-200 ease-out'
          : 'relative z-30 flex-1 min-h-0 flex flex-col justify-end px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-0 bg-gradient-to-t from-[#080217]/92 via-[#080217]/42 to-transparent gap-1.5 transition-[padding,gap,background-color] duration-200 ease-out'
      }
    >
      {/* Compact 2-3 Line Scrollable Comments During Typing / Full-Height Feed Flush to Grid When Closed */}
      <div
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (
            target?.closest(
              'button, a, input, select, textarea, form, [data-live-timer-pill="true"], [data-live-music-pill="true"]'
            )
          ) {
            return;
          }
          onTapHeart();
        }}
        style={
          isKeyboardOpen
            ? {
                height: `${dockedChatHeightPx}px`,
                maxHeight: `${dockedChatHeightPx}px`,
              }
            : undefined
        }
        className={
          isKeyboardOpen
            ? 'relative flex-none min-h-0 flex items-stretch justify-between gap-2 overflow-visible'
            : 'relative flex-1 min-h-0 flex items-stretch justify-between gap-2 overflow-visible'
        }
      >
        <div className="min-w-0 flex-1 self-stretch min-h-0 max-w-[74%] sm:max-w-[68%] flex flex-col justify-end space-y-1 relative overflow-hidden">
          {recentGiftToasts.length > 0 && !isKeyboardOpen && (
            <div className="flex flex-col items-start gap-1 shrink-0">
              {recentGiftToasts.map((toast) => (
                <div
                  key={toast.key}
                  className="hiraya-comment-in inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-[#1C0842]/85 border border-[#C084FC]/35 max-w-full"
                >
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#A855F7] to-[#EC4899] flex items-center justify-center text-[9px] font-extrabold text-white shrink-0">
                    {toast.sender.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 leading-none">
                    <p className="text-[10px] font-bold text-white truncate">
                      {toast.sender}
                    </p>
                    <p className="text-[9px] text-[#F5D0FE] truncate">
                      Sent {toast.giftName}
                    </p>
                  </div>
                  <span className="text-base leading-none shrink-0">
                    {toast.giftIcon}
                  </span>
                  <span className="text-xs font-extrabold italic text-[#F4D06F] shrink-0">
                    x{toast.count}
                  </span>
                </div>
              ))}
            </div>
          )}

          {floatingGiftBanner && recentGiftToasts.length === 0 && !isKeyboardOpen && (
            <div className="hiraya-comment-in inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/55 border border-white/15 text-[10.5px] font-semibold text-white max-w-full shrink-0">
              <span>{floatingGiftBanner.giftIcon}</span>
              <span className="truncate">
                {floatingGiftBanner.sender} → {floatingGiftBanner.receiver} (+
                {floatingGiftBanner.diamonds}💎)
              </span>
            </div>
          )}

          {/* Scrollable Chat Feed with Smooth Top Fade Mask */}
          <div
            ref={scrollRef}
            data-live-chat-scroll="true"
            onScroll={handleScroll}
            style={{
              ...(isKeyboardOpen
                ? { maxHeight: `${dockedChatHeightPx}px` }
                : undefined),
              WebkitMaskImage: isKeyboardOpen
                ? 'linear-gradient(to bottom, transparent 0px, rgba(0,0,0,0.55) 8px, #000 18px, #000 100%)'
                : 'linear-gradient(to bottom, transparent 0px, rgba(0,0,0,0.65) 10px, #000 24px, #000 100%)',
              maskImage: isKeyboardOpen
                ? 'linear-gradient(to bottom, transparent 0px, rgba(0,0,0,0.55) 8px, #000 18px, #000 100%)'
                : 'linear-gradient(to bottom, transparent 0px, rgba(0,0,0,0.65) 10px, #000 24px, #000 100%)',
            }}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y pr-1 no-scrollbar transition-[max-height] duration-200 ease-out"
          >
            <div className="min-h-full flex flex-col justify-end gap-1.5 pt-1">
              {messages.length === 0 ? (
                <div className="px-3 py-1.5 min-h-[36px] max-w-[260px] sm:max-w-[290px] rounded-2xl bg-black/32 backdrop-blur-[2px] text-[12px] text-white/95 inline-flex items-center w-fit leading-snug">
                  Welcome to <strong className="ml-1 text-[#7DD3FC]">{room.title}</strong>!
                </div>
              ) : (
                messages.map((msg) => {
                  const member = msg.uid ? memberByUid.get(msg.uid) : undefined;
                  const viewer = msg.uid ? viewerByUid.get(msg.uid) : undefined;
                  const isRoomHost = Boolean(msg.uid && msg.uid === room.hostUid);
                  const isRoomAdmin = Boolean(msg.uid && adminUidSet.has(msg.uid));
                  const level = member?.userLevel ?? viewer?.userLevel;
                  const vip = member?.vipLevel ?? viewer?.vipLevel ?? 0;
                  const famName = (member?.familyName ?? viewer?.familyName ?? '').trim();
                  const roleLabel = (member?.familyRole ?? viewer?.familyRole ?? msg.role ?? '').trim();
                  const famBadge =
                    famName ||
                    (roleLabel && roleLabel !== 'Member' && roleLabel !== 'Viewer'
                      ? roleLabel
                      : '');

                  return (
                    <div
                      key={msg.id}
                      className="flex items-start text-[12px] leading-[1.35]"
                    >
                      <button
                        type="button"
                        onClick={() => msg.uid && onTapChatUser(msg.uid)}
                        className={`inline-flex items-start gap-1.5 px-3 py-1.5 min-h-[36px] rounded-2xl max-w-[260px] sm:max-w-[295px] text-left cursor-pointer backdrop-blur-[2px] ${
                          msg.type === 'gift'
                            ? 'bg-[#2E1058]/55 border border-[#C084FC]/25'
                            : 'bg-black/32'
                        }`}
                      >
                        <div className="min-w-0 leading-[1.35]">
                          {/* Inline Badges & Sender Name */}
                          <span className="inline-flex items-center flex-wrap gap-1 mr-1.5 align-middle">
                            {isRoomHost && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#0D9488] text-[9px] font-extrabold text-white leading-none">
                                <Crown size={8} className="text-[#FDE68A]" />
                                Host
                              </span>
                            )}
                            {!isRoomHost && isRoomAdmin && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#7C3AED] text-[9px] font-extrabold text-[#FFF7D6] leading-none">
                                <ShieldCheck size={8} className="text-[#F4D06F]" />
                                Admin
                              </span>
                            )}
                            {typeof level === 'number' && level > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#F59E0B]/25 border border-[#FBBF24]/45 text-[9px] font-extrabold text-[#FDE68A] tabular-nums leading-none">
                                💎 {level}
                              </span>
                            )}
                            {famBadge && (
                              <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[9px] font-bold text-[#6EE7B7] leading-none">
                                {famBadge}
                              </span>
                            )}
                            {vip > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#F4D06F] text-[9px] font-extrabold text-[#1A0836] tabular-nums leading-none">
                                VIP {vip}
                              </span>
                            )}
                            <span className="font-semibold text-[#7DD3FC]">
                              {msg.name} :
                            </span>
                          </span>
                          <span
                            className={
                              msg.type === 'reaction'
                                ? 'text-sm leading-none'
                                : msg.type === 'join'
                                  ? 'text-[#6EE7B7] font-medium'
                                  : msg.type === 'gift'
                                    ? 'text-[#FDE68A] font-semibold'
                                    : 'text-white/95 font-medium break-words'
                            }
                          >
                            {msg.text}
                          </span>
                        </div>
                      </button>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>
          </div>

          {isScrolledUp && unreadCount > 0 && (
            <button
              type="button"
              onClick={() => scrollToLatest(true)}
              className="absolute bottom-1 left-0 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-[10px] font-bold text-white shadow-lg cursor-pointer"
            >
              <ArrowDown size={10} />
              <span>New ({unreadCount})</span>
            </button>
          )}
        </div>

        {/* Right-Side Column Below Grid: Live Timer + Rotating Music Disc Pill + Full-Height Heart Tap Zone */}
        <div
          className={`flex flex-col items-end shrink-0 self-stretch gap-1.5 overflow-visible ${
            liveTimer || liveMusic ? 'justify-between pt-0.5' : 'justify-end'
          }`}
        >
          {(liveTimer || liveMusic) && (
            <div className="flex flex-col items-end gap-1.5">
              {liveTimer && (
                <LiveCountdownTimerPill
                  timer={liveTimer}
                  canEdit={isHost}
                  compact={isKeyboardOpen}
                  onTapTimer={isHost ? onOpenTimerMenu : undefined}
                  onDismiss={isHost ? onDismissFinishedTimer : undefined}
                />
              )}
              {liveMusic && (
                <LiveMusicDiscPill
                  music={liveMusic}
                  canEdit={isHost}
                  compact={isKeyboardOpen}
                  onTapMusic={isHost ? onTapMusic : undefined}
                />
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onTapHeart}
            aria-label="Tap right side to send heart like"
            className={`relative w-16 sm:w-20 flex-1 shrink-0 flex items-end justify-end cursor-pointer bg-transparent focus:outline-none overflow-visible ${
              isKeyboardOpen ? 'min-h-[48px]' : 'min-h-[96px]'
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-1 h-full overflow-visible"
            >
              {floatingHearts.map((fh) => (
                <span
                  key={fh.id}
                  style={{ '--heart-drift': `${fh.drift}px` } as Record<string, string>}
                  className="hiraya-float-heart pointer-events-none absolute bottom-0 right-2 text-[#C084FC] drop-shadow-[0_0_8px_rgba(192,132,252,0.85)]"
                >
                  <Heart size={fh.size} className="fill-[#A855F7] text-[#F5D0FE]" />
                </span>
              ))}
            </div>
          </button>
        </div>
      </div>

      {toolbarRowNode}
    </div>
  );
});

export const LeaveLiveConfirmationDialog = memo(function LeaveLiveConfirmationDialog({
  open,
  leaving,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  leaving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm Leave Live Room"
      className="fixed inset-0 z-[110] bg-black/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xs rounded-3xl bg-gradient-to-b from-[#21094A] to-[#0B031C] border border-[#C084FC]/55 p-5 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-white">Leave Live Room?</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            className="text-[#C4B5FD] hover:text-white cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
        <p className="text-xs text-[#E9D5FF] leading-relaxed">
          Are you sure you want to leave this live room?
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={leaving}
            onClick={onCancel}
            className="flex-1 h-10 rounded-2xl bg-white/10 hover:bg-white/18 text-xs font-bold text-white cursor-pointer"
          >
            Stay
          </button>
          <button
            type="button"
            disabled={leaving}
            onClick={onConfirm}
            className="flex-1 h-10 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
          >
            {leaving ? 'Leaving...' : 'Leave Room'}
          </button>
        </div>
      </div>
    </div>
  );
});

export const EndLiveConfirmationDialog = memo(function EndLiveConfirmationDialog({
  open,
  ending,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  ending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm End Live"
      className="fixed inset-0 z-[110] bg-black/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xs rounded-3xl bg-gradient-to-b from-[#21094A] to-[#0B031C] border border-[#F43F5E]/55 p-5 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-white">End Live Broadcast?</h3>
          <button
            type="button"
            onClick={onCancel}
            className="text-[#C4B5FD] hover:text-white cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
        <p className="text-xs text-[#E9D5FF] leading-relaxed">
          Ending this LIVE will disconnect all guests and viewers immediately and save your session summary.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={ending}
            onClick={onCancel}
            className="flex-1 h-10 rounded-2xl bg-white/10 hover:bg-white/18 text-xs font-bold text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={ending}
            onClick={onConfirm}
            className="flex-1 h-10 rounded-2xl bg-gradient-to-r from-[#E11D48] to-[#9333EA] text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
          >
            {ending ? 'Ending...' : 'Confirm End'}
          </button>
        </div>
      </div>
    </div>
  );
});

export const PostLiveSummaryModal = memo(function PostLiveSummaryModal({
  summary,
  onDone,
}: {
  summary: PostLiveSummaryData | null;
  onDone: () => void;
}) {
  if (!summary) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Session Summary"
      className="fixed inset-0 z-[95] bg-[#080217]/96 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#22094E] via-[#13052F] to-[#090218] border border-[#F4D06F]/55 p-6 space-y-4 shadow-[0_24px_60px_rgba(124,58,237,0.5)]">
        <div className="text-center space-y-1">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7C3AED]/50 text-[10px] font-bold text-[#F4D06F]">
            <Trophy size={11} />
            LIVE ENDED
          </span>
          <h3 className="text-base font-extrabold text-white truncate">
            {summary.roomTitle}
          </h3>
          <p className="text-[11px] text-[#C4B5FD]">
            Stream Duration: {formatDuration(summary.durationSec)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-center">
          <div className="rounded-2xl bg-black/35 border border-white/10 p-3">
            <Users size={14} className="text-[#E879F9] mx-auto mb-1" />
            <p className="text-sm font-extrabold text-white tabular-nums">
              {summary.peakViewers.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#C4B5FD]">Peak Viewers</p>
          </div>
          <div className="rounded-2xl bg-black/35 border border-white/10 p-3">
            <Sparkles size={14} className="text-[#34D399] mx-auto mb-1" />
            <p className="text-sm font-extrabold text-white tabular-nums">
              {summary.totalViewers.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#C4B5FD]">Total Viewers</p>
          </div>
          <div className="rounded-2xl bg-black/35 border border-white/10 p-3">
            <Heart size={14} className="text-[#F472B6] mx-auto mb-1" />
            <p className="text-sm font-extrabold text-white tabular-nums">
              {summary.hearts.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#C4B5FD]">Hearts Received</p>
          </div>
          <div className="rounded-2xl bg-black/35 border border-white/10 p-3">
            <Gem size={14} className="text-[#F4D06F] mx-auto mb-1" />
            <p className="text-sm font-extrabold text-[#F4D06F] tabular-nums">
              {summary.diamondsEarned.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#C4B5FD]">Beans Earned</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#1A083E]/70 border border-[#C084FC]/30 px-3 py-2 flex items-center justify-between text-xs">
          <span className="text-[#DDD6FE]">New Followers During Stream</span>
          <span className="font-extrabold text-[#34D399] tabular-nums">
            +{summary.newFollowers}
          </span>
        </div>

        <button
          type="button"
          onClick={onDone}
          className="w-full h-11 rounded-2xl bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] text-xs font-extrabold text-white cursor-pointer shadow-[0_8px_24px_rgba(168,85,247,0.45)]"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
});
