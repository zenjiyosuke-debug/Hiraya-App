import type { FaceLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
import {
  BeautyWebGLRenderer,
  DEFAULT_FACE_ANCHORS,
  FaceTrackerSmoothingState,
  acquireFaceLandmarker,
  detectFaceAnchorsFromVideo,
  hasActiveFaceFeatures,
  isBeautyFilterNeutral,
  type BeforeAfterMode,
  type FaceAnchors,
} from '../beautyEngine';
import { AdaptivePerformanceController } from '../camera/adaptivePerformance';
import {
  BackgroundMaskProcessor,
  acquireBackgroundSegmenter,
  type SegmentationMaskFrame,
} from '../camera/backgroundSegmenter';
import {
  getThreeDStickerPreset,
  getThreeDStickerPresetForEffect,
  isCameraBackgroundActive,
  resolveColorFilterPreset,
} from '../camera/presetRegistry';
import { ThreeStickerRenderer } from '../camera/threeStickerRenderer';
import {
  createEffectParticles,
  drawEffectsAndStickerFrame,
  needs2DEffectCanvas,
  type EffectParticle,
} from '../LiveEffectStickerOverlay';
import {
  LIVE_STICKERS_CATALOG,
  type BeautyFilterConfig,
  type CameraBackgroundConfig,
  type ColorFilterConfig,
  type LiveEffectConfig,
  type LiveStickerConfig,
} from '../liveSetupTypes';

export interface ProcessorVisualSettings {
  beautyFilter: BeautyFilterConfig;
  effectConfig: LiveEffectConfig;
  stickerConfig: LiveStickerConfig;
  filterCss: string;
  beforeAfterMode: BeforeAfterMode;
  splitPosition: number;
  cameraBackground?: CameraBackgroundConfig;
  colorFilter?: ColorFilterConfig;
  legacyFilterId?: string;
}

const TARGET_FRAME_INTERVAL_MS = 33; // ~30fps smooth live pipeline without choking mobile GPU/CPU

type VideoWithRVFC = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    cb: (now: number, metadata: unknown) => void
  ) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

function parseFilterColorGain(filterCss: string): {
  gain: [number, number, number];
  needsLegacy2DCss: boolean;
} {
  if (!filterCss || filterCss === 'none') {
    return { gain: [1, 1, 1], needsLegacy2DCss: false };
  }
  if (
    filterCss.includes('sepia(') ||
    filterCss.includes('grayscale(') ||
    filterCss.includes('hue-rotate(')
  ) {
    return { gain: [1, 1, 1], needsLegacy2DCss: true };
  }
  const bMatch = /brightness\(([0-9.]+)\)/.exec(filterCss);
  const cMatch = /contrast\(([0-9.]+)\)/.exec(filterCss);
  const sMatch = /saturate\(([0-9.]+)\)/.exec(filterCss);
  return {
    gain: [
      bMatch ? Number(bMatch[1]) || 1 : 1,
      cMatch ? Number(cMatch[1]) || 1 : 1,
      sMatch ? Number(sMatch[1]) || 1 : 1,
    ],
    needsLegacy2DCss: false,
  };
}

export async function acquireCameraVideoTrack(
  facingMode: 'user' | 'environment'
): Promise<MediaStreamTrack> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera capture is unavailable in this browser.');
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode,
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30 },
      },
    });
  } catch {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode },
    });
  }
  const track = stream.getVideoTracks()[0];
  if (!track) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('No camera video track detected.');
  }
  return track;
}

export class LiveStreamMediaProcessor {
  private rawStream: MediaStream | null = null;
  private videoEl: VideoWithRVFC | null = null;
  private webglCanvas: HTMLCanvasElement | null = null;
  private compositeCanvas: HTMLCanvasElement | null = null;
  private compositeCtx: CanvasRenderingContext2D | null = null;
  private renderer: BeautyWebGLRenderer | null = null;
  private threeRenderer: ThreeStickerRenderer | null = null;
  private threeRequested = false;

  private outputStream: MediaStream | null = null;
  private outputTrack: MediaStreamTrack | null = null;
  private landmarker: FaceLandmarker | null = null;
  private landmarkerRequested = false;
  private segmenter: ImageSegmenter | null = null;
  private segmenterRequested = false;
  private maskProcessor = new BackgroundMaskProcessor();
  private latestMask: SegmentationMaskFrame | null = null;

