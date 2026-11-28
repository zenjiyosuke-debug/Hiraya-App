import {
  useState,
  useEffect,
  useRef,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import { NO_AUTOFILL_TEXT_INPUT_PROPS } from '../utils/noAutofillInputProps';
import {
  Camera,
  Check,
  Crown,
  Download,
  Globe,
  Loader2,
  LogOut,
  ShieldAlert,
  User,
  Zap,
} from 'lucide-react';
import type { Language } from '../data/translations';
import {
  checkBigoIdAvailability,
  checkUsernameAvailability,
  completeMissingMemberProfile,
  logoutMemberAccount,
  validateBigoIdFormat,
  validateUsernameFormat,
} from '../services/authService';
import { AuthFormContent, type AuthModalTab } from './AuthModal';
import { NeonCorners } from './NeonCorners';

interface AuthGateScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  visitCount: number | null;
  canInstall: boolean;
  onInstallClick: () => void;
  initialTab?: AuthModalTab;
}

const LOGIN_HERO_ARTWORK = '/assets/optimized/hiraya-login-hero.webp';

function HirayaCrownBadge() {
  return (
    <div className="w-13 h-13 sm:w-14 sm:h-14 mx-auto rounded-[16px] bg-gradient-to-b from-[#2B0C59]/95 to-[#12042A]/95 border-[1.5px] border-[#F0ABFC]/80 shadow-[0_0_24px_rgba(217,70,239,0.58),inset_0_0_12px_rgba(244,208,111,0.24)] flex items-center justify-center">
      <svg
        width="30"
        height="26"
        viewBox="0 0 36 30"
        fill="none"
        aria-hidden="true"
        className="drop-shadow-[0_0_8px_rgba(244,208,111,0.65)]"
      >
        <path
          d="M4.5 9L11.5 16L18 6L24.5 16L31.5 9L28 22H8L4.5 9Z"
          stroke="#FDE047"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 25.5H27.5"
          stroke="#FDE047"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function AuthGateScreen({
  language,
  onChangeLanguage,
  canInstall,
  onInstallClick,
  initialTab = 'login',
}: AuthGateScreenProps) {
  const isTl = language === 'tl';

  return (
    <div className="min-h-screen bg-[#070215] text-[#F8F5FF] flex flex-col relative overflow-x-hidden">
      {/* Deep Cosmic Royal Violet & Magenta Energy Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden [contain:strict]"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_18%,rgba(147,51,234,0.34),transparent_62%),radial-gradient(ellipse_85%_50%_at_50%_96%,rgba(192,38,211,0.3),transparent_60%),linear-gradient(180deg,#080216_0%,#140533_48%,#090218_100%)]" />
        {/* Bottom Flowing Purple Energy Waves matching screenshot */}
        <svg
          viewBox="0 0 1200 260"
          preserveAspectRatio="none"
          className="absolute bottom-0 inset-x-0 w-full h-36 sm:h-48 opacity-85"
        >
          <defs>
            <linearGradient id="authWaveGlow1" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6D28D9" stopOpacity="0" />
              <stop offset="50%" stopColor="#E879F9" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="authWaveGlow2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#9333EA" stopOpacity="0" />
              <stop offset="50%" stopColor="#A855F7" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#C026D3" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 165 C280 95, 520 225, 840 140 C1020 92, 1120 135, 1200 110 L1200 260 L0 260 Z"
            fill="rgba(109,40,217,0.2)"
            stroke="url(#authWaveGlow1)"
            strokeWidth="2"
          />
          <path
            d="M0 205 C320 155, 620 245, 920 175 C1060 145, 1140 170, 1200 155"
            fill="none"
            stroke="url(#authWaveGlow2)"
            strokeWidth="1.8"
          />
        </svg>
      </div>

      {/* Subtle Floating Top-Right Language & Install Controls */}
      <div className="fixed top-2.5 right-2.5 z-30 flex items-center gap-1.5">
        {canInstall && (
          <button
            type="button"
            onClick={onInstallClick}
            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-full bg-[#150630]/85 border border-[#F4D06F]/55 text-[11px] font-semibold text-[#FFF7D6] hover:border-[#F4D06F] whitespace-nowrap cursor-pointer"
          >
            <Download size={12} aria-hidden="true" />
            <span>Install</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onChangeLanguage(isTl ? 'en' : 'tl')}
          className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-full bg-[#150630]/85 border border-[#A855F7]/55 hover:border-[#F4D06F] text-[11px] font-semibold text-[#F8F5FF] whitespace-nowrap cursor-pointer"
        >
          <Globe size={12} className="text-[#F4D06F]" aria-hidden="true" />
          <span>{isTl ? 'TL' : 'EN'}</span>
        </button>
      </div>

      {/* MOBILE / PORTRAIT VIEW — Exact Match to HIRAYA Login Screenshot */}
      <main className="lg:hidden relative z-10 flex-1 flex flex-col items-center justify-start pb-6">
        {/* Cropped Upper Artwork: Crowned Creator + Neon Hearts + Gift Box (Status bar clipped clean) */}
        <div className="relative w-full max-w-[440px] mx-auto aspect-[853/535] overflow-hidden shrink-0">
          <img
            src={LOGIN_HERO_ARTWORK}
            alt="HIRAYA — Live Connect Shine"
            decoding="async"
            fetchPriority="high"
            className="absolute left-0 top-0 w-full h-auto max-w-none -translate-y-[3.9%] pointer-events-none select-none"
          />
          {/* Subtle Top Vignette & Smooth Cosmic Bottom Dissolve */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_8%_4%,#080216_0%,transparent_28%),radial-gradient(circle_at_92%_4%,#080216_0%,transparent_28%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#090218] via-[#100426]/65 to-transparent"
          />
        </div>

        {/* Overlapping Glowing Crown Icon + HIRAYA Wordmark + Tagline */}
        <div className="relative z-20 -mt-11 px-3 text-center">
          <HirayaCrownBadge />
          <h1
            style={{ fontFamily: 'var(--font-hiraya-serif)' }}
            className="mt-1.5 italic font-black text-[38px] leading-none tracking-[0.04em] tno-gold-shimmer drop-shadow-[0_0_18px_rgba(244,208,111,0.45)]"
          >
            HIRAYA
          </h1>
          <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.34em] text-[#F8F5FF]">
            LIVE · CONNECT · SHINE
          </p>
        </div>

        {/* Glowing Neon-Violet Auth Box */}
        <div className="relative z-20 w-full max-w-[392px] mx-auto px-3.5 mt-3.5">
          <div className="rounded-[24px] p-4 bg-[#12042B]/88 border-[1.5px] border-[#E879F9]/85 shadow-[0_0_30px_rgba(192,38,211,0.45),0_0_12px_rgba(232,121,249,0.35),inset_0_0_22px_rgba(109,40,217,0.28)]">
            <AuthFormContent
              initialTab={initialTab}
              language={language}
              showHeader={false}
            />
          </div>

          {/* Bottom Gold Crown Ornament */}
          <div className="flex items-center justify-center gap-3 pt-4 pb-1">
            <span className="w-16 h-px bg-gradient-to-r from-transparent to-[#F4D06F]/80" />
            <Crown
              size={18}
              className="text-[#F4D06F] fill-[#F4D06F] drop-shadow-[0_0_10px_rgba(244,208,111,0.75)]"
              aria-hidden="true"
            />
            <span className="w-16 h-px bg-gradient-to-l from-transparent to-[#F4D06F]/80" />
          </div>
        </div>
      </main>

      {/* DESKTOP / WIDE SCREEN VIEW — Balanced 2-Column Stage */}
      <main className="hidden lg:flex relative z-10 flex-1 items-center justify-center px-6 py-8">
        <div className="max-w-[1040px] w-full mx-auto grid grid-cols-12 gap-10 items-center">
          {/* Left Column: Cropped HIRAYA Creator Artwork + Crown Brand Lockup */}
          <div className="col-span-6 flex flex-col items-center text-center">
            <div className="relative w-full max-w-[440px] aspect-[853/535] rounded-[28px] overflow-hidden border border-[#E879F9]/60 shadow-[0_0_40px_rgba(168,85,247,0.38)] bg-[#12042B]">
              <img
                src={LOGIN_HERO_ARTWORK}
                alt="HIRAYA — Live Connect Shine"
                decoding="async"
                fetchPriority="high"
                className="absolute left-0 top-0 w-full h-auto max-w-none -translate-y-[3.9%] pointer-events-none select-none"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#090218] via-[#100426]/65 to-transparent"
              />
            </div>

            <div className="-mt-8 relative z-20">
              <HirayaCrownBadge />
              <h1
                style={{ fontFamily: 'var(--font-hiraya-serif)' }}
                className="mt-2 italic font-black text-5xl leading-none tracking-[0.04em] tno-gold-shimmer drop-shadow-[0_0_18px_rgba(244,208,111,0.45)]"
              >
                HIRAYA
              </h1>
              <p className="mt-2 text-xs font-semibold uppercase tracking-[0.36em] text-[#F8F5FF]">
                LIVE · CONNECT · SHINE
              </p>
              <p className="mt-2 text-xs italic text-[#DDD3F3]">
                Your World. Your Stage.
              </p>
            </div>
          </div>

          {/* Right Column: Glowing Neon-Violet Auth Box + Bottom Gold Crown Ornament */}
          <div className="col-span-6 w-full max-w-[400px] mx-auto">
            <div className="rounded-[26px] p-5 bg-[#12042B]/90 border-[1.5px] border-[#E879F9]/85 shadow-[0_0_34px_rgba(192,38,211,0.45),inset_0_0_24px_rgba(109,40,217,0.3)]">
              <AuthFormContent
                initialTab={initialTab}
                language={language}
                showHeader={false}
              />
            </div>

            <div className="flex items-center justify-center gap-3 pt-4">
              <span className="w-20 h-px bg-gradient-to-r from-transparent to-[#F4D06F]/80" />
              <Crown
                size={18}
                className="text-[#F4D06F] fill-[#F4D06F] drop-shadow-[0_0_10px_rgba(244,208,111,0.75)]"
                aria-hidden="true"
              />
              <span className="w-20 h-px bg-gradient-to-l from-transparent to-[#F4D06F]/80" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

interface CompleteProfileGateScreenProps {
  email: string;
  initialDisplayName?: string;
  initialPhotoUrl?: string;
  onSignOut: () => Promise<void>;
}

export function CompleteProfileGateScreen({
  email,
  initialDisplayName = '',
  initialPhotoUrl = '',
  onSignOut,
}: CompleteProfileGateScreenProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [username, setUsername] = useState('');
  const [bigoId, setBigoId] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState(initialPhotoUrl);
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [bigoStatus, setBigoStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!username.trim()) {
      setUsernameStatus('idle');
      return;
    }
    if (validateUsernameFormat(username) !== null) {
      setUsernameStatus('invalid');
      return;
    }
    setUsernameStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        const free = await checkUsernameAvailability(username);
        setUsernameStatus(free ? 'available' : 'taken');
      } catch {
        setUsernameStatus('idle');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [username]);

  useEffect(() => {
    if (!bigoId.trim()) {
      setBigoStatus('idle');
      return;
    }
    if (validateBigoIdFormat(bigoId) !== null) {
      setBigoStatus('invalid');
      return;
    }
    setBigoStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        const free = await checkBigoIdAvailability(bigoId);
        setBigoStatus(free ? 'available' : 'taken');
      } catch {
        setBigoStatus('idle');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [bigoId]);

  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoPreview && photoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (usernameStatus === 'taken') {
      setErrorMsg('That username is already taken.');
      return;
    }
    if (bigoStatus === 'taken') {
      setErrorMsg('That Member ID / Bigo ID is already registered to another account.');
      return;
    }
    setLoading(true);
    try {
      await completeMissingMemberProfile({
        displayName,
        username,
        bigoId,
        profilePhotoFile: photoFile,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not complete profile.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignOutClick = async () => {
    try {
      await onSignOut();
    } catch {
      await logoutMemberAccount();
    }
  };

  return (
    <div className="min-h-screen bg-[#070312] text-[#F8F5FF] flex items-center justify-center p-4">
      <div className="w-full max-w-md tno-card-owner-glow p-6 space-y-4">
        <NeonCorners tone="gold" />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C4B5FD]">
              HIRAYA · Complete Profile
            </p>
            <h1 className="text-xl font-bold tno-gold-shimmer">
              Finish Your HIRAYA Account
            </h1>
            <p className="text-xs text-[#B9A9DA] truncate">{email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOutClick}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-full bg-[#1C0A3D] border border-[#EF4444]/45 text-xs font-semibold text-[#FECACA] cursor-pointer"
          >
            <LogOut size={13} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        {errorMsg && (
          <div className="relative z-10 rounded-xl bg-[#2A0A1E] border border-[#EF4444]/60 p-3 flex items-start gap-2 text-xs text-[#FECACA]">
            <ShieldAlert size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="relative z-10 space-y-3">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#100626] border border-[#3B1E6E]">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-12 h-12 rounded-full bg-[#1A0B3B] border border-[#D4AF37]/50 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer"
              aria-label="Upload profile avatar"
            >
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Avatar preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera size={16} className="text-[#F4D06F]" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="text-xs font-semibold text-[#F4D06F] hover:underline cursor-pointer min-h-[40px]"
            >
              {photoPreview ? 'Change Profile Photo' : 'Add Profile Photo (Optional)'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#DDD3F3]">
              Display Name *
            </label>
            <div className="relative">
              <User
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D4AF37]"
                aria-hidden="true"
              />
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_gate_display_name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your HIRAYA Display Name"
                className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl bg-[#0D0521] border border-[#7C3AED]/45 text-[#F8F5FF]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#DDD3F3]">
              Custom Username *
            </label>
            <input
              {...NO_AUTOFILL_TEXT_INPUT_PROPS}
              name="hiraya_gate_username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. queen_miyu"
              className="w-full px-3 py-2.5 text-xs rounded-xl bg-[#0D0521] border border-[#7C3AED]/45 text-[#F8F5FF]"
            />
            {usernameStatus === 'available' && (
              <p className="text-[11px] text-[#34D399] flex items-center gap-1">
                <Check size={11} aria-hidden="true" /> Available
              </p>
            )}
            {usernameStatus === 'taken' && (
              <p className="text-[11px] text-[#F87171]">Username already taken</p>
            )}
            {usernameStatus === 'invalid' && (
              <p className="text-[11px] text-[#F87171]">
                3–32 chars: a-z, 0-9, _ or .
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#F4D06F]">
              Unique Bigo / HIRAYA ID *
            </label>
            <input
              {...NO_AUTOFILL_TEXT_INPUT_PROPS}
              name="hiraya_gate_bigo_id"
              required
              value={bigoId}
              onChange={(e) => setBigoId(e.target.value)}
              placeholder="e.g. MiyuOfficial"
              className="w-full px-3 py-2.5 text-xs rounded-xl bg-[#0D0521] border border-[#D4AF37]/50 text-[#F8F5FF]"
            />
            {bigoStatus === 'available' && (
              <p className="text-[11px] text-[#34D399] flex items-center gap-1">
                <Check size={11} aria-hidden="true" /> Unique ID available
              </p>
            )}
            {bigoStatus === 'taken' && (
              <p className="text-[11px] text-[#F87171]">
                ID already registered
              </p>
            )}
            {bigoStatus === 'invalid' && (
              <p className="text-[11px] text-[#F87171]">
                2–64 chars: letters, numbers, . _ -
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full tno-nav-active py-2.5 min-h-[44px] rounded-full text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Zap size={14} aria-hidden="true" />
            )}
            <span>Complete &amp; Enter HIRAYA</span>
          </button>
        </form>
      </div>
    </div>
  );
}
