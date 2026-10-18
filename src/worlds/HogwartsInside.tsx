import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { rnd, pickOf, house, radialTex, stoneTex, woodTex, ceilingTex, starWindowTex } from './hpUtil';

/* ================= Hogwarts: indoor areas (great hall, common room, the chamber) ================= */

/** translucent ghosts drifting around */
function Ghosts({ n = 3, cx = 0, cz = -14, bx = 6, bz = 10, y = 3.6 }: { n?: number; cx?: number; cz?: number; bx?: number; bz?: number; y?: number }) {
  const g = useRef<THREE.Group[]>([]), G = useMemo(() => Array.from({ length: n }, () => ({ ph: rnd(0, 6.3), sp: rnd(0.12, 0.22), s: rnd(0.95, 1.3) })), [n]);
  useFrame(({ clock }) => { const T = clock.elapsedTime; g.current.forEach((o, i) => { if (!o) return; const p = G[i], a = T * p.sp + p.ph, x = cx + Math.sin(a) * bx, z = cz + Math.cos(a * 0.8) * bz; o.position.set(x, y + Math.sin(T * 0.6 + p.ph) * 0.45, z); o.rotation.y = Math.atan2(Math.cos(a) * bx, -Math.sin(a * 0.8) * bz * 0.8) + Math.PI; }); });
  const m = <meshBasicMaterial color="#cfe0ff" transparent opacity={0.34} depthWrite={false} side={THREE.DoubleSide} />;
  return <>{G.map((p, i) => <group key={i} ref={o => { if (o) g.current[i] = o; }} scale={p.s}>
    <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.28, 0.06, 1.3, 12, 1, true]} />{m}</mesh>
    <mesh position={[0, 0.82, 0]}><sphereGeometry args={[0.2, 12, 10]} />{m}</mesh>
    <mesh position={[0, 0.66, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.05, 6, 14]} />{m}</mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.3, 0.32, 0.1]} rotation={[0.9, 0, s * 0.5]}><capsuleGeometry args={[0.05, 0.38, 3, 6]} />{m}</mesh>)}
    {[-1, 1].map(s => <mesh key={`e${s}`} position={[s * 0.07, 0.85, 0.17]}><sphereGeometry args={[0.025, 6, 5]} /><meshBasicMaterial color="#202840" /></mesh>)}
    <mesh position={[0, 0.66, 0]} scale={2.4}><sphereGeometry args={[0.3, 8, 6]} /><meshBasicMaterial color="#aac4ff" transparent opacity={0.08} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
  </group>)}</>;
}

/** hundreds of candles hanging in mid-air, bobbing and flickering */
function FloatingCandles({ n = 140, box = [-7.5, 7.5, 5.5, 12, -30, 4] as number[] }) {
  const wax = useRef<THREE.InstancedMesh>(null!), fl = useRef<THREE.InstancedMesh>(null!), halo = useRef<THREE.InstancedMesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []);
  const C = useMemo(() => Array.from({ length: n }, () => ({ x: rnd(box[0], box[1]), y: rnd(box[2], box[3]), z: rnd(box[4], box[5]), ph: rnd(0, 6.3), s: rnd(0.8, 1.3) })), [n, box]);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime;
    C.forEach((c, i) => { const y = c.y + Math.sin(T * 0.7 + c.ph) * 0.18, f = 0.8 + 0.25 * Math.sin(T * 9 + c.ph * 3);
      dummy.rotation.set(0, 0, 0); dummy.position.set(c.x, y, c.z); dummy.scale.set(0.09 * c.s, 0.45 * c.s, 0.09 * c.s); dummy.updateMatrix(); wax.current.setMatrixAt(i, dummy.matrix);
      dummy.position.set(c.x, y + 0.3 * c.s, c.z); dummy.scale.set(0.055 * f, 0.12 * f, 0.055 * f); dummy.updateMatrix(); fl.current.setMatrixAt(i, dummy.matrix);
      dummy.position.set(c.x, y + 0.3 * c.s, c.z); dummy.scale.setScalar(0.5 * f); dummy.updateMatrix(); halo.current.setMatrixAt(i, dummy.matrix); });
    [wax, fl, halo].forEach(r => { r.current.instanceMatrix.needsUpdate = true; });
  });
  return (<>
    <instancedMesh ref={wax} args={[undefined, undefined, n]} frustumCulled={false}><cylinderGeometry args={[1, 1, 1, 8]} /><meshStandardMaterial color="#f4ecd4" emissive="#aa8a50" emissiveIntensity={0.4} /></instancedMesh>
    <instancedMesh ref={fl} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffd070" /></instancedMesh>
    <instancedMesh ref={halo} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffb040" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} /></instancedMesh>
  </>);
}

