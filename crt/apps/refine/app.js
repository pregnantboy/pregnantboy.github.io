// Microdata Cleaning: the company's quarterly number refinement program, for the pboy desktop.
import { COMPANY } from '../../data.js';
import { LORE } from '../../lore.js';
// A field of digits. Most of them are fine. Some of them are not. Box the ones that are
// not fine and put them in a bin. Fill every bin to close the file.
// Everything is drawn in code. No assets, no libraries.

export const META = { id: 'microdata', title: 'Microdata Cleaning', route: '/apps/microdata' };
// The save key keeps its old name so progress from before the rename carries over.

const SAVE_KEY = 'pboy:refine:v1';
const COLS = 56, ROWS = 34, N = COLS * ROWS;
const CLUSTERS = 12;
const FONT = '"VT323", "Courier New", monospace';
const LOGO_FONT = '"Pixelify Sans", "VT323", monospace';

const FILES = [
  'Overflow Parking', 'Stairwell B', 'Annex Kitchenette', 'Loading Dock 2', 'Mezzanine Carpet',
  'Supply Closet East', 'Lift Lobby 4', 'Sub-Basement Hallway', 'Visitor Badges', 'Roof Access',
];
const CATS = [
  { code: 'DSM', name: 'Dismay' },
  { code: 'SMG', name: 'Smugness' },
  { code: 'YRN', name: 'Yearning' },
  { code: 'FTG', name: 'Fatigue' },
];
const MILESTONES = [
  [25, '25%. This has been noted.'],
  [50, '50%. Your supervisor has been told. They said ok.'],
  [75, '75%. Someone on another floor is quietly impressed.'],
];
const FINE = [
  'Those were fine. They were just numbers.',
  'Nothing wrong with those. They have gone back.',
  'Fine numbers. Please leave them alone.',
];

const C = {
  bg: '#02070d', field: '#030b14', digit: '#8fe6fb', dim: '#2c7d93', faint: '#123747',
  line: '#5bd0ea', hi: '#e8fcff', ink: '#02070d', sel: '#0e3b4c', selLine: '#7ff0ff',
  warn: '#ffd27a',
};

// ------------------------------------------------------------------ helpers

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const fileSeed = (idx) => (idx * 2654435761 + 977) >>> 0;
const fileName = (idx) => FILES[idx % FILES.length] + (idx >= FILES.length ? ' ' + (1 + Math.floor(idx / FILES.length)) : '');

function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!s || s.v !== 1) return null;
    return s;
  } catch (e) { return null; }
}
function writeSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } }

function genFile(idx) {
  const rng = mulberry32(fileSeed(idx));
  const digits = new Uint8Array(N), phase = new Float32Array(N), owner = new Int16Array(N).fill(-1);
  for (let i = 0; i < N; i++) { digits[i] = (rng() * 10) | 0; phase[i] = rng(); }
  const cats = [];
  for (let i = 0; i < CLUSTERS; i++) cats.push(i % 4);
  for (let i = cats.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [cats[i], cats[j]] = [cats[j], cats[i]]; }
  const clusters = [];
  let tries = 0;
  while (clusters.length < CLUSTERS && tries++ < 4000) {
    const cx = 3 + ((rng() * (COLS - 6)) | 0), cy = 3 + ((rng() * (ROWS - 6)) | 0);
    const minD = tries < 2500 ? 8 : 6;
    if (clusters.some((q) => Math.hypot((q.cx - cx) * 0.8, q.cy - cy) < minD)) continue;
    const size = 5 + ((rng() * 6) | 0);
    const cells = [cy * COLS + cx];
    owner[cells[0]] = clusters.length;
    let guard = 0;
    while (cells.length < size && guard++ < 200) {
      const from = cells[(rng() * cells.length) | 0];
      const fx = from % COLS, fy = (from / COLS) | 0;
      const r = rng();
      const [dx, dy] = r < 0.32 ? [1, 0] : r < 0.64 ? [-1, 0] : r < 0.82 ? [0, 1] : [0, -1];
      const nx = fx + dx, ny = fy + dy;
      if (nx < 1 || ny < 1 || nx >= COLS - 1 || ny >= ROWS - 1) continue;
      const ni = ny * COLS + nx;
      if (owner[ni] !== -1) continue;
      owner[ni] = clusters.length;
      cells.push(ni);
    }
    clusters.push({ id: clusters.length, cells, size: cells.length, cat: cats[clusters.length], cx, cy, ph: rng() * 6.283, refined: false });
  }
  const total = clusters.reduce((a, q) => a + q.size, 0);
  return { idx, digits, phase, owner, clusters, total, born: new Float32Array(N) };
}

// ------------------------------------------------------------------ icon

const ICON = [
  '................',
  '.##############.',
  '.#............#.',
  '.#.a.b.AAAA.c.#.',
  '.#.......AA...#.',
  '.#.c.a..AA..b.#.',
  '.#......AA....#.',
  '.#.b.c..AA.a..#.',
  '.#............#.',
  '.##############.',
  '................',
  '...###.###.###..',
  '...#.#.#.#.#.#..',
  '...###.###.###..',
  '................',
  '................',
];
export function drawIcon(ctx, x, y, size) {
  const p = size / 16;
  ctx.save();
  ctx.fillStyle = '#02070d';
  ctx.fillRect(Math.round(x + p), Math.round(y + p), Math.round(p * 14), Math.round(p * 9));
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 16; c++) {
      const ch = ICON[r][c];
      if (ch === '.') continue;
      ctx.fillStyle = ch === '#' ? '#5bd0ea' : ch === 'A' ? '#ffffff' : ch === 'a' ? '#8fe6fb' : ch === 'b' ? '#2c9ab5' : '#4fc3dd';
      ctx.fillRect(Math.round(x + c * p), Math.round(y + r * p), Math.ceil(p), Math.ceil(p));
    }
  }
  ctx.restore();
}

// the company mark: a door in a frame, four panes in four phosphor shades, a knob.
function drawLogo(ctx, x, y, h) {
  const w = Math.round(h * 0.7), b = Math.max(2, Math.round(h * 0.08));
  x = Math.round(x); y = Math.round(y); h = Math.round(h);
  ctx.fillStyle = C.line; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = C.ink; ctx.fillRect(x + b, y + b, w - b * 2, h - b);
  const m = b, iw = w - b * 2 - m * 2, ih = h - b - m * 2;
  const g = Math.max(1, Math.round(b * 0.8));
  const pw = Math.floor((iw - g) / 2), ph = Math.floor((ih - g) / 2);
  const ix = x + b + m, iy = y + b + m;
  const shades = ['#e8fcff', '#8fe6fb', '#3fb3cf', '#1f6f86'];
  ctx.fillStyle = shades[0]; ctx.fillRect(ix, iy, pw, ph);
  ctx.fillStyle = shades[1]; ctx.fillRect(ix + pw + g, iy, pw, ph);
  ctx.fillStyle = shades[2]; ctx.fillRect(ix, iy + ph + g, pw, ph);
  ctx.fillStyle = shades[3]; ctx.fillRect(ix + pw + g, iy + ph + g, pw, ph);
  const k = Math.max(2, Math.round(h * 0.09));
  ctx.fillStyle = C.ink; ctx.fillRect(ix + pw * 2 + g - k - 1, iy + ph + Math.round((g - k) / 2), k + 2, k + 2);
  ctx.fillStyle = C.warn; ctx.fillRect(ix + pw * 2 + g - k, iy + ph + Math.round((g - k) / 2) + 1, k, k);
  return w;
}

