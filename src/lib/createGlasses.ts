import * as THREE from "three";

/**
 * Parametric eyewear built from primitives. Everything is modelled in
 * "frame units" where the total frame width ≈ 1 and the model is centred at
 * the origin, lenses lying in the XY plane and facing +Z (toward the camera).
 * The try-on stage scales the whole group to the user's face.
 */
export interface GlassesStyle {
  frameColor: number;
  lensColor: number;
  lensOpacity: number;
  metalness: number;
  roughness: number;
  /** Lens corner radius in frame units (smaller = boxier). */
  cornerRadius: number;
  lensHeight: number;
}

/** Per-model look. Falls back to the wayfarer style for unknown ids. */
export const GLASSES_STYLES: Record<string, GlassesStyle> = {
  glass: {
    frameColor: 0x101216,
    lensColor: 0xaecbe0,
    lensOpacity: 0.18,
    metalness: 0.15,
    roughness: 0.45,
    cornerRadius: 0.07,
    lensHeight: 0.34,
  },
  rayban: {
    frameColor: 0x0a0a0c,
    lensColor: 0x0b0d12,
    lensOpacity: 0.82,
    metalness: 0.25,
    roughness: 0.25,
    cornerRadius: 0.09,
    lensHeight: 0.33,
  },
  vision: {
    frameColor: 0x14161b,
    lensColor: 0xc4d4e2,
    lensOpacity: 0.16,
    metalness: 0.1,
    roughness: 0.5,
    cornerRadius: 0.05,
    lensHeight: 0.36,
  },
};

const DEFAULT_STYLE = GLASSES_STYLES.rayban;

// Layout constants (frame units).
const LENS_WIDTH = 0.42;
const BRIDGE_GAP = 0.12;
const LENS_CENTER_X = LENS_WIDTH / 2 + BRIDGE_GAP / 2; // ≈ 0.27
const FRAME_THICKNESS = 0.05; // rim border width
const FRAME_DEPTH = 0.04;
const TEMPLE_LENGTH = 0.62;
const TEMPLE_THICKNESS = 0.035;

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Build the rim (border ring) for one lens as an extruded rounded frame. */
function makeRim(
  width: number,
  height: number,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const outer = roundedRectShape(width, height, radius);
  const hole = roundedRectShape(
    width - FRAME_THICKNESS * 2,
    height - FRAME_THICKNESS * 2,
    Math.max(0.01, radius - FRAME_THICKNESS)
  );
  outer.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: FRAME_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -FRAME_DEPTH / 2);
  return new THREE.Mesh(geo, material);
}

/** Build the procedural glasses group for a given model id. */
export function createGlasses(modelId: string): THREE.Group {
  const style = GLASSES_STYLES[modelId] ?? DEFAULT_STYLE;
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: style.frameColor,
    metalness: style.metalness,
    roughness: style.roughness,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: style.lensColor,
    metalness: 0.1,
    roughness: 0.1,
    transparent: true,
    opacity: style.lensOpacity,
    depthWrite: false,
  });

  const lh = style.lensHeight;
  const r = style.cornerRadius;

  for (const sign of [-1, 1]) {
    const cx = sign * LENS_CENTER_X;

    const rim = makeRim(LENS_WIDTH, lh, r, frameMat);
    rim.position.x = cx;
    group.add(rim);

    const lensGeo = new THREE.ShapeGeometry(
      roundedRectShape(
        LENS_WIDTH - FRAME_THICKNESS,
        lh - FRAME_THICKNESS,
        Math.max(0.01, r - FRAME_THICKNESS / 2)
      )
    );
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(cx, 0, 0);
    group.add(lens);

    // Temple arm: a thin bar running back (−Z) from the outer hinge, with a
    // short tip angled down to sit over the ear.
    const hingeX = sign * (LENS_CENTER_X + LENS_WIDTH / 2 - FRAME_THICKNESS / 2);
    const hingeY = lh / 2 - FRAME_THICKNESS;

    const armGeo = new THREE.BoxGeometry(
      TEMPLE_THICKNESS,
      TEMPLE_THICKNESS,
      TEMPLE_LENGTH
    );
    armGeo.translate(0, 0, -TEMPLE_LENGTH / 2);
    const arm = new THREE.Mesh(armGeo, frameMat);
    arm.position.set(hingeX, hingeY, 0);
    group.add(arm);

    const tipGeo = new THREE.BoxGeometry(
      TEMPLE_THICKNESS,
      TEMPLE_THICKNESS,
      0.14
    );
    tipGeo.translate(0, 0, -0.07);
    const tip = new THREE.Mesh(tipGeo, frameMat);
    tip.position.set(hingeX, hingeY, -TEMPLE_LENGTH);
    tip.rotation.x = -0.5; // angle the end downward over the ear
    group.add(tip);
  }

  // Bridge over the nose.
  const bridgeGeo = new THREE.BoxGeometry(
    BRIDGE_GAP + FRAME_THICKNESS,
    FRAME_THICKNESS * 0.9,
    FRAME_DEPTH
  );
  const bridge = new THREE.Mesh(bridgeGeo, frameMat);
  bridge.position.set(0, lh / 2 - FRAME_THICKNESS, 0);
  group.add(bridge);

  return group;
}

