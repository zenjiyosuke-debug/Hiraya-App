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

let chimeCtx: AudioContext | null = null;

/**
 * Plays a pleasant two-note notification bell chime when someone takes a live guest seat slot.
 */
export function playSeatJoinChime(): void {
  const Ctx = getAudioContextClass();
  if (!Ctx) return;

  try {
    if (!chimeCtx || chimeCtx.state === 'closed') {
      chimeCtx = new Ctx();
    }
    const ctx = chimeCtx;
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
  const Ctx = getAudioContextClass();
  if (!Ctx) return;

  try {
    if (!chimeCtx || chimeCtx.state === 'closed') {
      chimeCtx = new Ctx();
    }
    const ctx = chimeCtx;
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
  const Ctx = getAudioContextClass();
  if (!Ctx) return;

  try {
    if (!chimeCtx || chimeCtx.state === 'closed') {
      chimeCtx = new Ctx();
    }
    const ctx = chimeCtx;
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
  ctx: AudioContext;
  oscs: OscillatorNode[];
  timerId: number;
  masterGain: GainNode;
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
    st.masterGain.disconnect();
    if (st.ctx.state !== 'closed') {
      void st.ctx.close().catch(() => {});
    }
  } catch {
    // Ignore cleanup errors
  }
}

export function startLiveAmbientMusic(
  trackId: LiveAmbientTrack['id'],
  muted: boolean
): void {
  stopLiveAmbientMusic();
  const Ctx = getAudioContextClass();
  const track = LIVE_AMBIENT_TRACKS.find((t) => t.id === trackId);
  if (!Ctx || !track) return;

  try {
    const ctx = new Ctx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 0.055;
    masterGain.connect(ctx.destination);

    const oscs: OscillatorNode[] = [];
    track.freqs.slice(0, 2).forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = track.wave;
      osc.frequency.value = f * (idx === 0 ? 0.5 : 1);
      g.gain.value = idx === 0 ? 0.55 : 0.35;
      osc.connect(g);
      g.connect(masterGain);
      osc.start();
      oscs.push(osc);
    });

    let step = 0;
    const timerId = window.setInterval(() => {
      if (!ambientState || ambientState.ctx.state === 'closed') return;
      const targetFreq = track.freqs[step % track.freqs.length];
      step += 1;
      try {
        oscs[1]?.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.25);
      } catch {
        // Ignore
      }
    }, 1800);

    ambientState = { ctx, oscs, timerId, masterGain };
  } catch {
    // Ignore audio context startup failure
  }
}

export function setLiveAmbientMusicMuted(muted: boolean): void {
  if (!ambientState) return;
  try {
    ambientState.masterGain.gain.setTargetAtTime(
      muted ? 0 : 0.055,
      ambientState.ctx.currentTime,
      0.08
    );
  } catch {
    // Ignore
  }
}
