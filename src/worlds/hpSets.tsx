import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE, BM } from './anchors';
import { rnd, pickOf, house, radialTex, stoneTex, brickTex, woodTex, signTex } from './hpUtil';
import { Castle3D } from './Hogwarts';

/* ================= sets used only by the opening film (all drawn in code) ================= */
const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (x: number, a: number, b: number, e: number) => smooth(a - e, a + e, x) * (1 - smooth(b - e, b + e, x));

/* ---------------------------------------------------------------- KING'S CROSS: the brick pier between platforms 9 and 10 ---------------------------------------------------------------- */
export function KingsSet() {
  const portal = useRef<THREE.Mesh>(null!), rings = useRef<THREE.Mesh[]>([]), walkers = useRef<THREE.Group[]>([]);
  const W = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: rnd(-14, 14), z: rnd(-1, 5), sp: rnd(0.5, 1.1) * (i % 2 ? 1 : -1), c: pickOf(['#3a4a6a', '#6a3a3a', '#3a5a4a', '#5a4a3a', '#4a4a56', '#6a5a2a']), h: rnd(1.55, 1.8) })), []);
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05); const T = clock.elapsedTime, k = CINE.fx.portal;
    if (portal.current) { (portal.current.material as THREE.MeshBasicMaterial).opacity = k * (0.65 + 0.2 * Math.sin(T * 7)); portal.current.scale.set(1 + 0.05 * Math.sin(T * 5), 1, 1); }
    rings.current.forEach((r, i) => { if (!r) return; const u = ((T * 0.9 + i / 3) % 1); r.scale.setScalar(0.4 + u * 2.4); (r.material as THREE.MeshBasicMaterial).opacity = k * (1 - u) * 0.7; });
    walkers.current.forEach((g, i) => { if (!g) return; const w = W[i]; w.x += w.sp * dt; if (w.x > 15) w.x = -15; if (w.x < -15) w.x = 15; g.position.set(w.x, 0, w.z); g.rotation.y = w.sp > 0 ? Math.PI / 2 : -Math.PI / 2; g.position.y = Math.abs(Math.sin(T * 5 + i)) * 0.03; });
  });
  return (<>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}><planeGeometry args={[70, 36]} /><meshStandardMaterial map={stoneTex('#8a857b', '#7a756c', [22, 12])} roughness={0.85} /></mesh>
    <mesh position={[0, 5, -9]}><boxGeometry args={[46, 10, 0.6]} /><meshStandardMaterial map={brickTex([18, 4])} roughness={1} /></mesh>
    {[-8, 8].map(x => <mesh key={x} position={[x, 3.2, -8.65]}><boxGeometry args={[5, 6.4, 0.1]} /><meshBasicMaterial color="#0c0c12" /></mesh>)}
    {/* the barrier pier — the one she runs into */}
    <mesh position={[0, 4.6, -6]}><boxGeometry args={[3.4, 9.2, 1.4]} /><meshStandardMaterial map={brickTex([3, 7])} roughness={1} /></mesh>
    <mesh position={[0, 0.2, -5.25]}><boxGeometry args={[3.6, 0.4, 0.2]} /><meshStandardMaterial color="#5a5650" roughness={1} /></mesh>
    <mesh ref={portal} position={[0, 3.0, -5.24]}><planeGeometry args={[3.2, 6.2]} /><meshBasicMaterial map={radialTex('rgba(150,200,255,1)', 'rgba(255,220,150,0)')} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    {[0, 1, 2].map(i => <mesh key={i} ref={m => { if (m) rings.current[i] = m; }} position={[0, 2.2, -5.2]}><ringGeometry args={[0.9, 1, 40]} /><meshBasicMaterial color="#cfe4ff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} /></mesh>)}
    {/* the two platform signs */}
    {[[-4.6, '9'], [4.6, '10']].map(([x, n]) => <group key={n as string} position={[x as number, 5.6, -5.2]}>
      <mesh position={[0, 1.4, 0]}><boxGeometry args={[0.05, 2.6, 0.05]} /><meshStandardMaterial color="#2a2a30" /></mesh>
      <mesh><planeGeometry args={[2.0, 1.6]} /><meshBasicMaterial map={signTex(n as string, '#12203a', '#f4f0e0')} side={THREE.DoubleSide} /></mesh>
    </group>)}
    {/* iron roof arches + lamps + clock */}
    {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[0, 9.4, 6 - i * 3.2]} rotation={[0, 0, 0]}><torusGeometry args={[14, 0.13, 6, 30, Math.PI]} /><meshStandardMaterial color="#1c1c24" roughness={0.6} /></mesh>)}
    {[-10, -5, 5, 10].map(x => <group key={x} position={[x, 0, -3]}><mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.05, 0.07, 4.4, 8]} /><meshStandardMaterial color="#14141c" /></mesh><mesh position={[0, 4.5, 0]}><sphereGeometry args={[0.24, 12, 10]} /><meshBasicMaterial color="#ffe0a0" /></mesh><mesh position={[0, 4.5, 0]}><sphereGeometry args={[0.9, 10, 8]} /><meshBasicMaterial color="#ffc870" transparent opacity={0.15} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>)}
    <group position={[0, 7.6, -5.2]}><mesh><cylinderGeometry args={[0.8, 0.8, 0.12, 28]} /><meshStandardMaterial color="#e8e0c8" /></mesh><mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.07]}><torusGeometry args={[0.8, 0.07, 6, 28]} /><meshStandardMaterial color="#14141c" /></mesh></group>
    <mesh position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[60, 40]} /><meshBasicMaterial map={radialTex('rgba(255,244,214,.5)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    {/* commuters crossing the concourse */}
    {W.map((w, i) => <group key={i} ref={g => { if (g) walkers.current[i] = g; }}>
      <mesh position={[0, w.h * 0.45, 0]}><capsuleGeometry args={[0.2, w.h * 0.55, 4, 8]} /><meshStandardMaterial color={w.c} roughness={0.9} /></mesh>
      <mesh position={[0, w.h - 0.12, 0]}><sphereGeometry args={[0.13, 10, 8]} /><meshStandardMaterial color="#d8b090" /></mesh>
      <mesh position={[0.15, 0.25, 0.3]}><boxGeometry args={[0.3, 0.4, 0.2]} /><meshStandardMaterial color="#4a3a2a" /></mesh>
    </group>)}
  </>);
}

