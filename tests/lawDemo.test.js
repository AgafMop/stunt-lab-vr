// The numbers behind the law demos (src/game/lawDemo.js): what the student sees is what the laws say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORCE_RUNS, carAtForce, ICE, brakeAt, beltTracks } from '../src/game/lawDemo.js';
import { brakingDistance } from '../src/game/model.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`);

test('second law: double the net force → double the acceleration; double the mass → half', () => {
  const [f1, f2] = FORCE_RUNS.force.cars, [m1, m2] = FORCE_RUNS.mass.cars;
  assert.equal(f1.m, f2.m); assert.equal(f2.F, 2 * f1.F);
  near(carAtForce(f2, 2).a, 2 * carAtForce(f1, 2).a);
  assert.equal(m1.F, m2.F); assert.equal(m2.m, 2 * m1.m);
  near(carAtForce(m2, 2).a, carAtForce(m1, 2).a / 2);
  near(carAtForce(f2, 3).x, 0.5 * (f2.F / f2.m) * 9);               // from rest, constant net force
  near(carAtForce(f2, 3).v, (f2.F / f2.m) * 3);
});

test('dry against ice: same speed, same braking moment; ice has little friction, not none, and stops much later', () => {
  const dry = brakeAt('dry', 100), ice = brakeAt('ice', 100);
  near(dry.x, brakingDistance(ICE.kmh, 'dry'), 1e-6); near(ice.x, brakingDistance(ICE.kmh, 'ice'), 1e-6);
  assert.ok(ice.x > 5 * dry.x);
  assert.equal(ice.v, 0);                                            // it does stop in the end
  near(brakeAt('dry', -0.5).v, brakeAt('ice', -0.5).v);              // before the brakes: identical
  assert.ok(brakeAt('ice', 0.5).a < 0 && brakeAt('ice', 0.5).a > brakeAt('dry', 0.5).a / 5);
  assert.equal(brakeAt('dry', 50).a, 0);                             // standing: no friction force left to show
});

test('belt or no belt: the difference is big enough to see', () => {
  const none = beltTracks(false), belt = beltTracks(true);
  const peak = tr => Math.max(...tr.map(s => s.u + Math.sin(Math.max(0, s.th)) * 0.45));   // how far the chest gets, m
  assert.ok(peak(none) > 0.45, `unbelted ${peak(none).toFixed(2)} m`);
  assert.ok(peak(belt) < 0.14, `belted ${peak(belt).toFixed(2)} m`);
});
