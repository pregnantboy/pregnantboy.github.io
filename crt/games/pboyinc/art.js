// Every texture and sprite in the office game is painted here, in code, at load.
// Colours are packed as little-endian RGBA in a Uint32 (0xAABBGGRR). 0 = transparent.

import { drawText, textWidth } from './font.js';
import { paintProjectIcon } from '../../icons.js';

export function rgb(r, g, b) { return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0; }
export function hex(h) {
  const n = parseInt(h.replace('#', ''), 16);
  return rgb((n >> 16) & 255, (n >> 8) & 255, n & 255);
}
export function mix(c1, c2, t) {
  const r = (c1 & 255) + (((c2 & 255) - (c1 & 255)) * t);
  const g = ((c1 >> 8) & 255) + ((((c2 >> 8) & 255) - ((c1 >> 8) & 255)) * t);
  const b = ((c1 >> 16) & 255) + ((((c2 >> 16) & 255) - ((c1 >> 16) & 255)) * t);
  return rgb(r | 0, g | 0, b | 0);
}
export function shade(c, k) {
  const r = Math.min(255, (c & 255) * k), g = Math.min(255, ((c >> 8) & 255) * k), b = Math.min(255, ((c >> 16) & 255) * k);
  return rgb(r | 0, g | 0, b | 0);
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  px(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { x |= 0; y |= 0; return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
  fill(c) { this.d.fill(c); return this; }
  rect(x, y, w, h, c) {
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0), x1 = Math.min(this.w, (x + w) | 0), y1 = Math.min(this.h, (y + h) | 0);
    for (let j = y0; j < y1; j++) this.d.fill(c, j * this.w + x0, j * this.w + x1);
    return this;
  }
  frame(x, y, w, h, c) { this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c); this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c); }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const dy = (y + 0.5 - cy) / ry;
      if (dy * dy > 1) continue;
      const hw = rx * Math.sqrt(1 - dy * dy);
      this.rect(Math.round(cx - hw), y, Math.round(cx + hw) - Math.round(cx - hw), 1, c);
    }
  }
  line(x0, y0, x1, y1, c, t = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      if (t <= 1) this.px(Math.round(x), Math.round(y), c);
      else this.rect(Math.round(x - t / 2), Math.round(y - t / 2), t, t, c);
    }
  }
  text(s, x, y, c, scale = 1) { drawText(this.d, this.w, this.h, s, x, y, c, scale); }
  noise(x, y, w, h, amt, r) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const c = this.get(i, j); if (!c) continue;
      this.px(i, j, shade(c, 1 + (r() - 0.5) * amt));
    }
  }
  // Add a dark 1px outline around opaque pixels: makes sprites pop off busy walls.
  outline(c) {
    const src = this.d.slice(), w = this.w, h = this.h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[y * w + x]) continue;
      if ((x > 0 && src[y * w + x - 1]) || (x < w - 1 && src[y * w + x + 1]) || (y > 0 && src[(y - 1) * w + x]) || (y < h - 1 && src[(y + 1) * w + x])) this.d[y * w + x] = c;
    }
    return this;
  }
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const c = src.d[y * src.w + x]; if (c) this.px(dx + x, dy + y, c); }
  }
}

// ------------------------------------------------------------------ palette
export const P = {
  red: hex('#f25022'), green: hex('#7fba00'), blue: hex('#00a4ef'), yellow: hex('#ffb900'),
  black: rgb(0, 0, 0), white: rgb(255, 255, 255), ink: hex('#141018'),
  win: hex('#c0c0c0'), winHi: hex('#ffffff'), winLo: hex('#808080'), winDk: hex('#404040'),
  navy: hex('#000080'), teal: hex('#008080'),
};
const OUT = hex('#120d14');

// ------------------------------------------------------------------ walls
function officeWall(r, variant) {
  const p = new Pix(64, 64).fill(hex('#b5a888'));
  p.noise(0, 0, 64, 64, 0.08, r);
  p.rect(0, 0, 1, 64, hex('#968a6d')); p.rect(32, 0, 1, 56, hex('#a3977a'));
  p.rect(0, 4, 64, 1, hex('#c4b897'));
  p.rect(0, 55, 64, 2, hex('#e0d7bf'));
  p.rect(0, 57, 64, 7, hex('#4d3c2e')); p.rect(0, 57, 64, 1, hex('#6e5844'));
  if (variant === 1) { // a light switch and a fire plan
    p.rect(44, 28, 6, 9, hex('#e8e2d2')); p.frame(44, 28, 6, 9, hex('#8f8670')); p.rect(46, 30, 2, 4, hex('#bfb7a1'));
    p.rect(10, 14, 16, 12, hex('#f2efe6')); p.frame(9, 13, 18, 14, hex('#c0392b'));
    p.line(12, 17, 22, 17, hex('#2c3e50')); p.line(12, 17, 12, 23, hex('#2c3e50')); p.line(16, 20, 24, 20, hex('#27ae60')); p.px(21, 22, hex('#c0392b'));
  } else if (variant === 2) { // a clock stopped at 2:00
    p.ellipse(32, 22, 8, 8, hex('#3a2f28')); p.ellipse(32, 22, 7, 7, hex('#f4efe2'));
    p.line(32, 22, 32, 16, hex('#1a1a1a')); p.line(32, 22, 36, 20, hex('#1a1a1a')); p.px(32, 22, hex('#c0392b'));
  }
  return p;
}

function cubicleWall(r, variant) {
  const p = new Pix(64, 64).fill(hex('#566a86'));
  for (let y = 6; y < 58; y++) for (let x = 0; x < 64; x++) {
    const weave = ((x + y) & 1 ? 1.05 : 0.95) * ((x >> 1) % 3 === 0 ? 0.96 : 1);
    p.px(x, y, shade(hex('#566a86'), weave * (0.93 + r() * 0.14)));
  }
  p.rect(0, 0, 64, 6, hex('#a9adb5')); p.rect(0, 0, 64, 1, hex('#e3e6ea')); p.rect(0, 5, 64, 1, hex('#6c7079'));
  p.rect(0, 58, 64, 6, hex('#2f343d')); p.rect(0, 58, 64, 1, hex('#5a606b'));
  p.rect(0, 6, 1, 52, hex('#7d8796')); p.rect(63, 6, 1, 52, hex('#3e4a5c'));
  if (variant === 1) { // pinned memo + sticky note
    p.rect(10, 16, 14, 18, hex('#f3f1ea')); for (let i = 0; i < 5; i++) p.rect(12, 20 + i * 3, 9 - (i % 2) * 3, 1, hex('#9aa3ad'));
    p.px(17, 17, hex('#e74c3c')); p.rect(36, 22, 10, 10, hex('#f7dc6f')); p.rect(38, 25, 6, 1, hex('#b7950b')); p.rect(38, 28, 4, 1, hex('#b7950b'));
  } else if (variant === 2) { // photo of a dog and a calendar page
    p.rect(40, 14, 14, 11, hex('#fdfdfd')); p.rect(41, 15, 12, 8, hex('#7ec8e3')); p.ellipse(47, 21, 3, 2, hex('#c68642')); p.rect(44, 17, 2, 2, hex('#c68642'));
    p.rect(12, 26, 12, 14, hex('#ffffff')); p.rect(12, 26, 12, 4, hex('#e74c3c'));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) p.rect(13 + i * 4, 31 + j * 3, 2, 2, hex('#b0b6bd'));
  }
  return p;
}

