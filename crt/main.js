// ianchen.xyz: wires the 3D room, the on-screen OS, sound, routes and the plain version.
import { OWNER, LINKS, PROJECTS } from "./data.js";
import { audio } from "./audio.js";

const body = document.body;
const $ = (id) => document.getElementById(id);
const hint = $("hint");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const mobile = coarse || Math.min(innerWidth, innerHeight) < 600;
const BOOTED_KEY = "pboy91:booted";

let os = null, scene = null, powered = false;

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
  document.title = p ? p.name + " · Ian Chen" : "Ian Chen";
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
  if (!scene.focused || !powered) return;
  if (e.metaKey && e.key !== "Meta") return; // leave browser shortcuts alone
  os.key(e);
  if (e.key === "Escape" && !e.defaultPrevented) scene.unfocus();
  else if (e.key === " " || e.key.startsWith("Arrow") || e.key === "Backspace" || e.key === "Tab") e.preventDefault();
});
// Phones: the hidden input collects typed text for the on-screen DOS prompt.
kbd.addEventListener("input", () => { if (kbd.value) { os.text(kbd.value); audio.key(); kbd.value = ""; } });

/* ---------- Start ---------- */
async function start() {
  if (location.hash === "#plain" || new URLSearchParams(location.search).has("plain")) showPlain(false);

  const uiCanvas = document.createElement("canvas");
  uiCanvas.width = 1024; uiCanvas.height = 768;

  const { ScreenOS } = await import("./screen/os.js");
  os = new ScreenOS({
    canvas: uiCanvas,
    data: { OWNER, LINKS, PROJECTS },
    audio,
    hooks: {
      dirty: () => scene && scene.uiDirty(),
      navigate: onNavigate,
      openUrl: (url) => {
        const w = window.open(url, "_blank", "noopener");
        if (!w) location.href = url;
      },
      led: (name, on) => scene && scene.setLed(name, on),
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

  const { createScene } = await import("./scene/scene.js");
  scene = await createScene({
    container: $("stage"),
    uiCanvas,
    reduced,
    mobile,
    hooks: {
      powerButton: () => (powered ? powerOff() : powerOn()),
      screenPointer: (type, x, y) => {
        if (type === "down") audio.unlock();
        os.pointer(type, x, y);
      },
      screenLeave: () => os.pointer("leave", 0, 0),
      focusChanged: (f) => {
        body.classList.toggle("focused", f);
        if (!f) kbd.blur();
        updateHint();
      },
    },
  });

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