/* ---------------------------------------------------------------- THE COMPARTMENT ---------------------------------------------------------------- */
/** scenery strips that slide past the window (speed = CINE.speed units per second) */
function WindowScenery() {
  const layers = useRef<THREE.Group[]>([]), dist = useRef(0);
  const L = useMemo(() => [
    { s: 7, z: -3.2, f: 1.0, n: 12, make: (i: number) => ({ y: 1.6, kind: 'pole', h: 3.2 + (i % 3) * 0.2 }) },
    { s: 3.2, z: -7, f: 0.7, n: 26, make: (i: number) => ({ y: 0, kind: 'tree', h: 2 + ((i * 7) % 5) * 0.5 }) },
    { s: 11, z: -19, f: 0.28, n: 10, make: (i: number) => ({ y: 0, kind: 'hill', h: 5 + ((i * 3) % 4) * 1.5 }) },
    { s: 26, z: -42, f: 0.09, n: 5, make: (i: number) => ({ y: 0, kind: 'mount', h: 20 + (i % 3) * 7 }) },
  ], []);
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05); dist.current += CINE.speed * dt;
    layers.current.forEach((g, k) => { if (!g) return; const l = L[k]; g.position.x = -((dist.current * l.f) % l.s); });
  });
  return (<>
    <mesh position={[0, 9, -70]}><planeGeometry args={[400, 120]} /><meshBasicMaterial map={radialTex('rgba(255,196,120,1)', 'rgba(120,150,220,1)')} fog={false} /></mesh>
    <mesh position={[0, -0.4, -26]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[300, 70]} /><meshStandardMaterial color="#5a8a42" roughness={1} /></mesh>
    {L.map((l, k) => <group key={k} ref={g => { if (g) layers.current[k] = g; }}>
      {Array.from({ length: l.n }, (_, i) => { const m = l.make(i), x = (i - l.n / 2) * l.s; return (
        <group key={i} position={[x, 0, l.z]}>
          {m.kind === 'pole' && <><mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.05, 0.07, 3.2, 6]} /><meshStandardMaterial color="#1c1c22" /></mesh><mesh position={[0, 3.2, 0]}><sphereGeometry args={[0.18, 8, 6]} /><meshBasicMaterial color="#ffd890" /></mesh></>}
          {m.kind === 'tree' && <><mesh position={[0, m.h * 0.3, 0]}><cylinderGeometry args={[0.12, 0.18, m.h * 0.6, 6]} /><meshStandardMaterial color="#4a3222" /></mesh><mesh position={[0, m.h * 0.75, 0]} scale={[1, 1.2, 1]}><icosahedronGeometry args={[m.h * 0.38, 0]} /><meshStandardMaterial color={i % 3 ? '#4a8a3e' : '#b8892f'} flatShading roughness={1} /></mesh></>}
          {m.kind === 'hill' && <mesh position={[0, 0, 0]} scale={[1, m.h / 8, 0.7]}><sphereGeometry args={[7, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#3e7a42" roughness={1} /></mesh>}
          {m.kind === 'mount' && <mesh position={[0, m.h / 2 - 1, 0]}><coneGeometry args={[14, m.h, 6]} /><meshStandardMaterial color="#6a7a9a" flatShading roughness={1} fog={false} emissive="#2a3050" emissiveIntensity={0.3} /></mesh>}
        </group>); })}
    </group>)}
  </>);
}
export function CarriageSet() {
  const cup = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => { const sp = cl(CINE.speed / 18); if (cup.current) { cup.current.position.y = 0.88 + Math.sin(clock.elapsedTime * 21) * 0.0015 * sp; } });
  const red = '#7a1420', wood = '#5a3a24';
  return (<>
    {/* floor, ceiling, side walls */}
    <mesh position={[0, 0.1, 0]} receiveShadow><boxGeometry args={[5.6, 0.1, 5.6]} /><meshStandardMaterial map={woodTex([3, 3])} roughness={0.9} /></mesh>
    <mesh position={[0, 3.3, 0]}><boxGeometry args={[5.6, 0.1, 5.6]} /><meshStandardMaterial color="#d8c8a0" roughness={1} /></mesh>
    {[-2.8, 2.8].map(x => <mesh key={x} position={[x, 1.7, 0]}><boxGeometry args={[0.1, 3.3, 5.6]} /><meshStandardMaterial color={wood} roughness={0.9} /></mesh>)}
    {/* back wall with the window */}
    {[[-1.9, 1.7, 1.8, 3.3], [1.9, 1.7, 1.8, 3.3], [0, 0.65, 2.1, 1.1], [0, 3.0, 2.1, 0.6]].map(([x, y, w, h], i) => <mesh key={i} position={[x, y, -2.6]}><boxGeometry args={[w, h, 0.12]} /><meshStandardMaterial color={wood} roughness={0.9} /></mesh>)}
    <mesh position={[0, 2.7, -2.5]}><boxGeometry args={[2.3, 0.07, 0.2]} /><meshStandardMaterial color="#c8a050" metalness={0.5} /></mesh>
    {/* benches facing each other */}
    {[-1, 1].map(s => <group key={s} position={[s * 1.9, 0, 0]}>
      <mesh position={[0, 0.42, 0]}><boxGeometry args={[1.0, 0.58, 2.5]} /><meshStandardMaterial color={red} roughness={0.9} /></mesh>
      <mesh position={[0, 0.74, 0]}><boxGeometry args={[1.0, 0.08, 2.5]} /><meshStandardMaterial color="#a82a38" roughness={0.9} /></mesh>
      <mesh position={[s * 0.42, 1.3, 0]}><boxGeometry args={[0.16, 1.0, 2.5]} /><meshStandardMaterial color="#8a1c2a" roughness={0.9} /></mesh>
      <mesh position={[s * 0.1, 1.9, 0]}><boxGeometry args={[0.04, 0.06, 2.5]} /><meshStandardMaterial color="#c8a050" metalness={0.5} /></mesh>
      {/* luggage rack with trunks */}
      <mesh position={[s * 0.35, 2.55, 0]}><boxGeometry args={[0.5, 0.05, 2.4]} /><meshStandardMaterial color="#c8a050" metalness={0.5} /></mesh>
      <mesh position={[s * 0.35, 2.82, -0.5]}><boxGeometry args={[0.45, 0.5, 0.8]} /><meshStandardMaterial color="#5a3a24" roughness={0.8} /></mesh>
      <mesh position={[s * 0.35, 2.76, 0.6]}><boxGeometry args={[0.4, 0.38, 0.7]} /><meshStandardMaterial color="#3a4a2a" roughness={0.8} /></mesh>
    </group>)}
    {/* Hedwig's cage on the right rack */}
    <group position={[1.62, 2.85, 0.05]}>
      <mesh><cylinderGeometry args={[0.2, 0.2, 0.36, 12, 1, true]} /><meshStandardMaterial color="#d8c070" metalness={0.5} wireframe /></mesh>
      <mesh position={[0, 0.18, 0]}><sphereGeometry args={[0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d8c070" metalness={0.5} wireframe /></mesh>
      <mesh position={[0, -0.05, 0]} scale={[0.8, 1, 0.8]}><sphereGeometry args={[0.12, 10, 8]} /><meshStandardMaterial color="#f6f6f8" emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
    </group>
    {/* a little table by the window with a cup */}
    <mesh position={[0, 0.82, -2.2]}><boxGeometry args={[0.8, 0.05, 0.4]} /><meshStandardMaterial color={wood} /></mesh>
    <mesh ref={cup} position={[0.2, 0.88, -2.2]}><cylinderGeometry args={[0.05, 0.04, 0.09, 10]} /><meshStandardMaterial color="#f4f0e8" /></mesh>
    {/* lamps */}
    {[-1, 1].map(s => <group key={s} position={[s * 1.2, 3.0, -2.4]}><mesh><sphereGeometry args={[0.1, 10, 8]} /><meshBasicMaterial color="#ffd890" /></mesh><mesh><sphereGeometry args={[0.55, 10, 8]} /><meshBasicMaterial color="#ffb860" transparent opacity={0.15} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>)}
    <pointLight position={[0, 2.8, -1.4]} color="#ffc880" intensity={14} distance={9} decay={2} />
    <pointLight position={[0, 2, -3.4]} color="#ff9a50" intensity={26} distance={10} decay={2} />
    <WindowScenery />
  </>);
}

/* ---------------------------------------------------------------- THE JOURNEY ---------------------------------------------------------------- */
/** layout of the long railway: the station is at x = 0, the great viaduct is centred on BM, the castle waits across the valley beside it */
const VHALF = 121, VX0 = BM - VHALF, VX1 = BM + VHALF, KZ = BM / 490;
const nz = (x: number, z: number) => Math.sin(x * 0.031 + 1.3) * Math.sin(z * 0.027 + 0.7) + 0.5 * Math.sin(x * 0.071 + z * 0.043 + 2) + 0.25 * Math.sin(x * 0.13 - z * 0.11);
export const terrainH = (x: number, z: number) => {
  const az = Math.abs(z);
  let h = nz(x, z) * 6 + Math.max(0, az - 30) * 0.28;
  h *= smooth(5, 26, az);
  h -= bump(x, 0.55 * BM, 0.85 * BM, 30) * smooth(10, 26, az) * (1 - smooth(70, 115, az)) * 9;
  h -= Math.exp(-Math.pow((x - BM) / 75, 2)) * 46 * (1 - smooth(40, 95, az));
  h += Math.max(0, az - 120) * 0.5;
  h = mix(h, -44, smooth(140, 168, az));   // the outer edge melts into the valley floor
  return h - 0.5;
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const ZC = ([[0, '#74a84e'], [170, '#8fae48'], [250, '#b8923a'], [340, '#4a7a4c'], [430, '#34694c'], [520, '#6a7684'], [700, '#7a8494'], [1000, '#7a8494']] as [number, string][]).map(([x, c]) => [x * KZ, c] as [number, string]);
const zcol = (x: number, out: THREE.Color) => { const tmp = new THREE.Color(); for (let i = 1; i < ZC.length; i++) { if (x <= ZC[i][0]) { const u = cl((x - ZC[i - 1][0]) / (ZC[i][0] - ZC[i - 1][0])); return out.set(ZC[i - 1][1]).lerp(tmp.set(ZC[i][1]), u); } } return out.set(ZC[ZC.length - 1][1]); };

function Terrain() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1700, 330, 500, 66); g.rotateX(-Math.PI / 2); g.translate(750, 0, 0);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = terrainH(x, z); pos.setY(i, h);
      zcol(x, c); const rock = smooth(14, 40, h) * 0.7 + smooth(20, 36, Math.abs(z)) * 0.05; c.lerp(new THREE.Color('#8a909c'), rock); c.lerp(new THREE.Color('#f2f6ff'), smooth(46, 70, h));
      if (h < -4) c.lerp(new THREE.Color('#3a4a42'), 0.5);
      const j = 0.94 + 0.12 * Math.sin(x * 0.9) * Math.sin(z * 0.8); col[i * 3] = c.r * j; col[i * 3 + 1] = c.g * j; col[i * 3 + 2] = c.b * j;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }, []);
  return <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={1} flatShading /></mesh>;
}
function Forest() {
  const cones = useRef<THREE.InstancedMesh>(null!), crowns = useRef<THREE.InstancedMesh>(null!);
  const T = useMemo(() => { const out: { x: number; y: number; z: number; s: number; c: string; pine: boolean }[] = []; let guard = 0; while (out.length < 2300 && guard++ < 14000) { const x = rnd(-40, BM + 300), z = rnd(-150, 150); if (Math.abs(z) < 9 || (x < 70 && Math.abs(z) < 26)) continue; const y = terrainH(x, z); if (y < -3 || y > 34) continue; const pine = x > 330 * KZ || Math.random() < 0.45; const autumn = x > 180 * KZ && x < 340 * KZ; out.push({ x, y, z, s: rnd(0.8, 1.7), pine, c: pine ? pickOf(['#2a5a3a', '#2f6a42', '#26503a']) : autumn ? pickOf(['#c8902a', '#b8681f', '#d8a838']) : pickOf(['#4a8a3e', '#5a9a46', '#3e7a3a']) }); } return out; }, []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(); let ic = 0, ik = 0;
    T.forEach(t => { if (t.pine) { d.position.set(t.x, t.y + 2.2 * t.s, t.z); d.scale.set(1.5 * t.s, 4.4 * t.s, 1.5 * t.s); d.rotation.set(0, 0, 0); d.updateMatrix(); cones.current.setMatrixAt(ic, d.matrix); cones.current.setColorAt(ic++, c.set(t.c)); }
      else { d.position.set(t.x, t.y + 2.0 * t.s, t.z); d.scale.set(1.7 * t.s, 1.5 * t.s, 1.7 * t.s); d.rotation.set(0, 0, 0); d.updateMatrix(); crowns.current.setMatrixAt(ik, d.matrix); crowns.current.setColorAt(ik++, c.set(t.c)); } });
    cones.current.count = ic; crowns.current.count = ik; [cones, crowns].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, [T]);
  return (<>
    <instancedMesh ref={cones} args={[undefined, undefined, 2300]} frustumCulled={false}><coneGeometry args={[1, 1, 7]} /><meshStandardMaterial roughness={1} flatShading /></instancedMesh>
    <instancedMesh ref={crowns} args={[undefined, undefined, 2300]} frustumCulled={false}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial roughness={1} flatShading /></instancedMesh>
  </>);
}
function Rails() {
  const sl = useRef<THREE.InstancedMesh>(null!), END = BM + 520;
  useEffect(() => { const d = new THREE.Object3D(); let n = 0; for (let x = -70; x < END; x += 2) { if (x > VX0 - 6 && x < VX1 + 6) continue; d.position.set(x, -0.02, 0); d.scale.set(0.4, 0.12, 2.3); d.updateMatrix(); sl.current.setMatrixAt(n++, d.matrix); } sl.current.count = n; sl.current.instanceMatrix.needsUpdate = true; }, [END]);
  return (<>
    {[[-70, VX0], [VX1, END]].map(([a, b]) => <mesh key={a} position={[(a + b) / 2, -0.3, 0]}><boxGeometry args={[b - a, 0.5, 4.6]} /><meshStandardMaterial color="#6a6660" roughness={1} /></mesh>)}
    {[-0.72, 0.72].map(z => <mesh key={z} position={[(END - 70) / 2, 0.1, z]}><boxGeometry args={[END + 70, 0.1, 0.09]} /><meshStandardMaterial color="#8a8a94" metalness={0.6} roughness={0.35} /></mesh>)}
    <instancedMesh ref={sl} args={[undefined, undefined, 1800]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#3a2a1c" roughness={1} /></instancedMesh>
  </>);
}
function Viaduct() {
  const X0 = VX0, X1 = VX1, n = 15, S = (X1 - X0) / n;
  return (<group>
    <mesh position={[(X0 + X1) / 2, -0.7, 0]}><boxGeometry args={[X1 - X0, 1.2, 6]} /><meshStandardMaterial color="#8a8478" roughness={1} /></mesh>
    {[-3, 3].map(z => <mesh key={z} position={[(X0 + X1) / 2, 0.35, z]}><boxGeometry args={[X1 - X0, 1.1, 0.4]} /><meshStandardMaterial color="#948e82" roughness={1} /></mesh>)}
    {Array.from({ length: n + 1 }, (_, i) => X0 + i * S).map(x => <mesh key={x} position={[x, -22.5, 0]}><boxGeometry args={[3.2, 43, 5.4]} /><meshStandardMaterial color="#7a7468" roughness={1} /></mesh>)}
    {Array.from({ length: n }, (_, i) => X0 + (i + 0.5) * S).map(x => <mesh key={x} position={[x, -9, 0]} scale={[1, 1, 4.8]}><torusGeometry args={[S / 2 - 1.3, 0.8, 6, 22, Math.PI]} /><meshStandardMaterial color="#7e786c" roughness={1} /></mesh>)}
  </group>);
}
/** across the valley: the lake, the mountains and Hogwarts itself (placed to the left of the bridge so the camera can swing round to it) */
function FarValley() {
  const mts = useMemo(() => Array.from({ length: 46 }, (_, i) => { const a = (i / 46) * Math.PI * 2, r = rnd(190, 380); return { x: BM + Math.cos(a) * r, z: -140 + Math.sin(a) * r * 0.8 - 40, rr: rnd(40, 90), h: rnd(60, 190) }; }), []);
  return (<>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[800, -44.2, -230]}><planeGeometry args={[4400, 1500]} /><meshStandardMaterial color="#2c4a38" roughness={1} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[BM, -43.4, -230]}><circleGeometry args={[240, 40]} /><meshStandardMaterial color="#2a5a80" roughness={0.1} metalness={0.4} emissive="#1a3a5a" emissiveIntensity={0.5} /></mesh>
    {mts.map((m, i) => <group key={i} position={[m.x, -44, m.z]}><mesh position={[0, m.h / 2, 0]}><coneGeometry args={[m.rr, m.h, 7]} /><meshStandardMaterial color={m.h > 130 ? '#4a5a7a' : '#2e4a3c'} flatShading roughness={1} /></mesh>{m.h > 120 && <mesh position={[0, m.h * 0.8, 0]}><coneGeometry args={[m.rr * 0.45, m.h * 0.4, 7]} /><meshStandardMaterial color="#e8eef8" flatShading roughness={1} /></mesh>}</group>)}
    <group position={[BM, -44, -500]}><Castle3D z={0} s={3.6} /></group>
    <mesh position={[BM, 20, -410]}><planeGeometry args={[700, 300]} /><meshBasicMaterial map={radialTex('rgba(255,200,120,.7)', 'rgba(255,150,70,0)')} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    {[-10, -60, -130, -210].map((z, i) => <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[BM, -30 + i * 4, z]}><planeGeometry args={[1400, 120]} /><meshBasicMaterial color="#c8b4d8" transparent opacity={0.16} depthWrite={false} /></mesh>)}
  </>);
}
function Station() {
  const arms = useRef<THREE.Group[]>([]);
  const P = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ x: -26 + i * 4.4 + rnd(-1, 1), c: pickOf(['#c84a4a', '#4a6ac8', '#3a9a5a', '#c89a3a', '#8a4ac8', '#d86a9a']) })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; arms.current.forEach((g, i) => { if (g) g.rotation.z = -2.5 + Math.sin(T * 6 + i * 1.7) * 0.35; }); });
  return (<group>
    <mesh position={[0, 0.25, 6.7]}><boxGeometry args={[100, 1.4, 9]} /><meshStandardMaterial map={stoneTex('#8a857b', '#7a756c', [26, 3])} roughness={0.9} /></mesh>
    {Array.from({ length: 9 }, (_, i) => -42 + i * 10.5).map(x => <group key={x}>
      {[3.2, 10.2].map(z => <mesh key={z} position={[x, 3.5, z]}><boxGeometry args={[0.2, 5.6, 0.2]} /><meshStandardMaterial color="#1c1c24" /></mesh>)}
      <mesh position={[x, 6.4, 6.7]} rotation={[0, 0, 0]}><boxGeometry args={[0.3, 0.3, 8.6]} /><meshStandardMaterial color="#1c1c24" /></mesh>
      <mesh position={[x, 4.2, 3.4]}><sphereGeometry args={[0.2, 10, 8]} /><meshBasicMaterial color="#ffe0a0" /></mesh>
    </group>)}
    <mesh position={[5, 6.75, 6.7]}><boxGeometry args={[100, 0.15, 9.2]} /><meshStandardMaterial color="#2a2a34" roughness={0.8} /></mesh>
    <group position={[-8, 3.2, 3.1]}><mesh><planeGeometry args={[2.8, 1.4]} /><meshBasicMaterial map={signTex('9¾')} /></mesh></group>
    {P.map((p, i) => <group key={i} position={[p.x, 0.95, 5 + (i % 3) * 1.2]} rotation={[0, 0.25, 0]}>
      <mesh position={[0, 0.7, 0]}><capsuleGeometry args={[0.2, 0.7, 4, 8]} /><meshStandardMaterial color={p.c} roughness={0.9} /></mesh>
      <mesh position={[0, 1.4, 0]}><sphereGeometry args={[0.14, 10, 8]} /><meshStandardMaterial color="#d8b090" /></mesh>
      <group ref={g => { if (g) arms.current[i] = g; }} position={[0.24, 1.1, 0]}><mesh position={[0, -0.25, 0]}><capsuleGeometry args={[0.05, 0.42, 3, 6]} /><meshStandardMaterial color={p.c} /></mesh></group>
    </group>)}
  </group>);
}
/** the scarlet steam engine + carriages. Origin = middle of the locomotive; the front of the train points to +X */
export function ExpressTrain() {
  const g = useRef<THREE.Group>(null!), wheels = useRef<THREE.Group[]>([]), rods = useRef<THREE.Group[]>([]), dist = useRef(0), puffs = useRef<THREE.InstancedMesh>(null!), glow = useRef<THREE.Mesh>(null!), win = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const PF = useMemo(() => Array.from({ length: 70 }, () => ({ t: 99, x: 0, y: 0, z: 0, vx: 0, vy: 0, s: 1 })), []);
  const nxt = useRef(0), acc = useRef(0);
  useEffect(() => { let n = 0; for (let c = 0; c < 5; c++) for (let w = 0; w < 7; w++) for (const sd of [-1, 1]) { dummy.position.set(-9 - c * 7.6 + (w - 3) * 0.95, 2.0, 1.22 * sd); dummy.scale.set(0.6, 0.8, 0.05); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); win.current.setMatrixAt(n++, dummy.matrix); } win.current.instanceMatrix.needsUpdate = true; }, [dummy]);
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05); const T = clock.elapsedTime; if (!g.current) return;
    g.current.position.set(CINE.trainX, 0, 0);
    dist.current += CINE.speed * dt;
    wheels.current.forEach(w => { if (w) w.rotation.z = -dist.current / 0.9; });
    rods.current.forEach(r => { if (r) { r.position.x = Math.cos(dist.current / 0.9) * 0.22; r.position.y = Math.sin(dist.current / 0.9) * 0.22; } });
    // smoke: world-space puffs from the chimney so a long trail stays behind the train
    const rate = 14 + CINE.speed * 0.9; acc.current += dt * rate;
    while (acc.current > 1) { acc.current -= 1; const p = PF[nxt.current++ % PF.length]; p.t = 0; p.x = CINE.trainX + 6.4 + rnd(-0.1, 0.1); p.y = 5.1; p.z = rnd(-0.1, 0.1); p.vx = -CINE.speed * 0.32 - 0.4 + rnd(-0.3, 0.3); p.vy = 2.0 + rnd(0, 1.0); p.s = rnd(0.7, 1.2); }
    PF.forEach((p, i) => { p.t += dt; const u = p.t / 4.2; if (u >= 1) { dummy.scale.setScalar(0.00001); } else { p.x += p.vx * dt; p.y += p.vy * dt * (1 - u * 0.6); p.vx *= 1 - 0.2 * dt; dummy.position.set(p.x, p.y, p.z + Math.sin(T + i) * 0.3 * u); dummy.scale.setScalar((0.35 + u * 2.6) * p.s * (1 - u * u)); } dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); puffs.current.setMatrixAt(i, dummy.matrix); });
    puffs.current.instanceMatrix.needsUpdate = true;
    if (glow.current) glow.current.scale.setScalar(1 + 0.05 * Math.sin(T * 8));
  });
  return (<>
    <group ref={g}>
      <mesh position={[3.8, 2.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.1, 1.1, 6, 20]} /><meshStandardMaterial color="#a81c1c" roughness={0.35} metalness={0.25} emissive="#3a0808" emissiveIntensity={0.3} /></mesh>
      <mesh position={[7.2, 2.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.12, 1.12, 0.8, 20]} /><meshStandardMaterial color="#1a1a1e" roughness={0.6} /></mesh>
      <mesh position={[6.4, 3.9, 0]}><cylinderGeometry args={[0.38, 0.38, 1.3, 10]} /><meshStandardMaterial color="#1a1a1e" /></mesh><mesh position={[6.4, 4.7, 0]}><cylinderGeometry args={[0.55, 0.38, 0.4, 10]} /><meshStandardMaterial color="#1a1a1e" /></mesh>
      <mesh position={[4.4, 3.6, 0]}><sphereGeometry args={[0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d8b050" metalness={0.5} roughness={0.3} /></mesh>
      <mesh position={[0.5, 2.6, 0]}><boxGeometry args={[2.6, 3.0, 2.4]} /><meshStandardMaterial color="#8a1414" roughness={0.6} /></mesh>
      <mesh position={[0.5, 4.25, 0]}><boxGeometry args={[3, 0.3, 2.8]} /><meshStandardMaterial color="#1a1a1e" /></mesh>
      <mesh position={[0.5, 2.9, 1.22]}><planeGeometry args={[1.1, 0.9]} /><meshBasicMaterial color="#ffcf80" /></mesh>
      <mesh position={[0.5, 2.9, -1.22]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.1, 0.9]} /><meshBasicMaterial color="#ffcf80" /></mesh>
      {[2.2, 4.0, 5.8].map((x, i) => [-1, 1].map(sd => <group key={`${x}${sd}`} position={[x, 0.9, sd * 1.22]} ref={w => { if (w && sd > 0) wheels.current[i] = w; }}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.9, 0.9, 0.18, 18]} /><meshStandardMaterial color="#1a1a1e" roughness={0.5} /></mesh>
        <mesh position={[0, 0, 0.1 * sd]}><boxGeometry args={[1.7, 0.1, 0.05]} /><meshStandardMaterial color="#8a8a94" metalness={0.5} /></mesh>
        <mesh position={[0, 0, 0.1 * sd]}><boxGeometry args={[0.1, 1.7, 0.05]} /><meshStandardMaterial color="#8a8a94" metalness={0.5} /></mesh>
      </group>))}
      <group position={[4.0, 0.9, 1.42]} ref={r => { if (r) rods.current[0] = r; }}><mesh><boxGeometry args={[3.8, 0.12, 0.1]} /><meshStandardMaterial color="#c8a050" metalness={0.6} roughness={0.3} /></mesh></group>
      <mesh position={[-3, 1.5, 0]}><boxGeometry args={[3.2, 1.8, 2.3]} /><meshStandardMaterial color="#14141a" /></mesh>
      <mesh position={[7.9, 2.3, 0]}><sphereGeometry args={[0.22, 10, 8]} /><meshBasicMaterial color="#fff4c8" /></mesh>
      <mesh ref={glow} position={[8.1, 2.3, 0]}><sphereGeometry args={[1.5, 12, 10]} /><meshBasicMaterial map={radialTex('rgba(255,244,200,.9)')} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      {Array.from({ length: 5 }, (_, c) => <group key={c} position={[-7.6 * (c + 1) - 1.4, 0, 0]}>
        <mesh position={[0, 1.9, 0]}><boxGeometry args={[7.2, 2.8, 2.4]} /><meshStandardMaterial color="#7a1420" roughness={0.5} metalness={0.1} /></mesh>
        <mesh position={[0, 3.45, 0]}><boxGeometry args={[7.3, 0.5, 2.5]} /><meshStandardMaterial color="#e8dcc0" /></mesh>
        {[-1, 1].map(sd => <mesh key={sd} position={[0, 1.3, 1.21 * sd]}><boxGeometry args={[7.2, 0.08, 0.03]} /><meshBasicMaterial color="#d8b050" /></mesh>)}
        {[-3, 3].map(x => [-1, 1].map(sd => <mesh key={`${x}${sd}`} position={[x, 0.45, 1.0 * sd]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.45, 0.14, 12]} /><meshStandardMaterial color="#1a1a1e" /></mesh>))}
      </group>)}
      <instancedMesh ref={win} args={[undefined, undefined, 70]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#ffd890" /></instancedMesh>
    </group>
    <instancedMesh ref={puffs} args={[undefined, undefined, 70]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#f4f4f8" transparent opacity={0.5} depthWrite={false} /></instancedMesh>
  </>);
}
export function JourneySet() {
  const sun = useRef<THREE.DirectionalLight>(null!), clouds = useRef<THREE.InstancedMesh>(null!), tgt = useMemo(() => new THREE.Object3D(), []);
  const C = useMemo(() => Array.from({ length: 70 }, () => ({ x: rnd(-60, BM + 500), y: rnd(55, 110), z: rnd(-220, 220), sx: rnd(30, 80), sz: rnd(18, 40) })), []);
  useEffect(() => { const d = new THREE.Object3D(); C.forEach((c, i) => { d.position.set(c.x, c.y, c.z); d.scale.set(c.sx, 5, c.sz); d.updateMatrix(); clouds.current.setMatrixAt(i, d.matrix); }); clouds.current.instanceMatrix.needsUpdate = true; }, [C]);
  useEffect(() => { if (sun.current) sun.current.target = tgt; }, [tgt]);
  useFrame(() => { if (sun.current) { sun.current.position.set(CINE.trainX + 90, 70, 60); tgt.position.set(CINE.trainX, 0, 0); tgt.updateMatrixWorld(); } });
  return (<>
    <directionalLight ref={sun} intensity={2.4} color="#ffc890" />
    <primitive object={tgt} />
    <Terrain /><Forest /><Rails /><Viaduct /><Station />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.7 * BM, -3.6, 0]}><planeGeometry args={[0.36 * BM, 250]} /><meshStandardMaterial color="#2a5a78" roughness={0.12} metalness={0.3} emissive="#10304a" emissiveIntensity={0.5} /></mesh>
    <instancedMesh ref={clouds} args={[undefined, undefined, 70]} frustumCulled={false}><sphereGeometry args={[1, 10, 6]} /><meshBasicMaterial color="#ffe6d0" transparent opacity={0.8} depthWrite={false} /></instancedMesh>
    <mesh position={[BM + 1700, 90, -300]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[900, 900]} /><meshBasicMaterial map={radialTex('rgba(255,170,90,.95)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <FarValley />
    <Train />
  </>);
}
const Train = () => <ExpressTrain />;

