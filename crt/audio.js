// Every sound is synthesised with Web Audio. No sound files, nothing to license.
// Muted until the visitor's first gesture; the mute choice is remembered.

const KEY = "pboy:muted";
let ac = null, out = null, NOISE = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === "1"; } catch (e) { /* private mode */ }
const loops = [];
const ledListeners = [];

function ctx() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.5;
    out.connect(ac.destination);
    NOISE = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = NOISE.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== "running") ac.resume().catch(() => {});
  return ac;
}

function env(g, t, a, p, d) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(p, t + a);
  g.gain.exponentialRampToValueAtTime(1e-4, t + a + d);
}

function noise(t, d, type, f, q, p, a = 0.002) {
  const s = ac.createBufferSource(), bf = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = NOISE; s.loop = true;
  bf.type = type; bf.frequency.value = f; bf.Q.value = q;
  env(g, t, a, p, d);
  s.connect(bf).connect(g).connect(out);
  s.start(t, Math.random());
  s.stop(t + a + d + 0.05);
}

let hymnBus = null;

function tone(t, type, f0, f1, a, p, d, lp, dest = out) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d);
  env(g, t, a, p, d);
  let n = o;
  if (lp) { const f = ac.createBiquadFilter(); f.frequency.value = lp; n = o.connect(f); }
  n.connect(g).connect(dest);
  o.start(t); o.stop(t + a + d + 0.05);
}

function startLoop(type, f, p, fade, filter) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, ac.currentTime);
  g.gain.linearRampToValueAtTime(p, ac.currentTime + fade);
  let n = o;
  if (filter) { const bf = ac.createBiquadFilter(); bf.frequency.value = filter; n = o.connect(bf); }
  n.connect(g).connect(out);
  o.start();
  loops.push({ o, g });
}

function stopLoops() {
  const t = ac.currentTime;
  loops.splice(0).forEach(({ o, g }) => { g.gain.setTargetAtTime(0, t, 0.08); o.stop(t + 0.6); });
}

function led(name, on) { ledListeners.forEach((fn) => fn(name, on)); }

function ready() { return ctx() && !muted; }

