import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type RefObject,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Gamepad2,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mic,
  Monitor,
  MonitorOff,
  MoreHorizontal,
  Music,
  Plus,
  Radio,
  RefreshCw,
  Smile,
  Sparkles,
  SwitchCamera,
  Users,
  Video,
  VideoOff,
  Wand2,
} from 'lucide-react';
import type {
  HirayaEvent,
  LiveRoomType,
  MemberDirectoryProfile,
  NotificationItem,
  UserAccount,
  WalletAccount,
} from '../../types/community';
import { HirayaLogo } from '../HirayaLogo';
import { NotificationCenter } from '../NotificationCenter';
import {
  acquireFaceLandmarker,
  BeautyWebGLRenderer,
  detectFaceAnchorsFromVideo,
  extractFaceAnchors,
  FaceTrackerSmoothingState,
  hasActiveFaceFeatures,
  isBeautyFilterNeutral,
  type BeforeAfterMode,
  type FaceAnchors,
  type LandmarkerStatus,
} from './beautyEngine';
import { AdaptivePerformanceController } from './camera/adaptivePerformance';
import {
  acquireBackgroundSegmenter,
  BackgroundMaskProcessor,
  type SegmentationMaskFrame,
} from './camera/backgroundSegmenter';
import {
  isCameraBackgroundActive,
  resolveColorFilterPreset,
} from './camera/presetRegistry';
import { LiveEffectStickerOverlay } from './LiveEffectStickerOverlay';
import { LiveSetupSheets, VOICE_MUSIC_TRACKS } from './LiveSetupSheets';
import {
  buildLegacyFilterCss,
  createBeautyConfig,
  createDefaultStudioSettings,
  GUEST_SLOT_PRESETS,
  LIVE_CATEGORIES,
  LIVE_STICKERS_CATALOG,
  MULTI_GUEST_STAGE_PRESETS,
  NEUTRAL_BEAUTY_VALUES,
  SEAT_COUNT_PRESETS,
  STAGE_BACKDROPS,
  STAGE_EFFECTS,
  STAGE_EFFECTS_CATALOG,
  STAGE_STICKERS,
  VIDEO_FILTERS,
  type BeautyFilterConfig,
  type CameraBackgroundConfig,
  type CameraFacingMode,
  type ColorFilterConfig,
  type LiveAccessMode,
  type LiveEffectConfig,
  type LiveStickerConfig,
  type StudioAppliedSettings,
  type StudioToolSheet,
} from './liveSetupTypes';
import { MultiGuestStagePreview } from './MultiGuestStagePreview';

export {
  GUEST_SLOT_PRESETS,
  LIVE_CATEGORIES,
  SEAT_COUNT_PRESETS,
  STAGE_BACKDROPS,
  STAGE_EFFECTS,
  STAGE_STICKERS,
  VIDEO_FILTERS,
  createDefaultStudioSettings,
};
export type { CameraFacingMode, LiveAccessMode, StudioAppliedSettings, StudioToolSheet };

const STUDIO_TABS = [
  {
    id: 'multi_guest' as LiveRoomType,
    label: 'Multi-guest LIVE',
    subtitle: 'Multi-Guest Live',
    icon: Users,
  },
  {
    id: 'standard_live' as LiveRoomType,
    label: 'LIVE',
    subtitle: 'Standard Live',
    icon: Video,
  },
  {
    id: 'voice' as LiveRoomType,
    label: 'Voice Room',
    subtitle: 'Voice Room Live',
    icon: Mic,
  },
  {
    id: 'game_live' as LiveRoomType,
    label: 'Gaming LIVE',
    subtitle: 'Gaming Live',
    icon: Gamepad2,
  },
] as const;

const DirectCameraPreviewVideo = memo(function DirectCameraPreviewVideo({
  stream,
  mirror,
  filterCss,
}: {
  stream: MediaStream | null;
  mirror: boolean;
  filterCss?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      void el.play().catch(() => {});
    }
    return () => {
      el.pause();
      el.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      style={filterCss && filterCss !== 'none' ? { filter: filterCss } : undefined}
      className={`w-full h-full block object-cover object-center transform-gpu ${
        mirror ? '-scale-x-100' : ''
      }`}
    />
  );
});

interface LiveSetupStudioProps {
  myAccount: UserAccount;
  wallet?: WalletAccount;
  events: HirayaEvent[];
  members?: MemberDirectoryProfile[];
  notifications?: NotificationItem[];
  isAdmin: boolean;
  roomType: LiveRoomType;
  onChangeRoomType: (nextType: LiveRoomType) => void;
  roomTitle: string;
  onChangeRoomTitle: (val: string) => void;
  roomCategory: string;
  onChangeRoomCategory: (val: string) => void;
  roomEventTitle: string;
  onChangeRoomEventTitle: (val: string) => void;
  roomCoverUrl: string;
  onChangeRoomCoverUrl: (val: string) => void;
  onUploadCoverFile: (e: ChangeEvent<HTMLInputElement>) => void;
  uploadingCover: boolean;
  maxSeats: number;
  maxAllowedSeats: number;
  onChangeMaxSeats: (seats: number) => void;
  accessMode: LiveAccessMode;
  onChangeAccessMode: (mode: LiveAccessMode) => void;
  restricted: boolean;
  onChangeRestricted: (val: boolean) => void;
  previewVideoRef: RefObject<HTMLVideoElement | null>;
  previewStream?: MediaStream | null;
  previewCamOn: boolean;
  onTogglePreviewCam: () => void;
  previewFacingMode: CameraFacingMode;
  onFlipPreviewCamera: () => void;
  previewMicLevel: number;
  previewError: string | null;
  onRetryPreview?: () => void;
  gameScreenStream: MediaStream | null;
  gameScreenError: string | null;
  canCaptureScreen: boolean;
  onRequestGameScreen: () => void;
  onStopGameScreen: () => void;
  invitedGuestUids: Array<string | null>;
  onAssignInvitedGuest: (slotIndex: number, memberUid: string | null) => void;
  studioSettings: StudioAppliedSettings;
  onChangeStudioSettings: (next: StudioAppliedSettings) => void;
  creatingRoom: boolean;
  roomError: string | null;
  onStartLive: () => void;
  onClose: () => void;
  onNavigateWallet?: () => void;
  onNavigateProfile?: () => void;
  onNavigateNotification?: (section: string, targetId?: string) => void;
}

