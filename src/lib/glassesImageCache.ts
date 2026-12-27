/**
 * Loads glasses PNGs once, caches them, and — for images that ship without a
 * real alpha channel — keys out the background so no opaque rectangle (or the
 * baked-in "transparency" checkerboard these stock images use) is drawn over
 * the face. Loading is deduped per URL via a module-level cache.
 */

export interface GlassesSprite {
  /** Drawable source for the canvas overlay (a processed offscreen canvas). */
  source: CanvasImageSource;
  /** The same processed canvas, exposed for 3D texturing / pixel reads. */
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  /** Transparent PNG data URL, used for the model preview thumbnails. */
  dataUrl: string;
}

const cache = new Map<string, Promise<GlassesSprite>>();

export function loadGlassesSprite(url: string): Promise<GlassesSprite> {
  const existing = cache.get(url);
  if (existing) return existing;

  const promise = new Promise<GlassesSprite>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        resolve(toSprite(img));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () =>
      reject(new Error(`Failed to load glasses image: ${url}`));
    img.src = url;
  });

  cache.set(url, promise);
  return promise;
}

function toSprite(img: HTMLImageElement): GlassesSprite {
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, width, height);

  if (!hasRealTransparency(imageData)) {
    removeBackground(imageData);
    ctx.putImageData(imageData, 0, 0);
  }

  return {
    source: canvas,
    canvas,
    width,
    height,
    dataUrl: canvas.toDataURL("image/png"),
  };
}

/** True if the image already carries meaningful transparency (>3% clear). */
function hasRealTransparency(data: ImageData): boolean {
  const px = data.data;
  let clear = 0;
  for (let i = 3; i < px.length; i += 16) {
    if (px[i] < 250) clear++;
  }
  return clear / (px.length / 16) > 0.03;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

/**
 * Remove the background globally by keying out the dominant border colours.
 *
 * A global key (rather than a border flood-fill) is what kills the
 * checkerboard *inside* clear lenses: those pixels are the same colours as the
 * outer background but are enclosed by the frame, so a flood-fill can never
 * reach them. We only key colours that are light/greyish, so dark frames and
 * dark (sunglass) lenses are preserved.
 */
function removeBackground(data: ImageData): void {
  const bgColors = dominantBorderColors(data).filter(
    (c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 140
  );
  if (bgColors.length === 0) return; // dark/unknown background — leave as-is

  const px = data.data;
  const tol = 42; // hard-cut radius (euclidean RGB)
  const feather = 26; // soft ramp beyond the hard cut
  const tolSq = tol * tol;
  const outerSq = (tol + feather) * (tol + feather);

  for (let i = 0; i < px.length; i += 4) {
    let best = Infinity;
    for (const c of bgColors) {
      const dr = px[i] - c.r;
      const dg = px[i + 1] - c.g;
      const db = px[i + 2] - c.b;
      const d = dr * dr + dg * dg + db * db;
      if (d < best) best = d;
    }
    if (best <= tolSq) {
      px[i + 3] = 0;
    } else if (best < outerSq) {
      const t = (Math.sqrt(best) - tol) / feather; // 0..1
      px[i + 3] = Math.min(px[i + 3], Math.round(t * 255));
    }
  }
}

/**
 * Find up to three dominant colours along the image border by quantising into
 * a coarse colour cube and counting. For a checkerboard this returns its two
 * tones; for a flat studio background it returns the single colour.
 */
function dominantBorderColors(data: ImageData): RGB[] {
  const { width, height } = data;
  const px = data.data;
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();

  const add = (x: number, y: number) => {
    const p = (y * width + x) * 4;
    const r = px[p];
    const g = px[p + 1];
    const b = px[p + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++;
    e.r += r;
    e.g += g;
    e.b += b;
    buckets.set(key, e);
  };

  const band = 2; // sample a 2px-thick border ring
  for (let y = 0; y < height; y++) {
    for (let b = 0; b < band; b++) {
      add(b, y);
      add(width - 1 - b, y);
    }
  }
  for (let x = 0; x < width; x++) {
    for (let b = 0; b < band; b++) {
      add(x, b);
      add(x, height - 1 - b);
    }
  }

  const total = [...buckets.values()].reduce((s, e) => s + e.n, 0) || 1;
  return [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .filter((e) => e.n / total > 0.04)
    .slice(0, 3)
    .map((e) => ({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n }));
}
