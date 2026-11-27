import { memo, useId } from 'react';

export type AnimatedStickerKind =
  | 'sad'
  | 'love_eyes'
  | 'laugh'
  | 'kiss'
  | 'fire'
  | 'clap'
  | 'starstruck'
  | 'cool'
  | 'sleepy'
  | 'wink'
  | 'crown'
  | 'butterfly'
  | 'rose'
  | 'bunny'
  | 'confetti'
  | 'rocket'
  | 'music'
  | 'wave'
  | 'heart_burst'
  | 'gem'
  | 'angel'
  | 'boba'
  | 'bow'
  | 'hundred';

export function resolveStickerKind(
  stickerId?: string,
  emoji?: string
): AnimatedStickerKind {
  const id = (stickerId || '').toLowerCase();
  const em = (emoji || '').trim();

  if (id === 'stk_sad' || id === 'stk_cry' || em === '😢' || em === '😭' || em === '🥹' || em === '😔') {
    return 'sad';
  }
  if (id === 'stk_heart_eyes' || id === 'stk_cat_love' || em === '😍' || em === '😻') {
    return 'love_eyes';
  }
  if (id === 'stk_heart_spark' || id === 'stk_hug' || id === 'priv_heart' || id === 'anim_love_burst' || em === '💖' || em === '💘' || em === '🫂' || em === '❤️') {
    return 'heart_burst';
  }
  if (id === 'stk_laugh' || em === '😂' || em === '🤣') {
    return 'laugh';
  }
  if (id === 'stk_kiss' || em === '😘' || em === '💋') {
    return 'kiss';
  }
  if (id === 'stk_fire' || id === 'stk_lightning' || em === '🔥' || em === '⚡') {
    return 'fire';
  }
  if (id === 'stk_clap' || id === 'priv_clap' || em === '👏') {
    return 'clap';
  }
  if (id === 'stk_mindblown' || id === 'stk_star' || id === 'anim_star_shower' || em === '🤩' || em === '🌟' || em === '✨') {
    return 'starstruck';
  }
  if (id === 'stk_cool' || id === 'anim_cool' || em === '😎') {
    return 'cool';
  }
  if (id === 'stk_sleepy' || em === '😴') {
    return 'sleepy';
  }
  if (id === 'stk_wink' || em === '😉') {
    return 'wink';
  }
  if (id === 'stk_angel' || em === '😇') {
    return 'angel';
  }
  if (id === 'stk_crown' || id === 'stk_trophy' || id === 'priv_crown' || id === 'anim_crown_halo' || em === '👑' || em === '🏆') {
    return 'crown';
  }
  if (id === 'stk_butterfly' || em === '🦋') {
    return 'butterfly';
  }
  if (id === 'stk_rose' || em === '🌹') {
    return 'rose';
  }
  if (id === 'stk_bunny' || em === '🐰') {
    return 'bunny';
  }
  if (id === 'stk_confetti' || em === '🎉') {
    return 'confetti';
  }
  if (id === 'stk_rocket' || em === '🚀') {
    return 'rocket';
  }
  if (id === 'stk_mic' || id === 'stk_music' || em === '🎤' || em === '🎵') {
    return 'music';
  }
  if (id === 'stk_hi' || id === 'stk_peace' || id === 'stk_salute' || em === '👋' || em === '✌️' || em === '🫡') {
    return 'wave';
  }
  if (id === 'stk_gem' || id === 'anim_necklace' || em === '💎' || em === '📿') {
    return 'gem';
  }
  if (id === 'stk_boba' || em === '🧋') {
    return 'boba';
  }
  if (id === 'stk_bow' || em === '🎀') {
    return 'bow';
  }
  if (id === 'stk_100' || em === '💯') {
    return 'hundred';
  }
  return 'starstruck';
}

interface AnimatedStickerArtProps {
  stickerId?: string;
  emoji?: string;
  animate?: boolean;
  className?: string;
}

/**
 * Expressive 3D-lit animated chibi mascot & kinetic scene sticker renderer.
 * Designed as true animated character/scene art (not flat yellow emojis).
 */