function windowWall(r, variant) {
  const p = new Pix(64, 64).fill(hex('#8d939b'));
  // night sky
  for (let y = 3; y < 58; y++) p.rect(3, y, 58, 1, mix(hex('#070a1f'), hex('#2b2152'), (y - 3) / 55));
  for (let i = 0; i < 10; i++) p.px(4 + r() * 56, 4 + r() * 20, mix(hex('#ffffff'), hex('#8fa3ff'), r()));
  if (variant === 0) { p.ellipse(48, 12, 4, 4, hex('#f4f1d0')); p.ellipse(50, 11, 3, 3, mix(hex('#070a1f'), hex('#2b2152'), 0.15)); }
  // skyline
  let x = 3;
  while (x < 61) {
    const bw = 5 + (r() * 9 | 0), bh = 10 + (r() * 30 | 0), col = mix(hex('#0e1222'), hex('#1c2238'), r());
    const top = 58 - bh;
    p.rect(x, top, Math.min(bw, 61 - x), bh, col);
    for (let wy = top + 2; wy < 56; wy += 3) for (let wx = x + 1; wx < Math.min(x + bw - 1, 60); wx += 2) {
      if (r() < 0.28) p.px(wx, wy, r() < 0.8 ? hex('#ffd36b') : hex('#9fd8ff'));
    }
    if (bh > 30 && r() < 0.7) p.px(x + (bw >> 1), top - 1, hex('#ff3b3b'));
    x += bw + (r() < 0.3 ? 1 : 0);
  }
  // frame
  p.rect(0, 0, 64, 3, hex('#b7bcc4')); p.rect(0, 58, 64, 6, hex('#d2d5da')); p.rect(0, 58, 64, 1, hex('#f2f4f6')); p.rect(0, 63, 64, 1, hex('#7b8088'));
  p.rect(0, 0, 3, 64, hex('#a4a9b1')); p.rect(61, 0, 3, 64, hex('#7b8088'));
  p.rect(31, 0, 2, 58, hex('#9aa0a8'));
  // a faint reflection streak
  for (let i = 0; i < 18; i++) p.px(8 + i, 40 - i, shade(p.get(8 + i, 40 - i), 1.5));
  return p;
}

function glassWall(r, variant) {
  const p = new Pix(64, 64);
  for (let y = 0; y < 64; y++) p.rect(0, y, 64, 1, mix(hex('#1b4651'), hex('#2d6a73'), y / 63));
  p.noise(0, 0, 64, 64, 0.05, r);
  for (let k = 0; k < 3; k++) { const o = 6 + k * 22 + variant * 5; for (let i = 0; i < 64; i++) { const xx = o + i * 0.6, yy = 64 - i; p.px(xx, yy, shade(p.get(xx, yy), 1.35)); p.px(xx + 1, yy, shade(p.get(xx + 1, yy), 1.2)); } }
  // frosted band with dots
  p.rect(0, 26, 64, 9, hex('#7fb2b5'));
  for (let x = 2; x < 64; x += 4) p.rect(x, 29, 2, 2, hex('#a9d3d4'));
  p.rect(0, 26, 64, 1, hex('#a9d3d4')); p.rect(0, 34, 64, 1, hex('#5d9194'));
  // aluminium frame
  p.rect(0, 0, 64, 4, hex('#b9bec6')); p.rect(0, 3, 64, 1, hex('#7d838c'));
  p.rect(0, 56, 64, 8, hex('#a7adb6')); p.rect(0, 56, 64, 1, hex('#e1e4e8'));
  p.rect(0, 0, 2, 64, hex('#c9ced5')); p.rect(62, 0, 2, 64, hex('#858b94'));
  return p;
}

function whiteboardWall(r, variant) {
  const p = officeWall(r, 0);
  p.rect(5, 9, 54, 38, hex('#aeb3b9')); p.rect(6, 10, 52, 36, hex('#eef1f3'));
  p.rect(6, 10, 52, 1, hex('#ffffff'));
  const blue = hex('#2c5fbf'), red = hex('#c0392b'), green = hex('#1e8449');
  if (variant === 0) {
    p.text('MVP', 9, 13, red); p.frame(8, 12, 19, 10, red);
    p.line(28, 17, 36, 17, blue); p.line(34, 15, 36, 17, blue); p.line(34, 19, 36, 17, blue);
    p.frame(38, 12, 17, 10, blue); p.text('V2', 41, 14, blue);
    p.line(10, 42, 20, 36, green); p.line(20, 36, 28, 38, green); p.line(28, 38, 40, 28, green); p.line(40, 28, 54, 25, green);
    p.text('?', 50, 33, red);
  } else {
    p.text('Q3', 9, 13, blue); p.text('OKR', 30, 13, green);
    for (let i = 0; i < 4; i++) { p.rect(10, 25 + i * 5, 3, 3, i < 2 ? green : red); p.rect(15, 26 + i * 5, 18 - i * 3, 1, hex('#555b66')); }
    p.ellipse(46, 34, 7, 7, red); p.ellipse(46, 34, 6, 6, hex('#eef1f3')); p.line(41, 29, 51, 39, red);
  }
  p.rect(10, 46, 44, 3, hex('#8a9099')); p.rect(14, 45, 6, 1, red); p.rect(24, 45, 6, 1, blue);
  return p;
}

const POSTERS = [
  { bg: '#e67e22', lines: ['SHIP', 'IT'], fg: '#fff4e0' },
  { bg: '#6c3483', lines: ['2AM', 'CLUB'], fg: '#f9e79f' },
  { bg: '#1e8449', lines: ['LGTM'], fg: '#eafaf1', check: true },
  { bg: '#21618c', lines: ['NO', 'MTGS'], fg: '#d6eaf8' },
];
function posterWall(r, variant) {
  const p = officeWall(r, 0);
  const v = POSTERS[variant % POSTERS.length];
  p.rect(13, 7, 38, 44, hex('#2b2320')); p.rect(15, 9, 34, 40, hex(v.bg));
  p.noise(15, 9, 34, 40, 0.06, r);
  v.lines.forEach((t, i) => p.text(t, 32 - textWidth(t) / 2, 14 + i * 10, hex(v.fg)));
  if (v.check) { p.line(24, 36, 29, 41, hex(v.fg), 2); p.line(29, 41, 40, 28, hex(v.fg), 2); }
  else { p.rect(21, 40, 22, 1, hex(v.fg)); p.rect(25, 43, 14, 1, hex(v.fg)); }
  return p;
}

