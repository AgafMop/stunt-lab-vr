// Newton's second law — net force, mass, acceleration (new after the 2026-12 teacher review: the law had no
// demonstration of its own). Two stunt cars start from rest on the strip in front of the tower:
//   1. the same mass, double the net force → double the acceleration
//   2. the same net force, double the mass → half the acceleration
// Guess, watch (pause / again), then a question about the second one, and the written conclusion.
import * as THREE from 'three';
import { FORCE_RUNS, carAtForce } from '../game/lawDemo.js';
import { WHY } from '../game/script.js';
import { ask, conclude, play, watch, forceArrow, tag } from './teach.js';
import { strobe, laneTags } from './laneKit.js';

const START = -10;                                            // world x: both end inside the desktop view

export async function run(ctx, scope) {
  await ctx.loco.goTo('tower');
  scope.add(() => ctx.law?.hide());
  ctx.law?.show('second');
  await scope.say('law2_say');

  const guesses = {};
  const demos = {};
  for (const [kind, line, question, items] of [
    ['force', 'force_run1', 'שתי מכוניות עם אותה מסה. על אחת פועל כוח שקול גדול פי 2. מי תאיץ יותר?', [['big', 'זו עם הכוח הגדול'], ['same', 'שתיהן אותו דבר'], ['small', 'זו עם הכוח הקטן']]],
    ['mass', 'force_run2', 'אותו כוח שקול על שתי המכוניות. לאחת מסה גדולה פי 2. מי תאיץ יותר?', [['light', 'המכונית הקלה'], ['same', 'שתיהן אותו דבר'], ['heavy', 'המכונית הכבדה']]],
  ]) {
    guesses[kind] = await ask(ctx, scope, { id: 'force_guess', question, items, free: true, say: line });
    const demo = demos[kind] = twoCars(ctx, scope, FORCE_RUNS[kind].cars);
    await watch(ctx, scope, demo.run);
    demo.show(false);
  }
  ctx.game.s.flags.forceGuess = guesses;

  await ask(ctx, scope, { id: 'force_q', question: 'אותו כוח שקול פועל על מכונית עם מסה גדולה פי 2. מה תהיה התאוצה שלה?',
    items: [['half', 'תאוצה קטנה פי 2'], ['same', 'אותה תאוצה'], ['more', 'תאוצה גדולה פי 2']], right: 'half',
    why: { same: WHY.force_same, more: WHY.force_more } });
  await conclude(ctx, scope, 'second', { replay: async () => {
    for (const k of ['force', 'mass']) { demos[k].show(true); await watch(ctx, scope, demos[k].run); demos[k].show(false); }
  } });
  ctx.task?.clear();
}

function twoCars(ctx, scope, specs) {
  const { lab } = ctx;
  const root = scope.add(new THREE.Group()); root.name = 'forceDemo'; lab.world.add(root);
  const tags = laneTags(ctx, scope, root);
  const cars = specs.map((c, i) => {
    const car = lab.makeCar(i ? 0x2a7de1 : 0xf07a1a); car.rotation.y = Math.PI / 2; root.add(car);
    if (c.m > 1000) {                                          // the second tonne, on the roof
      const load = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 1.5), new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.95 })); load.position.set(0, 1.62, -0.3); load.castShadow = true; car.add(load);
    }
    const arrow = forceArrow(0xff5050, 0.16); root.add(arrow);
    return { c, car, arrow, lane: tags.lanes[i], marks: strobe(root, tags.lanes[i], i ? 0x2a7de1 : 0xf07a1a), tag: tags.tags[i] };
  });
  const n = (x, unit = '') => `⁦${x.toLocaleString('en-US')}${unit}⁩`;
  const tick = t => {
    for (const k of cars) {
      const s = carAtForce(k.c, t), x = START + s.x;
      k.car.position.set(x, 0, k.lane);
      k.arrow.position.set(x + 2.35, 0.8, k.lane); k.arrow.userData.set(k.c.F / 1000);          // 1 m per 1000 N
      k.marks(x => x, START, t, u => START + carAtForce(k.c, u).x);
      k.tag.set(`כוח שקול ${n(k.c.F, ' N')} · מסה ${n(k.c.m)} ק״ג`, t >= FORCE_RUNS.T ? `תאוצה: ⁦${k.c.F} / ${k.c.m} = ${s.a}⁩ מ׳/ש׳²` : `מהירות: ⁦${s.v.toFixed(1)}⁩ מ׳/ש׳`);
      tags.follow(k.tag, k.lane, x);
    }
  };
  tick(0);
  return { show(v) { root.visible = v; }, run: () => play(ctx, scope, { to: FORCE_RUNS.T, rate: 0.6, tick }) };
}
