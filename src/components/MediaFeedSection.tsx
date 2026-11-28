import {
  memo,
  useState,
  useEffect,
  useMemo,
  useRef,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import {
  NO_AUTOFILL_INPUT_PROPS,
  NO_AUTOFILL_TEXT_INPUT_PROPS,
} from '../utils/noAutofillInputProps';
import {
  Camera,
  Check,
  Edit3,
  Flame,
  ImagePlus,
  Loader2,
  MessageCircle,
  MessageSquare,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Trash2,
  Users,
  Video,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  FollowRelation,
  MediaComment,
  MediaPost,
  MediaReactionKey,
  UserAccount,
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
  analyzeContentWithGemini,
  queueModerationItem,
} from '../services/hirayaEconomyService';
import {
  formatVideoBytes,
  uploadChatImage,
  uploadChatVideo,
  validateVideoFile,
} from '../services/storageService';
import { TnoVideoPlayer } from './TnoVideoPlayer';
import type { LightboxImage } from '../utils/lightbox';

const REACTIONS: Array<{
  key: MediaReactionKey;
  emoji: string;
  label: string;
}> = [
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'heart', emoji: '💜', label: 'Love' },
  { key: 'crown', emoji: '👑', label: 'Royalty' },
  { key: 'laugh', emoji: '😂', label: 'Haha' },
  { key: 'clap', emoji: '👏', label: 'Respect' },
];

type FeedFilterTab = 'for_you' | 'trending' | 'following';

