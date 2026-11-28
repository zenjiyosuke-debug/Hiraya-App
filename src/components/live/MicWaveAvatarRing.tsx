import { memo, type ReactNode } from 'react';
import { VOICE_WAVE_PRESETS, type VoiceWaveId } from './liveSetupTypes';
import { useSeatSpeakingLevel } from '../../utils/liveRoomVolatileStore';

interface MicWaveAvatarRingProps {
  voiceWaveId?: VoiceWaveId;
  speaking?: boolean;
  level?: number;
  preview?: boolean;
  compact?: boolean;
  /** Lightweight mode renders static concentric wave rings when idle and only animates when speaking. */
  lightweightPreview?: boolean;
  /** Strictly static wave ring preview with zero keyframe animations (for theme/picker lists). */
  staticPreview?: boolean;
  className?: string;
  children: ReactNode;
}

interface WavePalette {
  stroke: string;
  outerStroke: string;
  softFill: string;
  accentDot: string;
  secondDot: string;
  styleVariant: 'wave' | 'starburst' | 'halo';
}

const WAVE_STYLE_MAP: Record<VoiceWaveId, WavePalette> = {
  none: {
    stroke: '#34D399',
    outerStroke: 'rgba(52, 211, 153, 0.45)',
    softFill: 'rgba(52, 211, 153, 0.14)',
    accentDot: '#34D399',
    secondDot: '#6EE7B7',
    styleVariant: 'wave',
  },
  aqua_ring: {
    stroke: '#22D3EE',
    outerStroke: 'rgba(34, 211, 238, 0.56)',
    softFill: 'rgba(34, 211, 238, 0.16)',
    accentDot: '#22D3EE',
    secondDot: '#A5F3FC',
    styleVariant: 'wave',
  },
  sky_equalizer: {
    stroke: '#38BDF8',
    outerStroke: 'rgba(96, 165, 250, 0.58)',
    softFill: 'rgba(56, 189, 248, 0.16)',
    accentDot: '#7DD3FC',
    secondDot: '#FDE047',
    styleVariant: 'wave',
  },
  violet_pulse: {
    stroke: '#C084FC',
    outerStroke: 'rgba(192, 132, 252, 0.58)',
    softFill: 'rgba(168, 85, 247, 0.16)',
    accentDot: '#E879F9',
    secondDot: '#C084FC',
    styleVariant: 'wave',
  },
  amber_flame: {
    stroke: '#FBBF24',
    outerStroke: 'rgba(251, 191, 36, 0.56)',
    softFill: 'rgba(251, 191, 36, 0.16)',
    accentDot: '#FDE047',
    secondDot: '#FB923C',
    styleVariant: 'wave',
  },
  gold_halo: {
    stroke: '#FACC15',
    outerStroke: 'rgba(253, 224, 71, 0.6)',
    softFill: 'rgba(250, 204, 21, 0.18)',
    accentDot: '#FEF08A',
    secondDot: '#F59E0B',
    styleVariant: 'halo',
  },
  sunset_crimson: {
    stroke: '#FB7185',
    outerStroke: 'rgba(244, 114, 182, 0.56)',
    softFill: 'rgba(251, 113, 133, 0.16)',
    accentDot: '#FDA4AF',
    secondDot: '#FDBA74',
    styleVariant: 'wave',
  },
  pink_neon: {
    stroke: '#F472B6',
    outerStroke: 'rgba(244, 114, 182, 0.58)',
    softFill: 'rgba(244, 114, 182, 0.16)',
    accentDot: '#F472B6',
    secondDot: '#FDA4AF',
    styleVariant: 'wave',
  },
  cosmic_star: {
    stroke: '#A78BFA',
    outerStroke: 'rgba(103, 232, 249, 0.58)',
    softFill: 'rgba(167, 139, 250, 0.16)',
    accentDot: '#FDE047',
    secondDot: '#67E8F9',
    styleVariant: 'starburst',
  },
  ruby_velvet: {
    stroke: '#E879F9',
    outerStroke: 'rgba(244, 63, 94, 0.56)',
    softFill: 'rgba(232, 121, 249, 0.16)',
    accentDot: '#F472B6',
    secondDot: '#F43F5E',
    styleVariant: 'wave',
  },
  gold_crown_halo: {
    stroke: '#FDE047',
    outerStroke: 'rgba(192, 132, 252, 0.6)',
    softFill: 'rgba(253, 224, 71, 0.18)',
    accentDot: '#FEF08A',
    secondDot: '#C084FC',
    styleVariant: 'starburst',
  },
};

