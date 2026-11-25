const { spawnSync } = require('child_process');
const fs = require('fs');

const VIDEO_PATH = 'public/assets/aistudio/Creating_3D_animated_bunny_gift_e0516dda_8fa6f8bb.mp4';
const W = 720, H = 1280, N = W * H;

function getFrame(t) {
  const r = spawnSync(
    'ffmpeg',
    ['-ss', String(t), '-i', VIDEO_PATH, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'],
    { maxBuffer: 15 * 1024 * 1024 }
  );
  if (r.status !== 0) throw new Error(r.stderr.toString());
  return r.stdout;
}

// Compute box sum over radius R using summed area table (Float64Array)
function boxBlurGray(src, r) {
  const sat = new Float64Array((W + 1) * (H + 1));
  const W1 = W + 1;
  for (let y = 0; y < H; y++) {
    let rowSum = 0;
    const rowOff = y * W;
    const satRow = (y + 1) * W1;
    const satPrev = y * W1;
    for (let x = 0; x < W; x++) {
      rowSum += src[rowOff + x];
      sat[satRow + x + 1] = sat[satPrev + x + 1] + rowSum;
    }
  }
  const out = new Float32Array(N);
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(H - 1, y + r);
    const r0 = y0 * W1;
    const r1 = (y1 + 1) * W1;
    const hCount = y1 - y0 + 1;
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(W - 1, x + r) + 1;
      const area = hCount * (x1 - x0);
      out[y * W + x] = (sat[r1 + x1] - sat[r0 + x1] - sat[r1 + x0] + sat[r0 + x0]) / area;
    }
  }
  return out;
}

function gauss3Blur(src, passes = 2) {
  let cur = new Float32Array(src);
  let nxt = new Float32Array(N);
  for (let p = 0; p < passes; p++) {
    // horizontal 1-2-1
    for (let y = 0; y < H; y++) {
      const off = y * W;
      nxt[off] = (cur[off] * 3 + cur[off + 1]) * 0.25;
      for (let x = 1; x < W - 1; x++) {
        nxt[off + x] = (cur[off + x - 1] + 2 * cur[off + x] + cur[off + x + 1]) * 0.25;
      }
      nxt[off + W - 1] = (cur[off + W - 2] + cur[off + W - 1] * 3) * 0.25;
    }
    // vertical 1-2-1
    for (let x = 0; x < W; x++) {
      cur[x] = (nxt[x] * 3 + nxt[W + x]) * 0.25;
      for (let y = 1; y < H - 1; y++) {
        cur[y * W + x] = (nxt[(y - 1) * W + x] + 2 * nxt[y * W + x] + nxt[(y + 1) * W + x]) * 0.25;
      }
      cur[(H - 1) * W + x] = (nxt[(H - 2) * W + x] + nxt[(H - 1) * W + x] * 3) * 0.25;
    }
  }
  return cur;
}

// Precompute Frame 0 reference checkerboard & carrier
const f0Buf = getFrame(0);
const f0R = new Float32Array(N);
const f0G = new Float32Array(N);
const f0B = new Float32Array(N);
const lum0 = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const j = i * 3;
  f0R[i] = f0Buf[j] / 255;
  f0G[i] = f0Buf[j + 1] / 255;
  f0B[i] = f0Buf[j + 2] / 255;
  lum0[i] = (f0R[i] + f0G[i] + f0B[i]) / 3;
}
const mean0 = boxBlurGray(lum0, 10);
const C0 = new Float32Array(N);
const C0Sq = new Float32Array(N);
for (let i = 0; i < N; i++) {
  C0[i] = lum0[i] - mean0[i];
  C0Sq[i] = C0[i] * C0[i];
}
const c0Energy = boxBlurGray(C0Sq, 8);

