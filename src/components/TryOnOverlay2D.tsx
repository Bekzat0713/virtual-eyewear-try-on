import { useEffect, useRef } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { useTryOnStore } from "../store/useTryOnStore";
import { computePlacement } from "../lib/glassesGeometry";
import type { GlassesPlacement } from "../lib/glassesGeometry";
import { clearCanvas, drawGlasses } from "../lib/drawGlasses";
import type { GlassesSprite } from "../lib/glassesImageCache";

interface TryOnOverlay2DProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  landmarker: FaceLandmarker | null;
  sprite: GlassesSprite | null;
}

const SMOOTHING = 0.4;
const MAX_MISSING_FRAMES = 8;

/**
 * Flat-PNG overlay: detects the face each fresh frame, eases the placement,
 * and redraws the glasses sprite (plus procedural temple arms) every animation
 * frame so it never blinks. Canvas-only — the parent owns the <video>.
 */
export function TryOnOverlay2D({
  videoRef,
  landmarker,
  sprite,
}: TryOnOverlay2DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spriteRef = useRef<GlassesSprite | null>(sprite);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef(-1);
  const targetRef = useRef<GlassesPlacement | null>(null);
  const smoothRef = useRef<GlassesPlacement | null>(null);
  const missingRef = useRef(0);

  useEffect(() => {
    spriteRef.current = sprite;
  }, [sprite]);

  useEffect(() => {
    if (!landmarker) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    let running = true;

    const render = () => {
      if (!running) return;
      rafRef.current = requestAnimationFrame(render);
      if (video.readyState < 2 || video.videoWidth === 0) return;

      if (
        canvas.width !== video.videoWidth ||
        canvas.height !== video.videoHeight
      ) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      if (video.currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = video.currentTime;
        const result = landmarker.detectForVideo(video, performance.now());
        const faces = result.faceLandmarks;
        if (faces.length > 0) {
          const { scale, offsetX, offsetY } = useTryOnStore.getState();
          const placement = computePlacement(faces[0], canvas.width, canvas.height, {
            scale,
            offsetX,
            offsetY,
          });
          if (placement) {
            targetRef.current = placement;
            missingRef.current = 0;
          }
        } else if (++missingRef.current > MAX_MISSING_FRAMES) {
          targetRef.current = null;
          smoothRef.current = null;
        }
      }

      clearCanvas(ctx);
      const target = targetRef.current;
      const activeSprite = spriteRef.current;
      if (target && activeSprite) {
        smoothRef.current = ease(smoothRef.current, target, SMOOTHING);
        drawGlasses(ctx, activeSprite, smoothRef.current);
      }
    };

    render();

    return () => {
      running = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastVideoTimeRef.current = -1;
      targetRef.current = null;
      smoothRef.current = null;
      missingRef.current = 0;
    };
  }, [landmarker, videoRef]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
    />
  );
}

function ease(
  current: GlassesPlacement | null,
  target: GlassesPlacement,
  t: number
): GlassesPlacement {
  if (!current) return { ...target };
  return {
    centerX: current.centerX + (target.centerX - current.centerX) * t,
    centerY: current.centerY + (target.centerY - current.centerY) * t,
    width: current.width + (target.width - current.width) * t,
    angle: current.angle + (target.angle - current.angle) * t,
    temples: target.temples,
  };
}