function rackWall(r, frame) {
  const p = new Pix(64, 64).fill(hex('#16181c'));
  p.rect(0, 0, 64, 2, hex('#3a3e46')); p.rect(0, 62, 64, 2, hex('#0c0d10'));
  p.rect(2, 0, 4, 64, hex('#4a4f58')); p.rect(58, 0, 4, 64, hex('#4a4f58'));
  for (let y = 3; y < 64; y += 4) { p.px(3, y, hex('#1d1f24')); p.px(59, y, hex('#1d1f24')); }
  const lr = rng(77);
  for (let u = 0; u < 7; u++) {
    const y = 3 + u * 8.5 | 0;
    const kind = (lr() * 3) | 0;
    p.rect(7, y, 50, 7, kind === 2 ? hex('#262a31') : hex('#2d3139'));
    p.rect(7, y, 50, 1, hex('#454a54')); p.rect(7, y + 6, 50, 1, hex('#121317'));
    if (kind === 0) for (let x = 20; x < 52; x += 2) p.rect(x, y + 2, 1, 3, hex('#14161a'));
    else if (kind === 1) for (let x = 10; x < 54; x += 5) p.rect(x, y + 2, 3, 3, hex('#1a1c21'));
    else { p.rect(24, y + 2, 26, 3, hex('#0b2a1a')); for (let x = 25; x < 49; x += 2) if (lr() < 0.6) p.px(x, y + 3, hex('#2ecc71')); }
    const leds = 2 + (lr() * 3 | 0);
    for (let i = 0; i < leds; i++) {
      const on = (lr() < 0.5) !== (frame === 1 && lr() < 0.6);
      const col = [hex('#2ecc71'), hex('#f5b041'), hex('#5dade2')][i % 3];
      p.rect(10 + i * 3, y + 3, 2, 1, on ? col : shade(col, 0.25));
    }
  }
  return p;
}

// The pboy door: four colour quadrants and a brass knob.
function exitWall(r) {
  const p = officeWall(r, 0);
  p.rect(14, 12, 36, 45, hex('#2a2a2e')); p.rect(13, 11, 38, 1, hex('#55555c'));
  const x0 = 17, y0 = 15, w = 30, h = 42, mx = x0 + 15, my = y0 + 21;
  p.rect(x0, y0, w, h, hex('#1b1b1f'));
  p.rect(x0 + 1, y0 + 1, 13, 19, P.red); p.rect(mx + 1, y0 + 1, 13, 19, P.green);
  p.rect(x0 + 1, my + 1, 13, 20, P.blue); p.rect(mx + 1, my + 1, 13, 20, P.yellow);
  for (const [qx, qy, c] of [[x0 + 1, y0 + 1, P.red], [mx + 1, y0 + 1, P.green], [x0 + 1, my + 1, P.blue], [mx + 1, my + 1, P.yellow]]) {
    p.rect(qx, qy, 13, 1, shade(c, 1.25)); p.rect(qx, qy, 1, 19, shade(c, 1.15));
  }
  p.ellipse(42, 39, 2.5, 2.5, hex('#7d5a14')); p.ellipse(42, 38.5, 1.8, 1.8, hex('#f4d03f')); p.px(41, 38, hex('#fff6c8'));
  // EXIT sign
  p.rect(19, 2, 26, 9, hex('#0b3d1c')); p.frame(19, 2, 26, 9, hex('#145a32'));
  p.text('EXIT', 21, 3, hex('#4dff88'));
  p.rect(0, 57, 64, 7, hex('#4d3c2e'));
  return p;
}

function doorTex(r, kind, unlocked) {
  const p = new Pix(64, 64);
  if (kind === 1) { // wood office door with frosted window
    p.fill(hex('#a4743f'));
    for (let x = 0; x < 64; x++) { const k = 0.9 + 0.12 * Math.sin(x * 0.9 + r() * 2) + r() * 0.05; for (let y = 0; y < 64; y++) p.px(x, y, shade(hex('#a4743f'), k + Math.sin(y * 0.15 + x) * 0.02)); }
    p.rect(20, 8, 24, 22, hex('#5e4022')); p.rect(22, 10, 20, 18, hex('#cfe0e3'));
    for (let i = 0; i < 6; i++) p.px(24 + r() * 16, 12 + r() * 14, hex('#eaf3f4'));
    p.rect(44, 34, 6, 12, hex('#c9ccd1')); p.rect(44, 34, 6, 1, hex('#f4f5f6'));
    p.rect(0, 0, 2, 64, hex('#6b4a28')); p.rect(62, 0, 2, 64, hex('#6b4a28')); p.rect(0, 0, 64, 2, hex('#6b4a28'));
    p.rect(26, 21, 12, 5, hex('#f7f7f2'));
  } else if (kind === 2) { // glass meeting room door
    for (let y = 0; y < 64; y++) p.rect(0, y, 64, 1, mix(hex('#24606a'), hex('#3a8790'), y / 63));
    for (let i = 0; i < 40; i++) { p.px(10 + i * 0.5, 60 - i, hex('#6fb3b8')); p.px(30 + i * 0.5, 60 - i, hex('#5aa2a8')); }
    p.rect(0, 0, 64, 5, hex('#b9bec6')); p.rect(0, 58, 64, 6, hex('#a7adb6')); p.rect(0, 0, 4, 64, hex('#c9ced5')); p.rect(60, 0, 4, 64, hex('#858b94'));
    p.rect(14, 22, 36, 11, hex('#e8f1f2')); p.text('MTG', 23, 24, hex('#1b4651'));
    p.rect(50, 26, 3, 16, hex('#dfe3e8'));
  } else if (kind === 3) { // steel door with hazard band
    p.fill(hex('#6f767f')); p.noise(0, 0, 64, 64, 0.08, r);
    for (let y = 4; y < 64; y += 12) p.rect(2, y, 60, 1, hex('#5a6068'));
    p.rect(0, 44, 64, 8, hex('#f1c40f')); for (let x = -8; x < 64; x += 8) for (let k = 0; k < 4; k++) p.line(x + k, 51, x + 7 + k, 44, hex('#1c1c1c'));
    p.rect(22, 10, 20, 12, hex('#2b3036')); p.rect(23, 11, 18, 10, hex('#8fb9c9')); p.line(25, 19, 31, 13, hex('#c8e2ec'));
    p.rect(0, 0, 2, 64, hex('#4d535b')); p.rect(62, 0, 2, 64, hex('#4d535b'));
  } else { // locked: staff only, badge reader
    p.fill(hex('#7b2f2f')); p.noise(0, 0, 64, 64, 0.07, r);
    p.rect(2, 2, 60, 60, hex('#8e3a3a')); p.rect(2, 2, 60, 1, hex('#b25555'));
    p.rect(12, 10, 40, 11, hex('#f4ece1')); p.text('STAFF', 18, 12, hex('#7b2f2f'));
    p.rect(42, 28, 12, 18, hex('#222428')); p.rect(44, 30, 8, 6, hex('#3a3d44'));
    p.rect(46, 40, 4, 3, unlocked ? hex('#2ecc71') : hex('#ff3b30'));
    p.rect(14, 28, 18, 22, hex('#f2f2f2')); p.rect(14, 28, 18, 6, hex('#c0392b')); p.rect(17, 37, 6, 7, hex('#7f8c8d')); p.rect(25, 38, 5, 1, hex('#7f8c8d')); p.rect(25, 41, 4, 1, hex('#7f8c8d'));
    p.rect(0, 0, 2, 64, hex('#4a1c1c')); p.rect(62, 0, 2, 64, hex('#4a1c1c'));
  }
  return p;
}