function estimateVignetteAndBeta(rgbBuf) {
  const lum = new Float32Array(N);
  const sat = new Float32Array(N);
  const ratio = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const j = i * 3;
    const r = rgbBuf[j] / 255;
    const g = rgbBuf[j + 1] / 255;
    const b = rgbBuf[j + 2] / 255;
    lum[i] = (r + g + b) / 3;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    sat[i] = mx - mn;
    ratio[i] = lum[i] / Math.max(0.1, lum0[i]);
  }
  const meanL = boxBlurGray(lum, 10);
  const prod = new Float32Array(N);
  const lSq = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = lum[i] - meanL[i];
    prod[i] = d * C0[i];
    lSq[i] = d * d;
  }
  const cov = boxBlurGray(prod, 8);
  const lVar = boxBlurGray(lSq, 8);

  // Measure correlation and scale on 16x16 grid blocks
  const bW = Math.ceil(W / 16), bH = Math.ceil(H / 16);
  const blockScale = new Float32Array(bW * bH);
  const blockValid = new Uint8Array(bW * bH);
  const validScales = [];

  for (let by = 0; by < bH; by++) {
    for (let bx = 0; bx < bW; bx++) {
      let sumRatio = 0, sumCorr = 0, sumSat = 0, cnt = 0;
      const y0 = by * 16, y1 = Math.min(H, y0 + 16);
      const x0 = bx * 16, x1 = Math.min(W, x0 + 16);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const p = y * W + x;
          const denom = Math.sqrt(Math.max(1e-8, c0Energy[p] * lVar[p]));
          const corr = cov[p] / denom;
          sumRatio += ratio[p];
          sumCorr += corr;
          sumSat += sat[p];
          cnt++;
        }
      }
      const mCorr = sumCorr / cnt;
      const mSat = sumSat / cnt;
      const mRatio = sumRatio / cnt;
      const bIdx = by * bW + bx;
      if (mCorr > 0.55 && mSat < 0.06 && mRatio > 0.35 && mRatio < 1.15) {
        blockScale[bIdx] = mRatio;
        blockValid[bIdx] = 1;
        validScales.push(mRatio);
      }
    }
  }
  validScales.sort((a, b) => a - b);
  const fallbackScale = validScales.length ? validScales[Math.floor(validScales.length / 2)] : 1.0;

  // Fill invalid blocks via iterative nearest-neighbor diffusion (spatial smoothing of vignette)
  let bCur = new Float32Array(bW * bH);
  for (let i = 0; i < bW * bH; i++) {
    bCur[i] = blockValid[i] ? blockScale[i] : fallbackScale;
  }
  for (let iter = 0; iter < 18; iter++) {
    const bNxt = new Float32Array(bCur);
    for (let by = 0; by < bH; by++) {
      for (let bx = 0; bx < bW; bx++) {
        const idx = by * bW + bx;
        if (blockValid[idx]) continue;
        let s = 0, w = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const ny = by + dy, nx = bx + dx;
            if (ny >= 0 && ny < bH && nx >= 0 && nx < bW) {
              const nIdx = ny * bW + nx;
              const wt = blockValid[nIdx] ? 2.0 : 1.0;
              s += bCur[nIdx] * wt;
              w += wt;
            }
          }
        }
        bNxt[idx] = s / w;
      }
    }
    bCur = bNxt;
  }

  // Bilinearly upsample block vignette scale + compute pixelwise beta = cov / (c0Energy * V)
  const scaleField = new Float32Array(N);
  const beta = new Float32Array(N);
  const corrField = new Float32Array(N);
  for (let y = 0; y < H; y++) {
    const fy = (y - 7.5) / 16;
    const y0 = Math.max(0, Math.min(bH - 1, Math.floor(fy)));
    const y1 = Math.max(0, Math.min(bH - 1, y0 + 1));
    const ty = Math.max(0, Math.min(1, fy - y0));
    for (let x = 0; x < W; x++) {
      const fx = (x - 7.5) / 16;
      const x0 = Math.max(0, Math.min(bW - 1, Math.floor(fx)));
      const x1 = Math.max(0, Math.min(bW - 1, x0 + 1));
      const tx = Math.max(0, Math.min(1, fx - x0));
      const v00 = bCur[y0 * bW + x0];
      const v10 = bCur[y0 * bW + x1];
      const v01 = bCur[y1 * bW + x0];
      const v11 = bCur[y1 * bW + x1];
      const v = (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty;
      const p = y * W + x;
      scaleField[p] = v;
      beta[p] = cov[p] / Math.max(1e-7, c0Energy[p] * v);
      corrField[p] = cov[p] / Math.sqrt(Math.max(1e-8, c0Energy[p] * lVar[p]));
    }
  }
  return { scaleField, beta, corrField, lum, sat };
}

