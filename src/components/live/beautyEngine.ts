import {
  FaceLandmarker,
  FilesetResolver,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import type { BeautyFilterConfig } from './liveSetupTypes';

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

export interface Vec2 {
  x: number;
  y: number;
}

export interface FaceAnchors {
  detected: boolean;
  confidence: number;
  faceCenter: Vec2;
  faceWidth: number;
  faceHeight: number;
  rollAngle: number;
  forehead: Vec2;
  leftEye: Vec2;
  rightEye: Vec2;
  eyeWidth: number;
  leftBrow: Vec2;
  rightBrow: Vec2;
  noseTip: Vec2;
  noseBridge: Vec2;
  mouthCenter: Vec2;
  mouthWidth: number;
  mouthHeight: number;
  leftCheek: Vec2;
  rightCheek: Vec2;
  jawLeft: Vec2;
  jawRight: Vec2;
  chin: Vec2;
}

export type LandmarkerStatus = 'idle' | 'loading' | 'ready' | 'fallback' | 'error';

export type BeforeAfterMode = 'off' | 'original' | 'split';

const DEFAULT_ANCHORS: FaceAnchors = {
  detected: false,
  confidence: 0,
  faceCenter: { x: 0.5, y: 0.46 },
  faceWidth: 0.36,
  faceHeight: 0.48,
  rollAngle: 0,
  forehead: { x: 0.5, y: 0.24 },
  leftEye: { x: 0.42, y: 0.42 },
  rightEye: { x: 0.58, y: 0.42 },
  eyeWidth: 0.08,
  leftBrow: { x: 0.42, y: 0.36 },
  rightBrow: { x: 0.58, y: 0.36 },
  noseTip: { x: 0.5, y: 0.5 },
  noseBridge: { x: 0.5, y: 0.42 },
  mouthCenter: { x: 0.5, y: 0.6 },
  mouthWidth: 0.14,
  mouthHeight: 0.04,
  leftCheek: { x: 0.38, y: 0.53 },
  rightCheek: { x: 0.62, y: 0.53 },
  jawLeft: { x: 0.35, y: 0.58 },
  jawRight: { x: 0.65, y: 0.58 },
  chin: { x: 0.5, y: 0.68 },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function pt(landmarks: NormalizedLandmark[], idx: number, fallback: Vec2): Vec2 {
  const lm = landmarks[idx];
  if (!lm) return fallback;
  return { x: lm.x, y: lm.y };
}

function avgPts(
  landmarks: NormalizedLandmark[],
  indices: number[],
  fallback: Vec2
): Vec2 {
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (const i of indices) {
    const lm = landmarks[i];
    if (lm) {
      sx += lm.x;
      sy += lm.y;
      count += 1;
    }
  }
  if (count === 0) return fallback;
  return { x: sx / count, y: sy / count };
}

export function extractFaceAnchors(
  landmarks: NormalizedLandmark[] | undefined,
  prev?: FaceAnchors
): FaceAnchors {
  if (!landmarks || landmarks.length < 400) {
    return {
      ...(prev ?? DEFAULT_ANCHORS),
      detected: false,
      confidence: prev ? Math.max(0, prev.confidence - 0.18) : 0,
    };
  }

  const leftEye = avgPts(landmarks, [33, 133, 159, 145], DEFAULT_ANCHORS.leftEye);
  const rightEye = avgPts(landmarks, [362, 263, 386, 374], DEFAULT_ANCHORS.rightEye);
  const leftOuter = pt(landmarks, 33, leftEye);
  const leftInner = pt(landmarks, 133, leftEye);
  const eyeWidth = Math.max(
    0.04,
    Math.hypot(leftInner.x - leftOuter.x, leftInner.y - leftOuter.y)
  );

  const forehead = pt(landmarks, 10, DEFAULT_ANCHORS.forehead);
  const chin = pt(landmarks, 152, DEFAULT_ANCHORS.chin);
  const jawLeft = pt(landmarks, 234, DEFAULT_ANCHORS.jawLeft);
  const jawRight = pt(landmarks, 454, DEFAULT_ANCHORS.jawRight);

  const leftBrow = avgPts(landmarks, [70, 63, 105], DEFAULT_ANCHORS.leftBrow);
  const rightBrow = avgPts(landmarks, [336, 296, 334], DEFAULT_ANCHORS.rightBrow);
  const noseTip = pt(landmarks, 1, DEFAULT_ANCHORS.noseTip);
  const noseBridge = pt(landmarks, 168, DEFAULT_ANCHORS.noseBridge);

  const mouthLeft = pt(landmarks, 61, DEFAULT_ANCHORS.mouthCenter);
  const mouthRight = pt(landmarks, 291, DEFAULT_ANCHORS.mouthCenter);
  const upperLip = pt(landmarks, 13, DEFAULT_ANCHORS.mouthCenter);
  const lowerLip = pt(landmarks, 14, DEFAULT_ANCHORS.mouthCenter);
  const mouthCenter = {
    x: (mouthLeft.x + mouthRight.x + upperLip.x + lowerLip.x) * 0.25,
    y: (mouthLeft.y + mouthRight.y + upperLip.y + lowerLip.y) * 0.25,
  };
  const mouthWidth = Math.max(
    0.06,
    Math.hypot(mouthRight.x - mouthLeft.x, mouthRight.y - mouthLeft.y)
  );
  const mouthHeight = Math.max(
    0.015,
    Math.hypot(lowerLip.x - upperLip.x, lowerLip.y - upperLip.y)
  );

  const leftCheek = pt(landmarks, 117, DEFAULT_ANCHORS.leftCheek);
  const rightCheek = pt(landmarks, 346, DEFAULT_ANCHORS.rightCheek);

  const faceCenter = {
    x: (jawLeft.x + jawRight.x) * 0.5,
    y: (forehead.y + chin.y) * 0.5,
  };
  const faceWidth = Math.max(
    0.16,
    Math.hypot(jawRight.x - jawLeft.x, jawRight.y - jawLeft.y)
  );
  const faceHeight = Math.max(
    0.2,
    Math.hypot(chin.x - forehead.x, chin.y - forehead.y)
  );
  const rollAngle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);

  const raw: FaceAnchors = {
    detected: true,
    confidence: 1,
    faceCenter,
    faceWidth,
    faceHeight,
    rollAngle,
    forehead,
    leftEye,
    rightEye,
    eyeWidth,
    leftBrow,
    rightBrow,
    noseTip,
    noseBridge,
    mouthCenter,
    mouthWidth,
    mouthHeight,
    leftCheek,
    rightCheek,
    jawLeft,
    jawRight,
    chin,
  };

  if (!prev || !prev.detected) {
    return raw;
  }

  const t = 0.55;
  return {
    detected: true,
    confidence: 1,
    faceCenter: lerpVec(prev.faceCenter, raw.faceCenter, t),
    faceWidth: lerp(prev.faceWidth, raw.faceWidth, t),
    faceHeight: lerp(prev.faceHeight, raw.faceHeight, t),
    rollAngle: lerp(prev.rollAngle, raw.rollAngle, t),
    forehead: lerpVec(prev.forehead, raw.forehead, t),
    leftEye: lerpVec(prev.leftEye, raw.leftEye, t),
    rightEye: lerpVec(prev.rightEye, raw.rightEye, t),
    eyeWidth: lerp(prev.eyeWidth, raw.eyeWidth, t),
    leftBrow: lerpVec(prev.leftBrow, raw.leftBrow, t),
    rightBrow: lerpVec(prev.rightBrow, raw.rightBrow, t),
    noseTip: lerpVec(prev.noseTip, raw.noseTip, t),
    noseBridge: lerpVec(prev.noseBridge, raw.noseBridge, t),
    mouthCenter: lerpVec(prev.mouthCenter, raw.mouthCenter, t),
    mouthWidth: lerp(prev.mouthWidth, raw.mouthWidth, t),
    mouthHeight: lerp(prev.mouthHeight, raw.mouthHeight, t),
    leftCheek: lerpVec(prev.leftCheek, raw.leftCheek, t),
    rightCheek: lerpVec(prev.rightCheek, raw.rightCheek, t),
    jawLeft: lerpVec(prev.jawLeft, raw.jawLeft, t),
    jawRight: lerpVec(prev.jawRight, raw.jawRight, t),
    chin: lerpVec(prev.chin, raw.chin, t),
  };
}

let sharedDetectCanvas: HTMLCanvasElement | null = null;
let sharedDetectCtx: CanvasRenderingContext2D | null = null;
const MAX_DETECT_DIMENSION = 160;

export function detectFaceAnchorsFromVideo(
  landmarker: FaceLandmarker,
  video: HTMLVideoElement,
  prev: FaceAnchors,
  now: number
): FaceAnchors {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw > MAX_DETECT_DIMENSION || vh > MAX_DETECT_DIMENSION) {
    if (!sharedDetectCanvas && typeof document !== 'undefined') {
      sharedDetectCanvas = document.createElement('canvas');
      sharedDetectCtx = sharedDetectCanvas.getContext('2d', {
        alpha: false,
        willReadFrequently: false,
      });
    }
    if (sharedDetectCanvas && sharedDetectCtx) {
      const scale = MAX_DETECT_DIMENSION / Math.max(vw, vh);
      const dw = Math.max(32, Math.round(vw * scale));
      const dh = Math.max(32, Math.round(vh * scale));
      if (sharedDetectCanvas.width !== dw || sharedDetectCanvas.height !== dh) {
        sharedDetectCanvas.width = dw;
        sharedDetectCanvas.height = dh;
      }
      sharedDetectCtx.drawImage(video, 0, 0, dw, dh);
      const res = landmarker.detectForVideo(sharedDetectCanvas, now);
      return extractFaceAnchors(res.faceLandmarks?.[0], prev);
    }
  }
  const res = landmarker.detectForVideo(video, now);
  return extractFaceAnchors(res.faceLandmarks?.[0], prev);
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
    return await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/mediapipe/models/face_landmarker.task',
        delegate,
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.45,
      minFacePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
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
        const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
        try {
          const gpuInstance = await createFaceLandmarkerWithDelegate(vision, 'GPU');
          sharedLandmarkerInstance = gpuInstance;
          return gpuInstance;
        } catch {
          const cpuInstance = await createFaceLandmarkerWithDelegate(vision, 'CPU');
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
// WEBGL2 REAL-TIME BEAUTY SHADER + MESH WARPING ENGINE
// ============================================================================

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
  vec2 screenUv = aTex;
  vec2 baseUv = toCoverUv(screenUv);
  vRawUv = baseUv;

  if (uRawMode > 0.5 || uHasFace < 0.5) {
    vUv = baseUv;
    return;
  }

  vec2 uv = baseUv;
  float fw = max(uFaceWidth, 0.16);
  float fh = max(uFaceHeight, 0.22);

  // Eye enlargement & eye shape lift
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

  // Face slimming, jawline & face width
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

  // Nose slimming & nose tip lift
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

  // Lip size & lip shape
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

uniform sampler2D uTex;
uniform vec2 uTexelSize;
uniform float uMirror;
uniform float uRawMode;
uniform float uSplitX; // < 0 means off, 0..1 means split line
uniform float uHasFace;
uniform vec3 uColorGain; // x = brightness, y = contrast, z = saturation

uniform vec2 uFaceCenter;
uniform float uFaceWidth;
uniform float uFaceHeight;
uniform vec2 uLeftEye;
uniform vec2 uRightEye;
uniform float uEyeWidth;
uniform vec2 uLeftBrow;
uniform vec2 uRightBrow;
uniform vec2 uMouthCenter;
uniform vec2 uLeftCheek;
uniform vec2 uRightCheek;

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

out vec4 outColor;

float ellipseMask(vec2 uv, vec2 center, vec2 radii, float feather) {
  vec2 d = (uv - center) / max(radii, vec2(0.005));
  float dist = length(d);
  return 1.0 - smoothstep(1.0 - feather, 1.0, dist);
}

vec3 applyColorGain(vec3 col, vec3 gain) {
  if (abs(gain.x - 1.0) > 0.005) {
    col *= gain.x;
  }
  if (abs(gain.y - 1.0) > 0.005) {
    col = (col - 0.5) * gain.y + 0.5;
  }
  if (abs(gain.z - 1.0) > 0.005) {
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, gain.z);
  }
  return clamp(col, 0.0, 1.0);
}

void main() {
  // Reconstruct screen X in 0..1 regardless of mirror
  float screenX = uMirror > 0.5 ? (1.0 - vRawUv.x) : vRawUv.x;

  if (uRawMode > 0.5) {
    outColor = vec4(applyColorGain(texture(uTex, vRawUv).rgb, uColorGain), 1.0);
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

  // 1. Fast 4-tap edge-preserving bilateral skin smoothing + blemish reduction
  float smoothAmt = clamp(uSkinSmooth * 0.72 + uBlemish * 0.48 + uFoundation * 0.25, 0.0, 1.0);
  if (smoothAmt > 0.01) {
    vec2 stepUv = uTexelSize * (1.8 + smoothAmt * 2.4);
    vec3 sum = center;
    float wSum = 1.0;
    float sigma = 0.09 + smoothAmt * 0.14;
    float invSigmaSq = 1.0 / (sigma * sigma);

    vec2 diagOffsets[4] = vec2[4](
      vec2(-1.0, -1.0), vec2(1.0, -1.0),
      vec2(-1.0,  1.0), vec2(1.0,  1.0)
    );
    for (int i = 0; i < 4; i++) {
      vec3 s = texture(uTex, clamp(vUv + diagOffsets[i] * stepUv, 0.001, 0.999)).rgb;
      float diff = dot(abs(s - center), vec3(0.3333));
      float d2 = (diff * diff) * invSigmaSq;
      float w = max(0.0, 1.0 - d2 * 0.65);
      w = w * w;
      sum += s * w;
      wSum += w;
    }

    vec3 blurred = sum / wSum;
    float skinLikelihood = smoothstep(0.02, 0.18, center.r - center.b * 0.55);
    float blendW = smoothAmt * mix(0.45, 0.82, skinLikelihood);
    col = mix(col, blurred, blendW);
  }

  // 2. Skin brightness & warm/cool tone
  if (uSkinBright > 0.005) {
    float lift = uSkinBright * 0.24;
    col = col + lift * (1.0 - col) * 0.75;
  }
  if (abs(uSkinTone) > 0.005) {
    col.r = clamp(col.r + uSkinTone * 0.08, 0.0, 1.0);
    col.b = clamp(col.b - uSkinTone * 0.07, 0.0, 1.0);
    col.g = clamp(col.g + uSkinTone * 0.02, 0.0, 1.0);
  }

  // 3. Soft glow halation
  if (uSoftGlow > 0.005) {
    vec2 gStep = uTexelSize * 6.0;
    vec3 glowAcc = (
      texture(uTex, clamp(vUv + vec2(-gStep.x, -gStep.y), 0.001, 0.999)).rgb +
      texture(uTex, clamp(vUv + vec2( gStep.x, -gStep.y), 0.001, 0.999)).rgb +
      texture(uTex, clamp(vUv + vec2(-gStep.x,  gStep.y), 0.001, 0.999)).rgb +
      texture(uTex, clamp(vUv + vec2( gStep.x,  gStep.y), 0.001, 0.999)).rgb
    ) * 0.25;
    vec3 screenGlow = 1.0 - (1.0 - col) * (1.0 - glowAcc * 0.55);
    col = mix(col, screenGlow, uSoftGlow * 0.42);
  }

  // 4. Landmark-masked Face, Eye, Brow, Blush & Lip Makeup
  if (uHasFace > 0.5) {
    float fw = max(uFaceWidth, 0.16);
    float fh = max(uFaceHeight, 0.22);
    float ew = max(uEyeWidth, 0.05);

    // Foundation radiance over face oval
    float effFoundation = clamp(uFoundation + uNaturalMakeup * 0.4 + uGlamourMakeup * 0.45, 0.0, 1.0);
    if (effFoundation > 0.01) {
      float faceMask = ellipseMask(vUv, uFaceCenter, vec2(fw * 0.46, fh * 0.5), 0.55);
      vec3 porcelain = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(1.06, 1.01, 0.98), 0.18);
      col = mix(col, porcelain + 0.05, faceMask * effFoundation * 0.42);
    }

    // Eye brightness
    if (uEyeBright > 0.01) {
      float mL = ellipseMask(vUv, uLeftEye, vec2(ew * 0.65, ew * 0.42), 0.45);
      float mR = ellipseMask(vUv, uRightEye, vec2(ew * 0.65, ew * 0.42), 0.45);
      float em = max(mL, mR);
      vec3 crisp = (col - 0.5) * (1.0 + uEyeBright * 0.35) + 0.5 + uEyeBright * 0.07;
      col = mix(col, clamp(crisp, 0.0, 1.0), em * 0.78);
    }

    // Eyebrow enhancement
    float effBrow = clamp(uBrowEnhance + uGlamourMakeup * 0.35, 0.0, 1.0);
    if (effBrow > 0.01) {
      float bL = ellipseMask(vUv, uLeftBrow, vec2(ew * 0.72, ew * 0.22), 0.5);
      float bR = ellipseMask(vUv, uRightBrow, vec2(ew * 0.72, ew * 0.22), 0.5);
      float bm = max(bL, bR);
      col = mix(col, col * (1.0 - effBrow * 0.28), bm * 0.75);
    }

    // Eyeshadow & Eyeliner (upper eye lid)
    float effShadow = clamp(uEyeshadow + uNaturalMakeup * 0.22 + uGlamourMakeup * 0.6, 0.0, 1.0);
    if (effShadow > 0.01) {
      vec2 shL = uLeftEye + vec2(0.0, -ew * 0.28);
      vec2 shR = uRightEye + vec2(0.0, -ew * 0.28);
      float smL = ellipseMask(vUv, shL, vec2(ew * 0.72, ew * 0.34), 0.6);
      float smR = ellipseMask(vUv, shR, vec2(ew * 0.72, ew * 0.34), 0.6);
      float sm = max(smL, smR);
      vec3 shadowColor = mix(vec3(0.76, 0.48, 0.62), vec3(0.58, 0.26, 0.68), uGlamourMakeup);
      col = mix(col, col * 0.68 + shadowColor * 0.36, sm * effShadow * 0.42);
    }
    float effLiner = clamp(uEyeliner + uGlamourMakeup * 0.55, 0.0, 1.0);
    if (effLiner > 0.01) {
      vec2 lnL = uLeftEye + vec2(0.0, -ew * 0.14);
      vec2 lnR = uRightEye + vec2(0.0, -ew * 0.14);
      float lmL = ellipseMask(vUv, lnL, vec2(ew * 0.62, ew * 0.12), 0.55);
      float lmR = ellipseMask(vUv, lnR, vec2(ew * 0.62, ew * 0.12), 0.55);
      float lm = max(lmL, lmR);
      col = mix(col, col * 0.38, lm * effLiner * 0.55);
    }

    // Blush on cheeks
    float effBlush = clamp(uBlush + uNaturalMakeup * 0.35 + uGlamourMakeup * 0.4, 0.0, 1.0);
    if (effBlush > 0.01) {
      float cL = ellipseMask(vUv, uLeftCheek, vec2(fw * 0.16, fh * 0.11), 0.78);
      float cR = ellipseMask(vUv, uRightCheek, vec2(fw * 0.16, fh * 0.11), 0.78);
      float cm = max(cL, cR);
      vec3 roseTint = vec3(0.96, 0.42, 0.58);
      col = mix(col, mix(col, roseTint, 0.35), cm * effBlush * 0.48);
    }

    // Lipstick tint over lips
    float effLip = clamp(uLipstick + uNaturalMakeup * 0.28 + uGlamourMakeup * 0.62, 0.0, 1.0);
    if (effLip > 0.01) {
      float lipM = ellipseMask(vUv, uMouthCenter, vec2(fw * 0.19, fh * 0.075), 0.55);
      vec3 lipShade = mix(vec3(0.88, 0.32, 0.48), vec3(0.76, 0.14, 0.38), uGlamourMakeup);
      vec3 tintedLip = mix(col, col * 0.45 + lipShade * 0.62, 0.75);
      col = mix(col, tintedLip, lipM * effLip * 0.68);
    }
  }

  outColor = vec4(applyColorGain(col, uColorGain), 1.0);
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
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private ibo: WebGLBuffer | null = null;
  private quadVao: WebGLVertexArrayObject | null = null;
  private quadVbo: WebGLBuffer | null = null;
  private texture: WebGLTexture | null = null;
  private indexCount = 0;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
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

    // Build 32x32 adaptive grid mesh for smooth real-time landmark warping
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
    const tex = gl.createTexture();
    if (!vao || !vbo || !ibo || !quadVao || !quadVbo || !tex) {
      throw new Error('WebGL resource allocation failed');
    }
    this.vao = vao;
    this.vbo = vbo;
    this.ibo = ibo;
    this.quadVao = quadVao;
    this.quadVbo = quadVbo;
    this.texture = tex;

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

    // Lightweight 2-triangle strip quad when no face-mesh warp is active
    gl.bindVertexArray(quadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        -1,  1, 0, 0,
        -1, -1, 0, 1,
         1,  1, 1, 0,
         1, -1, 1, 1,
      ]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aTex);
    gl.vertexAttribPointer(aTex, 2, gl.FLOAT, false, 16, 8);

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const names = [
      'uTex',
      'uTexelSize',
      'uCoverScale',
      'uMirror',
      'uRawMode',
      'uSplitX',
      'uHasFace',
      'uColorGain',
      'uFaceCenter',
      'uFaceWidth',
      'uFaceHeight',
      'uLeftEye',
      'uRightEye',
      'uEyeWidth',
      'uLeftBrow',
      'uRightBrow',
      'uNoseTip',
      'uMouthCenter',
      'uLeftCheek',
      'uRightCheek',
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
    ];
    for (const n of names) {
      this.uniforms[n] = gl.getUniformLocation(this.program, n);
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
    colorGain: readonly [number, number, number] = [1, 1, 1]
  ): void {
    if (
      this.disposed ||
      !this.gl ||
      !this.program ||
      !this.vao ||
      !this.quadVao ||
      !this.texture ||
      video.readyState < 2 ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return;
    }

    const gl = this.gl;
    gl.viewport(0, 0, canvasWidth, canvasHeight);
    gl.useProgram(this.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

    // Object-cover UV scale so video fills container cleanly without distortion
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
    gl.uniform1i(u.uTex, 0);
    gl.uniform2f(
      u.uTexelSize,
      1 / video.videoWidth,
      1 / video.videoHeight
    );
    gl.uniform2f(u.uCoverScale, scaleX, scaleY);
    gl.uniform1f(u.uMirror, mirror ? 1 : 0);
    gl.uniform3f(u.uColorGain, colorGain[0], colorGain[1], colorGain[2]);

    const rawOnly =
      beforeAfter === 'original' || !beauty.enabled || isBeautyFilterNeutral(beauty)
        ? 1
        : 0;
    const hasFace = anchors.detected || anchors.confidence > 0.2 ? 1 : 0;
    const needsWarpMesh = rawOnly === 0 && hasFace === 1 && hasActiveFaceFeatures(beauty);

    gl.uniform1f(u.uRawMode, rawOnly);
    gl.uniform1f(
      u.uSplitX,
      beforeAfter === 'split' && beauty.enabled ? splitPosition : -1
    );
    gl.uniform1f(u.uHasFace, hasFace);

    if (rawOnly === 0) {
      if (hasFace === 1) {
        gl.uniform2f(u.uFaceCenter, anchors.faceCenter.x, anchors.faceCenter.y);
        gl.uniform1f(u.uFaceWidth, anchors.faceWidth);
        gl.uniform1f(u.uFaceHeight, anchors.faceHeight);
        gl.uniform2f(u.uLeftEye, anchors.leftEye.x, anchors.leftEye.y);
        gl.uniform2f(u.uRightEye, anchors.rightEye.x, anchors.rightEye.y);
        gl.uniform1f(u.uEyeWidth, anchors.eyeWidth);
        gl.uniform2f(u.uLeftBrow, anchors.leftBrow.x, anchors.leftBrow.y);
        gl.uniform2f(u.uRightBrow, anchors.rightBrow.x, anchors.rightBrow.y);
        gl.uniform2f(u.uNoseTip, anchors.noseTip.x, anchors.noseTip.y);
        gl.uniform2f(u.uMouthCenter, anchors.mouthCenter.x, anchors.mouthCenter.y);
        gl.uniform2f(u.uLeftCheek, anchors.leftCheek.x, anchors.leftCheek.y);
        gl.uniform2f(u.uRightCheek, anchors.rightCheek.x, anchors.rightCheek.y);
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
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.ibo) gl.deleteBuffer(this.ibo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.quadVbo) gl.deleteBuffer(this.quadVbo);
      if (this.quadVao) gl.deleteVertexArray(this.quadVao);
      if (this.program) gl.deleteProgram(this.program);
    }
    this.texture = null;
    this.vbo = null;
    this.ibo = null;
    this.vao = null;
    this.quadVbo = null;
    this.quadVao = null;
    this.program = null;
    this.gl = null;
  }
}
