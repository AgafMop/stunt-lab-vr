// The engine note follows the car (pure parts of carSound.js): revs at a standstill with the gas, climbs through
// each gear and drops at the shift; the tyres squeal past the grip limit, never when cruising or on sand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engineRpm, squealLevel, brakeLevel } from '../src/core/carSound.js';
import { CAR } from '../src/game/carSim.js';
import { MU } from '../src/game/model.js';

test('standing still: idle, and the gas revs it', () => {
  assert.ok(engineRpm(0, 0) < 1000);
  assert.ok(engineRpm(0, 1) > 3000);
});
test('the rpm climbs within a gear and drops at the shift', () => {
  assert.ok(engineRpm(6.5, 1) > engineRpm(3, 1));
  assert.ok(engineRpm(7.2, 1) < engineRpm(6.9, 1) - 1500, 'shift 1 → 2');
  assert.ok(engineRpm(25, 1) < 6800);
});
test('tyres: quiet cruising, loud past the limit, quiet on the sand', () => {
  const base = { speed: 20, surface: 'dry', latG: 0.2, sliding: 0 };
  assert.equal(squealLevel(base, { brake: 0 }), 0);
  assert.ok(squealLevel({ ...base, sliding: 1 }, { brake: 0 }) > 0.9);
  assert.ok(squealLevel({ ...base, latG: 0.96 * CAR.arcadeGrip.dry * MU.dry }, { brake: 0 }) > 0.5, 'near the (arcade) dry limit');
  assert.ok(squealLevel(base, { brake: 1 }) > 0.4, 'a hard brake at speed');
  assert.equal(squealLevel({ ...base, surface: 'sand', sliding: 1 }, { brake: 0 }), 0);
});

// The user, 2026-12-16: "when I brake I want a braking sound". Before: only a hard brake (> 0.8) above 6 m/s was heard.
test('braking is heard at any pedal pressure while the car moves, and grows with the pedal', () => {
  const car = { speed: 15, surface: 'dry', latG: 0, sliding: 0 };
  assert.equal(brakeLevel(car, { brake: 0 }), 0);
  assert.ok(brakeLevel(car, { brake: 0.3 }) > 0.15);
  assert.ok(brakeLevel(car, { brake: 1 }) > brakeLevel(car, { brake: 0.3 }) + 0.2);
  for (const surface of ['wet', 'sand', 'oil', 'ice']) assert.ok(brakeLevel({ ...car, surface }, { brake: 1 }) > 0.3, surface);
});
test('no braking sound when the car stands, or drives backwards (S is also reverse)', () => {
  assert.equal(brakeLevel({ speed: 0, surface: 'dry' }, { brake: 1 }), 0);
  assert.equal(brakeLevel({ speed: -4, surface: 'dry' }, { brake: 1 }), 0);
});
test('full braking squeals on dry asphalt down to walking pace; on ice the tyres hardly make a sound', () => {
  const at = (speed, surface) => squealLevel({ speed, surface, latG: 0, sliding: 0 }, { brake: 1 });
  assert.ok(at(19, 'dry') > 0.6);
  assert.ok(at(4, 'dry') > 0.25);
  assert.ok(at(19, 'ice') < at(19, 'dry') / 2);
});
