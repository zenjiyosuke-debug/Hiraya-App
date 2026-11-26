import { memo, useEffect, useRef, useState } from 'react';

export type GiftVideoEffectType = 'rose_bouquet' | 'supercar';

export interface RoseBouquetGiftEvent {
  key: string;
  senderName: string;
  receiverName: string;
  diamonds: number;
  giftEffect?: GiftVideoEffectType;
}

interface RoseBouquetOverlayProps {
  activeGift: RoseBouquetGiftEvent | null;
  onComplete: (key: string) => void;
}

const ROSE_BOUQUET_VIDEO_SRC =
  '/assets/aistudio/3D_rose_bouquet_gift_animation_8d23bac8_693a9b63.mp4';

const SUPERCAR_VIDEO_SRC =
  '/assets/aistudio/Supercar_gift_animation_24a3788d_03b113ad.mp4';

const VERTEX_SHADER_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const ROSE_FRAGMENT_SHADER_SRC = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
  varying vec2 v_uv;
  uniform sampler2D u_tex;

  void main() {
    vec4 raw = texture2D(u_tex, v_uv);

    // 1. Subtract H.264 TV-range black lift (~15/255) so background noise is true zero
    float floorLevel = 0.062;
    vec3 c = max(raw.rgb - vec3(floorLevel), vec3(0.0)) / (1.0 - floorLevel);

    float maxC = max(c.r, max(c.g, c.b));
    float minC = min(c.r, min(c.g, c.b));
    float sat = maxC - minC;
    float chromaRatio = maxC > 0.001 ? sat / maxC : 0.0;

    // 2. Keep saturated purple/magenta rose shadows & bright gold/white highlights solid,
    //    while treating outer sparkles, orbital rings, and aura as smooth luminous glow.
    float purpleSignal = max(0.0, min(c.r, c.b) - c.g * 1.15);
    float solidPurple = smoothstep(0.05, 0.22, purpleSignal) * smoothstep(0.58, 0.86, chromaRatio);
    float solidBright = smoothstep(0.45, 0.78, maxC);
    float solidness = max(solidPurple, solidBright);

    float rawGlow = smoothstep(0.08, 0.78, maxC);
    float glowAlpha = rawGlow * pow(rawGlow, 0.45);
    float haloKill = smoothstep(0.09, 0.26, maxC + purpleSignal * 0.95);

    float alpha = clamp(max(solidness, glowAlpha) * haloKill, 0.0, 1.0);

    // Softly feather outer frame margins so edges never look boxed
    float edgeMask = smoothstep(0.0, 0.03, v_uv.x)
                   * smoothstep(1.0, 0.97, v_uv.x)
                   * smoothstep(0.0, 0.03, v_uv.y)
                   * smoothstep(1.0, 0.97, v_uv.y);
    alpha *= edgeMask;

    if (alpha <= 0.004) {
      discard;
    }

    // 3. Reconstruct true luminous foreground color on semi-transparent edges & sparkles
    float invAlpha = 1.0 / max(alpha, 0.06);
    float invHue = 1.0 / max(maxC, 0.02);
    float tSolid = smoothstep(0.55, 0.95, alpha);
    float inv = mix(invHue, invAlpha, tSolid);
    vec3 fg = clamp(c * inv, vec3(0.0), vec3(1.0));

    gl_FragColor = vec4(fg * alpha, alpha);
  }