// ------------------------------------------------------------------ app

export function createApp(env = {}) {
  const sfx = (n) => { try { env.audio && env.audio.sfx && env.audio.sfx(n); } catch (e) { /* audio is optional */ } };
  const isPhone = () => { try { return !!env.phone; } catch (e) { return false; } };

  const saved = loadSave();
  const st = {
    mode: 'title', // title | work | seal | reward
    overlay: null, // null | 'menu' | 'help'
    file: null, done: 0,
    bins: [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0]), binShown: [0, 0, 0, 0, 0],
    binOpen: [0, 0, 0, 0, 0].map(() => ({ t: -1e9, until: -1e9 })),
    pctShown: 0, sel: new Uint8Array(N), selCount: 0,
    vx: 0, vy: 0, cell: 0, viewReady: false,
    cursor: null, flyers: [], toast: null, buttons: [],
    touchMode: null, // 'pan' | 'select'
    keys: new Set(), space: false, shift: false,
    t0: 0, now: 0, last: 0, lastDraw: 0, dirty: true, focused: true,
    titleT: 0, sealT: 0, rewardT: 0, milestone: 0, hoverBin: -1, fineIdx: 0,
  };
  const ptr = { down: false, mode: null, x: 0, y: 0, sx: 0, sy: 0, t0: 0, vx0: 0, vy0: 0, bx: 0, by: 0 };
  let L = null; // layout from the last draw
  let BX = 0, BY = 0; // rect origin on the canvas; setTransform calls add it back

  function startFile(idx, restore) {
    st.file = genFile(idx);
    st.bins = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0]);
    st.sel.fill(0); st.selCount = 0;
    st.flyers = [];
    st.milestone = 0;
    if (restore) {
      const set = new Set(restore.refined || []);
      const rr = mulberry32(fileSeed(idx) ^ 0x5bd1e995);
      for (const q of st.file.clusters) {
        if (!set.has(q.id)) continue;
        q.refined = true;
        for (const i of q.cells) st.file.digits[i] = (rr() * 10) | 0;
      }
      if (Array.isArray(restore.bins)) restore.bins.forEach((b, i) => { if (i < 5 && Array.isArray(b)) st.bins[i] = [0, 1, 2, 3].map((k) => +b[k] || 0); });
      st.milestone = MILESTONES.filter(([p]) => filePct() >= p).length;
      if (typeof restore.cx === 'number') { st.restoreView = { cx: restore.cx, cy: restore.cy }; }
    }
    st.binShown = [0, 1, 2, 3, 4].map((b) => binPct(b));
    st.pctShown = filePct();
    st.viewReady = false;
  }

  function persist() {
    const f = st.file;
    const cell = st.cell || 34;
    writeSave({
      v: 1, file: f.idx, done: st.done,
      refined: f.clusters.filter((q) => q.refined).map((q) => q.id),
      bins: st.bins,
      cx: L ? (st.vx + L.F.w / 2) / cell : COLS / 2, cy: L ? (st.vy + L.F.h / 2) / cell : ROWS / 2,
    });
  }

  const binCap = () => st.file.total / 5;
  const binTotal = (b) => st.bins[b][0] + st.bins[b][1] + st.bins[b][2] + st.bins[b][3];
  const binPct = (b) => Math.min(100, Math.floor((binTotal(b) / binCap()) * 100 + 1e-6));
  const catPct = (b, c) => Math.min(1, st.bins[b][c] / (binCap() / 4));
  function filePct() {
    const f = st.file;
    const got = f.clusters.reduce((a, q) => a + (q.refined ? q.size : 0), 0);
    return Math.floor((got / f.total) * 100 + 1e-6);
  }
  const allRefined = () => st.file.clusters.every((q) => q.refined);

  if (saved && typeof saved.file === 'number') { st.done = saved.done | 0; startFile(saved.file | 0, saved); }
  else startFile(0, null);

  function toast(text, warn) { st.toast = { text, t: st.now, until: st.now + 3200, warn: !!warn }; st.dirty = true; }

  // ---------------------------------------------------------------- layout

  function layout(rect) {
    const phone = isPhone();
    const u = phone ? 1.55 : 1;
    const cell = phone ? 54 : 34;
    const headH = Math.round(48 * u), binsH = Math.round(80 * u), footH = Math.round((phone ? 34 : 28) * u);
    const F = { x: 0, y: headH, w: rect.w, h: Math.max(60, rect.h - headH - binsH - footH) };
    const binsY = F.y + F.h;
    const pad = Math.round(14 * u), gap = Math.round(12 * u);
    const bw = Math.floor((rect.w - pad * 2 - gap * 4) / 5);
    const bins = [];
    for (let b = 0; b < 5; b++) {
      const x = pad + b * (bw + gap);
      bins.push({ x, y: binsY + Math.round(14 * u), w: bw, h: Math.round(30 * u), barY: binsY + Math.round(50 * u), barH: Math.round(18 * u), hit: { x, y: binsY + 4, w: bw, h: binsH - 6 } });
    }
    if (cell !== st.cell) {
      if (st.cell && st.viewReady) { const r = cell / st.cell; st.vx = (st.vx + F.w / 2) * r - F.w / 2; st.vy = (st.vy + F.h / 2) * r - F.h / 2; }
      st.cell = cell;
    }
    return { rect, phone, u, cell, headH, binsH, footH, F, bins, footY: binsY + binsH, w: rect.w, h: rect.h };
  }

  function clampView() {
    if (!L) return;
    const ww = COLS * st.cell, wh = ROWS * st.cell, m = st.cell * 1.5;
    st.vx = ww + m * 2 <= L.F.w ? (ww - L.F.w) / 2 : clamp(st.vx, -m, ww - L.F.w + m);
    st.vy = wh + m * 2 <= L.F.h ? (wh - L.F.h) / 2 : clamp(st.vy, -m, wh - L.F.h + m);
  }
  function initView() {
    if (st.viewReady || !L) return;
    const r = st.restoreView;
    const cx = r ? r.cx : COLS / 2, cy = r ? r.cy : ROWS / 2;
    st.vx = cx * st.cell - L.F.w / 2; st.vy = cy * st.cell - L.F.h / 2;
    st.restoreView = null;
    st.viewReady = true;
    clampView();
  }

  const cellAt = (x, y) => {
    if (!L) return -1;
    const wx = x - L.F.x + st.vx, wy = y - L.F.y + st.vy;
    const c = Math.floor(wx / st.cell), r = Math.floor(wy / st.cell);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return -1;
    return r * COLS + c;
  };
  const inR = (x, y, b) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;
  const inField = (x, y) => L && inR(x, y, L.F);

  // ---------------------------------------------------------------- the work

  function setSel(i, on) {
    if (i < 0) return;
    if (!!st.sel[i] === on) return;
    st.sel[i] = on ? 1 : 0;
    st.selCount += on ? 1 : -1;
  }
  function clearSel() { st.sel.fill(0); st.selCount = 0; }
  function boxCells(b) {
    const c0 = Math.max(0, Math.floor(Math.min(b.x0, b.x1) / st.cell + 0.5)), c1 = Math.min(COLS - 1, Math.floor(Math.max(b.x0, b.x1) / st.cell - 0.5));
    const r0 = Math.max(0, Math.floor(Math.min(b.y0, b.y1) / st.cell + 0.5)), r1 = Math.min(ROWS - 1, Math.floor(Math.max(b.y0, b.y1) / st.cell - 0.5));
    const out = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push(r * COLS + c);
    return out;
  }

  // drop the current selection into bin b. Returns a short result code (handy for tests).
  function drop(b) {
    if (st.mode !== 'work') return 'busy';
    if (!st.selCount) { toast('Select some numbers first. Then pick a bin.'); return 'empty'; }
    const f = st.file;
    const counts = new Map();
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (!st.sel[i]) continue;
      n++;
      const o = f.owner[i];
      if (o >= 0 && !f.clusters[o].refined) counts.set(o, (counts.get(o) || 0) + 1);
    }
    const hits = [];
    let partial = false;
    for (const [o, k] of counts) { if (k >= Math.ceil(f.clusters[o].size * 0.6)) hits.push(f.clusters[o]); else partial = true; }
    if (!hits.length) {
      if (partial) { toast('Some of that is not fine. Most of it is. Get more of the bad part.', true); sfx('hit'); return 'partial'; }
      toast(FINE[st.fineIdx++ % FINE.length]); sfx('click2'); clearSel(); return 'fine';
    }
    const want = hits.reduce((a, q) => a + q.size, 0);
    if (n > want * 2.4 + 4) { toast('That is a lot of fine numbers to throw away. Be more selective.', true); sfx('hit'); return 'sloppy'; }
    if (binTotal(b) >= binCap() - 1e-6) { toast('Bin ' + pad2(b + 1) + ' is full and has been sealed. Try another bin.', true); sfx('hit'); return 'full'; }

    // accepted
    const now = st.now;
    const bin = L.bins[b];
    const tx = bin.x + bin.w / 2, ty = bin.y + 2;
    let k = 0;
    const before = filePct();
    for (const q of hits) {
      q.refined = true;
      st.bins[b][q.cat] += q.size;
      for (const i of q.cells) {
        const c = i % COLS, r = (i / COLS) | 0;
        const sx = L.F.x + c * st.cell + st.cell / 2 - st.vx, sy = L.F.y + r * st.cell + st.cell / 2 - st.vy;
        st.flyers.push({ d: f.digits[i], sx, sy, tx: tx + (Math.random() - 0.5) * bin.w * 0.3, ty, t: now + k * 45, dur: 620 + Math.random() * 160, bin: b });
        k++;
        f.digits[i] = (Math.random() * 10) | 0;
        f.born[i] = now + 900 + Math.random() * 900;
      }
    }
    clearSel();
    const o = st.binOpen[b];
    if (now > o.until) o.t = now;
    o.until = now + k * 45 + 780 + 1900;
    sfx('pickup');
    const after = filePct();
    while (st.milestone < MILESTONES.length && after >= MILESTONES[st.milestone][0] && after < 100) {
      if (before < MILESTONES[st.milestone][0]) { toast(MILESTONES[st.milestone][1]); setTimeout0(() => sfx('secret'), 500); }
      st.milestone++;
    }
    if (allRefined()) { st.mode = 'seal'; st.sealT = now + k * 45 + 1000; }
    persist();
    return 'ok';
  }
  const pendingSfx = [];
  function setTimeout0(fn, ms) { pendingSfx.push({ at: st.now + ms, fn }); }

  function retitle() { try { env.setTitle && env.setTitle(META.title + ' - ' + fileName(st.file.idx)); } catch (e) { /* */ } }
  function nextFile() {
    st.done++;
    startFile(st.file.idx + 1, null);
    retitle();
    st.mode = 'work';
    st.overlay = null;
    persist();
    toast('New file: ' + fileName(st.file.idx) + '. It looks fine. It is not.');
  }
  function restartFile() {
    startFile(st.file.idx, null);
    st.mode = 'work';
    st.overlay = null;
    persist();
    toast('File reset. The numbers have forgotten you.');
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  // ---------------------------------------------------------------- drawing

  function txt(ctx, s, x, y, size, color, align = 'left', font = FONT) {
    ctx.font = Math.round(size) + 'px ' + font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(s, Math.round(x), Math.round(y));
  }
  function frame(ctx, x, y, w, h, color, t = 2) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, t); ctx.fillRect(x, y + h - t, w, t);
    ctx.fillRect(x, y, t, h); ctx.fillRect(x + w - t, y, t, h);
  }
  function button(ctx, label, x, y, w, h, on, act, size) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const u = L.u;
    if (on) { ctx.fillStyle = C.line; ctx.fillRect(x, y, w, h); }
    frame(ctx, x, y, w, h, C.line, Math.max(2, Math.round(u * 1.5)));
    txt(ctx, label, x + w / 2, y + h / 2 + 1, size || 18 * u, on ? C.ink : C.digit, 'center');
    st.buttons.push({ x, y, w, h, act });
  }

  function drawHeader(ctx) {
    const { u, w } = L, h = L.headH;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const pad = Math.round(12 * u);
    const lh = Math.round(h * 0.62);
    const lw = drawLogo(ctx, pad, (h - lh) / 2, lh);
    const tx = pad + lw + Math.round(8 * u);
    txt(ctx, COMPANY.name.toUpperCase(), tx, h * 0.36, 17 * u, C.hi, 'left', LOGO_FONT);
    txt(ctx, 'MICRODATA CLEANING', tx, h * 0.68, 15 * u, C.dim);
    ctx.font = Math.round(17 * u) + 'px ' + LOGO_FONT;
    const nameW = Math.max(ctx.measureText(COMPANY.name.toUpperCase()).width, (ctx.font = Math.round(15 * u) + 'px ' + FONT, ctx.measureText('MICRODATA CLEANING').width));
    // the file bar, filled to the completion percentage
    const bx = Math.round(tx + nameW + 16 * u), by = Math.round(h * 0.18), bw = Math.round(w - bx - pad), bh = Math.round(h * 0.64);
    const t = Math.max(2, Math.round(1.5 * u));
    frame(ctx, bx, by, bw, bh, C.line, t);
    const pct = st.pctShown;
    const fw = Math.round((bw - t * 4) * pct / 100);
    ctx.fillStyle = C.faint; ctx.fillRect(bx + t * 2, by + t * 2, bw - t * 4, bh - t * 4);
    ctx.fillStyle = C.line; ctx.fillRect(bx + t * 2, by + t * 2, fw, bh - t * 4);
    const label = fileName(st.file.idx);
    const pctLabel = Math.floor(pct) + '% Complete';
    const fs = (L.phone ? 22 : 24) * u * (L.phone ? 0.82 : 1);
    const draw2 = (col) => {
      txt(ctx, label, bx + 12 * u, by + bh / 2 + 1, fs, col);
      txt(ctx, pctLabel, bx + bw - 12 * u, by + bh / 2 + 1, fs, col, 'right');
    };
    ctx.save(); ctx.beginPath(); ctx.rect(bx + t * 2 + fw, by, bw, bh); ctx.clip(); draw2(C.hi); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(bx, by, t * 2 + fw, bh); ctx.clip(); draw2(C.ink); ctx.restore();
    ctx.fillStyle = C.line; ctx.fillRect(0, h - 2, w, 2);
  }

  function drawField(ctx, now) {
    const { F, cell } = L, f = st.file;
    const t = now / 1000;
    ctx.save();
    ctx.beginPath(); ctx.rect(F.x, F.y, F.w, F.h); ctx.clip();
    ctx.fillStyle = C.field; ctx.fillRect(F.x, F.y, F.w, F.h);
    const c0 = Math.max(0, Math.floor(st.vx / cell) - 1), c1 = Math.min(COLS - 1, Math.ceil((st.vx + F.w) / cell) + 1);
    const r0 = Math.max(0, Math.floor(st.vy / cell) - 1), r1 = Math.min(ROWS - 1, Math.ceil((st.vy + F.h) / cell) + 1);
    const ox = F.x - st.vx, oy = F.y - st.vy;
    // edges of the file, so the visitor knows where it ends
    ctx.fillStyle = C.faint;
    const ex0 = Math.round(ox - cell * 0.3), ey0 = Math.round(oy - cell * 0.3), ew = Math.round(COLS * cell + cell * 0.6), eh = Math.round(ROWS * cell + cell * 0.6);
    frame(ctx, ex0, ey0, ew, eh, C.faint, 2);
    const cur = st.cursor;
    const phone = L.phone;
    const lensR = cell * 3.2, fearR = cell * 6.5;
    const fs = Math.round(cell * 0.92);
    ctx.font = fs + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // in-progress box selection
    let box = null;
    if (ptr.mode === 'box') box = { x0: ptr.bx, y0: ptr.by, x1: ptr.x - F.x + st.vx, y1: ptr.y - F.y + st.vy };
    const inBox = box ? new Set(boxCells(box)) : null;
    // selected cell backgrounds first
    if (st.selCount || inBox) {
      ctx.fillStyle = C.sel;
      const s = Math.round(cell * 0.86), o = Math.round((cell - s) / 2);
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const i = r * COLS + c;
        if (st.sel[i] || (inBox && inBox.has(i))) ctx.fillRect(Math.round(ox + c * cell + o), Math.round(oy + r * cell + o), s, s);
      }
    }
    const pulse = f.clusters.map((q) => (q.refined ? 0 : (phone ? 0.16 : 0.1) + 0.34 * Math.pow(Math.max(0, Math.sin(t * 0.7 + q.ph)), 10)));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * COLS + c;
        const ph = f.phase[i];
        let x = ox + c * cell + cell / 2 + Math.cos(t * 0.6 + ph * 9) * cell * 0.03;
        let y = oy + r * cell + cell / 2 + Math.sin(t * 1.05 + ph * 6.283) * cell * 0.06;
        let s = 1, rot = 0, alpha = 1;
        let col = C.digit;
        if (cur) {
          const d = Math.hypot(cur.x - x, cur.y - y);
          if (d < lensR) { const k = 1 - d / lensR; s += 0.32 * k * k; }
        }
        const o = f.owner[i];
        if (o >= 0 && !f.clusters[o].refined) {
          let a = pulse[o];
          if (cur) { const d = Math.hypot(cur.x - x, cur.y - y); if (d < fearR) a = Math.max(a, Math.pow(1 - d / fearR, 1.3)); }
          if (a > 0) {
            const q = f.clusters[o];
            s += 1.05 * a * a + 0.12 * a * Math.sin(t * 3.1 + ph * 20);
            const jx = Math.sin(t * 31 + ph * 97) * Math.sin(t * 13.7 + q.ph), jy = Math.cos(t * 27 + ph * 71) * Math.sin(t * 11.3 + ph * 5);
            x += jx * a * cell * 0.13; y += jy * a * cell * 0.13;
            rot = Math.sin(t * 6.2 + ph * 40) * a * 0.32;
            if (a > 0.45) col = C.hi;
          }
        }
        const born = f.born[i];
        if (born && now < born) {
          alpha = clamp(1 - (born - now) / 900, 0, 1);
          if (alpha <= 0) continue;
        }
        if (st.sel[i] || (inBox && inBox.has(i))) col = '#ffffff';
        ctx.globalAlpha = alpha;
        ctx.fillStyle = col;
        if (s === 1 && rot === 0) {
          ctx.setTransform(1, 0, 0, 1, Math.round(x) + BX, Math.round(y) + BY);
        } else {
          const cs = Math.cos(rot) * s, sn = Math.sin(rot) * s;
          ctx.setTransform(cs, sn, -sn, cs, x + BX, y + BY);
        }
        ctx.fillText(String(f.digits[i]), 0, 1);
      }
    }
    ctx.setTransform(1, 0, 0, 1, BX, BY);
    ctx.globalAlpha = 1;
    if (box) {
      const x0 = Math.min(box.x0, box.x1) + ox, y0 = Math.min(box.y0, box.y1) + oy;
      const w = Math.abs(box.x1 - box.x0), h = Math.abs(box.y1 - box.y0);
      ctx.strokeStyle = C.selLine; ctx.lineWidth = Math.max(2, Math.round(L.u * 2));
      ctx.setLineDash([6 * L.u, 4 * L.u]); ctx.lineDashOffset = -now / 40;
      ctx.strokeRect(Math.round(x0) + 0.5, Math.round(y0) + 0.5, Math.round(w), Math.round(h));
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawBins(ctx, now) {
    const { u, w, bins } = L;
    const y0 = L.F.y + L.F.h;
    ctx.fillStyle = C.bg; ctx.fillRect(0, y0, w, L.binsH);
    ctx.fillStyle = C.line; ctx.fillRect(0, y0, w, 2);
    const t = Math.max(2, Math.round(1.5 * u));
    for (let b = 0; b < 5; b++) {
      const B = bins[b];
      const o = st.binOpen[b];
      const open = now < o.until ? ease((now - o.t) / 260) : Math.max(0, 1 - (now - o.until) / 260);
      const hover = st.hoverBin === b && st.selCount > 0;
      const sealed = st.binShown[b] >= 100;
      // box
      if (hover) { ctx.fillStyle = C.sel; ctx.fillRect(B.x, B.y, B.w, B.h); }
      frame(ctx, B.x, B.y, B.w, B.h, C.line, t);
      txt(ctx, pad2(b + 1), B.x + B.w / 2, B.y + B.h / 2 + 1, 26 * u, sealed ? C.dim : C.hi, 'center');
      // lid flaps hinged at the top corners
      const lidW = B.w / 2 - t;
      const ang = open * 2.1;
      ctx.fillStyle = C.line;
      ctx.save(); ctx.translate(B.x + t / 2, B.y); ctx.rotate(-ang); ctx.fillRect(0, -t, lidW, t * 1.5); ctx.restore();
      ctx.save(); ctx.translate(B.x + B.w - t / 2, B.y); ctx.rotate(ang); ctx.fillRect(-lidW, -t, lidW, t * 1.5); ctx.restore();
      // progress bar
      const pct = st.binShown[b];
      frame(ctx, B.x, B.barY, B.w, B.barH, C.dim, t);
      const fw = Math.round((B.w - t * 4) * pct / 100);
      ctx.fillStyle = C.line; ctx.fillRect(B.x + t * 2, B.barY + t * 2, fw, B.barH - t * 4);
      const pl = Math.floor(pct) + '%';
      ctx.save(); ctx.beginPath(); ctx.rect(B.x + t * 2 + fw, B.barY, B.w, B.barH); ctx.clip();
      txt(ctx, pl, B.x + B.w / 2, B.barY + B.barH / 2 + 1, 18 * u, C.digit, 'center'); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(B.x, B.barY, t * 2 + fw, B.barH); ctx.clip();
      txt(ctx, pl, B.x + B.w / 2, B.barY + B.barH / 2 + 1, 18 * u, C.ink, 'center'); ctx.restore();
    }
  }

  // the category panel that rises out of an open bin
  function drawBinPanels(ctx, now) {
    const { u, bins } = L;
    for (let b = 0; b < 5; b++) {
      const o = st.binOpen[b];
      const k = now < o.until ? ease((now - o.t - 80) / 300) : Math.max(0, 1 - (now - o.until) / 220);
      if (k <= 0) continue;
      const B = bins[b];
      const rowH = Math.round(17 * u), pad = Math.round(7 * u);
      const pw = Math.max(B.w, Math.round(150 * u)), ph = rowH * 4 + pad * 2 + Math.round(18 * u);
      let px = Math.round(B.x + B.w / 2 - pw / 2);
      px = clamp(px, 4, L.w - pw - 4);
      const full = B.y - ph - Math.round(6 * u);
      const py = Math.round(B.y - (B.y - full) * k);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, L.F.y, L.w, B.y - L.F.y); ctx.clip();
      ctx.fillStyle = C.bg; ctx.fillRect(px, py, pw, ph);
      const t = Math.max(2, Math.round(1.5 * u));
      frame(ctx, px, py, pw, ph, C.line, t);
      txt(ctx, 'BIN ' + pad2(b + 1) + '  ' + Math.floor(st.binShown[b]) + '%', px + pad, py + pad + 7 * u, 16 * u, C.hi);
      const share = Math.min(1, st.binShown[b] / Math.max(1, binPct(b) || 1));
      for (let c = 0; c < 4; c++) {
        const y = py + pad + Math.round(18 * u) + c * rowH;
        txt(ctx, CATS[c].code, px + pad, y + rowH / 2, 16 * u, C.digit);
        const bx = px + pad + Math.round(36 * u), bw = pw - pad * 2 - Math.round(36 * u);
        ctx.fillStyle = C.faint; ctx.fillRect(bx, y + 4 * u, bw, rowH - 8 * u);
        ctx.fillStyle = C.line; ctx.fillRect(bx, y + 4 * u, Math.round(bw * catPct(b, c) * share), rowH - 8 * u);
      }
      ctx.restore();
    }
  }

  function drawFlyers(ctx, now) {
    if (!st.flyers.length) return;
    const fs = Math.round(st.cell * 0.92);
    ctx.font = fs + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.hi;
    for (const q of st.flyers) {
      if (now < q.t) {
        ctx.setTransform(1.15, 0, 0, 1.15, q.sx + BX, q.sy + BY);
        ctx.fillText(String(q.d), 0, 1);
        continue;
      }
      const k = clamp((now - q.t) / q.dur, 0, 1);
      const e = k * k * (3 - 2 * k);
      const x = q.sx + (q.tx - q.sx) * e;
      const lift = Math.sin(k * Math.PI) * st.cell * 1.6;
      const y = q.sy + (q.ty - q.sy) * e - lift;
      const s = 1.15 - 0.75 * e;
      ctx.setTransform(s, 0, 0, s, x + BX, y + BY);
      ctx.fillText(String(q.d), 0, 1);
    }
    ctx.setTransform(1, 0, 0, 1, BX, BY);
  }

  function drawFooter(ctx, now) {
    const { u, w } = L, y = L.footY, h = L.footH;
    ctx.fillStyle = C.bg; ctx.fillRect(0, y, w, h);
    ctx.fillStyle = C.faint; ctx.fillRect(0, y, w, 2);
    const pad = Math.round(12 * u);
    const cx = Math.round((st.vx + L.F.w / 2) / st.cell), cy = Math.round((st.vy + L.F.h / 2) / st.cell);
    const coord = 'SECTOR ' + pad2(clamp(cx, 0, 99)) + ':' + pad2(clamp(cy, 0, 99));
    const bh = Math.round(h - 8 * u), by = y + Math.round(4 * u);
    let rx = w - pad;
    const z = L.phone ? 1.25 : 1, bfs = 16 * u * z;
    const bw = (s) => Math.round(s * u * z);
    rx -= bw(60); button(ctx, 'MENU', rx, by, bw(60), bh, st.overlay === 'menu', () => { st.overlay = st.overlay ? null : 'menu'; }, bfs);
    const mode = st.touchMode || (L.phone ? 'pan' : 'select');
    rx -= bw(8) + bw(62); button(ctx, 'SELECT', rx, by, bw(62), bh, mode === 'select', () => { st.touchMode = 'select'; }, bfs);
    rx -= bw(4) + bw(46); button(ctx, 'PAN', rx, by, bw(46), bh, mode === 'pan', () => { st.touchMode = 'pan'; }, bfs);
    if (st.selCount) { rx -= bw(8) + bw(80); button(ctx, 'CLEAR ' + st.selCount, rx, by, bw(80), bh, false, () => clearSel(), bfs); }
    const status = st.toast && now < st.toast.until ? null : (st.selCount ? st.selCount + ' selected. Pick a bin.' : coord);
    if (status) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, y, rx - pad / 2, h); ctx.clip();
      txt(ctx, status, pad, y + h / 2 + 1, 17 * u, C.dim);
      ctx.restore();
    }
  }

  function drawToast(ctx, now) {
    const T = st.toast;
    if (!T || now > T.until) return;
    const { u, F } = L;
    const fs = 20 * u;
    ctx.font = Math.round(fs) + 'px ' + FONT;
    const maxW = F.w - 40 * u;
    const words = T.text.split(' ');
    const lines = [];
    let line = '';
    for (const wd of words) { const tt = line ? line + ' ' + wd : wd; if (ctx.measureText(tt).width > maxW - 28 * u && line) { lines.push(line); line = wd; } else line = tt; }
    lines.push(line);
    const tw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 28 * u);
    const th = lines.length * fs + 16 * u;
    const k = Math.min(1, (now - T.t) / 160, (T.until - now) / 240);
    const x = Math.round(F.x + F.w / 2 - tw / 2), y = Math.round(F.y + 12 * u - (1 - k) * 8 * u);
    ctx.globalAlpha = clamp(k, 0, 1);
    ctx.fillStyle = C.bg; ctx.fillRect(x, y, Math.round(tw), Math.round(th));
    frame(ctx, x, y, tw, th, T.warn ? C.warn : C.line, Math.max(2, Math.round(1.5 * u)));
    lines.forEach((l, i) => txt(ctx, l, x + tw / 2, y + 8 * u + fs * (i + 0.5) + 1, fs, T.warn ? C.warn : C.hi, 'center'));
    ctx.globalAlpha = 1;
  }

  function panel(ctx, w, h) {
    const x = Math.round((L.w - w) / 2), y = Math.round(L.F.y + (L.F.h - h) / 2);
    ctx.fillStyle = C.bg; ctx.fillRect(x, y, w, h);
    frame(ctx, x, y, w, h, C.line, Math.max(2, Math.round(2 * L.u)));
    frame(ctx, x + 5 * L.u, y + 5 * L.u, w - 10 * L.u, h - 10 * L.u, C.faint, 2);
    return { x, y };
  }

  function drawMenu(ctx) {
    const u = L.u;
    const w = Math.round(Math.min(L.w - 30, 300 * u)), bh = Math.round(32 * u), gap = Math.round(10 * u);
    const h = Math.round(56 * u + (bh + gap) * 3);
    const p = panel(ctx, w, h);
    txt(ctx, 'MENU', p.x + w / 2, p.y + 26 * u, 22 * u, C.hi, 'center');
    const bx = p.x + 24 * u, bw = w - 48 * u;
    let y = p.y + 48 * u;
    button(ctx, 'How this works', bx, y, bw, bh, false, () => { st.overlay = 'help'; }); y += bh + gap;
    button(ctx, 'Start this file over', bx, y, bw, bh, false, () => restartFile()); y += bh + gap;
    button(ctx, 'Back to work', bx, y, bw, bh, false, () => { st.overlay = null; });
  }

  function helpLines() {
    const common = [
      'Some numbers in this file are not fine.',
      'You will know them when you see them.',
      'They will know you too.',
      '',
      'Box them. Then pick a bin.',
      'Fill all five bins to close the file.',
      '',
    ];
    if (L.phone) return common.concat(['PAN mode: drag to look around.', 'Hold, then drag: box select.', 'SELECT mode: drag to box select.', 'Tap a number to add or remove it.']);
    return common.concat(['Drag: box select. Shift adds. Click: one number.', 'Arrows or WASD, or Space + drag: pan.', '1 to 5: drop into a bin. Esc: clear.']);
  }
  function drawHelp(ctx) {
    const u = L.u;
    const lines = helpLines();
    const lh = Math.round(20 * u);
    const w = Math.round(Math.min(L.w - 24, 470 * u)), h = Math.round(lines.length * lh + 110 * u);
    const p = panel(ctx, w, Math.min(h, L.h - 10));
    txt(ctx, 'HOW THIS WORKS', p.x + w / 2, p.y + 26 * u, 22 * u, C.hi, 'center');
    lines.forEach((l, i) => txt(ctx, l, p.x + 26 * u, p.y + 54 * u + i * lh, 18 * u, i < 7 ? C.digit : C.dim));
    const bw = Math.round(150 * u), bh = Math.round(30 * u);
    button(ctx, 'Understood', p.x + (w - bw) / 2, p.y + h - bh - 16 * u, bw, bh, false, () => { st.overlay = null; });
  }

  function drawTitle(ctx, now) {
    const { u, w, h } = L;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const t = (now - st.titleT) / 1000;
    // a dim field of digits behind, slowly drifting
    ctx.save();
    ctx.globalAlpha = 0.14;
    const fs = Math.round(st.cell * 0.9);
    ctx.font = fs + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.digit;
    const f = st.file;
    for (let r = 0; r * st.cell < h + st.cell; r++) for (let c = 0; c * st.cell < w + st.cell; c++) {
      const i = (r % ROWS) * COLS + (c % COLS);
      ctx.fillText(String(f.digits[i]), c * st.cell + st.cell / 2, r * st.cell + st.cell / 2 + Math.sin(now / 950 + f.phase[i] * 6.28) * 2 * u);
    }
    ctx.restore();
    const k = ease(t / 0.8);
    const lh = Math.round(86 * u);
    const cy = h * 0.36;
    ctx.globalAlpha = k;
    const lw = Math.round(lh * 0.7);
    drawLogo(ctx, w / 2 - lw / 2, cy - lh, lh);
    txt(ctx, COMPANY.name.toUpperCase(), w / 2, cy + 26 * u, 34 * u, C.hi, 'center', LOGO_FONT);
    txt(ctx, 'MICRODATA CLEANING  v1.0', w / 2, cy + 58 * u, 24 * u, C.digit, 'center');
    txt(ctx, 'Quarterly Number Refinement', w / 2, cy + 82 * u, 19 * u, C.dim, 'center');
    const pct = filePct();
    const line = pct > 0 ? 'Resuming file: ' + fileName(st.file.idx) + ' (' + pct + '%)' : 'Today\'s file: ' + fileName(st.file.idx);
    txt(ctx, line, w / 2, cy + 122 * u, 20 * u, C.digit, 'center');
    if (st.done) txt(ctx, 'Files closed so far: ' + st.done, w / 2, cy + 146 * u, 18 * u, C.dim, 'center');
    if (((now / 600) | 0) % 2 === 0 || t < 1) txt(ctx, L.phone ? 'Tap to begin' : 'Click or press Enter to begin', w / 2, h - 40 * u, 20 * u, C.hi, 'center');
    ctx.globalAlpha = 1;
  }

  // A Moment of Gratitude: a minute of standing after every finished file. Always skippable.
  function endGratitude() {
    if (st.mode !== 'grateful') return;
    st.mode = 'reward'; st.rewardT = st.now; st.dirty = true; sfx('hymnStop'); sfx('win');
  }
  function drawGratitude(ctx, now) {
    const { u, w, h } = L;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const left = Math.max(0, LORE.gratitudeSeconds - Math.floor((now - st.gratT) / 1000));
    st.gratShown = Math.floor((now - st.gratT) / 1000);
    const cx = Math.round(w / 2);
    drawLogo(ctx, cx - Math.round(21 * u), Math.round(h * 0.12), Math.round(60 * u));
    txt(ctx, LORE.gratitudeTitle, cx, h * 0.12 + 92 * u, 26 * u, C.hi, 'center', LOGO_FONT);
    LORE.gratitudeLines.forEach((l, i) => txt(ctx, l, cx, h * 0.12 + 132 * u + i * 26 * u, (i ? 18 : 22) * u, i ? C.dim : C.digit, 'center'));
    txt(ctx, String(left), cx, h * 0.12 + 222 * u, 54 * u, C.hi, 'center', LOGO_FONT);
    const bw = Math.round(150 * u), bh = Math.round(32 * u);
    button(ctx, LORE.gratitudeSkip, cx - bw / 2, Math.min(h - bh - 14 * u, h * 0.12 + 268 * u), bw, bh, false, () => endGratitude());
  }

  function drawReward(ctx, now) {
    const { u, w, h } = L;
    const t = (now - st.rewardT) / 1000;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const p = Math.max(3, Math.round(5 * u)); // pixel size for the art
    const cx = Math.round(w / 2);
    let y = Math.round(h * 0.07);
    txt(ctx, 'FILE CLOSED', cx, y + 14 * u, 30 * u, C.hi, 'center', LOGO_FONT);
    txt(ctx, fileName(st.file.idx) + '  100%', cx, y + 44 * u, 22 * u, C.digit, 'center');
    y += Math.round(70 * u);
    // the voucher printing out of a slot, then a coffee cup with steam
    const slotW = p * 22, slotX = cx - slotW / 2;
    ctx.fillStyle = C.dim; ctx.fillRect(slotX - p, y, slotW + p * 2, p * 2);
    const vh = Math.round(p * 11 * ease((t - 0.4) / 1.6));
    if (vh > 0) {
      ctx.fillStyle = C.hi; ctx.fillRect(slotX + p, y + p * 2, slotW - p * 2, vh);
      ctx.save(); ctx.beginPath(); ctx.rect(slotX + p, y + p * 2, slotW - p * 2, vh); ctx.clip();
      txt(ctx, 'VOUCHER', cx, y + p * 2 + p * 2.6, p * 3.2, C.ink, 'center');
      txt(ctx, '1 COFFEE', cx, y + p * 2 + p * 6, p * 3.2, C.ink, 'center');
      ctx.fillStyle = C.ink; for (let i = 0; i < 9; i++) ctx.fillRect(slotX + p * 3 + i * p * 2, y + p * 2 + p * 9, p, p);
      ctx.restore();
    }
    y += p * 15;
    // cup
    const cupW = p * 12, cupX = cx - cupW / 2 - p * 2, cupY = y + p * 7;
    if (t > 1.6) {
      ctx.globalAlpha = clamp((t - 1.6) / 0.5, 0, 1);
      ctx.fillStyle = C.line;
      ctx.fillRect(cupX, cupY, cupW, p); ctx.fillRect(cupX, cupY, p, p * 8); ctx.fillRect(cupX + cupW - p, cupY, p, p * 8);
      ctx.fillRect(cupX + p, cupY + p * 8, cupW - p * 2, p);
      ctx.fillRect(cupX + cupW, cupY + p * 2, p * 3, p); ctx.fillRect(cupX + cupW + p * 2, cupY + p * 2, p, p * 4); ctx.fillRect(cupX + cupW, cupY + p * 5, p * 3, p);
      ctx.fillRect(cupX - p * 2, cupY + p * 9, cupW + p * 4, p);
      ctx.fillStyle = C.dim; ctx.fillRect(cupX + p, cupY + p, cupW - p * 2, p * 2);
      // steam: three wavy pixel columns drifting up
      ctx.fillStyle = C.digit;
      for (let s = 0; s < 3; s++) {
        for (let j = 0; j < 5; j++) {
          const ph = t * 2.2 + s * 1.7 + j * 0.9;
          const yy = cupY - p * (1 + j * 1.2) - ((t * 6 + s * 3) % 1.2) * p;
          const xx = cupX + p * 3 + s * p * 3 + Math.round(Math.sin(ph) * 1.2) * p;
          if ((j + ((t * 3) | 0) + s) % 4 !== 0) ctx.fillRect(xx, Math.round(yy), p, p);
        }
      }
      ctx.globalAlpha = 1;
    }
    y = cupY + p * 13;
    const lines = [COMPANY.name + ' thanks you.', 'A coffee voucher has been issued to your desk.', 'There is no desk.'];
    lines.forEach((l, i) => {
      const a = clamp((t - 2.2 - i * 1.1) / 0.5, 0, 1);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      txt(ctx, l, cx, y + i * 26 * u, 21 * u, i === 2 ? C.dim : C.hi, 'center');
    });
    ctx.globalAlpha = 1;
    if (t > 5.4) {
      const bw = Math.round(170 * u), bh = Math.round(34 * u);
      const by = Math.min(h - bh - 14 * u, y + 3 * 26 * u + 10 * u);
      button(ctx, 'Next file', cx - bw - 8 * u, by, bw, bh, true, () => nextFile());
      button(ctx, 'Do it again', cx + 8 * u, by, bw, bh, false, () => restartFile());
    }
  }

  function draw(ctx, rect, now) {
    st.now = now;
    L = layout(rect);
    BX = rect.x; BY = rect.y;
    initView();
    st.buttons = [];
    ctx.save();
    ctx.translate(rect.x, rect.y);
    ctx.beginPath(); ctx.rect(0, 0, rect.w, rect.h); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    if (st.mode === 'title') drawTitle(ctx, now);
    else if (st.mode === 'reward') drawReward(ctx, now);
    else if (st.mode === 'grateful') drawGratitude(ctx, now);
    else {
      drawField(ctx, now);
      drawHeader(ctx);
      drawBins(ctx, now);
      drawBinPanels(ctx, now);
      drawFlyers(ctx, now);
      drawFooter(ctx, now);
      drawToast(ctx, now);
      if (st.mode === 'work' && st.overlay === 'menu') drawMenu(ctx);
      if (st.mode === 'work' && st.overlay === 'help') drawHelp(ctx);
    }
    ctx.restore();
    // pointer coords are relative to rect, which matches our translated space
    st.dirty = false;
    st.lastDraw = now;
  }

  // ---------------------------------------------------------------- update

  function update(now) {
    const dt = st.last ? Math.min(0.05, Math.max(0, (now - st.last) / 1000)) : 0;
    st.last = now;
    st.now = now;
    let busy = false;
    for (let i = pendingSfx.length - 1; i >= 0; i--) if (now >= pendingSfx[i].at) { pendingSfx[i].fn(); pendingSfx.splice(i, 1); }
    if (st.mode === 'work' || st.mode === 'seal') {
      // keyboard panning
      let dx = 0, dy = 0;
      const K = st.keys;
      if (K.has('ArrowLeft') || K.has('KeyA')) dx -= 1;
      if (K.has('ArrowRight') || K.has('KeyD')) dx += 1;
      if (K.has('ArrowUp') || K.has('KeyW')) dy -= 1;
      if (K.has('ArrowDown') || K.has('KeyS')) dy += 1;
      if ((dx || dy) && !st.overlay && L) { const sp = st.cell * 14 * dt; st.vx += dx * sp; st.vy += dy * sp; clampView(); busy = true; }
      // long press on the field turns a pan into a box select
      if (ptr.down && ptr.mode === 'pending' && now - ptr.t0 > 380) {
        ptr.mode = 'box';
        ptr.bx = ptr.sx - L.F.x + st.vx; ptr.by = ptr.sy - L.F.y + st.vy;
        if (!st.shift) clearSel();
        sfx('click2');
      }
      // dragging a box near the edge scrolls the field
      if (ptr.down && ptr.mode === 'box' && L) {
        const e = st.cell * 0.8, F = L.F, sp = st.cell * 10 * dt;
        let ex = 0, ey = 0;
        if (ptr.x < F.x + e) ex = -1; else if (ptr.x > F.x + F.w - e) ex = 1;
        if (ptr.y < F.y + e) ey = -1; else if (ptr.y > F.y + F.h - e) ey = 1;
        if (ex || ey) { st.vx += ex * sp; st.vy += ey * sp; clampView(); }
      }
      // flyers landing
      if (st.flyers.length) {
        busy = true;
        st.flyers = st.flyers.filter((q) => now < q.t + q.dur);
      }
      // meters ease toward their real values once the digits are mostly in
      for (let b = 0; b < 5; b++) {
        const flying = st.flyers.some((q) => q.bin === b && now < q.t + q.dur * 0.7);
        let target = binPct(b);
        if (st.mode === 'seal' && now > st.sealT - 400) target = 100;
        if (flying) target = Math.min(target, st.binShown[b] + 0.0001);
        if (Math.abs(st.binShown[b] - target) > 0.05) { st.binShown[b] += (target - st.binShown[b]) * Math.min(1, dt * 5); busy = true; if (Math.abs(st.binShown[b] - target) < 0.4) st.binShown[b] = target; }
      }
      const fp = st.flyers.length ? st.pctShown : filePct();
      if (Math.abs(st.pctShown - fp) > 0.05) { st.pctShown += (fp - st.pctShown) * Math.min(1, dt * 4); busy = true; if (Math.abs(st.pctShown - fp) < 0.4) st.pctShown = fp; }
      if (st.mode === 'seal') {
        busy = true;
        if (!st.sealToast && now > st.sealT - 400) { st.sealToast = true; if ([0, 1, 2, 3, 4].some((b) => binPct(b) < 100)) toast('Remaining bin space filled with zeros from the reserve.'); }
        if (now > st.sealT + 1600) { st.mode = 'grateful'; st.gratT = now; st.sealToast = false; sfx('hymn'); }
      }
    }
    if (st.mode === 'grateful') {
      if (now - st.gratT >= LORE.gratitudeSeconds * 1000) endGratitude();
      else if (((now - st.gratT) / 1000 | 0) !== st.gratShown) busy = true;
    }
    if (st.mode === 'reward') {
      const t = (now - st.rewardT) / 1000;
      if (t < 6) busy = true;
    }
    const interval = st.focused ? 33 : 120;
    return busy || st.dirty || now - st.lastDraw >= interval;
  }

  // ---------------------------------------------------------------- input

  function hitButton(x, y) {
    for (let i = st.buttons.length - 1; i >= 0; i--) if (inR(x, y, st.buttons[i])) return st.buttons[i];
    return null;
  }

  function begin() {
    st.mode = allRefined() ? 'reward' : 'work';
    if (st.mode === 'reward') st.rewardT = st.now - 6000;
    st.dirty = true;
    sfx('click2');
    if (st.mode === 'work' && filePct() === 0 && !st.done) toast(isPhone() ? 'Find the numbers that are not fine. Tap MENU for help.' : 'Find the numbers that are not fine. Press H for help.');
  }

  function pointer(type, x, y, button = 0) {
    st.dirty = true;
    if (type === 'leave') {
      if (!isPhone()) st.cursor = null;
      st.hoverBin = -1;
      return true;
    }
    if (!L) return false;
    if (type === 'move' || type === 'down') {
      if (inField(x, y) || ptr.down) st.cursor = { x, y };
      else if (!isPhone()) st.cursor = null;
    }
    if (st.mode === 'title') { if (type === 'down') begin(); return true; }
    if (st.mode === 'reward') {
      if (type === 'down') { const b = hitButton(x, y); if (b) { sfx('click2'); b.act(); } else if ((st.now - st.rewardT) < 5400) st.rewardT = st.now - 5400; }
      return true;
    }
    if (st.mode === 'seal') return true;
    if (st.mode === 'grateful') { if (type === 'down') { const b = hitButton(x, y); if (b) { sfx('click2'); b.act(); } } return true; }
    if (st.overlay) {
      if (type === 'down') {
        const b = hitButton(x, y);
        if (b) { sfx('click2'); b.act(); } else st.overlay = null;
      }
      return true;
    }
    if (type === 'move') {
      st.hoverBin = L.bins.findIndex((B) => inR(x, y, B.hit));
      ptr.x = x; ptr.y = y;
      if (!ptr.down) return true;
      const d = Math.hypot(x - ptr.sx, y - ptr.sy);
      if (ptr.mode === 'pending' && d > (isPhone() ? 12 : 5)) {
        const mode = st.touchMode || (isPhone() ? 'pan' : 'select');
        if (mode === 'pan' || ptr.forcePan) ptr.mode = 'pan';
        else { ptr.mode = 'box'; ptr.bx = ptr.sx - L.F.x + st.vx; ptr.by = ptr.sy - L.F.y + st.vy; if (!st.shift) clearSel(); }
      }
      if (ptr.mode === 'pan') { st.vx = ptr.vx0 - (x - ptr.sx); st.vy = ptr.vy0 - (y - ptr.sy); clampView(); }
      return true;
    }
    if (type === 'down') {
      const b = hitButton(x, y);
      if (b) { sfx('click2'); b.act(); return true; }
      const bi = L.bins.findIndex((B) => inR(x, y, B.hit));
      if (bi >= 0) { drop(bi); return true; }
      if (!inField(x, y)) return true;
      Object.assign(ptr, { down: true, mode: 'pending', x, y, sx: x, sy: y, t0: st.now, vx0: st.vx, vy0: st.vy, forcePan: button === 1 || button === 2 || st.space });
      if (ptr.forcePan) ptr.mode = 'pan';
      return true;
    }
    if (type === 'up') {
      if (!ptr.down) return true;
      if (ptr.mode === 'pending') {
        const i = cellAt(ptr.sx, ptr.sy);
        if (i >= 0) { setSel(i, !st.sel[i]); sfx('click2'); }
      } else if (ptr.mode === 'box') {
        const box = { x0: ptr.bx, y0: ptr.by, x1: x - L.F.x + st.vx, y1: y - L.F.y + st.vy };
        for (const i of boxCells(box)) setSel(i, true);
        if (st.selCount) sfx('click2');
      } else if (ptr.mode === 'pan') persist();
      ptr.down = false; ptr.mode = null;
      return true;
    }
    return false;
  }

  function key(e) {
    const code = e.code || '';
    st.dirty = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight' || e.key === 'Shift') { st.shift = e.type === 'keydown'; return false; }
    if (e.type === 'keyup') {
      if (code === 'Space') { st.space = false; return true; }
      if (st.keys.delete(code)) { if (!st.keys.size) persist(); return true; }
      return false;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (st.mode === 'title') {
      if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { begin(); return true; }
      return false;
    }
    if (st.mode === 'reward') {
      if ((code === 'Enter' || code === 'Space') && st.now - st.rewardT > 5400) { nextFile(); return true; }
      if (code === 'Enter' || code === 'Space') { st.rewardT = st.now - 5400; return true; }
      return false;
    }
    if (st.mode === 'seal') return true;
    if (st.mode === 'grateful') { if (code === 'Escape' || code === 'Enter' || code === 'Space') { endGratitude(); return true; } return true; }
    if (st.overlay) {
      if (code === 'Escape' || code === 'Enter' || code === 'KeyH') { st.overlay = null; return true; }
      return true;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) { st.keys.add(code); return true; }
    if (code === 'Space') { st.space = true; return true; }
    const m = /^(Digit|Numpad)([1-5])$/.exec(code);
    if (m) { drop(+m[2] - 1); return true; }
    if (code === 'Escape') { if (st.selCount) clearSel(); else st.overlay = 'menu'; return true; }
    if (code === 'KeyH' || e.key === '?') { st.overlay = 'help'; return true; }
    return false;
  }

  retitle();

  return {
    preferredSize: { w: 576, h: 432 },
    resizable: true,
    wantsKeyboard: !isPhone(),
    draw,
    update,
    pointer,
    key,
    focus(on) {
      st.focused = !!on;
      if (!on) { st.keys.clear(); st.space = false; st.shift = false; ptr.down = false; ptr.mode = null; }
      st.dirty = true;
    },
    destroy() { if (st.mode === 'grateful') sfx('hymnStop'); try { if (st.file && st.mode !== 'title') persist(); } catch (e) { /* */ } st.flyers = []; },
    // for tests
    _debug: { st, ptr, drop, setSel, clearSel, begin, nextFile, restartFile, filePct, binPct, get L() { return L; }, COLS, ROWS },
  };
}
