import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Signal, Smartphone, Wifi, X } from 'lucide-react';

interface NetworkInformationLike {
  type?: string;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export type DetectedTransport = 'wifi' | 'cellular' | 'ethernet' | 'unknown';

export interface LiveNetworkSnapshot {
  online: boolean;
  transport: DetectedTransport;
  effectiveType: string;
  downlinkMbps: number | null;
  rttMs: number | null;
  bars: 0 | 1 | 2 | 3;
  statusLabel: 'Stable' | 'Fair' | 'Poor' | 'Connecting';
}

function readNavigatorConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  const nav = navigator as Navigator & {
    connection?: NetworkInformationLike;
    mozConnection?: NetworkInformationLike;
    webkitConnection?: NetworkInformationLike;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
}

export function useLiveNetworkSnapshot(
  signalQuality: 'stable' | 'weak',
  isConnecting: boolean
): LiveNetworkSnapshot {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => {
      if (!document.hidden) {
        setTick((t) => t + 1);
      }
    };
    const conn = readNavigatorConnection();
    window.addEventListener('online', bump);
    window.addEventListener('offline', bump);
    conn?.addEventListener?.('change', bump);
    const interval = window.setInterval(bump, 6000);
    return () => {
      window.removeEventListener('online', bump);
      window.removeEventListener('offline', bump);
      conn?.removeEventListener?.('change', bump);
      window.clearInterval(interval);
    };
  }, []);

  return useMemo(() => {
    void tick;
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const conn = readNavigatorConnection();
    const rawType = (conn?.type || '').toLowerCase();
    const effectiveType = (conn?.effectiveType || (online ? '4g' : 'offline')).toLowerCase();
    const downlinkMbps =
      typeof conn?.downlink === 'number' && Number.isFinite(conn.downlink)
        ? Number(conn.downlink.toFixed(1))
        : null;
    const rttMs =
      typeof conn?.rtt === 'number' && Number.isFinite(conn.rtt)
        ? Math.round(conn.rtt)
        : null;

    let transport: DetectedTransport = 'unknown';
    if (rawType === 'wifi') transport = 'wifi';
    else if (rawType === 'cellular') transport = 'cellular';
    else if (rawType === 'ethernet') transport = 'ethernet';
    else if (effectiveType === '3g' || effectiveType === '2g' || effectiveType === 'slow-2g') {
      transport = 'cellular';
    } else if (online) {
      transport = 'wifi';
    }

    if (!online || isConnecting) {
      return {
        online,
        transport,
        effectiveType,
        downlinkMbps,
        rttMs,
        bars: !online ? 0 : 1,
        statusLabel: 'Connecting',
      };
    }

    const isPoorNet =
      signalQuality === 'weak' ||
      effectiveType === '2g' ||
      effectiveType === 'slow-2g' ||
      (rttMs !== null && rttMs >= 420) ||
      (downlinkMbps !== null && downlinkMbps < 1.2);

    const isFairNet =
      !isPoorNet &&
      (effectiveType === '3g' ||
        (rttMs !== null && rttMs >= 200) ||
        (downlinkMbps !== null && downlinkMbps < 3.5));

    return {
      online,
      transport,
      effectiveType,
      downlinkMbps,
      rttMs,
      bars: isPoorNet ? 1 : isFairNet ? 2 : 3,
      statusLabel: isPoorNet ? 'Poor' : isFairNet ? 'Fair' : 'Stable',
    };
  }, [tick, signalQuality, isConnecting]);
}

interface LiveNetworkIndicatorProps {
  signalQuality: 'stable' | 'weak';
  isConnecting?: boolean;
}

