import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE, BD, BDFX } from './anchors';
import { rnd, pickOf, radialTex, stoneTex, woodTex } from './hpUtil';
import { Grounds } from './Hogwarts';
import { Rain, BirdFlock, Rise, SkyLanterns, Leapers, Snowman, PartyFall, SkyLive, SkySun, SkyClouds, SKYS, KS, SkyStars, SkyExtras, KingdomClouds, FloatingCandles, SpellCast, JellyBloom, Snowflakes, FallingStars, HeavenlyLight, FairyMagic, FireflyHearts, RIDE } from './bdayFx';
import { SeaMagic, ForestScenery } from './bdayScenic';
import { PI, cl, sst, mix, ramp, SkyDome, StarDome, PetalFall, Sparkles, Butterflies3D, Bursts, Cloud, FireText } from './bdayKit';

/* ================= the ten "reason worlds" (10 reasons each) + the sakura finale =================
 * Characters always stand around the origin (him x≈-0.75, her x≈+0.75, z≈0) facing the camera (z+).
 * The tappable item of a world is drawn by the HUD at BD.s[slot]; the 3D scene here only animates the "courier" (angel, bird, balloon …)
 * that carries it: it reads BD.t[0] (where the item is) and BD.r[0] (has it arrived). */
const flat = (c: string, r = 60, y = 0, z = 0) => <mesh rotation={[-PI / 2, 0, 0]} position={[0, y, z]}><circleGeometry args={[r, 48]} /><meshStandardMaterial color={c} roughness={1} /></mesh>;
const glowSpot = (p: [number, number, number], s: number, c: string) => <mesh position={p}><planeGeometry args={[s, s]} /><meshBasicMaterial map={radialTex(c)} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>;
function cones(n: number, pal: string[], x: [number, number], z: [number, number], h: [number, number], y0 = 0) {
  return Array.from({ length: n }, (_, i) => { const hh = rnd(h[0], h[1]); return <mesh key={i} position={[rnd(x[0], x[1]), y0 + hh / 2, rnd(z[0], z[1])]}><coneGeometry args={[hh * rnd(0.5, 0.8), hh, 7]} /><meshStandardMaterial color={pickOf(pal)} flatShading roughness={1} /></mesh>; });
}

/** a big soft light behind the couple that swells when a "magic" button is pressed */
function GlowBurst({ c = 'rgba(255,200,140,.9)', z = -3, s = 16 }: { c?: string; z?: number; s?: number }) {
  const m = useRef<THREE.MeshBasicMaterial>(null!), tex = useMemo(() => radialTex(c), [c]);
  useFrame(({ clock }) => { if (m.current) m.current.opacity = BDFX.glow * (0.75 + 0.25 * Math.sin(clock.elapsedTime * 3)); });
  return <mesh position={[0, 2.2, z]}><planeGeometry args={[s, s]} /><meshBasicMaterial ref={m} map={tex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>;
}
/** a rainbow arc: always faintly there (base) and brilliant when its button is pressed */
function RainbowArc({ base = 0, z = -60, r = 44, y = -2 }: { base?: number; z?: number; r?: number; y?: number }) {
  const ms = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame(() => { ms.current.forEach(m => { if (m) m.opacity = Math.min(0.85, base + BDFX.rainbow * 0.75); }); });
  return <group position={[0, y, z]}>{[0xff5a5a, 0xff9a3c, 0xffe23f, 0x5ee07a, 0x5ec8ff, 0x7a6aff, 0xc86aff].map((c, i) => <mesh key={i}><torusGeometry args={[r - i * 1.9, 1.0, 6, 48, PI]} /><meshBasicMaterial ref={m => { if (m) ms.current[i] = m; }} color={c} transparent opacity={0} depthWrite={false} fog={false} /></mesh>)}</group>;
}
/** a glowing wave rolling in (sea world) */
function WaveSurge() {
  const m = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => { if (!m.current) return; const k = BDFX.wave; m.current.visible = k > 0.03; m.current.position.z = -50 + ((clock.elapsedTime * 7) % 46); (m.current.material as THREE.MeshBasicMaterial).opacity = k * 0.8; });
  return <mesh ref={m} rotation={[-PI / 2, 0, 0]} position={[0, 0.12, -40]} visible={false}><planeGeometry args={[160, 5]} /><meshBasicMaterial color="#8affff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>;
}