/* ---------------- the Great Hall ---------------- */
export function GreatHall({ winter }: { winter: boolean }) {
  const dome = useRef<THREE.Mesh>(null!), flames = useRef<THREE.Mesh[]>([]), ban = useRef<THREE.Mesh[]>([]), snow = useRef<THREE.InstancedMesh>(null!);
  const body = useRef<THREE.InstancedMesh>(null!), head = useRef<THREE.InstancedMesh>(null!), plates = useRef<THREE.InstancedMesh>(null!), cups = useRef<THREE.InstancedMesh>(null!), food = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []), tmp = useMemo(() => new THREE.Color(), []);
  const seats = useMemo(() => { const out: { x: number; z: number; ry: number; ph: number; hair: string; skin: string; cloth: string }[] = []; for (const tx of [-6.3, -3.4, 3.4, 6.3]) for (const side of [-1, 1]) for (let k = 0; k < 13; k++) if (Math.random() < 0.7) out.push({ x: tx + side * 1.15, z: -3.2 - k * 2.05, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2, ph: rnd(0, 6.3), hair: pickOf(['#1c1512', '#4a3020', '#7a4a34', '#caa86a', '#8a8a8a']), skin: pickOf(['#f3cfae', '#e3b48c', '#c88a5c', '#8a5a3a', '#edc3a0']), cloth: '#16161e' }); return out; }, []);
  const set = useMemo(() => { const out: [number, number, number][] = []; for (const tx of [-6.3, -3.4, 3.4, 6.3]) for (const side of [-1, 1]) for (let k = 0; k < 13; k++) out.push([tx + side * 0.38, 1.02, -3.2 - k * 2.05]); return out; }, []);
  const F = useMemo(() => Array.from({ length: 70 }, () => ({ x: rnd(-7, 7), y: rnd(6, 13), z: rnd(-32, 3), v: rnd(0.4, 0.9), ph: rnd(0, 6.3) })), []);
  const staff = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: -6 + i * 1.5, c: pickOf(['#3a2a5a', '#2a3a5a', '#4a2a3a', '#1a3a3a', '#5a4a2a']) })), []);
  useEffect(() => {
    seats.forEach((s, i) => { body.current.setColorAt(i, tmp.set(s.cloth)); head.current.setColorAt(i, tmp.set(s.skin)); });
    [body, head].forEach(r => { if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
    set.forEach((p, i) => { dummy.rotation.set(0, 0, 0); dummy.position.set(p[0], p[1], p[2]); dummy.scale.set(0.2, 0.025, 0.2); dummy.updateMatrix(); plates.current.setMatrixAt(i, dummy.matrix); dummy.position.set(p[0] + 0.28, p[1] + 0.11, p[2] + 0.1); dummy.scale.set(0.05, 0.11, 0.05); dummy.updateMatrix(); cups.current.setMatrixAt(i, dummy.matrix); });
    for (let i = 0; i < 100; i++) { dummy.position.set(pickOf([-6.3, -3.4, 3.4, 6.3]) + rnd(-0.3, 0.3), 1.08, rnd(-28, -3)); dummy.scale.set(rnd(0.1, 0.24), rnd(0.06, 0.12), rnd(0.1, 0.24)); dummy.updateMatrix(); food.current.setMatrixAt(i, dummy.matrix); food.current.setColorAt(i, tmp.set(pickOf(['#e8761a', '#8a4a24', '#d8b050', '#6aa84a', '#c83a3a', '#f0e0b0']))); }
    [plates, cups, food].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, [seats, set, dummy, tmp]);
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05); const T = clock.elapsedTime;
    if (dome.current) dome.current.rotation.y = T * 0.004;
    flames.current.forEach((f, i) => { if (f) f.scale.set(0.8 + 0.2 * Math.sin(T * 9 + i * 2), 0.9 + 0.35 * Math.sin(T * 11 + i), 1); });
    ban.current.forEach((b, i) => { if (b) b.rotation.z = Math.sin(T * 0.8 + i) * 0.03; });
    seats.forEach((s, i) => { dummy.position.set(s.x, 0.62 + Math.sin(T * 0.9 + s.ph) * 0.012, s.z); dummy.rotation.set(0, s.ry, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); body.current.setMatrixAt(i, dummy.matrix); dummy.position.set(s.x, 1.32 + Math.sin(T * 0.9 + s.ph) * 0.012 + Math.max(0, Math.sin(T * 0.5 + s.ph * 3)) ** 8 * 0.04, s.z); dummy.updateMatrix(); head.current.setMatrixAt(i, dummy.matrix); }); body.current.instanceMatrix.needsUpdate = true; head.current.instanceMatrix.needsUpdate = true;
    if (winter && snow.current) { F.forEach((f, i) => { f.y -= f.v * dt; if (f.y < 5) { f.y = 13; f.x = rnd(-7, 7); f.z = rnd(-32, 3); } dummy.rotation.set(0, 0, 0); dummy.position.set(f.x + Math.sin(T + f.ph) * 0.3, f.y, f.z); dummy.scale.setScalar(0.04); dummy.updateMatrix(); snow.current.setMatrixAt(i, dummy.matrix); }); snow.current.instanceMatrix.needsUpdate = true; }
  });
  const banners = [[house.red, house.gold], [house.yellow, house.black], [house.blue, house.bronze], [house.green, house.silver]];
  return (<>
    <mesh ref={dome} position={[0, 14, -12]} scale={[22, 12, 40]}><sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial map={ceilingTex()} side={THREE.BackSide} fog={false} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -14]} receiveShadow><planeGeometry args={[17, 50]} /><meshStandardMaterial map={stoneTex('#5a554e', '#4a463f', [5, 14])} roughness={0.85} /></mesh>
    {[-8.6, 8.6].map(x => <mesh key={x} position={[x, 7, -14]}><boxGeometry args={[0.6, 14, 50]} /><meshStandardMaterial map={stoneTex('#6a655c', '#5a554c', [16, 4])} roughness={1} /></mesh>)}
    <mesh position={[0, 8, -37]}><boxGeometry args={[18, 16, 0.6]} /><meshStandardMaterial map={stoneTex('#6a655c', '#5a554c', [4, 3])} roughness={1} /></mesh>
    {/* tall gothic windows with torches between them */}
    {[-1, 1].map(sd => Array.from({ length: 6 }, (_, i) => <group key={`${sd}${i}`} position={[sd * 8.25, 0, -2 - i * 6.5]} rotation={[0, -sd * Math.PI / 2, 0]}>
      <mesh position={[0, 6.2, 0]}><planeGeometry args={[2.3, 6]} /><meshBasicMaterial map={starWindowTex()} /></mesh>
      <mesh position={[0, 9.2, 0]}><circleGeometry args={[1.15, 20, 0, Math.PI]} /><meshBasicMaterial color="#1a2a6a" /></mesh>
      <mesh position={[0, 6.2, 0.02]}><boxGeometry args={[0.1, 6, 0.06]} /><meshStandardMaterial color="#2a2a30" /></mesh>
      <mesh position={[3.2, 3.2, 0.1]}><cylinderGeometry args={[0.05, 0.05, 0.5, 6]} /><meshStandardMaterial color="#2a2a30" /></mesh>
      <mesh ref={m => { if (m) flames.current[(sd > 0 ? 0 : 6) + i] = m; }} position={[3.2, 3.65, 0.1]}><coneGeometry args={[0.13, 0.4, 8]} /><meshBasicMaterial color="#ffb040" /></mesh>
      <mesh position={[3.2, 3.65, 0.1]}><sphereGeometry args={[0.7, 8, 6]} /><meshBasicMaterial color="#ffa030" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    </group>))}
    {/* the four long tables with benches, plates, goblets and the feast */}
    {[-6.3, -3.4, 3.4, 6.3].map(x => <group key={x}><mesh position={[x, 0.5, -16]}><boxGeometry args={[1.2, 1, 27]} /><meshStandardMaterial map={woodTex([1, 6])} roughness={0.8} /></mesh><mesh position={[x, 1.0, -16]}><boxGeometry args={[1.5, 0.08, 27.6]} /><meshStandardMaterial color="#5a3a24" roughness={0.7} /></mesh>{[-1, 1].map(s => <mesh key={s} position={[x + s * 1.15, 0.3, -16]}><boxGeometry args={[0.45, 0.6, 27]} /><meshStandardMaterial color="#4a2e1c" roughness={0.9} /></mesh>)}</group>)}
    <instancedMesh ref={plates} args={[undefined, undefined, set.length]} frustumCulled={false}><cylinderGeometry args={[1, 1, 1, 14]} /><meshStandardMaterial color="#e8c050" metalness={0.5} roughness={0.3} emissive="#7a5a10" emissiveIntensity={0.35} /></instancedMesh>
    <instancedMesh ref={cups} args={[undefined, undefined, set.length]} frustumCulled={false}><cylinderGeometry args={[1, 0.7, 1, 8]} /><meshStandardMaterial color="#e8c050" metalness={0.5} roughness={0.3} emissive="#7a5a10" emissiveIntensity={0.35} /></instancedMesh>
    <instancedMesh ref={food} args={[undefined, undefined, 100]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial roughness={0.8} /></instancedMesh>
    <instancedMesh ref={body} args={[undefined, undefined, seats.length]} frustumCulled={false}><capsuleGeometry args={[0.2, 0.4, 4, 8]} /><meshStandardMaterial roughness={0.9} /></instancedMesh>
    <instancedMesh ref={head} args={[undefined, undefined, seats.length]} frustumCulled={false}><sphereGeometry args={[0.14, 10, 8]} /><meshStandardMaterial roughness={0.8} /></instancedMesh>
    {/* the staff dais, a golden chair and the four house banners */}
    <mesh position={[0, 0.3, -33]}><boxGeometry args={[16, 0.6, 5]} /><meshStandardMaterial color="#4a2e1c" roughness={0.9} /></mesh>
    <mesh position={[0, 1.75, -32]}><boxGeometry args={[12, 0.1, 1.4]} /><meshStandardMaterial color="#5a3a24" /></mesh>
    {staff.map((s, i) => <group key={i} position={[s.x, 0.6, -33.2]}><mesh position={[0, 0.7, 0]}><capsuleGeometry args={[0.25, 0.7, 4, 8]} /><meshStandardMaterial color={s.c} /></mesh><mesh position={[0, 1.5, 0]}><sphereGeometry args={[0.16, 10, 8]} /><meshStandardMaterial color="#e8c4a0" /></mesh>{i % 2 === 0 && <mesh position={[0, 1.85, 0]}><coneGeometry args={[0.2, 0.55, 8]} /><meshStandardMaterial color={s.c} /></mesh>}</group>)}
    <mesh position={[0, 1.9, -34.2]}><boxGeometry args={[0.9, 2.6, 0.3]} /><meshStandardMaterial color="#e8c050" metalness={0.5} roughness={0.35} emissive="#7a5a10" emissiveIntensity={0.3} /></mesh>
    {banners.map(([c1, c2], i) => <group key={i} position={[-5.4 + i * 3.6, 10.2, -36.5]}><mesh ref={m => { if (m) ban.current[i] = m; }} position={[0, -2.6, 0]}><planeGeometry args={[2, 5.4]} /><meshStandardMaterial color={c1} side={THREE.DoubleSide} roughness={0.9} emissive={c1} emissiveIntensity={0.2} /></mesh><mesh position={[0, -2.2, 0.02]}><planeGeometry args={[0.7, 3]} /><meshBasicMaterial color={c2} side={THREE.DoubleSide} /></mesh></group>)}
    <FloatingCandles />
    <Ghosts n={3} cx={0} cz={-14} bx={5} bz={14} y={3.8} />
    {winter && <instancedMesh ref={snow} args={[undefined, undefined, 70]} frustumCulled={false}><sphereGeometry args={[1, 5, 4]} /><meshBasicMaterial color="#ffffff" /></instancedMesh>}
  </>);
}

