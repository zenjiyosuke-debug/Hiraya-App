import {
  memo,
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import {
  NO_AUTOFILL_INPUT_PROPS,
  NO_AUTOFILL_TEXT_INPUT_PROPS,
} from '../utils/noAutofillInputProps';
import {
  ArrowLeft,
  Check,
  Edit3,
  Film,
  Gem,
  Gift,
  Heart,
  ImagePlus,
  Loader2,
  MessageCircle,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  MediaComment,
  MediaPost,
  UserAccount,
  VirtualGiftItem,
  WalletAccount,
} from '../types/community';
import {
  addMediaComment,
  createMediaPost,
  deleteMediaComment,
  deleteMediaPost,
  subscribeMediaComments,
  toggleMediaReaction,
  updateMediaPostCaption,
} from '../services/communityService';
import {
  DEFAULT_VIRTUAL_GIFTS,
  analyzeContentWithGemini,
  queueModerationItem,
  sendVirtualGift,
} from '../services/hirayaEconomyService';
import {
  uploadChatImage,
  uploadChatVideo,
  validateVideoFile,
} from '../services/storageService';
import type { LightboxImage } from '../utils/lightbox';
import { enterFullscreenSafe } from '../utils/fullscreen';

type MediaNavTab = 'post' | 'video';

interface MediaFeedSectionProps {
  myAccount: UserAccount;
  isAdmin: boolean;
  posts: MediaPost[];
  wallet?: WalletAccount | null;
  currentLimit: number;
  onLoadMore: () => void;
  onEnlargeImage: (img: LightboxImage) => void;
  onSelectMemberByUid: (uid: string) => void;
  onMessageMemberByUid: (uid: string) => void;
  onNavigateWallet?: () => void;
  onLeaveMedia: () => void;
}

interface PendingUploadDraft {
  caption: string;
  imageFile: File | null;
  videoFile: File | null;
}

interface UploadRingState {
  active: boolean;
  progress: number;
}

function readSmallImageAsBase64(file: File): Promise<string | undefined> {
  if (file.size > 3.5 * 1024 * 1024) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : undefined);
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

function formatMediaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const MediaPostCommentComposer = memo(function MediaPostCommentComposer({
  postId,
  myAccount,
  focusNonce,
  onError,
}: {
  postId: string;
  myAccount: UserAccount;
  focusNonce: number;
  onError: (msg: string | null) => void;
}) {
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const commentInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusNonce > 0) {
      requestAnimationFrame(() => commentInputRef.current?.focus());
    }
  }, [focusNonce]);

  const handleAddComment = async (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || sendingComment) return;
    setSendingComment(true);
    onError(null);
    try {
      await addMediaComment({
        postId,
        author: myAccount,
        text: trimmed,
      });
      setCommentText('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to post comment.');
    } finally {
      setSendingComment(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <img
        src={myAccount.profilePicture || '/hiraya-emblem.svg'}
        alt={myAccount.displayName}
        className="w-7 h-7 rounded-full object-cover shrink-0"
      />
      <input
        ref={commentInputRef}
        {...NO_AUTOFILL_TEXT_INPUT_PROPS}
        enterKeyHint="send"
        name="hiraya_post_comment"
        maxLength={800}
        value={commentText}
        onChange={(e) => setCommentText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void handleAddComment();
          }
        }}
        placeholder="Write a comment..."
        className="flex-1 min-w-0 px-3.5 py-2 text-xs rounded-full bg-[#2B1F47] border-0 text-[#F3EEFD] placeholder-[#9F8EC7] focus:outline-none"
      />
      <button
        type="button"
        onClick={() => void handleAddComment()}
        disabled={sendingComment || !commentText.trim()}
        aria-label="Post comment"
        className="bg-gradient-to-r from-[#7C3AED] to-[#EC4899] w-8 h-8 rounded-full text-white inline-flex items-center justify-center disabled:opacity-45 cursor-pointer shrink-0"
      >
        {sendingComment ? (
          <Loader2 size={13} className="animate-spin" />
        ) : (
          <Send size={13} />
        )}
      </button>
    </div>
  );
});