  private smoothingState = new FaceTrackerSmoothingState();
  private perfController = new AdaptivePerformanceController();
  private anchors: FaceAnchors = { ...DEFAULT_FACE_ANCHORS };
  private particles: EffectParticle[] = createEffectParticles(16);

  private rafId = 0;
  private rvfcId = 0;
  private lastTs = 0;
  private lastRenderMs = 0;
  private lastDetectMs = 0;
  private lastSegmentMs = 0;
  private lastDetectVideoTime = -1;
  private lastSegmentVideoTime = -1;
  private lastDrawnVideoTime = -1;
  private dirtySettings = true;
  private landmarkerTimer: number | null = null;
  private disposed = false;
  private usesPipeline = false;
  private facingMode: 'user' | 'environment' = 'user';
  private settings: ProcessorVisualSettings;
  private parsedColorGain: [number, number, number] = [1, 1, 1];
  private needsLegacy2DCss = false;

  constructor(initialSettings: ProcessorVisualSettings) {
    this.settings = initialSettings;
    const parsed = parseFilterColorGain(initialSettings.filterCss);
    this.parsedColorGain = parsed.gain;
    this.needsLegacy2DCss = parsed.needsLegacy2DCss;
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
    if (isCameraBackgroundActive(settings.cameraBackground)) {
      return true;
    }
    const cf = resolveColorFilterPreset(settings.colorFilter, settings.legacyFilterId);
    if (cf.active) {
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

  needsPipelineRebuildFor(next: ProcessorVisualSettings): boolean {
    if (!this.usesPipeline) {
      return this.needsPipelineFor(next);
    }
    const nextRequires2D = this.needs2DCompositorFor(next);
    if (nextRequires2D && !this.compositeCtx) {
      return true;
    }
    return false;
  }

  updateSettings(next: ProcessorVisualSettings): void {
    this.settings = next;
    const parsed = parseFilterColorGain(next.filterCss);
    this.parsedColorGain = parsed.gain;
    this.needsLegacy2DCss = parsed.needsLegacy2DCss;
    this.dirtySettings = true;

    if (
      this.usesPipeline &&
      this.needsWebGLPassFor(next, parsed.gain, parsed.needsLegacy2DCss) &&
      !this.renderer &&
      this.webglCanvas
    ) {
      try {
        this.renderer = new BeautyWebGLRenderer(this.webglCanvas);
      } catch {
        this.renderer = null;
      }
    }
    if (this.usesPipeline && !this.disposed) {
      if (this.shouldUseFaceTracking() && !this.landmarkerRequested) {
        this.requestLandmarker();
      }
      if (isCameraBackgroundActive(next.cameraBackground) && !this.segmenterRequested) {
        this.requestSegmenter();
      }
      if (this.wantsThreeDRenderer(next) && !this.threeRequested) {
        this.requestThreeRenderer();
      }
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

  private wantsThreeDRenderer(settings: ProcessorVisualSettings): boolean {
    if (
      settings.stickerConfig.enabled &&
      Boolean(getThreeDStickerPreset(settings.stickerConfig.id))
    ) {
      return true;
    }
    if (
      settings.effectConfig.enabled &&
      Boolean(getThreeDStickerPresetForEffect(settings.effectConfig.id))
    ) {
      return true;
    }
    return false;
  }

  private needs2DCompositorFor(settings: ProcessorVisualSettings): boolean {
    const { effectConfig, stickerConfig, beforeAfterMode, filterCss } = settings;
    const threeReady = Boolean(this.threeRenderer?.isReady());

    if (needs2DEffectCanvas(effectConfig, stickerConfig, threeReady)) {
      return true;
    }
    const cf = resolveColorFilterPreset(settings.colorFilter, settings.legacyFilterId);
    if (!cf.active && filterCss && filterCss !== 'none' && beforeAfterMode !== 'original') {
      const parsed = parseFilterColorGain(filterCss);
      if (parsed.needsLegacy2DCss) return true;
      if (!(settings.beautyFilter.enabled && !isBeautyFilterNeutral(settings.beautyFilter))) {
        return true;
      }
    }
    return false;
  }

  private needs2DCompositor(): boolean {
    return this.needs2DCompositorFor(this.settings);
  }

  private needsWebGLPassFor(
    settings: ProcessorVisualSettings,
    colorGain: readonly [number, number, number],
    legacy2DCss: boolean
  ): boolean {
    if (settings.beforeAfterMode !== 'off') return true;
    if (settings.beautyFilter.enabled && !isBeautyFilterNeutral(settings.beautyFilter)) {
      return true;
    }
    if (isCameraBackgroundActive(settings.cameraBackground)) {
      return true;
    }
    const cf = resolveColorFilterPreset(settings.colorFilter, settings.legacyFilterId);
    if (cf.active) {
      return true;
    }
    if (this.wantsThreeDRenderer(settings)) {
      return true;
    }
    if (!legacy2DCss && !this.needs2DCompositorFor(settings)) {
      return colorGain.some((g) => Math.abs(g - 1) > 0.005);
    }
    return false;
  }

  private needsWebGLPass(): boolean {
    return this.needsWebGLPassFor(
      this.settings,
      this.parsedColorGain,
      this.needsLegacy2DCss
    );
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
    if (stickerConfig.enabled && stickerConfig.id) {
      const item = LIVE_STICKERS_CATALOG.find((s) => s.id === stickerConfig.id);
      return item ? item.faceTracked !== false : true;
    }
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

  private requestSegmenter(): void {
    if (this.segmenterRequested || this.disposed) return;
    this.segmenterRequested = true;
    void acquireBackgroundSegmenter().then((res) => {
      if (this.disposed) return;
      if (res.segmenter) {
        this.segmenter = res.segmenter;
        this.dirtySettings = true;
      }
    });
  }

  private requestThreeRenderer(): void {
    if (this.threeRequested || this.disposed) return;
    this.threeRequested = true;
    const r = new ThreeStickerRenderer();
    this.threeRenderer = r;
    void r.ensureInitialized().then((ok) => {
      if (this.disposed || !ok) return;
      this.dirtySettings = true;
    });
  }

  private async acquireRawCameraStream(
    facingMode: 'user' | 'environment'
  ): Promise<MediaStream> {
    const track = await acquireCameraVideoTrack(facingMode);
    return new MediaStream([track]);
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
    const maxDim = this.perfController.getBudget().maxCanvasDimension;
    const maxEdge = Math.max(safeW, safeH);
    const scale = maxEdge > maxDim ? maxDim / maxEdge : 1;
    const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
    return [even(safeW * scale), even(safeH * scale)];
  }

  async start(
    facingMode: 'user' | 'environment' = 'user',
    preAcquiredVideoTrack?: MediaStreamTrack | null
  ): Promise<{
    track: MediaStreamTrack;
    usesPipeline: boolean;
  }> {
    if (this.disposed) {
      throw new Error('Media processor was disposed.');
    }
    this.facingMode = facingMode;
    this.releaseRawStream();

    const stream =
      preAcquiredVideoTrack && preAcquiredVideoTrack.readyState === 'live'
        ? new MediaStream([preAcquiredVideoTrack])
        : await this.acquireRawCameraStream(facingMode);
    if (this.disposed) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error('Media processor stopped before camera start completed.');
    }
    this.rawStream = stream;

    const rawVideoTrack = stream.getVideoTracks()[0];
    if (!rawVideoTrack) {
      throw new Error('No camera video track detected.');
    }

    // Zero-overhead raw hardware passthrough when no beauty/effects/stickers/BG/filters are active
    if (!this.needsPipelineFor(this.settings)) {
      this.usesPipeline = false;
      this.outputTrack = rawVideoTrack;
      return { track: rawVideoTrack, usesPipeline: false };
    }

    const video: VideoWithRVFC = this.videoEl ?? document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.srcObject = stream;
    this.videoEl = video;

    if (video.videoWidth === 0 || video.readyState < 1) {
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          video.onloadedmetadata = null;
          video.onloadeddata = null;
          resolve();
        };
        video.onloadedmetadata = done;
        video.onloadeddata = done;
        window.setTimeout(done, 120);
      });
    }
    await video.play().catch(() => {});

    const [targetW, targetH] = this.computeNaturalCanvasSize(
      video.videoWidth || 480,
      video.videoHeight || 640
    );

    const glCanvas = this.webglCanvas ?? document.createElement('canvas');
    glCanvas.width = targetW;
    glCanvas.height = targetH;
    this.webglCanvas = glCanvas;
    if (!this.renderer && (this.needsWebGLPass() || !this.needs2DCompositor())) {
      try {
        this.renderer = new BeautyWebGLRenderer(glCanvas);
      } catch {
        this.renderer = null;
      }
    }

    if (this.wantsThreeDRenderer(this.settings) && !this.threeRequested) {
      this.requestThreeRenderer();
    }

    if (isCameraBackgroundActive(this.settings.cameraBackground) && !this.segmenterRequested) {
      this.requestSegmenter();
    }

    const require2D = this.needs2DCompositor() || !this.renderer;
    let captureTarget: HTMLCanvasElement | null = null;

    if (require2D) {
      const composite = this.compositeCanvas ?? document.createElement('canvas');
      composite.width = targetW;
      composite.height = targetH;
      this.compositeCanvas = composite;
      const ctx = composite.getContext('2d', {
        alpha: false,
        desynchronized: true,
      });
      if (ctx && typeof composite.captureStream === 'function') {
        this.compositeCtx = ctx;
        captureTarget = composite;
      }
    } else if (typeof glCanvas.captureStream === 'function') {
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
      }, 240);
    }

