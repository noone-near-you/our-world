import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE, BD, BDFX } from './anchors';
import { rnd, pickOf, radialTex, stoneTex, woodTex } from './hpUtil';
import { Grounds } from './Hogwarts';
import { PI, cl, sst, mix, ramp, SkyDome, StarDome, PetalFall, Sparkles, Butterflies3D, Bursts, Cloud } from './bdayKit';

/* ================= the ten "reason worlds" (10 reasons each) + the sakura finale =================
 * Characters always stand around the origin (him x≈-0.75, her x≈+0.75, z≈0) facing the camera (z+).
 * The tappable item of a world is drawn by the HUD at BD.s[slot]; the 3D scene here only animates the "courier" (angel, bird, balloon …)
 * that carries it: it reads BD.t[0] (where the item is) and BD.r[0] (has it arrived). */
const flat = (c: string, r = 60, y = 0, z = 0) => <mesh rotation={[-PI / 2, 0, 0]} position={[0, y, z]}><circleGeometry args={[r, 48]} /><meshStandardMaterial color={c} roughness={1} /></mesh>;
const glowSpot = (p: [number, number, number], s: number, c: string) => <mesh position={p}><planeGeometry args={[s, s]} /><meshBasicMaterial map={radialTex(c)} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>;
function cones(n: number, pal: string[], x: [number, number], z: [number, number], h: [number, number], y0 = 0) {
  return Array.from({ length: n }, (_, i) => { const hh = rnd(h[0], h[1]); return <mesh key={i} position={[rnd(x[0], x[1]), y0 + hh / 2, rnd(z[0], z[1])]}><coneGeometry args={[hh * rnd(0.5, 0.8), hh, 7]} /><meshStandardMaterial color={pickOf(pal)} flatShading roughness={1} /></mesh>; });
}

/* ---------- 1 · moonlit lotus lake ---------- */
export function LotusLake() {
  const lot = useRef<THREE.InstancedMesh>(null!), pad = useRef<THREE.InstancedMesh>(null!), cen = useRef<THREE.InstancedMesh>(null!), lake = useRef<THREE.MeshStandardMaterial>(null!);
  const N = 140;
  useEffect(() => { const d = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < N; i++) { const x = rnd(-60, 60), z = rnd(-90, -4); if (Math.abs(x) < 5 && z > -14) { d.scale.setScalar(0.0001); d.position.set(0, -9, 0); } else { d.position.set(x, 0.05, z); d.rotation.set(0, rnd(0, 6), 0); d.scale.setScalar(rnd(0.7, 1.4)); }
      d.updateMatrix(); lot.current.setMatrixAt(i, d.matrix); pad.current.setMatrixAt(i, d.matrix); d.position.y += 0.22; d.updateMatrix(); cen.current.setMatrixAt(i, d.matrix); lot.current.setColorAt(i, c.set(pickOf(['#ff9fd0', '#ffc2e6', '#ffffff', '#ff7fba']))); }
    [lot, pad, cen].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }); }, []);
  useFrame(({ clock }) => { if (lake.current) lake.current.emissiveIntensity = 0.55 + 0.1 * Math.sin(clock.elapsedTime * 0.8); });
  return (<>
    <SkyDome top="#050a26" mid="#17206a" bot="#3a3a86" /><StarDome moonPos={[-120, 160, -520]} />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.05, -60]}><planeGeometry args={[600, 400]} /><meshStandardMaterial ref={lake} color="#0a1a40" roughness={0.12} metalness={0.5} emissive="#10306a" emissiveIntensity={0.55} /></mesh>
    <mesh position={[0, -0.12, -3]}><boxGeometry args={[7, 0.22, 20]} /><meshStandardMaterial map={woodTex([2, 6])} roughness={0.9} /></mesh>
    {[-3.4, 3.4].flatMap(x => [4, -4, -11].map(z => <group key={`${x}${z}`} position={[x, 0, z]}><mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.07, 0.09, 1.6, 6]} /><meshStandardMaterial color="#3a2a1c" /></mesh><mesh position={[0, 1.7, 0]}><sphereGeometry args={[0.2, 10, 8]} /><meshBasicMaterial color="#ffc890" /></mesh>{glowSpot([0, 1.7, 0.2], 2.6, 'rgba(255,190,130,.6)')}</group>))}
    <instancedMesh ref={pad} args={[undefined, undefined, N]} frustumCulled={false}><cylinderGeometry args={[0.8, 0.8, 0.03, 12]} /><meshStandardMaterial color="#1f6a45" roughness={0.8} /></instancedMesh>
    <instancedMesh ref={lot} args={[undefined, undefined, N]} frustumCulled={false}><coneGeometry args={[0.55, 0.5, 9, 1, true]} /><meshStandardMaterial roughness={0.6} emissive="#ff6aa8" emissiveIntensity={0.35} side={THREE.DoubleSide} /></instancedMesh>
    <instancedMesh ref={cen} args={[undefined, undefined, N]} frustumCulled={false}><sphereGeometry args={[0.16, 8, 6]} /><meshBasicMaterial color="#ffe6a0" /></instancedMesh>
    {cones(18, ['#0a1230', '#101a40'], [-300, 300], [-460, -300], [60, 150])}
    <Sparkles n={140} center={[0, 5, -30]} box={[90, 14, 80]} size={0.55} color="#ffd0ee" rise={0.12} />
    <Sparkles n={60} center={[0, 2.5, -10]} box={[40, 5, 30]} size={0.4} color="#b8ffd0" rise={0.05} />
    <Butterflies3D n={26} center={[0, 3, -12]} spread={[16, 2.5, 14]} glow palette={['#ff8fd0', '#8fd0ff', '#ffe08f', '#b8a0ff', '#8fffd0']} size={1.2} />
  </>);
}