const MediaGiftModal = memo(function MediaGiftModal({
  post,
  myAccount,
  wallet,
  onClose,
  onNavigateWallet,
  onGiftSent,
}: {
  post: MediaPost;
  myAccount: UserAccount;
  wallet?: WalletAccount | null;
  onClose: () => void;
  onNavigateWallet?: () => void;
  onGiftSent: (summary: string) => void;
}) {
  const [selectedGift, setSelectedGift] = useState<VirtualGiftItem>(
    DEFAULT_VIRTUAL_GIFTS[0]
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isOwnPost = post.authorUid === myAccount.uid;
  const availableDiamonds = Math.max(0, Number(wallet?.diamondBalance ?? 0));
  const totalCost = selectedGift.diamonds * quantity;
  const canAfford = availableDiamonds >= totalCost;

  const handleSend = async () => {
    if (isOwnPost || sending) return;
    if (!canAfford) {
      setErrorMsg(
        `Insufficient diamonds (${availableDiamonds.toLocaleString()} available, ${totalCost.toLocaleString()} needed).`
      );
      return;
    }
    setSending(true);
    setErrorMsg(null);
    try {
      await sendVirtualGift({
        sender: myAccount,
        receiverUid: post.authorUid,
        receiverName: post.authorDisplayName,
        gift: selectedGift,
        quantity,
        roomId: '',
      });
      onGiftSent(
        `${selectedGift.icon} Sent ${selectedGift.name}${
          quantity > 1 ? ` x${quantity}` : ''
        } to ${post.authorDisplayName}`
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send virtual gift.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#211738] border-0 p-4 sm:p-5 space-y-4 shadow-[0_-12px_40px_rgba(0,0,0,0.5)] max-h-[86dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={post.authorAvatar || '/hiraya-emblem.svg'}
              alt={post.authorDisplayName}
              className="w-9 h-9 rounded-full object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#F4F0FD] truncate">
                Send Gift to {post.authorDisplayName}
              </p>
              <p className="text-[11px] text-[#B7A7DB] inline-flex items-center gap-1">
                <Gem size={11} className="text-[#FBBF24]" />
                <span className="tabular-nums font-semibold">
                  {availableDiamonds.toLocaleString()} diamonds
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onNavigateWallet && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateWallet();
                }}
                className="px-2.5 py-1 rounded-full bg-[#2E214D] hover:bg-[#3A2B60] text-[11px] font-bold text-[#FBBF24] cursor-pointer"
              >
                Recharge
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close gift picker"
              className="w-8 h-8 rounded-full bg-[#2B1F47] hover:bg-[#392A5C] text-[#D8CCF4] flex items-center justify-center cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {isOwnPost ? (
          <div className="rounded-2xl bg-[#2B1F47] p-4 text-center space-y-2">
            <Gift size={24} className="text-[#F472B6] mx-auto" />
            <p className="text-xs font-semibold text-[#F4F0FD]">
              You cannot send a gift to your own post.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {DEFAULT_VIRTUAL_GIFTS.map((gift) => {
                const active = selectedGift.id === gift.id;
                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => {
                      setSelectedGift(gift);
                      setErrorMsg(null);
                    }}
                    className={`rounded-2xl p-2.5 text-center transition-all cursor-pointer border-0 ${
                      active
                        ? 'bg-gradient-to-b from-[#6D28D9] to-[#BE185D] scale-[1.02] shadow-lg'
                        : 'bg-[#2B1F47] hover:bg-[#352757]'
                    }`}
                  >
                    <div className="text-2xl leading-none mb-1">{gift.icon}</div>
                    <p className="text-[11px] font-bold text-[#F4F0FD] truncate">
                      {gift.name}
                    </p>
                    <p className="text-[10px] font-semibold text-[#FBBF24] inline-flex items-center justify-center gap-0.5 mt-0.5 tabular-nums">
                      <Gem size={9} />
                      <span>{gift.diamonds.toLocaleString()}</span>
                    </p>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-[#4C1D2F] px-3 py-2 text-[11px] text-[#FECDD3] flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                {onNavigateWallet && !canAfford && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateWallet();
                    }}
                    className="px-2 py-0.5 rounded-full bg-[#FBBF24] text-[#1A0D2E] font-bold text-[10px] shrink-0 cursor-pointer"
                  >
                    Top Up
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="inline-flex items-center gap-1 rounded-full bg-[#2B1F47] p-1">
                {[1, 5, 10].map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setQuantity(qty)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                      quantity === qty
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[#C4B5FD] hover:text-white'
                    }`}
                  >
                    x{qty}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={sending}
                onClick={() => void handleSend()}
                className="flex-1 bg-gradient-to-r from-[#7C3AED] via-[#DB2777] to-[#F59E0B] text-white py-2.5 px-4 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-lg"
              >
                {sending ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Gift size={14} />
                )}
                <span>
                  {sending
                    ? 'Sending...'
                    : `Send Gift (${totalCost.toLocaleString()} 💎)`}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
});

const FullscreenMediaVideoTab = memo(function FullscreenMediaVideoTab({
  videoPosts,
  myAccount,
  isAdmin,
  onSelectMemberByUid,
  onOpenGift,
  onOpenCreateVideo,
}: {
  videoPosts: MediaPost[];
  myAccount: UserAccount;
  isAdmin: boolean;
  onSelectMemberByUid: (uid: string) => void;
  onOpenGift: (post: MediaPost) => void;
  onOpenCreateVideo: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const hideOverlayTimerRef = useRef<number | null>(null);

  const [activePostId, setActivePostId] = useState<string>(
    () => videoPosts[0]?.id ?? ''
  );
  const [muted, setMuted] = useState(false);
  const [pausedByUser, setPausedByUser] = useState<Record<string, boolean>>({});
  const [controlsVisible, setControlsVisible] = useState(false);
  const [progressByPost, setProgressByPost] = useState<
    Record<string, { currentTime: number; duration: number }>
  >({});
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<MediaComment[]>([]);
  const [commentFocusNonce, setCommentFocusNonce] = useState(0);
  const [commentError, setCommentError] = useState<string | null>(null);

  const commentsPost = useMemo(
    () => videoPosts.find((p) => p.id === commentsPostId) ?? null,
    [videoPosts, commentsPostId]
  );

  // Keep valid activePostId when videoPosts list updates
  useEffect(() => {
    if (videoPosts.length === 0) {
      setActivePostId('');
      return;
    }
    if (!activePostId || !videoPosts.some((p) => p.id === activePostId)) {
      setActivePostId(videoPosts[0].id);
    }
  }, [videoPosts, activePostId]);

  useEffect(() => {
    return () => {
      if (hideOverlayTimerRef.current) {
        window.clearTimeout(hideOverlayTimerRef.current);
      }
    };
  }, []);

  const flashControls = useCallback(() => {
    setControlsVisible(true);
    if (hideOverlayTimerRef.current) {
      window.clearTimeout(hideOverlayTimerRef.current);
    }
    hideOverlayTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2600);
  }, []);

  // Observe visible slide in vertical snap container
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || videoPosts.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestId = '';
        let bestRatio = 0;
        for (const entry of entries) {
          const postId = entry.target.getAttribute('data-post-id') || '';
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestId = postId;
          }
        }
        if (bestId && bestRatio >= 0.55) {
          setActivePostId(bestId);
        }
      },
      { root, threshold: [0.3, 0.6, 0.85] }
    );

    for (const el of slideRefs.current.values()) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [videoPosts]);

  // Auto-play active slide, pause inactive slides
  useEffect(() => {
    for (const [id, vid] of videoRefs.current.entries()) {
      if (id === activePostId && !pausedByUser[id]) {
        vid.muted = muted;
        void vid.play().catch(() => {
          vid.muted = true;
          setMuted(true);
          void vid.play().catch(() => {});
        });
      } else {
        vid.pause();
      }
    }
  }, [activePostId, muted, pausedByUser]);

  useEffect(() => {
    if (!commentsPostId) {
      setComments([]);
      return;
    }
    const unsub = subscribeMediaComments(commentsPostId, setComments, () => {});
    return () => unsub();
  }, [commentsPostId]);

  const handleTogglePlay = (postId: string) => {
    void enterFullscreenSafe();
    setPausedByUser((prev) => ({ ...prev, [postId]: !prev[postId] }));
    flashControls();
  };

  const handleSkip = (postId: string, deltaSeconds: number) => {
    void enterFullscreenSafe();
    const vid = videoRefs.current.get(postId);
    if (!vid) return;
    const duration = Number.isFinite(vid.duration) ? vid.duration : 0;
    const nextTime = Math.max(
      0,
      Math.min(duration || Number.MAX_SAFE_INTEGER, vid.currentTime + deltaSeconds)
    );
    vid.currentTime = nextTime;
    setProgressByPost((prev) => ({
      ...prev,
      [postId]: {
        currentTime: nextTime,
        duration: duration || prev[postId]?.duration || 0,
      },
    }));
    flashControls();
  };

  const handleSeek = (postId: string, timeSeconds: number) => {
    const vid = videoRefs.current.get(postId);
    if (!vid) return;
    vid.currentTime = timeSeconds;
    setProgressByPost((prev) => ({
      ...prev,
      [postId]: {
        currentTime: timeSeconds,
        duration:
          (Number.isFinite(vid.duration) ? vid.duration : 0) ||
          prev[postId]?.duration ||
          0,
      },
    }));
    flashControls();
  };

  const handleToggleLike = async (postId: string) => {
    void enterFullscreenSafe();
    try {
      await toggleMediaReaction(postId, myAccount.uid, 'heart');
    } catch {
      // ignore transient error
    }
  };

  if (videoPosts.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center space-y-3 bg-[#160F26]">
        <div className="w-14 h-14 rounded-full bg-[#211738] flex items-center justify-center text-[#F472B6]">
          <Film size={26} />
        </div>
        <p className="text-sm font-bold text-[#F4F0FD]">No videos yet</p>
        <button
          type="button"
          onClick={onOpenCreateVideo}
          className="px-4 py-2 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#DB2777] to-[#F59E0B] text-white text-xs font-bold cursor-pointer"
        >
          Post a Video
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex-1 h-full w-full overflow-hidden bg-black">
      <div
        ref={scrollRef}
        className="h-full w-full overflow-y-auto snap-y snap-mandatory no-scrollbar"
      >
        {videoPosts.map((post) => {
          const isLiked = Boolean(post.reactions?.[myAccount.uid]);
          const likeCount = Object.keys(post.reactions ?? {}).length;
          const isPaused = Boolean(pausedByUser[post.id]);
          const prog = progressByPost[post.id] ?? { currentTime: 0, duration: 0 };
          const pct =
            prog.duration > 0
              ? Math.min(100, Math.max(0, (prog.currentTime / prog.duration) * 100))
              : 0;
          const showCenterCluster = isPaused || (controlsVisible && activePostId === post.id);
          const canDelete = post.authorUid === myAccount.uid || isAdmin;

          return (
            <div
              key={post.id}
              ref={(el) => {
                if (el) slideRefs.current.set(post.id, el);
                else slideRefs.current.delete(post.id);
              }}
              data-post-id={post.id}
              className="relative h-full w-full snap-start snap-always bg-black flex items-center justify-center overflow-hidden"
            >
              <video
                ref={(el) => {
                  if (el) videoRefs.current.set(post.id, el);
                  else videoRefs.current.delete(post.id);
                }}
                src={post.videoUrl}
                playsInline
                loop
                muted={muted}
                preload="metadata"
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  setProgressByPost((prev) => ({
                    ...prev,
                    [post.id]: {
                      currentTime: vid.currentTime || 0,
                      duration: Number.isFinite(vid.duration) ? vid.duration : 0,
                    },
                  }));
                }}
                onTimeUpdate={(e) => {
                  const vid = e.currentTarget;
                  setProgressByPost((prev) => ({
                    ...prev,
                    [post.id]: {
                      currentTime: vid.currentTime,
                      duration: Number.isFinite(vid.duration) ? vid.duration : 0,
                    },
                  }));
                }}
                onClick={() => flashControls()}
                className="w-full h-full object-contain cursor-pointer"
              />

              {/* Center Skip Back / Play-Pause / Skip Forward Cluster */}
              <div
                className={`absolute inset-0 m-auto flex items-center justify-center gap-6 pointer-events-none transition-opacity duration-200 ${
                  showCenterCluster ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSkip(post.id, -10)}
                  aria-label="Skip backward 10 seconds"
                  className={`w-12 h-12 rounded-full bg-black/55 hover:bg-black/75 text-white flex flex-col items-center justify-center backdrop-blur-md cursor-pointer active:scale-90 transition-transform ${
                    showCenterCluster ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  <RotateCcw size={18} />
                  <span className="text-[9px] font-bold leading-none mt-0.5">10s</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTogglePlay(post.id)}
                  aria-label={isPaused ? 'Play video' : 'Pause video'}
                  className={`w-16 h-16 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-md cursor-pointer active:scale-90 transition-transform ${
                    showCenterCluster ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  {isPaused ? (
                    <Play size={30} className="translate-x-0.5" />
                  ) : (
                    <Pause size={30} />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleSkip(post.id, 10)}
                  aria-label="Skip forward 10 seconds"
                  className={`w-12 h-12 rounded-full bg-black/55 hover:bg-black/75 text-white flex flex-col items-center justify-center backdrop-blur-md cursor-pointer active:scale-90 transition-transform ${
                    showCenterCluster ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  <RotateCw size={18} />
                  <span className="text-[9px] font-bold leading-none mt-0.5">10s</span>
                </button>
              </div>

              {/* Bottom Gradient */}
              <div className="absolute bottom-0 inset-x-0 h-52 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

              {/* Bottom-Left Creator & Caption */}
              <div className="absolute left-3.5 right-20 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+3.1rem)] z-10 space-y-1.5">
                <button
                  type="button"
                  onClick={() => onSelectMemberByUid(post.authorUid)}
                  className="inline-flex items-center gap-2 cursor-pointer"
                >
                  <img
                    src={post.authorAvatar || '/hiraya-emblem.svg'}
                    alt={post.authorDisplayName}
                    className="w-9 h-9 rounded-full object-cover"
                  />
                  <div className="text-left min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {post.authorDisplayName}
                    </p>
                    <p className="text-[10.5px] text-white/75 truncate">
                      @{post.authorUsername}
                    </p>
                  </div>
                </button>
                {post.caption && (
                  <p className="text-xs text-white/95 line-clamp-3 leading-relaxed">
                    {post.caption}
                  </p>
                )}
              </div>

              {/* Right-Side Interactive Rail: Like, Comment, Gift, Mute, Delete */}
              <div className="absolute right-3 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+3.1rem)] z-10 flex flex-col items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => void handleToggleLike(post.id)}
                  aria-label="Like video"
                  className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md ${
                      isLiked
                        ? 'bg-[#EC4899]/90 text-white'
                        : 'bg-black/45 text-white hover:bg-black/65'
                    }`}
                  >
                    <Heart size={20} className={isLiked ? 'fill-white' : ''} />
                  </span>
                  <span className="text-[11px] font-bold tabular-nums">
                    {likeCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void enterFullscreenSafe();
                    setCommentsPostId(post.id);
                    setCommentFocusNonce((n) => n + 1);
                  }}
                  aria-label="Comments"
                  className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
                >
                  <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center backdrop-blur-md">
                    <MessageCircle size={20} />
                  </span>
                  <span className="text-[11px] font-bold tabular-nums">
                    {post.commentCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void enterFullscreenSafe();
                    onOpenGift(post);
                  }}
                  aria-label="Send Gift"
                  className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition-transform"
                >
                  <span className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#7C3AED] via-[#DB2777] to-[#F59E0B] text-white flex items-center justify-center shadow-lg">
                    <Gift size={20} />
                  </span>
                  <span className="text-[11px] font-bold">Gift</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="w-9 h-9 rounded-full bg-black/45 text-white/90 flex items-center justify-center backdrop-blur-md cursor-pointer"
                >
                  {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => deleteMediaPost(post.id).catch(() => {})}
                    aria-label="Delete video"
                    className="w-9 h-9 rounded-full bg-black/45 hover:bg-[#7F1D1D]/70 text-[#FDA4AF] flex items-center justify-center backdrop-blur-md cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>

              {/* Bottom Playback Progress Play Bar + Quick Skip Controls */}
              <div className="absolute bottom-[max(env(safe-area-inset-bottom),0.55rem)] inset-x-3 z-20 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleTogglePlay(post.id)}
                  aria-label={isPaused ? 'Play' : 'Pause'}
                  className="w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {isPaused ? (
                    <Play size={13} className="translate-x-0.5" />
                  ) : (
                    <Pause size={13} />
                  )}
                </button>

                <span className="text-[10px] font-semibold text-white/85 tabular-nums shrink-0">
                  {formatMediaTime(prog.currentTime)}
                </span>

                <div className="relative flex-1 h-5 flex items-center">
                  <div className="w-full h-1 rounded-full bg-white/25 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#FBBF24]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={prog.duration > 0 ? prog.duration : 100}
                    step={0.1}
                    value={Math.min(
                      prog.currentTime,
                      prog.duration > 0 ? prog.duration : 100
                    )}
                    onChange={(e) =>
                      handleSeek(post.id, Number(e.target.value))
                    }
                    aria-label="Video playback progress"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>

                <span className="text-[10px] font-semibold text-white/70 tabular-nums shrink-0">
                  {formatMediaTime(prog.duration)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Borderless Slide-Up Comments Sheet inside Fullscreen */}
      {commentsPost && (
        <div
          className="fixed inset-0 z-[65] bg-black/60 flex items-end justify-center"
          onClick={() => setCommentsPostId(null)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-[#211738] border-0 p-4 space-y-3 max-h-[68dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#F4F0FD]">
                Comments ({commentsPost.commentCount})
              </p>
              <button
                type="button"
                onClick={() => setCommentsPostId(null)}
                aria-label="Close comments"
                className="w-7 h-7 rounded-full bg-[#2B1F47] text-[#D8CCF4] flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {commentError && (
              <p className="text-[11px] text-[#FDA4AF]">{commentError}</p>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {comments.length > 0 ? (
                comments.map((c) => {
                  const canDelete =
                    c.authorUid === myAccount.uid ||
                    commentsPost.authorUid === myAccount.uid ||
                    isAdmin;
                  return (
                    <div key={c.id} className="flex items-start gap-2">
                      <img
                        src={c.authorAvatar || '/hiraya-emblem.svg'}
                        alt={c.authorDisplayName}
                        className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                      />
                      <div className="min-w-0 flex-1 flex items-start gap-1.5">
                        <div className="rounded-2xl bg-[#2B1F47] px-3 py-1.5 max-w-full">
                          <p className="text-[11px] font-bold text-[#C4B5FD] leading-tight">
                            {c.authorDisplayName}
                          </p>
                          <p className="text-xs text-[#F4F0FD] whitespace-pre-wrap break-words leading-snug mt-0.5">
                            {c.text}
                          </p>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() =>
                              deleteMediaComment(commentsPost.id, c.id).catch(
                                () => {}
                              )
                            }
                            aria-label="Delete comment"
                            className="text-[#9F8EC7] hover:text-[#FDA4AF] mt-1.5 cursor-pointer shrink-0"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-[#9F8EC7] text-center py-6">
                  No comments yet
                </p>
              )}
            </div>

            <MediaPostCommentComposer
              postId={commentsPost.id}
              myAccount={myAccount}
              focusNonce={commentFocusNonce}
              onError={setCommentError}
            />
          </div>
        </div>
      )}
    </div>
  );
});

const MediaPostCard = memo(function MediaPostCard({
  post,
  myAccount,
  isAdmin,
  onEnlargeImage,
  onSelectMemberByUid,
  onMessageMemberByUid,
  onOpenGift,
}: {
  post: MediaPost;
  myAccount: UserAccount;
  isAdmin: boolean;
  onEnlargeImage: (img: LightboxImage) => void;
  onSelectMemberByUid: (uid: string) => void;
  onMessageMemberByUid: (uid: string) => void;
  onOpenGift: (post: MediaPost) => void;
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentFocusNonce, setCommentFocusNonce] = useState(0);
  const [comments, setComments] = useState<MediaComment[]>([]);
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(post.caption);
  const [savingCaption, setSavingCaption] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isAuthor = post.authorUid === myAccount.uid;
  const canDelete = isAuthor || isAdmin;

  useEffect(() => {
    if (!commentsOpen) return;
    const unsub = subscribeMediaComments(post.id, setComments, () => {});
    return () => unsub();
  }, [commentsOpen, post.id]);

  const isLiked = Boolean(post.reactions?.[myAccount.uid]);
  const totalLikes = Object.keys(post.reactions ?? {}).length;

  const handleToggleLike = async () => {
    void enterFullscreenSafe();
    setActionError(null);
    try {
      await toggleMediaReaction(post.id, myAccount.uid, 'heart');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update like.'
      );
    }
  };

  const handleSaveCaption = async () => {
    setSavingCaption(true);
    setActionError(null);
    try {
      await updateMediaPostCaption(post.id, captionDraft);
      setEditingCaption(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update caption.'
      );
    } finally {
      setSavingCaption(false);
    }
  };

  return (
    <article className="hiraya-feed-card rounded-none sm:rounded-2xl bg-[#211738] border-0 overflow-hidden">
      {/* Header */}
      <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onSelectMemberByUid(post.authorUid)}
            className="shrink-0 active:scale-95 transition-transform duration-75 cursor-pointer"
          >
            <img
              src={post.authorAvatar || '/hiraya-emblem.svg'}
              alt={post.authorDisplayName}
              loading="lazy"
              decoding="async"
              className="w-9 h-9 rounded-full object-cover"
            />
          </button>

          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onSelectMemberByUid(post.authorUid)}
              className="text-xs sm:text-[13px] font-bold text-[#F4F0FD] hover:text-[#D8B4FE] truncate block cursor-pointer"
            >
              {post.authorDisplayName}
            </button>
            <p className="text-[10.5px] text-[#9F8EC7] truncate">
              @{post.authorUsername}
              {post.createdAt
                ? ` · ${post.createdAt.toDate().toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                  })}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isAuthor && (
            <button
              type="button"
              onClick={() => onMessageMemberByUid(post.authorUid)}
              className="w-8 h-8 rounded-full bg-[#2B1F47] hover:bg-[#38295B] text-[#C4B5FD] flex items-center justify-center cursor-pointer"
              title="Message"
              aria-label="Message creator"
            >
              <MessageSquare size={12} />
            </button>
          )}
          {isAuthor && (
            <button
              type="button"
              onClick={() => {
                setCaptionDraft(post.caption);
                setEditingCaption((v) => !v);
              }}
              className="w-8 h-8 rounded-full bg-[#2B1F47] hover:bg-[#38295B] text-[#C4B5FD] flex items-center justify-center cursor-pointer"
              title="Edit"
              aria-label="Edit caption"
            >
              <Edit3 size={12} />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => deleteMediaPost(post.id).catch(() => {})}
              className="w-8 h-8 rounded-full bg-[#3A1B32] hover:bg-[#4F2142] text-[#FDA4AF] flex items-center justify-center cursor-pointer"
              title="Delete"
              aria-label="Delete post"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Caption */}
      {editingCaption ? (
        <div className="px-3.5 pb-2.5 space-y-2">
          <textarea
            {...NO_AUTOFILL_INPUT_PROPS}
            rows={2}
            maxLength={2000}
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl bg-[#2B1F47] border-0 text-[#F4F0FD] focus:outline-none"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditingCaption(false)}
              className="px-3 py-1 rounded-full bg-[#2B1F47] text-[11px] font-semibold text-[#D8CCF4] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingCaption || (!captionDraft.trim() && !post.imageUrl)}
              onClick={handleSaveCaption}
              className="bg-gradient-to-r from-[#7C3AED] to-[#EC4899] inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {savingCaption ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <Check size={11} />
              )}
              <span>Save</span>
            </button>
          </div>
        </div>
      ) : (
        post.caption && (
          <p className="px-3.5 pb-2.5 text-[13px] text-[#EDE7FA] whitespace-pre-wrap break-words leading-relaxed">
            {post.caption}
          </p>
        )
      )}

      {/* Completely Borderless Image */}
      {post.imageUrl && (
        <button
          type="button"
          onClick={() =>
            onEnlargeImage({
              src: post.imageUrl,
              title: post.authorDisplayName,
              subtitle: post.caption || `@${post.authorUsername}`,
            })
          }
          className="relative group/media block w-full max-h-[420px] overflow-hidden bg-[#120C1F] cursor-zoom-in"
        >
          <img
            src={post.imageUrl}
            alt={post.caption || `Post by ${post.authorDisplayName}`}
            className="w-full max-h-[420px] object-contain mx-auto"
            loading="lazy"
            decoding="async"
          />
          <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/55 text-white opacity-0 group-hover/media:opacity-100 transition-opacity flex items-center justify-center">
            <ZoomIn size={14} />
          </span>
        </button>
      )}

      {actionError && (
        <p className="px-3.5 pt-2 text-[11px] text-[#FDA4AF]">{actionError}</p>
      )}

      {/* Borderless 3-Button Action Bar: Like, Comment, Gift */}
      <div className="px-2 py-1.5 grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => void handleToggleLike()}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold active:scale-95 transition-transform duration-75 cursor-pointer ${
            isLiked
              ? 'text-[#F472B6] bg-[#2D1D48]'
              : 'text-[#C4B5FD] hover:bg-[#2B1F47] hover:text-white'
          }`}
        >
          <Heart size={15} className={isLiked ? 'fill-[#F472B6]' : ''} />
          <span>{totalLikes > 0 ? totalLikes : 'Like'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            void enterFullscreenSafe();
            setCommentsOpen((prev) => {
              const next = !prev;
              if (next) setCommentFocusNonce((n) => n + 1);
              return next;
            });
          }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold active:scale-95 transition-transform duration-75 cursor-pointer ${
            commentsOpen
              ? 'text-[#D8B4FE] bg-[#2D1D48]'
              : 'text-[#C4B5FD] hover:bg-[#2B1F47] hover:text-white'
          }`}
        >
          <MessageCircle size={15} />
          <span>{post.commentCount > 0 ? post.commentCount : 'Comment'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            void enterFullscreenSafe();
            onOpenGift(post);
          }}
          className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-[#FBBF24] hover:bg-[#2B1F47] active:scale-95 transition-transform duration-75 cursor-pointer"
        >
          <Gift size={15} />
          <span>Gift</span>
        </button>
      </div>

      {/* Borderless Comments Drawer */}
      {commentsOpen && (
        <div className="bg-[#1A122E] px-3.5 py-3 space-y-2.5">
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {comments.length > 0 ? (
              comments.map((c) => {
                const canDeleteComment =
                  c.authorUid === myAccount.uid || isAuthor || isAdmin;
                return (
                  <div key={c.id} className="flex items-start gap-2">
                    <img
                      src={c.authorAvatar || '/hiraya-emblem.svg'}
                      alt={c.authorDisplayName}
                      loading="lazy"
                      decoding="async"
                      className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 flex-1 flex items-start gap-1.5">
                      <div className="rounded-2xl bg-[#2B1F47] px-3 py-1.5 max-w-full">
                        <p className="text-[11px] font-bold text-[#C4B5FD] leading-tight">
                          {c.authorDisplayName}
                        </p>
                        <p className="text-xs text-[#F4F0FD] whitespace-pre-wrap break-words leading-snug mt-0.5">
                          {c.text}
                        </p>
                      </div>
                      {canDeleteComment && (
                        <button
                          type="button"
                          onClick={() =>
                            deleteMediaComment(post.id, c.id).catch(() => {})
                          }
                          className="text-[#9F8EC7] hover:text-[#FDA4AF] mt-1.5 cursor-pointer shrink-0"
                          aria-label="Delete comment"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-[11px] text-[#9F8EC7] text-center py-1">
                No comments yet
              </p>
            )}
          </div>

          <MediaPostCommentComposer
            postId={post.id}
            myAccount={myAccount}
            focusNonce={commentFocusNonce}
            onError={setActionError}
          />
        </div>
      )}
    </article>
  );
});

const MediaFeedPostComposerModal = memo(function MediaFeedPostComposerModal({
  myAccount,
  initialMode,
  onClose,
  onStartUpload,
  onEnsureFullscreen,
}: {
  myAccount: UserAccount;
  initialMode?: 'default' | 'video';
  onClose: () => void;
  onStartUpload: (draft: PendingUploadDraft) => void;
  onEnsureFullscreen: () => void;
}) {
  const [caption, setCaption] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialMode === 'video') {
      const id = window.setTimeout(() => videoRef.current?.click(), 120);
      return () => window.clearTimeout(id);
    }
  }, [initialMode]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  useEffect(() => {
    return () => {
      if (videoPreview) URL.revokeObjectURL(videoPreview);
    };
  }, [videoPreview]);

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview('');
    if (galleryRef.current) galleryRef.current.value = '';
  };

  const clearVideo = () => {
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(null);
    setVideoPreview('');
    if (videoRef.current) videoRef.current.value = '';
  };

  const handleImagePick = (e: ChangeEvent<HTMLInputElement>) => {
    onEnsureFullscreen();
    const file = e.target.files?.[0];
    if (!file) return;
    clearVideo();
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setErrorMsg(null);
  };

  const handleVideoPick = (e: ChangeEvent<HTMLInputElement>) => {
    onEnsureFullscreen();
    const file = e.target.files?.[0];
    if (!file) return;
    const validationError = validateVideoFile(file);
    if (validationError) {
      setErrorMsg(validationError);
      if (videoRef.current) videoRef.current.value = '';
      return;
    }
    clearImage();
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
    setErrorMsg(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onEnsureFullscreen();
    if (!caption.trim() && !imageFile && !videoFile) return;
    onStartUpload({
      caption,
      imageFile,
      videoFile,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => {
        onEnsureFullscreen();
        onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#211738] border-0 p-4 sm:p-5 space-y-3.5 shadow-[0_-12px_40px_rgba(0,0,0,0.5)] max-h-[88dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#F4F0FD]">Create Post</h2>
          <button
            type="button"
            onClick={() => {
              onEnsureFullscreen();
              onClose();
            }}
            aria-label="Close post composer"
            className="w-8 h-8 rounded-full bg-[#2B1F47] hover:bg-[#3A2B60] text-[#D8CCF4] flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Text Box */}
        <div className="flex items-start gap-2.5">
          <img
            src={myAccount.profilePicture || '/hiraya-emblem.svg'}
            alt={myAccount.displayName}
            className="w-9 h-9 rounded-full object-cover shrink-0"
          />
          <textarea
            {...NO_AUTOFILL_INPUT_PROPS}
            rows={3}
            maxLength={2000}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={`What's on your mind, ${myAccount.displayName}?`}
            className="flex-1 min-w-0 px-3.5 py-2.5 text-xs sm:text-[13px] rounded-2xl bg-[#2B1F47] border-0 text-[#F4F0FD] placeholder-[#9F8EC7] focus:outline-none"
          />
        </div>

        {imagePreview && (
          <div className="relative inline-block">
            <img
              src={imagePreview}
              alt="Post preview"
              className="max-h-52 rounded-2xl object-contain bg-[#120C1F]"
            />
            <button
              type="button"
              onClick={clearImage}
              className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#EF4444] text-white flex items-center justify-center cursor-pointer"
              aria-label="Remove image"
            >
              <X size={11} />
            </button>
          </div>
        )}

        {videoPreview && (
          <div className="relative inline-block max-w-full">
            <video
              src={videoPreview}
              controls
              playsInline
              muted
              className="max-h-56 rounded-2xl bg-black"
            />
            <button
              type="button"
              onClick={clearVideo}
              className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#EF4444] text-white flex items-center justify-center cursor-pointer"
              aria-label="Remove video"
            >
              <X size={11} />
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-[#4C1D2F] px-3 py-2 text-[11px] text-[#FECDD3]">
            {errorMsg}
          </div>
        )}

        {/* Animated Gallery & Video Icons Only + Post CTA */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onEnsureFullscreen();
                galleryRef.current?.click();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#2B1F47] hover:bg-[#38295B] text-xs font-bold text-[#C4B5FD] cursor-pointer active:scale-95 transition-transform"
            >
              <ImagePlus size={17} className="hiraya-media-icon-gallery text-[#A855F7]" />
              <span>Gallery</span>
            </button>
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => {
                onEnsureFullscreen();
                videoRef.current?.click();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#2B1F47] hover:bg-[#38295B] text-xs font-bold text-[#F472B6] cursor-pointer active:scale-95 transition-transform"
            >
              <Video size={17} className="hiraya-media-icon-video text-[#EC4899]" />
              <span>Video</span>
            </button>
            <input
              ref={videoRef}
              type="file"
              accept="video/*"
              onChange={handleVideoPick}
              className="hidden"
            />
          </div>

          <button
            type="submit"
            disabled={!caption.trim() && !imageFile && !videoFile}
            className="bg-gradient-to-r from-[#7C3AED] via-[#DB2777] to-[#F59E0B] text-white inline-flex items-center gap-1.5 px-5 py-2 min-h-[38px] rounded-full text-xs font-bold disabled:opacity-45 cursor-pointer"
          >
            <span>Post</span>
          </button>
        </div>
      </form>
    </div>
  );
});

export const MediaFeedSection = memo(function MediaFeedSection({
  myAccount,
  isAdmin,
  posts,
  wallet,
  currentLimit,
  onLoadMore,
  onEnlargeImage,
  onSelectMemberByUid,
  onMessageMemberByUid,
  onNavigateWallet,
  onLeaveMedia,
}: MediaFeedSectionProps) {
  const [activeTab, setActiveTab] = useState<MediaNavTab>('post');
  const [composeMode, setComposeMode] = useState<'closed' | 'default' | 'video'>(
    'closed'
  );
  const [uploadState, setUploadState] = useState<UploadRingState>({
    active: false,
    progress: 0,
  });
  const [giftTargetPost, setGiftTargetPost] = useState<MediaPost | null>(null);
  const [feedToast, setFeedToast] = useState<string | null>(null);
  const isLeavingRef = useRef(false);

  const ensureFullscreen = useCallback(() => {
    if (!isLeavingRef.current) {
      void enterFullscreenSafe();
    }
  }, []);

  // Enter fullscreen upon arriving in Media and restore it after native file picker / focus return
  useEffect(() => {
    isLeavingRef.current = false;
    ensureFullscreen();
    const handleRestore = () => {
      ensureFullscreen();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        ensureFullscreen();
      }
    };
    window.addEventListener('focus', handleRestore);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleRestore);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [ensureFullscreen]);

  const showToast = useCallback((msg: string) => {
    setFeedToast(msg);
    window.setTimeout(() => {
      setFeedToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Split posts cleanly: Video posts go to Video tab, text/image posts go to Post tab
  const postTabItems = useMemo(
    () => posts.filter((p) => !p.videoUrl),
    [posts]
  );
  const videoTabItems = useMemo(
    () => posts.filter((p) => Boolean(p.videoUrl)),
    [posts]
  );

  const handleStartBackgroundUpload = useCallback(
    async (draft: PendingUploadDraft) => {
      if (uploadState.active) return;
      if (myAccount.isMuted && !isAdmin) {
        showToast('Your account is currently muted.');
        return;
      }

      setUploadState({ active: true, progress: 6 });

      let ticker: number | null = null;
      const startSmoothTicker = (ceiling: number) => {
        if (ticker) window.clearInterval(ticker);
        ticker = window.setInterval(() => {
          setUploadState((prev) => {
            if (!prev.active || prev.progress >= ceiling) return prev;
            return { active: true, progress: prev.progress + 3 };
          });
        }, 220);
      };
      const stopTicker = () => {
        if (ticker) {
          window.clearInterval(ticker);
          ticker = null;
        }
      };

      try {
        startSmoothTicker(24);
        const imageBase64 = draft.imageFile
          ? await readSmallImageAsBase64(draft.imageFile)
          : undefined;
        const mod = await analyzeContentWithGemini({
          text: draft.caption,
          imageBase64,
          imageMimeType: draft.imageFile?.type,
          contextType: 'media_post',
        }).catch(() => ({
          configured: false,
          decision: 'allow' as const,
          blocked: false,
          confidence: 0,
          reason: '',
        }));

        if (mod.blocked) {
          stopTicker();
          await queueModerationItem({
            targetUid: myAccount.uid,
            targetUsername: myAccount.username,
            contentType: 'media_post',
            contentId: 'blocked_draft',
            excerpt: draft.caption.slice(0, 200),
            mediaUrl: '',
            aiDecision: 'block',
            aiReason: mod.reason || 'Blocked by HIRAYA content filter.',
            aiConfidence: mod.confidence || 0.9,
            status: 'removed',
            reviewedByUid: 'gemini-auto',
          }).catch(() => {});
          setUploadState({ active: false, progress: 0 });
          showToast(`Post blocked: ${mod.reason}`);
          return;
        }

        let imageUrl = '';
        let videoUrl = '';

        if (draft.imageFile) {
          setUploadState({ active: true, progress: 35 });
          startSmoothTicker(84);
          imageUrl = await uploadChatImage(myAccount.uid, draft.imageFile);
          stopTicker();
        } else if (draft.videoFile) {
          stopTicker();
          setUploadState({ active: true, progress: 20 });
          videoUrl = await uploadChatVideo(myAccount.uid, draft.videoFile, (pct) => {
            const mapped = Math.min(92, Math.max(20, Math.round(20 + pct * 0.72)));
            setUploadState({ active: true, progress: mapped });
          });
        } else {
          stopTicker();
          setUploadState({ active: true, progress: 65 });
        }

        setUploadState({ active: true, progress: 94 });
        const postId = await createMediaPost({
          author: myAccount,
          caption: draft.caption,
          imageUrl,
          videoUrl,
        });

        if (mod.decision === 'review') {
          await queueModerationItem({
            targetUid: myAccount.uid,
            targetUsername: myAccount.username,
            contentType: 'media_post',
            contentId: postId,
            excerpt: draft.caption.slice(0, 200),
            mediaUrl: imageUrl || videoUrl,
            aiDecision: 'review',
            aiReason: mod.reason || 'Flagged for admin review.',
            aiConfidence: mod.confidence || 0.65,
            status: 'pending_review',
            reviewedByUid: '',
          }).catch(() => {});
        }

        setUploadState({ active: true, progress: 100 });
        window.setTimeout(() => {
          setUploadState({ active: false, progress: 0 });
          setActiveTab(videoUrl ? 'video' : 'post');
          showToast(videoUrl ? 'Video posted!' : 'Post published!');
        }, 450);
      } catch (err) {
        stopTicker();
        setUploadState({ active: false, progress: 0 });
        showToast(
          err instanceof Error ? err.message : 'Unable to upload post.'
        );
      }
    },
    [uploadState.active, myAccount, isAdmin, showToast]
  );

  // SVG circular progress ring geometry around top-right Create Post icon
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (uploadState.progress / 100) * ringCircumference;

  return (
    <section
      id="media-feed"
      onPointerDownCapture={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-leave-media="true"]')) return;
        ensureFullscreen();
      }}
      onClickCapture={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-leave-media="true"]')) return;
        ensureFullscreen();
      }}
      className="fixed inset-0 w-screen h-[100dvh] z-30 bg-[#160F26] text-[#F4F0FD] flex flex-col overflow-hidden"
    >
      {/* Top Bar: Left Leave Icon | Center Two-Tab Nav (Post & Video) | Right Create Post Icon + Upload Ring */}
      <header
        className={`z-30 shrink-0 px-3 pt-[max(env(safe-area-inset-top),0.55rem)] pb-2.5 flex items-center justify-between gap-2 ${
          activeTab === 'video'
            ? 'absolute top-0 inset-x-0 bg-gradient-to-b from-black/75 via-black/35 to-transparent'
            : 'bg-[#160F26]'
        }`}
      >
        {/* Top-Left Small Leave Icon (only action that exits Media fullscreen) */}
        <button
          type="button"
          data-leave-media="true"
          onClick={() => {
            isLeavingRef.current = true;
            onLeaveMedia();
          }}
          aria-label="Leave Media"
          title="Leave"
          className="w-8 h-8 rounded-full bg-[#24193E]/90 hover:bg-[#322354] text-[#E9D5FF] flex items-center justify-center cursor-pointer active:scale-90 transition-transform shrink-0"
        >
          <ArrowLeft size={16} />
        </button>

        {/* ONLY TWO Navigation Tabs: Post & Video */}
        <nav
          aria-label="Media Navigation"
          className="inline-flex items-center p-1 rounded-full bg-[#211738]/90 backdrop-blur-md gap-1"
        >
          <button
            type="button"
            onClick={() => {
              void enterFullscreenSafe();
              setActiveTab('post');
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'post'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
                : 'text-[#B7A7DB] hover:text-white'
            }`}
          >
            Post
          </button>

          <button
            type="button"
            onClick={() => {
              void enterFullscreenSafe();
              setActiveTab('video');
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'video'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white'
                : 'text-[#B7A7DB] hover:text-white'
            }`}
          >
            Video
          </button>
        </nav>

        {/* Top-Right Create Post Icon with Circular Progress Ring & Percentage */}
        <button
          type="button"
          onClick={() => {
            ensureFullscreen();
            if (uploadState.active) {
              showToast(`Uploading post... ${uploadState.progress}%`);
              return;
            }
            setComposeMode(activeTab === 'video' ? 'video' : 'default');
          }}
          aria-label={
            uploadState.active
              ? `Uploading post ${uploadState.progress}%`
              : 'Create post'
          }
          title={
            uploadState.active
              ? `Uploading ${uploadState.progress}%`
              : 'Create Post'
          }
          className="relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0"
        >
          {uploadState.active ? (
            <>
              <svg
                width="40"
                height="40"
                viewBox="0 0 40 40"
                className="absolute inset-0 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="20"
                  cy="20"
                  r={ringRadius}
                  fill="#211738"
                  stroke="rgba(168,85,247,0.28)"
                  strokeWidth="3"
                />
                <circle
                  cx="20"
                  cy="20"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#hirayaUploadRingGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-[stroke-dashoffset] duration-150"
                />
                <defs>
                  <linearGradient
                    id="hirayaUploadRingGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#A855F7" />
                    <stop offset="55%" stopColor="#EC4899" />
                    <stop offset="100%" stopColor="#FBBF24" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="relative z-10 text-[10px] font-extrabold text-white tabular-nums leading-none">
                {uploadState.progress}%
              </span>
            </>
          ) : (
            <span className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#7C3AED] via-[#DB2777] to-[#F59E0B] text-white flex items-center justify-center shadow-md">
              <Plus size={18} />
            </span>
          )}
        </button>
      </header>

      {feedToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-[#2D1D48]/95 text-[#FDE68A] text-xs font-bold shadow-lg whitespace-nowrap pointer-events-none">
          {feedToast}
        </div>
      )}

      {/* Main Content Switch: Post Feed vs Fullscreen Scrollable Video Feed */}
      {activeTab === 'post' ? (
        <div className="flex-1 overflow-y-auto pb-[max(env(safe-area-inset-bottom),1.5rem)]">
          <div className="max-w-[600px] mx-auto px-0 sm:px-4 space-y-2.5 pt-1">
            {postTabItems.length > 0 ? (
              <>
                {postTabItems.map((post) => (
                  <MediaPostCard
                    key={post.id}
                    post={post}
                    myAccount={myAccount}
                    isAdmin={isAdmin}
                    onEnlargeImage={onEnlargeImage}
                    onSelectMemberByUid={onSelectMemberByUid}
                    onMessageMemberByUid={onMessageMemberByUid}
                    onOpenGift={setGiftTargetPost}
                  />
                ))}

                {posts.length >= currentLimit && (
                  <div className="text-center py-3">
                    <button
                      type="button"
                      onClick={onLoadMore}
                      className="px-4 py-2 rounded-full bg-[#211738] hover:bg-[#2B1F47] border-0 text-xs font-bold text-[#D8B4FE] cursor-pointer"
                    >
                      Load More
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="mx-3 sm:mx-0 mt-6 rounded-2xl bg-[#211738] border-0 p-8 text-center space-y-3">
                <p className="text-sm font-bold text-[#F4F0FD]">No posts yet</p>
                <button
                  type="button"
                  onClick={() => {
                    ensureFullscreen();
                    setComposeMode('default');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus size={14} />
                  <span>New Post</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <FullscreenMediaVideoTab
          videoPosts={videoTabItems}
          myAccount={myAccount}
          isAdmin={isAdmin}
          onSelectMemberByUid={onSelectMemberByUid}
          onOpenGift={setGiftTargetPost}
          onOpenCreateVideo={() => {
            ensureFullscreen();
            setComposeMode('video');
          }}
        />
      )}

      {/* Create Post Modal (closes immediately on Post, uploads in background) */}
      {composeMode !== 'closed' && (
        <MediaFeedPostComposerModal
          myAccount={myAccount}
          initialMode={composeMode === 'video' ? 'video' : 'default'}
          onClose={() => {
            ensureFullscreen();
            setComposeMode('closed');
          }}
          onStartUpload={(draft) => void handleStartBackgroundUpload(draft)}
          onEnsureFullscreen={ensureFullscreen}
        />
      )}

      {/* Borderless Gift Picker Modal */}
      {giftTargetPost && (
        <MediaGiftModal
          post={giftTargetPost}
          myAccount={myAccount}
          wallet={wallet}
          onClose={() => {
            ensureFullscreen();
            setGiftTargetPost(null);
          }}
          onNavigateWallet={onNavigateWallet}
          onGiftSent={showToast}
        />
      )}
    </section>
  );
});
