import { useEffect, useRef } from 'react';
import type { FaceAnchors, Vec2 } from './beautyEngine';
import {
  getThreeDStickerPreset,
  getThreeDStickerPresetForEffect,
} from './camera/presetRegistry';
import { ThreeStickerRenderer } from './camera/threeStickerRenderer';
import { performanceManager } from '../../utils/performanceManager';
import {
  LIVE_STICKERS_CATALOG,
  type LiveEffectConfig,
  type LiveStickerConfig,
  type LiveStickerItem,
} from './liveSetupTypes';

interface LiveEffectStickerOverlayProps {
  effectConfig: LiveEffectConfig;
  stickerConfig: LiveStickerConfig;
  anchorsRef: { current: FaceAnchors };
  mirror: boolean;
  videoAspect: number;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  hue: number;
  color: string;
}

function mapVideoPointToScreen(
  pt: Vec2,
  viewW: number,
  viewH: number,
  videoAspect: number,
  mirror: boolean
): Vec2 {
  const safeAspect = videoAspect > 0.1 ? videoAspect : 9 / 16;
  const viewAspect = Math.max(0.1, viewW / Math.max(1, viewH));
  let scaleX = 1;
  let scaleY = 1;
  if (viewAspect > safeAspect) {
    scaleY = safeAspect / viewAspect;
  } else {
    scaleX = viewAspect / safeAspect;
  }
  const mx = mirror ? 1 - pt.x : pt.x;
  const sx = ((mx - 0.5) / scaleX + 0.5) * viewW;
  const sy = ((pt.y - 0.5) / scaleY + 0.5) * viewH;
  return { x: sx, y: sy };
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const s = size * 0.5;
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(s * 0.9, -s * 0.55, s * 1.4, s * 0.45, 0, s * 1.3);
  ctx.bezierCurveTo(-s * 1.4, s * 0.45, -s * 0.9, -s * 0.55, 0, s * 0.35);
  ctx.fill();
  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  points: number,
  color: string,
  alpha: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const innerR = outerR * 0.42;
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBunnyFaceRig(
  ctx: CanvasRenderingContext2D,
  forehead: Vec2,
  nose: Vec2,
  leftCheek: Vec2,
  rightCheek: Vec2,
  faceWidthPx: number,
  roll: number,
  t: number,
  intensity: number
) {
  const alpha = Math.min(1, 0.4 + intensity * 0.6);
  const earW = Math.max(12, faceWidthPx * 0.16);
  const earH = Math.max(30, faceWidthPx * 0.44);
  const wiggle = Math.sin(t * 3.2) * 0.08;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(forehead.x, forehead.y - faceWidthPx * 0.1);
  ctx.rotate(roll);

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * faceWidthPx * 0.23, 0);
    ctx.rotate(side * (0.18 + wiggle));

    const grad = ctx.createLinearGradient(0, 0, 0, -earH);
    grad.addColorStop(0, '#F5D0FE');
    grad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(232,121,249,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -earH * 0.5, earW * 0.55, earH * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.ellipse(0, -earH * 0.48, earW * 0.28, earH * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(nose.x, nose.y);
  ctx.rotate(roll);
  ctx.fillStyle = '#FB7185';
  ctx.beginPath();
  ctx.ellipse(0, 0, faceWidthPx * 0.055, faceWidthPx * 0.038, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    for (let j = -1; j <= 1; j += 1) {
      ctx.beginPath();
      ctx.moveTo(side * faceWidthPx * 0.1, j * 3);
      ctx.lineTo(side * faceWidthPx * 0.32, j * 6 - 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  drawHeart(ctx, leftCheek.x, leftCheek.y, Math.max(8, faceWidthPx * 0.08), '#F9A8D4', alpha * 0.7);
  drawHeart(ctx, rightCheek.x, rightCheek.y, Math.max(8, faceWidthPx * 0.08), '#F9A8D4', alpha * 0.7);
}

function drawCatFaceRig(
  ctx: CanvasRenderingContext2D,
  forehead: Vec2,
  nose: Vec2,
  faceWidthPx: number,
  roll: number,
  t: number,
  intensity: number
) {
  const alpha = Math.min(1, 0.4 + intensity * 0.6);
  const earSize = Math.max(18, faceWidthPx * 0.24);
  const pulse = 1 + Math.sin(t * 4) * 0.04;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(forehead.x, forehead.y - faceWidthPx * 0.06);
  ctx.rotate(roll);
  ctx.scale(pulse, pulse);

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * faceWidthPx * 0.28, 0);
    ctx.rotate(side * 0.25);
    ctx.fillStyle = '#581C87';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-earSize * 0.55, 0);
    ctx.lineTo(0, -earSize);
    ctx.lineTo(earSize * 0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.moveTo(-earSize * 0.28, -2);
    ctx.lineTo(0, -earSize * 0.62);
    ctx.lineTo(earSize * 0.28, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(nose.x, nose.y);
  ctx.rotate(roll);
  ctx.fillStyle = '#F472B6';
  ctx.beginPath();
  ctx.moveTo(-faceWidthPx * 0.045, -2);
  ctx.lineTo(faceWidthPx * 0.045, -2);
  ctx.lineTo(0, faceWidthPx * 0.04);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(233,213,255,0.88)';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    for (let j = -1; j <= 1; j += 1) {
      ctx.beginPath();
      ctx.moveTo(side * faceWidthPx * 0.12, j * 3);
      ctx.lineTo(side * faceWidthPx * 0.36, j * 7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFantasyCrownRig(
  ctx: CanvasRenderingContext2D,
  forehead: Vec2,
  faceWidthPx: number,
  roll: number,
  t: number,
  intensity: number
) {
  const alpha = Math.min(1, 0.45 + intensity * 0.55);
  const w = Math.max(28, faceWidthPx * 0.46);
  const h = w * 0.52;
  const bob = Math.sin(t * 2.5) * 3;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(forehead.x, forehead.y - faceWidthPx * 0.14 + bob);
  ctx.rotate(roll);

  const grad = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, -h);
  grad.addColorStop(0, '#A855F7');
  grad.addColorStop(0.5, '#F4D06F');
  grad.addColorStop(1, '#E879F9');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#FFF7D6';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 0);
  ctx.lineTo(-w * 0.55, -h * 0.72);
  ctx.lineTo(-w * 0.22, -h * 0.35);
  ctx.lineTo(0, -h);
  ctx.lineTo(w * 0.22, -h * 0.35);
  ctx.lineTo(w * 0.55, -h * 0.72);
  ctx.lineTo(w * 0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 4; i += 1) {
    const a = t * 2 + (i * Math.PI) / 2;
    drawStar(
      ctx,
      Math.cos(a) * w * 0.75,
      -h * 0.5 + Math.sin(a) * 10,
      4.5,
      4,
      '#FDE047',
      alpha,
      t * 1.5
    );
  }
  ctx.restore();
}

function drawStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  sticker: LiveStickerItem,
  anchors: FaceAnchors,
  w: number,
  h: number,
  videoAspect: number,
  mirror: boolean,
  t: number
) {
  const faceW = Math.max(64, anchors.faceWidth * Math.min(w, h) * 0.95);
  const pulse = sticker.animated ? 1 + Math.sin(t * 4) * 0.08 : 1;
  const bob = sticker.animated ? Math.sin(t * 2.6) * 4 : 0;

  const forehead = anchors.detected
    ? mapVideoPointToScreen(anchors.forehead, w, h, videoAspect, mirror)
    : { x: w * 0.5, y: h * 0.22 };
  const leftCheek = anchors.detected
    ? mapVideoPointToScreen(anchors.leftCheek, w, h, videoAspect, mirror)
    : { x: w * 0.32, y: h * 0.52 };
  const rightCheek = anchors.detected
    ? mapVideoPointToScreen(anchors.rightCheek, w, h, videoAspect, mirror)
    : { x: w * 0.68, y: h * 0.52 };
  const leftEye = anchors.detected
    ? mapVideoPointToScreen(anchors.leftEye, w, h, videoAspect, mirror)
    : { x: w * 0.4, y: h * 0.4 };
  const rightEye = anchors.detected
    ? mapVideoPointToScreen(anchors.rightEye, w, h, videoAspect, mirror)
    : { x: w * 0.6, y: h * 0.4 };

  const roll = anchors.detected ? (mirror ? -anchors.rollAngle : anchors.rollAngle) : 0;

  if (sticker.id === 'crown_royal' || sticker.id === 'premium_cosmic') {
    drawFantasyCrownRig(ctx, forehead, faceW, roll, t, 0.95);
    return;
  }

  if (sticker.id === 'bunny_ears') {
    const nose = anchors.detected
      ? mapVideoPointToScreen(anchors.noseTip, w, h, videoAspect, mirror)
      : { x: w * 0.5, y: h * 0.5 };
    drawBunnyFaceRig(ctx, forehead, nose, leftCheek, rightCheek, faceW, roll, t, 0.95);
    return;
  }

  if (sticker.id === 'cat_whiskers') {
    const nose = anchors.detected
      ? mapVideoPointToScreen(anchors.noseTip, w, h, videoAspect, mirror)
      : { x: w * 0.5, y: h * 0.5 };
    drawCatFaceRig(ctx, forehead, nose, faceW, roll, t, 0.95);
    return;
  }

  if (sticker.id === 'funny_sunglasses') {
    const midX = (leftEye.x + rightEye.x) * 0.5;
    const midY = (leftEye.y + rightEye.y) * 0.5;
    const eyeDist = Math.max(28, Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y));
    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(roll);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    const lensW = eyeDist * 0.68;
    const lensH = eyeDist * 0.42;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(side * eyeDist * 0.5 - lensW * 0.5, -lensH * 0.5, lensW, lensH, 6);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-eyeDist * 0.16, -2);
    ctx.lineTo(eyeDist * 0.16, -2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = Math.round(Math.max(20, Math.min(40, faceW * 0.28)) * pulse);
  ctx.font = `${fontSize}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;

  if (sticker.placement === 'cheeks') {
    ctx.fillText(sticker.emoji, leftCheek.x, leftCheek.y + bob);
    ctx.fillText(sticker.emoji, rightCheek.x, rightCheek.y - bob);
  } else if (sticker.placement === 'floating') {
    for (let i = 0; i < 3; i += 1) {
      const a = t * 1.6 + (i * Math.PI * 2) / 3;
      const fx = forehead.x + Math.cos(a) * faceW * 0.48;
      const fy = forehead.y - faceW * 0.1 + Math.sin(a) * faceW * 0.18;
      ctx.globalAlpha = 0.85;
      ctx.fillText(sticker.emoji, fx, fy);
    }
  } else if (sticker.placement === 'frame_top') {
    ctx.fillText(sticker.emoji, w * 0.18, 24 + bob);
    ctx.fillText(sticker.emoji, w * 0.82, 24 - bob);
  } else {
    ctx.translate(forehead.x, forehead.y - faceW * 0.24 + bob);
    ctx.rotate(roll);
    ctx.fillText(sticker.emoji, 0, 0);
  }
  ctx.restore();
}

export type EffectParticle = Particle;

const cachedGlowGradMap = new WeakMap<
  CanvasRenderingContext2D,
  { key: string; grad: CanvasGradient }
>();

export function createEffectParticles(count = 16): EffectParticle[] {
  const list: EffectParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const hue = Math.round(265 + Math.random() * 65);
    list.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.12,
      vy: 0.08 + Math.random() * 0.18,
      size: 3 + Math.random() * 6,
      alpha: 0.4 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      hue,
      color: `hsla(${hue}, 92%, 76%, 1)`,
    });
  }
  return list;
}

export function needs2DEffectCanvas(
  effectConfig: LiveEffectConfig,
  stickerConfig: LiveStickerConfig,
  threeReady: boolean
): boolean {
  if (effectConfig.enabled && effectConfig.id !== 'none') {
    const has3dEffect = Boolean(getThreeDStickerPresetForEffect(effectConfig.id));
    if (!has3dEffect || !threeReady) return true;
  }
  if (stickerConfig.enabled && stickerConfig.id) {
    const has3dSticker = Boolean(getThreeDStickerPreset(stickerConfig.id));
    if (!has3dSticker || !threeReady) return true;
  }
  return false;
}

export function drawEffectsAndStickerFrame(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dt: number;
  timeSec: number;
  effectConfig: LiveEffectConfig;
  stickerConfig: LiveStickerConfig;
  anchors: FaceAnchors;
  videoAspect: number;
  mirror: boolean;
  particles: EffectParticle[];
  reduceMotion?: boolean;
  skipThreeDRigs?: boolean;
}): void {
  const {
    ctx,
    width: w,
    height: h,
    dt,
    timeSec: t,
    effectConfig: eff,
    stickerConfig: stk,
    anchors,
    videoAspect,
    mirror,
    particles,
    reduceMotion = false,
    skipThreeDRigs = false,
  } = params;

  const intensity = Math.max(0, Math.min(1, eff.intensity / 100));

  if (eff.enabled && eff.id !== 'none' && intensity > 0.01 && w > 8 && h > 8) {
    if (
      eff.id === 'soft_lighting' ||
      eff.id === 'golden_glow' ||
      eff.id === 'pink_glow'
    ) {
      const qIntensity = Math.round(intensity * 25) / 25;
      const cacheKey = `${eff.id}:${qIntensity}:${Math.round(w)}:${Math.round(h)}`;
      let cached = cachedGlowGradMap.get(ctx);
      if (!cached || cached.key !== cacheKey) {
        const g = ctx.createRadialGradient(
          w * 0.5,
          h * 0.42,
          w * 0.18,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * 0.72
        );
        if (eff.id === 'golden_glow') {
          g.addColorStop(0, `rgba(250, 204, 21, ${0.1 * qIntensity})`);
          g.addColorStop(0.6, `rgba(244, 208, 111, ${0.06 * qIntensity})`);
          g.addColorStop(1, `rgba(217, 119, 6, ${0.32 * qIntensity})`);
        } else if (eff.id === 'pink_glow') {
          g.addColorStop(0, `rgba(249, 168, 212, ${0.1 * qIntensity})`);
          g.addColorStop(0.65, `rgba(236, 72, 153, ${0.12 * qIntensity})`);
          g.addColorStop(1, `rgba(190, 24, 93, ${0.34 * qIntensity})`);
        } else {
          g.addColorStop(0, `rgba(255, 255, 255, ${0.12 * qIntensity})`);
          g.addColorStop(0.7, `rgba(233, 213, 255, ${0.08 * qIntensity})`);
          g.addColorStop(1, `rgba(168, 85, 247, ${0.24 * qIntensity})`);
        }
        cached = { key: cacheKey, grad: g };
        cachedGlowGradMap.set(ctx, cached);
      }
      ctx.fillStyle = cached.grad;
      ctx.fillRect(0, 0, w, h);
    }

    if (
      eff.id === 'sparkles' ||
      eff.id === 'floating_hearts' ||
      eff.id === 'stars' ||
      eff.id === 'snow' ||
      eff.id === 'magical_particles' ||
      eff.id === 'fantasy_effects'
    ) {
      const count = Math.max(6, Math.round(particles.length * intensity));
      for (let i = 0; i < count; i += 1) {
        const p = particles[i];
        if (!reduceMotion) {
          if (eff.id === 'floating_hearts') {
            p.y -= p.vy * dt * 0.75;
            p.x += Math.sin(t * 2 + p.phase) * 0.04 * dt;
            if (p.y < -0.05) {
              p.y = 1.05;
              p.x = Math.random();
            }
          } else if (eff.id === 'snow') {
            p.y += p.vy * dt * 0.85;
            p.x += Math.sin(t * 1.5 + p.phase) * 0.06 * dt;
            if (p.y > 1.05) {
              p.y = -0.05;
              p.x = Math.random();
            }
          } else {
            p.y -= p.vy * dt * 0.35;
            p.x += p.vx * dt * 0.35;
            if (p.y < -0.05) p.y = 1.05;
            if (p.x < -0.05) p.x = 1.05;
            if (p.x > 1.05) p.x = -0.05;
          }
        }

        const px = p.x * w;
        const py = p.y * h;
        const twinkle = 0.55 + 0.45 * Math.sin(t * 3.5 + p.phase);
        const alpha = p.alpha * twinkle * intensity;

        if (eff.id === 'floating_hearts') {
          drawHeart(ctx, px, py, p.size * 1.4, '#F472B6', alpha);
        } else if (eff.id === 'snow') {
          ctx.globalAlpha = alpha * 0.9;
          ctx.fillStyle = '#E0F2FE';
          ctx.beginPath();
          ctx.arc(px, py, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (eff.id === 'stars' || eff.id === 'sparkles') {
          drawStar(
            ctx,
            px,
            py,
            p.size * 0.85,
            eff.id === 'sparkles' ? 4 : 5,
            eff.id === 'sparkles' ? '#FDE047' : '#DDD6FE',
            alpha,
            t + p.phase
          );
        } else {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.28;
          ctx.beginPath();
          ctx.arc(px, py, p.size * 0.78, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(px, py, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    const has3DEffect = Boolean(getThreeDStickerPresetForEffect(eff.id));
    if (
      !skipThreeDRigs &&
      has3DEffect &&
      (eff.id === 'bunny_effects' ||
        eff.id === 'cat_effects' ||
        eff.id === 'fantasy_effects')
    ) {
      const faceW = Math.max(58, anchors.faceWidth * Math.min(w, h) * 0.95);
      const forehead = anchors.detected
        ? mapVideoPointToScreen(anchors.forehead, w, h, videoAspect, mirror)
        : { x: w * 0.5, y: h * 0.24 };
      const nose = anchors.detected
        ? mapVideoPointToScreen(anchors.noseTip, w, h, videoAspect, mirror)
        : { x: w * 0.5, y: h * 0.5 };
      const leftCheek = anchors.detected
        ? mapVideoPointToScreen(anchors.leftCheek, w, h, videoAspect, mirror)
        : { x: w * 0.34, y: h * 0.55 };
      const rightCheek = anchors.detected
        ? mapVideoPointToScreen(anchors.rightCheek, w, h, videoAspect, mirror)
        : { x: w * 0.66, y: h * 0.55 };
      const roll = anchors.detected
        ? mirror
          ? -anchors.rollAngle
          : anchors.rollAngle
        : 0;

      if (eff.id === 'bunny_effects') {
        drawBunnyFaceRig(
          ctx,
          forehead,
          nose,
          leftCheek,
          rightCheek,
          faceW,
          roll,
          t,
          intensity
        );
      } else if (eff.id === 'cat_effects') {
        drawCatFaceRig(ctx, forehead, nose, faceW, roll, t, intensity);
      } else {
        drawFantasyCrownRig(ctx, forehead, faceW, roll, t, intensity);
      }
    }
  }

  if (stk.enabled && stk.id && w > 8 && h > 8) {
    const is3d = Boolean(getThreeDStickerPreset(stk.id));
    if (skipThreeDRigs && is3d) {
      return;
    }
    const stickerItem = LIVE_STICKERS_CATALOG.find((s) => s.id === stk.id);
    if (stickerItem) {
      drawStickerOnCanvas(
        ctx,
        stickerItem,
        anchors,
        w,
        h,
        videoAspect,
        mirror,
        t
      );
    }
  }
}

export function LiveEffectStickerOverlay({
  effectConfig,
  stickerConfig,
  anchorsRef,
  mirror,
  videoAspect,
  className = '',
}: LiveEffectStickerOverlayProps) {
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const canvas3dRef = useRef<HTMLCanvasElement | null>(null);
  const threeRendererRef = useRef<ThreeStickerRenderer | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const effectRef = useRef(effectConfig);
  const stickerRef = useRef(stickerConfig);
  const mirrorRef = useRef(mirror);
  const aspectRef = useRef(videoAspect);

  effectRef.current = effectConfig;
  stickerRef.current = stickerConfig;
  mirrorRef.current = mirror;
  aspectRef.current = videoAspect;

  const isOverlayActive =
    (effectConfig.enabled && effectConfig.id !== 'none') ||
    (stickerConfig.enabled && Boolean(stickerConfig.id));

  const wantsThreeD =
    (stickerConfig.enabled && Boolean(getThreeDStickerPreset(stickerConfig.id))) ||
    (effectConfig.enabled && Boolean(getThreeDStickerPresetForEffect(effectConfig.id)));

  useEffect(() => {
    const canvas2d = canvas2dRef.current;
    const canvas3d = canvas3dRef.current;
    if (!canvas2d) return;
    const ctx = canvas2d.getContext('2d');
    if (!ctx) return;

    if (!isOverlayActive) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas2d.width, canvas2d.height);
      if (threeRendererRef.current) {
        threeRendererRef.current.render({
          width: canvas2d.width || 10,
          height: canvas2d.height || 10,
          anchors: anchorsRef.current,
          stickerId: null,
          effectId: null,
          mirror: mirrorRef.current,
          videoAspect: aspectRef.current,
          timeSec: 0,
        });
      }
      return;
    }

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const budget = performanceManager.getEffectsBudget();
    particlesRef.current = createEffectParticles(budget.particleCount);

    if (wantsThreeD && canvas3d && !threeRendererRef.current) {
      const r = new ThreeStickerRenderer(canvas3d);
      threeRendererRef.current = r;
      void r.ensureInitialized();
    }

    let cachedW = canvas2d.clientWidth;
    let cachedH = canvas2d.clientHeight;
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        cachedW = entry.contentRect.width;
        cachedH = entry.contentRect.height;
      });
      resizeObserver.observe(canvas2d);
    }

    let rafId = 0;
    let disposed = false;
    let lastTs = performance.now();
    let lastDrawTs = 0;

    const loop = (now: number) => {
      if (disposed || document.hidden) {
        rafId = 0;
        return;
      }

      const frameIntervalMs = performanceManager.getEffectsBudget().frameIntervalMs;
      if (!reduceMotion && lastDrawTs > 0 && now - lastDrawTs < frameIntervalMs) {
        rafId = window.requestAnimationFrame(loop);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;
      lastDrawTs = now;
      const t = now / 1000;

      if (cachedW <= 0 || cachedH <= 0) {
        const rect = canvas2d.getBoundingClientRect();
        cachedW = rect.width;
        cachedH = rect.height;
      }

      const targetW = Math.max(1, Math.round(cachedW));
      const targetH = Math.max(1, Math.round(cachedH));
      if (canvas2d.width !== targetW || canvas2d.height !== targetH) {
        canvas2d.width = targetW;
        canvas2d.height = targetH;
      }

      let threeRendered = false;
      if (threeRendererRef.current?.isReady()) {
        threeRendered = threeRendererRef.current.render({
          width: targetW,
          height: targetH,
          anchors: anchorsRef.current,
          stickerId: stickerRef.current.enabled ? stickerRef.current.id : null,
          effectId: effectRef.current.enabled ? effectRef.current.id : null,
          stickerIntensity: (stickerRef.current.intensity ?? 85) / 100,
          mirror: mirrorRef.current,
          videoAspect: aspectRef.current,
          timeSec: t,
        });
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, targetW, targetH);

      drawEffectsAndStickerFrame({
        ctx,
        width: targetW,
        height: targetH,
        dt,
        timeSec: t,
        effectConfig: effectRef.current,
        stickerConfig: stickerRef.current,
        anchors: anchorsRef.current,
        videoAspect: aspectRef.current,
        mirror: mirrorRef.current,
        particles: particlesRef.current,
        reduceMotion: Boolean(reduceMotion),
        skipThreeDRigs: threeRendered,
      });

      if (!reduceMotion && !disposed && !document.hidden) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const startIfVisible = () => {
      if (disposed || document.hidden || rafId) return;
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(loop);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startIfVisible();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    startIfVisible();
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [anchorsRef, isOverlayActive, wantsThreeD]);

  useEffect(() => {
    return () => {
      if (threeRendererRef.current) {
        threeRendererRef.current.dispose();
        threeRendererRef.current = null;
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
    >
      <canvas
        ref={canvas3dRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
      />
      <canvas
        ref={canvas2dRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
      />
    </div>
  );
}
