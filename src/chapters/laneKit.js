// Two cars side by side on the strip, seen from the tower (ch_force, ch_ice): a near and a far lane, a label for each
// where it hides no car (the near car's in front of it, the far car's behind it), and marks on the road at equal times.
import * as THREE from 'three';
import { STRIP } from '../world/layout.js';
import { tag } from './teach.js';

export const LANES = [STRIP.z + 2, STRIP.z - 2];

export function laneTags(ctx, scope, root) {
  const tags = [tag(ctx, scope, { w: 5.4, h: 1.25, dist: 11, name: 'nearCar', color: '#FFB347' }), tag(ctx, scope, { w: 8, h: 1.9, dist: 18, name: 'farCar', color: '#8CC4FF' })];
  for (const t of tags) root.add(t.mesh);
  return {
    lanes: LANES, tags,
    follow(t, lane, x) {
      const near = lane === LANES[0], k = near ? Math.max(-8.5, Math.min(8.5, x)) : Math.max(-12, Math.min(12, x));
      t.mesh.position.set(k, near ? 0.5 : 2.6, near ? lane + 3 : lane - 2.1); t.face();
    },
  };
}

/** Marks on the road where the car was every 0.8 s. → (_, start, t, at(t)) */
export function strobe(root, lane, color, every = 0.8) {
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }), geo = new THREE.CircleGeometry(0.28, 20), marks = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.visible = false; root.add(m); marks.push(m); }
  return (_, start, t, at) => marks.forEach((m, i) => { const u = i * every; m.visible = u <= t + 1e-6; if (m.visible) m.position.set(at(u), 0.05, lane + (lane === LANES[0] ? 1.35 : -1.35)); });
}