/* ---------- 2 · tulip dawn with windmills ---------- */
export function TulipDawn() {
  const st = useRef<THREE.InstancedMesh>(null!), hd = useRef<THREE.InstancedMesh>(null!), bl = useRef<THREE.Group[]>([]);
  const N = 3200;
  useEffect(() => { const d = new THREE.Object3D(), c = new THREE.Color(); const rows = ['#ff4f7a', '#ffd23f', '#ffffff', '#ff8a3c', '#c48bff', '#ff7fb5']; let k = 0;
    for (let z = -4; z > -200 && k < N; z -= 1.6) { const col = rows[Math.floor(-z / 6) % rows.length]; for (let x = -90; x < 90 && k < N; x += 1.3) { if (Math.abs(x) < 4.5 && z > -22) continue; const jx = x + rnd(-0.3, 0.3), jz = z + rnd(-0.3, 0.3);
      d.position.set(jx, 0.3, jz); d.scale.set(1, 1, 1); d.updateMatrix(); st.current.setMatrixAt(k, d.matrix); d.position.y = 0.62; d.rotation.set(PI, 0, 0); d.updateMatrix(); hd.current.setMatrixAt(k, d.matrix); hd.current.setColorAt(k, c.set(col)); d.rotation.set(0, 0, 0); k++; } }
    for (; k < N; k++) { d.position.set(0, -9, 0); d.scale.setScalar(0.0001); d.updateMatrix(); st.current.setMatrixAt(k, d.matrix); hd.current.setMatrixAt(k, d.matrix); }
    [st, hd].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }); }, []);
  useFrame(({ clock }) => bl.current.forEach((b, i) => { if (b) b.rotation.z = clock.elapsedTime * (0.35 + i * 0.08); }));
  return (<>
    <SkyDome top="#6ea8f0" mid="#ffb8cc" bot="#ffe6b8" />
    <mesh position={[40, 22, -300]}><circleGeometry args={[34, 32]} /><meshBasicMaterial color="#fff3d0" fog={false} /></mesh>
    {glowSpot([40, 22, -295], 380, 'rgba(255,214,160,.9)')}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -100]}><planeGeometry args={[400, 360]} /><meshStandardMaterial color="#6cbb50" roughness={1} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.03, -8]}><planeGeometry args={[9, 28]} /><meshStandardMaterial color="#e8d8b0" roughness={1} /></mesh>
    <instancedMesh ref={st} args={[undefined, undefined, N]} frustumCulled={false}><cylinderGeometry args={[0.02, 0.025, 0.6, 4]} /><meshStandardMaterial color="#3a9a3a" /></instancedMesh>
    <instancedMesh ref={hd} args={[undefined, undefined, N]} frustumCulled={false}><coneGeometry args={[0.16, 0.36, 6]} /><meshStandardMaterial roughness={0.6} /></instancedMesh>
    {[[-22, -55, 1.3], [26, -90, 1.7], [-40, -130, 2.0]].map(([x, z, s], i) => <group key={i} position={[x, 0, z]} scale={s}>
      <mesh position={[0, 5, 0]}><cylinderGeometry args={[2.1, 3.2, 10, 10]} /><meshStandardMaterial color="#f4ead6" roughness={0.9} /></mesh>
      <mesh position={[0, 11, 0]}><coneGeometry args={[2.8, 3.4, 10]} /><meshStandardMaterial color="#9a4a3a" roughness={0.8} /></mesh>
      <group ref={g => { if (g) bl.current[i] = g; }} position={[0, 9.2, 2.6]}>{[0, 1].map(k => <mesh key={`b${k}`} rotation={[0, 0, k * PI / 2]}><boxGeometry args={[7, 0.8, 0.12]} /><meshStandardMaterial color="#efe4c8" /></mesh>)}</group></group>)}
    <mesh rotation={[-PI / 2, 0, 0]} position={[-30, 0.04, -60]}><planeGeometry args={[6, 160]} /><meshStandardMaterial color="#7ac8f0" roughness={0.1} metalness={0.3} /></mesh>
    {Array.from({ length: 8 }, (_, i) => <Cloud key={i} p={[rnd(-250, 250), rnd(40, 100), rnd(-340, -160)]} s={rnd(8, 16)} color="#fff0e8" opacity={0.85} />)}
    <PetalFall n={160} palette={['#ff8fb8', '#ffd1e3', '#ffffff', '#ffe08a']} size={0.12} box={[30, 12, 30]} speed={0.5} fx="petals" />
    <Butterflies3D n={34} center={[0, 2.2, -14]} spread={[24, 2.2, 22]} size={1.25} />
  </>);
}

