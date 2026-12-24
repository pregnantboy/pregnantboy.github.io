// pboy91: the OS shown on the CRT. Everything is drawn on a flat 2D canvas
// (1024x768) that the scene maps onto the curved glass. No dependencies.
//
// Coordinates: all layout is in "logical" units. One logical unit is
// k = scale * 1.25 canvas px, so the desktop at scale 1 is about 819x614,
// close to the 800x600 a real 90s CRT would run. Every rect is snapped to
// whole canvas px so edges stay crisp under the CRT shader.

const UI = '"Pixelify Sans", "Trebuchet MS", Verdana, sans-serif';
const MONO = '"VT323", "Lucida Console", "Courier New", monospace';

const C = {
  face: '#c0c0c0', lite: '#dfdfdf', white: '#ffffff', shadow: '#808080', black: '#000000',
  navy: '#000080', t1: '#000080', t2: '#1084d0', i1: '#808080', i2: '#b5b5b5',
  hover: '#d0d0d0', tip: '#ffffe1', text: '#000000', dim: '#555555',
};
const DOOR = { r: '#f25022', g: '#7fba00', b: '#00a4ef', y: '#ffb900' };
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const KINDS = {
  welcome: { title: 'Welcome', icon: 'door', w: 590, h: 356 },
  projects: { title: 'My Projects', icon: 'folder', w: 560, h: 440 },
  about: { title: 'About Ian.txt - Notepad', icon: 'notepad', w: 500, h: 400 },
  resume: { title: 'Resume.pdf', icon: 'pdf', w: 430, h: 262 },
  contact: { title: 'Contact', icon: 'card', w: 420, h: 236 },
  terminal: { title: 'PBOY-DOS Prompt', icon: 'dos', w: 620, h: 380 },
  mines: { title: 'Mines', icon: 'mine', w: 236, h: 318 },
  recycle: { title: 'Recycle Bin', icon: 'bin', w: 400, h: 250 },
};

const DESKTOP_ICONS = [
  { id: 'projects', label: 'My Projects', icon: 'folder', tip: 'Things I built' },
  { id: 'resume', label: 'Resume.pdf', icon: 'pdf', tip: 'The serious version' },
  { id: 'about', label: 'About Ian.txt', icon: 'notepad', tip: 'A little about me' },
  { id: 'contact', label: 'Contact', icon: 'card', tip: 'Say hi' },
  { id: 'terminal', label: 'PBOY-DOS', icon: 'dos', tip: 'For keyboard people' },
  { id: 'mines', label: 'Mines', icon: 'mine', tip: "Don't click the mines" },
  { id: 'recycle', label: 'Recycle Bin', icon: 'bin', tip: 'Nothing to see here' },
];

const TIPS = [
  'Prefer typing? Open PBOY-DOS and type help.',
  'Drag windows around by their title bar. Go on.',
  'Right-click a square in Mines to flag it. On a phone, hold it.',
  'Every window has its own link, so you can share /projects/kat.',
  'Leave me alone for 90 seconds. Something happens.',
];

// Classic cursors. B = black, W = white.
const CUR_ARROW = [
  'B...........', 'BB..........', 'BWB.........', 'BWWB........', 'BWWWB.......', 'BWWWWB......',
  'BWWWWWB.....', 'BWWWWWWB....', 'BWWWWWWWB...', 'BWWWWWWWWB..', 'BWWWWWWWWWB.', 'BWWWWWWBBBBB',
  'BWWWBWWB....', 'BWWBBWWB....', 'BWB..BWWB...', 'BB...BWWB...', 'B.....BWWB..', '......BWWB..', '.......BB...',
];
const CUR_HAND = [
  '.....BB.........', '....BWWB........', '....BWWB........', '....BWWB........', '....BWWB........',
  '....BWWBBB......', '....BWWBWWBBB...', '....BWWBWWBWWBB.', '.BB.BWWBWWBWWBWB', 'BWWBBWWWWWWWWBWB',
  'BWWWBWWWWWWWWWWB', '.BWWWWWWWWWWWWWB', '..BWWWWWWWWWWWWB', '..BWWWWWWWWWWWB.', '...BWWWWWWWWWWB.',
  '...BWWWWWWWWWB..', '....BWWWWWWWWB..', '....BWWWWWWWWB..', '....BBBBBBBBBB..',
];
const CUR_WAIT = [
  'BBBBBBBBBBB', 'BWWWWWWWWWB', '.BWWWWWWWB.', '.BWBBBBBWB.', '..BWBBBWB..', '...BWBWB...', '....BWB....',
  '....BWB....', '...BWWWB...', '..BWWBWWB..', '.BWWBBBWWB.', '.BWBBBBBWB.', 'BWBBBBBBBWB', 'BBBBBBBBBBB',
];

const GLYPH = {
  close: ['BB....BB', '.BB..BB.', '..BBBB..', '...BB...', '..BBBB..', '.BB..BB.', 'BB....BB'],
  min: ['........', '........', '........', '........', '........', 'BBBBBB..', 'BBBBBB..'],
  max: ['BBBBBBBBB', 'BBBBBBBBB', 'B.......B', 'B.......B', 'B.......B', 'B.......B', 'BBBBBBBBB'],
  restore: ['..BBBBBB', '..BBBBBB', '..B....B', 'BBBBBB.B', 'BBBBBB.B', 'B....BBB', 'B....B..', 'BBBBBB..'],
  right: ['B...', 'BB..', 'BBB.', 'BBBB', 'BBB.', 'BB..', 'B...'],
  left: ['...B', '..BB', '.BBB', 'BBBB', '.BBB', '..BB', '...B'],
  ext: ['..BBBBB', '....BBB', '...B.BB', '..B...B', '.B.....', 'B......', '.......'],
  up: ['...B...', '..BBB..', '.BBBBB.', 'BBBBBBB'],
  down: ['BBBBBBB', '.BBBBB.', '..BBB..', '...B...'],
};
const PDF_LETTERS = { P: ['111', '101', '111', '100', '100'], D: ['110', '101', '101', '101', '110'], F: ['111', '100', '110', '100', '100'] };
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
const MINE_DIGITS = {
  1: ['..XX..', '.XXX..', 'XXXX..', '..XX..', '..XX..', '..XX..', 'XXXXXX'],
  2: ['.XXXX.', 'XX..XX', '....XX', '..XXX.', '.XX...', 'XX....', 'XXXXXX'],
  3: ['XXXXX.', '....XX', '....XX', '.XXXX.', '....XX', '....XX', 'XXXXX.'],
  4: ['...XX.', '..XXX.', '.XXXX.', 'XX.XX.', 'XXXXXX', '...XX.', '...XX.'],
  5: ['XXXXXX', 'XX....', 'XXXXX.', '....XX', '....XX', 'XX..XX', '.XXXX.'],
  6: ['.XXXX.', 'XX....', 'XXXXX.', 'XX..XX', 'XX..XX', 'XX..XX', '.XXXX.'],
  7: ['XXXXXX', '....XX', '...XX.', '..XX..', '..XX..', '.XX...', '.XX...'],
  8: ['.XXXX.', 'XX..XX', 'XX..XX', '.XXXX.', 'XX..XX', 'XX..XX', '.XXXX.'],
};
const FLAG = ['....RB..', '..RRRB..', 'RRRRRB..', '..RRRB..', '....RB..', '.....B..', '...BBBB.', '.BBBBBBB'];
const MINE_COLORS = ['', '#0000ff', '#008000', '#ff0000', '#000080', '#800000', '#008080', '#000000', '#808080'];

function makeCanvas(w, h, ref) {
  const doc = (ref && ref.ownerDocument) || (typeof document !== 'undefined' ? document : null);
  let c = null;
  if (doc && doc.createElement) c = doc.createElement('canvas');
  else if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  c.width = w;
  c.height = h;
  return c;
}

function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  const r = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return '#' + r.map((v) => v.toString(16).padStart(2, '0')).join('');
}
// Pixelify Sans has fi/fl ligatures that read as a capital A. A zero width non-joiner breaks them.
const nolig = (s) => (s.indexOf('f') < 0 ? s : s.replace(/f(?=[fil])/g, 'f\u200C'));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const inR = (x, y, r) => r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

