import { useSyncExternalStore } from 'react';
import { BoundedDedupeSet } from './networkClient';
import { performanceManager } from './performanceManager';

export type GiftVideoEffectType = 'rose_bouquet' | 'supercar';

export interface QueuedGiftInput {
  key: string;
  roomId: string;
  senderUid?: string;
  senderName: string;
  receiverName: string;
  diamonds: number;
  giftEffect: GiftVideoEffectType;
  priority?: number;
}

export interface ManagedGiftEvent {
  key: string;
  roomId: string;
  senderUid?: string;
  senderName: string;
  receiverName: string;
  diamonds: number;
  totalDiamonds: number;
  comboCount: number;
  giftEffect: GiftVideoEffectType;
  priority: number;
  enqueuedAt: number;
}

export interface GiftAnimationSnapshot {
  activeGift: ManagedGiftEvent | null;
  upcomingEffect: GiftVideoEffectType | null;
  queueLength: number;
}

const DEFAULT_PRIORITY: Record<GiftVideoEffectType, number> = {
  rose_bouquet: 10,
  supercar: 25,
};

// Standard gifts promoted if waiting longer than 14s so premium gifts never cause indefinite starvation
const AGING_PROMOTION_MS = 14000;
const AGING_BONUS = 20;
const MAX_QUEUE_SIZE = 40;

