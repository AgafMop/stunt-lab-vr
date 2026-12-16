// The fall off the cliff (the user, 2026-12-16: "when I crash off the cliff I want to see myself crash, really fall with
// the car"): no parachute, down to the canyon floor, with the student in the driver's seat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFall, crashView, FALL } from '../src/game/cliffFall.js';
import { heightAt } from '../src/world/terrainFn.js';
import { STRIP, RIM_X } from '../src/world/layout.js';

const ground = x => heightAt(x, STRIP.z);
const run = (speed, groundAt = ground) => {
  const f = createFall({ x: RIM_X - 0.3, speed, groundAt }), path = [];
  for (let i = 0; i < 120 * 20 && !f.state.hit; i++) { f.step(1 / 120); path.push({ ...f.state }); }
  return { s: f.state, path };
};

test('from a crawl to 70 km/h the car falls clear of the cliff and hits the canyon far below', () => {
  for (const v of [0.5, 3, 8, 14, 19.4]) {
    const { s, path } = run(v);
    assert.ok(s.hit, `v=${v}: never landed`);
    assert.ok(path.every(p => p.hit || p.y > ground(p.x) - 0.1), `v=${v}: through the rock`);
    assert.ok(s.y < -40, `v=${v}: landed at ${s.y.toFixed(1)} m (on the cliff face)`);
    assert.ok(s.t > 2.5 && s.t < 6.5, `v=${v}: ${s.t.toFixed(1)} s`);
  }
});
test('it is a free fall (g = 9.8), and the speed it left the road with stays', () => {
  const { path } = run(15), a = path[119];                        // after 1 s
  assert.ok(Math.abs(a.y + 4.9) < 0.15, `${a.y}`);
  assert.ok(Math.abs(a.x - (RIM_X - 0.3 + 15)) < 0.2);
});
test('the nose goes down smoothly, and never so far that the cabin turns over the student', () => {
  const { path } = run(15);
  let prev = 0;
  for (const p of path) { assert.ok(p.pitch >= prev - 1e-9 && p.pitch - prev < 0.02); prev = p.pitch; }
  assert.ok(prev > 0.35 && prev <= FALL.maxPitch);
});
test('flat ground at the road (the light test world): it still ends', () => {
  const { s } = run(10, () => 0);
  assert.ok(s.hit && s.y >= -FALL.minDrop - 1);
});

test('the outside view of the crash: near the wreck, above the ground, nothing in the way of the last seconds', () => {
  for (const v of [0.5, 5, 8, 11, 14, 17, 19.4]) {
    const { path } = run(v), hit = path.at(-1), g2 = (x, z) => heightAt(x, z);
    const eye = crashView({ x: hit.x, y: hit.y, z: STRIP.z }, g2);
    const d = Math.hypot(eye.x - hit.x, eye.z - STRIP.z);
    assert.ok(d > 8 && d < 26, `v=${v}: ${d.toFixed(1)} m away`);
    assert.ok(eye.y > heightAt(eye.x, eye.z) + 1.2, `v=${v}: eye in the ground`);
    for (const p of path.filter(p => p.t > hit.t - 0.9)) for (let k = 0.05; k < 0.95; k += 0.05) {
      const x = eye.x + (p.x - eye.x) * k, y = eye.y + (p.y + 1 - eye.y) * k, z = eye.z + (STRIP.z - eye.z) * k;
      assert.ok(y > heightAt(x, z) - 0.05, `v=${v}: rock between the eye and the car`);
    }
  }
});