/* ---------- 1 · moonlit lotus lake ---------- */
/** a real lotus: two rings of petals that start nearly closed (a bud) and swing open when the "Lotus glow" button is pressed, then glow */
const LOTUS_N = 260, PET_OUT = 9, PET_IN = 6, PET = PET_OUT + PET_IN;
export function LotusLake() {
  const pet = useRef<THREE.InstancedMesh>(null!), pad = useRef<THREE.InstancedMesh>(null!), cen = useRef<THREE.InstancedMesh>(null!), halo = useRef<THREE.InstancedMesh>(null!), pool = useRef<THREE.InstancedMesh>(null!), lake = useRef<THREE.MeshStandardMaterial>(null!), petM = useRef<THREE.MeshStandardMaterial>(null!), cenM = useRef<THREE.MeshBasicMaterial>(null!);
  const L = useMemo(() => Array.from({ length: LOTUS_N }, () => {   // lotuses fill the whole pond (kept clear of the boardwalk); nearer ones are bigger
    let x = 0, z = 0; do { x = rnd(-55, 55); z = -4 - Math.pow(Math.random(), 1.4) * 80; } while (Math.abs(x) < 6 && z > -15);
    return { x, z, s: rnd(1.0, 1.9) * (1 + Math.max(0, (z + 40)) * -0.004), rot: rnd(0, 6.3), d: Math.min(0.55, (Math.hypot(x, z + 10) / 100) * 0.9 + rnd(0, 0.12)), base: rnd(0.08, 0.3), ph: rnd(0, 6.3) };
  }), []);
  const bloom = useRef({ p: 0 }), tmpQ = useMemo(() => new THREE.Quaternion(), []), tmpQ2 = useMemo(() => new THREE.Quaternion(), []), tmpV = useMemo(() => new THREE.Vector3(), []), dm = useMemo(() => new THREE.Object3D(), []), ux = useMemo(() => new THREE.Vector3(1, 0, 0), []), uy = useMemo(() => new THREE.Vector3(0, 1, 0), []), hq = useMemo(() => new THREE.Quaternion(), []);
  const petGeo = useMemo(() => { const g = new THREE.SphereGeometry(0.5, 10, 8); g.scale(0.34, 0.07, 1); g.translate(0, 0, 0.5); return g; }, []);
  const tex = useMemo(() => radialTex('rgba(255,150,215,.95)'), []);
  useEffect(() => { const d = new THREE.Object3D(), c = new THREE.Color(), pal = ['#ff9fd0', '#ffc2e6', '#fff0f8', '#ff7fba'];
    L.forEach((l, i) => { d.position.set(l.x, 0.05, l.z); d.rotation.set(0, l.rot, 0); d.scale.setScalar(l.s); d.updateMatrix(); pad.current.setMatrixAt(i, d.matrix); const col = pickOf(pal); for (let k = 0; k < PET; k++) pet.current.setColorAt(i * PET + k, c.set(col).multiplyScalar(k >= PET_OUT ? 1.1 : 1)); });
    pad.current.instanceMatrix.needsUpdate = true; if (pet.current.instanceColor) pet.current.instanceColor.needsUpdate = true; }, [L]);
  useFrame(({ clock, camera }, dt) => {
    if (!pet.current) return; const T = clock.elapsedTime, B = bloom.current, g = BDFX.glow;
    B.p += ((g > 0.02 ? 1 : 0) - B.p) * Math.min(1, dt * (g > 0.02 ? 0.9 : 0.5));   // opens over ~3 s, closes slowly after the button's effect ends
    const lit = Math.max(g, B.p * 0.85);
    if (lake.current) lake.current.emissiveIntensity = 0.55 + 0.1 * Math.sin(T * 0.8) + lit * 0.35;
    if (petM.current) petM.current.emissiveIntensity = 0.12 + lit * 1.5;
    if (cenM.current) cenM.current.color.setRGB(1, 0.86 + 0.1 * lit, 0.55 + 0.3 * lit);
    hq.copy(camera.quaternion);
    L.forEach((l, i) => {
      const o = Math.min(1, Math.max(0, (B.p * 1.5 - l.d) / 0.9)), e = o * o * (3 - 2 * o), open = l.base + (1 - l.base) * e;   // each lotus opens a moment after the one before it, rippling out from the couple
      const sway = Math.sin(T * 0.9 + l.ph) * 0.02;
      for (let k = 0; k < PET; k++) {
        const outer = k < PET_OUT, cnt = outer ? PET_OUT : PET_IN, a = l.rot + (k / cnt) * 6.2832 + (outer ? 0 : 0.35);
        const elev = outer ? 1.38 - open * 1.12 : 1.5 - open * 0.7, len = (outer ? 0.62 : 0.46) * l.s * (0.78 + 0.22 * open), wid = (outer ? 1.0 : 0.85) * l.s;
        tmpQ.setFromAxisAngle(uy, a); tmpQ2.setFromAxisAngle(ux, -(elev + sway)); tmpQ.multiply(tmpQ2);
        tmpV.set(0, 0.05 + 0.05 * l.s, 0).add(dm.position.set(l.x, 0, l.z));
        dm.position.copy(tmpV); dm.quaternion.copy(tmpQ); dm.scale.set(wid, wid, len); dm.updateMatrix(); pet.current.setMatrixAt(i * PET + k, dm.matrix);
      }
      dm.quaternion.identity(); dm.position.set(l.x, 0.12 + 0.12 * l.s * (1 - open * 0.4), l.z); dm.scale.setScalar(l.s * (0.7 + 0.3 * open)); dm.updateMatrix(); cen.current.setMatrixAt(i, dm.matrix);
      const gl = Math.max(0, lit * (0.6 + 0.4 * Math.sin(T * 2 + l.ph)) * (e > 0.2 ? 1 : e * 5));   // glow only once she's opening
      dm.quaternion.copy(hq); dm.position.set(l.x, 0.55 * l.s, l.z); dm.scale.setScalar(Math.max(0.0001, l.s * 3.2 * gl)); dm.updateMatrix(); halo.current.setMatrixAt(i, dm.matrix);
      dm.rotation.set(-PI / 2, 0, 0); dm.position.set(l.x, 0.03, l.z); dm.scale.setScalar(Math.max(0.0001, l.s * 5.5 * gl)); dm.updateMatrix(); pool.current.setMatrixAt(i, dm.matrix); dm.rotation.set(0, 0, 0);
    });
    [pet, cen, halo, pool].forEach(r => { r.current.instanceMatrix.needsUpdate = true; });
  });
  return (<>
    <SkyDome top="#050a26" mid="#17206a" bot="#3a3a86" /><StarDome moonPos={[-120, 160, -520]} />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.05, -60]}><planeGeometry args={[600, 400]} /><meshStandardMaterial ref={lake} color="#0a1a40" roughness={0.12} metalness={0.5} emissive="#10306a" emissiveIntensity={0.55} /></mesh>
    <mesh position={[0, -0.12, -3]}><boxGeometry args={[7, 0.22, 20]} /><meshStandardMaterial map={woodTex([2, 6])} roughness={0.9} /></mesh>
    {[-3.4, 3.4].flatMap(x => [4, -4, -11].map(z => <group key={`${x}${z}`} position={[x, 0, z]}><mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.07, 0.09, 1.6, 6]} /><meshStandardMaterial color="#3a2a1c" /></mesh><mesh position={[0, 1.7, 0]}><sphereGeometry args={[0.2, 10, 8]} /><meshBasicMaterial color="#ffc890" /></mesh>{glowSpot([0, 1.7, 0.2], 2.6, 'rgba(255,190,130,.6)')}</group>))}
    <instancedMesh ref={pad} args={[undefined, undefined, LOTUS_N]} frustumCulled={false}><cylinderGeometry args={[0.8, 0.8, 0.03, 14]} /><meshStandardMaterial color="#1f6a45" roughness={0.8} /></instancedMesh>
    <instancedMesh ref={pool} args={[undefined, undefined, LOTUS_N]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.8} fog={false} /></instancedMesh>
    <instancedMesh ref={pet} args={[petGeo, undefined, LOTUS_N * PET]} frustumCulled={false}><meshStandardMaterial ref={petM} roughness={0.55} emissive="#ff5aa8" emissiveIntensity={0.12} side={THREE.DoubleSide} /></instancedMesh>
    <instancedMesh ref={cen} args={[undefined, undefined, LOTUS_N]} frustumCulled={false}><sphereGeometry args={[0.16, 8, 6]} /><meshBasicMaterial ref={cenM} color="#ffe6a0" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={halo} args={[undefined, undefined, LOTUS_N]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.7} fog={false} /></instancedMesh>
    {cones(18, ['#0a1230', '#101a40'], [-300, 300], [-460, -300], [60, 150])}
    <Sparkles n={140} center={[0, 5, -30]} box={[90, 14, 80]} size={0.55} color="#ffd0ee" rise={0.12} />
    <Sparkles n={60} center={[0, 2.5, -10]} box={[40, 5, 30]} size={0.4} color="#b8ffd0" rise={0.05} />
    <Butterflies3D n={26} center={[0, 3, -12]} spread={[16, 2.5, 14]} glow palette={['#ff8fd0', '#8fd0ff', '#ffe08f', '#b8a0ff', '#8fffd0']} size={1.2} />
    <SkyLanterns n={60} />
    <GlowBurst c="rgba(255,150,210,.9)" />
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
    <Rain /><RainbowArc base={0.0} /><BirdFlock ambient={0.1} /><BirdFlock n={56} />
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
export function HogwartsOwl() { return (<><Grounds winter={false} /><OwlRod /><Sparkles n={40} center={[0, 3, -4]} box={[14, 6, 10]} size={0.4} color="#ffe9a0" /><FloatingCandles n={70} /><SpellCast /></>); }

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
    {Array.from({ length: 14 }, (_, i) => <Cloud key={`c${i}`} p={[rnd(-120, 120), rnd(-8, 6), rnd(-160, -34)]} s={rnd(6, 14)} color="#b8aaf0" opacity={0.6} />)}
    {Array.from({ length: 9 }, (_, i) => <Angel key={i} g={o => { if (o) choir.current[i] = o; }} flap={0.9} />)}
    <Angel g={o => { courier.current = o; }} flap={1.6} />
    {glowSpot([0, 14, -80], 220, 'rgba(180,160,255,.5)')}
    <Sparkles n={150} center={[0, 8, -20]} box={[70, 24, 60]} size={0.55} color="#e8e0ff" rise={0.1} />
    <PetalFall n={150} palette={['#ffffff', '#f4f0ff', '#e8f0ff']} size={0.13} box={[16, 12, 14]} speed={0.6} fx="feathers" feather />
    <HeavenlyLight />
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
  const lake = useRef<THREE.MeshStandardMaterial>(null!), sp = useRef<THREE.InstancedMesh>(null!), spM = useRef<THREE.MeshBasicMaterial>(null!), dry = useRef<THREE.Group>(null!), dummy = useMemo(() => new THREE.Object3D(), []);
  const SP = useMemo(() => Array.from({ length: 160 }, () => ({ x: rnd(-90, 90), z: rnd(-160, -10), ph: rnd(0, 6.3), v: rnd(1, 3) })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; const c = SKYS.cur; if (lake.current) { lake.current.color.copy(c.lake); lake.current.emissive.copy(c.lakeEm); lake.current.emissiveIntensity = c.lakeEmI + 0.05 * Math.sin(T); } if (spM.current) spM.current.color.copy(c.sparkCol); if (dry.current) dry.current.visible = c.rain < 0.5; SP.forEach((s, i) => { dummy.position.set(s.x, 0.04, s.z); dummy.scale.setScalar(Math.max(0.0001, Math.sin(T * s.v + s.ph)) * 0.45 * c.spark); dummy.updateMatrix(); sp.current.setMatrixAt(i, dummy.matrix); }); sp.current.instanceMatrix.needsUpdate = true; });
  return (<>
    <SkyLive />
    <SkySun />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.1, -120]}><planeGeometry args={[700, 420]} /><meshStandardMaterial ref={lake} color="#22a8c8" roughness={0.1} metalness={0.45} emissive="#1a7aa8" emissiveIntensity={0.25} /></mesh>
    <instancedMesh ref={sp} args={[undefined, undefined, 160]} frustumCulled={false}><circleGeometry args={[1, 6]} /><meshBasicMaterial ref={spM} color="#ffffff" side={THREE.DoubleSide} /></instancedMesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0.5, 0, -1]}><circleGeometry args={[9, 40]} /><meshStandardMaterial color="#6cc050" roughness={1} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0.5, -0.03, -1]}><ringGeometry args={[8.6, 9.6, 40]} /><meshStandardMaterial color="#e8d6a0" roughness={1} /></mesh>
    <group position={[5, 0, -2.6]}><mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.45, 0.8, 4.4, 10]} /><meshStandardMaterial color="#6a4a30" roughness={1} /></mesh>
      <mesh position={[-0.7, 3.6, 0.2]} rotation={[0, 0, 0.9]}><cylinderGeometry args={[0.12, 0.2, 2.4, 6]} /><meshStandardMaterial color="#6a4a30" /></mesh>
      {[[0, 5.4, 0, 2.7], [-1.9, 4.6, 0.3, 1.9], [1.9, 4.8, -0.3, 2.0], [0.3, 6.6, 0, 1.8], [-1.0, 5.9, 0.8, 1.6]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 14, 10]} /><meshStandardMaterial color={['#3f9a3a', '#4aa840', '#368a34', '#52b248', '#3f9a3a'][i]} roughness={1} flatShading /></mesh>)}</group>
    {cones(9, ['#7a96b8', '#8aa6c6'], [-260, 260], [-420, -300], [50, 120])}
    {[-12, 16, -22].map((x, i) => <group key={i} position={[x, 0, -26 - i * 12]}><mesh position={[0, 0.2, 0]}><boxGeometry args={[2.4, 0.4, 0.9]} /><meshStandardMaterial color="#c0602a" /></mesh><mesh position={[0, 2, 0]}><planeGeometry args={[0.1, 3.4]} /><meshBasicMaterial color="#fff" /></mesh><mesh position={[0.6, 1.8, 0]} rotation={[0, 0, 0]}><coneGeometry args={[1.1, 3.2, 3]} /><meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} flatShading /></mesh></group>)}
    <SkyClouds />
    <group ref={dry}><Butterflies3D n={14} center={[0, 2.2, -4]} spread={[10, 1.6, 8]} size={1.1} /></group>
    <Songbird color={birdColor} /><BirdFlock ambient={0.1} /><BirdFlock n={56} /><Rain n={900} /><RainbowArc base={0} />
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
    <SeaMagic />
    {Array.from({ length: 8 }, (_, i) => <mesh key={i} ref={m => { if (m) foam.current[i] = m; }} rotation={[-PI / 2, 0, 0]} position={[0, 0.03, -6 - i * 3.4]}><planeGeometry args={[120, 0.6]} /><meshBasicMaterial color="#9affff" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}
    {J.map((j, i) => <group key={i} ref={g => { if (g) jelly.current[i] = g; }} position={[j.x, j.y, j.z]}><mesh scale={[1.2 * j.s, 0.9 * j.s, 1.2 * j.s]}><sphereGeometry args={[0.6, 12, 8, 0, PI * 2, 0, PI / 2]} /><meshBasicMaterial color={j.c} transparent opacity={0.65} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>
      {[0, 1, 2, 3, 4].map(k => <mesh key={k} position={[Math.cos(k * 1.26) * 0.3 * j.s, -0.6 * j.s, Math.sin(k * 1.26) * 0.3 * j.s]}><cylinderGeometry args={[0.02, 0.01, 1.2 * j.s, 4]} /><meshBasicMaterial color={j.c} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh>)}{glowSpot([0, 0, 0], 3.2 * j.s, 'rgba(120,255,255,.5)')}</group>)}
    <group ref={bottle} visible={false}><mesh rotation={[0, 0, 0]}><cylinderGeometry args={[0.11, 0.13, 0.5, 10]} /><meshStandardMaterial color="#9ae8ff" transparent opacity={0.6} emissive="#4ad8ff" emissiveIntensity={0.8} /></mesh><mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.05, 0.08, 0.14, 8]} /><meshStandardMaterial color="#9ae8ff" transparent opacity={0.6} /></mesh><mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.055, 0.055, 0.06, 8]} /><meshStandardMaterial color="#8a5a2a" /></mesh>{glowSpot([0, 0, 0], 1.6, 'rgba(120,240,255,.7)')}</group>
    <Sparkles n={120} center={[0, 1.5, -6]} box={[50, 4, 30]} size={0.5} color="#9affff" rise={0.06} />
    <Sparkles n={60} center={[0, 6, -30]} box={[80, 10, 60]} size={0.45} color="#d0b8ff" rise={0.1} />
    {glowSpot([0, 0.2, -90], 340, 'rgba(60,200,255,.35)')}
    <JellyBloom /><WaveSurge />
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
    <Snowman /><Snowflakes ambient={0} />
    <FallingStars />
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

