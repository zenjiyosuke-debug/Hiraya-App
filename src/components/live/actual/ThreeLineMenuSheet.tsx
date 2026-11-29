import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  NO_AUTOFILL_INPUT_PROPS,
  NO_AUTOFILL_TEXT_INPUT_PROPS,
} from '../../../utils/noAutofillInputProps';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Columns2,
  Copy,
  Crown,
  Disc3,
  Eye,
  EyeOff,
  Globe,
  Grid2x2,
  Image as ImageIcon,
  Info,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sticker,
  SwitchCamera,
  Swords,
  Timer,
  Trash2,
  Unlock,
  Upload,
  UserMinus,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Youtube,
} from 'lucide-react';
import type { LiveTimerDisplayState } from './ActualLiveChatAndToolbar';
import type {
  LiveRoom,
  LiveRoomSeat,
  LiveRoomViewer,
  LiveRoomYouTubeState,
  LiveSeatRequest,
  MemberDirectoryProfile,
  UserAccount,
} from '../../../types/community';
import {
  searchYouTubeVideos,
  type YouTubeSearchVideoItem,
} from '../../../services/liveRoomService';
import type { BeforeAfterMode } from '../beautyEngine';
import {
  CAMERA_BACKGROUND_PRESETS,
  COLOR_FILTER_PRESETS,
  THREE_D_STICKER_ID_SET,
  resolveColorFilterPreset,
} from '../camera/presetRegistry';
import {
  BACKGROUND_CATEGORIES,
  BEAUTY_CATEGORIES,
  BEAUTY_PRESETS,
  LIVE_CATEGORIES,
  LIVE_STICKERS_CATALOG,
  MULTI_GUEST_STAGE_PRESETS,
  NEUTRAL_BEAUTY_VALUES,
  STAGE_BACKDROPS,
  STAGE_EFFECTS_CATALOG,
  STICKER_CATEGORIES,
  buildLegacyFilterCss,
  createBeautyConfig,
  type BackgroundCategoryId,
  type BeautyCategoryId,
  type BeautyFilterConfig,
  type BeautyFilterValues,
  type BeautyPresetId,
  type CameraBackgroundConfig,
  type ColorFilterConfig,
  type LiveAccessMode,
  type LiveEffectConfig,
  type LiveStickerConfig,
  type StickerCategoryId,
  type StudioAppliedSettings,
} from '../liveSetupTypes';
import {
  LIVE_AMBIENT_TRACKS,
  type LiveAmbientTrack,
  type LivePhoneMusicSnapshot,
} from '../../../utils/liveSound';

export type ThreeLineMenuTab =
  | 'hub'
  | 'music'
  | 'youtube'
  | 'timer'
  | 'guests'
  | 'make_admin'
  | 'background'
  | 'filter'
  | 'effects'
  | 'sticker'
  | 'seats'
  | 'multi_guest'
  | 'settings'
  | 'live_info';

interface ThreeLineMenuSheetProps {
  open: boolean;
  initialTab?: ThreeLineMenuTab;
  room: LiveRoom;
  myAccount: UserAccount;
  isHost: boolean;
  isSeatedGuest: boolean;
  isMutedAccount: boolean;
  isCameraCapable: boolean;
  isMicEnabled: boolean;
  isCameraEnabled: boolean;
  flippingCamera: boolean;
  isSpeakerMuted: boolean;
  audioPlaybackBlocked: boolean;
  seats: LiveRoomSeat[];
  seatRequests: LiveSeatRequest[];
  viewers?: LiveRoomViewer[];
  members?: MemberDirectoryProfile[];
  togglingAdminUid?: string | null;
  lockedSeatsSet: Set<number>;
  updatingSeatCount: boolean;
  updatingLock: boolean;
  viewerCount: number;
  heartCount: number;
  studioSettings: StudioAppliedSettings;
  beforeAfterMode: BeforeAfterMode;
  activeMusicId: LiveAmbientTrack['id'] | null;
  uploadingCustomBg: boolean;
  onClose: () => void;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onFlipCamera: () => void;
  onToggleSpeaker: () => void;
  onEnableAudioPlayback: () => void;
  onShareRoom: () => void;
  onChangeStudioSettings: (
    updater: (prev: StudioAppliedSettings) => StudioAppliedSettings
  ) => void;
  onChangeBeforeAfterMode: (mode: BeforeAfterMode) => void;
  onUploadCustomBackground: (file: File) => Promise<void>;
  onRemoveCustomBackground: () => Promise<void>;
  onAdjustMaxSeats: (nextSeats: number) => Promise<void>;
  onApproveSeatRequest: (req: LiveSeatRequest, approve: boolean) => void;
  onKickSeat: (seatIndex: number) => void;
  onToggleLockSeat: (seatIndex: number) => void;
  onTakeEmptySeat: (seatIndex: number) => void;
  onRequestPrivateSeat: () => void;
  onToggleRoomAdmin?: (targetUid: string) => void | Promise<void>;
  onUpdateRoomDetails: (updates: {
    title?: string;
    category?: string;
    accessMode?: LiveAccessMode;
  }) => Promise<void>;
  onToggleAmbientTrack: (id: LiveAmbientTrack['id']) => void;
  onOpenInviteModal: () => void;
  onOpenPkModal: () => void;
  onOpenSelfControl?: () => void;
  onMinimize: () => void;
  liveTimer?: LiveTimerDisplayState | null;
  onStartTimer?: (durationSec: number, label: string) => void;
  onPauseResumeTimer?: () => void;
  onClearTimer?: () => void;
  phoneMusic?: LivePhoneMusicSnapshot;
  onPickPhoneMusicFiles?: (files: FileList) => void;
  onPlayPhoneMusicTrack?: (trackId: string) => void;
  onTogglePhoneMusicPlayPause?: () => void;
  onNextPhoneMusicTrack?: () => void;
  onPrevPhoneMusicTrack?: () => void;
  onSeekPhoneMusic?: (seconds: number) => void;
  onChangePhoneMusicVolume?: (volume: number) => void;
  onTogglePhoneMusicLoop?: () => void;
  onRemovePhoneMusicTrack?: (trackId: string) => void;
  onStopPhoneMusic?: () => void;
  onTogglePhoneMusicMonitor?: () => void;
  canControlYouTube?: boolean;
  activeYouTubeVideo?: LiveRoomYouTubeState | null;
  onSelectYouTubeVideo?: (video: YouTubeSearchVideoItem) => Promise<void> | void;
  onStopYouTubeVideo?: () => Promise<void> | void;
}

function resolveInitialMenuTab(
  requested: ThreeLineMenuTab,
  isHost: boolean,
  hasYouTubeAccess: boolean
): ThreeLineMenuTab {
  if (requested === 'music' && !isHost) return 'hub';
  if (requested === 'youtube' && !hasYouTubeAccess) return 'hub';
  return requested;
}

export const ThreeLineMenuSheet = memo(function ThreeLineMenuSheet(
  props: ThreeLineMenuSheetProps
) {
  if (!props.open) return null;
  return <ThreeLineMenuSheetContent {...props} />;
});