export const LiveSetupStudio = memo(function LiveSetupStudio({
  myAccount,
  wallet,
  events,
  members = [],
  notifications = [],
  isAdmin,
  roomType,
  onChangeRoomType,
  roomTitle,
  onChangeRoomTitle,
  roomCategory,
  onChangeRoomCategory,
  roomEventTitle,
  onChangeRoomEventTitle,
  roomCoverUrl,
  onChangeRoomCoverUrl,
  onUploadCoverFile,
  uploadingCover,
  maxSeats,
  maxAllowedSeats,
  onChangeMaxSeats,
  accessMode,
  onChangeAccessMode,
  restricted,
  onChangeRestricted,
  previewVideoRef,
  previewStream = null,
  previewCamOn,
  onTogglePreviewCam,
  previewFacingMode,
  onFlipPreviewCamera,
  previewMicLevel,
  previewError,
  onRetryPreview,
  gameScreenStream,
  gameScreenError,
  canCaptureScreen,
  onRequestGameScreen,
  onStopGameScreen,
  invitedGuestUids,
  onAssignInvitedGuest,
  studioSettings,
  onChangeStudioSettings,
  creatingRoom,
  roomError,
  onStartLive,
  onClose,
  onNavigateWallet,
  onNavigateProfile,
  onNavigateNotification,
}: LiveSetupStudioProps) {
  const [activeSheet, setActiveSheet] = useState<StudioToolSheet>(null);
  const [activeInviteSlot, setActiveInviteSlot] = useState<number>(0);
  const [inviteSearch, setInviteSearch] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [bgLoadError, setBgLoadError] = useState<string | null>(null);
  const [isLandscape, setIsLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerWidth > window.innerHeight && window.innerWidth >= 560
      : false
  );

  // Beauty Filter live draft & comparison state (defaults to lightweight natural camera)
  const committedBeauty: BeautyFilterConfig = useMemo(
    () =>
      studioSettings.beautyFilter ?? {
        enabled: false,
        activePreset: null,
        values: { ...NEUTRAL_BEAUTY_VALUES },
      },
    [studioSettings.beautyFilter]
  );
  const [beautyDraft, setBeautyDraft] =
    useState<BeautyFilterConfig>(committedBeauty);
  const [beforeAfterMode, setBeforeAfterMode] =
    useState<BeforeAfterMode>('off');

  // Keep draft synced when opening filter sheet or external preset reset
  useEffect(() => {
    if (activeSheet !== 'filter') {
      setBeautyDraft(committedBeauty);
      setBeforeAfterMode('off');
    }
  }, [activeSheet, committedBeauty]);

  const effectiveBeauty: BeautyFilterConfig =
    activeSheet === 'filter' ? beautyDraft : committedBeauty;

  const effectConfig: LiveEffectConfig = useMemo(
    () =>
      studioSettings.effectConfig ?? {
        enabled: studioSettings.effectId !== 'none',
        id:
          studioSettings.effectId === 'hearts'
            ? 'floating_hearts'
            : studioSettings.effectId === 'sparkle'
              ? 'sparkles'
              : studioSettings.effectId === 'none'
                ? 'none'
                : 'magical_particles',
        intensity: 60,
      },
    [studioSettings.effectConfig, studioSettings.effectId]
  );

  const stickerConfig: LiveStickerConfig = useMemo(
    () =>
      studioSettings.stickerConfig ?? {
        enabled: Boolean(studioSettings.stickerBadge),
        id: null,
      },
    [studioSettings.stickerConfig, studioSettings.stickerBadge]
  );

  const cameraBackground: CameraBackgroundConfig = useMemo(
    () =>
      studioSettings.cameraBackground ?? {
        mode: 'none',
        blurIntensity: 68,
        presetId: null,
      },
    [studioSettings.cameraBackground]
  );

  const colorFilter: ColorFilterConfig = useMemo(
    () =>
      studioSettings.colorFilter ?? {
        id: studioSettings.filterId || 'none',
        intensity:
          studioSettings.filterId && studioSettings.filterId !== 'none' ? 75 : 0,
      },
    [studioSettings.colorFilter, studioSettings.filterId]
  );

  // Voice Room interactive ambient music player
  const [musicOn, setMusicOn] = useState(false);
  const [musicTrackId, setMusicTrackId] =
    useState<(typeof VOICE_MUSIC_TRACKS)[number]['id']>('royal_harp');
  const [musicVolume, setMusicVolume] = useState(35);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const gameScreenVideoRef = useRef<HTMLVideoElement | null>(null);
  const beautyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallback2dCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgmAudioCtxRef = useRef<AudioContext | null>(null);
  const bgmGainRef = useRef<GainNode | null>(null);

  // MediaPipe + WebGL2 tracking, segmentation & adaptive performance refs
  const anchorsRef = useRef<FaceAnchors>(extractFaceAnchors(undefined));
  const smoothingStateRef = useRef<FaceTrackerSmoothingState>(
    new FaceTrackerSmoothingState()
  );
  const perfControllerRef = useRef<AdaptivePerformanceController>(
    new AdaptivePerformanceController()
  );
  const maskProcessorRef = useRef<BackgroundMaskProcessor>(
    new BackgroundMaskProcessor()
  );
  const latestMaskRef = useRef<SegmentationMaskFrame | null>(null);

  const videoAspectRef = useRef<number>(9 / 16);
  const [videoAspect, setVideoAspect] = useState<number>(9 / 16);
  const [landmarkerStatus, setLandmarkerStatus] =
    useState<LandmarkerStatus>('idle');
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const liveBeautyRef = useRef(effectiveBeauty);
  liveBeautyRef.current = effectiveBeauty;
  const beforeAfterRef = useRef(beforeAfterMode);
  beforeAfterRef.current = beforeAfterMode;
  const facingModeRef = useRef(previewFacingMode);
  facingModeRef.current = previewFacingMode;
  const cameraBackgroundRef = useRef(cameraBackground);
  cameraBackgroundRef.current = cameraBackground;
  const colorFilterRef = useRef(colorFilter);
  colorFilterRef.current = colorFilter;
  const studioSettingsRef = useRef(studioSettings);
  studioSettingsRef.current = studioSettings;
  const dirtyRenderRef = useRef(true);
  const needsFaceTracking = useMemo(() => {
    if (hasActiveFaceFeatures(effectiveBeauty)) return true;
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
  }, [effectiveBeauty, effectConfig, stickerConfig]);
  const needsFaceTrackingRef = useRef(needsFaceTracking);
  needsFaceTrackingRef.current = needsFaceTracking;

  const normalizedTabType: LiveRoomType =
    roomType === 'video' || roomType === 'camera' ? 'multi_guest' : roomType;

  useEffect(() => {
    dirtyRenderRef.current = true;
  }, [
    effectiveBeauty,
    beforeAfterMode,
    previewFacingMode,
    normalizedTabType,
    cameraBackground,
    colorFilter,
    studioSettings.filterId,
  ]);

  useEffect(() => {
    return () => {
      maskProcessorRef.current.dispose();
      smoothingStateRef.current.reset();
    };
  }, []);

  const activeMeta =
    STUDIO_TABS.find((t) => t.id === normalizedTabType) ?? STUDIO_TABS[0];
  const ActiveModeIcon = activeMeta.icon;
  const diamondBalance = wallet?.diamondBalance ?? 0;

  // Track responsive portrait/landscape transitions cleanly
  useEffect(() => {
    const onResize = () => {
      setIsLandscape(
        window.innerWidth > window.innerHeight && window.innerWidth >= 560
      );
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Bind live screen capture stream to Gaming preview <video>
  useEffect(() => {
    const el = gameScreenVideoRef.current;
    if (!el) return;
    el.srcObject = gameScreenStream ?? null;
  }, [gameScreenStream, normalizedTabType]);

  // Ambient Web Audio synthesizer for Voice Room Music tool
  useEffect(() => {
    if (!musicOn) {
      if (bgmAudioCtxRef.current) {
        bgmAudioCtxRef.current.close().catch(() => {});
        bgmAudioCtxRef.current = null;
        bgmGainRef.current = null;
      }
      return;
    }

    const track =
      VOICE_MUSIC_TRACKS.find((t) => t.id === musicTrackId) ??
      VOICE_MUSIC_TRACKS[0];

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      bgmAudioCtxRef.current = ctx;
      const master = ctx.createGain();
      master.gain.value = (musicVolume / 100) * 0.08;
      master.connect(ctx.destination);
      bgmGainRef.current = master;

      const oscs = track.freqs.map((hz) => {
        const osc = ctx.createOscillator();
        osc.type = track.wave;
        osc.frequency.value = hz;
        osc.connect(master);
        osc.start();
        return osc;
      });

      return () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
        ctx.close().catch(() => {});
        bgmAudioCtxRef.current = null;
        bgmGainRef.current = null;
      };
    } catch {
      return;
    }
  }, [musicOn, musicTrackId]);

  useEffect(() => {
    if (bgmGainRef.current) {
      bgmGainRef.current.gain.value = (musicVolume / 100) * 0.08;
    }
  }, [musicVolume]);

  // Lightweight localized mic level meter (active only for Voice Room EQ or More diagnostics sheet)
  const [localMicLevel, setLocalMicLevel] = useState(0);
  const effectiveMicLevel = previewMicLevel > 0 ? previewMicLevel : localMicLevel;
  const shouldMeasureMic =
    !previewError &&
    Boolean(previewStream) &&
    (normalizedTabType === 'voice' || activeSheet === 'more');

  useEffect(() => {
    if (!shouldMeasureMic || !previewStream) {
      setLocalMicLevel(0);
      return;
    }
    const audioTrack = previewStream.getAudioTracks()[0];
    if (!audioTrack || audioTrack.readyState !== 'live') {
      setLocalMicLevel(0);
      return;
    }

    let audioCtx: AudioContext | null = null;
    let levelInterval = 0;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      audioCtx = new AudioCtx();
      const src = audioCtx.createMediaStreamSource(new MediaStream([audioTrack]));
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      let lastEmittedLevel = -1;
      levelInterval = window.setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        const rawLevel = Math.min(100, Math.round(Math.sqrt(sum / buf.length) * 320));
        if (
          lastEmittedLevel < 0 ||
          Math.abs(rawLevel - lastEmittedLevel) >= 8 ||
          (rawLevel === 0 && lastEmittedLevel !== 0)
        ) {
          lastEmittedLevel = rawLevel;
          setLocalMicLevel(rawLevel);
        }
      }, 220);
    } catch {
      return;
    }

    return () => {
      if (levelInterval) window.clearInterval(levelInterval);
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    };
  }, [shouldMeasureMic, previewStream]);

  // Real-time camera mode flags: default camera preview uses zero-copy direct hardware <video>
  const canRenderVideoPreview = previewCamOn && !previewError;
  const needsCameraCanvas =
    canRenderVideoPreview && normalizedTabType !== 'voice';
  const needsCameraBg = isCameraBackgroundActive(cameraBackground);
  const hasColorFilter = resolveColorFilterPreset(
    colorFilter,
    studioSettings.filterId
  ).active;
  const needsWebGLPreview =
    needsCameraCanvas &&
    (beforeAfterMode !== 'off' ||
      (effectiveBeauty.enabled && !isBeautyFilterNeutral(effectiveBeauty)) ||
      needsCameraBg ||
      hasColorFilter);

  // Keep native camera aspect ratio updated without polling
  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video || !needsCameraCanvas) return;
    const syncAspect = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        const nextAspect = video.videoWidth / video.videoHeight;
        if (Math.abs(nextAspect - videoAspectRef.current) > 0.02) {
          videoAspectRef.current = nextAspect;
          setVideoAspect(nextAspect);
        }
      }
    };
    syncAspect();
    video.addEventListener('loadedmetadata', syncAspect);
    video.addEventListener('resize', syncAspect);
    return () => {
      video.removeEventListener('loadedmetadata', syncAspect);
      video.removeEventListener('resize', syncAspect);
    };
  }, [needsCameraCanvas, previewStream, previewVideoRef]);

  // Decoupled MediaPipe Face Landmarker inference (adaptive cadence + 1-Euro temporal smoothing)
  useEffect(() => {
    if (!needsCameraCanvas || !needsFaceTracking) {
      smoothingStateRef.current.reset();
      return;
    }

    let cancelled = false;
    let loopTimerId = 0;
    let landmarkerRef: Awaited<
      ReturnType<typeof acquireFaceLandmarker>
    >['landmarker'] = null;
    let lastDetectVideoTime = -1;

    setLandmarkerStatus((prev) => (prev === 'ready' ? 'ready' : 'loading'));
    const deferTimer = window.setTimeout(() => {
      if (cancelled) return;
      acquireFaceLandmarker().then((res) => {
        if (cancelled) return;
        landmarkerRef = res.landmarker;
        setLandmarkerStatus(res.status);
        dirtyRenderRef.current = true;
      });
    }, 240);

    const scheduleNext = () => {
      if (cancelled) return;
      const intervalMs = perfControllerRef.current.getBudget().faceDetectIntervalMs;
      loopTimerId = window.setTimeout(runDetect, intervalMs);
    };

    const runDetect = () => {
      if (cancelled) return;
      if (
        landmarkerRef &&
        !(typeof document !== 'undefined' && document.hidden)
      ) {
        const video = previewVideoRef.current;
        if (
          video &&
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.currentTime !== lastDetectVideoTime
        ) {
          lastDetectVideoTime = video.currentTime;
          const t0 = performance.now();
          try {
            const budget = perfControllerRef.current.getBudget();
            anchorsRef.current = detectFaceAnchorsFromVideo(
              landmarkerRef,
              video,
              anchorsRef.current,
              t0,
              smoothingStateRef.current,
              budget.tier === 'eco' ? 144 : 192
            );
            perfControllerRef.current.recordAiCost(performance.now() - t0, t0);
            dirtyRenderRef.current = true;
          } catch {
            // keep previous anchors gracefully
          }
        }
      }
      scheduleNext();
    };

    scheduleNext();

    return () => {
      cancelled = true;
      window.clearTimeout(deferTimer);
      if (loopTimerId) window.clearTimeout(loopTimerId);
    };
  }, [needsCameraCanvas, needsFaceTracking, previewVideoRef]);

  // Decoupled MediaPipe Selfie Segmentation (active only when Camera Blur or Virtual Scene is enabled)
  useEffect(() => {
    if (!needsCameraCanvas || !needsCameraBg) {
      latestMaskRef.current = null;
      maskProcessorRef.current.dispose();
      return;
    }

    let cancelled = false;
    let loopTimerId = 0;
    let segmenterRef: Awaited<
      ReturnType<typeof acquireBackgroundSegmenter>
    >['segmenter'] = null;
    let lastSegVideoTime = -1;

    const deferTimer = window.setTimeout(() => {
      if (cancelled) return;
      acquireBackgroundSegmenter().then((res) => {
        if (cancelled) return;
        segmenterRef = res.segmenter;
        dirtyRenderRef.current = true;
      });
    }, 180);

    const scheduleNextSeg = () => {
      if (cancelled) return;
      const intervalMs = perfControllerRef.current.getBudget().segmentIntervalMs;
      loopTimerId = window.setTimeout(runSeg, intervalMs);
    };

    const runSeg = () => {
      if (cancelled) return;
      if (
        segmenterRef &&
        !(typeof document !== 'undefined' && document.hidden)
      ) {
        const video = previewVideoRef.current;
        if (
          video &&
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.currentTime !== lastSegVideoTime
        ) {
          lastSegVideoTime = video.currentTime;
          const t0 = performance.now();
          try {
            const budget = perfControllerRef.current.getBudget();
            maskProcessorRef.current.setMaxDimension(
              budget.tier === 'eco' ? 144 : 192
            );
            const mask = maskProcessorRef.current.processVideoFrame(
              segmenterRef,
              video,
              t0
            );
            if (mask) {
              latestMaskRef.current = mask;
              dirtyRenderRef.current = true;
            }
            perfControllerRef.current.recordAiCost(performance.now() - t0, t0);
          } catch {
            // keep previous mask gracefully
          }
        }
      }
      scheduleNextSeg();
    };

    scheduleNextSeg();

    return () => {
      cancelled = true;
      window.clearTimeout(deferTimer);
      if (loopTimerId) window.clearTimeout(loopTimerId);
    };
  }, [needsCameraCanvas, needsCameraBg, previewVideoRef]);

  // WebGL2 Beauty Pipeline: ONLY initialized & pumped when Beauty sliders or Before/After comparison are active
  useEffect(() => {
    if (!needsWebGLPreview) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let rvfcId = 0;
    let renderer: BeautyWebGLRenderer | null = null;
    let lastRenderTs = 0;
    let lastDrawnVideoTime = -1;
    let resizeObserver: ResizeObserver | null = null;

    const webglCanvas = beautyCanvasRef.current;
    const activeCanvas =
      webglCanvas && !webglUnavailable
        ? webglCanvas
        : fallback2dCanvasRef.current;

    if (webglCanvas && !webglUnavailable) {
      try {
        renderer = new BeautyWebGLRenderer(webglCanvas);
      } catch {
        setWebglUnavailable(true);
      }
    }

    if (activeCanvas && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        dirtyRenderRef.current = true;
      });
      resizeObserver.observe(activeCanvas);
    }

    const computeNaturalBackingSize = (
      vw: number,
      vh: number
    ): [number, number] => {
      const safeW = Math.max(2, vw);
      const safeH = Math.max(2, vh);
      const maxDim = Math.max(safeW, safeH);
      const targetMax = perfControllerRef.current.getBudget().maxCanvasDimension;
      const scale = maxDim > targetMax ? targetMax / maxDim : 1;
      return [
        Math.max(2, Math.round((safeW * scale) / 2) * 2),
        Math.max(2, Math.round((safeH * scale) / 2) * 2),
      ];
    };

    dirtyRenderRef.current = true;

    const drawFrame = (now: number, fromVideoFrameCallback: boolean) => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const video = previewVideoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
        return;
      }
      if (
        !fromVideoFrameCallback &&
        !dirtyRenderRef.current &&
        now - lastRenderTs < 36
      ) {
        return;
      }

      const nextAspect = video.videoWidth / video.videoHeight;
      if (Math.abs(nextAspect - videoAspectRef.current) > 0.02) {
        videoAspectRef.current = nextAspect;
        setVideoAspect(nextAspect);
      }

      const hasNewVideoFrame =
        fromVideoFrameCallback || video.currentTime !== lastDrawnVideoTime;
      if (!hasNewVideoFrame && !dirtyRenderRef.current) {
        return;
      }

      const renderStart = performance.now();
      lastDrawnVideoTime = video.currentTime;
      lastRenderTs = now;
      dirtyRenderRef.current = false;
      const mirror = facingModeRef.current === 'user';
      const [targetW, targetH] = computeNaturalBackingSize(
        video.videoWidth,
        video.videoHeight
      );

      if (renderer && beautyCanvasRef.current) {
        const canvas = beautyCanvasRef.current;
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const activeCamBg = cameraBackgroundRef.current;
        renderer.render(
          video,
          targetW,
          targetH,
          mirror,
          liveBeautyRef.current,
          anchorsRef.current,
          beforeAfterRef.current,
          0.5,
          [1, 1, 1],
          {
            cameraBackground: activeCamBg,
            segmentationMask: isCameraBackgroundActive(activeCamBg)
              ? latestMaskRef.current
              : null,
            colorFilter: colorFilterRef.current,
            legacyFilterId: studioSettingsRef.current.filterId,
          }
        );
        perfControllerRef.current.recordFrameCost(
          performance.now() - renderStart,
          renderStart
        );
      } else if (fallback2dCanvasRef.current) {
        const c2d = fallback2dCanvasRef.current;
        const ctx2d = c2d.getContext('2d');
        if (c2d.width !== targetW || c2d.height !== targetH) {
          c2d.width = targetW;
          c2d.height = targetH;
        }
        if (ctx2d) {
          ctx2d.save();
          const cssFilter =
            beforeAfterRef.current === 'original'
              ? 'none'
              : buildLegacyFilterCss(liveBeautyRef.current);
          if (cssFilter !== 'none') {
            ctx2d.filter = cssFilter;
          }
          if (mirror) {
            ctx2d.translate(targetW, 0);
            ctx2d.scale(-1, 1);
          }
          ctx2d.drawImage(video, 0, 0, targetW, targetH);
          ctx2d.restore();
        }
      }
    };

    type VideoWithRVFC = HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number) => void) => number;
      cancelVideoFrameCallback?: (handle: number) => void;
    };
    const videoEl = previewVideoRef.current as VideoWithRVFC | null;
    if (videoEl && typeof videoEl.requestVideoFrameCallback === 'function') {
      const onVideoFrame = (now: number) => {
        if (cancelled) return;
        drawFrame(now, true);
        if (videoEl.requestVideoFrameCallback) {
          rvfcId = videoEl.requestVideoFrameCallback(onVideoFrame);
        }
      };
      rvfcId = videoEl.requestVideoFrameCallback(onVideoFrame);
      drawFrame(performance.now(), true);
    } else {
      const renderFrame = (now: number) => {
        if (cancelled) return;
        drawFrame(now, false);
        rafId = window.requestAnimationFrame(renderFrame);
      };
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (rvfcId && videoEl?.cancelVideoFrameCallback) {
        try {
          videoEl.cancelVideoFrameCallback(rvfcId);
        } catch {
          // ignore
        }
      }
      if (resizeObserver) resizeObserver.disconnect();
      if (renderer) renderer.dispose();
    };
  }, [needsWebGLPreview, normalizedTabType, previewVideoRef, webglUnavailable]);

  const toggleToolSheet = (sheet: Exclude<StudioToolSheet, null>) => {
    setValidationError(null);
    setActiveSheet((prev) => {
      const next = prev === sheet ? null : sheet;
      if (next === 'filter' || prev === 'filter') {
        setBeautyDraft(committedBeauty);
        setBeforeAfterMode('off');
      }
      return next;
    });
  };

  const openInviteForSlot = (slotIdx: number) => {
    setActiveInviteSlot(slotIdx);
    setActiveSheet('invite');
  };

  const memberByUid = useMemo(() => {
    const map = new Map<string, MemberDirectoryProfile>();
    for (const m of members) {
      map.set(m.uid, m);
    }
    return map;
  }, [members]);

  const invitableMembers = useMemo(() => {
    const q = inviteSearch.trim().toLowerCase();
    return members
      .filter((m) => m.uid !== myAccount.uid && m.accountStatus === 'approved')
      .filter(
        (m) =>
          !q ||
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [members, myAccount.uid, inviteSearch]);

  // Background Actions
  const handleSelectBackdrop = (backgroundId: string) => {
    setBgLoadError(null);
    const found =
      STAGE_BACKDROPS.find((b) => b.id === backgroundId) ?? STAGE_BACKDROPS[0];
    onChangeRoomCoverUrl('');
    onChangeStudioSettings({
      ...studioSettings,
      backdropId: found.legacyId,
      backdropGradient: found.gradient,
      backgroundId: found.id,
    });
  };

  const handleRestoreDefaultBackground = () => {
    setBgLoadError(null);
    const def = STAGE_BACKDROPS[0];
    onChangeRoomCoverUrl('');
    onChangeStudioSettings({
      ...studioSettings,
      backdropId: def.legacyId,
      backdropGradient: def.gradient,
      backgroundId: def.id,
    });
  };

  const handleChangeCameraBackground = (next: CameraBackgroundConfig) => {
    onChangeStudioSettings({
      ...studioSettings,
      cameraBackground: next,
    });
  };

  // Beauty Filter & Color Preset Actions
  const handleApplyBeauty = () => {
    const colorMatch = resolveColorFilterPreset(
      colorFilter,
      studioSettings.filterId
    );
    const filterCss = colorMatch.active
      ? colorMatch.preset.cssPreview
      : buildLegacyFilterCss(beautyDraft);
    const nextFilterId = colorMatch.active
      ? colorMatch.preset.id
      : beautyDraft.enabled
        ? 'glow'
        : 'none';
    onChangeStudioSettings({
      ...studioSettings,
      filterId: nextFilterId,
      filterCss,
      beautyFilter: beautyDraft,
    });
    setBeforeAfterMode('off');
    setActiveSheet(null);
  };

  const handleCancelBeauty = () => {
    setBeautyDraft(committedBeauty);
    setBeforeAfterMode('off');
    setActiveSheet(null);
  };

  const handleResetBeauty = () => {
    const resetCfg = createBeautyConfig('natural');
    resetCfg.enabled = false;
    setBeautyDraft(resetCfg);
    onChangeStudioSettings({
      ...studioSettings,
      filterId: 'none',
      filterCss: 'none',
      beautyFilter: resetCfg,
      colorFilter: { id: 'none', intensity: 0 },
    });
  };

  const handleChangeColorFilter = (next: ColorFilterConfig) => {
    const resolved = resolveColorFilterPreset(next);
    onChangeStudioSettings({
      ...studioSettings,
      filterId: resolved.preset.id,
      filterCss: resolved.active
        ? resolved.preset.cssPreview
        : buildLegacyFilterCss(beautyDraft),
      colorFilter: next,
    });
  };

  // Effect Actions
  const handleChangeEffectConfig = (next: LiveEffectConfig) => {
    const catalogMatch = STAGE_EFFECTS_CATALOG.find((e) => e.id === next.id);
    onChangeStudioSettings({
      ...studioSettings,
      effectId: next.enabled ? (catalogMatch?.legacyId ?? 'crown') : 'none',
      effectConfig: next,
    });
  };

  const handleResetEffect = () => {
    onChangeStudioSettings({
      ...studioSettings,
      effectId: 'none',
      effectConfig: {
        enabled: false,
        id: 'none',
        intensity: 60,
      },
    });
  };

  // Sticker Actions
  const handleChangeStickerConfig = (next: LiveStickerConfig) => {
    const stickerMatch = next.id
      ? LIVE_STICKERS_CATALOG.find((s) => s.id === next.id)
      : undefined;
    onChangeStudioSettings({
      ...studioSettings,
      stickerBadge: next.enabled && stickerMatch ? stickerMatch.badge : '',
      stickerConfig: next,
    });
  };

  const handleResetSticker = () => {
    onChangeStudioSettings({
      ...studioSettings,
      stickerBadge: '',
      stickerConfig: {
        enabled: false,
        id: null,
      },
    });
  };

  // Start Live Validation
  const handleValidatedStartLive = () => {
    if (creatingRoom || (myAccount.isMuted && !isAdmin)) return;
    setValidationError(null);

    if (
      normalizedTabType === 'multi_guest' &&
      (maxSeats < 3 || maxSeats > 12 || !Number.isFinite(maxSeats))
    ) {
      setValidationError(
        'Please choose a valid Seat layout preset (4, 6, 9, or 12).'
      );
      return;
    }

    if (
      previewError &&
      previewError.toLowerCase().includes('microphone') &&
      normalizedTabType === 'voice'
    ) {
      setValidationError(
        'Microphone access is required for Voice Room. Tap Retry to grant permission.'
      );
      return;
    }

    onStartLive();
  };

  const activePreviewStream =
    previewStream ??
    ((previewVideoRef.current?.srcObject as MediaStream | null) ?? null);

  // Shared camera element: zero-overhead hardware <video> by default, WebGL2 canvas only when beauty/comparison is active
  const renderedCameraCanvas = (
    <div className="relative w-full h-full bg-[#090218]/65">
      {!needsWebGLPreview ? (
        <DirectCameraPreviewVideo
          stream={activePreviewStream}
          mirror={previewFacingMode === 'user'}
          filterCss={studioSettings.filterCss}
        />
      ) : !webglUnavailable ? (
        <canvas
          ref={beautyCanvasRef}
          className="w-full h-full block object-cover object-center"
        />
      ) : (
        <canvas
          ref={fallback2dCanvasRef}
          className="w-full h-full block object-cover object-center"
        />
      )}

      {beforeAfterMode !== 'off' && (
        <div className="pointer-events-none absolute top-9 inset-x-2 z-30 flex items-center justify-between text-[9px] font-extrabold uppercase tracking-wider">
          <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/20 text-[#E2E8F0]">
            {beforeAfterMode === 'original' ? 'Original' : 'Before'}
          </span>
          {beforeAfterMode === 'split' && (
            <span className="px-1.5 py-0.5 rounded bg-[#7C3AED]/85 border border-[#F4D06F]/60 text-[#FFF7D6]">
              After
            </span>
          )}
        </div>
      )}
    </div>
  );

  const eqBars = [
    18, 30, 48, 34, 62, 42, 74, 52, 82, 58, 70, 44, 60, 36, 50, 26,
  ];
  const micBoost = Math.max(musicOn ? 0.45 : 0.24, effectiveMicLevel / 52);
  const hostAvatarFallback =
    myAccount.profilePicture || roomCoverUrl || '/hiraya-emblem.svg';

  const activeErrorMessage =
    validationError || roomError || bgLoadError || gameScreenError || previewError;

  return (
    <div
      role="region"
      aria-label="HIRAYA Live Setup"
      className="fixed inset-0 z-50 bg-[#080217] text-[#F8F5FF] flex flex-col overflow-hidden select-none"
    >
      {/* Hidden backing <video> active only when WebGL2 beauty or MediaPipe landmarks read frames */}
      <video
        ref={previewVideoRef}
        autoPlay
        playsInline
        muted
        className="pointer-events-none fixed top-0 left-0 w-16 h-12 opacity-[0.001] -z-50"
      />

      {/* Ambient Outer Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_85%_45%_at_18%_22%,rgba(168,85,247,0.34),transparent_62%),radial-gradient(ellipse_80%_45%_at_84%_28%,rgba(236,72,153,0.3),transparent_62%),radial-gradient(ellipse_90%_50%_at_50%_92%,rgba(147,51,234,0.38),transparent_65%),linear-gradient(180deg,#090218_0%,#150535_48%,#090218_100%)]"
      />

      {/* Studio Shell (Adaptive Portrait & Landscape Width) */}
      <div
        className={`relative z-10 w-full mx-auto h-full flex flex-col justify-between overflow-hidden transition-[max-width] duration-200 ${
          isLandscape ? 'max-w-5xl' : 'max-w-[540px]'
        }`}
      >
        {/* MODE BACKGROUND LAYER */}
        {normalizedTabType === 'standard_live' && (
          <div className="absolute inset-0 z-0">
            <div
              className={`relative w-full h-full overflow-hidden ${studioSettings.backdropGradient}`}
            >
              {roomCoverUrl && (
                <img
                  src={roomCoverUrl}
                  alt="Stage Background"
                  onError={() => setBgLoadError('Unable to load custom background image.')}
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              )}
              {canRenderVideoPreview ? (
                <>
                  {renderedCameraCanvas}
                  <LiveEffectStickerOverlay
                    effectConfig={effectConfig}
                    stickerConfig={stickerConfig}
                    anchorsRef={anchorsRef}
                    mirror={previewFacingMode === 'user'}
                    videoAspect={videoAspect}
                    className="z-10"
                  />
                </>
              ) : (
                <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-3 text-center">
                  <img
                    src={hostAvatarFallback}
                    alt={myAccount.displayName}
                    className="w-24 h-24 rounded-full object-cover border-2 border-[#E879F9] shadow-[0_0_24px_rgba(168,85,247,0.65)]"
                  />
                  <span className="mt-2 text-[11px] font-semibold text-[#F5D0FE]">
                    {previewError ? 'Camera Permission Needed' : 'Camera Off'}
                  </span>
                </div>
              )}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#080217]/80 via-[#080217]/30 to-transparent z-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#080217]/95 via-[#080217]/55 to-transparent z-10"
            />
          </div>
        )}

        {normalizedTabType === 'voice' && (
          <div className={`absolute inset-0 z-0 ${studioSettings.backdropGradient}`}>
            {roomCoverUrl && (
              <img
                src={roomCoverUrl}
                alt="Voice Room Backdrop"
                onError={() => setBgLoadError('Unable to load custom background image.')}
                className="absolute inset-0 w-full h-full object-cover opacity-30"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 flex items-center justify-between gap-1 opacity-60"
            >
              {eqBars.map((baseH, idx) => (
                <span
                  key={idx}
                  className="w-1.5 sm:w-2 rounded-full bg-gradient-to-t from-[#9333EA] via-[#E879F9] to-[#F5D0FE] transition-[height] duration-100"
                  style={{
                    height: `${Math.min(125, Math.round(baseH * micBoost))}px`,
                  }}
                />
              ))}
            </div>
            <LiveEffectStickerOverlay
              effectConfig={effectConfig}
              stickerConfig={stickerConfig}
              anchorsRef={anchorsRef}
              mirror={false}
              videoAspect={9 / 16}
              className="z-10"
            />
          </div>
        )}

        {normalizedTabType === 'game_live' && (
          <div className="absolute inset-0 z-0 bg-[#0A051D]">
            {gameScreenStream ? (
              <video
                ref={gameScreenVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain bg-black"
              />
            ) : roomCoverUrl ? (
              <img
                src={roomCoverUrl}
                alt="Gaming Stream Cover"
                onError={() => setBgLoadError('Unable to load custom background image.')}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className={`w-full h-full ${studioSettings.backdropGradient}`} />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#080217]/80 via-[#080217]/25 to-transparent z-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#080217]/95 via-[#080217]/55 to-transparent z-10"
            />
          </div>
        )}

        {normalizedTabType === 'multi_guest' && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${studioSettings.backdropGradient}`}
          >
            {roomCoverUrl && (
              <img
                src={roomCoverUrl}
                alt=""
                onError={() => setBgLoadError('Unable to load custom background image.')}
                className="w-full h-full object-cover opacity-65"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-[#1A083E]/24 via-[#160738]/28 to-[#11052B]/42" />
          </div>
        )}

        {/* COMPACT HIRAYA HEADER & SUBHEADER */}
        <div className="relative z-20 shrink-0">
          <header className="px-3 pt-[max(0.45rem,env(safe-area-inset-top))] pb-1.5 flex items-center justify-between gap-2 bg-[#080217]/75">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back"
                className="w-8 h-8 rounded-full bg-black/45 border border-white/20 text-white hover:border-[#F4D06F] flex items-center justify-center active:scale-95 transition-transform duration-75 cursor-pointer shrink-0"
              >
                <ArrowLeft size={16} />
              </button>
              <HirayaLogo size={25} compact showText showTagline={false} />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateWallet?.()}
                className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 min-h-[28px] rounded-full bg-black/50 border border-[#A855F7]/65 text-[11px] font-extrabold text-white hover:border-[#F4D06F] cursor-pointer tabular-nums active:scale-95 transition-transform duration-75"
                title="Recharge Diamonds"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <polygon points="6,4 18,4 22,10 12,21 2,10" fill="#0EA5E9" />
                  <polygon points="6,4 18,4 16,10 8,10" fill="#7DD3FC" />
                  <polygon points="8,10 16,10 12,21" fill="#38BDF8" />
                  <polygon points="2,10 8,10 12,21" fill="#0284C7" />
                  <polygon points="16,10 22,10 12,21" fill="#0369A1" />
                </svg>
                <span>{diamondBalance.toLocaleString()}</span>
                <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#1A0836] flex items-center justify-center">
                  <Plus size={10} strokeWidth={3} />
                </span>
              </button>

              <NotificationCenter
                notifications={notifications}
                members={members}
                onNavigate={(section, targetId) => {
                  onNavigateNotification?.(section, targetId);
                }}
              />

              <button
                type="button"
                onClick={() => onNavigateProfile?.()}
                aria-label="Open Profile"
                className="rounded-full active:scale-95 transition-transform duration-75 cursor-pointer shrink-0"
              >
                <img
                  src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                  alt={myAccount.displayName}
                  className="w-8 h-8 rounded-full object-cover border-[1.5px] border-[#F4D06F] bg-[#14072C]"
                />
              </button>
            </div>
          </header>

          {/* Compact Mode Title Bar */}
          <div className="px-3 pt-1 pb-1 flex items-center justify-between gap-2">
            <div className="w-7" aria-hidden="true" />
            <div className="text-center">
              <div className="inline-flex items-center justify-center gap-1.5">
                <ActiveModeIcon size={15} className="text-[#F5D0FE]" />
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                  Live Setup
                </h1>
              </div>
              <p className="text-[10.5px] font-medium text-[#EDE9FE]/90 -mt-0.5">
                {activeMeta.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleToolSheet('help')}
              aria-label="Live Setup Guide"
              className="w-7 h-7 rounded-full bg-black/45 border border-white/30 text-white hover:border-[#F4D06F] flex items-center justify-center cursor-pointer shrink-0"
            >
              <HelpCircle size={14} />
            </button>
          </div>

          {/* Multi-Guest & Voice Room Inline Preset + Public/Private Control Strip */}
          {(normalizedTabType === 'multi_guest' || normalizedTabType === 'voice') && (
            <div className="px-2.5 pb-1 space-y-1">
              <div className="flex items-center justify-between gap-1.5 rounded-xl bg-[#14062F]/88 border border-[#A855F7]/35 px-2 py-1">
                {/* Stage Seat Presets: 4, 6, 8, 10, 12 */}
                <div
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                  role="group"
                  aria-label="Guest Seat Capacity"
                >
                  <span className="text-[9.5px] font-bold text-[#F4D06F] whitespace-nowrap mr-0.5">
                    Seats:
                  </span>
                  {MULTI_GUEST_STAGE_PRESETS.map((preset) => {
                    const active = maxSeats === preset.guestSeats;
                    return (
                      <button
                        key={preset.boxLabel}
                        type="button"
                        onClick={() => onChangeMaxSeats(preset.guestSeats)}
                        title={preset.sublabel}
                        className={`min-w-[26px] px-1.5 py-0.5 rounded-lg text-[10.5px] font-extrabold tabular-nums transition-colors cursor-pointer shrink-0 ${
                          active
                            ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white border border-[#F4D06F]/80'
                            : 'bg-black/35 text-[#DDD6FE] border border-white/10 hover:border-[#A855F7]/60'
                        }`}
                      >
                        {preset.boxLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Public / Private Live Switch */}
                <div
                  className="inline-flex items-center rounded-lg bg-black/45 border border-white/15 p-0.5 shrink-0"
                  role="group"
                  aria-label="Live Access Mode"
                >
                  <button
                    type="button"
                    onClick={() => onChangeAccessMode('public')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-extrabold cursor-pointer transition-colors ${
                      accessMode === 'public'
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[#C4B5FD]'
                    }`}
                  >
                    <Globe size={9} />
                    <span>PUBLIC</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeAccessMode('private')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-extrabold cursor-pointer transition-colors ${
                      accessMode === 'private'
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[#C4B5FD]'
                    }`}
                  >
                    <Lock size={9} />
                    <span>PRIVATE</span>
                  </button>
                </div>
              </div>

              <p className="px-1 text-center text-[9.5px] font-medium text-[#DDD6FE]/90 truncate">
                {accessMode === 'public'
                  ? 'PUBLIC LIVE: Viewers can choose to join an available Guest seat.'
                  : 'PRIVATE LIVE: Viewers must request permission before joining a Guest seat.'}
              </p>
            </div>
          )}
        </div>

        {/* CENTER INTERACTIVE STAGE */}
        <div className="relative z-20 flex-1 min-h-0 flex flex-col justify-center">
          {/* PANEL 1: MULTI-GUEST LIVE (Adaptive Host + N Guest Slots) */}
          {normalizedTabType === 'multi_guest' && (
            <MultiGuestStagePreview
              myAccount={myAccount}
              maxSeats={maxSeats}
              isLandscape={isLandscape}
              roomTitle={roomTitle}
              accessMode={accessMode}
              invitedGuestUids={invitedGuestUids}
              memberByUid={memberByUid}
              previewCamOn={previewCamOn}
              previewError={previewError}
              previewMicLevel={effectiveMicLevel}
              previewFacingMode={previewFacingMode}
              onTogglePreviewCam={onTogglePreviewCam}
              onFlipPreviewCamera={onFlipPreviewCamera}
              onRetryPreview={onRetryPreview}
              onOpenInviteSlot={openInviteForSlot}
              onOpenMore={() => toggleToolSheet('more')}
              hostCameraSurface={renderedCameraCanvas}
              anchorsRef={anchorsRef}
              videoAspect={videoAspect}
              effectConfig={effectConfig}
              stickerConfig={stickerConfig}
              backdropGradient={studioSettings.backdropGradient}
              roomCoverUrl={roomCoverUrl}
            />
          )}

          {/* PANEL 2: STANDARD LIVE */}
          {normalizedTabType === 'standard_live' && (
            <div className="relative w-full h-full">
              <button
                type="button"
                onClick={onTogglePreviewCam}
                aria-label={previewCamOn ? 'Turn Camera Off' : 'Turn Camera On'}
                className="absolute top-2 left-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 border border-white/15 text-[10px] font-semibold text-white cursor-pointer"
              >
                {previewCamOn ? <Video size={12} /> : <VideoOff size={12} />}
                <span>{previewCamOn ? 'Cam On' : 'Cam Off'}</span>
              </button>

              <button
                type="button"
                onClick={onFlipPreviewCamera}
                className="absolute bottom-2 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 border border-white/25 text-[11px] font-bold text-white hover:border-[#F4D06F] cursor-pointer active:scale-95 transition-transform duration-75"
              >
                <SwitchCamera size={13} />
                <span>Switch Camera</span>
              </button>
            </div>
          )}

          {/* PANEL 3: VOICE ROOM LIVE */}
          {normalizedTabType === 'voice' && (
            <div className="relative w-full h-full flex items-center justify-center px-3">
              <div className="relative z-10 w-full flex items-center justify-between gap-2 max-w-[360px]">
                <div className="flex flex-col gap-5">
                  {[0, 1].map((slotIdx) => {
                    const uid = invitedGuestUids[slotIdx];
                    const guest = uid ? memberByUid.get(uid) : undefined;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => openInviteForSlot(slotIdx)}
                        className="flex flex-col items-center gap-1 cursor-pointer group active:scale-95 transition-transform duration-75"
                      >
                        <span className="w-14 h-14 rounded-full bg-[#240B52]/75 border border-[#C084FC]/60 group-hover:border-[#F4D06F] shadow-[0_0_20px_rgba(168,85,247,0.45)] flex items-center justify-center text-white overflow-hidden">
                          {guest ? (
                            <img
                              src={guest.profilePicture || '/hiraya-emblem.svg'}
                              alt={guest.displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Plus size={20} />
                          )}
                        </span>
                        <span className="text-[11px] font-semibold text-[#F3E8FF] max-w-[68px] truncate">
                          {guest ? guest.displayName.split(' ')[0] : `Guest ${slotIdx + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative flex flex-col items-center justify-center">
                  <div className="relative p-1 rounded-full bg-gradient-to-b from-[#F5D0FE] via-[#C084FC] to-[#7C3AED] shadow-[0_0_32px_rgba(217,70,239,0.7)]">
                    <img
                      src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                      alt={myAccount.displayName}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-2 border-[#160535] bg-[#12042B]"
                    />
                  </div>
                  <span className="-mt-3.5 relative z-20 inline-flex items-center gap-1 px-4 py-1 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] border border-[#F5D0FE]/80 text-xs font-bold text-white">
                    <Mic size={12} />
                    <span>Host</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleToolSheet('more')}
                    className="mt-2 px-2.5 py-0.5 rounded-full bg-black/45 text-[10px] font-semibold text-[#E9D5FF] cursor-pointer"
                  >
                    {maxSeats} Guest Seats
                  </button>
                </div>

                <div className="flex flex-col gap-5">
                  {[2, 3].map((slotIdx) => {
                    const uid = invitedGuestUids[slotIdx];
                    const guest = uid ? memberByUid.get(uid) : undefined;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => openInviteForSlot(slotIdx)}
                        className="flex flex-col items-center gap-1 cursor-pointer group active:scale-95 transition-transform duration-75"
                      >
                        <span className="w-14 h-14 rounded-full bg-[#240B52]/75 border border-[#C084FC]/60 group-hover:border-[#F4D06F] shadow-[0_0_20px_rgba(168,85,247,0.45)] flex items-center justify-center text-white overflow-hidden">
                          {guest ? (
                            <img
                              src={guest.profilePicture || '/hiraya-emblem.svg'}
                              alt={guest.displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Plus size={20} />
                          )}
                        </span>
                        <span className="text-[11px] font-semibold text-[#F3E8FF] max-w-[68px] truncate">
                          {guest ? guest.displayName.split(' ')[0] : `Guest ${slotIdx + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PANEL 4: GAMING LIVE */}
          {normalizedTabType === 'game_live' && (
            <div className="relative w-full h-full">
              {!gameScreenStream && !roomCoverUrl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-[#1C1042]/85 flex items-center justify-center mb-2.5">
                    <Monitor size={26} className="text-[#E879F9]" />
                  </div>
                  {canCaptureScreen ? (
                    <>
                      <p className="text-sm font-bold text-white">
                        Game Screen Capture
                      </p>
                      <p className="text-[11px] text-[#C4B5FD] mt-1 max-w-[270px]">
                        Preview your game window or screen now, or share automatically on Start Live.
                      </p>
                      <button
                        type="button"
                        onClick={onRequestGameScreen}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#7C3AED] text-[11px] font-bold text-white cursor-pointer"
                      >
                        <Monitor size={13} />
                        <span>Capture Game Screen</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-bold text-white">
                        Mobile Screen Capture Notice
                      </p>
                      <p className="text-[10.5px] text-[#C4B5FD] mt-1 max-w-[265px] leading-snug">
                        This mobile browser blocks background game capture. Set a game cover &amp; stream facecam + voice.
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleToolSheet('background')}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#240B52]/90 text-[10.5px] font-bold text-[#F4D06F] cursor-pointer"
                      >
                        <ImageIcon size={12} />
                        <span>Set Game Cover</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {gameScreenStream && (
                <div className="absolute top-2 left-3 z-20 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#10B981]/90 text-[10px] font-extrabold text-[#04140D]">
                    <Monitor size={11} />
                    <span>Screen Ready</span>
                  </span>
                  <button
                    type="button"
                    onClick={onStopGameScreen}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/65 text-[10px] font-semibold text-white cursor-pointer"
                  >
                    <MonitorOff size={11} />
                    <span>Stop</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => toggleToolSheet('more')}
                className="absolute top-2 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 text-[10.5px] font-bold text-[#FFF7D6] cursor-pointer"
              >
                <Gamepad2 size={12} className="text-[#F4D06F]" />
                <span className="truncate max-w-[140px]">
                  {roomTitle.trim() || 'Gaming Live'}
                </span>
              </button>

              <div className="absolute bottom-2 left-3 z-20 w-24 h-20 sm:w-32 sm:h-24 rounded-xl overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.88)] bg-[#14072C]">
                {canRenderVideoPreview ? (
                  renderedCameraCanvas
                ) : (
                  <img
                    src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                    alt={myAccount.displayName}
                    className="w-full h-full object-cover"
                  />
                )}
                {canRenderVideoPreview && (
                  <button
                    type="button"
                    onClick={onFlipPreviewCamera}
                    aria-label="Flip PiP Camera"
                    className="absolute top-1 right-1 z-30 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SwitchCamera size={10} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Non-blocking Error / Permission Notice */}
          {activeErrorMessage && (
            <div className="absolute bottom-1 inset-x-3 z-30 flex items-center justify-center gap-2 text-[10.5px] text-[#FDA4AF] bg-black/75 border border-rose-400/40 rounded-full py-1 px-3 text-center">
              <AlertCircle size={12} className="shrink-0" />
              <span className="truncate">{activeErrorMessage}</span>
              {previewError && onRetryPreview && (
                <button
                  type="button"
                  onClick={onRetryPreview}
                  className="shrink-0 inline-flex items-center gap-1 underline font-bold text-[#F4D06F] cursor-pointer"
                >
                  <RefreshCw size={10} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* EXPANDABLE TOOL DRAWER */}
        {activeSheet && (
          <LiveSetupSheets
            key={activeSheet}
            activeSheet={activeSheet}
            onCloseSheet={() => setActiveSheet(null)}
            myAccount={myAccount}
            isAdmin={isAdmin}
            normalizedTabType={normalizedTabType}
            activeSubtitle={activeMeta.subtitle}
            selectedBackgroundId={studioSettings.backgroundId ?? 'royal'}
            onSelectBackdrop={handleSelectBackdrop}
            onRestoreDefaultBackground={handleRestoreDefaultBackground}
            roomCoverUrl={roomCoverUrl}
            onRemoveCustomCover={() => {
              setBgLoadError(null);
              onChangeRoomCoverUrl('');
            }}
            coverInputRef={coverInputRef}
            uploadingCover={uploadingCover}
            cameraBackground={cameraBackground}
            onChangeCameraBackground={handleChangeCameraBackground}
            beautyDraft={beautyDraft}
            onChangeBeautyDraft={setBeautyDraft}
            onApplyBeauty={handleApplyBeauty}
            onCancelBeauty={handleCancelBeauty}
            onResetBeauty={handleResetBeauty}
            colorFilter={colorFilter}
            onChangeColorFilter={handleChangeColorFilter}
            beforeAfterMode={beforeAfterMode}
            onChangeBeforeAfterMode={setBeforeAfterMode}
            landmarkerStatus={landmarkerStatus}
            effectConfig={effectConfig}
            onChangeEffectConfig={handleChangeEffectConfig}
            onResetEffect={handleResetEffect}
            stickerConfig={stickerConfig}
            onChangeStickerConfig={handleChangeStickerConfig}
            onResetSticker={handleResetSticker}
            musicOn={musicOn}
            onToggleMusic={() => setMusicOn((v) => !v)}
            musicTrackId={musicTrackId}
            onSelectMusicTrack={(id) => {
              setMusicTrackId(id);
              onChangeRoomCategory('Music & Singing');
            }}
            musicVolume={musicVolume}
            onChangeMusicVolume={setMusicVolume}
            maxSeats={maxSeats}
            maxAllowedSeats={maxAllowedSeats}
            onChangeMaxSeats={onChangeMaxSeats}
            activeInviteSlot={activeInviteSlot}
            onChangeInviteSlot={setActiveInviteSlot}
            inviteSearch={inviteSearch}
            onChangeInviteSearch={setInviteSearch}
            invitedGuestUids={invitedGuestUids}
            invitableMembers={invitableMembers}
            onAssignInvitedGuest={onAssignInvitedGuest}
            roomTitle={roomTitle}
            onChangeRoomTitle={onChangeRoomTitle}
            roomCategory={roomCategory}
            onChangeRoomCategory={onChangeRoomCategory}
            roomEventTitle={roomEventTitle}
            onChangeRoomEventTitle={onChangeRoomEventTitle}
            events={events}
            accessMode={accessMode}
            onChangeAccessMode={onChangeAccessMode}
            restricted={restricted}
            onChangeRestricted={onChangeRestricted}
            previewMicLevel={effectiveMicLevel}
            onRetryPreview={onRetryPreview}
          />
        )}

        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          onChange={onUploadCoverFile}
          className="hidden"
        />

        {/* BOTTOM CONTROLS: 5-Button Toolbar + Start Live + 4-Tab Dock */}
        <div className="relative z-20 shrink-0 space-y-2 pt-1.5 bg-gradient-to-t from-[#080217]/95 via-[#080217]/80 to-transparent">
          <div className="px-3">
            {normalizedTabType === 'voice' ? (
              <div className="grid grid-cols-5 gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleToolSheet('background')}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'background'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <ImageIcon size={16} />
                  <span className="text-[9.5px] font-semibold">Background</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('effects')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'effects'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <Sparkles size={16} />
                  <span className="text-[9.5px] font-semibold">Effects</span>
                  {effectConfig.enabled && effectConfig.id !== 'none' && (
                    <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-[#F4D06F]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('sticker')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'sticker'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <Smile size={16} />
                  <span className="text-[9.5px] font-semibold">Sticker</span>
                  {stickerConfig.enabled && stickerConfig.id && (
                    <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-[#34D399]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('music')}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    musicOn || activeSheet === 'music'
                      ? 'bg-[#581C87] border-[#F4D06F] text-[#FDE68A]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <Music size={16} />
                  <span className="text-[9.5px] font-semibold">Music</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('more')}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'more'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <MoreHorizontal size={16} />
                  <span className="text-[9.5px] font-semibold">More</span>
                </button>
              </div>
            ) : normalizedTabType === 'game_live' ? (
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={onTogglePreviewCam}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    previewCamOn
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <Camera size={16} />
                  <span className="text-[9.5px] font-semibold">Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('background')}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'background'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <ImageIcon size={16} />
                  <span className="text-[9.5px] font-semibold">Background</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('filter')}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'filter'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <Wand2 size={16} />
                  <span className="text-[9.5px] font-semibold">Filter</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('more')}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'more'
                      ? 'bg-[#3B0764] border-[#F4D06F]/80 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <MoreHorizontal size={16} />
                  <span className="text-[9.5px] font-semibold">More</span>
                </button>
              </div>
            ) : (
              /* COMPACT 5-BUTTON TOOLBAR: Background | Filter | Effects | Sticker | More */
              <div className="grid grid-cols-5 gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleToolSheet('background')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'background'
                      ? 'bg-[#3B0764] border-[#F4D06F]/85 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <ImageIcon size={16} />
                  <span className="text-[9.5px] font-semibold">Background</span>
                  {needsCameraBg && (
                    <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('filter')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'filter'
                      ? 'bg-[#3B0764] border-[#F4D06F]/85 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <Wand2 size={16} />
                  <span className="text-[9.5px] font-semibold">Filter</span>
                  {(committedBeauty.enabled || hasColorFilter) && (
                    <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-[#E879F9]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('effects')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'effects'
                      ? 'bg-[#3B0764] border-[#F4D06F]/85 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <Sparkles size={16} />
                  <span className="text-[9.5px] font-semibold">Effects</span>
                  {effectConfig.enabled && effectConfig.id !== 'none' && (
                    <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-[#F4D06F]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('sticker')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'sticker'
                      ? 'bg-[#3B0764] border-[#F4D06F]/85 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <Smile size={16} />
                  <span className="text-[9.5px] font-semibold">Sticker</span>
                  {stickerConfig.enabled && stickerConfig.id && (
                    <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-[#34D399]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('more')}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl border cursor-pointer active:scale-95 transition-transform duration-75 ${
                    activeSheet === 'more'
                      ? 'bg-[#3B0764] border-[#F4D06F]/85 text-[#FFF7D6]'
                      : 'bg-[#1B093F]/85 border-[#A855F7]/45 text-[#F3E8FF]'
                  }`}
                >
                  <MoreHorizontal size={16} />
                  <span className="text-[9.5px] font-semibold">More</span>
                </button>
              </div>
            )}
          </div>

          {/* Primary Start Live Button */}
          <div className="px-4">
            <button
              type="button"
              disabled={creatingRoom || (myAccount.isMuted && !isAdmin)}
              onClick={handleValidatedStartLive}
              className="w-full h-11 sm:h-12 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#7E22CE] border border-[#E9D5FF]/75 shadow-[0_0_22px_rgba(168,85,247,0.65)] hover:brightness-110 text-sm sm:text-base font-extrabold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-transform duration-75"
            >
              {creatingRoom ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>Starting Live...</span>
                </>
              ) : (
                <>
                  <Radio size={17} />
                  <span>Start Live</span>
                </>
              )}
            </button>
          </div>

          {/* Bottom 4-Tab Live Mode Switcher */}
          <nav
            aria-label="Live Mode Switcher"
            className="grid grid-cols-4 border-t border-[#A855F7]/40 bg-[#11042B]/96 pb-[env(safe-area-inset-bottom)]"
          >
            {STUDIO_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = normalizedTabType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeRoomType(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 border-t-2 cursor-pointer transition-colors duration-100 ${
                    isActive
                      ? 'border-[#FACC15] bg-gradient-to-b from-[#B45309]/55 via-[#6B21A8]/65 to-[#1E0542]/95 text-[#FEF08A]'
                      : 'border-transparent text-[#DDD6FE]/85 hover:text-white'
                  }`}
                >
                  <Icon
                    size={17}
                    className={isActive ? 'text-[#FDE047]' : 'text-[#E9D5FF]'}
                  />
                  <span className="text-[9.5px] font-bold leading-none whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
});
