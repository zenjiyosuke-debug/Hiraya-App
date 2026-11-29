import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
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
  LiveRoomSetupConfig,
  LiveRoomType,
  LiveRoomViewer,
  LiveRoomYouTubeState,
  LiveSeatRequest,
  UserAccount,
} from '../types/community';
import { fetchJsonDeduplicated } from '../utils/networkClient';
import {
  leaveViewerOnServer,
  registerLiveRoomOnServer,
  sendViewerHeartbeatToServer,
} from './discoveryService';
import { readCachedGpsLocation } from '../utils/geolocation';

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
export const YOUTUBE_SYNC_PREFIX = '[[YT_SYNC]]';
export const YOUTUBE_STOP_TOKEN = '[[YT_STOP]]';
export const ROOM_KICK_SYSTEM_PREFIX = '[[HIRAYA_KICK]]';

export function isYouTubeSyncSystemText(text: string): boolean {
  return text.startsWith(YOUTUBE_SYNC_PREFIX) || text === YOUTUBE_STOP_TOKEN;
}

export function isKickSystemText(text: string): boolean {
  return text.startsWith(ROOM_KICK_SYSTEM_PREFIX);
}

export function decodeKickSystemTargetUid(text: string): string | null {
  if (!text.startsWith(ROOM_KICK_SYSTEM_PREFIX)) return null;
  const rest = text.slice(ROOM_KICK_SYSTEM_PREFIX.length);
  const sep = rest.indexOf('|');
  const uid = (sep >= 0 ? rest.slice(0, sep) : rest).trim();
  return uid || null;
}

export function encodeYouTubeSyncSystemText(
  video: LiveRoomYouTubeState | null
): string {
  if (!video) return YOUTUBE_STOP_TOKEN;
  const cleanId = video.videoId.trim();
  const cleanChannel = video.channelTitle.replace(/\|/g, ' ').trim().slice(0, 60);
  const cleanTitle = video.title.trim().slice(0, 160) || 'YouTube Video';
  const playFlag = video.isPlaying ? '1' : '0';
  const posSec = Math.max(0, Math.round((video.positionSec ?? 0) * 10) / 10);
  const updatedMs = Math.max(0, Math.round(video.updatedAtMs ?? Date.now()));
  return `${YOUTUBE_SYNC_PREFIX}${cleanId}|@${playFlag}:${posSec}:${updatedMs}|${cleanChannel}|${cleanTitle}`.slice(
    0,
    395
  );
}

export function decodeYouTubeSyncSystemMessage(
  msg: LiveRoomMessage
): { found: boolean; video: LiveRoomYouTubeState | null } {
  const raw = (msg.text || '').trim();
  if (raw === YOUTUBE_STOP_TOKEN) {
    return { found: true, video: null };
  }
  if (!raw.startsWith(YOUTUBE_SYNC_PREFIX)) {
    return { found: false, video: null };
  }
  const rest = raw.slice(YOUTUBE_SYNC_PREFIX.length);
  const firstSep = rest.indexOf('|');
  const secondSep = firstSep >= 0 ? rest.indexOf('|', firstSep + 1) : -1;
  if (firstSep < 0 || secondSep < 0) {
    return { found: false, video: null };
  }
  const videoId = rest.slice(0, firstSep).trim();
  if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) {
    return { found: false, video: null };
  }

  const secondSegment = rest.slice(firstSep + 1, secondSep).trim();
  const fallbackUpdatedMs = msg.createdAt?.toMillis() ?? Date.now();

  if (secondSegment.startsWith('@')) {
    const thirdSep = rest.indexOf('|', secondSep + 1);
    if (thirdSep >= 0) {
      const metaParts = secondSegment.slice(1).split(':');
      const isPlaying = metaParts[0] !== '0';
      const parsedPos = Number(metaParts[1] ?? 0);
      const parsedUpdated = Number(metaParts[2] ?? fallbackUpdatedMs);
      const positionSec = Number.isFinite(parsedPos) ? Math.max(0, parsedPos) : 0;
      const updatedAtMs =
        Number.isFinite(parsedUpdated) && parsedUpdated > 0
          ? parsedUpdated
          : fallbackUpdatedMs;
      const channelTitle = rest.slice(secondSep + 1, thirdSep).trim().slice(0, 100);
      const title = rest.slice(thirdSep + 1).trim().slice(0, 160) || 'YouTube Video';
      return {
        found: true,
        video: {
          videoId,
          title,
          channelTitle,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          startedByUid: msg.senderUid,
          isPlaying,
          startedAtMs: isPlaying
            ? Math.max(0, Math.round(updatedAtMs - positionSec * 1000))
            : Math.max(0, Math.round(positionSec * 1000)),
          positionSec,
          updatedAtMs,
        },
      };
    }
  }

  const channelTitle = secondSegment.slice(0, 100);
  const title = rest.slice(secondSep + 1).trim().slice(0, 160) || 'YouTube Video';
  return {
    found: true,
    video: {
      videoId,
      title,
      channelTitle,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      startedByUid: msg.senderUid,
      isPlaying: true,
      startedAtMs: fallbackUpdatedMs,
      positionSec: 0,
      updatedAtMs: fallbackUpdatedMs,
    },
  };
}

