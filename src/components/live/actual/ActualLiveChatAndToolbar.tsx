import { memo, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  Gem,
  Gift,
  Heart,
  LogOut,
  Menu,
  Send,
  Smile,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { LiveRoom } from '../../../types/community';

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

interface ActualLiveChatAndToolbarProps {
  room: LiveRoom;
  isHost: boolean;
  isModerator: boolean;
  isSeatedGuest: boolean;
  canQuickJoinPublic: boolean;
  canRequestPrivate: boolean;
  hasPendingSeatRequest: boolean;
  messages: ActualLiveChatItem[];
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
  heartCount: number;
  giftCountBadge: number;
  chatInput: string;
  emojiPickerOpen: boolean;
  quickReactions: readonly string[];
  endingRoom: boolean;
  onChangeChatInput: (val: string) => void;
  onToggleEmojiPicker: () => void;
  onPickQuickEmoji: (emoji: string) => void;
  onSendChat: (e: FormEvent) => void;
  onOpenThreeLineMenu: () => void;
  onOpenGiftDrawer: () => void;
  onTapHeart: () => void;
  onNavigateWallet?: () => void;
  onQuickJoinPublic: () => void;
  onRequestPrivateSeat: () => void;
  onStepDownSeat: () => void;
  onRequestEndLive: () => void;
  onLeaveRoom: () => void;
  onTapChatUser: (uid: string) => void;
}

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.max(0, n));
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const ActualLiveChatAndToolbar = memo(function ActualLiveChatAndToolbar({
  room,
  isHost,
  isModerator,
  isSeatedGuest,
  canQuickJoinPublic,
  canRequestPrivate,
  hasPendingSeatRequest,
  messages,
  recentGiftToasts,
  floatingGiftBanner,
  floatingHearts,
  heartCount,
  giftCountBadge,
  chatInput,
  emojiPickerOpen,
  quickReactions,
  endingRoom,
  onChangeChatInput,
  onToggleEmojiPicker,
  onPickQuickEmoji,
  onSendChat,
  onOpenThreeLineMenu,
  onOpenGiftDrawer,
  onTapHeart,
  onNavigateWallet,
  onQuickJoinPublic,
  onRequestPrivateSeat,
  onStepDownSeat,
  onRequestEndLive,
  onLeaveRoom,
  onTapChatUser,
}: ActualLiveChatAndToolbarProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const prevLenRef = useRef(messages.length);

  const scrollToLatest = (smooth = true) => {
    endRef.current?.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
      block: 'end',
    });
    setIsScrolledUp(false);
    setUnreadCount(0);
  };

  useEffect(() => {
    const prevLen = prevLenRef.current;
    prevLenRef.current = messages.length;
    if (messages.length <= prevLen) return;
    if (isScrolledUp) {
      setUnreadCount((c) => c + (messages.length - prevLen));
    } else {
      endRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    }
  }, [messages.length, isScrolledUp]);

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

  const canEndLive = isHost || isModerator;

  return (
    <div className="relative z-20 shrink-0 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 bg-gradient-to-t from-[#080217]/95 via-[#0F0428]/78 to-transparent space-y-1.5">
      {/* Translucent Rising Comments + Gift Banner Row */}
      <div className="relative flex items-end justify-between gap-2">
        <div className="min-w-0 flex-1 max-w-[78%] space-y-1 relative">
          {recentGiftToasts.length > 0 && (
            <div className="flex flex-col items-start gap-1">
              {recentGiftToasts.map((toast) => (
                <div
                  key={toast.key}
                  className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-[#1C0842]/75 backdrop-blur-md border border-[#C084FC]/35 max-w-full"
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

          {floatingGiftBanner && recentGiftToasts.length === 0 && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-md border border-[#F4D06F]/30 text-[10px] font-semibold text-white max-w-full">
              <span>{floatingGiftBanner.giftIcon}</span>
              <span className="truncate">
                {floatingGiftBanner.sender} → {floatingGiftBanner.receiver} (+
                {floatingGiftBanner.diamonds}💎)
              </span>
            </div>
          )}

          {/* Chat Feed */}
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="max-h-24 sm:max-h-28 overflow-y-auto space-y-1 pr-1 no-scrollbar"
          >
            {messages.length === 0 ? (
              <div className="px-2.5 py-1 rounded-2xl bg-black/35 backdrop-blur-xs text-[10.5px] text-white/90 inline-block">
                Welcome to <strong className="text-[#F4D06F]">{room.title}</strong>!
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className="flex items-start text-[10.5px] leading-tight animate-[fadeIn_160ms_ease-out]"
                >
                  <button
                    type="button"
                    onClick={() => msg.uid && onTapChatUser(msg.uid)}
                    className={`inline-flex items-start gap-1.5 px-2 py-1 rounded-2xl max-w-full text-left cursor-pointer ${
                      msg.type === 'gift'
                        ? 'bg-[#2E1058]/60 backdrop-blur-xs border border-[#C084FC]/35'
                        : 'bg-black/38 backdrop-blur-xs border border-white/10'
                    }`}
                  >
                    <img
                      src={msg.avatar || '/hiraya-emblem.svg'}
                      alt={msg.name}
                      className="w-4 h-4 rounded-full object-cover shrink-0 mt-0.5 border border-white/25"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[#F4D06F] mr-1">
                        {msg.name}
                        {msg.uid === room.hostUid ? ' 👑 Host' : ''}:
                      </span>
                      <span
                        className={
                          msg.type === 'reaction'
                            ? 'text-sm leading-none'
                            : msg.type === 'join'
                            ? 'text-[#34D399]'
                            : msg.type === 'gift'
                            ? 'text-[#FFF7D6] font-semibold'
                            : 'text-white/95 break-words'
                        }
                      >
                        {msg.text}
                      </span>
                    </div>
                  </button>
                </div>
              ))
            )}
            <div ref={endRef} />
          </div>

          {/* New Messages Scroll-to-Latest Pill */}
          {isScrolledUp && unreadCount > 0 && (
            <button
              type="button"
              onClick={() => scrollToLatest(true)}
              className="absolute bottom-1 left-0 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-[10px] font-bold text-white shadow-lg cursor-pointer"
            >
              <ArrowDown size={10} />
              <span>New Messages ({unreadCount})</span>
            </button>
          )}
        </div>

        {/* Floating Hearts Layer anchored above Heart button side */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative w-12 h-24 overflow-visible shrink-0"
        >
          {floatingHearts.map((fh) => (
            <span
              key={fh.id}
              style={{ '--heart-drift': `${fh.drift}px` } as Record<string, string>}
              className="hiraya-float-heart absolute bottom-0 left-1/2 -translate-x-1/2 text-[#C084FC] drop-shadow-[0_0_8px_rgba(192,132,252,0.85)]"
            >
              <Heart size={fh.size} className="fill-[#A855F7] text-[#F5D0FE]" />
            </span>
          ))}
        </div>
      </div>

      {/* Quick Emoji Strip */}
      {emojiPickerOpen && (
        <div className="flex items-center gap-1 bg-black/75 border border-[#C084FC]/45 rounded-full px-2.5 py-1 w-fit">
          {quickReactions.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onPickQuickEmoji(emoji)}
              className="w-6.5 h-6.5 rounded-full hover:bg-white/15 text-sm flex items-center justify-center cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Composer Row + Top Up Shortcut (Strictly zero extra toolbar clutter) */}
      <div className="flex items-center gap-1.5">
        <form
          onSubmit={onSendChat}
          className="flex-1 min-w-0 flex items-center gap-1.5 bg-black/45 backdrop-blur-md border border-white/18 rounded-full pl-3 pr-1.5 h-9"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => onChangeChatInput(e.target.value)}
            maxLength={160}
            placeholder="Say something..."
            className="flex-1 bg-transparent text-[11.5px] text-white placeholder-white/65 focus:outline-none min-w-0"
          />

          {!isHost && isSeatedGuest && (
            <button
              type="button"
              onClick={onStepDownSeat}
              className="px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[9.5px] font-bold text-[#FDA4AF] cursor-pointer shrink-0 whitespace-nowrap"
            >
              Leave Seat
            </button>
          )}

          {!isHost && !isSeatedGuest && canQuickJoinPublic && (
            <button
              type="button"
              onClick={onQuickJoinPublic}
              className="px-2 py-0.5 rounded-full bg-[#7C3AED] text-[9.5px] font-bold text-white cursor-pointer shrink-0 whitespace-nowrap"
            >
              Join Seat
            </button>
          )}

          {!isHost && !isSeatedGuest && canRequestPrivate && (
            <button
              type="button"
              disabled={hasPendingSeatRequest}
              onClick={onRequestPrivateSeat}
              className="px-2 py-0.5 rounded-full bg-[#3B147E] text-[9.5px] font-bold text-[#F4D06F] disabled:opacity-65 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {hasPendingSeatRequest ? 'Pending' : 'Request Seat'}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleEmojiPicker}
            aria-label="Emoji reactions"
            className="w-6.5 h-6.5 rounded-full text-white/80 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <Smile size={15} />
          </button>

          {chatInput.trim() && (
            <button
              type="submit"
              aria-label="Send message"
              className="w-6.5 h-6.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <Send size={11} />
            </button>
          )}
        </form>

        {onNavigateWallet && (
          <button
            type="button"
            onClick={onNavigateWallet}
            title="Top Up Diamonds"
            className="h-9 px-2.5 rounded-full bg-[#1C0842]/90 border border-[#F4D06F]/45 hover:border-[#F4D06F] text-[10px] font-extrabold text-[#F4D06F] inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Gem size={11} className="text-[#38BDF8]" />
            <span>Top Up</span>
          </button>
        )}
      </div>

      {/* BOTTOM BAR WHEN THREE-LINE MENU IS CLOSED:
          ONLY 1) Three-Line Menu, 2) ONE Gift Button, 3) Heart Interaction, 4) End Live (Host/Mod Only) or Leave */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        {/* 1. Three-Line Menu Button */}
        <button
          type="button"
          onClick={onOpenThreeLineMenu}
          aria-label="Open live menu"
          className="h-9 px-3.5 rounded-2xl bg-[#1A083E]/85 hover:bg-[#280D5C] border border-[#C084FC]/45 text-white inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
        >
          <Menu size={16} className="text-[#F5D0FE]" />
          <span className="text-[11px] font-bold">Menu</span>
        </button>

        {/* Right Group: ONE Gift Button + Heart Button + Host/Mod End Live (or Viewer Leave) */}
        <div className="flex items-center gap-2">
          {/* 2. ONE Gift Button */}
          <button
            type="button"
            onClick={onOpenGiftDrawer}
            aria-label="Send Gift"
            className="h-9 px-3 rounded-2xl bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#F59E0B] border border-[#FFF7D6]/45 text-white inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <Gift size={15} />
            <span className="text-[11px] font-extrabold tabular-nums">
              {giftCountBadge > 0 ? `Gift (${giftCountBadge})` : 'Gift'}
            </span>
          </button>

          {/* 3. Heart Interaction Button */}
          <button
            type="button"
            onClick={onTapHeart}
            aria-label="Send Heart"
            className="h-9 px-3 rounded-2xl bg-[#1A083E]/85 hover:bg-[#280D5C] border border-[#C084FC]/45 text-white inline-flex items-center gap-1.5 cursor-pointer active:scale-90 transition-transform"
          >
            <Heart size={15} className="fill-[#A855F7] text-[#F5D0FE]" />
            <span className="text-[11px] font-bold tabular-nums">
              {formatCompactCount(heartCount)}
            </span>
          </button>

          {/* 4. End Live (Host & Authorized Moderators ONLY) OR Leave (Viewers) */}
          {canEndLive ? (
            <button
              type="button"
              disabled={endingRoom}
              onClick={onRequestEndLive}
              className="h-9 px-3 rounded-2xl bg-gradient-to-r from-[#BE123C] to-[#7C3AED] border border-white/25 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <LogOut size={14} />
              <span className="text-[11px] font-extrabold">
                {endingRoom ? 'Ending...' : 'End Live'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLeaveRoom}
              className="h-9 px-3 rounded-2xl bg-black/50 hover:bg-[#3A0C18] border border-white/20 text-[#FDA4AF] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut size={14} />
              <span className="text-[11px] font-bold">Leave</span>
            </button>
          )}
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
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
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
          Ending this Multi-Guest LIVE will disconnect all guests and viewers immediately and save your session summary.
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
      className="fixed inset-0 z-[95] bg-[#080217]/95 backdrop-blur-md flex items-center justify-center p-4"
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
            <p className="text-[10px] text-[#C4B5FD]">Gifts (Diamonds)</p>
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
          Back to Live Studio
        </button>
      </div>
    </div>
  );
});
