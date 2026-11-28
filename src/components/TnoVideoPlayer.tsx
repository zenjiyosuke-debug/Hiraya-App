import { useEffect, useRef, useState } from 'react';
import { Loader2, Play, RefreshCw, Video as VideoIcon } from 'lucide-react';
import {
  AUTO_LOAD_VIDEO_LIMIT_BYTES,
  formatVideoBytes,
  getCachedTnoVideoUrl,
  getTnoVideoMeta,
  resolveTnoVideoUrl,
  TNO_VIDEO_PREFIX,
  type VideoAssetMeta,
} from '../services/storageService';

interface TnoVideoPlayerProps {
  src: string;
  className?: string;
  autoLoad?: boolean;
}

export function TnoVideoPlayer({
  src,
  className = 'w-full max-h-[420px] rounded-xl bg-black',
  autoLoad = true,
}: TnoVideoPlayerProps) {
  const isChunkedRef = src.startsWith(TNO_VIDEO_PREFIX);
  const [resolvedSrc, setResolvedSrc] = useState<string>(
    () => getCachedTnoVideoUrl(src) ?? ''
  );
  const [meta, setMeta] = useState<VideoAssetMeta | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shouldLoad, setShouldLoad] = useState<boolean>(
    () => !isChunkedRef || Boolean(getCachedTnoVideoUrl(src))
  );
  const [inView, setInView] = useState<boolean>(!isChunkedRef);
  const [reloadNonce, setReloadNonce] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cached = getCachedTnoVideoUrl(src);
    if (cached) {
      setResolvedSrc(cached);
      setShouldLoad(true);
      setInView(true);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    setResolvedSrc('');
    setMeta(null);
    setLoadProgress(0);
    setErrorMsg(null);
    setShouldLoad(false);

    if (!autoLoad) {
      setInView(false);
      return;
    }

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    let triggered = false;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !triggered) {
            triggered = true;
            setInView(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [src, autoLoad]);

  // Fetch tiny metadata header when near viewport to auto-load <= 25 MB or prompt tap-to-play for huge files
  useEffect(() => {
    if (!inView || !src.startsWith(TNO_VIDEO_PREFIX) || resolvedSrc || shouldLoad) {
      return;
    }

    let cancelled = false;
    getTnoVideoMeta(src)
      .then((m) => {
        if (cancelled) return;
        setMeta(m);
        if (m.totalBytes <= AUTO_LOAD_VIDEO_LIMIT_BYTES) {
          setShouldLoad(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to load video.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [inView, src, resolvedSrc, shouldLoad]);

  useEffect(() => {
    if (!shouldLoad || !src.startsWith(TNO_VIDEO_PREFIX) || resolvedSrc) return;

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    resolveTnoVideoUrl(src, (pct) => {
      if (!cancelled) setLoadProgress(pct);
    })
      .then((url) => {
        if (!cancelled) {
          setResolvedSrc(url);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Unable to load video.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [src, shouldLoad, resolvedSrc, reloadNonce]);

  if (resolvedSrc) {
    return (
      <video
        src={resolvedSrc}
        controls
        playsInline
        preload="metadata"
        className={className}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={`flex flex-col items-center justify-center gap-2 min-h-[140px] px-4 py-6 rounded-xl bg-[#090305] border border-[#34161B] text-center ${className}`}
    >
      {errorMsg ? (
        <>
          <p className="text-xs text-[#FCA5A5]">{errorMsg}</p>
          <button
            type="button"
            onClick={() => {
              setShouldLoad(true);
              setReloadNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1C0A0E] border border-[#D4AF37]/45 text-[11px] font-semibold text-[#FCD34D] cursor-pointer"
          >
            <RefreshCw size={12} />
            <span>Retry Video</span>
          </button>
        </>
      ) : loading || shouldLoad ? (
        <div className="w-full max-w-[220px] space-y-2">
          <Loader2 size={20} className="text-[#FCD34D] animate-spin mx-auto" />
          <p className="text-[11px] text-[#CBBBA8] tabular-nums">
            Loading HD video... {loadProgress > 0 ? `${loadProgress}%` : ''}
          </p>
          {loadProgress > 0 && (
            <div className="w-full h-1.5 rounded-full bg-[#1D090E] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#B91C1C] to-[#FCD34D] transition-[width] duration-150"
                style={{ width: `${loadProgress}%` }}
              />
            </div>
          )}
        </div>
      ) : meta ? (
        <button
          type="button"
          onClick={() => setShouldLoad(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1C0A0E] hover:bg-[#2A0E14] border border-[#D4AF37]/50 text-xs font-semibold text-[#FCD34D] shadow cursor-pointer"
        >
          <Play size={14} className="fill-current" />
          <span>Play HD Video ({formatVideoBytes(meta.totalBytes)})</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            setInView(true);
            setShouldLoad(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1C0A0E] border border-[#D4AF37]/45 text-xs font-semibold text-[#FCD34D] cursor-pointer"
        >
          <VideoIcon size={14} />
          <span>Load Video</span>
        </button>
      )}
    </div>
  );
}