export class ScreenOS {
  constructor({ canvas, data = {}, audio = null, hooks = {} } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.CW = canvas.width || 1024;
    this.CH = canvas.height || 768;
    this.OWNER = data.OWNER || {};
    this.LINKS = data.LINKS || {};
    this.PROJECTS = data.PROJECTS || [];
    this.audio = audio;
    this.hooks = hooks || {};

    this.sceneCanvas = makeCanvas(this.CW, this.CH, canvas);
    this.g = this.sceneCanvas.getContext('2d');

    this.now = 0;
    this._phase = 'off';
    this.phaseStart = null;
    this.cues = [];
    this.windows = [];
    this.active = null;
    this.zTop = 0;
    this.hits = [];
    this.clipR = null;
    this.mouse = { x: -100, y: -100, visible: false };
    this.hoverId = null;
    this.hoverHit = null;
    this.hoverStart = 0;
    this.tip = null;
    this.press = null;
    this.drag = null;
    this.swallowUp = false;
    this.menu = null;
    this.dialog = null;
    this.saver = null;
    this.anims = [];
    this.lastInput = 0;
    this.busyUntil = 0;
    this.pendingRoute = null;
    this._route = '/';
    this._kb = false;
    this.tipIdx = 0;
    this.clock = '';
    this.clockCheck = 0;
    this.blinkPhase = -1;
    this.sceneDirty = true;
    this.cursorDirty = true;
    this.measureCache = new Map();
    this.wrapCache = new Map();
    this.iconCache = new Map();
    this.lastTitleClick = { id: null, t: 0 };

    this.setLayout({ scale: 1 });

    try {
      if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
        const done = () => this._fontsChanged();
        Promise.all([
          document.fonts.load('16px "Pixelify Sans"'),
          document.fonts.load('700 16px "Pixelify Sans"'),
          document.fonts.load('16px "VT323"'),
        ]).then(done, done);
        if (document.fonts.ready) document.fonts.ready.then(done, () => {});
      }
    } catch (e) { /* fonts are optional */ }
  }

  // ---------------------------------------------------------------- public

  get state() {
    const p = this._phase;
    if (p === 'resume' || p === 'restart') return p === 'resume' ? 'splash' : 'shutdown';
    if (p === 'safe') return 'shutdown';
    return p;
  }
  get route() { return this._route; }

  setLayout({ scale = 1, margin } = {}) {
    this.scale = scale;
    // black overscan border, in canvas px, so nothing important sits where the glass curves away
    if (typeof margin === 'number') this.m = Math.max(0, Math.round(margin));
    else if (this.m === undefined) this.m = 22;
    this.IW = this.CW - this.m * 2;
    this.IH = this.CH - this.m * 2;
    this.k = scale * 1.25;
    this.phone = scale >= 1.6;
    this.W = this.IW / this.k;
    this.H = this.IH / this.k;
    this.b = Math.max(1, Math.round(this.k * 1.2));
    this.B = this.b / this.k;
    const k = this.k;
    this.M = this.phone
      ? { taskH: 34, titleH: 25, tbW: 23, tbH: 20, cellW: 92, cellH: 78, menuItemH: 33, bannerW: 26,
          fs: { sm: Math.max(9, 22 / k), ui: Math.max(10.5, 25 / k), body: Math.max(11, 27 / k), h2: 14, h1: 19, mono: Math.max(13, 31 / k) } }
      : { taskH: 30, titleH: 21, tbW: 19, tbH: 17, cellW: 80, cellH: 74, menuItemH: 38, bannerW: 26,
          fs: { sm: 11, ui: 12, body: 13, h2: 16, h1: 24, mono: 18 } };
    this.measureCache.clear();
    this.wrapCache.clear();
    this.iconCache.clear();
    this.wall = null;
    this.sky = null;
    this.dither = null;
    for (const w of this.windows) this._placeForLayout(w);
    this.menu = null;
    this._invalidate();
  }

  boot({ fast = false } = {}) {
    this._resetDesktop();
    this._setPhase(fast ? 'resume' : 'post');
  }

  shutdown() {
    if (this._phase === 'off' || this._phase === 'shutdown' || this._phase === 'safe') return;
    this.menu = null;
    this.dialog = null;
    this.saver = null;
    this._setPhase('shutdown');
  }

  skip() {
    const p = this._phase;
    if (p === 'desktop' || p === 'shutdown' || p === 'restart' || p === 'safe') return;
    this._enterDesktop(this._phase !== 'resume');
  }

  open(route) {
    const r = String(route || '/');
    if (this._phase !== 'desktop') {
      this.pendingRoute = r;
      return true;
    }
    return this._openRoute(r, {});
  }

  pointer(type, x, y, button = 0) {
    if (type === 'leave') {
      this.mouse.visible = false;
      if (this.hoverId) { this.hoverId = null; this.hoverHit = null; this.sceneDirty = true; }
      this.tip = null;
      if (this.drag) this.drag = null;
      this.cursorDirty = true;
      return;
    }
    const lx = (x - this.m) / this.k, ly = (y - this.m) / this.k;
    this.mouse.x = lx; this.mouse.y = ly; this.mouse.visible = true;
    this.cursorDirty = true;

    if (this.saver) {
      if (type === 'down') { this._endSaver(); this.swallowUp = true; }
      else if (type === 'move' && Math.hypot(lx - this.saver.ax, ly - this.saver.ay) * this.k > 8) this._endSaver();
      else if (type === 'up' && this.swallowUp) this.swallowUp = false;
      this.lastInput = this.now;
      return;
    }
    this.lastInput = this.now;

    const ph = this._phase;
    if (ph === 'post' || ph === 'splash' || ph === 'resume') {
      if (type === 'down') { this.skip(); this.swallowUp = true; }
      return;
    }
    if (ph !== 'desktop') return;

    if (type === 'move') return this._move(lx, ly);
    if (type === 'down') return this._down(lx, ly, button);
    if (type === 'up') return this._up(lx, ly);
  }

  wheel(dx, dy) {
    if (this._phase !== 'desktop' || this.saver) return;
    const h = this._hitAt(this.mouse.x, this.mouse.y);
    const w = (h && h.win) || null;
    if (w && this._scrollBy(w, dy / this.k)) this.sceneDirty = true;
  }

  key(e) {
    if (!e) return;
    this.lastInput = this.now;
    const pd = () => { try { e.preventDefault && e.preventDefault(); } catch (er) { /* */ } };
    if (this.saver) { this._endSaver(); pd(); return; }
    const ph = this._phase;
    if (ph === 'post' || ph === 'splash' || ph === 'resume') { this.skip(); pd(); return; }
    if (ph !== 'desktop') return;
    const k = e.key;

    if (this.dialog) {
      if (k === 'Escape') this._dialogNo();
      else if (k === 'Enter') this._dialogYes();
      else if (k === 'ArrowUp' || k === 'ArrowDown') { this.dialog.choice = this.dialog.choice ? 0 : 1; this.sceneDirty = true; }
      pd();
      return;
    }
    if ((k === 'Escape' && e.ctrlKey) || k === 'Meta' || k === 'OS') {
      this.menu = this.menu ? null : { sub: false };
      this.sceneDirty = true;
      pd();
      return;
    }
    if (k === 'Escape' && this.menu) { this.menu = null; this.sceneDirty = true; pd(); return; }

    const w = this.active;
    if (w && !w.min && w.kind === 'terminal') {
      if (this._termKey(w, e)) pd();
      return;
    }
  }

  text(str) {
    if (this._phase !== 'desktop' || this.saver || !str) return;
    this.lastInput = this.now;
    const w = this.active;
    if (!w || w.min || w.kind !== 'terminal') return;
    for (const ch of String(str)) {
      if (ch === '\n' || ch === '\r') this._termEnter(w);
      else if (ch === '\b') this._termBack(w);
      else if (ch >= ' ') this._termInsert(w, ch);
    }
    this.sceneDirty = true;
  }

  update(now) {
    this.now = now;
    if (this.phaseStart === null) this.phaseStart = now;
    const t = now - this.phaseStart;

    while (this.cues.length && this.cues[0].t <= t) {
      const c = this.cues.shift();
      try { c.fn(); } catch (e) { /* keep booting */ }
    }

    const ph = this._phase;
    if (ph === 'post') {
      this.sceneDirty = true;
      if (t >= 2550) this._setPhase('splash');
    } else if (ph === 'splash') {
      this.sceneDirty = true;
      if (t >= 1850) this._enterDesktop(true);
    } else if (ph === 'resume') {
      this.sceneDirty = true;
      if (t >= 650) this._enterDesktop(false);
    } else if (ph === 'shutdown' || ph === 'restart') {
      this.sceneDirty = true;
      if (t >= 950) {
        if (ph === 'restart') { this._resetDesktop(); this._setPhase('post'); }
        else this._setPhase('safe');
      }
    } else if (ph === 'safe') {
      if (t >= 1150) this._setPhase('off');
    } else if (ph === 'desktop') {
      this._tickDesktop(now);
    }

    if (this.sceneDirty) {
      this._drawScene();
      this.sceneDirty = false;
      this.cursorDirty = true;
      if (this.rehover && this._phase === 'desktop') {
        // the layout changed under a still pointer (click opened something, scroll ended)
        this.rehover = false;
        const h = this.mouse.visible && !this.phone ? this._hitAt(this.mouse.x, this.mouse.y) : null;
        const id = h ? h.id : null;
        this.hoverHit = h;
        if (id !== this.hoverId) { this.hoverId = id; this.hoverStart = now; this.sceneDirty = true; }
      }
    }
    if (this.cursorDirty) {
      this._composite();
      this.cursorDirty = false;
      this._h('dirty');
    }
  }

  // --------------------------------------------------------------- helpers

  _a(name, ...args) { try { const a = this.audio; if (a && typeof a[name] === 'function') a[name](...args); } catch (e) { /* */ } }
  _h(name, ...args) { try { const h = this.hooks; if (h && typeof h[name] === 'function') return h[name](...args); } catch (e) { /* */ } return undefined; }
  _invalidate() { this.sceneDirty = true; this.cursorDirty = true; }
  _fontsChanged() {
    this.measureCache.clear();
    this.wrapCache.clear();
    this.iconCache.clear();
    this._invalidate();
  }

  _setPhase(p) {
    this._phase = p;
    this.phaseStart = null;
    this.cues = [];
    const cue = (t, fn) => this.cues.push({ t, fn });
    if (p === 'post') {
      const led = (on) => this._h('led', 'hdd', on);
      cue(1080, () => { led(true); this._a('seek', 4); });
      cue(1200, () => led(false));
      cue(1240, () => led(true));
      cue(1420, () => led(false));
      cue(1480, () => { led(true); this._a('seek', 2); });
      cue(1620, () => led(false));
      cue(1720, () => { led(true); this._a('seek', 6); });
      cue(1860, () => led(false));
      cue(1900, () => led(true));
      cue(2080, () => led(false));
      cue(2260, () => { led(true); this._a('seek', 3); });
      cue(2500, () => led(false));
    } else if (p === 'resume') {
      cue(60, () => { this._h('led', 'hdd', true); this._a('seek', 3); });
      cue(420, () => this._h('led', 'hdd', false));
    } else if (p === 'shutdown' || p === 'restart') {
      cue(100, () => { this._h('led', 'hdd', true); this._a('seek', 4); });
      cue(380, () => this._h('led', 'hdd', false));
      cue(480, () => this._h('led', 'hdd', true));
      cue(760, () => this._h('led', 'hdd', false));
    } else if (p === 'off') {
      this._h('led', 'hdd', false);
    }
    if (p !== 'desktop') this._wantKb(false);
    if (this.state !== this._lastState) { this._lastState = this.state; this._h('stateChange', this.state); }
    this._invalidate();
  }

  _resetDesktop() {
    this.windows = [];
    this.active = null;
    this.menu = null;
    this.dialog = null;
    this.saver = null;
    this.anims = [];
    this.drag = null;
    this.press = null;
    this.tip = null;
  }

  _enterDesktop(chime) {
    this._setPhase('desktop');
    this._h('led', 'hdd', false);
    this.lastInput = this.now;
    this.busyUntil = Infinity;
    if (chime) this._a('chime');
    const pending = this.pendingRoute;
    this.pendingRoute = null;
    this.cues.push({ t: 320, fn: () => {
      this.busyUntil = 0;
      if (pending && pending !== '/') {
        this._openWindow('welcome', { silent: true, noAnim: true });
        this._openRoute(pending, {});
      } else if (this.windows.length) {
        // something was opened (deep link, click) before Welcome arrived: slide it in underneath
        const prev = this.active;
        const wl = this._openWindow('welcome', { silent: true, noAnim: true });
        if (wl && prev && prev !== wl) { wl.z = 0; this._focus(prev); }
      } else {
        this._openWindow('welcome', {});
      }
    } });
  }

  // device px helpers (logical in, device out)
  X(v) { return Math.round(v * this.k + this.m); }
  fr(x, y, w, h, c) {
    const x0 = this.X(x), y0 = this.X(y);
    const x1 = this.X(x + w), y1 = this.X(y + h);
    if (x1 <= x0 || y1 <= y0) return;
    this.g.fillStyle = c;
    this.g.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  bevel(x, y, w, h, style) {
    const g = this.g, t = this.b;
    let x0 = this.X(x), y0 = this.X(y), x1 = this.X(x + w), y1 = this.X(y + h);
    const S = {
      raised: [[C.white, C.black], [C.lite, C.shadow]],
      window: [[C.lite, C.black], [C.white, C.shadow]],
      sunken: [[C.shadow, C.white], [C.black, C.lite]],
      pressed: [[C.black, C.white], [C.shadow, C.lite]],
      thin: [[C.shadow, C.white]],
      thinUp: [[C.white, C.shadow]],
      field: [[C.shadow, C.white], [C.black, C.lite]],
    }[style];
    for (const [tl, br] of S) {
      const ww = x1 - x0, hh = y1 - y0;
      g.fillStyle = br;
      g.fillRect(x0, y1 - t, ww, t);
      g.fillRect(x1 - t, y0, t, hh);
      g.fillStyle = tl;
      g.fillRect(x0, y0, ww - t, t);
      g.fillRect(x0, y0, t, hh - t);
      x0 += t; y0 += t; x1 -= t; y1 -= t;
    }
  }
  font(size, weight = 400, fam = UI) { return `${weight} ${Math.max(1, Math.round(size * this.k))}px ${fam}`; }
  tw(s, size, weight = 400, fam = UI) {
    const key = size + '|' + weight + '|' + fam + '|' + s;
    let v = this.measureCache.get(key);
    if (v === undefined) {
      this.g.font = this.font(size, weight, fam);
      v = this.g.measureText(fam === UI ? nolig(s) : s).width / this.k;
      if (this.measureCache.size > 4000) this.measureCache.clear();
      this.measureCache.set(key, v);
    }
    return v;
  }
  txt(s, x, y, size, color, o = {}) {
    const g = this.g;
    g.font = this.font(size, o.weight || 400, o.font || UI);
    g.fillStyle = color;
    g.textAlign = o.align || 'left';
    g.textBaseline = o.base || 'middle';
    g.fillText((o.font || UI) === UI ? nolig(s) : s, this.X(x), this.X(y));
  }
  wrap(s, maxW, size, weight = 400, fam = UI) {
    const key = maxW.toFixed(1) + '|' + size + '|' + weight + '|' + fam + '|' + s;
    const hit = this.wrapCache.get(key);
    if (hit) return hit;
    const out = [];
    for (const para of String(s).split('\n')) {
      const words = para.split(' ');
      let cur = '';
      for (const wd of words) {
        const test = cur ? cur + ' ' + wd : wd;
        if (!cur || this.tw(test, size, weight, fam) <= maxW) cur = test;
        else { out.push(cur); cur = wd; }
      }
      out.push(cur);
    }
    if (this.wrapCache.size > 800) this.wrapCache.clear();
    this.wrapCache.set(key, out);
    return out;
  }
  para(s, x, y, maxW, size, color, o = {}) {
    const lh = size * (o.lh || 1.45);
    const lines = this.wrap(s, maxW, size, o.weight || 400, o.font || UI);
    for (let i = 0; i < lines.length; i++) this.txt(lines[i], x, y + lh * i + lh / 2, size, color, o);
    return y + lh * lines.length;
  }
  ellipsis(s, maxW, size, weight = 400) {
    if (this.tw(s, size, weight) <= maxW) return s;
    let lo = 0, hi = s.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.tw(s.slice(0, mid) + '...', size, weight) <= maxW) lo = mid; else hi = mid - 1;
    }
    return s.slice(0, lo) + '...';
  }
  glyph(rows, cx, cy, color, gp) {
    // draws a bitmap glyph centred on logical (cx, cy) with device pixel size gp
    const g = this.g;
    gp = gp || this.b;
    const gw = rows[0].length * gp, gh = rows.length * gp;
    const ox = Math.round(cx * this.k + this.m - gw / 2), oy = Math.round(cy * this.k + this.m - gh / 2);
    g.fillStyle = color;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) if (row[c] !== '.') g.fillRect(ox + c * gp, oy + r * gp, gp, gp);
    }
  }
  bmp(rows, cx, cy, gp, pal) {
    const g = this.g;
    const gw = rows[0].length * gp, gh = rows.length * gp;
    const ox = Math.round(cx * this.k + this.m - gw / 2), oy = Math.round(cy * this.k + this.m - gh / 2);
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const col = pal[row[c]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(ox + c * gp, oy + r * gp, gp, gp);
      }
    }
  }
  pushClip(x, y, w, h) {
    const g = this.g;
    g.save();
    g.beginPath();
    g.rect(this.X(x), this.X(y), this.X(x + w) - this.X(x), this.X(y + h) - this.X(y));
    g.clip();
    this._clipStack = this._clipStack || [];
    this._clipStack.push(this.clipR);
    if (this.clipR) {
      const a = this.clipR;
      const nx = Math.max(a.x, x), ny = Math.max(a.y, y);
      this.clipR = { x: nx, y: ny, w: Math.max(0, Math.min(a.x + a.w, x + w) - nx), h: Math.max(0, Math.min(a.y + a.h, y + h) - ny) };
    } else this.clipR = { x, y, w, h };
  }
  popClip() {
    this.g.restore();
    this.clipR = this._clipStack.pop();
  }
  hit(x, y, w, h, o) {
    if (this.clipR) {
      const c = this.clipR;
      const nx = Math.max(c.x, x), ny = Math.max(c.y, y);
      const nw = Math.min(c.x + c.w, x + w) - nx, nh = Math.min(c.y + c.h, y + h) - ny;
      if (nw <= 0 || nh <= 0) return;
      x = nx; y = ny; w = nw; h = nh;
    }
    o.x = x; o.y = y; o.w = w; o.h = h;
    this.hits.push(o);
  }
  _hitAt(x, y) {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h;
    }
    return null;
  }
  hot(id) { return this.hoverId === id; }
  down(id) { return !!(this.press && this.press.id === id && this.hoverId === id && !this.press.cancel); }

  // ---------------------------------------------------------------- icons

  _icon(name, size) {
    const dev = Math.max(1, Math.round(size * this.k));
    const key = name + '@' + dev;
    let c = this.iconCache.get(key);
    if (c) return c;
    // paint at a 32 grid. Small sizes are painted big then smoothed down.
    const paintDev = size < 24 ? Math.max(dev, Math.round(32 * this.k)) : dev;
    c = makeCanvas(paintDev, paintDev, this.canvas);
    const x = c.getContext('2d');
    const u = paintDev / 32;
    const p = {
      x,
      r(px, py, pw, ph, col) {
        const x0 = Math.round(px * u), y0 = Math.round(py * u);
        const x1 = Math.round((px + pw) * u), y1 = Math.round((py + ph) * u);
        if (x1 <= x0 || y1 <= y0) return;
        x.fillStyle = col;
        x.fillRect(x0, y0, x1 - x0, y1 - y0);
      },
      u,
    };
    this._paintIcon(name, p);
    if (paintDev !== dev) {
      const s = makeCanvas(dev, dev, this.canvas);
      const sx = s.getContext('2d');
      sx.imageSmoothingEnabled = true;
      sx.drawImage(c, 0, 0, dev, dev);
      c = s;
    }
    this.iconCache.set(key, c);
    return c;
  }
  icon(name, x, y, size = 32) {
    const c = this._icon(name, size);
    this.g.drawImage(c, this.X(x), this.X(y));
  }

  _paintIcon(name, p) {
    const O = '#1e1e1e';
    if (name.startsWith('proj:')) return this._paintProject(name.slice(5), p);
    switch (name) {
      case 'door':
        this._door((a, b, c, d, col) => p.r(a, b, c, d, col), 7, 2, 28);
        break;
      case 'folder': {
        const OL = '#5a4300', BODY = '#ffd84d', LIGHT = '#fff3b3', DARK = '#d4a514', BACK = '#e9b92c';
        p.r(2, 6, 12, 4, OL); p.r(2, 9, 27, 20, OL);
        p.r(3, 7, 10, 3, BACK); p.r(3, 10, 25, 18, BACK);
        p.r(6, 9, 20, 9, '#7a7a7a'); p.r(7, 10, 18, 8, '#ffffff');
        p.r(9, 12, 12, 1, '#9db0c8'); p.r(9, 14, 9, 1, '#9db0c8');
        p.r(1, 15, 30, 14, OL); p.r(2, 16, 28, 12, BODY);
        p.r(2, 16, 28, 1, LIGHT); p.r(2, 16, 1, 12, LIGHT); p.r(2, 27, 28, 1, DARK); p.r(29, 16, 1, 12, DARK);
        break;
      }
      case 'pdf': {
        const OL = '#3a3a3a';
        p.r(6, 2, 15, 28, OL); p.r(20, 8, 7, 22, OL);
        p.r(7, 3, 13, 26, '#ffffff'); p.r(20, 9, 6, 20, '#ffffff');
        for (let i = 0; i < 6; i++) { p.r(20 + i, 2 + i, 1, 1, OL); p.r(20, 3 + i, i, 1, '#d6d6d6'); }
        p.r(20, 8, 6, 1, OL);
        p.r(9, 6, 8, 1, '#a0a0a0'); p.r(9, 9, 14, 1, '#a0a0a0'); p.r(9, 12, 12, 1, '#a0a0a0'); p.r(9, 15, 14, 1, '#a0a0a0');
        p.r(3, 18, 21, 10, '#7a0e0e'); p.r(4, 19, 19, 8, '#e03a2e'); p.r(4, 19, 19, 1, '#f37a6e');
        let lx = 6;
        for (const L of 'PDF') {
          const rows = PDF_LETTERS[L];
          for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (rows[r][c] === '1') p.r(lx + c, 21 + r, 1, 1, '#ffffff');
          lx += 5;
        }
        break;
      }
      case 'notepad': {
        p.r(5, 4, 22, 27, '#3a3a3a'); p.r(6, 5, 20, 25, '#ffffff');
        p.r(5, 4, 22, 5, '#1c5fb8'); p.r(6, 5, 20, 1, '#5b93dd');
        for (let i = 0; i < 5; i++) { p.r(8 + i * 4, 1, 2, 6, '#5a5a5a'); p.r(8 + i * 4, 1, 1, 5, '#b0b0b0'); }
        for (let i = 0; i < 6; i++) p.r(9, 12 + i * 3, i === 5 ? 9 : 14, 1, '#8aa0b8');
        p.r(26, 6, 1, 24, '#9a9a9a');
        break;
      }
      case 'card': {
        p.r(5, 27, 22, 3, '#555555'); p.r(6, 27, 20, 1, '#8a8a8a');
        p.r(9, 23, 2, 5, '#444444'); p.r(21, 23, 2, 5, '#444444');
        p.r(2, 6, 28, 19, O); p.r(3, 7, 26, 17, '#fffbea'); p.r(3, 7, 26, 3, '#e8c25a');
        p.r(8, 12, 6, 6, '#2f5f9a'); p.r(7, 13, 8, 4, '#2f5f9a'); p.r(9, 13, 2, 2, '#6b97cf');
        p.r(6, 19, 10, 4, '#2f5f9a'); p.r(7, 18, 8, 1, '#2f5f9a');
        p.r(18, 13, 9, 1, '#7a7a7a'); p.r(18, 16, 9, 1, '#7a7a7a'); p.r(18, 19, 6, 1, '#7a7a7a');
        break;
      }
      case 'dos': {
        p.r(2, 4, 28, 25, '#2a2a2a'); p.r(3, 5, 26, 23, C.face); p.r(3, 5, 26, 1, '#ffffff');
        p.r(4, 6, 24, 4, '#000080'); p.r(24, 7, 3, 2, C.face);
        p.r(4, 11, 24, 15, '#000000');
        const gp = [[6, 14], [7, 15], [8, 16], [7, 17], [6, 18]];
        for (const [a, b] of gp) p.r(a, b, 1, 1, '#d0d0d0');
        p.r(10, 18, 4, 1, '#ffffff');
        p.r(16, 14, 8, 1, '#7a7a7a'); p.r(16, 16, 6, 1, '#7a7a7a');
        break;
      }
      case 'mine': {
        p.r(2, 2, 28, 28, '#808080'); p.r(2, 2, 27, 27, '#ffffff'); p.r(3, 3, 26, 26, C.face);
        for (let dy = -6; dy <= 6; dy++) { const w = Math.round(Math.sqrt(42.25 - dy * dy)); p.r(16 - w, 16 + dy, w * 2, 1, '#000000'); }
        p.r(15, 6, 2, 20, '#000000'); p.r(6, 15, 20, 2, '#000000');
        p.r(9, 9, 2, 2, '#000000'); p.r(21, 9, 2, 2, '#000000'); p.r(9, 21, 2, 2, '#000000'); p.r(21, 21, 2, 2, '#000000');
        p.r(12, 12, 3, 3, '#ffffff');
        break;
      }
      case 'bin': {
        p.r(6, 5, 20, 4, '#3a3a3a'); p.r(7, 6, 18, 2, '#d8d8d8');
        for (let y = 9; y < 28; y++) {
          const ins = Math.floor((y - 9) / 7);
          p.r(7 + ins, y, 18 - ins * 2, 1, '#3a3a3a');
          p.r(8 + ins, y, 16 - ins * 2, 1, (y - 9) % 4 === 3 ? '#9a9a9a' : '#eeeeee');
        }
        for (let x = 11; x < 23; x += 3) p.r(x, 10, 1, 17, '#a8a8a8');
        p.r(9, 28, 14, 1, '#3a3a3a');
        break;
      }
      case 'monitor': {
        p.r(3, 3, 26, 20, '#2a2a2a'); p.r(4, 4, 24, 18, '#d8d2c0'); p.r(6, 6, 20, 14, '#1a1a1a');
        p.r(7, 7, 6, 2, '#3b5b7a');
        p.r(11, 23, 10, 3, '#a8a290'); p.r(7, 26, 18, 3, '#2a2a2a'); p.r(8, 26, 16, 2, '#cfc9b6');
        break;
      }
      case 'github': {
        for (let dy = -15; dy <= 15; dy += 1) { const w = Math.round(Math.sqrt(240 - dy * dy)); p.r(16 - w, 16 + dy, w * 2, 1, '#1f2328'); }
        p.r(10, 9, 12, 11, '#ffffff'); p.r(9, 11, 14, 7, '#ffffff');
        p.r(9, 6, 3, 4, '#ffffff'); p.r(20, 6, 3, 4, '#ffffff');
        p.r(12, 20, 8, 6, '#ffffff'); p.r(6, 21, 6, 2, '#ffffff'); p.r(6, 19, 2, 3, '#ffffff');
        p.r(12, 13, 2, 3, '#1f2328'); p.r(18, 13, 2, 3, '#1f2328');
        break;
      }
      case 'linkedin': {
        p.r(2, 3, 28, 26, '#0a66c2'); p.r(3, 2, 26, 28, '#0a66c2');
        p.r(7, 13, 4, 12, '#ffffff'); p.r(7, 7, 4, 4, '#ffffff');
        p.r(14, 13, 4, 12, '#ffffff'); p.r(14, 13, 8, 3, '#ffffff'); p.r(20, 14, 4, 11, '#ffffff'); p.r(18, 13, 4, 2, '#ffffff');
        break;
      }
      case 'bulb': {
        for (let dy = -8; dy <= 8; dy++) { const w = Math.round(Math.sqrt(81 - dy * dy)); p.r(16 - w, 12 + dy, w * 2, 1, '#3a3000'); }
        for (let dy = -7; dy <= 7; dy++) { const w = Math.round(Math.sqrt(64 - dy * dy)) - 1; if (w > 0) p.r(16 - w, 12 + dy, w * 2, 1, '#ffe14d'); }
        p.r(12, 8, 3, 3, '#fffbd6');
        p.r(12, 21, 8, 7, '#3a3a3a'); p.r(13, 22, 6, 5, '#a8a8a8'); p.r(13, 24, 6, 1, '#6a6a6a'); p.r(14, 28, 4, 2, '#3a3a3a');
        break;
      }
      case 'speaker': {
        p.r(4, 12, 7, 8, '#1a1a1a'); p.r(5, 13, 5, 6, '#e0e0e0');
        for (let i = 0; i < 7; i++) p.r(11 + i, 11 - i, 1, 10 + i * 2, '#1a1a1a');
        for (let i = 0; i < 6; i++) p.r(11 + i, 12 - i, 1, 8 + i * 2, '#e0e0e0');
        p.r(21, 12, 2, 8, '#1a1a1a'); p.r(25, 9, 2, 14, '#1a1a1a'); p.r(23, 10, 2, 2, '#1a1a1a'); p.r(23, 20, 2, 2, '#1a1a1a');
        break;
      }
      case 'speakerOff': {
        p.r(4, 12, 7, 8, '#1a1a1a'); p.r(5, 13, 5, 6, '#e0e0e0');
        for (let i = 0; i < 7; i++) p.r(11 + i, 11 - i, 1, 10 + i * 2, '#1a1a1a');
        for (let i = 0; i < 6; i++) p.r(11 + i, 12 - i, 1, 8 + i * 2, '#e0e0e0');
        for (let i = 0; i < 9; i++) { p.r(20 + i, 11 + i, 3, 2, '#d01010'); p.r(28 - i, 11 + i, 3, 2, '#d01010'); }
        break;
      }
      default:
        p.r(4, 4, 24, 24, '#808080');
    }
  }

  _paintProject(id, p) {
    const pr = this.PROJECTS.find((q) => q.id === id) || { name: '?', color: '#808080' };
    const col = pr.color || '#808080';
    const out = mix(col, '#000000', 0.65), lite = mix(col, '#ffffff', 0.4), dark = mix(col, '#000000', 0.3);
    p.r(4, 2, 24, 28, out); p.r(2, 4, 28, 24, out); p.r(3, 3, 26, 26, out);
    p.r(4, 3, 24, 26, col); p.r(3, 4, 26, 24, col);
    p.r(4, 3, 24, 2, lite); p.r(3, 4, 2, 24, lite);
    p.r(4, 27, 24, 2, dark); p.r(27, 4, 2, 24, dark);
    const x = p.x, u = p.u;
    const letter = (pr.name || '?')[0].toUpperCase();
    x.font = `700 ${Math.round(19 * u)}px ${UI}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = out;
    x.fillText(letter, Math.round(16 * u + u), Math.round(16.5 * u + u));
    x.fillStyle = '#ffffff';
    x.fillText(letter, Math.round(16 * u), Math.round(16.5 * u));
  }

  // the door logo. f(x, y, w, h, color) fills a rect in whatever space we are in.
  _door(f, x, y, h, o = {}) {
    const w = h * 0.68;
    const fc = o.frame || '#232323', lc = o.leaf || '#ffffff';
    const fw = Math.max(h * 0.075, 1);
    f(x, y, w, h, fc);
    f(x + fw, y + fw, w - fw * 2, h - fw, lc);
    const m = h * 0.07, gx = h * 0.07, gy = h * 0.11;
    const ix = x + fw + m, iy = y + fw + m, iw = w - fw * 2 - m * 2, ih = h - fw - m * 2;
    const pw = (iw - gx) / 2, ph = (ih - gy) / 2;
    f(ix, iy, pw, ph, DOOR.r);
    f(ix + pw + gx, iy, pw, ph, DOOR.g);
    f(ix, iy + ph + gy, pw, ph, DOOR.b);
    f(ix + pw + gx, iy + ph + gy, pw, ph, DOOR.y);
    const ks = Math.max(h * 0.1, 1);
    const kx = ix + iw - ks * 1.1, ky = iy + ph + (gy - ks) / 2;
    f(kx, ky, ks, ks, '#6b4e0e');
    f(kx, ky, ks * 0.7, ks * 0.7, '#f3c64a');
  }
  door(x, y, h, o) { this._door((a, b, c, d, col) => this.fr(a, b, c, d, col), x, y, h, o); }

  // ----------------------------------------------------------- compositing

  _composite() {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.drawImage(this.sceneCanvas, 0, 0);
    if (!this.mouse.visible || this.saver) return;
    const ph = this._phase;
    if (ph === 'off' || ph === 'safe') return;
    let kind = 'arrow';
    if (ph !== 'desktop') kind = 'wait';
    else if (this.drag) kind = 'arrow';
    else if (this.now < this.busyUntil) kind = 'busy';
    else if (this.hoverHit && this.hoverHit.cursor === 'hand') kind = 'hand';
    const cp = Math.max(1, Math.round(this.k * 1.3));
    const mx = Math.round(this.mouse.x * this.k + this.m), my = Math.round(this.mouse.y * this.k + this.m);
    const draw = (rows, ox, oy, s) => {
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === '.') continue;
          c.fillStyle = ch === 'B' ? '#000000' : '#ffffff';
          c.fillRect(ox + i * s, oy + r * s, s, s);
        }
      }
    };
    if (kind === 'hand') draw(CUR_HAND, mx - 5 * cp, my, cp);
    else if (kind === 'wait') draw(CUR_WAIT, mx - 5 * cp, my - 7 * cp, cp);
    else {
      draw(CUR_ARROW, mx, my, cp);
      if (kind === 'busy') draw(CUR_WAIT, mx + 10 * cp, my + 9 * cp, Math.max(1, Math.round(cp * 0.75)));
    }
  }

  _drawScene() {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = false;
    this.hits.length = 0;
    this.clipR = null;
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.CW, this.CH);
    g.save();
    g.beginPath();
    g.rect(this.m, this.m, this.IW, this.IH);
    g.clip();
    const t = this.phaseStart === null ? 0 : this.now - this.phaseStart;
    switch (this._phase) {
      case 'post': this._drawPost(t); break;
      case 'splash': this._drawSplash(t); break;
      case 'resume': this._drawResume(t); break;
      case 'shutdown': case 'restart': this._drawShutdown(t); break;
      case 'safe': this._drawSafe(); break;
      case 'desktop': this._drawDesktop(); break;
      default: g.fillStyle = '#000'; g.fillRect(0, 0, this.CW, this.CH);
    }
    if (this.saver) this._drawSaver();
    g.restore();
  }

  // ------------------------------------------------------------------ boot

  _postSize(lines) {
    let maxW = 0;
    for (const l of lines) maxW = Math.max(maxW, this.tw(l, 20, 400, MONO));
    const avail = this.W - 64;
    return clamp(20 * avail / Math.max(1, maxW), 12, 22);
  }

  _drawPost(t) {
    const g = this.g;
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.CW, this.CH);
    const grey = '#c4c4c4', white = '#ffffff';
    const nNew = this.PROJECTS.filter((p) => p.tag === 'new').length;
    const nOld = this.PROJECTS.length - nNew;
    const longest = ['ChenBIOS v4.51PG, A Sleep Schedule Enemy', 'Detecting Primary Master ..... PBOY HDD 540MB', 'Press DEL to enter SETUP, or any key to skip'];
    const fs = this._postSize(longest);
    const lh = fs * 1.12;
    const x0 = 30, y0 = 30;
    const L = (s, row, col = grey) => this.txt(s, x0, y0 + row * lh + lh / 2, fs, col, { font: MONO });
    const dots = (tt, start) => '.'.repeat(clamp(Math.floor((tt - start) / 40), 0, 5));

    // door logo top right, like the old Energy Star badge
    const dh = fs * 3.3;
    this.door(this.W - 30 - dh * 0.68, y0 + 2, dh, { frame: '#5a5a5a' });
    this.txt('Chen Corp', this.W - 30 - dh * 0.34, y0 + dh + fs * 0.7, fs * 0.8, '#8a8a8a', { font: MONO, align: 'center' });

    if (t > 60) {
      L('ChenBIOS v4.51PG, A Sleep Schedule Enemy', 0, white);
      L('Copyright (C) 1991-2026, Chen Corp.', 1);
    }
    if (t > 240) L('PBOY91 Main Processor : Pentium-ish 133MHz', 3);
    if (t > 340) {
      const kb = Math.min(640, Math.floor(clamp((t - 340) / 620, 0, 1) * 640 / 16) * 16);
      L('Memory Test : ' + String(kb).padStart(4, ' ') + 'K' + (kb >= 640 ? ' OK' : ''), 4);
      if (kb >= 640 && t > 1000) L('(640K ought to be enough for anybody)', 5, '#8a8a8a');
    }
    if (t > 1080) L('Detecting Primary Master ..' + dots(t, 1080) + (t > 1420 ? ' PBOY HDD 540MB' : ''), 7);
    if (t > 1480) L('Detecting Primary Slave  ..' + dots(t, 1480) + (t > 1620 ? ' CD-ROM 4X' : ''), 8);
    if (t > 1720) L('Detecting projects ........' + dots(t, 1720) + (t > 2080 ? ` ${nNew} new, ${nOld} archived` : ''), 9);
    if (t > 2260) {
      const blink = Math.floor(t / 250) % 2 === 0 ? '_' : ' ';
      L('Starting pboy91...' + blink, 11, white);
    }
    // footer
    const fy = this.H - 30 - lh * 2;
    this.txt('Press DEL to enter SETUP, or any key to skip', x0, fy + lh / 2, fs, grey, { font: MONO });
    this.txt('12/24/91-i2AM-PBOY91-00', x0, fy + lh * 1.5, fs, '#8a8a8a', { font: MONO });
  }

  _buildSky() {
    const CW = this.IW, CH = this.IH;
    const c = makeCanvas(CW, CH, this.canvas);
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, CH);
    gr.addColorStop(0, '#0f4fb5');
    gr.addColorStop(0.6, '#4b8fe0');
    gr.addColorStop(1, '#a9cdf5');
    x.fillStyle = gr;
    x.fillRect(0, 0, CW, CH);
    // soft clouds, seeded so they never jump
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const cx = rnd() * CW, cy = CH * (0.15 + rnd() * 0.8), r = CW * (0.05 + rnd() * 0.1);
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, 'rgba(255,255,255,0.42)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = rg;
      x.save();
      x.translate(cx, cy);
      x.scale(1.9, 0.6);
      x.translate(-cx, -cy);
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    return c;
  }

  _logo(cx, cy, size, sub) {
    // door + trail + wordmark, centred on (cx, cy). size = wordmark px
    const dh = size * 1.55;
    const dw = dh * 0.68;
    const wordW = this.tw('pboy91', size, 700);
    const gap = size * 0.35;
    const total = dw + gap + wordW;
    const x0 = cx - total / 2 + size * 0.25;
    const dy = cy - dh / 2;
    // motion trail, a nod to a certain flag
    const sq = dh * 0.13;
    for (let i = 0; i < 4; i++) {
      const a = 0.85 - i * 0.2;
      const s = sq * (1 - i * 0.16);
      const tx = x0 - (i + 1) * sq * 1.45;
      this.g.globalAlpha = a;
      this.fr(tx, dy + dh * 0.22, s, s, i % 2 ? DOOR.g : DOOR.r);
      this.fr(tx, dy + dh * 0.62, s, s, i % 2 ? DOOR.y : DOOR.b);
    }
    this.g.globalAlpha = 0.35;
    this.fr(x0 + dh * 0.05, dy + dh * 0.06, dw, dh, '#000');
    this.g.globalAlpha = 1;
    this.door(x0, dy, dh);
    const tx = x0 + dw + gap;
    this.txt('Chen Corp', tx + 3, dy + size * 0.12, size * 0.26, '#ffffff', { weight: 600 });
    this.txt('pboy91', tx + size * 0.05, cy + size * 0.08 + size * 0.05, size, '#00000066', { weight: 700 });
    this.txt('pboy91', tx, cy + size * 0.08, size, '#ffffff', { weight: 700 });
    if (sub) this.txt(sub, tx + 3, dy + dh + size * 0.12, size * 0.25, '#ffffff', { weight: 600 });
  }

  _drawSplash(t) {
    const g = this.g;
    if (!this.sky) this.sky = this._buildSky();
    g.drawImage(this.sky, this.m, this.m);
    const size = this.phone ? 58 : 76;
    this._logo(this.W / 2, this.H * 0.44, size, 'It works on my machine.');
    // moving strip
    const sh = this.phone ? 10 : 12;
    const y = this.H - sh;
    const X0 = this.m, Y0 = this.X(y), H0 = this.m + this.IH - Y0;
    const off = ((t / 1400) % 1) * this.IW;
    const gr = g.createLinearGradient(this.m - off, 0, this.m + this.IW * 2 - off, 0);
    const cols = [DOOR.r, DOOR.y, DOOR.g, DOOR.b, DOOR.r, DOOR.y, DOOR.g, DOOR.b, DOOR.r];
    cols.forEach((c, i) => gr.addColorStop(i / (cols.length - 1), c));
    g.fillStyle = gr;
    g.fillRect(X0, Y0, this.IW, H0);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(X0, Y0, this.IW, this.b);
  }

  _drawResume(t) {
    const g = this.g;
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.CW, this.CH);
    const fs = this.phone ? 20 : 26;
    const dots = '.'.repeat(1 + (Math.floor(t / 150) % 3));
    this.txt('Resuming pboy91' + dots.padEnd(3, ' '), this.W / 2 - this.tw('Resuming pboy91...', fs, 400, MONO) / 2, this.H / 2, fs, '#c4c4c4', { font: MONO });
    const bw = this.phone ? 200 : 260, bh = 10;
    const bx = this.W / 2 - bw / 2, by = this.H / 2 + fs;
    this.fr(bx, by, bw, bh, '#2a2a2a');
    this.fr(bx, by, bw * clamp(t / 560, 0, 1), bh, '#c4c4c4');
  }

  _drawShutdown(t) {
    const g = this.g;
    if (!this.sky) this.sky = this._buildSky();
    g.drawImage(this.sky, this.m, this.m);
    g.fillStyle = 'rgba(0,0,20,0.35)';
    g.fillRect(0, 0, this.CW, this.CH);
    const size = this.phone ? 50 : 64;
    this._logo(this.W / 2, this.H * 0.4, size, null);
    const msg = this._phase === 'restart' ? 'pboy91 is restarting...' : 'pboy91 is shutting down...';
    const fs = this.phone ? 15 : 20;
    this.txt(msg, this.W / 2, this.H * 0.66, fs, '#ffffff', { align: 'center', weight: 600 });
    this.txt('Saving your unsaved side projects', this.W / 2, this.H * 0.66 + fs * 1.5, fs * 0.7, '#dbe8ff', { align: 'center' });
  }

  _drawSafe() {
    const g = this.g;
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.CW, this.CH);
    const fs = this.phone ? 24 : 34;
    const orange = '#f08a24';
    this.txt("It's now safe to turn off", this.W / 2, this.H / 2 - fs * 0.7, fs, orange, { align: 'center', weight: 700 });
    this.txt('your computer.', this.W / 2, this.H / 2 + fs * 0.7, fs, orange, { align: 'center', weight: 700 });
  }

  // --------------------------------------------------------------- desktop

  _tickDesktop(now) {
    // clock
    if (now >= this.clockCheck) {
      this.clockCheck = now + 1000;
      const c = this._clockText();
      if (c !== this.clock) { this.clock = c; this.sceneDirty = true; }
    }
    if (this.anims.length) {
      this.sceneDirty = true;
      for (let i = this.anims.length - 1; i >= 0; i--) {
        const a = this.anims[i];
        if (now - a.start >= a.dur) {
          this.anims.splice(i, 1);
          if (a.done) a.done();
        }
      }
    }
    if (this.busyUntil && now >= this.busyUntil && this.busyUntil !== Infinity) { this.busyUntil = 0; this.cursorDirty = true; }
    // tooltips
    if (!this.tip && !this.phone && !this.menu && this.hoverHit && this.hoverHit.tip && !this.press && now - this.hoverStart > 600 && this.mouse.visible) {
      this.tip = { text: typeof this.hoverHit.tip === 'function' ? this.hoverHit.tip() : this.hoverHit.tip, x: this.mouse.x, y: this.mouse.y };
      this.sceneDirty = true;
    }
    // blinking DOS cursor
    const term = this.active && this.active.kind === 'terminal' && !this.active.min ? this.active : null;
    if (term) {
      const ph = Math.floor((now - (term.data.lastKey || 0)) / 530) % 2;
      if (ph !== this.blinkPhase) { this.blinkPhase = ph; this.sceneDirty = true; }
    }
    // mines timer + long press
    const mw = this._win('mines');
    if (mw && mw.data.state === 'playing') {
      const el = Math.min(999, Math.floor((now - mw.data.start) / 1000));
      if (el !== mw.data.elapsed) { mw.data.elapsed = el; this.sceneDirty = true; }
    }
    if (this.press && this.press.hit && this.press.hit.onLong && !this.press.cancel && !this.press.longDone && now - this.press.t > 450) {
      this.press.longDone = true;
      this.press.cancel = true;
      this.press.hit.onLong(this.press.x, this.press.y);
      this.sceneDirty = true;
    }
    // screensaver
    if (this.saver) {
      if (now - this.saver.last >= 33) { this.saver.last = now; this._stepSaver(); this.sceneDirty = true; }
    } else if (!this.dialog && now - this.lastInput > 90000) {
      this._startSaver();
    }
  }

  _clockText() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    let h = d.getUTCHours();
    const m = d.getUTCMinutes();
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${String(m).padStart(2, '0')} ${ap}`;
  }

  _buildWall() {
    const CW = this.IW, CH = this.IH;
    const c = makeCanvas(CW, CH, this.canvas);
    const x = c.getContext('2d');
    const img = x.createImageData(CW, CH);
    const d = img.data;
    const cell = Math.max(1, this.b);
    const top = [20, 150, 150], bot = [2, 88, 94];
    const L = 12;
    for (let y = 0; y < CH; y++) {
      const ty = y / CH;
      const by = ((y / cell) | 0) & 3;
      for (let xx = 0; xx < CW; xx++) {
        const dx = xx / CW - 0.5, dy = ty - 0.38;
        let v = 1 - ty * 0.75 - (dx * dx * 0.9 + dy * dy * 0.6);
        v = clamp(v, 0, 1);
        const bx = ((xx / cell) | 0) & 3;
        const q = Math.min(L, Math.floor(v * L + BAYER4[by * 4 + bx])) / L;
        const i = (y * CW + xx) * 4;
        d[i] = bot[0] + (top[0] - bot[0]) * q;
        d[i + 1] = bot[1] + (top[1] - bot[1]) * q;
        d[i + 2] = bot[2] + (top[2] - bot[2]) * q;
        d[i + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  _desktopIconPos(i) {
    const M = this.M;
    if (this.phone) {
      const col = i % 4, row = Math.floor(i / 4);
      return { x: 8 + col * M.cellW, y: 8 + row * M.cellH };
    }
    const avail = this.H - M.taskH - 12;
    const perCol = Math.max(1, Math.floor(avail / M.cellH));
    return { x: 8 + Math.floor(i / perCol) * M.cellW, y: 8 + (i % perCol) * M.cellH };
  }

  _drawDesktop() {
    const g = this.g;
    if (!this.wall) this.wall = this._buildWall();
    g.drawImage(this.wall, this.m, this.m);
    const M = this.M;

    // desktop background hit (closes menus, clears selection)
    this.hit(0, 0, this.W, this.H - M.taskH, { id: 'desk', cursor: 'arrow' });

    // icons
    const fs = M.fs.ui;
    DESKTOP_ICONS.forEach((ic, i) => {
      const { x, y } = this._desktopIconPos(i);
      const id = 'icon:' + ic.id;
      const hot = this.hot(id) || this.down(id);
      const ix = x + (M.cellW - 32) / 2, iy = y + 4;
      this.icon(ic.icon, ix, iy, 32);
      if (this.down(id)) {
        g.globalAlpha = 0.45;
        this.fr(ix, iy, 32, 32, C.navy);
        g.globalAlpha = 1;
      }
      const lines = this.wrap(ic.label, M.cellW - 6, fs);
      const lh = fs * 1.3;
      lines.forEach((ln, j) => {
        const w = this.tw(ln, fs) + 6;
        const ly = iy + 38 + j * lh;
        if (hot) this.fr(x + (M.cellW - w) / 2, ly, w, lh, C.navy);
        else {
          g.globalAlpha = 0.45;
          this.txt(ln, x + M.cellW / 2 + 1 / this.k * this.b, ly + lh / 2 + this.B, fs, '#003838', { align: 'center' });
          g.globalAlpha = 1;
        }
        this.txt(ln, x + M.cellW / 2, ly + lh / 2, fs, '#ffffff', { align: 'center' });
      });
      this.hit(x + 4, y, M.cellW - 8, 38 + lh * lines.length + 6, {
        id, cursor: 'hand', tip: ic.tip,
        onClick: () => this._openWindow(ic.id, { from: { x: ix, y: iy, w: 32, h: 32 } }),
      });
    });

    // windows
    const order = this.windows.slice().sort((a, b) => a.z - b.z);
    for (const w of order) if (!w.min && !w.opening) this._drawWindow(w);

    // zoom animations
    for (const a of this.anims) this._drawZoom(a);

    this._drawTaskbar();
    if (this.menu) this._drawMenu();
    if (this.dialog) this._drawDialog();
    if (this.tip) this._drawTip();
  }

  _drawZoom(a) {
    const p = clamp((this.now - a.start) / a.dur, 0, 1);
    const e = 1 - Math.pow(1 - p, 2);
    const lerp = (A, B, t) => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, w: A.w + (B.w - A.w) * t, h: A.h + (B.h - A.h) * t });
    for (let i = 2; i >= 0; i--) {
      const r = lerp(a.from, a.to, clamp(e - i * 0.12, 0, 1));
      this.g.globalAlpha = 1 - i * 0.3;
      const t = this.B * 2;
      this.fr(r.x, r.y, r.w, t, C.face);
      this.fr(r.x, r.y + r.h - t, r.w, t, C.face);
      this.fr(r.x, r.y, t, r.h, C.face);
      this.fr(r.x + r.w - t, r.y, t, r.h, C.face);
      this.fr(r.x + t, r.y + t, r.w - t * 2, Math.min(r.h - t * 2, this.M.titleH * (r.h / Math.max(1, a.big.h))), C.t1);
    }
    this.g.globalAlpha = 1;
  }

  _drawTip() {
    const fs = this.M.fs.sm;
    const pad = 5;
    const w = this.tw(this.tip.text, fs) + pad * 2, h = fs + pad * 2;
    let x = this.tip.x + 4, y = this.tip.y + 24;
    if (x + w > this.W - 4) x = this.W - 4 - w;
    if (y + h > this.H - 4) y = this.tip.y - h - 6;
    this.fr(x, y, w, h, C.black);
    this.fr(x + this.B, y + this.B, w - this.B * 2, h - this.B * 2, C.tip);
    this.txt(this.tip.text, x + pad, y + h / 2, fs, C.black);
  }

  // --------------------------------------------------------------- taskbar

  _drawTaskbar() {
    const M = this.M, B = this.B;
    const y = this.H - M.taskH;
    this.fr(0, y, this.W, M.taskH, C.face);
    this.fr(0, y, this.W, B, C.lite);
    this.fr(0, y + B, this.W, B, C.white);
    this.hit(0, y, this.W, M.taskH, { id: 'taskbar', cursor: 'arrow' });

    const bh = M.taskH - 8 * (this.phone ? 0.9 : 0.75);
    const by = y + (M.taskH - bh) / 2 + B;
    const fs = M.fs.ui;

    // Start
    const sw = 22 + this.tw('Start', fs, 700) + 14;
    const sDown = !!this.menu || this.down('start');
    this.fr(3, by, sw, bh, C.face);
    this.bevel(3, by, sw, bh, sDown ? 'pressed' : 'raised');
    const o = sDown ? B : 0;
    const dh = bh * 0.6;
    this.door(3 + 7 + o, by + (bh - dh) / 2 + o, dh);
    this.txt('Start', 3 + 9 + dh * 0.68 + 4 + o, by + bh / 2 + o, fs, C.black, { weight: 700 });
    this.hit(3, by, sw, bh, {
      id: 'start', cursor: 'hand', tip: 'Click here to begin.',
      onDown: () => { this.menu = this.menu ? null : { sub: false }; this.sceneDirty = true; },
    });

    // tray
    const clk = this.clock || this._clockText();
    const cw = this.tw(clk, fs);
    const ic = this.phone ? 18 : 16;
    const tw = cw + ic + 24;
    const tx = this.W - 3 - tw;
    this.fr(tx, by, tw, bh, C.face);
    this.bevel(tx, by, tw, bh, 'thin');
    const muted = !!(this.audio && this.audio.muted);
    this.icon(muted ? 'speakerOff' : 'speaker', tx + 6, by + (bh - ic) / 2, ic);
    this.hit(tx + 2, by, ic + 8, bh, {
      id: 'tray:sound', cursor: 'hand', tip: () => (this.audio && this.audio.muted ? 'Sound is off' : 'Sound is on'),
      onClick: () => { if (this.audio) { try { this.audio.muted = !this.audio.muted; } catch (e) { /* */ } } this.tip = null; this.sceneDirty = true; },
    });
    this.txt(clk, tx + ic + 14, by + bh / 2, fs, C.black);
    this.hit(tx + ic + 10, by, cw + 10, bh, { id: 'tray:clock', tip: "My local time (Singapore)" });

    // window buttons
    const left = 3 + sw + 6, right = tx - 6;
    const list = this.windows.slice().sort((a, b) => a.order - b.order);
    if (!list.length) return;
    const each = Math.min(this.phone ? 130 : 160, (right - left) / list.length - 3);
    list.forEach((w, i) => {
      const x = left + i * (each + 3);
      const id = 'task:' + w.id;
      const on = w === this.active && !w.min;
      const pressed = on || this.down(id);
      this.fr(x, by, each, bh, C.face);
      if (on) this._ditherRect(x + B * 2, by + B * 2, each - B * 4, bh - B * 4);
      this.bevel(x, by, each, bh, pressed ? 'pressed' : 'raised');
      const oo = pressed ? B : 0;
      const isz = this.phone ? 16 : 14;
      const iconOnly = each - isz - 16 < this.tw('Abc...', fs);
      this.icon(KINDS[w.kind].icon, (iconOnly ? x + (each - isz) / 2 : x + 5) + oo, by + (bh - isz) / 2 + oo, isz);
      if (each - isz - 16 >= this.tw('Abc...', fs)) {
        const title = this.ellipsis(this._title(w), each - isz - 16, fs, on ? 700 : 400);
        this.txt(title, x + isz + 9 + oo, by + bh / 2 + oo, fs, C.black, { weight: on ? 700 : 400 });
      }
      this.hit(x, by, each, bh, {
        id, cursor: 'hand', tip: this._title(w),
        onClick: () => {
          if (w === this.active && !w.min) this._minimize(w);
          else this._restore(w);
        },
      });
    });
  }

  _ditherRect(x, y, w, h) {
    if (!this.dither) {
      const s = Math.max(1, Math.round(this.k));
      const c = makeCanvas(s * 2, s * 2, this.canvas);
      const cx = c.getContext('2d');
      cx.fillStyle = C.face; cx.fillRect(0, 0, s * 2, s * 2);
      cx.fillStyle = C.white; cx.fillRect(0, 0, s, s); cx.fillRect(s, s, s, s);
      this.dither = this.g.createPattern(c, 'repeat');
    }
    const g = this.g;
    g.fillStyle = this.dither;
    const x0 = this.X(x), y0 = this.X(y);
    g.fillRect(x0, y0, this.X(x + w) - x0, this.X(y + h) - y0);
  }

  // ------------------------------------------------------------ start menu

  _menuItems() {
    return [
      { id: 'projects', label: 'My Projects', icon: 'folder', sub: !this.phone },
      { id: 'resume', label: 'Resume', icon: 'pdf' },
      { id: 'about', label: 'About Ian', icon: 'notepad' },
      { id: 'contact', label: 'Contact', icon: 'card' },
      { id: 'terminal', label: 'PBOY-DOS Prompt', icon: 'dos' },
      { id: 'mines', label: 'Mines', icon: 'mine' },
      { sep: true },
      { id: 'shutdown', label: 'Shut Down...', icon: 'monitor' },
    ];
  }

  _drawMenu() {
    const M = this.M, B = this.B, fs = this.phone ? M.fs.ui : 13;
    const items = this._menuItems();
    const ih = M.menuItemH, sepH = 8;
    const h = items.reduce((s, it) => s + (it.sep ? sepH : ih), 0) + B * 6;
    const w = this.phone ? 230 : 214;
    const x = 2, y = this.H - M.taskH - h + B;
    this.fr(x, y, w, h, C.face);
    this.bevel(x, y, w, h, 'window');
    this.hit(x, y, w, h, { id: 'menu:bg', menu: true });
    // banner
    const bx = x + B * 3, by = y + B * 3, bw = M.bannerW, bh = h - B * 6;
    const g = this.g;
    const gr = g.createLinearGradient(0, this.X(by + bh), 0, this.X(by));
    gr.addColorStop(0, '#000080');
    gr.addColorStop(1, '#1084d0');
    g.fillStyle = gr;
    g.fillRect(this.X(bx), this.X(by), this.X(bx + bw) - this.X(bx), this.X(by + bh) - this.X(by));
    g.save();
    g.translate(this.X(bx + bw / 2 + 1), this.X(by + bh - 10));
    g.rotate(-Math.PI / 2);
    const bfs = bw * 0.78;
    g.font = this.font(bfs, 700);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.fillText('pboy', 0, 0);
    const pw = g.measureText('pboy').width;
    g.fillStyle = '#c8d8ff';
    g.font = this.font(bfs, 400);
    g.fillText('91', pw + 2, 0);
    g.restore();

    let cy = by;
    const ix = bx + bw;
    const iw = w - (ix - x) - B * 3;
    this.menu.subY = null;
    for (const it of items) {
      if (it.sep) {
        this.fr(ix + 2, cy + sepH / 2 - B, iw - 4, B, C.shadow);
        this.fr(ix + 2, cy + sepH / 2, iw - 4, B, C.white);
        cy += sepH;
        continue;
      }
      const id = 'menu:' + it.id;
      const on = this.hot(id) || (it.sub && this.menu.sub);
      if (on) this.fr(ix, cy, iw, ih, C.navy);
      const isz = this.phone ? 24 : 32;
      this.icon(it.icon, ix + 6, cy + (ih - isz) / 2, isz);
      this.txt(it.label, ix + isz + 14, cy + ih / 2, fs, on ? '#ffffff' : C.black);
      if (it.sub) {
        this.glyph(GLYPH.right, ix + iw - 10, cy + ih / 2, on ? '#ffffff' : C.black, Math.max(1, Math.round(this.k)));
        this.menu.subY = cy;
      }
      const y0 = cy;
      this.hit(ix, cy, iw, ih, {
        id, menu: true, cursor: 'hand',
        onHover: () => {
          const want = !!it.sub;
          if (this.menu && this.menu.sub !== want) { this.menu.sub = want; this.sceneDirty = true; }
        },
        onDown: it.sub ? () => { if (!this.menu.sub) { this.menu.sub = true; this.press.cancel = true; } } : null,
        onClick: () => {
          this.menu = null;
          if (it.id === 'shutdown') this._showShutdownDialog();
          else this._openWindow(it.id, { from: { x: ix, y: y0, w: iw, h: ih } });
        },
      });
      cy += ih;
    }
    if (this.menu.sub && this.menu.subY !== null) this._drawSubmenu(x + w - B * 3, this.menu.subY);
  }

  _drawSubmenu(x, itemY) {
    const B = this.B, fs = 12, ih = 23, sepH = 8;
    const news = this.PROJECTS.filter((p) => p.tag === 'new');
    const olds = this.PROJECTS.filter((p) => p.tag !== 'new');
    const rows = [{ all: true }, { sep: true }, ...news, { sep: true }, ...olds];
    const h = rows.reduce((s, r) => s + (r.sep ? sepH : ih), 0) + B * 6;
    const w = 210;
    const y = Math.max(4, Math.min(itemY - B * 3, this.H - this.M.taskH - h));
    this.fr(x, y, w, h, C.face);
    this.bevel(x, y, w, h, 'window');
    this.hit(x, y, w, h, { id: 'sub:bg', menu: true, onHover: () => {} });
    let cy = y + B * 3;
    const ix = x + B * 3, iw = w - B * 6;
    for (const r of rows) {
      if (r.sep) {
        this.fr(ix + 2, cy + sepH / 2 - B, iw - 4, B, C.shadow);
        this.fr(ix + 2, cy + sepH / 2, iw - 4, B, C.white);
        cy += sepH;
        continue;
      }
      const id = 'sub:' + (r.all ? 'all' : r.id);
      const on = this.hot(id);
      if (on) this.fr(ix, cy, iw, ih, C.navy);
      this.icon(r.all ? 'folder' : 'proj:' + r.id, ix + 5, cy + (ih - 16) / 2, 16);
      const label = r.all ? 'Open My Projects' : r.name;
      this.txt(label, ix + 28, cy + ih / 2, fs, on ? '#ffffff' : C.black, { weight: r.all ? 700 : 400 });
      if (!r.all && r.tag === 'new') this.txt('new', ix + iw - 8, cy + ih / 2, 10, on ? '#c8d8ff' : '#808080', { align: 'right' });
      const y0 = cy;
      this.hit(ix, cy, iw, ih, {
        id, menu: true, cursor: 'hand', onHover: () => {},
        onClick: () => {
          this.menu = null;
          this._openWindow('projects', { page: r.all ? null : r.id, from: { x: ix, y: y0, w: iw, h: ih } });
        },
      });
      cy += ih;
    }
  }

  // --------------------------------------------------------------- dialog

  _showShutdownDialog() {
    this.dialog = { choice: 0 };
    this._wantKb(false);
    this.sceneDirty = true;
  }
  _dialogYes() {
    const c = this.dialog ? this.dialog.choice : 0;
    this.dialog = null;
    if (c === 1) { this.menu = null; this._setPhase('restart'); }
    else this.shutdown();
  }
  _dialogNo() { this.dialog = null; this._syncKb(); this.sceneDirty = true; }

  _drawDialog() {
    // classic dithered screen behind the dialog
    const g = this.g;
    if (!this._shade) {
      const s = Math.max(1, Math.round(this.k));
      const c = makeCanvas(s * 2, s * 2, this.canvas);
      const cx = c.getContext('2d');
      cx.fillStyle = '#000'; cx.fillRect(0, 0, s, s); cx.fillRect(s, s, s, s);
      this._shade = { pat: g.createPattern(c, 'repeat'), k: this.k };
    }
    if (this._shade.k !== this.k) { this._shade = null; return this._drawDialog(); }
    g.fillStyle = this._shade.pat;
    g.fillRect(0, 0, this.CW, this.CH);
    this.hit(0, 0, this.W, this.H, { id: 'dlg:block', dialog: true, onDown: () => this._a('error') });

    const M = this.M, B = this.B, fs = M.fs.body;
    const w = Math.min(this.W - 16, this.phone ? 380 : 360), h = this.phone ? 220 : 200;
    const x = (this.W - w) / 2, y = (this.H - M.taskH - h) / 2;
    this._chrome({ x, y, w, h }, 'Shut Down pboy91', 'monitor', true, { dialog: true, close: () => this._dialogNo() });
    const cx = x + B * 3, cy = y + B * 3 + M.titleH;
    this.icon('monitor', cx + 14, cy + 16, 32);
    const tx = cx + 62;
    this.txt('Are you sure you want to:', tx, cy + 22, fs, C.black);
    const opts = ['Shut down the computer?', 'Restart the computer?'];
    opts.forEach((o, i) => {
      const oy = cy + 50 + i * (fs * 2);
      const id = 'dlg:opt' + i;
      const r = fs * 0.5;
      const ccx = tx + r + 2, ccy = oy;
      g.beginPath(); g.arc(this.X(ccx), this.X(ccy), this.X(r), 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
      g.lineWidth = this.b; g.strokeStyle = C.shadow; g.stroke();
      if (this.dialog.choice === i) { g.beginPath(); g.arc(this.X(ccx), this.X(ccy), this.X(r * 0.42), 0, Math.PI * 2); g.fillStyle = '#000'; g.fill(); }
      this.txt(o, tx + r * 2 + 10, oy, fs, C.black);
      this.hit(tx, oy - fs, this.tw(o, fs) + r * 2 + 16, fs * 2, { id, dialog: true, cursor: 'hand', onClick: () => { this.dialog.choice = i; this.sceneDirty = true; } });
    });
    const bw = 84, bh = this.phone ? 30 : 26;
    const by = y + h - B * 3 - bh - 12;
    this.button('dlg:yes', x + w / 2 - bw - 6, by, bw, bh, 'Yes', { primary: true, dialog: true, onClick: () => this._dialogYes() });
    this.button('dlg:no', x + w / 2 + 6, by, bw, bh, 'No', { dialog: true, onClick: () => this._dialogNo() });
  }

  // ---------------------------------------------------------- UI controls

  button(id, x, y, w, h, label, o = {}) {
    const B = this.B;
    const dn = this.down(id);
    const hot = this.hot(id);
    const fs = o.size || this.M.fs.ui;
    this.fr(x, y, w, h, hot && !dn ? '#cdcdcd' : C.face);
    let bx = x, by = y, bw = w, bh = h;
    if (o.primary) {
      this.fr(x, y, w, B, C.black); this.fr(x, y + h - B, w, B, C.black);
      this.fr(x, y, B, h, C.black); this.fr(x + w - B, y, B, h, C.black);
      bx += B; by += B; bw -= B * 2; bh -= B * 2;
    }
    this.bevel(bx, by, bw, bh, dn ? 'pressed' : 'raised');
    const off = dn ? B : 0;
    let cx = x + w / 2 + off;
    const lw = this.tw(label, fs, o.weight || (o.primary ? 700 : 400));
    let total = lw;
    const isz = o.icon ? (this.phone ? 18 : 16) : 0;
    if (o.icon) total += isz + 6;
    if (o.ext) total += 12;
    let sx = cx - total / 2;
    if (o.icon) { this.icon(o.icon, sx, y + (h - isz) / 2 + off, isz); sx += isz + 6; }
    this.txt(label, sx, y + h / 2 + off, fs, C.black, { weight: o.weight || (o.primary ? 700 : 400) });
    if (o.ext) this.glyph(GLYPH.ext, sx + lw + 9, y + h / 2 + off - 1, C.black, Math.max(1, Math.round(this.k)));
    if (hot && !dn && o.focusRing !== false) {
      // dotted focus ring, the Win95 way of saying "this one"
      const g = this.g;
      g.fillStyle = '#000';
      const x0 = this.X(bx + B * 3), y0 = this.X(by + B * 3), x1 = this.X(bx + bw - B * 3), y1 = this.X(by + bh - B * 3);
      const s = Math.max(1, Math.round(this.k * 0.8));
      for (let xx = x0; xx < x1; xx += s * 2) { g.fillRect(xx, y0, s, s); g.fillRect(xx, y1 - s, s, s); }
      for (let yy = y0; yy < y1; yy += s * 2) { g.fillRect(x0, yy, s, s); g.fillRect(x1 - s, yy, s, s); }
    }
    this.hit(x, y, w, h, { id, cursor: 'hand', win: o.win, dialog: o.dialog, tip: o.tip, onClick: o.onClick });
  }

  // ---------------------------------------------------------------- windows

  _win(kind) { return this.windows.find((w) => w.kind === kind) || null; }

  _title(w) {
    if (w.kind === 'projects' && w.data.page) {
      const p = this.PROJECTS.find((q) => q.id === w.data.page);
      if (p) return p.name;
    }
    return KINDS[w.kind].title;
  }

  _defaultSize(kind) {
    const s = KINDS[kind];
    return { w: Math.min(s.w, this.W - 16), h: Math.min(s.h, this.H - this.M.taskH - 16) };
  }

  _placeForLayout(w) {
    if (this.phone) { w.max = true; w.forced = true; }
    else if (w.forced) { w.max = false; w.forced = false; }
    const d = this._defaultSize(w.kind);
    if (w.kind === 'mines') { const m = this._minesSize(); d.w = m.w; d.h = m.h; }
    w.w = Math.min(w.w || d.w, this.W - 8);
    w.h = Math.min(w.h || d.h, this.H - this.M.taskH - 8);
    if (!w.x && w.x !== 0) { w.x = (this.W - w.w) / 2; w.y = (this.H - this.M.taskH - w.h) / 2; }
    this._clampWin(w);
  }

  _clampWin(w) {
    const th = this.M.titleH;
    w.x = clamp(w.x, -w.w + 80, this.W - 80);
    w.y = clamp(w.y, 0, this.H - this.M.taskH - th - 4);
  }

  wr(w) {
    if (w.max) return { x: 0, y: 0, w: this.W, h: this.H - this.M.taskH };
    return { x: w.x, y: w.y, w: w.w, h: w.h };
  }

  _openWindow(kind, o = {}) {
    if (!KINDS[kind]) return null;
    this.menu = null;
    let w = this._win(kind);
    if (w) {
      if (o.page !== undefined && kind === 'projects') { w.data.page = o.page; w.scroll = 0; }
      if (w.min) this._restore(w);
      else this._focus(w, o.silent);
      return w;
    }
    w = { id: kind, kind, x: null, y: null, w: 0, h: 0, max: false, min: false, z: 0, order: (this._order = (this._order || 0) + 1), scroll: 0, data: {} };
    const d = this._defaultSize(kind);
    if (kind === 'mines') { const m = this._minesSize(); d.w = m.w; d.h = m.h; }
    w.w = d.w; w.h = d.h;
    // centre, cascading past other open windows
    const n = this.windows.filter((q) => !q.min && q.kind !== 'welcome').length;
    const step = 26;
    w.x = (this.W - w.w) / 2 + (kind === 'welcome' ? 0 : (n % 6) * step - 40);
    w.y = (this.H - this.M.taskH - w.h) / 2 + (kind === 'welcome' ? -6 : (n % 6) * step - 30);
    if (this.phone) { w.max = true; w.forced = true; }
    this._clampWin(w);
    if (kind === 'projects') w.data.page = o.page || null;
    if (kind === 'terminal') this._termInit(w);
    if (kind === 'mines') this._minesInit(w);
    this.windows.push(w);
    this._focus(w, o.silent);
    if (!o.noAnim) {
      const to = this.wr(w);
      const from = o.from || { x: to.x + to.w / 2 - 20, y: to.y + to.h / 2 - 12, w: 40, h: 24 };
      w.opening = true;
      this.anims.push({ from, to, big: to, start: this.now, dur: 190, done: () => { w.opening = false; } });
      this.busyUntil = this.now + 420;
    }
    this.sceneDirty = true;
    return w;
  }

  _focus(w, silent) {
    if (!w) return;
    w.z = ++this.zTop;
    this.active = w;
    if (!silent) this._syncRoute();
    this._syncKb();
    this.sceneDirty = true;
  }

  _close(w) {
    const i = this.windows.indexOf(w);
    if (i < 0) return;
    this.windows.splice(i, 1);
    const r = this.wr(w);
    this.anims.push({ from: r, to: { x: r.x + r.w / 2 - 10, y: r.y + r.h / 2 - 6, w: 20, h: 12 }, big: r, start: this.now, dur: 140 });
    this._focusTop();
  }

  _focusTop() {
    const vis = this.windows.filter((q) => !q.min).sort((a, b) => b.z - a.z);
    this.active = vis[0] || null;
    if (this.active) this.active.z = ++this.zTop;
    this._syncRoute();
    this._syncKb();
    this.sceneDirty = true;
  }

  _taskRect(w) {
    const list = this.windows.slice().sort((a, b) => a.order - b.order);
    const i = Math.max(0, list.indexOf(w));
    const M = this.M;
    return { x: 80 + i * 120, y: this.H - M.taskH + 4, w: 110, h: M.taskH - 8 };
  }

  _minimize(w) {
    w.min = true;
    this.anims.push({ from: this.wr(w), to: this._taskRect(w), big: this.wr(w), start: this.now, dur: 170 });
    this._focusTop();
  }

  _restore(w) {
    const was = w.min;
    w.min = false;
    if (was) {
      w.opening = true;
      this.anims.push({ from: this._taskRect(w), to: this.wr(w), big: this.wr(w), start: this.now, dur: 170, done: () => { w.opening = false; } });
    }
    this._focus(w);
  }

  _toggleMax(w) {
    if (this.phone) return;
    const from = this.wr(w);
    w.max = !w.max;
    w.forced = false;
    w.opening = true;
    this.anims.push({ from, to: this.wr(w), big: this.wr(w), start: this.now, dur: 150, done: () => { w.opening = false; } });
    this.sceneDirty = true;
  }

  _routeOf(w) {
    if (!w) return '/';
    switch (w.kind) {
      case 'welcome': return '/';
      case 'projects': return w.data.page ? '/projects/' + w.data.page : '/projects';
      case 'about': return '/about';
      case 'resume': return '/resume';
      case 'contact': return '/contact';
      case 'terminal': return '/terminal';
      case 'mines': return '/mines';
      default: return '/';
    }
  }

  _syncRoute() {
    const r = this._routeOf(this.active && !this.active.min ? this.active : null);
    if (r !== this._route) {
      this._route = r;
      this._h('navigate', r);
    }
  }

  _syncKb() {
    const w = this.active;
    this._wantKb(!!(w && !w.min && w.kind === 'terminal' && !this.dialog && this._phase === 'desktop'));
  }
  _wantKb(v) {
    if (v !== this._kb) { this._kb = v; this._h('wantKeyboard', v); }
  }

  _openRoute(route, o) {
    const r = route.replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
    const parts = r.split('/').filter(Boolean);
    const head = parts[0] || '';
    switch (head) {
      case '': this._openWindow('welcome', o); return true;
      case 'projects': case 'portfolio': {
        const id = parts[1] && this.PROJECTS.some((p) => p.id === parts[1]) ? parts[1] : null;
        this._openWindow('projects', Object.assign({ page: id }, o));
        return true;
      }
      case 'about': case 'resume': case 'contact': case 'terminal': case 'mines':
        this._openWindow(head, o); return true;
      case 'dos': this._openWindow('terminal', o); return true;
      default: this._openWindow('welcome', o); return false;
    }
  }

  // the frame, title bar and buttons. Returns the content rect.
  _chrome(r, title, icon, active, o = {}) {
    const M = this.M, B = this.B;
    this.fr(r.x, r.y, r.w, r.h, C.face);
    this.bevel(r.x, r.y, r.w, r.h, 'window');
    const tx = r.x + B * 3, ty = r.y + B * 3, tw = r.w - B * 6, th = M.titleH;
    const g = this.g;
    const gr = g.createLinearGradient(this.X(tx), 0, this.X(tx + tw), 0);
    gr.addColorStop(0, active ? C.t1 : C.i1);
    gr.addColorStop(1, active ? C.t2 : C.i2);
    g.fillStyle = gr;
    g.fillRect(this.X(tx), this.X(ty), this.X(tx + tw) - this.X(tx), this.X(ty + th) - this.X(ty));
    const isz = this.phone ? 18 : 16;
    this.icon(icon, tx + 3, ty + (th - isz) / 2, isz);
    const fs = M.fs.ui;
    const btnW = M.tbW, btnH = M.tbH;
    const nBtn = o.dialog ? 1 : 3;
    const titleMax = tw - isz - 12 - nBtn * (btnW + 2) - 6;
    this.txt(this.ellipsis(title, titleMax, fs, 700), tx + isz + 7, ty + th / 2, fs, active ? '#ffffff' : '#d4d0c8', { weight: 700 });
    if (o.titleHit) this.hit(tx, ty, tw, th, o.titleHit);
    // buttons
    const by = ty + (th - btnH) / 2;
    let bx = tx + tw - 2 - btnW;
    const btn = (id, glyph, onClick, tip) => {
      const dn = this.down(id);
      this.fr(bx, by, btnW, btnH, C.face);
      this.bevel(bx, by, btnW, btnH, dn ? 'pressed' : 'raised');
      const off = dn ? B : 0;
      this.glyph(glyph, bx + btnW / 2 + off, by + btnH / 2 + off, C.black);
      this.hit(bx, by, btnW, btnH, { id, cursor: 'hand', win: o.win, dialog: o.dialog, onClick, tip });
    };
    if (o.close) { btn((o.idp || 'dlg') + ':close', GLYPH.close, o.close, 'Close'); bx -= btnW + 2; }
    if (o.max) { btn(o.idp + ':max', o.isMax ? GLYPH.restore : GLYPH.max, o.max, o.isMax ? 'Restore' : 'Maximize'); bx -= btnW; }
    if (o.min) btn(o.idp + ':min', GLYPH.min, o.min, 'Minimize');
    return { x: r.x + B * 3, y: ty + th + B, w: r.w - B * 6, h: r.h - B * 6 - th - B };
  }

  _drawWindow(w) {
    const r = this.wr(w);
    const act = w === this.active;
    this.hit(r.x, r.y, r.w, r.h, { id: w.id + ':frame', win: w, cursor: 'arrow' });
    const cr = this._chrome(r, this._title(w), KINDS[w.kind].icon, act, {
      win: w, idp: w.id,
      titleHit: { id: w.id + ':title', win: w, cursor: 'arrow', onDown: (x, y) => this._titleDown(w, x, y) },
      close: () => this._close(w),
      max: this.phone ? null : () => this._toggleMax(w),
      isMax: w.max,
      min: () => this._minimize(w),
    });
    w.cr = cr;
    this.pushClip(cr.x, cr.y, cr.w, cr.h);
    const fn = {
      welcome: this._drawWelcome, projects: this._drawProjects, about: this._drawAbout, resume: this._drawResume2,
      contact: this._drawContact, terminal: this._drawTerminal, mines: this._drawMines, recycle: this._drawRecycle,
    }[w.kind];
    try { fn.call(this, w, cr); } catch (e) { if (typeof console !== 'undefined') console.error(e); }
    this.popClip();
  }

  _titleDown(w, x, y) {
    const t = this.now;
    if (this.lastTitleClick.id === w.id && t - this.lastTitleClick.t < 420) {
      this.lastTitleClick.id = null;
      this._toggleMax(w);
      this.press.cancel = true;
      return;
    }
    this.lastTitleClick = { id: w.id, t };
    if (w.max) return;
    this.drag = { w, dx: x - w.x, dy: y - w.y };
  }

  // a scrollable white well. draw(y0) paints content starting at y0 and returns content height
  _scrollArea(w, key, x, y, wd, ht, draw, bg = '#ffffff') {
    this.fr(x, y, wd, ht, bg);
    const sb = this.phone ? 18 : 16;
    const st = (w.data.scrolls = w.data.scrolls || {});
    const s = (st[key] = st[key] || { y: 0, max: 0, over: false });
    const iw = s.over ? wd - sb : wd;
    this.pushClip(x, y, iw, ht);
    s.view = { x, y, w: iw, h: ht };
    const contentH = draw(x, y - s.y, iw);
    this.popClip();
    const max = Math.max(0, contentH - ht);
    const over = max > 0.5;
    if (over !== s.over) { s.over = over; this.sceneDirty = true; }
    s.max = max;
    s.y = clamp(s.y, 0, max);
    w.scrollKey = over ? key : w.scrollKey === key ? null : w.scrollKey;
    if (over) {
      const sx = x + wd - sb;
      this._ditherRect(sx, y, sb, ht);
      const up = 'sb:' + w.id + ':' + key + ':up', dn = 'sb:' + w.id + ':' + key + ':dn';
      const arrow = (id, ay, g, delta) => {
        const pressed = this.down(id);
        this.fr(sx, ay, sb, sb, C.face);
        this.bevel(sx, ay, sb, sb, pressed ? 'pressed' : 'raised');
        this.glyph(g, sx + sb / 2, ay + sb / 2, C.black, Math.max(1, Math.round(this.k)));
        this.hit(sx, ay, sb, sb, { id, win: w, cursor: 'hand', onClick: () => { s.y = clamp(s.y + delta, 0, s.max); this.sceneDirty = true; } });
      };
      arrow(up, y, GLYPH.up, -40);
      arrow(dn, y + ht - sb, GLYPH.down, 40);
      const track = ht - sb * 2;
      const th = Math.max(sb, track * ht / contentH);
      const ty = y + sb + (track - th) * (s.y / max);
      this.fr(sx, ty, sb, th, C.face);
      this.bevel(sx, ty, sb, th, 'raised');
      this.hit(sx, y + sb, sb, track, {
        id: 'sb:' + w.id + ':' + key + ':track', win: w,
        onDown: (mx, my) => {
          this.drag = { scroll: s, track: { y: y + sb, h: track, th }, grab: my >= ty && my < ty + th ? my - ty : th / 2 };
          this._dragScroll(my);
        },
      });
    }
    return s;
  }

  _dragScroll(my) {
    const d = this.drag;
    const s = d.scroll;
    const p = clamp((my - d.grab - d.track.y) / Math.max(1, d.track.h - d.track.th), 0, 1);
    s.y = p * s.max;
    this.sceneDirty = true;
  }

  _scrollBy(w, dy) {
    const st = w.data.scrolls;
    if (!st || !w.scrollKey || !st[w.scrollKey]) return false;
    const s = st[w.scrollKey];
    const ny = clamp(s.y + dy, 0, s.max);
    if (ny === s.y) return false;
    s.y = ny;
    return true;
  }

  // --------------------------------------------------------------- welcome

  _drawWelcome(w, r) {
    const M = this.M, B = this.B, fs = M.fs;
    const pad = this.phone ? 10 : 16;
    const x = r.x + pad;
    const hy = r.y + (this.phone ? 15 : 24);
    const hs = this.phone ? 17 : 25;
    this.txt('Welcome to ', x, hy, hs, C.black);
    const wx = x + this.tw('Welcome to ', hs);
    this.txt('pboy', wx, hy, hs, C.black, { weight: 700 });
    this.txt('91', wx + this.tw('pboy', hs, 700) + 1, hy, hs, '#1084d0', { weight: 700 });

    const buttons = [
      { id: 'w:projects', label: 'See my projects', icon: 'folder', primary: true, go: () => this._openWindow('projects', { page: null }) },
      { id: 'w:resume', label: 'Read my resume', icon: 'pdf', go: () => this._openWindow('resume', {}) },
      { id: 'w:hi', label: 'Say hi', icon: 'card', go: () => this._openWindow('contact', {}) },
    ];
    const O = this.OWNER;
    const top = hy + (this.phone ? 13 : 22);

    if (this.phone) {
      const bh = 32;
      const panelH = r.y + r.h - pad - bh - 8 - top;
      const px = x, pw = r.w - pad * 2;
      const tipH = fs.sm * 3.2;
      // measure first so the tip only shows when it fits without scrolling
      const iw0 = pw - B * 4 - 20;
      const lhB = fs.body * 1.38;
      const textH = 8 + fs.h1 * 1.5 + this.wrap(O.role || '', iw0, fs.body, 600).length * lhB + 4 + this.wrap(O.blurb || '', iw0, fs.body).length * lhB + 8;
      const showTip = textH + tipH + 6 <= panelH - B * 4;
      this.fr(px, top, pw, panelH, '#ffffff');
      this.bevel(px, top, pw, panelH, 'field');
      this._scrollArea(w, 'body', px + B * 2, top + B * 2, pw - B * 4, panelH - B * 4, (cx, cy, cw) => {
        const ix = cx + 10, iw = cw - 20;
        let yy = cy + 8;
        this.txt("Hi, I'm Ian.", ix, yy + fs.h1 * 0.7, fs.h1, C.black, { weight: 700 });
        yy += fs.h1 * 1.5;
        yy = this.para(O.role || '', ix, yy, iw, fs.body, '#1a1a6a', { weight: 600, lh: 1.38 });
        yy += 4;
        yy = this.para(O.blurb || '', ix, yy, iw, fs.body, C.black, { lh: 1.38 });
        return yy - cy + 8;
      });
      if (showTip) {
        const ty = top + panelH - B * 2 - tipH;
        this.fr(px + B * 2, ty, pw - B * 4, tipH, '#ffffe6');
        this.fr(px + B * 2, ty, pw - B * 4, B, '#d8d0a0');
        const isz = fs.sm * 1.9;
        this.icon('bulb', px + 10, ty + (tipH - isz) / 2, isz);
        const tip = TIPS[this.tipIdx % TIPS.length];
        this.txt(this.ellipsis(tip, pw - isz - 34, fs.sm), px + isz + 16, ty + tipH / 2, fs.sm, '#333333');
        this.hit(px + B * 2, ty, pw - B * 4, tipH, { id: 'w:tipstrip', win: w, cursor: 'hand', tip: 'Next tip', onClick: () => { this.tipIdx++; this.sceneDirty = true; } });
      }
      const by = r.y + r.h - pad - bh;
      const gap = 6;
      const bw = (r.w - pad * 2 - gap * 2) / 3;
      const short = ['Projects', 'Resume', 'Say hi'];
      buttons.forEach((b, i) => this.button(b.id, x + i * (bw + gap), by, bw, bh, short[i], { primary: b.primary, icon: b.icon, win: w, onClick: b.go, size: fs.ui }));
      return;
    }

    const bw = 172, bh = 36;
    const px = x, pw = r.w - pad * 3 - bw;
    const ph = r.y + r.h - pad - top;
    this.fr(px, top, pw, ph, '#ffffff');
    this.bevel(px, top, pw, ph, 'field');
    const ix = px + B * 2 + 14, iw = pw - B * 4 - 28;
    let yy = top + B * 2 + 14;
    this.txt("Hi, I'm Ian.", ix, yy + fs.h1 * 0.55, fs.h1, C.black, { weight: 700 });
    yy += fs.h1 * 1.35;
    yy = this.para(O.role || '', ix, yy, iw, fs.body, '#1a1a6a', { weight: 600 });
    yy += 6;
    yy = this.para(O.blurb || '', ix, yy, iw, fs.body, C.black);
    // tip strip at the bottom of the panel
    const tipY = top + ph - B * 2 - 52;
    this.fr(px + B * 2, tipY, pw - B * 4, 52 - 0, '#ffffe6');
    this.fr(px + B * 2, tipY, pw - B * 4, B, '#d8d0a0');
    this.icon('bulb', ix - 4, tipY + 10, 32);
    this.txt('Did you know...', ix + 34, tipY + 15, fs.ui, C.black, { weight: 700 });
    const tip = TIPS[this.tipIdx % TIPS.length];
    this.txt(this.ellipsis(tip, iw - 36, fs.sm + 0.5), ix + 34, tipY + 34, fs.sm + 0.5, '#333333');

    const bx = px + pw + pad;
    buttons.forEach((b, i) => this.button(b.id, bx, top + i * (bh + 10), bw, bh, b.label, { primary: b.primary, icon: b.icon, win: w, onClick: b.go, size: fs.ui + 0.5 }));
    this.button('w:tip', bx, top + ph - 28, bw, 28, 'Next tip', { win: w, onClick: () => { this.tipIdx++; this.sceneDirty = true; } });
  }

  // -------------------------------------------------------------- projects

  _projUrlLabel(p) {
    const u = p.url || '';
    if (/^https?:\/\//.test(u)) return u.replace(/^https?:\/\//, '').replace(/\/$/, '');
    return 'ianchen.xyz' + u.replace(/\/$/, '');
  }

  _drawProjects(w, r) {
    const M = this.M, B = this.B, fs = M.fs;
    const page = w.data.page ? this.PROJECTS.find((p) => p.id === w.data.page) : null;
    // toolbar: back + address
    const tbH = this.phone ? 30 : 30;
    const backW = this.phone ? 66 : 64;
    const bdis = !page;
    const backId = w.id + ':back';
    const dn = this.down(backId) && !bdis;
    this.fr(r.x + 4, r.y + 3, backW, tbH - 6, (this.hot(backId) && !bdis && !dn) ? '#cdcdcd' : C.face);
    if (!bdis) this.bevel(r.x + 4, r.y + 3, backW, tbH - 6, dn ? 'pressed' : 'raised');
    const bcol = bdis ? '#8a8a8a' : C.black;
    const o = dn ? B : 0;
    this.glyph(GLYPH.left, r.x + 15 + o, r.y + tbH / 2 + o, bcol, Math.max(1, Math.round(this.k)));
    this.txt('Back', r.x + 24 + o, r.y + tbH / 2 + o, fs.ui, bcol);
    if (!bdis) this.hit(r.x + 4, r.y + 3, backW, tbH - 6, { id: backId, win: w, cursor: 'hand', onClick: () => this._projPage(w, null) });
    const ax = r.x + backW + 10, aw = r.w - backW - 14;
    this.fr(ax, r.y + 4, aw, tbH - 8, '#ffffff');
    this.bevel(ax, r.y + 4, aw, tbH - 8, 'field');
    this.icon(page ? 'proj:' + page.id : 'folder', ax + 5, r.y + (tbH - 16) / 2, 16);
    const addr = 'C:\\My Projects' + (page ? '\\' + page.name : '');
    this.txt(this.ellipsis(addr, aw - 32, fs.ui), ax + 26, r.y + tbH / 2, fs.ui, C.black);

    const stH = this.phone ? 24 : 22;
    const bodyY = r.y + tbH, bodyH = r.h - tbH - stH - 2;
    this.bevel(r.x + 2, bodyY, r.w - 4, bodyH, 'field');
    const inner = { x: r.x + 2 + B * 2, y: bodyY + B * 2, w: r.w - 4 - B * 4, h: bodyH - B * 4 };

    let status = page ? this._projUrlLabel(page) : `${this.PROJECTS.length} object(s)`;
    if (page) this._drawProjectPage(w, inner, page);
    else {
      const hovered = this._drawProjectGrid(w, inner);
      if (hovered) status = `${hovered.name}: ${hovered.desc}`;
    }
    // status bar
    const sy = r.y + r.h - stH;
    this.bevel(r.x + 2, sy, r.w - 4, stH, 'thin');
    this.txt(this.ellipsis(status, r.w - 20, fs.sm), r.x + 8, sy + stH / 2, fs.sm, C.black);
  }

  _projPage(w, id) {
    w.data.page = id;
    if (w.data.scrolls) for (const k in w.data.scrolls) w.data.scrolls[k].y = 0;
    this._syncRoute();
    this.sceneDirty = true;
  }

  _drawProjectGrid(w, inner) {
    const M = this.M, fs = M.fs;
    let hovered = null;
    this._scrollArea(w, 'grid', inner.x, inner.y, inner.w, inner.h, (x, y0, wd) => {
      const groups = [
        { name: 'New', items: this.PROJECTS.filter((p) => p.tag === 'new') },
        { name: 'Archive', items: this.PROJECTS.filter((p) => p.tag !== 'new') },
      ];
      const cellW = this.phone ? 80 : 96, cellH = this.phone ? 72 : 84;
      const cols = Math.max(1, Math.floor((wd - 16) / cellW));
      const gx = x + (wd - cols * cellW) / 2;
      let y = y0 + 8;
      for (const gp of groups) {
        if (!gp.items.length) continue;
        const hy = y + 10;
        this.txt(gp.name, x + 12, hy, fs.ui, C.navy, { weight: 700 });
        const tw = this.tw(gp.name, fs.ui, 700);
        this.txt(String(gp.items.length), x + 18 + tw, hy, fs.sm, '#808080');
        const lx = x + 30 + tw + this.tw(String(gp.items.length), fs.sm);
        this.fr(lx, hy - this.B / 2, wd - (lx - x) - 12, this.B, '#c8c8d8');
        y += 24;
        gp.items.forEach((p, i) => {
          const cx = gx + (i % cols) * cellW, cy = y + Math.floor(i / cols) * cellH;
          const id = 'proj:' + p.id;
          const hot = this.hot(id), dn = this.down(id);
          if (hot) hovered = p;
          const isz = this.phone ? 34 : 40;
          const ix = cx + (cellW - isz) / 2, iy = cy + 4;
          this.icon('proj:' + p.id, ix, iy, isz);
          if (dn) { this.g.globalAlpha = 0.4; this.fr(ix, iy, isz, isz, C.navy); this.g.globalAlpha = 1; }
          const lines = this.wrap(p.name, cellW - 8, fs.ui).slice(0, 2);
          const lh = fs.ui * 1.3;
          lines.forEach((ln, j) => {
            const lw = this.tw(ln, fs.ui) + 6;
            const ly = iy + isz + 5 + j * lh;
            if (hot || dn) this.fr(cx + (cellW - lw) / 2, ly, lw, lh, C.navy);
            this.txt(ln, cx + cellW / 2, ly + lh / 2, fs.ui, hot || dn ? '#ffffff' : C.black, { align: 'center' });
          });
          this.hit(cx + 4, cy, cellW - 8, cellH - 6, { id, win: w, cursor: 'hand', onClick: () => this._projPage(w, p.id) });
        });
        y += Math.ceil(gp.items.length / cols) * cellH + 6;
      }
      return y - y0 + 4;
    });
    return hovered;
  }

  _drawProjectPage(w, inner, p) {
    const M = this.M, fs = M.fs;
    this._scrollArea(w, 'page:' + p.id, inner.x, inner.y, inner.w, inner.h, (x, y0, wd) => {
      const pad = this.phone ? 12 : 22;
      let y = y0 + pad;
      const isz = this.phone ? 48 : 64;
      this.icon('proj:' + p.id, x + pad, y, isz);
      const tx = x + pad + isz + 16;
      this.txt(p.name, tx, y + isz * 0.36, fs.h1 + 2, C.black, { weight: 700 });
      const meta = [p.year, p.tag === 'new' ? 'New project' : 'From the archive'].filter(Boolean).join('  /  ');
      this.txt(meta, tx, y + isz * 0.8, fs.ui, '#606060');
      y += isz + (this.phone ? 12 : 18);
      this.fr(x + pad, y, wd - pad * 2, this.B, '#d8d8e0');
      y += this.phone ? 10 : 16;
      y = this.para(p.desc || '', x + pad, y, wd - pad * 2, fs.body + 1, C.black);
      y += this.phone ? 12 : 20;
      const bh = this.phone ? 34 : 38;
      const bw1 = this.phone ? Math.min(160, (wd - pad * 2 - 10) / 2) : 160;
      const bw2 = bw1;
      this.button(w.id + ':visit', x + pad, y, bw1, bh, 'Visit site', { primary: true, ext: true, win: w, size: fs.ui + 1, onClick: () => this._h('openUrl', p.url) });
      this.button(w.id + ':backto', x + pad + bw1 + 10, y, bw2, bh, 'Back to projects', { win: w, size: fs.ui, onClick: () => this._projPage(w, null) });
      y += bh + 12;
      this.txt('Opens ' + this._projUrlLabel(p), x + pad, y + fs.sm * 0.7, fs.sm, '#707070');
      y += fs.sm * 1.6 + pad;
      return y - y0;
    });
  }

  // ----------------------------------------------------------------- about

  _drawAbout(w, r) {
    const M = this.M, fs = M.fs, B = this.B;
    const mh = this.phone ? 24 : 22;
    let mx = r.x + 6;
    for (const m of ['File', 'Edit', 'Search', 'Help']) {
      this.txt(m, mx + 4, r.y + mh / 2, fs.ui, C.black);
      mx += this.tw(m, fs.ui) + 16;
    }
    const y = r.y + mh;
    this.bevel(r.x, y, r.w, r.h - mh, 'field');
    const O = this.OWNER;
    const name = O.name || 'Ian';
    const text = [
      `Hi, I'm ${name}. Online I go by ${O.handle || 'pboy'}.`,
      '',
      O.role || '',
      '',
      O.blurb || '',
      '',
      "When I'm not leading the team at OGP, I'm probably shipping something small at 2am. The ones that made it are in My Projects.",
      '',
      'Want the serious version? Open Resume.pdf.',
      'Want to talk? Contact has my GitHub and LinkedIn.',
    ].join('\n');
    const size = this.phone ? fs.mono : 19;
    this._scrollArea(w, 'text', r.x + B * 2, y + B * 2, r.w - B * 4, r.h - mh - B * 4, (x, y0, wd) => {
      const end = this.para(text, x + 10, y0 + 8, wd - 20, size, C.black, { font: MONO, lh: 1.05 });
      // a blinking caret at the end, like a file that was just saved
      return end - y0 + 12;
    });
  }

  // ---------------------------------------------------------------- resume

  _drawResume2(w, r) {
    const fs = this.M.fs, O = this.OWNER;
    const pad = this.phone ? 12 : 18;
    const x = r.x + pad;
    let y = r.y + pad;
    this.icon('pdf', x, y, 32);
    let fname = 'Resume.pdf';
    try { fname = decodeURIComponent((this.LINKS.resume || '').split('/').pop()) || fname; } catch (e) { /* */ }
    this.txt(fname, x + 44, y + 9, fs.ui, C.black, { weight: 700 });
    this.txt('PDF document', x + 44, y + 25, fs.sm, '#606060');
    y += 44;
    this.fr(x, y, r.w - pad * 2, this.B, C.shadow);
    this.fr(x, y + this.B, r.w - pad * 2, this.B, C.white);
    y += 12;
    y = this.para(O.role || '', x, y, r.w - pad * 2, fs.body, C.black, { weight: 600 });
    y = this.para('The full version opens as a PDF in a new tab.', x, y + 2, r.w - pad * 2, fs.body, '#404040');
    const bh = this.phone ? 34 : 34, bw = this.phone ? 150 : 150;
    const by = Math.max(y + 10, r.y + r.h - pad - bh);
    this.button(w.id + ':open', r.x + r.w - pad - bw * 2 - 10, by, bw, bh, 'Open resume', { primary: true, ext: true, win: w, size: fs.ui + 0.5, onClick: () => this._h('openUrl', this.LINKS.resume) });
    this.button(w.id + ':cancel', r.x + r.w - pad - bw, by, bw, bh, 'Close', { win: w, onClick: () => this._close(w) });
  }

  // --------------------------------------------------------------- contact

  _drawContact(w, r) {
    const fs = this.M.fs, B = this.B;
    const pad = this.phone ? 10 : 16;
    let y = r.y + pad;
    this.txt('Best places to find me:', r.x + pad, y + 8, fs.body, C.black);
    y += 26;
    const rows = [
      { id: 'github', label: 'GitHub', sub: (this.LINKS.github || '').replace(/^https?:\/\/(www\.)?/, ''), url: this.LINKS.github, icon: 'github' },
      { id: 'linkedin', label: 'LinkedIn', sub: (this.LINKS.linkedin || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), url: this.LINKS.linkedin, icon: 'linkedin' },
    ].filter((q) => q.url);
    const rh = this.phone ? 52 : 54;
    for (const q of rows) {
      const id = w.id + ':' + q.id;
      const hot = this.hot(id), dn = this.down(id);
      const x = r.x + pad, wd = r.w - pad * 2;
      this.fr(x, y, wd, rh, hot || dn ? C.navy : '#ffffff');
      this.bevel(x, y, wd, rh, dn ? 'field' : 'field');
      this.icon(q.icon, x + 12, y + (rh - 32) / 2, 32);
      const col = hot || dn ? '#ffffff' : C.black;
      this.txt(q.label, x + 56, y + rh * 0.36, fs.body + 1, col, { weight: 700 });
      this.txt(this.ellipsis(q.sub, wd - 90, fs.sm), x + 56, y + rh * 0.68, fs.sm, hot || dn ? '#c8d8ff' : '#606060');
      this.glyph(GLYPH.ext, x + wd - 18, y + rh / 2, col, Math.max(1, Math.round(this.k)));
      this.hit(x, y, wd, rh, { id, win: w, cursor: 'hand', tip: 'Opens in a new tab', onClick: () => this._h('openUrl', q.url) });
      y += rh + 8;
    }
    this.txt('Messages to either one reach me.', r.x + pad, y + 8, fs.sm, '#606060');
  }

  // --------------------------------------------------------------- recycle

  _drawRecycle(w, r) {
    const fs = this.M.fs, B = this.B;
    const stH = this.phone ? 24 : 22;
    this.bevel(r.x + 2, r.y + 2, r.w - 4, r.h - stH - 6, 'field');
    this.fr(r.x + 2 + B * 2, r.y + 2 + B * 2, r.w - 4 - B * 4, r.h - stH - 6 - B * 4, '#ffffff');
    const cx = r.x + r.w / 2;
    const top = r.y + (r.h - stH) / 2 - 46;
    this.icon('bin', cx - 16, top, 32);
    this.txt('Contains: 3 abandoned side projects.', cx, top + 52, fs.body, C.black, { align: 'center' });
    this.txt('Just kidding, Ian ships them.', cx, top + 72, fs.body, '#606060', { align: 'center' });
    const sy = r.y + r.h - stH;
    this.bevel(r.x + 2, sy, r.w - 4, stH, 'thin');
    this.txt('0 object(s)', r.x + 8, sy + stH / 2, fs.sm, C.black);
  }

  // -------------------------------------------------------------- terminal

  _termInit(w) {
    w.data = { lines: [], input: '', hist: [], hi: -1, lastKey: this.now };
    const P = (s, a) => w.data.lines.push({ t: s, a });
    P('pboy91 [Version 4.51.1991]');
    P('(C) Copyright Chen Corp 1991-2026.');
    P('');
    P('Available commands:');
    P('  help   dir   open <project>   resume   contact');
    P('  about  mines   cls   ver   exit');
    P('');
    P('Try "dir" to list my projects.');
    P('');
  }

  _termPrint(w, s, a) {
    const L = w.data.lines;
    L.push({ t: s, a });
    if (L.length > 300) L.splice(0, L.length - 300);
  }

  _termKey(w, e) {
    const k = e.key;
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (e.ctrlKey && (k === 'l' || k === 'L')) { w.data.lines = []; this.sceneDirty = true; return true; }
      if (e.ctrlKey && (k === 'c' || k === 'C')) { this._termPrint(w, 'C:\\>' + w.data.input + '^C'); w.data.input = ''; this.sceneDirty = true; return true; }
      return false;
    }
    w.data.lastKey = this.now;
    if (k === 'Enter') { this._termEnter(w); }
    else if (k === 'Backspace') { this._termBack(w); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') {
      const H = w.data.hist;
      if (!H.length) return true;
      if (k === 'ArrowUp') w.data.hi = w.data.hi < 0 ? H.length - 1 : Math.max(0, w.data.hi - 1);
      else w.data.hi = w.data.hi < 0 ? -1 : w.data.hi + 1 >= H.length ? -1 : w.data.hi + 1;
      w.data.input = w.data.hi < 0 ? '' : H[w.data.hi];
      this._a('key');
    } else if (k === 'Tab') { this._termComplete(w); }
    else if (k === 'Escape') { w.data.input = ''; }
    else if (k && k.length === 1) { this._termInsert(w, k); }
    else return false;
    this.sceneDirty = true;
    return true;
  }

  _termInsert(w, ch) {
    if (w.data.input.length < 120) w.data.input += ch;
    w.data.lastKey = this.now;
    this._a('key');
  }
  _termBack(w) { w.data.input = w.data.input.slice(0, -1); w.data.lastKey = this.now; this._a('key'); }

  _termComplete(w) {
    const v = w.data.input;
    const m = v.match(/^(\s*open\s+)(\S*)$/i);
    if (m) {
      const pre = m[2].toLowerCase();
      const hits = this.PROJECTS.filter((p) => p.id.startsWith(pre));
      if (hits.length === 1) w.data.input = m[1] + hits[0].id;
      else if (hits.length > 1) this._termPrint(w, hits.map((p) => p.id).join('  '));
      return;
    }
    const cmds = ['help', 'dir', 'open ', 'resume', 'contact', 'about', 'mines', 'cls', 'ver', 'exit'];
    const hits = cmds.filter((c) => c.startsWith(v.toLowerCase()));
    if (v && hits.length === 1) w.data.input = hits[0];
  }

  _termEnter(w) {
    const raw = w.data.input;
    w.data.input = '';
    w.data.hi = -1;
    w.data.lastKey = this.now;
    this._termPrint(w, 'C:\\>' + raw);
    const line = raw.trim();
    if (line) { w.data.hist.push(line); if (w.data.hist.length > 50) w.data.hist.shift(); }
    this._a('key');
    this._termRun(w, line);
    this.sceneDirty = true;
  }

  _findProject(q) {
    q = (q || '').toLowerCase().replace(/\.(exe|com|lnk)$/, '');
    if (!q) return null;
    return this.PROJECTS.find((p) => p.id === q || p.name.toLowerCase() === q)
      || this.PROJECTS.find((p) => p.id.startsWith(q) || p.name.toLowerCase().startsWith(q)) || null;
  }

  _termRun(w, line) {
    const P = (s, a) => this._termPrint(w, s, a);
    if (!line) return;
    const [cmd0, ...rest] = line.split(/\s+/);
    const cmd = cmd0.toLowerCase();
    const arg = rest.join(' ');
    const O = this.OWNER;
    switch (cmd) {
      case 'help': case '?': case 'commands':
        P('help              this list');
        P('dir               list my projects');
        P('open <project>    open one, like "open kat"');
        P('resume            open my resume (PDF)');
        P('contact           where to find me');
        P('about             a bit about me');
        P('mines             play Mines');
        P('cls               clear the screen');
        P('ver               version info');
        P('exit              close this window');
        P('');
        break;
      case 'dir': case 'ls': {
        P(' Volume in drive C is PBOY91');
        P(' Directory of C:\\PROJECTS');
        P('');
        for (const p of this.PROJECTS) {
          const nm = p.id.toUpperCase().slice(0, 10).padEnd(11, ' ');
          const yr = (p.year || (p.tag === 'new' ? '' : 'ARCH')).padEnd(6, ' ');
          P(nm + yr + (p.desc || ''), { project: p.id });
        }
        P(`       ${this.PROJECTS.length} project(s)`);
        P('');
        P('Type "open <name>", or click one above.');
        P('');
        break;
      }
      case 'open': case 'start': case 'run': case 'cd': {
        if (!arg) { P('Usage: open <project>. Try "dir" first.'); P(''); break; }
        const a = arg.toLowerCase();
        if (['resume', 'resume.pdf'].includes(a)) return this._termRun(w, 'resume');
        if (['mines', 'contact', 'about'].includes(a)) return this._termRun(w, a);
        if (a === 'projects' || a === 'my projects') { P('Opening My Projects...'); P(''); this._openWindow('projects', { page: null }); break; }
        const p = this._findProject(a);
        if (!p) { P('File not found - ' + arg); P(''); break; }
        P('Opening ' + p.name + '...');
        P('');
        this._openWindow('projects', { page: p.id });
        break;
      }
      case 'resume': case 'resume.pdf':
        P('Opening Resume.pdf in a new tab...');
        P('');
        this._h('openUrl', this.LINKS.resume);
        break;
      case 'contact':
        if (this.LINKS.github) P('GitHub    ' + this.LINKS.github, { url: this.LINKS.github });
        if (this.LINKS.linkedin) P('LinkedIn  ' + this.LINKS.linkedin, { url: this.LINKS.linkedin });
        P('');
        break;
      case 'about': case 'whoami':
        P((O.name || 'Ian') + '. ' + (O.role || ''));
        P(O.blurb || '');
        P('');
        break;
      case 'mines': case 'winmine': case 'minesweeper':
        P('Starting Mines...');
        P('');
        this._openWindow('mines', {});
        break;
      case 'cls': case 'clear': w.data.lines = []; break;
      case 'ver': P(''); P('pboy91 Version 4.51. It works on my machine.'); P(''); break;
      case 'exit': case 'quit': this._close(w); break;
      case 'win': P("You're already in pboy91."); P(''); break;
      case 'sudo': P('Nice try. This is DOS.'); P(''); break;
      case 'hi': case 'hello': case 'hey': P('Hi! Type "help" to see what I can do.'); P(''); break;
      case 'format': case 'del': case 'rm': case 'deltree': P('Access denied. Nice try though.'); P(''); break;
      default:
        if (this._findProject(cmd) && this._findProject(cmd).id === cmd) return this._termRun(w, 'open ' + cmd);
        P('Bad command or file name');
        P('');
    }
  }

  _termWrap(t, cols, indent) {
    if (t.length <= cols) return [t];
    const ind = indent && indent < cols - 12 ? indent : 2;
    const out = [];
    let rest = t;
    let first = true;
    while (rest.length) {
      const pre = first ? '' : ' '.repeat(ind);
      const room = cols - pre.length;
      if (rest.length <= room) { out.push(pre + rest); break; }
      let cut = rest.lastIndexOf(' ', room);
      if (cut <= 0) cut = room;
      out.push(pre + rest.slice(0, cut));
      rest = rest.slice(cut).replace(/^ +/, '');
      first = false;
    }
    return out;
  }

  _drawTerminal(w, r) {
    const g = this.g;
    this.fr(r.x, r.y, r.w, r.h, '#000000');
    const size = this.phone ? this.M.fs.mono : 19;
    const lh = size * 1.02;
    const cw = this.tw('M', size, 400, MONO) || size * 0.4;
    const pad = 8;
    const cols = Math.max(10, Math.floor((r.w - pad * 2) / cw));
    const rowsFit = Math.max(1, Math.floor((r.h - pad * 2) / lh));
    const focused = w === this.active;
    // build visible rows from the bottom
    const rows = [];
    const input = 'C:\\>' + w.data.input;
    const inRows = [];
    for (let i = 0; i < Math.max(1, input.length + 1); i += cols) inRows.push(input.slice(i, i + cols));
    for (let i = inRows.length - 1; i >= 0; i--) rows.unshift({ t: inRows[i], input: true, last: i === inRows.length - 1 });
    const L = w.data.lines;
    for (let li = L.length - 1; li >= 0 && rows.length < rowsFit; li--) {
      const ln = L[li];
      const parts = this._termWrap(ln.t || '', cols, ln.a && ln.a.project ? 17 : 0);
      for (let j = parts.length - 1; j >= 0 && rows.length < rowsFit; j--) rows.unshift({ t: parts[j], a: ln.a, first: j === 0 });
    }
    while (rows.length > rowsFit) rows.shift();
    const fg = '#c8c8c8';
    rows.forEach((row, i) => {
      const y = r.y + pad + i * lh;
      if (row.a) {
        const id = w.id + ':ln:' + (row.a.project || row.a.url);
        const hot = this.hot(id);
        const tw = row.t.length * cw;
        if (hot) this.fr(r.x + pad - 2, y, tw + 4, lh, '#c8c8c8');
        this.txt(row.t, r.x + pad, y + lh / 2, size, hot ? '#000' : '#ffffff', { font: MONO });
        this.hit(r.x + pad, y, Math.min(tw, r.w - pad * 2), lh, {
          id, win: w, cursor: 'hand', tip: row.a.project ? 'Open ' + row.a.project : 'Opens in a new tab',
          onClick: () => {
            if (row.a.project) { this._termPrint(w, 'C:\\>open ' + row.a.project); this._termRun(w, 'open ' + row.a.project); }
            else this._h('openUrl', row.a.url);
            this.sceneDirty = true;
          },
        });
      } else {
        this.txt(row.t, r.x + pad, y + lh / 2, size, row.input ? '#ffffff' : fg, { font: MONO });
      }
      if (row.input && row.last) {
        const cx = r.x + pad + row.t.length * cw;
        const on = focused && Math.floor((this.now - (w.data.lastKey || 0)) / 530) % 2 === 0;
        if (on) this.fr(cx, y + lh * 0.12, cw, lh * 0.8, '#c8c8c8');
        else if (!focused) { this.fr(cx, y + lh * 0.78, cw, lh * 0.12, '#808080'); }
      }
    });
    this.hit(r.x, r.y, r.w, r.h, { id: w.id + ':screen', win: w, cursor: 'arrow' });
    // re-push line hits above the screen hit
    const lineHits = this.hits.filter((h) => h.id && h.id.startsWith(w.id + ':ln:'));
    if (lineHits.length) {
      this.hits = this.hits.filter((h) => !(h.id && h.id.startsWith(w.id + ':ln:')));
      this.hits.push(...lineHits);
    }
  }

  // ----------------------------------------------------------------- mines

  _minesCell() {
    if (!this.phone) return 22;
    const avail = this.H - this.M.taskH - this.M.titleH - this.B * 7;
    return clamp(Math.floor((avail - 14 - this.B * 6 - 12) / 9), 14, 30);
  }
  _minesSize() {
    const c = this._minesCell();
    return { w: c * 9 + 28 + this.B * 10, h: c * 9 + 98 + this.B * 10 };
  }

  _minesInit(w) {
    const cells = [];
    for (let i = 0; i < 81; i++) cells.push({ m: false, r: false, f: false, n: 0 });
    w.data = { cells, state: 'ready', flags: 0, start: 0, elapsed: 0, exploded: -1, pressIdx: -1 };
  }

  _minesPlant(w, safe) {
    const d = w.data;
    const sx = safe % 9, sy = Math.floor(safe / 9);
    let placed = 0;
    while (placed < 10) {
      const i = Math.floor(Math.random() * 81);
      const x = i % 9, y = Math.floor(i / 9);
      if (d.cells[i].m || (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1)) continue;
      d.cells[i].m = true;
      placed++;
    }
    for (let i = 0; i < 81; i++) {
      let n = 0;
      this._nb(i, (j) => { if (d.cells[j].m) n++; });
      d.cells[i].n = n;
    }
  }

  _nb(i, fn) {
    const x = i % 9, y = Math.floor(i / 9);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < 9 && ny < 9) fn(ny * 9 + nx);
    }
  }

  _minesReveal(w, i) {
    const d = w.data;
    if (d.state === 'won' || d.state === 'lost') return;
    const c = d.cells[i];
    if (c.f) return;
    if (d.state === 'ready') { this._minesPlant(w, i); d.state = 'playing'; d.start = this.now; d.elapsed = 0; }
    if (c.r) {
      // chord: reveal neighbours when the flags match the number
      let f = 0;
      this._nb(i, (j) => { if (d.cells[j].f) f++; });
      if (f === c.n && c.n > 0) this._nb(i, (j) => { if (!d.cells[j].r && !d.cells[j].f) this._minesOpen(w, j); });
    } else this._minesOpen(w, i);
    this._minesCheck(w);
  }

  _minesOpen(w, i) {
    const d = w.data;
    const stack = [i];
    while (stack.length) {
      const j = stack.pop();
      const c = d.cells[j];
      if (c.r || c.f) continue;
      c.r = true;
      if (c.m) { d.state = 'lost'; d.exploded = j; this._a('error'); return; }
      if (c.n === 0) this._nb(j, (q) => { if (!d.cells[q].r) stack.push(q); });
    }
  }

  _minesCheck(w) {
    const d = w.data;
    if (d.state === 'lost') { for (const c of d.cells) if (c.m && !c.f) c.r = true; return; }
    if (d.cells.every((c) => c.m || c.r)) {
      d.state = 'won';
      for (const c of d.cells) if (c.m) c.f = true;
      d.flags = 10;
    }
  }

  _minesFlag(w, i) {
    const d = w.data;
    if (d.state === 'won' || d.state === 'lost') return;
    const c = d.cells[i];
    if (c.r) return;
    c.f = !c.f;
    d.flags += c.f ? 1 : -1;
    this._a('click');
  }

  _drawSeg(x, y, n) {
    // three 7-seg digits, red on black
    const dw = 13, dh = 23, t = 2.4;
    this.fr(x, y, dw * 3 + 4, dh + 4, '#000');
    const s = n < 0 ? '-' + String(Math.min(99, -n)).padStart(2, '0') : String(Math.min(999, n)).padStart(3, '0');
    for (let k = 0; k < 3; k++) {
      const segs = SEG[s[k]] || '';
      const ox = x + 2 + k * dw + 1.5, oy = y + 2 + 1;
      const w = dw - 3, h = dh - 2;
      const S = {
        a: [ox + t * 0.5, oy, w - t, t], b: [ox + w - t, oy + t * 0.5, t, h / 2 - t * 0.5], c: [ox + w - t, oy + h / 2, t, h / 2 - t * 0.5],
        d: [ox + t * 0.5, oy + h - t, w - t, t], e: [ox, oy + h / 2, t, h / 2 - t * 0.5], f: [ox, oy + t * 0.5, t, h / 2 - t * 0.5], g: [ox + t * 0.5, oy + h / 2 - t / 2, w - t, t],
      };
      for (const key of 'abcdefg') {
        const [a, b, c2, d2] = S[key];
        this.fr(a, b, c2, d2, segs.includes(key) ? '#ff1a1a' : '#3a0000');
      }
    }
  }

  _drawSmiley(cx, cy, r, mood) {
    const g = this.g, k = this.k;
    const m = this.m;
    const X = (v) => v * k;
    cx += m / k; cy += m / k;
    g.beginPath(); g.arc(X(cx), X(cy), X(r), 0, Math.PI * 2); g.fillStyle = '#ffff00'; g.fill();
    g.lineWidth = Math.max(1, this.b * 0.75); g.strokeStyle = '#000'; g.stroke();
    g.fillStyle = '#000';
    const e = r * 0.32;
    if (mood === 'cool') {
      g.fillRect(X(cx - r * 0.7), X(cy - r * 0.3), X(r * 1.4), X(r * 0.12));
      g.fillRect(X(cx - r * 0.62), X(cy - r * 0.3), X(r * 0.5), X(r * 0.32));
      g.fillRect(X(cx + r * 0.12), X(cy - r * 0.3), X(r * 0.5), X(r * 0.32));
    } else if (mood === 'dead') {
      g.lineWidth = Math.max(1, this.b * 0.7);
      for (const sx of [-1, 1]) {
        const ex = cx + sx * e, ey = cy - r * 0.22, q = r * 0.15;
        g.beginPath(); g.moveTo(X(ex - q), X(ey - q)); g.lineTo(X(ex + q), X(ey + q)); g.moveTo(X(ex + q), X(ey - q)); g.lineTo(X(ex - q), X(ey + q)); g.stroke();
      }
    } else {
      for (const sx of [-1, 1]) g.fillRect(X(cx + sx * e - r * 0.08), X(cy - r * 0.32), Math.max(2, X(r * 0.16)), Math.max(2, X(r * 0.2)));
    }
    g.lineWidth = Math.max(1, this.b * 0.75);
    g.beginPath();
    if (mood === 'oh') { g.arc(X(cx), X(cy + r * 0.35), X(r * 0.2), 0, Math.PI * 2); g.stroke(); }
    else if (mood === 'dead') { g.arc(X(cx), X(cy + r * 0.6), X(r * 0.35), Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    else { g.arc(X(cx), X(cy + r * 0.05), X(r * 0.48), Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
  }

  _drawMines(w, r) {
    const d = w.data, B = this.B;
    const cell = this._minesCell();
    const bw = cell * 9;
    const natW = bw + 20 + B * 6;
    const side = this.phone;
    const sideW = 96;
    const ox = side ? r.x + Math.max(4, (r.w - natW - sideW - 10) / 2) + sideW + 10 : r.x + Math.max(4, (r.w - natW) / 2);
    let y = r.y + 6;
    // header: a strip on top, or a column on the left on phones
    const hh = side ? 150 : 40;
    const hx = side ? ox - sideW - 10 : ox, hw = side ? sideW : natW;
    this.bevel(hx, y, hw, hh, 'sunken');
    const fsz = side ? 40 : 30;
    let fx, fy;
    if (side) {
      this._drawSeg(hx + (hw - 43) / 2, y + 12, 10 - d.flags);
      this._drawSeg(hx + (hw - 43) / 2, y + hh - 12 - 27, d.elapsed);
      fx = hx + (hw - fsz) / 2; fy = y + (hh - fsz) / 2;
    } else {
      this._drawSeg(ox + 8, y + (hh - 27) / 2, 10 - d.flags);
      this._drawSeg(ox + natW - 8 - 43, y + (hh - 27) / 2, d.elapsed);
      fx = ox + natW / 2 - fsz / 2; fy = y + (hh - fsz) / 2;
    }
    const faceId = w.id + ':face';
    const fdn = this.down(faceId);
    this.fr(fx, fy, fsz, fsz, C.face);
    this.bevel(fx, fy, fsz, fsz, fdn ? 'pressed' : 'raised');
    let mood = 'smile';
    if (d.state === 'won') mood = 'cool';
    else if (d.state === 'lost') mood = 'dead';
    else if (this.press && this.press.id === w.id + ':board' && !this.press.cancel) mood = 'oh';
    this._drawSmiley(fx + fsz / 2 + (fdn ? B : 0), fy + fsz / 2 + (fdn ? B : 0), fsz * 0.34, mood);
    this.hit(fx, fy, fsz, fsz, { id: faceId, win: w, cursor: 'hand', tip: 'New game', onClick: () => { this._minesInit(w); this.sceneDirty = true; } });
    if (!side) y += hh + 8;
    // board
    this.bevel(ox, y, natW, bw + B * 6 + 12, 'sunken');
    const bx = ox + (natW - bw) / 2, by = y + B * 3 + 6;
    const pIdx = this.press && this.press.id === w.id + ':board' && !this.press.cancel && this.hoverId === w.id + ':board' ? this._cellAt(bx, by, cell, this.mouse.x, this.mouse.y) : -1;
    for (let i = 0; i < 81; i++) {
      const c = d.cells[i];
      const cx = bx + (i % 9) * cell, cy = by + Math.floor(i / 9) * cell;
      if (c.r) {
        this.fr(cx, cy, cell, cell, i === d.exploded ? '#ff0000' : C.face);
        this.fr(cx, cy, cell, B, C.shadow);
        this.fr(cx, cy, B, cell, C.shadow);
        if (c.m) this.icon('mine', cx + cell * 0.1, cy + cell * 0.1, cell * 0.8);
        else if (c.n) this.bmp(MINE_DIGITS[c.n], cx + cell / 2 + B / 2, cy + cell / 2 + B / 2, Math.max(1, Math.round(cell * this.k / 13)), { X: MINE_COLORS[c.n] });
      } else if (i === pIdx && !c.f) {
        this.fr(cx, cy, cell, cell, C.face);
        this.fr(cx, cy, cell, B, C.shadow);
        this.fr(cx, cy, B, cell, C.shadow);
      } else {
        this.fr(cx, cy, cell, cell, C.face);
        this.bevel(cx, cy, cell, cell, 'raised');
        if (c.f) {
          const gp = Math.max(1, Math.round(cell * this.k / 12));
          this.bmp(FLAG, cx + cell / 2, cy + cell / 2, gp, { R: '#ff0000', B: '#000000' });
          if (d.state === 'lost' && !c.m) {
            // wrong flag: cross it out
            this.bmp(GLYPH.close, cx + cell / 2, cy + cell / 2, gp, { B: '#ff0000' });
          }
        }
      }
    }
    const cellAt = (mx, my) => this._cellAt(bx, by, cell, mx, my);
    this.hit(bx, by, bw, bw, {
      id: w.id + ':board', win: w, cursor: 'hand',
      onDown: (mx, my, btn) => {
        if (btn === 2) {
          const i = cellAt(mx, my);
          if (i >= 0) this._minesFlag(w, i);
          this.press.cancel = true;
        }
        this.sceneDirty = true;
      },
      onLong: (mx, my) => { const i = cellAt(mx, my); if (i >= 0) this._minesFlag(w, i); },
      onClick: (mx, my) => { const i = cellAt(mx, my); if (i >= 0) this._minesReveal(w, i); this.sceneDirty = true; },
    });
    const msg = d.state === 'won' ? 'You win. Ian is impressed.' : d.state === 'lost' ? (side ? 'Boom. Tap the face to retry.' : 'Boom. Click the face to retry.') : side ? 'Hold a square to flag it.' : 'Right-click to flag.';
    if (side) this.para(msg, hx, y + hh + 8, hw + 4, this.M.fs.sm, '#303030', { lh: 1.3 });
    else this.txt(msg, ox + natW / 2, by + bw + 6 + B * 3 + 14, this.M.fs.sm, '#303030', { align: 'center' });
  }

  _cellAt(bx, by, cell, mx, my) {
    const cx = Math.floor((mx - bx) / cell), cy = Math.floor((my - by) / cell);
    if (cx < 0 || cy < 0 || cx > 8 || cy > 8) return -1;
    return cy * 9 + cx;
  }

  // ------------------------------------------------------------ screensaver

  _startSaver() {
    const doors = [];
    for (let i = 0; i < 26; i++) doors.push(this._newDoor(true));
    this.saver = { doors, last: 0, ax: this.mouse.x, ay: this.mouse.y };
    this.menu = null;
    this.tip = null;
    this._wantKb(false);
    this.sceneDirty = true;
  }
  _newDoor(any) {
    return { x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: any ? 0.15 + Math.random() * 0.85 : 1 };
  }
  _stepSaver() {
    for (let i = 0; i < this.saver.doors.length; i++) {
      const d = this.saver.doors[i];
      d.z -= 0.0085;
      if (d.z <= 0.06) { const n = this._newDoor(false); d.x = n.x; d.y = n.y; d.z = n.z; }
    }
  }
  _drawSaver() {
    const g = this.g;
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.CW, this.CH);
    const ds = this.saver.doors.slice().sort((a, b) => b.z - a.z);
    const cx = this.W / 2, cy = this.H / 2;
    for (const d of ds) {
      const sx = cx + (d.x / d.z) * this.W * 0.25, sy = cy + (d.y / d.z) * this.H * 0.25;
      const h = 14 / d.z;
      if (sx < -h || sy < -h || sx > this.W + h || sy > this.H + h) continue;
      g.globalAlpha = clamp((1 - d.z) * 2.2, 0, 1);
      this.door(sx - h * 0.34, sy - h / 2, h);
    }
    g.globalAlpha = 1;
  }
  _endSaver() {
    this.saver = null;
    this.lastInput = this.now;
    this._syncKb();
    this.sceneDirty = true;
  }

  // ------------------------------------------------------------- pointer

  _move(lx, ly) {
    if (this.drag) {
      const d = this.drag;
      if (d.scroll) { this._dragScroll(ly); return; }
      const w = d.w;
      w.x = lx - d.dx;
      w.y = ly - d.dy;
      this._clampWin(w);
      this.sceneDirty = true;
      return;
    }
    const p = this.press;
    if (p && !p.cancel && !p.scrolling && p.win && p.button !== 2) {
      // touch style drag to scroll inside a scrollable well
      const s = this._scrollAt(p.win, p.sx, p.sy);
      if (s && Math.abs(ly - p.sy) > 7 / this.k * 2.5) { p.scrolling = s; p.cancel = true; p.lastY = ly; }
    }
    if (p && p.scrolling) {
      const s = p.scrolling;
      this.hoverId = null;
      this.hoverHit = null;
      s.y = clamp(s.y - (ly - p.lastY), 0, s.max);
      p.lastY = ly;
      this.sceneDirty = true;
      return;
    }
    if (p && !p.cancel && p.hit && p.hit.onLong && Math.hypot(lx - p.sx, ly - p.sy) > 6) p.cancel = true;
    const h = this._hitAt(lx, ly);
    const id = h ? h.id : null;
    if (id !== this.hoverId || (h && h.onHover && id === this.hoverId && false)) {
      this.hoverId = id;
      this.hoverHit = h;
      this.hoverStart = this.now;
      if (this.tip) this.tip = null;
      if (h && h.onHover) h.onHover();
      this.sceneDirty = true;
    } else {
      this.hoverHit = h;
      if (this.tip) { this.tip = null; this.sceneDirty = true; }
      this.hoverStart = this.now;
      if (id && id.endsWith(':board')) this.sceneDirty = true;
    }
  }

  _scrollAt(w, x, y) {
    const st = w.data && w.data.scrolls;
    if (!st) return null;
    for (const k in st) {
      const s = st[k];
      if (s.max > 0 && s.view && inR(x, y, s.view)) return s;
    }
    return null;
  }

  _down(lx, ly, button) {
    const h = this._hitAt(lx, ly);
    this.tip = null;
    this.hoverId = h ? h.id : null;
    this.hoverHit = h;
    if (this.dialog && !(h && h.dialog)) { this._a('error'); this.press = null; return; }
    this._a('click');
    if (this.menu && !(h && h.menu) && !(h && h.id === 'start')) {
      this.menu = null;
      this.sceneDirty = true;
      this.press = null;
      this.swallowUp = true;
      return;
    }
    if (h && h.win && h.win !== this.active) this._focus(h.win);
    this.press = { id: h ? h.id : null, hit: h, win: h ? h.win : null, x: lx, y: ly, sx: lx, sy: ly, t: this.now, button, cancel: false };
    if (h && h.onDown) h.onDown(lx, ly, button);
    this.sceneDirty = true;
  }

  _up(lx, ly) {
    if (this.swallowUp) { this.swallowUp = false; this.press = null; return; }
    const p = this.press;
    this.press = null;
    if (this.drag) { this.drag = null; this.sceneDirty = true; return; }
    if (p && !p.cancel && p.hit && p.button !== 2) {
      const h = this._hitAt(lx, ly);
      if (h && h.id === p.id && p.hit.onClick) p.hit.onClick(lx, ly, p.button);
    }
    if (this.phone) { this.hoverId = null; this.hoverHit = null; }
    this.rehover = true;
    this.sceneDirty = true;
  }
}

export default ScreenOS;
