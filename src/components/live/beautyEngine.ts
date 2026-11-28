import type {
  FaceLandmarker,
  FilesetResolver,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import type {
  BeautyFilterConfig,
  CameraBackgroundConfig,
  ColorFilterConfig,
} from './liveSetupTypes';
import {
  DEFAULT_FACE_ANCHORS,
  FaceTrackerSmoothingState,
  extractDenseFaceAnchors,
  type FaceAnchors,
  type FaceBlendshapeState,
  type FacialRegionMap,
  type Vec2,
} from './camera/faceRegions';
import {
  renderVirtualBackgroundCanvas,
  resolveColorFilterPreset,
} from './camera/presetRegistry';
import type { SegmentationMaskFrame } from './camera/backgroundSegmenter';

export type {
  FaceAnchors,
  FaceBlendshapeState,
  FacialRegionMap,
  Vec2,
};
export { DEFAULT_FACE_ANCHORS, FaceTrackerSmoothingState };

export function isBeautyFilterNeutral(beauty?: BeautyFilterConfig): boolean {
  if (!beauty || !beauty.enabled) return true;
  const v = beauty.values;
  return (
    v.skinSmoothing <= 0.5 &&
    v.skinBrightness <= 0.5 &&
    Math.abs(v.skinTone - 50) <= 0.5 &&
    v.blemishRemoval <= 0.5 &&
    v.softGlow <= 0.5 &&
    !hasActiveFaceFeatures(beauty)
  );
}

export function hasActiveFaceFeatures(beauty?: BeautyFilterConfig): boolean {
  if (!beauty || !beauty.enabled) return false;
  const v = beauty.values;
  return (
    v.faceSlimming > 0.5 ||
    Math.abs(v.faceWidth - 50) > 0.5 ||
    v.jawline > 0.5 ||
    Math.abs(v.chinShape - 50) > 0.5 ||
    v.cheekAdjustment > 0.5 ||
    v.eyeEnlargement > 0.5 ||
    Math.abs(v.eyeShape - 50) > 0.5 ||
    v.eyeBrightness > 0.5 ||
    v.eyebrowEnhancement > 0.5 ||
    v.noseSlimming > 0.5 ||
    Math.abs(v.noseShape - 50) > 0.5 ||
    Math.abs(v.lipSize - 50) > 0.5 ||
    Math.abs(v.lipShape - 50) > 0.5 ||
    v.foundation > 0.5 ||
    v.blush > 0.5 ||
    v.eyeliner > 0.5 ||
    v.eyeshadow > 0.5 ||
    v.lipstick > 0.5 ||
    v.naturalMakeup > 0.5 ||
    v.glamourMakeup > 0.5
  );
}

export type LandmarkerStatus = 'idle' | 'loading' | 'ready' | 'fallback' | 'error';

export type BeforeAfterMode = 'off' | 'original' | 'split';

export function extractFaceAnchors(
  landmarks: NormalizedLandmark[] | undefined,
  prev?: FaceAnchors,
  smoothingState?: FaceTrackerSmoothingState,
  nowMs?: number
): FaceAnchors {
  return extractDenseFaceAnchors(
    landmarks,
    prev,
    smoothingState,
    nowMs,
    undefined,
    undefined
  );
}

let sharedDetectCanvas: HTMLCanvasElement | null = null;
let sharedDetectCtx: CanvasRenderingContext2D | null = null;
const defaultSmoothingState = new FaceTrackerSmoothingState();

export function detectFaceAnchorsFromVideo(
  landmarker: FaceLandmarker,
  video: HTMLVideoElement,
  prev: FaceAnchors,
  now: number,
  smoothingState: FaceTrackerSmoothingState = defaultSmoothingState,
  maxDetectDimension = 192
): FaceAnchors {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw > maxDetectDimension || vh > maxDetectDimension) {
    if (!sharedDetectCanvas && typeof document !== 'undefined') {
      sharedDetectCanvas = document.createElement('canvas');
      sharedDetectCtx = sharedDetectCanvas.getContext('2d', {
        alpha: false,
        willReadFrequently: false,
      });
    }
    if (sharedDetectCanvas && sharedDetectCtx) {
      const scale = maxDetectDimension / Math.max(vw, vh);
      const dw = Math.max(48, Math.round(vw * scale));
      const dh = Math.max(48, Math.round(vh * scale));
      if (sharedDetectCanvas.width !== dw || sharedDetectCanvas.height !== dh) {
        sharedDetectCanvas.width = dw;
        sharedDetectCanvas.height = dh;
      }
      sharedDetectCtx.drawImage(video, 0, 0, dw, dh);
      const res = landmarker.detectForVideo(sharedDetectCanvas, now);
      return extractDenseFaceAnchors(
        res.faceLandmarks?.[0],
        prev,
        smoothingState,
        now,
        res.facialTransformationMatrixes?.[0],
        res.faceBlendshapes?.[0]?.categories
      );
    }
  }
  const res = landmarker.detectForVideo(video, now);
  return extractDenseFaceAnchors(
    res.faceLandmarks?.[0],
    prev,
    smoothingState,
    now,
    res.facialTransformationMatrixes?.[0],
    res.faceBlendshapes?.[0]?.categories
  );
}

let sharedLandmarkerPromise: Promise<FaceLandmarker | null> | null = null;
let sharedLandmarkerInstance: FaceLandmarker | null = null;

function isBenignTfliteLog(args: unknown[]): boolean {
  const first = args[0];
  const msg = typeof first === 'string' ? first : String(first ?? '');
  return (
    msg.startsWith('INFO:') ||
    msg.includes('Created TensorFlow Lite XNNPACK delegate')
  );
}

async function createFaceLandmarkerWithDelegate(
  FaceLandmarkerCtor: typeof FaceLandmarker,
  vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
  delegate: 'GPU' | 'CPU'
): Promise<FaceLandmarker> {
  const g = globalThis as typeof globalThis & {
    Module?: { printErr?: (...args: unknown[]) => void; [key: string]: unknown };
  };
  const prevModule = g.Module;
  const origConsoleError = console.error;

  const filteredErr = (...args: unknown[]) => {
    if (isBenignTfliteLog(args)) {
      return;
    }
    origConsoleError.apply(console, args);
  };

  g.Module = {
    ...(prevModule ?? {}),
    printErr: (text: unknown) => {
      if (isBenignTfliteLog([text])) {
        return;
      }
      origConsoleError.call(console, text);
    },
  };
  console.error = filteredErr;

  try {
    return await FaceLandmarkerCtor.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/mediapipe/models/face_landmarker.task',
        delegate,
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.48,
      minFacePresenceConfidence: 0.48,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    });
  } finally {
    console.error = origConsoleError;
    if (g.Module) {
      g.Module = prevModule;
    }
  }
}