/* ---------------- the cosy common room: fireplace, armchairs, a spiral stair ---------------- */
export function CommonRoom({ winter: _winter }: { winter: boolean }) {
  const fire = useRef<THREE.Mesh[]>([]), ember = useRef<THREE.InstancedMesh>(null!), cat = useRef<THREE.Group>(null!), steps = useRef<THREE.InstancedMesh>(null!), spines = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []), tmp = useMemo(() => new THREE.Color(), []);
  const E = useMemo(() => Array.from({ length: 50 }, () => ({ x: rnd(-0.7, 0.7), y: rnd(0, 3), v: rnd(0.5, 1.4), ph: rnd(0, 6.3) })), []);
  useEffect(() => {
    for (let i = 0; i < 26; i++) { const a = i * 0.5; dummy.position.set(-6.2 + Math.cos(a) * 1.2, 0.3 + i * 0.28, -5 + Math.sin(a) * 1.2); dummy.rotation.set(0, -a, 0); dummy.scale.set(1.3, 0.1, 0.5); dummy.updateMatrix(); steps.current.setMatrixAt(i, dummy.matrix); }
    steps.current.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 90; i++) { dummy.position.set(-7.4 + (i % 30) * 0.17 - 3.6 + 3.6, 1.2 + Math.floor(i / 30) * 1.4 + 0.5, -10.3); dummy.scale.set(0.12, 0.7, 0.4); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); spines.current.setMatrixAt(i, dummy.matrix); spines.current.setColorAt(i, tmp.set(pickOf(['#8a1c1c', '#c8a040', '#2a4a8a', '#3a6a3a', '#5a3a6a', '#a86a3a']))); }
    spines.current.instanceMatrix.needsUpdate = true; if (spines.current.instanceColor) spines.current.instanceColor.needsUpdate = true;
  }, [dummy, tmp]);
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05); const T = clock.elapsedTime;
    fire.current.forEach((f, i) => { if (f) { f.scale.set(0.85 + 0.2 * Math.sin(T * 7 + i * 2), 0.8 + 0.4 * Math.sin(T * 10 + i * 1.3), 1); f.position.x = (i - 1) * 0.28 + Math.sin(T * 5 + i) * 0.03; } });
    E.forEach((e, i) => { e.y += e.v * dt; if (e.y > 3.2) e.y = 0; dummy.position.set(e.x + Math.sin(T * 2 + e.ph) * 0.25, 0.8 + e.y, -10.2); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.03 * (1 - e.y / 3.4)); dummy.updateMatrix(); ember.current.setMatrixAt(i, dummy.matrix); }); ember.current.instanceMatrix.needsUpdate = true;
    if (cat.current) { cat.current.scale.y = 1 + Math.sin(T * 1.4) * 0.025; cat.current.children[1].rotation.z = Math.sin(T * 1.8) * 0.4; }
  });
  const stone = stoneTex('#6a6256', '#5a5246', [5, 3]);
  return (<>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow><circleGeometry args={[9, 40]} /><meshStandardMaterial map={woodTex([5, 5])} roughness={0.85} /></mesh>
    <mesh position={[0, 5, -2]}><cylinderGeometry args={[9, 9, 10, 36, 1, true, Math.PI / 2, Math.PI]} /><meshStandardMaterial map={stone} roughness={1} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 10.2, -2]}><cylinderGeometry args={[9.4, 9, 0.5, 36]} /><meshStandardMaterial color="#3a2a1c" roughness={1} /></mesh>
    {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[0, 9.7, -2]} rotation={[0, (i * Math.PI) / 7, 0]}><boxGeometry args={[18, 0.35, 0.4]} /><meshStandardMaterial color="#4a2e1c" /></mesh>)}
    {/* fireplace */}
    <group position={[0, 0, -10.4]}>
      <mesh position={[-1.9, 1.9, 0]}><boxGeometry args={[0.8, 3.8, 1]} /><meshStandardMaterial map={stone} /></mesh><mesh position={[1.9, 1.9, 0]}><boxGeometry args={[0.8, 3.8, 1]} /><meshStandardMaterial map={stone} /></mesh>
      <mesh position={[0, 3.9, 0]}><boxGeometry args={[4.6, 0.8, 1.1]} /><meshStandardMaterial map={stone} /></mesh><mesh position={[0, 1.7, -0.3]}><boxGeometry args={[3, 3.2, 0.3]} /><meshStandardMaterial color="#14100c" /></mesh>
      {[0, 1, 2].map(i => <mesh key={i} ref={m => { if (m) fire.current[i] = m; }} position={[(i - 1) * 0.28, 0.9, -0.1]}><coneGeometry args={[0.45 - Math.abs(i - 1) * 0.1, 1.5, 10]} /><meshBasicMaterial color={i === 1 ? '#ffd860' : '#ff7a20'} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>)}
      <mesh position={[0, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 1.6, 8]} /><meshStandardMaterial color="#3a2414" /></mesh>
      <mesh position={[0, 1.3, 0.2]}><planeGeometry args={[4.2, 3]} /><meshBasicMaterial map={radialTex('rgba(255,150,60,.5)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <mesh position={[0, 6.2, 0.1]}><boxGeometry args={[2.6, 3.2, 0.12]} /><meshStandardMaterial color="#c8a050" metalness={0.4} roughness={0.4} /></mesh><mesh position={[0, 6.2, 0.18]}><planeGeometry args={[2.3, 2.9]} /><meshBasicMaterial map={starWindowTex()} /></mesh>
    </group>
    <instancedMesh ref={ember} args={[undefined, undefined, 50]} frustumCulled={false}><sphereGeometry args={[1, 5, 4]} /><meshBasicMaterial color="#ffb040" blending={THREE.AdditiveBlending} transparent /></instancedMesh>
    {/* arched windows onto the night, banners, bookshelf */}
    {[-1, 1].map(sd => <group key={sd} position={[sd * 8.7, 0, -5.5]} rotation={[0, -sd * Math.PI / 2, 0]}><mesh position={[0, 4.6, 0]}><planeGeometry args={[1.8, 4.2]} /><meshBasicMaterial map={starWindowTex()} /></mesh><mesh position={[0, 6.7, 0]}><circleGeometry args={[0.9, 16, 0, Math.PI]} /><meshBasicMaterial color="#1a2a6a" /></mesh></group>)}
    {[[-5.2, house.red], [5.2, house.red]].map(([x, c], i) => <mesh key={i} position={[x as number, 6, -10.2]}><planeGeometry args={[1.5, 4.2]} /><meshStandardMaterial color={c as string} side={THREE.DoubleSide} emissive={c as string} emissiveIntensity={0.2} /></mesh>)}
    {[-5.2, 5.2].map(x => <mesh key={x} position={[x, 6.2, -10.15]}><planeGeometry args={[0.6, 2.6]} /><meshBasicMaterial color={house.gold} /></mesh>)}
    <mesh position={[5.6, 2.2, -9.9]}><boxGeometry args={[4.2, 4.4, 0.7]} /><meshStandardMaterial color="#4a2e1c" /></mesh>
    <instancedMesh ref={spines} args={[undefined, undefined, 90]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.8} /></instancedMesh>
    {/* armchairs, rug, sleepy cat */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -5.2]}><circleGeometry args={[3.2, 36]} /><meshStandardMaterial color="#8a1c1c" roughness={1} /></mesh><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, -5.2]}><ringGeometry args={[2.3, 2.5, 36]} /><meshBasicMaterial color={house.gold} /></mesh>
    {([[-3.6, -6, 0.9], [3.6, -6, -0.9], [0, -8.1, 0]] as [number, number, number][]).map(([x, z, ry], i) => <group key={i} position={[x, 0, z]} rotation={[0, ry, 0]}>
      <mesh position={[0, 0.4, 0]}><boxGeometry args={[1.3, 0.7, 1.2]} /><meshStandardMaterial color="#8a1c1c" roughness={0.9} /></mesh><mesh position={[0, 1.1, -0.5]}><boxGeometry args={[1.3, 1.1, 0.25]} /><meshStandardMaterial color="#9a2020" roughness={0.9} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.7, 0.75, 0]}><boxGeometry args={[0.2, 0.45, 1.15]} /><meshStandardMaterial color="#7a1818" /></mesh>)}
    </group>)}
    <group ref={cat} position={[-3.6, 0.8, -6]}><mesh scale={[0.28, 0.14, 0.18]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#d8782a" /></mesh><mesh position={[0.28, 0.02, 0]}><capsuleGeometry args={[0.04, 0.3, 3, 6]} /><meshStandardMaterial color="#d8782a" /></mesh><mesh position={[-0.28, 0.08, 0.05]}><sphereGeometry args={[0.1, 8, 6]} /><meshStandardMaterial color="#d8782a" /></mesh></group>
    <mesh position={[-6.2, 3.7, -5]}><cylinderGeometry args={[0.2, 0.2, 7.6, 8]} /><meshStandardMaterial color="#3a2a1c" /></mesh>
    <instancedMesh ref={steps} args={[undefined, undefined, 26]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#6a4a2c" roughness={0.9} /></instancedMesh>
    <FloatingCandles n={22} box={[-6, 6, 5, 8.5, -9, 1]} />
    <Ghosts n={1} cx={0} cz={-5} bx={4} bz={3} y={3.2} />
  </>);
}

