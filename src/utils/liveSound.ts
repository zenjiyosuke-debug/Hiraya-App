export interface LiveAmbientTrack {
  id: 'royal_harp' | 'lofi_chill' | 'night_synth';
  label: string;
  freqs: number[];
  wave: OscillatorType;
}

export const LIVE_AMBIENT_TRACKS: readonly LiveAmbientTrack[] = [
  {
    id: 'royal_harp',
    label: 'Royal Ambient',
    freqs: [261.63, 329.63, 392.0, 493.88],
    wave: 'sine',
  },
  {
    id: 'lofi_chill',
    label: 'Lo-Fi Chill',
    freqs: [220.0, 261.63, 329.63, 392.0],
    wave: 'triangle',
  },
  {
    id: 'night_synth',
    label: 'Night Synth',
    freqs: [196.0, 246.94, 293.66, 369.99],
    wave: 'sine',
  },
] as const;

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

let sharedPlaybackCtx: AudioContext | null = null;

/**
 * Returns a single shared 48kHz stereo AudioContext configured with
 * latencyHint: 'playback' so mobile OS audio managers stay in Media Speaker mode
 * (STREAM_MUSIC) rather than Call / Earpiece mode.
 */
export function getLivePlaybackAudioContext(): AudioContext | null {
  const Ctx = getAudioContextClass();
  if (!Ctx) return null;
  if (!sharedPlaybackCtx || sharedPlaybackCtx.state === 'closed') {
    sharedPlaybackCtx = createStudioAudioContext(Ctx);
  }
  return sharedPlaybackCtx;
}

export async function resumeLivePlaybackAudioContext(): Promise<void> {
  const ctx = getLivePlaybackAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Browser gesture requirement — caller will retry on next pointerdown
    }
  }
}

/**
 * Hints iOS Safari / WebKit AudioSession to route through the full-volume speaker
 * ('playback' for listeners, 'play-and-record' only while mic is actively unmuted).
 */
export function syncBrowserAudioSessionMode(
  mode: 'auto' | 'playback' | 'play-and-record'
): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as unknown as {
    audioSession?: { type?: string };
  };
  if (!nav.audioSession) return;
  try {
    nav.audioSession.type = mode;
  } catch {
    // Unsupported mode on this platform
  }
}

/**
 * Plays a pleasant two-note notification bell chime when someone takes a live guest seat slot.
 */
export function playSeatJoinChime(): void {
  try {
    const ctx = getLivePlaybackAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.01;
    const notes: Array<{ freq: number; delay: number; dur: number }> = [
      { freq: 783.99, delay: 0, dur: 0.19 }, // G5
      { freq: 1046.5, delay: 0.095, dur: 0.34 }, // C6
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.delay);

      gain.gain.setValueAtTime(0.0001, now + note.delay);
      gain.gain.exponentialRampToValueAtTime(0.14, now + note.delay + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.dur + 0.02);
    }
  } catch {
    // Browser autoplay guard or audio hardware unavailable — fail silently
  }
}

/**
 * Plays a punchy deep bass pulse each second during the final 10 seconds of a countdown timer.
 */
export function playTimerBassPulse(remainingSec: number): void {
  try {
    const ctx = getLivePlaybackAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.008;
    const isFinalThree = remainingSec <= 3;

    // Deep sub-bass thump
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(isFinalThree ? 122 : 104, now);
    subOsc.frequency.exponentialRampToValueAtTime(46, now + 0.22);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(isFinalThree ? 0.36 : 0.28, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.28);

    // Warm low-mid transient harmonic so phone speakers also feel the bass beat
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(isFinalThree ? 185 : 155, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(68, now + 0.14);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.exponentialRampToValueAtTime(isFinalThree ? 0.16 : 0.11, now + 0.01);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.18);
  } catch {
    // Fail silently if audio playback is blocked
  }
}

/**
 * Plays a distinct alarm chime + bass drop when the live countdown timer reaches 00:00.
 */
