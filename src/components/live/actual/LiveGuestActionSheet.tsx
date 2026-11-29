import { memo, useState } from 'react';
import {
  BadgeCheck,
  Crown,
  Gift,
  Heart,
  Info,
  MessageCircle,
  ShieldCheck,
  Smile,
  UserCheck,
  UserMinus,
  UserPlus,
  Wand2,
  X,
} from 'lucide-react';
import type {
  UserAccount,
  VirtualGiftItem,
  WalletAccount,
} from '../../../types/community';
import { DEFAULT_VIRTUAL_GIFTS } from '../../../services/hirayaEconomyService';
import { BeanIcon } from './BeanBadge';
import { AnimatedStickerArt } from './AnimatedStickerArt';
import { AvatarFrameOrnament } from './AvatarFrameOrnament';
import {
  LIVE_ANIMATION_TOOLS,
  LIVE_STICKER_ITEMS,
  type LiveAnimationToolItem,
  type LiveStickerItem,
} from './liveOverlaysTypes';

export interface LiveGuestActionTarget {
  uid: string;
  displayName: string;
  username?: string;
  avatarUrl: string;
  isHost: boolean;
  isRoomAdmin: boolean;
  isVerifiedBadge?: boolean;
  seatIndex?: number;
  userLevel?: number;
  vipLevel?: number;
  micFrameId?: string;
}

export type GuestActionSubTab = 'gift' | 'privileges' | 'animations' | 'stickers';

interface LiveGuestActionSheetProps {
  open: boolean;
  target: LiveGuestActionTarget | null;
  myAccount: UserAccount;
  wallet?: WalletAccount;
  isHostViewer: boolean;
  isFollowingTarget: boolean;
  followBusy?: boolean;
  sendingGift?: boolean;
  onClose: () => void;
  onOpenInfoProfile: (uid: string) => void;
  onMentionInChat: (displayName: string) => void;
  onToggleFollow: (
    uid: string,
    targetName: string,
    currentlyFollowing: boolean
  ) => void;
  onSendLikeBurst: (targetName: string) => void;
  onSendGiftToTarget: (
    targetUid: string,
    targetName: string,
    gift: VirtualGiftItem,
    qty: number
  ) => void;
  onSendSeatSticker: (
    targetUid: string,
    targetName: string,
    sticker: LiveStickerItem
  ) => void;
  onSendSeatAnimation: (
    targetUid: string,
    targetName: string,
    anim: LiveAnimationToolItem,
    qty: number
  ) => void;
  onKickSeat?: (seatIndex: number) => void;
  onToggleRoomAdmin?: (uid: string) => void;
  onNavigateWallet?: () => void;
}