export const audio = {
  unlock() {
    const c = ctx();
    // iOS: let Web Audio play with the silent switch on, where supported.
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    return !!c;
  },
  get muted() { return muted; },
  set muted(v) {
    muted = !!v;
    try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) {}
    if (out) out.gain.setTargetAtTime(muted ? 0 : 0.5, ac.currentTime, 0.05);
  },
  onLed(fn) { ledListeners.push(fn); },

  powerOn() {
    if (!ctx()) return;
    const t = ac.currentTime;
    noise(t, 0.015, "highpass", 2500, 0.7, 0.4);          // switch click
    tone(t + 0.02, "sine", 120, 38, 0.004, 0.6, 0.35);      // relay thunk
    noise(t + 0.02, 0.15, "lowpass", 500, 0.7, 0.35);       // body
    tone(t + 0.12, "sawtooth", 50, 0, 0.03, 0.22, 1.2, 320); // degauss
    startLoop("sine", 15734, 0.0025, 2);                    // flyback whine
    startLoop("sine", 50, 0.014, 1.5);                      // mains hum (SG is 50 Hz)
    startLoop("sine", 100, 0.006, 1.5);
    startLoop("sawtooth", 31, 0.004, 3, 120);               // fan rumble
  },
  powerOff() {
    if (!ac) return;
    const t = ac.currentTime;
    noise(t, 0.015, "highpass", 2500, 0.7, 0.35);
    tone(t + 0.03, "sine", 90, 30, 0.004, 0.3, 0.3);
    stopLoops();
  },
  key() {
    if (!ready()) return;
    const t = ac.currentTime;
    noise(t, 0.025 + Math.random() * 0.02, "bandpass", 1800 + Math.random() * 1600, 1.4, 0.2);
    noise(t + 0.07 + Math.random() * 0.03, 0.015, "bandpass", 900, 2, 0.07);
  },
  click() {
    if (!ready()) return;
    const t = ac.currentTime;
    noise(t, 0.012, "bandpass", 3200, 2, 0.18);
    noise(t + 0.06, 0.01, "bandpass", 2200, 2, 0.1);
  },
  seek(n = 6) {
    if (!ready()) return;
    let t = ac.currentTime;
    for (let i = 0; i < n; i++) {
      t += 0.03 + Math.random() * 0.09;
      noise(t, 0.012, "bandpass", 2600, 3, 0.16);
      const at = (t - ac.currentTime) * 1000;
      setTimeout(() => led("hdd", true), at);
      setTimeout(() => led("hdd", false), at + 40);
    }
  },
  floppy() {
    if (!ready()) return;
    const t = ac.currentTime;
    for (let i = 0; i < 14; i++) tone(t + i * 0.011, "square", 160 + Math.random() * 30, 0, 0.001, 0.08, 0.008, 1200);
    tone(t + 0.2, "square", 290, 0, 0.02, 0.035, 0.7, 700);
    noise(t + 0.2, 0.7, "bandpass", 1200, 4, 0.04, 0.05);
  },
  chime() {
    if (!ready()) return;
    // A short warm pad: four soft notes that swell and ring out.
    const t = ac.currentTime;
    [[392, 0], [523.25, 0.18], [659.25, 0.36], [783.99, 0.54], [1046.5, 0.9]].forEach(([f, d], i) => {
      tone(t + d, "triangle", f, 0, 0.08, 0.09, 2.2 - i * 0.15, 2400);
      tone(t + d, "sine", f / 2, 0, 0.1, 0.05, 2.4 - i * 0.15);
    });
  },
  // Short one-shot effects for the game and the room. Unknown names are ignored.
  sfx(name) {
    if (!ready()) return;
    const t = ac.currentTime;
    switch (name) {
      case "shoot": noise(t, 0.08, "lowpass", 1800, 1, 0.35); tone(t, "square", 520, 140, 0.002, 0.12, 0.09, 2400); break;
      case "hit": tone(t, "square", 300, 120, 0.002, 0.14, 0.08, 1800); break;
      case "kill": tone(t, "square", 660, 80, 0.002, 0.14, 0.22, 2200); noise(t + 0.05, 0.12, "bandpass", 900, 2, 0.12); break;
      case "hurt": tone(t, "sawtooth", 180, 90, 0.002, 0.18, 0.18, 900); break;
      case "pickup": tone(t, "square", 880, 0, 0.002, 0.1, 0.06, 4000); tone(t + 0.06, "square", 1320, 0, 0.002, 0.1, 0.09, 4000); break;
      case "door": noise(t, 0.45, "lowpass", 420, 1, 0.22, 0.04); tone(t, "sawtooth", 70, 55, 0.04, 0.06, 0.45, 300); break;
      case "hymn": {
        // an original slow hymn in beeps, about 14 s; the last note never quite resolves
        const N = [[392, 1], [440, 1], [494, 2], [440, 1], [392, 1], [330, 2], [349, 1], [392, 1], [440, 2], [392, 1], [349, 1], [330, 2],
          [294, 1], [330, 1], [349, 2], [392, 1], [330, 1], [294, 2], [262, 3], [277, 3]];
        if (hymnBus) { hymnBus.gain.setTargetAtTime(0, t, 0.05); }
        hymnBus = ac.createGain();
        hymnBus.connect(out);
        let d = 0;
        for (const [f, len] of N) { tone(t + d, "square", f, 0, 0.01, 0.045, len * 0.42, 1600, hymnBus); tone(t + d, "triangle", f / 2, 0, 0.02, 0.05, len * 0.44, 900, hymnBus); d += len * 0.36; }
        break;
      }
      case "hymnStop":
        if (hymnBus) { hymnBus.gain.setTargetAtTime(0, t, 0.06); hymnBus = null; }
        break;
      case "crow": {
        // an original little crow in four syllables, quiet: cock, a, doodle, doo
        const S = [[0, 0.11, 620, 760], [0.15, 0.1, 700, 820], [0.29, 0.16, 760, 980], [0.5, 0.62, 980, 560]];
        for (const [o, d, f0, f1] of S) {
          tone(t + o, "sawtooth", f0, f1, 0.01, 0.05, d, 2200);
          tone(t + o, "square", f0 * 1.5, f1 * 1.5, 0.01, 0.015, d, 2600);
        }
        break;
      }
      case "secret": [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.07, "square", f, 0, 0.002, 0.08, 0.12, 3500)); break;
      case "win": [392, 523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.11, "square", f, 0, 0.004, 0.09, 0.28, 3000)); break;
      case "lose": [392, 330, 262, 196].forEach((f, i) => tone(t + i * 0.16, "triangle", f, 0, 0.004, 0.12, 0.35, 2000)); break;
      case "step": noise(t, 0.04, "lowpass", 300, 1, 0.08); break;
      case "click2": noise(t, 0.01, "bandpass", 4200, 2, 0.15); break;
      case "drawer": noise(t, 0.25, "bandpass", 700, 1.5, 0.12, 0.03); break;
      case "lamp": noise(t, 0.012, "highpass", 3000, 0.8, 0.3); tone(t + 0.005, "sine", 1800, 900, 0.001, 0.05, 0.03); break;
      case "degauss": tone(t, "sawtooth", 50, 0, 0.02, 0.28, 0.9, 300); tone(t, "sine", 100, 60, 0.02, 0.2, 0.9); noise(t, 0.08, "lowpass", 400, 1, 0.3); break;
      case "floppyIn":
        noise(t, 0.06, "bandpass", 1600, 2, 0.18); tone(t + 0.05, "sine", 140, 70, 0.002, 0.25, 0.08);
        for (let i = 0; i < 10; i++) tone(t + 0.25 + i * 0.012, "square", 160 + Math.random() * 30, 0, 0.001, 0.07, 0.008, 1200);
        tone(t + 0.45, "square", 290, 0, 0.02, 0.03, 0.5, 700);
        break;
      default: break;
    }
  },

  error() {
    if (!ready()) return;
    const t = ac.currentTime;
    tone(t, "triangle", 880, 0, 0.005, 0.12, 0.25, 3000);
    tone(t + 0.12, "triangle", 660, 0, 0.005, 0.12, 0.35, 3000);
  },
};