export async function acquireFaceLandmarker(): Promise<{
  landmarker: FaceLandmarker | null;
  status: LandmarkerStatus;
  message?: string;
}> {
  if (sharedLandmarkerInstance) {
    return { landmarker: sharedLandmarkerInstance, status: 'ready' };
  }
  if (!sharedLandmarkerPromise) {
    sharedLandmarkerPromise = (async () => {
      try {
        const { FaceLandmarker: FaceLandmarkerCtor, FilesetResolver: FilesetResolverCtor } =
          await import('@mediapipe/tasks-vision');
        const vision = await FilesetResolverCtor.forVisionTasks('/mediapipe/wasm');
        try {
          const gpuInstance = await createFaceLandmarkerWithDelegate(
            FaceLandmarkerCtor,
            vision,
            'GPU'
          );
          sharedLandmarkerInstance = gpuInstance;
          return gpuInstance;
        } catch {
          const cpuInstance = await createFaceLandmarkerWithDelegate(
            FaceLandmarkerCtor,
            vision,
            'CPU'
          );
          sharedLandmarkerInstance = cpuInstance;
          return cpuInstance;
        }
      } catch {
        sharedLandmarkerPromise = null;
        return null;
      }
    })();
  }

  const inst = await sharedLandmarkerPromise;
  if (inst) {
    return { landmarker: inst, status: 'ready' };
  }
  return {
    landmarker: null,
    status: 'fallback',
    message: 'Face landmark tracking unavailable on this device; beauty shaders remain active.',
  };
}

// ============================================================================
// WEBGL2 REAL-TIME BEAUTY + BACKGROUND SEGMENTATION + COLOR LUT ENGINE
// ============================================================================

const BLUR_VERTEX_SRC = `#version 300 es
precision highp float;
in vec2 aPos;
in vec2 aTex;
uniform float uFlipY;
out vec2 vUv;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
  vUv = vec2(aTex.x, uFlipY > 0.5 ? 1.0 - aTex.y : aTex.y);
}
`;

