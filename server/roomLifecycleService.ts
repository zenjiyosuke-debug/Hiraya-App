import {
  commitFirestoreWrites,
  fetchFirestoreDocument,
  getFirestoreDocName,
  getServiceAccountAccessToken,
  HttpError,
  verifyApprovedMemberProfile,
  type VerifiedMemberIdentity,
} from './authAndConfig.ts';
import {
  clearRoomKicksInMemory,
  markUserKickedInMemory,
} from './roomState.ts';
import { discoveryAndPkEngine } from './discoveryAndPkService.ts';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_ROOM_ID_RE = /^[a-zA-Z0-9_-]{2,64}$/;
const HEARTBEAT_TIMEOUT_MS = 30_000;
const WATCHDOG_INTERVAL_MS = 10_000;

interface HostHeartbeatEntry {
  roomId: string;
  hostUid: string;
  rawToken: string;
  lastSeenMs: number;
}

const activeRoomHeartbeats = new Map<string, HostHeartbeatEntry>();
let watchdogTimer: ReturnType<typeof setInterval> | null = null;

function validateRoomId(roomId: string): string {
  const clean = String(roomId || '').trim();
  if (!VALID_ROOM_ID_RE.test(clean)) {
    throw new HttpError(400, 'Invalid live room ID.');
  }
  return clean;
}