function parseYouTubeVideoState(raw: unknown): LiveRoomYouTubeState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const videoId = typeof obj.videoId === 'string' ? obj.videoId.trim() : '';
  if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) return null;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 160) : '';
  if (!title) return null;
  const isPlaying = obj.isPlaying !== false;
  const startedAtMs = Math.max(0, Math.round(Number(obj.startedAtMs ?? 0)));
  const rawPos = Number(obj.positionSec);
  const positionSec = Number.isFinite(rawPos)
    ? Math.max(0, rawPos)
    : !isPlaying && startedAtMs < 1_000_000_000_000
      ? startedAtMs / 1000
      : undefined;
  const rawUpdated = Number(obj.updatedAtMs);
  const updatedAtMs =
    Number.isFinite(rawUpdated) && rawUpdated > 0 ? rawUpdated : undefined;
  return {
    videoId,
    title,
    channelTitle:
      typeof obj.channelTitle === 'string'
        ? obj.channelTitle.trim().slice(0, 100)
        : '',
    thumbnailUrl:
      typeof obj.thumbnailUrl === 'string' && obj.thumbnailUrl.startsWith('https://')
        ? obj.thumbnailUrl.slice(0, 512)
        : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    startedByUid:
      typeof obj.startedByUid === 'string' ? obj.startedByUid.trim().slice(0, 128) : '',
    isPlaying,
    startedAtMs,
    ...(positionSec !== undefined ? { positionSec } : {}),
    ...(updatedAtMs !== undefined ? { updatedAtMs } : {}),
  };
}

const VALID_SETUP_MULTI_LAYOUTS = new Set(['asymmetric', 'equal']);
const VALID_SETUP_AUDIO_LAYOUTS = new Set([
  'audio_9_standard',
  'audio_9_pyramid',
  'audio_9_circle',
  'audio_12_classic',
]);
const VALID_SETUP_MIC_DECORS = new Set(['plus', 'sofa', 'heart', 'crown']);
const VALID_SETUP_VOICE_WAVES = new Set([
  'none',
  'aqua_ring',
  'sky_equalizer',
  'violet_pulse',
  'amber_flame',
  'gold_halo',
  'sunset_crimson',
  'pink_neon',
  'cosmic_star',
  'ruby_velvet',
  'gold_crown_halo',
]);