/* ---------------------------------------------------------------- OLLIVANDERS ---------------------------------------------------------------- */
export function ShopSet() {
  const boxes = useRef<THREE.InstancedMesh>(null!), dust = useRef<THREE.InstancedMesh>(null!), lamps = useRef<THREE.Mesh[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []), tmp = useMemo(() => new THREE.Color(), []);
  const D = useMemo(() => Array.from({ length: 120 }, () => ({ x: rnd(-4, 4), y: rnd(0.5, 4), z: rnd(-6, 3), ph: rnd(0, 6.3), sp: rnd(0.1, 0.4) })), []);
  const N = 6 * 34 + 2 * 6 * 16;
  useEffect(() => {
    let n = 0; const pal = ['#8a6a44', '#6a4a30', '#a08258', '#5a3e28', '#b89a6a', '#7a5a3a'];
    const put = (x: number, y: number, z: number, ry: number) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(0.12, 0.08, 0.62); dummy.updateMatrix(); boxes.current.setMatrixAt(n, dummy.matrix); boxes.current.setColorAt(n++, tmp.set(pickOf(pal)).multiplyScalar(rnd(0.75, 1.1))); };
    for (let r = 0; r < 6; r++) for (let c = 0; c < 34; c++) put(-4.2 + c * 0.25, 0.9 + r * 0.55, -6.6, 0);
    for (const sd of [-1, 1]) for (let r = 0; r < 6; r++) for (let c = 0; c < 16; c++) put(sd * 4.7, 0.9 + r * 0.55, -6 + c * 0.45, Math.PI / 2);
    boxes.current.instanceMatrix.needsUpdate = true; if (boxes.current.instanceColor) boxes.current.instanceColor.needsUpdate = true;
  }, [dummy, tmp]);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime;
    D.forEach((d, i) => { dummy.position.set(d.x + Math.sin(T * d.sp + d.ph) * 0.4, d.y + Math.sin(T * d.sp * 1.3 + d.ph) * 0.3, d.z); dummy.scale.setScalar(0.018 * (0.6 + 0.4 * Math.sin(T * 2 + d.ph))); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); dust.current.setMatrixAt(i, dummy.matrix); }); dust.current.instanceMatrix.needsUpdate = true;
    lamps.current.forEach((l, i) => { if (l) (l.material as THREE.MeshBasicMaterial).opacity = 0.16 + 0.04 * Math.sin(T * 3 + i); });
  });
  return (<>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1.5]}><planeGeometry args={[10, 11]} /><meshStandardMaterial map={woodTex([5, 5])} roughness={0.85} /></mesh>
    <mesh position={[0, 2.8, -7]}><boxGeometry args={[10, 5.6, 0.3]} /><meshStandardMaterial color="#3a2818" roughness={1} /></mesh>
    {[-5, 5].map(x => <mesh key={x} position={[x, 2.8, -1.5]}><boxGeometry args={[0.3, 5.6, 11]} /><meshStandardMaterial color="#3a2818" roughness={1} /></mesh>)}
    <mesh position={[0, 5.6, -1.5]}><boxGeometry args={[10.3, 0.2, 11]} /><meshStandardMaterial color="#2a1c10" roughness={1} /></mesh>
    <instancedMesh ref={boxes} args={[undefined, undefined, N]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.9} /></instancedMesh>
    {[-1, 1].map(sd => <group key={sd}>{Array.from({ length: 6 }, (_, r) => <mesh key={r} position={[sd * 4.55, 0.62 + r * 0.55, -1.5]}><boxGeometry args={[0.7, 0.05, 11]} /><meshStandardMaterial color="#2a1c10" /></mesh>)}</group>)}
    {Array.from({ length: 6 }, (_, r) => <mesh key={r} position={[0, 0.62 + r * 0.55, -6.5]}><boxGeometry args={[9, 0.05, 0.8]} /><meshStandardMaterial color="#2a1c10" /></mesh>)}
    {/* counter */}
    <mesh position={[0, 0.55, -3.1]}><boxGeometry args={[4.4, 1.1, 1.1]} /><meshStandardMaterial map={woodTex([4, 1])} roughness={0.8} /></mesh>
    <mesh position={[0, 1.12, -3.1]}><boxGeometry args={[4.6, 0.07, 1.3]} /><meshStandardMaterial color="#4a3020" roughness={0.6} /></mesh>
    {[-1.6, -0.5, 0.9].map((x, i) => <mesh key={i} position={[x, 1.22, -3.05]}><boxGeometry args={[0.55, 0.14, 0.18]} /><meshStandardMaterial color="#8a6a44" /></mesh>)}
    <mesh position={[0, 4.6, -6.8]}><planeGeometry args={[3.6, 0.9]} /><meshBasicMaterial map={signTex('Ollivanders', '#2a1c10', '#e8c878')} /></mesh>
    {/* hanging lamps and floating candles */}
    {[-2.8, 0, 2.8].map((x, i) => <group key={x} position={[x, 4.4, -2.5]}><mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.01, 0.01, 1.0, 4]} /><meshStandardMaterial color="#222" /></mesh><mesh><sphereGeometry args={[0.16, 10, 8]} /><meshBasicMaterial color="#ffd890" /></mesh><mesh ref={m => { if (m) lamps.current[i] = m; }}><sphereGeometry args={[1.2, 10, 8]} /><meshBasicMaterial color="#ffb860" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>)}
    <pointLight position={[0, 3.6, -2]} color="#ffb870" intensity={50} distance={14} decay={2} />
    <pointLight position={[0, 2, 2.5]} color="#ffd8a0" intensity={14} distance={9} decay={2} />
    <instancedMesh ref={dust} args={[undefined, undefined, 120]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffe9b0" transparent opacity={0.8} blending={THREE.AdditiveBlending} /></instancedMesh>
    {/* window of light on the floor */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.2, 0.03, 0.8]}><planeGeometry args={[2.4, 3.6]} /><meshBasicMaterial map={radialTex('rgba(255,230,170,.5)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    <mesh position={[-2.6, 1.4, -5.5]} rotation={[0, 0.25, 0]}><boxGeometry args={[0.1, 2.8, 0.1]} /><meshStandardMaterial color="#4a3020" /></mesh>
    {house.red && null}
  </>);
}
