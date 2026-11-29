import {
  memo,
  useCallback,
  useState,
  useRef,
  useEffect,
  useMemo,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import { NO_AUTOFILL_TEXT_INPUT_PROPS } from '../utils/noAutofillInputProps';
import {
  ArrowDown,
  CornerUpLeft,
  ImagePlus,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  ShieldAlert,
  Smile,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type {
  GroupMessage,
  MemberDirectoryProfile,
  UserAccount,
} from '../types/community';
import {
  sendGroupMessage,
  softDeleteGroupMessage,
  submitModerationReport,
} from '../services/communityService';
import {
  formatVideoBytes,
  uploadChatImage,
  uploadChatVideo,
  validateVideoFile,
} from '../services/storageService';
import { TnoVideoPlayer } from './TnoVideoPlayer';
import type { LightboxImage } from '../utils/lightbox';
import { useKeyboardInsetPx } from '../utils/viewportStabilizer';

const QUICK_EMOJIS = [
  '👑',
  '🔥',
  '❤️',
  '🖤',
  '⚔️',
  '👏',
  '🙌',
  '😂',
  '🫡',
  '✨',
  '🎉',
  '💯',
];

interface GroupChatSectionProps {
  myAccount: UserAccount | null;
  isAdmin: boolean;
  messages: GroupMessage[];
  members: MemberDirectoryProfile[];
  currentLimit: number;
  onLoadOlder: () => void;
  onOpenAuth: () => void;
  onEnlargeImage: (img: LightboxImage) => void;
  onSelectMemberByUid: (uid: string) => void;
  embedded?: boolean;
}

const GroupMessageRow = memo(function GroupMessageRow({
  msg,
  isFirstInGroup,
  isLastInGroup,
  isFirstMessage,
  isMine,
  canDelete,
  isSenderOnline,
  onSelectMemberByUid,
  onEnlargeImage,
  onReply,
  onDelete,
  onReport,
}: {
  msg: GroupMessage;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  isFirstMessage: boolean;
  isMine: boolean;
  canDelete: boolean;
  isSenderOnline: boolean;
  onSelectMemberByUid: (uid: string) => void;
  onEnlargeImage: (img: LightboxImage) => void;
  onReply: (msg: GroupMessage) => void;
  onDelete: (msg: GroupMessage) => void;
  onReport: (msg: GroupMessage) => void;
}) {
  const bubbleRadiusClass = isMine
    ? `${isFirstInGroup ? 'rounded-tr-2xl' : 'rounded-tr-md'} ${
        isLastInGroup ? 'rounded-br-2xl' : 'rounded-br-md'
      } rounded-l-2xl`
    : `${isFirstInGroup ? 'rounded-tl-2xl' : 'rounded-tl-md'} ${
        isLastInGroup ? 'rounded-bl-2xl' : 'rounded-bl-md'
      } rounded-r-2xl`;

  return (
    <div
      className={`hiraya-cv-auto ${isFirstInGroup && !isFirstMessage ? 'mt-3' : 'mt-0.5'} flex items-end gap-2 ${
        isMine ? 'justify-end' : 'justify-start'
      }`}
    >
      {!isMine &&
        (isLastInGroup ? (
          <button
            type="button"
            onClick={() => onSelectMemberByUid(msg.senderUid)}
            className="relative shrink-0 cursor-pointer mb-0.5"
            title={`View ${msg.senderDisplayName}'s profile`}
          >
            <img
              src={msg.senderAvatar || '/hiraya-emblem.svg'}
              alt={msg.senderDisplayName}
              loading="lazy"
              decoding="async"
              className="w-7 h-7 rounded-full object-cover border border-white/15"
            />
            {isSenderOnline && (
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#10B981] border border-[#191627]" />
            )}
          </button>
        ) : (
          <div className="w-7 shrink-0" aria-hidden="true" />
        ))}

      <div
        className={`max-w-[78%] sm:max-w-[66%] flex flex-col ${
          isMine ? 'items-end' : 'items-start'
        }`}
      >
        {!isMine && isFirstInGroup && (
          <button
            type="button"
            onClick={() => onSelectMemberByUid(msg.senderUid)}
            className="ml-2 mb-0.5 text-[10px] font-semibold text-[#C4B5FD] hover:text-[#FBBF24] cursor-pointer"
          >
            {msg.senderDisplayName} ·{' '}
            <span className="text-[#9B95B0] font-normal">
              {msg.senderRole}
            </span>
          </button>
        )}

        <div
          className={`group/msg relative px-3 py-1.5 ${bubbleRadiusClass} ${
            isMine
              ? 'bg-gradient-to-br from-[#7C3AED] to-[#EC4899] text-white shadow-sm'
              : 'bg-[#282438] border border-white/10 text-[#F8FAFC]'
          }`}
        >
          {msg.replyToId && !msg.isDeleted && (
            <div
              className={`mb-1 px-2 py-1 rounded-lg text-[10px] ${
                isMine
                  ? 'bg-black/20 text-white/95'
                  : 'bg-[#1B1829] text-[#B8B2CC]'
              }`}
            >
              <p className={`font-semibold ${isMine ? 'text-[#FDE68A]' : 'text-[#C4B5FD]'}`}>
                {msg.replyToSender}
              </p>
              <p className="truncate">{msg.replyToText}</p>
            </div>
          )}

          {msg.isDeleted ? (
            <p className="text-xs italic opacity-70">Message unsent</p>
          ) : (
            <>
              {msg.text && (
                <p className="text-[13px] whitespace-pre-wrap break-words leading-snug">
                  {msg.text}
                </p>
              )}
              {msg.imageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onEnlargeImage({
                      src: msg.imageUrl,
                      title: msg.senderDisplayName,
                      subtitle: `@${msg.senderUsername} · Group Chat`,
                    })
                  }
                  className="mt-1 block rounded-xl overflow-hidden cursor-zoom-in"
                >
                  <img
                    src={msg.imageUrl}
                    alt="Chat attachment"
                    className="max-h-52 w-auto object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                </button>
              )}
              {msg.videoUrl && (
                <TnoVideoPlayer
                  src={msg.videoUrl}
                  className="mt-1 max-h-60 max-w-full rounded-xl bg-black"
                />
              )}
            </>
          )}
        </div>

        {(isLastInGroup || !msg.isDeleted) && (
          <div
            className={`flex items-center gap-2 px-1 mt-0.5 text-[9px] text-[#9B95B0] ${
              isLastInGroup
                ? 'opacity-90'
                : 'opacity-0 hover:opacity-100 focus-within:opacity-100'
            } transition-opacity`}
          >
            {isLastInGroup && msg.createdAt && (
              <span>
                {msg.createdAt.toDate().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
            {!msg.isDeleted && (
              <button
                type="button"
                onClick={() => onReply(msg)}
                className="inline-flex items-center gap-0.5 hover:text-[#FBBF24] cursor-pointer"
              >
                <CornerUpLeft size={9} />
                <span>Reply</span>
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => onDelete(msg)}
                className="inline-flex items-center gap-0.5 hover:text-[#DC2626] cursor-pointer"
              >
                <Trash2 size={9} />
              </button>
            )}
            {!isMine && !msg.isDeleted && (
              <button
                type="button"
                onClick={() => onReport(msg)}
                className="inline-flex items-center gap-0.5 hover:text-[#DC2626] cursor-pointer"
                aria-label="Report"
              >
                <ShieldAlert size={9} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

const GroupChatComposer = memo(function GroupChatComposer({
  myAccount,
  isAdmin,
  replyTo,
  onClearReply,
  onAfterSend,
  externalError,
  externalNotice,
  onClearFeedback,
}: {
  myAccount: UserAccount;
  isAdmin: boolean;
  replyTo: GroupMessage | null;
  onClearReply: () => void;
  onAfterSend: () => void;
  externalError: string | null;
  externalNotice: string | null;
  onClearFeedback: () => void;
}) {
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string>('');
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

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
    if (fileRef.current) fileRef.current.value = '';
  };

  const clearVideo = () => {
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(null);
    setVideoPreview('');
    setVideoProgress(null);
    if (videoRef.current) videoRef.current.value = '';
  };

  const handleImagePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearVideo();
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setLocalError(null);
  };

  const handleVideoPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationError = validateVideoFile(file);
    if (validationError) {
      setLocalError(validationError);
      if (videoRef.current) videoRef.current.value = '';
      return;
    }
    clearImage();
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
    setLocalError(null);
  };

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault();
    if (myAccount.isMuted && !isAdmin) {
      setLocalError('You are currently muted in group chat by an administrator.');
      return;
    }
    if (!text.trim() && !imageFile && !videoFile) return;

    setSending(true);
    setLocalError(null);
    onClearFeedback();
    try {
      let imageUrl = '';
      let videoUrl = '';
      if (imageFile) {
        imageUrl = await uploadChatImage(myAccount.uid, imageFile);
      } else if (videoFile) {
        setVideoProgress(5);
        videoUrl = await uploadChatVideo(myAccount.uid, videoFile, (pct) =>
          setVideoProgress(pct)
        );
      }
      await sendGroupMessage({
        sender: myAccount,
        text,
        imageUrl,
        videoUrl,
        replyTo,
      });
      setText('');
      onClearReply();
      clearImage();
      clearVideo();
      setShowEmoji(false);
      onAfterSend();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to send message.'
      );
    } finally {
      setSending(false);
      setVideoProgress(null);
    }
  };

  const activeError = localError || externalError;

  return (
    <div className="border-t border-white/10 bg-[#221E32] px-3 py-2 space-y-1.5 shrink-0">
      {activeError && (
        <p className="text-[11px] text-[#FDA4AF] px-1">{activeError}</p>
      )}
      {externalNotice && (
        <p className="text-[11px] text-[#34D399] px-1">{externalNotice}</p>
      )}

      {replyTo && (
        <div className="flex items-center justify-between gap-2 px-3 py-1 rounded-xl bg-[#191627] border border-white/10 text-[11px]">
          <div className="min-w-0 truncate">
            <span className="font-semibold text-[#C4B5FD]">
              Replying to {replyTo.senderDisplayName}:{' '}
            </span>
            <span className="text-[#B8B2CC]">
              {replyTo.text || (replyTo.videoUrl ? '[Video]' : '[Photo]')}
            </span>
          </div>
          <button
            type="button"
            onClick={onClearReply}
            className="text-[#9B95B0] hover:text-white cursor-pointer"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {imagePreview && (
        <div className="relative inline-block">
          <img
            src={imagePreview}
            alt="Attachment preview"
            className="h-16 w-auto rounded-xl border border-white/15 object-cover"
          />
          <button
            type="button"
            onClick={clearImage}
            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#EF4444] text-white flex items-center justify-center cursor-pointer"
          >
            <X size={10} />
          </button>
        </div>
      )}

      {videoPreview && (
        <div className="relative inline-block">
          <video
            src={videoPreview}
            muted
            playsInline
            controls
            className="h-20 rounded-xl border border-white/15 bg-black"
          />
          <button
            type="button"
            onClick={clearVideo}
            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#EF4444] text-white flex items-center justify-center cursor-pointer"
          >
            <X size={10} />
          </button>
        </div>
      )}

      {videoProgress !== null && (
        <div className="space-y-1 px-1">
          <p className="text-[11px] text-[#C4B5FD] font-semibold tabular-nums">
            Uploading video
            {videoFile ? ` (${formatVideoBytes(videoFile.size)})` : ''}...{' '}
            {videoProgress}%
          </p>
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] transition-[width] duration-150"
              style={{ width: `${videoProgress}%` }}
            />
          </div>
        </div>
      )}

      {showEmoji && (
        <div className="flex flex-wrap gap-1 p-1.5 rounded-xl bg-[#191627] border border-white/10">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setText((prev) => `${prev}${emoji}`)}
              className="w-7 h-7 rounded-lg hover:bg-white/10 text-sm flex items-center justify-center cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {myAccount.isMuted && !isAdmin ? (
        <div className="rounded-xl bg-[#3B0F26] border border-[#F43F5E]/40 p-2 text-center text-xs text-[#FECDD3]">
          Your chat messaging is currently muted by a HIRAYA administrator.
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach photo"
            className="w-8 h-8 rounded-full hover:bg-white/8 text-[#C4B5FD] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ImagePlus size={17} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => videoRef.current?.click()}
            aria-label="Attach video"
            className="w-8 h-8 rounded-full hover:bg-white/8 text-[#F472B6] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Video size={17} />
          </button>
          <input
            ref={videoRef}
            type="file"
            accept="video/*"
            onChange={handleVideoPick}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setShowEmoji((v) => !v)}
            aria-label="Toggle emoji picker"
            className="w-8 h-8 rounded-full hover:bg-white/8 text-[#FBBF24] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Smile size={17} />
          </button>

          <input
            {...NO_AUTOFILL_TEXT_INPUT_PROPS}
            enterKeyHint="send"
            name="hiraya_group_chat_msg"
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Aa"
            className="flex-1 min-w-0 px-3.5 py-1.5 text-xs sm:text-[13px] rounded-full bg-[#161423] border border-white/15 text-white placeholder-[#9B95B0] focus:outline-none focus:border-[#A855F7]"
          />

          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={sending || (!text.trim() && !imageFile && !videoFile)}
            aria-label="Send message"
            className="tno-nav-active w-8 h-8 rounded-full text-white inline-flex items-center justify-center disabled:opacity-45 shrink-0 cursor-pointer"
          >
            {sending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Send size={14} />
            )}
          </button>
        </div>
      )}
    </div>
  );
});

export const GroupChatSection = memo(function GroupChatSection({
  myAccount,
  isAdmin,
  messages,
  members,
  currentLimit,
  onLoadOlder,
  onOpenAuth,
  onEnlargeImage,
  onSelectMemberByUid,
  embedded = false,
}: GroupChatSectionProps) {
  const [replyTo, setReplyTo] = useState<GroupMessage | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const kbInsetPx = useKeyboardInsetPx();

  const listRef = useRef<HTMLDivElement>(null);
  const initialScrolledRef = useRef(false);

  const onlineMembers = useMemo(
    () => members.filter((m) => m.isOnline),
    [members]
  );

  const onlineUids = useMemo(
    () => new Set(onlineMembers.map((m) => m.uid)),
    [onlineMembers]
  );

  const isApproved = Boolean(
    myAccount && (myAccount.accountStatus === 'approved' || isAdmin)
  );

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (!initialScrolledRef.current && messages.length > 0) {
      el.scrollTop = el.scrollHeight;
      initialScrolledRef.current = true;
      return;
    }
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 140) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 180);
  }, []);

  const scrollToLatest = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'auto' });
  }, []);

  const handleAfterSend = useCallback(() => {
    requestAnimationFrame(scrollToLatest);
  }, [scrollToLatest]);

  const handleClearReply = useCallback(() => setReplyTo(null), []);
  const handleClearFeedback = useCallback(() => {
    setErrorMsg(null);
    setNoticeMsg(null);
  }, []);

  const handleDeleteMessage = useCallback(async (msg: GroupMessage) => {
    try {
      await softDeleteGroupMessage(msg.id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to remove message.'
      );
    }
  }, []);

  const handleReportMessage = useCallback(
    async (msg: GroupMessage) => {
      if (!myAccount) return;
      try {
        await submitModerationReport({
          reporter: myAccount,
          targetUid: msg.senderUid,
          targetLabel: `@${msg.senderUsername}: ${msg.text.slice(0, 60)}`,
          targetType: 'group_message',
          targetId: msg.id,
          reason: 'Reported from HIRAYA Community Group Chat',
        });
        setErrorMsg(null);
        setNoticeMsg('Message flagged for HIRAYA Admin review.');
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to submit report.'
        );
      }
    },
    [myAccount]
  );

  if (!myAccount || !isApproved) {
    return (
      <section className="py-8">
        <div className="max-w-md mx-auto px-4">
          <div className="rounded-2xl bg-[#221E32] border border-white/10 shadow-sm p-6 text-center space-y-3">
            <div className="w-11 h-11 mx-auto rounded-full bg-[#191627] border border-white/15 flex items-center justify-center">
              <Lock size={20} className="text-[#C4B5FD]" />
            </div>
            <h1 className="text-lg font-bold bg-gradient-to-r from-[#FFF7D6] via-[#FDE047] to-[#EC4899] bg-clip-text text-transparent">
              HIRAYA Community Group Chat
            </h1>
            <p className="text-xs text-[#B8B2CC] leading-relaxed">
              {!myAccount
                ? 'Sign in or create an approved HIRAYA account to access the live community group chat.'
                : 'Your account is currently awaiting administrator approval before you can enter HIRAYA Community Group Chat.'}
            </p>
            {!myAccount && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="tno-nav-active px-5 py-2 rounded-full text-xs font-semibold text-white cursor-pointer"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="family-group-chat"
      className={embedded ? '' : 'py-3 sm:py-5'}
    >
      <div
        className={
          embedded
            ? 'max-w-[1000px] mx-auto px-2 sm:px-4'
            : 'max-w-[900px] mx-auto px-2 sm:px-4'
        }
      >
        <div
          style={
            kbInsetPx > 0
              ? {
                  height: `calc(var(--hiraya-stable-h, 100dvh) - ${
                    embedded ? '9.2rem' : '6.2rem'
                  } - ${kbInsetPx}px)`,
                }
              : undefined
          }
          className={`rounded-2xl bg-[#221E32] border border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.45)] flex flex-col min-h-[300px] overflow-hidden ${
            kbInsetPx > 0
              ? ''
              : embedded
              ? 'h-[calc(100dvh-14.2rem)] sm:h-[calc(100dvh-14.8rem)]'
              : 'h-[calc(100dvh-11.2rem)] sm:h-[calc(100dvh-11.8rem)]'
          }`}
        >
          {/* Messenger Top Bar */}
          <div className="px-3.5 py-2.5 border-b border-white/10 bg-[#221E32] flex items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <img
                  src="/hiraya-emblem.svg"
                  alt="HIRAYA Community Chat"
                  className="w-9 h-9 rounded-full object-cover border border-white/15"
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#221E32]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xs sm:text-sm font-bold text-white truncate">
                  HIRAYA Community Chat
                </h1>
                <p className="text-[10px] text-[#34D399] font-medium">
                  {onlineUids.size} active now
                </p>
              </div>
            </div>

            {messages.length >= currentLimit && (
              <button
                type="button"
                onClick={onLoadOlder}
                className="px-3 py-1 rounded-full bg-[#191627] border border-white/15 hover:border-[#A855F7] text-[10px] font-semibold text-[#C4B5FD] shrink-0 cursor-pointer"
              >
                Load Older
              </button>
            )}
          </div>

          {/* Messenger Active Now Strip */}
          {onlineMembers.length > 0 && (
            <div className="px-3 py-2 border-b border-white/10 bg-[#1B1829] flex items-center gap-3 overflow-x-auto no-scrollbar shrink-0">
              {onlineMembers.slice(0, 16).map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() => onSelectMemberByUid(m.uid)}
                  className="flex flex-col items-center gap-1 shrink-0 w-12 group cursor-pointer"
                  title={m.displayName}
                >
                  <div className="relative">
                    <img
                      src={m.profilePicture || '/hiraya-emblem.svg'}
                      alt={m.displayName}
                      className="w-9 h-9 rounded-full object-cover border border-white/15 group-hover:border-[#A855F7]"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#1B1829]" />
                  </div>
                  <span className="text-[10px] text-[#B8B2CC] group-hover:text-white truncate w-full text-center">
                    {m.displayName.split(' ')[0]}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Grouped Messenger Message Feed */}
          <div
            ref={listRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto overscroll-contain px-3 sm:px-4 py-3 bg-[#191627]"
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-2 text-[#B8B2CC]">
                <MessageCircle size={26} className="text-[#C4B5FD]/60" />
                <p className="text-xs">
                  No messages yet. Say hello to the HIRAYA community!
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : null;
                const next = idx < messages.length - 1 ? messages[idx + 1] : null;
                const isFirstInGroup = prev?.senderUid !== msg.senderUid;
                const isLastInGroup = next?.senderUid !== msg.senderUid;
                const isMine = msg.senderUid === myAccount.uid;
                const canDelete = !msg.isDeleted && (isMine || isAdmin);
                const isSenderOnline = onlineUids.has(msg.senderUid);

                return (
                  <GroupMessageRow
                    key={msg.id}
                    msg={msg}
                    isFirstInGroup={isFirstInGroup}
                    isLastInGroup={isLastInGroup}
                    isFirstMessage={idx === 0}
                    isMine={isMine}
                    canDelete={canDelete}
                    isSenderOnline={isSenderOnline}
                    onSelectMemberByUid={onSelectMemberByUid}
                    onEnlargeImage={onEnlargeImage}
                    onReply={setReplyTo}
                    onDelete={handleDeleteMessage}
                    onReport={handleReportMessage}
                  />
                );
              })
            )}
          </div>

          {showScrollBottom && (
            <div className="relative z-20 flex justify-center -mt-9 mb-2 pointer-events-none">
              <button
                type="button"
                onClick={scrollToLatest}
                className="pointer-events-auto inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#221E32] border border-white/15 text-[10px] font-semibold text-[#FBBF24] shadow-md cursor-pointer"
              >
                <ArrowDown size={11} />
                <span>Latest</span>
              </button>
            </div>
          )}

          {/* Messenger Sticky Bottom Composer */}
          <GroupChatComposer
            myAccount={myAccount}
            isAdmin={isAdmin}
            replyTo={replyTo}
            onClearReply={handleClearReply}
            onAfterSend={handleAfterSend}
            externalError={errorMsg}
            externalNotice={noticeMsg}
            onClearFeedback={handleClearFeedback}
          />
        </div>
      </div>
    </section>
  );
});
