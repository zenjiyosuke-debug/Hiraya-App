import { useSyncExternalStore } from 'react';

export type AppPerfTier = 'high' | 'balanced' | 'low';

export interface PerformanceSnapshot {
  tier: AppPerfTier;
  manualOverride: AppPerfTier | null;
  fps: number;
  droppedFrames: number;
  longTaskCount: number;
  memoryMb: number | null;
  giftQueueLength: number;
  apiLatencyAvgMs: number;
  apiErrorRate: number;
  livekitQuality: 'unknown' | 'excellent' | 'good' | 'poor';
  keyboardAdjustments: number;
  isAndroid: boolean;
  isLowEndHardware: boolean;
}

export interface VideoPublishProfile {
  width: number;
  height: number;
  frameRate: number;
  maxBitrate: number;
  simulcast: boolean;
}

export interface EffectsBudget {
  maxFlyingStickers: number;
  particleCount: number;
  frameIntervalMs: number;
  enableSparkParticles: boolean;
  maxGiftCanvasWidth: number;
  maxGiftDpr: number;
  preloadNextGiftAsset: boolean;
}

const STORAGE_KEY = 'hiraya_perf_tier_override_v1';

function detectDeviceHints(): { isAndroid: boolean; isLowEndHardware: boolean; initialTier: AppPerfTier } {
  if (typeof navigator === 'undefined') {
    return { isAndroid: false, isLowEndHardware: false, initialTier: 'high' };
  }
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isMobile = isAndroid || /iPhone|iPad|iPod|Mobile/i.test(ua);
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency || 4;
  const conn = (navigator as Navigator & {
    connection?: { effectiveType?: string; saveData?: boolean };
  }).connection;
  const saveData = Boolean(conn?.saveData);
  const slowNet = conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '3g';

  const isLowEndHardware =
    (typeof mem === 'number' && mem <= 3) ||
    cores <= 4 ||
    saveData ||
    slowNet ||
    (isAndroid && (typeof mem !== 'number' || mem <= 4));

  let initialTier: AppPerfTier = 'high';
  if (saveData || (typeof mem === 'number' && mem <= 2) || (isAndroid && cores <= 4 && typeof mem === 'number' && mem <= 3)) {
    initialTier = 'low';
  } else if (isMobile || isLowEndHardware) {
    initialTier = 'balanced';
  }
  return { isAndroid, isLowEndHardware, initialTier };
}

function readStoredOverride(): AppPerfTier | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'high' || raw === 'balanced' || raw === 'low') return raw;
  } catch {
    // Ignore storage read restrictions
  }
  return null;
}

class PerformanceManager {
  private snapshot: PerformanceSnapshot;
  private listeners = new Set<() => void>();
  private started = false;
  private rafId = 0;
  private lastRafTs = 0;
  private frameCounter = 0;
  private windowStartTs = 0;
  private droppedInWindow = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  private lastTierSwitchTs = 0;
  private longTaskObserver: PerformanceObserver | null = null;
  private apiSamples: { ms: number; ok: boolean }[] = [];
  private memoryTimerId = 0;

  constructor() {
    const hints = detectDeviceHints();
    const override = readStoredOverride();
    this.snapshot = {
      tier: override ?? hints.initialTier,
      manualOverride: override,
      fps: 60,
      droppedFrames: 0,
      longTaskCount: 0,
      memoryMb: null,
      giftQueueLength: 0,
      apiLatencyAvgMs: 0,
      apiErrorRate: 0,
      livekitQuality: 'unknown',
      keyboardAdjustments: 0,
      isAndroid: hints.isAndroid,
      isLowEndHardware: hints.isLowEndHardware,
    };
    this.syncDocumentAttribute();
  }

  private syncDocumentAttribute(): void {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.perfTier = this.snapshot.tier;
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (!this.started && typeof window !== 'undefined') {
      this.start();
    }
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): PerformanceSnapshot => this.snapshot;

  getTier(): AppPerfTier {
    return this.snapshot.tier;
  }

