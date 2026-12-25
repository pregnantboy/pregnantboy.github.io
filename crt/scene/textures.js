// Procedural canvas textures for the CRT room. No downloaded assets.
// Every generator draws into a canvas from `makeCanvas`, so tests can swap in
// a fake canvas (see setCanvasFactory) and build the whole world in Node.

import * as THREE from "three";

let canvasFactory = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/** Replace the canvas factory (used by Node tests). */
export function setCanvasFactory(fn) {
  canvasFactory = fn;
}

function makeCanvas(w, h) {
  return canvasFactory(w, h);
}

// ---------------------------------------------------------------------------
// Noise helpers (periodic value noise so textures tile without seams)

function hash(i, j, seed) {
  const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

/** Periodic value noise in [0,1]. period in lattice cells. */
function vnoise(x, y, px, py, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const x0 = ((xi % px) + px) % px;
  const y0 = ((yi % py) + py) % py;
  const x1 = (x0 + 1) % px;
  const y1 = (y0 + 1) % py;
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

function fbm(x, y, px, py, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += vnoise(x, y, px, py, seed + o * 13) * amp;
    norm += amp;
    x *= 2;
    y *= 2;
    px *= 2;
    py *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

function texFrom(canvas, { srgb = true, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = 4;
  return t;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// ---------------------------------------------------------------------------
// Surface textures

/** Fine grain for moulded plastic. Returns { bump, rough } (linear data). */
export function plasticTextures(size = 256) {
  const bumpC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const bctx = bumpC.getContext("2d");
  const rctx = roughC.getContext("2d");
  const bimg = bctx.createImageData(size, size);
  const rimg = rctx.createImageData(size, size);
  const cells = 32;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells;
      const v = (y / size) * cells;
      const fine = fbm(u, v, cells, cells, 3, 3);
      const speck = hash(x, y, 9) > 0.985 ? 0.25 : 0;
      const b = Math.max(0, Math.min(1, fine * 0.8 + speck));
      const i = (y * size + x) * 4;
      const bv = Math.round(b * 255);
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = bv;
      bimg.data[i + 3] = 255;
      const r = Math.round((0.82 + 0.18 * fbm(u * 0.25, v * 0.25, cells / 4, cells / 4, 2, 5)) * 255);
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = r;
      rimg.data[i + 3] = 255;
    }
  }
  bctx.putImageData(bimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return {
    bump: texFrom(bumpC, { srgb: false, repeat: [3, 3] }),
    rough: texFrom(roughC, { srgb: false, repeat: [3, 3] }),
  };
}

/** Desk top wood. Returns { map, rough }. Grain runs along u (desk width). */
export function woodTextures(w = 640, h = 320) {
  const colC = makeCanvas(w, h);
  const roughC = makeCanvas(w, h);
  const cctx = colC.getContext("2d");
  const rctx = roughC.getContext("2d");
  const cimg = cctx.createImageData(w, h);
  const rimg = rctx.createImageData(w, h);
  const dark = [58, 34, 19];
  const light = [118, 74, 42];
  const seams = [0.27, 0.52, 0.78];
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warp = fbm(u * 3, v * 6, 3, 6, 3, 21) * 7 + vnoise(u * 24, v * 48, 24, 48, 4) * 0.35;
      const ring = 0.5 + 0.5 * Math.sin((v * 46 + warp) * Math.PI * 2);
      const lines = Math.pow(ring, 7);
      const tone = fbm(u * 2, v * 4, 2, 4, 2, 7);
      const streak = vnoise(u * 6, v * 160, 6, 160, 11);
      let k = 0.35 + tone * 0.55 - lines * 0.28 + (streak - 0.5) * 0.18;
      let seam = 0;
      for (const s of seams) {
        const d = Math.abs(v - s) * h;
        if (d < 1.6) seam = Math.max(seam, 1 - d / 1.6);
      }
      k *= 1 - seam * 0.55;
      k = Math.max(0, Math.min(1, k));
      const i = (y * w + x) * 4;
      cimg.data[i] = lerp(dark[0], light[0], k);
      cimg.data[i + 1] = lerp(dark[1], light[1], k);
      cimg.data[i + 2] = lerp(dark[2], light[2], k);
      cimg.data[i + 3] = 255;
      const r = Math.round((0.55 + lines * 0.3 + seam * 0.3 + (streak - 0.5) * 0.15) * 255);
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = Math.max(0, Math.min(255, r));
      rimg.data[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return { map: texFrom(colC), rough: texFrom(roughC, { srgb: false }) };
}

/** Painted plaster: subtle bump. */
export function plasterTexture(size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm((x / size) * 16, (y / size) * 16, 16, 16, 4, 31);
      const i = (y * size + x) * 4;
      const val = Math.round(n * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return texFrom(c, { srgb: false, repeat: [6, 4] });
}

// ---------------------------------------------------------------------------
// Picture textures

/** Night city seen through the window. Emissive, sRGB. */
export function cityTexture(w = 512, h = 512) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#050a18");
  sky.addColorStop(0.55, "#0f1d3a");
  sky.addColorStop(0.8, "#2a2c4a");
  sky.addColorStop(1, "#3b3046");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // far bokeh lights
  let seed = 1;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w;
    const y = h * (0.55 + rnd() * 0.4);
    const r = 6 + rnd() * 16;
    const warm = rnd() > 0.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, warm ? "rgba(255,190,120,0.35)" : "rgba(140,180,255,0.3)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // building silhouettes with lit windows
  const layers = [
    { top: 0.5, color: "#0a1020", win: 0.05, scale: 0.6 },
    { top: 0.62, color: "#060a14", win: 0.08, scale: 1 },
  ];
  for (const L of layers) {
    let x = -10;
    while (x < w) {
      const bw = (30 + rnd() * 70) * L.scale;
      const bh = h * (1 - L.top) * (0.45 + rnd() * 0.6);
      const by = h - bh;
      ctx.fillStyle = L.color;
      ctx.fillRect(x, by, bw, bh);
      const cell = 6 * L.scale + 2;
      for (let wy = by + 6; wy < h - 4; wy += cell) {
        for (let wx = x + 4; wx < x + bw - 4; wx += cell) {
          if (rnd() < L.win) {
            ctx.fillStyle = rnd() > 0.3 ? "rgba(255,206,140,0.9)" : "rgba(170,200,255,0.85)";
            ctx.fillRect(wx, wy, 2 * L.scale + 1, 2 * L.scale + 1);
          }
        }
      }
      x += bw + rnd() * 6;
    }
  }
  return texFrom(c);
}

/** Poster on the wall. */
export function posterTexture(w = 512, h = 720) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#16130f";
  ctx.fillRect(0, 0, w, h);
  // sun with retro stripes
  const cx = w / 2;
  const cy = h * 0.42;
  const r = w * 0.34;
  const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  g.addColorStop(0, "#ffcf5a");
  g.addColorStop(0.55, "#ff7a3d");
  g.addColorStop(1, "#c2306a");
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = "#16130f";
  for (let i = 0; i < 7; i++) {
    const y = cy + r * 0.1 + i * r * 0.14;
    ctx.fillRect(cx - r, y, r * 2, 2 + i * 2.2);
  }
  ctx.restore();
  // horizon grid
  ctx.strokeStyle = "rgba(255,122,61,0.55)";
  ctx.lineWidth = 2;
  const hy = h * 0.66;
  for (let i = 0; i < 8; i++) {
    const y = hy + Math.pow(i / 7, 1.8) * h * 0.12;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 18, hy);
    ctx.lineTo(cx + i * 90, hy + h * 0.12);
    ctx.stroke();
  }
  ctx.fillStyle = "#efe6d2";
  ctx.textAlign = "center";
  ctx.font = '700 64px "Pixelify Sans", "VT323", monospace';
  ctx.fillText("LATE NIGHT", cx, h * 0.87);
  ctx.font = '400 34px "VT323", monospace';
  ctx.fillStyle = "#c9bfa8";
  ctx.fillText("BUILDS  \u00b7  ALL NIGHT", cx, h * 0.93);
  // paper wear
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (hash(i, 3, 2) - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  return texFrom(c);
}

/** Yellow sticky note reading "pboy". */
export function stickyTexture(size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, "#f6e27a");
  g.addColorStop(0.85, "#efd767");
  g.addColorStop(1, "#d9c055");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "rgba(0,0,0,0.06)";
  ctx.fillRect(0, 0, size, size * 0.18); // adhesive strip
  ctx.save();
  ctx.translate(size * 0.5, size * 0.56);
  ctx.rotate(-0.08);
  ctx.fillStyle = "#24308a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 88px "Segoe Print", "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive';
  ctx.fillText("pboy", 0, 0);
  ctx.strokeStyle = "#24308a";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-80, 48);
  ctx.quadraticCurveTo(0, 62, 86, 40);
  ctx.stroke();
  ctx.restore();
  return texFrom(c);
}

/** Small silver-on-graphite badge, e.g. the monitor brand. */
export function badgeTexture(text, sub = "", w = 512, h = 96) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2b2a2a";
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#e8e6e0");
  g.addColorStop(1, "#8f8c86");
  ctx.fillStyle = g;
  ctx.textBaseline = "middle";
  ctx.font = '700 54px "Pixelify Sans", Helvetica, Arial, sans-serif';
  ctx.textAlign = sub ? "left" : "center";
  ctx.fillText(text, sub ? 22 : w / 2, h / 2 + 2);
  if (sub) {
    ctx.font = '400 40px "VT323", monospace';
    ctx.textAlign = "right";
    ctx.fillText(sub, w - 20, h / 2 + 2);
  }
  return texFrom(c);
}

/** Red seven-segment "MHz" readout. */
export function sevenSegTexture(digits = "66", w = 128, h = 64) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0a0505";
  ctx.fillRect(0, 0, w, h);
  //   a
  // f   b
  //   g
  // e   c
  //   d
  const map = {
    0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg",
    5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg",
  };
  const dw = 34;
  const dh = 48;
  const t = 6;
  const seg = (x, y, s) => {
    const r = {
      a: [x + t, y, dw - 2 * t, t],
      b: [x + dw - t, y + t, t, dh / 2 - t],
      c: [x + dw - t, y + dh / 2, t, dh / 2 - t],
      d: [x + t, y + dh - t, dw - 2 * t, t],
      e: [x, y + dh / 2, t, dh / 2 - t],
      f: [x, y + t, t, dh / 2 - t],
      g: [x + t, y + dh / 2 - t / 2, dw - 2 * t, t],
    }[s];
    ctx.fillRect(r[0], r[1], r[2], r[3]);
  };
  [...digits].forEach((d, i) => {
    const x = 22 + i * (dw + 14);
    const y = 8;
    ctx.fillStyle = "#2a0b0b";
    for (const s of "abcdefg") seg(x, y, s);
    ctx.fillStyle = "#ff3b2a";
    for (const s of map[d] || "") seg(x, y, s);
  });
  return texFrom(c);
}

