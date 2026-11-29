import { memo, useMemo, useState } from 'react';
import { Flame, Heart, Smile, Sparkles, X } from 'lucide-react';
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
  onClose: () => void;
  onPickSticker: (sticker: LiveStickerItem) => void;
}

const STICKER_TABS = [
  { id: 'reactions', label: 'Reactions', icon: Smile },
  { id: 'cute', label: 'Cute & Love', icon: Heart },
  { id: 'party', label: 'Party & VIP', icon: Sparkles },
  { id: 'moods', label: 'Moods', icon: Flame },
] as const;

const LiveStickersSheetContent = memo(function LiveStickersSheetContent({
  onClose,
  onPickSticker,
}: Omit<LiveStickersSheetProps, 'open'>) {
  const [category, setCategory] = useState<LiveStickerItem['category']>('reactions');

  const items = useMemo(
    () => LIVE_STICKER_ITEMS.filter((s) => s.category === category),
    [category]
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Stickers"
      className="fixed inset-0 z-[80] bg-black/58 flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hiraya-sheet-in w-full max-w-[540px] rounded-t-3xl bg-[#221E32] text-[#F8FAFC] border-t border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.45)] flex flex-col max-h-[68vh] overflow-hidden pb-[max(0.9rem,env(safe-area-inset-bottom))]"
      >
        {/* Header */}
        <div className="px-4 pt-3.5 pb-2.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#221E32]">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-[#7C3AED]/25 text-[#C084FC] flex items-center justify-center">
              <Sparkles size={14} />
            </span>
            <div>
              <h3 className="text-[14px] font-extrabold text-white leading-tight">
                Stickers
              </h3>
              <p className="text-[10.5px] font-medium text-[#9B95B0]">
                Tap any sticker — tap a seat box to send directly to a guest
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close stickers"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Category Icon Tabs */}
        <div className="px-4 pt-2 border-b border-white/10 flex items-center gap-4 overflow-x-auto no-scrollbar shrink-0 bg-[#221E32]">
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
                    ? 'font-extrabold text-[#C084FC]'
                    : 'font-semibold text-[#9B95B0] hover:text-white'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center ${
                    active
                      ? 'bg-[#7C3AED]/30 text-[#C084FC]'
                      : 'bg-white/10 text-[#9B95B0]'
                  }`}
                >
                  <Icon size={12} />
                </span>
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[2.5px] rounded-full bg-[#C084FC]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Sticker Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-4 gap-2.5 bg-[#161423]">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onPickSticker(item);
                onClose();
              }}
              className="p-2.5 rounded-2xl border border-white/10 bg-[#221E32] hover:bg-[#7C3AED]/20 hover:border-[#C084FC]/50 flex flex-col items-center gap-1 cursor-pointer active:opacity-80"
            >
              <AnimatedStickerArt
                stickerId={item.id}
                emoji={item.emoji}
                animate={false}
                className="w-10 h-10"
              />
              <span className="text-[10px] font-bold text-[#E2DFF0] truncate w-full text-center">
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
