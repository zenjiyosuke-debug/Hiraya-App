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
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseClientConfigured,
  OperationType,
} from '../firebase';
import type {
  LiveAccessMode,
  LiveRoom,
  LiveRoomMessage,
  LiveRoomSeat,
  LiveRoomType,
  LiveRoomViewer,
  LiveSeatRequest,
  UserAccount,
} from '../types/community';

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

const VALID_ROOM_TYPES = new Set<LiveRoomType>([
  'standard_live',
  'multi_guest',
  'voice',
  'video',
  'game_live',
  'camera',
]);

export function subscribeLiveRooms(
  onData: (rooms: LiveRoom[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'liveRooms'),
    where('isActive', '==', true),
    limit(60)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: LiveRoom[] = snap.docs
        .map((d) => {
          const data = d.data();
          const rawType = String(data.roomType || 'voice') as LiveRoomType;
          const roomType: LiveRoomType = VALID_ROOM_TYPES.has(rawType)
            ? rawType
            : 'voice';
          return {
            id: String(data.id || d.id),
            title: String(data.title || 'HIRAYA Live Stage'),
            roomType,
            hostUid: String(data.hostUid || ''),
            hostName: String(data.hostName || 'HIRAYA Host'),
            hostAvatar: String(data.hostAvatar || ''),
            hostBigoId: String(data.hostBigoId || ''),
            maxSeats: Math.max(0, Math.min(12, Number(data.maxSeats ?? 8))),
            lockedSeats: Array.isArray(data.lockedSeats)
              ? Array.from(
                  new Set(
                    data.lockedSeats
                      .map((n: unknown) => Number(n))
                      .filter((n: number) => Number.isInteger(n) && n >= 0 && n <= 11)
                  )
                )
              : [],
            accessMode: (data.accessMode === 'private'
              ? 'private'
              : 'public') as LiveAccessMode,
            isRestricted: Boolean(data.isRestricted),
            isActive: Boolean(data.isActive),
            coverUrl: typeof data.coverUrl === 'string' ? data.coverUrl : '',
            category: typeof data.category === 'string' ? data.category : 'Just Chatting',
            activeEventTitle:
              typeof data.activeEventTitle === 'string'
                ? data.activeEventTitle
                : '',
            pkBattleId: typeof data.pkBattleId === 'string' ? data.pkBattleId : '',
            diamondScore: Number(data.diamondScore ?? 0),
            heartCount: Math.max(0, Math.round(Number(data.heartCount ?? 0))),
            peakViewers: Math.max(0, Math.round(Number(data.peakViewers ?? 0))),
            adminIds: Array.isArray(data.adminIds)
              ? Array.from(
                  new Set(
                    data.adminIds.filter((id: unknown): id is string => typeof id === 'string')
                  )
                ).slice(0, 20)
              : [],
            hostNetworkStatus:
              data.hostNetworkStatus === 'weak' || data.hostNetworkStatus === 'connecting'
                ? data.hostNetworkStatus
                : 'stable',
            createdAt: toTs(data.createdAt),
            updatedAt: toTs(data.updatedAt),
          };
        })
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
        );
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeLiveRoomSeats(
  roomId: string,
  onData: (seats: LiveRoomSeat[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isFirebaseClientConfigured() || !roomId) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'liveRooms', roomId, 'seats'),
    orderBy('seatIndex', 'asc'),
    limit(12)
  );

  return onSnapshot(
    q,
    (snap) => {
      const seats: LiveRoomSeat[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          roomId: String(data.roomId || roomId),
          seatIndex: Number(data.seatIndex ?? Number(d.id)),
          uid: String(data.uid || ''),
          username: String(data.username || 'member'),
          displayName: String(data.displayName || 'HIRAYA Member'),
          avatarUrl: String(data.avatarUrl || ''),
          bigoId: String(data.bigoId || ''),
          familyRole: String(data.familyRole || 'Member'),
          isCameraOn: Boolean(data.isCameraOn),
          isMicOn: Boolean(data.isMicOn),
          networkStatus:
            data.networkStatus === 'weak' || data.networkStatus === 'connecting'
              ? data.networkStatus
              : 'stable',
          joinedAt: toTs(data.joinedAt),
          updatedAt: toTs(data.updatedAt),
        };
      });
      onData(seats);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeLiveRoomMessages(
  roomId: string,
  onData: (messages: LiveRoomMessage[]) => void
): () => void {
  if (!isFirebaseClientConfigured() || !roomId) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'liveRooms', roomId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped: LiveRoomMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            roomId: String(data.roomId || roomId),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Viewer'),
            senderRole: String(data.senderRole || 'Member'),
            text: String(data.text || ''),
            type: (data.type === 'gift' || data.type === 'system'
              ? data.type
              : 'chat') as 'chat' | 'gift' | 'system',
            giftId: typeof data.giftId === 'string' ? data.giftId : undefined,
            giftName: typeof data.giftName === 'string' ? data.giftName : undefined,
            giftIcon: typeof data.giftIcon === 'string' ? data.giftIcon : undefined,
            giftDiamonds:
              typeof data.giftDiamonds === 'number' ? data.giftDiamonds : undefined,
            giftTxId: typeof data.giftTxId === 'string' ? data.giftTxId : undefined,
            receiverName:
              typeof data.receiverName === 'string' ? data.receiverName : undefined,
            createdAt: toTs(data.createdAt),
          };
        })
        .reverse();
      onData(mapped);
    },
    () => {}
  );
}

