// Dry road against ice (the 2026-12 teacher review): two identical cars, the same speed, the same braking line, side by
// side. There IS friction on ice, but little: a small backward force, so a long braking distance. Pause, again, then the
// review's own question, and the written conclusion.
import * as THREE from 'three';
import { brakeAt, frictionForce, stopTime } from '../game/lawDemo.js';
import { WHY } from '../game/script.js';
import { ask, conclude, play, watch, forceArrow } from './teach.js';
import { laneTags } from './laneKit.js';
import { createCarSound } from '../core/carSound.js';

const LINE = -10, FRONT = 1.35;                               // world x of the braking line; the front axle ahead of the car's origin

export async function run(ctx, scope) {
  await ctx.loco.goTo('tower');
  scope.add(() => ctx.law?.hide());
  ctx.law?.show('second');                                     // the law at work here: a small force → a small slowing
  const demo = sideBySide(ctx, scope);
  await scope.say('ice_say');
  await watch(ctx, scope, demo.run);
  await ask(ctx, scope, { id: 'ice_q', question: 'מדוע קשה יותר לעצור מכונית הנוסעת על כביש מכוסה קרח, לעומת מכונית הנוסעת על כביש יבש?',
    items: [['small', 'כוח החיכוך קטן יותר'], ['none', 'אין חיכוך בכלל'], ['brakes', 'הבלמים לא פועלים'], ['mass', 'המכונית כבדה יותר']], right: 'small', w: 0.225,
    why: { none: WHY.ice_none, brakes: WHY.ice_brakes, mass: WHY.ice_mass } });
  await conclude(ctx, scope, 'ice', { replay: () => watch(ctx, scope, demo.run) });
  ctx.task?.clear();
}

function sideBySide(ctx, scope) {
  const { lab } = ctx;
  const root = scope.add(new THREE.Group()); root.name = 'iceDemo'; lab.world.add(root);
  const tags = laneTags(ctx, scope, root), OFF = { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 };
  const flat = (w, d, x, z, mat, y = 0.02) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; root.add(m); return m; };
  flat(34, 3.8, LINE + 16, tags.lanes[1], new THREE.MeshStandardMaterial({ color: 0xd6ecff, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.9, ...OFF }));
  flat(0.4, 7.8, LINE, (tags.lanes[0] + tags.lanes[1]) / 2, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, ...OFF }), 0.03);
  const snd = ctx.params?.has('mute') ? null : createCarSound(ctx.audio, { volume: 0.4 }); scope.add(() => snd?.stop());
  const cars = ['dry', 'ice'].map((surface, i) => {
    const car = lab.makeCar(i ? 0x2a7de1 : 0xf07a1a); car.rotation.y = Math.PI / 2; root.add(car);
    const arrow = forceArrow(0xff5050, 0.19); root.add(arrow);
    return { surface, car, arrow, lane: tags.lanes[i], tag: tags.tags[i], name: i ? 'קרח' : 'כביש יבש' };
  });
  const n = x => `⁦${Math.round(x / 10) * 10} N⁩`;
  const tick = (t, h) => {
    for (const k of cars) {
      const s = brakeAt(k.surface, t), x = LINE + s.x - FRONT, F = s.a < 0 ? frictionForce(k.surface) : 0;
      k.car.position.set(x, 0, k.lane);
      k.arrow.position.set(x + 1.4, 0.34, k.lane + 1.2);   // at the tyres, on the side the student sees
      k.arrow.userData.set(-F / 1800);              // 1 m per 1800 N, against the motion
      const stopped = t > 0 && s.v === 0;
      k.tag.set(F ? `${k.name}: כוח חיכוך ${n(F)}` : k.name, stopped ? `נעצרה אחרי ⁦${s.x.toFixed(1)}⁩ מ׳` : `מהירות: ⁦${(s.v * 3.6).toFixed(0)}⁩ קמ״ש`);
      tags.follow(k.tag, k.lane, x);
    }
    if (snd && h > 0) { const d = brakeAt('dry', t), i = brakeAt('ice', t), m = d.v > 0 ? d : i; snd.update({ speed: m.v, surface: d.v > 0 ? 'dry' : 'ice', latG: 0, sliding: 0 }, { throttle: 0, brake: t > 0 && m.v > 0 ? 1 : 0 }, h); }
    else snd?.update({ speed: 0, surface: 'dry', latG: 0, sliding: 0 }, { throttle: 0, brake: 0 }, 0.016);
  };
  tick(-1.6, 0);
  return { run: () => play(ctx, scope, { from: -1.6, to: stopTime('ice') + 0.3, rate: t => (t > -0.1 && t < stopTime('dry') ? 0.25 : 1), tick }) };
}