function matteFrame(rgbBuf) {
  const { scaleField, beta, corrField, sat } = estimateVignetteAndBeta(rgbBuf);

  // 1. Per-pixel background prediction BG(p) = V(p) * BG0(p)
  const bgR = new Float32Array(N);
  const bgG = new Float32Array(N);
  const bgB = new Float32Array(N);
  const negAlpha = new Float32Array(N);
  const posGlow = new Float32Array(N);
  const colorDiff = new Float32Array(N);

  for (let p = 0; p < N; p++) {
    const v = scaleField[p];
    const br = Math.min(1, f0R[p] * v);
    const bg = Math.min(1, f0G[p] * v);
    const bb = Math.min(1, f0B[p] * v);
    bgR[p] = br;
    bgG[p] = bg;
    bgB[p] = bb;

    const j = p * 3;
    const ir = rgbBuf[j] / 255;
    const ig = rgbBuf[j + 1] / 255;
    const ib = rgbBuf[j + 2] / 255;

    const dr = ir - br;
    const dg = ig - bg;
    const db = ib - bb;

    colorDiff[p] = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));

    // Required alpha to explain darkening below BG (e.g. purple/pink/gold absorption or fur shadow)
    const nr = dr < 0 ? -dr / Math.max(0.2, br) : 0;
    const ng = dg < 0 ? -dg / Math.max(0.2, bg) : 0;
    const nb = db < 0 ? -db / Math.max(0.2, bb) : 0;
    negAlpha[p] = Math.max(nr, ng, nb);

    // Bright additive glow above BG (e.g. gold/white sparkles over gray or dimmed BG)
    const pr = dr > 0 ? dr : 0;
    const pg = dg > 0 ? dg : 0;
    const pb = db > 0 ? db : 0;
    posGlow[p] = Math.max(pr, pg, pb);
  }

  // 2. High-confidence pure checkerboard cores guarded by 11x11 neighborhood mean (never splits alternating 14x14 squares!)
  const meanDiff11 = boxBlurGray(colorDiff, 5);
  const meanSat11 = boxBlurGray(sat, 5);
  const smoothDiff = gauss3Blur(colorDiff, 2);
  const isPureBgCore = new Uint8Array(N);
  const isBgWalkable = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    if (meanDiff11[p] < 0.036 && meanSat11[p] < 0.036 && corrField[p] > 0.72 && beta[p] > 0.68) {
      isPureBgCore[p] = 1;
    }
    if (meanDiff11[p] < 0.042 && meanSat11[p] < 0.045 && corrField[p] > 0.42 && beta[p] > 0.40) {
      isBgWalkable[p] = 1;
    }
  }

  // Flood-fill bgMask starting from frame borders AND any interior pure-checkerboard cores ("kasuloksulukan")
  const bgMask = new Uint8Array(N);
  const queue = new Int32Array(N);
  let head = 0, tail = 0;
  for (let x = 0; x < W; x++) {
    if (isBgWalkable[x]) { bgMask[x] = 1; queue[tail++] = x; }
    const bot = (H - 1) * W + x;
    if (isBgWalkable[bot]) { bgMask[bot] = 1; queue[tail++] = bot; }
  }
  for (let y = 1; y < H - 1; y++) {
    const l = y * W;
    const r = l + W - 1;
    if (isBgWalkable[l]) { bgMask[l] = 1; queue[tail++] = l; }
    if (isBgWalkable[r]) { bgMask[r] = 1; queue[tail++] = r; }
  }
  for (let p = 0; p < N; p++) {
    if (!bgMask[p] && isPureBgCore[p]) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  }
  while (head < tail) {
    const p = queue[head++];
    const y = (p / W) | 0;
    const x = p - y * W;
    if (x > 0) { const q = p - 1; if (!bgMask[q] && isBgWalkable[q]) { bgMask[q] = 1; queue[tail++] = q; } }
    if (x < W - 1) { const q = p + 1; if (!bgMask[q] && isBgWalkable[q]) { bgMask[q] = 1; queue[tail++] = q; } }
    if (y > 0) { const q = p - W; if (!bgMask[q] && isBgWalkable[q]) { bgMask[q] = 1; queue[tail++] = q; } }
    if (y < H - 1) { const q = p + W; if (!bgMask[q] && isBgWalkable[q]) { bgMask[q] = 1; queue[tail++] = q; } }
  }

  // Compute exact pixel distance from bgMask into foreground
  const distBg = new Int16Array(N);
  distBg.fill(9999);
  head = 0; tail = 0;
  for (let p = 0; p < N; p++) {
    if (bgMask[p]) {
      distBg[p] = 0;
      queue[tail++] = p;
    }
  }
  while (head < tail) {
    const p = queue[head++];
    const d = distBg[p] + 1;
    if (d > 24) continue;
    const y = (p / W) | 0;
    const x = p - y * W;
    if (x > 0) { const q = p - 1; if (distBg[q] > d) { distBg[q] = d; queue[tail++] = q; } }
    if (x < W - 1) { const q = p + 1; if (distBg[q] > d) { distBg[q] = d; queue[tail++] = q; } }
    if (y > 0) { const q = p - W; if (distBg[q] > d) { distBg[q] = d; queue[tail++] = q; } }
    if (y < H - 1) { const q = p + W; if (distBg[q] > d) { distBg[q] = d; queue[tail++] = q; } }
  }

  // 3. Solid foreground mask: regions completely covering the checkerboard (bunny fur, blush, eyes, box, hearts)
  const solidMask = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    if (bgMask[p]) continue;
    const j = p * 3;
    const mx = Math.max(rgbBuf[j], rgbBuf[j + 1], rgbBuf[j + 2]) / 255;
    const notChecker = corrField[p] < 0.45 || beta[p] < 0.28;
    const isColorOpaque = negAlpha[p] > 0.34 || sat[p] > 0.20;
    const isWhiteOpaque = distBg[p] >= 3 && notChecker && mx > 0.70;
    const isCoveredCore = distBg[p] >= 5 && notChecker && (colorDiff[p] > 0.030 || sat[p] > 0.042);
    if (isColorOpaque || isWhiteOpaque || isCoveredCore) {
      solidMask[p] = 1;
    }
  }

  // Fill interior gaps INSIDE solid objects (e.g. bunny pink blush/nose/eyes/bow speculars),
  // ONLY if the gap does NOT contain correlated checkerboard (mean corrField < 0.45)!
  const holeVis = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    if (solidMask[p] || bgMask[p] || holeVis[p]) continue;
    let cHead = 0, cTail = 0;
    const comp = [];
    let touchesBg = false;
    let sumCorr = 0;
    queue[cTail++] = p;
    holeVis[p] = 1;
    while (cHead < cTail) {
      const cur = queue[cHead++];
      comp.push(cur);
      sumCorr += Math.max(0, corrField[cur]);
      const y = (cur / W) | 0;
      const x = cur - y * W;
      if (x === 0 || x === W - 1 || y === 0 || y === H - 1) touchesBg = true;
      const nbs = [];
      if (x > 0) nbs.push(cur - 1);
      if (x < W - 1) nbs.push(cur + 1);
      if (y > 0) nbs.push(cur - W);
      if (y < H - 1) nbs.push(cur + W);
      for (let k = 0; k < nbs.length; k++) {
        const q = nbs[k];
        if (bgMask[q]) touchesBg = true;
        else if (!solidMask[q] && !holeVis[q]) {
          holeVis[q] = 1;
          queue[cTail++] = q;
        }
      }
    }
    if (!touchesBg && comp.length < 4000 && sumCorr / comp.length < 0.45) {
      for (let k = 0; k < comp.length; k++) solidMask[comp[k]] = 1;
    }
  }

  // 4. Separate physical occlusion alpha (a_over) from additive glow luminance (I - (1 - a_over) * BG)
  const rawOver = new Float32Array(N);
  const rawGlowMag = new Float32Array(N);
  const rawGlowR = new Float32Array(N);
  const rawGlowG = new Float32Array(N);
  const rawGlowB = new Float32Array(N);

  for (let p = 0; p < N; p++) {
    if (solidMask[p]) {
      rawOver[p] = 1.0;
      continue;
    }
    if (bgMask[p]) {
      rawOver[p] = 0.0;
      continue;
    }
    const effBeta = corrField[p] > 0.35 ? Math.max(0, Math.min(1.05, beta[p])) : 0.0;
    const occ = Math.max(0, Math.min(1, 1.0 - effBeta));
    const diffGate = Math.max(0, Math.min(1, (smoothDiff[p] - 0.020) / 0.045));
    const satGate = Math.max(0, Math.min(1, (sat[p] - 0.020) / 0.045));
    const occGate = Math.min(1, Math.max(diffGate, satGate, distBg[p] >= 3 ? Math.max(0, Math.min(1, (0.36 - effBeta) / 0.20)) : 0));

    let aOver = Math.max(negAlpha[p] * 1.05, occ * occGate);
    if (corrField[p] > 0.72 && beta[p] > 0.78 && negAlpha[p] < 0.06) {
      aOver = 0.0;
    }
    rawOver[p] = Math.max(0, Math.min(1, aOver));
  }

  const smoothOver = gauss3Blur(rawOver, 1);

  for (let p = 0; p < N; p++) {
    if (solidMask[p] || bgMask[p]) continue;
    const aOver = Math.max(rawOver[p], smoothOver[p] * 0.7);
    const bgRemain = 1.0 - aOver;
    const j = p * 3;
    const ir = rgbBuf[j] / 255;
    const ig = rgbBuf[j + 1] / 255;
    const ib = rgbBuf[j + 2] / 255;
    const pr = Math.max(0, ir - bgRemain * bgR[p]);
    const pg = Math.max(0, ig - bgRemain * bgG[p]);
    const pb = Math.max(0, ib - bgRemain * bgB[p]);
    rawGlowR[p] = pr;
    rawGlowG[p] = pg;
    rawGlowB[p] = pb;
    let gMag = Math.max(pr, pg, pb);
    if (corrField[p] > 0.65 && beta[p] > 0.74) {
      // Smoothly suppress very faint vignette noise (< 0.065) over intact checkerboard
      const fade = Math.max(0, Math.min(1, (gMag - 0.065) / 0.14));
      gMag *= fade;
      rawGlowR[p] *= fade;
      rawGlowG[p] *= fade;
      rawGlowB[p] *= fade;
    }
    rawGlowMag[p] = Math.max(0, Math.min(1, gMag * 1.15));
  }

  // Blur glow fields across 15x15 period ONLY blended in where faint halo sits over visible checkerboard
  const haloGlowR = boxBlurGray(rawGlowR, 5);
  const haloGlowG = boxBlurGray(rawGlowG, 5);
  const haloGlowB = boxBlurGray(rawGlowB, 5);
  const smoothGlow = gauss3Blur(rawGlowMag, 2);
  const finalAlpha = new Float32Array(N);
  const finalOver = new Float32Array(N);

  for (let p = 0; p < N; p++) {
    if (solidMask[p]) {
      finalAlpha[p] = 1.0;
      finalOver[p] = 1.0;
    } else if (bgMask[p]) {
      const edgeA = Math.max(smoothOver[p], smoothGlow[p]);
      finalAlpha[p] = edgeA > 0.06 ? edgeA * 0.45 : 0.0;
      finalOver[p] = smoothOver[p] > 0.06 ? smoothOver[p] * 0.45 : 0.0;
    } else {
      const aO = Math.max(rawOver[p], smoothOver[p]);
      const hMag = Math.max(haloGlowR[p], haloGlowG[p], haloGlowB[p]) * 1.15;
      // Blend toward de-rippled halo alpha when checkerboard is strongly visible behind faint glow
      const haloMix = (corrField[p] > 0.58 && beta[p] > 0.64 && rawGlowMag[p] < 0.25)
        ? Math.min(1, (corrField[p] - 0.55) * 3.0)
        : 0.0;
      const aG = Math.max(rawGlowMag[p], smoothGlow[p]) * (1 - haloMix) + Math.min(1, hMag) * haloMix;
      finalOver[p] = Math.min(1, aO);
      finalAlpha[p] = Math.max(0, Math.min(1, Math.max(aO, aG)));
    }
  }

  // 5. Reconstruct clean un-premultiplied foreground RGB: premul = I - (1 - a_over) * BG
  const outRGBA = Buffer.alloc(N * 4);
  for (let p = 0; p < N; p++) {
    const a = finalAlpha[p];
    const j = p * 3;
    const k = p * 4;
    if (a <= 0.008) {
      outRGBA[k] = 0;
      outRGBA[k + 1] = 0;
      outRGBA[k + 2] = 0;
      outRGBA[k + 3] = 0;
      continue;
    }
    const ir = rgbBuf[j] / 255;
    const ig = rgbBuf[j + 1] / 255;
    const ib = rgbBuf[j + 2] / 255;

    if (solidMask[p] || a >= 0.98) {
      outRGBA[k] = Math.round(ir * 255);
      outRGBA[k + 1] = Math.round(ig * 255);
      outRGBA[k + 2] = Math.round(ib * 255);
      outRGBA[k + 3] = Math.round(a * 255);
      continue;
    }

    const bgRemain = 1.0 - finalOver[p];
    let pr = Math.max(0, ir - bgRemain * bgR[p]);
    let pg = Math.max(0, ig - bgRemain * bgG[p]);
    let pb = Math.max(0, ib - bgRemain * bgB[p]);

    const haloMix = (corrField[p] > 0.58 && beta[p] > 0.64 && rawGlowMag[p] < 0.25)
      ? Math.min(1, (corrField[p] - 0.55) * 3.0)
      : 0.0;
    if (haloMix > 0) {
      pr = pr * (1 - haloMix) + haloGlowR[p] * haloMix;
      pg = pg * (1 - haloMix) + haloGlowG[p] * haloMix;
      pb = pb * (1 - haloMix) + haloGlowB[p] * haloMix;
    }

    const aDiv = Math.max(a, 0.12);
    const fr = pr / aDiv;
    const fg = pg / aDiv;
    const fb = pb / aDiv;

    outRGBA[k] = Math.round(Math.max(0, Math.min(1, fr)) * 255);
    outRGBA[k + 1] = Math.round(Math.max(0, Math.min(1, fg)) * 255);
    outRGBA[k + 2] = Math.round(Math.max(0, Math.min(1, fb)) * 255);
    outRGBA[k + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
  }
  return outRGBA;
}

