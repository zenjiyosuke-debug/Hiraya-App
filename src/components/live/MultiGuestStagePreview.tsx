import { memo, type ReactNode } from 'react';
import {
  Crown,
  Heart,
  Lock,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Sofa,
  SwitchCamera,
  Video,
  VideoOff,
} from 'lucide-react';
import type { MemberDirectoryProfile, UserAccount } from '../../types/community';
import type { FaceAnchors } from './beautyEngine';
import { LiveEffectStickerOverlay } from './LiveEffectStickerOverlay';
import { MicWaveAvatarRing } from './MicWaveAvatarRing';
import {
  type CameraFacingMode,
  type LiveAccessMode,
  type LiveEffectConfig,
  type LiveStickerConfig,
  type MicDecorId,
  type MultiGuestLayoutVariant,
  type VoiceWaveId,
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
  _isLandscape: boolean,
  layoutVariant: MultiGuestLayoutVariant = 'asymmetric'
): GridPlacement {
  const count = Math.max(1, Math.min(12, guestCount));

  switch (count) {
    case 1:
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
      if (layoutVariant === 'asymmetric') {
        // Video-exact default 4-seat split: Large Host left (3 cols x 3 rows) + 3 stacked Guest slots right
        return {
          gridClass: 'grid-cols-4 grid-rows-3',
          hostClass: 'col-span-3 row-span-3',
          compactTile: false,
          cols: 4,
          rows: 3,
          rowCounts: [2, 2],
          equalBoxes: false,
          visualRatio: '4 / 3',
        };
      }
      // Video 00:34: 2x2 Equal Grid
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
      if (layoutVariant === 'equal') {
        return {
          gridClass: 'grid-cols-3 grid-rows-2',
          hostClass: 'col-span-1 row-span-1',
          compactTile: false,
          cols: 3,
          rows: 2,
          rowCounts: [3, 3],
          equalBoxes: true,
          visualRatio: '6 / 5',
        };
      }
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
  decorId = 'plus',
}: {
  size?: number;
  locked?: boolean;
  decorId?: MicDecorId;
}) {
  const iconSize = Math.max(16, Math.round(size * 0.46));

  if (locked) {
    return (
      <Lock
        size={Math.max(15, Math.round(size * 0.4))}
        strokeWidth={1.75}
        className="text-[#FDA4AF]/75 select-none pointer-events-none"
      />
    );
  }

  if (decorId === 'sofa') {
    return (
      <Sofa
        size={iconSize}
        strokeWidth={1.65}
        className="text-white/80 select-none pointer-events-none"
      />
    );
  }

  if (decorId === 'heart') {
    return (
      <span className="relative inline-flex items-center justify-center pointer-events-none select-none">
        <Heart
          size={iconSize + 2}
          strokeWidth={1.75}
          className="text-[#F472B6]/85 fill-[#F472B6]/20"
        />
        <Plus
          size={Math.max(10, Math.round(iconSize * 0.45))}
          strokeWidth={2.5}
          className="absolute text-white"
        />
      </span>
    );
  }

  if (decorId === 'crown') {
    return (
      <Crown
        size={iconSize}
        strokeWidth={1.75}
        className="text-[#FDE047]/85 select-none pointer-events-none"
      />
    );
  }

  return (
    <span className="w-8 h-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center pointer-events-none select-none">
      <Plus
        size={Math.max(15, Math.round(iconSize * 0.72))}
        strokeWidth={2.1}
        className="text-white/80"
      />
    </span>
  );
}

export const GlassSeatPlusIcon = GlassHeartPlusIcon;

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
  mirrorCamera?: boolean;
  layoutVariant?: MultiGuestLayoutVariant;
  micDecorId?: MicDecorId;
  voiceWaveId?: VoiceWaveId;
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