/** The balloon ride (the 🌄 button): a real basket + envelope that lifts the couple up, and a whole patchwork countryside far below — only drawn while riding */
const landTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const x = cv.getContext('2d')!; let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  x.fillStyle = '#9fcf72'; x.fillRect(0, 0, 1024, 1024); const P = ['#8fc267', '#b6d977', '#d9cf6a', '#e8c96a', '#7fb866', '#c9a35e', '#a8d08a', '#e9a9bf', '#6fae5e', '#f0dc86'];
  for (let i = 0; i < 520; i++) { const w = 30 + r() * 110, h = 24 + r() * 90, px = r() * 1024, py = r() * 1024; x.fillStyle = P[Math.floor(r() * P.length)]; x.fillRect(px, py, w, h); x.strokeStyle = 'rgba(70,110,50,.35)'; x.lineWidth = 2; x.strokeRect(px, py, w, h); if (r() < 0.5) { x.strokeStyle = 'rgba(0,0,0,.07)'; x.lineWidth = 1; for (let k = 4; k < w; k += 6) { x.beginPath(); x.moveTo(px + k, py); x.lineTo(px + k, py + h); x.stroke(); } } }
  x.strokeStyle = '#7cc2ee'; x.lineWidth = 22; x.lineCap = 'round'; x.beginPath(); for (let k = 0; k <= 64; k++) { const u = k / 64, px = u * 1024, py = 512 + Math.sin(u * 6.283 * 2 + 0.6) * 150 + Math.sin(u * 6.283 * 5) * 28; k ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 6; x.stroke();
  x.strokeStyle = 'rgba(200,170,120,.55)'; x.lineWidth = 5; x.beginPath(); for (let k = 0; k <= 40; k++) { const u = k / 40, px = u * 1024, py = 200 + Math.sin(u * 6.283 * 3 + 2) * 90; k ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
  t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.anisotropy = 4; return t; }; })();
