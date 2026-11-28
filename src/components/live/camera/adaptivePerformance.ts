import { performanceManager } from '../../../utils/performanceManager';

export type PerformanceTier = 'high' | 'balanced' | 'eco';

export interface AdaptiveBudget {
  tier: PerformanceTier;
  maxCanvasDimension: number;
  faceDetectIntervalMs: number;
  segmentIntervalMs: number;
  enableHighResBeautyPass: boolean;
}

const BUDGETS: Record<PerformanceTier, AdaptiveBudget> = {
  high: {
    tier: 'high',
    maxCanvasDimension: 480,
    faceDetectIntervalMs: 55,
    segmentIntervalMs: 66,
    enableHighResBeautyPass: true,
  },
  balanced: {
    tier: 'balanced',
    maxCanvasDimension: 384,
    faceDetectIntervalMs: 95,
    segmentIntervalMs: 110,
    enableHighResBeautyPass: true,
  },
  eco: {
    tier: 'eco',
    maxCanvasDimension: 320,
    faceDetectIntervalMs: 150,
    segmentIntervalMs: 165,
    enableHighResBeautyPass: false,
  },
};

function detectInitialTier(): PerformanceTier {
  const globalTier = performanceManager.getTier();
  if (globalTier === 'low') return 'eco';
  if (globalTier === 'balanced') return 'balanced';
  return 'high';
}

export class AdaptivePerformanceController {
  private tier: PerformanceTier;
  private emaFrameMs = 16;
  private emaAiMs = 10;
  private sampleCount = 0;
  private lastSwitchMs = 0;

  constructor(initialTier?: PerformanceTier) {
    this.tier = initialTier ?? detectInitialTier();
  }

  getBudget(): AdaptiveBudget {
    if (performanceManager.getTier() === 'low' && this.tier !== 'eco') {
      return BUDGETS.eco;
    }
    return BUDGETS[this.tier];
  }

  recordFrameCost(durationMs: number, nowMs: number): void {
    if (!Number.isFinite(durationMs) || durationMs < 0) return;
    this.emaFrameMs = this.emaFrameMs * 0.88 + durationMs * 0.12;
    this.sampleCount += 1;
    this.evaluate(nowMs);
  }

  recordAiCost(durationMs: number, nowMs: number): void {
    if (!Number.isFinite(durationMs) || durationMs < 0) return;
    this.emaAiMs = this.emaAiMs * 0.82 + durationMs * 0.18;
    this.evaluate(nowMs);
  }

  private evaluate(nowMs: number): void {
    if (this.sampleCount < 18) return;
    if (nowMs - this.lastSwitchMs < 3500) return;

    if (this.emaFrameMs > 28 || this.emaAiMs > 34) {
      if (this.tier === 'high') {
        this.tier = 'balanced';
        this.lastSwitchMs = nowMs;
      } else if (this.tier === 'balanced') {
        this.tier = 'eco';
        this.lastSwitchMs = nowMs;
      }
      performanceManager.reportFrameFpsSample(1000 / Math.max(16, this.emaFrameMs));
    } else if (this.emaFrameMs < 13 && this.emaAiMs < 14) {
      if (this.tier === 'eco') {
        this.tier = 'balanced';
        this.lastSwitchMs = nowMs;
      } else if (this.tier === 'balanced') {
        this.tier = 'high';
        this.lastSwitchMs = nowMs;
      }
    }
  }
}
