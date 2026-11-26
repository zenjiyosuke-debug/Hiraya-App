import { type ReactNode } from 'react';
import {
  Crown,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  SwitchCamera,
  Video,
  VideoOff,
} from 'lucide-react';
import type { MemberDirectoryProfile, UserAccount } from '../../types/community';
import type { FaceAnchors } from './beautyEngine';
import { LiveEffectStickerOverlay } from './LiveEffectStickerOverlay';
import type {
  CameraFacingMode,
  LiveAccessMode,
  LiveEffectConfig,
  LiveStickerConfig,
} from './liveSetupTypes';

export interface GridPlacement {
  gridClass: string;
  hostClass: string;
  compactTile: boolean;
}

export function getMultiGuestGridLayout(
  guestCount: number,
  isLandscape: boolean
): GridPlacement {
  const count = Math.max(1, Math.min(12, guestCount));

  if (isLandscape) {
    switch (count) {
      case 1:
        return {
          gridClass: 'grid-cols-2 grid-rows-1',
          hostClass: 'col-span-1 row-span-1',
          compactTile: false,
        };
      case 2:
        return {
          gridClass: 'grid-cols-4 grid-rows-1',
          hostClass: 'col-span-2 row-span-1',
          compactTile: false,
        };
      case 3:
        return {
          gridClass: 'grid-cols-2 grid-rows-2',
          hostClass: 'col-span-1 row-span-1',
          compactTile: false,
        };
      case 4:
        return {
          gridClass: 'grid-cols-4 grid-rows-2',
          hostClass: 'col-span-2 row-span-2',
          compactTile: false,
        };
      case 5:
        return {
          gridClass: 'grid-cols-3 grid-rows-2',
          hostClass: 'col-span-1 row-span-1',
          compactTile: false,
        };
      case 6:
        return {
          gridClass: 'grid-cols-4 grid-rows-2',
          hostClass: 'col-span-1 row-span-2',
          compactTile: true,
        };
      case 7:
        return {
          gridClass: 'grid-cols-4 grid-rows-2',
          hostClass: 'col-span-1 row-span-1',
          compactTile: true,
        };
      case 8:
        return {
          gridClass: 'grid-cols-5 grid-rows-2',
          hostClass: 'col-span-1 row-span-2',
          compactTile: true,
        };
      case 9:
        return {
          gridClass: 'grid-cols-5 grid-rows-2',
          hostClass: 'col-span-1 row-span-1',
          compactTile: true,
        };
      case 10:
        return {
          gridClass: 'grid-cols-4 grid-rows-3',
          hostClass: 'col-span-1 row-span-2',
          compactTile: true,
        };
      case 11:
        return {
          gridClass: 'grid-cols-4 grid-rows-3',
          hostClass: 'col-span-1 row-span-1',
          compactTile: true,
        };
      case 12:
      default:
        return {
          gridClass: 'grid-cols-5 grid-rows-3',
          hostClass: 'col-span-1 row-span-3',
          compactTile: true,
        };
    }
  }

  // Portrait adaptive zero-gap layouts (hostCells + guestCount === cols * rows)
  switch (count) {
    case 1:
      return {
        gridClass: 'grid-cols-2 grid-rows-1',
        hostClass: 'col-span-1 row-span-1',
        compactTile: false,
      };
    case 2:
      return {
        gridClass: 'grid-cols-2 grid-rows-2',
        hostClass: 'col-span-1 row-span-2',
        compactTile: false,
      };
    case 3:
      return {
        gridClass: 'grid-cols-2 grid-rows-2',
        hostClass: 'col-span-1 row-span-1',
        compactTile: false,
      };
    case 4:
      return {
        gridClass: 'grid-cols-4 grid-rows-2',
        hostClass: 'col-span-2 row-span-2',
        compactTile: false,
      };
    case 5:
      return {
        gridClass: 'grid-cols-3 grid-rows-2',
        hostClass: 'col-span-1 row-span-1',
        compactTile: false,
      };
    case 6:
      return {
        gridClass: 'grid-cols-3 grid-rows-3',
        hostClass: 'col-span-3 row-span-1',
        compactTile: true,
      };
    case 7:
      return {
        gridClass: 'grid-cols-3 grid-rows-3',
        hostClass: 'col-span-2 row-span-1',
        compactTile: true,
      };
    case 8:
      return {
        gridClass: 'grid-cols-3 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
      };
    case 9:
      return {
        gridClass: 'grid-cols-3 grid-rows-4',
        hostClass: 'col-span-3 row-span-1',
        compactTile: true,
      };
    case 10:
      return {
        gridClass: 'grid-cols-3 grid-rows-4',
        hostClass: 'col-span-2 row-span-1',
        compactTile: true,
      };
    case 11:
      return {
        gridClass: 'grid-cols-3 grid-rows-4',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
      };
    case 12:
    default:
      return {
        gridClass: 'grid-cols-4 grid-rows-4',
        hostClass: 'col-span-2 row-span-2',
        compactTile: true,
      };
  }
}

