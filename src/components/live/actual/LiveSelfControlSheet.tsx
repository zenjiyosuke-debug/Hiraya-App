import { memo, useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  Check,
  Clock,
  Gift,
  Mic,
  MicOff,
  PhoneOff,
  SlidersHorizontal,
  Sparkles,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import {
  MIC_FRAME_PRESETS,
  type MicFramePresetId,
} from './liveOverlaysTypes';
import { AvatarFrameOrnament } from './AvatarFrameOrnament';

interface LiveSelfControlSheetProps {
  open: boolean;
  isHost: boolean;
  isSeatedGuest: boolean;
  isCameraCapable: boolean;
  isMicEnabled: boolean;
  isCameraEnabled: boolean;
  occupiedCount: number;
  maxSeats: number;
  sessionSeconds?: number;
  sessionStartedAtMs?: number;
  selectedFrameId: MicFramePresetId;
  onClose: () => void;
  onToggleMic: () => void;
  onOpenMixer: () => void;
  onToggleCamera: () => void;
  onDisconnectSeatOrLive: () => void;
  onSelectMicFrame: (frameId: MicFramePresetId) => void;
  onOpenSeatAdjust?: () => void;
}

const STREAK_DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

const LiveSelfControlSheetContent = memo(function LiveSelfControlSheetContent({
  isHost,
  isSeatedGuest,
  isCameraCapable,
  isMicEnabled,
  isCameraEnabled,
  occupiedCount,
  maxSeats,
  sessionSeconds = 0,
  sessionStartedAtMs = 0,
  selectedFrameId,
  onClose,
  onToggleMic,
  onOpenMixer,
  onToggleCamera,
  onDisconnectSeatOrLive,
  onSelectMicFrame,
  onOpenSeatAdjust,
}: Omit<LiveSelfControlSheetProps, 'open'>) {
  const [liveMins, setLiveMins] = useState(() =>
    sessionStartedAtMs > 0
      ? Math.max(0, Math.floor((Date.now() - sessionStartedAtMs) / 60000))
      : Math.floor(sessionSeconds / 60)
  );

  useEffect(() => {
    if (!sessionStartedAtMs || sessionStartedAtMs <= 0) {
      setLiveMins(Math.floor(sessionSeconds / 60));
      return;
    }
    const update = () => {
      setLiveMins(Math.max(0, Math.floor((Date.now() - sessionStartedAtMs) / 60000)));
    };
    update();
    const id = window.setInterval(update, 5000);
    return () => window.clearInterval(id);
  }, [sessionStartedAtMs, sessionSeconds]);

  const sessionMins = liveMins;
  const progressPct = Math.min(
    100,
    Math.round((Math.min(15, sessionMins) / 15) * 100)
  );

  const streakDay = useMemo(() => {
    try {
      const todayKey = new Date().toISOString().slice(0, 10);
      const raw = window.localStorage.getItem('hiraya_live_streak_day');
      if (raw) {
        const parsed = JSON.parse(raw) as { date?: string; count?: number };
        if (parsed.date === todayKey && typeof parsed.count === 'number') {
          return Math.max(1, Math.min(7, parsed.count));
        }
        const nextCount = Math.max(
          1,
          Math.min(7, Number(parsed.count ?? 0) + 1)
        );
        window.localStorage.setItem(
          'hiraya_live_streak_day',
          JSON.stringify({ date: todayKey, count: nextCount })
        );
        return nextCount;
      }
      window.localStorage.setItem(
        'hiraya_live_streak_day',
        JSON.stringify({ date: todayKey, count: 1 })
      );
    } catch {
      // Ignore storage error
    }
    return 1;
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mic and Seat Controls"
      className="fixed inset-0 z-[80] bg-black/58 flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hiraya-sheet-in w-full max-w-[540px] rounded-t-3xl bg-white text-[#1E103C] border-t border-[#EDE9FE] shadow-[0_-12px_40px_rgba(30,16,60,0.22)] flex flex-col overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {/* Header */}
        <div className="px-4 pt-3.5 pb-2.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h3 className="text-[14px] font-extrabold text-[#1E103C]">
              {isHost || isSeatedGuest ? 'Connected' : 'Stage Controls'}
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-[#F3EEFF] border border-[#DDD6FE] text-[10.5px] font-bold text-[#6D28D9] tabular-nums">
              {occupiedCount}/{maxSeats} Seats
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {isHost && onOpenSeatAdjust && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSeatAdjust();
                }}
                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] border border-[#DDD6FE] text-[10.5px] font-bold text-[#6D28D9] cursor-pointer"
              >
                <Armchair size={12} />
                <span>Adjust Seats</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close self controls"
              className="w-8 h-8 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* 4 Circular Quick Buttons */}
        <div className="px-4 py-3.5 grid grid-cols-4 gap-2 border-b border-slate-100 bg-white">
          <button
            type="button"
            onClick={onToggleMic}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <span
              className={`w-12 h-12 rounded-full flex items-center justify-center border ${
                isMicEnabled
                  ? 'bg-[#F3EEFF] border-[#C4B5FD] text-[#6D28D9]'
                  : 'bg-rose-50 border-rose-200 text-rose-600'
              }`}
            >
              {isMicEnabled ? <Mic size={20} /> : <MicOff size={20} />}
            </span>
            <span className="text-[11px] font-semibold text-slate-700">
              {isMicEnabled ? 'Mic On' : 'Muted'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMixer();
            }}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <span className="w-12 h-12 rounded-full bg-[#F5F2FA] border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center">
              <SlidersHorizontal size={20} />
            </span>
            <span className="text-[11px] font-semibold text-slate-700">
              Mixer
            </span>
          </button>

          <button
            type="button"
            disabled={!isCameraCapable}
            onClick={onToggleCamera}
            className="flex flex-col items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-transform"
          >
            <span
              className={`w-12 h-12 rounded-full flex items-center justify-center border ${
                !isCameraCapable
                  ? 'bg-slate-50 border-slate-200 text-slate-400'
                  : isCameraEnabled
                    ? 'bg-[#EDE9FE] border-[#A78BFA] text-[#6D28D9]'
                    : 'bg-[#F5F2FA] border-[#DDD6FE] text-slate-600'
              }`}
            >
              {isCameraEnabled ? <Video size={20} /> : <VideoOff size={20} />}
            </span>
            <span className="text-[11px] font-semibold text-slate-700">
              Camera
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onDisconnectSeatOrLive();
            }}
            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <span className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
              <PhoneOff size={19} />
            </span>
            <span className="text-[11px] font-semibold text-rose-600">
              {isHost ? 'End Live' : 'Disconnect'}
            </span>
          </button>
        </div>

        {/* Horizontal Mic / Avatar Frame Selector */}
        <div className="px-4 py-3 space-y-2 border-b border-slate-100 bg-white">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold text-[#1E103C] flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#7C3AED]" />
              <span>Mic frame</span>
            </p>
            <span className="text-[10.5px] font-semibold text-slate-500">
              Visible on your avatar &amp; seat box
            </span>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1 pt-1">
            {MIC_FRAME_PRESETS.map((preset) => {
              const selected = selectedFrameId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectMicFrame(preset.id)}
                  className={`shrink-0 w-[86px] p-2.5 rounded-2xl border flex flex-col items-center gap-2 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#F3EEFF] border-[#7C3AED] ring-1 ring-[#7C3AED]'
                      : 'bg-[#FAF8FE] border-[#EDE9FE] hover:bg-[#F5F2FA]'
                  }`}
                >
                  <div className="relative w-11 h-11 flex items-center justify-center">
                    <AvatarFrameOrnament frameId={preset.id} compact>
                      <span
                        className={`w-9 h-9 rounded-full bg-gradient-to-tr ${preset.previewGradient} p-0.5 flex items-center justify-center`}
                      >
                        <span className="w-full h-full rounded-full bg-white flex items-center justify-center text-[9.5px] font-extrabold text-[#6D28D9]">
                          {preset.id === 'none' ? 'Off' : 'VIP'}
                        </span>
                      </span>
                    </AvatarFrameOrnament>
                    {selected && (
                      <span className="absolute -bottom-0.5 -right-0.5 z-30 w-4 h-4 rounded-full bg-[#7C3AED] text-white flex items-center justify-center shadow-xs">
                        <Check size={9} />
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-[#1E103C] truncate w-full text-center">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Today's Connection Duration / Check-in Streak */}
        <div className="px-4 pt-3 space-y-2.5 bg-white">
          <div className="rounded-2xl bg-gradient-to-r from-[#FAF5FF] via-[#F3EEFF] to-[#FDF4FF] border border-[#EDE9FE] p-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-[#1E103C] flex items-center gap-1.5">
                <Clock size={12} className="text-[#7C3AED]" />
                <span>
                  Today&apos;s connection duration: {sessionMins} mins
                </span>
              </span>
              <span className="text-[#6D28D9] font-extrabold tabular-nums">
                {Math.min(15, sessionMins)}/15m
              </span>
            </div>

            <div className="h-1.5 rounded-full bg-white border border-[#EDE9FE] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="grid grid-cols-7 gap-1 pt-0.5">
              {STREAK_DAYS.map((day) => {
                const completed = day <= streakDay;
                return (
                  <div
                    key={day}
                    className={`py-1.5 rounded-xl border text-center flex flex-col items-center justify-center ${
                      completed
                        ? 'bg-[#7C3AED] border-[#6D28D9] text-white shadow-xs'
                        : 'bg-white border-[#EDE9FE] text-slate-500'
                    }`}
                  >
                    <p className="text-[8.5px] font-bold leading-tight">
                      {day} day{day > 1 ? 's' : ''}
                    </p>
                    <p className="text-[10px] font-extrabold mt-0.5 leading-none">
                      {day === 7 ? (
                        <Gift
                          size={11}
                          className={
                            completed ? 'text-[#FDE047]' : 'text-[#7C3AED]'
                          }
                        />
                      ) : completed ? (
                        '✓'
                      ) : (
                        '★'
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export const LiveSelfControlSheet = memo(function LiveSelfControlSheet(
  props: LiveSelfControlSheetProps
) {
  if (!props.open) return null;
  return <LiveSelfControlSheetContent {...props} />;
});
