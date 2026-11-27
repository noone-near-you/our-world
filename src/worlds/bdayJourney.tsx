import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE, BDFX } from './anchors';
import { rnd, pickOf, radialTex, stoneTex, woodTex } from './hpUtil';
import { PI, cl, sst, mix, SkyDome, StarDome, PetalFall, Sparkles, Butterflies3D, Bursts, Cloud } from './bdayKit';

/* ================= birthday journey scenery ================= */

/* ---------- the mountain road + terrain (one height function used by everything) ---------- */
const CTRL: [number, number, number][] = [[0, 0, 40], [0, 0, 0], [0, 0.4, -40], [25, 3, -90], [60, 8, -130], [90, 14, -190], [60, 22, -250], [10, 30, -290], [-40, 40, -330], [-85, 52, -390], [-70, 64, -460], [-20, 76, -520], [40, 90, -560], [100, 104, -620], [130, 118, -700], [100, 130, -780], [40, 140, -850]];
export const ROAD = new THREE.CatmullRomCurve3(CTRL.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
export const ROAD_LEN = ROAD.getLength();
const RP = ROAD.getSpacedPoints(480);
const PEAKS: [number, number, number, number][] = [[-170, -200, 150, 60], [185, -330, 190, 70], [-230, -520, 210, 80], [240, -640, 200, 80], [-130, -780, 170, 70], [135, -900, 150, 60], [-60, -330, 70, 40], [70, -470, 80, 45]];
function nearestRoad(x: number, z: number) { let bd = 1e12, by = 0; for (let i = 0; i < RP.length; i++) { const p = RP[i], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; by = p.y; } } return { d: Math.sqrt(bd), y: by }; }
const mount = (x: number, z: number) => Math.sin(x * 0.011 + 1.3) * Math.cos(z * 0.009 + 0.4) * 18 + 11 * Math.sin(x * 0.021 + z * 0.017) + 7 * Math.sin(z * 0.027 - x * 0.013 + 2);
export function terrainH(x: number, z: number) {
  const { d, y } = nearestRoad(x, z), A = cl((-z - 40) / 140), far = sst((d - 8) / 48);
  let h = y + mount(x, z) * A * far;
  for (const [px, pz, ph, pr] of PEAKS) h += ph * Math.exp(-((x - px) * (x - px) + (z - pz) * (z - pz)) / (2 * pr * pr)) * far * 0.9;
  return mix(y - 0.15, h, far);
}
export function roadAt(s: number, pos: THREE.Vector3, tan: THREE.Vector3) { const u = cl(s / ROAD_LEN); ROAD.getPointAt(u, pos); ROAD.getTangentAt(u, tan); }

