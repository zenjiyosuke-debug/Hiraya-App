import {
  useState,
  useEffect,
  useRef,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import {
  NO_AUTOFILL_INPUT_PROPS,
  NO_AUTOFILL_TEXT_INPUT_PROPS,
} from '../utils/noAutofillInputProps';
import {
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Save,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  ReportAppeal,
  UserAccount,
  UserWarning,
} from '../types/community';
import {
  changeAccountPassword,
  getCurrentAuthMeta,
  logoutMemberAccount,
  validateUsernameFormat,
} from '../services/authService';
import { updateOwnMemberProfile } from '../services/communityService';
import {
  submitReportAppeal,
  subscribeReportAppeals,
  subscribeUserWarnings,
} from '../services/hirayaEconomyService';
import {
  enableWebPushForUser,
  getPushCapabilityStatus,
} from '../services/pushService';
import {
  uploadCoverPhoto,
  uploadProfilePicture,
} from '../services/storageService';
import { NeonCorners } from './NeonCorners';

export function AccountSettingsSection({
  myAccount,
  onSignedOut,
}: {
  myAccount: UserAccount | null;
  onSignedOut: () => void;
}) {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('Philippines');
  const [city, setCity] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [hobbyDraft, setHobbyDraft] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  const [coverPhoto, setCoverPhoto] = useState('');
  const [facebook, setFacebook] = useState('');
  const [tiktok, setTiktok] = useState('');
  const [instagram, setInstagram] = useState('');
  const [bigoLink, setBigoLink] = useState('');

  const [prefGroupChat, setPrefGroupChat] = useState(true);
  const [prefDMs, setPrefDMs] = useState(true);
  const [prefAnnouncements, setPrefAnnouncements] = useState(true);
  const [prefPush, setPrefPush] = useState(false);

  const [privShowOnline, setPrivShowOnline] = useState(true);
  const [privAllowDms, setPrivAllowDms] = useState(true);
  const [privShowGifts, setPrivShowGifts] = useState(true);

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // Push Capability Info
  const [pushMessage, setPushMessage] = useState<string | null>(null);

  // Warnings, Appeals & Deletion Request
  const [warnings, setWarnings] = useState<UserWarning[]>([]);
  const [appeals, setAppeals] = useState<ReportAppeal[]>([]);
  const [appealSubject, setAppealSubject] = useState('');
  const [appealMessage, setAppealMessage] = useState('');
  const [submittingAppeal, setSubmittingAppeal] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [requestingDelete, setRequestingDelete] = useState(false);

  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!myAccount) return;
    setDisplayName(myAccount.displayName);
    setUsername(myAccount.username);
    setBio(myAccount.bio);
    setCountry(myAccount.country ?? 'Philippines');
    setCity(myAccount.city ?? '');
    setFamilyName(myAccount.familyName ?? '');
    setGender(myAccount.gender ?? '');
    setAge(
      typeof myAccount.age === 'number' && myAccount.age > 0
        ? String(myAccount.age)
        : ''
    );
    setHeight(myAccount.height ?? '');
    setWeight(myAccount.weight ?? '');
    setHobbies(Array.isArray(myAccount.hobbies) ? myAccount.hobbies : []);
    setProfilePicture(myAccount.profilePicture);
    setCoverPhoto(myAccount.coverPhoto);
    setFacebook(myAccount.socialLinks?.facebook ?? '');
    setTiktok(myAccount.socialLinks?.tiktok ?? '');
    setInstagram(myAccount.socialLinks?.instagram ?? '');
    setBigoLink(myAccount.socialLinks?.bigo ?? '');
    setPrefGroupChat(myAccount.notificationPrefs?.groupChat ?? true);
    setPrefDMs(myAccount.notificationPrefs?.directMessages ?? true);
    setPrefAnnouncements(myAccount.notificationPrefs?.announcements ?? true);
    setPrefPush(myAccount.notificationPrefs?.pushEnabled ?? false);
    setPrivShowOnline(myAccount.privacyPrefs?.showOnlineStatus ?? true);
    setPrivAllowDms(myAccount.privacyPrefs?.allowDmsFromEveryone ?? true);
    setPrivShowGifts(myAccount.privacyPrefs?.showGiftsReceived ?? true);

    const unsubW = subscribeUserWarnings(myAccount.uid, false, setWarnings);
    const unsubA = subscribeReportAppeals(myAccount.uid, false, setAppeals);
    return () => {
      unsubW();
      unsubA();
    };
  }, [myAccount]);

  useEffect(() => {
    getPushCapabilityStatus().then((cap) => {
      if (!cap.supported) {
        setPushMessage('This browser does not support desktop notifications.');
      } else if (cap.permission === 'granted') {
        setPushMessage('Browser & Firebase real-time alerts are enabled.');
      }
    });
  }, []);

  if (!myAccount) return null;

  const persistProfileMedia = async (
    nextAvatar: string,
    nextCover: string,
    successLabel: string
  ) => {
    const uErr = validateUsernameFormat(username || myAccount.username);
    if (uErr) {
      setStatusMsg(`${successLabel} Click "Save Profile Changes" to apply.`);
      return;
    }
    const parsedAge = age.trim() ? Number(age.trim()) : 0;
    await updateOwnMemberProfile(myAccount.uid, {
      displayName: (displayName || myAccount.displayName).trim(),
      username: (username || myAccount.username).trim(),
      bio,
      country,
      city,
      familyName,
      gender,
      age: Number.isFinite(parsedAge) ? parsedAge : 0,
      height,
      weight,
      hobbies,
      profilePicture: nextAvatar,
      coverPhoto: nextCover,
      socialLinks: {
        facebook,
        tiktok,
        instagram,
        bigo: bigoLink,
      },
      notificationPrefs: {
        groupChat: prefGroupChat,
        directMessages: prefDMs,
        announcements: prefAnnouncements,
        pushEnabled: prefPush,
      },
      privacyPrefs: {
        showOnlineStatus: privShowOnline,
        allowDmsFromEveryone: privAllowDms,
        showGiftsReceived: privShowGifts,
      },
    });
    setStatusMsg(successLabel);
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const url = await uploadProfilePicture(myAccount.uid, file);
      setProfilePicture(url);
      await persistProfileMedia(url, coverPhoto, 'Profile picture saved!');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to upload profile photo.'
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const url = await uploadCoverPhoto(myAccount.uid, file);
      setCoverPhoto(url);
      await persistProfileMedia(profilePicture, url, 'Cover photo saved!');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to upload cover photo.'
      );
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const uErr = validateUsernameFormat(username);
    if (uErr) {
      setErrorMsg(uErr);
      return;
    }

    setSaving(true);
    try {
      const parsedAge = age.trim() ? Number(age.trim()) : 0;
      await updateOwnMemberProfile(myAccount.uid, {
        displayName,
        username,
        bio,
        country,
        city,
        familyName,
        gender,
        age: Number.isFinite(parsedAge) ? parsedAge : 0,
        height,
        weight,
        hobbies,
        profilePicture,
        coverPhoto,
        socialLinks: {
          facebook,
          tiktok,
          instagram,
          bigo: bigoLink,
        },
        notificationPrefs: {
          groupChat: prefGroupChat,
          directMessages: prefDMs,
          announcements: prefAnnouncements,
          pushEnabled: prefPush,
        },
        privacyPrefs: {
          showOnlineStatus: privShowOnline,
          allowDmsFromEveryone: privAllowDms,
          showGiftsReceived: privShowGifts,
        },
      });
      setStatusMsg('Your HIRAYA profile, privacy & preferences have been updated.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save changes.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setChangingPass(true);
    try {
      await changeAccountPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setStatusMsg('Account password updated securely.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to change password.'
      );
    } finally {
      setChangingPass(false);
    }
  };

  const handleEnablePush = async () => {
    setErrorMsg(null);
    const res = await enableWebPushForUser(myAccount.uid);
    setPushMessage(res.message);
    if (res.enabled) {
      setPrefPush(true);
      setStatusMsg('Browser & in-app notifications enabled.');
    }
  };

  const handleSubmitAppeal = async (e: FormEvent) => {
    e.preventDefault();
    if (!appealSubject.trim() || !appealMessage.trim()) return;
    setSubmittingAppeal(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await submitReportAppeal({
        uid: myAccount.uid,
        username: myAccount.username,
        subject: appealSubject,
        message: appealMessage,
      });
      setAppealSubject('');
      setAppealMessage('');
      setStatusMsg('Your appeal has been submitted to HIRAYA Administrators.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to submit appeal.'
      );
    } finally {
      setSubmittingAppeal(false);
    }
  };

  const handleDeletionRequest = async () => {
    setRequestingDelete(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await submitReportAppeal({
        uid: myAccount.uid,
        username: myAccount.username,
        subject: '[ACCOUNT DELETION REQUEST]',
        message:
          deleteReason.trim() ||
          `User @${myAccount.username} requested permanent account deletion.`,
      });
      setDeleteConfirmOpen(false);
      setDeleteReason('');
      setStatusMsg(
        'Account deletion request logged for HIRAYA Admin review & safe archival.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit deletion request.'
      );
    } finally {
      setRequestingDelete(false);
    }
  };

  const handleLogout = async () => {
    await logoutMemberAccount(myAccount.uid);
    onSignedOut();
  };

  return (
    <section id="account-settings" className="py-5 sm:py-8">
      <div className="max-w-[920px] mx-auto px-3 sm:px-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#7C3AED]">
              <Settings size={13} />
              <span>HIRAYA Account Settings</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold hiraya-brand-gradient-text">
              Profile, Privacy &amp; Safety
            </h1>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2] self-start sm:self-auto cursor-pointer"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#2A091E] border border-[#EF4444]/60 p-3.5 flex items-start gap-2 text-xs text-[#FECACA]">
            <ShieldAlert size={16} className="text-[#EF4444] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl bg-[#0A2216] border border-[#34D399]/50 p-3.5 flex items-start gap-2 text-xs text-[#A7F3D0]">
            <CheckCircle2 size={16} className="text-[#34D399] shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} autoComplete="off" className="space-y-5">
          {/* Avatar & Cover Card */}
          <div className="tno-card-owner-glow p-5 sm:p-6 space-y-5">
            <NeonCorners tone="gold" />
            <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F]">
              Profile Media &amp; Identity
            </h2>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#100626] border border-[#3B1768]">
                <img
                  src={
                    profilePicture || '/hiraya-emblem.svg'
                  }
                  alt="Avatar preview"
                  className="w-16 h-16 rounded-full object-cover border border-[#F4D06F]/50 shrink-0"
                />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#F7F2FF]">
                    Profile Photo
                  </p>
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarRef.current?.click()}
                    className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                  >
                    {uploadingAvatar ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Camera size={11} />
                    )}
                    <span>{uploadingAvatar ? 'Uploading...' : 'Change Photo'}</span>
                  </button>
                  <input
                    ref={avatarRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#100626] border border-[#3B1768]">
                <div className="w-20 h-14 rounded-lg bg-[#1C0B3B] border border-[#F4D06F]/30 overflow-hidden shrink-0">
                  {coverPhoto ? (
                    <img
                      src={coverPhoto}
                      alt="Cover preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#3B1768] to-[#090318]" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#F7F2FF]">
                    Cover Photo
                  </p>
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverRef.current?.click()}
                    className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-[#F4D06F] cursor-pointer"
                  >
                    {uploadingCover ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Camera size={11} />
                    )}
                    <span>{uploadingCover ? 'Uploading...' : 'Upload Cover'}</span>
                  </button>
                  <input
                    ref={coverRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                </div>
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                  Display Name
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_settings_display_name"
                  required
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#F4D06F]/35 text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                  Custom Username
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_settings_username"
                  required
                  maxLength={32}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#F4D06F]/35 text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                />
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#DDD4F0]">
                  <MapPin size={11} className="text-[#F4D06F]" />
                  <span>Country</span>
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_settings_country"
                  maxLength={80}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Philippines"
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                />
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#DDD4F0]">
                  <MapPin size={11} className="text-[#C084FC]" />
                  <span>City / Province</span>
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_settings_city"
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Cavite, Metro Manila, Cebu"
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                />
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#DDD4F0]">
                  <span>Family / Clan Badge (Optional)</span>
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_settings_family"
                  maxLength={40}
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="Leave blank if none (e.g. HIRAYA)"
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                />
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#DDD4F0]">
                  <span>Gender</span>
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                >
                  <option value="">Prefer not to say / Unset</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Transgender">Transgender</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                    Age
                  </label>
                  <input
                    type="number"
                    min={13}
                    max={120}
                    {...NO_AUTOFILL_INPUT_PROPS}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g. 23"
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                    Height
                  </label>
                  <input
                    {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                    name="hiraya_settings_height"
                    maxLength={32}
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    placeholder="e.g. 5'7 / 170cm"
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                    Weight
                  </label>
                  <input
                    {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                    name="hiraya_settings_weight"
                    maxLength={32}
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="e.g. 60 kg"
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#B8A7D9]">
                  <Lock size={11} />
                  <span>Official HIRAYA / Bigo ID (Admin-Managed)</span>
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  readOnly
                  value={myAccount.bigoId}
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#090318] border border-[#3B1768] text-[#F4D06F] font-mono cursor-not-allowed"
                />
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#B8A7D9]">
                  <Lock size={11} />
                  <span>Role &amp; Badges (Admin-Managed)</span>
                </label>
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  readOnly
                  value={`${myAccount.familyRole} · VIP ${myAccount.vipLevel ?? 0} · Lv.${
                    myAccount.userLevel ?? 1
                  }`}
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#090318] border border-[#3B1768] text-[#DDD4F0] cursor-not-allowed"
                />
              </div>
            </div>

            {/* Hobbies Editor */}
            <div className="relative z-10 space-y-2">
              <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                Hobbies &amp; Interests ({hobbies.length}/12)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {hobbies.map((hobby) => (
                  <span
                    key={hobby}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#24104A] border border-[#F4D06F]/45 text-[11px] font-semibold text-[#FFF7D6]"
                  >
                    <span>{hobby}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setHobbies((prev) => prev.filter((item) => item !== hobby))
                      }
                      aria-label={`Remove hobby ${hobby}`}
                      className="text-[#FDA4AF] hover:text-white cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_settings_hobby"
                  maxLength={40}
                  value={hobbyDraft}
                  onChange={(e) => setHobbyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const clean = hobbyDraft.trim().slice(0, 40);
                      if (clean && hobbies.length < 12 && !hobbies.includes(clean)) {
                        setHobbies((prev) => [...prev, clean]);
                        setHobbyDraft('');
                      }
                    }
                  }}
                  placeholder="Add hobby (e.g. Singing, Gaming, Dancing, Travel)"
                  className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = hobbyDraft.trim().slice(0, 40);
                    if (clean && hobbies.length < 12 && !hobbies.includes(clean)) {
                      setHobbies((prev) => [...prev, clean]);
                      setHobbyDraft('');
                    }
                  }}
                  className="tno-btn-gold-outline px-3.5 py-2 rounded-xl text-xs font-bold text-[#F4D06F] cursor-pointer shrink-0"
                >
                  + Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {['Singing', 'Gaming', 'Dancing', 'Music', 'Travel', 'Cooking', 'Fitness', 'Anime'].map(
                  (preset) => {
                    const selected = hobbies.includes(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          if (selected) {
                            setHobbies((prev) => prev.filter((h) => h !== preset));
                          } else if (hobbies.length < 12) {
                            setHobbies((prev) => [...prev, preset]);
                          }
                        }}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer ${
                          selected
                            ? 'bg-[#7C3AED] border-[#F4D06F] text-white'
                            : 'bg-[#100626] border-[#3B1768] text-[#B8A7D9] hover:border-[#C084FC]'
                        }`}
                      >
                        {selected ? '✓ ' : '+ '}
                        {preset}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div className="relative z-10 space-y-1">
              <label className="block text-[11px] font-semibold text-[#DDD4F0]">
                Personal Introduction / Bio
              </label>
              <textarea
                {...NO_AUTOFILL_INPUT_PROPS}
                rows={3}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell HIRAYA followers about your streams and vibe..."
                className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#F4D06F]/35 text-[#F7F2FF] focus:outline-none focus:border-[#F4D06F]"
              />
            </div>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_social_fb"
                maxLength={200}
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                placeholder="Facebook link (optional)"
                className="px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#3B1768] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
              />
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_social_tt"
                maxLength={200}
                value={tiktok}
                onChange={(e) => setTiktok(e.target.value)}
                placeholder="TikTok link or handle (optional)"
                className="px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#3B1768] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
              />
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_social_ig"
                maxLength={200}
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="Instagram link or handle (optional)"
                className="px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#3B1768] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
              />
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_social_bigo"
                maxLength={200}
                value={bigoLink}
                onChange={(e) => setBigoLink(e.target.value)}
                placeholder="Bigo Live profile URL (optional)"
                className="px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#3B1768] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
              />
            </div>
          </div>

          {/* Privacy & Notifications Card */}
          <div className="tno-card-role-frame p-5 sm:p-6 space-y-4">
            <NeonCorners tone="crimson" />
            <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F] flex items-center gap-2">
              <Shield size={15} />
              <span>Privacy &amp; Notification Settings</span>
            </h2>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={privShowOnline}
                  onChange={(e) => setPrivShowOnline(e.target.checked)}
                />
                <span>Show Online Status</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={privAllowDms}
                  onChange={(e) => setPrivAllowDms(e.target.checked)}
                />
                <span>Allow Direct Messages</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={privShowGifts}
                  onChange={(e) => setPrivShowGifts(e.target.checked)}
                />
                <span>Show Gifts on Profile</span>
              </label>
            </div>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefGroupChat}
                  onChange={(e) => setPrefGroupChat(e.target.checked)}
                />
                <span>Group Chat Alerts</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefDMs}
                  onChange={(e) => setPrefDMs(e.target.checked)}
                />
                <span>Private DM Alerts</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#100626] border border-[#3B1768] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefAnnouncements}
                  onChange={(e) => setPrefAnnouncements(e.target.checked)}
                />
                <span>HIRAYA Announcements</span>
              </label>
            </div>

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#100626] border border-[#3B1768]">
              <div className="space-y-0.5 text-xs">
                <p className="font-semibold text-[#F7F2FF] flex items-center gap-1.5">
                  <Bell size={13} className="text-[#F4D06F]" />
                  <span>Browser &amp; Real-Time Alerts</span>
                </p>
                <p className="text-[11px] text-[#B8A7D9]">
                  {pushMessage ||
                    (prefPush
                      ? 'Notifications enabled on this account.'
                      : 'Enable browser notifications for instant gifts, DMs & PK invites.')}
                </p>
              </div>
              <button
                type="button"
                onClick={handleEnablePush}
                className="tno-btn-gold-outline px-4 py-1.5 rounded-full text-xs font-semibold text-[#F4D06F] shrink-0 cursor-pointer"
              >
                Enable Alerts
              </button>
            </div>

            <div className="relative z-10 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="hiraya-btn-gold inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Security / Change Password Card */}
        {getCurrentAuthMeta()?.hasPasswordProvider ? (
          <form
            onSubmit={handlePasswordChange}
            className="tno-card-role-frame p-5 sm:p-6 space-y-4"
          >
            <NeonCorners tone="crimson" />
            <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F] flex items-center gap-2">
              <KeyRound size={15} />
              <span>Change Password</span>
            </h2>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6)"
                className="px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Confirm new password"
                className="px-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF] placeholder-[#9E8EC4] focus:outline-none focus:border-[#F4D06F]"
              />
            </div>

            <div className="relative z-10 flex justify-end">
              <button
                type="submit"
                disabled={changingPass}
                className="tno-btn-gold-outline inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold text-[#F4D06F] cursor-pointer"
              >
                {changingPass && <Loader2 size={13} className="animate-spin" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="tno-card-role-frame p-5 space-y-1.5">
            <NeonCorners tone="crimson" />
            <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F] flex items-center gap-2">
              <KeyRound size={15} />
              <span>Account Security</span>
            </h2>
            <p className="relative z-10 text-xs text-[#DDD4F0]">
              Signed in securely via Google Authentication ({myAccount.email}).
              Password recovery and 2FA are managed directly through your Google
              Account.
            </p>
          </div>
        )}

        {/* Warnings & Appeals Center */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="tno-card-role-frame p-5 space-y-3">
            <NeonCorners tone="crimson" />
            <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F] flex items-center gap-2">
              <AlertTriangle size={15} />
              <span>Account Warnings ({warnings.length})</span>
            </h2>
            <div className="relative z-10 space-y-2 max-h-56 overflow-y-auto pr-1">
              {warnings.length > 0 ? (
                warnings.map((w) => (
                  <div
                    key={w.id}
                    className="p-3 rounded-xl bg-[#100626] border border-[#EF4444]/40 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-[#FCA5A5]">
                        {w.severity.replace('_', ' ')}
                      </span>
                      <span className="text-[10px] text-[#B8A7D9]">
                        {new Date(w.createdAtIso).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[#F7F2FF]">{w.reason}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#34D399]">
                  Clean record! You have zero safety warnings or strikes.
                </p>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSubmitAppeal}
            autoComplete="off"
            className="tno-card-role-frame p-5 space-y-3"
          >
            <NeonCorners tone="gold" />
            <h2 className="relative z-10 text-sm font-bold uppercase tracking-wider text-[#F4D06F] flex items-center gap-2">
              <Send size={15} />
              <span>Submit Moderation Appeal</span>
            </h2>
            <input
              {...NO_AUTOFILL_TEXT_INPUT_PROPS}
              name="hiraya_appeal_subject"
              required
              maxLength={120}
              value={appealSubject}
              onChange={(e) => setAppealSubject(e.target.value)}
              placeholder="Appeal subject (e.g., Review removed post)"
              className="relative z-10 w-full px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
            />
            <textarea
              {...NO_AUTOFILL_INPUT_PROPS}
              rows={2}
              required
              maxLength={1000}
              value={appealMessage}
              onChange={(e) => setAppealMessage(e.target.value)}
              placeholder="Explain context for HIRAYA human moderation review..."
              className="relative z-10 w-full px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#4C1D95] text-[#F7F2FF]"
            />
            <div className="relative z-10 flex items-center justify-between gap-2">
              <button
                type="submit"
                disabled={submittingAppeal}
                className="tno-nav-active inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white cursor-pointer"
              >
                {submittingAppeal && <Loader2 size={12} className="animate-spin" />}
                <span>Submit Appeal</span>
              </button>
              <span className="text-[11px] text-[#B8A7D9] tabular-nums">
                {appeals.length} submitted
              </span>
            </div>

            {appeals.length > 0 && (
              <div className="relative z-10 space-y-1.5 pt-2 border-t border-[#3B1768] max-h-32 overflow-y-auto">
                {appeals.map((a) => (
                  <div
                    key={a.id}
                    className="p-2 rounded-lg bg-[#100626] border border-[#3B1768] text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#F7F2FF] truncate">{a.subject}</strong>
                      <span className="uppercase font-bold text-[#F4D06F]">
                        {a.status}
                      </span>
                    </div>
                    {a.adminResponse && (
                      <p className="text-[#34D399] mt-0.5">
                        Admin: {a.adminResponse}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>

        {/* Account Deletion Request */}
        <div className="rounded-2xl bg-[#1A0826] border border-[#EF4444]/40 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#FCA5A5] flex items-center gap-1.5">
                <Trash2 size={14} />
                <span>Account Deletion Request</span>
              </p>
              <p className="text-xs text-[#DDD4F0]">
                Request safe closure &amp; archival of your HIRAYA account via administrator verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen((v) => !v)}
              className="px-4 py-2 rounded-full bg-[#240B29] border border-[#EF4444]/50 text-xs font-semibold text-[#FCA5A5] hover:bg-[#381036] self-start cursor-pointer"
            >
              {deleteConfirmOpen ? 'Cancel' : 'Request Account Deletion'}
            </button>
          </div>

          {deleteConfirmOpen && (
            <div className="pt-2 border-t border-[#EF4444]/25 space-y-2.5">
              <input
                {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                name="hiraya_delete_reason"
                maxLength={400}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Optional reason for leaving HIRAYA..."
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#0D0520] border border-[#EF4444]/45 text-[#F7F2FF]"
              />
              <button
                type="button"
                disabled={requestingDelete}
                onClick={handleDeletionRequest}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#DC2626] text-xs font-bold text-white cursor-pointer"
              >
                {requestingDelete && <Loader2 size={12} className="animate-spin" />}
                <span>Confirm Deletion Request</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
