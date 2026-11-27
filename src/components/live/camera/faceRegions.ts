import type {
  Category,
  Matrix,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision';

export interface Vec2 {
  x: number;
  y: number;
}

export interface FaceBlendshapeState {
  eyeBlinkLeft: number;
  eyeBlinkRight: number;
  mouthSmile: number;
  jawOpen: number;
  browInnerUp: number;
  browOuterUp: number;
  cheekPuff: number;
}

export interface FacialRegionMap {
  upperLipCenter: Vec2;
  lowerLipCenter: Vec2;
  mouthInnerCenter: Vec2;
  mouthOpenRatio: number; // 0 = closed, 1 = wide open
  leftEyeOpenness: number; // 0 = closed/blinking, 1 = wide open
  rightEyeOpenness: number;
  eyeAngle: number; // radians in image coordinates
  leftBrowInner: Vec2;
  leftBrowArch: Vec2;
  leftBrowOuter: Vec2;
  rightBrowInner: Vec2;
  rightBrowArch: Vec2;
  rightBrowOuter: Vec2;
  noseAlarLeft: Vec2;
  noseAlarRight: Vec2;
  templeLeft: Vec2;
  templeRight: Vec2;
  cheekboneLeft: Vec2;
  cheekboneRight: Vec2;
  jawContourLeft: Vec2;
  jawContourRight: Vec2;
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
  regions?: FacialRegionMap;
  blendshapes?: FaceBlendshapeState;
  poseMatrix?: Float32Array | null;
}

export const DEFAULT_BLENDSHAPES: FaceBlendshapeState = {
  eyeBlinkLeft: 0,
  eyeBlinkRight: 0,
  mouthSmile: 0,
  jawOpen: 0,
  browInnerUp: 0,
  browOuterUp: 0,
  cheekPuff: 0,
};

export const DEFAULT_REGIONS: FacialRegionMap = {
  upperLipCenter: { x: 0.5, y: 0.59 },
  lowerLipCenter: { x: 0.5, y: 0.62 },
  mouthInnerCenter: { x: 0.5, y: 0.605 },
  mouthOpenRatio: 0,
  leftEyeOpenness: 1,
  rightEyeOpenness: 1,
  eyeAngle: 0,
  leftBrowInner: { x: 0.46, y: 0.365 },
  leftBrowArch: { x: 0.42, y: 0.35 },
  leftBrowOuter: { x: 0.37, y: 0.365 },
  rightBrowInner: { x: 0.54, y: 0.365 },
  rightBrowArch: { x: 0.58, y: 0.35 },
  rightBrowOuter: { x: 0.63, y: 0.365 },
  noseAlarLeft: { x: 0.47, y: 0.5 },
  noseAlarRight: { x: 0.53, y: 0.5 },
  templeLeft: { x: 0.35, y: 0.38 },
  templeRight: { x: 0.65, y: 0.38 },
  cheekboneLeft: { x: 0.39, y: 0.49 },
  cheekboneRight: { x: 0.61, y: 0.49 },
  jawContourLeft: { x: 0.38, y: 0.61 },
  jawContourRight: { x: 0.62, y: 0.61 },
};

export const DEFAULT_FACE_ANCHORS: FaceAnchors = {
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
  regions: { ...DEFAULT_REGIONS },
  blendshapes: { ...DEFAULT_BLENDSHAPES },
  poseMatrix: null,
};

// ============================================================================
// 1-EURO ADAPTIVE FILTER (Low jitter when stationary, minimal lag in motion)
// ============================================================================

function smoothingAlpha(cutoff: number, dtSec: number): number {
  const tau = 1 / (2 * Math.PI * Math.max(0.001, cutoff));
  return 1 / (1 + tau / Math.max(0.004, dtSec));
}

export class OneEuroScalarFilter {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;

  constructor(minCutoff = 1.6, beta = 18.0, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
  }

  filter(x: number, dtSec: number): number {
    if (this.xPrev === null || !Number.isFinite(this.xPrev)) {
      this.xPrev = x;
      this.dxPrev = 0;
      return x;
    }
    const dx = (x - this.xPrev) / Math.max(0.004, dtSec);
    const ad = smoothingAlpha(this.dCutoff, dtSec);
    const dxHat = ad * dx + (1 - ad) * this.dxPrev;
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = smoothingAlpha(cutoff, dtSec);
    const xHat = a * x + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    this.dxPrev = dxHat;
    return xHat;
  }
}

export class FaceTrackerSmoothingState {
  private scalarFilters = new Map<string, OneEuroScalarFilter>();
  private matrixBuffer = new Float32Array(16);
  private matrixInitialized = false;
  private lastTimestampMs = 0;
  private lastDetectedMs = 0;
  private lostFrames = 0;

  private getFilter(key: string, minCutoff = 1.8, beta = 20.0): OneEuroScalarFilter {
    let f = this.scalarFilters.get(key);
    if (!f) {
      f = new OneEuroScalarFilter(minCutoff, beta, 1.0);
      this.scalarFilters.set(key, f);
    }
    return f;
  }

  reset(): void {
    this.scalarFilters.forEach((f) => f.reset());
    this.matrixInitialized = false;
    this.lastDetectedMs = 0;
    this.lostFrames = 0;
  }

  smoothScalar(key: string, val: number, dtSec: number, minCutoff = 1.8, beta = 20.0): number {
    return this.getFilter(key, minCutoff, beta).filter(val, dtSec);
  }

  smoothVec2(key: string, v: Vec2, dtSec: number, minCutoff = 1.8, beta = 20.0): Vec2 {
    return {
      x: this.getFilter(`${key}.x`, minCutoff, beta).filter(v.x, dtSec),
      y: this.getFilter(`${key}.y`, minCutoff, beta).filter(v.y, dtSec),
    };
  }

  smoothMatrix(raw: number[] | Float32Array, dtSec: number): Float32Array {
    if (raw.length < 16) {
      return this.matrixBuffer;
    }
    if (!this.matrixInitialized) {
      for (let i = 0; i < 16; i += 1) {
        this.matrixBuffer[i] = raw[i];
      }
      this.matrixInitialized = true;
      return this.matrixBuffer;
    }
    for (let i = 0; i < 16; i += 1) {
      // Translational indices (12, 13, 14) get slightly higher beta responsiveness
      const isTranslation = i === 12 || i === 13 || i === 14;
      this.matrixBuffer[i] = this.getFilter(
        `m.${i}`,
        isTranslation ? 2.2 : 2.6,
        isTranslation ? 14.0 : 22.0
      ).filter(raw[i], dtSec);
    }
    return this.matrixBuffer;
  }

  advanceTime(nowMs: number): number {
    const dt = this.lastTimestampMs > 0 ? (nowMs - this.lastTimestampMs) / 1000 : 0.06;
    this.lastTimestampMs = nowMs;
    return Math.min(0.25, Math.max(0.008, dt));
  }

  markDetected(nowMs = 0): boolean {
    const wasLost =
      this.lostFrames >= 3 ||
      (this.lastDetectedMs > 0 && nowMs > 0 && nowMs - this.lastDetectedMs > 420);
    if (wasLost) {
      this.reset();
    }
    this.lostFrames = 0;
    if (nowMs > 0) {
      this.lastDetectedMs = nowMs;
    }
    return wasLost;
  }

  markLost(nowMs = 0): { lostFrames: number; expired: boolean } {
    this.lostFrames += 1;
    const elapsedMs =
      this.lastDetectedMs > 0 && nowMs > 0 ? nowMs - this.lastDetectedMs : 0;
    const expired = this.lostFrames > 3 || elapsedMs > 420;
    if (this.lostFrames > 14 || elapsedMs > 1200) {
      this.reset();
    }
    return { lostFrames: this.lostFrames, expired };
  }

  getCachedMatrix(): Float32Array | null {
    return this.matrixInitialized ? this.matrixBuffer : null;
  }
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

export function extractBlendshapes(
  categories: Category[] | undefined
): FaceBlendshapeState {
  if (!categories || categories.length === 0) {
    return { ...DEFAULT_BLENDSHAPES };
  }
  let eyeBlinkLeft = 0;
  let eyeBlinkRight = 0;
  let smileL = 0;
  let smileR = 0;
  let jawOpen = 0;
  let browInnerUp = 0;
  let browOuterL = 0;
  let browOuterR = 0;
  let cheekPuff = 0;

  for (let i = 0; i < categories.length; i += 1) {
    const c = categories[i];
    switch (c.categoryName) {
      case 'eyeBlinkLeft':
        eyeBlinkLeft = c.score;
        break;
      case 'eyeBlinkRight':
        eyeBlinkRight = c.score;
        break;
      case 'mouthSmileLeft':
        smileL = c.score;
        break;
      case 'mouthSmileRight':
        smileR = c.score;
        break;
      case 'jawOpen':
        jawOpen = c.score;
        break;
      case 'browInnerUp':
        browInnerUp = c.score;
        break;
      case 'browOuterUpLeft':
        browOuterL = c.score;
        break;
      case 'browOuterUpRight':
        browOuterR = c.score;
        break;
      case 'cheekPuff':
        cheekPuff = c.score;
        break;
      default:
        break;
    }
  }

  return {
    eyeBlinkLeft,
    eyeBlinkRight,
    mouthSmile: (smileL + smileR) * 0.5,
    jawOpen,
    browInnerUp,
    browOuterUp: (browOuterL + browOuterR) * 0.5,
    cheekPuff,
  };
}

export function extractDenseFaceAnchors(
  landmarks: NormalizedLandmark[] | undefined,
  prev?: FaceAnchors,
  smoothingState?: FaceTrackerSmoothingState,
  nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now(),
  facialMatrix?: Matrix,
  blendshapeCategories?: Category[]
): FaceAnchors {
  const dtSec = smoothingState ? smoothingState.advanceTime(nowMs) : 0.06;

  if (!landmarks || landmarks.length < 400) {
    const { lostFrames, expired } = smoothingState
      ? smoothingState.markLost(nowMs)
      : { lostFrames: 1, expired: true };
    // Short tracking-loss grace window holds pose briefly before cleanly releasing anchors
    const nextConf = prev
      ? !expired
        ? Math.max(0.25, prev.confidence * 0.9)
        : Math.max(0, prev.confidence - 0.25)
      : 0;
    return {
      ...(prev ?? DEFAULT_FACE_ANCHORS),
      detected: !expired && Boolean(prev?.detected),
      confidence: nextConf,
      poseMatrix: lostFrames <= 6 && !expired ? prev?.poseMatrix ?? null : null,
    };
  }

  smoothingState?.markDetected(nowMs);

  const leftOuter = pt(landmarks, 33, DEFAULT_FACE_ANCHORS.leftEye);
  const leftInner = pt(landmarks, 133, DEFAULT_FACE_ANCHORS.leftEye);
  const leftUpper = pt(landmarks, 159, DEFAULT_FACE_ANCHORS.leftEye);
  const leftLower = pt(landmarks, 145, DEFAULT_FACE_ANCHORS.leftEye);
  const leftEye = {
    x: (leftOuter.x + leftInner.x + leftUpper.x + leftLower.x) * 0.25,
    y: (leftOuter.y + leftInner.y + leftUpper.y + leftLower.y) * 0.25,
  };

  const rightInner = pt(landmarks, 362, DEFAULT_FACE_ANCHORS.rightEye);
  const rightOuter = pt(landmarks, 263, DEFAULT_FACE_ANCHORS.rightEye);
  const rightUpper = pt(landmarks, 386, DEFAULT_FACE_ANCHORS.rightEye);
  const rightLower = pt(landmarks, 374, DEFAULT_FACE_ANCHORS.rightEye);
  const rightEye = {
    x: (rightOuter.x + rightInner.x + rightUpper.x + rightLower.x) * 0.25,
    y: (rightOuter.y + rightInner.y + rightUpper.y + rightLower.y) * 0.25,
  };

  const leftEyeW = Math.max(
    0.035,
    Math.hypot(leftInner.x - leftOuter.x, leftInner.y - leftOuter.y)
  );
  const rightEyeW = Math.max(
    0.035,
    Math.hypot(rightOuter.x - rightInner.x, rightOuter.y - rightInner.y)
  );
  const eyeWidth = (leftEyeW + rightEyeW) * 0.5;

  const leftEyeOpenRatio =
    Math.hypot(leftLower.x - leftUpper.x, leftLower.y - leftUpper.y) / leftEyeW;
  const rightEyeOpenRatio =
    Math.hypot(rightLower.x - rightUpper.x, rightLower.y - rightUpper.y) / rightEyeW;

  const blendshapes = extractBlendshapes(blendshapeCategories);
  const leftEyeOpenness = Math.max(
    0,
    Math.min(
      1,
      blendshapeCategories?.length
        ? 1 - blendshapes.eyeBlinkLeft * 1.15
        : (leftEyeOpenRatio - 0.12) / 0.24
    )
  );
  const rightEyeOpenness = Math.max(
    0,
    Math.min(
      1,
      blendshapeCategories?.length
        ? 1 - blendshapes.eyeBlinkRight * 1.15
        : (rightEyeOpenRatio - 0.12) / 0.24
    )
  );

  const forehead = pt(landmarks, 10, DEFAULT_FACE_ANCHORS.forehead);
  const chin = pt(landmarks, 152, DEFAULT_FACE_ANCHORS.chin);
  const jawLeft = pt(landmarks, 234, DEFAULT_FACE_ANCHORS.jawLeft);
  const jawRight = pt(landmarks, 454, DEFAULT_FACE_ANCHORS.jawRight);

  const leftBrowOuter = pt(landmarks, 70, DEFAULT_REGIONS.leftBrowOuter);
  const leftBrowArch = pt(landmarks, 105, DEFAULT_REGIONS.leftBrowArch);
  const leftBrowInner = pt(landmarks, 107, DEFAULT_REGIONS.leftBrowInner);

  const rightBrowInner = pt(landmarks, 336, DEFAULT_REGIONS.rightBrowInner);
  const rightBrowArch = pt(landmarks, 334, DEFAULT_REGIONS.rightBrowArch);
  const rightBrowOuter = pt(landmarks, 300, DEFAULT_REGIONS.rightBrowOuter);

  const leftBrow = avgPts(landmarks, [70, 63, 105, 66, 107], DEFAULT_FACE_ANCHORS.leftBrow);
  const rightBrow = avgPts(landmarks, [336, 296, 334, 293, 300], DEFAULT_FACE_ANCHORS.rightBrow);

  const noseTip = pt(landmarks, 1, DEFAULT_FACE_ANCHORS.noseTip);
  const noseBridge = pt(landmarks, 168, DEFAULT_FACE_ANCHORS.noseBridge);
  const noseAlarLeft = pt(landmarks, 129, DEFAULT_REGIONS.noseAlarLeft);
  const noseAlarRight = pt(landmarks, 358, DEFAULT_REGIONS.noseAlarRight);

  const mouthLeft = pt(landmarks, 61, DEFAULT_FACE_ANCHORS.mouthCenter);
  const mouthRight = pt(landmarks, 291, DEFAULT_FACE_ANCHORS.mouthCenter);
  const upperLipOuter = pt(landmarks, 0, DEFAULT_REGIONS.upperLipCenter);
  const upperLipInner = pt(landmarks, 13, DEFAULT_REGIONS.upperLipCenter);
  const lowerLipInner = pt(landmarks, 14, DEFAULT_REGIONS.lowerLipCenter);
  const lowerLipOuter = pt(landmarks, 17, DEFAULT_REGIONS.lowerLipCenter);

  const upperLipCenter = {
    x: (upperLipOuter.x + upperLipInner.x) * 0.5,
    y: (upperLipOuter.y + upperLipInner.y) * 0.5,
  };
  const lowerLipCenter = {
    x: (lowerLipInner.x + lowerLipOuter.x) * 0.5,
    y: (lowerLipInner.y + lowerLipOuter.y) * 0.5,
  };
  const mouthInnerCenter = {
    x: (upperLipInner.x + lowerLipInner.x) * 0.5,
    y: (upperLipInner.y + lowerLipInner.y) * 0.5,
  };
  const mouthCenter = {
    x: (mouthLeft.x + mouthRight.x + upperLipOuter.x + lowerLipOuter.x) * 0.25,
    y: (mouthLeft.y + mouthRight.y + upperLipOuter.y + lowerLipOuter.y) * 0.25,
  };

  const mouthWidth = Math.max(
    0.055,
    Math.hypot(mouthRight.x - mouthLeft.x, mouthRight.y - mouthLeft.y)
  );
  const mouthInnerGap = Math.hypot(
    lowerLipInner.x - upperLipInner.x,
    lowerLipInner.y - upperLipInner.y
  );
  const mouthHeight = Math.max(
    0.015,
    Math.hypot(lowerLipOuter.x - upperLipOuter.x, lowerLipOuter.y - upperLipOuter.y)
  );
  const mouthOpenRatio = Math.max(
    0,
    Math.min(1, (mouthInnerGap / mouthWidth - 0.04) / 0.42)
  );

  const leftCheek = avgPts(landmarks, [117, 118, 50], DEFAULT_FACE_ANCHORS.leftCheek);
  const rightCheek = avgPts(landmarks, [346, 347, 280], DEFAULT_FACE_ANCHORS.rightCheek);
  const cheekboneLeft = pt(landmarks, 116, DEFAULT_REGIONS.cheekboneLeft);
  const cheekboneRight = pt(landmarks, 345, DEFAULT_REGIONS.cheekboneRight);
  const templeLeft = pt(landmarks, 127, DEFAULT_REGIONS.templeLeft);
  const templeRight = pt(landmarks, 356, DEFAULT_REGIONS.templeRight);
  const jawContourLeft = pt(landmarks, 172, DEFAULT_REGIONS.jawContourLeft);
  const jawContourRight = pt(landmarks, 397, DEFAULT_REGIONS.jawContourRight);

  const faceCenter = {
    x: (jawLeft.x + jawRight.x) * 0.5,
    y: (forehead.y + chin.y) * 0.5,
  };
  const faceWidth = Math.max(
    0.15,
    Math.hypot(jawRight.x - jawLeft.x, jawRight.y - jawLeft.y)
  );
  const faceHeight = Math.max(
    0.19,
    Math.hypot(chin.x - forehead.x, chin.y - forehead.y)
  );
  const eyeAngle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);

  const rawRegions: FacialRegionMap = {
    upperLipCenter,
    lowerLipCenter,
    mouthInnerCenter,
    mouthOpenRatio,
    leftEyeOpenness,
    rightEyeOpenness,
    eyeAngle,
    leftBrowInner,
    leftBrowArch,
    leftBrowOuter,
    rightBrowInner,
    rightBrowArch,
    rightBrowOuter,
    noseAlarLeft,
    noseAlarRight,
    templeLeft,
    templeRight,
    cheekboneLeft,
    cheekboneRight,
    jawContourLeft,
    jawContourRight,
  };

  if (!smoothingState) {
    const poseMat = facialMatrix?.data
      ? new Float32Array(facialMatrix.data)
      : prev?.poseMatrix ?? null;
    return {
      detected: true,
      confidence: 1,
      faceCenter,
      faceWidth,
      faceHeight,
      rollAngle: eyeAngle,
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
      regions: rawRegions,
      blendshapes,
      poseMatrix: poseMat,
    };
  }

  const s = smoothingState;
  const poseMatrix = facialMatrix?.data
    ? s.smoothMatrix(facialMatrix.data, dtSec)
    : s.getCachedMatrix();

  return {
    detected: true,
    confidence: 1,
    faceCenter: s.smoothVec2('faceCenter', faceCenter, dtSec),
    faceWidth: s.smoothScalar('faceWidth', faceWidth, dtSec),
    faceHeight: s.smoothScalar('faceHeight', faceHeight, dtSec),
    rollAngle: s.smoothScalar('rollAngle', eyeAngle, dtSec, 2.2, 22.0),
    forehead: s.smoothVec2('forehead', forehead, dtSec),
    leftEye: s.smoothVec2('leftEye', leftEye, dtSec, 2.4, 24.0),
    rightEye: s.smoothVec2('rightEye', rightEye, dtSec, 2.4, 24.0),
    eyeWidth: s.smoothScalar('eyeWidth', eyeWidth, dtSec),
    leftBrow: s.smoothVec2('leftBrow', leftBrow, dtSec),
    rightBrow: s.smoothVec2('rightBrow', rightBrow, dtSec),
    noseTip: s.smoothVec2('noseTip', noseTip, dtSec, 2.4, 24.0),
    noseBridge: s.smoothVec2('noseBridge', noseBridge, dtSec),
    mouthCenter: s.smoothVec2('mouthCenter', mouthCenter, dtSec, 2.2, 22.0),
    mouthWidth: s.smoothScalar('mouthWidth', mouthWidth, dtSec),
    mouthHeight: s.smoothScalar('mouthHeight', mouthHeight, dtSec),
    leftCheek: s.smoothVec2('leftCheek', leftCheek, dtSec),
    rightCheek: s.smoothVec2('rightCheek', rightCheek, dtSec),
    jawLeft: s.smoothVec2('jawLeft', jawLeft, dtSec),
    jawRight: s.smoothVec2('jawRight', jawRight, dtSec),
    chin: s.smoothVec2('chin', chin, dtSec),
    regions: {
      upperLipCenter: s.smoothVec2('r.uLip', upperLipCenter, dtSec, 2.6, 26.0),
      lowerLipCenter: s.smoothVec2('r.lLip', lowerLipCenter, dtSec, 2.6, 26.0),
      mouthInnerCenter: s.smoothVec2('r.mIn', mouthInnerCenter, dtSec, 2.6, 26.0),
      mouthOpenRatio: s.smoothScalar('r.mOpen', mouthOpenRatio, dtSec, 4.0, 28.0),
      leftEyeOpenness: s.smoothScalar('r.lEyeO', leftEyeOpenness, dtSec, 5.0, 30.0),
      rightEyeOpenness: s.smoothScalar('r.rEyeO', rightEyeOpenness, dtSec, 5.0, 30.0),
      eyeAngle: s.smoothScalar('r.eyeA', eyeAngle, dtSec, 2.4, 22.0),
      leftBrowInner: s.smoothVec2('r.lbIn', leftBrowInner, dtSec),
      leftBrowArch: s.smoothVec2('r.lbArch', leftBrowArch, dtSec),
      leftBrowOuter: s.smoothVec2('r.lbOut', leftBrowOuter, dtSec),
      rightBrowInner: s.smoothVec2('r.rbIn', rightBrowInner, dtSec),
      rightBrowArch: s.smoothVec2('r.rbArch', rightBrowArch, dtSec),
      rightBrowOuter: s.smoothVec2('r.rbOut', rightBrowOuter, dtSec),
      noseAlarLeft: s.smoothVec2('r.nL', noseAlarLeft, dtSec),
      noseAlarRight: s.smoothVec2('r.nR', noseAlarRight, dtSec),
      templeLeft: s.smoothVec2('r.tL', templeLeft, dtSec),
      templeRight: s.smoothVec2('r.tR', templeRight, dtSec),
      cheekboneLeft: s.smoothVec2('r.cbL', cheekboneLeft, dtSec),
      cheekboneRight: s.smoothVec2('r.cbR', cheekboneRight, dtSec),
      jawContourLeft: s.smoothVec2('r.jcL', jawContourLeft, dtSec),
      jawContourRight: s.smoothVec2('r.jcR', jawContourRight, dtSec),
    },
    blendshapes: {
      eyeBlinkLeft: s.smoothScalar('bs.blL', blendshapes.eyeBlinkLeft, dtSec, 5.5, 30.0),
      eyeBlinkRight: s.smoothScalar('bs.blR', blendshapes.eyeBlinkRight, dtSec, 5.5, 30.0),
      mouthSmile: s.smoothScalar('bs.sm', blendshapes.mouthSmile, dtSec, 3.2, 22.0),
      jawOpen: s.smoothScalar('bs.jaw', blendshapes.jawOpen, dtSec, 4.2, 26.0),
      browInnerUp: s.smoothScalar('bs.biu', blendshapes.browInnerUp, dtSec, 3.2, 22.0),
      browOuterUp: s.smoothScalar('bs.bou', blendshapes.browOuterUp, dtSec, 3.2, 22.0),
      cheekPuff: s.smoothScalar('bs.cp', blendshapes.cheekPuff, dtSec, 3.0, 20.0),
    },
    poseMatrix,
  };
}