/* ---------- 3 · Hogwarts grounds: Hedwig lands on a rod and throws the scrolls ---------- */
export const PERCH = new THREE.Vector3(2.5, 2.0, -0.4);
export function OwlRod() {
  const g = useRef<THREE.Group>(null!), wl = useRef<THREE.Group>(null!), wr = useRef<THREE.Group>(null!), hd = useRef<THREE.Group>(null!);
  const tmp = useMemo(() => new THREE.Vector3(), []), A = useMemo(() => new THREE.Vector3(14, 11, -26), []), B = useMemo(() => new THREE.Vector3(6, 6.5, -6), []);
  useFrame(({ clock }) => {
    if (!g.current) return; const t = CINE.t, T = clock.elapsedTime, u = sst((t - 0.8) / 4.2), fly = u > 0 && u < 0.97;
    tmp.set(0, 0, 0); const o = g.current.position;
    const x = (1 - u) * (1 - u) * A.x + 2 * (1 - u) * u * B.x + u * u * PERCH.x, y = (1 - u) * (1 - u) * A.y + 2 * (1 - u) * u * B.y + u * u * (PERCH.y + 0.18), z = (1 - u) * (1 - u) * A.z + 2 * (1 - u) * u * B.z + u * u * PERCH.z;
    o.set(x, y + (fly ? Math.sin(T * 3) * 0.2 : 0), z);
    g.current.rotation.y = fly ? Math.atan2(PERCH.x - A.x, PERCH.z - A.z) + (1 - u) * 0 : PI;
    const f = fly ? Math.sin(T * 12) * 0.8 : 0.08; wl.current.rotation.z = f; wr.current.rotation.z = -f;
    hd.current.rotation.y = fly ? 0 : Math.sin(T * 0.7) * 0.6;
  });
  return (<>
    <mesh position={[PERCH.x, 1.0, PERCH.z]}><cylinderGeometry args={[0.05, 0.07, 2.0, 8]} /><meshStandardMaterial color="#5a3a24" roughness={0.9} /></mesh>
    <mesh position={[PERCH.x, PERCH.y + 0.02, PERCH.z]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.04, 0.04, 0.9, 8]} /><meshStandardMaterial color="#6a4630" /></mesh>
    <mesh position={[PERCH.x, 0.04, PERCH.z]}><cylinderGeometry args={[0.35, 0.4, 0.08, 12]} /><meshStandardMaterial color="#4a3a2c" /></mesh>
    <group ref={g}>
      <mesh scale={[0.2, 0.3, 0.2]}><sphereGeometry args={[1, 14, 12]} /><meshStandardMaterial color="#f8f8fa" emissive="#ffffff" emissiveIntensity={0.25} /></mesh>
      <group ref={hd} position={[0, 0.3, 0.02]}><mesh scale={[0.15, 0.14, 0.14]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#f8f8fa" emissive="#ffffff" emissiveIntensity={0.25} /></mesh>
        {[-1, 1].map(s => <mesh key={s} position={[s * 0.06, 0.03, 0.12]}><sphereGeometry args={[0.03, 8, 6]} /><meshBasicMaterial color="#ffc21a" /></mesh>)}
        <mesh position={[0, -0.02, 0.15]} rotation={[PI / 2, 0, 0]}><coneGeometry args={[0.025, 0.07, 5]} /><meshStandardMaterial color="#c8a050" /></mesh></group>
      <mesh position={[0, -0.28, -0.1]} scale={[0.14, 0.06, 0.34]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#e8e8ee" /></mesh>
      <group ref={wl} position={[0.17, 0.05, 0]}><mesh position={[0.3, 0, -0.05]} scale={[0.34, 0.03, 0.22]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#f2f2f6" /></mesh></group>
      <group ref={wr} position={[-0.17, 0.05, 0]}><mesh position={[-0.3, 0, -0.05]} scale={[0.34, 0.03, 0.22]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#f2f2f6" /></mesh></group>
    </group>
  </>);
}
export function HogwartsOwl() { return (<><Grounds winter={false} /><OwlRod /><Sparkles n={40} center={[0, 3, -4]} box={[14, 6, 10]} size={0.4} color="#ffe9a0" /></>); }

/* ---------- a small angel (used for the circling choir and the courier) ---------- */
export function Angel({ g, flap = 1, gown = '#ffffff' }: { g?: (o: THREE.Group | null) => void; flap?: number; gown?: string }) {
  const wl = useRef<THREE.Group>(null!), wr = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => { const f = Math.sin(clock.elapsedTime * 5 * flap) * 0.35 * flap; if (wl.current) wl.current.rotation.y = 0.5 + f; if (wr.current) wr.current.rotation.y = -0.5 - f; });
  const wing = (s: number) => <group position={[s * 0.1, 1.05, -0.12]}><mesh position={[s * 0.45, 0.25, 0]} rotation={[0, 0, s * 0.35]} scale={[0.75, 0.32, 0.05]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#ffffff" emissive="#dfe8ff" emissiveIntensity={0.5} roughness={0.5} /></mesh><mesh position={[s * 0.55, -0.12, 0]} rotation={[0, 0, s * 0.7]} scale={[0.55, 0.22, 0.05]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#f4f8ff" emissive="#dfe8ff" emissiveIntensity={0.4} /></mesh></group>;
  return (
    <group ref={g}>
      <mesh position={[0, 0.5, 0]}><coneGeometry args={[0.38, 1.2, 14]} /><meshStandardMaterial color={gown} roughness={0.7} emissive="#ffffff" emissiveIntensity={0.25} /></mesh>
      <mesh position={[0, 1.25, 0]}><sphereGeometry args={[0.17, 14, 12]} /><meshStandardMaterial color="#f6d8c0" roughness={0.7} /></mesh>
      <mesh position={[0, 1.34, -0.03]} scale={[1.05, 0.8, 1.05]}><sphereGeometry args={[0.18, 12, 8, 0, PI * 2, 0, 1.6]} /><meshStandardMaterial color="#e8c070" roughness={0.6} /></mesh>
      <mesh position={[0, 1.62, 0]} rotation={[PI / 2, 0, 0]}><torusGeometry args={[0.15, 0.02, 6, 20]} /><meshBasicMaterial color="#ffe9a0" /></mesh>
      <mesh position={[0, 1.0, 0]}><planeGeometry args={[2.2, 2.2]} /><meshBasicMaterial map={radialTex('rgba(255,245,210,.5)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <group ref={wl}>{wing(1)}</group><group ref={wr}>{wing(-1)}</group>
    </group>
  );
}

/* ---------- 4 · the angels' night sky ---------- */
export function AngelSky() {
  const choir = useRef<THREE.Group[]>([]), courier = useRef<THREE.Group | null>(null), prev = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime;
    choir.current.forEach((a, i) => { if (!a) return; const an = T * (0.12 + (i % 3) * 0.03) + i * 0.8, R = 16 + (i % 4) * 5; a.position.set(Math.cos(an) * R, 7 + (i % 5) * 2.2 + Math.sin(T * 0.8 + i) * 0.6, -22 + Math.sin(an) * R * 0.7 - 10); a.rotation.y = -an + PI; });
    const c = courier.current; if (c) { c.visible = BD.v[9]; if (BD.v[9]) { c.position.copy(BD.t[9]); const dx = BD.t[9].x - prev.x, dz = BD.t[9].z - prev.z; c.rotation.y = BD.r[9] ? 0 : (Math.abs(dx) + Math.abs(dz) > 0.001 ? Math.atan2(dx, dz) : c.rotation.y); prev.copy(BD.t[9]); } }
  });
  return (<>
    <SkyDome top="#05072a" mid="#2a1a6a" bot="#7a5aa8" /><StarDome moonPos={[160, 230, -620]} />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.1, -4]}><circleGeometry args={[7, 48]} /><meshStandardMaterial color="#f4f0ff" roughness={0.3} metalness={0.2} emissive="#9a8aff" emissiveIntensity={0.25} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.06, -4]}><ringGeometry args={[6.6, 7.2, 48]} /><meshStandardMaterial color="#f0c050" metalness={0.7} roughness={0.3} emissive="#8a5a10" emissiveIntensity={0.4} /></mesh>
    {Array.from({ length: 16 }, (_, i) => <mesh key={i} rotation={[-PI / 2, 0, 0]} position={[Math.cos(i * 0.8) * 11, -0.6 - (i % 3) * 0.3, -4 + Math.sin(i * 0.8) * 9]}><circleGeometry args={[rnd(5, 9), 12]} /><meshBasicMaterial color="#9a8ed8" transparent opacity={0.55} depthWrite={false} /></mesh>)}
    {Array.from({ length: 14 }, (_, i) => <Cloud key={`c${i}`} p={[rnd(-120, 120), rnd(-8, 6), rnd(-160, -20)]} s={rnd(6, 14)} color="#b8aaf0" opacity={0.6} />)}
    {Array.from({ length: 9 }, (_, i) => <Angel key={i} g={o => { if (o) choir.current[i] = o; }} flap={0.9} />)}
    <Angel g={o => { courier.current = o; }} flap={1.6} />
    {glowSpot([0, 14, -80], 220, 'rgba(180,160,255,.5)')}
    <Sparkles n={150} center={[0, 8, -20]} box={[70, 24, 60]} size={0.55} color="#e8e0ff" rise={0.1} />
  </>);
}

