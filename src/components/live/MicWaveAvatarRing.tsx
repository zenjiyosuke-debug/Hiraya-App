import { memo, type ReactNode } from 'react';
import { VOICE_WAVE_PRESETS, type VoiceWaveId } from './liveSetupTypes';

interface MicWaveAvatarRingProps {
  voiceWaveId?: VoiceWaveId;
  speaking?: boolean;
  level?: number;
  preview?: boolean;
  compact?: boolean;
  /** Lightweight mode skips concentric ripple & glow shadow layers for 60fps multi-card grids. */
  lightweightPreview?: boolean;
  className?: string;
  children: ReactNode;
}

interface WavePalette {
  stroke: string;
  outerStroke: string;
  barPrimary: string;
  barSecondary: string;
  glow: string;
  accentDot: string;
  secondDot: string;
  styleVariant: 'spectrum' | 'starburst' | 'halo';
}

const WAVE_STYLE_MAP: Record<VoiceWaveId, WavePalette> = {
  none: {
    stroke: '#34D399',
    outerStroke: 'rgba(52, 211, 153, 0.5)',
    barPrimary: '#34D399',
    barSecondary: '#6EE7B7',
    glow: 'rgba(52, 211, 153, 0.55)',
    accentDot: '#34D399',
    secondDot: '#6EE7B7',
    styleVariant: 'spectrum',
  },
  aqua_ring: {
    stroke: '#22D3EE',
    outerStroke: 'rgba(34, 211, 238, 0.62)',
    barPrimary: '#22D3EE',
    barSecondary: '#67E8F9',
    glow: 'rgba(34, 211, 238, 0.72)',
    accentDot: '#22D3EE',
    secondDot: '#A5F3FC',
    styleVariant: 'spectrum',
  },
  sky_equalizer: {
    stroke: '#38BDF8',
    outerStroke: 'rgba(96, 165, 250, 0.65)',
    barPrimary: '#38BDF8',
    barSecondary: '#93C5FD',
    glow: 'rgba(56, 189, 248, 0.75)',
    accentDot: '#7DD3FC',
    secondDot: '#FDE047',
    styleVariant: 'spectrum',
  },
  violet_pulse: {
    stroke: '#C084FC',
    outerStroke: 'rgba(192, 132, 252, 0.64)',
    barPrimary: '#A855F7',
    barSecondary: '#E879F9',
    glow: 'rgba(168, 85, 247, 0.74)',
    accentDot: '#E879F9',
    secondDot: '#C084FC',
    styleVariant: 'spectrum',
  },
  amber_flame: {
    stroke: '#FBBF24',
    outerStroke: 'rgba(251, 191, 36, 0.62)',
    barPrimary: '#F59E0B',
    barSecondary: '#FDE68A',
    glow: 'rgba(251, 191, 36, 0.72)',
    accentDot: '#FDE047',
    secondDot: '#FB923C',
    styleVariant: 'spectrum',
  },
  gold_halo: {
    stroke: '#FACC15',
    outerStroke: 'rgba(253, 224, 71, 0.66)',
    barPrimary: '#FACC15',
    barSecondary: '#FEF08A',
    glow: 'rgba(250, 204, 21, 0.74)',
    accentDot: '#FEF08A',
    secondDot: '#F59E0B',
    styleVariant: 'halo',
  },
  sunset_crimson: {
    stroke: '#FB7185',
    outerStroke: 'rgba(244, 114, 182, 0.62)',
    barPrimary: '#F43F5E',
    barSecondary: '#FDBA74',
    glow: 'rgba(251, 113, 133, 0.72)',
    accentDot: '#FDA4AF',
    secondDot: '#FDBA74',
    styleVariant: 'spectrum',
  },
  pink_neon: {
    stroke: '#F472B6',
    outerStroke: 'rgba(244, 114, 182, 0.64)',
    barPrimary: '#EC4899',
    barSecondary: '#FBCFE8',
    glow: 'rgba(244, 114, 182, 0.74)',
    accentDot: '#F472B6',
    secondDot: '#FDA4AF',
    styleVariant: 'spectrum',
  },
  cosmic_star: {
    stroke: '#A78BFA',
    outerStroke: 'rgba(103, 232, 249, 0.64)',
    barPrimary: '#C084FC',
    barSecondary: '#67E8F9',
    glow: 'rgba(167, 139, 250, 0.75)',
    accentDot: '#FDE047',
    secondDot: '#67E8F9',
    styleVariant: 'starburst',
  },
  ruby_velvet: {
    stroke: '#E879F9',
    outerStroke: 'rgba(244, 63, 94, 0.62)',
    barPrimary: '#D946EF',
    barSecondary: '#FB7185',
    glow: 'rgba(232, 121, 249, 0.72)',
    accentDot: '#F472B6',
    secondDot: '#F43F5E',
    styleVariant: 'spectrum',
  },
  gold_crown_halo: {
    stroke: '#FDE047',
    outerStroke: 'rgba(192, 132, 252, 0.66)',
    barPrimary: '#FDE047',
    barSecondary: '#C084FC',
    glow: 'rgba(253, 224, 71, 0.76)',
    accentDot: '#FEF08A',
    secondDot: '#C084FC',
    styleVariant: 'starburst',
  },
};

const COMPACT_BARS = Array.from({ length: 14 }, (_, idx) => ({
  idx,
  angleDeg: (360 / 14) * idx,
  band: idx % 4,
  baseLength: 4 + ((idx * 3) % 5),
}));