interface MultiGuestStagePreviewProps {
  myAccount: UserAccount;
  maxSeats: number;
  isLandscape: boolean;
  roomTitle: string;
  accessMode: LiveAccessMode;
  invitedGuestUids: Array<string | null>;
  memberByUid: Map<string, MemberDirectoryProfile>;
  previewCamOn: boolean;
  previewError: string | null;
  previewMicLevel: number;
  previewFacingMode: CameraFacingMode;
  onTogglePreviewCam: () => void;
  onFlipPreviewCamera: () => void;
  onRetryPreview?: () => void;
  onOpenInviteSlot: (slotIndex: number) => void;
  onOpenMore: () => void;
  hostCameraSurface: ReactNode;
  anchorsRef: { current: FaceAnchors };
  videoAspect: number;
  effectConfig: LiveEffectConfig;
  stickerConfig: LiveStickerConfig;
  backdropGradient: string;
  roomCoverUrl: string;
}

export function MultiGuestStagePreview({
  myAccount,
  maxSeats,
  isLandscape,
  roomTitle,
  accessMode,
  invitedGuestUids,
  memberByUid,
  previewCamOn,
  previewError,
  previewMicLevel,
  previewFacingMode,
  onTogglePreviewCam,
  onFlipPreviewCamera,
  onRetryPreview,
  onOpenInviteSlot,
  onOpenMore,
  hostCameraSurface,
  anchorsRef,
  videoAspect,
  effectConfig,
  stickerConfig,
  backdropGradient,
  roomCoverUrl,
}: MultiGuestStagePreviewProps) {
  const safeGuestCount = Math.max(1, Math.min(12, maxSeats));
  const layout = getMultiGuestGridLayout(safeGuestCount, isLandscape);
  const hostName = myAccount.displayName || myAccount.username || 'Host';
  const micActive = previewMicLevel > 12;

  return (
    <div className="w-full h-full px-2 py-1 flex flex-col min-h-0">
      <div
        className={`relative w-full h-full min-h-0 rounded-2xl overflow-hidden grid ${layout.gridClass} gap-1 transition-all duration-200`}
      >
        {/* PERMANENT SEPARATE HOST VIDEO BOX (NEVER COUNTED AS GUEST SLOT 1) */}
        <div
          className={`${layout.hostClass} relative rounded-xl overflow-hidden bg-[#13052E]/85 border border-[#C084FC]/30 transition-all duration-200 min-w-0 min-h-0`}
        >
          {/* Host Background Fallback + Live Beautified Camera */}
          <div className={`absolute inset-0 ${backdropGradient}`}>
            {roomCoverUrl && (
              <img
                src={roomCoverUrl}
                alt="Stage Background"
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
            )}
          </div>

          {previewCamOn && !previewError ? (
            <div className="relative z-10 w-full h-full">
              {hostCameraSurface}
              <LiveEffectStickerOverlay
                effectConfig={effectConfig}
                stickerConfig={stickerConfig}
                anchorsRef={anchorsRef}
                mirror={previewFacingMode === 'user'}
                videoAspect={videoAspect}
                className="z-20"
              />
            </div>
          ) : (
            <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-2 text-center">
              <img
                src={
                  myAccount.profilePicture ||
                  roomCoverUrl ||
                  '/hiraya-emblem.svg'
                }
                alt={hostName}
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-full object-cover border border-[#E879F9]/75 shadow-[0_0_16px_rgba(168,85,247,0.45)]"
              />
              <span className="mt-1.5 text-[10px] font-semibold text-[#F5D0FE]">
                {previewError ? 'Camera Blocked' : 'Camera Off'}
              </span>
              {previewError && onRetryPreview ? (
                <button
                  type="button"
                  onClick={onRetryPreview}
                  className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7C3AED] text-[9.5px] font-bold text-white cursor-pointer"
                >
                  <RefreshCw size={10} />
                  <span>Retry</span>
                </button>
              ) : (
                !previewCamOn && (
                  <button
                    type="button"
                    onClick={onTogglePreviewCam}
                    className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7C3AED]/85 text-[9.5px] font-bold text-white cursor-pointer"
                  >
                    <Video size={10} />
                    <span>Cam On</span>
                  </button>
                )
              )}
            </div>
          )}

          {/* Top-Left HOST Badge + Access Pill */}
          <div className="absolute top-1.5 left-1.5 right-1.5 z-30 flex items-center justify-between gap-1 pointer-events-none">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED]/90 to-[#A855F7]/90 border border-[#F4D06F]/55 text-[9px] font-extrabold text-[#FFF7D6] tracking-wide">
              <Crown size={9} className="text-[#F4D06F]" />
              <span>HOST</span>
            </span>

            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                type="button"
                onClick={onTogglePreviewCam}
                aria-label={previewCamOn ? 'Turn Camera Off' : 'Turn Camera On'}
                className="w-6 h-6 rounded-full bg-black/55 border border-white/20 text-white hover:border-[#F4D06F] flex items-center justify-center cursor-pointer"
              >
                {previewCamOn ? <Video size={11} /> : <VideoOff size={11} className="text-[#FDA4AF]" />}
              </button>
              <button
                type="button"
                onClick={onFlipPreviewCamera}
                aria-label="Flip Front or Back Camera"
                className="w-6 h-6 rounded-full bg-black/55 border border-white/20 text-white hover:border-[#F4D06F] flex items-center justify-center cursor-pointer"
              >
                <SwitchCamera size={11} />
              </button>
            </div>
          </div>

          {/* Bottom Host Username + Mic Status + Room Title Trigger */}
          <div className="absolute bottom-0 inset-x-0 z-30 px-1.5 py-1.5 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={onOpenMore}
              className="min-w-0 text-left cursor-pointer"
              title={roomTitle || hostName}
            >
              <p className="text-[10px] font-bold text-white truncate leading-tight">
                {hostName}
              </p>
              <p className="text-[8.5px] font-medium text-[#DDD6FE]/85 truncate leading-tight">
                {accessMode === 'private' ? 'Private Seats' : 'Public Seats'} · {safeGuestCount}G
              </p>
            </button>

            <span
              aria-label="Host Microphone Active"
              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                previewError
                  ? 'bg-rose-500/75 text-white'
                  : micActive
                    ? 'bg-[#10B981]/85 text-[#041D13]'
                    : 'bg-black/60 text-[#E9D5FF]'
              }`}
            >
              {previewError ? <MicOff size={10} /> : <Mic size={10} />}
            </span>
          </div>
        </div>

        {/* EXACT N GUEST SLOTS (HOST EXCLUDED) */}
        {Array.from({ length: safeGuestCount }, (_, slotIdx) => {
          const assignedUid = invitedGuestUids[slotIdx];
          const guest = assignedUid ? memberByUid.get(assignedUid) : undefined;
          const isEven = slotIdx % 2 === 0;

          return (
            <button
              key={`guest-slot-${slotIdx}`}
              type="button"
              onClick={() => onOpenInviteSlot(slotIdx)}
              aria-label={
                guest
                  ? `Guest ${slotIdx + 1}: ${guest.displayName}`
                  : `Guest ${slotIdx + 1}: Invite Guest`
              }
              className={`relative rounded-xl overflow-hidden border border-white/10 hover:border-[#F4D06F]/55 flex flex-col items-center justify-center p-1 cursor-pointer active:scale-[0.98] transition-all duration-150 min-w-0 min-h-0 ${
                isEven
                  ? 'bg-[#1E0A47]/65 hover:bg-[#2A0E5E]/75'
                  : 'bg-[#170738]/65 hover:bg-[#240B52]/75'
              }`}
            >
              {guest ? (
                <>
                  <img
                    src={guest.profilePicture || '/hiraya-emblem.svg'}
                    alt={guest.displayName}
                    className="absolute inset-0 w-full h-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35" />

                  <div className="absolute top-1 left-1 right-1 z-10 flex items-center justify-between gap-1">
                    <span className="px-1.5 py-0.5 rounded-full bg-black/55 text-[8px] font-bold text-[#F4D06F]">
                      G{slotIdx + 1}
                    </span>
                    <span className="w-4 h-4 rounded-full bg-black/55 text-[#E9D5FF] flex items-center justify-center">
                      <VideoOff size={8} />
                    </span>
                  </div>

                  <span className="relative z-10 mt-auto w-full inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-full bg-black/65 text-[9.5px] font-semibold text-white truncate">
                    <Mic size={8} className="text-[#E879F9] shrink-0" />
                    <span className="truncate">{guest.displayName.split(' ')[0]}</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-full bg-black/35 text-[8px] font-semibold text-[#C4B5FD]">
                    Guest {slotIdx + 1}
                  </span>
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-black/35 text-[#A78BFA]/80 flex items-center justify-center">
                    <MicOff size={8} />
                  </span>

                  <div
                    className={`rounded-full bg-[#3B147E]/65 border border-[#C084FC]/30 flex items-center justify-center text-white/95 ${
                      layout.compactTile ? 'w-6 h-6 mt-2' : 'w-8 h-8 mt-1'
                    }`}
                  >
                    <Plus size={layout.compactTile ? 13 : 16} />
                  </div>
                  <span
                    className={`mt-1 font-semibold text-[#E9D5FF] leading-none truncate max-w-full ${
                      layout.compactTile ? 'text-[8.5px]' : 'text-[10px]'
                    }`}
                  >
                    Invite Guest
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