// ------------------------------------------------------------------ floors and ceilings
function carpet90s(r) {
  const p = new Pix(64, 64).fill(hex('#1b2547'));
  p.noise(0, 0, 64, 64, 0.18, r);
  const cols = [hex('#18b3a6'), hex('#d6337f'), hex('#f2c230'), hex('#7a4fd6')];
  for (let i = 0; i < 46; i++) {
    const x = r() * 64 | 0, y = r() * 64 | 0, c = cols[i % 4], k = r() * 4 | 0;
    const wrapPx = (a, b) => p.px((a + 64) % 64, (b + 64) % 64, c);
    if (k === 0) { wrapPx(x, y); wrapPx(x + 1, y); wrapPx(x + 2, y + 1); }
    else if (k === 1) { wrapPx(x, y); wrapPx(x, y + 1); wrapPx(x + 1, y + 2); }
    else if (k === 2) { wrapPx(x, y); wrapPx(x + 1, y + 1); wrapPx(x + 2, y); }
    else { wrapPx(x, y); wrapPx(x + 1, y); }
  }
  return p;
}
function carpetTiles(r) {
  const p = new Pix(64, 64);
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const base = (tx + ty) & 1 ? hex('#474d5d') : hex('#3f4554');
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const stripe = ((tx + ty) & 1 ? x : y) % 3 === 0 ? 0.9 : 1;
      p.px(tx * 32 + x, ty * 32 + y, shade(base, stripe * (0.92 + r() * 0.16)));
    }
  }
  p.rect(0, 0, 64, 1, hex('#2e3340')); p.rect(0, 32, 64, 1, hex('#2e3340')); p.rect(0, 0, 1, 64, hex('#2e3340')); p.rect(32, 0, 1, 64, hex('#2e3340'));
  return p;
}
function raisedFloor(r) {
  const p = new Pix(64, 64).fill(hex('#565b63'));
  p.noise(0, 0, 64, 64, 0.08, r);
  p.frame(0, 0, 64, 64, hex('#2c2f34')); p.rect(1, 1, 62, 1, hex('#6c727b'));
  for (let y = 18; y < 48; y += 4) for (let x = 18; x < 48; x += 4) p.rect(x, y, 2, 2, hex('#33373d'));
  return p;
}
function ceilingTile(r, dark) {
  const base = dark ? hex('#2b2d33') : hex('#b9b4a6');
  const p = new Pix(64, 64).fill(base);
  p.noise(0, 0, 64, 64, dark ? 0.1 : 0.12, r);
  for (let i = 0; i < 60; i++) p.px(r() * 64, r() * 64, shade(base, 0.82));
  p.rect(0, 0, 64, 2, dark ? hex('#191a1e') : hex('#8f8a7d')); p.rect(0, 0, 2, 64, dark ? hex('#191a1e') : hex('#8f8a7d'));
  return p;
}
function ceilingLamp(r, cool) {
  const p = new Pix(64, 64).fill(hex('#8f8a7d'));
  p.rect(4, 4, 56, 56, cool ? hex('#e2f3ff') : hex('#fff6dc'));
  for (let x = 4; x < 60; x += 7) p.rect(x, 4, 1, 56, cool ? hex('#b7d3e8') : hex('#e8dcb8'));
  for (let y = 4; y < 60; y += 7) p.rect(4, y, 56, 1, cool ? hex('#b7d3e8') : hex('#e8dcb8'));
  return p;
}

// ------------------------------------------------------------------ sprites
function spriteBug(frame) { // 0,1 walk  2 attack
  const p = new Pix(64, 64);
  const leg = hex('#1a2a22'), shell = hex('#2f9e5f'), shellDk = hex('#1f6b40'), shine = hex('#9df0bf');
  const sw = frame === 1 ? 3 : -3;
  for (let i = 0; i < 3; i++) {
    const y = 38 + i * 7, s = (i % 2 ? sw : -sw);
    p.line(14, y, 4, y + 6 + s, leg, 2); p.line(4, y + 6 + s, 2, y + 12 + s, leg, 2);
    p.line(50, y, 60, y + 6 - s, leg, 2); p.line(60, y + 6 - s, 62, y + 12 - s, leg, 2);
  }
  p.ellipse(32, 44, 21, 16, shell);
  p.ellipse(32, 48, 21, 12, shellDk);
  p.ellipse(32, 44, 20, 13, shell);
  p.rect(31, 30, 2, 29, shellDk);
  p.ellipse(22, 37, 5, 3, shine); p.ellipse(42, 37, 3, 2, shine);
  for (const [x, y] of [[20, 47], [44, 47], [25, 53], [39, 53]]) p.ellipse(x, y, 3, 2.5, hex('#123d26'));
  // head
  p.ellipse(32, 27, 13, 9, hex('#1d2c25'));
  p.line(26, 19, 17, 7 + (frame === 1 ? 1 : 0), leg, 2); p.line(38, 19, 47, 7 + (frame === 0 ? 1 : 0), leg, 2);
  p.ellipse(16, 6, 2.5, 2.5, hex('#f25022')); p.ellipse(48, 6, 2.5, 2.5, hex('#f25022'));
  p.ellipse(26, 25, 5, 5, P.white); p.ellipse(38, 25, 5, 5, P.white);
  p.rect(26, 25, 3, 3, P.ink); p.rect(36, 25, 3, 3, P.ink);
  if (frame === 2) {
    p.line(20, 19, 29, 22, P.ink, 2); p.line(44, 19, 35, 22, P.ink, 2);
    p.rect(27, 32, 3, 5, P.white); p.rect(34, 32, 3, 5, P.white); p.rect(30, 32, 4, 3, hex('#7a1020'));
  } else { p.rect(29, 32, 2, 2, P.white); p.rect(33, 32, 2, 2, P.white); }
  return p.outline(OUT);
}