function BalloonRide() {
  const bal = useRef<THREE.Group>(null!), env = useRef<THREE.Group>(null!), land = useRef<THREE.Group>(null!), flame = useRef<THREE.Sprite>(null!), cl = useRef<THREE.Group>(null!);
  const tex = useMemo(() => balloonTex('#ff4f7a', '#ffe08f'), []), gt = useMemo(() => landTex(), []), ftex = useMemo(() => radialTex('rgba(255,170,70,1)'), []);
  const trees = useRef<THREE.InstancedMesh>(null!), walls = useRef<THREE.InstancedMesh>(null!), roofs = useRef<THREE.InstancedMesh>(null!);
  const rope = useMemo(() => [[-1.15, -0.8], [1.15, -0.8], [-1.15, 0.8], [1.15, 0.8]].map(([x, z]) => { const a = new THREE.Vector3(x, 1.05, z), b = new THREE.Vector3(x * 1.4, 3.3, z * 1.9), m = a.clone().add(b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return { m, q, L: a.distanceTo(b) }; }), []);
  useEffect(() => { const d = new THREE.Object3D(), c = new THREE.Color(); let seed = 11; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 900; i++) { const a = r() * 6.283, rr = 30 + Math.sqrt(r()) * 900; d.position.set(Math.cos(a) * rr, 4, Math.sin(a) * rr - 150); d.scale.setScalar(0.7 + r() * 1.1); d.rotation.set(0, 0, 0); d.updateMatrix(); trees.current.setMatrixAt(i, d.matrix); trees.current.setColorAt(i, c.set(['#3f8a4a', '#4c9a52', '#2f7a46', '#5aa656', '#6bb35c'][i % 5])); }
    for (let v = 0; v < 16; v++) { const cx = (r() - 0.5) * 1300, cz = -150 + (r() - 0.5) * 1100; for (let k = 0; k < 7; k++) { const i = v * 7 + k, x = cx + (r() - 0.5) * 50, z = cz + (r() - 0.5) * 50, s = 0.8 + r() * 0.6; d.position.set(x, 3, z); d.scale.set(8 * s, 6 * s, 8 * s); d.updateMatrix(); walls.current.setMatrixAt(i, d.matrix); walls.current.setColorAt(i, c.set(['#fff3e6', '#ffe8cf', '#f7ddc0'][i % 3])); d.position.set(x, 8.2 * s, z); d.scale.set(6.6 * s, 4.2 * s, 6.6 * s); d.rotation.set(0, Math.PI / 4, 0); d.updateMatrix(); roofs.current.setMatrixAt(i, d.matrix); roofs.current.setColorAt(i, c.set(['#d2563c', '#c24a3a', '#b8503c', '#e07a4a'][i % 4])); d.rotation.set(0, 0, 0); } }
    [trees, walls, roofs].forEach(m => { m.current.instanceMatrix.needsUpdate = true; if (m.current.instanceColor) m.current.instanceColor.needsUpdate = true; }); }, []);
  const mount = useMemo(() => Array.from({ length: 16 }, (_, i) => { const a = -1.2 + i / 15 * 2.4 + Math.PI, R = 760 + (i % 4) * 90; return { x: Math.sin(a) * R * 1.1, z: -Math.abs(Math.cos(a)) * R - 200, r: 110 + (i * 37) % 70, h: 140 + (i * 53) % 110, c: ['#8794c4', '#7a86b8', '#9aa4d0'][i % 3] }; }), []);
  const hills = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: Math.sin(i * 2.4) * (180 + i * 38), z: -60 - Math.abs(Math.cos(i * 1.7)) * (200 + i * 30), r: 40 + (i * 29) % 60, c: ['#86c16a', '#7bb860', '#93c878'][i % 3] })), []);
  const clouds = useMemo(() => [...Array.from({ length: 14 }, (_, i) => ({ p: [(i % 2 ? 1 : -1) * (36 + (i * 23) % 60), 8 + (i * 17) % 88, -140 + (i * 41) % 190] as [number, number, number], s: 6 + (i * 7) % 8 })), ...Array.from({ length: 12 }, (_, i) => ({ p: [-260 + i * 48, -42 + (i % 3) * 8, -220 + (i * 61) % 300] as [number, number, number], s: 16 + (i * 5) % 14 }))], []);
  useFrame(({ clock }) => { const on = RIDE.t >= 0, T = clock.elapsedTime; if (!bal.current) return; bal.current.visible = on; land.current.visible = on; cl.current.visible = on; if (!on) return;
    bal.current.position.set(RIDE.bx, RIDE.alt, RIDE.bz); env.current.rotation.z = Math.sin(T * 0.7) * 0.025; env.current.rotation.x = Math.sin(T * 0.5) * 0.02;
    const burn = Math.pow(Math.max(0, Math.sin(RIDE.t * 0.85)), 6); flame.current.scale.set(0.5 + burn * 1.1, 0.8 + burn * 1.7, 1); (flame.current.material as THREE.SpriteMaterial).opacity = 0.35 + burn * 0.65; });
  const bm = (c: string, r = 0.9) => <meshStandardMaterial color={c} roughness={r} />;
  return (<>
    <group ref={bal} visible={false}>
      <mesh position={[0, 0.06, 0]}><boxGeometry args={[2.5, 0.12, 1.7]} />{bm('#8a5a2e')}</mesh>
      <mesh position={[0, 0.55, 0.85]}><boxGeometry args={[2.5, 0.95, 0.08]} />{bm('#b8824a')}</mesh><mesh position={[0, 0.55, -0.85]}><boxGeometry args={[2.5, 0.95, 0.08]} />{bm('#b8824a')}</mesh>
      <mesh position={[1.25, 0.55, 0]}><boxGeometry args={[0.08, 0.95, 1.7]} />{bm('#b8824a')}</mesh><mesh position={[-1.25, 0.55, 0]}><boxGeometry args={[0.08, 0.95, 1.7]} />{bm('#b8824a')}</mesh>
      <mesh position={[0, 1.04, 0.85]}><boxGeometry args={[2.6, 0.1, 0.14]} />{bm('#6a4426')}</mesh><mesh position={[0, 1.04, -0.85]}><boxGeometry args={[2.6, 0.1, 0.14]} />{bm('#6a4426')}</mesh>
      <mesh position={[1.25, 1.04, 0]}><boxGeometry args={[0.14, 0.1, 1.8]} />{bm('#6a4426')}</mesh><mesh position={[-1.25, 1.04, 0]}><boxGeometry args={[0.14, 0.1, 1.8]} />{bm('#6a4426')}</mesh>
      {[0.5, 0.8].map((y, k) => <mesh key={k} position={[0, y, 0.9]}><boxGeometry args={[2.5, 0.05, 0.02]} />{bm('#8a5a2e')}</mesh>)}
      <group ref={env}>
        {rope.map((r, k) => <mesh key={k} position={r.m} quaternion={r.q}><cylinderGeometry args={[0.018, 0.018, r.L, 5]} /><meshBasicMaterial color="#5a3a20" /></mesh>)}
        <mesh position={[0, 7.3, 0]} scale={[1, 1.22, 1]}><sphereGeometry args={[3.5, 28, 20]} /><meshStandardMaterial map={tex} roughness={0.55} emissive="#ffffff" emissiveIntensity={0.2} /></mesh>
        <mesh position={[0, 3.3, 0]}><cylinderGeometry args={[1.7, 1.1, 0.9, 16, 1, true]} /><meshStandardMaterial map={tex} roughness={0.6} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 2.35, 0]}><cylinderGeometry args={[0.07, 0.1, 0.4, 8]} /><meshStandardMaterial color="#c9a05a" metalness={0.7} roughness={0.3} /></mesh>
        <sprite ref={flame} position={[0, 2.85, 0]}><spriteMaterial map={ftex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></sprite>
      </group>
    </group>
    <group ref={cl} visible={false}>{clouds.map((c, i) => <Cloud key={i} p={c.p} s={c.s} color="#fff0ee" opacity={0.9} />)}</group>
    <group ref={land} position={[0, -140, 0]} visible={false}>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -150]}><planeGeometry args={[3600, 3600]} /><meshBasicMaterial map={gt} color="#fff2e8" /></mesh>
      {[[-160, -380, 90, 50], [220, -250, 70, 36], [-60, -120, 55, 28]].map(([x, z, rx, rz], i) => <mesh key={i} rotation={[-PI / 2, 0, 0]} position={[x, 0.4, z]} scale={[rx, rz, 1]}><circleGeometry args={[1, 28]} /><meshBasicMaterial color="#79b8e8" /></mesh>)}
      {hills.map((h, i) => <mesh key={i} position={[h.x, 0, h.z]} scale={[h.r * 2, h.r * 0.5, h.r * 2]}><sphereGeometry args={[1, 14, 8, 0, PI * 2, 0, PI / 2]} /><meshBasicMaterial color={h.c} /></mesh>)}
      {mount.map((m, i) => <group key={i} position={[m.x, 0, m.z]}><mesh position={[0, m.h / 2, 0]}><coneGeometry args={[m.r, m.h, 7]} /><meshBasicMaterial color={m.c} /></mesh><mesh position={[0, m.h * 0.84, 0]}><coneGeometry args={[m.r * 0.34, m.h * 0.34, 7]} /><meshBasicMaterial color="#fff6f6" /></mesh></group>)}
      <instancedMesh ref={trees} args={[undefined, undefined, 900]} frustumCulled={false}><coneGeometry args={[3.2, 9, 6]} /><meshBasicMaterial /></instancedMesh>
      <instancedMesh ref={walls} args={[undefined, undefined, 112]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial /></instancedMesh>
      <instancedMesh ref={roofs} args={[undefined, undefined, 112]} frustumCulled={false}><coneGeometry args={[1, 1, 4]} /><meshBasicMaterial /></instancedMesh>
    </group>
  </>);
}
export function BalloonSky() {
  const far = useRef<THREE.Group[]>([]), cour = useRef<THREE.Group | null>(null), sunG = useRef<THREE.Group>(null!);
  const F = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: rnd(-60, 60), y: rnd(2, 26), z: rnd(-120, -30), s: rnd(1.2, 2.6), c1: pickOf(['#ff6f8f', '#5ec8ff', '#ffd23f', '#b07cff', '#7dffb0', '#ff9a3c']), c2: pickOf(['#ffffff', '#ffe8a0', '#ffd0e0']), ph: i })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; far.current.forEach((b, i) => { if (b) { b.position.y = F[i].y + Math.sin(T * 0.4 + F[i].ph) * 0.8; b.position.x = F[i].x + Math.sin(T * 0.1 + F[i].ph) * 3; } });
    if (sunG.current) { sunG.current.position.y = RIDE.t >= 0 ? RIDE.alt * 0.97 : 0; sunG.current.position.x = RIDE.t >= 0 ? 170 : 0; }   // the sun stays on the horizon as they rise
    const c = cour.current; if (c) { c.visible = BD.v[9]; c.position.copy(BD.t[9]); c.rotation.y = Math.sin(T * 0.6) * 0.3; } });
  return (<>
    <SkyDome top="#5a8ae8" mid="#ff9ac0" bot="#ffd9a0" />
    <group ref={sunG}><mesh position={[0, 6, -460]}><circleGeometry args={[44, 32]} /><meshBasicMaterial color="#fff0c8" fog={false} /></mesh>{glowSpot([0, 6, -455], 520, 'rgba(255,200,140,.9)')}</group>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.05, -3]}><circleGeometry args={[8, 40]} /><meshStandardMaterial map={stoneTex('#c8b8a0', '#b8a890', [3, 3])} roughness={1} /></mesh>
    {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[Math.cos(i / 24 * PI * 2) * 7.6, 0.5, -3 + Math.sin(i / 24 * PI * 2) * 7.6]}><boxGeometry args={[0.12, 1, 0.12]} /><meshStandardMaterial color="#7a5a3a" /></mesh>)}
    {Array.from({ length: 40 }, (_, i) => <Cloud key={i} p={[rnd(-220, 220), rnd(-14, -4), rnd(-300, -34)]} s={rnd(8, 20)} color="#ffe6e0" opacity={0.92} />)}
    {F.map((b, i) => <Balloon key={i} g={o => { if (o) far.current[i] = o; }} p={[b.x, b.y, b.z]} s={b.s} c1={b.c1} c2={b.c2} />)}
    <Balloon g={o => { cour.current = o; }} s={1.1} c1="#ff4f7a" c2="#ffe08f" />
    <Sparkles n={90} center={[0, 6, -20]} box={[60, 20, 60]} size={0.5} color="#fff0c0" rise={0.1} />
    <Rise fx="balloons" shape="heart" n={26} colors={['#ff4f7a', '#ff6fa5', '#ff8fb8', '#e8346a', '#ffb0c8', '#ff5a5a']} box={[20, 24, 10]} origin={[0, -2, -2]} speed={1.05} />
    <Rise fx="balloons" shape="balloon" n={34} colors={['#ff5a8a', '#ffd23f', '#5ec8ff', '#b07cff', '#ff9a3c', '#7dffb0']} box={[22, 26, 12]} origin={[0, -2, -3]} speed={1.2} />
    <BalloonRide />
  </>);
}

