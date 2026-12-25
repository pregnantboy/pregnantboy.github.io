// Interactive desk props: floppies, lamp, degauss, keyboard, mouse, mug,
// blinds. Pure three.js state + per-frame update, no renderer and no DOM, so
// it runs in Node tests. scene.js owns picking and calls in here.

import * as THREE from "three";
import { LORE } from "../lore.js";
import { easeInOutCubic } from "./camera.js";

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);

function bezier(out, a, b, c, d, t) {
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  return out.set(
    a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3,
    a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3,
    a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3,
  );
}

/** Pile pose of a floppy at `level` (0 = bottom) for a pile of `count` levels. */
export function pilePose(cfg, level, outPos, outQuat) {
  const F = cfg.floppy;
  const [fx, fz] = cfg.props.floppies;
  const top = F.disks.length - 1;
  const below = top - level;
  // the centre of the pile is the config point; lower disks shift towards the viewer
  outPos.set(fx + below * F.fan[0] - F.fan[0], 0.0017 + level * 0.0034, fz + below * F.fan[1] - F.fan[1]);
  outQuat.setFromAxisAngle(Y, F.yaw[level % F.yaw.length]);
  return outPos;
}

/** Points of the flight from the pile pose S to the drive mouth A (control points included). */
export function flightPath(cfg, S, A, out = [V(), V(), V(), V()]) {
  const { c1, c2 } = cfg.floppy;
  out[0].copy(S);
  out[1].copy(S).add(V(c1[0], c1[1], c1[2]));
  out[2].copy(A).add(V(c2[0], c2[1], c2[2]));
  out[3].copy(A);
  return out;
}

/**
 * @param {object} cfg CONFIG
 * @param {object} refs world refs
 * @param {{ reduced?: boolean, call(name: string, ...args: any[]): void, scene?: THREE.Scene }} opts
 */
