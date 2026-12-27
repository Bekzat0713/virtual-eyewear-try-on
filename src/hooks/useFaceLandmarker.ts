import { useCallback, useEffect, useRef, useState } from "react";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

export type ModelStatus = "loading" | "ready" | "error";

const WASM_PATH =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm";
const MODEL_PATH =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

interface UseFaceLandmarkerResult {
  landmarker: FaceLandmarker | null;
  status: ModelStatus;
  error: string | null;
}

/**
 * Loads the MediaPipe Face Landmarker once and keeps it in VIDEO running mode.
 * Everything (wasm + model) is fetched to the browser and runs client-side.
 */
export function useFaceLandmarker(): UseFaceLandmarkerResult {
  const [status, setStatus] = useState<ModelStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const [landmarker, setLandmarker] = useState<FaceLandmarker | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
        const instance = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: MODEL_PATH,
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numFaces: 1,
          // Needed by the 3D try-on for full head pose (the 2D path ignores it).
          outputFacialTransformationMatrixes: true,
        });
        if (cancelled) {
          instance.close();
          return;
        }
        landmarkerRef.current = instance;
        setLandmarker(instance);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load the face model."
        );
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, []);

  return { landmarker, status, error };
}

/**
 * Tiny helper so callers don't import the heavy type just to run detection.
 */
export function useDetectForVideo() {
  return useCallback(
    (
      landmarker: FaceLandmarker,
      video: HTMLVideoElement,
      timestampMs: number
    ) => landmarker.detectForVideo(video, timestampMs),
    []
  );
}
