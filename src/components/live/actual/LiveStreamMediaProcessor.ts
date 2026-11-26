import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import {
  BeautyWebGLRenderer,
  acquireFaceLandmarker,
  extractFaceAnchors,
  hasActiveFaceFeatures,
  isBeautyFilterNeutral,
  type BeforeAfterMode,
  type FaceAnchors,
} from '../beautyEngine';
import {
  createEffectParticles,
  drawEffectsAndStickerFrame,
  type EffectParticle,
} from '../LiveEffectStickerOverlay';
import type {
  BeautyFilterConfig,
  LiveEffectConfig,
  LiveStickerConfig,
} from '../liveSetupTypes';

const INITIAL_ANCHORS: FaceAnchors = {
  detected: false,
  confidence: 0,
  faceCenter: { x: 0.5, y: 0.46 },
  faceWidth: 0.36,
  faceHeight: 0.48,
  rollAngle: 0,
  forehead: { x: 0.5, y: 0.24 },
  leftEye: { x: 0.42, y: 0.42 },
  rightEye: { x: 0.58, y: 0.42 },
  eyeWidth: 0.08,
  leftBrow: { x: 0.42, y: 0.36 },
  rightBrow: { x: 0.58, y: 0.36 },
  noseTip: { x: 0.5, y: 0.5 },
  noseBridge: { x: 0.5, y: 0.42 },
  mouthCenter: { x: 0.5, y: 0.6 },
  mouthWidth: 0.14,
  mouthHeight: 0.04,
  leftCheek: { x: 0.38, y: 0.53 },
  rightCheek: { x: 0.62, y: 0.53 },
  jawLeft: { x: 0.35, y: 0.58 },
  jawRight: { x: 0.65, y: 0.58 },
  chin: { x: 0.5, y: 0.68 },
};

export interface ProcessorVisualSettings {
  beautyFilter: BeautyFilterConfig;
  effectConfig: LiveEffectConfig;
  stickerConfig: LiveStickerConfig;
  filterCss: string;
  beforeAfterMode: BeforeAfterMode;
  splitPosition: number;
}

const TARGET_FRAME_INTERVAL_MS = 15; // ~60fps smooth video rendering
const MAX_PROCESSED_DIMENSION = 640;

export class LiveStreamMediaProcessor {
  private rawStream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private webglCanvas: HTMLCanvasElement | null = null;
  private compositeCanvas: HTMLCanvasElement | null = null;
  private compositeCtx: CanvasRenderingContext2D | null = null;
  private renderer: BeautyWebGLRenderer | null = null;
  private outputStream: MediaStream | null = null;
  private outputTrack: MediaStreamTrack | null = null;
  private landmarker: FaceLandmarker | null = null;
  private landmarkerRequested = false;
  private anchors: FaceAnchors = { ...INITIAL_ANCHORS };
  private particles: EffectParticle[] = createEffectParticles(24);
  private rafId = 0;
  private lastTs = 0;
  private lastRenderMs = 0;
  private lastDetectMs = 0;
  private lastDetectVideoTime = -1;
  private lastDrawnVideoTime = -1;
  private dirtySettings = true;
  private landmarkerTimer: number | null = null;
  private disposed = false;
  private usesPipeline = false;
  private facingMode: 'user' | 'environment' = 'user';
  private settings: ProcessorVisualSettings;

  constructor(initialSettings: ProcessorVisualSettings) {
    this.settings = initialSettings;
  }

  needsPipelineFor(settings: ProcessorVisualSettings): boolean {
    if (settings.beforeAfterMode !== 'off') return true;
    if (settings.beautyFilter.enabled && !isBeautyFilterNeutral(settings.beautyFilter)) {
      return true;
    }
    if (settings.effectConfig.enabled && settings.effectConfig.id !== 'none') {
      return true;
    }
    if (settings.stickerConfig.enabled && Boolean(settings.stickerConfig.id)) {
      return true;
    }
    if (settings.filterCss && settings.filterCss !== 'none') {
      return true;
    }
    return false;
  }

