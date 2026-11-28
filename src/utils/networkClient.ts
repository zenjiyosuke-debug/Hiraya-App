import { performanceManager } from './performanceManager';

export interface FetchJsonOptions extends RequestInit {
  cacheTtlMs?: number;
  dedupeKey?: string;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const inFlightRequests = new Map<string, Promise<unknown>>();
const responseCache = new Map<string, CacheEntry<unknown>>();
const MAX_CACHE_ENTRIES = 120;

function setCacheEntry<T>(key: string, value: T, ttlMs: number): void {
  if (ttlMs <= 0) return;
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) {
      responseCache.delete(oldestKey);
    }
  }
  responseCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

function getCacheEntry<T>(key: string): T | undefined {
  const entry = responseCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function invalidateNetworkCache(prefix?: string): void {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

export async function fetchJsonDeduplicated<T>(
  url: string,
  options: FetchJsonOptions = {}
): Promise<T> {
  const {
    cacheTtlMs = 0,
    dedupeKey,
    timeoutMs = 12000,
    retries = 1,
    retryDelayMs = 300,
    method = 'GET',
    signal: externalSignal,
    ...fetchInit
  } = options;

  const upperMethod = method.toUpperCase();
  const key = dedupeKey ?? `${upperMethod}:${url}:${typeof fetchInit.body === 'string' ? fetchInit.body : ''}`;

  if (cacheTtlMs > 0) {
    const cached = getCacheEntry<T>(key);
    if (cached !== undefined) {
      return cached;
    }
  }

  // Only share in-flight promises when caller didn't pass a private cancellation signal,
  // or when sharing safe idempotent reads
  const canShareInFlight = !externalSignal && (upperMethod === 'GET' || Boolean(dedupeKey));
  if (canShareInFlight) {
    const existing = inFlightRequests.get(key);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const execute = async (): Promise<T> => {
    const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      if (externalSignal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const controller = new AbortController();
      const timeoutId =
        timeoutMs > 0
          ? setTimeout(() => controller.abort(new DOMException('Request timeout', 'TimeoutError')), timeoutMs)
          : null;

      const onExternalAbort = () => controller.abort(externalSignal?.reason);
      externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

      try {
        const res = await fetch(url, {
          ...fetchInit,
          method: upperMethod,
          signal: controller.signal,
        });

        const rawText = await res.text();
        let parsed: unknown = null;
        if (rawText) {
          try {
            parsed = JSON.parse(rawText);
          } catch {
            parsed = null;
          }
        }

        if (!res.ok) {
          if (attempt < retries && isRetryableStatus(res.status)) {
            const jitter = Math.floor(Math.random() * 120);
            await sleep(retryDelayMs * (attempt + 1) + jitter, externalSignal ?? undefined);
            continue;
          }
          const msg =
            (parsed && typeof parsed === 'object' && 'error' in parsed && typeof (parsed as { error?: unknown }).error === 'string'
              ? (parsed as { error: string }).error
              : null) || `Request failed (${res.status})`;
          const missingEnv =
            parsed && typeof parsed === 'object' && 'missingEnv' in parsed && Array.isArray((parsed as { missingEnv?: unknown }).missingEnv)
              ? ((parsed as { missingEnv: unknown[] }).missingEnv.filter((v): v is string => typeof v === 'string'))
              : undefined;
          const duration = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs;
          performanceManager.reportApiRequest(duration, false);
          throw Object.assign(new Error(msg), { status: res.status, missingEnv });
        }

        const duration = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs;
        performanceManager.reportApiRequest(duration, true);

        if (cacheTtlMs > 0) {
          setCacheEntry(key, parsed as T, cacheTtlMs);
        }
        return parsed as T;
      } catch (err) {
        lastError = err;
        const isAbort =
          err instanceof Error && (err.name === 'AbortError' || externalSignal?.aborted);
        if (isAbort || attempt >= retries) {
          const duration = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs;
          if (!isAbort) performanceManager.reportApiRequest(duration, false);
          throw err;
        }
        const jitter = Math.floor(Math.random() * 120);
        await sleep(retryDelayMs * (attempt + 1) + jitter, externalSignal ?? undefined);
      } finally {
        if (timeoutId !== null) clearTimeout(timeoutId);
        externalSignal?.removeEventListener('abort', onExternalAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Request failed');
  };

  const promise = execute().finally(() => {
    if (canShareInFlight) {
      inFlightRequests.delete(key);
    }
  });

  if (canShareInFlight) {
    inFlightRequests.set(key, promise);
  }
  return promise;
}

/**
 * Bounded O(1) deduplication set so long live sessions never leak memory on seen IDs.
 */
export class BoundedDedupeSet<T = string> {
  private set = new Set<T>();
  private readonly maxSize: number;

  constructor(maxSize = 600) {
    this.maxSize = Math.max(20, maxSize);
  }

  has(item: T): boolean {
    return this.set.has(item);
  }

  add(item: T): boolean {
    if (this.set.has(item)) return false;
    if (this.set.size >= this.maxSize) {
      const oldest = this.set.values().next().value;
      if (oldest !== undefined) {
        this.set.delete(oldest);
      }
    }
    this.set.add(item);
    return true;
  }

  delete(item: T): boolean {
    return this.set.delete(item);
  }

  clear(): void {
    this.set.clear();
  }

  get size(): number {
    return this.set.size;
  }
}

/**
 * Coalesces bursty realtime events (e.g. LiveKit data packets / likes) into a single batch
 * commit per window (~60ms) to protect React render throughput.
 */
export function createFrameBatcher<T>(
  onFlush: (items: T[]) => void,
  windowMs = 60
): {
  push: (item: T) => void;
  flush: () => void;
  clear: () => void;
} {
  let queue: T[] = [];
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (queue.length === 0) return;
    const batch = queue;
    queue = [];
    onFlush(batch);
  };

  const push = (item: T) => {
    queue.push(item);
    if (timerId === null) {
      timerId = setTimeout(flush, windowMs);
    }
  };

  const clear = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    queue = [];
  };

  return { push, flush, clear };
}
