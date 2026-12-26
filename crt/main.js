// Wires the 3D room, the on-screen OS, sound, routes and the plain version.
import { OWNER, LINKS, PROJECTS, NOVEL } from "./data.js";
import { openInNewTab } from "./open.js";
import { creepyConfig } from "./creepy.js";
import { audio } from "./audio.js";
import { lockZoom } from "./zoom.js";

const body = document.body;
const $ = (id) => document.getElementById(id);
const hint = $("hint");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const mobile = coarse || Math.min(innerWidth, innerHeight) < 600;
const BOOTED_KEY = "pboy:booted";

let os = null, scene = null, powered = false, lastButton = 0, lastPointerSprite = null;

lockZoom(body);

/* ---------- Plain version ---------- */
function showPlain(focus = true) {
  body.classList.add("plain-mode");
  body.classList.remove("loading");
  if (focus) $("plain").focus({ preventScroll: true });
}
function hidePlain() {
  if (body.classList.contains("no-3d")) return;
  body.classList.remove("plain-mode");
  history.replaceState(null, "", location.pathname + (os && os.route !== "/" ? "#" + os.route : ""));
  scene && scene.resize();
}
$("plain-link").addEventListener("click", (e) => { e.preventDefault(); showPlain(); history.replaceState(null, "", "#plain"); });
$("to-3d").addEventListener("click", hidePlain);

/* ---------- Routes: #/projects/kat and friends ---------- */
function hashRoute() {
  const h = decodeURIComponent(location.hash.slice(1));
  return h.startsWith("/") ? h : null;
}
let lastRoute = null;
function onNavigate(route) {
  if (route === lastRoute) return;
  lastRoute = route;
  const url = location.pathname + (route && route !== "/" ? "#" + route : "");
  history.replaceState(null, "", url);
  const p = route.startsWith("/projects/") && PROJECTS.find((x) => x.id === route.split("/")[2]);
  document.title = p ? p.name + " · Ian" : "Ian";
}
addEventListener("hashchange", () => {
  if (location.hash === "#plain") return showPlain();
  const r = hashRoute();
  if (r && os && r !== os.route) os.open(r);
});

/* ---------- Hints and the overlay ---------- */
function setHint(text) {
  if (!text) { hint.classList.remove("show"); return; }
  hint.textContent = text;
  hint.classList.add("show");
}
function updateHint() {
  if (!scene) return;
  if (scene.focused) setHint("");
  else if (!powered) setHint(coarse ? "Tap the screen to turn it on" : "Press the power button");
  else setHint(coarse ? "Tap the screen to sit down" : "Click the screen to sit down");
}
const soundBtn = $("sound");
function syncSound() {
  soundBtn.textContent = audio.muted ? "Sound off" : "Sound on";
  soundBtn.setAttribute("aria-pressed", String(!audio.muted));
}
soundBtn.addEventListener("click", () => { audio.unlock(); audio.muted = !audio.muted; syncSound(); });
syncSound();
$("back").addEventListener("click", () => scene && scene.unfocus());

/* ---------- Tooltip for things on the desk ---------- */
const tip = $("tip");
function showTip(label, x, y) {
  if (!label) { tip.classList.remove("show"); return; }
  tip.textContent = label;
  tip.style.transform = `translate(${Math.round(x + 14)}px, ${Math.round(y + 18)}px)`;
  tip.classList.add("show");
}

/* ---------- Power ---------- */
function powerOn({ fast = false, silent = false } = {}) {
  if (powered) return;
  powered = true;
  if (!silent) { audio.unlock(); audio.powerOn(); }
  scene.setPower(true);
  scene.focus();
  let returning = false;
  try { returning = localStorage.getItem(BOOTED_KEY) === "1"; localStorage.setItem(BOOTED_KEY, "1"); } catch (e) {}
  // Let the tube warm up for a beat before the BIOS appears.
  setTimeout(() => os.boot({ fast: fast || returning }), reduced ? 100 : 700);
  updateHint();
}
function powerOff() {
  if (!powered) return;
  powered = false;
  audio.powerOff();
  scene.setPower(false);
  os.shutdown();
  updateHint();
}

/* ---------- Keyboard ---------- */
const kbd = $("kbd");
function typingInOverlay(e) {
  const t = e.target;
  return t && t !== kbd && t !== document.body && (t.closest("#hud") || t.closest("#plain") || t.tagName === "INPUT");
}
addEventListener("keydown", (e) => {
  if (!scene || body.classList.contains("plain-mode") || typingInOverlay(e)) return;
  if (!e.repeat) scene.keyPress(e.code, true);
  if (!scene.focused || !powered) return;
  if (e.metaKey && e.key !== "Meta") return; // leave browser shortcuts alone
  os.key(e);
  if (e.key === "Escape" && !e.defaultPrevented) scene.unfocus();
  else if (e.key === " " || e.key.startsWith("Arrow") || e.key === "Backspace" || e.key === "Tab") e.preventDefault();
});
addEventListener("keyup", (e) => {
  if (!scene || body.classList.contains("plain-mode") || typingInOverlay(e)) return;
  scene.keyPress(e.code, false);
  if (scene.focused && powered && os.keyUp) os.keyUp(e);
});
// Phones: the hidden input collects typed text for the on-screen DOS prompt.
kbd.addEventListener("input", () => { if (kbd.value) { os.text(kbd.value); audio.key(); kbd.value = ""; } });