function spriteCreep(frame) { // 0,1 wobble 2 attack
  const p = new Pix(64, 64);
  const body = hex('#9b4fc9'), dk = hex('#6c2c94'), hi = hex('#d7a6f2');
  const sx = frame === 0 ? 1.08 : 0.94, sy = frame === 0 ? 0.92 : 1.06;
  const cy = 40 + (frame === 0 ? 3 : -2);
  p.ellipse(32, cy, 24 * sx, 21 * sy, dk);
  p.ellipse(32, cy - 1, 23 * sx, 19 * sy, body);
  p.ellipse(20, cy - 18 * sy + 4, 9, 8, body); p.ellipse(44, cy - 18 * sy + 6, 8, 7, body);
  for (const [x, l] of [[14, 6], [27, 9], [41, 5], [50, 7]]) { p.rect(x, cy + 14 * sy, 4, l, body); p.ellipse(x + 2, cy + 14 * sy + l, 2.5, 2.5, body); }
  p.ellipse(22, cy - 10, 6, 4, hi);
  // three googly eyes
  for (const [x, y, rr, dx] of [[22, cy - 16, 6, 1], [38, cy - 18, 8, -1], [49, cy - 8, 4, 0]]) {
    p.ellipse(x, y, rr, rr, P.white); p.ellipse(x + dx * 1.5, y + rr * 0.3, rr * 0.45, rr * 0.45, P.ink);
  }
  if (frame === 2) { p.ellipse(32, cy + 4, 12, 8, hex('#2a0f3a')); p.rect(23, cy, 18, 2, P.white); p.ellipse(32, cy + 8, 6, 3, hex('#e86fb0')); }
  else { p.rect(22, cy + 3, 20, 2, hex('#2a0f3a')); p.rect(22, cy + 1, 2, 2, hex('#2a0f3a')); p.rect(40, cy + 1, 2, 2, hex('#2a0f3a')); }
  // sticky note "+1"
  p.rect(36, cy + 2, 14, 13, hex('#f7dc6f')); p.rect(36, cy + 2, 14, 2, hex('#f4c542'));
  p.text('+1', 38, cy + 6, hex('#5a4500'));
  return p.outline(OUT);
}

function spriteInvite(frame) { // 0,1 flap 2 attack
  const p = new Pix(64, 64);
  const skew = frame === 0 ? 2 : frame === 1 ? -2 : 0;
  const card = new Pix(64, 64);
  card.rect(12, 12, 40, 44, hex('#fbfbf8')); card.rect(12, 50, 40, 6, hex('#e3e3dc'));
  card.rect(12, 12, 40, 12, frame === 2 ? hex('#ff6a2b') : hex('#e2412f'));
  card.text(frame === 2 ? 'NOW' : 'MTG', 24, 15, P.white);
  card.rect(17, 5, 4, 9, hex('#5b5f66')); card.rect(43, 5, 4, 9, hex('#5b5f66')); card.rect(18, 5, 2, 3, hex('#9aa0a8')); card.rect(44, 5, 2, 3, hex('#9aa0a8'));
  // eyes and brows
  card.ellipse(25, 33, 4, 4.5, P.ink); card.ellipse(39, 33, 4, 4.5, P.ink);
  card.rect(24, 31, 2, 2, P.white); card.rect(38, 31, 2, 2, P.white);
  card.line(19, 26, 29, 29, P.ink, 2); card.line(45, 26, 35, 29, P.ink, 2);
  if (frame === 2) card.ellipse(32, 44, 4, 3, hex('#7a1020')); else card.rect(28, 44, 8, 2, P.ink);
  for (let i = 0; i < 6; i++) card.rect(15 + i * 6, 50, 4, 3, i === 3 ? hex('#e2412f') : hex('#b5b9bf'));
  for (let y = 0; y < 64; y++) {
    const off = Math.round(skew * (y - 32) / 32);
    for (let x = 0; x < 64; x++) { const c = card.d[y * 64 + x]; if (c) p.px(x + off, y, c); }
  }
  return p.outline(OUT);
}

function spriteDeadline(frame) { // 0..3 tick, 4 attack
  const p = new Pix(64, 64);
  const red = frame === 4 ? hex('#ff4a3d') : hex('#c8352b');
  p.line(22, 54, 16, 63, hex('#2b1b17'), 3); p.line(42, 54, 48, 63, hex('#2b1b17'), 3);
  p.line(20, 16, 14, 6, hex('#2b1b17'), 2); p.line(44, 16, 50, 6, hex('#2b1b17'), 2);
  p.ellipse(15, 9, 8, 6, hex('#d4ac0d')); p.ellipse(49, 9, 8, 6, hex('#d4ac0d')); p.ellipse(13, 7, 3, 2, hex('#f9e79f')); p.ellipse(47, 7, 3, 2, hex('#f9e79f'));
  p.rect(30, 4, 4, 8, hex('#7d6608'));
  p.ellipse(32, 36, 25, 24, hex('#7b1d16'));
  p.ellipse(32, 35, 24, 23, red);
  p.ellipse(32, 36, 19, 18, hex('#fdf6e3'));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; p.rect(32 + Math.cos(a) * 16 - 1, 36 + Math.sin(a) * 16 - 1, 2, 2, hex('#5d4037')); }
  // angry eyes
  p.ellipse(25, 30, 4, 5, P.ink); p.ellipse(39, 30, 4, 5, P.ink); p.rect(24, 28, 2, 2, P.white); p.rect(38, 28, 2, 2, P.white);
  p.line(19, 23, 29, 27, P.ink, 2); p.line(45, 23, 35, 27, P.ink, 2);
  // hands sweep with the frame
  const a1 = -Math.PI / 2 + frame * Math.PI / 2, a2 = -Math.PI / 2 + frame * 0.3;
  p.line(32, 40, 32 + Math.cos(a1) * 13, 40 + Math.sin(a1) * 9, hex('#c0392b'), 2);
  p.line(32, 40, 32 + Math.cos(a2) * 8, 40 + Math.sin(a2) * 6, P.ink, 2);
  p.ellipse(32, 40, 2, 2, P.ink);
  // jagged mouth
  for (let i = 0; i < 5; i++) p.line(24 + i * 4, 48 - (i % 2) * 2, 28 + i * 4, 48 - ((i + 1) % 2) * 2, P.ink, 1);
  if (frame === 4) { p.text('!', 4, 24, hex('#ffde00'), 2); p.text('!', 52, 24, hex('#ffde00'), 2); }
  return p.outline(OUT);
}