export async function sendLiveRoomMessage(params: {
  roomId: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  text: string;
  type?: 'chat' | 'gift' | 'system';
  giftName?: string;
  giftIcon?: string;
  giftDiamonds?: number;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 400);
  if (!cleanText || !params.roomId) return;

  const payload: Record<string, unknown> = {
    roomId: params.roomId,
    senderUid: params.senderUid,
    senderName: params.senderName.slice(0, 60),
    senderRole: params.senderRole.slice(0, 32),
    text: cleanText,
    type: params.type || 'chat',
    createdAt: serverTimestamp(),
  };
  if (params.giftName) payload.giftName = params.giftName.slice(0, 60);
  if (params.giftIcon) payload.giftIcon = params.giftIcon.slice(0, 20);
  if (typeof params.giftDiamonds === 'number') {
    payload.giftDiamonds = params.giftDiamonds;
  }

  await addDoc(collection(db, 'liveRooms', params.roomId, 'messages'), payload);
}

export function subscribeLiveSeatRequests(
  roomId: string,
  onData: (requests: LiveSeatRequest[]) => void
): () => void {
  if (!isFirebaseClientConfigured() || !roomId) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'liveRooms', roomId, 'seatRequests'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: LiveSeatRequest[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            roomId: String(data.roomId || roomId),
            username: String(data.username || ''),
            displayName: String(data.displayName || ''),
            avatarUrl: String(data.avatarUrl || ''),
            bigoId: String(data.bigoId || ''),
            familyRole: String(data.familyRole || 'Member'),
            requestedSeatIndex: Number(data.requestedSeatIndex ?? 0),
            requestMode: (data.requestMode === 'voice' ? 'voice' : 'video') as
              | 'video'
              | 'voice',
            status: (data.status === 'approved' || data.status === 'declined'
              ? data.status
              : 'pending') as 'pending' | 'approved' | 'declined',
            createdAt: toTs(data.createdAt),
          };
        })
        .filter((r) => r.status === 'pending');
      onData(list);
    },
    () => {}
  );
}

