import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  onDisconnect,
  onValue,
  ref as rtdbRef,
  serverTimestamp as rtdbServerTimestamp,
  set as rtdbSet,
} from 'firebase/database';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  getRtdbInstance,
  googleProvider,
  handleFirestoreError,
  isFirebaseClientConfigured,
  OperationType,
} from '../firebase';
import { endAllHostedLiveRoomsForUser } from './liveRoomService';
import type {
  AccountStatus,
  CommunityRole,
  NotificationPrefs,
  SocialLinks,
  UserAccount,
} from '../types/community';
import { uploadProfilePicture } from './storageService';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'markanthonydelmundo20@gmail.com';

export interface TnoAuthUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  photoURL: string | null;
  hasPasswordProvider: boolean;
}

let latestAuthUserSnapshot: TnoAuthUser | null = null;
let rtdbConnectedUnsub: (() => void) | null = null;

export function getCurrentAuthMeta(): TnoAuthUser | null {
  return latestAuthUserSnapshot;
}

function mapFirebaseUser(user: FirebaseUser | null): TnoAuthUser | null {
  if (!user) return null;
  const hasPasswordProvider = user.providerData.some(
    (p) => p.providerId === 'password'
  );
  return {
    uid: user.uid,
    email: user.email ?? null,
    emailVerified: Boolean(user.emailVerified),
    displayName: user.displayName ?? null,
    photoURL: user.photoURL ?? null,
    hasPasswordProvider,
  };
}

export function mapUserDocToAccount(
  uid: string,
  data: Record<string, unknown>
): UserAccount {
  const notifRaw = (data.notificationPrefs || {}) as Partial<NotificationPrefs>;
  const privRaw = (data.privacyPrefs || {}) as Record<string, unknown>;
  return {
    uid,
    email: String(data.email || ''),
    username: String(data.username || ''),
    usernameLower: String(data.usernameLower || ''),
    displayName: String(data.displayName || ''),
    bigoId: String(data.bigoId || ''),
    bigoIdLower: String(data.bigoIdLower || ''),
    profilePicture: String(data.profilePicture || ''),
    coverPhoto: String(data.coverPhoto || ''),
    bio: String(data.bio || ''),
    familyRole: (data.familyRole as CommunityRole) || 'Member',
    accountStatus: (data.accountStatus as AccountStatus) || 'approved',
    isMuted: Boolean(data.isMuted),
    socialLinks: (data.socialLinks as SocialLinks) || {},
    notificationPrefs: {
      groupChat: notifRaw.groupChat ?? true,
      directMessages: notifRaw.directMessages ?? true,
      announcements: notifRaw.announcements ?? true,
      pushEnabled: notifRaw.pushEnabled ?? false,
    },
    fcmTokens: Array.isArray(data.fcmTokens) ? (data.fcmTokens as string[]) : [],
    blockedUids: Array.isArray(data.blockedUids)
      ? (data.blockedUids as string[])
      : [],
    vipLevel: typeof data.vipLevel === 'number' ? data.vipLevel : 0,
    userLevel: typeof data.userLevel === 'number' ? data.userLevel : 1,
    xp: typeof data.xp === 'number' ? data.xp : 0,
    isVerifiedBadge: Boolean(data.isVerifiedBadge),
    isCreatorBadge: Boolean(data.isCreatorBadge),
    country: typeof data.country === 'string' ? data.country : 'Philippines',
    city: typeof data.city === 'string' ? data.city : '',
    familyName: typeof data.familyName === 'string' ? data.familyName : '',
    gender: typeof data.gender === 'string' ? data.gender : '',
    age: typeof data.age === 'number' ? data.age : undefined,
    height: typeof data.height === 'string' ? data.height : '',
    weight: typeof data.weight === 'string' ? data.weight : '',
    hobbies: Array.isArray(data.hobbies)
      ? data.hobbies.filter((h): h is string => typeof h === 'string')
      : [],
    privacyPrefs: {
      showOnlineStatus: privRaw.showOnlineStatus !== false,
      allowDmsFromEveryone: privRaw.allowDmsFromEveryone !== false,
      showGiftsReceived: privRaw.showGiftsReceived !== false,
    },
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
    lastActive: data.lastActive instanceof Timestamp ? data.lastActive : null,
  };
}

export interface RegisterPayload {
  displayName: string;
  username: string;
  bigoId?: string;
  email: string;
  password: string;
  profilePhotoFile?: File | null;
}