function spriteNote() {
  const p = new Pix(32, 32);
  p.rect(6, 6, 20, 20, hex('#f7dc6f')); p.rect(6, 6, 20, 3, hex('#f4c542')); p.text('+1', 10, 13, hex('#5a4500'));
  return p.outline(OUT);
}
function spriteBang() {
  const p = new Pix(32, 32);
  p.ellipse(16, 16, 11, 11, hex('#ff3b30')); p.ellipse(16, 16, 8, 8, hex('#ffde00'));
  p.rect(14, 8, 4, 11, hex('#b03a2e')); p.rect(14, 21, 4, 3, hex('#b03a2e'));
  return p.outline(OUT);
}
function spriteSplash(frame) {
  const p = new Pix(32, 32), r = rng(5 + frame);
  const n = frame ? 9 : 6, rad = frame ? 12 : 6;
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = rad * (0.4 + r() * 0.6); p.ellipse(16 + Math.cos(a) * d, 16 + Math.sin(a) * d, 2.5, 2.5, i % 3 ? hex('#6f3d1c') : hex('#c08a5a')); }
  p.ellipse(16, 16, frame ? 3 : 5, frame ? 3 : 5, hex('#8b4f24'));
  return p;
}

function spriteCoffee() {
  const p = new Pix(64, 64);
  p.line(28, 14, 26, 8, hex('#d5d8dc')); p.line(26, 8, 29, 3, hex('#d5d8dc')); p.line(36, 14, 38, 8, hex('#d5d8dc')); p.line(38, 8, 35, 2, hex('#d5d8dc'));
  for (let y = 22; y < 56; y++) { const hw = 11 - (y - 22) * 0.12; p.rect(32 - hw, y, hw * 2, 1, hex('#f4f1ea')); }
  p.rect(20, 34, 24, 10, hex('#9c6b3e')); p.rect(20, 34, 24, 1, hex('#b98552')); p.text('C', 30, 36, hex('#f4f1ea'));
  p.rect(19, 17, 26, 5, hex('#2b2b2b')); p.rect(21, 15, 22, 2, hex('#3d3d3d'));
  p.rect(36, 22, 4, 30, hex('#ffffff'));
  return p.outline(OUT);
}
function spritePot() {
  const p = new Pix(64, 64);
  p.ellipse(32, 46, 14, 12, hex('#9fd6e0')); p.ellipse(32, 49, 13, 9, hex('#5a2f12')); p.ellipse(27, 43, 3, 2, hex('#e6f7fa'));
  p.rect(23, 28, 18, 8, hex('#9fd6e0')); p.rect(22, 22, 20, 7, hex('#1e1e1e')); p.rect(28, 19, 8, 3, hex('#2e2e2e'));
  p.rect(46, 32, 4, 18, hex('#1e1e1e')); p.rect(42, 32, 6, 3, hex('#1e1e1e')); p.rect(42, 47, 6, 3, hex('#1e1e1e'));
  return p.outline(OUT);
}
function spritePillow() {
  const p = new Pix(64, 64);
  p.ellipse(32, 46, 22, 11, hex('#dfe6ee')); p.ellipse(32, 44, 21, 10, hex('#fbfcfe'));
  p.rect(12, 43, 40, 3, hex('#7fb3e0'));
  p.ellipse(22, 41, 5, 2, hex('#ffffff'));
  p.text('Z', 38, 16, hex('#7fb3e0')); p.text('Z', 46, 6, hex('#a9cdee')); p.text('Z', 28, 24, hex('#5d9cd6'), 1);
  return p.outline(OUT);
}
function spriteFloppy() {
  const p = new Pix(64, 64);
  p.rect(14, 22, 36, 36, hex('#2f5fb3')); p.rect(14, 22, 36, 2, hex('#5a8be0')); p.rect(48, 22, 2, 36, hex('#1f3f78'));
  p.rect(23, 22, 18, 12, hex('#b9c0c9')); p.rect(34, 24, 4, 8, hex('#2f5fb3'));
  p.rect(19, 40, 26, 16, hex('#f6f3ea')); for (let i = 0; i < 3; i++) p.rect(21, 44 + i * 4, 20 - i * 5, 1, hex('#9aa3ad'));
  p.rect(16, 54, 2, 2, hex('#14243f'));
  return p.outline(OUT);
}
function spriteBadge() {
  const p = new Pix(64, 64);
  p.line(20, 6, 30, 30, hex('#c0392b'), 3); p.line(44, 6, 34, 30, hex('#c0392b'), 3);
  p.rect(30, 28, 4, 5, hex('#95a5a6'));
  p.rect(20, 32, 24, 26, hex('#fbfbf8')); p.rect(20, 32, 24, 7, hex('#c0392b')); p.text('ID', 27, 33, P.white);
  p.rect(23, 42, 8, 10, hex('#7f8c8d')); p.ellipse(27, 45, 2.5, 2.5, hex('#f0c9a0')); p.rect(33, 43, 8, 1, hex('#7f8c8d')); p.rect(33, 46, 6, 1, hex('#7f8c8d')); p.rect(33, 49, 7, 1, hex('#7f8c8d'));
  return p.outline(OUT);
}
function spritePlant() {
  const p = new Pix(64, 64), r = rng(11);
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.4, l = 14 + r() * 16;
    const ex = 32 + Math.cos(a) * l, ey = 40 + Math.sin(a) * l;
    p.line(32, 40, ex, ey, hex('#1e6b34'), 1);
    p.ellipse(ex, ey, 4, 2.5, i % 2 ? hex('#2e9b4b') : hex('#3fbf60'));
    p.ellipse((32 + ex) / 2, (40 + ey) / 2, 3, 2, hex('#27864a'));
  }
  for (let y = 44; y < 63; y++) { const hw = 11 - (y - 44) * 0.2; p.rect(32 - hw, y, hw * 2, 1, hex('#b5562f')); }
  p.rect(19, 42, 26, 4, hex('#c96a3e'));
  return p.outline(OUT);
}
function spriteCooler() {
  const p = new Pix(64, 64);
  p.ellipse(32, 16, 11, 13, hex('#7cc4ee')); p.ellipse(28, 12, 3, 5, hex('#c8ecff')); p.rect(29, 26, 6, 4, hex('#5a9ccc'));
  p.rect(20, 30, 24, 33, hex('#eceef0')); p.rect(20, 30, 24, 2, hex('#ffffff')); p.rect(42, 30, 2, 33, hex('#b8bdc3'));
  p.rect(24, 38, 6, 4, hex('#3498db')); p.rect(34, 38, 6, 4, hex('#e74c3c')); p.rect(24, 50, 16, 3, hex('#9aa0a8'));
  return p.outline(OUT);
}
function spriteDesk(screenCol, icon) {
  const p = new Pix(64, 64);
  // desk
  p.rect(4, 40, 56, 5, hex('#8a6a45')); p.rect(4, 40, 56, 1, hex('#b08a5c'));
  p.rect(6, 45, 4, 18, hex('#5b4329')); p.rect(54, 45, 4, 18, hex('#5b4329')); p.rect(36, 45, 18, 14, hex('#6e5233'));
  p.rect(38, 48, 14, 1, hex('#4a3720')); p.rect(38, 53, 14, 1, hex('#4a3720'));
  if (screenCol) {
    // beige CRT with a glowing screen
    p.rect(17, 10, 30, 27, hex('#d6cfb8')); p.rect(17, 10, 30, 1, hex('#efe9d6')); p.rect(46, 10, 1, 27, hex('#9e977f'));
    p.rect(20, 12, 24, 21, hex('#101418'));
    p.rect(21, 13, 22, 19, shade(screenCol, 0.55));
    p.rect(22, 14, 20, 17, screenCol);
    for (let y = 14; y < 31; y += 2) p.rect(22, y, 20, 1, shade(screenCol, 0.82));
    // the project's own icon on the screen
    if (!paintProjectIcon(icon, (a, b, w, h, c) => p.rect(a, b, w, h, hex(c)), 24, 14, 16, true)) p.text('?', 29, 18, P.white);
    p.rect(40, 34, 3, 2, hex('#2ecc71'));
    p.rect(26, 37, 12, 3, hex('#b8b19a')); p.rect(14, 38, 20, 2, hex('#e9e4d4'));
    p.rect(46, 35, 6, 5, hex('#f4f1ea')); p.rect(52, 36, 2, 3, hex('#f4f1ea'));
  } else {
    p.rect(12, 36, 14, 4, hex('#f3f1ea')); p.rect(14, 34, 12, 2, hex('#e5e2d8'));
    p.rect(40, 33, 7, 7, hex('#ffffff')); p.rect(47, 35, 2, 3, hex('#ffffff')); p.rect(41, 34, 5, 2, hex('#6f3d1c'));
    p.rect(28, 24, 4, 16, hex('#2c2c2c')); p.ellipse(30, 22, 7, 3, hex('#f5c542'));
  }
  return p.outline(OUT);
}
function spriteMarker(col) {
  const p = new Pix(32, 32);
  for (let y = 0; y < 12; y++) p.rect(16 - (12 - y), 4 + y, (12 - y) * 2, 1, y < 2 ? shade(col, 1.3) : col);
  p.rect(14, 2, 4, 2, shade(col, 1.3));
  return p.outline(OUT);
}