function parseRoomSetupConfig(raw: unknown): LiveRoomSetupConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const cfg: LiveRoomSetupConfig = {};
  if (typeof obj.themeId === 'string' && obj.themeId.trim()) {
    cfg.themeId = obj.themeId.trim().slice(0, 40);
  }
  if (typeof obj.backgroundId === 'string' && obj.backgroundId.trim()) {
    cfg.backgroundId = obj.backgroundId.trim().slice(0, 48);
  }
  if (
    typeof obj.multiGuestLayout === 'string' &&
    VALID_SETUP_MULTI_LAYOUTS.has(obj.multiGuestLayout)
  ) {
    cfg.multiGuestLayout =
      obj.multiGuestLayout as LiveRoomSetupConfig['multiGuestLayout'];
  }
  if (
    typeof obj.audioLayout === 'string' &&
    VALID_SETUP_AUDIO_LAYOUTS.has(obj.audioLayout)
  ) {
    cfg.audioLayout = obj.audioLayout as LiveRoomSetupConfig['audioLayout'];
  }
  if (
    typeof obj.micDecorId === 'string' &&
    VALID_SETUP_MIC_DECORS.has(obj.micDecorId)
  ) {
    cfg.micDecorId = obj.micDecorId as LiveRoomSetupConfig['micDecorId'];
  }
  if (
    typeof obj.voiceWaveId === 'string' &&
    VALID_SETUP_VOICE_WAVES.has(obj.voiceWaveId)
  ) {
    cfg.voiceWaveId = obj.voiceWaveId as LiveRoomSetupConfig['voiceWaveId'];
  }
  if (typeof obj.announcement === 'string') {
    cfg.announcement = obj.announcement.trim().slice(0, 280);
  }
  if (Array.isArray(obj.hashtags)) {
    cfg.hashtags = obj.hashtags
      .filter((t): t is string => typeof t === 'string')
      .map((t) => t.trim().slice(0, 36))
      .filter(Boolean)
      .slice(0, 8);
  }
  if (typeof obj.selectedGame === 'string') {
    cfg.selectedGame = obj.selectedGame.trim().slice(0, 80);
  }
  return Object.keys(cfg).length > 0 ? cfg : null;
}