  isUsingPipeline(): boolean {
    return this.usesPipeline;
  }

  updateSettings(next: ProcessorVisualSettings): void {
    this.settings = next;
    this.dirtySettings = true;
    if (
      this.usesPipeline &&
      this.shouldUseFaceTracking() &&
      !this.landmarkerRequested &&
      !this.disposed
    ) {
      this.requestLandmarker();
    }
  }

  getAnchors(): FaceAnchors {
    return this.anchors;
  }

  getFacingMode(): 'user' | 'environment' {
    return this.facingMode;
  }

  private hasActiveOverlay(): boolean {
    const { effectConfig, stickerConfig } = this.settings;
    return (
      (effectConfig.enabled && effectConfig.id !== 'none') ||
      (stickerConfig.enabled && Boolean(stickerConfig.id))
    );
  }

  private needs2DCompositor(): boolean {
    if (this.hasActiveOverlay()) return true;
    const { filterCss, beforeAfterMode } = this.settings;
    return Boolean(filterCss && filterCss !== 'none' && beforeAfterMode !== 'original');
  }

  private shouldUseFaceTracking(): boolean {
    const { beautyFilter, effectConfig, stickerConfig } = this.settings;
    if (hasActiveFaceFeatures(beautyFilter)) return true;
    if (
      effectConfig.enabled &&
      (effectConfig.id === 'bunny_effects' ||
        effectConfig.id === 'cat_effects' ||
        effectConfig.id === 'fantasy_effects')
    ) {
      return true;
    }
    if (stickerConfig.enabled && Boolean(stickerConfig.id)) return true;
    return false;
  }

  private requestLandmarker(): void {
    if (this.landmarkerRequested || this.disposed) return;
    this.landmarkerRequested = true;
    void acquireFaceLandmarker().then((res) => {
      if (this.disposed) return;
      if (res.landmarker) {
        this.landmarker = res.landmarker;
        this.dirtySettings = true;
      }
    });
  }