`;

// Clean Mobile-Optimized Green-Screen Chroma Key + Background-Unmixed Luminous Glow Recovery
// Eliminates grey/smoky halos around speed trails & gold sparks while keeping 24fps smooth on mobile GPUs.
const SUPERCAR_FRAGMENT_SHADER_SRC = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
  varying vec2 v_uv;
  uniform sampler2D u_tex;
  uniform vec2 u_texel;

  float naturalGreenRef(vec3 rgb) {
    float maxRB = max(rgb.r, rgb.b);
    float minRB = min(rgb.r, rgb.b);
    float warmRef = 0.78 * rgb.r + 0.22 * rgb.b;
    // Purple/lavender trails (b > r) naturally keep G near min(r, b); white (r ~ b) keeps G near mid(r, b)
    float purpleBias = smoothstep(0.05, 0.18, rgb.b - rgb.r);
    float coolRef = mix(0.50 * (rgb.r + rgb.b), 0.88 * minRB + 0.12 * maxRB, purpleBias);
    return mix(coolRef, warmRef, smoothstep(-0.02, 0.12, rgb.r - rgb.b));
  }

  float rawKeyAlpha(vec3 rgb) {
    float maxRB = max(rgb.r, rgb.b);
    float excessG = rgb.g - maxRB;
    float greenRel = rgb.g > 0.02 ? max(0.0, excessG) / rgb.g : 0.0;
    float natG = naturalGreenRef(rgb);
    float greenLift = max(0.0, rgb.g - natG);

    float excessKey = smoothstep(0.022, 0.29, excessG);
    float liftKey = smoothstep(0.008, 0.25, greenLift) * smoothstep(0.28, 0.50, rgb.g);
    float relKey = smoothstep(0.14, 0.42, greenRel) * smoothstep(0.012, 0.055, excessG);

    float bgMask = clamp(max(excessKey, max(liftKey, relKey)), 0.0, 1.0);
    float alpha = 1.0 - bgMask;
    if (alpha < 0.99) {
      alpha = pow(max(0.0, alpha), 1.35);
    }
    return alpha;
  }

  void main() {
    vec3 center = texture2D(u_tex, v_uv).rgb;
    float cAlpha = rawKeyAlpha(center);
    if (cAlpha <= 0.004) {
      discard;
    }

    // 4 hardware-bilinear diagonal samples for smooth 3x3 anti-aliasing without inflating outer green pixels
    float aTL = rawKeyAlpha(texture2D(u_tex, v_uv + vec2(-0.80, -0.80) * u_texel).rgb);
    float aTR = rawKeyAlpha(texture2D(u_tex, v_uv + vec2( 0.80, -0.80) * u_texel).rgb);
    float aBL = rawKeyAlpha(texture2D(u_tex, v_uv + vec2(-0.80,  0.80) * u_texel).rgb);
    float aBR = rawKeyAlpha(texture2D(u_tex, v_uv + vec2( 0.80,  0.80) * u_texel).rgb);
    float aSmooth = (cAlpha * 2.0 + aTL + aTR + aBL + aBR) / 6.0;

    // Never inflate green-screen edge pixels above cAlpha * 1.12 so dark green RGB never leaks as a grey halo
    float alpha = min(aSmooth, cAlpha * 1.12 + 0.005);

    float rbMax = max(center.r, center.b);
    // Clean isolated dim 8x8 H.264 mosquito blocks around dark areas
    if (rbMax < 0.65) {
      float rTL = rawKeyAlpha(texture2D(u_tex, v_uv + vec2(-2.4, -2.4) * u_texel).rgb);
      float rTR = rawKeyAlpha(texture2D(u_tex, v_uv + vec2( 2.4, -2.4) * u_texel).rgb);
      float rBL = rawKeyAlpha(texture2D(u_tex, v_uv + vec2(-2.4,  2.4) * u_texel).rgb);
      float rBR = rawKeyAlpha(texture2D(u_tex, v_uv + vec2( 2.4,  2.4) * u_texel).rgb);
      float ringMin = min(min(rTL, rTR), min(rBL, rBR));
      if (ringMin < 0.22) {
        float isolatedness = 1.0 - smoothstep(0.0, 0.22, ringMin);
        float lumaKeep = smoothstep(0.55, 0.85, rbMax);
        alpha *= 1.0 - isolatedness * (1.0 - lumaKeep);
      }
    }

    // Softly feather top/bottom borders only so left/right speed trails reach screen edges cleanly
    float edgeMask = smoothstep(0.0, 0.015, v_uv.y)
                   * smoothstep(1.0, 0.985, v_uv.y);
    alpha *= edgeMask;

    if (alpha <= 0.006) {
      discard;
    }

    // 1. Hue-preserving green despill FIRST so semi-transparent fringes never turn grey or shift gold to pink
    vec3 col = center;
    float natG = naturalGreenRef(col);
    if (col.g > natG) {
      float spill = col.g - natG;
      col.g = natG;
      col.r = min(1.0, col.r + spill * 0.10);
      col.b = min(1.0, col.b + spill * 0.08);
    }

    // 2. Subtract green-screen RGB ambient leak (R~0.14, G~0.17, B~0.20 after G despill) on translucent edges
    //    so particles and speed trails unmix cleanly to pure lavender, gold, or white instead of grey smoke
    if (alpha < 0.98 && rbMax > 0.12) {
      float bgFrac = 1.0 - alpha;
      float recGate = smoothstep(0.12, 0.34, rbMax) * (1.0 - smoothstep(0.78, 0.98, alpha));
      float invAlpha = 1.0 / max(alpha, 0.22);
      vec3 recovered = clamp(
        (col - bgFrac * vec3(0.14, 0.17, 0.20)) * invAlpha,
        vec3(0.0),
        vec3(1.0)
      );
      col = mix(col, recovered, recGate);
    }

    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

interface CompiledProgramInfo {
  program: WebGLProgram;
  posLoc: number;
  texelLoc: WebGLUniformLocation | null;
}

interface PersistentWebGLResources {
  gl: WebGLRenderingContext;
  posBuffer: WebGLBuffer;
  texture: WebGLTexture;
  programs: Record<GiftVideoEffectType, CompiledProgramInfo>;
  activeEffect: GiftVideoEffectType | null;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function buildProgram(
  gl: WebGLRenderingContext,
  vs: WebGLShader,
  fragSource: string
): CompiledProgramInfo | null {
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSource);
  if (!fs) return null;
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  return {
    program,
    posLoc: gl.getAttribLocation(program, 'a_pos'),
    texelLoc: gl.getUniformLocation(program, 'u_texel'),
  };
}

export const RoseBouquetOverlay = memo(function RoseBouquetOverlay({
  activeGift,
  onComplete,
}: RoseBouquetOverlayProps) {
  const roseVideoRef = useRef<HTMLVideoElement | null>(null);
  const supercarVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glResRef = useRef<PersistentWebGLResources | null>(null);
  const [useFallbackBlend, setUseFallbackBlend] = useState(false);

  // Keep latest onComplete callback in a ref so playback effect never restarts mid-gift
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const activeEffect: GiftVideoEffectType =
    activeGift?.giftEffect === 'supercar' ? 'supercar' : 'rose_bouquet';

  // Initialize WebGL context & compile both gift shaders ONCE per room session (zero delay on tap)
  useEffect(() => {
    if (useFallbackBlend) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let res: PersistentWebGLResources | null = null;
    try {
      const ctx =
        canvas.getContext('webgl', {
          alpha: true,
          premultipliedAlpha: true,
          antialias: false,
          powerPreference: 'high-performance',
        }) ||
        (canvas.getContext('experimental-webgl', {
          alpha: true,
          premultipliedAlpha: true,
        }) as WebGLRenderingContext | null);

      if (!ctx) {
        setUseFallbackBlend(true);
        return;
      }

      const vs = compileShader(ctx, ctx.VERTEX_SHADER, VERTEX_SHADER_SRC);
      if (!vs) {
        setUseFallbackBlend(true);
        return;
      }

      const roseProg = buildProgram(ctx, vs, ROSE_FRAGMENT_SHADER_SRC);
      const supercarProg = buildProgram(ctx, vs, SUPERCAR_FRAGMENT_SHADER_SRC);
      ctx.deleteShader(vs);

      if (!roseProg || !supercarProg) {
        if (roseProg) ctx.deleteProgram(roseProg.program);
        if (supercarProg) ctx.deleteProgram(supercarProg.program);
        setUseFallbackBlend(true);
        return;
      }

      const posBuffer = ctx.createBuffer();
      const texture = ctx.createTexture();
      if (!posBuffer || !texture) {
        if (posBuffer) ctx.deleteBuffer(posBuffer);
        if (texture) ctx.deleteTexture(texture);
        ctx.deleteProgram(roseProg.program);
        ctx.deleteProgram(supercarProg.program);
        setUseFallbackBlend(true);
        return;
      }

      ctx.bindBuffer(ctx.ARRAY_BUFFER, posBuffer);
      ctx.bufferData(
        ctx.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        ctx.STATIC_DRAW
      );

      ctx.activeTexture(ctx.TEXTURE0);
      ctx.bindTexture(ctx.TEXTURE_2D, texture);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
      ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      ctx.disable(ctx.BLEND);
      ctx.disable(ctx.DEPTH_TEST);
      ctx.clearColor(0, 0, 0, 0);
      ctx.clear(ctx.COLOR_BUFFER_BIT);

      res = {
        gl: ctx,
        posBuffer,
        texture,
        programs: {
          rose_bouquet: roseProg,
          supercar: supercarProg,
        },
        activeEffect: null,
      };
      glResRef.current = res;
    } catch {
      setUseFallbackBlend(true);
    }

    // Warm both preloaded gift videos quietly in background so first click renders instantly
    const warmTimer = window.setTimeout(() => {
      for (const vid of [roseVideoRef.current, supercarVideoRef.current]) {
        if (vid && vid.networkState === 0) {
          try {
            vid.load();
          } catch {
            // Ignore preload nudge failure
          }
        }
      }
    }, 150);

    return () => {
      window.clearTimeout(warmTimer);
      const activeRes = glResRef.current;
      glResRef.current = null;
      if (activeRes) {
        const { gl, texture, posBuffer, programs } = activeRes;
        gl.deleteTexture(texture);
        gl.deleteBuffer(posBuffer);
        gl.deleteProgram(programs.rose_bouquet.program);
        gl.deleteProgram(programs.supercar.program);
      }
    };
  }, [useFallbackBlend]);

  useEffect(() => {
    const roseVid = roseVideoRef.current;
    const supercarVid = supercarVideoRef.current;
    const res = glResRef.current;

    if (!activeGift) {
      if (res) {
        res.gl.clear(res.gl.COLOR_BUFFER_BIT);
      }
      return;
    }

    const video = activeEffect === 'supercar' ? supercarVid : roseVid;
    const otherVideo = activeEffect === 'supercar' ? roseVid : supercarVid;
    if (!video) return;

    if (otherVideo) {
      try {
        otherVideo.pause();
        if (otherVideo.currentTime > 0.05) otherVideo.currentTime = 0;
      } catch {
        // Ignore
      }
    }

    let cancelled = false;
    let finished = false;
    let rafId = 0;
    let vfcId = 0;

    const finish = () => {
      if (finished || cancelled) return;
      finished = true;
      onCompleteRef.current(activeGift.key);
    };

    // Safety fallback timer in case mobile WebView suppresses 'ended' (Supercar is 10s)
    const safetyTimer = window.setTimeout(
      finish,
      activeEffect === 'supercar' ? 12000 : 9500
    );

    const canvas = canvasRef.current;
    if (res && canvas && !useFallbackBlend) {
      const { gl, programs, posBuffer } = res;
      const progInfo = programs[activeEffect];
      if (res.activeEffect !== activeEffect) {
        gl.useProgram(progInfo.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
        gl.enableVertexAttribArray(progInfo.posLoc);
        gl.vertexAttribPointer(progInfo.posLoc, 2, gl.FLOAT, false, 0, 0);
        res.activeEffect = activeEffect;
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    let lastRenderedTime = -1;
    let lastTexelW = 0;
    let lastTexelH = 0;

    const renderFrame = () => {
      if (cancelled || !res || !canvas || useFallbackBlend) return;
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        // Cap drawing buffer to ~540px portrait width so mobile GPUs sustain smooth 24fps
        const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
        const cssW = canvas.clientWidth || 420;
        const targetW = Math.min(vw, Math.max(400, Math.min(540, Math.round(cssW * dpr))));
        const targetH = Math.round((vh / vw) * targetW);

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
          res.gl.viewport(0, 0, targetW, targetH);
        }

        const progInfo = res.programs[activeEffect];
        if (progInfo.texelLoc && (lastTexelW !== vw || lastTexelH !== vh)) {
          lastTexelW = vw;
          lastTexelH = vh;
          res.gl.uniform2f(progInfo.texelLoc, 1 / vw, 1 / vh);
        }

        if (video.currentTime !== lastRenderedTime) {
          lastRenderedTime = video.currentTime;
          res.gl.clear(res.gl.COLOR_BUFFER_BIT);
          res.gl.activeTexture(res.gl.TEXTURE0);
          res.gl.bindTexture(res.gl.TEXTURE_2D, res.texture);
          res.gl.texImage2D(
            res.gl.TEXTURE_2D,
            0,
            res.gl.RGBA,
            res.gl.RGBA,
            res.gl.UNSIGNED_BYTE,
            video
          );
          res.gl.drawArrays(res.gl.TRIANGLES, 0, 6);
        }
      }
    };

    const videoWithVfc = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    };

    const scheduleNextFrame = () => {
      if (cancelled || !res || useFallbackBlend) return;
      if (typeof videoWithVfc.requestVideoFrameCallback === 'function') {
        vfcId = videoWithVfc.requestVideoFrameCallback(() => {
          renderFrame();
          scheduleNextFrame();
        });
      } else {
        rafId = window.requestAnimationFrame(() => {
          renderFrame();
          scheduleNextFrame();
        });
      }
    };

    const handleEnded = () => finish();
    const handleError = () => finish();
    const handleCanPlay = () => renderFrame();

    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);
    video.addEventListener('loadeddata', handleCanPlay);
    video.addEventListener('canplay', handleCanPlay);

    const startPlayback = async () => {
      if (video.readyState === 0) {
        try {
          video.load();
        } catch {
          // Ignore preload trigger error
        }
      }
      try {
        if (video.currentTime > 0.04) {
          video.currentTime = 0;
        }
      } catch {
        // Ignore seek error prior to metadata
      }
      renderFrame();
      scheduleNextFrame();

      video.muted = false;
      try {
        await video.play();
      } catch {
        // Autoplay with audio blocked for passive viewers: mute and play cleanly
        try {
          video.muted = true;
          await video.play();
        } catch {
          finish();
          return;
        }
      }
      if (!cancelled) {
        renderFrame();
      }
    };

    void startPlayback();

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (vfcId && typeof videoWithVfc.cancelVideoFrameCallback === 'function') {
        videoWithVfc.cancelVideoFrameCallback(vfcId);
      }
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('loadeddata', handleCanPlay);
      video.removeEventListener('canplay', handleCanPlay);
      try {
        video.pause();
        // Pre-park at frame 0 while idle so next trigger starts instantaneously
        if (video.currentTime > 0.04) {
          video.currentTime = 0;
        }
      } catch {
        // Ignore
      }
      if (res) {
        res.gl.clear(res.gl.COLOR_BUFFER_BIT);
      }
    };
  }, [activeGift, activeEffect, useFallbackBlend]);

  const isSupercar = activeEffect === 'supercar';

  return (
    <div
      aria-hidden={!activeGift}
      className={`pointer-events-none absolute inset-0 z-[55] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-200 ${
        activeGift ? 'opacity-100 visible' : 'opacity-0 invisible'
      }`}
    >
      {/* Pre-warmed source videos stay mounted & buffered so tapping Send Gift renders on frame 1 */}
      <video
        ref={roseVideoRef}
        src={ROSE_BOUQUET_VIDEO_SRC}
        playsInline
        muted
        preload="auto"
        className={
          useFallbackBlend && activeGift && !isSupercar
            ? 'w-full h-full max-w-[440px] object-contain mix-blend-screen brightness-110 contrast-110 pointer-events-none'
            : 'opacity-0 w-[2px] h-[2px] pointer-events-none absolute -z-10'
        }
      />
      <video
        ref={supercarVideoRef}
        src={SUPERCAR_VIDEO_SRC}
        playsInline
        muted
        preload="auto"
        className={
          useFallbackBlend && activeGift && isSupercar
            ? 'w-full aspect-[9/16] max-w-[480px] object-contain mix-blend-screen brightness-110 contrast-110 pointer-events-none'
            : 'opacity-0 w-[2px] h-[2px] pointer-events-none absolute -z-10'
        }
      />

      {!useFallbackBlend && (
        <canvas
          ref={canvasRef}
          className={`${
            activeGift ? 'opacity-100 visible' : 'opacity-0 invisible'
          } ${
            isSupercar
              ? 'w-full aspect-[9/16] max-w-none scale-[1.08] translate-y-8 sm:translate-y-10'
              : 'w-full h-full max-w-[480px] object-contain'
          } pointer-events-none will-change-transform`}
        />
      )}

      {activeGift && (
        <div className="absolute top-24 inset-x-4 flex justify-center pointer-events-none">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#5B21B6]/95 via-[#9333EA]/95 to-[#D97706]/95 border border-[#FDE68A]/75 shadow-[0_8px_24px_rgba(147,51,234,0.55)] max-w-full">
            <span className="text-base shrink-0">{isSupercar ? '🏎️' : '💐'}</span>
            <p className="text-[11px] sm:text-xs font-extrabold text-white truncate">
              <span className="text-[#FDE68A]">{activeGift.senderName}</span> sent{' '}
              {isSupercar ? 'Super Car' : 'Rose Bouquet'} to{' '}
              <span className="text-[#FDE68A]">{activeGift.receiverName}</span>
            </p>
            <span className="text-[11px] font-extrabold text-[#FDE68A] shrink-0 tabular-nums">
              +{activeGift.diamonds}💎
            </span>
          </div>
        </div>
      )}
    </div>
  );
});