/* ---------- a little songbird (courier of world 5) ---------- */
function Songbird({ color }: { color: string }) {
  const g = useRef<THREE.Group>(null!), wl = useRef<THREE.Group>(null!), wr = useRef<THREE.Group>(null!), prev = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    if (!g.current) return; g.current.visible = BD.v[9]; if (!BD.v[9]) return; const T = clock.elapsedTime, fly = !BD.r[9] || CINE.t < 0;
    g.current.position.copy(BD.t[9]); const dx = BD.t[9].x - prev.x, dz = BD.t[9].z - prev.z; if (Math.abs(dx) + Math.abs(dz) > 0.002) g.current.rotation.y = Math.atan2(dx, dz); else if (BD.r[9]) g.current.rotation.y = PI; prev.copy(BD.t[9]);
    const f = fly ? Math.sin(T * 22) * 0.9 : 0.1; wl.current.rotation.z = f; wr.current.rotation.z = -f;
  });
  return (<group ref={g} scale={1.5}>
    <mesh scale={[0.13, 0.12, 0.2]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={color} roughness={0.6} emissive={color} emissiveIntensity={0.2} /></mesh>
    <mesh position={[0, 0.08, 0.17]} scale={0.09}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={color} roughness={0.6} emissive={color} emissiveIntensity={0.2} /></mesh>
    <mesh position={[0, 0.07, 0.27]} rotation={[PI / 2, 0, 0]}><coneGeometry args={[0.025, 0.08, 5]} /><meshStandardMaterial color="#ffb02a" /></mesh>
    <mesh position={[0, 0.02, -0.28]} rotation={[0.25, 0, 0]} scale={[0.06, 0.02, 0.22]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color={color} /></mesh>
    <group ref={wl} position={[0.1, 0.03, 0]}><mesh position={[0.16, 0, 0]} scale={[0.17, 0.02, 0.1]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color={color} /></mesh></group>
    <group ref={wr} position={[-0.1, 0.03, 0]}><mesh position={[-0.16, 0, 0]} scale={[0.17, 0.02, 0.1]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color={color} /></mesh></group>
  </group>);
}
export const BRANCH = new THREE.Vector3(4.3, 3.6, -2.2);
/* ---------- 5 · bright sun, big lake, a tree with a bird ---------- */
export function SunnyLake({ birdColor = '#3a9aff' }: { birdColor?: string }) {
  const lake = useRef<THREE.MeshStandardMaterial>(null!), sp = useRef<THREE.InstancedMesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []);
  const SP = useMemo(() => Array.from({ length: 160 }, () => ({ x: rnd(-90, 90), z: rnd(-160, -10), ph: rnd(0, 6.3), v: rnd(1, 3) })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; if (lake.current) lake.current.emissiveIntensity = 0.25 + 0.05 * Math.sin(T); SP.forEach((s, i) => { dummy.position.set(s.x, 0.04, s.z); dummy.scale.setScalar(Math.max(0.0001, Math.sin(T * s.v + s.ph)) * 0.45); dummy.updateMatrix(); sp.current.setMatrixAt(i, dummy.matrix); }); sp.current.instanceMatrix.needsUpdate = true; });
  return (<>
    <SkyDome top="#3a8ae8" mid="#9ad0ff" bot="#eaf6ff" />
    <mesh position={[-60, 120, -520]}><circleGeometry args={[34, 32]} /><meshBasicMaterial color="#fffbe0" fog={false} /></mesh>{glowSpot([-60, 120, -515], 420, 'rgba(255,248,200,.9)')}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.1, -120]}><planeGeometry args={[700, 420]} /><meshStandardMaterial ref={lake} color="#22a8c8" roughness={0.1} metalness={0.45} emissive="#1a7aa8" emissiveIntensity={0.25} /></mesh>
    <instancedMesh ref={sp} args={[undefined, undefined, 160]} frustumCulled={false}><circleGeometry args={[1, 6]} /><meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} /></instancedMesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0.5, 0, -1]}><circleGeometry args={[9, 40]} /><meshStandardMaterial color="#6cc050" roughness={1} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0.5, -0.03, -1]}><ringGeometry args={[8.6, 9.6, 40]} /><meshStandardMaterial color="#e8d6a0" roughness={1} /></mesh>
    <group position={[5, 0, -2.6]}><mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.45, 0.8, 4.4, 10]} /><meshStandardMaterial color="#6a4a30" roughness={1} /></mesh>
      <mesh position={[-0.7, 3.6, 0.2]} rotation={[0, 0, 0.9]}><cylinderGeometry args={[0.12, 0.2, 2.4, 6]} /><meshStandardMaterial color="#6a4a30" /></mesh>
      {[[0, 5.4, 0, 2.7], [-1.9, 4.6, 0.3, 1.9], [1.9, 4.8, -0.3, 2.0], [0.3, 6.6, 0, 1.8], [-1.0, 5.9, 0.8, 1.6]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 14, 10]} /><meshStandardMaterial color={['#3f9a3a', '#4aa840', '#368a34', '#52b248', '#3f9a3a'][i]} roughness={1} flatShading /></mesh>)}</group>
    {cones(9, ['#7a96b8', '#8aa6c6'], [-260, 260], [-420, -300], [50, 120])}
    {[-12, 16, -22].map((x, i) => <group key={i} position={[x, 0, -26 - i * 12]}><mesh position={[0, 0.2, 0]}><boxGeometry args={[2.4, 0.4, 0.9]} /><meshStandardMaterial color="#c0602a" /></mesh><mesh position={[0, 2, 0]}><planeGeometry args={[0.1, 3.4]} /><meshBasicMaterial color="#fff" /></mesh><mesh position={[0.6, 1.8, 0]} rotation={[0, 0, 0]}><coneGeometry args={[1.1, 3.2, 3]} /><meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} flatShading /></mesh></group>)}
    {Array.from({ length: 9 }, (_, i) => <Cloud key={i} p={[rnd(-260, 260), rnd(50, 120), rnd(-420, -150)]} s={rnd(9, 18)} color="#ffffff" opacity={0.9} />)}
    <Butterflies3D n={14} center={[0, 2.2, -4]} spread={[10, 1.6, 8]} size={1.1} />
    <Songbird color={birdColor} />
  </>);
}

