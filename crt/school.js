// The School folder on the desktop: nested folders that warn you, then a picture of a rooster.
// The rooster is original pixel art built from simple shapes at load. No text in it.

export const SCHOOL_IMAGE = {
  name: 'cock.bmp',
  kind: 'Bitmap Image',
  size: '1.19 MB',
  dims: '640 x 480',
  note: 'Rooster, 1. Stares.',
};

// Every folder holds exactly one thing. status is the folder's status bar text.
export const SCHOOL = {
  name: 'School', slug: '', status: '1 object(s)',
  kids: [{
    name: 'Homework', slug: 'homework', status: '1 object(s). 0 bytes of homework.',
    kids: [{
      name: 'DO NOT OPEN', slug: 'do-not-open', status: '1 object(s)',
      kids: [{
        name: 'TURN AWAY', slug: 'turn-away', status: '1 object(s). You opened it anyway.',
        kids: [{
          name: 'LAST WARNING', slug: 'last-warning', status: '1 object(s)',
          kids: [{
            name: 'fine', slug: 'fine', status: '1 object(s)  ' + SCHOOL_IMAGE.size,
            kids: [{ file: true, name: SCHOOL_IMAGE.name, slug: SCHOOL_IMAGE.name }],
          }],
        }],
      }],
    }],
  }],
};

/** The folder at a path of folder names (case-insensitive), or null. */
export function schoolAt(path) {
  let f = SCHOOL;
  for (const n of path || []) {
    const k = (f.kids || []).find((q) => !q.file && q.name.toLowerCase() === String(n).toLowerCase());
    if (!k) return null;
    f = k;
  }
  return f;
}

/** Folder names from route slugs, stopping at the first that doesn't fit. Second value: the image was asked for. */
export function schoolFromSlugs(slugs) {
  const path = [];
  let f = SCHOOL, image = false;
  for (const s of slugs) {
    const k = (f.kids || []).find((q) => q.slug === s);
    if (!k) break;
    if (k.file) { image = true; break; }
    path.push(k.name);
    f = k;
  }
  return { path, image };
}

export function schoolSlugs(path) {
  const out = [];
  let f = SCHOOL;
  for (const n of path || []) {
    const k = (f.kids || []).find((q) => !q.file && q.name === n);
    if (!k) break;
    out.push(k.slug);
    f = k;
  }
  return out;
}

export const IMAGE_PATH = (() => {
  const p = [];
  let f = SCHOOL;
  while (f.kids && !f.kids[0].file) { f = f.kids[0]; p.push(f.name); }
  return p;
})();

// ------------------------------------------------------------------ the rooster

export const ROOSTER_W = 56, ROOSTER_H = 64;
const PAL = {
  O: '#1a1410', // outline
  t: '#1f3328', T: '#3d6b4c', // tail, dark green and its sheen
  b: '#9c3f24', B: '#c4602f', // body chestnut, highlight
  c: '#2a221d', // dark chest
  h: '#d98a2b', H: '#f2b955', s: '#ad6420', // hackles gold, light, streak
  r: '#d12a26', R: '#f05a45', // comb and wattles, highlight
  f: '#c9402f', // face skin
  e: '#f3a51c', p: '#120c08', w: '#fff4dc', // eye, pupil, glint
  y: '#e9b832', Y: '#b88616', // beak and legs, shade
  g: '#5b8c3a', // wing bar
};

