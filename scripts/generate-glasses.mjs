// Generates a transparent PNG of a pair of glasses into /public/glasses.png.
// Pure Node (zlib only) so there are no extra runtime dependencies.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const W = 1100;
const H = 440;
const buf = new Uint8Array(W * H * 4); // RGBA, transparent by default

// --- tiny drawing helpers -------------------------------------------------

function blend(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const sa = a / 255;
  const da = buf[i + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  buf[i] = (r * sa + buf[i] * da * (1 - sa)) / outA;
  buf[i + 1] = (g * sa + buf[i + 1] * da * (1 - sa)) / outA;
  buf[i + 2] = (b * sa + buf[i + 2] * da * (1 - sa)) / outA;
  buf[i + 3] = outA * 255;
}

// Signed distance to a rounded rectangle outline.
function roundedRectDist(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - (hx - r);
  const qy = Math.abs(py - cy) - (hy - r);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
}

// Signed distance to a thick line segment (capsule).
function segmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

const FRAME = [22, 22, 28];
const TINT = [140, 185, 220];
const frameHalf = 11; // half thickness of the frame stroke

// Lens geometry
const lens = { hx: 210, hy: 150, r: 70, cy: 220 };
const leftCx = 300;
const rightCx = 800;

function aa(d, edge) {
  // 1px anti-aliased coverage around `edge`.
  return Math.max(0, Math.min(1, 0.5 - (d - edge)));
}

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dL = roundedRectDist(x, y, leftCx, lens.cy, lens.hx, lens.hy, lens.r);
    const dR = roundedRectDist(x, y, rightCx, lens.cy, lens.hx, lens.hy, lens.r);
    const d = Math.min(dL, dR);

    // Lens tint (inside the frames).
    const inside = Math.max(aa(-(d + frameHalf), 0), 0);
    if (inside > 0) blend(x, y, TINT[0], TINT[1], TINT[2], 46 * inside);

    // Bridge over the nose + temple arms.
    const bridge = segmentDist(x, y, 510, 150, 590, 150);
    const tempL = segmentDist(x, y, 92, 175, 12, 150);
    const tempR = segmentDist(x, y, 1008, 175, 1088, 150);
    const armW = 13;

    // Frame stroke: union of lens outlines, bridge and temples.
    const lensStroke = aa(Math.abs(d), frameHalf);
    const bridgeStroke = aa(bridge, armW);
    const tempStroke = Math.max(aa(tempL, armW), aa(tempR, armW));
    const frameCov = Math.max(lensStroke, bridgeStroke, tempStroke);
    if (frameCov > 0) blend(x, y, FRAME[0], FRAME[1], FRAME[2], 255 * frameCov);
  }
}

// --- PNG encoding ---------------------------------------------------------

function crc32(data) {
  let c = ~0;
  for (let i = 0; i < data.length; i++) {
    c ^= data[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const body = Buffer.concat([typeBytes, Buffer.from(data)]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // colour type RGBA
// 10..12 already zero (compression, filter, interlace)

// Raw image data with a 0 filter byte per scanline.
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 4 + 1)] = 0;
  buf.subarray(y * W * 4, (y + 1) * W * 4).forEach((v, i) => {
    raw[y * (W * 4 + 1) + 1 + i] = v;
  });
}

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "glasses.png"), png);
console.log(`Wrote public/glasses.png (${png.length} bytes, ${W}x${H})`);
