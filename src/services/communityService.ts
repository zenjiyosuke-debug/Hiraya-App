import { off, onValue, ref as rtdbRef } from 'firebase/database';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OWNER_MEMBER, ROLE_HOLDERS, ROLE_ORDER } from '../data/defaultFamily';
import {
  db,
  getRtdbInstance,
  handleFirestoreError,
  isFirebaseClientConfigured,
  OperationType,
} from '../firebase';
import { syncFollowToServer } from './discoveryService';
import {
  COMMUNITY_ROLE_PRIORITY,
  type AccountStatus,
  type Announcement,
  type AnnouncementCategory,
  type CommunityRole,
  type Conversation,
  type ConversationParticipantProfile,
  type DirectMessage,
  type GroupMessage,
  type LeadershipRosterEntry,
  type MediaComment,
  type MediaPost,
  type MediaReactionKey,
  type MemberDirectoryProfile,
  type ModerationReport,
  type NotificationItem,
  type NotificationPrefs,
  type NotificationType,
  type ReportStatus,
  type ReportTargetType,
  type ShowcaseFamilyRole,
  type SocialLinks,
  type UserAccount,
} from '../types/community';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  getCurrentAuthMeta,
  mapUserDocToAccount,
  normalizeBigoIdKey,
  normalizeUsernameKey,
  validateBigoIdFormat,
  validateUsernameFormat,
} from './authService';

function toTs(val: unknown): Timestamp | null {
  return val instanceof Timestamp ? val : null;
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code) : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message) : '';
  return (
    code === 'permission-denied' ||
    code.endsWith('/permission-denied') ||
    msg.toLowerCase().includes('missing or insufficient permissions')
  );
}

function sanitizeProfileImageField(raw: string, maxLen: number): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) {
    return trimmed.length <= maxLen ? trimmed : '';
  }
  if (trimmed.startsWith('data:image/') && trimmed.length >= 22) {
    return trimmed.length <= maxLen ? trimmed : '';
  }
  return '';
}

export function isAdminAccount(account: UserAccount | null | undefined): boolean {
  if (!account) return false;
  if (
    account.accountStatus === 'approved' &&
    (account.familyRole === 'Owner' ||
      account.familyRole === 'Head Founder' ||
      account.familyRole === 'Founder' ||
      account.familyRole === 'Manager')
  ) {
    return true;
  }
  const current = getCurrentAuthMeta();
  return Boolean(
    current?.emailVerified &&
      current.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
  );
}

export function sortMembersByRolePriority<
  T extends { familyRole: CommunityRole; displayName: string },
>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const pDiff =
      (COMMUNITY_ROLE_PRIORITY[a.familyRole] ?? 99) -
      (COMMUNITY_ROLE_PRIORITY[b.familyRole] ?? 99);
    if (pDiff !== 0) return pDiff;
    return a.displayName.localeCompare(b.displayName);
  });
}

function mapDirectoryDoc(
  uid: string,
  data: Record<string, unknown>
): MemberDirectoryProfile {
  return {
    uid,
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
    isOnline: Boolean(data.isOnline),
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
    createdAt: toTs(data.createdAt),
    updatedAt: toTs(data.updatedAt),
    lastActive: toTs(data.lastActive),
  };
}

// -----------------------------------------------------------------------------
// Member Directory Subscriptions (Firestore + Optional Realtime Database Presence)
// -----------------------------------------------------------------------------
export function subscribeApprovedMembers(
  onData: (members: MemberDirectoryProfile[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }

  let latestMembers: MemberDirectoryProfile[] = [];
  const rtdbPresence = new Map<
    string,
    { isOnline: boolean; lastActiveMs: number | null }
  >();

  const emitMerged = () => {
    const merged = latestMembers.map((member) => {
      const rtdbEntry = rtdbPresence.get(member.uid);
      if (!rtdbEntry) return member;
      return {
        ...member,
        isOnline: rtdbEntry.isOnline,
        lastActive:
          rtdbEntry.lastActiveMs !== null
            ? Timestamp.fromMillis(rtdbEntry.lastActiveMs)
            : member.lastActive,
      };
    });
    onData(sortMembersByRolePriority(merged));
  };

  const q = query(
    collection(db, 'memberDirectory'),
    where('accountStatus', '==', 'approved'),
    limit(300)
  );

  const unsubFirestore = onSnapshot(
    q,
    (snap) => {
      latestMembers = snap.docs.map((d) => mapDirectoryDoc(d.id, d.data()));
      emitMerged();
    },
    (err) => {
      if (onError) onError(err);
    }
  );

  let unsubRtdb: (() => void) | null = null;
  const rtdb = getRtdbInstance();
  if (rtdb) {
    try {
      const presRef = rtdbRef(rtdb, 'presence');
      const listener = onValue(
        presRef,
        (snap) => {
          rtdbPresence.clear();
          const val = snap.val() as Record<
            string,
            { isOnline?: boolean; lastActive?: number }
          > | null;
          if (val) {
            for (const [uid, entry] of Object.entries(val)) {
              rtdbPresence.set(uid, {
                isOnline: Boolean(entry?.isOnline),
                lastActiveMs:
                  typeof entry?.lastActive === 'number' ? entry.lastActive : null,
              });
            }
          }
          if (latestMembers.length > 0) {
            emitMerged();
          }
        },
        () => {}
      );
      unsubRtdb = () => off(presRef, 'value', listener);
    } catch {
      // RTDB optional
    }
  }

  return () => {
    unsubFirestore();
    unsubRtdb?.();
  };
}

export function subscribeAllUsersForAdmin(
  onData: (users: UserAccount[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'users'),
    orderBy('createdAt', 'desc'),
    limit(300)
  );

  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapUserDocToAccount(d.id, d.data())));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