    if (!this.outputStream) {
      this.outputStream = captureTarget.captureStream(30);
    }
    const processedTrack = this.outputStream.getVideoTracks()[0];
    if (!processedTrack) {
      this.usesPipeline = false;
      this.outputTrack = rawVideoTrack;
      return { track: rawVideoTrack, usesPipeline: false };
    }
    this.usesPipeline = true;
    this.outputTrack = processedTrack;

    this.startFramePump(video);

    return { track: processedTrack, usesPipeline: true };
  }

  private startFramePump(video: VideoWithRVFC): void {
    if (this.rafId || this.rvfcId) return;
    this.lastTs = performance.now();

    if (typeof video.requestVideoFrameCallback === 'function') {
      const onVideoFrame = (now: number) => {
        if (this.disposed) return;
        this.renderFrame(now, true);
        if (video.requestVideoFrameCallback) {
          this.rvfcId = video.requestVideoFrameCallback(onVideoFrame);
        }
      };
      this.rvfcId = video.requestVideoFrameCallback(onVideoFrame);
      this.renderFrame(this.lastTs, true);
      return;
    }

    const tick = (now: number) => {
      if (this.disposed) return;
      this.renderFrame(now, false);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  async flipCamera(nextFacing: 'user' | 'environment'): Promise<MediaStreamTrack> {
    this.facingMode = nextFacing;
    const hadPipeline = Boolean(this.usesPipeline && this.outputStream);
    // Stop old hardware sensor first (Android cameras reject concurrent open sensors)
    this.releaseRawStream();
    this.smoothingState.reset();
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
      this.dirtySettings = true;
      return this.outputTrack;
    }
    this.outputTrack = rawTrack;
    return rawTrack;
  }

  private renderFrame(now: number, fromVideoFrameCallback: boolean): void {
    const video = this.videoEl;
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      return;
    }

    if (
      !fromVideoFrameCallback &&
      !this.dirtySettings &&
      now - this.lastRenderMs < TARGET_FRAME_INTERVAL_MS
    ) {
      return;
    }

    const frameStart = performance.now();
    const budget = this.perfController.getBudget();
    const dt = Math.min(0.05, Math.max(0.004, (now - this.lastTs) / 1000));
    this.lastTs = now;
    const tSec = now / 1000;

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

    // Adaptive MediaPipe landmark inference + 1-Euro smoothing
    if (
      this.landmarker &&
      this.shouldUseFaceTracking() &&
      now - this.lastDetectMs >= budget.faceDetectIntervalMs &&
      (fromVideoFrameCallback || video.currentTime !== this.lastDetectVideoTime)
    ) {
      this.lastDetectMs = now;
      this.lastDetectVideoTime = video.currentTime;
      const aiStart = performance.now();
      try {
        this.anchors = detectFaceAnchorsFromVideo(
          this.landmarker,
          video,
          this.anchors,
          now,
          this.smoothingState,
          budget.tier === 'eco' ? 144 : 192
        );
        this.perfController.recordAiCost(performance.now() - aiStart, now);
        this.dirtySettings = true;
      } catch {
        // Keep last smoothed anchors gracefully
      }
    }

    // Adaptive MediaPipe selfie segmentation when camera blur or virtual BG is enabled
    const bgActive = isCameraBackgroundActive(this.settings.cameraBackground);
    if (
      this.segmenter &&
      bgActive &&
      now - this.lastSegmentMs >= budget.segmentIntervalMs &&
      (fromVideoFrameCallback || video.currentTime !== this.lastSegmentVideoTime)
    ) {
      this.lastSegmentMs = now;
      this.lastSegmentVideoTime = video.currentTime;
      const segStart = performance.now();
      try {
        this.maskProcessor.setMaxDimension(budget.tier === 'eco' ? 144 : 192);
        const mask = this.maskProcessor.processVideoFrame(this.segmenter, video, now);
        if (mask) {
          this.latestMask = mask;
          this.dirtySettings = true;
        }
        this.perfController.recordAiCost(performance.now() - segStart, now);
      } catch {
        // Retain previous frame mask seamlessly
      }
    }

    const hasOverlay = this.hasActiveOverlay();
    const hasNewVideoFrame =
      fromVideoFrameCallback || video.currentTime !== this.lastDrawnVideoTime;
    if (!hasNewVideoFrame && !this.dirtySettings && !hasOverlay) {
      return;
    }
    this.lastDrawnVideoTime = video.currentTime;
    this.lastRenderMs = now;
    this.dirtySettings = false;

    const {
      beautyFilter,
      effectConfig,
      stickerConfig,
      filterCss,
      beforeAfterMode,
      splitPosition,
      cameraBackground,
      colorFilter,
      legacyFilterId,
    } = this.settings;

    const videoAspect = vw / Math.max(1, vh);
    const cfInfo = resolveColorFilterPreset(colorFilter, legacyFilterId);
    const activeGain: readonly [number, number, number] =
      beforeAfterMode === 'original' || this.needsLegacy2DCss || cfInfo.active
        ? [1, 1, 1]
        : this.parsedColorGain;

    // Render 3D face sticker via Three.js if needed
    let threeCanvasForOverlay: HTMLCanvasElement | null = null;
    if (this.threeRenderer?.isReady() && this.wantsThreeDRenderer(this.settings)) {
      const rendered3d = this.threeRenderer.render({
        width: targetW,
        height: targetH,
        anchors: this.anchors,
        stickerId: stickerConfig.enabled ? stickerConfig.id : null,
        effectId: effectConfig.enabled ? effectConfig.id : null,
        stickerIntensity: (stickerConfig.intensity ?? 85) / 100,
        mirror: false,
        videoAspect,
        timeSec: tSec,
      });
      if (rendered3d) {
        threeCanvasForOverlay = this.threeRenderer.getCanvas();
      }
    }

    const composite = this.compositeCanvas;
    const ctx = this.compositeCtx;
    const runWebGLPass = Boolean(
      this.renderer && this.webglCanvas && (this.needsWebGLPass() || !ctx)
    );

    if (runWebGLPass && this.renderer && this.webglCanvas) {
      this.renderer.render(
        video,
        targetW,
        targetH,
        false,
        beautyFilter,
        this.anchors,
        beforeAfterMode,
        splitPosition,
        activeGain,
        {
          cameraBackground,
          segmentationMask: bgActive ? this.latestMask : null,
          colorFilter,
          legacyFilterId,
          // Composite Three.js overlay directly on GPU when not using 2D canvas compositor!
          overlayCanvas: !ctx ? threeCanvasForOverlay : null,
        }
      );
    }

    if (!composite || !ctx) {
      this.perfController.recordFrameCost(performance.now() - frameStart, now);
      return;
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (
      (!runWebGLPass || (!cfInfo.active && this.needsLegacy2DCss)) &&
      filterCss &&
      filterCss !== 'none' &&
      beforeAfterMode !== 'original'
    ) {
      ctx.filter = filterCss;
    }
    if (runWebGLPass && this.webglCanvas) {
      ctx.drawImage(this.webglCanvas, 0, 0, targetW, targetH);
    } else {
      ctx.drawImage(video, 0, 0, vw, vh, 0, 0, targetW, targetH);
    }
    ctx.restore();

    if (threeCanvasForOverlay) {
      ctx.drawImage(threeCanvasForOverlay, 0, 0, targetW, targetH);
    }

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
        skipThreeDRigs: Boolean(threeCanvasForOverlay),
      });
      ctx.restore();
    }

    this.perfController.recordFrameCost(performance.now() - frameStart, now);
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
    if (this.rvfcId && this.videoEl?.cancelVideoFrameCallback) {
      try {
        this.videoEl.cancelVideoFrameCallback(this.rvfcId);
      } catch {
        // ignore cleanup
      }
      this.rvfcId = 0;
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
    if (this.threeRenderer) {
      this.threeRenderer.dispose();
      this.threeRenderer = null;
    }
    this.maskProcessor.dispose();
    this.smoothingState.reset();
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
