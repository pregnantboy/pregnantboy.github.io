// Wires the 3D room, the on-screen OS, sound, routes and the plain version.
import { OWNER, LINKS, PROJECTS, NOVEL } from "./data.js";
import { openInNewTab } from "./open.js";
import { creepyConfig } from "./creepy.js";
import { audio } from "./audio.js";

const body = document.body;
const $ = (id) => document.getElementById(id);
const hint = $("hint");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const mobile = coarse || Math.min(innerWidth, innerHeight) < 600;
const BOOTED_KEY = "pboy:booted";

let os = null, scene = null, powered = false, lastButton = 0, lastPointerSprite = null;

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

  const loop = (now) => { os.update(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  body.classList.remove("loading");
  updateHint();

  // A deep link (#/projects/kat) skips the ceremony: power on quietly and open it.
  const r = hashRoute();
  if (r) { os.open(r); powerOn({ fast: true, silent: true }); }
}

start().catch((err) => {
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