const FULL_BARS = Array.from({ length: 22 }, (_, idx) => ({
  idx,
  angleDeg: (360 / 22) * idx,
  band: idx % 4,
  baseLength: 6 + ((idx * 5) % 8),
}));

export const MicWaveAvatarRing = memo(function MicWaveAvatarRing({
  voiceWaveId = 'none',
  speaking = false,
  level = 0,
  preview = false,
  compact = false,
  lightweightPreview = false,
  className = '',
  children,
}: MicWaveAvatarRingProps) {
  const preset =
    VOICE_WAVE_PRESETS.find((w) => w.id === voiceWaveId) ?? VOICE_WAVE_PRESETS[0];
  const palette = WAVE_STYLE_MAP[voiceWaveId] ?? WAVE_STYLE_MAP.none;

  const isActive = speaking || (preview && voiceWaveId !== 'none');
  const normalizedLevel =
    level > 3 ? (level > 55 ? 3 : level > 24 ? 2 : level > 8 ? 1 : 0) : level;
  const strongVoice = speaking && normalizedLevel >= 2;
  const showSpectrum = speaking || (preview && voiceWaveId !== 'none');

  const isOrbitStyle =
    palette.styleVariant === 'halo' || palette.styleVariant === 'starburst';
  const ringBorderWidth = compact ? 1.5 : 2;
  const bars = compact ? COMPACT_BARS : FULL_BARS;
  const barWidth = compact ? 2 : 2.5;
  const barInset = compact ? -8 : -13;
  const renderRichLayers = !lightweightPreview || speaking;

  return (
    <div
      data-mic-wave-id={voiceWaveId}
      data-mic-speaking={speaking ? 'true' : 'false'}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 [contain:layout_style] ${className}`}
    >
      {/* Pure GPU HTML Radial Spectrum Bars (zero SVG fill-box repaint) */}
      {showSpectrum && (
        <div
          aria-hidden="true"
          style={{
            top: barInset,
            right: barInset,
            bottom: barInset,
            left: barInset,
            opacity: speaking ? 0.96 : 0.82,
          }}
          className="pointer-events-none absolute z-0 rounded-full [contain:layout_style_paint]"
        >
          {bars.map((bar) => {
            const barH = speaking
              ? bar.baseLength + normalizedLevel * (compact ? 1.4 : 2.1)
              : bar.baseLength;
            return (
              <span
                key={bar.idx}
                style={{
                  transform: `rotate(${bar.angleDeg}deg)`,
                }}
                className="absolute inset-0 flex justify-center items-start"
              >
                <span
                  style={{
                    width: barWidth,
                    height: barH,
                    backgroundColor:
                      bar.idx % 2 === 0
                        ? palette.barPrimary
                        : palette.barSecondary,
                    animationDuration: speaking
                      ? strongVoice
                        ? '0.46s'
                        : '0.62s'
                      : '1.25s',
                  }}
                  className={`rounded-full hiraya-spectrum-band-${bar.band}`}
                />
              </span>
            );
          })}
        </div>
      )}

      {/* Concentric outer wave ripples around avatar */}
      {showSpectrum && renderRichLayers && (
        <>
          <span
            aria-hidden="true"
            style={{
              borderColor: palette.stroke,
              borderWidth: ringBorderWidth,
              animationDuration: strongVoice ? '0.92s' : speaking ? '1.2s' : '2.1s',
            }}
            className="pointer-events-none absolute -inset-[3px] rounded-full border-solid hiraya-wave-ripple-1"
          />

          <span
            aria-hidden="true"
            style={{
              borderColor: palette.outerStroke,
              borderWidth: ringBorderWidth,
              animationDuration: strongVoice ? '1.05s' : speaking ? '1.35s' : '2.35s',
            }}
            className="pointer-events-none absolute -inset-[6px] rounded-full border-solid hiraya-wave-ripple-2"
          />
        </>
      )}

      {/* Orbital / Starburst halo for Star & Crown presets */}
      {isOrbitStyle && showSpectrum && renderRichLayers && (
        <span
          aria-hidden="true"
          style={{
            borderColor: palette.stroke,
          }}
          className={`pointer-events-none absolute -inset-[5px] rounded-full border-[1.5px] border-dashed ${
            speaking ? 'hiraya-wave-orbit-fast opacity-95' : 'hiraya-wave-orbit opacity-80'
          }`}
        >
          <span
            style={{ backgroundColor: palette.accentDot }}
            className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full"
          />
          {palette.styleVariant === 'starburst' && (
            <span
              style={{ backgroundColor: palette.secondDot }}
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full"
            />
          )}
        </span>
      )}

      {/* Ambient neon ring glow */}
      {isActive && renderRichLayers && (
        <span
          aria-hidden="true"
          style={{
            boxShadow: `0 0 ${compact ? 9 : strongVoice ? 20 : 14}px ${palette.glow}`,
            borderColor: palette.stroke,
          }}
          className={`pointer-events-none absolute -inset-[2px] rounded-full border ${
            speaking ? 'hiraya-wave-beat opacity-95' : 'hiraya-wave-beat-preview opacity-80'
          }`}
        />
      )}

      {/* Inner circular avatar holder */}
      <div
        className={`relative z-10 rounded-full flex items-center justify-center ${
          voiceWaveId !== 'none'
            ? `p-[2px] border ${preset.ringStyle}`
            : speaking
              ? 'p-[1.5px] border border-[#34D399]'
              : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
});
