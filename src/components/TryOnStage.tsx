import { lazy, Suspense } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import type { RenderMode } from "../store/useTryOnStore";
import type { GlassesSprite } from "../lib/glassesImageCache";
import { TryOnOverlay2D } from "./TryOnOverlay2D";

// three.js is heavy — only pull it in when the 3D stage actually mounts.
const TryOnStage3D = lazy(() =>
  import("./TryOnStage3D").then((m) => ({ default: m.TryOnStage3D }))
);

interface TryOnStageProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  landmarker: FaceLandmarker | null;
  active: boolean;
  mode: RenderMode;
  selectedModelId: string;
  /** Sprite for the selected model (2D mode only). */
  sprite: GlassesSprite | null;
  /** True when the selected model's image failed to load (2D mode only). */
  spriteError: boolean;
}

/**
 * Owns the mirrored camera feed and overlays the try-on result on top —
 * either the flat-PNG canvas (2D) or the three.js model (3D).
 */
export function TryOnStage({
  videoRef,
  landmarker,
  active,
  mode,
  selectedModelId,
  sprite,
  spriteError,
}: TryOnStageProps) {
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black/60 ring-1 ring-white/10 shadow-2xl shadow-black/50">
      <video
        ref={videoRef}
        playsInline
        muted
        className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
      />

      {active && mode === "2d" && (
        <TryOnOverlay2D
          videoRef={videoRef}
          landmarker={landmarker}
          sprite={sprite}
        />
      )}
      {active && mode === "3d" && (
        <Suspense fallback={null}>
          <TryOnStage3D
            videoRef={videoRef}
            landmarker={landmarker}
            active={active}
            selectedModelId={selectedModelId}
            sprite={sprite}
          />
        </Suspense>
      )}

      {!active && (
        <div className="absolute inset-0 grid place-items-center text-center">
          <div className="space-y-2 px-6">
            <p className="text-lg font-medium text-white/90">Camera is off</p>
            <p className="text-sm text-white/50">
              Press “Start Camera” to begin the try-on.
            </p>
          </div>
        </div>
      )}

      {active && mode === "2d" && spriteError && (
        <div className="absolute inset-x-0 bottom-0 bg-rose-950/80 px-4 py-2.5 text-center text-sm text-rose-200 backdrop-blur-sm">
          Couldn’t load this glasses image. Try another model.
        </div>
      )}
    </div>
  );
}