class GiftAnimationManager {
  private activeGift: ManagedGiftEvent | null = null;
  private queue: ManagedGiftEvent[] = [];
  private seenKeys = new BoundedDedupeSet<string>(500);
  private listeners = new Set<() => void>();
  private activeRoomId: string | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private snapshot: GiftAnimationSnapshot = {
    activeGift: null,
    upcomingEffect: null,
    queueLength: 0,
  };

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): GiftAnimationSnapshot => this.snapshot;

  private updateSnapshot(): void {
    const upcomingEffect = this.queue.length > 0 ? this.queue[0].giftEffect : null;
    this.snapshot = {
      activeGift: this.activeGift,
      upcomingEffect,
      queueLength: this.queue.length,
    };
    performanceManager.reportGiftQueueLength(this.queue.length + (this.activeGift ? 1 : 0));
    for (const listener of this.listeners) {
      listener();
    }
  }

  private clearWatchdog(): void {
    if (this.watchdogTimer !== null) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private armWatchdog(gift: ManagedGiftEvent): void {
    this.clearWatchdog();
    const maxPlayMs = gift.giftEffect === 'supercar' ? 13500 : 10500;
    this.watchdogTimer = setTimeout(() => {
      if (this.activeGift?.key === gift.key) {
        this.completeActive(gift.key);
      }
    }, maxPlayMs);
  }

  setRoom(roomId: string | null): void {
    if (this.activeRoomId === roomId) return;
    this.activeRoomId = roomId;
    this.reset();
  }

  enqueue(input: QueuedGiftInput): boolean {
    if (!input.key) return false;
    if (this.activeRoomId && input.roomId !== this.activeRoomId) {
      return false;
    }
    if (!this.seenKeys.add(input.key)) {
      return false;
    }

    const now = Date.now();
    const priority = input.priority ?? DEFAULT_PRIORITY[input.giftEffect];
    const senderMatchKey = (input.senderUid || input.senderName).trim().toLowerCase();
    const receiverMatchKey = input.receiverName.trim().toLowerCase();

    // Visual combo grouping on pending queued items from the same sender->receiver->effect
    // Note: actual diamond deductions & DB gift transaction records already fired independently!
    const existingQueued = this.queue.find(
      (q) =>
        q.roomId === input.roomId &&
        q.giftEffect === input.giftEffect &&
        (q.senderUid || q.senderName).trim().toLowerCase() === senderMatchKey &&
        q.receiverName.trim().toLowerCase() === receiverMatchKey
    );

    if (existingQueued) {
      existingQueued.comboCount += 1;
      existingQueued.totalDiamonds += input.diamonds;
      existingQueued.priority = Math.max(existingQueued.priority, priority);
      this.updateSnapshot();
      return true;
    }

    // Also allow combo badge accumulation if same gift is currently playing and queue has nothing ahead
    if (
      this.activeGift &&
      this.queue.length === 0 &&
      this.activeGift.roomId === input.roomId &&
      this.activeGift.giftEffect === input.giftEffect &&
      (this.activeGift.senderUid || this.activeGift.senderName).trim().toLowerCase() === senderMatchKey &&
      this.activeGift.receiverName.trim().toLowerCase() === receiverMatchKey
    ) {
      this.activeGift = {
        ...this.activeGift,
        comboCount: this.activeGift.comboCount + 1,
        totalDiamonds: this.activeGift.totalDiamonds + input.diamonds,
      };
      this.updateSnapshot();
      return true;
    }

    const item: ManagedGiftEvent = {
      key: input.key,
      roomId: input.roomId,
      senderUid: input.senderUid,
      senderName: input.senderName,
      receiverName: input.receiverName,
      diamonds: input.diamonds,
      totalDiamonds: input.diamonds,
      comboCount: 1,
      giftEffect: input.giftEffect,
      priority,
      enqueuedAt: now,
    };

    if (!this.activeGift) {
      this.activeGift = item;
      this.armWatchdog(item);
      this.updateSnapshot();
      return true;
    }

    // Bounded queue drop-oldest-standard safeguard if flooded
    if (this.queue.length >= MAX_QUEUE_SIZE) {
      const lowestIdx = this.queue.findIndex((q) => q.giftEffect !== 'supercar');
      if (lowestIdx >= 0) {
        this.queue.splice(lowestIdx, 1);
      } else {
        this.queue.shift();
      }
    }

    this.queue.push(item);
    this.updateSnapshot();
    return true;
  }

  private pickNextIndex(now: number): number {
    if (this.queue.length === 0) return -1;
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < this.queue.length; i += 1) {
      const item = this.queue[i];
      const waitedMs = now - item.enqueuedAt;
      const agingBoost = waitedMs >= AGING_PROMOTION_MS ? AGING_BONUS : 0;
      const score = item.priority + agingBoost;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  completeActive(completedKey: string): void {
    if (!this.activeGift || this.activeGift.key !== completedKey) return;
    this.clearWatchdog();
    const nextIdx = this.pickNextIndex(Date.now());
    if (nextIdx >= 0) {
      const [nextItem] = this.queue.splice(nextIdx, 1);
      this.activeGift = nextItem;
      this.armWatchdog(nextItem);
    } else {
      this.activeGift = null;
    }
    this.updateSnapshot();
  }

  cancelKey(key: string): void {
    if (!key) return;
    if (this.activeGift?.key === key) {
      this.completeActive(key);
      return;
    }
    const nextQueue = this.queue.filter((q) => q.key !== key);
    if (nextQueue.length !== this.queue.length) {
      this.queue = nextQueue;
      this.updateSnapshot();
    }
  }

  clearRoom(roomId: string): void {
    let changed = false;
    if (this.activeGift?.roomId === roomId) {
      this.clearWatchdog();
      this.activeGift = null;
      changed = true;
    }
    const filtered = this.queue.filter((q) => q.roomId !== roomId);
    if (filtered.length !== this.queue.length) {
      this.queue = filtered;
      changed = true;
    }
    if (!this.activeGift && this.queue.length > 0) {
      const nextIdx = this.pickNextIndex(Date.now());
      if (nextIdx >= 0) {
        const [nextItem] = this.queue.splice(nextIdx, 1);
        this.activeGift = nextItem;
        this.armWatchdog(nextItem);
        changed = true;
      }
    }
    if (changed) {
      this.updateSnapshot();
    }
  }

  reset(): void {
    this.clearWatchdog();
    const hadState = this.activeGift !== null || this.queue.length > 0;
    this.activeGift = null;
    this.queue = [];
    this.seenKeys.clear();
    if (hadState) {
      this.updateSnapshot();
    } else {
      performanceManager.reportGiftQueueLength(0);
    }
  }
}

export const giftAnimationManager = new GiftAnimationManager();

export function useGiftAnimationState(): GiftAnimationSnapshot {
  return useSyncExternalStore(
    giftAnimationManager.subscribe,
    giftAnimationManager.getSnapshot,
    giftAnimationManager.getSnapshot
  );
}
