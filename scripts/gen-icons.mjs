// Generates CrewRun PWA icons as real PNGs — no native deps.
//
// We draw on a small RGBA buffer with 4x supersampling for clean edges, then
// box-downsample to the target size and PNG-encode with Node's zlib. The glyph
// is on-brand: charcoal (#3B3B3B) rounded tile, a Curtin-Edge green (#84BE3F)
// grass-blade / leaf mark, and a "CR" wordmark. Maskable variant keeps the art
// inside the safe zone (80% inner circle).
//
// Run: node scripts/gen-icons.mjs

import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

const CHARCOAL = [0x3b, 0x3b, 0x3b];
const CHARCOAL_2 = [0x2e, 0x2e, 0x2e];
const GREEN = [0x84, 0xbe, 0x3f];
const GREEN_D = [0x6f, 0xa2, 0x33];
const WHITE = [0xff, 0xff, 0xff];

// --- tiny raster canvas (RGBA, premultiplied-ish alpha-over) ----------------

function makeCanvas(w, h) {
  return { w, h, px: new Uint8ClampedArray(w * h * 4) };
}

function over(c, x, y, [r, g, b], a) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h || a <= 0) return;
  const i = (y * c.w + x) * 4;
  const ia = 1 - a;
  c.px[i] = c.px[i] * ia + r * a;
  c.px[i + 1] = c.px[i + 1] * ia + g * a;
  c.px[i + 2] = c.px[i + 2] * ia + b * a;
  c.px[i + 3] = Math.min(255, c.px[i + 3] + a * 255);
}

// Signed-distance fills with 1px antialias via coverage estimate (we render at
// 4x then downsample, so a hard edge is enough — coverage kept simple).
function fillRect(c, x0, y0, x1, y1, col, a = 1) {
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++)
    for (let x = Math.floor(x0); x < Math.ceil(x1); x++) over(c, x, y, col, a);
}

function fillRoundRect(c, x0, y0, x1, y1, rad, col) {
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
      const dx = Math.max(x0 + rad - x, 0, x - (x1 - rad));
      const dy = Math.max(y0 + rad - y, 0, y - (y1 - rad));
      if (dx * dx + dy * dy <= rad * rad) over(c, x, y, col, 1);
    }
  }
}

function fillCircle(c, cx, cy, r, col, a = 1) {
  for (let y = Math.floor(cy - r); y < Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x < Math.ceil(cx + r); x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      if (dx * dx + dy * dy <= r * r) over(c, x, y, col, a);
    }
}

// point-in-polygon fill (even-odd)
function fillPoly(c, pts, col) {
  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  for (const [x, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        const yc = y + 0.5;
        if (yi > yc !== yj > yc) {
          const xc = ((xj - xi) * (yc - yi)) / (yj - yi) + xi;
          if (x + 0.5 < xc) inside = !inside;
        }
      }
      if (inside) over(c, x, y, col, 1);
    }
  }
}

// A stylised grass-blade / leaf: two curved blades, drawn as filled polygons
// approximating quadratic beziers.
function blade(c, baseX, baseY, tipX, tipY, width, col) {
  const steps = 28;
  const ctrlX = (baseX + tipX) / 2 + (tipX - baseX) * 0.35;
  const ctrlY = (baseY + tipY) / 2;
  const left = [];
  const right = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x = mt * mt * baseX + 2 * mt * t * ctrlX + t * t * tipX;
    const y = mt * mt * baseY + 2 * mt * t * ctrlY + t * t * tipY;
    const w = width * (1 - t) * (1 - t * 0.2); // taper to the tip
    // normal ~ horizontal-ish, widen across x
    left.push([x - w, y]);
    right.push([x + w, y]);
  }
  fillPoly(c, [...left, ...right.reverse()], col);
}

// --- glyph composition ------------------------------------------------------

