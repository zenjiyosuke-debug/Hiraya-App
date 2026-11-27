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

export const AnimatedStickerArt = memo(function AnimatedStickerArt({
  stickerId,
  emoji,
  animate = true,
  className = 'w-16 h-16',
}: AnimatedStickerArtProps) {
  const uid = useId().replace(/:/g, '');
  const kind = resolveStickerKind(stickerId, emoji);

  const faceGradId = `stk-face-${uid}`;
  const goldGradId = `stk-gold-${uid}`;
  const pinkGradId = `stk-pink-${uid}`;
  const tearGradId = `stk-tear-${uid}`;
  const fireGradId = `stk-fire-${uid}`;
  const wingGradId = `stk-wing-${uid}`;

  const renderSvg = () => {
    switch (kind) {
      case 'sad':
        return (
          <g className={animate ? 'hiraya-stk-sad-wobble' : undefined}>
            <circle cx="40" cy="41" r="27" fill={`url(#${faceGradId})`} stroke="#7C2D12" strokeWidth="2.2" />
            {/* Sad Furrowed Brows */}
            <path d="M23 30 Q29 27 33 24" fill="none" stroke="#581C87" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M57 30 Q51 27 47 24" fill="none" stroke="#581C87" strokeWidth="2.8" strokeLinecap="round" />
            {/* Teary Glossy Eyes */}
            <g className={animate ? 'hiraya-stk-blink' : undefined}>
              <ellipse cx="29.5" cy="36" rx="4.2" ry="5" fill="#2E1065" />
              <circle cx="28" cy="34.3" r="1.6" fill="#FFFFFF" />
              <ellipse cx="50.5" cy="36" rx="4.2" ry="5" fill="#2E1065" />
              <circle cx="49" cy="34.3" r="1.6" fill="#FFFFFF" />
            </g>
            {/* Shimmering Tear Pools */}
            <ellipse cx="29.5" cy="40.5" rx="4.5" ry="1.8" fill="#60A5FA" opacity="0.8" />
            <ellipse cx="50.5" cy="40.5" rx="4.5" ry="1.8" fill="#60A5FA" opacity="0.8" />
            {/* Falling Tear Drops Left & Right */}
            <path
              d="M27.5 41 C24.5 46 24.5 51 27.5 51 C30.5 51 30.5 46 27.5 41 Z"
              fill={`url(#${tearGradId})`}
              className={animate ? 'hiraya-stk-tear-left' : undefined}
            />
            <path
              d="M52.5 41 C49.5 46 49.5 51 52.5 51 C55.5 51 55.5 46 52.5 41 Z"
              fill={`url(#${tearGradId})`}
              className={animate ? 'hiraya-stk-tear-right' : undefined}
            />
            {/* Quivering Frown */}
            <path
              d="M31 55 Q40 46.5 49 55"
              fill="none"
              stroke="#581C87"
              strokeWidth="3"
              strokeLinecap="round"
              className={animate ? 'hiraya-stk-quiver' : undefined}
            />
            {/* Subtle Blue Sad Cloud Aura */}
            <circle cx="15" cy="22" r="2.2" fill="#93C5FD" opacity="0.75" className={animate ? 'hiraya-stk-float-up' : undefined} />
          </g>
        );

      case 'love_eyes':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <circle cx="40" cy="42" r="27" fill={`url(#${faceGradId})`} stroke="#9D174D" strokeWidth="2.2" />
            {/* Rosy Cheeks */}
            <ellipse cx="22" cy="45" rx="5" ry="3" fill="#FB7185" opacity="0.55" />
            <ellipse cx="58" cy="45" rx="5" ry="3" fill="#FB7185" opacity="0.55" />
            {/* Beating Heart Eyes */}
            <path
              d="M29 39.5 C29 39.5 22 34.5 22 30.5 C22 27.8 24.4 26 26.8 26 C28.1 26 29 27 29 27 C29 27 29.9 26 31.2 26 C33.6 26 36 27.8 36 30.5 C36 34.5 29 39.5 29 39.5 Z"
              fill={`url(#${pinkGradId})`}
              className={animate ? 'hiraya-stk-heartbeat' : undefined}
            />
            <path
              d="M51 39.5 C51 39.5 44 34.5 44 30.5 C44 27.8 46.4 26 48.8 26 C50.1 26 51 27 51 27 C51 27 51.9 26 53.2 26 C55.6 26 58 27.8 58 30.5 C58 34.5 51 39.5 51 39.5 Z"
              fill={`url(#${pinkGradId})`}
              className={animate ? 'hiraya-stk-heartbeat-delayed' : undefined}
            />
            {/* Big Happy Smile */}
            <path d="M29 48 Q40 60 51 48 Z" fill="#881337" />
            <path d="M33 52 Q40 57 47 52 Q44 55.5 40 55.5 Q36 55.5 33 52 Z" fill="#FB7185" />
            {/* Floating Mini Hearts */}
            <path
              d="M14 23 C14 23 10 20 10 17.8 C10 16.3 11.3 15.2 12.6 15.2 C13.4 15.2 14 16 14 16 C14 16 14.6 15.2 15.4 15.2 C16.7 15.2 18 16.3 18 17.8 C18 20 14 23 14 23 Z"
              fill="#F472B6"
              className={animate ? 'hiraya-stk-float-up' : undefined}
            />
            <path
              d="M66 20 C66 20 62.5 17.2 62.5 15.2 C62.5 13.8 63.7 12.8 64.9 12.8 C65.6 12.8 66 13.5 66 13.5 C66 13.5 66.4 12.8 67.1 12.8 C68.3 12.8 69.5 13.8 69.5 15.2 C69.5 17.2 66 20 66 20 Z"
              fill="#FB7185"
              className={animate ? 'hiraya-stk-float-up-delayed' : undefined}
            />
          </g>
        );

      case 'heart_burst':
        return (
          <g>
            {/* Outer Radiating Heart Halo */}
            <path
              d="M40 67 C40 67 12 48 12 28 C12 18 19.5 11 28.5 11 C34 11 38 14 40 17.5 C42 14 46 11 51.5 11 C60.5 11 68 18 68 28 C68 48 40 67 40 67 Z"
              fill={`url(#${pinkGradId})`}
              stroke="#FFF1F2"
              strokeWidth="2.2"
              className={animate ? 'hiraya-stk-heartbeat' : undefined}
            />
            <path d="M23 23 Q27 18 33 20" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
            {/* Orbiting Sparkles */}
            <path
              d="M15 14 L16.8 18.2 L21 20 L16.8 21.8 L15 26 L13.2 21.8 L9 20 L13.2 18.2 Z"
              fill="#FEF08A"
              className={animate ? 'hiraya-stk-twinkle' : undefined}
            />
            <path
              d="M65 13 L66.5 16.5 L70 18 L66.5 19.5 L65 23 L63.5 19.5 L60 18 L63.5 16.5 Z"
              fill="#FDE68A"
              className={animate ? 'hiraya-stk-twinkle-delayed' : undefined}
            />
          </g>
        );

      case 'laugh':
        return (
          <g className={animate ? 'hiraya-stk-laugh-tilt' : undefined}>
            <circle cx="40" cy="41" r="27" fill={`url(#${faceGradId})`} stroke="#92400E" strokeWidth="2.2" />
            {/* Squinting Laugh Eyes */}
            <path d="M22 35 L33 31 L24 39" fill="none" stroke="#451A03" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M58 35 L47 31 L56 39" fill="none" stroke="#451A03" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            {/* Joy Tears Flicking Out */}
            <path
              d="M18 37 C13 38 11 42 14 44 C17 46 20 42 18 37 Z"
              fill={`url(#${tearGradId})`}
              className={animate ? 'hiraya-stk-joy-tear-l' : undefined}
            />
            <path
              d="M62 37 C67 38 69 42 66 44 C63 46 60 42 62 37 Z"
              fill={`url(#${tearGradId})`}
              className={animate ? 'hiraya-stk-joy-tear-r' : undefined}
            />
            {/* Open Belly-Laugh Mouth */}
            <path d="M24 44 Q40 46 56 44 Q55 61 40 61 Q25 61 24 44 Z" fill="#7C2D12" />
            <path d="M27 45 Q40 46.5 53 45 L52 48.5 Q40 49.5 28 48.5 Z" fill="#FFFFFF" />
            <ellipse cx="40" cy="56.5" rx="9" ry="4" fill="#FB7185" />
          </g>
        );

      case 'kiss':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <circle cx="38" cy="42" r="26" fill={`url(#${faceGradId})`} stroke="#9D174D" strokeWidth="2.2" />
            {/* Winking Eye + Open Eye */}
            <path d="M22 36 Q27 31 32 36" fill="none" stroke="#4C0519" strokeWidth="2.8" strokeLinecap="round" />
            <ellipse cx="48" cy="35" rx="3.8" ry="4.5" fill="#4C0519" />
            <circle cx="46.8" cy="33.5" r="1.4" fill="#FFFFFF" />
            {/* Blushing Cheek */}
            <ellipse cx="22" cy="44" rx="4.5" ry="2.8" fill="#FB7185" opacity="0.6" />
            {/* Kiss Lips */}
            <path
              d="M36 48 C39 45 43 46.5 41.5 49 C43.5 50.5 40 53.5 36 51.5"
              fill="none"
              stroke="#BE123C"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Blown Kiss Heart Flying Out */}
            <path
              d="M60 44 C60 44 52 38 52 33 C52 29.8 54.6 27.5 57.5 27.5 C59 27.5 60 28.8 60 28.8 C60 28.8 61 27.5 62.5 27.5 C65.4 27.5 68 29.8 68 33 C68 38 60 44 60 44 Z"
              fill={`url(#${pinkGradId})`}
              stroke="#FFF1F2"
              strokeWidth="1.5"
              className={animate ? 'hiraya-stk-kiss-float' : undefined}
            />
          </g>
        );

      case 'fire':
        return (
          <g>
            {/* Outer Dancing Flame */}
            <path
              d="M40 10 C47 22 61 28 61 46 C61 59 51.5 69 40 69 C28.5 69 19 59 19 46 C19 35 25 27 29 22 C29 29 33 32 35 28 C37 23 36 15 40 10 Z"
              fill={`url(#${fireGradId})`}
              stroke="#7C2D12"
              strokeWidth="1.8"
              className={animate ? 'hiraya-stk-flame-sway' : undefined}
            />
            {/* Inner Bright Core */}
            <path
              d="M40 32 C45 40 52 44 52 53 C52 61 46.5 66 40 66 C33.5 66 28 61 28 53 C28 46 33 41 36 37 C37 42 40 42 40 32 Z"
              fill="#FEF08A"
              className={animate ? 'hiraya-stk-flame-core' : undefined}
            />
            {/* Rising Sparks */}
            <circle cx="22" cy="19" r="2.2" fill="#FDE047" className={animate ? 'hiraya-stk-float-up' : undefined} />
            <circle cx="59" cy="23" r="1.8" fill="#FB923C" className={animate ? 'hiraya-stk-float-up-delayed' : undefined} />
          </g>
        );

      case 'clap':
        return (
          <g>
            {/* Impact Burst Lines */}
            <g className={animate ? 'hiraya-stk-clap-rays' : undefined}>
              <line x1="40" y1="10" x2="40" y2="18" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" />
              <line x1="25" y1="15" x2="30" y2="21" stroke="#F4D06F" strokeWidth="2.8" strokeLinecap="round" />
              <line x1="55" y1="15" x2="50" y2="21" stroke="#F4D06F" strokeWidth="2.8" strokeLinecap="round" />
            </g>
            {/* Left Hand */}
            <path
              d="M17 44 L29 25 C31 22 35 24 33 28 L27 38 L37 26 C39 24 42 27 40 30 L34 40 L37 48 C35 58 24 63 17 57 C12 52 13 48 17 44 Z"
              fill="#FDE68A"
              stroke="#92400E"
              strokeWidth="2"
              strokeLinejoin="round"
              className={animate ? 'hiraya-stk-clap-left' : undefined}
            />
            {/* Right Hand */}
            <path
              d="M63 44 L51 25 C49 22 45 24 47 28 L53 38 L43 26 C41 24 38 27 40 30 L46 40 L43 48 C45 58 56 63 63 57 C68 52 67 48 63 44 Z"
              fill="#FBBF24"
              stroke="#92400E"
              strokeWidth="2"
              strokeLinejoin="round"
              className={animate ? 'hiraya-stk-clap-right' : undefined}
            />
          </g>
        );

      case 'starstruck':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <circle cx="40" cy="42" r="26.5" fill={`url(#${faceGradId})`} stroke="#7C3AED" strokeWidth="2.2" />
            {/* Spinning Star Eyes */}
            <path
              d="M28.5 27 L30.8 32 L36 32.5 L32 36 L33.2 41 L28.5 38.2 L23.8 41 L25 36 L21 32.5 L26.2 32 Z"
              fill="#FDE047"
              stroke="#92400E"
              strokeWidth="1.2"
              className={animate ? 'hiraya-stk-spin-star-l' : undefined}
            />
            <path
              d="M51.5 27 L53.8 32 L59 32.5 L55 36 L56.2 41 L51.5 38.2 L46.8 41 L48 36 L44 32.5 L49.2 32 Z"
              fill="#FDE047"
              stroke="#92400E"
              strokeWidth="1.2"
              className={animate ? 'hiraya-stk-spin-star-r' : undefined}
            />
            {/* Wide Excited Smile */}
            <path d="M27 48 Q40 61 53 48 Z" fill="#581C87" />
            <ellipse cx="40" cy="55.5" rx="7" ry="3" fill="#F472B6" />
            {/* Orbiting Twinkles */}
            <path
              d="M13 17 L15 21 L19 23 L15 25 L13 29 L11 25 L7 23 L11 21 Z"
              fill="#FEF08A"
              className={animate ? 'hiraya-stk-twinkle' : undefined}
            />
            <path
              d="M67 16 L68.8 19.5 L72 21 L68.8 22.5 L67 26 L65.2 22.5 L62 21 L65.2 19.5 Z"
              fill="#E879F9"
              className={animate ? 'hiraya-stk-twinkle-delayed' : undefined}
            />
          </g>
        );

      case 'cool':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <circle cx="40" cy="42" r="26.5" fill={`url(#${faceGradId})`} stroke="#4C1D95" strokeWidth="2.2" />
            {/* Cool Smirk */}
            <path d="M29 52 Q41 57 52 48" fill="none" stroke="#3B0764" strokeWidth="3" strokeLinecap="round" />
            {/* Sliding Sunglasses */}
            <g className={animate ? 'hiraya-stk-shades-drop' : undefined}>
              <line x1="14" y1="33" x2="66" y2="33" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
              <rect x="17" y="31" width="20" height="12.5" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.3" />
              <rect x="43" y="31" width="20" height="12.5" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.3" />
              <line x1="21" y1="34" x2="27" y2="40" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
              <line x1="47" y1="34" x2="53" y2="40" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            </g>
          </g>
        );

      case 'sleepy':
        return (
          <g className={animate ? 'hiraya-stk-sleep-breathe' : undefined}>
            <circle cx="38" cy="44" r="25.5" fill={`url(#${faceGradId})`} stroke="#4C1D95" strokeWidth="2.2" />
            {/* Closed Peaceful Eyes */}
            <path d="M23 40 Q28 44 33 40" fill="none" stroke="#3B0764" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M43 40 Q48 44 53 40" fill="none" stroke="#3B0764" strokeWidth="2.8" strokeLinecap="round" />
            {/* Soft Open Mouth */}
            <ellipse cx="38" cy="54" rx="4.2" ry="5" fill="#7C2D12" />
            {/* Floating Zzz */}
            <text
              x="53"
              y="29"
              fill="#FDE047"
              stroke="#3B0764"
              strokeWidth="1"
              fontSize="14"
              fontWeight="900"
              className={animate ? 'hiraya-stk-float-up' : undefined}
            >
              Z
            </text>
            <text
              x="62"
              y="19"
              fill="#DDD6FE"
              stroke="#3B0764"
              strokeWidth="0.8"
              fontSize="11"
              fontWeight="900"
              className={animate ? 'hiraya-stk-float-up-delayed' : undefined}
            >
              z
            </text>
          </g>
        );

      case 'wink':
      case 'angel':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            {kind === 'angel' && (
              <ellipse
                cx="40"
                cy="14"
                rx="19"
                ry="5"
                fill="none"
                stroke="#FDE047"
                strokeWidth="3.5"
                className={animate ? 'hiraya-stk-halo-bob' : undefined}
              />
            )}
            <circle cx="40" cy="43" r="26" fill={`url(#${faceGradId})`} stroke="#7C2D12" strokeWidth="2.2" />
            <ellipse cx="29" cy="38" rx="3.8" ry="4.5" fill="#3B0764" />
            <circle cx="27.8" cy="36.5" r="1.4" fill="#FFFFFF" />
            <path
              d="M45 38 Q50.5 33 56 38"
              fill="none"
              stroke="#3B0764"
              strokeWidth="3"
              strokeLinecap="round"
              className={animate ? 'hiraya-stk-wink-eye' : undefined}
            />
            <path d="M28 49 Q40 59 52 49" fill="none" stroke="#3B0764" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="22" cy="46" rx="4.2" ry="2.5" fill="#FB7185" opacity="0.55" />
            <ellipse cx="58" cy="46" rx="4.2" ry="2.5" fill="#FB7185" opacity="0.55" />
          </g>
        );

      case 'crown':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <path
              d="M14 54 L11 26 L26 39 L40 18 L54 39 L69 26 L66 54 Z"
              fill={`url(#${goldGradId})`}
              stroke="#78350F"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <rect x="14" y="54" width="52" height="8" rx="3.5" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
            {/* Crown Jewels */}
            <circle cx="40" cy="43" r="4.2" fill="#EC4899" stroke="#FFF1F2" strokeWidth="1.2" className={animate ? 'hiraya-stk-twinkle' : undefined} />
            <circle cx="25" cy="47" r="3.2" fill="#38BDF8" stroke="#F0F9FF" strokeWidth="1.1" />
            <circle cx="55" cy="47" r="3.2" fill="#34D399" stroke="#ECFDF5" strokeWidth="1.1" />
            <circle cx="11" cy="24" r="3.2" fill="#FEF08A" />
            <circle cx="40" cy="16" r="3.8" fill="#FEF08A" />
            <circle cx="69" cy="24" r="3.2" fill="#FEF08A" />
          </g>
        );

      case 'butterfly':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            {/* Left & Right Flapping Hiraya Wings */}
            <g className={animate ? 'hiraya-stk-wing-left' : undefined}>
              <path
                d="M38 40 C24 18 8 18 11 36 C13 44 26 47 38 43 Z"
                fill={`url(#${wingGradId})`}
                stroke="#FDE68A"
                strokeWidth="1.6"
              />
              <path
                d="M38 44 C24 46 15 56 20 63 C26 68 35 58 38 48 Z"
                fill="#A855F7"
                stroke="#FDE68A"
                strokeWidth="1.5"
              />
            </g>
            <g className={animate ? 'hiraya-stk-wing-right' : undefined}>
              <path
                d="M42 40 C56 18 72 18 69 36 C67 44 54 47 42 43 Z"
                fill={`url(#${wingGradId})`}
                stroke="#FDE68A"
                strokeWidth="1.6"
              />
              <path
                d="M42 44 C56 46 65 56 60 63 C54 68 45 58 42 48 Z"
                fill="#A855F7"
                stroke="#FDE68A"
                strokeWidth="1.5"
              />
            </g>
            {/* Butterfly Body */}
            <rect x="38" y="28" width="4" height="28" rx="2" fill="#2E1065" stroke="#F4D06F" strokeWidth="1" />
            <path d="M39 28 Q35 20 31 20" fill="none" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M41 28 Q45 20 49 20" fill="none" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );

      case 'rose':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <line x1="40" y1="42" x2="40" y2="69" stroke="#16A34A" strokeWidth="3.8" strokeLinecap="round" />
            <path d="M40 57 Q53 50 55 57 Q48 63 40 57 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1.4" />
            <path d="M40 54 Q27 47 25 54 Q32 60 40 54 Z" fill="#16A34A" stroke="#14532D" strokeWidth="1.4" />
            {/* Blooming Rose Head */}
            <g className={animate ? 'hiraya-stk-heartbeat' : undefined}>
              <circle cx="40" cy="31" r="16" fill="#E11D48" stroke="#881337" strokeWidth="1.8" />
              <path d="M29 27 Q40 16 51 27 Q49 41 40 43 Q31 41 29 27 Z" fill="#F43F5E" />
              <path d="M35 28 Q40 23 45 28 Q43 35 40 35 Q37 35 35 28 Z" fill="#FDA4AF" opacity="0.85" />
            </g>
          </g>
        );

      case 'bunny':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <ellipse cx="29" cy="22" rx="6" ry="15" transform="rotate(-10 29 22)" fill="#FFF1F2" stroke="#9D174D" strokeWidth="2" className={animate ? 'hiraya-stk-clap-left' : undefined} />
            <ellipse cx="51" cy="22" rx="6" ry="15" transform="rotate(10 51 22)" fill="#FFF1F2" stroke="#9D174D" strokeWidth="2" className={animate ? 'hiraya-stk-clap-right' : undefined} />
            <ellipse cx="29" cy="22" rx="3" ry="10" transform="rotate(-10 29 22)" fill="#F9A8D4" />
            <ellipse cx="51" cy="22" rx="3" ry="10" transform="rotate(10 51 22)" fill="#F9A8D4" />
            <circle cx="40" cy="48" r="20" fill="#FFF1F2" stroke="#9D174D" strokeWidth="2" />
            <circle cx="33" cy="46" r="2.6" fill="#3B0764" />
            <circle cx="47" cy="46" r="2.6" fill="#3B0764" />
            <ellipse cx="40" cy="50" rx="2.5" ry="1.8" fill="#EC4899" />
            <path d="M36 53 Q40 56 44 53" fill="none" stroke="#9D174D" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'confetti':
        return (
          <g>
            <path d="M18 62 L32 28 L52 48 Z" fill={`url(#${goldGradId})`} stroke="#78350F" strokeWidth="2" strokeLinejoin="round" />
            <g className={animate ? 'hiraya-stk-float-up' : undefined}>
              <circle cx="44" cy="20" r="3.5" fill="#EC4899" />
              <circle cx="59" cy="26" r="3" fill="#38BDF8" />
              <rect x="49" y="12" width="5" height="5" rx="1" transform="rotate(20 49 12)" fill="#FDE047" />
              <rect x="61" y="38" width="5" height="5" rx="1" transform="rotate(-25 61 38)" fill="#34D399" />
              <path d="M35 16 Q42 10 47 18" fill="none" stroke="#C084FC" strokeWidth="2.8" strokeLinecap="round" />
            </g>
          </g>
        );

      case 'rocket':
        return (
          <g className={animate ? 'hiraya-stk-rocket-shake' : undefined}>
            <path d="M35 55 L40 69 L45 55 Z" fill="#F97316" className={animate ? 'hiraya-stk-flame-core' : undefined} />
            <path d="M40 12 C51 22 53 39 48 53 L32 53 C27 39 29 22 40 12 Z" fill="#F8FAFC" stroke="#4C1D95" strokeWidth="2" />
            <path d="M31 43 L21 53 L32 52 Z" fill="#EC4899" stroke="#831843" strokeWidth="1.5" />
            <path d="M49 43 L59 53 L48 52 Z" fill="#EC4899" stroke="#831843" strokeWidth="1.5" />
            <circle cx="40" cy="34" r="6" fill="#38BDF8" stroke="#1E3A8A" strokeWidth="2" />
          </g>
        );

      case 'music':
        return (
          <g>
            <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
              <path d="M28 53 L28 24 L56 19 L56 48" fill="none" stroke="#F4D06F" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
              <ellipse cx="23" cy="54" rx="7.5" ry="5.5" transform="rotate(-18 23 54)" fill={`url(#${pinkGradId})`} stroke="#FFF1F2" strokeWidth="1.5" />
              <ellipse cx="51" cy="49" rx="7.5" ry="5.5" transform="rotate(-18 51 49)" fill={`url(#${pinkGradId})`} stroke="#FFF1F2" strokeWidth="1.5" />
            </g>
            <path
              d="M64 17 L65.5 20.5 L69 22 L65.5 23.5 L64 27 L62.5 23.5 L59 22 L62.5 20.5 Z"
              fill="#FEF08A"
              className={animate ? 'hiraya-stk-twinkle' : undefined}
            />
          </g>
        );

      case 'wave':
        return (
          <g className={animate ? 'hiraya-stk-wave-hand' : undefined}>
            <path
              d="M27 54 L23 32 C22.5 28 27 27 28 31 L31 40 L31 20 C31 16.5 36 16.5 36 20 L36 37 L40 18 C40.5 14.5 45.5 15 45 19 L43 38 L49 23 C50 20 54.5 21.5 53.5 25 L48 44 L56 38 C59 36 62 40 58.5 43.5 L49 56 C44 63 30 62 27 54 Z"
              fill="#FDE68A"
              stroke="#92400E"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </g>
        );

      case 'gem':
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <polygon
              points="24,20 56,20 68,35 40,65 12,35"
              fill="#38BDF8"
              stroke="#E0F2FE"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon points="24,20 56,20 48,35 32,35" fill="#BAE6FD" opacity="0.75" />
            <polygon points="32,35 48,35 40,65" fill="#0284C7" opacity="0.65" />
            <path
              d="M62 14 L64 18 L68 20 L64 22 L62 26 L60 22 L56 20 L60 18 Z"
              fill="#FEF08A"
              className={animate ? 'hiraya-stk-twinkle' : undefined}
            />
          </g>
        );

      case 'boba':
      case 'bow':
      case 'hundred':
      default:
        return (
          <g className={animate ? 'hiraya-stk-happy-bob' : undefined}>
            <circle cx="40" cy="40" r="26" fill="#2B0F54" stroke="#F4D06F" strokeWidth="2.4" />
            <text x="40" y="50" textAnchor="middle" fontSize="34">
              {emoji || '✨'}
            </text>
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
        <radialGradient id={faceGradId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={pinkGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="55%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#BE185D" />
        </linearGradient>
        <linearGradient id={tearGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={fireGradId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#FACC15" />
          <stop offset="48%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
        <linearGradient id={wingGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="50%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      {renderSvg()}
    </svg>
  );
});
