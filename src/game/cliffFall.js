// The car's fall off the cliff (pure, Node-tested): a real free fall with the speed it left the road with, down to the
// canyon's own ground. Used twice by stripKit.cliffCrash: from the driver's seat, and again from outside.
import { G } from './model.js';

export const FALL = {
  minVx: 3.5,        // m/s: a car that only crawls over the lip still falls clear of the rock face
  minDrop: 40,       // m: the least it falls (the light test world is flat: there it ends here)
  maxPitch: 0.6,     // rad nose-down: the student's head stays level, so the cabin must not turn over it
  pitchT: 1.5,       // s
};

/** x: the car's x at the lip (it falls toward +x); groundAt(x) → terrain height. state: { t, x, y, vx, vy, pitch, hit } */
export function createFall({ x, speed, groundAt }) {
  const s = { t: 0, x, y: 0, vx: Math.max(FALL.minVx, speed), vy: 0, pitch: 0, hit: false };
  return {
    state: s,
    step(dt) {
      if (s.hit) return s;
      s.t += dt;
      s.x += s.vx * dt; s.y += s.vy * dt - 0.5 * G * dt * dt; s.vy -= G * dt;
      s.pitch = FALL.maxPitch * (1 - Math.exp(-s.t / FALL.pitchT));
      const floor = Math.min(groundAt(s.x), -FALL.minDrop);
      if (s.y <= floor) { s.y = floor; s.hit = true; }
      return s;
    },
  };
}

/** Where to stand to watch the car hit the ground at `hit` {x, y, z}: 9–20 m away, ahead of it and to a side, the
 *  first spot whose view of the car and of the last stretch of its fall is free of rock. groundAt(x, z). → {x, y, z} */
export function crashView(hit, groundAt) {
  const free = eye => {
    for (const [dx, dy] of [[0, 1], [-3, 12], [-8, 24]]) for (let k = 0.04; k < 0.97; k += 0.03) {
      const x = eye.x + (hit.x + dx - eye.x) * k, z = eye.z + (hit.z - eye.z) * k, y = eye.y + (hit.y + dy - eye.y) * k;
      if (y < groundAt(x, z) + 0.1) return false;
    }
    return true;
  };
  let fallback = null;
  for (const up of [1.8, 3, 4.5, 6.5]) for (const r of [9.5, 11, 13, 16, 20]) for (const deg of [55, -55, 30, -30, 80, -80, 105, -105, 0]) {
    const a = deg * Math.PI / 180, x = hit.x + r * Math.cos(a), z = hit.z + r * Math.sin(a);
    const eye = { x, y: Math.max(groundAt(x, z), hit.y - 2) + up, z };
    if (Math.abs(eye.y - hit.y) > 9) continue;                      // not from a ledge high above or a pit
    fallback ??= eye;
    if (free(eye)) return eye;
  }
  return fallback ?? { x: hit.x + 10, y: hit.y + 8, z: hit.z + 10 };
}