/* ---------- pboy Navigator: a real frame laid over the browser window on the glass ---------- */
// The OS says where its browser window's page area is (canvas px) and whether nothing covers it.
// The frame is shown only when the camera sits at the screen, and follows it every frame.
let web = { show: false, url: null };
let webBox = null;
function webEl() {
  if (webBox) return webBox;
  webBox = document.createElement("div");
  webBox.id = "webview";
  webBox.className = "webview";
  const f = document.createElement("iframe");
  f.title = "Project page";
  f.referrerPolicy = "no-referrer-when-downgrade";
  // no allow-top-navigation: a page in here can't send this whole tab somewhere else
  f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
  const scan = document.createElement("div");
  scan.className = "webview-scan";
  webBox.append(f, scan);
  $("stage").appendChild(webBox);
  return webBox;
}
// matrix that maps a w x h box onto four page points (tl, tr, br, bl)
function boxTo(w, h, q) {
  const adj = (m) => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
  const mm = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return c; };
  const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const basis = (p) => { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1]; const v = mv(adj(m), [p[3][0], p[3][1], 1]); return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
  const t = mm(basis(q), adj(basis([[0, 0], [w, 0], [w, h], [0, h]])));
  const k = t[8];
  return `matrix3d(${t[0] / k},${t[3] / k},0,${t[6] / k},${t[1] / k},${t[4] / k},0,${t[7] / k},0,0,1,0,${t[2] / k},${t[5] / k},0,1)`;
}
function placeWeb() {
  if (!web.url && webBox && webBox.firstChild.dataset.src) { webBox.firstChild.dataset.src = ""; webBox.firstChild.src = "about:blank"; }
  const want = web.show && web.url && scene && scene.focused && !body.classList.contains("plain-mode");
  if (!want) { if (webBox && webBox.style.visibility !== "hidden") webBox.style.visibility = "hidden"; return; }
  const box = webEl();
  const f = box.firstChild;
  if (f.dataset.src !== web.url) {
    // the old project pages live on this site; without allow-same-origin they can't reach this page or the tab
    const own = (() => { try { return new URL(web.url, location.href).origin === location.origin; } catch (e) { return true; } })();
    f.setAttribute("sandbox", "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" + (own ? "" : " allow-same-origin"));
    f.dataset.src = web.url; f.src = web.url;
  }
  const pts = [[web.x, web.y], [web.x + web.w, web.y], [web.x + web.w, web.y + web.h], [web.x, web.y + web.h]].map(([x, y]) => scene.canvasToClient(x, y));
  if (pts.some((p) => !p)) { box.style.visibility = "hidden"; return; }
  const st = $("stage").getBoundingClientRect();
  box.style.width = web.lw + "px";
  box.style.height = web.lh + "px";
  box.style.transform = boxTo(web.lw, web.lh, pts.map((p) => [p.x - st.left, p.y - st.top]));
  box.style.visibility = "visible";
}