export function normalizeUsernameKey(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizeBigoIdKey(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsernameFormat(raw: string): string | null {
  const key = normalizeUsernameKey(raw);
  if (key.length < 3 || key.length > 32) {
    return 'Username must be between 3 and 32 characters.';
  }
  if (!/^[a-z0-9_.]+$/.test(key)) {
    return 'Username may only contain letters, numbers, underscores (_), and periods (.).';
  }
  return null;
}

export function validateBigoIdFormat(raw: string): string | null {
  const trimmed = raw.trim();
  const key = trimmed.toLowerCase();
  if (key.length < 2 || key.length > 64) {
    return 'Bigo ID must be between 2 and 64 characters.';
  }
  if (!/^[a-z0-9_.-]+$/.test(key)) {
    return 'Bigo ID may only contain letters, numbers, dots (.), underscores (_), and hyphens (-).';
  }
  return null;
}

export async function checkUsernameAvailability(
  rawUsername: string
): Promise<boolean> {
  const key = normalizeUsernameKey(rawUsername);
  if (validateUsernameFormat(key) !== null) return false;
  if (!isFirebaseClientConfigured()) return true;

  const snap = await getDoc(doc(db, 'usernames', key));
  return !snap.exists();
}

export async function checkBigoIdAvailability(
  rawBigoId: string
): Promise<boolean> {
  const key = normalizeBigoIdKey(rawBigoId);
  if (validateBigoIdFormat(key) !== null) return false;
  if (!isFirebaseClientConfigured()) return true;

  const snap = await getDoc(doc(db, 'bigoIds', key));
  return !snap.exists();
}

function randomDigits8(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const num = 10000000 + (arr[0] % 90000000);
    return String(num);
  }
  return String(10000000 + Math.floor(Math.random() * 90000000));
}

export async function generateUniqueBigoId(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = randomDigits8();
    try {
      const available = await checkBigoIdAvailability(candidate);
      if (available) return candidate;
    } catch {
      return candidate;
    }
  }
  const fallback = `${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`;
  return fallback;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message: unknown }).message)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'That email address is already registered with a HIRAYA account.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/unauthorized-domain': {
      const host =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'this domain';
      return `Domain "${host}" is not authorized in Firebase Console -> Authentication -> Settings -> Authorized domains.`;
    }
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not yet enabled in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet and retry.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before changing your password.';
    default:
      return msg || 'Authentication error. Please try again.';
  }
}

export async function signInWithGoogleAccount(): Promise<TnoAuthUser | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const mapped = mapFirebaseUser(result.user);
    latestAuthUserSnapshot = mapped;
    await syncBootstrappedAdminIfEligible(mapped);
    return mapped;
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export interface RegisterResult {
  account: UserAccount | null;
  requiresEmailConfirmation: boolean;
}

