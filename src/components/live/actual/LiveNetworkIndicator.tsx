import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Radio, Signal, Smartphone, Wifi, X } from 'lucide-react';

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

const STORAGE_MODE_KEY = 'hiraya_net_transport_override_v1';
const STORAGE_CARRIER_KEY = 'hiraya_net_carrier_label_v1';
const STORAGE_WIFI_KEY = 'hiraya_net_wifi_ssid_v1';

const CARRIER_PRESETS = ['DITO SIM', 'GLOBE', 'TNT', 'Smart', 'TM'] as const;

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
    const bump = () => setTick((t) => t + 1);
    const conn = readNavigatorConnection();
    window.addEventListener('online', bump);
    window.addEventListener('offline', bump);
    conn?.addEventListener?.('change', bump);
    const interval = window.setInterval(bump, 5000);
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
    const effectiveType = (conn?.effectiveType || '4g').toLowerCase();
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
  const [transportOverride, setTransportOverride] = useState<'auto' | 'wifi' | 'data'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MODE_KEY);
      if (saved === 'wifi' || saved === 'data') return saved;
    } catch {
      // Ignore storage failures
    }
    return 'auto';
  });
  const [carrierName, setCarrierName] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_CARRIER_KEY) || 'GLOBE';
    } catch {
      return 'GLOBE';
    }
  });
  const [wifiName, setWifiName] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_WIFI_KEY) || 'Home Wi-Fi';
    } catch {
      return 'Home Wi-Fi';
    }
  });
  const [editingLabel, setEditingLabel] = useState(false);
  const [draftLabel, setDraftLabel] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingLabel(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  const effectiveMode: 'wifi' | 'data' =
    transportOverride === 'auto'
      ? snapshot.transport === 'cellular'
        ? 'data'
        : 'wifi'
      : transportOverride;

  const activeColor =
    snapshot.statusLabel === 'Stable'
      ? '#34D399'
      : snapshot.statusLabel === 'Fair'
        ? '#FACC15'
        : snapshot.statusLabel === 'Connecting'
          ? '#FBBF24'
          : '#F43F5E';

  const handleSetMode = (mode: 'auto' | 'wifi' | 'data') => {
    setTransportOverride(mode);
    setEditingLabel(false);
    try {
      localStorage.setItem(STORAGE_MODE_KEY, mode);
    } catch {
      // Ignore storage failures
    }
  };

  const handleSelectCarrier = (name: string) => {
    setCarrierName(name);
    handleSetMode('data');
    try {
      localStorage.setItem(STORAGE_CARRIER_KEY, name);
    } catch {
      // Ignore storage failures
    }
  };

  const handleSaveCustomLabel = () => {
    const clean = draftLabel.trim().slice(0, 40);
    if (!clean) {
      setEditingLabel(false);
      return;
    }
    if (effectiveMode === 'data') {
      setCarrierName(clean);
      try {
        localStorage.setItem(STORAGE_CARRIER_KEY, clean);
      } catch {
        // Ignore
      }
    } else {
      setWifiName(clean);
      try {
        localStorage.setItem(STORAGE_WIFI_KEY, clean);
      } catch {
        // Ignore
      }
    }
    setEditingLabel(false);
  };

  // Animated bar heights matching signal level
  const bar1Active = snapshot.bars >= 1;
  const bar2Active = snapshot.bars >= 2;
  const bar3Active = snapshot.bars >= 3;

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Network ${snapshot.statusLabel} - tap for network info`}
        title={`${
          effectiveMode === 'data' ? carrierName : wifiName
        } · ${snapshot.statusLabel}`}
        className="w-6.5 h-6.5 rounded-full bg-black/50 hover:bg-black/75 border border-white/15 backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors"
      >
        {/* Dynamic Animated 3-Arc + Dot WiFi SVG */}
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="overflow-visible"
        >
          {/* Outer Arc (Bar 3) */}
          <path
            d="M2.5 8.8C7.8 3.9 16.2 3.9 21.5 8.8"
            stroke={bar3Active ? activeColor : 'rgba(255,255,255,0.22)'}
            strokeWidth="2.3"
            strokeLinecap="round"
            className={
              snapshot.statusLabel === 'Connecting'
                ? 'hiraya-wifi-wave'
                : bar3Active
                  ? 'hiraya-wifi-wave'
                  : ''
            }
            style={{ animationDelay: '0.24s' }}
          />
          {/* Middle Arc (Bar 2) */}
          <path
            d="M5.8 12.6C9.3 9.2 14.7 9.2 18.2 12.6"
            stroke={bar2Active ? activeColor : 'rgba(255,255,255,0.22)'}
            strokeWidth="2.3"
            strokeLinecap="round"
            className={bar2Active || snapshot.statusLabel === 'Connecting' ? 'hiraya-wifi-wave' : ''}
            style={{ animationDelay: '0.12s' }}
          />
          {/* Inner Arc (Bar 1) */}
          <path
            d="M9.1 16.3C10.8 14.7 13.2 14.7 14.9 16.3"
            stroke={bar1Active ? activeColor : 'rgba(255,255,255,0.22)'}
            strokeWidth="2.3"
            strokeLinecap="round"
            className={bar1Active || snapshot.statusLabel === 'Connecting' ? 'hiraya-wifi-wave' : ''}
          />
          {/* Base Dot */}
          <circle
            cx="12"
            cy="19.5"
            r="1.7"
            fill={snapshot.online ? activeColor : '#F43F5E'}
          />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Network Connection Details"
          className="absolute right-0 top-8 z-[90] w-64 rounded-2xl bg-gradient-to-b from-[#1D0944] to-[#0B031C] border border-[#C084FC]/50 shadow-[0_14px_40px_rgba(0,0,0,0.85)] p-3 space-y-2.5 text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {effectiveMode === 'data' ? (
                <Smartphone size={13} style={{ color: activeColor }} />
              ) : (
                <Wifi size={13} style={{ color: activeColor }} />
              )}
              <span className="text-[11px] font-extrabold text-[#FFF7D6]">
                {effectiveMode === 'data' ? 'Mobile Data' : 'Wi-Fi Connection'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span
                className="px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold"
                style={{
                  color: activeColor,
                  backgroundColor: 'rgba(255,255,255,0.08)',
                }}
              >
                {snapshot.statusLabel}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close network details"
                className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X size={11} />
              </button>
            </div>
          </div>

          {/* Current Network / Carrier Card */}
          <div className="rounded-xl bg-black/40 border border-white/10 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9.5px] uppercase tracking-wider text-[#C4B5FD] font-bold">
                  {effectiveMode === 'data' ? 'SIM / Mobile Network' : 'Connected Wi-Fi'}
                </p>
                <p className="text-xs font-extrabold text-white truncate">
                  {effectiveMode === 'data' ? carrierName : wifiName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDraftLabel(effectiveMode === 'data' ? carrierName : wifiName);
                  setEditingLabel((v) => !v);
                }}
                className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[9.5px] font-bold text-[#F4D06F] cursor-pointer shrink-0"
              >
                {editingLabel ? 'Cancel' : 'Edit'}
              </button>
            </div>

            {editingLabel && (
              <div className="flex items-center gap-1 pt-1">
                <input
                  type="text"
                  maxLength={40}
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  placeholder={effectiveMode === 'data' ? 'e.g. DITO SIM' : 'Wi-Fi name'}
                  className="flex-1 min-w-0 h-7 px-2 rounded-lg bg-[#12062B] border border-[#C084FC]/45 text-[11px] text-white focus:outline-none focus:border-[#F4D06F]"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomLabel}
                  aria-label="Save network name"
                  className="w-7 h-7 rounded-lg bg-[#7C3AED] text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Check size={12} />
                </button>
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] text-[#DDD6FE] pt-0.5 border-t border-white/10">
              <span className="inline-flex items-center gap-1">
                <Signal size={10} style={{ color: activeColor }} />
                <span>{snapshot.effectiveType.toUpperCase()}</span>
              </span>
              <span className="tabular-nums">
                {snapshot.downlinkMbps !== null ? `${snapshot.downlinkMbps} Mbps` : 'Live'}
                {snapshot.rttMs !== null ? ` · ${snapshot.rttMs}ms` : ''}
              </span>
            </div>
          </div>

          {/* Quick Connection Mode Switcher */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-black/40 border border-white/10 text-[9.5px] font-bold">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'wifi', label: 'Wi-Fi' },
                  { id: 'data', label: 'Data SIM' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSetMode(m.id)}
                  className={`py-1 rounded-lg cursor-pointer transition-colors ${
                    transportOverride === m.id
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-[#C4B5FD] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {effectiveMode === 'data' && (
              <div className="flex flex-wrap gap-1">
                {CARRIER_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSelectCarrier(preset)}
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border cursor-pointer ${
                      carrierName === preset
                        ? 'bg-[#7C3AED]/85 border-[#F4D06F] text-white'
                        : 'bg-black/35 border-white/15 text-[#E9D5FF] hover:border-[#C084FC]/60'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            )}

            <p className="text-[9px] text-[#B8A7D9]/80 flex items-center gap-1 leading-tight">
              <Radio size={9} className="shrink-0 text-[#C084FC]" />
              <span>Browsers hide OS SSID/SIM names for privacy; tap Edit to match yours.</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
