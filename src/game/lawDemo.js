// The numbers behind the law demonstrations (pure, Node-tested). Everything drawn in ch_belt / ch_force / ch_ice comes
// from here, so the pictures and the laws cannot disagree.
import { G, MU, kmhToMs, brakingDistance } from './model.js';
import { carAt, dummyStep } from '../chapters/crashModel.js';

/** Second law, from rest: first the same mass with double the net force, then the same net force on double the mass. */
export const FORCE_RUNS = {
  T: 3.2,                                                                  // s
  force: { cars: [{ m: 1000, F: 2000 }, { m: 1000, F: 4000 }] },
  mass: { cars: [{ m: 1000, F: 4000 }, { m: 2000, F: 4000 }] },
};
export function carAtForce({ m, F }, t) {
  const a = F / m;
  return { a, v: a * t, x: 0.5 * a * t * t };
}

/** Dry against ice: both at `kmh`, both brake at t = 0. x: metres past the braking line. */
export const ICE = { kmh: 25, mass: 1000 };
export const frictionForce = surface => MU[surface] * ICE.mass * G;      // N, full braking, both cars alike
export const stopTime = surface => kmhToMs(ICE.kmh) / (MU[surface] * G);
export function brakeAt(surface, t) {
  const v0 = kmhToMs(ICE.kmh), a = MU[surface] * G;
  if (t <= 0) return { x: v0 * t, v: v0, a: 0 };
  if (t >= stopTime(surface)) return { x: brakingDistance(ICE.kmh, surface), v: 0, a: 0 };
  return { x: v0 * t - 0.5 * a * t * t, v: v0 - a * t, a: -a };
}

/** Bumper's body in the car during the crash, sampled every `dt` s from the hit: [{ t, A, u, th, ph }]. */
export function beltTracks(belted, { T = 0.6, dt = 1 / 600 } = {}) {
  const s = { u: 0, du: 0, th: 0, dth: 0, ph: 0, dph: 0 }, out = [];
  for (let t = 0; t <= T; t += dt) {
    const { A } = carAt(t);
    dummyStep(s, A, dt, belted);
    out.push({ t, A, u: s.u, th: s.th, ph: s.ph });
  }
  return out;
}
/** How far the chest has moved toward the steering wheel (m, in the car). */
export const chestReach = s => s.u + Math.sin(Math.max(0, s.th)) * 0.45;