export function playTimerEndSound(): void {
  try {
    const ctx = getLivePlaybackAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.01;

    // Resonant low bass foundation
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(110, now);
    bassOsc.frequency.exponentialRampToValueAtTime(55, now + 0.45);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.exponentialRampToValueAtTime(0.32, now + 0.02);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    bassOsc.connect(bassGain);
    bassGain.connect(ctx.destination);
    bassOsc.start(now);
    bassOsc.stop(now + 0.52);

    // Clear triple ring chime
    const chimes = [
      { freq: 783.99, delay: 0, dur: 0.22 },
      { freq: 1046.5, delay: 0.16, dur: 0.22 },
      { freq: 1318.51, delay: 0.32, dur: 0.52 },
    ];
    for (const c of chimes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(c.freq, now + c.delay);
      gain.gain.setValueAtTime(0.0001, now + c.delay);
      gain.gain.exponentialRampToValueAtTime(0.22, now + c.delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + c.delay + c.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + c.delay);
      osc.stop(now + c.delay + c.dur + 0.03);
    }
  } catch {
    // Fail silently if audio playback is blocked
  }
}

let ambientState: {
  oscs: OscillatorNode[];
  timerId: number;
  ambientGain: GainNode;
} | null = null;

export function stopLiveAmbientMusic(): void {
  if (!ambientState) return;
  const st = ambientState;
  ambientState = null;
  try {
    window.clearInterval(st.timerId);
    st.oscs.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // Ignore already stopped oscillator
      }
    });
    st.ambientGain.disconnect();
  } catch {
    // Ignore cleanup errors
  }
}

export function startLiveAmbientMusic(
  trackId: LiveAmbientTrack['id'],
  muted: boolean
): void {
  stopPhoneMusic(false);
  stopLiveAmbientMusic();
  const track = LIVE_AMBIENT_TRACKS.find((t) => t.id === trackId);
  const eng = ensurePhoneEngine();
  if (!eng || !track) return;

  ensurePhoneMusicAudioGraph(eng);
  eng.muted = muted;
  syncEngineGains(eng);

  const ctx = eng.ctx;
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.18;

    if (eng.localGain) {
      ambientGain.connect(eng.localGain);
    } else {
      ambientGain.connect(ctx.destination);
    }
    if (eng.broadcastPreGain) {
      ambientGain.connect(eng.broadcastPreGain);
    }

    const oscs: OscillatorNode[] = [];
    track.freqs.slice(0, 2).forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = track.wave;
      osc.frequency.value = f * (idx === 0 ? 0.5 : 1);
      g.gain.value = idx === 0 ? 0.55 : 0.35;
      osc.connect(g);
      g.connect(ambientGain);
      osc.start();
      oscs.push(osc);
    });

    let step = 0;
    const timerId = window.setInterval(() => {
      if (!ambientState || !eng.ctx || eng.ctx.state === 'closed') return;
      const targetFreq = track.freqs[step % track.freqs.length];
      step += 1;
      try {
        oscs[1]?.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.25);
      } catch {
        // Ignore
      }
    }, 1800);

    ambientState = { oscs, timerId, ambientGain };
  } catch {
    // Ignore audio context startup failure
  }
}

export function setLiveAmbientMusicMuted(muted: boolean): void {
  const eng = phoneEngine;
  if (!eng) return;
  eng.muted = muted;
  syncEngineGains(eng);
}

/* ============================================================================
 * PHONE / LOCAL MUSIC PLAYER (PLAYS LOCALLY + STREAMS STUDIO STEREO INTO LIVEKIT)
 * ============================================================================ */

export interface LivePhoneMusicTrack {
  id: string;
  title: string;
  url: string;
  durationSec: number;
}

export interface LivePhoneMusicSnapshot {
  tracks: LivePhoneMusicTrack[];
  activeTrackId: string | null;
  activeTitle: string;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  loop: boolean;
  localMonitorMuted: boolean;
}

export function cleanAudioTrackTitle(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || 'Phone Music';
}

interface PhoneMusicEngine {
  audio: HTMLAudioElement;
  ctx: AudioContext | null;
  sourceNode: MediaElementAudioSourceNode | null;
  localGain: GainNode | null;
  broadcastPreGain: GainNode | null;
  broadcastGain: GainNode | null;
  broadcastDest: MediaStreamAudioDestinationNode | null;
  tracks: LivePhoneMusicTrack[];
  activeTrackId: string | null;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  loop: boolean;
  muted: boolean;
  localMonitorMuted: boolean;
  listeners: Set<(snap: LivePhoneMusicSnapshot) => void>;
}

