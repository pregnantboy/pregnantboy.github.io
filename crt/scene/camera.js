// Camera framing maths (pure, testable in Node).

import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();

function tans(fov, aspect) {
  const vt = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  return { vt, ht: vt * aspect };
}

/**
 * Desk view: cinematic 3/4 view fitted so frameW x frameH metres around the
 * target fill the viewport, plus idle drift and pointer parallax.
 * @param {object} cfg CONFIG
 * @param {{ aspect:number, elapsed:number, par:{x:number,y:number}, reduced:boolean }} s
 */
export function deskPose(cfg, s, outPos, outTarget) {
  const D = cfg.desk;
  const { vt, ht } = tans(cfg.camera.fov, s.aspect);
  const fw = s.aspect < cfg.seat.portraitAspect ? D.portraitFrameW : D.frameW;
  const dist = Math.max(D.frameH / 2 / vt, fw / 2 / ht);
  const dir = _dir.set(...D.dir).normalize();
  outTarget.set(...D.target);
  outPos.copy(outTarget).addScaledVector(dir, dist);
  if (!s.reduced) {
    const t = s.elapsed;
    outPos.x += Math.sin(t * 0.11) * D.drift;
    outPos.y += Math.sin(t * 0.083 + 1.3) * D.drift * 0.5;
    outPos.z += Math.sin(t * 0.07 + 0.4) * D.drift * 0.6;
    outTarget.x += Math.sin(t * 0.05) * D.drift * 0.25;
  }
  _right.crossVectors(UP, dir).normalize(); // camera right
  outPos.addScaledVector(_right, s.par.x * D.parallax[0]).addScaledVector(UP, s.par.y * D.parallax[1]);
}

/**
 * Seated view straight in front of the glass. Landscape: the glass fills at
 * most fillH of the height and fillW of the width. Portrait: the glass is
 * portraitFillW of the width and the view is lowered (camera and target
 * together, so the glass stays square-on) so the keyboard peeks in below.
 * Distances are measured to the plane of the glass edges (the bulge base),
 * so the fill fractions are exact at the edges.
 * @param {{ aspect:number, par:{x:number,y:number}, glassCenter:THREE.Vector3, glassSize:{w:number,h:number,bulge:number} }} s
 */
export function seatPose(cfg, s, outPos, outTarget) {
  const S = cfg.seat;
  const { vt, ht } = tans(cfg.camera.fov, s.aspect);
  const gc = s.glassCenter;
  const { w: gw, h: gh } = s.glassSize;
  let d;
  let lift = 0;
  if (s.aspect < S.portraitAspect) {
    d = gw / S.portraitFillW / 2 / ht;
    const visH = 2 * d * vt;
    lift = Math.max(0, (visH - gh) / 2 - gw * 0.04) * S.portraitLift;
  } else {
    d = Math.max(gh / S.fillH / 2 / vt, gw / S.fillW / 2 / ht);
  }
  outTarget.set(gc.x, gc.y - lift, gc.z);
  outPos.set(gc.x, gc.y - lift, gc.z - (s.glassSize.bulge || 0) + d);
  const k = d * Math.tan(THREE.MathUtils.degToRad(S.parallaxDeg));
  outPos.x += s.par.x * k;
  outPos.y += s.par.y * k * 0.6;
}

export const easeInOutCubic = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