/* ---------- 9 · the glowing enchanted forest ---------- */
export function GlowForest() {
  const bloomK = useRef(0), bloom = useRef<THREE.Group>(null!), cap = useRef<THREE.Mesh[]>([]);
  const M = useMemo(() => Array.from({ length: 22 }, () => ({ x: rnd(-34, 34), z: rnd(-50, -8), s: rnd(0.8, 3.2), c: pickOf(['#ff6fd0', '#6fe0ff', '#b06fff', '#7affb0']) })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; cap.current.forEach((m, i) => { if (m) (m.material as THREE.MeshBasicMaterial).opacity = 0.75 + 0.2 * Math.sin(T * 1.3 + i); });
    if (bloom.current) { bloom.current.visible = BD.v[0]; bloom.current.position.set(BD.t[0].x, 0, BD.t[0].z); bloomK.current += ((BD.r[0] ? 1 : 0.08) - bloomK.current) * 0.04; bloom.current.scale.setScalar(Math.max(0.05, bloomK.current)); } });
  return (<>
    <SkyDome top="#02100f" mid="#04201c" bot="#0a3a30" />
    <ForestScenery />
    {M.map((m, i) => <group key={i} position={[m.x, 0, m.z]}><mesh position={[0, m.s * 0.5, 0]}><cylinderGeometry args={[0.18 * m.s, 0.26 * m.s, m.s, 8]} /><meshStandardMaterial color="#e8dcc8" emissive={m.c} emissiveIntensity={0.25} /></mesh><mesh ref={r => { if (r) cap.current[i] = r; }} position={[0, m.s * 1.05, 0]} scale={[1, 0.6, 1]}><sphereGeometry args={[0.95 * m.s, 14, 10, 0, PI * 2, 0, PI / 2]} /><meshBasicMaterial color={m.c} transparent opacity={0.85} /></mesh>{glowSpot([0, m.s, 0], m.s * 5, 'rgba(160,255,230,.35)')}</group>)}
    <mesh rotation={[-PI / 2, 0, 0]} position={[-7, 0.03, -12]}><circleGeometry args={[6, 32]} /><meshStandardMaterial color="#0a3a5a" roughness={0.1} metalness={0.4} emissive="#1ad0ff" emissiveIntensity={0.55} /></mesh>
    <group ref={bloom} visible={false}><mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.03, 0.045, 0.9, 5]} /><meshStandardMaterial color="#3aa860" /></mesh><group position={[0, 0.9, 0]}>{[0, 1, 2, 3, 4, 5, 6, 7].map(k => <mesh key={k} position={[Math.cos(k * PI / 4) * 0.28, 0, Math.sin(k * PI / 4) * 0.28]} rotation={[-0.9, -k * PI / 4, 0]} scale={[0.14, 0.5, 0.05]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={k % 2 ? '#ff8ad8' : '#ffb8ea'} /></mesh>)}<mesh><sphereGeometry args={[0.16, 10, 8]} /><meshBasicMaterial color="#fff0a0" /></mesh>{glowSpot([0, 0, 0], 3, 'rgba(255,160,230,.7)')}</group></group>
    <Butterflies3D n={20} center={[0, 3, -14]} spread={[20, 2.5, 18]} glow palette={['#6fe0ff', '#ff6fd0', '#b06fff', '#7affb0']} size={1.2} />
    <FairyMagic /><FireflyHearts />
  </>);
}

