// Newton's first law — why a seatbelt?
//   1. the crash test below the tower (crashTest.js), with and without the belt, in the order the student chose. It is a
//      CRASH, not braking: the barrels stop the car; only the belt can stop Bumper.
//   2. both Bumpers side by side, cut out of the car, very slowly (the difference was hardly visible before the 2026-12
//      review): who gets a force, from what, and how far each body moved. Pause, watch again.
//   3. "what stopped Bumper's body?" → the belt; the written conclusion.
// The law's wording is on the screen from the moment it is named to the end of the chapter (ui/lawCard.js).
import * as THREE from 'three';
import { board } from './kit.js';
import { choose, makeDriver } from './stripKit.js';
import { crashRun, seatBelt, airbag, bodyPose } from './crashTest.js';
import { beltTracks, chestReach } from '../game/lawDemo.js';
import { WHY } from '../game/script.js';
import { ask, conclude, play, watch, forceArrow, tag } from './teach.js';

export async function run(ctx, scope) {
  const { game, engine, loco } = ctx;
  await loco.goTo('tower');
  scope.add(() => ctx.law?.hide());
  await scope.say('belt_intro');

  // ---- 1. the crash test, both ways ----
  const g = board(ctx, scope, 'A_board');
  ctx.task?.set('belt_choose');
  scope.say('belt_choose').catch(() => {});
  const first = await choose(ctx, scope, g, [['belt', 'לחגור את באמפר'], ['none', 'בלי חגורה']], 'none', { w: 0.3, h: 0.12 });
  g.visible = false;
  if (first === 'belt') game.award('חגורה קודם');
  game.s.flags.beltFirst = first;
  // headset: the best seat for this is the passenger seat, right next to Bumper; desktop: the high-speed camera
  const rideP = ctx.params.get('ride');
  let ride = rideP === 'off' ? false : rideP === 'seat' ? true : null;
  if (ride == null && engine.isXR()) {
    const g1 = board(ctx, scope, 'A_board');
    ctx.task?.set('belt_where');
    scope.say('belt_where').catch(() => {});
    ride = await choose(ctx, scope, g1, [[true, 'לשבת ליד באמפר'], [false, 'לצפות מהמגדל']], false, { w: 0.3, h: 0.12 });
    g1.visible = false;
  }
  game.s.flags.beltRide = !!ride;
  for (const mode of [first, first === 'belt' ? 'none' : 'belt']) {
    ctx.task?.set(mode === 'belt' ? 'belt_watch_belt' : 'belt_watch_none');
    await crashRun(ctx, scope, { belted: mode === 'belt', ride: !!ride });
    await scope.say(mode === 'none' ? 'belt_free' : 'belt_held');
  }

  // ---- 2. the law, and both Bumpers side by side ----
  ctx.law?.show('first');
  await scope.say('law1_say');
  const demo = compare(ctx, scope);
  scope.say('belt_compare').catch(() => {});
  await watch(ctx, scope, demo.run);
  demo.show(false);

  // ---- 3. the question and the conclusion ----
  await ask(ctx, scope, { id: 'belt_q', question: 'באמפר החגור נעצר יחד עם הרכב. מה הפעיל עליו את הכוח שעצר אותו?',
    items: [['belt', 'החגורה'], ['barrels', 'החביות'], ['self', 'הוא נעצר מעצמו']], right: 'belt',
    why: { barrels: WHY.belt_barrels, self: WHY.belt_self } });
  await conclude(ctx, scope, 'first', { replay: async () => { demo.show(true); await watch(ctx, scope, demo.run); demo.show(false); } });
  ctx.task?.clear();
}

const FROM = -0.04, TO = 0.106, RATE = 0.018;                   // s around the hit (the car has just stopped, every arrow still there), ×55 slower

