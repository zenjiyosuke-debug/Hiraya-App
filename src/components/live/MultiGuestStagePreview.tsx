import { type ReactNode } from 'react';
import {
  Lock,
  Mic,
  MicOff,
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
      // 2 total boxes (1 Host + 1 Guest)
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
      // 3 total boxes (1 Host + 2 Guests)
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
      // 4 total boxes (1 Host + 3 Guests) -> 2x2 equal grid
      return {
        gridClass: 'grid-cols-2 grid-rows-2',
        hostClass: 'col-span-1 row-span-1',
        compactTile: false,
        cols: 2,
        rows: 2,
        rowCounts: [2, 2],
        equalBoxes: true,
        visualRatio: '1 / 1',
      };
    case 4:
      // 5 total boxes (legacy 1 Host + 4 Guests) -> 3x2 grid with 2x1 Host
      return {
        gridClass: 'grid-cols-3 grid-rows-2',
        hostClass: 'col-span-2 row-span-1',
        compactTile: false,
        cols: 3,
        rows: 2,
        rowCounts: [2, 3],
        equalBoxes: false,
        visualRatio: '6 / 5',
      };
    case 5:
      // 6 total boxes (1 Host + 5 Guests) -> 3x3 asymmetric grid: Host 2x2 top-left, 1 & 2 right, 3..5 bottom
      return {
        gridClass: 'grid-cols-3 grid-rows-3',
        hostClass: 'col-span-2 row-span-2',
        compactTile: false,
        cols: 3,
        rows: 3,
        rowCounts: [3, 3, 3],
        equalBoxes: false,
        visualRatio: '1 / 1',
      };
    case 6:
      // 7 total boxes (legacy 1 Host + 6 Guests) -> 4x2 grid with 2x1 Host
      return {
        gridClass: 'grid-cols-4 grid-rows-2',
        hostClass: 'col-span-2 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 2,
        rowCounts: [3, 4],
        equalBoxes: false,
        visualRatio: '4 / 3',
      };
    case 7:
      // 8 total boxes (1 Host + 7 Guests) -> 4x2 equal grid
      return {
        gridClass: 'grid-cols-4 grid-rows-2',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 2,
        rowCounts: [4, 4],
        equalBoxes: true,
        visualRatio: '4 / 3',
      };
    case 8:
      // 9 total boxes (1 Host + 8 Guests) -> 3x3 equal grid
      return {
        gridClass: 'grid-cols-3 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 3,
        rows: 3,
        rowCounts: [3, 3, 3],
        equalBoxes: true,
        visualRatio: '1 / 1',
      };
    case 9:
      // 10 total boxes (1 Host + 9 Guests) -> 4x3 grid with 2x1 Host + 1..9
      return {
        gridClass: 'grid-cols-4 grid-rows-3',
        hostClass: 'col-span-2 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 3,
        rowCounts: [3, 3, 4],
        equalBoxes: false,
        visualRatio: '4 / 3',
      };
    case 10:
      // 11 total boxes (legacy 1 Host + 10 Guests) -> 4x3 grid with 2x1 Host + 1..10
      return {
        gridClass: 'grid-cols-4 grid-rows-3',
        hostClass: 'col-span-2 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 3,
        rowCounts: [3, 4, 4],
        equalBoxes: false,
        visualRatio: '4 / 3',
      };
    case 11:
      // 12 total boxes (1 Host + 11 Guests) -> 4x3 equal grid
      return {
        gridClass: 'grid-cols-4 grid-rows-3',
        hostClass: 'col-span-1 row-span-1',
        compactTile: true,
        cols: 4,
        rows: 3,
        rowCounts: [4, 4, 4],
        equalBoxes: true,
        visualRatio: '4 / 3',
      };
    case 12:
    default:
      // 13 total boxes (legacy 1 Host + 12 Guests) -> 5x3 grid with 2x1 Host + 1..12
      return {
        gridClass: 'grid-cols-5 grid-rows-3',
        hostClass: 'col-span-2 row-span-1',
        compactTile: true,
        cols: 5,
        rows: 3,
        rowCounts: [4, 4, 5],
        equalBoxes: false,
        visualRatio: '5 / 3',
      };
  }
}

