// Grid raycaster (DDA) with sliding doors, a moving secret wall, textured floor and ceiling,
// distance fog and z-buffered billboard sprites. Draws into a Uint32 framebuffer.

export const EMPTY = 0, WALL = 1, DOOR = 2, PUSH = 3, EXIT = 4;

const THEMES = [
  { fog: 11, fogCol: [10, 12, 26], min: 34 },   // open plan: dim, 2am
  { fog: 12, fogCol: [8, 18, 24], min: 38 },    // meeting rooms: teal night
  { fog: 7.5, fogCol: [4, 6, 10], min: 22 },    // server room: dark
];

export function themeOf(i) { return THEMES[i] || THEMES[0]; }

// One ray. rdx/rdy need not be normalised: t is measured in units of the ray vector,
// which for a camera ray is the perpendicular distance.
export function trace(lv, px, py, rdx, rdy, out, maxT = 64) {
  const W = lv.w, H = lv.h, grid = lv.grid;
  let mx = px | 0, my = py | 0;
  if (rdx === 0) rdx = 1e-9;
  if (rdy === 0) rdy = 1e-9;
  const ddx = Math.abs(1 / rdx), ddy = Math.abs(1 / rdy);
  const sx = rdx < 0 ? -1 : 1, sy = rdy < 0 ? -1 : 1;
  let sdx = rdx < 0 ? (px - mx) * ddx : (mx + 1 - px) * ddx;
  let sdy = rdy < 0 ? (py - my) * ddy : (my + 1 - py) * ddy;
  let side = 0, t = maxT, hit = false;
  out.kind = 0; out.cell = -1; out.tex = null; out.u = 0; out.door = null;
  for (let n = 0; n < 96; n++) {
    if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; }
    if (mx < 0 || my < 0 || mx >= W || my >= H) break;
    const i = my * W + mx, g = grid[i];
    if (g === EMPTY) continue;
    const tEnter = side === 0 ? sdx - ddx : sdy - ddy;
    if (tEnter > maxT) break;
    if (g === DOOR) {
      const d = lv.doors[i];
      if (d.vert) {
        const tt = (mx + 0.5 - px) / rdx;
        if (tt < tEnter - 1e-6) continue;
        const f = py + tt * rdy - my;
        if (f < 0 || f >= 1 || f < d.open) continue;
        t = tt; side = 0; out.u = rdx < 0 ? Math.min(0.999, 1 - (f - d.open)) : f - d.open;
      } else {
        const tt = (my + 0.5 - py) / rdy;
        if (tt < tEnter - 1e-6) continue;
        const f = px + tt * rdx - mx;
        if (f < 0 || f >= 1 || f < d.open) continue;
        t = tt; side = 1; out.u = rdy > 0 ? Math.min(0.999, 1 - (f - d.open)) : f - d.open;
      }
      out.kind = DOOR; out.cell = i; out.door = d; out.tex = d.locked && !lv.hasBadge ? d.tex : (d.locked ? d.texOpen : d.tex);
      hit = true;
      break;
    }
    t = tEnter;
    let u = side === 0 ? py + t * rdy : px + t * rdx;
    u -= Math.floor(u);
    if ((side === 0 && rdx < 0) || (side === 1 && rdy > 0)) u = 1 - u;
    out.u = u; out.kind = g; out.cell = i;
    out.tex = lv.anim && lv.texB[i] ? lv.texB[i] : lv.texA[i];
    hit = true;
    break;
  }
  if (!hit) t = maxT;
  // the secret wall while it slides
  const pw = lv.pw;
  if (pw) {
    const tx1 = (pw.x - px) / rdx, tx2 = (pw.x + 1 - px) / rdx, ty1 = (pw.y - py) / rdy, ty2 = (pw.y + 1 - py) / rdy;
    const txn = Math.min(tx1, tx2), txf = Math.max(tx1, tx2), tyn = Math.min(ty1, ty2), tyf = Math.max(ty1, ty2);
    const tn = Math.max(txn, tyn), tf = Math.min(txf, tyf);
    if (tn < tf && tn > 0 && tn < t) {
      t = tn; side = txn > tyn ? 0 : 1;
      let u = side === 0 ? py + t * rdy : px + t * rdx;
      u -= Math.floor(u);
      if ((side === 0 && rdx < 0) || (side === 1 && rdy > 0)) u = 1 - u;
      out.u = u; out.kind = PUSH; out.cell = -1; out.tex = pw.tex; out.door = null; hit = true;
    }
  }
  out.t = t; out.side = side; out.hit = hit;
  return out;
}