// ------------------------------------------------------------------ view weapons (drawn over the 3D view)
function weaponMug(frame) { // 0 idle, 1 fire
  const p = new Pix(110, 96);
  const skin = hex('#e5b18b'), skinDk = hex('#c48a63');
  const lift = frame ? -10 : 0, tilt = frame ? 6 : 0;
  // forearm and hand from bottom right
  p.ellipse(84, 94 + lift, 22, 18, hex('#3d5a80'));
  p.ellipse(74, 80 + lift, 16, 12, skin);
  // mug body
  const mx = 34 + tilt, my = 42 + lift;
  p.rect(mx, my, 34, 40, hex('#f2f0ea')); p.rect(mx + 30, my, 4, 40, hex('#c9c6bd')); p.rect(mx, my, 3, 40, hex('#ffffff'));
  p.rect(mx - 1, my - 2, 36, 4, hex('#e0ddd4'));
  p.ellipse(mx + 17, my + 1, 15, 2.5, frame ? hex('#4a2611') : hex('#6b3a1c'));
  p.text('LGTM', mx + 6, my + 15, hex('#1e8449'));
  p.rect(mx + 5, my + 25, 24, 2, hex('#7fba00'));
  // handle
  p.rect(mx + 34, my + 8, 9, 4, hex('#e0ddd4')); p.rect(mx + 39, my + 8, 4, 20, hex('#e0ddd4')); p.rect(mx + 34, my + 24, 9, 4, hex('#e0ddd4'));
  // fingers over the handle
  for (let i = 0; i < 3; i++) { p.ellipse(mx + 43, my + 14 + i * 7, 6, 3.5, skin); p.rect(mx + 41, my + 15 + i * 7, 6, 1, skinDk); }
  p.ellipse(mx + 33, my + 30, 5, 7, skin);
  if (frame) { // a hot arc of coffee leaving the mug
    const drops = [[10, -4, 4.5], [4, -11, 4], [-3, -17, 3.5], [-11, -21, 3], [-18, -23, 2.5], [-24, -23, 2]];
    for (const [dx, dy, rr] of drops) { p.ellipse(mx + dx, my + dy, rr, rr * 0.8, hex('#6f3d1c')); p.px(mx + dx - 1, my + dy - 1, hex('#c08a5a')); }
    p.ellipse(mx + 16, my - 1, 10, 3, hex('#7b4320'));
    p.line(mx + 26, my - 6, mx + 24, my - 12, hex('#e6e9ec')); p.line(mx + 30, my - 5, mx + 31, my - 11, hex('#e6e9ec'));
  }
  return p.outline(OUT);
}
function weaponStapler(frame) {
  const p = new Pix(110, 80);
  const skin = hex('#e5b18b');
  p.ellipse(84, 80, 22, 18, hex('#3d5a80'));
  const down = frame ? 6 : 0;
  p.rect(26, 56, 62, 10, hex('#3b3f45')); p.rect(26, 56, 62, 2, hex('#6a6f78'));
  p.rect(24, 40 + down, 62, 14, hex('#c0392b')); p.rect(24, 40 + down, 62, 3, hex('#e85b4d')); p.rect(24, 50 + down, 62, 4, hex('#8e2a20'));
  p.rect(20, 44 + down, 6, 8, hex('#9aa0a8'));
  p.ellipse(72, 48 + down, 14, 10, skin); p.ellipse(60, 44 + down, 8, 6, skin);
  if (frame) { p.rect(12, 50, 6, 2, hex('#dfe6ee')); p.rect(8, 44, 2, 6, hex('#ffffff')); p.rect(14, 40, 4, 2, hex('#ffffff')); }
  return p.outline(OUT);
}

