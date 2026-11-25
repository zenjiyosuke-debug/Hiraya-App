import { useCallback, useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { hasActiveVideoUpload } from '../services/storageService';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const DISMISS_KEY = 'tno_pwa_install_dismissed_at';
const DISMISS_COOLDOWN_MS = 1000 * 60 * 60 * 24 * 3; // 3 days

function detectIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(detectStandalone);
  const [isIOS] = useState(detectIOS);
  const [showPromptModal, setShowPromptModal] = useState(false);

  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      try {
        const dismissedRaw = window.localStorage.getItem(DISMISS_KEY);
        const dismissedAt = dismissedRaw ? Number(dismissedRaw) : 0;
        if (!dismissedAt || Date.now() - dismissedAt > DISMISS_COOLDOWN_MS) {
          setShowPromptModal(true);
        }
      } catch {
        setShowPromptModal(true);
      }
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowPromptModal(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // Offer gentle iOS install guidance once after engagement when not installed
  useEffect(() => {
    if (!isIOS || isInstalled) return;
    try {
      const dismissedRaw = window.localStorage.getItem(DISMISS_KEY);
      const dismissedAt = dismissedRaw ? Number(dismissedRaw) : 0;
      if (dismissedAt && Date.now() - dismissedAt <= DISMISS_COOLDOWN_MS) {
        return;
      }
    } catch {
      // Ignore storage failures
    }
    const timer = window.setTimeout(() => {
      setShowPromptModal(true);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [isIOS, isInstalled]);

  const dismissPrompt = useCallback(() => {
    setShowPromptModal(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'ios' | 'unavailable'> => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      setShowPromptModal(false);
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      return outcome;
    }
    if (isIOS) {
      setShowPromptModal(true);
      return 'ios';
    }
    return 'unavailable';
  }, [deferredPrompt, isIOS]);

  return {
    canInstallNatively: Boolean(deferredPrompt),
    isIOS,
    isInstalled,
    showPromptModal,
    setShowPromptModal,
    dismissPrompt,
    triggerInstall,
  };
}

const LAST_RELOADED_BUILD_KEY = 'tno_last_reloaded_build';

export function usePWAUpdate() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const [isUpdating, setIsUpdating] = useState(false);
  const hadControllerRef = useRef(
    typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller)
  );

  const performAutoReload = useCallback((targetBuildId?: string) => {
    if (reloadingRef.current) return;

    if (targetBuildId) {
      try {
        if (
          window.sessionStorage.getItem(LAST_RELOADED_BUILD_KEY) ===
          targetBuildId
        ) {
          return;
        }
        window.sessionStorage.setItem(LAST_RELOADED_BUILD_KEY, targetBuildId);
      } catch {
        // Ignore sessionStorage restrictions
      }
    }

    const executeReload = () => {
      if (reloadingRef.current) return;
      if (hasActiveVideoUpload()) {
        window.setTimeout(executeReload, 2000);
        return;
      }
      reloadingRef.current = true;
      setIsUpdating(true);
      window.setTimeout(() => {
        window.location.reload();
      }, 950);
    };

    executeReload();
  }, []);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;
      // Check immediately upon registration
      registration.update().catch(() => {});
    },
  });

  const checkForUpdates = useCallback(async () => {
    const now = Date.now();
    if (now - lastCheckAtRef.current < 15000) return;
    lastCheckAtRef.current = now;

    if (registrationRef.current) {
      registrationRef.current.update().catch(() => {});
    }

    // Check published /version.json in production to catch website & iOS PWA republishes immediately
    if (import.meta.env.PROD && typeof __TNO_BUILD_ID__ === 'string') {
      try {
        const res = await fetch(`/version.json?t=${now}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as { buildId?: string };
          if (data.buildId && data.buildId !== __TNO_BUILD_ID__) {
            setIsUpdating(true);
            if (registrationRef.current) {
              await registrationRef.current.update().catch(() => {});
            }
            performAutoReload(data.buildId);
          }
        }
      } catch {
        // Ignore offline/network failures
      }
    }
  }, [performAutoReload]);

  // Listen for new Service Worker taking control & auto-reload cleanly
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    const onControllerChange = () => {
      if (!hadControllerRef.current) {
        hadControllerRef.current = true;
        return;
      }
      setIsUpdating(true);
      performAutoReload();
    };
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      onControllerChange
    );
    return () => {
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        onControllerChange
      );
    };
  }, [performAutoReload]);

  // If a waiting SW ever triggers needRefresh, activate & reload automatically unless mid-upload
  useEffect(() => {
    if (!needRefresh) return;
    let active = true;
    const applyWhenIdle = () => {
      if (!active) return;
      if (hasActiveVideoUpload()) {
        window.setTimeout(applyWhenIdle, 2000);
        return;
      }
      setIsUpdating(true);
      window.setTimeout(() => {
        if (!active) return;
        updateServiceWorker(true).catch(() => performAutoReload());
      }, 650);
    };
    const timer = window.setTimeout(applyWhenIdle, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [needRefresh, updateServiceWorker, performAutoReload]);

  // Poll on foreground/focus/online + every 60 seconds
  useEffect(() => {
    const onForeground = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates();
      }
    };
    const onOnline = () => checkForUpdates();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkForUpdates();
      }
    }, 60 * 1000);

    window.addEventListener('focus', onForeground);
    document.addEventListener('visibilitychange', onForeground);
    window.addEventListener('online', onOnline);

    // Initial check shortly after mount
    const bootTimer = window.setTimeout(checkForUpdates, 2500);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(bootTimer);
      window.removeEventListener('focus', onForeground);
      document.removeEventListener('visibilitychange', onForeground);
      window.removeEventListener('online', onOnline);
    };
  }, [checkForUpdates]);

  const applyUpdate = useCallback(() => {
    setIsUpdating(true);
    updateServiceWorker(true).catch(() => performAutoReload());
  }, [updateServiceWorker, performAutoReload]);

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false);
    setIsUpdating(false);
  }, [setNeedRefresh]);

  return { needRefresh, isUpdating, applyUpdate, dismissUpdate, checkForUpdates };
}
