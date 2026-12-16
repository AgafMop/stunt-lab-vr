// A one-off cloud of soft dust or steam (round sprites, one draw call): thrown up at a hit, or rising slowly.
import * as THREE from 'three';

let dot = null;
function softDot() {
  if (dot) return dot;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (dot = new THREE.CanvasTexture(c));
}

/** → { obj, fire(), update(dt), dispose() }. out/up: m/s thrown sideways / upward; life: s; grow: size gained per s. */
export function createBurst(parent, pos, { n = 90, color = 0xc98f62, size = 1.4, out = 6, up = 4, life = 1.8, grow = 1.6, opacity = 0.8 } = {}) {
  const p = new Float32Array(n * 3), v = [];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.PointsMaterial({ size, map: softDot(), color, transparent: true, depthWrite: false, opacity: 0 });
  const obj = new THREE.Points(geo, mat); obj.frustumCulled = false; obj.visible = false; obj.position.copy(pos); parent.add(obj);
  let t = -1;
  return {
    obj,
    fire() {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = out * Math.sqrt(Math.random());
        p[i * 3] = Math.cos(a) * 0.6; p[i * 3 + 1] = Math.random() * 0.6; p[i * 3 + 2] = Math.sin(a) * 0.9;
        v[i] = [Math.cos(a) * s, up * Math.random(), Math.sin(a) * s];
      }
      geo.attributes.position.needsUpdate = true; obj.visible = true; t = 0;
    },
    update(dt) {
      if (t < 0) return;
      t += dt;
      const drag = Math.exp(-1.5 * dt);
      for (let i = 0; i < n; i++) { const w = v[i]; w[0] *= drag; w[1] *= drag; w[2] *= drag; p[i * 3] += w[0] * dt; p[i * 3 + 1] += w[1] * dt; p[i * 3 + 2] += w[2] * dt; }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = opacity * Math.min(1, t * 10) * Math.exp(-t / life); mat.size = size + t * grow;
    },
    dispose() { obj.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}
