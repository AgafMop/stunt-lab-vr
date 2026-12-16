// Over the cliff with the student in the driver's seat (the user, 2026-12-16: "I want to see myself crash, really fall
// with the car" — this replaces the cut to the tower and the parachute):
//   1. from the seat: the car leaves the road, the nose goes down, the canyon floor comes up, the hit → dark at once;
//   2. from outside, standing in the canyon near the spot: the last second again in slow motion, the crash, the wreck.
// Comfort: in the headset the student's head stays level (yaw only, like every ride here). The cabin pitches around the
// eye, at most FALL.maxPitch, with the vignette on; nothing shakes the view. The change of place is in the dark.
import * as THREE from 'three';
import { STRIP } from '../world/layout.js';
import { heightAt } from '../world/terrainFn.js';
import { createFall, crashView } from '../game/cliffFall.js';
import { createVignette } from '../fx/vignette.js';
import { createBurst } from '../fx/burst.js';
import { crashSound } from './crashTest.js';

const UP = new THREE.Vector3(0, 1, 0);
const SLOW = 0.4, REPLAY = 1.3, WATCH = 3.2;          // the outside shot: speed, seconds before the hit, seconds after it

/** car: at the lip, level, heading +x, the student following its 'seat'. front: the front axle ahead of its origin.
 *  Ends in the dark, with the view still at the wreck: the caller takes the student back to the tower. */
export async function cliffCrash(ctx, scope, { car, speed, front, sound = null, k = 1 }) {
  const { engine, loco, lab } = ctx, xr = engine.isXR();
  const ground = x => heightAt(x, STRIP.z);
  const x0 = car.position.x, yaw = car.rotation.y;
  car.rotation.order = 'YXZ';                                     // heading first, then the nose about the car's own axle
  const seatL = car.getObjectByName('seat').position.clone(), R = new THREE.Quaternion(), P = new THREE.Vector3();
  /** The car at fall state s, pitched about the driver's eye: the eye itself only travels, it never swings. */
  const pose = s => {
    const eye = P.copy(seatL).applyAxisAngle(UP, yaw); eye.x += x0 + (s.x - x0 - front); eye.y += s.y; eye.z += STRIP.z;
    car.rotation.set(s.pitch, yaw, 0); R.setFromEuler(car.rotation);
    car.position.copy(eye).sub(seatL.clone().applyQuaternion(R));
  };
  const frames = fn => scope.guard(new Promise(res => {           // fn(sim seconds) → true when done
    const off = engine.onFrame(dt => { if (fn(Math.min(dt, 0.1) * k)) { off(); res(); } });
    scope.add(off);
  }));

  // ---- 1. in the driver's seat ----
  const fall = createFall({ x: x0 + front, speed, groundAt: ground }), s = fall.state, path = [{ ...s }];
  const vig = createVignette(engine); scope.add(() => vig.dispose()); if (xr) vig.set(0.45);
  ctx.audio.sfx('wind', 1); scope.add(() => ctx.audio.sfx('wind', 0));
  ctx.task?.clear();
  ctx.fallState = s;                                              // the tests read the live fall
  await frames(dt => {
    for (let left = dt; left > 1e-6 && !s.hit; left -= 1 / 120) { fall.step(Math.min(left, 1 / 120)); path.push({ ...s }); }
    pose(s);
    if (!xr) loco.setPitch(-0.05 - s.pitch * 0.75);                // a screen has no head to turn: look down with the nose
    sound?.update({ speed: s.vx, surface: 'dry', latG: 0, sliding: 0 }, { throttle: 0, brake: 0 }, dt);
    loco.applyFollow();
    return s.hit;
  });
  crashSound(ctx.audio); ctx.audio.sfx('blast'); ctx.audio.sfx('wind', 0); sound?.stop();
  for (const p of ctx.input.pointers) try { p.source?.gamepad?.hapticActuators?.[0]?.pulse(1, 250); } catch { /* no haptics */ }
  await engine.fade(1, 50);
  vig.set(0);

  // ---- 2. from outside ----
  const hit = { x: s.x - front, y: s.y, z: STRIP.z };
  const eye = new THREE.Vector3().copy(crashView(hit, heightAt)), yawTo = Math.atan2(eye.x - hit.x - 1.5, eye.z - hit.z);
  ctx.rideCar = null; ctx.crashView = { eye, hit };
  loco.follow(() => ({ pos: eye, yaw: yawTo }));
  const at = new THREE.Vector3(hit.x, hit.y, hit.z);
  const dust = createBurst(lab.world, at, { n: 130, color: 0x9a6443, size: 1.8, out: 8, up: 4, opacity: 0.6 }), steam = createBurst(lab.world, at, { n: 26, color: 0xd8d4d0, size: 0.7, out: 0.5, up: 2.2, life: 3, grow: 0.8, opacity: 0.45 });
  const bits = debris(lab, at);
  scope.add(() => { dust.dispose(); steam.dispose(); bits.dispose(); });
  const replay = path.filter(p => p.t >= s.t - REPLAY);
  let t = -REPLAY, i = 0, broken = false;
  const shot = () => {
    if (t < 0) { while (i < replay.length - 1 && replay[i].t < s.t + t) i++; pose(replay[i]); return; }
    if (!broken) { broken = true; dust.fire(); bits.fire(); car.userData.setInterior?.(true); car.scale.set(1.05, 0.86, 0.84); const w = car.getObjectByName('CAR_wheel_FR'); if (w) w.visible = false; crashSound(ctx.audio); }
    // nose first, the tail drops, one bounce, a short slide
    const w = Math.exp(-t * 2.2), slide = 2.6 * (1 - Math.exp(-t * 1.8));
    const x = hit.x + slide, slope = Math.atan2(ground(x - 1.5) - ground(x + 1.5), 3);
    car.rotation.set(slope + (s.pitch - slope) * w * Math.cos(t * 5), yaw, 0.24 * (1 - w));                 // down on the corner that lost its wheel
    car.position.set(x, Math.min(ground(x), hit.y + 1) - 0.12 + Math.abs(Math.sin(t * 4.2)) * 1.1 * Math.exp(-t * 2.4), STRIP.z);
    if (t > 0.5 && !steam.on) { steam.on = true; steam.obj.position.set(x + 1.4, ground(x) + 0.9, STRIP.z); steam.fire(); }
  };
  shot();
  if (!xr) loco.setPitch(Math.atan2(hit.y + 3.5 - eye.y, Math.hypot(hit.x - eye.x, hit.z - eye.z)));
  loco.applyFollow();
  await engine.nextFrame();                                       // one dark frame at the new place: the cut itself is never seen
  await engine.fade(0, 200);
  await frames(dt => {
    const h = dt * (t < 0.25 ? SLOW : 1); t += h;
    shot(); dust.update(broken ? h : 0); steam.update(broken ? h : 0); bits.update(broken ? h : 0);
    return t > WATCH;
  });
  await engine.fade(1, 250);
  ctx.fallState = null; ctx.crashView = null;
  dust.dispose(); steam.dispose(); bits.dispose(); vig.dispose();
}

