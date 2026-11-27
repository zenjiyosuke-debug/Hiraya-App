import { memo, type ReactNode } from 'react';
import { getMicFramePreset } from './liveOverlaysTypes';

interface AvatarFrameOrnamentProps {
  frameId?: string | null;
  compact?: boolean;
  children: ReactNode;
}

/**
 * Renders a crisp vector Avatar Frame (royal wings, top crown jewel, glowing halo ring)
 * cleanly around any circular avatar without intercepting touch events.
 */
export const AvatarFrameOrnament = memo(function AvatarFrameOrnament({
  frameId,
  compact = false,
  children,
}: AvatarFrameOrnamentProps) {
  const preset = getMicFramePreset(frameId);
  if (!preset) {
    return <div className="relative inline-flex items-center justify-center">{children}</div>;
  }

  const primary = preset.accentHex;
  const secondary = preset.secondaryHex;
  const isWinged = preset.id === 'hiraya_wings' || preset.id === 'imperial_gold' || preset.id === 'rose_crown';

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      {/* Wing / Crown Crest Overlay */}
      <svg
        viewBox="0 0 120 120"
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-[26%] w-[152%] h-[152%] z-20 ${
          compact ? 'opacity-90' : 'opacity-100'
        }`}
      >
        <defs>
          <linearGradient id={`hf-${preset.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={secondary} />
            <stop offset="55%" stopColor={primary} />
            <stop offset="100%" stopColor={secondary} />
          </linearGradient>
        </defs>

        {/* Outer metallic / amethyst rim */}
        <circle
          cx="60"
          cy="62"
          r="42"
          fill="none"
          stroke={`url(#hf-${preset.id})`}
          strokeWidth={compact ? '2.5' : '3.2'}
        />

        {/* Delicate inner highlight arc */}
        <circle
          cx="60"
          cy="62"
          r="45.5"
          fill="none"
          stroke={secondary}
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeDasharray="6 4"
        />

        {/* Left & Right Wings (signature ornate frame look) */}
        {isWinged && (
          <>
            <path
              d="M17 58 C6 48 6 35 16 32 C15 41 21 47 26 49 C18 52 17 55 17 58 Z"
              fill={`url(#hf-${preset.id})`}
              stroke="#FFFFFF"
              strokeOpacity="0.65"
              strokeWidth="0.9"
            />
            <path
              d="M103 58 C114 48 114 35 104 32 C105 41 99 47 94 49 C102 52 103 55 103 58 Z"
              fill={`url(#hf-${preset.id})`}
              stroke="#FFFFFF"
              strokeOpacity="0.65"
              strokeWidth="0.9"
            />
          </>
        )}

        {/* Top Crown / Jewel Emblem */}
        <path
          d="M46 21 L52 12 L60 17 L68 12 L74 21 Z"
          fill={`url(#hf-${preset.id})`}
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="60" cy="18.5" r="2.3" fill="#FFFFFF" />
        <circle cx="29" cy="34" r="2" fill={secondary} />
        <circle cx="91" cy="34" r="2" fill={secondary} />

        {/* Bottom Gem Medallion */}
        <path
          d="M52 103 L60 109 L68 103 L60 99 Z"
          fill={`url(#hf-${preset.id})`}
          stroke="#FFFFFF"
          strokeWidth="0.9"
        />
      </svg>

      <div className="relative z-10 rounded-full">{children}</div>
    </div>
  );
});

/**
 * Corner jewel brackets for a stage seat box when a frame preset is equipped.
 */
export const SeatBoxFrameCorners = memo(function SeatBoxFrameCorners({
  frameId,
  compact = false,
}: {
  frameId?: string | null;
  compact?: boolean;
}) {
  const preset = getMicFramePreset(frameId);
  if (!preset || compact) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      <span
        style={{ borderColor: preset.secondaryHex }}
        className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 rounded-tl-sm opacity-90"
      />
      <span
        style={{ borderColor: preset.secondaryHex }}
        className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 rounded-tr-sm opacity-90"
      />
      <span
        style={{ borderColor: preset.accentHex }}
        className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 rounded-bl-sm opacity-90"
      />
      <span
        style={{ borderColor: preset.accentHex }}
        className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 rounded-br-sm opacity-90"
      />
    </div>
  );
});