/** Soft contact shadow: "round" or "rect". Black with alpha. */
export function contactShadowTexture(kind = "round", size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  if (kind === "round") {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(0,0,0,0.85)");
    g.addColorStop(0.45, "rgba(0,0,0,0.55)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else {
    // draw the rect far off-canvas and keep only its blurred shadow
    const inset = size * 0.2;
    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = size * 0.12;
    ctx.shadowOffsetX = size * 4;
    ctx.fillStyle = "#000";
    ctx.fillRect(inset - size * 4, inset, size - inset * 2, size - inset * 2);
  }
  const t = texFrom(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/**
 * Halo for the mobile fake bloom: transparent where the glass is, glowing
 * around it. `inner` is the glass size as a fraction of the plane.
 */
export function haloTexture(innerX = 0.6, innerY = 0.6, w = 256, h = 192) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(w, h);
  const hx = innerX / 2;
  const hy = innerY / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = Math.abs(x / w - 0.5);
      const py = Math.abs(y / h - 0.5);
      const dx = Math.max(px - hx, 0);
      const dy = Math.max(py - hy, 0);
      const d = Math.sqrt(dx * dx + dy * dy);
      const inside = px < hx && py < hy;
      const a = inside ? 0 : Math.exp(-d / 0.05) * (1 - Math.min(1, d / 0.2));
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = texFrom(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** IEC power symbol, dark print on transparent. */
export function powerIconTexture(size = 64) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(70,62,48,0.85)";
  ctx.lineWidth = size * 0.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.54, size * 0.3, -Math.PI * 0.32, Math.PI * 1.32);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(size / 2, size * 0.14);
  ctx.lineTo(size / 2, size * 0.5);
  ctx.stroke();
  return texFrom(c);
}

/**
 * Top face of a 3.5" floppy (mapped onto the +y face of a box). Canvas top is
 * the shutter edge (towards -z, the end that goes into the drive), the label
 * sits on the front half and its text in the lower part, so it still shows
 * when the disk is fanned under another one. The left margin (x < 3%) is plain
 * body colour: the box's other faces sample it.
 */
export function floppyTexture(label, body = "#1c1c1e", stripe = "#d9483b", size = 512) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  const S = size;
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, S, S);
  // faint moulded edge
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = S * 0.012;
  ctx.strokeRect(S * 0.03, S * 0.03, S * 0.94, S * 0.94);
  // metal shutter with its window
  const sx = S * 0.29;
  const sw = S * 0.55;
  const sh = S * 0.34;
  const g = ctx.createLinearGradient(sx, 0, sx + sw, 0);
  g.addColorStop(0, "#9ea3aa");
  g.addColorStop(0.45, "#dfe2e6");
  g.addColorStop(1, "#a7abb1");
  ctx.fillStyle = g;
  ctx.fillRect(sx, 0, sw, sh);
  ctx.fillStyle = "rgba(20,20,22,0.85)";
  ctx.fillRect(sx + sw * 0.56, S * 0.05, sw * 0.2, sh * 0.62);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(sx, sh - S * 0.008, sw, S * 0.008);
  // write-protect notch and the corner arrow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(S * 0.06, S * 0.05, S * 0.07, S * 0.06);
  ctx.beginPath();
  ctx.moveTo(S * 0.9, S * 0.9);
  ctx.lineTo(S * 0.95, S * 0.9);
  ctx.lineTo(S * 0.925, S * 0.94);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fill();
  // paper label with a coloured band and ruled lines
  const lx = S * 0.11;
  const ly = S * 0.47;
  const lw = S * 0.78;
  const lh = S * 0.49;
  ctx.fillStyle = "#f2ede0";
  ctx.fillRect(lx, ly, lw, lh);
  ctx.fillStyle = stripe;
  ctx.fillRect(lx, ly, lw, lh * 0.12);
  ctx.strokeStyle = "rgba(60,80,140,0.22)";
  ctx.lineWidth = S * 0.004;
  for (let i = 1; i < 5; i++) {
    const y = ly + lh * (0.12 + i * 0.17);
    ctx.beginPath();
    ctx.moveTo(lx + lw * 0.05, y);
    ctx.lineTo(lx + lw * 0.95, y);
    ctx.stroke();
  }
  // the label text, as big as fits
  ctx.fillStyle = "#1d2a6b";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let fs = S * 0.15;
  const font = (px) => `700 ${px}px "Pixelify Sans", "Arial Black", Arial, sans-serif`;
  ctx.font = font(fs);
  const mw = ctx.measureText(label).width;
  if (mw > lw * 0.9) fs *= (lw * 0.9) / mw;
  ctx.font = font(fs);
  ctx.save();
  ctx.translate(S * 0.5, ly + lh * 0.66);
  ctx.rotate(-0.025);
  ctx.fillText(label, 0, 0);
  ctx.restore();
  ctx.font = `400 ${S * 0.06}px "VT323", monospace`;
  ctx.fillStyle = "rgba(29,42,107,0.75)";
  ctx.fillText("1.44 MB", S * 0.5, ly + lh * 0.28);
  return texFrom(c);
}