/* ---------- 6 · glowing sea: message in a bottle ---------- */
export function GlowSea() {
  const sea = useRef<THREE.MeshStandardMaterial>(null!), foam = useRef<THREE.Mesh[]>([]), jelly = useRef<THREE.Group[]>([]), bottle = useRef<THREE.Group>(null!);
  const J = useMemo(() => Array.from({ length: 12 }, () => ({ x: rnd(-30, 30), z: rnd(-50, -9), y: rnd(0.2, 2.4), ph: rnd(0, 6.3), s: rnd(0.8, 1.8), c: pickOf(['#7affff', '#ff8aff', '#8ab0ff', '#9affc0']) })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime;
    if (sea.current) sea.current.emissiveIntensity = 0.5 + 0.2 * Math.sin(T * 0.9);
    foam.current.forEach((f, i) => { if (f) { f.position.z = -6 - i * 3.4 + Math.sin(T * 0.7 + i) * 0.9; (f.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.3 * Math.sin(T * 1.2 + i); } });
    jelly.current.forEach((j, i) => { if (j) { j.position.y = J[i].y + Math.sin(T * 0.8 + J[i].ph) * 0.5; j.scale.y = J[i].s * (1 + Math.sin(T * 2 + J[i].ph) * 0.08); } });
    if (bottle.current) { bottle.current.visible = BD.v[0]; bottle.current.position.copy(BD.t[0]); bottle.current.rotation.z = 1.1 + Math.sin(T * 1.6) * 0.18; } });
  return (<>
    <SkyDome top="#02031a" mid="#0a1a4a" bot="#1a4a7a" /><StarDome moonPos={[100, 190, -540]} />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.05, -90]}><planeGeometry args={[800, 220]} /><meshStandardMaterial ref={sea} color="#052a4a" roughness={0.15} metalness={0.4} emissive="#0aa8c8" emissiveIntensity={0.5} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.0, 9]}><planeGeometry args={[200, 30]} /><meshStandardMaterial color="#1a2a3a" roughness={1} /></mesh>
    {Array.from({ length: 8 }, (_, i) => <mesh key={i} ref={m => { if (m) foam.current[i] = m; }} rotation={[-PI / 2, 0, 0]} position={[0, 0.03, -6 - i * 3.4]}><planeGeometry args={[120, 0.6]} /><meshBasicMaterial color="#9affff" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}
    {J.map((j, i) => <group key={i} ref={g => { if (g) jelly.current[i] = g; }} position={[j.x, j.y, j.z]}><mesh scale={[1.2 * j.s, 0.9 * j.s, 1.2 * j.s]}><sphereGeometry args={[0.6, 12, 8, 0, PI * 2, 0, PI / 2]} /><meshBasicMaterial color={j.c} transparent opacity={0.65} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
      {[0, 1, 2, 3, 4].map(k => <mesh key={k} position={[Math.cos(k * 1.26) * 0.3 * j.s, -0.6 * j.s, Math.sin(k * 1.26) * 0.3 * j.s]}><cylinderGeometry args={[0.02, 0.01, 1.2 * j.s, 4]} /><meshBasicMaterial color={j.c} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>)}{glowSpot([0, 0, 0], 3.2 * j.s, 'rgba(120,255,255,.5)')}</group>)}
    <group ref={bottle} visible={false}><mesh rotation={[0, 0, 0]}><cylinderGeometry args={[0.11, 0.13, 0.5, 10]} /><meshStandardMaterial color="#9ae8ff" transparent opacity={0.6} emissive="#4ad8ff" emissiveIntensity={0.8} /></mesh><mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.05, 0.08, 0.14, 8]} /><meshStandardMaterial color="#9ae8ff" transparent opacity={0.6} /></mesh><mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.055, 0.055, 0.06, 8]} /><meshStandardMaterial color="#8a5a2a" /></mesh>{glowSpot([0, 0, 0], 1.6, 'rgba(120,240,255,.7)')}</group>
    <Sparkles n={120} center={[0, 1.5, -6]} box={[50, 4, 30]} size={0.5} color="#9affff" rise={0.06} />
    <Sparkles n={60} center={[0, 6, -30]} box={[80, 10, 60]} size={0.45} color="#d0b8ff" rise={0.1} />
    {glowSpot([0, 0.2, -90], 340, 'rgba(60,200,255,.35)')}
  </>);
}