const LiveGuestActionSheetContent = memo(function LiveGuestActionSheetContent({
  target,
  myAccount,
  wallet,
  isHostViewer,
  isFollowingTarget,
  followBusy = false,
  sendingGift = false,
  onClose,
  onOpenInfoProfile,
  onMentionInChat,
  onToggleFollow,
  onSendLikeBurst,
  onSendGiftToTarget,
  onSendSeatSticker,
  onSendSeatAnimation,
  onKickSeat,
  onToggleRoomAdmin,
  onNavigateWallet,
}: Omit<LiveGuestActionSheetProps, 'open'> & { target: LiveGuestActionTarget }) {
  const [activeTab, setActiveTab] = useState<GuestActionSubTab>('gift');
  const [selectedGiftId, setSelectedGiftId] = useState<string>(
    DEFAULT_VIRTUAL_GIFTS[0]?.id ?? 'gift_heart'
  );
  const [selectedQty, setSelectedQty] = useState<number>(1);
  const [selectedAnimId, setSelectedAnimId] = useState<string>(
    LIVE_ANIMATION_TOOLS[0]?.id ?? 'anim_cool'
  );
  const [sentFeedback, setSentFeedback] = useState<string | null>(null);

  const isMe = target.uid === myAccount.uid;
  const selectedGift =
    DEFAULT_VIRTUAL_GIFTS.find((g) => g.id === selectedGiftId) ??
    DEFAULT_VIRTUAL_GIFTS[0];
  const selectedAnim =
    LIVE_ANIMATION_TOOLS.find((a) => a.id === selectedAnimId) ??
    LIVE_ANIMATION_TOOLS[0];
  const effectiveFrameId =
    target.micFrameId ?? (target.isHost ? 'hiraya_wings' : 'none');

  const flashNotice = (msg: string) => {
    setSentFeedback(msg);
    window.setTimeout(() => setSentFeedback(null), 1600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${target.displayName} quick actions`}
      className="fixed inset-0 z-[80] bg-black/58 flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hiraya-sheet-in w-full max-w-[540px] rounded-t-3xl bg-[#221E32] text-[#F8FAFC] border-t border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.45)] flex flex-col max-h-[80vh] overflow-hidden"
      >
        {/* Top Target Header */}
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-white/10 shrink-0 bg-[#221E32]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInfoProfile(target.uid);
            }}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
          >
            <AvatarFrameOrnament frameId={effectiveFrameId} compact>
              <img
                src={target.avatarUrl || '/hiraya-emblem.svg'}
                alt={target.displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover shrink-0 bg-[#191627] border border-white/15"
              />
            </AvatarFrameOrnament>
            <div className="min-w-0">
              <div className="flex items-center gap-1 flex-wrap">
                <p className="text-sm font-extrabold text-white truncate group-hover:text-[#C084FC]">
                  {target.displayName}
                </p>
                {target.isVerifiedBadge && (
                  <BadgeCheck size={13} className="text-[#C084FC] shrink-0" />
                )}
                {target.isHost ? (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full bg-[#7C3AED] text-[9px] font-extrabold text-white">
                    <Crown size={8} /> Host
                  </span>
                ) : target.isRoomAdmin ? (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full bg-[#7C3AED]/25 border border-[#C084FC]/30 text-[9px] font-extrabold text-[#E9D5FF]">
                    <ShieldCheck size={8} /> Admin
                  </span>
                ) : typeof target.seatIndex === 'number' ? (
                  <span className="px-1.5 py-0 rounded-full bg-white/10 text-[9px] font-bold text-[#E9D5FF]">
                    Seat {target.seatIndex + 1}
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-[#9B95B0] truncate">
                {target.username
                  ? `@${target.username}`
                  : 'Tap Info for full profile'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close action sheet"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* 5 Quick Action Buttons Row */}
        <div className="px-3 py-2.5 grid grid-cols-5 gap-1 border-b border-white/10 shrink-0 bg-[#191627]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInfoProfile(target.uid);
            }}
            className="flex flex-col items-center gap-1 py-1 rounded-xl hover:bg-white/5 cursor-pointer active:scale-95 transition-transform"
          >
            <span className="w-9 h-9 rounded-full bg-[#221E32] border border-white/15 text-[#C084FC] flex items-center justify-center shadow-2xs">
              <Info size={16} />
            </span>
            <span className="text-[10.5px] font-semibold text-[#E2DFF0]">
              Info
            </span>
          </button>

          <button
            type="button"
            disabled={isMe}
            onClick={() => setActiveTab('gift')}
            className="flex flex-col items-center gap-1 py-1 rounded-xl hover:bg-white/5 cursor-pointer disabled:opacity-40 active:scale-95 transition-transform"
          >
            <span className="w-9 h-9 rounded-full bg-[#221E32] border border-white/15 text-[#C084FC] flex items-center justify-center shadow-2xs">
              <Gift size={16} />
            </span>
            <span className="text-[10.5px] font-semibold text-[#E2DFF0]">
              Send gift
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onMentionInChat(target.displayName);
            }}
            className="flex flex-col items-center gap-1 py-1 rounded-xl hover:bg-white/5 cursor-pointer active:scale-95 transition-transform"
          >
            <span className="w-9 h-9 rounded-full bg-[#221E32] border border-white/15 text-[#C084FC] flex items-center justify-center shadow-2xs">
              <MessageCircle size={16} />
            </span>
            <span className="text-[10.5px] font-semibold text-[#E2DFF0]">
              Chat
            </span>
          </button>

          <button
            type="button"
            disabled={isMe || followBusy}
            onClick={() =>
              onToggleFollow(target.uid, target.displayName, isFollowingTarget)
            }
            className="flex flex-col items-center gap-1 py-1 rounded-xl hover:bg-white/5 cursor-pointer disabled:opacity-40 active:scale-95 transition-transform"
          >
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center border shadow-2xs ${
                isFollowingTarget
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-[#221E32] border-white/15 text-[#C084FC]'
              }`}
            >
              {isFollowingTarget ? (
                <UserCheck size={16} />
              ) : (
                <UserPlus size={16} />
              )}
            </span>
            <span className="text-[10.5px] font-semibold text-[#E2DFF0]">
              {isFollowingTarget ? 'Following' : 'Follow'}
            </span>
          </button>

          <button
            type="button"
            disabled={isHostViewer}
            onClick={() => {
              if (isHostViewer) return;
              onSendLikeBurst(target.displayName);
              flashNotice(`Liked ${target.displayName}! 💜`);
            }}
            className="flex flex-col items-center gap-1 py-1 rounded-xl hover:bg-white/5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-transform"
          >
            <span className="w-9 h-9 rounded-full bg-[#221E32] border border-rose-500/35 text-rose-400 flex items-center justify-center shadow-2xs">
              <Heart size={16} />
            </span>
            <span className="text-[10.5px] font-semibold text-[#E2DFF0]">
              {isHostViewer ? 'Viewers' : 'Like'}
            </span>
          </button>
        </div>

        {/* Host Moderation Bar */}
        {isHostViewer && !isMe && (
          <div className="px-4 py-1.5 bg-[#221E32] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#9B95B0]">
              Host Controls
            </span>
            <div className="flex items-center gap-1.5">
              {onToggleRoomAdmin && (
                <button
                  type="button"
                  onClick={() => onToggleRoomAdmin(target.uid)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7C3AED]/25 border border-[#C084FC]/30 text-[10.5px] font-bold text-[#E9D5FF] hover:bg-[#7C3AED]/40 cursor-pointer"
                >
                  <ShieldCheck size={11} className="text-[#C084FC]" />
                  <span>
                    {target.isRoomAdmin ? 'Remove Admin' : 'Make Admin'}
                  </span>
                </button>
              )}
              {typeof target.seatIndex === 'number' && onKickSeat && (
                <button
                  type="button"
                  onClick={() => {
                    onKickSeat(target.seatIndex!);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-[10.5px] font-bold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                >
                  <UserMinus size={11} />
                  <span>Remove Seat</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 4 Interactive Sub-Tabs */}
        <div className="px-4 pt-2 border-b border-white/10 flex items-center gap-4 overflow-x-auto no-scrollbar shrink-0 bg-[#221E32]">
          {(
            [
              { id: 'gift', label: 'Gift' },
              { id: 'privileges', label: 'Interactive Privileges' },
              { id: 'animations', label: 'Animation tools' },
              { id: 'stickers', label: 'Stickers' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative pb-2.5 text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'font-extrabold text-white'
                    : 'font-semibold text-[#9B95B0] hover:text-white'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[2.5px] rounded-full bg-[#C084FC]" />
                )}
              </button>
            );
          })}
        </div>

        {sentFeedback && (
          <div className="mx-4 mt-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 text-[11px] font-bold text-emerald-300 shrink-0">
            {sentFeedback}
          </div>
        )}

        {/* Tab Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 bg-[#161423] pb-[max(1rem,env(safe-area-inset-bottom))]">
          {activeTab === 'gift' && (
            <div className="space-y-3">
              {isMe ? (
                <div className="py-8 text-center space-y-1.5">
                  <Gift size={24} className="text-[#C084FC] mx-auto" />
                  <p className="text-xs font-bold text-[#B8B2CC]">
                    Tap another guest or host tile to send gifts, or switch to
                    Stickers!
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-2">
                    {DEFAULT_VIRTUAL_GIFTS.map((gift) => {
                      const picked = selectedGift?.id === gift.id;
                      return (
                        <button
                          key={gift.id}
                          type="button"
                          onClick={() => setSelectedGiftId(gift.id)}
                          className={`p-2 rounded-2xl border flex flex-col items-center gap-0.5 text-center cursor-pointer transition-colors ${
                            picked
                              ? 'bg-[#7C3AED]/25 border-[#C084FC] ring-1 ring-[#C084FC]'
                              : 'bg-[#221E32] border-white/10 hover:bg-white/5'
                          }`}
                        >
                          <span className="text-2xl leading-tight">
                            {gift.icon}
                          </span>
                          <span className="text-[10px] font-bold text-white truncate w-full">
                            {gift.name}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#C084FC] tabular-nums">
                            {gift.diamonds} 💎
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[8.5px] font-bold text-[#9B95B0] tabular-nums">
                            +{gift.creatorShare} <BeanIcon size={8} />
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Balance + Quantity + Send Pill */}
                  <div className="pt-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-white tabular-nums">
                        💎 {(wallet?.diamondBalance ?? 0).toLocaleString()}
                      </span>
                      {onNavigateWallet && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateWallet();
                          }}
                          className="text-[11px] font-bold text-[#C084FC] hover:underline cursor-pointer"
                        >
                          Recharge
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {[1, 10, 99].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setSelectedQty(q)}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer border ${
                            selectedQty === q
                              ? 'bg-[#7C3AED]/30 border-[#C084FC] text-white'
                              : 'bg-[#221E32] border-white/10 text-[#B8B2CC]'
                          }`}
                        >
                          x{q}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={sendingGift || !selectedGift}
                        onClick={() => {
                          if (!selectedGift) return;
                          onSendGiftToTarget(
                            target.uid,
                            target.displayName,
                            selectedGift,
                            selectedQty
                          );
                          onClose();
                        }}
                        className="ml-1 px-4 h-9 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white shadow-[0_4px_14px_rgba(124,58,237,0.3)] cursor-pointer disabled:opacity-50 active:scale-95 transition-transform"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'privileges' && (
            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  title: 'Send Greeting Wave',
                  desc: `Say hello to ${target.displayName} in chat`,
                  emoji: '👋',
                  onClick: () => {
                    onSendSeatSticker(target.uid, target.displayName, {
                      id: 'priv_wave',
                      category: 'moods',
                      emoji: '👋',
                      label: 'Hi there!',
                      bgClass: 'bg-[#221E32]',
                    });
                    onClose();
                  },
                },
                {
                  title: 'Applause Cheer',
                  desc: 'Pop cheering sticker on tile',
                  emoji: '👏',
                  onClick: () => {
                    onSendSeatSticker(target.uid, target.displayName, {
                      id: 'priv_clap',
                      category: 'reactions',
                      emoji: '👏',
                      label: 'Bravo!',
                      bgClass: 'bg-[#221E32]',
                    });
                    onClose();
                  },
                },
                {
                  title: 'Spark Crown Boost',
                  desc: 'Highlight creator on stage',
                  emoji: '👑',
                  onClick: () => {
                    onSendSeatSticker(target.uid, target.displayName, {
                      id: 'priv_crown',
                      category: 'party',
                      emoji: '👑',
                      label: 'Royalty',
                      bgClass: 'bg-[#221E32]',
                    });
                    onClose();
                  },
                },
                {
                  title: 'Heart Shower',
                  desc: 'Send multi-heart burst',
                  emoji: '💖',
                  onClick: () => {
                    if (!isHostViewer) {
                      onSendLikeBurst(target.displayName);
                    }
                    onSendSeatSticker(target.uid, target.displayName, {
                      id: 'priv_heart',
                      category: 'cute',
                      emoji: '💖',
                      label: 'Love!',
                      bgClass: 'bg-[#221E32]',
                    });
                    onClose();
                  },
                },
              ].map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={item.onClick}
                  className="p-3 rounded-2xl bg-[#221E32] hover:bg-[#7C3AED]/20 border border-white/10 hover:border-[#C084FC]/40 text-left flex items-start gap-2.5 cursor-pointer active:scale-95 transition-transform"
                >
                  <span className="text-2xl shrink-0">{item.emoji}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">
                      {item.title}
                    </p>
                    <p className="text-[10px] text-[#9B95B0] leading-snug mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {activeTab === 'animations' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {LIVE_ANIMATION_TOOLS.map((anim) => {
                  const picked = selectedAnim?.id === anim.id;
                  return (
                    <button
                      key={anim.id}
                      type="button"
                      onClick={() => setSelectedAnimId(anim.id)}
                      className={`p-3 rounded-2xl border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                        picked
                          ? 'bg-[#7C3AED]/25 border-[#C084FC] ring-1 ring-[#C084FC]'
                          : 'bg-[#221E32] border-white/10 hover:bg-white/5'
                      }`}
                    >
                      <span
                        className={`w-11 h-11 rounded-full bg-gradient-to-tr ${anim.ringColorClass} p-0.5 shadow-xs flex items-center justify-center`}
                      >
                        <span className="w-full h-full rounded-full bg-[#161423] flex items-center justify-center">
                          <AnimatedStickerArt
                            stickerId={anim.id}
                            emoji={anim.emoji}
                            animate={false}
                            className="w-7 h-7"
                          />
                        </span>
                      </span>
                      <span className="text-[11px] font-bold text-white truncate w-full text-center">
                        {anim.label}
                      </span>
                      <span className="text-[9.5px] font-semibold text-emerald-400">
                        Free Effect
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1 min-w-0">
                  <Wand2 size={13} className="text-[#C084FC] shrink-0" />
                  <span className="text-[11px] font-semibold text-[#B8B2CC] truncate">
                    Flies onto {target.displayName}&apos;s box
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {[1, 10, 99].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setSelectedQty(q)}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer border ${
                        selectedQty === q
                          ? 'bg-[#7C3AED]/30 border-[#C084FC] text-white'
                          : 'bg-[#221E32] border-white/10 text-[#B8B2CC]'
                      }`}
                    >
                      x{q}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedAnim) return;
                      onSendSeatAnimation(
                        target.uid,
                        target.displayName,
                        selectedAnim,
                        selectedQty
                      );
                      onClose();
                    }}
                    className="ml-1 px-4 h-9 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white shadow-[0_4px_14px_rgba(124,58,237,0.3)] cursor-pointer active:scale-95 transition-transform"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'stickers' && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold text-[#9B95B0] flex items-center gap-1">
                <Smile size={12} className="text-[#C084FC]" />
                <span>
                  Tap a sticker to fly &amp; pop onto {target.displayName}
                  &apos;s stage box!
                </span>
              </p>
              <div className="grid grid-cols-4 gap-2 max-h-[240px] overflow-y-auto pr-0.5">
                {LIVE_STICKER_ITEMS.slice(0, 20).map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => {
                      onSendSeatSticker(target.uid, target.displayName, stk);
                      onClose();
                    }}
                    className="p-2 rounded-2xl border border-white/10 bg-[#221E32] hover:bg-[#7C3AED]/20 hover:border-[#C084FC]/50 flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
                  >
                    <AnimatedStickerArt
                      stickerId={stk.id}
                      emoji={stk.emoji}
                      animate={false}
                      className="w-8 h-8"
                    />
                    <span className="text-[9.5px] font-bold text-[#E2DFF0] truncate w-full text-center">
                      {stk.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export const LiveGuestActionSheet = memo(function LiveGuestActionSheet(
  props: LiveGuestActionSheetProps
) {
  if (!props.open || !props.target) return null;
  return <LiveGuestActionSheetContent {...props} target={props.target} />;
});