/** Tiny dark print on transparent, e.g. "DEGAUSS" under a bezel button. */
export function printTexture(text, w = 256, h = 48) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(70,62,48,0.85)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(h * 0.7)}px "Pixelify Sans", Helvetica, Arial, sans-serif`;
  ctx.fillText(text, w / 2, h / 2 + 1);
  return texFrom(c);
}

/** Soft round puff for steam particles (white, alpha falls off). */
export function puffTexture(size = 64) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.4, "rgba(255,255,255,0.35)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return texFrom(c);
}

// ---------------------------------------------------------------------------
// Portraits on the back wall. Each is a canvas: matte, painting and a brass plaque.

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function matteAndPlaque(ctx, w, h, lines) {
  ctx.fillStyle = "#d9cfb8";
  ctx.fillRect(0, 0, w, h);
  const ph = h * 0.11, py = h - ph - h * 0.035, pw = w * 0.62, px = (w - pw) / 2;
  const g = ctx.createLinearGradient(0, py, 0, py + ph);
  g.addColorStop(0, "#c9a45a");
  g.addColorStop(0.5, "#e6c77e");
  g.addColorStop(1, "#9c7b3a");
  ctx.fillStyle = g;
  ctx.fillRect(px, py, pw, ph);
  ctx.fillStyle = "#3a2a10";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => {
    const big = i === 0;
    ctx.font = `${big ? 700 : 400} ${Math.round(ph * (big ? 0.3 : 0.2))}px Georgia, "Times New Roman", serif`;
    ctx.fillText(l, w / 2, py + ph * (0.3 + i * 0.27), pw * 0.92);
  });
  return { x: w * 0.08, y: w * 0.08, w: w * 0.84, h: py - w * 0.08 - h * 0.035 };
}

/** The founder: an invented man in an old oil portrait, face in shadow. visit nudges it each time. */
export function dorrPortraitTexture(visit = 0, lines = ["ANSEL DORR"]) {
  const W = 512, H = 700;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const P = matteAndPlaque(ctx, W, H, lines);
  const r = rng(9157 + visit * 7919);
  const v = Math.min(visit, 24);
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.x, P.y, P.w, P.h);
  ctx.clip();
  // umber ground
  const bg = ctx.createRadialGradient(P.x + P.w * 0.4, P.y + P.h * 0.35, 10, P.x + P.w * 0.5, P.y + P.h * 0.5, P.w);
  bg.addColorStop(0, "#4a3a28");
  bg.addColorStop(1, "#1a130c");
  ctx.fillStyle = bg;
  ctx.fillRect(P.x, P.y, P.w, P.h);
  // a door behind him, ajar; it opens a little wider each visit
  const dx = P.x + P.w * 0.7, dy = P.y + P.h * 0.12, dw = P.w * 0.24, dh = P.h * 0.62;
  ctx.fillStyle = "#2a1e13";
  ctx.fillRect(dx, dy, dw, dh);
  const gap = 3 + v * 1.4;
  ctx.fillStyle = "#e9d6a4";
  ctx.fillRect(dx + 4, dy + 4, gap, dh - 8);
  ctx.fillStyle = "#3a2a1a";
  ctx.fillRect(dx + 4 + gap, dy + 4, dw - 8 - gap, dh - 8);
  // body: dark coat, shoulders
  const cx = P.x + P.w * (0.42 + v * 0.004), sh = P.y + P.h * 0.62;
  ctx.fillStyle = "#151210";
  ctx.beginPath();
  ctx.moveTo(P.x - 10, P.y + P.h + 10);
  ctx.quadraticCurveTo(cx - P.w * 0.42, sh - 10, cx - P.w * 0.2, sh - 30);
  ctx.lineTo(cx + P.w * 0.2, sh - 30);
  ctx.quadraticCurveTo(cx + P.w * 0.42, sh - 10, P.x + P.w + 10, P.y + P.h + 10);
  ctx.closePath();
  ctx.fill();
  // collar and tie
  ctx.fillStyle = "#d8d0bf";
  ctx.beginPath();
  ctx.moveTo(cx - 26, sh - 34);
  ctx.lineTo(cx, sh + 22);
  ctx.lineTo(cx + 26, sh - 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3a1414";
  ctx.beginPath();
  ctx.moveTo(cx - 7, sh - 24);
  ctx.lineTo(cx + 7, sh - 24);
  ctx.lineTo(cx + 10, sh + 40);
  ctx.lineTo(cx, sh + 52);
  ctx.lineTo(cx - 10, sh + 40);
  ctx.closePath();
  ctx.fill();
  // head, turned a touch toward the door, in shadow but for a rim of light
  const tilt = (r() - 0.5) * 0.08 + v * 0.006;
  const hx = cx + 4 + v * 0.6, hy = sh - 96, hw = 60, hh = 78;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  ctx.fillStyle = "#151210";
  ctx.fillRect(-16, 50, 32, 40); // neck
  ctx.fillStyle = "#2a1f18";
  ctx.beginPath();
  ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f0c0a"; // hair
  ctx.beginPath();
  ctx.ellipse(-4, -hh * 0.55, hw * 1.02, hh * 0.5, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(214, 176, 120, ${0.5 + r() * 0.2})`; // rim light on the far cheek
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, hw - 2, hh - 2, 0, -0.6, 0.9);
  ctx.stroke();
  ctx.fillStyle = "rgba(214, 176, 120, 0.35)"; // ear
  ctx.beginPath();
  ctx.ellipse(hw - 2, 4, 7, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // varnish and craquelure
  ctx.fillStyle = "rgba(120, 80, 20, 0.12)";
  ctx.fillRect(P.x, P.y, P.w, P.h);
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    let x = P.x + r() * P.w, y = P.y + r() * P.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 24; y += (r() - 0.5) * 24; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
  return texFrom(c);
}

