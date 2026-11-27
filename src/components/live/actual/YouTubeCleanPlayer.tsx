import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Minimize2, Pause, Play, RotateCcw, RotateCw, Search, Volume2, VolumeX } from 'lucide-react';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { target: YTPlayerInstance; data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousCallback === 'function') {
        try {
          previousCallback();
        } catch {
          // Ignore prior callback errors
        }
      }
      if (window.YT?.Player) {
        resolve(window.YT);
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }

    const pollId = window.setInterval(() => {
      if (window.YT?.Player) {
        window.clearInterval(pollId);
        resolve(window.YT);
      }
    }, 100);

    window.setTimeout(() => {
      if (!window.YT?.Player) {
        window.clearInterval(pollId);
        ytApiPromise = null;
        reject(new Error('YouTube IFrame API timed out'));
      }
    }, 15000);
  });

  return ytApiPromise;
}

function computeSyncedTargetSec(
  isPlaying: boolean,
  positionSec: number | undefined,
  updatedAtMs: number | undefined,
  startedAtMs: number | undefined
): number {
  const basePos =
    typeof positionSec === 'number' && Number.isFinite(positionSec)
      ? Math.max(0, positionSec)
      : null;
  if (isPlaying) {
    if (basePos !== null && typeof updatedAtMs === 'number' && updatedAtMs > 0) {
      return Math.max(0, basePos + Math.max(0, (Date.now() - updatedAtMs) / 1000));
    }
    if (typeof startedAtMs === 'number' && startedAtMs > 1_000_000_000_000) {
      return Math.max(0, (Date.now() - startedAtMs) / 1000);
    }
    return basePos ?? 0;
  }
  if (basePos !== null) return basePos;
  if (typeof startedAtMs === 'number' && startedAtMs > 0 && startedAtMs < 1_000_000_000_000) {
    return startedAtMs / 1000;
  }
  return 0;
}

interface YouTubeCleanPlayerProps {
  videoId: string;
  title?: string;
  canControl?: boolean;
  canPlaybackControl?: boolean;
  syncedIsPlaying?: boolean;
  syncedPositionSec?: number;
  syncedUpdatedAtMs?: number;
  syncedStartedAtMs?: number;
  onHostPlaybackChange?: (next: { isPlaying: boolean; positionSec: number }) => void;
  onPlaybackProgress?: (snap: { isPlaying: boolean; positionSec: number }) => void;
  onOpenSearch?: () => void;
  onClose?: () => void;
}

