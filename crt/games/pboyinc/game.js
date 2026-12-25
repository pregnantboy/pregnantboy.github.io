// Escape from the company: a tiny first-person maze game for the pboy desktop.
// It's 2am at company HQ. Get past the Bugs, Scope Creeps and Meeting Invites,
// find the project terminals, and leave through the pboy door on each floor.
// Everything (maps, textures, sprites, font) is made in code. No assets, no libraries.

import { buildArt, makeFace, rgb, hex, shade, P, drawIcon as paintIcon } from './art.js';
import { drawText, drawTextCentered, textWidth, wrap } from './font.js';
import { FLOORS } from './maps.js';
import { COMPANY } from '../../data.js';
import { render, trace, EMPTY, WALL, DOOR, PUSH, EXIT } from './engine.js';

export const META = { id: 'pboyinc', title: 'Escape from ' + COMPANY.name, route: '/games/pboyinc' };
export function drawIcon(ctx, x, y, size) { paintIcon(ctx, x, y, size); }

const VH = 192, HUD_H = 48, FBH = VH + HUD_H, F = VH * 1.25;
const SAVE_KEY = 'pboyinc:v1';

const ENEMY = {
  bug: { hp: 1, speed: 2.3, scale: 0.42, z: 0, r: 0.22, reach: 0.8, dmg: 5, rate: 0.75, sight: 9, score: 100, keep: 0.6, name: 'BUG' },
  creep: { hp: 3, speed: 0.95, scale: 0.72, z: 0, r: 0.3, reach: 0.9, dmg: 6, rate: 0.9, ranged: { dmg: 7, rate: 2.4, speed: 4.5, img: 'note' }, sight: 10, score: 200, keep: 0.75, name: 'SCOPE CREEP' },
  invite: { hp: 2, speed: 1.75, scale: 0.5, z: 0.3, r: 0.25, reach: 0.8, dmg: 7, rate: 1.0, sight: 10, score: 150, keep: 0.55, name: 'MEETING INVITE', fly: true },
  deadline: { hp: 18, speed: 0.7, scale: 1.4, z: 0, r: 0.42, reach: 1.1, dmg: 10, rate: 1.1, ranged: { dmg: 7, rate: 1.8, speed: 4.2, img: 'bang', spread: 3 }, sight: 13, score: 5000, keep: 1.8, name: 'THE DEADLINE', boss: true },
};
const ENEMY_CH = { b: 'bug', s: 'creep', m: 'invite', O: 'deadline' };
const PICKUP_CH = { c: 'coffee', j: 'pot', z: 'pillow', f: 'floppy', k: 'badge' };
const PROP_CH = { t: 'plant', w: 'cooler', q: 'desk' };
const START_CH = { '^': -Math.PI / 2, '>': 0, 'v': Math.PI / 2, '<': Math.PI };

let ART = null;
function art() { return ART || (ART = buildArt()); }

function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); return { found: Array.isArray(s.found) ? s.found : [], beaten: !!s.beaten, best: s.best | 0 }; }
  catch (e) { return { found: [], beaten: false, best: 0 }; }
}
function writeSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

const C = {
  bg: rgb(0, 0, 0), panel: P.win, hi: P.winHi, lo: P.winLo, dk: P.winDk, lcd: hex('#0b0f0b'),
  label: hex('#9aa39a'), green: hex('#7dff8a'), amber: hex('#ffc145'), red: hex('#ff5a4a'), cyan: hex('#6fe3ff'),
  white: P.white, ink: P.ink, navy: P.navy, title: hex('#ffd23f'), dim: hex('#c9c9d6'), sel: hex('#000080'),
};

