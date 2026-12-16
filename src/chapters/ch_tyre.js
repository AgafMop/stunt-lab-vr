// Newton's third law — the tyre and the road, kept apart from the second law (2026-12 teacher review).
//   1. the car's own wheel, enlarged, on a slab of road: the pair of forces, one step at a time (next / back). Each
//      arrow starts on the body the force acts on and says so: orange — on the road, green — on the tyre.
//   2. "how hard does the road push the tyre?" → the same force, forward; the written conclusion
//   3. only then the whole car: the road's push is ONE of the forces on it; their sum (the net force) sets the
//      acceleration — the second law
import * as THREE from 'three';
import { WHY } from '../game/script.js';
import { ask, conclude, steps, forceArrow, tag } from './teach.js';

const PAIR = ['בהאצה, הצמיג דוחף את הכביש אחורה. החץ הכתום: כוח על הכביש.', 'באותו רגע הכביש דוחף את הצמיג קדימה. החץ הירוק: כוח על הצמיג.',
  'שני הכוחות שווים בגודלם והפוכים בכיוונם. כל אחד פועל על גוף אחר.', 'בבלימה שני הכיוונים מתהפכים: הכביש דוחף את הצמיג אחורה.'];
const NET = ['על הרכב פועלים גם כוח הכביש, קדימה, וגם התנגדות האוויר, אחורה.', 'סכום הכוחות על הרכב הוא הכוח השקול. כאן הוא קדימה, והרכב מאיץ.'];

export async function run(ctx, scope) {
  await ctx.loco.goTo('tower');
  scope.add(() => ctx.law?.hide());
  ctx.law?.show('third');
  const zoom = tyreZoom(ctx, scope);
  await scope.say('law3_say');
  const pair = () => steps(ctx, scope, PAIR, zoom.show);
  await pair();
  zoom.visible(false);
  await ask(ctx, scope, { id: 'tyre_q', question: 'הרכב מאיץ, והצמיג דוחף את הכביש אחורה. באיזה כוח הכביש דוחף את הצמיג?',
    items: [['same', 'אותו כוח, קדימה'], ['less', 'כוח קטן יותר, קדימה'], ['back', 'אותו כוח, אחורה']], right: 'same',
    why: { less: WHY.tyre_less, back: WHY.tyre_back } });
  await conclude(ctx, scope, 'third', { replay: async () => { zoom.visible(true); await pair(); zoom.visible(false); } });

  ctx.law?.show('second');
  const net = netForce(ctx, scope);
  await scope.say('net_say');
  await steps(ctx, scope, NET, net.show);
  net.visible(false);
  await ask(ctx, scope, { id: 'net_q', question: 'מה קובע אם הרכב יאיץ או יאט?',
    items: [['net', 'הכוח השקול על הרכב'], ['road', 'רק הכוח של הכביש'], ['pair', 'הכוח של הצמיג על הכביש']], right: 'net',
    why: { road: WHY.net_road, pair: WHY.net_pair } });
  await conclude(ctx, scope, 'net', { replay: async () => { net.visible(true); await steps(ctx, scope, NET, net.show); net.visible(false); } });
  ctx.task?.clear();
}

/** A slab of road below the eyes, in front of the tower, its asphalt moving back at `speed`. */
function slab(ctx, scope, name, y) {
  const root = scope.add(new THREE.Group()); root.name = name; root.position.set(0, y, -3.6); ctx.lab.root.add(root);
  const tex = new THREE.TextureLoader().load('assets/world/tex/asphalt_02_diff.jpg');
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 0.6); scope.add(() => tex.dispose());
  const road = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); root.add(road);
  return { root, road, scroll: d => { tex.offset.x += d; } };
}

function tyreZoom(ctx, scope) {
  const R = 0.36, { root, road, scroll } = slab(ctx, scope, 'tyreZoom', 6.36);
  road.position.y = -R - 0.05;
  const real = ctx.lab.makeCar().getObjectByName('CAR_wheel_FL');             // the car's own wheel (Blender model)
  const wheel = new THREE.Group(); root.add(wheel); let spin = null;
  if (real) { spin = real.clone(true); spin.position.set(0, 0, 0); spin.rotation.set(0, 0, 0); spin.scale.setScalar(R / 0.368); wheel.rotation.y = -Math.PI / 2; wheel.add(spin); }
  else { const t = new THREE.Mesh(new THREE.TorusGeometry(R - 0.08, 0.08, 14, 40), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.9 })); wheel.add(t); }
  const onTyre = forceArrow(0x7cff9b, 0.03), onRoad = forceArrow(0xff7a1a, 0.03); root.add(onTyre, onRoad);
  onTyre.position.set(0, -R + 0.1, 0.3); onRoad.position.set(0, -R - 0.05, 0.42);
  const tT = tag(ctx, scope, { w: 0.62, h: 0.1, dist: 2.2, name: 'onTyre', color: '#7CFF9B' }), tR = tag(ctx, scope, { w: 0.62, h: 0.1, dist: 2.2, name: 'onRoad', color: '#FF8A3A' });
  root.add(tT.mesh, tR.mesh);
  const L = 0.6; let speed = 0;
  const off = ctx.engine.onFrame(dt => { if (!root.visible) return; if (spin) spin.rotation.x -= speed * dt / R; scroll(speed * dt * 0.8); }); scope.add(off);
  return {
    visible(v) { root.visible = v; },
    show(i) {
      const dir = i === 3 ? -1 : 1;                                           // braking turns both around
      speed = i === 3 ? 0.25 : 0.7;
      onRoad.userData.set(-dir * L); onTyre.userData.set(i >= 1 ? dir * L : 0);
      tR.set('הצמיג על הכביש'); tT.set(...(i >= 1 ? ['הכביש על הצמיג'] : []));
      tR.mesh.position.set(-dir * 0.72, -R - 0.2, 0.42); tT.mesh.position.set(dir * 0.72, -R + 0.24, 0.3);
    },
  };
}

function netForce(ctx, scope) {
  const { root, road, scroll } = slab(ctx, scope, 'netForce', 6.2);
  road.position.y = -0.05;
  const car = ctx.lab.makeCar(0xf07a1a); car.rotation.y = Math.PI / 2; car.scale.setScalar(0.3); root.add(car);
  const fr = forceArrow(0x7cff9b, 0.03), air = forceArrow(0x9fb0c8, 0.03), net = forceArrow(0xff5050, 0.04); root.add(fr, air, net);
  fr.position.set(0.1, 0.05, 0.46); air.position.set(-0.05, 0.28, 0.46); net.position.set(-0.2, 0.5, 0.2);
  const mk = (name, color) => { const t = tag(ctx, scope, { w: 0.56, h: 0.1, dist: 2.2, name, color }); root.add(t.mesh); return t; };
  const a = mk('roadForce', '#7CFF9B'), b = mk('airForce', '#C4D0E2'), c = mk('netForce', '#FF8A8A');
  a.mesh.position.set(1.06, 0.05, 0.46); b.mesh.position.set(-0.72, 0.28, 0.46); c.mesh.position.set(0.56, 0.5, 0.2);
  const off = ctx.engine.onFrame(dt => { if (root.visible) scroll(0.5 * dt); }); scope.add(off);
  return {
    visible(v) { root.visible = v; },
    show(i) {
      fr.userData.set(0.6); air.userData.set(-0.25); net.userData.set(i ? 0.35 : 0);   // 0.6 − 0.25 = 0.35
      a.set('כוח הכביש'); b.set('התנגדות האוויר'); c.set(...(i ? ['הכוח השקול'] : []));
    },
  };
}
