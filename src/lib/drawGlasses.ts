import type { GlassesPlacement } from "./glassesGeometry";
import type { GlassesSprite } from "./glassesImageCache";

/** Colour of the procedurally drawn temple arms (matches the dark frames). */
const TEMPLE_COLOR = "rgba(26, 26, 30, 0.95)";

/**
 * Draw the glasses sprite onto the overlay canvas at the computed placement,
 * plus procedural temple arms ("ушки") running back toward the ears.
 *
 * The canvas itself is mirrored via CSS to match the selfie video, so we draw
 * in plain (un-mirrored) landmark space here. Everything is rendered inside a
 * single translate+rotate so the arms and the front frame share head roll.
 */
export function drawGlasses(
  ctx: CanvasRenderingContext2D,
  sprite: GlassesSprite,
  placement: GlassesPlacement
): void {
  const aspect = sprite.height / sprite.width || 0.4;
  const width = placement.width;
  const height = width * aspect;

  ctx.save();
  ctx.translate(placement.centerX, placement.centerY);
  ctx.rotate(placement.angle);

  // Temples first, so the front frame overlaps and hides the hinge seam.
  if (placement.temples) {
    drawTemple(ctx, placement.temples.a, width, height);
    drawTemple(ctx, placement.temples.b, width, height);
  }

  ctx.drawImage(sprite.source, -width / 2, -height / 2, width, height);
  ctx.restore();
}

/**
 * Draw one tapered temple arm in the frame's local (rotated) coordinates.
 * `earProj` is the signed distance from the frame centre to the ear along the
 * head's horizontal axis.
 */
function drawTemple(
  ctx: CanvasRenderingContext2D,
  earProj: number,
  width: number,
  height: number
): void {
  const sign = earProj < 0 ? -1 : 1;
  const attachX = sign * width * 0.49; // hinge at the outer edge of the frame
  const endX = earProj;

  // Skip if the ear sits inside the frame (head turned far away) — nothing to
  // draw without it crossing back over the lens.
  if (Math.abs(endX) <= Math.abs(attachX)) return;

  const hingeY = -height * 0.06; // slightly above the vertical centre
  const t0 = height * 0.13; // thickness at the hinge
  const t1 = height * 0.055; // thickness at the ear

  ctx.fillStyle = TEMPLE_COLOR;
  ctx.beginPath();
  ctx.moveTo(attachX, hingeY - t0 / 2);
  ctx.lineTo(endX, hingeY - t1 / 2);
  ctx.lineTo(endX, hingeY + t1 / 2);
  ctx.lineTo(attachX, hingeY + t0 / 2);
  ctx.closePath();
  ctx.fill();

  // Rounded tip where it meets the ear.
  ctx.beginPath();
  ctx.arc(endX, hingeY, t1 / 2, 0, Math.PI * 2);
  ctx.fill();
}

export function clearCanvas(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}
