// The 3D room with the CRT computer: renderer, camera, picking, power and
// glow. Geometry lives in world.js, the glass shader in screen.js.
// See crt/CONTRACT.md for the API.

import * as THREE from "three";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { buildWorld } from "./world.js";
import { glassToContent, contentToCanvas, contentToGlass, beamAt } from "./screen.js";
import { deskPose as fitDesk, seatPose as fitSeat, easeInOutCubic } from "./camera.js";
import { createProps } from "./props.js";

// ===========================================================================
// CONFIG: every number worth tuning after seeing it rendered.
// Positions in metres (desk top y = 0, wall z = -0.5, visitor on +z).
// ===========================================================================
export const CONFIG = {
  camera: { fov: 32, near: 0.02, far: 30 },

  // Start view: cinematic 3/4, slightly low. Distance is fitted so frameW x
  // frameH metres around `target` fill the viewport.
  desk: {
    target: [-0.04, 0.2, -0.08],
    dir: [0.6, 0.17, 1.0], // from target towards the camera
    frameW: 1.3,
    frameH: 0.8,
    portraitFrameW: 0.78, // portrait phones crop the lamp a little
    drift: 0.02, // slow idle drift amplitude (m)
    parallax: [0.07, 0.035], // pointer parallax (m)
  },

  // Seated view straight in front of the glass.
  seat: {
    fillH: 0.84, // landscape: glass height as a fraction of viewport height (max)
    fillW: 0.88, // landscape: glass width as a fraction of viewport width (max)
    portraitAspect: 0.85, // below this aspect we use the portrait framing
    portraitFillW: 1.0, // portrait: glass width as a fraction of viewport width
    portraitLift: 0.35, // portrait: 0 = glass centred, 1 = glass at the top so the keyboard shows below
    parallaxDeg: 0.4,
  },

  tween: { dur: 1.6, durReduced: 0.4 },

  colors: {
    background: "#06070b",
    case: "#d3c8a7",
    casePanel: "#dad0b5",
    caseDrive: "#cec3a3",
    monitor: "#d9cfb4",
    monitorBack: "#cbc0a0",
    keyboard: "#d5cbaf",
    keyboardWell: "#c9be9f",
    lightKey: "#e4dcc6",
    greyKey: "#a29c8d",
    mouse: "#dcd3ba",
    mousePad: "#1d3540",
    cable: "#b5ad98",
    mug: "#ece7dc",
    mugBand: "#2f4d7a",
    coffee: "#2a170c",
    lampBody: "#24392e",
    lampArm: "#8f9497",
    lamp: "#ffb26a",
    window: "#7393d9",
    wall: "#3a3f4a",
    floor: "#121215",
    windowFrame: "#cfcabd",
    blinds: "#d9d4c6",
    ledGreen: "#46ff6a",
    ledAmber: "#ffab2e",
    ledYellow: "#ffe14a",
    hemiSky: "#3b4b6e",
    hemiGround: "#1a1410",
  },

  room: {
    wallZ: -0.5,
    floorY: -0.76,
    window: [0.3, 1.02, 0.3, 1.0], // x0, x1, y0, y1 of the opening
    blindSlats: 20,
    blindDrop: 0.92, // how far down the blinds hang (fraction of window height)
    blindTilt: 0.55, // slat angle (rad); 0 = open, ~1.4 = closed
    poster: [-0.42, 0.8, -0.497],
    // the founder's portrait and the empty frame beside it, left of the lamp
    portraits: { dorr: { pos: [-1.13, 0.4], w: 0.24, h: 0.33 }, milchick: { pos: [-1.45, 0.4], w: 0.19, h: 0.26 } },
  },

  // desk top slab (the `desk` key above is the camera view)
  deskSlab: { w: 1.7, d: 0.86, t: 0.04, z: -0.06 },

  case: { w: 0.44, h: 0.14, d: 0.42, z: -0.17 },

  monitor: {
    z: 0.02, // bezel front plane
    bezelW: 0.37,
    bezelH: 0.315,
    bezelDepth: 0.055,
    glassW: 0.28, // 4:3, matches the 1024x768 UI canvas
    glassH: 0.21,
    glassY: 0.013, // glass centre above the bezel centre
    holeMargin: 0.007,
    bulge: 0.012, // how far the glass centre bulges out (m)
    glassRecess: 0.006, // glass centre sits this far behind the bezel front
    backDepth: 0.3,
    backTaper: [0.62, 0.6],
    baseH: 0.016,
  },

  keyboard: { x: 0, z: 0.245, w: 0.455, d: 0.17, tilt: 0.06, yaw: 0 },

  props: {
    mousePad: [0.42, 0.25],
    mouse: [0.43, 0.25],
    mug: [-0.37, 0.13],
    floppies: [0.315, -0.075], // centre of the fanned floppy pile
    lamp: [-0.6, -0.3],
    lampTarget: [-0.32, 0, 0.12],
  },

  // ---- interactive props (props.js) ----------------------------------------
  floppy: {
    disks: [
      // bottom to top of the pile at load
      { id: "games", label: "Games disk", text: "GAMES", body: "#8a2c2c", stripe: "#f0b43c" },
      { id: "resume", label: "Resume disk", text: "RESUME", body: "#284a86", stripe: "#3fa36b" },
      { id: "projects", label: "Projects disk", text: "PROJECTS", body: "#1c1c1e", stripe: "#d9483b" },
    ],
    fan: [0.006, 0.03], // per level below the top: x, z offset (m) so lower labels peek out
    yaw: [0.3, 0.12, 0.22], // yaw of each pile level, bottom to top
    flyDur: 0.44, // pile to the drive mouth (s)
    slideDur: 0.16, // into the slot (s)
    ejectDur: 0.2,
    returnDur: 0.5,
    ejectAfter: 6, // seconds in the drive before it pops back out
    readDur: 1.1, // drive LED flicker after inserting
    c1: [0.04, 0.09, 0.3], // flight arc control points: pile end and drive end offsets (m)
    c2: [0.16, 0.06, 0.1],
  },
  degauss: { x: 0.08, y: 0.026, dur: 1.1 },
  lampToggle: { offHemi: 0.55, offEnv: 0.6, onTime: 0.09, offTime: 0.06 },
  blindsToggle: { closedTilt: 1.38, dur: 0.55, stagger: 0.012, closedLight: 0.4 },
  mouseFollow: { range: [0.06, 0.034], speed: 14, dip: 0.0016 },
  mug: { wobble: 0.11, wobbleDur: 1.3, steamDur: 2.2, puffs: 10 },
  hover: { emissive: "#ffdb9e", level: 0.12 },

  materials: { plasticBump: 0.35, plasterBump: 0.6 },

  leds: { offLevel: 0.06, onLevel: 5 },

  screen: {
    canvasW: 1024,
    canvasH: 768,
    K: 0.08, // barrel strength, shared by the shader and picking
    raster: 0.94, // lit raster size as a fraction of the glass (black border)
    corner: 0.12, // tube corner radius (glass height = 2)
    glassCorner: 0.06,
    scan: 0.14, // lighter, so 1 px text strokes keep their weight
    mask: 0.06,
    ca: 0.0016,
    vignette: 0.35,
    // Screen white is kept under the bloom threshold, so a white window never blooms
    // over its own text. Peak (with scanline and grille boost) stays below cap.
    brightness: 0.8,
    cap: 0.92, // hard ceiling for the picture (the power-on flash may go over)
    abl: 0.2, // automatic brightness limiter: dims as more of the screen is lit
    flicker: 0.006,
    rollBar: 0.025,
    base: "#151917", // unlit phosphor
    reflColor: "#9fb4e6",
    reflRect: [-1.1, -0.3, 0.55, 1.15], // virtual window behind the viewer: x0, x1, y0, y1
    reflZ: 1.6,
    reflStrength: 0.05,
    rimColor: "#ffb26a",
  },

  lights: {
    exposure: 1.0,
    envIntensity: 0.08,
    hemi: 0.5,
    lamp: 2.4, // candela; the bulb is ~0.5 m from the desk
    lampAngle: 0.62,
    lampPenumbra: 0.65,
    shadeGlow: 0.5,
    bulbGlow: 6,
    window: 2.2,
    windowAngle: 0.42,
    windowPenumbra: 0.5,
    windowPos: [0.95, 1.55, -1.7],
    windowTarget: [0.25, 0, 0],
    cityGlow: 0.55,
    screenGlow: 5, // RectAreaLight nits at full white
    screenGlowMin: 0.05, // glow while on, even on a black screen
    glowSampleHz: 4,
  },

  bloom: { strength: 0.35, radius: 0.5, threshold: 1.0 }, // only HDR (bulb, power-on flash) blooms

  perf: {
    pixelRatioDesktop: 2,
    pixelRatioMobile: 1.5,
    shadowDesktop: 1024,
    shadowMobile: 512,
    slowFrameMs: 22,
    shadowRefreshS: 1 / 30, // max shadow map refresh rate while props move
    slowWindowS: 1,
  },
};
// ===========================================================================