export async function requestLiveSeat(
  roomId: string,
  account: UserAccount,
  requestedSeatIndex: number,
  requestMode: 'video' | 'voice' = 'video'
): Promise<void> {
  const reqRef = doc(db, 'liveRooms', roomId, 'seatRequests', account.uid);
  const existing = await getDoc(reqRef).catch(() => null);
  if (existing?.exists() && existing.data()?.status === 'pending') {
    throw new Error('Your guest seat request is already pending Host approval.');
  }

  const rawAvatar = (account.profilePicture || '').trim();
  const safeAvatar =
    rawAvatar.startsWith('https://') || rawAvatar.startsWith('data:image/')
      ? rawAvatar.slice(0, 65536)
      : '';

  const basePayload = {
    uid: account.uid,
    roomId,
    username: account.username.slice(0, 32),
    displayName: (account.displayName || account.username).slice(0, 60),
    avatarUrl: safeAvatar,
    bigoId: (account.bigoId || '').slice(0, 64),
    familyRole: account.familyRole,
    requestedSeatIndex: Math.max(0, Math.min(11, requestedSeatIndex)),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(reqRef, {
      ...basePayload,
      requestMode,
    });
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      await setDoc(reqRef, basePayload);
    } else {
      throw err;
    }
  }
}

export async function respondLiveSeatRequest(params: {
  roomId: string;
  request: LiveSeatRequest;
  approve: boolean;
  enableCamera?: boolean;
}): Promise<number | null> {
  const reqRef = doc(db, 'liveRooms', params.roomId, 'seatRequests', params.request.uid);
  if (!params.approve) {
    await deleteDoc(reqRef).catch(() => {});
    return null;
  }

  const roomSnap = await getDoc(doc(db, 'liveRooms', params.roomId));
  if (!roomSnap.exists() || !roomSnap.data().isActive) {
    throw new Error('This live room is no longer active.');
  }
  const roomData = roomSnap.data();
  const maxSeats = Math.max(0, Math.min(12, Number(roomData.maxSeats ?? 0)));
  const lockedSet = new Set<number>(
    Array.isArray(roomData.lockedSeats)
      ? roomData.lockedSeats.map((n: unknown) => Number(n))
      : []
  );

  const seatsSnap = await getDocs(collection(db, 'liveRooms', params.roomId, 'seats'));
  const occupied = new Set<number>();
  seatsSnap.forEach((d) => {
    occupied.add(Number(d.data().seatIndex ?? Number(d.id)));
  });

  let targetSeat = params.request.requestedSeatIndex;
  if (
    targetSeat < 0 ||
    targetSeat >= maxSeats ||
    occupied.has(targetSeat) ||
    lockedSet.has(targetSeat)
  ) {
    const open = Array.from({ length: maxSeats }, (_, idx) => idx).find(
      (idx) => !occupied.has(idx) && !lockedSet.has(idx)
    );
    if (open === undefined) {
      throw new Error('All unlocked guest seats are currently full.');
    }
    targetSeat = open;
  }

  const rawAvatar = (params.request.avatarUrl || '').trim();
  const safeAvatar =
    rawAvatar.startsWith('https://') || rawAvatar.startsWith('data:image/')
      ? rawAvatar.slice(0, 65536)
      : '';
  const safeUsername =
    (params.request.username || '').trim().slice(0, 32).length >= 2
      ? (params.request.username || '').trim().slice(0, 32)
      : 'member';
  const safeDisplayName =
    (params.request.displayName || '').trim().slice(0, 60) || safeUsername;
  const safeRole =
    (params.request.familyRole || '').trim().slice(0, 32).length >= 2
      ? (params.request.familyRole || '').trim().slice(0, 32)
      : 'Member';

  const shouldEnableCam =
    typeof params.enableCamera === 'boolean'
      ? params.enableCamera && params.request.requestMode !== 'voice'
      : params.request.requestMode !== 'voice';

  const baseSeatPayload = {
    roomId: params.roomId,
    seatIndex: targetSeat,
    uid: params.request.uid,
    username: safeUsername,
    displayName: safeDisplayName,
    avatarUrl: safeAvatar,
    bigoId: (params.request.bigoId || '').slice(0, 64),
    familyRole: safeRole,
    isCameraOn: shouldEnableCam,
    isMicOn: true,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const seatRef = doc(db, 'liveRooms', params.roomId, 'seats', String(targetSeat));
  try {
    await setDoc(seatRef, {
      ...baseSeatPayload,
      networkStatus: 'stable',
    });
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      await setDoc(seatRef, baseSeatPayload);
    } else {
      throw err;
    }
  }
  await deleteDoc(reqRef).catch(() => {});
  return targetSeat;
}

