// pboyPaint: a tiny paint program hosted through the ScreenOS app protocol.
// The picture is a small pixel buffer shown at a whole-number zoom, so every
// tool works on chunky, crisp pixels and the fill tool stays fast.

const PALETTE = [
  '#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080',
  '#ffffff', '#c0c0c0', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff',
];

const PAL = { B: '#000000', W: '#ffffff', Y: '#f3c64a', R: '#d02020', G: '#a0a0a0', D: '#505050', P: '#f4a0b4', L: '#2060d0' };
const TOOL_ICONS = {
  pencil: ['..........BB.', '.........BPPB', '........BYBPB', '.......BYYYB.', '......BYYYB..', '.....BYYYB...', '....BYYYB....', '...BYYYB.....', '..BYYYB......', '..BWYB.......', '.BWWB........', '.BBB.........', '.B...........'],
  brush: ['..........BB.', '.........BDDB', '........BDDB.', '.......BDDB..', '......BDDB...', '.....BBDB....', '....BGGB.....', '...BGGGB.....', '..BRRGB......', '.BRRRB.......', '.BRRB........', 'BRRB.........', 'BBB..........'],
  spray: ['......B.B.B..', '.......B.B.B.', '......B.B.B..', '.BBB...B.B.B.', '.BGB.........', 'BBBBB........', 'BWWWB........', 'BLLLB........', 'BLWLB........', 'BLLLB........', 'BLLLB........', 'BWWWB........', 'BBBBB........'],
  eraser: ['.............', '.............', '.....BBBBBBB.', '....BPPPPPPB.', '...BPPPPPPBB.', '..BPPPPPPBWB.', '.BPPPPPPBWB..', 'BBBBBBBBWB...', 'BWWWWWWBWB...', 'BWWWWWWBB....', 'BBBBBBBB.....', '.............', '.............'],
  fill: ['....BB.......', '...B..B......', '...B.BBB.....', '...BBWWWB....', '..BWWWWWWB...', '.BWWWWWWWWB..', 'BWWWWWWWWBLB.', '.BWWWWWWBLLB.', '..BWWWWB.LLB.', '...BWWB..LLB.', '....BB...LB..', '.........B...', '.............'],
  picker: ['..........BB.', '.........BBBB', '.......BBBBB.', '........BBB..', '.......BWBB..', '......BWWB...', '.....BWWB....', '....BWWB.....', '...BWWB......', '..BLWB.......', '.BLLB........', '.BLB.........', 'B............'],
  line: ['BB...........', 'BBB..........', '.BBB.........', '..BBB........', '...BBB.......', '....BBB......', '.....BBB.....', '......BBB....', '.......BBB...', '........BBB..', '.........BBB.', '..........BBB', '...........BB'],
  rect: ['.............', 'BBBBBBBBBBBBB', 'BBBBBBBBBBBBB', 'BB.........BB', 'BB.........BB', 'BB.........BB', 'BB.........BB', 'BB.........BB', 'BB.........BB', 'BB.........BB', 'BBBBBBBBBBBBB', 'BBBBBBBBBBBBB', '.............'],
};
const TOOLS = [
  { id: 'pencil', tip: 'Pencil' }, { id: 'brush', tip: 'Brush' },
  { id: 'spray', tip: 'Airbrush' }, { id: 'eraser', tip: 'Eraser' },
  { id: 'fill', tip: 'Fill' }, { id: 'picker', tip: 'Pick colour' },
  { id: 'line', tip: 'Line' }, { id: 'rect', tip: 'Rectangle' },
];

function rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function hex(r, g, b) { return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''); }
const inBox = (x, y, b) => b && x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;