interface PersistedPhoneMusicRecord {
  id: string;
  title: string;
  blob: Blob;
  durationSec: number;
  addedAt: number;
}

const MUSIC_DB_NAME = 'hiraya_live_music_db';
const MUSIC_DB_VERSION = 1;
const MUSIC_STORE_NAME = 'tracks';
const MUSIC_PREFS_KEY = 'hiraya_live_music_prefs_v1';

let dbHydrateStarted = false;

function readMusicPrefs(): {
  volume: number;
  loop: boolean;
  localMonitorMuted: boolean;
} {
  const defaults = { volume: 0.85, loop: true, localMonitorMuted: false };
  if (typeof window === 'undefined' || !window.localStorage) return defaults;
  try {
    const raw = window.localStorage.getItem(MUSIC_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<typeof defaults>;
    return {
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : defaults.volume,
      loop: typeof parsed.loop === 'boolean' ? parsed.loop : defaults.loop,
      localMonitorMuted:
        typeof parsed.localMonitorMuted === 'boolean'
          ? parsed.localMonitorMuted
          : defaults.localMonitorMuted,
    };
  } catch {
    return defaults;
  }
}

function writeMusicPrefs(eng: PhoneMusicEngine): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      MUSIC_PREFS_KEY,
      JSON.stringify({
        volume: eng.volume,
        loop: eng.loop,
        localMonitorMuted: eng.localMonitorMuted,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function openPhoneMusicDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(MUSIC_DB_NAME, MUSIC_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MUSIC_STORE_NAME)) {
          db.createObjectStore(MUSIC_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function savePersistedMusicTrack(
  record: PersistedPhoneMusicRecord
): Promise<void> {
  const db = await openPhoneMusicDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MUSIC_STORE_NAME, 'readwrite');
      tx.objectStore(MUSIC_STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function updatePersistedMusicDuration(
  trackId: string,
  durationSec: number
): Promise<void> {
  if (!trackId || !Number.isFinite(durationSec) || durationSec <= 0) return;
  const db = await openPhoneMusicDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MUSIC_STORE_NAME, 'readwrite');
      const store = tx.objectStore(MUSIC_STORE_NAME);
      const getReq = store.get(trackId);
      getReq.onsuccess = () => {
        const rec = getReq.result as PersistedPhoneMusicRecord | undefined;
        if (rec && rec.durationSec !== durationSec) {
          store.put({ ...rec, durationSec });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deletePersistedMusicTrack(trackId: string): Promise<void> {
  const db = await openPhoneMusicDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MUSIC_STORE_NAME, 'readwrite');
      tx.objectStore(MUSIC_STORE_NAME).delete(trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function clearAllPersistedMusicTracks(): Promise<void> {
  const db = await openPhoneMusicDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MUSIC_STORE_NAME, 'readwrite');
      tx.objectStore(MUSIC_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function hydratePersistedMusicTracks(eng: PhoneMusicEngine): Promise<void> {
  const db = await openPhoneMusicDb();
  if (!db) return;
  const records = await new Promise<PersistedPhoneMusicRecord[]>((resolve) => {
    try {
      const tx = db.transaction(MUSIC_STORE_NAME, 'readonly');
      const req = tx.objectStore(MUSIC_STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result)
          ? (req.result as PersistedPhoneMusicRecord[])
          : [];
        resolve(rows);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  if (records.length === 0) return;
  records.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));

  const existingIds = new Set(eng.tracks.map((t) => t.id));
  const restored: LivePhoneMusicTrack[] = [];
  for (const rec of records) {
    if (!rec?.id || !rec.blob || existingIds.has(rec.id)) continue;
    try {
      const url = URL.createObjectURL(rec.blob);
      restored.push({
        id: rec.id,
        title: rec.title || 'Phone Music',
        url,
        durationSec: Number(rec.durationSec || 0),
      });
    } catch {
      // Skip corrupted blob record
    }
  }

  if (restored.length > 0) {
    eng.tracks = [...restored, ...eng.tracks];
    emitPhoneMusicSnapshot();
  }
}

let phoneEngine: PhoneMusicEngine | null = null;
const initialPrefs = readMusicPrefs();
let cachedSnapshot: LivePhoneMusicSnapshot = {
  tracks: [],
  activeTrackId: null,
  activeTitle: '',
  isPlaying: false,
  currentTimeSec: 0,
  durationSec: 0,
  volume: initialPrefs.volume,
  loop: initialPrefs.loop,
  localMonitorMuted: initialPrefs.localMonitorMuted,
};

function createStudioAudioContext(Ctx: typeof AudioContext): AudioContext {
  try {
    return new Ctx({ latencyHint: 'playback', sampleRate: 48000 });
  } catch {
    try {
      return new Ctx({ latencyHint: 'playback' });
    } catch {
      return new Ctx();
    }
  }
}

function createStereoBroadcastDestination(
  ctx: AudioContext
): MediaStreamAudioDestinationNode {
  const dest = ctx.createMediaStreamDestination();
  try {
    dest.channelCount = 2;
    dest.channelCountMode = 'explicit';
    dest.channelInterpretation = 'speakers';
  } catch {
    // Older Safari fallback
  }
  return dest;
}

function buildPhoneSnapshot(eng: PhoneMusicEngine): LivePhoneMusicSnapshot {
  const active = eng.tracks.find((t) => t.id === eng.activeTrackId) || null;
  return {
    tracks: eng.tracks.slice(),
    activeTrackId: active ? active.id : null,
    activeTitle: active ? active.title : '',
    isPlaying: eng.isPlaying,
    currentTimeSec: eng.currentTimeSec,
    durationSec: eng.durationSec || active?.durationSec || 0,
    volume: eng.volume,
    loop: eng.loop,
    localMonitorMuted: eng.localMonitorMuted,
  };
}

function emitPhoneMusicSnapshot(): void {
  if (!phoneEngine) return;
  cachedSnapshot = buildPhoneSnapshot(phoneEngine);
  phoneEngine.listeners.forEach((cb) => {
    try {
      cb(cachedSnapshot);
    } catch {
      // Ignore listener errors
    }
  });
}

function syncEngineGains(eng: PhoneMusicEngine): void {
  const targetBroadcast = Math.min(1.0, eng.volume * 1.15);
  const targetLocal =
    eng.muted || eng.localMonitorMuted ? 0 : eng.volume * 0.68;
  if (eng.ctx && eng.localGain && eng.broadcastGain) {
    try {
      const now = eng.ctx.currentTime;
      eng.localGain.gain.setTargetAtTime(targetLocal, now, 0.04);
      eng.broadcastGain.gain.setTargetAtTime(targetBroadcast, now, 0.04);
      return;
    } catch {
      // Fall back to direct audio element mute/volume
    }
  }
  eng.audio.muted = eng.muted || eng.localMonitorMuted;
  eng.audio.volume = eng.volume;
}

function ensurePhoneMusicAudioGraph(eng: PhoneMusicEngine): void {
  if (eng.ctx && eng.ctx.state !== 'closed' && eng.broadcastDest) {
    if (eng.ctx.state === 'suspended') {
      void eng.ctx.resume().catch(() => {});
    }
    const existingTrack = eng.broadcastDest.stream.getAudioTracks()[0];
    if ((!existingTrack || existingTrack.readyState === 'ended') && eng.broadcastGain) {
      try {
        eng.broadcastGain.disconnect();
      } catch {
        // Ignore
      }
      const freshDest = createStereoBroadcastDestination(eng.ctx);
      eng.broadcastGain.connect(freshDest);
      eng.broadcastDest = freshDest;
    }
    syncEngineGains(eng);
    return;
  }

  const ctx = getLivePlaybackAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const sourceNode = ctx.createMediaElementSource(eng.audio);
    const localGain = ctx.createGain();
    const broadcastPreGain = ctx.createGain();

    // Subtle studio mastering chain on the broadcast output:
    // warm low-end body + crisp presence + soft dynamics leveling (zero clipping)
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 95;
    lowShelf.gain.value = 2.5;

    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.value = 10500;
    highShelf.gain.value = 1.5;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 16;
    compressor.ratio.value = 2.5;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.16;

    const broadcastGain = ctx.createGain();
    const broadcastDest = createStereoBroadcastDestination(ctx);

    eng.audio.muted = false;
    eng.audio.volume = 1;

    localGain.gain.value =
      eng.muted || eng.localMonitorMuted ? 0 : eng.volume * 0.68;
    broadcastPreGain.gain.value = 1;
    broadcastGain.gain.value = Math.min(1.0, eng.volume * 1.15);

    // Local phone speaker monitor path
    sourceNode.connect(localGain);
    localGain.connect(ctx.destination);

    // LiveKit stereo broadcast path
    sourceNode.connect(broadcastPreGain);
    broadcastPreGain.connect(lowShelf);
    lowShelf.connect(highShelf);
    highShelf.connect(compressor);
    compressor.connect(broadcastGain);
    broadcastGain.connect(broadcastDest);

    eng.ctx = ctx;
    eng.sourceNode = sourceNode;
    eng.localGain = localGain;
    eng.broadcastPreGain = broadcastPreGain;
    eng.broadcastGain = broadcastGain;
    eng.broadcastDest = broadcastDest;
  } catch {
    // Web Audio routing unavailable — fall back to local HTMLAudioElement playback
    eng.audio.muted = eng.muted || eng.localMonitorMuted;
    eng.audio.volume = eng.volume;
  }
}

function ensurePhoneEngine(): PhoneMusicEngine | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (phoneEngine) return phoneEngine;

  const audio = new Audio();
  audio.preload = 'metadata';
  audio.crossOrigin = 'anonymous';

  const prefs = readMusicPrefs();
  const eng: PhoneMusicEngine = {
    audio,
    ctx: null,
    sourceNode: null,
    localGain: null,
    broadcastPreGain: null,
    broadcastGain: null,
    broadcastDest: null,
    tracks: [],
    activeTrackId: null,
    isPlaying: false,
    currentTimeSec: 0,
    durationSec: 0,
    volume: prefs.volume,
    loop: prefs.loop,
    muted: false,
    localMonitorMuted: prefs.localMonitorMuted,
    listeners: new Set(),
  };

  audio.addEventListener('loadedmetadata', () => {
    const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
    eng.durationSec = dur;
    if (eng.activeTrackId && dur > 0) {
      eng.tracks = eng.tracks.map((t) =>
        t.id === eng.activeTrackId ? { ...t, durationSec: dur } : t
      );
      void updatePersistedMusicDuration(eng.activeTrackId, dur);
    }
    emitPhoneMusicSnapshot();
  });

  audio.addEventListener('timeupdate', () => {
    eng.currentTimeSec = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
    if (dur > 0) eng.durationSec = dur;
    emitPhoneMusicSnapshot();
  });

  audio.addEventListener('play', () => {
    eng.isPlaying = true;
    emitPhoneMusicSnapshot();
  });

  audio.addEventListener('pause', () => {
    eng.isPlaying = false;
    emitPhoneMusicSnapshot();
  });

  audio.addEventListener('ended', () => {
    if (eng.tracks.length === 0) {
      eng.isPlaying = false;
      eng.currentTimeSec = 0;
      emitPhoneMusicSnapshot();
      return;
    }
    if (eng.loop && eng.tracks.length === 1) {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
      return;
    }
    const idx = eng.tracks.findIndex((t) => t.id === eng.activeTrackId);
    const hasNext = idx >= 0 && idx < eng.tracks.length - 1;
    if (hasNext) {
      void playPhoneMusicTrack(eng.tracks[idx + 1].id);
    } else if (eng.loop && eng.tracks.length > 0) {
      void playPhoneMusicTrack(eng.tracks[0].id);
    } else {
      eng.isPlaying = false;
      eng.currentTimeSec = 0;
      emitPhoneMusicSnapshot();
    }
  });

  phoneEngine = eng;
  if (!dbHydrateStarted) {
    dbHydrateStarted = true;
    void hydratePersistedMusicTracks(eng);
  }
  return eng;
}

export function getPhoneMusicSnapshot(): LivePhoneMusicSnapshot {
  const eng = ensurePhoneEngine();
  if (!eng) return cachedSnapshot;
  return buildPhoneSnapshot(eng);
}

export function subscribePhoneMusicSnapshot(
  listener: (snap: LivePhoneMusicSnapshot) => void
): () => void {
  const eng = ensurePhoneEngine();
  if (!eng) return () => {};
  eng.listeners.add(listener);
  listener(buildPhoneSnapshot(eng));
  return () => {
    eng.listeners.delete(listener);
  };
}

export function getPhoneMusicBroadcastTrack(): MediaStreamTrack | null {
  const eng = phoneEngine;
  if (!eng) return null;
  ensurePhoneMusicAudioGraph(eng);
  return eng.broadcastDest?.stream.getAudioTracks()[0] ?? null;
}

export function addPhoneMusicFiles(
  files: FileList | File[]
): LivePhoneMusicTrack[] {
  const eng = ensurePhoneEngine();
  if (!eng) return [];
  const list = Array.from(files);
  const added: LivePhoneMusicTrack[] = [];
  const baseTs = Date.now();

  list.forEach((file, idx) => {
    if (!file) return;
    const looksLikeAudio =
      file.type.startsWith('audio/') ||
      /\.(mp3|m4a|aac|wav|ogg|flac|opus|webm)$/i.test(file.name);
    if (!looksLikeAudio) return;

    const url = URL.createObjectURL(file);
    const id = `pm-${baseTs + idx}-${Math.random().toString(36).slice(2, 7)}`;
    const title = cleanAudioTrackTitle(file.name);
    const track: LivePhoneMusicTrack = {
      id,
      title,
      url,
      durationSec: 0,
    };
    added.push(track);
    void savePersistedMusicTrack({
      id,
      title,
      blob: file,
      durationSec: 0,
      addedAt: baseTs + idx,
    });
  });

  if (added.length > 0) {
    eng.tracks = [...eng.tracks, ...added];
    emitPhoneMusicSnapshot();
  }
  return added;
}

export async function playPhoneMusicTrack(trackId: string): Promise<void> {
  const eng = ensurePhoneEngine();
  if (!eng) return;
  const track = eng.tracks.find((t) => t.id === trackId);
  if (!track) return;

  stopLiveAmbientMusic();
  ensurePhoneMusicAudioGraph(eng);

  if (eng.activeTrackId !== track.id || eng.audio.src !== track.url) {
    eng.audio.pause();
    eng.audio.src = track.url;
    eng.audio.currentTime = 0;
    eng.activeTrackId = track.id;
    eng.currentTimeSec = 0;
    eng.durationSec = track.durationSec || 0;
  }

  syncEngineGains(eng);
  try {
    await eng.audio.play();
    eng.isPlaying = true;
  } catch {
    eng.isPlaying = false;
  }
  emitPhoneMusicSnapshot();
}

export async function togglePhoneMusicPlayPause(): Promise<void> {
  const eng = ensurePhoneEngine();
  if (!eng) return;
  if (!eng.activeTrackId) {
    if (eng.tracks.length > 0) {
      await playPhoneMusicTrack(eng.tracks[0].id);
    }
    return;
  }
  if (eng.isPlaying && !eng.audio.paused) {
    eng.audio.pause();
    eng.isPlaying = false;
    emitPhoneMusicSnapshot();
  } else {
    stopLiveAmbientMusic();
    ensurePhoneMusicAudioGraph(eng);
    try {
      await eng.audio.play();
      eng.isPlaying = true;
    } catch {
      eng.isPlaying = false;
    }
    emitPhoneMusicSnapshot();
  }
}

export async function nextPhoneMusicTrack(): Promise<void> {
  const eng = ensurePhoneEngine();
  if (!eng || eng.tracks.length === 0) return;
  const idx = eng.tracks.findIndex((t) => t.id === eng.activeTrackId);
  const nextIdx = idx >= 0 ? (idx + 1) % eng.tracks.length : 0;
  await playPhoneMusicTrack(eng.tracks[nextIdx].id);
}

export async function prevPhoneMusicTrack(): Promise<void> {
  const eng = ensurePhoneEngine();
  if (!eng || eng.tracks.length === 0) return;
  if (eng.audio.currentTime > 4) {
    eng.audio.currentTime = 0;
    eng.currentTimeSec = 0;
    emitPhoneMusicSnapshot();
    return;
  }
  const idx = eng.tracks.findIndex((t) => t.id === eng.activeTrackId);
  const prevIdx =
    idx >= 0
      ? (idx - 1 + eng.tracks.length) % eng.tracks.length
      : eng.tracks.length - 1;
  await playPhoneMusicTrack(eng.tracks[prevIdx].id);
}

export function seekPhoneMusicTo(seconds: number): void {
  const eng = phoneEngine;
  if (!eng || !eng.activeTrackId) return;
  const maxDur = Number.isFinite(eng.audio.duration)
    ? eng.audio.duration
    : eng.durationSec;
  const clamped = Math.max(0, maxDur > 0 ? Math.min(maxDur, seconds) : seconds);
  eng.audio.currentTime = clamped;
  eng.currentTimeSec = clamped;
  emitPhoneMusicSnapshot();
}

export function setPhoneMusicVolume(volume: number): void {
  const eng = ensurePhoneEngine();
  if (!eng) return;
  eng.volume = Math.max(0, Math.min(1, volume));
  syncEngineGains(eng);
  writeMusicPrefs(eng);
  emitPhoneMusicSnapshot();
}

export function setPhoneMusicLoop(loop: boolean): void {
  const eng = ensurePhoneEngine();
  if (!eng) return;
  eng.loop = loop;
  writeMusicPrefs(eng);
  emitPhoneMusicSnapshot();
}

export function setPhoneMusicMuted(muted: boolean): void {
  const eng = phoneEngine;
  if (!eng) return;
  eng.muted = muted;
  syncEngineGains(eng);
}

export function setPhoneMusicMonitorMuted(localMonitorMuted: boolean): void {
  const eng = ensurePhoneEngine();
  if (!eng) return;
  eng.localMonitorMuted = localMonitorMuted;
  syncEngineGains(eng);
  writeMusicPrefs(eng);
  emitPhoneMusicSnapshot();
}

export function removePhoneMusicTrack(trackId: string): void {
  const eng = phoneEngine;
  if (!eng) return;
  const target = eng.tracks.find((t) => t.id === trackId);
  if (!target) return;
  const remaining = eng.tracks.filter((t) => t.id !== trackId);
  const wasActive = eng.activeTrackId === trackId;
  const wasPlaying = eng.isPlaying;

  try {
    URL.revokeObjectURL(target.url);
  } catch {
    // Ignore revoke error
  }
  void deletePersistedMusicTrack(trackId);

  eng.tracks = remaining;
  if (wasActive) {
    eng.audio.pause();
    eng.audio.removeAttribute('src');
    eng.audio.load();
    eng.activeTrackId = null;
    eng.isPlaying = false;
    eng.currentTimeSec = 0;
    eng.durationSec = 0;
    if (wasPlaying && remaining.length > 0) {
      void playPhoneMusicTrack(remaining[0].id);
      return;
    }
  }
  emitPhoneMusicSnapshot();
}

export function stopPhoneMusic(clearPlaylist = false): void {
  const eng = phoneEngine;
  if (!eng) return;
  eng.audio.pause();
  eng.isPlaying = false;
  eng.activeTrackId = null;
  eng.currentTimeSec = 0;
  eng.durationSec = 0;
  try {
    eng.audio.currentTime = 0;
    eng.audio.removeAttribute('src');
    eng.audio.load();
  } catch {
    // Ignore when no media loaded
  }

  if (clearPlaylist) {
    eng.tracks.forEach((t) => {
      try {
        URL.revokeObjectURL(t.url);
      } catch {
        // Ignore
      }
    });
    eng.tracks = [];
    void clearAllPersistedMusicTracks();
  }
  emitPhoneMusicSnapshot();
}