export const MicWaveAvatarRing = memo(function MicWaveAvatarRing({
  voiceWaveId = 'none',
  speaking = false,
  level = 0,
  preview = false,
  compact = false,
  lightweightPreview = false,
  staticPreview = false,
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
  const isOrbitStyle =
    palette.styleVariant === 'halo' || palette.styleVariant === 'starburst';
  const ringBorderWidth = compact ? 1.5 : 2;
  const shouldAnimateWaves =
    !staticPreview && (speaking || (preview && voiceWaveId !== 'none' && !lightweightPreview));

  return (
    <div
      data-mic-wave-id={voiceWaveId}
      data-mic-speaking={speaking ? 'true' : 'false'}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 [contain:layout_style] ${className}`}
    >
      {/* Static concentric circular wave preview (zero animation cost for pickers / idle previews) */}
      {(staticPreview || (isActive && !shouldAnimateWaves)) && voiceWaveId !== 'none' && (
        <>
          <span
            aria-hidden="true"
            style={{
              borderColor: palette.outerStroke,
              borderWidth: compact ? 1.25 : 1.5,
            }}
            className="pointer-events-none absolute -inset-[4px] rounded-full border-solid opacity-75"
          />
          <span
            aria-hidden="true"
            style={{
              borderColor: palette.outerStroke,
              borderWidth: 1,
            }}
            className="pointer-events-none absolute -inset-[8px] rounded-full border-solid opacity-40"
          />
        </>
      )}

      {/* Smooth Concentric Circular Sound Waves (pure GPU transform/opacity, zero spectrum bars) */}
      {shouldAnimateWaves && (
        <>
          <span
            aria-hidden="true"
            style={{
              borderColor: palette.stroke,
              borderWidth: ringBorderWidth,
              animationDuration: strongVoice ? '0.95s' : speaking ? '1.25s' : '2.1s',
            }}
            className="pointer-events-none absolute -inset-[2px] rounded-full border-solid hiraya-wave-ripple-1"
          />

          <span
            aria-hidden="true"
            style={{
              borderColor: palette.outerStroke,
              borderWidth: ringBorderWidth,
              animationDuration: strongVoice ? '1.1s' : speaking ? '1.4s' : '2.35s',
            }}
            className="pointer-events-none absolute -inset-[5px] rounded-full border-solid hiraya-wave-ripple-2"
          />

          {strongVoice && !compact && (
            <span
              aria-hidden="true"
              style={{
                borderColor: palette.outerStroke,
                backgroundColor: palette.softFill,
                borderWidth: 1.5,
              }}
              className="pointer-events-none absolute -inset-[8px] rounded-full border-solid hiraya-wave-ripple-3"
            />
          )}

          {/* Soft rhythmic circular wave ring */}
          <span
            aria-hidden="true"
            style={{
              borderColor: palette.stroke,
            }}
            className={`pointer-events-none absolute -inset-[2px] rounded-full border ${
              speaking ? 'hiraya-wave-beat opacity-90' : 'hiraya-wave-beat-preview opacity-75'
            }`}
          />

          {/* Subtle orbital halo for Star & Crown wave presets */}
          {isOrbitStyle && (
            <span
              aria-hidden="true"
              style={{
                borderColor: palette.outerStroke,
              }}
              className={`pointer-events-none absolute -inset-[5px] rounded-full border-[1.25px] border-dashed ${
                speaking ? 'hiraya-wave-orbit-fast opacity-90' : 'hiraya-wave-orbit opacity-75'
              }`}
            >
              <span
                style={{ backgroundColor: palette.accentDot }}
                className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full"
              />
              {palette.styleVariant === 'starburst' && (
                <span
                  style={{ backgroundColor: palette.secondDot }}
                  className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full"
                />
              )}
            </span>
          )}
        </>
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

export const IsolatedMicWaveAvatarRing = memo(function IsolatedMicWaveAvatarRing({
  uid,
  micOn = false,
  voiceWaveId = 'none',
  compact = false,
  className = '',
  children,
}: {
  uid?: string | null;
  micOn?: boolean;
  voiceWaveId?: VoiceWaveId;
  compact?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const level = useSeatSpeakingLevel(uid);
  const speaking = Boolean(micOn) && level > 0;

  return (
    <MicWaveAvatarRing
      voiceWaveId={voiceWaveId}
      speaking={speaking}
      level={level}
      compact={compact}
      className={className}
    >
      {children}
    </MicWaveAvatarRing>
  );
});