/* ---------- 10 · cloud kingdom with floating islands, a rainbow and kites ---------- */
export function CloudKingdom() {
  const isl = useRef<THREE.Group[]>([]), kite = useRef<THREE.Group>(null!);
  const I = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: rnd(-60, 60), y: rnd(-6, 26), z: rnd(-120, -24), s: rnd(1.5, 4), ph: i })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; isl.current.forEach((g, i) => { if (g) g.position.y = I[i].y + Math.sin(T * 0.35 + I[i].ph) * 1.1; }); if (kite.current) { kite.current.visible = BD.v[0]; kite.current.position.copy(BD.t[0]); kite.current.rotation.z = Math.sin(T * 1.4) * 0.25; } });
  return (<>
    <SkyLive src={KS} /><SkySun src={KS} /><SkyStars /><SkyStars k="nebula" n={1400} size={1.6} /><SkyExtras />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -4]}><circleGeometry args={[9, 40]} /><meshStandardMaterial color="#7ad060" roughness={1} /></mesh>
    <mesh position={[0, -3, -4]}><coneGeometry args={[9, 10, 12]} /><meshStandardMaterial color="#8a6a58" flatShading roughness={1} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 4.6, 2.4, -6]}><cylinderGeometry args={[0.16, 0.16, 4.8, 8]} /><meshStandardMaterial color="#fffaf0" /></mesh>)}
    <mesh position={[0, 4.9, -6]}><coneGeometry args={[6, 1.8, 10]} /><meshStandardMaterial color="#ffc8d8" flatShading /></mesh>
    <RainbowArc base={0.28} z={-140} r={70} y={4} />
    {I.map((it, i) => <group key={i} ref={g => { if (g) isl.current[i] = g; }} position={[it.x, it.y, it.z]} scale={it.s}><mesh position={[0, 0, 0]}><cylinderGeometry args={[2.4, 2.0, 0.5, 10]} /><meshStandardMaterial color="#7ad060" roughness={1} /></mesh><mesh position={[0, -1.4, 0]}><coneGeometry args={[2.0, 3, 10]} /><meshStandardMaterial color="#8a6a58" flatShading /></mesh>
      {i % 3 === 0 && <mesh position={[0, 1.3, 0]}><coneGeometry args={[0.5, 1.6, 6]} /><meshStandardMaterial color="#ffd27a" flatShading emissive="#8a5a10" emissiveIntensity={0.3} /></mesh>}{i % 3 === 1 && <mesh position={[0, 0.9, 0]}><sphereGeometry args={[0.7, 8, 6]} /><meshStandardMaterial color="#ff9fc8" flatShading /></mesh>}</group>)}
    <KingdomClouds />
    <group ref={kite} visible={false}><mesh rotation={[0, 0, PI / 4]}><planeGeometry args={[0.7, 0.7]} /><meshBasicMaterial color="#ff5a8a" side={THREE.DoubleSide} /></mesh>{[1, 2, 3].map(k => <mesh key={k} position={[0.1 * (k % 2 ? 1 : -1), -0.55 - k * 0.22, 0]} scale={[0.12, 0.08, 0.02]}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color={['#ffe23f', '#5ec8ff', '#ffffff'][k - 1]} /></mesh>)}{glowSpot([0, 0, 0], 2.4, 'rgba(255,210,230,.6)')}</group>
    <Sparkles n={140} center={[0, 8, -20]} box={[70, 24, 60]} size={0.55} color="#fff4d0" rise={0.12} />
    <Butterflies3D n={18} center={[0, 4, -10]} spread={[16, 3, 12]} size={1.2} />
    <BirdFlock ambient={0.1} />
  </>);
}

/* ---------- the finale: the sakura tree grows into a big round blossom crown, sheds petals + leaves + flowers over their kiss; the sky turns to a night of fireworks ---------- */
/** hand-painted textures: a notched sakura petal, a veined leaf, a five-petal blossom with stamens (transparent background) */
let _sk: { petal: THREE.CanvasTexture; leaf: THREE.CanvasTexture; flower: THREE.CanvasTexture } | null = null;
function sakuraTex() {
  if (_sk) return _sk;
  const mk = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const petalPath = (x: CanvasRenderingContext2D, ox = 0, oy = 0, k = 1) => { x.beginPath(); x.moveTo(ox + 32 * k, oy + 61 * k); x.bezierCurveTo(ox + 6 * k, oy + 52 * k, ox - 1 * k, oy + 24 * k, ox + 14 * k, oy + 9 * k); x.quadraticCurveTo(ox + 24 * k, oy + 1 * k, ox + 32 * k, oy + 18 * k); x.quadraticCurveTo(ox + 40 * k, oy + 1 * k, ox + 50 * k, oy + 9 * k); x.bezierCurveTo(ox + 65 * k, oy + 24 * k, ox + 58 * k, oy + 52 * k, ox + 32 * k, oy + 61 * k); x.closePath(); };
  const petal = mk(64, 64, x => {
    petalPath(x); const g = x.createRadialGradient(32, 58, 2, 32, 30, 36); g.addColorStop(0, '#fff7fa'); g.addColorStop(0.5, '#ffd3e4'); g.addColorStop(1, '#ff9fc6'); x.fillStyle = g; x.fill();
    x.strokeStyle = 'rgba(255,120,172,.4)'; x.lineWidth = 1.1; petalPath(x); x.stroke(); x.lineWidth = 0.8; x.strokeStyle = 'rgba(255,130,180,.3)';
    for (const [tx, ty] of [[18, 16], [32, 22], [46, 16], [24, 30], [40, 30]]) { x.beginPath(); x.moveTo(32, 58); x.quadraticCurveTo((32 + tx) / 2, (58 + ty) / 2 + 4, tx, ty); x.stroke(); }
  });
  const leaf = mk(48, 96, x => {
    x.beginPath(); x.moveTo(24, 94); for (let i = 1; i <= 12; i++) { const t = i / 12, y = 94 - t * 90, w = Math.sin(Math.pow(t, 0.8) * PI) * 21 + (i % 2 ? 1.6 : 0); x.lineTo(24 - w, y); }   // finely toothed left edge
    x.lineTo(24, 2); for (let i = 12; i >= 1; i--) { const t = i / 12, y = 94 - t * 90, w = Math.sin(Math.pow(t, 0.8) * PI) * 21 + (i % 2 ? 1.6 : 0); x.lineTo(24 + w, y); } x.closePath();
    const g = x.createLinearGradient(0, 0, 0, 96); g.addColorStop(0, '#c4cf84'); g.addColorStop(0.5, '#86c06c'); g.addColorStop(1, '#4a9a52'); x.fillStyle = g; x.fill(); x.strokeStyle = 'rgba(40,110,60,.55)'; x.lineWidth = 1.2; x.stroke();
    x.strokeStyle = 'rgba(30,100,50,.7)'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(24, 95); x.lineTo(24, 6); x.stroke(); x.lineWidth = 0.9; x.strokeStyle = 'rgba(40,110,60,.55)';
    for (let i = 1; i <= 7; i++) { const y = 88 - i * 11, w = 15 - i * 0.9; x.beginPath(); x.moveTo(24, y + 4); x.lineTo(24 - w, y - 9); x.moveTo(24, y + 4); x.lineTo(24 + w, y - 9); x.stroke(); }
  });
  const flower = mk(96, 96, x => {
    x.translate(48, 48);
    for (let i = 0; i < 5; i++) { x.save(); x.rotate((i * 2 * PI) / 5); x.translate(-18, -45); petalPath(x, 0, 0, 0.56); const g = x.createRadialGradient(18, 33, 1, 18, 18, 20); g.addColorStop(0, '#ff7aa8'); g.addColorStop(0.35, '#ffd0e2'); g.addColorStop(1, '#fff4f8'); x.fillStyle = g; x.fill(); x.strokeStyle = 'rgba(255,125,175,.55)'; x.lineWidth = 0.9; x.stroke(); x.restore(); }
    x.fillStyle = '#e84a86'; x.beginPath(); x.arc(0, 0, 4.4, 0, 6.3); x.fill();
    for (let i = 0; i < 11; i++) { const an = (i / 11) * 6.283 + 0.2, L = 10 + (i % 3) * 2.5; x.strokeStyle = '#ff8cb4'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(an) * L, Math.sin(an) * L); x.stroke(); x.fillStyle = '#ffd04a'; x.beginPath(); x.arc(Math.cos(an) * L, Math.sin(an) * L, 1.5, 0, 6.3); x.fill(); }
  });
  return (_sk = { petal, leaf, flower });
}
const gradTex = (top: string, mid: string, bot: string) => { const cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; const x = cv.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(0, 0, 8, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };

/** pink dusk → a violet-orange twilight → a deep starry night, driven by BDFX.night (0..1) */
function FadeSky() {
  const m1 = useRef<THREE.MeshBasicMaterial>(null!), m2 = useRef<THREE.MeshBasicMaterial>(null!), st = useRef<THREE.PointsMaterial>(null!), mn = useRef<THREE.MeshBasicMaterial>(null!), mh = useRef<THREE.MeshBasicMaterial>(null!);
  const T = useMemo(() => [gradTex('#ff9ec8', '#ffcfe0', '#fff0f4'), gradTex('#5a3f8f', '#ff86a6', '#ffc890'), gradTex('#04061c', '#1a1c5a', '#5a3a8a')], []);
  const stars = useMemo(() => { const a = new Float32Array(900 * 3); for (let k = 0; k < 900; k++) { const th = Math.random() * PI * 2, u = rnd(0.06, 1), q = Math.sqrt(1 - u * u); a[k * 3] = Math.cos(th) * q * 1200; a[k * 3 + 1] = u * 1200; a[k * 3 + 2] = Math.sin(th) * q * 1200; } return a; }, []);
  useFrame(() => {
    const n = BDFX.night; if (m1.current) m1.current.opacity = (1 - Math.abs(2 * n - 1)) * 0.95; if (m2.current) m2.current.opacity = sst((n - 0.3) / 0.7);
    if (st.current) st.current.opacity = sst((n - 0.45) / 0.55) * 0.95; if (mn.current) mn.current.opacity = sst((n - 0.5) / 0.5); if (mh.current) mh.current.opacity = sst((n - 0.5) / 0.5) * 0.13;
  });
  const dome = (i: number, ref: any) => <mesh key={i} renderOrder={-10 + i}><sphereGeometry args={[1300, 24, 16]} /><meshBasicMaterial ref={ref} map={T[i]} side={THREE.BackSide} fog={false} depthWrite={false} transparent={i > 0} opacity={i > 0 ? 0 : 1} /></mesh>;
  return (<>
    {dome(0, undefined)}{dome(1, m1)}{dome(2, m2)}
    <points frustumCulled={false} renderOrder={-6}><bufferGeometry><bufferAttribute attach="attributes-position" count={900} array={stars} itemSize={3} /></bufferGeometry><pointsMaterial ref={st} size={2.2} sizeAttenuation={false} color="#ffffff" transparent opacity={0} depthWrite={false} fog={false} /></points>
    <group position={[170, 190, -520]}><mesh renderOrder={-6}><sphereGeometry args={[46, 24, 18]} /><meshBasicMaterial ref={mn} color="#fff6e6" transparent opacity={0} fog={false} depthWrite={false} /></mesh><mesh renderOrder={-6}><sphereGeometry args={[105, 24, 18]} /><meshBasicMaterial ref={mh} color="#ffb8d8" transparent opacity={0} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} /></mesh></group>
  </>);
}