export const YouTubeCleanPlayer = memo(function YouTubeCleanPlayer({
  videoId,
  title,
  canControl = false,
  canPlaybackControl = false,
  syncedIsPlaying = true,
  syncedPositionSec,
  syncedUpdatedAtMs,
  syncedStartedAtMs,
  onHostPlaybackChange,
  onPlaybackProgress,
  onOpenSearch,
  onClose,
}: YouTubeCleanPlayerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const isSeekingRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const seekCommitTimerRef = useRef<number | null>(null);
  const autoplayAttemptAtRef = useRef<number>(0);
  const autoplayMutedRetriedRef = useRef<boolean>(false);
  const userMutedRef = useRef<boolean>(false);
  const autoplayBlockedMuteRef = useRef<boolean>(false);

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(() => syncedIsPlaying);
  const [isEnded, setIsEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(() =>
    computeSyncedTargetSec(
      syncedIsPlaying,
      syncedPositionSec,
      syncedUpdatedAtMs,
      syncedStartedAtMs
    )
  );
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(85);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlockedNotice, setAutoplayBlockedNotice] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const volumeRef = useRef(volume);
  const isMutedRef = useRef(isMuted);
  const titleRef = useRef(title);
  const syncRef = useRef({
    isPlaying: syncedIsPlaying,
    positionSec: syncedPositionSec,
    updatedAtMs: syncedUpdatedAtMs,
    startedAtMs: syncedStartedAtMs,
    canPlaybackControl,
  });
  const onHostPlaybackChangeRef = useRef(onHostPlaybackChange);
  const onPlaybackProgressRef = useRef(onPlaybackProgress);

  volumeRef.current = volume;
  isMutedRef.current = isMuted;
  titleRef.current = title;
  syncRef.current = {
    isPlaying: syncedIsPlaying,
    positionSec: syncedPositionSec,
    updatedAtMs: syncedUpdatedAtMs,
    startedAtMs: syncedStartedAtMs,
    canPlaybackControl,
  };
  onHostPlaybackChangeRef.current = onHostPlaybackChange;
  onPlaybackProgressRef.current = onPlaybackProgress;

  const scheduleAutoHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    hideTimerRef.current = window.setTimeout(() => {
      if (!isSeekingRef.current) {
        setControlsVisible(false);
      }
    }, 4500);
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    scheduleAutoHide();
  }, [scheduleAutoHide]);

  useEffect(() => {
    revealControls();
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [videoId, revealControls]);

  useEffect(() => {
    let cancelled = false;
    const container = hostRef.current;
    if (!container) return;

    const initialSync = syncRef.current;
    const initialTargetSec = computeSyncedTargetSec(
      initialSync.isPlaying,
      initialSync.positionSec,
      initialSync.updatedAtMs,
      initialSync.startedAtMs
    );

    setIsReady(false);
    setIsPlaying(initialSync.isPlaying);
    setIsEnded(false);
    setCurrentTime(initialTargetSec);
    setDuration(0);
    setAutoplayBlockedNotice(false);
    autoplayBlockedMuteRef.current = false;
    autoplayAttemptAtRef.current = initialSync.isPlaying ? Date.now() : 0;
    autoplayMutedRetriedRef.current = false;

    const mountNode = document.createElement('div');
    mountNode.className = 'w-full h-full';
    container.innerHTML = '';
    container.appendChild(mountNode);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled) return;
        const mountSync = syncRef.current;
        const mountTargetSec = computeSyncedTargetSec(
          mountSync.isPlaying,
          mountSync.positionSec,
          mountSync.updatedAtMs,
          mountSync.startedAtMs
        );
        const startWholeSec = Math.max(0, Math.floor(mountTargetSec));

        const player = new YT.Player(mountNode, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: mountSync.isPlaying ? 1 : 0,
            mute: userMutedRef.current ? 1 : 0,
            ...(startWholeSec >= 1 ? { start: startWholeSec } : {}),
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) {
                try {
                  event.target.destroy();
                } catch {
                  // Ignore cleanup error
                }
                return;
              }
              playerRef.current = event.target;
              const iframe = container.querySelector('iframe');
              if (iframe) {
                iframe.className = 'w-full h-full border-0 pointer-events-none';
                iframe.setAttribute('tabindex', '-1');
                if (titleRef.current) {
                  iframe.setAttribute('aria-label', titleRef.current);
                }
              }
              try {
                const targetVol = volumeRef.current > 0 ? volumeRef.current : 85;
                event.target.setVolume(targetVol);
                if (userMutedRef.current) {
                  event.target.mute();
                } else {
                  event.target.unMute();
                  setIsMuted(false);
                  autoplayBlockedMuteRef.current = false;
                  setAutoplayBlockedNotice(false);
                }
                const d = event.target.getDuration();
                const hasDuration = Number.isFinite(d) && d > 0;
                if (hasDuration) setDuration(d);

                const latestSync = syncRef.current;
                const rawTarget = computeSyncedTargetSec(
                  latestSync.isPlaying,
                  latestSync.positionSec,
                  latestSync.updatedAtMs,
                  latestSync.startedAtMs
                );
                const clampedTarget = hasDuration
                  ? Math.min(rawTarget, Math.max(0, d - 0.35))
                  : rawTarget;

                if (clampedTarget > 0.6) {
                  event.target.seekTo(clampedTarget, true);
                  setCurrentTime(clampedTarget);
                }
                if (latestSync.isPlaying) {
                  autoplayAttemptAtRef.current = Date.now();
                  autoplayMutedRetriedRef.current = false;
                  event.target.playVideo();
                  setIsPlaying(true);
                } else {
                  autoplayAttemptAtRef.current = 0;
                  event.target.pauseVideo();
                  setIsPlaying(false);
                }
              } catch {
                // Ignore readiness read errors
              }
              setIsReady(true);
              revealControls();
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              if (state === 1) {
                setIsPlaying(true);
                setIsEnded(false);
                autoplayAttemptAtRef.current = 0;
              } else if (state === 0) {
                setIsPlaying(false);
                setIsEnded(true);
                autoplayAttemptAtRef.current = 0;
              } else if (state === 2) {
                setIsPlaying(false);
              } else if (state === -1 || state === 5) {
                if (!syncRef.current.isPlaying) {
                  setIsPlaying(false);
                }
              }
              try {
                const d = event.target.getDuration();
                if (Number.isFinite(d) && d > 0) setDuration(d);
              } catch {
                // Ignore
              }
            },
          },
        });
        playerRef.current = player;
      })
      .catch(() => {
        // Ignore script load error cleanly
      });

    return () => {
      cancelled = true;
      if (seekCommitTimerRef.current !== null) {
        window.clearTimeout(seekCommitTimerRef.current);
        seekCommitTimerRef.current = null;
      }
      const activePlayer = playerRef.current;
      playerRef.current = null;
      if (activePlayer) {
        try {
          activePlayer.destroy();
        } catch {
          // Ignore destroy errors
        }
      }
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [videoId, revealControls]);

  useEffect(() => {
    if (!isReady || canPlaybackControl) return;
    const player = playerRef.current;
    if (!player) return;

    try {
      const d = player.getDuration();
      const hasDuration = Number.isFinite(d) && d > 0;
      const rawTarget = computeSyncedTargetSec(
        syncedIsPlaying,
        syncedPositionSec,
        syncedUpdatedAtMs,
        syncedStartedAtMs
      );
      const targetSec = hasDuration
        ? Math.min(rawTarget, Math.max(0, d - 0.35))
        : rawTarget;

      const currentPlayerSec = player.getCurrentTime();
      const drift = Number.isFinite(currentPlayerSec)
        ? Math.abs(currentPlayerSec - targetSec)
        : 999;

      if (drift > (syncedIsPlaying ? 1.2 : 0.5)) {
        player.seekTo(targetSec, true);
        setCurrentTime(targetSec);
      }

      if (syncedIsPlaying) {
        autoplayAttemptAtRef.current = Date.now();
        autoplayMutedRetriedRef.current = false;
        player.playVideo();
        setIsPlaying(true);
        setIsEnded(false);
      } else {
        autoplayAttemptAtRef.current = 0;
        player.pauseVideo();
        setIsPlaying(false);
      }
    } catch {
      // Ignore sync errors while player initializes
    }
  }, [
    isReady,
    canPlaybackControl,
    syncedIsPlaying,
    syncedPositionSec,
    syncedUpdatedAtMs,
    syncedStartedAtMs,
  ]);

  useEffect(() => {
    if (!isReady) return;
    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (!player || isSeekingRef.current) return;
      try {
        const nextTime = player.getCurrentTime();
        const nextDuration = player.getDuration();
        const hasDuration = Number.isFinite(nextDuration) && nextDuration > 0;
        if (Number.isFinite(nextTime) && nextTime >= 0) {
          setCurrentTime(nextTime);
        }
        if (hasDuration) {
          setDuration(nextDuration);
        }
        const state = player.getPlayerState();
        const latestSync = syncRef.current;

        if (!latestSync.canPlaybackControl) {
          const rawTarget = computeSyncedTargetSec(
            latestSync.isPlaying,
            latestSync.positionSec,
            latestSync.updatedAtMs,
            latestSync.startedAtMs
          );
          const targetSec = hasDuration
            ? Math.min(rawTarget, Math.max(0, nextDuration - 0.35))
            : rawTarget;

          if (latestSync.isPlaying) {
              if (state === 1) {
                setIsPlaying(true);
                setIsEnded(false);
                autoplayAttemptAtRef.current = 0;
                if (!userMutedRef.current && !autoplayBlockedMuteRef.current) {
                  try {
                    if (player.isMuted()) {
                      player.unMute();
                      player.setVolume(volumeRef.current > 0 ? volumeRef.current : 85);
                      setIsMuted(false);
                    }
                  } catch {
                    // Ignore unmute check error
                  }
                }
                if (Number.isFinite(nextTime) && Math.abs(nextTime - targetSec) > 2.2) {
                  player.seekTo(targetSec, true);
                  setCurrentTime(targetSec);
                }
              } else {
                if (state === 2 || state === 5) {
                  player.playVideo();
                }
                if (
                  autoplayAttemptAtRef.current > 0 &&
                  !autoplayMutedRetriedRef.current &&
                  !userMutedRef.current &&
                  (state === -1 || state === 2 || state === 5) &&
                  Date.now() - autoplayAttemptAtRef.current > 2000
                ) {
                  autoplayMutedRetriedRef.current = true;
                  autoplayBlockedMuteRef.current = true;
                  player.mute();
                  setIsMuted(true);
                  setAutoplayBlockedNotice(true);
                  player.seekTo(targetSec, true);
                  player.playVideo();
                }
              }
            } else {
              if (state === 1) {
                player.pauseVideo();
              }
              setIsPlaying(false);
              if (Number.isFinite(nextTime) && Math.abs(nextTime - targetSec) > 0.8) {
                player.seekTo(targetSec, true);
                setCurrentTime(targetSec);
              }
            }
          } else {
            if (state === 1) {
              setIsPlaying(true);
              setIsEnded(false);
            } else if (state === 2 || state === 0) {
              setIsPlaying(false);
            }
          }

          onPlaybackProgressRef.current?.({
            isPlaying: state === 1,
            positionSec: Number.isFinite(nextTime) && nextTime >= 0 ? nextTime : 0,
          });
        } catch {
          // Ignore polling errors while player swaps
        }
      }, 250);

    return () => window.clearInterval(timer);
  }, [isReady]);

  useEffect(() => {
    if (!autoplayBlockedNotice) return;
    const restoreAudioOnGesture = () => {
      const player = playerRef.current;
      if (!player || userMutedRef.current) return;
      try {
        const targetVol = volumeRef.current > 0 ? volumeRef.current : 85;
        player.unMute();
        player.setVolume(targetVol);
        autoplayBlockedMuteRef.current = false;
        setIsMuted(false);
        setAutoplayBlockedNotice(false);
      } catch {
        // Ignore gesture unmute error
      }
    };
    window.addEventListener('pointerdown', restoreAudioOnGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('touchstart', restoreAudioOnGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', restoreAudioOnGesture, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener('pointerdown', restoreAudioOnGesture, {
        capture: true,
      });
      window.removeEventListener('touchstart', restoreAudioOnGesture, {
        capture: true,
      });
      window.removeEventListener('keydown', restoreAudioOnGesture, {
        capture: true,
      });
    };
  }, [autoplayBlockedNotice]);

  const handleTogglePlay = useCallback(() => {
    if (!canPlaybackControl) return;
    revealControls();
    const player = playerRef.current;
    if (!player) return;
    try {
      let livePos = currentTime;
      try {
        const readTime = player.getCurrentTime();
        if (Number.isFinite(readTime) && readTime >= 0) {
          livePos = readTime;
        }
      } catch {
        // Ignore read failure
      }

      if (isPlaying) {
        setIsPlaying(false);
        player.pauseVideo();
        onPlaybackProgressRef.current?.({ isPlaying: false, positionSec: livePos });
        onHostPlaybackChangeRef.current?.({ isPlaying: false, positionSec: livePos });
      } else {
        let nextPos = livePos;
        if (isEnded) {
          player.seekTo(0, true);
          nextPos = 0;
          setCurrentTime(0);
          setIsEnded(false);
        }
        player.playVideo();
        setIsPlaying(true);
        onPlaybackProgressRef.current?.({ isPlaying: true, positionSec: nextPos });
        onHostPlaybackChangeRef.current?.({ isPlaying: true, positionSec: nextPos });
      }
    } catch {
      // Ignore play/pause errors
    }
  }, [canPlaybackControl, currentTime, isEnded, isPlaying, revealControls]);

  const handleSurfaceTap = useCallback(() => {
    if (!controlsVisible) {
      revealControls();
      return;
    }
    setControlsVisible(false);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, [controlsVisible, revealControls]);

  const flushHostSeekCommit = useCallback(
    (targetSeconds: number) => {
      if (!canPlaybackControl) return;
      if (seekCommitTimerRef.current !== null) {
        window.clearTimeout(seekCommitTimerRef.current);
        seekCommitTimerRef.current = null;
      }
      onPlaybackProgressRef.current?.({
        isPlaying,
        positionSec: targetSeconds,
      });
      onHostPlaybackChangeRef.current?.({
        isPlaying,
        positionSec: targetSeconds,
      });
    },
    [canPlaybackControl, isPlaying]
  );

  const handleSkipBy = useCallback(
    (deltaSec: number) => {
      if (!canPlaybackControl) return;
      revealControls();
      const player = playerRef.current;
      let baseTime = currentTime;
      if (player) {
        try {
          const readTime = player.getCurrentTime();
          if (Number.isFinite(readTime) && readTime >= 0) {
            baseTime = readTime;
          }
        } catch {
          // Ignore read failure
        }
      }
      const maxTime = duration > 0 ? duration : Math.max(0, baseTime + Math.max(0, deltaSec));
      const nextSeconds = Math.max(0, Math.min(maxTime, baseTime + deltaSec));
      isSeekingRef.current = true;
      setCurrentTime(nextSeconds);
      if (isEnded && nextSeconds < maxTime) {
        setIsEnded(false);
      }
      if (player) {
        try {
          player.seekTo(nextSeconds, true);
        } catch {
          // Ignore seek errors
        }
      }
      if (seekCommitTimerRef.current !== null) {
        window.clearTimeout(seekCommitTimerRef.current);
      }
      seekCommitTimerRef.current = window.setTimeout(() => {
        seekCommitTimerRef.current = null;
        isSeekingRef.current = false;
        scheduleAutoHide();
        onPlaybackProgressRef.current?.({
          isPlaying,
          positionSec: nextSeconds,
        });
        onHostPlaybackChangeRef.current?.({
          isPlaying,
          positionSec: nextSeconds,
        });
      }, 120);
    },
    [canPlaybackControl, currentTime, duration, isEnded, isPlaying, revealControls, scheduleAutoHide]
  );

  const handleSeekChange = useCallback(
    (nextSeconds: number) => {
      if (!canPlaybackControl) return;
      isSeekingRef.current = true;
      setControlsVisible(true);
      setCurrentTime(nextSeconds);
      const player = playerRef.current;
      if (player) {
        try {
          player.seekTo(nextSeconds, true);
        } catch {
          // Ignore seek errors
        }
      }
      if (seekCommitTimerRef.current !== null) {
        window.clearTimeout(seekCommitTimerRef.current);
      }
      seekCommitTimerRef.current = window.setTimeout(() => {
        seekCommitTimerRef.current = null;
        isSeekingRef.current = false;
        scheduleAutoHide();
        onPlaybackProgressRef.current?.({
          isPlaying,
          positionSec: nextSeconds,
        });
        onHostPlaybackChangeRef.current?.({
          isPlaying,
          positionSec: nextSeconds,
        });
      }, 180);
    },
    [canPlaybackControl, isPlaying, scheduleAutoHide]
  );

  const handleToggleMute = useCallback(() => {
    revealControls();
    const player = playerRef.current;
    const nextMuted = !isMuted;
    userMutedRef.current = nextMuted;
    autoplayBlockedMuteRef.current = false;
    setAutoplayBlockedNotice(false);
    setIsMuted(nextMuted);
    if (!player) return;
    try {
      if (nextMuted) {
        player.mute();
      } else {
        player.unMute();
        const targetVol = volume > 0 ? volume : 60;
        if (volume <= 0) setVolume(60);
        player.setVolume(targetVol);
      }
    } catch {
      // Ignore mute errors
    }
  }, [isMuted, revealControls, volume]);

  const handleVolumeChange = useCallback(
    (nextVolume: number) => {
      revealControls();
      const clamped = Math.max(0, Math.min(100, nextVolume));
      setVolume(clamped);
      const mutedNow = clamped === 0;
      userMutedRef.current = mutedNow;
      autoplayBlockedMuteRef.current = false;
      setAutoplayBlockedNotice(false);
      setIsMuted(mutedNow);
      const player = playerRef.current;
      if (!player) return;
      try {
        player.setVolume(clamped);
        if (mutedNow) {
          player.mute();
        } else {
          player.unMute();
        }
      } catch {
        // Ignore volume errors
      }
    },
    [revealControls]
  );

  const [posterUrl, setPosterUrl] = useState(
    () => `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/maxresdefault.jpg`
  );

  useEffect(() => {
    setPosterUrl(
      `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/maxresdefault.jpg`
    );
  }, [videoId]);

  const safeDuration = duration > 0 ? duration : 100;
  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const effectiveVolume = isMuted ? 0 : volume;

  return (
    <div
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse') {
          revealControls();
        }
      }}
      className="relative w-full h-full bg-black overflow-hidden select-none flex items-center justify-center"
    >
      {/* Isolated cover-fit 16:9 stage with vertical letterbox overscan (-90px / +180px) */}
      <div
        style={{ containerType: 'size' }}
        className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center"
      >
        <div
          style={{
            width: 'max(100cqw, calc(100cqh * 16 / 9))',
            height: 'max(100cqh, calc(100cqw * 9 / 16))',
          }}
          className="relative overflow-hidden bg-black shrink-0"
        >
          <div
            ref={hostRef}
            style={{ height: 'calc(100% + 180px)', top: '-90px' }}
            className="absolute inset-x-0 w-full pointer-events-none"
          />
        </div>
      </div>

      {/* Opaque 16:9 poster cover when paused/unstarted/ended */}
      {!isPlaying && (
        <div className="pointer-events-none absolute inset-0 z-[5] bg-black">
          <img
            src={posterUrl}
            onLoad={(e) => {
              if (e.currentTarget.naturalWidth <= 120) {
                const fallback = `https://i.ytimg.com/vi/${encodeURIComponent(
                  videoId
                )}/mqdefault.jpg`;
                if (posterUrl !== fallback) {
                  setPosterUrl(fallback);
                }
              }
            }}
            onError={() => {
              const fallback = `https://i.ytimg.com/vi/${encodeURIComponent(
                videoId
              )}/mqdefault.jpg`;
              if (posterUrl !== fallback) {
                setPosterUrl(fallback);
              }
            }}
            alt=""
            className="w-full h-full object-cover object-center brightness-[0.75]"
          />
        </div>
      )}

      {/* Tap surface to show/hide controls */}
      <button
        type="button"
        onClick={handleSurfaceTap}
        aria-label={controlsVisible ? 'Hide video controls' : 'Show video controls'}
        className="absolute inset-0 z-10 w-full h-full bg-transparent cursor-pointer focus:outline-none"
      />

      {/* Small compact video title at top-left */}
      {title && (
        <div className="pointer-events-none absolute top-0 inset-x-0 z-20 px-2.5 pt-2 pb-4 bg-gradient-to-b from-black/55 to-transparent flex items-center">
          <p className="max-w-[76%] text-[10.5px] font-semibold text-white/95 truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            {title}
          </p>
        </div>
      )}

      {/* Center circular Skip Backward / Play-Pause / Skip Forward icons (Host only) */}
      {canPlaybackControl && (
        <div
          className={`pointer-events-none absolute inset-0 z-[15] flex items-center justify-center gap-4 transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSkipBy(-10);
            }}
            aria-label="Skip backward 10 seconds"
            title="-10s"
            className={`relative flex items-center justify-center w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/25 text-white shadow-[0_4px_14px_rgba(0,0,0,0.6)] cursor-pointer ${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <RotateCcw size={15} />
            <span className="absolute text-[7px] font-extrabold leading-none mt-0.5">10</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleTogglePlay();
            }}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className={`flex items-center justify-center w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/30 text-white shadow-[0_4px_16px_rgba(0,0,0,0.6)] cursor-pointer ${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            {isPlaying ? (
              <Pause size={18} className="fill-white" />
            ) : (
              <Play size={18} className="fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSkipBy(10);
            }}
            aria-label="Skip forward 10 seconds"
            title="+10s"
            className={`relative flex items-center justify-center w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/25 text-white shadow-[0_4px_14px_rgba(0,0,0,0.6)] cursor-pointer ${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <RotateCw size={15} />
            <span className="absolute text-[7px] font-extrabold leading-none mt-0.5">10</span>
          </button>
        </div>
      )}

      {/* Top-right Search & Close YT circular icons */}
      {canControl && (onOpenSearch || onClose) && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            revealControls();
          }}
          className={`absolute top-2 right-2 z-30 flex items-center gap-1.5 transition-opacity duration-200 ${
            controlsVisible
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          {onOpenSearch && (
            <button
              type="button"
              onClick={() => {
                revealControls();
                onOpenSearch();
              }}
              aria-label="Search video"
              title="Search"
              className="w-7 h-7 rounded-full bg-black/60 hover:bg-black/85 border border-white/25 text-white hover:text-[#F4D06F] shadow-[0_2px_8px_rgba(0,0,0,0.65)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Search size={13} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={() => {
                onClose();
              }}
              aria-label="Close video"
              title="Close video"
              className="w-7 h-7 rounded-full bg-black/60 hover:bg-black/85 border border-white/25 text-[#F4D06F] hover:text-white shadow-[0_2px_8px_rgba(0,0,0,0.65)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Minimize2 size={13} />
            </button>
          )}
        </div>
      )}

      {/* Clean Bottom Controls (no heavy box background): Progress, Host Play/Pause, Volume */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          revealControls();
        }}
        onPointerDown={() => revealControls()}
        className={`absolute inset-x-2.5 bottom-1.5 z-20 flex flex-col gap-1 transition-opacity duration-200 ${
          controlsVisible
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Video Progress Bar (interactive for Host only, read-only for Viewers/Guests) */}
        <div className="relative w-full h-3 flex items-center">
          <div className="w-full h-1 rounded-full bg-white/35 overflow-hidden drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            <div
              className="h-full bg-gradient-to-r from-[#EC4899] to-[#F4D06F]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {canPlaybackControl && (
            <input
              type="range"
              min={0}
              max={safeDuration}
              step={0.5}
              value={Math.min(currentTime, safeDuration)}
              onChange={(e) => handleSeekChange(Number(e.target.value))}
              onPointerUp={(e) => {
                isSeekingRef.current = false;
                flushHostSeekCommit(Number(e.currentTarget.value));
              }}
              aria-label="Video progress"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          )}
        </div>

        {/* Play/Pause (Host only) & Volume Controls (Everyone) */}
        <div
          className={`flex items-center gap-2 ${
            canPlaybackControl ? 'justify-between' : 'justify-end'
          }`}
        >
          {canPlaybackControl && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleSkipBy(-10)}
                aria-label="Skip backward 10 seconds"
                title="-10s"
                className="w-6 h-6 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <RotateCcw size={10.5} />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-6 h-6 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                {isPlaying ? (
                  <Pause size={11} className="fill-white" />
                ) : (
                  <Play size={11} className="fill-white ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleSkipBy(10)}
                aria-label="Skip forward 10 seconds"
                title="+10s"
                className="w-6 h-6 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <RotateCw size={10.5} />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={effectiveVolume === 0 ? 'Unmute' : 'Mute'}
              className="w-6 h-6 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              {effectiveVolume === 0 ? <VolumeX size={11} /> : <Volume2 size={11} />}
            </button>
            <div className="relative w-14 h-3 flex items-center">
              <div className="w-full h-1 rounded-full bg-white/35 overflow-hidden drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                <div
                  className="h-full bg-[#F4D06F]"
                  style={{ width: `${effectiveVolume}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={effectiveVolume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Volume"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
