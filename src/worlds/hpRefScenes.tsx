import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE } from './anchors';
import { rnd, pickOf, radialTex, stoneTex, brickTex, boardTex, skyGradTex, signTex } from './hpUtil';
import { Npc } from './hpRefNpc';
import { Castle3D, Snowfall } from './Hogwarts';

/* ================= OUTDOOR TRAIN SCENES — ported 1:1 from the reference film =================
 * the station + scarlet train + waving crowd, the moving countryside, the high viaduct with Hogwarts across the valley, Hedwig flying alongside.
 * (Only the camera, look and timing live in hpFilm.tsx — also copied one-to-one.) */
export const JV = { dist: 0, biome: 0 };   // journey: distance travelled + which landscape (0 golden fields, 1 snowy mountains, 2 moonlit highlands)
const Z0 = -7.9;                            // the train's centre line
const CAR_X = [3, 11, 19, 27];              // carriage centres (the engine is further along +x, so the train leaves towards the right of the screen)

/* ---------------- smoke / steam puffs that stay in the world while the train drives on ---------------- */
export function Smoke({ n = 44, src, rate = 14, size = 1, color = '#f2f2f6', opacity = 0.5, speedScale = true }: { n?: number; src: (out: THREE.Vector3) => void; rate?: number; size?: number; color?: string; opacity?: number; speedScale?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []), tmp = useMemo(() => new THREE.Vector3(), []);
  const P = useMemo(() => Array.from({ length: n }, () => ({ x: 0, y: -80, z: 0, vx: 0, vy: 0, vz: 0, age: 99, life: 3 })), [n]);
  const acc = useRef(0);
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05); if (!ref.current) return;
    acc.current += dt * rate * (speedScale ? 0.4 + Math.min(1.2, CINE.trainSpeed / 6) : 1);
    while (acc.current >= 1) {
      acc.current -= 1; const q = P.find(p => p.age >= p.life); if (!q) break;
      src(tmp); q.x = tmp.x + rnd(-0.15, 0.15); q.y = tmp.y; q.z = tmp.z + rnd(-0.15, 0.15); q.vx = rnd(-0.5, 0.2); q.vy = rnd(1.2, 2.4); q.vz = rnd(-0.2, 0.3); q.age = 0; q.life = rnd(2.2, 4);
    }
    P.forEach((q, i) => {
      q.age += dt; const u = q.age / q.life;
      if (u >= 1) { dummy.position.set(0, -80, 0); dummy.scale.setScalar(0.0001); }
      else { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy *= 0.992; dummy.position.set(q.x, q.y, q.z); dummy.scale.setScalar(size * (0.35 + q.age * 0.55) * Math.pow(1 - u, 0.5)); }
      dummy.updateMatrix(); ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} /></instancedMesh>;
}