function ThreeLineMenuSheetContent({
  open,
  initialTab = 'hub',
  room,
  myAccount,
  isHost,
  isSeatedGuest,
  isMutedAccount,
  isCameraCapable,
  isMicEnabled,
  isCameraEnabled,
  flippingCamera,
  isSpeakerMuted,
  audioPlaybackBlocked,
  seats,
  seatRequests,
  viewers = [],
  members = [],
  togglingAdminUid = null,
  lockedSeatsSet,
  updatingSeatCount,
  updatingLock,
  viewerCount,
  heartCount,
  studioSettings,
  beforeAfterMode,
  activeMusicId,
  uploadingCustomBg,
  onClose,
  onToggleMic,
  onToggleCamera,
  onFlipCamera,
  onToggleSpeaker,
  onEnableAudioPlayback,
  onShareRoom,
  onChangeStudioSettings,
  onChangeBeforeAfterMode,
  onUploadCustomBackground,
  onRemoveCustomBackground,
  onAdjustMaxSeats,
  onApproveSeatRequest,
  onKickSeat,
  onToggleLockSeat,
  onTakeEmptySeat,
  onRequestPrivateSeat,
  onToggleRoomAdmin,
  onUpdateRoomDetails,
  onToggleAmbientTrack,
  onOpenInviteModal,
  onOpenPkModal,
  onOpenSelfControl,
  onMinimize,
  liveTimer = null,
  onStartTimer,
  onPauseResumeTimer,
  onClearTimer,
  phoneMusic,
  onPickPhoneMusicFiles,
  onPlayPhoneMusicTrack,
  onTogglePhoneMusicPlayPause,
  onNextPhoneMusicTrack,
  onPrevPhoneMusicTrack,
  onSeekPhoneMusic,
  onChangePhoneMusicVolume,
  onTogglePhoneMusicLoop,
  onRemovePhoneMusicTrack,
  onStopPhoneMusic,
  onTogglePhoneMusicMonitor,
  canControlYouTube,
  activeYouTubeVideo = null,
  onSelectYouTubeVideo,
  onStopYouTubeVideo,
}: ThreeLineMenuSheetProps) {
  const hasYouTubeAccess = canControlYouTube ?? isHost;
  const resolvedInitialTab = resolveInitialMenuTab(
    initialTab,
    isHost,
    hasYouTubeAccess
  );
  const [tab, setTab] = useState<ThreeLineMenuTab>(resolvedInitialTab);
  const [prevInitialTab, setPrevInitialTab] =
    useState<ThreeLineMenuTab>(resolvedInitialTab);
  const [adminSearch, setAdminSearch] = useState('');
  const [bgCategory, setBgCategory] = useState<BackgroundCategoryId>('default');
  const [beautyCategory, setBeautyCategory] =
    useState<BeautyCategoryId>('presets');
  const [stickerCategory, setStickerCategory] =
    useState<StickerCategoryId>('cute');
  const [pendingShrinkPreset, setPendingShrinkPreset] = useState<number | null>(
    null
  );

  // Custom Countdown Timer local form & localized tick when Timer tab is visible
  const [timerHoursInput, setTimerHoursInput] = useState<number>(0);
  const [timerMinutesInput, setTimerMinutesInput] = useState<number>(5);
  const [timerLabelInput, setTimerLabelInput] = useState<string>('');
  const [timerMenuNowMs, setTimerMenuNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!open || tab !== 'timer' || liveTimer?.status !== 'running' || !liveTimer.endsAtMs) {
      return;
    }
    setTimerMenuNowMs(Date.now());
    const id = window.setInterval(() => {
      setTimerMenuNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [open, tab, liveTimer?.id, liveTimer?.status, liveTimer?.endsAtMs]);
  const menuTimerRemainingSec = liveTimer
    ? liveTimer.status === 'finished'
      ? 0
      : liveTimer.status === 'paused'
        ? Math.max(0, liveTimer.pausedRemainingSec ?? liveTimer.remainingSec)
        : liveTimer.endsAtMs
          ? Math.max(0, Math.ceil((liveTimer.endsAtMs - timerMenuNowMs) / 1000))
          : Math.max(0, liveTimer.remainingSec)
    : 0;

  // Room settings local form
  const [draftTitle, setDraftTitle] = useState(room.title);
  const [draftCategory, setDraftCategory] = useState(
    room.category || 'Just Chatting'
  );
  const [draftAccessMode, setDraftAccessMode] = useState<LiveAccessMode>(
    room.accessMode === 'private' ? 'private' : 'public'
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [youtubeQuery, setYoutubeQuery] = useState('');
  const [youtubeResults, setYoutubeResults] = useState<YouTubeSearchVideoItem[]>([]);
  const [youtubeLoading, setYoutubeLoading] = useState(false);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [selectingYoutubeId, setSelectingYoutubeId] = useState<string | null>(null);

  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const musicFileInputRef = useRef<HTMLInputElement | null>(null);
  const youtubeInputRef = useRef<HTMLInputElement | null>(null);
  const youtubeAbortRef = useRef<AbortController | null>(null);

  if (prevInitialTab !== resolvedInitialTab) {
    setPrevInitialTab(resolvedInitialTab);
    setTab(resolvedInitialTab);
    setAdminSearch('');
    setPendingShrinkPreset(null);
    setSettingsMsg(null);
    setYoutubeError(null);
  }

  useEffect(() => {
    if (open && tab === 'youtube' && hasYouTubeAccess) {
      const id = window.setTimeout(() => {
        youtubeInputRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open, tab, hasYouTubeAccess]);

  const executeYouTubeSearch = async (queryText: string) => {
    const q = queryText.trim();
    if (!q) return;

    youtubeAbortRef.current?.abort();
    const controller = new AbortController();
    youtubeAbortRef.current = controller;

    setYoutubeLoading(true);
    setYoutubeError(null);
    try {
      const items = await searchYouTubeVideos(q, controller.signal);
      if (controller.signal.aborted) return;
      setYoutubeResults(items);
      if (items.length === 0) {
        setYoutubeError('No embeddable YouTube videos matched your search.');
      }
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      setYoutubeError(
        err instanceof Error ? err.message : 'Unable to search YouTube right now.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setYoutubeLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!open || tab !== 'youtube' || !hasYouTubeAccess) {
      youtubeAbortRef.current?.abort();
      return;
    }

    const q = youtubeQuery.trim();
    if (!q) {
      youtubeAbortRef.current?.abort();
      setYoutubeResults([]);
      setYoutubeError(null);
      setYoutubeLoading(false);
      return;
    }

    if (q.length < 2) {
      return;
    }

    const delayMs = /^(https?:\/\/|youtu\.be\/)/i.test(q) ? 120 : 300;
    const timer = window.setTimeout(() => {
      void executeYouTubeSearch(q);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [open, tab, hasYouTubeAccess, youtubeQuery]);

  const handleRunYouTubeSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? youtubeQuery).trim();
    if (!q) {
      setYoutubeError('Type a song, video title, or paste a YouTube link.');
      return;
    }
    if (overrideQuery !== undefined) {
      setYoutubeQuery(overrideQuery);
    }
    await executeYouTubeSearch(q);
  };

  const handleChooseYouTubeResult = async (item: YouTubeSearchVideoItem) => {
    if (!onSelectYouTubeVideo || selectingYoutubeId) return;
    setSelectingYoutubeId(item.videoId);
    setYoutubeError(null);
    try {
      await onSelectYouTubeVideo(item);
      onClose();
    } catch (err) {
      setYoutubeError(
        err instanceof Error ? err.message : 'Failed to load YouTube video on stage.'
      );
    } finally {
      setSelectingYoutubeId(null);
    }
  };

  const adminCandidates = useMemo(() => {
    const map = new Map<
      string,
      {
        uid: string;
        displayName: string;
        username: string;
        avatarUrl: string;
        isInRoom: boolean;
      }
    >();

    for (const v of viewers) {
      if (v.uid === room.hostUid) continue;
      map.set(v.uid, {
        uid: v.uid,
        displayName: v.displayName,
        username: v.username,
        avatarUrl: v.avatarUrl,
        isInRoom: true,
      });
    }
    for (const s of seats) {
      if (s.uid === room.hostUid) continue;
      map.set(s.uid, {
        uid: s.uid,
        displayName: s.displayName,
        username: s.username,
        avatarUrl: s.avatarUrl,
        isInRoom: true,
      });
    }
    for (const m of members) {
      if (m.uid === room.hostUid || map.has(m.uid)) continue;
      map.set(m.uid, {
        uid: m.uid,
        displayName: m.displayName,
        username: m.username,
        avatarUrl: m.profilePicture,
        isInRoom: false,
      });
    }

    const adminSet = new Set(room.adminIds ?? []);
    const q = adminSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((c) =>
        q
          ? c.displayName.toLowerCase().includes(q) ||
            c.username.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        const aAdm = adminSet.has(a.uid) ? 1 : 0;
        const bAdm = adminSet.has(b.uid) ? 1 : 0;
        if (aAdm !== bAdm) return bAdm - aAdm;
        if (a.isInRoom !== b.isInRoom) return a.isInRoom ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [viewers, seats, members, room.hostUid, room.adminIds, adminSearch]);

  const seatByIndex = useMemo(() => {
    const map = new Map<number, LiveRoomSeat>();
    for (const s of seats) {
      map.set(s.seatIndex, s);
    }
    return map;
  }, [seats]);

  const beautyConfig: BeautyFilterConfig = useMemo(
    () => studioSettings.beautyFilter ?? createBeautyConfig('natural'),
    [studioSettings.beautyFilter]
  );

  const effectConfig: LiveEffectConfig = useMemo(
    () =>
      studioSettings.effectConfig ?? {
        enabled: studioSettings.effectId !== 'none',
        id:
          studioSettings.effectId === 'hearts'
            ? 'floating_hearts'
            : studioSettings.effectId === 'sparkle'
            ? 'sparkles'
            : studioSettings.effectId === 'crown'
            ? 'magical_particles'
            : 'none',
        intensity: 60,
      },
    [studioSettings.effectConfig, studioSettings.effectId]
  );

  const stickerConfig: LiveStickerConfig = useMemo(
    () =>
      studioSettings.stickerConfig ?? {
        enabled: Boolean(studioSettings.stickerBadge),
        id: null,
        intensity: 85,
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

  const canBroadcastMedia = isHost || isSeatedGuest;
  const openSlotCount = Math.max(
    0,
    room.maxSeats - seats.length - Array.from(lockedSeatsSet).filter((i) => i < room.maxSeats && !seatByIndex.has(i)).length
  );

  const updateBeauty = (nextBeauty: BeautyFilterConfig) => {
    const resolvedColor = resolveColorFilterPreset(
      colorFilter,
      studioSettings.filterId
    );
    onChangeStudioSettings((prev) => ({
      ...prev,
      beautyFilter: nextBeauty,
      filterCss: resolvedColor.active
        ? resolvedColor.preset.cssPreview
        : buildLegacyFilterCss(nextBeauty),
      filterId: resolvedColor.active
        ? resolvedColor.preset.id
        : nextBeauty.enabled
          ? 'glow'
          : 'none',
    }));
  };

  const handleSelectBeautyPreset = (presetId: BeautyPresetId) => {
    updateBeauty(createBeautyConfig(presetId));
  };

  const handleSliderChange = (key: keyof BeautyFilterValues, val: number) => {
    updateBeauty({
      ...beautyConfig,
      enabled: true,
      activePreset: null,
      values: {
        ...beautyConfig.values,
        [key]: val,
      },
    });
  };

  const handleResetBeauty = () => {
    onChangeStudioSettings((prev) => ({
      ...prev,
      beautyFilter: {
        enabled: false,
        activePreset: null,
        values: { ...NEUTRAL_BEAUTY_VALUES },
      },
      colorFilter: { id: 'none', intensity: 0 },
      filterCss: 'none',
      filterId: 'none',
    }));
    onChangeBeforeAfterMode('off');
  };

  const handleChangeColorFilter = (next: ColorFilterConfig) => {
    const resolved = resolveColorFilterPreset(next);
    onChangeStudioSettings((prev) => ({
      ...prev,
      filterId: resolved.preset.id,
      filterCss: resolved.active
        ? resolved.preset.cssPreview
        : buildLegacyFilterCss(beautyConfig),
      colorFilter: next,
    }));
  };

  const handleChangeCameraBackground = (next: CameraBackgroundConfig) => {
    onChangeStudioSettings((prev) => ({
      ...prev,
      cameraBackground: next,
    }));
  };

  const handleSelectBackdrop = (backdropId: string) => {
    const found =
      STAGE_BACKDROPS.find((b) => b.id === backdropId) ?? STAGE_BACKDROPS[0];
    onChangeStudioSettings((prev) => ({
      ...prev,
      backgroundId: found.id,
      backdropId: found.legacyId,
      backdropGradient: found.gradient,
    }));
  };

  const handleBgFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await onUploadCustomBackground(file);
  };

  const handleSelectEffect = (effectId: LiveEffectConfig['id']) => {
    const meta = STAGE_EFFECTS_CATALOG.find((ef) => ef.id === effectId);
    const enabled = effectId !== 'none';
    onChangeStudioSettings((prev) => ({
      ...prev,
      effectId: meta?.legacyId ?? 'none',
      effectConfig: {
        enabled,
        id: effectId,
        intensity: effectConfig.intensity || 60,
      },
    }));
  };

  const handleSelectSticker = (stickerId: string | null) => {
    if (!stickerId) {
      onChangeStudioSettings((prev) => ({
        ...prev,
        stickerBadge: '',
        stickerConfig: {
          enabled: false,
          id: null,
          intensity: stickerConfig.intensity ?? 85,
        },
      }));
      return;
    }
    const found = LIVE_STICKERS_CATALOG.find((s) => s.id === stickerId);
    onChangeStudioSettings((prev) => ({
      ...prev,
      stickerBadge: found?.badge ?? '',
      stickerConfig: {
        enabled: true,
        id: stickerId,
        intensity: stickerConfig.intensity ?? 85,
      },
    }));
  };

  const handleSelectSeatPreset = async (preset: number) => {
    if (!isHost || updatingSeatCount || preset === room.maxSeats) return;
    const displacedGuests = seats.filter((s) => s.seatIndex >= preset);
    if (displacedGuests.length > 0) {
      setPendingShrinkPreset(preset);
      return;
    }
    await onAdjustMaxSeats(preset);
  };

  const confirmShrinkSeats = async () => {
    if (pendingShrinkPreset === null) return;
    const target = pendingShrinkPreset;
    setPendingShrinkPreset(null);
    await onAdjustMaxSeats(target);
  };

  const handleSaveRoomSettings = async () => {
    if (!isHost || savingSettings) return;
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      await onUpdateRoomDetails({
        title: draftTitle,
        category: draftCategory,
        accessMode: draftAccessMode,
      });
      setSettingsMsg('Room settings updated!');
    } catch (err) {
      setSettingsMsg(
        err instanceof Error ? err.message : 'Unable to save room settings.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyShareLink = async () => {
    onShareRoom();
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const affectedSeatsOnShrink =
    pendingShrinkPreset !== null
      ? seats.filter((s) => s.seatIndex >= pendingShrinkPreset)
      : [];

  const formatTimerDigits = (totalSeconds: number) => {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
      2,
      '0'
    )}:${String(secs).padStart(2, '0')}`;
  };

  const totalDraftTimerSeconds = Math.max(
    0,
    Math.min(12, timerHoursInput) * 3600 + Math.min(59, timerMinutesInput) * 60
  );

  const formatTrackTime = (totalSeconds: number) => {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const hasMusicPlaying = Boolean(
    phoneMusic?.isPlaying || phoneMusic?.activeTrackId || activeMusicId
  );

  const titleByTab: Record<ThreeLineMenuTab, string> = {
    hub: 'Live Controls',
    music: 'Live Music Player',
    youtube: 'Hiraya Youtube Search',
    timer: 'Live Countdown Timer',
    guests: `Guests & Requests (${seats.length}/${room.maxSeats})`,
    make_admin: `Make Admin (${(room.adminIds ?? []).length})`,
    background: 'Stage Background',
    filter: 'Beauty & Filter',
    effects: 'Visual Effects',
    sticker: 'Live Stickers',
    seats: 'Seat Adjustment (Guest Slots)',
    multi_guest: 'Multi-Guest LIVE Info',
    settings: 'Room Settings & Audio',
    live_info: 'Live Information',
  };

  const isYouTubeFullScreen = tab === 'youtube';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="HIRAYA Live Menu"
      onClick={onClose}
      className={`fixed inset-0 z-[70] flex ${
        isYouTubeFullScreen
          ? 'bg-[#161423] items-stretch justify-stretch p-0'
          : 'bg-black/65 items-end justify-center p-0 sm:p-3'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={
          isYouTubeFullScreen
            ? 'w-full h-[100dvh] max-h-[100dvh] max-w-none rounded-none bg-[#161423] text-[#F8FAFC] overflow-hidden flex flex-col'
            : `w-full max-w-[500px] rounded-t-3xl sm:rounded-3xl bg-[#221E32] text-[#F8FAFC] border-t sm:border border-white/10 shadow-[0_-12px_36px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col ${
                tab === 'hub' ? 'max-h-[62vh]' : 'max-h-[72vh]'
              }`
        }
      >
        {/* Top Sheet Header */}
        <div
          className={`px-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#221E32] ${
            isYouTubeFullScreen
              ? 'pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5'
              : 'py-3'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {tab !== 'hub' && (
              <button
                type="button"
                onClick={() => {
                  setTab('hub');
                  setPendingShrinkPreset(null);
                }}
                aria-label="Back to Live Menu"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer shrink-0 active:scale-95 transition-transform duration-75"
              >
                <ArrowLeft size={15} />
              </button>
            )}
            <h3 className="text-[13.5px] font-extrabold text-white truncate">
              {titleByTab[tab]}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Live Menu"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer shrink-0 active:scale-95 transition-transform duration-75"
          >
            <X size={15} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          className={
            isYouTubeFullScreen
              ? 'flex-1 min-h-0 flex flex-col p-3.5 overflow-hidden bg-[#161423]'
              : 'flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3 no-scrollbar bg-[#161423]'
          }
        >
          {tab === 'hub' && (
            <div className="space-y-3.5">
              {/* Group 1: Room Tools */}
              <div className="space-y-2">
                <p className="px-0.5 text-[11px] font-extrabold text-white">
                  Room Tools
                </p>
                <div className="grid grid-cols-4 gap-y-3 gap-x-2">
                  <button
                    type="button"
                    disabled={!canBroadcastMedia}
                    onClick={onToggleMic}
                    className="flex flex-col items-center gap-1.5 cursor-pointer disabled:opacity-40 group"
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                        isMicEnabled && canBroadcastMedia
                          ? 'bg-[#7C3AED] text-white shadow-[0_4px_12px_rgba(124,58,237,0.35)]'
                          : 'bg-rose-500/15 text-rose-400 border border-rose-400/30'
                      }`}
                    >
                      {isMicEnabled && canBroadcastMedia ? (
                        <Mic size={18} />
                      ) : (
                        <MicOff size={18} />
                      )}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      {isMicEnabled && canBroadcastMedia ? 'Mic On' : 'Mic Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!canBroadcastMedia || !isCameraCapable}
                    onClick={onToggleCamera}
                    className="flex flex-col items-center gap-1.5 cursor-pointer disabled:opacity-40 group"
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                        isCameraEnabled && canBroadcastMedia
                          ? 'bg-[#7C3AED] text-white shadow-[0_4px_12px_rgba(124,58,237,0.35)]'
                          : 'bg-rose-500/15 text-rose-400 border border-rose-400/30'
                      }`}
                    >
                      {isCameraEnabled && canBroadcastMedia ? (
                        <Video size={18} />
                      ) : (
                        <VideoOff size={18} />
                      )}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      {isCameraEnabled && canBroadcastMedia ? 'Cam On' : 'Cam Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!canBroadcastMedia || !isCameraCapable || flippingCamera}
                    onClick={onFlipCamera}
                    className="flex flex-col items-center gap-1.5 cursor-pointer disabled:opacity-40 group"
                  >
                    <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                      <SwitchCamera size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Flip Cam
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleSpeaker}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                        isSpeakerMuted
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-400/30'
                          : 'bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC]'
                      }`}
                    >
                      {isSpeakerMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      {isSpeakerMuted ? 'Muted' : 'Speaker'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('guests')}
                    className="relative flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    {isHost && seatRequests.length > 0 && (
                      <span className="absolute top-0 right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-[9px] font-extrabold text-white flex items-center justify-center z-10">
                        {seatRequests.length}
                      </span>
                    )}
                    <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                      <Users size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Guests
                    </span>
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => setTab('seats')}
                      className="flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                        <Grid2x2 size={18} />
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                        Seat Adjust
                      </span>
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenInviteModal();
                      }}
                      className="flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                        <UserPlus size={18} />
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                        Invite
                      </span>
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => setTab('make_admin')}
                      className="relative flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      {(room.adminIds?.length ?? 0) > 0 && (
                        <span className="absolute top-0 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#7C3AED] text-[9px] font-extrabold text-white flex items-center justify-center z-10">
                          {room.adminIds?.length}
                        </span>
                      )}
                      <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                        <ShieldCheck size={18} />
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                        Admin
                      </span>
                    </button>
                  )}

                  {(isHost || isSeatedGuest) && onOpenSelfControl && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSelfControl();
                      }}
                      className="flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                        <Sparkles size={18} />
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                        Mic Frame
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="h-px bg-white/10" />

              {/* Group 2: Stage & Other Tools */}
              <div className="space-y-2">
                <p className="px-0.5 text-[11px] font-extrabold text-white">
                  Other &amp; Stage Tools
                </p>
                <div className="grid grid-cols-4 gap-y-3 gap-x-2">
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => setTab('music')}
                      className="relative flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      {hasMusicPlaying && (
                        <span
                          className={`absolute top-0.5 right-3 w-2.5 h-2.5 rounded-full ring-2 ring-[#221E32] z-10 ${
                            phoneMusic?.isPlaying || activeMusicId
                              ? 'bg-emerald-500'
                              : 'bg-amber-400'
                          }`}
                        />
                      )}
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                          hasMusicPlaying
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC]'
                        }`}
                      >
                        <Music size={18} />
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                        Music
                      </span>
                    </button>
                  )}

                  {hasYouTubeAccess && (
                    <button
                      type="button"
                      onClick={() => setTab('youtube')}
                      className="relative flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      {activeYouTubeVideo && (
                        <span className="absolute top-0.5 right-3 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[#221E32] z-10" />
                      )}
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                          activeYouTubeVideo
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                            : 'bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-rose-400'
                        }`}
                      >
                        <Youtube size={18} />
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                        YouTube
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setTab('background')}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                      <ImageIcon size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Backdrop
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!isCameraCapable}
                    title={!isCameraCapable ? 'Available in camera live rooms' : 'Beauty & Filter'}
                    onClick={() => setTab('filter')}
                    className="flex flex-col items-center gap-1.5 cursor-pointer disabled:opacity-40 group"
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                        beautyConfig.enabled && isCameraCapable
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC]'
                      }`}
                    >
                      <Sparkles size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Filter
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('effects')}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                        effectConfig.enabled && effectConfig.id !== 'none'
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC]'
                      }`}
                    >
                      <Wand2 size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Effects
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('sticker')}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                        stickerConfig.enabled && stickerConfig.id
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC]'
                      }`}
                    >
                      <Sticker size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Sticker
                    </span>
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => setTab('timer')}
                      className="relative flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      {liveTimer && (
                        <span
                          className={`absolute top-0.5 right-3 w-2.5 h-2.5 rounded-full ring-2 ring-[#221E32] z-10 ${
                            liveTimer.status === 'running'
                              ? 'bg-emerald-500'
                              : liveTimer.status === 'paused'
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                          }`}
                        />
                      )}
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                          liveTimer
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC]'
                        }`}
                      >
                        <Timer size={18} />
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                        Timer
                      </span>
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPkModal();
                      }}
                      className="flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                        <Swords size={18} />
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                        PK Battle
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                        copiedLink
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                          : 'bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC]'
                      }`}
                    >
                      {copiedLink ? <Check size={18} /> : <Share2 size={18} />}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      {copiedLink ? 'Copied' : 'Share'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('settings')}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                      <Settings size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Settings
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('multi_guest')}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                      <Crown size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Stage
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('live_info')}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                      <Info size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Info
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onMinimize();
                    }}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span className="w-11 h-11 rounded-full bg-[#221E32] group-hover:bg-[#2C2740] border border-white/10 text-[#C084FC] flex items-center justify-center transition-colors">
                      <Minimize2 size={18} />
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#E2DFF0] leading-tight">
                      Minimize
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SUB-PANEL: PHONE MUSIC PLAYER + ROOM BGM (HOST ONLY) */}
          {tab === 'music' && (
            <div className="space-y-3">
              <input
                ref={musicFileInputRef}
                type="file"
                accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac"
                multiple
                onChange={(e) => {
                  const files = e.target.files;
                  if (isHost && files && files.length > 0) {
                    onPickPhoneMusicFiles?.(files);
                  }
                  e.target.value = '';
                }}
                className="hidden"
              />

              {isHost ? (
                <>
                  <button
                    type="button"
                    onClick={() => musicFileInputRef.current?.click()}
                    className="w-full h-10 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_6px_18px_rgba(124,58,237,0.35)]"
                  >
                    <Upload size={14} />
                    <span>Add &amp; Save Music from Phone</span>
                  </button>

                  {phoneMusic?.activeTrackId && (
                    <div className="rounded-2xl bg-[#221E32] border border-white/10 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-full bg-[#7C3AED]/20 border border-[#C084FC]/50 flex items-center justify-center shrink-0 ${
                              phoneMusic.isPlaying ? 'animate-[spin_3.2s_linear_infinite]' : ''
                            }`}
                          >
                            <Disc3 size={17} className="text-[#C084FC]" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-white truncate">
                              {phoneMusic.activeTitle}
                            </p>
                            <p className="text-[10px] font-semibold text-emerald-400">
                              {phoneMusic.isPlaying ? 'Playing live in room' : 'Paused'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onStopPhoneMusic?.()}
                          aria-label="Stop music"
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer shrink-0"
                        >
                          Stop
                        </button>
                      </div>

                      {/* Progress Seek Bar */}
                      <div className="space-y-1">
                        <input
                          type="range"
                          min={0}
                          max={Math.max(1, Math.floor(phoneMusic.durationSec || 1))}
                          value={Math.min(
                            Math.max(0, Math.floor(phoneMusic.currentTimeSec)),
                            Math.max(1, Math.floor(phoneMusic.durationSec || 1))
                          )}
                          onChange={(e) => onSeekPhoneMusic?.(Number(e.target.value))}
                          aria-label="Seek music progress"
                          className="w-full accent-[#7C3AED] cursor-pointer h-1.5"
                        />
                        <div className="flex items-center justify-between text-[10px] font-bold text-[#9B95B0] tabular-nums">
                          <span>{formatTrackTime(phoneMusic.currentTimeSec)}</span>
                          <span>
                            {phoneMusic.durationSec > 0
                              ? formatTrackTime(phoneMusic.durationSec)
                              : '--:--'}
                          </span>
                        </div>
                      </div>

                      {/* Transport Controls */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPrevPhoneMusicTrack?.()}
                            aria-label="Previous song"
                            className="w-8 h-8 rounded-full bg-[#191627] border border-white/15 hover:bg-white/10 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
                          >
                            <SkipBack size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onTogglePhoneMusicPlayPause?.()}
                            aria-label={phoneMusic.isPlaying ? 'Pause music' : 'Play music'}
                            className="w-9 h-9 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white flex items-center justify-center cursor-pointer shadow-md"
                          >
                            {phoneMusic.isPlaying ? <Pause size={15} /> : <Play size={15} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onNextPhoneMusicTrack?.()}
                            aria-label="Next song"
                            className="w-8 h-8 rounded-full bg-[#191627] border border-white/15 hover:bg-white/10 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
                          >
                            <SkipForward size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onTogglePhoneMusicLoop?.()}
                            aria-label="Toggle loop"
                            className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer ${
                              phoneMusic.loop
                                ? 'bg-[#7C3AED]/20 border-[#C084FC] text-[#D8B4FE]'
                                : 'bg-[#191627] border-white/15 text-[#9B95B0]'
                            }`}
                          >
                            <Repeat size={13} />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 min-w-[96px] max-w-[120px]">
                          <Volume2 size={13} className="text-[#C084FC] shrink-0" />
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round((phoneMusic.volume ?? 0.85) * 100)}
                            onChange={(e) =>
                              onChangePhoneMusicVolume?.(Number(e.target.value) / 100)
                            }
                            aria-label="Music volume"
                            className="w-full accent-[#7C3AED] cursor-pointer h-1.5"
                          />
                        </div>
                      </div>

                      {(isHost || canBroadcastMedia) && onTogglePhoneMusicMonitor && (
                        <button
                          type="button"
                          onClick={onTogglePhoneMusicMonitor}
                          className={`w-full py-2 px-2.5 rounded-xl border text-[10.5px] font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            phoneMusic.localMonitorMuted
                              ? 'bg-[#7C3AED]/20 border-[#C084FC] text-[#E9D5FF]'
                              : 'bg-[#191627] border-white/10 text-[#B8B2CC]'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            {phoneMusic.localMonitorMuted ? (
                              <VolumeX size={13} className="shrink-0 text-[#C084FC]" />
                            ) : (
                              <Volume2 size={13} className="shrink-0 text-emerald-400" />
                            )}
                            <span className="truncate">
                              {phoneMusic.localMonitorMuted
                                ? 'Phone Speaker: Muted (Room still hears music)'
                                : 'Phone Speaker: On (Earphones avoid mic echo)'}
                            </span>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#7C3AED]/25 text-[#E9D5FF] text-[9px] font-extrabold shrink-0">
                            {phoneMusic.localMonitorMuted ? 'OFF' : 'ON'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Picked Phone Songs Queue (Saved across live modes) */}
                  {phoneMusic && phoneMusic.tracks.length > 0 && (
                    <div className="rounded-2xl bg-[#221E32] border border-white/10 p-2.5 space-y-1.5 max-h-36 overflow-y-auto">
                      <div className="flex items-center justify-between px-1">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9B95B0]">
                          Saved Songs ({phoneMusic.tracks.length})
                        </p>
                        <span className="text-[9.5px] font-semibold text-emerald-400">
                          Saved for next live
                        </span>
                      </div>
                      {phoneMusic.tracks.map((tr) => {
                        const isActive = phoneMusic.activeTrackId === tr.id;
                        return (
                          <div
                            key={tr.id}
                            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                              isActive
                                ? 'bg-[#7C3AED]/20 border-[#C084FC] text-white'
                                : 'bg-[#191627] border-white/10 text-[#E2DFF0]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onPlayPhoneMusicTrack?.(tr.id)}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                            >
                              <Music
                                size={12}
                                className={isActive ? 'text-[#C084FC] shrink-0' : 'text-[#9B95B0] shrink-0'}
                              />
                              <span className="text-[11px] font-bold truncate">
                                {tr.title}
                              </span>
                              {tr.durationSec > 0 && (
                                <span className="text-[9.5px] text-[#9B95B0] tabular-nums ml-auto shrink-0">
                                  {formatTrackTime(tr.durationSec)}
                                </span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemovePhoneMusicTrack?.(tr.id)}
                              aria-label={`Remove ${tr.title}`}
                              className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer shrink-0"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Built-in Ambient Room Tracks */}
                  <div className="rounded-2xl bg-[#221E32] border border-white/10 p-2.5 space-y-2">
                    <p className="text-[10.5px] font-extrabold text-[#D8B4FE]">
                      Built-in Ambient Music
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {LIVE_AMBIENT_TRACKS.map((tr) => {
                        const playing = activeMusicId === tr.id;
                        return (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() => onToggleAmbientTrack(tr.id)}
                            className={`py-2 px-2 rounded-xl text-[10.5px] font-bold border cursor-pointer truncate ${
                              playing
                                ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                                : 'bg-[#191627] border-white/10 text-[#E2DFF0] hover:border-[#C084FC]'
                            }`}
                          >
                            {playing ? '❚❚ ' : '▶ '}
                            {tr.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl bg-[#221E32] border border-white/10 px-4 py-4 text-xs font-semibold text-[#B8B2CC] text-center">
                  Only the Host can add, save, or control room music.
                </div>
              )}
            </div>
          )}

          {/* SUB-PANEL: YOUTUBE SEARCH & STAGE WATCH PARTY (FULL SCREEN DARK) */}
          {tab === 'youtube' && (
            <div className="h-full flex flex-col gap-2.5 min-h-0">
              {!hasYouTubeAccess ? (
                <div className="rounded-2xl bg-[#221E32] border border-white/10 p-6 text-center space-y-2 my-auto">
                  <Youtube size={28} className="mx-auto text-rose-400" />
                  <p className="text-xs font-bold text-white">
                    Only the Host or a Room Admin can pick YouTube videos for the stage.
                  </p>
                </div>
              ) : (
                <>
                  {activeYouTubeVideo && (
                    <div className="rounded-2xl bg-[#221E32] border border-white/10 p-2.5 flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={activeYouTubeVideo.thumbnailUrl}
                          alt={activeYouTubeVideo.title}
                          referrerPolicy="no-referrer"
                          className="w-14 aspect-video rounded-lg object-cover shrink-0 bg-[#191627]"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-extrabold text-white truncate">
                            {activeYouTubeVideo.title}
                          </p>
                          <p className="text-[9.5px] font-semibold text-emerald-400 truncate">
                            Playing in landscape grid box
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onStopYouTubeVideo?.()}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer shrink-0"
                      >
                        Stop
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="relative flex-1 min-w-0">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#C084FC] pointer-events-none"
                      />
                      <input
                        ref={youtubeInputRef}
                        {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                        enterKeyHint="search"
                        name="hiraya_yt_search"
                        value={youtubeQuery}
                        onChange={(e) => setYoutubeQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            void handleRunYouTubeSearch();
                          }
                        }}
                        placeholder="Search YouTube or paste link..."
                        className="w-full h-10 pl-8.5 pr-8 rounded-xl bg-[#191627] border border-white/15 text-xs text-white placeholder:text-[#6F6887] focus:outline-none focus:border-[#C084FC]"
                      />
                      {youtubeQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            youtubeAbortRef.current?.abort();
                            setYoutubeQuery('');
                            setYoutubeResults([]);
                            setYoutubeError(null);
                            youtubeInputRef.current?.focus();
                          }}
                          aria-label="Clear search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-5.5 h-5.5 rounded-full bg-white/10 hover:bg-white/20 text-[#E2DFF0] flex items-center justify-center cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRunYouTubeSearch()}
                      disabled={youtubeLoading}
                      className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-55 shrink-0 active:scale-95 transition-transform duration-75"
                    >
                      {youtubeLoading ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Search size={14} />
                      )}
                      <span>Search</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
                    {['OPM Hits', 'Karaoke', 'Lo-Fi Beats', 'K-Pop MV', 'Relaxing Rain'].map(
                      (presetQuery) => (
                        <button
                          key={presetQuery}
                          type="button"
                          disabled={youtubeLoading}
                          onClick={() => void handleRunYouTubeSearch(presetQuery)}
                          className="px-3 py-1.5 rounded-full bg-[#221E32] hover:bg-[#2C2740] border border-white/10 text-[10.5px] font-bold text-[#D8B4FE] whitespace-nowrap cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {presetQuery}
                        </button>
                      )
                    )}
                  </div>

                  {youtubeError && (
                    <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-[11px] font-semibold text-rose-300 shrink-0">
                      {youtubeError}
                    </div>
                  )}

                  {youtubeResults.length > 0 ? (
                    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-0.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                      {youtubeResults.map((item) => {
                        const isSelected = activeYouTubeVideo?.videoId === item.videoId;
                        const isPicking = selectingYoutubeId === item.videoId;
                        return (
                          <button
                            key={item.videoId}
                            type="button"
                            disabled={Boolean(selectingYoutubeId)}
                            onClick={() => void handleChooseYouTubeResult(item)}
                            className={`w-full p-2.5 rounded-xl border flex items-center gap-3 text-left cursor-pointer transition-colors duration-75 disabled:opacity-60 ${
                              isSelected
                                ? 'bg-[#7C3AED]/20 border-[#C084FC]'
                                : 'bg-[#221E32] hover:bg-[#2C2740] border-white/10'
                            }`}
                          >
                            <div className="relative w-28 sm:w-32 aspect-video rounded-lg overflow-hidden bg-[#191627] shrink-0">
                              <img
                                src={item.thumbnailUrl}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                                {isPicking ? (
                                  <Loader2 size={15} className="text-white animate-spin" />
                                ) : (
                                  <Play size={15} className="text-white fill-white/90" />
                                )}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0 space-y-1">
                              <p className="text-xs font-bold text-white line-clamp-2 leading-snug">
                                {item.title}
                              </p>
                              <p className="text-[10px] font-semibold text-[#9B95B0] truncate">
                                {item.channelTitle}
                              </p>
                            </div>
                            {isSelected && (
                              <span className="px-2 py-0.5 rounded-full bg-[#7C3AED]/25 text-[#E9D5FF] text-[9px] font-extrabold shrink-0">
                                Live
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-6 py-8">
                      {youtubeLoading ? (
                        <div className="flex flex-col items-center gap-2 text-[#9B95B0]">
                          <Loader2 size={24} className="animate-spin text-[#C084FC]" />
                          <p className="text-xs font-bold text-[#E2DFF0]">Searching YouTube...</p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2 max-w-xs">
                          <div className="w-12 h-12 rounded-2xl bg-[#221E32] border border-white/10 flex items-center justify-center text-rose-400">
                            <Youtube size={24} />
                          </div>
                          <p className="text-xs font-bold text-white">
                            Search YouTube Videos &amp; Music
                          </p>
                          <p className="text-[11px] text-[#9B95B0]">
                            Type a song title, artist, or tap a category above to play inside the live stage.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* SUB-PANEL: LIVE COUNTDOWN TIMER (HOST ONLY) */}
          {tab === 'timer' && !isHost && (
            <div className="rounded-2xl bg-[#221E32] border border-white/10 p-5 text-center space-y-2.5">
              <Timer size={24} className="mx-auto text-[#C084FC]" />
              <p className="text-xs font-bold text-white">
                Only the Host can set or control the live countdown timer.
              </p>
              <button
                type="button"
                onClick={() => setTab('hub')}
                className="px-4 py-1.5 rounded-full bg-[#7C3AED] text-xs font-bold text-white cursor-pointer"
              >
                Back to Tools
              </button>
            </div>
          )}

          {tab === 'timer' && isHost && (
            <div className="space-y-3.5">
              {liveTimer && (
                <div className="rounded-2xl bg-[#2B1B4D] border border-[#C084FC]/60 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-white">
                      <Timer size={13} className="text-[#C084FC]" />
                      <span>{liveTimer.label || 'Active Countdown Timer'}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                        liveTimer.status === 'finished'
                          ? 'bg-rose-500/20 text-rose-300'
                          : liveTimer.status === 'paused'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {liveTimer.status === 'finished'
                        ? 'Time Up'
                        : liveTimer.status === 'paused'
                          ? 'Paused'
                          : 'Running'}
                    </span>
                  </div>

                  <p className="text-center text-3xl font-black text-white tabular-nums tracking-wider py-1">
                    {formatTimerDigits(menuTimerRemainingSec)}
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    {liveTimer.status !== 'finished' ? (
                      <button
                        type="button"
                        onClick={() => onPauseResumeTimer?.()}
                        className="h-9 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {liveTimer.status === 'paused' ? (
                          <>
                            <Play size={13} />
                            <span>Resume</span>
                          </>
                        ) : (
                          <>
                            <Pause size={13} />
                            <span>Pause</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onStartTimer?.(liveTimer.durationSec, liveTimer.label)
                        }
                        className="h-9 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={13} />
                        <span>Restart</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onClearTimer?.()}
                      className="h-9 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-extrabold text-rose-300 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Square size={12} />
                      <span>Reset / Hide</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-[#221E32] border border-white/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-extrabold text-[#D8B4FE]">
                    Set Custom Hours &amp; Minutes
                  </p>
                  <span className="text-[11px] font-extrabold text-white tabular-nums">
                    {formatTimerDigits(totalDraftTimerSeconds)}
                  </span>
                </div>

                {/* Hours & Minutes Steppers */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-[#191627] border border-white/10 p-2.5 space-y-1.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#9B95B0] text-center">
                      Hours (0–12)
                    </span>
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setTimerHoursInput((h) => Math.max(0, h - 1))
                        }
                        aria-label="Decrease hours"
                        className="w-8 h-8 rounded-lg bg-[#221E32] hover:bg-[#2C2740] text-[#D8B4FE] flex items-center justify-center cursor-pointer"
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={timerHoursInput}
                        onChange={(e) => {
                          const v = Math.max(
                            0,
                            Math.min(12, Math.floor(Number(e.target.value) || 0))
                          );
                          setTimerHoursInput(v);
                        }}
                        aria-label="Timer hours"
                        className="w-12 text-center bg-transparent text-lg font-black text-white tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setTimerHoursInput((h) => Math.min(12, h + 1))
                        }
                        aria-label="Increase hours"
                        className="w-8 h-8 rounded-lg bg-[#221E32] hover:bg-[#2C2740] text-[#D8B4FE] flex items-center justify-center cursor-pointer"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#191627] border border-white/10 p-2.5 space-y-1.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#9B95B0] text-center">
                      Minutes (0–59)
                    </span>
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setTimerMinutesInput((m) => Math.max(0, m - 1))
                        }
                        aria-label="Decrease minutes"
                        className="w-8 h-8 rounded-lg bg-[#221E32] hover:bg-[#2C2740] text-[#D8B4FE] flex items-center justify-center cursor-pointer"
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={timerMinutesInput}
                        onChange={(e) => {
                          const v = Math.max(
                            0,
                            Math.min(59, Math.floor(Number(e.target.value) || 0))
                          );
                          setTimerMinutesInput(v);
                        }}
                        aria-label="Timer minutes"
                        className="w-12 text-center bg-transparent text-lg font-black text-white tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setTimerMinutesInput((m) => Math.min(59, m + 1))
                        }
                        aria-label="Increase minutes"
                        className="w-8 h-8 rounded-lg bg-[#221E32] hover:bg-[#2C2740] text-[#D8B4FE] flex items-center justify-center cursor-pointer"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '1m', hrs: 0, mins: 1 },
                    { label: '3m', hrs: 0, mins: 3 },
                    { label: '5m', hrs: 0, mins: 5 },
                    { label: '10m', hrs: 0, mins: 10 },
                    { label: '15m', hrs: 0, mins: 15 },
                    { label: '30m', hrs: 0, mins: 30 },
                    { label: '1h', hrs: 1, mins: 0 },
                  ].map((p) => {
                    const selected =
                      timerHoursInput === p.hrs && timerMinutesInput === p.mins;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setTimerHoursInput(p.hrs);
                          setTimerMinutesInput(p.mins);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border cursor-pointer ${
                          selected
                            ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                            : 'bg-[#191627] border-white/10 text-[#B8B2CC]'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                  name="hiraya_timer_label"
                  value={timerLabelInput}
                  onChange={(e) => setTimerLabelInput(e.target.value)}
                  maxLength={24}
                  placeholder="Optional label (e.g. Round 1, Break)"
                  className="w-full h-9 px-3 rounded-xl bg-[#191627] border border-white/15 text-xs text-white placeholder-[#6F6887] focus:outline-none focus:border-[#C084FC]"
                />

                <p className="text-[10px] text-[#9B95B0] leading-snug">
                  Plays a deep bass beat every second during the final 10 seconds and an end alarm sound when time runs out.
                </p>

                <button
                  type="button"
                  disabled={totalDraftTimerSeconds <= 0}
                  onClick={() => {
                    if (totalDraftTimerSeconds <= 0) return;
                    onStartTimer?.(totalDraftTimerSeconds, timerLabelInput.trim());
                    onClose();
                  }}
                  className="w-full h-10 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 shadow-[0_6px_18px_rgba(124,58,237,0.35)]"
                >
                  <Play size={14} />
                  <span>
                    {liveTimer ? 'Restart Timer on Stage' : 'Start Countdown Timer'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* SUB-PANEL: MAKE ADMIN (HOST ONLY) */}
          {tab === 'make_admin' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#2B1B4D] border border-[#7C3AED]/40 p-3 space-y-1">
                <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#C084FC]" />
                  <span>Livestream Room Admins</span>
                </p>
                <p className="text-[11px] text-[#B8B2CC]">
                  Appointed admins get an Admin badge in your livestream chat and can lock seats or manage guests.
                </p>
              </div>

              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B95B0]"
                />
                <input
                  type="search"
                  inputMode="text"
                  enterKeyHint="search"
                  name="hiraya_room_admin_search"
                  {...NO_AUTOFILL_INPUT_PROPS}
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  placeholder="Search viewers or members..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#191627] border border-white/15 text-xs text-white placeholder-[#6F6887] focus:outline-none focus:border-[#C084FC]"
                />
              </div>

              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {adminCandidates.length === 0 ? (
                  <p className="text-center text-xs text-[#9B95B0] py-6">
                    No users matched your search.
                  </p>
                ) : (
                  adminCandidates.map((cand) => {
                    const isRoomAdmin = (room.adminIds ?? []).includes(cand.uid);
                    const busy = togglingAdminUid === cand.uid;
                    return (
                      <div
                        key={cand.uid}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#221E32] border border-white/10"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={cand.avatarUrl || '/hiraya-emblem.svg'}
                            alt={cand.displayName}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover border border-white/15 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-bold text-white truncate">
                                {cand.displayName}
                              </span>
                              {isRoomAdmin && (
                                <span className="px-1.5 py-0 rounded-full bg-[#7C3AED]/25 text-[9px] font-extrabold text-[#E9D5FF]">
                                  Admin
                                </span>
                              )}
                              {cand.isInRoom && (
                                <span className="px-1.5 py-0 rounded-full bg-emerald-500/20 text-[8.5px] font-bold text-emerald-300">
                                  Live
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-[#9B95B0] truncate">
                              @{cand.username}
                            </p>
                          </div>
                        </div>

                        {onToggleRoomAdmin && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onToggleRoomAdmin(cand.uid)}
                            className={`px-2.5 h-7 rounded-full text-[10px] font-extrabold cursor-pointer shrink-0 disabled:opacity-50 ${
                              isRoomAdmin
                                ? 'bg-rose-500/15 border border-rose-400/30 text-rose-300'
                                : 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white'
                            }`}
                          >
                            {busy
                              ? 'Saving...'
                              : isRoomAdmin
                                ? 'Remove Admin'
                                : 'Make Admin'}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* SUB-PANEL: GUESTS */}
          {tab === 'guests' && (
            <div className="space-y-3">
              {isHost && seatRequests.length > 0 && (
                <div className="rounded-2xl bg-[#2B1B4D] border border-[#7C3AED]/40 p-3 space-y-2">
                  <p className="text-[11px] font-extrabold text-[#D8B4FE]">
                    Pending Join Requests ({seatRequests.length})
                  </p>
                  <div className="space-y-1.5">
                    {seatRequests.map((req) => (
                      <div
                        key={req.uid}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#221E32] border border-white/10"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={req.avatarUrl || '/hiraya-emblem.svg'}
                            alt={req.displayName}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {req.displayName}
                            </p>
                            <p className="text-[10px] text-[#9B95B0]">
                              Requesting{' '}
                              {req.requestMode === 'voice'
                                ? 'Voice Seat'
                                : 'Video Seat'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onApproveSeatRequest(req, true)}
                            className="px-2.5 h-7 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => onApproveSeatRequest(req, false)}
                            className="px-2.5 h-7 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/30 text-[10px] font-bold cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-[#B8B2CC] px-1">
                <span>
                  Guest Capacity: <strong className="text-white">{room.maxSeats}</strong> (Host separate)
                </span>
                <span>
                  Open: <strong className="text-emerald-400">{openSlotCount}</strong>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {Array.from({ length: room.maxSeats }, (_, idx) => {
                  const seat = seatByIndex.get(idx);
                  const locked = lockedSeatsSet.has(idx);
                  return (
                    <div
                      key={idx}
                      className="px-2.5 py-2.5 rounded-xl bg-[#221E32] border border-white/10 flex items-center justify-between gap-1.5"
                    >
                      <span className="text-[11px] font-semibold text-white truncate">
                        {seat
                          ? `${idx + 1}. ${seat.displayName}`
                          : locked
                          ? `${idx + 1}. Locked`
                          : `${idx + 1}. Open`}
                      </span>
                      {isHost ? (
                        seat ? (
                          <button
                            type="button"
                            onClick={() => onKickSeat(idx)}
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-400 cursor-pointer shrink-0"
                          >
                            <UserMinus size={10} />
                            <span>Kick</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingLock}
                            onClick={() => onToggleLockSeat(idx)}
                            className={`inline-flex items-center gap-0.5 text-[10px] font-bold cursor-pointer shrink-0 ${
                              locked ? 'text-emerald-400' : 'text-[#C084FC]'
                            }`}
                          >
                            {locked ? <Unlock size={10} /> : <Lock size={10} />}
                            <span>{locked ? 'Unlock' : 'Lock'}</span>
                          </button>
                        )
                      ) : !seat && !locked && !isSeatedGuest ? (
                        <button
                          type="button"
                          disabled={isMutedAccount}
                          onClick={() => {
                            onClose();
                            if (room.accessMode === 'private') {
                              onRequestPrivateSeat();
                            } else {
                              onTakeEmptySeat(idx);
                            }
                          }}
                          className="text-[10px] font-bold text-[#C084FC] cursor-pointer shrink-0"
                        >
                          {room.accessMode === 'private' ? 'Request' : 'Join'}
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-PANEL: BACKGROUND (CAMERA SEGMENTATION + STAGE BACKDROP) */}
          {tab === 'background' && (
            <div className="space-y-3">
              {room.roomType !== 'voice' && (
                <div className="rounded-2xl bg-[#221E32] border border-white/10 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-white">
                      Camera Background AI
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'none', label: 'Off' },
                          { id: 'blur', label: 'Blur' },
                          { id: 'image', label: 'Scene' },
                        ] as const
                      ).map((m) => {
                        const active = cameraBackground.mode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              handleChangeCameraBackground({
                                mode: m.id,
                                blurIntensity:
                                  cameraBackground.blurIntensity ?? 65,
                                presetId:
                                  m.id === 'image'
                                    ? cameraBackground.presetId ??
                                      CAMERA_BACKGROUND_PRESETS[0].id
                                    : cameraBackground.presetId ?? null,
                                customImageUrl: cameraBackground.customImageUrl,
                              })
                            }
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                              active
                                ? 'bg-[#7C3AED] text-white'
                                : 'bg-[#191627] border border-white/10 text-[#B8B2CC]'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {cameraBackground.mode === 'blur' && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="font-semibold text-[#B8B2CC]">
                          Bokeh Blur Strength
                        </span>
                        <span className="font-extrabold text-[#D8B4FE] tabular-nums">
                          {cameraBackground.blurIntensity ?? 65}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={100}
                        value={cameraBackground.blurIntensity ?? 65}
                        onChange={(e) =>
                          handleChangeCameraBackground({
                            ...cameraBackground,
                            mode: 'blur',
                            blurIntensity: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#7C3AED] cursor-pointer"
                      />
                    </div>
                  )}

                  {cameraBackground.mode === 'image' && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {CAMERA_BACKGROUND_PRESETS.map((scene) => {
                        const active =
                          (cameraBackground.presetId ??
                            CAMERA_BACKGROUND_PRESETS[0].id) === scene.id;
                        return (
                          <button
                            key={scene.id}
                            type="button"
                            onClick={() =>
                              handleChangeCameraBackground({
                                ...cameraBackground,
                                mode: 'image',
                                presetId: scene.id,
                                customImageUrl: undefined,
                              })
                            }
                            className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-left cursor-pointer ${
                              active
                                ? 'border-[#C084FC] bg-[#7C3AED]/20 text-white'
                                : 'border-white/10 bg-[#191627] text-[#B8B2CC]'
                            }`}
                          >
                            <div
                              className="w-11 h-4 rounded mb-1 border border-white/10"
                              style={{ background: scene.swatch }}
                            />
                            <p className="text-[9.5px] font-bold whitespace-nowrap">
                              {scene.label}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {BACKGROUND_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setBgCategory(cat.id)}
                    className={`px-3 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap cursor-pointer ${
                      bgCategory === cat.id
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#221E32] border border-white/10 text-[#B8B2CC]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {bgCategory === 'custom' ? (
                <div className="rounded-2xl bg-[#221E32] border border-white/10 p-3 space-y-2.5">
                  <input
                    ref={bgFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleBgFileChange}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingCustomBg}
                      onClick={() => bgFileInputRef.current?.click()}
                      className="flex-1 h-9 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {uploadingCustomBg ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <ImageIcon size={13} />
                      )}
                      <span>
                        {uploadingCustomBg ? 'Uploading...' : 'Upload Custom Backdrop'}
                      </span>
                    </button>
                    {room.coverUrl && (
                      <button
                        type="button"
                        onClick={() => void onRemoveCustomBackground()}
                        aria-label="Remove custom background"
                        className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-400/30 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <p className="text-[10.5px] text-[#9B95B0]">
                    {isHost
                      ? 'Uploaded image updates the live room backdrop.'
                      : 'Select any preset theme below for your viewing backdrop.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {STAGE_BACKDROPS.filter((b) => b.category === bgCategory).map(
                    (b) => {
                      const active =
                        (studioSettings.backgroundId ?? 'royal') === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleSelectBackdrop(b.id)}
                          className={`p-2 rounded-2xl border text-left cursor-pointer transition-colors duration-75 ${
                            active
                              ? 'border-[#C084FC] bg-[#7C3AED]/20'
                              : 'border-white/10 bg-[#221E32] hover:border-[#C084FC]/60'
                          }`}
                        >
                          <img
                            src={b.thumbUrl}
                            alt={b.label}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="w-full h-20 rounded-xl object-cover mb-1.5 border border-white/10"
                          />
                          <p className="text-[10.5px] font-bold text-white truncate">
                            {b.label}
                          </p>
                        </button>
                      );
                    }
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleSelectBackdrop('royal')}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D8B4FE] cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Restore Default HIRAYA Background</span>
              </button>
            </div>
          )}

          {/* SUB-PANEL: FILTER (FULL BEAUTY STUDIO) */}
          {tab === 'filter' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateBeauty({
                        ...beautyConfig,
                        enabled: !beautyConfig.enabled,
                      })
                    }
                    className={`px-3 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                      beautyConfig.enabled
                        ? 'bg-emerald-500/20 border border-emerald-400/35 text-emerald-300'
                        : 'bg-[#221E32] border border-white/10 text-[#B8B2CC]'
                    }`}
                  >
                    {beautyConfig.enabled ? 'Filter ON' : 'Filter OFF'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onChangeBeforeAfterMode(
                        beforeAfterMode === 'off'
                          ? 'split'
                          : beforeAfterMode === 'split'
                          ? 'original'
                          : 'off'
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#2B1B4D] border border-[#7C3AED]/45 text-[10.5px] font-bold text-[#E9D5FF] cursor-pointer"
                  >
                    {beforeAfterMode === 'split' ? (
                      <Columns2 size={11} />
                    ) : beforeAfterMode === 'original' ? (
                      <EyeOff size={11} />
                    ) : (
                      <Eye size={11} />
                    )}
                    <span>
                      {beforeAfterMode === 'split'
                        ? 'Split Compare'
                        : beforeAfterMode === 'original'
                        ? 'Original'
                        : 'Before / After'}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleResetBeauty}
                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-400 cursor-pointer"
                >
                  <RotateCcw size={11} />
                  <span>Reset</span>
                </button>
              </div>

              {/* Color Tone Filter Strip */}
              <div className="space-y-2 rounded-2xl bg-[#221E32] border border-white/10 p-2.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="font-bold text-white">
                    Color Tone Filter
                  </span>
                  {colorFilter.id !== 'none' && (
                    <span className="font-extrabold text-[#D8B4FE] tabular-nums">
                      {colorFilter.intensity}%
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {COLOR_FILTER_PRESETS.map((tone) => {
                    const active = colorFilter.id === tone.id;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() =>
                          handleChangeColorFilter({
                            id: tone.id,
                            intensity:
                              tone.id === 'none'
                                ? 0
                                : colorFilter.id === tone.id
                                  ? colorFilter.intensity
                                  : Math.max(55, colorFilter.intensity || 75),
                          })
                        }
                        className={`shrink-0 px-2 py-1 rounded-xl border text-center cursor-pointer ${
                          active
                            ? 'bg-[#7C3AED]/20 border-[#C084FC] text-white'
                            : 'bg-[#191627] border-white/10 text-[#B8B2CC]'
                        }`}
                      >
                        <div
                          className="w-9 h-3.5 rounded mb-0.5 mx-auto border border-white/10"
                          style={{ background: tone.swatch }}
                        />
                        <span className="text-[9px] font-bold block whitespace-nowrap">
                          {tone.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {colorFilter.id !== 'none' && (
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={colorFilter.intensity}
                    onChange={(e) =>
                      handleChangeColorFilter({
                        id: colorFilter.id,
                        intensity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#7C3AED] cursor-pointer"
                  />
                )}
              </div>

              {/* Beauty Categories */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {BEAUTY_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setBeautyCategory(cat.id)}
                    className={`px-3 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap cursor-pointer ${
                      beautyCategory === cat.id
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#221E32] border border-white/10 text-[#B8B2CC]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {beautyCategory === 'presets' ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {BEAUTY_PRESETS.map((preset) => {
                    const active =
                      beautyConfig.enabled &&
                      beautyConfig.activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectBeautyPreset(preset.id)}
                        className={`p-2.5 rounded-2xl border text-center cursor-pointer transition-colors duration-75 ${
                          active
                            ? 'bg-[#7C3AED] border-[#7C3AED] text-white shadow-sm'
                            : 'bg-[#221E32] border-white/10 text-[#E2DFF0] hover:border-[#C084FC]/60'
                        }`}
                      >
                        <Sparkles
                          size={14}
                          className={`mx-auto mb-1 ${
                            active ? 'text-white' : 'text-[#C084FC]'
                          }`}
                        />
                        <p className="text-[10.5px] font-bold truncate">
                          {preset.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {BEAUTY_CATEGORIES.find(
                    (c) => c.id === beautyCategory
                  )?.controls.map((ctrl) => {
                    const val = beautyConfig.values[ctrl.key];
                    return (
                      <div key={ctrl.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#E2DFF0]">
                            {ctrl.label}
                          </span>
                          <span className="font-bold text-[#D8B4FE] tabular-nums">
                            {val}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) =>
                            handleSliderChange(ctrl.key, Number(e.target.value))
                          }
                          className="w-full accent-[#7C3AED] cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SUB-PANEL: EFFECTS */}
          {tab === 'effects' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px]">
                  <SlidersHorizontal size={12} className="text-[#C084FC]" />
                  <span className="font-bold text-white">Intensity</span>
                  <span className="font-extrabold text-[#D8B4FE] tabular-nums">
                    {effectConfig.intensity}%
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectEffect('none')}
                  className="text-[11px] font-bold text-rose-400 cursor-pointer"
                >
                  Turn Off
                </button>
              </div>

              <input
                type="range"
                min={10}
                max={100}
                value={effectConfig.intensity}
                onChange={(e) => {
                  const intensity = Number(e.target.value);
                  onChangeStudioSettings((prev) => ({
                    ...prev,
                    effectConfig: {
                      ...effectConfig,
                      intensity,
                    },
                  }));
                }}
                className="w-full accent-[#7C3AED] cursor-pointer"
              />

              <div className="grid grid-cols-3 gap-2">
                {STAGE_EFFECTS_CATALOG.map((ef) => {
                  const active =
                    (effectConfig.enabled && effectConfig.id === ef.id) ||
                    (!effectConfig.enabled && ef.id === 'none');
                  return (
                    <button
                      key={ef.id}
                      type="button"
                      onClick={() => handleSelectEffect(ef.id)}
                      className={`p-2 rounded-2xl border text-left cursor-pointer transition-colors duration-75 ${
                        active
                          ? 'bg-[#7C3AED]/20 border-[#C084FC] text-white'
                          : 'bg-[#221E32] border-white/10 text-[#E2DFF0] hover:border-[#C084FC]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: ef.accentColor }}
                        />
                        {ef.faceTracked && (
                          <span className="text-[8.5px] font-bold text-emerald-400">
                            FACE
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] font-bold truncate">
                        {ef.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-PANEL: STICKER (STRICTLY SEPARATE FROM VIRTUAL GIFTS) */}
          {tab === 'sticker' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[#9B95B0]">
                  3D Face AR &amp; overlay stickers (separate from Gifts)
                </p>
                {stickerConfig.enabled && stickerConfig.id && (
                  <button
                    type="button"
                    onClick={() => handleSelectSticker(null)}
                    className="text-[11px] font-bold text-rose-400 cursor-pointer"
                  >
                    Remove Sticker
                  </button>
                )}
              </div>

              {stickerConfig.enabled &&
                stickerConfig.id &&
                THREE_D_STICKER_ID_SET.has(stickerConfig.id) && (
                  <div className="rounded-2xl bg-[#221E32] border border-white/10 px-3 py-2 space-y-1">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-bold text-white">
                        3D Sticker Scale
                      </span>
                      <span className="font-extrabold text-[#D8B4FE] tabular-nums">
                        {stickerConfig.intensity ?? 85}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={35}
                      max={125}
                      value={stickerConfig.intensity ?? 85}
                      onChange={(e) =>
                        onChangeStudioSettings((prev) => ({
                          ...prev,
                          stickerConfig: {
                            ...stickerConfig,
                            intensity: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-[#7C3AED] cursor-pointer"
                    />
                  </div>
                )}

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {STICKER_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setStickerCategory(cat.id)}
                    className={`px-3 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap cursor-pointer ${
                      stickerCategory === cat.id
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#221E32] border border-white/10 text-[#B8B2CC]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {LIVE_STICKERS_CATALOG.filter(
                  (s) => s.category === stickerCategory
                ).map((st) => {
                  const active =
                    stickerConfig.enabled && stickerConfig.id === st.id;
                  const is3D = THREE_D_STICKER_ID_SET.has(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        handleSelectSticker(active ? null : st.id)
                      }
                      className={`relative p-2.5 rounded-2xl border text-center cursor-pointer transition-colors duration-75 ${
                        active
                          ? 'bg-[#7C3AED]/20 border-[#C084FC] text-white'
                          : 'bg-[#221E32] border-white/10 text-[#E2DFF0] hover:border-[#C084FC]/50'
                      }`}
                    >
                      {is3D && (
                        <span className="absolute top-1.5 right-1.5 text-[8px] font-extrabold text-[#D8B4FE]">
                          3D
                        </span>
                      )}
                      <span className="text-xl block mb-1">{st.emoji}</span>
                      <p className="text-[10.5px] font-bold truncate">
                        {st.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-PANEL: SEAT ADJUSTMENT (PRESETS 4, 6, 9, 12 + CONFIRM ON SHRINK) */}
          {tab === 'seats' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#2B1B4D] border border-[#7C3AED]/40 p-3 space-y-1">
                <p className="text-xs font-extrabold text-white">
                  1 Host + {room.maxSeats} Guest Slots ({1 + room.maxSeats} Total Boxes)
                </p>
                <p className="text-[11px] text-[#B8B2CC]">
                  Host is always permanent. Select a grid layout below.
                </p>
              </div>

              {!isHost ? (
                <p className="text-xs text-[#9B95B0] text-center py-3">
                  Only the Room Host can change Seat capacity.
                </p>
              ) : pendingShrinkPreset !== null ? (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 p-3.5 space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      size={16}
                      className="text-rose-400 shrink-0 mt-0.5"
                    />
                    <div className="space-y-1">
                      <p className="text-xs font-extrabold text-white">
                        Confirm Reducing to {1 + pendingShrinkPreset} Seats?
                      </p>
                      <p className="text-[11px] text-rose-200 leading-relaxed">
                        {affectedSeatsOnShrink.length} occupied guest slot
                        {affectedSeatsOnShrink.length > 1 ? 's' : ''} above Slot{' '}
                        {pendingShrinkPreset} will be removed:
                      </p>
                      <ul className="text-[11px] text-white font-semibold space-y-0.5">
                        {affectedSeatsOnShrink.map((s) => (
                          <li key={s.uid}>
                            • Seat {s.seatIndex + 1}: {s.displayName}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingShrinkPreset(null)}
                      className="flex-1 h-9 rounded-xl bg-[#191627] border border-white/15 text-xs font-bold text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={updatingSeatCount}
                      onClick={() => void confirmShrinkSeats()}
                      className="flex-1 h-9 rounded-xl bg-gradient-to-r from-rose-500 to-[#7C3AED] text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                    >
                      Confirm Adjustment
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MULTI_GUEST_STAGE_PRESETS.map((preset) => {
                    const active = room.maxSeats === preset.guestSeats;
                    return (
                      <button
                        key={preset.boxLabel}
                        type="button"
                        disabled={updatingSeatCount}
                        onClick={() =>
                          void handleSelectSeatPreset(preset.guestSeats)
                        }
                        className={`py-3 px-2 rounded-2xl border text-center cursor-pointer transition-colors duration-75 disabled:opacity-50 ${
                          active
                            ? 'bg-gradient-to-br from-[#7C3AED] to-[#9333EA] border-[#7C3AED] text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)]'
                            : 'bg-[#221E32] border-white/10 text-white hover:border-[#C084FC]/60'
                        }`}
                      >
                        <p className="text-sm font-extrabold">
                          {preset.boxLabel} Seats
                        </p>
                        <p
                          className={`text-[10px] ${
                            active ? 'text-white/85' : 'text-[#9B95B0]'
                          }`}
                        >
                          {preset.sublabel}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SUB-PANEL: MULTI-GUEST LIVE INFO */}
          {tab === 'multi_guest' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#2B1B4D] border border-[#7C3AED]/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D8B4FE]">
                    <Crown size={14} />
                    <span>
                      {room.roomType === 'voice'
                        ? 'Voice Room LIVE Stage'
                        : 'Multi-Guest LIVE Stage'}
                    </span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#7C3AED] text-[10px] font-bold text-white">
                    {room.accessMode === 'private' ? 'Private Room' : 'Public Room'}
                  </span>
                </div>
                <p className="text-xs text-[#E2DFF0] leading-relaxed">
                  {isCameraCapable
                    ? `Dedicated permanent Host video/audio tile paired with ${room.maxSeats} interactive Guest slots (${seats.length} occupied, ${openSlotCount} open).`
                    : `Dedicated Host voice stage paired with ${room.maxSeats} interactive Voice Guest slots (${seats.length} occupied, ${openSlotCount} open).`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setTab('guests')}
                  className="h-10 rounded-xl bg-[#221E32] border border-white/10 text-[#D8B4FE] font-bold cursor-pointer"
                >
                  Manage Guests ({seats.length}/{room.maxSeats})
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => setTab('seats')}
                    className="h-10 rounded-xl bg-[#7C3AED] text-white font-bold cursor-pointer"
                  >
                    Adjust Slots ({room.maxSeats})
                  </button>
                )}
              </div>
            </div>
          )}

          {/* SUB-PANEL: SETTINGS (HOST SETTINGS + MUSIC + AUDIO FIX) */}
          {tab === 'settings' && (
            <div className="space-y-3.5">
              {audioPlaybackBlocked && (
                <button
                  type="button"
                  onClick={onEnableAudioPlayback}
                  className="w-full h-10 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Volume2 size={14} />
                  <span>Tap to Unblock Room Audio Playback</span>
                </button>
              )}

              {isHost && (
                <div className="rounded-2xl bg-[#221E32] border border-white/10 p-3 space-y-2.5">
                  <p className="text-[11px] font-extrabold text-[#D8B4FE]">
                    Live Broadcast Settings
                  </p>
                  <input
                    {...NO_AUTOFILL_TEXT_INPUT_PROPS}
                    name="hiraya_live_room_title"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    maxLength={100}
                    placeholder="Live Room Title"
                    className="w-full h-9 px-3 rounded-xl bg-[#191627] border border-white/15 text-xs text-white placeholder-[#6F6887] focus:outline-none focus:border-[#C084FC]"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value)}
                      className="h-9 px-2.5 rounded-xl bg-[#191627] border border-white/15 text-xs text-white [color-scheme:dark] focus:outline-none focus:border-[#C084FC]"
                    >
                      {LIVE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#191627] border border-white/15">
                      <button
                        type="button"
                        onClick={() => setDraftAccessMode('public')}
                        className={`rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          draftAccessMode === 'public'
                            ? 'bg-emerald-600 text-white'
                            : 'text-[#9B95B0]'
                        }`}
                      >
                        <Globe size={10} />
                        <span>Public</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftAccessMode('private')}
                        className={`rounded-lg text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          draftAccessMode === 'private'
                            ? 'bg-[#7C3AED] text-white'
                            : 'text-[#9B95B0]'
                        }`}
                      >
                        <Lock size={10} />
                        <span>Private</span>
                      </button>
                    </div>
                  </div>

                  {settingsMsg && (
                    <p className="text-[11px] font-semibold text-emerald-400">
                      {settingsMsg}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => void handleSaveRoomSettings()}
                    className="w-full h-9 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                  >
                    {savingSettings ? 'Saving...' : 'Save Room Settings'}
                  </button>
                </div>
              )}

              {/* Ambient Room Music */}
              <div className="rounded-2xl bg-[#221E32] border border-white/10 p-3 space-y-2">
                <p className="text-[11px] font-extrabold text-[#D8B4FE] flex items-center gap-1.5">
                  <Music size={12} />
                  <span>Ambient Background Music</span>
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {LIVE_AMBIENT_TRACKS.map((tr) => {
                    const playing = activeMusicId === tr.id;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => onToggleAmbientTrack(tr.id)}
                        className={`py-2 px-2 rounded-xl text-[10.5px] font-bold border cursor-pointer ${
                          playing
                            ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                            : 'bg-[#191627] border-white/10 text-white hover:border-[#C084FC]/60'
                        }`}
                      >
                        {playing ? '❚❚ ' : '▶ '}
                        {tr.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onMinimize();
                }}
                className="w-full h-9 rounded-xl bg-[#221E32] hover:bg-[#2C2740] border border-white/10 text-xs font-bold text-[#D8B4FE] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Minimize2 size={13} />
                <span>Minimize to Floating Mini-Player</span>
              </button>
            </div>
          )}

          {/* SUB-PANEL: LIVE INFORMATION */}
          {tab === 'live_info' && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-2xl bg-[#221E32] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#9B95B0]">Stream Title</span>
                  <span className="font-bold text-white truncate max-w-[60%]">
                    {room.title}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9B95B0]">Host</span>
                  <span className="font-bold text-[#D8B4FE]">
                    {room.hostName}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9B95B0]">Category</span>
                  <span className="font-semibold text-white">
                    {room.category || 'Just Chatting'}
                  </span>
                </div>
                {room.activeEventTitle && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#9B95B0]">Event</span>
                    <span className="font-semibold text-[#D8B4FE]">
                      {room.activeEventTitle}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#9B95B0]">Access Mode</span>
                  <span className="font-bold text-emerald-400">
                    {room.accessMode === 'private' ? 'Private (Host Approval)' : 'Public (Instant Join)'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9B95B0]">Capacity</span>
                  <span className="font-bold text-white">
                    1 Host + {room.maxSeats} Guests
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9B95B0]">Active Viewers / Hearts</span>
                  <span className="font-bold text-white tabular-nums">
                    {viewerCount} · {heartCount} ❤️
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="w-full h-10 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLink ? 'Invite Link Copied!' : 'Copy / Share Live Link'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
