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
      className="fixed inset-0 z-[80] bg-black/25 backdrop-blur-none flex items-end sm:items-center justify-center p-4 pb-20 sm:pb-4"
    >
      <div className="w-full max-w-[216px] rounded-2xl bg-[#150633]/95 border border-[#C084FC]/50 shadow-[0_12px_32px_rgba(8,2,23,0.7)] p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 pl-1">
          <h3 className="text-[11px] font-extrabold text-[#FFF7D6] truncate">
            {isPrivate ? 'Request Seat' : 'Join Live Stage'}
          </h3>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close join prompt"
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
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
                  className="w-full h-8 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] hover:brightness-110 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Video size={13} />
                  <span>{isPrivate ? 'Request Video' : 'Join Video'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={onJoinVoice}
                className="w-full h-8 rounded-xl bg-[#271055] hover:bg-[#351773] border border-[#C084FC]/55 text-[#F5D0FE] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Mic size={13} className="text-[#34D399]" />
                <span>{isPrivate ? 'Request Voice' : 'Join Voice'}</span>
              </button>
            </>
          )}

          {hasPendingRequest && (
            <div className="w-full h-8 rounded-xl bg-[#271055]/90 border border-[#F4D06F]/55 text-[#F4D06F] text-[10.5px] font-bold flex items-center justify-center">
              Pending Approval
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={onStayAsViewer}
            className="w-full h-7.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-[#DDD6FE] text-[10.5px] font-semibold cursor-pointer disabled:opacity-50"
          >
            Stay Viewer
          </button>
        </div>
      </div>
    </div>
  );
});
