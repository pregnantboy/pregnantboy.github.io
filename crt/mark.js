// The Lemon company mark: a chunky pixel lemon with a leaf. Drawn on an 18 x 14 grid.

const GRID = (() => {
  const W = 18, H = 14, g = [];
  const inside = (i, j) => {
    const u = (i + 0.5 - 9) / 7.6, v = (j + 0.5 - 8.2) / 4.9;
    return u * u + v * v < 1 || (Math.abs(v) < 0.22 && Math.abs(u) < 1.18);
  };
  for (let j = 0; j < H; j++) {
    let row = '';
    for (let i = 0; i < W; i++) {
      if (!inside(i, j)) { row += '.'; continue; }
      const edge = !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
      const u = (i + 0.5 - 9) / 7.6, v = (j + 0.5 - 8.2) / 4.9;
      if (edge) row += 'o';
      else if ((u + 0.42) ** 2 + (v + 0.4) ** 2 < 0.07) row += 'h';
      else if (u * 0.6 + v > 0.55) row += 'd';
      else row += 'y';
    }
    g.push(row.split(''));
  }
  // the leaf, up and to the right of the top
  const leaf = [[10, 0, 'L'], [11, 0, 'L'], [9, 1, 'L'], [10, 1, 'l'], [11, 1, 'l'], [12, 1, 'L'], [9, 2, 'L'], [10, 2, 'l'], [11, 2, 'L'], [9, 3, 'L']];
  for (const [i, j, k] of leaf) g[j][i] = k;
  return g.map((r) => r.join(''));
})();

const COL = { o: '#5a4100', y: '#f2cf3a', h: '#fff5b0', d: '#c99512', l: '#5ea83f', L: '#2e6a24' };
export const MARK_W = 18, MARK_H = 14;

/** Draws the mark h px tall with its top left at x, y on a 2D canvas context. Returns its width. */
export function drawLemonMark(ctx, x, y, h) {
  const u = h / MARK_H;
  for (let j = 0; j < MARK_H; j++) {
    for (let i = 0; i < MARK_W; i++) {
      const k = GRID[j][i];
      if (k === '.') continue;
      const x0 = Math.round(x + i * u), y0 = Math.round(y + j * u);
      ctx.fillStyle = COL[k];
      ctx.fillRect(x0, y0, Math.round(x + (i + 1) * u) - x0, Math.round(y + (j + 1) * u) - y0);
    }
  }
  return Math.round(MARK_W * u);
}
export const MARK_ROWS = GRID;