// Test f1 (1.2s), f3 (3.5s), f6 (6.0s) side-by-side composited onto split light-gray (#EFEFF4) / deep purple (#3B0764)
const times = [1.2, 3.5, 6.0];
const outW = W * times.length;
const outBuf = Buffer.alloc(outW * H * 3);

times.forEach((t, idx) => {
  const frame = getFrame(t);
  const rgba = matteFrame(frame);
  const xOff = idx * W;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const src = (y * W + x) * 4;
      const a = rgba[src + 3] / 255;
      // Split left half light gray [236, 236, 242], right half deep purple [59, 7, 100]
      const bgR = x < W / 2 ? 236 : 59;
      const bgG = x < W / 2 ? 236 : 7;
      const bgB = x < W / 2 ? 242 : 100;
      const dst = (y * outW + (xOff + x)) * 3;
      outBuf[dst] = Math.round(rgba[src] * a + bgR * (1 - a));
      outBuf[dst + 1] = Math.round(rgba[src + 1] * a + bgG * (1 - a));
      outBuf[dst + 2] = Math.round(rgba[src + 2] * a + bgB * (1 - a));
    }
  }
});

spawnSync('ffmpeg', [
  '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${outW}x${H}`, '-i', 'pipe:0',
  '.aistudio_bunny_test2.png'
], { input: outBuf });
console.log('Wrote .aistudio_bunny_test2.png');