export function createGame(env = {}) {
  const A = art();
  const sfx = (n) => { try { env.audio && env.audio.sfx && env.audio.sfx(n); } catch (e) { /* audio is optional */ } };
  const phone = !!env.phone;
  const PROJ = new Map(((env.data && env.data.PROJECTS) || []).map((p) => [p.id, p]));
  const save = loadSave();

  // ---- framebuffer
  let W = 320, canvas = null, octx = null, img = null, fb = null, zbuf = null;
  function ensureFb(rect) {
    let w = Math.round(FBH * rect.w / Math.max(1, rect.h));
    w = Math.max(256, Math.min(400, w)) & ~1;
    if (fb && w === W) return;
    W = w;
    if (!canvas) canvas = makeCanvas(W, FBH);
    canvas.width = W; canvas.height = FBH;
    octx = canvas.getContext('2d');
    img = octx.createImageData(W, FBH);
    fb = new Uint32Array(img.data.buffer);
    zbuf = new Float32Array(W);
  }

  // ---- state
  const st = {
    mode: 'title', // title | play | pause | card | tally | dead | victory
    floor: 0, lv: null, things: [], enemies: [], shots: [], parts: [], fx: [],
    p: { x: 2, y: 2, a: 0, hp: 100, ammo: 20, score: 0, weapon: 'mug', badge: false },
    snap: null, // player stats at floor start (for retry)
    time: 0, stats: null, msg: null, banner: 0,
    fireCd: 0, wAnim: 0, bob: 0, stepT: 0, hurt: 0, bonus: 0, faceT: 0, faceExpr: 'n', grin: 0, ouch: 0,
    card: null, cardFrom: 'play', sel: 0, buttons: [], tallyT: 0, dirty: true, lastDraw: 0, blink: 0,
    flow: null, flowCell: -1, losT: 0, attract: 0, pauseSel: 0, victorySel: 0, totalTime: 0,
  };
  const keys = new Set();
  const input = { joy: null, firing: false, touchUI: phone, downX: 0, downY: 0, moved: false, mouseFire: false };
  let layout = { ox: 0, oy: 0, s: 1 };
  let last = 0;

  // ------------------------------------------------------------------ level
  function isWallCh(ch) { return !!A.walls[ch] || ch === '$'; }
  const termCache = new Map();
  function terminalArt(proj) {
    if (!termCache.has(proj.id)) termCache.set(proj.id, { img: A.terminal(proj.color || '#3a8fd6', proj.name[0]), marker: A.marker(proj.color || '#3a8fd6') });
    return termCache.get(proj.id);
  }

  function loadFloor(fi) {
    const def = FLOORS[fi], map = def.map, w = map[0].length, h = map.length;
    const lv = {
      w, h, theme: def.theme, def, grid: new Uint8Array(w * h), texA: new Array(w * h).fill(null), texB: new Array(w * h).fill(null),
      doors: new Array(w * h).fill(null), doorList: [], lamp: new Uint8Array(w * h), pw: null, hasBadge: st.p.badge, anim: false, pushCells: 0,
    };
    const things = [], enemies = [];
    let start = { x: 2.5, y: 2.5, a: 0 };
    const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = map[y][x], i = y * w + x, cx = x + 0.5, cy = y + 0.5;
      if (A.walls[ch]) {
        lv.grid[i] = ch === 'X' ? EXIT : WALL;
        const v = A.walls[ch];
        lv.texA[i] = v[hash(x, y) % v.length];
        if (ch === 'R') { if ((x + y) & 1) { lv.texB[i] = lv.texA[i]; lv.texA[i] = A.rackB; } else lv.texB[i] = A.rackB; }
      } else if (ch === 'D' || ch === 'L') {
        lv.grid[i] = DOOR;
        const vert = isWallCh(map[y - 1] && map[y - 1][x]) && isWallCh(map[y + 1] && map[y + 1][x]);
        const d = { x, y, i, vert, open: 0, state: 0, timer: 0, locked: ch === 'L', tex: ch === 'L' ? A.doors.lock : A.doors[def.theme + 1], texOpen: A.doors.lockOpen };
        lv.doors[i] = d; lv.doorList.push(d);
      } else if (ch === '$') {
        lv.grid[i] = PUSH; lv.pushCells++;
        let src = '#';
        for (const [ax, ay] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const c2 = map[y + ay] && map[y + ay][x + ax]; if (c2 && A.walls[c2] && c2 !== 'X') { src = c2; break; } }
        lv.texA[i] = A.walls[src][0];
      } else if (START_CH[ch] !== undefined) {
        start = { x: cx, y: cy, a: START_CH[ch] };
      } else if (ENEMY_CH[ch]) {
        const kind = ENEMY_CH[ch], d = ENEMY[kind];
        enemies.push({ kind, d, x: cx, y: cy, hp: d.hp, state: 'idle', cd: 0.5 + Math.random(), shotCd: 1 + Math.random(), anim: Math.random() * 4, flash: 0, atk: 0, stun: 0, scale: d.scale, z: d.z, alive: true, grown: false, seen: false });
      } else if (PICKUP_CH[ch]) {
        const kind = PICKUP_CH[ch];
        things.push({ type: 'pickup', kind, x: cx, y: cy, z: 0, scale: kind === 'floppy' ? 0.38 : kind === 'badge' ? 0.42 : 0.4, img: A.spr[kind], alive: true });
      } else if (PROP_CH[ch]) {
        const kind = PROP_CH[ch];
        things.push({ type: 'prop', kind, x: cx, y: cy, z: 0, scale: kind === 'desk' ? 0.85 : 0.9, img: A.spr[kind], alive: true, block: true, r: 0.34 });
      } else if (ch >= '1' && ch <= '9') {
        const proj = PROJ.get(def.projects[+ch - 1]);
        if (proj) {
          const ta = terminalArt(proj);
          things.push({ type: 'term', proj, x: cx, y: cy, z: 0, scale: 0.9, img: ta.img, marker: ta.marker, alive: true, block: true, r: 0.36, auto: false });
        }
      }
      if (ch === 'l') lv.lamp[i] = 1;
    }
    st.floor = fi; st.lv = lv; st.things = things; st.enemies = enemies; st.shots = []; st.parts = []; st.fx = [];
    st.p.x = start.x; st.p.y = start.y; st.p.a = start.a;
    st.time = 0; st.banner = 3.2; st.msg = null; st.flowCell = -1; st.hurt = 0; st.bonus = 0;
    st.stats = {
      kills: 0, killsTotal: enemies.length, secrets: 0, secretsTotal: lv.pushCells,
      floppies: 0, floppiesTotal: things.filter((t) => t.kind === 'floppy').length,
      projects: 0, projectsTotal: things.filter((t) => t.type === 'term').length,
    };
    st.bossAlive = enemies.some((e) => e.d.boss);
  }

  function startFloor(fi, fresh) {
    if (fresh) st.p = { x: 0, y: 0, a: 0, hp: 100, ammo: 20, score: 0, weapon: 'mug', badge: false };
    st.p.badge = false;
    st.p.ammo = Math.max(st.p.ammo, 20); // a fresh pot on every floor
    st.p.hp = Math.max(st.p.hp, 50);     // and a quick nap in the stairwell
    st.p.weapon = 'mug';
    st.snap = { hp: st.p.hp, ammo: st.p.ammo, score: st.p.score };
    loadFloor(fi);
    st.mode = 'play';
    keys.clear();
    st.dirty = true;
  }

  function retryFloor() {
    st.p.hp = Math.max(60, st.snap.hp); st.p.ammo = Math.max(15, st.snap.ammo); st.p.score = st.snap.score;
    st.p.weapon = 'mug'; st.p.badge = false;
    loadFloor(st.floor); st.mode = 'play'; keys.clear(); st.dirty = true;
  }

  // ------------------------------------------------------------------ collision
  function cellSolid(cx, cy, forEnemy) {
    const lv = st.lv;
    if (cx < 0 || cy < 0 || cx >= lv.w || cy >= lv.h) return true;
    const i = cy * lv.w + cx, g = lv.grid[i];
    if (g === EMPTY) return false;
    if (g === DOOR) { const d = lv.doors[i]; return d.open < 0.85; }
    return true;
  }
  function pointSolid(x, y, forEnemy) {
    if (cellSolid(x | 0, y | 0, forEnemy)) return true;
    const pw = st.lv.pw;
    return !!(pw && x > pw.x && x < pw.x + 1 && y > pw.y && y < pw.y + 1);
  }
  function blocked(x, y, r, self) {
    if (pointSolid(x - r, y - r) || pointSolid(x + r, y - r) || pointSolid(x - r, y + r) || pointSolid(x + r, y + r)) return true;
    for (const t of st.things) {
      if (!t.block || !t.alive || t === self) continue;
      const dx = t.x - x, dy = t.y - y, rr = t.r + r;
      if (dx * dx + dy * dy < rr * rr) return t;
    }
    return false;
  }
  function moveEnt(e, dx, dy, r) {
    let hitX = false, hitY = false;
    // never leave anyone wedged: if already overlapping a wall, let them move freely out
    if (blocked(e.x, e.y, r, e) && !blocked(e.x + dx, e.y + dy, r * 0.5, e)) { e.x += dx; e.y += dy; return false; }
    if (dx) { const b = blocked(e.x + dx, e.y, r, e); if (!b) e.x += dx; else hitX = b; }
    if (dy) { const b = blocked(e.x, e.y + dy, r, e); if (!b) e.y += dy; else hitY = b; }
    return hitX || hitY;
  }

  // ------------------------------------------------------------------ helpers
  function say(text, t = 2.2) { st.msg = { text, t }; }
  function addScore(n) { st.p.score += n; }
  const RAY = { t: 0 };
  function los(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    if (d < 0.01) return true;
    trace(st.lv, ax, ay, dx / d, dy / d, RAY, d + 0.01);
    return !RAY.hit || RAY.t >= d - 0.05;
  }
  function openDoor(d, byPlayer) {
    if (d.state === 1 || d.state === 2) return;
    if (d.locked && !st.p.badge) {
      if (byPlayer) { say('STAFF ONLY. FIND AN ACCESS BADGE'); sfx('click2'); }
      return;
    }
    d.state = 1; sfx('door');
  }
  function doorOccupied(d) {
    // any actor whose body overlaps the door cell keeps it open
    const over = (x, y, r) => x + r > d.x && x - r < d.x + 1 && y + r > d.y && y - r < d.y + 1;
    if (over(st.p.x, st.p.y, 0.3)) return true;
    return st.enemies.some((e) => e.alive && over(e.x, e.y, e.d.r + 0.04));
  }

  function computeFlow() {
    const lv = st.lv, cell = (st.p.y | 0) * lv.w + (st.p.x | 0);
    if (cell === st.flowCell) return;
    st.flowCell = cell;
    const dist = st.flow && st.flow.length === lv.w * lv.h ? st.flow : new Int16Array(lv.w * lv.h);
    dist.fill(-1);
    const blockCell = new Uint8Array(lv.w * lv.h);
    for (const t of st.things) if (t.block && t.alive) blockCell[(t.y | 0) * lv.w + (t.x | 0)] = 1;
    const q = [cell]; dist[cell] = 0;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi], cx = c % lv.w, cy = (c / lv.w) | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ax, ny = cy + ay;
        if (nx < 0 || ny < 0 || nx >= lv.w || ny >= lv.h) continue;
        const n = ny * lv.w + nx;
        if (dist[n] >= 0 || blockCell[n]) continue;
        const g = lv.grid[n];
        if (g === EMPTY || (g === DOOR && (!lv.doors[n].locked || st.p.badge))) { dist[n] = dist[c] + 1; q.push(n); }
      }
    }
    st.flow = dist;
  }

  // ------------------------------------------------------------------ player actions
  function fire() {
    const p = st.p;
    if (st.fireCd > 0) return;
    if (p.weapon === 'mug' && p.ammo <= 0) { p.weapon = 'stapler'; say('OUT OF COFFEE. STAPLER TIME'); }
    const mug = p.weapon === 'mug';
    st.fireCd = mug ? 0.32 : 0.38;
    st.wAnim = 0.16;
    if (mug) p.ammo--;
    sfx('shoot');
    const dx = Math.cos(p.a), dy = Math.sin(p.a), range = mug ? 18 : 1.5;
    let best = null, bestD = range;
    for (const e of st.enemies) {
      if (!e.alive) continue;
      const vx = e.x - p.x, vy = e.y - p.y;
      const fwd = vx * dx + vy * dy;
      if (fwd <= 0.05 || fwd > bestD) continue;
      const lat = Math.abs(-dy * vx + dx * vy);
      const hitR = e.scale * 0.36 + (phone || input.touchUI ? 0.18 : 0.08);
      if (lat > hitR) continue;
      if (!los(p.x, p.y, e.x, e.y)) continue;
      best = e; bestD = fwd;
    }
    if (best) {
      hurtEnemy(best, 1);
      st.fx.push({ x: best.x - dx * 0.2, y: best.y - dy * 0.2, z: best.z + best.scale * 0.45, t: 0, life: 0.25, img: 'splash' });
    } else if (mug) {
      trace(st.lv, p.x, p.y, dx, dy, RAY, 18);
      const t = Math.max(0.3, RAY.t - 0.06);
      st.fx.push({ x: p.x + dx * t, y: p.y + dy * t, z: 0.42, t: 0, life: 0.25, img: 'splash' });
    }
    for (const e of st.enemies) if (e.alive && e.state === 'idle' && Math.hypot(e.x - p.x, e.y - p.y) < 6) e.state = 'chase';
  }

  function hurtEnemy(e, n) {
    const before = e.hp;
    e.hp -= n; e.flash = 0.09; e.stun = e.d.boss ? 0.05 : 0.12; e.state = 'chase';
    if (e.d.boss && before > e.d.hp / 2 && e.hp <= e.d.hp / 2) { // it spills its coffee
      st.things.push({ type: 'pickup', kind: 'pot', x: e.x, y: e.y, z: 0, scale: 0.4, img: A.spr.pot, alive: true });
      say('THE DEADLINE SPILLED ITS COFFEE!', 2.5);
    }
    if (e.hp > 0) { sfx('hit'); return; }
    e.alive = false;
    sfx('kill');
    st.stats.kills++;
    addScore(e.d.score);
    st.grin = 0.7;
    // pop into the sprite's own pixels
    const im = frameOf(e), n2 = e.d.boss ? 70 : 26;
    for (let k = 0; k < n2; k++) {
      let c = 0;
      for (let tries = 0; tries < 12 && !c; tries++) c = im.d[(Math.random() * im.d.length) | 0];
      if (!c) c = P.white;
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * (e.d.boss ? 3 : 1.8);
      st.parts.push({ x: e.x, y: e.y, z: e.z + e.scale * (0.2 + Math.random() * 0.6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1 + Math.random() * 2.5, col: c, size: e.d.boss ? 0.07 : 0.045, life: 0.7 + Math.random() * 0.6 });
    }
    if (e.d.boss) {
      st.bossAlive = false;
      say('THE DEADLINE HAS PASSED. THE DOOR IS OPEN', 3.5);
      sfx('secret');
    }
  }

  function hurtPlayer(n) {
    if (st.mode !== 'play') return;
    st.p.hp -= n; st.hurt = 0.3; st.ouch = 0.5; sfx('hurt');
    if (st.p.hp <= 0) { st.p.hp = 0; st.mode = 'dead'; st.sel = 0; sfx('lose'); st.dirty = true; }
  }

  function use() {
    const p = st.p, dx = Math.cos(p.a), dy = Math.sin(p.a);
    // a project terminal in front?
    for (const t of st.things) {
      if (t.type !== 'term') continue;
      const vx = t.x - p.x, vy = t.y - p.y, d = Math.hypot(vx, vy);
      if (d < 1.7 && (vx * dx + vy * dy) / d > 0.55) { openCard(t); return; }
    }
    trace(st.lv, p.x, p.y, dx, dy, RAY, 1.7);
    if (!RAY.hit || RAY.t > 1.6) return;
    if (RAY.kind === DOOR) {
      const d = RAY.door;
      if (d.state === 0 || d.state === 3) openDoor(d, true);
      else if (d.state === 2 && !doorOccupied(d)) { d.state = 3; sfx('door'); }
    } else if (RAY.kind === PUSH && RAY.cell >= 0) {
      startPush(RAY.cell, RAY.side === 0 ? Math.sign(dx) : 0, RAY.side === 1 ? Math.sign(dy) : 0);
    } else if (RAY.kind === EXIT) {
      tryExit();
    } else sfx('click2');
  }

  function startPush(cell, mx, my) {
    const lv = st.lv, ox = cell % lv.w, oy = (cell / lv.w) | 0;
    let n = 0;
    while (n < 2) {
      const nx = ox + mx * (n + 1), ny = oy + my * (n + 1);
      if (nx < 0 || ny < 0 || nx >= lv.w || ny >= lv.h || lv.grid[ny * lv.w + nx] !== EMPTY) break;
      if (st.things.some((t) => t.alive && (t.x | 0) === nx && (t.y | 0) === ny)) break;
      n++;
    }
    if (!n) { sfx('click2'); return; }
    lv.grid[cell] = EMPTY;
    lv.pw = { x: ox, y: oy, ox, oy, mx, my, n, prog: 0, tex: lv.texA[cell] };
    lv.texA[cell] = null;
    st.stats.secrets++;
    addScore(250);
    say('SECRET FOUND!');
    sfx('secret');
  }

  function tryExit() {
    if (st.bossAlive) { say('THE DEADLINE BLOCKS THE DOOR!'); sfx('click2'); return; }
    sfx('win');
    const s = st.stats, par = st.lv.def.par;
    s.time = st.time;
    s.bonus = (s.time < par ? Math.round((par - s.time) * 10) : 0) + (s.kills === s.killsTotal ? 1000 : 0) + (s.secrets === s.secretsTotal ? 1000 : 0);
    addScore(s.bonus);
    st.totalTime += st.time;
    st.mode = 'tally'; st.tallyT = 0; st.dirty = true;
  }

  function nextFromTally() {
    if (st.floor + 1 < FLOORS.length) startFloor(st.floor + 1, false);
    else {
      st.mode = 'victory'; st.victorySel = 0; st.dirty = true;
      save.beaten = true; save.found = [...PROJ.keys()]; save.best = Math.max(save.best, st.p.score); writeSave(save);
    }
  }

  function openCard(t) {
    t.auto = true;
    const first = !t.found;
    if (first) {
      t.found = true; st.stats.projects++; addScore(1000);
      if (!save.found.includes(t.proj.id)) { save.found.push(t.proj.id); writeSave(save); }
    }
    showCard(t.proj, 'play');
    sfx(first ? 'secret' : 'click2');
  }
  function showCard(proj, from) {
    st.card = proj; st.cardFrom = from; st.mode = 'card'; st.sel = 0; keys.clear(); input.firing = false; input.joy = null; st.dirty = true;
  }
  function closeCard() { st.mode = st.cardFrom === 'victory' ? 'victory' : 'play'; st.card = null; st.dirty = true; last = 0; }
  function visit(proj) { try { env.openUrl && env.openUrl(proj.url); } catch (e) { /* */ } }

  function pause() { if (st.mode === 'play') { st.mode = 'pause'; st.pauseSel = 0; keys.clear(); input.firing = false; input.joy = null; st.dirty = true; } }
  function resume() { st.mode = 'play'; st.dirty = true; last = 0; }
  function toTitle() { st.mode = 'title'; loadFloor(0); st.dirty = true; }

  // ------------------------------------------------------------------ simulation
  function step(dt) {
    const p = st.p, lv = st.lv;
    st.time += dt;
    st.fireCd = Math.max(0, st.fireCd - dt);
    st.wAnim = Math.max(0, st.wAnim - dt);
    st.hurt = Math.max(0, st.hurt - dt); st.bonus = Math.max(0, st.bonus - dt);
    st.grin = Math.max(0, st.grin - dt); st.ouch = Math.max(0, st.ouch - dt);
    st.banner = Math.max(0, st.banner - dt);
    if (st.msg && (st.msg.t -= dt) <= 0) st.msg = null;
    lv.anim = ((st.time * 3) | 0) & 1;
    lv.hasBadge = p.badge;

    // --- input to motion
    const k = (c) => keys.has(c);
    const alt = k('AltLeft') || k('AltRight');
    let fwd = 0, turn = 0, strafe = 0;
    if (k('ArrowUp') || k('KeyW')) fwd += 1;
    if (k('ArrowDown') || k('KeyS')) fwd -= 1;
    if (k('ArrowLeft')) { if (alt) strafe -= 1; else turn -= 1; }
    if (k('ArrowRight')) { if (alt) strafe += 1; else turn += 1; }
    if (k('KeyA')) turn -= 1;
    if (k('KeyD')) turn += 1;
    if (k('KeyQ') || k('Comma')) strafe -= 1;
    if (k('KeyE') || k('Period')) strafe += 1;
    if (input.joy && input.joy.active) {
      const R = 26, jx = (input.joy.x - input.joy.ox) / R, jy = (input.joy.y - input.joy.oy) / R;
      const dz = (v) => (Math.abs(v) < 0.18 ? 0 : Math.max(-1, Math.min(1, v)));
      fwd += -dz(jy); turn += dz(jx) * 0.85;
    }
    fwd = Math.max(-1, Math.min(1, fwd)); turn = Math.max(-1, Math.min(1, turn)); strafe = Math.max(-1, Math.min(1, strafe));
    const run = k('ShiftLeft') || k('ShiftRight') ? 1.35 : 1;
    p.a += turn * 2.7 * dt;
    const dx = Math.cos(p.a), dy = Math.sin(p.a);
    const sp = 3.3 * run * dt;
    let mx = (dx * fwd - dy * strafe) * sp, my = (dy * fwd + dx * strafe) * sp;
    const ml = Math.hypot(mx, my);
    if (ml > sp) { mx *= sp / ml; my *= sp / ml; }
    if (ml > 0) {
      const hit = moveEnt(p, mx, my, 0.26);
      st.bob += dt * 9 * run;
      st.stepT -= dt;
      if (st.stepT <= 0) { sfx('step'); st.stepT = 0.42 / run; }
      // walking into things: doors open, terminals show, the exit works
      if (fwd > 0) {
        const ax = p.x + dx * 0.6, ay = p.y + dy * 0.6, ci = (ay | 0) * lv.w + (ax | 0);
        const g = lv.grid[ci];
        if (g === DOOR) { const d = lv.doors[ci]; if (d.state === 0 || d.state === 3) openDoor(d, true); }
        else if (g === EXIT && hit) tryExit();
        if (hit && hit.type === 'term' && !hit.auto) { openCard(hit); return; }
      }
    }
    if (k('Space') || k('ControlLeft') || k('ControlRight') || input.firing) fire();

    // --- doors
    for (const d of lv.doorList) {
      if (d.state === 1) { d.open += dt * 1.9; if (d.open >= 1) { d.open = 1; d.state = 2; d.timer = 4.5; } }
      else if (d.state === 2) { d.timer -= dt; if (d.timer <= 0) { if (doorOccupied(d)) d.timer = 1; else { d.state = 3; sfx('door'); } } }
      else if (d.state === 3) { if (doorOccupied(d)) d.state = 1; else { d.open -= dt * 1.9; if (d.open <= 0) { d.open = 0; d.state = 0; } } }
    }
    // --- secret wall
    if (lv.pw) {
      const pw = lv.pw;
      pw.prog = Math.min(pw.n, pw.prog + dt * 1.3);
      pw.x = pw.ox + pw.mx * pw.prog; pw.y = pw.oy + pw.my * pw.prog;
      if (pw.prog >= pw.n) {
        const fx = pw.ox + pw.mx * pw.n, fy = pw.oy + pw.my * pw.n, i = fy * lv.w + fx;
        lv.grid[i] = WALL; lv.texA[i] = pw.tex; lv.pw = null; st.flowCell = -1;
      }
    }

    // --- pickups and terminals
    for (const t of st.things) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (t.type === 'pickup' && d < 0.55) pickup(t);
      else if (t.type === 'term' && !t.auto && d < 1.55) {
        const vx = t.x - p.x, vy = t.y - p.y;
        if ((vx * dx + vy * dy) / d > 0.6) { openCard(t); return; }
      }
    }

    // --- enemies
    computeFlow();
    st.losT -= dt;
    const doLos = st.losT <= 0;
    if (doLos) st.losT = 0.15;
    for (const e of st.enemies) {
      if (!e.alive) continue;
      const d = e.d;
      e.anim += dt; e.flash = Math.max(0, e.flash - dt); e.atk = Math.max(0, e.atk - dt); e.cd -= dt; e.shotCd -= dt;
      if (d.fly) e.z = d.z + Math.sin(e.anim * 3.2) * 0.06;
      const vx = p.x - e.x, vy = p.y - e.y, dist = Math.hypot(vx, vy);
      if (doLos) e.seen = dist < 16 && los(e.x, e.y, p.x, p.y);
      if (e.state === 'idle') { if (e.seen && dist < d.sight) { e.state = 'chase'; e.cd = Math.max(e.cd, 0.4); } else continue; }
      if (e.stun > 0) { e.stun -= dt; continue; }
      if (e.kind === 'creep' && e.scale < 1.15) {
        e.scale += dt * 0.025;
        if (!e.grown && e.scale > 0.95) { e.grown = true; e.hp += 1; }
      }
      // attack
      if (dist < d.reach + 0.05 && e.cd <= 0) { e.cd = d.rate; e.atk = 0.3; hurtPlayer(d.dmg); if (st.mode !== 'play') return; }
      else if (d.ranged && e.seen && dist > 1.6 && dist < 10 && e.shotCd <= 0) {
        const r = d.ranged, n = r.spread || 1, base = Math.atan2(vy, vx);
        for (let s = 0; s < n; s++) {
          const a = base + (s - (n - 1) / 2) * 0.22;
          st.shots.push({ x: e.x + Math.cos(a) * 0.4, y: e.y + Math.sin(a) * 0.4, z: e.z + e.scale * 0.35, vx: Math.cos(a) * r.speed, vy: Math.sin(a) * r.speed, dmg: r.dmg, img: r.img, life: 4 });
        }
        e.shotCd = r.rate * (e.kind === 'creep' ? 1.3 - (e.scale - 0.72) : (e.hp < d.hp / 2 ? 0.7 : 1));
        e.atk = 0.35;
      }
      // move
      if (dist > d.keep) {
        let mvx = 0, mvy = 0;
        if (e.seen) { mvx = vx / dist; mvy = vy / dist; }
        else if (st.flow) {
          const cx = e.x | 0, cy = e.y | 0, here = st.flow[cy * lv.w + cx];
          let bestN = -1, bestV = here >= 0 ? here : 9999;
          for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const n = (cy + ay) * lv.w + (cx + ax), v = st.flow[n];
            if (v >= 0 && v < bestV) { bestV = v; bestN = n; }
          }
          if (bestN >= 0) {
            const tx = (bestN % lv.w) + 0.5, ty = ((bestN / lv.w) | 0) + 0.5;
            const l = Math.hypot(tx - e.x, ty - e.y) || 1; mvx = (tx - e.x) / l; mvy = (ty - e.y) / l;
          }
        }
        const boost = d.boss && e.hp < d.hp / 2 ? 1.4 : 1;
        const s2 = d.speed * boost * dt;
        moveEnt(e, mvx * s2, mvy * s2, d.r);
        // open doors in the way
        const ax = e.x + mvx * 0.6, ay = e.y + mvy * 0.6, ci = (ay | 0) * lv.w + (ax | 0);
        if (lv.grid[ci] === DOOR) openDoor(lv.doors[ci], false);
      }
    }
    // keep enemies from stacking
    const es = st.enemies;
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      const a = es[i], b = es[j];
      if (!a.alive || !b.alive) continue;
      const dx2 = b.x - a.x, dy2 = b.y - a.y, d2 = Math.hypot(dx2, dy2), min = a.d.r + b.d.r;
      if (d2 < min && d2 > 0.001) { const push = (min - d2) / 2, ux = dx2 / d2, uy = dy2 / d2; moveEnt(a, -ux * push, -uy * push, a.d.r); moveEnt(b, ux * push, uy * push, b.d.r); }
    }
    // --- projectiles
    for (const s of st.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (pointSolid(s.x, s.y) || s.life <= 0) { s.dead = true; st.fx.push({ x: s.x - s.vx * 0.03, y: s.y - s.vy * 0.03, z: s.z, t: 0, life: 0.2, img: 'splash' }); continue; }
      if (Math.hypot(s.x - p.x, s.y - p.y) < 0.36) { s.dead = true; hurtPlayer(s.dmg); if (st.mode !== 'play') return; }
    }
    st.shots = st.shots.filter((s) => !s.dead);
    // --- particles and fx
    for (const q of st.parts) {
      q.life -= dt; q.vz -= 7 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.z < 0) { q.z = 0; q.vz *= -0.35; q.vx *= 0.6; q.vy *= 0.6; }
      if (pointSolid(q.x, q.y)) { q.x -= q.vx * dt; q.y -= q.vy * dt; q.vx = -q.vx * 0.3; q.vy = -q.vy * 0.3; }
    }
    st.parts = st.parts.filter((q) => q.life > 0);
    for (const f of st.fx) f.t += dt;
    st.fx = st.fx.filter((f) => f.t < f.life);
  }

  function pickup(t) {
    const p = st.p;
    let txt = '';
    if (t.kind === 'coffee' || t.kind === 'pot') {
      if (p.ammo >= 99) return;
      const n = t.kind === 'pot' ? 25 : 8;
      p.ammo = Math.min(99, p.ammo + n); txt = t.kind === 'pot' ? 'A WHOLE POT! COFFEE +25' : 'COFFEE +8';
      if (p.weapon === 'stapler') p.weapon = 'mug';
    } else if (t.kind === 'pillow') {
      if (p.hp >= 100) return;
      p.hp = Math.min(100, p.hp + 20); txt = 'POWER NAP. SLEEP +20';
    } else if (t.kind === 'floppy') {
      st.stats.floppies++; addScore(500); txt = 'FLOPPY DISK +500';
    } else if (t.kind === 'badge') {
      p.badge = true; st.flowCell = -1; txt = 'ACCESS BADGE. STAFF DOORS OPEN';
    }
    t.alive = false; st.bonus = 0.18; st.grin = 0.5; say(txt, 1.8); sfx('pickup');
  }

  function frameOf(e) {
    const f = A.spr[e.kind];
    if (e.kind === 'deadline') return e.atk > 0 ? f[4] : f[((e.anim * 4) | 0) % 4];
    if (e.atk > 0) return f[2];
    return f[((e.anim * (e.kind === 'bug' ? 9 : 4)) | 0) & 1];
  }

  // ------------------------------------------------------------------ drawing helpers
  function fill(x, y, w, h, c) {
    x |= 0; y |= 0; w |= 0; h |= 0;
    const x0 = Math.max(0, x), x1 = Math.min(W, x + w), y0 = Math.max(0, y), y1 = Math.min(FBH, y + h);
    if (x1 <= x0) return;
    for (let j = y0; j < y1; j++) fb.fill(c, j * W + x0, j * W + x1);
  }
  function dim(x, y, w, h, k) { // k in 0..256
    const x0 = Math.max(0, x | 0), x1 = Math.min(W, (x + w) | 0), y0 = Math.max(0, y | 0), y1 = Math.min(FBH, (y + h) | 0);
    for (let j = y0; j < y1; j++) for (let i = j * W + x0, e = j * W + x1; i < e; i++) {
      const c = fb[i];
      fb[i] = 0xff000000 | (((((c >> 16) & 255) * k) >> 8) << 16) | (((((c >> 8) & 255) * k) >> 8) << 8) | ((((c & 255) * k) >> 8));
    }
  }
  function tint(x, y, w, h, col, a) { // a in 0..256
    const r2 = (col & 255) * a, g2 = ((col >> 8) & 255) * a, b2 = ((col >> 16) & 255) * a, ia = 256 - a;
    const x0 = Math.max(0, x | 0), x1 = Math.min(W, (x + w) | 0), y0 = Math.max(0, y | 0), y1 = Math.min(FBH, (y + h) | 0);
    for (let j = y0; j < y1; j++) for (let i = j * W + x0, e = j * W + x1; i < e; i++) {
      const c = fb[i];
      fb[i] = 0xff000000 | (((((c >> 16) & 255) * ia + b2) >> 8) << 16) | (((((c >> 8) & 255) * ia + g2) >> 8) << 8) | ((((c & 255) * ia + r2) >> 8));
    }
  }
  function bevel(x, y, w, h, sunken, face) {
    fill(x, y, w, h, face === undefined ? C.panel : face);
    const a = sunken ? C.lo : C.hi, b = sunken ? C.hi : C.dk;
    fill(x, y, w, 1, a); fill(x, y, 1, h, a); fill(x, y + h - 1, w, 1, b); fill(x + w - 1, y, 1, h, b);
    if (!sunken) { fill(x + 1, y + h - 2, w - 2, 1, C.lo); fill(x + w - 2, y + 1, 1, h - 2, C.lo); }
    else { fill(x + 1, y + 1, w - 2, 1, C.dk); fill(x + 1, y + 1, 1, h - 2, C.dk); }
  }
  function blit(pix, x, y, clipH = FBH) {
    x |= 0; y |= 0;
    for (let j = 0; j < pix.h; j++) {
      const yy = y + j; if (yy < 0 || yy >= clipH) continue;
      for (let i = 0; i < pix.w; i++) {
        const xx = x + i; if (xx < 0 || xx >= W) continue;
        const c = pix.d[j * pix.w + i]; if (c) fb[yy * W + xx] = c;
      }
    }
  }
  const text = (s, x, y, c, sc = 1, sh = 0) => drawText(fb, W, FBH, s, x, y, c, sc, sh);
  const ctext = (s, cx, y, c, sc = 1, sh = 0) => drawTextCentered(fb, W, FBH, s, cx, y, c, sc, sh);
  function otext(s, cx, y, c, sc, oc) { // outlined, centered
    const x = Math.round(cx - textWidth(s, sc) / 2);
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [2, 2]]) drawText(fb, W, FBH, s, x + ox * Math.max(1, sc >> 1), y + oy * Math.max(1, sc >> 1), oc, sc);
    drawText(fb, W, FBH, s, x, y, c, sc);
  }
  function button(x, y, w, h, label, selected, action, sc = 1) {
    bevel(x, y, w, h, false);
    if (selected) { fill(x + 3, y + 3, w - 6, h - 6, C.sel); }
    ctext(label, x + w / 2, y + Math.round((h - 7 * sc) / 2), selected ? C.white : C.ink, sc);
    st.buttons.push({ x, y, w, h, action });
  }

  // ------------------------------------------------------------------ frame
  function camera() {
    const p = st.p, planeLen = W / (2 * F);
    const dx = Math.cos(p.a), dy = Math.sin(p.a);
    return { x: p.x, y: p.y, dx, dy, px: -dy * planeLen, py: dx * planeLen };
  }

  function spriteList() {
    const out = [];
    const t = st.time;
    for (const th of st.things) {
      if (!th.alive) continue;
      const bobZ = th.type === 'pickup' ? 0.02 + Math.abs(Math.sin(t * 2.2 + th.x)) * 0.05 : 0;
      out.push({ x: th.x, y: th.y, z: bobZ, scale: th.scale, img: th.img });
      if (th.type === 'term' && !th.found) out.push({ x: th.x, y: th.y, z: 0.98 + Math.sin(t * 3) * 0.05, scale: 0.22, img: th.marker, bright: true });
    }
    for (const e of st.enemies) if (e.alive) out.push({ x: e.x, y: e.y, z: e.z, scale: e.scale, img: frameOf(e), flash: e.flash > 0 });
    for (const s of st.shots) out.push({ x: s.x, y: s.y, z: s.z, scale: 0.26, img: A.spr[s.img] });
    for (const f of st.fx) out.push({ x: f.x, y: f.y, z: f.z - 0.1, scale: 0.3, img: A.spr.splash[f.t < f.life / 2 ? 0 : 1] });
    for (const q of st.parts) out.push({ x: q.x, y: q.y, z: q.z, size: q.size, col: q.col });
    return out;
  }

  function drawView() {
    render(fb, W, VH, F, st.lv, camera(), A, spriteList(), zbuf);
  }

  function drawWeapon() {
    const w = A.weapons[st.p.weapon][st.wAnim > 0 ? 1 : 0];
    const bx = Math.sin(st.bob) * 4, by = Math.abs(Math.cos(st.bob)) * 4;
    blit(w, Math.round(W / 2 - w.w / 2 + 26 + bx), Math.round(VH - w.h + 8 + by), VH);
  }

  function face() {
    const p = st.p;
    const tier = p.hp > 66 ? 0 : p.hp > 33 ? 1 : 2;
    let ex = 'n';
    if (st.mode === 'dead') ex = 'dead';
    else if (st.mode === 'victory') ex = 'cool';
    else if (st.ouch > 0) ex = 'ouch';
    else if (st.grin > 0) ex = 'grin';
    else {
      const ph = Math.floor(st.time / 1.7) % 5;
      ex = ph === 2 ? 'l' : ph === 4 ? 'r' : 'n';
    }
    const key = tier + ex;
    faceCache[key] = faceCache[key] || makeFace(tier, ex);
    return faceCache[key];
  }
  const faceCache = {};

  function drawHud() {
    const y0 = VH, p = st.p;
    fill(0, y0, W, HUD_H, C.panel);
    fill(0, y0, W, 1, C.hi); fill(0, y0 + 1, W, 1, hex('#dfdfdf'));
    const compact = W < 300;
    const fields = compact ? [
      { id: 'floor', w: 30, label: 'FLR' },
      { id: 'score', w: 64, label: 'SCORE' },
      { id: 'face', w: 34 },
      { id: 'sleep', w: 56, label: 'SLEEP' },
      { id: 'coffee', w: 46, label: 'COFFEE' },
    ] : [
      { id: 'floor', w: 34, label: 'FLOOR' },
      { id: 'score', w: W >= 340 ? 78 : 66, label: 'SCORE' },
      { id: 'face', w: 36 },
      { id: 'sleep', w: 60, label: 'SLEEP' },
      { id: 'coffee', w: 54, label: 'COFFEE' },
      { id: 'items', w: 0 },
    ];
    const gap = 3, pad = 4;
    const fixed = fields.reduce((a, f) => a + f.w, 0) + gap * (fields.length - 1) + pad * 2;
    if (!compact) fields[5].w = Math.max(26, W - fixed);
    let x = compact ? Math.max(pad, Math.round((W - fixed) / 2) + pad) : pad;
    const fy = y0 + 4, fh = HUD_H - 8;
    for (const f of fields) {
      bevel(x, fy, f.w, fh, true, f.id === 'face' ? hex('#1a2a5a') : C.lcd);
      const vx = x + 4, vy = fy + 15;
      if (f.label) text(f.label, x + 4, fy + 4, C.label);
      if (f.id === 'floor') ctext(String(st.floor + 1), x + f.w / 2, vy, C.cyan, 2);
      else if (f.id === 'score') { const nd = W >= 340 ? 6 : 5, s = String(Math.min(999999, p.score)).padStart(nd, '0'); text(s.slice(-nd), vx, vy, C.amber, 2); }
      else if (f.id === 'face') {
        const fi = face();
        if (st.hurt > 0) fill(x + 2, fy + 2, f.w - 4, fh - 4, hex('#7a1020'));
        blit(fi, x + Math.round((f.w - fi.w) / 2), fy + Math.round((fh - fi.h) / 2));
      } else if (f.id === 'sleep') {
        const col = p.hp > 50 ? C.green : p.hp > 25 ? C.amber : (((st.time * 4) | 0) & 1 ? C.red : hex('#7a1020'));
        text(String(Math.ceil(p.hp)).padStart(3, ' ') + '%', vx - 2, vy, col, 2);
        fill(x + 4, fy + fh - 6, f.w - 8, 3, hex('#203020'));
        fill(x + 4, fy + fh - 6, Math.round((f.w - 8) * p.hp / 100), 3, col);
      } else if (f.id === 'coffee') {
        const col = p.weapon === 'stapler' ? C.red : C.amber;
        if (p.weapon === 'stapler') text('STPL', vx, vy + 3, C.red, 1), text('0', vx + 30, vy, col, 2);
        else text(String(p.ammo).padStart(2, '0'), vx, vy, col, 2);
        // a tiny mug
        const mx = x + f.w - (compact ? 12 : 14), my = fy + 17;
        fill(mx, my, 8, 9, hex('#f2f0ea')); fill(mx + 8, my + 2, 2, 5, hex('#f2f0ea')); fill(mx + 1, my, 6, 2, hex('#6b3a1c'));
      } else if (f.id === 'items') {
        let ix = x + 4;
        if (p.badge) { fill(ix, fy + 8, 12, 16, C.white); fill(ix, fy + 8, 12, 5, hex('#c0392b')); fill(ix + 2, fy + 15, 4, 5, hex('#7f8c8d')); ix += 15; }
        if (f.w > 40 || !p.badge) {
          const s = st.stats;
          text(s.projects + '/' + s.projectsTotal, ix, fy + 10, s.projects === s.projectsTotal ? C.green : C.dim);
          text('PROJ', ix, fy + 20, C.label);
        }
      }
      x += f.w + gap;
    }
  }

  function drawTouch() {
    if (!input.touchUI || st.mode !== 'play') return;
    // joystick
    const j = input.joy && input.joy.active ? input.joy : null;
    const ox = j ? j.ox : 38, oy = j ? j.oy : VH - 38;
    ring(ox, oy, 26, j ? 150 : 90);
    const kx = j ? ox + Math.max(-26, Math.min(26, j.x - ox)) : ox, ky = j ? oy + Math.max(-26, Math.min(26, j.y - oy)) : oy;
    disc(kx, ky, 11, C.white, j ? 140 : 70);
    // fire and use
    const fb2 = fireBtn(), ub = useBtn(), pb = pauseBtn();
    disc(fb2.x, fb2.y, fb2.r, input.firing ? hex('#ff7a3d') : hex('#e2412f'), input.firing ? 200 : 130);
    ctext('FIRE', fb2.x, fb2.y - 3, C.white);
    disc(ub.x, ub.y, ub.r, hex('#2f5fb3'), 130);
    ctext('USE', ub.x, ub.y - 3, C.white);
    tint(pb.x, pb.y, pb.w, pb.h, C.ink, 140);
    fill(pb.x + 6, pb.y + 5, 3, pb.h - 10, C.white); fill(pb.x + pb.w - 9, pb.y + 5, 3, pb.h - 10, C.white);
  }
  const fireBtn = () => ({ x: W - 34, y: VH - 38, r: 22 });
  const useBtn = () => ({ x: W - 78, y: VH - 24, r: 15 });
  const pauseBtn = () => ({ x: W - 26, y: 4, w: 22, h: 18 });
  function disc(cx, cy, r, col, a) {
    for (let y = -r; y <= r; y++) { const hw = Math.round(Math.sqrt(r * r - y * y)); tint(cx - hw, cy + y, hw * 2, 1, col, a); }
  }
  function ring(cx, cy, r, a) {
    for (let y = -r; y <= r; y++) {
      const hw = Math.round(Math.sqrt(r * r - y * y)), hw2 = Math.abs(y) < r - 2 ? Math.round(Math.sqrt((r - 2) * (r - 2) - y * y)) : 0;
      tint(cx - hw, cy + y, hw - hw2, 1, C.white, a); tint(cx + hw2, cy + y, hw - hw2, 1, C.white, a);
    }
  }

  function drawPlayOverlays() {
    // pickup flash, hurt flash
    if (st.bonus > 0) tint(0, 0, W, VH, hex('#ffd23f'), 50);
    if (st.hurt > 0) tint(0, 0, W, VH, hex('#d01020'), Math.round(st.hurt / 0.3 * 110));
    // boss health
    const boss = st.bossAlive && st.enemies.find((e) => e.alive && e.d.boss && e.state === 'chase');
    if (boss) {
      const bw = Math.min(200, W - 60), bx = Math.round(W / 2 - bw / 2), by = st.msg ? 24 : 8;
      tint(bx - 4, by - 2, bw + 8, 20, C.ink, 170);
      ctext('THE DEADLINE', W / 2, by, C.title);
      fill(bx, by + 10, bw, 5, hex('#3a0a0a'));
      fill(bx, by + 10, Math.round(bw * boss.hp / boss.d.hp), 5, ((st.time * 6) | 0) & 1 && boss.flash > 0 ? C.white : C.red);
    }
    // message
    if (st.msg) {
      const sc = phone ? 1 : 1, tw = textWidth(st.msg.text, sc);
      tint(W / 2 - tw / 2 - 6, 6, tw + 12, 7 * sc + 8, C.ink, 170);
      ctext(st.msg.text, W / 2, 10, C.title, sc);
    }
    // floor banner
    if (st.banner > 0 && st.mode === 'play') {
      const a = Math.min(1, st.banner / 0.6);
      const y = 40;
      tint(0, y, W, 50, C.ink, Math.round(190 * a));
      if (a > 0.3) {
        ctext('FLOOR ' + (st.floor + 1), W / 2, y + 7, C.cyan, 1);
        otext(st.lv.def.name, W / 2, y + 18, C.title, 2, C.ink);
        ctext(st.lv.def.sub, W / 2, y + 38, C.dim, 1);
      }
    }
  }

  function panel(x, y, w, h, title) {
    bevel(x, y, w, h, false);
    if (title) {
      for (let i = 0; i < w - 6; i++) fill(x + 3 + i, y + 3, 1, 12, rgb(0, 0, 128 + ((i / (w - 6)) * 80) | 0));
      text(title, x + 6, y + 6, C.white);
    }
  }

  function drawTitle(now) {
    // attract mode: a slow look around the first floor
    st.attract = now / 1000;
    const save0 = { ...st.p };
    st.p.x = 4.5; st.p.y = 12.2; st.p.a = st.attract * 0.18;
    render(fb, W, FBH, FBH * 1.25, st.lv, camera(), A, spriteList(), zbuf);
    Object.assign(st.p, save0);
    dim(0, 0, W, FBH, 120);
    tint(0, 0, W, FBH, hex('#0a0820'), 90);
    otext('ESCAPE FROM', W / 2, 26, C.white, 2, C.ink);
    otext(COMPANY.name.toUpperCase(), W / 2, 46, C.title, 4, hex('#7a1020'));
    // the pboy door logo
    drawDoorLogo(Math.round(W / 2 - 9), 82);
    ctext("IT'S 2AM. THE OFFICE IS NOT EMPTY.", W / 2, 122, C.dim);
    ctext(phone ? 'TAP TO START' : 'PRESS ENTER OR TAP TO START', W / 2, 140, ((now / 450) | 0) & 1 ? C.white : C.title, phone ? 2 : 1);
    const lines = phone
      ? ['DRAG LEFT SIDE TO MOVE', 'TAP RIGHT SIDE TO FIRE COFFEE']
      : ['ARROWS/WASD MOVE   Q/E STRAFE', 'SPACE FIRE COFFEE   ENTER/F USE', 'ESC PAUSE'];
    lines.forEach((l, i) => ctext(l, W / 2, 164 + i * 11, C.label));
    const nFound = save.found.filter((id) => PROJ.has(id)).length;
    ctext('PROJECTS FOUND ' + nFound + '/' + PROJ.size + (save.beaten ? '   BEST ' + save.best : ''), W / 2, FBH - 18, nFound === PROJ.size && PROJ.size ? C.green : C.amber);
    st.buttons.push({ x: 0, y: 0, w: W, h: FBH, action: () => startFloor(0, true) });
  }

  // the pboy door: a doorway with a four-colour panel, open a crack, knob on the right
  function drawDoorLogo(x, y) {
    fill(x - 3, y - 3, 24, 34, hex('#2a2a2e')); fill(x - 3, y - 3, 24, 1, hex('#6a6a70'));
    fill(x, y, 18, 31, hex('#fff1b0'));
    fill(x, y, 16, 31, C.ink);
    fill(x + 1, y + 1, 6, 14, P.red); fill(x + 8, y + 1, 7, 14, P.green);
    fill(x + 1, y + 16, 6, 14, P.blue); fill(x + 8, y + 16, 7, 14, P.yellow);
    fill(x + 12, y + 15, 3, 3, hex('#7d5a14')); fill(x + 12, y + 15, 2, 2, hex('#f4d03f'));
    fill(x - 6, y + 31, 30, 1, hex('#fff1b0'));
  }

  function drawPause() {
    dim(0, 0, W, FBH, 110);
    const w = 180, h = 128, x = Math.round(W / 2 - w / 2), y = 26;
    panel(x, y, w, h, 'PAUSED');
    const items = [['RESUME', resume], ['RESTART FLOOR', retryFloor], ['QUIT TO TITLE', toTitle]];
    items.forEach(([label, fn], i) => button(x + 14, y + 24 + i * 24, w - 28, 19, label, st.pauseSel === i, fn));
    ctext('ESC RESUMES', W / 2, y + h - 14, C.dk);
  }

  function drawCard() {
    const proj = st.card;
    dim(0, 0, W, FBH, 100);
    const big = phone;
    const sc = big ? 2 : 1;
    const w = Math.min(W - 16, big ? 300 : 260);
    const lines = wrap((proj.desc || '').toUpperCase(), w - 24, sc);
    const bh = big ? 26 : 20;
    const h = 72 + lines.length * 9 * sc + 14 + bh + (big ? 26 : 22);
    const x = Math.round(W / 2 - w / 2), y = Math.max(4, Math.round((FBH - h) / 2));
    panel(x, y, w, h, st.cardFrom === 'victory' ? 'PROJECT' : 'PROJECT FOUND!');
    const col = hex(proj.color || '#3a8fd6');
    fill(x + 8, y + 22, w - 16, 30, col);
    fill(x + 8, y + 22, w - 16, 2, shade(col, 1.3));
    otext(proj.name.toUpperCase(), x + w / 2, y + 26, C.white, 3, shade(col, 0.45));
    const meta = [proj.tag === 'new' ? 'NEW' : 'ARCHIVE', proj.year].filter(Boolean).join(' - ');
    ctext(meta, x + w / 2, y + 57, C.dk);
    let ty = y + 70;
    for (const l of lines) { ctext(l, x + w / 2, ty, C.ink, sc); ty += 9 * sc; }
    const host = String(proj.url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
    ctext(host.toUpperCase().slice(0, 40), x + w / 2, ty + 2, C.navy);
    const bw = Math.round((w - 30) / 2), by = ty + 14;
    button(x + 10, by, bw, bh, 'VISIT SITE', st.sel === 0, () => visit(proj), 1);
    button(x + 20 + bw, by, bw, bh, st.cardFrom === 'victory' ? 'BACK' : 'KEEP PLAYING', st.sel === 1, closeCard, 1);
    if (!phone) ctext('ENTER: SELECTED   ESC: ' + (st.cardFrom === 'victory' ? 'BACK' : 'KEEP PLAYING'), x + w / 2, y + h - 13, C.dk);
    else ctext('OPENS IN A NEW TAB', x + w / 2, y + h - 16, C.dk);
  }

  function drawTally(now) {
    dim(0, 0, W, FBH, 90);
    const s = st.stats, t = st.tallyT;
    const w = Math.min(W - 16, 250), h = 172, x = Math.round(W / 2 - w / 2), y = 14;
    panel(x, y, w, h, 'FLOOR ' + (st.floor + 1) + ' CLEARED');
    otext(st.lv.def.name, x + w / 2, y + 22, C.title, 2, C.ink);
    const fmt = (sec) => (sec / 60 | 0) + ':' + String(sec % 60 | 0).padStart(2, '0');
    const pct = (a, b) => (b ? Math.round(a / b * 100) : 100) + '%';
    const rows = [
      ['TIME', fmt(s.time) + '  PAR ' + fmt(st.lv.def.par)],
      ['BUGS SQUASHED', s.kills + '/' + s.killsTotal + '  ' + pct(s.kills, s.killsTotal)],
      ['SECRETS', s.secrets + '/' + s.secretsTotal],
      ['FLOPPIES', s.floppies + '/' + s.floppiesTotal],
      ['PROJECTS FOUND', s.projects + '/' + s.projectsTotal],
      ['BONUS', '+' + s.bonus],
    ];
    rows.forEach(([a, b], i) => {
      if (t < 0.25 + i * 0.3) return;
      text(a, x + 12, y + 46 + i * 14, C.ink);
      text(b, x + w - 12 - textWidth(b), y + 46 + i * 14, i === 4 && s.projects === s.projectsTotal ? hex('#1e8449') : C.navy);
    });
    if (t > 2.1) {
      const last = st.floor + 1 >= FLOORS.length;
      button(x + 30, y + h - 30, w - 60, 20, last ? 'LEAVE THE BUILDING' : 'TAKE THE STAIRS', true, nextFromTally);
    }
  }

  function drawDead(now) {
    tint(0, 0, W, FBH, hex('#0a0a30'), 170);
    otext('YOU FELL ASLEEP', W / 2, 40, C.cyan, 3, C.ink);
    ctext('AT YOUR DESK. AGAIN.', W / 2, 70, C.dim, 1);
    const zz = ((now / 400) | 0) % 3;
    text('Z', W / 2 + 60, 30 - zz * 3, hex('#7fb3e0'), 2); text('Z', W / 2 + 74, 18 - zz * 2, hex('#a9cdee'), 1);
    const bw = 150, x = Math.round(W / 2 - bw / 2);
    button(x, 96, bw, 22, 'RETRY FLOOR ' + (st.floor + 1), st.sel === 0, retryFloor);
    button(x, 124, bw, 22, 'QUIT TO TITLE', st.sel === 1, toTitle);
  }

  function drawVictory(now) {
    // back to the first floor for a calm backdrop
    tint(0, 0, W, FBH, hex('#080818'), 200);
    otext('YOU ESCAPED', W / 2, 8, C.title, 3, hex('#7a1020'));
    const fmt = (sec) => (sec / 60 | 0) + ':' + String(sec % 60 | 0).padStart(2, '0');
    ctext("IT'S " + (2 + ((st.totalTime / 3600) | 0)) + ':' + String(((st.totalTime / 60) | 0) % 60 + 7).padStart(2, '0').slice(-2) + ' AM. GO TO BED, PBOY.', W / 2, 34, C.dim);
    ctext('SCORE ' + st.p.score + '   TIME ' + fmt(st.totalTime), W / 2, 46, C.amber);
    ctext('ALL PROJECTS UNLOCKED. PICK ONE:', W / 2, 62, C.green);
    const list = [...PROJ.values()];
    const cols = 2, cw = Math.min(150, Math.floor((W - 24) / 2)), rh = phone ? 16 : 13;
    const x0 = Math.round(W / 2 - cw), y0 = 74;
    list.forEach((pr, i) => {
      const cx = x0 + (i % cols) * cw, cy = y0 + ((i / cols) | 0) * rh;
      const sel = st.victorySel === i;
      if (sel) fill(cx, cy - 2, cw - 4, rh - 1, C.sel);
      fill(cx + 3, cy, 7, 7, hex(pr.color || '#888888'));
      text(pr.name.toUpperCase(), cx + 14, cy, sel ? C.white : C.dim);
      st.buttons.push({ x: cx, y: cy - 2, w: cw - 4, h: rh - 1, action: () => showCard(pr, 'victory'), hover: () => { st.victorySel = i; } });
    });
    const by = y0 + Math.ceil(list.length / cols) * rh + 6;
    button(Math.round(W / 2 - 60), Math.min(FBH - 24, by), 120, 18, 'PLAY AGAIN', st.victorySel === list.length, () => { startFloor(0, true); });
  }

  function frame(now) {
    st.buttons = [];
    if (!st.lv) loadFloor(0);
    if (st.mode === 'title') { drawTitle(now); drawHudBlank(); return; }
    drawView();
    if (st.mode === 'play' || st.mode === 'pause' || st.mode === 'card') drawWeapon();
    drawHud();
    if (st.mode === 'play') { drawPlayOverlays(); drawTouch(); }
    else if (st.mode === 'pause') drawPause();
    else if (st.mode === 'card') drawCard();
    else if (st.mode === 'tally') drawTally(now);
    else if (st.mode === 'dead') drawDead(now);
    else if (st.mode === 'victory') drawVictory(now);
  }
  function drawHudBlank() { /* the title screen uses the full frame */ }

  // ------------------------------------------------------------------ input
  function activate(i) { const b = st.buttons[i]; if (b && b.action) { sfx('click2'); b.action(); st.dirty = true; } }

  function menuKey(code, count, sel, set, act) {
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowLeft') { set((sel + count - 1) % count); return true; }
    if (code === 'ArrowDown' || code === 'KeyS' || code === 'ArrowRight' || code === 'Tab') { set((sel + 1) % count); return true; }
    if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { act(sel); return true; }
    return false;
  }

  function codeOf(e) {
    if (e.code) return e.code;
    const k = e.key || '';
    const map = { ' ': 'Space', Enter: 'Enter', Escape: 'Escape', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', Control: 'ControlLeft', Shift: 'ShiftLeft', Alt: 'AltLeft', ',': 'Comma', '.': 'Period', Tab: 'Tab' };
    if (map[k]) return map[k];
    if (/^[a-z]$/i.test(k)) return 'Key' + k.toUpperCase();
    if (/^[0-9]$/.test(k)) return 'Digit' + k;
    return k;
  }

  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Comma', 'Period', 'Space', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'Enter', 'KeyF', 'Escape', 'KeyP', 'Digit1', 'Digit2']);

  function key(e) {
    const code = codeOf(e), down = e.type !== 'keyup';
    st.dirty = true;
    if (!down) { keys.delete(code); return GAME_KEYS.has(code) && st.mode === 'play'; }
    if (e.metaKey) return false;
    if (st.mode === 'play') {
      if (e.ctrlKey && !/^Control/.test(code) && code !== 'Space') return false; // leave Ctrl+R and friends to the browser
      if (!GAME_KEYS.has(code)) return false;
      keys.add(code);
      if (e.repeat) return true;
      if (code === 'Escape' || code === 'KeyP') pause();
      else if (code === 'Enter' || code === 'KeyF') use();
      else if (code === 'Digit1' && st.p.ammo > 0) st.p.weapon = 'mug';
      else if (code === 'Digit2') st.p.weapon = 'stapler';
      return true;
    }
    if (e.repeat && code !== 'ArrowUp' && code !== 'ArrowDown') return true;
    if (st.mode === 'title') {
      if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { startFloor(0, true); return true; }
      return false;
    }
    if (st.mode === 'pause') {
      if (code === 'Escape' || code === 'KeyP') { resume(); return true; }
      return menuKey(code, 3, st.pauseSel, (v) => { st.pauseSel = v; }, (i) => activate(i)) || true;
    }
    if (st.mode === 'card') {
      if (code === 'Escape' || code === 'Backspace') { closeCard(); return true; }
      if (code === 'KeyV') { visit(st.card); return true; }
      return menuKey(code, 2, st.sel, (v) => { st.sel = v; }, (i) => activate(i)) || true;
    }
    if (st.mode === 'tally') {
      if ((code === 'Enter' || code === 'Space' || code === 'Escape') && st.tallyT > 0.4) { if (st.tallyT < 2.1) st.tallyT = 2.2; else nextFromTally(); }
      return true;
    }
    if (st.mode === 'dead') {
      if (code === 'Escape') { toTitle(); return true; }
      return menuKey(code, 2, st.sel, (v) => { st.sel = v; }, (i) => activate(i)) || true;
    }
    if (st.mode === 'victory') {
      const n = PROJ.size + 1;
      if (code === 'Escape') { toTitle(); return true; }
      if (code === 'ArrowLeft' || code === 'ArrowRight') { const v = st.victorySel; if (v < PROJ.size) st.victorySel = Math.min(PROJ.size - 1, v ^ 1); return true; }
      if (code === 'ArrowUp') { st.victorySel = st.victorySel >= PROJ.size ? PROJ.size - 1 : Math.max(0, st.victorySel - 2); return true; }
      if (code === 'ArrowDown') { st.victorySel = st.victorySel + 2 >= PROJ.size ? PROJ.size : st.victorySel + 2; return true; }
      if (code === 'Enter' || code === 'Space') { const list = [...PROJ.values()]; if (st.victorySel < list.length) showCard(list[st.victorySel], 'victory'); else startFloor(0, true); return true; }
      return true;
    }
    return false;
  }

  function toFb(x, y) { return { x: (x - layout.ox) / layout.s, y: (y - layout.oy) / layout.s }; }
  function inCircle(q, c, pad = 4) { return Math.hypot(q.x - c.x, q.y - c.y) <= c.r + pad; }
  function inRect(q, b) { return q.x >= b.x && q.y >= b.y && q.x < b.x + b.w && q.y < b.y + b.h; }

  function pointer(type, x, y) {
    const q = toFb(x, y);
    st.dirty = true;
    if (st.mode === 'play') {
      if (type === 'down') {
        if (!input.touchUI) input.touchUI = true;
        if (inRect(q, pauseBtn())) { pause(); return true; }
        if (inCircle(q, useBtn())) { use(); return true; }
        if (q.y < VH && q.x < W * 0.45 && !inCircle(q, fireBtn())) {
          input.joy = { ox: q.x, oy: q.y, x: q.x, y: q.y, active: phone };
          if (!phone) input.firing = true; // a mouse click fires; dragging turns it into the stick
          return true;
        }
        if (q.y < VH) { input.firing = true; return true; }
        return true;
      }
      if (type === 'move') {
        if (input.joy) {
          input.joy.x = q.x; input.joy.y = q.y;
          if (!input.joy.active && Math.hypot(q.x - input.joy.ox, q.y - input.joy.oy) > 7) { input.joy.active = true; input.firing = false; }
        }
        return !!(input.joy || input.firing);
      }
      if (type === 'up' || type === 'leave') { input.joy = null; input.firing = false; return true; }
      return false;
    }
    if (type === 'move') {
      for (const b of st.buttons) if (b.hover && inRect(q, b)) b.hover();
      return false;
    }
    if (type !== 'down') return false;
    for (let i = st.buttons.length - 1; i >= 0; i--) {
      if (inRect(q, st.buttons[i])) {
        if (st.mode === 'tally' && st.tallyT < 2.1) { st.tallyT = 2.2; return true; }
        activate(i); return true;
      }
    }
    if (st.mode === 'tally') { if (st.tallyT < 2.1) st.tallyT = 2.2; return true; }
    return true;
  }

  // ------------------------------------------------------------------ app object
  loadFloor(0);
  try { env.setTitle && env.setTitle(META.title); } catch (e) { /* */ }

  return {
    preferredSize: { w: 640, h: 480 },
    resizable: true,
    wantsKeyboard: !phone,
    draw(ctx, rect, now) {
      ensureFb(rect);
      frame(now || 0);
      octx.putImageData(img, 0, 0);
      const s = Math.min(rect.w / W, rect.h / FBH);
      const dw = Math.round(W * s), dh = Math.round(FBH * s);
      const ox = rect.x + Math.floor((rect.w - dw) / 2), oy = rect.y + Math.floor((rect.h - dh) / 2);
      layout = { ox: ox - rect.x, oy: oy - rect.y, s: dw / W };
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (dw < rect.w || dh < rect.h) { ctx.fillStyle = '#000'; ctx.fillRect(rect.x, rect.y, rect.w, rect.h); }
      ctx.drawImage(canvas, 0, 0, W, FBH, ox, oy, dw, dh);
      ctx.restore();
      st.dirty = false; st.lastDraw = now;
    },
    update(now) {
      const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
      last = now;
      if (st.mode === 'play') { if (dt > 0) step(dt); return true; }
      if (st.mode === 'tally') { const was = st.tallyT; st.tallyT += dt; if (was < 2.4) { if (((was / 0.3) | 0) !== ((st.tallyT / 0.3) | 0)) sfx('click2'); return true; } }
      if (st.mode === 'title') return st.dirty || now - st.lastDraw > 66;
      if (st.mode === 'dead') return st.dirty || now - st.lastDraw > 200;
      // particles still settling behind a menu
      const blink = ((now / 500) | 0) !== st.blink; st.blink = (now / 500) | 0;
      return st.dirty || (blink && st.mode !== 'pause' && st.mode !== 'card' && st.mode !== 'victory');
    },
    pointer,
    key,
    focus(on) { if (!on) { pause(); keys.clear(); input.firing = false; input.joy = null; } st.dirty = true; last = 0; },
    destroy() { keys.clear(); fb = null; img = null; octx = null; canvas = null; zbuf = null; st.lv = null; st.things = []; st.enemies = []; },
    // for tests
    _debug: { st, keys, input, startFloor, step, use, fire, FLOORS, get W() { return W; } },
  };
}
