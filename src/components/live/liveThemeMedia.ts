import olympicGamesImg from '../../assets/images/theme_olympic_games_1795843382685.webp';
import olympicGamesThumb from '../../assets/images/theme_olympic_games_1795843382685_thumb.webp';
import mysteriousImg from '../../assets/images/theme_mysterious_1795843383443.webp';
import mysteriousThumb from '../../assets/images/theme_mysterious_1795843383443_thumb.webp';
import harmonyImg from '../../assets/images/theme_harmony_1795843383653.webp';
import harmonyThumb from '../../assets/images/theme_harmony_1795843383653_thumb.webp';
import twilightImg from '../../assets/images/theme_twilight_1795843383520.webp';
import twilightThumb from '../../assets/images/theme_twilight_1795843383520_thumb.webp';
import singImg from '../../assets/images/theme_sing_1795843384993.webp';
import singThumb from '../../assets/images/theme_sing_1795843384993_thumb.webp';
import dateImg from '../../assets/images/theme_date_1795843384795.webp';
import dateThumb from '../../assets/images/theme_date_1795843384795_thumb.webp';

const svgToDataUri = (svg: string): string =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    svg.replace(/\s+/g, ' ').trim()
  )}`;

const DEFAULT_SKY_ART = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#31418F"/>
      <stop offset="48%" stop-color="#4B56AE"/>
      <stop offset="100%" stop-color="#1E1854"/>
    </linearGradient>
    <radialGradient id="aura" cx="0.5" cy="0.28" r="0.65">
      <stop offset="0%" stop-color="#7DD3FC" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#818CF8" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#1E1854" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="orb" cx="0.72" cy="0.78" r="0.55">
      <stop offset="0%" stop-color="#C084FC" stop-opacity="0.25"/>
      <stop offset="100%" stop-color="#1E1854" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="360" height="640" fill="url(#sky)"/>
  <rect width="360" height="640" fill="url(#aura)"/>
  <rect width="360" height="640" fill="url(#orb)"/>
  <g fill="#E0F2FE" opacity="0.55">
    <circle cx="52" cy="84" r="1.4"/><circle cx="118" cy="54" r="1.1"/><circle cx="235" cy="74" r="1.6"/>
    <circle cx="298" cy="112" r="1.3"/><circle cx="88" cy="176" r="1.2"/><circle cx="268" cy="210" r="1.5"/>
    <circle cx="42" cy="290" r="1.1"/><circle cx="318" cy="340" r="1.4"/><circle cx="176" cy="128" r="1"/>
  </g>
  <path d="M0 530 Q90 485 180 518 T360 498 L360 640 L0 640 Z" fill="#171242" opacity="0.55"/>
  <path d="M0 572 Q120 536 240 562 T360 546 L360 640 L0 640 Z" fill="#100A33" opacity="0.8"/>
</svg>
`);

