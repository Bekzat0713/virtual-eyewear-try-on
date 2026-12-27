import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { useTryOnStore } from "../store/useTryOnStore";
import {
  createGlasses,
  createPhotoGlasses,
  disposeGlasses,
} from "../lib/createGlasses";
import type { GlassesSprite } from "../lib/glassesImageCache";
import { LANDMARK } from "../lib/glassesGeometry";

interface TryOnStage3DProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  landmarker: FaceLandmarker | null;
  active: boolean;
  selectedModelId: string;
  /** Processed photo for the selected model — textured onto the 3D front. */
  sprite: GlassesSprite | null;
}

/* ---- Tuning constants (safe to tweak from a live preview) ---------------- */
/** Frame width as a multiple of eye-corner distance (matches the 2D path). */
const WIDTH_K = 2.2;
/** Seat the frame slightly below the eye line, in eye-distance fractions. */
const SEAT = 0.06;
/** Pose smoothing per frame (higher = snappier). */
const SMOOTH = 0.4;
const MAX_MISSING = 8;
/**
 * Correction applied after the MediaPipe head rotation. If the model ends up
 * mirrored or facing away, flip a sign here (e.g. new THREE.Euler(0, Math.PI, 0)).
 */
const POSE_CORRECTION = new THREE.Euler(0, 0, 0);

/**
 * three.js overlay that renders a real 3D glasses model driven by MediaPipe's
 * head-pose matrix (rotation) plus the eye landmarks (position + scale). The
 * canvas is CSS-mirrored to match the selfie video, exactly like the 2D path.
 */
export function TryOnStage3D({
  videoRef,
  landmarker,
  active,
  selectedModelId,
  sprite,
}: TryOnStage3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const glassesRef = useRef<THREE.Group | null>(null);

  // Latest selection mirrored into refs so the render loop / rebuild can read
  // them without being a dependency.
  const modelIdRef = useRef(selectedModelId);
  const spritePropRef = useRef(sprite);
  modelIdRef.current = selectedModelId;
  spritePropRef.current = sprite;

  // Smoothed pose state held across frames.
  const posRef = useRef(new THREE.Vector3());
  const quatRef = useRef(new THREE.Quaternion());
  const scaleRef = useRef(0);
  const hasPoseRef = useRef(false);
  const missingRef = useRef(0);

  // Build / swap the glasses model (photo-textured when a sprite is ready,
  // else the procedural fallback) without tearing down the scene.
  const rebuildModel = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (glassesRef.current) {
      scene.remove(glassesRef.current);
      disposeGlasses(glassesRef.current);
    }
    const s = spritePropRef.current;
    const g = s
      ? createPhotoGlasses(modelIdRef.current, s.canvas)
      : createGlasses(modelIdRef.current);
    g.visible = hasPoseRef.current;
    scene.add(g);
    glassesRef.current = g;
  }, []);

  // Re-run on live model/photo changes (no-op until the scene exists).
  useEffect(() => {
    rebuildModel();
  }, [selectedModelId, sprite, rebuildModel]);

  useEffect(() => {
    if (!active || !landmarker) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    renderer.setClearAlpha(0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Orthographic camera in pixel space (world Y up, origin bottom-left).
    const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -2000, 2000);
    camera.position.z = 10;

    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(0.3, 0.6, 1);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x88aaff, 0.5);
    fill.position.set(-0.5, -0.2, 0.6);
    scene.add(fill);

    // Build the model for the current selection into the fresh scene.
    rebuildModel();

    const correctionQuat = new THREE.Quaternion().setFromEuler(POSE_CORRECTION);
    const m4 = new THREE.Matrix4();
    const targetPos = new THREE.Vector3();
    const targetQuat = new THREE.Quaternion();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();

    let running = true;
    let lastTime = -1;
    let w = 0;
    let h = 0;

    const resize = (vw: number, vh: number) => {
      if (vw === w && vh === h) return;
      w = vw;
      h = vh;
      renderer.setSize(w, h, false);
      camera.left = 0;
      camera.right = w;
      camera.top = h;
      camera.bottom = 0;
      camera.updateProjectionMatrix();
    };

    const render = () => {
      if (!running) return;
      requestAnimationFrame(render);
      if (video.readyState < 2 || video.videoWidth === 0) return;
      resize(video.videoWidth, video.videoHeight);

      if (video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        const res = landmarker.detectForVideo(video, performance.now());
        const faces = res.faceLandmarks;

        if (faces.length > 0) {
          const lm = faces[0];
          const l = lm[LANDMARK.leftEyeOuter];
          const r = lm[LANDMARK.rightEyeOuter];
          const { scale, offsetX, offsetY } = useTryOnStore.getState();

          const lx = l.x * w;
          const ly = l.y * h;
          const rx = r.x * w;
          const ry = r.y * h;
          const eyeDist = Math.hypot(rx - lx, ry - ly);

          // Rotation: prefer the full head-pose matrix, fall back to roll.
          const mat = res.facialTransformationMatrixes?.[0]?.data;
          if (mat) {
            m4.fromArray(mat);
            targetQuat.setFromRotationMatrix(m4);
            targetQuat.premultiply(correctionQuat);
          } else {
            const roll = Math.atan2(ry - ly, rx - lx);
            targetQuat.setFromEuler(new THREE.Euler(0, 0, -roll));
          }

          // Position from the eye midpoint (world Y is up → flip py).
          right.set(1, 0, 0).applyQuaternion(targetQuat);
          up.set(0, 1, 0).applyQuaternion(targetQuat);
          targetPos.set((lx + rx) / 2, h - (ly + ry) / 2, 0);
          targetPos.addScaledVector(up, -(SEAT + offsetY) * eyeDist);
          targetPos.addScaledVector(right, offsetX * eyeDist);

          const targetScale = (eyeDist * WIDTH_K * scale) / 1; // unit width ≈ 1

          if (!hasPoseRef.current) {
            posRef.current.copy(targetPos);
            quatRef.current.copy(targetQuat);
            scaleRef.current = targetScale;
            hasPoseRef.current = true;
          }
          posRef.current.lerp(targetPos, SMOOTH);
          quatRef.current.slerp(targetQuat, SMOOTH);
          scaleRef.current += (targetScale - scaleRef.current) * SMOOTH;
          missingRef.current = 0;
        } else if (++missingRef.current > MAX_MISSING) {
          hasPoseRef.current = false;
        }
      }

      const glasses = glassesRef.current;
      if (glasses) {
        glasses.visible = hasPoseRef.current;
        if (hasPoseRef.current) {
          glasses.position.copy(posRef.current);
          glasses.quaternion.copy(quatRef.current);
          glasses.scale.setScalar(scaleRef.current);
        }
      }
      renderer.render(scene, camera);
    };

    render();

    return () => {
      running = false;
      if (glassesRef.current) disposeGlasses(glassesRef.current);
      renderer.dispose();
      sceneRef.current = null;
      glassesRef.current = null;
      hasPoseRef.current = false;
      missingRef.current = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, landmarker, videoRef]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
    />
  );
}