interface MediaFeedSectionProps {
  myAccount: UserAccount;
  isAdmin: boolean;
  posts: MediaPost[];
  follows?: FollowRelation[];
  currentLimit: number;
  onLoadMore: () => void;
  onEnlargeImage: (img: LightboxImage) => void;
  onSelectMemberByUid: (uid: string) => void;
  onMessageMemberByUid: (uid: string) => void;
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
        className="w-7 h-7 rounded-full object-cover border border-[#F4D06F]/40 shrink-0"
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
        className="flex-1 min-w-0 px-3.5 py-1.5 text-xs rounded-full bg-[#160931] border border-[#4C1D95] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
      />
      <button
        type="button"
        onClick={() => void handleAddComment()}
        disabled={sendingComment || !commentText.trim()}
        aria-label="Post comment"
        className="tno-nav-active w-8 h-8 rounded-full text-white inline-flex items-center justify-center disabled:opacity-45 cursor-pointer shrink-0"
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

const MediaPostCard = memo(function MediaPostCard({
  post,
  myAccount,
  isAdmin,
  onEnlargeImage,
  onSelectMemberByUid,
  onMessageMemberByUid,
}: {
  post: MediaPost;
  myAccount: UserAccount;
  isAdmin: boolean;
  onEnlargeImage: (img: LightboxImage) => void;
  onSelectMemberByUid: (uid: string) => void;
  onMessageMemberByUid: (uid: string) => void;
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentFocusNonce, setCommentFocusNonce] = useState(0);
  const [reactTrayOpen, setReactTrayOpen] = useState(false);
  const [comments, setComments] = useState<MediaComment[]>([]);
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(post.caption);
  const [savingCaption, setSavingCaption] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const isAuthor = post.authorUid === myAccount.uid;
  const canDelete = isAuthor || isAdmin;

  useEffect(() => {
    if (!commentsOpen) return;
    const unsub = subscribeMediaComments(post.id, setComments, () => {});
    return () => unsub();
  }, [commentsOpen, post.id]);

  const myReaction = post.reactions?.[myAccount.uid];
  const myReactionObj = REACTIONS.find((r) => r.key === myReaction) ?? null;

  const activeReactionEmojis = REACTIONS.filter((r) =>
    Object.values(post.reactions ?? {}).includes(r.key)
  );
  const totalReactions = Object.keys(post.reactions ?? {}).length;

  const handleToggleReaction = async (key: MediaReactionKey) => {
    setReactTrayOpen(false);
    setActionError(null);
    try {
      await toggleMediaReaction(post.id, myAccount.uid, key);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update reaction.'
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

  const handleShare = () => {
    const shareText = `${post.authorDisplayName} on HIRAYA: ${
      post.caption || 'Shared a moment'
    } (${window.location.origin}/community)`;
    navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1600);
  };

  return (
    <article className="hiraya-feed-card rounded-2xl bg-[#100626] border border-[#3B1768] shadow-[0_4px_16px_rgba(7,3,18,0.55)] overflow-visible">
      {/* Post Header */}
      <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onSelectMemberByUid(post.authorUid)}
            className="shrink-0 active:scale-95 transition-transform duration-75 cursor-pointer"
          >
            <img
              src={
                post.authorAvatar ||
                '/hiraya-emblem.svg'
              }
              alt={post.authorDisplayName}
              loading="lazy"
              decoding="async"
              className={`w-9 h-9 rounded-full object-cover border ${
                post.authorRole === 'Owner'
                  ? 'border-[#F4D06F]'
                  : 'border-[#8B5CF6]/70'
              }`}
            />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onSelectMemberByUid(post.authorUid)}
                className="text-xs sm:text-[13px] font-bold text-[#F7F2FF] hover:text-[#F4D06F] truncate cursor-pointer"
              >
                {post.authorDisplayName}
              </button>
              <span className="text-[10px] font-semibold text-[#F4D06F]">
                · {post.authorRole}
              </span>
            </div>
            <p className="text-[10px] text-[#B8A7D9] truncate">
              @{post.authorUsername}
              {post.createdAt
                ? ` · ${post.createdAt.toDate().toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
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
              className="w-8 h-8 rounded-full bg-[#190B36] hover:bg-[#271152] border border-[#F4D06F]/30 text-[#F4D06F] flex items-center justify-center cursor-pointer"
              title="Message Creator"
              aria-label="Direct Message"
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
              className="w-8 h-8 rounded-full bg-[#190B36] hover:bg-[#271152] border border-[#F4D06F]/30 text-[#DDD4F0] hover:text-[#F4D06F] flex items-center justify-center cursor-pointer"
              title="Edit caption"
              aria-label="Edit caption"
            >
              <Edit3 size={12} />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => deleteMediaPost(post.id).catch(() => {})}
              className="w-8 h-8 rounded-full bg-[#240B29] hover:bg-[#381036] border border-[#EF4444]/35 text-[#FCA5A5] flex items-center justify-center cursor-pointer"
              title="Delete post"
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
            className="w-full px-3 py-2 text-xs rounded-xl bg-[#0B041B] border border-[#F4D06F]/45 text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditingCaption(false)}
              className="px-3 py-1 rounded-full bg-[#190B36] text-[11px] text-[#DDD4F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                savingCaption ||
                (!captionDraft.trim() && !post.imageUrl && !post.videoUrl)
              }
              onClick={handleSaveCaption}
              className="tno-nav-active inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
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
          <p className="px-3.5 pb-2.5 text-[13px] text-[#EFE5DC] whitespace-pre-wrap break-words leading-relaxed">
            {post.caption}
          </p>
        )
      )}

      {/* Edge-to-Edge Media */}
      {post.imageUrl && (
        <button
          type="button"
          onClick={() =>
            onEnlargeImage({
              src: post.imageUrl,
              title: post.authorDisplayName,
              subtitle: post.caption || `@${post.authorUsername} · HIRAYA`,
            })
          }
          className="relative group/media block w-full max-h-[390px] overflow-hidden border-y border-[#2B1052] bg-[#070312] cursor-zoom-in"
        >
          <img
            src={post.imageUrl}
            alt={post.caption || `Post by ${post.authorDisplayName}`}
            className="w-full max-h-[390px] object-contain mx-auto"
            loading="lazy"
            decoding="async"
          />
          <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 border border-[#F4D06F]/50 text-[#F4D06F] opacity-0 group-hover/media:opacity-100 transition-opacity flex items-center justify-center">
            <ZoomIn size={14} />
          </span>
        </button>
      )}

      {post.videoUrl && (
        <div className="w-full border-y border-[#2B1052] bg-black">
          <TnoVideoPlayer
            src={post.videoUrl}
            className="w-full max-h-[420px] mx-auto object-contain"
          />
        </div>
      )}

      {actionError && (
        <p className="px-3.5 pt-1.5 text-[11px] text-[#FCA5A5]">{actionError}</p>
      )}

      {/* Counts Row */}
      {(totalReactions > 0 || post.commentCount > 0) && (
        <div className="px-3.5 py-1.5 flex items-center justify-between text-[11px] text-[#C4B5FD]">
          <div className="flex items-center gap-1.5 min-h-[18px]">
            {totalReactions > 0 && (
              <>
                <span className="inline-flex items-center -space-x-1">
                  {activeReactionEmojis.slice(0, 3).map((r) => (
                    <span
                      key={r.key}
                      className="w-4 h-4 rounded-full bg-[#1C0B3B] border border-[#4C1D95] flex items-center justify-center text-[10px]"
                    >
                      {r.emoji}
                    </span>
                  ))}
                </span>
                <span className="tabular-nums">{totalReactions}</span>
              </>
            )}
          </div>

          {post.commentCount > 0 && (
            <button
              type="button"
              onClick={() => setCommentsOpen((v) => !v)}
              className="hover:underline hover:text-[#F4D06F] cursor-pointer tabular-nums"
            >
              {post.commentCount}{' '}
              {post.commentCount === 1 ? 'comment' : 'comments'}
            </button>
          )}
        </div>
      )}

      {/* 3-Button Action Bar */}
      <div className="relative border-t border-[#2B1052] px-2 py-1 grid grid-cols-3 gap-1">
        {reactTrayOpen && (
          <div className="absolute left-3 -top-11 z-30 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#1A0A38] border border-[#F4D06F]/60 shadow-[0_8px_24px_rgba(0,0,0,0.9)]">
            {REACTIONS.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => handleToggleReaction(r.key)}
                title={r.label}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-base hover:scale-125 transition-transform cursor-pointer ${
                  myReaction === r.key ? 'bg-[#4C1D95]' : 'hover:bg-[#2E1065]'
                }`}
              >
                {r.emoji}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setReactTrayOpen((v) => !v)}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold active:scale-95 transition-transform duration-75 cursor-pointer ${
            myReactionObj
              ? 'text-[#F4D06F] bg-[#220E47]'
              : 'text-[#DDD4F0] hover:bg-[#190B36] hover:text-[#F7F2FF]'
          }`}
        >
          {myReactionObj ? (
            <>
              <span className="text-sm leading-none">{myReactionObj.emoji}</span>
              <span>{myReactionObj.label}</span>
            </>
          ) : (
            <>
              <ThumbsUp size={14} />
              <span>React</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setCommentsOpen((prev) => {
              const next = !prev;
              if (next) setCommentFocusNonce((n) => n + 1);
              return next;
            });
            setReactTrayOpen(false);
          }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold active:scale-95 transition-transform duration-75 cursor-pointer ${
            commentsOpen
              ? 'text-[#F4D06F] bg-[#220E47]'
              : 'text-[#DDD4F0] hover:bg-[#190B36] hover:text-[#F7F2FF]'
          }`}
        >
          <MessageCircle size={14} />
          <span>Comment</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold active:scale-95 transition-transform duration-75 cursor-pointer ${
            copiedShare
              ? 'text-[#34D399] bg-[#0A2216]/60'
              : 'text-[#DDD4F0] hover:bg-[#190B36] hover:text-[#F7F2FF]'
          }`}
        >
          {copiedShare ? <Check size={14} /> : <Share2 size={14} />}
          <span>{copiedShare ? 'Copied' : 'Share'}</span>
        </button>
      </div>

      {/* Comments Section */}
      {commentsOpen && (
        <div className="border-t border-[#2B1052] bg-[#0A0418]/85 px-3.5 py-2.5 space-y-2.5 rounded-b-2xl">
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {comments.length > 0 ? (
              comments.map((c) => {
                const canDeleteComment =
                  c.authorUid === myAccount.uid || isAuthor || isAdmin;
                return (
                  <div key={c.id} className="flex items-start gap-2">
                    <img
                      src={
                        c.authorAvatar ||
                        '/hiraya-emblem.svg'
                      }
                      alt={c.authorDisplayName}
                      loading="lazy"
                      decoding="async"
                      className="w-7 h-7 rounded-full object-cover border border-[#F4D06F]/35 shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 flex-1 flex items-start gap-1.5">
                      <div className="rounded-2xl bg-[#190B36] border border-[#3B1768] px-3 py-1.5 max-w-full">
                        <p className="text-[11px] font-bold text-[#F4D06F] leading-tight">
                          {c.authorDisplayName}
                        </p>
                        <p className="text-xs text-[#EFE5DC] whitespace-pre-wrap break-words leading-snug mt-0.5">
                          {c.text}
                        </p>
                      </div>
                      {canDeleteComment && (
                        <button
                          type="button"
                          onClick={() =>
                            deleteMediaComment(post.id, c.id).catch(() => {})
                          }
                          className="text-[#9E8EC4] hover:text-[#F87171] mt-1.5 cursor-pointer shrink-0"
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
              <p className="text-[11px] text-[#B8A7D9] text-center py-1">
                No comments yet. Write the first reply!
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

const MediaFeedPostComposer = memo(function MediaFeedPostComposer({
  myAccount,
  isAdmin,
}: {
  myAccount: UserAccount;
  isAdmin: boolean;
}) {
  const [caption, setCaption] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState('');
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [posting, setPosting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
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
    if (cameraRef.current) cameraRef.current.value = '';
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
    setErrorMsg(null);
  };

  const handleVideoPick = (e: ChangeEvent<HTMLInputElement>) => {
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

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !imageFile && !videoFile) return;
    if (myAccount.isMuted && !isAdmin) {
      setErrorMsg('Your account is currently muted by an administrator.');
      return;
    }

    setPosting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const imageBase64 = imageFile ? await readSmallImageAsBase64(imageFile) : undefined;
      const mod = await analyzeContentWithGemini({
        text: caption,
        imageBase64,
        imageMimeType: imageFile?.type,
        contextType: 'media_post',
      }).catch(() => ({
        configured: false,
        decision: 'allow' as const,
        blocked: false,
        confidence: 0,
        reason: '',
      }));

      if (mod.blocked) {
        await queueModerationItem({
          targetUid: myAccount.uid,
          targetUsername: myAccount.username,
          contentType: 'media_post',
          contentId: 'blocked_draft',
          excerpt: caption.slice(0, 200),
          mediaUrl: '',
          aiDecision: 'block',
          aiReason: mod.reason || 'Blocked by HIRAYA explicit content filter.',
          aiConfidence: mod.confidence || 0.9,
          status: 'removed',
          reviewedByUid: 'gemini-auto',
        }).catch(() => {});
        setErrorMsg(
          `Post blocked by HIRAYA Moderation Policy (Nudity & explicit content prohibited): ${mod.reason}`
        );
        return;
      }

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
      const postId = await createMediaPost({
        author: myAccount,
        caption,
        imageUrl,
        videoUrl,
      });

      if (mod.decision === 'review') {
        await queueModerationItem({
          targetUid: myAccount.uid,
          targetUsername: myAccount.username,
          contentType: 'media_post',
          contentId: postId,
          excerpt: caption.slice(0, 200),
          mediaUrl: imageUrl || videoUrl,
          aiDecision: 'review',
          aiReason: mod.reason || 'Flagged for human admin review.',
          aiConfidence: mod.confidence || 0.65,
          status: 'pending_review',
          reviewedByUid: '',
        }).catch(() => {});
      }

      setCaption('');
      clearImage();
      clearVideo();
      setSuccessMsg('Post published to HIRAYA Community!');
      window.setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to publish post.'
      );
    } finally {
      setPosting(false);
      setVideoProgress(null);
    }
  };

  return (
    <form
      onSubmit={handleCreatePost}
      autoComplete="off"
      className="rounded-2xl bg-[#100626] border border-[#3B1768] p-3.5 space-y-2.5 shadow-[0_8px_24px_rgba(7,3,18,0.55)]"
    >
      <div className="flex items-start gap-2.5">
        <img
          src={myAccount.profilePicture || '/hiraya-emblem.svg'}
          alt={myAccount.displayName}
          className="w-9 h-9 rounded-full object-cover border border-[#F4D06F]/50 shrink-0"
        />
        <textarea
          {...NO_AUTOFILL_INPUT_PROPS}
          rows={2}
          maxLength={2000}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={`Anong bago, ${myAccount.displayName}?`}
          className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-[13px] rounded-2xl bg-[#190B36] border border-[#4C1D95] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
        />
      </div>

      {imagePreview && (
        <div className="relative inline-block">
          <img
            src={imagePreview}
            alt="Post preview"
            className="max-h-48 rounded-xl border border-[#F4D06F]/45 object-contain bg-[#070312]"
          />
          <button
            type="button"
            onClick={clearImage}
            className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#EF4444] text-white flex items-center justify-center shadow cursor-pointer"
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
            className="max-h-52 rounded-xl border border-[#F4D06F]/45 bg-black"
          />
          <button
            type="button"
            onClick={clearVideo}
            className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#EF4444] text-white flex items-center justify-center shadow cursor-pointer"
            aria-label="Remove video"
          >
            <X size={11} />
          </button>
        </div>
      )}

      {videoProgress !== null && (
        <div className="space-y-1">
          <p className="text-[11px] text-[#F4D06F] font-medium tabular-nums">
            Uploading video
            {videoFile ? ` (${formatVideoBytes(videoFile.size)})` : ''}...{' '}
            {videoProgress}%
          </p>
          <div className="w-full h-1.5 rounded-full bg-[#1C0B3B] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#7C3AED] to-[#F4D06F] transition-[width] duration-150"
              style={{ width: `${videoProgress}%` }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-[#2A091E] border border-[#EF4444]/50 px-3 py-2 flex items-start gap-2 text-[11px] text-[#FECACA]">
          <ShieldAlert size={14} className="text-[#EF4444] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <p className="text-[11px] text-[#34D399] font-semibold">
          {successMsg}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#2B1052]">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#190B36] text-xs font-semibold text-[#F4D06F] cursor-pointer"
          >
            <ImagePlus size={15} />
            <span>{imageFile ? 'Change Photo' : 'Photo'}</span>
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
            onClick={() => cameraRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#190B36] text-xs font-semibold text-[#E9D5FF] hover:text-[#F4D06F] cursor-pointer"
          >
            <Camera size={15} />
            <span>Camera</span>
          </button>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleImagePick}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => videoRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#190B36] text-xs font-semibold text-[#C084FC] hover:text-[#F4D06F] cursor-pointer"
          >
            <Video size={15} />
            <span>{videoFile ? 'Change Video' : 'Video'}</span>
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
          disabled={posting || (!caption.trim() && !imageFile && !videoFile)}
          className="hiraya-btn-gold inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold disabled:opacity-45 cursor-pointer"
        >
          {posting && <Loader2 size={12} className="animate-spin" />}
          <span>{posting ? 'Checking & Posting...' : 'Post'}</span>
        </button>
      </div>
    </form>
  );
});

export const MediaFeedSection = memo(function MediaFeedSection({
  myAccount,
  isAdmin,
  posts,
  follows = [],
  currentLimit,
  onLoadMore,
  onEnlargeImage,
  onSelectMemberByUid,
  onMessageMemberByUid,
}: MediaFeedSectionProps) {
  const [filterTab, setFilterTab] = useState<FeedFilterTab>('for_you');

  const followingSet = useMemo(() => {
    const s = new Set<string>([myAccount.uid]);
    for (const f of follows) {
      if (f.followerUid === myAccount.uid) s.add(f.targetUid);
    }
    return s;
  }, [follows, myAccount.uid]);

  const displayedPosts = useMemo(() => {
    if (filterTab === 'trending') {
      return [...posts].sort((a, b) => {
        const scoreA = Object.keys(a.reactions ?? {}).length + a.commentCount * 2;
        const scoreB = Object.keys(b.reactions ?? {}).length + b.commentCount * 2;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0);
      });
    }
    if (filterTab === 'following') {
      return posts.filter((p) => followingSet.has(p.authorUid));
    }
    return posts;
  }, [posts, filterTab, followingSet]);

  return (
    <section id="media-feed" className="py-4 sm:py-6">
      <div className="max-w-[600px] mx-auto px-2.5 sm:px-4 space-y-3.5">
        {/* Header & Feed Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#1C0B3B] border border-[#F4D06F]/50 flex items-center justify-center">
              <Camera size={15} className="text-[#F4D06F]" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tno-gold-shimmer leading-tight">
                HIRAYA Community
              </h1>
              <p className="text-[10px] text-[#B8A7D9]">
                Share moments, updates &amp; highlights
              </p>
            </div>
          </div>

          <div className="inline-flex items-center p-1 rounded-full bg-[#0D0520] border border-[#3B1768] gap-1">
            {(
              [
                { id: 'for_you', label: 'For You', icon: Sparkles },
                { id: 'trending', label: 'Trending', icon: Flame },
                { id: 'following', label: 'Following', icon: Users },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                    filterTab === tab.id
                      ? 'tno-nav-active text-white'
                      : 'text-[#DDD4F0] hover:text-[#F4D06F]'
                  }`}
                >
                  <Icon size={11} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Post Composer */}
        <MediaFeedPostComposer myAccount={myAccount} isAdmin={isAdmin} />

        {/* Feed Stream */}
        {displayedPosts.length > 0 ? (
          <div className="space-y-3">
            {displayedPosts.map((post) => (
              <MediaPostCard
                key={post.id}
                post={post}
                myAccount={myAccount}
                isAdmin={isAdmin}
                onEnlargeImage={onEnlargeImage}
                onSelectMemberByUid={onSelectMemberByUid}
                onMessageMemberByUid={onMessageMemberByUid}
              />
            ))}

            {posts.length >= currentLimit && filterTab === 'for_you' && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={onLoadMore}
                  className="tno-btn-gold-outline px-4 py-1.5 rounded-full text-xs font-semibold text-[#F4D06F] cursor-pointer"
                >
                  Load Older Posts
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#100626] border border-[#3B1768] p-6 text-center space-y-1.5">
            <Camera size={24} className="text-[#F4D06F]/60 mx-auto" />
            <p className="text-sm font-semibold text-[#F7F2FF]">
              {filterTab === 'following'
                ? 'No posts from followed creators yet'
                : 'No media posts yet'}
            </p>
            <p className="text-xs text-[#B8A7D9]">
              {filterTab === 'following'
                ? 'Follow Filipino creators on HIRAYA Discovery or switch to For You.'
                : 'Be the first HIRAYA creator to share a photo or update above.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
});