function assertWebGL2() {
  if (typeof document === "undefined") throw new Error("CRT scene: no DOM available");
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl2");
  if (!gl) throw new Error("CRT scene: WebGL2 is not available in this browser");
  gl.getExtension("WEBGL_lose_context")?.loseContext();
}

async function waitForFonts() {
  if (!document.fonts?.load) return;
  const all = Promise.all([
    document.fonts.load('16px "Pixelify Sans"'),
    document.fonts.load('700 16px "Pixelify Sans"'),
    document.fonts.load('16px "VT323"'),
  ]).catch(() => {});
  await Promise.race([all, new Promise((r) => setTimeout(r, 1500))]);
}

/**
 * @param {{ container: HTMLElement, uiCanvas: HTMLCanvasElement, reduced?: boolean, mobile?: boolean,
 *   hooks?: { powerButton?(): void, screenPointer?(type: string, x: number, y: number): void,
 *             screenLeave?(): void, focusChanged?(focused: boolean): void,
 *             floppy?(id: "projects" | "resume" | "games"): void,
 *             hover?(label: string | null, x?: number, y?: number): void,
 *             sfx?(name: string): void } }} opts
 */
export async function createScene({ container, uiCanvas, reduced = false, mobile = false, visit = 0, hooks = {} }) {
  if (!container) throw new Error("createScene: container is required");
  if (!uiCanvas) throw new Error("createScene: uiCanvas is required");
  assertWebGL2();
  await waitForFonts();

  const call = (name, ...args) => {
    try {
      hooks[name]?.(...args);
    } catch (err) {
      console.error(`CRT scene: hook ${name} threw`, err);
    }
  };

  // ---- renderer -------------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      outputBufferType: mobile ? THREE.UnsignedByteType : THREE.HalfFloatType,
    });
  } catch (err) {
    throw new Error(`CRT scene: could not create a WebGL2 renderer (${err?.message || err})`);
  }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = CONFIG.lights.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const maxDpr = mobile ? CONFIG.perf.pixelRatioMobile : CONFIG.perf.pixelRatioDesktop;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);

  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.touchAction = "none";
  canvas.style.outline = "none";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "A beige 1990s computer on a desk at night");

  RectAreaLightUniformsLib.init();

  // ---- UI texture -----------------------------------------------------------
  const uiTexture = new THREE.CanvasTexture(uiCanvas);
  uiTexture.colorSpace = THREE.SRGBColorSpace;
  uiTexture.generateMipmaps = false;
  uiTexture.minFilter = THREE.LinearFilter;
  uiTexture.magFilter = THREE.LinearFilter;
  uiTexture.needsUpdate = true;
  let uiNeedsUpload = false;
  let uiChangedSinceSample = true;

  // ---- scene ----------------------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CONFIG.colors.background);
  scene.fog = new THREE.Fog(CONFIG.colors.background, 3.2, 9);
  const world = buildWorld(CONFIG, { mobile, reduced, uiTexture, visit });
  scene.add(world.root);
  const refs = world.refs;
  const { glass, screenMat } = refs;
  const SU = screenMat.uniforms;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose?.();
  scene.environment = envTex;
  scene.environmentIntensity = CONFIG.lights.envIntensity;
  const props = createProps(CONFIG, refs, { reduced, call, scene });

  const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, CONFIG.camera.near, CONFIG.camera.far);

  let bloom = null;
  if (!mobile) {
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), CONFIG.bloom.strength, CONFIG.bloom.radius, CONFIG.bloom.threshold);
    renderer.setEffects([bloom]);
  }

  function size() {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  size();
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => size()) : null;
  ro?.observe(container);
  const onWinResize = () => size();
  if (!ro) window.addEventListener("resize", onWinResize);

  // ---- camera rig -----------------------------------------------------------
  const tmpV = new THREE.Vector3();
  const rig = {
    mode: "desk", // desk | toFocus | focused | toDesk
    t: 0,
    dur: 1,
    fromPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    target: new THREE.Vector3(),
    goalPos: new THREE.Vector3(),
    goalTarget: new THREE.Vector3(),
  };
  const par = { x: 0, y: 0, tx: 0, ty: 0 }; // smoothed pointer parallax (-1..1)
  let elapsed = 0;

  const deskPose = (pos, target) => fitDesk(CONFIG, { aspect: camera.aspect, elapsed, par, reduced }, pos, target);
  const seatPose = (pos, target) =>
    fitSeat(CONFIG, { aspect: camera.aspect, par, glassCenter: refs.glassCenter, glassSize: refs.glassSize }, pos, target);

  function startTween(mode) {
    rig.fromPos.copy(camera.position);
    rig.fromTarget.copy(rig.target);
    rig.mode = mode;
    rig.t = 0;
    rig.dur = reduced ? CONFIG.tween.durReduced : CONFIG.tween.dur;
  }

  const tweening = () => rig.mode === "toFocus" || rig.mode === "toDesk";

  function updateCamera(dt) {
    const s = 1 - Math.exp(-dt * 3);
    par.x += (par.tx - par.x) * s;
    par.y += (par.ty - par.y) * s;

    const settle = rig.mode === "focused" || rig.mode === "toFocus";
    if (settle) seatPose(rig.goalPos, rig.goalTarget);
    else deskPose(rig.goalPos, rig.goalTarget);

    if (tweening()) {
      rig.t += dt;
      const p = Math.min(1, rig.t / rig.dur);
      const e = easeInOutCubic(p);
      camera.position.lerpVectors(rig.fromPos, rig.goalPos, e);
      rig.target.lerpVectors(rig.fromTarget, rig.goalTarget, e);
      if (p >= 1) {
        if (rig.mode === "toFocus") {
          rig.mode = "focused";
          call("focusChanged", true);
        } else {
          rig.mode = "desk";
        }
      }
    } else {
      camera.position.copy(rig.goalPos);
      rig.target.copy(rig.goalTarget);
    }
    camera.lookAt(rig.target);
  }

  deskPose(camera.position, rig.target);
  camera.lookAt(rig.target);

  // ---- power, beam, LEDs ------------------------------------------------------
  const power = { on: false, t: 99 };
  const chair = { level: 0, goal: 0, fadeIn: 5, fadeOut: 0.3 };
  props.setPower(false);
  let beam = beamAt(false, 99, reduced);
  let hddOn = false;
  const ledLevel = (led, level) => led.material.color.copy(led.userData.color).multiplyScalar(level);
  function applyLeds() {
    const L = CONFIG.leds;
    for (const led of refs.leds.power) ledLevel(led, power.on ? L.onLevel : L.offLevel);
    for (const led of refs.leds.turbo) ledLevel(led, power.on ? L.onLevel * 0.6 : L.offLevel);
    const m = power.on ? 2.2 : L.offLevel;
    refs.mhz.material.color.setRGB(m, m, m);
  }
  applyLeds();

  function updateBeam(dt) {
    power.t += dt;
    beam = beamAt(power.on, power.t, reduced);
    SU.uBeam.value.set(beam.bx, beam.by, beam.flash, beam.glow);
    SU.uBright.value = beam.bright;
    SU.uLum.value = ablLum;
    SU.uTime.value = elapsed;
    SU.uDegauss.value = props.degaussLevel;
    // the chair reflection: eases in slowly, gone almost at once
    if (chair.level !== chair.goal) {
      const rate = chair.goal > chair.level ? dt / Math.max(0.01, chair.fadeIn) : dt / Math.max(0.01, chair.fadeOut);
      chair.level = reduced ? chair.goal : THREE.MathUtils.clamp(chair.level + Math.sign(chair.goal - chair.level) * rate, Math.min(chair.level, chair.goal), Math.max(chair.level, chair.goal));
    }
    SU.uChair.value = chair.level;
    if (chair.level > 0) {
      // keep it a little left of and below where the glass centre reflects, so it stays in view from any seat
      const gc = refs.glassCenter, c = camera.position;
      const vx = c.x - gc.x, vy = c.y - gc.y, vz = c.z - gc.z, vl = Math.hypot(vx, vy, vz) || 1;
      const rz = vz / vl, t = (CONFIG.screen.reflZ - gc.z) / Math.max(0.05, rz);
      SU.uChairPos.value.set(gc.x - (vx / vl) * t - 0.32, gc.y - (vy / vl) * t - 0.2);
    }
    const L = CONFIG.leds;
    for (const led of refs.leds.hdd) {
      const lit = (hddOn || props.reading) && power.on && Math.random() > 0.4;
      ledLevel(led, lit ? L.onLevel : L.offLevel);
    }
  }

  // ---- screen glow ------------------------------------------------------------
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = 16;
  glowCanvas.height = 12;
  const glowCtx = glowCanvas.getContext("2d", { willReadFrequently: true });
  const uiAvg = new THREE.Color(0, 0, 0);
  let uiLum = 0;
  let sampleClock = 0;
  const glowColor = new THREE.Color(1, 1, 1);
  const glowTarget = new THREE.Color(1, 1, 1);
  let glowIntensity = 0;
  let ablLum = 0; // smoothed screen luminance for the brightness limiter
  let cursorTex = null;
  function sampleUi() {
    try {
      glowCtx.drawImage(uiCanvas, 0, 0, glowCanvas.width, glowCanvas.height);
      const d = glowCtx.getImageData(0, 0, glowCanvas.width, glowCanvas.height).data;
      let r = 0;
      let g = 0;
      let b = 0;
      const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) {
        r += d[i];
        g += d[i + 1];
        b += d[i + 2];
      }
      uiAvg.setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace); // stored linear
      uiLum = 0.2126 * uiAvg.r + 0.7152 * uiAvg.g + 0.0722 * uiAvg.b;
      const mx = Math.max(uiAvg.r, uiAvg.g, uiAvg.b, 1e-4);
      glowTarget.setRGB(uiAvg.r / mx, uiAvg.g / mx, uiAvg.b / mx).lerp(new THREE.Color(1, 1, 1), 0.35);
    } catch {
      // tainted or unavailable canvas: keep the last value
    }
  }

  function updateGlow(dt) {
    sampleClock += dt;
    if (sampleClock >= 1 / CONFIG.lights.glowSampleHz && uiChangedSinceSample) {
      sampleClock = 0;
      uiChangedSinceSample = false;
      sampleUi();
    }
    const Lc = CONFIG.lights;
    const lit = beam.bright > 0 || beam.flash > 0 || beam.glow > 0;
    const target = lit
      ? Lc.screenGlow * ((Lc.screenGlowMin + uiLum) * beam.bright + beam.flash * 0.5 + beam.glow * 0.02)
      : 0;
    const s = 1 - Math.exp(-dt * 12);
    ablLum += (uiLum - ablLum) * (1 - Math.exp(-dt * 6));
    glowIntensity += (target - glowIntensity) * s;
    glowColor.lerp(glowTarget, s);
    const light = refs.lights.screenLight;
    light.intensity = glowIntensity;
    light.color.copy(glowColor);
    if (refs.halo) {
      refs.halo.material.opacity = Math.min(1, glowIntensity / Lc.screenGlow) * 0.55;
      refs.halo.material.color.copy(glowColor);
    }
  }

  // ---- picking ------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const SC = CONFIG.screen;
  let hovered = null; // power target under the pointer
  let overGlass = false;
  let down = null; // { kind, obj, x, y, id }
  const hoverGlow = new Map(refs.powerTargets.map((o) => [o, 0]));
  const press = new Map(refs.powerTargets.map((o) => [o, 0]));

  function setNdc(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const k = reduced ? 0 : 1;
    par.tx = THREE.MathUtils.clamp(ndc.x, -1, 1) * k;
    par.ty = THREE.MathUtils.clamp(ndc.y, -1, 1) * k;
  }

  function pick() {
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(refs.pickTargets, false);
    const hit = hits.find((h) => h.object.visible !== false) || null;
    return hit && !hit.object.userData.occluder ? hit : null;
  }

  function uvToCanvas(u, v) {
    const [cu, cv] = glassToContent(u, v, SC.K, SC.raster);
    const [x, y] = contentToCanvas(cu, cv, SC.canvasW, SC.canvasH);
    return {
      x: THREE.MathUtils.clamp(x, 0, SC.canvasW - 1),
      y: THREE.MathUtils.clamp(y, 0, SC.canvasH - 1),
    };
  }

  // drag outside the glass: intersect the glass plane and extrapolate
  const glassInv = new THREE.Matrix4();
  const localRay = new THREE.Ray();
  const glassPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -CONFIG.monitor.bulge);
  function planeCanvas() {
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    glassInv.copy(glass.matrixWorld).invert();
    localRay.copy(raycaster.ray).applyMatrix4(glassInv);
    const p = localRay.intersectPlane(glassPlane, tmpV);
    if (!p) return null;
    // clamp to the glass first: extrapolating the barrel far outside it exaggerates both axes
    const u = THREE.MathUtils.clamp(p.x / refs.glassSize.w + 0.5, 0, 1);
    const v = THREE.MathUtils.clamp(p.y / refs.glassSize.h + 0.5, 0, 1);
    return uvToCanvas(u, v);
  }

  const isPower = (o) => refs.powerTargets.includes(o);
  let hoverProp = null; // interactive prop id under the pointer
  let hoverLabel = null;
  function setHover(label, e) {
    if (label) {
      hoverLabel = label;
      call("hover", label, e.clientX, e.clientY);
    } else if (hoverLabel) {
      hoverLabel = null;
      call("hover", null);
    }
  }
  /** Hover state for a picked object outside the glass (power buttons and props). */
  function hoverObject(obj, e) {
    hovered = obj && isPower(obj) ? obj : null;
    hoverProp = hovered ? null : props.idOf(obj);
    props.hover(hoverProp);
    const label = hovered ? "Power" : hoverProp ? props.labels[hoverProp] : null;
    setHover(e.pointerType === "touch" ? null : label, e);
    return !!(hovered || hoverProp);
  }
  function clearHover() {
    hovered = null;
    hoverProp = null;
    props.hover(null);
    setHover(null);
  }
  let cursor = "";
  const setCursor = (c) => {
    if (c !== cursor) {
      cursor = c;
      canvas.style.cursor = c;
    }
  };

  function leaveGlass() {
    if (overGlass) {
      overGlass = false;
      call("screenLeave");
    }
  }

  function onMove(e) {
    setNdc(e);
    if (tweening()) return;
    const hit = pick();
    const obj = hit?.object || null;
    if (rig.mode === "focused") {
      if (obj === glass || down?.kind === "screen") clearHover();
      if (obj === glass) {
        overGlass = true;
        const c = uvToCanvas(hit.uv.x, hit.uv.y);
        call("screenPointer", "move", c.x, c.y);
        if (down?.kind === "screen") down.last = c;
        setCursor("none");
      } else if (down?.kind === "screen") {
        const c = planeCanvas();
        if (c) {
          call("screenPointer", "move", c.x, c.y);
          down.last = c;
        }
        setCursor("none");
      } else {
        leaveGlass();
        setCursor(hoverObject(obj, e) ? "pointer" : "");
      }
    } else {
      const over = hoverObject(obj, e);
      setCursor(over || obj === glass ? "pointer" : "");
    }
  }

  function onDown(e) {
    // left button anywhere; right button only on the screen, where the computer has its own menus
    const right = e.pointerType === "mouse" && e.button === 2;
    if (e.pointerType === "mouse" && e.button !== 0 && !right) return;
    setNdc(e);
    if (tweening()) return;
    const hit = pick();
    const obj = hit?.object || null;
    if (right && !(rig.mode === "focused" && obj === glass)) return;
    if (rig.mode === "focused" && obj === glass) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      const c = uvToCanvas(hit.uv.x, hit.uv.y);
      overGlass = true;
      if (e.pointerType !== "mouse") call("screenPointer", "move", c.x, c.y);
      call("screenPointer", "down", c.x, c.y);
      props.mouseClick();
      down = { kind: "screen", id: e.pointerId, last: c };
      e.preventDefault();
    } else if (obj && props.idOf(obj)) {
      const id = props.idOf(obj);
      down = { kind: "prop", prop: id, x: e.clientX, y: e.clientY, id: e.pointerId };
      props.hold(id);
      e.preventDefault();
    } else if (obj && isPower(obj)) {
      down = { kind: "power", obj, x: e.clientX, y: e.clientY, id: e.pointerId };
      press.set(obj, 1);
      e.preventDefault();
    } else if (obj === glass) {
      down = { kind: "glass", x: e.clientX, y: e.clientY, id: e.pointerId };
    } else {
      down = null;
    }
  }

  function onUp(e) {
    if (!down || (down.id !== undefined && e.pointerId !== down.id)) return;
    setNdc(e);
    const d = down;
    down = null;
    if (d.kind === "screen") {
      const hit = pick();
      const c = hit?.object === glass ? uvToCanvas(hit.uv.x, hit.uv.y) : planeCanvas() || d.last;
      call("screenPointer", "up", c.x, c.y);
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {}
      if (e.pointerType === "mouse" && hit?.object !== glass) leaveGlass();
      return;
    }
    if (d.kind === "prop") props.hold(null);
    if (tweening()) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12;
    if (moved) return;
    const hit = pick();
    if (d.kind === "prop" && props.idOf(hit?.object) === d.prop) {
      props.activate(d.prop);
      if (e.pointerType === "touch") setHover(null);
    } else if (d.kind === "power" && hit?.object === d.obj) {
      call("powerButton");
    } else if (d.kind === "glass" && hit?.object === glass) {
      if (!power.on) call("powerButton");
      else if (rig.mode === "desk") api.focus();
    }
  }

  function onCancel(e) {
    if (down?.kind === "screen") {
      call("screenPointer", "up", down.last.x, down.last.y);
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {}
    }
    down = null;
    props.hold(null);
    leaveGlass();
  }

  function onLeave(e) {
    if (e.pointerType === "mouse" && down?.kind !== "screen") leaveGlass();
    clearHover();
    par.tx = 0;
    par.ty = 0;
  }

  function onKey(e) {
    // keyboard access to the power button while the canvas has focus
    if ((e.key === "Enter" || e.key === " ") && rig.mode === "desk" && !power.on) {
      e.preventDefault();
      call("powerButton");
    }
  }

  canvas.tabIndex = 0;
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("keydown", onKey);
  const onContextLost = (e) => {
    e.preventDefault();
    console.warn("CRT scene: WebGL context lost");
  };
  canvas.addEventListener("webglcontextlost", onContextLost);

  // While seated, the tiny parallax keeps easing after the pointer stops, which
  // slides the screen under a still pointer. Re-map so the OS cursor stays put.
  function repickWhileSettling() {
    if (rig.mode !== "focused" || !overGlass) return;
    if (Math.abs(par.tx - par.x) + Math.abs(par.ty - par.y) < 1e-3) return;
    const hit = pick();
    if (hit?.object === glass) {
      const c = uvToCanvas(hit.uv.x, hit.uv.y);
      call("screenPointer", "move", c.x, c.y);
      if (down?.kind === "screen") down.last = c;
    }
  }

  function updateButtons(dt) {
    const s = 1 - Math.exp(-dt * 14);
    for (const o of refs.powerTargets) {
      const h = hoverGlow.get(o) + ((hovered === o ? 1 : 0) - hoverGlow.get(o)) * s;
      hoverGlow.set(o, h);
      o.material.emissive.setRGB(1, 0.86, 0.62);
      o.material.emissiveIntensity = h * 0.1;
      const held = down?.kind === "power" && down.obj === o ? 1 : 0;
      const p = press.get(o) + (held - press.get(o)) * (held ? 1 : s * 0.7);
      press.set(o, p);
      o.position.z = o.userData.restZ - 0.0028 * p;
    }
  }

  // ---- frame loop -----------------------------------------------------------------
  const timer = new THREE.Timer();
  let frame = 0;
  let slowAccum = 0;
  let lastNow = 0;
  let running = true;
  let shadowDirty = false; // a shadow caster moved: refresh the (static) shadow maps, throttled
  let shadowClock = 0;

  function tick(now) {
    if (!running) return;
    timer.update(now);
    const dt = Math.max(0, Math.min(timer.getDelta(), 0.1));
    const raw = lastNow ? (now - lastNow) / 1000 : 0;
    lastNow = now;
    if (typeof document !== "undefined" && document.hidden) return;
    elapsed += dt;

    // adaptive resolution: drop to 1x after ~1 s of slow frames
    if (dpr > 1 && raw > 0 && raw < 0.25) {
      if (raw * 1000 > CONFIG.perf.slowFrameMs) slowAccum += raw;
      else slowAccum = Math.max(0, slowAccum - raw * 0.5);
      if (slowAccum > CONFIG.perf.slowWindowS) {
        dpr = 1;
        renderer.setPixelRatio(1);
        size();
      }
    }

    updateCamera(dt);
    repickWhileSettling();
    updateBeam(dt);
    updateGlow(dt);
    updateButtons(dt);
    if (props.update(dt)) shadowDirty = true;
    shadowClock += dt;
    if (shadowDirty && shadowClock >= CONFIG.perf.shadowRefreshS) {
      renderer.shadowMap.needsUpdate = true;
      shadowDirty = false;
      shadowClock = 0;
    }

    if (uiNeedsUpload) {
      uiTexture.needsUpdate = true;
      uiNeedsUpload = false;
    }
    if (frame < 3) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    frame++;
  }

  // ---- warm up before the canvas is shown ---------------------------------------------
  updateCamera(0);
  updateBeam(0);
  try {
    // With the half-float output buffer the scene is drawn untonemapped into a
    // linear render target, so warm those program variants, not the screen ones.
    const savedTM = renderer.toneMapping;
    const savedCS = renderer.outputColorSpace;
    if (!mobile) {
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    }
    try {
      if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
      else renderer.compile(scene, camera);
    } finally {
      renderer.toneMapping = savedTM;
      renderer.outputColorSpace = savedCS;
    }
  } catch (err) {
    console.warn("CRT scene: shader warm-up failed", err);
  }
  // one real frame (shadow maps, bloom passes, texture uploads) before showing
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  container.appendChild(canvas);
  size();
  renderer.setAnimationLoop(tick);

  // ---- API ------------------------------------------------------------------------
  const api = {
    setPower(on) {
      on = !!on;
      if (on === power.on) return;
      power.on = on;
      power.t = 0;
      if (on) {
        uiChangedSinceSample = true;
        sampleClock = 1;
      }
      props.setPower(on);
      applyLeds();
    },
    setLed(name, on) {
      if (name === "hdd") hddOn = !!on;
      else if (name === "floppy") props.setFloppyLed(on);
    },
    /** Animate the 3D keycap for a KeyboardEvent.code (unknown codes press a letter key). */
    keyPress(code, down) {
      props.keyPress(code, down !== false);
    },
    /** The faint reflection with one extra chair (see crt/creepy.js). on: boolean. */
    setChair(on, fadeIn = 5, fadeOut = 0.3) {
      chair.goal = on ? 1 : 0;
      chair.fadeIn = fadeIn;
      chair.fadeOut = fadeOut;
    },
    /** OS cursor in canvas px: the desk mouse follows on its pad. */
    setCursor(x, y) {
      props.setCursor(x, y);
    },
    /** Wobble the picture and swirl the colours for about a second. */
    degauss() {
      props.degauss();
    },
    /** OS pointer sprite: { canvas, x, y, w, h, changed } in canvas px, or null to hide. */
    pointerSprite(p) {
      if (!p) { SU.uCurRect.value.z = 0; return; }
      if (!cursorTex || cursorTex.image !== p.canvas) {
        cursorTex?.dispose();
        cursorTex = new THREE.CanvasTexture(p.canvas);
        cursorTex.colorSpace = THREE.SRGBColorSpace;
        cursorTex.generateMipmaps = false;
        cursorTex.minFilter = THREE.LinearFilter;
        cursorTex.magFilter = THREE.LinearFilter;
        SU.uCur.value = cursorTex;
      } else if (p.changed) cursorTex.needsUpdate = true;
      SU.uCurRect.value.set(p.x, p.y, p.w, p.h);
    },
    uiDirty() {
      uiNeedsUpload = true;
      uiChangedSinceSample = true;
    },
    focus() {
      if (rig.mode === "focused" || rig.mode === "toFocus") return;
      setCursor("");
      clearHover();
      startTween("toFocus");
    },
    unfocus() {
      if (rig.mode === "desk" || rig.mode === "toDesk") return;
      if (down?.kind === "screen") down = null;
      leaveGlass();
      setCursor("");
      clearHover();
      const wasFocused = rig.mode === "focused";
      startTween("toDesk");
      if (wasFocused) call("focusChanged", false);
    },
    get focused() {
      return rig.mode === "focused";
    },
    /**
     * Where a point of the 1024x768 screen canvas sits on the page right now, in page px
     * (for laying a real frame over part of the glass). Null when the camera can't see it.
     */
    canvasToClient(x, y) {
      const [u, v] = contentToGlass(x / SC.canvasW, 1 - y / SC.canvasH, SC.K, SC.raster);
      const gs = refs.glassSize, hw = gs.w / 2, hh = gs.h / 2;
      const lx = (u - 0.5) * gs.w, ly = (v - 0.5) * gs.h;
      const z = gs.bulge * (1 - (lx * lx) / (hw * hw)) * (1 - (ly * ly) / (hh * hh));
      camera.updateMatrixWorld();
      const p = new THREE.Vector3(lx, ly, z).applyMatrix4(refs.glass.matrixWorld).project(camera);
      if (p.z > 1 || p.z < -1) return null;
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    },
    resize() {
      size();
    },
    dispose() {
      running = false;
      renderer.setAnimationLoop(null);
      ro?.disconnect();
      window.removeEventListener("resize", onWinResize);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      world.dispose();
      uiTexture.dispose();
      cursorTex?.dispose();
      envTex.dispose();
      pmrem.dispose();
      bloom?.dispose();
      renderer.dispose();
      canvas.remove();
    },
    /** For tuning from the console: scene, camera, renderer, CONFIG. */
    debug: { scene, camera, renderer, CONFIG, refs, props },
  };
  return api;
}
