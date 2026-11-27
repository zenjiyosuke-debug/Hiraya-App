import {
  memo,
  useEffect,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import { AnimatedStickerArt } from './AnimatedStickerArt';
import type { StageFlyingSticker } from './liveOverlaysTypes';

interface StageStickerEffectsLayerProps {
  stickers: StageFlyingSticker[];
  stageShellRef: RefObject<HTMLDivElement | null>;
}

interface ResolvedFlightCoords {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  dx: number;
  dy: number;
  shouldFly: boolean;
  showSenderAvatarBadge: boolean;
}

const FLIGHT_DURATION_MS = 540;

const FlyingStickerNode = memo(function FlyingStickerNode({
  item,
  stageShellRef,
}: {
  item: StageFlyingSticker;
  stageShellRef: RefObject<HTMLDivElement | null>;
}) {
  const [coords, setCoords] = useState<ResolvedFlightCoords | null>(null);
  const [arrived, setArrived] = useState(false);

  useLayoutEffect(() => {
    const shell = stageShellRef.current;
    if (!shell) return;
    const shellRect = shell.getBoundingClientRect();
    if (shellRect.width <= 0 || shellRect.height <= 0) return;

    const escapeUid = (uid: string) =>
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(uid)
        : uid.replace(/"/g, '\\"');

    const findStageBox = (uid?: string): HTMLElement | null => {
      if (!uid) return null;
      return shell.querySelector<HTMLElement>(`[data-stage-uid="${escapeUid(uid)}"]`);
    };

    const findHeaderAvatar = (uid?: string): HTMLElement | null => {
      if (!uid) return null;
      return shell.querySelector<HTMLElement>(`[data-avatar-uid="${escapeUid(uid)}"]`);
    };

    const findAvatarImgInBox = (box: HTMLElement | null): HTMLElement | null => {
      if (!box) return null;
      const imgs = Array.from(box.querySelectorAll<HTMLElement>('img'));
      return imgs.find((img) => img.getBoundingClientRect().width >= 20) ?? imgs[0] ?? null;
    };

    const targetBox = findStageBox(item.targetUid);
    const targetAvatar = findAvatarImgInBox(targetBox) ?? findHeaderAvatar(item.targetUid);
    const targetAnchorRect = (targetAvatar ?? targetBox)?.getBoundingClientRect();
    const targetBoxRect = targetBox?.getBoundingClientRect();

    const toX = targetAnchorRect
      ? targetAnchorRect.left - shellRect.left + targetAnchorRect.width / 2
      : shellRect.width * 0.5;

    const rawToY = targetAvatar && targetAnchorRect
      ? targetAnchorRect.top - shellRect.top + targetAnchorRect.height / 2
      : targetBoxRect
        ? targetBoxRect.top - shellRect.top + targetBoxRect.height * 0.44
        : shellRect.height * 0.3;
    const toY = Math.max(56, Math.min(shellRect.height - 130, rawToY));

    const senderBox = findStageBox(item.senderUid);
    const senderAvatarEl = findAvatarImgInBox(senderBox) ?? findHeaderAvatar(item.senderUid);
    const senderAnchorRect = (senderAvatarEl ?? senderBox)?.getBoundingClientRect();
    const toolbarOrigin = shell
      .querySelector<HTMLElement>('[data-sticker-origin="true"]')
      ?.getBoundingClientRect();

    const isSelfTarget = Boolean(item.senderUid && item.senderUid === item.targetUid);

    const fromX = senderAnchorRect
      ? senderAnchorRect.left - shellRect.left + senderAnchorRect.width / 2
      : toolbarOrigin
        ? toolbarOrigin.left - shellRect.left + toolbarOrigin.width / 2
        : shellRect.width * 0.24;

    const fromY = senderAnchorRect
      ? senderAnchorRect.top - shellRect.top + senderAnchorRect.height / 2
      : toolbarOrigin
        ? toolbarOrigin.top - shellRect.top - 18
        : shellRect.height - 76;

    const dx = Math.round(fromX - toX);
    const dy = Math.round(fromY - toY);
    const distance = Math.hypot(dx, dy);

    const shouldFly = !isSelfTarget && distance >= 18;
    const showSenderAvatarBadge = Boolean(
      shouldFly && !senderAnchorRect && item.senderAvatar
    );

    setCoords({
      fromX,
      fromY,
      toX,
      toY,
      dx,
      dy,
      shouldFly,
      showSenderAvatarBadge,
    });
    setArrived(!shouldFly);
  }, [item.id, item.senderUid, item.senderAvatar, item.targetUid, stageShellRef]);

  useEffect(() => {
    if (!coords || !coords.shouldFly) return;
    setArrived(false);
    const timer = window.setTimeout(() => {
      setArrived(true);
    }, FLIGHT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [coords]);

  if (!coords) return null;

  const anchorStyle: CSSProperties = {
    left: `${coords.toX}px`,
    top: `${coords.toY}px`,
  };

  const flightStyle = coords.shouldFly
    ? ({
        '--stk-dx': `${coords.dx}px`,
        '--stk-dy': `${coords.dy}px`,
      } as CSSProperties)
    : undefined;

  return (
    <>
      {/* If sender is an unseated viewer off-stage, pop their avatar at launch origin */}
      {coords.showSenderAvatarBadge && (
        <div
          style={{ left: `${coords.fromX}px`, top: `${coords.fromY}px` }}
          className="hiraya-sticker-sender-pop pointer-events-none absolute w-9 h-9 rounded-full p-0.5 bg-gradient-to-tr from-[#7C3AED] via-[#EC4899] to-[#F4D06F] shadow-[0_0_16px_rgba(236,72,153,0.65)]"
        >
          <img
            src={item.senderAvatar || '/hiraya-emblem.svg'}
            alt=""
            className="w-full h-full rounded-full object-cover"
          />
        </div>
      )}

      {/* Anchor centered directly on recipient's avatar */}
      <div
        style={anchorStyle}
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
      >
        {/* Glow Aura + Halo Ring fire ONLY once sticker arrives at recipient */}
        {arrived && (
          <>
            <span className="hiraya-sticker-aura pointer-events-none absolute left-1/2 top-1/2 w-[78px] h-[78px] rounded-full bg-gradient-to-tr from-[#7C3AED]/50 via-[#EC4899]/38 to-[#F4D06F]/45 blur-md" />
            <span className="hiraya-sticker-ring pointer-events-none absolute left-1/2 top-1/2 w-16 h-16 rounded-full border-[1.5px] border-[#F4D06F]/75 shadow-[0_0_18px_rgba(168,85,247,0.6)]" />
          </>
        )}

        {/* Uninterrupted Curved Flight Carrier (X & Y decoupled with 2 keyframes each — zero mid-flight stop) */}
        <div
          style={flightStyle}
          className={coords.shouldFly ? 'hiraya-sticker-flight-x' : undefined}
        >
          <div className={coords.shouldFly ? 'hiraya-sticker-flight-y' : undefined}>
            <div
              className={
                coords.shouldFly
                  ? arrived
                    ? 'hiraya-sticker-land-life relative flex items-center justify-center'
                    : 'relative flex items-center justify-center'
                  : 'hiraya-sticker-self-life relative flex items-center justify-center'
              }
            >
              <AnimatedStickerArt
                stickerId={item.stickerId}
                emoji={item.emoji}
                animate={arrived}
                className="w-16 h-16 sm:w-[70px] sm:h-[70px] drop-shadow-[0_6px_14px_rgba(6,2,18,0.72)]"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
});

export const StageStickerEffectsLayer = memo(function StageStickerEffectsLayer({
  stickers,
  stageShellRef,
}: StageStickerEffectsLayerProps) {
  if (stickers.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[45] overflow-hidden"
    >
      {stickers.map((item) => (
        <FlyingStickerNode
          key={item.id}
          item={item}
          stageShellRef={stageShellRef}
        />
      ))}
    </div>
  );
});