// the desktop / Start menu icon: a palette with a brush
export function paintIcon(ctx, x, y, size) {
  const u = size / 32;
  const r = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * u), Math.round(y + b * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u))); };
  // palette board
  for (let dy = -10; dy <= 10; dy++) {
    const w = Math.round(Math.sqrt(Math.max(0, 1 - (dy * dy) / 110)) * 13);
    r(15 - w, 18 + dy, w * 2, 1, '#5a3a14');
    if (w > 1) r(16 - w, 18 + dy, w * 2 - 2, 1, '#e8c890');
  }
  r(9, 20, 5, 5, '#5a3a14'); r(10, 21, 3, 3, '#ffffff');
  r(7, 12, 4, 4, '#e02020'); r(13, 10, 4, 4, '#2060e0'); r(19, 12, 4, 4, '#20a020'); r(21, 18, 4, 4, '#f0c020');
  // brush across it
  for (let i = 0; i < 12; i++) { r(17 + i, 15 - i, 2, 2, '#202020'); r(18 + i, 15 - i, 1, 1, '#c08040'); }
  r(14, 16, 4, 4, '#202020'); r(15, 17, 2, 2, '#e02020');
}

export function createPaint(ui, env) {
  // ui: { k(), phone(), font(sizeLogical, weight), sfx(name) }
  const st = {
    tool: 'pencil', fg: 0, bg: 8,
    iw: 0, ih: 0, data: null, undo: null, buf: null, bufDirty: true,
    ps: 2, L: null, drawing: null, dirty: true, hover: null, lastSpray: 0, rect: null,
  };
  const app = {
    preferredSize: { w: 520, h: 372 },
    resizable: true,
    wantsKeyboard: false,
    cursor: 'arrow',
    draw, update, pointer, key, focus() { st.dirty = true; }, destroy() { st.data = null; st.img = null; st.buf = null; },
  };

  function makeBuf(w, h) {
    const doc = typeof document !== 'undefined' ? document : null;
    if (doc && doc.createElement) { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; }
    return new OffscreenCanvas(w, h);
  }

  function ensureImage(iw, ih) {
    iw = Math.max(32, iw); ih = Math.max(24, ih);
    if (st.data && iw <= st.iw && ih <= st.ih) return;
    const nw = Math.max(iw, st.iw), nh = Math.max(ih, st.ih);
    const buf = makeBuf(nw, nh);
    const img = buf.getContext('2d').createImageData(nw, nh);
    const d = img.data;
    d.fill(255);
    if (st.data) {
      for (let y = 0; y < st.ih; y++) d.set(st.data.subarray(y * st.iw * 4, (y + 1) * st.iw * 4), y * nw * 4);
    }
    st.img = img; st.data = d; st.iw = nw; st.ih = nh; st.undo = null;
    st.buf = buf;
    st.bufDirty = true;
  }

  // ---------------------------------------------------------------- layout
  function layout(rect) {
    const u = ui.k(), phone = ui.phone();
    const pad = Math.round(4 * u);
    const t = Math.max(1, Math.round(u * 1.2));
    const btn = Math.round((phone ? 21 : 24) * u);
    const gap = Math.max(1, Math.round(2 * u));
    const tbW = btn * 2 + gap;
    const tools = TOOLS.map((tl, i) => ({ id: tl.id, x: pad + (i % 2) * (btn + gap), y: pad + Math.floor(i / 2) * (btn + gap), w: btn, h: btn }));
    const toolsBottom = pad + 4 * (btn + gap);
    const sbH = Math.round((phone ? 19 : 18) * u);
    const undo = { x: pad, y: toolsBottom + gap * 2, w: tbW, h: sbH };
    const clear = { x: pad, y: undo.y + sbH + gap * 2, w: tbW, h: sbH };
    const cs = Math.round((phone ? 15 : 13) * u);
    const palH = cs * 2;
    const palY = rect.h - pad - palH;
    const sw = { x: pad, y: palY, w: palH + gap * 2, h: palH };
    const palX = sw.x + sw.w + gap * 2;
    const cells = PALETTE.map((c, i) => ({ i, x: palX + (i % 8) * cs, y: palY + Math.floor(i / 8) * cs, w: cs, h: cs }));
    const ws = { x: pad + tbW + pad, y: pad, w: rect.w - (pad + tbW + pad) - pad, h: palY - pad * 2 };
    const ps = Math.max(2, Math.round(u * 1.6));
    const inset = t * 2;
    return { u, t, pad, tools, undo, clear, cells, sw, ws, ps, inset, w: rect.w, h: rect.h, phone };
  }

  // ------------------------------------------------------------- pixel ops
  function setPx(x, y, c) {
    if (x < 0 || y < 0 || x >= st.iw || y >= st.ih) return;
    const i = (y * st.iw + x) * 4;
    st.data[i] = c[0]; st.data[i + 1] = c[1]; st.data[i + 2] = c[2]; st.data[i + 3] = 255;
  }
  function getPx(x, y) {
    const i = (y * st.iw + x) * 4;
    return [st.data[i], st.data[i + 1], st.data[i + 2]];
  }
  function stamp(x, y, c, tool) {
    if (tool === 'pencil') return setPx(x, y, c);
    if (tool === 'brush') {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) setPx(x + dx, y + dy, c);
      setPx(x, y - 2, c); setPx(x, y + 2, c); setPx(x - 2, y, c); setPx(x + 2, y, c);
      return;
    }
    if (tool === 'eraser') { for (let dy = -3; dy <= 2; dy++) for (let dx = -3; dx <= 2; dx++) setPx(x + dx, y + dy, c); return; }
    // line + rect: 2px pen
    setPx(x, y, c); setPx(x + 1, y, c); setPx(x, y + 1, c); setPx(x + 1, y + 1, c);
  }
  function linePts(x0, y0, x1, y1, fn) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, n = 0;
    for (;;) {
      fn(x0, y0);
      if ((x0 === x1 && y0 === y1) || ++n > 4000) break;
      const e2 = err * 2;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function rectPts(x0, y0, x1, y1, fn) {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
    for (let x = ax; x <= bx; x++) { fn(x, ay); fn(x, by); }
    for (let y = ay; y <= by; y++) { fn(ax, y); fn(bx, y); }
  }
  function flood(x, y, c) {
    if (x < 0 || y < 0 || x >= st.iw || y >= st.ih) return;
    const t0 = getPx(x, y);
    if (t0[0] === c[0] && t0[1] === c[1] && t0[2] === c[2]) return;
    const W = st.iw, H = st.ih, d = st.data;
    const same = (px, py) => { const i = (py * W + px) * 4; return d[i] === t0[0] && d[i + 1] === t0[1] && d[i + 2] === t0[2]; };
    const stack = [[x, y]];
    while (stack.length) {
      const [sx, sy] = stack.pop();
      let lx = sx;
      while (lx > 0 && same(lx - 1, sy)) lx--;
      let rx = sx;
      while (rx < W - 1 && same(rx + 1, sy)) rx++;
      for (let i = lx; i <= rx; i++) setPx(i, sy, c);
      for (const ny of [sy - 1, sy + 1]) {
        if (ny < 0 || ny >= H) continue;
        let run = false;
        for (let i = lx; i <= rx; i++) {
          if (same(i, ny)) { if (!run) { stack.push([i, ny]); run = true; } } else run = false;
        }
      }
    }
  }
  function spray(x, y, c) {
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 6;
      setPx(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), c);
    }
  }
  function snapshot() { st.undo = { data: new Uint8ClampedArray(st.data), iw: st.iw, ih: st.ih }; }
  function changed() { st.bufDirty = true; st.dirty = true; }

  // ------------------------------------------------------------------ draw
  function bevel(ctx, b, t, down) {
    const tl = down ? ['#000000', '#808080'] : ['#ffffff', '#dfdfdf'];
    const br = down ? ['#ffffff', '#dfdfdf'] : ['#000000', '#808080'];
    let { x, y, w, h } = b;
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = br[i]; ctx.fillRect(x, y + h - t, w, t); ctx.fillRect(x + w - t, y, t, h);
      ctx.fillStyle = tl[i]; ctx.fillRect(x, y, w - t, t); ctx.fillRect(x, y, t, h - t);
      x += t; y += t; w -= t * 2; h -= t * 2;
    }
  }
  function sunken(ctx, b, t) {
    ctx.fillStyle = '#808080'; ctx.fillRect(b.x, b.y, b.w, t); ctx.fillRect(b.x, b.y, t, b.h);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(b.x, b.y + b.h - t, b.w, t); ctx.fillRect(b.x + b.w - t, b.y, t, b.h);
  }
  function glyph(ctx, rows, cx, cy, px) {
    const gw = rows[0].length * px, gh = rows.length * px;
    const ox = Math.round(cx - gw / 2), oy = Math.round(cy - gh / 2);
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
      const col = PAL[rows[r][c]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ox + c * px, oy + r * px, px, px);
    }
  }
  function textBtn(ctx, b, label, L, down) {
    ctx.fillStyle = '#c0c0c0'; ctx.fillRect(b.x, b.y, b.w, b.h);
    bevel(ctx, b, L.t, down);
    ctx.font = ui.font(L.phone ? 10.5 : 11, 400);
    ctx.fillStyle = '#000000'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const o = down ? L.t : 0;
    ctx.fillText(label, b.x + b.w / 2 + o, b.y + b.h / 2 + o);
  }

  function draw(ctx, rect) {
    const L = layout(rect);
    st.L = L; st.rect = rect;
    ctx.save();
    ctx.translate(rect.x, rect.y);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#c0c0c0';
    ctx.fillRect(0, 0, rect.w, rect.h);
    // workspace + picture
    const ws = L.ws;
    ctx.fillStyle = '#808080';
    ctx.fillRect(ws.x, ws.y, ws.w, ws.h);
    sunken(ctx, ws, L.t);
    const ps = L.ps;
    ensureImage(Math.floor((ws.w - L.inset * 2) / ps), Math.floor((ws.h - L.inset * 2) / ps));
    st.ps = ps;
    if (st.bufDirty) {
      const bx = st.buf.getContext('2d');
      bx.putImageData(st.img, 0, 0);
      st.bufDirty = false;
    }
    const vw = Math.min(st.iw, Math.floor((ws.w - L.inset * 2) / ps)), vh = Math.min(st.ih, Math.floor((ws.h - L.inset * 2) / ps));
    const cx = ws.x + L.inset, cy = ws.y + L.inset;
    st.view = { x: cx, y: cy, w: vw * ps, h: vh * ps, vw, vh };
    ctx.fillStyle = '#000000';
    ctx.fillRect(cx + L.t, cy + L.t, vw * ps, vh * ps);
    ctx.drawImage(st.buf, 0, 0, vw, vh, cx, cy, vw * ps, vh * ps);
    // rubber band preview for line / rect
    const dr = st.drawing;
    if (dr && (dr.tool === 'line' || dr.tool === 'rect') && dr.cur) {
      ctx.save();
      ctx.beginPath(); ctx.rect(cx, cy, vw * ps, vh * ps); ctx.clip();
      ctx.fillStyle = PALETTE[dr.col];
      const fn = (x, y) => ctx.fillRect(cx + x * ps, cy + y * ps, ps * 2, ps * 2);
      if (dr.tool === 'line') linePts(dr.x0, dr.y0, dr.cur.x, dr.cur.y, fn);
      else rectPts(dr.x0, dr.y0, dr.cur.x, dr.cur.y, fn);
      ctx.restore();
    }
    // tools
    const px = Math.max(1, Math.round(L.u * (L.phone ? 1.25 : 1.3)));
    for (const tb of L.tools) {
      const on = st.tool === tb.id;
      ctx.fillStyle = on ? '#e0e0e0' : '#c0c0c0';
      ctx.fillRect(tb.x, tb.y, tb.w, tb.h);
      if (on) {
        // the pressed, dithered look of a latched Win95 button
        ctx.fillStyle = '#ffffff';
        const s = Math.max(1, Math.round(L.u));
        for (let yy = tb.y; yy < tb.y + tb.h; yy += s) for (let xx = tb.x + (((yy - tb.y) / s) % 2) * s; xx < tb.x + tb.w; xx += s * 2) ctx.fillRect(xx, yy, s, s);
      }
      bevel(ctx, tb, L.t, on);
      glyph(ctx, TOOL_ICONS[tb.id], tb.x + tb.w / 2 + (on ? L.t : 0), tb.y + tb.h / 2 + (on ? L.t : 0), px);
    }
    textBtn(ctx, L.undo, 'Undo', L, st.hover === 'undo:down');
    textBtn(ctx, L.clear, 'Clear', L, st.hover === 'clear:down');
    // colour swatch: background square behind, foreground in front
    const sw = L.sw;
    ctx.fillStyle = '#c0c0c0'; ctx.fillRect(sw.x, sw.y, sw.w, sw.h);
    sunken(ctx, sw, L.t);
    const q = Math.round(sw.h * 0.5);
    const bgB = { x: sw.x + sw.w - q - L.t * 3, y: sw.y + sw.h - q - L.t * 3, w: q, h: q };
    const fgB = { x: sw.x + L.t * 3, y: sw.y + L.t * 3, w: q, h: q };
    for (const [b, ci] of [[bgB, st.bg], [fgB, st.fg]]) {
      ctx.fillStyle = '#000000'; ctx.fillRect(b.x - L.t, b.y - L.t, b.w + L.t * 2, b.h + L.t * 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = PALETTE[ci]; ctx.fillRect(b.x + L.t, b.y + L.t, b.w - L.t * 2, b.h - L.t * 2);
    }
    for (const c of L.cells) {
      ctx.fillStyle = '#808080'; ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(c.x + L.t, c.y + L.t, c.w - L.t, c.h - L.t);
      ctx.fillStyle = PALETTE[c.i]; ctx.fillRect(c.x + L.t, c.y + L.t, c.w - L.t * 2, c.h - L.t * 2);
    }
    // hint next to the palette
    const hx = L.cells[7].x + L.cells[7].w + L.pad * 2;
    if (hx < rect.w - 40 * L.u) {
      ctx.font = ui.font(L.phone ? 9.5 : 10.5, 400);
      ctx.fillStyle = '#404040'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const msg = L.phone ? 'Tap a colour' : 'Pick a colour, then draw. Ctrl+Z undoes.';
      const max = rect.w - hx - L.pad;
      let s = msg;
      while (s.length > 4 && ctx.measureText(s).width > max) s = s.slice(0, -2);
      if (s === msg) ctx.fillText(s, hx, L.sw.y + L.sw.h / 2);
    }
    ctx.restore();
    st.dirty = false;
  }

  // ----------------------------------------------------------------- input
  function toImg(x, y) {
    const v = st.view;
    return { x: Math.floor((x - v.x) / st.ps), y: Math.floor((y - v.y) / st.ps) };
  }
  function inView(x, y) { const v = st.view; return v && x >= v.x && y >= v.y && x < v.x + v.w && y < v.y + v.h; }

  function pointer(type, x, y, button = 0) {
    const L = st.L;
    if (!L) return;
    if (type === 'move' || type === 'down') app.cursor = inView(x, y) || st.drawing ? 'cross' : 'arrow';
    if (type === 'leave') { app.cursor = 'arrow'; if (st.hover && st.hover.endsWith(':down')) { st.hover = null; st.dirty = true; } return; }
    if (type === 'down') {
      const col = button === 2 ? st.bg : st.fg;
      for (const tb of L.tools) if (inBox(x, y, tb)) { st.tool = tb.id; ui.sfx('click2'); st.dirty = true; return; }
      if (inBox(x, y, L.undo)) { st.hover = 'undo:down'; st.dirty = true; return; }
      if (inBox(x, y, L.clear)) { st.hover = 'clear:down'; st.dirty = true; return; }
      for (const c of L.cells) if (inBox(x, y, c)) { if (button === 2) st.bg = c.i; else st.fg = c.i; st.dirty = true; ui.sfx('click2'); return; }
      if (inBox(x, y, L.sw)) { const t = st.fg; st.fg = st.bg; st.bg = t; st.dirty = true; return; }
      if (!inView(x, y)) return;
      const p = toImg(x, y);
      const c = rgb(PALETTE[col]);
      if (st.tool === 'picker') {
        const px = getPx(p.x, p.y);
        const h = hex(px[0], px[1], px[2]);
        const idx = PALETTE.indexOf(h);
        if (idx >= 0) { if (button === 2) st.bg = idx; else st.fg = idx; }
        st.tool = st.prevTool || 'pencil';
        st.dirty = true;
        return;
      }
      st.prevTool = st.tool;
      snapshot();
      if (st.tool === 'fill') { flood(p.x, p.y, c); changed(); return; }
      const tool = st.tool;
      const ink = tool === 'eraser' ? rgb(PALETTE[st.bg]) : c;
      st.drawing = { tool, col: tool === 'eraser' ? st.bg : col, ink, x0: p.x, y0: p.y, lx: p.x, ly: p.y, cur: { x: p.x, y: p.y }, held: { x: p.x, y: p.y } };
      if (tool === 'pencil' || tool === 'brush' || tool === 'eraser') { stamp(p.x, p.y, ink, tool); changed(); }
      else if (tool === 'spray') { spray(p.x, p.y, ink); changed(); }
      st.dirty = true;
      return;
    }
    if (type === 'move') {
      const dr = st.drawing;
      if (!dr) return;
      const p = toImg(x, y);
      if (dr.tool === 'pencil' || dr.tool === 'brush' || dr.tool === 'eraser') {
        linePts(dr.lx, dr.ly, p.x, p.y, (a, b) => stamp(a, b, dr.ink, dr.tool));
        dr.lx = p.x; dr.ly = p.y;
        changed();
      } else if (dr.tool === 'spray') { dr.held = p; }
      else { dr.cur = p; st.dirty = true; }
      return;
    }
    if (type === 'up') {
      if (st.hover === 'undo:down') { st.hover = null; if (inBox(x, y, L.undo)) doUndo(); st.dirty = true; return; }
      if (st.hover === 'clear:down') { st.hover = null; if (inBox(x, y, L.clear)) doClear(); st.dirty = true; return; }
      const dr = st.drawing;
      if (!dr) return;
      st.drawing = null;
      const p = toImg(x, y);
      if (dr.tool === 'line') linePts(dr.x0, dr.y0, p.x, p.y, (a, b) => stamp(a, b, dr.ink, 'line'));
      else if (dr.tool === 'rect') rectPts(dr.x0, dr.y0, p.x, p.y, (a, b) => stamp(a, b, dr.ink, 'rect'));
      changed();
      app.cursor = inView(x, y) ? 'cross' : 'arrow';
    }
  }

  function doUndo() {
    if (!st.undo) return;
    if (st.undo.iw === st.iw && st.undo.ih === st.ih) {
      const cur = new Uint8ClampedArray(st.data);
      st.data.set(st.undo.data);
      st.undo.data = cur;
      changed();
    }
  }
  function doClear() {
    snapshot();
    st.data.fill(255);
    changed();
    ui.sfx('click2');
  }

  function update(now) {
    const dr = st.drawing;
    if (dr && dr.tool === 'spray' && now - st.lastSpray > 30) {
      st.lastSpray = now;
      spray(dr.held.x, dr.held.y, dr.ink);
      changed();
    }
    return st.dirty;
  }

  function key(e) {
    if (e.type !== 'keydown') return false;
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { doUndo(); return true; }
    return false;
  }

  return app;
}
