const kickedByRoomId = new Map<string, Set<string>>();
const ROOM_KICK_CACHE_LIMIT = 500;

export function markUserKickedInMemory(roomId: string, uid: string): void {
  if (!roomId || !uid) return;
  let set = kickedByRoomId.get(roomId);
  if (!set) {
    if (kickedByRoomId.size >= ROOM_KICK_CACHE_LIMIT) {
      const oldest = kickedByRoomId.keys().next().value;
      if (oldest) kickedByRoomId.delete(oldest);
    }
    set = new Set<string>();
    kickedByRoomId.set(roomId, set);
  }
  set.add(uid);
}

export function isUserKickedInMemory(roomId: string, uid: string): boolean {
  if (!roomId || !uid) return false;
  return Boolean(kickedByRoomId.get(roomId)?.has(uid));
}

export function clearRoomKicksInMemory(roomId: string): void {
  if (!roomId) return;
  kickedByRoomId.delete(roomId);
}