// ------------------------------------------------------------------ the HUD face (pboy)
// tier 0 fresh, 1 tired, 2 wrecked. expr: 'n','l','r','grin','ouch','dead','cool'
export function makeFace(tier, expr) {
  const p = new Pix(30, 34);
  const skin = tier === 2 ? hex('#e2b996') : hex('#efc39c'), skinDk = hex('#c9946b'), hair = hex('#17141a'), ink = P.ink;
  p.ellipse(15, 19, 11, 13, skin);
  p.rect(3, 17, 2, 6, skinDk); p.rect(25, 17, 2, 6, skinDk); // ears
  // messy hair
  p.ellipse(15, 9, 12, 7, hair); p.rect(4, 8, 22, 5, hair);
  for (const [x, y] of [[5, 4], [9, 2], [14, 1], [19, 2], [23, 4], [26, 8]]) p.rect(x, y, 3, 4, hair);
  p.rect(4, 12, 2, 5, hair); p.rect(24, 12, 2, 5, hair);
  if (expr === 'dead') {
    p.text('X', 7, 15, ink); p.text('X', 18, 15, ink);
    p.rect(11, 26, 8, 2, ink); p.text('Z', 23, 0, hex('#7fb3e0'));
    return p.outline(OUT);
  }
  const look = expr === 'l' ? -1 : expr === 'r' ? 1 : 0;
  if (expr === 'cool') {
    p.rect(5, 15, 20, 5, ink); p.rect(6, 16, 7, 3, hex('#3a3f6b')); p.rect(17, 16, 7, 3, hex('#3a3f6b')); p.px(7, 16, P.white); p.px(18, 16, P.white);
  } else if (expr === 'ouch') {
    p.line(7, 16, 12, 18, ink); p.line(7, 18, 12, 16, ink); p.line(18, 16, 23, 18, ink); p.line(18, 18, 23, 16, ink);
  } else {
    const lid = tier === 0 ? 0 : tier === 1 ? 1 : 2;
    p.rect(7, 15, 6, 4, P.white); p.rect(18, 15, 6, 4, P.white);
    p.rect(9 + look * 2, 16, 2, 3, ink); p.rect(20 + look * 2, 16, 2, 3, ink);
    if (lid) { p.rect(7, 15, 6, lid, skinDk); p.rect(18, 15, 6, lid, skinDk); }
    if (tier >= 1) { p.rect(7, 20, 6, 1, hex('#a98aa6')); p.rect(18, 20, 6, 1, hex('#a98aa6')); }
    p.rect(6, 13, 7, 1, ink); p.rect(17, 13, 7, 1, ink);
  }
  p.rect(14, 19, 2, 4, skinDk);
  if (expr === 'grin' || expr === 'cool') { p.rect(10, 25, 10, 3, ink); p.rect(11, 25, 8, 1, P.white); p.px(9, 24, ink); p.px(20, 24, ink); }
  else if (expr === 'ouch') { p.ellipse(15, 27, 3, 2.5, ink); }
  else if (tier === 2) { p.rect(11, 27, 8, 1, ink); p.px(10, 26, ink); p.px(19, 28, ink); p.rect(24, 10, 2, 4, hex('#7fd3ff')); }
  else if (tier === 1) { p.rect(11, 26, 8, 1, ink); }
  else { p.rect(11, 26, 8, 1, ink); p.px(10, 25, ink); p.px(19, 25, ink); }
  return p.outline(OUT);
}

// ------------------------------------------------------------------ build everything
export function buildArt() {
  const r = rng(4242);
  const walls = {
    '#': [officeWall(r, 0), officeWall(r, 1), officeWall(r, 0), officeWall(r, 2)],
    'C': [cubicleWall(r, 0), cubicleWall(r, 1), cubicleWall(r, 0), cubicleWall(r, 2)],
    'W': [windowWall(r, 0), windowWall(r, 1), windowWall(r, 2)],
    'G': [glassWall(r, 0), glassWall(r, 1), glassWall(r, 2)],
    'B': [whiteboardWall(r, 0), whiteboardWall(r, 1)],
    'P': [posterWall(r, 0), posterWall(r, 1), posterWall(r, 2), posterWall(r, 3)],
    'R': [rackWall(r, 0)],
    'X': [exitWall(r)],
  };
  const rackB = rackWall(r, 1);
  const doors = { 1: doorTex(r, 1), 2: doorTex(r, 2), 3: doorTex(r, 3), lock: doorTex(r, 0, false), lockOpen: doorTex(r, 0, true) };
  const floors = [carpet90s(r), carpetTiles(r), raisedFloor(r)];
  const ceils = [ceilingTile(r, false), ceilingTile(r, false), ceilingTile(r, true)];
  const lamps = [ceilingLamp(r, false), ceilingLamp(r, false), ceilingLamp(r, true)];
  const spr = {
    bug: [spriteBug(0), spriteBug(1), spriteBug(2)],
    creep: [spriteCreep(0), spriteCreep(1), spriteCreep(2)],
    invite: [spriteInvite(0), spriteInvite(1), spriteInvite(2)],
    deadline: [spriteDeadline(0), spriteDeadline(1), spriteDeadline(2), spriteDeadline(3), spriteDeadline(4)],
    note: spriteNote(), bang: spriteBang(), splash: [spriteSplash(0), spriteSplash(1)],
    coffee: spriteCoffee(), pot: spritePot(), pillow: spritePillow(), floppy: spriteFloppy(), badge: spriteBadge(),
    plant: spritePlant(), cooler: spriteCooler(), desk: spriteDesk(0, ''),
  };
  const weapons = { mug: [weaponMug(0), weaponMug(1)], stapler: [weaponStapler(0), weaponStapler(1)] };
  return { walls, rackB, doors, floors, ceils, lamps, spr, weapons, terminal: (col, icon) => spriteDesk(hex(col), icon), marker: (col) => spriteMarker(hex(col)) };
}

// ------------------------------------------------------------------ desktop icon
const ICON = [
  '................',
  '.KKKKKKKKKKKKKK.',
  '.KggggggggggggK.',
  '.KgGGggggggGGgK.',
  '.KgGGGggggGGGgK.',
  '.KgGGGKKKKGGGgK.',
  '.KgGGGKrgKGGGgK.',
  '.KgGGGKrgKGGGgK.',
  '.KgGGGKbyKGGGgK.',
  '.KgGGGKbyKGGGgK.',
  '.KgGGGKbyKGGGgK.',
  '.KgGGccccccGGgK.',
  '.KgGccccccccGgK.',
  '.KgccccccccccgK.',
  '.KKKKKKKKKKKKKK.',
  '................',
];
const ICOL = { K: '#141018', g: '#4a4f5c', G: '#8d93a0', r: '#f25022', b: '#00a4ef', y: '#ffb900', c: '#1b2547' };
ICOL.g = '#9c8f70'; ICOL.G = '#d2c6a6';
export function drawIcon(ctx, x, y, size) {
  const k = size / 16;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    let ch = ICON[j][i];
    if (ch === '.') continue;
    // the door's right column alternates green / yellow quadrants
    if (ch === 'g' && i === 8 && j >= 6 && j <= 7) ch = 'q';
    ctx.fillStyle = ch === 'q' ? '#7fba00' : ICOL[ch];
    ctx.fillRect(Math.floor(x + i * k), Math.floor(y + j * k), Math.ceil(k), Math.ceil(k));
  }
  // carpet confetti
  ctx.fillStyle = '#d6337f'; ctx.fillRect(Math.floor(x + 5 * k), Math.floor(y + 12 * k), Math.ceil(k), Math.ceil(k));
  ctx.fillStyle = '#18b3a6'; ctx.fillRect(Math.floor(x + 10 * k), Math.floor(y + 13 * k), Math.ceil(k), Math.ceil(k));
}