export const MultiGuestStagePreview = memo(function MultiGuestStagePreview({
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
  mirrorCamera = true,
  layoutVariant = 'asymmetric',
  micDecorId = 'plus',
  voiceWaveId = 'aqua_ring',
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
  roomCoverUrl,
}: MultiGuestStagePreviewProps) {
  const safeGuestCount = Math.max(1, Math.min(12, maxSeats));
  const layout = getMultiGuestGridLayout(safeGuestCount, isLandscape, layoutVariant);
  const hostName = myAccount.displayName || myAccount.username || 'Host';
  const hostAvatar =
    myAccount.profilePicture || roomCoverUrl || '/hiraya-emblem.svg';
  const micActive = previewMicLevel > 12;
  const denseTile = layout.cols >= 4 && safeGuestCount !== 3;
  const isThreeSlot = safeGuestCount === 2;
  const isSixBoxHero = safeGuestCount === 5 && layoutVariant !== 'equal';

  const renderHostTile = () => (
    <div
      key="host-box"
      className={`${layout.hostClass} relative overflow-hidden ${
        previewCamOn && !previewError ? 'bg-black/30' : 'bg-white/[0.06]'
      } border-r border-b border-white/20 min-w-0 min-h-0 w-full h-full`}
    >
      {previewCamOn && !previewError ? (
        <div className="relative z-10 w-full h-full">
          {hostCameraSurface}
          <LiveEffectStickerOverlay
            effectConfig={effectConfig}
            stickerConfig={stickerConfig}
            anchorsRef={anchorsRef}
            mirror={mirrorCamera && previewFacingMode === 'user'}
            videoAspect={videoAspect}
            className="z-20"
          />
        </div>
      ) : (
        <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-1.5">
          <MicWaveAvatarRing
            voiceWaveId={voiceWaveId}
            speaking={micActive}
            preview={voiceWaveId !== 'none'}
            level={previewMicLevel}
            lightweightPreview={!micActive}
            compact={isThreeSlot || (denseTile && !isSixBoxHero)}
          >
            <img
              src={hostAvatar}
              alt={hostName}
              className={`${
                isThreeSlot || (denseTile && !isSixBoxHero)
                  ? 'w-9 h-9 sm:w-11 sm:h-11'
                  : isSixBoxHero || !layout.compactTile
                    ? 'w-14 h-14 sm:w-18 sm:h-18'
                    : 'w-11 h-11 sm:w-13 sm:h-13'
              } rounded-full object-cover`}
            />
          </MicWaveAvatarRing>
          {previewError && onRetryPreview ? (
            <button
              type="button"
              onClick={onRetryPreview}
              aria-label="Retry Camera"
              className="mt-1.5 w-6 h-6 rounded-full bg-[#06B6D4] text-[#04131A] flex items-center justify-center cursor-pointer"
            >
              <RefreshCw size={11} />
            </button>
          ) : (
            !previewCamOn && (
              <button
                type="button"
                onClick={onTogglePreviewCam}
                aria-label="Turn Camera On"
                className="mt-1.5 w-6 h-6 rounded-full bg-black/50 border border-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <Video size={11} />
              </button>
            )
          )}
        </div>
      )}

      {/* Top-Left Access Badge + Top-Right Quick Cam Controls */}
      <div className="absolute top-1.5 left-1.5 right-1.5 z-30 flex items-center justify-between gap-1 pointer-events-none">
        <button
          type="button"
          onClick={onOpenMore}
          title={`${roomTitle || hostName} (${accessMode})`}
          aria-label={`Host (${accessMode})`}
          className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 border border-white/15 text-[9px] font-bold text-white/95 cursor-pointer"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#22D3EE]" />
          <span>{accessMode === 'private' ? 'Private' : 'Host'}</span>
        </button>

        <div className="flex items-center gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={onTogglePreviewCam}
            aria-label={previewCamOn ? 'Turn Camera Off' : 'Turn Camera On'}
            className="w-6 h-6 rounded-full bg-black/45 text-white hover:text-[#22D3EE] flex items-center justify-center cursor-pointer"
          >
            {previewCamOn ? (
              <Video size={11} />
            ) : (
              <VideoOff size={11} className="text-[#FDA4AF]" />
            )}
          </button>
          <button
            type="button"
            onClick={onFlipPreviewCamera}
            aria-label="Flip Front or Back Camera"
            className="w-6 h-6 rounded-full bg-black/45 text-white hover:text-[#22D3EE] flex items-center justify-center cursor-pointer"
          >
            <SwitchCamera size={11} />
          </button>
        </div>
      </div>

      {/* Bottom-Left Host Label + Bottom-Right Mic Status */}
      <div className="absolute bottom-1.5 left-1.5 right-1.5 z-30 flex items-center justify-between gap-1 pointer-events-none">
        <div className="inline-flex items-center gap-1 min-w-0">
          <span className="px-1.5 py-0 rounded-full bg-[#22D3EE]/90 text-[8.5px] font-extrabold text-[#04131A] shrink-0">
            Host
          </span>
          <span className="text-[10px] font-semibold text-white truncate drop-shadow">
            {hostName}
          </span>
        </div>

        <span
          aria-label="Host Microphone Active"
          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
            previewError
              ? 'bg-rose-500/80 text-white'
              : micActive
                ? 'bg-[#22D3EE] text-[#04131A]'
                : 'bg-black/45 text-white/90'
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
          guest ? `Seat ${slotIdx + 1}: ${guest.displayName}` : `Seat ${slotIdx + 1}`
        }
        className="relative overflow-hidden flex items-center justify-center p-1 cursor-pointer active:scale-[0.98] transition-colors duration-75 min-w-0 min-h-0 w-full h-full bg-white/[0.06] hover:bg-white/[0.12] border-r border-b border-white/14"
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
            <span className="absolute top-1 left-1.5 text-[10px] font-medium text-white/55 tabular-nums">
              {slotIdx + 1}
            </span>

            <GlassHeartPlusIcon
              decorId={micDecorId}
              size={
                isThreeSlot ? 32 : denseTile ? 36 : layout.compactTile ? 40 : 44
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
                  width: `min(100cqw, calc(min(100cqh, 46dvh) * (${layout.visualRatio})))`,
                  height: `min(100cqh, 46dvh, calc(100cqw / (${layout.visualRatio})))`,
                }
        }
        className={`relative overflow-hidden bg-black/20 border-t border-l border-white/14 grid ${layout.gridClass}`}
      >
        {renderHostTile()}
        {Array.from({ length: safeGuestCount }, (_, slotIdx) =>
          renderGuestTile(slotIdx)
        )}
      </div>
    </div>
  );
});
