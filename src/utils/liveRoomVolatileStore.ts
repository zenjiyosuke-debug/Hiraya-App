import { useSyncExternalStore } from 'react';

/**
 * External store isolating ultra-volatile LiveRoom state (audio speaking levels,
 * heart tap bursts) so updates ONLY re-render the specific subscribed avatar ring
 * or counter pill instead of the entire 11,000-line LiveRoomsSection tree.
 */
class LiveRoomVolatileStore {
  private speakingLevels: Record<string, number> = {};
  private speakingListeners = new Set<() => void>();
  private heartTapCount = 0;
  private unflushedHearts = 0;
  private heartListeners = new Set<() => void>();

  setSpeakingLevels(next: Record<string, number>): void {
    const prevKeys = Object.keys(this.speakingLevels);
    const nextKeys = Object.keys(next);
    if (prevKeys.length === 0 && nextKeys.length === 0) return;

    let changed = prevKeys.length !== nextKeys.length;
    if (!changed) {
      for (const k of nextKeys) {
        if (Math.abs((this.speakingLevels[k] ?? 0) - next[k]) >= 0.03) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;

    this.speakingLevels = next;
    for (const listener of this.speakingListeners) {
      listener();
    }
  }

  getSpeakingLevel(uid: string | null | undefined): number {
    if (!uid) return 0;
    return this.speakingLevels[uid] ?? 0;
  }

  isSpeaking(uid: string | null | undefined, threshold = 0.06): boolean {
    return this.getSpeakingLevel(uid) > threshold;
  }

  subscribeSpeaking = (listener: () => void): (() => void) => {
    this.speakingListeners.add(listener);
    return () => {
      this.speakingListeners.delete(listener);
    };
  };

  setHeartState(heartTapCount: number, unflushedHearts: number): void {
    if (
      this.heartTapCount === heartTapCount &&
      this.unflushedHearts === unflushedHearts
    ) {
      return;
    }
    this.heartTapCount = heartTapCount;
    this.unflushedHearts = unflushedHearts;
    for (const listener of this.heartListeners) {
      listener();
    }
  }

  incrementHeartTap(by = 1): void {
    this.heartTapCount += by;
    this.unflushedHearts += by;
    for (const listener of this.heartListeners) {
      listener();
    }
  }

  consumeUnflushedHearts(): number {
    const pending = this.unflushedHearts;
    if (pending > 0) {
      this.unflushedHearts = 0;
      for (const listener of this.heartListeners) {
        listener();
      }
    }
    return pending;
  }

  getHeartTapCount = (): number => this.heartTapCount;
  getUnflushedHearts = (): number => this.unflushedHearts;

  subscribeHearts = (listener: () => void): (() => void) => {
    this.heartListeners.add(listener);
    return () => {
      this.heartListeners.delete(listener);
    };
  };

  reset(): void {
    const hadSpeaking = Object.keys(this.speakingLevels).length > 0;
    const hadHearts = this.heartTapCount !== 0 || this.unflushedHearts !== 0;
    this.speakingLevels = {};
    this.heartTapCount = 0;
    this.unflushedHearts = 0;
    if (hadSpeaking) {
      for (const listener of this.speakingListeners) listener();
    }
    if (hadHearts) {
      for (const listener of this.heartListeners) listener();
    }
  }
}

export const liveRoomVolatileStore = new LiveRoomVolatileStore();

export function useSeatSpeakingLevel(uid: string | null | undefined): number {
  return useSyncExternalStore(
    liveRoomVolatileStore.subscribeSpeaking,
    () => liveRoomVolatileStore.getSpeakingLevel(uid),
    () => 0
  );
}

export function useIsUserSpeaking(uid: string | null | undefined, threshold = 0.06): boolean {
  return useSyncExternalStore(
    liveRoomVolatileStore.subscribeSpeaking,
    () => liveRoomVolatileStore.isSpeaking(uid, threshold),
    () => false
  );
}

export function useLiveHeartTapCount(): number {
  return useSyncExternalStore(
    liveRoomVolatileStore.subscribeHearts,
    liveRoomVolatileStore.getHeartTapCount,
    () => 0
  );
}
