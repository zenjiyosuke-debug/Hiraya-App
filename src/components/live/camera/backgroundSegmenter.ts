import type { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

export type SegmenterStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface SegmentationMaskFrame {
  width: number;
  height: number;
  data: Uint8Array; // R8 grayscale mask (0 = background, 255 = person foreground)
}

let sharedSegmenterPromise: Promise<ImageSegmenter | null> | null = null;
let sharedSegmenterInstance: ImageSegmenter | null = null;

function isBenignTfliteLog(args: unknown[]): boolean {
  const first = args[0];
  const msg = typeof first === 'string' ? first : String(first ?? '');
  return (
    msg.startsWith('INFO:') ||
    msg.includes('Created TensorFlow Lite XNNPACK delegate')
  );
}

async function createSegmenterWithDelegate(
  ImageSegmenterCtor: typeof ImageSegmenter,
  vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
  delegate: 'GPU' | 'CPU'
): Promise<ImageSegmenter> {
  const g = globalThis as typeof globalThis & {
    Module?: { printErr?: (...args: unknown[]) => void; [key: string]: unknown };
  };
  const prevModule = g.Module;
  const origConsoleError = console.error;

  g.Module = {
    ...(prevModule ?? {}),
    printErr: (text: unknown) => {
      if (isBenignTfliteLog([text])) return;
      origConsoleError.call(console, text);
    },
  };
  console.error = (...args: unknown[]) => {
    if (isBenignTfliteLog(args)) return;
    origConsoleError.apply(console, args);
  };

  try {
    return await ImageSegmenterCtor.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/mediapipe/models/selfie_segmenter.tflite',
        delegate,
      },
      runningMode: 'VIDEO',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  } finally {
    console.error = origConsoleError;
    if (g.Module) {
      g.Module = prevModule;
    }
  }
}

export async function acquireBackgroundSegmenter(): Promise<{
  segmenter: ImageSegmenter | null;
  status: SegmenterStatus;
}> {
  if (sharedSegmenterInstance) {
    return { segmenter: sharedSegmenterInstance, status: 'ready' };
  }
  if (!sharedSegmenterPromise) {
    sharedSegmenterPromise = (async () => {
      try {
        const { FilesetResolver: FilesetResolverCtor, ImageSegmenter: ImageSegmenterCtor } =
          await import('@mediapipe/tasks-vision');
        const vision = await FilesetResolverCtor.forVisionTasks('/mediapipe/wasm');
        try {
          const gpu = await createSegmenterWithDelegate(
            ImageSegmenterCtor,
            vision,
            'GPU'
          );
          sharedSegmenterInstance = gpu;
          return gpu;
        } catch {
          const cpu = await createSegmenterWithDelegate(
            ImageSegmenterCtor,
            vision,
            'CPU'
          );
          sharedSegmenterInstance = cpu;
          return cpu;
        }
      } catch {
        sharedSegmenterPromise = null;
        return null;
      }
    })();
  }

  const inst = await sharedSegmenterPromise;
  if (inst) {
    return { segmenter: inst, status: 'ready' };
  }
  return { segmenter: null, status: 'error' };
}

/**
 * Reusable R8 mask extractor + temporal alpha stabilizer with zero per-frame
 * heap allocation once warmed up.
 */
export class BackgroundMaskProcessor {
  private inputCanvas: HTMLCanvasElement | null = null;
  private inputCtx: CanvasRenderingContext2D | null = null;
  private maskBuffer: Uint8Array | null = null;
  private prevMaskBuffer: Uint8Array | null = null;
  private maskW = 0;
  private maskH = 0;
  private maxDimension = 192;

  setMaxDimension(dim: number): void {
    this.maxDimension = Math.max(96, Math.min(256, Math.round(dim)));
  }

  processVideoFrame(
    segmenter: ImageSegmenter,
    video: HTMLVideoElement,
    nowMs: number
  ): SegmentationMaskFrame | null {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw <= 0 || vh <= 0 || video.readyState < 2) {
      return null;
    }

    if (!this.inputCanvas && typeof document !== 'undefined') {
      this.inputCanvas = document.createElement('canvas');
      this.inputCtx = this.inputCanvas.getContext('2d', {
        alpha: false,
        willReadFrequently: false,
      });
    }
    if (!this.inputCanvas || !this.inputCtx) return null;

    const scale = Math.min(1, this.maxDimension / Math.max(vw, vh));
    const dw = Math.max(48, Math.round((vw * scale) / 4) * 4);
    const dh = Math.max(48, Math.round((vh * scale) / 4) * 4);

    if (this.inputCanvas.width !== dw || this.inputCanvas.height !== dh) {
      this.inputCanvas.width = dw;
      this.inputCanvas.height = dh;
    }

    this.inputCtx.drawImage(video, 0, 0, dw, dh);

    const result = segmenter.segmentForVideo(this.inputCanvas, nowMs);
    const confMask = result.confidenceMasks?.[0];
    if (!confMask) {
      result.close();
      return null;
    }

    const mw = confMask.width;
    const mh = confMask.height;
    const len = mw * mh;

    if (!this.maskBuffer || this.maskW !== mw || this.maskH !== mh) {
      this.maskBuffer = new Uint8Array(len);
      this.prevMaskBuffer = new Uint8Array(len);
      this.maskW = mw;
      this.maskH = mh;
    }

    const floats = confMask.getAsFloat32Array();
    const out = this.maskBuffer;
    const prev = this.prevMaskBuffer!;

    // Soft threshold + temporal blend (0.68 current + 0.32 previous) prevents hair edge flicker
    for (let i = 0; i < len; i += 1) {
      const f = floats[i];
      // Smoothstep around 0.45 confidence
      const t = Math.max(0, Math.min(1, (f - 0.25) / 0.48));
      const soft = t * t * (3 - 2 * t);
      const q = Math.round(soft * 255);
      const blended = (q * 174 + prev[i] * 82) >> 8;
      out[i] = blended;
      prev[i] = blended;
    }

    result.close();

    return {
      width: mw,
      height: mh,
      data: out,
    };
  }

  dispose(): void {
    this.inputCanvas = null;
    this.inputCtx = null;
    this.maskBuffer = null;
    this.prevMaskBuffer = null;
    this.maskW = 0;
    this.maskH = 0;
  }
}