export async function endHostedLiveRoomFromServer(
  roomId: string,
  hostRawToken?: string
): Promise<boolean> {
  const cleanRoomId = validateRoomId(roomId);
  activeRoomHeartbeats.delete(cleanRoomId);
  discoveryAndPkEngine.endRoom(cleanRoomId);

  const saToken = await getServiceAccountAccessToken().catch(() => null);
  const authToken = saToken || (hostRawToken ? hostRawToken.trim() : '');
  if (!authToken) return false;

  const existing = await fetchFirestoreDocument(
    `liveRooms/${cleanRoomId}`,
    authToken
  ).catch(() => null);
  if (!existing || existing.isActive === false) {
    clearRoomKicksInMemory(cleanRoomId);
    return true;
  }

  const docName = getFirestoreDocName(`liveRooms/${cleanRoomId}`);
  await commitFirestoreWrites(
    [
      {
        update: {
          name: docName,
          fields: {
            isActive: { booleanValue: false },
          },
        },
        updateMask: {
          fieldPaths: ['isActive', 'updatedAt'],
        },
        updateTransforms: [
          {
            fieldPath: 'updatedAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
        currentDocument: {
          exists: true,
        },
      },
    ],
    authToken
  );

  clearRoomKicksInMemory(cleanRoomId);
  return true;
}

export async function recordHostHeartbeat(
  identity: VerifiedMemberIdentity,
  roomId: string
): Promise<{ ok: true; timeoutMs: number }> {
  const cleanRoomId = validateRoomId(roomId);
  const existingEntry = activeRoomHeartbeats.get(cleanRoomId);

  if (!existingEntry || existingEntry.hostUid !== identity.uid) {
    const room = await fetchFirestoreDocument(
      `liveRooms/${cleanRoomId}`,
      identity.rawToken
    );
    if (!room) {
      throw new HttpError(404, 'Live room does not exist.');
    }
    if (!room.isActive) {
      throw new HttpError(409, 'This live room has already ended.');
    }
    if (String(room.hostUid || '') !== identity.uid) {
      throw new HttpError(403, 'Only the room host can send host heartbeats.');
    }
  }

  if (activeRoomHeartbeats.size >= 1000 && !activeRoomHeartbeats.has(cleanRoomId)) {
    const oldestKey = activeRoomHeartbeats.keys().next().value;
    if (oldestKey) activeRoomHeartbeats.delete(oldestKey);
  }

  activeRoomHeartbeats.set(cleanRoomId, {
    roomId: cleanRoomId,
    hostUid: identity.uid,
    rawToken: identity.rawToken,
    lastSeenMs: Date.now(),
  });

  discoveryAndPkEngine.touchRoom(cleanRoomId, identity.uid);

  return { ok: true, timeoutMs: HEARTBEAT_TIMEOUT_MS };
}

export async function handleEndRoomRequest(
  identity: VerifiedMemberIdentity,
  roomId: string
): Promise<{ ok: true; alreadyEnded?: boolean }> {
  const cleanRoomId = validateRoomId(roomId);
  const [member, room] = await Promise.all([
    verifyApprovedMemberProfile(identity),
    fetchFirestoreDocument(`liveRooms/${cleanRoomId}`, identity.rawToken),
  ]);

  if (!room || room.isActive === false) {
    activeRoomHeartbeats.delete(cleanRoomId);
    discoveryAndPkEngine.endRoom(cleanRoomId);
    clearRoomKicksInMemory(cleanRoomId);
    return { ok: true, alreadyEnded: true };
  }

  const hostUid = String(room.hostUid || '');
  if (hostUid !== member.uid && !member.isAdmin) {
    throw new HttpError(403, 'Only the room host can end this live room.');
  }

  await endHostedLiveRoomFromServer(cleanRoomId, identity.rawToken);
  return { ok: true };
}

export async function handleKickFromRoomRequest(
  identity: VerifiedMemberIdentity,
  roomId: string,
  body: { targetUid?: unknown }
): Promise<{ ok: true; roomId: string; targetUid: string }> {
  const cleanRoomId = validateRoomId(roomId);
  const targetUid = typeof body.targetUid === 'string' ? body.targetUid.trim() : '';
  if (!VALID_ID_RE.test(targetUid)) {
    throw new HttpError(400, 'Invalid target user ID.');
  }

  const [member, room] = await Promise.all([
    verifyApprovedMemberProfile(identity),
    fetchFirestoreDocument(`liveRooms/${cleanRoomId}`, identity.rawToken),
  ]);

  if (!room || room.isActive === false) {
    throw new HttpError(404, 'Live room is no longer active.');
  }

  const hostUid = String(room.hostUid || '');
  const adminIds = Array.isArray(room.adminIds)
    ? room.adminIds.filter((id): id is string => typeof id === 'string')
    : [];
  const isModerator =
    hostUid === member.uid || adminIds.includes(member.uid) || member.isAdmin;
  if (!isModerator) {
    throw new HttpError(
      403,
      'Only the room host or a room admin can kick users from this live room.'
    );
  }
  if (targetUid === hostUid) {
    throw new HttpError(403, 'The room host cannot be kicked.');
  }
  if (targetUid === member.uid) {
    throw new HttpError(400, 'You cannot kick yourself.');
  }

  markUserKickedInMemory(cleanRoomId, targetUid);

  // Best-effort persist kickedUids on room document using Service Account (or moderator token if rules allow)
  try {
    const saToken = await getServiceAccountAccessToken().catch(() => null);
    const writeToken = saToken || identity.rawToken;
    const prevKicked = Array.isArray(room.kickedUids)
      ? room.kickedUids.filter((id): id is string => typeof id === 'string')
      : [];
    if (!prevKicked.includes(targetUid) && prevKicked.length < 200) {
      const nextKicked = [...prevKicked, targetUid];
      await commitFirestoreWrites(
        [
          {
            update: {
              name: getFirestoreDocName(`liveRooms/${cleanRoomId}`),
              fields: {
                kickedUids: {
                  arrayValue: {
                    values: nextKicked.map((u) => ({ stringValue: u })),
                  },
                },
              },
            },
            updateMask: {
              fieldPaths: ['kickedUids', 'updatedAt'],
            },
            updateTransforms: [
              {
                fieldPath: 'updatedAt',
                setToServerValue: 'REQUEST_TIME',
              },
            ],
            currentDocument: { exists: true },
          },
        ],
        writeToken
      );
    }
  } catch {
    // Non-fatal: system kick marker + in-memory block remain enforced
  }

  return { ok: true, roomId: cleanRoomId, targetUid };
}

export function startHostHeartbeatWatchdog(): void {
  if (watchdogTimer) return;
  watchdogTimer = setInterval(() => {
    const now = Date.now();
    for (const [roomId, entry] of activeRoomHeartbeats.entries()) {
      if (now - entry.lastSeenMs > HEARTBEAT_TIMEOUT_MS) {
        activeRoomHeartbeats.delete(roomId);
        void endHostedLiveRoomFromServer(roomId, entry.rawToken).catch(() => {});
      }
    }
  }, WATCHDOG_INTERVAL_MS);
  watchdogTimer.unref?.();
}