async function writeAtomicMemberRecords(params: {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  bigoId: string;
  profilePicture: string;
  isBootstrappedAdmin: boolean;
}): Promise<UserAccount> {
  const usernameLower = normalizeUsernameKey(params.username);
  const bigoIdLower = normalizeBigoIdKey(params.bigoId);
  const familyRole: CommunityRole = params.isBootstrappedAdmin
    ? 'Owner'
    : 'Member';
  const accountStatus: AccountStatus = 'approved';

  const batch = writeBatch(db);

  batch.set(doc(db, 'usernames', usernameLower), {
    uid: params.uid,
    username: params.username,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'bigoIds', bigoIdLower), {
    uid: params.uid,
    bigoId: params.bigoId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', params.uid), {
    uid: params.uid,
    email: params.email,
    username: params.username,
    usernameLower,
    displayName: params.displayName,
    bigoId: params.bigoId,
    bigoIdLower,
    profilePicture: params.profilePicture,
    coverPhoto: '',
    bio: '',
    familyRole,
    accountStatus,
    isMuted: false,
    socialLinks: {},
    notificationPrefs: {
      groupChat: true,
      directMessages: true,
      announcements: true,
      pushEnabled: false,
    },
    fcmTokens: [],
    blockedUids: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastActive: serverTimestamp(),
  });

  batch.set(doc(db, 'memberDirectory', params.uid), {
    uid: params.uid,
    username: params.username,
    usernameLower,
    displayName: params.displayName,
    bigoId: params.bigoId,
    bigoIdLower,
    profilePicture: params.profilePicture,
    coverPhoto: '',
    bio: '',
    familyRole,
    accountStatus,
    isMuted: false,
    socialLinks: {},
    isOnline: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastActive: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }

  const createdSnap = await getDoc(doc(db, 'users', params.uid));
  if (!createdSnap.exists()) {
    throw new Error('Unable to save HIRAYA profile. Please try again.');
  }
  return mapUserDocToAccount(params.uid, createdSnap.data());
}

export async function registerMemberAccount(
  payload: RegisterPayload
): Promise<RegisterResult> {
  const displayName = payload.displayName.trim();
  const username = payload.username.trim();
  const usernameLower = normalizeUsernameKey(username);
  const manualBigoId = (payload.bigoId ?? '').trim();
  const bigoId = manualBigoId || (await generateUniqueBigoId());
  const bigoIdLower = normalizeBigoIdKey(bigoId);
  const email = payload.email.trim().toLowerCase();

  if (displayName.length < 2 || displayName.length > 60) {
    throw new Error('Display Name must be between 2 and 60 characters.');
  }

  const usernameError = validateUsernameFormat(username);
  if (usernameError) throw new Error(usernameError);

  const bigoError = validateBigoIdFormat(bigoId);
  if (bigoError) throw new Error(bigoError);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address.');
  }

  if (payload.password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  const [isUsernameFree, isBigoFree] = await Promise.all([
    checkUsernameAvailability(usernameLower),
    manualBigoId ? checkBigoIdAvailability(bigoIdLower) : Promise.resolve(true),
  ]);

  if (!isUsernameFree) {
    throw new Error(
      `The username "@${username}" is already taken. Please choose another username.`
    );
  }
  if (!isBigoFree) {
    throw new Error(
      `The HIRAYA ID "${bigoId}" is already registered to another HIRAYA account.`
    );
  }

  let createdUser: FirebaseUser;
  try {
    const cred = await createUserWithEmailAndPassword(
      auth,
      email,
      payload.password
    );
    createdUser = cred.user;
    await updateProfile(createdUser, { displayName }).catch(() => {});
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }

  let avatarUrl = '';
  if (payload.profilePhotoFile) {
    avatarUrl = await uploadProfilePicture(
      createdUser.uid,
      payload.profilePhotoFile
    ).catch(() => '');
  }

  const isBootstrapped =
    createdUser.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL;

  const account = await writeAtomicMemberRecords({
    uid: createdUser.uid,
    email,
    displayName,
    username,
    bigoId,
    profilePicture: avatarUrl.slice(0, 65536),
    isBootstrappedAdmin: isBootstrapped,
  });

  // Send Firebase email verification link cleanly in background
  sendEmailVerification(createdUser).catch(() => {});
  await updatePresenceStatus(createdUser.uid, true);

  return {
    account,
    requiresEmailConfirmation: false,
  };
}

export async function completeMissingMemberProfile(payload: {
  displayName: string;
  username: string;
  bigoId?: string;
  profilePhotoFile?: File | null;
}): Promise<UserAccount> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Please sign in first to complete your profile.');
  }

  const displayName = payload.displayName.trim();
  const username = payload.username.trim();
  const usernameLower = normalizeUsernameKey(username);
  const manualBigoId = (payload.bigoId ?? '').trim();
  const bigoId = manualBigoId || (await generateUniqueBigoId());
  const bigoIdLower = normalizeBigoIdKey(bigoId);
  const email = user.email.trim().toLowerCase();

  if (displayName.length < 2 || displayName.length > 60) {
    throw new Error('Display Name must be between 2 and 60 characters.');
  }
  const usernameError = validateUsernameFormat(username);
  if (usernameError) throw new Error(usernameError);
  const bigoError = validateBigoIdFormat(bigoId);
  if (bigoError) throw new Error(bigoError);

  const [isUsernameFree, isBigoFree] = await Promise.all([
    checkUsernameAvailability(usernameLower),
    manualBigoId ? checkBigoIdAvailability(bigoIdLower) : Promise.resolve(true),
  ]);
  if (!isUsernameFree) {
    throw new Error(
      `The username "@${username}" is already taken. Please choose another username.`
    );
  }
  if (!isBigoFree) {
    throw new Error(
      `The HIRAYA ID "${bigoId}" is already registered to another HIRAYA account.`
    );
  }

  const rawGooglePhoto = user.photoURL || '';
  let avatarUrl = rawGooglePhoto.length <= 65536 ? rawGooglePhoto : '';
  if (payload.profilePhotoFile) {
    avatarUrl = await uploadProfilePicture(user.uid, payload.profilePhotoFile);
  }

  const isBootstrapped =
    user.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL;

  const account = await writeAtomicMemberRecords({
    uid: user.uid,
    email,
    displayName,
    username,
    bigoId,
    profilePicture: avatarUrl.slice(0, 65536),
    isBootstrappedAdmin: isBootstrapped,
  });

  await updatePresenceStatus(user.uid, true);
  return account;
}