/* ---------- 7 · snowy aurora night + shooting stars ---------- */
export function AuroraSnow() {
  const au = useRef<THREE.Mesh[]>([]), star = useRef<THREE.Group>(null!), tex = useMemo(() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d')!; const g = x.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, 'rgba(80,255,170,0)'); g.addColorStop(0.25, 'rgba(80,255,170,.75)'); g.addColorStop(0.7, 'rgba(120,150,255,.35)'); g.addColorStop(1, 'rgba(200,120,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`; x.fillRect(Math.random() * 128, 0, 1 + Math.random() * 3, 256); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; au.current.forEach((a, i) => { if (a) { a.position.x = (i - 1) * 110 + Math.sin(T * 0.15 + i) * 14; a.scale.x = 1 + 0.18 * Math.sin(T * 0.3 + i * 2); a.rotation.y = Math.sin(T * 0.1 + i) * 0.12; (a.material as THREE.MeshBasicMaterial).opacity = 0.6 + 0.3 * Math.sin(T * 0.7 + i); } });
    if (star.current) { star.current.visible = BD.v[0]; star.current.position.copy(BD.t[0]); star.current.rotation.z = clock.elapsedTime * 1.5; } });
  return (<>
    <SkyDome top="#02041a" mid="#0a1c40" bot="#1a3a5a" /><StarDome moonPos={[-200, 240, -640]} />
    {[0, 1, 2].map(i => <mesh key={i} ref={m => { if (m) au.current[i] = m; }} position={[(i - 1) * 110, 90, -330 - i * 20]}><planeGeometry args={[260, 150]} /><meshBasicMaterial map={tex} transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} /></mesh>)}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -60]}><planeGeometry args={[500, 320]} /><meshStandardMaterial color="#e8f0fb" roughness={0.9} emissive="#6a8ac8" emissiveIntensity={0.2} /></mesh>
    {Array.from({ length: 70 }, (_, i) => { const h = rnd(5, 13), x = rnd(-90, 90), z = rnd(-120, -9); if (Math.abs(x) < 7 && z > -16) return null; return <group key={i} position={[x, 0, z]}><mesh position={[0, h / 2, 0]}><coneGeometry args={[h * 0.32, h, 7]} /><meshStandardMaterial color="#1a4a40" flatShading roughness={1} /></mesh><mesh position={[0, h * 0.72, 0]}><coneGeometry args={[h * 0.24, h * 0.5, 7]} /><meshStandardMaterial color="#f4f8ff" flatShading roughness={1} /></mesh></group>; })}
    <group position={[-9, 0, -14]}><mesh position={[0, 1.6, 0]}><boxGeometry args={[5, 3.2, 4]} /><meshStandardMaterial color="#6a4630" roughness={1} /></mesh><mesh position={[0, 4, 0]} rotation={[0, PI / 4, 0]}><coneGeometry args={[4.4, 2.2, 4]} /><meshStandardMaterial color="#f4f8ff" flatShading /></mesh><mesh position={[0, 1.6, 2.02]}><planeGeometry args={[1.2, 1.2]} /><meshBasicMaterial color="#ffc870" /></mesh>{glowSpot([0, 1.6, 2.4], 5, 'rgba(255,200,120,.6)')}</group>
    {cones(10, ['#3a4a6a', '#4a5a7a'], [-320, 320], [-480, -330], [80, 170])}
    <group ref={star} visible={false}><mesh><octahedronGeometry args={[0.2, 0]} /><meshBasicMaterial color="#fff7c0" /></mesh>{glowSpot([0, 0, 0], 2.4, 'rgba(255,240,170,.8)')}</group>
    <Sparkles n={160} center={[0, 6, -10]} box={[60, 16, 50]} size={0.35} color="#ffffff" rise={-0.25} />
  </>);
}

/* ---------- 8 · sunrise balloons above a sea of clouds ---------- */
const balloonTex = (c1: string, c2: string) => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x = cv.getContext('2d')!; for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? c1 : c2; x.fillRect(i * 16, 0, 16, 64); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
function Balloon({ p, s = 1, c1 = '#ff6f8f', c2 = '#ffd23f', g }: { p?: [number, number, number]; s?: number; c1?: string; c2?: string; g?: (o: THREE.Group | null) => void }) {
  const tex = useMemo(() => balloonTex(c1, c2), [c1, c2]);
  return (<group ref={g} position={p} scale={s}><mesh position={[0, 3.2, 0]} scale={[1, 1.15, 1]}><sphereGeometry args={[1.9, 18, 14]} /><meshStandardMaterial map={tex} roughness={0.6} emissive="#ffffff" emissiveIntensity={0.15} /></mesh>
    <mesh position={[0, 0.55, 0]}><boxGeometry args={[0.8, 0.55, 0.8]} /><meshStandardMaterial color="#8a5a30" roughness={0.9} /></mesh>
    {[[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].map(([x, z], i) => <mesh key={i} position={[x * 1.6, 1.55, z * 1.6]} rotation={[z * 0.9, 0, -x * 0.9]}><cylinderGeometry args={[0.012, 0.012, 1.9, 4]} /><meshBasicMaterial color="#5a3a20" /></mesh>)}</group>);
}
export function BalloonSky() {
  const far = useRef<THREE.Group[]>([]), cour = useRef<THREE.Group | null>(null);
  const F = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: rnd(-60, 60), y: rnd(2, 26), z: rnd(-120, -30), s: rnd(1.2, 2.6), c1: pickOf(['#ff6f8f', '#5ec8ff', '#ffd23f', '#b07cff', '#7dffb0', '#ff9a3c']), c2: pickOf(['#ffffff', '#ffe8a0', '#ffd0e0']), ph: i })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; far.current.forEach((b, i) => { if (b) { b.position.y = F[i].y + Math.sin(T * 0.4 + F[i].ph) * 0.8; b.position.x = F[i].x + Math.sin(T * 0.1 + F[i].ph) * 3; } });
    const c = cour.current; if (c) { c.visible = BD.v[9]; c.position.copy(BD.t[9]); c.rotation.y = Math.sin(T * 0.6) * 0.3; } });
  return (<>
    <SkyDome top="#5a8ae8" mid="#ff9ac0" bot="#ffd9a0" />
    <mesh position={[0, 6, -460]}><circleGeometry args={[44, 32]} /><meshBasicMaterial color="#fff0c8" fog={false} /></mesh>{glowSpot([0, 6, -455], 520, 'rgba(255,200,140,.9)')}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.05, -3]}><circleGeometry args={[8, 40]} /><meshStandardMaterial map={stoneTex('#c8b8a0', '#b8a890', [3, 3])} roughness={1} /></mesh>
    {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[Math.cos(i / 24 * PI * 2) * 7.6, 0.5, -3 + Math.sin(i / 24 * PI * 2) * 7.6]}><boxGeometry args={[0.12, 1, 0.12]} /><meshStandardMaterial color="#7a5a3a" /></mesh>)}
    {Array.from({ length: 40 }, (_, i) => <Cloud key={i} p={[rnd(-220, 220), rnd(-14, -4), rnd(-300, 6)]} s={rnd(8, 20)} color="#ffe6e0" opacity={0.92} />)}
    {F.map((b, i) => <Balloon key={i} g={o => { if (o) far.current[i] = o; }} p={[b.x, b.y, b.z]} s={b.s} c1={b.c1} c2={b.c2} />)}
    <Balloon g={o => { cour.current = o; }} s={1.1} c1="#ff4f7a" c2="#ffe08f" />
    <Sparkles n={90} center={[0, 6, -20]} box={[60, 20, 60]} size={0.5} color="#fff0c0" rise={0.1} />
  </>);
}

/* ---------- 9 · the glowing enchanted forest ---------- */
export function GlowForest() {
  const bloomK = useRef(0), bloom = useRef<THREE.Group>(null!), fl = useRef<THREE.InstancedMesh>(null!), cap = useRef<THREE.Mesh[]>([]);
  const M = useMemo(() => Array.from({ length: 22 }, () => ({ x: rnd(-34, 34), z: rnd(-50, -8), s: rnd(0.8, 3.2), c: pickOf(['#ff6fd0', '#6fe0ff', '#b06fff', '#7affb0']) })), []);
  useEffect(() => { const d = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < 160; i++) { d.position.set(rnd(-40, 40), 0.35, rnd(-60, -3)); d.scale.setScalar(rnd(0.5, 1.2)); d.updateMatrix(); fl.current.setMatrixAt(i, d.matrix); fl.current.setColorAt(i, c.set(pickOf(['#ff7ad0', '#7ae0ff', '#b890ff', '#ffe27a', '#7affc0']))); } fl.current.instanceMatrix.needsUpdate = true; if (fl.current.instanceColor) fl.current.instanceColor.needsUpdate = true; }, []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; cap.current.forEach((m, i) => { if (m) (m.material as THREE.MeshBasicMaterial).opacity = 0.75 + 0.2 * Math.sin(T * 1.3 + i); });
    if (bloom.current) { bloom.current.visible = BD.v[0]; bloom.current.position.set(BD.t[0].x, 0, BD.t[0].z); bloomK.current += ((BD.r[0] ? 1 : 0.08) - bloomK.current) * 0.04; bloom.current.scale.setScalar(Math.max(0.05, bloomK.current)); } });
  return (<>
    <SkyDome top="#02100f" mid="#04201c" bot="#0a3a30" />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -30]}><planeGeometry args={[200, 160]} /><meshStandardMaterial color="#0a2a22" roughness={1} emissive="#0a4a38" emissiveIntensity={0.3} /></mesh>
    {Array.from({ length: 40 }, (_, i) => { const x = (i % 2 ? 1 : -1) * rnd(9, 40), z = rnd(-70, 4), h = rnd(14, 26); return <group key={i} position={[x, 0, z]}><mesh position={[0, h / 2, 0]}><cylinderGeometry args={[0.6, 1.1, h, 8]} /><meshStandardMaterial color="#1a1a14" roughness={1} /></mesh><mesh position={[0, h, 0]}><sphereGeometry args={[rnd(4, 6), 10, 8]} /><meshStandardMaterial color="#0e4a3a" emissive="#0a6a50" emissiveIntensity={0.35} flatShading roughness={1} /></mesh></group>; })}
    {M.map((m, i) => <group key={i} position={[m.x, 0, m.z]}><mesh position={[0, m.s * 0.5, 0]}><cylinderGeometry args={[0.18 * m.s, 0.26 * m.s, m.s, 8]} /><meshStandardMaterial color="#e8dcc8" emissive={m.c} emissiveIntensity={0.25} /></mesh><mesh ref={r => { if (r) cap.current[i] = r; }} position={[0, m.s * 1.05, 0]} scale={[1, 0.6, 1]}><sphereGeometry args={[0.95 * m.s, 14, 10, 0, PI * 2, 0, PI / 2]} /><meshBasicMaterial color={m.c} transparent opacity={0.85} /></mesh>{glowSpot([0, m.s, 0], m.s * 5, 'rgba(160,255,230,.35)')}</group>)}
    <mesh rotation={[-PI / 2, 0, 0]} position={[-7, 0.03, -12]}><circleGeometry args={[6, 32]} /><meshStandardMaterial color="#0a3a5a" roughness={0.1} metalness={0.4} emissive="#1ad0ff" emissiveIntensity={0.55} /></mesh>
    <instancedMesh ref={fl} args={[undefined, undefined, 160]} frustumCulled={false}><sphereGeometry args={[0.2, 8, 6]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    <group ref={bloom} visible={false}><mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.03, 0.045, 0.9, 5]} /><meshStandardMaterial color="#3aa860" /></mesh><group position={[0, 0.9, 0]}>{[0, 1, 2, 3, 4, 5, 6, 7].map(k => <mesh key={k} position={[Math.cos(k * PI / 4) * 0.28, 0, Math.sin(k * PI / 4) * 0.28]} rotation={[-0.9, -k * PI / 4, 0]} scale={[0.14, 0.5, 0.05]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={k % 2 ? '#ff8ad8' : '#ffb8ea'} /></mesh>)}<mesh><sphereGeometry args={[0.16, 10, 8]} /><meshBasicMaterial color="#fff0a0" /></mesh>{glowSpot([0, 0, 0], 3, 'rgba(255,160,230,.7)')}</group></group>
    <Sparkles n={220} center={[0, 3, -20]} box={[70, 8, 70]} size={0.6} color="#d0ffb0" rise={0.08} />
    <Butterflies3D n={20} center={[0, 3, -14]} spread={[20, 2.5, 18]} glow palette={['#6fe0ff', '#ff6fd0', '#b06fff', '#7affb0']} size={1.2} />
  </>);
}

/* ---------- 10 · cloud kingdom with floating islands, a rainbow and kites ---------- */
export function CloudKingdom() {
  const isl = useRef<THREE.Group[]>([]), kite = useRef<THREE.Group>(null!);
  const I = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: rnd(-60, 60), y: rnd(-6, 26), z: rnd(-120, -24), s: rnd(1.5, 4), ph: i })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; isl.current.forEach((g, i) => { if (g) g.position.y = I[i].y + Math.sin(T * 0.35 + I[i].ph) * 1.1; }); if (kite.current) { kite.current.visible = BD.v[0]; kite.current.position.copy(BD.t[0]); kite.current.rotation.z = Math.sin(T * 1.4) * 0.25; } });
  return (<>
    <SkyDome top="#6a5ae0" mid="#ffa8b8" bot="#ffe0a0" />
    <mesh position={[40, 14, -480]}><circleGeometry args={[40, 32]} /><meshBasicMaterial color="#fff0c8" fog={false} /></mesh>{glowSpot([40, 14, -475], 520, 'rgba(255,200,150,.9)')}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -4]}><circleGeometry args={[9, 40]} /><meshStandardMaterial color="#7ad060" roughness={1} /></mesh>
    <mesh position={[0, -3, -4]}><coneGeometry args={[9, 10, 12]} /><meshStandardMaterial color="#8a6a58" flatShading roughness={1} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 4.6, 2.4, -6]}><cylinderGeometry args={[0.16, 0.16, 4.8, 8]} /><meshStandardMaterial color="#fffaf0" /></mesh>)}
    <mesh position={[0, 4.9, -6]}><coneGeometry args={[6, 1.8, 10]} /><meshStandardMaterial color="#ffc8d8" flatShading /></mesh>
    {[0xff5a5a, 0xff9a3c, 0xffe23f, 0x5ee07a, 0x5ec8ff, 0x7a6aff, 0xc86aff].map((c, i) => <mesh key={i} position={[0, 4, -140]} rotation={[0, 0, 0]}><torusGeometry args={[70 - i * 2.6, 1.4, 6, 40, PI]} /><meshBasicMaterial color={c} transparent opacity={0.6} fog={false} /></mesh>)}
    {I.map((it, i) => <group key={i} ref={g => { if (g) isl.current[i] = g; }} position={[it.x, it.y, it.z]} scale={it.s}><mesh position={[0, 0, 0]}><cylinderGeometry args={[2.4, 2.0, 0.5, 10]} /><meshStandardMaterial color="#7ad060" roughness={1} /></mesh><mesh position={[0, -1.4, 0]}><coneGeometry args={[2.0, 3, 10]} /><meshStandardMaterial color="#8a6a58" flatShading /></mesh>
      {i % 3 === 0 && <mesh position={[0, 1.3, 0]}><coneGeometry args={[0.5, 1.6, 6]} /><meshStandardMaterial color="#ffd27a" flatShading emissive="#8a5a10" emissiveIntensity={0.3} /></mesh>}{i % 3 === 1 && <mesh position={[0, 0.9, 0]}><sphereGeometry args={[0.7, 8, 6]} /><meshStandardMaterial color="#ff9fc8" flatShading /></mesh>}</group>)}
    {Array.from({ length: 36 }, (_, i) => <Cloud key={i} p={[rnd(-220, 220), rnd(-16, -3), rnd(-300, 4)]} s={rnd(8, 18)} color="#fff0f0" opacity={0.92} />)}
    <group ref={kite} visible={false}><mesh rotation={[0, 0, PI / 4]}><planeGeometry args={[0.7, 0.7]} /><meshBasicMaterial color="#ff5a8a" side={THREE.DoubleSide} /></mesh>{[1, 2, 3].map(k => <mesh key={k} position={[0.1 * (k % 2 ? 1 : -1), -0.55 - k * 0.22, 0]} scale={[0.12, 0.08, 0.02]}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color={['#ffe23f', '#5ec8ff', '#ffffff'][k - 1]} /></mesh>)}{glowSpot([0, 0, 0], 2.4, 'rgba(255,210,230,.6)')}</group>
    <Sparkles n={140} center={[0, 8, -20]} box={[70, 24, 60]} size={0.55} color="#fff4d0" rise={0.12} />
    <Butterflies3D n={18} center={[0, 4, -10]} spread={[16, 3, 12]} size={1.2} />
  </>);
}

/* ---------- the finale: the sakura tree grows and sheds pink petals ---------- */
export function SakuraFinale() {
  const tree = useRef<THREE.Group>(null!), crown = useRef<THREE.Group>(null!), blob = useRef<THREE.InstancedMesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []);
  const B = useMemo(() => Array.from({ length: 140 }, () => { const a = rnd(0, 6.3), r = Math.sqrt(Math.random()) * 5.2, y = rnd(-0.6, 2.4) + (1 - r / 5.2) * 1.6; return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, s: rnd(0.8, 1.7), c: pickOf(['#ffb3d1', '#ff9fc4', '#ffd0e0', '#ff8ab8', '#ffe0ec']) }; }), []);
  useEffect(() => { const c = new THREE.Color(); B.forEach((b, i) => blob.current.setColorAt(i, c.set(b.c))); if (blob.current.instanceColor) blob.current.instanceColor.needsUpdate = true; }, [B]);
  useFrame(({ clock }) => {
    const k = BDFX.sakura, T = clock.elapsedTime, g = sst(k / 0.6), cr = sst((k - 0.35) / 0.65);
    if (tree.current) { tree.current.scale.set(0.2 + g * 0.8, 0.02 + g * 0.98, 0.2 + g * 0.8); }
    if (crown.current) crown.current.scale.setScalar(Math.max(0.0001, cr));
    B.forEach((b, i) => { dummy.position.set(b.x + Math.sin(T * 0.5 + i) * 0.05, b.y + Math.sin(T * 0.6 + i) * 0.05, b.z); dummy.scale.setScalar(b.s * 1.2); dummy.updateMatrix(); blob.current.setMatrixAt(i, dummy.matrix); }); blob.current.instanceMatrix.needsUpdate = true;
  });
  return (<>
    <SkyDome top="#ff9ec8" mid="#ffcfe0" bot="#fff0f4" />
    <mesh position={[-60, 70, -400]}><circleGeometry args={[40, 32]} /><meshBasicMaterial color="#fff6f0" fog={false} /></mesh>{glowSpot([-60, 70, -395], 600, 'rgba(255,190,220,.9)')}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -40]}><circleGeometry args={[150, 48]} /><meshStandardMaterial color="#ffc8dc" roughness={1} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.03, -4]}><circleGeometry args={[11, 40]} /><meshStandardMaterial color="#ffe4ee" roughness={1} /></mesh>
    <group ref={tree} position={[0, 0, -4.5]}>
      <mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.45, 0.85, 4.4, 9]} /><meshStandardMaterial color="#6a4a44" roughness={1} /></mesh>
      {[[-1.2, 4.3, 0.4, 0.8], [1.3, 4.6, -0.2, -0.8], [0, 5.2, 0.8, 0.1], [-0.4, 4.9, -0.9, 0.5]].map(([x, y, z, r], i) => <mesh key={i} position={[x * 0.6, y, z * 0.6]} rotation={[0, 0, -r]}><cylinderGeometry args={[0.12, 0.25, 2.4, 6]} /><meshStandardMaterial color="#6a4a44" roughness={1} /></mesh>)}
      <group ref={crown} position={[0, 5.4, 0]}><instancedMesh ref={blob} args={[undefined, undefined, 140]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={0.8} flatShading emissive="#ff8ab8" emissiveIntensity={0.18} /></instancedMesh></group>
    </group>
    {Array.from({ length: 22 }, (_, i) => { const x = rnd(-60, 60), z = rnd(-110, -22); return <group key={i} position={[x, 0, z]}><mesh position={[0, 2, 0]}><cylinderGeometry args={[0.3, 0.5, 4, 6]} /><meshStandardMaterial color="#6a4a44" /></mesh><mesh position={[0, 5, 0]} scale={[1.5, 1, 1.5]}><icosahedronGeometry args={[3, 0]} /><meshStandardMaterial color="#ffb3d1" flatShading emissive="#ff8ab8" emissiveIntensity={0.15} /></mesh></group>; })}
    <PetalFall n={380} palette={['#ffb3d1', '#ff9fc4', '#ffd0e0', '#ffe0ec', '#ff8ab8']} size={0.14} box={[22, 14, 22]} speed={0.9} fx="sakura" />
    <Sparkles n={80} center={[0, 4, -6]} box={[30, 10, 30]} size={0.5} color="#ffd0e8" rise={0.1} />
    <Bursts at={[0, 38, -90]} spread={60} hy={[0, 40]} depth={[-20, 10]} scale={1.3} />
  </>);
}
void [cl, mix, ramp, flat];