  start(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    this.syncDocumentAttribute();

    const startLoop = () => {
      if (this.rafId || document.hidden) return;
      this.lastRafTs = performance.now();
      this.windowStartTs = this.lastRafTs;
      this.frameCounter = 0;
      this.droppedInWindow = 0;
      const tick = (now: number) => {
        if (document.hidden) {
          this.rafId = 0;
          return;
        }
        const delta = now - this.lastRafTs;
        this.lastRafTs = now;
        this.frameCounter += 1;
        if (delta > 36) {
          this.droppedInWindow += Math.min(10, Math.floor(delta / 16.7) - 1);
        }

        const elapsed = now - this.windowStartTs;
        if (elapsed >= 1200) {
          const fps = Math.min(60, Math.max(1, Math.round((this.frameCounter * 1000) / elapsed)));
          const totalDropped = this.snapshot.droppedFrames + this.droppedInWindow;
          this.frameCounter = 0;
          this.droppedInWindow = 0;
          this.windowStartTs = now;
          this.evaluateFps(fps, totalDropped, now);
        }
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (this.rafId) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    if (typeof PerformanceObserver !== 'undefined') {
      try {
        const supported = PerformanceObserver.supportedEntryTypes || [];
        if (supported.includes('longtask')) {
          this.longTaskObserver = new PerformanceObserver((list) => {
            const count = list.getEntries().length;
            if (count > 0) {
              this.snapshot = {
                ...this.snapshot,
                longTaskCount: this.snapshot.longTaskCount + count,
              };
            }
          });
          this.longTaskObserver.observe({ entryTypes: ['longtask'] });
        }
      } catch {
        // Longtask observer unsupported
      }
    }

    this.memoryTimerId = window.setInterval(() => {
      const perfMem = (performance as Performance & {
        memory?: { usedJSHeapSize: number };
      }).memory;
      if (perfMem && Number.isFinite(perfMem.usedJSHeapSize)) {
        const mb = Math.round(perfMem.usedJSHeapSize / (1024 * 1024));
        if (mb !== this.snapshot.memoryMb) {
          this.snapshot = { ...this.snapshot, memoryMb: mb };
        }
      }
    }, 10000);

    if (!document.hidden) {
      startLoop();
    }
  }

  private evaluateFps(fps: number, totalDropped: number, now: number): void {
    let nextTier = this.snapshot.tier;
    if (!this.snapshot.manualOverride) {
      if (fps < 28) {
        this.lowFpsStreak += 1;
        this.highFpsStreak = 0;
      } else if (fps >= 50) {
        this.highFpsStreak += 1;
        this.lowFpsStreak = 0;
      } else {
        this.lowFpsStreak = Math.max(0, this.lowFpsStreak - 1);
      }

      if (now - this.lastTierSwitchTs >= 4500) {
        if (this.lowFpsStreak >= 2) {
          nextTier = nextTier === 'high' ? 'balanced' : 'low';
          this.lowFpsStreak = 0;
          this.lastTierSwitchTs = now;
        } else if (this.highFpsStreak >= 5 && !this.snapshot.isLowEndHardware) {
          if (nextTier === 'low') nextTier = 'balanced';
          else if (nextTier === 'balanced' && !this.snapshot.isAndroid) nextTier = 'high';
          this.highFpsStreak = 0;
          this.lastTierSwitchTs = now;
        }
      }
    }

    const tierChanged = nextTier !== this.snapshot.tier;
    const fpsDelta = Math.abs(fps - this.snapshot.fps);
    if (!tierChanged && fpsDelta < 3 && totalDropped === this.snapshot.droppedFrames) {
      return;
    }

    this.snapshot = {
      ...this.snapshot,
      tier: nextTier,
      fps,
      droppedFrames: totalDropped,
    };
    if (tierChanged) {
      this.syncDocumentAttribute();
      this.emit();
    }
  }

  setManualTier(tier: AppPerfTier | null): void {
    try {
      if (typeof window !== 'undefined') {
        if (tier) window.localStorage.setItem(STORAGE_KEY, tier);
        else window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage error
    }
    const resolved = tier ?? detectDeviceHints().initialTier;
    this.snapshot = {
      ...this.snapshot,
      manualOverride: tier,
      tier: resolved,
    };
    this.syncDocumentAttribute();
    this.emit();
  }

  reportFrameFpsSample(fps: number): void {
    this.evaluateFps(Math.max(1, Math.min(60, Math.round(fps))), this.snapshot.droppedFrames, performance.now());
  }

  reportApiRequest(durationMs: number, ok: boolean): void {
    this.apiSamples.push({ ms: Math.max(0, durationMs), ok });
    if (this.apiSamples.length > 30) {
      this.apiSamples.shift();
    }
    let totalMs = 0;
    let errors = 0;
    for (const s of this.apiSamples) {
      totalMs += s.ms;
      if (!s.ok) errors += 1;
    }
    this.snapshot = {
      ...this.snapshot,
      apiLatencyAvgMs: Math.round(totalMs / this.apiSamples.length),
      apiErrorRate: Number((errors / this.apiSamples.length).toFixed(2)),
    };
  }

  reportGiftQueueLength(length: number): void {
    if (this.snapshot.giftQueueLength === length) return;
    this.snapshot = { ...this.snapshot, giftQueueLength: length };
  }

  reportLiveKitQuality(quality: 'unknown' | 'excellent' | 'good' | 'poor'): void {
    if (this.snapshot.livekitQuality === quality) return;
    let nextTier = this.snapshot.tier;
    if (!this.snapshot.manualOverride && quality === 'poor' && nextTier === 'high') {
      nextTier = 'balanced';
    }
    const tierChanged = nextTier !== this.snapshot.tier;
    this.snapshot = {
      ...this.snapshot,
      livekitQuality: quality,
      tier: nextTier,
    };
    if (tierChanged) {
      this.syncDocumentAttribute();
      this.emit();
    }
  }

  reportKeyboardAdjustment(): void {
    this.snapshot = {
      ...this.snapshot,
      keyboardAdjustments: this.snapshot.keyboardAdjustments + 1,
    };
  }

  getRecommendedVideoProfile(isMultiGuest = false): VideoPublishProfile {
    const tier = this.snapshot.tier;
    if (tier === 'low') {
      return isMultiGuest
        ? { width: 320, height: 240, frameRate: 18, maxBitrate: 380_000, simulcast: false }
        : { width: 480, height: 360, frameRate: 20, maxBitrate: 620_000, simulcast: false };
    }
    if (tier === 'balanced') {
      return isMultiGuest
        ? { width: 480, height: 360, frameRate: 24, maxBitrate: 650_000, simulcast: false }
        : { width: 640, height: 480, frameRate: 24, maxBitrate: 1_050_000, simulcast: true };
    }
    return isMultiGuest
      ? { width: 640, height: 480, frameRate: 24, maxBitrate: 900_000, simulcast: true }
      : { width: 720, height: 540, frameRate: 30, maxBitrate: 1_350_000, simulcast: true };
  }

  getEffectsBudget(): EffectsBudget {
    const tier = this.snapshot.tier;
    if (tier === 'low') {
      return {
        maxFlyingStickers: 4,
        particleCount: 6,
        frameIntervalMs: 55,
        enableSparkParticles: false,
        maxGiftCanvasWidth: 360,
        maxGiftDpr: 1,
        preloadNextGiftAsset: false,
      };
    }
    if (tier === 'balanced') {
      return {
        maxFlyingStickers: 6,
        particleCount: 10,
        frameIntervalMs: 42,
        enableSparkParticles: true,
        maxGiftCanvasWidth: 460,
        maxGiftDpr: 1.15,
        preloadNextGiftAsset: true,
      };
    }
    return {
      maxFlyingStickers: 9,
      particleCount: 16,
      frameIntervalMs: 33,
      enableSparkParticles: true,
      maxGiftCanvasWidth: 540,
      maxGiftDpr: 1.35,
      preloadNextGiftAsset: true,
    };
  }

  dispose(): void {
    if (this.rafId) window.cancelAnimationFrame(this.rafId);
    if (this.memoryTimerId) window.clearInterval(this.memoryTimerId);
    this.longTaskObserver?.disconnect();
    this.started = false;
  }
}

export const performanceManager = new PerformanceManager();

export function usePerformanceTier(): AppPerfTier {
  return useSyncExternalStore(
    performanceManager.subscribe,
    () => performanceManager.getTier(),
    () => 'high'
  );
}

export function usePerformanceSnapshot(): PerformanceSnapshot {
  return useSyncExternalStore(
    performanceManager.subscribe,
    performanceManager.getSnapshot,
    performanceManager.getSnapshot
  );
}