function sanitizeRoomSetupConfig(
  input?: LiveRoomSetupConfig | null
): LiveRoomSetupConfig | null {
  if (!input || typeof input !== 'object') return null;
  return parseRoomSetupConfig(input);
}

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
            setupConfig: parseRoomSetupConfig(data.setupConfig),
            pkBattleId: typeof data.pkBattleId === 'string' ? data.pkBattleId : '',
            diamondScore: Number(data.diamondScore ?? 0),
            heatScore: Math.max(0, Math.round(Number(data.heat_score ?? data.heatScore ?? 0))),
            heartCount: Math.max(0, Math.round(Number(data.heartCount ?? 0))),
            peakViewers: Math.max(0, Math.round(Number(data.peakViewers ?? 0))),
            adminIds: Array.isArray(data.adminIds)
              ? Array.from(
                  new Set(
                    data.adminIds.filter((id: unknown): id is string => typeof id === 'string')
                  )
                ).slice(0, 20)
              : [],
            kickedUids: Array.isArray(data.kickedUids)
              ? Array.from(
                  new Set(
                    data.kickedUids.filter((id: unknown): id is string => typeof id === 'string')
                  )
                )
              : [],
            hostNetworkStatus:
              data.hostNetworkStatus === 'weak' || data.hostNetworkStatus === 'connecting'
                ? data.hostNetworkStatus
                : 'stable',
            youtubeVideo: parseYouTubeVideoState(data.youtubeVideo),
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
    (rawAvatar.startsWith('https://') && rawAvatar.length > 8) ||
    (rawAvatar.startsWith('data:image/') && rawAvatar.length >= 22)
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
  const assignSeatTx = (includeNetworkStatus: boolean) =>
    runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(seatRef);
      if (existingSnap.exists()) {
        const ownerUid = String(existingSnap.data().uid || '');
        if (ownerUid && ownerUid !== params.request.uid) {
          throw new Error('That guest seat was just taken by another member.');
        }
        tx.update(seatRef, {
          isCameraOn: shouldEnableCam,
          isMicOn: true,
          updatedAt: serverTimestamp(),
        });
        return;
      }
      tx.set(
        seatRef,
        includeNetworkStatus
          ? { ...baseSeatPayload, networkStatus: 'stable' }
          : baseSeatPayload
      );
    });

  try {
    await assignSeatTx(true);
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      await assignSeatTx(false);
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
    setupConfig?: LiveRoomSetupConfig | null;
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
  const rawCover = (options?.coverUrl || '').trim();
  const safeCover =
    rawCover.startsWith('https://') || rawCover.startsWith('data:image/')
      ? rawCover.slice(0, 131072)
      : '';
  const safeHostName =
    (hostAccount.displayName || hostAccount.username || 'Host').trim().slice(0, 60) ||
    'Host';
  const accessMode: LiveAccessMode =
    options?.accessMode === 'private' ? 'private' : 'public';
  const safeSetup = sanitizeRoomSetupConfig(options?.setupConfig);

  const minimalRoomPayload = {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const baseRoomPayload = {
    ...minimalRoomPayload,
    coverUrl: safeCover,
    category: (options?.category || 'Just Chatting').slice(0, 64),
    activeEventTitle: (options?.activeEventTitle || '').slice(0, 120),
    pkBattleId: '',
    diamondScore: 0,
    heartCount: 0,
  };

  const cachedGps = readCachedGpsLocation();
  const serverRoomSyncPayload = {
    roomId,
    title: cleanTitle,
    roomType,
    hostAvatar: safeHostAvatar,
    coverUrl: safeCover,
    category: baseRoomPayload.category,
    activeEventTitle: baseRoomPayload.activeEventTitle,
    maxSeats: clampedSeats,
    accessMode,
    isRestricted: Boolean(isRestricted),
    ...(cachedGps?.city || hostAccount.city
      ? { city: cachedGps?.city || hostAccount.city }
      : {}),
    ...(cachedGps?.country || hostAccount.country
      ? { country: cachedGps?.country || hostAccount.country }
      : {}),
    ...(typeof cachedGps?.lat === 'number' ? { lat: cachedGps.lat } : {}),
    ...(typeof cachedGps?.lng === 'number' ? { lng: cachedGps.lng } : {}),
  };

  const path = `liveRooms/${roomId}`;
  try {
    await setDoc(doc(db, 'liveRooms', roomId), {
      ...baseRoomPayload,
      lockedSeats: [],
      accessMode,
      adminIds: [],
      hostNetworkStatus: 'stable',
      ...(safeSetup ? { setupConfig: safeSetup } : {}),
    });
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        await setDoc(doc(db, 'liveRooms', roomId), baseRoomPayload);
        void registerLiveRoomOnServer(serverRoomSyncPayload);
        return roomId;
      } catch (retryError) {
        if (isPermissionDeniedError(retryError)) {
          try {
            await setDoc(doc(db, 'liveRooms', roomId), minimalRoomPayload);
            void registerLiveRoomOnServer(serverRoomSyncPayload);
            return roomId;
          } catch (minimalError) {
            handleFirestoreError(minimalError, OperationType.CREATE, path);
          }
        }
        handleFirestoreError(retryError, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  void registerLiveRoomOnServer(serverRoomSyncPayload);
  return roomId;
}

export async function updateLiveRoomSetup(
  roomId: string,
  setupConfig: LiveRoomSetupConfig
): Promise<void> {
  if (!auth.currentUser || !roomId) return;
  const safeSetup = sanitizeRoomSetupConfig(setupConfig);
  if (!safeSetup) return;
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      setupConfig: safeSetup,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal background sync
  }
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
    const token = await auth.currentUser.getIdToken();
    await fetch(`/api/rooms/${encodeURIComponent(roomId)}/hearts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ count: clamped }),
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

const RECENTLY_ENDED_ROOM_TTL_MS = 90_000;
const recentlyEndedRoomAtMs = new Map<string, number>();

export function recordLocalRoomEnded(roomId: string): void {
  const cleanId = roomId.trim();
  if (!cleanId) return;
  const now = Date.now();
  recentlyEndedRoomAtMs.set(cleanId, now);
  for (const [id, ts] of recentlyEndedRoomAtMs.entries()) {
    if (now - ts > RECENTLY_ENDED_ROOM_TTL_MS) {
      recentlyEndedRoomAtMs.delete(id);
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ roomId: string }>('hiraya:room-ended', {
        detail: { roomId: cleanId },
      })
    );
  }
}

export function getRecentlyEndedRoomIds(): Set<string> {
  const now = Date.now();
  const ids = new Set<string>();
  for (const [id, ts] of recentlyEndedRoomAtMs.entries()) {
    if (now - ts <= RECENTLY_ENDED_ROOM_TTL_MS) {
      ids.add(id);
    } else {
      recentlyEndedRoomAtMs.delete(id);
    }
  }
  return ids;
}

export async function endLiveRoom(roomId: string): Promise<void> {
  const path = `liveRooms/${roomId}`;
  recordLocalRoomEnded(roomId);
  void auth.currentUser
    ?.getIdToken()
    .then((token) => {
      if (token) sendKeepaliveEndRoom(roomId, token);
    })
    .catch(() => {});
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

export async function sendHostRoomHeartbeat(roomId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !roomId) return;
  try {
    const token = await user.getIdToken();
    await fetch(`/api/rooms/${encodeURIComponent(roomId)}/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    });
  } catch {
    // Non-fatal heartbeat retry on next tick
  }
}

