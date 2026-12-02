import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BDFX } from './anchors';
import { rnd, pickOf, radialTex } from './hpUtil';
import { PI, sst } from './bdayKit';
import { makeFlowers } from './bdayShapes';

/* ================= the sakura garden round the big tree: hills, a petal path, a pond with lilies, a little bridge, stone lanterns,
 *  a ring of smaller blossom trees (real branching trees), wildflowers, fireflies at night ================= */
const WOOD = '#6a4a44', PINKS = ['#ffa6c8', '#ffb8d2', '#ff9fc4', '#ffc4da', '#ff8ab8', '#ffd0e0'];
const POND: [number, number, number] = [-19, -14, 6.4];   // x, z, radius

/** one smaller blossom tree: a curved trunk, three limbs, clouds of blossom — all instanced below */
function treeSpots() {
  const out: { x: number; z: number; s: number; r: number }[] = [];
  let g = 0;
  while (out.length < 34 && g++ < 4000) {
    const near = out.length < 11, a = rnd(0, PI * 2), d = near ? rnd(15, 25) : rnd(44, 100), x = Math.cos(a) * d, z = -3 + Math.sin(a) * d;
    if (Math.hypot(x - POND[0], z - POND[1]) < POND[2] + 5) continue;
    if (Math.abs(x) < 3.2 && z > -3) continue;   // keep the front clear for the camera and the path
    if (out.some(o => Math.hypot(o.x - x, o.z - z) < 7)) continue;
    out.push({ x, z, s: near ? rnd(0.75, 1.05) : rnd(1.0, 1.7), r: rnd(0, 6.3) });
  }
  return out;
}
export function SakuraGrove() {
  const T = useMemo(() => treeSpots(), []);
  const trunks = useRef<THREE.InstancedMesh>(null!), limbs = useRef<THREE.InstancedMesh>(null!), crowns = useRef<THREE.InstancedMesh>(null!), flw = useRef<THREE.InstancedMesh>(null!), lil = useRef<THREE.InstancedMesh>(null!);
  const lampMat = useRef<THREE.MeshStandardMaterial>(null!), lampGlow = useRef<THREE.MeshBasicMaterial>(null!), fireflies = useRef<THREE.Points>(null!), ffMat = useRef<THREE.PointsMaterial>(null!);
  const FL = useMemo(() => makeFlowers(), []);
  const NF = 520, NL = 14;
  const LAMPS = useMemo(() => [[-4.2, 8], [4.2, 8], [-4.4, 18], [4.4, 18], [-4.2, 28], [4.2, 28]].map(([x, z]) => [x, z - 0] as [number, number]), []);
  const path = useMemo(() => {   // a winding petal path from far in front up to the tree
    const c = new THREE.CatmullRomCurve3([[0, 0.05, 44], [-3, 0.05, 32], [3, 0.05, 20], [-2, 0.05, 10], [0, 0.05, 2]].map(p => new THREE.Vector3(...p as [number, number, number])));
    const N = 40, pos: number[] = [], idx: number[] = [], p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { const u = i / N; c.getPointAt(u, p); c.getTangentAt(u, t); const w = 1.5 + 0.9 * (1 - u); pos.push(p.x - t.z * w, p.y, p.z + t.x * w, p.x + t.z * w, p.y, p.z - t.x * w); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }, []);
  const ff = useMemo(() => { const a = new Float32Array(160 * 3); for (let i = 0; i < 160; i++) { a[i * 3] = rnd(-34, 34); a[i * 3 + 1] = rnd(0.4, 4); a[i * 3 + 2] = rnd(-40, 22); } return a; }, []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color();
    T.forEach((q, i) => {
      d.position.set(q.x, 2.1 * q.s, q.z); d.rotation.set(0, q.r, 0.06); d.scale.set(q.s, q.s, q.s); d.updateMatrix(); trunks.current.setMatrixAt(i, d.matrix);
      for (let k = 0; k < 3; k++) { const a = q.r + (k * PI * 2) / 3; d.position.set(q.x + Math.cos(a) * 0.9 * q.s, 4.1 * q.s, q.z + Math.sin(a) * 0.9 * q.s); d.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); d.scale.set(q.s, q.s, q.s); d.updateMatrix(); limbs.current.setMatrixAt(i * 3 + k, d.matrix); }
      for (let k = 0; k < 7; k++) { const a = q.r + k * 0.9, rr = k === 0 ? 0 : 2.1 * q.s, s = (k === 0 ? 3.1 : rnd(1.9, 2.5)) * q.s; d.position.set(q.x + Math.cos(a) * rr, (k === 0 ? 6.4 : 5.4 + (k % 3) * 0.7) * q.s, q.z + Math.sin(a) * rr); d.rotation.set(k, k * 2, 0); d.scale.set(s * 1.1, s * 0.82, s * 1.1); d.updateMatrix(); crowns.current.setMatrixAt(i * 7 + k, d.matrix); crowns.current.setColorAt(i * 7 + k, c.set(pickOf(PINKS))); }
    });
    [trunks, limbs, crowns].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
    for (let i = 0; i < NF; i++) {
      let x = 0, z = 0, g = 0; do { const a = rnd(0, PI * 2), r = Math.pow(Math.random(), 0.6) * 60; x = Math.cos(a) * r; z = -3 + Math.sin(a) * r; g++; } while (g < 20 && (Math.hypot(x - POND[0], z - POND[1]) < POND[2] + 0.5 || (Math.abs(x) < 2.4 && z > 0 && z < 46)));
      d.position.set(x, 0.02, z); d.rotation.set(0, rnd(0, 6.3), 0); d.scale.setScalar(rnd(0.28, 0.5)); d.updateMatrix(); flw.current.setMatrixAt(i, d.matrix); flw.current.setColorAt(i, c.set(pickOf(['#ffffff', '#ffe0ee', '#ffd0e4', '#e8d4ff', '#fff2b0', '#ffc0d8'])));
    }
    flw.current.instanceMatrix.needsUpdate = true; if (flw.current.instanceColor) flw.current.instanceColor.needsUpdate = true;
    for (let i = 0; i < NL; i++) { const a = (i / NL) * PI * 2 + rnd(-0.3, 0.3), r = rnd(0.5, POND[2] - 1.2); d.position.set(POND[0] + Math.cos(a) * r, 0.07, POND[1] + Math.sin(a) * r); d.rotation.set(-PI / 2, 0, rnd(0, 6)); d.scale.setScalar(rnd(0.55, 0.9)); d.updateMatrix(); lil.current.setMatrixAt(i, d.matrix); lil.current.setColorAt(i, c.set(pickOf(['#4f9a5a', '#5aa866', '#3f8a52']))); }
    lil.current.instanceMatrix.needsUpdate = true; if (lil.current.instanceColor) lil.current.instanceColor.needsUpdate = true;
  }, [T]);
  useFrame(({ clock }) => {
    const n = BDFX.night, t = clock.elapsedTime;
    if (lampMat.current) lampMat.current.emissiveIntensity = 0.15 + 2.2 * n; if (lampGlow.current) lampGlow.current.opacity = 0.75 * n;
    if (ffMat.current) ffMat.current.opacity = sst(n) * (0.6 + 0.4 * Math.sin(t * 2.1));
    if (fireflies.current) { fireflies.current.position.y = Math.sin(t * 0.5) * 0.3; fireflies.current.rotation.y = t * 0.012; }
  });
  const lampPos = LAMPS;
  return (<group>
    {/* gentle hills ring */}
    {[[-52, -50, 22, 9], [48, -60, 26, 11], [0, -95, 34, 14], [-90, -10, 24, 10], [86, -14, 22, 9], [-30, 70, 24, 8], [38, 74, 26, 9]].map(([x, z, r, h], i) => <mesh key={i} position={[x, 0, z]} scale={[r, h, r]}><sphereGeometry args={[1, 24, 12, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial color={i % 2 ? '#f6c2d6' : '#f2b8d0'} roughness={1} emissive="#ff9ac0" emissiveIntensity={0.05} /></mesh>)}
    {/* the petal path */}
    <mesh geometry={path}><meshStandardMaterial color="#fff0f6" roughness={1} emissive="#ffc0d8" emissiveIntensity={0.08} polygonOffset polygonOffsetFactor={-1} /></mesh>
    {/* the pond */}
    <mesh rotation={[-PI / 2, 0, 0]} position={[POND[0], 0.05, POND[1]]}><circleGeometry args={[POND[2], 40]} /><meshStandardMaterial color="#7fa8d8" roughness={0.12} metalness={0.5} emissive="#6a90d0" emissiveIntensity={0.3} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[POND[0], 0.03, POND[1]]}><ringGeometry args={[POND[2] - 0.05, POND[2] + 0.9, 40]} /><meshStandardMaterial color="#c9a0a8" roughness={1} /></mesh>
    <instancedMesh ref={lil} args={[undefined, undefined, NL]} frustumCulled={false}><circleGeometry args={[1, 10]} /><meshStandardMaterial roughness={0.9} side={THREE.DoubleSide} /></instancedMesh>
    {/* the little arched bridge */}
    <group position={[POND[0], 0, POND[1]]} rotation={[0, 0.5, 0]}>
      <mesh position={[0, 0.6, 0]} rotation={[0, 0, PI / 2]} scale={[1, 1, 1]}><torusGeometry args={[1.5, 0.26, 6, 16, PI]} /><meshStandardMaterial color="#a0463c" roughness={0.8} /></mesh>
      <mesh position={[0, 1.55, 0]}><boxGeometry args={[7.2, 0.14, 1.6]} /><meshStandardMaterial color="#b0524a" roughness={0.8} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[0, 2.0, s * 0.78]}><boxGeometry args={[7.0, 0.1, 0.1]} /><meshStandardMaterial color="#c0605a" /></mesh>)}
      {[-3.4, -1.7, 0, 1.7, 3.4].flatMap(x => [-1, 1].map(s => <mesh key={`${x}${s}`} position={[x, 1.8, s * 0.78]}><cylinderGeometry args={[0.06, 0.06, 0.5, 5]} /><meshStandardMaterial color="#c0605a" /></mesh>))}
    </group>
    {/* stone lanterns along the path (they light up when night falls) */}
    {lampPos.map(([x, z], i) => <group key={i} position={[x, 0, z]}>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.45, 0.55, 0.5, 8]} /><meshStandardMaterial color="#b8aeb0" roughness={1} /></mesh>
      <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.16, 0.2, 1.0, 8]} /><meshStandardMaterial color="#b8aeb0" roughness={1} /></mesh>
      <mesh position={[0, 1.78, 0]}><boxGeometry args={[0.7, 0.62, 0.7]} /><meshStandardMaterial ref={i === 0 ? lampMat : undefined} color="#ffe8c8" emissive="#ffb050" emissiveIntensity={0.15} roughness={0.6} /></mesh>
      <mesh position={[0, 2.25, 0]}><coneGeometry args={[0.7, 0.4, 4]} /><meshStandardMaterial color="#9a9094" roughness={1} /></mesh>
      <mesh position={[0, 1.8, 0]}><planeGeometry args={[3.2, 3.2]} /><meshBasicMaterial ref={i === 0 ? lampGlow : undefined} map={radialTex('rgba(255,200,120,1)', 'rgba(255,170,90,0)')} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    </group>)}
    {/* the ring of blossom trees */}
    <instancedMesh ref={trunks} args={[undefined, undefined, T.length]} frustumCulled={false}><cylinderGeometry args={[0.28, 0.5, 4.2, 7]} /><meshStandardMaterial color={WOOD} roughness={1} /></instancedMesh>
    <instancedMesh ref={limbs} args={[undefined, undefined, T.length * 3]} frustumCulled={false}><cylinderGeometry args={[0.1, 0.2, 2.6, 5]} /><meshStandardMaterial color={WOOD} roughness={1} /></instancedMesh>
    <instancedMesh ref={crowns} args={[undefined, undefined, T.length * 7]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={0.85} flatShading emissive="#ff7aa8" emissiveIntensity={0.1} /></instancedMesh>
    {/* wildflowers */}
    <instancedMesh ref={flw} args={[FL, undefined, NF]} frustumCulled={false}><meshStandardMaterial vertexColors roughness={1} /></instancedMesh>
    <points ref={fireflies} frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={160} array={ff} itemSize={3} /></bufferGeometry><pointsMaterial ref={ffMat} size={0.28} color="#ffe9a0" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} map={radialTex('rgba(255,240,170,1)', 'rgba(255,220,120,0)')} /></points>
  </group>);
}
