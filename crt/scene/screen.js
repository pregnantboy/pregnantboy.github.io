// CRT glass: shader, the barrel mapping shared by rendering and picking,
// and the power-on/off beam timeline. No renderer needed (testable in Node).

import * as THREE from "three";

// ---------------------------------------------------------------------------
// Barrel mapping. glass uv (0..1, as on the PlaneGeometry) -> content uv
// (0..1 inside the raster; outside means the black border). The GLSL
// glassToContent() below is the same formula; keep them in sync.

export function glassToContent(u, v, K, raster) {
  const x = u * 2 - 1;
  const y = v * 2 - 1;
  const s = (1 + K * (x * x + y * y)) / ((1 + K) * raster);
  return [x * s * 0.5 + 0.5, y * s * 0.5 + 0.5];
}

/** Content uv -> canvas pixels (CanvasTexture flipY: canvas top is v = 1). */
export function contentToCanvas(cu, cv, width, height) {
  return [cu * width, (1 - cv) * height];
}

/** Inverse of glassToContent by Newton iteration (used by tests and tools). */
export function contentToGlass(cu, cv, K, raster) {
  const tx = cu * 2 - 1;
  const ty = cv * 2 - 1;
  let x = tx * raster;
  let y = ty * raster;
  const k = 1 / ((1 + K) * raster);
  for (let i = 0; i < 20; i++) {
    const r2 = x * x + y * y;
    const s = (1 + K * r2) * k;
    const fx = x * s - tx;
    const fy = y * s - ty;
    // Jacobian of (x*s, y*s)
    const j11 = s + x * 2 * K * x * k;
    const j12 = x * 2 * K * y * k;
    const j21 = y * 2 * K * x * k;
    const j22 = s + y * 2 * K * y * k;
    const det = j11 * j22 - j12 * j21;
    x -= (fx * j22 - fy * j12) / det;
    y -= (fy * j11 - fx * j21) / det;
  }
  return [x * 0.5 + 0.5, y * 0.5 + 0.5];
}

// ---------------------------------------------------------------------------
// Beam timeline. Pure function of (on, seconds since setPower, reduced).
// bx, by: half extents of the lit raster in content space (0..1)
// flash:  white overload added to the raster (HDR, feeds bloom)
// glow:   brightness of the collapsed line / dot (HDR)
// bright: content brightness multiplier
// done:   animation finished

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const seg = (t, a, b) => clamp01((t - a) / (b - a));

export const BEAM_ON_TIME = 1.2;
export const BEAM_OFF_TIME = 1.6;

export function beamAt(on, t, reduced) {
  if (reduced) {
    const k = clamp01(t / 0.35);
    return on
      ? { bx: 1, by: 1, flash: 0, glow: 0, bright: k, done: k >= 1 }
      : { bx: 1, by: 1, flash: 0, glow: 0, bright: 1 - k, done: k >= 1 };
  }
  if (on) {
    if (t < 0.08) {
      const k = seg(t, 0, 0.08);
      return { bx: 0.004, by: 0.003, flash: 0, glow: 7 * k, bright: 0, done: false };
    }
    if (t < 0.3) {
      const k = easeOut(seg(t, 0.08, 0.3));
      return { bx: 0.004 + k * 0.996, by: 0.003, flash: 0, glow: 7 - 2.5 * k, bright: 0, done: false };
    }
    if (t < 0.62) {
      const k = easeOut(seg(t, 0.3, 0.62));
      return {
        bx: 1,
        by: 0.003 + k * 0.997,
        flash: 2.2 * (1 - k * 0.6),
        glow: 4.5 * Math.pow(1 - k, 2),
        bright: 1.35 * k,
        done: false,
      };
    }
    const k = seg(t, 0.62, BEAM_ON_TIME);
    const e = easeOut(k);
    return { bx: 1, by: 1, flash: 0.88 * (1 - e), glow: 0, bright: 1.35 - 0.35 * e, done: k >= 1 };
  }
  // off
  if (t < 0.1) {
    const k = easeIn(seg(t, 0, 0.1));
    return { bx: 1, by: 1 - k * 0.997, flash: 1.6 * k, glow: 5 * k, bright: 1, done: false };
  }
  if (t < 0.24) {
    const k = easeIn(seg(t, 0.1, 0.24));
    return { bx: 1 - k * 0.996, by: 0.003, flash: 0, glow: 5 + 3 * k, bright: 0, done: false };
  }
  const k = seg(t, 0.24, BEAM_OFF_TIME);
  return { bx: 0.004, by: 0.003, flash: 0, glow: 8 * Math.exp(-k * 6) * (1 - k), bright: 0, done: k >= 1 };
}

