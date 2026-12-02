import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* Real plant shapes (instanced everywhere in the drive worlds). Every piece carries vertex colours (a grey scale that the per-instance tint multiplies). */
let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
type P = THREE.BufferGeometry;
function prep(g: P, grey: number | ((y: number) => number)): P {
  const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv');
  const p = q.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = typeof grey === 'number' ? grey : grey(p.getY(i)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
  q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q;
}
const at = (g: P, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0): P => { g.scale(sx, sy, sz); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return g; };
const merge = (a: P[]) => { const m = mergeGeometries(a, false)!; m.computeVertexNormals(); return m; };

/** a pine: trunk and four drooping tiers, filling the unit box (y −0.5…0.5, radius 1) like the cone it replaces */
export function makePine(): P {
  const a: P[] = [prep(at(new THREE.CylinderGeometry(0.07, 0.11, 0.2, 6), 0, -0.4, 0), 0.35)];
  for (let i = 0; i < 4; i++) { const t = i / 3, r = 1 - t * 0.68, h = 0.4 - t * 0.08; a.push(prep(at(new THREE.ConeGeometry(r, h, 9, 1), 0, -0.22 + i * 0.2 + h / 2 - 0.1, 0), (y) => 0.72 + 0.28 * Math.min(1, Math.max(0, (y + 0.5) * 1.1)))); }
  return merge(a);
}
/** a cypress / poplar: a slim flame-shaped crown */
export function makeCypress(): P {
  const pts: THREE.Vector2[] = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(Math.pow(1 - t, 0.75) * Math.PI * 0.5 + 0.02) * (0.55 + 0.45 * Math.sin(t * 2.6)) * 1.0), t - 0.5)); }
  return merge([prep(new THREE.LatheGeometry(pts, 9), (y) => 0.7 + 0.3 * (y + 0.5))]);
}
/** a drooping wisteria raceme: a green stem and a tapering cluster of little blossoms (top y 0.5 → tip −0.5, radius ≈ 1 at the top) */
export function makeRaceme(): P {
  const a: P[] = [prep(at(new THREE.CylinderGeometry(0.03, 0.05, 1.0, 4), 0, 0, 0), 0.45)];
  const N = 15;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), y = 0.46 - t * 0.9, rad = (1 - t * 0.9) * 0.85 + 0.05, sz = 0.2 * (1 - t * 0.55) + 0.06;
    for (let k = 0; k < 2; k++) { const an = t * 7 + k * Math.PI + R() * 0.5, rr = rad * (0.55 + R() * 0.45);
      a.push(prep(at(new THREE.IcosahedronGeometry(sz, 0), Math.cos(an) * rr, y + (R() - 0.5) * 0.04, Math.sin(an) * rr, 1, 1.25, 1), 0.78 + 0.22 * t)); }
  }
  return merge(a);
}
/** a lavender row, 1 × 1 on the ground (z is the row's length): many slim stalks, each tipped with a spike of florets */
export function makeLavenderRow(): P {
  const a: P[] = [];
  for (let i = 0; i < 11; i++) {
    const x = (R() - 0.5) * 1.0, z = (R() - 0.5) * 1.0, h = 0.85 + R() * 0.45, lean = (R() - 0.5) * 0.25;
    a.push(prep(at(new THREE.CylinderGeometry(0.012, 0.02, h, 3), x, h / 2, z, 1, 1, 1, 0, lean), 0.42));
    for (let f = 0; f < 4; f++) a.push(prep(at(new THREE.OctahedronGeometry(0.075 - f * 0.012, 0), x + lean * -(h + f * 0.1) * 0.5, h * 0.78 + f * 0.1, z, 1, 1.5, 1), 0.82 + f * 0.06));
  }
  return merge(a);
}
/** a little posy of wildflowers (unit size): stems, five-petal blooms and a centre */
export function makeFlowers(): P {
  const a: P[] = [];
  for (let i = 0; i < 4; i++) {
    const an = i * 1.6 + R(), rr = 0.35 + R() * 0.25, x = Math.cos(an) * rr, z = Math.sin(an) * rr, h = 0.7 + R() * 0.5, sz = 0.2;
    a.push(prep(at(new THREE.CylinderGeometry(0.02, 0.03, h, 4), x, h / 2, z), 0.35));
    a.push(prep(at(new THREE.ConeGeometry(0.1, 0.08, 4), x + 0.12, h * 0.4, z, 1, 1, 1, 0, -1.1), 0.45));
    for (let p = 0; p < 5; p++) { const pa = (p / 5) * Math.PI * 2; a.push(prep(at(new THREE.SphereGeometry(sz * 0.55, 6, 4), x + Math.cos(pa) * sz * 0.7, h, z + Math.sin(pa) * sz * 0.7, 1, 0.45, 1), 0.9)); }
    a.push(prep(at(new THREE.SphereGeometry(sz * 0.32, 6, 4), x, h + 0.03, z), 0.55));
  }
  return merge(a);
}
