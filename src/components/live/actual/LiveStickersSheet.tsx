import { memo, useMemo, useState } from 'react';
import { Crown, Flame, Heart, Smile, Sparkles, X } from 'lucide-react';
import { AnimatedStickerArt } from './AnimatedStickerArt';
import { LIVE_STICKER_ITEMS, type LiveStickerItem } from './liveOverlaysTypes';

export interface LiveStickerTarget {
  uid: string;
  displayName: string;
  avatarUrl?: string;
  isHost?: boolean;
  seatNumber?: number;
}

interface LiveStickersSheetProps {
  open: boolean;
  targets?: LiveStickerTarget[];
  defaultTargetUid?: string;
  onClose: () => void;
  onPickSticker: (
    sticker: LiveStickerItem,
    targetUid?: string,
    targetName?: string
  ) => void;
}

const STICKER_TABS = [
  { id: 'reactions', label: 'Reactions', icon: Smile },
  { id: 'cute', label: 'Cute & Love', icon: Heart },
  { id: 'party', label: 'Party & VIP', icon: Sparkles },
  { id: 'moods', label: 'Moods', icon: Flame },
] as const;

const LiveStickersSheetContent = memo(function LiveStickersSheetContent({
  targets = [],
  defaultTargetUid,
  onClose,
  onPickSticker,
}: Omit<LiveStickersSheetProps, 'open'>) {
  const [category, setCategory] = useState<LiveStickerItem['category']>('reactions');
  const [selectedTargetUid, setSelectedTargetUid] = useState<string>(
    () => defaultTargetUid || targets[0]?.uid || ''
  );

  const activeTarget = useMemo(
    () =>
      targets.find((t) => t.uid === selectedTargetUid) ??
      targets.find((t) => t.uid === defaultTargetUid) ??
      targets[0],
    [targets, selectedTargetUid, defaultTargetUid]
  );

  const items = useMemo(
    () => LIVE_STICKER_ITEMS.filter((s) => s.category === category),
    [category]
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Stickers"
      className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hiraya-sheet-in w-full max-w-[540px] rounded-t-3xl bg-white text-[#1E103C] border-t border-[#EDE9FE] shadow-[0_-12px_40px_rgba(30,16,60,0.22)] flex flex-col max-h-[68vh] overflow-hidden pb-[max(0.9rem,env(safe-area-inset-bottom))]"
      >
        {/* Header */}
        <div className="px-4 pt-3.5 pb-2.5 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0 bg-white">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-[#F3EEFF] text-[#7C3AED] flex items-center justify-center">
              <Sparkles size={14} />
            </span>
            <div>
              <h3 className="text-[14px] font-extrabold text-[#1E103C] leading-tight">
                Stickers
              </h3>
              <p className="text-[10.5px] font-medium text-slate-500">
                Tap to fly an animated sticker onto a stage box
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close stickers"
            className="w-8 h-8 rounded-full bg-[#F5F2FA] hover:bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Target Recipient Selector */}
        {targets.length > 0 && (
          <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 bg-[#FAF8FE]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
              Send to:
            </span>
            {targets.map((t) => {
              const selected = activeTarget?.uid === t.uid;
              return (
                <button
                  key={t.uid}
                  type="button"
                  onClick={() => setSelectedTargetUid(t.uid)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[34px] rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 border ${
                    selected
                      ? 'bg-[#7C3AED] border-[#7C3AED] text-white shadow-[0_3px_10px_rgba(124,58,237,0.28)]'
                      : 'bg-white border-[#E9D5FF] text-[#3B2667] hover:bg-[#F5F2FA]'
                  }`}
                >
                  <img
                    src={t.avatarUrl || '/hiraya-emblem.svg'}
                    alt={t.displayName}
                    className="w-4.5 h-4.5 rounded-full object-cover border border-white/60"
                  />
                  {t.isHost && (
                    <Crown
                      size={10}
                      className={selected ? 'text-[#FDE047]' : 'text-[#7C3AED]'}
                    />
                  )}
                  <span className="max-w-[90px] truncate">{t.displayName}</span>
                  {typeof t.seatNumber === 'number' && !t.isHost && (
                    <span className="text-[9.5px] opacity-80">#{t.seatNumber}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Category Icon Tabs */}
        <div className="px-4 pt-2 border-b border-slate-100 flex items-center gap-4 overflow-x-auto no-scrollbar shrink-0 bg-white">
          {STICKER_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`relative pb-2.5 inline-flex items-center gap-1.5 min-h-[38px] text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'font-extrabold text-[#6D28D9]'
                    : 'font-semibold text-slate-500 hover:text-[#1E103C]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center ${
                    active
                      ? 'bg-[#EDE9FE] text-[#7C3AED]'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Icon size={12} />
                </span>
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[2.5px] rounded-full bg-[#7C3AED]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Clean White Sticker Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-4 gap-2.5 bg-white">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onPickSticker(item, activeTarget?.uid, activeTarget?.displayName);
                onClose();
              }}
              className="p-2.5 rounded-2xl border border-[#EDE9FE] bg-[#FAF8FE] hover:bg-[#F3EEFF] hover:border-[#C4B5FD] flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
            >
              <AnimatedStickerArt
                stickerId={item.id}
                emoji={item.emoji}
                animate={true}
                className="w-10 h-10 drop-shadow-[0_3px_6px_rgba(109,40,217,0.18)]"
              />
              <span className="text-[10px] font-bold text-[#3B2667] truncate w-full text-center">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});

export const LiveStickersSheet = memo(function LiveStickersSheet(
  props: LiveStickersSheetProps
) {
  if (!props.open) return null;
  return <LiveStickersSheetContent {...props} />;
});