// ---------------------------------------------------------------------------
// Shader

export const screenVertexShader = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const screenFragmentShader = /* glsl */ `
uniform sampler2D uUi;
uniform vec2 uRes;          // canvas size in px (1024, 768)
uniform float uTime;
uniform float uK;           // barrel strength (shared with picking)
uniform float uRaster;      // raster size as a fraction of the glass
uniform float uAspect;      // glass width / height
uniform float uCorner;      // tube corner radius (glass units, height = 2)
uniform float uGlassCorner; // corner radius of the glass itself
uniform vec4 uBeam;         // x,y half extents; z flash; w line/dot glow
uniform float uBright;      // content brightness (0 = off)
uniform float uGain;        // overall phosphor gain
uniform float uCap;         // ceiling for the picture, kept under the bloom threshold
uniform float uAbl;         // brightness limiter strength
uniform float uLum;         // how much of the screen is lit (0..1, smoothed)
uniform sampler2D uCur;     // pointer sprite, drawn over the picture after scanlines and grille
uniform vec4 uCurRect;      // sprite top-left and size in canvas px (z = 0: hidden)
uniform float uScan;        // scanline depth
uniform float uMask;        // aperture grille depth
uniform float uCA;          // chromatic aberration
uniform float uVignette;
uniform float uFlicker;
uniform float uRoll;        // rolling bar strength
uniform float uReduced;     // 1 = no flicker / rolling bar
uniform vec3 uBase;         // unlit phosphor colour (linear)
uniform vec3 uReflColor;    // tint of the soft window reflection
uniform vec4 uReflRect;     // virtual window rect on a plane behind the viewer: x0, x1, y0, y1
uniform float uReflZ;       // z of that plane (world)
uniform float uReflStrength;
uniform vec3 uRimDir;       // direction of the desk lamp, for a warm rim sheen
uniform vec3 uRimColor;
uniform float uDegauss;     // 0..1 degauss wobble + colour swirl (props.js drives it)
uniform float uChair;       // 0..1 faint reflection of a room with a chair in it (creepy.js decides when)
uniform vec2 uChairPos;     // where that chair stands on the reflection plane (scene.js keeps it near the glass centre)

// an office chair seen from behind, in metres on the reflection plane, y up. 1 inside, 0 outside.
float sdBox2(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float chairMask(vec2 p) {
  p /= 0.72; // a little smaller than life, as a curved glass shows it
  float d = sdBox2(p - vec2(0.0, 0.36), vec2(0.17, 0.2), 0.07);       // backrest
  d = min(d, sdBox2(p - vec2(0.0, 0.1), vec2(0.22, 0.035), 0.02));     // seat
  d = min(d, sdBox2(p - vec2(0.0, -0.07), vec2(0.02, 0.15), 0.0));     // column
  d = min(d, sdBox2(p - vec2(0.0, -0.23), vec2(0.24, 0.015), 0.01));   // base
  d = min(d, sdBox2(p - vec2(-0.22, -0.26), vec2(0.03, 0.025), 0.02)); // wheels
  d = min(d, sdBox2(p - vec2(0.22, -0.26), vec2(0.03, 0.025), 0.02));
  return 1.0 - smoothstep(-0.01, 0.07, d);
}

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

vec2 glassToContent(vec2 uv) {
  vec2 c = uv * 2.0 - 1.0;
  float s = (1.0 + uK * dot(c, c)) / ((1.0 + uK) * uRaster);
  return c * s * 0.5 + 0.5;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  // the glass itself is a rounded rectangle
  vec2 gp = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
  float gd = sdRoundBox(gp, vec2(uAspect, 1.0), uGlassCorner);
  if (gd > 0.0) discard;

  vec2 cuv = glassToContent(vUv);
  vec2 cc = cuv * 2.0 - 1.0;

  // ---- raster content -----------------------------------------------------
  // degauss: the picture wobbles (sampling only; beam and edges stay put)
  vec2 suv = cuv;
  if (uDegauss > 0.0) {
    float wob = uDegauss * (1.0 - uReduced);
    suv += wob * vec2(
      sin(cuv.y * 23.0 + uTime * 47.0) * 0.010 + sin(cuv.y * 6.0 - uTime * 13.0) * 0.012,
      sin(cuv.x * 17.0 + uTime * 39.0) * 0.007);
  }
  vec2 ca = (suv - 0.5) * dot(cc, cc) * (uCA + uDegauss * 0.01);
  vec3 col;
  col.r = texture2D(uUi, suv + ca).r;
  col.g = texture2D(uUi, suv).g;
  col.b = texture2D(uUi, suv - ca).b;
  if (uDegauss > 0.0) {
    // magnetised shadow mask: rainbow blotches swirling out from the middle
    float ang = atan(cc.y, cc.x) * 2.0 + length(cc) * 7.0 - uTime * 9.0;
    vec3 swirl = 0.5 + 0.5 * cos(ang + vec3(0.0, 2.094, 4.188));
    float amt = uDegauss * (0.35 + 0.65 * smoothstep(0.1, 0.9, length(cc)));
    col = mix(col, col * swirl * 1.9 + swirl * 0.06, amt * 0.8);
  }

  // scanlines (one per two canvas rows), faded out before they alias
  float sl = cuv.y * uRes.y * 0.5;
  float slw = fwidth(sl);
  float scanAmt = uScan * (1.0 - smoothstep(0.25, 0.55, slw));
  float scan = 0.5 + 0.5 * cos(6.2831853 * sl);
  col *= (1.0 - scanAmt * (1.0 - scan)) * (1.0 + scanAmt * 0.5);

  // aperture grille: vertical RGB stripes, one stripe per canvas column
  float mx = cuv.x * uRes.x;
  float mw = fwidth(mx);
  float maskAmt = uMask * (1.0 - smoothstep(0.6, 1.2, mw));
  vec3 grille = 0.5 + 0.5 * cos(6.2831853 * (mx / 3.0 - vec3(0.0, 1.0 / 3.0, 2.0 / 3.0)));
  col *= (1.0 - maskAmt * (1.0 - grille)) * (1.0 + maskAmt * 0.5);

  // flicker and a faint rolling bar
  float live = 1.0 - uReduced;
  col *= 1.0 + live * uFlicker * sin(uTime * 377.0);
  float barY = fract(cuv.y * 0.5 - uTime * 0.06);
  col *= 1.0 + live * uRoll * exp(-pow((barY - 0.5) * 9.0, 2.0));

  // raster edge, soft by one texel
  vec2 fw = fwidth(cuv) * 1.5 + 1e-5;
  float edge = smoothstep(0.0, fw.x, cuv.x) * smoothstep(0.0, fw.x, 1.0 - cuv.x)
             * smoothstep(0.0, fw.y, cuv.y) * smoothstep(0.0, fw.y, 1.0 - cuv.y);

  // rounded tube corners
  float td = sdRoundBox(gp, vec2(uAspect, 1.0) * 0.995, uCorner);
  float tfw = fwidth(td) + 1e-5;
  float tube = 1.0 - smoothstep(-tfw, tfw, td);

  // beam: lit raster region plus collapsed line / dot
  float bsx = max(uBeam.x, 0.004);
  float bsy = max(uBeam.y, 0.003);
  float openX = 1.0 - smoothstep(uBeam.x, uBeam.x + 0.012, abs(cc.x));
  float openY = 1.0 - smoothstep(uBeam.y, uBeam.y + 0.006, abs(cc.y));
  float open = openX * openY;
  float halo = exp(-abs(cc.y) / (bsy * 5.0 + 0.01)) * exp(-pow(max(abs(cc.x) - uBeam.x, 0.0) / (bsx * 3.0 + 0.02), 2.0));

  // the pointer sits on top of the scanlines and grille, so it stays solid and crisp
  if (uCurRect.z > 0.0) {
    vec2 cp = vec2(suv.x * uRes.x, (1.0 - suv.y) * uRes.y);
    vec2 t = (cp - uCurRect.xy) / uCurRect.zw;
    if (t.x >= 0.0 && t.y >= 0.0 && t.x <= 1.0 && t.y <= 1.0) {
      vec4 cs = texture2D(uCur, vec2(t.x, 1.0 - t.y));
      col = mix(col, cs.rgb, cs.a);
    }
  }

  // brightness: limiter for mostly-white pictures, then a hard ceiling under the bloom threshold
  vec3 lit = min(col * uBright * uGain * (1.0 - uAbl * uLum), vec3(uCap * max(1.0, uBright)));
  vec3 raster = (lit + vec3(uBeam.z)) * open;
  raster *= edge;
  raster += vec3(0.85, 0.92, 1.0) * uBeam.w * (open + 0.3 * halo);

  // vignette (glass space)
  vec2 q = vUv * (1.0 - vUv);
  float vig = mix(1.0, pow(clamp(q.x * q.y * 16.0, 0.0, 1.0), 0.25), uVignette);

  vec3 screen = raster * tube * vig;

  // ---- glass ---------------------------------------------------------------
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);

  // soft window with blinds on a virtual plane behind the viewer
  vec3 R = reflect(-V, N);
  float refl = 0.0;
  if (R.z > 0.05) {
    float t = (uReflZ - vWorldPos.z) / R.z;
    vec2 h = vWorldPos.xy + R.xy * t;
    float soft = 0.12;
    float rx = smoothstep(uReflRect.x - soft, uReflRect.x + soft, h.x) * (1.0 - smoothstep(uReflRect.y - soft, uReflRect.y + soft, h.x));
    float ry = smoothstep(uReflRect.z - soft, uReflRect.z + soft, h.y) * (1.0 - smoothstep(uReflRect.w - soft, uReflRect.w + soft, h.y));
    float slats = 0.65 + 0.35 * smoothstep(-0.3, 0.6, sin(h.y * 55.0));
    refl = rx * ry * slats;
  }
  float rim = pow(clamp(dot(R, uRimDir), 0.0, 1.0), 6.0);

  // the room behind the viewer, very faint, with a chair standing in it
  float room = 0.0;
  if (uChair > 0.001 && R.z > 0.05) {
    float t = (uReflZ - vWorldPos.z) / R.z;
    vec2 h = vWorldPos.xy + R.xy * t;
    vec2 cp = h - uChairPos;
    float m = chairMask(cp);
    float edge = chairMask(cp + vec2(0.02, -0.01)) - m;   // lamp light catching one side
    float haze = 0.55 + 0.45 * smoothstep(-0.9, 0.4, -length(cp - vec2(0.15, 0.4)));
    room = uChair * (haze * (1.0 - 0.6 * m) + max(edge, 0.0) * 0.5);
  }

  vec3 glass = uBase * (0.6 + 0.4 * vig)
             + uReflColor * refl * uReflStrength * (0.35 + fres)
             + uRimColor * rim * fres * 0.6
             + vec3(0.6, 0.65, 0.75) * fres * 0.05
             + uRimColor * room * 0.028;

  // edge darkening where the glass meets the bezel
  float rimShade = smoothstep(0.0, 0.06, -gd);
  gl_FragColor = vec4((screen + glass) * mix(0.55, 1.0, rimShade), 1.0);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function blankTexture() {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** Build the glass ShaderMaterial. cfg = CONFIG.screen. */
export function createScreenMaterial(uiTexture, cfg, { glassW, glassH, reduced }) {
  const base = new THREE.Color(cfg.base);
  return new THREE.ShaderMaterial({
    uniforms: {
      uUi: { value: uiTexture },
      uRes: { value: new THREE.Vector2(cfg.canvasW, cfg.canvasH) },
      uTime: { value: 0 },
      uK: { value: cfg.K },
      uRaster: { value: cfg.raster },
      uAspect: { value: glassW / glassH },
      uCorner: { value: cfg.corner },
      uGlassCorner: { value: cfg.glassCorner },
      uBeam: { value: new THREE.Vector4(0, 0, 0, 0) },
      uBright: { value: 0 },
      uGain: { value: cfg.brightness },
      uCap: { value: cfg.cap ?? 0.92 },
      uAbl: { value: cfg.abl ?? 0 },
      uLum: { value: 0 },
      uCur: { value: blankTexture() },
      uCurRect: { value: new THREE.Vector4(0, 0, 0, 0) },
      uScan: { value: cfg.scan },
      uMask: { value: cfg.mask },
      uCA: { value: cfg.ca },
      uVignette: { value: cfg.vignette },
      uFlicker: { value: cfg.flicker },
      uRoll: { value: cfg.rollBar },
      uReduced: { value: reduced ? 1 : 0 },
      uBase: { value: base },
      uReflColor: { value: new THREE.Color(cfg.reflColor) },
      uReflRect: { value: new THREE.Vector4(...cfg.reflRect) },
      uReflZ: { value: cfg.reflZ },
      uReflStrength: { value: cfg.reflStrength },
      uRimDir: { value: new THREE.Vector3(-1, 0.4, 0.2).normalize() },
      uRimColor: { value: new THREE.Color(cfg.rimColor) },
      uDegauss: { value: 0 },
      uChair: { value: 0 },
      uChairPos: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: screenVertexShader,
    fragmentShader: screenFragmentShader,
  });
}