// -----------------------------------------------------------------------------
// Own Profile Update (Never modifies role, status, mute, or User ID)
// -----------------------------------------------------------------------------
export interface OwnProfileUpdateInput {
  displayName: string;
  username: string;
  bio: string;
  profilePicture: string;
  coverPhoto: string;
  socialLinks: SocialLinks;
  notificationPrefs: NotificationPrefs;
  country?: string;
  city?: string;
  familyName?: string;
  gender?: string;
  age?: number | null;
  height?: string;
  weight?: string;
  hobbies?: string[];
  privacyPrefs?: {
    showOnlineStatus: boolean;
    allowDmsFromEveryone: boolean;
    showGiftsReceived: boolean;
  };
}

export async function updateOwnMemberProfile(
  uid: string,
  input: OwnProfileUpdateInput
): Promise<void> {
  const displayName = input.displayName.trim();
  const username = input.username.trim();
  const usernameLower = normalizeUsernameKey(username);
  const bio = input.bio.trim().slice(0, 500);

  if (displayName.length < 2 || displayName.length > 60) {
    throw new Error('Display Name must be between 2 and 60 characters.');
  }

  const usernameErr = validateUsernameFormat(username);
  if (usernameErr) throw new Error(usernameErr);

  const cleanSocials: SocialLinks = {};
  if (input.socialLinks.facebook?.trim()) {
    cleanSocials.facebook = input.socialLinks.facebook.trim().slice(0, 200);
  }
  if (input.socialLinks.tiktok?.trim()) {
    cleanSocials.tiktok = input.socialLinks.tiktok.trim().slice(0, 200);
  }
  if (input.socialLinks.instagram?.trim()) {
    cleanSocials.instagram = input.socialLinks.instagram.trim().slice(0, 200);
  }
  if (input.socialLinks.bigo?.trim()) {
    cleanSocials.bigo = input.socialLinks.bigo.trim().slice(0, 200);
  }

  const userRef = doc(db, 'users', uid);
  const dirRef = doc(db, 'memberDirectory', uid);
  const [currentSnap, dirSnap] = await Promise.all([
    getDoc(userRef),
    getDoc(dirRef).catch(() => null),
  ]);
  if (!currentSnap.exists()) {
    throw new Error('Member profile not found.');
  }
  const currentData = currentSnap.data();
  const oldUsernameLower = String(currentData.usernameLower || '');

  let shouldDeleteOldUsername = false;
  if (usernameLower !== oldUsernameLower) {
    const [newUsernameSnap, oldUsernameSnap] = await Promise.all([
      getDoc(doc(db, 'usernames', usernameLower)),
      oldUsernameLower
        ? getDoc(doc(db, 'usernames', oldUsernameLower)).catch(() => null)
        : Promise.resolve(null),
    ]);
    if (newUsernameSnap.exists()) {
      throw new Error(`Username "@${username}" is already taken.`);
    }
    shouldDeleteOldUsername = Boolean(
      oldUsernameSnap?.exists() && oldUsernameSnap.data()?.uid === uid
    );
  }

  const profilePicture = sanitizeProfileImageField(input.profilePicture, 65536);
  const coverPhoto = sanitizeProfileImageField(input.coverPhoto, 204800);
  const country = (input.country ?? 'Philippines').trim().slice(0, 80);
  const city = (input.city ?? '').trim().slice(0, 80);
  const familyName = (input.familyName ?? '').trim().slice(0, 40);
  const gender = (input.gender ?? '').trim().slice(0, 32);
  const rawAge = input.age;
  const age =
    typeof rawAge === 'number' && Number.isFinite(rawAge)
      ? Math.max(0, Math.min(120, Math.round(rawAge)))
      : 0;
  const height = (input.height ?? '').trim().slice(0, 32);
  const weight = (input.weight ?? '').trim().slice(0, 32);
  const hobbies = Array.isArray(input.hobbies)
    ? Array.from(
        new Set(
          input.hobbies
            .map((h) => h.trim().slice(0, 40))
            .filter((h) => h.length > 0)
        )
      ).slice(0, 12)
    : [];

  const coreUserPayload: Record<string, unknown> = {
    displayName,
    username,
    usernameLower,
    bio,
    profilePicture,
    coverPhoto,
    socialLinks: cleanSocials,
    notificationPrefs: {
      groupChat: Boolean(input.notificationPrefs.groupChat),
      directMessages: Boolean(input.notificationPrefs.directMessages),
      announcements: Boolean(input.notificationPrefs.announcements),
      pushEnabled: Boolean(input.notificationPrefs.pushEnabled),
    },
    updatedAt: serverTimestamp(),
  };

  if (!Array.isArray(currentData.fcmTokens)) {
    coreUserPayload.fcmTokens = [];
  }
  if (!Array.isArray(currentData.blockedUids)) {
    coreUserPayload.blockedUids = [];
  }

  const coreDirPayload: Record<string, unknown> = {
    displayName,
    username,
    usernameLower,
    bio,
    profilePicture,
    coverPhoto,
    socialLinks: cleanSocials,
    updatedAt: serverTimestamp(),
  };

  const extendedProfileFields: Record<string, unknown> = {
    country,
    city,
    familyName,
    gender,
    age,
    height,
    weight,
    hobbies,
  };

  const userPayload: Record<string, unknown> = {
    ...coreUserPayload,
    ...extendedProfileFields,
  };

  if (input.privacyPrefs) {
    userPayload.privacyPrefs = {
      showOnlineStatus: Boolean(input.privacyPrefs.showOnlineStatus),
      allowDmsFromEveryone: Boolean(input.privacyPrefs.allowDmsFromEveryone),
      showGiftsReceived: Boolean(input.privacyPrefs.showGiftsReceived),
    };
  }

  const dirPayload: Record<string, unknown> = {
    ...coreDirPayload,
    ...extendedProfileFields,
  };

  const dirExists = Boolean(dirSnap?.exists());
  const dirData = dirSnap?.data();

  const commitBatch = async (includeExtended: boolean) => {
    const batch = writeBatch(db);

    if (usernameLower !== oldUsernameLower) {
      if (shouldDeleteOldUsername && oldUsernameLower) {
        batch.delete(doc(db, 'usernames', oldUsernameLower));
      }
      batch.set(doc(db, 'usernames', usernameLower), {
        uid,
        username,
        createdAt: serverTimestamp(),
      });
    }

    batch.update(userRef, includeExtended ? userPayload : coreUserPayload);

    const targetDirFields = includeExtended ? dirPayload : coreDirPayload;
    if (dirExists) {
      const healedDirFields: Record<string, unknown> = { ...targetDirFields };
      if (typeof dirData?.isOnline !== 'boolean') {
        healedDirFields.isOnline = true;
      }
      if (dirData?.bigoId !== currentData.bigoId && currentData.bigoId) {
        healedDirFields.bigoId = currentData.bigoId;
        healedDirFields.bigoIdLower =
          currentData.bigoIdLower || normalizeBigoIdKey(String(currentData.bigoId));
      }
      if (dirData?.familyRole !== currentData.familyRole && currentData.familyRole) {
        healedDirFields.familyRole = currentData.familyRole;
      }
      if (
        dirData?.accountStatus !== currentData.accountStatus &&
        currentData.accountStatus
      ) {
        healedDirFields.accountStatus = currentData.accountStatus;
      }
      if (typeof dirData?.isMuted !== 'boolean') {
        healedDirFields.isMuted = Boolean(currentData.isMuted);
      }
      batch.update(dirRef, healedDirFields);
    } else {
      batch.set(dirRef, {
        uid,
        bigoId: String(currentData.bigoId || ''),
        bigoIdLower: String(
          currentData.bigoIdLower || normalizeBigoIdKey(String(currentData.bigoId || ''))
        ),
        familyRole: currentData.familyRole || 'Member',
        accountStatus: currentData.accountStatus || 'approved',
        isMuted: Boolean(currentData.isMuted),
        isOnline: true,
        createdAt: serverTimestamp(),
        lastActive: serverTimestamp(),
        ...targetDirFields,
      });
    }

    await batch.commit();
  };

  try {
    await commitBatch(true);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        await commitBatch(false);
        return;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.UPDATE, `users/${uid}`);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function syncOwnMemberLocation(
  uid: string,
  cityInput: string,
  countryInput: string
): Promise<void> {
  if (!uid || !isFirebaseClientConfigured()) return;
  const cleanCity = cityInput.trim().slice(0, 80);
  const cleanCountry = (countryInput || 'Philippines').trim().slice(0, 80);
  if (!cleanCity && !cleanCountry) return;

  try {
    const userRef = doc(db, 'users', uid);
    const dirRef = doc(db, 'memberDirectory', uid);
    const [userSnap, dirSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(dirRef).catch(() => null),
    ]);
    if (!userSnap.exists() || !dirSnap?.exists()) return;

    const userData = userSnap.data();
    const dirData = dirSnap.data();
    const currCity = String(userData.city || '').trim();
    const currCountry = String(userData.country || '').trim();
    if (currCity === cleanCity && currCountry === cleanCountry) return;

    const batch = writeBatch(db);
    batch.update(userRef, {
      city: cleanCity,
      country: cleanCountry,
      updatedAt: serverTimestamp(),
      lastActive: serverTimestamp(),
    });
    const dirPatch: Record<string, unknown> = {
      city: cleanCity,
      country: cleanCountry,
      updatedAt: serverTimestamp(),
      lastActive: serverTimestamp(),
    };
    if (typeof dirData?.isOnline !== 'boolean') {
      dirPatch.isOnline = true;
    }
    batch.update(dirRef, dirPatch);
    await batch.commit();
  } catch {
    // Non-fatal location profile sync
  }
}