export const AnimatedStickerArt = memo(function AnimatedStickerArt({
  stickerId,
  emoji,
  animate = true,
  className = 'w-16 h-16',
}: AnimatedStickerArtProps) {
  const uid = useId().replace(/:/g, '');
  const kind = resolveStickerKind(stickerId, emoji);

  const furWhiteGradId = `stk-white-${uid}`;
  const creamGradId = `stk-cream-${uid}`;
  const goldGradId = `stk-gold-${uid}`;
  const pinkGradId = `stk-pink-${uid}`;
  const tearGradId = `stk-tear-${uid}`;
  const fireGradId = `stk-fire-${uid}`;
  const wingGradId = `stk-wing-${uid}`;
  const bobaGradId = `stk-boba-${uid}`;
  const gemGradId = `stk-gem-${uid}`;
  const violetGradId = `stk-violet-${uid}`;

  const renderSvg = () => {
    switch (kind) {
      /* Chibi Mochi Cloud Bunny crying under a rain cloud */
      case 'sad':
        return (
          <g className={animate ? 'hiraya-stk-sad-wobble' : undefined}>
            {/* Little animated rain cloud hovering overhead */}
            <g className={animate ? 'hiraya-stk-halo-bob' : undefined}>
              <path
                d="M24 22 C18 22 15 17 19 13 C20 9 27 7 32 10 C35 6 44 6 47 10 C53 8 58 12 57 16 C61 17 61 22 55 22 Z"
                fill="#4C1D95"
                stroke="#A78BFA"
                strokeWidth="1.2"
              />
            </g>
            {/* Drooping Bunny Ears */}
            <ellipse cx="22" cy="40" rx="5.5" ry="12" transform="rotate(24 22 40)" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.3" />
            <ellipse cx="58" cy="40" rx="5.5" ry="12" transform="rotate(-24 58 40)" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.3" />
            {/* Chibi Body */}
            <ellipse cx="40" cy="61" rx="14" ry="9" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.3" />
            {/* Chibi Head */}
            <ellipse cx="40" cy="43" rx="20" ry="17" fill={`url(#${furWhiteGradId})`} stroke="#DDD6FE" strokeWidth="1.4" />
            {/* Brows */}
            <path d="M27 36 Q31 34 34 31.5" fill="none" stroke="#4C1D95" strokeWidth="2.3" strokeLinecap="round" className={animate ? 'hiraya-stk-brow-sad-l' : undefined} />
            <path d="M53 36 Q49 34 46 31.5" fill="none" stroke="#4C1D95" strokeWidth="2.3" strokeLinecap="round" className={animate ? 'hiraya-stk-brow-sad-r' : undefined} />
            {/* Watery Big Eyes */}
            <g className={animate ? 'hiraya-stk-blink' : undefined}>
              <ellipse cx="32" cy="40" rx="3.8" ry="4.4" fill="#1E103C" />
              <circle cx="30.8" cy="38.4" r="1.5" fill="#FFFFFF" />
              <ellipse cx="48" cy="40" rx="3.8" ry="4.4" fill="#1E103C" />
              <circle cx="46.8" cy="38.4" r="1.5" fill="#FFFFFF" />
            </g>
            {/* Streaming Animated Tears */}
            <g className={animate ? 'hiraya-stk-tear-left' : undefined}>
              <path d="M30 43 C27 48 27 53 30 53 C33 53 33 48 30 43 Z" fill={`url(#${tearGradId})`} />
            </g>
            <g className={animate ? 'hiraya-stk-tear-right' : undefined}>
              <path d="M50 43 C47 48 47 53 50 53 C53 53 53 48 50 43 Z" fill={`url(#${tearGradId})`} />
            </g>
            {/* Quivering Pout & Pink Blush */}
            <ellipse cx="25" cy="46" rx="3.6" ry="2" fill="#FB7185" opacity="0.45" />
            <ellipse cx="55" cy="46" rx="3.6" ry="2" fill="#FB7185" opacity="0.45" />
            <path d="M35.5 49.5 Q40 45.5 44.5 49.5" fill="none" stroke="#6D28D9" strokeWidth="2.4" strokeLinecap="round" className={animate ? 'hiraya-stk-quiver' : undefined} />
            {/* Tiny Paws wiping cheek */}
            <ellipse cx="29" cy="56" rx="4.2" ry="3.2" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.2" className={animate ? 'hiraya-stk-paw-kick' : undefined} />
            <ellipse cx="51" cy="56" rx="4.2" ry="3.2" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.2" />
          </g>
        );

      /* Chibi Mochi Kitten Mascot with Beating Heart Eyes & Floating Hearts */
      case 'love_eyes':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            {/* Wagging Kitten Tail */}
            <path d="M54 58 Q68 52 65 40" fill="none" stroke="#FFF1F2" strokeWidth="5.5" strokeLinecap="round" className={animate ? 'hiraya-stk-wave-hand' : undefined} />
            {/* Kitten Ears with Pink Inner Triangles */}
            <g className={animate ? 'hiraya-stk-ear-l' : undefined}>
              <path d="M18 33 L16 14 L31 24 Z" fill={`url(#${furWhiteGradId})`} stroke="#F9A8D4" strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M20 29 L19 19 L28 25 Z" fill="#F472B6" />
            </g>
            <g className={animate ? 'hiraya-stk-ear-r' : undefined}>
              <path d="M62 33 L64 14 L49 24 Z" fill={`url(#${furWhiteGradId})`} stroke="#F9A8D4" strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M60 29 L61 19 L52 25 Z" fill="#F472B6" />
            </g>
            {/* Chibi Body + Paws */}
            <ellipse cx="40" cy="60" rx="15" ry="10" fill={`url(#${furWhiteGradId})`} stroke="#F9A8D4" strokeWidth="1.4" />
            <ellipse cx="32" cy="56" rx="4" ry="3.2" fill="#FFF1F2" stroke="#F472B6" strokeWidth="1.2" className={animate ? 'hiraya-stk-paw-kick' : undefined} />
            <ellipse cx="48" cy="56" rx="4" ry="3.2" fill="#FFF1F2" stroke="#F472B6" strokeWidth="1.2" />
            {/* Chibi Kitten Head */}
            <ellipse cx="40" cy="40" rx="21.5" ry="18" fill={`url(#${furWhiteGradId})`} stroke="#F9A8D4" strokeWidth="1.5" />
            {/* Warm Rosy Cheeks */}
            <ellipse cx="23" cy="44" rx="4.2" ry="2.4" fill="#FB7185" className={animate ? 'hiraya-stk-cheek-pulse' : undefined} />
            <ellipse cx="57" cy="44" rx="4.2" ry="2.4" fill="#FB7185" className={animate ? 'hiraya-stk-cheek-pulse' : undefined} />
            {/* Animated Heart Eyes */}
            <g className={animate ? 'hiraya-stk-heartbeat' : undefined}>
              <path d="M31 41 C31 41 25 36.8 25 33.4 C25 31.2 26.8 29.8 28.8 29.8 C29.9 29.8 31 30.8 31 30.8 C31 30.8 32.1 29.8 33.2 29.8 C35.2 29.8 37 31.2 37 33.4 C37 36.8 31 41 31 41 Z" fill={`url(#${pinkGradId})`} />
            </g>
            <g className={animate ? 'hiraya-stk-heartbeat-delayed' : undefined}>
              <path d="M49 41 C49 41 43 36.8 43 33.4 C43 31.2 44.8 29.8 46.8 29.8 C47.9 29.8 49 30.8 49 30.8 C49 30.8 50.1 29.8 51.2 29.8 C53.2 29.8 55 31.2 55 33.4 C55 36.8 49 41 49 41 Z" fill={`url(#${pinkGradId})`} />
            </g>
            {/* Cute :3 Mouth */}
            <path d="M35.5 46 Q38 49 40 46 Q42 49 44.5 46" fill="none" stroke="#9D174D" strokeWidth="2.2" strokeLinecap="round" className={animate ? 'hiraya-stk-jaw-open' : undefined} />
            {/* Floating Mini Hearts */}
            <path d="M12 20 C12 20 8 17 8 14.8 C8 13.3 9.3 12.2 10.6 12.2 C11.4 12.2 12 13 12 13 C12 13 12.6 12.2 13.4 12.2 C14.7 12.2 16 13.3 16 14.8 C16 17 12 20 12 20 Z" fill="#EC4899" className={animate ? 'hiraya-stk-float-up' : undefined} />
            <path d="M68 18 C68 18 64.5 15.2 64.5 13.2 C64.5 11.8 65.7 10.8 66.9 10.8 C67.6 10.8 68 11.5 68 11.5 C68 11.5 68.4 10.8 69.1 10.8 C70.3 10.8 71.5 11.8 71.5 13.2 C71.5 15.2 68 18 68 18 Z" fill="#F43F5E" className={animate ? 'hiraya-stk-float-up-delayed' : undefined} />
          </g>
        );

      /* Crystal 3D Pulsing Love Heart with Golden Orbit Ribbon */
      case 'heart_burst':
        return (
          <g>
            <g className={animate ? 'hiraya-stk-heartbeat' : undefined}>
              <path
                d="M40 66 C40 66 13 48 13 28 C13 18 20.5 11 29.5 11 C34.8 11 38.2 14 40 17.5 C41.8 14 45.2 11 50.5 11 C59.5 11 67 18 67 28 C67 48 40 66 40 66 Z"
                fill={`url(#${pinkGradId})`}
                stroke="#FCE7F3"
                strokeWidth="1.5"
              />
              <path d="M21 25 C21 19.5 25.5 16 30.5 17.5" fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
              <path d="M18 44 Q40 53 62 36" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
            </g>
            <path d="M14 14 L16 18 L20 20 L16 22 L14 26 L12 22 L8 20 L12 18 Z" fill="#FEF08A" className={animate ? 'hiraya-stk-twinkle' : undefined} />
            <path d="M65 13 L66.8 16.5 L70 18 L66.8 19.5 L65 23 L63.2 19.5 L60 18 L63.2 16.5 Z" fill="#FDE68A" className={animate ? 'hiraya-stk-twinkle-delayed' : undefined} />
          </g>
        );

      /* Chibi Panda Bear Laughing & Kicking Paws with HA! Kinetic Burst */
      case 'laugh':
        return (
          <g className={animate ? 'hiraya-stk-laugh-tilt' : undefined}>
            {/* Panda Round Black Ears */}
            <circle cx="22" cy="24" r="7.5" fill="#1E103C" className={animate ? 'hiraya-stk-ear-l' : undefined} />
            <circle cx="58" cy="24" r="7.5" fill="#1E103C" className={animate ? 'hiraya-stk-ear-r' : undefined} />
            {/* Panda Body */}
            <ellipse cx="40" cy="60" rx="16" ry="11" fill="#1E103C" />
            <ellipse cx="40" cy="60" rx="10" ry="7.5" fill="#FFFFFF" />
            {/* Kicking Little Feet */}
            <ellipse cx="24" cy="64" rx="5.5" ry="4" transform="rotate(-18 24 64)" fill="#1E103C" className={animate ? 'hiraya-stk-paw-kick' : undefined} />
            <ellipse cx="56" cy="64" rx="5.5" ry="4" transform="rotate(18 56 64)" fill="#1E103C" className={animate ? 'hiraya-stk-paw-kick' : undefined} />
            {/* Panda Head */}
            <ellipse cx="40" cy="39" rx="20.5" ry="17.5" fill={`url(#${furWhiteGradId})`} stroke="#DDD6FE" strokeWidth="1.4" />
            {/* Panda Eye Patches */}
            <ellipse cx="30.5" cy="36" rx="5.5" ry="4.5" transform="rotate(-16 30.5 36)" fill="#1E103C" />
            <ellipse cx="49.5" cy="36" rx="5.5" ry="4.5" transform="rotate(16 49.5 36)" fill="#1E103C" />
            {/* Squinting Laugh Eyes */}
            <path d="M27.5 36.5 L33.5 34.5 L28 38.8" fill="none" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M52.5 36.5 L46.5 34.5 L52 38.8" fill="none" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            {/* Joy Tear Drops */}
            <circle cx="19" cy="36" r="2.6" fill={`url(#${tearGradId})`} className={animate ? 'hiraya-stk-joy-tear-l' : undefined} />
            <circle cx="61" cy="36" r="2.6" fill={`url(#${tearGradId})`} className={animate ? 'hiraya-stk-joy-tear-r' : undefined} />
            {/* Laughing Open Mouth */}
            <g className={animate ? 'hiraya-stk-jaw-open' : undefined}>
              <path d="M31 44 Q40 45 49 44 Q48 55 40 55 Q32 55 31 44 Z" fill="#881337" />
              <ellipse cx="40" cy="52" rx="5" ry="2.3" fill="#FB7185" />
            </g>
            {/* Kinetic HA! Burst Tag */}
            <text x="65" y="18" textAnchor="middle" fill="#FEF08A" stroke="#4C1D95" strokeWidth="1" fontSize="10" fontWeight="900" className={animate ? 'hiraya-stk-float-up' : undefined}>
              HA!
            </text>
          </g>
        );

      /* Cute Peach Fox/Cat Mascot Blowing a Floating 3D Kiss Heart */
      case 'kiss':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            {/* Fox/Cat Ears */}
            <path d="M16 33 L15 15 L29 24 Z" fill={`url(#${creamGradId})`} stroke="#FB7185" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M56 33 L57 15 L43 24 Z" fill={`url(#${creamGradId})`} stroke="#FB7185" strokeWidth="1.4" strokeLinejoin="round" />
            {/* Body */}
            <ellipse cx="36" cy="60" rx="14" ry="9" fill={`url(#${creamGradId})`} stroke="#F9A8D4" strokeWidth="1.3" />
            {/* Head */}
            <ellipse cx="36" cy="40" rx="19.5" ry="17" fill={`url(#${creamGradId})`} stroke="#FDA4AF" strokeWidth="1.5" />
            {/* Winking Eye & Open Glossy Eye */}
            <path d="M23 36 Q27 32 31 36" fill="none" stroke="#4C0519" strokeWidth="2.6" strokeLinecap="round" className={animate ? 'hiraya-stk-wink-eye' : undefined} />
            <g className={animate ? 'hiraya-stk-blink' : undefined}>
              <ellipse cx="43.5" cy="36" rx="3.4" ry="4.2" fill="#4C0519" />
              <circle cx="42.4" cy="34.5" r="1.4" fill="#FFFFFF" />
            </g>
            <ellipse cx="23" cy="42" rx="3.8" ry="2.2" fill="#FB7185" className={animate ? 'hiraya-stk-cheek-pulse' : undefined} />
            {/* Kiss Lips + Cupped Paw */}
            <path d="M36 45 C39 43 42 44.5 40.5 47 C42.2 48.5 39 51 36 49.5" fill="none" stroke="#BE123C" strokeWidth="2.8" strokeLinecap="round" className={animate ? 'hiraya-stk-kiss-lips' : undefined} />
            <ellipse cx="47" cy="54" rx="4.2" ry="3.2" fill="#FFF1F2" stroke="#FB7185" strokeWidth="1.2" className={animate ? 'hiraya-stk-paw-kick' : undefined} />
            {/* Blown 3D Ruby Heart */}
            <g className={animate ? 'hiraya-stk-kiss-float' : undefined}>
              <path d="M62 41 C62 41 53 34.5 53 29.2 C53 25.8 55.8 23.5 58.8 23.5 C60.5 23.5 62 24.8 62 24.8 C62 24.8 63.5 23.5 65.2 23.5 C68.2 23.5 71 25.8 71 29.2 C71 34.5 62 41 62 41 Z" fill={`url(#${pinkGradId})`} stroke="#FCE7F3" strokeWidth="1.1" />
            </g>
          </g>
        );

      /* Blazing Neon-Amber & Magenta Flame Character */
      case 'fire':
        return (
          <g>
            <path
              d="M40 9 C48 21 62 28 62 46 C62 60 52 70 40 70 C28 70 18 60 18 46 C18 35 24 27 29 21 C29 28 33 31 35 27 C37 22 36 14 40 9 Z"
              fill={`url(#${fireGradId})`}
              className={animate ? 'hiraya-stk-flame-sway' : undefined}
            />
            <path
              d="M40 31 C46 39 53 44 53 53 C53 61 47 67 40 67 C33 67 27 61 27 53 C27 46 32 41 36 37 C37 42 40 42 40 31 Z"
              fill="#FEF08A"
              className={animate ? 'hiraya-stk-flame-core' : undefined}
            />
            {/* Determined Cute Eyes inside Fire Spirit */}
            <ellipse cx="34.5" cy="51" rx="2.4" ry="3.2" fill="#7C2D12" />
            <ellipse cx="45.5" cy="51" rx="2.4" ry="3.2" fill="#7C2D12" />
            <circle cx="34" cy="49.8" r="0.9" fill="#FFFFFF" />
            <circle cx="45" cy="49.8" r="0.9" fill="#FFFFFF" />
            <circle cx="21" cy="18" r="2.4" fill="#FDE047" className={animate ? 'hiraya-stk-float-up' : undefined} />
            <circle cx="60" cy="22" r="2" fill="#FB7185" className={animate ? 'hiraya-stk-float-up-delayed' : undefined} />
          </g>
        );

      /* Energetic Clapping Mascot Paws with Sonic Shockwaves */
      case 'clap':
        return (
          <g>
            <g className={animate ? 'hiraya-stk-clap-rays' : undefined}>
              <line x1="40" y1="8" x2="40" y2="17" stroke="#FEF08A" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="24" y1="14" x2="29.5" y2="20" stroke="#F4D06F" strokeWidth="2.8" strokeLinecap="round" />
              <line x1="56" y1="14" x2="50.5" y2="20" stroke="#F4D06F" strokeWidth="2.8" strokeLinecap="round" />
            </g>
            {/* Left & Right Chibi Paws */}
            <g className={animate ? 'hiraya-stk-clap-left' : undefined}>
              <path d="M16 44 L29 25 C31 22 35 24 33 28 L27 38 L37 26 C39 24 42 27 40 30 L34 40 L37 49 C35 59 24 63 17 57 C12 52 13 48 16 44 Z" fill={`url(#${furWhiteGradId})`} stroke="#A855F7" strokeWidth="1.5" strokeLinejoin="round" />
              <ellipse cx="25" cy="48" rx="4.5" ry="3.5" fill="#F472B6" opacity="0.65" />
            </g>
            <g className={animate ? 'hiraya-stk-clap-right' : undefined}>
              <path d="M64 44 L51 25 C49 22 45 24 47 28 L53 38 L43 26 C41 24 38 27 40 30 L46 40 L43 49 C45 59 56 63 63 57 C68 52 67 48 64 44 Z" fill={`url(#${creamGradId})`} stroke="#EC4899" strokeWidth="1.5" strokeLinejoin="round" />
              <ellipse cx="55" cy="48" rx="4.5" ry="3.5" fill="#F472B6" opacity="0.65" />
            </g>
          </g>
        );

      /* Excited Star-Idol Mascot with Glowing Wand & Spinning Stars */
      case 'starstruck':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            {/* Fluffy Bear Ears */}
            <circle cx="22" cy="23" r="6.5" fill={`url(#${violetGradId})`} stroke="#DDD6FE" strokeWidth="1.4" className={animate ? 'hiraya-stk-ear-l' : undefined} />
            <circle cx="58" cy="23" r="6.5" fill={`url(#${violetGradId})`} stroke="#DDD6FE" strokeWidth="1.4" className={animate ? 'hiraya-stk-ear-r' : undefined} />
            {/* Body */}
            <ellipse cx="40" cy="60" rx="15" ry="9.5" fill={`url(#${violetGradId})`} stroke="#DDD6FE" strokeWidth="1.4" />
            {/* Head */}
            <ellipse cx="40" cy="40" rx="20" ry="17" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.5" />
            {/* Spinning Golden Star Eyes */}
            <path d="M30.5 30 L32.2 33.8 L36.2 34.2 L33.2 37 L34 40.8 L30.5 38.8 L27 40.8 L27.8 37 L24.8 34.2 L28.8 33.8 Z" fill={`url(#${goldGradId})`} stroke="#92400E" strokeWidth="0.9" className={animate ? 'hiraya-stk-spin-star-l' : undefined} />
            <path d="M49.5 30 L51.2 33.8 L55.2 34.2 L52.2 37 L53 40.8 L49.5 38.8 L46 40.8 L46.8 37 L43.8 34.2 L47.8 33.8 Z" fill={`url(#${goldGradId})`} stroke="#92400E" strokeWidth="0.9" className={animate ? 'hiraya-stk-spin-star-r' : undefined} />
            {/* Excited Open Smile */}
            <g className={animate ? 'hiraya-stk-jaw-open' : undefined}>
              <path d="M32 45 Q40 54 48 45 Z" fill="#6D28D9" />
              <ellipse cx="40" cy="50" rx="4.5" ry="2" fill="#F472B6" />
            </g>
            {/* Twinkling Aura Stars */}
            <path d="M12 16 L14 20 L18 22 L14 24 L12 28 L10 24 L6 22 L10 20 Z" fill="#FEF08A" className={animate ? 'hiraya-stk-twinkle' : undefined} />
            <path d="M67 16 L68.8 19.5 L72 21 L68.8 22.5 L67 26 L65.2 22.5 L62 21 L65.2 19.5 Z" fill="#E879F9" className={animate ? 'hiraya-stk-twinkle-delayed' : undefined} />
          </g>
        );

      /* Cool Shiba/Bear Mascot with Dropping Neon Visor Shades */
      case 'cool':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            {/* Shiba Pointy Ears */}
            <path d="M19 32 L17 15 L31 24 Z" fill={`url(#${creamGradId})`} stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M61 32 L63 15 L49 24 Z" fill={`url(#${creamGradId})`} stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round" />
            {/* Dark Jacket Collar & Body */}
            <ellipse cx="40" cy="60" rx="16" ry="10" fill="#1E1B4B" stroke="#818CF8" strokeWidth="1.3" />
            <path d="M32 54 L40 62 L48 54" fill="none" stroke="#F4D06F" strokeWidth="2.2" strokeLinecap="round" />
            {/* Head */}
            <ellipse cx="40" cy="40" rx="20" ry="17" fill={`url(#${creamGradId})`} stroke="#D97706" strokeWidth="1.4" />
            <ellipse cx="40" cy="46" rx="11" ry="7.5" fill="#FFFBEB" />
            {/* Confident Smirk */}
            <path d="M33 47 Q41 51 48 45" fill="none" stroke="#3B0764" strokeWidth="2.6" strokeLinecap="round" />
            {/* Dropping Neon Sunglasses */}
            <g className={animate ? 'hiraya-stk-shades-drop' : undefined}>
              <line x1="16" y1="34" x2="64" y2="34" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
              <rect x="19" y="32" width="18" height="11" rx="3.5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.3" />
              <rect x="43" y="32" width="18" height="11" rx="3.5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.3" />
              <line x1="22" y1="34.5" x2="28" y2="40.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.82" />
              <line x1="46" y1="34.5" x2="52" y2="40.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.82" />
            </g>
          </g>
        );

      /* Cozy Sleeping Cloud Bear on Crescent Moon with Expanding Sleep Bubble */
      case 'sleepy':
        return (
          <g className={animate ? 'hiraya-stk-sleep-breathe' : undefined}>
            {/* Golden Crescent Moon Pillow */}
            <path d="M16 52 C21 65 44 70 59 58 C46 62 29 58 23 44 C20 47 18 50 16 52 Z" fill={`url(#${goldGradId})`} stroke="#B45309" strokeWidth="1.3" />
            {/* Bear Ears */}
            <circle cx="24" cy="28" r="6" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.3" />
            <circle cx="52" cy="28" r="6" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.3" />
            {/* Sleepy Chibi Bear Head */}
            <ellipse cx="38" cy="43" rx="18" ry="15" fill={`url(#${furWhiteGradId})`} stroke="#C4B5FD" strokeWidth="1.4" />
            <path d="M27 42 Q31 45.5 35 42" fill="none" stroke="#4C1D95" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M41 42 Q45 45.5 49 42" fill="none" stroke="#4C1D95" strokeWidth="2.5" strokeLinecap="round" />
            {/* Expanding Translucent Snot/Sleep Bubble */}
            <circle cx="43" cy="48" r="5.2" fill="#BAE6FD" fillOpacity="0.65" stroke="#FFFFFF" strokeWidth="1.3" className={animate ? 'hiraya-stk-bubble-pop' : undefined} />
            <text x="56" y="27" fill="#FDE047" stroke="#3B0764" strokeWidth="0.9" fontSize="13" fontWeight="900" className={animate ? 'hiraya-stk-float-up' : undefined}>
              Z
            </text>
            <text x="64" y="17" fill="#DDD6FE" stroke="#3B0764" strokeWidth="0.7" fontSize="10" fontWeight="900" className={animate ? 'hiraya-stk-float-up-delayed' : undefined}>
              z
            </text>
          </g>
        );

      /* Winged Cherub Bunny / Playful Wink Mascot */
      case 'wink':
      case 'angel':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            {/* Fluttering Angel Wings */}
            <path d="M22 44 C8 34 6 48 18 54 Z" fill="#E0E7FF" stroke="#A78BFA" strokeWidth="1.2" className={animate ? 'hiraya-stk-wing-left' : undefined} />
            <path d="M58 44 C72 34 74 48 62 54 Z" fill="#E0E7FF" stroke="#A78BFA" strokeWidth="1.2" className={animate ? 'hiraya-stk-wing-right' : undefined} />
            {kind === 'angel' && (
              <ellipse cx="40" cy="13" rx="16" ry="4.5" fill="none" stroke="#FDE047" strokeWidth="3.4" className={animate ? 'hiraya-stk-halo-bob' : undefined} />
            )}
            {/* Bunny Ears */}
            <ellipse cx="31" cy="21" rx="4.5" ry="9" transform="rotate(-10 31 21)" fill={`url(#${furWhiteGradId})`} stroke="#F9A8D4" strokeWidth="1.3" className={animate ? 'hiraya-stk-ear-l' : undefined} />
            <ellipse cx="49" cy="21" rx="4.5" ry="9" transform="rotate(10 49 21)" fill={`url(#${furWhiteGradId})`} stroke="#F9A8D4" strokeWidth="1.3" className={animate ? 'hiraya-stk-ear-r' : undefined} />
            {/* Chibi Body & Head */}
            <ellipse cx="40" cy="60" rx="13.5" ry="8.5" fill={`url(#${furWhiteGradId})`} stroke="#DDD6FE" strokeWidth="1.3" />
            <ellipse cx="40" cy="42" rx="18.5" ry="15.5" fill={`url(#${furWhiteGradId})`} stroke="#DDD6FE" strokeWidth="1.4" />
            <g className={animate ? 'hiraya-stk-blink' : undefined}>
              <ellipse cx="31.5" cy="39" rx="3.4" ry="4.2" fill="#1E103C" />
              <circle cx="30.5" cy="37.4" r="1.4" fill="#FFFFFF" />
            </g>
            <path d="M44.5 39 Q49 34 53.5 39" fill="none" stroke="#1E103C" strokeWidth="2.8" strokeLinecap="round" className={animate ? 'hiraya-stk-wink-eye' : undefined} />
            <path d="M34 47 Q40 53 46 47" fill="none" stroke="#6D28D9" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="26" cy="45" rx="3.5" ry="2" fill="#FB7185" className={animate ? 'hiraya-stk-cheek-pulse' : undefined} />
            <ellipse cx="54" cy="45" rx="3.5" ry="2" fill="#FB7185" className={animate ? 'hiraya-stk-cheek-pulse' : undefined} />
          </g>
        );

      /* Royal Jeweled 3D Crown */
      case 'crown':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <path
              d="M14 54 L11 26 L26 39 L40 18 L54 39 L69 26 L66 54 Z"
              fill={`url(#${goldGradId})`}
              stroke="#92400E"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect x="14" y="54" width="52" height="8.5" rx="4" fill="#F59E0B" stroke="#92400E" strokeWidth="1.5" />
            <line x1="20" y1="56.5" x2="60" y2="56.5" stroke="#FEF08A" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
            <circle cx="40" cy="43" r="4.5" fill={`url(#${pinkGradId})`} stroke="#FFF1F2" strokeWidth="1.2" className={animate ? 'hiraya-stk-twinkle' : undefined} />
            <circle cx="25" cy="47" r="3.4" fill="#38BDF8" stroke="#F0F9FF" strokeWidth="1.1" />
            <circle cx="55" cy="47" r="3.4" fill="#34D399" stroke="#ECFDF5" strokeWidth="1.1" />
            <circle cx="11" cy="24" r="3.2" fill="#FEF08A" />
            <circle cx="40" cy="16" r="4" fill="#FEF08A" />
            <circle cx="69" cy="24" r="3.2" fill="#FEF08A" />
          </g>
        );

      /* Iridescent Wing-Flapping Butterfly */
      case 'butterfly':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <g className={animate ? 'hiraya-stk-wing-left' : undefined}>
              <path d="M38 40 C24 18 8 18 11 36 C13 44 26 47 38 43 Z" fill={`url(#${wingGradId})`} stroke="#FEF08A" strokeWidth="1.4" />
              <ellipse cx="22" cy="31" rx="4" ry="2.2" transform="rotate(-24 22 31)" fill="#FFFFFF" opacity="0.45" />
              <path d="M38 44 C24 46 15 56 20 63 C26 68 35 58 38 48 Z" fill="#A855F7" stroke="#FEF08A" strokeWidth="1.3" />
            </g>
            <g className={animate ? 'hiraya-stk-wing-right' : undefined}>
              <path d="M42 40 C56 18 72 18 69 36 C67 44 54 47 42 43 Z" fill={`url(#${wingGradId})`} stroke="#FEF08A" strokeWidth="1.4" />
              <ellipse cx="58" cy="31" rx="4" ry="2.2" transform="rotate(24 58 31)" fill="#FFFFFF" opacity="0.45" />
              <path d="M42 44 C56 46 65 56 60 63 C54 68 45 58 42 48 Z" fill="#A855F7" stroke="#FEF08A" strokeWidth="1.3" />
            </g>
            <rect x="38" y="28" width="4" height="28" rx="2" fill="#2E1065" stroke="#F4D06F" strokeWidth="1" />
            <path d="M39 28 Q35 20 31 20" fill="none" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M41 28 Q45 20 49 20" fill="none" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );

      /* Blooming Crimson Rose with Sparkle Dew */
      case 'rose':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <line x1="40" y1="42" x2="40" y2="69" stroke="#16A34A" strokeWidth="4" strokeLinecap="round" />
            <path d="M40 57 Q53 50 55 57 Q48 63 40 57 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1.2" />
            <path d="M40 54 Q27 47 25 54 Q32 60 40 54 Z" fill="#16A34A" stroke="#14532D" strokeWidth="1.2" />
            <g className={animate ? 'hiraya-stk-heartbeat' : undefined}>
              <circle cx="40" cy="31" r="16.5" fill={`url(#${pinkGradId})`} />
              <path d="M29 27 Q40 16 51 27 Q49 41 40 43 Q31 41 29 27 Z" fill="#F43F5E" />
              <path d="M35 28 Q40 23 45 28 Q43 35 40 35 Q37 35 35 28 Z" fill="#FDA4AF" opacity="0.88" />
              <ellipse cx="34" cy="24" rx="2.8" ry="1.4" transform="rotate(-25 34 24)" fill="#FFFFFF" opacity="0.6" />
            </g>
          </g>
        );

      /* Hopping Pink & White Chibi Bunny */
      case 'bunny':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <ellipse cx="29" cy="22" rx="6" ry="15" transform="rotate(-10 29 22)" fill="#FFF1F2" stroke="#F472B6" strokeWidth="1.5" className={animate ? 'hiraya-stk-ear-l' : undefined} />
            <ellipse cx="51" cy="22" rx="6" ry="15" transform="rotate(10 51 22)" fill="#FFF1F2" stroke="#F472B6" strokeWidth="1.5" className={animate ? 'hiraya-stk-ear-r' : undefined} />
            <ellipse cx="29" cy="22" rx="3" ry="10" transform="rotate(-10 29 22)" fill="#F9A8D4" />
            <ellipse cx="51" cy="22" rx="3" ry="10" transform="rotate(10 51 22)" fill="#F9A8D4" />
            <circle cx="40" cy="48" r="20" fill="#FFF1F2" stroke="#F472B6" strokeWidth="1.5" />
            <g className={animate ? 'hiraya-stk-blink' : undefined}>
              <circle cx="33" cy="46" r="2.9" fill="#3B0764" />
              <circle cx="32.2" cy="45.1" r="1" fill="#FFFFFF" />
              <circle cx="47" cy="46" r="2.9" fill="#3B0764" />
              <circle cx="46.2" cy="45.1" r="1" fill="#FFFFFF" />
            </g>
            <ellipse cx="27" cy="51" rx="3.4" ry="2" fill="#FDA4AF" className={animate ? 'hiraya-stk-cheek-pulse' : undefined} />
            <ellipse cx="53" cy="51" rx="3.4" ry="2" fill="#FDA4AF" className={animate ? 'hiraya-stk-cheek-pulse' : undefined} />
            <ellipse cx="40" cy="50" rx="2.6" ry="1.8" fill="#EC4899" />
            <path d="M36 53.5 Q40 57 44 53.5" fill="none" stroke="#9D174D" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      /* Party Cannon Confetti Burst */
      case 'confetti':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <path d="M18 62 L32 28 L52 48 Z" fill={`url(#${goldGradId})`} stroke="#92400E" strokeWidth="1.5" strokeLinejoin="round" />
            <g className={animate ? 'hiraya-stk-float-up' : undefined}>
              <circle cx="44" cy="20" r="3.6" fill="#EC4899" />
              <circle cx="59" cy="26" r="3.2" fill="#38BDF8" />
              <rect x="49" y="12" width="5.5" height="5.5" rx="1" transform="rotate(20 49 12)" fill="#FDE047" />
              <rect x="61" y="38" width="5.5" height="5.5" rx="1" transform="rotate(-25 61 38)" fill="#34D399" />
              <path d="M35 16 Q42 10 47 18" fill="none" stroke="#C084FC" strokeWidth="2.8" strokeLinecap="round" />
            </g>
          </g>
        );

      /* Blasting 3D Rocket */
      case 'rocket':
        return (
          <g className={animate ? 'hiraya-stk-rocket-shake' : undefined}>
            <path d="M35 55 L40 70 L45 55 Z" fill="#F97316" className={animate ? 'hiraya-stk-flame-core' : undefined} />
            <path d="M40 12 C51 22 53 39 48 53 L32 53 C27 39 29 22 40 12 Z" fill="#F8FAFC" stroke="#4C1D95" strokeWidth="1.8" />
            <path d="M31 43 L21 53 L32 52 Z" fill={`url(#${pinkGradId})`} />
            <path d="M49 43 L59 53 L48 52 Z" fill={`url(#${pinkGradId})`} />
            <circle cx="40" cy="34" r="6.2" fill={`url(#${gemGradId})`} stroke="#1E3A8A" strokeWidth="1.6" />
            <circle cx="38.2" cy="32.2" r="1.6" fill="#FFFFFF" opacity="0.8" />
          </g>
        );

      /* Grooving Golden Musical Notes */
      case 'music':
        return (
          <g>
            <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
              <path d="M28 53 L28 24 L56 19 L56 48" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
              <ellipse cx="23" cy="54" rx="7.8" ry="5.8" transform="rotate(-18 23 54)" fill={`url(#${pinkGradId})`} stroke="#FFF1F2" strokeWidth="1.4" />
              <ellipse cx="51" cy="49" rx="7.8" ry="5.8" transform="rotate(-18 51 49)" fill={`url(#${pinkGradId})`} stroke="#FFF1F2" strokeWidth="1.4" />
            </g>
            <path d="M64 17 L65.5 20.5 L69 22 L65.5 23.5 L64 27 L62.5 23.5 L59 22 L62.5 20.5 Z" fill="#FEF08A" className={animate ? 'hiraya-stk-twinkle' : undefined} />
          </g>
        );

      /* Friendly Fluffy Mascot Paw Waving */
      case 'wave':
        return (
          <g className={animate ? 'hiraya-stk-wave-hand' : undefined}>
            <path
              d="M27 54 L23 32 C22.5 28 27 27 28 31 L31 40 L31 20 C31 16.5 36 16.5 36 20 L36 37 L40 18 C40.5 14.5 45.5 15 45 19 L43 38 L49 23 C50 20 54.5 21.5 53.5 25 L48 44 L56 38 C59 36 62 40 58.5 43.5 L49 56 C44 63 30 62 27 54 Z"
              fill={`url(#${furWhiteGradId})`}
              stroke="#A855F7"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <ellipse cx="40" cy="48" rx="6" ry="4.5" fill="#F472B6" opacity="0.6" />
          </g>
        );

      /* Shimmering 3D Faceted Diamond Gem */
      case 'gem':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <polygon points="24,20 56,20 68,35 40,65 12,35" fill={`url(#${gemGradId})`} stroke="#E0F2FE" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="24,20 56,20 48,35 32,35" fill="#E0F2FE" opacity="0.72" />
            <polygon points="32,35 48,35 40,65" fill="#0369A1" opacity="0.58" />
            <path d="M62 14 L64 18 L68 20 L64 22 L62 26 L60 22 L56 20 L60 18 Z" fill="#FEF08A" className={animate ? 'hiraya-stk-twinkle' : undefined} />
          </g>
        );

      /* Kawaii Blinking Boba Milk Tea */
      case 'boba':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <path d="M44 10 L48 10 L43 30 L39 30 Z" fill={`url(#${pinkGradId})`} />
            <ellipse cx="40" cy="28" rx="17" ry="4.5" fill="#FDE68A" stroke="#92400E" strokeWidth="1.4" />
            <path d="M24 29 L56 29 L51 64 C50.5 67 29.5 67 29 64 Z" fill={`url(#${bobaGradId})`} stroke="#78350F" strokeWidth="1.5" />
            <line x1="29" y1="33" x2="32" y2="60" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
            <circle cx="34" cy="59" r="3" fill="#2E1065" />
            <circle cx="41" cy="60" r="3.2" fill="#2E1065" />
            <circle cx="47" cy="58.5" r="2.9" fill="#2E1065" />
            <circle cx="37.5" cy="54" r="2.6" fill="#3B0764" />
            <g className={animate ? 'hiraya-stk-blink' : undefined}>
              <circle cx="34" cy="40" r="1.8" fill="#451A03" />
              <circle cx="46" cy="40" r="1.8" fill="#451A03" />
            </g>
            <path d="M36.5 44.5 Q40 48 43.5 44.5" fill="none" stroke="#78350F" strokeWidth="2.1" strokeLinecap="round" />
          </g>
        );

      /* Satin Flowing Ribbon Bow */
      case 'bow':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <path d="M37 36 C21 20 11 27 14 40 C16 49 27 48 37 41 Z" fill={`url(#${pinkGradId})`} stroke="#FFF1F2" strokeWidth="1.4" />
            <path d="M43 36 C59 20 69 27 66 40 C64 49 53 48 43 41 Z" fill={`url(#${pinkGradId})`} stroke="#FFF1F2" strokeWidth="1.4" />
            <path d="M36 42 L22 61 L30 61 L39 45 Z" fill="#DB2777" />
            <path d="M44 42 L58 61 L50 61 L41 45 Z" fill="#DB2777" />
            <ellipse cx="40" cy="39" rx="6.5" ry="5.5" fill="#F472B6" stroke="#FFF1F2" strokeWidth="1.4" />
            <ellipse cx="38" cy="37" rx="2.2" ry="1.2" fill="#FFFFFF" opacity="0.7" />
          </g>
        );

      /* Kinetic 100 Slam Badge */
      case 'hundred':
        return (
          <g className={animate ? 'hiraya-stk-heartbeat' : undefined}>
            <text
              x="40"
              y="47"
              textAnchor="middle"
              fill={`url(#${pinkGradId})`}
              stroke="#FFF1F2"
              strokeWidth="1.8"
              fontSize="30"
              fontWeight="900"
              transform="rotate(-8 40 44)"
            >
              100
            </text>
            <path d="M18 56 Q40 48 61 54" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="4" strokeLinecap="round" />
            <path d="M21 62 Q40 56 58 60" fill="none" stroke={`url(#${pinkGradId})`} strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );

      default:
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <path d="M40 12 L47 29 L66 31 L52 43 L56 62 L40 52 L24 62 L28 43 L14 31 L33 29 Z" fill={`url(#${goldGradId})`} stroke="#FEF08A" strokeWidth="1.5" strokeLinejoin="round" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 80 80"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id={furWhiteGradId} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#F5F3FF" />
          <stop offset="100%" stopColor="#DDD6FE" />
        </radialGradient>
        <radialGradient id={creamGradId} cx="36%" cy="28%" r="74%">
          <stop offset="0%" stopColor="#FFF7ED" />
          <stop offset="55%" stopColor="#FED7AA" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <radialGradient id={pinkGradId} cx="34%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#FBCFE8" />
          <stop offset="42%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#9D174D" />
        </radialGradient>
        <linearGradient id={tearGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="55%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={fireGradId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
        <linearGradient id={wingGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F9A8D4" />
          <stop offset="50%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id={bobaGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={gemGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="45%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={violetGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="52%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
      </defs>
      {renderSvg()}
    </svg>
  );
});