/* ---- Photo-based ("2.5D") frames ---------------------------------------- */

/** Opaque content bounding box of a processed sprite canvas. */
function contentBounds(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const { width: w, height: h } = canvas;
  const px = ctx.getImageData(0, 0, w, h).data;
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) {
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }
  return { minX, minY, maxX, maxY, w, h };
}

/**
 * Build a frame from the actual product photo: the transparent PNG is mapped
 * onto a gently curved plane (so it reads as the real frame from the front),
 * and 3D temple arms are attached at the photo's true frame edges so it turns
 * with the head. Everything is normalised so the *frame* (not the padded
 * image) is ≈ 1 unit wide and centred at the origin.
 */
export function createPhotoGlasses(
  modelId: string,
  canvas: HTMLCanvasElement
): THREE.Group {
  const b = contentBounds(canvas);
  const contentW = b.maxX - b.minX || b.w;
  const contentH = b.maxY - b.minY || b.h;

  // Plane sized so the opaque content spans 1 unit horizontally.
  const planeW = b.w / contentW;
  const planeH = planeW * (b.h / b.w);
  // Shift so the content centre (not the image centre) sits at the origin.
  const cxFrac = (b.minX + b.maxX) / 2 / b.w;
  const cyFrac = (b.minY + b.maxY) / 2 / b.h;
  const offsetX = -(cxFrac - 0.5) * planeW;
  const offsetY = (cyFrac - 0.5) * planeH; // +Y up, image Y is down

  const group = new THREE.Group();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  // Slight cylindrical bend so the front isn't paper-flat when the head turns.
  const segments = 20;
  const planeGeo = new THREE.PlaneGeometry(planeW, planeH, segments, 1);
  const pos = planeGeo.attributes.position;
  const bend = planeW * 0.06;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = x / (planeW / 2);
    pos.setZ(i, -bend * t * t);
  }
  planeGeo.computeVertexNormals();

  const frontMat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
  });
  const front = new THREE.Mesh(planeGeo, frontMat);
  front.position.set(offsetX, offsetY, 0);
  group.add(front);

  // Temple arms in frame colour, anchored at the photo's frame edges.
  const style = GLASSES_STYLES[modelId] ?? DEFAULT_STYLE;
  const armMat = new THREE.MeshStandardMaterial({
    color: style.frameColor,
    metalness: style.metalness,
    roughness: style.roughness,
  });
  const contentAspect = contentH / contentW; // frame height in units
  const hingeY = contentAspect * 0.22; // upper third of the frame
  const armLen = 0.62;

  for (const sign of [-1, 1]) {
    const armGeo = new THREE.BoxGeometry(0.04, 0.05, armLen);
    armGeo.translate(0, 0, -armLen / 2);
    const arm = new THREE.Mesh(armGeo, armMat);
    arm.position.set(sign * 0.5, hingeY, bend * 0.5);
    group.add(arm);

    const tipGeo = new THREE.BoxGeometry(0.04, 0.05, 0.14);
    tipGeo.translate(0, 0, -0.07);
    const tip = new THREE.Mesh(tipGeo, armMat);
    tip.position.set(sign * 0.5, hingeY, -armLen);
    tip.rotation.x = -0.5;
    group.add(tip);
  }

  return group;
}

export function disposeGlasses(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        const map = (m as THREE.MeshBasicMaterial).map;
        if (map) map.dispose();
        m.dispose();
      }
    }
  });
}