export const LiveNetworkIndicator = memo(function LiveNetworkIndicator({
  signalQuality,
  isConnecting = false,
}: LiveNetworkIndicatorProps) {
  const snapshot = useLiveNetworkSnapshot(signalQuality, isConnecting);
  const [open, setOpen] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; left: number }>({
    top: 48,
    left: 16,
  });

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const POPOVER_WIDTH = 238;

  const updatePopoverPosition = useCallback(() => {
    if (!wrapRef.current || typeof window === 'undefined') return;
    const rect = wrapRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clampedLeft = Math.max(
      8,
      Math.min(vw - POPOVER_WIDTH - 8, rect.right - POPOVER_WIDTH)
    );
    const estimatedHeight = 165;
    const preferTop = rect.bottom + 8;
    const clampedTop =
      preferTop + estimatedHeight > vh - 8
        ? Math.max(8, vh - estimatedHeight - 8)
        : preferTop;
    setPopoverCoords({ top: Math.round(clampedTop), left: Math.round(clampedLeft) });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePopoverPosition();
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        wrapRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleReposition = () => updatePopoverPosition();
    window.addEventListener('pointerdown', handleOutside, true);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutside, true);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePopoverPosition]);

  const activeColor =
    snapshot.statusLabel === 'Stable'
      ? '#34D399'
      : snapshot.statusLabel === 'Fair'
        ? '#FACC15'
        : snapshot.statusLabel === 'Connecting'
          ? '#FBBF24'
          : '#F43F5E';

  const connectionTypeLabel = !snapshot.online
    ? 'Offline'
    : snapshot.transport === 'cellular'
      ? 'Mobile Data'
      : snapshot.transport === 'ethernet'
        ? 'Ethernet'
        : 'Wi-Fi';

  const qualityHint = !snapshot.online
    ? 'No internet connection detected.'
    : snapshot.statusLabel === 'Connecting'
      ? 'Syncing live media stream...'
      : snapshot.statusLabel === 'Poor'
        ? 'Weak connection — video or audio may buffer.'
        : snapshot.statusLabel === 'Fair'
          ? 'Moderate connection — steady for voice & chat.'
          : 'Strong connection for live video & voice.';

  const bar1Active = snapshot.bars >= 1;
  const bar2Active = snapshot.bars >= 2;
  const bar3Active = snapshot.bars >= 3;

  const dialogNode =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Network Signal Status"
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              top: `${popoverCoords.top}px`,
              left: `${popoverCoords.left}px`,
              width: `${POPOVER_WIDTH}px`,
            }}
            className="fixed z-[260] rounded-2xl bg-[#13052F]/98 border border-[#C084FC]/70 shadow-[0_18px_48px_rgba(0,0,0,0.92)] p-3 space-y-2 text-left text-white select-none"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {snapshot.transport === 'cellular' ? (
                  <Smartphone size={14} style={{ color: activeColor }} />
                ) : (
                  <Wifi size={14} style={{ color: activeColor }} />
                )}
                <span className="text-[11.5px] font-extrabold text-[#FFF7D6]">
                  Network Signal
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span
                  className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold"
                  style={{
                    color: activeColor,
                    backgroundColor: 'rgba(255,255,255,0.1)',
                  }}
                >
                  {snapshot.statusLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close network status"
                  className="w-6 h-6 rounded-full bg-white/12 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-black/50 border border-white/15 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#C4B5FD] font-semibold">Connection</span>
                <span className="font-extrabold text-white">{connectionTypeLabel}</span>
              </div>

              <div className="flex items-center justify-between text-[10.5px] text-[#DDD6FE] pt-1 border-t border-white/10">
                <span className="inline-flex items-center gap-1">
                  <Signal size={11} style={{ color: activeColor }} />
                  <span>{snapshot.online ? snapshot.effectiveType.toUpperCase() : 'OFFLINE'}</span>
                </span>
                <span className="tabular-nums font-semibold">
                  {snapshot.downlinkMbps !== null ? `${snapshot.downlinkMbps} Mbps` : 'Live'}
                  {snapshot.rttMs !== null ? ` · ${snapshot.rttMs}ms` : ''}
                </span>
              </div>
            </div>

            <p className="text-[9.5px] text-[#DDD6FE]/85 flex items-start gap-1.5 leading-snug">
              <Activity size={11} className="shrink-0 mt-0.5" style={{ color: activeColor }} />
              <span>{qualityHint}</span>
            </p>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-label={`Network ${snapshot.statusLabel} - tap for signal info`}
        title={`${connectionTypeLabel} · ${snapshot.statusLabel}`}
        className="w-6.5 h-6.5 rounded-full bg-black/65 hover:bg-black/80 border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="overflow-visible"
        >
          <path
            d="M2.5 8.8C7.8 3.9 16.2 3.9 21.5 8.8"
            stroke={bar3Active ? activeColor : 'rgba(255,255,255,0.22)'}
            strokeWidth="2.3"
            strokeLinecap="round"
            className={
              snapshot.statusLabel === 'Connecting' || bar3Active
                ? 'hiraya-wifi-wave'
                : ''
            }
            style={{ animationDelay: '0.24s' }}
          />
          <path
            d="M5.8 12.6C9.3 9.2 14.7 9.2 18.2 12.6"
            stroke={bar2Active ? activeColor : 'rgba(255,255,255,0.22)'}
            strokeWidth="2.3"
            strokeLinecap="round"
            className={
              bar2Active || snapshot.statusLabel === 'Connecting'
                ? 'hiraya-wifi-wave'
                : ''
            }
            style={{ animationDelay: '0.12s' }}
          />
          <path
            d="M9.1 16.3C10.8 14.7 13.2 14.7 14.9 16.3"
            stroke={bar1Active ? activeColor : 'rgba(255,255,255,0.22)'}
            strokeWidth="2.3"
            strokeLinecap="round"
            className={
              bar1Active || snapshot.statusLabel === 'Connecting'
                ? 'hiraya-wifi-wave'
                : ''
            }
          />
          <circle
            cx="12"
            cy="19.5"
            r="1.7"
            fill={snapshot.online ? activeColor : '#F43F5E'}
          />
        </svg>
      </button>
      {dialogNode}
    </div>
  );
});

