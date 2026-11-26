import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db, isFirebaseClientConfigured } from '../firebase';

const STATS_DOC_ID = 'uniqueVisitorsV2';
const KNOWN_HASHES_STORAGE_KEY = 'tno_known_ip_hashes_v2';
const IP_HASH_SALT = 'tno-unique-ip-v2:';

const IP_ENDPOINTS = [
  'https://api.ipify.org?format=json',
  'https://api64.ipify.org?format=json',
  'https://ipwho.is/?fields=ip',
];

async function fetchPublicIp(): Promise<string | null> {
  for (const endpoint of IP_ENDPOINTS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3200);
    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { ip?: unknown };
      if (typeof data?.ip === 'string') {
        const cleaned = data.ip.trim();
        if (cleaned.length >= 7 && cleaned.length <= 64) {
          return cleaned;
        }
      }
    } catch {
      // Try next fallback endpoint
    } finally {
      window.clearTimeout(timer);
    }
  }
  return null;
}

function sha256Fallback(message: string): string {
  const utf8 = new TextEncoder().encode(message);
  const words: number[] = [];
  for (let i = 0; i < utf8.length; i++) {
    words[i >> 2] = (words[i >> 2] || 0) | (utf8[i] << (24 - (i % 4) * 8));
  }
  const bitLen = utf8.length * 8;
  words[bitLen >> 5] = (words[bitLen >> 5] || 0) | (0x80 << (24 - (bitLen % 32)));
  words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen;

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const w = new Array<number>(64);

  for (let i = 0; i < words.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      if (t < 16) {
        w[t] = words[i + t] || 0;
      } else {
        const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
        const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }

  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

async function computeIpHash(ip: string): Promise<string> {
  const salted = `${IP_HASH_SALT}${ip}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const digest = await window.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(salted)
      );
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback
    }
  }
  return sha256Fallback(salted);
}

function getCachedHashes(): string[] {
  try {
    const raw = window.localStorage.getItem(KNOWN_HASHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string' && v.length === 64)
      : [];
  } catch {
    return [];
  }
}

function rememberHashLocally(hash: string) {
  try {
    const current = getCachedHashes().filter((h) => h !== hash);
    current.unshift(hash);
    window.localStorage.setItem(
      KNOWN_HASHES_STORAGE_KEY,
      JSON.stringify(current.slice(0, 12))
    );
  } catch {
    // Ignore storage restrictions
  }
}

async function fetchCurrentVisitCount(): Promise<number> {
  if (!isFirebaseClientConfigured()) return 0;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  try {
    const snap = await getDoc(doc(db, 'siteStats', STATS_DOC_ID));
    const total = snap.exists() ? snap.data().totalVisits : 0;
    return typeof total === 'number' ? total : 0;
  } catch {
    return 0;
  }
}

export async function recordWebsiteVisit(): Promise<number> {
  if (!isFirebaseClientConfigured()) return 0;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;

  try {
    const ip = await fetchPublicIp();
    if (!ip) {
      return await fetchCurrentVisitCount();
    }

    const visitorHash = await computeIpHash(ip);
    const cachedHashes = getCachedHashes();
    if (cachedHashes.includes(visitorHash)) {
      return await fetchCurrentVisitCount();
    }

    const statsRef = doc(db, 'siteStats', STATS_DOC_ID);
    const visitorRef = doc(db, 'uniqueVisitors', visitorHash);

    const newTotal = await runTransaction(db, async (tx) => {
      const [visitorSnap, statsSnap] = await Promise.all([
        tx.get(visitorRef),
        tx.get(statsRef),
      ]);

      const currentVisits =
        statsSnap.exists() && typeof statsSnap.data().totalVisits === 'number'
          ? (statsSnap.data().totalVisits as number)
          : 0;

      if (visitorSnap.exists()) {
        return currentVisits;
      }

      const nextCount = currentVisits + 1;
      tx.set(visitorRef, {
        visitorHash,
        firstSeenAt: serverTimestamp(),
      });
      tx.set(statsRef, {
        totalVisits: nextCount,
        lastVisitorHash: visitorHash,
        updatedAt: serverTimestamp(),
      });
      return nextCount;
    });

    rememberHashLocally(visitorHash);
    return typeof newTotal === 'number' ? newTotal : 0;
  } catch {
    return await fetchCurrentVisitCount();
  }
}

export function subscribeWebsiteVisits(
  onUpdate: (count: number) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseClientConfigured() || typeof window === 'undefined') {
    onUpdate(0);
    return () => {};
  }

  let disposed = false;
  let unsubSnapshot: (() => void) | null = null;
  let onlineListenerAdded = false;

  const attach = () => {
    if (disposed || unsubSnapshot) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    unsubSnapshot = onSnapshot(
      doc(db, 'siteStats', STATS_DOC_ID),
      (snap) => {
        const total = snap.exists() ? snap.data().totalVisits : 0;
        onUpdate(typeof total === 'number' ? total : 0);
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  };

  const onOnline = () => {
    attach();
  };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    window.addEventListener('online', onOnline);
    onlineListenerAdded = true;
  } else {
    attach();
  }

  return () => {
    disposed = true;
    if (onlineListenerAdded) {
      window.removeEventListener('online', onOnline);
    }
    unsubSnapshot?.();
    unsubSnapshot = null;
  };
}
