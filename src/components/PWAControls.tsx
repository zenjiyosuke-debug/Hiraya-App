import { Download, RefreshCw, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { NeonCorners } from './NeonCorners';

export function OfflineIndicator({ isOnline }: { isOnline: boolean }) {
  if (isOnline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[#4C1D95] border-b border-[#F4D06F]/40 text-[#FFF7D6] text-xs font-semibold px-3 py-1.5 flex items-center justify-center gap-2"
    >
      <WifiOff size={13} className="text-[#F4D06F] shrink-0" aria-hidden="true" />
      <span>
        You are currently offline. Viewing cached HIRAYA content — live chat and rooms sync when reconnected.
      </span>
    </div>
  );
}

export function PWAUpdateBanner({
  visible,
  isUpdating = false,
  onUpdate,
  onDismiss,
}: {
  visible: boolean;
  isUpdating?: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}) {
  if (!visible && !isUpdating) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-md z-[100] tno-card-owner-glow p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
    >
      <NeonCorners tone="gold" />
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#180A36] border border-[#D4AF37]/60 flex items-center justify-center shrink-0">
            <RefreshCw size={16} className="text-[#F4D06F] animate-spin" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[#F4D06F] tracking-wide">
              Updating HIRAYA...
            </p>
            <p className="text-[11px] text-[#DDD3F3] truncate">
              {isUpdating
                ? 'Installing latest HIRAYA update — please wait.'
                : 'New HIRAYA version ready. Reload to apply.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onUpdate}
            className="tno-nav-active px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold text-white cursor-pointer"
          >
            Reload
          </button>
          {!isUpdating && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss update notification"
              className="p-2 min-w-[36px] min-h-[36px] rounded-full text-[#B9A9DA] hover:text-[#F4D06F] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PWAInstallModal({
  isOpen,
  canInstallNatively,
  isIOS,
  onInstall,
  onDismiss,
}: {
  isOpen: boolean;
  canInstallNatively: boolean;
  isIOS: boolean;
  onInstall: () => void;
  onDismiss: () => void;
}) {
  if (!isOpen) return null;
  if (!canInstallNatively && !isIOS) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
      className="fixed inset-0 z-50 bg-black/85 flex items-end sm:items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-md tno-card-owner-glow p-5 sm:p-6 space-y-4">
        <NeonCorners tone="gold" />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="HIRAYA App Icon"
              className="w-12 h-12 rounded-xl object-cover border border-[#F4D06F]/60 shadow-[0_0_16px_rgba(168,85,247,0.45)] shrink-0"
            />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C4B5FD]">
                Official HIRAYA Mobile App
              </p>
              <h2
                id="pwa-install-title"
                className="text-lg font-bold tno-gold-shimmer"
              >
                Install HIRAYA
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close install prompt"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-[#160931] border border-[#D4AF37]/30 text-[#C4B5FD] hover:text-[#F4D06F] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <p className="relative z-10 text-xs sm:text-sm text-[#DDD3F3] leading-relaxed">
          Install <strong className="text-[#F4D06F]">HIRAYA — Live · Connect · Shine</strong>{' '}
          on your home screen for instant launches, Live Streaming, 12-seat Voice &amp; Video rooms, and real-time messages.
        </p>

        {isIOS && !canInstallNatively ? (
          <div className="relative z-10 rounded-xl bg-[#120729] border border-[#D4AF37]/35 p-3.5 space-y-2 text-xs text-[#EFE5DC]">
            <p className="font-semibold text-[#F4D06F] flex items-center gap-1.5">
              <Smartphone size={14} aria-hidden="true" />
              <span>How to install on iPhone / iPad (Safari):</span>
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[#C4B5FD]">
              <li>
                Tap the{' '}
                <span className="inline-flex items-center gap-1 text-[#F4D06F] font-semibold">
                  Share <Share size={12} aria-hidden="true" />
                </span>{' '}
                button in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and select{' '}
                <strong className="text-[#F8F5FF]">Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong className="text-[#F4D06F]">Add</strong> in the top corner.
              </li>
            </ol>
          </div>
        ) : null}

        <div className="relative z-10 flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 min-h-[44px] rounded-full border border-[#3B1E6E] text-xs font-medium text-[#C4B5FD] hover:text-[#F8F5FF] cursor-pointer"
          >
            Maybe Later
          </button>

          {canInstallNatively ? (
            <button
              type="button"
              onClick={onInstall}
              className="tno-nav-active inline-flex items-center gap-1.5 px-5 py-2 min-h-[44px] rounded-full text-xs font-semibold text-white cursor-pointer"
            >
              <Download size={14} aria-hidden="true" />
              <span>Install HIRAYA</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="tno-btn-gold-outline px-5 py-2 min-h-[44px] rounded-full text-xs font-semibold text-[#F4D06F] cursor-pointer"
            >
              Got It
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