export async function loginMemberAccount(
  email: string,
  password: string
): Promise<TnoAuthUser> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const mapped = mapFirebaseUser(cred.user)!;
    latestAuthUserSnapshot = mapped;
    await syncBootstrappedAdminIfEligible(mapped);
    return mapped;
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function logoutMemberAccount(uid?: string): Promise<void> {
  if (rtdbConnectedUnsub) {
    rtdbConnectedUnsub();
    rtdbConnectedUnsub = null;
  }
  const activeUid = uid || auth.currentUser?.uid;
  if (activeUid) {
    await Promise.allSettled([
      endAllHostedLiveRoomsForUser(activeUid),
      updatePresenceStatus(activeUid, false),
    ]);
  }
  await signOut(auth);
  latestAuthUserSnapshot = null;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to resend your verification email.');
  }
  try {
    await sendEmailVerification(user);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function refreshAuthVerificationState(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  await user.reload();
  const mapped = mapFirebaseUser(auth.currentUser);
  latestAuthUserSnapshot = mapped;
  if (mapped) {
    await syncBootstrappedAdminIfEligible(mapped);
  }
  return Boolean(mapped?.emailVerified);
}

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  const email = user?.email;
  if (!user || !email) {
    throw new Error('No active authenticated account found.');
  }
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }

  try {
    const credential = EmailAuthProvider.credential(email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function syncBootstrappedAdminIfEligible(
  user: TnoAuthUser | null
): Promise<void> {
  if (
    !user ||
    !user.emailVerified ||
    user.email?.toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL
  ) {
    return;
  }

  try {
    const userRef = doc(db, 'users', user.uid);
    const dirRef = doc(db, 'memberDirectory', user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;

    const d = snap.data();
    if (
      d.familyRole === 'Owner' &&
      d.accountStatus === 'approved' &&
      d.isMuted === false
    ) {
      return;
    }

    const batch = writeBatch(db);
    batch.update(userRef, {
      familyRole: 'Owner',
      accountStatus: 'approved',
      isMuted: false,
      updatedAt: serverTimestamp(),
    });
    batch.update(dirRef, {
      familyRole: 'Owner',
      accountStatus: 'approved',
      isMuted: false,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Non-fatal
  }
}

export async function updatePresenceStatus(
  uid: string,
  isOnline: boolean
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;

  // 1. Update Firebase Realtime Database live presence + onDisconnect hook when RTDB URL is configured
  const rtdb = getRtdbInstance();
  if (rtdb) {
    try {
      const userStatusRef = rtdbRef(rtdb, `presence/${uid}`);
      if (isOnline) {
        if (!rtdbConnectedUnsub) {
          const connectedRef = rtdbRef(rtdb, '.info/connected');
          rtdbConnectedUnsub = onValue(connectedRef, (snap) => {
            if (snap.val() === true) {
              onDisconnect(userStatusRef)
                .set({
                  isOnline: false,
                  lastActive: rtdbServerTimestamp(),
                })
                .then(() =>
                  rtdbSet(userStatusRef, {
                    isOnline: true,
                    lastActive: rtdbServerTimestamp(),
                  })
                )
                .catch(() => {});
            }
          });
        } else {
          await rtdbSet(userStatusRef, {
            isOnline: true,
            lastActive: rtdbServerTimestamp(),
          });
        }
      } else {
        await rtdbSet(userStatusRef, {
          isOnline: false,
          lastActive: rtdbServerTimestamp(),
        });
      }
    } catch {
      // Fall through to Firestore presence sync
    }
  }

  // 2. Always sync presence to Firestore memberDirectory so directory works even without RTDB URL
  try {
    const dirRef = doc(db, 'memberDirectory', uid);
    const batch = writeBatch(db);
    batch.update(dirRef, {
      isOnline,
      lastActive: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Presence updates should never disrupt UX
  }
}

export function subscribeAuthUser(
  callback: (user: TnoAuthUser | null) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    latestAuthUserSnapshot = null;
    callback(null);
    return () => {};
  }

  return onAuthStateChanged(auth, (fbUser) => {
    const mapped = mapFirebaseUser(fbUser);
    latestAuthUserSnapshot = mapped;
    if (!mapped && rtdbConnectedUnsub) {
      rtdbConnectedUnsub();
      rtdbConnectedUnsub = null;
    }
    callback(mapped);
  });
}

export function subscribeMyAccount(
  uid: string,
  onData: (account: UserAccount | null) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured() || !uid) {
    onData(null);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapUserDocToAccount(uid, snap.data()));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}