function raster() {
  const W = ROOSTER_W, H = ROOSTER_H;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const ell = (cx, cy, rx, ry, k, test) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1 && (!test || test(x, y))) g[y][x] = k;
    }
  };
  const rect = (x0, y0, w, h, k) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (y >= 0 && y < H && x >= 0 && x < W) g[y][x] = k; };
  const tri = (ax, ay, bx, by, cx, cy, k) => {
    const s = (px, py, x1, y1, x2, y2) => (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5, py = y + 0.5;
      const d1 = s(px, py, ax, ay, bx, by), d2 = s(px, py, bx, by, cx, cy), d3 = s(px, py, cx, cy, ax, ay);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) g[y][x] = k;
    }
  };
  const arc = (cx, cy, r, a0, a1, th, k) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
      let a = Math.atan2(dy, dx);
      if (d >= r - th / 2 && d <= r + th / 2 && a >= a0 && a <= a1) g[y][x] = k;
    }
  };
  // sickle tail feathers arcing up and out behind the body, both sides
  for (const side of [-1, 1]) {
    const cx = 28 + side * 6;
    for (const [r, th, k] of [[22, 4, 't'], [18, 4, 't'], [14, 4, 't'], [20, 1.4, 'T'], [16, 1.2, 'T']]) {
      if (side < 0) arc(cx, 40, r, -Math.PI * 0.95, -Math.PI * 0.55, th, k);
      else arc(cx, 40, r, -Math.PI * 0.45, -Math.PI * 0.05, th, k);
    }
  }
  // body
  ell(28, 41, 15, 13, 'b');
  ell(23, 37, 5, 5, 'B');
  // folded wings
  ell(15, 43, 6, 9, 'b'); ell(41, 43, 6, 9, 'b');
  ell(14, 41, 3, 5, 'B'); ell(42, 41, 3, 5, 'B');
  rect(11, 46, 9, 2, 'g'); rect(36, 46, 9, 2, 'g');
  // dark chest
  ell(28, 47, 8, 8, 'c');
  for (const [x, y] of [[25, 44], [29, 43], [27, 48], [31, 47], [24, 50], [29, 51]]) rect(x, y, 2, 1, 'b');
  // hackles: a gold cape over the neck and shoulders
  ell(28, 29, 10, 9, 'h');
  for (const x of [21, 24, 27, 30, 33]) rect(x, 30 + (x % 2), 1, 6, 's');
  ell(25, 27, 2.5, 3.5, 'H');
  // neck
  ell(28, 22, 5, 5, 'h');
  // head
  ell(28, 15, 6, 6, 'h');
  ell(26, 12, 1.6, 1.6, 'H');
  // red face around the eyes
  ell(25, 15.5, 2.4, 2.2, 'f'); ell(31, 15.5, 2.4, 2.2, 'f');
  // comb: five upright points on a red base
  rect(22, 8, 12, 2, 'r');
  for (const [x, cy, ry] of [[23, 6.5, 2.2], [26.5, 4.5, 3.5], [30, 4.5, 3.5], [33.2, 6.5, 2.2]]) ell(x, cy, 1.5, ry, 'r');
  rect(26, 3, 1, 2, 'R'); rect(29, 3, 1, 2, 'R');
  // eyes, looking straight out
  rect(24, 15, 2, 2, 'e'); rect(31, 15, 2, 2, 'e');
  rect(24, 15, 1, 1, 'p'); rect(32, 15, 1, 1, 'p');
  rect(25, 16, 1, 1, 'p'); rect(31, 16, 1, 1, 'p');
  // beak pointing at you
  tri(25, 17, 32, 17, 28.5, 23, 'y');
  rect(25, 17, 7, 1, 'Y');
  rect(28, 20, 1, 2, 'Y');
  // wattles
  ell(27, 24.5, 1.6, 3, 'r'); ell(30, 24.5, 1.6, 3, 'r');
  ell(26.6, 23.6, 0.6, 1.1, 'R');
  // legs and feet
  rect(23, 54, 2, 6, 'y'); rect(31, 54, 2, 6, 'y');
  rect(24, 54, 1, 6, 'Y'); rect(32, 54, 1, 6, 'Y');
  rect(20, 60, 7, 1, 'y'); rect(29, 60, 7, 1, 'y');
  rect(22, 61, 1, 1, 'y'); rect(25, 61, 2, 1, 'y'); rect(29, 61, 2, 1, 'y'); rect(33, 61, 1, 1, 'y');
  // outline everything that touches empty space
  const out = g.map((r) => r.slice());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== '.') continue;
    const n = (xx, yy) => xx >= 0 && yy >= 0 && xx < W && yy < H && g[yy][xx] !== '.';
    if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) out[y][x] = 'O';
  }
  return out.map((r) => r.join(''));
}

export const ROOSTER = raster();

/** Paints the rooster with fill(x, y, w, h, colour), scaled to cell px per grid cell. */
export function paintRooster(fill, x, y, cell) {
  for (let j = 0; j < ROOSTER_H; j++) {
    const row = ROOSTER[j];
    let i = 0;
    while (i < ROOSTER_W) {
      const k = row[i];
      let e = i + 1;
      while (e < ROOSTER_W && row[e] === k) e++;
      if (k !== '.') {
        const x0 = Math.round(x + i * cell), x1 = Math.round(x + e * cell), y0 = Math.round(y + j * cell), y1 = Math.round(y + (j + 1) * cell);
        fill(x0, y0, x1 - x0, y1 - y0, PAL[k]);
      }
      i = e;
    }
  }
}