/** Two seats cut out of the car, facing left, in front of the tower: right — belted, left — not. */
function compare(ctx, scope) {
  const { lab } = ctx;
  const root = scope.add(new THREE.Group()); root.name = 'beltCompare'; lab.root.add(root);
  root.position.set(0, 5.74, -3.75);
  const S = 0.8, mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
  const seatM = mat(0x6b7484), dashM = mat(0x4a5160), steel = mat(0xb8bcc2, { metalness: 0.7, roughness: 0.35 });
  const box = (rig, m, w, h, d, x, y, z, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; rig.add(b); return b; };
  const sides = [true, false].map(belted => {
    const rig = new THREE.Group(); rig.scale.setScalar(S); rig.rotation.y = -Math.PI / 2;      // forward = the student's left
    rig.position.set(belted ? 0.72 : -0.72, 0, 0); root.add(rig);
    box(rig, seatM, 0.5, 0.14, 0.5, 0.38, 0.42, -0.46); box(rig, seatM, 0.48, 0.72, 0.12, 0.38, 0.82, -0.78, -0.14);
    box(rig, dashM, 0.6, 0.2, 0.22, 0.38, 0.72, 0.42); box(rig, dashM, 0.6, 0.05, 1.5, 0.38, 0.22, -0.15);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 8, 28), steel); wheel.name = 'wheel'; wheel.position.set(0.38, 0.8, 0.1); wheel.rotation.x = -0.35; rig.add(wheel);
    const driver = makeDriver(ctx, 'bumper'); rig.add(driver); scope.add(() => driver.userData.dispose?.());
    const belt = seatBelt(rig, driver, belted), bag = belted ? null : airbag(rig);
    const onCar = forceArrow(0x5aa0ff, 0.035), onBody = forceArrow(0xff7a1a, 0.035), head = tag(ctx, scope, { w: 1.25, h: 0.24, dist: 2.5, name: `belt_${belted}`, color: belted ? '#7CFF9B' : '#FF8A5A' });
    root.add(onCar, onBody, head.mesh);
    onCar.position.set(rig.position.x - 0.8, 0.2, 0.4);
    head.mesh.rotation.x = -0.4; head.mesh.position.set(rig.position.x, 0, 0.5);
    return { belted, rig, driver, belt, bag, onCar, onBody, head, pose: bodyPose(driver), track: beltTracks(belted, { T: 0.2 }) };
  });
  // what the arrows mean, once, under both
  const legend = tag(ctx, scope, { w: 1.7, h: 0.24, dist: 2.5, name: 'beltLegend', color: '#EEF2F8' }); root.add(legend.mesh);
  legend.mesh.position.set(0, -0.305, 0.5); legend.set('חץ כתום: הכוח שפועל על הגוף של באמפר', 'חץ כחול: הכוח שהחביות מפעילות על הרכב'); legend.mesh.rotation.x = -0.45;
  const still = { t: 0, A: 0, u: 0, th: 0, ph: 0 }, chest = new THREE.Vector3();
  const bodyPoint = side => { const o = side.driver.userData.parts?.anchors?.chest; if (o) o.getWorldPosition(chest); else side.driver.getWorldPosition(chest); return root.worldToLocal(chest); };
  const tick = t => {
    for (const d of sides) {
      const s = t < 0 ? still : d.track[Math.min(d.track.length - 1, Math.round(t * 600))];
      d.pose(s); d.belt.update(); if (d.bag) { if (t < 0) d.bag.reset(); else { d.bag.fire(); d.bag.update(t); } }
      d.onCar.userData.set(s.A > 0 ? 0.3 : 0);
      const caught = d.belted ? s.A > 0 : s.th > 0.52;          // the belt from the first moment; the airbag only at the end
      const c = bodyPoint(d);
      d.onBody.position.set(c.x + 0.05, c.y, 0.44); d.onBody.userData.set(caught ? 0.34 : 0);
      const cm = Math.round(chestReach(s) * 100);
      d.head.set(t < 0 ? (d.belted ? 'חגור' : 'לא חגור') : d.belted ? 'חגור: החגורה עוצרת אותו' : caught ? 'לא חגור: כרית האוויר עוצרת אותו' : 'לא חגור: אין כוח שעוצר אותו', `זז קדימה ברכב: ⁦${cm}⁩ ס״מ`);
    }
  };
  tick(FROM);
  return { show(v) { root.visible = v; }, run: () => play(ctx, scope, { from: FROM, to: TO, rate: RATE, tick }) };
}
