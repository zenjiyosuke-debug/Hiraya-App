import {
  memo,
  useCallback,
  useState,
  useEffect,
  useRef,
  useMemo,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import {
  NO_AUTOFILL_INPUT_PROPS,
  NO_AUTOFILL_TEXT_INPUT_PROPS,
} from '../utils/noAutofillInputProps';
import {
  ArrowLeft,
  Ban,
  ImagePlus,
  Loader2,
  Lock,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  Smile,
  Trash2,
  Unlock,
  Video,
  X,
} from 'lucide-react';
import type {
  Conversation,
  DirectMessage,
  MemberDirectoryProfile,
  UserAccount,
} from '../types/community';
import {
  getConversationId,
  markConversationRead,
  sendDirectMessage,
  softDeleteDirectMessage,
  submitModerationReport,
  subscribeConversationMessages,
  toggleConversationBlock,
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

const DM_EMOJIS = ['❤️', '🔥', '👑', '😊', '😂', '👏', '🙌', '🙏', '✨', '🫡'];

interface DirectMessagesSectionProps {
  myAccount: UserAccount | null;
  isAdmin: boolean;
  members: MemberDirectoryProfile[];
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string | null) => void;
  onStartChatWithMember: (member: MemberDirectoryProfile) => Promise<void>;
  onOpenAuth: () => void;
  onEnlargeImage: (img: LightboxImage) => void;
  embedded?: boolean;
  onSwitchToGroupChat?: () => void;
  groupOnlineCount?: number;
}

type OtherParticipantProfile = {
  uid: string;
  username: string;
  displayName: string;
  profilePicture: string;
  bigoId: string;
  familyRole: UserAccount['familyRole'];
};

const DirectMessageRow = memo(function DirectMessageRow({
  msg,
  isFirstInGroup,
  isLastInGroup,
  isFirstMessage,
  isMine,
  myDisplayName,
  otherParticipant,
  activeConversationId,
  onEnlargeImage,
}: {
  msg: DirectMessage;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  isFirstMessage: boolean;
  isMine: boolean;
  myDisplayName: string;
  otherParticipant: OtherParticipantProfile;
  activeConversationId: string | null;
  onEnlargeImage: (img: LightboxImage) => void;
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
      className={`hiraya-cv-auto ${
        isFirstInGroup && !isFirstMessage ? 'mt-2.5' : 'mt-0.5'
      } flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
    >
      {!isMine &&
        (isLastInGroup ? (
          <img
            src={otherParticipant.profilePicture || '/hiraya-emblem.svg'}
            alt={otherParticipant.displayName}
            loading="lazy"
            decoding="async"
            className="w-7 h-7 rounded-full object-cover border border-white/15 shrink-0 mb-0.5"
          />
        ) : (
          <div className="w-7 shrink-0" aria-hidden="true" />
        ))}

      <div
        className={`max-w-[78%] sm:max-w-[66%] flex flex-col ${
          isMine ? 'items-end' : 'items-start'
        }`}
      >
        <div
          className={`px-3 py-1.5 ${bubbleRadiusClass} ${
            isMine
              ? 'bg-gradient-to-br from-[#7C3AED] to-[#EC4899] text-white shadow-sm'
              : 'bg-[#282438] border border-white/10 text-[#F8FAFC]'
          }`}
        >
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
                      title: isMine
                        ? myDisplayName
                        : otherParticipant.displayName,
                      subtitle: 'Private Message Attachment',
                    })
                  }
                  className="mt-1 block rounded-xl overflow-hidden cursor-zoom-in"
                >
                  <img
                    src={msg.imageUrl}
                    alt="DM attachment"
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

        {(isLastInGroup || (isMine && !msg.isDeleted)) && (
          <div className="flex items-center gap-2 px-1 mt-0.5 text-[9px] text-[#9B95B0]">
            {isLastInGroup && msg.createdAt && (
              <span>
                {msg.createdAt.toDate().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
            {isMine && !msg.isDeleted && activeConversationId && (
              <button
                type="button"
                onClick={() =>
                  softDeleteDirectMessage(activeConversationId, msg.id)
                }
                className="hover:text-[#DC2626] cursor-pointer"
                aria-label="Delete message"
              >
                <Trash2 size={9} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

const DirectMessageComposer = memo(function DirectMessageComposer({
  myAccount,
  otherParticipant,
  blockedByMe,
  blockedByAny,
  externalError,
  externalNotice,
  onClearFeedback,
}: {
  myAccount: UserAccount;
  otherParticipant: OtherParticipantProfile;
  blockedByMe: boolean;
  blockedByAny: boolean;
  externalError: string | null;
  externalNotice: string | null;
  onClearFeedback: () => void;
}) {
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState('');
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
    if (blockedByAny) return;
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
      await sendDirectMessage({
        sender: myAccount,
        recipient: otherParticipant,
        text,
        imageUrl,
        videoUrl,
      });
      setText('');
      clearImage();
      clearVideo();
      setShowEmoji(false);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to send private message.'
      );
    } finally {
      setSending(false);
      setVideoProgress(null);
    }
  };

  const activeError = localError || externalError;

  return (
    <div className="border-t border-white/10 px-3 py-2 space-y-1.5 bg-[#221E32] shrink-0">
      {activeError && <p className="text-[11px] text-[#FDA4AF]">{activeError}</p>}
      {externalNotice && (
        <p className="text-[11px] text-[#34D399]">{externalNotice}</p>
      )}

      {imagePreview && (
        <div className="relative inline-block">
          <img
            src={imagePreview}
            alt="Preview"
            className="h-16 rounded-xl border border-white/15 object-cover"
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
          {DM_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setText((prev) => `${prev}${em}`)}
              className="w-7 h-7 rounded-lg hover:bg-white/10 text-sm flex items-center justify-center cursor-pointer"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {blockedByAny ? (
        <div className="rounded-xl bg-[#3B0F26] border border-[#F43F5E]/40 p-2 text-center text-xs text-[#FECDD3]">
          {blockedByMe
            ? 'You blocked this conversation. Unblock to send messages.'
            : 'You cannot reply to this conversation.'}
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-8 h-8 rounded-full hover:bg-white/8 text-[#C4B5FD] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Attach photo"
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
            className="w-8 h-8 rounded-full hover:bg-white/8 text-[#F472B6] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Attach video"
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
            className="w-8 h-8 rounded-full hover:bg-white/8 text-[#FBBF24] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Emoji picker"
          >
            <Smile size={17} />
          </button>

          <input
            {...NO_AUTOFILL_TEXT_INPUT_PROPS}
            enterKeyHint="send"
            name="hiraya_dm_msg"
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

export const DirectMessagesSection = memo(function DirectMessagesSection({
  myAccount,
  isAdmin,
  members,
  conversations,
  activeConversationId,
  onSelectConversation,
  onStartChatWithMember,
  onOpenAuth,
  onEnlargeImage,
  embedded = false,
  onSwitchToGroupChat,
  groupOnlineCount = 0,
}: DirectMessagesSectionProps) {
  const [threadMessages, setThreadMessages] = useState<DirectMessage[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const kbInsetPx = useKeyboardInsetPx();

  const threadEndRef = useRef<HTMLDivElement>(null);

  const handleClearFeedback = useCallback(() => {
    setErrorMsg(null);
    setNoticeMsg(null);
  }, []);

  const isApproved = Boolean(
    myAccount && (myAccount.accountStatus === 'approved' || isAdmin)
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const onlineMembers = useMemo(
    () => members.filter((m) => m.isOnline && m.uid !== myAccount?.uid),
    [members, myAccount?.uid]
  );

  const onlineSet = useMemo(
    () => new Set(members.filter((m) => m.isOnline).map((m) => m.uid)),
    [members]
  );

  const otherParticipant = useMemo(() => {
    if (!myAccount || !activeConversationId) return null;
    if (activeConversation) {
      const otherUid =
        activeConversation.participantUids.find((u) => u !== myAccount.uid) ??
        '';
      if (otherUid && activeConversation.participantProfiles?.[otherUid]) {
        return activeConversation.participantProfiles[otherUid];
      }
    }
    const matchedMember = members.find(
      (m) =>
        m.uid !== myAccount.uid &&
        getConversationId(myAccount.uid, m.uid) === activeConversationId
    );
    if (!matchedMember) return null;
    return {
      uid: matchedMember.uid,
      username: matchedMember.username,
      displayName: matchedMember.displayName,
      profilePicture: matchedMember.profilePicture,
      bigoId: matchedMember.bigoId,
      familyRole: matchedMember.familyRole,
    };
  }, [activeConversation, activeConversationId, members, myAccount]);

  const filteredDirectory = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members
      .filter((m) => m.uid !== myAccount?.uid)
      .filter(
        (m) =>
          !q ||
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          m.bigoId.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [members, memberSearch, myAccount?.uid]);

  useEffect(() => {
    if (!activeConversationId || !myAccount || !isApproved) {
      setThreadMessages([]);
      return;
    }

    const unsub = subscribeConversationMessages(
      activeConversationId,
      myAccount.uid,
      (msgs) => {
        setThreadMessages(msgs);
        markConversationRead(activeConversationId, myAccount.uid).catch(
          () => {}
        );
      }
    );

    markConversationRead(activeConversationId, myAccount.uid).catch(() => {});
    return () => unsub();
  }, [activeConversationId, myAccount, isApproved]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [threadMessages.length]);

  if (!myAccount || !isApproved) {
    return (
      <section className="py-8">
        <div className="max-w-md mx-auto px-4">
          <div className="rounded-2xl bg-[#221E32] border border-white/10 shadow-sm p-6 text-center space-y-3">
            <div className="w-11 h-11 mx-auto rounded-full bg-[#191627] border border-white/15 flex items-center justify-center">
              <Lock size={20} className="text-[#C4B5FD]" />
            </div>
            <h1 className="text-lg font-bold bg-gradient-to-r from-[#FFF7D6] via-[#FDE047] to-[#EC4899] bg-clip-text text-transparent">
              Private Direct Messages
            </h1>
            <p className="text-xs text-[#B8B2CC]">
              {!myAccount
                ? 'Sign in with your approved HIRAYA member account to send private 1-to-1 messages.'
                : 'Your account must be approved by a HIRAYA administrator before accessing private messages.'}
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

  const blockedByMe = Boolean(
    activeConversation?.blockedBy?.includes(myAccount.uid)
  );
  const blockedByAny = Boolean(
    activeConversation && activeConversation.blockedBy.length > 0
  );

  const handleToggleBlock = async () => {
    if (!activeConversation) return;
    try {
      await toggleConversationBlock(
        activeConversation.id,
        myAccount.uid,
        !blockedByMe
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update block setting.'
      );
    }
  };

  const handleReportConversation = async () => {
    if (!activeConversation || !otherParticipant) return;
    try {
      await submitModerationReport({
        reporter: myAccount,
        targetUid: otherParticipant.uid,
        targetLabel: `@${otherParticipant.username}`,
        targetType: 'direct_message',
        targetId: activeConversation.id,
        reason: 'Member reported private conversation conduct.',
      });
      setNoticeMsg('Report submitted for HIRAYA moderation review.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit report.'
      );
    }
  };

  return (
    <section
      id="direct-messages"
      className={embedded ? '' : 'py-3 sm:py-5'}
    >
      <div className="max-w-[1000px] mx-auto px-2 sm:px-4">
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
          className={`rounded-2xl bg-[#221E32] border border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.45)] grid grid-cols-1 md:grid-cols-12 min-h-[300px] overflow-hidden ${
            kbInsetPx > 0
              ? ''
              : embedded
              ? 'h-[calc(100dvh-14.2rem)] sm:h-[calc(100dvh-14.8rem)]'
              : 'h-[calc(100dvh-11.2rem)] sm:h-[calc(100dvh-11.8rem)]'
          }`}
        >
          {/* Left Messenger Sidebar */}
          <aside
            className={`md:col-span-4 border-r border-white/10 flex flex-col bg-[#1B1829] min-h-0 ${
              activeConversationId ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-3 border-b border-white/10 bg-[#221E32] space-y-2 shrink-0">
              <div className="flex items-center justify-between">
                <h1 className="text-base font-extrabold bg-gradient-to-r from-[#FFF7D6] via-[#FDE047] to-[#EC4899] bg-clip-text text-transparent">
                  Chats
                </h1>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#34D399]">
                  <Lock size={10} /> Private
                </span>
              </div>

              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B95B0]"
                />
                <input
                  type="search"
                  inputMode="text"
                  enterKeyHint="search"
                  name="hiraya_dm_search"
                  {...NO_AUTOFILL_INPUT_PROPS}
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search HIRAYA members..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full bg-[#161423] border border-white/15 text-white placeholder-[#9B95B0] focus:outline-none focus:border-[#A855F7]"
                />
              </div>
            </div>

            {/* Active Members Horizontal Messenger Strip */}
            {!memberSearch.trim() && onlineMembers.length > 0 && (
              <div className="px-3 py-2 border-b border-white/10 bg-[#221E32] flex items-center gap-2.5 overflow-x-auto no-scrollbar shrink-0">
                {onlineMembers.slice(0, 12).map((m) => (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => onStartChatWithMember(m)}
                    className="flex flex-col items-center gap-1 w-11 shrink-0 group cursor-pointer"
                    title={`Message ${m.displayName}`}
                  >
                    <div className="relative">
                      <img
                        src={m.profilePicture || '/hiraya-emblem.svg'}
                        alt={m.displayName}
                        className="w-9 h-9 rounded-full object-cover border border-white/15 group-hover:border-[#A855F7]"
                      />
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#221E32]" />
                    </div>
                    <span className="text-[10px] text-[#B8B2CC] truncate w-full text-center">
                      {m.displayName.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-contain p-1.5 space-y-0.5">
              {errorMsg && !activeConversationId && (
                <div className="p-2 rounded-lg bg-[#3B0F26] text-[11px] text-[#FECDD3]">
                  {errorMsg}
                </div>
              )}

              {!memberSearch.trim() && onSwitchToGroupChat && (
                <button
                  type="button"
                  onClick={onSwitchToGroupChat}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#221E32] hover:bg-[#2A253D] border border-white/10 text-left flex items-center gap-2.5 transition-colors cursor-pointer mb-1"
                >
                  <div className="relative shrink-0">
                    <img
                      src="/hiraya-emblem.svg"
                      alt="HIRAYA Community Group Chat"
                      className="w-10 h-10 rounded-full object-cover border border-white/15"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#221E32]" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-white truncate">
                        HIRAYA Community Chat
                      </p>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#7C3AED]/30 border border-[#A855F7]/40 text-[9px] font-bold text-[#FDE047] shrink-0">
                        GROUP
                      </span>
                    </div>
                    <p className="text-[11px] text-[#34D399] truncate font-medium">
                      {groupOnlineCount} members active now · Tap to open
                    </p>
                  </div>
                </button>
              )}

              {!memberSearch.trim() && conversations.length > 0 && (
                <div className="space-y-0.5 pb-2">
                  {conversations.map((conv) => {
                    const otherUid =
                      conv.participantUids.find((u) => u !== myAccount.uid) ??
                      '';
                    const other = conv.participantProfiles?.[otherUid];
                    const unread = conv.unreadCounts?.[myAccount.uid] ?? 0;
                    const isActive = conv.id === activeConversationId;
                    const isOtherOnline = onlineSet.has(otherUid);

                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          onSelectConversation(conv.id);
                        }}
                        className={`hiraya-cv-auto w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#2C2644] border border-[#A855F7]/40'
                            : 'hover:bg-white/6'
                        }`}
                      >
                        <div className="relative shrink-0">
                          <img
                            src={other?.profilePicture || '/hiraya-emblem.svg'}
                            alt={other?.displayName ?? 'Member'}
                            className="w-10 h-10 rounded-full object-cover border border-white/15"
                          />
                          {isOtherOnline && (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#1B1829]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <p
                              className={`text-xs truncate ${
                                unread > 0
                                  ? 'font-bold text-white'
                                  : 'font-semibold text-[#E2DFF0]'
                              }`}
                            >
                              {other?.displayName ?? 'HIRAYA Member'}
                            </p>
                            {unread > 0 && (
                              <span className="px-1.5 py-0.2 rounded-full bg-[#EC4899] text-[9px] font-bold text-white shrink-0">
                                {unread}
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-[11px] truncate ${
                              unread > 0
                                ? 'font-semibold text-[#FBBF24]'
                                : 'text-[#9B95B0]'
                            }`}
                          >
                            {conv.lastMessage || `@${other?.username ?? ''}`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pt-1 border-t border-white/10">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9B95B0]">
                  {memberSearch.trim() ? 'Matching Members' : 'All HIRAYA Members'}
                </p>
                {filteredDirectory.length > 0 ? (
                  filteredDirectory.map((m) => {
                    const convId = getConversationId(myAccount.uid, m.uid);
                    const isActive = convId === activeConversationId;
                    return (
                      <button
                        key={m.uid}
                        type="button"
                        onClick={async () => {
                          setErrorMsg(null);
                          try {
                            await onStartChatWithMember(m);
                            setMemberSearch('');
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error
                                ? err.message
                                : 'Unable to start conversation.'
                            );
                          }
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-xl hover:bg-white/6 flex items-center gap-2.5 text-left cursor-pointer ${
                          isActive ? 'bg-[#2C2644]' : ''
                        }`}
                      >
                        <div className="relative shrink-0">
                          <img
                            src={m.profilePicture || '/hiraya-emblem.svg'}
                            alt={m.displayName}
                            className="w-8 h-8 rounded-full object-cover border border-white/15"
                          />
                          {m.isOnline && (
                            <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[#10B981] border border-[#1B1829]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-white truncate">
                            {m.displayName}
                          </p>
                          <p className="text-[10px] text-[#9B95B0] truncate">
                            @{m.username} · {m.bigoId}
                          </p>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <p className="px-2.5 py-3 text-xs text-[#9B95B0]">
                    {memberSearch.trim()
                      ? 'No matching members found.'
                      : 'No other registered members yet.'}
                  </p>
                )}
              </div>
            </div>
          </aside>

          {/* Right Active Messenger Thread */}
          <div
            className={`md:col-span-8 flex flex-col bg-[#191627] min-h-0 ${
              activeConversationId ? 'flex' : 'hidden md:flex'
            }`}
          >
            {otherParticipant && activeConversationId ? (
              <>
                <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2.5 bg-[#221E32] shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectConversation(null)}
                      className="md:hidden w-8 h-8 rounded-full bg-[#191627] border border-white/15 text-[#C4B5FD] flex items-center justify-center cursor-pointer"
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft size={15} />
                    </button>
                    <div className="relative shrink-0">
                      <img
                        src={otherParticipant.profilePicture || '/hiraya-emblem.svg'}
                        alt={otherParticipant.displayName}
                        className="w-9 h-9 rounded-full object-cover border border-white/15"
                      />
                      {onlineSet.has(otherParticipant.uid) && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-[#221E32]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-white truncate">
                        {otherParticipant.displayName}
                      </p>
                      <p className="text-[10px] text-[#9B95B0] truncate">
                        {onlineSet.has(otherParticipant.uid) ? (
                          <span className="text-[#34D399] font-medium">Active now</span>
                        ) : (
                          'Offline'
                        )}{' '}
                        · @{otherParticipant.username}
                      </p>
                    </div>
                  </div>

                  {activeConversation && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleToggleBlock}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-semibold cursor-pointer ${
                          blockedByMe
                            ? 'bg-[#0F2920] border-[#34D399]/40 text-[#34D399]'
                            : 'bg-[#3B0F26] border-[#F43F5E]/40 text-[#FDA4AF]'
                        }`}
                      >
                        {blockedByMe ? <Unlock size={11} /> : <Ban size={11} />}
                        <span>{blockedByMe ? 'Unblock' : 'Block'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleReportConversation}
                        className="w-7 h-7 rounded-full bg-[#191627] border border-white/15 text-[#B8B2CC] hover:text-[#FDA4AF] flex items-center justify-center cursor-pointer"
                        title="Report conversation"
                        aria-label="Report"
                      >
                        <ShieldAlert size={12} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Grouped Messenger Thread Bubbles */}
                <div className="flex-1 overflow-y-auto overscroll-contain px-3 sm:px-4 py-3 bg-[#191627]">
                  <div className="text-center py-3 mb-2 space-y-1">
                    <img
                      src={otherParticipant.profilePicture || '/hiraya-emblem.svg'}
                      alt={otherParticipant.displayName}
                      className="w-12 h-12 rounded-full object-cover border border-white/15 mx-auto"
                    />
                    <p className="text-xs font-bold text-white">
                      {otherParticipant.displayName}
                    </p>
                    <p className="text-[10px] text-[#9B95B0]">
                      Private HIRAYA chat · ID {otherParticipant.bigoId}
                    </p>
                  </div>

                  {threadMessages.map((msg, idx) => {
                    const prev = idx > 0 ? threadMessages[idx - 1] : null;
                    const next =
                      idx < threadMessages.length - 1
                        ? threadMessages[idx + 1]
                        : null;
                    const isFirstInGroup = prev?.senderUid !== msg.senderUid;
                    const isLastInGroup = next?.senderUid !== msg.senderUid;
                    const isMine = msg.senderUid === myAccount.uid;

                    return (
                      <DirectMessageRow
                        key={msg.id}
                        msg={msg}
                        isFirstInGroup={isFirstInGroup}
                        isLastInGroup={isLastInGroup}
                        isFirstMessage={idx === 0}
                        isMine={isMine}
                        myDisplayName={myAccount.displayName}
                        otherParticipant={otherParticipant}
                        activeConversationId={activeConversation?.id ?? null}
                        onEnlargeImage={onEnlargeImage}
                      />
                    );
                  })}
                  <div ref={threadEndRef} />
                </div>

                {/* Messenger Composer */}
                <DirectMessageComposer
                  myAccount={myAccount}
                  otherParticipant={otherParticipant}
                  blockedByMe={blockedByMe}
                  blockedByAny={blockedByAny}
                  externalError={errorMsg}
                  externalNotice={noticeMsg}
                  onClearFeedback={handleClearFeedback}
                />
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2 text-[#B8B2CC]">
                <MessageSquare size={28} className="text-[#C4B5FD]/60" />
                <p className="text-sm font-semibold text-white">
                  Select a Private Chat
                </p>
                <p className="text-xs max-w-xs">
                  Tap an active member above or search the sidebar to start
                  messaging.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});