/** Body panels and a wheel that fly off at the hit (one instanced mesh + the car's own wheel). */
function debris(lab, at) {
  const N = 16, geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.3 });
  const m = new THREE.InstancedMesh(geo, mat, N), o = new THREE.Object3D(); m.frustumCulled = false; m.visible = false; lab.world.add(m);
  const r = () => Math.random() - 0.5, wheel = lab.makeCar().getObjectByName('CAR_wheel_FR')?.clone(true);
  const list = Array.from({ length: N }, (_, i) => {
    m.setColorAt(i, new THREE.Color([0xf07a1a, 0x1b1b1d, 0x8a8f96][i % 3]));
    return { p: at.clone().add(new THREE.Vector3(r(), 0.6, r())), v: new THREE.Vector3(3 + r() * 8, 3 + Math.random() * 6, r() * 10), w: new THREE.Vector3(r() * 14, r() * 14, r() * 14), q: new THREE.Euler(), s: [0.15 + Math.random() * 0.5, 0.04, 0.1 + Math.random() * 0.4] };
  });
  const roll = { p: at.clone().add(new THREE.Vector3(1, 0.6, 1)), v: new THREE.Vector3(7, 5, 4) };
  if (wheel) { wheel.visible = false; lab.world.add(wheel); }
  const drop = (b, h, rest) => {
    b.v.y -= 9.8 * h; b.p.addScaledVector(b.v, h);
    const g = Math.min(heightAt(b.p.x, b.p.z), at.y + 2) + rest;
    if (b.p.y < g) { b.p.y = g; b.v.y = Math.abs(b.v.y) * 0.35; b.v.x *= 0.7; b.v.z *= 0.7; b.w?.multiplyScalar(0.5); }
  };
  return {
    fire() { m.visible = true; if (wheel) wheel.visible = true; },
    update(h) {
      if (!h) return;
      list.forEach((b, i) => { drop(b, h, 0.03); b.q.x += b.w.x * h; b.q.y += b.w.y * h; b.q.z += b.w.z * h; o.position.copy(b.p); o.rotation.copy(b.q); o.scale.set(...b.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.instanceMatrix.needsUpdate = true;
      if (wheel) { drop(roll, h, 0.36); wheel.position.copy(roll.p); wheel.rotation.x += roll.v.length() * h / 0.37; }
    },
    dispose() { m.removeFromParent(); wheel?.removeFromParent(); geo.dispose(); mat.dispose(); m.dispose(); },
  };
}
