// Decodes a glasses PNG, runs the SAME background-key logic the app uses,
// and writes an RGBA PNG so the result can be eyeballed. Verification only.
import { inflateSync, deflateSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";

function readChunks(buf) {
  let off = 8;
  const chunks = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("ascii", off + 4, off + 8);
    chunks.push({ type, data: buf.subarray(off + 8, off + 8 + len) });
    off += 12 + len;
  }
  return chunks;
}

function decode(path) {
  const buf = readFileSync(path);
  const chunks = readChunks(buf);
  const ihdr = chunks.find((c) => c.type === "IHDR").data;
  const width = ihdr.readUInt32BE(0);
  const height = ihdr.readUInt32BE(4);
  const colorType = ihdr[9];
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;
  const idat = Buffer.concat(
    chunks.filter((c) => c.type === "IDAT").map((c) => c.data)
  );
  const raw = inflateSync(idat);
  const stride = width * channels;
  const out = new Uint8ClampedArray(width * height * 4);
  const line = new Uint8Array(stride);
  const prev = new Uint8Array(stride);

  let p = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[p++];
    for (let i = 0; i < stride; i++) {
      const x = raw[p++];
      const a = i >= channels ? line[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      let v;
      switch (filter) {
        case 0: v = x; break;
        case 1: v = x + a; break;
        case 2: v = x + b; break;
        case 3: v = x + ((a + b) >> 1); break;
        case 4: {
          const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
          v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
          break;
        }
        default: v = x;
      }
      line[i] = v & 0xff;
    }
    for (let x = 0; x < width; x++) {
      const s = x * channels;
      const d = (y * width + x) * 4;
      out[d] = line[s];
      out[d + 1] = line[channels >= 2 ? s + 1 : s];
      out[d + 2] = line[channels >= 3 ? s + 2 : s];
      out[d + 3] = channels === 4 ? line[s + 3] : 255;
    }
    prev.set(line);
  }
  return { width, height, data: out };
}

// --- mirror of src/lib/glassesImageCache.ts ---
function dominantBorderColors({ width, height, data: px }) {
  const buckets = new Map();
  const add = (x, y) => {
    const p = (y * width + x) * 4;
    const r = px[p], g = px[p + 1], b = px[p + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += r; e.g += g; e.b += b; buckets.set(key, e);
  };
  for (let y = 0; y < height; y++) for (let b = 0; b < 2; b++) { add(b, y); add(width - 1 - b, y); }
  for (let x = 0; x < width; x++) for (let b = 0; b < 2; b++) { add(x, b); add(x, height - 1 - b); }
  const total = [...buckets.values()].reduce((s, e) => s + e.n, 0) || 1;
  return [...buckets.values()].sort((a, b) => b.n - a.n)
    .filter((e) => e.n / total > 0.04).slice(0, 3)
    .map((e) => ({ r: e.r / e.n, g: e.g / e.n, b: e.b / e.n }));
}

function removeBackground(img) {
  const bg = dominantBorderColors(img).filter((c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 140);
  console.log("  bg colors:", bg.map((c) => `(${c.r | 0},${c.g | 0},${c.b | 0})`).join(" "));
  if (!bg.length) return 0;
  const px = img.data;
  const tol = 42, feather = 26, tolSq = tol * tol, outerSq = (tol + feather) ** 2;
  let removed = 0;
  for (let i = 0; i < px.length; i += 4) {
    let best = Infinity;
    for (const c of bg) {
      const dr = px[i] - c.r, dg = px[i + 1] - c.g, db = px[i + 2] - c.b;
      const d = dr * dr + dg * dg + db * db;
      if (d < best) best = d;
    }
    if (best <= tolSq) { px[i + 3] = 0; removed++; }
    else if (best < outerSq) { px[i + 3] = Math.min(px[i + 3], Math.round(((Math.sqrt(best) - tol) / feather) * 255)); }
  }
  return removed;
}

function crc32(data) { let c = ~0; for (let i = 0; i < data.length; i++) { c ^= data[i]; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), Buffer.from(data)]);
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encode({ width, height, data }, path) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) { raw[y * (stride + 1)] = 0; Buffer.from(data.buffer, y * stride, stride).copy(raw, y * (stride + 1) + 1); }
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 6 })), chunk("IEND", Buffer.alloc(0))]);
  writeFileSync(path, png);
}

// Composite over a solid mid-tone so leftover/opaque pixels are obvious.
function compositeOver({ width, height, data }, bg) {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    out[i] = data[i] * a + bg[0] * (1 - a);
    out[i + 1] = data[i + 1] * a + bg[1] * (1 - a);
    out[i + 2] = data[i + 2] * a + bg[2] * (1 - a);
    out[i + 3] = 255;
  }
  return { width, height, data: out };
}

for (const name of process.argv.slice(2)) {
  const img = decode(`public/glasses/${name}.png`);
  console.log(`${name}: ${img.width}x${img.height}`);
  const removed = removeBackground(img);
  console.log(`  removed ${removed} px (${((removed / (img.width * img.height)) * 100).toFixed(1)}%)`);

  // Mirror of contentBounds() in createGlasses.ts — verify temple anchoring.
  const { width: w, height: h, data: px } = img;
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px[(y * w + x) * 4 + 3] > 24) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  const cw = maxX - minX, ch = maxY - minY;
  console.log(`  bbox content: ${((cw / w) * 100).toFixed(0)}% wide, ${((ch / h) * 100).toFixed(0)}% tall, frame aspect ${(ch / cw).toFixed(2)}, planeW ${(w / cw).toFixed(2)}`);
  encode(compositeOver(img, [60, 130, 90]), `scripts/_check_${name}.png`);
}