export function createProps(cfg, refs, { reduced = false, call = () => {}, scene = null } = {}) {
  const F = cfg.floppy;
  const H = cfg.hover;
  const hoverColor = new THREE.Color(H.emissive);
  const labels = { lamp: "Lamp", degauss: "Degauss", mug: "Mug", blinds: "Blinds" };
  for (const d of refs.floppies) labels[`floppy:${d.id}`] = d.label;
  labels["portrait:dorr"] = LORE.founder + ", " + LORE.founderTitle;
  labels["portrait:milchick"] = LORE.manager + ". Portrait pending.";

  let shadowsDirty = false;
  let power = false;

  // ---- hover highlight ------------------------------------------------------
  const glowMats = {
    lamp: [refs.lamp.metal],
    degauss: [refs.degauss.material],
    mug: [refs.mug.material],
    blinds: [refs.blinds.mesh.material],
  };
  for (const d of refs.floppies) glowMats[`floppy:${d.id}`] = [d.mesh.material];
  for (const p of refs.portraits || []) glowMats[p.id] = [p.mesh.material];
  const glow = Object.fromEntries(Object.keys(glowMats).map((k) => [k, 0]));
  for (const mats of Object.values(glowMats)) for (const m of mats) m.emissive.copy(hoverColor);
  let hovered = null;
  let held = null;

  // ---- floppies ---------------------------------------------------------------
  const slot = refs.floppySlot;
  const IN = V(slot.x, slot.y, slot.front - 0.047 - 0.0025);
  const MOUTH = V(slot.x, slot.y, slot.front + 0.055);
  const OUT = V(slot.x, slot.y, slot.front - 0.047 + 0.028); // popped out by the eject spring
  const qInsert = new THREE.Quaternion();
  const disks = refs.floppies.map((d, i) => {
    const pos = V();
    const quat = new THREE.Quaternion();
    pilePose(cfg, i, pos, quat);
    d.mesh.position.copy(pos);
    d.mesh.quaternion.copy(quat);
    return {
      ...d,
      state: "pile",
      level: i,
      t: 0,
      inT: 0,
      from: V(),
      fromQ: new THREE.Quaternion(),
      hoverOff: 0,
    };
  });
  let readT = 0;
  let ledExternal = false;
  let pendingFloppy = null; // disk whose hook fires when its slide ends
  const tmpP = V();
  const tmpQ = new THREE.Quaternion();
  const bankQ = new THREE.Quaternion();
  const path = [V(), V(), V(), V()];

  function relevel() {
    const inPile = disks.filter((d) => d.state === "pile" || d.state === "back").sort((a, b) => a.level - b.level);
    inPile.forEach((d, i) => (d.level = i));
  }

  const busy = () => disks.some((d) => d.state === "fly" || d.state === "slide");

  function eject(d) {
    d.state = "out";
    d.t = 0;
    d.mesh.visible = true;
    d.mesh.position.copy(IN);
    d.mesh.quaternion.copy(qInsert);
    call("sfx", "click2");
  }

  function insert(d) {
    let delay = 0;
    const inside = disks.find((x) => x.state === "in");
    if (inside) {
      eject(inside);
      delay = F.ejectDur * 0.9;
    }
    d.state = "fly";
    d.t = -delay;
    d.from.copy(d.mesh.position);
    d.fromQ.copy(d.mesh.quaternion);
    d.level = 99;
    relevel();
  }

  function updateFloppies(dt) {
    let moving = false;
    for (const d of disks) {
      const m = d.mesh;
      if (d.state === "pile") {
        pilePose(cfg, d.level, tmpP, tmpQ);
        const ho = (hovered === `floppy:${d.id}` ? 1 : 0);
        d.hoverOff += (ho - d.hoverOff) * (1 - Math.exp(-dt * 16));
        tmpP.z += d.hoverOff * 0.008;
        const s = 1 - Math.exp(-dt * 12);
        if (m.position.distanceToSquared(tmpP) > 1e-9 || 1 - Math.abs(m.quaternion.dot(tmpQ)) > 1e-7) {
          m.position.lerp(tmpP, s);
          m.quaternion.slerp(tmpQ, s);
          moving = true;
        }
        continue;
      }
      d.t += dt;
      moving = true;
      if (d.state === "fly") {
        if (d.t < 0) continue;
        const p = clamp01(d.t / (reduced ? F.flyDur * 0.6 : F.flyDur));
        const e = easeInOutCubic(p);
        flightPath(cfg, d.from, MOUTH, path);
        bezier(m.position, path[0], path[1], path[2], path[3], e);
        m.quaternion.slerpQuaternions(d.fromQ, qInsert, easeInOutCubic(clamp01(p * 1.15)));
        if (!reduced) {
          bankQ.setFromAxisAngle(V(0, 0, 1), Math.sin(Math.PI * e) * 0.35);
          m.quaternion.premultiply(bankQ);
        }
        if (p >= 1) {
          d.state = "slide";
          d.t = 0;
          m.quaternion.copy(qInsert);
          call("sfx", "floppyIn");
        }
      } else if (d.state === "slide") {
        const p = clamp01(d.t / F.slideDur);
        m.position.lerpVectors(MOUTH, IN, easeOut(p));
        if (p >= 1) {
          d.state = "in";
          d.inT = 0;
          m.visible = false;
          readT = F.readDur;
          pendingFloppy = d.id;
        }
      } else if (d.state === "in") {
        moving = false;
        d.inT += dt;
        if (d.inT >= F.ejectAfter && !busy()) eject(d);
      } else if (d.state === "out") {
        const p = clamp01(d.t / F.ejectDur);
        m.position.lerpVectors(IN, OUT, easeOut(p));
        if (p >= 1) {
          d.state = "pull";
          d.t = 0;
        }
      } else if (d.state === "pull") {
        // drawn straight out of the slot before it turns
        const p = clamp01(d.t / 0.12);
        m.position.lerpVectors(OUT, MOUTH, easeInOutCubic(p));
        if (p >= 1) {
          d.state = "back";
          d.t = 0;
          d.from.copy(MOUTH);
          d.fromQ.copy(qInsert);
          d.level = 99;
          relevel();
        }
      } else if (d.state === "back") {
        const p = clamp01(d.t / (reduced ? F.returnDur * 0.6 : F.returnDur));
        const e = easeInOutCubic(p);
        pilePose(cfg, d.level, tmpP, tmpQ);
        // same arc as the way in, travelled backwards
        flightPath(cfg, tmpP, d.from, path);
        bezier(m.position, path[3], path[2], path[1], path[0], e);
        m.quaternion.slerpQuaternions(d.fromQ, tmpQ, e);
        if (!reduced) {
          bankQ.setFromAxisAngle(V(0, 0, 1), -Math.sin(Math.PI * e) * 0.25);
          m.quaternion.premultiply(bankQ);
        }
        if (p >= 1) d.state = "pile";
      }
    }
    if (pendingFloppy) {
      const id = pendingFloppy;
      pendingFloppy = null;
      call("floppy", id);
    }
    if (readT > 0) readT -= dt;
    return moving;
  }

  // ---- lamp -------------------------------------------------------------------
  const LT = cfg.lampToggle;
  const lampBase = {
    spot: refs.lights.lampSpot.intensity,
    hemi: refs.lights.hemi.intensity,
    bulb: refs.lamp.bulb.material.color.clone(),
    inner: refs.lamp.inner.material.emissiveIntensity,
    rim: refs.screenMat.uniforms.uRimColor.value.clone(),
    env: scene ? scene.environmentIntensity : 0,
  };
  let lampOn = true;
  let lampLevel = 1;
  let lampSettled = true;
  function applyLamp() {
    const L = lampLevel;
    refs.lights.lampSpot.intensity = lampBase.spot * L;
    refs.lights.hemi.intensity = lampBase.hemi * (LT.offHemi + (1 - LT.offHemi) * L);
    refs.lamp.bulb.material.color.copy(lampBase.bulb).multiplyScalar(0.015 + 0.985 * L);
    refs.lamp.inner.material.emissiveIntensity = lampBase.inner * L;
    refs.screenMat.uniforms.uRimColor.value.copy(lampBase.rim).multiplyScalar(0.1 + 0.9 * L);
    if (scene) scene.environmentIntensity = lampBase.env * (LT.offEnv + (1 - LT.offEnv) * L);
  }
  function updateLamp(dt) {
    const target = lampOn ? 1 : 0;
    if (lampLevel === target) {
      if (!lampSettled) {
        lampSettled = true;
        return true; // one shadow refresh once it settles
      }
      return false;
    }
    const rate = 1 / (lampOn ? LT.onTime : LT.offTime);
    lampLevel = lampOn ? Math.min(1, lampLevel + dt * rate) : Math.max(0, lampLevel - dt * rate);
    applyLamp();
    return false;
  }

  // ---- degauss ----------------------------------------------------------------
  const DG = cfg.degauss;
  let degT = 99;
  let degaussLevel = 0;
  function updateDegauss(dt) {
    degT += dt;
    const p = degT / DG.dur;
    if (p >= 1) degaussLevel = 0;
    else {
      const env = Math.pow(1 - p, 1.6);
      degaussLevel = reduced ? env * 0.5 : env * (0.78 + 0.22 * Math.sin(degT * 34));
    }
    const b = refs.degauss;
    const target = held === "degauss" ? 1 : 0;
    b.userData.press = (b.userData.press || 0) + (target - (b.userData.press || 0)) * (target ? 1 : 1 - Math.exp(-dt * 10));
    b.position.z = b.userData.restZ - 0.0025 * b.userData.press;
  }

  // ---- keyboard -----------------------------------------------------------------
  const KB = refs.keyboard;
  const nKeys = KB.base.length / 16;
  const keyVal = new Float32Array(nKeys);
  const keyTarget = new Uint8Array(nKeys);
  const keyAuto = new Float32Array(nKeys); // auto-release timers (s), 0 = none
  const keyOff = KB.down.clone().multiplyScalar(0.002);
  let keysDirty = false;
  const hashCode = (s) => {
    let h = 7;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  };
  function keyIndex(code) {
    if (code && KB.index.has(code)) return { i: KB.index.get(code), auto: 0 };
    const L = KB.letters;
    if (code) return { i: L[hashCode(code) % L.length], auto: 0.12 };
    return { i: L[Math.floor(Math.random() * L.length)], auto: 0.12 };
  }
  function keyPress(code, down) {
    const { i, auto } = keyIndex(String(code || ""));
    if (down) {
      keyTarget[i] = 1;
      keyAuto[i] = auto || 4; // fail-safe release if the keyup never comes
      keyVal[i] = Math.max(keyVal[i], 0.6); // land most of the way on the press frame
      keysDirty = true;
    } else if (!auto) {
      keyTarget[i] = 0;
      keyAuto[i] = 0;
    }
  }
  function updateKeys(dt) {
    let changed = keysDirty;
    keysDirty = false;
    const arr = KB.mesh.instanceMatrix.array;
    for (let i = 0; i < nKeys; i++) {
      if (keyAuto[i] > 0) {
        keyAuto[i] -= dt;
        if (keyAuto[i] <= 0) {
          keyAuto[i] = 0;
          keyTarget[i] = 0;
        }
      }
      const t = keyTarget[i];
      const v = keyVal[i];
      if (v === t && !changed) continue;
      const nv = t ? Math.min(1, v + dt * 40) : Math.max(0, v - dt * 22);
      if (nv === v && !changed) continue;
      keyVal[i] = nv;
      const o = i * 16;
      arr[o + 12] = KB.base[o + 12] + keyOff.x * nv;
      arr[o + 13] = KB.base[o + 13] + keyOff.y * nv;
      arr[o + 14] = KB.base[o + 14] + keyOff.z * nv;
      changed = true;
    }
    if (changed) KB.mesh.instanceMatrix.needsUpdate = true;
  }

  // ---- desk mouse -----------------------------------------------------------------
  const MF = cfg.mouseFollow;
  const MS = refs.mouse;
  const mouseGoal = MS.rest.clone();
  let mouseDip = 0;
  let mouseIdle = true;
  function setCursor(x, y) {
    const nx = THREE.MathUtils.clamp((x / cfg.screen.canvasW) * 2 - 1, -1, 1);
    const ny = THREE.MathUtils.clamp((y / cfg.screen.canvasH) * 2 - 1, -1, 1);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
    mouseGoal.set(MS.rest.x + nx * MF.range[0], 0, MS.rest.z + ny * MF.range[1]);
    mouseIdle = false;
  }
  function updateMouse(dt) {
    if (mouseIdle && mouseDip === 0) return false;
    const m = MS.mesh;
    const s = 1 - Math.exp(-dt * MF.speed);
    const dx = mouseGoal.x - m.position.x;
    const dz = mouseGoal.z - m.position.z;
    m.position.x += dx * s;
    m.position.z += dz * s;
    mouseDip = Math.max(0, mouseDip - dt * 9);
    m.position.y = -MF.dip * Math.sin(Math.PI * Math.min(1, mouseDip));
    const moved = Math.abs(dx) + Math.abs(dz) > 2e-5;
    MS.shadow.position.x = m.position.x;
    MS.shadow.position.z = m.position.z;
    if (!moved && mouseDip === 0) {
      mouseIdle = true;
      return true; // one shadow refresh once it rests (the contact shadow follows meanwhile)
    }
    if (moved) MS.updateTail(m.position.x, m.position.y, m.position.z, 0);
    return false;
  }

  // ---- mug: wobble and steam ----------------------------------------------------------
  const MG = cfg.mug;
  const mug = refs.mug;
  const steam = refs.steam;
  let mugT = 99;
  let mugAxis = V(1, 0, 0);
  const mugMat = new THREE.Matrix4();
  const mtA = new THREE.Matrix4();
  const mtB = new THREE.Matrix4();
  const mugEnd = Math.max(MG.wobbleDur, MG.steamDur * 1.15) + 0.1; // last puff gone
  const puffs = Array.from({ length: MG.puffs }, () => ({ t0: 0, x: 0, z: 0, ph: 0 }));
  function poke() {
    mugT = 0;
    const a = Math.random() * Math.PI * 2;
    mugAxis = V(Math.cos(a), 0, Math.sin(a));
    puffs.forEach((p, i) => {
      p.t0 = i * (MG.steamDur * 0.5) / MG.puffs + Math.random() * 0.05;
      p.x = (Math.random() - 0.5) * 0.03;
      p.z = (Math.random() - 0.5) * 0.03;
      p.ph = Math.random() * 6.28;
    });
    steam.visible = true;
    call("sfx", "click2");
  }
  function updateMug(dt) {
    if (mugT > mugEnd) return false;
    mugT += dt;
    // rock on the rim of the base: the pivot is the edge it tips towards
    const amp = reduced ? 0 : MG.wobble;
    const th = mugT < MG.wobbleDur ? amp * Math.exp(-mugT * 3.2) * Math.sin(mugT * 17) : 0;
    const dir = V().crossVectors(Y, mugAxis); // tip direction (perpendicular to the axis)
    const pivot = mug.base.clone().addScaledVector(dir, -Math.sign(th) * mug.radius);
    mtA.makeTranslation(pivot.x, pivot.y, pivot.z);
    mtB.makeRotationAxis(mugAxis, th);
    mugMat.copy(mtA).multiply(mtB).multiply(mtA.makeTranslation(-pivot.x, -pivot.y, -pivot.z));
    mug.mesh.matrix.copy(mugMat);
    mug.mesh.matrixWorldNeedsUpdate = true;
    // steam puffs
    const pos = steam.geometry.attributes.position;
    const col = steam.geometry.attributes.color;
    let any = false;
    puffs.forEach((p, i) => {
      const t = (mugT - p.t0) / (MG.steamDur * 0.6);
      if (t < 0 || t > 1) {
        col.setW(i, 0);
        return;
      }
      any = true;
      const rise = easeOut(t) * 0.13;
      pos.setXYZ(
        i,
        mug.base.x + p.x + Math.sin(p.ph + t * 5) * 0.012 * t,
        mug.top + 0.01 + rise,
        mug.base.z + p.z + Math.cos(p.ph + t * 4) * 0.008 * t,
      );
      col.setW(i, Math.sin(Math.PI * t) * 0.32);
    });
    pos.needsUpdate = true;
    col.needsUpdate = true;
    if (!any && mugT > MG.steamDur * 0.5) steam.visible = false;
    return mugT < MG.wobbleDur + 0.05;
  }

  // ---- blinds ---------------------------------------------------------------------
  const BT = cfg.blindsToggle;
  const B = refs.blinds;
  const openTilt = cfg.room.blindTilt;
  const nSlats = B.y.length;
  const slatTilt = new Float32Array(nSlats).fill(openTilt);
  const slatFrom = new Float32Array(nSlats).fill(openTilt);
  let blindsClosed = false;
  let blindsT = 99;
  const winBase = refs.lights.winSpot.intensity;
  const sq = new THREE.Quaternion();
  const sm = new THREE.Matrix4();
  const sv = V();
  const one = V(1, 1, 1);
  const X = V(1, 0, 0);
  function toggleBlinds() {
    blindsClosed = !blindsClosed;
    blindsT = 0;
    slatFrom.set(slatTilt);
    call("sfx", "drawer");
  }
  function updateBlinds(dt) {
    const total = BT.dur + BT.stagger * nSlats;
    if (blindsT > total + 0.05) return false;
    blindsT += dt;
    const to = blindsClosed ? BT.closedTilt : openTilt;
    let mean = 0;
    for (let i = 0; i < nSlats; i++) {
      const p = clamp01((blindsT - i * BT.stagger) / (reduced ? BT.dur * 0.5 : BT.dur));
      slatTilt[i] = slatFrom[i] + (to - slatFrom[i]) * easeInOutCubic(p);
      B.mesh.setMatrixAt(i, sm.compose(sv.set(B.x, B.y[i], B.z), sq.setFromAxisAngle(X, slatTilt[i]), one));
      mean += slatTilt[i];
    }
    B.mesh.instanceMatrix.needsUpdate = true;
    mean /= nSlats;
    const closed = clamp01((mean - openTilt) / (BT.closedTilt - openTilt));
    refs.lights.winSpot.intensity = winBase * (1 - closed * (1 - BT.closedLight));
    return true;
  }

  // ---- public ---------------------------------------------------------------------------
  const api = {
    labels,
    /** Prop id of a picked object, or null when it isn't interactive right now. */
    idOf(obj) {
      const id = obj?.userData?.prop;
      if (!id) return null;
      if (id.startsWith("floppy:")) {
        const d = disks.find((x) => `floppy:${x.id}` === id);
        if (!d || d.state !== "pile" || busy()) return null;
      }
      return id;
    },
    hover(id) {
      hovered = id;
    },
    hold(id) {
      held = id;
    },
    activate(id) {
      if (!id) return;
      if (id.startsWith("floppy:")) {
        const d = disks.find((x) => `floppy:${x.id}` === id);
        if (d && d.state === "pile" && !busy()) insert(d);
      } else if (id === "lamp") {
        lampOn = !lampOn;
        lampSettled = false;
        call("sfx", "lamp");
      } else if (id === "degauss") {
        api.degauss();
        call("sfx", "degauss");
      } else if (id === "mug") {
        poke();
      } else if (id === "blinds") {
        toggleBlinds();
      }
    },
    degauss() {
      if (degT < 0.3) return;
      degT = 0;
    },
    keyPress,
    setCursor,
    mouseClick() {
      mouseDip = 1;
      mouseIdle = false;
    },
    setPower(on) {
      power = !!on;
    },
    setFloppyLed(on) {
      ledExternal = !!on;
    },
    get degaussLevel() {
      return degaussLevel;
    },
    get lampOn() {
      return lampOn;
    },
    get blindsClosed() {
      return blindsClosed;
    },
    /** True while the drive is reading (the scene flickers the HDD LED too). */
    get reading() {
      return readT > 0;
    },
    get disks() {
      return disks.map((d) => ({ id: d.id, state: d.state, level: d.level }));
    },
    /** Per frame. Returns true when a shadow caster moved (scene refreshes shadow maps). */
    update(dt) {
      const s = 1 - Math.exp(-dt * 14);
      for (const k of Object.keys(glow)) {
        const target = hovered === k ? 1 : 0;
        if (glow[k] === target) continue;
        glow[k] += (target - glow[k]) * s;
        if (Math.abs(glow[k] - target) < 1e-3) glow[k] = target;
        for (const m of glowMats[k]) m.emissiveIntensity = glow[k] * H.level;
      }
      shadowsDirty = false;
      if (updateFloppies(dt)) shadowsDirty = true;
      if (updateLamp(dt)) shadowsDirty = true;
      updateDegauss(dt);
      updateKeys(dt);
      if (updateMouse(dt)) shadowsDirty = true;
      if (updateMug(dt)) shadowsDirty = true;
      if (updateBlinds(dt)) shadowsDirty = true;
      const L = cfg.leds;
      const lit = power && (readT > 0 ? Math.random() > 0.35 : ledExternal);
      for (const led of refs.leds.floppy) led.material.color.copy(led.userData.color).multiplyScalar(lit ? L.onLevel : L.offLevel);
      return shadowsDirty;
    },
  };
  // the degauss emissive is shared with the press visual; lamp metal etc start dark
  for (const mats of Object.values(glowMats)) for (const m of mats) m.emissiveIntensity = 0;
  return api;
}