export function GlassHeartPlusIcon({
  size = 44,
  locked = false,
}: {
  size?: number;
  locked?: boolean;
}) {
  return (
    <div
      className="relative inline-flex items-center justify-center select-none pointer-events-none"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className="w-full h-full drop-shadow-[0_2px_8px_rgba(0,0,0,0.22)]"
      >
        <path
          d="M24 41.5C23.4 41.5 22.8 41.3 22.3 40.9C15.6 35.7 5.5 27.6 5.5 17.4C5.5 11.2 10.3 6.5 16.3 6.5C19.7 6.5 22.5 8.1 24 10.4C25.5 8.1 28.3 6.5 31.7 6.5C37.7 6.5 42.5 11.2 42.5 17.4C42.5 27.6 32.4 35.7 25.7 40.9C25.2 41.3 24.6 41.5 24 41.5Z"
          fill={locked ? 'rgba(58, 12, 24, 0.55)' : 'rgba(255, 255, 255, 0.16)'}
          stroke={locked ? 'rgba(253, 164, 175, 0.45)' : 'rgba(255, 255, 255, 0.24)'}
          strokeWidth="1.5"
        />
      </svg>
      {locked ? (
        <Lock
          size={Math.max(11, Math.round(size * 0.34))}
          className="absolute text-[#FDA4AF]"
        />
      ) : (
        <svg
          width={Math.max(12, Math.round(size * 0.38))}
          height={Math.max(12, Math.round(size * 0.38))}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="absolute"
        >
          <path
            d="M12 5V19M5 12H19"
            stroke="rgba(255,255,255,0.82)"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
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
  const hostAvatar =
    myAccount.profilePicture || roomCoverUrl || '/hiraya-emblem.svg';
  const micActive = previewMicLevel > 12;
  const denseTile = layout.cols >= 4;
  const isThreeSlot = safeGuestCount === 2;
  const isSixBoxHero = safeGuestCount === 5;

  const renderHostTile = () => (
    <div
      key="host-box"
      className={`${layout.hostClass} relative overflow-hidden bg-[#10183A]/45 border border-white/85 min-w-0 min-h-0 w-full h-full`}
    >
      {/* Crisp Stage Backdrop When Off-Cam */}
      {(!previewCamOn || Boolean(previewError)) && (
        <div className={`absolute inset-0 opacity-45 ${backdropGradient}`}>
          <div className="absolute inset-0 bg-[#0D0322]/35 pointer-events-none" />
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
              isThreeSlot || (denseTile && !isSixBoxHero)
                ? 'w-9 h-9 sm:w-11 sm:h-11'
                : isSixBoxHero || !layout.compactTile
                  ? 'w-14 h-14 sm:w-18 sm:h-18'
                  : 'w-11 h-11 sm:w-13 sm:h-13'
            } rounded-full object-cover ring-1 ring-white/55`}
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
                className="mt-1 w-6 h-6 rounded-full bg-black/45 border border-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <Video size={11} />
              </button>
            )
          )}
        </div>
      )}

      {/* Top-Left Stage Badge + Top-Right Quick Cam Controls */}
      <div className="absolute top-1 left-1 right-1 z-30 flex items-center justify-between gap-1 pointer-events-none">
        <button
          type="button"
          onClick={onOpenMore}
          title={`${roomTitle || hostName} (${accessMode})`}
          aria-label={`Host (${accessMode})`}
          className="pointer-events-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/45 border border-white/15 text-[9px] font-bold text-[#FDE68A] cursor-pointer"
        >
          <span>Host</span>
        </button>

        <div className="flex items-center gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={onTogglePreviewCam}
            aria-label={previewCamOn ? 'Turn Camera Off' : 'Turn Camera On'}
            className="w-5.5 h-5.5 rounded-full bg-black/50 text-white hover:text-[#F4D06F] flex items-center justify-center cursor-pointer"
          >
            {previewCamOn ? (
              <Video size={10} />
            ) : (
              <VideoOff size={10} className="text-[#FDA4AF]" />
            )}
          </button>
          <button
            type="button"
            onClick={onFlipPreviewCamera}
            aria-label="Flip Front or Back Camera"
            className="w-5.5 h-5.5 rounded-full bg-black/50 text-white hover:text-[#F4D06F] flex items-center justify-center cursor-pointer"
          >
            <SwitchCamera size={10} />
          </button>
        </div>
      </div>

      {/* Bottom-Left Host Label + Bottom-Right Mic Status */}
      <div className="absolute bottom-1 left-1 right-1 z-30 flex items-center justify-between gap-1 pointer-events-none">
        <div className="inline-flex items-center gap-1 min-w-0">
          <span className="px-1.5 py-0 rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#0D9488] text-[8.5px] font-extrabold text-white shrink-0">
            Host
          </span>
          <span className="text-[9.5px] font-semibold text-white truncate drop-shadow">
            {hostName}
          </span>
        </div>

        <span
          aria-label="Host Microphone Active"
          className={`w-4.5 h-4.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
            previewError
              ? 'bg-rose-500/80 text-white'
              : micActive
                ? 'bg-[#10B981]/90 text-[#041D13]'
                : 'bg-black/55 text-[#E9D5FF]'
          }`}
        >
          {previewError ? <MicOff size={9} /> : <Mic size={9} />}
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
        className="relative overflow-hidden flex items-center justify-center p-1 cursor-pointer active:scale-[0.98] min-w-0 min-h-0 w-full h-full bg-[#10183A]/32 hover:bg-[#1A2454]/45 border-r border-b border-white/15"
      >
        {guest ? (
          <>
            <img
              src={guestAvatar}
              alt={guest.displayName}
              className={`relative z-10 rounded-full object-cover ring-1 ring-white/50 ${
                isThreeSlot || denseTile
                  ? 'w-8 h-8 sm:w-9 sm:h-9'
                  : layout.compactTile
                    ? 'w-10 h-10 sm:w-12 sm:h-12'
                    : 'w-12 h-12 sm:w-14 sm:h-14'
              }`}
            />

            <span className="absolute top-1 left-1.5 z-10 text-[10px] font-medium text-white/75 tabular-nums">
              {slotIdx + 1}
            </span>

            <span className="absolute bottom-1 left-1.5 right-6 z-10 text-left text-[9px] font-semibold text-white/95 truncate drop-shadow">
              {guest.displayName}
            </span>

            <span className="absolute bottom-1 right-1 z-10 w-4 h-4 rounded-full bg-black/55 text-[#34D399] flex items-center justify-center">
              <Mic size={8} />
            </span>
          </>
        ) : (
          <>
            <span className="absolute top-1 left-1.5 text-[10px] font-medium text-white/60 tabular-nums">
              {slotIdx + 1}
            </span>

            <GlassHeartPlusIcon
              size={
                isThreeSlot ? 32 : denseTile ? 36 : layout.compactTile ? 40 : 46
              }
            />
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
                }
              : {
                  width: `min(88cqw, calc(min(100cqh, 21dvh) * 2.7))`,
                  height: `min(100cqh, 21dvh, calc(88cqw / 2.7))`,
                }
            : isLandscape
              ? {
                  width: `min(100cqw, calc(100cqh * (${layout.visualRatio})))`,
                  height: `min(100cqh, calc(100cqw / (${layout.visualRatio})))`,
                }
              : {
                  width: `min(100cqw, calc(min(100cqh, 48dvh) * (${layout.visualRatio})))`,
                  height: `min(100cqh, 48dvh, calc(100cqw / (${layout.visualRatio})))`,
                }
        }
        className={`relative overflow-hidden bg-[#0D1330]/30 border-t border-l border-white/15 grid ${layout.gridClass}`}
      >
        {renderHostTile()}
        {Array.from({ length: safeGuestCount }, (_, slotIdx) =>
          renderGuestTile(slotIdx)
        )}
      </div>
    </div>
  );
}