const BLUR_FRAGMENT_SRC = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uSourceTex;
uniform vec2 uBlurDir;
out vec4 outColor;
void main() {
  vec3 sum = texture(uSourceTex, vUv).rgb * 0.227027;
  sum += texture(uSourceTex, clamp(vUv + uBlurDir * 1.3846, 0.001, 0.999)).rgb * 0.316216;
  sum += texture(uSourceTex, clamp(vUv - uBlurDir * 1.3846, 0.001, 0.999)).rgb * 0.316216;
  sum += texture(uSourceTex, clamp(vUv + uBlurDir * 3.2307, 0.001, 0.999)).rgb * 0.070270;
  sum += texture(uSourceTex, clamp(vUv - uBlurDir * 3.2307, 0.001, 0.999)).rgb * 0.070270;
  outColor = vec4(sum, 1.0);
}
`;

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 aPos;
in vec2 aTex;

uniform vec2 uCoverScale;
uniform float uMirror;
uniform float uRawMode;
uniform float uHasFace;

uniform vec2 uFaceCenter;
uniform float uFaceWidth;
uniform float uFaceHeight;
uniform vec2 uLeftEye;
uniform vec2 uRightEye;
uniform float uEyeWidth;
uniform vec2 uNoseTip;
uniform vec2 uMouthCenter;
uniform vec2 uLeftCheek;
uniform vec2 uRightCheek;
uniform vec2 uChin;

// Normalized reshape uniforms
uniform float uFaceSlim;     // 0..1
uniform float uFaceWidthAdj; // -0.5..0.5
uniform float uJawline;      // 0..1
uniform float uChinShape;    // -0.5..0.5
uniform float uCheekAdj;     // 0..1
uniform float uEyeEnlarge;   // 0..1
uniform float uEyeShape;     // -0.5..0.5
uniform float uNoseSlim;     // 0..1
uniform float uNoseShape;    // -0.5..0.5
uniform float uLipSize;      // -0.5..0.5
uniform float uLipShape;     // -0.5..0.5

out vec2 vUv;
out vec2 vRawUv;
out vec2 vScreenUv;

vec2 toCoverUv(vec2 uv) {
  vec2 centered = (uv - 0.5) * uCoverScale + 0.5;
  if (uMirror > 0.5) {
    centered.x = 1.0 - centered.x;
  }
  return centered;
}

vec2 radialScale(vec2 uv, vec2 center, float radius, float strength) {
  vec2 d = uv - center;
  float dist = length(d);
  if (dist < radius && dist > 0.0001) {
    float k = 1.0 - dist / radius;
    float factor = 1.0 - strength * k * k;
    return center + d * factor;
  }
  return uv;
}

vec2 horizontalPull(vec2 uv, vec2 targetCenter, float radiusX, float radiusY, float strength) {
  vec2 d = uv - targetCenter;
  float nx = d.x / max(radiusX, 0.01);
  float ny = d.y / max(radiusY, 0.01);
  float d2 = nx * nx + ny * ny;
  if (d2 < 1.0) {
    float weight = (1.0 - d2);
    weight = weight * weight;
    float dir = sign(uv.x - uFaceCenter.x);
    return vec2(uv.x + dir * strength * weight, uv.y);
  }
  return uv;
}

void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
  vScreenUv = aTex;
  vec2 baseUv = toCoverUv(aTex);
  vRawUv = baseUv;

  if (uRawMode > 0.5 || uHasFace < 0.5) {
    vUv = baseUv;
    return;
  }

  vec2 uv = baseUv;
  float fw = max(uFaceWidth, 0.16);
  float fh = max(uFaceHeight, 0.22);

  if (uEyeEnlarge > 0.005) {
    float er = max(uEyeWidth * 1.45, 0.055);
    uv = radialScale(uv, uLeftEye, er, uEyeEnlarge * 0.28);
    uv = radialScale(uv, uRightEye, er, uEyeEnlarge * 0.28);
  }
  if (abs(uEyeShape) > 0.01) {
    float er = max(uEyeWidth * 1.35, 0.05);
    float dL = length(uv - uLeftEye);
    if (dL < er) {
      float w = 1.0 - dL / er;
      uv.y += uEyeShape * 0.014 * w * w;
    }
    float dR = length(uv - uRightEye);
    if (dR < er) {
      float w = 1.0 - dR / er;
      uv.y += uEyeShape * 0.014 * w * w;
    }
  }

  float slimCombined = uFaceSlim * 0.032 - uFaceWidthAdj * 0.028;
  if (abs(slimCombined) > 0.0005) {
    uv = horizontalPull(uv, uLeftCheek, fw * 0.36, fh * 0.42, slimCombined);
    uv = horizontalPull(uv, uRightCheek, fw * 0.36, fh * 0.42, slimCombined);
  }
  if (uJawline > 0.005) {
    vec2 jawL = mix(uLeftCheek, uChin, 0.45);
    vec2 jawR = mix(uRightCheek, uChin, 0.45);
    uv = horizontalPull(uv, jawL, fw * 0.32, fh * 0.28, uJawline * 0.026);
    uv = horizontalPull(uv, jawR, fw * 0.32, fh * 0.28, uJawline * 0.026);
  }
  if (uCheekAdj > 0.005) {
    uv = radialScale(uv, uLeftCheek, fw * 0.26, -uCheekAdj * 0.08);
    uv = radialScale(uv, uRightCheek, fw * 0.26, -uCheekAdj * 0.08);
  }
  if (abs(uChinShape) > 0.01) {
    float cr = fw * 0.34;
    float dc = length(uv - uChin);
    if (dc < cr) {
      float w = 1.0 - dc / cr;
      uv.y -= uChinShape * 0.022 * w * w;
    }
  }

  if (uNoseSlim > 0.005) {
    vec2 nL = uNoseTip + vec2(-fw * 0.09, 0.0);
    vec2 nR = uNoseTip + vec2(fw * 0.09, 0.0);
    uv = horizontalPull(uv, nL, fw * 0.14, fh * 0.14, uNoseSlim * 0.016);
    uv = horizontalPull(uv, nR, fw * 0.14, fh * 0.14, uNoseSlim * 0.016);
  }
  if (abs(uNoseShape) > 0.01) {
    float nr = fw * 0.16;
    float dn = length(uv - uNoseTip);
    if (dn < nr) {
      float w = 1.0 - dn / nr;
      uv.y += uNoseShape * 0.014 * w * w;
    }
  }

  if (abs(uLipSize) > 0.01) {
    uv = radialScale(uv, uMouthCenter, fw * 0.24, uLipSize * 0.22);
  }
  if (abs(uLipShape) > 0.01) {
    vec2 mL = uMouthCenter + vec2(-fw * 0.14, 0.0);
    vec2 mR = uMouthCenter + vec2(fw * 0.14, 0.0);
    float mr = fw * 0.12;
    float dL = length(uv - mL);
    if (dL < mr) {
      uv.y += uLipShape * 0.014 * pow(1.0 - dL / mr, 2.0);
    }
    float dR = length(uv - mR);
    if (dR < mr) {
      uv.y += uLipShape * 0.014 * pow(1.0 - dR / mr, 2.0);
    }
  }

  vUv = clamp(uv, 0.001, 0.999);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision mediump float;

in vec2 vUv;
in vec2 vRawUv;
in vec2 vScreenUv;

uniform sampler2D uTex;
uniform sampler2D uSegMaskTex;
uniform sampler2D uBlurBgTex;
uniform sampler2D uVirtualBgTex;
uniform sampler2D uOverlayTex;

uniform vec2 uTexelSize;
uniform float uRawMode;
uniform float uBeautyActive;
uniform float uSplitX; // < 0 means off, 0..1 means split line
uniform float uHasFace;
uniform float uBgMode; // 0=off, 1=blur, 2=virtual image
uniform float uBgBlurStrength;
uniform float uHasSegMask;
uniform float uHasVirtualBg;
uniform float uHasOverlay;

// Color preset uniforms
uniform vec3 uColorGain;     // x = brightness, y = contrast, z = saturation
uniform vec4 uColorPresetA;  // x = addBright, y = contrastMul, z = satMul, w = warmth
uniform vec3 uColorPresetB;  // x = tintMagenta, y = vignette, z = active (0..1)

uniform vec2 uFaceCenter;
uniform float uFaceWidth;
uniform float uFaceHeight;
uniform vec2 uLeftEye;
uniform vec2 uRightEye;
uniform float uEyeWidth;
uniform float uEyeAngle;
uniform vec2 uEyeOpenness;   // x = left (0..1), y = right (0..1)
uniform vec2 uLeftBrow;
uniform vec2 uRightBrow;
uniform vec2 uMouthCenter;
uniform vec2 uUpperLip;
uniform vec2 uLowerLip;
uniform vec2 uMouthInner;
uniform float uMouthWidth;
uniform float uMouthOpenRatio;
uniform vec2 uLeftCheek;
uniform vec2 uRightCheek;
uniform float uSmileAmount;
uniform vec2 uJawLeft;
uniform vec2 uJawRight;

// Color & makeup uniforms (0..1)
uniform float uSkinSmooth;
uniform float uSkinBright;
uniform float uSkinTone;      // -0.5..0.5
uniform float uBlemish;
uniform float uSoftGlow;
uniform float uEyeBright;
uniform float uBrowEnhance;
uniform float uFoundation;
uniform float uBlush;
uniform float uEyeliner;
uniform float uEyeshadow;
uniform float uLipstick;
uniform float uNaturalMakeup;
uniform float uGlamourMakeup;
uniform float uJawContour;

out vec4 outColor;

float rotatedEllipseMask(vec2 uv, vec2 center, vec2 radii, float angle, float feather) {
  vec2 d = uv - center;
  float ca = cos(-angle);
  float sa = sin(-angle);
  vec2 rd = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca);
  float dist = length(rd / max(radii, vec2(0.004)));
  return 1.0 - smoothstep(1.0 - feather, 1.0, dist);
}

float ellipseMask(vec2 uv, vec2 center, vec2 radii, float feather) {
  vec2 d = (uv - center) / max(radii, vec2(0.004));
  float dist = length(d);
  return 1.0 - smoothstep(1.0 - feather, 1.0, dist);
}

vec3 applyColorGrading(vec3 col, vec2 screenUv) {
  if (abs(uColorGain.x - 1.0) > 0.005) col *= uColorGain.x;
  if (abs(uColorGain.y - 1.0) > 0.005) col = (col - 0.5) * uColorGain.y + 0.5;
  if (abs(uColorGain.z - 1.0) > 0.005) {
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, uColorGain.z);
  }

  if (uColorPresetB.z > 0.005) {
    vec3 graded = col + uColorPresetA.x;
    graded = (graded - 0.5) * uColorPresetA.y + 0.5;
    float luma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
    graded = mix(vec3(luma), graded, uColorPresetA.z);
    graded.r += uColorPresetA.w * 0.36 + uColorPresetB.x * 0.25;
    graded.g -= uColorPresetB.x * 0.14;
    graded.b -= uColorPresetA.w * 0.36 - uColorPresetB.x * 0.18;
    float vigDist = length(screenUv - 0.5) * 1.414;
    float vig = 1.0 - smoothstep(0.42, 1.08, vigDist) * uColorPresetB.y;
    graded *= vig;
    col = mix(col, clamp(graded, 0.0, 1.0), uColorPresetB.z);
  }
  return clamp(col, 0.0, 1.0);
}

vec3 compositeOverlay(vec3 col, vec2 screenUv) {
  if (uHasOverlay > 0.5) {
    vec4 ov = texture(uOverlayTex, screenUv);
    col = mix(col, ov.rgb, clamp(ov.a, 0.0, 1.0));
  }
  return col;
}

void main() {
  float screenX = vScreenUv.x;

  if (uRawMode > 0.5) {
    vec3 rawCol = applyColorGrading(texture(uTex, vRawUv).rgb, vScreenUv);
    outColor = vec4(compositeOverlay(rawCol, vScreenUv), 1.0);
    return;
  }

  if (uSplitX >= 0.0 && screenX < uSplitX) {
    if (abs(screenX - uSplitX) < 0.0035) {
      outColor = vec4(0.96, 0.82, 0.44, 1.0);
      return;
    }
    outColor = vec4(texture(uTex, vRawUv).rgb, 1.0);
    return;
  }
  if (uSplitX >= 0.0 && abs(screenX - uSplitX) < 0.0035) {
    outColor = vec4(0.96, 0.82, 0.44, 1.0);
    return;
  }

  vec3 center = texture(uTex, vUv).rgb;
  vec3 col = center;

  if (uBeautyActive > 0.5) {
    // 1. Frequency-Separation Edge-Preserving Skin Smoothing (avoids plastic skin)
    float smoothAmt = clamp(uSkinSmooth * 0.78 + uBlemish * 0.48 + uFoundation * 0.25, 0.0, 1.0);
    if (smoothAmt > 0.01) {
      vec2 stepUv = uTexelSize * (1.5 + smoothAmt * 2.5);
      vec3 sum = center * 1.4;
      float wSum = 1.4;
      float sigma = 0.08 + smoothAmt * 0.14;
      float invSigmaSq = 1.0 / (sigma * sigma);

      vec2 sampleOffsets[8] = vec2[8](
        vec2(-1.0, -1.0), vec2(1.0, -1.0),
        vec2(-1.0,  1.0), vec2(1.0,  1.0),
        vec2(0.0, -1.35), vec2(0.0,  1.35),
        vec2(-1.35, 0.0), vec2(1.35, 0.0)
      );
      for (int i = 0; i < 8; i++) {
        vec3 s = texture(uTex, clamp(vUv + sampleOffsets[i] * stepUv, 0.001, 0.999)).rgb;
        float diff = dot(abs(s - center), vec3(0.3333));
        float d2 = (diff * diff) * invSigmaSq;
        float w = max(0.0, 1.0 - d2 * 0.65);
        w = w * w;
        sum += s * w;
        wSum += w;
      }

      vec3 lowFreq = sum / wSum;
      vec3 highFreq = center - lowFreq;
      // Preserve natural micro-pore sharpness while suppressing blotches
      float detailRetention = mix(0.28, 0.12, uSkinSmooth);
      vec3 naturalSmoothed = lowFreq + clamp(highFreq, vec3(-0.045), vec3(0.045)) * detailRetention;
      float skinLikelihood = smoothstep(0.02, 0.18, center.r - center.b * 0.55);
      float blendW = smoothAmt * mix(0.38, 0.85, skinLikelihood);
      col = mix(col, clamp(naturalSmoothed, 0.0, 1.0), blendW);
    }

    // 2. Skin brightness & warm/cool complexion balance
    if (uSkinBright > 0.005) {
      float lift = uSkinBright * 0.22;
      col = col + lift * (1.0 - col) * 0.72;
    }
    if (abs(uSkinTone) > 0.005) {
      col.r = clamp(col.r + uSkinTone * 0.08, 0.0, 1.0);
      col.b = clamp(col.b - uSkinTone * 0.07, 0.0, 1.0);
      col.g = clamp(col.g + uSkinTone * 0.02, 0.0, 1.0);
    }

    // 3. Soft glow halation
    if (uSoftGlow > 0.005) {
      vec2 gStep = uTexelSize * 5.5;
      vec3 glowAcc = (
        texture(uTex, clamp(vUv + vec2(-gStep.x, -gStep.y), 0.001, 0.999)).rgb +
        texture(uTex, clamp(vUv + vec2( gStep.x, -gStep.y), 0.001, 0.999)).rgb +
        texture(uTex, clamp(vUv + vec2(-gStep.x,  gStep.y), 0.001, 0.999)).rgb +
        texture(uTex, clamp(vUv + vec2( gStep.x,  gStep.y), 0.001, 0.999)).rgb
      ) * 0.25;
      vec3 screenGlow = 1.0 - (1.0 - col) * (1.0 - glowAcc * 0.52);
      col = mix(col, screenGlow, uSoftGlow * 0.4);
    }

    // 4. Anatomical Facial Region Makeup
    if (uHasFace > 0.5) {
      float fw = max(uFaceWidth, 0.16);
      float fh = max(uFaceHeight, 0.22);
      float ew = max(uEyeWidth, 0.05);
      float mw = max(uMouthWidth, 0.06);

      // Foundation radiance inside face oval
      float effFoundation = clamp(uFoundation + uNaturalMakeup * 0.4 + uGlamourMakeup * 0.45, 0.0, 1.0);
      if (effFoundation > 0.01) {
        float faceMask = rotatedEllipseMask(vUv, uFaceCenter, vec2(fw * 0.46, fh * 0.5), uEyeAngle, 0.55);
        vec3 porcelain = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(1.06, 1.01, 0.98), 0.18);
        col = mix(col, porcelain + 0.04, faceMask * effFoundation * 0.4);
      }

      // Subtle cheekbone & jawline contour sculpt
      if (uJawContour > 0.01) {
        float jL = rotatedEllipseMask(vUv, uJawLeft, vec2(fw * 0.18, fh * 0.2), uEyeAngle + 0.35, 0.72);
        float jR = rotatedEllipseMask(vUv, uJawRight, vec2(fw * 0.18, fh * 0.2), uEyeAngle - 0.35, 0.72);
        float jm = max(jL, jR);
        col = mix(col, col * vec3(0.86, 0.84, 0.83), jm * uJawContour * 0.32);
      }

      // Eye brightness + natural catchlight (attenuated automatically when blinking)
      if (uEyeBright > 0.01) {
        float mL = rotatedEllipseMask(vUv, uLeftEye, vec2(ew * 0.62, ew * 0.36), uEyeAngle, 0.45) * smoothstep(0.12, 0.55, uEyeOpenness.x);
        float mR = rotatedEllipseMask(vUv, uRightEye, vec2(ew * 0.62, ew * 0.36), uEyeAngle, 0.45) * smoothstep(0.12, 0.55, uEyeOpenness.y);
        float em = max(mL, mR);
        vec3 crisp = (col - 0.5) * (1.0 + uEyeBright * 0.34) + 0.5 + uEyeBright * 0.06;
        col = mix(col, clamp(crisp, 0.0, 1.0), em * 0.78);
      }

      // Eyebrow enhancement following brow orientation
      float effBrow = clamp(uBrowEnhance + uGlamourMakeup * 0.35, 0.0, 1.0);
      if (effBrow > 0.01) {
        float bL = rotatedEllipseMask(vUv, uLeftBrow, vec2(ew * 0.76, ew * 0.2), uEyeAngle - 0.08, 0.55);
        float bR = rotatedEllipseMask(vUv, uRightBrow, vec2(ew * 0.76, ew * 0.2), uEyeAngle + 0.08, 0.55);
        float bm = max(bL, bR);
        col = mix(col, col * (1.0 - effBrow * 0.28), bm * 0.72);
      }

      // Angled Eyeshadow & Eyeliner (fades naturally when eyelid closes)
      float effShadow = clamp(uEyeshadow + uNaturalMakeup * 0.22 + uGlamourMakeup * 0.6, 0.0, 1.0);
      if (effShadow > 0.01) {
        vec2 upDir = vec2(-sin(uEyeAngle), -cos(uEyeAngle));
        vec2 shL = uLeftEye + upDir * ew * 0.26;
        vec2 shR = uRightEye + upDir * ew * 0.26;
        float smL = rotatedEllipseMask(vUv, shL, vec2(ew * 0.72, ew * 0.32), uEyeAngle, 0.62) * mix(0.45, 1.0, uEyeOpenness.x);
        float smR = rotatedEllipseMask(vUv, shR, vec2(ew * 0.72, ew * 0.32), uEyeAngle, 0.62) * mix(0.45, 1.0, uEyeOpenness.y);
        float sm = max(smL, smR);
        vec3 shadowColor = mix(vec3(0.76, 0.48, 0.62), vec3(0.58, 0.26, 0.68), uGlamourMakeup);
        col = mix(col, col * 0.68 + shadowColor * 0.36, sm * effShadow * 0.44);
      }

      float effLiner = clamp(uEyeliner + uGlamourMakeup * 0.55, 0.0, 1.0);
      if (effLiner > 0.01) {
        vec2 upDir = vec2(-sin(uEyeAngle), -cos(uEyeAngle));
        vec2 lnL = uLeftEye + upDir * ew * 0.14;
        vec2 lnR = uRightEye + upDir * ew * 0.14;
        float lmL = rotatedEllipseMask(vUv, lnL, vec2(ew * 0.64, ew * 0.11), uEyeAngle, 0.58) * smoothstep(0.15, 0.6, uEyeOpenness.x);
        float lmR = rotatedEllipseMask(vUv, lnR, vec2(ew * 0.64, ew * 0.11), uEyeAngle, 0.58) * smoothstep(0.15, 0.6, uEyeOpenness.y);
        float lm = max(lmL, lmR);
        col = mix(col, col * 0.36, lm * effLiner * 0.58);
      }

      // Angled cheekbone blush (gently boosted when smiling)
      float effBlush = clamp((uBlush + uNaturalMakeup * 0.35 + uGlamourMakeup * 0.4) * (1.0 + uSmileAmount * 0.18), 0.0, 1.0);
      if (effBlush > 0.01) {
        float cL = rotatedEllipseMask(vUv, uLeftCheek, vec2(fw * 0.17, fh * 0.1), uEyeAngle - 0.18, 0.78);
        float cR = rotatedEllipseMask(vUv, uRightCheek, vec2(fw * 0.17, fh * 0.1), uEyeAngle + 0.18, 0.78);
        float cm = max(cL, cR);
        vec3 roseTint = vec3(0.96, 0.42, 0.58);
        col = mix(col, mix(col, roseTint, 0.35), cm * effBlush * 0.48);
      }

      // Anatomically split Upper & Lower Lip Tint — excludes open mouth cavity so teeth are never tinted!
      float effLip = clamp(uLipstick + uNaturalMakeup * 0.28 + uGlamourMakeup * 0.62, 0.0, 1.0);
      if (effLip > 0.01) {
        float uLipM = rotatedEllipseMask(vUv, uUpperLip, vec2(mw * 0.48, mw * 0.16), uEyeAngle, 0.55);
        float lLipM = rotatedEllipseMask(vUv, uLowerLip, vec2(mw * 0.46, mw * 0.18), uEyeAngle, 0.55);
        float lipM = max(uLipM, lLipM);
        if (uMouthOpenRatio > 0.08) {
          float cavityM = rotatedEllipseMask(
            vUv,
            uMouthInner,
            vec2(mw * 0.36, max(0.008, mw * 0.26 * uMouthOpenRatio)),
            uEyeAngle,
            0.35
          );
          lipM *= (1.0 - cavityM);
        }
        vec3 lipShade = mix(vec3(0.88, 0.32, 0.48), vec3(0.76, 0.14, 0.38), uGlamourMakeup);
        vec3 tintedLip = mix(col, col * 0.45 + lipShade * 0.62, 0.75);
        col = mix(col, tintedLip, lipM * effLip * 0.72);
      }
    }
  }

  // 5. Person-vs-Background Compositing (Blur Bokeh or Virtual Background)
  if (uBgMode > 0.5 && uHasSegMask > 0.5) {
    float fgMask = texture(uSegMaskTex, vRawUv).r;
    // Soft alpha feathering prevents harsh edge halos
    fgMask = smoothstep(0.18, 0.82, fgMask);
    vec3 bgCol = col;
    if (uBgMode < 1.5) {
      vec3 blurredBg = texture(uBlurBgTex, vec2(vRawUv.x, 1.0 - vRawUv.y)).rgb;
      bgCol = mix(col, blurredBg, clamp(uBgBlurStrength, 0.0, 1.0));
    } else if (uHasVirtualBg > 0.5) {
      bgCol = texture(uVirtualBgTex, vScreenUv).rgb;
    }
    col = mix(bgCol, col, fgMask);
  }

  // 6. GPU Preset Color Filter Grading + 3D Sticker Overlay Compositing
  col = applyColorGrading(col, vScreenUv);
  col = compositeOverlay(col, vScreenUv);

  outColor = vec4(col, 1.0);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to create WebGL shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Shader compile error';
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const program = gl.createProgram();
  if (!program) throw new Error('Unable to create WebGL program');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'Program link error';
    gl.deleteProgram(program);
    throw new Error(info);
  }
  return program;
}

export class BeautyWebGLRenderer {
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private blurProgram: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private ibo: WebGLBuffer | null = null;
  private quadVao: WebGLVertexArrayObject | null = null;
  private quadVbo: WebGLBuffer | null = null;
  private blurQuadVao: WebGLVertexArrayObject | null = null;

  private texture: WebGLTexture | null = null;
  private segMaskTex: WebGLTexture | null = null;
  private virtualBgTex: WebGLTexture | null = null;
  private overlayTex: WebGLTexture | null = null;

  private blurTexA: WebGLTexture | null = null;
  private blurTexB: WebGLTexture | null = null;
  private blurFboA: WebGLFramebuffer | null = null;
  private blurFboB: WebGLFramebuffer | null = null;
  private blurW = 0;
  private blurH = 0;

  private hasSegMaskUploaded = false;
  private hasVirtualBgUploaded = false;
  private lastVirtualBgKey = '';
  private customBgImg: HTMLImageElement | null = null;
  private customBgUrl = '';

  private indexCount = 0;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private blurUniforms: Record<string, WebGLUniformLocation | null> = {};
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 unavailable');
    }
    this.gl = gl;
    this.program = createProgram(gl, VERTEX_SHADER_SRC, FRAGMENT_SHADER_SRC);
    this.blurProgram = createProgram(gl, BLUR_VERTEX_SRC, BLUR_FRAGMENT_SRC);

    // 32x32 adaptive grid mesh for smooth real-time landmark warping
    const gridN = 32;
    const verts: number[] = [];
    for (let y = 0; y <= gridN; y += 1) {
      const v = y / gridN;
      const py = 1 - 2 * v;
      for (let x = 0; x <= gridN; x += 1) {
        const u = x / gridN;
        const px = -1 + 2 * u;
        verts.push(px, py, u, v);
      }
    }
    const indices: number[] = [];
    for (let y = 0; y < gridN; y += 1) {
      for (let x = 0; x < gridN; x += 1) {
        const i0 = y * (gridN + 1) + x;
        const i1 = i0 + 1;
        const i2 = i0 + (gridN + 1);
        const i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
    this.indexCount = indices.length;

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const ibo = gl.createBuffer();
    const quadVao = gl.createVertexArray();
    const quadVbo = gl.createBuffer();
    const blurQuadVao = gl.createVertexArray();
    const tex = gl.createTexture();
    const segTex = gl.createTexture();
    const vbgTex = gl.createTexture();
    const ovTex = gl.createTexture();
    const bTexA = gl.createTexture();
    const bTexB = gl.createTexture();
    const bFboA = gl.createFramebuffer();
    const bFboB = gl.createFramebuffer();

    if (
      !vao ||
      !vbo ||
      !ibo ||
      !quadVao ||
      !quadVbo ||
      !blurQuadVao ||
      !tex ||
      !segTex ||
      !vbgTex ||
      !ovTex ||
      !bTexA ||
      !bTexB ||
      !bFboA ||
      !bFboB
    ) {
      throw new Error('WebGL resource allocation failed');
    }

    this.vao = vao;
    this.vbo = vbo;
    this.ibo = ibo;
    this.quadVao = quadVao;
    this.quadVbo = quadVbo;
    this.blurQuadVao = blurQuadVao;
    this.texture = tex;
    this.segMaskTex = segTex;
    this.virtualBgTex = vbgTex;
    this.overlayTex = ovTex;
    this.blurTexA = bTexA;
    this.blurTexB = bTexB;
    this.blurFboA = bFboA;
    this.blurFboB = bFboB;

    const aPos = gl.getAttribLocation(this.program, 'aPos');
    const aTex = gl.getAttribLocation(this.program, 'aTex');

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aTex);
    gl.vertexAttribPointer(aTex, 2, gl.FLOAT, false, 16, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array(indices),
      gl.STATIC_DRAW
    );

    const quadData = new Float32Array([
      -1,  1, 0, 0,
      -1, -1, 0, 1,
       1,  1, 1, 0,
       1, -1, 1, 1,
    ]);

    gl.bindVertexArray(quadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aTex);
    gl.vertexAttribPointer(aTex, 2, gl.FLOAT, false, 16, 8);

    const bPos = gl.getAttribLocation(this.blurProgram, 'aPos');
    const bTexAttr = gl.getAttribLocation(this.blurProgram, 'aTex');
    gl.bindVertexArray(blurQuadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.enableVertexAttribArray(bPos);
    gl.vertexAttribPointer(bPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(bTexAttr);
    gl.vertexAttribPointer(bTexAttr, 2, gl.FLOAT, false, 16, 8);

    const initLinearTex = (t: WebGLTexture) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    };
    initLinearTex(tex);
    initLinearTex(segTex);
    initLinearTex(vbgTex);
    initLinearTex(ovTex);
    initLinearTex(bTexA);
    initLinearTex(bTexB);

    const names = [
      'uTex',
      'uSegMaskTex',
      'uBlurBgTex',
      'uVirtualBgTex',
      'uOverlayTex',
      'uTexelSize',
      'uCoverScale',
      'uMirror',
      'uRawMode',
      'uBeautyActive',
      'uSplitX',
      'uHasFace',
      'uBgMode',
      'uBgBlurStrength',
      'uHasSegMask',
      'uHasVirtualBg',
      'uHasOverlay',
      'uColorGain',
      'uColorPresetA',
      'uColorPresetB',
      'uFaceCenter',
      'uFaceWidth',
      'uFaceHeight',
      'uLeftEye',
      'uRightEye',
      'uEyeWidth',
      'uEyeAngle',
      'uEyeOpenness',
      'uLeftBrow',
      'uRightBrow',
      'uNoseTip',
      'uMouthCenter',
      'uUpperLip',
      'uLowerLip',
      'uMouthInner',
      'uMouthWidth',
      'uMouthOpenRatio',
      'uLeftCheek',
      'uRightCheek',
      'uSmileAmount',
      'uJawLeft',
      'uJawRight',
      'uChin',
      'uFaceSlim',
      'uFaceWidthAdj',
      'uJawline',
      'uChinShape',
      'uCheekAdj',
      'uEyeEnlarge',
      'uEyeShape',
      'uNoseSlim',
      'uNoseShape',
      'uLipSize',
      'uLipShape',
      'uSkinSmooth',
      'uSkinBright',
      'uSkinTone',
      'uBlemish',
      'uSoftGlow',
      'uEyeBright',
      'uBrowEnhance',
      'uFoundation',
      'uBlush',
      'uEyeliner',
      'uEyeshadow',
      'uLipstick',
      'uNaturalMakeup',
      'uGlamourMakeup',
      'uJawContour',
    ];
    for (const n of names) {
      this.uniforms[n] = gl.getUniformLocation(this.program, n);
    }

    this.blurUniforms.uSourceTex = gl.getUniformLocation(this.blurProgram, 'uSourceTex');
    this.blurUniforms.uBlurDir = gl.getUniformLocation(this.blurProgram, 'uBlurDir');
    this.blurUniforms.uFlipY = gl.getUniformLocation(this.blurProgram, 'uFlipY');
  }

  private ensureBlurFbos(w: number, h: number): void {
    const gl = this.gl;
    if (!gl || !this.blurTexA || !this.blurTexB || !this.blurFboA || !this.blurFboB) {
      return;
    }
    const bw = Math.max(64, Math.round(w * 0.42));
    const bh = Math.max(64, Math.round(h * 0.42));
    if (this.blurW === bw && this.blurH === bh) return;
    this.blurW = bw;
    this.blurH = bh;

    gl.bindTexture(gl.TEXTURE_2D, this.blurTexA);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurFboA);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.blurTexA, 0);

    gl.bindTexture(gl.TEXTURE_2D, this.blurTexB);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurFboB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.blurTexB, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private syncVirtualBg(cfg: CameraBackgroundConfig | undefined, w: number, h: number): void {
    const gl = this.gl;
    if (!gl || !this.virtualBgTex || !cfg || cfg.mode !== 'image') return;

    if (cfg.customImageUrl) {
      if (this.customBgUrl !== cfg.customImageUrl) {
        this.customBgUrl = cfg.customImageUrl;
        this.hasVirtualBgUploaded = false;
        this.lastVirtualBgKey = '';
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (this.disposed || this.customBgUrl !== cfg.customImageUrl || !this.gl || !this.virtualBgTex) {
            return;
          }
          this.gl.activeTexture(this.gl.TEXTURE3);
          this.gl.bindTexture(this.gl.TEXTURE_2D, this.virtualBgTex);
          this.gl.texImage2D(
            this.gl.TEXTURE_2D,
            0,
            this.gl.RGBA,
            this.gl.RGBA,
            this.gl.UNSIGNED_BYTE,
            img
          );
          this.hasVirtualBgUploaded = true;
          this.lastVirtualBgKey = `img:${cfg.customImageUrl}`;
        };
        img.src = cfg.customImageUrl;
        this.customBgImg = img;
      }
      if (this.customBgImg && this.customBgImg.complete && !this.hasVirtualBgUploaded) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, this.virtualBgTex);
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.customBgImg);
          this.hasVirtualBgUploaded = true;
        } catch {
          this.hasVirtualBgUploaded = false;
        }
      }
      return;
    }

    const presetId = cfg.presetId || 'studio_nebula';
    const key = `preset:${presetId}:${w}x${h}`;
    if (this.lastVirtualBgKey === key && this.hasVirtualBgUploaded) return;

    const bgCanvas = renderVirtualBackgroundCanvas(presetId, w, h);
    if (bgCanvas) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.virtualBgTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bgCanvas);
      this.hasVirtualBgUploaded = true;
      this.lastVirtualBgKey = key;
    }
  }

  render(
    video: HTMLVideoElement,
    canvasWidth: number,
    canvasHeight: number,
    mirror: boolean,
    beauty: BeautyFilterConfig,
    anchors: FaceAnchors,
    beforeAfter: BeforeAfterMode,
    splitPosition = 0.5,
    colorGain: readonly [number, number, number] = [1, 1, 1],
    extras?: {
      cameraBackground?: CameraBackgroundConfig;
      segmentationMask?: SegmentationMaskFrame | null;
      colorFilter?: ColorFilterConfig;
      legacyFilterId?: string;
      overlayCanvas?: HTMLCanvasElement | null;
    }
  ): void {
    if (
      this.disposed ||
      !this.gl ||
      !this.program ||
      !this.blurProgram ||
      !this.vao ||
      !this.quadVao ||
      !this.blurQuadVao ||
      !this.texture ||
      video.readyState < 2 ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return;
    }

    const gl = this.gl;

    // 0. Upload camera video frame
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

    // 1. Optional Background Blur Dual-Pass FBO
    const bgCfg = extras?.cameraBackground;
    const isOriginalView = beforeAfter === 'original';
    const bgModeVal =
      !isOriginalView && bgCfg?.mode === 'blur' && (bgCfg.blurIntensity ?? 0) > 2
        ? 1
        : !isOriginalView && bgCfg?.mode === 'image' && (bgCfg.presetId || bgCfg.customImageUrl)
          ? 2
          : 0;

    if (extras?.segmentationMask && bgModeVal > 0) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.segMaskTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R8,
        extras.segmentationMask.width,
        extras.segmentationMask.height,
        0,
        gl.RED,
        gl.UNSIGNED_BYTE,
        extras.segmentationMask.data
      );
      this.hasSegMaskUploaded = true;
    }

    if (bgModeVal === 1 && this.hasSegMaskUploaded) {
      this.ensureBlurFbos(canvasWidth, canvasHeight);
      const blurRadius = 1.2 + ((bgCfg?.blurIntensity ?? 65) / 100) * 3.8;
      gl.useProgram(this.blurProgram);
      gl.bindVertexArray(this.blurQuadVao);
      gl.viewport(0, 0, this.blurW, this.blurH);

      // Horizontal pass: video tex -> blurFboA
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurFboA);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.uniform1i(this.blurUniforms.uSourceTex, 0);
      gl.uniform1f(this.blurUniforms.uFlipY, 0);
      gl.uniform2f(this.blurUniforms.uBlurDir, blurRadius / this.blurW, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Vertical pass: blurTexA -> blurFboB
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurFboB);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.blurTexA);
      gl.uniform1i(this.blurUniforms.uSourceTex, 2);
      gl.uniform1f(this.blurUniforms.uFlipY, 1);
      gl.uniform2f(this.blurUniforms.uBlurDir, 0, blurRadius / this.blurH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    } else if (bgModeVal === 2 && this.hasSegMaskUploaded) {
      this.syncVirtualBg(bgCfg, canvasWidth, canvasHeight);
    }

    // Upload optional Three.js / overlay canvas texture directly on GPU
    let hasOverlay = 0;
    if (extras?.overlayCanvas && extras.overlayCanvas.width > 0 && extras.overlayCanvas.height > 0) {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        extras.overlayCanvas
      );
      hasOverlay = 1;
    }

    gl.viewport(0, 0, canvasWidth, canvasHeight);
    gl.useProgram(this.program);

    const videoAspect = video.videoWidth / video.videoHeight;
    const viewAspect = Math.max(0.1, canvasWidth / Math.max(1, canvasHeight));
    let scaleX = 1;
    let scaleY = 1;
    if (viewAspect > videoAspect) {
      scaleY = videoAspect / viewAspect;
    } else {
      scaleX = viewAspect / videoAspect;
    }

    const u = this.uniforms;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(u.uTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.segMaskTex);
    gl.uniform1i(u.uSegMaskTex, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.blurTexB);
    gl.uniform1i(u.uBlurBgTex, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.virtualBgTex);
    gl.uniform1i(u.uVirtualBgTex, 3);

    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
    gl.uniform1i(u.uOverlayTex, 4);

    gl.uniform2f(u.uTexelSize, 1 / video.videoWidth, 1 / video.videoHeight);
    gl.uniform2f(u.uCoverScale, scaleX, scaleY);
    gl.uniform1f(u.uMirror, mirror ? 1 : 0);
    gl.uniform3f(u.uColorGain, colorGain[0], colorGain[1], colorGain[2]);

    const colorFilterInfo = resolveColorFilterPreset(
      extras?.colorFilter,
      extras?.legacyFilterId
    );
    if (!isOriginalView && colorFilterInfo.active) {
      const p = colorFilterInfo.preset;
      gl.uniform4f(
        u.uColorPresetA,
        p.brightness,
        p.contrast,
        p.saturation,
        p.warmth
      );
      gl.uniform3f(
        u.uColorPresetB,
        p.tintMagenta,
        p.vignette,
        colorFilterInfo.intensity
      );
    } else {
      gl.uniform4f(u.uColorPresetA, 0, 1, 1, 0);
      gl.uniform3f(u.uColorPresetB, 0, 0, 0);
    }

    const beautyActive =
      !isOriginalView && beauty.enabled && !isBeautyFilterNeutral(beauty) ? 1 : 0;
    const rawOnly =
      isOriginalView ||
      (beautyActive === 0 &&
        bgModeVal === 0 &&
        !colorFilterInfo.active &&
        beforeAfter !== 'split')
        ? 1
        : 0;
    const hasFace = anchors.detected || anchors.confidence > 0.2 ? 1 : 0;
    const needsWarpMesh =
      rawOnly === 0 && beautyActive === 1 && hasFace === 1 && hasActiveFaceFeatures(beauty);

    gl.uniform1f(u.uRawMode, rawOnly);
    gl.uniform1f(u.uBeautyActive, beautyActive);
    gl.uniform1f(
      u.uSplitX,
      beforeAfter === 'split' && beauty.enabled ? splitPosition : -1
    );
    gl.uniform1f(u.uHasFace, hasFace);
    gl.uniform1f(u.uBgMode, bgModeVal);
    gl.uniform1f(
      u.uBgBlurStrength,
      bgCfg ? Math.max(0, Math.min(1, (bgCfg.blurIntensity ?? 68) / 100)) : 0
    );
    gl.uniform1f(u.uHasSegMask, this.hasSegMaskUploaded ? 1 : 0);
    gl.uniform1f(u.uHasVirtualBg, this.hasVirtualBgUploaded ? 1 : 0);
    gl.uniform1f(u.uHasOverlay, hasOverlay);

    if (rawOnly === 0 && beautyActive === 1) {
      if (hasFace === 1) {
        const reg = anchors.regions;
        const bs = anchors.blendshapes;
        gl.uniform2f(u.uFaceCenter, anchors.faceCenter.x, anchors.faceCenter.y);
        gl.uniform1f(u.uFaceWidth, anchors.faceWidth);
        gl.uniform1f(u.uFaceHeight, anchors.faceHeight);
        gl.uniform2f(u.uLeftEye, anchors.leftEye.x, anchors.leftEye.y);
        gl.uniform2f(u.uRightEye, anchors.rightEye.x, anchors.rightEye.y);
        gl.uniform1f(u.uEyeWidth, anchors.eyeWidth);
        gl.uniform1f(u.uEyeAngle, reg?.eyeAngle ?? anchors.rollAngle);
        gl.uniform2f(
          u.uEyeOpenness,
          reg?.leftEyeOpenness ?? 1,
          reg?.rightEyeOpenness ?? 1
        );
        gl.uniform2f(u.uLeftBrow, anchors.leftBrow.x, anchors.leftBrow.y);
        gl.uniform2f(u.uRightBrow, anchors.rightBrow.x, anchors.rightBrow.y);
        gl.uniform2f(u.uNoseTip, anchors.noseTip.x, anchors.noseTip.y);
        gl.uniform2f(u.uMouthCenter, anchors.mouthCenter.x, anchors.mouthCenter.y);
        gl.uniform2f(
          u.uUpperLip,
          reg?.upperLipCenter.x ?? anchors.mouthCenter.x,
          reg?.upperLipCenter.y ?? anchors.mouthCenter.y - 0.01
        );
        gl.uniform2f(
          u.uLowerLip,
          reg?.lowerLipCenter.x ?? anchors.mouthCenter.x,
          reg?.lowerLipCenter.y ?? anchors.mouthCenter.y + 0.015
        );
        gl.uniform2f(
          u.uMouthInner,
          reg?.mouthInnerCenter.x ?? anchors.mouthCenter.x,
          reg?.mouthInnerCenter.y ?? anchors.mouthCenter.y
        );
        gl.uniform1f(u.uMouthWidth, anchors.mouthWidth);
        gl.uniform1f(u.uMouthOpenRatio, reg?.mouthOpenRatio ?? 0);
        gl.uniform2f(u.uLeftCheek, anchors.leftCheek.x, anchors.leftCheek.y);
        gl.uniform2f(u.uRightCheek, anchors.rightCheek.x, anchors.rightCheek.y);
        gl.uniform1f(u.uSmileAmount, bs?.mouthSmile ?? 0);
        gl.uniform2f(
          u.uJawLeft,
          reg?.jawContourLeft.x ?? anchors.jawLeft.x,
          reg?.jawContourLeft.y ?? anchors.jawLeft.y
        );
        gl.uniform2f(
          u.uJawRight,
          reg?.jawContourRight.x ?? anchors.jawRight.x,
          reg?.jawContourRight.y ?? anchors.jawRight.y
        );
        gl.uniform2f(u.uChin, anchors.chin.x, anchors.chin.y);
      }

      const v = beauty.values;
      if (needsWarpMesh) {
        gl.uniform1f(u.uFaceSlim, v.faceSlimming / 100);
        gl.uniform1f(u.uFaceWidthAdj, (v.faceWidth - 50) / 100);
        gl.uniform1f(u.uJawline, v.jawline / 100);
        gl.uniform1f(u.uChinShape, (v.chinShape - 50) / 100);
        gl.uniform1f(u.uCheekAdj, v.cheekAdjustment / 100);
        gl.uniform1f(u.uEyeEnlarge, v.eyeEnlargement / 100);
        gl.uniform1f(u.uEyeShape, (v.eyeShape - 50) / 100);
        gl.uniform1f(u.uNoseSlim, v.noseSlimming / 100);
        gl.uniform1f(u.uNoseShape, (v.noseShape - 50) / 100);
        gl.uniform1f(u.uLipSize, (v.lipSize - 50) / 100);
        gl.uniform1f(u.uLipShape, (v.lipShape - 50) / 100);
      }

      gl.uniform1f(u.uSkinSmooth, v.skinSmoothing / 100);
      gl.uniform1f(u.uSkinBright, v.skinBrightness / 100);
      gl.uniform1f(u.uSkinTone, (v.skinTone - 50) / 100);
      gl.uniform1f(u.uBlemish, v.blemishRemoval / 100);
      gl.uniform1f(u.uSoftGlow, v.softGlow / 100);
      gl.uniform1f(u.uEyeBright, v.eyeBrightness / 100);
      gl.uniform1f(u.uBrowEnhance, v.eyebrowEnhancement / 100);
      gl.uniform1f(u.uFoundation, v.foundation / 100);
      gl.uniform1f(u.uBlush, v.blush / 100);
      gl.uniform1f(u.uEyeliner, v.eyeliner / 100);
      gl.uniform1f(u.uEyeshadow, v.eyeshadow / 100);
      gl.uniform1f(u.uLipstick, v.lipstick / 100);
      gl.uniform1f(u.uNaturalMakeup, v.naturalMakeup / 100);
      gl.uniform1f(u.uGlamourMakeup, v.glamourMakeup / 100);
      gl.uniform1f(u.uJawContour, Math.max(v.jawline, v.cheekAdjustment) / 100);
    }

    if (needsWarpMesh) {
      gl.bindVertexArray(this.vao);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    } else {
      gl.bindVertexArray(this.quadVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    if (gl) {
      if (this.texture) gl.deleteTexture(this.texture);
      if (this.segMaskTex) gl.deleteTexture(this.segMaskTex);
      if (this.virtualBgTex) gl.deleteTexture(this.virtualBgTex);
      if (this.overlayTex) gl.deleteTexture(this.overlayTex);
      if (this.blurTexA) gl.deleteTexture(this.blurTexA);
      if (this.blurTexB) gl.deleteTexture(this.blurTexB);
      if (this.blurFboA) gl.deleteFramebuffer(this.blurFboA);
      if (this.blurFboB) gl.deleteFramebuffer(this.blurFboB);
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.ibo) gl.deleteBuffer(this.ibo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.quadVbo) gl.deleteBuffer(this.quadVbo);
      if (this.quadVao) gl.deleteVertexArray(this.quadVao);
      if (this.blurQuadVao) gl.deleteVertexArray(this.blurQuadVao);
      if (this.program) gl.deleteProgram(this.program);
      if (this.blurProgram) gl.deleteProgram(this.blurProgram);
    }
    this.texture = null;
    this.segMaskTex = null;
    this.virtualBgTex = null;
    this.overlayTex = null;
    this.blurTexA = null;
    this.blurTexB = null;
    this.blurFboA = null;
    this.blurFboB = null;
    this.vbo = null;
    this.ibo = null;
    this.vao = null;
    this.quadVbo = null;
    this.quadVao = null;
    this.blurQuadVao = null;
    this.program = null;
    this.blurProgram = null;
    this.gl = null;
  }
}
