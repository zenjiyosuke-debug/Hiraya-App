import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
  Armchair,
  ArrowDown,
  Crown,
  Disc3,
  Gem,
  Gift,
  Heart,
  Menu,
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
  HirayaEvent,
  LiveRoom,
  LiveRoomViewer,
  MemberDirectoryProfile,
  RankingBadgeSummary,
} from '../../../types/community';
import {
  playTimerBassPulse,
  playTimerEndSound,
  subscribePhoneMusicSnapshot,
} from '../../../utils/liveSound';
import { AnimatedStickerArt } from './AnimatedStickerArt';
import { useLiveHeartTapCount } from '../../../utils/liveRoomVolatileStore';
import { useViewportMetrics } from '../../../utils/viewportStabilizer';

export interface ActualLiveChatItem {
  id: string;
  type: 'chat' | 'reaction' | 'join' | 'gift' | 'room_ended';
  uid: string;
  name: string;
  avatar: string;
  role: string;
  text: string;
  stickerId?: string;
  stickerEmoji?: string;
  targetName?: string;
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
  endsAtMs?: number | null;
  pausedRemainingSec?: number | null;
  status: 'running' | 'paused' | 'finished';
}

export interface LiveComposerCommand {
  nonce: number;
  mode: 'replace' | 'append';
  text: string;
  focus?: boolean;
}

function computeLiveTimerRemainingSec(timer: LiveTimerDisplayState, nowMs: number): number {
  if (timer.status === 'finished') return 0;
  if (timer.status === 'paused') {
    return Math.max(0, timer.pausedRemainingSec ?? timer.remainingSec ?? 0);
  }
  if (timer.endsAtMs) {
    return Math.max(0, Math.ceil((timer.endsAtMs - nowMs) / 1000));
  }
  return Math.max(0, timer.remainingSec ?? 0);
}

