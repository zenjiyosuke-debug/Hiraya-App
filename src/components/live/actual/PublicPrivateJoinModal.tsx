import { memo } from 'react';
import { Mic, Video, X } from 'lucide-react';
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
      aria-label={isPrivate ? 'Request Guest Seat' : 'Join Live Stage'}
      className="fixed inset-0 z-[80] bg-black/35 backdrop-blur-none flex items-end sm:items-center justify-center p-4 pb-20 sm:pb-4"
    >
      <div className="w-full max-w-[232px] rounded-2xl bg-[#221E32] border border-white/10 shadow-[0_14px_36px_rgba(0,0,0,0.45)] p-3 space-y-2.5 text-[#F8FAFC]">
        <div className="flex items-center justify-between gap-2 pl-0.5">
          <h3 className="text-xs font-extrabold text-white truncate">
            {isPrivate ? 'Request Seat' : 'Join Live Stage'}
          </h3>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close join prompt"
            className="w-6.5 h-6.5 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={12} />
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          {openSeatCount > 0 && !hasPendingRequest && (
            <>
              {isCameraCapable && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onJoinVideo}
                  className="w-full h-9 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:brightness-105 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Video size={13} />
                  <span>{isPrivate ? 'Request Video' : 'Join Video'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={onJoinVoice}
                className="w-full h-9 rounded-xl bg-[#191627] hover:bg-white/10 border border-white/15 text-[#E9D5FF] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Mic size={13} className="text-[#C084FC]" />
                <span>{isPrivate ? 'Request Voice' : 'Join Voice'}</span>
              </button>
            </>
          )}

          {hasPendingRequest && (
            <div className="w-full h-9 rounded-xl bg-[#7C3AED]/25 border border-[#C084FC]/40 text-[#E9D5FF] text-[11px] font-bold flex items-center justify-center">
              Pending Approval
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={onStayAsViewer}
            className="w-full h-8 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-[#E2DFF0] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
          >
            Stay Viewer
          </button>
        </div>
      </div>
    </div>
  );
});
