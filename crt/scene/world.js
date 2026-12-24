// The room, the computer and the props. Pure three.js objects, no renderer,
// so the whole world can be built and checked in Node.
//
// Units are metres. The desk top is y = 0, the back wall is at z = -0.5,
// the visitor sits on +z looking towards -z.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as TX from "./textures.js";
import { createScreenMaterial } from "./screen.js";

// ---------------------------------------------------------------------------
// Small helpers

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function mat(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    V(sx, sy, sz),
  );
}

/** frame * local */
function at(frame, ...args) {
  return frame.clone().multiply(mat(...args));
}

/** Matrix placing a Y-axis cylinder between points a and b. */
function between(a, b) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize());
  return { matrix: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1)), len };
}

function roundedRectShape(w, h, r, cx = 0, cy = 0, PathClass = THREE.Shape) {
  const s = new PathClass();
  const x = cx - w / 2;
  const y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * Collects static parts per material key and merges them into one mesh each.
 * Every part gets a vertex colour so one material can serve many tints.
 */
class Batch {
  constructor() {
    this.parts = new Map();
  }

  add(key, geometry, matrix, color = "#ffffff") {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
    }
    g.morphAttributes = {};
    g.clearGroups();
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    g.applyMatrix4(matrix);
    const c = new THREE.Color(color);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    geometry.dispose();
    return this;
  }

  build(materials, { castShadow = true, receiveShadow = true, noShadow = [] } = {}) {
    const meshes = [];
    for (const [key, geos] of this.parts) {
      const merged = mergeGeometries(geos, false);
      if (!merged) throw new Error(`world: could not merge parts for "${key}"`);
      geos.forEach((g) => g.dispose());
      const material = materials[key];
      if (!material) throw new Error(`world: no material "${key}"`);
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `static:${key}`;
      mesh.castShadow = castShadow && !noShadow.includes(key);
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      meshes.push(mesh);
    }
    this.parts.clear();
    return meshes;
  }
}

function hdr(color, k) {
  const c = new THREE.Color(color);
  return c.multiplyScalar(k);
}

// ---------------------------------------------------------------------------

/**
 * Build the world.
 * @param {object} cfg  CONFIG from scene.js
 * @param {object} opts { mobile, reduced, uiTexture }
 * @returns {{ root: THREE.Group, refs: object, dispose(): void }}
 */