export const LiveCountdownTimerPill = memo(function LiveCountdownTimerPill({
  timer,
  canEdit = false,
  compact = false,
  isSpeakerMuted = false,
  onTapTimer,
  onDismiss,
  onAutoFinish,
}: {
  timer: LiveTimerDisplayState;
  canEdit?: boolean;
  compact?: boolean;
  isSpeakerMuted?: boolean;
  onTapTimer?: () => void;
  onDismiss?: () => void;
  onAutoFinish?: (timerId: string) => void;
}) {
  const [liveRemainingSec, setLiveRemainingSec] = useState<number>(() =>
    computeLiveTimerRemainingSec(timer, Date.now())
  );
  const lastSoundMarkerRef = useRef<string>('');
  const notifiedFinishIdRef = useRef<string | null>(null);
  const onAutoFinishRef = useRef(onAutoFinish);
  onAutoFinishRef.current = onAutoFinish;

  useEffect(() => {
    setLiveRemainingSec(computeLiveTimerRemainingSec(timer, Date.now()));
    if (timer.status !== 'running' || !timer.endsAtMs) return;

    let lastSec = -1;
    const tick = () => {
      const now = Date.now();
      const nextSec = timer.endsAtMs
        ? Math.max(0, Math.ceil((timer.endsAtMs - now) / 1000))
        : 0;
      if (nextSec !== lastSec) {
        lastSec = nextSec;
        setLiveRemainingSec(nextSec);
      }
      if (timer.endsAtMs && now >= timer.endsAtMs && notifiedFinishIdRef.current !== timer.id) {
        notifiedFinishIdRef.current = timer.id;
        onAutoFinishRef.current?.(timer.id);
      }
    };

    tick();
    const id = window.setInterval(tick, 350);
    return () => window.clearInterval(id);
  }, [timer]);

  const effectiveStatus: LiveTimerDisplayState['status'] =
    timer.status === 'finished' || (timer.status === 'running' && liveRemainingSec <= 0)
      ? 'finished'
      : timer.status;

  useEffect(() => {
    if (isSpeakerMuted) return;
    if (
      effectiveStatus === 'running' &&
      liveRemainingSec >= 1 &&
      liveRemainingSec <= 10
    ) {
      const marker = `${timer.id}:sec:${liveRemainingSec}`;
      if (lastSoundMarkerRef.current !== marker) {
        lastSoundMarkerRef.current = marker;
        playTimerBassPulse(liveRemainingSec);
      }
    } else if (effectiveStatus === 'finished' || liveRemainingSec === 0) {
      const endMarker = `${timer.id}:end`;
      if (lastSoundMarkerRef.current !== endMarker) {
        lastSoundMarkerRef.current = endMarker;
        playTimerEndSound();
      }
    }
  }, [timer.id, effectiveStatus, liveRemainingSec, isSpeakerMuted]);

  const isCritical =
    effectiveStatus === 'running' && liveRemainingSec > 0 && liveRemainingSec <= 10;
  const isFinished = effectiveStatus === 'finished' || liveRemainingSec <= 0;
  const isPaused = effectiveStatus === 'paused';

  return (
    <div
      data-live-timer-pill="true"
      className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-2xl border transition-colors select-none ${
        compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
      } ${
        isFinished
          ? 'bg-[#3D0920]/92 border-[#F4D06F]/85 text-[#FFF7D6] shadow-[0_0_18px_rgba(244,208,111,0.45)]'
          : isCritical
            ? 'bg-[#3E0819]/92 border-[#F43F5E] text-[#FFE4E6] shadow-[0_0_18px_rgba(244,63,94,0.6)]'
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
            {isFinished ? 'TIME UP' : formatDuration(liveRemainingSec)}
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
  updatedAtMs?: number;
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
  const [tickNowMs, setTickNowMs] = useState(() => Date.now());
  const [localPhoneCurrentSec, setLocalPhoneCurrentSec] = useState<number>(
    music.currentTimeSec
  );

  useEffect(() => {
    setLocalPhoneCurrentSec(music.currentTimeSec);
    if (!music.isPlaying || music.source !== 'phone' || music.updatedAtMs) {
      return;
    }
    return subscribePhoneMusicSnapshot((snap) => {
      setLocalPhoneCurrentSec(snap.currentTimeSec);
    });
  }, [music.isPlaying, music.source, music.updatedAtMs, music.currentTimeSec]);

  useEffect(() => {
    if (!music.isPlaying || !music.updatedAtMs || music.durationSec <= 0) return;
    setTickNowMs(Date.now());
    const id = window.setInterval(() => {
      setTickNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [music.isPlaying, music.updatedAtMs, music.durationSec, music.title]);

  const safeDuration = Math.max(0, Number(music.durationSec || 0));
  const rawCurrent = music.updatedAtMs
    ? Number(music.currentTimeSec || 0) +
      (music.isPlaying ? Math.max(0, (tickNowMs - music.updatedAtMs) / 1000) : 0)
    : Number(localPhoneCurrentSec || 0);
  const safeCurrent =
    safeDuration > 0
      ? Math.max(0, Math.min(safeDuration, rawCurrent))
      : Math.max(0, rawCurrent);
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
  isSpeakerMuted?: boolean;
  messages: ActualLiveChatItem[];
  members?: MemberDirectoryProfile[];
  viewers?: LiveRoomViewer[];
  rankingBadgesByUid?: Record<string, RankingBadgeSummary[]>;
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
  heartBurstNonce?: number;
  giftCountBadge: number;
  liveTimer?: LiveTimerDisplayState | null;
  liveMusic?: LiveMusicDisplayState | null;
  composerCommand?: LiveComposerCommand | null;
  isMicEnabled?: boolean;
  emojiPickerOpen: boolean;
  quickReactions: readonly string[];
  events?: HirayaEvent[];
  onTapEventBanner?: (event: HirayaEvent, activeImageIdx: number) => void;
  onChatInputFocus?: () => void;
  onChatInputBlur?: () => void;
  onToggleEmojiPicker: () => void;
  onSendChatText: (text: string) => void;
  onOpenThreeLineMenu: () => void;
  onOpenSelfControl?: () => void;
  onOpenGuestsSheet?: () => void;
  onOpenSeatAdjust?: () => void;
  onOpenPkModal?: () => void;
  onJoinOpenSeat?: () => void;
  onOpenTimerMenu?: () => void;
  onDismissFinishedTimer?: () => void;
  onAutoFinishTimer?: (timerId: string) => void;
  onTapMusic?: () => void;
  onOpenGiftDrawer: () => void;
  onTapHeart: () => void;
  onRequestPrivateSeat: () => void;
  onStepDownSeat: () => void;
  onTapChatUser: (uid: string) => void;
}

interface EventBannerSlide {
  event: HirayaEvent;
  imageUrl: string;
  eventImageIdx: number;
}

const LiveEventMiniSlideshowBanner = memo(function LiveEventMiniSlideshowBanner({
  events = [],
  onTapBanner,
}: {
  events?: HirayaEvent[];
  onTapBanner?: (event: HirayaEvent, activeImageIdx: number) => void;
}) {
  const slides = useMemo<EventBannerSlide[]>(() => {
    const out: EventBannerSlide[] = [];
    for (const ev of events) {
      if (ev.active === false) continue;
      const imgs = Array.from(
        new Set(
          [...(ev.bannerUrls ?? []), ...(ev.bannerUrl ? [ev.bannerUrl] : [])]
            .map((u) => u.trim())
            .filter(Boolean)
        )
      );
      if (imgs.length > 0) {
        imgs.forEach((imageUrl, idx) => {
          out.push({ event: ev, imageUrl, eventImageIdx: idx });
        });
      }
    }
    return out;
  }, [events]);

  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [slides.length]);

  if (slides.length === 0) return null;

  const safeIdx = slideIdx % slides.length;
  const current = slides[safeIdx];

  return (
    <button
      type="button"
      data-live-event-banner="true"
      onClick={(e) => {
        e.stopPropagation();
        onTapBanner?.(current.event, current.eventImageIdx);
      }}
      aria-label={`Event: ${current.event.title}`}
      className="pointer-events-auto relative w-[74px] h-[46px] sm:w-[82px] sm:h-[50px] rounded-xl overflow-hidden border-0 outline-none bg-[#160736]/75 shadow-[0_6px_16px_rgba(6,2,18,0.48)] cursor-pointer active:scale-95 transition-transform duration-100 shrink-0 group"
    >
      {slides.map((slide, idx) => (
        <img
          key={`${slide.event.id}-${idx}-${slide.imageUrl.slice(-18)}`}
          src={slide.imageUrl}
          alt={slide.event.title}
          loading="lazy"
          decoding="async"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            idx === safeIdx ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
      <div className="pointer-events-none absolute inset-x-1 bottom-0.5 flex flex-col items-start">
        <span className="text-[8.5px] font-extrabold text-[#FFF7D6] truncate w-full text-left leading-tight drop-shadow">
          {current.event.title}
        </span>
        {slides.length > 1 && (
          <div className="flex items-center gap-0.5 mt-0.5">
            {slides.slice(0, 6).map((_, idx) => (
              <span
                key={idx}
                className={`h-1 rounded-full transition-[width,background-color] duration-200 ${
                  idx === safeIdx % Math.min(6, slides.length)
                    ? 'w-2.5 bg-[#F4D06F]'
                    : 'w-1 bg-white/55'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </button>
  );
});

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

const LiveFloatingHeartsLayer = memo(function LiveFloatingHeartsLayer({
  burstNonce = 0,
}: {
  burstNonce?: number;
}) {
  const volatileTapCount = useLiveHeartTapCount();
  const effectiveNonce = Math.max(burstNonce, volatileTapCount);
  const [hearts, setHearts] = useState<
    Array<{ id: string; drift: number; size: number }>
  >([]);
  const prevNonceRef = useRef(effectiveNonce);

  useEffect(() => {
    if (effectiveNonce <= prevNonceRef.current) {
      prevNonceRef.current = effectiveNonce;
      return;
    }
    prevNonceRef.current = effectiveNonce;
    const id = `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const drift = Math.round((Math.random() - 0.5) * 34);
    const size = 20 + Math.floor(Math.random() * 10);
    setHearts((prev) => [...prev.slice(-12), { id, drift, size }]);
    const tid = window.setTimeout(() => {
      setHearts((prev) => prev.filter((item) => item.id !== id));
    }, 1500);
    return () => {
      window.clearTimeout(tid);
    };
  }, [effectiveNonce]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-1 h-full overflow-visible"
    >
      {hearts.map((fh) => (
        <span
          key={fh.id}
          style={{ '--heart-drift': `${fh.drift}px` } as Record<string, string>}
          className="hiraya-float-heart pointer-events-none absolute bottom-0 right-2 text-[#C084FC]"
        >
          <Heart size={fh.size} className="fill-[#A855F7] text-[#F5D0FE]" />
        </span>
      ))}
    </div>
  );
});

const LiveChatMessageRow = memo(function LiveChatMessageRow({
  msg,
  isRoomHost,
  isRoomAdmin,
  level,
  vip,
  famBadge,
  topRankBadge,
  onTapChatUser,
}: {
  msg: ActualLiveChatItem;
  isRoomHost: boolean;
  isRoomAdmin: boolean;
  level?: number;
  vip: number;
  famBadge: string;
  topRankBadge?: RankingBadgeSummary;
  onTapChatUser: (uid: string) => void;
}) {
  return (
    <div className="flex items-start text-[12.5px] leading-[1.38]">
      <button
        type="button"
        onClick={() => msg.uid && onTapChatUser(msg.uid)}
        className={`inline-flex items-start gap-1 max-w-[300px] sm:max-w-[340px] text-left cursor-pointer border-0 overflow-hidden ${
          msg.type === 'gift'
            ? 'pl-2.5 pr-4 py-1 rounded-xl bg-gradient-to-r from-[#1A073B]/62 via-[#1A073B]/34 to-transparent hover:from-[#240B4F]/72'
            : 'pl-2.5 pr-4 py-1 rounded-xl bg-gradient-to-r from-[#0B0420]/48 via-[#0E0528]/26 to-transparent hover:from-[#16083B]/58'
        }`}
      >
        <div className="min-w-0 leading-[1.38] [text-shadow:0_1px_2px_rgba(6,2,18,0.88)]">
          {/* Inline Badges & Sender Name */}
          <span className="inline-flex items-center flex-wrap gap-1 mr-1.5 align-middle">
            {isRoomHost && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#0D9488] text-[9px] font-extrabold text-white leading-none shadow-sm">
                <Crown size={8.5} className="text-[#FDE68A]" />
                Host
              </span>
            )}
            {!isRoomHost && isRoomAdmin && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full bg-[#7C3AED] text-[9px] font-extrabold text-[#FFF7D6] leading-none shadow-sm">
                <ShieldCheck size={8.5} className="text-[#F4D06F]" />
                Admin
              </span>
            )}
            {topRankBadge && (
              <span
                title={topRankBadge.label}
                className={`inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full text-[9px] font-extrabold leading-none shadow-sm ${
                  topRankBadge.rank === 1
                    ? 'bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#3B0764]'
                    : topRankBadge.rank === 2
                      ? 'bg-gradient-to-r from-[#F8FAFC] to-[#CBD5E1] text-[#0F172A]'
                      : 'bg-gradient-to-r from-[#FED7AA] to-[#FB923C] text-[#431407]'
                }`}
              >
                <Trophy size={8} />
                {`#${topRankBadge.rank} ${
                  topRankBadge.period === 'hourly'
                    ? 'Hr'
                    : topRankBadge.period === 'daily'
                      ? 'Day'
                      : 'Wk'
                }`}
              </span>
            )}
            {typeof level === 'number' && level > 0 && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full bg-[#240E52]/75 text-[9px] font-extrabold text-[#FDE68A] tabular-nums leading-none">
                💎 {level}
              </span>
            )}
            {famBadge && (
              <span className="px-1.5 py-[2px] rounded-full bg-[#4C1D95]/65 text-[9px] font-bold text-[#E9D5FF] leading-none">
                {famBadge}
              </span>
            )}
            {vip > 0 && (
              <span className="px-1.5 py-[2px] rounded-full bg-gradient-to-r from-[#F59E0B] to-[#F4D06F] text-[9px] font-extrabold text-[#1A0836] tabular-nums leading-none">
                VIP {vip}
              </span>
            )}
            <span
              className={
                msg.type === 'gift'
                  ? 'font-bold text-[#FDE68A]'
                  : 'font-semibold text-[#C4B5FD]'
              }
            >
              {msg.type === 'join' ? msg.name : `${msg.name} :`}
            </span>
          </span>
          {msg.type === 'reaction' && msg.stickerEmoji ? (
            <>
              {msg.targetName && msg.targetName !== msg.name && (
                <span className="font-semibold text-[#DDD6FE]">
                  @{msg.targetName}
                </span>
              )}
              <span className="block mt-1">
                <AnimatedStickerArt
                  stickerId={msg.stickerId}
                  emoji={msg.stickerEmoji}
                  animate={false}
                  className="w-7 h-7"
                />
              </span>
            </>
          ) : (
            <span
              className={
                msg.type === 'reaction'
                  ? 'text-[18px] leading-none align-middle'
                  : msg.type === 'join'
                    ? 'text-[#DDD3F3]/90 font-medium'
                    : msg.type === 'gift'
                      ? 'text-[#FEF08A] font-semibold'
                      : 'text-white font-medium break-words'
              }
            >
              {msg.text}
            </span>
          )}
        </div>
      </button>
    </div>
  );
});

const LiveChatComposer = memo(function LiveChatComposer({
  isHost,
  isKeyboardOpen,
  giftCountBadge,
  composerCommand = null,
  onSendChatText,
  onAfterSend,
  onChatInputFocus,
  onChatInputBlur,
  onToggleEmojiPicker,
  onOpenThreeLineMenu,
  onOpenSeatAdjust,
  onOpenPkModal,
  onOpenGiftDrawer,
}: {
  isHost: boolean;
  isKeyboardOpen: boolean;
  giftCountBadge: number;
  composerCommand?: LiveComposerCommand | null;
  onSendChatText: (text: string) => void;
  onAfterSend: () => void;
  onChatInputFocus?: () => void;
  onChatInputBlur?: () => void;
  onToggleEmojiPicker: () => void;
  onOpenThreeLineMenu: () => void;
  onOpenSeatAdjust?: () => void;
  onOpenPkModal?: () => void;
  onOpenGiftDrawer: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastCommandNonceRef = useRef(0);

  useEffect(() => {
    if (!composerCommand || composerCommand.nonce === lastCommandNonceRef.current) {
      return;
    }
    lastCommandNonceRef.current = composerCommand.nonce;
    if (composerCommand.mode === 'replace') {
      setDraft(composerCommand.text);
    } else {
      setDraft((prev) => `${prev}${composerCommand.text}`);
    }
    if (composerCommand.focus !== false) {
      flushSync(() => {
        setComposeOpen(true);
      });
      inputRef.current?.focus();
    }
  }, [composerCommand]);

  const handleOpenComposer = () => {
    flushSync(() => {
      setComposeOpen(true);
    });
    inputRef.current?.focus();
  };

  const submitDraft = () => {
    const clean = draft.trim();
    if (!clean) return;
    setDraft('');
    setComposeOpen(false);
    inputRef.current?.blur();
    onAfterSend();
    onSendChatText(clean);
  };

  const showExpandedComposer =
    composeOpen || isKeyboardOpen || draft.trim().length > 0;

  return (
    <div className="space-y-1.5 shrink-0">
      {showExpandedComposer ? (
        <div className="flex items-center gap-1.5">
          <div className="flex-1 min-w-0 flex items-center gap-1.5 bg-[#1B0840]/95 border border-[#C084FC]/45 rounded-full pl-3.5 pr-1.5 h-10 shadow-[0_4px_16px_rgba(9,2,24,0.6)]">
            <input
              ref={inputRef}
              type="search"
              inputMode="text"
              enterKeyHint="send"
              name="hiraya_live_comment"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="sentences"
              spellCheck={false}
              aria-autocomplete="none"
              data-lpignore="true"
              data-1p-ignore="true"
              data-bwignore="true"
              data-form-type="other"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submitDraft();
                }
              }}
              onFocus={onChatInputFocus}
              onBlur={() => {
                onChatInputBlur?.();
                if (!draft.trim()) {
                  setComposeOpen(false);
                }
              }}
              maxLength={160}
              placeholder="Say Hi..."
              className="flex-1 bg-transparent text-xs text-white placeholder-[#E9D5FF]/65 focus:outline-none min-w-0 appearance-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden [&::-webkit-search-results-button]:hidden [&::-webkit-search-results-decoration]:hidden"
            />

            {draft.trim() && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={submitDraft}
                aria-label="Send comment"
                className="w-7 h-7 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] border border-[#F4D06F]/45 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Send size={12} />
              </button>
            )}
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleEmojiPicker}
            aria-label="Stickers"
            className="w-9.5 h-9.5 rounded-full bg-[#1C0945]/82 border border-[#C084FC]/35 text-[#EDE9FE] flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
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
            className="w-9.5 h-9.5 rounded-full bg-[#1C0945]/82 border border-[#C084FC]/35 text-[#E9D5FF] flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        /* Unified Flush Bottom Toolbar Across ALL Live Modes */
        <div className="flex items-center justify-between gap-1.5">
          {/* Left: [Say Hi... Pill] [Stickers Smiley] [3-Line Menu] */}
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleOpenComposer}
              aria-label="Say Hi"
              className="h-9 px-3.5 rounded-full bg-black/32 hover:bg-black/48 border border-white/14 text-white/80 text-xs font-medium flex items-center justify-start min-w-[92px] max-w-[140px] flex-1 cursor-pointer active:scale-[0.98] truncate"
            >
              Say Hi...
            </button>

            <button
              type="button"
              data-sticker-origin="true"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onToggleEmojiPicker}
              aria-label="Open Stickers"
              className="w-9 h-9 rounded-full bg-black/32 hover:bg-black/48 border border-white/14 text-white/90 flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
            >
              <Smile size={17} />
            </button>

            <button
              type="button"
              onClick={onOpenThreeLineMenu}
              aria-label="Open live menu"
              className="w-9 h-9 rounded-full bg-black/32 hover:bg-black/48 border border-white/14 text-white/90 flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
            >
              <Menu size={17} />
            </button>
          </div>

          {/* Right: [Host Seat Adjust] [Host PK] [Gift Box] */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isHost && onOpenSeatAdjust && (
              <button
                type="button"
                onClick={onOpenSeatAdjust}
                aria-label="Adjust Seat Slots"
                title="Adjust Seat Slots"
                className="w-9 h-9 rounded-full bg-black/32 hover:bg-black/48 border border-white/14 text-[#D8B4FE] flex items-center justify-center cursor-pointer active:scale-95"
              >
                <Armchair size={16} />
              </button>
            )}

            {isHost && onOpenPkModal && (
              <button
                type="button"
                onClick={onOpenPkModal}
                aria-label="Start PK Battle"
                title="PK Battle"
                className="w-9 h-9 rounded-full bg-black/32 hover:bg-black/48 border border-white/14 flex items-center justify-center cursor-pointer active:scale-95"
              >
                <span className="text-[12.5px] font-black italic tracking-tight bg-gradient-to-r from-[#FEF08A] via-[#F4D06F] to-[#D8B4FE] bg-clip-text text-transparent">
                  PK
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenGiftDrawer}
              aria-label="Send Gift"
              className="relative w-9.5 h-9.5 rounded-full bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#EC4899] border border-[#F4D06F]/65 text-[#FFF7D6] flex items-center justify-center cursor-pointer active:scale-95 shadow-[0_3px_12px_rgba(124,58,237,0.4)]"
            >
              <Gift size={17} />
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
});

export const ActualLiveChatAndToolbar = memo(function ActualLiveChatAndToolbar({
  room,
  isHost,
  isSeatedGuest: _isSeatedGuest,
  vvKeyboardInsetPx: _vvKeyboardInsetPx = 0,
  vvHeightPx = 0,
  isKeyboardOpen = false,
  isSpeakerMuted = false,
  messages,
  members = [],
  viewers = [],
  rankingBadgesByUid,
  recentGiftToasts,
  floatingGiftBanner,
  heartBurstNonce = 0,
  giftCountBadge,
  liveTimer = null,
  liveMusic = null,
  events = [],
  onTapEventBanner,
  composerCommand = null,
  onChatInputFocus,
  onChatInputBlur,
  onToggleEmojiPicker,
  onSendChatText,
  onOpenThreeLineMenu,
  onOpenSeatAdjust,
  onOpenPkModal,
  onOpenTimerMenu,
  onDismissFinishedTimer,
  onAutoFinishTimer,
  onTapMusic,
  onOpenGiftDrawer,
  onTapHeart,
  onTapChatUser,
}: ActualLiveChatAndToolbarProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const justSentRef = useRef(false);
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const viewportMetrics = useViewportMetrics();
  const effectiveKeyboardInset =
    _vvKeyboardInsetPx > 0 ? _vvKeyboardInsetPx : viewportMetrics.keyboardInsetPx;
  const effectiveOverlayInset =
    _vvKeyboardInsetPx > 0 ? _vvKeyboardInsetPx : viewportMetrics.overlayBottomInsetPx;
  const effectiveKeyboardOpen = isKeyboardOpen || viewportMetrics.isKeyboardOpen;
  const effectiveVisibleHeight =
    vvHeightPx > 0
      ? vvHeightPx
      : viewportMetrics.visualHeightPx > 0
        ? viewportMetrics.visualHeightPx
        : Math.max(240, viewportMetrics.stableHeightPx - effectiveKeyboardInset);

  const prevLenRef = useRef(messages.length);
  const prevKeyboardOpenRef = useRef(effectiveKeyboardOpen);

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

  const scrollToLatest = useCallback((smooth = false) => {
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
  }, []);

  useEffect(() => {
    const prevLen = prevLenRef.current;
    prevLenRef.current = messages.length;
    if (messages.length <= prevLen) return;
    if (justSentRef.current || !isScrolledUp) {
      justSentRef.current = false;
      const rafId = window.requestAnimationFrame(() => scrollToLatest(false));
      return () => {
        window.cancelAnimationFrame(rafId);
      };
    }
    setUnreadCount((c) => c + (messages.length - prevLen));
  }, [messages.length, isScrolledUp, scrollToLatest]);

  useEffect(() => {
    const wasOpen = prevKeyboardOpenRef.current;
    prevKeyboardOpenRef.current = effectiveKeyboardOpen;
    if (wasOpen === effectiveKeyboardOpen) return;
    if (justSentRef.current || !isScrolledUp) {
      justSentRef.current = false;
      const rafId = window.requestAnimationFrame(() => scrollToLatest(false));
      const settleId = window.setTimeout(() => scrollToLatest(false), 220);
      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(settleId);
      };
    }
  }, [effectiveKeyboardOpen, isScrolledUp, scrollToLatest]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const away = distanceFromBottom > 28;
    setIsScrolledUp((prev) => (prev === away ? prev : away));
    if (!away) {
      setUnreadCount((prev) => (prev === 0 ? prev : 0));
    }
  }, []);

  const handleAfterSend = useCallback(() => {
    justSentRef.current = true;
    setIsScrolledUp(false);
    setUnreadCount(0);
    window.requestAnimationFrame(() => scrollToLatest(false));
  }, [scrollToLatest]);

  const availableBelowHeaderPx =
    effectiveVisibleHeight > 0 ? Math.max(108, effectiveVisibleHeight - 64) : 180;
  const dockedChatHeightPx =
    effectiveVisibleHeight > 0
      ? Math.max(
          64,
          Math.min(
            90,
            Math.round(effectiveVisibleHeight * 0.25),
            availableBelowHeaderPx - 48
          )
        )
      : 78;

  return (
    <div
      style={
        effectiveKeyboardOpen
          ? {
              maxHeight: `${availableBelowHeaderPx}px`,
              transform:
                effectiveOverlayInset > 0
                  ? `translate3d(0, -${effectiveOverlayInset}px, 0)`
                  : undefined,
            }
          : undefined
      }
      className={
        effectiveKeyboardOpen
          ? 'absolute inset-x-0 bottom-0 z-[35] flex flex-col justify-end px-2 pb-2 pt-2 rounded-t-2xl bg-gradient-to-t from-[#090218]/92 via-[#0E0426]/68 to-transparent gap-1.5 will-change-transform'
          : 'relative z-30 flex-1 min-h-0 flex flex-col justify-end px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-0 bg-gradient-to-t from-[#090218]/65 via-[#0C0422]/26 to-transparent gap-1.5'
      }
    >
      <div
        onClick={(e) => {
          if (isHost) return;
          const target = e.target as HTMLElement | null;
          if (
            target?.closest(
              'button, a, input, select, textarea, form, [data-live-timer-pill="true"], [data-live-music-pill="true"], [data-live-event-banner="true"]'
            )
          ) {
            return;
          }
          onTapHeart();
        }}
        style={
          effectiveKeyboardOpen
            ? {
                height: `${dockedChatHeightPx}px`,
                maxHeight: `${dockedChatHeightPx}px`,
              }
            : undefined
        }
        className={
          effectiveKeyboardOpen
            ? 'relative flex-none min-h-0 flex items-stretch justify-between gap-2 overflow-visible'
            : 'relative flex-1 min-h-0 flex items-stretch justify-between gap-2 overflow-visible'
        }
      >
        <div className="min-w-0 flex-1 self-stretch min-h-0 max-w-[80%] sm:max-w-[74%] flex flex-col justify-end space-y-1 relative overflow-hidden">
          {recentGiftToasts.length > 0 && !effectiveKeyboardOpen && (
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

          {floatingGiftBanner && recentGiftToasts.length === 0 && !effectiveKeyboardOpen && (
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
              ...(effectiveKeyboardOpen
                ? { maxHeight: `${dockedChatHeightPx}px` }
                : undefined),
              WebkitMaskImage: effectiveKeyboardOpen
                ? 'linear-gradient(to bottom, transparent 0px, rgba(0,0,0,0.55) 8px, #000 18px, #000 100%)'
                : 'linear-gradient(to bottom, transparent 0px, rgba(0,0,0,0.65) 10px, #000 24px, #000 100%)',
              maskImage: effectiveKeyboardOpen
                ? 'linear-gradient(to bottom, transparent 0px, rgba(0,0,0,0.55) 8px, #000 18px, #000 100%)'
                : 'linear-gradient(to bottom, transparent 0px, rgba(0,0,0,0.65) 10px, #000 24px, #000 100%)',
            }}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y pr-1 no-scrollbar [contain:layout_style]"
          >
            <div className="min-h-full flex flex-col justify-end gap-1.5 pt-1">
              {(room.setupConfig?.announcement ||
                (room.setupConfig?.hashtags && room.setupConfig.hashtags.length > 0)) && (
                <div className="pl-2.5 pr-4 py-1.5 rounded-xl bg-gradient-to-r from-[#2D0E5E]/78 via-[#1D0942]/58 to-transparent border-l-2 border-[#22D3EE]/85 max-w-[300px] sm:max-w-[340px] space-y-1">
                  {room.setupConfig.announcement && (
                    <p className="text-[11.5px] font-medium text-[#F5F3FF] leading-snug [text-shadow:0_1px_3px_rgba(6,2,18,0.9)]">
                      <span className="font-extrabold text-[#67E8F9] mr-1">Notice:</span>
                      {room.setupConfig.announcement}
                    </p>
                  )}
                  {room.setupConfig.hashtags && room.setupConfig.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {room.setupConfig.hashtags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-semibold text-[#FDE68A]"
                        >
                          {tag.startsWith('#') ? tag : `#${tag}`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {messages.length === 0 ? (
                <div className="px-1 py-0.5 max-w-[295px] sm:max-w-[335px] text-[12.5px] text-white/95 [text-shadow:0_1px_4px_rgba(6,2,18,0.92)] inline-flex items-center w-fit leading-[1.38]">
                  Welcome to <strong className="ml-1 text-[#FDE68A]">{room.title}</strong>!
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

                  const topRankBadge = msg.uid
                    ? rankingBadgesByUid?.[msg.uid]?.[0]
                    : undefined;

                  return (
                    <LiveChatMessageRow
                      key={msg.id}
                      msg={msg}
                      isRoomHost={isRoomHost}
                      isRoomAdmin={isRoomAdmin}
                      level={level}
                      vip={vip}
                      famBadge={famBadge}
                      topRankBadge={topRankBadge}
                      onTapChatUser={onTapChatUser}
                    />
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

        {/* Right-Side Column Below Grid: Live Timer + Rotating Music Disc Pill + Heart Tap Zone + Mini Event Slideshow Banner right above Gift icon */}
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
                  compact={effectiveKeyboardOpen}
                  isSpeakerMuted={isSpeakerMuted}
                  onTapTimer={isHost ? onOpenTimerMenu : undefined}
                  onDismiss={isHost ? onDismissFinishedTimer : undefined}
                  onAutoFinish={onAutoFinishTimer}
                />
              )}
              {liveMusic && (
                <LiveMusicDiscPill
                  music={liveMusic}
                  canEdit={isHost}
                  compact={effectiveKeyboardOpen}
                  onTapMusic={isHost ? onTapMusic : undefined}
                />
              )}
            </div>
          )}

          <button
            type="button"
            disabled={isHost}
            onClick={() => {
              if (!isHost) onTapHeart();
            }}
            aria-label={isHost ? 'Viewer likes area' : 'Tap right side to send heart like'}
            className={`relative w-16 sm:w-20 flex-1 shrink-0 flex items-end justify-end bg-transparent focus:outline-none overflow-visible ${
              isHost ? 'cursor-default' : 'cursor-pointer'
            } ${effectiveKeyboardOpen ? 'min-h-[36px]' : 'min-h-[60px]'}`}
          >
            <LiveFloatingHeartsLayer burstNonce={heartBurstNonce} />
          </button>

          {!effectiveKeyboardOpen && (
            <LiveEventMiniSlideshowBanner
              events={events}
              onTapBanner={onTapEventBanner}
            />
          )}
        </div>
      </div>

      <LiveChatComposer
        isHost={isHost}
        isKeyboardOpen={effectiveKeyboardOpen}
        giftCountBadge={giftCountBadge}
        composerCommand={composerCommand}
        onSendChatText={onSendChatText}
        onAfterSend={handleAfterSend}
        onChatInputFocus={onChatInputFocus}
        onChatInputBlur={onChatInputBlur}
        onToggleEmojiPicker={onToggleEmojiPicker}
        onOpenThreeLineMenu={onOpenThreeLineMenu}
        onOpenSeatAdjust={onOpenSeatAdjust}
        onOpenPkModal={onOpenPkModal}
        onOpenGiftDrawer={onOpenGiftDrawer}
      />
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
      className="fixed inset-0 z-[110] bg-black/65 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xs rounded-3xl bg-[#221E32] text-[#F8FAFC] border border-white/10 p-5 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-white">Leave Live Room?</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
        <p className="text-xs text-[#B8B2CC] leading-relaxed">
          Are you sure you want to leave this live room?
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={leaving}
            onClick={onCancel}
            className="flex-1 h-10 rounded-2xl bg-[#191627] hover:bg-white/10 border border-white/10 text-xs font-bold text-[#E2DFF0] cursor-pointer"
          >
            Stay
          </button>
          <button
            type="button"
            disabled={leaving}
            onClick={onConfirm}
            className="flex-1 h-10 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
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
      className="fixed inset-0 z-[110] bg-black/65 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xs rounded-3xl bg-[#221E32] text-[#F8FAFC] border border-white/10 p-5 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-white">End Live Broadcast?</h3>
          <button
            type="button"
            onClick={onCancel}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
        <p className="text-xs text-[#B8B2CC] leading-relaxed">
          Ending this LIVE will disconnect all guests and viewers immediately and save your session summary.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={ending}
            onClick={onCancel}
            className="flex-1 h-10 rounded-2xl bg-[#191627] hover:bg-white/10 border border-white/10 text-xs font-bold text-[#E2DFF0] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={ending}
            onClick={onConfirm}
            className="flex-1 h-10 rounded-2xl bg-gradient-to-r from-rose-500 to-[#7C3AED] text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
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
      className="fixed inset-0 z-[95] bg-[#161423]/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#221E32] text-[#F8FAFC] border border-white/10 p-6 space-y-4 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <div className="text-center space-y-1">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#C084FC]/30 text-[10px] font-extrabold text-[#E9D5FF]">
            <Trophy size={11} />
            LIVE ENDED
          </span>
          <h3 className="text-base font-extrabold text-white truncate">
            {summary.roomTitle}
          </h3>
          <p className="text-[11px] text-[#9B95B0] font-semibold">
            Stream Duration: {formatDuration(summary.durationSec)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-center">
          <div className="rounded-2xl bg-[#191627] border border-white/10 p-3">
            <Users size={14} className="text-[#C084FC] mx-auto mb-1" />
            <p className="text-sm font-extrabold text-white tabular-nums">
              {summary.peakViewers.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#9B95B0] font-semibold">Peak Viewers</p>
          </div>
          <div className="rounded-2xl bg-[#191627] border border-white/10 p-3">
            <Sparkles size={14} className="text-emerald-400 mx-auto mb-1" />
            <p className="text-sm font-extrabold text-white tabular-nums">
              {summary.totalViewers.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#9B95B0] font-semibold">Total Viewers</p>
          </div>
          <div className="rounded-2xl bg-[#191627] border border-white/10 p-3">
            <Heart size={14} className="text-rose-400 mx-auto mb-1" />
            <p className="text-sm font-extrabold text-white tabular-nums">
              {summary.hearts.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#9B95B0] font-semibold">Hearts Received</p>
          </div>
          <div className="rounded-2xl bg-[#191627] border border-white/10 p-3">
            <Gem size={14} className="text-amber-400 mx-auto mb-1" />
            <p className="text-sm font-extrabold text-[#C084FC] tabular-nums">
              {summary.diamondsEarned.toLocaleString()}
            </p>
            <p className="text-[10px] text-[#9B95B0] font-semibold">Beans Earned</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#7C3AED]/20 border border-[#C084FC]/30 px-3 py-2.5 flex items-center justify-between text-xs">
          <span className="text-white font-semibold">New Followers During Stream</span>
          <span className="font-extrabold text-emerald-400 tabular-nums">
            +{summary.newFollowers}
          </span>
        </div>

        <button
          type="button"
          onClick={onDone}
          className="w-full h-11 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white cursor-pointer shadow-[0_8px_24px_rgba(124,58,237,0.3)]"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
});