/* ---------------- the Chamber: green gloom, serpent pillars, a stone face ---------------- */
export function Chamber() {
  const water = useRef<THREE.MeshStandardMaterial>(null!), mist = useRef<THREE.MeshBasicMaterial[]>([]), rings = useRef<THREE.Mesh[]>([]), eyes = useRef<THREE.MeshBasicMaterial>(null!), drip = useMemo(() => Array.from({ length: 6 }, () => ({ x: rnd(-5, 5), z: rnd(-20, 2), ph: rnd(0, 6) })), []);
  const skin = useMemo(() => { const pts = [new THREE.Vector3(-14, 0.2, -6), new THREE.Vector3(-10, 0.6, -10), new THREE.Vector3(-7, 0.3, -16), new THREE.Vector3(-9, 0.8, -22), new THREE.Vector3(-5, 0.4, -28)]; return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.9, 10, false); }, []);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime;
    if (water.current) water.current.emissiveIntensity = 0.35 + 0.12 * Math.sin(T * 1.3);
    mist.current.forEach((m, i) => { if (m) m.opacity = 0.14 + 0.06 * Math.sin(T * 0.5 + i * 2); });
    rings.current.forEach((r, i) => { if (!r) return; const d = drip[i], u = ((T * 0.5 + d.ph) % 3) / 3; r.position.set(d.x, 0.03, d.z); r.scale.setScalar(0.1 + u * 1.2); (r.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.5; });
    if (eyes.current) eyes.current.color.setHSL(0.38, 1, 0.5 + 0.12 * Math.sin(T * 2.2));
  });
  return (<>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -16]}><planeGeometry args={[40, 60]} /><meshStandardMaterial ref={water} color="#0a2a1e" emissive="#0a5a3a" emissiveIntensity={0.4} roughness={0.05} metalness={0.5} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, -14]}><planeGeometry args={[3.2, 44]} /><meshStandardMaterial map={stoneTex('#4a5a50', '#3a4a40', [1, 14])} roughness={0.9} /></mesh>
    {rings.current && drip.map((_, i) => <mesh key={i} ref={m => { if (m) rings.current[i] = m; }} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.85, 1, 24]} /><meshBasicMaterial color="#9affc8" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}
    {[-1, 1].map(sd => Array.from({ length: 6 }, (_, i) => <group key={`${sd}${i}`} position={[sd * 5.2, 0, -2 - i * 6.2]}>
      <mesh position={[0, 7, 0]} castShadow><cylinderGeometry args={[0.75, 0.9, 14, 12]} /><meshStandardMaterial map={stoneTex('#4a5a50', '#3a4a40', [2, 6])} roughness={1} /></mesh>
      {Array.from({ length: 7 }, (_, j) => <mesh key={j} position={[0, 1.3 + j * 1.7, 0]} rotation={[Math.PI / 2 + 0.25, 0, j * 0.9]}><torusGeometry args={[0.92, 0.17, 6, 16, Math.PI * 1.5]} /><meshStandardMaterial color="#3a5a46" roughness={0.8} emissive="#0a2a1a" emissiveIntensity={0.5} /></mesh>)}
      <mesh position={[0, 14.4, 0]}><cylinderGeometry args={[1.5, 0.75, 0.9, 12]} /><meshStandardMaterial color="#3a4a40" roughness={1} /></mesh>
    </group>))}
    {/* the huge carved face at the end of the hall */}
    <group position={[0, 0, -38]}>
      <mesh position={[0, 12, 0]} scale={[6.5, 9.5, 5]}><sphereGeometry args={[1, 24, 18]} /><meshStandardMaterial color="#4a5a4e" roughness={1} flatShading /></mesh>
      <mesh position={[0, 8, 4.4]} rotation={[0.3, 0, 0]}><coneGeometry args={[1.3, 4, 6]} /><meshStandardMaterial color="#4a5a4e" roughness={1} flatShading /></mesh>
      <mesh position={[0, 4.4, 3]} scale={[3.2, 6.5, 2]}><coneGeometry args={[1, 1, 8]} /><meshStandardMaterial color="#3e4e42" roughness={1} flatShading /></mesh>
      <mesh position={[0, 5.2, 4.7]} scale={[1.9, 1.5, 0.6]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#021208" /></mesh>
      <mesh position={[0, 5.2, 5.1]} scale={[1.5, 1.1, 0.2]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#40ff90" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
      {[-1, 1].map(s => <group key={s}><mesh position={[s * 2.7, 13.6, 4.2]} scale={[1.1, 0.5, 0.6]}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial ref={s > 0 ? eyes : undefined} color="#40ff90" /></mesh><mesh position={[s * 2.7, 14.3, 4.3]} rotation={[0, 0, s * 0.3]} scale={[1.6, 0.35, 0.5]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#3a4a3e" flatShading /></mesh></group>)}
      <mesh position={[0, 11, 0]} scale={[16, 12, 1]}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={radialTex('rgba(60,255,150,.35)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    </group>
    <mesh geometry={skin}><meshStandardMaterial color="#7a9a82" roughness={0.7} flatShading emissive="#1a3a28" emissiveIntensity={0.3} /></mesh>
    {[0, 1, 2].map(i => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.2 + i * 1.2, -14 - i * 8]}><planeGeometry args={[30, 24]} /><meshBasicMaterial ref={m => { if (m) mist.current[i] = m; }} color="#7affc0" transparent opacity={0.14} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}
    {[-1, 1].map(s => <mesh key={s} position={[s * 14, 6, -16]}><boxGeometry args={[0.8, 12, 56]} /><meshStandardMaterial color="#2a362e" roughness={1} /></mesh>)}
  </>);
}