const PUB_BAR_ART = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#140905"/>
      <stop offset="45%" stop-color="#2D1508"/>
      <stop offset="78%" stop-color="#4A220B"/>
      <stop offset="100%" stop-color="#190B04"/>
    </linearGradient>
    <radialGradient id="amberGlow" cx="0.52" cy="0.62" r="0.48">
      <stop offset="0%" stop-color="#FDE047" stop-opacity="0.55"/>
      <stop offset="45%" stop-color="#F59E0B" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#2D1508" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDE68A"/>
      <stop offset="50%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#9A3412"/>
    </linearGradient>
  </defs>
  <rect width="360" height="640" fill="url(#bg)"/>
  <rect width="360" height="640" fill="url(#amberGlow)"/>
  <g opacity="0.45">
    <circle cx="64" cy="110" r="18" fill="#FBBF24" opacity="0.24"/>
    <circle cx="290" cy="145" r="24" fill="#F59E0B" opacity="0.2"/>
    <circle cx="128" cy="210" r="12" fill="#FDE68A" opacity="0.3"/>
    <circle cx="242" cy="240" r="16" fill="#FB923C" opacity="0.22"/>
    <circle cx="80" cy="360" r="22" fill="#F59E0B" opacity="0.18"/>
    <circle cx="305" cy="390" r="14" fill="#FDE047" opacity="0.25"/>
  </g>
  <rect x="0" y="510" width="360" height="130" fill="#1C0C05"/>
  <ellipse cx="210" cy="512" rx="74" ry="12" fill="#F59E0B" opacity="0.28"/>
  <path d="M148 395 L272 395 L210 460 Z" fill="url(#liquid)" stroke="#FDE68A" stroke-width="2" opacity="0.92"/>
  <line x1="210" y1="460" x2="210" y2="510" stroke="#FDE68A" stroke-width="3.5" opacity="0.88"/>
  <ellipse cx="210" cy="511" rx="28" ry="5" fill="#FDE68A" opacity="0.8"/>
  <circle cx="195" cy="415" r="4" fill="#FEF3C7" opacity="0.8"/>
  <circle cx="222" cy="426" r="2.8" fill="#FEF3C7" opacity="0.7"/>
  <line x1="226" y1="364" x2="196" y2="435" stroke="#FEF08A" stroke-width="2.5" opacity="0.85"/>
  <g fill="#FEF08A">
    <circle cx="110" cy="445" r="1.8"/><circle cx="285" cy="458" r="2"/>
    <circle cx="152" cy="348" r="1.5"/><circle cx="264" cy="336" r="1.8"/>
  </g>
</svg>
`);

const WORLD_CUP_ART = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#071330"/>
      <stop offset="48%" stop-color="#0F2D5C"/>
      <stop offset="72%" stop-color="#0A4F3C"/>
      <stop offset="100%" stop-color="#062B22"/>
    </linearGradient>
    <radialGradient id="spotL" cx="0.2" cy="0.18" r="0.55">
      <stop offset="0%" stop-color="#BAE6FD" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="#0F2D5C" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="spotR" cx="0.8" cy="0.18" r="0.55">
      <stop offset="0%" stop-color="#7DD3FC" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#0F2D5C" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="360" height="640" fill="url(#sky)"/>
  <rect width="360" height="640" fill="url(#spotL)"/>
  <rect width="360" height="640" fill="url(#spotR)"/>
  <path d="M0 370 Q180 315 360 370 L360 440 L0 440 Z" fill="#0B2246" stroke="#38BDF8" stroke-opacity="0.35" stroke-width="2"/>
  <path d="M-20 640 L85 430 L275 430 L380 640 Z" fill="#0D6E48"/>
  <path d="M55 640 L125 430 M180 640 L180 430 M305 640 L235 430" stroke="#34D399" stroke-opacity="0.32" stroke-width="2"/>
  <ellipse cx="180" cy="518" rx="46" ry="18" fill="none" stroke="#E2E8F0" stroke-opacity="0.55" stroke-width="2"/>
  <circle cx="72" cy="115" r="24" fill="none" stroke="#FDE047" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="3 5"/>
  <circle cx="282" cy="105" r="28" fill="none" stroke="#38BDF8" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="3 5"/>
  <g fill="#FDE047" opacity="0.85">
    <circle cx="72" cy="115" r="4"/><circle cx="282" cy="105" r="4"/>
    <circle cx="180" cy="76" r="2"/><circle cx="128" cy="145" r="1.8"/><circle cx="230" cy="150" r="1.8"/>
  </g>
</svg>
`);

