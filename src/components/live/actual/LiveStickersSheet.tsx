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
                Tap any 3D animated sticker — tap a seat box to send directly to a guest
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
                onPickSticker(item);
                onClose();
              }}
              className="p-2.5 rounded-2xl border border-[#EDE9FE] bg-[#FAF8FE] hover:bg-[#F3EEFF] hover:border-[#C4B5FD] flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
            >
              <AnimatedStickerArt
                stickerId={item.id}
                emoji={item.emoji}
                animate={true}
                className="w-10 h-10 drop-shadow-[0_4px_8px_rgba(109,40,217,0.22)]"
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