export function buildWorld(cfg, { mobile = false, reduced = false, uiTexture }) {
  const C = cfg.colors;
  const root = new THREE.Group();
  root.name = "crt-room";
  const disposables = new Set();
  const track = (x) => {
    disposables.add(x);
    return x;
  };

  // ---- textures -------------------------------------------------------------
  const plastic = TX.plasticTextures();
  const wood = TX.woodTextures();
  const plaster = TX.plasterTexture();
  const tex = {
    city: TX.cityTexture(),
    poster: TX.posterTexture(),
    sticky: TX.stickyTexture(),
    monBadge: TX.badgeTexture("DOORWAY", '14"'),
    caseBadge: TX.badgeTexture("pboy 486"),
    mhz: TX.sevenSegTexture("66"),
    shadowRound: TX.contactShadowTexture("round"),
    shadowRect: TX.contactShadowTexture("rect"),
  };
  [plastic.bump, plastic.rough, wood.map, wood.rough, plaster, ...Object.values(tex)].forEach(track);

  // ---- materials ------------------------------------------------------------
  const std = (p) => track(new THREE.MeshStandardMaterial(p));
  const M = {
    beige: std({
      color: 0xffffff, vertexColors: true, roughness: 0.62,
      roughnessMap: plastic.rough, bumpMap: plastic.bump, bumpScale: cfg.materials.plasticBump,
    }),
    darkPlastic: std({ color: 0xffffff, vertexColors: true, roughness: 0.55, bumpMap: plastic.bump, bumpScale: cfg.materials.plasticBump }),
    black: std({ color: 0xffffff, vertexColors: true, roughness: 0.85 }),
    metal: std({ color: 0xffffff, vertexColors: true, metalness: 1, roughness: 0.32 }),
    lampMetal: std({ color: 0xffffff, vertexColors: true, metalness: 0.55, roughness: 0.38 }),
    paper: std({ color: 0xffffff, vertexColors: true, roughness: 0.9 }),
    ceramic: std({ color: 0xffffff, vertexColors: true, roughness: 0.22 }),
    cable: std({ color: 0xffffff, vertexColors: true, roughness: 0.55 }),
    fabric: std({ color: 0xffffff, vertexColors: true, roughness: 1 }),
    blinds: std({ color: 0xffffff, vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }),
    wood: std({ color: 0xffffff, vertexColors: true, map: wood.map, roughnessMap: wood.rough, roughness: 0.95 }),
    wall: std({
      color: 0xffffff, vertexColors: true, roughness: 0.95,
      bumpMap: plaster, bumpScale: cfg.materials.plasterBump, shadowSide: THREE.DoubleSide,
    }),
    keys: std({ color: 0xffffff, roughness: 0.58, bumpMap: plastic.bump, bumpScale: cfg.materials.plasticBump * 0.5 }),
  };
  const shadeInner = std({
    color: "#efe3c8", emissive: C.lamp, emissiveIntensity: cfg.lights.shadeGlow, roughness: 0.8, side: THREE.BackSide,
  });

  const batch = new Batch();
  const refs = { leds: {}, powerTargets: [], pickTargets: [] };

  // =========================================================================
  // Room
  // =========================================================================
  const R = cfg.room;

  // back wall with a window hole
  {
    const [x0, x1, y0, y1] = R.window;
    const wall = new THREE.Shape();
    wall.moveTo(-3, R.floorY);
    wall.lineTo(3, R.floorY);
    wall.lineTo(3, 2.2);
    wall.lineTo(-3, 2.2);
    wall.lineTo(-3, R.floorY);
    const hole = new THREE.Path();
    hole.moveTo(x0, y0);
    hole.lineTo(x0, y1);
    hole.lineTo(x1, y1);
    hole.lineTo(x1, y0);
    hole.lineTo(x0, y0);
    wall.holes.push(hole);
    const g = new THREE.ShapeGeometry(wall);
    // world-space uvs (metres) so the plaster tiles evenly
    batch.add("wall", g, mat(0, 0, R.wallZ), C.wall);

    const wz = R.wallZ;
    const depth = 0.1;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const ww = x1 - x0;
    const wh = y1 - y0;
    // reveal (the opening's inner walls)
    batch.add("wall", new THREE.BoxGeometry(0.01, wh, depth), mat(x0 - 0.005, cy, wz - depth / 2), C.wall);
    batch.add("wall", new THREE.BoxGeometry(0.01, wh, depth), mat(x1 + 0.005, cy, wz - depth / 2), C.wall);
    batch.add("wall", new THREE.BoxGeometry(ww + 0.02, 0.01, depth), mat(cx, y1 + 0.005, wz - depth / 2), C.wall);
    // sill
    batch.add("paper", new RoundedBoxGeometry(ww + 0.08, 0.022, 0.13, 2, 0.006), mat(cx, y0 - 0.011, wz - 0.035), C.windowFrame);
    // frame and mullion
    const fz = wz - depth + 0.01;
    const bar = 0.03;
    batch.add("paper", new THREE.BoxGeometry(ww, bar, 0.03), mat(cx, y1 - bar / 2, fz), C.windowFrame);
    batch.add("paper", new THREE.BoxGeometry(ww, bar, 0.03), mat(cx, y0 + bar / 2, fz), C.windowFrame);
    batch.add("paper", new THREE.BoxGeometry(bar, wh, 0.03), mat(x0 + bar / 2, cy, fz), C.windowFrame);
    batch.add("paper", new THREE.BoxGeometry(bar, wh, 0.03), mat(x1 - bar / 2, cy, fz), C.windowFrame);
    batch.add("paper", new THREE.BoxGeometry(0.022, wh, 0.025), mat(cx, cy, fz), C.windowFrame);
    batch.add("paper", new THREE.BoxGeometry(ww, 0.02, 0.025), mat(cx, cy + wh * 0.12, fz), C.windowFrame);
    // venetian blinds, half open
    const slats = R.blindSlats;
    const bz = wz - 0.04;
    batch.add("blinds", new THREE.BoxGeometry(ww - 0.01, 0.03, 0.045), mat(cx, y1 - 0.02, bz), C.blinds);
    for (let i = 0; i < slats; i++) {
      const y = y1 - 0.05 - (i / slats) * (wh * R.blindDrop);
      batch.add("blinds", new THREE.BoxGeometry(ww - 0.02, 0.0016, 0.032), mat(cx, y, bz, R.blindTilt, 0, 0), C.blinds);
    }
    batch.add("blinds", new THREE.BoxGeometry(ww - 0.02, 0.012, 0.034), mat(cx, y1 - 0.05 - wh * R.blindDrop - 0.01, bz), C.blinds);
    // the city outside (emissive picture)
    const city = new THREE.Mesh(
      track(new THREE.PlaneGeometry(ww * 1.6, wh * 1.6)),
      track(new THREE.MeshBasicMaterial({ map: tex.city, color: hdr("#ffffff", cfg.lights.cityGlow) })),
    );
    city.position.set(cx, cy - 0.05, wz - 0.35);
    city.name = "city";
    root.add(city);
  }

  // floor
  batch.add("fabric", new THREE.PlaneGeometry(8, 8), mat(0, R.floorY, 1, -Math.PI / 2), C.floor);

  // poster
  {
    const poster = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.34, 0.48)),
      track(new THREE.MeshStandardMaterial({ map: tex.poster, roughness: 0.75 })),
    );
    poster.position.set(...R.poster);
    poster.rotation.z = 0.012;
    poster.receiveShadow = true;
    poster.name = "poster";
    root.add(poster);
  }

  // desk
  {
    const D = cfg.deskSlab;
    const top = new THREE.BoxGeometry(D.w, D.t, D.d);
    batch.add("wood", top, mat(0, -D.t / 2, D.z), "#ffffff");
    batch.add("wood", new THREE.BoxGeometry(0.03, -R.floorY - D.t, D.d - 0.08), mat(-D.w / 2 + 0.03, (R.floorY - D.t) / 2, D.z), "#9a8a7a");
    batch.add("wood", new THREE.BoxGeometry(0.03, -R.floorY - D.t, D.d - 0.08), mat(D.w / 2 - 0.03, (R.floorY - D.t) / 2, D.z), "#9a8a7a");
    batch.add("wood", new THREE.BoxGeometry(D.w - 0.1, 0.07, 0.02), mat(0, -D.t - 0.035, D.z + D.d / 2 - 0.04), "#7a6a5a");
  }

  // =========================================================================
  // Computer case (horizontal desktop)
  // =========================================================================
  const K = cfg.case;
  const FZ = K.z + K.d / 2 + 0.02; // front face of the front panel
  {
    batch.add("beige", new RoundedBoxGeometry(K.w, K.h, K.d, 3, 0.01), mat(0, K.h / 2, K.z), C.case);
    batch.add("beige", new RoundedBoxGeometry(K.w + 0.004, K.h + 0.002, 0.024, 3, 0.008), mat(0, K.h / 2, FZ - 0.012), C.casePanel);
    // 5.25" blank bay cover with a seam
    batch.add("beige", new RoundedBoxGeometry(0.15, 0.042, 0.006, 2, 0.002), mat(-0.07, 0.097, FZ), C.case);
    batch.add("black", new THREE.BoxGeometry(0.15, 0.0012, 0.002), mat(-0.07, 0.0755, FZ + 0.001), "#1a1a1a");
    // 3.5" floppy drive
    batch.add("beige", new RoundedBoxGeometry(0.11, 0.03, 0.006, 2, 0.002), mat(-0.085, 0.046, FZ), C.caseDrive);
    batch.add("black", new RoundedBoxGeometry(0.086, 0.0065, 0.006, 2, 0.002), mat(-0.092, 0.05, FZ + 0.0015), "#080808");
    batch.add("darkPlastic", new RoundedBoxGeometry(0.015, 0.0075, 0.008, 2, 0.002), mat(-0.047, 0.039, FZ + 0.002), C.greyKey);
    // vents
    for (let i = 0; i < 9; i++) {
      batch.add("black", new THREE.BoxGeometry(0.05, 0.0028, 0.002), mat(-0.178, 0.027 + i * 0.0105, FZ + 0.0005), "#1b1914");
    }
    // reset and turbo buttons
    batch.add("darkPlastic", new RoundedBoxGeometry(0.012, 0.012, 0.008, 2, 0.002), mat(0.088, 0.045, FZ + 0.002), C.greyKey);
    batch.add("darkPlastic", new RoundedBoxGeometry(0.018, 0.01, 0.008, 2, 0.002), mat(0.186, 0.088, FZ + 0.002), C.greyKey);
    // feet
    for (const x of [-0.19, 0.19]) for (const z of [K.z - 0.17, K.z + 0.17]) {
      batch.add("black", new THREE.CylinderGeometry(0.012, 0.012, 0.004, 12), mat(x, 0.002, z), "#111");
    }
  }

  // case badge and MHz display
  const caseBadge = new THREE.Mesh(track(new THREE.PlaneGeometry(0.06, 0.0115)), track(new THREE.MeshStandardMaterial({ map: tex.caseBadge, roughness: 0.4, metalness: 0.2 })));
  caseBadge.position.set(0.112, 0.117, FZ + 0.0008);
  root.add(caseBadge);
  const mhzMat = track(new THREE.MeshBasicMaterial({ map: tex.mhz, color: new THREE.Color(cfg.leds.offLevel, cfg.leds.offLevel, cfg.leds.offLevel) }));
  const mhz = new THREE.Mesh(track(new THREE.PlaneGeometry(0.03, 0.015)), mhzMat);
  mhz.position.set(0.175, 0.115, FZ + 0.0008);
  root.add(mhz);

  // power button (its own mesh: hover + press)
  const powerMat = std({ color: C.casePanel, roughness: 0.5, bumpMap: plastic.bump, bumpScale: cfg.materials.plasticBump, emissive: "#000000" });
  const powerButton = new THREE.Mesh(track(new RoundedBoxGeometry(0.052, 0.03, 0.014, 3, 0.004)), powerMat);
  powerButton.position.set(0.15, 0.045, FZ + 0.003);
  powerButton.castShadow = true;
  powerButton.name = "power-button";
  powerButton.userData.restZ = powerButton.position.z;
  root.add(powerButton);
  refs.powerTargets.push(powerButton);
  // power symbol printed on the button (child, so it moves with the press)
  {
    const icon = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.012, 0.012)),
      track(new THREE.MeshStandardMaterial({ map: track(TX.powerIconTexture()), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1 })),
    );
    icon.position.set(0, 0, 0.0071);
    powerButton.add(icon);
  }

  // LEDs
  const ledGeo = track(new THREE.CylinderGeometry(0.0026, 0.0026, 0.003, 12));
  const makeLed = (name, color, x, y, z, rot = [Math.PI / 2, 0, 0], geo = ledGeo) => {
    const m = track(new THREE.MeshBasicMaterial({ color: hdr(color, cfg.leds.offLevel) }));
    const led = new THREE.Mesh(geo, m);
    led.position.set(x, y, z);
    led.rotation.set(...rot);
    led.userData.color = new THREE.Color(color);
    led.name = `led:${name}`;
    root.add(led);
    return led;
  };
  refs.leds.power = [makeLed("power", C.ledGreen, 0.096, 0.088, FZ + 0.001)];
  refs.leds.hdd = [makeLed("hdd", C.ledAmber, 0.12, 0.088, FZ + 0.001)];
  refs.leds.turbo = [makeLed("turbo", C.ledYellow, 0.144, 0.088, FZ + 0.001)];
  refs.mhz = mhz;

  // =========================================================================
  // Monitor
  // =========================================================================
  const MO = cfg.monitor;
  const monY = K.h + MO.baseH + MO.bezelH / 2;
  const monF = mat(0, monY, MO.z);
  refs.monitorFrame = monF;
  {
    // swivel base
    batch.add("beige", new THREE.CylinderGeometry(0.095, 0.11, MO.baseH, 40), mat(0, K.h + MO.baseH / 2, MO.z - 0.17), C.monitor);
    // tapered back housing
    const bw = MO.bezelW - 0.02;
    const bh = MO.bezelH - 0.02;
    const back = new RoundedBoxGeometry(bw, bh, MO.backDepth, 4, 0.03);
    const p = back.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f = (MO.backDepth / 2 - p.getZ(i)) / MO.backDepth; // 0 front, 1 back
      const sx = 1 + (MO.backTaper[0] - 1) * f;
      const sy = 1 + (MO.backTaper[1] - 1) * f;
      p.setX(i, p.getX(i) * sx);
      p.setY(i, p.getY(i) * sy - (1 - sy) * bh * 0.32);
    }
    batch.add("beige", back, at(monF, 0, -0.004, -MO.bezelDepth - MO.backDepth / 2 + 0.012), C.monitorBack);
    // vents on top of the back
    for (let i = 0; i < 7; i++) {
      const z = -MO.bezelDepth - 0.06 - i * 0.022;
      const f = (-z - MO.bezelDepth) / MO.backDepth;
      const yTop = (bh / 2) * (1 + (MO.backTaper[1] - 1) * f) - (1 - (1 + (MO.backTaper[1] - 1) * f)) * bh * 0.32 - 0.004;
      batch.add("black", new THREE.BoxGeometry(0.16, 0.003, 0.006), at(monF, 0, yTop + 0.0005, z, -0.05), "#1d1b17");
    }

    // front bezel: rounded rect with a hole, bevelled
    const bs = 0.006;
    const bt = 0.007;
    const outer = roundedRectShape(MO.bezelW - 2 * bs, MO.bezelH - 2 * bs, 0.024);
    const holeW = MO.glassW + 2 * MO.holeMargin + 2 * bs;
    const holeH = MO.glassH + 2 * MO.holeMargin + 2 * bs;
    outer.holes.push(roundedRectShape(holeW, holeH, 0.024, 0, MO.glassY, THREE.Path));
    const depth = MO.bezelDepth - 2 * bt;
    const bezelGeo = new THREE.ExtrudeGeometry(outer, {
      depth, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelSegments: 3, curveSegments: 12,
    });
    bezelGeo.translate(0, 0, -(depth + bt));
    // vertex colour, world-ish uvs already (metres) from ExtrudeGeometry
    const bezel = new THREE.Mesh(track(bezelGeo), M.beige);
    {
      const c = new THREE.Color(C.monitor);
      const n = bezelGeo.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
      bezelGeo.setAttribute("color", new THREE.Float32BufferAttribute(arr, 3));
    }
    bezel.applyMatrix4(monF);
    bezel.castShadow = true;
    bezel.receiveShadow = true;
    bezel.name = "bezel";
    root.add(bezel);
    refs.bezel = bezel;

    // dark tube behind the glass (hides the inside)
    batch.add("black", new THREE.BoxGeometry(MO.glassW + 0.04, MO.glassH + 0.04, 0.01), at(monF, 0, MO.glassY, -MO.bezelDepth + 0.006), "#030303");

    // monitor power button + LED, bottom right
    const mbtn = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.022, 0.011, 0.01, 2, 0.003)),
      std({ color: C.greyKey, roughness: 0.5, emissive: "#000000" }),
    );
    mbtn.applyMatrix4(at(monF, MO.bezelW / 2 - 0.045, -MO.bezelH / 2 + 0.026, 0.002));
    mbtn.userData.restZ = mbtn.position.z;
    mbtn.castShadow = true;
    mbtn.name = "monitor-power-button";
    root.add(mbtn);
    refs.powerTargets.push(mbtn);
    const mled = makeLed("monitor", C.ledGreen, 0, 0, 0);
    mled.applyMatrix4(at(monF, MO.bezelW / 2 - 0.07, -MO.bezelH / 2 + 0.026, 0.001));
    refs.leds.power.push(mled);

    // brand badge
    const badge = new THREE.Mesh(track(new THREE.PlaneGeometry(0.075, 0.014)), track(new THREE.MeshStandardMaterial({ map: tex.monBadge, roughness: 0.35, metalness: 0.3 })));
    badge.applyMatrix4(at(monF, 0, -MO.bezelH / 2 + 0.027, 0.0008));
    root.add(badge);

    // sticky note on the bezel, bottom left, slightly curled
    const sg = track(new THREE.PlaneGeometry(0.046, 0.046, 6, 6));
    const sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const y = sp.getY(i);
      const lift = Math.max(0, -y - 0.006);
      sp.setZ(i, lift * lift * 9);
    }
    sg.computeVertexNormals();
    const sticky = new THREE.Mesh(sg, track(new THREE.MeshStandardMaterial({ map: tex.sticky, roughness: 0.85, side: THREE.DoubleSide })));
    sticky.applyMatrix4(at(monF, -MO.bezelW / 2 + 0.05, -MO.bezelH / 2 + 0.03, 0.0012, 0, 0, 0.09));
    sticky.castShadow = true;
    sticky.name = "sticky-note";
    root.add(sticky);
  }

  // ---- the glass ----------------------------------------------------------
  const glassGeo = track(new THREE.PlaneGeometry(MO.glassW, MO.glassH, 32, 24));
  {
    const p = glassGeo.attributes.position;
    const hw = MO.glassW / 2;
    const hh = MO.glassH / 2;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setZ(i, MO.bulge * (1 - (x * x) / (hw * hw)) * (1 - (y * y) / (hh * hh)));
    }
    glassGeo.computeVertexNormals();
    glassGeo.computeBoundingBox();
    glassGeo.computeBoundingSphere();
  }
  const screenMat = track(
    createScreenMaterial(uiTexture, cfg.screen, { glassW: MO.glassW, glassH: MO.glassH, reduced }),
  );
  const glass = new THREE.Mesh(glassGeo, screenMat);
  glass.applyMatrix4(at(monF, 0, MO.glassY, -MO.bulge - MO.glassRecess));
  glass.name = "glass";
  root.add(glass);
  refs.glass = glass;
  refs.screenMat = screenMat;
  refs.pickTargets.push(glass, refs.bezel, ...refs.powerTargets);

  const glassCenter = V(0, MO.glassY, -MO.glassRecess).applyMatrix4(monF); // front of the bulge
  refs.glassCenter = glassCenter;
  refs.glassSize = { w: MO.glassW, h: MO.glassH, bulge: MO.bulge };

  // =========================================================================
  // Keyboard
  // =========================================================================
  const KB = cfg.keyboard;
  const kbF = mat(KB.x, 0, KB.z, KB.tilt, KB.yaw, 0);
  {
    batch.add("beige", new RoundedBoxGeometry(KB.w, 0.026, KB.d, 3, 0.008), at(kbF, 0, 0.016, 0), C.keyboard);
    // a lip around the key well
    batch.add("beige", new RoundedBoxGeometry(KB.w - 0.012, 0.006, KB.d - 0.03, 2, 0.003), at(kbF, 0, 0.028, -0.006), C.keyboardWell);

    const U = 0.0186;
    const gap = 0.0024;
    const keys = []; // [xu, zu, wu, hu, grey]
    const row = (r, items) => {
      let x = 0;
      const zu = r === 0 ? 0 : r + 0.5;
      for (const it of items) {
        if (it.gap) {
          x += it.gap;
          continue;
        }
        const n = it.n || 1;
        for (let i = 0; i < n; i++) {
          keys.push([x, zu, it.w || 1, it.h || 1, !!it.g]);
          x += it.w || 1;
        }
      }
    };
    const L = (n = 1, w = 1) => ({ n, w });
    const G = (n = 1, w = 1, h = 1) => ({ n, w, h, g: true });
    const gap_ = (g) => ({ gap: g });
    row(0, [G(), gap_(1), G(4), gap_(0.5), G(4), gap_(0.5), G(4), gap_(0.25), G(3)]);
    row(1, [L(13), G(1, 2), gap_(0.25), G(3), gap_(0.25), G(4)]);
    row(2, [G(1, 1.5), L(12), L(1, 1.5), gap_(0.25), G(3), gap_(0.25), L(3), G(1, 1, 2)]);
    row(3, [G(1, 1.75), L(11), G(1, 2.25), gap_(3.5), L(3)]);
    row(4, [G(1, 2.25), L(10), G(1, 2.75), gap_(1.25), G(), gap_(1.25), L(3), G(1, 1, 2)]);
    row(5, [G(1, 1.5), gap_(1), G(1, 1.5), L(1, 7), G(1, 1.5), gap_(1), G(1, 1.5), gap_(0.25), G(3), gap_(0.25), L(1, 2), L()]);

    const capGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.22);
    const cp = capGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      if (cp.getY(i) > 0) {
        cp.setX(i, cp.getX(i) * 0.88);
        cp.setZ(i, cp.getZ(i) * 0.86 - 0.04);
      }
    }
    track(capGeo);
    const inst = new THREE.InstancedMesh(capGeo, M.keys, keys.length);
    inst.name = "keycaps";
    const totalW = 22.5 * U;
    const x0 = -totalW / 2;
    const z0 = -KB.d / 2 + 0.016;
    const m4 = new THREE.Matrix4();
    const light = new THREE.Color(C.lightKey);
    const grey = new THREE.Color(C.greyKey);
    keys.forEach(([xu, zu, wu, hu, g], i) => {
      const x = x0 + (xu + wu / 2) * U;
      const z = z0 + (zu + hu / 2) * U;
      m4.copy(kbF).multiply(mat(x, 0.036, z, 0, 0, 0, wu * U - gap, 0.011, hu * U - gap));
      inst.setMatrixAt(i, m4);
      inst.setColorAt(i, g ? grey : light);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    root.add(inst);
    refs.keycaps = inst;

    // lock LEDs above the numpad
    const kled = track(new THREE.BoxGeometry(0.004, 0.0015, 0.003));
    refs.leds.power.push(makeLed("numlock", C.ledGreen, 0, 0, 0, [0, 0, 0], kled));
    refs.leds.power[refs.leds.power.length - 1].applyMatrix4(at(kbF, x0 + 19.3 * U, 0.0315, z0 + 0.5 * U));
    const caps = makeLed("caps", C.ledGreen, 0, 0, 0, [0, 0, 0], kled);
    caps.applyMatrix4(at(kbF, x0 + 20.5 * U, 0.0315, z0 + 0.5 * U));
    const scroll = makeLed("scroll", C.ledGreen, 0, 0, 0, [0, 0, 0], kled);
    scroll.applyMatrix4(at(kbF, x0 + 21.7 * U, 0.0315, z0 + 0.5 * U));
  }

  // =========================================================================
  // Props
  // =========================================================================
  const P = cfg.props;

  // mouse pad + mouse
  {
    const [px, pz] = P.mousePad;
    batch.add("fabric", new RoundedBoxGeometry(0.23, 0.004, 0.19, 2, 0.012), mat(px, 0.002, pz, 0, -0.06, 0), C.mousePad);
    const [mx, mz] = P.mouse;
    const mg = new RoundedBoxGeometry(0.058, 0.034, 0.1, 4, 0.017);
    const p = mg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0) {
        const zn = (p.getZ(i) + 0.012) / 0.055;
        p.setY(i, y * Math.max(0.38, 1 - zn * zn));
      }
    }
    batch.add("beige", mg, mat(mx, 0.0215, mz, 0, 0.1, 0), C.mouse);
    // button split
    batch.add("black", new THREE.BoxGeometry(0.0012, 0.004, 0.03), mat(mx + 0.002, 0.0285, mz + 0.03, -0.25, 0.1, 0), "#3a352c");
    // cable to the back of the case
    const curve = new THREE.CatmullRomCurve3([
      V(mx - 0.004, 0.012, mz - 0.05),
      V(mx - 0.01, 0.006, mz - 0.1),
      V(mx - 0.04, 0.003, mz - 0.2),
      V(0.28, 0.003, -0.22),
      V(0.2, 0.01, K.z - K.d / 2 - 0.04),
      V(0.12, 0.05, K.z - K.d / 2 - 0.01),
    ]);
    batch.add("cable", new THREE.TubeGeometry(curve, 64, 0.0022, 6), new THREE.Matrix4(), C.cable);
  }

  // keyboard cable
  {
    const kb0 = V(0, 0.02, -KB.d / 2).applyMatrix4(kbF);
    const curve = new THREE.CatmullRomCurve3([
      kb0,
      V(kb0.x - 0.03, 0.004, kb0.z - 0.02),
      V(-0.24, 0.003, 0.08),
      V(-0.27, 0.003, -0.15),
      V(-0.2, 0.01, K.z - K.d / 2 - 0.04),
      V(-0.12, 0.04, K.z - K.d / 2 - 0.01),
    ]);
    batch.add("cable", new THREE.TubeGeometry(curve, 64, 0.0026, 6), new THREE.Matrix4(), C.cable);
  }

  // mug
  {
    const [x, z] = P.mug;
    const pts = [
      [0, 0], [0.034, 0], [0.039, 0.004], [0.04, 0.094], [0.0385, 0.097], [0.036, 0.095], [0.0345, 0.012], [0, 0.012],
    ].map(([a, b]) => new THREE.Vector2(a, b));
    batch.add("ceramic", new THREE.LatheGeometry(pts, 40), mat(x, 0, z), C.mug);
    batch.add("ceramic", new THREE.TorusGeometry(0.025, 0.0065, 10, 24, Math.PI), mat(x + 0.04, 0.05, z, 0, 0.6, -Math.PI / 2), C.mug);
    batch.add("ceramic", new THREE.CylinderGeometry(0.0345, 0.0345, 0.002, 32), mat(x, 0.075, z), C.coffee);
    batch.add("ceramic", new THREE.CylinderGeometry(0.0402, 0.0402, 0.016, 40, 1, true), mat(x, 0.07, z), C.mugBand);
  }

  // floppy stack
  {
    const [x, z] = P.floppies;
    const colors = ["#1c1c1e", "#284a86", "#2a2a2a", "#8a2c2c", "#d8d2c2"];
    colors.forEach((col, i) => {
      const y = 0.0017 + i * 0.0034;
      const f = mat(x + Math.sin(i * 2.3) * 0.006, y, z + Math.cos(i * 1.7) * 0.005, 0, 0.25 + Math.sin(i * 3.1) * 0.12, 0);
      batch.add("darkPlastic", new THREE.BoxGeometry(0.09, 0.0033, 0.094), f, col);
      batch.add("metal", new THREE.BoxGeometry(0.05, 0.0036, 0.03), at(f, 0.006, 0, -0.032), "#b8bcc2");
      batch.add("paper", new THREE.BoxGeometry(0.07, 0.0035, 0.044), at(f, 0, 0, 0.02), i === colors.length - 1 ? "#f4efe2" : "#ece6d6");
    });
  }

  // desk lamp
  const lamp = {};
  {
    const [bx, bz] = P.lamp;
    const p0 = V(bx, 0.022, bz);
    const p1 = V(bx - 0.04, 0.36, bz - 0.06);
    const p2 = V(bx + 0.12, 0.47, bz + 0.2);
    const target = V(...P.lampTarget);
    batch.add("lampMetal", new THREE.CylinderGeometry(0.068, 0.076, 0.022, 40), mat(bx, 0.011, bz), C.lampBody);
    const a1 = between(p0, p1);
    batch.add("lampMetal", new THREE.CylinderGeometry(0.0055, 0.0055, a1.len, 10), a1.matrix, C.lampArm);
    const a2 = between(p1, p2);
    batch.add("lampMetal", new THREE.CylinderGeometry(0.0055, 0.0055, a2.len, 10), a2.matrix, C.lampArm);
    // spring alongside the lower arm
    const a1b = between(p0.clone().add(V(0.012, 0.03, 0)), p1.clone().add(V(0.012, -0.03, 0)));
    batch.add("lampMetal", new THREE.CylinderGeometry(0.0035, 0.0035, a1b.len, 8), a1b.matrix, C.lampArm);
    for (const j of [p0, p1, p2]) batch.add("lampMetal", new THREE.SphereGeometry(0.012, 16, 12), mat(j.x, j.y, j.z), C.lampBody);

    const dir = target.clone().sub(p2).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir);
    const shadeLen = 0.12;
    const center = p2.clone().addScaledVector(dir, shadeLen / 2);
    const shadeM = new THREE.Matrix4().compose(center, q, V(1, 1, 1));
    batch.add("lampMetal", new THREE.CylinderGeometry(0.026, 0.074, shadeLen, 40, 1, true), shadeM, C.lampBody);
    batch.add("lampMetal", new THREE.CylinderGeometry(0.026, 0.026, 0.002, 24), shadeM.clone().multiply(mat(0, shadeLen / 2, 0)), C.lampBody);
    const inner = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0255, 0.0735, shadeLen - 0.002, 40, 1, true)), shadeInner);
    inner.applyMatrix4(shadeM);
    inner.name = "lamp-shade-inner";
    root.add(inner);
    const bulbPos = p2.clone().addScaledVector(dir, 0.05);
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.019, 20, 14)), track(new THREE.MeshBasicMaterial({ color: hdr(C.lamp, cfg.lights.bulbGlow) })));
    bulb.position.copy(bulbPos);
    bulb.name = "lamp-bulb";
    root.add(bulb);
    lamp.bulbPos = bulbPos;
    lamp.target = target;
    lamp.head = p2;
  }

  // ---- contact shadows ------------------------------------------------------
  {
    const shadowMat = (t, o) => track(new THREE.MeshBasicMaterial({
      map: t, transparent: true, depthWrite: false, opacity: o, color: 0x000000,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }));
    const add = (kind, w, d, x, y, z, ry = 0, o = 0.8) => {
      const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), shadowMat(kind === "round" ? tex.shadowRound : tex.shadowRect, o));
      m.rotation.set(-Math.PI / 2, 0, ry);
      m.position.set(x, y, z);
      m.renderOrder = 1;
      m.name = "contact-shadow";
      root.add(m);
    };
    add("rect", K.w * 1.45, K.d * 1.45, 0, 0.0008, K.z, 0, 0.9);
    add("round", 0.3, 0.3, 0, K.h + 0.0008, MO.z - 0.17, 0, 0.55);
    add("rect", KB.w * 1.35, KB.d * 1.7, KB.x, 0.0008, KB.z, -KB.yaw, 0.7);
    add("round", 0.09, 0.14, P.mouse[0], 0.0048, P.mouse[1], -0.1, 0.75);
    add("rect", 0.29, 0.25, P.mousePad[0], 0.0006, P.mousePad[1], 0.06, 0.35);
    add("round", 0.13, 0.13, P.mug[0], 0.0008, P.mug[1], 0, 0.8);
    add("rect", 0.15, 0.15, P.floppies[0], 0.0008, P.floppies[1], -0.25, 0.6);
    add("round", 0.21, 0.21, P.lamp[0], 0.0008, P.lamp[1], 0, 0.8);
  }

  // ---- merge static parts ---------------------------------------------------
  for (const mesh of batch.build(M, { noShadow: ["fabric"] })) {
    root.add(mesh); // note: the wall casts shadows, which gates the window light to the opening
  }

  // =========================================================================
  // Lights
  // =========================================================================
  const Lc = cfg.lights;
  const hemi = new THREE.HemisphereLight(C.hemiSky, C.hemiGround, Lc.hemi);
  root.add(hemi);

  const lampSpot = new THREE.SpotLight(C.lamp, Lc.lamp, 3, Lc.lampAngle, Lc.lampPenumbra, 2);
  lampSpot.position.copy(lamp.bulbPos);
  lampSpot.target.position.copy(lamp.target);
  lampSpot.castShadow = true;
  lampSpot.shadow.mapSize.set(mobile ? cfg.perf.shadowMobile : cfg.perf.shadowDesktop, mobile ? cfg.perf.shadowMobile : cfg.perf.shadowDesktop);
  lampSpot.shadow.camera.near = 0.03;
  lampSpot.shadow.camera.far = 2;
  lampSpot.shadow.bias = -0.0004;
  lampSpot.shadow.normalBias = 0.01;
  lampSpot.name = "lamp-light";
  root.add(lampSpot, lampSpot.target);

  const winSpot = new THREE.SpotLight(C.window, mobile ? Lc.window * 0.6 : Lc.window, 6, Lc.windowAngle, Lc.windowPenumbra, 2);
  winSpot.position.set(...Lc.windowPos);
  winSpot.target.position.set(...Lc.windowTarget);
  winSpot.castShadow = !mobile;
  if (!mobile) {
    winSpot.shadow.mapSize.set(cfg.perf.shadowDesktop, cfg.perf.shadowDesktop);
    winSpot.shadow.camera.near = 0.5;
    winSpot.shadow.camera.far = 4;
    winSpot.shadow.bias = -0.0005;
    winSpot.shadow.normalBias = 0.01;
  }
  winSpot.name = "window-light";
  root.add(winSpot, winSpot.target);

  // the screen as an area light (colour/intensity driven by scene.js)
  const screenLight = new THREE.RectAreaLight(0xffffff, 0, MO.glassW, MO.glassH);
  screenLight.position.copy(glassCenter).add(V(0, 0, 0.004));
  screenLight.lookAt(glassCenter.clone().add(V(0, 0, 1)));
  screenLight.name = "screen-light";
  root.add(screenLight);

  // mobile: cheap additive halo instead of bloom
  let halo = null;
  if (mobile) {
    const fx = 0.58;
    const fy = 0.58;
    const haloTex = track(TX.haloTexture(fx, fy));
    halo = new THREE.Mesh(
      track(new THREE.PlaneGeometry(MO.glassW / fx, MO.glassH / fy)),
      track(new THREE.MeshBasicMaterial({
        map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, color: 0xffffff,
      })),
    );
    halo.position.copy(glassCenter).add(V(0, 0, 0.014));
    halo.renderOrder = 2;
    halo.name = "screen-halo";
    root.add(halo);
  }

  refs.lights = { hemi, lampSpot, winSpot, screenLight };
  refs.halo = halo;
  refs.lamp = lamp;

  // glass reflection uniforms: warm rim from the lamp side
  screenMat.uniforms.uRimDir.value.copy(lamp.head).sub(glassCenter).normalize();

  root.updateMatrixWorld(true);

  function dispose() {
    for (const d of disposables) d.dispose?.();
    root.traverse((o) => {
      if (o.isMesh && o.name.startsWith("static:")) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    disposables.clear();
  }

  return { root, refs, dispose };
}
