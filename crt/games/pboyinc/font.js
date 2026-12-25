// A tiny 5x7 bitmap font, drawn straight into 32-bit pixel buffers.
// Uppercase only (lowercase is folded), so text always reads as chunky pixels.

const G = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
  3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
  6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12], ',': [0, 0, 0, 0, 12, 4, 8],
  '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4], ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8], "'": [4, 4, 8, 0, 0, 0, 0], '"': [10, 10, 0, 0, 0, 0, 0],
  '-': [0, 0, 0, 31, 0, 0, 0], '+': [0, 4, 4, 31, 4, 4, 0], '/': [1, 1, 2, 4, 8, 16, 16],
  '%': [24, 25, 2, 4, 8, 19, 3], '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8],
  '&': [12, 18, 20, 8, 21, 18, 13], '#': [10, 10, 31, 10, 31, 10, 10], '>': [8, 4, 2, 1, 2, 4, 8],
  '<': [2, 4, 8, 16, 8, 4, 2], '=': [0, 0, 31, 0, 31, 0, 0], '_': [0, 0, 0, 0, 0, 0, 31],
  '*': [0, 4, 21, 14, 21, 4, 0], '@': [14, 17, 23, 21, 23, 16, 14], '$': [4, 15, 20, 14, 5, 30, 4],
  '[': [14, 8, 8, 8, 8, 8, 14], ']': [14, 2, 2, 2, 2, 2, 14],
  // arrows and symbols used by the HUD
  '^': [4, 14, 21, 4, 4, 4, 4], '~': [0, 0, 8, 21, 2, 0, 0], '|': [4, 4, 4, 4, 4, 4, 4],
};

export const GLYPH_W = 5, GLYPH_H = 7, ADV = 6;

function glyph(ch) {
  return G[ch] || G[ch.toUpperCase()] || G['?'];
}

export function textWidth(str, scale = 1) {
  const n = String(str).length;
  return n ? (n * ADV - 1) * scale : 0;
}

// buf: Uint32Array, bw/bh: buffer size. Clipped.
export function drawText(buf, bw, bh, str, x, y, color, scale = 1, shadow = 0) {
  str = String(str);
  x |= 0; y |= 0;
  if (shadow) drawText(buf, bw, bh, str, x + scale, y + scale, shadow, scale, 0);
  let cx = x;
  for (let i = 0; i < str.length; i++) {
    const rows = glyph(str[i]);
    for (let r = 0; r < 7; r++) {
      const bits = rows[r];
      if (!bits) continue;
      for (let c = 0; c < 5; c++) {
        if (!(bits & (16 >> c))) continue;
        const px = cx + c * scale, py = y + r * scale;
        for (let sy = 0; sy < scale; sy++) {
          const yy = py + sy;
          if (yy < 0 || yy >= bh) continue;
          const row = yy * bw;
          for (let sx = 0; sx < scale; sx++) {
            const xx = px + sx;
            if (xx >= 0 && xx < bw) buf[row + xx] = color;
          }
        }
      }
    }
    cx += ADV * scale;
  }
  return cx - x;
}

export function drawTextCentered(buf, bw, bh, str, cx, y, color, scale = 1, shadow = 0) {
  return drawText(buf, bw, bh, str, Math.round(cx - textWidth(str, scale) / 2), y, color, scale, shadow);
}

// Greedy word wrap by character count for a given pixel width.
export function wrap(str, maxW, scale = 1) {
  const maxChars = Math.max(1, Math.floor((maxW + scale) / (ADV * scale)));
  const words = String(str).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!w) continue;
    const t = line ? line + ' ' + w : w;
    if (t.length <= maxChars) line = t;
    else {
      if (line) lines.push(line);
      line = w.length > maxChars ? w.slice(0, maxChars) : w;
    }
  }
  if (line) lines.push(line);
  return lines;
}
