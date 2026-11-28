import { useSyncExternalStore } from 'react';
import { performanceManager } from './performanceManager';

export interface ViewportMetrics {
  stableHeightPx: number;
  visualHeightPx: number;
  keyboardInsetPx: number;
  overlayBottomInsetPx: number;
  isKeyboardOpen: boolean;
}

class ViewportStabilizer {
  private stableWidth = 0;
  private stableHeightPx = 0;
  private visualHeightPx = 720;
  private keyboardInsetPx = 0;
  private overlayBottomInsetPx = 0;
  private snapshot: ViewportMetrics = {
    stableHeightPx: 720,
    visualHeightPx: 720,
    keyboardInsetPx: 0,
    overlayBottomInsetPx: 0,
    isKeyboardOpen: false,
  };
  private listeners = new Set<() => void>();
  private activeSubscribers = 0;
  private rafId = 0;
  private cleanupListeners: (() => void) | null = null;

  private readRawWindowSize(): { width: number; height: number } {
    if (typeof window === 'undefined') return { width: 390, height: 844 };
    const docH = document.documentElement?.clientHeight || 0;
    const winH = window.innerHeight || 0;
    const vvH = window.visualViewport?.height || 0;
    return {
      width: window.innerWidth || document.documentElement?.clientWidth || 390,
      height: Math.max(docH, winH, vvH, 320),
    };
  }

  private applyCssVars(
    stableHeightPx: number,
    keyboardInsetPx: number,
    overlayBottomInsetPx: number
  ): void {
    if (typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--hiraya-stage-h', `${stableHeightPx}px`);
    rootStyle.setProperty('--hiraya-stable-h', `${stableHeightPx}px`);
    rootStyle.setProperty('--hiraya-kb-inset', `${keyboardInsetPx}px`);
    rootStyle.setProperty('--hiraya-overlay-kb-inset', `${overlayBottomInsetPx}px`);
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private recomputeNow = (): void => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;
    const raw = this.readRawWindowSize();

    // Update locked stage height ONLY on real viewport width / orientation changes,
    // or when visual viewport expands while keyboard is closed.
    const widthChanged = Math.abs(raw.width - this.stableWidth) > 2;
    if (this.stableHeightPx <= 0 || widthChanged) {
      this.stableWidth = raw.width;
      this.stableHeightPx = raw.height;
    }

    let kbInset = 0;
    let overlayInset = 0;
    const visualHeight = Math.round(vv ? vv.height : raw.height);

    if (vv) {
      const visibleBottom = vv.offsetTop + vv.height;
      const layoutViewportBottom =
        window.innerHeight || document.documentElement?.clientHeight || this.stableHeightPx;
      const totalInset = Math.round(this.stableHeightPx - vv.height);
      const rawOverlayInset = Math.round(layoutViewportBottom - visibleBottom);

      const activeEl = document.activeElement as HTMLElement | null;
      const isTextFocused = Boolean(
        activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.isContentEditable)
      );
      // Treat > 90px vertical shrinkage (especially with an active input) as soft keyboard
      if (totalInset > 90 || (isTextFocused && totalInset > 55)) {
        kbInset = Math.min(Math.round(this.stableHeightPx * 0.65), Math.max(0, totalInset));
        // Only translate a `fixed inset-0` overlay by the amount the layout viewport
        // bottom actually extends past the visual viewport bottom. When Android resizes
        // window.innerHeight to match the keyboard, rawOverlayInset is ~0 (avoiding double-shift).
        overlayInset = Math.min(kbInset, Math.max(0, rawOverlayInset));
      } else if (raw.height > this.stableHeightPx && totalInset <= 20) {
        this.stableHeightPx = raw.height;
      }
    }

    const isKeyboardOpen = kbInset > 60;
    const changed =
      Math.abs(kbInset - this.keyboardInsetPx) >= 2 ||
      Math.abs(overlayInset - this.overlayBottomInsetPx) >= 2 ||
      Math.abs(visualHeight - this.visualHeightPx) >= 2 ||
      Math.abs(this.stableHeightPx - this.snapshot.stableHeightPx) >= 2;

    if (!changed) return;

    if (kbInset !== this.keyboardInsetPx) {
      performanceManager.reportKeyboardAdjustment();
    }

    this.keyboardInsetPx = kbInset;
    this.overlayBottomInsetPx = overlayInset;
    this.visualHeightPx = visualHeight;
    this.applyCssVars(this.stableHeightPx, kbInset, overlayInset);
    this.snapshot = {
      stableHeightPx: this.stableHeightPx,
      visualHeightPx: visualHeight,
      keyboardInsetPx: kbInset,
      overlayBottomInsetPx: overlayInset,
      isKeyboardOpen,
    };
    this.emit();
  };

  private scheduleRecompute = (): void => {
    if (typeof window === 'undefined') return;
    if (this.rafId) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = 0;
      this.recomputeNow();
    });
  };

  private ensureAttached(): void {
    if (this.cleanupListeners || typeof window === 'undefined') return;
    const raw = this.readRawWindowSize();
    this.stableWidth = raw.width;
    this.stableHeightPx = raw.height;
    this.visualHeightPx = Math.round(window.visualViewport?.height || raw.height);
    this.overlayBottomInsetPx = 0;
    this.snapshot = {
      stableHeightPx: this.stableHeightPx,
      visualHeightPx: this.visualHeightPx,
      keyboardInsetPx: 0,
      overlayBottomInsetPx: 0,
      isKeyboardOpen: false,
    };
    this.applyCssVars(this.stableHeightPx, 0, 0);

    const vv = window.visualViewport;
    const onOrientationChange = () => {
      this.stableWidth = 0;
      this.scheduleRecompute();
      setTimeout(this.scheduleRecompute, 180);
    };

    vv?.addEventListener('resize', this.scheduleRecompute, { passive: true });
    vv?.addEventListener('scroll', this.scheduleRecompute, { passive: true });
    window.addEventListener('resize', this.scheduleRecompute, { passive: true });
    window.addEventListener('orientationchange', onOrientationChange, { passive: true });
    document.addEventListener('focusout', this.scheduleRecompute, { passive: true });

    this.cleanupListeners = () => {
      if (this.rafId) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      vv?.removeEventListener('resize', this.scheduleRecompute);
      vv?.removeEventListener('scroll', this.scheduleRecompute);
      window.removeEventListener('resize', this.scheduleRecompute);
      window.removeEventListener('orientationchange', onOrientationChange);
      document.removeEventListener('focusout', this.scheduleRecompute);
      this.cleanupListeners = null;
    };
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    this.activeSubscribers += 1;
    this.ensureAttached();
    return () => {
      this.listeners.delete(listener);
      this.activeSubscribers = Math.max(0, this.activeSubscribers - 1);
      if (this.activeSubscribers === 0 && this.cleanupListeners) {
        this.cleanupListeners();
      }
    };
  };

  getSnapshot = (): ViewportMetrics => this.snapshot;

  forceRefresh(): void {
    this.ensureAttached();
    this.recomputeNow();
  }
}

export const viewportStabilizer = new ViewportStabilizer();

export function useViewportMetrics(): ViewportMetrics {
  return useSyncExternalStore(
    viewportStabilizer.subscribe,
    viewportStabilizer.getSnapshot,
    viewportStabilizer.getSnapshot
  );
}

export function useKeyboardInsetPx(): number {
  return useSyncExternalStore(
    viewportStabilizer.subscribe,
    () => viewportStabilizer.getSnapshot().keyboardInsetPx,
    () => 0
  );
}
