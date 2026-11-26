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
  cols: number;
  rows: number;
  rowCounts: readonly number[];
  equalBoxes: boolean;
  visualRatio: string;
}

export interface GridRowSlice {
  cols: number;
  startItemIndex: number;
}

export function computeGridRowSlices(rowCounts: readonly number[]): GridRowSlice[] {
  const slices: GridRowSlice[] = [];
  let cursor = 0;
  for (const cols of rowCounts) {
    slices.push({ cols, startItemIndex: cursor });
    cursor += cols;
  }
  return slices;
}

export function getMultiGuestGridLayout(
  guestCount: number,
  _isLandscape: boolean
): GridPlacement {
  const count = Math.max(1, Math.min(12, guestCount));

  switch (count) {
    case 1:
      // 2 total boxes (1 Host + 1 Guest) -> [2]
      return {
        gridClass: 'grid-cols-2 grid-rows-1',
        hostClass: 'col-span-1 row-span-1',
        compactTile: false,
        cols: 2,
        rows: 1,
        rowCounts: [2],
        equalBoxes: true,
        visualRatio: '2 / 1',
      };
    case 2:
      // 3 total boxes (Preset 2: 1 Host + 2 Guests) -> 3 equal boxes in 1 row
      return {
        gridClass: 'grid-cols-3 grid-rows-1',
        hostClass: 'col-span-1 row-span-1',
        compactTile: false,
        cols: 3,
        rows: 1,
        rowCounts: [3],
        equalBoxes: true,
        visualRatio: '12 / 5',
      };
    case 3:
      // 4 total boxes (1 Host + 3 Guests) -> 2x2 exact equal boxes
      return {
        gridClass: 'grid-cols-2 grid-rows-2',
        hostClass: 'col-span-1 row-span-1',
        compactTile: false,
        cols: 2,
        rows: 2,
        rowCounts: [2, 2],
        equalBoxes: true,
        visualRatio: '6 / 5',
      };
    case 4:
      // 5 total boxes (Preset 4: 1 Host + 4 Guests) -> 2 top + 3 bottom uniform boxes, 0 empty
      return {
        gridClass: 'grid-cols-3 grid-rows-2',
        hostClass: 'col-span-1 row-span-1',
        compactTile: false,
        cols: 3,
        rows: 2,
        rowCounts: [2, 3],
        equalBoxes: false,
        visualRatio: '5 / 4',
      };
    case 5:
      // 6 total boxes (1 Host + 5 Guests) -> 3x2 exact equal boxes
      return {
        gridClass: 'grid-cols-3 grid-rows-2',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 3,
        rows: 2,
        rowCounts: [3, 3],
        equalBoxes: true,
        visualRatio: '3 / 2',
      };
    case 6:
      // 7 total boxes (Preset 6: 1 Host + 6 Guests) -> 3 top + 4 bottom uniform boxes, 0 empty
      return {
        gridClass: 'grid-cols-4 grid-rows-2',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 2,
        rowCounts: [3, 4],
        equalBoxes: false,
        visualRatio: '4 / 3',
      };
    case 7:
      // 8 total boxes (1 Host + 7 Guests) -> 2 + 3 + 3 large boxes, 0 empty
      return {
        gridClass: 'grid-cols-3 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 3,
        rows: 3,
        rowCounts: [2, 3, 3],
        equalBoxes: false,
        visualRatio: '6 / 5',
      };
    case 8:
      // 9 total boxes (Preset 8: 1 Host + 8 Guests) -> 3x3 exact equal square boxes, 0 empty
      return {
        gridClass: 'grid-cols-3 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 3,
        rows: 3,
        rowCounts: [3, 3, 3],
        equalBoxes: true,
        visualRatio: '6 / 5',
      };
    case 9:
      // 10 total boxes (1 Host + 9 Guests) -> 3 + 3 + 4 uniform boxes, 0 empty
      return {
        gridClass: 'grid-cols-4 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 3,
        rowCounts: [3, 3, 4],
        equalBoxes: false,
        visualRatio: '6 / 5',
      };
    case 10:
      // 11 total boxes (Preset 10: 1 Host + 10 Guests) -> 3 + 4 + 4 uniform boxes, 0 empty
      return {
        gridClass: 'grid-cols-4 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 3,
        rowCounts: [3, 4, 4],
        equalBoxes: false,
        visualRatio: '6 / 5',
      };
    case 11:
      // 12 total boxes (1 Host + 11 Guests) -> 4x3 exact equal boxes
      return {
        gridClass: 'grid-cols-4 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 3,
        rowCounts: [4, 4, 4],
        equalBoxes: true,
        visualRatio: '6 / 5',
      };
    case 12:
    default:
      // 13 total boxes (Preset 12: 1 Host + 12 Guests) -> 4 + 4 + 5 uniform boxes, 0 empty
      return {
        gridClass: 'grid-cols-5 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 5,
        rows: 3,
        rowCounts: [4, 4, 5],
        equalBoxes: false,
        visualRatio: '6 / 5',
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
  const rowSlices = computeGridRowSlices(layout.rowCounts);
  const hostName = myAccount.displayName || myAccount.username || 'Host';
  const hostAvatar =
    myAccount.profilePicture || roomCoverUrl || '/hiraya-emblem.svg';
  const micActive = previewMicLevel > 12;
  const denseTile = layout.cols >= 5;
  const isThreeSlot = safeGuestCount === 2;

  const renderHostTile = () => (
    <div
      key="host-box"
      className="relative rounded-md overflow-hidden bg-[#150633] min-w-0 min-h-0 w-full h-full"
    >
          {/* Crisp Stage Backdrop When Off-Cam */}
          {(!previewCamOn || Boolean(previewError)) && (
            <div className={`absolute inset-0 ${backdropGradient}`}>
              <div className="absolute inset-0 bg-[#0D0322]/40 pointer-events-none" />
            </div>
          )}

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
            <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-1.5">
              <img
                src={hostAvatar}
                alt={hostName}
                className={`${
                  isThreeSlot || denseTile
                    ? 'w-8 h-8 sm:w-10 sm:h-10'
                    : layout.compactTile
                      ? 'w-11 h-11 sm:w-13 sm:h-13'
                      : 'w-13 h-13 sm:w-16 sm:h-16'
                } rounded-full object-cover ring-1 ring-[#E879F9]/75`}
              />
              {previewError && onRetryPreview ? (
                <button
                  type="button"
                  onClick={onRetryPreview}
                  aria-label="Retry Camera"
                  className="mt-1 w-6 h-6 rounded-full bg-[#7C3AED] text-white flex items-center justify-center cursor-pointer"
                >
                  <RefreshCw size={11} />
                </button>
              ) : (
                !previewCamOn && (
                  <button
                    type="button"
                    onClick={onTogglePreviewCam}
                    aria-label="Turn Camera On"
                    className="mt-1 w-6 h-6 rounded-full bg-[#7C3AED]/85 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Video size={11} />
                  </button>
                )
              )}
            </div>
          )}

          {/* Top-Left Crown Icon + Top-Right Cam Controls */}
          <div
            className={`absolute ${
              isThreeSlot ? 'top-1 left-1 right-1' : 'top-1.5 left-1.5 right-1.5'
            } z-30 flex items-center justify-between gap-1 pointer-events-none`}
          >
            <button
              type="button"
              onClick={onOpenMore}
              title={`${roomTitle || hostName} (${accessMode})`}
              aria-label={`Host (${accessMode})`}
              className={`pointer-events-auto ${
                isThreeSlot ? 'w-4 h-4' : 'w-5.5 h-5.5'
              } rounded-full bg-gradient-to-r from-[#7C3AED]/90 to-[#A855F7]/90 flex items-center justify-center text-[#F4D06F] cursor-pointer`}
            >
              <Crown size={isThreeSlot ? 8 : 10} />
            </button>

            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                type="button"
                onClick={onTogglePreviewCam}
                aria-label={previewCamOn ? 'Turn Camera Off' : 'Turn Camera On'}
                className={`${
                  isThreeSlot ? 'w-4.5 h-4.5' : 'w-6 h-6'
                } rounded-full bg-black/55 text-white hover:text-[#F4D06F] flex items-center justify-center cursor-pointer`}
              >
                {previewCamOn ? (
                  <Video size={isThreeSlot ? 9 : 11} />
                ) : (
                  <VideoOff size={isThreeSlot ? 9 : 11} className="text-[#FDA4AF]" />
                )}
              </button>
              <button
                type="button"
                onClick={onFlipPreviewCamera}
                aria-label="Flip Front or Back Camera"
                className={`${
                  isThreeSlot ? 'w-4.5 h-4.5' : 'w-6 h-6'
                } rounded-full bg-black/55 text-white hover:text-[#F4D06F] flex items-center justify-center cursor-pointer`}
              >
                <SwitchCamera size={isThreeSlot ? 9 : 11} />
              </button>
            </div>
          </div>

          {/* Bottom-Right Mic Status Icon Only */}
          <div
            className={`absolute ${
              isThreeSlot ? 'bottom-1 right-1' : 'bottom-1.5 right-1.5'
            } z-30 pointer-events-none`}
          >
            <span
              aria-label="Host Microphone Active"
              className={`${
                isThreeSlot ? 'w-4 h-4' : 'w-5 h-5'
              } rounded-full flex items-center justify-center transition-colors ${
                previewError
                  ? 'bg-rose-500/80 text-white'
                  : micActive
                    ? 'bg-[#10B981]/90 text-[#041D13]'
                    : 'bg-black/60 text-[#E9D5FF]'
              }`}
            >
              {previewError ? (
                <MicOff size={isThreeSlot ? 8 : 10} />
              ) : (
                <Mic size={isThreeSlot ? 8 : 10} />
              )}
            </span>
          </div>
    </div>
  );

  const renderGuestTile = (slotIdx: number) => {
    const assignedUid = invitedGuestUids[slotIdx];
    const guest = assignedUid ? memberByUid.get(assignedUid) : undefined;
    const guestAvatar = guest?.profilePicture || '/hiraya-emblem.svg';

    return (
      <button
        key={`guest-slot-${slotIdx}`}
        type="button"
        onClick={() => onOpenInviteSlot(slotIdx)}
        aria-label={
          guest
            ? `Seat ${slotIdx + 1}: ${guest.displayName}`
            : `Seat ${slotIdx + 1}`
        }
        className="relative rounded-md overflow-hidden flex items-center justify-center p-1 cursor-pointer active:scale-[0.98] min-w-0 min-h-0 w-full h-full bg-[#150633] hover:bg-[#1E0A46]"
      >
        {guest ? (
          <>
            <img
              src={guestAvatar}
              alt={guest.displayName}
              className={`relative z-10 rounded-full object-cover ring-1 ring-[#E879F9]/70 ${
                isThreeSlot || denseTile
                  ? 'w-8 h-8 sm:w-9 sm:h-9'
                  : layout.compactTile
                    ? 'w-10 h-10 sm:w-12 sm:h-12'
                    : 'w-12 h-12 sm:w-14 sm:h-14'
              }`}
            />

            <div className="absolute top-1 left-1 right-1 z-10 flex items-center justify-between gap-1">
              <span
                className={`${
                  isThreeSlot ? 'min-w-[14px] h-3.5 text-[8px]' : 'min-w-[16px] h-4 text-[8.5px]'
                } px-1 rounded-full bg-black/55 font-extrabold text-[#F4D06F] flex items-center justify-center tabular-nums`}
              >
                {slotIdx + 1}
              </span>
              <span
                className={`${
                  isThreeSlot ? 'w-3.5 h-3.5' : 'w-4 h-4'
                } rounded-full bg-black/55 text-[#E9D5FF] flex items-center justify-center`}
              >
                <VideoOff size={isThreeSlot ? 7 : 8} />
              </span>
            </div>

            <span
              className={`absolute bottom-1 right-1 z-10 ${
                isThreeSlot ? 'w-3.5 h-3.5' : 'w-4.5 h-4.5'
              } rounded-full bg-black/60 text-[#E879F9] flex items-center justify-center`}
            >
              <Mic size={isThreeSlot ? 7 : 9} />
            </span>
          </>
        ) : (
          <>
            <span
              className={`absolute top-1 left-1 ${
                isThreeSlot ? 'min-w-[14px] h-3.5 text-[8px]' : 'min-w-[16px] h-4 text-[8.5px]'
              } px-1 rounded-full bg-black/38 font-bold text-[#C4B5FD] flex items-center justify-center tabular-nums`}
            >
              {slotIdx + 1}
            </span>
            <span
              className={`absolute top-1 right-1 ${
                isThreeSlot ? 'w-3.5 h-3.5' : 'w-4 h-4'
              } rounded-full bg-black/35 text-[#A78BFA]/80 flex items-center justify-center`}
            >
              <MicOff size={isThreeSlot ? 7 : 8} />
            </span>

            <div
              className={`rounded-full bg-[#3B147E]/70 flex items-center justify-center text-white/95 ${
                isThreeSlot ? 'w-6 h-6' : layout.compactTile ? 'w-7 h-7' : 'w-9 h-9'
              }`}
            >
              <Plus size={isThreeSlot ? 12 : layout.compactTile ? 14 : 18} />
            </div>
          </>
        )}
      </button>
    );
  };

  return (
    <div
      style={{ containerType: 'size' }}
      className="w-full h-full px-0 py-0 flex items-center justify-center min-h-0"
    >
      <div
        style={
          isThreeSlot
            ? isLandscape
              ? {
                  width: `min(76cqw, calc(48cqh * 2.7))`,
                  height: `min(48cqh, calc(76cqw / 2.7))`,
                  gridTemplateRows: `repeat(${layout.rowCounts.length}, minmax(0, 1fr))`,
                }
              : {
                  width: `min(88cqw, calc(min(100cqh, 21dvh) * 2.7))`,
                  height: `min(100cqh, 21dvh, calc(88cqw / 2.7))`,
                  gridTemplateRows: `repeat(${layout.rowCounts.length}, minmax(0, 1fr))`,
                }
            : isLandscape
              ? {
                  width: `min(100cqw, calc(100cqh * (${layout.visualRatio})))`,
                  height: `min(100cqh, calc(100cqw / (${layout.visualRatio})))`,
                  gridTemplateRows: `repeat(${layout.rowCounts.length}, minmax(0, 1fr))`,
                }
              : {
                  width: `min(100cqw, calc(min(100cqh, 48dvh) * (${layout.visualRatio})))`,
                  height: `min(100cqh, 48dvh, calc(100cqw / (${layout.visualRatio})))`,
                  gridTemplateRows: `repeat(${layout.rowCounts.length}, minmax(0, 1fr))`,
                }
        }
        className={`relative overflow-hidden bg-[#09021A] grid gap-0.5 ${
          isThreeSlot ? 'rounded-xl border border-white/10' : ''
        }`}
      >
        {rowSlices.map((row, rowIdx) => (
          <div
            key={`preview-row-${rowIdx}`}
            style={{ gridTemplateColumns: `repeat(${row.cols}, minmax(0, 1fr))` }}
            className="grid gap-0.5 min-w-0 min-h-0 w-full h-full"
          >
            {Array.from({ length: row.cols }, (_, colIdx) => {
              const globalIdx = row.startItemIndex + colIdx;
              if (globalIdx === 0) return renderHostTile();
              const slotIdx = globalIdx - 1;
              if (slotIdx >= safeGuestCount) return null;
              return renderGuestTile(slotIdx);
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