const SUPERMAN_ART = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1E1B4B"/>
      <stop offset="40%" stop-color="#7C2D12"/>
      <stop offset="72%" stop-color="#EA580C"/>
      <stop offset="100%" stop-color="#27120B"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.65" cy="0.56" r="0.36">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="45%" stop-color="#F97316" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#7C2D12" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="360" height="640" fill="url(#sky)"/>
  <rect width="360" height="640" fill="url(#sun)"/>
  <circle cx="235" cy="360" r="44" fill="#FEF08A" opacity="0.9"/>
  <path d="M0 500 L110 430 L190 475 L275 435 L360 490 L360 640 L0 640 Z" fill="#2A120A"/>
  <path d="M0 540 L145 470 L205 520 L360 555 L360 640 L0 640 Z" fill="#140805"/>
  <path d="M126 365 L146 365 L154 455 L118 455 Z" fill="#18181B"/>
  <circle cx="136" cy="348" r="12" fill="#18181B"/>
  <path d="M124 368 Q75 415 58 475 L124 445 Z" fill="#DC2626" opacity="0.88"/>
</svg>
`);

const PIANIST_ART = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1A0B2E"/>
      <stop offset="42%" stop-color="#6B21A8"/>
      <stop offset="72%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#1E0B24"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.5" cy="0.56" r="0.45">
      <stop offset="0%" stop-color="#FEF3C7" stop-opacity="0.72"/>
      <stop offset="60%" stop-color="#F472B6" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#1A0B2E" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="360" height="640" fill="url(#sky)"/>
  <rect width="360" height="640" fill="url(#halo)"/>
  <rect x="0" y="485" width="360" height="155" fill="#14071E"/>
  <path d="M72 485 L125 395 L238 430 L275 485 Z" fill="#090311"/>
  <path d="M125 395 L252 340 L262 346 L140 402 Z" fill="#1F0B36"/>
  <rect x="78" y="458" width="165" height="12" rx="2" fill="#F8FAFC" opacity="0.92"/>
  <g fill="#090311">
    <rect x="88" y="458" width="5" height="7"/><rect x="102" y="458" width="5" height="7"/>
    <rect x="122" y="458" width="5" height="7"/><rect x="136" y="458" width="5" height="7"/>
    <rect x="150" y="458" width="5" height="7"/><rect x="170" y="458" width="5" height="7"/>
    <rect x="184" y="458" width="5" height="7"/><rect x="204" y="458" width="5" height="7"/>
    <rect x="218" y="458" width="5" height="7"/>
  </g>
  <g fill="#FEF08A" opacity="0.82">
    <circle cx="96" cy="215" r="2"/><circle cx="242" cy="185" r="2.2"/>
    <circle cx="182" cy="135" r="1.6"/><circle cx="295" cy="260" r="1.8"/>
  </g>
</svg>
`);

export const STAGE_BACKDROP_IMAGES: Record<string, string> = {
  royal: DEFAULT_SKY_ART,
  world_cup: WORLD_CUP_ART,
  olympic_games: olympicGamesImg,
  mysterious: mysteriousImg,
  harmony: harmonyImg,
  twilight: twilightImg,
  pub: PUB_BAR_ART,
  sing: singImg,
  date: dateImg,
  superman: SUPERMAN_ART,
  pianist: PIANIST_ART,
};

export const STAGE_BACKDROP_THUMBS: Record<string, string> = {
  royal: DEFAULT_SKY_ART,
  world_cup: WORLD_CUP_ART,
  olympic_games: olympicGamesThumb,
  mysterious: mysteriousThumb,
  harmony: harmonyThumb,
  twilight: twilightThumb,
  pub: PUB_BAR_ART,
  sing: singThumb,
  date: dateThumb,
  superman: SUPERMAN_ART,
  pianist: PIANIST_ART,
};

let stageImagesPreloaded = false;

export function preloadStageBackdropImages(): void {
  if (stageImagesPreloaded || typeof window === 'undefined') return;
  stageImagesPreloaded = true;
  const urls = [
    olympicGamesThumb,
    mysteriousThumb,
    harmonyThumb,
    twilightThumb,
    singThumb,
    dateThumb,
    olympicGamesImg,
    mysteriousImg,
    harmonyImg,
    twilightImg,
    singImg,
    dateImg,
  ];
  for (const src of urls) {
    const img = new window.Image();
    img.decoding = 'async';
    img.src = src;
  }
}