// -----------------------------------------------------------------------------
// Group Chat (Shared Approved Family Chat)
// -----------------------------------------------------------------------------
export function subscribeGroupMessages(
  limitCount: number,
  onData: (messages: GroupMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'groupMessages'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );

  return onSnapshot(
    q,
    (snap) => {
      const mapped: GroupMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          const isDeleted = Boolean(data.isDeleted);
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderUsername: String(data.senderUsername || 'member'),
            senderDisplayName: String(data.senderDisplayName || 'HIRAYA Member'),
            senderAvatar: String(data.senderAvatar || ''),
            senderRole: String(data.senderRole || 'Member'),
            text: String(data.text || ''),
            imageUrl: isDeleted ? '' : String(data.imageUrl || ''),
            videoUrl: isDeleted ? '' : String(data.videoUrl || ''),
            replyToId: String(data.replyToId || ''),
            replyToSender: String(data.replyToSender || ''),
            replyToText: String(data.replyToText || ''),
            isDeleted,
            createdAt: toTs(data.createdAt),
            updatedAt: toTs(data.updatedAt),
          };
        })
        .reverse();
      onData(mapped);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function sendGroupMessage(params: {
  sender: UserAccount;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  replyTo?: GroupMessage | null;
}): Promise<void> {
  const text = params.text.trim().slice(0, 2000);
  const imageUrl = (params.imageUrl ?? '').trim().slice(0, 262144);
  const videoUrl = (params.videoUrl ?? '').trim().slice(0, 680000);
  if (!text && !imageUrl && !videoUrl) {
    throw new Error('Cannot send an empty message.');
  }

  const replyText = (
    params.replyTo?.text ||
    (params.replyTo?.videoUrl
      ? '[Video]'
      : params.replyTo?.imageUrl
      ? '[Image]'
      : '')
  ).slice(0, 240);

  const payload: Record<string, unknown> = {
    senderUid: params.sender.uid,
    senderUsername: params.sender.username.slice(0, 32),
    senderDisplayName: params.sender.displayName.slice(0, 60),
    senderAvatar: (params.sender.profilePicture || '').slice(0, 65536),
    senderRole: params.sender.familyRole,
    text,
    imageUrl,
    replyToId: (params.replyTo?.id ?? '').slice(0, 128),
    replyToSender: (params.replyTo?.senderDisplayName ?? '').slice(0, 60),
    replyToText: replyText,
    isDeleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (videoUrl) {
    payload.videoUrl = videoUrl;
  }

  try {
    await addDoc(collection(db, 'groupMessages'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'groupMessages');
  }
}

export async function softDeleteGroupMessage(messageId: string): Promise<void> {
  const path = `groupMessages/${messageId}`;
  try {
    await updateDoc(doc(db, 'groupMessages', messageId), {
      isDeleted: true,
      text: '[Message removed]',
      imageUrl: '',
      videoUrl: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Private 1-to-1 Direct Messages (Strictly Participant-Only)
// -----------------------------------------------------------------------------
export function getConversationId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

function toParticipantProfile(
  profile: Pick<
    UserAccount | MemberDirectoryProfile | ConversationParticipantProfile,
    'uid' | 'username' | 'displayName' | 'profilePicture' | 'bigoId' | 'familyRole'
  >
): ConversationParticipantProfile {
  return {
    uid: profile.uid,
    username: profile.username,
    displayName: profile.displayName,
    profilePicture: (profile.profilePicture || '').slice(0, 65536),
    bigoId: profile.bigoId,
    familyRole: profile.familyRole,
  };
}

export function subscribeMyConversations(
  myUid: string,
  onData: (conversations: Conversation[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured() || !myUid) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'conversations'),
    where('participantUids', 'array-contains', myUid),
    limit(60)
  );

  return onSnapshot(
    q,
    (snap) => {
      const mapped: Conversation[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            participantUids: Array.isArray(data.participantUids)
              ? (data.participantUids as string[])
              : [],
            participantProfiles:
              (data.participantProfiles as Record<
                string,
                ConversationParticipantProfile
              >) || {},
            lastMessage: String(data.lastMessage || ''),
            lastSenderUid: String(data.lastSenderUid || ''),
            unreadCounts:
              (data.unreadCounts as Record<string, number>) || {},
            blockedBy: Array.isArray(data.blockedBy)
              ? (data.blockedBy as string[])
              : [],
            createdAt: toTs(data.createdAt),
            updatedAt: toTs(data.updatedAt),
          };
        })
        .sort(
          (a, b) =>
            (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)
        );
      onData(mapped);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeConversationMessages(
  conversationId: string,
  myUid: string,
  onData: (messages: DirectMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured() || !conversationId || !myUid) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    where('participantUids', 'array-contains', myUid),
    limit(250)
  );

  return onSnapshot(
    q,
    (snap) => {
      const mapped: DirectMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          const isDeleted = Boolean(data.isDeleted);
          return {
            id: d.id,
            participantUids: Array.isArray(data.participantUids)
              ? (data.participantUids as string[])
              : [],
            senderUid: String(data.senderUid || ''),
            text: String(data.text || ''),
            imageUrl: isDeleted ? '' : String(data.imageUrl || ''),
            videoUrl: isDeleted ? '' : String(data.videoUrl || ''),
            isDeleted,
            createdAt: toTs(data.createdAt),
            updatedAt: toTs(data.updatedAt),
          };
        })
        .sort(
          (a, b) =>
            (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0)
        );
      onData(mapped);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function ensureConversationExists(
  me: UserAccount,
  other: MemberDirectoryProfile
): Promise<string> {
  if (!me.uid || !other.uid || me.uid === other.uid) {
    throw new Error('Select another HIRAYA member to message.');
  }

  const convId = getConversationId(me.uid, other.uid);
  const convRef = doc(db, 'conversations', convId);

  try {
    const snap = await getDoc(convRef);
    if (!snap.exists()) {
      const participantUids = [me.uid, other.uid].sort();
      await writeBatch(db)
        .set(convRef, {
          participantUids,
          participantProfiles: {
            [me.uid]: toParticipantProfile(me),
            [other.uid]: toParticipantProfile(other),
          },
          lastMessage: '',
          lastSenderUid: '',
          unreadCounts: {
            [me.uid]: 0,
            [other.uid]: 0,
          },
          blockedBy: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
        .commit();
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `conversations/${convId}`
    );
  }

  return convId;
}

export async function sendDirectMessage(params: {
  sender: UserAccount;
  recipient: ConversationParticipantProfile;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
}): Promise<string> {
  const text = params.text.trim().slice(0, 2000);
  const imageUrl = (params.imageUrl ?? '').trim().slice(0, 262144);
  const videoUrl = (params.videoUrl ?? '').trim().slice(0, 680000);
  if (!text && !imageUrl && !videoUrl) {
    throw new Error('Cannot send an empty message.');
  }

  const convId = getConversationId(params.sender.uid, params.recipient.uid);
  const convRef = doc(db, 'conversations', convId);
  const participantUids = [params.sender.uid, params.recipient.uid].sort();
  const summary = (
    text || (videoUrl ? '[Video]' : imageUrl ? '[Photo]' : '')
  ).slice(0, 400);

  const convSnap = await getDoc(convRef);
  const batch = writeBatch(db);

  if (convSnap.exists()) {
    const convData = convSnap.data();
    const blockedBy = Array.isArray(convData.blockedBy)
      ? (convData.blockedBy as string[])
      : [];
    if (blockedBy.length > 0) {
      throw new Error('This conversation is currently blocked.');
    }

    const existingUnread =
      (convData.unreadCounts as Record<string, number> | undefined) ?? {};
    const recipientUnread = Number(existingUnread[params.recipient.uid] ?? 0);

    batch.update(convRef, {
      participantProfiles: {
        [params.sender.uid]: toParticipantProfile(params.sender),
        [params.recipient.uid]: toParticipantProfile(params.recipient),
      },
      lastMessage: summary,
      lastSenderUid: params.sender.uid,
      unreadCounts: {
        ...existingUnread,
        [params.sender.uid]: 0,
        [params.recipient.uid]: recipientUnread + 1,
      },
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(convRef, {
      participantUids,
      participantProfiles: {
        [params.sender.uid]: toParticipantProfile(params.sender),
        [params.recipient.uid]: toParticipantProfile(params.recipient),
      },
      lastMessage: summary,
      lastSenderUid: params.sender.uid,
      unreadCounts: {
        [params.sender.uid]: 0,
        [params.recipient.uid]: 1,
      },
      blockedBy: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const msgRef = doc(collection(db, 'conversations', convId, 'messages'));
  const msgPayload: Record<string, unknown> = {
    participantUids,
    senderUid: params.sender.uid,
    text,
    imageUrl,
    isDeleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (videoUrl) {
    msgPayload.videoUrl = videoUrl;
  }
  batch.set(msgRef, msgPayload);

  const notifRef = doc(collection(db, 'notifications'));
  batch.set(notifRef, {
    recipientUid: params.recipient.uid,
    senderUid: params.sender.uid,
    type: 'direct_message',
    title: `New DM from ${params.sender.displayName}`.slice(0, 140),
    body: (text || (videoUrl ? 'Sent a video' : 'Sent a photo')).slice(0, 400),
    linkSection: 'messages',
    linkTargetId: convId,
    read: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `conversations/${convId}/messages`
    );
  }

  return convId;
}

export async function markConversationRead(
  conversationId: string,
  myUid: string
): Promise<void> {
  if (!conversationId || !myUid || !isFirebaseClientConfigured()) return;
  try {
    const convRef = doc(db, 'conversations', conversationId);
    const snap = await getDoc(convRef);
    if (!snap.exists()) return;
    const unreadCounts =
      (snap.data().unreadCounts as Record<string, number> | undefined) ?? {};
    if ((unreadCounts[myUid] ?? 0) === 0) return;

    await updateDoc(convRef, {
      unreadCounts: {
        ...unreadCounts,
        [myUid]: 0,
      },
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

export async function toggleConversationBlock(
  conversationId: string,
  myUid: string,
  shouldBlock: boolean
): Promise<void> {
  if (!conversationId || !myUid) return;
  const convRef = doc(db, 'conversations', conversationId);
  try {
    const snap = await getDoc(convRef);
    if (!snap.exists()) return;
    const current = Array.isArray(snap.data().blockedBy)
      ? (snap.data().blockedBy as string[])
      : [];
    const nextBlockedBy = shouldBlock
      ? Array.from(new Set([...current, myUid]))
      : current.filter((uid) => uid !== myUid);

    await updateDoc(convRef, {
      blockedBy: nextBlockedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `conversations/${conversationId}`
    );
  }
}

export async function softDeleteDirectMessage(
  conversationId: string,
  messageId: string
): Promise<void> {
  const path = `conversations/${conversationId}/messages/${messageId}`;
  try {
    await updateDoc(
      doc(db, 'conversations', conversationId, 'messages', messageId),
      {
        isDeleted: true,
        text: '[Message removed]',
        imageUrl: '',
        videoUrl: '',
        updatedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Official Announcements
// -----------------------------------------------------------------------------
export function subscribeAnnouncements(
  onData: (items: Announcement[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'announcements'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: Announcement[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            body: String(data.body || ''),
            category: (data.category as AnnouncementCategory) || 'general',
            pinned: Boolean(data.pinned),
            authorUid: String(data.authorUid || ''),
            authorName: String(data.authorName || ''),
            authorRole: String(data.authorRole || ''),
            createdAt: toTs(data.createdAt),
            updatedAt: toTs(data.updatedAt),
          };
        })
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return (
            (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
          );
        });
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createAnnouncement(params: {
  author: UserAccount;
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  notifyUids?: string[];
}): Promise<void> {
  const title = params.title.trim().slice(0, 140);
  const body = params.body.trim().slice(0, 4000);
  if (title.length < 2 || body.length < 2) {
    throw new Error('Title and announcement details are required.');
  }

  const batch = writeBatch(db);
  const annRef = doc(collection(db, 'announcements'));
  batch.set(annRef, {
    title,
    body,
    category: params.category,
    pinned: Boolean(params.pinned),
    authorUid: params.author.uid,
    authorName: params.author.displayName.slice(0, 60),
    authorRole: params.author.familyRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (params.notifyUids && params.notifyUids.length > 0) {
    const recipients = Array.from(
      new Set(params.notifyUids.filter((u) => u && u !== params.author.uid))
    ).slice(0, 180);
    for (const recipientUid of recipients) {
      const notifRef = doc(collection(db, 'notifications'));
      batch.set(notifRef, {
        recipientUid,
        senderUid: params.author.uid,
        type: 'announcement',
        title: `HIRAYA Announcement: ${title}`.slice(0, 140),
        body: body.slice(0, 350),
        linkSection: 'hub',
        linkTargetId: annRef.id,
        read: false,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'announcements');
  }
}

export async function updateAnnouncement(
  id: string,
  updates: {
    title: string;
    body: string;
    category: AnnouncementCategory;
    pinned: boolean;
  }
): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await updateDoc(doc(db, 'announcements', id), {
      title: updates.title.trim().slice(0, 140),
      body: updates.body.trim().slice(0, 4000),
      category: updates.category,
      pinned: Boolean(updates.pinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Notifications
// -----------------------------------------------------------------------------
export function subscribeMyNotifications(
  myUid: string,
  onData: (items: NotificationItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured() || !myUid) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', myUid),
    limit(60)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: NotificationItem[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            recipientUid: String(data.recipientUid || ''),
            senderUid: String(data.senderUid || ''),
            type: (data.type as NotificationType) || 'admin_notice',
            title: String(data.title || ''),
            body: String(data.body || ''),
            linkSection: String(data.linkSection || 'hub'),
            linkTargetId: String(data.linkTargetId || ''),
            read: Boolean(data.read),
            createdAt: toTs(data.createdAt),
          };
        })
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
        );
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!id || !isFirebaseClientConfigured()) return;
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch {
    // Non-fatal
  }
}

export async function markNotificationIdsRead(ids: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(ids)).slice(0, 100);
  if (!isFirebaseClientConfigured() || uniqueIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of uniqueIds) {
      batch.update(doc(db, 'notifications', id), { read: true });
    }
    await batch.commit();
  } catch {
    // Non-fatal
  }
}

export async function markAllNotificationsRead(
  items: NotificationItem[]
): Promise<void> {
  const unread = items.filter((n) => !n.read).slice(0, 100);
  if (unread.length === 0) return;
  await markNotificationIdsRead(unread.map((n) => n.id));
}

export async function deleteAllNotifications(
  items: NotificationItem[]
): Promise<void> {
  const targets = items.slice(0, 100).map((n) => n.id);
  if (!isFirebaseClientConfigured() || targets.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of targets) {
      batch.delete(doc(db, 'notifications', id));
    }
    await batch.commit();
  } catch {
    // Non-fatal
  }
}

export async function createNotificationRecord(params: {
  recipientUid: string;
  senderUid: string;
  type: NotificationType;
  title: string;
  body: string;
  linkSection?: string;
  linkTargetId?: string;
}): Promise<void> {
  if (!isFirebaseClientConfigured()) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientUid: params.recipientUid,
      senderUid: params.senderUid,
      type: params.type,
      title: params.title.slice(0, 140),
      body: params.body.slice(0, 400),
      linkSection: params.linkSection ?? 'hub',
      linkTargetId: params.linkTargetId ?? '',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

// -----------------------------------------------------------------------------
// Moderation Reports
// -----------------------------------------------------------------------------
export function subscribeReportsForAdmin(
  onData: (reports: ModerationReport[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'reports'),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            reporterUid: String(data.reporterUid || ''),
            reporterUsername: String(data.reporterUsername || ''),
            targetUid: String(data.targetUid || ''),
            targetLabel: String(data.targetLabel || ''),
            targetType: (data.targetType as ReportTargetType) || 'member',
            targetId: String(data.targetId || ''),
            reason: String(data.reason || ''),
            status: (data.status as ReportStatus) || 'open',
            adminNote: String(data.adminNote || ''),
            createdAt: toTs(data.createdAt),
            updatedAt: toTs(data.updatedAt),
          };
        })
      );
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function submitModerationReport(params: {
  reporter: UserAccount;
  targetUid: string;
  targetLabel: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
}): Promise<void> {
  const reason = params.reason.trim().slice(0, 1000);
  if (reason.length < 3) {
    throw new Error('Please provide at least a short reason for your report.');
  }

  try {
    await addDoc(collection(db, 'reports'), {
      reporterUid: params.reporter.uid,
      reporterUsername: params.reporter.username.slice(0, 40),
      targetUid: params.targetUid.slice(0, 128),
      targetLabel: params.targetLabel.slice(0, 120),
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 128),
      reason,
      status: 'open',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reports');
  }
}

export async function updateReportStatus(
  reportId: string,
  status: ReportStatus,
  adminNote: string
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNote: adminNote.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Admin Account Governance Actions
// -----------------------------------------------------------------------------
export interface AdminUpdateAccountParams {
  adminUid: string;
  targetUid: string;
  accountStatus?: AccountStatus;
  familyRole?: CommunityRole;
  isMuted?: boolean;
  bigoId?: string;
  clearProfilePicture?: boolean;
  clearCoverPhoto?: boolean;
  notificationTitle?: string;
  notificationBody?: string;
  notificationType?: NotificationType;
}

export async function adminUpdateMemberAccount(
  params: AdminUpdateAccountParams
): Promise<void> {
  const userRef = doc(db, 'users', params.targetUid);
  const dirRef = doc(db, 'memberDirectory', params.targetUid);

  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    throw new Error('Member account not found.');
  }
  const current = snap.data();

  const userUpdates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  const dirUpdates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);

  if (typeof params.bigoId === 'string') {
    const cleanBigoId = params.bigoId.trim();
    const errMsg = validateBigoIdFormat(cleanBigoId);
    if (errMsg) throw new Error(errMsg);
    const newBigoLower = normalizeBigoIdKey(cleanBigoId);
    const oldBigoLower = String(current.bigoIdLower || '');

    if (newBigoLower !== oldBigoLower) {
      const existingBigo = await getDoc(doc(db, 'bigoIds', newBigoLower));
      if (existingBigo.exists()) {
        throw new Error(
          `User ID "${cleanBigoId}" is already assigned to another account.`
        );
      }
      if (oldBigoLower) {
        batch.delete(doc(db, 'bigoIds', oldBigoLower));
      }
      batch.set(doc(db, 'bigoIds', newBigoLower), {
        uid: params.targetUid,
        bigoId: cleanBigoId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    userUpdates.bigoId = cleanBigoId;
    userUpdates.bigoIdLower = newBigoLower;
    dirUpdates.bigoId = cleanBigoId;
    dirUpdates.bigoIdLower = newBigoLower;
  }

  if (params.accountStatus !== undefined) {
    userUpdates.accountStatus = params.accountStatus;
    dirUpdates.accountStatus = params.accountStatus;
  }
  if (params.familyRole !== undefined) {
    userUpdates.familyRole = params.familyRole;
    dirUpdates.familyRole = params.familyRole;
  }
  if (typeof params.isMuted === 'boolean') {
    userUpdates.isMuted = params.isMuted;
    dirUpdates.isMuted = params.isMuted;
  }
  if (params.clearProfilePicture) {
    userUpdates.profilePicture = '';
    dirUpdates.profilePicture = '';
  }
  if (params.clearCoverPhoto) {
    userUpdates.coverPhoto = '';
    dirUpdates.coverPhoto = '';
  }

  batch.update(userRef, userUpdates);
  batch.update(dirRef, dirUpdates);

  if (params.notificationTitle && params.notificationBody) {
    const notifRef = doc(collection(db, 'notifications'));
    batch.set(notifRef, {
      recipientUid: params.targetUid,
      senderUid: params.adminUid,
      type: params.notificationType ?? 'admin_notice',
      title: params.notificationTitle.slice(0, 140),
      body: params.notificationBody.slice(0, 400),
      linkSection: params.accountStatus === 'approved' ? 'hub' : 'roster',
      linkTargetId: '',
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `users/${params.targetUid}`
    );
  }
}

export async function adminDeleteMemberAccount(
  target: UserAccount
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', target.uid));
  batch.delete(doc(db, 'memberDirectory', target.uid));
  if (target.usernameLower) {
    batch.delete(doc(db, 'usernames', target.usernameLower));
  }
  if (target.bigoIdLower) {
    batch.delete(doc(db, 'bigoIds', target.bigoIdLower));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `users/${target.uid}`
    );
  }
}

// -----------------------------------------------------------------------------
// TNO Media Feed (Posts, Reactions & Comments)
// -----------------------------------------------------------------------------
export function subscribeMediaPosts(
  limitCount: number,
  onData: (posts: MediaPost[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'mediaPosts'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );

  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorUid: String(data.authorUid || ''),
            authorUsername: String(data.authorUsername || ''),
            authorDisplayName: String(data.authorDisplayName || ''),
            authorAvatar: String(data.authorAvatar || ''),
            authorRole: String(data.authorRole || 'Member'),
            caption: String(data.caption || ''),
            imageUrl: String(data.imageUrl || ''),
            videoUrl: String(data.videoUrl || ''),
            reactions:
              (data.reactions as Record<string, MediaReactionKey>) || {},
            commentCount: Number(data.commentCount ?? 0),
            createdAt: toTs(data.createdAt),
            updatedAt: toTs(data.updatedAt),
          };
        })
      );
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createMediaPost(params: {
  author: UserAccount;
  caption: string;
  imageUrl?: string;
  videoUrl?: string;
}): Promise<string> {
  const caption = params.caption.trim().slice(0, 2000);
  const imageUrl = (params.imageUrl ?? '').trim().slice(0, 262144);
  const videoUrl = (params.videoUrl ?? '').trim().slice(0, 680000);
  if (!caption && !imageUrl && !videoUrl) {
    throw new Error('Please write something or attach a photo or video to post.');
  }

  const payload: Record<string, unknown> = {
    authorUid: params.author.uid,
    authorUsername: params.author.username.slice(0, 32),
    authorDisplayName: params.author.displayName.slice(0, 60),
    authorAvatar: (params.author.profilePicture || '').slice(0, 65536),
    authorRole: params.author.familyRole,
    caption,
    imageUrl,
    reactions: {},
    commentCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (videoUrl) {
    payload.videoUrl = videoUrl;
  }

  try {
    const docRef = await addDoc(collection(db, 'mediaPosts'), payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'mediaPosts');
  }
}

export async function updateMediaPostCaption(
  postId: string,
  caption: string
): Promise<void> {
  const path = `mediaPosts/${postId}`;
  try {
    await updateDoc(doc(db, 'mediaPosts', postId), {
      caption: caption.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMediaPost(postId: string): Promise<void> {
  const path = `mediaPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'mediaPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleMediaReaction(
  postId: string,
  myUid: string,
  reaction: MediaReactionKey
): Promise<void> {
  const postRef = doc(db, 'mediaPosts', postId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(postRef);
      if (!snap.exists()) return;
      const existingReactions =
        (snap.data().reactions as Record<string, MediaReactionKey>) || {};
      const nextReactions = { ...existingReactions };
      if (nextReactions[myUid] === reaction) {
        delete nextReactions[myUid];
      } else {
        nextReactions[myUid] = reaction;
      }
      tx.update(postRef, { reactions: nextReactions });
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `mediaPosts/${postId}`
    );
  }
}

export function subscribeMediaComments(
  postId: string,
  onData: (comments: MediaComment[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured() || !postId) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'mediaPosts', postId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(150)
  );

  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            postId: String(data.postId || postId),
            authorUid: String(data.authorUid || ''),
            authorUsername: String(data.authorUsername || ''),
            authorDisplayName: String(data.authorDisplayName || ''),
            authorAvatar: String(data.authorAvatar || ''),
            authorRole: String(data.authorRole || 'Member'),
            text: String(data.text || ''),
            createdAt: toTs(data.createdAt),
          };
        })
      );
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function addMediaComment(params: {
  postId: string;
  author: UserAccount;
  text: string;
}): Promise<void> {
  const text = params.text.trim().slice(0, 800);
  if (!text) {
    throw new Error('Comment cannot be empty.');
  }

  const batch = writeBatch(db);
  const commentRef = doc(collection(db, 'mediaPosts', params.postId, 'comments'));
  const postRef = doc(db, 'mediaPosts', params.postId);

  batch.set(commentRef, {
    postId: params.postId,
    authorUid: params.author.uid,
    authorUsername: params.author.username.slice(0, 32),
    authorDisplayName: params.author.displayName.slice(0, 60),
    authorAvatar: (params.author.profilePicture || '').slice(0, 65536),
    authorRole: params.author.familyRole,
    text,
    createdAt: serverTimestamp(),
  });
  batch.update(postRef, { commentCount: increment(1) });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `mediaPosts/${params.postId}/comments`
    );
  }
}

export async function deleteMediaComment(
  postId: string,
  commentId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'mediaPosts', postId, 'comments', commentId));
  batch.update(doc(db, 'mediaPosts', postId), { commentCount: increment(-1) });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `mediaPosts/${postId}/comments/${commentId}`
    );
  }
}

// -----------------------------------------------------------------------------
// Editable & Expandable Owner / Family Roles Showcase (/leadershipRoster)
// -----------------------------------------------------------------------------
function getDefaultRosterSeedEntries(): Array<{
  id: string;
  name: string;
  role: ShowcaseFamilyRole;
  specialty: string;
  bio: string;
  avatarUrl: string;
  bigoId: string;
  sortOrder: number;
}> {
  const sortedRoles = [...ROLE_HOLDERS].sort((a, b) => {
    const diff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
  return [OWNER_MEMBER, ...sortedRoles].map((m, idx) => ({
    id: m.id,
    name: m.name,
    role: m.role,
    specialty: m.specialty,
    bio: m.bio,
    avatarUrl: m.avatarUrl,
    bigoId: m.bigoId ?? '',
    sortOrder: idx,
  }));
}

export function subscribeLeadershipRoster(
  onData: (entries: LeadershipRosterEntry[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'leadershipRoster'),
    orderBy('sortOrder', 'asc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            name: String(data.name || ''),
            role: (data.role as ShowcaseFamilyRole) || 'Founder',
            specialty: String(data.specialty || ''),
            bio: String(data.bio || ''),
            avatarUrl: String(data.avatarUrl || ''),
            bigoId: String(data.bigoId || ''),
            sortOrder: Number(data.sortOrder ?? 0),
            updatedAt: toTs(data.updatedAt),
          };
        })
      );
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

async function ensureLeadershipSeededIfEmpty(): Promise<void> {
  const existing = await getDocs(
    query(collection(db, 'leadershipRoster'), limit(1))
  );
  if (!existing.empty) return;

  const batch = writeBatch(db);
  for (const entry of getDefaultRosterSeedEntries()) {
    batch.set(doc(db, 'leadershipRoster', entry.id), {
      ...entry,
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export interface SaveLeadershipInput {
  id?: string;
  name: string;
  role: ShowcaseFamilyRole;
  specialty: string;
  bio: string;
  avatarUrl: string;
  bigoId: string;
  sortOrder: number;
}

export async function adminSaveLeadershipMember(
  input: SaveLeadershipInput
): Promise<string> {
  const cleanName = input.name.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Name is required.');
  }

  const rawId = input.id?.trim() || '';
  const entryId =
    rawId && /^[a-zA-Z0-9_-]{1,128}$/.test(rawId)
      ? rawId
      : `leader-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 7)}`;

  const sortOrder = Math.max(
    0,
    Math.min(999, Math.round(Number(input.sortOrder) || 0))
  );

  await ensureLeadershipSeededIfEmpty();

  const cleanLeaderBigoId = input.bigoId.trim().slice(0, 64);
  if (cleanLeaderBigoId && !/^\d+$/.test(cleanLeaderBigoId)) {
    throw new Error('User ID must contain numbers only.');
  }

  const path = `leadershipRoster/${entryId}`;
  try {
    await writeBatch(db)
      .set(doc(db, 'leadershipRoster', entryId), {
        id: entryId,
        name: cleanName,
        role: input.role,
        specialty: input.specialty.trim().slice(0, 120),
        bio: input.bio.trim().slice(0, 600),
        avatarUrl: (
          input.avatarUrl || '/hiraya-emblem.svg'
        ).slice(0, 131072),
        bigoId: cleanLeaderBigoId,
        sortOrder,
        updatedAt: serverTimestamp(),
      })
      .commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
  return entryId;
}

export async function adminDeleteLeadershipMember(
  entryId: string
): Promise<void> {
  await ensureLeadershipSeededIfEmpty();
  const path = `leadershipRoster/${entryId}`;
  try {
    await deleteDoc(doc(db, 'leadershipRoster', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminResetLeadershipRoster(): Promise<void> {
  const existing = await getDocs(collection(db, 'leadershipRoster'));
  const defaultEntries = getDefaultRosterSeedEntries();
  const defaultIds = new Set(defaultEntries.map((e) => e.id));

  const batch = writeBatch(db);
  for (const snapDoc of existing.docs) {
    if (!defaultIds.has(snapDoc.id)) {
      batch.delete(snapDoc.ref);
    }
  }
  for (const entry of defaultEntries) {
    batch.set(doc(db, 'leadershipRoster', entry.id), {
      ...entry,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'leadershipRoster');
  }
}

// -----------------------------------------------------------------------------
// HIRAYA Social Graph (Follows) & Admin Badge Controls
// -----------------------------------------------------------------------------
export interface FollowRelationItem {
  id: string;
  followerUid: string;
  targetUid: string;
  createdAt: Timestamp | null;
}

export function subscribeFollows(
  onData: (follows: FollowRelationItem[]) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'follows'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            followerUid: String(data.followerUid || ''),
            targetUid: String(data.targetUid || ''),
            createdAt: toTs(data.createdAt),
          };
        })
      );
    },
    () => {}
  );
}

export async function toggleFollowUser(
  follower: UserAccount,
  targetUid: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  if (!targetUid || follower.uid === targetUid) {
    throw new Error('You cannot follow your own account.');
  }
  const followId = `${follower.uid}_${targetUid}`;
  const ref = doc(db, 'follows', followId);
  if (currentlyFollowing) {
    await deleteDoc(ref);
    void syncFollowToServer(targetUid, 'unfollow');
    return false;
  }

  const batch = writeBatch(db);
  batch.set(ref, {
    followerUid: follower.uid,
    targetUid,
    createdAt: serverTimestamp(),
  });
  const notifRef = doc(collection(db, 'notifications'));
  batch.set(notifRef, {
    recipientUid: targetUid,
    senderUid: follower.uid,
    type: 'follow',
    title: 'New HIRAYA Follower',
    body: `${follower.displayName} (@${follower.username}) started following you.`,
    linkSection: 'profile',
    linkTargetId: follower.uid,
    read: false,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
  void syncFollowToServer(targetUid, 'follow');
  return true;
}

export async function adminUpdateMemberBadges(
  targetUid: string,
  updates: {
    vipLevel?: number;
    userLevel?: number;
    isVerifiedBadge?: boolean;
    isCreatorBadge?: boolean;
  }
): Promise<void> {
  const userRef = doc(db, 'users', targetUid);
  const dirRef = doc(db, 'memberDirectory', targetUid);
  const clean: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.vipLevel === 'number') {
    clean.vipLevel = Math.max(0, Math.min(99, Math.round(updates.vipLevel)));
  }
  if (typeof updates.userLevel === 'number') {
    clean.userLevel = Math.max(1, Math.min(999, Math.round(updates.userLevel)));
  }
  if (typeof updates.isVerifiedBadge === 'boolean') {
    clean.isVerifiedBadge = updates.isVerifiedBadge;
  }
  if (typeof updates.isCreatorBadge === 'boolean') {
    clean.isCreatorBadge = updates.isCreatorBadge;
  }

  const batch = writeBatch(db);
  batch.update(userRef, clean);
  batch.update(dirRef, clean);
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}