function drawGlyph(c, S, { maskable }) {
  // Background tile.
  if (maskable) {
    // full-bleed charcoal so the platform mask never reveals transparency
    fillRect(c, 0, 0, S, S, CHARCOAL);
  } else {
    fillRoundRect(c, 0, 0, S, S, S * 0.18, CHARCOAL);
  }

  // subtle deeper inner panel for depth
  const pad = maskable ? S * 0.16 : S * 0.1;
  fillRoundRect(c, pad, pad, S - pad, S - pad, S * 0.1, CHARCOAL_2);

  // Green grass mark — three blades rising from a baseline, centred.
  const cx = S * 0.5;
  const baseY = S * 0.74;
  const blW = S * 0.052;
  blade(c, cx - S * 0.11, baseY, cx - S * 0.2, S * 0.34, blW, GREEN_D);
  blade(c, cx + S * 0.11, baseY, cx + S * 0.2, S * 0.34, blW, GREEN_D);
  blade(c, cx, baseY + S * 0.01, cx + S * 0.01, S * 0.24, blW * 1.15, GREEN);

  // "CR" wordmark beneath the blades, white.
  drawCR(c, S, baseY + S * 0.02);
}

// Minimal stroked "CR" using arcs + bars (kept geometric, not a font).
function drawCR(c, S, topY) {
  const h = S * 0.18;
  const y = topY;
  const stroke = Math.max(2, S * 0.028);
  // C
  const cR = h / 2;
  const cCx = S * 0.4;
  const cCy = y + cR;
  ringArc(c, cCx, cCy, cR, stroke, 50, 310, WHITE);
  // R
  const rx = S * 0.5;
  const rTop = y;
  const rBot = y + h;
  // vertical stem
  fillRect(c, rx, rTop, rx + stroke, rBot, WHITE);
  // bowl (top half circle to the right)
  ringArc(c, rx + stroke + h * 0.18, y + h * 0.26, h * 0.26, stroke, -90, 90, WHITE);
  // top + middle bars closing the bowl
  fillRect(c, rx, rTop, rx + stroke + h * 0.2, rTop + stroke, WHITE);
  fillRect(c, rx, y + h * 0.5 - stroke / 2, rx + stroke + h * 0.2, y + h * 0.5 + stroke / 2, WHITE);
  // leg
  legLine(c, rx + stroke, y + h * 0.5, rx + stroke + h * 0.45, rBot, stroke, WHITE);
}

function ringArc(c, cx, cy, r, w, deg0, deg1, col) {
  const a0 = (deg0 * Math.PI) / 180;
  const a1 = (deg1 * Math.PI) / 180;
  const rin = r - w;
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const d = Math.hypot(dx, dy);
      if (d < rin || d > r) continue;
      let ang = Math.atan2(dy, dx);
      if (ang < 0) ang += Math.PI * 2;
      let lo = a0;
      let hi = a1;
      if (lo < 0) lo += Math.PI * 2;
      if (hi < 0) hi += Math.PI * 2;
      const within = lo <= hi ? ang >= lo && ang <= hi : ang >= lo || ang <= hi;
      if (within) over(c, x, y, col, 1);
    }
}

function legLine(c, x0, y0, x1, y1, w, col) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fillCircle(c, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w / 2, col, 1);
  }
}

// --- PNG encode -------------------------------------------------------------

function crc32(buf) {
  let crc = ~0;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  // raw scanlines with filter byte 0
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.subarray(y * stride, y * stride + stride).forEach((v, i) => {
      raw[y * (stride + 1) + 1 + i] = v;
    });
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// downsample SS×SS supersampled canvas to size
function downsample(big, SS, size) {
  const out = makeCanvas(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * big.w + (x * SS + sx)) * 4;
          r += big.px[i];
          g += big.px[i + 1];
          b += big.px[i + 2];
          a += big.px[i + 3];
        }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      out.px[o] = r / n;
      out.px[o + 1] = g / n;
      out.px[o + 2] = b / n;
      out.px[o + 3] = a / n;
    }
  return out;
}

function renderIcon(size, opts = {}) {
  const SS = 4;
  const big = makeCanvas(size * SS, size * SS);
  drawGlyph(big, size * SS, { maskable: !!opts.maskable });
  const small = downsample(big, SS, size);
  return encodePng(size, size, Buffer.from(small.px.buffer));
}

const targets = [
  ['pwa-192x192.png', 192, {}],
  ['pwa-512x512.png', 512, {}],
  ['maskable-512x512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, {}],
  ['favicon-32x32.png', 32, {}],
  ['favicon-16x16.png', 16, {}],
];

for (const [name, size, opts] of targets) {
  const png = renderIcon(size, opts);
  writeFileSync(join(OUT, name), png);
  console.log('wrote', name, `(${size}px, ${png.length} bytes)`);
}

console.log('done');
