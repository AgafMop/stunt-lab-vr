// The race coach (pure, Node-tested): one short order at a time, from the speed the road ahead allows.
//   'brake' — slowing in time needs hard braking · 'lift' — letting go of the gas is enough · 'gas' — go
const LEAD = 1;                 // s: said this long before it has to happen (reading + reacting)
const BRAKE_A = 5, LIFT_A = 3;  // m/s²: the braking the road ahead asks for
const LITTLE = 1.5;             // m/s: this much too fast for a bend = just let go

/** limit(s) → the speed (m/s) the road allows at metre s. */
export function coachOrder({ speed, s, limit }) {
  let order = 'gas';
  const far = Math.max(20, speed * speed / (2 * LIFT_A) + speed * LEAD);
  for (let d = 0; d <= far; d += 2) {
    const v = limit(s + d), over = speed - v;
    if (over < 0.3) continue;
    const room = d - speed * LEAD, a = room > 0.5 ? (speed * speed - v * v) / (2 * room) : Infinity;
    if (a >= BRAKE_A && over > LITTLE) return 'brake';
    if (a >= LIFT_A) order = 'lift';
  }
  return order;
}

/** The order on the screen: 'brake' at once, anything else only after the last order stood `hold` s (time to read it). */
export function createCoach(limit, { hold = 1.2 } = {}) {
  let cur = null, t = 0;
  return {
    get order() { return cur; },
    update({ speed, s }, dt) {
      t += dt;
      const want = coachOrder({ speed, s, limit });
      if (want !== cur && (cur == null || want === 'brake' || t >= hold)) { cur = want; t = 0; }
      return cur;
    },
  };
}