/** An empty frame: primed canvas, nothing painted on it yet. */
/** The manager's frame: no portrait yet, so a solemn old oil still life of a plain lemon hangs there. */
export function lemonStillLifeTexture(lines = ["PORTRAIT PENDING"]) {
  const W = 400, H = 540;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const P = matteAndPlaque(ctx, W, H, lines);
  const r = rng(41);
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.x, P.y, P.w, P.h);
  ctx.clip();
  // dark umber ground, a little light from the upper left
  const bg = ctx.createRadialGradient(P.x + P.w * 0.3, P.y + P.h * 0.3, 8, P.x + P.w * 0.5, P.y + P.h * 0.55, P.w * 1.05);
  bg.addColorStop(0, "#4a3a22");
  bg.addColorStop(0.55, "#241a10");
  bg.addColorStop(1, "#0d0906");
  ctx.fillStyle = bg;
  ctx.fillRect(P.x, P.y, P.w, P.h);
  // a stone ledge
  const ly = P.y + P.h * 0.66;
  const lg = ctx.createLinearGradient(0, ly, 0, P.y + P.h);
  lg.addColorStop(0, "#5c4a30");
  lg.addColorStop(0.08, "#3b2e1c");
  lg.addColorStop(1, "#16100a");
  ctx.fillStyle = lg;
  ctx.fillRect(P.x, ly, P.w, P.y + P.h - ly);
  ctx.fillStyle = "rgba(220, 190, 130, 0.18)";
  ctx.fillRect(P.x, ly, P.w, 2);
  // the lemon, lying on its side, slightly tilted
  const cx = P.x + P.w * 0.5, cy = ly - P.h * 0.085, rx = P.w * 0.2, ry = P.h * 0.12;
  // cast shadow to the lower right
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.35, ly + 6, rx * 1.15, ry * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.12);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-rx * 1.08, 0);
    ctx.bezierCurveTo(-rx * 0.95, -ry * 0.55, -rx * 0.75, -ry * 1.02, 0, -ry);
    ctx.bezierCurveTo(rx * 0.75, -ry * 1.02, rx * 0.95, -ry * 0.55, rx * 1.1, -ry * 0.05);
    ctx.lineTo(rx * 1.2, 0);
    ctx.lineTo(rx * 1.1, ry * 0.08);
    ctx.bezierCurveTo(rx * 0.95, ry * 0.6, rx * 0.7, ry * 1.0, 0, ry);
    ctx.bezierCurveTo(-rx * 0.75, ry * 1.0, -rx * 0.95, ry * 0.55, -rx * 1.08, 0);
    ctx.closePath();
  };
  shape();
  const lem = ctx.createRadialGradient(-rx * 0.4, -ry * 0.45, 2, 0, 0, rx * 1.2);
  lem.addColorStop(0, "#fff2a0");
  lem.addColorStop(0.3, "#e8c63a");
  lem.addColorStop(0.75, "#a87e14");
  lem.addColorStop(1, "#4a3306");
  ctx.fillStyle = lem;
  ctx.fill();
  // pitted peel
  ctx.save();
  shape();
  ctx.clip();
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    ctx.fillStyle = r() < 0.5 ? "rgba(255, 240, 160, 0.16)" : "rgba(90, 60, 0, 0.18)";
    ctx.fillRect(Math.cos(a) * d * rx, Math.sin(a) * d * ry, 2, 2);
  }
  ctx.fillStyle = "rgba(255, 252, 225, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-rx * 0.42, -ry * 0.5, rx * 0.16, ry * 0.12, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // the stem end
  ctx.fillStyle = "#4b5a1c";
  ctx.beginPath();
  ctx.ellipse(-rx * 1.06, 0, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // brush marks and varnish crackle
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(${r() < 0.5 ? "255, 230, 170" : "0, 0, 0"}, ${0.025 + r() * 0.04})`;
    ctx.fillRect(P.x + r() * P.w, P.y + r() * P.h, 2 + r() * 6, 1 + r() * 2);
  }
  ctx.strokeStyle = "rgba(0, 0, 0, 0.1)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    let x = P.x + r() * P.w, y = P.y + r() * P.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 22; y += (r() - 0.5) * 22; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // darker edges, like old varnish
  const vg = ctx.createRadialGradient(P.x + P.w / 2, P.y + P.h / 2, P.w * 0.3, P.x + P.w / 2, P.y + P.h / 2, P.w * 0.85);
  vg.addColorStop(0, "rgba(0, 0, 0, 0)");
  vg.addColorStop(1, "rgba(0, 0, 0, 0.55)");
  ctx.fillStyle = vg;
  ctx.fillRect(P.x, P.y, P.w, P.h);
  ctx.restore();
  return texFrom(c);
}