export function sendKeepaliveEndRoom(
  roomId: string,
  cachedIdToken?: string | null
): void {
  if (!roomId || typeof window === 'undefined') return;
  const token = cachedIdToken?.trim() || '';
  const url = `/api/rooms/${encodeURIComponent(roomId)}/end`;
  try {
    void fetch(url, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(token ? { idToken: token } : {}),
    }).catch(() => {});
  } catch {
    // Fallback below
  }
  if (token && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([JSON.stringify({ idToken: token })], {
        type: 'application/json',
      });
      navigator.sendBeacon(url, blob);
    } catch {
      // Ignore beacon errors
    }
  }
}

export async function endAllHostedLiveRoomsForUser(uid: string): Promise<void> {
  if (!isFirebaseClientConfigured() || !uid) return;
  const cachedToken = await auth.currentUser?.getIdToken().catch(() => null);
  try {
    const q = query(
      collection(db, 'liveRooms'),
      where('hostUid', '==', uid),
      where('isActive', '==', true),
      limit(15)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    await Promise.allSettled(
      snap.docs.map(async (roomDoc) => {
        sendKeepaliveEndRoom(roomDoc.id, cachedToken);
        await endLiveRoom(roomDoc.id).catch(() => {});
      })
    );
  } catch {
    // Best-effort cleanup on logout
  }
}

export async function checkUserKickedFromRoom(
  roomId: string,
  uid: string,
  knownHostUid?: string,
  knownAdminIds?: string[]
): Promise<boolean> {
  if (!isFirebaseClientConfigured() || !roomId || !uid) return false;
  if (knownHostUid && uid === knownHostUid) return false;
  try {
    const [roomSnap, sysMsgSnap] = await Promise.all([
      getDoc(doc(db, 'liveRooms', roomId)).catch(() => null),
      getDocs(
        query(
          collection(db, 'liveRooms', roomId, 'messages'),
          where('type', '==', 'system'),
          limit(60)
        )
      ).catch(() => null),
    ]);

    const roomData = roomSnap?.exists() ? roomSnap.data() : null;
    const hostUid = String(roomData?.hostUid || knownHostUid || '');
    if (hostUid && uid === hostUid) return false;

    const adminSet = new Set<string>(
      Array.isArray(roomData?.adminIds)
        ? roomData.adminIds.filter((id: unknown): id is string => typeof id === 'string')
        : knownAdminIds ?? []
    );

    if (
      Array.isArray(roomData?.kickedUids) &&
      roomData.kickedUids.includes(uid)
    ) {
      return true;
    }

    if (sysMsgSnap && !sysMsgSnap.empty) {
      for (const d of sysMsgSnap.docs) {
        const data = d.data();
        const text = String(data.text || '');
        if (!isKickSystemText(text)) continue;
        const senderUid = String(data.senderUid || '');
        if (hostUid && senderUid !== hostUid && !adminSet.has(senderUid)) {
          continue;
        }
        if (decodeKickSystemTargetUid(text) === uid) {
          return true;
        }
      }
    }
  } catch {
    return false;
  }
  return false;
}

export async function muteLiveRoomSeatAsModerator(
  roomId: string,
  seatIndex: number,
  isMicOn: boolean
): Promise<void> {
  if (!auth.currentUser || !roomId) return;
  const seatRef = doc(db, 'liveRooms', roomId, 'seats', String(seatIndex));
  const path = `liveRooms/${roomId}/seats/${seatIndex}`;
  try {
    const snap = await getDoc(seatRef).catch(() => null);
    if (!snap || !snap.exists()) return;
    await updateDoc(seatRef, {
      isMicOn,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function kickUserFromLiveRoom(params: {
  roomId: string;
  targetUid: string;
  targetName: string;
  moderatorAccount: UserAccount;
  seatIndex?: number;
}): Promise<void> {
  const { roomId, targetUid, targetName, moderatorAccount, seatIndex } = params;
  if (!auth.currentUser || !roomId || !targetUid) return;

  const deletions: Array<Promise<unknown>> = [
    deleteDoc(doc(db, 'liveRooms', roomId, 'viewers', targetUid)).catch(() => {}),
    deleteDoc(doc(db, 'liveRooms', roomId, 'seatRequests', targetUid)).catch(() => {}),
  ];

  if (typeof seatIndex === 'number' && Number.isInteger(seatIndex) && seatIndex >= 0) {
    deletions.push(
      deleteDoc(doc(db, 'liveRooms', roomId, 'seats', String(seatIndex))).catch(() => {})
    );
  } else {
    deletions.push(
      getDocs(collection(db, 'liveRooms', roomId, 'seats'))
        .then((snap) =>
          Promise.all(
            snap.docs
              .filter((d) => String(d.data().uid || '') === targetUid)
              .map((d) => deleteDoc(d.ref).catch(() => {}))
          )
        )
        .catch(() => {})
    );
  }

  const cleanTargetName = (targetName || 'User').replace(/\|/g, ' ').trim().slice(0, 60);
  const kickMarkerText = `${ROOM_KICK_SYSTEM_PREFIX}${targetUid}|${cleanTargetName}`.slice(0, 395);

  const markerPromise = addDoc(collection(db, 'liveRooms', roomId, 'messages'), {
    roomId,
    senderUid: moderatorAccount.uid,
    senderName: (moderatorAccount.displayName || moderatorAccount.username || 'Host').slice(0, 60),
    senderRole: (moderatorAccount.familyRole || 'Member').slice(0, 32),
    text: kickMarkerText,
    type: 'system',
    createdAt: serverTimestamp(),
  });

  const roomFieldPromise = updateDoc(doc(db, 'liveRooms', roomId), {
    kickedUids: arrayUnion(targetUid),
    updatedAt: serverTimestamp(),
  }).catch(() => {});

  const serverKickPromise = auth.currentUser
    .getIdToken()
    .then((token) =>
      fetch(`/api/rooms/${encodeURIComponent(roomId)}/kick`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetUid }),
      })
    )
    .catch(() => {});

  await Promise.all([...deletions, markerPromise, roomFieldPromise, serverKickPromise]);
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
      try {
        return await runClaimTx(false);
      } catch (retryErr) {
        if (isPermissionDeniedError(retryErr)) {
          const userSnap = await getDoc(doc(db, 'users', account.uid)).catch(() => null);
          const uData = userSnap?.data();
          const role = String(uData?.familyRole || '');
          const isAdminRole = ['Owner', 'Head Founder', 'Founder', 'Manager'].includes(role);
          if (uData?.isMuted === true && !isAdminRole) {
            throw new Error('Muted accounts cannot take a voice or camera seat.');
          }
          if (uData && uData.accountStatus !== 'approved' && !isAdminRole) {
            throw new Error('Your member account must be approved before taking a seat.');
          }
        }
        throw retryErr;
      }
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
  const roomRef = doc(db, 'liveRooms', roomId);
  const path = `liveRooms/${roomId}/seats/${seatIndex}`;

  const rawAvatar = (account.profilePicture || '').trim();
  const safeAvatar =
    (rawAvatar.startsWith('https://') && rawAvatar.length > 8) ||
    (rawAvatar.startsWith('data:image/') && rawAvatar.length >= 22)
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

  const runSeatClaimTx = (includeNetworkStatus: boolean) =>
    runTransaction(db, async (tx) => {
      const [roomSnap, seatSnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(seatRef),
      ]);

      if (!roomSnap.exists() || !roomSnap.data()?.isActive) {
        throw new Error('This live room has ended.');
      }

      const roomData = roomSnap.data();
      if (roomData.hostUid === account.uid) {
        throw new Error(
          'You are the Room Host — you already broadcast on the Host Stage above.'
        );
      }

      const maxSeats = Math.max(0, Math.min(12, Number(roomData.maxSeats ?? 0)));
      const lockedSeats = Array.isArray(roomData.lockedSeats)
        ? roomData.lockedSeats.map((n: unknown) => Number(n))
        : [];
      if (seatIndex >= maxSeats || lockedSeats.includes(seatIndex)) {
        throw new Error(
          'This guest seat slot is no longer available or was locked by the host.'
        );
      }

      if (seatSnap.exists()) {
        const ownerUid = String(seatSnap.data()?.uid || '');
        if (ownerUid && ownerUid !== account.uid) {
          throw new Error('That seat is already occupied by another member.');
        }
        tx.update(seatRef, {
          isCameraOn: Boolean(isCameraOn),
          isMicOn: Boolean(isMicOn),
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const seatPayload: Record<string, unknown> = {
        roomId,
        seatIndex,
        uid: account.uid,
        username: safeUsername,
        displayName: safeDisplayName,
        avatarUrl: safeAvatar,
        bigoId: (account.bigoId || '').slice(0, 64),
        familyRole: safeRole,
        isCameraOn: Boolean(isCameraOn),
        isMicOn: Boolean(isMicOn),
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (includeNetworkStatus) {
        seatPayload.networkStatus = 'stable';
      }

      tx.set(seatRef, seatPayload);
    });

  try {
    await runSeatClaimTx(true);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        await runSeatClaimTx(false);
        return;
      } catch (retryError) {
        if (!isPermissionDeniedError(retryError)) {
          throw retryError;
        }
        const [roomSnap, seatSnap, userSnap] = await Promise.all([
          getDoc(roomRef).catch(() => null),
          getDoc(seatRef).catch(() => null),
          getDoc(doc(db, 'users', account.uid)).catch(() => null),
        ]);
        if (!roomSnap?.exists() || !roomSnap.data()?.isActive) {
          throw new Error('This live room has ended.');
        }
        const rData = roomSnap.data();
        if (rData?.hostUid === account.uid) {
          throw new Error(
            'You are the Room Host — you already broadcast on the Host Stage above.'
          );
        }
        const maxSeats = Math.max(0, Math.min(12, Number(rData?.maxSeats ?? 0)));
        const lockedSeats = Array.isArray(rData?.lockedSeats)
          ? rData.lockedSeats.map((n: unknown) => Number(n))
          : [];
        if (seatIndex >= maxSeats || lockedSeats.includes(seatIndex)) {
          throw new Error(
            'This guest seat slot is no longer available or was locked by the host.'
          );
        }
        if (seatSnap?.exists()) {
          const ownerUid = String(seatSnap.data()?.uid || '');
          if (ownerUid && ownerUid !== account.uid) {
            throw new Error('That seat is already occupied by another member.');
          }
        }
        const uData = userSnap?.data();
        const role = String(uData?.familyRole || '');
        const isAdminRole = ['Owner', 'Head Founder', 'Founder', 'Manager'].includes(role);
        if (uData?.isMuted === true && !isAdminRole) {
          throw new Error('Muted accounts cannot take a voice or camera seat.');
        }
        if (uData && uData.accountStatus !== 'approved' && !isAdminRole) {
          throw new Error('Your member account must be approved before taking a seat.');
        }
        handleFirestoreError(retryError, OperationType.CREATE, path);
      }
    }
    throw error;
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
    void sendViewerHeartbeatToServer(roomId);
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
  void leaveViewerOnServer(roomId);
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

  try {
    const body = await fetchJsonDeduplicated<Partial<LiveKitTokenResponse>>(
      '/api/livekit/token',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ roomId, wantPublish }),
        timeoutMs: 10_000,
        retries: 1,
        retryDelayMs: 250,
      }
    );
    if (!body?.token || !body?.url) {
      throw new Error('Unable to connect to LiveKit room server.');
    }
    return body as LiveKitTokenResponse;
  } catch (err) {
    const missingEnv = (err as { missingEnv?: string[] })?.missingEnv;
    const missingNote =
      Array.isArray(missingEnv) && missingEnv.length > 0
        ? ` (Missing env: ${missingEnv.join(', ')})`
        : '';
    const baseMsg =
      err instanceof Error
        ? err.message
        : 'Unable to connect to LiveKit room server.';
    throw new Error(baseMsg + missingNote);
  }
}

export interface YouTubeSearchVideoItem {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  publishedAt: string;
}

export function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (YOUTUBE_VIDEO_ID_RE.test(trimmed)) return trimmed;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0] || '';
      return YOUTUBE_VIDEO_ID_RE.test(seg) ? seg : null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v') || '';
      if (YOUTUBE_VIDEO_ID_RE.test(vParam)) return vParam;
      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(segments[0]) &&
        YOUTUBE_VIDEO_ID_RE.test(segments[1])
      ) {
        return segments[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function searchYouTubeVideos(
  queryText: string,
  signal?: AbortSignal
): Promise<YouTubeSearchVideoItem[]> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to search YouTube videos.');
  }
  const cleanQuery = queryText.trim().slice(0, 160);
  if (!cleanQuery) {
    throw new Error('Enter a song, video title, or YouTube link.');
  }

  const token = await user.getIdToken();
  try {
    const body = await fetchJsonDeduplicated<{ items?: YouTubeSearchVideoItem[] }>(
      `/api/youtube/search?q=${encodeURIComponent(cleanQuery)}`,
      {
        method: 'GET',
        signal,
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cacheTtlMs: 90_000,
        dedupeKey: `yt-search:${cleanQuery.toLowerCase()}`,
        timeoutMs: 10_000,
        retries: 1,
        retryDelayMs: 250,
      }
    );
    return Array.isArray(body?.items) ? body.items : [];
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    const missingEnv = (err as { missingEnv?: string[] })?.missingEnv;
    const missingNote =
      Array.isArray(missingEnv) && missingEnv.length > 0
        ? ` (${missingEnv.join(', ')})`
        : '';
    const baseMsg = err instanceof Error ? err.message : 'YouTube search failed.';
    throw new Error(baseMsg + missingNote);
  }
}

