import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

/**
 * MediaPipe Face Landmarker indices we rely on to place the glasses.
 * The outer eye corners give us a stable horizontal anchor, the inner
 * corners + nose bridge give us the centre / vertical anchor.
 */
export const LANDMARK = {
  leftEyeOuter: 33,
  rightEyeOuter: 263,
  leftEyeInner: 133,
  rightEyeInner: 362,
  noseBridge: 168,
  // Widest face-oval points, near where the temples reach the ears.
  leftEar: 234,
  rightEar: 454,
} as const;

export interface GlassesPlacement {
  /** Centre of the glasses, in canvas pixels. */
  centerX: number;
  centerY: number;
  /** Target width of the glasses image, in canvas pixels. */
  width: number;
  /** Head roll, in radians. */
  angle: number;
  /**
   * Signed distance (px) from the centre to each ear, projected onto the
   * head's horizontal axis. Used to draw temple arms that foreshorten as the
   * head turns. Undefined when the ear landmarks are unavailable.
   */
  temples?: { a: number; b: number };
}

export interface PlacementParams {
  scale: number;
  offsetX: number;
  offsetY: number;
  /** Width-to-eye-distance ratio for a natural fit. */
  widthRatio?: number;
}

/**
 * Translate a set of face landmarks into a concrete glasses placement.
 * All trig is done in canvas-pixel space so the caller can draw directly.
 */
export function computePlacement(
  landmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
  params: PlacementParams
): GlassesPlacement | null {
  const left = landmarks[LANDMARK.leftEyeOuter];
  const right = landmarks[LANDMARK.rightEyeOuter];
  if (!left || !right) return null;

  const { scale, offsetX, offsetY, widthRatio = 2.1 } = params;

  const lx = left.x * canvasWidth;
  const ly = left.y * canvasHeight;
  const rx = right.x * canvasWidth;
  const ry = right.y * canvasHeight;

  const dx = rx - lx;
  const dy = ry - ly;
  const eyeDistance = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);

  // Anchor on the eye line, then seat the frame a touch lower so it rests on
  // the nose bridge instead of riding up onto the brows. (The nose-bridge
  // landmark sits above the eyes and was pulling the frame too high before.)
  const baseX = (lx + rx) / 2;
  const eyeMidY = (ly + ry) / 2;
  const baseY = eyeMidY + eyeDistance * 0.06;

  // Offsets are expressed relative to eye distance and rotated with the head,
  // so nudging stays intuitive even when the head is tilted.
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const shiftX = offsetX * eyeDistance;
  const shiftY = offsetY * eyeDistance;

  const centerX = baseX + shiftX * cos - shiftY * sin;
  const centerY = baseY + shiftX * sin + shiftY * cos;

  // Project each ear onto the head's horizontal axis so temple length tracks
  // head rotation automatically (the near ear projects farther, the far ear
  // closer / negative-ish as the head turns).
  const earA = landmarks[LANDMARK.leftEar];
  const earB = landmarks[LANDMARK.rightEar];
  const projectEar = (lm: NormalizedLandmark) =>
    (lm.x * canvasWidth - centerX) * cos + (lm.y * canvasHeight - centerY) * sin;
  const temples =
    earA && earB ? { a: projectEar(earA), b: projectEar(earB) } : undefined;

  return {
    centerX,
    centerY,
    width: eyeDistance * widthRatio * scale,
    angle,
    temples,
  };
}
