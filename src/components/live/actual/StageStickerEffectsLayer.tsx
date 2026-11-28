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
import { performanceManager, usePerformanceTier } from '../../../utils/performanceManager';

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

const FLIGHT_DURATION_MS = 950;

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

    const targetBox = findStageBox(item.targetUid);
    const targetFallback = targetBox ? null : findHeaderAvatar(item.targetUid);
    const targetRect = (targetBox ?? targetFallback)?.getBoundingClientRect();

    const toX = targetRect
      ? targetRect.left - shellRect.left + targetRect.width / 2
      : shellRect.width * 0.5;

    const rawToY = targetRect
      ? targetRect.top - shellRect.top + targetRect.height / 2
      : shellRect.height * 0.3;
    const toY = Math.max(36, Math.min(shellRect.height - 96, rawToY));

    const senderBox = findStageBox(item.senderUid);
    const senderRect = senderBox?.getBoundingClientRect();
    const toolbarOrigin = shell
      .querySelector<HTMLElement>('[data-sticker-origin="true"]')
      ?.getBoundingClientRect();

    const isSelfTarget = Boolean(item.senderUid && item.senderUid === item.targetUid);

    const fromX = senderRect
      ? senderRect.left - shellRect.left + senderRect.width / 2
      : toolbarOrigin
        ? toolbarOrigin.left - shellRect.left + toolbarOrigin.width / 2
        : shellRect.width * 0.24;

    const fromY = senderRect
      ? senderRect.top - shellRect.top + senderRect.height / 2
      : toolbarOrigin
        ? toolbarOrigin.top - shellRect.top + toolbarOrigin.height / 2
        : shellRect.height - 76;

    const dx = Math.round(fromX - toX);
    const dy = Math.round(fromY - toY);
    const distance = Math.hypot(dx, dy);

    const shouldFly = !isSelfTarget && distance >= 18;
    const showSenderAvatarBadge = Boolean(
      shouldFly && !senderRect && item.senderAvatar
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
        {/* Glow Aura + Halo Ring + Spark Bursts fire once sticker arrives at recipient */}
        {arrived && (
          <>
            <span className="hiraya-sticker-aura pointer-events-none absolute left-1/2 top-1/2 w-[88px] h-[88px] rounded-full bg-[radial-gradient(circle,rgba(236,72,153,0.48)_0%,rgba(124,58,237,0.22)_55%,transparent_72%)]" />
            <span className="hiraya-sticker-ring pointer-events-none absolute left-1/2 top-1/2 w-16 h-16 rounded-full border-[1.5px] border-[#F4D06F]/80 shadow-[0_0_16px_rgba(168,85,247,0.55)]" />
            {performanceManager.getEffectsBudget().enableSparkParticles && (
              <>
                <span
                  style={{ '--sp-x': '-28px', '--sp-y': '-24px' } as CSSProperties}
                  className="hiraya-sticker-spark-burst pointer-events-none absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full bg-[#FDE047]"
                />
                <span
                  style={{ '--sp-x': '28px', '--sp-y': '-22px' } as CSSProperties}
                  className="hiraya-sticker-spark-burst pointer-events-none absolute left-1/2 top-1/2 w-2 h-2 rounded-full bg-[#F472B6]"
                />
                <span
                  style={{ '--sp-x': '-24px', '--sp-y': '24px' } as CSSProperties}
                  className="hiraya-sticker-spark-burst pointer-events-none absolute left-1/2 top-1/2 w-2 h-2 rounded-full bg-[#38BDF8]"
                />
                <span
                  style={{ '--sp-x': '26px', '--sp-y': '24px' } as CSSProperties}
                  className="hiraya-sticker-spark-burst pointer-events-none absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full bg-[#C084FC]"
                />
              </>
            )}
          </>
        )}

        {/* Uninterrupted Curved Flight Carrier (X & Y decoupled with arc & squash-stretch) */}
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
                animate={true}
                className="w-16 h-16 sm:w-[70px] sm:h-[70px] drop-shadow-[0_6px_12px_rgba(6,2,18,0.68)]"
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
  usePerformanceTier();
  if (stickers.length === 0) return null;
  const maxStickers = performanceManager.getEffectsBudget().maxFlyingStickers;
  const visibleStickers =
    stickers.length > maxStickers ? stickers.slice(-maxStickers) : stickers;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[45] overflow-hidden"
    >
      {visibleStickers.map((item) => (
        <FlyingStickerNode
          key={item.id}
          item={item}
          stageShellRef={stageShellRef}
        />
      ))}
    </div>
  );
});