export async function updateLiveRoomYouTubeVideo(
  roomId: string,
  video: LiveRoomYouTubeState | null
): Promise<boolean> {
  if (!auth.currentUser || !roomId) return false;
  const nowMs = Date.now();
  const isPlaying = video ? Boolean(video.isPlaying) : false;
  const posMs = video
    ? Math.max(0, Math.round(Number(video.positionSec ?? 0) * 1000))
    : 0;
  const computedStartedAtMs = video
    ? isPlaying
      ? Math.max(
          0,
          video.positionSec !== undefined
            ? Math.round((video.updatedAtMs ?? nowMs) - posMs)
            : Math.round(video.startedAtMs || nowMs)
        )
      : posMs
    : 0;

  const payloadValue: LiveRoomYouTubeState | null = video
    ? {
        videoId: video.videoId.trim(),
        title: video.title.trim().slice(0, 160) || 'YouTube Video',
        channelTitle: video.channelTitle.trim().slice(0, 100),
        thumbnailUrl:
          video.thumbnailUrl.startsWith('https://')
            ? video.thumbnailUrl.slice(0, 512)
            : `https://i.ytimg.com/vi/${video.videoId.trim()}/hqdefault.jpg`,
        startedByUid: video.startedByUid.trim() || auth.currentUser.uid,
        isPlaying,
        startedAtMs: computedStartedAtMs,
      }
    : null;

  if (payloadValue && !YOUTUBE_VIDEO_ID_RE.test(payloadValue.videoId)) {
    throw new Error('Invalid YouTube video ID.');
  }

  try {
    await updateDoc(doc(db, 'liveRooms', roomId), {
      youtubeVideo: payloadValue,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return false;
    }
    return false;
  }
}
