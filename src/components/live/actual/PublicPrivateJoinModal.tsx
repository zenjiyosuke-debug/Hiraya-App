import { memo } from 'react';
import { Lock, Mic, Sparkles, Unlock, Video, X } from 'lucide-react';
import type { LiveRoom } from '../../../types/community';

interface PublicPrivateJoinModalProps {
  room: LiveRoom | null;
  openSeatCount: number;
  busy: boolean;
  isCameraCapable: boolean;
  hasPendingRequest: boolean;
  mode: 'public_prompt' | 'private_request';
  onJoinVideo: () => void;
  onJoinVoice: () => void;
  onStayAsViewer: () => void;
  onDismiss: () => void;
}

export const PublicPrivateJoinModal = memo(function PublicPrivateJoinModal({
  room,
  openSeatCount,
  busy,
  isCameraCapable,
  hasPendingRequest,
  mode,
  onJoinVideo,
  onJoinVoice,
  onStayAsViewer,
  onDismiss,
}: PublicPrivateJoinModalProps) {
  if (!room) return null;
  const isPrivate = mode === 'private_request' || room.accessMode === 'private';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPrivate ? 'Request Guest Seat' : 'Join Multi-Guest Live'}
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#1E0846] via-[#13052E] to-[#0B031C] border border-[#C084FC]/55 shadow-[0_20px_50px_rgba(124,58,237,0.55)] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={room.hostAvatar || '/hiraya-emblem.svg'}
              alt={room.hostName}
              className="w-12 h-12 rounded-full object-cover border-2 border-[#C084FC] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7C3AED]/55 text-[10px] font-bold text-[#F5D0FE]">
                  <Sparkles size={9.5} />
                  <span>Multi-Guest LIVE</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isPrivate
                      ? 'bg-[#3B147E] text-[#F4D06F]'
                      : 'bg-[#064E3B]/75 text-[#6EE7B7]'
                  }`}
                >
                  {isPrivate ? <Lock size={9} /> : <Unlock size={9} />}
                  <span>{isPrivate ? 'Private' : 'Public'}</span>
                </span>
              </div>
              <h3 className="text-sm font-extrabold text-white truncate">
                {room.title}
              </h3>
              <p className="text-[11px] text-[#DDD6FE]">
                Host: <strong className="text-[#F4D06F]">{room.hostName}</strong> ·{' '}
                {openSeatCount > 0
                  ? `${openSeatCount} open guest slot${openSeatCount > 1 ? 's' : ''}`
                  : 'All guest slots occupied'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close join prompt"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        <p className="text-xs text-[#E9D5FF] leading-relaxed">
          {isPrivate
            ? hasPendingRequest
              ? 'Your seat request is pending Host approval. Camera and microphone remain off until the Host accepts.'
              : 'This is a Private Multi-Guest room. Request a Video or Voice seat — the Host must approve before you join the grid.'
            : openSeatCount > 0
            ? 'Open guest seats are available! Join immediately with Video or Voice, or watch cleanly as a viewer.'
            : 'All guest seats are currently full. You can watch as a viewer until a seat opens.'}
        </p>

        <div className="flex flex-col gap-2">
          {openSeatCount > 0 && !hasPendingRequest && (
            <>
              {isCameraCapable && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onJoinVideo}
                  className="w-full h-11 rounded-2xl bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(168,85,247,0.45)] cursor-pointer disabled:opacity-50"
                >
                  <Video size={16} />
                  <span>
                    {isPrivate ? 'REQUEST VIDEO SEAT' : 'JOIN VIDEO ROOM'}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={onJoinVoice}
                className="w-full h-11 rounded-2xl bg-[#271055] hover:bg-[#351773] border border-[#C084FC]/60 text-[#F5D0FE] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Mic size={16} className="text-[#34D399]" />
                <span>
                  {isPrivate ? 'REQUEST VOICE SEAT' : 'JOIN VOICE ROOM'}
                </span>
              </button>
            </>
          )}

          {hasPendingRequest && (
            <div className="w-full h-10 rounded-2xl bg-[#271055]/85 border border-[#F4D06F]/55 text-[#F4D06F] text-xs font-bold flex items-center justify-center">
              Waiting for Host Approval...
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={onStayAsViewer}
            className="w-full h-10 rounded-2xl bg-white/8 hover:bg-white/15 border border-white/15 text-[#DDD6FE] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            STAY AS VIEWER
          </button>
        </div>
      </div>
    </div>
  );
});