  private async acquireRawCameraStream(
    facingMode: 'user' | 'environment'
  ): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera capture is unavailable in this browser.');
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode,
          width: { ideal: 720, max: 1280 },
          height: { ideal: 540, max: 720 },
          frameRate: { ideal: 60, max: 60 },
        },
      });
    } catch {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode,
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 },
          },
        });
      } catch {
        return navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode },
        });
      }
    }
  }

  private releaseRawStream(): void {
    if (this.rawStream) {
      this.rawStream.getTracks().forEach((t) => t.stop());
      this.rawStream = null;
    }
  }

  private computeNaturalCanvasSize(vw: number, vh: number): [number, number] {
    const safeW = Math.max(2, vw);
    const safeH = Math.max(2, vh);
    const maxEdge = Math.max(safeW, safeH);
    const scale = maxEdge > MAX_PROCESSED_DIMENSION ? MAX_PROCESSED_DIMENSION / maxEdge : 1;
    const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
    return [even(safeW * scale), even(safeH * scale)];
  }

  async start(facingMode: 'user' | 'environment' = 'user'): Promise<{
    track: MediaStreamTrack;
    usesPipeline: boolean;
  }> {
    if (this.disposed) {
      throw new Error('Media processor was disposed.');
    }
    this.facingMode = facingMode;
    this.releaseRawStream();

    const stream = await this.acquireRawCameraStream(facingMode);
    if (this.disposed) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error('Media processor stopped before camera start completed.');
    }
    this.rawStream = stream;

    const rawVideoTrack = stream.getVideoTracks()[0];
    if (!rawVideoTrack) {
      throw new Error('No camera video track detected.');
    }

    // Zero-overhead raw hardware passthrough when no beauty/effects/stickers are active
    if (!this.needsPipelineFor(this.settings)) {
      this.usesPipeline = false;
      this.outputTrack = rawVideoTrack;
      return { track: rawVideoTrack, usesPipeline: false };
    }

    const video = this.videoEl ?? document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.srcObject = stream;
    this.videoEl = video;

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      video.onloadedmetadata = done;
      window.setTimeout(done, 800);
    });
    await video.play().catch(() => {});

    const [targetW, targetH] = this.computeNaturalCanvasSize(
      video.videoWidth || 480,
      video.videoHeight || 640
    );

    const glCanvas = this.webglCanvas ?? document.createElement('canvas');
    glCanvas.width = targetW;
    glCanvas.height = targetH;
    this.webglCanvas = glCanvas;
    if (!this.renderer) {
      try {
        this.renderer = new BeautyWebGLRenderer(glCanvas);
      } catch {
        this.renderer = null;
      }
    }

    const require2D = this.needs2DCompositor() || !this.renderer;
    let captureTarget: HTMLCanvasElement | null = null;

    if (require2D) {
      const composite = this.compositeCanvas ?? document.createElement('canvas');
      composite.width = targetW;
      composite.height = targetH;
      this.compositeCanvas = composite;
      const ctx = composite.getContext('2d');
      if (ctx && typeof composite.captureStream === 'function') {
        this.compositeCtx = ctx;
        captureTarget = composite;
      }
    } else if (typeof glCanvas.captureStream === 'function') {
      // Direct WebGL2 capture avoids expensive GPU->CPU 2D canvas readback
      captureTarget = glCanvas;
    }

    if (!captureTarget) {
      this.usesPipeline = false;
      this.outputTrack = rawVideoTrack;
      return { track: rawVideoTrack, usesPipeline: false };
    }

    if (this.shouldUseFaceTracking() && !this.landmarkerRequested) {
      if (this.landmarkerTimer !== null) {
        window.clearTimeout(this.landmarkerTimer);
      }
      this.landmarkerTimer = window.setTimeout(() => {
        this.landmarkerTimer = null;
        this.requestLandmarker();
      }, 350);
    }

    if (!this.outputStream) {
      this.outputStream = captureTarget.captureStream(60);
    }
    const processedTrack = this.outputStream.getVideoTracks()[0];
    if (!processedTrack) {
      this.usesPipeline = false;
      this.outputTrack = rawVideoTrack;
      return { track: rawVideoTrack, usesPipeline: false };
    }
    this.usesPipeline = true;
    this.outputTrack = processedTrack;

    if (!this.rafId) {
      this.lastTs = performance.now();
      const tick = (now: number) => {
        if (this.disposed) return;
        this.renderFrame(now);
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    }

    return { track: processedTrack, usesPipeline: true };
  }

  async flipCamera(nextFacing: 'user' | 'environment'): Promise<MediaStreamTrack> {
    this.facingMode = nextFacing;
    const hadPipeline = Boolean(this.usesPipeline && this.outputStream);
    // Stop old hardware sensor first (Android cameras reject concurrent open sensors)
    this.releaseRawStream();
    await new Promise((r) => window.setTimeout(r, 90));

    const nextStream = await this.acquireRawCameraStream(nextFacing);
    if (this.disposed) {
      nextStream.getTracks().forEach((t) => t.stop());
      throw new Error('Media processor was disposed.');
    }
    this.rawStream = nextStream;
    const rawTrack = nextStream.getVideoTracks()[0];
    if (!rawTrack) {
      throw new Error('Unable to switch camera lens.');
    }

    if (this.videoEl) {
      this.videoEl.srcObject = nextStream;
      await this.videoEl.play().catch(() => {});
    }

    if (hadPipeline && this.outputTrack) {
      return this.outputTrack;
    }
    this.outputTrack = rawTrack;
    return rawTrack;
  }

  private renderFrame(now: number): void {
    const video = this.videoEl;
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      return;
    }

    if (!this.dirtySettings && now - this.lastRenderMs < TARGET_FRAME_INTERVAL_MS) {
      return;
    }

    const dt = Math.min(0.05, Math.max(0.004, (now - this.lastTs) / 1000));
    this.lastTs = now;
    const tSec = now / 1000;

    // Preserve exact native camera aspect ratio so output has zero zoom/crop distortion
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const [targetW, targetH] = this.computeNaturalCanvasSize(vw, vh);

    if (this.webglCanvas) {
      if (this.webglCanvas.width !== targetW || this.webglCanvas.height !== targetH) {
        this.webglCanvas.width = targetW;
        this.webglCanvas.height = targetH;
      }
    }
    if (this.compositeCanvas) {
      if (
        this.compositeCanvas.width !== targetW ||
        this.compositeCanvas.height !== targetH
      ) {
        this.compositeCanvas.width = targetW;
        this.compositeCanvas.height = targetH;
      }
    }

    // Throttle MediaPipe landmark inference to ~12fps when face features are enabled
    if (
      this.landmarker &&
      this.shouldUseFaceTracking() &&
      now - this.lastDetectMs >= 85 &&
      video.currentTime !== this.lastDetectVideoTime
    ) {
      this.lastDetectMs = now;
      this.lastDetectVideoTime = video.currentTime;
      try {
        const res = this.landmarker.detectForVideo(video, now);
        this.anchors = extractFaceAnchors(res.faceLandmarks?.[0], this.anchors);
        this.dirtySettings = true;
      } catch {
        // Keep last smoothed anchors silently
      }
    }

    const hasOverlay = this.hasActiveOverlay();
    const hasNewVideoFrame = video.currentTime !== this.lastDrawnVideoTime;
    if (!hasNewVideoFrame && !this.dirtySettings && !hasOverlay) {
      return;
    }
    this.lastDrawnVideoTime = video.currentTime;
    this.lastRenderMs = now;
    this.dirtySettings = false;

    const { beautyFilter, effectConfig, stickerConfig, filterCss, beforeAfterMode, splitPosition } =
      this.settings;

    const videoAspect = vw / Math.max(1, vh);

    // 1. WebGL2 beauty pass matching native sensor aspect ratio (zero crop)
    if (this.renderer && this.webglCanvas) {
      this.renderer.render(
        video,
        targetW,
        targetH,
        false,
        beautyFilter,
        this.anchors,
        beforeAfterMode,
        splitPosition
      );
    }

    // If capturing directly from WebGL2 canvas, skip 2D compositor completely
    const composite = this.compositeCanvas;
    const ctx = this.compositeCtx;
    if (!composite || !ctx) {
      return;
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, targetW, targetH);
    if (filterCss && filterCss !== 'none' && beforeAfterMode !== 'original') {
      ctx.filter = filterCss;
    }
    if (this.renderer && this.webglCanvas) {
      ctx.drawImage(this.webglCanvas, 0, 0, targetW, targetH);
    } else {
      ctx.drawImage(video, 0, 0, vw, vh, 0, 0, targetW, targetH);
    }
    ctx.restore();

    if (hasOverlay) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawEffectsAndStickerFrame({
        ctx,
        width: targetW,
        height: targetH,
        dt,
        timeSec: tSec,
        effectConfig,
        stickerConfig,
        anchors: this.anchors,
        videoAspect,
        mirror: false,
        particles: this.particles,
        reduceMotion: false,
      });
      ctx.restore();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.usesPipeline = false;
    if (this.landmarkerTimer !== null) {
      window.clearTimeout(this.landmarkerTimer);
      this.landmarkerTimer = null;
    }
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.releaseRawStream();
    if (this.outputStream) {
      this.outputStream.getTracks().forEach((t) => t.stop());
      this.outputStream = null;
    }
    this.outputTrack = null;
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    if (this.videoEl) {
      this.videoEl.pause();
      this.videoEl.srcObject = null;
      this.videoEl = null;
    }
    this.webglCanvas = null;
    this.compositeCanvas = null;
    this.compositeCtx = null;
  }
}
