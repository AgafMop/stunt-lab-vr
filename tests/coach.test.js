// The race coach (src/game/coach.js): one short order at a time — gas / let go / brake — from the speed the next bend allows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCoach, coachOrder } from '../src/game/coach.js';

const bendAt = (s0, v) => s => (s >= s0 && s < s0 + 40 ? v : 30);       // a bend that allows v m/s
test('a straight: gas. A bend ahead that needs hard braking: brake, early enough to make it', () => {
  assert.equal(coachOrder({ speed: 15, s: 0, limit: bendAt(500, 10) }), 'gas');
  const d = (22 * 22 - 10 * 10) / (2 * 5.5);                            // metres needed to slow down comfortably
  assert.equal(coachOrder({ speed: 22, s: 500 - d - 22, limit: bendAt(500, 10) }), 'brake');   // one second before that point
  assert.equal(coachOrder({ speed: 22, s: 500 - d - 90, limit: bendAt(500, 10) }), 'gas');
});
test('only a little too fast for the bend: let go of the gas, no brake', () => {
  assert.equal(coachOrder({ speed: 13, s: 490, limit: bendAt(500, 11.8) }), 'lift');
});
test('an order stays long enough to read, but "brake" comes at once', () => {
  const c = createCoach(() => 30); let lim = 30;
  const k = createCoach(s => lim);
  assert.equal(k.update({ speed: 13, s: 0 }, 0.1), 'gas');
  lim = 11.8; assert.equal(k.update({ speed: 13, s: 0 }, 0.1), 'gas');          // 0.1 s after "gas": still "gas"
  lim = 5; assert.equal(k.update({ speed: 20, s: 0 }, 0.1), 'brake');           // urgent
  lim = 30; assert.equal(k.update({ speed: 13, s: 0 }, 0.1), 'brake');
  assert.equal(k.update({ speed: 13, s: 0 }, 1.5), 'gas');
  void c;
});