/** the tree: the trunk rises, the branches reach out, then the crown blossoms into a big ROUND dome (rounded on top, a little flatter underneath — not a full ball) */
function SakuraTree() {
  const trunk = useRef<THREE.Mesh>(null!), brs = useRef<THREE.Group[]>([]), blob = useRef<THREE.InstancedMesh>(null!), bloom = useRef<THREE.InstancedMesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []);
  const RX = 6.8, RY = 5.2, YC = 6.3, NB = 320, NF = 260;
  const B = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; c: string; d: number; w: number }[] = []; let guard = 0;
    while (out.length < NB && guard++ < 20000) {
      const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (v.lengthSq() < 0.0001 || v.lengthSq() > 1) continue; v.normalize();
      const r = 0.5 + 0.5 * Math.sqrt(Math.random()); if (v.y * r < -0.32) continue;   // the underside is cut off: a dome, not a sphere
      out.push({ x: v.x * r * RX, y: v.y * r * RY, z: v.z * r * RX, s: rnd(1.5, 2.35) * (0.8 + 0.2 * r), c: pickOf(['#ffa6c8', '#ff9fc4', '#ffb8d2', '#ff8ab8', '#ffc4da', '#ffa9cb', '#ff95bd', '#ffd0e0']), d: Math.hypot(v.x * r, v.y * r, v.z * r), w: Math.random() });
    }
    return out;
  }, []);
  const F = useMemo(() => Array.from({ length: NF }, () => { const v = new THREE.Vector3(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1)).normalize(), r = rnd(0.94, 1.04); return { x: v.x * r * RX, y: v.y * r * RY, z: v.z * r * RX, s: rnd(0.22, 0.42), c: pickOf(['#fff0f6', '#ffd6e6', '#ffc2da', '#ffb0d0', '#ffe4ef']), d: Math.hypot(v.x, v.y, v.z), w: Math.random() }; }), []);
  useEffect(() => { const c = new THREE.Color(); B.forEach((b, i) => blob.current.setColorAt(i, c.set(b.c))); F.forEach((b, i) => bloom.current.setColorAt(i, c.set(b.c))); if (blob.current.instanceColor) blob.current.instanceColor.needsUpdate = true; if (bloom.current.instanceColor) bloom.current.instanceColor.needsUpdate = true; }, [B, F]);
  useFrame(({ clock }) => {
    const k = BDFX.sakura, T = clock.elapsedTime, gT = sst(k / 0.42), gB = sst((k - 0.2) / 0.36), cr = sst((k - 0.36) / 0.64);
    if (trunk.current) { trunk.current.scale.set(0.5 + 0.5 * gT, Math.max(0.02, gT), 0.5 + 0.5 * gT); trunk.current.position.y = 3.2 * Math.max(0.02, gT); }
    brs.current.forEach(b => { if (b) { b.position.y = 5.2 * Math.max(0.02, gT); b.scale.setScalar(Math.max(0.001, gB)); } });
    const put = (m: THREE.InstancedMesh, arr: typeof B) => {
      arr.forEach((b, i) => { const gi = sst((cr * 1.3 - (0.08 + b.d * 0.5 + b.w * 0.1)) / 0.4), f = 0.45 + 0.55 * gi, wob = gi > 0.99 ? Math.sin(T * 0.6 + i) * 0.04 : 0;
        dummy.position.set(b.x * f, YC + b.y * f + wob, b.z * f); dummy.scale.setScalar(Math.max(0.0001, b.s * gi)); dummy.rotation.set(i, i * 2, 0); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
      m.instanceMatrix.needsUpdate = true;
    };
    if (blob.current) put(blob.current, B); if (bloom.current) put(bloom.current, F);
  });
  const wood = <meshStandardMaterial color="#6a4a44" roughness={1} />;
  return (
    <group position={[0, 0, -3.2]}>
      <mesh ref={trunk} position={[0, 0.06, 0]} scale={[0.5, 0.02, 0.5]}><cylinderGeometry args={[0.42, 0.95, 6.4, 10]} />{wood}</mesh>
      {Array.from({ length: 8 }, (_, i) => <group key={i} ref={o => { if (o) brs.current[i] = o; }} rotation={[0, (i * PI * 2) / 8 + 0.3, 0]} scale={0.001}><group rotation={[0, 0, i % 2 ? -0.95 : -0.55]}><mesh position={[0, 1.55, 0]}><cylinderGeometry args={[0.1, 0.27, 3.1, 6]} />{wood}</mesh></group></group>)}
      <instancedMesh ref={blob} args={[undefined, undefined, NB]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={0.85} flatShading emissive="#ff7aa8" emissiveIntensity={0.1} /></instancedMesh>
      <instancedMesh ref={bloom} args={[undefined, undefined, NF]} frustumCulled={false}><icosahedronGeometry args={[1, 0]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    </group>
  );
}

/** petals, small leaves and little blossoms drifting down over the couple (more near them, some all around) once the tree is fully grown */
function Falling({ tex, n, w, h, speed, tumble, flat = false }: { tex: THREE.Texture; n: number; w: number; h: number; speed: [number, number]; tumble: number; flat?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!), mat = useRef<THREE.MeshBasicMaterial>(null!), dummy = useMemo(() => new THREE.Object3D(), []), HT = 13.5;
  const P = useMemo(() => Array.from({ length: n }, () => { const near = Math.random() < 0.62, g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; return { bx: near ? g() * 3.4 : g() * 11, bz: near ? g() * 3.2 : -2 + g() * 9, y: Math.random(), sp: rnd(speed[0], speed[1]), ph: rnd(0, 6.3), f: rnd(0.5, 1.5), a: rnd(0.4, 1.6), s: rnd(0.75, 1.3), r0: rnd(0, 6.3), r1: rnd(0, 6.3), t: rnd(0.6, 1.4) }; }), [n, speed]);
  useEffect(() => { const c = new THREE.Color(); P.forEach((_, i) => ref.current.setColorAt(i, c.set(pickOf(['#ffffff', '#fff3f7', '#ffe6ef', '#ffffff', '#fff9fb'])))); if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true; }, [P]);
  useFrame(({ clock }, dt) => {
    const m = ref.current; if (!m) return; dt = Math.min(dt, 0.05); const T = clock.elapsedTime, k = BDFX.shower, show = Math.floor(n * k), cam = CINE.cam.pos;
    const scl = cl(0.85 + Math.hypot(cam.x, cam.y - 2, cam.z + 3) * 0.045, 1, 2.6), wind = Math.sin(T * 0.23) * 1.1 + 0.7;   // far away the little ones are drawn larger so they stay visible
    if (mat.current) { const dim = 1 - 0.3 * BDFX.night; mat.current.color.setRGB(dim, dim, dim); }
    for (let i = 0; i < n; i++) {
      const p = P[i];
      if (i >= show) { dummy.scale.setScalar(0.0001); dummy.position.set(0, -999, 0); }
      else {
        p.y -= (dt * p.sp) / HT; if (p.y < 0) p.y += 1;
        const sway = Math.sin(T * p.f + p.ph) * p.a, up = 1 - p.y;
        dummy.position.set(p.bx + sway + wind * up * 2.2, 0.12 + p.y * HT, p.bz + Math.cos(T * p.f * 0.8 + p.ph) * p.a * 0.8);
        if (flat) dummy.rotation.set(-PI / 2 + Math.sin(T * p.f + p.ph) * 0.45, T * 0.9 * p.t + p.r0, 0); else dummy.rotation.set(T * tumble * p.t + p.r0, T * tumble * 0.7 * p.t + p.r1, T * tumble * 0.5);
        dummy.scale.setScalar(p.s * scl * Math.min(1, up * 14) * Math.min(1, p.y * 16));
      }
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[w, h]} /><meshBasicMaterial ref={mat} map={tex} alphaTest={0.4} side={THREE.DoubleSide} /></instancedMesh>;
}
/** fallen petals lying on the ground round the couple (they gather as the shower goes on) */
function PetalCarpet() {
  const ref = useRef<THREE.InstancedMesh>(null!), T = useMemo(() => sakuraTex(), []), N = 320, dummy = useMemo(() => new THREE.Object3D(), []);
  const P = useMemo(() => Array.from({ length: N }, () => { const a = rnd(0, 6.283), r = Math.pow(Math.random(), 0.7) * 8.5; return { x: Math.cos(a) * r, z: -1 + Math.sin(a) * r * 0.8, y: rnd(0.02, 0.06), r: rnd(0, 6.3), s: rnd(0.8, 1.3) }; }), []);
  useFrame(() => { const m = ref.current; if (!m) return; const show = Math.floor(N * sst((BDFX.shower - 0.15) / 0.85)); P.forEach((p, i) => { dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(-PI / 2, 0, p.r); dummy.scale.setScalar(i < show ? 0.3 * p.s : 0.0001); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={T.petal} alphaTest={0.4} side={THREE.DoubleSide} color="#ffe6ef" /></instancedMesh>;
}

export function SakuraFinale() {
  const T = useMemo(() => sakuraTex(), []), an = useRef<THREE.Group[]>([]), ag = useRef<THREE.Group>(null!), g1 = useRef<THREE.MeshStandardMaterial>(null!), g2 = useRef<THREE.MeshStandardMaterial>(null!);
  const c0 = useMemo(() => [new THREE.Color('#ffc8dc'), new THREE.Color('#5a3a78')], []), c1 = useMemo(() => [new THREE.Color('#ffe4ee'), new THREE.Color('#9a78aa')], []);
  const bg = useMemo(() => Array.from({ length: 22 }, () => ({ x: rnd(-60, 60), z: rnd(-110, -22) })), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, n = BDFX.night, a = BDFX.angels;
    if (g1.current) g1.current.color.copy(c0[0]).lerp(c0[1], n); if (g2.current) g2.current.color.copy(c1[0]).lerp(c1[1], n);
    if (ag.current) ag.current.visible = a > 0.01;
    an.current.forEach((o, i) => { if (!o) return; const k = t * (0.14 + (i % 4) * 0.035) + i * 0.63, R = 9 + (i % 5) * 2.6; o.position.set(Math.cos(k) * R, 5.5 + (i % 6) * 1.9 + Math.sin(t * 1.2 + i) * 0.6, -3 + Math.sin(k) * R * 0.85); o.rotation.y = -k + PI; const cp = CINE.cam.pos, dc = Math.hypot(o.position.x - cp.x, o.position.y - cp.y, o.position.z - cp.z); o.scale.setScalar(Math.max(0.0001, a) * 1.25 * Math.min(1, dc / 14)); });
  });
  return (<>
    <FadeSky />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -40]}><circleGeometry args={[150, 48]} /><meshStandardMaterial ref={g1} color="#ffc8dc" roughness={1} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.03, -4]}><circleGeometry args={[11, 40]} /><meshStandardMaterial ref={g2} color="#ffe4ee" roughness={1} /></mesh>
    <SakuraTree />
    <PetalCarpet />
    <Falling tex={T.petal} n={380} w={0.24} h={0.24} speed={[0.45, 1.0]} tumble={2.4} />
    <Falling tex={T.leaf} n={120} w={0.17} h={0.34} speed={[0.8, 1.5]} tumble={2.0} />
    <Falling tex={T.flower} n={90} w={0.3} h={0.3} speed={[0.5, 0.95]} tumble={0.9} flat />
    {bg.map((q, i) => <group key={i} position={[q.x, 0, q.z]}><mesh position={[0, 2, 0]}><cylinderGeometry args={[0.3, 0.5, 4, 6]} /><meshStandardMaterial color="#6a4a44" /></mesh><mesh position={[0, 5, 0]} scale={[1.5, 1, 1.5]}><icosahedronGeometry args={[3, 0]} /><meshStandardMaterial color="#ffb3d1" flatShading emissive="#ff8ab8" emissiveIntensity={0.15} /></mesh></group>)}
    <group ref={ag} visible={false}>{Array.from({ length: 10 }, (_, i) => <Angel key={i} g={o => { if (o) an.current[i] = o; }} flap={1.1} />)}</group>
    <Sparkles n={110} center={[0, 6, -3]} box={[44, 16, 44]} size={0.55} color="#ffd0e8" rise={0.1} />
    <Bursts at={[0, 0, -3]} around={[34, 64]} hy={[16, 46]} scale={1.2} />
    <FireText center={[0, 0, -3]} dist={44} height={17} width={46} />
  </>);
}

/* ---------- the chaotic night: stars, angels, a sky full of fireworks (the kiss goes on) ---------- */
export function NightCelebration() {
  const an = useRef<THREE.Group[]>([]);
  useFrame(({ clock }) => { const T = clock.elapsedTime; an.current.forEach((a, i) => { if (!a) return; const k = T * (0.16 + (i % 4) * 0.04) + i * 0.55, R = 7 + (i % 5) * 3.5; a.position.set(Math.cos(k) * R, 4 + (i % 6) * 2.1 + Math.sin(T * 1.2 + i) * 0.7, -6 + Math.sin(k) * R * 0.7 - 6); a.rotation.y = -k + PI; }); });
  return (<>
    <SkyDome top="#04061c" mid="#1a1c5a" bot="#5a3a8a" /><StarDome moonPos={[120, 150, -320]} />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.1, -2]}><circleGeometry args={[8, 48]} /><meshStandardMaterial color="#ffe8f0" roughness={0.4} emissive="#ff9ac8" emissiveIntensity={0.25} /></mesh>
    {Array.from({ length: 16 }, (_, i) => <Cloud key={i} p={[rnd(-90, 90), rnd(-6, 4), rnd(-120, -34)]} s={rnd(6, 13)} color="#c8b0f0" opacity={0.6} />)}
    {Array.from({ length: 12 }, (_, i) => <Angel key={i} g={o => { if (o) an.current[i] = o; }} flap={1.1} />)}
    <Sparkles n={180} center={[0, 8, -10]} box={[50, 22, 40]} size={0.6} color="#ffe6f4" rise={0.15} />
    <PetalFall n={200} palette={['#ffb3d1', '#ffffff', '#ffe08a']} size={0.12} box={[14, 10, 12]} speed={0.8} fx="sakura" />
    <Bursts at={[0, 22, -34]} spread={36} hy={[0, 26]} depth={[-14, 8]} scale={0.9} />
  </>);
}
void [cl, mix, ramp, flat];
