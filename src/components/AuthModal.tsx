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
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldAlert,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  checkBigoIdAvailability,
  checkUsernameAvailability,
  loginMemberAccount,
  registerMemberAccount,
  sendPasswordReset,
  signInWithGoogleAccount,
  validateBigoIdFormat,
  validateUsernameFormat,
} from '../services/authService';
import { isFirebaseClientConfigured } from '../firebase';

export type AuthModalTab = 'login' | 'register' | 'forgot';

interface AuthFormContentProps {
  initialTab?: AuthModalTab;
  language?: 'en' | 'tl';
  onSuccess?: () => void;
  showHeader?: boolean;
  onClose?: () => void;
}

export function AuthFormContent({
  initialTab = 'login',
  language = 'en',
  onSuccess,
  showHeader = true,
  onClose,
}: AuthFormContentProps) {
  const [tab, setTab] = useState<AuthModalTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration fields
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bigoId, setBigoId] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [bigoStatus, setBigoStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');

  // Forgot password
  const [resetEmail, setResetEmail] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const firebaseConfigured = isFirebaseClientConfigured();

  const [prevInitialTab, setPrevInitialTab] = useState<AuthModalTab>(initialTab);
  if (prevInitialTab !== initialTab) {
    setPrevInitialTab(initialTab);
    setTab(initialTab);
    setErrorMsg(null);
    setInfoMsg(null);
  }

  // Debounced username uniqueness check
  useEffect(() => {
    if (tab !== 'register' || !username.trim()) {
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
  }, [username, tab]);

  // Debounced Bigo ID uniqueness check
  useEffect(() => {
    if (tab !== 'register' || !bigoId.trim()) {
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
  }, [bigoId, tab]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handlePhotoSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogleAccount();
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Google sign-in failed.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!loginEmail.trim() || !loginPassword) {
      setErrorMsg('Please enter your email address and password.');
      return;
    }
    setLoading(true);
    try {
      await loginMemberAccount(loginEmail, loginPassword);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to sign in.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (displayName.trim().length < 2) {
      setErrorMsg('Display Name is required (at least 2 characters).');
      return;
    }
    const uErr = validateUsernameFormat(username);
    if (uErr) {
      setErrorMsg(uErr);
      return;
    }
    if (usernameStatus === 'taken') {
      setErrorMsg(
        `Username "@${username.trim()}" is already registered. Please choose another.`
      );
      return;
    }
    if (!bigoId.trim()) {
      setErrorMsg('Your Bigo / HIRAYA ID is required to join HIRAYA.');
      return;
    }
    const bErr = validateBigoIdFormat(bigoId);
    if (bErr) {
      setErrorMsg(bErr);
      return;
    }
    if (bigoStatus === 'taken') {
      setErrorMsg(
        `ID "${bigoId.trim()}" is already registered to another HIRAYA account.`
      );
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please verify both fields.');
      return;
    }

    setLoading(true);
    try {
      const result = await registerMemberAccount({
        displayName,
        username,
        bigoId,
        email: regEmail,
        password: regPassword,
        profilePhotoFile: photoFile,
      });
      if (result.requiresEmailConfirmation) {
        setInfoMsg(
          language === 'tl'
            ? 'Nagawa na ang iyong account! I-check ang iyong email inbox para i-confirm ang account bago mag-Sign In.'
            : 'Account created! Please check your email inbox to confirm your email address, then sign in.'
        );
        setTab('login');
        setLoginEmail(regEmail);
      } else {
        onSuccess?.();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Registration failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await sendPasswordReset(resetEmail);
      setInfoMsg(
        'Password reset link sent! Check your inbox and spam folder.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send reset email.'
      );
    } finally {
      setLoading(false);
    }
  };

  const activePillStyle =
    'bg-gradient-to-r from-[#A855F7] via-[#8B5CF6] to-[#6D28D9] border border-[#F5D0FE]/80 text-white shadow-[0_0_20px_rgba(168,85,247,0.62),inset_0_1px_0_rgba(255,255,255,0.42)]';
  const outlineGoldPillStyle =
    'bg-[#100426]/85 border border-[#F4D06F]/80 hover:border-[#FFF7D6] hover:bg-[#1B093B]/90 text-[#FFF7D6] shadow-[0_0_14px_rgba(244,208,111,0.18)]';

  return (
    <div className="space-y-3">
      {showHeader && (
        <div className="relative z-10 flex items-center justify-between gap-3 pb-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#180736] border border-[#E879F9]/60 shadow-[0_0_14px_rgba(217,70,239,0.4)] flex items-center justify-center">
              <Crown size={18} className="text-[#F4D06F]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[9.5px] font-bold uppercase tracking-[0.22em] text-[#DDD3F3]">
                HIRAYA · LIVE · CONNECT · SHINE
              </p>
              <h2
                style={{ fontFamily: 'var(--font-hiraya-serif)' }}
                className="text-lg italic font-black tno-gold-shimmer leading-tight"
              >
                {tab === 'login'
                  ? 'Member Sign In'
                  : tab === 'register'
                  ? 'Create HIRAYA Account'
                  : 'Password Recovery'}
              </h2>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication modal"
              className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full bg-[#160931] border border-[#F4D06F]/35 text-[#C4B5FD] hover:text-[#F4D06F] cursor-pointer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Vertical Stacked Mode Pills matching screenshot (Sign In + Sign Up) */}
      {tab !== 'forgot' && (
        <div className="relative z-10 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`w-full py-2.5 px-5 min-h-[44px] rounded-full text-sm font-bold flex items-center justify-center gap-2.5 transition-transform duration-75 active:scale-[0.98] cursor-pointer ${
              tab === 'login' ? activePillStyle : outlineGoldPillStyle
            }`}
          >
            <LogIn
              size={18}
              className={tab === 'login' ? 'text-white' : 'text-[#F4D06F]'}
              aria-hidden="true"
            />
            <span>Sign In</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('register');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`w-full py-2.5 px-5 min-h-[44px] rounded-full text-sm font-bold flex items-center justify-center gap-2.5 transition-transform duration-75 active:scale-[0.98] cursor-pointer ${
              tab === 'register' ? activePillStyle : outlineGoldPillStyle
            }`}
          >
            <UserPlus
              size={18}
              className={tab === 'register' ? 'text-white' : 'text-[#F4D06F]'}
              aria-hidden="true"
            />
            <span>Sign Up</span>
          </button>

          <div className="flex items-center gap-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#DDD3F3]">
            <span className="flex-1 h-px bg-[#7C3AED]/45" />
            <span>OR</span>
            <span className="flex-1 h-px bg-[#7C3AED]/45" />
          </div>

          <button
            type="button"
            disabled={googleLoading || loading}
            onClick={handleGoogleSignIn}
            className={`w-full py-2.5 px-5 min-h-[44px] rounded-full text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 transition-transform duration-75 active:scale-[0.98] disabled:opacity-60 cursor-pointer ${outlineGoldPillStyle}`}
          >
            {googleLoading ? (
              <Loader2 size={16} className="animate-spin text-[#F4D06F]" aria-hidden="true" />
            ) : (
              <svg
                className="w-[18px] h-[18px] shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
            )}
            <span>
              {googleLoading
                ? 'Connecting Google...'
                : tab === 'register'
                ? 'Sign Up with Google'
                : 'Continue with Google'}
            </span>
          </button>
        </div>
      )}

      {!firebaseConfigured && (
        <div className="relative z-10 rounded-xl bg-[#1E1038] border border-[#F4D06F]/50 p-2.5 space-y-1 text-[11px] text-[#FDE68A]">
          <p className="font-semibold">Firebase Configuration Required</p>
          <p className="text-[10.5px] text-[#DDD3F3]">
            {language === 'tl'
              ? 'Ilagay ang iyong Firebase configuration sa environment variables para gumana ang Firebase Auth (Email + Google) at Cloud Firestore.'
              : 'Configure Firebase in firebase-applet-config.json or VITE_FIREBASE_* environment variables to connect Firebase Auth (Email + Google) and Cloud Firestore.'}
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="relative z-10 rounded-xl bg-[#2B0920] border border-[#FB7185]/70 p-2.5 flex items-start gap-2 text-xs text-[#FECDD3]">
          <ShieldAlert size={14} className="text-[#FB7185] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div className="relative z-10 rounded-xl bg-[#0A2216] border border-[#34D399]/50 p-2.5 flex items-start gap-2 text-xs text-[#A7F3D0]">
          <CheckCircle2 size={14} className="text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* LOGIN FORM */}
      {tab === 'login' && (
        <form onSubmit={handleLoginSubmit} className="relative z-10 space-y-2.5 pt-0.5">
          <div className="relative">
            <Mail
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F472B6] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="Email Address"
              aria-label="Email Address"
              className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#A855F7]/55 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
            />
          </div>

          <div className="relative">
            <Lock
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F4D06F] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Password"
              aria-label="Password"
              className="w-full pl-10 pr-10 py-2.5 min-h-[44px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#A855F7]/55 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#C4B5FD] hover:text-[#F4D06F] cursor-pointer p-1"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
            </button>
          </div>

          <div className="flex justify-end px-1">
            <button
              type="button"
              onClick={() => {
                setResetEmail(loginEmail);
                setTab('forgot');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="text-[11px] font-medium text-[#C4B5FD] hover:text-[#F4D06F] cursor-pointer"
            >
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-2.5 px-5 min-h-[44px] rounded-full bg-gradient-to-r from-[#C026D3] via-[#9333EA] to-[#6D28D9] border border-[#F5D0FE]/80 shadow-[0_0_22px_rgba(192,38,211,0.62),inset_0_1px_0_rgba(255,255,255,0.42)] text-sm font-bold text-white flex items-center justify-center gap-2 transition-transform duration-75 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Mail size={16} className="fill-white text-[#6D28D9]" aria-hidden="true" />
            )}
            <span>{loading ? 'Signing In...' : 'Sign In'}</span>
          </button>
        </form>
      )}

      {/* REGISTRATION FORM */}
      {tab === 'register' && (
        <form
          onSubmit={handleRegisterSubmit}
          autoComplete="off"
          className="relative z-10 space-y-2.5 pt-0.5"
        >
          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#0D0322]/85 border border-[#7C3AED]/50">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-12 h-12 rounded-full bg-[#1A0B3B] border border-[#F4D06F]/55 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer hover:border-[#FFF7D6]"
              aria-label="Upload avatar"
            >
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Profile preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera size={16} className="text-[#F4D06F]" aria-hidden="true" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#F8F5FF]">
                Profile Photo (Optional)
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] font-semibold text-[#F4D06F] hover:underline mt-0.5 cursor-pointer"
              >
                {photoPreview ? 'Change Photo' : 'Upload Avatar'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </div>
          </div>

          <div className="relative">
            <User
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F4D06F] pointer-events-none"
              aria-hidden="true"
            />
            <input
              {...NO_AUTOFILL_TEXT_INPUT_PROPS}
              name="hiraya_reg_display_name"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display Name *"
              aria-label="Display Name"
              className="w-full pl-9 pr-3 py-2.5 min-h-[42px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#A855F7]/50 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_reg_username"
                required
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username * (e.g. queen_miyu)"
                aria-label="Custom Username"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#A855F7]/50 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
              />
              {usernameStatus === 'checking' && (
                <p className="text-[10.5px] text-[#C4B5FD] px-1">Checking...</p>
              )}
              {usernameStatus === 'available' && (
                <p className="text-[10.5px] text-[#34D399] flex items-center gap-1 px-1">
                  <Check size={10} aria-hidden="true" /> Available
                </p>
              )}
              {usernameStatus === 'taken' && (
                <p className="text-[10.5px] text-[#FB7185] px-1">Username already taken</p>
              )}
              {usernameStatus === 'invalid' && (
                <p className="text-[10.5px] text-[#FB7185] px-1">3–32 chars: a-z, 0-9, _ or .</p>
              )}
            </div>

            <div className="space-y-1">
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_reg_bigo_id"
                required
                maxLength={64}
                value={bigoId}
                onChange={(e) => setBigoId(e.target.value)}
                placeholder="HIRAYA / Bigo ID *"
                aria-label="Unique Bigo or HIRAYA ID"
                className="w-full px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#F4D06F]/55 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
              />
              {bigoStatus === 'checking' && (
                <p className="text-[10.5px] text-[#C4B5FD] px-1">Checking...</p>
              )}
              {bigoStatus === 'available' && (
                <p className="text-[10.5px] text-[#34D399] flex items-center gap-1 px-1">
                  <Check size={10} aria-hidden="true" /> Unique ID
                </p>
              )}
              {bigoStatus === 'taken' && (
                <p className="text-[10.5px] text-[#FB7185] px-1">ID already registered</p>
              )}
              {bigoStatus === 'invalid' && (
                <p className="text-[10.5px] text-[#FB7185] px-1">2–64 chars: letters, numbers, . _ -</p>
              )}
            </div>
          </div>

          <div className="relative">
            <Mail
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F472B6] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="email"
              required
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="Email Address *"
              aria-label="Email Address"
              className="w-full pl-9 pr-3 py-2.5 min-h-[42px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#A855F7]/50 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              placeholder="Password (min 6) *"
              aria-label="Password"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#A855F7]/50 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
            />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm Password *"
              aria-label="Confirm Password"
              className="w-full px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#A855F7]/50 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#C4B5FD] px-1">
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="hover:text-[#F4D06F] cursor-pointer"
            >
              {showPassword ? 'Hide passwords' : 'Show passwords'}
            </button>
            <span className="text-[#34D399] font-medium">Instant Activation</span>
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-2.5 px-5 min-h-[44px] rounded-full bg-gradient-to-r from-[#C026D3] via-[#9333EA] to-[#6D28D9] border border-[#F5D0FE]/80 shadow-[0_0_22px_rgba(192,38,211,0.62),inset_0_1px_0_rgba(255,255,255,0.42)] text-sm font-bold text-white flex items-center justify-center gap-2 transition-transform duration-75 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            <span>{loading ? 'Creating Account...' : 'Create HIRAYA Account'}</span>
          </button>
        </form>
      )}

      {/* FORGOT PASSWORD FORM */}
      {tab === 'forgot' && (
        <form onSubmit={handleForgotSubmit} className="relative z-10 space-y-3 pt-1">
          <p className="text-xs text-[#DDD3F3] leading-relaxed">
            Enter your registered HIRAYA account email and we will send a password recovery link.
          </p>
          <div className="relative">
            <KeyRound
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F4D06F] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="Email Address"
              aria-label="Recovery Email Address"
              className="w-full pl-9 pr-3 py-2.5 min-h-[44px] text-xs sm:text-sm rounded-2xl bg-[#0D0322]/85 border border-[#A855F7]/55 text-[#F8F5FF] placeholder-[#B9A9DA] focus:outline-none focus:border-[#F4D06F]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('login')}
              className="flex-1 py-2.5 min-h-[42px] rounded-full border border-[#F4D06F]/60 text-xs font-semibold text-[#FFF7D6] hover:border-[#F4D06F] cursor-pointer"
            >
              Back to Sign In
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 min-h-[42px] rounded-full bg-gradient-to-r from-[#C026D3] via-[#9333EA] to-[#6D28D9] border border-[#F5D0FE]/80 text-xs font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
              <span>Send Reset Link</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: AuthModalTab;
  language?: 'en' | 'tl';
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({
  isOpen,
  initialTab = 'login',
  language = 'en',
  onClose,
  onSuccess,
}: AuthModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="HIRAYA Member Authentication"
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-[400px] rounded-[24px] p-4 sm:p-5 bg-[#12042B]/95 border-[1.5px] border-[#E879F9]/85 shadow-[0_0_32px_rgba(192,38,211,0.45),inset_0_0_22px_rgba(109,40,217,0.3)] my-auto max-h-[92vh] overflow-y-auto">
        <AuthFormContent
          initialTab={initialTab}
          language={language}
          onClose={onClose}
          onSuccess={() => {
            onSuccess?.();
            onClose();
          }}
        />
      </div>
    </div>
  );
}