export async function createLiveRoom(
  hostAccount: UserAccount,
  title: string,
  roomType: LiveRoomType,
  isRestricted: boolean,
  maxSeats = 8,
  options?: {
    roomId?: string;
    coverUrl?: string;
    category?: string;
    activeEventTitle?: string;
    accessMode?: LiveAccessMode;
  }
): Promise<string> {
  const cleanTitle = title.trim();
  if (cleanTitle.length < 2 || cleanTitle.length > 100) {
    throw new Error('Room title must be between 2 and 100 characters.');
  }

  const clampedSeats =
    roomType === 'standard_live' || roomType === 'game_live'
      ? Math.max(0, Math.min(4, Math.round(maxSeats)))
      : Math.max(1, Math.min(12, Math.round(maxSeats)));

  const roomId =
    options?.roomId && options.roomId.trim().length >= 6
      ? options.roomId.trim()
      : `hry_${roomType}_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 7)}`;

  const rawHostAvatar = (hostAccount.profilePicture || '').trim();
  const safeHostAvatar =
    rawHostAvatar.startsWith('https://') || rawHostAvatar.startsWith('data:image/')
      ? rawHostAvatar.slice(0, 65536)
      : '';
  const rawCover = (options?.coverUrl || rawHostAvatar).trim();
  const safeCover =
    rawCover.startsWith('https://') || rawCover.startsWith('data:image/')
      ? rawCover.slice(0, 131072)
      : '';
  const safeHostName =
    (hostAccount.displayName || hostAccount.username || 'Host').trim().slice(0, 60) ||
    'Host';
  const accessMode: LiveAccessMode =
    options?.accessMode === 'private' ? 'private' : 'public';

  const baseRoomPayload = {
    id: roomId,
    title: cleanTitle,
    roomType,
    hostUid: hostAccount.uid,
    hostName: safeHostName,
    hostAvatar: safeHostAvatar,
    hostBigoId: (hostAccount.bigoId || '').slice(0, 64),
    maxSeats: clampedSeats,
    isRestricted: Boolean(isRestricted),
    isActive: true,
    coverUrl: safeCover,
    category: (options?.category || 'Just Chatting').slice(0, 64),
    activeEventTitle: (options?.activeEventTitle || '').slice(0, 120),
    pkBattleId: '',
    diamondScore: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `liveRooms/${roomId}`;
  try {
    await setDoc(doc(db, 'liveRooms', roomId), {
      ...baseRoomPayload,
      lockedSeats: [],
      accessMode,
      adminIds: [],
      hostNetworkStatus: 'stable',
    });
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        await setDoc(doc(db, 'liveRooms', roomId), baseRoomPayload);
        return roomId;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return roomId;
}

export async function updateLiveRoomDetails(
  roomId: string,
  updates: {
    title?: string;
    accessMode?: LiveAccessMode;
    category?: string;
    coverUrl?: string;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.title === 'string') {
    const clean = updates.title.trim();
    if (clean.length < 2 || clean.length > 100) {
      throw new Error('Room title must be between 2 and 100 characters.');
    }
    payload.title = clean;
  }
  if (updates.accessMode === 'public' || updates.accessMode === 'private') {
    payload.accessMode = updates.accessMode;
  }
  if (typeof updates.category === 'string') {
    payload.category = updates.category.trim().slice(0, 64);
  }
  if (typeof updates.coverUrl === 'string') {
    const rawCover = updates.coverUrl.trim();
    payload.coverUrl =
      rawCover.startsWith('https://') || rawCover.startsWith('data:image/')
        ? rawCover.slice(0, 131072)
        : '';
  }

  const path = `liveRooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), payload);
  } catch (error) {
    if (
      isPermissionDeniedError(error) &&
      'accessMode' in payload &&
      Object.keys(payload).length > 2
    ) {
      const { accessMode: _omitted, ...fallbackPayload } = payload;
      try {
        await updateDoc(doc(db, 'liveRooms', roomId), fallbackPayload);
        return;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementLiveRoomHearts(
  roomId: string,
  delta: number
): Promise<void> {
  if (!auth.currentUser || !roomId) return;
  const clamped = Math.max(1, Math.min(250, Math.round(delta)));
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      heartCount: increment(clamped),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal rate-limited heart sync
  }
}

export async function updateLiveRoomPeakViewers(
  roomId: string,
  viewerCount: number
): Promise<void> {
  if (!auth.currentUser || !roomId) return;
  const nextCount = Math.max(1, Math.min(50000, Math.round(viewerCount)));
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      peakViewers: nextCount,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Rule rejects non-increasing peak counts cleanly
  }
}

export async function updateLiveRoomMaxSeats(
  roomId: string,
  nextMaxSeats: number
): Promise<void> {
  const clampedSeats = Math.max(0, Math.min(12, Math.round(nextMaxSeats)));
  const path = `liveRooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      maxSeats: clampedSeats,
      updatedAt: serverTimestamp(),
    });
    const seatsSnap = await getDocs(collection(db, 'liveRooms', roomId, 'seats'));
    const deletions: Promise<void>[] = [];
    seatsSnap.forEach((seatDoc) => {
      const idx = Number(seatDoc.data().seatIndex ?? Number(seatDoc.id));
      if (Number.isFinite(idx) && idx >= clampedSeats) {
        deletions.push(deleteDoc(seatDoc.ref).catch(() => {}));
      }
    });
    if (deletions.length > 0) {
      await Promise.all(deletions);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLiveRoomLockedSeats(
  roomId: string,
  lockedSeats: number[]
): Promise<void> {
  const cleaned = Array.from(
    new Set(
      lockedSeats
        .map((n) => Math.round(Number(n)))
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 11)
    )
  ).slice(0, 12);
  const path = `liveRooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      lockedSeats: cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLiveRoomAdmins(
  roomId: string,
  adminIds: string[]
): Promise<void> {
  const cleaned = Array.from(
    new Set(adminIds.map((id) => id.trim()).filter(Boolean))
  ).slice(0, 20);
  const path = `liveRooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      adminIds: cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLiveRoomHostNetworkStatus(
  roomId: string,
  status: 'stable' | 'weak' | 'connecting'
): Promise<void> {
  if (!auth.currentUser || !roomId) return;
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      hostNetworkStatus: status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal telemetry update
  }
}

export async function updateLiveRoomSeatNetworkStatus(
  roomId: string,
  seatIndex: number,
  status: 'stable' | 'weak' | 'connecting'
): Promise<void> {
  if (!auth.currentUser || !roomId) return;
  try {
    await updateDoc(doc(db, 'liveRooms', roomId, 'seats', String(seatIndex)), {
      networkStatus: status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal telemetry update
  }
}

export async function fetchLiveRoomOccupiedSeats(
  roomId: string
): Promise<Set<number>> {
  const occupied = new Set<number>();
  if (!isFirebaseClientConfigured() || !roomId) return occupied;
  try {
    const snap = await getDocs(collection(db, 'liveRooms', roomId, 'seats'));
    snap.forEach((d) => {
      const idx = Number(d.data().seatIndex ?? Number(d.id));
      if (Number.isInteger(idx) && idx >= 0 && idx <= 11) {
        occupied.add(idx);
      }
    });
  } catch {
    // Return currently collected indices if transient error occurs
  }
  return occupied;
}

export async function endLiveRoom(roomId: string): Promise<void> {
  const path = `liveRooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      isActive: false,
      updatedAt: serverTimestamp(),
    });
    void getDocs(collection(db, 'liveRooms', roomId, 'seats'))
      .then((seatsSnap) => {
        if (!seatsSnap.empty) {
          return Promise.all(
            seatsSnap.docs.map((seatDoc) => deleteDoc(seatDoc.ref).catch(() => {}))
          );
        }
        return undefined;
      })
      .catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimFirstAvailableSeat(
  roomId: string,
  account: UserAccount,
  mode: 'video' | 'voice'
): Promise<{ seatIndex: number; isCameraOn: boolean }> {
  const rawAvatar = (account.profilePicture || '').trim();
  const safeAvatar =
    rawAvatar.startsWith('https://') || rawAvatar.startsWith('data:image/')
      ? rawAvatar.slice(0, 65536)
      : '';
  const safeUsername =
    (account.username || '').trim().slice(0, 32).length >= 2
      ? (account.username || '').trim().slice(0, 32)
      : 'member';
  const safeDisplayName =
    (account.displayName || '').trim().slice(0, 60) || safeUsername;
  const safeRole =
    (account.familyRole || '').trim().slice(0, 32).length >= 2
      ? (account.familyRole || '').trim().slice(0, 32)
      : 'Member';

  const runClaimTx = (includeNetworkStatus: boolean) =>
    runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'liveRooms', roomId);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists() || !roomSnap.data().isActive) {
        throw new Error('This live room has ended.');
      }
      const roomData = roomSnap.data();
      if (roomData.hostUid === account.uid) {
        throw new Error('Host broadcasts on the dedicated Host Stage.');
      }
      const maxSeats = Math.max(0, Math.min(12, Number(roomData.maxSeats ?? 0)));
      const lockedSet = new Set<number>(
        Array.isArray(roomData.lockedSeats)
          ? roomData.lockedSeats.map((n: unknown) => Number(n))
          : []
      );
      const wantCam = mode === 'video' && roomData.roomType !== 'voice';

      const seatRefs = Array.from({ length: maxSeats }, (_, idx) =>
        doc(db, 'liveRooms', roomId, 'seats', String(idx))
      );
      const seatSnaps = await Promise.all(seatRefs.map((ref) => tx.get(ref)));

      let alreadyIdx = -1;
      let openIdx = -1;
      for (let idx = 0; idx < maxSeats; idx += 1) {
        const snap = seatSnaps[idx];
        if (snap.exists()) {
          if (snap.data().uid === account.uid) {
            alreadyIdx = idx;
            break;
          }
        } else if (openIdx === -1 && !lockedSet.has(idx)) {
          openIdx = idx;
        }
      }

      if (alreadyIdx >= 0) {
        tx.update(seatRefs[alreadyIdx], {
          isCameraOn: wantCam,
          isMicOn: true,
          updatedAt: serverTimestamp(),
        });
        return { seatIndex: alreadyIdx, isCameraOn: wantCam };
      }

      if (openIdx === -1) {
        throw new Error('All guest seats were just filled or locked.');
      }

      const seatPayload: Record<string, unknown> = {
        roomId,
        seatIndex: openIdx,
        uid: account.uid,
        username: safeUsername,
        displayName: safeDisplayName,
        avatarUrl: safeAvatar,
        bigoId: (account.bigoId || '').slice(0, 64),
        familyRole: safeRole,
        isCameraOn: wantCam,
        isMicOn: true,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (includeNetworkStatus) {
        seatPayload.networkStatus = 'stable';
      }

      tx.set(seatRefs[openIdx], seatPayload);
      return { seatIndex: openIdx, isCameraOn: wantCam };
    });

  try {
    return await runClaimTx(true);
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return await runClaimTx(false);
    }
    throw err;
  }
}

export async function claimLiveRoomSeat(
  roomId: string,
  seatIndex: number,
  account: UserAccount,
  isCameraOn: boolean,
  isMicOn: boolean
): Promise<void> {
  if (!Number.isInteger(seatIndex) || seatIndex < 0 || seatIndex > 11) {
    throw new Error('Seat number must be between 1 and 12.');
  }

  const seatRef = doc(db, 'liveRooms', roomId, 'seats', String(seatIndex));
  const path = `liveRooms/${roomId}/seats/${seatIndex}`;

  const existing = await getDoc(seatRef);
  let shouldCreateSeat = !existing.exists();
  if (existing.exists()) {
    const ownerUid = String(existing.data().uid || '');
    if (ownerUid && ownerUid !== account.uid) {
      throw new Error('That seat is already occupied by another member.');
    }
    try {
      await updateDoc(seatRef, {
        isCameraOn,
        isMicOn,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      const recheck = await getDoc(seatRef).catch(() => null);
      if (recheck && !recheck.exists()) {
        shouldCreateSeat = true;
      } else {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  }

  if (!shouldCreateSeat) return;

  const rawAvatar = (account.profilePicture || '').trim();
  const safeAvatar =
    rawAvatar.startsWith('https://') || rawAvatar.startsWith('data:image/')
      ? rawAvatar.slice(0, 65536)
      : '';
  const safeUsername =
    (account.username || '').trim().slice(0, 32).length >= 2
      ? (account.username || '').trim().slice(0, 32)
      : 'member';
  const safeDisplayName =
    (account.displayName || '').trim().slice(0, 60) || safeUsername;
  const safeRole =
    (account.familyRole || '').trim().slice(0, 32).length >= 2
      ? (account.familyRole || '').trim().slice(0, 32)
      : 'Member';

  const baseSeatPayload = {
    roomId,
    seatIndex,
    uid: account.uid,
    username: safeUsername,
    displayName: safeDisplayName,
    avatarUrl: safeAvatar,
    bigoId: (account.bigoId || '').slice(0, 64),
    familyRole: safeRole,
    isCameraOn,
    isMicOn,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(seatRef, {
      ...baseSeatPayload,
      networkStatus: 'stable',
    });
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        await setDoc(seatRef, baseSeatPayload);
        return;
      } catch (retryError) {
        const roomSnap = await getDoc(doc(db, 'liveRooms', roomId)).catch(() => null);
        if (!roomSnap?.exists() || !roomSnap.data()?.isActive) {
          throw new Error('This live room has ended.');
        }
        const rData = roomSnap.data();
        const maxSeats = Math.max(0, Math.min(12, Number(rData?.maxSeats ?? 0)));
        const lockedSeats = Array.isArray(rData?.lockedSeats)
          ? rData.lockedSeats.map((n: unknown) => Number(n))
          : [];
        if (seatIndex >= maxSeats || lockedSeats.includes(seatIndex)) {
          throw new Error('This guest seat slot is no longer available or was locked by the host.');
        }
        handleFirestoreError(retryError, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLiveRoomSeatState(
  roomId: string,
  seatIndex: number,
  isCameraOn: boolean,
  isMicOn: boolean
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !roomId) return;
  const seatRef = doc(db, 'liveRooms', roomId, 'seats', String(seatIndex));
  const path = `liveRooms/${roomId}/seats/${seatIndex}`;
  try {
    await updateDoc(seatRef, {
      isCameraOn,
      isMicOn,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Firestore reports permission-denied when updateDoc targets a concurrently deleted/vacated seat
    const snap = await getDoc(seatRef).catch(() => null);
    if (!snap || !snap.exists()) {
      return;
    }
    const ownerUid = String(snap.data()?.uid || '');
    if (ownerUid && ownerUid !== currentUser.uid) {
      return;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function leaveLiveRoomSeat(
  roomId: string,
  seatIndex: number
): Promise<void> {
  if (!auth.currentUser) return;
  const seatRef = doc(db, 'liveRooms', roomId, 'seats', String(seatIndex));
  const path = `liveRooms/${roomId}/seats/${seatIndex}`;
  try {
    await deleteDoc(seatRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const confirmedViewerDocs = new Set<string>();

export async function upsertLiveRoomViewer(
  roomId: string,
  account: UserAccount
): Promise<void> {
  if (!auth.currentUser || !roomId || account.uid !== auth.currentUser.uid) return;
  const viewerKey = `${roomId}:${account.uid}`;
  const viewerRef = doc(db, 'liveRooms', roomId, 'viewers', account.uid);
  const rawAvatar = (account.profilePicture || '').trim();
  const safeAvatar =
    rawAvatar.startsWith('https://') || rawAvatar.startsWith('data:image/')
      ? rawAvatar.slice(0, 65536)
      : '';
  const safeUsername =
    (account.username || '').trim().slice(0, 32).length >= 2
      ? (account.username || '').trim().slice(0, 32)
      : 'member';
  const safeDisplayName =
    (account.displayName || '').trim().slice(0, 60) || safeUsername;
  const safeRole =
    (account.familyRole || '').trim().slice(0, 32).length >= 2
      ? (account.familyRole || '').trim().slice(0, 32)
      : 'Member';

  const updatePayload = {
    username: safeUsername,
    displayName: safeDisplayName,
    avatarUrl: safeAvatar,
    bigoId: (account.bigoId || '').slice(0, 64),
    familyRole: safeRole,
    familyName: (account.familyName || '').trim().slice(0, 40),
    userLevel: Math.max(1, Math.min(999, Math.round(account.userLevel ?? 1))),
    vipLevel: Math.max(0, Math.min(99, Math.round(account.vipLevel ?? 0))),
    isVerifiedBadge: Boolean(account.isVerifiedBadge),
    lastSeenAt: serverTimestamp(),
  };

  try {
    if (confirmedViewerDocs.has(viewerKey)) {
      try {
        await updateDoc(viewerRef, updatePayload);
        return;
      } catch {
        confirmedViewerDocs.delete(viewerKey);
      }
    }
    const existing = await getDoc(viewerRef).catch(() => null);
    if (existing?.exists()) {
      await updateDoc(viewerRef, updatePayload);
      confirmedViewerDocs.add(viewerKey);
    } else {
      await setDoc(viewerRef, {
        uid: account.uid,
        roomId,
        ...updatePayload,
        joinedAt: serverTimestamp(),
      });
      confirmedViewerDocs.add(viewerKey);
    }
  } catch {
    // Non-fatal presence heartbeat failure
  }
}

export async function removeLiveRoomViewer(
  roomId: string,
  uid: string
): Promise<void> {
  if (!auth.currentUser || !roomId || !uid) return;
  confirmedViewerDocs.delete(`${roomId}:${uid}`);
  try {
    await deleteDoc(doc(db, 'liveRooms', roomId, 'viewers', uid));
  } catch {
    // Non-fatal cleanup
  }
}

export function subscribeLiveRoomViewers(
  roomId: string,
  onData: (viewers: LiveRoomViewer[]) => void,
  onError?: (err: unknown) => void,
  maxDocs = 50
): () => void {
  if (!isFirebaseClientConfigured() || !roomId) {
    onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'liveRooms', roomId, 'viewers'),
    orderBy('lastSeenAt', 'desc'),
    limit(maxDocs)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: LiveRoomViewer[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          roomId: String(data.roomId || roomId),
          username: String(data.username || 'member'),
          displayName: String(data.displayName || 'HIRAYA Viewer'),
          avatarUrl: String(data.avatarUrl || ''),
          bigoId: typeof data.bigoId === 'string' ? data.bigoId : '',
          familyRole: String(data.familyRole || 'Member'),
          familyName: typeof data.familyName === 'string' ? data.familyName : '',
          userLevel:
            typeof data.userLevel === 'number' ? data.userLevel : undefined,
          vipLevel:
            typeof data.vipLevel === 'number' ? data.vipLevel : undefined,
          isVerifiedBadge: Boolean(data.isVerifiedBadge),
          joinedAt: toTs(data.joinedAt),
          lastSeenAt: toTs(data.lastSeenAt),
        };
      });
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export interface LiveKitTokenResponse {
  token: string;
  url: string;
  roomName: string;
  roomType?: string;
  identity: string;
  canPublish: boolean;
}

export async function requestLiveKitToken(
  roomId: string,
  wantPublish: boolean
): Promise<LiveKitTokenResponse> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to join a live room.');
  }
  const token = await user.getIdToken();

  const res = await fetch('/api/livekit/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ roomId, wantPublish }),
  });

  const body = (await res.json().catch(() => ({}))) as Partial<
    LiveKitTokenResponse
  > & {
    error?: string;
    missingEnv?: string[];
  };

  if (!res.ok || !body.token || !body.url) {
    const missingNote =
      Array.isArray(body.missingEnv) && body.missingEnv.length > 0
        ? ` (Missing env: ${body.missingEnv.join(', ')})`
        : '';
    throw new Error(
      (body.error || 'Unable to connect to LiveKit room server.') + missingNote
    );
  }

  return body as LiveKitTokenResponse;
}
