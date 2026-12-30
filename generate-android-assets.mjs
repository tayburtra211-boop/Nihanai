import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Minimal zero-dependency RGBA PNG encoder (pure Node.js, no Python/native deps)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, renderPixel) {
  // Use filter byte 0 per scanline for clean fast compression
  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = renderPixel(x, y, width, height);
      const off = rowStart + 1 + x * 4;
      raw[off] = Math.max(0, Math.min(255, Math.round(r)));
      raw[off + 1] = Math.max(0, Math.min(255, Math.round(g)));
      raw[off + 2] = Math.max(0, Math.min(255, Math.round(b)));
      raw[off + 3] = Math.max(0, Math.min(255, Math.round(a)));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

// Shared Nihan AI geometric emblem renderer (normalized coordinates around center, radius = 1)
function renderEmblem(nx, ny, transparentBg = false, scale = 1.0) {
  const sx = nx / scale;
  const sy = ny / scale;
  const r = Math.hypot(sx, sy);
  const aa = 0.012 / scale;

  // Base deep navy canvas with soft radial violet/indigo glow
  const glow1 = Math.exp(-((sx + 0.35) ** 2 + (sy + 0.45) ** 2) * 1.15);
  const glow2 = Math.exp(-((sx - 0.35) ** 2 + (sy - 0.45) ** 2) * 1.25);

  let br = 7 + glow1 * 48 + glow2 * 22;
  let bg = 11 + glow1 * 20 + glow2 * 26;
  let bb = 25 + glow1 * 92 + glow2 * 76;
  let ba = transparentBg ? 0 : 255;

  // Soft circular halo behind emblem
  const halo = Math.exp(-r * r * 3.1) * 0.42;
  if (!transparentBg) {
    br += halo * 124;
    bg += halo * 58;
    bb += halo * 237;
  }

  // Rounded badge container for foreground icon mode
  let badgeAlpha = 0;
  if (r < 0.78) {
    const outerFade = 1 - smoothstep(0.71 - aa, 0.71 + aa, r);
    badgeAlpha = outerFade;
    const gradT = Math.max(0, Math.min(1, (sx + sy + 1.4) / 2.8));
    const badgeR = mix(34, 15, gradT);
    const badgeG = mix(24, 19, gradT);
    const badgeB = mix(78, 48, gradT);

    br = mix(br, badgeR, badgeAlpha * (transparentBg ? 1 : 0.92));
    bg = mix(bg, badgeG, badgeAlpha * (transparentBg ? 1 : 0.92));
    bb = mix(bb, badgeB, badgeAlpha * (transparentBg ? 1 : 0.92));
    if (transparentBg) ba = Math.max(ba, badgeAlpha * 255);
  }

  // Crisp glowing outer orbital ring
  const ringDist = Math.abs(r - 0.56);
  const ringAlpha = 1 - smoothstep(0.022 - aa, 0.022 + aa, ringDist);
  if (ringAlpha > 0) {
    const angleT = (Math.atan2(sy, sx) + Math.PI) / (Math.PI * 2);
    const rr = mix(167, 99, angleT);
    const rg = mix(139, 102, angleT);
    const rb = mix(250, 241, angleT);
    br = mix(br, rr, ringAlpha * 0.9);
    bg = mix(bg, rg, ringAlpha * 0.9);
    bb = mix(bb, rb, ringAlpha * 0.9);
    if (transparentBg) ba = Math.max(ba, ringAlpha * 255);
  }

  // Stylized geometric "N" glyph with rounded strokes
  const dLeft = distToSegment(sx, sy, -0.24, 0.28, -0.24, -0.28);
  const dDiag = distToSegment(sx, sy, -0.24, -0.28, 0.24, 0.28);
  const dRight = distToSegment(sx, sy, 0.24, 0.28, 0.24, -0.28);
  const dN = Math.min(dLeft, dDiag, dRight);
  const nAlpha = 1 - smoothstep(0.056 - aa, 0.056 + aa, dN);

  if (nAlpha > 0) {
    const t = (sy + 0.3) / 0.6;
    const nr = mix(236, 167, Math.max(0, Math.min(1, t)));
    const ng = mix(232, 139, Math.max(0, Math.min(1, t)));
    const nb = mix(255, 250, Math.max(0, Math.min(1, t)));
    br = mix(br, nr, nAlpha);
    bg = mix(bg, ng, nAlpha);
    bb = mix(bb, nb, nAlpha);
    if (transparentBg) ba = Math.max(ba, nAlpha * 255);
  }

  // Small luminous AI node dot at top-right of orbital ring
  const dotDist = Math.hypot(sx - 0.396, sy + 0.396);
  const dotAlpha = 1 - smoothstep(0.052 - aa, 0.052 + aa, dotDist);
  if (dotAlpha > 0) {
    br = mix(br, 240, dotAlpha);
    bg = mix(bg, 238, dotAlpha);
    bb = mix(bb, 255, dotAlpha);
    if (transparentBg) ba = Math.max(ba, dotAlpha * 255);
  }

  return [br, bg, bb, ba];
}

function writeAsset(outPath, width, height, renderer) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const png = encodePNG(width, height, renderer);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${width}x${height}, ${png.length} bytes)`);
}

// Capacitor @capacitor/assets source files
writeAsset('resources/icon.png', 1024, 1024, (x, y, w, h) => {
  const nx = (x / (w - 1)) * 2 - 1;
  const ny = (y / (h - 1)) * 2 - 1;
  return renderEmblem(nx, ny, false, 1.0);
});

writeAsset('resources/icon-foreground.png', 1024, 1024, (x, y, w, h) => {
  const nx = (x / (w - 1)) * 2 - 1;
  const ny = (y / (h - 1)) * 2 - 1;
  // Android adaptive icons keep artwork inside central ~66% safe zone
  return renderEmblem(nx, ny, true, 0.72);
});

writeAsset('resources/icon-background.png', 1024, 1024, (x, y, w, h) => {
  const nx = (x / (w - 1)) * 2 - 1;
  const ny = (y / (h - 1)) * 2 - 1;
  const g1 = Math.exp(-((nx + 0.4) ** 2 + (ny + 0.4) ** 2) * 0.9);
  const g2 = Math.exp(-((nx - 0.4) ** 2 + (ny - 0.4) ** 2) * 1.1);
  return [7 + g1 * 42 + g2 * 18, 11 + g1 * 18 + g2 * 22, 25 + g1 * 88 + g2 * 64, 255];
});

// 1024x1024 Splash PNGs (Capacitor assets scales cleanly; keeping size crisp & fast to commit)
// Note: also create a portrait splash image for web/iOS/Android WebView preview.
const renderSplash = (x, y, w, h) => {
  const minDim = Math.min(w, h);
  const nx = (x - w / 2) / (minDim / 2);
  const ny = (y - h / 2) / (minDim / 2);
  return renderEmblem(nx, ny, false, 0.42);
};

writeAsset('resources/splash.png', 1080, 1080, renderSplash);
writeAsset('resources/splash-dark.png', 1080, 1080, renderSplash);
writeAsset('public/splash-portrait.png', 720, 1280, (x, y, w, h) => {
  const minDim = Math.min(w, h);
  const nx = (x - w / 2) / (minDim / 2);
  const ny = (y - h / 2) / (minDim / 2);
  return renderEmblem(nx, ny, false, 0.56);
});