let TERRAIN: THREE.BufferGeometry | null = null, ROADGEO: THREE.BufferGeometry | null = null;   // built once, reused by every mountain scene
export function MountainWorld() {
  const geo = useMemo(() => {
    if (TERRAIN) return TERRAIN;
    const g = new THREE.PlaneGeometry(900, 1160, 112, 145); g.rotateX(-PI / 2); g.translate(0, 0, -480);
    const p = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = terrainH(x, z); p.setY(i, y);
      if (y > 118) c.set('#f3f6fb'); else if (y > 92) c.set('#8a8f98').lerp(c.clone().set('#f3f6fb'), (y - 92) / 26); else if (y > 62) c.set('#6f7a5a').lerp(c.clone().set('#8a8f98'), (y - 62) / 30); else c.set('#4f8a3a').lerp(c.clone().set('#6f7a5a'), cl((y - 20) / 42));
      c.offsetHSL(0, 0, (Math.sin(x * 0.3) * Math.cos(z * 0.27)) * 0.025);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); TERRAIN = g; return g;
  }, []);
  const road = useMemo(() => {
    if (ROADGEO) return ROADGEO;
    const N = 480, pos = new Float32Array((N + 1) * 2 * 3), idx: number[] = [], t = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { ROAD.getPointAt(i / N, p); ROAD.getTangentAt(i / N, t); const rx = t.z, rz = -t.x, l = Math.hypot(rx, rz) || 1;
      pos.set([p.x - rx / l * 3.4, p.y + 0.06, p.z - rz / l * 3.4, p.x + rx / l * 3.4, p.y + 0.06, p.z + rz / l * 3.4], i * 6);
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); ROADGEO = g; return g;
  }, []);
  const dashes = useRef<THREE.InstancedMesh>(null!), trees = useRef<THREE.InstancedMesh>(null!), trees2 = useRef<THREE.InstancedMesh>(null!);
  const NT = 760;
  useEffect(() => {
    const d = new THREE.Object3D(), p = new THREE.Vector3(), t = new THREE.Vector3(), n = Math.floor(ROAD_LEN / 7);
    for (let i = 0; i < 200; i++) { if (i < n) { ROAD.getPointAt(i / n, p); ROAD.getTangentAt(i / n, t); d.position.set(p.x, p.y + 0.09, p.z); d.rotation.set(0, Math.atan2(t.x, t.z), 0); d.scale.set(0.16, 0.02, 2.2); } else d.scale.setScalar(0.0001); d.updateMatrix(); dashes.current.setMatrixAt(i, d.matrix); }
    dashes.current.instanceMatrix.needsUpdate = true;
    const col = new THREE.Color(); let k = 0, tries = 0;
    while (k < NT && tries++ < 6000) { const x = rnd(-420, 420), z = rnd(-1040, 60), { d: dd } = nearestRoad(x, z); if (dd < 9) continue; const y = terrainH(x, z); if (y > 100) continue; const h = rnd(5, 12);
      d.position.set(x, y + h * 0.45, z); d.rotation.set(0, rnd(0, 6), 0); d.scale.set(h * 0.28, h, h * 0.28); d.updateMatrix(); trees.current.setMatrixAt(k, d.matrix);
      d.position.set(x, y + h * 0.78, z); d.scale.set(h * 0.2, h * 0.7, h * 0.2); d.updateMatrix(); trees2.current.setMatrixAt(k, d.matrix);
      col.setHSL(0.33 + rnd(-0.03, 0.03), 0.4, rnd(0.18, 0.28)); trees.current.setColorAt(k, col); trees2.current.setColorAt(k, col); k++; }
    for (; k < NT; k++) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); trees.current.setMatrixAt(k, d.matrix); trees2.current.setMatrixAt(k, d.matrix); }
    [trees, trees2].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, []);
  return (<>
    <SkyDome top="#3d6fc0" mid="#f2b27c" bot="#ffe2b0" />
    <mesh position={[0, 90, -1180]}><planeGeometry args={[900, 520]} /><meshBasicMaterial map={radialTex('rgba(255,225,160,1)', 'rgba(255,150,70,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={1} /></mesh>
    <mesh geometry={road}><meshStandardMaterial color="#3a3a42" roughness={0.95} /></mesh>
    <instancedMesh ref={dashes} args={[undefined, undefined, 200]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#f0e6c0" /></instancedMesh>
    <instancedMesh ref={trees} args={[undefined, undefined, NT]} frustumCulled={false}><coneGeometry args={[1, 1, 7]} /><meshStandardMaterial roughness={1} flatShading /></instancedMesh>
    <instancedMesh ref={trees2} args={[undefined, undefined, NT]} frustumCulled={false}><coneGeometry args={[1, 1, 7]} /><meshStandardMaterial roughness={1} flatShading /></instancedMesh>
    {Array.from({ length: 14 }, (_, i) => <Cloud key={i} p={[rnd(-380, 380), rnd(150, 260), rnd(-1000, -100)]} s={rnd(10, 22)} color="#fff1dc" opacity={0.75} />)}
  </>);
}

/* ---------- the car (a cream vintage open-top jeep). local: forward = +z, x = ±0.42 seats, floor at y = 0.45 ---------- */
export const CAR = { pos: new THREE.Vector3(0, 0, -10), yaw: PI, pitch: 0, roll: 0, spin: 0, steer: 0, lights: 0 };
const _v = new THREE.Vector3(), _e = new THREE.Euler();
/** world position of a seat (0 = him (driver, left), 1 = her) */
export function seatPos(i: 0 | 1, out: THREE.Vector3) { _e.set(CAR.pitch, CAR.yaw, CAR.roll, 'YXZ'); out.set(i === 0 ? 0.42 : -0.42, 0.47, 0.18).applyEuler(_e).add(CAR.pos); return out; }
export function carPoint(x: number, y: number, z: number, out: THREE.Vector3) { _e.set(CAR.pitch, CAR.yaw, CAR.roll, 'YXZ'); return out.set(x, y, z).applyEuler(_e).add(CAR.pos); }
export function Car() {
  const g = useRef<THREE.Group>(null!), wl = useRef<THREE.Group[]>([]), fr = useRef<THREE.Group[]>([]), hl = useRef<THREE.MeshBasicMaterial>(null!);
  useFrame(() => {
    if (!g.current) return; g.current.position.copy(CAR.pos); g.current.rotation.set(CAR.pitch, CAR.yaw, CAR.roll, 'YXZ');
    wl.current.forEach(w => { if (w) w.rotation.x = CAR.spin; }); fr.current.forEach(w => { if (w) w.rotation.y = CAR.steer; });
    if (hl.current) hl.current.opacity = 0.25 + 0.75 * CAR.lights;
  });
  const body = '#efe6d2', chrome = '#cfd3da', leather = '#7a2c2c';
  return (
    <group ref={g}>
      <mesh position={[0, 0.45, 0]}><boxGeometry args={[1.7, 0.14, 4.1]} /><meshStandardMaterial color="#2a2a2e" roughness={0.8} /></mesh>
      {[-0.9, 0.9].map(x => <mesh key={x} position={[x, 0.86, -0.3]}><boxGeometry args={[0.12, 0.82, 3.3]} /><meshStandardMaterial color={body} roughness={0.35} metalness={0.2} /></mesh>)}
      <mesh position={[0, 0.82, 1.55]}><boxGeometry args={[1.9, 0.74, 1.5]} /><meshStandardMaterial color={body} roughness={0.35} metalness={0.2} /></mesh>
      <mesh position={[0, 1.2, 1.55]}><boxGeometry args={[1.8, 0.05, 1.3]} /><meshStandardMaterial color="#e2d8c2" roughness={0.4} metalness={0.2} /></mesh>
      <mesh position={[0, 0.86, -1.95]}><boxGeometry args={[1.9, 0.82, 0.14]} /><meshStandardMaterial color={body} roughness={0.35} metalness={0.2} /></mesh>
      <mesh position={[0, 0.7, 2.32]}><boxGeometry args={[1.9, 0.5, 0.12]} /><meshStandardMaterial color={chrome} metalness={0.8} roughness={0.25} /></mesh>
      {[-1, 1].map(s => <mesh key={`h${s}`} position={[s * 0.62, 0.98, 2.34]}><sphereGeometry args={[0.2, 12, 10]} /><meshBasicMaterial ref={s > 0 ? hl : undefined} color="#fff4c8" transparent opacity={0.9} /></mesh>)}
      {[-1, 1].map(s => <mesh key={`t${s}`} position={[s * 0.7, 0.92, -2.03]}><boxGeometry args={[0.24, 0.14, 0.04]} /><meshBasicMaterial color="#ff3030" /></mesh>)}
      <mesh position={[0, 1.0, 2.9]} rotation={[0, PI, 0]}><planeGeometry args={[4.5, 2.6]} /><meshBasicMaterial map={radialTex('rgba(255,240,190,.55)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.7} /></mesh>
      {/* seats */}
      {[-0.42, 0.42].map(x => <group key={x}><mesh position={[x, 1.095, 0.18]}><boxGeometry args={[0.74, 0.15, 0.72]} /><meshStandardMaterial color={leather} roughness={0.7} /></mesh><mesh position={[x, 1.52, -0.22]} rotation={[-0.12, 0, 0]}><boxGeometry args={[0.74, 0.8, 0.14]} /><meshStandardMaterial color={leather} roughness={0.7} /></mesh></group>)}
      <mesh position={[0, 1.095, -1.15]}><boxGeometry args={[1.6, 0.15, 0.7]} /><meshStandardMaterial color={leather} roughness={0.7} /></mesh>
      <mesh position={[0, 1.5, -1.52]}><boxGeometry args={[1.6, 0.75, 0.14]} /><meshStandardMaterial color={leather} roughness={0.7} /></mesh>
      {/* dashboard, wheel, windscreen */}
      <mesh position={[0, 1.1, 1.0]}><boxGeometry args={[1.7, 0.5, 0.3]} /><meshStandardMaterial color="#2a2420" roughness={0.6} /></mesh>
      <mesh position={[0.42, 1.43, 0.72]} rotation={[-0.95, 0, 0]}><torusGeometry args={[0.2, 0.025, 8, 24]} /><meshStandardMaterial color="#1a1a1a" /></mesh>
      <mesh position={[0, 1.62, 1.1]} rotation={[-0.35, 0, 0]}><planeGeometry args={[1.76, 0.72]} /><meshStandardMaterial color="#9fd0ff" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {[-0.9, 0.9].map(x => <mesh key={`p${x}`} position={[x, 1.62, 1.1]} rotation={[-0.35, 0, 0]}><boxGeometry args={[0.05, 0.78, 0.05]} /><meshStandardMaterial color={chrome} metalness={0.8} roughness={0.25} /></mesh>)}
      <mesh position={[0, 1.99, 1.0]}><boxGeometry args={[1.86, 0.05, 0.05]} /><meshStandardMaterial color={chrome} metalness={0.8} roughness={0.25} /></mesh>
      {/* wheels */}
      {[[-1, 1.25], [1, 1.25], [-1, -1.25], [1, -1.25]].map(([sx, z], i) => <group key={i} ref={r => { if (r && z > 0) fr.current[i] = r; }} position={[sx * 0.98, 0.45, z]}>
        <group ref={r => { if (r) wl.current[i] = r; }}><mesh rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.45, 0.45, 0.3, 18]} /><meshStandardMaterial color="#141416" roughness={0.9} /></mesh>
          <mesh rotation={[0, 0, PI / 2]} position={[sx * 0.02, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.32, 14]} /><meshStandardMaterial color={chrome} metalness={0.8} roughness={0.3} /></mesh>
          <mesh position={[sx * 0.17, 0, 0]}><boxGeometry args={[0.02, 0.07, 0.8]} /><meshStandardMaterial color="#9a9aa2" /></mesh></group></group>)}
    </group>
  );
}

/* ---------- their house (front faces +z) ---------- */
export function House() {
  const win = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => { const d = new THREE.Object3D(); [[-3.4, 2.3], [3.4, 2.3], [-3.4, 5.8], [0, 5.8], [3.4, 5.8]].forEach(([x, y], i) => { d.position.set(x, y, 3.52); d.scale.set(1.5, 1.7, 0.05); d.updateMatrix(); win.current.setMatrixAt(i, d.matrix); }); win.current.instanceMatrix.needsUpdate = true; }, []);
  return (
    <group>
      <mesh position={[0, 3.2, 0]}><boxGeometry args={[11, 6.4, 7]} /><meshStandardMaterial color="#f1e4cc" roughness={0.9} /></mesh>
      <mesh position={[0, 8.2, 0]} rotation={[0, PI / 4, 0]}><coneGeometry args={[8.3, 3.6, 4]} /><meshStandardMaterial color="#a85a3a" roughness={0.8} flatShading /></mesh>
      <mesh position={[3.2, 9.4, -1]}><boxGeometry args={[1, 2.4, 1]} /><meshStandardMaterial color="#8a4a30" /></mesh>
      <mesh position={[0, 1.5, 3.55]}><boxGeometry args={[1.6, 3, 0.12]} /><meshStandardMaterial color="#5a3a24" roughness={0.8} /></mesh>
      <mesh position={[0, 3.45, 3.7]}><sphereGeometry args={[0.18, 10, 8]} /><meshBasicMaterial color="#ffd890" /></mesh>
      <mesh position={[0, 3.45, 3.9]}><planeGeometry args={[3.5, 3.5]} /><meshBasicMaterial map={radialTex('rgba(255,210,140,.6)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <instancedMesh ref={win} args={[undefined, undefined, 5]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#ffd48a" /></instancedMesh>
      <mesh position={[0, 0.04, 6.4]}><boxGeometry args={[1.6, 0.06, 5.6]} /><meshStandardMaterial color="#c8c0b0" roughness={1} /></mesh>
      {Array.from({ length: 22 }, (_, i) => <mesh key={`f${i}`} position={[-9 + i * 0.85, 0.5, 10]}><boxGeometry args={[0.1, 1, 0.1]} /><meshStandardMaterial color="#f4efe4" /></mesh>)}
      {Array.from({ length: 18 }, (_, i) => <mesh key={`b${i}`} position={[-6.5 + (i % 9) * 1.5 + (i > 8 ? 0 : 0), 0.3, 5.3 + (i > 8 ? 1.4 : 0)]}><sphereGeometry args={[0.28, 8, 6]} /><meshStandardMaterial color={pickOf(['#ff7fa5', '#ffd23f', '#ffffff', '#c48bff', '#ff9a5a'])} roughness={0.8} /></mesh>)}
      {[[-9, -2], [9.5, -3]].map(([x, z], i) => <group key={i} position={[x, 0, z]}><mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.25, 0.35, 3.2, 8]} /><meshStandardMaterial color="#5a3a24" /></mesh><mesh position={[0, 4.2, 0]}><sphereGeometry args={[2.1, 12, 10]} /><meshStandardMaterial color="#4f8a3a" roughness={1} flatShading /></mesh></group>)}
    </group>
  );
}
/** a little flat ground for the start (house + driveway) so the road start never floats */
export function HouseGround() { return <mesh rotation={[-PI / 2, 0, 0]} position={[-6, 0.0, 6]}><planeGeometry args={[60, 80]} /><meshStandardMaterial color="#5a9a40" roughness={1} /></mesh>; }

/* ---------- the flower meadow + the golden palace on the hill ---------- */
export const meadowH = (x: number, z: number) => { const f = sst((Math.abs(x) - 3) / 16); const hill = sst((-z - 60) / 60) * 9; return f * (2.2 * Math.sin(x * 0.05) * Math.cos(z * 0.04) + 1.2 * Math.sin(x * 0.11 + z * 0.07)) + hill; };
const FLOWER_COLORS = ['#ff6fa5', '#ffd23f', '#ff9a3c', '#ffffff', '#b07cff', '#5ec8ff', '#ff5a5a', '#ffb3d1', '#fff08a'];
export function Meadow() {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(520, 520, 90, 90); g.rotateX(-PI / 2); g.translate(0, 0, -150); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, meadowH(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g; }, []);
  const NF = 3400, stems = useRef<THREE.InstancedMesh>(null!), heads = useRef<THREE.InstancedMesh>(null!), tall = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    while (k < NF) { const x = rnd(-110, 110), z = rnd(-250, 60); if (Math.abs(x) < 3.2 || (Math.abs(x) < 44 && z < -80 && z > -155)) continue; const y = meadowH(x, z), h = rnd(0.45, 0.9);
      d.position.set(x, y + h / 2, z); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.updateMatrix(); stems.current.setMatrixAt(k, d.matrix);
      d.position.set(x, y + h, z); d.scale.set(1, 0.7, 1); d.updateMatrix(); heads.current.setMatrixAt(k, d.matrix); heads.current.setColorAt(k, c.set(pickOf(FLOWER_COLORS))); k++; }
    for (let i = 0; i < 260; i++) { const x = rnd(-30, 30), z = rnd(-75, 30); const sx = Math.abs(x) < 3.5 ? x + 6 : x, y = meadowH(sx, z), h = rnd(1.4, 2.4); d.position.set(sx, y + h / 2, z); d.scale.set(1, h, 1); d.updateMatrix(); tall.current.setMatrixAt(i, d.matrix); }
    [stems, heads, tall].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, []);
  return (<>
    <SkyDome top="#6fb6f2" mid="#ffd9c0" bot="#fff1d6" />
    <mesh position={[160, 50, -520]}><planeGeometry args={[460, 460]} /><meshBasicMaterial map={radialTex('rgba(255,236,190,1)', 'rgba(255,190,110,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh geometry={geo}><meshStandardMaterial color="#6cc04a" roughness={1} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.06, -100]}><planeGeometry args={[5, 330]} /><meshStandardMaterial color="#efe0c0" roughness={1} /></mesh>
    <instancedMesh ref={stems} args={[undefined, undefined, NF]} frustumCulled={false}><cylinderGeometry args={[0.02, 0.025, 1, 4]} /><meshStandardMaterial color="#3f9a3a" /></instancedMesh>
    <instancedMesh ref={heads} args={[undefined, undefined, NF]} frustumCulled={false}><sphereGeometry args={[0.2, 8, 6]} /><meshStandardMaterial roughness={0.7} /></instancedMesh>
    <instancedMesh ref={tall} args={[undefined, undefined, 260]} frustumCulled={false}><cylinderGeometry args={[0.04, 0.05, 1, 5]} /><meshStandardMaterial color="#3a8a34" /></instancedMesh>
    {Array.from({ length: 5 }, (_, i) => <group key={i} position={[(i % 2 ? 1 : -1) * 9, 0, -30 - i * 38]}>{/* flowery arches along the path */}
      <mesh position={[0, meadowH(0, -30 - i * 38) + 3.4, 0]} rotation={[0, 0, 0]}><torusGeometry args={[3.6, 0.22, 8, 24, PI]} /><meshStandardMaterial color={['#ff9fc0', '#ffffff', '#ffd27a', '#d6a8ff', '#ffb3b3'][i]} roughness={0.6} /></mesh></group>)}
    {Array.from({ length: 8 }, (_, i) => <mesh key={`t${i}`} position={[(i % 2 ? 1 : -1) * rnd(22, 70), 0, -rnd(10, 220)]}><sphereGeometry args={[0.1]} /><meshBasicMaterial visible={false} /></mesh>)}
    <Butterflies3D n={90} center={[0, 2.4, -90]} spread={[70, 2.5, 140]} size={1.2} />
    <Butterflies3D n={24} center={[0, 1.6, -20]} spread={[12, 1.2, 22]} size={1.35} />
    <PetalFall n={140} palette={['#ffd1e3', '#ffffff', '#ffe27a', '#ffb3d1']} size={0.12} box={[40, 14, 40]} speed={0.6} fx="petals" />
    <Sparkles n={80} center={[0, 3, -70]} box={[60, 6, 160]} size={0.45} color="#fff2b0" />
    {Array.from({ length: 10 }, (_, i) => <Cloud key={i} p={[rnd(-300, 300), rnd(70, 130), rnd(-480, -120)]} s={rnd(8, 16)} color="#fff6ea" opacity={0.85} />)}
    <group position={[0, meadowH(0, -125) - 0.05, -125]}><Palace /></group>
  </>);
}

/* ---------- the golden palace (front faces +z, doors at z = 24) ---------- */
export const PAL = { door: 0 };
const GOLD = { color: '#f0c050', metalness: 0.65, roughness: 0.28, emissive: '#8a5a10', emissiveIntensity: 0.3 };
export function Palace() {
  const dl = useRef<THREE.Mesh>(null!), dr = useRef<THREE.Mesh>(null!), glow = useRef<THREE.MeshBasicMaterial>(null!), win = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => { const d = new THREE.Object3D(); let k = 0; for (let r = 0; r < 2; r++) for (let c = -7; c <= 7; c++) { if (Math.abs(c) <= 1 && r === 0) continue; d.position.set(c * 4, 6 + r * 9, 24.1); d.scale.set(1.8, 4.2, 0.1); d.updateMatrix(); win.current.setMatrixAt(k++, d.matrix); } win.current.instanceMatrix.needsUpdate = true; }, []);
  useFrame(({ clock }) => { const o = PAL.door; if (dl.current) dl.current.position.x = -2.1 - o * 2.2; if (dr.current) dr.current.position.x = 2.1 + o * 2.2; if (glow.current) glow.current.opacity = (0.35 + o * 0.6) * (0.9 + 0.1 * Math.sin(clock.elapsedTime * 2)); });
  const cream = '#f6ead0';
  return (
    <group>
      <mesh position={[0, 12, 0]}><boxGeometry args={[66, 24, 48]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh>
      <mesh position={[0, 24.3, 0]}><boxGeometry args={[68, 1.2, 50]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, 31, 0]}><cylinderGeometry args={[9, 10, 14, 24]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh>
      <mesh position={[0, 38, 0]} scale={[1, 1.05, 1]}><sphereGeometry args={[10.5, 28, 16, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, 49.6, 0]}><coneGeometry args={[0.7, 6, 8]} /><meshStandardMaterial {...GOLD} /></mesh>
      {[-1, 1].flatMap(sx => [-1, 1].map(sz => <group key={`${sx}${sz}`} position={[sx * 36, 0, sz * 22]}>
        <mesh position={[0, 18, 0]}><cylinderGeometry args={[3.4, 3.8, 36, 16]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh>
        <mesh position={[0, 36.5, 0]}><sphereGeometry args={[4.4, 18, 12, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial {...GOLD} /></mesh>
        <mesh position={[0, 42, 0]}><coneGeometry args={[0.45, 6, 6]} /><meshStandardMaterial {...GOLD} /></mesh></group>))}
      {[-1, 1].map(s => <group key={s} position={[s * 20, 0, 4]}><mesh position={[0, 29, 0]}><sphereGeometry args={[6, 20, 12, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial {...GOLD} /></mesh><mesh position={[0, 26, 0]}><cylinderGeometry args={[6, 6.3, 4, 16]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh></group>)}
      {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[-26 + i * 4, 9, 27]}><cylinderGeometry args={[0.8, 0.9, 18, 12]} /><meshStandardMaterial color="#fff6e0" roughness={0.5} /></mesh>)}
      <mesh position={[0, 19, 27]}><boxGeometry args={[60, 1.4, 4]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, 0.06, 32]}><boxGeometry args={[34, 0.12, 16]} /><meshStandardMaterial color="#f4ead6" roughness={0.6} /></mesh>
      {[0, 1, 2].map(i => <mesh key={`s${i}`} position={[0, 0.2 + i * 0.1, 26 + (2 - i) * 1.2]}><boxGeometry args={[12 + i * 1.2, 0.2, 1.2]} /><meshStandardMaterial color="#f1e6cd" roughness={0.7} /></mesh>)}
      <mesh position={[0, 5.5, 24.05]}><boxGeometry args={[8.6, 11, 0.5]} /><meshStandardMaterial color="#201a10" /></mesh>
      <mesh ref={dl} position={[-2.1, 5.2, 24.4]}><boxGeometry args={[4.2, 10.4, 0.4]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh ref={dr} position={[2.1, 5.2, 24.4]}><boxGeometry args={[4.2, 10.4, 0.4]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, 5.5, 24.0]}><planeGeometry args={[9, 11.5]} /><meshBasicMaterial ref={glow} map={radialTex('rgba(255,236,170,1)', 'rgba(255,190,90,.2)')} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <instancedMesh ref={win} args={[undefined, undefined, 28]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#ffd98a" /></instancedMesh>
      {Array.from({ length: 12 }, (_, i) => <group key={`l${i}`} position={[(i < 6 ? -1 : 1) * (6 + (i % 6) * 3.6), 0, 38]}><mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.07, 0.09, 3.2, 6]} /><meshStandardMaterial color="#2a2418" /></mesh><mesh position={[0, 3.4, 0]}><sphereGeometry args={[0.3, 8, 6]} /><meshBasicMaterial color="#ffe0a0" /></mesh></group>)}
      <mesh position={[0, 24, -14]}><planeGeometry args={[220, 120]} /><meshBasicMaterial map={radialTex('rgba(255,220,140,.55)', 'rgba(255,170,70,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
      <Sparkles n={60} center={[0, 22, 28]} box={[70, 40, 10]} size={0.7} color="#ffe08a" rise={0.3} />
    </group>
  );
}

/* ---------- the decorated hall (floor y = 0; entrance at z = +30; dais + cake at z = -40) ---------- */
const marble = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d')!; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = (r + c) % 2 ? '#e9dcc0' : '#f8efdc'; x.fillRect(c * 64, r * 64, 64, 64); } x.strokeStyle = 'rgba(190,150,80,.6)'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); } t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(11, 22); return t; }; })();
const bannerTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d')!; const g = x.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, '#ff8fb8'); g.addColorStop(0.5, '#ffd0e0'); g.addColorStop(1, '#ff8fb8'); x.fillStyle = g; x.fillRect(0, 0, 1024, 256); x.strokeStyle = '#e8b64a'; x.lineWidth = 14; x.strokeRect(10, 10, 1004, 236); x.fillStyle = '#8a1f4a'; x.font = 'italic bold 150px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Happy Birthday!', 512, 138); t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();
export function Hall() {
  const shell = useRef<THREE.MeshStandardMaterial>(null!), ball = useRef<THREE.InstancedMesh>(null!), bunt = useRef<THREE.InstancedMesh>(null!), pet = useRef<THREE.InstancedMesh>(null!), flo = useRef<THREE.InstancedMesh>(null!), flame = useRef<THREE.InstancedMesh>(null!);
  const BALLS = useMemo(() => Array.from({ length: 70 }, () => ({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(14, 20), y: rnd(2, 14), z: rnd(-44, 24), ph: rnd(0, 6.3), s: rnd(0.55, 0.9) })), []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(), cols = ['#ff6fa5', '#ffd23f', '#5ec8ff', '#b07cff', '#ff9a3c', '#7dffb0', '#ffffff', '#ff5a5a'];
    BALLS.forEach((b, i) => ball.current.setColorAt(i, c.set(pickOf(cols))));
    for (let i = 0; i < 60; i++) { const u = i / 59, x = mix(-21, 21, u); d.position.set(x, 24 - Math.sin(u * PI) * 3.2 + 1 - 1, -20); d.rotation.set(0, 0, PI); d.scale.set(0.9, 1.2, 0.1); d.updateMatrix(); bunt.current.setMatrixAt(i, d.matrix); bunt.current.setColorAt(i, c.set(pickOf(cols))); }
    for (let i = 0; i < 360; i++) { d.position.set(rnd(-2.4, 2.4), 0.04, rnd(-48, 28)); d.rotation.set(-PI / 2, 0, rnd(0, 6)); d.scale.set(0.2, 0.28, 0.2); d.updateMatrix(); pet.current.setMatrixAt(i, d.matrix); pet.current.setColorAt(i, c.set(pickOf(['#ff8fb8', '#ffd1e3', '#ffffff', '#ff6f8f', '#ffe08a']))); }
    let k = 0; for (let ci = 0; ci < 18; ci++) { const sx = ci % 2 ? 1 : -1, z = 22 - Math.floor(ci / 2) * 9; for (let j = 0; j < 14; j++) { d.position.set(sx * (10.6 + rnd(-0.6, 0.6)), 0.7 + j * 0.09 + rnd(0, 0.3), z + rnd(-0.5, 0.5)); d.rotation.set(0, 0, 0); d.scale.setScalar(rnd(0.22, 0.34)); d.updateMatrix(); flo.current.setMatrixAt(k, d.matrix); flo.current.setColorAt(k, c.set(pickOf(['#ff6fa5', '#ffd23f', '#ffffff', '#ff9a3c', '#c48bff', '#ff5a5a']))); k++; } }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; d.position.set(Math.cos(a) * 1.2, 6.3, -40 + Math.sin(a) * 1.2); d.scale.setScalar(0.09); d.updateMatrix(); flame.current.setMatrixAt(i, d.matrix); }
    [ball, bunt, pet, flo, flame].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, [BALLS]);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime, d = new THREE.Object3D();
    if (shell.current) { shell.current.opacity = 1 - sst(BDFX.dome); shell.current.transparent = true; shell.current.visible = BDFX.dome < 0.999; }
    BALLS.forEach((b, i) => { d.position.set(b.x + Math.sin(T * 0.5 + b.ph) * 0.4, b.y + Math.sin(T * 0.7 + b.ph) * 0.5, b.z); d.scale.setScalar(b.s); d.updateMatrix(); ball.current.setMatrixAt(i, d.matrix); });
    ball.current.instanceMatrix.needsUpdate = true;
    if (flame.current) flame.current.visible = true;
  });
  const gold = <meshStandardMaterial {...GOLD} />;
  return (<>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -10]}><planeGeometry args={[44, 100]} /><meshStandardMaterial map={marble()} roughness={0.3} metalness={0.15} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.02, -10]}><planeGeometry args={[5.6, 96]} /><meshStandardMaterial color="#9a1c3a" roughness={0.9} /></mesh>
    {[-2.9, 2.9].map(x => <mesh key={x} rotation={[-PI / 2, 0, 0]} position={[x, 0.03, -10]}><planeGeometry args={[0.25, 96]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    <instancedMesh ref={pet} args={[undefined, undefined, 360]} frustumCulled={false}><circleGeometry args={[1, 6]} /><meshBasicMaterial side={THREE.DoubleSide} /></instancedMesh>
    {[-22, 22].map(x => <mesh key={x} position={[x, 15, -10]}><boxGeometry args={[0.6, 30, 100]} /><meshStandardMaterial color="#f6ead0" roughness={0.8} /></mesh>)}
    <mesh position={[0, 15, -58]}><boxGeometry args={[44, 30, 0.6]} /><meshStandardMaterial color="#f6ead0" roughness={0.8} /></mesh>
    {[-14.5, 14.5].map(x => <mesh key={`fw${x}`} position={[x, 15, 40]}><boxGeometry args={[15, 30, 0.6]} /><meshStandardMaterial color="#f6ead0" roughness={0.8} /></mesh>)}
    <mesh position={[0, 26, 40]}><boxGeometry args={[14, 8, 0.6]} /><meshStandardMaterial color="#f6ead0" roughness={0.8} /></mesh>
    {Array.from({ length: 18 }, (_, ci) => { const sx = ci % 2 ? 1 : -1, z = 22 - Math.floor(ci / 2) * 9; return <group key={ci} position={[sx * 11, 0, z]}>
      <mesh position={[0, 12.5, 0]}><cylinderGeometry args={[0.95, 1.1, 25, 14]} />{gold}</mesh><mesh position={[0, 0.5, 0]}><cylinderGeometry args={[1.5, 1.7, 1, 14]} /><meshStandardMaterial color="#fff6e0" /></mesh><mesh position={[0, 25.2, 0]}><boxGeometry args={[2.6, 0.8, 2.6]} />{gold}</mesh>
      <mesh position={[sx * -0.6, 1.3, 0]}><cylinderGeometry args={[0.5, 0.35, 1.2, 10]} /><meshStandardMaterial color="#fff0e0" roughness={0.4} /></mesh></group>; })}
    <instancedMesh ref={flo} args={[undefined, undefined, 252]} frustumCulled={false}><sphereGeometry args={[1, 7, 5]} /><meshStandardMaterial roughness={0.7} /></instancedMesh>
    {/* the vaulted ceiling (it dissolves when the sky is revealed) + golden ribs */}
    <mesh position={[0, 8, -10]} rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[22, 22, 100, 36, 1, true, PI / 2, PI]} /><meshStandardMaterial ref={shell} color="#f2d890" emissive="#a87a20" emissiveIntensity={0.35} roughness={0.5} side={THREE.DoubleSide} transparent /></mesh>
    {Array.from({ length: 11 }, (_, i) => <mesh key={i} position={[0, 8, 34 - i * 9.4]}><torusGeometry args={[22, 0.3, 6, 36, PI]} />{gold}</mesh>)}
    {[-1, 1].flatMap(s => Array.from({ length: 8 }, (_, i) => <mesh key={`w${s}${i}`} position={[s * 21.6, 12, 26 - i * 10]}><planeGeometry args={[3.4, 11]} /><meshBasicMaterial color="#2a3f8a" /></mesh>))}
    {Array.from({ length: 5 }, (_, i) => <group key={`c${i}`} position={[0, 21, 24 - i * 17]}>
      <mesh rotation={[PI / 2, 0, 0]}><torusGeometry args={[2.2, 0.16, 8, 28]} />{gold}</mesh>
      <mesh rotation={[PI / 2, 0, 0]} position={[0, -0.8, 0]}><torusGeometry args={[1.3, 0.12, 8, 24]} />{gold}</mesh>
      <mesh position={[0, -0.4, 0]}><sphereGeometry args={[0.9, 12, 8]} /><meshBasicMaterial color="#fff0c0" /></mesh>
      <mesh position={[0, -0.4, 0]}><planeGeometry args={[11, 11]} /><meshBasicMaterial map={radialTex('rgba(255,225,150,.7)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>)}
    <instancedMesh ref={ball} args={[undefined, undefined, 70]} frustumCulled={false}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial roughness={0.25} metalness={0.2} /></instancedMesh>
    <instancedMesh ref={bunt} args={[undefined, undefined, 60]} frustumCulled={false}><coneGeometry args={[0.5, 1, 3]} /><meshBasicMaterial /></instancedMesh>
    <mesh position={[0, 17, -50]}><planeGeometry args={[24, 6]} /><meshBasicMaterial map={bannerTex()} toneMapped={false} /></mesh>
    {/* dais with the cake */}
    {[0, 1, 2].map(i => <mesh key={i} position={[0, 0.2 + i * 0.4, -42]}><boxGeometry args={[16 - i * 2.4, 0.4, 9 - i * 1.4]} /><meshStandardMaterial color="#a82a48" roughness={0.8} /></mesh>)}
    <group position={[0, 1.4, -42]}><mesh position={[0, 1.4, 0]}><cylinderGeometry args={[1.8, 1.8, 2.8, 16]} /><meshStandardMaterial color="#fff6e8" roughness={0.6} /></mesh>
      {[[2.4, 1.5, '#ffb3d1'], [3.6, 1.1, '#ffffff'], [4.6, 0.9, '#ff8fb8']].map(([y, r, c], i) => <mesh key={i} position={[0, (y as number) + 1.5, 0]}><cylinderGeometry args={[(r as number), (r as number) * 1.15, 1.1, 20]} /><meshStandardMaterial color={c as string} roughness={0.5} /></mesh>)}</group>
    <instancedMesh ref={flame} args={[undefined, undefined, 14]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffd060" /></instancedMesh>
    <Sparkles n={90} center={[0, 8, -10]} box={[40, 18, 80]} size={0.6} color="#ffe6a0" rise={0.25} />
    <PetalFall n={320} palette={['#ff8fb8', '#ffd1e3', '#ffffff', '#ffe08a', '#ff6f8f', '#c48bff', '#ff9a3c']} size={0.18} box={[26, 16, 26]} speed={1.6} fx="petals" />
    <PetalFall n={200} palette={['#ff6fa5', '#ffd23f', '#5ec8ff', '#b07cff', '#7dffb0', '#ff5a5a', '#ffffff']} size={0.14} box={[30, 18, 30]} speed={2.4} fx="confetti" />
    {/* the sky above (visible when the ceiling dissolves) */}
    <SkyDome top="#050a24" mid="#141c4a" bot="#2a2a60" />
    <StarDome moonPos={[-200, 360, -500]} />
    <Bursts at={[0, 80, -50]} spread={70} hy={[0, 50]} depth={[-30, 30]} scale={1.15} />
  </>);
}

/* helper used by the hall's door: night outside the open palace doors */
export function HallOutside() { return <mesh position={[0, 12, 70]}><planeGeometry args={[200, 80]} /><meshBasicMaterial color="#1a2250" fog={false} /></mesh>; }
export { stoneTex, woodTex };