/* ---------------- the scarlet steam train (drives along +x; CINE.trainX moves it) ---------------- */
export function TrainRig({ skipCar = -1 }: { skipCar?: number }) {
  const grp = useRef<THREE.Group>(null!), wheels = useRef<THREE.Group[]>([]), win = useRef<THREE.InstancedMesh>(null!), lamp = useRef<THREE.MeshBasicMaterial>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const W = useMemo(() => { const out: [number, number][] = []; CAR_X.forEach((cx, c) => [-3, -1.9, 1.9, 3].forEach(o => out.push([cx + o, c]))); return out; }, []);
  useEffect(() => {
    W.forEach(([x, c], i) => { dummy.position.set(x, c === skipCar ? -90 : 1.7, Z0 + 1.22); dummy.scale.set(0.8, 0.8, 0.05); dummy.updateMatrix(); win.current.setMatrixAt(i, dummy.matrix); });
    win.current.instanceMatrix.needsUpdate = true;
  }, [W, skipCar, dummy]);
  useFrame(({ clock }) => {
    if (!grp.current) return;
    grp.current.position.x = CINE.trainX;
    const a = -(CINE.trainX + JV.dist) / 0.5; wheels.current.forEach(w => { if (w) w.rotation.z = a; });
    if (lamp.current) lamp.current.color.setHSL(0.12, 0.9, 0.7 + 0.05 * Math.sin(clock.elapsedTime * 7));
  });
  const red = '#7a1420', cream = '#e8dcc0', dark = '#17171c';
  const wheelSets: [number, number, number][] = [];   // x, radius, z-side
  CAR_X.forEach(cx => [-2.9, -1.8, 1.8, 2.9].forEach(o => [Z0 + 1.1, Z0 - 1.1].forEach(z => wheelSets.push([cx + o, 0.45, z]))));
  [39.5, 42.2, 44.9].forEach(x => [Z0 + 1.2, Z0 - 1.2].forEach(z => wheelSets.push([x, 0.9, z])));
  [31.8, 33.6, 35.4].forEach(x => [Z0 + 1.1, Z0 - 1.1].forEach(z => wheelSets.push([x, 0.45, z])));
  return (<>
    <group ref={grp}>
      {CAR_X.map((cx, c) => c === skipCar ? null : <group key={c} position={[cx, 0, Z0]}>
        <mesh position={[0, 1.25, 0]}><boxGeometry args={[7.6, 2.9, 2.4]} /><meshStandardMaterial color={red} roughness={0.55} metalness={0.15} emissive="#2a0508" emissiveIntensity={0.25} /></mesh>
        <mesh position={[0, 2.75, 0]}><boxGeometry args={[7.7, 0.3, 2.6]} /><meshStandardMaterial color={dark} roughness={0.7} /></mesh>
        <mesh position={[0, 2.35, 0]}><boxGeometry args={[7.65, 0.5, 2.45]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh>
        <mesh position={[0, 0.55, 1.215]}><boxGeometry args={[7.6, 0.07, 0.03]} /><meshBasicMaterial color="#d8b050" /></mesh>
        <mesh position={[0, 0.9, 1.2]}><boxGeometry args={[1.1, 2.2, 0.1]} /><meshStandardMaterial color="#3a1f12" emissive="#6a3a1a" emissiveIntensity={0.6} /></mesh>
        <mesh position={[0, -0.28, 1.55]}><boxGeometry args={[1.2, 0.12, 0.5]} /><meshStandardMaterial color="#5a5a64" /></mesh>
        <mesh position={[0, 1.25, -1.0]}><boxGeometry args={[7.2, 2.6, 0.1]} /><meshStandardMaterial color="#5a0e18" /></mesh>
      </group>)}
      {/* coal tender */}
      <mesh position={[33.6, 1.05, Z0]}><boxGeometry args={[4.2, 2.1, 2.4]} /><meshStandardMaterial color="#14141a" roughness={0.7} /></mesh>
      <mesh position={[33.6, 2.2, Z0]}><boxGeometry args={[3.8, 0.3, 2.0]} /><meshStandardMaterial color="#0a0a0c" roughness={1} /></mesh>
      {/* locomotive */}
      <mesh position={[37.6, 1.7, Z0]}><boxGeometry args={[3, 3.4, 2.5]} /><meshStandardMaterial color="#8a1414" roughness={0.5} /></mesh>
      <mesh position={[37.6, 3.5, Z0]}><boxGeometry args={[3.4, 0.28, 2.9]} /><meshStandardMaterial color={dark} /></mesh>
      <mesh position={[37.55, 2.2, Z0 + 1.27]}><planeGeometry args={[1.3, 1.0]} /><meshBasicMaterial color="#ffcf80" /></mesh>
      <mesh position={[42.2, 1.75, Z0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.15, 1.15, 8, 22]} /><meshStandardMaterial color="#a81c1c" roughness={0.35} metalness={0.25} emissive="#3a0808" emissiveIntensity={0.3} /></mesh>
      {[39.4, 41, 43].map(x => <mesh key={x} position={[x, 1.75, Z0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.18, 1.18, 0.12, 22]} /><meshStandardMaterial color="#d8b050" metalness={0.6} roughness={0.3} /></mesh>)}
      <mesh position={[46, 1.75, Z0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.16, 1.16, 0.9, 22]} /><meshStandardMaterial color={dark} roughness={0.6} /></mesh>
      <mesh position={[45, 3.5, Z0]}><cylinderGeometry args={[0.38, 0.38, 1.5, 10]} /><meshStandardMaterial color={dark} /></mesh>
      <mesh position={[45, 4.35, Z0]}><cylinderGeometry args={[0.62, 0.38, 0.4, 10]} /><meshStandardMaterial color={dark} /></mesh>
      <mesh position={[42, 3.1, Z0]}><sphereGeometry args={[0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d8b050" metalness={0.5} roughness={0.3} /></mesh>
      <mesh position={[46.55, 1.75, Z0]}><sphereGeometry args={[0.3, 10, 8]} /><meshBasicMaterial ref={lamp} color="#ffe6a0" /></mesh>
      <mesh position={[48.5, 1.75, Z0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[4.5, 2.4]} /><meshBasicMaterial map={radialTex('rgba(255,230,160,.55)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <mesh position={[47, 0.2, Z0]} rotation={[0, 0, -0.45]}><boxGeometry args={[1.4, 0.5, 2.1]} /><meshStandardMaterial color="#8a1414" /></mesh>
      {wheelSets.map(([x, r, z], k) => <group key={k} ref={g => { if (g) wheels.current[k] = g; }} position={[x, -0.9 + r, z]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r, 0.16, 16]} /><meshStandardMaterial color="#0c0c10" roughness={0.5} metalness={0.4} /></mesh>
        <mesh position={[0, 0, z > Z0 ? 0.1 : -0.1]}><boxGeometry args={[r * 1.6, 0.07, 0.04]} /><meshStandardMaterial color="#d8d8e0" metalness={0.5} /></mesh>
      </group>)}
      <instancedMesh ref={win} args={[undefined, undefined, W.length]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#ffd890" /></instancedMesh>
    </group>
    <Smoke src={o => o.set(45 + CINE.trainX, 4.7, Z0)} rate={16} size={1.15} />
    <Smoke n={28} src={o => o.set(CINE.trainX + 4 + Math.random() * 40, -0.55, Z0 + 1.5)} rate={7} size={0.9} color="#e6e8f0" opacity={0.28} speedScale={false} />
  </>);
}

/* ---------------- the station: platform, gateway with the 9¾ board, roof, crowd, countryside beyond ---------------- */
export function Station({ variant = 'kings', skipCar = -1, waveAt }: { variant?: 'kings' | 'hogsmeade'; skipCar?: number; waveAt?: [number, number] }) {
  const kings = variant === 'kings';
  const board = useRef<THREE.Group>(null!), halo = useRef<THREE.MeshBasicMaterial>(null!), wall = useRef<THREE.MeshStandardMaterial>(null!), portal = useRef<THREE.MeshBasicMaterial>(null!), ring = useRef<THREE.Mesh>(null!), spark = useRef<THREE.InstancedMesh>(null!), lampG = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const SP = useMemo(() => Array.from({ length: 34 }, () => ({ a: rnd(0, 6.3), r: rnd(1, 3.6), y: rnd(-0.8, 0.8), s: rnd(0.4, 1.1), v: rnd(0.4, 1.2) })), []);
  const lamps = useMemo(() => Array.from({ length: 12 }, (_, i) => -34 + i * 8.5), []);
  const crowd = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ x: -9 + i * 3.3 + rnd(-1, 1), z: rnd(2.2, 9), yaw: rnd(-1, 1) + (i % 2 ? 0.8 : -0.8), robe: pickOf(['#3a4a6a', '#6a3a3a', '#4a5a3a', '#5a4a6a', '#7a6a4a', '#2a2a3a', '#8a5a4a']), hair: pickOf(['#2a1c14', '#6a4426', '#b88a4a', '#1a1a1a', '#8a8a8e']), skin: pickOf(['#e8c4a0', '#d8a888', '#f0d4bc', '#b88a68']) })), []);
  const trees = useMemo(() => Array.from({ length: 70 }, () => ({ x: rnd(62, 440), z: Math.random() < 0.75 ? rnd(-46, -16) : rnd(8, 18), h: rnd(4, 9) })), []);
  const hills = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: -420 + i * 40 + rnd(-10, 10), z: rnd(-150, -80), r: rnd(30, 60), h: rnd(26, 70) })), []);
  useEffect(() => { lamps.forEach((x, i) => { dummy.position.set(x, 4.3, -5.6); dummy.scale.setScalar(1); dummy.updateMatrix(); lampG.current.setMatrixAt(i, dummy.matrix); }); lampG.current.instanceMatrix.needsUpdate = true; }, [lamps, dummy]);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime, f = CINE.flash, o = CINE.doorOpen;
    if (board.current) { const s = f <= 0.001 ? 0.001 : (f * f * (3 - 2 * f)) * (1 + 0.14 * Math.sin(Math.min(1, f) * Math.PI)); board.current.scale.setScalar(s); board.current.position.y = 6.55 + Math.sin(T * 1.4) * 0.03; board.current.rotation.z = Math.sin(T * 0.9) * 0.012; }
    if (halo.current) halo.current.opacity = Math.min(1, f) * (0.55 + 0.15 * Math.sin(T * 3));
    if (wall.current) { wall.current.opacity = 1 - o; wall.current.transparent = true; }
    if (portal.current) portal.current.opacity = Math.min(0.9, o * 1.4) * (0.7 + 0.3 * Math.sin(T * 6));
    if (ring.current) { const s = 1 + 0.25 * Math.sin(T * 3) * o; ring.current.scale.set(s, s, 1); ring.current.visible = o > 0.02; }
    if (spark.current) { SP.forEach((s, i) => { const a = s.a + T * s.v; dummy.position.set(-13 + Math.cos(a) * s.r * 1.3, 6.55 + s.y * 1.2 + Math.sin(T * 2 + i) * 0.2, 1.5 + Math.sin(a) * 0.5); dummy.scale.setScalar(f > 0.05 ? 0.05 * s.s * (0.6 + 0.4 * Math.sin(T * 6 + i)) : 0.0001); dummy.updateMatrix(); spark.current.setMatrixAt(i, dummy.matrix); }); spark.current.instanceMatrix.needsUpdate = true; }
  });
  const snow = !kings;
  return (<>
    {/* platform deck + the far platform */}
    <mesh position={[10, -0.45, 2.8]}><boxGeometry args={[150, 0.9, 18]} /><meshStandardMaterial map={stoneTex('#6c665c', '#5a5548', [40, 5])} roughness={0.9} /></mesh>
    <mesh position={[10, 0.01, -6.0]}><boxGeometry args={[150, 0.02, 0.16]} /><meshBasicMaterial color="#e8c840" /></mesh>
    <mesh position={[10, -0.45, -20]}><boxGeometry args={[150, 0.9, 11]} /><meshStandardMaterial map={stoneTex('#5a564e', '#4a463f', [40, 3])} roughness={0.9} /></mesh>
    {snow && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, 0.03, 2.8]}><planeGeometry args={[150, 18]} /><meshStandardMaterial color="#f2f6ff" roughness={1} transparent opacity={0.8} depthWrite={false} /></mesh>}
    {/* track bed, rails, sleepers */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, -0.92, -11.5]}><planeGeometry args={[400, 9]} /><meshStandardMaterial color="#2a2622" roughness={1} /></mesh>
    {[Z0 + 1.1, Z0 - 1.1].map(z => <mesh key={z} position={[10, -0.82, z]}><boxGeometry args={[400, 0.1, 0.12]} /><meshStandardMaterial color="#7a7a86" metalness={0.5} roughness={0.4} /></mesh>)}
    {Array.from({ length: 120 }, (_, i) => <mesh key={i} position={[-60 + i * 4, -0.86, Z0]}><boxGeometry args={[0.3, 0.1, 3.4]} /><meshStandardMaterial color="#3a2a1c" roughness={1} /></mesh>)}
    {/* iron roof ribs + hanging lamps */}
    {Array.from({ length: 13 }, (_, i) => <mesh key={i} position={[-40 + i * 9, 0, -6]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[17, 0.2, 6, 30, Math.PI]} /><meshStandardMaterial color="#17171f" roughness={0.6} metalness={0.4} /></mesh>)}
    {[-10.5, 10.5].map(z => <mesh key={z} position={[10, 12.5, -6 + z * 0.55]}><boxGeometry args={[130, 0.25, 0.25]} /><meshStandardMaterial color="#17171f" /></mesh>)}
    {lamps.map(x => <group key={x} position={[x, 0, -5.6]}><mesh position={[0, 2.1, 0]}><cylinderGeometry args={[0.05, 0.07, 4.2, 8]} /><meshStandardMaterial color="#14141c" /></mesh></group>)}
    <instancedMesh ref={lampG} args={[undefined, undefined, 12]} frustumCulled={false}><sphereGeometry args={[0.28, 10, 8]} /><meshBasicMaterial color="#ffe0a0" /></instancedMesh>
    {lamps.map(x => <mesh key={`h${x}`} position={[x, 4.3, -5.6]}><planeGeometry args={[3, 3]} /><meshBasicMaterial map={radialTex('rgba(255,220,150,.5)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}
    {/* platform 9¾ gateway */}
    {kings && <group>
      {[-15.1, -10.9].map(x => <mesh key={x} position={[x, 3.6, 1]}><boxGeometry args={[1.4, 7.2, 1.6]} /><meshStandardMaterial map={brickTex([1, 4])} roughness={1} /></mesh>)}
      <mesh position={[-13, 7.5, 1]}><boxGeometry args={[6.6, 0.9, 1.7]} /><meshStandardMaterial map={brickTex([4, 1])} roughness={1} /></mesh>
      <mesh position={[-15.1, 5.2, 1.82]}><planeGeometry args={[1.3, 0.8]} /><meshBasicMaterial map={signTex('9', '#10241c')} /></mesh>
      <mesh position={[-10.9, 5.2, 1.82]}><planeGeometry args={[1.3, 0.8]} /><meshBasicMaterial map={signTex('10', '#10241c')} /></mesh>
      <mesh position={[-13, 3, 1]}><planeGeometry args={[3.2, 6]} /><meshStandardMaterial ref={wall} map={brickTex([3, 6])} roughness={1} transparent /></mesh>
      <mesh position={[-13, 3, 1.03]}><planeGeometry args={[3.6, 6.4]} /><meshBasicMaterial ref={portal} map={radialTex('rgba(255,238,190,1)', 'rgba(255,190,90,0)')} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <mesh ref={ring} position={[-13, 3, 1.06]} visible={false}><torusGeometry args={[2.2, 0.06, 6, 40]} /><meshBasicMaterial color="#ffe6a8" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
      {/* the magic board that appears */}
      <group ref={board} position={[-13, 6.55, 1.7]} scale={0.001}>
        <mesh><planeGeometry args={[5.2, 1.95]} /><meshBasicMaterial map={boardTex('Platform 9¾', 'Hogwarts Express  ·  11 o’clock')} toneMapped={false} /></mesh>
        <mesh position={[0, 0, -0.04]}><boxGeometry args={[5.4, 2.15, 0.06]} /><meshStandardMaterial color="#2a1c10" roughness={0.8} /></mesh>
        {[-2.3, 2.3].map(x => <mesh key={x} position={[x, 1.3, -0.02]}><cylinderGeometry args={[0.025, 0.025, 1.2, 5]} /><meshStandardMaterial color="#8a8a94" metalness={0.6} /></mesh>)}
        <mesh position={[0, 0, -0.3]}><planeGeometry args={[12, 6]} /><meshBasicMaterial ref={halo} map={radialTex('rgba(255,222,140,.9)')} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      </group>
      <instancedMesh ref={spark} args={[undefined, undefined, 34]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffe9a0" blending={THREE.AdditiveBlending} transparent /></instancedMesh>
    </group>}
    {!kings && <group>
      {[-1, 1].map(s => <mesh key={s} position={[-4 + s * 2.8, 1.6, 6.5]}><cylinderGeometry args={[0.09, 0.09, 3.2, 8]} /><meshStandardMaterial color="#2a1c10" /></mesh>)}
      <mesh position={[-4, 3.1, 6.55]}><planeGeometry args={[5.2, 1.95]} /><meshBasicMaterial map={boardTex('Hogsmeade', 'Station', '#12202c')} toneMapped={false} /></mesh>
      <mesh position={[-4, 3.1, 6.5]}><boxGeometry args={[5.4, 2.15, 0.06]} /><meshStandardMaterial color="#2a1c10" /></mesh>
    </group>}
    {/* the crowd waving goodbye */}
    {kings && crowd.map((c, i) => <Npc key={i} id={`crowd${i}`} kind="student" pos={[c.x, 0, c.z]} yaw={c.yaw} seed={i + 1} robe={c.robe} hairC={c.hair} skinC={c.skin} waveAt={waveAt && i % 2 === 0 ? waveAt : undefined} />)}
    {/* the train + the world beyond the platform */}
    <TrainRig skipCar={skipCar} />
    {[[330, 0], [-330, 0]].map(([x]) => <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x + (x > 0 ? 60 : -60) * 0, -0.95, -12]}><planeGeometry args={[560, 90]} /><meshStandardMaterial color={snow ? '#e4ecf6' : '#58763a'} roughness={1} /></mesh>)}
    {hills.map((h, i) => <mesh key={i} position={[h.x, h.h / 2 - 2, h.z]}><coneGeometry args={[h.r, h.h, 7]} /><meshStandardMaterial color={snow ? '#aab8cc' : '#3e5a40'} flatShading roughness={1} /></mesh>)}
    {trees.map((t, i) => <group key={i} position={[t.x, -0.9, t.z]}><mesh position={[0, t.h * 0.2, 0]}><cylinderGeometry args={[0.2, 0.3, t.h * 0.4, 6]} /><meshStandardMaterial color="#3a2a1c" /></mesh><mesh position={[0, t.h * 0.62, 0]}><coneGeometry args={[t.h * 0.3, t.h * 0.75, 7]} /><meshStandardMaterial color={snow ? '#dfe8f2' : '#27502c'} flatShading roughness={1} /></mesh></group>)}
    {snow && <group position={[0, 0, 0]}><Snowfall n={380} box={[-30, 80, -12, 14, 14]} /></group>}
  </>);
}

/* ---------------- the moving world beside the train (journey scene) ---------------- */
const SPAN = 300;
const wrap = (v: number) => ((v % SPAN) + SPAN * 1.5) % SPAN - SPAN / 2;
export function Journey() {
  const poles = useRef<THREE.InstancedMesh>(null!), oaks = useRef<THREE.InstancedMesh>(null!), oakTr = useRef<THREE.InstancedMesh>(null!), pines = useRef<THREE.InstancedMesh>(null!), slp = useRef<THREE.InstancedMesh>(null!), fgs = useRef<THREE.InstancedMesh>(null!), mts = useRef<THREE.Group[]>([]);
  const ground = useRef<THREE.MeshStandardMaterial>(null!), mist = useRef<THREE.MeshBasicMaterial[]>([]), sun = useRef<THREE.MeshBasicMaterial>(null!), moon = useRef<THREE.Group>(null!), starsM = useRef<THREE.PointsMaterial>(null!), snowG = useRef<THREE.Group>(null!), lake = useRef<THREE.Mesh>(null!), mtMat = useRef<THREE.MeshStandardMaterial[]>([]), cap = useRef<THREE.MeshStandardMaterial[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []), c1 = useMemo(() => new THREE.Color(), []), c2 = useMemo(() => new THREE.Color(), []);
  const T_ = useMemo(() => Array.from({ length: 46 }, () => ({ x: rnd(-150, 150), z: Math.random() < 0.7 ? rnd(-34, -14) : rnd(6, 16), h: rnd(3.5, 8) })), []);
  const FG = useMemo(() => Array.from({ length: 40 }, () => ({ x: rnd(-150, 150), z: rnd(-5.4, -4.2) + (Math.random() < 0.5 ? 0 : 7), s: rnd(0.4, 1) })), []);
  const M = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: -140 + i * 22 + rnd(-6, 6), z: rnd(-110, -70), r: rnd(22, 40), h: rnd(30, 70) })), []);
  const stars = useMemo(() => { const a = new Float32Array(500 * 3); for (let k = 0; k < 500; k++) { const th = Math.random() * Math.PI * 2, u = rnd(0.15, 1), r = 400, s = Math.sqrt(1 - u * u); a[k * 3] = Math.cos(th) * s * r + 38; a[k * 3 + 1] = u * r; a[k * 3 + 2] = Math.sin(th) * s * r - 200; } return a; }, []);
  useFrame(() => {
    const b = JV.biome, d = JV.dist, x0 = 38;   // x0: the centre of the train, so the scenery wraps around it
    const oakK = Math.max(0.001, 1 - Math.min(1, b * 1.2)), pineK = Math.min(1, 0.35 + b * 0.5);
    T_.forEach((t, i) => {
      const x = x0 + wrap(t.x - d * 0.9 - x0);
      dummy.rotation.set(0, 0, 0); dummy.position.set(x, 0.3 + t.h * 0.55 * oakK, t.z); dummy.scale.set(t.h * 0.38 * oakK, t.h * 0.34 * oakK, t.h * 0.38 * oakK); dummy.updateMatrix(); oaks.current.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 0.2 + t.h * 0.2, t.z); dummy.scale.set(0.3, t.h * 0.4 * oakK, 0.3); dummy.updateMatrix(); oakTr.current.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 0.2 + t.h * 0.5 * pineK, t.z); dummy.scale.set(t.h * 0.3 * pineK, t.h * 0.95 * pineK, t.h * 0.3 * pineK); dummy.updateMatrix(); pines.current.setMatrixAt(i, dummy.matrix);
    });
    [oaks, oakTr, pines].forEach(r => { r.current.instanceMatrix.needsUpdate = true; });
    for (let i = 0; i < 20; i++) { const x = x0 + wrap(i * 15 - d * 1.0 - x0); dummy.rotation.set(0, 0, 0); dummy.position.set(x, 2.4, -5.0); dummy.scale.set(0.16, 5, 0.16); dummy.updateMatrix(); poles.current.setMatrixAt(i, dummy.matrix); }
    poles.current.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 90; i++) { const x = x0 + wrap(i * 1.9 - d - x0); dummy.position.set(x, -0.62, Z0); dummy.scale.set(0.3, 0.1, 3.4); dummy.updateMatrix(); slp.current.setMatrixAt(i, dummy.matrix); }
    slp.current.instanceMatrix.needsUpdate = true;
    FG.forEach((f, i) => { const x = x0 + wrap(f.x - d * 1.0 - x0); dummy.position.set(x, -0.3 + f.s * 0.3, f.z); dummy.scale.setScalar(f.s * 0.8); dummy.updateMatrix(); fgs.current.setMatrixAt(i, dummy.matrix); }); fgs.current.instanceMatrix.needsUpdate = true;
    mts.current.forEach((m, i) => { if (m) m.position.x = x0 + wrap(M[i].x - d * 0.04 - x0 + 40); });
    // landscape colours
    const k1 = Math.min(1, b), k2 = Math.max(0, b - 1);
    if (ground.current) { c1.set('#6f8f3e').lerp(c2.set('#eef3fb'), k1).lerp(c2.set('#34463a'), k2); ground.current.color.copy(c1); }
    mtMat.current.forEach(m => { if (m) { c1.set('#4a6a4a').lerp(c2.set('#6a7a96'), k1).lerp(c2.set('#222c48'), k2); m.color.copy(c1); } });
    cap.current.forEach(m => { if (m) m.color.set('#f4f8ff'); });
    mist.current.forEach((m, i) => { if (m) m.opacity = (0.08 + 0.1 * k1 + 0.3 * k2) * (1 - i * 0.2); });
    if (sun.current) sun.current.opacity = Math.max(0, 1 - b * 1.6) * 0.9;
    if (moon.current) moon.current.visible = b > 1.2;
    if (starsM.current) starsM.current.opacity = Math.max(0, (b - 1.2) / 0.8);
    if (snowG.current) { snowG.current.visible = b > 0.5 && b < 1.7; snowG.current.position.x = CINE.cam.pos.x; snowG.current.position.z = CINE.cam.pos.z - 6; }
    if (lake.current) lake.current.visible = b > 1.4;
  });
  return (<>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[38, -0.9, -20]}><planeGeometry args={[700, 120]} /><meshStandardMaterial ref={ground} color="#6f8f3e" roughness={1} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[38, -0.8, Z0]}><planeGeometry args={[700, 4.2]} /><meshStandardMaterial color="#3a342e" roughness={1} /></mesh>
    {[Z0 + 1.1, Z0 - 1.1].map(z => <mesh key={z} position={[38, -0.72, z]}><boxGeometry args={[700, 0.1, 0.12]} /><meshStandardMaterial color="#7a7a86" metalness={0.5} roughness={0.4} /></mesh>)}
    <instancedMesh ref={slp} args={[undefined, undefined, 90]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#3a2a1c" roughness={1} /></instancedMesh>
    <instancedMesh ref={poles} args={[undefined, undefined, 20]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#4a3422" roughness={1} /></instancedMesh>
    <instancedMesh ref={oaks} args={[undefined, undefined, 46]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#5a8a3a" roughness={1} flatShading /></instancedMesh>
    <instancedMesh ref={oakTr} args={[undefined, undefined, 46]} frustumCulled={false}><cylinderGeometry args={[1, 1.4, 1, 6]} /><meshStandardMaterial color="#3a2a1c" /></instancedMesh>
    <instancedMesh ref={pines} args={[undefined, undefined, 46]} frustumCulled={false}><coneGeometry args={[1, 1, 7]} /><meshStandardMaterial color="#1e4a30" roughness={1} flatShading /></instancedMesh>
    <instancedMesh ref={fgs} args={[undefined, undefined, 40]} frustumCulled={false}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#4a6a34" roughness={1} flatShading /></instancedMesh>
    {M.map((m, i) => <group key={i} ref={g => { if (g) mts.current[i] = g; }} position={[m.x, 0, m.z]}>
      <mesh position={[0, m.h / 2 - 2, 0]}><coneGeometry args={[m.r, m.h, 7]} /><meshStandardMaterial ref={r => { if (r) mtMat.current[i] = r; }} color="#4a6a4a" flatShading roughness={1} /></mesh>
      <mesh position={[0, m.h * 0.78 - 2, 0]}><coneGeometry args={[m.r * 0.34, m.h * 0.32, 7]} /><meshStandardMaterial ref={r => { if (r) cap.current[i] = r; }} color="#f4f8ff" flatShading roughness={1} /></mesh>
    </group>)}
    <mesh position={[38, 2, -60]}><planeGeometry args={[700, 18]} /><meshBasicMaterial ref={r => { if (r) mist.current[0] = r; }} color="#cfd8ea" transparent opacity={0.1} depthWrite={false} /></mesh>
    <mesh position={[38, 3, -40]}><planeGeometry args={[700, 14]} /><meshBasicMaterial ref={r => { if (r) mist.current[1] = r; }} color="#cfd8ea" transparent opacity={0.1} depthWrite={false} /></mesh>
    <mesh ref={lake} rotation={[-Math.PI / 2, 0, 0]} position={[38, -0.6, -48]} visible={false}><planeGeometry args={[500, 40]} /><meshStandardMaterial color="#14284a" roughness={0.08} metalness={0.5} emissive="#0a1830" emissiveIntensity={0.6} /></mesh>
    <mesh position={[130, 28, -150]}><planeGeometry args={[130, 130]} /><meshBasicMaterial ref={sun} map={radialTex('rgba(255,210,140,1)', 'rgba(255,140,60,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <group ref={moon} position={[-40, 90, -250]} visible={false}><mesh><sphereGeometry args={[12, 24, 18]} /><meshBasicMaterial color="#f7f3e2" fog={false} /></mesh><mesh><sphereGeometry args={[26, 24, 18]} /><meshBasicMaterial color="#9fb2ff" transparent opacity={0.14} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} /></mesh></group>
    <points frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={500} array={stars} itemSize={3} /></bufferGeometry><pointsMaterial ref={starsM} size={2} sizeAttenuation={false} color="#ffffff" transparent opacity={0} depthWrite={false} fog={false} /></points>
    <group ref={snowG}><Snowfall n={420} box={[-30, 30, -16, 10, 12]} /></group>
    <TrainRig />
  </>);
}


/** Hedwig flying along a path function of cinema time */
export function FlyOwl({ path, scale = 1 }: { path: (t: number, out: THREE.Vector3, ahead: THREE.Vector3) => void; scale?: number }) {
  const g = useRef<THREE.Group>(null!), wl = useRef<THREE.Group>(null!), wr = useRef<THREE.Group>(null!);
  const a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    if (!g.current) return; const T = clock.elapsedTime;
    path(CINE.t, a, b); g.current.position.copy(a); const d = b.clone().sub(a);
    g.current.rotation.set(-Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.8, Math.atan2(d.x, d.z), Math.sin(T * 0.9) * 0.15);
    const f = Math.sin(T * 9) * 0.7; wl.current.rotation.z = f; wr.current.rotation.z = -f;
  });
  const white = '#f6f6f8';
  return (
    <group ref={g} scale={scale}>
      <mesh scale={[0.16, 0.24, 0.15]} rotation={[1.3, 0, 0]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={white} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
      <mesh position={[0, 0.06, 0.2]} scale={[0.11, 0.1, 0.1]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={white} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
      <mesh position={[0, 0, -0.3]} scale={[0.1, 0.02, 0.22]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#e8e8ee" /></mesh>
      <group ref={wl} position={[0.1, 0.04, 0]}><mesh position={[0.28, 0, -0.02]} scale={[0.4, 0.025, 0.16]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color={white} emissive="#ffffff" emissiveIntensity={0.15} /></mesh></group>
      <group ref={wr} position={[-0.1, 0.04, 0]}><mesh position={[-0.28, 0, -0.02]} scale={[0.4, 0.025, 0.16]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color={white} emissive="#ffffff" emissiveIntensity={0.15} /></mesh></group>
    </group>
  );
}


/* ---------------- the high viaduct ---------------- */
const VR = 140, VC = -150, PIERS = 14;
const ang = (k: number) => ((-60 + (120 * k) / (PIERS - 1)) * Math.PI) / 180;
export const vpos = (th: number, y = 0, out = new THREE.Vector3()) => out.set(VR * Math.sin(th), y, VC + VR * Math.cos(th));
export function Viaduct() {
  const els = useRef<THREE.Group[]>([]), glow = useRef<THREE.MeshBasicMaterial>(null!);
  const off = [0, -9, -18, -26, -34, -42];
  const mts = useMemo(() => Array.from({ length: 46 }, (_, i) => { const a = (i / 46) * Math.PI * 2, r = rnd(190, 380); return { x: Math.cos(a) * r, z: VC + Math.sin(a) * r * 0.8 - 40, rr: rnd(40, 90), h: rnd(60, 190) }; }), []);
  const rocks = useMemo(() => Array.from({ length: 5 }, (_, i) => ({ x: -90 + i * 45 + rnd(-8, 8), r: rnd(30, 44), h: rnd(34, 50) })), []);
  const stars = useMemo(() => { const a = new Float32Array(600 * 3); for (let k = 0; k < 600; k++) { const th = Math.random() * Math.PI * 2, u = rnd(0.2, 1), r = 1500, s = Math.sqrt(1 - u * u); a[k * 3] = Math.cos(th) * s * r; a[k * 3 + 1] = u * r; a[k * 3 + 2] = Math.sin(th) * s * r - 400; } return a; }, []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const th = -0.4 + CINE.trainX / VR;
    els.current.forEach((e, i) => { if (!e) return; const tt = th + off[i] / VR; vpos(tt, 0, tmp); e.position.copy(tmp); e.rotation.y = tt; });
    if (glow.current) glow.current.opacity = 0.55 + 0.1 * Math.sin(clock.elapsedTime * 1.2);
  });
  const ks = Array.from({ length: PIERS }, (_, k) => k);
  return (<>
    <mesh position={[0, 0, 0]}><sphereGeometry args={[1300, 24, 16]} /><meshBasicMaterial map={skyGradTex('#12163c', '#7a4a7c', '#f4a070')} side={THREE.BackSide} fog={false} /></mesh>
    <points frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={600} array={stars} itemSize={3} /></bufferGeometry><pointsMaterial size={2} sizeAttenuation={false} color="#fff" transparent opacity={0.8} depthWrite={false} fog={false} /></points>
    <mesh position={[0, 60, -700]}><planeGeometry args={[900, 360]} /><meshBasicMaterial map={radialTex('rgba(255,170,100,.8)', 'rgba(255,120,60,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    {/* valley floor, lake, mountains */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -44, -200]}><planeGeometry args={[1800, 1400]} /><meshStandardMaterial color="#2c4a38" roughness={1} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -43.4, -250]}><circleGeometry args={[240, 40]} /><meshStandardMaterial color="#2a5a80" roughness={0.1} metalness={0.4} emissive="#1a3a5a" emissiveIntensity={0.5} /></mesh>
    {mts.map((m, i) => <group key={i} position={[m.x, -44, m.z]}><mesh position={[0, m.h / 2, 0]}><coneGeometry args={[m.rr, m.h, 7]} /><meshStandardMaterial color={m.h > 130 ? '#4a5a7a' : '#2e4a3c'} flatShading roughness={1} /></mesh>{m.h > 120 && <mesh position={[0, m.h * 0.8, 0]}><coneGeometry args={[m.rr * 0.3, m.h * 0.38, 7]} /><meshStandardMaterial color="#f2f6ff" flatShading roughness={1} /></mesh>}</group>)}
    {Array.from({ length: 90 }, (_, i) => <mesh key={i} position={[rnd(-260, 260), -40, rnd(-330, 20)]}><coneGeometry args={[rnd(3, 6), rnd(10, 20), 6]} /><meshStandardMaterial color="#173a28" flatShading /></mesh>)}
    {/* the viaduct */}
    {ks.map(k => { const th = ang(k); return <group key={`p${k}`} position={[VR * Math.sin(th), 0, VC + VR * Math.cos(th)]} rotation={[0, th, 0]}>
      <mesh position={[0, -22.5, 0]}><boxGeometry args={[3.2, 43, 5.4]} /><meshStandardMaterial map={stoneTex('#7a7468', '#6a6458', [1, 6])} roughness={1} /></mesh>
      <mesh position={[0, -1.4, 0]}><boxGeometry args={[3.6, 2.6, 6]} /><meshStandardMaterial color="#8a8478" roughness={1} /></mesh></group>; })}
    {ks.slice(0, -1).map(k => { const a0 = ang(k), a1 = ang(k + 1), tm = (a0 + a1) / 2, ch = 2 * VR * Math.sin((a1 - a0) / 2); return <group key={`s${k}`} position={[VR * Math.sin(tm), 0, VC + VR * Math.cos(tm)]} rotation={[0, tm, 0]}>
      <mesh position={[0, -0.6, 0]}><boxGeometry args={[ch + 0.2, 1.2, 5.4]} /><meshStandardMaterial map={stoneTex('#8a8478', '#7a7468', [4, 1])} roughness={1} /></mesh>
      {[-2.5, 2.5].map(z => <mesh key={z} position={[0, 0.5, z]}><boxGeometry args={[ch + 0.2, 1, 0.4]} /><meshStandardMaterial color="#8a8478" roughness={1} /></mesh>)}
      {[-0.7, 0.7].map(z => <mesh key={`r${z}`} position={[0, 0.1, z]}><boxGeometry args={[ch + 0.2, 0.08, 0.12]} /><meshStandardMaterial color="#7a7a86" metalness={0.5} /></mesh>)}
      <mesh position={[0, -(ch / 2 + 0.6), 0]} scale={[1, 1, 3.4]}><torusGeometry args={[ch / 2 - 0.6, 0.7, 8, 20, Math.PI]} /><meshStandardMaterial color="#8a8478" roughness={1} /></mesh></group>; })}
    {/* the train on the bridge */}
    {off.map((o, i) => <group key={i} ref={g => { if (g) els.current[i] = g; }}>
      {i === 0 ? <>
        <mesh position={[0, 1.7, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.15, 1.15, 8, 14]} /><meshStandardMaterial color="#a81c1c" roughness={0.4} metalness={0.2} emissive="#3a0808" emissiveIntensity={0.3} /></mesh>
        <mesh position={[-3.5, 1.7, 0]}><boxGeometry args={[3, 3.4, 2.5]} /><meshStandardMaterial color="#8a1414" /></mesh>
        <mesh position={[3, 3.7, 0]}><cylinderGeometry args={[0.38, 0.38, 1.6, 8]} /><meshStandardMaterial color="#17171c" /></mesh>
        <mesh position={[4.6, 1.7, 0]}><sphereGeometry args={[0.3, 8, 6]} /><meshBasicMaterial color="#ffe6a0" /></mesh>
        <mesh position={[8, 1.7, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[7, 3]} /><meshBasicMaterial map={radialTex('rgba(255,230,160,.5)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      </> : i === 1 ? <mesh position={[0, 1.05, 0]}><boxGeometry args={[4.2, 2.1, 2.4]} /><meshStandardMaterial color="#14141a" /></mesh> : <>
        <mesh position={[0, 1.25, 0]}><boxGeometry args={[7.6, 2.9, 2.4]} /><meshStandardMaterial color="#7a1420" roughness={0.55} emissive="#2a0508" emissiveIntensity={0.25} /></mesh>
        <mesh position={[0, 2.75, 0]}><boxGeometry args={[7.7, 0.3, 2.6]} /><meshStandardMaterial color="#17171c" /></mesh>
        {[-3, -1.5, 0, 1.5, 3].map(x => [1.22, -1.22].map(z => <mesh key={`${x}${z}`} position={[x, 1.7, z]}><boxGeometry args={[0.8, 0.8, 0.05]} /><meshBasicMaterial color="#ffd890" /></mesh>))}</>}
    </group>)}
    <Smoke src={o => { const e = els.current[0]; if (e) o.set(e.position.x, 4.8, e.position.z); else o.set(0, -50, 0); }} rate={14} size={1.4} />
    {/* Hogwarts, far away across the lake */}
    <group position={[0, -44, -520]}><Castle3D z={0} s={3.6} /></group>
    {rocks.map((r, i) => <mesh key={i} position={[r.x * 3.4, -44 + r.h * 0.5, -500]}><coneGeometry args={[r.r * 2, r.h * 1.4, 7]} /><meshStandardMaterial color="#2c2c3a" flatShading /></mesh>)}
    <mesh position={[0, 20, -430]}><planeGeometry args={[700, 300]} /><meshBasicMaterial ref={glow} map={radialTex('rgba(255,200,120,.7)', 'rgba(255,150,70,0)')} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    {[-30, -80, -150, -230].map((z, i) => <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, -30 + i * 4, z]}><planeGeometry args={[1400, 120]} /><meshBasicMaterial color="#c8b4d8" transparent opacity={0.16} depthWrite={false} /></mesh>)}
  </>);
}


/** the three outdoor chapters: what is built for each (same as the reference film) */
export function OutdoorScene({ scene }: { scene: string }) {
  const hedwig = (path: (t: number, a: THREE.Vector3, b: THREE.Vector3) => void) => <FlyOwl path={path} />;
  switch (scene) {
    case 'leaving': return <><Station variant="kings" waveAt={[0, 9]} />{hedwig((t, a, b) => { const x = CINE.trainX + 24 + Math.sin(t) * 3, y = 6 + Math.sin(t * 0.8) * 1.5; a.set(x, y, -2); b.set(x + 4, y, -2); })}</>;
    case 'journey': return <><Journey />{hedwig((t, a, b) => { const x = 36 + Math.sin(t * 0.5) * 12, y = 6 + Math.sin(t * 0.9), z = 4; a.set(x, y, z); b.set(x + 4, y, z); })}</>;
    case 'viaduct': return <Viaduct />;
    default: return null;
  }
}
