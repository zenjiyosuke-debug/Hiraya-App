import { memo, useEffect, useRef, useState } from 'react';

export interface RoseBouquetGiftEvent {
  key: string;
  senderName: string;
  receiverName: string;
  diamonds: number;
}

interface RoseBouquetOverlayProps {
  activeGift: RoseBouquetGiftEvent | null;
  onComplete: (key: string) => void;
}

const ROSE_BOUQUET_VIDEO_SRC =
  '/assets/aistudio/3D_rose_bouquet_gift_animation_8d23bac8_693a9b63.mp4';

const VERTEX_SHADER_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SRC = `
  precision mediump float;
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
    //    so black-matted halos and dark sparkle rings never appear over any background.
    float invAlpha = 1.0 / max(alpha, 0.06);
    float invHue = 1.0 / max(maxC, 0.02);
    float tSolid = smoothstep(0.55, 0.95, alpha);
    float inv = mix(invHue, invAlpha, tSolid);
    vec3 fg = clamp(c * inv, vec3(0.0), vec3(1.0));

    gl_FragColor = vec4(fg * alpha, alpha);
  }
`;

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

export const RoseBouquetOverlay = memo(function RoseBouquetOverlay({
  activeGift,
  onComplete,
}: RoseBouquetOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [useFallbackBlend, setUseFallbackBlend] = useState(false);

  // Keep latest onComplete callback in a ref so playback effect never restarts mid-gift
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!activeGift) return;

    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let finished = false;
    let rafId = 0;
    let vfcId = 0;
    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let texture: WebGLTexture | null = null;
    let posBuffer: WebGLBuffer | null = null;

    const finish = () => {
      if (finished || cancelled) return;
      finished = true;
      onCompleteRef.current(activeGift.key);
    };

    // Safety fallback timer in case mobile WebView suppresses 'ended'
    const safetyTimer = window.setTimeout(finish, 9500);

    // Initialize WebGL transparency chroma/luma key shader on the canvas
    const canvas = canvasRef.current;
    let webglReady = false;
    if (canvas && !useFallbackBlend) {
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

        if (ctx) {
          const vs = compileShader(ctx, ctx.VERTEX_SHADER, VERTEX_SHADER_SRC);
          const fs = compileShader(ctx, ctx.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
          if (vs && fs) {
            const prog = ctx.createProgram();
            if (prog) {
              ctx.attachShader(prog, vs);
              ctx.attachShader(prog, fs);
              ctx.linkProgram(prog);
              if (ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
                gl = ctx;
                program = prog;
                ctx.useProgram(prog);

                const buf = ctx.createBuffer();
                posBuffer = buf;
                ctx.bindBuffer(ctx.ARRAY_BUFFER, buf);
                ctx.bufferData(
                  ctx.ARRAY_BUFFER,
                  new Float32Array([
                    -1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1,
                  ]),
                  ctx.STATIC_DRAW
                );
                const posLoc = ctx.getAttribLocation(prog, 'a_pos');
                ctx.enableVertexAttribArray(posLoc);
                ctx.vertexAttribPointer(posLoc, 2, ctx.FLOAT, false, 0, 0);

                const tex = ctx.createTexture();
                texture = tex;
                ctx.bindTexture(ctx.TEXTURE_2D, tex);
                ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
                ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
                ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
                ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
                ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

                ctx.clearColor(0, 0, 0, 0);
                webglReady = true;
              }
            }
            ctx.deleteShader(vs);
            ctx.deleteShader(fs);
          }
        }
      } catch {
        webglReady = false;
      }

      if (!webglReady) {
        setUseFallbackBlend(true);
      }
    }

    let lastRenderedTime = -1;
    const renderFrame = () => {
      if (cancelled || !gl || !canvas || !texture || !program) return;
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          gl.viewport(0, 0, canvas.width, canvas.height);
        }
        if (video.currentTime !== lastRenderedTime) {
          lastRenderedTime = video.currentTime;
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
    };

    const videoWithVfc = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    };

    const scheduleNextFrame = () => {
      if (cancelled || !gl) return;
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
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    const startPlayback = async () => {
      try {
        video.currentTime = 0;
      } catch {
        // Ignore seek error prior to metadata
      }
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
      if (!cancelled && gl) {
        renderFrame();
        scheduleNextFrame();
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
      try {
        video.pause();
      } catch {
        // Ignore
      }
      if (gl) {
        if (texture) gl.deleteTexture(texture);
        if (posBuffer) gl.deleteBuffer(posBuffer);
        if (program) gl.deleteProgram(program);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    };
  }, [activeGift, useFallbackBlend]);

  return (
    <div
      aria-hidden={!activeGift}
      className={`pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden transition-opacity duration-300 ${
        activeGift ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Preloaded source video (visually hidden when WebGL canvas handles alpha transparency) */}
      <video
        ref={videoRef}
        src={ROSE_BOUQUET_VIDEO_SRC}
        playsInline
        preload="auto"
        className={
          useFallbackBlend && activeGift
            ? 'w-full h-full max-w-[440px] object-contain mix-blend-screen brightness-110 contrast-110 pointer-events-none'
            : 'opacity-0 w-[2px] h-[2px] pointer-events-none absolute -z-10'
        }
      />

      {!useFallbackBlend && activeGift && (
        <canvas
          ref={canvasRef}
          className="w-full h-full max-w-[460px] object-contain pointer-events-none"
        />
      )}

      {activeGift && (
        <div className="absolute top-24 inset-x-4 flex justify-center pointer-events-none">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#5B21B6]/90 via-[#9333EA]/90 to-[#D97706]/85 border border-[#FDE68A]/75 shadow-[0_8px_28px_rgba(147,51,234,0.65)] backdrop-blur-sm max-w-full">
            <span className="text-base shrink-0">💐</span>
            <p className="text-[11px] sm:text-xs font-extrabold text-white truncate">
              <span className="text-[#FDE68A]">{activeGift.senderName}</span> sent{' '}
              Rose Bouquet to{' '}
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
