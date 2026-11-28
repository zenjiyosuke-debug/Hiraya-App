import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type RefObject,
} from 'react';
import { NO_AUTOFILL_TEXT_INPUT_PROPS } from '../../utils/noAutofillInputProps';
import {
  AlertCircle,
  ArrowUpDown,
  Award,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Crown,
  Gamepad2,
  Heart,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Lock,
  Megaphone,
  Mic,
  Monitor,
  MonitorOff,
  Music,
  Plus,
  QrCode,
  RefreshCw,
  Settings,
  Share2,
  Smartphone,
  Sofa,
  Sparkles,
  Sun,
  SwitchCamera,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type {
  HirayaEvent,
  LiveRoomType,
  MemberDirectoryProfile,
  NotificationItem,
  UserAccount,
  WalletAccount,
} from '../../types/community';
import {
  DEFAULT_FACE_ANCHORS,
  type FaceAnchors,
} from './camera/faceRegions';
import type {
  BeforeAfterMode,
  BeautyWebGLRenderer,
  FaceTrackerSmoothingState,
  LandmarkerStatus,
} from './beautyEngine';
import { AdaptivePerformanceController } from './camera/adaptivePerformance';
import type {
  BackgroundMaskProcessor,
  SegmentationMaskFrame,
} from './camera/backgroundSegmenter';
import {
  isCameraBackgroundActive,
  resolveColorFilterPreset,
} from './camera/presetRegistry';
import { LiveEffectStickerOverlay } from './LiveEffectStickerOverlay';
import { LiveSetupSheets, VOICE_MUSIC_TRACKS } from './LiveSetupSheets';
import { MicWaveAvatarRing } from './MicWaveAvatarRing';
import {
  buildLegacyFilterCss,
  DEFAULT_LIVE_HASHTAGS,
  GUEST_SLOT_PRESETS,
  hasBeautyFaceFeatures,
  isBeautyConfigNeutral,
  LIVE_CATEGORIES,
  LIVE_STICKERS_CATALOG,
  NEUTRAL_BEAUTY_VALUES,
  ROOM_THEME_PRESETS,
  SEAT_COUNT_PRESETS,
  SETUP_CATEGORY_CHIPS,
  STAGE_BACKDROPS,
  STAGE_EFFECTS,
  STAGE_EFFECTS_CATALOG,
  STAGE_STICKERS,
  VIDEO_FILTERS,
  createDefaultStudioSettings,
  resolveBackdropImageById,
  resolveBackdropOptionById,
  type AudioLayoutVariant,
  type BeautyFilterConfig,
  type CameraBackgroundConfig,
  type CameraFacingMode,
  type ColorFilterConfig,
  type LiveAccessMode,
  type LiveEffectConfig,
  type LiveStickerConfig,
  type MicDecorId,
  type MultiGuestLayoutVariant,
  type StudioAppliedSettings,
  type StudioToolSheet,
  type VoiceWaveId,
} from './liveSetupTypes';
import { preloadStageBackdropImages } from './liveThemeMedia';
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

const STUDIO_DOCK_TABS: ReadonlyArray<{
  id: LiveRoomType;
  label: string;
  subtitle: string;
}> = [
  { id: 'multi_guest', label: 'Multi-guest LIVE', subtitle: 'Multi-guest LIVE' },
  { id: 'standard_live', label: 'LIVE', subtitle: 'LIVE' },
  { id: 'voice', label: 'Audio LIVE', subtitle: 'Audio LIVE' },
  { id: 'game_live', label: 'Game LIVE', subtitle: 'Game LIVE' },
];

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
}: LiveSetupStudioProps) {
  const [activeSheet, setActiveSheet] = useState<StudioToolSheet>(null);
  const [activeInviteSlot, setActiveInviteSlot] = useState<number>(0);
  const [inviteSearch, setInviteSearch] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [bgLoadError, setBgLoadError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [standardExpanded, setStandardExpanded] = useState(false);
  const [hashtagsExpanded, setHashtagsExpanded] = useState(false);
  const [isLandscape, setIsLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerWidth > window.innerHeight && window.innerWidth >= 560
      : false
  );
  const hasCustomTitleRef = useRef(false);

  const normalizedTabType: LiveRoomType =
    roomType === 'video' || roomType === 'camera' ? 'multi_guest' : roomType;

  // Committed + Draft Beauty Filter state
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

  const isBeautySheetOpen =
    activeSheet === 'beauty' || activeSheet === 'filter';

  useEffect(() => {
    if (!isBeautySheetOpen) {
      setBeautyDraft(committedBeauty);
      setBeforeAfterMode('off');
    }
  }, [isBeautySheetOpen, committedBeauty]);

  const effectiveBeauty: BeautyFilterConfig = isBeautySheetOpen
    ? beautyDraft
    : committedBeauty;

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

  const selectedThemeId = studioSettings.themeId ?? 'default';
  const multiGuestLayout: MultiGuestLayoutVariant =
    studioSettings.multiGuestLayout ?? 'asymmetric';
  const audioLayout: AudioLayoutVariant =
    studioSettings.audioLayout ?? 'audio_9_standard';
  const micDecorId: MicDecorId = studioSettings.micDecorId ?? 'plus';
  const voiceWaveId: VoiceWaveId = studioSettings.voiceWaveId ?? 'none';
  const mirrorCamera = studioSettings.mirrorCamera ?? true;
  const fillLight = studioSettings.fillLight ?? 'off';
  const gameSource = studioSettings.gameSource ?? 'mobile';
  const selectedHashtags = studioSettings.hashtags ?? [];
  const blockedWords = studioSettings.blockedWords ?? [];
  const announcement = studioSettings.announcement ?? '';
  const selectedGame = studioSettings.selectedGame ?? '';

  // Active Room Theme or Stage Backdrop image & gradient
  const resolvedBackdrop = useMemo(
    () =>
      resolveBackdropOptionById(
        studioSettings.backgroundId,
        selectedThemeId
      ),
    [studioSettings.backgroundId, selectedThemeId]
  );
  const stageBackdropGradient =
    resolvedBackdrop?.gradient ||
    studioSettings.backdropGradient ||
    'bg-[linear-gradient(180deg,#1F0948_0%,#140533_55%,#0C0322_100%)]';
  const stageBackdropImageUrl =
    roomCoverUrl ||
    resolvedBackdrop?.imageUrl ||
    resolveBackdropImageById(studioSettings.backgroundId, selectedThemeId);

  // Voice Room ambient music player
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

  // Lazy MediaPipe + WebGL2 refs (only populated dynamically when needed)
  const anchorsRef = useRef<FaceAnchors>({ ...DEFAULT_FACE_ANCHORS });
  const smoothingStateRef = useRef<FaceTrackerSmoothingState | null>(null);
  const perfControllerRef = useRef<AdaptivePerformanceController>(
    new AdaptivePerformanceController()
  );
  const maskProcessorRef = useRef<BackgroundMaskProcessor | null>(null);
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
  const mirrorRef = useRef(mirrorCamera && previewFacingMode === 'user');
  mirrorRef.current = mirrorCamera && previewFacingMode === 'user';
  const cameraBackgroundRef = useRef(cameraBackground);
  cameraBackgroundRef.current = cameraBackground;
  const colorFilterRef = useRef(colorFilter);
  colorFilterRef.current = colorFilter;
  const studioSettingsRef = useRef(studioSettings);
  studioSettingsRef.current = studioSettings;
  const activeSheetRef = useRef(activeSheet);
  activeSheetRef.current = activeSheet;
  const dirtyRenderRef = useRef(true);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      preloadStageBackdropImages();
    }, 280);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 1800);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const needsFaceTracking = useMemo(() => {
    if (hasBeautyFaceFeatures(effectiveBeauty)) return true;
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

  useEffect(() => {
    dirtyRenderRef.current = true;
  }, [
    effectiveBeauty,
    beforeAfterMode,
    previewFacingMode,
    mirrorCamera,
    normalizedTabType,
    cameraBackground,
    colorFilter,
    studioSettings.filterId,
  ]);

  useEffect(() => {
    return () => {
      maskProcessorRef.current?.dispose();
      smoothingStateRef.current?.reset();
    };
  }, []);

  const activeMeta =
    STUDIO_DOCK_TABS.find((t) => t.id === normalizedTabType) ??
    STUDIO_DOCK_TABS[0];

  // Portrait / landscape listener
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

  // Bind screen capture video element
  useEffect(() => {
    const el = gameScreenVideoRef.current;
    if (!el) return;
    el.srcObject = gameScreenStream ?? null;
  }, [gameScreenStream, normalizedTabType]);

  // Ambient Web Audio synth for Mixer / Music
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

  // Lightweight localized mic level meter (Audio LIVE & Settings/Mixer)
  const [localMicLevel, setLocalMicLevel] = useState(0);
  const effectiveMicLevel = previewMicLevel > 0 ? previewMicLevel : localMicLevel;
  const shouldMeasureMic =
    !previewError &&
    Boolean(previewStream) &&
    (normalizedTabType === 'voice' ||
      activeSheet === 'mixer' ||
      activeSheet === 'settings');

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

  // Camera & Beauty pipeline flags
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
      (effectiveBeauty.enabled && !isBeautyConfigNeutral(effectiveBeauty)) ||
      needsCameraBg ||
      hasColorFilter);

  // Sync natural aspect ratio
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

  // Dynamically load MediaPipe Face Landmarker only when face tracking is active
  useEffect(() => {
    if (!needsCameraCanvas || !needsFaceTracking) {
      smoothingStateRef.current?.reset();
      return;
    }

    let cancelled = false;
    let loopTimerId = 0;
    let landmarkerRef: Awaited<
      ReturnType<typeof import('./beautyEngine')['acquireFaceLandmarker']>
    >['landmarker'] = null;
    let detectFn: typeof import('./beautyEngine')['detectFaceAnchorsFromVideo'] | null =
      null;
    let lastDetectVideoTime = -1;

    setLandmarkerStatus((prev) => (prev === 'ready' ? 'ready' : 'loading'));
    const deferTimer = window.setTimeout(() => {
      if (cancelled) return;
      import('./beautyEngine')
        .then(async (mod) => {
          if (cancelled) return;
          if (!smoothingStateRef.current) {
            smoothingStateRef.current = new mod.FaceTrackerSmoothingState();
          }
          detectFn = mod.detectFaceAnchorsFromVideo;
          const res = await mod.acquireFaceLandmarker();
          if (cancelled) return;
          landmarkerRef = res.landmarker;
          setLandmarkerStatus(res.status);
          dirtyRenderRef.current = true;
        })
        .catch(() => {
          if (!cancelled) setLandmarkerStatus('error');
        });
    }, 220);

    const scheduleNext = () => {
      if (cancelled) return;
      const intervalMs = perfControllerRef.current.getBudget().faceDetectIntervalMs;
      loopTimerId = window.setTimeout(runDetect, intervalMs);
    };

    const runDetect = () => {
      if (cancelled) return;
      const curSheet = activeSheetRef.current;
      const pauseForSheet =
        curSheet === 'theme' ||
        curSheet === 'seats' ||
        curSheet === 'settings' ||
        curSheet === 'games' ||
        curSheet === 'events' ||
        curSheet === 'blocked_words' ||
        curSheet === 'creator_center' ||
        curSheet === 'more';
      if (
        !pauseForSheet &&
        landmarkerRef &&
        detectFn &&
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
            anchorsRef.current = detectFn(
              landmarkerRef,
              video,
              anchorsRef.current,
              t0,
              smoothingStateRef.current ?? undefined,
              budget.tier === 'eco' ? 144 : 192
            );
            perfControllerRef.current.recordAiCost(performance.now() - t0, t0);
            dirtyRenderRef.current = true;
          } catch {
            // graceful keep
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

  // Dynamically load Selfie Segmenter only when Camera Blur / Virtual Background is enabled
  useEffect(() => {
    if (!needsCameraCanvas || !needsCameraBg) {
      latestMaskRef.current = null;
      maskProcessorRef.current?.dispose();
      return;
    }

    let cancelled = false;
    let loopTimerId = 0;
    let segmenterRef: Awaited<
      ReturnType<
        typeof import('./camera/backgroundSegmenter')['acquireBackgroundSegmenter']
      >
    >['segmenter'] = null;
    let lastSegVideoTime = -1;

    const deferTimer = window.setTimeout(() => {
      if (cancelled) return;
      import('./camera/backgroundSegmenter')
        .then(async (mod) => {
          if (cancelled) return;
          if (!maskProcessorRef.current) {
            maskProcessorRef.current = new mod.BackgroundMaskProcessor();
          }
          const res = await mod.acquireBackgroundSegmenter();
          if (cancelled) return;
          segmenterRef = res.segmenter;
          dirtyRenderRef.current = true;
        })
        .catch(() => {});
    }, 180);

    const scheduleNextSeg = () => {
      if (cancelled) return;
      const intervalMs = perfControllerRef.current.getBudget().segmentIntervalMs;
      loopTimerId = window.setTimeout(runSeg, intervalMs);
    };

    const runSeg = () => {
      if (cancelled) return;
      const curSheet = activeSheetRef.current;
      const pauseForSheet =
        curSheet === 'theme' ||
        curSheet === 'seats' ||
        curSheet === 'settings' ||
        curSheet === 'games' ||
        curSheet === 'events' ||
        curSheet === 'blocked_words' ||
        curSheet === 'creator_center' ||
        curSheet === 'more';
      if (
        !pauseForSheet &&
        segmenterRef &&
        maskProcessorRef.current &&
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
            // graceful keep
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

  // Lazy WebGL2 Beauty Pipeline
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
      import('./beautyEngine')
        .then((mod) => {
          if (cancelled || !beautyCanvasRef.current) return;
          try {
            renderer = new mod.BeautyWebGLRenderer(beautyCanvasRef.current);
            dirtyRenderRef.current = true;
          } catch {
            setWebglUnavailable(true);
          }
        })
        .catch(() => {
          if (!cancelled) setWebglUnavailable(true);
        });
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
      const mirror = mirrorRef.current;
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
      if (
        next === 'beauty' ||
        next === 'filter' ||
        prev === 'beauty' ||
        prev === 'filter'
      ) {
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

  // Theme / Layout / Background / Decor handlers (stable refs for memoized LiveSetupSheets)
  const handleSelectTheme = useCallback(
    (themeId: string) => {
      const curr = studioSettingsRef.current;
      const preset = ROOM_THEME_PRESETS.find((t) => t.id === themeId);
      const matchedBackdrop = preset
        ? STAGE_BACKDROPS.find((b) => b.id === preset.backdropId)
        : undefined;
      onChangeStudioSettings({
        ...curr,
        themeId,
        backgroundId: matchedBackdrop?.id ?? curr.backgroundId,
        backdropId: matchedBackdrop?.legacyId ?? curr.backdropId,
        backdropGradient: matchedBackdrop?.gradient ?? curr.backdropGradient,
        micDecorId: preset?.micDecorId ?? curr.micDecorId,
        voiceWaveId: preset?.voiceWaveId ?? curr.voiceWaveId,
      });
    },
    [onChangeStudioSettings]
  );

  const handleSelectBackdrop = useCallback(
    (backgroundId: string) => {
      setBgLoadError(null);
      const curr = studioSettingsRef.current;
      const found =
        STAGE_BACKDROPS.find((b) => b.id === backgroundId) ?? STAGE_BACKDROPS[0];
      onChangeRoomCoverUrl('');
      onChangeStudioSettings({
        ...curr,
        themeId: 'default',
        backdropId: found.legacyId,
        backdropGradient: found.gradient,
        backgroundId: found.id,
      });
    },
    [onChangeRoomCoverUrl, onChangeStudioSettings]
  );

  const handleRestoreDefaultBackground = useCallback(() => {
    setBgLoadError(null);
    const curr = studioSettingsRef.current;
    const def = STAGE_BACKDROPS[0];
    onChangeRoomCoverUrl('');
    onChangeStudioSettings({
      ...curr,
      themeId: 'default',
      backdropId: def.legacyId,
      backdropGradient: def.gradient,
      backgroundId: def.id,
    });
  }, [onChangeRoomCoverUrl, onChangeStudioSettings]);

  const handleChangeMultiGuestLayout = useCallback(
    (variant: MultiGuestLayoutVariant) => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        multiGuestLayout: variant,
      });
    },
    [onChangeStudioSettings]
  );

  const handleChangeAudioLayout = useCallback(
    (variant: AudioLayoutVariant) => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        audioLayout: variant,
      });
      if (variant === 'audio_12_classic' && maxSeats < 11) {
        onChangeMaxSeats(11);
      } else if (variant !== 'audio_12_classic' && maxSeats !== 8) {
        onChangeMaxSeats(8);
      }
    },
    [maxSeats, onChangeMaxSeats, onChangeStudioSettings]
  );

  const handleChangeMicDecor = useCallback(
    (id: MicDecorId) => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        micDecorId: id,
      });
    },
    [onChangeStudioSettings]
  );

  const handleChangeVoiceWave = useCallback(
    (id: VoiceWaveId) => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        voiceWaveId: id,
      });
    },
    [onChangeStudioSettings]
  );

  const handleRemoveCustomCover = useCallback(() => {
    setBgLoadError(null);
    onChangeRoomCoverUrl('');
  }, [onChangeRoomCoverUrl]);

  const handleCloseSheet = useCallback(
    (savedToast?: string) => {
      setActiveSheet(null);
      if (savedToast) showToast(savedToast);
    },
    [showToast]
  );

  const handleChangeCameraBackground = useCallback(
    (next: CameraBackgroundConfig) => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        cameraBackground: next,
      });
    },
    [onChangeStudioSettings]
  );

  // Beauty Draft & Commit
  const handleBeautyDraftChange = (
    next: BeautyFilterConfig,
    commitImmediately?: boolean
  ) => {
    setBeautyDraft(next);
    if (commitImmediately) {
      const colorMatch = resolveColorFilterPreset(
        colorFilter,
        studioSettings.filterId
      );
      const filterCss = colorMatch.active
        ? colorMatch.preset.cssPreview
        : buildLegacyFilterCss(next);
      onChangeStudioSettings({
        ...studioSettings,
        filterCss,
        beautyFilter: next,
      });
    }
  };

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
    const resetCfg: BeautyFilterConfig = {
      enabled: false,
      activePreset: null,
      values: { ...NEUTRAL_BEAUTY_VALUES },
    };
    setBeautyDraft(resetCfg);
    onChangeStudioSettings({
      ...studioSettings,
      filterId: 'none',
      filterCss: 'none',
      beautyFilter: resetCfg,
      colorFilter: { id: 'none', intensity: 0 },
    });
  };

  const handleChangeColorFilter = useCallback(
    (next: ColorFilterConfig) => {
      const resolved = resolveColorFilterPreset(next);
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        filterId: resolved.preset.id,
        filterCss: resolved.active
          ? resolved.preset.cssPreview
          : buildLegacyFilterCss(beautyDraft),
        colorFilter: next,
      });
    },
    [beautyDraft, onChangeStudioSettings]
  );

  // Effect & Sticker actions
  const handleChangeEffectConfig = useCallback(
    (next: LiveEffectConfig) => {
      const catalogMatch = STAGE_EFFECTS_CATALOG.find((e) => e.id === next.id);
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        effectId: next.enabled ? (catalogMatch?.legacyId ?? 'crown') : 'none',
        effectConfig: next,
      });
    },
    [onChangeStudioSettings]
  );

  const handleResetEffect = useCallback(() => {
    onChangeStudioSettings({
      ...studioSettingsRef.current,
      effectId: 'none',
      effectConfig: {
        enabled: false,
        id: 'none',
        intensity: 60,
      },
    });
  }, [onChangeStudioSettings]);

  const handleChangeStickerConfig = useCallback(
    (next: LiveStickerConfig) => {
      const stickerMatch = next.id
        ? LIVE_STICKERS_CATALOG.find((s) => s.id === next.id)
        : undefined;
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        stickerBadge: next.enabled && stickerMatch ? stickerMatch.badge : '',
        stickerConfig: next,
      });
    },
    [onChangeStudioSettings]
  );

  const handleResetSticker = useCallback(() => {
    onChangeStudioSettings({
      ...studioSettingsRef.current,
      stickerBadge: '',
      stickerConfig: {
        enabled: false,
        id: null,
      },
    });
  }, [onChangeStudioSettings]);

  const handleToggleMusic = useCallback(() => {
    setMusicOn((v) => !v);
  }, []);

  const handleChangeAnnouncement = useCallback(
    (val: string) => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        announcement: val,
      });
    },
    [onChangeStudioSettings]
  );

  const handleToggleMirrorCamera = useCallback(() => {
    const curr = studioSettingsRef.current;
    onChangeStudioSettings({
      ...curr,
      mirrorCamera: !(curr.mirrorCamera ?? true),
    });
  }, [onChangeStudioSettings]);

  const handleChangeFillLight = useCallback(
    (val: 'off' | 'soft' | 'warm') => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        fillLight: val,
      });
    },
    [onChangeStudioSettings]
  );

  const handleChangeBlockedWords = useCallback(
    (words: string[]) => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        blockedWords: words,
      });
    },
    [onChangeStudioSettings]
  );

  const handleSelectGame = useCallback(
    (gameName: string) => {
      onChangeStudioSettings({
        ...studioSettingsRef.current,
        selectedGame: gameName,
      });
    },
    [onChangeStudioSettings]
  );

  const handleOpenSheet = useCallback((sheet: Exclude<StudioToolSheet, null>) => {
    setActiveSheet(sheet);
  }, []);

  const handleDismissGameTutorial = useCallback(
    (neverShowAgain: boolean) => {
      const curr = studioSettingsRef.current;
      onChangeStudioSettings({
        ...curr,
        gameTutorialDismissed: neverShowAgain || curr.gameTutorialDismissed,
      });
      setActiveSheet(null);
    },
    [onChangeStudioSettings]
  );

  const handleShareSetup = useCallback(() => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const shareTitle = roomTitle.trim() || `${myAccount.displayName} Live on HIRAYA`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      void navigator
        .share({
          title: shareTitle,
          text: `Join ${shareTitle} on HIRAYA LIVE!`,
          url,
        })
        .catch(() => {});
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard
        .writeText(url)
        .then(() => showToast('Copied invite link!'))
        .catch(() => showToast('Invite link ready!'));
    } else {
      showToast('Invite link ready!');
    }
  }, [myAccount.displayName, roomTitle, showToast]);

  const handleToggleHashtag = (tag: string) => {
    const nextTags = selectedHashtags.includes(tag)
      ? selectedHashtags.filter((t) => t !== tag)
      : [...selectedHashtags, tag];
    onChangeStudioSettings({
      ...studioSettings,
      hashtags: nextTags,
    });
  };

  const handleSelectCategoryChip = (chip: (typeof SETUP_CATEGORY_CHIPS)[number]) => {
    onChangeRoomCategory(chip.categoryValue);
    if (!hasCustomTitleRef.current) {
      onChangeRoomTitle(chip.defaultTitle);
    }
  };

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
        'Microphone access is required for Audio LIVE. Tap Retry to grant permission.'
      );
      return;
    }

    if (
      normalizedTabType === 'game_live' &&
      gameSource === 'mobile' &&
      !studioSettings.gameTutorialDismissed &&
      !gameScreenStream
    ) {
      setActiveSheet('tutorial');
      return;
    }

    onStartLive();
  };

  const activePreviewStream =
    previewStream ??
    ((previewVideoRef.current?.srcObject as MediaStream | null) ?? null);
  const effectiveMirror = mirrorCamera && previewFacingMode === 'user';

  const renderedCameraCanvas = (
    <div className="relative w-full h-full bg-[#090218]/65">
      {!needsWebGLPreview ? (
        <DirectCameraPreviewVideo
          stream={activePreviewStream}
          mirror={effectiveMirror}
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

  const hostAvatarFallback =
    myAccount.profilePicture || roomCoverUrl || '/hiraya-emblem.svg';
  const activeEventLabel =
    roomEventTitle ||
    events.find((e) => e.active)?.title ||
    'Pinoy Host Gala 2026';

  const activeErrorMessage =
    validationError || roomError || bgLoadError || gameScreenError || previewError;

  // Audio LIVE seat count (8 guests = 9 seats default, or 11 guests = 12 seats)
  const audioGuestCount = maxSeats >= 11 ? 11 : 8;

  const renderAudioGuestSlot = (slotIdx: number, compact = false) => {
    const uid = invitedGuestUids[slotIdx];
    const guest = uid ? memberByUid.get(uid) : undefined;
    const sizeCls = compact ? 'w-11 h-11' : 'w-14 h-14';
    return (
      <button
        key={slotIdx}
        type="button"
        onClick={() => openInviteForSlot(slotIdx)}
        className="flex flex-col items-center gap-1 cursor-pointer group active:scale-95 transition-transform duration-75"
      >
        <span
          className={`${sizeCls} rounded-full bg-white/12 border border-white/20 group-hover:border-cyan-300 flex items-center justify-center text-white/85 overflow-hidden shadow-lg`}
        >
          {guest ? (
            <img
              src={guest.profilePicture || '/hiraya-emblem.svg'}
              alt={guest.displayName}
              decoding="async"
              className="w-full h-full object-cover"
            />
          ) : micDecorId === 'sofa' ? (
            <Sofa size={compact ? 16 : 20} />
          ) : micDecorId === 'heart' ? (
            <Heart size={compact ? 16 : 20} className="text-rose-300" />
          ) : micDecorId === 'crown' ? (
            <Crown size={compact ? 16 : 20} className="text-amber-300" />
          ) : (
            <Plus size={compact ? 17 : 21} strokeWidth={2.1} />
          )}
        </span>
        <span className="text-[10.5px] font-medium text-white/75 max-w-[60px] truncate">
          {guest ? guest.displayName.split(' ')[0] : String(slotIdx + 1)}
        </span>
      </button>
    );
  };

  return (
    <div
      role="region"
      aria-label="HIRAYA Live Setup"
      className="fixed inset-0 z-50 bg-[#0A031C] text-white flex flex-col overflow-hidden select-none"
    >
      {/* Hidden backing <video> for WebGL2 / MediaPipe reading */}
      <video
        ref={previewVideoRef}
        autoPlay
        playsInline
        muted
        className="pointer-events-none fixed top-0 left-0 w-16 h-12 opacity-[0.001] -z-50"
      />

      {/* Ambient Outer Fill (no heavy full-screen CSS blur pass) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${stageBackdropGradient}`}
      >
        {stageBackdropImageUrl && normalizedTabType !== 'game_live' && (
          <img
            src={stageBackdropImageUrl}
            alt=""
            referrerPolicy="no-referrer"
            decoding="async"
            className="w-full h-full object-cover opacity-35"
          />
        )}
      </div>

      {/* Centered Viewport Shell (Mobile full bleed / Landscape focused) */}
      <div
        className={`relative z-10 w-full mx-auto h-full flex flex-col justify-between overflow-hidden transition-[max-width] duration-200 ${
          isLandscape ? 'max-w-5xl' : 'max-w-[540px]'
        }`}
      >
        {/* FULL-BLEED BACKGROUND STAGE PER TAB */}
        {normalizedTabType === 'standard_live' && (
          <div className="absolute inset-0 z-0">
            <div className={`relative w-full h-full overflow-hidden ${stageBackdropGradient}`}>
              {stageBackdropImageUrl && (
                <img
                  src={stageBackdropImageUrl}
                  alt="Stage Background"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  onError={() => {
                    if (roomCoverUrl) setBgLoadError('Unable to load cover image.');
                  }}
                  className="absolute inset-0 w-full h-full object-cover opacity-90"
                />
              )}
              {canRenderVideoPreview ? (
                <>
                  {renderedCameraCanvas}
                  <LiveEffectStickerOverlay
                    effectConfig={effectConfig}
                    stickerConfig={stickerConfig}
                    anchorsRef={anchorsRef}
                    mirror={effectiveMirror}
                    videoAspect={videoAspect}
                    className="z-10"
                  />
                </>
              ) : (
                <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-4 text-center">
                  <MicWaveAvatarRing
                    voiceWaveId={voiceWaveId}
                    speaking={effectiveMicLevel > 12}
                    preview={voiceWaveId !== 'none'}
                    level={effectiveMicLevel}
                    lightweightPreview={effectiveMicLevel <= 12}
                  >
                    <img
                      src={hostAvatarFallback}
                      alt={myAccount.displayName}
                      className="w-24 h-24 rounded-full object-cover shadow-2xl"
                    />
                  </MicWaveAvatarRing>
                  <span className="mt-2.5 text-xs font-semibold text-white/80">
                    {previewError ? 'Camera Permission Needed' : 'Camera Off'}
                  </span>
                </div>
              )}

              {/* Fill Light Overlay */}
              {fillLight !== 'off' && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-200 ${
                    fillLight === 'warm'
                      ? 'shadow-[inset_0_0_85px_36px_rgba(253,224,71,0.5)] bg-amber-200/10'
                      : 'shadow-[inset_0_0_85px_36px_rgba(255,255,255,0.55)] bg-white/10'
                  }`}
                />
              )}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/65 via-black/25 to-transparent z-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/90 via-black/45 to-transparent z-10"
            />
          </div>
        )}

        {normalizedTabType === 'voice' && (
          <div className={`absolute inset-0 z-0 overflow-hidden ${stageBackdropGradient}`}>
            {stageBackdropImageUrl && (
              <img
                src={stageBackdropImageUrl}
                alt="Audio Stage Backdrop"
                referrerPolicy="no-referrer"
                decoding="async"
                onError={() => {
                  if (roomCoverUrl) setBgLoadError('Unable to load cover image.');
                }}
                className="absolute inset-0 w-full h-full object-cover opacity-95"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/65"
            />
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
          <div className="absolute inset-0 z-0 bg-[#141724]">
            {gameScreenStream ? (
              <video
                ref={gameScreenVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <div className="w-full h-full bg-[radial-gradient(ellipse_90%_60%_at_50%_30%,rgba(56,189,248,0.12),transparent_65%),linear-gradient(180deg,#1B1F30_0%,#11131F_65%,#090A12_100%)]" />
            )}
          </div>
        )}

        {normalizedTabType === 'multi_guest' && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${stageBackdropGradient}`}
          >
            {stageBackdropImageUrl && (
              <img
                src={stageBackdropImageUrl}
                alt="Stage Backdrop"
                referrerPolicy="no-referrer"
                decoding="async"
                onError={() => {
                  if (roomCoverUrl) setBgLoadError('Unable to load cover image.');
                }}
                className="w-full h-full object-cover opacity-95"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/65" />
          </div>
        )}

        {/* TOP HEADER & ROOM SETUP CARD */}
        <div className="relative z-20 shrink-0 pt-[max(0.55rem,env(safe-area-inset-top))] space-y-2">
          {/* Top Bar: Game Source Switcher (center if Game LIVE) + Close X (right) */}
          <div className="px-3.5 flex items-center justify-between gap-2 min-h-[34px]">
            <div className="w-8 shrink-0" />
            {normalizedTabType === 'game_live' ? (
              <div
                className="inline-flex items-center rounded-full bg-black/50 border border-white/15 p-0.5"
                role="group"
                aria-label="Game Source Device"
              >
                <button
                  type="button"
                  onClick={() =>
                    onChangeStudioSettings({
                      ...studioSettings,
                      gameSource: 'mobile',
                    })
                  }
                  aria-label="Mobile Screen"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                    gameSource === 'mobile'
                      ? 'bg-white text-slate-900'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <Smartphone size={14} />
                  <span>Phone</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeStudioSettings({
                      ...studioSettings,
                      gameSource: 'pc',
                    })
                  }
                  aria-label="PC Connector"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                    gameSource === 'pc'
                      ? 'bg-white text-slate-900'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <Monitor size={14} />
                  <span>PC</span>
                </button>
              </div>
            ) : (
              <div />
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Live Setup"
              className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* Translucent Room Info Card */}
          <div className="mx-3 rounded-2xl bg-black/50 border border-white/15 p-2.5 flex items-center gap-2.5 shadow-lg">
            {/* Square Cover Upload Thumbnail */}
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="relative w-14 h-14 rounded-xl overflow-hidden bg-white/10 border border-white/15 shrink-0 cursor-pointer group"
              title="Change cover"
            >
              <img
                src={hostAvatarFallback}
                alt={myAccount.displayName}
                className="w-full h-full object-cover"
              />
              {uploadingCover ? (
                <span className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <Loader2 size={16} className="animate-spin text-white" />
                </span>
              ) : (
                <span className="absolute inset-x-0 bottom-0 bg-black/65 py-0.5 text-[9px] font-semibold text-white/95 text-center truncate px-1">
                  Change c...
                </span>
              )}
            </button>

            {/* Right Title + Sub-action Row */}
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_setup_room_title"
                  value={roomTitle}
                  onChange={(e) => {
                    hasCustomTitleRef.current = true;
                    onChangeRoomTitle(e.target.value);
                  }}
                  maxLength={60}
                  placeholder="Enter a catchy room title..."
                  aria-label="Room Title"
                  className="w-full bg-transparent text-sm sm:text-[15px] font-bold text-white placeholder:text-white/50 focus:outline-none truncate"
                />
                {accessMode === 'private' && (
                  <Lock size={13} className="text-amber-300 shrink-0" />
                )}
              </div>

              {/* Mode-Specific Sub-row inside Room Card */}
              {(normalizedTabType === 'multi_guest' ||
                normalizedTabType === 'voice') && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => toggleToolSheet('announcement')}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-medium text-white/95 cursor-pointer transition-colors"
                  >
                    <Megaphone size={11} className="text-cyan-300" />
                    <span className="truncate max-w-[180px]">
                      {announcement.trim() ? announcement.trim() : 'Announcement'}
                    </span>
                  </button>
                </div>
              )}

              {normalizedTabType === 'standard_live' && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(hashtagsExpanded
                    ? DEFAULT_LIVE_HASHTAGS
                    : DEFAULT_LIVE_HASHTAGS.slice(0, 2)
                  ).map((tag) => {
                    const selected = selectedHashtags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleToggleHashtag(tag)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-white/15 text-white/90 hover:bg-white/25'
                        }`}
                      >
                        <span># {tag}</span>
                        <span>{selected ? '✓' : '+'}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setHashtagsExpanded((v) => !v)}
                    aria-label="Toggle more tags"
                    className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-white/80 cursor-pointer"
                  >
                    {hashtagsExpanded ? (
                      <ChevronUp size={12} />
                    ) : (
                      <ChevronDown size={12} />
                    )}
                  </button>
                </div>
              )}

              {normalizedTabType === 'game_live' && (
                <button
                  type="button"
                  onClick={() => toggleToolSheet('games')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-medium text-white/95 cursor-pointer"
                >
                  <Gamepad2 size={12} className="text-cyan-300" />
                  <span>{selectedGame || 'Choose games'}</span>
                  <ChevronRight size={12} className="text-white/70" />
                </button>
              )}
            </div>
          </div>

          {/* 5 Category Chips Row (Multi-guest LIVE & Audio LIVE) */}
          {(normalizedTabType === 'multi_guest' ||
            normalizedTabType === 'voice') && (
            <div
              className="px-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
              role="group"
              aria-label="Room Category"
            >
              {SETUP_CATEGORY_CHIPS.map((chip) => {
                const isSelected =
                  roomCategory.toLowerCase() === chip.categoryValue.toLowerCase() ||
                  roomCategory.toLowerCase() === chip.label.toLowerCase();
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleSelectCategoryChip(chip)}
                    className={`px-3 py-1 rounded-full text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                      isSelected
                        ? 'bg-white/25 text-white border border-white/60 shadow-sm'
                        : 'bg-black/35 text-white/70 border border-white/15 hover:text-white'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Event Strip */}
          {normalizedTabType !== 'game_live' && (
            <button
              type="button"
              onClick={() => toggleToolSheet('events')}
              className="w-[calc(100%-1.5rem)] mx-3 rounded-xl bg-black/35 hover:bg-black/45 border border-white/15 px-3 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles size={13} className="text-amber-300 shrink-0" />
                <span className="text-[11.5px] font-semibold text-white/95 truncate">
                  {activeEventLabel}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Award size={14} className="text-amber-400" />
                <ChevronRight size={13} className="text-white/70" />
              </div>
            </button>
          )}
        </div>

        {/* CENTER INTERACTIVE STAGE */}
        <div className="relative z-20 flex-1 min-h-0 flex flex-col justify-center">
          {/* PANEL 1: MULTI-GUEST LIVE */}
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
              mirrorCamera={mirrorCamera}
              layoutVariant={multiGuestLayout}
              micDecorId={micDecorId}
              voiceWaveId={voiceWaveId}
              onTogglePreviewCam={onTogglePreviewCam}
              onFlipPreviewCamera={onFlipPreviewCamera}
              onRetryPreview={onRetryPreview}
              onOpenInviteSlot={openInviteForSlot}
              onOpenMore={() => toggleToolSheet('settings')}
              hostCameraSurface={renderedCameraCanvas}
              anchorsRef={anchorsRef}
              videoAspect={videoAspect}
              effectConfig={effectConfig}
              stickerConfig={stickerConfig}
              backdropGradient={stageBackdropGradient}
              roomCoverUrl={roomCoverUrl}
            />
          )}

          {/* PANEL 2: STANDARD LIVE */}
          {normalizedTabType === 'standard_live' && (
            <div className="relative w-full h-full">
              {standardExpanded && (
                <div className="absolute bottom-2 inset-x-4 z-30 flex items-center justify-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-2xl bg-black/88 border border-white/15 px-3 py-2 shadow-xl">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeStudioSettings({
                          ...studioSettings,
                          mirrorCamera: !mirrorCamera,
                        })
                      }
                      className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                        mirrorCamera
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <ArrowUpDown size={15} className="rotate-90" />
                      <span>Mirror</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const order: Array<'off' | 'soft' | 'warm'> = [
                          'off',
                          'soft',
                          'warm',
                        ];
                        const next =
                          order[(order.indexOf(fillLight) + 1) % order.length];
                        onChangeStudioSettings({
                          ...studioSettings,
                          fillLight: next,
                        });
                      }}
                      className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                        fillLight !== 'off'
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <Sun size={15} />
                      <span>
                        {fillLight === 'off'
                          ? 'Fill Light'
                          : fillLight === 'soft'
                            ? 'Soft'
                            : 'Warm'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShareSetup}
                      className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold text-white/80 hover:text-white cursor-pointer"
                    >
                      <Share2 size={15} />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleToolSheet('settings')}
                      className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold text-white/80 hover:text-white cursor-pointer"
                    >
                      <Settings size={15} />
                      <span>Settings</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PANEL 3: AUDIO LIVE */}
          {normalizedTabType === 'voice' && (
            <div className="relative w-full h-full flex flex-col items-center justify-center px-3 py-2">
              {audioLayout === 'audio_9_circle' ? (
                <div className="w-full max-w-[360px] flex flex-col items-center gap-4">
                  {/* Host top center */}
                  <div className="relative flex flex-col items-center">
                    <MicWaveAvatarRing
                      voiceWaveId={voiceWaveId}
                      speaking={effectiveMicLevel > 12}
                      preview={voiceWaveId !== 'none'}
                      level={effectiveMicLevel}
                      lightweightPreview={effectiveMicLevel <= 12}
                    >
                      <img
                        src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                        alt={myAccount.displayName}
                        className="w-20 h-20 rounded-full object-cover border-2 border-white/80 bg-[#12042B]"
                      />
                    </MicWaveAvatarRing>
                    <span className="-mt-2.5 relative z-20 px-3 py-0.5 rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 text-[10.5px] font-extrabold text-slate-950 shadow">
                      Host
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-x-4 gap-y-3">
                    {Array.from({ length: audioGuestCount }, (_, idx) =>
                      renderAudioGuestSlot(idx, true)
                    )}
                  </div>
                </div>
              ) : audioLayout === 'audio_9_pyramid' ? (
                <div className="w-full max-w-[360px] flex flex-col items-center gap-4">
                  <div className="relative flex flex-col items-center">
                    <MicWaveAvatarRing
                      voiceWaveId={voiceWaveId}
                      speaking={effectiveMicLevel > 12}
                      preview={voiceWaveId !== 'none'}
                      level={effectiveMicLevel}
                      lightweightPreview={effectiveMicLevel <= 12}
                    >
                      <img
                        src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                        alt={myAccount.displayName}
                        className="w-20 h-20 rounded-full object-cover border-2 border-white/80 bg-[#12042B]"
                      />
                    </MicWaveAvatarRing>
                    <span className="-mt-2.5 relative z-20 px-3 py-0.5 rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 text-[10.5px] font-extrabold text-slate-950 shadow">
                      Host
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-4">
                    {[0, 1, 2].map((idx) => renderAudioGuestSlot(idx))}
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    {[3, 4, 5, 6, 7].map((idx) => renderAudioGuestSlot(idx, true))}
                  </div>
                </div>
              ) : audioLayout === 'audio_12_classic' || audioGuestCount >= 11 ? (
                <div className="w-full max-w-[360px] flex flex-col items-center gap-3.5">
                  <div className="relative flex flex-col items-center">
                    <MicWaveAvatarRing
                      voiceWaveId={voiceWaveId}
                      speaking={effectiveMicLevel > 12}
                      preview={voiceWaveId !== 'none'}
                      level={effectiveMicLevel}
                      lightweightPreview={effectiveMicLevel <= 12}
                      compact
                    >
                      <img
                        src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                        alt={myAccount.displayName}
                        className="w-16 h-16 rounded-full object-cover border-2 border-white/80 bg-[#12042B]"
                      />
                    </MicWaveAvatarRing>
                    <span className="-mt-2 relative z-20 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 text-[10px] font-extrabold text-slate-950 shadow">
                      Host
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
                    {Array.from({ length: 11 }, (_, idx) =>
                      renderAudioGuestSlot(idx, true)
                    )}
                  </div>
                </div>
              ) : (
                /* Default 9-seat Audio LIVE layout: Host centered + 2 rows of 4 seats */
                <div className="w-full max-w-[350px] flex flex-col items-center gap-5">
                  <div className="relative flex flex-col items-center">
                    <MicWaveAvatarRing
                      voiceWaveId={voiceWaveId}
                      speaking={effectiveMicLevel > 12}
                      preview={voiceWaveId !== 'none'}
                      level={effectiveMicLevel}
                      lightweightPreview={effectiveMicLevel <= 12}
                    >
                      <img
                        src={myAccount.profilePicture || '/hiraya-emblem.svg'}
                        alt={myAccount.displayName}
                        className="w-20 h-20 rounded-full object-cover border-2 border-white/85 bg-[#12042B]"
                      />
                    </MicWaveAvatarRing>
                    <span className="-mt-2.5 relative z-20 inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-black/55 border border-white/25 text-[10.5px] font-bold text-white">
                      <Mic size={10} className="text-cyan-300" />
                      <span>{myAccount.displayName.split(' ')[0]}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-x-4 gap-y-4 w-full justify-items-center">
                    {Array.from({ length: 8 }, (_, idx) =>
                      renderAudioGuestSlot(idx)
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PANEL 4: GAME LIVE */}
          {normalizedTabType === 'game_live' && (
            <div className="relative w-full h-full flex flex-col items-center justify-center px-6 text-center">
              {gameScreenStream ? (
                <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400 text-[10.5px] font-extrabold text-slate-950">
                    <Monitor size={11} />
                    <span>Screen Ready</span>
                  </span>
                  <button
                    type="button"
                    onClick={onStopGameScreen}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/65 text-[10.5px] font-semibold text-white cursor-pointer"
                  >
                    <MonitorOff size={11} />
                    <span>Stop</span>
                  </button>
                </div>
              ) : gameSource === 'pc' ? (
                <button
                  type="button"
                  onClick={() => toggleToolSheet('connector')}
                  className="inline-flex flex-col items-center gap-3 p-6 rounded-2xl bg-[#15082E]/90 hover:bg-[#1E0C40]/95 border border-white/15 cursor-pointer transition-colors"
                >
                  <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
                    <QrCode size={28} />
                  </div>
                  <div className="inline-flex items-center gap-1 text-sm font-bold text-white">
                    <span>Scan QR code of HIRAYA LIVE Connector</span>
                    <ChevronRight size={15} />
                  </div>
                </button>
              ) : (
                <div className="max-w-[270px] space-y-3">
                  <p className="text-[13.5px] font-medium text-white/85 leading-relaxed">
                    After the live starts, viewers will see the screen of your phone.
                  </p>
                  {canCaptureScreen && (
                    <button
                      type="button"
                      onClick={onRequestGameScreen}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Monitor size={13} />
                      <span>Preview Screen Capture</span>
                    </button>
                  )}
                </div>
              )}

              {canRenderVideoPreview && (
                <div className="absolute bottom-3 left-3 z-20 w-20 h-20 rounded-xl overflow-hidden border border-white/20 shadow-xl bg-black">
                  {renderedCameraCanvas}
                  <button
                    type="button"
                    onClick={onFlipPreviewCamera}
                    aria-label="Flip PiP Camera"
                    className="absolute top-1 right-1 z-30 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SwitchCamera size={10} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Transient Toast Pill */}
          {toastMsg && (
            <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[80] px-5 py-2 rounded-full bg-black/80 text-white text-xs font-bold shadow-2xl border border-white/15">
              {toastMsg}
            </div>
          )}

          {/* Validation / Permission Notice */}
          {activeErrorMessage && (
            <div className="absolute bottom-1 inset-x-3 z-30 flex items-center justify-center gap-2 text-[11px] text-rose-200 bg-black/75 border border-rose-400/40 rounded-full py-1 px-3 text-center">
              <AlertCircle size={12} className="shrink-0" />
              <span className="truncate">{activeErrorMessage}</span>
              {previewError && onRetryPreview && (
                <button
                  type="button"
                  onClick={onRetryPreview}
                  className="shrink-0 inline-flex items-center gap-1 underline font-bold text-cyan-300 cursor-pointer"
                >
                  <RefreshCw size={10} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* BOTTOM SHEETS & MODALS */}
        {activeSheet && (
          <LiveSetupSheets
            key={activeSheet}
            activeSheet={activeSheet}
            onCloseSheet={handleCloseSheet}
            myAccount={myAccount}
            wallet={wallet}
            isAdmin={isAdmin}
            normalizedTabType={normalizedTabType}
            activeSubtitle={activeMeta.subtitle}
            selectedThemeId={selectedThemeId}
            onSelectTheme={handleSelectTheme}
            selectedBackgroundId={studioSettings.backgroundId ?? 'royal'}
            onSelectBackdrop={handleSelectBackdrop}
            onRestoreDefaultBackground={handleRestoreDefaultBackground}
            multiGuestLayout={multiGuestLayout}
            onChangeMultiGuestLayout={handleChangeMultiGuestLayout}
            audioLayout={audioLayout}
            onChangeAudioLayout={handleChangeAudioLayout}
            micDecorId={micDecorId}
            onChangeMicDecor={handleChangeMicDecor}
            voiceWaveId={voiceWaveId}
            onChangeVoiceWave={handleChangeVoiceWave}
            roomCoverUrl={roomCoverUrl}
            onRemoveCustomCover={handleRemoveCustomCover}
            coverInputRef={coverInputRef}
            uploadingCover={uploadingCover}
            cameraBackground={cameraBackground}
            onChangeCameraBackground={handleChangeCameraBackground}
            beautyDraft={beautyDraft}
            onChangeBeautyDraft={handleBeautyDraftChange}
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
            onToggleMusic={handleToggleMusic}
            musicTrackId={musicTrackId}
            onSelectMusicTrack={setMusicTrackId}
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
            announcement={announcement}
            onChangeAnnouncement={handleChangeAnnouncement}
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
            onFlipCamera={onFlipPreviewCamera}
            mirrorCamera={mirrorCamera}
            onToggleMirrorCamera={handleToggleMirrorCamera}
            fillLight={fillLight}
            onChangeFillLight={handleChangeFillLight}
            blockedWords={blockedWords}
            onChangeBlockedWords={handleChangeBlockedWords}
            onShareSetup={handleShareSetup}
            selectedGame={selectedGame}
            onSelectGame={handleSelectGame}
            onOpenSheet={handleOpenSheet}
            onDismissGameTutorial={handleDismissGameTutorial}
            onShowToast={showToast}
          />
        )}

        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          onChange={onUploadCoverFile}
          className="hidden"
        />

        {/* BOTTOM CONTROLS: 5-Icon Bar + Cyan CTA + 4-Tab Dock */}
        <div className="relative z-20 shrink-0 space-y-3 pt-2 bg-gradient-to-t from-black/90 via-black/65 to-transparent">
          {/* 5-Icon Bar per Mode */}
          <div className="px-3">
            {normalizedTabType === 'multi_guest' && (
              <div className="grid grid-cols-5 gap-1">
                <button
                  type="button"
                  onClick={() => toggleToolSheet('seats')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Users size={20} />
                  <span className="text-[11px] font-medium">Seats</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('theme')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <ImageIcon size={20} />
                  <span className="text-[11px] font-medium">Theme</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('beauty')}
                  className="relative flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Wand2 size={20} />
                  <span className="text-[11px] font-medium">Beauty</span>
                  {(committedBeauty.enabled || hasColorFilter) && (
                    <span className="absolute top-0.5 right-3.5 w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('magic')}
                  className="relative flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Sparkles size={20} />
                  <span className="text-[11px] font-medium">Magic</span>
                  {(effectConfig.enabled || stickerConfig.enabled || needsCameraBg) && (
                    <span className="absolute top-0.5 right-3.5 w-1.5 h-1.5 rounded-full bg-fuchsia-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('settings')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Settings size={20} />
                  <span className="text-[11px] font-medium">Settings</span>
                </button>
              </div>
            )}

            {normalizedTabType === 'standard_live' && (
              <div className="grid grid-cols-5 gap-1">
                <button
                  type="button"
                  onClick={onFlipPreviewCamera}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <SwitchCamera size={20} />
                  <span className="text-[11px] font-medium">Flip</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('beauty')}
                  className="relative flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Wand2 size={20} />
                  <span className="text-[11px] font-medium">Beauty</span>
                  {(committedBeauty.enabled || hasColorFilter) && (
                    <span className="absolute top-0.5 right-3.5 w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('magic')}
                  className="relative flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Sparkles size={20} />
                  <span className="text-[11px] font-medium">Magic</span>
                  {(effectConfig.enabled || stickerConfig.enabled || needsCameraBg) && (
                    <span className="absolute top-0.5 right-3.5 w-1.5 h-1.5 rounded-full bg-fuchsia-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('creator_center')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Award size={20} />
                  <span className="text-[11px] font-medium truncate max-w-full">
                    Creator Center
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStandardExpanded((v) => !v)}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  {standardExpanded ? (
                    <ChevronDown size={20} />
                  ) : (
                    <ChevronUp size={20} />
                  )}
                  <span className="text-[11px] font-medium">Expand</span>
                </button>
              </div>
            )}

            {normalizedTabType === 'voice' && (
              <div className="grid grid-cols-5 gap-1">
                <button
                  type="button"
                  onClick={() => toggleToolSheet('seats')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Users size={20} />
                  <span className="text-[11px] font-medium">Seats</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('theme')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <ImageIcon size={20} />
                  <span className="text-[11px] font-medium">Theme</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('mixer')}
                  className="relative flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Music size={20} />
                  <span className="text-[11px] font-medium">Mixer</span>
                  {musicOn && (
                    <span className="absolute top-0.5 right-3.5 w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('creator_center')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Award size={20} />
                  <span className="text-[11px] font-medium truncate max-w-full">
                    Creator Center
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('settings')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Settings size={20} />
                  <span className="text-[11px] font-medium">Settings</span>
                </button>
              </div>
            )}

            {normalizedTabType === 'game_live' && (
              <div className="grid grid-cols-5 gap-1">
                <button
                  type="button"
                  onClick={() => toggleToolSheet('tutorial')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Lightbulb size={20} />
                  <span className="text-[11px] font-medium">Tutorial</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('events')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <CalendarDays size={20} />
                  <span className="text-[11px] font-medium">Events</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('creator_center')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Award size={20} />
                  <span className="text-[11px] font-medium truncate max-w-full">
                    Creator Center
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleShareSetup}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Share2 size={20} />
                  <span className="text-[11px] font-medium">Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleToolSheet('settings')}
                  className="flex flex-col items-center gap-1 py-1 text-white/90 hover:text-white cursor-pointer active:scale-95 transition-transform"
                >
                  <Settings size={20} />
                  <span className="text-[11px] font-medium">Settings</span>
                </button>
              </div>
            )}
          </div>

          {/* Primary Cyan Pill CTA: Go LIVE / OK */}
          <div className="px-6">
            <button
              type="button"
              disabled={creatingRoom || (myAccount.isMuted && !isAdmin)}
              onClick={handleValidatedStartLive}
              className="w-full h-12 rounded-full bg-gradient-to-r from-[#22D3EE] to-[#06B6D4] hover:brightness-105 text-[16px] font-extrabold text-slate-950 shadow-[0_6px_26px_rgba(34,211,238,0.42)] inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-transform duration-75"
            >
              {creatingRoom ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Starting LIVE...</span>
                </>
              ) : (
                <span>
                  {normalizedTabType === 'game_live' && !gameScreenStream
                    ? 'OK'
                    : 'Go LIVE'}
                </span>
              )}
            </button>
          </div>

          {/* Bottom 4-Tab Dock with Active Dot Indicator */}
          <nav
            aria-label="Live Mode Switcher"
            className="grid grid-cols-4 px-2 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            {STUDIO_DOCK_TABS.map((tab) => {
              const isActive = normalizedTabType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeRoomType(tab.id)}
                  className="flex flex-col items-center justify-center gap-1 py-1 cursor-pointer transition-colors"
                >
                  <span
                    className={`text-[12px] whitespace-nowrap leading-none ${
                      isActive
                        ? 'font-extrabold text-white'
                        : 'font-medium text-white/60 hover:text-white/90'
                    }`}
                  >
                    {tab.label}
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full transition-opacity ${
                      isActive ? 'bg-white opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
});