/* ---------- Blocked pop-ups ---------- */
// A plain link the visitor can click themselves. Clicking a real link always counts as their own action.
function showBlockedLink(url) {
  let box = $("blocked");
  if (!box) {
    box = document.createElement("div");
    box.id = "blocked";
    box.className = "blocked";
    box.setAttribute("role", "status");
    box.innerHTML = '<span>Your browser blocked the new tab.</span> <a target="_blank" rel="noopener"></a> <button type="button" class="linkish" aria-label="Close">Close</button>';
    box.querySelector("button").addEventListener("click", () => box.remove());
    box.querySelector("a").addEventListener("click", () => setTimeout(() => box.remove(), 0));
    document.body.appendChild(box);
  }
  const a = box.querySelector("a");
  a.href = url;
  a.textContent = "Open " + String(url).replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/* ---------- Start ---------- */
async function start() {
  if (location.hash === "#plain" || new URLSearchParams(location.search).has("plain")) showPlain(false);

  const uiCanvas = document.createElement("canvas");
  uiCanvas.width = 1024; uiCanvas.height = 768;

  const { ScreenOS } = await import("./screen/os.js");
  const creepy = creepyConfig(location.search);
  // anything the visitor does anywhere on the page counts as being here
  for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) addEventListener(ev, () => os && os.noteActivity(), { passive: true, capture: true });
  os = new ScreenOS({
    canvas: uiCanvas,
    data: { OWNER, LINKS, PROJECTS, NOVEL },
    audio,
    reduced,
    creepy: creepy,
    hooks: {
      dirty: () => scene && scene.uiDirty(),
      cursor: (p) => { lastPointerSprite = p; if (scene) scene.pointerSprite(p); },
      navigate: onNavigate,
      loadText: (src) => fetch(src, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }),
      openUrl: (url) => {
        // one new tab, and this page stays put. If the browser blocks it, offer a real link instead.
        if (!openInNewTab(url)) showBlockedLink(url);
      },
      led: (name, on) => scene && scene.setLed(name, on),
      web: (s) => { web = s; },
      creep: (what, on) => { if (what === "chair" && scene) scene.setChair(on, creepy.chair.fadeIn, creepy.chair.fadeOut); },
      wantKeyboard: (on) => {
        if (!coarse) return;
        if (on) kbd.focus({ preventScroll: true }); else kbd.blur();
      },
      stateChange: (state) => {
        // Shut Down from the Start menu: cut the power once the OS says it's safe.
        if (state === "off" && powered) {
          powered = false;
          audio.powerOff();
          scene.setPower(false);
          setTimeout(() => scene.unfocus(), 500);
          updateHint();
        }
      },
    },
  });
  audio.onLed((name, on) => scene && scene.setLed(name, on));

  const layout = () => os.setLayout(innerWidth / innerHeight < 0.85 ? { scale: 2.2, margin: 8 } : { scale: innerWidth < 900 ? 1.25 : 1, margin: 10 });
  layout();
  addEventListener("resize", layout);

  // The game lives in its own module and plugs into the OS as an app.
  const FLOPPY_ROUTES = { projects: "/projects", resume: "/resume", games: "/games" };
  try {
    const game = await import("./games/pboyinc/game.js");
    if (os.registerApp) {
      os.registerApp({ id: game.META.id, title: game.META.title, route: game.META.route, icon: game.drawIcon, desktopIcon: true, factory: game.createGame });
      FLOPPY_ROUTES.games = game.META.route;
    }
  } catch (err) { console.warn("Game not loaded:", err); }
  try {
    const refine = await import("./apps/refine/app.js");
    if (os.registerApp) os.registerApp({ id: refine.META.id, title: refine.META.title, route: refine.META.route, icon: refine.drawIcon, desktopIcon: true, factory: refine.createApp });
  } catch (err) { console.warn("Microdata Cleaning not loaded:", err); }

  const { createScene } = await import("./scene/scene.js");
  // how many times this browser has visited; the founder's portrait shifts a little each time
  let visit = 0;
  try { visit = (+localStorage.getItem("pboy:visits") || 0) + 1; localStorage.setItem("pboy:visits", String(visit)); } catch (e) { /* private mode */ }
  scene = await createScene({
    container: $("stage"),
    uiCanvas,
    reduced,
    mobile,
    visit,
    hooks: {
      powerButton: () => (powered ? powerOff() : powerOn()),
      screenPointer: (type, x, y) => {
        if (type === "down") audio.unlock();
        os.pointer(type, x, y, type === "move" ? 0 : lastButton);
        scene && scene.setCursor(x, y);
      },
      screenLeave: () => os.pointer("leave", 0, 0),
      // A disk from the desk: power on if needed, then open what it holds.
      floppy: (id) => {
        audio.unlock();
        const route = FLOPPY_ROUTES[id];
        if (route) os.open(route);
        if (!powered) powerOn();
        else if (!scene.focused) scene.focus();
      },
      hover: (label, x, y) => showTip(label, x, y),
      sfx: (name) => { audio.unlock(); audio.sfx(name); },
      focusChanged: (f) => {
        body.classList.toggle("focused", f);
        if (!f) kbd.blur();
        updateHint();
      },
    },
  });
  if (lastPointerSprite) scene.pointerSprite(lastPointerSprite);

  // Remember which mouse button went down, for right-click menus on the screen.
  $("stage").addEventListener("pointerdown", (e) => { lastButton = e.button; }, true);
  $("stage").addEventListener("pointerleave", () => showTip(null));

  // Right click flags mines on the screen; keep the browser menu out of the way there.
  $("stage").addEventListener("contextmenu", (e) => e.preventDefault());
  $("stage").addEventListener("wheel", (e) => { if (scene.focused) { os.wheel(e.deltaX, e.deltaY); } }, { passive: true });

  const loop = (now) => { os.update(now); placeWeb(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  body.classList.remove("loading");
  updateHint();

  // A deep link (#/projects/kat) skips the ceremony: power on quietly and open it.
  const r = hashRoute();
  if (r) { os.open(r); powerOn({ fast: true, silent: true }); }
}

// Shown inside a frame (a project page that links home, opened in pboy Navigator): no computer inside the computer.
const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
(framed ? Promise.reject(new Error("framed")) : start()).catch((err) => {
  console.warn("Falling back to the plain version:", err);
  if (new URLSearchParams(location.search).has("debug")) {
    const pre = document.createElement("pre");
    const gl2 = !!document.createElement("canvas").getContext("webgl2");
    pre.textContent = "webgl2: " + gl2 + "\n" + (err && (err.stack || err.message || String(err)));
    pre.style.cssText = "white-space:pre-wrap;padding:16px;color:#ffb26a;font:12px monospace";
    document.body.prepend(pre);
  }
  body.classList.add("no-3d");
  showPlain(false);
});