const RAY = { t: 0, side: 0, kind: 0, cell: 0, u: 0, tex: null, door: null, hit: false };

// Render the 3D view into fb rows [0, VH). cam = { x, y, dx, dy, px, py } (dir + camera plane).
export function render(fb, W, VH, F, lv, cam, art, sprites, zbuf) {
  const th = themeOf(lv.theme);
  const fogR = th.fogCol[0], fogG = th.fogCol[1], fogB = th.fogCol[2];
  const invFog = 1 / th.fog, minS = th.min;
  const half = VH >> 1;
  const floorTex = art.floors[lv.theme].d, ceilTex = art.ceils[lv.theme].d, lampTex = art.lamps[lv.theme].d;
  const lamp = lv.lamp, LW = lv.w, LH = lv.h;
  const { x: px, y: py, dx, dy, px: plx, py: ply } = cam;

  // ---- floor and ceiling, one row pair at a time
  const rdx0 = dx - plx, rdy0 = dy - ply, rdx1 = dx + plx, rdy1 = dy + ply;
  for (let y = half; y < VH; y++) {
    const p = y - half + 0.5;
    const rowDist = (F * 0.5) / p;
    const stepX = rowDist * (rdx1 - rdx0) / W, stepY = rowDist * (rdy1 - rdy0) / W;
    let fx = px + rowDist * rdx0, fy = py + rowDist * rdy0;
    let s = (255 * (1.1 - rowDist * invFog)) | 0;
    if (s < minS) s = minS; else if (s > 255) s = 255;
    const is = 256 - s, fr = fogR * is, fg = fogG * is, fb2 = fogB * is;
    const sl = s < 200 ? s + 56 : 256, isl = 256 - sl;
    const rowF = y * W, rowC = (VH - 1 - y) * W;
    for (let x = 0; x < W; x++) {
      const cx = fx | 0, cy = fy | 0;
      const ti = (((fy - cy) * 64) & 63) * 64 + (((fx - cx) * 64) & 63);
      let c = floorTex[ti];
      fb[rowF + x] = 0xff000000 | ((((c >> 16) & 255) * s + fb2) >> 8) << 16 | ((((c >> 8) & 255) * s + fg) >> 8) << 8 | (((c & 255) * s + fr) >> 8);
      if (cx >= 0 && cy >= 0 && cx < LW && cy < LH && lamp[cy * LW + cx]) {
        c = lampTex[ti];
        fb[rowC + x] = 0xff000000 | ((((c >> 16) & 255) * sl + fogB * isl) >> 8) << 16 | ((((c >> 8) & 255) * sl + fogG * isl) >> 8) << 8 | (((c & 255) * sl + fogR * isl) >> 8);
      } else {
        c = ceilTex[ti];
        fb[rowC + x] = 0xff000000 | ((((c >> 16) & 255) * s + fb2) >> 8) << 16 | ((((c >> 8) & 255) * s + fg) >> 8) << 8 | (((c & 255) * s + fr) >> 8);
      }
      fx += stepX; fy += stepY;
    }
  }

  // ---- walls
  for (let x = 0; x < W; x++) {
    const camX = 2 * (x + 0.5) / W - 1;
    const rdx = dx + plx * camX, rdy = dy + ply * camX;
    const r = trace(lv, px, py, rdx, rdy, RAY);
    zbuf[x] = r.t;
    if (!r.hit || !r.tex) continue;
    const t = r.t;
    const lineH = F / t;
    let y0 = Math.floor(half - lineH / 2), y1 = Math.floor(half + lineH / 2);
    const texStep = 64 / lineH;
    let tp = (y0 - half + lineH / 2) * texStep;
    if (y0 < 0) { tp -= y0 * texStep; y0 = 0; }
    if (y1 > VH) y1 = VH;
    let s = 255 * (1.1 - t * invFog);
    if (r.side === 1) s *= 0.8;
    s |= 0; if (s < minS) s = minS; else if (s > 255) s = 255;
    const is = 256 - s, fr = fogR * is, fg = fogG * is, fb2 = fogB * is;
    const tex = r.tex.d;
    const tx = (r.u * 64) & 63;
    for (let y = y0; y < y1; y++) {
      const c = tex[((tp | 0) & 63) * 64 + tx];
      tp += texStep;
      fb[y * W + x] = 0xff000000 | ((((c >> 16) & 255) * s + fb2) >> 8) << 16 | ((((c >> 8) & 255) * s + fg) >> 8) << 8 | (((c & 255) * s + fr) >> 8);
    }
  }

  // ---- sprites, far to near
  const invDet = 1 / (plx * dy - dx * ply);
  for (const sp of sprites) {
    const sx = sp.x - px, sy = sp.y - py;
    sp._tx = invDet * (dy * sx - dx * sy);
    sp._ty = invDet * (-ply * sx + plx * sy);
  }
  sprites.sort((a, b) => b._ty - a._ty);
  for (const sp of sprites) {
    const ty = sp._ty;
    if (ty < 0.12) continue;
    const scrX = (W / 2) * (1 + sp._tx / ty);
    const unit = F / ty;
    let s = 255 * (1.1 - ty * invFog);
    s |= 0; if (s < minS) s = minS; else if (s > 255) s = 255;
    if (sp.bright) s = 255;
    const is = 256 - s, fr = fogR * is, fg = fogG * is, fb2 = fogB * is;
    const floorY = half + unit * 0.5;
    if (sp.col) { // particle: a solid square
      const size = Math.max(1, unit * sp.size);
      const bx = Math.round(scrX - size / 2), by = Math.round(floorY - sp.z * unit - size);
      const c = sp.col;
      const cc = 0xff000000 | ((((c >> 16) & 255) * s + fb2) >> 8) << 16 | ((((c >> 8) & 255) * s + fg) >> 8) << 8 | (((c & 255) * s + fr) >> 8);
      for (let x = Math.max(0, bx); x < Math.min(W, bx + size); x++) {
        if (zbuf[x] < ty) continue;
        for (let y = Math.max(0, by); y < Math.min(VH, by + size); y++) fb[y * W + x] = cc;
      }
      continue;
    }
    const img = sp.img, iw = img.w, ih = img.h, d = img.d;
    const size = unit * sp.scale;
    if (size < 1) continue;
    const bottom = floorY - sp.z * unit;
    const top = bottom - size;
    const left = scrX - size / 2;
    let x0 = Math.floor(left), x1 = Math.ceil(left + size);
    let y0 = Math.floor(top), y1 = Math.ceil(bottom);
    if (x1 <= 0 || x0 >= W || y1 <= 0 || y0 >= VH) continue;
    const step = iw / size;
    const flash = sp.flash;
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
      if (zbuf[x] < ty) continue;
      const u = ((x + 0.5 - left) * step) | 0;
      if (u < 0 || u >= iw) continue;
      for (let y = Math.max(0, y0); y < Math.min(VH, y1); y++) {
        const v = ((y + 0.5 - top) * step) | 0;
        if (v < 0 || v >= ih) continue;
        const c = d[v * iw + u];
        if (!c) continue;
        if (flash) { fb[y * W + x] = 0xffffffff; continue; }
        fb[y * W + x] = 0xff000000 | ((((c >> 16) & 255) * s + fb2) >> 8) << 16 | ((((c >> 8) & 255) * s + fg) >> 8) << 8 | (((c & 255) * s + fr) >> 8);
      }
    }
  }
}
